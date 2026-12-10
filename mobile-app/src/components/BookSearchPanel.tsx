import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { apiRequest } from '../api/client.ts';
import { HighlightedText } from './HighlightedText';
import { getErrorMessage } from '../lib/errors';
import type { searchPages } from '../../../shared/textSearch.ts';

type SearchResult = ReturnType<typeof searchPages> & {
  bookId?: string;
  indexed?: boolean;
};

type PagePreview = {
  pageNumber: number;
  text: string;
};

type BookSearchPanelProps = {
  visible: boolean;
  bookId: string;
  isPdf: boolean;
  localPages?: string[];
  query: string;
  onChangeQuery?: (query: string) => void;
  onApplyQuery?: (query: string, result: SearchResult | null) => void;
  onJumpToPage?: (pageNumber: number, query: string) => void;
  onClose?: () => void;
};

/**
 * Panel Cari Kata (ringkas) di ReaderScreen.
 *
 * Indeks Materi dihapus 11 Des 2026: daftar istilah hanya memberi nomor
 * halaman, sementara pencarian kata sudah memberi cuplikan bersorot kuning.
 * Backend indexing (book_pages/book_index) tetap dipakai pencarian & pratinjau.
 */
export const BookSearchPanel = ({
  visible,
  bookId,
  isPdf,
  localPages = [],
  query,
  onChangeQuery,
  onApplyQuery,
  onJumpToPage,
  onClose,
}: BookSearchPanelProps) => {
  const [inputText, setInputText] = useState(query || '');
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<SearchResult | null>(null);
  const [matchIdx, setMatchIdx] = useState(0);
  const [preview, setPreview] = useState<PagePreview | null>(null);

  useEffect(() => {
    if (visible) {
      setInputText(query || '');
    }
  }, [visible, query]);

  useEffect(() => {
    setResult(null);
    setPreview(null);
    setErrorMsg('');
  }, [bookId]);

  const runSearch = async (rawTerm: string) => {
    const q = String(rawTerm ?? inputText).trim();
    onChangeQuery?.(q);
    if (!q) {
      setResult(null);
      setPreview(null);
      setErrorMsg('');
      return;
    }

    setSearching(true);
    setErrorMsg('');
    setPreview(null);
    try {
      let data: SearchResult;
      if (!isPdf && Array.isArray(localPages) && localPages.length > 0) {
        const { searchPages: searchLocalPages } = await import('../../../shared/textSearch.ts');
        data = {
          bookId,
          indexed: true,
          ...searchLocalPages(
            localPages.map((text, idx) => ({ pageNumber: idx + 1, text })),
            q,
            { includePageText: true },
          ),
        };
      } else {
        data = await apiRequest(
          `/api/books/${encodeURIComponent(bookId)}/search?q=${encodeURIComponent(q)}`,
        );
      }
      setResult(data);
      setMatchIdx(0);
      onApplyQuery?.(q, data);
      if (data?.matches?.length > 0) onJumpToPage?.(data.matches[0].pageNumber, q);
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Gagal mencari teks dalam buku.'));
    } finally {
      setSearching(false);
    }
  };

  const matches = result?.matches || [];
  const activeQuery = result?.query || inputText;

  const stepMatch = (delta: number) => {
    if (!matches.length) return;
    const next = (matchIdx + delta + matches.length) % matches.length;
    setMatchIdx(next);
    if (matches[next]) onJumpToPage?.(matches[next].pageNumber, activeQuery);
  };

  const openPreview = async (item: SearchResult['matches'][number]) => {
    if (item.pageText) {
      setPreview({ pageNumber: item.pageNumber, text: item.pageText });
      return;
    }
    try {
      const res = await apiRequest(
        `/api/books/${encodeURIComponent(bookId)}/pages/${item.pageNumber}`,
      );
      setPreview({ pageNumber: res.pageNumber, text: res.text });
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Gagal memuat teks halaman.'));
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.header}>
            <TouchableOpacity
              onPress={onClose}
              style={s.iconBtn}
              accessibilityLabel="Tutup pencarian"
            >
              <Feather name="x" size={18} color="#1D1B17" />
            </TouchableOpacity>
          </View>

          <View style={s.flex1}>
            <View style={s.rowGap}>
              <View style={s.inputBox}>
                <Feather name="search" size={15} color="#7C756C" />
                <TextInput
                  style={s.input}
                  value={inputText}
                  onChangeText={setInputText}
                  placeholder="Ketik kata atau kalimat..."
                  placeholderTextColor="#9A938A"
                  returnKeyType="search"
                  onSubmitEditing={() => runSearch(inputText)}
                />
                {inputText.length > 0 && (
                  <TouchableOpacity
                    onPress={() => {
                      setInputText('');
                      setResult(null);
                      setPreview(null);
                      onChangeQuery?.('');
                      onApplyQuery?.('', null);
                    }}
                  >
                    <Feather name="x-circle" size={15} color="#9A938A" />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity style={s.primaryBtn} onPress={() => runSearch(inputText)}>
                <Text style={s.primaryBtnTxt}>Cari</Text>
              </TouchableOpacity>
            </View>

            {searching ? (
              <View style={s.center}>
                <ActivityIndicator size="large" color="#14523A" />
                <Text style={s.muted}>Mencari pada indeks buku...</Text>
              </View>
            ) : errorMsg ? (
              <View style={s.notice}>
                <Text style={s.noticeTxt}>{errorMsg}</Text>
              </View>
            ) : result && result.indexed === false ? (
              <View style={s.notice}>
                <Text style={s.noticeTxt}>
                  Buku ini belum memiliki teks yang dapat dicari. Jika PDF hasil pindai, admin perlu
                  menambahkan teks indeks.
                </Text>
              </View>
            ) : preview ? (
              <View style={s.cardWrap}>
                <View style={s.previewTop}>
                  <TouchableOpacity onPress={() => setPreview(null)} style={s.rowGap}>
                    <Feather name="arrow-left" size={14} color="#14523A" />
                    <Text style={s.linkTxt}>Daftar Hasil</Text>
                  </TouchableOpacity>
                  <Text style={s.boldTitle}>Sorotan Hal. {preview.pageNumber}</Text>
                  <TouchableOpacity
                    style={s.smallGreenBtn}
                    onPress={() => {
                      onJumpToPage?.(preview.pageNumber, activeQuery);
                      onClose?.();
                    }}
                  >
                    <Text style={s.smallGreenTxt}>Buka Hal.</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView style={s.flex1}>
                  <HighlightedText
                    text={preview.text}
                    query={activeQuery}
                    style={s.previewBody}
                    highlightStyle={undefined}
                    numberOfLines={undefined}
                  />
                </ScrollView>
              </View>
            ) : result ? (
              <View style={s.flex1}>
                <View style={s.summaryBar}>
                  <Text style={s.linkTxt}>
                    {result.totalMatches > 0
                      ? `${result.totalMatches} cocok di ${result.totalMatchedPages} halaman`
                      : `“${result.query}” tidak ditemukan`}
                  </Text>
                  {matches.length > 0 && (
                    <View style={s.rowGap}>
                      <TouchableOpacity style={s.iconBtn} onPress={() => stepMatch(-1)}>
                        <Feather name="chevron-up" size={15} color="#1D1B17" />
                      </TouchableOpacity>
                      <Text style={s.counter}>
                        {matchIdx + 1}/{matches.length}
                      </Text>
                      <TouchableOpacity style={s.iconBtn} onPress={() => stepMatch(1)}>
                        <Feather name="chevron-down" size={15} color="#1D1B17" />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
                <ScrollView style={s.flex1} showsVerticalScrollIndicator={false}>
                  {matches.map((item, idx) => (
                    <View
                      key={`pg-${item.pageNumber}`}
                      style={[s.card, idx === matchIdx && s.cardActive]}
                    >
                      <View style={s.previewTop}>
                        <View style={s.badge}>
                          <Text style={s.badgeTxt}>Halaman {item.pageNumber}</Text>
                        </View>
                        <Text style={s.metaTxt}>{item.matchCount} cocok</Text>
                      </View>
                      {item.occurrences?.slice(0, 2).map((occ, oIdx) => (
                        <HighlightedText
                          key={oIdx}
                          text={occ.snippet}
                          query={result.query}
                          style={s.snippet}
                          highlightStyle={undefined}
                          numberOfLines={undefined}
                        />
                      ))}
                      <View style={s.rowGap}>
                        <TouchableOpacity
                          style={s.smallGreenBtn}
                          onPress={() => {
                            setMatchIdx(idx);
                            onJumpToPage?.(item.pageNumber, result.query);
                            onClose?.();
                          }}
                        >
                          <Text style={s.smallGreenTxt}>Lompat Hal. {item.pageNumber}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={s.yellowBtn} onPress={() => openPreview(item)}>
                          <Text style={s.linkTxt}>Sorotan Penuh</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              </View>
            ) : (
              <View style={s.center}>
                <Feather name="file-text" size={26} color="#9A938A" />
                <Text style={s.muted}>
                  Ketik kata atau kalimat untuk menyorot kuning bagian yang dicari dan melompat ke
                  halamannya.
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const s = StyleSheet.create({
  flex1: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(20,18,16,0.48)', justifyContent: 'flex-end' },
  sheet: {
    height: '80%',
    backgroundColor: '#FBF8F3',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderColor: '#E4D9C6',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontSize: 14, fontWeight: '800', color: '#14523A' },
  iconBtn: { padding: 6, borderRadius: 9, backgroundColor: '#F0E8DA' },
  inputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#E4D9C6',
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  input: { flex: 1, fontSize: 13, color: '#1D1B17', padding: 0 },
  primaryBtn: {
    backgroundColor: '#14523A',
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  primaryBtnTxt: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 10,
  },
  muted: { fontSize: 13, color: '#7C756C', textAlign: 'center', lineHeight: 19 },
  notice: {
    marginTop: 12,
    backgroundColor: '#FEF9C3',
    borderWidth: 1,
    borderColor: '#FDE047',
    borderRadius: 11,
    padding: 12,
  },
  noticeTxt: { fontSize: 12, color: '#854D0E', lineHeight: 18 },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 10,
  },
  counter: { fontSize: 11, fontWeight: '700', color: '#5A544C' },
  card: {
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#E4D9C6',
    borderRadius: 13,
    padding: 11,
    marginBottom: 9,
    gap: 7,
  },
  cardActive: { borderColor: '#B8860B', backgroundColor: '#FFFBEB' },
  cardWrap: {
    flex: 1,
    marginTop: 10,
    backgroundColor: '#FFFDF9',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E4D9C6',
    padding: 12,
  },
  previewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  boldTitle: { fontSize: 13, fontWeight: '800', color: '#1D1B17' },
  metaTxt: { fontSize: 11, color: '#7C756C', fontWeight: '600' },
  badge: { backgroundColor: '#DCEDE4', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeTxt: { fontSize: 11, fontWeight: '800', color: '#14523A' },
  snippet: { fontSize: 12, color: '#1D1B17', lineHeight: 18 },
  linkTxt: { fontSize: 12, fontWeight: '700', color: '#14523A' },
  smallGreenBtn: {
    backgroundColor: '#14523A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  smallGreenTxt: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  yellowBtn: {
    backgroundColor: '#FEF9C3',
    borderWidth: 1,
    borderColor: '#FDE047',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  previewBody: { fontSize: 14, lineHeight: 24, color: '#1D1B17' },
});
