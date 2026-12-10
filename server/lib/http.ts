import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { CONTENT_MIME_BY_EXTENSION } from './constants.ts';

export const DB_DOWN_MESSAGE =
  'Layanan database Cloud sedang sibuk atau tidak terjangkau. Silakan periksa koneksi internet Anda.';

const errorRecord = (error: unknown): Record<string, unknown> | null =>
  typeof error === 'object' && error !== null ? (error as Record<string, unknown>) : null;

export const isDbDown = (error: unknown) => {
  const record = errorRecord(error);
  return (
    record?.code === 'ECONNREFUSED' ||
    (typeof record?.message === 'string' && record.message.includes('ECONNREFUSED'))
  );
};

const includeErrorDetail = process.env.NODE_ENV === 'development';

export const fail = (res: Response, error: unknown) => {
  const record = errorRecord(error);
  const message = error instanceof Error ? error.message : undefined;
  /* Service layer melempar Error ber-`statusCode` untuk kegagalan yang memang
   * bagian aturan bisnis (lihat lib/errors.js). Terjemahkan apa adanya supaya
   * route tidak perlu menulis cabang status satu per satu.
   */
  if (typeof record?.statusCode === 'number') {
    return res.status(record.statusCode).json({
      success: false,
      message,
      ...(typeof record.extra === 'object' && record.extra !== null ? record.extra : {}),
    });
  }
  if (isDbDown(error)) {
    return res.status(503).json({
      success: false,
      message: DB_DOWN_MESSAGE,
      error: includeErrorDetail ? message : undefined,
      isDatabaseError: true,
    });
  }
  return res.status(500).json({
    success: false,
    error: includeErrorDetail ? message : undefined,
  });
};

export const internalErrorDetail = (error: unknown, exposeDetail = includeErrorDetail) =>
  exposeDetail && error instanceof Error ? error.message : undefined;

/**
 * Helper jawaban galat 4xx — memampatkan pola yang sebelumnya ditulis tangan
 * di 81 tempat di seluruh `server/routes/`:
 *
 *   return res.status(400).json({ success: false, message: 'Judul wajib diisi' });
 *   // menjadi
 *   return badRequest(res, 'Judul wajib diisi');
 *
 * Semuanya mengembalikan `res` supaya tetap bisa dipakai dengan `return`,
 * jadi alur kendali pemanggil tidak berubah sama sekali.
 *
 * `extra` disediakan untuk kasus yang butuh bidang tambahan (mis. `code`,
 * `isDatabaseError`) — tanpa itu, pemanggil kembali menulis objek manual
 * dan helper-nya jadi setengah berguna.
 */
const reject =
  (status: number) =>
  (res: Response, message: string, extra?: Record<string, unknown>) =>
  res.status(status).json({ success: false, message, ...extra });

export const badRequest = reject(400);
export const unauthorized = reject(401);
export const forbidden = reject(403);
export const notFound = reject(404);
export const conflict = reject(409);

export const authFailureMessage = (error: unknown, exposeDetail = includeErrorDetail) =>
  exposeDetail && error instanceof Error ? error.message : 'Terjadi kesalahan pada server';

/**
 * Bungkus handler async route Express untuk menangkap error dan mengalihkannya ke fail(res, error).
 * @param {Function} handler - Fungsi handler route Express (req, res, next)
 * @returns {Function} Express middleware wrapper
 */
export const wrap = (
  handler: (req: Request, res: Response, next: NextFunction) => unknown,
): RequestHandler =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await handler(req, res, next);
    } catch (error) {
      fail(res, error);
    }
  };

/**
 * Tentukan MIME type konten buku yang aman dari ekstensi berkas.
 * @param {Object} book - Objek buku dengan properti content_extension
 * @returns {string} MIME type kanonis yang aman
 */
export const safeContentMime = (book: unknown) => {
  const extension =
    typeof book === 'object' && book !== null && 'content_extension' in book
      ? book.content_extension
      : '';
  const key = String(extension || '')
    .replace('.', '')
    .toLowerCase();
  return Object.hasOwn(CONTENT_MIME_BY_EXTENSION, key)
    ? CONTENT_MIME_BY_EXTENSION[key as keyof typeof CONTENT_MIME_BY_EXTENSION]
    : 'application/octet-stream';
};

const DATA_URL_PATTERN = /^data:([^;]+);base64,(.+)$/;

/**
 * Sajikan data URL base64 sebagai respons binary buffer dengan header keamanan.
 * @param {import('express').Response} res - Objek respons Express
 * @param {string} url - String data URL
 * @param {Object} [options] - Opsi content type dan cache control
 * @returns {boolean} True jika berhasil disajikan, false jika bukan data URL
 */
export const sendDataUrl = (
  res: Response,
  url: string,
  { contentType, cacheControl }: { contentType?: string; cacheControl?: string } = {},
) => {
  if (!url || !url.startsWith('data:')) return false;
  const matches = url.match(DATA_URL_PATTERN);
  if (!matches) return false;

  if (cacheControl) res.setHeader('Cache-Control', cacheControl);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  /* Label MIME di dalam data URL berasal dari klien dan tidak pernah dipercaya
   * (VULN-13). Pemanggil wajib menyebut jenis yang benar; tanpa itu berkas
   * dikirim sebagai octet-stream supaya tidak dirender sebagai HTML.
   */
  res.type(contentType || 'application/octet-stream');
  res.send(Buffer.from(matches[2], 'base64'));
  return true;
};

/**
 * Respons baku "langganan Pro masih aktif" untuk SEMUA jalur bayar —
 * QRIS (`controllers/payment_controller.js`) dan transfer manual
 * (`routes/transactions_routes.js`) sebelumnya menulis objek JSON yang sama
 * persis di dua tempat, sehingga bentuk respons bisa lari tidak cocok dengan
 * yang dibaca `src/context/slices/usePaymentSlice.js`.
 *
 * @param {import('express').Response} res - Objek respons Express
 * @param {{ message: string, user: object }} result - Hasil gerbang pembelian
 * @returns {import('express').Response} Respons JSON
 */
export const replyAlreadyPro = (
  res: Response,
  result: { message: string; user: unknown },
) =>
  res.json({ success: true, alreadyPro: true, message: result.message, user: result.user });
