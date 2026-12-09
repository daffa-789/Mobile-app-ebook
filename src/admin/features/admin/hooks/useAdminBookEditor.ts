import { useState } from 'react';
import { toast } from 'sonner';
import { apiJson, apiJsonSend } from '@lib/api';
import { supabase } from '@lib/supabase';
import { withToast } from '@lib/withToast';

const EMPTY_BOOK_FORM = {
  title: '',
  pages: '',
  is_locked: false,
  thumbnail: null,
  content: null,
  index_text: '',
};

export const useAdminBookEditor = ({ headers, loadDashboard }) => {
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [bookForm, setBookForm] = useState<any>(EMPTY_BOOK_FORM);
  const [isSavingBook, setIsSavingBook] = useState(false);
  const [indexingBookId, setIndexingBookId] = useState<string | null>(null);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);

  const rebuildBookIndex = async (book) => {
    if (!book?.id) return undefined;
    setIndexingBookId(book.id);
    try {
      const res = await apiJson(`/api/books/${encodeURIComponent(book.id)}/index`, {
        method: 'POST',
        headers,
        timeoutMs: 60000,
      });
      await loadDashboard();
      const cara =
        res?.source === 'pdf' || res?.source === 'docx'
          ? 'diekstraksi otomatis dari berkas'
          : 'dari teks tersimpan';
      toast.success(
        `Indeks “${book.title}” siap (${res?.indexedPages || 0} hal, ${res?.uniqueTerms || 0} istilah, ${cara}).`,
      );
      return res;
    } catch (err) {
      if (err?.status === 400 || err?.status === 422) {
        toast.info(err?.message || 'Tempel teks atau muat .txt pada kolom indeks lalu simpan.');
        startEditBook(book);
      } else {
        toast.error(err?.message || 'Indeks buku belum dapat dibangun.');
      }
      return undefined;
    } finally {
      setIndexingBookId(null);
    }
  };

  const deleteBook = (book) => {
    if (
      !window.confirm(`Hapus buku “${book.title}”? Lampiran dan halaman terkait juga akan dihapus.`)
    )
      return undefined;
    return withToast(
      async () => {
        await apiJson(`/api/books/${encodeURIComponent(book.id)}`, { method: 'DELETE', headers });
        await loadDashboard();
      },
      'Buku belum dapat dihapus.',
      'Buku berhasil dihapus.',
    );
  };

  const submitBook = async (event) => {
    event.preventDefault();
    if (!editingBookId && !bookForm.thumbnail) {
      toast.error('Pilih berkas thumbnail terlebih dahulu.');
      return;
    }
    if (!editingBookId && !bookForm.content) {
      toast.error('Pilih lampiran konten buku terlebih dahulu.');
      return;
    }
    setIsSavingBook(true);
    return withToast(
      async () => {
        const data = new FormData();
        Object.entries(bookForm).forEach(([key, value]) => {
          if (key !== 'thumbnail' && key !== 'content' && value !== '' && value !== null) {
            data.append(key, String(value));
          }
        });
        data.set('is_locked', bookForm.is_locked ? 'true' : 'false');
        if (bookForm.thumbnail instanceof File) {
          data.set('thumbnail', bookForm.thumbnail);
        }
        if (bookForm.content instanceof File) {
          const berkas = bookForm.content;
          if (!supabase) throw new Error('Supabase Storage belum terkonfigurasi.');
          const uploadOptions = { method: 'POST', headers };
          const tiket = await apiJsonSend(
            '/api/books/upload-intent',
            { filename: berkas.name },
            uploadOptions,
          );
          /* Byte naskah dikirim peramban langsung ke Supabase Storage. Melalui
           * /api/books/upload ia akan ditolak Vercel di atas 4,5 MB.
           */
          const { error } = await supabase.storage
            .from(tiket.bucket)
            .uploadToSignedUrl(tiket.path, tiket.token, berkas);
          if (error) throw error;
          data.set('content_path', tiket.path);
          data.set('content_name', berkas.name);
        }

        if (editingBookId) {
          const res = await apiJson(`/api/books/${encodeURIComponent(editingBookId)}`, {
            method: 'PUT',
            headers,
            body: data,
            timeoutMs: 120000,
          });
          toast.success('Buku berhasil diperbarui.');
          if (res?.indexWarning) {
            toast.info(`Indeks otomatis belum lengkap: ${res.indexWarning}`);
          }
        } else {
          const res = await apiJson('/api/books/upload', {
            method: 'POST',
            headers,
            body: data,
            timeoutMs: 120000,
          });
          toast.success('Buku berhasil ditambahkan.');
          if (res?.indexWarning) {
            toast.info(`Indeks otomatis belum lengkap: ${res.indexWarning}`);
          }
        }
        setBookForm(EMPTY_BOOK_FORM);
        setEditingBookId(null);
        setIsBookModalOpen(false);
        await loadDashboard();
      },
      editingBookId ? 'Buku belum dapat diperbarui.' : 'Buku belum dapat disimpan.',
    ).finally(() => setIsSavingBook(false));
  };

  const startEditBook = (book) => {
    setEditingBookId(book.id);
    setBookForm({
      title: book.title || '',
      pages: String(book.pages || ''),
      is_locked: Boolean(book.isLocked),
      thumbnail: null,
      cover_url: book.coverUrl || '',
      content: null,
      content_name: book.contentName || '',
      index_text: '',
    });
    setIsBookModalOpen(true);
  };

  const openBookModal = () => setIsBookModalOpen(true);

  const closeBookModal = () => {
    setIsBookModalOpen(false);
    setEditingBookId(null);
    setBookForm(EMPTY_BOOK_FORM);
  };

  return {
    isBookModalOpen,
    bookForm,
    setBookForm,
    isSavingBook,
    indexingBookId,
    editingBookId,
    submitBook,
    startEditBook,
    deleteBook,
    rebuildBookIndex,
    openBookModal,
    closeBookModal,
  };
};
