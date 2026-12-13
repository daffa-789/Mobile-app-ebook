# -*- coding: utf-8 -*-
"""Bangun Wireframe-Wahidiyah-Book.drawio dari definisi wireframe (8 halaman).

Halaman:
  1. Wireframe Mobile            6 kerangka layar aplikasi Android
  2. Wireframe Landing Page       5 bagian halaman publik
  3. Admin - Dashboard           4 tab panel: dashboard
  4. Admin - Manajemen Buku      daftar katalog + dialog unggah
  5. Admin - Manajemen Pengguna  tabel pengguna
  6. Admin - Agenda              kalender + formulir agenda
  7. Admin - Log dan Transaksi   daftar aktivitas
  8. Dialog Unggah Buku         form unggah sampul dan naskah

Seluruh label antarmuka dikutip verbatim dari kode aplikasi yang menjadi acuan.
"""
import os
import sys
import html

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "Wireframe-Wahidiyah-Book.drawio")

ST = {
    "body": "rounded=1;arcSize=10;whiteSpace=wrap;html=1;fillColor=#1D1B17;strokeColor=#1D1B17;",
    "screen": "rounded=1;arcSize=3;whiteSpace=wrap;html=1;fillColor=#FBF8F3;strokeColor=#E4D9C6;",
    "el": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#E4D9C6;fontColor=#1D1B17;fontSize=10;align=left;spacingLeft=8;verticalAlign=middle;",
    "primary": "rounded=1;arcSize=10;whiteSpace=wrap;html=1;fillColor=#14523A;strokeColor=#0E3D2C;fontColor=#FFFFFF;fontSize=10;",
    "gold": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#FBF4DC;strokeColor=#E5C877;fontColor=#7A5608;fontSize=10;align=left;spacingLeft=8;",
    "hi": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#FEF9C3;strokeColor=#FDE047;fontColor=#1D1B17;fontSize=10;align=left;spacingLeft=8;",
    "nav": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#F0E8DA;strokeColor=#E4D9C6;fontColor=#5A544C;fontSize=10;align=left;spacingLeft=8;",
    "side": "rounded=0;whiteSpace=wrap;html=1;fillColor=#082D20;strokeColor=#041C14;fontColor=#F7F2E9;fontSize=11;align=left;spacingLeft=16;verticalAlign=middle;",
    "sideA": "rounded=0;whiteSpace=wrap;html=1;fillColor=#14523A;strokeColor=#041C14;fontColor=#FFFFFF;fontSize=11;align=left;spacingLeft=16;verticalAlign=middle;",
    "dark": "rounded=1;arcSize=8;whiteSpace=wrap;html=1;fillColor=#082D20;strokeColor=#0E3D2C;fontColor=#E5C877;fontSize=11;align=left;spacingLeft=8;",
    "t1": "text;html=1;fontSize=18;fontStyle=1;fontColor=#1D1B17;align=left;",
    "t2": "text;html=1;fontSize=13;fontColor=#5A544C;align=left;",
    "t3": "text;html=1;fontSize=12;fontStyle=1;fontColor=#1D1B17;align=left;",
    "serif": "text;html=1;fontSize=19;fontStyle=1;fontFamily=Georgia;fontColor=#1D1B17;align=left;",
    "caps": "text;html=1;fontSize=12;fontColor=#5A544C;align=left;",
    "cap": "text;html=1;fontSize=12;fontStyle=1;fontColor=#1D1B17;align=center;",
}


class Page:
    def __init__(self, pid, name, w=1360, h=1110):
        self.pid = pid
        self.name = name
        self.w = w
        self.h = h
        self.cells = []
        self.n = 0

    def add(self, style, value, x, y, w, h, parent="1"):
        self.n += 1
        cid = "%s-%d" % (self.pid, self.n)
        val = html.escape(str(value), quote=True)
        self.cells.append(
            '        <mxCell id="%s" value="%s" style="%s" vertex="1" parent="%s">\n'
            '          <mxGeometry x="%g" y="%g" width="%g" height="%g" as="geometry"/>\n'
            '        </mxCell>' % (cid, val, style, parent, x, y, w, h))
        return cid

    def xml(self):
        head = ('  <diagram id="%s" name="%s">\n'
                '    <mxGraphModel dx="1600" dy="1000" grid="1" gridSize="10" guides="1" '
                'tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" '
                'pageWidth="%g" pageHeight="%g" math="0" shadow="0" background="#FFFFFF">\n'
                '      <root>\n'
                '        <mxCell id="0"/>\n'
                '        <mxCell id="1" parent="0"/>' % (self.pid, html.escape(self.name, quote=True), self.w, self.h))
        return head + "\n" + "\n".join(self.cells) + "\n      </root>\n    </mxGraphModel>\n  </diagram>"


def phone(p, x, y, title, rows, w=260, h=520):
    """Kerangka layar telepon dengan baris elemen di dalamnya."""
    p.add(ST["t3"], title, x, y - 26, w, 20)
    p.add(ST["body"], "", x, y, w, h)
    sx, sy, sw, sh = x + 7, y + 7, w - 14, h - 14
    p.add(ST["screen"], "", sx, sy, sw, sh)
    cy = sy + 12
    for kind, label, rh in rows:
        p.add(ST[kind], label, sx + 10, cy, sw - 20, rh)
        cy += rh + 8
    return sx, sy, sw, sh


def admin_shell(p, caption, active_index):
    """Bilah navigasi dan bilah atas untuk halaman panel admin."""
    p.add(ST["t1"], "Panel Admin Wahidiyah Book", 40, 24, 700, 26)
    p.add(ST["caps"], caption, 40, 50, 900, 18)
    p.add(ST["side"], "", 40, 80, 250, 960)
    p.add(ST["side"], "Admin", 40, 80, 250, 56)
    items = ["Dashboard", "Manajemen Buku", "Manajemen Pengguna",
             "Agenda dan Kegiatan", "Log dan Transaksi"]
    cy = 148
    for i, it in enumerate(items):
        p.add(ST["sideA"] if i == active_index else ST["side"], it, 40, cy, 250, 44)
        cy += 48
    p.add(ST["el"], "Inisial pengguna", 300, 80, 120, 56)
    p.add(ST["el"], "Keluar", 1140, 80, 110, 56)
    return 300, 150, 990, 890


def card(p, x, y, w, h, title, body, kind="el"):
    p.add(ST[kind], title, x, y, w, 26)
    if body:
        p.add(ST["el"], body, x, y + 30, w, h - 30)


pages = []

# ---------------------------------------------------------------- 1. MOBILE
p = Page("wf-mobile", "Wireframe Mobile", 1000, 1330)
p.add(ST["t1"], "Wireframe Aplikasi Mobile Wahidiyah Book", 40, 24, 800, 26)
p.add(ST["caps"], "Wireframe antarmuka aplikasi mobile (Rancangan - tahap proposal penelitian)", 40, 50, 900, 18)
NAV = ("Beranda  |  Kalender  |  Pro  |  Profil")
phone(p, 60, 110, "Beranda (HomeScreen)", [
    ("el", "Tarik untuk menyegarkan katalog", 30),
    ("el", "Kisi buku 2 kolom: sampul, judul, lencana PRO", 46),
    ("gold", "Lencana PRO pada naskah berbayar", 30),
    ("el", "Filter akses: Semua  |  Gratis  |  Pro", 30),
    ("nav", NAV, 34),
])
phone(p, 370, 110, "Kalender (CalendarScreen)", [
    ("el", "November 2026  |  Hari ini  |  navigasi bulan", 30),
    ("el", "Matriks kalender Sen-Ahd dengan titik agenda", 46),
    ("el", "TANGGAL TERPILIH - Ahad, 8 November 2026", 34),
    ("el", "Filter: Semua  |  Kubro  |  Mujahadah  |  Pengajian", 34),
    ("gold", "Kartu agenda: jam, lokasi, Rute Maps", 34),
    ("nav", NAV, 34),
])
phone(p, 680, 110, "Langganan Pro (ProScreen)", [
    ("gold", "Paket Bulanan  |  Masa 30 hari", 30),
    ("el", "Rp 25.000 per bulan", 30),
    ("el", "Seluruh kitab bertanda Pro terbuka penuh", 34),
    ("primary", "Berlangganan Sekarang", 32),
    ("hi", "Kartu QRIS - Berlaku hingga 14:59", 40),
    ("el", "Total Tagihan Rp 25.000  |  Salin Tautan  |  batal", 34),
])
phone(p, 60, 700, "Pembaca dan Indeks (ReaderScreen)", [
    ("primary", "Kembali  |  Hal 3/120  |  Cari  |  A-  |  A+", 32),
    ("hi", "Sorotan kuning: kutipan kata + Daftar Hasil", 36),
    ("el", "Kanvas PDF native atau teks DOCX dan TXT", 50),
    ("el", "Panel hasil: 12 cocok di 3 halaman", 34),
    ("gold", "Palaman 5  |  3 cocok  |  Lompat Hal. 5", 34),
    ("nav", "Sebelumnya  |  Hal 3 / 120  |  Berikutnya", 34),
])
phone(p, 370, 700, "Profil (ProfileScreen)", [
    ("el", "Mode Tamu  |  DATA AKUN: nama, email, WhatsApp", 40),
    ("el", "LAYANAN DAN LANGGANAN: Member Pro, Riwayat", 40),
    ("el", "BANTUAN DAN INFO: Pembaruan, Bantuan, Tentang", 40),
    ("gold", "PENGATURAN DAN SESI: Keluar dari Sesi", 34),
    ("nav", NAV, 34),
])
phone(p, 680, 700, "Riwayat Langganan", [
    ("el", "Kembali  |  Riwayat Langganan", 30),
    ("gold", "Paket Bulanan  |  Aktif  |  Rp 25.000", 36),
    ("el", "Nomor referensi  |  Dibeli: tanggal pembelian", 34),
    ("el", "Kondisi kosong: Belum Ada Riwayat Langganan", 34),
])
pages.append(p)

# --------------------------------------------------------------- 2. LANDING
p = Page("wf-landing", "Wireframe Landing Page", 1360, 1110)
p.add(ST["t1"], "Wireframe Landing Page Wahidiyah Book", 40, 24, 800, 26)
p.add(ST["caps"], "Wireframe antarmuka landing page (rancangan proyek, di luar lingkup proposal)", 40, 50, 900, 18)
p.add(ST["el"], "", 40, 90, 1280, 900)
p.add(ST["nav"], "Logo buku  |  brand Mobile-app-ebook", 40, 90, 1280, 56)
p.add(ST["serif"], "Khazanah Keilmuan & Amaliyah Wahidiyah dalam Satu Genggaman", 80, 176, 900, 40)
p.add(ST["el"], "Paragraf penjelasan: aplikasi mobile resmi, akses luring, kalender agenda", 80, 222, 1000, 46)
p.add(ST["primary"], "Unduh Apk 0.2.1", 80, 282, 260, 44)
p.add(ST["gold"], "100% Gratis & Bebas Iklan  |  Naskah Resmi & Terverifikasi  |  Ringan & Dukung Mode Offline", 80, 340, 1040, 36)
p.add(ST["el"], "Label: Fitur Utama Aplikasi Mobile", 80, 400, 600, 24)
p.add(ST["serif"], "Dirancang Khusus untuk Kenyamanan Beribadah & Belajar", 80, 428, 900, 34)
feat = [
    ("Koleksi Kitab Sholawat", "Lengkap & Sahih",
     "Teks Arab jernih berharokat lengkap\nTerjemahan bahasa Indonesia baku\nFaidah & adab pengamalan terinci"),
    ("Pembaca PDF Nyaman & Ramah Mata", "Optimal di Layar",
     "Navigasi daftar isi & lompat bab cepat\nTampilan adaptif vertikal & horizontal\nPenyimpan halaman bacaan terakhir"),
    ("Agenda & Kalender Amaliyah", "Pengingat Otomatis",
     "Kalender Hijriyah & Masehi tersinkron\nDetail waktu dan lokasi mujahadah resmi\nPengingat amaliyah harian & mingguan"),
    ("Mode Luring (Offline) & Ringan", "Hemat Kuota",
     "Tersimpan aman di penyimpanan internal\nPerforma responsif pada RAM 2GB+\nNol iklan pengganggu saat beramaliyah"),
]
fx = 80
for judul, lencana, butir in feat:
    p.add(ST["el"], "", fx, 480, 290, 190)
    p.add(ST["t3"], judul, fx + 12, 490, 266, 34)
    p.add(ST["gold"], lencana, fx + 12, 526, 150, 24)
    p.add(ST["el"], butir, fx + 12, 556, 266, 104)
    fx += 300
p.add(ST["el"], "Label: Preview Antarmuka Aplikasi", 80, 700, 600, 24)
p.add(ST["serif"], "Preview Antarmuka: Bersih, Khusyuk & Minimalis", 80, 728, 900, 34)
p.add(ST["gold"], "Beranda Aplikasi  |  Pembaca PDF  |  Kalender Agenda  |  Profil Pengguna", 80, 776, 900, 34)
p.add(ST["body"], "", 80, 820, 240, 150)
p.add(ST["screen"], "Tangkapan layar tab aktif", 88, 828, 224, 134)
p.add(ST["nav"], "Area kaki halaman (cadangan)", 40, 940, 1280, 50)
pages.append(p)

# --------------------------------------------------------- 3. ADMIN DASHBOARD
p = Page("adm-dashboard", "Admin - Dashboard", 1360, 1110)
cx, cy, cw, ch = admin_shell(p, "Wireframe antarmuka panel admin (Rancangan - tahap proposal penelitian)", 0)
p.add(ST["primary"], "Export Laporan (.xlsx)", cx + cw - 240, cy - 44, 240, 36)
kpi = ["Total Pengguna", "Koleksi Buku", "Langganan Pro", "Pendapatan Tervalidasi"]
kx = cx
for k in kpi:
    p.add(ST["el"], k, kx, cy, 230, 84)
    kx += 246
p.add(ST["el"], "Komposisi Langganan\n\nDiagram donat: Pro / Reguler\nRasio konversi\nBadge jumlah akun", cx, cy + 100, 590, 250)
p.add(ST["dark"], "PENDAPATAN TERVERVALIDASI\n\nAkumulasi pembayaran Pro yang telah dikonfirmasi.\n\nTransaksi\nTotal Masuk", cx + 606, cy + 100, 384, 250)
p.add(ST["el"], "Riwayat Transaksi Langganan\n\nNo. Referensi | Pelanggan | Paket | Total Bayar | Status | Waktu", cx, cy + 366, 990, 240)
pages.append(p)

# --------------------------------------------------------- 4. ADMIN BUKU
p = Page("adm-buku", "Admin - Manajemen Buku", 1360, 1110)
cx, cy, cw, ch = admin_shell(p, "Tab Manajemen Buku (Rancangan - tahap proposal penelitian)", 1)
p.add(ST["el"], "Cari judul atau berkas", cx, cy, 460, 36)
p.add(ST["gold"], "Semua  |  Gratis  |  Pro", cx + 476, cy, 250, 36)
p.add(ST["primary"], "Tambah buku", cx + cw - 170, cy, 170, 36)
p.add(ST["caps"], "Indeks pencarian dibangun otomatis saat buku diunggah. Tombol Indeks dipakai untuk membangun ulang, misalnya setelah naskah diganti.", cx, cy + 44, 990, 18)
rows = [
    ("Lembaran Sholawat Wahidiyah", "20 halaman - PDF - Terindeks 20 hal", "PRO"),
    ("Panduan Mujahadah Wahidiyah", "62 halaman - PDF - Terindeks 62 hal", "Gratis"),
    ("Terjemah Hadits Arbain Nawawi", "3 halaman - PDF - Belum terindeks", "Gratis"),
]
ry = cy + 72
for judul, meta, akses in rows:
    p.add(ST["el"], "", cx, ry, 990, 72)
    p.add(ST["t3"], judul, cx + 16, ry + 10, 560, 24)
    p.add(ST["caps"], meta, cx + 16, ry + 36, 560, 18)
    p.add(ST["gold"] if akses == "PRO" else ST["nav"], akses, cx + 600, ry + 22, 110, 28)
    p.add(ST["el"], "Indeks", cx + 726, ry + 22, 92, 28)
    p.add(ST["el"], "Ubah buku", cx + 826, ry + 22, 92, 28)
    p.add(ST["el"], "Hapus buku", cx + 900, ry + 22, 84, 28)
    ry += 84
pages.append(p)

# ------------------------------------------------------ 5. ADMIN PENGGUNA
p = Page("adm-pengguna", "Admin - Manajemen Pengguna", 1360, 1110)
cx, cy, cw, ch = admin_shell(p, "Tab Manajemen Pengguna (Rancangan - tahap proposal penelitian)", 2)
p.add(ST["el"], "Cari nama atau email", cx, cy, 460, 36)
p.add(ST["gold"], "Semua  |  Admin  |  Pro  |  Reguler", cx + 476, cy, 340, 36)
p.add(ST["t3"], "Pengguna  |  Metode  |  Role  |  Status  |  Aksi", cx, cy + 56, 990, 26)
urows = [
    ("Daffa Al-Haq", "Email", "admin", "Reguler", "Jadikan user"),
    ("Ahmad Fauzi", "Google", "user", "Pro", "Jadikan admin"),
    ("Siti Aminah", "Email", "user", "Pro", "Jadikan admin"),
]
uy = cy + 90
for nama, metode, role, status, aksi in urows:
    p.add(ST["el"], "", cx, uy, 990, 56)
    p.add(ST["t3"], nama, cx + 16, uy + 16, 320, 22)
    p.add(ST["caps"], metode, cx + 360, uy + 18, 120, 18)
    p.add(ST["caps"], role, cx + 500, uy + 18, 120, 18)
    p.add(ST["gold"], status, cx + 640, uy + 16, 120, 22)
    p.add(ST["el"], aksi, cx + 800, uy + 14, 170, 26)
    uy += 68
pages.append(p)

# ----------------------------------------------------------- 6. ADMIN AGENDA
p = Page("adm-agenda", "Admin - Agenda dan Kegiatan", 1360, 1110)
cx, cy, cw, ch = admin_shell(p, "Tab Agenda dan Kegiatan (Rancangan - tahap proposal penelitian)", 3)
p.add(ST["el"], "Kalender bulan: November 2026\n\nTombol Hari Ini, navigasi bulan\nLegenda kategori: Mujahadah, Pengajian, Kubro, Peringatan", cx, cy, 560, 300)
p.add(ST["el"], "Agenda pada 8 November 2026\n\nJudul agenda\nJam kegiatan\nLokasi\nRute Maps\nUbah agenda ini\nHapus agenda ini", cx, cy + 316, 560, 200)
p.add(ST["el"], "Tambah agenda baru\n\nJudul agenda\nTanggal kegiatan\nWaktu mulai / Waktu selesai\nNama tempat atau gedung\nTautan Google Maps (opsional)\nKategori kegiatan\nPenyelenggara\nKeterangan (opsional)\n\nKirim Notifikasi Pengumuman ke Jemaah\n\nSimpan agenda ke kalender", cx + 580, cy, 410, 516)
pages.append(p)

# --------------------------------------------------------- 7. ADMIN LOG
p = Page("adm-log", "Admin - Log dan Transaksi", 1360, 1110)
cx, cy, cw, ch = admin_shell(p, "Tab Log dan Transaksi (Rancangan - tahap proposal penelitian)", 4)
p.add(ST["gold"], "Semua  |  Pembayaran  |  Pendaftaran", cx, cy, 420, 36)
p.add(ST["el"], "Segarkan Log", cx + cw - 180, cy, 180, 36)
p.add(ST["el"], "Cari aktivitas atau nama", cx, cy + 48, 520, 36)
p.add(ST["caps"], "Aktivitas Terkini - zona waktu WIB (UTC+7)", cx + 560, cy + 56, 430, 18)
logs = [
    ("Keuangan", "Pembayaran paket bulanan berhasil dikonfirmasi", "28 Okt 2026 19:41 WIB"),
    ("Akun", "Pengguna baru mendaftar melalui Google", "28 Okt 2026 08:12 WIB"),
    ("Keuangan", "Transaksi QRIS menunggu pembayaran", "27 Okt 2026 20:03 WIB"),
]
ly = cy + 96
for kat, ket, waktu in logs:
    p.add(ST["el"], "", cx, ly, 990, 60)
    p.add(ST["gold"], kat, cx + 16, ly + 18, 120, 24)
    p.add(ST["t3"], ket, cx + 152, ly + 20, 600, 22)
    p.add(ST["caps"], waktu, cx + 770, ly + 20, 200, 18)
    ly += 72
pages.append(p)

# ------------------------------------------------------ 8. DIALOG UNGGAH
p = Page("adm-dialog", "Dialog Unggah Buku", 1360, 1110)
p.add(ST["t1"], "Dialog Tambah dan Ubah Buku", 40, 24, 700, 26)
p.add(ST["caps"], "Dialog unggah sampul dan naskah (Rancangan - tahap proposal penelitian)", 40, 50, 900, 18)
p.add(ST["dark"], "", 380, 100, 600, 860)
p.add(ST["dark"], "Tambah buku\nUnggah naskah dan sampul untuk ditampilkan di aplikasi.", 380, 100, 600, 70)
p.add(ST["el"], "Judul buku\nContoh: Lembaran Sholawat Wahidiyah", 400, 190, 560, 66)
p.add(ST["el"], "Sampul buku\nSeret gambar ke sini atau pilih berkas (JPG/PNG/WebP).\nKartu: Siap diunggah", 400, 272, 560, 96)
p.add(ST["el"], "Naskah buku\nSeret dokumen ke sini (PDF, DOCX, TXT, EPUB).\nKartu: Berkas terlampir", 400, 384, 560, 96)
p.add(ST["el"], "Teks indeks tambahan (opsional)\nMuat dari .txt\nKosongkan untuk mengandalkan ekstraksi otomatis.", 400, 496, 560, 96)
p.add(ST["gold"], "Hanya untuk pelanggan Pro", 400, 608, 300, 30)
p.add(ST["el"], "Batal", 700, 880, 120, 40)
p.add(ST["primary"], "Simpan buku & lampiran", 840, 880, 130, 40)
pages.append(p)

TARGET = os.path.join(HERE, "Mobile-app-ebook.drawio")
MERGE_PAGES = [p for p in pages if p.pid != "wf-mobile"]


def merge_into(target, merge_pages):
    """Sisipkan halaman wireframe ke berkas drawio yang sudah ada (mode --merge)."""
    import re
    src = open(target, encoding="utf-8").read()
    for pg in merge_pages:
        pat = re.compile(r'\s*<diagram id="%s"[^>]*>.*?</diagram>' % re.escape(pg.pid), re.S)
        src = pat.sub("", src)
        src = src.replace("</mxfile>", pg.xml() + "\n</mxfile>")
    with open(target, "w", encoding="utf-8") as f:
        f.write(src)
    return len(merge_pages)


if "--merge" in sys.argv:
    n = merge_into(TARGET, MERGE_PAGES)
    print("OK  merge %d halaman wireframe ke %s" % (n, os.path.basename(TARGET)))
else:
    body = ('<mxfile host="app.diagrams.net" agent="build_wireframe_drawio.py" version="24.0.0" type="device">\n'
            + "\n".join(pg.xml() for pg in pages) + "\n</mxfile>\n")
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(body)
    print("OK  %s  (%d halaman, %d byte)" % (os.path.basename(OUT), len(pages), len(body.encode("utf-8"))))
