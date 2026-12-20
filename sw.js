/* Saves the site and its pictures on the phone (Dec 19, 2026, speed work).
   - Pages (.html): always asked fresh from GitHub first (so updates show on the next open, no 10-minute wait);
     the saved copy is used only when the network is down or slow.
   - Code, styles and the site's own pictures: shown from the saved copy at once, and refreshed in the background.
   - Item photos on Google (lh3.googleusercontent.com): saved after the first view, then shown from the phone.
   - Calls to the Google script (item data, Grab It, offers) are never touched. */
var VER = '2026.12.19-2358', SITE = 'ms-site-' + VER, PICS = 'ms-pics';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== SITE && k !== PICS; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
function put(cache, req, res) { if (res && (res.ok || res.type === 'opaque')) caches.open(cache).then(function (c) { c.put(req, res); }); }
self.addEventListener('fetch', function (e) {
  var req = e.request; if (req.method !== 'GET') return;
  var u = new URL(req.url);
  if (u.hostname === 'lh3.googleusercontent.com') {
    e.respondWith(caches.open(PICS).then(function (c) { return c.match(req.url).then(function (hit) {
      return hit || fetch(new Request(req.url, { mode: 'cors' })).catch(function () { return fetch(req); }).then(function (res) { put(PICS, req.url, res.clone()); return res; });
    }); }));
    return;
  }
  if (u.origin !== self.location.origin) return;
  var page = req.mode === 'navigate' || /\.html?$/.test(u.pathname) || u.pathname.slice(-1) === '/';
  if (page) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(function (res) { put(SITE, req, res.clone()); return res; })
      .catch(function () { return caches.match(req, { ignoreSearch: true }); }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) {
    var net = fetch(req).then(function (res) { put(SITE, req, res.clone()); return res; });
    return hit || net;
  }));
});
