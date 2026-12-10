/**
 * Tipe identitas pengguna yang dipakai bersama oleh lapisan auth, route, dan
 * service.
 *
 * Dua bentuk sengaja dipisah:
 *  - `UserRow`    → baris tabel `users` apa adanya (boleh parsial saat select).
 *  - `PublicUser` → bentuk yang boleh dikirim ke klien (tanpa password/hash).
 *
 * Menaruhnya di satu modul mencegah tiap berkas mendefinisikan ulang dengan
 * bentuk yang sedikit berbeda — sumber bug tipe yang paling sering muncul saat
 * migrasi.
 */
import type { Database } from './database.ts';

export type UserRow = Partial<Database['public']['Tables']['users']['Row']> &
  Pick<Database['public']['Tables']['users']['Row'], 'id'> & {
    /** Kolom warisan (camelCase) yang masih dibaca beberapa jalur lama. */
    isPro?: unknown;
    subscriptionExpiresAt?: unknown;
  };

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  login_method: string;
  is_pro: boolean;
  subscription_expires_at: string | null;
  phone: string | null;
  created_at: string | null;
};
