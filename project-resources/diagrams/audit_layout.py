# -*- coding: utf-8 -*-
"""Audit tumpang tindih PARSIAL (bukan Containment) pada halaman wireframe.

Kotak induk yang memuat elemen anak memang tumpang tindih penuh; itu bukan
bug. Yang dicari adalah dua elemen yang saling menimpa sebagian.
"""
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
MASTER = os.path.join(HERE, "Mobile-app-ebook.drawio")
src = open(MASTER, encoding="utf-8").read()
pages = re.findall(r'<diagram id="([^"]+)" name="([^"]+)">(.*?)</diagram>', src, re.S)

PHONES = {"wf-m-beranda": (40, 78, 340, 700), "wf-m-cari": (40, 78, 340, 700),
          "wf-m-pdf": (40, 78, 340, 700), "wf-m-teks": (40, 78, 340, 700),
          "wf-m-kalender": (40, 78, 340, 700), "wf-m-pro": (40, 78, 340, 700),
          "wf-m-profil": (40, 78, 340, 700), "wf-m-masuk": (40, 78, 340, 700)}


def boxes(body):
    out = []
    for m in re.finditer(
            r'<mxCell id="([^"]+)" value="([^"]*)" style="([^"]*)"[^>]*>s*'
            r'<mxGeometry x="([-\d.]+)" y="([-\d.]+)" width="([-\d.]+)" height="([-\d.]+)"',
            body, re.S):
        cid, val, style, x, y, w, h = m.groups()
        if "fillColor=none" in style or "text;" in style:
            continue
        out.append((cid, val[:30], float(x), float(y), float(w), float(h)))
    return out


def inter(a, b):
    ax, ay, aw, ah = a[2], a[3], a[4], a[5]
    bx, by, bw, bh = b[2], b[3], b[4], b[5]
    ix = max(0.0, min(ax + aw, bx + bw) - max(ax, bx))
    iy = max(0.0, min(ay + ah, by + bh) - max(ay, by))
    return ix * iy


bugs = 0
for pid, name, body in pages:
    if not (pid.startswith("wf-") or pid.startswith("adm-")):
        continue
    bs = boxes(body)
    flags = []
    for i in range(len(bs)):
        for j in range(i + 1, len(bs)):
            a, b = bs[i], bs[j]
            ov = inter(a, b)
            if ov <= 0:
                continue
            small = min(a[4] * a[5], b[4] * b[5])
            if small <= 0:
                continue
            ratio = ov / small
            if ratio > 0.25 and ratio < 0.95:
                flags.append("   %-14s %-28s X %-14s %-28s %d%%" %
                             (a[0], a[1], b[0], b[1], round(ratio * 100)))
    # keluar dari bingkai telepon?
    if pid in PHONES:
        px, py, pw, ph = PHONES[pid]
        for e in bs:
            if e[2] >= px and e[2] < px + pw and e[3] >= py and e[3] < py + ph:
                if e[2] + e[4] > px + pw + 1 or e[3] + e[5] > py + ph + 1:
                    flags.append("   KELUAR bingkai: %s %s (%.0f,%.0f %.0fx%.0f)"
                                 % (e[0], e[1], e[2], e[3], e[4], e[5]))
    if flags:
        bugs += len(flags)
        print("%s (%s):" % (pid, name))
        for fl in flags:
            print(fl)
print("total temuan:", bugs)
