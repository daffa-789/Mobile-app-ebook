import { Router } from 'express';
import { requireSupabaseServer } from '../db.ts';
import { requireAdmin, requireAuth } from '../auth.ts';
import { wrap } from '../lib/http.ts';
import { ACTIVE_SUBSCRIPTION_STATUS } from '../lib/membership.ts';
import { toBoundedInt } from '../lib/validate.ts';

const MAX_LOG_LIMIT = 200;
const DEFAULT_LOG_LIMIT = 50;

export const adminRouter = Router();

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const formatRupiah = (value: number | null) => idrFormatter.format(Number(value || 0));

adminRouter.get(
  '/admin/logs',
  requireAuth,
  requireAdmin,
  wrap(async (req, res) => {
    const limit = toBoundedInt(req.query.limit, {
      min: 1,
      max: MAX_LOG_LIMIT,
      fallback: DEFAULT_LOG_LIMIT,
    });
    const logs: Array<{
      type: string;
      action: string;
      detail: string;
      userId: string;
      timestamp: string | null;
    }> = [];

    const supabase = requireSupabaseServer();
    const { data: subscriptions, error: subError } = await supabase
      .from('subscriptions')
      .select('id, user_id, plan_name, status, price, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (subError) throw subError;

    (subscriptions || []).forEach((row) => {
      logs.push({
        type: 'subscription',
        action:
          row.status === ACTIVE_SUBSCRIPTION_STATUS
            ? 'Pembayaran berhasil'
            : `Status: ${row.status}`,
        detail: `${row.plan_name} - ${formatRupiah(row.price)}`,
        userId: row.user_id,
        timestamp: row.created_at,
      });
    });

    const { data: users, error: userError } = await supabase
      .from('users')
      .select('id, name, email, login_method, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (userError) throw userError;

    (users || []).forEach((row) => {
      logs.push({
        type: 'user',
        action: 'Pengguna terdaftar',
        detail: `${row.name} (${row.email}) via ${row.login_method || 'email'}`,
        userId: row.id,
        timestamp: row.created_at,
      });
    });

    /* Baris tanpa `created_at` diletakkan di urutan paling akhir; `?? 0`
     * mempertahankan perilaku lama (`new Date(null)` = epoch) tanpa NaN. */
    logs.sort(
      (a, b) => new Date(b.timestamp ?? 0).getTime() - new Date(a.timestamp ?? 0).getTime(),
    );
    res.json({ success: true, logs: logs.slice(0, limit) });
  }),
);
