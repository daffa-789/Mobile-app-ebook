/**
 * @file tests/helpers/async_storage_mock.ts
 * @description In-memory mock of @react-native-async-storage/async-storage.
 */

const store = new Map<string, string>();

export const AsyncStorage = {
  getItem: async (key: string) => store.get(key) ?? null,
  setItem: async (key: string, val: unknown) => store.set(key, String(val)),
  removeItem: async (key: string) => store.delete(key),
  clear: async () => store.clear(),
};

export default AsyncStorage;
