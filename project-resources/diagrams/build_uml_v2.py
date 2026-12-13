# -*- coding: utf-8 -*-
"""
Generator draw.io v2 untuk paket UML Wahidiyah Book.

Perbedaan utama dengan generator lama (build_uml_full_drawio.py):
  * setiap konektor memakai source/target nyata sehingga draw.io merutekan
    garis secara ortogonal dan menempel pada sisi bentuk (tidak ada garis
    yang menembus kotak lain karena titik akhir dihitung, bukan ditebak);
  * lebar/tinggi setiap bentuk dihitung dari metrik teks, bukan angka tetap,
    sehingga label tidak pernah keluar dari bentuknya;
  * tata letak per halaman disusun pada grid baris/kolom dengan koridor
    (gutter) khusus untuk garis, sehingga tidak ada bentuk yang bertumpuk.

Jalankan:  python build_uml_v2.py
Hasil   :  Mobile-app-ebook.drawio  (8 halaman)
"""

import os
import math

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "Mobile-app-ebook.drawio")

# ----------------------------------------------------------------- palette
BLUE = "#2E5C8A"
BLUE_SOFT = "#E8F0F8"
TEAL = "#0F766E"
TEAL_SOFT = "#D7F0EC"
AMBER = "#B45309"
AMBER_SOFT = "#FEF3C7"
RED = "#B91C1C"
RED_SOFT = "#FEE2E2"
GREY = "#6B7280"
GREY_SOFT = "#F3F4F6"
LINE = "#94A3B8"
INK = "#1F3140"
MUTED = "#5A6672"
FONT = "Segoe UI"

# --------------------------------------------------------------- text metrics
_NARROW = set("ilj|!.,:;'`")
_TINY = set("ftr()[]{}-/\\\"*")
_WIDE = set("mw")
_CAPS_WIDE = set("MW")


def tw(text, size, bold=False):
    """Perkiraan lebar teks (px) untuk Segoe UI."""
    total = 0.0
    for ch in text:
        if ch == " ":
            f = 0.26
        elif ch in _NARROW:
            f = 0.29
        elif ch in _TINY:
            f = 0.37
        elif ch in _CAPS_WIDE:
            f = 0.92
        elif ch in _WIDE:
            f = 0.82
        elif ch.isdigit():
            f = 0.57
        elif ch.isupper():
            f = 0.65
        elif ch.islower():
            f = 0.53
        else:
            f = 0.58
        total += f
    if bold:
        total *= 1.06
    return total * size * 1.03


def wrap(text, maxw, size, bold=False):
    """Pecah teks menjadi baris yang muat pada maxw px."""
    words = text.split()
    lines, cur = [], ""
    for w in words:
        cand = (cur + " " + w).strip()
        if tw(cand, size, bold) <= maxw or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def lines_w(lines, size, bold=False):
    return max((tw(l, size, bold) for l in lines), default=0)


# ------------------------------------------------------------------- document
def esc(s):
    return (str(s).replace("&", "&amp;").replace("<", "&lt;")
            .replace(">", "&gt;").replace('"', "&quot;"))


class Page:
    def __init__(self, pid, name, bg="#FFFFFF"):
        self.pid = pid
        self.name = name
        self.bg = bg
        self.cells = []
        self._n = 0
        self.maxx = 0.0
        self.maxy = 0.0

    def nid(self, pre="c"):
        self._n += 1
        return "%s%d" % (pre, self._n)

    def _track(self, x, y, w, h):
        self.maxx = max(self.maxx, x + w)
        self.maxy = max(self.maxy, y + h)

    # ---- primitives -------------------------------------------------------
    def vertex(self, value, style, x, y, w, h, cid=None):
        cid = cid or self.nid()
        self.cells.append(
            '        <mxCell id="%s" value="%s" style="%s" vertex="1" parent="1">'
            '<mxGeometry x="%.1f" y="%.1f" width="%.1f" height="%.1f" as="geometry"/></mxCell>'
            % (cid, esc(value), style, x, y, w, h))
        self._track(x, y, w, h)
        return cid

    def edge(self, value, style, src, tgt, pts=None, cid=None):
        cid = cid or self.nid("e")
        if pts:
            arr = "".join('<mxPoint x="%.1f" y="%.1f"/>' % (p[0], p[1]) for p in pts)
            geo = ('<mxGeometry relative="1" as="geometry">'
                   '<Array as="points">%s</Array></mxGeometry>' % arr)
        else:
            geo = '<mxGeometry relative="1" as="geometry"/>'
        self.cells.append(
            '        <mxCell id="%s" value="%s" style="%s" edge="1" parent="1" '
            'source="%s" target="%s">%s</mxCell>'
            % (cid, esc(value), style, src, tgt, geo))
        return cid

    # ---- text -------------------------------------------------------------
    def title(self, text, sub=None, w=1200, y=22):
        self.vertex("<b>%s</b>" % text,
                    "text;html=1;align=center;verticalAlign=middle;fontFamily=%s;"
                    "fontSize=20;fontColor=%s;fillColor=none;strokeColor=none;" % (FONT, INK),
                    40, y, w, 30)
        if sub:
            self.vertex(sub,
                        "text;html=1;align=center;verticalAlign=middle;fontFamily=%s;"
                        "fontSize=11;fontColor=%s;fillColor=none;strokeColor=none;" % (FONT, MUTED),
                        40, y + 32, w, 20)
        self.vertex("", "rounded=0;html=1;fillColor=%s;strokeColor=none;" % BLUE,
                    w / 2 + 40 - 34, y + 62, 68, 3)
        return y + 84

    def note(self, text, w=1200, y=0, size=9):
        lines = wrap(text, w - 80, size)
        h = len(lines) * (size + 5) + 8
        self.vertex("<br>".join(esc(l) for l in lines),
                    "text;html=1;align=center;verticalAlign=top;fontFamily=%s;"
                    "fontSize=%d;fontColor=%s;fillColor=none;strokeColor=none;"
                    "whiteSpace=wrap;" % (FONT, size, MUTED),
                    40, y, w, h)
        return h

    # ---- shapes -----------------------------------------------------------
    def rect(self, text, x, y, w, h, fill=BLUE_SOFT, stroke=BLUE, size=10,
             bold=False, arc=8, sw=1.2, cid=None):
        lines = []
        if text:
            for seg in text.split("\n"):
                lines.extend(wrap(seg, w - 18, size, bold) if seg else [""])
        style = ("rounded=1;arcSize=%d;whiteSpace=wrap;html=1;fillColor=%s;strokeColor=%s;"
                 "strokeWidth=%.1f;fontFamily=%s;fontSize=%d;fontColor=%s;%s"
                 % (arc, fill, stroke, sw, FONT, size, INK,
                    "fontStyle=1;" if bold else ""))
        return self.vertex("<br>".join(esc(l) for l in lines) if lines else "", style, x, y, w, h, cid=cid)

    def ellipse(self, text, x, y, w, h, fill=BLUE_SOFT, stroke=BLUE, size=11, bold=False, cid=None):
        lines = wrap(text, w - 34, size, bold)
        style = ("ellipse;whiteSpace=wrap;html=1;fillColor=%s;strokeColor=%s;strokeWidth=1.2;"
                 "fontFamily=%s;fontSize=%d;fontColor=%s;%s"
                 % (fill, stroke, FONT, size, INK, "fontStyle=1;" if bold else ""))
        return self.vertex("<br>".join(esc(l) for l in lines), style, x, y, w, h, cid=cid)

    def diamond(self, text, x, y, w, h, fill=AMBER_SOFT, stroke=AMBER, size=10, cid=None):
        lines = wrap(text, w * 0.60, size)
        style = ("rhombus;whiteSpace=wrap;html=1;fillColor=%s;strokeColor=%s;strokeWidth=1.2;"
                 "fontFamily=%s;fontSize=%d;fontColor=%s;" % (fill, stroke, FONT, size, INK))
        return self.vertex("<br>".join(esc(l) for l in lines), style, x, y, w, h, cid=cid)

    def cylinder(self, text, x, y, w, h, fill=AMBER_SOFT, stroke=AMBER, size=10, cid=None):
        lines = []
        for seg in text.split("\n"):
            lines.extend(wrap(seg, w - 20, size) if seg else [""])
        style = ("shape=cylinder3;boundedLbl=1;backgroundOutline=1;size=10;html=1;"
                 "whiteSpace=wrap;fillColor=%s;strokeColor=%s;strokeWidth=1.2;"
                 "fontFamily=%s;fontSize=%d;fontColor=%s;" % (fill, stroke, FONT, size, INK))
        return self.vertex("<br>".join(esc(l) for l in lines), style, x, y, w, h, cid=cid)

    def actor(self, label, x, y, hollow=False, fill=BLUE_SOFT, stroke=BLUE, size=10.5, cid=None):
        style = ("shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;"
                 "outlineConnect=0;fillColor=%s;strokeColor=%s;strokeWidth=1.4;"
                 "fontFamily=%s;fontSize=%s;fontColor=%s;fontStyle=1;"
                 % (fill, stroke, FONT, size, INK))
        cid = self.vertex("", style, x, y, 26, 52, cid=cid)
        lw = max(tw(label, size, True) + 16, 70)
        self.vertex("<b>%s</b>" % esc(label),
                    "text;html=1;align=center;verticalAlign=top;fontFamily=%s;fontSize=%s;"
                    "fontColor=%s;fillColor=none;strokeColor=none;" % (FONT, size, INK),
                    x + 13 - lw / 2, y + 54, lw, 16)
        return cid

    def container(self, label, x, y, w, h, stroke=LINE, fill="none", size=10,
                  dashed=True, start=24, sub=None):
        style = ("swimlane;startSize=%d;html=1;whiteSpace=wrap;fillColor=%s;"
                 "swimlaneFillColor=none;strokeColor=%s;strokeWidth=1.2;fontFamily=%s;"
                 "fontSize=%d;fontColor=%s;fontStyle=1;%s"
                 % (start, fill, stroke, FONT, size, INK, "dashed=1;" if dashed else ""))
        cid = self.vertex("<b>%s</b>" % esc(label) if label else "", style, x, y, w, h)
        if sub:
            self.vertex(sub,
                        "text;html=1;align=center;verticalAlign=top;fontFamily=%s;fontSize=9;"
                        "fontColor=%s;fillColor=none;strokeColor=none;" % (FONT, MUTED),
                        x, y + start + 2, w, 14)
        self._track(x, y, w, h)
        return cid

    def badge(self, text, x, y, w, h, fill, stroke, size=9):
        return self.rect(text, x, y, w, h, fill=fill, stroke=stroke, size=size, arc=6, sw=1)


# ---------------------------------------------------------------- edge styles
def st_plain(color=LINE, width=1.2):
    return ("edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;"
            "html=1;endArrow=none;endFill=0;strokeColor=%s;strokeWidth=%.1f;" % (color, width))


def st_assoc(color=LINE, width=1.2):
    return ("edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=open;endFill=0;"
            "endSize=6;strokeColor=%s;strokeWidth=%.1f;" % (color, width))


def st_nav(color=LINE, width=1.2):
    return ("edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=open;endFill=0;"
            "endSize=7;strokeColor=%s;strokeWidth=%.1f;" % (color, width))


def st_dep(color=GREY, width=1.1):
    return ("edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=open;endFill=0;"
            "endSize=7;dashed=1;dashPattern=6 4;strokeColor=%s;strokeWidth=%.1f;" % (color, width))


def st_gen(color=LINE, width=1.2):
    return ("edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=block;endFill=0;"
            "endSize=11;strokeColor=%s;strokeWidth=%.1f;" % (color, width))


def st_flow(color="#546E7A", width=1.2, open_arrow=True):
    a = "endArrow=open;endFill=0;endSize=8;" if open_arrow else "endArrow=block;endFill=1;"
    return ("edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;%s"
            "strokeColor=%s;strokeWidth=%.1f;" % (a, color, width))


def st_msg(color=INK, width=1.1, dashed=False):
    return ("html=1;endArrow=block;endFill=1;endSize=7;strokeColor=%s;strokeWidth=%.1f;"
            "%s" % (color, width, "dashed=1;dashPattern=6 4;" if dashed else ""))


def lbl(color=INK, size=9, bg="#FFFFFF"):
    return ("labelBackgroundColor=%s;fontFamily=%s;fontSize=%d;fontColor=%s;"
            "align=center;verticalAlign=middle;" % (bg, FONT, size, color))


def port(exit_=None, entry=None):
    s = ""
    if exit_:
        s += "exitX=%.3f;exitY=%.3f;exitDx=0;exitDy=0;" % exit_
    if entry:
        s += "entryX=%.3f;entryY=%.3f;entryDx=0;entryDy=0;" % entry
    return s


E = {"L": (0.0, 0.5), "R": (1.0, 0.5), "T": (0.5, 0.0), "B": (0.5, 1.0)}


# ============================================================== 1. USE CASE
def page_use_case():
    W = 1360
    p = Page("use-case-diagram", "Use Case Diagram")
    y0 = p.title("Use Case Diagram (Rancangan) — Wahidiyah Book",
                 "Enam aktor (4 manusia, 2 sistem) · empat modul sistem · 19 use case · "
                 "asosiasi tanpa mata panah, «include»/«extend» putus-putus, generalisasi segitiga kosong — UML 2.5.1. Rancangan proposal: Gambar 3.3.",
                 w=W)

    A_X, A_W = 330, 380
    B_X, B_W = 800, 390
    EW = 290
    ROW = 60

    def rows(by, n):
        return [by + 44 + i * ROW for i in range(n)]

    def hgt(n):
        return 44 + n * ROW - 10 + 18

    g1 = (A_X, 140, 3)
    g2 = (A_X, 450, 4)
    g3 = (B_X, 130, 6)
    g4 = (B_X, 570, 6)

    p.container("Modul Katalog & Agenda", A_X, g1[1], A_W, hgt(3), stroke=BLUE)
    p.container("Modul Akun", A_X, g2[1], A_W, hgt(4), stroke=BLUE)
    p.container("Modul Baca, Cari & Pro", B_X, g3[1], B_W, hgt(6), stroke=AMBER)
    p.container("Modul Administrasi", B_X, g4[1], B_W, hgt(6), stroke=TEAL)

    UC = [
        ("uc01", "UC-01: Melihat daftar dan detail buku Wahidiyah", g1, 0, BLUE_SOFT, BLUE),
        ("uc02", "UC-02: Mencari judul dan isi buku", g1, 1, BLUE_SOFT, BLUE),
        ("uc03", "UC-03: Melihat agenda kegiatan", g1, 2, BLUE_SOFT, BLUE),
        ("uc04", "UC-04: Mendaftar akun", g2, 0, BLUE_SOFT, BLUE),
        ("uc05", "UC-05: Masuk ke aplikasi", g2, 1, BLUE_SOFT, BLUE),
        ("uc06", "UC-06: Mereset kata sandi via WhatsApp", g2, 2, BLUE_SOFT, BLUE),
        ("uc11", "UC-11: Mengelola profil dan kata sandi", g2, 3, BLUE_SOFT, BLUE),
        ("uc07", "UC-07: Membaca buku (PDF/DOCX/TXT)", g3, 0, AMBER_SOFT, AMBER),
        ("uc17", "UC-17: Mencari kata & sorotan kuning dalam buku", g3, 1, AMBER_SOFT, AMBER),
        ("uc18", "UC-18: Melihat daftar indeks materi", g3, 2, AMBER_SOFT, AMBER),
        ("uc08", "UC-08: Berlangganan Pro via QRIS", g3, 3, AMBER_SOFT, AMBER),
        ("uc09", "UC-09: Memeriksa status pembayaran", g3, 4, AMBER_SOFT, AMBER),
        ("uc10", "UC-10: Melihat riwayat langganan", g3, 5, AMBER_SOFT, AMBER),
        ("uc12", "UC-12: Mengunggah dan menerbitkan buku", g4, 0, TEAL_SOFT, TEAL),
        ("uc19", "UC-19: Membangun indeks materi buku", g4, 1, TEAL_SOFT, TEAL),
        ("uc13", "UC-13: Mengelola agenda kegiatan", g4, 2, TEAL_SOFT, TEAL),
        ("uc14", "UC-14: Memverifikasi transaksi", g4, 3, TEAL_SOFT, TEAL),
        ("uc15", "UC-15: Memantau statistik dan log", g4, 4, TEAL_SOFT, TEAL),
        ("uc16", "UC-16: Menerima notifikasi pembayaran", g4, 5, TEAL_SOFT, TEAL),
    ]
    geo = {}
    for cid, text, g, i, fill, stroke in UC:
        x = g[0] + 20
        y = rows(g[1], g[2])[i]
        p.ellipse(text, x, y, EW, 48, fill=fill, stroke=stroke, size=10.5, cid=cid)
        geo[cid] = (x, y, EW, 48)

    # ---------------- aktor
    a_tamu = p.actor("Tamu", 64, 190)
    a_peng = p.actor("Pengguna Terdaftar", 64, 450)
    a_pro = p.actor("Pelanggan Pro", 64, 720)
    a_goog = p.actor("Google Identity", 64, 610, hollow=True, fill="#FFFFFF", stroke=GREY)
    a_adm = p.actor("Admin / Pengelola", 1268, 660)
    a_mt = p.actor("Midtrans Core API", 1268, 900, hollow=True, fill="#FFFFFF", stroke=GREY)

    # generalisasi aktor: Tamu <- Pengguna <- Pro (koridor x=14 bebas label aktor)
    p.edge("", st_gen(GREY) + port((0.0, 0.5), (0.0, 0.5)) + "endSize=10;",
           a_peng, a_tamu, [(14, 476), (14, 216)])
    p.edge("", st_gen(GREY) + port((0.0, 0.5), (0.0, 0.5)) + "endSize=10;",
           a_pro, a_peng, [(14, 746), (14, 476)])

    # ---------------- asosiasi (tanpa mata panah)
    def assoc(a, uc, entry=0.5, pts=None):
        p.edge("", st_plain() + port(E["R"], (0.0, entry)), a, uc, pts)

    # Tamu: UC-01, UC-03, UC-04, UC-05 lewat koridor x=244
    assoc(a_tamu, "uc01", 0.42, [(244, 216), (244, geo["uc01"][1] + 20)])
    for cid in ("uc03", "uc04", "uc05"):
        y = geo[cid][1] + 24
        assoc(a_tamu, cid, 0.38 if cid == "uc05" else 0.5, [(244, 216), (244, y)])

    # Pengguna: UC-02, UC-06, UC-11 lewat koridor x=264
    assoc(a_peng, "uc02", 0.5, [(264, 476), (264, geo["uc02"][1] + 24)])
    for cid in ("uc06", "uc11"):
        y = geo[cid][1] + 24
        assoc(a_peng, cid, 0.5, [(264, 476), (264, y)])

    # Pengguna -> UC-07/17/18/08/10 (kolom B) lewat celah G1/G2 (y=382..422) + koridor antar-kolom
    for cid, ch, vx in (
        ("uc07", 382, 724),
        ("uc17", 392, 738),
        ("uc18", 402, 752),
        ("uc08", 412, 766),
        ("uc10", 422, 780),
    ):
        y = geo[cid][1] + 24
        assoc(a_peng, cid, 0.5, [(264, 476), (264, ch), (vx, ch), (vx, y)])

    # Pro -> UC-07 & UC-17
    p.edge("", st_plain() + port(E["R"], (0.0, 0.7)),
           a_pro, "uc07", [(292, 746), (292, 434), (792, 434), (792, geo["uc07"][1] + 34)])
    p.edge("", st_plain() + port(E["R"], (0.0, 0.7)),
           a_pro, "uc17", [(292, 746), (292, 434), (792, 434), (792, geo["uc17"][1] + 34)])

    # Google -> UC-05
    p.edge("", st_plain() + port(E["R"], (0.0, 0.65)),
           a_goog, "uc05", [(310, 636), (310, geo["uc05"][1] + 31)])

    # Admin -> UC-12, UC-19, UC-13, UC-14, UC-15
    for cid in ("uc12", "uc19", "uc13", "uc14", "uc15"):
        y = geo[cid][1] + 24
        p.edge("", st_plain() + port(E["L"], (1.0, 0.5)),
               a_adm, cid, [(1230, 686), (1230, y)])

    # Midtrans -> UC-16
    p.edge("", st_plain() + port(E["L"], (1.0, 0.5)),
           a_mt, "uc16", [(1245, 926), (1245, geo["uc16"][1] + 24)])

    # ---------------- «include» / «extend»
    def rel(src, tgt, gutter, kind, ly=None):
        sy = geo[src][1] + 24
        ty = geo[tgt][1] + 24
        p.edge("", st_dep("#7C3AED" if kind == "extend" else "#E11D48")
               + port((1.0, 0.5), (1.0, 0.5)) + lbl("#7C3AED" if kind == "extend" else "#E11D48", 9),
               src, tgt,
               [(gutter, sy), (gutter, ty)])
        p.vertex("<b>«%s»</b>" % kind,
                 "text;html=1;align=center;verticalAlign=middle;fontFamily=%s;fontSize=9;"
                 "fontColor=%s;fillColor=#FFFFFF;strokeColor=none;labelBackgroundColor=#FFFFFF;"
                 % (FONT, "#7C3AED" if kind == "extend" else "#E11D48"),
                 gutter - 30, (ly if ly is not None else (sy + ty) / 2) - 7, 60, 14)

    rel("uc02", "uc01", 670, "extend")
    rel("uc17", "uc07", 1144, "extend", ly=202)
    rel("uc08", "uc09", 1144, "include", ly=382)
    rel("uc12", "uc19", 1144, "include", ly=642)
    rel("uc16", "uc14", 1166, "include", ly=852)

    p.note("Generalisasi aktor: Pengguna Terdaftar mewarisi seluruh use case Tamu, Pelanggan Pro mewarisi "
           "seluruh use case Pengguna Terdaftar. Admin berdiri sendiri untuk mengelola buku, membangun indeks "
           "materi (UC-19), dan memantau transaksi. Pembaca juga dapat membuka daftar indeks materi (UC-18) "
           "pada modul Baca, Cari & Pro. Fitur inti pencarian kata & sorotan kuning (UC-17) memperluas "
           "pembacaan buku (UC-07).",
           w=W, y=1022)
    p.W, p.H = W, 1110
    return p


# ============================================================== 2. ACTIVITY
def page_activity():
    W = 1350
    p = Page("activity-diagram", "Activity Diagram")
    p.title("Activity Diagram (Rancangan) — Pengindeksan & Pencarian Teks Sorotan Kuning",
            "Empat swimlane (Pengguna/App, API Express, Pemroses Teks, Supabase) · initial node, decision, merge, "
            "final node, guard [Ya]/[Tidak], object node «datastore», panah terbuka — UML 2.5.1. Rancangan proposal: Gambar 3.5.",
            w=W)

    LANES = [
        ("Swimlane 1 — Pengguna / Aplikasi Mobile", 248, BLUE, BLUE_SOFT),
        ("Swimlane 2 — API Server (Express)", 256, TEAL, TEAL_SOFT),
        ("Swimlane 3 — Pemroses Teks & Indeks", 246, AMBER, AMBER_SOFT),
        ("Swimlane 4 — Basis Data & Storage", 244, RED, RED_SOFT),
    ]
    LX, TOP = 60, 128
    xs, lw = [], []
    for name, nw, stroke, fill in LANES:
        xs.append(LX)
        lw.append(nw + 72)
        LX += nw + 72

    ROWS = [
        [("S", 1, "start", "")],
        [("A1", 1, "act", "Membuka buku Wahidiyah di Reader")],
        [("A2", 1, "act", "Membuka panel Cari Kata / Daftar Hasil")],
        [("A3", 1, "act", "Mengetik kata atau kalimat")],
        [("A4", 1, "act", "Mengirim kueri pencarian ke API"),
         ("B1", 2, "act", "Memvalidasi JWT dan hak baca Pro")],
        [("B2", 2, "dec", "Pengguna berhak baca?")],
        [("A5", 1, "act", "Menampilkan penawaran Pro")],
        [("B3", 2, "act", "Memeriksa ketersediaan book_pages")],
        [("B4", 2, "dec", "Indeks halaman ada?")],
        [("M1", 3, "act", "Menyiapkan sumber teks PDF/DOCX/TXT"),
         ("DB1", 4, "data", "Membaca objek berkas dari bucket")],
        [("M2", 3, "act", "Mengekstrak teks & memecah halaman (mammoth / pdfjs)")],
        [("M3", 3, "act", "Menghitung token, frekuensi, dan posisi"),
         ("DB2", 4, "data", "Menyimpan halaman ke book_pages dan book_index")],
        [("DB3", 4, "data", "Memuat baris book_pages terurut")],
        [("J", 2, "merge", "")],
        [("B5", 2, "act", "Menjalankan searchPages dan cuplikan sorotan")],
        [("B6", 2, "act", "Mengembalikan daftar hasil, cuplikan, dan pageText")],
        [("A6", 1, "dec", "Hasil ditemukan?")],
        [("A7", 1, "act", "Menampilkan daftar halaman dan cuplikan kuning")],
        [("A8", 1, "act", "Mengetuk hasil dan melompat ke halaman")],
        [("A9", 1, "act", "Menampilkan pesan teks tidak ditemukan")],
        [("E", 1, "end", "")],
    ]
    H = {"start": 30, "end": 36, "dec": 74, "merge": 38, "act": 44, "data": 54}
    GAP = 20

    y = TOP + 52
    geo = {}
    for row in ROWS:
        rh = max(H[k] for _, _, k, _ in row)
        for nid, lane, kind, text in row:
            h = H[kind]
            nw = LANES[lane - 1][1]
            lx, lwid = xs[lane - 1], lw[lane - 1]
            x = lx + (lwid - nw) / 2
            yy = y + (rh - h) / 2
            if kind == "start":
                p.vertex("", "ellipse;html=1;fillColor=%s;strokeColor=%s;strokeWidth=1.2;" % (INK, INK),
                         x + nw / 2 - 15, yy, 30, 30, cid=nid)
            elif kind == "end":
                p.vertex("", "ellipse;shape=doubleEllipse;html=1;fillColor=%s;strokeColor=%s;"
                             "strokeWidth=1.2;" % (INK, INK), x + nw / 2 - 18, yy, 36, 36, cid=nid)
            elif kind == "merge":
                p.vertex("", "rhombus;html=1;fillColor=%s;strokeColor=%s;strokeWidth=1.2;"
                         % (BLUE_SOFT, BLUE), x + nw / 2 - 20, yy, 40, 36, cid=nid)
            elif kind == "dec":
                p.diamond(text, x, yy, nw, h, cid=nid)
            elif kind == "data":
                p.rect("«datastore»\n" + text,
                       x, yy, nw, h, fill=AMBER_SOFT, stroke=AMBER, size=8.8, arc=2, cid=nid)
            else:
                p.rect(text, x, yy, nw, h, fill="#FFFFFF", stroke="#546E7A", size=9.5, arc=6, cid=nid)
            geo[nid] = (x, yy, nw, h)
        y += rh + GAP
    bottom = y

    for i, (name, nw, stroke, fill) in enumerate(LANES):
        p.vertex("", "rounded=0;html=1;fillColor=%s;strokeColor=%s;strokeWidth=1.2;"
                     "dashed=1;opacity=55;" % (fill, stroke),
                 xs[i], TOP, lw[i], bottom - TOP - 8)
        p.vertex("<b>%s</b>" % name,
                 "text;html=1;align=center;verticalAlign=middle;fontFamily=%s;fontSize=10;"
                 "fontColor=%s;fillColor=none;strokeColor=none;" % (FONT, INK),
                 xs[i], TOP - 26, lw[i], 20)

    def gx_(n):
        return geo[n]

    def mid(n):
        x, yy, w_, h_ = gx_(n)
        return x + w_ / 2, yy + h_ / 2

    def bot(n):
        x, yy, w_, h_ = gx_(n)
        return x + w_ / 2, yy + h_

    def top(n):
        x, yy, w_, h_ = gx_(n)
        return x + w_ / 2, yy

    def guard(x, y, text):
        w_ = tw(text, 8.5) + 8
        p.vertex(esc(text), "text;html=1;align=left;verticalAlign=middle;fontFamily=%s;"
                            "fontSize=8.5;fontColor=%s;fillColor=#FFFFFF;strokeColor=none;"
                            "spacingLeft=2;" % (FONT, MUTED), x, y, w_, 13)

    def flow(a, b, kind="v", pts=None, entry=(0.5, 0.0), exit_=(0.5, 1.0)):
        st = st_flow() + port(exit_, entry)
        p.edge("", st, a, b, pts)

    def anchor(n, f):
        x, yy, w_, h_ = gx_(n)
        return x + w_ * f[0], yy + h_ * f[1]

    def zig(a, b, entry=(0.5, 0.0), exit_=(0.5, 1.0)):
        ax, ay = anchor(a, exit_)
        bx, by = anchor(b, entry)
        below = max(geo[a][1] + geo[a][3], geo[b][1] + geo[b][3])
        if geo[b][1] <= geo[a][1] + geo[a][3] or by <= ay:
            my = below + 16
        else:
            my = (ay + by) / 2
        p.edge("", st_flow() + port(exit_, entry), a, b, [(ax, my), (bx, my)])

    def gut_right(a, b, gx, entry_side="R"):
        ax, ay = mid(a)
        bx, by = mid(b)
        p.edge("", st_flow() + port((1.0, 0.5), (1.0 if entry_side == "R" else 0.0, 0.5)),
               a, b, [(gx, ay), (gx, by)])

    def gut_left(a, b, gx):
        ax, ay = mid(a)
        bx, by = mid(b)
        p.edge("", st_flow() + port((0.0, 0.5), (1.0, 0.5)), a, b, [(gx, ay), (gx, by)])

    GX1 = xs[0] + lw[0] - 16
    GX2 = xs[1] + lw[1] - 16
    GX3 = xs[2] + lw[2] - 16
    GXL1 = xs[0] + 14

    flow("S", "A1")
    flow("A1", "A2")
    flow("A2", "A3")
    flow("A3", "A4")
    flow("A4", "B1", "h", entry=(0.0, 0.5), exit_=(1.0, 0.5))
    flow("B1", "B2")
    gut_left("B2", "A5", xs[1] - 12)
    guard(xs[1] - 72, mid("B2")[1] - 16, "[Tidak, Pro]")
    p.edge("", st_flow() + port((0.0, 0.5), (0.0, 0.5)), "A5", "E", [(GXL1, mid("A5")[1]), (GXL1, mid("E")[1])])
    flow("B2", "B3")
    guard(mid("B2")[0] + 8, (bot("B2")[1] + top("B3")[1]) / 2 - 6, "[Ya]")
    flow("B3", "B4")
    flow("B4", "M1", "h", entry=(0.0, 0.5), exit_=(1.0, 0.5))
    guard((mid("B4")[0] + top("M1")[0]) / 2, mid("B4")[1] - 16, "[Tidak]")
    flow("M1", "DB1", "h", entry=(0.0, 0.5), exit_=(1.0, 0.5))
    zig("DB1", "M2")
    flow("M2", "M3")
    flow("M3", "DB2", "h", entry=(0.0, 0.5), exit_=(1.0, 0.5))
    p.edge("", st_flow() + port((0.0, 0.7), (1.0, 0.5)), "DB2", "J",
           [(xs[3] + 18, mid("DB2")[1] + 10), (xs[3] + 18, bot("DB3")[1] + 16), (mid("J")[0] + 44, bot("DB3")[1] + 16)])
    gut_right("B4", "DB3", GX2 + 24, entry_side="L")
    guard(GX2 + 28, mid("B4")[1] + 20, "[Ya]")
    zig("DB3", "J", entry=(1.0, 0.7))
    flow("J", "B5")
    flow("B5", "B6")
    zig("B6", "A6")
    flow("A6", "A7")
    guard(mid("A6")[0] + 8, (bot("A6")[1] + top("A7")[1]) / 2 - 6, "[Ya]")
    flow("A7", "A8")
    flow("A8", "E")
    gut_right("A6", "A9", GX1)
    guard(GX1 + 4, (mid("A6")[1] + mid("A9")[1]) / 2 - 6, "[Tidak]")
    p.edge("", st_flow() + port((0.0, 0.5), (0.0, 0.5)), "A9", "A3", [(GXL1 + 14, mid("A9")[1]), (GXL1 + 14, mid("A3")[1])])

    p.note("Pengindeksan mengekstraksi teks PDF/DOCX secara otomatis (pdfjs per halaman, mammoth untuk DOCX) "
           "atau memakai teks admin/TXT, memecahnya ke book_pages, menokenisasi ke book_index, lalu mencocokkan "
           "kata maupun kalimat lintas baris untuk menghasilkan cuplikan sorotan kuning (#FDE047) dan lompat halaman. "
           "PDF pindai tanpa lapisan teks dikembalikan 422 dan teksnya ditempel admin.",
           w=W, y=bottom + 22)
    p.W, p.H = W, bottom + 92
    return p


# ============================================================= 3-4. SEQUENCE
LL_NAME = {
    "P": "Pengguna",
    "APP": "Aplikasi Mobile\n(React Native)",
    "API": "API Server\n(Express)",
    "DB": "PostgreSQL\n(Supabase)",
    "MT": "Midtrans\nCore API",
    "ST": "Supabase Storage",
}
LL_W = {"P": 130, "APP": 170, "API": 160, "DB": 170, "MT": 160, "ST": 170}


def sequence_page(pid, name, title, sub, lifelines, msgs, frags, acts, note, step=40):
    W = 1200
    p = Page(pid, name)
    y0 = p.title(title, sub, w=W)

    CX = {}
    x = 76
    for lid in lifelines:
        w_ = LL_W.get(lid, 160)
        CX[lid] = x + w_ / 2
        x += w_ + 92
    W = int(x + 30)

    top = y0 + 30
    for lid in lifelines:
        w_ = LL_W.get(lid, 160)
        cx = CX[lid]
        if lid == "P":
            p.vertex("", "shape=umlActor;html=1;fillColor=%s;strokeColor=%s;strokeWidth=1.3;"
                         "outlineConnect=0;" % (BLUE_SOFT, BLUE), cx - 13, top + 2, 26, 46)
            p.vertex("<b>%s</b>" % esc(LL_NAME[lid]),
                     "text;html=1;align=center;verticalAlign=top;fontFamily=%s;fontSize=10;"
                     "fontColor=%s;fillColor=none;strokeColor=none;" % (FONT, INK),
                     cx - w_ / 2, top + 50, w_, 16)
        else:
            amber = lid in ("MT", "ST")
            p.rect(LL_NAME[lid], cx - w_ / 2, top, w_, 50,
                   fill=AMBER_SOFT if amber else BLUE_SOFT,
                   stroke=AMBER if amber else BLUE, size=10, arc=4)

    head_bottom = top + 50
    first_y = head_bottom + 62
    starts = {a for (_k, _g, a, _b, _d) in frags}
    ends = {b for (_k, _g, _a, b, _d) in frags}
    my, cur = [], first_y
    for i in range(len(msgs)):
        if i in starts:
            cur += 52
        my.append(cur)
        cur += step
        if i in ends:
            cur += 18
    last_y = my[-1] + 44

    # anchor tak terlihat + garis lifeline
    for lid in lifelines:
        cx = CX[lid]
        ytop = top + 68 if lid == "P" else head_bottom
        p.vertex("", "html=1;fillColor=none;strokeColor=none;", cx - 1, ytop,
                 2, last_y - ytop, cid="lifeline_" + lid)
        p.vertex("", "html=1;fillColor=none;strokeColor=%s;strokeWidth=1;dashed=1;"
                     "dashPattern=8 6;" % LINE, cx, ytop, 0.8, last_y - ytop)

    for lid, a, b in acts:
        cx = CX[lid]
        p.vertex("", "html=1;fillColor=#FFFFFF;strokeColor=%s;strokeWidth=1.1;" % INK,
                 cx - 5, my[a] - 10, 10, my[b] - my[a] + 20)

    # ---------------- combined fragment
    fx0 = 22
    fx1 = CX[lifelines[-1]] + LL_W.get(lifelines[-1], 160) / 2 + 26
    prev_end = {}
    frag_geo = []
    for kind, guard, a, b, depth in frags:
        inset = 16 * (depth - 1)
        ftop = my[a] - 42
        if depth in prev_end and prev_end[depth][0] == a - 1:
            ftop = prev_end[depth][1]
        fbot = my[b] + 28
        prev_end[depth] = (b, fbot)
        stroke = {"alt": "#1F6FB2", "opt": TEAL, "loop": AMBER}.get(kind, GREY)
        p.vertex("", "rounded=0;html=1;fillColor=none;strokeColor=%s;strokeWidth=1.2;"
                 "verticalAlign=top;align=left;" % stroke,
                 fx0 + inset, ftop, fx1 - fx0 - 2 * inset, fbot - ftop)
        tabw = tw(kind, 9.5, True) + tw(" [" + guard + "]", 9.5) + 22
        p.vertex("<b>%s</b>%s" % (esc(kind), esc(" [" + guard + "]") if guard else ""),
                 "rounded=0;html=1;align=left;verticalAlign=middle;spacingLeft=6;"
                 "fillColor=#FFFFFF;strokeColor=%s;strokeWidth=1.2;fontFamily=%s;"
                 "fontSize=9.5;fontColor=%s;" % (stroke, FONT, stroke),
                 fx0 + inset, ftop, tabw, 20)
        frag_geo.append((kind, guard, ftop, fbot))

    # ---------------- pesan
    span = float(last_y - head_bottom)
    for i, (src, dst, text, kind) in enumerate(msgs):
        yy = my[i]
        fx = (yy - head_bottom) / span
        if src == dst:
            cx = CX[src]
            st = ("html=1;endArrow=block;endFill=1;endSize=7;strokeColor=%s;strokeWidth=1.1;"
                  "exitX=1;exitY=%.4f;entryX=1;entryY=%.4f;"
                  "labelBackgroundColor=#FFFFFF;fontFamily=%s;fontSize=9;fontColor=%s;"
                  "verticalAlign=bottom;align=right;spacingRight=6;spacingTop=2;"
                  % (INK, fx, min(1.0, fx + 0.012), FONT, INK))
            p.edge("%d. %s" % (i + 1, text), st, "lifeline_" + src, "lifeline_" + dst,
                   [(cx + 46, yy - 2), (cx + 46, yy + 20)])
            continue
        right = CX[dst] > CX[src]
        if kind == "async":
            st = ("html=1;endArrow=open;endFill=0;endSize=9;strokeColor=%s;strokeWidth=1.1;"
                  % INK)
        else:
            st = ("html=1;endArrow=block;endFill=1;endSize=7;strokeColor=%s;strokeWidth=1.1;"
                  % (INK if kind == "sync" else GREY))
        if kind == "reply":
            st += "dashed=1;dashPattern=6 4;"
        st += ("exitX=%.3f;exitY=%.4f;entryX=%.3f;entryY=%.4f;exitDx=0;exitDy=0;"
               "entryDx=0;entryDy=0;" % (1.0 if right else 0.0, fx, 0.0 if right else 1.0, fx))
        st += ("labelBackgroundColor=#FFFFFF;fontFamily=%s;fontSize=9;fontColor=%s;"
               "verticalAlign=bottom;align=center;spacingTop=3;"
               % (FONT, INK if kind == "sync" else MUTED))
        p.edge("%d. %s" % (i + 1, text), st, "lifeline_" + src, "lifeline_" + dst)

    p.note(note, w=W, y=last_y + 16)
    p.W, p.H = W, last_y + 84
    return p


def page_sequence_indexing():
    msgs = [
        ("P", "APP", "Mengetik kata atau kalimat di Reader", "sync"),
        ("APP", "API", "GET /api/books/:id/search?q=... (Bearer JWT)", "sync"),
        ("API", "API", "requireAuth + assertViewerCanRead", "sync"),
        ("API", "APP", "403 Forbidden (SUBSCRIPTION_REQUIRED)", "reply"),
        ("APP", "P", "Menampilkan penawaran langganan Pro", "sync"),
        ("API", "DB", "SELECT page_number, content_text FROM book_pages", "sync"),
        ("DB", "API", "Baris teks per halaman", "reply"),
        ("API", "ST", "Unduh berkas buku (PDF/DOCX/TXT)", "sync"),
        ("ST", "API", "Buffer berkas", "reply"),
        ("API", "API", "extractBookPages() + tokenizePageText()", "sync"),
        ("API", "DB", "INSERT book_pages & book_index", "sync"),
        ("API", "API", "searchPages() + splitTextForHighlight()", "sync"),
        ("API", "APP", "200 OK (totalMatches, matches[], pageText)", "reply"),
        ("APP", "P", "Tampilkan cuplikan kuning (#FDE047) & lompat ke halaman", "sync"),
    ]
    frags = [
        ("alt", "Buku terkunci dan pengguna bukan Pro", 3, 4, 1),
        ("else", "Pengguna berhak membaca", 5, 13, 1),
        ("opt", "Halaman buku belum terindeks", 7, 10, 2),
    ]
    acts = [
        ("APP", 0, 1),
        ("API", 1, 2),
        ("API", 5, 12),
        ("DB", 5, 6),
        ("ST", 7, 8),
        ("DB", 10, 10),
    ]
    return sequence_page(
        "sequence-diagram-—-pencarian",
        "Sequence Diagram — Pencarian",
        "Sequence Diagram — Pencarian Teks & Pengindeksan Materi (Rancangan)",
        "Lima lifeline · alt (buku terkunci vs berhak baca), opt (indeks book_pages/book_index), Rancangan proposal: Gambar 3.6. "
        "UML 2.5.1",
        ["P", "APP", "API", "DB", "ST"],
        msgs,
        frags,
        acts,
        "Pengindeksan mengekstraksi teks PDF/DOCX secara otomatis (pdfjs per halaman, mammoth untuk DOCX) "
        "atau memakai teks admin/TXT melalui splitInputPages(), dengan tetap menjaga paywall buku Pro melalui "
        "assertViewerCanRead(). PDF pindai tanpa lapisan teks dikembalikan 422 dan teksnya ditempel admin. "
        "Hasil berupa daftar halaman, cuplikan kuning, serta pageText agar pembaca dapat langsung melompat "
        "ke halaman tujuan.",
        step=38,
    )


def page_sequence_qris():
    msgs = [
        ("P", "APP", "Memilih paket langganan Pro", "sync"),
        ("APP", "API", "POST /api/payments/qris/charge", "sync"),
        ("API", "API", "requireAuth + paymentRateLimiter", "sync"),
        ("API", "APP", "401 Unauthorized (code: TOKEN_EXPIRED)", "reply"),
        ("APP", "P", "Menampilkan AuthModal", "sync"),
        ("API", "DB", "SELECT users WHERE id = sesi.userId", "sync"),
        ("DB", "API", "Profil pengguna dan status is_pro", "reply"),
        ("API", "DB", "INSERT transactions (status = pending)", "sync"),
        ("DB", "API", "transactionId dan ref_no", "reply"),
        ("API", "MT", "POST /v2/charge (payment_type = qris)", "sync"),
        ("MT", "API", "Respons 4xx dengan status_code", "reply"),
        ("API", "DB", "UPDATE transactions SET status = rejected", "sync"),
        ("API", "APP", "502 Gagal menerbitkan kode QR", "reply"),
        ("APP", "P", "Menampilkan pesan kegagalan", "sync"),
        ("MT", "API", "qr_string, actions[], expiry_time", "reply"),
        ("API", "DB", "UPDATE transactions SET midtrans_*, expires_at", "sync"),
        ("API", "APP", "orderId, qrUrl, expiresAt, totalPaid", "reply"),
        ("APP", "P", "Menampilkan QR, nominal, dan hitung mundur", "sync"),
        ("P", "APP", "Menekan tombol tutup", "sync"),
        ("APP", "API", "POST /api/payments/qris/:orderId/cancel", "sync"),
        ("API", "MT", "POST /v2/:orderId/cancel", "sync"),
        ("MT", "API", "HTTP 200 (order dibatalkan)", "reply"),
        ("API", "DB", "UPDATE transactions SET status = rejected", "sync"),
        ("API", "APP", "cancelled = true", "reply"),
        ("MT", "API", "POST /api/payments/midtrans/notification", "async"),
        ("API", "DB", "UPDATE transactions SET status = success, verified_at", "sync"),
        ("API", "DB", "INSERT subscriptions (status = Aktif, expires_at)", "sync"),
        ("API", "DB", "UPDATE users SET is_pro = true, subscription_expires_at", "sync"),
        ("API", "MT", "HTTP 200 OK", "reply"),
        ("APP", "API", "GET /api/payments/qris/:orderId/status", "sync"),
        ("API", "APP", "status = success, masa berlaku Pro", "reply"),
        ("APP", "P", "Menampilkan konfirmasi dan akses penuh Reader", "sync"),
        ("API", "DB", "UPDATE transactions SET status = rejected", "sync"),
        ("API", "MT", "HTTP 200 OK", "reply"),
        ("APP", "API", "GET /api/payments/qris/:orderId/status", "sync"),
        ("API", "APP", "status = rejected, alasan", "reply"),
        ("APP", "P", "Menampilkan pesan pembayaran gagal", "sync"),
    ]
    frags = [
        ("alt", "Sesi tidak valid atau token kedaluwarsa", 3, 4, 1),
        ("else", "Sesi valid", 5, 36, 1),
        ("alt", "Charge ditolak oleh Midtrans", 10, 13, 2),
        ("else", "Charge diterima", 14, 36, 2),
        ("opt", "Pengguna menutup halaman sebelum membayar", 18, 23, 3),
        ("alt", "transaction_status = settlement", 25, 31, 3),
        ("else", "transaction_status = deny / expire / failure", 32, 36, 3),
    ]
    acts = [("APP", 0, 1), ("API", 1, 2), ("API", 5, 8), ("DB", 5, 6),
            ("DB", 7, 8), ("MT", 9, 10), ("API", 11, 16), ("DB", 11, 11),
            ("APP", 17, 18), ("API", 19, 23), ("MT", 20, 21), ("DB", 22, 22),
            ("API", 24, 30), ("DB", 25, 27), ("MT", 24, 28), ("API", 32, 35),
            ("DB", 32, 32)]
    return sequence_page(
        "sequence-diagram-—-qris", "Sequence Diagram — QRIS",
        "Sequence Diagram — Pembayaran QRIS (Rancangan)",
        "Lima lifeline · alt bertingkat, opt pembatalan, webhook Midtrans asinkron, polling status · "
        "panah penuh = pesan sinkron, putus-putus = pesan balik, panah terbuka = pesan asinkron — UML 2.5.1. Rancangan proposal: Gambar 3.7.",
        ["P", "APP", "API", "DB", "MT"], msgs, frags, acts,
        "Status akhir transaksi ditentukan webhook Midtrans yang tanda tangannya terverifikasi (SHA-512) dan "
        "idempoten terhadap order_id, bukan respons aplikasi. Webhook digambar sebagai pesan asinkron (panah "
        "terbuka) karena Midtrans tidak menunggu balasan; polling status hanya membaca hasil yang sudah ditetapkan.")


def page_sequence_reading():
    msgs = [
        ("P", "APP", "Membuka buku", "sync"),
        ("APP", "API", "GET /api/books/:id/content-url", "sync"),
        ("API", "API", "requireAuth + pemeriksaan hak akses Pro", "sync"),
        ("API", "APP", "403 Forbidden (code: SUBSCRIPTION_REQUIRED)", "reply"),
        ("APP", "P", "Menampilkan penawaran langganan", "sync"),
        ("API", "ST", "createSignedUrl(berkas buku, TTL 300 detik)", "sync"),
        ("ST", "API", "Signed URL", "reply"),
        ("API", "APP", "url, mime", "reply"),
        ("APP", "ST", "GET Signed URL (unduhan langsung)", "sync"),
        ("ST", "APP", "Berkas PDF", "reply"),
        ("APP", "API", "GET /api/books/:id/html", "sync"),
        ("API", "APP", "HTML yang sudah disanitasi", "reply"),
        ("APP", "P", "Menampilkan buku di Reader", "sync"),
    ]
    frags = [
        ("alt", "Buku terkunci dan pengguna bukan Pro", 3, 4, 1),
        ("else", "Pengguna berhak membaca", 5, 12, 1),
        ("opt", "Berkas buku berformat DOCX atau TXT", 10, 11, 2),
    ]
    acts = [("APP", 0, 1), ("API", 1, 7), ("ST", 5, 6), ("APP", 8, 9),
            ("API", 10, 11), ("APP", 12, 12)]
    return sequence_page(
        "sequence-diagram-—-pembacaan", "Sequence Diagram — Pembacaan",
        "Sequence Diagram — Pembacaan Buku Terproteksi",
        "Empat lifeline · alt (buku terkunci / berhak membaca), opt (berkas DOCX-TXT), "
        "signed URL TTL 300 detik — UML 2.5.1",
        ["P", "APP", "API", "ST"], msgs, frags, acts,
        "Tautan berkas tidak pernah permanen: signed URL berumur 300 detik diterbitkan hanya setelah hak akses "
        "diverifikasi, sehingga tautan yang tersebar otomatis kedaluwarsa tanpa mekanisme pencabutan tersendiri.",
        step=46)


# ================================================================ 5. CLASS
CLS = {
    "User": (None,
             ["+id: String", "+name: String", "+email: String", "+password: String",
              "+role: UserRole", "+loginMethod: LoginMethod", "+isPro: Boolean",
              "+phone: String", "+subscriptionExpiresAt: DateTime", "+createdAt: DateTime"],
             ["+register(name, email, password): User", "+login(email, password): Session",
              "+verifyEmail(code): Boolean", "+resetPassword(token, newPassword): Boolean",
              "+hasActivePro(now): Boolean"]),
    "Book": (None,
             ["+id: String", "+title: String", "+pages: Integer", "+isLocked: Boolean",
              "+coverUrl: String", "+contentUrl: String", "+contentName: String",
              "+contentExtension: String", "+contentSize: Long", "+updatedAt: DateTime"],
             ["+isReadableBy(user): Boolean", "+signedContentUrl(ttlSeconds): String"]),
    "BookPage": (None,
                 ["+id: Long", "+bookId: String", "+pageNumber: Integer",
                  "+contentText: String", "+wordCount: Integer", "+createdAt: DateTime"],
                 ["+findOccurrences(query): MatchRange[]"]),
    "BookIndex": (None,
                  ["+id: Long", "+bookId: String", "+token: String",
                   "+pageNumber: Integer", "+frequency: Integer", "+positions: Integer[]"],
                  ["+aggregateTerms(limit): IndexTerm[]"]),
    "SearchMatch": (None,
                    ["+pageNumber: Integer", "+matchCount: Integer",
                     "+snippet: String", "+segments: HighlightSegment[]", "+pageText: String"],
                    ["+highlightSegments(): HighlightSegment[]"]),
    "Event": (None,
              ["+id: String", "+title: String", "+eventDate: Date", "+timeStart: String",
               "+timeEnd: String", "+location: String", "+category: String", "+organizer: String"],
              ["+formatSchedule(): String"]),
    "Subscription": (None,
                     ["+id: String", "+planName: String", "+price: Decimal",
                      "+status: SubscriptionStatus", "+expiresAt: DateTime",
                      "+refCode: String", "+createdAt: DateTime"],
                     ["+isActive(now): Boolean", "+extendFrom(baseDate): void"]),
    "Transaction": (None,
                    ["+id: String", "+refNo: String", "+planName: String", "+amount: Decimal",
                     "+adminFee: Decimal", "+totalPaid: Decimal", "+paymentMethod: String",
                     "+status: TransactionStatus", "+verifiedAt: DateTime",
                     "+midtransTransactionId: String", "+expiresAt: DateTime"],
                    ["+charge(): QrisPayload", "+applyNotification(payload): TransactionStatus",
                     "+cancel(): Boolean", "+isTerminal(): Boolean"]),
    "AuthService": (None,
                    [],
                    ["+authenticate(credential): Session", "+issueToken(user): String",
                     "+requireAuth(request): User", "+requireAdmin(request): void"]),
    "BookService": (None,
                    [],
                    ["+listBooks(query): Book[]", "+getBook(id): Book",
                     "+createBookWithContent(form): String", "+deleteBook(id): void"]),
    "IndexingService": (None,
                        [],
                        ["+buildBookIndex(bookId): IndexSummary",
                         "+extractBookPages(book, buffer): BookPage[]",
                         "+getBookIndex(bookId, viewer): BookIndex[]",
                         "+getBookPageText(bookId, pageNumber): BookPage",
                         "+searchBookContent(bookId, query): SearchMatch[]",
                         "+searchAllBooks(query, viewer): SearchMatch[]"]),
    "SubscriptionService": (None,
                            [],
                            ["+activateFromTransaction(transaction): Subscription",
                             "+expireOverdue(now): Integer", "+historyOf(user): Subscription[]"]),
    "PaymentService": (None,
                       [],
                       ["+createQrisCharge(user, plan): Transaction",
                        "+reconcile(orderId): TransactionStatus",
                        "+handleNotification(payload): void", "+cancelOrder(orderId): Boolean"]),
}


def class_box(p, x, y, w, name, stereo, attrs, ops, cid=None):
    rh = 16
    h = 30 + len(attrs) * rh + (8 if attrs else 0) + (len(ops) * rh + 8 if ops else 0) + 8
    p.vertex("", "rounded=0;html=1;fillColor=#FFFFFF;strokeColor=%s;strokeWidth=1.4;"
                 "verticalAlign=top;" % INK, x, y, w, h, cid=cid)
    p.vertex("<b>%s</b>" % esc(name),
             "text;html=1;align=center;verticalAlign=middle;fontFamily=%s;fontSize=10.5;"
             "fontColor=%s;fillColor=none;strokeColor=none;" % (FONT, INK),
             x + 2, y + 4, w - 4, 20)
    if stereo:
        p.vertex("«%s»" % stereo,
                 "text;html=1;align=center;verticalAlign=middle;fontFamily=%s;fontSize=8.5;"
                 "fontColor=%s;fillColor=none;strokeColor=none;" % (FONT, MUTED),
                 x + 2, y + 22, w - 4, 14)
    yy = y + 38
    p.vertex("", "rounded=0;html=1;fillColor=%s;strokeColor=none;" % INK, x, yy - 4, w, 1.2)
    if attrs:
        p.vertex("<br>".join(esc(a) for a in attrs),
                 "text;html=1;align=left;verticalAlign=top;fontFamily=%s;fontSize=9;"
                 "fontColor=%s;fillColor=none;strokeColor=none;spacingLeft=8;spacingRight=6;"
                 "whiteSpace=wrap;" % (FONT, INK),
                 x + 1, yy + 2, w - 2, len(attrs) * rh + 2)
        yy += len(attrs) * rh + 8
        p.vertex("", "rounded=0;html=1;fillColor=%s;strokeColor=none;" % INK, x, yy - 4, w, 1.2)
    if ops:
        p.vertex("<br>".join(esc(o) for o in ops),
                 "text;html=1;align=left;verticalAlign=top;fontFamily=%s;fontSize=9;"
                 "fontColor=%s;fillColor=none;strokeColor=none;spacingLeft=8;spacingRight=6;"
                 "whiteSpace=wrap;" % (FONT, INK),
                 x + 1, yy + 2, w - 2, len(ops) * rh + 2)
    return h


def enum_box(p, x, y, w, name, values, cid=None):
    h = 30 + len(values) * 15 + 6
    p.vertex("", "rounded=0;html=1;fillColor=%s;strokeColor=%s;strokeWidth=1.3;"
                 "verticalAlign=top;" % (GREY_SOFT, GREY), x, y, w, h, cid=cid)
    p.vertex("<b>%s</b>" % esc(name),
             "text;html=1;align=center;verticalAlign=middle;fontFamily=%s;fontSize=9.5;"
             "fontColor=%s;fillColor=none;strokeColor=none;" % (FONT, INK), x + 2, y + 1, w - 4, 13)
    p.vertex("«enumeration»",
             "text;html=1;align=center;verticalAlign=middle;fontFamily=%s;fontSize=8;"
             "fontColor=%s;fillColor=none;strokeColor=none;" % (FONT, MUTED), x + 2, y + 14, w - 4, 11)
    p.vertex("", "rounded=0;html=1;fillColor=%s;strokeColor=none;" % GREY, x, y + 27, w, 1)
    p.vertex("<br>".join(esc(v) for v in values),
             "text;html=1;align=left;verticalAlign=top;fontFamily=%s;fontSize=9;fontColor=%s;"
             "fillColor=none;strokeColor=none;spacingLeft=10;" % (FONT, INK),
             x + 1, y + 32, w - 2, len(values) * 15 + 2)
    return h


def page_class():
    W = 1920
    p = Page("class-diagram", "Class Diagram")
    p.title("Class Diagram (Rancangan) — Model Domain, Pengindeksan & Service",
            "Delapan entitas domain (termasuk BookPage, BookIndex, SearchMatch) · lima kelas layanan · "
            "empat «enumeration» — UML 2.5.1. Rancangan proposal: Gambar 3.8.",
            w=W)

    CW, GAP = 276, 100
    XS = [60 + i * (CW + GAP) for i in range(5)]
    YD = 170
    dom_top = ["User", "Book", "BookPage", "BookIndex", "SearchMatch"]
    dh = {}
    for name, x in zip(dom_top, XS):
        stereo, attrs, ops = CLS[name]
        dh[name] = class_box(p, x, YD, CW, name, stereo, attrs, ops, cid="cls_" + name)

    YD2 = 540
    dom_mid = [("Event", XS[0]), ("Subscription", XS[2]), ("Transaction", XS[4])]
    for name, x in dom_mid:
        stereo, attrs, ops = CLS[name]
        dh[name] = class_box(p, x, YD2, CW, name, stereo, attrs, ops, cid="cls_" + name)

    def mult(x, y, t):
        w_ = tw(t, 8.5) + 4
        p.vertex(esc(t), "text;html=1;align=left;verticalAlign=middle;fontFamily=%s;"
                         "fontSize=8.5;fontColor=%s;fillColor=#FFFFFF;strokeColor=none;"
                         % (FONT, MUTED), x, y, w_, 13)

    yb = YD + 60
    # User -> Book
    p.edge("membaca", st_nav() + port((1.0, 0.22), (0.0, 0.22)) + lbl(MUTED, 8.5),
           "cls_User", "cls_Book", [(XS[0] + CW + 50, yb)])
    mult(XS[0] + CW + 6, yb - 16, "1")
    mult(XS[1] - tw("0..*", 8.5) - 10, yb - 16, "0..*")

    # Book *-- BookPage (komposisi)
    p.edge("memiliki halaman", "edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;startArrow=diamond;startFill=1;startSize=10;"
           "endArrow=none;strokeColor=%s;strokeWidth=1.2;" % INK + port((1.0, 0.30), (0.0, 0.30)) + lbl(MUTED, 8.5),
           "cls_Book", "cls_BookPage", [(XS[1] + CW + 50, YD + 72)])
    mult(XS[1] + CW + 6, YD + 56, "1")
    mult(XS[2] - tw("0..*", 8.5) - 10, YD + 56, "0..*")

    # Book *-- BookIndex (jalur atas)
    p.edge("memiliki indeks", "edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;startArrow=diamond;startFill=1;startSize=10;"
           "endArrow=none;strokeColor=%s;strokeWidth=1.2;" % INK + port((0.5, 0.0), (0.5, 0.0)) + lbl(MUTED, 8.5),
           "cls_Book", "cls_BookIndex", [(XS[1] + CW / 2, 124), (XS[3] + CW / 2, 124)])
    mult(XS[1] + CW / 2 + 6, YD - 32, "1")
    mult(XS[3] + CW / 2 - tw("0..*", 8.5) - 6, YD - 32, "0..*")

    # BookPage ..> SearchMatch (lewat bawah row 1 pada y=376 menuju sisi bawah SearchMatch)
    p.edge("menghasilkan", st_dep() + port((0.5, 1.0), (0.5, 1.0)) + lbl(MUTED, 8.5),
           "cls_BookPage", "cls_SearchMatch", [(XS[2] + CW / 2, 376), (XS[4] + CW / 2, 376)])

    # User -> Subscription & User -> Transaction (koridor 484..512 di bawah User y=464 & di atas YD2=540)
    p.edge("memiliki", st_nav() + port((0.72, 1.0), (0.35, 0.0)) + lbl(MUTED, 8.5),
           "cls_User", "cls_Subscription", [(XS[0] + CW * 0.72, 512), (XS[2] + CW * 0.35, 512)])
    p.edge("melakukan", st_nav() + port((0.35, 1.0), (0.35, 0.0)) + lbl(MUTED, 8.5),
           "cls_User", "cls_Transaction", [(XS[0] + CW * 0.35, 488), (XS[4] + CW * 0.35, 488)])

    # Transaction -> Subscription
    p.edge("menerbitkan", st_nav() + port((0.0, 0.30), (1.0, 0.30)) + lbl(MUTED, 8.5),
           "cls_Transaction", "cls_Subscription", [(XS[3] + CW * 0.5, YD2 + 88)])

    # ---------------- layanan
    YS = 890
    svc = [
        ("AuthService", XS[0]),
        ("BookService", XS[1]),
        ("IndexingService", XS[2]),
        ("SubscriptionService", XS[3]),
        ("PaymentService", XS[4]),
    ]
    for name, x in svc:
        stereo, attrs, ops = CLS[name]
        class_box(p, x, YS, CW, name, stereo, attrs, ops, cid="cls_" + name)

    gx_bp = XS[1] + CW + 46
    p.edge("mengelola sesi", st_dep() + port((0.0, 0.35), (0.0, 0.85)) + lbl(MUTED, 8.5),
           "cls_AuthService", "cls_User", [(16, YS + 38), (16, 420)])
    p.edge("mengelola katalog", st_dep() + port((0.5, 0.0), (0.5, 1.0)) + lbl(MUTED, 8.5),
           "cls_BookService", "cls_Book")
    p.edge("memicu indeks", st_dep() + port((1.0, 0.5), (0.0, 0.5)) + lbl(MUTED, 8.5),
           "cls_BookService", "cls_IndexingService")
    p.edge("mengelola halaman", st_dep() + port((0.0, 0.25), (0.25, 1.0)) + lbl(MUTED, 8.5),
           "cls_IndexingService", "cls_BookPage", [(gx_bp, YS + 32), (gx_bp, 396), (XS[2] + CW * 0.25, 396)])
    p.edge("mencari", st_dep() + port((0.8, 0.0), (0.8, 1.0)) + lbl(MUTED, 8.5),
           "cls_IndexingService", "cls_SearchMatch", [(XS[2] + CW * 0.8, 855), (XS[3] + CW * 0.5, 855), (XS[3] + CW * 0.5, 396), (XS[4] + CW * 0.8, 396)])
    p.edge("menerbitkan", st_dep() + port((0.2, 0.0), (0.5, 1.0)) + lbl(MUTED, 8.5),
           "cls_SubscriptionService", "cls_Subscription", [(XS[3] + CW * 0.2, 855), (XS[2] + CW * 0.5, 855)])
    p.edge("membuat dan menutup", st_dep() + port((0.5, 0.0), (0.5, 1.0)) + lbl(MUTED, 8.5),
           "cls_PaymentService", "cls_Transaction")
    p.edge("memicu", st_dep() + port((0.0, 0.5), (1.0, 0.5)) + lbl(MUTED, 8.5),
           "cls_PaymentService", "cls_SubscriptionService")

    # ---------------- enumerasi
    YE = 1090
    enums = [("UserRole", ["USER", "ADMIN"], XS[0] + 10),
             ("LoginMethod", ["EMAIL", "GOOGLE"], XS[1] - 40),
             ("SubscriptionStatus", ["AKTIF", "BERAKHIR"], XS[3] + 10),
             ("TransactionStatus", ["PENDING", "SUCCESS", "REJECTED"], XS[4] + 10)]
    EW = 170
    for name, vals, x in enums:
        enum_box(p, x, YE, EW, name, vals, cid="enum_" + name)

    gx_lm = XS[0] + CW + 46
    gx_ss = XS[2] + CW + 46
    p.edge("", st_dep() + port((0.0, 0.30), (0.0, 0.5)),
           "cls_User", "enum_UserRole", [(36, YD + dh["User"] * 0.30), (36, YE + 40)])
    p.edge("", st_dep() + port((0.92, 1.0), (0.25, 0.0)),
           "cls_User", "enum_LoginMethod",
           [(XS[0] + CW * 0.92, 488), (gx_lm, 488), (gx_lm, 1068), (XS[1] + 2, 1068)])
    p.edge("", st_dep() + port((1.0, 0.80), (0.0, 0.5)),
           "cls_Subscription", "enum_SubscriptionStatus",
           [(gx_ss, YD2 + 158), (gx_ss, YE + 40)])
    p.edge("", st_dep() + port((1.0, 0.62), (1.0, 0.5)),
           "cls_Transaction", "enum_TransactionStatus",
           [(XS[4] + CW + 24, YD2 + 180), (XS[4] + CW + 24, YE + 40)])

    p.note("Belah ketupat penuh = komposisi (Book *-- BookPage, Book *-- BookIndex); panah terbuka = asosiasi "
           "bernavigasi; garis putus-putus = dependensi. IndexingService mengekstraksi teks PDF/DOCX (delegasi ke "
           "server/lib/textExtract.js), memecah halaman, membangun token book_index, serta mencocokkan kata/kalimat "
           "bersorotan kuning.",
           w=W, y=1215)
    p.W, p.H = W, 1285
    return p


# ================================================================== 6. ERD
ERD = {
    "USERS": [
        ("id", "varchar", "PK · UUID v4, 50 karakter"),
        ("name", "varchar", "NOT NULL"),
        ("email", "varchar", "UK · NOT NULL, unik"),
        ("password", "varchar", "hash bcrypt, NULL untuk akun Google"),
        ("role", "user_role", "default 'user'"),
        ("login_method", "login_method", "email | google"),
        ("is_pro", "boolean", "default false"),
        ("subscription_expires_at", "timestamptz", "NULL bila belum pernah Pro"),
        ("phone", "varchar", "UK · format 628xxx"),
        ("created_at", "timestamptz", ""),
    ],
    "BOOKS": [
        ("id", "varchar", "PK · UUID v4"),
        ("title", "varchar", "NOT NULL"),
        ("pages", "int", "default 1"),
        ("is_locked", "boolean", "true = hanya untuk Pro"),
        ("cover_url", "text", "data URL atau signed URL"),
        ("content_url", "text", "storage://buku/berkas/..."),
        ("content_name", "varchar", ""),
        ("content_extension", "varchar", "pdf | docx | txt"),
        ("content_mime", "varchar", ""),
        ("content_size", "bigint", "byte"),
        ("content_type", "varchar", "pdf | docx | txt"),
        ("created_at", "timestamptz", ""),
        ("updated_at", "timestamptz", ""),
    ],
    "BOOK_PAGES": [
        ("id", "bigserial", "PK · auto increment"),
        ("book_id", "varchar", "FK → books.id, cascade"),
        ("page_number", "int", "nomor halaman (1..N)"),
        ("content_text", "text", "teks halaman untuk pencarian"),
        ("word_count", "int", "jumlah kata halaman"),
        ("created_at", "timestamptz", ""),
    ],
    "BOOK_INDEX": [
        ("id", "bigserial", "PK · auto increment"),
        ("book_id", "varchar", "FK → books.id, cascade"),
        ("token", "varchar", "kata ternormalisasi"),
        ("page_number", "int", "halaman kemunculan"),
        ("frequency", "int", "jumlah kemunculan"),
        ("positions", "jsonb", "array posisi karakter"),
        ("created_at", "timestamptz", ""),
    ],
    "EVENTS": [
        ("id", "varchar", "PK · UUID v4"),
        ("title", "varchar", "NOT NULL"),
        ("event_date", "date", "NOT NULL"),
        ("time_start", "varchar", "default 19:30"),
        ("time_end", "varchar", "default 21:00"),
        ("location", "varchar", ""),
        ("category", "varchar", "Nasional | Regional | ..."),
        ("description", "text", ""),
        ("organizer", "varchar", ""),
        ("reminder_sent_at", "timestamptz", "penanda pengingat H-1"),
        ("reminder_hour", "varchar", "default 08:00 WIB"),
        ("created_at", "timestamptz", ""),
    ],
    "TRANSACTIONS": [
        ("id", "varchar", "PK · UUID v4"),
        ("ref_no", "varchar", "UK · unik, ditampilkan ke pengguna"),
        ("user_id", "varchar", "FK → users.id, cascade"),
        ("plan_name", "varchar", "NOT NULL"),
        ("amount", "numeric", "presisi 12,2"),
        ("admin_fee", "numeric", "default 0"),
        ("total_paid", "numeric", "amount + admin_fee"),
        ("payment_method", "varchar", "qris"),
        ("status", "transaction_status", "pending | success | rejected"),
        ("verified_at", "timestamptz", "NULL selama pending"),
        ("midtrans_transaction_id", "varchar", "ID order di Midtrans"),
        ("midtrans_qr_url", "text", ""),
        ("midtrans_qr_string", "text", ""),
        ("expires_at", "timestamptz", "batas bayar 15 menit"),
        ("created_at", "timestamptz", ""),
    ],
    "EMAIL_VERIFICATIONS": [
        ("id", "bigserial", "PK · auto increment"),
        ("email", "varchar", "NOT NULL, bukan FK"),
        ("purpose", "varchar", "register | reset_password"),
        ("code_hash", "varchar", "SHA-256 dari kode OTP"),
        ("payload", "jsonb", "data sementara pendaftaran"),
        ("attempts", "int", "default 0, batas percobaan"),
        ("expires_at", "timestamptz", "NOT NULL"),
        ("created_at", "timestamptz", ""),
    ],
    "SUBSCRIPTIONS": [
        ("id", "varchar", "PK · UUID v4"),
        ("user_id", "varchar", "FK → users.id, cascade"),
        ("plan_name", "varchar", "NOT NULL"),
        ("price", "numeric", "presisi 12,2"),
        ("status", "subscription_status", "Aktif | Berakhir"),
        ("expires_at", "timestamptz", ""),
        ("ref_code", "varchar", "kode referensi transaksi"),
        ("created_at", "timestamptz", ""),
    ],
    "PUSH_SUBSCRIPTIONS": [
        ("id", "varchar", "PK · UUID v4"),
        ("endpoint", "text", "UK · unik per perangkat"),
        ("p256dh", "text", "kunci publik enkripsi"),
        ("auth", "text", "kunci autentikasi"),
        ("user_agent", "varchar", ""),
        ("is_active", "boolean", "default true"),
        ("failure_count", "int", "default 0"),
        ("created_at", "timestamptz", ""),
        ("updated_at", "timestamptz", ""),
    ],
}


def erd_table(p, x, y, name, rows, w, cid):
    rh = 11
    h = 26 + len(rows) * rh + 16
    p.vertex("", "rounded=0;html=1;fillColor=#FFFFFF;strokeColor=%s;strokeWidth=1.4;"
                 "verticalAlign=top;" % INK, x, y, w, h, cid=cid)
    p.vertex("<b>%s</b>" % esc(name),
             "text;html=1;align=center;verticalAlign=middle;fontFamily=%s;fontSize=10;"
             "fontColor=#FFFFFF;fillColor=%s;strokeColor=none;" % (FONT, BLUE),
             x, y, w, 26)
    out = []
    for i, (col, typ, note) in enumerate(rows):
        mark = ""
        if "PK" in note:
            mark = "PK"
        elif "FK" in note:
            mark = "FK"
        elif "UK" in note:
            mark = "UK"
        body = "<b>%s</b>" % esc(col)
        if mark:
            body += ' <font color="#B45309">%s</font>' % mark
        body += " <font color=\"#5A6672\">%s</font>" % esc(typ)
        if note:
            body += ' <font color="#7A8590">— %s</font>' % esc(note)
        out.append(body)
    p.vertex("<br>".join(out),
             "text;html=1;align=left;verticalAlign=top;fontFamily=%s;fontSize=9;"
             "fontColor=%s;fillColor=none;strokeColor=none;spacingLeft=8;spacingRight=6;"
             "whiteSpace=wrap;" % (FONT, INK), x + 1, y + 29, w - 2, len(rows) * rh + 2)
    p.vertex("", "rounded=0;html=1;fillColor=%s;strokeColor=none;" % LINE, x, y + 25.5, w, 1)
    return h


def page_erd():
    W = 1520
    p = Page("erd-(data-model)", "ERD (Data Model)")
    p.title("ERD (Rancangan) — Skema public Supabase",
            "Sembilan tabel skema public · termasuk BOOK_PAGES dan BOOK_INDEX · PK, UK, FK · bukan diagram UML. Rancangan proposal: Gambar 3.4.",
            w=W)

    CW = 400
    X1, X2, X3 = 60, 560, 1060
    Y1, Y2, Y3 = 140, 520, 900
    h = {}
    h["USERS"] = erd_table(p, X1, Y1, "USERS", ERD["USERS"], CW, "tbl_USERS")
    h["BOOKS"] = erd_table(p, X2, Y1, "BOOKS", ERD["BOOKS"], CW, "tbl_BOOKS")
    h["BOOK_PAGES"] = erd_table(p, X3, Y1, "BOOK_PAGES", ERD["BOOK_PAGES"], CW, "tbl_BOOK_PAGES")
    h["TRANSACTIONS"] = erd_table(p, X1, Y2, "TRANSACTIONS", ERD["TRANSACTIONS"], CW, "tbl_TRANSACTIONS")
    h["BOOK_INDEX"] = erd_table(p, X2, Y2, "BOOK_INDEX", ERD["BOOK_INDEX"], CW, "tbl_BOOK_INDEX")
    h["EVENTS"] = erd_table(p, X3, Y2, "EVENTS", ERD["EVENTS"], CW, "tbl_EVENTS")
    h["SUBSCRIPTIONS"] = erd_table(p, X1, Y3, "SUBSCRIPTIONS", ERD["SUBSCRIPTIONS"], CW, "tbl_SUBSCRIPTIONS")
    h["EMAIL_VERIFICATIONS"] = erd_table(p, X2, Y3, "EMAIL_VERIFICATIONS",
                                         ERD["EMAIL_VERIFICATIONS"], CW, "tbl_EMAIL_VERIFICATIONS")
    h["PUSH_SUBSCRIPTIONS"] = erd_table(p, X3, Y3, "PUSH_SUBSCRIPTIONS",
                                        ERD["PUSH_SUBSCRIPTIONS"], CW, "tbl_PUSH_SUBSCRIPTIONS")

    def er(src, tgt, sa, ea, label, pts=None, dashed=False,
           ex=(0.5, 1.0), en=(0.5, 0.0)):
        st = ("edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;startArrow=%s;startFill=1;"
              "startSize=9;endArrow=%s;endFill=1;endSize=9;strokeColor=%s;strokeWidth=1.1;"
              "labelBackgroundColor=#FFFFFF;fontFamily=%s;fontSize=8.5;fontColor=%s;"
              "verticalAlign=bottom;spacingTop=2;"
              % (sa, ea, INK if not dashed else GREY, FONT, MUTED))
        if dashed:
            st += "dashed=1;dashPattern=6 4;"
        st += port(ex, en)
        p.edge(label, st, src, tgt, pts)

    er("tbl_BOOKS", "tbl_BOOK_PAGES", "ERmandOne", "ERzeroToMany", "memiliki halaman",
       ex=(1.0, 0.35), en=(0.0, 0.45))
    er("tbl_BOOKS", "tbl_BOOK_INDEX", "ERmandOne", "ERzeroToMany", "diindeks ke")
    er("tbl_USERS", "tbl_TRANSACTIONS", "ERmandOne", "ERzeroToMany", "melakukan")
    er("tbl_USERS", "tbl_SUBSCRIPTIONS", "ERmandOne", "ERzeroToMany", "memiliki",
       [(26, Y1 + 100), (26, Y3 + 70)], ex=(0.0, 0.45), en=(0.0, 0.50))
    er("tbl_TRANSACTIONS", "tbl_SUBSCRIPTIONS", "ERmandOne", "ERzeroToOne", "menerbitkan")
    er("tbl_USERS", "tbl_EMAIL_VERIFICATIONS", "ERmandOne", "ERzeroToMany",
       "verifikasi (email)", [(510, Y1 + 164), (510, Y3 + 48)],
       dashed=True, ex=(1.0, 0.74), en=(0.0, 0.40))

    p.note("BOOK_PAGES menyimpan teks per halaman (indeks GIN FTS) dan BOOK_INDEX menyimpan token kata beserta "
           "frekuensi dan posisi untuk setiap halaman; keduanya terhapus otomatis saat BOOKS dihapus (ON DELETE CASCADE). "
           "RLS fail-closed memastikan konten buku Pro tetap hanya dibaca lewat API Express.",
           w=W, y=Y3 + h["PUSH_SUBSCRIPTIONS"] + 30)
    p.W, p.H = W, Y3 + h["PUSH_SUBSCRIPTIONS"] + 120
    return p


# =========================================================== 7. DEPLOYMENT
def page_deployment():
    W = 1330
    p = Page("deployment-diagram", "Deployment Diagram")
    p.title("Deployment Diagram (Rancangan) — Wahidiyah Book",
            "«device» · «execution environment» · «node» · «artifact» · React Native + Express + Supabase. Rancangan proposal: Gambar 3.9.",
            w=W)

    p.container("«device» Ponsel Android", 60, 150, 300, 250, stroke=BLUE, size=9.5)
    p.rect("«artifact»\napp-release.apk\nReact Native + Hermes V1\nreact-native-pdf + HighlightedText", 80, 186, 260, 74,
           fill="#FFFFFF", stroke=BLUE, size=9, cid="art_apk")
    p.cylinder("«artifact»\nPenyimpanan lokal\nSecureStore · AsyncStorage", 80, 288, 260, 84,
               fill="#FFFFFF", stroke=BLUE, size=9, cid="art_local")

    p.container("«artifact» Panel Admin Web", 60, 460, 300, 150, stroke=BLUE, size=9.5)
    p.rect("«artifact»\nPanel Admin Web\nlanding page + /admin (kelola & indeks)", 80, 496, 260, 64,
           fill="#FFFFFF", stroke=BLUE, size=9, cid="art_web")

    p.container("«execution environment» Vercel — region sin1", 430, 150, 340, 330,
                stroke=TEAL, size=9.5)
    p.rect("«artifact»\ncron-worker\n/api/cron/* · tugas terjadwal", 450, 186, 300, 64,
           fill=TEAL_SOFT, stroke=TEAL, size=9, cid="cmp_cron")
    p.rect("«artifact»\nnext-server\nSSR + App Router", 450, 278, 300, 64,
           fill=TEAL_SOFT, stroke=TEAL, size=9, cid="cmp_next")
    p.rect("«artifact»\napi-server\n/api/* + textExtract (pdfjs / mammoth)", 450, 370, 300, 64,
           fill=TEAL_SOFT, stroke=TEAL, size=9, cid="cmp_api")

    p.container("«node» Supabase", 920, 150, 340, 330, stroke=AMBER, size=9.5)
    p.cylinder("PostgreSQL\nusers, books, book_pages, book_index...", 940, 186, 300, 78, fill=AMBER_SOFT, stroke=AMBER,
               size=9, cid="db_pg")
    p.cylinder("Storage\nbucket privat: buku", 940, 278, 300, 78, fill=AMBER_SOFT, stroke=AMBER,
               size=9, cid="db_st")
    p.rect("Auth\nJWT + peran", 940, 370, 300, 64, fill=AMBER_SOFT, stroke=AMBER, size=9,
           cid="db_auth")

    EXT = [("Expo Updates (EAS)", "OTA", 60), ("Midtrans Core API", "MT", 290),
           ("Google Identity", "GO", 520), ("Gmail SMTP Provider", "SMTP", 750),
           ("WhatsApp Gateway (Fonnte)", "WA", 980)]
    EY = 720
    for label, key, x in EXT:
        p.rect("«node»\n" + label, x, EY, 200, 62, fill=GREY_SOFT, stroke=GREY, size=9,
               cid="ext_" + key)

    def comm(src, tgt, label, pts=None, both=False):
        st = ("edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=none;"
              "strokeColor=#455A64;strokeWidth=1.1;labelBackgroundColor=#FFFFFF;"
              "fontFamily=%s;fontSize=8;fontColor=%s;verticalAlign=bottom;spacingTop=1;"
              % (FONT, MUTED))
        p.edge(label, st, src, tgt, pts)

    comm("art_apk", "cmp_api", "HTTPS · JWT", [(400, 223), (400, 402)], both=True)
    p.edge("", "edgeStyle=orthogonalEdgeStyle;html=1;endArrow=none;strokeColor=#455A64;"
               "strokeWidth=1.1;", "art_apk", "art_local")
    comm("art_web", "cmp_next", "HTTPS", [(400, 528), (400, 310)], both=True)
    comm("cmp_next", "cmp_api", "REST internal", both=True)
    comm("cmp_cron", "db_pg", "SQL terjadwal", [(820, 218)], both=False)
    comm("cmp_api", "db_pg", "PostgREST / SQL", [(800, 390), (800, 240)])
    comm("cmp_api", "db_st", "signed URL · unduh PDF/DOCX", [(860, 402), (860, 317)])
    comm("cmp_api", "db_auth", "verify JWT", [(890, 414), (890, 402)])
    comm("cmp_api", "ext_MT", "POST /v2/charge", [(520, 660), (390, 660)])
    comm("ext_MT", "cmp_api", "webhook", [(440, 690), (690, 690)])
    comm("cmp_api", "ext_GO", "OAuth 2.0", [(560, 640), (620, 640)])
    comm("cmp_api", "ext_SMTP", "OAuth2 / SMTP", [(600, 620), (850, 620)])
    comm("cmp_api", "ext_WA", "HTTP API · reset sandi", [(640, 600), (1080, 600)])
    comm("art_apk", "ext_OTA", "", [(35, 223), (35, 650), (160, 650)])
    p.vertex("manifest update", "text;html=1;align=left;verticalAlign=middle;fontFamily=%s;"
                                "fontSize=8;fontColor=%s;fillColor=#FFFFFF;strokeColor=none;"
                                % (FONT, MUTED), 42, 424, 100, 13)

    p.note("Aplikasi mobile adalah APK native React Native + Hermes V1. Indeks dibangun otomatis: "
           "PDF/DOCX diunduh dari Storage, teksnya diekstraksi (pdfjs per halaman, mammoth untuk DOCX), lalu "
           "disimpan di PostgreSQL (book_pages & book_index). PDF pindai tanpa lapisan teks hanya bisa ditempel admin.",
           w=W, y=EY + 86)
    p.W, p.H = W, EY + 170
    return p


# ============================================================= 8. WIREFRAME
SCREENS = [
    ("S1", "Layar 1 - Beranda (HomeScreen)", [
        ("bar", "Tarik untuk menyegarkan katalog", 50),
        ("isi", "Kisi buku 2 kolom: sampul, judul, lencana PRO", 110),
        ("kuning", "Filter akses: Semua / Gratis / Pro", 60),
        ("nav", "Navigasi bawah: Beranda / Kalender / Pro / Profil", 58)]),
    ("S2", "Layar 2 - Kalender (CalendarScreen)", [
        ("bar", "November 2026 / tombol Hari ini / panah bulan", 50),
        ("isi", "Matriks kalender Sen-Ahd dengan titik agenda", 100),
        ("isi", "TANGGAL TERPILIH: Ahad, 8 November 2026", 60),
        ("kunci", "Filter: Semua / Kubro / Mujahadah / Pengajian", 60),
        ("nav", "Navigasi bawah: Beranda / Kalender / Pro / Profil", 58)]),
    ("S3", "Layar 3 - Pembaca dan Daftar Hasil (ReaderScreen)", [
        ("bar", "Bilah atas: Kembali / Hal 3/120 / Cari / A- / A+", 50),
        ("kuning", "Strip sorotan kuning: kutipan kata + Daftar Hasil", 80),
        ("isi", "Kanvas PDF native atau teks DOCX dan TXT", 100),
        ("aksi", "Panel hasil: 12 cocok di 3 halaman / Lompat Hal. 5", 80),
        ("nav", "Footer: Sebelumnya / Hal 3 / 120 / Berikutnya", 44)]),
    ("S4", "Layar 4 - Langganan Pro (ProScreen)", [
        ("bar", "Paket Bulanan / lencana Masa 30 hari", 50),
        ("aksi", "Harga Rp 25.000 per bulan / tombol Berlangganan Sekarang", 60),
        ("kunci", "Kartu QRIS: Pindai QRIS untuk Membayar / QR / Berlaku hingga 14:59", 150),
        ("aksi", "Total Tagihan Rp 25.000 / Salin Tautan / batal", 76)]),
    ("S5", "Layar 5 - Riwayat Langganan", [
        ("bar", "Bilah atas: Kembali / Riwayat Langganan", 50),
        ("isi", "Kartu transaksi: Paket Bulanan / Aktif / Rp 25.000", 110),
        ("isi", "Nomor referensi / tanggal pembelian", 60),
        ("isi", "Kondisi kosong: Belum Ada Riwayat Langganan", 80)]),
    ("S6", "Layar 6 - Profil (ProfileScreen)", [
        ("bar", "Mode Tamu / DATA AKUN: nama, email, nomor WhatsApp", 50),
        ("isi", "LAYANAN dan LANGGANAN: Member Pro / Riwayat Langganan", 70),
        ("isi", "BANTUAN dan INFO: Pembaruan / Pusat Bantuan / Tentang", 70),
        ("aksi", "Tombol Masuk / Masuk dengan Google / reset kata sandi", 56),
        ("nav", "Navigasi bawah: Beranda / Kalender / Pro / Profil", 58)]),
]

def page_wireframe():
    W = 1240
    p = Page("wireframe", "Wireframe")
    p.title("Wireframe (Rancangan) — Peta Layar Aplikasi",
            "Enam layar inti · pencarian isi buku, sorotan kuning (#FDE047), lompat halaman, dan QRIS — artefak UI pada tahap rancangan proposal.",
            w=W)

    FW, FH = 300, 440
    XS = [60, 440, 820]
    YS = [170, 730]
    STYLE = {"bar": (BLUE_SOFT, BLUE), "isi": ("#FFFFFF", LINE),
             "aksi": (TEAL_SOFT, TEAL), "nav": (GREY_SOFT, GREY),
             "kunci": (RED_SOFT, RED), "kuning": ("#FEF9C3", "#CA8A04")}

    ids = {}
    for i, (sid, title, zones) in enumerate(SCREENS):
        col, row = i % 3, i // 3
        fx, fy = XS[col], YS[row]
        p.vertex("", "rounded=1;arcSize=4;html=1;fillColor=#F8FAFC;strokeColor=%s;"
                     "strokeWidth=1.6;verticalAlign=top;" % BLUE, fx, fy, FW, FH,
                 cid="frame_" + sid)
        p.vertex("<b>%s</b>" % esc(title),
                 "text;html=1;align=center;verticalAlign=middle;fontFamily=%s;fontSize=9.5;"
                 "fontColor=%s;fillColor=none;strokeColor=none;" % (FONT, INK),
                 fx, fy + 8, FW, 18)
        y = fy + 32
        for j, (kind, text, zh) in enumerate(zones):
            fill, stroke = STYLE[kind]
            cid = p.vertex("<br>".join(esc(l) for l in text.split("<br/>")),
                           "rounded=1;arcSize=6;whiteSpace=wrap;html=1;fillColor=%s;strokeColor=%s;"
                           "strokeWidth=1.1;fontFamily=%s;fontSize=8.5;fontColor=%s;"
                           % (fill, stroke, FONT, INK),
                           fx + 12, y, FW - 24, zh)
            ids["%s%s" % (sid, "abcdefgh"[j])] = cid
            y += zh + 12

    def nav(a, b, label, pts, ex, en):
        st = ("edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;endArrow=block;endFill=1;endSize=7;"
              "strokeColor=%s;strokeWidth=1.1;labelBackgroundColor=#FFFFFF;fontFamily=%s;"
              "fontSize=8.5;fontColor=%s;verticalAlign=bottom;spacingTop=1;" % (BLUE, FONT, INK))
        st += port(ex, en)
        p.edge(label, st, a, b, pts)

    nav("frame_S1", "frame_S2", "tab Kalender", [(400, 390)], (1.0, 0.55), (0.0, 0.55))
    nav("frame_S2", "frame_S1", "tab Katalog", [(400, 424)], (0.0, 0.635), (1.0, 0.635))
    nav("frame_S1", "frame_S4", "ketuk buku Pro", [(210, 650)], (0.35, 1.0), (0.35, 0.0))
    nav("frame_S1", "frame_S3", "ketuk buku / hasil cari",
        [(210, 132), (970, 132)], (0.35, 0.0), (0.62, 0.0))
    nav("frame_S3", "frame_S1", "kembali", [(995, 106), (240, 106)], (0.72, 0.0), (0.14, 0.0))
    nav("frame_S4", "frame_S5", "lunas", [(400, 930)], (1.0, 0.50), (0.0, 0.50))
    nav("frame_S6", "frame_S5", "riwayat", [(780, 956)], (0.0, 0.565), (1.0, 0.565))
    nav("frame_S1", "frame_S6", "tab Profil",
        [(315, 620), (1210, 620), (1210, 930)], (0.85, 1.0), (1.0, 0.50))

    p.note("Layar 1 (Beranda) dan Layar 3 (Pembaca dan Daftar Hasil) mendukung pencarian kata/kalimat dengan sorotan "
           "kuning (#FDE047) dan lompat ke halaman pada PDF maupun DOCX/TXT. Modal QRIS menumpang di Layar 4.",
           w=W, y=YS[1] + FH + 26)
    p.W, p.H = W, YS[1] + FH + 110
    return p


# ==================================================================== main
PAGES = [page_use_case, page_activity, page_sequence_indexing, page_sequence_qris,
         page_class, page_erd, page_deployment, page_wireframe]


def build():
    parts = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<mxfile host="drawio" version="26.0.0">']
    for fn in PAGES:
        pg = fn()
        parts.append('  <diagram id="%s" name="%s">' % (pg.pid, esc(pg.name)))
        parts.append('    <mxGraphModel dx="1600" dy="1000" grid="1" gridSize="10" guides="1" '
                     'tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" '
                     'pageWidth="%d" pageHeight="%d" math="0" shadow="0" background="%s">'
                     % (int(pg.W), int(pg.H), pg.bg))
        parts.append('      <root>')
        parts.append('        <mxCell id="0" />')
        parts.append('        <mxCell id="1" parent="0" />')
        parts.extend(pg.cells)
        parts.append('      </root>')
        parts.append('    </mxGraphModel>')
        parts.append('  </diagram>')
    parts.append('</mxfile>')
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(parts) + "\n")
    print("tulis:", OUT)
    for fn in PAGES:
        pg = fn()
        print("  %-32s %4d x %4d  sel=%d" % (pg.name, pg.W, pg.H, len(pg.cells)))


if __name__ == "__main__":
    build()
