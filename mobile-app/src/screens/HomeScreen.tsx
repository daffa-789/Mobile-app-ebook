import { useState } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  useWindowDimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../theme';
import { useBooks } from '../context/BookContext';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api/client.ts';
import { HighlightedText } from '../components/HighlightedText';
import { getErrorMessage } from '../lib/errors';
import type { Book } from '../types';

const CARD_GAP = 16;

export type ReaderOptions = {
  initialPage?: number;
  initialSearchQuery?: string;
};

type ContentSearchOccurrence = {
  snippet?: string;
};

type ContentSearchMatch = {
  pageNumber?: number;
  occurrences?: ContentSearchOccurrence[];
};

type ContentSearchItem = {
  bookId: string;
  title: string;
  isLocked: boolean;
  totalMatches: number;
  matches?: ContentSearchMatch[];
};

type ContentSearchResult = {
  totalBooksMatched: number;
  query: string;
  results: ContentSearchItem[];
};

type HomeScreenProps = {
  onOpenBook?: (book: Book, options?: Partial<ReaderOptions>) => void;
  onOpenPro?: () => void;
  onRequireAuth?: (action?: () => void) => void;
};

export const HomeScreen = ({ onOpenBook, onOpenPro, onRequireAuth }: HomeScreenProps) => {
  const { books, error: catalogError, loading: catalogLoading, refreshBooks } = useBooks();
  const { isPro, user } = useAuth();

  const [searchInput, setSearchInput] = useState('');
  const [contentResults, setContentResults] = useState<ContentSearchResult | null>(null);
  const [isSearchingContent, setIsSearchingContent] = useState(false);
  const [searchError, setSearchError] = useState('');

  const { width: windowWidth } = useWindowDimensions();
  // Kunci lebar maksimal pada 440px (rasio mobile phone) dan hitung 2 kolom presisi
  const effectiveWidth = Math.min(windowWidth, 424);
  const cardWidth = Math.floor((effectiveWidth - 32 - CARD_GAP) / 2);

  const handleSearchContent = async () => {
    const q = searchInput.trim();
    if (!q) {
      setContentResults(null);
      setSearchError('');
      return;
    }
    if (!user) {
      onRequireAuth?.(() => handleSearchContent());
      return;
    }
    setIsSearchingContent(true);
    setSearchError('');
    try {
      const res = await apiRequest(`/api/books/search?q=${encodeURIComponent(q)}`);
      setContentResults(res);
    } catch (err) {
      setSearchError(getErrorMessage(err, 'Gagal mencari kata di isi buku.'));
    } finally {
      setIsSearchingContent(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* Katalog gagal disegarkan: daftar di bawah bisa jadi data lama.
          Sebelumnya galat ini disembunyikan, jadi pengguna mengira buku yang
          tak terbuka itu karena buku rusak, bukan karena server tak terjangkau. */}
      {catalogError ? (
        <View style={styles.catalogWarning}>
          <Feather name="wifi-off" size={14} color="#854D0E" />
          <Text style={styles.catalogWarningText}>
            Katalog tak dapat diperbarui — daftar buku di bawah mungkin data lama.
          </Text>
          <TouchableOpacity
            onPress={() => {
              void refreshBooks();
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.catalogWarningAction}>Coba Lagi</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Bilah pencarian isi buku Wahidiyah (kata/kalimat + sorotan kuning) */}
      <View style={styles.searchBox}>
        <View style={styles.searchInputRow}>
          <Feather name="search" size={16} color="#7C756C" />
          <TextInput
            style={styles.searchInput}
            value={searchInput}
            onChangeText={(txt) => {
              setSearchInput(txt);
              if (!txt.trim()) {
                setContentResults(null);
                setSearchError('');
              }
            }}
            placeholder="Cari kata di isi buku..."
            placeholderTextColor="#9A938A"
            returnKeyType="search"
            onSubmitEditing={handleSearchContent}
          />
          {searchInput.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setSearchInput('');
                setContentResults(null);
                setSearchError('');
              }}
            >
              <Feather name="x-circle" size={16} color="#9A938A" />
            </TouchableOpacity>
          )}
        </View>
        {searchInput.trim().length > 0 && (
          <TouchableOpacity
            style={styles.searchContentBtn}
            onPress={handleSearchContent}
            activeOpacity={0.8}
          >
            <Text style={styles.searchContentBtnText}>Cari Isi</Text>
          </TouchableOpacity>
        )}
      </View>

      {isSearchingContent ? (
        <View style={styles.searchStatusCard}>
          <ActivityIndicator size="small" color="#14523A" />
          <Text style={styles.searchStatusText}>Mencari kata di seluruh buku...</Text>
        </View>
      ) : searchError ? (
        <View style={styles.searchStatusCard}>
          <Feather name="alert-circle" size={14} color="#854D0E" />
          <Text style={styles.searchStatusText}>{searchError}</Text>
        </View>
      ) : contentResults ? (
        <View style={styles.contentSearchSection}>
          <Text style={styles.contentSearchHeading}>
            {contentResults.totalBooksMatched > 0
              ? `Ditemukan di ${contentResults.totalBooksMatched} buku untuk “${contentResults.query}”`
              : `Tidak ada kecocokan isi untuk “${contentResults.query}”`}
          </Text>
          {(contentResults.results || []).map((item) => {
            const targetBook = books.find((b) => b.id === item.bookId) || {
              id: item.bookId,
              title: item.title,
              author: '',
              category: '',
              description: '',
              pages_count: 0,
              is_locked: item.isLocked,
              cover_url: null,
              file_type: 'pdf',
              content_name: '',
              sample_text: '',
            };
            const firstPage = item.matches?.[0]?.pageNumber || 1;
            const firstSnippet = item.matches?.[0]?.occurrences?.[0]?.snippet || '';
            return (
              <TouchableOpacity
                key={item.bookId}
                style={styles.contentMatchCard}
                activeOpacity={0.85}
                onPress={() =>
                  onOpenBook?.(targetBook, {
                    initialPage: firstPage,
                    initialSearchQuery: contentResults.query,
                  })
                }
              >
                <View style={styles.contentMatchHead}>
                  <Text style={styles.contentMatchTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.contentMatchBadge}>
                    {item.totalMatches} cocok · Hal {firstPage}
                  </Text>
                </View>
                {firstSnippet ? (
                  <HighlightedText
                    text={firstSnippet}
                    query={contentResults.query}
                    style={styles.contentMatchSnippet}
                    numberOfLines={3}
                  />
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      {catalogLoading && books.length === 0 ? (
        <View style={styles.catalogLoading}>
          <ActivityIndicator size="small" color="#14523A" />
          <Text style={styles.catalogLoadingText}>Memuat katalog buku...</Text>
        </View>
      ) : null}

      {/* 2-Column Grid Buku (1:1 dengan Web Mobile) */}
      <View style={styles.bookGrid}>
        {books.map((book) => {
          const isLocked = book.is_locked && !isPro;

          return (
            <TouchableOpacity
              key={book.id}
              style={[styles.bookCard, { width: cardWidth }]}
              activeOpacity={0.88}
              onPress={() => {
                /* Tamu: semua kitab mengarah ke sheet login (soft gate).
                 * Pengguna login & bukan Pro: kitab terkunci → tawaran Pro. */
                if (!user) {
                  onOpenBook?.(book);
                  return;
                }
                if (isLocked) {
                  onOpenPro?.();
                } else {
                  onOpenBook?.(book);
                }
              }}
            >
              {/* Wadah Sampul Buku Realistis dengan Rasio 1:1.42 */}
              <View style={styles.coverContainer}>
                {/* Efek Garis Tulang Belakang Buku (Spine Effect) */}
                <View style={styles.spineShadow} />

                {book.cover_local ? (
                  <Image source={book.cover_local} style={styles.coverImage} resizeMode="cover" />
                ) : book.cover_url ? (
                  <Image
                    source={{ uri: book.cover_url }}
                    style={styles.coverImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.coverPlaceholder}>
                    <Feather name="book-open" size={32} color={theme.colors.goldLight} />
                    <Text style={styles.placeholderTitle} numberOfLines={2}>
                      {book.title}
                    </Text>
                  </View>
                )}

                {/* Badge PRO jika Terkunci */}
                {isLocked && (
                  <View style={styles.proBadge}>
                    <Feather name="lock" size={10} color={theme.colors.goldLight} />
                    <Text style={styles.proBadgeText}>PRO</Text>
                  </View>
                )}
              </View>

              {/* Teks Judul Buku di Bawah Sampul */}
              <View style={styles.bookMeta}>
                <Text style={styles.bookTitle} numberOfLines={2}>
                  {book.title}
                </Text>
                {/* Tamu tetap punya "isi" sebelum gerbang login: sinopsis publik. */}
                {!user && book.description ? (
                  <Text style={styles.bookGuestDesc} numberOfLines={2}>
                    {book.description}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FBF8F3', // 1:1 Canvas Cream Hangat
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 96,
  },
  // Grid Buku
  bookGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: CARD_GAP,
  },
  bookCard: {
    marginBottom: 10,
  },
  coverContainer: {
    width: '100%',
    aspectRatio: 1 / 1.42,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#F0E8DA',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 3,
    position: 'relative',
  },
  spineShadow: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 10,
    zIndex: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#0E3D2C',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  placeholderTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#FBF8F3',
    textAlign: 'center',
    marginTop: 8,
  },
  proBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(20, 18, 16, 0.92)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(184, 134, 11, 0.4)',
  },
  proBadgeText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#E5C877',
    letterSpacing: 0.5,
  },
  bookMeta: {
    marginTop: 8,
  },
  bookTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1D1B17',
    lineHeight: 18,
  },
  bookGuestDesc: {
    fontSize: 10,
    color: '#7C756C',
    lineHeight: 14,
    marginTop: 4,
  },
  catalogWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF7E6',
    borderWidth: 1,
    borderColor: '#FDE047',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  catalogWarningText: {
    flex: 1,
    fontSize: 12,
    color: '#854D0E',
  },
  catalogWarningAction: {
    fontSize: 12,
    fontWeight: '800',
    color: '#14523A',
  },
  catalogLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  catalogLoadingText: {
    fontSize: 12,
    color: '#5A544C',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  searchInputRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#E4D9C6',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#1D1B17',
    padding: 0,
  },
  searchContentBtn: {
    backgroundColor: '#14523A',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  searchContentBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  searchStatusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#E4D9C6',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  searchStatusText: {
    fontSize: 12,
    color: '#5A544C',
  },
  contentSearchSection: {
    marginBottom: 16,
    gap: 8,
  },
  contentSearchHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#14523A',
  },
  contentMatchCard: {
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#E4D9C6',
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  contentMatchHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  contentMatchTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: '#1D1B17',
  },
  contentMatchBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#14523A',
    backgroundColor: '#DCEDE4',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  contentMatchSnippet: {
    fontSize: 12,
    lineHeight: 18,
    color: '#5A544C',
  },
});
