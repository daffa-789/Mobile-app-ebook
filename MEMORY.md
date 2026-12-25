# Memory Proyek — Keputusan Pemilik & Status Aktif

Catatan ringkas ini menjadi acuan untuk AI/harness lain yang mengerjakan repositori ini.
Baca sebelum menyentuh akun uji, pembayaran, versi Node, OTA, atau naskah. Semua butir di
bawah adalah keputusan sadar pemilik proyek — jangan diubah diam-diam tanpa konfirmasi.

## Keputusan pemilik yang mengikat

- **Akun uji `tesscreenshitadb@gmail.com` sengaja Pro (s.d. 16 Januari 2027):** status
  dicapai lewat pembayaran QRIS Midtrans Sandbox + webhook settlement (bukan edit kolom).
  Password tidak disimpan di repo (repo publik). Jangan turunkan atau hapus akun ini tanpa
  izin pemilik.
- **Midtrans Sandbox disengaja:** semua pembayaran memakai Midtrans Sandbox
  (`simulator.sandbox.midtrans.com/v2/qris`) karena KYC merchant production belum siap dan
  konteks masih skripsi. Webhook:
  `https://mobile-app-ebook.vercel.app/api/payments/midtrans/notification` (`POST`).
  Jaring pengaman rekonsiliasi: `POST /api/payments/qris/reconcile` (harus dalam jendela
  masa berlaku QR 15 menit). Jangan ganti ke server key production sebelum diminta pemilik.
- **Node `26.14.0`:** dikunci di `.nvmrc` dan dashboard Vercel (26.x). Field
  `engines.node` di `package.json` sengaja dihapus agar Vercel tidak memunculkan peringatan
  override. Jangan turunkan ke Node 24.
- **Brand resmi = `Mobile-app-ebook`:** jangan memakai nama lama `Wahidiyah Book` atau
  `E-Book Wahidiyah` di UI, desain, atau dokumentasi aktif.
- **Sisa hari Pro = selisih tanggal kalender**, bukan `ceil` selisih milidetik
  (`mobile-app/src/lib/proMembership.ts`, masa aktif paket bulanan tepat 30 hari; Pro
  manual tanpa expiry tampil `"Aktif permanen"`).
- **Format buku hanya PDF/DOCX (TXT dihapus):** auto-index PDF/DOCX dibatasi `25 MB` /
  `300` halaman (`server/lib/textExtract.ts`, `assertExtractSize`); PDF pindai tetap
  memakai tempel teks opsional di panel admin.
- **Anti-screenshot Reader:** `ReaderScreen.tsx` di `main` mengaktifkan
  `usePreventScreenCapture('wahidiyah-reader')` (`FLAG_SECURE`), dikunci oleh
  `tests/reader_screen_capture_guard.test.ts`. Branch `buka-flag-screenshot` khusus untuk
  pengambilan screenshot dokumentasi — **jangan di-merge ke `main`**.
- **Diagram & Use Case:** tiga aktor saja (`Pengguna`, `Pengguna Pro`, `Admin/Pengelola`);
  Google Identity dan Midtrans Core API tidak digambar sebagai aktor. Activity diagram
  dipecah dua (pencarian teks dan pengindeksan buku PDF/DOCX).
- **Emulator standalone:** Android SDK berada di `%TEMP%\opencode\android-sdk` (AVD `wah`).
  Build lokal emulator butuh `-PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86_64`.
  Folder `android/` hasil prebuild wajib dihapus setelah build agar EAS tetap mengenali
  managed workflow dan mengizinkan EAS Update.
- **Jangan rotasi `JWT_SECRET`** dan jangan pindahkan `supabase_database/full_setup.sql`
  ke `supabase/migrations/` (berisi `DROP TABLE ... CASCADE`).
- **Arsitektur web tetap satu proyek Vercel:** `/` (landing), `/admin` (panel pengelola),
  `/auth/success`, dan `/api/*` → Express serverless (`api/index.ts`).

## Status aktif (25 Desember 2026)

- **Kode & pengujian:** HEAD `3156e5c` (branch `main`), `npm run format:check`,
  `npm run typecheck`, `npm run test:unit` (**249/249 lolos**), dan `npm run health`
  (**7/7 lolos**).
- **Mobile & OTA:** `id.wahidiyah.book`, `0.2.2` / `versionCode 14` (`app.json`),
  SDK 58 / RN 0.88.2, **Hermes V1 wajib**, `runtimeVersion` `0.2.2`.
  - APK terakhir: `public/unduh/wahidiyah-v0.2.2-hermes-32bit.apk` (build `0c5b500a`,
    13 Des 2026, commit `39e1a936`).
  - OTA `preview` Android terakhir dari `main` (`3156e5c`, 25 Des 2026): group
    `80e68943-7ef5-4077-bab1-b03ea249af35`, update `01a2adeb-8c15-71ba-823d-b304582e2ae9`
    (`FLAG_SECURE` aktif + perbaikan audit 24 Des).
- **FigCraft:** satu berkas aktif `project-resources/figcraft/Skripsi Project Workflow.figcraft`
  (**6 halaman**: `00 · Sistem Desain`, `Mobile - Komponen` `93` komponen, `Mobile - Aplikasi`
  `41` frame dalam 5 kategori, `Web - Landing Page` `2` frame, `Web - Admin Dashboard` `8`
  frame, `Ref · Screenshot Asli` `4` screenshot). Data pengguna memakai fixture sintetis
  (`AU/PC/BS`, `Rp 25.000`, `Choose File`). Tes adversarial: **9/9 lolos**.
- **Diagram Draw.io:** `project-resources/diagrams/Mobile-app-ebook.drawio` (**8 halaman**,
  selaras dengan `mermaid` dan nomor gambar LIVE: Use Case `3.3`, ERD `3.4`, Activity
  Pencarian `3.5`, Activity Pengindeksan `3.6`, Sequence Pencarian `3.7`).
- **Naskah proposal:** `project-resources/documents/thesis/Doc1_BAB1_Zotero_LIVE.docx/.pdf`
  (**63 halaman**, `25` gambar, `59` `ZOTERO_ITEM` + `1` `ZOTERO_BIBL` APA 7th, judul item
  Zotero `7WPMDFWC` sudah diperbaiki). Acuan aktif: **Pedoman KTI UNIWA TA 2025/2026**
  (SK Rektor `126/Uniwa/SK-R/VIII/2025`): A4, margin T4/B3/L4/R3 cm, `header 2.5 cm`,
  TNR 12 pt spasi 2, `cantSplit` di 3 tabel, `DAFTAR ISI` 67/67 dan `DAFTAR GAMBAR/TABEL`
  26/26 cocok, `wordcraft-cli validate` PASS.
- **Referensi lokal (tidak dilacak Git):** `project-resources/design-reference/` (memuat
  screenshot asli — jangan dipublikasikan), `project-resources/books/`, `project-resources/_archive/`
  (cadangan pra-sunting), dan `project-resources/engineering/Master_Memory_Workflow.md`
  (dokumentasi arsitektur panjang; bagian bertanggal = riwayat).
