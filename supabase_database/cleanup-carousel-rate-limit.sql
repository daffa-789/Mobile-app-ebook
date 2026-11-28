-- ════════════════════════════════════════════════════════════════════════════
-- Migrasi pembersihan 29 Nov 2026 (idempoten, aman untuk database berisi data)
--
-- Fitur carousel dan distributed rate limit dipensiunkan: kode server-nya
-- sudah dihapus di commit yang sama, jadi tabel, fungsi RPC, dan kolom
-- peninggalannya diturunkan di sini. Aman dijalankan berkali-kali.
-- ════════════════════════════════════════════════════════════════════════════

DROP TABLE IF EXISTS public.carousel_slides CASCADE;
DROP TABLE IF EXISTS public.api_rate_limit_buckets CASCADE;

DROP FUNCTION IF EXISTS public.increment_api_rate_limit(TEXT, INTEGER);
DROP FUNCTION IF EXISTS public.decrement_api_rate_limit(TEXT, INTEGER);
DROP FUNCTION IF EXISTS public.reset_api_rate_limit(TEXT, INTEGER);

ALTER TABLE public.events DROP COLUMN IF EXISTS show_in_carousel;

NOTIFY pgrst, 'reload schema';
