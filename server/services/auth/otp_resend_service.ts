/**
 * Service Layer — Kirim Ulang Kode Verifikasi (tujuan register & reset).
 *
 * Aturan §3.1 panduan arsitektur: logika bisnis MURNI — tidak menerima objek
 * `req`/`res` Express. Keluaran berupa objek hasil (`outcome`) atau Error
 * bertipe `statusCode`; pemetaan ke HTTP adalah tanggung jawab controller.
 *
 * Dipakai SATU endpoint untuk dua tujuan, jadi modul ini berdiri sendiri
 * alih-alih menumpang pada modul registrasi atau pemulihan sandi.
 */

import { requireSupabaseServer } from '../../db.ts';
import { normalizeEmail } from '../../auth.ts';
import { canExposeDevOtp, issueOtp, resendCooldownRemaining } from '../../lib/otp.ts';
import { findLatestOtp } from '../../otpStore.ts';
import { logger } from '../../logger.ts';
import { normalizePhone } from '../../whatsapp.ts';
import { resolveOtpChannel } from '../../lib/otpChannel.ts';
import { OTP_VALIDITY_LABEL } from './messages.ts';

/**
 * Mengirim ulang kode verifikasi (tujuan register/reset) dengan masa tunggu.
 * Untuk tujuan reset, akun tak dikenal/Google dijawab sukses palsu — tetap
 * anti-enumerasi tanpa mengungkap keberadaan akun.
 */
export async function resendVerificationOtp({
  method,
  identifier: rawTarget,
  purpose: rawPurpose,
  clientIp,
}: {
  method?: string;
  identifier: unknown;
  purpose?: string;
  clientIp?: string;
}) {
  const purpose = rawPurpose === 'reset' || rawPurpose === 'password_reset' ? 'reset' : 'register';
  /* WhatsApp hanya untuk pemulihan kata sandi. Kode pendaftaran selalu lewat
   * email apa pun `method` yang dikirim klien (lihat lib/otpChannel.js). */
  const deliveryMethod = resolveOtpChannel({ method, purpose });
  const target =
    deliveryMethod === 'whatsapp' ? normalizePhone(rawTarget) : normalizeEmail(rawTarget);

  if (!target) {
    return { ok: false, status: 400, message: 'Identitas tujuan verifikasi tidak valid.' };
  }

  const existing = await findLatestOtp(target, purpose);
  if (!existing) {
    return {
      ok: false,
      status: 400,
      message: 'Tidak ada permintaan verifikasi yang aktif. Silakan ulangi dari awal.',
    };
  }
  if (purpose === 'register' && !existing.payload) {
    return {
      ok: false,
      status: 400,
      message: 'Data pendaftaran tidak ditemukan. Silakan daftar ulang dari awal.',
    };
  }

  const cooldown = resendCooldownRemaining(existing);
  if (cooldown > 0) {
    return {
      ok: false,
      status: 429,
      retryAfterSeconds: cooldown,
      message: `Mohon tunggu ${cooldown} detik sebelum meminta kode baru.`,
    };
  }

  if (purpose === 'reset') {
    let checkLookup = requireSupabaseServer().from('users').select('login_method');
    checkLookup =
      deliveryMethod === 'whatsapp'
        ? checkLookup.eq('phone', target)
        : checkLookup.eq('email', target);
    const { data: account } = await checkLookup.maybeSingle();
    if (!account || account.login_method === 'google') {
      return { ok: true, kind: 'silent-success' };
    }
  }

  const { code, deliveredBy } = await issueOtp({
    identifier: target,
    phone: deliveryMethod === 'whatsapp' ? target : null,
    email: deliveryMethod === 'email' ? target : null,
    deliveryMethod,
    purpose,
    payload: existing.payload ?? null,
  });
  const exposeDevOtp = deliveredBy === 'demo' && canExposeDevOtp(process.env, clientIp);

  logger.info('OTP', 'Kode dikirim ulang', {
    identifier: target,
    method: deliveryMethod,
    purpose,
    deliveredBy,
  });

  const destinationLabel = deliveryMethod === 'whatsapp' ? 'WhatsApp' : 'email';
  const deliveryFailed = deliveredBy === 'demo';

  return {
    ok: true,
    kind: 'sent',
    body: {
      identifier: target,
      method: deliveryMethod,
      deliveredBy,
      message: deliveryFailed
        ? `Kode baru dibuat, tetapi pengiriman ke ${destinationLabel} gagal. Coba lagi atau gunakan metode lain.`
        : `Kode baru telah dikirim ke ${destinationLabel} dan ${OTP_VALIDITY_LABEL}.`,
      devOtp: exposeDevOtp ? code : undefined,
    },
  };
}
