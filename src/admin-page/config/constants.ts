/**
 * @file src/admin/config/constants.js
 * @description Centralized configuration and environment constants for Admin Dashboard.
 */

const procEnv: Record<string, string | undefined> =
  typeof process !== 'undefined' && process.env ? process.env : {};

export const API_CONFIG = {
  baseUrl: procEnv.NEXT_PUBLIC_API_URL || '',
  fallbackOrigin: procEnv.NEXT_PUBLIC_API_FALLBACK_ORIGIN || 'http://localhost:5000',
  timeoutMs: Number(procEnv.NEXT_PUBLIC_API_TIMEOUT_MS) || 20000,
};

export const STORAGE_KEYS = {
  session: 'buku-wahidiyah:auth-session',
};

export const MAPS_CONFIG = {
  searchBaseUrl: 'https://www.google.com/maps/search/?api=1&query=',
  dirBaseUrl: 'https://www.google.com/maps/dir/?api=1&destination=',
};

export const EVENT_CATEGORIES = ['Mujahadah', 'Pengajian', 'Kubro', 'Peringatan'];
