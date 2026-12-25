# AGENTS.md — mobile-app (Expo / React Native)

Instruksi untuk agen/AI yang bekerja di `mobile-app/`. Baca `MEMORY.md` di root repo
(keputusan pemilik yang mengikat) dan `project-resources/engineering/Master_Memory_Workflow.md`
(arsitektur; bagian bertanggal = riwayat).

## Fakta repo

- Expo SDK 58 (`~58.1.2`), React Native `0.88.2`, TypeScript. Satu `package.json` + satu
  `node_modules` di root repo — jangan membuat `package.json` di dalam `mobile-app/`.
- Proyek memakai **npm** (`package-lock.json`), bukan bun/yarn. Node **26.14.0** (`.nvmrc`).
- **Hermes V1 wajib**: `app.json` → `expo-build-properties` dengan `buildArchs`
  `["armeabi-v7a","arm64-v8a"]`, `minSdkVersion: 24`, `useHermesV1: true`, tanpa `jsEngine`.
  JSC / `hermesEnabled=false` / `libjsc.so` DILARANG (force close di perangkat 32-bit).
  Dikunci oleh `tests/jsc_engine_plugin.test.ts`.
- Navigasi BUKAN Expo Router: tidak ada `expo-router` dan tidak ada `src/app/`. Aplikasi
  memakai state tab kustom di `mobile-app/App.tsx` (tab `home` Beranda, `calendar` Kalender,
  `pro` Pro, `profile` Profil) dan layar di `mobile-app/src/screens/` (`HomeScreen`,
  `CalendarScreen`, `ProScreen`, `ProfileScreen`, `ReaderScreen`, `SubscriptionHistoryScreen`,
  `AuthScreen`, `AuthModal`, `VerificationScreen`). Jangan menambah rute `src/app/`.
- Token desain: `mobile-app/src/theme.ts` + `component.json` di root.

## Perintah (jalankan dari root repo)

```bash
npm run mobile:start        # expo start
npx expo install <pkg>      # tambah dependensi Expo (versi sesuai SDK), BUKAN npm install
npm run typecheck           # tsc --noEmit (root + workers)
npm run test:unit           # node --test --test-concurrency=1 tests/*.ts
npm run format:check        # prettier --check .
npx expo-doctor             # cek dependensi/konfigurasi
```

Tidak ada konfigurasi ESLint di repo — jangan memakai perintah `npx expo lint`.
Sebelum menyatakan tugas selesai: `npm run typecheck`, `npm run test:unit`, dan
`npm run format:check` harus hijau.

## Aturan yang tidak boleh dilanggar

- Format buku hanya **PDF/DOCX** (TXT sudah dihapus). Auto-index PDF/DOCX dibatasi 25 MB /
  300 halaman; PDF pindai perlu tempel teks admin.
- Pembaca PDF memakai `react-native-pdf-jsi` 6.2.1 (PDFium) + `react-native-nitro-modules`;
  `source={{ uri, cache: 'session' }}` dari `/api/books/:id/content-url`, `fitPolicy="width"`,
  indeks halaman 0-based di komponen PDF (`initialPage`/`goToPage`/`onPageChange`), sedangkan
  UI dan REST API tetap 1-based.
- Anti-screenshot: `usePreventScreenCapture('wahidiyah-reader')` di `ReaderScreen.tsx`
  (FLAG_SECURE). Jangan dipasang di Auth/OAuth/QRIS/Profil. Branch `buka-flag-screenshot`
  khusus screenshot dan JANGAN di-merge ke `main`.
- Jangan memakai `expo-web-browser`/Custom Tab untuk membuka naskah.
- Modul native baru (atau perubahan plugin di `app.json`) tidak bisa lewat OTA: naikkan
  `version` + `versionCode` di `app.json` dan terbitkan APK. OTA hanya untuk perubahan JS.

## Expo / EAS

- Expo rilis breaking changes tiap SDK. Sebelum menyentuh API Expo/EAS/RN, baca versi
  `expo` di `package.json` lalu buka docs versi itu: `https://docs.expo.dev/versions/v58.0.0/`
  dan `https://docs.expo.dev/llms.txt`.
- EAS CLI: `npx eas-cli@latest <command>`. Publish OTA preview:
  `EXPO_PUBLIC_API_URL=https://mobile-app-ebook.vercel.app/api npx eas-cli@latest update --environment preview --branch preview --platform android --non-interactive`
  (gunakan output temp / hapus `dist/` setelah ekspor; `expo export --clear` mengosongkan `dist/`).
- `ios/` dan `android/` dihasilkan oleh `expo prebuild` (Continuous Native Generation).
  Jangan diedit manual; setelah build emulator lokal, hapus `android/` agar EAS tidak
  mendeteksi bare workflow dan menolak EAS Update.
- Expo Go tidak bisa dipakai untuk modul native proyek ini; butuh development build / APK.
