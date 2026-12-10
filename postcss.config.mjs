/**
 * Konfigurasi PostCSS untuk Next.js (Tailwind v4).
 *
 * Disimpan sebagai berkas tersendiri, bukan field `postcss` di package.json,
 * supaya perkakas yang menelusuri konfigurasi (Next, editor, lint) menemukannya
 * di tempat yang lazim.
 */
const config = {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};

export default config;
