const CACHE = 'pomo-v10';
const FONT_HOST = /fonts\.(googleapis|gstatic)\.com$/;
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'styles/base.css',
  'styles/hero.css',
  'styles/panels.css',
  'styles/drawer.css',
  'styles/player.css',
  'styles/library.css',
  'styles/effects.css',
  'styles/accessibility.css',
  'src/main.js',
  'src/core/config.js',
  'src/core/dom.js',
  'src/core/signal.js',
  'src/core/store.js',
  'src/core/util.js',
  'src/timer/attention.js',
  'src/timer/timer.js',
  'src/timer/wake-lock.js',
  'src/audio/ambient.js',
  'src/audio/bell.js',
  'src/audio/context.js',
  'src/audio/custom-track.js',
  'src/music/library.js',
  'src/music/player.js',
  'src/music/search.js',
  'src/music/sync.js',
  'src/music/video-box.js',
  'src/ui/effects.js',
  'src/ui/feedback.js',
  'src/ui/icons.js',
  'src/ui/notes.js',
  'src/ui/pip.js',
  'src/ui/settings.js',
  'src/ui/shortcuts.js',
  'src/ui/stats.js',
  'src/ui/tasks.js',
  'src/ui/undo.js',
  'src/ui/view.js',
  'assets/icons/icon.svg',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
];

async function store(request, response) {
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
}

async function networkFirst(request) {
  try {
    const target = request.mode === 'navigate' ? request.url : request;
    const response = await fetch(target, { cache: 'no-cache' });
    if (response.ok) store(request, response.clone());
    return response;
  } catch {
    return caches.match(request, { ignoreSearch: true });
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') store(request, response.clone());
  return response;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === location.origin) event.respondWith(networkFirst(request));
  else if (FONT_HOST.test(url.hostname)) event.respondWith(cacheFirst(request));
});
