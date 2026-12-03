/* SIGH-CG — Service Worker Offline-First (Cache-First)
   Simula o ambiente da Casa da Glória: após a 1ª visita, tudo funciona sem internet.
   Caminhos relativos ao escopo (./) para funcionar em subdiretório do GitHub Pages. */
const CACHE = 'sighcg-v1';
const ASSETS = ['./', './index.html', './styles.css', './app.js', './qrcode.js',
  './manifest.json', './icons/icon.svg', './icons/icon-192.svg', './icons/icon-512.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
      const copia = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copia));
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
