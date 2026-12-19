import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  aggregateIndexTerms,
  findTextOccurrences,
  paginateText,
  searchPages,
  splitInputPages,
  splitTextForHighlight,
  tokenizePageText,
} from '../shared/textSearch.ts';

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

test('Sistem Pengindeksan Materi & Pencarian Teks Sorotan Kuning (Ringkas)', async (t) => {
  await t.test('1. splitTextForHighlight memecah kata dan kalimat untuk sorotan kuning', () => {
    const sample = 'Amalan Sholawat\nWahidiyah berfaidah menjernihkan hati.';
    const segments = splitTextForHighlight(sample, 'sholawat wahidiyah');
    const matched = segments.filter((s) => s.isMatch).map((s) => s.text);

    assert.equal(matched.length, 1);
    assert.equal(matched[0], 'Sholawat\nWahidiyah');
    assert.equal(segments.map((s) => s.text).join(''), sample);
  });

  await t.test(
    '2. tokenizePageText mengindeks kata dan istilah bertanda petik (book_index)',
    () => {
      const tokens = tokenizePageText(
        "Mujahadah Usbu'iyah dan Ma'rifat Billah dalam Sholawat Wahidiyah.",
      );
      const map = new Map(tokens.map((item) => [item.token, item]));

      assert.ok(map.has("usbu'iyah"));
      assert.ok(map.has("ma'rifat"));
      assert.equal(map.get('wahidiyah').frequency, 1);
      assert.ok(Array.isArray(map.get('mujahadah').positions));
    },
  );

  await t.test(
    '3. searchPages menangani buku 120 halaman dan mengembalikan cuplikan + nomor halaman',
    () => {
      const pages = [];
      for (let i = 1; i <= 120; i += 1) {
        pages.push({
          pageNumber: i,
          text:
            i === 42 || i === 108
              ? `Halaman ${i}: Bimbingan praktis mujahadah syahriyah untuk pengamal Wahidiyah.`
              : `Halaman ${i}: Materi kuliah umum dan catatan pengajian rutin.`,
        });
      }

      const start = performance.now();
      const res = searchPages(pages, 'mujahadah syahriyah', { includePageText: true });
      const elapsedMs = performance.now() - start;

      assert.equal(res.totalMatchedPages, 2);
      assert.equal(res.totalMatches, 2);
      assert.deepEqual(
        res.matches.map((m) => m.pageNumber),
        [42, 108],
      );
      const firstMatch = res.matches[0];
      assert.ok(firstMatch, 'harus ada kecocokan pertama');
      assert.ok(firstMatch.occurrences[0]?.segments.some((s) => s.isMatch));
      assert.ok((firstMatch.pageText ?? '').includes('mujahadah syahriyah'));
      assert.ok(elapsedMs < 250, `Pencarian 120 halaman terlalu lambat: ${elapsedMs}ms`);

      type IndexToken = Parameters<typeof aggregateIndexTerms>[0][number];
      const allTokens: IndexToken[] = [];
      for (const pg of pages.slice(0, 10)) {
        for (const tok of tokenizePageText(pg.text)) {
          allTokens.push({ ...tok, pageNumber: pg.pageNumber });
        }
      }
      const aggregated = aggregateIndexTerms(allTokens, 20);
      assert.ok(aggregated.some((x) => x.token === 'materi' && x.pages.length === 10));
    },
  );

  await t.test(
    '4. splitInputPages memisahkan penanda [HALAMAN N], form-feed, & paginateText teks',
    () => {
      const marked = '[HALAMAN 1]\nIsi bab satu.\n[HALAMAN 2]\nBimbingan mujahadah Wahidiyah.';
      const byMarker = splitInputPages(marked);
      assert.equal(byMarker.length, 2);
      assert.equal(byMarker[1].pageNumber, 2);
      assert.ok(findTextOccurrences(byMarker[1].text, 'mujahadah').length === 1);

      const byFeed = splitInputPages('Halaman awal\fHalaman kedua');
      assert.equal(byFeed.length, 2);

      const longTxt = Array.from(
        { length: 12 },
        (_, i) => `Paragraf ${i + 1}: ` + 'Wahidiyah '.repeat(35),
      ).join('\n\n');
      assert.equal(splitInputPages(longTxt).length, paginateText(longTxt).length);
    },
  );

  await t.test('5. Ekstraksi teks otomatis terpisah dan dipakai layanan indeks', async () => {
    const extractSrc = read('server/lib/textExtract.ts');
    assert.ok(extractSrc.includes("import('mammoth')"), 'DOCX diekstrak dengan mammoth');
    assert.ok(extractSrc.includes('loadPdfjs()'), 'PDF diekstrak dengan pdfjs');
    assert.ok(extractSrc.includes('export async function extractBookPages'));

    const runtimeSrc = read('server/lib/pdfjsRuntime.ts');
    assert.ok(runtimeSrc.includes("import('pdfjs-dist/legacy/build/pdf.mjs')"));
    assert.ok(
      runtimeSrc.includes("import('pdfjs-dist/legacy/build/pdf.worker.mjs')"),
      'Worker pdfjs harus diimpor literal agar Vercel menyertakannya',
    );
    assert.ok(read('server/lib/pdfPages.ts').includes('loadPdfjs'));

    const indexingSrc = read('server/services/indexing_service.ts');
    assert.ok(indexingSrc.includes('extractBookPages'), 'Layanan indeks memakai ekstraktor');
    assert.equal(indexingSrc.includes('mammoth'), false, 'Pustaka berat tidak dimuat statis');
    assert.equal(indexingSrc.includes('pdfjs-dist'), false, 'Pustaka berat tidak dimuat statis');

    const booksServiceSrc = read('server/services/books_service.ts');
    assert.ok(booksServiceSrc.includes('isExtractableBook'), 'Unggahan memicu indeks otomatis');
    assert.ok(booksServiceSrc.includes('mammoth'), 'Pembaca DOCX bawaan tetap memakai mammoth');

    const { isExtractableBook, joinPdfTextItems, assertExtractSize, MAX_EXTRACT_BYTES } =
      await import('../server/lib/textExtract.ts');
    assert.equal(isExtractableBook('pdf'), true);
    assert.equal(isExtractableBook({ content_name: 'naskah.docx' }), true);
    assert.equal(isExtractableBook('txt'), false);
    assert.doesNotThrow(() => assertExtractSize(MAX_EXTRACT_BYTES), 'tepat 25 MB masih diterima');
    assert.throws(
      () => assertExtractSize(MAX_EXTRACT_BYTES + 1),
      /terlalu besar/,
      'batas 25 MB berlaku sama untuk PDF dan DOCX',
    );
    assert.equal(
      joinPdfTextItems([
        { str: 'Mujahadah' },
        { str: 'syahriyah' },
        { str: '.', hasEOL: true },
        { str: 'Wahidiyah' },
      ]),
      'Mujahadah syahriyah.\nWahidiyah',
      'Spasi antar potongan pdfjs disusun tanpa spasi sebelum tanda baca',
    );
  });

  await t.test('6. Route Express, SQL, Admin, dan Mobile UI terpasang aman & terproteksi', () => {
    const routesSrc = read('server/routes/books_routes.ts');
    const searchPos = routesSrc.indexOf("'/books/search'");
    const statusPos = routesSrc.indexOf("'/books/index-status'");
    const idPos = routesSrc.indexOf("'/books/:id'");
    assert.ok(searchPos > 0 && statusPos > 0 && idPos > 0);
    assert.ok(searchPos < idPos && statusPos < idPos, 'Rute statis harus sebelum /books/:id');
    assert.match(routesSrc, /'\/books\/:id\/index'[\s\S]*?requireAuth,[\s\S]*?requireAdmin/);
    assert.match(routesSrc, /'\/books\/:id\/search'[\s\S]*?requireAuth/);

    const highlightSrc = read('mobile-app/src/components/HighlightedText.tsx');
    assert.ok(highlightSrc.includes('#FDE047'), 'Sorotan teks harus berwarna kuning (#FDE047)');

    const readerSrc = read('mobile-app/src/screens/ReaderScreen.tsx');
    assert.ok(readerSrc.includes('<BookSearchPanel'));
    assert.ok(readerSrc.includes('<HighlightedText'));

    const modalSrc = read('src/admin-page/features/admin/BookModal.tsx');
    assert.ok(modalSrc.includes('index_text'), 'Admin harus dapat menempel/memuat teks indeks');

    const sqlSrc = read('supabase_database/fullsetup.sql');
    assert.ok(sqlSrc.includes('CREATE TABLE public.book_pages'));
    assert.ok(sqlSrc.includes('CREATE TABLE public.book_index'));
    assert.ok(sqlSrc.includes('ALTER TABLE public.book_index ENABLE ROW LEVEL SECURITY'));
  });
});
