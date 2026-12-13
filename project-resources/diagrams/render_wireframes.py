# -*- coding: utf-8 -*-
"""Render halaman wireframe dari master drawio menjadi PNG."""
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MASTER = os.path.join(HERE, "Mobile-app-ebook.drawio")
OUTDIR = os.path.join(os.path.dirname(HERE), "documents", "thesis", "wireframes")
DRAWIO = r"C:\Program Files\draw.io\draw.io.exe"

TARGETS = [
    ("wf-mobile", "wf-mobile.png"),
    ("wf-landing", "wf-landing.png"),
    ("adm-dashboard", "wf-admin-dashboard.png"),
    ("adm-buku", "wf-admin-buku.png"),
    ("adm-pengguna", "wf-admin-pengguna.png"),
    ("adm-agenda", "wf-admin-agenda.png"),
    ("adm-log", "wf-admin-log.png"),
    ("adm-dialog", "wf-admin-unggah.png"),
    ("wf-m-beranda", "wf-m-beranda.png"),
    ("wf-m-cari", "wf-m-cari.png"),
    ("wf-m-pdf", "wf-m-pdf.png"),
    ("wf-m-teks", "wf-m-teks.png"),
    ("wf-m-kalender", "wf-m-kalender.png"),
    ("wf-m-pro", "wf-m-pro.png"),
    ("wf-m-profil", "wf-m-profil.png"),
    ("wf-m-masuk", "wf-m-masuk.png"),
]

src = open(MASTER, encoding="utf-8").read()
order = re.findall(r'<diagram id="([^"]+)" name="([^"]+)"', src)
index = {pid: i + 1 for i, (pid, name) in enumerate(order)}
print("total halaman master:", len(order))
missing = [pid for pid, _ in TARGETS if pid not in index]
if missing:
    print("HILANG:", missing)
    sys.exit(1)

os.makedirs(OUTDIR, exist_ok=True)
for pid, fname in TARGETS:
    out = os.path.join(OUTDIR, fname)
    cmd = [DRAWIO, "-x", "-f", "png", "--scale", "2", "-b", "20",
           "--page-index", str(index[pid]), "-o", out, MASTER]
    res = subprocess.run(cmd, capture_output=True, text=True)
    size = os.path.getsize(out) if os.path.exists(out) else -1
    print("%-14s ->%-24s idx %2d  %8d byte  rc=%s" % (pid, fname, index[pid], size, res.returncode))
    if res.returncode != 0:
        print((res.stdout or "")[-400:], (res.stderr or "")[-400:])
