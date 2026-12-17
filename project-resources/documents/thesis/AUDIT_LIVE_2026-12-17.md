# Audit Draf LIVE terhadap Pedoman 2025/2026

Tanggal audit: 17 Desember 2026. Dokumen: `Doc1_BAB1_Zotero_LIVE.docx` (PDF: `Doc1_BAB1_Zotero_LIVE.pdf`, 68 halaman).
Acuan: *Pedoman Penulisan Karya Tulis Ilmiah Universitas Wahidiyah Kediri Tahun Akademik 2025/2026* (ringkasan acuan di `README.md` folder ini) + arahan yang sudah terdokumentasi di README tersebut. Pedoman 2023–2024 tidak dipakai. Berkas PDF pedoman tidak disimpan di repo, jadi angka margin perlu dicocokkan sekali lagi ke pedoman fisik/dashboard prodi sebelum penyerahan.

Metode: `verify_naskah.py` (lolos, exit 0), ekstraksi struktur DOCX (python-docx + XML field), dan `test_live_end_to_end.py` (render ulang field oleh Zotero).

## Temuan per aspek

| Aspek | Kondisi LIVE | Penilaian |
|---|---|---|
| Kertas & margin | A4; portrait T4 / B3 / Kiri4 / Kanan3 cm; section landscape T3 / B3 / Kiri4 / Kanan3 cm, konsisten di semua section | Konsisten internal. **Konfirmasi angka margin ke pedoman fisik** sebelum serah. |
| Font isi | Times New Roman 12, spasi 2.0 | Sesuai kelaziman pedoman penulisan UNA. |
| Heading & TOC | Heading **tidak** memakai gaya Heading Word (semua paragraf Normal, 0 pemakaian Heading 1–3); gaya Heading 3 bahkan tanpa ukuran font. Daftar isi statis (bukan field TOC), disinkronkan lewat `sync_daftar_isi.py` | Berfungsi lewat pipeline skrip (terbukti di `verify_naskah.py`), tetapi navigasi Word dan pembaruan TOC otomatis tidak bekerja. Risiko rendah untuk Sempro; pertimbangkan migrasi ke Heading styles sebelum sidang dengan pengujian ulang nomor halaman. |
| Gambar | Gambar 1.1, 2.1, 3.1–3.21 runtut tanpa celah; 23 PNG tertanam persis sama dengan jumlah caption; 25 gambar di PDF (termasuk logo/penyangga) | Sesuai. Sebutan lama "Indeks Materi" = 0 (sudah dibersihkan). |
| Tabel | Tabel 1.1, 2.1, 3.1–3.5 (7 tabel di dokumen) | Sesuai pola penomoran per BAB. |
| Jumlah halaman | 68 halaman (PDF), daftar isi memuat BAB I–III + Daftar Pustaka (halaman 60) | Konsisten dengan hasil `sync_daftar_isi.py`. |
| Sitasi Zotero | 60 field `ZOTERO_ITEM` + 1 `ZOTERO_BIBL`; `test_live_end_to_end.py` lolos pada gaya APA (render ulang berhasil, alert modifikasi manual 0) dan pada gaya IEEE (61/61 field ter-render, sitasi bernomor `[1]` dst.) | Field hidup dan **refresh + ganti gaya terbukti bekerja** end-to-end lewat Zotero lokal. |
| Gaya daftar pustaka | Gaya terdaftar di `ZOTERO_PREF` = **APA**, tetapi teks cache bibliografi saat ini masih format PUEBI statis dari dokumen sumber | **Keputusan diperlukan (pembimbing/prodi)**: refresh berikutnya akan mengubah tampilan bibliografi ke APA. Tidak ada gaya "PUEBI" di repositori CSL resmi Zotero; pilihan realistis adalah APA (author–year, alfabetis) atau pertahankan PUEBI statis dan berhenti memakai field hidup. Jangan refresh final sebelum keputusan ini. |
| Tahun referensi | 17 entri, tahun 2022–2026 (median 2024), **0 entri sebelum 2016** | Memenuhi syarat jurnal relevan 10 tahun terakhir (pedoman hlm. 18). |
| Bahasa & plagiasi | Belum diaudit menyeluruh pada sesi ini; pedoman mensyaratkan ejaan PUEBI serta hasil cek plagiasi pada dokumen penyerahan (hlm. 45, 51–52) | Agenda tahap penyerahan: proofreading menyeluruh + cek plagiasi. Audit ini tidak menjalankannya. |
| Metadata Zotero | Masih ada judul ganda di item `7WPMDFWC` ("Rancang Rancang…") di Zotero; skrip naskah sudah mengoreksinya otomatis di sisi dokumen | Disarankan dibetulkan langsung di Zotero agar data sumber bersih. |

## Kesimpulan

Secara format terukur draf LIVE sudah rapi dan konsisten (margin seragam, font isi benar, gambar/tabel runtut, referensi semuanya dalam 10 tahun terakhir, verifikasi internal lolos). Dua hal yang masih berupa keputusan manusia sebelum penyerahan:

1. **Gaya sitasi final** (APA dari Zotero vs PUEBI statis) — konfirmasi ke pembimbing/prodi, lalu lakukan satu kali refresh agar teks cache sesuai gaya terpilih.
2. **Heading manual vs Heading styles** — pipeline skrip saat ini bekerja; migrasi ke Heading styles hanya bila ada waktu pengujian ulang sebelum sidang.

Di luar itu, proofreading bahasa dan cek plagiasi tetap agenda penyerahan sesuai pedoman.
