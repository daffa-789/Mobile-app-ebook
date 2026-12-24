import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { searchPages } from '../shared/textSearch.ts';
import { getProDurationSummary } from '../mobile-app/src/lib/proMembership.ts';

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

test('Audit 24 Des 2026 — perbaikan temuan ponytail-audit', async (t) => {
  await t.test('OTP: hitungan percobaan naik atomik dan melewati batas → 429', () => {
    const store = read('server/otpStore.ts');
    assert.match(store, /\.or\('attempts\.is\.null,attempts\.eq\.0'\)/);
    assert.match(store, /update\.eq\('attempts', current\)/);
    const otp = read('server/lib/otp.ts');
    assert.match(otp, /const attempts = await incrementOtpAttempts\(row\.id\);/);
    assert.match(otp, /attempts > OTP_MAX_ATTEMPTS/);
  });

  await t.test('Aktivasi Pro idempoten per ref_code dan menyimpan langganan lebih dulu', () => {
    const src = read('server/lib/membership.ts');
    const fn = src.slice(src.indexOf('export async function activatePaidMembership'));
    assert.match(fn, /\.eq\('ref_code', refCode\)/);
    assert.ok(
      fn.indexOf('const subscriptionInsert') < fn.indexOf('const userUpdate'),
      'subscriptions harus disimpan sebelum users diperbarui',
    );
    assert.match(fn, /Math\.max\(currentExpiryMs \|\| 0, Date\.now\(\)\)/);
  });

  await t.test('BookContext tidak mewarisi riwayat langganan akun sebelumnya', () => {
    const src = read('mobile-app/src/context/BookContext.tsx');
    assert.ok(!src.includes('if (rawSubs.length > 0)'));
    assert.match(src, /let nextSubs = sessionToken \? subscriptions : \[\];/);
    assert.match(
      src,
      /if \(!sessionToken \|\| isRecord\(subsRes\)\) setSubscriptions\(nextSubs\);/,
    );
  });

  await t.test('Pencarian global tidak membangun indeks di jalur baca dan berjalan paralel', () => {
    const src = read('server/services/indexing_service.ts');
    assert.match(src, /allowBuild = false/);
    const searchBlock = src.slice(src.indexOf('export async function searchAllBooks'));
    assert.match(searchBlock, /Promise\.all\(/);
    assert.match(searchBlock, /ensureBookPages\(book\)/);
  });

  await t.test('Stats menghitung Pro aktif dengan tanggal kedaluwarsa', () => {
    const src = read('server/routes/health_routes.ts');
    assert.match(src, /\.is\('subscription_expires_at', null\)/);
    assert.match(src, /\.gt\('subscription_expires_at', nowIso\)/);
    assert.ok(!src.includes('databaseDetail'));
  });

  await t.test('Update admin membalas 404 bila ID tidak ada', () => {
    const books = read('server/services/books_service.ts');
    assert.match(books, /updatedRows\?\.length/);
    const users = read('server/services/users_service.ts');
    assert.ok((users.match(/Pengguna tidak ditemukan/g) || []).length >= 2);
  });

  await t.test('HTML DOCX di-cache dan includePageText default 0', () => {
    assert.match(read('server/services/books_service.ts'), /docxHtmlCache/);
    assert.match(
      read('server/routes/books_routes.ts'),
      /queryString\(req\.query\?\.includePageText, '0'\)/,
    );
  });

  await t.test('Push dikirim per kelompok paralel dan pengingat diklaim lebih dulu', () => {
    const reminder = read('server/lib/eventReminder.ts');
    assert.match(reminder, /const BATCH_SIZE = 8;/);
    assert.match(reminder, /\.is\('reminder_sent_at', null\)/);
  });

  await t.test('Log admin memakai batas aman; DOCX palsu ditolak; jam agenda divalidasi', () => {
    assert.match(read('server/routes/admin_routes.ts'), /toBoundedInt\(req\.query\.limit/);
    assert.match(read('server/lib/sniff.ts'), /\[Content_Types\]\.xml/);
    assert.match(read('server/lib/textExtract.ts'), /word\/document\.xml/);
    assert.match(read('server/services/events_service.ts'), /\(\[01\]\\d\|2\[0-3\]\)/);
    assert.ok(!read('server/lib/http.ts').includes('export const forbidden'));
  });

  await t.test('searchPages menghitung semua kecocokan meski lebih dari 50 per halaman', () => {
    const res = searchPages([{ pageNumber: 1, text: 'yang '.repeat(120) }], 'yang');
    assert.equal(res.totalMatches, 120);
    assert.equal(res.matches[0]?.matchCount, 120);
  });

  await t.test('OTP: batas kirim ulang 5 menit berlaku untuk email & WhatsApp', () => {
    const otp = read('server/lib/otp.ts');
    assert.match(otp, /export const OTP_SEND_COOLDOWN_MS = 5 \* 60 \* 1000;/);
    assert.ok(!otp.includes('OTP_RESEND_COOLDOWN_MS'));
    const register = read('server/services/auth/registration_service.ts');
    assert.match(register, /findLatestOtp\(normalizedEmail, 'register'\)/);
    assert.match(register, /status: 429/);
    const reset = read('server/services/auth/password_reset_service.ts');
    assert.match(reset, /findLatestOtp\(normalizedPhone, 'reset'\)/);
    assert.match(reset, /findLatestOtp\(email, 'reset'\)/);
    assert.ok((reset.match(/resendCooldownRemaining\(/g) || []).length >= 2);
  });

  await t.test('Pro manual tanpa tanggal tampil "Aktif permanen" setelah lewat 30 hari', () => {
    const now = Date.parse('2026-12-24T04:00:00.000Z');
    const summary = getProDurationSummary({
      isPro: true,
      user: {
        created_at: new Date(now - 40 * 86400000).toISOString(),
        subscription_expires_at: null,
      },
      now,
    });
    assert.equal(summary.badgeLabel, 'Aktif permanen');
    assert.equal(summary.isLifetime, true);
    assert.equal(summary.remainingDays, null);
  });
});
