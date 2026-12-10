/**
 * URL absolut untuk path relatif ke API.
 *
 * Server mengirim path seperti `/api/books/<id>/thumbnail`, bukan URL penuh —
 * server tak tahu host dirinya sendiri (localhost:5000 saat dev, domain
 * Vercel saat produksi). Client yang menyusunnya.
 *
 * Basis URL diambil dari argumen, supaya tiap app mengZC它的 base sendiri:
 * admin memakai NEXT_PUBLIC_API_URL, mobile memakai EXPO_PUBLIC_API_URL.
 */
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
