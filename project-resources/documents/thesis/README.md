# Naskah Proposal Wahidiyah Book - paket kerja & automasi

Berkas utama:
- `Doc1_BAB1_Zotero_IEEE.docx` / `.pdf` - naskah proposal **resmi** (RANCANGAN, 71 halaman, 25 gambar, statis PUEBI).
- `Doc1_BAB1_Zotero_LIVE.docx` / `.pdf` - naskah **live field** (60 field sitasi + 1 field bibliografi Zotero; gaya bisa diganti dari dialog Zotero).
- `wireframes/` - sumber PNG wireframe tampilan mobile & panel admin.
- `styles/` - berkas CSL alternatif untuk daftar pustaka.

## Daftar pustaka otomatis dari Zotero

Daftar pustaka naskah diambil dari **Zotero** (Local API di 127.0.0.1:23119),
koleksi `Sempro`. Jadi Zotero yang jadi acuan: ubah metadata atau style di
Zotero, lalu jalankan ulang skrip - naskah ikut berubah.

```powershell
python build_daftar_pustaka_zotero.py            # tulis DOCX + PDF + daftar isi
python build_daftar_pustaka_zotero.py --check    # hanya bandingkan, tak menulis
python sync_daftar_isi.py                        # sinkron nomor halaman daftar isi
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
Naskah resmi tetap memakai formatter `puebi` bawaan skrip, karena outputnya
persis seperti pedoman Uniwa: "Nama, Inisial (Tahun)" + daftar pustaka
alfabetis tanpa nomor. Untuk naskah **live**, gaya bawaan Zotero (`apa`) yang
dipakai; gaya bawaan lain bisa dipilih langsung dari dialog Zotero.

Naskah tetap memakai **puebi** karena pedoman Uniwa meminta daftar pustaka
alfabetis tanpa nomor.

### Rujukan otomatis dari sitasi dalam naskah

Skrip memindai tubuh naskah dan mencocokkan tiap sitasi dengan item Zotero
(penulis pertama + tahun; mendukung sitasi tunggal `(Kurniawan dan Wibowo,
2025)`, sitasi ganda `(Hartono, 2025; Anjelia dkk., 2023)`, dan sitasi
naratif `Nugroho (2025)`). Jadi alurnya:

1. Tambah sitasi di dalam naskah, mis. `(Abhirama dkk., 2023)`.
2. Jalankan `ganti-gaya.cmd` (atau `python build_daftar_pustaka_zotero.py`).
3. Item yang cocok otomatis masuk DAFTAR PUSTAKA dengan gaya PUEBI, tanpa
   perlu menyalin manual dari Zotero.

Item kembar di Zotero (judul nyaris sama, mis. "Platfrom" vs "Platform")
otomatis dilewati, begitu juga item bertag `exclude-daftar-pustaka`.

Opsi lain: `--koleksi "Sempro" --koleksi "Skripsi"` (bisa diulang),
`--tanpa-sitasi` (hanya ambil dari koleksi), `--force`, `--check`.

### Dua versi naskah: statis (resmi) dan live field (eksperimen)

| Berkas | Isi | Ganti gaya |
|---|---|---|
| `Doc1_BAB1_Zotero_IEEE.docx` | naskah **resmi**, teks statis PUEBI | lewat skrip (`--style`) |
| `Doc1_BAB1_Zotero_LIVE.docx` | naskah **live field**: 60 field sitasi + 1 field bibliografi Zotero | lewat dialog Zotero di WordCraft |

Naskah resmi sengaja dibuat **statis**: pedoman Uniwa meminta daftar pustaka
alfabetis tanpa nomor, dan hasilnya harus reproducible tanpa Zotero jalan.

Versi live dibuat dengan `build_live_zotero_fields.py`. Fieldnya memakai format
persis seperti plugin Zotero untuk Word:

```
ADDIN ZOTERO_ITEM CSL_CITATION {"citationID":...,"citationItems":[...]}
ADDIN ZOTERO_BIBL {"uncited":[],"omitted":[],"custom":[]} CSL_BIBLIOGRAPHY
```

Di WordCraft: tab **Citations** -> *Refresh* (atau *Add/Edit Bibliography*)
-> pilih gaya di *Document Preferences* -> seluruh sitasi dan daftar pustaka
dibuat ulang oleh Zotero dengan gaya itu. Zotero harus sedang jalan.

```powershell
python build_live_zotero_fields.py     # buat Doc1_BAB1_Zotero_LIVE.docx dari naskah resmi
python test_live_end_to_end.py                                  # uji: 61 field dibaca & dirender ulang Zotero
python test_live_end_to_end.py "http://www.zotero.org/styles/ieee"   # uji dengan gaya bawaan lain
```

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
Selama item belum diberi tag, `EXCLUDE_TITLE_KEYWORDS` di skrip acting
sebagai cadangan.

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
python ..\..\diagrams\build_uml_v2.py                     # 8 halaman UML + peta layar
python ..\..\diagrams\build_wireframe_mobile.py --merge    # 8 layar wireframe tampilan mobile
python ..\..\diagrams\build_wireframe_drawio.py --merge    # ringkasan + landing + 6 halaman panel admin
python ..\..\diagrams\render_wireframes.py                 # render 16 PNG wireframe dari master
python ..\..\diagrams\audit_layout.py                      # cek tumpang tindih & keluar bingkai
python build_thesis_diagrams.py                              # render 4 konseptual + export 4 UML
python replace_figures.py                                    # tanam 23 gambar ke DOCX (ukuran ikut menyesuaikan)
python align_naskah_wireframe.py                             # selaraskan label naskah vs kode aplikasi
python align_naskah_pencarian.py                             # selaraskan klaim pencarian vs kode (Beranda, PDFium, .ts)
python sync_daftar_isi.py                                    # sinkron nomor halaman daftar isi
python verify_naskah.py                                      # verifikasi akhir (halaman, gambar, daftar isi)
& 'C:\Program Files\ArtCraft\WordCraft\wordcraft-cli.exe' convert "Doc1_BAB1_Zotero_IEEE.docx" "Doc1_BAB1_Zotero_IEEE.pdf" --update-fields
```

Master drawio: `..\..\diagrams\Mobile-app-ebook.drawio` (24 halaman: 8 UML + 8 layar mobile +
ringkasan + landing + 6 panel admin). Generator: `build_wireframe_mobile.py` (tampilan mobile) dan
`build_wireframe_drawio.py` (panel admin + landing).

### Aturan wireframe (13 Des 2026)

1. **Label verbatim dari kode aplikasi** - `mobile-app/src/screens/*.tsx`, `src/admin-page/**`,
   `src/landing-page/**`. Label yang tidak ada di kode tidak boleh muncul di gambar.
2. **Gaya wireframe mentah** - kotak krem/netral; warna brand hanya untuk tombol utama, lencana,
   dan sorotan kuning.
3. **Tata letak mengikuti urutan komponen nyata** - kisi buku 2 kolom, bilah bawah 4 tab, panel
   pencarian sebagai sheet, panel admin dengan sidebar gelap.
4. **Ukuran kanvas dikunci** (mobile 1000x800, admin 1360x1110, ringkasan 1000x1330) supaya rasio
   gambar di naskah tidak berubah saat gambar diperbarui.
5. **Rancangan harus sinkron dengan implementasi** - saat fitur aplikasi berubah, wireframe dan
   naskah (spesifikasi produk, definisi, kasus uji) diperbarui bersamaan.

**Penting**: WordCraft dan draw.io harus ditutup **tanpa menyimpan** sebelum
pipeline dijalankan, lalu dibuka ulang - bila tidak, versi lama di memori akan
menimpa hasil baru.
