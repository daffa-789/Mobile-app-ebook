/**
 * Service Layer — Pembayaran: mesin status transaksi (settle & reject).
 *
 * Aturan §3.1 panduan arsitektur: logika bisnis MURNI — tidak menerima objek
 * `req`/`res` Express; masukan dan keluaran berupa data polos, kegagalan
 * dibuang sebagai Error bertipe `statusCode`.
 *
 * Ini satu-satunya tempat status transaksi berpindah. Polling (`status_service`),
 * webhook (`notification_service`), dan kegagalan pembuatan order
 * (`order_service`) semuanya bermuara ke sini supaya klaim bersyarat idempoten
 * (§6.2 panduan) tidak pernah digandakan di tiga tempat.
 */

import { requireSupabaseServer } from '../../db.ts';
import { TRANSACTION_PENDING_STATUS } from '../../auth.ts';
import type { Database } from '../../types/database.ts';
import {
  activatePaidMembership,
  restorePendingTransaction,
  toRefCode,
} from '../../lib/membership.ts';
import { logger } from '../../logger.ts';

type TransactionRow = Database['public']['Tables']['transactions']['Row'];

/**
 * Menuntaskan transaksi menjadi lunas + mengaktifkan langganan Pro.
 *
 * IDEMPOTEN (§6.2 panduan): klaim baris dilakukan dengan UPDATE bersyarat
 * `.eq('status', 'pending')` — atomik di PostgreSQL, jadi webhook ulang maupun
 * polling yang balapan dengan webhook hanya sekali memenangkan klaim dan masa
 * aktif Pro tidak pernah ditambah dua kali. Bila aktivasi gagal setelah klaim,
 * status dikembalikan ke `pending` supaya notifikasi ulang Midtrans bisa
 * mencobanya lagi (tidak ada uang yang tertelan).
 * @param {Object} transaction - Data baris transaksi
 * @returns {Promise<{ alreadyProcessed: boolean, activated: Object|null }>}
 */
export async function settleTransaction(
  transaction: Pick<
    TransactionRow,
    'id' | 'status' | 'user_id' | 'plan_name' | 'amount' | 'ref_no'
  >,
) {
  if (!transaction || transaction.status === 'success') {
    return { alreadyProcessed: true, activated: null };
  }

  /* Klaim memakai `.in('status', ...)` BUKAN `.eq('status', 'pending')`:
   * aplikasi bisa menutup order lebih dulu (pengguna menekan X, atau QR
   * kedaluwarsa di sisi lokal) sementara QR-nya masih bisa dibayar di
   * Midtrans. Saat webhook/'settlement' tiba, baris itu sudah 'rejected'
   * — klaim `pending` akan gagal, uang hilang, dan Pro tak pernah aktif.
   * Gargnanama: webhook sudah dicek signature-nya dan nominalnya cocok di
   * notification_service, jadi menerima baris 'rejected' di sini aman. */
  const { data: claimed, error: claimError } = await requireSupabaseServer()
    .from('transactions')
    .update({ status: 'success', verified_at: new Date().toISOString() })
    .eq('id', transaction.id)
    .in('status', [TRANSACTION_PENDING_STATUS, 'rejected'])
    .select('id');

  if (claimError) throw claimError;
  if (!claimed || claimed.length === 0) {
    return { alreadyProcessed: true, activated: null };
  }

  let activated;
  try {
    activated = await activatePaidMembership({
      userId: transaction.user_id,
      planName: transaction.plan_name,
      price: transaction.amount,
      refCode: toRefCode(transaction.ref_no),
    });
  } catch (activationError) {
    let statusRestored = true;
    let rollbackError: unknown;
    try {
      await restorePendingTransaction(transaction.id);
    } catch (error) {
      statusRestored = false;
      rollbackError = error;
    }

    logger.error(
      'MIDTRANS',
      statusRestored
        ? 'Aktivasi gagal; transaksi dikembalikan ke pending'
        : 'Aktivasi gagal; pemulihan transaksi juga gagal',
      {
        orderId: transaction.id,
        pesan: activationError instanceof Error ? activationError.message : String(activationError),
        rollbackError: rollbackError instanceof Error ? rollbackError.message : rollbackError,
      },
    );
    throw activationError;
  }

  logger.ok('MIDTRANS', 'Langganan Pro diaktifkan', {
    orderId: transaction.id,
    userId: transaction.user_id,
    subscriptionId: activated.subscriptionId,
  });

  return { alreadyProcessed: false, activated };
}

/**
 * Menandai transaksi pending sebagai gagal (expire/cancel/deny/kedaluwarsa).
 * Idempoten: baris yang bukan `pending` lagi tidak pernah diubah.
 * @param {Object} transaction - Data baris transaksi
 * @param {string} reason - Alasan pembatalan/kegagalan
 * @returns {Promise<{ alreadyProcessed: boolean }>}
 */
export async function rejectTransaction(
  /* `status` sengaja `string | null`, bukan union kolom: fungsi ini hanya
   * membandingkannya dengan konstanta, dan pemanggil memegang baris hasil
   * insert/select yang tipenya lebih lebar. */
  transaction: { id: string; status: string | null },
  reason: string,
) {
  if (!transaction || transaction.status !== TRANSACTION_PENDING_STATUS) {
    return { alreadyProcessed: true };
  }

  const { data: claimed, error } = await requireSupabaseServer()
    .from('transactions')
    .update({ status: 'rejected', verified_at: new Date().toISOString() })
    .eq('id', transaction.id)
    .eq('status', TRANSACTION_PENDING_STATUS)
    .select('id');

  if (error) throw error;
  logger.warn('MIDTRANS', `Transaksi ditandai gagal (${reason})`, { orderId: transaction.id });
  return { alreadyProcessed: !claimed || claimed.length === 0 };
}
