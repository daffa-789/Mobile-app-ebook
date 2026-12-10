import AsyncStorage from '@react-native-async-storage/async-storage';

const SECURE_TOKEN_KEY = 'auth_token';
const LEGACY_TOKEN_KEYS = ['@session_token', 'auth_token'];
/* Kunci khusus web. Expo SecureStore tidak tersedia di browser (build web
 * membawakan objek kosong), jadi token disimpan di AsyncStorage dengan kunci
 * sendiri — bukan '@session_token'/'auth_token' yang sengaja dihapus agar
 * tak ada token plaintext lawas yang tersisa. */
const WEB_TOKEN_KEY = '@web_session_token';

let memoryToken: string | null = null;

async function getSecureStore() {
  try {
    const secureStore = await import('expo-secure-store');
    if (typeof secureStore.isAvailableAsync !== 'function') return null;
    return (await secureStore.isAvailableAsync()) ? secureStore : null;
  } catch (_) {
    return null;
  }
}

async function removeLegacyTokens() {
  await Promise.all(LEGACY_TOKEN_KEYS.map((key) => AsyncStorage.removeItem(key)));
}

/** Persist tokens securely on native platforms and in memory on web. */
export async function storeSessionToken(token: string | null | undefined) {
  const value = String(token || '');
  if (!value) return clearSessionToken();

  memoryToken = value;
  const secureStore = await getSecureStore();
  if (!secureStore) {
    /* Target web: tanpa SecureStore, token hanya tinggal di memori sehingga
     * setiap reload logout sendiri. Simpan di AsyncStorage agar sesi
     * bertahan antar-muat halaman. */
    await AsyncStorage.setItem(WEB_TOKEN_KEY, value);
    await removeLegacyTokens();
    return;
  }

  await secureStore.setItemAsync(SECURE_TOKEN_KEY, value);
  await removeLegacyTokens();
}

/** Read SecureStore first and migrate an existing plaintext token once. */
export async function getSessionToken() {
  if (memoryToken) return memoryToken;

  const secureStore = await getSecureStore();
  if (secureStore) {
    try {
      const secureToken = await secureStore.getItemAsync(SECURE_TOKEN_KEY);
      if (secureToken) {
        memoryToken = secureToken;
        await removeLegacyTokens();
        return secureToken;
      }
    } catch (_) {
      // Continue to the one-time migration below; failures never enable a
      // plaintext fallback for future requests.
    }
  }

  /* Target web: SecureStore tak ada, jadi baca dari AsyncStorage. */
  if (!secureStore) {
    const webToken = await AsyncStorage.getItem(WEB_TOKEN_KEY).catch(() => null);
    if (webToken) {
      memoryToken = webToken;
      return webToken;
    }
    await removeLegacyTokens().catch(() => {});
    return null;
  }

  let legacyToken = null;
  try {
    for (const key of LEGACY_TOKEN_KEYS) {
      legacyToken = legacyToken || (await AsyncStorage.getItem(key));
    }
  } catch (_) {
    await removeLegacyTokens().catch(() => {});
    return null;
  }

  if (!legacyToken) {
    await removeLegacyTokens().catch(() => {});
    return null;
  }

  try {
    await secureStore.setItemAsync(SECURE_TOKEN_KEY, legacyToken);
    await removeLegacyTokens();
    memoryToken = legacyToken;
    return legacyToken;
  } catch (_) {
    await removeLegacyTokens().catch(() => {});
    return null;
  }
}

export async function clearSessionToken() {
  memoryToken = null;
  const secureStore = await getSecureStore();
  const removals = [removeLegacyTokens(), AsyncStorage.removeItem(WEB_TOKEN_KEY)];
  if (secureStore) removals.push(secureStore.deleteItemAsync(SECURE_TOKEN_KEY));
  await Promise.allSettled(removals);
}
