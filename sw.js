const CACHE = 'pomo-a44fa699da47';
const NETWORK_TIMEOUT = 3000;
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
  'src/core/migrations.js',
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

function store(request, response, allowOpaque = false) {
  const usable = response.ok || (allowOpaque && response.type === 'opaque');
  if (!usable || response.status === 206 || response.redirected) return Promise.resolve();
  const copy = response.clone();
  return caches
    .open(CACHE)
    .then((cache) => cache.put(request, copy))
    .catch(() => {});
}

function revalidate(request) {
  const fresh =
    request.mode === 'navigate'
      ? new Request(request.url, { cache: 'no-cache', redirect: 'manual', credentials: request.credentials })
      : new Request(request, { cache: 'no-cache' });
  return fetch(fresh);
}

async function offlineResponse(request) {
  const cached = await caches.match(request, { ignoreSearch: true });
  if (cached) return cached;
  if (request.mode === 'navigate') {
    const shell = await caches.match('./');
    if (shell) return shell;
  }
  return Response.error();
}

function networkFirst(event) {
  const { request } = event;
  const network = revalidate(request);
  event.waitUntil(network.then((response) => store(request, response)).catch(() => {}));
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT, null));
  return Promise.race([network.catch(() => null), timeout]).then(async (response) => {
    if (response) return response;
    const cached = await caches.match(request, { ignoreSearch: true });
    return cached || network.catch(() => offlineResponse(request));
  });
}

function cacheFirst(event) {
  const { request } = event;
  const result = caches.match(request).then(async (cached) => {
    if (cached) return { response: cached, saving: null };
    const response = await fetch(request);
    return { response, saving: store(request, response, true) };
  });
  event.waitUntil(result.then(({ saving }) => saving).catch(() => {}));
  return result.then(({ response }) => response);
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
  if (url.origin === location.origin) event.respondWith(networkFirst(event));
  else if (FONT_HOST.test(url.hostname)) event.respondWith(cacheFirst(event));
});
