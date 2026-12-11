/**
 * Route Layer — Pengguna.
 *
 * Ekstraksi DTO, middleware otorisasi, dan respons HTTP. Logika database ada di
 * `server/services/users_service.js`.
 */

import { Router } from 'express';
import { requireAdmin, requireAuth } from '../auth.ts';
import { badRequest, internalErrorDetail, wrap } from '../lib/http.ts';
import { paramString } from '../lib/query.ts';
import { parseBooleanFlag } from '../lib/validate.ts';
import { logger } from '../logger.ts';
import {
  createUser,
  deleteUser,
  listUsers,
  setUserPro,
  updateProfile,
  updateUserRole,
} from '../services/users_service.ts';

export const usersRouter = Router();

// PUT /api/users/profile — Pembaruan profil pengguna mandiri (nama)
usersRouter.put('/users/profile', requireAuth, async (req, res) => {
  try {
    const sessionUser = req.user;
    const authUser = req.authUser;
    if (!sessionUser || !authUser || typeof authUser.id !== 'string') {
      return res.status(401).json({ success: false, message: 'Sesi tidak valid.' });
    }
    const { user, name } = await updateProfile({
      userId: sessionUser.id,
      name: typeof req.body.name === 'string' ? req.body.name : '',
      authUser: { ...authUser, id: authUser.id },
    });

    logger.data('PROFILE', 'Profil diperbarui', { id: sessionUser.id, name });

    res.json({ success: true, message: 'Profil berhasil diperbarui.', user });
  } catch (error) {
    const details =
      typeof error === 'object' && error !== null ? (error as Record<string, unknown>) : {};
    if (details.statusCode === 400 && typeof details.message === 'string') {
      return badRequest(res, details.message);
    }
    res.status(500).json({
      success: false,
      message: 'Gagal memperbarui profil.',
      error: internalErrorDetail(error),
    });
  }
});

// GET /api/users — Daftar seluruh pengguna sistem (Admin)
usersRouter.get(
  '/users',
  requireAuth,
  requireAdmin,
  wrap(async (_req, res) => {
    res.json({ success: true, users: await listUsers() });
  }),
);

// PUT /api/users/:id/role — Ubah peran/role pengguna (Admin)
usersRouter.put(
  '/users/:id/role',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actorId = req.user?.id;
    if (!actorId) return res.status(401).json({ success: false, message: 'Sesi tidak valid.' });
    const role = req.body.role === 'admin' || req.body.role === 'user' ? req.body.role : null;
    if (!role) return badRequest(res, 'Role harus user atau admin');
    await updateUserRole({ actorId, id: paramString(req.params.id), role });
    res.json({ success: true, message: `Role pengguna berhasil diubah ke ${role}` });
  }),
);

// PUT /api/users/:id/pro — Ubah status keanggotaan Pro pengguna (Admin)
usersRouter.put(
  '/users/:id/pro',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const isPro = parseBooleanFlag(req.body.is_pro);
    await setUserPro({ id: paramString(req.params.id), isPro });
    res.json({
      success: true,
      message: `Status Pro pengguna berhasil ${isPro ? 'diaktifkan' : 'dinonaktifkan'}`,
    });
  }),
);

// POST /api/users — Tambah akun pengguna baru secara manual (Admin)
usersRouter.post(
  '/users',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const name = typeof req.body.name === 'string' ? req.body.name : '';
    const email = typeof req.body.email === 'string' ? req.body.email : '';
    const role = req.body.role === 'admin' || req.body.role === 'user' ? req.body.role : undefined;
    const isPro = parseBooleanFlag(req.body.is_pro);
    const password = typeof req.body.password === 'string' ? req.body.password : undefined;
    const { userId, temporaryPassword } = await createUser({
      name,
      email,
      role,
      isPro,
      password,
    });

    const created: {
      success: boolean;
      message: string;
      userId: string;
      temporaryPassword?: string | null;
    } = { success: true, message: 'Pengguna berhasil ditambahkan', userId };
    if (temporaryPassword) created.temporaryPassword = temporaryPassword;
    res.status(201).json(created);
  }),
);

// DELETE /api/users/:id — Hapus akun pengguna (Admin)
usersRouter.delete(
  '/users/:id',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const actorId = req.user?.id;
    if (!actorId) return res.status(401).json({ success: false, message: 'Sesi tidak valid.' });
    await deleteUser({ actorId, id: paramString(req.params.id) });
    res.json({ success: true, message: 'Pengguna berhasil dihapus' });
  }),
);
