"""Sinkronkan nomor halaman pada DAFTAR ISI / DAFTAR TABEL / DAFTAR GAMBAR.

Target utama adalah naskah LIVE (Doc1_BAB1_Zotero_LIVE.docx/pdf). Nomor halaman
di TOC LIVE berada di dalam field Word (`PAGEREF`) yang dibungkus hyperlink,
sedangkan daftar tabel/gambar memakai tab + teks biasa. Skrip ini membaca
keduanya lewat XML sehingga entri di dalam field tidak terlewat.

Cara kerja:
  1. Baca PDF hasil konversi, kumpulkan baris tiap halaman.
  2. Untuk tiap entri daftar, cari halaman yang memuat baris labelnya.
  3. Tulis nomor halaman yang benar ke DOCX (teks cache hasil field atau teks
     biasa setelah tab). Field codes, bookmark, dan Zotero tidak disentuh.

Pakai:
  python sync_daftar_isi.py --check          # cek LIVE, hanya melaporkan selisih
  python sync_daftar_isi.py                  # tulis perbaikan ke LIVE
  python sync_daftar_isi.py --base --check   # mode lama: target _source/BASE
"""
import os
import re
import sys
import zipfile

from lxml import etree

HERE = os.path.dirname(os.path.abspath(__file__))
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
TAB = "\t"

BASE_DOCX = os.path.join(HERE, "_source", "Doc1_BAB1_Zotero_BASE.docx")
BASE_PDF = os.path.join(HERE, "_source", "Doc1_BAB1_Zotero_BASE.pdf")
LIVE_DOCX = os.path.join(HERE, "Doc1_BAB1_Zotero_LIVE.docx")
LIVE_PDF = os.path.join(HERE, "Doc1_BAB1_Zotero_LIVE.pdf")


def norm(s):
    return re.sub(r"\s+", " ", s).strip()


def page_lines(page):
    rows = {}
    for w in page.get_text("words"):
        rows.setdefault(round(w[1] / 3), []).append((w[0], w[4]))
    return [norm(" ".join(t for _, t in sorted(v))) for v in rows.values()]


def build_body(pdf_path):
    import pymupdf
    d = pymupdf.open(pdf_path)
    offset = 0
    for i in range(d.page_count):
        lines = page_lines(d[i])
        if "BAB I" in lines and "PENDAHULUAN" in lines:
            offset = i
            break
    body = {}
    for i in range(offset, d.page_count):
        body[i - offset + 1] = set(page_lines(d[i]))
    d.close()
    return body


def iter_runs(par):
    """Run langsung dan run di dalam hyperlink (tempat hasil PAGEREF TOC)."""
    for child in par:
        if child.tag == W + "r":
            yield child
        elif child.tag == W + "hyperlink":
            for r in child:
                if r.tag == W + "r":
                    yield r


def para_text(par):
    out = []
    for r in iter_runs(par):
        for ch in r:
            if ch.tag == W + "t":
                out.append(ch.text or "")
            elif ch.tag == W + "tab":
                out.append(TAB)
    return "".join(out)


def load_paragraphs(docx_path):
    with zipfile.ZipFile(docx_path) as z:
        root = etree.fromstring(z.read("word/document.xml"))
    return list(root.iter(W + "p"))


def entries(paragraphs):
    out = []
    for i, p in enumerate(paragraphs):
        m = re.match(r"^(.*?)" + TAB + r"(\S+)$", para_text(p))
        if not m:
            continue
        label, page = m.group(1).strip(), m.group(2).strip()
        if re.match(r"^[0-9ivxlc]+$", page) and label:
            out.append((i, label, page, p))
    return out


def set_page(par_el, page_str):
    """Timpa teks nomor halaman pertama setelah tab terakhir di paragraf."""
    seen_tab = False
    for r in iter_runs(par_el):
        for ch in r:
            if ch.tag == W + "tab":
                seen_tab = True
            elif ch.tag == W + "t" and seen_tab:
                ch.text = page_str
                return True
    return False


def main():
    check = "--check" in sys.argv
    use_base = "--base" in sys.argv
    docx_path = BASE_DOCX if use_base else LIVE_DOCX
    pdf_path = BASE_PDF if use_base else LIVE_PDF
    target = "BASE" if use_base else "LIVE"

    body = build_body(pdf_path)
    paragraphs = load_paragraphs(docx_path)
    mismatch = 0
    unresolved = []
    for i, label, page, p in entries(paragraphs):
        if re.match(r"^[ivxlc]+$", page):
            continue
        groups = [g.strip() for g in re.split(TAB + r"|\s{2,}", label) if g.strip()]
        actual = None
        for printed in sorted(body):
            if all(g in body[printed] for g in groups):
                actual = printed
                break
        if actual is None:
            unresolved.append((i, label))
            continue
        if str(actual) != page:
            mismatch += 1
            print("  [%d] %s: %s -> %s" % (i, label[:56], page, actual))
            if not check:
                set_page(p, str(actual))
    if not check and mismatch:
        with zipfile.ZipFile(docx_path) as zin:
            members = [(info, zin.read(info.filename)) for info in zin.infolist()]
        tmp = docx_path + ".tmp"
        with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
            for info, data in members:
                if info.filename == "word/document.xml":
                    data = etree.tostring(paragraphs[0].getroottree(),
                                          xml_declaration=True,
                                          encoding="UTF-8", standalone=True)
                zout.writestr(info, data)
        os.replace(tmp, docx_path)

    print("target %s | entri daftar: %d | selisih: %d | belum ketemu: %s"
          % (target, len(entries(paragraphs)), mismatch,
             unresolved if unresolved else "tidak ada"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
