import type { ErrorRequestHandler, RequestHandler } from 'express';
import multer from 'multer';
import { internalErrorDetail } from '../lib/http.ts';

export const apiNotFound: RequestHandler = (_req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint API tidak ditemukan.' });
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  const record =
    typeof error === 'object' && error !== null ? (error as Record<string, unknown>) : null;
  if (record?.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'Ukuran data yang dikirim terlalu besar.',
    });
  }

  if (error instanceof multer.MulterError) {
    const message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran berkas melebihi batas yang diizinkan.'
        : 'Berkas unggahan tidak valid.';
    return res.status(413).json({ success: false, message });
  }

  if (error) {
    const detail = internalErrorDetail(error);
    return res.status(500).json({
      success: false,
      message: 'Server tidak dapat memproses permintaan.',
      ...(detail ? { error: detail } : {}),
    });
  }

  return next();
};
