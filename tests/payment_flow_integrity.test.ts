import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/*
 * Regresi 10 Desember 2026 — alur pembayaran & sesi harus benar-BENAR jalan:
 *
 * 1. Klaim settle hanya menerima baris 'pending'. Aplikasi bisa menutup order
 *    lebih dulu (pengguna menekan X, atau QR kedaluwarsa secara lokal) sementara
 *    QR-nya masih bisa dibayar di Midtrans. Saat webhook tiba, baris itu sudah
 *    'rejected' -> klaim gagal, uang hilang, Pro tak pernah aktif.
 * 2. Masa Pro ditulis ulang dari nol setiap pembayaran, sehingga hari yang
 *    sudah dibayar hilang ketika pengguna membayar lagi.
 * 3. Sesi pulih dari storage tapi order pending tak pernah ditagih ulang,
 *    jadi langganan tak aktif sampai pengguna memesan lagi.
 * 4. Galat database dibaca sebagai "akun tidak ada" -> 401 -> klien menghapus
 *    token -> satu kedip Supabase logout SELURUH pengguna.
 * 5. Kode OTP dibaca lalu dihapus belakangan, sehingga satu kode bisa dipakai
 *    dua kali (dua password berbeda terpasang).
 */

const ROOT_DIR = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

test('Alur pembayaran: uang yang masuk tidak boleh hilang', async (t) => {
  await t.test('klaim settle menerima baris pending maupun rejected', () => {
    const src = read('server/services/payment/settlement_service.ts');
    assert.match(
      src,
      /\.in\('status',\s*\[TRANSACTION_PENDING_STATUS,\s*'rejected'\]\)/,
      'klaim settle harus attacking baris rejected juga, bukan hanya pending',
    );
    /* Hanya fungsi settleTransaction yang berubah. rejectTransaction WAJIB
     * tetap memakai .eq('pending') supaya tidak menimpa baris yang sudah
     * sukses. Karena itu yang diperiksa adalah blok klaim settle. */
    const settleBody = src.slice(src.indexOf('export async function settleTransaction'));
    const rejectStart = settleBody.indexOf('export async function rejectTransaction');
    const settleOnly = rejectStart > 0 ? settleBody.slice(0, rejectStart) : settleBody;
    assert.ok(
      !/\.eq\('status',\s*TRANSACTION_PENDING_STATUS\)/.test(settleOnly),
      'klaim settle tak boleh lagi dibatasi hanya pada pending',
    );
  });

  await t.test('masa Pro dihitung dari masa aktif yang sudah ada', () => {
    const src = read('server/lib/membership.ts');
    assert.match(
      src,
      /Math\.max\(currentExpiryMs\s*\|\|\s*0,\s*Date\.now\(\)\)/,
      'basis perpanjangan = max(masa_aktif_sekarang, sekarang)',
    );
    assert.match(
      src,
      /subscription_expires_at/,
      'masa aktif pengguna harus dibaca sebelum ditulis',
    );
  });
});

test('Sesi & langganan pulih dengan benar', async (t) => {
  await t.test('sesi dipulihkan akan menagih ulang order pending', () => {
    const src = read('mobile-app/src/context/AuthContext.tsx');
    assert.match(
      src,
      /reconcilePayment\(\)/,
      'reconcilePayment harus dipanggil saat sesi dipulihkan',
    );
    assert.match(
      src,
      /from '\.\.\/api\/payments\.ts'/,
      'reconcilePayment harus diimpor dari api/payments',
    );
  });

  await t.test('polling QRIS berhenti hanya saat server beri status final', () => {
    const src = read('mobile-app/src/screens/ProScreen.tsx');
    assert.ok(
      !/secondsLeft === 0 && activeOrder/.test(src),
      'polling tak boleh dimatikan hanya karena hitung mundur habis',
    );
    assert.match(src, /'expire'/, 'polling berhenti saat server melaporkan status final');
  });

  await t.test('galat database membalas 503, bukan 401', () => {
    const src = read('server/auth.ts');
    assert.match(src, /status\(503\)/, 'galat DB harus dibalas 503');
    assert.match(src, /if \(error\) throw error;/, 'galat query tak boleh disamarkan jadi null');
  });
});

test('Kode OTP hanya bisa dipakai sekali', async (t) => {
  await t.test('kode yang cocok diklaim secara atomik', () => {
    const otp = read('server/lib/otp.ts');
    assert.match(
      otp,
      /consumeOtpById\(row\.id, row\.code_hash\)/,
      'baris OTP harus diklaim atomik',
    );

    const store = read('server/otpStore.ts');
    assert.match(
      store,
      /\.delete\(\)[\s\S]{0,160}?\.eq\('code_hash',\s*codeHash\)/,
      'penghapusan harus bersyarat pada code_hash agar atomik',
    );
  });
});
