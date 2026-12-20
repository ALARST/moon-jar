importScripts('./precache.js');

const prefix = 'moonjar-static-' + self.registration.scope + '-';
const cacheName = prefix + 'v3-' + self.moonjarAssets.join('-');
const shell = ['index.html', 'favicon.svg', 'manifest.webmanifest',
  'moonjar-180.png', 'moonjar-192.png', 'moonjar-512.png', ...self.moonjarAssets];
const urls = new Set(shell.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([...urls].map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const path = url.origin + url.pathname;
  const key = request.mode === 'navigate' && path === self.registration.scope
    ? new URL('index.html', self.registration.scope).href : path;
  if (path.startsWith(self.registration.scope + 'ocr/')) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && !response.headers.get('content-type')?.includes('text/html')) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })());
    return;
  }
  if (!urls.has(key)) return;
  event.respondWith((async () => {
    const cached = await caches.match(key, { cacheName });
    return cached || fetch(request);
  })());
});
