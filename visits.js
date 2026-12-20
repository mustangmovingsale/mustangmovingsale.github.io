/* Visits tracking (Dec 20, 2026), modeled on the Mazatlán Dashboard's usage tracking (p_usage).
   Silent for everyone: one visit = the site opened until 30 min without use. Records start and last activity,
   phone/computer + phone type, which page (sale page, House list, More Items list), the places used and how long
   on each, items opened (and how long on each), photos, searches, and what buyers did (Grab It, offers,
   favorites, bundles, requests, messages, links out to Facebook/Vinted). Sent to the Google script 10 s after
   opening and whenever the page is hidden or closed (same visit id = same row, updated).
   Never sent: any device that has been signed in as admin, test copies and automated browsers.
   The admin side reads it on the Admin page (📊 Visits, in Who's who). */
var Visits = (function () {
  var GAP = 30 * 60000, IDLE_CAP = 5 * 60000, KEY = 'ms_visit';
  var PAGE = /house\.html/.test(location.pathname) ? 'house' : /fb\.html/.test(location.pathname) ? 'more' : /guide/.test(location.pathname) ? 'guide' : 'sale';
  var v = null, sentSig = '', cur = { k: '', at: 0, item: '' }, sheetKind = 'item', openItemId = '';

  function off() {
    try {
      if (localStorage.getItem('ms_pw') || sessionStorage.getItem('ms_pw')) localStorage.setItem('ms_admin_dev', '1');
      if (localStorage.getItem('ms_admin_dev')) return true;            // admin devices are never counted
      if (window.__visTest) return false;                                // local test runs only
      if (navigator.webdriver) return true;
      if (/bot|crawl|spider|preview|facebookexternalhit|WhatsApp|Headless|Lighthouse/i.test(navigator.userAgent || '')) return true;
    } catch (e) {}
    return false;
  }
  function os() {
    var u = navigator.userAgent || '';
    if (/Pixel/.test(u)) return 'Pixel';
    if (/Android/.test(u)) return 'Android';
    if (/iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) return 'iPad';
    if (/iPhone|iPod/.test(u)) return 'iPhone';
    if (/CrOS/.test(u)) return 'Chromebook';
    if (/Windows/.test(u)) return 'Windows';
    if (/Macintosh/.test(u)) return 'Mac';
    return /Linux/.test(u) ? 'Linux' : '';
  }
  function dv() { return Math.min(screen.width || 9999, window.innerWidth || 9999) <= 600 ? 'phone' : 'computer'; }
  function store() { try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function fresh() {
    var now = Date.now();
    v = { id: 'v' + now.toString(36) + Math.random().toString(36).slice(2, 10), st: now, en: now, sec: {}, act: {}, tm: {}, it: {}, itm: {}, q: [] };
    cur.at = cur.k ? now : 0; sentSig = ''; store();
  }
  function touch() { if (!v) return; var now = Date.now(); if (now - v.en > GAP) { fresh(); return; } v.en = now; }
  function bump(bag, k, n) { if (!v || !k) return; touch(); v[bag][k] = (v[bag][k] || 0) + (n || 1); store(); }

  // Where the visitor is right now.
  function dlgKey(t) {
    t = String(t || '');
    if (/^Grab It/.test(t)) return 'grab';
    if (/Whole-house/.test(t)) return 'bulkOffer';
    if (/offer/i.test(t)) return 'offer';
    if (/bundle/i.test(t)) return 'bundles';
    if (/offers and favorites/.test(t)) return 'mine';
    if (/Looking for something/.test(t)) return 'request';
    if (/Message us/.test(t)) return 'message';
    if (/favorites/i.test(t)) return 'favorites';
    if (/QR|share/i.test(t)) return 'qr';
    if (/Thank you|Got it/i.test(t)) return 'thanks';
    return 'dialog';
  }
  function place() {
    var ds = document.querySelectorAll('dialog[open]'), d = ds.length ? ds[ds.length - 1] : null;
    if (d) {
      if (d.classList.contains('fsv')) return 'photos';
      if (d.id === 'sheet') return sheetKind;
      if (d.id === 'dlg') return dlgKey((document.getElementById('dTitle') || {}).textContent);
      var h = d.querySelector('h1,h2,h3,b'); return dlgKey((h && h.textContent) || d.getAttribute('aria-label'));
    }
    if (PAGE === 'house') return 'houseList';
    if (PAGE === 'more') return 'moreList';
    if (PAGE === 'guide') return 'guide';
    if (document.body.classList.contains('outside')) return 'front';
    var pv = document.getElementById('phoneView'); if (pv && !pv.hidden) return 'phoneHome';
    if (window.room) return 'room_' + window.room;
    return 'map';
  }
  // Time: the place last used keeps collecting time while the page is used (max 5 min between uses).
  function tick() {
    var now = Date.now(), k = place();
    if (v && cur.k && cur.at) {
      var add = Math.min(now - cur.at, IDLE_CAP) / 1000;
      if (add > 0) {
        v.tm[cur.k] = Math.round(((v.tm[cur.k] || 0) + add) * 10) / 10;
        if (cur.k === 'item' && cur.item) v.itm[cur.item] = Math.round(((v.itm[cur.item] || 0) + add) * 10) / 10;
      }
    }
    if (k !== cur.k) bump('sec', k);
    cur.k = k; cur.at = now; cur.item = k === 'item' ? openItemId : '';
    touch(); store();
  }
  function send(beacon) {
    if (!v || off() || typeof SITE === 'undefined' || (!SITE.API_URL && !(window.Api && Api.demo))) return;
    var sig = [v.id, v.en, JSON.stringify(v.sec), JSON.stringify(v.act), JSON.stringify(v.tm), JSON.stringify(v.it), v.q.length].join('|');
    if (sig === sentSig) return; sentSig = sig;
    var p = { id: v.id, dev: (typeof deviceId === 'function' ? deviceId() : ''), st: v.st, en: v.en, sec: v.sec, act: v.act, tm: v.tm, it: v.it, itm: v.itm, q: v.q,
      dv: dv(), os: os(), lang: (navigator.language || 'en').slice(0, 2) === 'es' ? 'es' : 'en', pg: PAGE };
    if (window.Api && Api.demo) { Api.quiet('visit', p); return; }
    try { fetch(SITE.API_URL, { method: 'POST', keepalive: !!beacon, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'visit', args: p }) }).catch(function () {}); } catch (e) {}
  }

  // Hooks the sale page calls (rooms.js): which sheet is open, items opened, searches.
  function item(id) { openItemId = String(id); sheetKind = 'item'; bump('it', openItemId); setTimeout(tick, 0); }
  function sheet(kind) { sheetKind = kind; setTimeout(tick, 0); }
  function search(q) { q = String(q || '').trim().slice(0, 60); if (!q || !v) return; v.q.push(q); if (v.q.length > 15) v.q.shift(); bump('act', 'search'); }
  function act(k) { bump('act', k); }

  // What buyers did: every call to the Google script that a buyer starts.
  var ACT = { grab: 'grab', offer: 'offer', raise: 'raise', request: 'request', message: 'message', lookup: 'lookup' };
  function wrapApi() {
    if (!window.Api || Api.__vis) return; Api.__vis = 1;
    var c = Api.call;
    Api.call = function (action, args) {
      if (ACT[action]) bump('act', action === 'offer' && args && args.bulk ? 'bulkOffer' : action === 'offer' && args && args.itemIds && args.itemIds.length > 1 ? 'bundleOffer' : ACT[action]);
      return c.apply(this, arguments);
    };
  }
  function boot() {
    try { v = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { v = null; }
    if (!v || !v.id || Date.now() - (v.en || 0) > GAP) fresh(); else touch();
    ['it', 'itm', 'q'].forEach(function (k) { if (!v[k]) v[k] = k === 'q' ? [] : {}; });
    wrapApi();
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('a,button');
      if (t) {
        var d = t.dataset || {}, h = t.getAttribute('href') || '';
        if (d.bundle || d.addbundle) bump('act', 'bundleAdd');
        if (d.fav) bump('act', 'favorite');
        if (/facebook\.com/.test(h)) bump('act', 'toFacebook');
        if (/vinted\./.test(h)) bump('act', 'toVinted');
        if (t.id === 'qrBtn' || d.pvqr) bump('act', 'qr');
        if (t.id === 'overBtn') bump('act', 'wholeProperty');
      }
      setTimeout(tick, 0);
    }, true);
    var last = 0;
    window.addEventListener('scroll', function () { var n = Date.now(); if (n - last > 5000) { last = n; tick(); } }, { passive: true });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') { tick(); cur.at = 0; store(); send(true); }
      else { cur.at = Date.now(); if (v && Date.now() - v.en > GAP) { fresh(); setTimeout(send, 10000); } }
    });
    window.addEventListener('pagehide', function () { tick(); cur.at = 0; store(); send(true); });
    // Page changes that happen without a tap on the new place (going inside, rooms opening, the phone view).
    try { var mo = new MutationObserver(function () { setTimeout(tick, 0); }); mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      ['floorPage', 'phoneView', 'entrance'].forEach(function (id) { var el = document.getElementById(id); if (el) mo.observe(el, { attributes: true, attributeFilter: ['hidden'] }); }); } catch (e) {}
    setTimeout(tick, 1500);
    setTimeout(send, 10000);
    setInterval(function () { if (document.visibilityState === 'visible') send(); }, 120000); // long visits still show up
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  return { item: item, sheet: sheet, search: search, act: act, send: send };
})();
