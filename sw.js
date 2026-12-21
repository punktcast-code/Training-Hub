const CACHE_NAME = 'training-hub-v5-photo-history';
const APP_FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name !== CACHE_NAME).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  const isAppDocument = event.request.mode === 'navigate' || url.pathname.endsWith('/index.html');

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    // Always check the deployed HTML first while online, so installed PWAs do not
    // remain stuck on an older index.html. Keep the cached copy as offline fallback.
    if (isAppDocument) {
      try {
        const fresh = await fetch(event.request, { cache: 'no-store' });
        if (fresh.ok && url.origin === self.location.origin) {
          await cache.put(event.request, fresh.clone());
        }
        return fresh;
      } catch (error) {
        return (await caches.match(event.request)) || Response.error();
      }
    }

    const cached = await caches.match(event.request);
    if (cached) return cached;

    try {
      const response = await fetch(event.request);
      if (response.ok && url.origin === self.location.origin) {
        await cache.put(event.request, response.clone());
      }
      return response;
    } catch (error) {
      return cached || Response.error();
    }
  })());
});
