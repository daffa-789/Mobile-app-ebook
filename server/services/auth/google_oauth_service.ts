/**
 * Service Layer — Otentikasi Google (Supabase access token & OAuth code langsung).
 *
 * Aturan §3.1 panduan arsitektur: logika bisnis MURNI — tidak menerima objek
 * `req`/`res` Express. Keluaran berupa objek hasil (`outcome`) atau Error
 * bertipe `statusCode`; pemetaan ke HTTP adalah tanggung jawab controller.
 *
 * Dua jalur masuk menghasilkan akun yang sama: `findOrCreateGoogleUser`
 * adalah titik temu keduanya, jadi ia sengaja diekspor untuk dipakai controller
 * pada jalur callback OAuth.
 */

import crypto from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { requireSupabaseServer } from '../../db.ts';
import { createSessionToken, generateId, normalizeEmail, toPublicUser } from '../../auth.ts';
import { logger } from '../../logger.ts';
import type { Database } from '../../types/database.ts';

type GoogleLoginInput = {
  accessToken?: string | null;
  googleName?: string | null;
  googleEmail?: string | null;
};
type OAuthCodeInput = {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  expectedNonce?: string;
};
type GoogleIdentityResult =
  { ok: false; message: string } | { ok: true; email: string; name?: string };
type GoogleUserResult =
  { ok: false } | { ok: true; user: Database['public']['Tables']['users']['Row'] };

/**
 * Menukar access_token Supabase (hasil login Google di klien) menjadi sesi
 * server. Klien Supabase anon dibuat dinamis supaya modul ini tidak memuat
 * SDK saat jalur ini tidak dipakai.
 */
export async function loginWithGoogleSupabase({
  accessToken,
  googleName,
  googleEmail,
}: GoogleLoginInput) {
  if (!accessToken || !googleEmail) {
    return { ok: false, status: 400, message: 'Token dan informasi akun Google wajib diisi.' };
  }

  const { createClient } = await import('@supabase/supabase-js');
  const supaUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supaAnonKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!supaUrl || !supaAnonKey) {
    return { ok: false, status: 500, message: 'Supabase belum dikonfigurasi di server.' };
  }
  const supaAuth = createClient(supaUrl, supaAnonKey);
  const {
    data: { user: supaUser },
    error: authError,
  } = await supaAuth.auth.getUser(accessToken);
  if (authError || !supaUser) {
    return { ok: false, status: 401, message: 'Token Google tidak valid atau sudah kedaluwarsa.' };
  }

  const email = normalizeEmail(supaUser.email);
  const result = await findOrCreateGoogleUser({ email, name: googleName, source: 'Supabase Auth' });
  if (!result.ok || !result.user) {
    throw new Error('Gagal membuat atau mengambil akun Google.');
  }

  return { ok: true, token: createSessionToken(result.user), user: toPublicUser(result.user) };
}

/** Bandingkan nonce tanpa membocorkan posisi karakter yang beda lewat waktu. */
const nonceMatches = (received: unknown, expected: string) => {
  const left = Buffer.from(String(received || ''), 'utf8');
  const right = Buffer.from(String(expected || ''), 'utf8');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

/**
 * Menukar authorization code OAuth Google menjadi identitas terverifikasi
 * (email + nama). Seluruh kegagalan langkah ini adalah kegagalan bisnis yang
 * dilaporkan sebagai pesan `message` — pemanggil (controller) yang memutuskan
 * bentuk respons (redirect HTML / JSON).
 *
 * `expectedNonce` OPSIONAL: bila diisi (alur yang URL-nya disusun server,
 * yaitu `/api/auth/google/mobile-start`), id_token WAJIB memuat klaim `nonce`
 * yang sama. Alur web lama memakai cookie state dan tidak mengirim nonce,
 * jadi tetap diterima demi kompatibilitas.
 */
export async function verifyGoogleOAuthCode({
  code,
  clientId,
  clientSecret,
  redirectUri,
  expectedNonce = '',
}: OAuthCodeInput): Promise<GoogleIdentityResult> {
  const oauthClient = new OAuth2Client(clientId, clientSecret, redirectUri);

  let tokens;
  try {
    const response = await oauthClient.getToken(code);
    tokens = response.tokens;
  } catch (exchangeError) {
    logger.error('GOOGLE_OAUTH', 'Penukaran code dengan token gagal', {
      pesan: exchangeError instanceof Error ? exchangeError.message : String(exchangeError),
    });
    return { ok: false, message: 'Penukaran kode OAuth dengan Google gagal.' };
  }
  if (!tokens?.id_token) {
    return { ok: false, message: 'Google tidak mengembalikan id_token.' };
  }

  let payload;
  try {
    const ticket = await oauthClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: clientId,
    });
    payload = ticket.getPayload();
  } catch (verifyError) {
    logger.error('GOOGLE_OAUTH', 'Verifikasi id_token gagal', {
      pesan: verifyError instanceof Error ? verifyError.message : String(verifyError),
    });
    return { ok: false, message: 'id_token tidak valid atau tidak cocok dengan client ID kita.' };
  }
  if (!payload?.email_verified) {
    return { ok: false, message: 'Email Google belum diverifikasi oleh Google.' };
  }
  if (expectedNonce && !nonceMatches(payload.nonce, expectedNonce)) {
    return {
      ok: false,
      message: 'Nonce OAuth tidak cocok. Silakan ulangi masuk dari aplikasi.',
    };
  }

  const email = normalizeEmail(payload.email);
  if (!email) return { ok: false, message: 'Email Google kosong.' };

  return { ok: true, email, name: payload.name };
}

/* SDK native v17 tidak meneruskan `nonce` lewat `GoogleSignin.signIn()`,
 * sehingga idToken yang sah masih bisa dipakai ulang sampai `exp` (~1 jam).
 * Tanpa penyimpanan bersama (Vercel serverless), jendela pakai ulang
 * dipangkas secara stateless lewat klaim `iat`. */
const MAX_ID_TOKEN_AGE_SECONDS = 10 * 60;
const CLOCK_SKEW_SECONDS = 60;

/**
 * Verifikasi idToken yang dihasilkan SDK Google Sign-In native di perangkat.
 * Berbeda dengan `verifyGoogleOAuthCode`: token sudah jadi, jadi tidak ada
 * penukaran authorization code. Audience wajib client ID Web milik kita
 * supaya token dari aplikasi lain tidak bisa dipakai masuk ke sini.
 */
export async function verifyGoogleIdToken({
  idToken,
  clientId,
}: {
  idToken?: string | null;
  clientId?: string | null;
}): Promise<GoogleIdentityResult> {
  if (!idToken || !clientId) {
    return { ok: false, message: 'Token Google atau konfigurasi klien belum lengkap.' };
  }

  const oauthClient = new OAuth2Client(clientId);
  let payload;
  try {
    const ticket = await oauthClient.verifyIdToken({ idToken, audience: clientId });
    payload = ticket.getPayload();
  } catch (verifyError) {
    logger.error('GOOGLE_OAUTH', 'Verifikasi id_token native gagal', {
      pesan: verifyError instanceof Error ? verifyError.message : String(verifyError),
    });
    return { ok: false, message: 'idToken Google tidak valid atau tidak cocok dengan client ID.' };
  }
  if (!payload?.email_verified) {
    return { ok: false, message: 'Email Google belum diverifikasi oleh Google.' };
  }

  const issuedAt = Number(payload.iat);
  const nowSeconds = Date.now() / 1000;
  if (!Number.isFinite(issuedAt)) {
    return { ok: false, message: 'idToken Google tidak memiliki waktu penerbitan.' };
  }
  if (issuedAt > nowSeconds + CLOCK_SKEW_SECONDS) {
    return { ok: false, message: 'Waktu penerbitan idToken Google tidak valid.' };
  }
  if (nowSeconds - issuedAt > MAX_ID_TOKEN_AGE_SECONDS) {
    return { ok: false, message: 'Sesi Google sudah kedaluwarsa. Silakan masuk lagi.' };
  }

  const email = normalizeEmail(payload.email);
  if (!email) return { ok: false, message: 'Email Google kosong.' };
  return { ok: true, email, name: payload.name };
}

/**
 * Cari pengguna berdasarkan email Google, atau buat baru. Balapan INSERT
 * (23505) diselesaikan dengan membaca ulang barisnya — pemenang balapan
 * menganggap pendaftarannya berhasil.
 * `source` hanya untuk label log ('Supabase Auth' / 'direct OAuth').
 */
export async function findOrCreateGoogleUser({
  email,
  name,
  source,
}: {
  email: string;
  name?: string | null;
  source: string;
}): Promise<GoogleUserResult> {
  const supabase = requireSupabaseServer();
  let { data: existingUser } = await supabase
    .from('users')
    .select('*')
    .eq('email', email)
    .maybeSingle();

  if (!existingUser) {
    const newId = generateId('usr');
    const newUser: Database['public']['Tables']['users']['Row'] = {
      id: newId,
      name: name || email.split('@')[0],
      email,
      password: null,
      role: 'user',
      login_method: 'google',
      is_pro: false,
      subscription_expires_at: null,
      phone: null,
      auth_version: 0,
      created_at: new Date().toISOString(),
    };
    const { error: insertError } = await supabase.from('users').insert([newUser]);
    if (insertError) {
      if (insertError.code === '23505') {
        const { data: raceUser } = await supabase
          .from('users')
          .select('*')
          .eq('email', email)
          .maybeSingle();
        existingUser = raceUser;
      } else {
        throw insertError;
      }
    } else {
      existingUser = newUser;
    }
    logger.ok('AUTH', `Registrasi akun baru via Google (${source})`, {
      email,
      id: existingUser?.id,
    });
  } else {
    logger.ok('AUTH', `Login via Google (${source})`, { email, role: existingUser.role || 'user' });
  }

  if (!existingUser) return { ok: false };
  return { ok: true, user: existingUser };
}
