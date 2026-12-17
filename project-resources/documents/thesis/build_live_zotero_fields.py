# -*- coding: utf-8 -*-
"""Bangun versi naskah dengan field Zotero hidup (live) sebagai file terpisah.

Sumber : _source/Doc1_BAB1_Zotero_BASE.docx  (sumber statis untuk membangun ulang)
Hasil  : Doc1_BAB1_Zotero_LIVE.docx    (field Zotero aktif, gaya bisa diganti)

Yang dilakukan:
  1. Setiap sitasi di tubuh naskah diganti field Word
     ADDIN ZOTERO_ITEM CSL_CITATION {json}
  2. Seluruh daftar pustaka dibungkus field
     ADDIN ZOTERO_BIBL {json} CSL_BIBLIOGRAPHY
  3. Preferensi dokumen (docProps/custom.xml -> ZOTERO_PREF_1/2)
     ditulis ulang dengan id gaya sitasi yang dipilih.

Format field mengikuti plugin Zotero untuk Word (sumber resmi):
  github.com/zotero/zotero -> chrome/content/zotero/xpcom/integration.js
  (integration.js: setCode -> "ITEM CSL_CITATION <json>" /
   "BIBL <json> CSL_BIBLIOGRAPHY",前缀 disisipkan Word menjadi "ADDIN ZOTERO_")
"""
import copy
import json
import os
import random
import re
import shutil
import string
import sys
import tempfile
import urllib.request
import zipfile

from lxml import etree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_daftar_pustaka_zotero as B

SRC = os.path.join(HERE, "_source", "Doc1_BAB1_Zotero_BASE.docx")
DST = os.path.join(HERE, "Doc1_BAB1_Zotero_LIVE.docx")
PDF = os.path.join(HERE, "Doc1_BAB1_Zotero_LIVE.pdf")
WORDCRAFT = r"C:\Program Files\ArtCraft\WordCraft\wordcraft-cli.exe"

# Gaya sitasi untuk dokumen live: gaya BAWAAN Zotero (default bawaan Zotero).
# Gaya bisa diganti kapan saja lewat dialog Zotero (Document Preferences).
STYLE_ID = os.environ.get("LIVE_STYLE",
    "http://www.zotero.org/styles/apa")

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
XMLNS = "{http://www.w3.org/XML/1998/namespace}"
CUSTNS = "{http://schemas.openxmlformats.org/officeDocument/2006/custom-properties}"
SCHEMA = "https://github.com/citation-style-language/schema/raw/master/csl-citation.json"
ZOTERO_USER = "20592852"
PREF_CHUNK = 255


def rand_id(n=8):
    return "".join(random.choice(string.ascii_letters + string.digits) for _ in range(n))


def api_get(url):
    with urllib.request.urlopen(url, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def csljson(key):
    data = api_get("%s/items/%s?format=csljson" % (B.ZOTERO_API, key))
    if isinstance(data, list):
        data = data[0] if data else {}
    keep = ("id", "type", "title", "author", "issued", "container-title",
            "volume", "issue", "page", "DOI", "publisher", "ISSN")
    return {k: data[k] for k in keep if k in data}


def numeric_ids(keys):
    """Ambil itemID numerik Zotero dari salinan read-only sqlite."""
    src = r"C:\Users\Daffa\Zotero\zotero.sqlite"
    tmp = os.path.join(tempfile.gettempdir(), "zotero_ro_copy.sqlite")
    shutil.copyfile(src, tmp)
    for extra in ("-wal", "-shm"):
        if os.path.exists(src + extra):
            shutil.copyfile(src + extra, tmp + extra)
    import sqlite3
    con = sqlite3.connect(tmp)
    cur = con.cursor()
    out = {}
    for key in keys:
        row = cur.execute("SELECT itemID FROM items WHERE key = ?", (key,)).fetchone()
        if row:
            out[key] = row[0]
    con.close()
    return out


def build_item_map():
    """(penulis pertama, tahun) -> key item Zotero (item Sempro diutamakan)."""
    library = B.api_get(B.ZOTERO_API + "/items?limit=400&format=json")
    sempro = set(i["key"] for i in B.fetch_items(["Sempro"]))
    table = {}
    for it in library:
        d = it["data"]
        if d.get("itemType") != "journalArticle":
            continue
        last = ""
        for c in d.get("creators", []):
            if c.get("creatorType") == "author" and c.get("lastName"):
                last = c["lastName"].lower()
                break
        if not last:
            continue
        table.setdefault((last, B.year_of(it)), []).append(it["key"])
    chosen = {}
    for key, keys in table.items():
        prefer = [k for k in keys if k in sempro]
        chosen[key] = prefer[0] if prefer else keys[0]
    return chosen


NARR_RE = (r"([A-Z][A-Za-z'\-]+(?:\s+(?:dan|&)\s+[A-Z][A-Za-z'\-]+)*"
           r"(?:\s+dkk\.?)?)\s*(\((?:19|20)\d{2}\))")


def find_citations(text):
    """Temukan sitasi dalam satu paragraf (paranthetical & naratif)."""
    out = []
    for m in re.finditer(r"\(([^()]{0,240}?)\)", text):
        content = m.group(1)
        if not re.search(r"(?:19|20)\d{2}", content):
            continue
        segs = []
        for seg in content.split(";"):
            seg = seg.strip()
            ym = re.search(r"\b((?:19|20)\d{2})[a-z]?", seg)
            if not ym:
                continue
            names = B.extract_surnames(seg[:ym.start()])
            if not names:
                continue
            segs.append({"names": names, "year": ym.group(1)})
        if segs:
            out.append({"kind": "paren", "start": m.start(), "end": m.end(), "segs": segs})
    for m in re.finditer(NARR_RE, text):
        names = B.extract_surnames(m.group(1))
        if not names:
            continue
        out.append({"kind": "narr", "start": m.start(2), "end": m.end(2),
                    "names": names,
                    "year": re.search(r"\d{4}", m.group(2)).group(0)})
    out.sort(key=lambda d: d["start"])
    clean, last_end = [], -1
    for c in out:
        if c["start"] >= last_end:
            clean.append(c)
            last_end = c["end"]
    return clean


def run_map(p):
    """Daftar run dalam paragraf beserta offset teks."""
    runs = []
    pos = 0
    for r in p.findall(W + "r"):
        ts = r.findall(W + "t")
        if not ts:
            continue
        txt = "".join(t.text or "" for t in ts)
        runs.append({"el": r, "text": txt, "start": pos, "end": pos + len(txt)})
        pos += len(txt)
    return runs, "".join(r["text"] for r in runs)


def set_run_text(el, text):
    """Isi ulang teks satu run, buang w:t tambahan."""
    ts = el.findall(W + "t")
    if not ts:
        t = etree.SubElement(el, W + "t")
        ts = [t]
    ts[0].text = text
    ts[0].set(XMLNS + "space", "preserve")
    for extra in ts[1:]:
        el.remove(extra)


def mk_run(rpr, kind=None, text=None, instr=None):
    r = etree.Element(W + "r")
    if rpr is not None:
        r.append(copy.deepcopy(rpr))
    if kind:
        fc = etree.SubElement(r, W + "fldChar")
        fc.set(W + "fldCharType", kind)
    if instr is not None:
        it = etree.SubElement(r, W + "instrText")
        it.set(XMLNS + "space", "preserve")
        it.text = instr
    if text is not None:
        t = etree.SubElement(r, W + "t")
        t.set(XMLNS + "space", "preserve")
        t.text = text
    return r


def replace_spans(p, runs, spans):
    """Ganti rentang teks dengan field Word, pertahankan teks lain utuh."""
    if not runs or not spans:
        return False
    parent = runs[0]["el"].getparent()
    insert_at = list(parent).index(runs[0]["el"])
    out = []
    for r in runs:
        seg_start, seg_end = r["start"], r["end"]
        cuts = set([seg_start, seg_end])
        for sp in spans:
            if sp[1] > seg_start and sp[0] < seg_end:
                cuts.add(max(sp[0], seg_start))
                cuts.add(min(sp[1], seg_end))
        cuts = sorted(cuts)
        for a, b in zip(cuts, cuts[1:]):
            if b <= a:
                continue
            covered = None
            for sp in spans:
                if sp[0] < b and sp[1] > a:
                    covered = sp
                    break
            if covered is None:
                out.append(("text", r["el"], r["text"][a - seg_start:b - seg_start]))
            elif a == covered[0]:
                out.append(("field", r["el"], covered))
    for r in runs:
        if r["el"].getparent() is not None:
            r["el"].getparent().remove(r["el"])
    elems = []
    for kind, src, payload in out:
        rpr = src.find(W + "rPr")
        if kind == "text":
            if payload:
                new = copy.deepcopy(src)
                set_run_text(new, payload)
                elems.append(new)
        else:
            instr, visible = payload[2], payload[3]
            elems.append(mk_run(rpr, kind="begin"))
            elems.append(mk_run(rpr, instr=instr))
            elems.append(mk_run(rpr, kind="separate"))
            elems.append(mk_run(rpr, text=visible))
            elems.append(mk_run(rpr, kind="end"))
    for n, node in enumerate(elems):
        parent.insert(insert_at + n, node)
    return True


def citation_code(pairs, visible, suppress=False, numids=None):
    """Kode field untuk satu sitasi (format plugin Zotero untuk Word).

    pairs  : list (key, itemData CSL-JSON)
    numids : key -> itemID numerik Zotero (untuk citationItems[].id)
    """
    numids = numids or {}
    citems = []
    for key, item in pairs:
        entry = {"id": numids.get(key, 0),
                 "uris": [item.get("id") or
                          ("http://zotero.org/users/%s/items/%s" % (ZOTERO_USER, key))],
                 "itemData": item}
        if suppress:
            entry["suppress-author"] = True
        citems.append(entry)
    data = {"citationID": rand_id(),
            "properties": {"formattedCitation": visible, "plainCitation": visible,
                           "noteIndex": 0},
            "citationItems": citems,
            "schema": SCHEMA}
    return " ADDIN ZOTERO_ITEM CSL_CITATION " + json.dumps(data, ensure_ascii=False)


def write_prefs(custom, style_id, session):
    """Tulis preferensi dokumen Zotero (ZOTERO_PREF_1..N, potong 255 karakter)."""
    data = ("<data data-version=\"3\" zotero-version=\"10.0.10\">"
            "<session id=\"%s\"/>" % session +
            "<style id=\"%s\" locale=\"en-US\" hasBibliography=\"1\" " % style_id +
            "bibliographyStyleHasBeenSet=\"0\"/>"
            "<prefs><pref name=\"fieldType\" value=\"Field\"/>"
            "<pref name=\"automaticJournalAbbreviations\" value=\"true\"/>"
            "</prefs></data>")
    chunks = [data[i:i + PREF_CHUNK] for i in range(0, len(data), PREF_CHUNK)]
    props = custom.findall(CUSTNS + "property")
    pref_props = [p for p in props if (p.get("name") or "").startswith("ZOTERO_PREF")]
    pref_props.sort(key=lambda p: p.get("name"))
    for p in pref_props:
        custom.remove(p)
    pid = 2
    for prop in props:
        try:
            pid = max(pid, int(prop.get("pid")) + 1)
        except (TypeError, ValueError):
            pass
    for i, chunk in enumerate(chunks, start=1):
        prop = etree.SubElement(custom, CUSTNS + "property")
        prop.set("fmtid", "{D5CDD505-2E9C-101B-9397-08002B2CF9AE}")
        prop.set("pid", str(pid))
        pid += 1
        prop.set("name", "ZOTERO_PREF_%d" % i)
        v = etree.SubElement(prop, "{http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes}lpwstr")
        v.text = chunk
    return len(chunks)


def build():
    print("Baca naskah sumber...")
    zin = zipfile.ZipFile(SRC)
    doc = etree.fromstring(zin.read("word/document.xml"))
    body = doc.find(W + "body")
    itemmap = build_item_map()
    # data CSL untuk semua item kandidat diambil sekali di awal
    csl = {}
    numids = numeric_ids(sorted(set(itemmap.values())))
    for k in sorted(set(itemmap.values())):
        csl[k] = csljson(k)
    print("  data CSL item: %d" % len(csl))
    used = {}
    n_field = 0
    n_skip = 0
    in_bib = False
    bib_head = None
    for p in list(body.iter(W + "p")):
        runs, txt = run_map(p)
        if not txt.strip():
            continue
        if txt.strip() == "DAFTAR PUSTAKA" and "\t" not in txt:
            in_bib = True
            bib_head = p
            continue
        if in_bib or "\t" in txt:
            continue
        cits = find_citations(txt)
        if not cits:
            continue
        spans = []
        for c in cits:
            pairs = []
            if c["kind"] == "paren":
                for seg in c["segs"]:
                    key = itemmap.get((seg["names"][0].lower(), seg["year"]))
                    if key:
                        pairs.append(key)
                visible = txt[c["start"]:c["end"]]
                suppress = False
            else:
                key = itemmap.get((c["names"][0].lower(), c["year"]))
                visible = txt[c["start"]:c["end"]]
                suppress = True
                if not key:
                    n_skip += 1
                    continue
                pairs.append(key)
            if not pairs:
                n_skip += 1
                continue
            spans.append((c["start"], c["end"], visible, suppress, pairs))
        if not spans:
            continue
        payload = []
        for s, e, visible, suppress, keys in spans:
            instr = citation_code([(k, csl[k]) for k in keys], visible, suppress, numids)
            payload.append((s, e, instr, visible))
            n_field += 1
            for k in keys:
                used[k] = used.get(k, 0) + 1
        replace_spans(p, runs, payload)
    print("  field sitasi dibuat: %d (sitasi tanpa item: %d)" % (n_field, n_skip))
    print("  item berbeda yang disitasi: %d" % len(used))
    # daftar pustaka -> satu field BIBL
    bib_entries = []
    if bib_head is not None:
        sib = bib_head.getnext()
        while sib is not None and sib.tag == W + "p":
            t = "".join(x.text or "" for x in sib.iter(W + "t"))
            if t.strip():
                bib_entries.append(sib)
            sib = sib.getnext()
    print("  entri daftar pustaka: %d" % len(bib_entries))
    if bib_entries:
        first, last = bib_entries[0], bib_entries[-1]
        rpr = None
        for r in first.findall(W + "r"):
            rpr = r.find(W + "rPr")
            if rpr is not None:
                break
        code = json.dumps({"uncited": [], "omitted": [], "custom": []}, ensure_ascii=False)
        instr = " ADDIN ZOTERO_BIBL " + code + " CSL_BIBLIOGRAPHY"
        ppr = first.find(W + "pPr")
        pos = 1 if ppr is not None else 0
        for n, node in enumerate([mk_run(rpr, kind="begin"), mk_run(rpr, instr=instr),
                                 mk_run(rpr, kind="separate")]):
            first.insert(pos + n, node)
        last.append(mk_run(rpr, kind="end"))
    custom = etree.fromstring(zin.read("docProps/custom.xml"))
    npref = write_prefs(custom, STYLE_ID, rand_id(8))
    print("  preferensi dokumen: %d properti, gaya %s" % (npref, STYLE_ID))
    doc_xml = etree.tostring(doc, xml_declaration=True, encoding="UTF-8", standalone=True)
    custom_xml = etree.tostring(custom, xml_declaration=True, encoding="UTF-8", standalone=True)
    tmp = DST + ".tmp"
    zout = zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED)
    for item in zin.infolist():
        if item.filename == "word/document.xml":
            zout.writestr(item, doc_xml)
        elif item.filename == "docProps/custom.xml":
            zout.writestr(item, custom_xml)
        else:
            zout.writestr(item, zin.read(item.filename))
    zout.close()
    zin.close()
    shutil.move(tmp, DST)
    print("  tersimpan: %s" % os.path.basename(DST))
    for key in sorted(used, key=lambda k: k):
        print("    %-10s x%-3d %s" % (key, used[key], csl[key].get("title", "")[:58]))
    return used


if __name__ == "__main__":
    build()