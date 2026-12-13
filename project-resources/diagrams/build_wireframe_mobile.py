# -*- coding: utf-8 -*-
"""Wireframe TAMPILAN MOBILE Wahidiyah Book - satu mockup layar per halaman.

Berbeda dari halaman "Wireframe" (peta layar abstrak), berkas ini memuat
tampilan layar yang sebenarnya: bingkai telepon, bilah atas, isi layar, dan
navigasi bawah. Label disitasi dari kode aplikasi
(mobile-app/src/screens/*.tsx dan components/BookSearchPanel.tsx).

Pakai: python build_wireframe_mobile.py --merge
"""
import os
import sys
import html

HERE = os.path.dirname(os.path.abspath(__file__))
TARGET = os.path.join(HERE, "Mobile-app-ebook.drawio")

ST = {
    "body": "rounded=1;arcSize=6;whiteSpace=wrap;html=1;fillColor=#1D1B17;strokeColor=#1D1B17;",
    "screen": "rounded=1;arcSize=3;whiteSpace=wrap;html=1;fillColor=#FBF8F3;strokeColor=#E4D9C6;",
    "page": "rounded=1;arcSize=2;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#C8BFAF;",
    "el": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#E4D9C6;fontColor=#1D1B17;fontSize=11;align=left;spacingLeft=8;verticalAlign=middle;",
    "primary": "rounded=1;arcSize=10;whiteSpace=wrap;html=1;fillColor=#14523A;strokeColor=#0E3D2C;fontColor=#FFFFFF;fontSize=11;",
    "gold": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#FBF4DC;strokeColor=#E5C877;fontColor=#7A5608;fontSize=11;align=left;spacingLeft=8;",
    "hi": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#FEF9C3;strokeColor=#FDE047;fontColor=#1D1B17;fontSize=11;align=left;spacingLeft=8;",
    "nav": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#F0E8DA;strokeColor=#E4D9C6;fontColor=#5A544C;fontSize=11;align=left;spacingLeft=8;",
    "txt": "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;fontColor=#1D1B17;fontSize=11;align=left;spacingLeft=2;",
    "txtFaint": "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;fontColor=#B3A995;fontSize=11;align=left;spacingLeft=2;",
    "txtHi": "rounded=0;whiteSpace=wrap;html=1;fillColor=#FDE047;strokeColor=none;fontColor=#1D1B17;fontSize=11;fontStyle=1;align=left;spacingLeft=2;",
    "t1": "text;html=1;fontSize=18;fontStyle=1;fontColor=#1D1B17;align=left;",
    "t3": "text;html=1;fontSize=13;fontStyle=1;fontColor=#1D1B17;align=left;",
    "caps": "text;html=1;fontSize=12;fontColor=#5A544C;align=left;",
}
W, H = 340, 700


class Page:
    def __init__(self, pid, name, w=1000, h=800):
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


def screen(p, x, y, title, subtitle, top=None, pre=(), rows=(), bottom=None, page_lines=None):
    p.add(ST["t3"], title, x, y - 28, 560, 20)
    p.add(ST["caps"], subtitle, x, y - 8, 600, 18)
    p.add(ST["body"], "", x, y + 16, W, H)
    sx, sy, sw, sh = x + 9, y + 25, W - 18, H - 18
    p.add(ST["screen"], "", sx, sy, sw, sh)
    cy = sy + 12
    if top:
        kind, label, th = top
        p.add(ST[kind], label, sx + 10, cy, sw - 20, th)
        cy += th + 8
    for kind, label, rh in pre:
        p.add(ST[kind], label, sx + 10, cy, sw - 20, rh)
        cy += rh + 8
    if page_lines:
        ph = 430
        p.add(ST["page"], "", sx + 16, cy, sw - 32, ph)
        ly = cy + 12
        for text, hot in page_lines:
            style = ST["txtHi"] if hot else (ST["txtFaint"] if text.startswith(".") else ST["txt"])
            p.add(style, text, sx + 26, ly, sw - 52, 18)
            ly += 20
        cy += ph + 10
    for kind, label, rh in rows:
        p.add(ST[kind], label, sx + 10, cy, sw - 20, rh)
        cy += rh + 8
    if bottom:
        kind, label, bh = bottom
        p.add(ST[kind], label, sx + 10, sy + sh - bh - 12, sw - 20, bh)
    return sx, sy, sw, sh


NAVROW = ("nav", "Navigasi bawah: Beranda / Kalender / Pro / Profil", 30)
pages = []

p = Page("wf-m-beranda", "Wireframe Mobile - Beranda")
screen(p, 330, 60, "Layar Beranda (HomeScreen)",
       "Katalog buku Wahidiyah dua kolom, lencana PRO untuk kitab terkunci",
       top=NAVROW,
       rows=[("primary", "Katalog Buku Wahidiyah", 34),
             ("nav", "Filter akses: Semua / Gratis / Pro", 30),
             ("el", "Lembaran Sholawat Wahidiyah", 38),
             ("gold", "PRO", 26),
             ("el", "Panduan Mujahadah Wahidiyah", 38),
             ("gold", "PRO", 26),
             ("el", "Terjemah Hadits Arbain Nawawi", 38),
             ("nav", "Tarik untuk menyegarkan katalog", 30),
             ("el", "Memuat katalog buku...", 26)],
       bottom=NAVROW)
pages.append(p)

p = Page("wf-m-cari", "Wireframe Mobile - Pencarian")
screen(p, 330, 60, "Panel Pencarian (BookSearchPanel)",
       "Cari kata atau kalimat; hasil memuat cuplikan bersorotan kuning dan lompat halaman",
       top=("nav", "Cari", 30),
       rows=[("el", "Ketik kata atau kalimat...", 32),
             ("primary", "Cari", 32),
             ("nav", "Mencari pada indeks buku...", 26),
             ("gold", "12 cocok di 3 halaman", 28),
             ("el", "Halaman 12 | 2 cocok", 26),
             ("hi", "...cuplikan dengan kata yang dicari disorot kuning...", 42),
             ("primary", "Lompat Hal. 12", 30),
             ("el", "Halaman 34 | 1 cocok", 26),
             ("hi", "...cuplikan halaman lain...", 40),
             ("primary", "Lompat Hal. 34", 30),
             ("nav", "Ketik kata atau kalimat untuk menyorot kuning bagian yang dicari dan melompat ke halamannya.", 54)])
pages.append(p)

p = Page("wf-m-pdf", "Wireframe Mobile - Pembaca PDF")
screen(p, 330, 60, "Pembaca PDF (ReaderScreen)",
       "Halaman PDF dirender PDFium; kata yang cocok disorot kuning tepat di atas teks halaman",
       top=("nav", "Kembali | Hal 3/120 | Cari", 30),
       pre=[("hi", "Sorotan: Wahidiyah | 2 bidang di halaman PDF", 30),
            ("nav", "Tutup teks", 26)],
       page_lines=[("Terjemah Hadits Arbain Nawawi", False),
                    ("Bab: Kitab pembagian yang...", False),
                    (" comprising hadis yang...", False),
                    ("diterangkan Wahidiyah, para ulama", True),
                    ("dan para...", False),
                    (".warisan...", False),
                    (".(jumlah hadis 42)", False),
                    (".Imam an-Nawawi...", False),
                    (".menyebutkan...", False),
                    (".bahwa hadis itu...", False),
                    (".diriwayatkan oleh...", False),
                    (".dalam kitab...", False),
                    (".dan dijelaskan...", False),
                    (".dalambab...", False),
                    (".takhrij...", False),
                    (".riwayat...", False),
                    (".ditulis...", False),
                    (".dalam...", False),
                    ("....", False)],
       bottom=("nav", "Perpustakaan Digital Sholawat Wahidiyah", 30))
pages.append(p)

p = Page("wf-m-teks", "Wireframe Mobile - Pembaca Teks")
screen(p, 330, 60, "Pembaca DOCX/TXT dan Indeks Materi (ReaderScreen)",
       "Teks dokumen dengan sorotan kuning, ukuran huruf A- dan A+, lompat halaman",
       top=("nav", "Kembali | Terjemah Hadits Arbain Nawawi | A- A+ | Cari", 34),
       rows=[("hi", "Sorotan kuning: Wahidiyah | Daftar Hasil", 30),
             ("el", "Teks halaman dengan kata yang diberi latar kuning, sisanya tetap hitam. Bagian ini menampilkan paragraf-regular yang dibaca pengguna sambil mencari rujukan.", 62),
             ("el", "...paragraf berikutnya pada halaman yang sama...", 30),
             ("gold", "Indeks Materi: alquran | hadis | mujahadah | sholawat", 34),
             ("nav", "Panel hasil: 12 cocok di 3 halaman | Lompat Hal. 5", 30),
             ("el", "Bagian 3", 24),
             ("nav", "Offline", 26),
             ("nav", "Sebelumnya | Hal 3 / 120 | Berikutnya", 30)],
       bottom=("nav", "Perpustakaan Digital Sholawat Wahidiyah", 30))
pages.append(p)

p = Page("wf-m-kalender", "Wireframe Mobile - Kalender")
screen(p, 330, 60, "Layar Kalender (CalendarScreen)",
       "Kalender Sen-Ahad dengan agenda amaliyah dan filter kategori",
       top=("primary", "Hari ini", 30),
       rows=[("nav", "Agenda / Mujahadah Wahidiyah", 26),
             ("nav", "Filter: Semua | Kubro | Mujahadah | Pengajian", 30),
             ("el", "Matriks kalender Sen-Ahad, tanggal 8 disorot", 70),
             ("caps", "TANGGAL TERPILIH", 22),
             ("el", "Agenda Besar Wahidiyah | Semua Jadwal Resmi", 28),
             ("el", "Tanggal, jam kegiatan, lokasi, dan rute Maps", 40),
             ("primary", "Rute Maps", 30),
             NAVROW])
pages.append(p)

p = Page("wf-m-pro", "Wireframe Mobile - Pro")
screen(p, 330, 60, "Layar Pro dan QRIS (ProScreen)",
       "Penawaran langganan Pro dan pembayaran QRIS lewat Midtrans Sandbox",
       top=("nav", "Kembali | Pro", 30),
       rows=[("el", "Paket Bulanan", 30),
             ("gold", "Rp 25.000 /bulan", 38),
             ("el", "Seluruh kitab bertanda Pro terbuka penuh", 28),
             ("el", "Dukungan pelanggan standar", 28),
             ("primary", "Berlangganan Sekarang", 34),
             ("nav", "Paket Sedang Aktif", 30),
             ("el", "Pindai QRIS untuk Membayar | QR / Berlaku hingga 14:59", 34),
             ("nav", "Total Tagihan:", 26),
             ("primary", "Salin Tautan", 32)],
       bottom=NAVROW)
pages.append(p)

p = Page("wf-m-profil", "Wireframe Mobile - Profil")
screen(p, 330, 60, "Layar Profil (ProfileScreen)",
       "Status akun, menu langganan, pengaturan, dan keluar dari sesi",
       top=("nav", "Kembali | Profil", 30),
       rows=[("el", "Mode Tamu / DATA AKUN: nama, email, nomor WhatsApp", 34),
             ("primary", "Masuk / Daftar", 32),
             ("nav", "Cek Pembaruan OTA", 28),
             ("caps", "LAYANAN & LANGGANAN", 22),
             ("gold", "Berlangganan Member Pro | Buka seluruh kitab & amalan eksklusif", 40),
             ("el", "Riwayat Langganan", 30),
             ("caps", "PENGATURAN & SESI", 22),
             ("el", "Keluar dari Sesi", 30),
             ("nav", "Versi aplikasi 0.2.2", 26),
             NAVROW])
pages.append(p)

p = Page("wf-m-masuk", "Wireframe Mobile - Masuk")
screen(p, 330, 60, "Layar Masuk dan Daftar (AuthScreen)",
       "Autentikasi email dan kata sandi, dengan pintas masuk Google",
       top=("nav", "Kembali", 30),
       rows=[("t3", "Mobile-app-ebook", 30),
             ("nav", "Masuk ke akun Wahidiyah Book", 26),
             ("el", "Email", 34),
             ("el", "Kata sandi", 34),
             ("nav", "Lupa password?", 26),
             ("primary", "Masuk", 36),
             ("nav", "atau", 22),
             ("el", "Masuk dengan Google", 34),
             ("nav", "Belum punya akun?", 26),
             ("primary", "Daftar Sekarang", 36),
             ("nav", "Dengan mendaftar, Anda menyetujui ketentuan layanan.", 44)])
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
