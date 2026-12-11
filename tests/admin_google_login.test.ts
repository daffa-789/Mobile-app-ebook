/**
 * Regresi masuk Google untuk panel admin — 11 Desember 2026.
 *
 * Panel admin hanya menerima email+kata sandi. Akun yang didaftarkan lewat
 * Google tidak punya password (login_method='google', password IS NULL), jadi
 * pemilik tidak bisa masuk ke panel admin sama sekali — dan tanpa panel
 * admin, tugas unggah naskah (yang memicu indeks otomatis) mustahil dikerjakan.
 *
 * Jalur baru memakai OAuth Google milik server yang sama dengan alur aplikasi:
 * klien Google, redirect_uri, dan callback dipakai ulang. Karena itu tidak
 * ada konfigurasi baru di konsol Google.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative: string) => fs.readFileSync(path.join(root, relative), 'utf8');

test('rute awal OAuth Google untuk peramban terdaftar', () => {
  const routes = read('server/routes/auth_routes.ts');
  assert.match(routes, /authRouter\.get\('\/google', wrap\(googleStart\)\)/);
  /* Callback harus tetap ada dan tidak boleh tertimpa rute statis '/google'. */
  assert.match(routes, /authRouter\.get\('\/google\/callback', wrap\(googleCallback\)\)/);
});

test('state OAuth disimpan di cookie SameSite=Lax sebagai proteksi CSRF', () => {
  const controller = read('server/controllers/auth_controller.ts');
  const start = controller.slice(
    controller.indexOf('export async function googleStart'),
    controller.indexOf('export async function googleMobileStart'),
  );
  assert.ok(start.length > 0, 'googleStart harus ada');
  assert.match(start, /google_oauth_state=/, 'cookie state wajib dipegang');
  assert.match(start, /SameSite=Lax/);
  assert.match(start, /crypto\.randomBytes\(16\)/, 'state harus acak');
  assert.match(start, /accounts\.google\.com\/o\/oauth2\/v2\/auth/);
});

test('redirect_uri sama persis dengan alur aplikasi (tanpa konfigurasi Google baru)', () => {
  const controller = read('server/controllers/auth_controller.ts');
  const start = controller.slice(
    controller.indexOf('export async function googleStart'),
    controller.indexOf('export async function googleMobileStart'),
  );
  const callback = controller.slice(
    controller.indexOf('export async function googleCallback'),
    controller.indexOf('export async function exchange'),
  );
  const snippet =
    'process.env.GOOGLE_OAUTH_REDIRECT_URI || `${frontendOrigin}/api/auth/google/callback`';
  assert.ok(start.includes(snippet), 'start wajib memakai redirect_uri yang sama');
  assert.ok(callback.includes(snippet), 'callback wajib memakai redirect_uri yang sama');
});

test('callback web membandingkan state dengan cookie sebelum menukar kode', () => {
  const controller = read('server/controllers/auth_controller.ts');
  assert.match(controller, /cookies\.google_oauth_state/);
  assert.match(controller, /expectedState === rawState/);
});

test('halaman /auth/success menukar kode sekali pakai menjadi sesi', () => {
  const page = read('src/app/auth/success/page.tsx');
  assert.match(page, /\/api\/auth\/exchange/, 'kode wajib ditukar lewat endpoint tukar sesi');
  assert.match(page, /saveSession\(/, 'sesi harus disimpan agar panel admin mengenali');
  assert.match(page, /router\.replace\('\/admin'\)/);
});

test('panel admin punya tombol Masuk dengan Google', () => {
  const login = read('src/admin-page/features/admin/AdminLogin.tsx');
  assert.match(login, /Masuk dengan Google/);
  assert.match(login, /\/api\/auth\/google/);
});
