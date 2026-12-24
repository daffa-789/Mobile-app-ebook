/**
 * Utilitas pencarian teks, pemisahan halaman, dan pengindeksan materi bersama.
 *
 * Dipakai oleh backend Express (pemecahan teks Admin/TXT & indeks `book_index`)
 * dan aplikasi mobile React Native (paginasi teks & penandaan sorotan kuning),
 * sehingga nomor halaman dan potongan kalimat tetap konsisten di kedua sisi.
 */

const DEFAULT_CHARS_PER_PAGE = 1100;
const MAX_MATCHES_PER_PAGE = 50;
const MAX_TOTAL_MATCH_PAGES = 150;

export const countWords = (text: string) =>
  String(text || '').trim() ? String(text).trim().split(/\s+/).length : 0;

/**
 * Memecah teks masukan (TXT atau tempelan Admin) menjadi daftar `{ pageNumber, text, wordCount }`.
 * Mendukung pemisah form-feed (\f), penanda `[HALAMAN N]`, atau paginasi otomatis `paginateText`.
 */
export function splitInputPages(rawText: string, charsPerPage = DEFAULT_CHARS_PER_PAGE) {
  const source = String(rawText || '')
    .replace(/\r\n?/g, '\n')
    .trim();
  if (!source) return [];

  if (source.includes('\f')) {
    return source
      .split('\f')
      .map((chunk) => chunk.trim())
      .filter(Boolean)
      .map((text, idx) => ({ pageNumber: idx + 1, text, wordCount: countWords(text) }));
  }

  const markerRegex =
    /(?:^|\n)(?:---|===)?\s*\[?\s*(?:HALAMAN|PAGE)\s+(\d+)\s*\]?\s*(?:---|===)?\s*(?:\n|$)/gi;
  const markers = [...source.matchAll(markerRegex)];
  if (markers.length > 0) {
    const pages: Array<{ pageNumber: number; text: string; wordCount: number }> = [];
    for (let i = 0; i < markers.length; i += 1) {
      const marker = markers[i];
      if (marker.index === undefined) continue;
      const start = marker.index + marker[0].length;
      const nextMarker = markers[i + 1];
      const end = nextMarker?.index ?? source.length;
      const body = source.slice(start, end).trim();
      const pageNumber = Number(marker[1]) || pages.length + 1;
      if (body) pages.push({ pageNumber, text: body, wordCount: countWords(body) });
    }
    if (pages.length > 0) return pages;
  }

  return paginateText(source, charsPerPage).map((text, idx) => ({
    pageNumber: idx + 1,
    text,
    wordCount: countWords(text),
  }));
}

/** Escape karakter khusus untuk konstruksi RegExp. */
function escapeRegExp(value: string) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Konversi teks HTML naskah menjadi teks polos yang bersih.
 */
export function htmlToPlainText(html: string | null | undefined) {
  if (!html) return '';
  let text = String(html);
  text = text.replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '\n\n');
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<[^>]+>/g, '');
  text = text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');

  return text
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Paginasi teks polos menjadi lembaran halaman bacaan.
 */
export function paginateText(text: string, charsPerPage = DEFAULT_CHARS_PER_PAGE): string[] {
  if (!text || typeof text !== 'string') return [''];
  const paragraphs = text.split('\n\n');
  const pages = [];
  let currentPage = '';

  for (const paragraph of paragraphs) {
    if ((currentPage + '\n\n' + paragraph).length > charsPerPage && currentPage.length > 0) {
      pages.push(currentPage.trim());
      currentPage = paragraph;
    } else {
      currentPage = currentPage ? `${currentPage}\n\n${paragraph}` : paragraph;
    }
  }

  if (currentPage.trim().length > 0) {
    pages.push(currentPage.trim());
  }

  return pages.length > 0 ? pages : [''];
}

/**
 * Bangun RegExp pencarian yang toleran terhadap spasi ganda atau jeda baris,
 * sehingga frasa/kalimat lintas baris di PDF atau DOCX tetap cocok.
 */
function buildSearchRegex(query: string): RegExp | null {
  const cleaned = String(query || '').trim();
  if (!cleaned) return null;

  const parts = cleaned.split(/\s+/).filter(Boolean).map(escapeRegExp);
  if (!parts.length) return null;

  const pattern = parts.join('[\\s\\u00A0]+');
  return new RegExp(pattern, 'gi');
}

/**
 * Memecah teks menjadi token kata untuk tabel `book_index`.
 * Mendukung huruf Latin, angka, tanda petik/apostrof internal (mis. ma'rifat, usbu'iyah),
 * serta karakter Arab.
 */
export function tokenizePageText(text: string) {
  if (!text || typeof text !== 'string') return [];

  const tokenRegex = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;
  const map = new Map();
  let match;

  while ((match = tokenRegex.exec(text)) !== null) {
    const raw = match[0];
    const token = raw.toLowerCase().slice(0, 120);
    if (token.length < 2) continue;

    let entry = map.get(token);
    if (!entry) {
      entry = { token, frequency: 0, positions: [] };
      map.set(token, entry);
    }
    entry.frequency += 1;
    if (entry.positions.length < 100) {
      entry.positions.push(match.index);
    }
  }

  return Array.from(map.values());
}

/* Satu-satunya iterator kecocokan: regex global bisa saja menghasilkan
 * kecocokan kosong, jadi lastIndex harus dimajukan manual agar tidak loop. */
function* safeMatches(
  text: string,
  regex: RegExp,
  maxMatches = Infinity,
): Generator<RegExpExecArray> {
  let count = 0;
  let match;
  while ((match = regex.exec(text)) !== null) {
    if (match[0].length === 0) {
      regex.lastIndex += 1;
      continue;
    }
    yield match;
    count += 1;
    if (count >= maxMatches) break;
  }
}

/**
 * Mencari seluruh kemunculan kata atau kalimat pada satu teks halaman.
 */
export function findTextOccurrences(
  text: string,
  query: string,
  maxMatches = MAX_MATCHES_PER_PAGE,
) {
  const regex = text && typeof text === 'string' ? buildSearchRegex(query) : null;
  if (!regex) return [];

  return [...safeMatches(text, regex, maxMatches)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
    matchedText: match[0],
  }));
}

/**
 * Memecah teks menjadi segmen `{ text, isMatch }` agar UI dapat menyorot
 * kata/kalimat yang dicari dengan warna kuning secara presisi.
 */
export function splitTextForHighlight(text: string, query: string) {
  const source = String(text || '');
  if (!source) return [{ text: '', isMatch: false }];

  const regex = buildSearchRegex(query);
  if (!regex) return [{ text: source, isMatch: false }];

  const segments = [];
  let lastIndex = 0;

  for (const match of safeMatches(source, regex)) {
    if (match.index > lastIndex) {
      segments.push({ text: source.slice(lastIndex, match.index), isMatch: false });
    }
    segments.push({ text: match[0], isMatch: true });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < source.length) {
    segments.push({ text: source.slice(lastIndex), isMatch: false });
  }

  return segments.length > 0 ? segments : [{ text: source, isMatch: false }];
}

/**
 * Membentuk cuplikan (snippet) kontekstual di sekitar kecocokan kata/kalimat.
 */
function buildMatchSnippet(text: string, start: number, end: number, query: string, radius = 65) {
  const source = String(text || '');
  const snippetStart = Math.max(0, start - radius);
  const snippetEnd = Math.min(source.length, end + radius);

  const prefix = snippetStart > 0 ? '…' : '';
  const suffix = snippetEnd < source.length ? '…' : '';
  const body = source.slice(snippetStart, snippetEnd).replace(/\s+/g, ' ');
  const snippet = `${prefix}${body}${suffix}`;

  return {
    snippet,
    segments: splitTextForHighlight(snippet, query),
  };
}

/**
 * Menjalankan pencarian kata atau kalimat pada array halaman `[{ pageNumber, text }]`.
 * Mampu menangani dokumen 100+ halaman secara cepat serta menyiapkan cuplikan dan segmen sorotan.
 */
type SearchPage = {
  pageNumber?: number | string | null;
  page_number?: number | string | null;
  text?: string | null;
  content_text?: string | null;
};

type SearchOptions = {
  maxPages?: number;
  maxMatchesPerPage?: number;
  includePageText?: boolean;
};

export function searchPages(
  pages: readonly SearchPage[],
  query: string,
  options: SearchOptions = {},
) {
  const trimmedQuery = String(query || '').trim();
  const maxPages = Number(options.maxPages || MAX_TOTAL_MATCH_PAGES);
  const maxPerPage = Number(options.maxMatchesPerPage || MAX_MATCHES_PER_PAGE);
  const includePageText = Boolean(options.includePageText);

  if (!trimmedQuery || !Array.isArray(pages)) {
    return {
      query: trimmedQuery,
      totalMatches: 0,
      totalMatchedPages: 0,
      matches: [],
    };
  }

  const matches = [];
  let totalMatches = 0;

  for (const page of pages) {
    const pageNumber = Number(page?.pageNumber || page?.page_number || 1);
    const contentText = String(page?.text ?? page?.content_text ?? '');
    if (!contentText) continue;

    const hits = findTextOccurrences(contentText, trimmedQuery, maxPerPage);
    if (!hits.length) continue;

    /* findTextOccurrences berhenti di maxPerPage; hitung sisanya agar total
     * "X cocok" tidak mentok di 50 per halaman. */
    const pageMatches =
      hits.length >= maxPerPage
        ? [...safeMatches(contentText, buildSearchRegex(trimmedQuery) as RegExp)].length
        : hits.length;
    totalMatches += pageMatches;
    const occurrences = hits.slice(0, 8).map((hit, idx) => {
      const { snippet, segments } = buildMatchSnippet(
        contentText,
        hit.start,
        hit.end,
        trimmedQuery,
      );
      return {
        occurrenceIndex: idx + 1,
        start: hit.start,
        end: hit.end,
        matchedText: hit.matchedText,
        snippet,
        segments,
      };
    });

    const entry: {
      pageNumber: number;
      matchCount: number;
      occurrences: typeof occurrences;
      pageText?: string;
    } = {
      pageNumber,
      matchCount: pageMatches,
      occurrences,
    };
    if (includePageText) {
      entry.pageText = contentText;
    }

    matches.push(entry);
    if (matches.length >= maxPages) break;
  }

  return {
    query: trimmedQuery,
    totalMatches,
    totalMatchedPages: matches.length,
    matches,
  };
}

/**
 * Mengelompokkan baris `book_index` menjadi daftar istilah terindeks beserta daftar halamannya.
 */
type IndexRow = {
  token?: string | null;
  page_number?: number | string | null;
  pageNumber?: number | string | null;
  pageNo?: number | string | null;
  frequency?: number | string | null;
};

export function aggregateIndexTerms(indexRows: readonly IndexRow[], limit = 100) {
  if (!Array.isArray(indexRows)) return [];
  const grouped = new Map<string, { token: string; totalFrequency: number; pages: Set<number> }>();

  for (const row of indexRows) {
    const token = String(row?.token || '').trim();
    const pageNo = Number(row?.page_number ?? row?.pageNumber ?? row?.pageNo ?? 0);
    const freq = Number(row?.frequency || 1);
    if (!token || !pageNo) continue;

    let item = grouped.get(token);
    if (!item) {
      item = { token, totalFrequency: 0, pages: new Set<number>() };
      grouped.set(token, item);
    }
    item.totalFrequency += freq;
    item.pages.add(pageNo);
  }

  return Array.from(grouped.values())
    .map((item) => ({
      token: item.token,
      totalFrequency: item.totalFrequency,
      pages: Array.from(item.pages).sort((a, b) => a - b),
    }))
    .sort((a, b) => b.totalFrequency - a.totalFrequency || a.token.localeCompare(b.token))
    .slice(0, limit);
}
