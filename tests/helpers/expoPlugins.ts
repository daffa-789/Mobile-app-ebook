/**
 * Pembacaan `expo.plugins` dari `app.json` untuk keperluan tes.
 *
 * Berkas konfigurasi dibaca lewat `JSON.parse`, sehingga tipenya `any` dan
 * setiap callback `.map()`/`.find()` menjadi implicit any di bawah `strict`.
 * Alih-alih menyebar anotasi di puluhan tempat, bentuk minimalnya dideklarasikan
 * sekali di sini.
 */

/** Opsi plugin Expo yang dipakai tes (sisanya dibiarkan longgar). */
export type ExpoPluginOptions = {
  android?: {
    buildArchs?: string[];
    minSdkVersion?: number;
    targetSdkVersion?: number;
    useHermesV1?: boolean;
    permissions?: string[];
    adaptiveIcon?: Record<string, unknown>;
    [key: string]: unknown;
  };
  backgroundColor?: string;
  image?: unknown;
  [key: string]: unknown;
};

/** Entri `expo.plugins`: nama saja, atau pasangan [nama, opsi]. */
export type ExpoPlugin = string | [string, ExpoPluginOptions];

/** Daftar nama plugin, sudah dinormalkan dari bentuk tuple. */
export const pluginNames = (plugins: unknown): string[] =>
  asPluginList(plugins).map((entry) => (Array.isArray(entry) ? entry[0] : entry));

/** Opsi satu plugin berdasarkan namanya. */
export const pluginOptions = (plugins: unknown, name: string): ExpoPluginOptions | undefined => {
  const found = asPluginList(plugins).find(
    (entry) => Array.isArray(entry) && entry[0] === name,
  );
  return Array.isArray(found) ? found[1] : undefined;
};

const asPluginList = (plugins: unknown): ExpoPlugin[] =>
  Array.isArray(plugins) ? (plugins as ExpoPlugin[]) : [];
