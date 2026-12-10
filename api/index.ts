/**
 * @file api/index.ts
 * @description Titik masuk serverless Vercel — seluruh /api mengalir ke sini
 * lewat rewrite di `next.config.ts`. Urutan middleware tidak ditulis ulang di
 * berkas ini; ia memakai `createApiApp()` yang sama dengan server lokal supaya
 * perilaku produksi dan pengembangan tidak bisa berbeda.
 *
 * PENTING — kenapa impor menunjuk `dist-api/`:
 * Vercel menjalankan folder `api/` TANPA bundling. Setiap berkas .ts
 * ditranspile menjadi .js, tetapi specifier import TIDAK ditulis ulang, jadi
 * `../server/app.ts` akan tetap menunjuk berkas .ts yang tidak ada di bundel
 * (yang ada `server/app.js`) -> ERR_MODULE_NOT_FOUND -> seluruh /api balas
 * 500. Karena itu API dikompilasi lebih dulu ke `dist-api/` lewat
 * `npm run build:api` (tsc + rewriteRelativeImportExtensions, yang menulis
 * ulang `.ts` menjadi `.js`). Jalur lokal tetap memakai sumber .ts.
 */

import { errorHandler } from '../dist-api/server/middleware/errors.js';
import { createApiApp } from '../dist-api/server/app.js';
import { initOtpStore } from '../dist-api/server/otpStore.js';

// Panaskan penyimpanan OTP di lingkungan serverless (fungsi bisa dingin kapan saja).
initOtpStore().catch(() => {});

const app = createApiApp();

app.use(errorHandler);

export default app;
