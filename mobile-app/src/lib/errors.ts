export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }
  return fallback;
}

/**
 * Pesan galat pembaca yang jujur per status HTTP.
 *
 * Sebelumnya semua galat memakai satu kalimat "tidak dapat terhubung ke
 * server" — padahal 401 (sesi berakhir), 403 (buku khusus Pro), dan 404
 * (naskah belum ada) punya cara Remedy yang berbeda. Tanpa ini pengguna
 * mengira server-nya yang rusak.
 */
export function getReaderErrorMessage(error: unknown, fallback: string): string {
  const status = getErrorStatus(error);
  if (status === 401) {
    return 'Sesi masuk sudah berakhir. Silakan masuk lagi lalu buka buku ini.';
  }
  if (status === 403) {
    return (
      getErrorMessage(error, '') ||
      'Buku ini khusus pembaca Pro. Aktifkan paket Pro untuk membukanya.'
    );
  }
  if (status === 404) {
    return 'Naskah buku ini belum tersedia di server.';
  }
  if (!status) {
    return 'Tak dapat menghubungi server. Periksa koneksi internet lalu coba lagi.';
  }
  return getErrorMessage(error, fallback);
}

export function getErrorStatus(error: unknown): number | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof error.status === 'number'
  ) {
    return error.status;
  }
  return undefined;
}
