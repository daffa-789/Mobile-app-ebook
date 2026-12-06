-- ════════════════════════════════════════════════════════════════════════════
-- PATCH Pengindeksan Materi & Pencarian Teks Dalam Buku (Idempoten / Aman)
--
-- Jalankan berkas ini di Supabase SQL Editor pada database yang sudah berisi data.
-- Berkas ini TIDAK melakukan DROP TABLE dan aman dijalankan berulang kali.
-- ════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.book_pages (
    id BIGSERIAL PRIMARY KEY,
    book_id VARCHAR(50) NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
    page_number INT NOT NULL,
    content_text TEXT NOT NULL DEFAULT '',
    word_count INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (book_id, page_number)
);

CREATE TABLE IF NOT EXISTS public.book_index (
    id BIGSERIAL PRIMARY KEY,
    book_id VARCHAR(50) NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
    token VARCHAR(120) NOT NULL,
    page_number INT NOT NULL,
    frequency INT NOT NULL DEFAULT 1,
    positions JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (book_id, token, page_number)
);

CREATE INDEX IF NOT EXISTS idx_book_pages_book_page
    ON public.book_pages(book_id, page_number);
CREATE INDEX IF NOT EXISTS idx_book_pages_fts
    ON public.book_pages USING GIN (to_tsvector('simple', content_text));
CREATE INDEX IF NOT EXISTS idx_book_index_book_token
    ON public.book_index(book_id, token);
CREATE INDEX IF NOT EXISTS idx_book_index_token
    ON public.book_index(token);

-- RLS fail-closed: seluruh akses pengindeksan & pencarian melewati server API (service-role)
-- sehingga isi buku Pro tetap terlindungi paywall dan tidak bisa dibaca via anon key.
ALTER TABLE public.book_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_index ENABLE ROW LEVEL SECURITY;

NOTIFY pgrst, 'reload schema';
