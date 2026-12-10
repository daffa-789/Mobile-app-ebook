import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { PropsWithChildren } from 'react';
import { apiJson, authHeaders, clearSession, getStoredSession, saveSession } from '@lib/api';
import { EMPTY_USER } from '@lib/normalizers';
import { normalizeAdminUser } from '@lib/adminTypes';
import type { AdminBook, AdminEvent, AdminUser } from '@lib/adminTypes';
import { useCatalogSlice } from './slices/useCatalogSlice';

type AppUser = AdminUser;
type AppBook = AdminBook;
type AppEvent = AdminEvent;
const EMPTY_ADMIN_USER: AdminUser = { ...EMPTY_USER, role: 'user' };
const signatureForUser = (target: AdminUser) =>
  JSON.stringify([
    target.id ?? null,
    target.name ?? '',
    target.email ?? '',
    target.role ?? 'user',
    target.loginMethod ?? 'email',
    Boolean(target.isPro),
    target.activePlan ?? null,
    target.subscriptionPeriod ?? null,
    target.subscriptionExpiresAt ?? null,
    target.createdAt ?? null,
  ]);
type AppContextValue = {
  user: AppUser;
  isLoggedIn: boolean;
  authReady: boolean;
  sessionToken: string | null;
  login: (apiUser: Record<string, unknown>, token: string) => void;
  logout: () => void;
  updateUserRole: (userId: string, role: 'admin' | 'user') => void;
  books: AppBook[];
  loadingCatalog: boolean;
  catalogError: string | null;
  refreshBooks: () => Promise<AppBook[]>;
  events: AppEvent[];
  loadingAgenda: boolean;
  agendaError: string | null;
  refreshEvents: () => Promise<AppEvent[]>;
};

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider = ({ children }: PropsWithChildren) => {
  const [user, setUser] = useState<AppUser>(() => {
    try {
      const stored = getStoredSession();
      return stored?.user ? normalizeAdminUser(stored.user) : EMPTY_ADMIN_USER;
    } catch {
      return EMPTY_ADMIN_USER;
    }
  });

  const userRef = useRef<AppUser>(EMPTY_ADMIN_USER);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [sessionToken, setSessionToken] = useState<string | null>(
    () => getStoredSession()?.token || null,
  );

  const catalog = useCatalogSlice();

  // Sesi & Pemulihan saat aplikasi dibuka
  useEffect(() => {
    let cancelled = false;
    const restoreSession = async () => {
      const storedSession = getStoredSession();
      if (!storedSession?.token) {
        if (!cancelled) setAuthReady(true);
        return;
      }

      try {
        const payload = (await apiJson('/api/auth/me', {
          headers: authHeaders(storedSession.token),
        })) as { user: unknown };
        if (cancelled) return;
        const restoredUser = normalizeAdminUser(payload.user);
        setSessionToken(storedSession.token);
        setUser(restoredUser);
        setIsLoggedIn(true);
      } catch (restoreError) {
        const status =
          restoreError && typeof restoreError === 'object' && 'status' in restoreError
            ? restoreError.status
            : undefined;
        const rejected = status === 401 || status === 403;
        if (rejected) {
          clearSession();
          if (!cancelled) {
            setSessionToken(null);
            setUser(EMPTY_ADMIN_USER);
            setIsLoggedIn(false);
          }
        } else if (!cancelled && storedSession.user?.id) {
          setSessionToken(storedSession.token);
          setUser(normalizeAdminUser(storedSession.user));
          setIsLoggedIn(true);
        }
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    };
    restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const syncUserFromBackend = useCallback(async ({ silent = false }: { silent?: boolean } = {}) => {
    const storedSession = getStoredSession();
    if (!storedSession?.token) return;
    try {
      const payload = (await apiJson('/api/auth/me', {
        headers: authHeaders(storedSession.token),
      })) as { user?: unknown };
      if (!payload?.user) return;
      const refreshedUser = normalizeAdminUser(payload.user);
      const previousUser = userRef.current;
      userRef.current = refreshedUser;

      if (signatureForUser(previousUser) !== signatureForUser(refreshedUser)) {
        setUser(refreshedUser);
      }
    } catch {
      if (!silent && process.env.NODE_ENV === 'development') {
        console.warn('[syncUserFromBackend] gagal menyegarkan user dari backend.');
      }
    }
  }, []);

  useEffect(() => {
    if (!isLoggedIn || !sessionToken) return;

    const handleFocus = () => syncUserFromBackend({ silent: true });
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        syncUserFromBackend({ silent: true });
      }
    };

    window.addEventListener('focus', handleFocus);
    window.addEventListener('visibilitychange', handleVisibility);

    const intervalId = setInterval(() => {
      if (typeof document !== 'undefined' && !document.hidden) {
        syncUserFromBackend({ silent: true });
      }
    }, 15000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(intervalId);
    };
  }, [isLoggedIn, sessionToken, syncUserFromBackend]);

  useEffect(() => {
    if (isLoggedIn && sessionToken) {
      saveSession({ token: sessionToken, user });
    }
  }, [isLoggedIn, sessionToken, user]);

  const login = useCallback((apiUser: Record<string, unknown>, token: string) => {
    const loggedInUser = normalizeAdminUser(apiUser);
    if (!token) {
      throw new Error('Token sesi tidak ditemukan dari server.');
    }
    setSessionToken(token);
    saveSession({ token, user: loggedInUser });
    setUser(loggedInUser);
    setIsLoggedIn(true);
    setAuthReady(true);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setSessionToken(null);
    setUser(EMPTY_ADMIN_USER);
    setIsLoggedIn(false);
  }, []);

  const updateUserRole = useCallback((userId: string, role: 'admin' | 'user') => {
    if (userRef.current?.id !== userId) return;
    userRef.current = { ...userRef.current, role };
    setUser((current) => ({ ...current, role }));
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoggedIn,
      authReady,
      sessionToken,
      login,
      logout,
      updateUserRole,
      books: catalog.books,
      loadingCatalog: catalog.loadingCatalog,
      catalogError: catalog.catalogError,
      refreshBooks: catalog.refreshBooks,
      events: catalog.events,
      loadingAgenda: catalog.loadingAgenda,
      agendaError: catalog.agendaError,
      refreshEvents: catalog.refreshEvents,
    }),
    [user, isLoggedIn, authReady, sessionToken, login, logout, updateUserRole, catalog],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = (): AppContextValue => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider.');
  return context;
};
