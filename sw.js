// Offline-first service worker with background refresh.
// First online visit stores a copy; later opens use the copy instantly (works offline)
// and quietly fetch a fresh one in the background, so updates arrive on the next open.
var VERSION = 'fullbody-v4';
var FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(VERSION).then(function(c){
      // cache:'reload' bypasses the browser's HTTP cache so we never store a stale copy
      return Promise.all(FILES.map(function(f){
        return fetch(new Request(f, {cache: 'reload'})).then(function(r){
          if (!r.ok) throw new Error('bad response for ' + f);
          return c.put(f, r);
        });
      }));
    }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== VERSION; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener('fetch', function(e){
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request, {ignoreSearch: true}).then(function(hit){
      var refresh = fetch(e.request.url, {cache: 'no-cache'}).then(function(r){
        if (r && r.ok) {
          var copy = r.clone();
          caches.open(VERSION).then(function(c){ c.put(e.request, copy); });
        }
        return r;
      }).catch(function(){ return null; });
      if (hit) { e.waitUntil(refresh); return hit; }
      return refresh.then(function(r){ return r || caches.match('./index.html'); });
    })
  );
});
