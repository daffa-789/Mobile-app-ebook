import crypto from 'crypto';
import { isMailerConfigured, sendOtpEmail } from '../mailer.ts';
import { sendOtpWhatsApp } from '../whatsapp.ts';
import {
  consumeOtpById,
  deleteOtpByEmailPurpose,
  deleteOtpById,
  findLatestOtp,
  incrementOtpAttempts,
  insertOtp,
} from '../otpStore.ts';
import { logger } from '../logger.ts';
import type { Json } from '../types/database.ts';
import type { OtpRow } from '../otpStore.ts';

const OTP_TTL_MS = 10 * 60 * 1000;
/* Satu kode per 5 menit per tujuan (email maupun WhatsApp): permintaan baru
 * ditolak 429 selama baris OTP terakhir belum melewati batas ini. */
export const OTP_SEND_COOLDOWN_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

type OtpIssueInput = {
  email?: string | null;
  phone?: string | null;
  identifier?: string | null;
  purpose: 'register' | 'reset';
  payload?: Json | null;
  deliveryMethod?: 'email' | 'whatsapp';
};

type OtpConsumeInput = {
  email?: string | null;
  phone?: string | null;
  identifier?: string | null;
  purpose: 'register' | 'reset';
  code: string;
};
type OtpConsumeResult =
  { ok: false; status: 400 | 429; message: string } | { ok: true; row: OtpRow };

const hashOtp = (identifier: string, purpose: string, code: string) =>
  crypto.createHash('sha256').update(`${purpose}:${identifier}:${code}`).digest('hex');

const IPV4_MAPPED_PREFIX = '::ffff:';

const isLoopbackAddress = (ip: string | null | undefined) => {
  const value = String(ip ?? '')
    .trim()
    .toLowerCase();
  if (!value) return false;
  const normalized = value.startsWith(IPV4_MAPPED_PREFIX)
    ? value.slice(IPV4_MAPPED_PREFIX.length)
    : value;
  return normalized === '::1' || normalized.startsWith('127.');
};

// Bocor tidaknya OTP ke respons HTTP: butuh flag eksplisit, bukan sekadar
// NODE_ENV=development, dan hanya untuk permintaan dari mesin yang sama.
export const canExposeDevOtp = (env: NodeJS.ProcessEnv = process.env, ip: string | null = null) => {
  if (String(env.EXPOSE_DEV_OTP ?? '') !== '1') return false;
  if (env.NODE_ENV === 'production') return false;
  return ip === null ? true : isLoopbackAddress(ip);
};

export function resendCooldownRemaining(row: { created_at?: string | null } | null | undefined) {
  if (!row?.created_at) return 0;
  const issuedAt = new Date(row.created_at).getTime();
  if (Number.isNaN(issuedAt)) return 0;
  const elapsed = Date.now() - issuedAt;
  if (elapsed >= OTP_SEND_COOLDOWN_MS) return 0;
  return Math.ceil((OTP_SEND_COOLDOWN_MS - elapsed) / 1000);
}

export async function issueOtp({
  email,
  phone,
  identifier,
  purpose,
  payload = null,
  deliveryMethod = 'email',
}: OtpIssueInput) {
  const target = identifier || (deliveryMethod === 'whatsapp' && phone ? phone : email);
  if (!target) throw new Error('Alamat email atau nomor WhatsApp wajib diisi.');
  const code = String(crypto.randomInt(100000, 1000000));

  await deleteOtpByEmailPurpose(target, purpose);
  await insertOtp({
    email: target,
    purpose,
    codeHash: hashOtp(target, purpose, code),
    payload,
    expiresAt: new Date(Date.now() + OTP_TTL_MS).toISOString(),
  });

  let deliveredBy = 'demo';
  if (deliveryMethod === 'whatsapp' && (phone || target)) {
    try {
      const res = await sendOtpWhatsApp({ phone: phone || target, code, purpose });
      deliveredBy = res.deliveredBy;
    } catch (waError) {
      logger.error('WHATSAPP', 'Gagal mengirim kode via WA, memakai mode demo', {
        pesan: waError instanceof Error ? waError.message : String(waError),
      });
      deliveredBy = 'demo';
    }
  } else if (isMailerConfigured() && (email || target)) {
    try {
      await sendOtpEmail(email || target, code, purpose);
      deliveredBy = 'email';
    } catch (mailError) {
      logger.error('MAIL', 'Gagal mengirim kode, memakai mode pengembangan', {
        pesan: mailError instanceof Error ? mailError.message : String(mailError),
      });
      deliveredBy = 'demo';
    }
  }

  return { code, deliveredBy, identifier: target };
}

export async function consumeOtp({
  email,
  phone,
  identifier,
  purpose,
  code,
}: OtpConsumeInput): Promise<OtpConsumeResult> {
  const target = identifier || phone || email;
  if (!target) throw new Error('Alamat email atau nomor WhatsApp wajib diisi.');
  const row = await findLatestOtp(target, purpose);

  if (!row) {
    return {
      ok: false,
      status: 400,
      message: 'Kode verifikasi tidak ditemukan. Minta kode baru terlebih dahulu.',
    };
  }
  if ((row.attempts || 0) >= OTP_MAX_ATTEMPTS) {
    await deleteOtpById(row.id);
    return { ok: false, status: 429, message: 'Percobaan kode terlalu banyak. Minta kode baru.' };
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await deleteOtpById(row.id);
    return {
      ok: false,
      status: 400,
      message: 'Kode verifikasi sudah kedaluwarsa. Minta kode baru.',
    };
  }
  if (hashOtp(target, purpose, code) !== row.code_hash) {
    const attempts = await incrementOtpAttempts(row.id);
    if (attempts > OTP_MAX_ATTEMPTS) {
      await deleteOtpById(row.id);
      return { ok: false, status: 429, message: 'Percobaan kode terlalu banyak. Minta kode baru.' };
    }
    return { ok: false, status: 400, message: 'Kode verifikasi salah.' };
  }

  /* Kode cocok — sekarang KLAIM baris itu secara atomik. Sebelumnya baris
   * hanya dibaca lalu dihapus belakangan oleh pemanggil, jadi dua permintaan
   * paralel dengan kode sama bisa keduanya lolos lalu mengatur dua password
   * berbeda. DELETE ... WHERE code_hash mengembalikan baris HANYA untuk
   * permintaan yang benar-benar memegangnya. */
  const claimed = await consumeOtpById(row.id, row.code_hash);
  if (!claimed) {
    return {
      ok: false,
      status: 400,
      message: 'Kode verifikasi sudah dipakai. Minta kode baru.',
    };
  }
  return { ok: true, row: claimed };
}
