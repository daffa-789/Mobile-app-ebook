/**
 * Controller Layer — Modul Pembayaran (Fase 2 roadmap arsitektur).
 *
 * Tanggung jawab TUNGGAL berkas ini (§3.1 panduan): mengekstrak DTO dari
 * `req`, memanggil service di `server/services/payment/`, dan memformat respons HTTP. Tidak ada
 * query database ataupun panggilan gateway di sini — semua logika bisnis ada
 * di paket `server/services/payment/`.
 *
 * Bentuk respons dipertahankan kompatibel dengan klien yang ada (Fase 3 yang
 * akan menstandarkan amplop `{ success, message, data }` menyeluruh).
 */

import type { Request, Response } from 'express';
import {
  badRequest,
  internalErrorDetail,
  notFound,
  replyAlreadyPro,
  unauthorized,
} from '../lib/http.ts';
import { fetchQrImage } from '../lib/midtrans.ts';
import { paramString } from '../lib/query.ts';
import { logger } from '../logger.ts';
import { loadTransactionForViewer, createQrisOrder } from '../services/payment/order_service.ts';
import {
  cancelQrisForUser,
  reconcilePendingQris,
  resolveQrisStatus,
} from '../services/payment/status_service.ts';
import { handleMidtransNotification } from '../services/payment/notification_service.ts';
import { requireAuthUser, requireUser, TRANSACTION_PENDING_STATUS } from '../auth.ts';

/* Galat konfigurasi bukan kegagalan gateway: pesannya sudah memuat langkah
 * perbaikan, jadi jangan ditimpa oleh pesan generik "Gagal membuat transaksi
 * di Midtrans." yang dulu membuat pengguna (dan admin) tidak tahu apa yang
 * salah. */
const MIDTRANS_CONFIG_ERROR_CODES = new Set(['MIDTRANS_NOT_CONFIGURED', 'MIDTRANS_ENV_MISMATCH']);

type PaymentTransaction = NonNullable<
  Awaited<ReturnType<typeof loadTransactionForViewer>>['transaction']
>;

type OwnTransactionResult =
  | { transaction: PaymentTransaction; response: null }
  | { transaction: null; response: Response };

type GatewayError = Error & {
  code?: string;
  httpStatusCode?: number;
  ApiError?: { httpStatusCode?: number; ApiResponse?: { status_code?: string | number } };
  statusCode?: number;
};

const asGatewayError = (error: unknown): GatewayError =>
  error instanceof Error ? (error as GatewayError) : new Error(String(error));

const ownTransactionOr404 = async (
  req: Request,
  res: Response,
): Promise<OwnTransactionResult> => {
  const user = requireUser(req);
  const { transaction, forbidden } = await loadTransactionForViewer({
    orderId: paramString(req.params.orderId),
    viewerId: user.id,
    viewerRole: user.role,
  });

  if (!transaction) {
    return {
      transaction: null,
      response: res.status(forbidden ? 403 : 404).json({
        success: false,
        message: forbidden ? 'Transaksi ini bukan milik Anda.' : 'Transaksi tidak ditemukan.',
      }),
    };
  }

  return { transaction, response: null };
};

/** POST /api/payments/qris/charge */
export async function createQrisCharge(req: Request, res: Response) {
  try {
    const user = requireUser(req);
    const result = await createQrisOrder({
      planId: req.body?.planId,
      userId: user.id,
      fallbackUser: requireAuthUser(req),
      phone: req.body?.phone,
    });

    if (result.outcome === 'gateway-unavailable') {
      return res
        .status(503)
        .json({
          success: false,
          message: result.message,
          code: 'code' in result ? result.code || null : null,
        });
    }

    if (
      result.outcome === 'already-pro' &&
      'user' in result &&
      typeof result.message === 'string'
    ) {
      return replyAlreadyPro(res, { message: result.message, user: result.user });
    }

    const body = {
      success: true,
      ...('order' in result ? result.order : {}),
      user: result.user,
    };
    if (result.outcome === 'reused') {
      return res.json({ reused: true, ...body });
    }
    return res.status(201).json(body);
  } catch (error) {
    const gatewayError = asGatewayError(error);
    if (gatewayError.code && MIDTRANS_CONFIG_ERROR_CODES.has(gatewayError.code)) {
      logger.warn('MIDTRANS', 'Konfigurasi pembayaran belum siap', { kode: gatewayError.code });
      return res
        .status(503)
        .json({ success: false, message: gatewayError.message, code: gatewayError.code });
    }

    /* SDK midtrans-client melempar MidtransError dengan `httpStatusCode` dan
     * `ApiError`, bukan `statusCode`. Keduanya dicatat agar 401/400 dari
     * Midtrans terbaca di log, tanpa membocorkan isi respons gateway ke klien. */
    logger.error('MIDTRANS', 'Gagal membuat charge QRIS', {
      pesan: gatewayError.message,
      kode: gatewayError.code || null,
      statusGateway:
        gatewayError.httpStatusCode || gatewayError.ApiError?.httpStatusCode || null,
      statusMidtrans: gatewayError.ApiError?.ApiResponse?.status_code || null,
    });

    const status =
      gatewayError.statusCode &&
      gatewayError.statusCode >= 400 &&
      gatewayError.statusCode < 600
        ? gatewayError.statusCode
        : 502;

    return res.status(status).json({
      success: false,
      message: gatewayError.statusCode
        ? gatewayError.message
        : 'Gagal menghubungi Midtrans. Silakan coba lagi beberapa saat; bila berulang, hubungi admin.',
      error: internalErrorDetail(gatewayError),
    });
  }
}

/** GET /api/payments/qris/:orderId/status */
export async function getQrisStatus(req: Request, res: Response) {
  const { transaction, response } = await ownTransactionOr404(req, res);
  if (response) return response;

  const { status, isPaid } = await resolveQrisStatus({ transaction });

  return res.json({
    success: true,
    orderId: transaction.id,
    totalPaid: transaction.total_paid,
    expiredAt: transaction.expires_at,
    status,
    isPaid,
  });
}

/** POST /api/payments/qris/reconcile — tagih ulang order pending milik sendiri */
export async function reconcileQris(req: Request, res: Response) {
  const hasil = await reconcilePendingQris({ userId: requireUser(req).id });
  return res.json({ success: true, ...hasil });
}

/** POST /api/payments/qris/:orderId/cancel */
export async function cancelQris(req: Request, res: Response) {
  const { transaction, response } = await ownTransactionOr404(req, res);
  if (response) return response;

  if (transaction.status === 'success') {
    return res.status(409).json({
      success: false,
      message: 'Pembayaran sudah selesai dan langganan aktif, jadi tidak bisa dibatalkan.',
    });
  }

  if (transaction.status !== TRANSACTION_PENDING_STATUS) {
    return res.json({
      success: true,
      alreadyCancelled: true,
      orderId: transaction.id,
      message: 'Kode QR ini sudah tidak aktif.',
    });
  }

  const { voidedByMidtrans, kedaluwarsaLama } = await cancelQrisForUser({ transaction });

  return res.json({
    success: true,
    cancelled: true,
    voidedByMidtrans,
    orderId: transaction.id,
    message: voidedByMidtrans
      ? 'Kode QR dibatalkan di Midtrans. Silakan buat kode baru.'
      : 'Kode QR dihentikan di sisi kami, kode baru bisa dibuat sekarang. Midtrans tidak mendukung pembatalan QRIS, jadi QR lama masih berlaku sampai ' +
        (kedaluwarsaLama ? `${kedaluwarsaLama} WIB` : 'waktu kedaluwarsanya'),
    warning: voidedByMidtrans
      ? null
      : 'Jangan membayar kode QR lama. Kalau terlanjur dibayar, langganan tetap aktif tetapi kamu membayar dua kali.',
  });
}

/** GET /api/payments/qris/:orderId/qr.png */
export async function getQrImage(req: Request, res: Response) {
  const { transaction, response } = await ownTransactionOr404(req, res);
  if (response) return response;

  if (!transaction.midtrans_qr_url) {
    return notFound(
      res,
      'Transaksi ini memakai payload QR (qr_string); tidak ada gambar dari Midtrans.',
    );
  }

  try {
    const image = await fetchQrImage(transaction.midtrans_qr_url);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'private, max-age=600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(image);
  } catch (error) {
    logger.error('MIDTRANS', 'Gagal mengambil gambar QR', {
      pesan: error instanceof Error ? error.message : String(error),
    });
    return res.status(502).json({ success: false, message: 'Gagal memuat kode QR dari Midtrans.' });
  }
}

/** POST /api/payments/midtrans/notification — webhook Midtrans */
export async function midtransNotification(req: Request, res: Response) {
  try {
    const result = await handleMidtransNotification(req.body || {});

    switch (result.outcome) {
      case 'invalid-signature':
        logger.warn('MIDTRANS', 'Notifikasi ditolak: signature tidak valid', {
          orderId: result.orderId,
          alasan: result.reason,
          ip: req.ip,
        });
        return unauthorized(res, 'Notifikasi tidak terautentikasi.');

      case 'unknown-order':
        logger.warn('MIDTRANS', 'Notifikasi untuk order yang tidak dikenal', {
          orderId: result.orderId,
        });
        return notFound(res, 'Transaksi tidak ditemukan.');

      case 'amount-mismatch':
        logger.warn('MIDTRANS', 'Notifikasi ditolak: nominal tidak cocok', {
          orderId: result.orderId,
          notifiedAmount: result.notifiedAmount,
          storedAmount: result.storedAmount,
        });
        return badRequest(res, 'Nominal pembayaran tidak sesuai.');

      case 'settled':
      case 'rejected':
        return res.json({ success: true, alreadyProcessed: result.alreadyProcessed });

      default:
        return res.json({ success: true, status: result.status });
    }
  } catch (error) {
    logger.error('MIDTRANS', 'Gagal memproses notifikasi', {
      pesan: error instanceof Error ? error.message : String(error),
    });
    return res.status(500).json({
      success: false,
      message: 'Gagal memproses notifikasi.',
      error: internalErrorDetail(error),
    });
  }
}
