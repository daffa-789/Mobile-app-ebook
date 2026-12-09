type PublicEnvironment = Record<string, string | undefined>;

const metaEnv =
  (import.meta as ImportMeta & { env?: PublicEnvironment }).env ?? {};
const procEnv: PublicEnvironment =
  typeof process !== 'undefined' && process.env ? process.env : {};

/* Penting: Next.js (Turbopack) hanya meng-inline akses anggota yang ditulis
 * langsung `process.env.KUNCI` — bukan lewat alias seperti procEnv di atas.
 * Nilai VITE_SUPABASE_* itu sendiri disuntikkan blok `env` di next.config.mjs
 * (baca saat build dari .env lokal / env proyek Vercel, keduanya memakai
 * nama VITE_*). Tanpa inlining, klien admin kehilangan kunci anonim dan
 * unggah naskah ke Supabase Storage gagal. */
export const SUPABASE_URL =
  metaEnv.VITE_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  procEnv.VITE_SUPABASE_URL ||
  procEnv.SUPABASE_URL ||
  'https://pfiowztxlbcclazpdsxe.supabase.co';

export const SUPABASE_ANON_KEY =
  metaEnv.VITE_SUPABASE_ANON_KEY ||
  metaEnv.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  procEnv.VITE_SUPABASE_ANON_KEY ||
  procEnv.SUPABASE_PUBLISHABLE_KEY ||
  '';

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes('your-anon-key'),
);

if (!isSupabaseConfigured) {
  console.info(
    '%c[Supabase]%c Kredensial VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY belum diisi di .env. Aplikasi saat ini dapat menggunakan mode Express/Local atau Anda dapat mengisi kredensial Supabase Anda di .env.',
    'color: #10b981; font-weight: bold;',
    'color: inherit;',
  );
}
