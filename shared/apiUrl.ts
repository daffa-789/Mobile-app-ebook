/**
 * URL absolut untuk path relatif ke API.
 *
 * Server mengirim path seperti `/api/books/<id>/thumbnail`, bukan URL penuh —
 * server tak tahu host dirinya sendiri (localhost:5000 saat dev, domain
 * Vercel saat produksi). Client yang menyusunnya.
 *
 * Basis URL diambil dari argumen, supaya tiap app memakai base sendiri:
 * admin memakai NEXT_PUBLIC_API_URL, mobile memakai EXPO_PUBLIC_API_URL.
 */
/**
 * Basis URL API produksi.
 *
 * Satu-satunya definisi alamat produksi: dipakai aplikasi mobile (dan web)
 * sebagai fallback ketika variabel lingkungan tak tersedia. Dulu alamat ini
 * ditulis di dua tempat, sehingga satu bisa jatuh ke localhost sementara
 * yang lain tetap ke produksi — katalog masuk, tapi gambar sampul tak termuat.
 */
export const PRODUCTION_API_URL = 'https://mobile-app-ebook.vercel.app/api';

export const absoluteApiUrl = (path: string, baseUrl: string): string => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;

  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  /* Path dari server sudah diawali /api; basis URL juga berakhiran /api. */
  if (cleanBase.endsWith('/api') && cleanPath.startsWith('/api/')) {
    return `${cleanBase}${cleanPath.slice(4)}`;
  }
  if (!cleanBase.endsWith('/api') && !cleanPath.startsWith('/api/')) {
    return `${cleanBase}/api${cleanPath}`;
  }
  return `${cleanBase}${cleanPath}`;
};
