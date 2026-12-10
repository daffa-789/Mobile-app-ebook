import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/*
 * Regresi 10 Desember 2026 — logout harus benar-benar mencabut sesi.
 *
 * Sebelumnya logout hanya menghapus token di perangkat. Token JWT berlaku
 * 12 jam dan isinya cuma { sub }, tanpa nomor versi — jadi token yang bocor
 * (HP hilang, log proxy) tetap dipakai meski pengguna sudah menekan
 * "Keluar". Reset password juga tidak mencabut sesi, padahal tujuan reset
 * biasanya justru "akun saya dibajak".
 *
 * Perbaikannya: kolom auth_version. Tiap token membawa nomornya; logout dan
 * reset password menaikkannya sehingga semua token lama langsung mati.
 */

const ROOT_DIR = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

test('Logout mencabut sesi di server, bukan hanya di perangkat', async (t) => {
  await t.test('kolom auth_version ada di skema', () => {
    const sql = read('supabase_database/fullsetup.sql');
    assert.match(
      sql,
      /ADD COLUMN IF NOT EXISTS auth_version INT NOT NULL DEFAULT 0/,
      'kolom auth_version harus dibuat (idempotent)',
    );
  });

  await t.test('token membawa nomor versi sesi', () => {
    const src = read('server/auth.ts');
    assert.match(
      src,
      /jwt\.sign\([\s\S]{0,120}?v: Number\(user\.auth_version \?\? 0\)/,
      'token harus membawa auth_version',
    );
    assert.match(
      src,
      /tokenVersion !== currentVersion/,
      'requireAuth harus membandingkan versi token dengan versi database',
    );
  });

  await t.test('ada endpoint logout yang menaikkan versi', async () => {
    const routes = read('server/routes/auth_routes.ts');
    assert.match(
      routes,
      /authRouter\.post\('\/logout', requireAuth, wrap\(logout\)\)/,
      'POST /api/auth/logout harus terdaftar dan butuh sesi',
    );

    const controller = read('server/controllers/auth_controller.ts');
    assert.match(
      controller,
      /export async function logout[\s\S]{0,400}?bumpAuthVersion/,
      'handler logout harus menaikkan versi sesi',
    );
  });

  await t.test('reset password juga mencabut sesi lama', () => {
    const reset = read('server/services/auth/password_reset_service.ts');
    assert.match(
      reset,
      /bumpAuthVersion\(targetAccount\.id\)/,
      'reset password harus menaikkan versi sesi',
    );
  });

  await t.test('klien memanggil endpoint logout sebelum membersihkan sesi lokal', () => {
    const mobile = read('mobile-app/src/context/AuthContext.tsx');
    const mobileLogout = mobile.slice(mobile.indexOf('const logout = async'));
    assert.match(
      mobileLogout,
      /apiRequest\('\/api\/auth\/logout'/,
      'mobile harus memanggil logout server',
    );
    assert.match(mobileLogout, /clearSession\(\)/, 'sesi lokal tetap dibersihkan');

    const admin = read('src/admin-page/context/AppContext.tsx');
    assert.match(admin, /apiRequest\('\/api\/auth\/logout'/, 'admin harus memanggil logout server');
  });
});
