/**
 * Kill-switch Service Worker — pengganti SW PWA era Vite yang sudah pensiun.
 *
 * Seluruh fitur PWA offline (app shell cache-first, Web Push SW) dihapus
 * bersama migrasi ke Next.js: kini semua halaman dilayani SSR/SSG dan aset
 * lewat chunks immutable. Browser yang masih menyimpan registrasi SW lama
 * akan menjalankan update check ke berkas ini saat navigasi; instansi baru
 * ini sengaja TANPA handler fetch (tidak pernah mengintersepsi request) dan
 * saat activate langsung: menghapus seluruh CacheStorage → mencabut
 * registrasinya sendiri → memuat ulang klien. Pengunjung lama pulih
 * otomatis dalam satu navigasi, tanpa pembersihan manual.
 */

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: 'window' });
      clients.forEach((client) => client.navigate(client.url));
    })(),
  );
});

/* Sengaja tanpa listener 'fetch': SW kill-switch tidak boleh menyentuh
 * request apa pun — network langsung dari halaman. */
