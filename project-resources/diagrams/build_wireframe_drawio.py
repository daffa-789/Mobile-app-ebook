# -*- coding: utf-8 -*-
"""Wireframe panel admin dan landing page Wahidiyah Book.

Halaman yang dibangun:
  wf-mobile      Ringkasan 6 layar aplikasi mobile (Gambar 3.7 naskah)
  wf-landing     Halaman publikah unduh aplikasi
  adm-dashboard  Ringkasan eksekutif panel admin
  adm-buku       Tab Manajemen Buku
  adm-pengguna   Tab Manajemen Pengguna
  adm-agenda     Tab Agenda dan Kegiatan
  adm-log        Tab Log dan Transaksi
  adm-dialog     Dialog tambah dan ubah buku

Label antarmuka dikutip verbatim dari kode aplikasi:
  src/admin-page/App.tsx, features/admin/* (OverviewTab, BooksTab,
  UsersTab, EventsTab, LogsTab, BookModal, AdminSidebar, AdminHeader)
  src/landing-page/components/* (LandingNavbar, HeroSection,
  FeaturesSection, PreviewSection)

Ukuran kanvas admin 1360 x 1110 dan ringkasan mobile 1000 x 1330 dikunci
agar rasio gambar di naskah proposal tidak berubah.

Pakai: python build_wireframe_drawio.py --merge
"""
import os
import sys
import html

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "Wireframe-Wahidiyah-Book.drawio")
TARGET = os.path.join(HERE, "Mobile-app-ebook.drawio")

ST = {
    "body": "rounded=1;arcSize=10;whiteSpace=wrap;html=1;fillColor=#1D1B17;strokeColor=#1D1B17;",
    "screen": "rounded=1;arcSize=3;whiteSpace=wrap;html=1;fillColor=#FBF8F3;strokeColor=#E4D9C6;",
    "card": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#E4D9C6;"
            "fontColor=#1D1B17;fontSize=10;align=left;spacingLeft=8;verticalAlign=middle;",
    "muted": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#F0E8DA;strokeColor=#E4D9C6;"
             "fontColor=#5A544C;fontSize=10;align=left;spacingLeft=8;verticalAlign=middle;",
    "primary": "rounded=1;arcSize=10;whiteSpace=wrap;html=1;fillColor=#14523A;strokeColor=#0E3D2C;"
               "fontColor=#FFFFFF;fontSize=10;",
    "gold": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#FBF4DC;strokeColor=#E5C877;"
            "fontColor=#7A5608;fontSize=10;align=left;spacingLeft=8;",
    "hi": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#FEF9C3;strokeColor=#FDE047;"
          "fontColor=#1D1B17;fontSize=10;align=left;spacingLeft=8;",
    "side": "rounded=0;whiteSpace=wrap;html=1;fillColor=#082D20;strokeColor=#041C14;"
            "fontColor=#F7F2E9;fontSize=11;align=left;spacingLeft=16;verticalAlign=middle;",
    "sideA": "rounded=0;whiteSpace=wrap;html=1;fillColor=#14523A;strokeColor=#041C14;"
             "fontColor=#FFFFFF;fontSize=11;fontStyle=1;align=left;spacingLeft=16;verticalAlign=middle;",
    "dark": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#082D20;strokeColor=#0E3D2C;"
            "fontColor=#E5C877;fontSize=11;align=left;spacingLeft=8;",
    "line": "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;fontColor=#1D1B17;"
            "fontSize=10;align=left;",
    "lineb": "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;fontColor=#1D1B17;"
             "fontSize=11;fontStyle=1;align=left;",
    "faint": "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;fontColor=#8C857B;"
             "fontSize=10;align=left;",
    "faints": "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;fontColor=#8C857B;"
              "fontSize=9;align=left;",
    "greenT": "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;fontColor=#14523A;"
              "fontSize=10;fontStyle=1;align=left;",
    "t1": "text;html=1;fontSize=18;fontStyle=1;fontColor=#1D1B17;align=left;",
    "t3": "text;html=1;fontSize=12;fontStyle=1;fontColor=#1D1B17;align=left;",
    "serif": "text;html=1;fontSize=22;fontStyle=1;fontFamily=Georgia;fontColor=#1D1B17;align=left;",
    "serifc": "text;html=1;fontSize=20;fontStyle=1;fontFamily=Georgia;fontColor=#1D1B17;align=center;",
    "caps": "text;html=1;fontSize=11;fontColor=#5A544C;align=left;",
    "cap": "text;html=1;fontSize=9;fontStyle=1;fontColor=#7C756C;align=left;",
    "dot": "rounded=1;arcSize=100;whiteSpace=wrap;html=1;fillColor=#CFCAC2;strokeColor=none;",
    "dotA": "rounded=1;arcSize=100;whiteSpace=wrap;html=1;fillColor=#14523A;strokeColor=none;",
    "dotG": "rounded=1;arcSize=100;whiteSpace=wrap;html=1;fillColor=#B8860B;strokeColor=none;",
    "icon": "rounded=1;arcSize=20;whiteSpace=wrap;html=1;fillColor=#F0E8DA;strokeColor=#C8BFAF;",
}


class Page:
    def __init__(self, pid, name, w=1360, h=1110):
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
                '<mxGraphModel dx="1600" dy="1000" grid="1" gridSize="10" guides="1" '
                'tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" '
                'pageWidth="%g" pageHeight="%g" math="0" shadow="0" background="#FFFFFF">'
                '<root><mxCell id="0"/><mxCell id="1" parent="0"/>'
                % (self.pid, html.escape(self.name, quote=True), self.w, self.h))
        return head + "".join(self.cells) + "</root></mxGraphModel></diagram>"


def mini_phone(p, x, y, title, rows, nav=None):
    """Kerangka layar telepon ringkas untuk halaman ringkasan."""
    p.add(ST["t3"], title, x, y - 22, 260, 18)
    p.add(ST["body"], "", x, y, 260, 520)
    sx, sy, sw, sh = x + 7, y + 7, 246, 506
    p.add(ST["screen"], "", sx, sy, sw, sh)
    cy = sy + 10
    for kind, label, rh in rows:
        p.add(ST[kind], label, sx + 10, cy, sw - 20, rh)
        cy += rh + 6
    if nav:
        p.add(ST["muted"], nav, sx, sy + sh - 30, sw, 30)


def admin_shell(p, caption, active_index, title="Panel Admin Wahidiyah Book"):
    """Sidebar gelap, bilah atas, dan area konten panel admin."""
    p.add(ST["t1"], title, 40, 24, 700, 26)
    p.add(ST["caps"], caption, 40, 50, 1000, 18)
    p.add(ST["side"], "", 40, 80, 250, 960)
    p.add(ST["sideA"], "Admin", 40, 80, 250, 56)
    items = ["Dashboard", "Manajemen Buku", "Manajemen Pengguna",
             "Agenda dan Kegiatan", "Log dan Transaksi"]
    cy = 148
    for i, it in enumerate(items):
        p.add(ST["sideA"] if i == active_index else ST["side"], it, 40, cy, 250, 44)
        cy += 48
    p.add(ST["card"], "", 300, 80, 990, 56)
    p.add(ST["muted"], "Menu", 312, 92, 44, 32)
    p.add(ST["icon"], "DA", 1206, 92, 32, 32)
    p.add(ST["icon"], "", 1246, 92, 32, 32)
    return 300, 150, 990, 890


pages = []

# ------------------------------------------------- 0. RINGKASAN LAYAR MOBILE
p = Page("wf-mobile", "Wireframe Mobile - Ringkasan", 1000, 1330)
p.add(ST["t1"], "Ringkasan Tampilan Layar Aplikasi Mobile", 40, 24, 800, 26)
p.add(ST["caps"], "Enam layar utama aplikasi (Rancangan - tahap proposal penelitian)", 40, 50, 900, 18)
NAV = "Beranda  |  Kalender  |  Pro  |  Profil"
mini_phone(p, 60, 110, "Beranda (HomeScreen)", [
    ("muted", "Kisi buku 2 kolom", 40),
    ("gold", "Sampul dengan lencana PRO", 34),
    ("card", "Judul buku dan sinopsis", 34),
    ("muted", NAV, 30),
])
mini_phone(p, 370, 110, "Kalender (CalendarScreen)", [
    ("muted", "November 2026  |  Hari ini", 30),
    ("card", "Matriks kalender Sen-Ahad", 46),
    ("gold", "Tanggal terpilih", 30),
    ("muted", "Filter kategori agenda", 30),
    ("muted", NAV, 30),
])
mini_phone(p, 680, 110, "Langganan Pro (ProScreen)", [
    ("card", "Paket Bulanan  |  Masa 30 hari", 30),
    ("primary", "Rp 25.000 /bulan", 30),
    ("muted", "Daftar keuntungan", 34),
    ("gold", "Panel QRIS dan hitung mundur", 40),
    ("muted", NAV, 30),
])
mini_phone(p, 60, 700, "Pembaca PDF (ReaderScreen)", [
    ("muted", "Kembali  |  Hal 3/120  |  Cari", 30),
    ("hi", "Sorotan di dalam halaman PDF", 32),
    ("card", "Kanvas PDF native", 50),
    ("muted", "Belum ada bilah bawah saat membaca", 30),
])
mini_phone(p, 370, 700, "Profil (ProfileScreen)", [
    ("card", "Mode Tamu  |  Masuk / Daftar", 40),
    ("muted", "BANTUAN & INFO", 30),
    ("card", "Pembaruan  |  Bantuan  |  Tentang", 40),
    ("muted", NAV, 30),
])
mini_phone(p, 680, 700, "Masuk (AuthScreen)", [
    ("muted", "Masuk  |  Daftar Akun", 28),
    ("card", "Alamat email", 30),
    ("card", "Password  |  Lupa password?", 30),
    ("primary", "Masuk", 30),
    ("muted", "Masuk dengan Google", 30),
])
pages.append(p)

# ------------------------------------------------------------ 1. LANDING PAGE
p = Page("wf-landing", "Wireframe Landing Page", 1360, 1560)
p.add(ST["t1"], "Wireframe Halaman Publikah Wahidiyah Book", 40, 24, 800, 26)
p.add(ST["caps"], "Halaman pengunduhan aplikasi (rancangan proyek, di luar lingkup proposal)", 40, 50, 900, 18)
p.add(ST["card"], "", 40, 90, 1280, 64)
p.add(ST["primary"], "", 60, 102, 40, 40)
p.add(ST["lineb"], "Mobile-app-ebook", 112, 108, 260, 20)
p.add(ST["serifc"], "Khazanah Keilmuan & Amaliyah Wahidiyah dalam Satu Genggaman", 190, 182, 980, 34)
p.add(ST["faint"], "Aplikasi mobile resmi Mobile-app-ebook menghadirkan kemudahan membaca Lembaran Sholawat "
                   "Wahidiyah, panduan mujahadah berharokat rapi, kalender agenda amaliyah, serta akses dokumen "
                   "luring (offline) langsung di ponsel Android Anda.", 250, 228, 860, 40)
p.add(ST["primary"], "Unduh Apk 0.2.2", 570, 290, 220, 44)
trust = ["100% Gratis & Bebas Iklan", "Naskah Resmi & Terverifikasi", "Ringan & Dukung Mode Offline"]
tx = 320
for t in trust:
    p.add(ST["muted"], t, tx, 356, 250, 30)
    p.add(ST["dotA"], "", tx + 14, 368, 8, 8)
    tx += 270
p.add(ST["greenT"], "FITUR UTAMA APLIKASI MOBILE", 540, 430, 280, 16)
p.add(ST["serifc"], "Dirancang Khusus untuk Kenyamanan Beribadah & Belajar", 180, 456, 1000, 32)
feat = [
    ("Koleksi Kitab Sholawat", "Lengkap & Sahih",
     "Akses Lembaran Sholawat Wahidiyah berharokat rapi, Panduan Mujahadah, Terjemah Hadits Arbain, dan literatur resmi.",
     ["Teks Arab jernih berharokat lengkap", "Terjemahan bahasa Indonesia baku", "Faidah & adab pengamalan terinci"]),
    ("Pembaca PDF Nyaman & Ramah Mata", "Optimal di Layar",
     "Pembaca dokumen dengan continuous scrolling, bookmark cerdas, zoom fleksibel, dan mode malam pelindung mata.",
     ["Navigasi daftar isi & lompat bab cepat", "Tampilan adaptif vertikal & horizontal", "Penyimpan halaman bacaan terakhir"]),
    ("Agenda & Kalender Amaliyah", "Pengingat Otomatis",
     "Jadwal terpadu peringatan amaliyah, Mujahadah Daerah, Mujahadah Kubro, serta panduan amaliyah yaumiyyah.",
     ["Kalender Hijriyah & Masehi tersinkron", "Detail waktu dan lokasi mujahadah resmi", "Pengingat amaliyah harian & mingguan"]),
    ("Mode Luring (Offline) & Ringan", "Hemat Kuota",
     "Unduh kitab sekali dan nikmati bacaan di mana saja tanpa memerlukan koneksi internet aktif.",
     ["Tersimpan aman di penyimpanan internal", "Performa responsif pada RAM 2GB+", "Nol iklan pengganggu saat beramaliyah"]),
]
fx, fy = 80, 516
for i, (judul, lencana, ket, butir) in enumerate(feat):
    p.add(ST["card"], "", fx, fy, 600, 210)
    p.add(ST["primary"], "", fx + 20, fy + 20, 44, 44)
    p.add(ST["muted"], lencana, fx + 450, fy + 28, 130, 22)
    p.add(ST["serif"], judul, fx + 20, fy + 80, 540, 26)
    p.add(ST["faints"], ket, fx + 20, fy + 114, 560, 34)
    by = fy + 150
    for b in butir:
        p.add(ST["dotA"], "", fx + 22, by + 4, 8, 8)
        p.add(ST["faints"], b, fx + 38, by, 520, 14)
        by += 18
    if i % 2 == 0:
        fx = 720
    else:
        fx, fy = 80, fy + 230
p.add(ST["greenT"], "PREVIEW ANTARMUKA APLIKASI", 520, 1000, 320, 16)
p.add(ST["serifc"], "Preview Antarmuka: Bersih, Khusyuk & Minimalis", 180, 1026, 1000, 32)
tabs = ["Beranda Aplikasi", "Pembaca PDF", "Kalender Agenda", "Profil Pengguna"]
tbx = 320
for t in tabs:
    p.add(ST["primary"] if t == tabs[0] else ST["muted"], t, tbx, 1080, 180, 32)
    tbx += 190
p.add(ST["body"], "", 600, 1140, 160, 330)
p.add(ST["screen"], "Tangkapan layar tab aktif", 608, 1148, 144, 314)
p.add(ST["faint"], "Area kaki halaman masih kosong pada versi sekarang", 40, 1490, 1280, 16)
pages.append(p)

# -------------------------------------------------------- 2. ADMIN DASHBOARD
p = Page("adm-dashboard", "Admin - Dashboard", 1360, 1110)
cx, cy, cw, ch = admin_shell(p, "Tab Dashboard (Rancangan - tahap proposal penelitian)", 0)
p.add(ST["primary"], "Export Laporan (.xlsx)", cx + cw - 230, cy - 6, 230, 34)
kpis = [("Total Pengguna", "3"), ("Koleksi Buku", "12"),
        ("Langganan Pro", "2"), ("Pendapatan Tervalidasi", "Rp 50.000")]
kx = cx
for label, value in kpis:
    p.add(ST["card"], "", kx, cy + 40, 234, 96)
    p.add(ST["muted"], "", kx + 16, cy + 56, 36, 36)
    p.add(ST["lineb"], value, kx + 16, cy + 96, 200, 24)
    p.add(ST["faints"], label, kx + 16, cy + 118, 200, 14)
    kx += 246
p.add(ST["card"], "", cx, cy + 156, 586, 300)
p.add(ST["lineb"], "Komposisi Langganan", cx + 18, cy + 172, 300, 18)
p.add(ST["faints"], "Perbandingan akun Pro dan Reguler.", cx + 18, cy + 192, 300, 14)
p.add(ST["muted"], "3 akun", cx + 486, cy + 172, 82, 22)
p.add(ST["icon"], "", cx + 18, cy + 220, 150, 150)
p.add(ST["faint"], "Diagram donat\nPro / Reguler", cx + 24, cy + 270, 140, 34)
p.add(ST["card"], "", cx + 190, cy + 220, 180, 34)
p.add(ST["dotA"], "", cx + 204, cy + 230, 12, 12)
p.add(ST["line"], "Pro", cx + 224, cy + 228, 60, 16)
p.add(ST["lineb"], "2", cx + 330, cy + 228, 40, 16)
p.add(ST["card"], "", cx + 190, cy + 262, 180, 34)
p.add(ST["dotG"], "", cx + 204, cy + 272, 12, 12)
p.add(ST["line"], "Reguler", cx + 224, cy + 270, 80, 16)
p.add(ST["lineb"], "1", cx + 330, cy + 270, 40, 16)
p.add(ST["gold"], "Rasio konversi 66,7%", cx + 190, cy + 306, 200, 26)
p.add(ST["dark"], "", cx + 602, cy + 156, 388, 300)
p.add(ST["dark"], "PENDAPATAN TERVERVALIDASI", cx + 620, cy + 176, 340, 18)
p.add(ST["lineb"], "Rp 50.000", cx + 620, cy + 200, 340, 30)
p.add(ST["faint"], "Akumulasi pembayaran Pro yang telah dikonfirmasi.", cx + 620, cy + 234, 340, 16)
p.add(ST["muted"], "Total Transaksi", cx + 620, cy + 270, 150, 18)
p.add(ST["lineb"], "2", cx + 620, cy + 290, 120, 22)
p.add(ST["muted"], "Total Masuk", cx + 830, cy + 270, 140, 18)
p.add(ST["lineb"], "Rp 50.000", cx + 830, cy + 290, 140, 22)
p.add(ST["card"], "", cx, cy + 472, 990, 380)
p.add(ST["lineb"], "Riwayat Transaksi Langganan", cx + 18, cy + 490, 400, 20)
cols = ["No. Referensi", "Pelanggan", "Paket", "Total Bayar", "Status", "Waktu"]
cxs = [18, 168, 358, 528, 688, 828]
for c, cxx in zip(cols, cxs):
    p.add(ST["cap"], c, cx + cxx, cy + 520, 160, 14)
rows = [("TRX-PRO-001", "Ahmad Fauzi", "Paket Bulanan", "Rp 25.000", "Selesai", "28 Okt 2026 19:41"),
        ("TRX-PRO-002", "Siti Aminah", "Paket Bulanan", "Rp 25.000", "Selesai", "27 Okt 2026 20:12"),
        ("TRX-PRO-003", "Budi Santoso", "Paket Bulanan", "Rp 25.000", "Menunggu", "27 Okt 2026 18:03")]
ry = cy + 542
for ref, nama, paket, bayar, status, waktu in rows:
    p.add(ST["card"], "", cx + 12, ry, 966, 60)
    p.add(ST["line"], ref, cx + 28, ry + 20, 140, 16)
    p.add(ST["line"], nama, cx + 178, ry + 20, 170, 16)
    p.add(ST["line"], paket, cx + 368, ry + 20, 150, 16)
    p.add(ST["line"], bayar, cx + 538, ry + 20, 140, 16)
    p.add(ST["gold"], status, cx + 698, ry + 16, 120, 26)
    p.add(ST["faint"], waktu, cx + 838, ry + 20, 140, 16)
    ry += 72
pages.append(p)

# ------------------------------------------------------- 3. ADMIN MANAJEMEN BUKU
p = Page("adm-buku", "Admin - Manajemen Buku", 1360, 1110)
cx, cy, cw, ch = admin_shell(p, "Tab Manajemen Buku (Rancangan - tahap proposal penelitian)", 1)
p.add(ST["card"], "Cari judul atau berkas...", cx, cy, 300, 34)
p.add(ST["muted"], "Semua  |  Gratis  |  Pro", cx + 316, cy, 210, 34)
p.add(ST["faint"], "12 dari 12 buku", cx + 672, cy + 8, 140, 18)
p.add(ST["primary"], "Tambah buku", cx + cw - 170, cy, 170, 34)
p.add(ST["faints"], "Indeks pencarian dibangun otomatis saat buku diunggah. Tombol Indeks dipakai membangun ulang, "
                   "misalnya setelah naskah diganti.", cx, cy + 46, 900, 14)
books = [("Lembaran Sholawat Wahidiyah", "20 halaman - PDF - Terindeks (20 hal)", "Pro"),
         ("Panduan Mujahadah Wahidiyah", "62 halaman - PDF - Terindeks (62 hal)", "Gratis"),
         ("Terjemah Hadits Arbain Nawawi", "3 halaman - PDF - Belum terindeks", "Gratis"),
         ("Rirkayah Ambiya' (Sejarah Para NU)", "118 halaman - PDF - Terindeks (118 hal)", "Pro"),
         ("Teks Indeks Tambahan (opsional)", "Dokumen - DOCX - Tanpa lampiran", "Gratis")]
ry = cy + 76
for judul, meta, akses in books:
    p.add(ST["card"], "", cx, ry, 990, 76)
    p.add(ST["muted"], "", cx + 16, ry + 14, 48, 48)
    p.add(ST["lineb"], judul, cx + 82, ry + 16, 500, 18)
    p.add(ST["faints"], meta, cx + 82, ry + 40, 500, 16)
    p.add(ST["gold"], akses, cx + 600, ry + 24, 90, 26)
    p.add(ST["muted"], "Indeks", cx + 700, ry + 24, 88, 26)
    p.add(ST["muted"], "Ubah buku", cx + 794, ry + 24, 88, 26)
    p.add(ST["muted"], "Hapus buku", cx + 888, ry + 24, 96, 26)
    ry += 86
p.add(ST["card"], "", cx, ry + 10, 990, 96)
p.add(ST["lineb"], "Tambah buku membuka dialog sampul dan naskah", cx + 18, ry + 26, 500, 18)
p.add(ST["faints"], "Berkas diunggah ke penyimpanan server, lalu katalog aplikasi memuat ulang secara otomatis. "
                   "Naskah PDF, DOCX, dan TXT dapat dicari setelah indeks terbentuk.", cx + 18, ry + 52, 900, 34)
pages.append(p)

# --------------------------------------------------- 4. ADMIN MANAJEMEN PENGGUNA
p = Page("adm-pengguna", "Admin - Manajemen Pengguna", 1360, 1110)
cx, cy, cw, ch = admin_shell(p, "Tab Manajemen Pengguna (Rancangan - tahap proposal penelitian)", 2)
p.add(ST["card"], "Cari nama atau email...", cx, cy, 300, 34)
p.add(ST["muted"], "Semua  |  Admin  |  Pro  |  Reguler", cx + 316, cy, 250, 34)
p.add(ST["faint"], "3 dari 3 pengguna", cx + 700, cy + 8, 150, 18)
p.add(ST["card"], "", cx, cy + 56, 990, 400)
for c, cxx, wid in [("Pengguna", 18, 300), ("Metode", 340, 120), ("Role", 470, 110),
                    ("Status", 590, 110), ("Aksi", 710, 260)]:
    p.add(ST["cap"], c, cx + cxx, cy + 76, wid, 14)
users = [("Daffa Al-Haq", "daffa@wahidiyah.com", "Email", "admin", "Reguler", "Jadikan user"),
         ("Ahmad Fauzi", "ahmad.fauzi@gmail.com", "Google", "user", "Pro", "Jadikan admin"),
         ("Siti Aminah", "siti.aminah@wahidiyah.com", "Email", "user", "Pro", "Jadikan admin"),
         ("Budi Santoso", "budi.santoso@wahidiyah.com", "Email", "user", "Reguler", "Jadikan admin")]
uy = cy + 100
for nama, email, metode, role, status, aksi in users:
    p.add(ST["muted"], "", cx + 18, uy + 14, 32, 32)
    p.add(ST["lineb"], nama, cx + 62, uy + 12, 220, 18)
    p.add(ST["faints"], email, cx + 62, uy + 32, 240, 14)
    p.add(ST["muted"], metode, cx + 340, uy + 18, 110, 18)
    p.add(ST["muted"], role, cx + 470, uy + 18, 100, 18)
    p.add(ST["gold"], status, cx + 590, uy + 16, 100, 22)
    p.add(ST["card"], aksi, cx + 710, uy + 12, 160, 26)
    uy += 74
p.add(ST["card"], "", cx, cy + 476, 990, 120)
p.add(ST["lineb"], "Peran dan langganan dikelola per pengguna", cx + 18, cy + 492, 500, 18)
p.add(ST["faints"], "Admin dapat mengubah role pengguna menjadi admin, dan membuka membership Pro tanpa menunggu "
                   "pembayaran. Perubahan role tercatat pada log aktivitas.", cx + 18, cy + 518, 900, 34)
pages.append(p)

# ------------------------------------------------------- 5. ADMIN AGENDA DAN KEGIATAN
p = Page("adm-agenda", "Admin - Agenda dan Kegiatan", 1360, 1110)
cx, cy, cw, ch = admin_shell(p, "Tab Agenda dan Kegiatan (Rancangan - tahap proposal penelitian)", 3)
p.add(ST["card"], "", cx, cy, 420, 420)
p.add(ST["lineb"], "November 2026", cx + 18, cy + 16, 200, 18)
p.add(ST["muted"], "Hari ini", cx + 300, cy + 14, 70, 22)
p.add(ST["muted"], "<", cx + 376, cy + 14, 20, 22)
p.add(ST["muted"], ">", cx + 392, cy + 14, 20, 22)
for i, d in enumerate(["Sn", "Sl", "Rb", "Km", "Jm", "Sb", "Mn"]):
    p.add(ST["faints"], d, cx + 18 + i * 54, cy + 48, 50, 12)
dates = [[1, 2, 3, 4, 5, 6, 7], [8, 9, 10, 11, 12, 13, 14], [15, 16, 17, 18, 19, 20, 21],
         [22, 23, 24, 25, 26, 27, 28], [29, 30, 0, 0, 0, 0, 0]]
gy = cy + 68
for row in dates:
    for i, d in enumerate(row):
        if d == 0:
            continue
        gx = cx + 18 + i * 54
        p.add(ST["primary"] if d == 8 else ST["card"], str(d), gx, gy, 50, 22)
        if d in (5, 8, 12, 19, 26):
            p.add(ST["dotG"], "", gx + 22, gy + 22, 6, 6)
    gy += 26
p.add(ST["dotG"], "", cx + 18, cy + 206, 8, 8)
p.add(ST["faints"], "Legenda kategori agenda", cx + 32, cy + 204, 200, 14)
p.add(ST["faint"], "Kalender bulanan dengan titik agenda, tombol Hari ini, dan navigasi bulan.",
      cx + 18, cy + 232, 380, 30)
p.add(ST["card"], "", cx + 436, cy, 250, 420)
p.add(ST["lineb"], "Agenda 8 November 2026", cx + 454, cy + 16, 220, 18)
p.add(ST["gold"], "Mujahadah", cx + 454, cy + 44, 96, 22)
p.add(ST["line"], "Mujahadah Kubro Rojabiyah", cx + 454, cy + 76, 220, 16)
p.add(ST["faints"], "08:00 - 10:00", cx + 454, cy + 96, 200, 14)
p.add(ST["faints"], "Masjid Agung Wahidiyah", cx + 454, cy + 114, 220, 14)
p.add(ST["muted"], "Ubah agenda ini", cx + 454, cy + 142, 120, 24)
p.add(ST["muted"], "Hapus agenda ini", cx + 556, cy + 142, 120, 24)
p.add(ST["faints"], "Pengumuman agenda dapat dikirim ke perangkat天河.",
      cx + 454, cy + 180, 220, 30)
p.add(ST["card"], "", cx + 702, cy, 288, 460)
p.add(ST["lineb"], "Tambah agenda baru", cx + 718, cy + 16, 240, 18)
fields = ["Judul agenda *", "Tanggal kegiatan *", "Waktu mulai", "Waktu selesai",
          "Nama tempat / gedung *", "Tautan Google Maps / Koordinat (opsional)",
          "Kategori kegiatan", "Penyelenggara", "Keterangan (opsional)"]
fy = cy + 46
for f in fields:
    p.add(ST["cap"], f, cx + 718, fy, 260, 12)
    p.add(ST["card"], "", cx + 718, fy + 14, 256, 22)
    fy += 38
p.add(ST["muted"], "Kirim Notifikasi Pengumuman ke Jemaah", cx + 718, fy, 260, 22)
p.add(ST["primary"], "Simpan agenda ke kalender", cx + 718, fy + 30, 200, 28)
p.add(ST["card"], "", cx, cy + 476, 990, 420)
p.add(ST["lineb"], "Semua Agenda (3)", cx + 18, cy + 494, 300, 18)
p.add(ST["muted"], "Semua Kategori", cx + 830, cy + 490, 140, 24)
ags = [("Mujahadah Kubro Rojabiyah", "8 Nov 2026 - Mujahadah"),
       ("Agenda Besar Wahidiyah", "8 Nov 2026 - Pengajian"),
       ("Kajian Rutin bulanan", "12 Nov 2026 - Kubro")]
ay = cy + 530
for judul, ket in ags:
    p.add(ST["card"], "", cx + 12, ay, 966, 54)
    p.add(ST["lineb"], judul, cx + 28, ay + 12, 500, 18)
    p.add(ST["faints"], ket, cx + 28, ay + 32, 400, 14)
    p.add(ST["muted"], "Hapus", cx + 880, ay + 14, 80, 26)
    ay += 66
pages.append(p)

# ------------------------------------------------------------ 6. ADMIN LOG
p = Page("adm-log", "Admin - Log dan Transaksi", 1360, 1110)
cx, cy, cw, ch = admin_shell(p, "Tab Log dan Transaksi (Rancangan - tahap proposal penelitian)", 4)
p.add(ST["muted"], "Semua (12)", cx, cy, 110, 30)
p.add(ST["muted"], "Pembayaran (7)", cx + 118, cy, 130, 30)
p.add(ST["muted"], "Pendaftaran (5)", cx + 256, cy, 140, 30)
p.add(ST["muted"], "Segarkan Log", cx + cw - 140, cy, 140, 30)
p.add(ST["card"], "Cari aktivitas atau nama...", cx, cy + 44, 520, 34)
p.add(ST["card"], "", cx, cy + 94, 990, 740)
p.add(ST["cap"], "AKTIVITAS TERKINI (Menampilkan 12)", cx + 18, cy + 112, 400, 14)
p.add(ST["faint"], "Zona Waktu: WIB (UTC+7)", cx + 780, cy + 112, 200, 14)
logs = [("Keuangan", "Pembayaran paket bulanan berhasil dikonfirmasi", "Transaksi QRIS Midtrans diterima dan dikonfirmasi", "28 Okt 2026 19:41:08 WIB"),
        ("Akun", "Pengguna baru mendaftar melalui Google", "Siti Aminah selesai verifikasi akun", "28 Okt 2026 08:12:44 WIB"),
        ("Keuangan", "Transaksi QRIS menunggu pembayaran", "Tagihan TRX-PRO-003 menunggu pembayaran pengguna", "27 Okt 2026 20:03:17 WIB"),
        ("Akun", "Role pengguna diubah menjadi admin", "Daffa Al-Haq Promote admin", "27 Okt 2026 14:26:03 WIB"),
        ("Keuangan", "Tagihan kedaluwarsa", "Kedaluwarsa tagihan QRIS setelah 15 menit", "26 Okt 2026 21:11:52 WIB")]
ly = cy + 142
for kat, aksi, detail, waktu in logs:
    p.add(ST["card"], "", cx + 12, ly, 966, 82)
    p.add(ST["muted"], "", cx + 28, ly + 24, 36, 36)
    p.add(ST["lineb"], aksi, cx + 80, ly + 20, 560, 18)
    p.add(ST["gold"], kat, cx + 650, ly + 20, 90, 22)
    p.add(ST["faints"], detail, cx + 80, ly + 44, 600, 16)
    p.add(ST["faint"], waktu, cx + 760, ly + 26, 200, 16)
    ly += 94
pages.append(p)

# ------------------------------------------------------- 7. DIALOG UNGGAH BUKU
p = Page("adm-dialog", "Dialog Unggah Buku", 1360, 1110)
p.add(ST["t1"], "Dialog Tambah dan Ubah Buku", 40, 24, 700, 26)
p.add(ST["caps"], "Dialog unggah sampul dan naskah (Rancangan - tahap proposal penelitian)", 40, 50, 900, 18)
p.add(ST["dark"], "", 40, 90, 1280, 940)
p.add(ST["card"], "", 392, 130, 576, 840)
p.add(ST["lineb"], "Tambah buku", 410, 150, 300, 22)
p.add(ST["faints"], "Unggah naskah dan sampul untuk ditampilkan di aplikasi.", 410, 176, 500, 16)
p.add(ST["muted"], "X", 900, 148, 50, 24)
p.add(ST["cap"], "Judul buku", 410, 210, 300, 12)
p.add(ST["card"], "Contoh: Lembaran Sholawat Wahidiyah", 410, 226, 540, 34)
p.add(ST["cap"], "Sampul buku", 410, 274, 300, 12)
p.add(ST["muted"], "Seret gambar ke sini atau pilih berkas (JPG/PNG/WebP)", 410, 290, 540, 44)
p.add(ST["faint"], "Sampul saat ini", 410, 338, 300, 14)
p.add(ST["cap"], "Naskah buku", 410, 366, 300, 12)
p.add(ST["muted"], "Seret dokumen ke sini (PDF, DOCX, TXT, EPUB)", 410, 382, 540, 44)
p.add(ST["faint"], "Berkas terlampir", 410, 430, 300, 14)
p.add(ST["cap"], "Teks indeks tambahan (opsional)", 410, 458, 400, 12)
p.add(ST["muted"], "Kosongkan untuk mengandalkan ekstraksi otomatis. Jika menempel teks, "
                   "pisahkan halaman dengan [HALAMAN 1], [HALAMAN 2].", 410, 474, 540, 48)
p.add(ST["muted"], "Muat dari .txt", 410, 530, 120, 24)
p.add(ST["muted"], "Hanya untuk pelanggan Pro", 410, 572, 260, 24)
p.add(ST["muted"], "Batal", 592, 900, 120, 34)
p.add(ST["primary"], "Simpan buku & lampiran", 722, 900, 228, 34)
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
    print("OK  merge %d halaman wireframe ke %s" % (n, os.path.basename(TARGET)))
else:
    body = ('<mxfile host="app.diagrams.net" agent="build_wireframe_drawio.py" version="24.0.0" type="device">'
            + "".join(pg.xml() for pg in pages) + "</mxfile>")
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(body)
    print("OK  %s  (%d halaman)" % (os.path.basename(OUT), len(pages)))
