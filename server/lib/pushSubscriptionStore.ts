/* Penyimpanan langganan Web Push — seluruh akses tabel `push_subscriptions`.

   Sengaja terpisah dari pengirim pesan (`eventReminder.js`): rute publik
   `/api/notifications/*` hanya butuh CRUD ini, sedangkan penyapu jadwal dan
   siaran pengumuman butuh keduanya. Skema yang belum lengkap ditangani lewat
   penjaga bersama di `pushGuards.js` agar tidak ada dua versi toleransi galat. */

import { requireSupabaseServer } from '../db.ts';
import { generateId } from '../auth.ts';
import { noteSchemaMissing } from './pushGuards.ts';

/** Simpan atau segarkan satu perangkat berlangganan, kunci sebagai `is_active`. */
export const saveSubscription = async ({
  endpoint,
  keys,
  userAgent,
}: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string | null;
}) => {
  const supabase = requireSupabaseServer();
  const existing = await supabase
    .from('push_subscriptions')
    .select('id')
    .eq('endpoint', endpoint)
    .maybeSingle();

  if (existing.error) {
    if (noteSchemaMissing(existing.error)) {
      throw Object.assign(
        new Error('Tabel push_subscriptions belum dibuat di basis data.'),
        { schemaMissing: true },
      );
    }
    throw existing.error;
  }

  const payload = {
    p256dh: keys.p256dh,
    auth: keys.auth,
    user_agent: String(userAgent || '').slice(0, 255),
    is_active: true,
    updated_at: new Date().toISOString(),
  };

  if (existing.data) {
    // Perangkat yang sama berlangganan ulang: cukup segarkan kuncinya.
    const { error } = await supabase
      .from('push_subscriptions')
      .update(payload)
      .eq('id', existing.data.id);
    if (error) throw error;
    return { id: existing.data.id, created: false };
  }

  const id = generateId('sub');
  const { error } = await supabase
    .from('push_subscriptions')
    .insert({ id, endpoint, ...payload });
  if (error) throw error;
  return { id, created: true };
};

/** Hapus permanen satu langganan berdasarkan endpoint. */
export const removeSubscription = async (endpoint: string) => {
  const { error } = await requireSupabaseServer()
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', endpoint);
  if (error) throw error;
};

/** Matikan langganan tanpa menghapus barisnya — dipakai saat push service membalas 410. */
export const deactivateSubscription = async (id: string) => {
  const { error } = await requireSupabaseServer()
    .from('push_subscriptions')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
};

/** Jumlah perangkat aktif; 0 (bukan galat) bila tabelnya belum ada. */
export const countActiveSubscriptions = async () => {
  const { count, error } = await requireSupabaseServer()
    .from('push_subscriptions')
    .select('id', { count: 'exact', head: true })
    .eq('is_active', true);

  if (error) {
    if (noteSchemaMissing(error)) return 0;
    throw error;
  }
  return count || 0;
};
