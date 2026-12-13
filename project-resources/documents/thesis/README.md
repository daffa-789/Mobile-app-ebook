# Naskah Proposal Wahidiyah Book - paket kerja & automasi

Berkas utama:
- `Doc1_BAB1_Zotero_IEEE.docx` / `.pdf` - naskah proposal (RANCANGAN, 62+ halaman).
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

### Mengganti gaya style

Di bagian `KONFIGURASI` atop `build_daftar_pustaka_zotero.py`:

| `STYLE` | Hasil |
|---|---|
| `"puebi"` | bawaan: Nama, Inisial (Tahun). "Judul". *Jurnal*. Vol. X (Y): hal. Z. DOI |
| `"ipb.csl"` | IPB PPKI 4 (Bahasa Indonesia) via mesin CSL |
| `"namafile.csl"` | berkas CSL lain di folder `styles/` |

Mesin CSL: `pip install citeproc-py`. Tanpa paket itu, hanya `"puebi"` yang
bisa dipakai.

### Item yang tidak dipakai

Beri tag `exclude-daftar-pustaka` pada item di Zotero -> otomatis dilewati.
Selama item belum diberi tag, `EXCLUDE_TITLE_KEYWORDS` di skrip acting
sebagai cadangan.

### Data Zotero yang perlu dibetulkan

Judul item `7WPMDFWC` (Wijana & Prasetio, 2023) di Zotero masih
"Rancang **Rancang** Bangun Sistem Informasi Perpustakaan Berbasis Website di
SMK Piramida Rancaekek" - ada kata "Rancang" ganda. Perbaiki di Zotero
(title bar di Zotero), lalu jalankan ulang skrip.

## Pipeline gambar & wireframe

```powershell
python ..\..\diagrams\build_uml_v2.py                 # 8 halaman UML + peta layar
python ..\..\diagrams\build_wireframe_drawio.py --merge   # 7 halaman wireframe panel admin
python ..\..\diagrams\build_wireframe_mobile.py --merge    # 8 halaman wireframe tampilan mobile
python build_thesis_diagrams.py                    # render 4 konseptual + export 4 UML
& 'C:\Program Files\draw.io\draw.io.exe' -x -f png --scale 2 -b 20 --page-index N -o "out.png" "..\..\diagrams\Mobile-app-ebook.drawio"
& 'C:\Program Files\ArtCraft\WordCraft\wordcraft-cli.exe' convert "Doc1_BAB1_Zotero_IEEE.docx" "Doc1_BAB1_Zotero_IEEE.pdf" --update-fields
```

Master drawio: `..\..\diagrams\Mobile-app-ebook.drawio` (23 halaman).

**Penting**: WordCraft dan draw.io harus ditutup **tanpa menyimpan** sebelum
pipeline dijalankan, lalu dibuka ulang - bila tidak, versi lama di memori akan
menimpa hasil baru.
