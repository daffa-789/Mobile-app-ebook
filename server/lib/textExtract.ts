/**
 * Ekstraksi teks naskah dari berkas biner untuk pengindeksan otomatis.
 *
 * Modul ini sengaja terpisah dari `indexing_service` supaya pustaka berat
 * (`mammoth`, `pdfjs-dist`) tidak ikut dimuat saat server dingin. Keduanya
 * diimpor secara dinamis hanya ketika benar-benar ada berkas PDF/DOCX yang
 * perlu diekstrak.
 *
 * Batas yang dijaga:
 * - Berkas di atas 25 MB tidak diekstrak (mengikuti batas probe halaman PDF).
 * - PDF di atas 300 halaman ditolak agar penulisan indeks tidak melewati
 *   batas waktu fungsi serverless; admin masih bisa menempel teks manual.
 * - PDF hasil pindai tidak punya lapisan teks; fungsi mengembalikan halaman
 *   kosong dan pemanggil yang memutuskan pesan galatnya.
 */

import path from 'path';
import { countWords, htmlToPlainText, splitInputPages } from '../../shared/textSearch.ts';
import { sanitizeHtml } from './sanitizeHtml.ts';
import { createServiceError } from './errors.ts';
import { loadPdfjs } from './pdfjsRuntime.ts';
import { logger } from '../logger.ts';
import type { Database } from '../types/database.ts';

type BookContentFields = Partial<
  Pick<Database['public']['Tables']['books']['Row'], 'content_extension' | 'content_name'>
>;
type PdfTextItem = {
  str?: unknown;
  hasEOL?: unknown;
  transform?: unknown;
  width?: unknown;
  height?: unknown;
  dir?: unknown;
};
type PdfTextPosition = {
  hasCoords: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
};

const EXTRACTABLE_EXTS = new Set(['pdf', 'docx']);
export const MAX_EXTRACT_BYTES = 25 * 1024 * 1024;
const MAX_PDF_PAGES = 300;
/* Batas teks hasil ekstraksi. Berkas .docx adalah ZIP: 25 MB terkompresi
 * bisa mengembang jadi ratusan MB teks setelah dekompresi, lalu dipaginasi
 * dan ditulis ke database per halaman. Potong di sini supaya satu berkas
 * Jumbo tidak menghabiskan memori instance dan kolom halaman. */
export const MAX_EXTRACT_CHARS = 20 * 1024 * 1024;

export const extOfBook = (book: BookContentFields | null | undefined) =>
  String(book?.content_extension || path.extname(book?.content_name || '') || '')
    .toLowerCase()
    .replace(/^\./, '');

/** Format yang teksnya dapat diambil sendiri oleh server. */
export const isExtractableBook = (bookOrExt: string | BookContentFields) => {
  const ext =
    typeof bookOrExt === 'string'
      ? bookOrExt.toLowerCase().replace(/^\./, '')
      : extOfBook(bookOrExt);
  return EXTRACTABLE_EXTS.has(ext);
};

/* pdfjs menolak Buffer Node dengan "Please provide binary data as Uint8Array";
 * Buffer sebenarnya subclass Uint8Array, jadi salin dulu ke ArrayBuffer sendiri. */
const toPlainBytes = (
  input: Buffer | Uint8Array | ArrayBuffer | null | undefined,
): Uint8Array | null => {
  if (input instanceof Uint8Array) {
    return new Uint8Array(
      input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength),
    );
  }
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  return null;
};

/**
 * Menyusun teks satu halaman PDF dari `getTextContent().items`.
 *
 * Item pdfjs bukan kata yang bersih: teks Latin bisa dipisah per potongan,
 * teks Arab justru per glyph, dan `hasEOL` menandai akhir baris. Spasi
 * disimpulkan dari jarak koordinat (`transform[4]`) sesuai arah teks, bukan
 * dengan menempelkan spasi di antara setiap item — cara terakhir merusak kata
 * Arab menjadi "ﺗ ﺮ ﺟ ﻤ ﺔ".
 *
 * NFKC dipakai untuk mengubah bentuk presentasi Arab (ﺗ) kembali ke huruf
 * dasarnya (ت) agar kata yang diketik pengguna dapat ditemukan.
 */
const isPdfTextItem = (value: unknown): value is PdfTextItem =>
  typeof value === 'object' && value !== null;

export function joinPdfTextItems(items: unknown): string {
  if (!Array.isArray(items)) return '';

  let out = '';
  let prev: PdfTextPosition | null = null;
  let pendingSpace = false;

  for (const value of items) {
    const item = isPdfTextItem(value) ? value : {};
    const str = typeof item.str === 'string' ? item.str : '';
    const hasEol = item.hasEOL === true;
    if (!str) {
      if (hasEol) {
        out = `${out.replace(/[ \t]+$/, '')}\n`;
        prev = null;
        pendingSpace = false;
      }
      continue;
    }

    const transform = Array.isArray(item.transform) ? item.transform : [];
    const x = Number(transform[4]);
    const y = Number(transform[5]);
    const width = Number(item.width) || 0;
    const height = Math.abs(Number(transform[3])) || Number(item.height) || 10;
    const hasCoords = Number.isFinite(x) && Number.isFinite(y);

    let needsSpace = false;
    if (prev?.hasCoords && hasCoords) {
      const sameLine = Math.abs(y - prev.y) <= Math.max(2, height * 0.5);
      if (sameLine) {
        const gap = item.dir === 'rtl' ? prev.x - (x + width) : x - (prev.x + prev.width);
        /* Ambang Arab lebih longgar: harakat dan penyambung glyph meninggalkan
         * celah 3–4 unit di dalam satu kata, sedangkan spasi antarkata 6–7.
         * Dibatasi 4,2 agar ukuran font besar tidak ikut menggeser ambang. */
        const threshold =
          item.dir === 'rtl'
            ? Math.min(4.2, Math.max(2, height * 0.25))
            : Math.max(1.5, height * 0.18);
        needsSpace = gap > threshold;
      } else {
        out = `${out.replace(/[ \t]+$/, '')}\n`;
      }
    } else if (prev) {
      needsSpace = pendingSpace;
    }

    const startsWithPunctuation = /^[\s.,;:!?،؛)\]}]/u.test(str);
    if (needsSpace && out && !/[\s\n]$/.test(out) && !startsWithPunctuation) {
      out += ' ';
    }

    out += str;
    pendingSpace = !/\s$/.test(str);
    prev = { hasCoords, x, y, width, height };

    if (hasEol) {
      out = `${out.replace(/[ \t]+$/, '')}\n`;
      prev = null;
      pendingSpace = false;
    }
  }

  return out
    .normalize('NFKC')
    .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Tolak berkas yang melewati batas auto-indeks; dipakai jalur PDF dan DOCX. */
export function assertExtractSize(byteLength: number) {
  if (byteLength > MAX_EXTRACT_BYTES) {
    throw createServiceError(
      `Berkas terlalu besar untuk indeks otomatis (maks ${Math.round(MAX_EXTRACT_BYTES / 1048576)} MB).`,
      { statusCode: 422 },
    );
  }
}

/** Ekstrak teks per halaman PDF. Halaman kosong tetap disertakan agar nomor halaman akurat. */
async function extractPdfPages(
  buffer: Buffer | Uint8Array | ArrayBuffer | null | undefined,
  { maxPages = MAX_PDF_PAGES }: { maxPages?: number } = {},
) {
  const bytes = toPlainBytes(buffer);
  if (!bytes || !bytes.byteLength) return [];
  assertExtractSize(bytes.byteLength);

  let loadingTask;
  try {
    const pdfjs = await loadPdfjs();
    /* verbosity 0: PDF tanpa font tersemat memicu peringatan per halaman;
     * teksnya tetap terbaca dan tidak perlu memenuhi log produksi. */
    loadingTask = pdfjs.getDocument({ data: bytes, verbosity: 0 });
    const doc = await loadingTask.promise;

    const total = Number(doc?.numPages) || 0;
    if (total > maxPages) {
      throw createServiceError(
        `PDF memiliki ${total} halaman, melebihi batas indeks otomatis (${maxPages} halaman).`,
        { statusCode: 422 },
      );
    }

    const pages = [];
    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = joinPdfTextItems(content?.items);
      pages.push({ pageNumber, text, wordCount: countWords(text) });
      page.cleanup();
    }
    return pages;
  } catch (error) {
    const details =
      typeof error === 'object' && error !== null ? (error as Record<string, unknown>) : {};
    if (details.statusCode) throw error;
    logger.warn('INDEX', 'Ekstraksi teks PDF gagal', {
      pesan: error instanceof Error ? error.message.slice(0, 160) : String(error).slice(0, 160),
    });
    throw createServiceError(
      'Isi PDF tidak dapat dibaca otomatis. Berkas mungkin rusak atau terkunci.',
      {
        statusCode: 422,
      },
    );
  } finally {
    try {
      /* pdfjs v6: destroy() ada di loading task, bukan di PDFDocumentProxy. */
      await loadingTask?.destroy();
    } catch {
      // Pelepasan memori bukan bagian dari hasil.
    }
  }
}

/** Ekstrak teks DOCX memakai mammoth, lalu dipaginasi seperti naskah tempelan admin. */
export /**
 * Ekstraksi DOCX.
 *
 * WAJIB lewat jalur yang sama dengan pembaca: mammoth.convertToHtml →
 * sanitizeHtml → htmlToPlainText → splitInputPages.
 *
 * Sebelumnya dipakai mammoth.extractRawText, yang memberi paragraf terpisah
 * satu baris (\n). Pembaca memakai HTML → teks polos dengan paragraf
 * terpisah dua baris (\n\n). Karena pemisah paragraf berbeda, paginasi
 * server dan pembaca sama sekali tidak cocok: satu DOCX bisa jadi 1 halaman
 * di indeks tapi 7 halaman di pembaca. Akibatnya nomor halaman dari
 * /api/books/:id/search menunjuk halaman yang salah, lompat mendarat di
 * halaman tanpa kata itu, dan sorotan kuning tidak pernah terlihat.
 */
async function extractDocxPages(buffer: Buffer) {
  assertExtractSize(buffer.byteLength);
  if (!buffer.includes('word/document.xml')) {
    throw createServiceError(
      'Berkas bukan dokumen Word (.docx) yang valid. Simpan ulang sebagai .docx atau tempel teksnya manual.',
      { statusCode: 422 },
    );
  }
  let rawText = '';
  try {
    const mammothModule = await import('mammoth');
    const mammoth = mammothModule.default || mammothModule;
    const result = await mammoth.convertToHtml({ buffer });
    const extracted = htmlToPlainText(sanitizeHtml(result?.value || ''));
    if (extracted.length > MAX_EXTRACT_CHARS) {
      logger.warn('INDEX', 'Teks hasil ekstraksi dipotong', {
        panjang: extracted.length,
        batas: MAX_EXTRACT_CHARS,
      });
    }
    rawText = extracted.slice(0, MAX_EXTRACT_CHARS);
  } catch (error) {
    logger.warn('INDEX', 'Ekstraksi teks DOCX gagal', {
      pesan: error instanceof Error ? error.message.slice(0, 160) : String(error).slice(0, 160),
    });
    throw createServiceError(
      'Dokumen Word tidak dapat dibaca otomatis. Simpan ulang sebagai .docx atau tempel teksnya manual.',
      { statusCode: 422 },
    );
  }

  return splitInputPages(rawText);
}

/** Titik masuk tunggal: pilih ekstraktor sesuai jenis berkas. */
export async function extractBookPages(book: BookContentFields, buffer: Buffer) {
  const ext = extOfBook(book);
  if (ext === 'pdf') return extractPdfPages(buffer);
  if (ext === 'docx') return extractDocxPages(buffer);
  return [];
}
