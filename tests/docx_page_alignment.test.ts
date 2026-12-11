/**
 * Regresi keselarasan halaman DOCX — 11 Desember 2026.
 *
 * Server (penulis indeks) dan pembaca harus memecah naskah dengan cara yang
 * sama persis. Sebelumnya server memakai mammoth.extractRawText, yang memberi
 * paragraf terpisah satu baris (\n), sedangkan pembaca memakai
 * convertToHtml -> sanitizeHtml -> htmlToPlainText, yang memberi paragraf
 * terpisah dua baris (\n\n).
 *
 * Karena pemisah paragraf berbeda, paginasi keduanya tidak cocok: satu
 * DOCX bisa menjadi 1 halaman di indeks tapi 7 halaman di pembaca. Akibatnya
 * nomor halaman dari /api/books/:id/search menunjuk halaman yang salah,
 * tombol "Lompat Hal. N" mendarat di halaman tanpa kata itu, dan sorotan
 * kuning tidak pernah terlihat.
 *
 * Aturan: server WAJIB lewat jalur HTML yang sama dengan pembaca.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { htmlToPlainText, paginateText, splitInputPages } from '../shared/textSearch.ts';

const ROOT_DIR = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

test('ekstraksi DOCX di server memakai jalur yang sama dengan pembaca', () => {
  const src = read('server/lib/textExtract.ts');
  assert.match(src, /convertToHtml/, 'harus lewat HTML seperti pembaca');
  assert.ok(
    !/mammoth\.extractRawText\(/.test(src),
    'extractRawText memberi pemisah paragraf berbeda sehingga nomor halaman tidak cocok',
  );
  assert.match(src, /htmlToPlainText/, 'teks polos harus sama seperti pembaca');
  assert.match(src, /sanitizeHtml/, 'HTML harus disanitasi seperti rute /html');
});

test('rute /html dan indeks memakai sanitasi yang sama', () => {
  const booksService = read('server/services/books_service.ts');
  assert.match(booksService, /convertToHtml/, 'rute /html memakai mammoth.convertToHtml');
  assert.match(booksService, /sanitizeHtml/, 'rute /html menyanitasi HTML');
});

test('splitInputPages dan paginateText menghasilkan halaman yang sama', () => {
  const teks = Array.from(
    { length: 30 },
    (_, i) => `Paragraf ke-${i + 1} berisi kalimat panjang agar paginasi terpecah. `,
  ).join('\n\n');

  const viaSplit = splitInputPages(teks).map((page) => page.text);
  const viaPaginate = paginateText(teks);

  assert.deepEqual(viaSplit, viaPaginate, 'kedua jalur paginasi harus identik');
  assert.ok(viaSplit.length > 1, 'teks uji harus memuat lebih dari satu halaman');
});

test('teks HTML dan teks polos memetakan ke halaman yang sama', () => {
  const paragraf = ['Kalimat pertama untuk penanda.', 'Kalimat kedua untuk penanda.'];
  const html = `<p>${paragraf.join('</p><p>')}</p>`;
  const polos = htmlToPlainText(html);

  assert.deepEqual(
    splitInputPages(polos).map((page) => page.text),
    paginateText(polos),
    'indeks dan pembaca harus memotong pada batas yang sama',
  );
});
