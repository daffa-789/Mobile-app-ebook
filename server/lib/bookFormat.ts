/**
 * Formatting dan validasi ringan untuk entitas buku.
 *
 * Dipisahkan dari books_service.js supaya service tetap fokus pada orkestrasi
 * Supabase/storage. Fungsi di sini murni: tidak melakukan query atau I/O.
 */

import { createServiceError } from './errors.ts';
import { sniffImageMime } from './sniff.ts';

const THUMBNAIL_FORMAT_MESSAGE = 'Thumbnail harus berupa gambar PNG, JPG, WebP, atau GIF.';

/** Nama objek penyimpanan dibuat aman; nama asli tetap disimpan terpisah. */
export function safeContentName(filename: unknown, extension: string) {
  const base = String(filename || '')
    .replace(/\.[^.]*$/, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 80);
  return `${base || 'naskah'}.${extension}`;
}

/**
 * Normalisasi field buku sebelum dikirim ke klien.
 *
 * `cover_url` di database berisi sampul sebagai data URL base64 (ratusan KB
 * per buku). Kalau ikut terkirim, satu GET /api/books untuk 20 buku membawa
 * ratusan KB gambar — padahal gambar itu bisa dilayani sendiri lewat
 * /api/books/:id/thumbnail dengan cache 1 hari.
 *
 * Jadi respons TIDAK membawa payload gambarnya. Klien meminta gambar lewat
 * `cover_path` (path relatif ke API), lalu absolut-kan sendiri — server tak
 * tahu host dirinya sendiri (localhost:5000 saat dev, domain Vercel saat
 * produksi), jadi hanya klien yang bisa menyusun URL yang benar.
 *
 * Kolom di database tetap menyimpan data URL: /api/books/:id/thumbnail
 * membacanya dari sana.
 */
export function toBookResponse<
  T extends {
    id?: unknown;
    pages?: unknown;
    is_locked?: unknown;
    cover_url?: unknown;
    content_size?: unknown;
    updated_at?: unknown;
  },
>(book: T) {
  const hasThumbnail = Boolean(book.cover_url || ('thumbnail_url' in book && book.thumbnail_url));
  const bookId = book.id === undefined || book.id === null ? '' : String(book.id);

  /* Buang cover_url dari respons: isinya data URL base64 yang besar.
   * Yang dikirim hanya penanda bool + path relatif. */
  const { cover_url: _coverPayload, ...rest } = book as T & { cover_url?: unknown };

  return {
    ...rest,
    pages: Number(book.pages || 1),
    is_locked: Boolean(book.is_locked),
    has_thumbnail: hasThumbnail,
    has_content: Number(book.content_size) > 0,
    /* Versi sampul ikut di URL: begitu sampul diganti, URL-nya berubah, jadi
     * cache gambar klien/CDN (max-age 1 hari) tak lagi menyodorkan sampul lama. */
    ...(hasThumbnail && bookId
      ? {
          cover_path:
            '/api/books/' +
            encodeURIComponent(bookId) +
            '/thumbnail' +
            (book.updated_at ? '?v=' + encodeURIComponent(String(book.updated_at)) : ''),
        }
      : {}),
  };
}

/** Pastikan unggahan thumbnail benar-benar gambar, bukan sekadar ekstensi. */
export async function requireThumbnailMime(buffer: Buffer) {
  const detected = await sniffImageMime(buffer);
  if (!detected) throw createServiceError(THUMBNAIL_FORMAT_MESSAGE, { statusCode: 415 });
  return detected;
}
