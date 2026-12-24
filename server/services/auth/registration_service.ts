/**
 * Service Layer — Registrasi Akun (terbit OTP → tukar jadi baris pengguna).
 *
 * Aturan §3.1 panduan arsitektur: logika bisnis MURNI — tidak menerima objek
 * `req`/`res` Express. Keluaran berupa objek hasil (`outcome`) atau Error
 * bertipe `statusCode`; pemetaan ke HTTP adalah tanggung jawab controller.
 */

import { requireSupabaseServer } from '../../db.ts';
import {
  createSessionToken,
  generateId,
  hashPassword,
  normalizeEmail,
  toPublicUser,
} from '../../auth.ts';
import { canExposeDevOtp, consumeOtp, issueOtp, resendCooldownRemaining } from '../../lib/otp.ts';
import { deleteOtpById, findLatestOtp } from '../../otpStore.ts';
import { logger } from '../../logger.ts';
import { registerSchema } from '../../lib/validate.ts';
import { normalizePhone } from '../../whatsapp.ts';
import { OTP_VALIDITY_LABEL, firstIssueMessage } from './messages.ts';
import type { Database, Json } from '../../types/database.ts';

type RegistrationInput = {
  name: string;
  email: string;
  phone: string;
  password: string;
  clientIp?: string;
};
type RegistrationCompletionInput = {
  identifier?: string | null;
  email?: string | null;
  phone?: string | null;
  code: string;
};
const isRecord = (value: Json): value is { [key: string]: Json | undefined } =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Memulai pendaftaran: validasi, cek keunikan email/telepon, lalu terbitkan
 * OTP. Pendaftaran selalu diprioritaskan melalui Email untuk efisiensi biaya
 * & proteksi anti-spam. Pengirim `demo` berarti pengiriman gagal — kode tetap
 * dibuat dan boleh diekspos ke developer (gerbang canExposeDevOtp).
 *
 * @param {object} params - Data formulir registrasi
 * @param {string} params.name - Nama lengkap calon pengguna
 * @param {string} params.email - Alamat email
 * @param {string} params.phone - Nomor telepon seluler
 * @param {string} params.password - Kata sandi yang dipilih
 * @param {string} [params.clientIp] - Alamat IP klien untuk cooldown
 * @returns {Promise<{ ok: boolean, status?: number, message?: string, method?: string, devOtp?: string }>} Hasil inisiasi registrasi
 */
export async function beginRegistration({
  name,
  email,
  phone,
  password,
  clientIp,
}: RegistrationInput) {
  const normalizedEmail = normalizeEmail(email);
  const normalizedPhone = normalizePhone(phone);
  // Pendaftaran selalu diprioritaskan melalui Email untuk efisiensi biaya & proteksi anti-spam
  const chosenMethod = 'email';

  const parsed = registerSchema.safeParse({
    name,
    email: normalizedEmail,
    phone: normalizedPhone,
    password,
    deliveryMethod: chosenMethod,
  });
  if (!parsed.success) {
    return { ok: false, status: 400, message: firstIssueMessage(parsed) };
  }

  const supabase = requireSupabaseServer();
  const { data: existingEmail, error: emailLookupError } = await supabase
    .from('users')
    .select('id')
    .eq('email', normalizedEmail)
    .maybeSingle();
  if (emailLookupError) throw emailLookupError;
  if (existingEmail) {
    return {
      ok: false,
      status: 409,
      message: 'Email sudah terdaftar. Silakan masuk atau gunakan email lain.',
    };
  }

  if (normalizedPhone) {
    const { data: existingPhone, error: phoneLookupError } = await supabase
      .from('users')
      .select('id')
      .eq('phone', normalizedPhone)
      .maybeSingle();
    if (phoneLookupError) throw phoneLookupError;
    if (existingPhone) {
      return {
        ok: false,
        status: 409,
        message:
          'Nomor WhatsApp sudah terdaftar pada akun lain. Silakan masuk atau gunakan nomor lain.',
      };
    }
  }

  const targetIdentifier = normalizedEmail;

  const previousOtp = await findLatestOtp(normalizedEmail, 'register');
  const cooldown = resendCooldownRemaining(previousOtp);
  if (cooldown > 0) {
    return {
      ok: false,
      status: 429,
      retryAfterSeconds: cooldown,
      message: `Mohon tunggu ${cooldown} detik sebelum meminta kode baru.`,
    };
  }

  const { code, deliveredBy } = await issueOtp({
    email: normalizedEmail,
    phone: normalizedPhone,
    identifier: targetIdentifier,
    deliveryMethod: chosenMethod,
    purpose: 'register',
    payload: {
      name: name.trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      deliveryMethod: chosenMethod,
      passwordHash: await hashPassword(password),
    },
  });

  logger.info('OTP', 'Kode pendaftaran dikirim', {
    identifier: targetIdentifier,
    method: chosenMethod,
    deliveredBy,
  });

  const targetLabel = `email ${normalizedEmail}`;
  const deliveryFailed = deliveredBy === 'demo';

  return {
    ok: true,
    status: 202,
    body: {
      email: normalizedEmail,
      phone: normalizedPhone,
      identifier: targetIdentifier,
      deliveryMethod: chosenMethod,
      deliveredBy,
      message: deliveryFailed
        ? `Kode verifikasi dibuat, tetapi pengiriman ke ${targetLabel} gagal. Coba kirim ulang atau gunakan metode lain.`
        : `Kode verifikasi telah dikirim ke ${targetLabel} dan ${OTP_VALIDITY_LABEL}.`,
      devOtp: deliveryFailed && canExposeDevOtp(process.env, clientIp) ? code : undefined,
    },
  };
}

/**
 * Menuntaskan pendaftaran: menukar kode OTP menjadi baris pengguna baru.
 * Konflik unik (23505) saat INSERT dibedakan berdasarkan pesan PostgreSQL —
 * telepon vs email — lalu OTP dihanguskan supaya tidak bisa dipakai ulang.
 */
export async function completeRegistration({
  identifier: rawIdentifier,
  email: rawEmail,
  phone: rawPhone,
  code,
}: RegistrationCompletionInput) {
  const email = rawEmail ? normalizeEmail(rawEmail) : '';
  const phone = rawPhone ? normalizePhone(rawPhone) : '';
  const identity = rawIdentifier ? String(rawIdentifier).trim() : '';
  const finalIdentifier = identity || phone || email;

  if (!finalIdentifier || !code) {
    return { ok: false, status: 400, message: 'Identitas akun dan kode verifikasi wajib diisi.' };
  }

  const result = await consumeOtp({ identifier: finalIdentifier, purpose: 'register', code });
  if (!result.ok) {
    return { ok: false, status: result.status, message: result.message };
  }

  const payload = result.row.payload;
  if (
    !payload ||
    !isRecord(payload) ||
    typeof payload.name !== 'string' ||
    typeof payload.passwordHash !== 'string'
  ) {
    await deleteOtpById(result.row.id);
    return {
      ok: false,
      status: 400,
      message: 'Data pendaftaran tidak lengkap. Silakan daftar ulang.',
    };
  }

  const userEmail = typeof payload.email === 'string' ? payload.email : email;
  if (!userEmail) {
    await deleteOtpById(result.row.id);
    return {
      ok: false,
      status: 400,
      message: 'Data pendaftaran tidak lengkap. Silakan daftar ulang.',
    };
  }

  const newId = generateId('usr');
  const newUser: Database['public']['Tables']['users']['Row'] = {
    id: newId,
    name: payload.name,
    email: userEmail,
    phone: typeof payload.phone === 'string' ? payload.phone : phone || null,
    password: payload.passwordHash,
    role: 'user',
    login_method: 'email',
    is_pro: false,
    subscription_expires_at: null,
    auth_version: 0,
    created_at: new Date().toISOString(),
  };

  const { error: insertError } = await requireSupabaseServer().from('users').insert([newUser]);
  if (insertError) {
    if (insertError.code === '23505') {
      await deleteOtpById(result.row.id);
      const detail = insertError.message?.toLowerCase().includes('phone')
        ? 'Nomor WhatsApp sudah terdaftar.'
        : 'Email sudah terdaftar.';
      return { ok: false, status: 409, message: `${detail} Silakan masuk.` };
    }
    throw insertError;
  }

  await deleteOtpById(result.row.id);

  logger.ok('AUTH', 'Registrasi akun baru berhasil', {
    email: newUser.email,
    phone: newUser.phone,
    id: newId,
  });

  return {
    ok: true,
    token: createSessionToken(newUser),
    user: toPublicUser(newUser),
  };
}
