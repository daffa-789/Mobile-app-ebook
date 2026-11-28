import { fileURLToPath } from 'node:url';

/**
 * Satu aplikasi Next.js untuk landing (/) + admin (/admin), Express tetap
 * menjadi API terpisah. Rute /api:
 *  - Dev  → proxy ke Express lokal (PORT, default 5000) via scripts/dev.js.
 *  - Prod → rewrite same-origin ke serverless function root `api/index.js`
 *    (folder `api/` root tetap ter-deploy Vercel meski framework-nya Next).
 *
 * Header CSP/X-Content-Type-Options dan penanganan /unduh dipindahkan
 * dari vercel.json lama; APK di public/unduh kini disajikan native.
 */
const isDev = process.env.NODE_ENV !== 'production';
const backendPort = Number(process.env.PORT || 5000);

/* CSP halaman. CATATAN PENTING: `script-src` wajib mengizinkan inline
 * ('unsafe-inline') karena App Router Next.js menyuntikkan flight script
 * inline (self.__next_f) di dalam HTML untuk hydration — tanpa itu halaman
 * klien seperti /admin mati dengan layar error. Berbeda dengan SPA Vite yang
 * tidak punya script inline sama sekali (CSP lama 'script-src self' aman di
 * sana). Nonce per-request tidak bisa dipakai karena halaman kami SSG
 * (prerender build-time, nonce tak tertanam). Tradeoff: proteksi XSS inline
 * melemah — tapi sumber script EKSTERNAL tetap terkunci ke 'self' dan
 * directive lain (object-src none, frame-ancestors none, base-uri, form-action)
 * tetap menegakkan. Mitigasi XSS runtime tetap berlaku di /api (helmet +
 * sanitasi input). */
const CSP =
  "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https://*.supabase.co; connect-src 'self' https://*.supabase.co; worker-src 'self' blob:; manifest-src 'self'";

const nextConfig = {
  async rewrites() {
    const rules = [];
    if (isDev) {
      rules.push({
        source: '/api/:path*',
        destination: `http://localhost:${backendPort}/api/:path*`,
      });
    } else {
      // Produksi: Express serverless (api/index.js) di deployment yang sama.
      rules.push({
        source: '/api/:path*',
        destination: '/api/index.js',
      });
    }
    return rules;
  },

  async redirects() {
    return [
      // Tautan pendek unduhan (dulu di vercel.json). APK kini same-origin.
      {
        source: '/download',
        destination: '/unduh/wahidiyah-v0.1.9-hermes-32bit.apk',
        permanent: false,
      },
      {
        source: '/download/apk',
        destination: '/unduh/wahidiyah-v0.1.9-hermes-32bit.apk',
        permanent: false,
      },
    ];
  },

  async headers() {
    return [
      {
        // Keamanan dasar seluruh halaman (dipindah dari vercel.json).
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: CSP },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        // Paksa unduh APK, jangan navigasi (dipindah dari vercel.json).
        source: '/unduh/:path*',
        headers: [
          { key: 'Content-Type', value: 'application/vnd.android.package-archive' },
          {
            key: 'Content-Disposition',
            value: 'attachment; filename="wahidiyah-v0.1.9-hermes-32bit.apk"',
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Cache-Control', value: 'public, max-age=3600, must-revalidate' },
        ],
      },
      {
        // Kill-switch SW harus selalu diperbarui: bila ter-cache, browser
        // pengunjung lama tidak pernah mendapat instansi pembersih.
        source: '/sw.js',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
    ];
  },
};

export default nextConfig;
