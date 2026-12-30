// Service worker: guarda la app para que abra sin señal en el campo.
const CACHE = 'cyglagunes-v11';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest'])));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

const save = (req, res) => {
  if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
  return res;
};

self.addEventListener('fetch', (e) => {
  // Lo externo (mapas, clima, servidor) va directo: no se guarda y lo rigen los permisos de la página.
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    // Con señal abre la versión nueva; si no responde en 3 segundos, abre la guardada.
    e.respondWith((async () => {
      const net = fetch(e.request).then((res) => save(e.request, res));
      net.catch(() => {});
      const saved = (await caches.match(e.request)) || (await caches.match('./index.html'));
      if (!saved) return net;
      return Promise.race([net.catch(() => saved), new Promise((ok) => setTimeout(() => ok(saved), 3000))]);
    })());
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => {
    const net = fetch(e.request).then((res) => save(e.request, res));
    if (hit) { net.catch(() => {}); return hit; }
    return net;
  }));
});
