// Allquery's service worker (stage 8): the page works offline and installs as an app.
// The app shell (page, style, script, icon) is kept; the server's /api is never cached, because the world
// lives there. With no server the page runs the engine itself, so a cached page still plays.
const CACHE = 'allquery-__BUILD__';
const SHELL = ['./', './index.html', './app.css', './app.js', './config.js', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('allquery-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  // the newest shell when online, the kept one when not
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request).then((m) => m ?? caches.match('./index.html'))));
});
