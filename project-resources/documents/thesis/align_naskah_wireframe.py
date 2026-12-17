# -*- coding: utf-8 -*-
"""Selaraskan naskah dengan wireframe terbaru.

Wireframe baru mengikuti kode aplikasi, dan aplikasi tidak lagi memiliki tab
Indeks Materi (dihapus 11 Des 2026 karena pencarian kata sudah memberi
cuplikan bersorotan). Klaim tab tersebut pada naskah diselaraskan, dan
judul Gambar 3.11 disesuaikan dengan isi gambarnya.
"""
from docx import Document

DOCX = (r"E:\Wahidiyah Book Mobile app\project-resources\documents\thesis"
        + chr(92) + "_source" + chr(92) + "Doc1_BAB1_Zotero_BASE.docx")

EDITS = [
    ("Wireframe antarmuka aplikasi mobile",
     "Rangkaian alur utama aplikasi Wahidiyah Book"),
    ("Wireframe tampilan layar pembaca dokumen dan Indeks Materi",
     "Wireframe tampilan layar pembaca dokumen DOCX dan TXT"),
    ("5. Aplikasi menampilkan tab Indeks Materi tiap buku berisi daftar istilah hasil "
     "pengindeksan beserta penanda nomor halaman yang dapat diketuk langsung menuju "
     "halaman terkait.",
     "5. Indeks materi tiap buku tersimpan pada server dan disajikan lewat daftar hasil "
     "pencarian, sehingga setiap istilah hasil pengindeksan dapat diketuk untuk melompat "
     "langsung ke nomor halaman terkait."),
    ("pencarian kata/kalimat bersorotan kuning, dan indeks materi.",
     "pencarian kata/kalimat bersorotan kuning berbasis indeks materi."),
    ("tab indeks materi dengan chip halaman",
     "daftar hasil pencarian per buku dengan penanda nomor halaman"),
    ("dan tab Indeks Materi melalui komponen React Native",
     "dan daftar hasil pencarian per buku melalui komponen React Native"),
    ("serta blok opt pengambilan daftar istilah terurut pada tab Indeks Materi.",
     "serta blok opt penyajian daftar hasil pencarian beserta nomor halaman tujuan."),
    ("serta menggunakan tab Indeks Materi untuk melompat ke halaman tertentu.",
     "serta memilih salah satu hasil pencarian untuk melompat ke halaman tertentu."),
]


def replace_text(par, old, new):
    runs = par.runs
    texts = [r.text for r in runs]
    full = "".join(texts)
    if old not in full:
        return False
    start = full.index(old)
    end = start + len(old)
    bounds, pos = [], 0
    for t in texts:
        bounds.append((pos, pos + len(t)))
        pos += len(t)
    si = next(i for i, (a, b) in enumerate(bounds) if a <= start < b or (a == b and a == start))
    ei = next(i for i, (a, b) in enumerate(bounds) if a < end <= b)
    if si == ei:
        a, _ = bounds[si]
        s = texts[si]
        runs[si].text = s[: start - a] + new + s[end - a:]
    else:
        a = bounds[si][0]
        runs[si].text = texts[si][: start - a] + new
        for i in range(si + 1, ei):
            runs[i].text = ""
        runs[ei].text = texts[ei][end - bounds[ei][0]:]
    return True


doc = Document(DOCX)
hits = {old: 0 for old, _ in EDITS}
for par in doc.paragraphs:
    for old, new in EDITS:
        while old in par.text:
            if not replace_text(par, old, new):
                break
            hits[old] += 1
for old, new in EDITS:
    print("%-2d x %s" % (hits[old], old[:70]))
doc.save(DOCX)
print("OK  naskah disimpan")
