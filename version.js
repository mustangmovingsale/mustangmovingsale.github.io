/* Site version (Dec 19, 2026). The number lives in index.html (<meta name="site-version">), which phones always
   fetch fresh, so it shows the code this phone actually loaded. stamp.sh sets it on every deploy.
   Shown only on the landing page (the front of the house), and only after everything is done loading:
   the item data, the page, then the other pages, their code and the list pictures, which load in the background
   right after the page opens (like the Mazatlán dashboard). Also turns on sw.js, which keeps all of it on the phone. */
(function () {
  var VER = (document.querySelector('meta[name="site-version"]') || {}).content || '';
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
  function label() {
    var m = VER.match(/^(\d+)\.(\d+)\.(\d+)-(\d\d)(\d\d)$/); if (!m) return 'Version ' + VER;
    var h = +m[4], ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12;
    return 'Version ' + (+m[2]) + '/' + (+m[3]) + ' ' + h + ':' + m[5] + ' ' + ap;
  }
  // Dec 19: "Loading…" shows at the bottom from the start; the version replaces it only when everything is done.
  var el = null;
  function slot() {
    if (el) return el;
    var st = document.createElement('style'); st.textContent = '.site-ver{text-align:center;font:600 12px Inter,system-ui,sans-serif;color:#2E5185;padding:14px 0 calc(14px + env(safe-area-inset-bottom))}.site-ver.wait{color:#7A4E0A}body:not(.outside) .site-ver{display:none}';
    document.head.appendChild(st);
    el = document.createElement('div'); el.className = 'site-ver wait'; el.textContent = '⏳ Loading…'; document.body.appendChild(el); return el;
  }
  function show() { var e = slot(); e.className = 'site-ver'; e.textContent = label(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', slot); else slot();
  // Background loading: the other pages and their code, then the pictures the lists show first.
  function pagesAndCode() {
    return Promise.all(['house.html', 'fb.html', 'guide.html'].map(function (u) {
      return fetch(u).then(function (r) { return r.text(); }).then(function (t) {
        var refs = []; t.replace(/(?:src|href)="([^"#:]+\.(?:js|css)(?:\?[^"]*)?)"/g, function (_, x) { refs.push(x); });
        return Promise.all(refs.map(function (x) { return fetch(x).catch(function () {}); }));
      }).catch(function () {});
    }));
  }
  function pictures() {
    var V = window.V; if (!V || !window.phSz || !matchMedia('(max-width:760px)').matches) return Promise.resolve(); // phones only (small copies)
    var seen = {}, urls = [];
    V.items.forEach(function (i) { if (i.kind !== 'fixture' && i.status !== 'Sold' && i.status !== 'Hidden' && i.photos[0]) { var u = phSz(i.photos[0], 400); if (!seen[u]) { seen[u] = 1; urls.push(u); } } });
    var k = 0;
    function next() { if (k >= urls.length) return Promise.resolve(); var u = urls[k++]; return new Promise(function (res) { var im = new Image(); im.onload = im.onerror = res; im.src = u; }).then(next); }
    return Promise.all([next(), next(), next(), next()]);
  }
  function whenData() { return new Promise(function (res) { (function wait() { if (window.V) res(); else setTimeout(wait, 100); })(); }); }
  function whenLoaded() { return document.readyState === 'complete' ? Promise.resolve() : new Promise(function (res) { addEventListener('load', res); }); }
  var guard = new Promise(function (res) { setTimeout(res, 60000); }); // never wait forever
  Promise.race([Promise.all([whenLoaded(), whenData()]).then(pagesAndCode).then(pictures), guard]).then(show, show);
})();
