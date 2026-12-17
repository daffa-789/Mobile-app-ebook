import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest, setUnauthorizedHandler } from '../api/client';
import { reconcilePayment } from '../api/payments.ts';
import { clearSessionToken, getSessionToken, storeSessionToken } from '../lib/sessionToken';
import { configureGoogleNative, signInWithGoogleNative } from '../lib/googleNative';
import { safeDecodeUriComponent } from '../lib/authUrl';
import { getErrorMessage, getErrorStatus } from '../lib/errors';
import type { ProviderProps, UserProfile } from '../types';

export type AuthResult = {
  success: boolean;
  error?: string;
  cancelled?: boolean;
  timedOut?: boolean;
  alreadyHandled?: boolean;
  user?: UserProfile;
  requiresVerification?: boolean;
  /* 'demo' berarti kode OTP dibuat tetapi pengirimannya gagal. */
  deliveredBy?: string;
  method?: string;
  identifier?: string;
  devOtp?: string;
  message?: string;
  token?: string;
};

type AuthContextValue = {
  user: UserProfile | null;
  sessionToken: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  isPro: boolean;
  entitlementNow: number;
  login: (emailOrPhone: string, password: string) => Promise<AuthResult>;
  register: (input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<AuthResult>;
  verifyRegistration: (input: {
    identifier?: string;
    email?: string;
    phone?: string;
    code: string;
  }) => Promise<AuthResult>;
  resendVerification: (input: {
    identifier: string;
    method?: string;
    purpose?: string;
  }) => Promise<AuthResult>;
  requestPasswordReset: (input: { identifier: string; method?: string }) => Promise<AuthResult>;
  resetPassword: (input: {
    identifier?: string;
    email?: string;
    phone?: string;
    code: string;
    password: string;
    method?: string;
  }) => Promise<AuthResult>;
  startGoogleLogin: () => Promise<AuthResult>;
  startGoogleMobile: () => Promise<AuthResult>;
  exchangeGoogleCode: (code: string) => Promise<AuthResult>;
  refreshSession: () => Promise<AuthResult>;
  updateUser: (updatedData: Partial<UserProfile>) => Promise<AuthResult>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const MAX_TIMEOUT_MS = 2_147_483_647;
const isDateValue = (value: unknown): value is Date => value instanceof Date;

const hasActiveProEntitlement = (user: UserProfile | null, now = Date.now()) => {
  const hasProFlag =
    user?.is_pro === true ||
    user?.is_pro === 1 ||
    user?.is_pro === '1' ||
    user?.is_pro === 'true' ||
    user?.isPro === true ||
    user?.role === 'pro';

  if (!hasProFlag) return false;

  const expiresAt = user?.subscription_expires_at ?? user?.subscriptionExpiresAt ?? null;
  // Pro tanpa tanggal kedaluwarsa adalah akses manual admin, sama seperti backend.
  if (expiresAt === null || expiresAt === undefined || expiresAt === '') return true;

  const expiresAtMs = isDateValue(expiresAt) ? expiresAt.getTime() : Date.parse(expiresAt);
  const nowMs = Number(now);
  return Number.isFinite(expiresAtMs) && Number.isFinite(nowMs) && expiresAtMs > nowMs;
};

export const AuthProvider = ({ children }: ProviderProps) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [entitlementNow, setEntitlementNow] = useState(() => Date.now());
  /* Kode sesi Google sekali pakai bisa datang dua kali: dari hasil
   * openAuthSessionAsync dan dari deep link App.js. Set ini memastikan
   * penukaran hanya dilakukan sekali untuk kode yang sama. */
  const handledGoogleCodesRef = useRef(new Set<string>());
  /* Chrome Custom Tab tidak bisa ditutup dari JS di Android. Setelah timeout
   * 120 dtk UI boleh pulang, tetapi sesi lama masih bisa hidup; ref ini
   * mencegah tab kedua dibuka sebelum sesi pertama benar-benar selesai. */
  const browserSessionRef = useRef<ReturnType<typeof WebBrowser.openAuthSessionAsync> | null>(null);

  const rawProExpiry = user?.subscription_expires_at ?? user?.subscriptionExpiresAt ?? null;
  const proExpiryMs =
    rawProExpiry === null || rawProExpiry === undefined || rawProExpiry === ''
      ? null
      : isDateValue(rawProExpiry)
        ? rawProExpiry.getTime()
        : Date.parse(rawProExpiry);

  useEffect(() => {
    const refreshEntitlementClock = () => setEntitlementNow(Date.now());
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') refreshEntitlementClock();
    });

    let expiryTimer: ReturnType<typeof setTimeout> | undefined;
    if (proExpiryMs !== null && Number.isFinite(proExpiryMs)) {
      const refreshAtExpiry = () => {
        const remainingMs = proExpiryMs - Date.now();
        if (remainingMs <= 0) {
          refreshEntitlementClock();
          return;
        }
        // setTimeout tidak aman untuk jeda di atas batas timer 32-bit.
        expiryTimer = setTimeout(refreshAtExpiry, Math.min(remainingMs + 1, MAX_TIMEOUT_MS));
      };
      refreshAtExpiry();
    }

    return () => {
      if (expiryTimer) clearTimeout(expiryTimer);
      appStateSubscription?.remove?.();
    };
  }, [proExpiryMs]);

  /* SDK native hanya dikonfigurasi di Android; di web/platform lain helper
   * langsung mengembalikan null sehingga tidak ada kode native yang dievaluasi.
   * `configure()` bisa menolak (client ID kosong / Play Services belum siap) —
   * jangan biarkan itu menjadi unhandled rejection yang mematikan aplikasi. */
  useEffect(() => {
    configureGoogleNative().catch((error) => {
      console.warn('[AuthContext] Konfigurasi Google native gagal:', error?.message || error);
    });
  }, []);

  // Simpan sesi ke penyimpanan lokal & SecureStore
  const persistSession = useCallback(async (token: string, profile: UserProfile) => {
    try {
      if (token) {
        await storeSessionToken(token);
        try {
          const SecureStore = await import('expo-secure-store');
          if (SecureStore && typeof SecureStore.setItemAsync === 'function') {
            await SecureStore.setItemAsync('auth_token', token);
          }
        } catch (_) {}
      }
      if (profile) {
        await AsyncStorage.setItem('@user_profile', JSON.stringify(profile));
      }
    } catch (err) {
      console.warn('Gagal menyimpan sesi lokal:', err);
    }
  }, []);

  // Bersihkan sesi saat logout atau token kedaluwarsa
  const clearSession = useCallback(async () => {
    try {
      await AsyncStorage.removeItem('@session_token');
      await AsyncStorage.removeItem('@user_profile');
      await AsyncStorage.removeItem('auth_token');
      await clearSessionToken();
      try {
        const SecureStore = await import('expo-secure-store');
        if (SecureStore && typeof SecureStore.deleteItemAsync === 'function') {
          await SecureStore.deleteItemAsync('auth_token');
        }
      } catch (_) {}
    } catch (err) {
      console.warn('Gagal membersihkan sesi lokal:', err);
    }
    setSessionToken(null);
    setUser(null);
  }, []);

  // Daftarkan handler 401 terpusat
  useEffect(() => {
    setUnauthorizedHandler(() => {
      console.info('[AuthContext] Sesi kedaluwarsa (401), membersihkan sesi...');
      clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Validasi sesi saat aplikasi dimuat: cek token di storage lalu verifikasi via /api/auth/me
  useEffect(() => {
    let isMounted = true;

    const loadAndVerifySession = async () => {
      try {
        const storedToken = await getSessionToken();
        const storedUser = await AsyncStorage.getItem('@user_profile');

        if (!storedToken) {
          if (isMounted) {
            setSessionToken(null);
            setUser(null);
          }
          return;
        }

        let parsedUser = null;
        if (storedUser) {
          try {
            parsedUser = JSON.parse(storedUser);
          } catch (_) {}
        }

        // Optimistic: tampilkan cache dulu agar tidak ada blank screen
        if (isMounted && parsedUser) {
          setSessionToken(storedToken);
          setUser(parsedUser);
        }

        // Verifikasi ke server lewat GET /api/auth/me
        try {
          const res = await apiRequest('/api/auth/me', { method: 'GET' });
          if (res?.user && isMounted) {
            setSessionToken(storedToken);
            setUser(res.user);
            await AsyncStorage.setItem('@user_profile', JSON.stringify(res.user));
          }
        } catch (verifyErr) {
          // Jika 401 atau 403, sesi sudah tidak sah di server
          const status = getErrorStatus(verifyErr);
          if (status === 401 || status === 403) {
            console.warn('[AuthContext] Token sudah kedaluwarsa saat validasi boot.');
            if (isMounted) await clearSession();
          } else {
            // Galat koneksi / offline: pertahankan sesi lokal agar pengguna tetap bisa membaca offline
            console.warn(
              '[AuthContext] Verifikasi online gagal, menggunakan sesi offline:',
              getErrorMessage(verifyErr, 'Kesalahan tidak diketahui'),
            );
          }
        }

        /* Rekonsiliasi order pending: pembayaran yang masuk lewat webhook
         * setelah aplikasi ditutup tidak terlihat tanpa panggilan ini.
         * Server yang menandai langganan aktif; profil sesi disegarkan
         * setelahnya agar Pro langsung terlihat. */
        try {
          const hasil = await reconcilePayment();
          if (hasil?.settled && isMounted) {
            const fresh = await apiRequest('/api/auth/me', { method: 'GET' });
            if (fresh?.user && isMounted) {
              setUser(fresh.user);
              await AsyncStorage.setItem('@user_profile', JSON.stringify(fresh.user));
            }
          }
        } catch (reconcileErr) {
          console.warn(
            '[AuthContext] Rekonsiliasi pembayaran gagal:',
            getErrorMessage(reconcileErr, 'Kesalahan tidak diketahui'),
          );
        }
      } catch (err) {
        console.warn('Gagal memuat sesi awal:', err);
        if (isMounted) await clearSession();
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadAndVerifySession();

    return () => {
      isMounted = false;
    };
  }, [clearSession]);

  const login = async (emailOrPhone: string, password: string): Promise<AuthResult> => {
    try {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: emailOrPhone.trim(), password }),
      });

      const token = res.token;
      const profile = res.user;
      if (!token || !profile) {
        return { success: false, error: 'Respons server tidak lengkap. Coba lagi sebentar.' };
      }

      await persistSession(token, profile);
      setSessionToken(token);
      setUser(profile);
      return { success: true, user: profile };
    } catch (err) {
      const status = getErrorStatus(err);
      if (status && status >= 400 && status < 500) {
        return {
          success: false,
          error: getErrorMessage(err, 'Email atau password belum sesuai.'),
        };
      }
      return {
        success: false,
        error: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.',
      };
    }
  };

  const register = async ({
    fullName,
    email,
    phone,
    password,
  }: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<AuthResult> => {
    try {
      const res = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        }),
      });

      /* Endpoint /api/auth/register SELALU menerbitkan OTP (HTTP 202), dan akun
       * baru dibuat di server hanya setelah kode diverifikasi. Status HTTP
       * tidak ikut di body, jadi jangan bergantung padanya: alur wajib lanjut
       * ke layar verifikasi, termasuk saat pengiriman email gagal. */
      return {
        success: true,
        requiresVerification: true,
        deliveredBy: res.deliveredBy,
        method: res.method || 'email',
        identifier: res.identifier || email.trim(),
        devOtp: res.devOtp,
        message: res.message || 'Kode verifikasi telah dikirimkan ke email Anda.',
      };
    } catch (err) {
      const status = getErrorStatus(err);
      if (status && status >= 400 && status < 500) {
        return {
          success: false,
          error: getErrorMessage(err, 'Pendaftaran belum dapat diproses.'),
        };
      }
      return {
        success: false,
        error: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.',
      };
    }
  };

  const verifyRegistration = async ({
    identifier,
    email,
    phone,
    code,
  }: {
    identifier?: string;
    email?: string;
    phone?: string;
    code: string;
  }): Promise<AuthResult> => {
    try {
      const res = await apiRequest('/api/auth/verify-registration', {
        method: 'POST',
        body: JSON.stringify({
          identifier: identifier || email || phone,
          email,
          phone,
          code,
        }),
      });

      if (res.token && res.user) {
        await persistSession(res.token, res.user);
        setSessionToken(res.token);
        setUser(res.user);
      }

      return {
        success: true,
        token: res.token,
        user: res.user,
        message: res.message || 'Akun berhasil diverifikasi!',
      };
    } catch (err) {
      return {
        success: false,
        error: getErrorMessage(err, 'Kode verifikasi tidak valid atau telah kedaluwarsa.'),
      };
    }
  };

  const resendVerification = async ({
    identifier,
    method = 'email',
    purpose = 'registration',
  }: {
    identifier: string;
    method?: string;
    purpose?: string;
  }): Promise<AuthResult> => {
    try {
      const res = await apiRequest('/api/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({
          identifier,
          method,
          purpose,
        }),
      });
      return {
        success: true,
        message: res.message || 'Kode baru telah dikirimkan.',
        devOtp: res.devOtp,
      };
    } catch (err) {
      return {
        success: false,
        error: getErrorMessage(err, 'Gagal mengirim ulang kode verifikasi.'),
      };
    }
  };

  const requestPasswordReset = async ({
    identifier,
    method = 'email',
  }: {
    identifier: string;
    method?: string;
  }): Promise<AuthResult> => {
    try {
      const res = await apiRequest('/api/auth/request-password-reset', {
        method: 'POST',
        body: JSON.stringify({
          identifier,
          method,
          email: method === 'email' ? identifier : undefined,
          phone: method === 'whatsapp' ? identifier : undefined,
        }),
      });
      return {
        success: true,
        identifier: res.identifier || identifier,
        method: res.method || method,
        devOtp: res.devOtp,
        message: res.message || 'Instruksi pemulihan kata sandi telah dikirim.',
      };
    } catch (err) {
      return {
        success: false,
        error: getErrorMessage(err, 'Gagal mengajukan pemulihan kata sandi.'),
      };
    }
  };

  const resetPassword = async ({
    identifier,
    email,
    phone,
    code,
    password,
    method = 'email',
  }: {
    identifier?: string;
    email?: string;
    phone?: string;
    code: string;
    password: string;
    method?: string;
  }): Promise<AuthResult> => {
    try {
      const res = await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          identifier: identifier || email || phone,
          email,
          phone,
          code,
          password,
          method,
        }),
      });
      return {
        success: true,
        message: res.message || 'Password berhasil diperbarui.',
      };
    } catch (err) {
      return {
        success: false,
        error: getErrorMessage(err, 'Gagal memperbarui kata sandi.'),
      };
    }
  };

  const startGoogleMobile = async () => {
    /* Jangan buka Custom Tab kedua bila sesi sebelumnya belum selesai.
     * Deep link dari sesi pertama tetap dapat mengisi sesi, jadi ketukan
     * berulang cukup dikembalikan sebagai "batal" tanpa pesan galat. */
    if (browserSessionRef.current) {
      return { success: false, cancelled: true, timedOut: true };
    }
    try {
      const res = await apiRequest('/api/auth/google/mobile-start', {
        method: 'POST',
      });
      if (!res?.url) {
        return { success: false, error: 'URL Google OAuth tidak valid dari server.' };
      }

      const redirectUrl = 'mobileappebook://auth/';
      /* Expo tidak bisa menutup Chrome Custom Tab dari JS di Android, jadi
       * promise sesi TIDAK boleh menjadi satu-satunya jalur selesai. Server kini
       * mengirim halaman handoff yang menavigasi ke `intent://`; deep link
       * App.js menukar kode lebih dulu, dan timeout di bawah memastikan UI tidak
       * pernah menggantung bila browser dibuka di luar Custom Tab. */
      const sessionPromise = WebBrowser.openAuthSessionAsync(res.url, redirectUrl);
      browserSessionRef.current = sessionPromise;
      /* Lepaskan kunci hanya saat sesi browser benar-benar selesai, bukan saat
       * timeout UI berakhir. Dua callback (bukan .finally) mencegah penolakan
       * yang tidak tertangani bila browser dibatalkan setelah timeout. */
      const releaseSession = () => {
        if (browserSessionRef.current === sessionPromise) browserSessionRef.current = null;
      };
      sessionPromise.then(releaseSession, releaseSession);

      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<{ type: 'timeout' }>((resolve) => {
        timeoutId = setTimeout(() => resolve({ type: 'timeout' }), 120000);
      });
      let result;
      try {
        result = await Promise.race([sessionPromise, timeoutPromise]);
      } finally {
        clearTimeout(timeoutId);
      }

      /* iOS/web menyediakan dismissBrowser; Android tidak (bukan kegagalan). */
      try {
        WebBrowser.dismissBrowser?.();
      } catch (_) {}

      if (result?.type === 'timeout') {
        /* Jangan tampilkan galat: deep link bisa saja baru saja mengisi sesi. */
        return { success: false, cancelled: true, timedOut: true };
      }

      if (result?.type === 'success' && result.url) {
        const code = result.url.match(/[?&]code=([^&#]+)/);
        if (code) {
          /* Tukar kode di sini juga, bukan hanya lewat deep link: browser bisa
           * ditutup pengguna sebelum event Linking sempat diproses. */
          const exchanged = await exchangeGoogleCode(safeDecodeUriComponent(code[1]));
          if (exchanged.success) return exchanged;
          return { success: false, error: exchanged.error };
        }
        const failMessage = result.url.match(/[?&]message=([^&#]+)/);
        return {
          success: false,
          error: failMessage
            ? safeDecodeUriComponent(failMessage[1], 'Login Google gagal.')
            : 'Login Google gagal. Silakan coba lagi.',
        };
      }
      /* 'cancel' / 'dismiss' bukan selalu gagal: deep link bisa sudah menukar
       * kode dan mengisi sesi. Jangan tampilkan galat yang menyesatkan;
       * App.js akan menutup sheet begitu `user` terisi. */
      return { success: false, cancelled: true, error: 'Login Google dibatalkan.' };
    } catch (err) {
      return {
        success: false,
        error: getErrorMessage(err, 'Gagal memulai otorisasi Google.'),
      };
    }
  };

  /**
   * Jalur utama: picker akun native tanpa browser. Bila perangkat tidak punya
   * SDK/Play Services (atau ini build web), jatuh ke OAuth browser yang lama.
   * idToken diverifikasi server, lalu sesi JWT disimpan dengan bentuk yang
   * sama persis seperti login password / OAuth browser.
   */
  const startGoogleLogin = async () => {
    const native = await signInWithGoogleNative();
    if (native.fallback) return startGoogleMobile();
    if (!native.success) return native;

    try {
      const res = await apiRequest('/api/auth/google/native', {
        method: 'POST',
        body: JSON.stringify({ idToken: native.idToken }),
      });
      if (res?.token && res?.user) {
        await persistSession(res.token, res.user);
        setSessionToken(res.token);
        setUser(res.user);
        return { success: true, user: res.user };
      }
      return { success: false, error: 'Sesi Google tidak valid. Coba lagi.' };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Gagal masuk dengan Google.') };
    }
  };

  /* useCallback sengaja dipakai: effect deep-link di App.js bergantung pada
   * fungsi ini. Tanpa identitas stabil, listener didaftarkan ulang tiap render
   * dan kode sekali-pakai berisiko ditukar dua kali. */
  const exchangeGoogleCode = useCallback(
    async (code: string): Promise<AuthResult> => {
      const cleanCode = typeof code === 'string' ? code.trim() : '';
      if (!cleanCode) {
        return { success: false, error: 'Kode otentikasi Google tidak ditemukan.' };
      }
      if (handledGoogleCodesRef.current.has(cleanCode)) {
        return { success: true, alreadyHandled: true };
      }
      handledGoogleCodesRef.current.add(cleanCode);

      try {
        const res = await apiRequest('/api/auth/exchange', {
          method: 'POST',
          body: JSON.stringify({ code: cleanCode }),
        });

        if (res?.token && res?.user) {
          await persistSession(res.token, res.user);
          setSessionToken(res.token);
          setUser(res.user);
          return { success: true, user: res.user };
        }
        handledGoogleCodesRef.current.delete(cleanCode);
        return { success: false, error: 'Kode otentikasi Google tidak valid.' };
      } catch (err) {
        handledGoogleCodesRef.current.delete(cleanCode);
        return {
          success: false,
          error: getErrorMessage(err, 'Gagal menukar kode otorisasi Google.'),
        };
      }
    },
    [persistSession],
  );

  const refreshSession = async () => {
    if (!sessionToken) return { success: false, error: 'Tidak ada sesi aktif.' };
    try {
      const res = await apiRequest('/api/auth/me', { method: 'GET' });
      if (res?.user) {
        setUser(res.user);
        await AsyncStorage.setItem('@user_profile', JSON.stringify(res.user));
        return { success: true, user: res.user };
      }
      return { success: false };
    } catch (err) {
      return { success: false, error: getErrorMessage(err, 'Gagal memperbarui sesi.') };
    }
  };

  const updateUser = async (updatedData: Partial<UserProfile>): Promise<AuthResult> => {
    const nextUser = { ...user, ...updatedData };
    setUser(nextUser);
    await AsyncStorage.setItem('@user_profile', JSON.stringify(nextUser));
    return { success: true, user: nextUser };
  };

  /* Logout: cabut dulu di server (semua token lama ikut mati), baru
   * bersihkan token lokal. Kalau server tak-dihubungi (offline), sesi lokal
   * tetap dibersihkan — logout tak boleh gagal karena jaringan. */
  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.warn(
        '[AuthContext] Gagal mencabut sesi di server:',
        getErrorMessage(err, 'Kesalahan tidak diketahui'),
      );
    }
    await clearSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        sessionToken,
        loading,
        isAuthenticated: !!user,
        isPro: hasActiveProEntitlement(user, entitlementNow),
        entitlementNow,
        login,
        register,
        verifyRegistration,
        resendVerification,
        requestPasswordReset,
        resetPassword,
        startGoogleLogin,
        startGoogleMobile,
        exchangeGoogleCode,
        refreshSession,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider.');
  return context;
};
