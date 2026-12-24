# Memory Proyek — keputusan pemilik (17 Desember 2026)

Catatan ini untuk AI/harness lain yang mengerjakan repo ini. Baca dulu sebelum menyentuh
akun uji, pembayaran, atau versi Node. Keputusan di bawah adalah keputusan sadar pemilik
proyek, bukan kelalaian — jangan "diperbaiki" diam-diam tanpa konfirmasi pemilik.

## Akun uji `tesscreenshitadb` — sengaja Pro di Supabase produksi

- Akun uji `tesscreenshitadb@gmail.com` (role user, nama `tesscreenshitadb`) **sengaja
  berstatus Pro aktif sampai 16 Januari 2027** untuk keperluan screenshot fitur login
  (Profil Pro, Riwayat Langganan, membuka kitab PRO). Status ini dicapai lewat pembayaran
  QRIS sungguhan di Midtrans Sandbox + webhook settlement — bukan edit kolom `is_pro`.
- Risiko ini **diterima pemilik** (17 Des 2026). Password akun **tidak disimpan di repo**
  (repo ini publik). Diberikan pemilik lewat chat sesi pengerjaan. Bila perlu login lagi:
  tanyakan ke pemilik, atau reset hash-nya via Supabase CLI dengan pola yang sama seperti
  pembuatan akunnya (update `users.password` = bcrypt(pwBaru, 12) untuk email tersebut).
- Jangan turunkan/hapus akun ini tanpa izin pemilik; jangan sebarkan password-nya.

## Midtrans — SANDBOX disengaja, production belum siap

- Semua pembayaran memakai **Midtrans Sandbox** (simulator QRIS
  `simulator.sandbox.midtrans.com/v2/qris`) karena merchant production membutuhkan
  banyak dokumen verifikasi (KYC) dan proyek ini masih konteks skripsi.
- **Jangan** mengganti ke server key production / mengklaim pembayaran asli sebelum
  dokumen merchant production siap.
- URL notifikasi webhook yang benar: `https://mobile-app-ebook.vercel.app/api/payments/midtrans/notification`
  (route `POST /api/payments/midtrans/notification`). Verifikasi URL ini di dashboard
  Midtrans (sandbox maupun production) bila sesi login dashboard tersedia — percobaan
  pertama (17 Des 2026) webhook tiba setelah QR kedaluwarsa 15 menit sehingga transaksi
  menjadi `rejected`; percobaan kedua berhasil dalam jendela masa berlaku.
- Jaring pengaman aplikasi: `POST /api/payments/qris/reconcile` (autentikasi user) —
  menagih ulang order pending ke API Midtrans dan mengaktifkan langganan bila sudah
  settlement. Transaksi pertama yang kedaluwarsa akan **ditolak** oleh rekonsiliasi,
  jadi bayar + rekonsiliasi harus dalam masa berlaku QR (15 menit).

## Keputusan teknis lain yang sudah final

- **Use case = tiga aktor saja (keputusan pemilik, 23 Des 2026):** Pengguna
  (tamu maupun akun terdaftar), Pengguna Pro, Admin/Pengelola. Google Identity
  dan Midtrans Core API adalah sistem eksternal yang tidak digambar sebagai
  aktor; perannya dirujuk di UC-05/UC-08 dan catatan diagram. Activity diagram
  dipecah dua: pencarian teks (`Activity Diagram`, 3 swimlane) dan pengindeksan
  buku (`Activity Diagram — Pengindeksan`, 3 swimlane). `Mobile-app-ebook.drawio`
  kini 8 halaman (use case, 2 activity, 2 sequence, class, ERD, deployment);
  sumber mermaid dan `mermaid-v12.html` ikut diperbarui. Naskah LIVE
  (`Doc1_BAB1_Zotero_LIVE.docx/.pdf`) memuat keduanya sebagai Gambar 3.5 dan 3.6
  (sequence menjadi 3.7, wireframe 3.8–3.21); nomor caption memakai field SEQ
  dan DAFTAR GAMBAR/TOC diperbarui lewat WordCraft `references.updateToc` /
  `references.updateFigures`, lalu DAFTAR ISI disinkronkan ulang.

- **Node = 26.** `.nvmrc` berisi `26.14.0` (sama dengan laptop pemilik); field
  `engines.node` di `package.json` sengaja **dihapus** agar Vercel tidak memberi
  peringatan override. Setting Node di dashboard Vercel juga 26.x. Jangan turunkan ke 24.
- **Sisa hari Pro = selisih tanggal kalender**, bukan `ceil` selisih milidetik
  (`mobile-app/src/lib/proMembership.ts`, commit `803187c`, terbit via EAS Update
  channel `preview` runtime `0.2.2`). Masa aktif paket bulanan tepat 30 hari.
- **Brand resmi = `Mobile-app-ebook`** (keputusan pemilik, 18 Des 2026): footer profil
  tamu, dialog Tentang, fallback deskripsi katalog, komentar kode, README, dan seluruh
  FigCraft (40 field / 54 kemunculan) sudah diseragamkan; "Wahidiyah Book" dan
  "E-Book Wahidiyah" tidak dipakai lagi sebagai nama brand di UI/desain. Screenshot
  lama yang menampilkan brand lama (profil tamu, dialog Tentang) perlu difoto ulang
  setelah build/OTA berikutnya. Backup FigCraft sebelum ubah brand:
  `_archive/cleanup-2026-12-16/Skripsi Project Workflow (sebelum brand 18-12-2026).figcraft`.
- **FigCraft satu berkas**: `project-resources/figcraft/Skripsi Project Workflow.figcraft`
  (33 halaman hasil gabungan + halaman `Ref · Screenshot Asli` berisi 9 screenshot
  asli; screenshot QRIS tidak disematkan karena memuat data transaksi).
  **Sesi lanjutan 18 Des 2026 (15:30–16:00):** seluruh frame lama dibangun ulang
  dari kode + screenshot aktual (bukan wireframe) lewat skrip `figkit.py`,
  `build_landing_actual.py`, `build_admin_actual.py`, `build_mobile_actual.py`:
  `Web - Landing Page` (2 frame: 1440×3353 & 390×4164, mockup ponsel memakai
  `public/mobile_screenshots/1_beranda.png`), 5 frame admin lama + login desktop
  (1440×1000, data tabel ditranskripsi dari screenshot Production), dan 24 frame
  legacy `Mobile - Aplikasi` (390×844). Backup:
  `_archive/cleanup-2026-12-16/Skripsi Project Workflow (sebelum rebuild kode+ss 18-12-2026).figcraft`.
  Palet `00 · Sistem Desain` cocok 100% dengan `component.json` + `theme.ts`;
  label sumber diperbarui ke `tailwind.config.ts`/`theme.ts`/18 Des 2026.
  Tes adversarial FigCraft 9/9 lulus; render 3 halaman sukses.
  17 halaman draf wireframe (`Wireframe ·`/`Aplikasi ·`/`Admin ·`) **dihapus**
  18 Des 2026 pukul 16:05 (33 → 16 halaman; backup
  `Skripsi Project Workflow (sebelum hapus wireframe 18-12-2026).figcraft`).
  `render_wireframes.py` sudah diselaraskan (16 PNG diperbarui); tes 9/9 tetap lulus.
  **Perapian total 18 Des 2026 (16:20–16:50):** 10 halaman workflow lama
  (`00 · Cover & Arsitektur` s.d. `09 · Admin Mobile`) dihapus → master kini
  **6 halaman** (Sistem Desain, Mobile - Komponen 96, Mobile - Aplikasi 42 frame
  dalam 5 baris kategori berlabel, Landing 2, Admin 9 termasuk `Admin Tambah Buku
  (1440×1000)`, Ref 4 screenshot). Duplikat auth dihapus, frame auth dibangun ulang
  dari `AuthModal/AuthScreen/VerificationScreen/ForgotPasswordView`, sampul buku
  asli `books/ready-to-upload/*/sampul.jpg` dipakai di Beranda & Admin Buku, OTP
  error box 58px (tidak overflow), harga Pro & badge log & snippet Reader
  diperbaiki. Skrip generator dipindah ke `_archive/cleanup-2026-12-16/
  figcraft-generators/` (usang); `.figcraft-work/` dihapus; 10 screenshot lama
  dihapus dari `design-reference` (47 tersisa). Backup: `Skripsi Project Workflow
  (sebelum rapikan 18-12-2026).figcraft`. `render_wireframes.py` kini tanpa halaman
  workflow (`wf-mobile.png` komposisi Beranda→Kalender→Reader PDF 3/20,
  `wf-admin-unggah.png` = frame Admin Tambah Buku). Tes adversarial diperbarui
  (42 frame, 5 label) — 9/9 lulus; `Doc1_BAB1_Zotero_LIVE.docx/.pdf` belum
  dibangun ulang dengan gambar baru. 16:52: frame `Landing Page Desktop`
  ditambah 3 mockup tab (Pembaca PDF, Kalender, Profil) jadi 4 mockup berlabel;
  info master 3694 node / 12 gambar. 16:55: semua sampul & mockup preview
  diubah jadi shape/teks editable; raster tersisa 5 (ikon Google + 4 Ref),
  info 4128 node / 5 gambar.
  Penggabungan `Design APP.figcraft` selesai dan
  terverifikasi per node 17 Des 2026 (22 halaman identik, 0 node hilang/berbeda);
  salinan pra-penggabungan kedua berkas ada di
  `project-resources/_archive/cleanup-2026-12-16/` — folder `figcraft/` hanya
  berisi satu berkas `.figcraft` aktif. Semua penunjuk (skrip render, tes
  adversarial, README) diarahkan ke berkas gabungan ini.
  Pada 18 Des 2026 dibangun 25 frame editable baru dari screenshot HP/emulator/admin
  + kode proyek (`build_new_frames.py` di folder yang sama; backup pra-ubah di arsip
  `Skripsi Project Workflow (sebelum frame-baru 18-12-2026).figcraft`): 22 frame di
  `Mobile - Aplikasi` (total 46) — dialog versi/OTA/bantuan/tentang/dev, profil login,
  sheet masuk/daftar, OTP register/reset, lupa kata sandi, pembayaran berhasil, reader
  PDF + panel pencarian — dan 3 frame di `Web - Admin Dashboard` (total 8) — login
  admin desktop/mobile + dashboard admin mobile. Label versi lama `v1.0.0` juga
  diperbaiki menjadi `v0.2.2` (frame Profil lama + halaman workflow 03/07).
- **Screenshot referensi** ada di `project-resources/design-reference/` (ter-ignore Git,
  lokal saja). Folder itu berisi data asli (email/transaksi) — jangan dipublikasikan.
  Pada 18 Des 2026: 10 duplikat byte-identik dihapus, 57 berkas unik dinamai
  `<KodeLayar>_<varian>__<sumber>.<ext>` — 40 mobile (24 `mobile-app/` + 16
  `mobile-app/hp/` yang diratakan dari subfolder kategori) dan 17 web (9 admin +
  8 landing). Peta nama lama → baru ada di `design-reference/SCREENSHOT_NAMING.md`.
- **Emulator standalone** (tanpa Android Studio) terpasang di
  `%TEMP%\opencode\android-sdk` (AVD `wah`, Android 35 x86_64). Build lokal untuk
  emulator membutuhkan arsitektur x86_64 tambahan:
  `gradlew assembleDebug -PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86_64`
  karena `app.json` menyetel `buildArchs` ARM-only untuk rilis HP. Folder `android/`
  hasil prebuild **dihapus setelah build** (keberadaannya membuat EAS mendeteksi bare
  workflow dan menolak publish EAS Update) — generate ulang dengan `expo prebuild`
  bila perlu build emulator lagi.
- **Reader anti-screenshot**: `ReaderScreen` di `main` memakai `usePreventScreenCapture`
  (FLAG_SECURE) sebagai proteksi isi buku; `tests/reader_screen_capture_guard.test.ts`
  mengunci guard itu. Untuk screenshot dokumentasi, pemilik memakai branch
  `buka-flag-screenshot` yang mematikan hook sementara (jangan digabung ke `main`).
  Tiga tangkapan Reader jernih dari HP pemilik ada di
  `design-reference/screenshots/mobile-app/hp/`
  (`ReaderScreen_pdf-hal3__hp.jpeg`, `ReaderScreen_pencarian-sheet__hp.jpeg`,
  `ReaderScreen_sorotan-sampul__hp.jpeg`).
- **Branch `buka-flag-screenshot`** (18 Des 2026): sudah digabung dengan `main` terbaru
  lalu dipecah jadi dua commit di atas `608a11d` — `a60fa48` mematikan
  `usePreventScreenCapture` di `ReaderScreen`, `ea605b1` menyesuaikan tes guard supaya
  mode screenshot sementara terverifikasi (6/6 lulus). Branch ini khusus build/OTA
  screenshot Reader/Pencarian; **jangan di-merge ke `main`**. Setelah screenshot selesai,
  kembali publish OTA dari `main` yang flag-nya aktif.
  OTA preview terbit 18 Des 2026 dari branch ini: group `02d2515f-0162-4813-8522-5be51ea4358d`,
  Android update `01a287ee-a9ba-7d3e-9981-8a76a4d7335c`, runtime 0.2.2, commit `ea605b1`
  — memuat brand baru + flag Reader mati. Publish dengan
  `EXPO_PUBLIC_API_URL=https://mobile-app-ebook.vercel.app/api eas update --environment preview --branch preview --platform android --non-interactive`.
- **Naskah 19 Des 2026**: subbab BAB I G diubah dari "Asumsi dan Keterbatasan
  Penelitian" menjadi **"G. Batasan Masalah"** (asumsi diringkas di paragraf
  pembuka; 6 butir batasan, termasuk batas auto-index 25 MB/300 halaman dan PDF
  pindai yang tetap manual). Klaim indeks PDF/DOCX diselaraskan dengan auto-index
  (9 Des) di spesifikasi no. 6, BAB II, BAB III, Tabel 1.1, Tabel 3.1, dan TOC
  lewat skrip baru `align_batasan_masalah_autoindex.py`. `Doc1_BAB1_Zotero_LIVE.docx/.pdf`
  dibangun ulang 19 Des: 68 halaman, 23 gambar (15 wireframe 18 Des + 8 diagram),
  60 field sitasi + 1 field bibliografi, `verify_naskah.py` lulus (72 entri daftar,
  0 selisih), `test_live_end_to_end.py` 61 field / 95 langkah / 26 render / 0 alert
  (APA). Sisa 18 Des di-commit `62d66b9`; commit naskah `a193ef3` (keduanya sudah di-push ke origin/main).
  19 Des 03:55: 26 caption + 26 entri daftar dikonversi ke field Word native
  (`Caption` + `SEQ`, `TOC \c "Gambar"/"Tabel"`) lewat
  `thesis/convert_caption_fields.py` (Strategi B); backup
  `_archive/konversi_caption_20261219_034256/`. Teks tampil, `sectPr`, 60 field
  Zotero, dan PDF (63/25, hash identik) tidak berubah; E2E 0 alert, sync 26/26/0.
  Catatan: refresh `wordcraft-cli --update-fields` menyisipkan 1 paragraf kosong
  per daftar (entri/halaman tetap benar) — keterbatasan WordCraft, bukan Word.
  Zotero sempat 503 "Integration transaction is already in progress" → restart
  Zotero menyelesaikan.
- **Cek ulang pembaca DOCX/PDF (19 Des 2026, sesi lanjutan Muse):** format buku
  dipersempit ke PDF/DOCX saja di kode (keputusan pemilik: "txt gak usah", auto-indeks
  PDF/DOCX tetap). Server: `CONTENT_EXTENSIONS`/`CONTENT_MIME_BY_EXTENSION` hanya
  pdf+docx (`server/lib/constants.ts`), sniff hanya pdf/docx, `EXTRACTABLE_EXTS`
  tanpa `doc`, cabang plain-text TXT/MD/CSV/RTF di `indexing_service` dihapus,
  `loadHtmlContent` hanya DOCX; admin: accept `.pdf,.docx`, label "(PDF, DOCX)",
  tombol "Muat dari .txt" dihapus (textarea tempel teks tetap). Diagram UML
  (`build_uml_v2.py`→drawio→PNG thesis) dan sumber mermaid: semua label
  PDF/DOCX/TXT → PDF/DOCX, judul "— Wahidiyah Book" → "— Mobile-app-ebook";
  gambar diganti di BASE+LIVE (LIVE via ganti media per berkas, BUKAN rebuild dari
  BASE — teks LIVE lebih baru dari BASE pada beberapa paragraf), PDF dibangun
  ulang (LIVE 63 hlm/25 gambar, BASE 64/25; E2E Zotero 60 field 0 alert; daftar
  gambar cocok: nomor daftar = halaman fisik − 9). FigCraft: bilah
  Sebelumnya/Berikutnya frame Reader teks dihapus (kerja sesi sebelumnya yang
  belum ter-commit), pill "Tempel teks" admin dihapus, dan ikon 🔍 frame DOCX
  diperbaiki urutan layernya (sebelumnya tertutup pill Cari; kini bar atas DOCX
  sama persis SS PDF: Kembali · Hal x/y · 🔍Cari — isi tetap kartu teks DOCX).
  **Keputusan final (pemilik): satu gambar reader saja** — frame
  `Reader teks | CONTOH DATA LOKAL` dihapus dari FigCraft (baris Reader
  digeser kiri, pitch 430) dan `wf-m-teks.png` dihapus, termasuk dari
  `render_wireframes.py`; tes adversarial diperbarui (41 frame). Gambar 3.11
  (DOCX) dibuang dari DOCX/PDF, caption Gambar 3.10 diganti
  **"Wireframe tampilan mobile reader"**, dan referensi badan
  "Gambar 3.7 sampai Gambar 3.21" menjadi 3.20. Nomor gambar turun otomatis
  lewat refresh field WordCraft (`--update-fields`): Kalender 3.11, Pro 3.12,
  Profil 3.13, masuk 3.14, panel admin 3.15, Manajemen Buku 3.16,
  Manajemen Pengguna 3.17, Agenda 3.18, Log 3.19, Dialog unggah 3.20; daftar
  gambar + nomor halamannya ikut diperbarui (terverifikasi: nomor daftar =
  nomor cetak pada caption). LIVE 63 halaman / 24 gambar, E2E Zotero 60 field
  0 alert. Soal kode: pengalaman baca inti (gulir terus, panel cari, sorotan,
  lompat halaman, proteksi layar) sama untuk PDF dan DOCX; bedanya bar atas
  cabang DOCX masih punya judul/unduh/A-/A+ yang tidak ada di PDF. Sisa lama
  yang tidak disentuh: skrip patch sekali-pakai
  historis (`build_sempro.py`, `align_batasan_masalah_autoindex.py`,
  `update_naskah_sus_dan_reader.py`) masih memuat pola TXT di string lama/dicari —
  ketiganya gagal-aman (SystemExit) bila dijalankan pada BASE kini; `parity.py`
  seksi deployment+wireframe memang sudah rusak dari HEAD (drawio tak punya
  kata Peramban/Next.js dan halaman Wireframe). File sumber lokal yang
  ter-ignore Git (`uml-mermaid/*.md`, PNG fig thesis, BASE) ikut diperbarui di
  disk tetapi hanya artefak tracked yang ter-commit.
- **Audit konsistensi menyeluruh 19 Des 2026 (sesi Muse):** dua laporan disimpan
  di `project-resources/documents/thesis/AUDIT_NASKAH_2026-12-19.md` dan
  `AUDIT_FIGCRAFT_2026-12-19.md` (ditulis agen latar; rincian bukti file:line di
  sana). Perbaikan yang diterapkan:
  - **Naskah:** DAFTAR ISI LIVE disinkronkan ulang (17 entri basi; skrip
    `sync_daftar_isi.py` lama hanya untuk BASE dan melewati angka Romawi);
    label ERD `pdf | docx | txt` → `pdf | docx` (drawio + mermaid);
    "Pencarian memakai indeks book_pages dan book_index" → teks halaman
    book_pages + peran book_index; UC-18 dihapus dari diagram/teks (18 use
    case; UI daftar istilah memang sudah tidak ada); klaim OTA diperjelas
    (perubahan modul native butuh APK, update JS tetap OTA); "jumlah halaman"
    di katalog dipindah ke panel pengelola; label Gambar 1.1 "daftar istilah"
    → "cari & sorot".
  - **Kode:** ekstraksi DOCX kini ikut menegakkan batas 25 MB
    (`assertExtractSize` dipakai PDF+DOCX; sebelumnya hanya PDF) sesuai
    keputusan 25 MB di MEMORY; ada asersi tes di
    `tests/book_indexing_and_search.test.ts`. Auto-indeks PDF/DOCX tidak
    berubah.
  - **FigCraft:** 11 teks pasti salah diperbaiki (Rojabiyah, koordinat GPS,
    hint indeks Tambah Buku, judul alert "Kode verifikasi dibuat", dialog
    pembayaran Pro, teks riwayat kosong, dialog logout, dua label tipografi
    Sistem Desain). Belum diperbaiki (butuh redesign, bukan ganti teks):
    komponen QRIS usang `Saya Sudah Bayar`/`Batalkan / Buat Kode Baru`, mockup
    landing page yang tidak mereproduksi screenshot nyata, radius web
    tailwind vs component.json, dan klaim fitur landing (Hijriyah, notifikasi,
    bookmark, mode malam, progres) yang tidak ada di kode.
  - **Privasi (perlu keputusan):** `.figcraft` dilacak Git dan memuat email/
    nomor ponsel nyata, sedangkan halaman Sistem Desain menulis "fixture
    lokal, bukan data pribadi"; repo disebut publik. Ganti dengan data
    sintetis atau koreksi disklaimernya.
- **Penyelesaian lanjutan 21 Des 2026:**
  - **EAS Update `preview` terkunci kembali dari `main`:** runtime `0.2.2`,
    Android, group `9859c9d1-9280-4693-9d45-bcb34a0afe0c`, update
    `01a29979-2129-7514-b639-de68d4383dcf` (`usePreventScreenCapture` /
    `FLAG_SECURE` aktif kembali di ReaderScreen).
  - **Kode, format & dokumentasi:** bug `WIB WIB` di `LogsTab.tsx` diperbaiki;
    `tsconfig.json` dirapikan Prettier; radius `xl/2xl/3xl` di `component.json`
    diselaraskan ke `tailwind.config.ts` (`8/10/12px`); klaim fitur non-kode di
    `FeaturesSection.tsx` diganti fitur aktual; `README.md` (`206` → `236` tes,
    `pengingat agenda` → `kalender agenda`) dan `PANDUAN-UPLOAD-ADMIN.md`
    (jumlah halaman PDF `3/20/62`, Al-Hikam ditandai opsional) diperbarui.
  - **FigCraft:** data pribadi (42 kemunculan email/nomor HP/nama) disanitasi ke
    fixture sintetis (`Pembaca Contoh`, `Budi Santoso`, `Akun Uji`,
    `@example.com`, `081200000001`/`6281200000001`), 2 komponen QRIS usang
    dihapus (`95` → `93`), `WIB WIB` & klaim landing page diperbarui, frame
    `Pro memeriksa status` diganti `Pro membuat tagihan (loading)`. Tes
    `m1_gen4_figcraft_adversarial.test.ts` diperbarui (9/9 lulus). Wireframe
    di-render ulang via `render_wireframes.py`.
  - **Diagram & Naskah (Pedoman Penulisan Skripsi UNIWA 2023 + Zotero + WordCraft):**
    judul item Zotero `7WPMDFWC` diperbaiki langsung via Zotero MCP (hapus
    `"Rancang"` ganda); `build_thesis_diagrams.py` diperbarui dari teks admin
    lama ke auto-index PDF/DOCX ≤25 MB lalu media `image3/image5` serta
    wireframe admin tersanitasi (`image19/image21/image23`) diganti di
    `Doc1_BAB1_Zotero_LIVE.docx`. Sesuai Pedoman 2023: urutan lembaga sampul &
    judul dalam dibalik (`Prodi → Fakultas → Universitas → 2026`), `NIDN` →
    `NIY`, judul `Tabel 1.1/2.1/3.1` dicetak tebal (`Tabel 1.1` utuh 1
    halaman), `Heading 1/2/3` native (TNR 12 pt hitam bold, `<w:br/>` pada
    `BAB I–III`), `DAFTAR ISI` menjadi field native `TOC \o "1-3"` (1 halaman
    `vii`), `DAFTAR PUSTAKA` dimulai di halaman baru berisi 16 entri APA 7th
    segar dari Zotero live (59 `ZOTERO_ITEM` + 1 `ZOTERO_BIBL` tetap hidup),
    `wordcraft-cli validate` Pass (`62` halaman, `24` gambar).
    Diverifikasi ulang terhadap **Pedoman KTI UNIWA 2025/2026** (SK Rektor
    126/Uniwa/SK-R/VIII/2025, 20 Agu 2025): format halaman, TNR 12 pt/spasi 2,
    urutan lembaga sampul, `NIY`, judul tabel tebal & utuh, `Heading 1–3` +
    `TOC` otomatis, bahasa pasif, rujukan 10 tahun terakhir (2022–2026), serta
    referensi otomatis APA tetap sesuai; catatan administratif baru 2025/2026
    (revisi 3 bulan, 3 bendel proposal, min. 10 bimbingan, jurnal `TFLASH`,
    Bab V *Simpulan, Implikasi dan Rekomendasi*) berlaku pada tahap skripsi.

- **Pembersihan 23 Des 2026:** berkas sisa dibuang (ke Recycle Bin bila tak dilacak Git): preview lama `uml-mermaid/preview` + `preview-drawio`, backup `_backup-pre-pedoman-2026-12-13`, markdown wireframe historis `07-09`, skrip audit lama, `__pycache__`, `_preview_*.png`, `_scan.py`, `wf-landing.png`, `dist/`, `tsconfig.tsbuildinfo`, `.otp-dev-store.json`, dan pratinjau `.agents/diagram-previews`. `_archive/` sengaja dipertahankan karena beberapa backup dirujuk catatan ini. `Master_Memory_Workflow.md` di `project-resources/engineering` diperbarui ke status 23 Des 2026 (0.2.2/versionCode 14, 236 tes, 8 diagram, naskah 63 hlm/25 gambar); bagian bertanggalnya ditandai sebagai riwayat karena dokumen itu tidak lagi menjadi sumber tunggal.
- **Pembersihan 24 Des 2026:** sisa prompt & memori basi dibersihkan: `.agents/` (67 MB, 858 file sisa teamwork 4–9 Nov) ke Recycle Bin; `mobile-app/AGENTS.md` ditulis ulang sesuai repo (npm, navigasi `App.tsx`, tanpa Expo Router/ESLint); `PROMPT_KONVERSI_CAPTION_TOF.md` diarsipkan ke `project-resources/_archive/prompts/`; README + judul prompt memakai brand `Mobile-app-ebook`; `.workbuddy-ai/memory/MEMORY.md` ditulis ulang dari status 23 Des, 10 log >30 hari didistilasi lalu dihapus, kunci Midtrans di log diredaksi; graphify diperbarui.
