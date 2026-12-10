import { FonnteProvider } from './fonnte.ts';
import { DemoProvider } from './demo.ts';
import { logger } from '../logger.ts';

// Instansiasi singleton untuk setiap provider
const providers = {
  fonnte: new FonnteProvider(),
  demo: new DemoProvider(),
};
type ProviderName = keyof typeof providers;

/**
 * Mendapatkan provider WhatsApp yang aktif berdasarkan pengaturan di .env.
 *
 * Prioritas pemilihan:
 * 1. Env WHATSAPP_PROVIDER diisi 'fonnte' atau 'demo'.
 * 2. Auto-detect jika FONNTE_TOKEN terdeteksi di .env.
 * 3. Fallback ke DemoProvider jika kredensial gateway kosong.
 *
 * @returns {import('./base.ts').BaseWhatsAppProvider}
 */
export function getActiveWhatsAppProvider() {
  const configuredName = (process.env.WHATSAPP_PROVIDER || '').trim().toLowerCase();
  const chosenName: ProviderName | null =
    configuredName in providers ? (configuredName as ProviderName) : null;

  if (chosenName) {
    const provider = providers[chosenName];
    if (provider.isConfigured()) {
      return provider;
    }
    logger.warn(
      'WHATSAPP',
      `WHATSAPP_PROVIDER diset ke '${chosenName}', tetapi FONNTE_TOKEN belum lengkap. Beralih ke mode demo.`,
    );
    return providers.demo;
  }

  if (providers.fonnte.isConfigured()) {
    return providers.fonnte;
  }

  return providers.demo;
}

/**
 * Mendapatkan provider spesifik berdasarkan nama.
 * @param {string} name
 */
export function getProviderByName(name: string) {
  const key = String(name || '')
    .trim()
    .toLowerCase();
  return key in providers ? providers[key as ProviderName] : null;
}

/**
 * Mendapatkan daftar seluruh provider yang didukung beserta status konfigurasinya.
 */
export function listSupportedProviders() {
  return [
    {
      id: 'fonnte',
      name: 'Fonnte (Indonesia)',
      isConfigured: providers.fonnte.isConfigured(),
      requiredEnv: ['FONNTE_TOKEN'],
    },
    {
      id: 'demo',
      name: 'Demo Mode (Lokal / Log Konsol)',
      isConfigured: true,
      requiredEnv: [],
    },
  ];
}
