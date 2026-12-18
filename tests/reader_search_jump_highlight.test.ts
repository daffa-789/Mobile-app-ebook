/**
 * Regresi sorotan kuning setelah lompat halaman — 11 Desember 2026.
 *
 * Alur yang diminta pembaca: buka panel Cari Kata, ketik kata, lihat daftar
 * halaman, tekan "Lompat Hal. N", dan langsung tampak huruf yang dicari
 * tersorot kuning di halaman tujuan.
 *
 * Dua sebab lama yellow mark tidak pernah terlihat:
 *
 * 1. Pembaca teks menjepit nomor tujuan ke totalPages saat lompatan. Saat
 *    naskah belum selesai dimuat, totalPages masih 1 — lompatan mendarat di
 *    halaman 1 dan kata yang dicari tidak ada di sana, jadi tidak ada sorotan.
 * 2. Kanvas PDF native tidak bisa menyorot teks di dalam halaman. Teks
 *    terindeks halaman tujuan harus otomatis dibuka setelah lompatan.
 *
 * Server dan pembaca sudah memakai pemecah halaman yang sama (lihat
 * tests/docx_page_alignment.test.ts), jadi nomor halaman dari daftar hasil
 * selalu menunjuk halaman yang memuat kata tersebut.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { paginateText, searchPages, splitTextForHighlight } from '../shared/textSearch.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative: string) => fs.readFileSync(path.join(root, relative), 'utf8');
const readerSrc = () => read('mobile-app/src/screens/ReaderScreen.tsx');

/** Ambil blok lompatan halaman beserta helper pemuat sorotan. */
function jumpBlock() {
  const src = readerSrc();
  const start = src.indexOf('const handleJumpToPage');
  const end = src.indexOf('const increaseFont');
  assert.ok(start > 0, 'blok lompatan harus ada');
  assert.ok(end > start, 'blok lompatan harus ada');
  return src.slice(start, end);
}

test('lompatan halaman menyimpan nomor tujuan apa adanya', () => {
  const block = jumpBlock();
  assert.ok(
    !/setCurrentPage\(Math\.min\(/.test(block),
    'nomor tujuan tidak boleh dijepit ke totalPages: saat naskah belum dimuat, totalPages = 1',
  );
  assert.match(block, /scrollToTextPage\(target\)/);
  const src = readerSrc();
  assert.match(
    src,
    /pendingTextPage\.current = page/,
    'nomor tujuan harus disimpan untuk scroll setelah potongan naskah diukur',
  );
});

test('pembaca teks menggulir terus tanpa bilah tombol halaman', () => {
  const src = readerSrc();
  assert.match(src, /safeCurrentPage = Math\.min\(Math\.max\(1, currentPage\), totalPages\)/);
  assert.ok(!src.includes('Sebelumnya'), 'tombol Sebelumnya tidak boleh ada');
  assert.ok(!src.includes('Berikutnya'), 'tombol Berikutnya tidak boleh ada');
  assert.ok(!src.includes('bottomBar'), 'bilah bawah lama harus dibuang');
  assert.match(src, /onScroll=\{handleTextScroll\}/, 'halaman aktif mengikuti posisi gulir');
  assert.match(src, /scrollTo\(\{ y: Math\.max\(0, y - 8\), animated \}\)/);
});

test('kotak "Teks Terindeks" dihapus dari pembaca PDF', () => {
  const src = readerSrc();
  assert.ok(!src.includes('pdfHighlightBox'), 'kotak teks terindeks tidak boleh ada');
  assert.ok(!src.includes('Teks Terindeks'), 'judul kotak tidak boleh muncul');
  assert.ok(!src.includes('loadPageHighlight'), 'tak ada lagi pemuatan teks terindeks halaman');
  assert.ok(
    !/\/pages\/\$\{/.test(src),
    'aplikasi tak boleh memanggil endpoint halaman - kotaknya sudah dibuang',
  );
  assert.ok(!src.includes('Sorotan Hal'), 'tombol "Sorotan Hal." ikut dibuang');
});

test('bilah sorotan PDF ditutup lewat tombol "Tutup teks"', () => {
  const src = readerSrc();
  assert.match(src, /Tutup teks/);
  assert.match(
    src,
    /onPress=\{\(\) => setActiveSearchQuery\(''\)\}/,
    'tombol harus menghentikan kata kunci aktif',
  );
});

test('lompatan tetap mengaktifkan kata kunci supaya lompatan berikutnya tepat', () => {
  const block = jumpBlock();
  assert.match(block, /setActiveSearchQuery\(queryText\)/);
});

test('halaman tujuan lompatan memuat kata yang dicari dan tersorot kuning', () => {
  const teks = Array.from(
    { length: 30 },
    (_, i) =>
      `Paragraf ${i + 1} berisi bimbingan praktis mujahadah syahriyah untuk pengamal Wahidiyah.`,
  ).join('\n\n');

  const pages = paginateText(teks);
  assert.ok(pages.length > 1, 'teks uji harus terpecah jadi beberapa halaman');

  const hasil = searchPages(
    pages.map((text, idx) => ({ pageNumber: idx + 1, text })),
    'Wahidiyah',
  );
  assert.ok(hasil.matches.length > 0, 'kata kunci harus ditemukan');

  const halamanTujuan = hasil.matches[0].pageNumber;
  const segmen = splitTextForHighlight(pages[halamanTujuan - 1], 'Wahidiyah');
  assert.ok(
    segmen.some((s) => s.isMatch),
    'huruf yang dicari harus tersorot kuning pada halaman tujuan',
  );
});

test('pembaca teks menyorot potongan yang dibaca memakai kata kunci aktif', () => {
  const src = readerSrc();
  assert.match(src, /text=\{pageText\}/);
  assert.match(src, /query=\{activeSearchQuery\}/);
});

test('pratinjau "Sorotan Penuh" tidak boleh kembali ke panel pencarian', () => {
  const panel = read('mobile-app/src/components/BookSearchPanel.tsx');
  assert.ok(!panel.includes('Sorotan Penuh'), 'pratinjau sorotan penuh sudah dibuang');
  assert.ok(!panel.includes('openPreview'));
});
