const CACHE_NAME = 'kano-run-shell-v13';
const RUNTIME_CACHE = 'kano-run-runtime-v13';
const MAX_RUNTIME_ENTRIES = 90;

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon-kano.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/robots.txt',
  '/sitemap.xml',
];

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
      const overflow = keys.length - maxEntries;
      await Promise.all(keys.slice(0, overflow).map((k) => cache.delete(k)));
    }
  } catch {
    // Storage quota cleanup is best-effort
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          SHELL_ASSETS.map((url) =>
            fetch(url, { cache: 'reload' }).then((res) => (res.ok ? cache.put(url, res) : null)),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== RUNTIME_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  // Never intercept byte-range requests (HTML5 Audio/Video streaming) or playback cuts off mid-track
  if (req.headers.has('range')) return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.includes('firestore') ||
    url.pathname.includes('__')
  ) {
    return;
  }

  // Network-first for HTML navigations so deploys update cleanly while staying offline-capable
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('/index.html'))),
    );
    return;
  }

  const isImmutableBundle =
    url.pathname.startsWith('/assets/') && /\.(js|css|woff2?)$/i.test(url.pathname);
  const isModel = url.pathname.startsWith('/assets/models/') && /\.glb$/i.test(url.pathname);
  const isMedia = /\.(webp|png|jpe?g|svg|mp3|ogg|ico)$/i.test(url.pathname);

  // Cache-first for hashed JS/CSS bundles and GLB 3D models (fast mobile reloads, bounded cache)
  if (isImmutableBundle || isModel) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res.ok && res.status === 200) {
              const copy = res.clone();
              caches
                .open(RUNTIME_CACHE)
                .then((cache) => cache.put(req, copy))
                .then(() => trimCache(RUNTIME_CACHE, MAX_RUNTIME_ENTRIES));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Stale-while-revalidate for billboards, icons, and audio assets
  if (isMedia) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res.ok && res.status === 200) {
              const copy = res.clone();
              caches
                .open(RUNTIME_CACHE)
                .then((cache) => cache.put(req, copy))
                .then(() => trimCache(RUNTIME_CACHE, MAX_RUNTIME_ENTRIES));
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      }),
    );
  }
});
