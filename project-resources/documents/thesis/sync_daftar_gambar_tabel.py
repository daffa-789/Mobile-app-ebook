# -*- coding: utf-8 -*-
r"""Sinkronkan nomor halaman DAFTAR TABEL / DAFTAR GAMBAR dengan PDF aktual.

Cara kerja:
  1. Baca caption di badan DOCX (paragraf diawali "Gambar x.y " / "Tabel x.y ").
  2. Cari caption itu di PDF hasil konversi, mulai dari halaman BAB I.
  3. Tulis nomor halaman cetak yang benar ke entri daftar (teks biasa + tab).

Sejak 19 Des 2026 caption dan daftar sudah memakai field Word native
(SEQ + TOC \c "Gambar"/"Tabel") lewat `convert_caption_fields.py`. Skrip ini
tetap dipakai sebagai pemeriksa independen: ia membaca teks caption hasil
field dan nomor halaman di PDF, lalu membandingkannya dengan entri daftar.
Jalankan setelah PDF LIVE dibangun ulang.

Pakai (dari folder thesis):
  "$TENCENT_DOCX_PYTHON" sync_daftar_gambar_tabel.py --check
  "$TENCENT_DOCX_PYTHON" sync_daftar_gambar_tabel.py            # tulis perbaikan
  "$TENCENT_DOCX_PYTHON" sync_daftar_gambar_tabel.py --check --file-id <id>

Catatan: `python` di PATH harus punya pymupdf; skrip ini memanggilnya untuk
ekstraksi teks halaman karena venv tencent-docx tidak memasang pymupdf.
"""
import json
import os
import re
import subprocess
import sys
import tempfile

from tencent_docx import Document

HERE = os.path.dirname(os.path.abspath(__file__))
DOCX = os.path.join(HERE, "Doc1_BAB1_Zotero_LIVE.docx")
PDF = os.path.join(HERE, "Doc1_BAB1_Zotero_LIVE.pdf")
TAB = "\t"

HELPER = r'''
import json, re, sys, pymupdf
d = pymupdf.open(sys.argv[1])
def norm(s):
    return re.sub(r"\s+", " ", s).strip()
pages = [norm(d[i].get_text()) for i in range(d.page_count)]
offset = None
for i in range(d.page_count):
    lines = [norm(x) for x in d[i].get_text().splitlines()]
    if "BAB I" in lines and "PENDAHULUAN" in lines:
        offset = i
        break
json.dump({"offset": offset, "pages": pages}, open(sys.argv[2], "w", encoding="utf-8"))
'''


def page_map():
    fd, tmp = tempfile.mkstemp(suffix=".json")
    os.close(fd)
    try:
        subprocess.run(["python", "-c", HELPER, PDF, tmp], check=True)
        with open(tmp, encoding="utf-8") as fh:
            return json.load(fh)
    finally:
        os.unlink(tmp)


def norm(s):
    return re.sub(r"\s+", " ", s).strip()


def find_heading(items, name):
    hits = [i for i, o in enumerate(items) if (getattr(o, "text", "") or "").strip() == name]
    return hits[-1] if hits else None


def main():
    check = "--check" in sys.argv
    file_id = None
    if "--file-id" in sys.argv:
        file_id = sys.argv[sys.argv.index("--file-id") + 1]
    doc = Document(file_id=file_id) if file_id else Document(DOCX)
    items = list(doc.iter_inner_content())
    texts = [(getattr(o, "text", "") or "").strip() for o in items]

    t_head = find_heading(items, "DAFTAR TABEL")
    g_head = find_heading(items, "DAFTAR GAMBAR")
    if t_head is None or g_head is None or t_head >= g_head:
        print("gagal: heading DAFTAR TABEL / DAFTAR GAMBAR tidak ditemukan")
        return 1

    # Heading berikutnya setelah daftar gambar = awal badan naskah.
    body_start = g_head + 1
    for i in range(g_head + 1, len(items)):
        if texts[i] in ("BAB I", "BAB II", "BAB III") and len(texts[i]) < 12:
            body_start = i
            break

    captions = {}
    for i in range(body_start, len(items)):
        m = re.match(r"^((?:Gambar|Tabel) \d+\.\d+ .+)$", texts[i])
        if m:
            captions[m.group(1)] = i

    entries = []
    for i in range(t_head + 1, body_start):
        m = re.match(r"^(.*?)" + TAB + r"(\S+)$", texts[i])
        if m and m.group(1).strip().startswith(("Gambar ", "Tabel ")):
            entries.append((i, m.group(1).strip(), m.group(2).strip()))

    data = page_map()
    offset = data["offset"]
    if offset is None:
        print("gagal: halaman BAB I tidak ditemukan di PDF")
        return 1

    mismatch = 0
    unresolved = []
    for i, label, page in entries:
        if label not in captions:
            unresolved.append((i, label))
            continue
        hits = [j + 1 for j in range(offset, len(data["pages"]))
                if norm(label) in data["pages"][j]]
        if not hits:
            unresolved.append((i, label))
            continue
        actual = hits[0] - offset
        if str(actual) != page:
            mismatch += 1
            print("  [%d] %s: %s -> %s" % (i, label[:58], page, actual))
            if not check:
                runs = items[i].runs
                if runs:
                    runs[0].text = "%s%s%s" % (label, TAB, actual)

    if not check and mismatch:
        doc.save()
    print("entri daftar: %d | caption badan: %d | selisih: %d | belum ketemu: %s"
          % (len(entries), len(captions), mismatch, unresolved if unresolved else "tidak ada"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
