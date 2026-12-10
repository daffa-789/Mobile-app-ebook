/**
 * Modul layanan transaksi langganan dan verifikasi transfer manual.
 * Mengelola query riwayat transaksi, verifikasi admin dengan mekanisme klaim atomik,
 * serta pencatatan transaksi manual dengan validasi penetapan harga sisi server.
 *
 * @module server/services/transactions_service
 */

import { requireSupabaseServer } from '../db.ts';
import {
  decideTransactionVerification,
  generateId,
  toPublicUser,
  TRANSACTION_PENDING_STATUS,
} from '../auth.ts';
import {
  activatePaidMembership,
  insertTransaction,
  resolveManualTransferPricing,
  resolvePurchaseGate,
  restorePendingTransaction,
  toRefCode,
  type PurchaseGateConflict,
} from '../lib/membership.ts';
import { createServiceError } from '../lib/errors.ts';
import type { PublicUser } from '../types/identity.ts';
import { toBoundedInt } from '../lib/validate.ts';

/**
 * Mengambil daftar transaksi untuk panel admin, diurutkan dari yang terbaru.
 * Parameter limit dibatasi pada rentang 1..200 (default 50).
 *
 * @param {object} [options] - Opsi kueri transaksi
 * @param {number|string} [options.limit] - Jumlah data yang diminta
 * @returns {Promise<Array<object>>} Daftar transaksi lengkap beserta nama dan email pengguna
 */
export async function listTransactions({ limit }: { limit?: number } = {}) {
  let query = requireSupabaseServer()
    .from('transactions')
    .select('*, users(name, email)')
    .order('created_at', { ascending: false });

  if (limit) {
    query = query.limit(toBoundedInt(limit, { min: 1, max: 200, fallback: 50 }));
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data || []).map((row) => ({
    ...row,
    userName: row.users?.name,
    userEmail: row.users?.email,
  }));
}

/**
 * Memverifikasi transaksi transfer manual (approve / reject).
 *
 * Hasil yang bukan galat dikembalikan sebagai objek `outcome`:
 *  - `idempotent` — status sudah sama dengan aksi; tidak menambah masa aktif.
 *  - `verified`   — klaim baris berhasil dan (bila approve) paket Pro diaktifkan.
 * Galat aturan bisnis dilempar sebagai `createServiceError` (404/409).
 *
 * @param {object} params - Parameter verifikasi
 * @param {string} params.id - ID transaksi
 * @param {'approve'|'reject'} params.action - Aksi verifikasi
 * @returns {Promise<{ outcome: string, status: string, message: string }>} Hasil verifikasi
 */
export async function verifyTransaction({
  id,
  action,
}: {
  id: string;
  action: 'approve' | 'reject';
}) {
  const supabase = requireSupabaseServer();
  const { data: tx, error: transactionError } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (transactionError) throw transactionError;
  if (!tx) {
    throw createServiceError('Transaksi tidak ditemukan', { statusCode: 404 });
  }

  const decision = decideTransactionVerification(tx.status, action);

  if (decision.kind === 'idempotent') {
    return {
      outcome: 'idempotent',
      status: tx.status,
      message: `Transaksi sudah berada pada status "${tx.status}" sehingga verifikasi diulang tanpa menambahkan masa aktif.`,
    };
  }

  if (decision.kind === 'conflict') {
    throw createServiceError(
      `Transaksi tidak dapat diverifikasi ulang: statusnya sudah "${tx.status}". ` +
        'Hanya transaksi berstatus "pending" yang boleh diproses.',
      { statusCode: 409, extra: { status: tx.status } },
    );
  }

  const { data: claimed, error: claimError } = await supabase
    .from('transactions')
    .update({ status: decision.targetStatus, verified_at: new Date().toISOString() })
    .eq('id', id)
    .eq('status', TRANSACTION_PENDING_STATUS)
    .select('id');
  if (claimError) throw claimError;

  if (!claimed || claimed.length === 0) {
    throw createServiceError(
      'Transaksi baru saja diproses permintaan lain. Silakan muat ulang daftar transaksi.',
      { statusCode: 409 },
    );
  }

  if (action === 'approve') {
    try {
      await activatePaidMembership({
        userId: tx.user_id,
        planName: tx.plan_name,
        price: tx.amount,
        refCode: toRefCode(tx.ref_no),
      });
    } catch (activationError) {
      try {
        await restorePendingTransaction(id);
      } catch (rollbackError) {
        const failure =
          activationError instanceof Error
            ? activationError
            : new Error(String(activationError), { cause: activationError });
        Object.assign(failure, { rollbackError });
        throw failure;
      }
      throw activationError;
    }
  }

  return {
    outcome: 'verified',
    status: decision.targetStatus,
    message: `Transaksi berhasil ${action === 'approve' ? 'diverifikasi' : 'ditolak'}`,
  };
}

/**
 * Mencatat transaksi transfer manual baru (mitigasi manipulasi harga VULN-06).
 *
 * Nominal, nama paket, dan biaya layanan dibaca dari katalog server; nilai
 * `amount` dari klien hanya klaim yang harus cocok — `admin_fee`/`total_paid`
 * kiriman klien tidak dibaca sama sekali.
 *
 * @param {object} params - Parameter transaksi baru
 * @param {object} params.user - Objek data akun pengguna aktif
 * @param {object} [params.body={}] - Payload request klien
 * @returns {Promise<{ outcome: string, transaction?: object, user: object, message?: string }>} Hasil pencatatan transaksi
 */
export async function createManualTransaction({
  user,
  body = {},
}: {
  user: Parameters<typeof toPublicUser>[0];
  body?: Record<string, unknown>;
}): Promise<
  | PurchaseGateConflict
  | {
      outcome: 'pending';
      transaction: {
        id: string;
        refNo: string;
        amount: number;
        adminFee: number;
        totalPaid: number;
        planName: string;
        paymentMethod: string;
        status: string;
      };
      user: PublicUser;
    }
> {
  const pricing = resolveManualTransferPricing(body);
  if (!pricing.ok) {
    throw createServiceError(pricing.message, { statusCode: 400 });
  }

  const { membership, conflict } = await resolvePurchaseGate(user.id, user);
  if (conflict) return conflict;

  const txId = generateId('tx');
  const method = String(body.payment_method || 'Bank Transfer');

  const refNo = await insertTransaction({
    txId,
    userId: user.id,
    planName: pricing.planName,
    amount: pricing.amount,
    adminFee: pricing.adminFee,
    totalPaid: pricing.totalPaid,
    method,
    status: TRANSACTION_PENDING_STATUS,
  });

  return {
    outcome: 'pending',
    transaction: {
      id: txId,
      refNo,
      amount: pricing.amount,
      adminFee: pricing.adminFee,
      totalPaid: pricing.totalPaid,
      planName: pricing.planName,
      paymentMethod: method,
      status: TRANSACTION_PENDING_STATUS,
    },
    user: toPublicUser(membership),
  };
}
