/**
 * Service Layer — Manajemen Pengguna dan Profil Akun.
 *
 * Mengelola manipulasi data tabel `users`, validasi hak akses administratif,
 * pembaruan status keanggotaan Pro, serta pembuatan dan penghapusan akun.
 *
 * @module server/services/users_service
 */

import crypto from 'crypto';
import { requireSupabaseServer } from '../db.ts';
import { generateId, hashPassword, normalizeEmail, toPublicUser } from '../auth.ts';
import { createServiceError } from '../lib/errors.ts';
import { ENDED_SUBSCRIPTION_STATUS } from '../lib/membership.ts';
import { parseBooleanFlag } from '../lib/validate.ts';

/**
 * Memperbarui nama lengkap profil pengguna yang sedang login.
 *
 * @param {object} params - Parameter pembaruan profil
 * @param {string} params.userId - ID pengguna target
 * @param {string} params.name - Nama lengkap baru
 * @param {object} params.authUser - Data pengguna terotentikasi saat ini
 * @returns {Promise<{ user: object, name: string }>} Data pengguna terbarui
 */
export async function updateProfile({
  userId,
  name,
  authUser,
}: {
  userId: string;
  name: string;
  authUser: Record<string, unknown> & { id: string };
}) {
  if (!name || !name.trim()) {
    throw createServiceError('Nama lengkap wajib diisi.', { statusCode: 400 });
  }

  const { data: updatedUser, error } = await requireSupabaseServer()
    .from('users')
    .update({ name: name.trim() })
    .eq('id', userId)
    .select('*')
    .maybeSingle();
  if (error) throw error;

  /* Nilai dari `Record<string, unknown>` harus disempitkan satu per satu ke
   * literal union kolom; tanpa itu `role` melebar menjadi `string` dan tidak
   * lagi cocok dengan bentuk baris `users`. */
  const role: 'user' | 'admin' | null =
    authUser.role === 'admin' ? 'admin' : authUser.role === 'user' ? 'user' : null;
  const loginMethod: 'email' | 'google' | null =
    authUser.login_method === 'google'
      ? 'google'
      : authUser.login_method === 'email'
        ? 'email'
        : null;

  const fallbackUser = {
    id: authUser.id,
    name: typeof authUser.name === 'string' ? authUser.name : '',
    email: typeof authUser.email === 'string' ? authUser.email : '',
    role,
    login_method: loginMethod,
    is_pro: typeof authUser.is_pro === 'boolean' ? authUser.is_pro : false,
    subscription_expires_at:
      typeof authUser.subscription_expires_at === 'string'
        ? authUser.subscription_expires_at
        : null,
    phone: typeof authUser.phone === 'string' ? authUser.phone : null,
    created_at: typeof authUser.created_at === 'string' ? authUser.created_at : null,
  };
  return { user: toPublicUser(updatedUser || fallbackUser), name: name.trim() };
}

/**
 * Mengambil seluruh daftar pengguna untuk tabel administrasi.
 *
 * @returns {Promise<Array<object>>} Daftar pengguna dalam representasi publik (tanpa hash password)
 */
export async function listUsers() {
  const { data, error } = await requireSupabaseServer()
    .from('users')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((user) => toPublicUser(user));
}

/**
 * Memperbarui peran (role) pengguna (user / admin) dengan pencegahan pencabutan akses mandiri.
 *
 * @param {object} params - Parameter perubahan peran
 * @param {string} params.actorId - ID admin pelaku aksi
 * @param {string} params.id - ID pengguna target
 * @param {'user'|'admin'} params.role - Peran baru
 * @returns {Promise<void>}
 */
export async function updateUserRole({
  actorId,
  id,
  role,
}: {
  actorId: string;
  id: string;
  role: 'user' | 'admin';
}) {
  if (id === actorId && role !== 'admin') {
    throw createServiceError('Anda tidak dapat mencabut hak akses admin akun sendiri.', {
      statusCode: 400,
    });
  }

  if (!['user', 'admin'].includes(role)) {
    throw createServiceError('Role harus user atau admin', { statusCode: 400 });
  }

  const { data: updatedRows, error } = await requireSupabaseServer()
    .from('users')
    .update({ role })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!updatedRows?.length) {
    throw createServiceError('Pengguna tidak ditemukan', { statusCode: 404 });
  }
}

/**
 * Mengubah status keanggotaan Pro pengguna secara manual oleh admin.
 *
 * @param {object} params - Parameter status Pro
 * @param {string} params.id - ID pengguna target
 * @param {boolean} params.isPro - Status keanggotaan baru
 * @returns {Promise<void>}
 */
export async function setUserPro({ id, isPro }: { id: string; isPro: boolean }) {
  const supabase = requireSupabaseServer();
  const { data: updatedRows, error } = await supabase
    .from('users')
    .update({ is_pro: isPro, subscription_expires_at: null })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!updatedRows?.length) {
    throw createServiceError('Pengguna tidak ditemukan', { statusCode: 404 });
  }

  if (!isPro) {
    const { error: subscriptionError } = await supabase
      .from('subscriptions')
      .update({ status: ENDED_SUBSCRIPTION_STATUS })
      .eq('user_id', id)
      .eq('status', 'Aktif');
    if (subscriptionError) throw subscriptionError;
  }
}

/**
 * Membuat akun pengguna baru secara manual melalui panel admin.
 *
 * @param {object} params - Data pengguna baru
 * @param {string} params.name - Nama lengkap
 * @param {string} params.email - Alamat email
 * @param {'user'|'admin'} [params.role='user'] - Peran akun
 * @param {boolean} [params.isPro=false] - Status Pro awal
 * @param {string} [params.password] - Password opsional (dibuat acak bila kosong)
 * @returns {Promise<{ userId: string, temporaryPassword: string|null }>} Hasil pembuatan akun
 */
export async function createUser({
  name,
  email,
  role,
  isPro,
  password,
}: {
  name: string;
  email: string;
  role?: 'user' | 'admin';
  isPro?: boolean;
  password?: string;
}) {
  if (!name || !email) {
    throw createServiceError('Nama dan email wajib diisi', { statusCode: 400 });
  }

  if (password && String(password).length < 8) {
    throw createServiceError('Password minimal 8 karakter', { statusCode: 400 });
  }

  const normalizedEmail = normalizeEmail(email);
  const supabase = requireSupabaseServer();
  const { data: existing, error: lookupError } = await supabase
    .from('users')
    .select('id')
    .eq('email', normalizedEmail)
    .limit(1);
  if (lookupError) throw lookupError;
  if (existing && existing.length > 0) {
    throw createServiceError('Email sudah terdaftar', { statusCode: 409 });
  }

  const temporaryPassword = password || crypto.randomBytes(6).toString('hex');
  const id = generateId('usr');

  const { error } = await supabase.from('users').insert({
    id,
    name: name.trim(),
    email: normalizedEmail,
    password: await hashPassword(temporaryPassword),
    role: role === 'admin' ? 'admin' : 'user',
    login_method: 'email',
    is_pro: parseBooleanFlag(isPro),
  });
  if (error) throw error;

  return { userId: id, temporaryPassword: password ? null : temporaryPassword };
}

/**
 * Menghapus akun pengguna dari database (mencegah penghapusan akun admin sendiri).
 *
 * @param {object} params - Parameter penghapusan akun
 * @param {string} params.actorId - ID admin pelaku aksi
 * @param {string} params.id - ID pengguna target yang akan dihapus
 * @returns {Promise<void>}
 */
export async function deleteUser({ actorId, id }: { actorId: string; id: string }) {
  if (id === actorId) {
    throw createServiceError('Anda tidak dapat menghapus akun sendiri.', { statusCode: 400 });
  }

  const { data, error } = await requireSupabaseServer()
    .from('users')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data?.length) throw createServiceError('Pengguna tidak ditemukan', { statusCode: 404 });
}
