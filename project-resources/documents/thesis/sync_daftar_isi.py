"""Sinkronkan nomor halaman pada DAFTAR ISI / DAFTAR TABEL / DAFTAR GAMBAR.

Nomor halaman di naskah ini bukan field Word, melainkan teks biasa, jadi harus
disinkronkan manual setelah isi berubah. Cara kerja:
  1. Baca PDF hasil konversi, kumpulkan baris tiap halaman.
  2. Untuk tiap entri daftar, cari halaman yang memuat baris labelnya.
  3. Tulis nomor halaman yang benar ke DOCX.

Pakai:
  python sync_daftar_isi.py           # tulis nomor halaman yang benar
  python sync_daftar_isi.py --check   # hanya melaporkan selisih
"""
import re
import sys

from docx import Document
from docx.oxml.ns import qn

HERE = __import__("os").path.dirname(__import__("os").path.abspath(__file__))
DOCX = HERE + chr(92) + "_source" + chr(92) + "Doc1_BAB1_Zotero_BASE.docx"
PDF = HERE + chr(92) + "_source" + chr(92) + "Doc1_BAB1_Zotero_BASE.pdf"
TAB = chr(9)


def norm(s):
    return re.sub(r"\s+", " ", s).strip()


def page_lines(page):
    rows = {}
    for w in page.get_text("words"):
        rows.setdefault(round(w[1] / 3), []).append((w[0], w[4]))
    return [norm(" ".join(t for _, t in sorted(v))) for v in rows.values()]


def build_body():
    import pymupdf
    d = pymupdf.open(PDF)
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


def entries(doc):
    out = []
    for i, p in enumerate(doc.paragraphs):
        m = re.match(r"^(.*?)" + TAB + r"(\S+)$", p.text)
        if not m:
            continue
        label, page = m.group(1).strip(), m.group(2).strip()
        if re.match(r"^[0-9ivxlc]+$", page) and label:
            out.append((i, label, page, p))
    return out


def set_page(par_el, page_str):
    runs = par_el.findall(qn("w:r"))
    last_tab = None
    for r in runs:
        for ch in r:
            if ch.tag == qn("w:tab"):
                last_tab = (r, ch)
    if last_tab is None:
        return False
    r = last_tab[0]
    kids = list(r)
    idx = kids.index(last_tab[1])
    for ch in kids[idx + 1:]:
        if ch.tag == qn("w:t"):
            ch.text = page_str
            return True
    return False


def main():
    check = "--check" in sys.argv
    body = build_body()
    doc = Document(DOCX)
    mismatch = 0
    unresolved = []
    for i, label, page, p in entries(doc):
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
                set_page(p._p, str(actual))
    if not check:
        doc.save(DOCX)
    print("entri daftar: %d | selisih: %d | belum ketemu: %s"
          % (len(entries(Document(DOCX))), mismatch,
             unresolved if unresolved else "tidak ada"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
