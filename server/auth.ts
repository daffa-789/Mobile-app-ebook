import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { supabaseServer } from './db.ts';
import { createServiceError } from './lib/errors.ts';
import { logger } from './logger.ts';
import type { PublicUser, UserRow } from './types/identity.ts';

const JWT_SECRET = process.env.JWT_SECRET || '';

const resolveJwtSecret = (env: NodeJS.ProcessEnv = process.env) => {
  const configured = String(env.JWT_SECRET ?? '').trim();
  if (configured) return configured;
  if (env.NODE_ENV === 'production') {
    throw new Error(
      '[AUTH] JWT_SECRET wajib diset di produksi dengan nilai acak minimal 32 karakter. Boot dihentikan agar token sesi tidak dapat dipalsukan.',
    );
  }
  return crypto.randomBytes(32).toString('hex');
};

const activeJwtSecret = resolveJwtSecret(process.env);

if (!JWT_SECRET) {
  console.warn(
    '\x1b[33m[AUTH] ⚠️  JWT_SECRET belum diset — memakai secret acak yang berganti tiap proses, sehingga semua sesi development hangus saat server restart. Set JWT_SECRET di .env root.\x1b[0m',
  );
}
/* `expiresIn` jsonwebtoken bertipe template literal (ms.StringValue), jadi
 * nilai dari env harus dikunci ke bentuk yang sah ('12h', '1h', '3600'). */
const JWT_EXPIRES_IN = (process.env.JWT_EXPIRES_IN || '12h') as SignOptions['expiresIn'];
const BCRYPT_ROUNDS = 12;

export const normalizeEmail = (value: unknown) =>
  String(value || '')
    .trim()
    .toLowerCase();

const MAX_ID_LENGTH = 50;

export const generateId = (prefix: string) => {
  const id = `${prefix}-${crypto.randomUUID().replace(/-/g, '')}`;
  if (id.length > MAX_ID_LENGTH) {
    throw new RangeError(`ID "${id}" melebihi batas VARCHAR(${MAX_ID_LENGTH})`);
  }
  return id;
};

const toIsoOrNull = (value: unknown) => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

export const hashPassword = (password: unknown) => bcrypt.hash(String(password), BCRYPT_ROUNDS);

export const verifyPassword = async (plainPassword: unknown, storedHash: unknown) => {
  const plain = String(plainPassword ?? '');
  const stored = String(storedHash ?? '');

  if (!stored || !plain) return false;

  if (!/^\$2[aby]\$/.test(stored)) return false;
  try {
    return await bcrypt.compare(plain, stored);
  } catch {
    return false;
  }
};

/**
 * Kolom yang benar-benar dibaca pemeriksaan Pro. Sengaja sempit: fungsi ini
 * dipakai untuk baris database, pengguna publik, dan bentuk warisan camelCase,
 * sehingga menuntut `Partial<UserRow>` penuh justru memaksa cast di pemanggil.
 */
type ProRelevantFields = {
  is_pro?: unknown;
  isPro?: unknown;
  subscription_expires_at?: unknown;
  subscriptionExpiresAt?: unknown;
};

const effectiveIsPro = (user: ProRelevantFields | null | undefined) => {
  const isPro: unknown = user?.is_pro;
  return Boolean(
    isPro === true || isPro === 1 || isPro === '1' || isPro === 'true' || user?.isPro === true,
  );
};

/**
 * Kebenaran langganan Pro (VULN-12): flag is_pro saja tidak cukup — kolom
 * subscription_expires_at harus ada di masa depan. Batas ketat: tepat sama
 * dengan `now` sudah dianggap berakhir.
 *
 * Masa berlaku kosong berarti pemberian manual oleh admin (PUT
 * /api/users/:id/pro menyetel is_pro tanpa tanggal), jadi tetap aktif;
 * jalur itu yang menjaga admin tidak terkunci dari kontennya sendiri.
 */
export const hasActivePro = (
  user: ProRelevantFields | null | undefined,
  now: Date | number = new Date(),
) => {
  if (!user || !effectiveIsPro(user)) return false;
  const raw = user.subscription_expires_at ?? user.subscriptionExpiresAt ?? null;
  if (raw === null || raw === undefined || raw === '') return true;
  const expiresAt = raw instanceof Date ? raw : new Date(String(raw));
  if (Number.isNaN(expiresAt.getTime())) return false;
  const nowMs = now instanceof Date ? now.getTime() : typeof now === 'number' ? now : Date.now();
  return expiresAt.getTime() > nowMs;
};

export const toPublicUser = (user: UserRow, now: Date | number = new Date()): PublicUser => {
  const isPro = hasActivePro(user, now);
  return {
    id: user.id,
    name: user.name || '',
    email: user.email || '',
    role: typeof user.role === 'string' ? user.role : 'user',
    login_method: typeof user.login_method === 'string' ? user.login_method : 'email',
    is_pro: isPro,

    subscription_expires_at: toIsoOrNull(user.subscription_expires_at),
    phone: user.phone || null,
    created_at: toIsoOrNull(user.created_at),
  };
};

/**
 * Mengambil pengguna terautentikasi dari request.
 *
 * Hanya boleh dipanggil dari handler yang sudah melewati `requireAuth`. Bila
 * dipanggil tanpa middleware itu, hasilnya galat 401 yang jelas — bukan
 * `TypeError` karena membaca properti dari `undefined`.
 */
export const requireUser = (req: Request): PublicUser => {
  if (!req.user) {
    throw createServiceError('Sesi masuk tidak ditemukan. Silakan masuk kembali.', {
      statusCode: 401,
      code: 'UNAUTHENTICATED',
    });
  }
  return req.user;
};

/**
 * Pasangan `requireUser` untuk jalur yang butuh baris database mentah
 * (mis. `GET /api/auth/me` yang membaca ulang data terbaru).
 */
export const requireAuthUser = (req: Request): UserRow => {
  if (!req.authUser) {
    throw createServiceError('Sesi masuk tidak ditemukan. Silakan masuk kembali.', {
      statusCode: 401,
      code: 'UNAUTHENTICATED',
    });
  }
  return req.authUser;
};

export const loadMembershipUser = async (userId: string): Promise<UserRow | null> => {
  if (!supabaseServer) return null;
  /* Galat database TIDAK boleh disamarkan jadi "pengguna tidak ada".
   * Kalau disembunyikan, requireAuth membalas 401 dan klien menghapus
   * token — satu kedip Supabase akan logout SELURUH pengguna. Galat
   * dilempar apa adanya supaya pemanggil bisa membalas 503. */
  const { data: supaUser, error } = await supabaseServer
    .from('users')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return (supaUser as UserRow | null) || null;
};

export const settleExpiredMembership = async (userId: string | null = null) => {
  const nowIso = new Date().toISOString();
  try {
    if (!supabaseServer) throw new Error('Supabase belum terkonfigurasi.');
    let subQuery = supabaseServer
      .from('subscriptions')
      .update({ status: 'Berakhir' })
      .eq('status', 'Aktif')
      .not('expires_at', 'is', null)
      .lt('expires_at', nowIso);
    if (userId) subQuery = subQuery.eq('user_id', userId);
    const { error: subscriptionError } = await subQuery;
    if (subscriptionError) throw subscriptionError;

    let userQuery = supabaseServer
      .from('users')
      .update({ is_pro: false, subscription_expires_at: null })
      .not('subscription_expires_at', 'is', null)
      .lt('subscription_expires_at', nowIso);
    if (userId) userQuery = userQuery.eq('id', userId);
    const { error: userError } = await userQuery;
    if (userError) throw userError;
  } catch (error) {
    console.warn(
      '[DB] Penegakan kedaluwarsa langganan dilewati:',
      error instanceof Error ? error.message : String(error),
    );
    throw error;
  }
};

export const TRANSACTION_PENDING_STATUS = 'pending';
const TRANSACTION_SUCCESS_STATUS = 'success';

const verificationTargetStatus = (action: 'approve' | 'reject'): 'success' | 'rejected' =>
  action === 'approve' ? TRANSACTION_SUCCESS_STATUS : 'rejected';

export const decideTransactionVerification = (
  currentStatus: string | null,
  action: 'approve' | 'reject',
) => {
  const targetStatus = verificationTargetStatus(action);
  if (currentStatus === TRANSACTION_PENDING_STATUS) {
    return { kind: 'apply', targetStatus };
  }
  if (currentStatus === targetStatus) {
    return { kind: 'idempotent', status: currentStatus };
  }
  return { kind: 'conflict', status: currentStatus ?? '', targetStatus };
};

/* Token membawa nomor versi sesi (auth_version). Menaikkan nomor itu —
 * saat logout atau reset password — membuat SEMUA token lama langsung
 * tidak berlaku, bukan hanya yang ada di perangkat pengguna. */
export const createSessionToken = (user: Pick<UserRow, 'id'> & { auth_version?: number | null }) =>
  jwt.sign({ sub: user.id, v: Number(user.auth_version ?? 0) }, activeJwtSecret, {
    expiresIn: JWT_EXPIRES_IN,
  });

/* Naikkan nomor versi sesi. Idempoten dan aman bila kolom belum ada
 * (basis data lama belum menjalankan PATCH): logout tetap berhasil di
 * sisi klien, hanya pencabutan token server yang belum berlaku. */
export const bumpAuthVersion = async (userId: string): Promise<boolean> => {
  if (!supabaseServer) return false;
  try {
    const { data, error: readError } = await supabaseServer
      .from('users')
      .select('auth_version')
      .eq('id', userId)
      .maybeSingle();
    if (readError) throw readError;

    const current = Number((data as { auth_version?: number | null } | null)?.auth_version ?? 0);
    const { error: writeError } = await supabaseServer
      .from('users')
      .update({ auth_version: current + 1 })
      .eq('id', userId);
    if (writeError) throw writeError;
    return true;
  } catch (error) {
    logger.warn('AUTH', 'Gagal menaikkan versi sesi', {
      userId,
      pesan: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
};

const getBearerToken = (authorization = '') => {
  const [scheme, token] = String(authorization).split(' ');
  return scheme?.toLowerCase() === 'bearer' ? token : null;
};

export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  const token = getBearerToken(req.get('authorization'));
  if (!token) {
    return res
      .status(401)
      .json({ success: false, message: 'Sesi masuk tidak ditemukan. Silakan masuk kembali.' });
  }

  let payload: { sub?: string; v?: number };
  try {
    payload = jwt.verify(token, activeJwtSecret) as { sub?: string; v?: number };
    if (typeof payload.sub !== 'string') throw new Error('Token sesi tidak memiliki sub.');
  } catch {
    return res
      .status(401)
      .json({ success: false, message: 'Sesi masuk telah berakhir. Silakan masuk kembali.' });
  }

  /* Pembacaan database DI LUAR blok catch token: kegagalan di sini berarti
   * server yang bermasalah, bukan sesi yang invalid. 401 akan membuat klien
   * menghapus token — 503 menjaga sesi tetap hidup sampai DB pulih. */
  let row: UserRow | null;
  try {
    row = await loadMembershipUser(payload.sub);
  } catch (dbError) {
    logger.error('AUTH', 'Gagal memuat data pengguna dari database', {
      userId: payload.sub,
      pesan: dbError instanceof Error ? dbError.message : String(dbError),
    });
    return res.status(503).json({
      success: false,
      message: 'Server sedang tidak tersedia. Coba lagi sebentar.',
    });
  }

  if (!row) {
    return res
      .status(401)
      .json({ success: false, message: 'Akun tidak lagi tersedia. Silakan masuk kembali.' });
  }

  /* Token versi lama dicabut (logout / reset password): nomornya tak cocok
   * dengan versi di database, jadi tokennya dianggap tak sah. */
  const tokenVersion = Number(payload.v ?? 0);
  const currentVersion = Number(row.auth_version ?? 0);
  if (tokenVersion !== currentVersion) {
    return res.status(401).json({
      success: false,
      message: 'Sesi masuk telah berakhir. Silakan masuk kembali.',
    });
  }

  req.authUser = row;
  req.user = toPublicUser(row);
  return next();
};

export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (req.user?.role !== 'admin') {
    return res
      .status(403)
      .json({ success: false, message: 'Akses ini hanya tersedia untuk administrator.' });
  }
  return next();
};
