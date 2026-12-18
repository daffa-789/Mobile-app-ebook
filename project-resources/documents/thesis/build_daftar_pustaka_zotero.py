# -*- coding: utf-8 -*-
"""Bangun DAFTAR PUSTAKA proposal secara otomatis dari Zotero (Local API).

Alur:
  1. Ambil item dari koleksi Zotero (default: koleksi "Sempro").
  2. Buang item bertag exclude (mis. "exclude-daftar-pustaka").
  3. Format tiap entri dengan style PUEBI bawaan, atau dengan berkas CSL
     (.csl) bila mesin citeproc-py tersedia - persis seperti saat mengganti
     style di Zotero.
  4. Tulis ulang bagian DAFTAR PUSTAKA di DOCX (format paragraf tetap sama).
  5. Konversi ke PDF dan sinkronkan nomor halaman daftar isi.

Pakai:
  python build_daftar_pustaka_zotero.py            # tulis DOCX + PDF + daftar isi
  python build_daftar_pustaka_zotero.py --check    # hanya bandingkan, tak menulis
"""
import argparse
import copy
import json
import difflib
import json
import os
import re
import subprocess
import sys
import urllib.request
import zipfile

from docx import Document
from docx.oxml.ns import qn

HERE = os.path.dirname(os.path.abspath(__file__))

# ===================== KONFIGURASI (satu tempat, gampang diubah) =================
ZOTERO_API = "http://127.0.0.1:23119/api/users/0"
COLLECTION = "Sempro"            # nama koleksi di Zotero (bukan key)
EXCLUDE_TAGS = {"exclude-daftar-pustaka", "exclude", "tidak-dicitasi"}
STYLE = "puebi"                 # "puebi" (bawaan) atau nama berkas .csl
# Catatan: repositori resmi Zotero tidak punya gaya "PUEBI". Naskah resmi memakai
# formatter bawaan di bawah; versi live memakai gaya bawaan Zotero (apa) dan
# bisa diganti dari dialog Zotero.
STYLE_DIR = os.path.join(HERE, "styles")
DOCX = os.path.join(HERE, "_source", "Doc1_BAB1_Zotero_BASE.docx")
PDF = os.path.join(HERE, "_source", "Doc1_BAB1_Zotero_BASE.pdf")
WORDCRAFT = r"C:\Program Files\ArtCraft\WordCraft\wordcraft-cli.exe"
# ================================================================================

EN_DASH = chr(8211)
LQ, RQ = chr(8220), chr(8221)


def clean_title(title):
    """Koreksi judul yang mengulang kata di awal, mis. "Rancang Rancang Bangun ...".

    Item Zotero 7WPMDFWC masih menyimpan kata ganda; karena API tulis Zotero
    tidak bisa dipakai, koreksi ini dilakukan di sisi skrip agar daftar pustaka
    naskah tetap rapi.
    """
    words = re.sub(r"\s+", " ", (title or "").strip()).split(" ")
    if len(words) >= 2 and words[0].lower() == words[1].lower():
        words = words[1:]
    return " ".join(words)


def api_get(url):
    with urllib.request.urlopen(url, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


# API lokal Zotero 7 menolak limit besar (>= 300) dengan HTTP 500, jadi
# seluruh daftar item diambil per halaman 200 supaya tidak ada item terlewat.
API_PAGE = 200


def api_get_all(path):
    """Ambil seluruh item dari endpoint daftar Zotero lewat paginasi."""
    sep = "&" if "?" in path else "?"
    out = []
    start = 0
    while True:
        page = api_get("%s%slimit=%d&start=%d&format=json" % (path, sep, API_PAGE, start))
        if not page:
            break
        out += page
        if len(page) < API_PAGE:
            break
        start += API_PAGE
    return out


STOPWORDS = {"dan", "dkk", "dkk.", "et", "al", "al.", "&", "kelompok",
              "bersama", "a", "an", "the"}


def extract_surnames(seg):
    """Nama belakang dari potongan sitasi, mis. "Kurniawan dan Wibowo".

    Urutan dijaga karena penulis pertama sitasi adalah penulis pertama
    karya yang dirujuk.
    """
    seg = seg.replace("dkk.", " dkk ").replace("et al.", " et al ")
    parts = re.split(r"[,;]|\s+dan\s+|\s+&\s+|\s+et\s+al\s+", seg)
    out = []
    for part in parts:
        tok = part.strip().strip(".,;:")
        if not tok:
            continue
        low = [w.lower() for w in re.findall(r"[A-Za-z'\-]+", tok)]
        low = [w for w in low if w not in STOPWORDS]
        if not low:
            continue
        if low[-1] not in out:
            out.append(low[-1])
    return out


def norm_title(title):
    """Normalisasi judul untuk deteksi item kembar di Zotero."""
    return re.sub(r"[^a-z0-9]+", "", (title or "").lower())


FILLER_WORDS = {"rancang", "bangun", "sistem", "informasi", "berbasis", "web",
                "website", "aplikasi", "pada", "dengan", "untuk", "dan", "di",
                "dari", "serta", "sebuah", "tujuan", "pengembangan", "dalam",
                "adalah", "dapat", "oleh", "atau", "yang", "ini", "merancang",
                "membangun", "menerapkan", "pada", "dalam"}


def fingerprint(title, year):
    """Sidik jari karya: tiga kata khas judul + tahun terbit.

    Menangkap item kembar di Zotero yang judulnya nyaris sama tetapi
    berbeda ejaan (mis. "Platfrom" vs "Platform", "Perpustakaan" vs
    "SMAN 10 OKU") tanpa menyalin kata umum seperti "Rancang Bangun".
    """
    words = [w.lower() for w in re.findall(r"[A-Za-z0-9]+", title or "")]
    sig = [w for w in words if w not in FILLER_WORDS]
    return "-".join(sig[:3]) + "|" + str(year)


def is_duplicate_work(fp, existing):
    """Deteksi item kembar: sidik jari sama atau nyaris sama (typo kecil).

    Contoh: "platfrom-freelance-digital|2024" vs
    "platform-freelance-digital|2024" dianggap karya yang sama.
    """
    for e in existing:
        if fp == e:
            return True
        if difflib.SequenceMatcher(None, fp, e).ratio() >= 0.9:
            return True
    return False


def body_text(docx_path):
    """Teks tubuh naskah (paragraf + tabel), tanpa bagian daftar pustaka."""
    doc = Document(docx_path)
    out = []
    for p in doc.paragraphs:
        # berhenti pada judul daftar pustaka (entri di daftar isi ikut
        # terpotong kalau dicari dari awal)
        if p.text.strip() == "DAFTAR PUSTAKA":
            break
        out.append(p.text)
    for tbl in doc.tables:
        for row in tbl.rows:
            for cell in row.cells:
                out.append(cell.text)
    return "\n".join(out)


def citation_pairs(txt):
    """Pasangan (penulis pertama, tahun) dari setiap sitasi dalam naskah.

    Mendukung sitasi tunggal "(Kurniawan dan Wibowo, 2025)", sitasi ganda
    "(Hartono, 2025; Anjelia dkk., 2023)", dan sitasi naratif "Nugroho (2025)".
    """
    pairs = []
    for m in re.finditer(r"\(([^()]{0,240}?)\)", txt):
        content = m.group(1)
        if not re.search(r"(?:19|20)\d{2}", content):
            continue
        for seg in content.split(";"):
            seg = seg.strip()
            ym = re.search(r"\b((?:19|20)\d{2})[a-z]?", seg)
            if not ym:
                continue
            names = extract_surnames(seg[:ym.start()])
            if names:
                pairs.append((names[0], ym.group(1), names))
    for m in re.finditer(
            r"([A-Z][A-Za-z'\-]+(?:\s+(?:dan|&)\s+[A-Z][A-Za-z'\-]+)*)\s*\(((?:19|20)\d{2})\)",
            txt):
        names = extract_surnames(m.group(1))
        if names:
            pairs.append((names[0], m.group(2), names))
    return pairs


def cited_items(docx_path, library):
    """Item Zotero yang disitasi di dalam tubuh naskah.

    Pencocokan memakai penulis pertama + tahun terbit (konvensi sitasi),
    sehingga item di luar koleksi pun ikut terambil otomatis.
    """
    txt = body_text(docx_path)
    pairs = citation_pairs(txt)
    sur = set()
    for first, yr, names in pairs:
        sur |= set(names)
    hits = {}
    for it in library:
        d = it["data"]
        creators = [c for c in (d.get("creators") or [])
                    if c.get("creatorType") == "author"]
        if not creators:
            continue
        tags = {str(t.get("tag", "")).strip().lower() for t in d.get("tags", [])}
        if tags & {t.lower() for t in EXCLUDE_TAGS}:
            continue
        first = str(creators[0].get("lastName", "") or "").strip().lower()
        yr = year_of(it)
        if any(p[0] == first and p[1] == yr for p in pairs):
            hits[it["key"]] = it
    matched = set()
    for it in hits.values():
        creators = [c for c in (it["data"].get("creators") or [])
                    if c.get("creatorType") == "author"]
        first = str(creators[0].get("lastName", "") or "").strip().lower()
        matched.add((first, year_of(it)))
    unmatched = [(p[0], p[1]) for p in pairs if (p[0], p[1]) not in matched]
    unmatched = sorted(set(unmatched))
    return hits, sur, unmatched

def fetch_items(collections=None):
    """Ambil item jurnal dari satu atau beberapa koleksi Zotero."""
    cols = api_get(ZOTERO_API + "/collections?limit=80&format=json")
    wanted = [c.strip().lower() for c in (collections or [COLLECTION])]
    picked = [c["key"] for c in cols
              if c["data"]["name"].strip().lower() in wanted]
    if not picked:
        raise SystemExit("Koleksi Zotero tidak ditemukan: " + ", ".join(wanted))
    raw = []
    for key in picked:
        raw += api_get_all(ZOTERO_API + "/collections/%s/items" % key)
    items = []
    seen = set()
    for it in raw:
        d = it["data"]
        if d.get("itemType") != "journalArticle":
            continue
        if it["key"] in seen:
            continue
        seen.add(it["key"])
        tags = {str(t.get("tag", "")).strip().lower() for t in d.get("tags", [])}
        title = (d.get("title") or "")
        if tags & {t.lower() for t in EXCLUDE_TAGS}:
            print("  dilewati:", title[:70])
            continue
        items.append(it)
    return items

def surname_of(it):
    for c in it["data"].get("creators", []):
        if c.get("creatorType") == "author" and c.get("lastName"):
            return c["lastName"]
    return (it["data"].get("title") or "")


def year_of(it):
    m = re.search(r"(19\d{2}|20\d{2})", str(it["data"].get("date") or ""))
    return m.group(1) if m else "n.d."


SMALL_WORDS = {"dan", "yang", "untuk", "pada", "dengan", "dari", "ke", "di",
               "atau", "serta", "dalam", "adalah", "oleh", "the", "of", "and", "vs"}
# Kata kapital pendek (<= 4 huruf) dianggap akronim dan tidak diubah.
ACRONYM_MAX_LEN = 4


def sentence_case_title(title):
    """Judul yang SELURUHNYA kapital di Zotero dinormalkan ke Title Case.
    Judul yang sudah campuran huruf (bukan kapital penuh) dibiarkan apa adanya."""
    raw = str(title).strip()
    letters = [c for c in raw if c.isalpha()]
    if not letters or not all(c.isupper() for c in letters):
        return raw
    words = raw.split()
    out = []
    for i, w in enumerate(words):
        low = w.lower()
        core = low.strip("()[],.:;-")
        if i > 0 and core in SMALL_WORDS:
            out.append(low)
        elif len(core) <= ACRONYM_MAX_LEN and w.isupper():
            out.append(w)
        else:
            m = re.match(r"^([^A-Za-z]*)([A-Za-z])(.*)$", low)
            if m:
                out.append(m.group(1) + m.group(2).upper() + m.group(3))
            else:
                out.append(low)
    return " ".join(out)


def author_string(it):
    names = []
    for c in it["data"].get("creators", []):
        if c.get("creatorType") != "author":
            continue
        last = (c.get("lastName") or "").strip()
        first = (c.get("firstName") or "").strip()
        if not last:
            last = first
            first = ""
        if first and first.lower() == last.lower():
            first = ""
        names.append(last + (", " + first if first else ""))
    if not names:
        return ""
    if len(names) == 1:
        return names[0]
    if len(names) == 2:
        return names[0] + " dan " + names[1]
    return ", ".join(names[:-1]) + ", dan " + names[-1]


def puebi_segments(it):
    """Kembalikan daftar (teks, miring) untuk satu entri PUEBI."""
    d = it["data"]
    seg1 = "%s. %s. %s%s%s. " % (author_string(it), year_of(it), LQ,
                                 sentence_case_title(clean_title(d.get("title"))).strip(), RQ)
    seg2 = (d.get("publicationTitle") or "").strip()
    seg3 = "."
    vol = (d.get("volume") or "").strip()
    issue = (d.get("issue") or "").strip()
    pages = (d.get("pages") or "").strip().replace("-", EN_DASH)
    if vol:
        seg3 += " Vol. " + vol
        if issue:
            seg3 += " (" + issue + ")"
    if pages:
        seg3 += ": hal. " + pages
    seg3 += "."
    doi = (d.get("DOI") or "").strip()
    if doi:
        seg3 += " https://doi.org/" + doi + "."
    return [(seg1, False), (seg2, True), (seg3, False)]


def csl_segments(items, csl_path):
    """Render dengan mesin CSL (citeproc-py): persis seperti saat style
    diganti di Zotero, daftar pustaka ikut berubah."""
    import citeproc
    from citeproc import CitationStylesStyle, CitationStylesBibliography
    from citeproc import Citation, CitationItem
    from citeproc.source.json import CiteProcJSON

    style = CitationStylesStyle(csl_path, validate=False)
    # urutkan sama seperti gaya bawaan (nama, tahun, judul) supaya gaya
    # berurutan nomor (IEEE/APA) juga keluar alfabetis
    items = sorted(items, key=lambda x: (surname_of(x).lower(), year_of(x),
                                         (x["data"].get("title") or "").lower()))
    data = []
    for it in items:
        d = it["data"]
        ids = {"id": it["key"], "type": "article-journal"}
        for c in d.get("creators", []):
            if c.get("creatorType") != "author":
                continue
            family = str(c.get("lastName", "") or "").strip()
            given = str(c.get("firstName", "") or "").strip()
            if not family and not given:
                continue
            if given:
                ids.setdefault("author", []).append({"family": family, "given": given})
            else:
                # penulis tanpa nama depan -> nama tunggal, supaya CSL tidak
                # menampilkan ". Mutmainnah"
                ids.setdefault("author", []).append({"literal": family or given})
        ids["title"] = clean_title(d.get("title", ""))
        ids["container-title"] = d.get("publicationTitle", "")
        ids["volume"] = d.get("volume", "")
        ids["issue"] = d.get("issue", "")
        ids["page"] = d.get("pages", "")
        ids["issued"] = {"date-parts": [[int(year_of(it))]]}
        if d.get("DOI"):
            ids["DOI"] = d["DOI"]
        data.append(ids)
    source = CiteProcJSON(data)
    bib = CitationStylesBibliography(style, source, citeproc.formatter.html)
    bib.register(Citation([CitationItem(it["key"].lower()) for it in items]))
    raw = bib.bibliography()
    if isinstance(raw, str):
        chunks = [c.strip() for c in re.split(r"</?p>", raw) if c.strip()]
    else:
        chunks = [str(c).strip() for c in raw if str(c).strip()]
    out = []
    for chunk in chunks:
        if not chunk:
            continue
        segs = []
        for m in re.finditer(r"(<i>.*?</i>)|(<span[^>]*>.*?</span>)|([^<]+)", chunk):
            if m.group(1):
                txt = re.sub(r"</?i>", "", m.group(1)).strip()
                if txt:
                    segs.append((txt, True))
            elif m.group(2):
                txt = re.sub(r"<[^>]+>", "", m.group(2)).strip()
                if txt:
                    segs.append((txt, False))
            else:
                txt = m.group(3).strip()
                if txt:
                    segs.append((txt, False))
        segs = [(re.sub(r"&amp;", "&", t), i) for t, i in segs]
        out.append(segs)
    return out


def resolve_csl(name):
    """Cari berkas CSL di folder styles/ (atau path absolut)."""
    if not name.lower().endswith(".csl"):
        name = name + ".csl"
    path = os.path.join(STYLE_DIR, name)
    if os.path.exists(path):
        return path
    if os.path.exists(name):
        return os.path.abspath(name)
    avail = ", ".join(sorted(f for f in os.listdir(STYLE_DIR) if f.lower().endswith(".csl")))
    raise SystemExit("Berkas CSL tidak ditemukan: %s\n  tersedia: %s" % (name, avail))


def live_bibliography(docx_path):
    """Deteksi field bibliografi Zotero yang hidup (mode Add/Edit Bibliography).

    Bila dokumen memakai field Zotero, daftar pustaka dikelola Zotero dan
    skrip ini tidak boleh menimpanya (gunakan --force untuk memaksa).
    """
    with zipfile.ZipFile(docx_path) as z:
        xml = z.read("word/document.xml").decode("utf-8")
    return ("ZOTERO_BIBL" in xml or "ADDIN ZOTERO" in xml
            or "Bibliographies" in xml or "ZOTERO_ITEM CSL_CITATION" in xml)


def build_entries(items, style=None):
    style = style or STYLE
    if style != "puebi":
        csl_path = resolve_csl(style)
        return csl_segments(items, csl_path)
    entries = []
    for it in sorted(items, key=lambda x: (surname_of(x).lower(), year_of(x),
                                          (x["data"].get("title") or "").lower())):
        entries.append(puebi_segments(it))
    return entries


def plain(segments):
    return "".join(t for t, _ in segments)


def replace_bibliography(docx_path, entries):
    doc = Document(docx_path)
    ps = doc.paragraphs
    start = None
    for i, p in enumerate(ps):
        if p.text.strip() == "DAFTAR PUSTAKA":
            start = i
            break
    if start is None:
        raise SystemExit("Judul DAFTAR PUSTAKA tidak ditemukan")
    # template: paragraf entri pertama yang ada
    existing = []
    for p in ps[start + 1:]:
        if not p.text.strip():
            continue
        existing.append(p)
        if len(existing) >= 1:
            break
    if not existing:
        raise SystemExit("Entri daftar pustaka tidak ditemukan sebagai template")
    tpl = copy.deepcopy(existing[0]._p)
    # Hapus SELURUH entri lama. Daftar pustaka adalah bagian terakhir naskah,
    # jadi semua paragraf setelah judul adalah entri. Sebelumnya hanya entri
    # pertama yang dihapus -> daftar pustaka terduplikasi saat skrip dijalankan.
    for p in ps[start + 1:]:
        if p._p.getparent() is not None:
            p._p.getparent().remove(p._p)
    # sisipkan entri baru tepat setelah judul, tetap urut
    anchor = ps[start]._p
    for segs in entries:
        par = copy.deepcopy(tpl)
        runs = par.findall(qn("w:r"))
        for r in runs:
            par.remove(r)
        for text, ital in segs:
            if not text:
                continue
            r = copy.deepcopy(runs[1] if ital else runs[0])
            for t in r.findall(qn("w:t")):
                r.remove(t)
            node = r.makeelement(qn("w:t"), {})
            node.set(qn("xml:space"), "preserve")
            node.text = text
            r.append(node)
            par.append(r)
        anchor.addnext(par)
        anchor = par
    doc.save(docx_path)
    return entries


def sync_toc():
    """Sinkronkan nomor halaman daftar isi / tabel / gambar."""
    sync = os.path.join(HERE, "sync_daftar_isi.py")
    if os.path.exists(sync):
        subprocess.run([sys.executable, sync], check=False)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="hanya bandingkan, tak menulis")
    ap.add_argument("--no-pdf", action="store_true", help="lewati konversi PDF")
    ap.add_argument("--style", help="gaya daftar pustaka: 'puebi' atau nama berkas .csl")
    ap.add_argument("--list-styles", action="store_true",
                    help="tampilkan daftar gaya yang tersedia")
    ap.add_argument("--force", action="store_true",
                    help="tulis ulang meski ada field bibliografi Zotero yang hidup")
    ap.add_argument("--koleksi", action="append",
                    help="koleksi Zotero yang dipakai (bisa diulang, default: Sempro)")
    ap.add_argument("--tanpa-sitasi", action="store_true",
                    help="jangan tarik item tambahan dari sitasi tubuh naskah")
    args = ap.parse_args()

    if args.list_styles:
        print("Gaya daftar pustaka yang tersedia:")
        print("  puebi           bawaan (PUEBI: Nama, Inisial (Tahun). \"Judul\". Jurnal. "
              "Vol. X (Y): hal. Z. DOI)")
        for f in sorted(os.listdir(STYLE_DIR)):
            if f.lower().endswith(".csl"):
                print("  %-32s berkas CSL (repositori resmi Zotero)" % f)
        return 0

    style = args.style or STYLE
    cols = args.koleksi or [COLLECTION]
    print("Ambil item dari Zotero (koleksi: %s)..." % ", ".join(cols))
    items = fetch_items(cols)
    print("  item jurnal dari koleksi: %d" % len(items))
    if not args.tanpa_sitasi:
        library = api_get_all(ZOTERO_API + "/items")
        hits, sur, unmatched = cited_items(DOCX, library)
        punya = {i["key"] for i in items}
        sidik = {fingerprint(i["data"].get("title") or "", year_of(i)) for i in items}
        judul_ada = {norm_title(i["data"].get("title") or "") for i in items}
        baru = []
        for it in hits.values():
            if it["key"] in punya:
                continue
            nt = norm_title(it["data"].get("title") or "")
            if nt in judul_ada:
                continue
            fp = fingerprint(it["data"].get("title") or "", year_of(it))
            if is_duplicate_work(fp, list(sidik)):
                # item kembar di Zotero untuk karya yang sama
                continue
            sidik.add(fp)
            judul_ada.add(nt)
            baru.append(it)
        print("  sitasi tubuh naskah: %d nama penulis" % len(sur))
        print("  item tambahan dari sitasi: %d" % len(baru))
        for it in baru:
            print("    + %s" % (it["data"].get("title") or "")[:70])
        if unmatched:
            print("  sitasi tanpa item Zotero yang cocok:")
            for nm, yr in unmatched:
                print("    ! %s (%s)" % (nm, yr))
        items = items + baru
    entries = build_entries(items, style)
    print("  entri terformat: %d | style: %s" % (len(entries), style))

    if args.check:
        doc = Document(DOCX)
        ps = doc.paragraphs
        s = next(i for i, p in enumerate(ps) if p.text.strip() == "DAFTAR PUSTAKA")
        lama = [p.text.strip() for p in ps[s + 1:] if p.text.strip()]
        baru = [plain(segs) for segs in entries]
        print("\nBandingkan dengan naskah (yang ada sekarang):")
        print("  entri lama: %d | entri baru: %d" % (len(lama), len(baru)))
        for a, b in zip(lama, baru):
            if a != b:
                print("  BEDA:\n    lama: %s\n    baru: %s" % (a[:120], b[:120]))
        if len(lama) != len(baru):
            print("  jumlah berbeda")
        return 0

    if live_bibliography(DOCX) and not args.force:
        print("\nDokumen memakai field bibliografi Zotero yang hidup -> tidak ditulis ulang.")
        print("  (pakai --force untuk menimpanya dengan teks statis)")
        return 0

    print("\nTulis ulang DAFTAR PUSTAKA di DOCX...")
    replace_bibliography(DOCX, entries)
    print("  tersimpan:", os.path.basename(DOCX))

    if not args.no_pdf and os.path.exists(WORDCRAFT):
        print("\nKonversi ke PDF...")
        subprocess.run([WORDCRAFT, "convert", DOCX, PDF, "--update-fields"], check=False)
        print("  PDF:", os.path.basename(PDF))
        print("\nSinkron nomor halaman daftar isi...")
        sync_toc()
        subprocess.run([WORDCRAFT, "convert", DOCX, PDF, "--update-fields"], check=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
