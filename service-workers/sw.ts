const workerScope = self as unknown as ServiceWorkerGlobalScope;

workerScope.addEventListener('install', () => workerScope.skipWaiting());

workerScope.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await workerScope.caches.keys();
      await Promise.all(cacheNames.map((cacheName) => workerScope.caches.delete(cacheName)));
      await workerScope.registration.unregister();
      const windows = await workerScope.clients.matchAll({ type: 'window' });
      windows.forEach((client) => client.navigate(client.url));
    })(),
  );
});
