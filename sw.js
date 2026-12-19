/* Offline support: app files are cached; data.gov.il lookups always go to the network. */
const CACHE = 'carcare-v12';
const LIB = 'carcare-lib-three-0.160.0';   // the 3D library never changes for a given version: kept across app updates
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'data.js', 'icon.svg', 'manifest.webmanifest', 'parts-info.js', 'model3d.js', 'body3d.js', 'custombody.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== LIB).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.hostname === 'cdn.jsdelivr.net') {
    // versioned 3D library: cache first so the 3D tab works offline after the first visit
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(LIB).then(c => c.put(e.request, copy)); } return r; })));
    return;
  }
  if (url.origin !== location.origin) return;
  // versioned app files (?v=N) never change: serve from the cache straight away
  if (/[?&]v=\d+/.test(url.search)) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })));
    return;
  }
  // network first so updates show up, cache as fallback when offline
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
