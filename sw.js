// Rede primeiro, com limite de tempo; sem sinal na academia, abre a cópia salva.
const CACHE = 'triade-v7';
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'src/app.js', 'src/activities.js', 'src/art.js', 'src/cloud.js', 'src/dom.js', 'src/format.js', 'src/hc.js',
  'src/muse.js', 'src/plan.js', 'src/store.js', 'src/training.js', 'src/views/body.js', 'src/views/checkin.js', 'src/views/history.js', 'src/views/log.js',
  'src/views/settings.js', 'src/views/today.js',
];
const TIMEOUT = 2500;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('triade-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function respond(request) {
  const cache = await caches.open(CACHE);
  const network = fetch(request).then((res) => {
    if (res.ok) cache.put(request, res.clone());
    return res;
  });
  network.catch(() => {});
  const cached = await cache.match(request, { ignoreSearch: true });
  if (!cached) return network;
  const late = new Promise((resolve) => setTimeout(resolve, TIMEOUT, cached));
  return Promise.race([network, late]).catch(() => cached);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method === 'GET' && new URL(request.url).origin === location.origin) event.respondWith(respond(request));
});
