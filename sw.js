// Service worker: igra se može instalirati na telefon i brže se otvara.
// Uvek prvo pita mrežu (da odmah dobiješ najnoviju verziju), a sačuvanu kopiju koristi samo bez interneta.
// `cache: 'no-cache'`: browser mora da proveri kod servera i fajlove iz svog HTTP keša (GitHub Pages ih
// drži 10 min) — inače bi se posle objave pomešali stari i novi moduli (prazna stranica).
const CACHE = 'ludnica-v2';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  // Stranica se čuva pod jednim ključem ('./'), a ne po jedna za svaki link sobe (?room=ABCD).
  const navigate = request.mode === 'navigate';
  const key = navigate ? pageKey(request.url) : request;
  event.respondWith(
    fetch(request, { cache: 'no-cache' })
      .then((response) => {
        if (response.ok && (!navigate || response.type === 'basic')) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {}));
        }
        return response;
      })
      .catch(() => caches.match(key, { ignoreSearch: navigate })),
  );
});

function pageKey(href) {
  const url = new URL(href);
  url.search = '';
  url.hash = '';
  const scope = self.registration.scope;
  return url.href === `${scope}index.html` ? scope : url.href;
}
