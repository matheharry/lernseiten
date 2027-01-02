/* Service Worker: Lernseiten offline verfuegbar machen.
   Netzwerk zuerst; wenn das Netz fehlt, kommt die Antwort aus dem Zwischenspeicher. */

var CACHE = 'lernseiten-v2';
var CORE = ['./', './index.html', './urkunde.js'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(CORE).catch(function () {});
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) { return key !== CACHE; }).map(function (key) {
        return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  var sameOrigin = url.origin === self.location.origin;
  var isCloudinary = url.hostname === 'res.cloudinary.com';
  if (!sameOrigin && !isCloudinary) return;
  if (sameOrigin && url.pathname.slice(-'/sw.js'.length) === '/sw.js') return;

  event.respondWith(
    caches.open(CACHE).then(function (cache) {
      return fetch(req).then(function (res) {
        if (res && (res.ok || res.type === 'opaque')) {
          cache.put(req, res.clone()).catch(function () {});
        }
        return res;
      }).catch(function () {
        return cache.match(req, { ignoreSearch: true }).then(function (cached) {
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return cache.match('./index.html').then(function (fallback) {
              if (fallback) return fallback;
              return new Response('Offline und nicht im Zwischenspeicher.', {
                status: 503,
                headers: { 'Content-Type': 'text/plain; charset=utf-8' }
              });
            });
          }
          return new Response('Offline und nicht im Zwischenspeicher.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
        });
      });
    })
  );
});
