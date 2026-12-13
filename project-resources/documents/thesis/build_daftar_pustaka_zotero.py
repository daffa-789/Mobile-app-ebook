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
import os
import re
import subprocess
import sys
import urllib.request

from docx import Document
from docx.oxml.ns import qn

HERE = os.path.dirname(os.path.abspath(__file__))

# ===================== KONFIGURASI (satu tempat, gampang diubah) =================
ZOTERO_API = "http://127.0.0.1:23119/api/users/0"
COLLECTION = "Sempro"            # nama koleksi di Zotero (bukan key)
EXCLUDE_TAGS = {"exclude-daftar-pustaka", "exclude", "tidak-dicitasi"}
# Cadangan sementara untuk item yang belum diberi tag di Zotero.
# Setelah item diberi tag di Zotero, baris ini boleh dihapus.
EXCLUDE_TITLE_KEYWORDS = ("Implementasi Progressive Web Apps",)
STYLE = "puebi"                 # "puebi" (bawaan) atau nama berkas .csl
STYLE_DIR = os.path.join(HERE, "styles")
DOCX = os.path.join(HERE, "Doc1_BAB1_Zotero_IEEE.docx")
PDF = os.path.join(HERE, "Doc1_BAB1_Zotero_IEEE.pdf")
WORDCRAFT = r"C:\Program Files\ArtCraft\WordCraft\wordcraft-cli.exe"
# ================================================================================

EN_DASH = chr(8211)
LQ, RQ = chr(8220), chr(8221)


def api_get(url):
    with urllib.request.urlopen(url, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def fetch_items():
    cols = api_get(ZOTERO_API + "/collections?limit=80&format=json")
    target = None
    for c in cols:
        if c["data"]["name"].strip().lower() == COLLECTION.strip().lower():
            target = c["key"]
            break
    if not target:
        raise SystemExit("Koleksi Zotero tidak ditemukan: " + COLLECTION)
    raw = api_get(ZOTERO_API + "/collections/%s/items?limit=300&format=json" % target)
    items = []
    for it in raw:
        d = it["data"]
        if d.get("itemType") != "journalArticle":
            continue
        tags = {str(t.get("tag", "")).strip().lower() for t in d.get("tags", [])}
        title = (d.get("title") or "")
        if tags & {t.lower() for t in EXCLUDE_TAGS} or any(
                k.lower() in title.lower() for k in EXCLUDE_TITLE_KEYWORDS):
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
                                 sentence_case_title(d.get("title") or "").strip(), RQ)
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
    data = []
    for it in items:
        d = it["data"]
        ids = {"id": it["key"], "type": "article-journal"}
        for c in d.get("creators", []):
            if c.get("creatorType") == "author":
                ids.setdefault("author", []).append(
                    {"family": c.get("lastName", ""), "given": c.get("firstName", "")})
        ids["title"] = d.get("title", "")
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


def build_entries(items):
    if STYLE != "puebi":
        csl_path = os.path.join(STYLE_DIR, STYLE)
        if not os.path.exists(csl_path):
            raise SystemExit("Berkas CSL tidak ditemukan: " + csl_path)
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
    # hapus entri lama
    for p in existing:
        p._p.getparent().remove(p._p)
    # paragraf setelah DAFTAR PUSTAKA (anchor): sisipkan sebelum paragraf kosong berikutnya
    anchor = ps[start]._p.getnext()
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
        if anchor is not None:
            anchor.addprevious(par)
        else:
            ps[start]._p.addnext(par)
    doc.save(docx_path)
    return entries


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="hanya bandingkan, tak menulis")
    ap.add_argument("--no-pdf", action="store_true", help="lewati konversi PDF")
    args = ap.parse_args()

    print("Ambil item dari Zotero (koleksi '%s')..." % COLLECTION)
    items = fetch_items()
    print("  item jurnalDipakai: %d" % len(items))
    entries = build_entries(items)
    print("  entri terformat: %d | style: %s" % (len(entries), STYLE))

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

    print("\nTulis ulang DAFTAR PUSTAKA di DOCX...")
    replace_bibliography(DOCX, entries)
    print("  tersimpan:", os.path.basename(DOCX))

    if not args.no_pdf and os.path.exists(WORDCRAFT):
        print("\nKonversi ke PDF...")
        subprocess.run([WORDCRAFT, "convert", DOCX, PDF, "--update-fields"], check=False)
        print("  PDF:", os.path.basename(PDF))
    return 0


if __name__ == "__main__":
    sys.exit(main())
