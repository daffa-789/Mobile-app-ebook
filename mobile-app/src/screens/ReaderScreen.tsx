import { useEffect, useRef, useState, type ElementRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
/* Reader PDF native: berkas dirender di dalam aplikasi (bukan Chrome Custom
 * Tab), sehingga tidak ada bilah alamat maupun tombol unduh bawaan browser. */
import {
  PdfView,
  usePdfDocument,
  type PdfError,
  type PdfHighlight,
  type PdfViewRef,
} from 'react-native-pdf-jsi';
/* Proteksi isi buku: FLAG_SECURE hanya selama layar pembaca terbuka, untuk
 * SEMUA format naskah (PDF sekarang, DOCX/TXT kelak). Hook resmi menyalakan
 * pencegahan saat komponen dipasang dan melepasnya otomatis saat unmount,
 * jadi AuthScreen, pemilih akun Google, dan layar QRIS tetap bisa difoto.
 * Kita hanya MEMBLOKIR, tidak memasang deteksi screenshot, sehingga tidak
 * perlu config plugin maupun izin galeri. */
import { usePreventScreenCapture } from 'expo-screen-capture';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useBooks } from '../context/BookContext';
import { apiRequest } from '../api/client.ts';
import { htmlToPlainText, paginateText, buildReaderFallback } from '../lib/catalog.ts';
import { HighlightedText } from '../components/HighlightedText';
import { BookSearchPanel } from '../components/BookSearchPanel';
import { getErrorMessage, getReaderErrorMessage } from '../lib/errors';
import type { Book } from '../types';

type ReaderScreenProps = {
  book: Book;
  onBack: () => void;
  initialSearchQuery?: string;
  initialPage?: number;
};

export const ReaderScreen = ({
  book,
  onBack,
  initialSearchQuery = '',
  initialPage = 1,
}: ReaderScreenProps) => {
  /* Dipanggil sebelum cabang `if (isPdf)`, sehingga buku DOCX/TXT yang kelak
   * ditambahkan otomatis terlindungi tanpa perubahan kode. Kunci unik mencegah
   * bentrok bila di kemudian hari ada guard lain di aplikasi. */
  usePreventScreenCapture('wahidiyah-reader');

  const { isDownloaded, downloadBook, deleteDownloadedBook } = useBooks();
  const pdfRef = useRef<PdfViewRef | null>(null);
  /* Halaman tujuan terakhir yang diminta pengguna. Disimpan di ref karena
   * PdfView memakai penomoran halaman 0-based dan `goToPage` diabaikan
   * sebelum dokumen selesai dimuat. */
  const pdfPendingPage = useRef(Math.max(1, Number(initialPage) || 1));

  /* Pembaca teks menggulir terus seperti PdfView. Nomor halaman tetap dipakai
   * untuk lompatan hasil pencarian, tetapi bukan lagi halaman yang "dibuka"
   * satu per satu: posisi tiap potongan diukur sekali lewat onLayout lalu
   * dipakai scrollTo saat pengguna memilih hasil pencarian. */
  const textScrollRef = useRef<ElementRef<typeof ScrollView> | null>(null);
  const textPageOffsets = useRef<number[]>([]);
  const pendingTextPage = useRef(Math.max(1, Number(initialPage) || 1));

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfStatus, setPdfStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [pdfError, setPdfError] = useState('');
  const [pdfReloadToken, setPdfReloadToken] = useState(0);
  const [pdfCurrentPage, setPdfCurrentPage] = useState(Math.max(1, Number(initialPage) || 1));
  const [pdfTotalPages, setPdfTotalPages] = useState(0);
  /* Sorotan kuning pada teks halaman PDF. Koordinat diambil langsung dari
   * `searchText` (PDFium), satuan titik PDF dari pojok kiri atas halaman. */
  const [pdfHighlights, setPdfHighlights] = useState<PdfHighlight[]>([]);
  const [pdfMatchCount, setPdfMatchCount] = useState(0);

  const [fontSize, setFontSize] = useState(16);
  const [currentPage, setCurrentPage] = useState(Math.max(1, Number(initialPage) || 1));
  const [pages, setPages] = useState<string[]>([]);
  const [isLoadingContent, setIsLoadingContent] = useState(true);
  const [contentError, setContentError] = useState<string | null>(null);
  const [fullContentText, setFullContentText] = useState('');

  const [searchVisible, setSearchVisible] = useState(false);
  const [activeSearchQuery, setActiveSearchQuery] = useState(initialSearchQuery || '');

  const isPdf =
    String(book?.file_type || '').toLowerCase() === 'pdf' ||
    String(book?.content_name || '')
      .toLowerCase()
      .endsWith('.pdf');
  const downloaded = isDownloaded(book.id);

  /* Dokumen PDF dibuka sekali lewat usePdfDocument agar teksnya bisa dicari
   * langsung di perangkat (PDFium). Dokumen tersebut sama dengan yang
   * digambar PdfView, sehingga kotak sorotan langsung cocok dengan halaman
   * yang tampil di layar. */
  const { document: pdfDocument } = usePdfDocument(
    isPdf && pdfUrl ? { uri: pdfUrl, cache: 'session' } : null,
  );

  useEffect(() => {
    if (!isPdf || !book?.id) {
      setPdfUrl(null);
      setPdfStatus('idle');
      setPdfError('');
      return undefined;
    }

    let isMounted = true;
    setPdfUrl(null);
    setPdfStatus('loading');
    setPdfError('');

    apiRequest(`/api/books/${encodeURIComponent(book.id)}/content-url`)
      .then((result) => {
        const target = typeof result?.url === 'string' ? result.url : '';
        if (!target.startsWith('https://')) {
          throw new Error('Tautan PDF tidak valid. Coba muat ulang buku.');
        }
        if (result?.mime && result.mime !== 'application/pdf') {
          throw new Error('Berkas buku ini bukan PDF.');
        }
        if (isMounted) {
          setPdfUrl(target);
          setPdfStatus('ready');
        }
      })
      .catch((error) => {
        if (!isMounted) return;
        setPdfError(
          getReaderErrorMessage(error, 'Gagal menyiapkan PDF. Periksa koneksi lalu coba lagi.'),
        );
        setPdfStatus('error');
      });

    return () => {
      isMounted = false;
    };
  }, [book?.id, isPdf, pdfReloadToken]);

  /* Sorotan kuning di dalam halaman PDF: kata atau kalimat dicari pada teks
   * asli dokumen (bukan pada cuplikan indeks server), lalu kotak sorot dikirim
   * ke PdfView. Semua kemunculan di seluruh dokumen ditandai, seperti pencarian
   * pada pembaca PDF desktop. */
  useEffect(() => {
    const term = String(activeSearchQuery || '').trim();
    if (!isPdf || !pdfDocument || !term) {
      setPdfHighlights([]);
      setPdfMatchCount(0);
      return undefined;
    }

    let cancelled = false;
    pdfDocument
      .searchText(term, 0, Math.max(0, pdfDocument.pageCount - 1))
      .then((results) => {
        if (cancelled) return;
        setPdfHighlights(results.map((item) => ({ page: item.page, rect: item.rect })));
        setPdfMatchCount(results.length);
      })
      .catch(() => {
        if (cancelled) return;
        setPdfHighlights([]);
        setPdfMatchCount(0);
      });

    return () => {
      cancelled = true;
    };
  }, [activeSearchQuery, isPdf, pdfDocument]);

  // Ambil konten naskah dari cache lokal atau server /api/books/:id/html
  useEffect(() => {
    let isMounted = true;

    const loadBookContent = async () => {
      if (isPdf) {
        setFullContentText('');
        setPages([]);
        setIsLoadingContent(false);
        return;
      }

      setIsLoadingContent(true);
      setContentError(null);

      // Cek apakah ada konten offline yang tersimpan di storage
      try {
        const offlineText = await AsyncStorage.getItem(`@book_content_${book.id}`);
        if (offlineText && isMounted) {
          setFullContentText(offlineText);
          const paginated = paginateText(offlineText);
          setPages(paginated);
          setIsLoadingContent(false);
          return;
        }
      } catch (_) {}

      // Ambil naskah dari server Express: /api/books/:id/html
      try {
        const res = await apiRequest(`/api/books/${book.id}/html`);
        if (res?.html && isMounted) {
          const plain = htmlToPlainText(res.html);
          setFullContentText(plain);
          const paginated = paginateText(plain);
          setPages(paginated.length > 0 ? paginated : [plain]);
        } else if (isMounted) {
          const fallback = book.sample_text || buildReaderFallback(book);
          setFullContentText(fallback);
          setPages(paginateText(fallback));
        }
      } catch (err) {
        console.warn(
          '[ReaderScreen] Gagal memuat naskah HTML:',
          getErrorMessage(err, 'Kesalahan tidak diketahui'),
        );
        if (isMounted) {
          const fallback = book.sample_text || buildReaderFallback(book);
          setFullContentText(fallback);
          setPages(paginateText(fallback));
          setContentError(
            getReaderErrorMessage(
              err,
              'Tak dapat menghubungi server. Periksa koneksi lalu coba lagi.',
            ),
          );
        }
      } finally {
        if (isMounted) setIsLoadingContent(false);
      }
    };

    loadBookContent();

    return () => {
      isMounted = false;
    };
  }, [book, isPdf]);

  const totalPages = pages.length > 0 ? pages.length : 1;
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  /* Gulir ke potongan naskah yang dituju. Nomor tujuan sengaja tidak dijepit
   * ke totalPages: saat naskah belum selesai dimuat, jumlah potongan masih 1.
   * Setelah onLayout selesai, effect di bawah mengulang scroll ke nomor yang
   * tersimpan di pendingTextPage. */
  const scrollToTextPage = (target: number, animated = true) => {
    const page = Math.max(1, Number(target) || 1);
    pendingTextPage.current = page;
    setCurrentPage(page);
    const y = textPageOffsets.current[page - 1];
    if (typeof y === 'number' && textScrollRef.current) {
      textScrollRef.current.scrollTo({ y: Math.max(0, y - 8), animated });
    }
  };

  useEffect(() => {
    if (isPdf || isLoadingContent || pages.length === 0) return undefined;
    textPageOffsets.current.length = pages.length;
    const timer = setTimeout(() => {
      const page = Math.max(1, pendingTextPage.current);
      const y = textPageOffsets.current[page - 1];
      if (typeof y === 'number') {
        textScrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: false });
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [isPdf, isLoadingContent, pages.length, fontSize]);

  const handleTextScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y + 48;
    let page = 1;
    for (let i = 0; i < textPageOffsets.current.length; i += 1) {
      const offset = textPageOffsets.current[i];
      if (typeof offset === 'number' && offset <= y) page = i + 1;
    }
    setCurrentPage(page);
  };

  const openSearchPanel = () => {
    setSearchVisible(true);
  };

  const handleJumpToPage = (pageNum: number, queryText: string) => {
    const target = Math.max(1, Number(pageNum) || 1);
    if (typeof queryText === 'string') {
      setActiveSearchQuery(queryText);
    }
    if (isPdf) {
      /* PdfView memakai halaman 0-based, sedangkan nomor halaman pada
       * antarmuka dan hasil pencarian server tetap 1-based. */
      pdfPendingPage.current = target;
      setPdfCurrentPage(target);
      pdfRef.current?.goToPage(target - 1, { animated: true });
    } else {
      /* Sama seperti cabang PDF: nomor tujuan disimpan apa adanya, lalu
       * halaman tersebut digulir ke tampilan setelah potongan naskah selesai
       * diukur. Kata kunci aktif tetap menyorot temuan di potongan tujuan. */
      scrollToTextPage(target);
    }
  };

  const increaseFont = () => setFontSize((f) => Math.min(f + 2, 26));
  const decreaseFont = () => setFontSize((f) => Math.max(f - 2, 12));

  const handleToggleDownload = async () => {
    if (downloaded) {
      Alert.alert(
        'Hapus Unduhan',
        `Hapus naskah "${book.title}" dari penyimpanan offline perangkat?`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Hapus',
            style: 'destructive',
            onPress: async () => {
              await deleteDownloadedBook(book.id);
            },
          },
        ],
      );
    } else {
      const res = await downloadBook(book, fullContentText);
      if (res.success) {
        Alert.alert(
          'Tersimpan Offline',
          `Naskah "${book.title}" berhasil disimpan di perangkat dan siap dibaca tanpa koneksi internet.`,
        );
      } else {
        Alert.alert('Gagal Mengunduh', res.error || 'Tidak dapat menyimpan naskah offline.');
      }
    }
  };

  if (isPdf) {
    const handlePdfError = (error: PdfError) => {
      const message = error?.message || 'Berkas PDF tidak dapat ditampilkan.';
      setPdfError(message);
      setPdfStatus('error');
    };

    /* react-native-pdf-jsi mengunduh berkas lewat cache native memakai
     * certificate CA sistem, sehingga URL Supabase yang bersertifikat resmi
     * langsung dapat dipakai tanpa opsi trust khusus. */
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.pdfTopBar}>
          <TouchableOpacity onPress={onBack} style={styles.backButton} activeOpacity={0.7}>
            <Feather name="arrow-left" size={18} color="#1D1B17" />
            <Text style={styles.backButtonText}>Kembali</Text>
          </TouchableOpacity>

          <View style={styles.pdfRightBar}>
            {pdfTotalPages > 0 && (
              <Text style={styles.pdfPageIndicator}>
                Hal {pdfCurrentPage}/{pdfTotalPages}
              </Text>
            )}
            <TouchableOpacity
              onPress={() => openSearchPanel()}
              style={styles.pdfActionBtn}
              activeOpacity={0.7}
            >
              <Feather name="search" size={15} color="#14523A" />
              <Text style={styles.pdfActionBtnText}>Cari</Text>
            </TouchableOpacity>
          </View>
        </View>

        {activeSearchQuery ? (
          <View style={styles.activeSearchStrip}>
            <Text style={styles.activeSearchText} numberOfLines={1}>
              Sorotan: “{activeSearchQuery}”
              {pdfMatchCount > 0 ? ` · ${pdfMatchCount} bidang di halaman PDF` : ''}
            </Text>
            <View style={styles.activeSearchActions}>
              <TouchableOpacity
                onPress={() => setActiveSearchQuery('')}
                style={styles.stripCloseBtn}
                activeOpacity={0.8}
              >
                <Text style={styles.stripCloseBtnText}>Tutup teks</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {pdfStatus === 'loading' ? (
          <View style={styles.pdfCenter}>
            <ActivityIndicator size="large" color="#14523A" />
            <Text style={styles.loadingText}>Menyiapkan PDF...</Text>
          </View>
        ) : pdfStatus === 'error' ? (
          <View style={styles.pdfCenter}>
            <Feather name="alert-circle" size={28} color="#854D0E" />
            <Text style={styles.pdfErrorText}>{pdfError}</Text>
            <TouchableOpacity
              style={styles.pdfRetryButton}
              onPress={() => setPdfReloadToken((token) => token + 1)}
              activeOpacity={0.8}
            >
              <Text style={styles.pdfRetryButtonText}>Coba Lagi</Text>
            </TouchableOpacity>
          </View>
        ) : pdfUrl ? (
          <PdfView
            ref={pdfRef}
            source={{ uri: pdfUrl, cache: 'session' }}
            initialPage={Math.max(0, pdfPendingPage.current - 1)}
            initialScale={1}
            minScale={1}
            maxScale={5}
            style={styles.pdfCanvas}
            horizontal={false}
            enablePaging={false}
            fitPolicy="width"
            spacing={10}
            enableDoubleTapZoom
            highlights={pdfHighlights}
            onLoad={({ pageCount }) => {
              const count = Number(pageCount) || 0;
              if (count > 0) setPdfTotalPages(count);
              const pending = Math.max(1, Number(pdfPendingPage.current) || 1);
              if (pending > 1) {
                setTimeout(() => pdfRef.current?.goToPage(pending - 1), 80);
              }
            }}
            onPageChange={({ page, pageCount }) => {
              if (typeof page === 'number') setPdfCurrentPage(page + 1);
              if (pageCount) setPdfTotalPages(pageCount);
            }}
            onError={handlePdfError}
            renderActivityIndicator={() => (
              <View style={styles.pdfCenter}>
                <ActivityIndicator size="large" color="#14523A" />
                <Text style={styles.loadingText}>Memuat halaman buku...</Text>
              </View>
            )}
          />
        ) : null}

        <BookSearchPanel
          visible={searchVisible}
          bookId={book.id}
          isPdf
          query={activeSearchQuery}
          onChangeQuery={setActiveSearchQuery}
          onApplyQuery={(q) => setActiveSearchQuery(q)}
          onJumpToPage={handleJumpToPage}
          onClose={() => setSearchVisible(false)}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar Reader */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack} style={styles.backButton} activeOpacity={0.7}>
          <Feather name="arrow-left" size={18} color="#1D1B17" />
          <Text style={styles.backButtonText}>Kembali</Text>
        </TouchableOpacity>

        <View style={styles.titleContainer}>
          <Text style={styles.bookTitle} numberOfLines={1}>
            {book.title}
          </Text>
          <Text style={styles.bookAuthor} numberOfLines={1}>
            {book.author}
          </Text>
        </View>

        <View style={styles.rightActions}>
          <Text style={styles.textPagePill}>
            Hal {safeCurrentPage}/{totalPages}
          </Text>
          <TouchableOpacity
            onPress={() => openSearchPanel()}
            style={styles.searchIconBtn}
            activeOpacity={0.7}
            accessibilityLabel="Cari kata di dalam buku"
          >
            <Feather name="search" size={16} color="#14523A" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleToggleDownload}
            style={[styles.downloadBtn, downloaded && styles.downloadBtnActive]}
            activeOpacity={0.7}
          >
            <Feather
              name={downloaded ? 'check-circle' : 'download'}
              size={16}
              color={downloaded ? '#14523A' : '#5A544C'}
            />
          </TouchableOpacity>

          <View style={styles.fontControls}>
            <TouchableOpacity onPress={decreaseFont} style={styles.fontBtn} activeOpacity={0.7}>
              <Text style={styles.fontBtnText}>A-</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={increaseFont} style={styles.fontBtn} activeOpacity={0.7}>
              <Text style={styles.fontBtnText}>A+</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {activeSearchQuery ? (
        <View style={styles.activeSearchStrip}>
          <Text style={styles.activeSearchText} numberOfLines={1}>
            Sorotan kuning: “{activeSearchQuery}”
          </Text>
          <View style={styles.activeSearchActions}>
            <TouchableOpacity onPress={() => openSearchPanel()} style={styles.stripActionBtn}>
              <Text style={styles.stripActionBtnText}>Daftar Hasil</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setActiveSearchQuery('')} style={styles.stripClearBtn}>
              <Feather name="x" size={14} color="#854D0E" />
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* Reader Body Content — gulir terus, tanpa tombol halaman */}
      <ScrollView
        ref={textScrollRef}
        style={styles.contentScroll}
        contentContainerStyle={styles.contentInner}
        showsVerticalScrollIndicator={false}
        onScroll={handleTextScroll}
        scrollEventThrottle={100}
      >
        <View style={styles.pageCard}>
          <View style={styles.ornamentLine} />

          {/* Notifikasi Status Galat Koneksi */}
          {contentError ? (
            <View style={styles.errorNotice}>
              <Feather name="wifi-off" size={14} color="#854D0E" />
              <Text style={styles.errorNoticeText}>{contentError}</Text>
            </View>
          ) : null}

          <View style={styles.pageHeaderRow}>
            <Text style={styles.chapterHeader}>Bagian 1</Text>
            {downloaded && (
              <View style={styles.offlineBadge}>
                <Feather name="check" size={11} color="#14523A" />
                <Text style={styles.offlineBadgeText}>Offline</Text>
              </View>
            )}
          </View>

          {isLoadingContent ? (
            <View style={styles.loadingWrapper}>
              <ActivityIndicator size="large" color="#14523A" />
              <Text style={styles.loadingText}>Menyiapkan lembaran naskah...</Text>
            </View>
          ) : pages.length > 0 ? (
            pages.map((pageText, index) => (
              <View
                key={index}
                collapsable={false}
                onLayout={(event) => {
                  textPageOffsets.current[index] = event.nativeEvent.layout.y;
                }}
              >
                <HighlightedText
                  text={pageText}
                  query={activeSearchQuery}
                  style={[styles.bodyText, { fontSize, lineHeight: fontSize * 1.85 }]}
                />
              </View>
            ))
          ) : (
            <HighlightedText
              text={fullContentText || 'Naskah belum tersedia.'}
              query={activeSearchQuery}
              style={[styles.bodyText, { fontSize, lineHeight: fontSize * 1.85 }]}
            />
          )}

          <View style={styles.watermark}>
            <Text style={styles.watermarkText}>Perpustakaan Digital Sholawat Wahidiyah</Text>
          </View>
        </View>
      </ScrollView>

      <BookSearchPanel
        visible={searchVisible}
        bookId={book.id}
        isPdf={false}
        localPages={pages}
        query={activeSearchQuery}
        onChangeQuery={setActiveSearchQuery}
        onApplyQuery={(q) => setActiveSearchQuery(q)}
        onJumpToPage={handleJumpToPage}
        onClose={() => setSearchVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FBF8F3',
  },
  pdfTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    /* Ruang ekstra di atas supaya tombol Kembali tidak menempel pada status
     * bar / poni HP; bilah bawah tetap 12 agar jarak ke kanvas tidak berubah. */
    paddingTop: 24,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E4D9C6',
    backgroundColor: '#FFFDF9',
  },
  pdfRightBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pdfPageIndicator: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5A544C',
    backgroundColor: '#F5EFE6',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  textPagePill: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5A544C',
    backgroundColor: '#F5EFE6',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  pdfActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCEDE4',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  pdfActionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#14523A',
  },
  activeSearchStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF9C3',
    borderBottomWidth: 1,
    borderBottomColor: '#FDE047',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
  },
  activeSearchText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#854D0E',
  },
  activeSearchActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stripActionBtn: {
    backgroundColor: '#FDE047',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  stripActionBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1D1B17',
  },
  stripClearBtn: {
    padding: 4,
  },
  stripCloseBtn: {
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#E4D9C6',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  stripCloseBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#854D0E',
  },
  searchIconBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#DCEDE4',
  },
  /* Kanvas PDF memenuhi sisa layar: halaman digulir vertikal, cubit untuk
   * memperbesar/memperkecil lewat minScale/maxScale pada komponen native. */
  pdfCanvas: {
    flex: 1,
    width: '100%',
    backgroundColor: '#EDE7DC',
  },
  pdfCenter: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 14,
  },
  pdfErrorText: {
    color: '#854D0E',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  pdfRetryButton: {
    minWidth: 148,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: '#14523A',
  },
  pdfRetryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    /* Sama seperti pdfTopBar: tombol Kembali turun sedikit dari tepi atas HP. */
    paddingTop: 24,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E4D9C6',
    backgroundColor: '#FFFDF9',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  backButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1D1B17',
  },
  titleContainer: {
    flex: 1,
    marginHorizontal: 10,
    alignItems: 'center',
  },
  bookTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1D1B17',
  },
  bookAuthor: {
    fontSize: 11,
    color: '#7C756C',
    marginTop: 1,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  downloadBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F5EFE6',
  },
  downloadBtnActive: {
    backgroundColor: '#DCEDE4',
  },
  fontControls: {
    flexDirection: 'row',
    backgroundColor: '#F5EFE6',
    borderRadius: 8,
    padding: 2,
  },
  fontBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  fontBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D1B17',
  },
  contentScroll: {
    flex: 1,
  },
  contentInner: {
    padding: 16,
    paddingBottom: 40,
    alignItems: 'center',
  },
  pageCard: {
    width: '100%',
    maxWidth: 500,
    backgroundColor: '#FFFDF9',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E4D9C6',
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  ornamentLine: {
    height: 3,
    width: 48,
    backgroundColor: '#14523A',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  errorNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF9C3',
    borderColor: '#FDE047',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  errorNoticeText: {
    fontSize: 11,
    color: '#854D0E',
    flex: 1,
  },
  pageHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  chapterHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: '#7C756C',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCEDE4',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  offlineBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#14523A',
  },
  loadingWrapper: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    color: '#7C756C',
  },
  bodyText: {
    color: '#1D1B17',
    letterSpacing: 0.2,
  },
  watermark: {
    marginTop: 32,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F0E8DA',
    alignItems: 'center',
  },
  watermarkText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#A8A199',
    letterSpacing: 0.5,
  },
});
