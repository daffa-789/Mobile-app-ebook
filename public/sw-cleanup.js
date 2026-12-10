"use strict";
if ('serviceWorker' in navigator) {
    navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
        registrations.forEach((registration) => registration.unregister());
    })
        .catch(() => undefined);
}
if ('caches' in globalThis) {
    globalThis.caches
        .keys()
        .then((cacheNames) => {
        cacheNames.forEach((cacheName) => globalThis.caches.delete(cacheName));
    })
        .catch(() => undefined);
}
