import { DEFAULT_SUPABASE_URL } from './env.ts';
import { createClient } from '@supabase/supabase-js';
import { logger } from './logger.ts';
import type { Database } from './types/database.ts';

const resolveSupabaseCredentials = (env = process.env) => {
  const url = env.VITE_SUPABASE_URL || env.SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const secretKey = String(env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = String(env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || '').trim();

  if (env.NODE_ENV === 'production' && !secretKey) {
    throw new Error(
      '[DB] SUPABASE_SECRET_KEY (atau SUPABASE_SERVICE_ROLE_KEY) wajib diset di produksi. Boot dihentikan: tanpa kunci server, seluruh INSERT/UPDATE diblokir RLS dan aplikasi hidup setengah-konfigurasi.',
    );
  }

  return { url, key: secretKey || anonKey, hasServiceRoleKey: Boolean(secretKey) };
};

const { url: supaUrl, key: supaKey, hasServiceRoleKey } = resolveSupabaseCredentials(process.env);

export const supabaseServer = supaUrl && supaKey ? createClient<Database>(supaUrl, supaKey) : null;

export function requireSupabaseServer() {
  if (!supabaseServer) {
    throw new Error('Supabase server client is not configured.');
  }
  return supabaseServer;
}

export async function testConnection() {
  if (!supabaseServer) {
    logger.error(
      'DB',
      'Supabase belum terkonfigurasi — set SUPABASE_URL & SUPABASE_SECRET_KEY di .env',
    );
    return false;
  }
  try {
    const { error } = await supabaseServer.from('users').select('id').limit(1);
    if (error) throw error;
    logger.ok('DB', 'Berhasil terhubung ke Supabase Cloud (Skripsi_Project)');
    if (!hasServiceRoleKey) {
      logger.warn(
        'DB',
        '⚠️ Backend berjalan dengan Anon Key karena SUPABASE_SECRET_KEY belum diisi di .env! Operasi INSERT/UPDATE akan diblokir oleh Row-Level Security (RLS).',
      );
    }
    return true;
  } catch (error) {
    logger.error('DB', 'Gagal terhubung ke Supabase', {
      reason: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

export async function isDatabaseHealthy() {
  if (!supabaseServer) {
    return { ok: false, code: 'NO_CONFIG', message: 'Supabase belum terkonfigurasi.' };
  }
  try {
    const { error } = await supabaseServer.from('users').select('id').limit(1);
    if (error) throw error;
    return { ok: true, provider: 'supabase', message: 'Database Supabase Cloud terhubung aktif' };
  } catch (error) {
    const record =
      typeof error === 'object' && error !== null ? (error as Record<string, unknown>) : null;
    const message = error instanceof Error ? error.message : String(error);
    const code = typeof record?.code === 'string' ? record.code : 'UNKNOWN';
    logger.error('DB', 'isDatabaseHealthy failed', { message, code });
    return {
      ok: false,
      code,
      message: 'Koneksi Supabase tidak tersedia.',
      detail: message,
    };
  }
}
