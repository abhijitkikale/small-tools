// Small Tools service worker: caches the app files so it opens offline after the first visit.
// Strategy: serve from cache, refresh the cache in the background (updates show on the next open).
// Bump CACHE when you add or rename files.

const CACHE = 'small-tools-v14';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'css/app.css',
  'js/core.js', 'js/shared.js', 'js/mathlib.js', 'js/tools-money.js', 'js/tools-calculator.js', 'js/tools-math.js', 'js/tools-electronics.js', 'js/tools-extra.js', 'js/tools-sensors.js', 'js/tools-sensors2.js', 'js/tools-sensors3.js', 'js/onboarding.js', 'js/tools-calc.js', 'js/tools-daily.js', 'js/tools-prod.js', 'js/tools-text.js', 'js/tools-convert.js', 'js/app.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});

self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const refresh = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || refresh;
    }),
  );
});
