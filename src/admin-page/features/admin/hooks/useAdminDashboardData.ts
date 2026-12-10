/**
 * Hook kustom untuk memuat dan mengelola data analitik dan tabel dashboard admin.
 * Memuat ringkasan statistik, daftar pengguna, transaksi, dan agenda secara paralel.
 *
 * @module admin-dashboard-web/src/features/admin/hooks/useAdminDashboardData
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiJson, authHeaders } from '@lib/api';
import {
  normalizeAdminEvent,
  normalizeAdminTransaction,
  normalizeAdminUser,
} from '@lib/adminTypes';
import type { AdminEvent, AdminTransaction, AdminUser } from '@lib/adminTypes';

type DashboardParams = {
  sessionToken: string | null;
  refreshBooks: () => Promise<unknown>;
  refreshEvents: () => Promise<unknown>;
};
type DashboardUser = AdminUser;
type DashboardTransaction = AdminTransaction;
type DashboardEvent = AdminEvent;
type DashboardStats = Record<string, number | string | null>;
type IndexStatus = { indexed?: boolean; indexedPages?: number };

/**
 * Hook pengelola data dashboard admin.
 *
 * @param {object} params - Parameter inisialisasi
 * @param {string|null} params.sessionToken - Token sesi otentikasi admin
 * @param {() => Promise<void>} params.refreshBooks - Callback penyegaran data buku
 * @param {() => Promise<void>} params.refreshEvents - Callback penyegaran data agenda
 * @returns {{
 *   stats: object|null,
 *   loadingDashboard: boolean,
 *   users: Array<object>,
 *   transactions: Array<object>,
 *   events: Array<object>,
 *   indexStatusMap: object,
 *   error: string,
 *   headers: object,
 *   loadDashboard: () => Promise<void>
 * }} Objek state dan fungsi reload dashboard
 */
export const useAdminDashboardData = ({
  sessionToken,
  refreshBooks,
  refreshEvents,
}: DashboardParams) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [users, setUsers] = useState<DashboardUser[]>([]);
  const [transactions, setTransactions] = useState<DashboardTransaction[]>([]);
  const [events, setEvents] = useState<DashboardEvent[]>([]);
  const [indexStatusMap, setIndexStatusMap] = useState<Record<string, IndexStatus>>({});
  const [error, setError] = useState('');

  const headers = useMemo(() => authHeaders(sessionToken), [sessionToken]);

  const loadDashboard = useCallback(async () => {
    if (!sessionToken) return;
    setError('');
    setLoadingDashboard(true);
    try {
      const [statsPayload, userPayload, transactionPayload, eventPayload, indexPayload] =
        await Promise.all([
          apiJson('/api/stats', { headers }) as Promise<{ stats: DashboardStats }>,
          apiJson('/api/users', { headers }) as Promise<{ users: Record<string, unknown>[] }>,
          apiJson('/api/transactions', { headers }) as Promise<{
            transactions: Record<string, unknown>[];
          }>,
          apiJson('/api/events') as Promise<{ events: Record<string, unknown>[] }>,
          (
            apiJson('/api/books/index-status', { headers }) as Promise<{
              statusMap: Record<string, IndexStatus>;
            }>
          ).catch(() => ({ statusMap: {} })),
        ]);
      setStats(statsPayload.stats);
      setUsers((userPayload.users || []).map(normalizeAdminUser));
      setTransactions((transactionPayload.transactions || []).map(normalizeAdminTransaction));
      setEvents((eventPayload.events || []).map(normalizeAdminEvent));
      setIndexStatusMap(indexPayload?.statusMap || {});
      await Promise.all([refreshBooks(), refreshEvents()]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Dashboard tidak dapat dimuat.');
    } finally {
      setLoadingDashboard(false);
    }
  }, [headers, refreshBooks, refreshEvents, sessionToken]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return {
    stats,
    loadingDashboard,
    users,
    transactions,
    events,
    indexStatusMap,
    error,
    headers,
    loadDashboard,
  };
};
