/**
 * Regresi 12 November 2026 — nonce OIDC pada login browser + CSP enforced.
 *
 * Dua temuan yang dikunci:
 *  1. CSP_ENFORCE=1 TIDAK melindungi UI web: header Helmet hanya melekat pada
 *     respons Express (/api/*). Halaman statis Vercel butuh header sendiri,
 *     untuk SEMUA rute (bukan cuma "/" dan "/index.html"), tapi tidak boleh
 *     menimpa CSP hash milik halaman handoff Google di /api/*.
 *  2. Jalur native SDK v17 tidak bisa mengirim nonce tanpa APK baru, sedangkan
 *     jalur browser (URL disusun server) bisa — murni deploy Vercel.
 *
 * Semua perubahan di sini bersifat server/web: tanpa APK baru dan tanpa OTA.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CSP_DIRECTIVES } from '../server/config.ts';
import { MOBILE_HANDOFF_HEADERS } from '../server/lib/googleHandoff.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative: string) => fs.readFileSync(path.join(ROOT, relative), 'utf8');
const json = (relative: string) => JSON.parse(read(relative));

/* Satu policy: vercel.json / vercel.admin.json wajib identik dengan direktif
 * Helmet, supaya halaman statis dan /api/* tidak punya aturan yang beda. */
const policyFromConfig = Object.entries(CSP_DIRECTIVES)
  .map(([directive, values]) => `${directive} ${values.join(' ')}`)
  .join('; ');

test('googleMobileStart menerbitkan nonce 128-bit dan menguncinya di state', () => {
  const src = read('server/controllers/auth_controller.ts');
  const start = src.slice(
    src.indexOf('export async function googleMobileStart'),
    src.indexOf('const parseCookies'),
  );
  assert.match(start, /crypto\.randomBytes\(16\)/, 'nonce >= 128 bit dari CSPRNG');
  assert.match(start, /kind: 'oauth_state', platform: 'mobile', nonce/);
  assert.ok(!start.includes('Math.random'), 'nonce tidak boleh bisa diprediksi');

  const urlLine = start.split('\n').find((line) => line.includes('const url =')) || '';
  assert.match(urlLine, /&nonce=\$\{encodeURIComponent\(nonce\)\}/, 'nonce ikut ke Google');
  assert.match(urlLine, /prompt=select_account/, 'pemilih akun tidak boleh hilang');
  assert.match(start, /MOBILE_STATE_PREFIX \+ state/, 'state tetap ditandai mobile');
  /* Nonce hanya boleh hidup di payload state sekali pakai, bukan di respons
   * JSON yang bisa dibaca bebas sebelum redirect. */
  const responseLine = start.split('\n').find((line) => line.includes('res.json({')) || '';
  assert.ok(!responseLine.includes('nonce'), 'nonce tidak boleh dikirim terpisah ke klien');
});

test('callback mobile menolak state tanpa nonce; alur web tetap kompatibel', () => {
  const src = read('server/controllers/auth_controller.ts');
  const callback = src.slice(src.indexOf('export async function googleCallback'));

  assert.match(callback, /let expectedNonce = null;/);
  assert.match(callback, /expectedNonce = typeof redeemed\.nonce === 'string'/);
  assert.match(
    callback,
    /if \(isMobile && !expectedNonce\)/,
    'state mobile tanpa nonce TIDAK boleh membuat pengecekan nonce terlewat',
  );
  /* Periksa blok pemanggilan, bukan format satu baris: cara penulisan argumen
   * boleh berubah, yang penting nilainya benar-benar diteruskan. */
  const verifyCall = callback.match(/verifyGoogleOAuthCode\(\{[\s\S]*?\}\)/);
  assert.ok(verifyCall, 'pemanggilan verifyGoogleOAuthCode harus ditemukan');
  assert.match(
    verifyCall[0],
    /expectedNonce/,
    'nonce diteruskan ke verifikasi id_token',
  );
  assert.match(callback, /expectedState === rawState/, 'alur web berbasis cookie tetap utuh');
  assert.match(callback, /replyMobileHandoff\(res,/, 'kegagalan tetap kembali ke aplikasi');
});

test('pembanding nonce constant-time dan pengecekan bersifat opsional', () => {
  const service = read('server/services/auth/google_oauth_service.ts');
  assert.match(service, /expectedNonce = ''/, 'alur web tanpa nonce tetap diterima');
  assert.match(service, /expectedNonce && !nonceMatches\(payload\.nonce, expectedNonce\)/);
  assert.match(service, /crypto\.timingSafeEqual/);

  /* Jalankan fungsi aslinya, bukan cuma cocokkan teks: VM memastikan perilaku
   * perbandingan (panjang beda, nilai beda, nilai hilang) benar-benar benar. */
  const fnSource = service.match(
    /const nonceMatches = \((?:received:\s*unknown),\s*(?:expected:\s*string)\) => \{([\s\S]*?)\n\};/,
  )?.[1];
  assert.ok(fnSource, 'definisi nonceMatches ditemukan');
  const nonceMatches = vm.runInNewContext(`((received, expected) => {${fnSource}\n})`, {
    Buffer,
    crypto,
  });
  assert.equal(nonceMatches('abc', 'abc'), true);
  assert.equal(nonceMatches('abd', 'abc'), false);
  assert.equal(nonceMatches('abcd', 'abc'), false);
  assert.equal(nonceMatches(undefined, 'abc'), false);
  assert.equal(nonceMatches('', ''), true);
});

test('CSP ditegakkan di produksi, report-only di dev, override tetap ada', () => {
  const reportOnlyFor = (overrides: Record<string, string | undefined>) => {
    const env = { ...process.env };
    for (const key of ['NODE_ENV', 'VERCEL', 'CSP_ENFORCE']) delete env[key];
    Object.assign(env, overrides);
    return (
      execFileSync(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          "import { CSP_REPORT_ONLY } from './server/config.ts'; process.stdout.write(String(CSP_REPORT_ONLY));",
        ],
        { cwd: ROOT, env, encoding: 'utf8' },
      ).trim() === 'true'
    );
  };

  assert.equal(reportOnlyFor({ NODE_ENV: 'production' }), false, 'produksi enforced');
  assert.equal(reportOnlyFor({ VERCEL: '1' }), false, 'Vercel dianggap produksi');
  assert.equal(reportOnlyFor({ NODE_ENV: 'development' }), true, 'lokal report-only');
  assert.equal(
    reportOnlyFor({ NODE_ENV: 'production', CSP_ENFORCE: '0' }),
    true,
    'CSP_ENFORCE=0 = jalur mundur cepat tanpa redeploy kode',
  );
  assert.equal(reportOnlyFor({ NODE_ENV: 'development', CSP_ENFORCE: '1' }), false);
});

test('CSP halaman Next.js enforced untuk semua rute, dengan inline flight yang disengaja', () => {
  const nextConfig = read('next.config.ts');
  assert.match(nextConfig, /source: '\/:path\*'/, 'CSP berlaku untuk semua halaman');
  assert.match(nextConfig, /Content-Security-Policy/);
  assert.match(nextConfig, /X-Content-Type-Options/);

  /* App Router menyuntik flight script inline; tanpa 'unsafe-inline' halaman
   * /admin mati. Ini berbeda dari policy API yang tetap ketat di /api/*. */
  assert.match(nextConfig, /script-src 'self' 'unsafe-inline'/, 'inline flight diizinkan');
  assert.match(nextConfig, /object-src 'none'/);
  assert.match(nextConfig, /frame-ancestors 'none'/);
  assert.match(nextConfig, /base-uri 'self'/);
  assert.ok(!nextConfig.includes('Content-Security-Policy-Report-Only'));

  const vercel = json('vercel.json');
  assert.equal(vercel.headers, undefined, 'header tidak lagi diduplikasi di vercel.json');
  assert.equal(vercel.framework, 'nextjs');
  assert.deepEqual(vercel.regions, ['sin1']);
});

test('halaman handoff Google tetap menimpa CSP global dengan hash sendiri', () => {
  assert.match(policyFromConfig, /script-src 'self'/);
  assert.ok(!policyFromConfig.includes('sha256-'), 'hash tidak boleh bocor ke policy global');
  assert.match(MOBILE_HANDOFF_HEADERS['Content-Security-Policy'], /script-src 'sha256-/);
  assert.equal(
    MOBILE_HANDOFF_HEADERS['Content-Security-Policy-Report-Only'],
    MOBILE_HANDOFF_HEADERS['Content-Security-Policy'],
  );
  assert.match(policyFromConfig, /img-src 'self' data: blob: https:\/\/\*\.supabase\.co/);
});

test('kill-switch service worker lama tetap tersedia', () => {
  const cleaner = read('service-workers/sw-cleanup.ts');
  assert.match(cleaner, /getRegistrations/);
  assert.match(cleaner, /caches\s*\.keys\(\)/);
  assert.match(read('next.config.ts'), /source: '\/sw\.js'/, 'SW tidak boleh ter-cache');
});

test('rilis 0.1.9 tetap memakai Hermes & runtime appVersion', () => {
  const appJson = json('app.json');
  assert.equal(appJson.expo.version, '0.1.9');
  assert.equal(appJson.expo.android.versionCode, 11);
  assert.deepEqual(appJson.expo.runtimeVersion, { policy: 'appVersion' });
});
