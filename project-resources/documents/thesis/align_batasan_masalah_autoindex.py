# -*- coding: utf-8 -*-
"""Selaraskan naskah dengan indeks otomatis PDF/DOCX dan ubah subbab G.

Kode acuan (9 Des 2026, main):
  - server/lib/textExtract.ts: ekstraksi teks otomatis PDF (pdfjs-dist) dan
    DOCX (mammoth), batas berkas 25 MB dan PDF maksimal 300 halaman.
  - server/services/indexing_service.ts: buildBookIndex memilih teks admin,
    berkas teks polos, atau ekstraksi otomatis PDF/DOCX dari Storage.
  - server/services/books_service.ts: unggah/PUT memicu buildBookIndex dan
    mengembalikan indexWarning bila PDF pindai tidak punya lapisan teks.
  - Pendaftaran memakai OTP email; WhatsApp (Fonnte) hanya untuk lupa kata sandi.

Perubahan:
  1. DAFTAR ISI + subbab "G. Asumsi dan Keterbatasan Penelitian" menjadi
     "G. Batasan Masalah" (asumsi diringkas di paragraf pembuka, batasan
     diperbarui mengikuti auto-index).
  2. Spesifikasi produk no. 6, BAB II, BAB III, Tabel 1.1, dan Tabel 3.1
     tidak lagi menyebut indeks PDF/DOCX "disuplai admin tanpa ekstraksi".
"""
from docx import Document

DOCX = (r"E:\Wahidiyah Book Mobile app\project-resources\documents\thesis"
        + chr(92) + "_source" + chr(92) + "Doc1_BAB1_Zotero_BASE.docx")

HEADING_LAMA = "G. Asumsi dan Keterbatasan Penelitian"
HEADING_BARU = "G. Batasan Masalah"

# Paragraf pengganti untuk subbab G (heading + pembuka + 6 butir batasan).
G_BARU = [
    HEADING_BARU,
    "Penelitian ini bertumpu pada asumsi bahwa pengguna memiliki perangkat "
    "Android minimal Android 7 (API 24) dengan koneksi internet, responden "
    "kuesioner SUS mengisi instrumen secara jujur berdasarkan pengalaman "
    "langsung menguji fitur pencarian dan pembaca, dan berkas Buku Wahidiyah "
    "yang diindeks telah memperoleh persetujuan dari pengelola resmi koleksi. "
    "Adapun batasan masalah penelitian ini adalah sebagai berikut.",
    "1. Meskipun prototipe aplikasi juga mencakup fitur pembayaran QRIS "
    "Midtrans, keanggotaan Pro, autentikasi Google dan email OTP, serta agenda "
    "kegiatan, fokus perancangan detail, pengujian black box inti, serta "
    "analisis penelitian skripsi ini dibatasi pada subsistem pembaca, "
    "pengindeksan materi (ekstraksi teks otomatis berkas PDF/DOCX dan "
    "pemrosesan berkas TXT), serta pencarian teks Buku Wahidiyah.",
    "2. Pengindeksan otomatis dibatasi pada berkas PDF/DOCX berlapis teks "
    "dengan ukuran berkas paling besar 25 MB dan PDF paling banyak 300 "
    "halaman; PDF hasil pindai yang tidak memiliki lapisan teks memerlukan "
    "teks masukan pengelola melalui panel admin.",
    "3. Subjek uji coba dibatasi pada kalangan terdekat yang relevan, yaitu "
    "pengelola koleksi, mahasiswa, dan jamaah Wahidiyah, bukan sampel acak "
    "dari seluruh populasi pembaca.",
    "4. Pengujian fungsional menggunakan metode black box dan pengukuran "
    "usability memakai kuesioner SUS; uji beban ekstrem maupun OCR pada buku "
    "hasil pindai belum dicakup.",
    "5. Koleksi Buku Wahidiyah yang diuji dibatasi pada berkas yang izin "
    "distribusi digitalnya telah disepakati dengan pengelola.",
    "6. Waktu penyusunan skripsi terbatas sehingga pengembangan lanjutan "
    "seperti pengenalan teks berbasis OCR dan anotasi catatan pribadi "
    "diserahkan pada penelitian berikutnya.",
]

# Paragraf utuh yang diganti (teks lama harus cocok persis).
EDITS_UTUH = [
    (
        "6. Panel admin (/admin) menyediakan sarana bagi pengelola untuk "
        "mengunggah berkas PDF/DOCX/TXT Buku Wahidiyah, menempelkan teks atau "
        "memuat berkas .txt sebagai bahan indeks pencarian (khususnya bagi "
        "PDF/DOCX), memantau status indeks, dan memicu pembangunan ulang "
        "indeks isi buku.",
        "6. Panel admin (/admin) menyediakan sarana bagi pengelola untuk "
        "mengunggah berkas PDF/DOCX/TXT Buku Wahidiyah; server mengekstrak "
        "teks berkas PDF/DOCX secara otomatis sebagai bahan indeks pencarian, "
        "sedangkan untuk PDF hasil pindai yang tidak memiliki lapisan teks "
        "pengelola dapat menempelkan teks atau memuat berkas .txt; panel juga "
        "memantau status indeks dan memicu pembangunan ulang indeks isi buku.",
    ),
]

# Penggantian sebagian di dalam paragraf (satu kemunculan).
EDITS_SEBAGIAN = [
    # P210 - Buku digital (BAB II)
    (
        "sedangkan untuk efisiensi kode pengindeksan pencarian, buku TXT "
        "dipaginasi langsung sementara teks indeks PDF/DOCX dapat diinput atau "
        "dimuat admin dari berkas teks pendamping dan dipecah per halaman oleh "
        "splitInputPages.",
        "untuk pengindeksan pencarian, teks berkas PDF/DOCX diekstrak otomatis "
        "oleh server (pdfjs-dist untuk PDF dan mammoth untuk DOCX), berkas TXT "
        "dipaginasi langsung, dan teks masukan pengelola tetap dapat dipakai "
        "bagi PDF hasil pindai; seluruh teks kemudian dipecah per halaman oleh "
        "splitInputPages().",
    ),
    # P214 - arsitektur proyek
    (
        "Layanan QRIS Midtrans dan verifikasi OTP WhatsApp melengkapi ekosistem "
        "produksi untuk pengendalian hak akses pengguna dan pemulihan akun.",
        "Layanan QRIS Midtrans serta verifikasi OTP email dan pemulihan kata "
        "sandi melalui WhatsApp melengkapi ekosistem produksi untuk pengendalian "
        "hak akses pengguna dan pemulihan akun.",
    ),
    # P220 - black box
    (
        "mulai dari pengunggahan buku Wahidiyah beserta teks indeksnya, "
        "pembangunan indeks, pencarian kata maupun frasa panjang",
        "mulai dari pengunggahan buku Wahidiyah yang memicu ekstraksi teks dan "
        "pembangunan indeks secara otomatis, pembangunan ulang indeks, "
        "pencarian kata maupun frasa panjang",
    ),
    # P232 - kerangka konseptual
    (
        "melalui pemecahan halaman teks (masukan admin atau berkas TXT),",
        "melalui ekstraksi teks PDF/DOCX dan pemecahan halaman teks (berkas TXT "
        "serta masukan admin),",
    ),
    # P244 - model pengembangan
    (
        "(pengindeksan teks admin/TXT, pembentukan token, pencarian "
        "kata/kalimat, dan pembacaan Buku Wahidiyah)",
        "(pengindeksan teks otomatis PDF/DOCX dan berkas TXT, pembentukan "
        "token, pencarian kata/kalimat, dan pembacaan Buku Wahidiyah)",
    ),
    (
        "(QRIS Midtrans, autentikasi WhatsApp OTP, serta panel admin)",
        "(QRIS Midtrans, autentikasi Google dan email OTP, serta panel admin)",
    ),
    # P261 - lapisan klien (BAB III)
    (
        "Lapisan aplikasi menangani pengindeksan teks masukan admin maupun "
        "berkas TXT pada API Express, perhitungan halaman PDF via pdfjs-dist "
        "serta konversi pembaca DOCX via mammoth,",
        "Lapisan aplikasi menangani ekstraksi teks berkas PDF/DOCX serta "
        "pengindeksan teks masukan admin maupun berkas TXT pada API Express, "
        "perhitungan jumlah halaman PDF via pdfjs-dist serta konversi pembaca "
        "DOCX via mammoth,",
    ),
    # P272 - alur pengindeksan (swimlane)
    (
        "apabila buku bertipe TXT belum terindeks, server memuat teks dari "
        "bucket privat Storage, memecah per halaman lewat splitInputPages(), "
        "lalu menyimpan baris ke book_pages dan token ke book_index (sedangkan "
        "untuk PDF/DOCX, teks indeks disuplai langsung oleh admin melalui panel "
        "/admin tanpa ekstraksi biner berat di server).",
        "apabila buku belum terindeks, server membangun indeks secara otomatis "
        "dari berkas di bucket privat Storage (berkas TXT dipaginasi langsung, "
        "sedangkan berkas PDF/DOCX diekstrak teksnya dengan pdfjs-dist untuk "
        "PDF dan mammoth untuk DOCX), lalu memecahnya per halaman lewat "
        "splitInputPages() dan menyimpan baris ke book_pages serta token ke "
        "book_index; khusus PDF hasil pindai tanpa lapisan teks, pengelola "
        "dapat menempelkan teksnya melalui panel /admin.",
    ),
    # P315 - implementasi (BAB III)
    (
        "serta layanan pengindeksan ringkas (server/services/indexing_service.ts) "
        "yang menulis teks masukan admin maupun berkas TXT ke tabel book_pages "
        "dan book_index.",
        "serta layanan pengindeksan ringkas (server/services/indexing_service.ts) "
        "dan ekstraksi teks (server/lib/textExtract.ts) yang mengekstrak teks "
        "berkas PDF/DOCX secara otomatis, menerima teks masukan admin maupun "
        "berkas TXT, lalu menulis halaman ke tabel book_pages dan token ke "
        "book_index.",
    ),
]

# Sel tabel: (nama tabel, baris, kolom, teks lama, teks baru)
EDITS_SEL = [
    (0, 6, 2,
     "Normalisasi pencocokan terhadap huruf kapital dan spasi ganda serta "
     "pesan yerahan untuk buku tanpa teks indeks",
     "Normalisasi pencocokan terhadap huruf kapital dan spasi ganda serta "
     "pesan belum terindeks untuk buku tanpa teks indeks"),
    (2, 11, 2,
     "Admin mengunggah berkas Buku Wahidiyah (dengan teks indeks/TXT)",
     "Admin mengunggah berkas Buku Wahidiyah (PDF/DOCX/TXT)"),
    (2, 11, 3,
     "Berkas & teks indeks",
     "Berkas buku"),
    (2, 14, 2,
     "Mencari pada buku PDF/DOCX yang belum memiliki teks indeks",
     "Mencari pada buku yang belum memiliki teks indeks (misalnya PDF hasil pindai)"),
]


def set_par_text(par, new_text):
    """Ganti isi paragraf; semua target di naskah ini hanya punya satu run."""
    runs = par.runs
    if not runs:
        par.add_run(new_text)
        return
    runs[0].text = new_text
    for r in runs[1:]:
        r.text = ""


def main():
    doc = Document(DOCX)
    log = []

    # 1) DAFTAR ISI: ganti label subbab G (tab + nomor halaman dibiarkan).
    toc_hits = 0
    for p in doc.paragraphs:
        if HEADING_LAMA in p.text and "\t" in p.text:
            if len(p.runs) != 1:
                raise SystemExit("TOC G bukan satu run: %r" % p.text)
            p.runs[0].text = p.runs[0].text.replace(HEADING_LAMA, HEADING_BARU)
            toc_hits += 1
    if toc_hits != 1:
        raise SystemExit("TOC G: ditemukan %d (harus 1)" % toc_hits)
    log.append("TOC G -> %s" % HEADING_BARU)

    # 2) Subbab G di BAB I: heading + 11 paragraf setelahnya.
    idx = None
    for i, p in enumerate(doc.paragraphs):
        if p.text.strip() == HEADING_LAMA:
            idx = i
            break
    if idx is None:
        raise SystemExit("heading G tidak ditemukan")
    paras = doc.paragraphs[idx:idx + 12]
    if len(paras) != 12:
        raise SystemExit("paragraf G tidak lengkap: %d" % len(paras))
    # 12 = heading + 11 paragraf (pembuka, 4 asumsi, kalimat keterbatasan, 5 butir)
    if not paras[1].text.startswith("Penelitian ini bertumpu pada asumsi"):
        raise SystemExit("paragraf pembuka G tak terduga: %r" % paras[1].text[:60])
    if not paras[6].text.startswith("Adapun keterbatasan penelitian ini"):
        raise SystemExit("kalimat keterbatasan G tak terduga: %r" % paras[6].text[:60])
    if len(G_BARU) != 8:
        raise SystemExit("G_BARU harus 8 paragraf")
    for off, new_text in enumerate(G_BARU):
        set_par_text(paras[off], new_text)
    # Hapus 4 paragraf sisa (indeks 8..11 dari slice = dokumen idx+8..idx+11)
    for p in paras[8:]:
        el = p._element
        el.getparent().remove(el)
    log.append("Subbab G diganti (%d paragraf, %d dihapus)" % (len(G_BARU), 4))

    # 3) Paragraf utuh.
    for old, new in EDITS_UTUH:
        hits = [p for p in doc.paragraphs if p.text == old]
        if len(hits) != 1:
            raise SystemExit("paragraf utuh %d hit: %r" % (len(hits), old[:60]))
        if len(hits[0].runs) != 1:
            raise SystemExit("paragraf target bukan satu run: %r" % old[:60])
        hits[0].runs[0].text = new
        log.append("paragraf utuh: %s..." % old[:45])

    # 4) Penggantian sebagian.
    for old, new in EDITS_SEBAGIAN:
        hits = [p for p in doc.paragraphs if old in p.text]
        if len(hits) != 1:
            raise SystemExit("potongan %d hit: %r" % (len(hits), old[:70]))
        par = hits[0]
        if len(par.runs) != 1:
            raise SystemExit("paragraf potongan bukan satu run: %r" % old[:60])
        par.runs[0].text = par.runs[0].text.replace(old, new, 1)
        log.append("potongan: %s..." % old[:55])

    # 5) Sel tabel.
    for ti, ri, ci, old, new in EDITS_SEL:
        cell = doc.tables[ti].rows[ri].cells[ci]
        if cell.text != old:
            raise SystemExit("sel T%d.R%d.C%d tak cocok: %r" % (ti, ri, ci, cell.text[:60]))
        if len(cell.paragraphs) != 1 or len(cell.paragraphs[0].runs) != 1:
            raise SystemExit("sel T%d.R%d.C%d bukan satu run" % (ti, ri, ci))
        cell.paragraphs[0].runs[0].text = new
        log.append("sel T%d.R%d.C%d" % (ti, ri, ci))

    doc.save(DOCX)

    for line in log:
        print("OK", line)

    # Verifikasi cepat: tak ada sisa sebutan lama.
    d2 = Document(DOCX)
    teks = "\n".join(p.text for p in d2.paragraphs)
    for t in d2.tables:
        for row in t.rows:
            for c in row.cells:
                teks += "\n" + c.text
    terlarang = [
        "G. Asumsi dan Keterbatasan Penelitian",
        "tanpa ekstraksi biner berat",
        "teks indeks disuplai langsung oleh admin",
        "menempelkan teks atau memuat berkas .txt sebagai bahan indeks",
        "teks masukan admin atau berkas TXT",
        "autentikasi WhatsApp OTP",
        "OTP WhatsApp",
        "dengan teks indeks/TXT",
        "pesan yerahan",
    ]
    sisa = [k for k in terlarang if k.lower() in teks.lower()]
    print("SISA sebutan lama:", sisa if sisa else "tidak ada")
    print("Heading baru:", sum(1 for p in d2.paragraphs if p.text.strip() == HEADING_BARU), "(1 isi + 1 TOC)")
    return 0 if not sisa else 1


if __name__ == "__main__":
    raise SystemExit(main())
