# -*- coding: utf-8 -*-
"""Wireframe TAMPILAN MOBILE Wahidiyah Book - 8 mockup layar.

Tata letak, urutan elemen, dan label diambil dari kode aplikasi:
  mobile-app/App.tsx                        -> bilah bawah 4 tab
  mobile-app/src/screens/HomeScreen.tsx    -> katalog 2 kolom
  mobile-app/src/screens/CalendarScreen.tsx
  mobile-app/src/screens/ProScreen.tsx
  mobile-app/src/screens/ProfileScreen.tsx
  mobile-app/src/screens/AuthScreen.tsx
  mobile-app/src/screens/ReaderScreen.tsx
  mobile-app/src/components/BookSearchPanel.tsx

Gaya tetap "wireframe mentah": kotak dan garis berkolor netral, warna brand
dipakai hemat (hijau = tombol utama, emas = lencana, kuning = sorotan).
Ukuran kanvas 1000 x 800 sengaja dikunci agar rasio gambar di naskah
proposal tidak berubah.

Pakai: python build_wireframe_mobile.py --merge
"""
import os
import sys
import html

HERE = os.path.dirname(os.path.abspath(__file__))
TARGET = os.path.join(HERE, "Mobile-app-ebook.drawio")

ST = {
    "frame": "rounded=1;arcSize=6;whiteSpace=wrap;html=1;fillColor=#1D1B17;strokeColor=#1D1B17;",
    "screen": "rounded=1;arcSize=3;whiteSpace=wrap;html=1;fillColor=#FBF8F3;strokeColor=#E4D9C6;",
    "card": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#E4D9C6;"
            "fontColor=#1D1B17;fontSize=9;align=left;spacingLeft=6;verticalAlign=middle;",
    "muted": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#F0E8DA;strokeColor=#E4D9C6;"
             "fontColor=#5A544C;fontSize=9;align=left;spacingLeft=6;verticalAlign=middle;",
    "green": "rounded=1;arcSize=10;whiteSpace=wrap;html=1;fillColor=#14523A;strokeColor=#0E3D2C;"
             "fontColor=#FFFFFF;fontSize=9;",
    "gold": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#FBF4DC;strokeColor=#E5C877;"
            "fontColor=#7A5608;fontSize=9;align=left;spacingLeft=6;verticalAlign=middle;",
    "hi": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#FEF9C3;strokeColor=#FDE047;"
          "fontColor=#1D1B17;fontSize=9;align=left;spacingLeft=6;verticalAlign=middle;",
    "txt": "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;fontColor=#1D1B17;"
           "fontSize=9;align=left;",
    "txtb": "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;fontColor=#1D1B17;"
            "fontSize=9;fontStyle=1;align=left;",
    "faint": "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;fontColor=#B3A995;"
             "fontSize=9;align=left;",
    "faints": "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;fontColor=#8C857B;"
              "fontSize=8;align=left;",
    "greenT": "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;fontColor=#14523A;"
              "fontSize=9;fontStyle=1;align=left;",
    "cap": "text;html=1;fontSize=8;fontStyle=1;fontColor=#7C756C;align=left;",
    "t1": "text;html=1;fontSize=15;fontStyle=1;fontColor=#1D1B17;align=left;",
    "t3": "text;html=1;fontSize=11;fontStyle=1;fontColor=#1D1B17;align=left;",
    "dot": "rounded=1;arcSize=100;whiteSpace=wrap;html=1;fillColor=#CFCAC2;strokeColor=none;",
    "dotA": "rounded=1;arcSize=100;whiteSpace=wrap;html=1;fillColor=#14523A;strokeColor=none;",
    "dotG": "rounded=1;arcSize=100;whiteSpace=wrap;html=1;fillColor=#B8860B;strokeColor=none;",
    "cover": "rounded=1;arcSize=4;whiteSpace=wrap;html=1;fillColor=#0E3D2C;strokeColor=#082D20;",
    "icon": "rounded=1;arcSize=20;whiteSpace=wrap;html=1;fillColor=#F0E8DA;strokeColor=#C8BFAF;",
    "page": "rounded=0;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#C8BFAF;",
    "sheet": "rounded=1;arcSize=6;whiteSpace=wrap;html=1;fillColor=#FFFDF9;strokeColor=#E4D9C6;",
    "dim": "rounded=0;whiteSpace=wrap;html=1;fillColor=#E4D9C6;strokeColor=none;",
    "bar": "rounded=1;arcSize=40;whiteSpace=wrap;html=1;fillColor=#CFCAC2;strokeColor=none;",
}

PAGE_W, PAGE_H = 1000, 800
PH_X, PH_Y, PH_W, PH_H = 40, 78, 340, 700
NOTES_X, NOTES_W = 410, 550


class Page:
    def __init__(self, pid, name, w=PAGE_W, h=PAGE_H):
        self.pid, self.name, self.w, self.h = pid, name, w, h
        self.cells, self.n = [], 0

    def add(self, style, value, x, y, w, h, parent="1"):
        self.n += 1
        cid = "%s-%d" % (self.pid, self.n)
        val = html.escape(str(value), quote=True)
        self.cells.append(
            '        <mxCell id="%s" value="%s" style="%s" vertex="1" parent="%s">'
            '<mxGeometry x="%g" y="%g" width="%g" height="%g" as="geometry"/></mxCell>'
            % (cid, val, style, parent, x, y, w, h))
        return cid

    def xml(self):
        head = ('  <diagram id="%s" name="%s">'
                '<mxGraphModel dx="1600" dy="1000" grid="1" gridSize="10" guides="1" tooltips="1"'
                ' connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="%g"'
                ' pageHeight="%g" math="0" shadow="0" background="#FFFFFF">'
                '<root><mxCell id="0"/><mxCell id="1" parent="0"/>'
                % (self.pid, html.escape(self.name, quote=True), self.w, self.h))
        return head + "".join(self.cells) + "</root></mxGraphModel></diagram>"


class Phone:
    """Kerangka telepon dengan kursor vertikal; isi digambar dari atas ke bawah."""

    def __init__(self, p, x=PH_X, y=PH_Y, w=PH_W, h=PH_H):
        self.p = p
        self.x, self.y, self.w, self.h = x, y, w, h
        p.add(ST["frame"], "", x, y, w, h)
        self.sx, self.sy = x + 7, y + 7
        self.sw, self.sh = w - 14, h - 14
        p.add(ST["screen"], "", self.sx, self.sy, self.sw, self.sh)
        self.ix = self.sx + 12
        self.iw = self.sw - 24
        self.cy = self.sy + 8
        self.bottom = self.sy + self.sh

    def at(self, style, label, x, y, w, h):
        self.p.add(ST[style], label, x, y, w, h)

    def row(self, style, label, h, dx=0, dw=0):
        self.at(style, label, self.ix + dx, self.cy, self.iw - dx - dw, h)
        self.cy += h + 6

    def txt(self, style, label, h=12, dx=0):
        self.at(style, label, self.ix + dx, self.cy, self.iw - dx, h)

    def gap(self, g=6):
        self.cy += g

    def guard(self, name):
        if self.cy > self.bottom - 4:
            raise RuntimeError("isi layar %s meluber: %.1f > %.1f" % (name, self.cy, self.bottom))


class Notes:
    """Kolom kanan: struktur layar, kutipan label, dan legenda."""

    def __init__(self, p, title="Struktur dan elemen layar", x=NOTES_X, y=PH_Y, w=NOTES_W):
        self.p, self.x, self.y, self.w = p, x, y, w
        p.add(ST["t3"], title, x, y, w, 16)
        self.cy = y + 22

    def head(self, text):
        self.p.add(ST["t3"], text, self.x, self.cy, self.w, 16)
        self.cy += 20

    def line(self, text, h=13):
        self.p.add(ST["faints"], "- " + text, self.x, self.cy, self.w, h)
        self.cy += h + 2

    def box(self, style, text, h=40):
        self.p.add(ST[style], text, self.x, self.cy, self.w, h)
        self.cy += h + 10

    def legend(self, h=46):
        self.p.add(ST["muted"], "", self.x, self.cy, self.w, h)
        self.p.add(ST["txt"], "Legenda", self.x + 8, self.cy + 4, 60, 12)
        self.p.add(ST["card"], "elemen teks", self.x + 8, self.cy + 20, 84, 18)
        self.p.add(ST["muted"], "bidang isian", self.x + 98, self.cy + 20, 84, 18)
        self.p.add(ST["green"], "tombol utama", self.x + 188, self.cy + 20, 84, 18)
        self.p.add(ST["hi"], "sorotan", self.x + 278, self.cy + 20, 64, 18)
        self.cy += h + 8

    def guard(self):
        if self.cy > PAGE_H - 10:
            raise RuntimeError("kolom catatan meluber: %.1f" % self.cy)


def status_bar(ph):
    ph.at("faint", "9:41", ph.ix, ph.cy, 40, 12)
    for i in range(3):
        ph.at("dot", "", ph.ix + ph.iw - 8 - i * 11, ph.cy + 4, 6, 6)
    ph.cy += 18


def bottom_nav(ph, active="Beranda"):
    h = 54
    top = ph.bottom - h
    ph.at("muted", "", ph.sx, top, ph.sw, h)
    labels = ["Beranda", "Kalender", "Pro", "Profil"]
    cw = ph.sw / 4.0
    for i, it in enumerate(labels):
        cx = ph.sx + i * cw + cw / 2
        act = (it == active)
        ph.at("dotA" if act else "dot", "", cx - 7, top + 8, 14, 14)
        ph.at("greenT" if act else "faints", it, cx - 34, top + 27, 68, 12)


def book_card(ph, x, y, title, pro, w=150):
    cover_h = int(w * 1.42)
    ph.at("cover", "", x, y, w, cover_h)
    ph.at("icon", "", x + w / 2 - 10, y + cover_h / 2 - 13, 20, 26)
    if pro:
        ph.at("gold", "PRO", x + w - 40, y + 8, 32, 14)
    ph.at("txtb", title, x, y + cover_h + 4, w, 26)
    ph.at("muted", "", x, y + cover_h + 32, w, 9)
    ph.at("muted", "", x, y + cover_h + 43, int(w * 0.78), 9)
    return cover_h + 60


def icon_box(ph, x, y, w=16, h=16):
    ph.at("icon", "", x, y, w, h)


pages = []

# ---------------------------------------------------------------- 1. BERANDA
p = Page("wf-m-beranda", "Wireframe Mobile - Beranda")
p.add(ST["t1"], "Tampilan Layar Beranda - HomeScreen", PH_X, 24, 700, 22)
p.add(ST["faints"], "Sumber: mobile-app/src/screens/HomeScreen.tsx", PH_X, 48, 700, 14)
ph = Phone(p)
status_bar(ph)
cw = (ph.iw - 16) / 2.0
y0 = ph.cy
book_card(ph, ph.ix, y0, "Lembaran Sholawat Wahidiyah", True, w=cw)
book_card(ph, ph.ix + cw + 16, y0, "Panduan Mujahadah Wahidiyah", True, w=cw)
ph.cy = y0 + 283
y1 = ph.cy
book_card(ph, ph.ix, y1, "Terjemah Hadits Arbain Nawawi", False, w=cw)
ph.at("muted", "", ph.ix + cw + 16, y1, cw, 213)
ph.at("faint", "Kartu buku berikutnya", ph.ix + cw + 16, y1 + 96, cw, 14)
ph.cy = y1 + 283
ph.at("faint", "Tarik ke bawah untuk menyegarkan katalog", ph.ix, ph.cy, ph.iw, 12)
bottom_nav(ph, "Beranda")
ph.guard("beranda")
n = Notes(p)
n.head("Susunan layar")
n.line("Bilah status perangkat, lalu isi katalog yang dapat digulir.")
n.line("Katalog 2 kolom (bookGrid), lebar kartu dibatasi 424 px.")
n.line("Sampul rasio 1 : 1,42; lencana PRO di sudut kanan atas sampul.")
n.line("Judul buku di bawah sampul; sinopsis hanya untuk mode tamu.")
n.line("Pengguna belum masuk, kitab terkunci membuka tawaran Pro.")
n.line("Katalog memuat tiga kitab pada pemasangan awal.")
n.line("Bilah bawah 4 tab: Beranda / Kalender / Pro / Profil.")
n.head("Label diambil dari kode")
n.box("card", "Memuat katalog buku...\nKatalog tak dapat diperbarui - daftar buku di bawah mungkin data lama.\nCoba Lagi")
n.head("Catatan rancangan")
n.line("Tampilan masih mode tamu; setelah masuk, sinopsis diganti status langganan.")
n.legend()
n.guard()
pages.append(p)

# ------------------------------------------------------------------ 2. CARI
p = Page("wf-m-cari", "Wireframe Mobile - Pencarian")
p.add(ST["t1"], "Tampilan Panel Pencarian Kata - BookSearchPanel", PH_X, 24, 700, 22)
p.add(ST["faints"], "Sumber: mobile-app/src/components/BookSearchPanel.tsx", PH_X, 48, 700, 14)
ph = Phone(p)
ph.at("dim", "", ph.sx, ph.sy, ph.sw, 72)
ph.at("faint", "Tampilan di belakang modal (redup)", ph.sx + 10, ph.sy + 26, ph.sw - 20, 14)
sheet_top = ph.sy + 72
ph.at("sheet", "", ph.sx, sheet_top, ph.sw, ph.bottom - sheet_top)
ph.at("icon", "", ph.ix + ph.iw - 22, sheet_top + 10, 20, 20)
ph.at("faint", "X", ph.ix + ph.iw - 22, sheet_top + 13, 20, 14)
ph.cy = sheet_top + 40
ph.at("card", "Ketik kata atau kalimat...", ph.ix, ph.cy, ph.iw - 70, 30)
ph.at("green", "Cari", ph.ix + ph.iw - 64, ph.cy, 64, 30)
ph.cy += 38
ph.at("gold", "12 cocok di 3 halaman", ph.ix, ph.cy, ph.iw - 60, 22)
ph.at("muted", "1/12", ph.ix + ph.iw - 56, ph.cy, 56, 22)
ph.cy += 30
ph.at("card", "", ph.ix, ph.cy, ph.iw, 104)
ph.at("gold", "Halaman 12", ph.ix + 8, ph.cy + 8, 74, 18)
ph.at("faint", "2 cocok", ph.ix + ph.iw - 70, ph.cy + 10, 62, 14)
ph.at("txt", "... comprising hadis yang...", ph.ix + 8, ph.cy + 32, ph.iw - 16, 14)
ph.at("hi", "diterangkan Wahidiyah, para ulama", ph.ix + 8, ph.cy + 48, 168, 14)
ph.at("txt", "dan para...", ph.ix + 8, ph.cy + 64, 140, 14)
ph.at("green", "Lompat Hal. 12", ph.ix + 8, ph.cy + 82, 108, 18)
ph.cy += 112
ph.at("card", "", ph.ix, ph.cy, ph.iw, 78)
ph.at("gold", "Halaman 34", ph.ix + 8, ph.cy + 8, 74, 18)
ph.at("faint", "1 cocok", ph.ix + ph.iw - 70, ph.cy + 10, 62, 14)
ph.at("txt", "...menyebutkan...", ph.ix + 8, ph.cy + 32, ph.iw - 16, 14)
ph.at("green", "Lompat Hal. 34", ph.ix + 8, ph.cy + 56, 108, 18)
ph.cy += 86
ph.at("faint", "Scroll daftar hasil", ph.ix, ph.cy, ph.iw, 12)
n = Notes(p)
n.head("Susunan panel")
n.line("Panel muncul sebagai sheet dari bawah, latar belakang diredupkan.")
n.line("Baris atas: ikon X untuk menutup, lalu bidang isian dan tombol Cari.")
n.line("Baris ringkasan jumlah cocok, jumlah halaman, dan penunjuk hasil aktif.")
n.line("Kartu hasil memuat nomor halaman, jumlah cocok, dan cuplikan bersorotan.")
n.line("Tombol Lompat Hal. menutup panel dan melompat ke halaman tujuan.")
n.head("Label diambil dari kode")
n.box("card", "Ketik kata atau kalimat untuk menyorot kuning bagian yang dicari dan melompat ke halamannya.\nMencari pada indeks buku...\n\"Wahidiyah\" tidak ditemukan\nBuku ini belum memiliki teks yang dapat dicari.")
n.head("Dua lapis pencarian")
n.line("Lapis 1: server /api/books/:id/search untuk koleksi terindeks.")
n.line("Lapis 2: pencarian lokal pada berkas PDF dan DOCX yang sudah diunduh.")
n.guard()
pages.append(p)

# ------------------------------------------------------------ 3. PEMBACA PDF
p = Page("wf-m-pdf", "Wireframe Mobile - Pembaca PDF")
p.add(ST["t1"], "Tampilan Layar Pembaca PDF - ReaderScreen", PH_X, 24, 700, 22)
p.add(ST["faints"], "Sumber: mobile-app/src/screens/ReaderScreen.tsx (cabang PDF)", PH_X, 48, 700, 14)
ph = Phone(p)
ph.at("muted", "Kembali", ph.ix, ph.cy, 66, 26)
ph.at("muted", "Hal 3/120", ph.ix + ph.iw - 130, ph.cy, 62, 26)
ph.at("green", "Cari", ph.ix + ph.iw - 62, ph.cy, 62, 26)
ph.cy += 34
ph.at("hi", "Sorotan: \"Wahidiyah\" \u00b7 2 bidang di halaman PDF", ph.ix, ph.cy, ph.iw - 74, 24)
ph.at("muted", "Tutup teks", ph.ix + ph.iw - 70, ph.cy, 70, 24)
ph.cy += 32
ph.at("page", "", ph.ix, ph.cy, ph.iw, 470)
tx = ph.ix + 12
ty = ph.cy + 12
ph.at("txtb", "Terjemah Hadits Arbain Nawawi", tx, ty, ph.iw - 24, 14)
ty += 20
lines = [
    ("Bab: Kitab pembagian yang...", False),
    ("comprising hadis yang...", False),
    ("diterangkan Wahidiyah, para ulama", True),
    ("dan para...", False),
    ("warisan...", False),
    ("(jumlah hadis 42)", False),
    ("Imam an-Nawawi...", False),
    ("menyebutkan...", False),
    ("bahwa hadis itu...", False),
    ("diriwayatkan oleh...", False),
    ("dalam kitab...", False),
    ("dan dijelaskan...", False),
    ("dalambab...", False),
    ("takhrij...", False),
    ("riwayat...", False),
    ("ditulis...", False),
    ("dalam...", False),
]
for text, hot in lines:
    if hot:
        ph.at("hi", text, tx, ty, 196, 16)
    else:
        ph.at("txt", text, tx, ty, 220, 16)
    ty += 18
ph.cy += 478
ph.at("faint", "Kanvas PDF native (PDFium) - digulir vertikal, ketuk ganda untuk memperbesar", ph.ix, ph.cy, ph.iw, 12)
n = Notes(p)
n.head("Susunan layar")
n.line("Bilah atas: tombol Kembali, penunjuk Hal 3/120, dan tombol Cari.")
n.line("Pita sorotan tampil hanya ketika kata kunci pencarian aktif.")
n.line("Isi layar adalah kanvas PDF native, bukan pratinjau peramban.")
n.line("Halaman PDF dirender PDFium (react-native-pdf-jsi) dengan lebar penuh.")
n.head("Sorotan di dalam halaman PDF")
n.line("Kata kunci dicari pada teks asli dokumen lewat searchText().")
n.line("Kotak sorotan dikirim ke PdfView sebagai prop highlights.")
n.line("Nomor halaman pada API 0-based, tampilan ke pengguna 1-based.")
n.head("Label diambil dari kode")
n.box("card", "Menyiapkan PDF...\nMemuat halaman buku...\nBerkas PDF tidak dapat ditampilkan.\nCoba Lagi\nGagal menyiapkan PDF. Periksa koneksi lalu coba lagi.")
n.head("Catatan rancangan")
n.line("Isi layar dilindungi FLAG_SECURE selama pembaca terbuka.")
n.guard()
pages.append(p)

# ----------------------------------------------------------- 4. PEMBACA TEKS
p = Page("wf-m-teks", "Wireframe Mobile - Pembaca Teks")
p.add(ST["t1"], "Tampilan Layar Pembaca Dokumen - ReaderScreen", PH_X, 24, 700, 22)
p.add(ST["faints"], "Sumber: mobile-app/src/screens/ReaderScreen.tsx (cabang teks)", PH_X, 48, 700, 14)
ph = Phone(p)
ph.at("muted", "Kembali", ph.ix, ph.cy, 62, 30)
ph.at("txtb", "Terjemah Hadits Arbain Nawawi", ph.ix + 70, ph.cy + 2, 118, 12)
ph.at("faint", "Wahidiyah", ph.ix + 70, ph.cy + 16, 118, 12)
icon_box(ph, ph.ix + 194, ph.cy + 7)
icon_box(ph, ph.ix + 214, ph.cy + 7)
ph.at("muted", "A-", ph.ix + 236, ph.cy + 4, 30, 26)
ph.at("muted", "A+", ph.ix + 270, ph.cy + 4, 30, 26)
ph.cy += 38
ph.at("hi", "Sorotan kuning: \"Wahidiyah\"", ph.ix, ph.cy, ph.iw - 110, 24)
ph.at("muted", "Daftar Hasil", ph.ix + ph.iw - 106, ph.cy, 78, 24)
ph.at("muted", "X", ph.ix + ph.iw - 24, ph.cy, 24, 24)
ph.cy += 32
ph.at("card", "", ph.ix, ph.cy, ph.iw, 402)
ph.at("muted", "", ph.ix + 16, ph.cy + 10, ph.iw - 32, 3)
ph.at("txtb", "Bagian 3", ph.ix + 12, ph.cy + 22, 120, 14)
ph.at("green", "Offline", ph.ix + ph.iw - 74, ph.cy + 20, 62, 16)
body_lines = [
    ("Kitab ini menghimpun sejumlah hadis yang dinisbatkan kepada", False),
    ("Imam an-Nawawi rahimahullah, dan diterangkan Wahidiyah, para ulama", True),
    ("dan para murid, sebagaimana lazim dalam khazanah ilmu hadis.", False),
    ("", False),
    ("Sebaliknya, para ulama menyatakan perbedaan itu penting untuk diperhatikan pembaca.", False),
]
by = ph.cy + 44
for text, hot in body_lines:
    if hot:
        ph.at("hi", text, ph.ix + 12, by, 268, 16)
    elif text:
        ph.at("txt", text, ph.ix + 12, by, 282, 16)
    by += 20
ph.at("faint", "Perpustakaan Digital Sholawat Wahidiyah", ph.ix + 12, ph.cy + 402 - 26, ph.iw - 24, 14)
ph.cy += 410
ph.at("muted", "Sebelumnya", ph.ix, ph.cy, 80, 26)
ph.at("muted", "Hal 3 / 120", ph.ix + ph.iw / 2 - 46, ph.cy, 92, 26)
ph.at("muted", "Berikutnya", ph.ix + ph.iw - 80, ph.cy, 80, 26)
n = Notes(p)
n.head("Susunan layar")
n.line("Bilah atas: Kembali, judul dan penulis, pencarian, unduh, A- dan A+.")
n.line("Pita sorotan memuat tombol Daftar Hasil untuk membuka panel hasil.")
n.line("Kartu halaman memuat nomor bagian, lencana Offline, dan teks naskah.")
n.line("Bilah bawah memindah halaman: Sebelumnya, Hal 3 / 120, Berikutnya.")
n.head("Label diambil dari kode")
n.box("card", "Menyiapkan lembaran naskah...\nOffline\nPerpustakaan Digital Sholawat Wahidiyah\nBagian 3")
n.head("Catatan rancangan")
n.line("Ukuran huruf dapat diubah A- dan A+ oleh pengguna.")
n.line("Berkas DOCX dan TXT dihitung halaman secara lokal saat diunduh.")
n.guard()
pages.append(p)

# -------------------------------------------------------------- 5. KALENDER
p = Page("wf-m-kalender", "Wireframe Mobile - Kalender")
p.add(ST["t1"], "Tampilan Layar Kalender Agenda - CalendarScreen", PH_X, 24, 700, 22)
p.add(ST["faints"], "Sumber: mobile-app/src/screens/CalendarScreen.tsx", PH_X, 48, 700, 14)
ph = Phone(p)
status_bar(ph)
ph.at("txtb", "November 2026", ph.ix, ph.cy, 120, 16)
ph.at("green", "Hari ini", ph.ix + ph.iw - 178, ph.cy, 56, 20)
ph.at("muted", "<", ph.ix + ph.iw - 116, ph.cy, 20, 20)
ph.at("muted", ">", ph.ix + ph.iw - 90, ph.cy, 20, 20)
ph.cy += 26
days = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
colw = ph.iw / 7.0
for i, d in enumerate(days):
    ph.at("faint", d, ph.ix + i * colw, ph.cy, colw, 12)
ph.cy += 16
dates = [[1, 2, 3, 4, 5, 6, 7], [8, 9, 10, 11, 12, 13, 14], [15, 16, 17, 18, 19, 20, 21],
         [22, 23, 24, 25, 26, 27, 28], [29, 30, 0, 0, 0, 0, 0]]
for row in dates:
    for i, d in enumerate(row):
        if d == 0:
            continue
        cx = ph.ix + i * colw
        if d == 8:
            ph.at("green", str(d), cx, ph.cy, colw - 3, 18)
        else:
            ph.at("txt", str(d), cx, ph.cy, colw - 3, 18)
        if d in (5, 8, 12, 19, 26):
            ph.at("dotG", "", cx + 7, ph.cy + 16, 5, 5)
    ph.cy += 20
ph.at("dotG", "", ph.ix, ph.cy, 6, 6)
ph.at("faint", "Agenda / Mujahadah Wahidiyah", ph.ix + 12, ph.cy - 1, 200, 12)
ph.cy += 12
ph.at("card", "", ph.ix, ph.cy, ph.iw, 62)
ph.at("cap", "TANGGAL TERPILIH", ph.ix + 10, ph.cy + 8, 160, 12)
ph.at("txtb", "Ahad, 8 November 2026", ph.ix + 10, ph.cy + 24, 200, 14)
ph.at("txt", "Agenda Besar Wahidiyah", ph.ix + 10, ph.cy + 42, 180, 12)
ph.at("faint", "08:00 - 10:00 WIB", ph.ix + 196, ph.cy + 42, 106, 12)
ph.cy += 70
ph.at("txtb", "Agenda Besar Wahidiyah", ph.ix, ph.cy, 160, 16)
ph.at("faint", "Semua Jadwal Resmi", ph.ix + ph.iw - 110, ph.cy + 2, 110, 12)
ph.cy += 22
filters = [("Semua", True), ("Kubro", False), ("Mujahadah", False), ("Pengajian", False)]
fx = ph.ix
for label, act in filters:
    w = 62 if label != "Mujahadah" else 76
    ph.at("green" if act else "muted", label, fx, ph.cy, w, 22)
    fx += w + 6
ph.cy += 30
ph.at("card", "", ph.ix, ph.cy, ph.iw, 78)
ph.at("gold", "Mujahadah", ph.ix + 10, ph.cy + 8, 74, 18)
ph.at("faint", "8 Nov 2026", ph.ix + ph.iw - 84, ph.cy + 10, 74, 14)
ph.at("txtb", "Mujahadah Kubro Rojabiyah", ph.ix + 10, ph.cy + 32, 206, 14)
ph.at("faint", "08:00 - 10:00", ph.ix + 226, ph.cy + 34, 76, 12)
ph.at("txt", "Masjid Agung Wahidiyah", ph.ix + 10, ph.cy + 52, 148, 12)
ph.at("green", "Rute Maps", ph.ix + 162, ph.cy + 50, 68, 16)
bottom_nav(ph, "Kalender")
ph.guard("kalender")
n = Notes(p)
n.head("Susunan layar")
n.line("Kartu kalender: bulan berjalan, tombol Hari ini, dan navigasi bulan.")
n.line("Baris nama hari dimulai Senin dan baris tanggal memakai titik agenda.")
n.line("Kartu tanggal terpilih memuat jam kegiatan dan lokasi.")
n.line("Agenda Besar Wahidiyah memakai filter kategori dan kartu agenda.")
n.head("Label diambil dari kode")
n.box("card", "Semua  |  Kubro  |  Mujahadah  |  Pengajian\nTANGGAL TERPILIH\nAgenda Besar Wahidiyah\nSemua Jadwal Resmi\nTidak ada agenda majelis khusus pada tanggal ini\nAgenda / Mujahadah Wahidiyah")
n.head("Catatan rancangan")
n.line("Rute Maps membuka tautan lokasi agenda pada aplikasi peta.")
n.guard()
pages.append(p)

# ------------------------------------------------------------------- 6. PRO
p = Page("wf-m-pro", "Wireframe Mobile - Pro")
p.add(ST["t1"], "Tampilan Layar Langganan Pro - ProScreen", PH_X, 24, 700, 22)
p.add(ST["faints"], "Sumber: mobile-app/src/screens/ProScreen.tsx", PH_X, 48, 700, 14)
ph = Phone(p)
status_bar(ph)
ph.at("card", "", ph.ix, ph.cy, ph.iw, 172)
ph.at("txtb", "Paket Bulanan", ph.ix + 12, ph.cy + 12, 140, 18)
ph.at("gold", "Masa 30 hari", ph.ix + ph.iw - 104, ph.cy + 12, 92, 18)
ph.at("txtb", "Rp 25.000", ph.ix + 12, ph.cy + 36, 100, 22)
ph.at("faint", "/bulan", ph.ix + 120, ph.cy + 44, 60, 14)
ph.at("muted", "", ph.ix + 12, ph.cy + 64, ph.iw - 24, 2)
for i, feat in enumerate(["Seluruh kitab bertanda Pro terbuka penuh",
                           "Dukungan pelanggan standar"]):
    ph.at("dotA", "", ph.ix + 14, ph.cy + 76 + i * 22, 10, 10)
    ph.at("txt", feat, ph.ix + 32, ph.cy + 74 + i * 22, 250, 14)
ph.at("green", "Berlangganan Sekarang", ph.ix + 12, ph.cy + 122, ph.iw - 24, 28)
ph.cy += 180
ph.at("card", "", ph.ix, ph.cy, ph.iw, 176)
ph.at("txtb", "Pindai QRIS untuk Membayar", ph.ix + 12, ph.cy + 10, 210, 14)
ph.at("faint", "Buka GoPay, OVO, Dana, BCA, atau aplikasi m-banking pilihan Anda.",
      ph.ix + 12, ph.cy + 26, 240, 12)
ph.at("icon", "", ph.ix + ph.iw - 34, ph.cy + 10, 22, 22)
ph.at("faint", "X", ph.ix + ph.iw - 34, ph.cy + 14, 22, 14)
ph.at("page", "", ph.ix + 12, ph.cy + 46, 84, 84)
ph.at("faint", "Kode QRIS", ph.ix + 12, ph.cy + 82, 84, 14)
ph.at("gold", "Berlaku hingga: 14:59", ph.ix + 108, ph.cy + 52, 140, 20)
ph.at("txt", "Total Tagihan:", ph.ix + 108, ph.cy + 82, 100, 14)
ph.at("txtb", "Rp 25.000", ph.ix + 108, ph.cy + 98, 120, 16)
ph.at("green", "Salin Tautan", ph.ix + 108, ph.cy + 122, 120, 22)
ph.cy += 184
ph.at("faint", "Panel QRIS tampil setelah tombol Berlangganan Sekarang ditekan", ph.ix, ph.cy, ph.iw, 12)
bottom_nav(ph, "Pro")
ph.guard("pro")
n = Notes(p)
n.head("Susunan layar")
n.line("Satu kartu paket: judul, lencana masa, harga, dan daftar keuntungan.")
n.line("Tombol Berlangganan Sekarang membuat tagihan QRIS lewat server.")
n.line("Panel QRIS memuat kode, hitung mundur, nominal, dan satu aksi salin.")
n.head("Label diambil dari kode")
n.box("card", "Paket Bulanan\nRp 25.000 /bulan\nSeluruh kitab bertanda Pro terbuka penuh\nDukungan pelanggan standar\nBerlangganan Sekarang\nPindai QRIS untuk Membayar\nBerlaku hingga: 14:59\nTotal Tagihan:\nSalin Tautan\nPaket Sedang Aktif")
n.head("Catatan rancangan")
n.line("Pengujian pembayaran memakai lingkungan sandbox, bukan produksi.")
n.line("Tamu dapat membuka halaman Pro, tetapi tagihan butuh sesi masuk.")
n.guard()
pages.append(p)

# ---------------------------------------------------------------- 7. PROFIL
p = Page("wf-m-profil", "Wireframe Mobile - Profil")
p.add(ST["t1"], "Tampilan Layar Profil - ProfileScreen", PH_X, 24, 700, 22)
p.add(ST["faints"], "Sumber: mobile-app/src/screens/ProfileScreen.tsx", PH_X, 48, 700, 14)
ph = Phone(p)
status_bar(ph)
ph.at("card", "", ph.ix, ph.cy, ph.iw, 150)
ph.at("icon", "", ph.ix + 14, ph.cy + 14, 40, 40)
ph.at("txtb", "Mode Tamu", ph.ix + 66, ph.cy + 18, 140, 16)
ph.at("txt", "Anda sedang menjelajah tanpa akun. Masuk untuk membaca kitab,",
      ph.ix + 14, ph.cy + 62, 286, 14)
ph.at("txt", "menyimpan progres, dan berlangganan Pro.", ph.ix + 14, ph.cy + 78, 286, 14)
ph.at("green", "Masuk / Daftar", ph.ix + 14, ph.cy + 104, 140, 26)
ph.cy += 158
ph.at("cap", "BANTUAN & INFO", ph.ix + 4, ph.cy, 200, 12)
ph.cy += 16
ph.at("card", "", ph.ix, ph.cy, ph.iw, 92)
ph.at("txtb", "Pembaruan Aplikasi", ph.ix + 12, ph.cy + 10, 160, 14)
ph.at("faint", "v0.2.2 (Alpha) - Ketuk untuk cek versi baru", ph.ix + 12, ph.cy + 26, 240, 12)
ph.at("muted", "", ph.ix + 12, ph.cy + 44, ph.iw - 24, 1)
ph.at("txtb", "Pusat Bantuan", ph.ix + 12, ph.cy + 50, 160, 14)
ph.at("muted", "", ph.ix + 12, ph.cy + 68, ph.iw - 24, 1)
ph.at("txtb", "Tentang", ph.ix + 12, ph.cy + 74, 160, 14)
ph.cy += 100
ph.at("faint", "Wahidiyah Book - v0.2.2 (Alpha)", ph.ix, ph.cy, ph.iw, 14)
ph.cy += 22
ph.at("cap", "PENGATURAN & SESI (bILA SUDAH MASUK)", ph.ix + 4, ph.cy, 260, 12)
ph.cy += 16
ph.at("card", "", ph.ix, ph.cy, ph.iw, 38)
ph.at("txtb", "Keluar dari Sesi", ph.ix + 12, ph.cy + 10, 160, 14)
bottom_nav(ph, "Profil")
ph.guard("profil")
n = Notes(p)
n.head("Susunan layar")
n.line("Mode tamu: kartu Mode Tamu dengan tombol Masuk / Daftar.")
n.line("Blok BANTUAN & INFO memuat pembaruan, bantuan, dan tentang.")
n.line("Saat sudah masuk, kartu DATA AKUN dan LAYANAN & LANGGANAN muncul.")
n.line("Menu Pro dan Riwayat Langganan hanya tampil bila belum Pro.")
n.head("Label diambil dari kode")
n.box("card", "Mode Tamu\nMasuk / Daftar\nBANTUAN & INFO\nPembaruan Aplikasi\nv0.2.2 (Alpha) - Ketuk untuk cek versi baru\nPusat Bantuan\nTentang\nDATA AKUN\nLAYANAN & LANGGANAN\nBerlangganan Member Pro\nRiwayat Langganan\nPENGATURAN & SESI\nKeluar dari Sesi")
n.head("Catatan rancangan")
n.line("Pemeriksaan pembaruan OTA aktif pada aplikasi yang terpasang.")
n.guard()
pages.append(p)

# ----------------------------------------------------------------- 8. MASUK
p = Page("wf-m-masuk", "Wireframe Mobile - Masuk")
p.add(ST["t1"], "Tampilan Sheet Masuk dan Pendaftaran - AuthScreen", PH_X, 24, 700, 22)
p.add(ST["faints"], "Sumber: mobile-app/src/screens/AuthScreen.tsx dan AuthModal.tsx", PH_X, 48, 700, 14)
ph = Phone(p)
ph.at("dim", "", ph.sx, ph.sy, ph.sw, 46)
sheet_top = ph.sy + 46
ph.at("sheet", "", ph.sx, sheet_top, ph.sw, ph.bottom - sheet_top)
ph.at("bar", "", ph.ix + ph.iw / 2 - 22, sheet_top + 10, 44, 5)
ph.at("icon", "", ph.ix + ph.iw - 26, sheet_top + 8, 20, 20)
ph.at("faint", "X", ph.ix + ph.iw - 26, sheet_top + 11, 20, 14)
ph.cy = sheet_top + 38
ph.at("txtb", "Mobile-app-ebook", ph.ix + ph.iw / 2 - 70, ph.cy, 140, 18)
ph.cy += 26
ph.at("green", "Masuk", ph.ix, ph.cy, ph.iw / 2 - 4, 26)
ph.at("muted", "Daftar Akun", ph.ix + ph.iw / 2 + 4, ph.cy, ph.iw / 2 - 4, 26)
ph.cy += 34
ph.at("cap", "ALAMAT EMAIL", ph.ix + 4, ph.cy, 160, 12)
ph.cy += 14
ph.at("card", "nama@email.com", ph.ix, ph.cy, ph.iw, 30)
ph.cy += 38
ph.at("cap", "PASSWORD", ph.ix + 4, ph.cy, 120, 12)
ph.at("faint", "Lupa password?", ph.ix + ph.iw - 110, ph.cy, 110, 12)
ph.cy += 14
ph.at("card", "Minimal 8 karakter", ph.ix, ph.cy, ph.iw, 30)
ph.cy += 40
ph.at("green", "Masuk", ph.ix, ph.cy, ph.iw, 30)
ph.cy += 38
ph.at("card", "Masuk dengan Google", ph.ix, ph.cy, ph.iw, 30)
ph.cy += 40
ph.at("faint", "Sesi login Google dibuka di browser, lalu kembali ke aplikasi", ph.ix, ph.cy, ph.iw, 12)
n = Notes(p)
n.head("Susunan sheet")
n.line("Sheet dari bawah dengan bilah pegangan dan ikon X untuk menutup.")
n.line("Judul aplikasi, lalu tab Masuk dan Daftar Akun.")
n.line("Tab Masuk: alamat email, password, dan tautan lupa password.")
n.line("Satu tombol Masuk dan satu tombol Masuk dengan Google.")
n.head("Isi tab Daftar Akun")
n.line("Nama lengkap, alamat email, nomor WhatsApp, dan password.")
n.line("Konfirmasi password, tombol Daftar Sekarang, dan Daftar dengan Google.")
n.head("Label diambil dari kode")
n.box("card", "Mobile-app-ebook\nMasuk  |  Daftar Akun\nAlamat email - nama@email.com\nPassword - Minimal 8 karakter\nLupa password?\nMasuk\nMasuk dengan Google\nPassword minimal 8 karakter.\nMasukkan nomor WhatsApp yang valid (8-15 digit).")
n.head("Catatan rancangan")
n.line("Ikon X membatalkan aksi tertunda tanpa kotak pesan konfirmasi.")
n.guard()
pages.append(p)


def merge_into(target, merge_pages):
    import re
    src = open(target, encoding="utf-8").read()
    for pg in merge_pages:
        pat = re.compile(r'\s*<diagram id="%s"[^>]*>.*?</diagram>' % re.escape(pg.pid), re.S)
        src = pat.sub("", src)
        src = src.replace("</mxfile>", pg.xml() + "</mxfile>")
    with open(target, "w", encoding="utf-8") as f:
        f.write(src)
    return len(merge_pages)


if "--merge" in sys.argv:
    n = merge_into(TARGET, pages)
    print("OK  merge %d halaman wireframe mobile ke %s" % (n, os.path.basename(TARGET)))
else:
    body = ('<mxfile host="app.diagrams.net" agent="build_wireframe_mobile.py" version="24.0.0" type="device">'
            + "".join(pg.xml() for pg in pages) + "</mxfile>")
    with open(os.path.join(HERE, "Wireframe-Mobile.drawio"), "w", encoding="utf-8") as f:
        f.write(body)
    print("OK  Wireframe-Mobile.drawio (%d halaman)" % len(pages))
