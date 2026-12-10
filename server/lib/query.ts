/**
 * Pembacaan `req.query` yang aman tipe.
 *
 * Express 5 mengetik query sebagai `ParsedQs` — setiap nilai bisa berupa
 * `string`, `string[]`, objek bersarang, atau `undefined`. Route hampir selalu
 * menginginkan satu string. Tanpa helper ini setiap pemakaian memaksa cast
 * `as string`, yang menyembunyikan bug nyata: `?page=1&page=2` akan lolos
 * sebagai array dan masuk ke query database.
 *
 * Perilaku yang dipilih: nilai pertama dipakai bila berupa array (sama seperti
 * `qs` versi lama pada banyak framework), dan nilai non-string diabaikan.
 */

/** Ambil satu nilai query sebagai string. */
export const queryString = (value: unknown, fallback = ''): string => {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    const first = value.find((item) => typeof item === 'string');
    if (typeof first === 'string') return first;
  }
  return fallback;
};

/** Ambil satu nilai query sebagai string opsional. */
export const queryStringOrUndefined = (value: unknown): string | undefined => {
  const parsed = queryString(value, '');
  return parsed === '' ? undefined : parsed;
};

/** Ambil satu nilai query sebagai bilangan bulat. */
export const queryInt = (value: unknown, fallback: number): number => {
  const parsed = Number.parseInt(queryString(value, ''), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/** Ambil satu nilai query sebagai bilangan bulat opsional. */
export const queryIntOrUndefined = (value: unknown): number | undefined => {
  const raw = queryString(value, '');
  if (raw === '') return undefined;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
};

/**
 * Ambil parameter path sebagai string.
 *
 * Express 5 mengetik `req.params` sebagai `{ [key: string]: string | string[] }`
 * karena pola wildcard bisa menghasilkan array. Route biasa selalu menerima
 * string, jadi helper ini menyaringnya secara eksplisit.
 */
export const paramString = (value: unknown, fallback = ''): string =>
  queryString(value, fallback);
