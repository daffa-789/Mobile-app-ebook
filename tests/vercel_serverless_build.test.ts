/**
 * Regresi fungsi serverless Vercel — 10 Desember 2026.
 *
 * Produksi (mobile-app-ebook.vercel.app/api) membalas 500 untuk SEMUA rute
 * sejak deploy 19:30. Penyebabnya bukan logika server, tapi cara Vercel
 * menjalankan folder `api/`:
 *
 * - Folder `api/` dijalankan TANPA bundling. Setiap berkas .ts ditranspile
 *   menjadi .js, tetapi specifier import TIDAK ditulis ulang. Jadi
 *   `import '../server/app.ts'` tetap menunjuk berkas .ts yang tidak ada di
 *   bundel (yang tersedia `server/app.js`) -> ERR_MODULE_NOT_FOUND ->
 *   fungsi mati sebelum sempat menangani request -> 500.
 * - Node ESM tidak menebak ekstensi: impor relatif tanpa ekstensi juga 500.
 *
 * Perbaikannya: API dikompilasi lebih dulu ke `dist-api/` dengan
 * rewriteRelativeImportExtensions (TS 5.7+) sehingga specifier .ts ditulis
 * ulang menjadi .js dan cocok dengan berkas hasil kompilasi.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
const exists = (rel: string) => fs.existsSync(path.join(ROOT_DIR, rel));

test('vercel.json menjalankan build API sebelum build Next', () => {
  const vercel = JSON.parse(read('vercel.json'));
  assert.equal(vercel.buildCommand, 'npm run build:vercel', 'buildCommand wajib ada');
  assert.ok(vercel.functions['api/index.ts'], 'fungsi api/index.ts wajib terdaftar');
});

test('skrip build:api memakai tsconfig.api.json', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.match(pkg.scripts['build:api'], /tsconfig\.api\.json/);
  assert.match(pkg.scripts['build:vercel'], /build:api/);

  const tsconfig = JSON.parse(read('tsconfig.api.json'));
  assert.equal(tsconfig.compilerOptions.rewriteRelativeImportExtensions, true);
  assert.equal(tsconfig.compilerOptions.outDir, 'dist-api');
  assert.equal(tsconfig.compilerOptions.allowImportingTsExtensions, true);
});

test('api/index.ts menunjuk hasil kompilasi, bukan sumber .ts', () => {
  const entry = read('api/index.ts');
  assert.match(entry, /\.\.\/dist-api\/server\/app\.js/);
  assert.ok(
    !/from '\.\.\/server\/[^']*\.ts'/.test(entry),
    'impor .ts dari entry akan rusak di Vercel (specifier tak ditulis ulang)',
  );
});

test('tidak ada impor relatif tanpa ekstensi di server/ shared/ api/', () => {
  const pattern = /(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g;
  const offenders: string[] = [];

  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(path.join(ROOT_DIR, dir), { withFileTypes: true })) {
      const rel = dir + '/' + entry.name;
      if (entry.isDirectory()) {
        walk(rel);
        continue;
      }
      if (!entry.name.endsWith('.ts')) continue;
      const src = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
      for (const match of src.matchAll(pattern)) {
        if (!/\.(ts|tsx|js|mjs|cjs|json)$/.test(match[1])) {
          offenders.push(rel + ' -> ' + match[1]);
        }
      }
    }
  };

  for (const dir of ['server', 'shared', 'api']) walk(dir);
  assert.deepEqual(offenders, [], 'Node ESM tak menebak ekstensi');
});

test('rahasia lokal tak ikut ter-upload ke Vercel', () => {
  const ignore = read('.vercelignore');
  assert.match(ignore, /^\.env$/m);
  assert.match(ignore, /^\.otp-dev-store\.json$/m);
});

test('dist-api adalah artefak build, bukan sumber', () => {
  assert.ok(exists('tsconfig.api.json'), 'tsconfig.api.json wajib ada');
  /* Hasil emit tak diperiksa di sini (butuh proses build); yang dijaga adalah
   * aturan konfigurasi yang membuat emit itu benar. */
  assert.match(read('.gitignore'), /^\/dist-api\/$/m, 'dist-api tak boleh ikut ter-commit');
});
