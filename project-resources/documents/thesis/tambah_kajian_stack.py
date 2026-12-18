# -*- coding: utf-8 -*-
"""Tambahkan subbab stack utama pada BAB II (Kajian Teoretis).

Rujukan yang dipakai adalah item yang sudah ada di Zotero/koleksi Sempro:
Mukhamedin & Abitova (2024), Kurniawan & Wibowo (2025), Azmi dkk. (2024),
Hartono (2025), Wijana dan Prasetio (2023), dan Kholili (2025). Tidak ada
sitasi baru yang tidak dikenal Zotero, sehingga field LIVE tetap 0 alert.
"""
import copy
from docx import Document
from docx.oxml.ns import qn

DOCX = (r"E:\Wahidiyah Book Mobile app\project-resources\documents\thesis"
        + chr(92) + "_source" + chr(92) + "Doc1_BAB1_Zotero_BASE.docx")


def set_text(p_el, text, bold):
    """Setel satu paragraf XML agar berisi satu run dengan teks tertentu."""
    for r in p_el.findall(qn("w:r"))[1:]:
        p_el.remove(r)
    runs = p_el.findall(qn("w:r"))
    if not runs:
        return
    r = runs[0]
    for t in r.findall(qn("w:t")):
        r.remove(t)
    t = r.makeelement(qn("w:t"), {})
    t.text = text
    t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    r.append(t)
    rPr = r.find(qn("w:rPr"))
    if rPr is not None:
        b = rPr.find(qn("w:b"))
        if bold and b is None:
            rPr.insert(0, rPr.makeelement(qn("w:b"), {}))
        elif not bold and b is not None:
            rPr.remove(b)


def clone_par(template_el, text, bold):
    p = copy.deepcopy(template_el)
    set_text(p, text, bold)
    return p


def main():
    doc = Document(DOCX)
    body = doc.element.body

    def find_exact(text):
        for ch in body.iterchildren():
            if ch.tag == qn("w:p"):
                s = "".join(x.text or "" for x in ch.iter(qn("w:t"))).strip()
                if s == text:
                    return ch
        raise SystemExit("paragraf tidak ditemukan: " + text)

    head_b = find_exact("B. Hasil Penelitian yang Relevan")
    head_2 = find_exact("2. React Native sebagai Kerangka Kerja Aplikasi Mobile")
    body_2 = find_exact("React Native merupakan kerangka kerja pengembangan aplikasi mobile berbasis React yang mengompilasi komponen JavaScript menjadi elemen antarmuka native melalui mesin eksekusi Hermes (Mukhamedin dan Abitova, 2024). Satu basis kode terpadu dapat terhubung ke modul native perangkat, seperti komponen react-native-pdf-jsi untuk menampilkan berkas PDF halaman per halaman, menyorot kata pada lapisan teks, serta melompat cepat ke halaman tertentu, SecureStore untuk token sesi, dan pembatasan tangkapan layar saat buku sedang dibuka.")

    # Ubah penomoran subbab lama 3 -> 6 dan 4 -> 7
    p3 = find_exact("3. Pencarian Teks dan Pengindeksan Materi")
    set_text(p3, "6. Pencarian Teks dan Pengindeksan Materi", True)
    p4 = find_exact("4. System Usability Scale")
    set_text(p4, "7. System Usability Scale", True)

    blocks = [
        ("3. Next.js sebagai Kerangka Kerja Web", True),
        ("Selain aplikasi mobile, proyek ini memakai Next.js sebagai fondasi aplikasi web "
         "untuk halaman publisitas dan panel administrasi (/admin). Arsitektur berlapis "
         "yang memisahkan klien, layanan, dan data (Azmi dkk., 2024) memberi dasar "
         "pemisahan antara antarmuka web dan backend Express. Next.js dipilih karena "
         "memberikan struktur halaman berbasis berkas, perutean yang jelas, serta "
         "kemampuan merender antarmuka admin secara konsisten dengan katalog dan "
         "pengelolaan buku pada sistem informasi perpustakaan (Hartono, 2025; Wijana dan "
         "Prasetio, 2023).", False),
        ("4. Express dan TypeScript sebagai Layanan API", True),
        ("Backend proyek dibangun dengan Express dan TypeScript. Express menyediakan "
         "lapisan perutean dan middleware HTTP yang menangani autentikasi, hak akses, "
         "pengunggahan berkas, pencarian, dan pembangunan indeks, sedangkan TypeScript "
         "memberikan pemeriksaan tipe pada kode server. Pemisahan lapisan route, "
         "controller, service, dan database mengikuti prinsip arsitektur berlapis yang "
         "dipakai pada rancang bangun sistem web (Azmi dkk., 2024). Dengan pendekatan "
         "tersebut, logika bisnis tidak bergantung pada objek HTTP Express dan dapat "
         "diuji secara terpisah.", False),
        ("5. Supabase sebagai Basis Data, Autentikasi, dan Penyimpanan", True),
        ("Supabase menjadi fondasi data proyek melalui PostgreSQL, autentikasi, dan "
         "penyimpanan objek privat. Koleksi buku, halaman, dan token disimpan dalam tabel "
         "relasional, sedangkan berkas naskah disimpan di storage privat dan disajikan "
         "melalui endpoint bertoken. Pola ini mendukung pengelolaan data perpustakaan "
         "digital dan layanan pendukung seperti pembayaran serta verifikasi pengguna "
         "(Hartono, 2025; Kholili, 2025). Indeks pencarian memanfaatkan tabel book_pages "
         "dan book_index serta indeks GIN FTS pada PostgreSQL sesuai prinsip inverted "
         "index untuk temu balik informasi (Kurniawan dan Wibowo, 2025).", False),
    ]

    # Sisipkan tepat sebelum subbab 6 (dulu subbab 3)
    parent = p3.getparent()
    pos = list(parent).index(p3)
    for text, bold in blocks:
        tpl = head_2 if bold else body_2
        parent.insert(pos, clone_par(tpl, text, bold))
        pos += 1

    # DAFTAR ISI: ubah nomor 3/4 yang lama, lalu sisipkan 3 entri baru sebelum B.
    def find_toc(prefix):
        for p in doc.paragraphs:
            if p.text.startswith(prefix):
                return p
        raise SystemExit("TOC tidak ditemukan: " + prefix)

    p = find_toc("3. Pencarian Teks dan Pengindeksan Materi\t")
    p.runs[0].text = p.runs[0].text.replace("3. ", "6. ", 1)
    p = find_toc("4. System Usability Scale\t")
    p.runs[0].text = p.runs[0].text.replace("4. ", "7. ", 1)

    toc_b = None
    for ch in body.iterchildren():
        if ch.tag == qn("w:p"):
            s = "".join(x.text or "" for x in ch.iter(qn("w:t"))).strip()
            if s.startswith("B. Hasil Penelitian yang Relevan") and s != "B. Hasil Penelitian yang Relevan":
                toc_b = ch
                break
    if toc_b is None:
        raise SystemExit("TOC B tidak ditemukan")
    toc_tpl = None
    for ch in body.iterchildren():
        if ch.tag == qn("w:p"):
            s = "".join(x.text or "" for x in ch.iter(qn("w:t"))).strip()
            if s.startswith("2. React Native sebagai Kerangka Kerja Aplikasi Mobile") and s != "2. React Native sebagai Kerangka Kerja Aplikasi Mobile":
                toc_tpl = ch
                break
    entries = [
        "3. Next.js sebagai Kerangka Kerja Web\t14",
        "4. Express dan TypeScript sebagai Layanan API\t14",
        "5. Supabase sebagai Basis Data, Autentikasi, dan Penyimpanan\t14",
    ]
    toc_p3 = None
    for ch in body.iterchildren():
        if ch.tag == qn("w:p"):
            s2 = "".join(x.text or "" for x in ch.iter(qn("w:t"))).strip()
            if s2.startswith("6. Pencarian Teks dan Pengindeksan Materi") and s2 != "6. Pencarian Teks dan Pengindeksan Materi":
                toc_p3 = ch
                break
    if toc_p3 is None:
        raise SystemExit("TOC subbab 6 tidak ditemukan")
    pos = list(parent).index(toc_p3)
    for text in entries:
        parent.insert(pos, clone_par(toc_tpl, text, False))
        pos += 1

    doc.save(DOCX)
    print("OK subbab stack utama ditambahkan")


if __name__ == "__main__":
    main()
