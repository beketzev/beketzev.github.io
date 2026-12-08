// בקצב שלי – the app's offline cache. Everything is stored on install. A page (the small entry page of the app, a game or the board)
// is taken from the network when there is one, so a new version arrives, and from the cache when there is none or it is slow.
// The encrypted app files are named by their content, so a cached copy is always the right one.
var VERSION = 'b0e836b3b7';
var CACHE = 'bk-' + VERSION;
var FILES = ["./", "index.html", "board.html", "forest.html", "jungle.html", "miaomi.html", "reader.html", "tower.html", "board-f857679d34.bin", "board.webmanifest", "forest-bc076c06d6.bin", "icons/apple-touch-icon.png", "icons/board-192.png", "icons/board-512.png", "icons/board-apple-touch-icon.png", "icons/board-maskable-512.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/sc-forest.png", "icons/sc-jungle.png", "icons/sc-miaomi.png", "icons/sc-reader.png", "icons/sc-tower.png", "index-c5e61df025.bin", "inflate.js", "jungle-15a009b242.bin", "manifest.webmanifest", "miaomi-c15df7a595.bin", "reader-431a286b66.bin", "tower-a15e6da997.bin"];
var PAGES = ["index.html", "tower.html", "reader.html", "jungle.html", "miaomi.html", "forest.html", "board.html"];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE)
    .then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })); })
    .then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys()
    .then(function (keys) { return Promise.all(keys.filter(function (k) { return k.indexOf('bk-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); })
    .then(function () { return caches.open(CACHE); })   // drop any voice index or recording an older version kept
    .then(function (c) { return c.keys().then(function (ks) { return Promise.all(ks.filter(function (r) { return /\/audio\//.test(new URL(r.url).pathname); }).map(function (r) { return c.delete(r); })); }); })
    .then(function () { return self.clients.claim(); }));
});
function pageOf(url) {
  var p = url.pathname.split('/').pop() || 'index.html';
  return PAGES.indexOf(p) >= 0 ? p : '';
}
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/\/audio\/index[^/]*\.json$/.test(url.pathname)) return;   // the voice index always comes fresh from the network, never from this cache
  var page = pageOf(url);
  e.respondWith(caches.open(CACHE).then(function (c) {
    if (page) {   // a page: the network first (up to 3.5 seconds), else the cached copy
      var cached = function () { return c.match(page).then(function (hit) { return hit || c.match('index.html'); }); };
      return new Promise(function (done) {
        var settled = false, t = setTimeout(function () { cached().then(function (hit) { if (hit && !settled) { settled = true; done(hit); } }); }, 3500);
        fetch(req).then(function (res) {
          if (res && res.ok) c.put(page, res.clone());
          if (!settled) { settled = true; clearTimeout(t); done(res); }
        }).catch(function () {
          cached().then(function (hit) { if (!settled) { settled = true; clearTimeout(t); done(hit || Response.error()); } });
        });
      });
    }
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      return hit || fetch(req).then(function (res) { if (res && res.ok && res.type === 'basic') c.put(req, res.clone()); return res; });
    });
  }));
});
// the app asks whether everything is stored for offline use
self.addEventListener('message', function (e) {
  if (!e.data || e.data.type !== 'status') return;
  var port = e.ports && e.ports[0];
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.keys(); }).then(function (keys) {
    var msg = { version: VERSION, cached: keys.length, total: FILES.length };
    if (port) port.postMessage(msg); else if (e.source) e.source.postMessage(msg);
  }));
});
