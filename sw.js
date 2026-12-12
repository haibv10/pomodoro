// Service worker: lưu sẵn file của trang để mở được khi không có mạng
const CACHE = 'pomo-v8';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'css/base.css', 'css/hero.css', 'css/panels.css', 'css/drawer.css', 'css/music.css',
  'js/main.js', 'js/store.js', 'js/timer.js', 'js/ui.js', 'js/audio.js', 'js/music.js', 'js/musicui.js', 'js/search.js', 'js/fx.js', 'js/pip.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// file của trang: lấy bản mới khi có mạng, dùng bản lưu khi offline; font: ưu tiên bản lưu
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) {
    e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; })));
  }
});
