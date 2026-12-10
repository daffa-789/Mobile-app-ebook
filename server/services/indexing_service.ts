/**
 * Service Layer — Pengindeksan Materi & Pencarian Teks Dalam Buku (Ringkas).
 *
 * Sumber teks, berurutan: masukan Admin (`rawText`/`pages`), berkas teks polos
 * (TXT/MD/CSV/RTF), lalu ekstraksi otomatis PDF/DOCX dari Storage. Ekstraksi
 * biner berada di `server/lib/textExtract.js` agar pustaka berat tetap dimuat
 * secara dinamis.
 */

import { supabaseServer } from '../db.js';
import { hasActivePro } from '../auth.js';
import { createServiceError } from '../lib/errors.ts';
import { readContentBuffer } from '../lib/storage.ts';
import { extOfBook, extractBookPages, isExtractableBook } from '../lib/textExtract.js';
import { logger } from '../logger.ts';
import {
  aggregateIndexTerms,
  searchPages,
  splitInputPages,
  tokenizePageText,
} from '../../shared/textSearch.ts';

const PLAIN_TEXT_EXTS = new Set(['txt', 'md', 'csv', 'rtf']);
const MAX_CACHE_BOOKS = 15;
const memoryCache = new Map();

function setMemoryCache(bookId, entry) {
  if (memoryCache.has(bookId)) memoryCache.delete(bookId);
  else if (memoryCache.size >= MAX_CACHE_BOOKS) {
    const oldest = memoryCache.keys().next().value;
    if (oldest) memoryCache.delete(oldest);
  }
  memoryCache.set(bookId, entry);
}

export function clearMemoryIndexCache(bookId) {
  if (bookId) memoryCache.delete(bookId);
  else memoryCache.clear();
}

const isMissingTableError = (err) => {
  const code = String(err?.code || '');
  const msg = String(err?.message || '').toLowerCase();
  return code === 'PGRST205' || code === '42P01' || msg.includes('does not exist') || msg.includes('could not find the table');
};

/* DB yang belum punya tabel indeks bukan galat aplikasi: kembalikan false
 * supaya pemanggil memakai fallback cache memori. */
async function checkDbResult(query) {
  const { error } = await query;
  if (!error) return true;
  if (isMissingTableError(error)) return false;
  throw error;
}

function assertViewerCanRead(book, viewer) {
  const user = viewer?.user;
  if (book.is_locked && !hasActivePro(viewer?.authUser || user) && user?.role !== 'admin') {
    throw createServiceError('Buku ini khusus pembaca Pro. Aktifkan paket Pro untuk membukanya.', {
      statusCode: 403,
    });
  }
}

async function loadBookForIndex(bookId) {
  const { data, error } = await supabaseServer
    .from('books')
    .select('id, title, pages, is_locked, content_url, content_name, content_extension')
    .eq('id', bookId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw createServiceError('Buku tidak ditemukan', { statusCode: 404 });
  return data;
}

const extOf = (book) => extOfBook(book);

export const isPlainTextBook = (bookOrExt) => {
  const ext = typeof bookOrExt === 'string' ? bookOrExt.toLowerCase().replace(/^\./, '') : extOf(bookOrExt);
  return PLAIN_TEXT_EXTS.has(ext);
};

async function persistIndexToDb(bookId, pages, indexRows) {
  if (!(await checkDbResult(supabaseServer.from('book_index').delete().eq('book_id', bookId)))) return false;
  if (!(await checkDbResult(supabaseServer.from('book_pages').delete().eq('book_id', bookId)))) return false;

  /* Hapus lalu insert: membangun ulang indeks harus membuang token lama.
   * Pemanggilan ganda dalam satu instance sudah digabung oleh buildInFlight;
   * benturan lintas instance ditangkap pemanggil dan jatuh ke cache memori. */
  for (let i = 0; i < pages.length; i += 50) {
    const batch = pages.slice(i, i + 50).map((p) => ({
      book_id: bookId,
      page_number: p.pageNumber,
      content_text: p.text,
      word_count: p.wordCount,
    }));
    if (!(await checkDbResult(supabaseServer.from('book_pages').insert(batch)))) return false;
  }

  for (let i = 0; i < indexRows.length; i += 400) {
    const batch = indexRows.slice(i, i + 400).map((r) => ({
      book_id: bookId,
      token: r.token,
      page_number: r.pageNumber,
      frequency: r.frequency,
      positions: r.positions,
    }));
    if (!(await checkDbResult(supabaseServer.from('book_index').insert(batch)))) return false;
  }
  return true;
}

const buildInFlight = new Map();

/**
 * Membangun indeks materi buku. Sumber teks, berurutan:
 * 1. `pages`/`rawText` dari Admin (koreksi manual, atau PDF hasil pindai),
 * 2. isi berkas teks polos (TXT/MD/CSV/RTF) di Storage,
 * 3. ekstraksi otomatis PDF/DOCX dari Storage.
 *
 * Pemanggilan ganda untuk buku yang sama dalam satu instance digabung agar
 * ekstraksi berat tidak berjalan dua kali.
 */
export function buildBookIndex(bookId, options: any = {}) {
  const key = `${bookId}:${options.rawText ? 'text' : Array.isArray(options.pages) ? 'pages' : 'auto'}`;
  const running = buildInFlight.get(key);
  if (running) return running;

  const task = buildBookIndexOnce(bookId, options).finally(() => buildInFlight.delete(key));
  buildInFlight.set(key, task);
  return task;
}

async function buildBookIndexOnce(bookId, { rawText, pages: customPages }: any = {}) {
  const book = await loadBookForIndex(bookId);

  let pages = [];
  let source = 'admin-pages';

  if (Array.isArray(customPages) && customPages.length > 0) {
    pages = customPages
      .map((p, idx) => {
        const text = String(p?.text || '').trim();
        return {
          pageNumber: Number(p?.pageNumber) || idx + 1,
          text,
          wordCount: text ? text.split(/\s+/).length : 0,
        };
      })
      .filter((p) => p.text.length > 0);
  } else if (typeof rawText === 'string' && rawText.trim()) {
    pages = splitInputPages(rawText);
    source = 'admin-text';
  } else if (book.content_url && isPlainTextBook(book)) {
    const buffer = await readContentBuffer(book.content_url);
    pages = splitInputPages(buffer.toString('utf-8'));
    source = 'plain-text';
  } else if (book.content_url && isExtractableBook(book)) {
    const buffer = await readContentBuffer(book.content_url);
    pages = await extractBookPages(book, buffer);
    source = extOfBook(book);

    /* PDF hasil pindai tidak punya lapisan teks. Halaman kosong tetap
     * disimpan agar nomor halaman akurat, tetapi bila semuanya kosong tidak
     * ada gunanya menulis indeks. */
    if (pages.length === 0 || pages.every((p) => !p.text.trim())) {
      throw createServiceError(
        'Tidak ada teks yang dapat diekstrak dari berkas ini. Jika PDF hasil pindai, tempel teksnya pada kolom indeks atau unggah PDF yang memiliki lapisan teks.',
        { statusCode: 422 },
      );
    }
  } else {
    throw createServiceError(
      'Format berkas ini belum mendukung indeks otomatis. Tempel teksnya pada kolom indeks di formulir Ubah Buku.',
      { statusCode: 400 },
    );
  }

  if (pages.length === 0) {
    throw createServiceError('Teks untuk indeks pencarian masih kosong', { statusCode: 400 });
  }

  const indexRows = [];
  for (const page of pages) {
    for (const item of tokenizePageText(page.text)) {
      indexRows.push({
        token: item.token,
        pageNumber: page.pageNumber,
        frequency: item.frequency,
        positions: item.positions,
      });
    }
  }

  let storageMode = 'database';
  try {
    if (!(await persistIndexToDb(bookId, pages, indexRows))) storageMode = 'memory-fallback';
  } catch (err) {
    logger.warn('INDEX', 'Gagal menyimpan indeks ke DB, memakai cache memori', {
      bookId,
      pesan: String(err?.message || err).slice(0, 140),
    });
    storageMode = 'memory-fallback';
  }

  const terms = aggregateIndexTerms(indexRows, 150);
  setMemoryCache(bookId, { bookId, pages, indexRows, terms, updatedAt: new Date().toISOString() });

  return {
    bookId,
    title: book.title,
    indexedPages: pages.length,
    totalTokens: indexRows.length,
    uniqueTerms: terms.length,
    storage: storageMode,
    source,
  };
}

async function ensureBookPages(book) {
  const cached = memoryCache.get(book.id);
  if (cached?.pages?.length) return { pages: cached.pages, terms: cached.terms, source: 'cache' };

  const { data: rows, error } = await supabaseServer
    .from('book_pages')
    .select('page_number, content_text, word_count')
    .eq('book_id', book.id)
    .order('page_number', { ascending: true });

  if (!error && Array.isArray(rows) && rows.length > 0) {
    const pages = rows.map((r) => ({
      pageNumber: r.page_number,
      text: r.content_text || '',
      wordCount: Number(r.word_count || 0),
    }));
    setMemoryCache(book.id, { bookId: book.id, pages, terms: null, updatedAt: new Date().toISOString() });
    return { pages, terms: null, source: 'database' };
  }
  if (error && !isMissingTableError(error)) throw error;

  if (book.content_url && (isPlainTextBook(book) || isExtractableBook(book))) {
    try {
      const built = await buildBookIndex(book.id);
      const after = memoryCache.get(book.id);
      return { pages: after?.pages || [], terms: after?.terms || [], source: built.storage };
    } catch (err) {
      /* PDF pindai atau berkas rusak: pencarian tetap boleh berjalan dengan
       * hasil kosong, bukan menggagalkan seluruh permintaan. */
      logger.warn('INDEX', 'Indeks otomatis gagal saat pencarian', {
        bookId: book.id,
        pesan: String(err?.message || err).slice(0, 140),
      });
    }
  }
  return { pages: [], terms: [], source: 'empty' };
}

export async function getBookIndex({ bookId, viewer, limit = 100 }) {
  const book = await loadBookForIndex(bookId);
  assertViewerCanRead(book, viewer);

  const { data: rows, error } = await supabaseServer
    .from('book_index')
    .select('token, page_number, frequency')
    .eq('book_id', bookId)
    .order('frequency', { ascending: false })
    .limit(2000);

  if (!error && Array.isArray(rows) && rows.length > 0) {
    const terms = aggregateIndexTerms(rows, limit);
    return { bookId, title: book.title, indexed: true, totalPages: Number(book.pages || 1), totalTerms: terms.length, terms, source: 'database' };
  }
  if (error && !isMissingTableError(error)) throw error;

  const loaded = await ensureBookPages(book);
  const terms = loaded.terms || aggregateIndexTerms(
    loaded.pages.flatMap((p) => tokenizePageText(p.text).map((t) => ({ ...t, pageNumber: p.pageNumber }))),
    limit,
  );
  return {
    bookId,
    title: book.title,
    indexed: loaded.pages.length > 0,
    totalPages: loaded.pages.length || Number(book.pages || 1),
    totalTerms: terms.length,
    terms,
    source: loaded.source,
  };
}

export async function getBookPageText({ bookId, pageNumber, viewer }) {
  const book = await loadBookForIndex(bookId);
  assertViewerCanRead(book, viewer);

  const targetPage = Math.max(1, Number.parseInt(pageNumber, 10) || 1);
  const loaded = await ensureBookPages(book);
  const found = loaded.pages.find((p) => p.pageNumber === targetPage);
  if (!found) {
    throw createServiceError(`Halaman ${targetPage} belum tersedia pada indeks buku`, { statusCode: 404 });
  }
  return { bookId, pageNumber: found.pageNumber, totalPages: loaded.pages.length, text: found.text, source: loaded.source };
}

export async function searchBookContent({ bookId, query, viewer, includePageText = true }) {
  const trimmed = String(query || '').trim();
  if (!trimmed) throw createServiceError('Kata kunci pencarian wajib diisi', { statusCode: 400 });

  const book = await loadBookForIndex(bookId);
  assertViewerCanRead(book, viewer);

  const loaded = await ensureBookPages(book);
  return {
    bookId,
    title: book.title,
    indexed: loaded.pages.length > 0,
    totalPages: loaded.pages.length || Number(book.pages || 1),
    source: loaded.source,
    ...searchPages(loaded.pages, trimmed, { includePageText }),
  };
}

export async function searchAllBooks({ query, viewer }) {
  const trimmed = String(query || '').trim();
  if (!trimmed) throw createServiceError('Kata kunci pencarian wajib diisi', { statusCode: 400 });

  const { data: allBooks, error } = await supabaseServer
    .from('books')
    .select('id, title, pages, is_locked, cover_url, content_url, content_name, content_extension')
    .order('created_at', { ascending: false });
  if (error) throw error;

  const canPro = hasActivePro(viewer?.authUser || viewer?.user) || viewer?.user?.role === 'admin';
  const results = [];

  for (const book of (allBooks || []).filter((b) => !b.is_locked || canPro)) {
    try {
      const loaded = await ensureBookPages(book);
      if (!loaded.pages.length) continue;
      const found = searchPages(loaded.pages, trimmed, { includePageText: false, maxPages: 8 });
      if (found.totalMatches > 0) {
        results.push({
          bookId: book.id,
          title: book.title,
          isLocked: Boolean(book.is_locked),
          totalPages: loaded.pages.length || Number(book.pages || 1),
          totalMatches: found.totalMatches,
          totalMatchedPages: found.totalMatchedPages,
          matches: found.matches.slice(0, 5),
        });
      }
    } catch (err) {
      logger.warn('INDEX', 'Lewati buku saat pencarian global', { bookId: book.id, pesan: String(err?.message || err).slice(0, 120) });
    }
  }
  return { query: trimmed, totalBooksMatched: results.length, results };
}

export async function getBooksIndexStatus() {
  const { data, error } = await supabaseServer.from('book_pages').select('book_id, page_number');
  if (error) {
    if (isMissingTableError(error)) {
      const statusMap = {};
      for (const [bookId, entry] of memoryCache.entries()) {
        statusMap[bookId] = { indexed: true, indexedPages: entry.pages?.length || 0, source: 'memory-fallback' };
      }
      return { statusMap, tableReady: false };
    }
    throw error;
  }
  const counts = {};
  for (const row of data || []) counts[row.book_id] = (counts[row.book_id] || 0) + 1;
  const statusMap = {};
  for (const [bookId, indexedPages] of Object.entries(counts)) {
    statusMap[bookId] = { indexed: true, indexedPages, source: 'database' };
  }
  return { statusMap, tableReady: true };
}