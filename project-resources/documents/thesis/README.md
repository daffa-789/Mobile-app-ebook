# Naskah Proposal Mobile-app-ebook - paket kerja & automasi

Berkas utama:
- `Doc1_BAB1_Zotero_LIVE.docx` / `.pdf` - draf Sempro utama dengan field sitasi dan bibliografi Zotero yang gayanya dapat diubah.
- `_source/Doc1_BAB1_Zotero_BASE.docx` - bahan sumber untuk membangun ulang draf LIVE; tidak dipakai sebagai naskah serah.
- `wireframes/` - PNG untuk naskah; sumber edit utamanya ada di `../../figcraft/Skripsi Project Workflow.figcraft` (satu berkas FigCraft gabungan).
- `Kuesioner_SUS_Mobile-app-ebook.docx` - kuesioner SUS terpisah (petunjuk, skala 1–5, identitas opsional, 10 pernyataan, saran, catatan penskoran) untuk membuat Google Form; dibangun ulang dengan `python build_kuesioner_sus.py`.
- `styles/` - berkas CSL alternatif untuk daftar pustaka.

## Acuan pedoman penulisan

Acuan yang dipakai adalah *Pedoman Penulisan Karya Tulis Ilmiah Universitas Wahidiyah Kediri Tahun Akademik 2025/2026*. Pedoman ini meminta jurnal ilmiah nasional maupun internasional yang relevan terbit dalam 10 tahun terakhir (PDF hlm. 18). Bahasa skripsi harus objektif, ringkas dan padat, jelas, formal, konsisten, gramatikal, logis, lengkap, serta hemat; ejaan mengikuti PUEBI (PDF hlm. 45). Kutipan harus benar dan orisinalitas perlu dijaga; pedoman juga mencantumkan hasil cek plagiasi pada dokumen penyerahan (PDF hlm. 45, 51–52).

Pedoman 2023–2024 tidak dipakai sebagai acuan aktif. Karena ini masih tahap Sempro, persyaratan administrasi yang berlaku khusus saat penyerahan skripsi akhir tetap perlu dicocokkan dengan arahan prodi.

## Daftar pustaka otomatis dari Zotero

Daftar pustaka naskah diambil dari **Zotero** (Local API di 127.0.0.1:23119),
koleksi `Sempro`. Jadi Zotero yang jadi acuan: ubah metadata atau style di
Zotero, lalu jalankan ulang skrip - naskah ikut berubah.

```powershell
python build_daftar_pustaka_zotero.py            # tulis DOCX + PDF + daftar isi
python build_daftar_pustaka_zotero.py --check    # hanya bandingkan, tak menulis
python sync_daftar_isi.py --check                 # cek nomor halaman daftar isi LIVE (tanpa menulis)
python sync_daftar_isi.py                         # sinkron nomor halaman daftar isi LIVE
"$TENCENT_DOCX_PYTHON" sync_daftar_gambar_tabel.py --check   # cek daftar tabel/gambar vs PDF (tanpa menulis)
"$TENCENT_DOCX_PYTHON" sync_daftar_gambar_tabel.py            # tulis nomor halaman daftar tabel/gambar
```

### Mengganti gaya style (satu perintah)

```powershell
python build_daftar_pustaka_zotero.py --list-styles              # gaya yang tersedia
python build_daftar_pustaka_zotero.py --style ieee.csl           # tulis DOCX + PDF + daftar isi
python build_daftar_pustaka_zotero.py --style apa.csl --check    # bandingkan, tak menulis
```

| Gaya | Hasil |
|---|---|
| `puebi` (bawaan) | PUEBI: Nama, Inisial (Tahun). "Judul". *Jurnal*. Vol. X (Y): hal. Z. DOI |
| `apa.csl` | APA 7th edition (gaya bawaan Zotero) |
| `ieee.csl` | IEEE Reference Guide (bernomor [1], bahasa Inggris) |

Berkas CSL di `styles/` diambil dari **repositori resmi Zotero**
(`zotero.org/styles/...`), hash-nya sama persis dengan berkas yang terpasang
di `C:\Users\Daffa\Zotero\styles\`.

Mesin CSL: `pip install citeproc-py`. Tanpa paket itu, hanya `puebi` yang bisa
dipakai. Gaya lain bisa diambil dari https://www.zotero.org/styles lalu
diletakkan di folder `styles/`.

**Soal gaya "PUEBI"**: repositori gaya resmi Zotero **tidak punya** gaya
bernama PUEBI (dicek: `indonesia.csl`, `indonesian.csl`, `ipb.csl`,
`puebi.csl` semuanya 404). Tidak ada gaya karangan sendiri di repo ini juga.
Dokumen sumber memakai formatter `puebi` untuk membuat daftar pustaka statis. Draf **LIVE** memakai field Zotero dan gayanya dipilih langsung dari dialog Zotero.

Sumber statis menggunakan formatter PUEBI untuk menjaga daftar pustaka sumber tetap alfabetis; gaya draf utama diatur langsung melalui Zotero.

### Rujukan otomatis dari sitasi dalam naskah

Skrip memindai tubuh naskah dan mencocokkan tiap sitasi dengan item Zotero
(penulis pertama + tahun; mendukung sitasi tunggal `(Kurniawan dan Wibowo,
2025)`, sitasi ganda `(Hartono, 2025; Anjelia dkk., 2023)`, dan sitasi
naratif `Nugroho (2025)`). Jadi alurnya:

1. Tambah sitasi di dalam naskah, mis. `(Abhirama dkk., 2023)`.
2. Untuk memperbarui sumber statis, jalankan `python build_daftar_pustaka_zotero.py`.
3. Untuk draf LIVE, perbarui sitasi atau daftar pustaka lewat Zotero di WordCraft.

Item kembar di Zotero (judul nyaris sama, mis. "Platfrom" vs "Platform")
otomatis dilewati, begitu juga item bertag `exclude-daftar-pustaka`.

Opsi lain: `--koleksi "Sempro" --koleksi "Skripsi"` (bisa diulang),
`--tanpa-sitasi` (hanya ambil dari koleksi), `--force`, `--check`.

### Dokumen kerja dan draf utama

| Berkas | Isi | Ganti gaya |
|---|---|---|
| `_source/Doc1_BAB1_Zotero_BASE.docx` | sumber statis untuk membangun ulang draf | skrip lokal |
| `Doc1_BAB1_Zotero_LIVE.docx` | draf utama dengan field sitasi dan bibliografi Zotero | lewat dialog Zotero di WordCraft |

Draf LIVE menjadi dokumen utama untuk proses Sempro karena sitasi dan daftar pustakanya dapat diperbarui serta diganti gaya melalui Zotero. Dokumen sumber statis disimpan di `_source/` hanya untuk proses pembangunan ulang. Fieldnya memakai format
persis seperti plugin Zotero untuk Word:

```
ADDIN ZOTERO_ITEM CSL_CITATION {"citationID":...,"citationItems":[...]}
ADDIN ZOTERO_BIBL {"uncited":[],"omitted":[],"custom":[]} CSL_BIBLIOGRAPHY
```

Di WordCraft: tab **Citations** -> *Refresh* (atau *Add/Edit Bibliography*)
-> pilih gaya di *Document Preferences* -> seluruh sitasi dan daftar pustaka
dibuat ulang oleh Zotero dengan gaya itu. Zotero harus sedang jalan.

Sebelum draf diserahkan, cocokkan metadata dan gaya sitasi LIVE dengan keputusan pembimbing/prodi, pastikan rujukan jurnal yang relevan masuk rentang 10 tahun pada pedoman 2025/2026, lalu tinjau ulang bahasa, penomoran gambar, daftar isi, dan hasil cek plagiasi sesuai tahap Sempro. Status saat ini tetap draf proposal; jangan menganggap pemeriksaan tersebut sudah selesai hanya karena field Zotero bisa diperbarui.

```powershell
python build_live_zotero_fields.py     # buat ulang draf LIVE dari _source/Doc1_BAB1_Zotero_BASE.docx
python test_live_end_to_end.py                                  # uji: 60 field dibaca & dirender ulang Zotero
python test_live_end_to_end.py "http://www.zotero.org/styles/ieee"   # uji dengan gaya bawaan lain
```

Sejak 19 Des 2026, 26 caption badan memakai gaya `Caption` + field
`SEQ` (awalan bab tetap literal, reset `\r 1` per bab) dan 26 entri
`DAFTAR TABEL`/`DAFTAR GAMBAR` berada di dalam field
`TOC \c "Tabel"` / `TOC \c "Gambar"`. Skrip `convert_caption_fields.py`
membuat struktur itu tanpa mengubah teks tampil, `sectPr`, atau field Zotero;
`sync_daftar_gambar_tabel.py --check` tetap dipakai sebagai pemeriksa
nomor halaman independen. Catatan: `wordcraft-cli convert --update-fields`
menyusun ulang batas field TOC menjadi satu paragraf placeholder dan
menyisipkan satu paragraf kosong per daftar di WordCraft; entri dan nomor
halaman tetap benar, tetapi tampilan setelah refresh di WordCraft tidak
persis identik dengan kondisi awal.

Catatan: `ZOTERO_PREF_1`/`ZOTERO_PREF_2` di `docProps/custom.xml` menyimpan
id gaya + session Zotero (dipotong 255 karakter per properti, sama seperti
format resmi plugin Word). Gaya bawaan versi live = **gaya bawaan Zotero**
(`apa`, APA 7th edition). Gaya bisa diganti bebas dari *Document Preferences*;
daftar gaya yang muncul berasal dari Zotero (Manage Styles -> Official
Repository). Gaya literal "PUEBI" memang tidak ada di sana.

**Penting**: skrip `build_daftar_pustaka_zotero.py` sengaja **tidak** menimpa
field Zotero yang hidup. Kalau naskah yang sedang dikerjakan punya field live,
jalankan skrip itu hanya dengan `--check`, atau pakai
`build_live_zotero_fields.py` untuk membangun ulang versi live.

### Item yang tidak dipakai

Beri tag `exclude-daftar-pustaka` pada item di Zotero -> otomatis dilewati.
Filter pengecualian skrip menggunakan tag; item yang tidak dipakai pada proposal
dikeluarkan dari koleksi `Sempro`.

### Data Zotero yang perlu dibetulkan

Judul item `7WPMDFWC` (Wijana & Prasetio, 2023) di Zotero masih
"Rancang **Rancang** Bangun Sistem Informasi Perpustakaan Berbasis Website di
SMK Piramida Rancaekek" - ada kata "Rancang" ganda (API tulis Zotero ditolak
428/412, jadi tak bisa diperbaiki dari skrip). Skrip sudah mengoreksinya
otomatis di sisi naskah (kata depan yang berulang dihapus + spasi ganda
dirapikan), jadi naskah tetap rapi tanpa harus mengedit Zotero. Tetap
disarankan memperbaikinya di Zotero agar data sumbernya bersih.

## Pipeline gambar & wireframe

```powershell
python ..\..\diagrams\build_uml_v2.py                     # bangun delapan halaman diagram teknis
python ..\..\diagrams\render_wireframes.py                 # render 15 PNG dari halaman desain proyek dan Workflow
python build_thesis_diagrams.py                              # render gambar konseptual + export diagram UML
python replace_figures.py                                    # perbarui gambar yang tertanam di dokumen sumber
python align_naskah_wireframe.py                             # selaraskan label naskah vs kode aplikasi
python align_naskah_pencarian.py                             # selaraskan klaim pencarian vs kode (Beranda, PDFium, .ts)
python align_batasan_masalah_autoindex.py                    # selaraskan subbab G (Batasan Masalah) + klaim indeks otomatis PDF/DOCX
python tambah_kajian_stack.py                                # tambah subbab 3–5 Kajian Teoretis (Next.js, Express+TypeScript, Supabase)
python buang_bagian_tidak_perlu.py                           # buang H. Jadwal Penelitian + kajian black box yang tak lagi dipakai
python seragamkan_halaman_word.py                            # semua section jadi A4 potret + gambar lebar diskalakan ke lebar teks
& 'C:\Program Files\ArtCraft\WordCraft\wordcraft-cli.exe' convert "_source/Doc1_BAB1_Zotero_BASE.docx" "_source/Doc1_BAB1_Zotero_BASE.pdf" --update-fields
python build_live_zotero_fields.py                           # bangun Doc1_BAB1_Zotero_LIVE.docx (Zotero harus hidup)
"$TENCENT_DOCX_PYTHON" convert_caption_fields.py --in "Doc1_BAB1_Zotero_LIVE.docx" --out "Doc1_BAB1_Zotero_LIVE.docx"  # caption + daftar jadi field native
& 'C:\Program Files\ArtCraft\WordCraft\wordcraft-cli.exe' convert "Doc1_BAB1_Zotero_LIVE.docx" "Doc1_BAB1_Zotero_LIVE.pdf"
python sync_daftar_isi.py --check                            # cek nomor halaman daftar isi LIVE vs PDF LIVE
"$TENCENT_DOCX_PYTHON" sync_daftar_gambar_tabel.py --check    # cek daftar tabel/gambar vs PDF LIVE
python verify_naskah.py                                      # verifikasi akhir (halaman, gambar, daftar isi)
python test_live_end_to_end.py                               # uji render ulang 60 field lewat Zotero lokal
```

Master Draw.io `../../diagrams/Mobile-app-ebook.drawio` berisi delapan diagram teknis. Wireframe dirender dari desain yang dapat diedit di FigCraft: `Mobile - Aplikasi`, `Web - Landing Page`, `Web - Admin Dashboard`, serta ringkasan alur dari `Skripsi Project Workflow.figcraft`.

### Aturan wireframe untuk tahap proposal

1. **Gunakan desain proyek yang terperinci** - layar mobile dari `Mobile - Aplikasi`, halaman
   publik dari `Web - Landing Page`, dan panel admin dari `Web - Admin Dashboard`. `Skripsi Project
   Workflow` menjadi acuan hubungan antarlayar dan ringkasan alur.
2. **Jaga konsistensi visual proyek** - gunakan warna, tipografi, radius, dan jarak dari halaman
   `00 · Sistem Desain`; jangan mengganti tampilan menjadi wireframe generik.
3. **Isi dan label mengikuti kode yang berlaku** - cocokkan klaim layar dengan `mobile-app/src/**`,
   `src/admin-page/**`, dan `src/landing-page/**`. Workflow boleh memuat rancangan lama, sehingga
   detail teknisnya perlu diperiksa sebelum dipakai sebagai fakta implementasi.
4. **Ukuran gambar mengikuti frame desain sumber** - layar mobile 390x844, layar web mengikuti
   frame masing-masing, dan ringkasan alur mengikuti frame Workflow. Skrip menghitung ulang rasio
   gambar saat menanamkannya ke naskah.
5. **Selaraskan naskah dengan rancangan Sempro** - perbarui gambar dan deskripsi bila layar atau
   fitur berubah. Kebutuhan operasional untuk rilis publik hanya dicantumkan jika menjadi bagian
   ruang lingkup penelitian.

**Penting**: sesudah `build_uml_v2.py` berjalan, muat ulang dokumen Draw.io yang sedang terbuka agar salinan lama di layar tidak tersimpan menimpa hasil baru. Render wireframe hanya membaca FigCraft.
