import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from '../api/client.ts';
import { useAuth } from './AuthContext.tsx';
import { normalizeBook, normalizeEvent, normalizeSubscription } from '../lib/catalog.ts';
import { getErrorMessage } from '../lib/errors';
import type { Book, CalendarEvent, ProviderProps, Subscription } from '../types';

type BookContextValue = {
  books: Book[];
  events: CalendarEvent[];
  subscriptions: Subscription[];
  downloadedBooks: Book[];
  loading: boolean;
  error: string | null;
  lastSyncedAt: string | null;
  refreshBooks: () => Promise<{ success: boolean; error?: string }>;
  refreshSubscriptions: () => Promise<{
    success: boolean;
    subscriptions?: Subscription[];
    error?: string;
  }>;
  isDownloaded: (bookId: string) => boolean;
  downloadBook: (book: Book, contentText?: string) => Promise<{ success: boolean; error?: string }>;
  deleteDownloadedBook: (bookId: string) => Promise<{ success: boolean; error?: string }>;
};

const BookContext = createContext<BookContextValue | null>(null);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isBook(value: unknown): value is Book {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.author === 'string' &&
    typeof value.category === 'string' &&
    typeof value.description === 'string' &&
    typeof value.pages_count === 'number' &&
    typeof value.is_locked === 'boolean' &&
    (typeof value.cover_url === 'string' || value.cover_url === null) &&
    typeof value.file_type === 'string' &&
    typeof value.content_name === 'string' &&
    typeof value.sample_text === 'string'
  );
}

function isCalendarEvent(value: unknown): value is CalendarEvent {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.event_date === 'string' &&
    typeof value.dateDisplay === 'string' &&
    typeof value.time_start === 'string' &&
    typeof value.time_end === 'string' &&
    typeof value.location === 'string' &&
    typeof value.mapsUrl === 'string' &&
    typeof value.category === 'string' &&
    typeof value.description === 'string'
  );
}

function isSubscription(value: unknown): value is Subscription {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.plan_name === 'string' &&
    typeof value.amount === 'number' &&
    typeof value.status === 'string' &&
    typeof value.created_at === 'string' &&
    typeof value.expires_at === 'string' &&
    typeof value.payment_method === 'string' &&
    typeof value.formattedAmount === 'string' &&
    typeof value.formattedDate === 'string'
  );
}

const CACHE_KEY = '@catalog_cache_v1';
const OFFLINE_MANIFEST_KEY = '@offline_books_manifest';

export const BookProvider = ({ children }: ProviderProps) => {
  const { sessionToken } = useAuth();

  const [books, setBooks] = useState<Book[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [downloadedBooks, setDownloadedBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // 1. Muat cache awal dan manifest unduhan offline
  useEffect(() => {
    let isMounted = true;

    const hydrateFromCache = async () => {
      try {
        const [cachedCatalog, offlineManifest] = await Promise.all([
          AsyncStorage.getItem(CACHE_KEY),
          AsyncStorage.getItem(OFFLINE_MANIFEST_KEY),
        ]);

        if (offlineManifest && isMounted) {
          try {
            const parsed: unknown = JSON.parse(offlineManifest);
            if (Array.isArray(parsed)) {
              setDownloadedBooks(parsed.filter(isBook));
            }
          } catch (_) {}
        }

        if (cachedCatalog && isMounted) {
          try {
            const parsed: unknown = JSON.parse(cachedCatalog);
            if (isRecord(parsed)) {
              if (Array.isArray(parsed.books)) {
                setBooks(parsed.books.filter(isBook));
              }
              if (Array.isArray(parsed.events)) {
                setEvents(parsed.events.filter(isCalendarEvent));
              }
              if (Array.isArray(parsed.subscriptions)) {
                setSubscriptions(parsed.subscriptions.filter(isSubscription));
              }
              if (typeof parsed.lastSyncedAt === 'string') setLastSyncedAt(parsed.lastSyncedAt);
            }
          } catch (_) {}
        }
      } catch (err) {
        console.warn('Gagal membaca cache katalog:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    hydrateFromCache();

    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Sinkronkan seluruh data katalog dari API
  const refreshBooks = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    setLoading(true);
    setError(null);
    try {
      const endpoints: Promise<unknown>[] = [
        apiRequest('/api/books').catch(() => null),
        apiRequest('/api/events').catch(() => null),
      ];

      // Jika user sudah login, ambil juga riwayat langganan
      if (sessionToken) {
        endpoints.push(apiRequest('/api/subscriptions/my').catch(() => null));
      }

      const results = await Promise.all(endpoints);
      const [booksRes, eventsRes, subsRes] = results;

      let nextBooks = books;
      if (isRecord(booksRes) && Array.isArray(booksRes.books)) {
        nextBooks = booksRes.books.map(normalizeBook).filter((book): book is Book => book !== null);
        setBooks(nextBooks);
      }

      let nextEvents = events;
      if (isRecord(eventsRes) && Array.isArray(eventsRes.events)) {
        nextEvents = eventsRes.events
          .map(normalizeEvent)
          .filter((event): event is CalendarEvent => event !== null);
        setEvents(nextEvents);
      }

      let nextSubs = sessionToken ? subscriptions : [];
      if (isRecord(subsRes)) {
        const rawSubs: unknown[] | null = Array.isArray(subsRes.subscriptions)
          ? subsRes.subscriptions
          : Array.isArray(subsRes.transactions)
            ? subsRes.transactions
            : null;
        /* Respons sukses dengan daftar kosong tetap menggantikan daftar lama:
         * akun tanpa langganan tidak boleh mewarisi riwayat akun sebelumnya. */
        if (rawSubs) {
          nextSubs = rawSubs
            .map(normalizeSubscription)
            .filter((subscription): subscription is Subscription => subscription !== null);
        }
      }
      if (!sessionToken || isRecord(subsRes)) setSubscriptions(nextSubs);

      const syncTime = new Date().toISOString();
      setLastSyncedAt(syncTime);

      // Simpan ke cache offline
      await AsyncStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          books: nextBooks,
          events: nextEvents,
          subscriptions: nextSubs,
          lastSyncedAt: syncTime,
        }),
      );

      return { success: true };
    } catch (err) {
      const message = getErrorMessage(err, 'Gagal memuat katalog terbaru.');
      console.warn('[BookContext] Gagal sinkronisasi katalog:', message);
      setError(message);
      return { success: false, error: message };
    } finally {
      setLoading(false);
    }
  }, [books, events, subscriptions, sessionToken]);

  // 3. Sinkronkan khusus data langganan (misal setelah bayar Pro)
  const refreshSubscriptions = useCallback(async () => {
    if (!sessionToken) return { success: false };
    try {
      const res = await apiRequest('/api/subscriptions/my');
      const rawSubs: unknown[] =
        isRecord(res) && Array.isArray(res.subscriptions)
          ? res.subscriptions
          : isRecord(res) && Array.isArray(res.transactions)
            ? res.transactions
            : [];
      const normalized = rawSubs
        .map(normalizeSubscription)
        .filter((subscription): subscription is Subscription => subscription !== null);
      setSubscriptions(normalized);

      // Perbarui juga di cache
      const cached = await AsyncStorage.getItem(CACHE_KEY);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          parsed.subscriptions = normalized;
          await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(parsed));
        } catch (_) {}
      }

      return { success: true, subscriptions: normalized };
    } catch (err) {
      const message = getErrorMessage(err, 'Gagal memperbarui langganan.');
      console.warn('[BookContext] Gagal refresh langganan:', message);
      return { success: false, error: message };
    }
  }, [sessionToken]);

  // Panggil refresh saat mount atau saat sessionToken berubah
  useEffect(() => {
    refreshBooks();
  }, [sessionToken]);

  // 4. Manajemen Unduhan Buku Offline
  const isDownloaded = useCallback(
    (bookId: string) => {
      return downloadedBooks.some((b) => b.id === bookId);
    },
    [downloadedBooks],
  );

  const downloadBook = useCallback(
    async (book: Book, contentText = '') => {
      try {
        const itemToSave = {
          ...book,
          savedAt: new Date().toISOString(),
          cachedContent: contentText || book.sample_text || '',
        };

        const nextDownloads = [...downloadedBooks.filter((b) => b.id !== book.id), itemToSave];
        setDownloadedBooks(nextDownloads);
        await AsyncStorage.setItem(OFFLINE_MANIFEST_KEY, JSON.stringify(nextDownloads));

        // Simpan isi naskah teks secara terpisah
        if (contentText) {
          await AsyncStorage.setItem(`@book_content_${book.id}`, contentText);
        }

        return { success: true };
      } catch (err) {
        return { success: false, error: getErrorMessage(err, 'Gagal menyimpan unduhan.') };
      }
    },
    [downloadedBooks],
  );

  const deleteDownloadedBook = useCallback(
    async (bookId: string) => {
      try {
        const nextDownloads = downloadedBooks.filter((b) => b.id !== bookId);
        setDownloadedBooks(nextDownloads);
        await AsyncStorage.setItem(OFFLINE_MANIFEST_KEY, JSON.stringify(nextDownloads));
        await AsyncStorage.removeItem(`@book_content_${bookId}`);
        return { success: true };
      } catch (err) {
        return { success: false, error: getErrorMessage(err, 'Gagal menghapus unduhan.') };
      }
    },
    [downloadedBooks],
  );

  return (
    <BookContext.Provider
      value={{
        books,
        events,
        subscriptions,
        downloadedBooks,
        loading,
        error,
        lastSyncedAt,
        refreshBooks,
        refreshSubscriptions,
        isDownloaded,
        downloadBook,
        deleteDownloadedBook,
      }}
    >
      {children}
    </BookContext.Provider>
  );
};

export const useBooks = (): BookContextValue => {
  const context = useContext(BookContext);
  if (!context) throw new Error('useBooks must be used within a BookProvider.');
  return context;
};
