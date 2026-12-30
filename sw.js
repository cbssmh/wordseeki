// Offline cache. The saved copy is used first, so the app opens at once even on a weak signal.
// Bump CACHE on every deploy: the new files are downloaded in the background and used from the next open.
const PREFIX = 'wordseeki-';
const CACHE = PREFIX + 'v4';
const FILES = ['./', 'index.html', 'style.css', 'words.js', 'puzzle.js', 'app.js', 'manifest.webmanifest',
  'cat-grad.webp', 'cat-glasses.webp',
  'cat-chef.webp', 'cat-cream.webp', 'cat-butterfly.webp', 'cat-chick.webp',
  'peek.webp', 'peek-half.webp', 'peek-shut.webp',
  'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  // 'reload' skips the browser's HTTP cache, so old and new files are never mixed.
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE)
    .then(c => c.match(e.request, { ignoreSearch: true }))
    .then(hit => hit || fetch(e.request)));
});
