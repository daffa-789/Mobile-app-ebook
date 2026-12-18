# Referensi FigCraft — Mobile-app-ebook

Folder ini berisi **satu berkas sumber desain**: `Skripsi Project Workflow.figcraft`.
Skrip generator lama (`figkit.py`, `build_*.py`) sudah dipindahkan ke
`../_archive/cleanup-2026-12-16/figcraft-generators/` dan **tidak boleh dijalankan
ulang** karena menghasilkan desain lama (sampul vektor, overflow OTP, halaman
workflow usang).

## Isi berkas (6 halaman, 18 Des 2026)

| Halaman | Isi |
|---|---|
| `00 · Sistem Desain` | 2 frame: `Palet warna · kode aktual` (1440×1980) dan `Tipografi, radius & jarak` (1120×1080) — cocok dengan `component.json` + `mobile-app/src/theme.ts` |
| `Mobile - Komponen` | 95 komponen (ikon, input, tombol, nav, chip, kartu, menu) — diuji 0 overlap |
| `Mobile - Aplikasi` | 42 frame (390×844) dalam **5 baris kategori** berlabel: Beranda & Kalender (6), Langganan Pro (9), Profil & Dialog (8), Autentikasi (13), Reader (6) |
| `Web - Landing Page` | 2 frame: `Landing Page Desktop (1440×3353)` dan `Landing Page Mobile (390×4164)`; bagian preview memuat **4 mockup editable** (Beranda, Pembaca PDF, Kalender Agenda, Profil Pengguna) sesuai tab `PreviewSection.tsx`, dibangun dari teks/shape (bukan screenshot ditempel) |
| `Web - Admin Dashboard` | 8 frame dalam **5 baris kategori vertikal** berlabel: Akses & Login (1), Ringkasan (2), Manajemen Buku (2), Pengguna & Agenda (2), Log & Transaksi (1). Login admin hanya desktop; `Admin Dashboard Mobile` tetap dipakai sebagai ringkasan. |
| `Ref · Screenshot Asli` | 4 screenshot acuan yang masih sesuai brand: Sheet masuk, Login admin desktop/mobile, Dashboard admin mobile |

## Ketentuan yang dijaga

- **Frame `Mobile - Aplikasi`** disusun per kategori: label `Kategori · <Nama>`
  berada 44px di atas barisnya, frame berjarak 430px (390 + 40), tinggi baris
  960px. Jangan dikembalikan menjadi satu baris horizontal panjang.
- **Sampul buku asli** di `Beranda`, `Beranda sudah login`, `Beranda + Pembaruan
  tersedia (OTA)`, `Toast double-back`, dan tabel `Admin Manajemen Buku` memakai
  `../books/ready-to-upload/*/sampul.jpg` (sumber `scripts/seed-buku-siap-upload.ts`).
  Jangan diganti mockup vektor.
- **Frame auth** (`Login`, `Login error validasi`, `Daftar akun`, `Lupa kata
  sandi`, `Lupa kata sandi (terisi 082377464017)`, `Verifikasi Akun (…)`,
  `Atur Ulang Kata Sandi (…)`) memakai geometri dari `AuthModal.tsx` /
  `AuthScreen.tsx` / `VerificationScreen.tsx` / `ForgotPasswordView.tsx`:
  sheet 92% tinggi (mulai y=67.5) radius 32, kartu masuk mulai y=253, kartu
  daftar y=142, kartu OTP daftar y=150, kartu reset y=120. Kotak error OTP
  setinggi dua baris teks (58px) dan mendorong isi di bawahnya.
- **Frame Reader teks & Reader offline** memakai bilah pembaca baru: tombol
  Kembali, pil `Hal 1/12`, dan tombol Cari (tanpa judul/penulis, tombol unduh,
  atau A-/A+); tinggi header 56px dan isi bergeser -8px mengikuti bilah.
- **Brand** di seluruh frame adalah `Mobile-app-ebook`; versi aplikasi
  `v0.2.2 (Alpha)`.
- **Sampul & layar preview adalah elemen editable** (teks + shape + vektor),
  bukan gambar yang ditempel. Satu-satunya raster di frame desain adalah ikon
  logo Google (`google-icon.png`, aset nyata yang memang dipakai kode); empat
  screenshot mentah tersimpan terpisah di halaman `Ref · Screenshot Asli`
  sebagai bukti acuan, bukan bagian dari frame desain.
- Halaman workflow lama (`00 · Cover & Arsitektur` s.d. `09 · Admin Mobile`)
  sudah dihapus — dokumen desain v1.0 (23 Sep 2026) itu memakai stack dan fitur
  yang tidak ada lagi di proyek (Vite, MySQL, iklan, transfer bank/e-wallet).

## Ekspor ulang wireframe naskah

```powershell
python ..\diagrams\render_wireframes.py
```

Menghasilkan 16 PNG di `../documents/thesis/wireframes/` (15 frame langsung +
`wf-mobile.png` komposisi Beranda → Kalender Agenda → Reader PDF halaman 3/20).
Berkas naskah `Doc1_BAB1_Zotero_LIVE.docx/.pdf` perlu dibangun ulang lewat
pipeline naskah agar memakai gambar baru.

Backup sebelum perapian 18 Des 2026:
`../_archive/cleanup-2026-12-16/Skripsi Project Workflow (sebelum rapikan 18-12-2026).figcraft`.
