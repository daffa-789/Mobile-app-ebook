import { htmlToPlainText, paginateText } from '../../../shared/textSearch.ts';
import { MAPS_CONFIG } from '../../../shared/maps.ts';
import { absoluteApiUrl as toAbsoluteApiUrl, PRODUCTION_API_URL } from '../../../shared/apiUrl.ts';
import type { Book, CalendarEvent, Subscription } from '../types';

export { htmlToPlainText, paginateText };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Normalisasi URL relatif atau absolut ke API.
 *
 * Memakai helper bersama (shared/apiUrl.ts) supaya admin dan mobile
 * menyusun URL path relatif dengan aturan yang sama.
 */
function absoluteApiUrl(path: string) {
  /* Tulis `process.env.EXPO_PUBLIC_API_URL` TANPA `?.`: Metro hanya
   * meng-inline ekspresi itu kalau ditulis persis, sehingga bentuk `?.`
   * membuat variabelnya undefined di Android. Cukup satu huruf, dan gambar
   * sampul jatuh ke localhost - tak terjangkau di perangkat, jadi katalog
   * masuk tetapi kartu katalog tampil kosong. Fallback-nya sama dengan
   * permintaan API: produksi. */
  const baseUrl = process.env.EXPO_PUBLIC_API_URL || PRODUCTION_API_URL;
  return toAbsoluteApiUrl(path, baseUrl);
}

/**
 * Format angka ke mata uang Rupiah.
 */
export function formatRupiah(amount: number | string) {
  const num = Number(amount) || 0;
  return 'Rp ' + num.toLocaleString('id-ID');
}

/**
 * Format tanggal pembelian / transaksi ke zona waktu WIB (UTC+7).
 */
export function formatPurchaseDate(dateStr: string | Date | null | undefined) {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return (
      d.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
      }) +
      ', ' +
      d.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      }) +
      ' WIB'
    );
  } catch (_) {
    return String(dateStr);
  }
}

/**
 * Normalisasi data buku dari server Supabase / Express.
 */
export function normalizeBook(raw: unknown, index = 0): Book | null {
  if (!isRecord(raw)) return null;

  const id = String(raw.id || raw.slug || `book-${index}`);
  const title = String(raw.title || 'Tanpa Judul');
  const author = String(raw.author || 'Penyiar Sholawat Wahidiyah');
  const category = String(raw.category || 'Kitab & Amalan');
  const description = String(raw.description || 'Naskah bacaan resmi Mobile-app-ebook.');
  const pagesCount = Number(raw.pages_count || raw.pages || 0);
  const isLocked = Boolean(raw.is_locked || raw.is_pro || raw.requires_pro);

  /* URL thumbnail cover. Server mengirim `cover_path` (path relatif ke API)
   * supaya payload base64 sampul tak ikut terkirim di setiap daftar buku —
   * React Native butuh URL absolut, jadi path-nya absolut-kan di sini.
   *
   * URL selalu dibangun ulang dari id buku, bukan diambil apa adanya: katalog
   * yang tersimpan di perangkat sudah ternormalisasi (URL absolut), sehingga
   * cache lama bisa menunjuk host lain (mis. IP LAN saat dev) → sampul tak
   * termuat dan kartu katalog tampil kosong. Query versi dari server
   * (`?v=<updated_at>`) tetap dipakai agar sampul baru langsung terambil. */
  const rawCoverUrl = raw.cover_path || raw.cover_url || raw.thumbnail_url;
  const coverVersion =
    typeof rawCoverUrl === 'string' && rawCoverUrl.includes('?')
      ? rawCoverUrl.slice(rawCoverUrl.indexOf('?'))
      : '';
  const coverUrl = id ? absoluteApiUrl(`/books/${id}/thumbnail${coverVersion}`) : null;

  /* Server mengirim `content_extension` (bukan `file_type`). Tanpa ini semua
   * PDF terbaca sebagai "txt" dan pembaca bisa salah memilih mode dokumen. */
  const fileType = String(
    raw.file_type || raw.content_extension || raw.extension || 'txt',
  ).toLowerCase();
  const contentName = raw.content_name || raw.filename || '';
  const sampleText = raw.sample_text || '';

  return {
    id,
    title,
    author,
    category,
    description,
    pages_count: pagesCount,
    is_locked: isLocked,
    cover_url: coverUrl,
    file_type: fileType,
    content_name: String(contentName),
    sample_text: String(sampleText),
  };
}

/**
 * Normalisasi agenda / event kegiatan.
 */
export function normalizeEvent(raw: unknown, index = 0): CalendarEvent | null {
  if (!isRecord(raw)) return null;

  const id = String(raw.id || `event-${index}`);
  const title = String(raw.title || 'Agenda Wahidiyah');
  const eventDate = String(raw.event_date || raw.date || '');
  const timeStart = String(raw.time_start || '08:00');
  const timeEnd = String(raw.time_end || '11:00');
  const location = String(raw.location || 'Pesantren Kedunglo, Kediri');
  const category = String(raw.category || 'Mujahadah');
  const description = String(raw.description || '');

  let dateDisplay = eventDate;
  if (eventDate) {
    try {
      const parts = eventDate.split('-');
      if (parts.length === 3) {
        const d = new Date(eventDate);
        dateDisplay = d.toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
      }
    } catch (_) {}
  }

  /* URL Maps dari shared/maps (sumber tunggal). Hardcode di sini membuat
     tiga salinan URL yang harus berubah bersama. */
  const mapsUrl =
    raw.mapsUrl ||
    raw.maps_url ||
    (location
      ? `${MAPS_CONFIG.searchBaseUrl}${encodeURIComponent(location)}`
      : 'https://maps.google.com');

  return {
    id,
    title,
    event_date: eventDate,
    dateDisplay,
    time_start: timeStart,
    time_end: timeEnd,
    location,
    mapsUrl: String(mapsUrl),
    category,
    description,
  };
}

/**
 * Normalisasi riwayat transaksi & langganan Pro.
 */
export function normalizeSubscription(raw: unknown, index = 0): Subscription | null {
  if (!isRecord(raw)) return null;

  const id = String(raw.id || `sub-${index}`);
  const planName = String(raw.plan_name || raw.plan || 'Paket Bulanan');
  const amount = Number(raw.amount || raw.total_paid || 25000);
  const status = String(raw.status || 'success');
  const createdAt = String(raw.created_at || raw.date || new Date().toISOString());
  const expiresAt = String(raw.expires_at || '');
  const paymentMethod = String(raw.payment_method || 'QRIS');

  return {
    id,
    plan_name: planName,
    amount,
    status,
    created_at: createdAt,
    expires_at: expiresAt,
    payment_method: paymentMethod,
    formattedAmount: formatRupiah(amount),
    formattedDate: formatPurchaseDate(createdAt),
  };
}

/**
 * Bangun teks fallback pembaca saat konten naskah belum dapat diunduh.
 */
export function buildReaderFallback(book: Book | null | undefined) {
  if (!book) return 'Naskah tidak tersedia.';
  return (
    `JUDUL: ${book.title}\n` +
    `PENULIS: ${book.author}\n` +
    `KATEGORI: ${book.category}\n\n` +
    `RINGKASAN:\n${book.description}\n\n` +
    `CATATAN:\nNaskah lengkap format ${book.file_type?.toUpperCase() || 'DOKUMEN'} dapat diakses langsung saat tersambung ke jaringan.`
  );
}
