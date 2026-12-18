# Mobile-app-ebook

Perpustakaan digital Islami: katalog buku, pembaca PDF/DOCX, keanggotaan Pro,
pembayaran QRIS Midtrans, panel admin, pengingat agenda, dan aplikasi Android.

## Menjalankan

Prasyarat: Node.js 26 (lihat `.nvmrc`), Supabase, dan file `.env` terisi.

```bash
npm install
npm run dev          # aplikasi terpadu di http://localhost:3000
```

Backend saja: `npm run server` (port 5000). Admin web: `/admin`.
Aplikasi Android: `npm run mobile:android`.

Konfigurasi `.env` diisi mengikuti daftar variabel di `.env` (nilai kredensial
tidak pernah disimpan di repo — `.env` sudah masuk `.gitignore`).

## Basis data

`supabase_database/fullsetup.sql` adalah skema acuan. Jalankan di Supabase SQL
Editor untuk database baru. Skrip ini menghapus tabel yang ada, jadi jangan
dijalankan pada database yang sudah berisi data.

Pembaruan kolom bersifat idempotent (`ADD COLUMN IF NOT EXISTS`) sehingga aman
dijalankan ulang pada database lama.

## Perintah

- `npm run dev` — jalankan aplikasi terpadu (Express + Next.js).
- `npm run typecheck` — cek tipe TypeScript.
- `npm run test:unit` — jalankan 206 test unit (`tests/*.ts`).
- `npm run format:check` — periksa kepatuhan format Prettier.
- `npm run check` — format + typecheck + health check konfigurasi.
- `npm run check:full` — `check` ditambah build produksi.
- `npm run health` — periksa Supabase, Midtrans, WhatsApp, dan tabel database.
- `npm run clean:ports` — bersihkan proses yang tertahan di port 3000/5000.
- `npm run test:e2e` — test end-to-end (butuh project Supabase khusus tes).

## Struktur

| Lokasi | Isi |
|---|---|
| `src/app/` | Halaman web (landing page + admin). |
| `src/admin-page/` | Panel admin: buku, pengguna, agenda, log transaksi. |
| `server/` | Backend Express: route, controller, service, middleware. |
| `shared/` | Kode dipakai bersama web, admin, dan mobile. |
| `mobile-app/` | Aplikasi Android (Expo / React Native). |
| `tests/` | Test unit dan e2e. |
| `supabase_database/` | Skema SQL acuan. |

## Arsitektur

Backend memakai lapisan route → controller → service → database. Route hanya
memetakan URL ke middleware, controller translating ke HTTP, dan service
memegang logika bisnis tanpa menyentuh objek Express. Kode yang dipakai
beberapa aplikasi (normalisasi katalog, format tanggal, URL API) diletakkan
di `shared/` agar web, admin, dan mobile memakai sumber yang sama.

Kredensial memakai JWT 12 jam. Setiap token membawa nomor versi sesi
(`auth_version`); logout dan reset password menaikkannya sehingga seluruh
token lama langsung tidak berlaku, bukan hanya yang tersimpan di perangkat.

Isi buku dan halaman naskah berada di bucket Supabase Storage privat dan
disajikan lewat endpoint bertoken. Konten terkunci (`is_locked`) hanya bisa
dibaca akun Pro aktif atau admin.

## Pengujian

`npm run test:unit` menjalankan 206 test tanpa butuh kredensial eksternal.
Test e2e (`npm run test:e2e`) memakai project Supabase terpisah agar tidak
menyentuh data produksi.

## Proposal skripsi

Draf proposal Sempro (status rancangan) dan bahan pendukungnya berada di
`project-resources/documents/thesis/`. Dokumen kerja utama adalah
`Doc1_BAB1_Zotero_LIVE.docx`; sitasi dan daftar pustakanya memakai field Zotero
yang dapat diperbarui melalui Zotero. Wireframe landing page, aplikasi mobile,
dan panel admin dapat diedit di `project-resources/figcraft/Skripsi Project Workflow.figcraft` (satu berkas gabungan).
Diagram teknis UML, ERD, dan deployment berada di
`project-resources/diagrams/Mobile-app-ebook.drawio`. Pipeline lokal dijelaskan
di `project-resources/documents/thesis/README.md`.

## Lisensi

Lisensi ada di `mobile-app/LICENSE`.
