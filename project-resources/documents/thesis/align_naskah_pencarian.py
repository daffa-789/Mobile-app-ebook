# -*- coding: utf-8 -*-
"""Selaraskan klaim pencarian pada naskah dengan kode aplikasi terbaru.

Kode acuan (13 Des 2026):
  - mobile-app/src/screens/HomeScreen.tsx  -> tidak punya bilah "Cari Isi" lagi
    (dihapus 11 Des, commit d4f5a1b); wireframe Gambar 3.8 pun tanpa bilah cari.
  - mobile-app/src/components/BookSearchPanel.tsx -> satu-satunya pintu pencarian,
    dipasang di ReaderScreen (dua tempat: panel atas dan sheet).
  - server/routes/books_routes.ts -> /api/books/:id/search (per buku) tetap ada.
  - mobile-app/src/screens/ReaderScreen.tsx -> react-native-pdf-jsi 6.2.1 (PDFium),
    bukan lagi react-native-pdf.
  - shared/textSearch.ts, server/services/indexing_service.ts -> ekstensi .ts
    (migrasi TypeScript), bukan .js.

Jadi klaim "pencarian lintas koleksi dari Beranda" tidak lagi benar pada produk
dan bertentangan dengan Gambar 3.8 di naskah yang sama. Skrip ini hanya
menyentuh kalimat yang menyebut pintu pencarian di Beranda, nama pustaka PDF,
dan ekstensi berkas; bagian lain tidak diubah.
"""
from docx import Document

DOCX = (r"E:\Wahidiyah Book Mobile app\project-resources\documents\thesis"
        + chr(92) + "_source" + chr(92) + "Doc1_BAB1_Zotero_BASE.docx")

EDITS = [
    # 1. Spesifikasi produk butir 4 - pintu pencarian
    ("baik lintas seluruh koleksi dari Beranda maupun di dalam buku aktif pada layar "
     "pembaca. Pencarian lintas koleksi memakai indeks book_pages dan book_index,",
     "di dalam buku aktif pada layar pembaca. Pencarian memakai indeks book_pages dan "
     "book_index,"),
    # 2. BAB II - konteks pemakaian pencarian
    ("Ketika pengguna mengetik kata atau kalimat utuh di Reader maupun di Beranda, server "
     "menjalankan",
     "Ketika pengguna mengetik kata atau kalimat utuh pada panel pencarian di layar "
     "pembaca, server menjalankan"),
    # 3. BAB II - nama pustaka pembaca PDF
    ("seperti komponen react-native-pdf untuk menampilkan berkas PDF halaman per halaman "
     "serta melompat cepat ke halaman tertentu",
     "seperti komponen react-native-pdf-jsi untuk menampilkan berkas PDF halaman per "
     "halaman, menyorot kata pada lapisan teks, serta melompat cepat ke halaman tertentu"),
    # 4. BAB III implementasi - ekstensi berkas TypeScript
    ("shared/textSearch.js", "shared/textSearch.ts"),
    ("server/services/indexing_service.js", "server/services/indexing_service.ts"),
    # 5. BAB III implementasi - tombol pencarian di Beranda
    ("implementasi meliputi tombol pencarian isi pada Beranda Android, komponen "
     "BookSearchPanel",
     "implementasi meliputi tombol pencarian pada bilah pembaca, komponen BookSearchPanel"),
    # 6. BAB III evaluasi usability - lima tugas responden (tetap lima)
    ("yaitu membuka katalog, melakukan pencarian isi dari beranda, membuka satu buku PDF "
     "atau DOCX di Reader, mengetik kata atau kalimat untuk melihat cuplikan sorotan "
     "kuning (#FDE047), serta memilih salah satu hasil pencarian untuk melompat ke "
     "halaman tertentu.",
     "yaitu membuka katalog, membuka satu buku PDF atau DOCX di Reader, mengetik kata "
     "atau kalimat pada panel pencarian, memeriksa cuplikan sorotan kuning (#FDE047) "
     "pada daftar hasil, serta memilih salah satu hasil pencarian untuk melompat ke "
     "halaman tertentu."),
    # 7. Tabel 1.1 - nama aspek
    ("Pencarian lintas koleksi", "Pencarian isi buku"),
    # 8. BAB III arsitektur - peran lapisan klien
    ("katalog dan pencarian isi lintas koleksi, pembaca buku PDF/DOCX/TXT",
     "katalog dan pencarian isi buku, pembaca buku PDF/DOCX/TXT"),
    # 9. Tabel 3.1 - kasus uji 1
    ("Mencari frasa lintas Buku Wahidiyah di Beranda",
     "Mencari frasa di dalam buku yang dibuka dari katalog"),
    ("Daftar buku cocok tampil dengan cuplikan sorotan kuning dan nomor halaman",
     "Daftar halaman cocok tampil dengan cuplikan sorotan kuning dan nomor halaman"),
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


def apply(paragraphs):
    for par in paragraphs:
        for old, new in EDITS:
            while old in par.text:
                if not replace_text(par, old, new):
                    break
                hits[old] += 1


doc = Document(DOCX)
hits = {old: 0 for old, _ in EDITS}

apply(doc.paragraphs)
for table in doc.tables:
    for row in table.rows:
        for cell in row.cells:
            apply(cell.paragraphs)

for old, new in EDITS:
    print("%-2d x %s" % (hits[old], old[:70]))
doc.save(DOCX)
print("OK  naskah disimpan")
