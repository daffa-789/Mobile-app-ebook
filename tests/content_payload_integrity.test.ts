import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/*
 * Regresi 10 Desember 2026 — dua hal yang membuat aplikasi berat:
 *
 * 1. Sampul buku disimpan di database sebagai data URL base64 (ratusan KB).
 *    Respons server ikut membawa payload itu di SETIAP daftar buku, jadi
 *    satu GET /api/books untuk 20 buku membawa ratusan KB gambar yang
 *    sebenarnya bisa dilayani sendiri lewat /api/books/:id/thumbnail.
 * 2. Berkas .docx adalah ZIP: 25 MB terkompresi bisa mengembang jadi
 *    ratusan MB teks setelah dekompresi, lalu dipaginasi dan ditulis ke
 *    database per halaman.
 */

const ROOT_DIR = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

test('Sampul buku tak lagi ikut payload daftar (L3)', async (t) => {
  await t.test('respons membawa cover_path, bukan data URL base64', async () => {
    const { toBookResponse } = await import('../server/lib/bookFormat.ts');

    const base64Cover = 'data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEADs';
    const response = toBookResponse({
      id: 'buku-1',
      title: 'Kitab',
      cover_url: base64Cover,
      content_size: 10,
    });

    assert.equal(
      (response as { cover_url?: unknown }).cover_url,
      undefined,
      'payload base64 tak boleh ikut terkirim di respons',
    );
    assert.equal(
      (response as { cover_path?: unknown }).cover_path,
      '/api/books/buku-1/thumbnail',
      'klien harus diberi path thumbnail untuk diambil sendiri',
    );
    assert.equal(response.has_thumbnail, true, 'penanda sampul tetap ada');
  });

  await t.test(
    'sampul yang diganti memberi URL baru (cache tak menyodorkan sampul lama)',
    async () => {
      const { toBookResponse } = await import('../server/lib/bookFormat.ts');

      const response = toBookResponse({
        id: 'buku-3',
        title: 'Kitab',
        cover_url: 'data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEADs',
        updated_at: '2026-12-11T21:32:25.041+07:00',
      });

      assert.match(
        (response as { cover_path?: string }).cover_path ?? '',
        /^\/api\/books\/buku-3\/thumbnail\?v=/,
        'URL sampul harus berubah saat sampul diganti',
      );
    },
  );

  await t.test('tanpa sampul, tak ada cover_path', async () => {
    const { toBookResponse } = await import('../server/lib/bookFormat.ts');
    const response = toBookResponse({ id: 'buku-2', title: 'Tanpa Sampul' });
    assert.equal((response as { cover_path?: unknown }).cover_path, undefined);
    assert.equal(response.has_thumbnail, false);
  });

  await t.test('klien absolutkan path relatif jadi URL penuh', async () => {
    const { absoluteApiUrl } = await import('../shared/apiUrl.ts');
    assert.equal(
      absoluteApiUrl('/api/books/buku-1/thumbnail', 'http://localhost:5000/api'),
      'http://localhost:5000/api/books/buku-1/thumbnail',
    );
    assert.equal(
      absoluteApiUrl('/books/buku-1/thumbnail', 'http://localhost:5000/api'),
      'http://localhost:5000/api/books/buku-1/thumbnail',
    );
    assert.equal(
      absoluteApiUrl('/api/books/x/thumbnail', 'https://api.contoh.id/api'),
      'https://api.contoh.id/api/books/x/thumbnail',
    );
    assert.equal(
      absoluteApiUrl('https://cdn.contoh.id/a.png', 'http://localhost:5000/api'),
      'https://cdn.contoh.id/a.png',
      'URL absolut harus apa adanya',
    );
  });

  await t.test('body tak bisa menyetel kolom sampul', () => {
    const schema = read('server/lib/validate.ts');
    assert.ok(
      !/cover_url:\s*z\.string\(\)/.test(schema),
      'cover_url tak boleh lagi diterima di schema input buku',
    );
  });
});

test('Ekstraksi DOCX dibatasi (L4)', async (t) => {
  await t.test('teks hasil mammoth dipotong pada batas', () => {
    const src = read('server/lib/textExtract.ts');
    assert.match(src, /export const MAX_EXTRACT_CHARS/, 'harus ada batas karakter');
    assert.match(
      src,
      /extracted\.slice\(0,\s*MAX_EXTRACT_CHARS\)/,
      'hasil ekstraksi harus dipotong sebelum dipaginasi',
    );
  });

  await t.test('batasnya jauh di bawah batas masuk 25 MB', async () => {
    const { MAX_EXTRACT_BYTES, MAX_EXTRACT_CHARS } = await import('../server/lib/textExtract.ts');
    assert.ok(MAX_EXTRACT_BYTES > 0 && MAX_EXTRACT_CHARS > 0);
    assert.ok(
      MAX_EXTRACT_CHARS < MAX_EXTRACT_BYTES,
      'batas teks harus lebih kecil dari batas berkas masuk',
    );
  });
});
