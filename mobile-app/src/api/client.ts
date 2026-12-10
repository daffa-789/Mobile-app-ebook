import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '../config/constants.ts';
import { getSessionToken } from '../lib/sessionToken.ts';

type ApiRequestOptions = RequestInit & {
  timeoutMs?: number;
};

export const API_BASE_URL = API_CONFIG.baseUrl;
export const API_TIMEOUT_MS = API_CONFIG.timeoutMs;

/**
 * Daftar endpoint yang bebas sesi (tidak memerlukan token otentikasi valid
 * dan tidak boleh memicu auto-logout saat merespons 401).
 */
export const SESSION_FREE_ENDPOINTS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/verify-registration',
  '/api/auth/request-password-reset',
  '/api/auth/reset-password',
  '/api/auth/resend-verification',
  '/api/auth/exchange',
  '/api/auth/google/mobile-start',
  '/api/auth/google/native',
  '/api/auth/google-supabase',
];

export function isSessionFreeEndpoint(endpoint: string) {
  const clean = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const path = clean.startsWith('/api') ? clean : `/api${clean}`;
  return SESSION_FREE_ENDPOINTS.some((ep) => path === ep || path.startsWith(`${ep}/`));
}

let onUnauthorizedCallback: ((error: Error) => void) | null = null;

/**
 * Daftarkan handler saat menerima respons 401 Unauthorized pada endpoint terproteksi.
 */
export function setUnauthorizedHandler(fn: ((error: Error) => void) | null) {
  onUnauthorizedCallback = typeof fn === 'function' ? fn : null;
}

/**
 * Normalisasi URL untuk memastikan endpoint selalu memiliki prefix `/api`
 * tanpa menyebabkan duplikasi `/api/api` bila baseUrl sudah berakhiran `/api`.
 */
export function buildApiUrl(baseUrl: string | null | undefined, endpoint: string) {
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  if (cleanBase.endsWith('/api') && cleanEndpoint.startsWith('/api/')) {
    return `${cleanBase}${cleanEndpoint.slice(4)}`;
  }
  if (!cleanBase.endsWith('/api') && !cleanEndpoint.startsWith('/api/')) {
    return `${cleanBase}/api${cleanEndpoint}`;
  }
  return `${cleanBase}${cleanEndpoint}`;
}

/**
 * Ambil token otentikasi dari SecureStore (jika tersedia) atau fallback ke AsyncStorage.
 * Implementasi terpusat & migrasi aman dikelola oleh getSessionToken() di sessionToken.ts.
 */
export async function getStoredToken() {
  try {
    const SecureStore = await import('expo-secure-store');
    if (SecureStore && typeof SecureStore.getItemAsync === 'function') {
      const secureToken = await SecureStore.getItemAsync('auth_token');
      if (secureToken) return secureToken;
    }
  } catch (_) {}

  try {
    return (
      (await AsyncStorage.getItem('@session_token')) || (await AsyncStorage.getItem('auth_token'))
    );
  } catch (_) {
    return null;
  }
}

/**
 * Dapatkan objek headers dengan Authorization Bearer token jika tersedia.
 */
export async function getAuthHeaders(extraToken?: string) {
  const token = extraToken || (await getSessionToken());
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/**
 * Fetch wrapper dengan penanganan token JWT otomatis, batas waktu (timeout) via AbortController,
 * penanganan 401 terpusat, & amplop standar { success, message, data }.
 */
export async function apiRequest(endpoint: string, options: ApiRequestOptions = {}) {
  const token = await getSessionToken();
  const url = buildApiUrl(API_BASE_URL, endpoint);
  const timeoutMs = Number(options.timeoutMs || API_TIMEOUT_MS);

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const signal = options.signal || (controller ? controller.signal : undefined);

  try {
    const res = await fetch(url, {
      ...options,
      headers,
      signal,
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const errorMsg = data?.message || data?.error || `Request gagal (${res.status})`;
      const error = Object.assign(new Error(String(errorMsg)), {
        status: res.status,
        data,
      });

      // Tangani 401 terpusat: jika token kedaluwarsa pada endpoint terproteksi, picu logout
      /* Tamu tidak punya token, jadi 401 dari endpoint publik/terproteksi
       * tidak boleh memicu auto-logout berulang. Logout hanya relevan bila
       * sesi yang tersimpan ternyata sudah kedaluwarsa. */
      if (res.status === 401 && token && !isSessionFreeEndpoint(endpoint)) {
        if (typeof onUnauthorizedCallback === 'function') {
          try {
            onUnauthorizedCallback(error);
          } catch (handlerErr) {
            console.warn('[API] Gagal mengeksekusi unauthorized handler:', handlerErr);
          }
        }
      }

      throw error;
    }

    return data;
  } catch (error: unknown) {
    if (error instanceof Error && error.name === 'AbortError') {
      const timeoutError = Object.assign(new Error(`Request timeout setelah ${timeoutMs}ms`), {
        timeout: true,
        network: true,
      });
      console.warn(`[API] Timeout pada ${endpoint}:`, timeoutError.message);
      throw timeoutError;
    }
    console.warn(
      `[API] Error pada ${endpoint}:`,
      error instanceof Error ? error.message : error,
    );
    throw error;
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}
