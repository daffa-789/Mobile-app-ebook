import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireSupabaseServer } from './db.ts';
import { logger } from './logger.ts';
import type { Json } from './types/database.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const FILE_STORE_PATH = path.resolve(__dirname, '..', '.otp-dev-store.json');

type OtpStoreMode = 'unknown' | 'table' | 'file';
export type OtpRow = {
  id: number;
  email: string;
  purpose: string;
  code_hash: string;
  payload: Json | null;
  attempts: number | null;
  expires_at: string;
  created_at: string | null;
};

let mode: OtpStoreMode = 'unknown';
let initPromise: Promise<OtpStoreMode> | null = null;

const isOtpRow = (value: unknown): value is OtpRow => {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === 'number' &&
    typeof row.email === 'string' &&
    typeof row.purpose === 'string' &&
    typeof row.code_hash === 'string' &&
    typeof row.expires_at === 'string'
  );
};

const readFileStore = (): OtpRow[] => {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(FILE_STORE_PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed.filter(isOtpRow) : [];
  } catch {
    return [];
  }
};

const writeFileStore = (rows: OtpRow[]): void => {
  fs.writeFileSync(FILE_STORE_PATH, JSON.stringify(rows, null, 2), 'utf8');
};

const isMissingTableError = (error: unknown): boolean => {
  const record =
    typeof error === 'object' && error !== null ? (error as Record<string, unknown>) : {};
  const text = `${record.code || ''} ${record.message || ''}`.toLowerCase();
  return (
    text.includes('42p01') ||
    text.includes('pgrst205') ||
    text.includes('does not exist') ||
    text.includes('schema cache')
  );
};

export const initOtpStore = async () => {
  if (mode !== 'unknown') return mode;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const { error } = await requireSupabaseServer()
        .from('email_verifications')
        .select('id')
        .limit(1);

      if (!error) {
        mode = 'table';
        logger.ok('OTP', 'Penyimpanan kode OTP siap (tabel email_verifications)');
        return mode;
      }

      if (!isMissingTableError(error)) {
        throw new Error(`Gagal memeriksa tabel email_verifications: ${error.message}`);
      }

      if (process.env.NODE_ENV !== 'development') {
        throw new Error(
          'Tabel email_verifications belum ada. Jalankan supabase_database/fullsetup.sql ' +
            'di Supabase SQL Editor. (Cadangan berkas hanya aktif saat NODE_ENV=development, ' +
            'yaitu lewat `npm run dev`.)',
        );
      }

      mode = 'file';
      logger.warn(
        'OTP',
        'Tabel email_verifications belum ada — memakai penyimpanan berkas SEMENTARA',
        {
          berkas: '.otp-dev-store.json',
          catatan:
            'Hanya untuk pengembangan. Jalankan supabase_database/fullsetup.sql agar permanen.',
        },
      );
      return mode;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
};

const ensureOtpStore = async () => {
  if (mode !== 'unknown') return mode;
  return await initOtpStore();
};

export const deleteOtpByEmailPurpose = async (email: string, purpose: string) => {
  await ensureOtpStore();
  if (mode === 'table') {
    const { error } = await requireSupabaseServer()
      .from('email_verifications')
      .delete()
      .eq('email', email)
      .eq('purpose', purpose);
    if (error) throw error;
    return;
  }
  writeFileStore(readFileStore().filter((r) => !(r.email === email && r.purpose === purpose)));
};

export const insertOtp = async ({
  email,
  purpose,
  codeHash,
  payload,
  expiresAt,
}: {
  email: string;
  purpose: string;
  codeHash: string;
  payload?: Json | null;
  expiresAt: string;
}) => {
  await ensureOtpStore();
  if (mode === 'table') {
    const { error } = await requireSupabaseServer().from('email_verifications').insert({
      email,
      purpose,
      code_hash: codeHash,
      payload,
      expires_at: expiresAt,
    });
    if (error) throw error;
    return;
  }

  const rows = readFileStore();
  const nextId = rows.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
  rows.push({
    id: nextId,
    email,
    purpose,
    code_hash: codeHash,
    payload: payload ?? null,
    attempts: 0,
    expires_at: expiresAt,
    created_at: new Date().toISOString(),
  });
  writeFileStore(rows);
};

export const findLatestOtp = async (email: string, purpose: string) => {
  await ensureOtpStore();
  if (mode === 'table') {
    const { data, error } = await requireSupabaseServer()
      .from('email_verifications')
      .select('id, email, purpose, code_hash, payload, attempts, expires_at, created_at')
      .eq('email', email)
      .eq('purpose', purpose)
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data || null;
  }

  const rows = readFileStore()
    .filter((r) => r.email === email && r.purpose === purpose)
    .sort((a, b) => Number(b.id) - Number(a.id));
  return rows[0] || null;
};

export const incrementOtpAttempts = async (id: number): Promise<number> => {
  await ensureOtpStore();
  if (mode === 'table') {
    const supabase = requireSupabaseServer();
    /* Compare-and-swap: UPDATE ... WHERE attempts = nilai yang baru dibaca.
     * Tebakan paralel tidak bisa sama-sama menulis nilai yang sama, jadi
     * hitungan tetap naik dan batas percobaan tidak bisa dilewati. */
    for (let i = 0; i < 8; i += 1) {
      const { data, error: selectError } = await supabase
        .from('email_verifications')
        .select('attempts')
        .eq('id', id)
        .maybeSingle();
      if (selectError) throw selectError;
      if (!data) return 0;
      const current = Number(data.attempts || 0);
      const update = supabase
        .from('email_verifications')
        .update({ attempts: current + 1 })
        .eq('id', id);
      const { data: updated, error: updateError } = await (
        current === 0 ? update.or('attempts.is.null,attempts.eq.0') : update.eq('attempts', current)
      ).select('attempts');
      if (updateError) throw updateError;
      if (updated?.length) return current + 1;
    }
    /* Gagal mengklaim setelah beberapa putaran: anggap melewati batas supaya
     * pemanggil menolak kode, bukan meloloskan tebakan. */
    return Number.MAX_SAFE_INTEGER;
  }

  const rows = readFileStore();
  const row = rows.find((r) => Number(r.id) === Number(id));
  if (!row) return 0;
  row.attempts = (row.attempts || 0) + 1;
  writeFileStore(rows);
  return row.attempts;
};

/**
 * Hapus baris OTP HANYA bila hash-nya cocok, dan kembalikan baris yang
 * terhapus. DELETE ... WHERE code_hash = ... bersifat atomik di
 * PostgreSQL: dua permintaan bersamaan dengan kode sama hanya satu yang
 * mendapat baris, jadi satu OTP tak bisa dipakai dua kali.
 *
 * Kembalikan null bila baris sudah hilang (dipakai atau kedaluwarsa).
 */
export const consumeOtpById = async (id: number, codeHash: string): Promise<OtpRow | null> => {
  await ensureOtpStore();
  if (mode === 'table') {
    const { data, error } = await requireSupabaseServer()
      .from('email_verifications')
      .delete()
      .eq('id', id)
      .eq('code_hash', codeHash)
      .select('id, email, purpose, code_hash, payload, attempts, expires_at, created_at')
      .maybeSingle();
    if (error) throw error;
    return (data as OtpRow | null) || null;
  }

  /* Mode berkas (hanya development): satu proses, jadi hapus-dan-ambil
   * dalam satu operasi tulis cukup. */
  const rows = readFileStore();
  const row = rows.find((r) => Number(r.id) === Number(id) && r.code_hash === codeHash);
  if (!row) return null;
  writeFileStore(rows.filter((r) => Number(r.id) !== Number(id)));
  return row;
};

export const deleteOtpById = async (id: number) => {
  await ensureOtpStore();
  if (mode === 'table') {
    const { error } = await requireSupabaseServer()
      .from('email_verifications')
      .delete()
      .eq('id', id);
    if (error) throw error;
    return;
  }
  writeFileStore(readFileStore().filter((r) => Number(r.id) !== Number(id)));
};
