import './env.ts';

import express from 'express';
import type { Application, NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';

import {
  SERVE_STATIC,
  STATIC_DIR,
  STATIC_INDEX_FILE,
  CSP_REPORT_ONLY,
  LISTEN_PORT,
  MIDTRANS_CLIENT_KEY,
  MIDTRANS_IS_PRODUCTION,
  MIDTRANS_SERVER_KEY,
} from './config.ts';
import { clientKeyNotice, environmentMismatch, mismatchRemediation } from './lib/midtransKeys.ts';
import { errorHandler } from './middleware/errors.ts';
import { createApiApp } from './app.ts';
import { NON_SPA_EXTENSIONS } from './lib/constants.ts';
import { initOtpStore } from './otpStore.ts';
import { canExposeDevOtp } from './lib/otp.ts';
import { isMailerConfigured } from './mailer.ts';
import { getWhatsAppProviderInfo, isWhatsAppConfigured } from './whatsapp.ts';
import { startReminderScheduler } from './lib/eventReminder.ts';
import { startMembershipSweeper } from './lib/membership.ts';
import { logger, banner } from './logger.ts';
import { testConnection } from './db.ts';

const handleFatal = (label: string, error: unknown) => {
  logger.error('FATAL', `${label} — proses dihentikan`, {
    pesan: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
};

process.on('unhandledRejection', (reason) => handleFatal('Unhandled rejection', reason));
process.on('uncaughtException', (error) => handleFatal('Uncaught exception', error));

const app = createApiApp();

function mountStatic(app: Application): void {
  if (!SERVE_STATIC) {
    logger.info(
      'STATIC',
      'Penyajian app shell dimatikan (SERVE_STATIC=false) — server hanya melayani API.',
    );
    return;
  }

  if (!fs.existsSync(STATIC_INDEX_FILE)) {
    logger.info('STATIC', 'Mode API-only — UI dilayani Next.js di http://localhost:3000.');
    return;
  }

  app.use(
    express.static(STATIC_DIR, {
      setHeaders(res: Response, filePath: string) {
        if (filePath.endsWith(`${path.sep}index.html`)) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );

  /* Express 5 memakai path-to-regexp v8: wildcard wajib bernama.
   * '/{*splat}' setara dengan '*' di Express 4 untuk fallback SPA. */
  app.get('/{*splat}', (req: Request, res: Response, next: NextFunction) => {
    const requestPath = String(req.path || '');
    if (requestPath.startsWith('/api')) return next();
    if (NON_SPA_EXTENSIONS.has(path.extname(requestPath).toLowerCase())) return next();
    return res.sendFile(STATIC_INDEX_FILE, (error) => {
      if (error) next(error);
    });
  });
}

mountStatic(app);

app.use(errorHandler);

export { app };

if (process.env.NODE_ENV !== 'test') {
  const listenPort = LISTEN_PORT;

  const onReady = async () => {
    banner('Server Backend Wahidiyah siap', [
      `URL            : http://localhost:${listenPort}`,
      'Database       : Supabase Cloud (Skripsi_Project)',
      `Node           : ${process.version} · ${process.platform}`,
      'Mode           : mandiri (penyimpanan cloud)',
    ]);
    logger.info('BOOT', 'Menginisialisasi koneksi database…');
    await testConnection();

    try {
      const storeMode = await initOtpStore();
      logger.info('BOOT', 'Penyimpanan kode OTP siap', {
        backend:
          storeMode === 'table'
            ? 'tabel email_verifications'
            : 'berkas sementara (.otp-dev-store.json)',
      });
    } catch (storeError) {
      logger.error('BOOT', 'Penyimpanan kode OTP gagal disiapkan — alur OTP tidak akan berfungsi', {
        pesan: storeError instanceof Error ? storeError.message : String(storeError),
      });
    }

    const mailerOn = isMailerConfigured();
    const devOtpOn = canExposeDevOtp(process.env);

    /* VULN-09 — CORS_ORIGINS wajib eksplisit di produksi. Tanpa itu daftar
     * bawaan (localhost) yang dipakai, dan pengguna sungguhan diblokir
     * peramban tanpa pesan galat yang jelas di sisi server.
     */
    if (process.env.NODE_ENV === 'production' && !process.env.CORS_ORIGINS) {
      logger.warn(
        'BOOT',
        'CORS_ORIGINS belum diset di produksi — memakai daftar bawaan localhost',
        {
          akibat: 'peramban pengguna sungguhan akan memblokir permintaan lintas origin',
          perbaikan: 'set CORS_ORIGINS di .env, misalnya https://buku-wahidiyah.example.com',
        },
      );
    }

    /* Kunci Midtrans membawa lingkungannya sendiri di prefix (SB-Mid- =
     * sandbox, Mid- = produksi). Flag dan pasangan kunci harus sepasang, dan
     * itu diketahui di sini — bukan dari 401 yang muncul setelah pengguna
     * menekan Bayar.
     */
    const midtransMismatch = environmentMismatch({
      isProduction: MIDTRANS_IS_PRODUCTION,
      serverKey: MIDTRANS_SERVER_KEY,
    });
    if (midtransMismatch) {
      logger.warn('BOOT', `Konfigurasi Midtrans tidak konsisten: ${midtransMismatch}`, {
        akibat: 'semua permintaan pembayaran ditolak Midtrans dengan 401 tanpa keterangan',
        perbaikan: mismatchRemediation(MIDTRANS_IS_PRODUCTION),
      });
    } else {
      const clientKeyNote = clientKeyNotice({
        serverKey: MIDTRANS_SERVER_KEY,
        clientKey: MIDTRANS_CLIENT_KEY,
      });
      if (clientKeyNote) {
        logger.warn('BOOT', `Kunci Midtrans tidak seragam: ${clientKeyNote}`, {
          akibat: 'QRIS tetap berjalan; hanya alur Snap yang kelak memakai client key',
        });
      }
    }

    if (CSP_REPORT_ONLY) {
      logger.info(
        'BOOT',
        'CSP berjalan mode report-only — pelanggaran hanya tercatat di konsol peramban',
        {
          menegakkan: 'hapus CSP_ENFORCE=0, atau set CSP_ENFORCE=1',
        },
      );
    } else {
      logger.ok(
        'BOOT',
        'CSP DITEGAKKAN pada respons /api/* (halaman statis lewat next.config.ts)',
        {
          jalurMundur: 'set CSP_ENFORCE=0 di Vercel bila ada halaman yang melanggar',
        },
      );
    }

    if (mailerOn) {
      logger.ok('BOOT', 'Pengiriman email AKTIF — kode OTP dikirim lewat Gmail API');
    } else if (devOtpOn) {
      logger.warn(
        'BOOT',
        'Email BELUM dikonfigurasi — kode OTP ditampilkan di layar verifikasi untuk permintaan dari localhost (devOtp)',
        {
          cara_mengaktifkan:
            'jalankan `node scripts/get-gmail-token.js`, isi GMAIL_REFRESH_TOKEN + GMAIL_SENDER di .env, lalu restart',
        },
      );
    } else {
      logger.error(
        'BOOT',
        'JALAN BUNTU OTP: email belum dikonfigurasi DAN kode tidak boleh ditampilkan',
        {
          sebab:
            'GMAIL_REFRESH_TOKEN/GMAIL_SENDER kosong, sementara EXPOSE_DEV_OTP tidak diset "1" (atau NODE_ENV=production)',
          akibat:
            'tidak ada email terkirim dan tidak ada kode di layar — pendaftaran tidak mungkin diselesaikan',
          perbaikan_1:
            'set EXPOSE_DEV_OTP=1 di .env pada lingkungan non-produksi agar kode tampil di layar verifikasi dari localhost',
          perbaikan_2: 'atau isi kredensial Gmail di .env supaya email benar-benar terkirim',
        },
      );
    }

    const waConfigured = isWhatsAppConfigured();
    const waInfo = getWhatsAppProviderInfo();
    if (waConfigured) {
      logger.ok('BOOT', `WhatsApp Gateway AKTIF — provider: ${waInfo.activeProvider}`);
    } else {
      logger.info(
        'BOOT',
        `WhatsApp Gateway mode demo (cetak OTP di terminal) — provider: ${waInfo.activeProvider}`,
      );
    }

    startReminderScheduler();
    startMembershipSweeper();
  };

  app.listen(listenPort, onReady);
}
