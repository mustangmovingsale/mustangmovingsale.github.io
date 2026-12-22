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
  // Dec 19: "Loading…" shows from the start; the version replaces it only when everything is done.
  // Phones: at the bottom. Computer (Dec 19, later): at the top, left of Sign out in the admin bar,
  // or left of the 🔑 Admin key when not signed in.
  var el = null, txt = '⏳ Loading…', wait = true;
  function slot() {
    if (el) return el;
    var st = document.createElement('style'); st.textContent = '.site-ver{text-align:center;font:600 12px Inter,system-ui,sans-serif;color:#2E5185;padding:14px 0 calc(14px + env(safe-area-inset-bottom))}.site-ver.wait{color:#7A4E0A}body:not(.outside) .site-ver{display:none}' +
      '.site-ver-top{font:700 14px Inter,system-ui,sans-serif;color:#2E5185;white-space:nowrap}.site-ver-top.wait{color:#7A4E0A}.ab .site-ver-top{color:#fff;margin-right:6px}.ab .site-ver-top.wait{color:#FFE08A}' +
      'body:not(.outside) .site-ver-top,body.ab-on header .site-ver-top{display:none}@media (min-width:761px){.site-ver{display:none}}@media (max-width:760px){.site-ver-top{display:none}}';
    document.head.appendChild(st);
    el = document.createElement('div'); document.body.appendChild(el); paint(); return el;
  }
  function paint() {
    if (el) { el.className = 'site-ver' + (wait ? ' wait' : ''); el.textContent = txt; }
    Array.prototype.forEach.call(document.querySelectorAll('.site-ver-top'), function (t) { t.className = 'site-ver-top' + (wait ? ' wait' : ''); t.textContent = txt; });
  }
  window.SiteVer = { paint: paint };
  function show() { txt = label(); wait = false; slot(); paint(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', slot); else slot();
  // Background loading: the other pages and their code, then the pictures the lists show first.
  function pagesAndCode() {
    return Promise.all(['house.html', 'fb.html', matchMedia('(max-width:760px)').matches ? 'guide.html' : 'guide-computer.html'].map(function (u) {
      return fetch(u).then(function (r) { return r.text(); }).then(function (t) {
        var refs = []; t.replace(/(?:src|href)="([^"#:]+\.(?:js|css)(?:\?[^"]*)?)"/g, function (_, x) { refs.push(x); });
        return Promise.all(refs.map(function (x) { return fetch(x).catch(function () {}); }));
      }).catch(function () {});
    }));
  }
  function pictures() {
    var V = window.V; if (!V || !window.phSz) return Promise.resolve(); // phones get small copies, computers the full pictures the lists show (Dec 20)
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
