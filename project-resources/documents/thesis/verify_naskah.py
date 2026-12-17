# -*- coding: utf-8 -*-
"""Verifikasi naskah proposal: PDF, gambar tertanam, daftar isi, dan konsistensi label.

Pakai: python verify_naskah.py
"""
import hashlib
import os
import re
import zipfile

import pymupdf

HERE = os.path.dirname(os.path.abspath(__file__))
DOCX = os.path.join(HERE, "_source", "Doc1_BAB1_Zotero_BASE.docx")
PDF = os.path.join(HERE, "_source", "Doc1_BAB1_Zotero_BASE.pdf")
WFDIR = os.path.join(HERE, "wireframes")

doc = pymupdf.open(PDF)
text = "\n".join(p.get_text() for p in doc)
print("PDF      : %d halaman, %d gambar" % (doc.page_count, sum(len(p.get_images(full=True)) for p in doc)))
doc.close()

caps = []
for c in re.findall(r"Gambar 3\.\d+ [^\n]+", text):
    if c not in caps:
        caps.append(c)
gambar = [c for c in caps if re.match(r"Gambar 3\.\d+ ", c)]
print("Gambar   : %d nomor gambar 3.x terdeteksi" % len(gambar))
for c in gambar:
    print("   ", c)

print("Label    : sebutan 'Indeks Materi' di badan = %d (harus 0)"
      % len(re.findall(r"Indeks Materi", text)))

z = zipfile.ZipFile(DOCX)
media = {n: z.read(n) for n in z.namelist() if n.startswith("word/media/")}
hashes = {hashlib.md5(v).hexdigest() for v in media.values()}
pairs = 0
for folder in (HERE, WFDIR):
    for f in os.listdir(folder):
        p = os.path.join(folder, f)
        if os.path.isfile(p) and f.lower().endswith(".png"):
            h = hashlib.md5(open(p, "rb").read()).hexdigest()
            if h in hashes:
                pairs += 1
print("Gambar   : %d berkas PNG lokal terpasang persis di dalam DOCX" % pairs)
z.close()
