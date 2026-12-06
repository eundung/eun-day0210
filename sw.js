const scope = new URL(self.registration.scope);
const index = new URL('index.html', scope).href;
const cachePrefix = 'eunday-pwa:' + scope.pathname + ':';
const cacheName = cachePrefix + 'adeb04860dd5ca9f';
const assets = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png']
  .map(path => new URL(path, scope).href);

self.addEventListener('install', event => {
  const files = [index, ...assets].map(url => new Request(url, { cache: 'reload' }));
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(
    names.filter(name => name.startsWith(cachePrefix) && name !== cacheName).map(name => caches.delete(name))
  )).then(() => self.clients.claim()));
});

async function calendarPage(request) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected && response.headers.get('Content-Type')?.includes('text/html')) {
      try { await cache.put(index, response.clone()); }
      catch { /* The calendar remains usable when cache storage is full. */ }
      return response;
    }
    if (response.ok || response.status < 500) return response;
    return await cache.match(index) || response;
  } catch {
    return await cache.match(index) || Response.error();
  }
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;
  if (request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === new URL(index).pathname)) {
    event.respondWith(calendarPage(request));
  } else if (assets.includes(url.href)) {
    event.respondWith(caches.open(cacheName).then(async cache => await cache.match(request) || fetch(request)));
  }
});
