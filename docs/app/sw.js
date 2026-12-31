// Coppers Guide service worker v3.11
// HTML/navigation: network-first (fresh legal content when online, cache offline).
// Static assets: cache-first. Only GET same-origin 200 responses are cached.
// The vehicle-check host is never intercepted or cached.
const C = 'coppers-guide-v311';
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function cacheable(req, res) {
  if (req.method !== 'GET' || !res || res.status !== 200 || res.type === 'opaque') return false;
  try {
    const u = new URL(req.url);
    return u.origin === self.location.origin && u.hostname !== 'vehicle.coppersguide.co.uk';
  } catch { return false; }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  let url;
  try { url = new URL(req.url); } catch { return; }
  // Never touch non-GET, cross-origin, or the vehicle-check host.
  if (req.method !== 'GET' || url.origin !== self.location.origin ||
      url.hostname === 'vehicle.coppersguide.co.uk') return;

  const isNav = req.mode === 'navigate' || req.destination === 'document' ||
                url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  if (isNav) {
    // Network-first for HTML so installed users get fresh content; cache is the offline fallback.
    e.respondWith(
      fetch(req).then(res => {
        if (cacheable(req, res)) {
          const cp = res.clone();
          caches.open(C).then(c => c.put(req, cp));
        }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true })
        .then(r => r || caches.match('index.html')))
    );
    return;
  }
  // Cache-first for static assets (icons, manifest).
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (cacheable(req, res)) {
        const cp = res.clone();
        caches.open(C).then(c => c.put(req, cp));
      }
      return res;
    }))
  );
});
