/**
 * Service Layer — Katalog Buku.
 *
 * Seluruh query Supabase dan aturan bisnis katalog (pencarian, pemfilteran
 * akses Pro, konversi naskah) ada di sini. Masukan dan keluaran berupa data
 * polos; kegagalan yang merupakan bagian aturan bisnis dilempar sebagai
 * `createServiceError` sehingga route tinggal meneruskannya ke `fail()`.
 */

import path from 'path';
import mammoth from 'mammoth';
import { requireSupabaseServer } from '../db.ts';
import { generateId, hasActivePro } from '../auth.ts';
import { safeContentMime } from '../lib/http.ts';
import { createServiceError } from '../lib/errors.ts';
import { toDataUrl, toWebp } from '../lib/images.ts';
import { matchesContentExtension } from '../lib/sniff.ts';
import { safeContentName, toBookResponse, requireThumbnailMime } from '../lib/bookFormat.ts';
import { PDF_PAGE_PROBE_MAX_BYTES, countPdfPages } from '../lib/pdfPages.ts';
import { BOOK_FIELDS, CONTENT_EXTENSIONS } from '../lib/constants.ts';
import { bookInputSchema, parseBooleanFlag } from '../lib/validate.ts';
import { sanitizeHtml } from '../lib/sanitizeHtml.ts';
import { isExtractableBook } from '../lib/textExtract.ts';
import { buildBookIndex, clearMemoryIndexCache } from './indexing_service.ts';
import { logger } from '../logger.ts';
import type { Database } from '../types/database.ts';
import {
  CONTENT_BUCKET,
  CONTENT_MAX_BYTES,
  CONTENT_PATH_PREFIX,
  createUploadTicket,
  contentRef,
  headBytes,
  objectInfo,
  readContentBuffer,
  removeContent,
  resolveReadUrl,
} from '../lib/storage.ts';

const UPLOAD_PATH_PATTERN = /^naskah\/[a-z0-9-]+\/[A-Za-z0-9._-]+$/;

const MAX_CONTENT_MB = Math.round(CONTENT_MAX_BYTES / 1048576);

const CONTENT_FORMAT_MESSAGE = 'Konten hanya mendukung PDF atau DOCX.';

type StoredContentFields = {
  content_url: string;
  content_name: string;
  content_extension: string;
  content_size: number;
  pages?: number;
};

type BookRow = Database['public']['Tables']['books']['Row'];
type BookSelect =
  | typeof BOOK_FIELDS
  | 'cover_url'
  | 'content_url'
  | 'content_extension'
  | 'content_url, content_name, content_extension, is_locked';
type Viewer =
  | {
      user?: (Parameters<typeof hasActivePro>[0] & { role?: string | null }) | null;
      authUser?: Parameters<typeof hasActivePro>[0];
    }
  | null
  | undefined;

type BookUpdate = {
  title: string;
  pages?: number;
  is_locked: boolean;
  updated_at: string;
  cover_url?: string;
  content_url?: string;
  content_name?: string;
  content_extension?: string;
  content_size?: number;
};

/** Berkasnya sudah ada di penyimpanan; diperiksa ukuran dan isi aslinya. */
const storedContentFields = async (
  contentPath: string,
  originalName?: string,
): Promise<StoredContentFields> => {
  if (typeof contentPath !== 'string' || !UPLOAD_PATH_PATTERN.test(contentPath)) {
    throw createServiceError('Lokasi konten tidak valid. Unggah ulang berkasnya.', {
      statusCode: 415,
    });
  }
  const extension = path.extname(contentPath).toLowerCase();
  if (!CONTENT_EXTENSIONS.has(extension)) {
    throw createServiceError(CONTENT_FORMAT_MESSAGE, { statusCode: 415 });
  }
  const info = await objectInfo(contentPath);
  const size = Number(info?.size) || 0;
  if (!info || size <= 0) {
    throw createServiceError('Berkas konten belum sampai ke penyimpanan. Coba unggah ulang.', {
      statusCode: 415,
    });
  }
  if (size > CONTENT_MAX_BYTES) {
    throw createServiceError(`Ukuran konten maksimal ${MAX_CONTENT_MB} MB.`, { statusCode: 415 });
  }
  const head = await headBytes(contentPath);
  if (!head || !(await matchesContentExtension(head, extension))) {
    throw createServiceError(
      `Isi berkas tidak cocok dengan ekstensi ${extension}. Periksa apakah berkasnya benar-benar jenis tersebut.`,
      { statusCode: 415 },
    );
  }
  const fields: StoredContentFields = {
    content_url: contentRef(contentPath),
    content_name: String(originalName || path.basename(contentPath)),
    content_extension: extension.replace(/^\./, ''),
    content_size: size,
  };

  /* Jumlah halaman dibaca dari berkasnya, bukan dari angka yang diketik di
   * formulir. Hanya PDF yang bisa dihitung tanpa konversi; DOCX memakai
   * angka input apa adanya karena "halaman" di sana bergantung tata letak.
   */
  if (extension === '.pdf' && size <= PDF_PAGE_PROBE_MAX_BYTES) {
    const counted = await countPdfPages(await readContentBuffer(fields.content_url));
    if (counted) fields.pages = counted;
  }

  return fields;
};

/** Aturan akses naskah: buku terkunci hanya untuk Pro aktif atau admin. */
const assertCanRead = (book: Partial<Pick<BookRow, 'is_locked'>>, viewer: Viewer): void => {
  const user = viewer?.user;
  const isAdmin = user?.role === 'admin';
  if (book.is_locked && !hasActivePro(viewer?.authUser || user) && !isAdmin) {
    throw createServiceError('Buku ini khusus pembaca Pro. Aktifkan paket Pro untuk membukanya.', {
      statusCode: 403,
    });
  }
};

const loadBookRow = async (id: string, columns: BookSelect): Promise<Partial<BookRow> | null> => {
  const { data, error } = await requireSupabaseServer()
    .from('books')
    .select(columns)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data as Partial<BookRow> | null;
};

/**
 * Mengambil daftar buku katalog dengan filter pencarian dan opsi pengurutan.
 *
 * @param {object} [options] - Opsi filter dan sorting
 * @param {string} [options.search] - Kata kunci pencarian judul
 * @param {'oldest'|'title_asc'|'title_desc'|'newest'} [options.sort] - Metode pengurutan
 * @returns {Promise<Array<object>>} Daftar buku terformat
 */
export async function listBooks({ search, sort }: { search?: unknown; sort?: unknown } = {}) {
  let query = requireSupabaseServer().from('books').select(BOOK_FIELDS);

  if (search && typeof search === 'string') {
    const trimmed = search.trim();
    if (trimmed) {
      const safe = trimmed.replace(/[%_,()]/g, '');
      if (safe) query = query.ilike('title', `%${safe}%`);
    }
  }

  if (sort === 'oldest') {
    query = query.order('created_at', { ascending: true });
  } else if (sort === 'title_asc') {
    query = query.order('title', { ascending: true });
  } else if (sort === 'title_desc') {
    query = query.order('title', { ascending: false });
  } else {
    query = query.order('created_at', { ascending: false });
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(toBookResponse);
}

/**
 * Mengambil detail informasi satu buku berdasarkan ID.
 *
 * @param {string} id - ID buku
 * @returns {Promise<object>} Data buku lengkap
 */
export async function getBookById(id: string) {
  const book = await loadBookRow(id, BOOK_FIELDS);
  if (!book) throw createServiceError('Buku tidak ditemukan', { statusCode: 404 });
  return toBookResponse(book);
}

/**
 * Menambahkan entri buku baru tanpa unggahan naskah fisik.
 *
 * @param {object} params - Data buku baru
 * @param {string} params.title - Judul buku
 * @param {number} [params.pages=1] - Jumlah halaman
 * @param {boolean} [params.isLocked=false] - Status khusus anggota Pro
 * @param {string|null} [params.coverUrl] - URL sampul buku
 * @returns {Promise<string>} ID buku yang berhasil dibuat
 */
export async function createBook({
  title,
  pages,
  isLocked,
}: {
  title: string;
  pages?: number | null;
  isLocked?: boolean;
}) {
  const id = generateId('buku');
  const { error } = await requireSupabaseServer()
    .from('books')
    .insert({
      id,
      title: String(title).trim(),
      pages: Number(pages) || 1,
      is_locked: Boolean(isLocked),
      /* Sampul selalu datang dari berkas yang diunggah (dikonversi server
         jadi data URL base64), bukan dari body permintaan. */
      cover_url: null,
    });
  if (error) throw error;
  return id;
}

/** Validasi input buku polos (dipakai route agar pesan validasinya seragam). */
export const parseBookInput = (body: unknown) => {
  const parsed = bookInputSchema.safeParse(body);
  if (!parsed.success) {
    throw createServiceError(parsed.error.issues[0]?.message || 'Input buku tidak valid', {
      statusCode: 400,
    });
  }
  /* cover_url tak lagi ada di schema: sampul hanya boleh berasal dari
   * berkas yang diunggah admin (dikonversi server jadi data URL base64).
   * Respons server juga tak lagi mengirim payload base64-nya. */
  return parsed.data;
};

/* Tanda unggah sekali-pakai: peramban mengirim byte naskah langsung ke
 * Supabase Storage sehingga tidak menyentuh batas muatan function Vercel.
 */
export async function createContentUploadIntent(filename: string) {
  const extension = path.extname(String(filename || '')).toLowerCase();
  if (!CONTENT_EXTENSIONS.has(extension)) {
    throw createServiceError(CONTENT_FORMAT_MESSAGE, { statusCode: 415 });
  }

  const uploadId = generateId('tmp').toLowerCase();
  const target = `${CONTENT_PATH_PREFIX}/${uploadId}/${safeContentName(filename, extension.replace(/^\./, ''))}`;
  const ticket = await createUploadTicket(target);

  return {
    bucket: CONTENT_BUCKET,
    path: ticket.path,
    token: ticket.token,
    maxBytes: CONTENT_MAX_BYTES,
  };
}

/* Jenis berkas ditentukan dari isinya, bukan dari `mimetype` kiriman klien
 * (VULN-11). Sharp tetap dipakai untuk konversi, tetapi keputusan menerima
 * atau menolak dibuat di sini.
 */
export async function createBookWithContent({
  title,
  pages,
  isLocked,
  contentPath,
  contentName,
  indexText,
  thumbnailBuffer,
}: {
  title: string;
  pages?: number | null;
  isLocked?: unknown;
  contentPath: string;
  contentName?: string;
  indexText?: string;
  /* Opsional di tingkat tipe karena multipart boleh tidak menyertakan berkas;
   * kewajiban mengisinya ditegakkan di badan fungsi (`!thumbnailBuffer`). */
  thumbnailBuffer?: Buffer;
}) {
  if (!title || !thumbnailBuffer || !contentPath) {
    throw createServiceError('Judul, thumbnail, dan berkas konten wajib diisi', {
      statusCode: 400,
    });
  }

  const thumbnailMimeDetected = await requireThumbnailMime(thumbnailBuffer);
  const storedFields = await storedContentFields(contentPath, contentName);

  const id = generateId('buku');
  const cover = await toWebp(thumbnailBuffer, {
    width: 600,
    quality: 80,
    fallbackMime: thumbnailMimeDetected,
  });

  const { error } = await requireSupabaseServer()
    .from('books')
    .insert({
      id,
      title: String(title).trim(),
      pages: Number(pages) || 1,
      is_locked: parseBooleanFlag(isLocked),
      cover_url: toDataUrl(cover.buffer, cover.mime),
      ...storedFields,
    });
  if (error) throw error;

  /* Indeks dibangun otomatis untuk semua format yang teksnya dapat dibaca
   * server. Kegagalan (mis. PDF hasil pindai) tidak membatalkan unggahan;
   * pesannya dikembalikan sebagai peringatan agar admin tahu buku belum
   * terindeks dan dapat menempel teksnya bila perlu. */
  const hasRawText = typeof indexText === 'string' && indexText.trim().length > 0;
  const ext = storedFields.content_extension;
  let indexWarning: string | null = null;

  if (hasRawText || isExtractableBook(ext)) {
    try {
      await buildBookIndex(id, hasRawText ? { rawText: indexText } : {});
    } catch (indexErr) {
      indexWarning = (indexErr instanceof Error ? indexErr.message : String(indexErr)).slice(
        0,
        240,
      );
      logger.warn('INDEX', 'Pengindeksan awal buku gagal setelah unggah', {
        bookId: id,
        pesan: indexWarning.slice(0, 160),
      });
    }
  }

  return { bookId: id, indexWarning };
}

export async function getThumbnailTarget(id: string) {
  const book = await loadBookRow(id, 'cover_url');
  if (!book?.cover_url) throw createServiceError('Thumbnail tidak ditemukan', { statusCode: 404 });
  return book.cover_url;
}

/* Memuat naskah dalam bentuk HTML siap tampil. DOCX dikonversi lalu
 * disanitasi; format lain ditolak karena penampil hanya mengenal PDF dan DOCX.
 */
/* Hasil konversi DOCX → HTML disimpan singkat di memori per instance supaya
 * pembukaan berulang tidak mengunduh + mengonversi ulang berkas yang sama.
 * shortcut: cache per instance (maks 3 berkas, 2 juta karakter), upgrade ke
 * kolom content_html bila konversi dingin masih terasa lambat. */
const DOCX_HTML_CACHE_MAX = 3;
const DOCX_HTML_CACHE_MAX_CHARS = 2_000_000;
const docxHtmlCache = new Map<string, string>();

export async function loadHtmlContent({ id, viewer }: { id: string; viewer: Viewer }) {
  const book = await loadBookRow(id, 'content_url, content_name, content_extension, is_locked');
  if (!book?.content_url) {
    throw createServiceError('Konten buku tidak ditemukan', { statusCode: 404 });
  }
  assertCanRead(book, viewer);

  const ext = (book.content_extension || path.extname(book.content_name || ''))
    .toLowerCase()
    .replace('.', '');
  if (ext !== 'docx') throw createServiceError('Format bukan DOCX', { statusCode: 400 });

  const cachedHtml = docxHtmlCache.get(book.content_url);
  if (cachedHtml !== undefined) return { html: cachedHtml, type: 'docx' };

  let buffer;
  try {
    buffer = await readContentBuffer(book.content_url);
  } catch {
    throw createServiceError('Gagal mengambil isi berkas', { statusCode: 404 });
  }

  try {
    const conversion = await mammoth.convertToHtml({ buffer });
    const html = sanitizeHtml(conversion.value);
    if (html.length <= DOCX_HTML_CACHE_MAX_CHARS) {
      if (docxHtmlCache.size >= DOCX_HTML_CACHE_MAX) {
        const oldest = docxHtmlCache.keys().next().value;
        if (oldest) docxHtmlCache.delete(oldest);
      }
      docxHtmlCache.set(book.content_url, html);
    }
    return { html, type: 'docx' };
  } catch {
    throw createServiceError('Gagal mengonversi dokumen Word', { statusCode: 500 });
  }
}

/* PDF boleh tampil langsung di penampil; jenis lain dipaksa unduh supaya
 * tidak pernah dirender sebagai HTML (VULN-13).
 */
export async function loadContentTarget({ id, viewer }: { id: string; viewer: Viewer }) {
  const book = await loadBookRow(id, 'content_url, content_name, content_extension, is_locked');
  if (!book?.content_url) {
    throw createServiceError('Konten buku tidak ditemukan', { statusCode: 404 });
  }
  assertCanRead(book, viewer);

  const mime = safeContentMime(book);
  return {
    target: await resolveReadUrl(book.content_url),
    mime,
    name: book.content_name || 'book.pdf',
    disposition: mime === 'application/pdf' ? 'inline' : 'attachment',
  };
}

export async function updateBook({
  id,
  title,
  pages,
  isLocked,
  contentPath,
  contentName,
  indexText,
  thumbnailBuffer,
}: {
  id: string;
  title: string;
  pages?: number | null;
  isLocked?: unknown;
  contentPath?: string;
  contentName?: string;
  indexText?: string;
  thumbnailBuffer?: Buffer;
}) {
  if (!title || !String(title).trim()) {
    throw createServiceError('Judul buku wajib diisi', { statusCode: 400 });
  }

  const updatePayload: BookUpdate = {
    title: String(title).trim(),
    pages: Number(pages) || 1,
    is_locked: parseBooleanFlag(isLocked),
    updated_at: new Date().toISOString(),
  };

  if (thumbnailBuffer) {
    const thumbnailMimeDetected = await requireThumbnailMime(thumbnailBuffer);
    const result = await toWebp(thumbnailBuffer, {
      width: 600,
      quality: 80,
      fallbackMime: thumbnailMimeDetected,
    });
    const coverUrl = toDataUrl(result.buffer, result.mime);
    if (coverUrl) updatePayload.cover_url = coverUrl;
  }

  let previousContentUrl: string | null = null;
  if (contentPath) {
    const storedFields = await storedContentFields(contentPath, contentName);
    const current = await loadBookRow(id, 'content_url');
    previousContentUrl = current?.content_url || null;
    Object.assign(updatePayload, storedFields);
  } else {
    /* Berkas tidak diganti. Untuk PDF, jumlah halaman adalah milik berkas —
     * bukan milik formulir. Tanpa penjaga ini, menyunting judul saja akan
     * menimpa angka hasil hitungan dengan angka ketikan manusia.
     */
    const existing = await loadBookRow(id, 'content_extension');
    if (String(existing?.content_extension || '').toLowerCase() === 'pdf') {
      delete updatePayload.pages;
    }
  }

  const { data: updatedRows, error } = await requireSupabaseServer()
    .from('books')
    .update(updatePayload)
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!updatedRows?.length) {
    throw createServiceError('Buku tidak ditemukan', { statusCode: 404 });
  }

  /* Objek lama dibuang setelah barisnya pasti menunjuk yang baru, supaya
   * kegagalan di tengah jalan tidak meninggalkan buku tanpa naskah.
   */
  if (previousContentUrl && previousContentUrl !== updatePayload.content_url) {
    await removeContent(previousContentUrl);
  }

  const hasRawText = typeof indexText === 'string' && indexText.trim().length > 0;
  const nextExt = updatePayload.content_extension || '';
  let indexWarning: string | null = null;

  if (hasRawText || (contentPath && isExtractableBook(nextExt))) {
    clearMemoryIndexCache(id);
    try {
      await buildBookIndex(id, hasRawText ? { rawText: indexText } : {});
    } catch (indexErr) {
      indexWarning = (indexErr instanceof Error ? indexErr.message : String(indexErr)).slice(
        0,
        240,
      );
      logger.warn('INDEX', 'Pembaruan indeks buku gagal setelah sunting', {
        bookId: id,
        pesan: indexWarning.slice(0, 160),
      });
    }
  }

  return { indexWarning };
}

export async function deleteBook(id: string) {
  const current = await loadBookRow(id, 'content_url');

  const { data, error } = await requireSupabaseServer()
    .from('books')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data?.length) throw createServiceError('Buku tidak ditemukan', { statusCode: 404 });

  clearMemoryIndexCache(id);
  await removeContent(current?.content_url);
}
