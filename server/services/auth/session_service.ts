/**
 * Service Layer — Sesi Otentikasi (login kredensial, token sesi, identitas terkini).
 *
 * Aturan §3.1 panduan arsitektur: logika bisnis MURNI — tidak menerima objek
 * `req`/`res` Express. Keluaran berupa objek hasil (`outcome`) atau Error
 * bertipe `statusCode`; pemetaan ke HTTP adalah tanggung jawab controller.
 */

import { requireSupabaseServer } from '../../db.ts';
import { createSessionToken, normalizeEmail, toPublicUser, verifyPassword } from '../../auth.ts';
import { logger } from '../../logger.ts';
import { loginSchema } from '../../lib/validate.ts';
import { redeemOneTimeCode } from '../../lib/oneTimeCode.ts';
import {
  GOOGLE_ACCOUNT_MESSAGE,
  INVALID_CREDENTIALS_MESSAGE,
  firstIssueMessage,
} from './messages.ts';
import type { Json } from '../../types/database.ts';

type PublicUser = ReturnType<typeof toPublicUser>;
type SessionPayload = { token: string; user: PublicUser };
type AuthenticationResult =
  { ok: false; status: number; message: string } | ({ ok: true } & SessionPayload);

const isJsonObject = (value: Json): value is { [key: string]: Json | undefined } =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isPublicUser = (value: Json | undefined): value is PublicUser =>
  value !== undefined &&
  isJsonObject(value) &&
  typeof value.id === 'string' &&
  typeof value.name === 'string' &&
  typeof value.email === 'string' &&
  typeof value.role === 'string' &&
  typeof value.login_method === 'string' &&
  typeof value.is_pro === 'boolean' &&
  (typeof value.subscription_expires_at === 'string' || value.subscription_expires_at === null) &&
  (typeof value.phone === 'string' || value.phone === null) &&
  (typeof value.created_at === 'string' || value.created_at === null);

/**
 * Login email/password. Pesan galat dibedakan antara kredensial salah dan
 * akun yang sebenarnya terdaftar lewat Google (tanpa password) supaya
 * pengguna diarahkan ke tombol yang tepat.
 *
 * @param {object} params - Kredensial pengguna
 * @param {string} [params.email] - Alamat email pengguna
 * @param {string} [params.identifier] - Alias email masukan alternatif
 * @param {string} params.password - Kata sandi plaintext
 * @returns {Promise<{ ok: boolean, status?: number, message?: string, token?: string, user?: object }>} Hasil otentikasi
 */
export async function authenticateWithPassword({
  email,
  identifier,
  password,
}: {
  email?: string | null;
  identifier?: string | null;
  password: string;
}): Promise<AuthenticationResult> {
  const userEmail = normalizeEmail(email || identifier);

  const parsed = loginSchema.safeParse({ email: userEmail, password });
  if (!parsed.success) {
    return { ok: false, status: 400, message: firstIssueMessage(parsed) };
  }

  const { data: user, error: lookupError } = await requireSupabaseServer()
    .from('users')
    .select('*')
    .eq('email', userEmail)
    .maybeSingle();

  if (lookupError) throw lookupError;
  if (!user) {
    return { ok: false, status: 401, message: INVALID_CREDENTIALS_MESSAGE };
  }

  const passwordOk = await verifyPassword(password, user.password);
  if (!passwordOk) {
    return {
      ok: false,
      status: 401,
      message: user.password ? INVALID_CREDENTIALS_MESSAGE : GOOGLE_ACCOUNT_MESSAGE,
    };
  }

  logger.ok('AUTH', 'Login berhasil', { email: userEmail, role: user.role || 'user' });

  return { ok: true, token: createSessionToken(user), user: toPublicUser(user) };
}

/** Menukar kode sesi sekali-pakai (VULN-03) menjadi token + pengguna. */
export async function exchangeSessionCode(code: string): Promise<SessionPayload | null> {
  const session = await redeemOneTimeCode(code);
  if (
    !session ||
    !isJsonObject(session) ||
    typeof session.token !== 'string' ||
    !isPublicUser(session.user)
  ) {
    return null;
  }

  logger.ok('AUTH', 'Kode sesi sekali-pakai ditukar', { userId: session.user?.id });
  return { token: session.token, user: session.user };
}

/** Memuat ulang baris pengguna terkini untuk GET /me (null bila gagal). */
export async function loadCurrentUser(userId: string) {
  try {
    const { data: user } = await requireSupabaseServer()
      .from('users')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    return user || null;
  } catch {
    return null;
  }
}
