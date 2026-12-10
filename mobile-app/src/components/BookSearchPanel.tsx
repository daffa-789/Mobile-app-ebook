import { useEffect, useMemo, useState } from 'react';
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

type IndexTerm = {
  token: string;
  totalFrequency: number;
  pages: number[];
};

type IndexResponse = {
  terms?: IndexTerm[];
};

type PagePreview = {
  pageNumber: number;
  text: string;
};

type BookSearchPanelProps = {
  visible: boolean;
  initialTab?: 'search' | 'index';
  bookId: string;
  isPdf: boolean;
  localPages?: string[];
  query: string;
  onChangeQuery?: (query: string) => void;
  onApplyQuery?: (query: string, result: SearchResult | null) => void;
  onJumpToPage?: (pageNumber: number, query: string) => void;
  onClose?: () => void;
};
const PANEL_TABS = [
  { id: 'search', icon: 'search', label: 'Cari Kata' },
  { id: 'index', icon: 'list', label: 'Indeks Materi' },
] as const;

/**
 * Panel Cari Kata & Indeks Materi (ringkas) di ReaderScreen.
 */
export const BookSearchPanel = ({
  visible,
  initialTab = 'search',
  bookId,
  isPdf,
  localPages = [],
  query,
  onChangeQuery,
  onApplyQuery,
  onJumpToPage,
  onClose,
}: BookSearchPanelProps) => {
  const [tab, setTab] = useState<'search' | 'index'>(initialTab);
  const [inputText, setInputText] = useState(query || '');
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<SearchResult | null>(null);
  const [matchIdx, setMatchIdx] = useState(0);
  const [preview, setPreview] = useState<PagePreview | null>(null);
  const [indexState, setIndexState] = useState<{
    loading: boolean;
    error: string;
    data: IndexResponse | null;
  }>({
    loading: false,
    error: '',
    data: null,
  });
  const [termFilter, setTermFilter] = useState('');

  useEffect(() => {
    if (visible) {
      setTab(initialTab || 'search');
      setInputText(query || '');
    }
  }, [visible, initialTab, query]);

  useEffect(() => {
    setIndexState({ loading: false, error: '', data: null });
    setResult(null);
    setPreview(null);
    setErrorMsg('');
  }, [bookId]);

  useEffect(() => {
    if (!visible || tab !== 'index' || !bookId || indexState.data) return undefined;
    let mounted = true;
    setIndexState((s) => ({ ...s, loading: true, error: '' }));
    apiRequest(`/api/books/${encodeURIComponent(bookId)}/index`)
      .then((res) => mounted && setIndexState({ loading: false, error: '', data: res }))
      .catch(
        (err) =>
          mounted &&
          setIndexState({
            loading: false,
            error: getErrorMessage(err, 'Gagal memuat indeks.'),
            data: null,
          }),
      );
    return () => {
      mounted = false;
    };
  }, [visible, tab, bookId, indexState.data]);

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

  const filteredTerms = useMemo(() => {
    const list = indexState.data?.terms || [];
    const needle = termFilter.trim().toLowerCase();
    return needle ? list.filter((item) => item.token.toLowerCase().includes(needle)) : list;
  }, [indexState.data, termFilter]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.header}>
            <View style={s.rowGap}>
              {PANEL_TABS.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[s.tabBtn, tab === t.id && s.tabActive]}
                  onPress={() => setTab(t.id)}
                >
                  <Feather
                    name={t.icon as keyof typeof Feather.glyphMap}
                    size={14}
                    color={tab === t.id ? '#FFF' : '#5A544C'}
                  />
                  <Text style={[s.tabTxt, tab === t.id && s.tabTxtActive]}>{t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={s.iconBtn}
              accessibilityLabel="Tutup pencarian"
            >
              <Feather name="x" size={18} color="#1D1B17" />
            </TouchableOpacity>
          </View>

          {tab === 'search' ? (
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
                    Buku ini belum memiliki teks yang dapat dicari. Jika PDF hasil pindai, admin
                    perlu menambahkan teks indeks.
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
          ) : (
            <View style={s.flex1}>
              <View style={[s.inputBox, { flex: 0 }]}>
                <Feather name="filter" size={14} color="#7C756C" />
                <TextInput
                  style={s.input}
                  value={termFilter}
                  onChangeText={setTermFilter}
                  placeholder="Saring istilah indeks materi..."
                  placeholderTextColor="#9A938A"
                />
              </View>
              {indexState.loading ? (
                <View style={s.center}>
                  <ActivityIndicator size="large" color="#14523A" />
                  <Text style={s.muted}>Memuat indeks materi...</Text>
                </View>
              ) : indexState.error ? (
                <View style={s.notice}>
                  <Text style={s.noticeTxt}>{indexState.error}</Text>
                </View>
              ) : (
                <ScrollView
                  style={[s.flex1, { marginTop: 10 }]}
                  showsVerticalScrollIndicator={false}
                >
                  {filteredTerms.length === 0 ? (
                    <Text style={s.muted}>Belum ada istilah terindeks untuk buku ini.</Text>
                  ) : (
                    filteredTerms.map((item) => (
                      <View key={item.token} style={s.card}>
                        <TouchableOpacity
                          style={s.previewTop}
                          onPress={() => {
                            setTab('search');
                            setInputText(item.token);
                            runSearch(item.token);
                          }}
                        >
                          <Text style={s.boldTitle}>{item.token}</Text>
                          <Text style={s.metaTxt}>{item.totalFrequency}× muncul</Text>
                        </TouchableOpacity>
                        <View style={s.chips}>
                          {item.pages.slice(0, 12).map((pg) => (
                            <TouchableOpacity
                              key={pg}
                              style={s.chip}
                              onPress={() => {
                                onChangeQuery?.(item.token);
                                onApplyQuery?.(item.token, null);
                                onJumpToPage?.(pg, item.token);
                                onClose?.();
                              }}
                            >
                              <Text style={s.chipTxt}>Hal {pg}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    ))
                  )}
                </ScrollView>
              )}
            </View>
          )}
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
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: '#F0E8DA',
  },
  tabActive: { backgroundColor: '#14523A' },
  tabTxt: { fontSize: 12, fontWeight: '700', color: '#5A544C' },
  tabTxtActive: { color: '#FFF' },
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  chip: {
    backgroundColor: '#FEF9C3',
    borderWidth: 1,
    borderColor: '#FDE047',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  chipTxt: { fontSize: 11, fontWeight: '700', color: '#1D1B17' },
});
