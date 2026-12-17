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

- **Node = 26.** `.nvmrc` berisi `26.14.0` (sama dengan laptop pemilik); field
  `engines.node` di `package.json` sengaja **dihapus** agar Vercel tidak memberi
  peringatan override. Setting Node di dashboard Vercel juga 26.x. Jangan turunkan ke 24.
- **Sisa hari Pro = selisih tanggal kalender**, bukan `ceil` selisih milidetik
  (`mobile-app/src/lib/proMembership.ts`, commit `803187c`, terbit via EAS Update
  channel `preview` runtime `0.2.2`). Masa aktif paket bulanan tepat 30 hari.
- **FigCraft satu berkas**: `project-resources/figcraft/Skripsi Project Workflow.figcraft`
  (33 halaman hasil gabungan + halaman `Ref · Screenshot Asli` berisi 9 screenshot
  asli sebagai acuan layar yang belum ada frame editable-nya: dialog Bantuan/Tentang/
  Pembaruan-dev, profil tamu, beranda login, sheet masuk, login admin, dashboard admin
  mobile; screenshot QRIS tidak disematkan karena memuat data transaksi).
  Penggabungan `Design APP.figcraft` selesai dan
  terverifikasi per node 17 Des 2026 (22 halaman identik, 0 node hilang/berbeda);
  salinan pra-penggabungan kedua berkas ada di
  `project-resources/_archive/cleanup-2026-12-16/` — folder `figcraft/` hanya
  berisi satu berkas `.figcraft` aktif. Semua penunjuk (skrip render, tes
  adversarial, README) diarahkan ke berkas gabungan ini.
- **Screenshot referensi** ada di `project-resources/design-reference/` (ter-ignore Git,
  lokal saja). Folder itu berisi data asli (email/transaksi) — jangan dipublikasikan.
- **Emulator standalone** (tanpa Android Studio) terpasang di
  `%TEMP%\opencode\android-sdk` (AVD `wah`, Android 35 x86_64). Build lokal untuk
  emulator membutuhkan arsitektur x86_64 tambahan:
  `gradlew assembleDebug -PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86_64`
  karena `app.json` menyetel `buildArchs` ARM-only untuk rilis HP. Folder `android/`
  hasil prebuild **dihapus setelah build** (keberadaannya membuat EAS mendeteksi bare
  workflow dan menolak publish EAS Update) — generate ulang dengan `expo prebuild`
  bila perlu build emulator lagi.
- **Reader anti-screenshot**: `ReaderScreen` memakai `usePreventScreenCapture`
  (FLAG_SECURE) yang disengaja sebagai proteksi isi buku; layar Pembaca dan panel
  Pencarian di dalamnya tidak bisa discreenshot native/emulator. Pakai aset web yang
  sudah ada.
