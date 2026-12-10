/**
 * Service Layer — Pembayaran: pembuatan order QRIS & hak akses baca barisnya.
 *
 * Aturan §3.1 panduan arsitektur: logika bisnis MURNI — tidak menerima objek
 * `req`/`res` Express; masukan dan keluaran berupa data polos, kegagalan
 * dibuang sebagai Error bertipe `statusCode` sehingga dapat diuji tanpa
 * menyalakan server.
 *
 * Hasil bisnis yang diharapkan (bukan galat) dikembalikan sebagai objek
 * berpola `outcome` — pemetaan ke status HTTP menjadi tanggung jawab controller.
 */

import { requireSupabaseServer } from '../../db.ts';
import { generateId, toPublicUser, TRANSACTION_PENDING_STATUS } from '../../auth.ts';
import { insertTransaction, resolvePurchaseGate } from '../../lib/membership.ts';
import { QRIS_ADMIN_FEE, SUBSCRIPTION_PLANS, findPlan } from '../../lib/constants.ts';
import { createServiceError } from '../../lib/errors.ts';
import {
  MIDTRANS_IS_PRODUCTION,
  MIDTRANS_PAYMENT_METHOD_LABEL,
  MIDTRANS_QRIS_EXPIRY_MINUTES,
} from '../../config.ts';
import {
  assertMidtransReady,
  createQrisCharge,
  extractQrAction,
  extractQrString,
} from '../../lib/midtrans.ts';
import { logger } from '../../logger.ts';
import { TRANSACTION_COLUMNS } from './constants.ts';
import { rejectTransaction } from './settlement_service.ts';

/**
 * Memuat transaksi milik pemohon. Pemilik baris atau admin boleh melihat;
 * orang lain mendapat `forbidden` tanpa isi barisnya.
 * @param {{ orderId: string, viewerId: string, viewerRole: string }} params
 * @returns {Promise<{ transaction: Object|null, forbidden: boolean }>}
 */
export async function loadTransactionForViewer({
  orderId,
  viewerId,
  viewerRole,
}: {
  orderId: string;
  viewerId: string;
  viewerRole: string;
}) {
  const { data, error } = await requireSupabaseServer()
    .from('transactions')
    .select(TRANSACTION_COLUMNS)
    .eq('id', orderId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return { transaction: null, forbidden: false };
  if (data.user_id !== viewerId && viewerRole !== 'admin') {
    return { transaction: null, forbidden: true };
  }
  return { transaction: data, forbidden: false };
}

/**
 * Membuat (atau memakai ulang) order QRIS untuk satu pengguna.
 *
 * Alur: sapu kedaluwarsa langganan → tolak bila Pro masih aktif → pakai ulang
 * QR pending yang masih hidup → baru buat order + charge ke Midtrans.
 *
 * Keluaran (pola `outcome`, dipetakan controller ke HTTP):
 *  - `gateway-unavailable` : Midtrans belum dikonfigurasi (503).
 *  - `already-pro`         : langganan masih aktif, tidak perlu membayar lagi.
 *  - `reused` / `created`  : order siap dipakai beserta payload QR-nya.
 */
export async function createQrisOrder({
  planId,
  userId,
  fallbackUser,
  phone,
}: {
  planId?: string | null;
  userId: string;
  fallbackUser: Parameters<typeof toPublicUser>[0];
  phone?: string | null;
}) {
  /* Cek konfigurasi lebih dulu, sebelum `insertTransaction`. Kalau kunci
   * produksi dipasang bersama flag sandbox (atau kunci belum diisi), charge
   * PASTI gagal — menulis order pending lalu menandainya rejected hanya
   * meninggalkan deretan transaksi sampah di riwayat pengguna. */
  try {
    assertMidtransReady();
  } catch (error) {
    const details =
      typeof error === 'object' && error !== null ? (error as Record<string, unknown>) : {};
    return {
      outcome: 'gateway-unavailable',
      code: typeof details.code === 'string' ? details.code : undefined,
      message: error instanceof Error ? error.message : String(error),
    };
  }

  const trimmedPlanId = String(planId || '').trim();
  if (trimmedPlanId && !SUBSCRIPTION_PLANS.some((p) => p.id === trimmedPlanId)) {
    throw createServiceError('Paket langganan tidak valid.', { statusCode: 400 });
  }

  const plan = findPlan(planId || undefined);
  if (!plan) throw new Error('Tidak ada paket langganan yang dikonfigurasi.');
  const amount = plan.price;
  const adminFee = QRIS_ADMIN_FEE;
  const totalPaid = amount + adminFee;

  const { membership, conflict } = await resolvePurchaseGate(userId, fallbackUser);
  if (conflict) return conflict;

  const { data: pendingTx, error: pendingError } = await requireSupabaseServer()
    .from('transactions')
    .select(TRANSACTION_COLUMNS)
    .eq('user_id', userId)
    .eq('status', TRANSACTION_PENDING_STATUS)
    .eq('payment_method', MIDTRANS_PAYMENT_METHOD_LABEL)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (pendingError) throw pendingError;

  const reusable = pendingTx && (pendingTx.midtrans_qr_string || pendingTx.midtrans_qr_url);
  if (reusable) {
    return {
      outcome: 'reused',
      order: {
        orderId: pendingTx.id,
        refNo: pendingTx.ref_no,
        qrString: pendingTx.midtrans_qr_string || null,
        qrImageUrl: pendingTx.midtrans_qr_url ? `/api/payments/qris/${pendingTx.id}/qr.png` : null,
        /* URL internal Midtrans hanya untuk simulator sandbox. Jalur `reused`
         * dulu selalu mengirimnya, termasuk saat produksi — samakan dengan
         * jalur `created` (prinsip §6.2 nomor 7 panduan arsitektur). */
        ...(MIDTRANS_IS_PRODUCTION ? {} : { qrMidtransUrl: pendingTx.midtrans_qr_url || null }),
        planName: pendingTx.plan_name,
        amount: pendingTx.amount,
        adminFee: pendingTx.admin_fee,
        totalPaid: pendingTx.total_paid,
        status: TRANSACTION_PENDING_STATUS,
        expiredAt: pendingTx.expires_at,
      },
      user: toPublicUser(membership),
    };
  }

  const orderId = generateId('tx');
  const expiredAt = new Date(Date.now() + MIDTRANS_QRIS_EXPIRY_MINUTES * 60_000).toISOString();

  const refNo = await insertTransaction({
    txId: orderId,
    userId,
    planName: plan.name,
    amount,
    adminFee,
    totalPaid,
    method: MIDTRANS_PAYMENT_METHOD_LABEL,
    status: TRANSACTION_PENDING_STATUS,
  });
  const supabase = requireSupabaseServer();
  const { error: expiryError } = await supabase
    .from('transactions')
    .update({ expires_at: expiredAt })
    .eq('id', orderId);
  if (expiryError) throw expiryError;

  const pendingRow = { id: orderId, status: TRANSACTION_PENDING_STATUS };

  let charge;
  try {
    charge = await createQrisCharge({
      orderId,
      grossAmount: totalPaid,
      itemDetails: [
        { id: plan.id, price: amount, quantity: 1, name: `Langganan ${plan.name}` },
        { id: 'admin-fee', price: adminFee, quantity: 1, name: 'Biaya Administrasi' },
      ],
      customerDetails: {
        first_name: String(membership?.name || 'Pembaca Wahidiyah'),
        email: typeof membership?.email === 'string' ? membership.email : undefined,
        phone: phone || undefined,
      },
    });
  } catch (chargeError) {
    await rejectTransaction(pendingRow, 'charge gagal');
    throw chargeError;
  }

  const qrString = extractQrString(charge);
  const qrAction = extractQrAction(charge);

  /* Simulator QRIS Midtrans minta "QR Code Image Url", bukan payload EMVCo.
   * Respons charge normalnya memuat `actions[]`, tetapi beberapa akun sandbox
   * hanya mengirim `qr_string`. Karena format URL gambar QR terdokumentasi
   * Midtrans sebagai `/v2/qris/<transaction_id>/qr-code`, susun URL itu dari
   * `transaction_id` agar pengguna tetap punya tautan untuk ditempel.
   * Hanya di sandbox: di produksi URL internal tidak boleh dibocorkan. */
  const chargePayload =
    charge?.data && typeof charge.data === 'object' && !Array.isArray(charge.data)
      ? (charge.data as Record<string, unknown>)
      : {};
  const transactionId =
    (typeof charge?.transaction_id === 'string' && charge.transaction_id) ||
    (typeof chargePayload.transaction_id === 'string' && chargePayload.transaction_id) ||
    null;
  const sandboxQrFallback =
    !MIDTRANS_IS_PRODUCTION && qrString && transactionId
      ? `https://api.sandbox.midtrans.com/v2/qris/${encodeURIComponent(transactionId)}/qr-code`
      : null;
  const qrUrl = qrAction?.url || sandboxQrFallback;

  if (!qrString && !qrAction) {
    await rejectTransaction(pendingRow, 'tanpa QR');
    logger.error('MIDTRANS', 'Respons charge tidak berisi qr_string maupun URL QR', { orderId });
    throw createServiceError('Midtrans tidak mengembalikan kode QR. Coba beberapa saat lagi.', {
      statusCode: 502,
      code: 'QR_MISSING',
    });
  }

  const { error: chargeUpdateError } = await supabase
    .from('transactions')
    .update({
      midtrans_transaction_id: transactionId,
      midtrans_qr_url: qrUrl || null,
      midtrans_qr_string: qrString || null,
      expires_at: expiredAt,
    })
    .eq('id', orderId);
  if (chargeUpdateError) throw chargeUpdateError;

  logger.ok('MIDTRANS', 'Charge QRIS dibuat', {
    orderId,
    totalPaid,
    acquirer: charge?.acquirer,
    sumberQr: qrString ? 'qr_string' : 'image',
  });

  return {
    outcome: 'created',
    order: {
      orderId,
      refNo,
      // Sumber utama: payload EMVCo → dirender jadi QR di sisi klien (SVG tajam, tanpa latensi).
      qrString,
      // Cadangan: endpoint gambar kita sendiri (proxy PNG dari Midtrans).
      qrImageUrl: qrUrl ? `/api/payments/qris/${orderId}/qr.png` : null,
      // Tautan siap tempel ke kolom "QR Code Image Url" simulator (sandbox saja).
      ...(MIDTRANS_IS_PRODUCTION ? {} : { qrMidtransUrl: qrUrl || null }),
      planName: plan.name,
      amount,
      adminFee,
      totalPaid,
      status: TRANSACTION_PENDING_STATUS,
      expiredAt,
    },
    user: toPublicUser(membership),
  };
}
