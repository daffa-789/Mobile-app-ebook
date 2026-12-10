import { toast } from 'sonner';

/**
 * Jalankan aksi asinkron dan laporkan kegagalannya lewat toast — sekali panggil.
 *
 * Sebelumnya pola ini ditulis tangan 17 kali di seluruh aplikasi:
 *
 *   try {
 *     await simpanData();
 *     toast.success('Tersimpan.');
 *   } catch (err) {
 *     toast.error(err.message || 'Gagal menyimpan.');
 *   }
 *
 * Menjadi:
 *
 *   await withToast(() => simpanData(), 'Gagal menyimpan.', 'Tersimpan.');
 *
 * `fallbackMessage` dipakai HANYA bila `error.message` kosong, persis seperti
 * perilaku `err.message || '...'` yang digantikannya — jadi pesan galat asli
 * dari server tetap tampil utuh.
 *
 * `successMessage` boleh berupa fungsi `(value) => string` bila teksnya perlu
 * memuat hasil aksi (mis. jumlah baris & nama berkas ekspor).
 *
 * Mengembalikan `{ ok, value, error }` alih-alih melempar ulang: pemanggil
 * yang butuh tahu hasilnya bisa memeriksa `ok`, sementara pemanggil yang hanya
 * ingin toast bisa mengabaikannya. Ini menghindari `try/catch` kedua di luar.
 */
type SuccessMessage<T> = string | ((value: T) => string);
type ToastResult<T> = { ok: true; value: T; error: null } | { ok: false; value: undefined; error: unknown };

const resolveSuccess = <T,>(
  successMessage: SuccessMessage<T> | undefined,
  value: T,
): string | undefined =>
  typeof successMessage === 'function' ? successMessage(value) : successMessage;

/* Dua penutup di bawah ini dulunya tersalin tiga kali di dalam modul ini
   sendiri — sekali di `withToast`, dua kali di `withToastSync`. Bentuk hasilnya
   wajib identik karena pemanggil memeriksa `ok`. */

/** Tampilkan toast sukses (bila teksnya ada) dan kembalikan bentuk hasil. */
const succeed = <T,>(
  value: T,
  successMessage?: SuccessMessage<T>,
): ToastResult<T> => {
  const text = resolveSuccess(successMessage, value);
  if (text) toast.success(text);
  return { ok: true, value, error: null };
};

/** Tampilkan toast galat dan kembalikan bentuk hasil yang sama. */
const rejectWith = (error: unknown, fallbackMessage: string): ToastResult<never> => {
  const message =
    error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
      ? error.message
      : fallbackMessage;
  toast.error(message);
  return { ok: false, value: undefined, error };
};

export const withToast = async <T,>(
  action: () => T | Promise<T>,
  fallbackMessage: string,
  successMessage?: SuccessMessage<T>,
): Promise<ToastResult<T>> => {
  try {
    return succeed(await action(), successMessage);
  } catch (error) {
    return rejectWith(error, fallbackMessage);
  }
};

/**
 * Varian sinkron untuk aksi yang langsung menghasilkan nilai tanpa promise
 * (mis. ekspor Excel yang menghitung lalu memicu unduhan di memori).
 *
 * Menerima pula fungsi yang mengembalikan promise, sehingga pemanggil bisa
 * memakai `() => import('...').then(...)` untuk memuat modul secara malas
 * tanpa perlu menandai handler sebagai `async`.
 */
export function withToastSync<T>(
  action: () => Promise<T>,
  fallbackMessage: string,
  successMessage?: SuccessMessage<T>,
): Promise<ToastResult<T>>;
export function withToastSync<T>(
  action: () => T,
  fallbackMessage: string,
  successMessage?: SuccessMessage<T>,
): ToastResult<T>;
export function withToastSync<T>(
  action: () => T | Promise<T>,
  fallbackMessage: string,
  successMessage?: SuccessMessage<T>,
): ToastResult<T> | Promise<ToastResult<T>> {
  try {
    const value = action();
    if (value instanceof Promise) {
      return value.then(
        (resolved) => succeed(resolved, successMessage),
        (error: unknown) => rejectWith(error, fallbackMessage),
      );
    }
    return succeed(value, successMessage);
  } catch (error) {
    return rejectWith(error, fallbackMessage);
  }
}
