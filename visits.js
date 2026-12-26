/* Visits tracking (Dec 20, 2026), modeled on the Mazatlán Dashboard's usage tracking (p_usage).
   Silent for everyone: one visit = the site opened until 30 min without use. Records start and last activity,
   phone/computer + phone type, which page (sale page, House list, More Items list), the places used and how long
   on each, items opened (and how long on each), photos, searches, and what buyers did (Grab It, offers,
   favorites, bundles, requests, messages, links out to Facebook/Vinted). Sent to the Google script 10 s after
   opening and whenever the page is hidden or closed (same visit id = same row, updated).
   Never sent: any device that has been signed in as admin, test copies and automated browsers.
   Dec 20 (later): TRACK EVERYTHING — every tap (by what the button/link says), every link out to another site
   (with how long they were away before coming back, e.g. on CLZ), every download, fields filled in (never what
   was typed), and a step-by-step timeline of the whole visit (v.ev).
   The admin side reads it on the Admin page (📊 Visits tab). */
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
    v = { id: 'v' + now.toString(36) + Math.random().toString(36).slice(2, 10), st: now, en: now, sec: {}, act: {}, tm: {}, it: {}, itm: {}, q: [], ev: [] };
    cur.at = cur.k ? now : 0; sentSig = ''; store();
  }
  function touch() { if (!v) return; var now = Date.now(); if (now - v.en > GAP) { fresh(); return; } v.en = now; }
  function bump(bag, k, n) { if (!v || !k) return; touch(); v[bag][k] = (v[bag][k] || 0) + (n || 1); store(); }
  // Step-by-step timeline: [seconds since the visit started, what happened]. Capped so a cell stays small.
  function ev(txt) { if (!v || !txt) return; if (!v.ev) v.ev = []; if (v.ev.length >= 400) return; v.ev.push([Math.max(0, Math.round((Date.now() - v.st) / 1000)), String(txt).replace(/\s+/g, ' ').trim().slice(0, 70)]); store(); }
  function label(t) {
    var d = t.dataset || {}, s = d.vis || t.getAttribute('aria-label') || (t.innerText || t.textContent || '').trim() || t.getAttribute('title') || t.getAttribute('alt') || t.getAttribute('placeholder') || t.name || t.id || t.tagName.toLowerCase();
    return String(s).replace(/\s+/g, ' ').trim().slice(0, 50);
  }
  function host(h) { try { return new URL(h, location.href).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  var away = null, outClick = null;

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
    if (k !== cur.k) { bump('sec', k); ev('→ ' + k + (k === 'item' && openItemId ? ' #' + openItemId : '')); }
    cur.k = k; cur.at = now; cur.item = k === 'item' ? openItemId : '';
    touch(); store();
  }
  function send(beacon) {
    if (!v || off() || typeof SITE === 'undefined' || (!SITE.API_URL && !(window.Api && Api.demo))) return;
    var sig = [v.id, v.en, JSON.stringify(v.sec), JSON.stringify(v.act), JSON.stringify(v.tm), JSON.stringify(v.it), v.q.join('/'), (v.ev || []).length].join('|');
    if (sig === sentSig) return; sentSig = sig;
    var p = { id: v.id, dev: (typeof deviceId === 'function' ? deviceId() : ''), st: v.st, en: v.en, sec: v.sec, act: v.act, tm: v.tm, it: v.it, itm: v.itm, q: v.q, ev: v.ev || [],
      dv: dv(), os: os(), lang: (navigator.language || 'en').slice(0, 2) === 'es' ? 'es' : 'en', pg: PAGE };
    if (window.Api && Api.demo) { Api.quiet('visit', p); return; }
    try { fetch(SITE.API_URL, { method: 'POST', keepalive: !!beacon, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'visit', args: p }) }).catch(function () {}); } catch (e) {}
  }

  // Hooks the sale page calls (rooms.js): which sheet is open, items opened, searches.
  function item(id) { openItemId = String(id); sheetKind = 'item'; bump('it', openItemId); setTimeout(tick, 0); }
  function sheet(kind) { sheetKind = kind; setTimeout(tick, 0); }
  // Dec 26: how many results each search returned rides along with its words: "pewter|=12" (no new column needed).
  // The pages report the count as they draw results, before or after the search itself is recorded.
  var lastQ = { q: '', at: 0 }, found = { q: '', n: 0 };
  function clean(q) { return String(q || '').replace(/\s+/g, ' ').trim().slice(0, 50).trim(); }
  function bare(s) { return String(s || '').replace(/\|=\d+$/, ''); }
  function hits(q, n) { found = { q: clean(q).toLowerCase(), n: n }; stamp(); }
  function stamp() {
    var k = v && v.q ? v.q.length - 1 : -1; if (k < 0 || !found.q || bare(v.q[k]).toLowerCase() !== found.q) return;
    var w = bare(v.q[k]) + '|=' + found.n; if (v.q[k] === w) return; v.q[k] = w;
    for (var i = (v.ev || []).length - 1; i >= 0; i--) if (v.ev[i][1].indexOf('searched “' + bare(w) + '”') === 0) { v.ev[i][1] = 'searched “' + bare(w) + '” (' + found.n + ' found)'; break; }
    store();
  }
  function search(q) {
    q = clean(q); if (!q || !v) return;
    if (q.toLowerCase() === lastQ.q && Date.now() - lastQ.at < 10000) return; // one search reported twice (phone box, then the comic box)
    lastQ = { q: q.toLowerCase(), at: Date.now() };
    v.q.push(q); if (v.q.length > 15) v.q.shift(); bump('act', 'search'); ev('searched “' + q + '”'); stamp();
  }
  // Dec 26: boxes that filter while typing (House list, More Items list, the comic box) count too: once typing
  // stops for 3 s, the box is left, or the page closes. Typing on ("chi", then "china") stays one search.
  var tq = { el: null, t: 0, last: '' };
  function typed() {
    clearTimeout(tq.t); if (!tq.el || !v) return;
    var q = clean(tq.el.value), was = tq.last; tq.last = q;
    if (q.length < 2 || q.toLowerCase() === was.toLowerCase()) return;
    if (was.length >= 2 && q.toLowerCase().indexOf(was.toLowerCase()) === 0 && bare(v.q[v.q.length - 1]) === was) { v.q[v.q.length - 1] = q; ev('searched “' + q + '”'); stamp(); return; }
    search(q);
  }
  function act(k) { bump('act', k); ev(k); }

  // What buyers did: every call to the Google script that a buyer starts.
  var ACT = { grab: 'grab', offer: 'offer', raise: 'raise', request: 'request', message: 'message', lookup: 'lookup' };
  function wrapApi() {
    if (!window.Api || Api.__vis) return; Api.__vis = 1;
    var c = Api.call;
    Api.call = function (action, args) {
      if (ACT[action]) ev('sent: ' + action + (args && args.itemIds ? ' (' + args.itemIds.length + ' item' + (args.itemIds.length === 1 ? '' : 's') + ')' : args && args.itemId ? ' #' + args.itemId : ''));
      if (ACT[action]) bump('act', action === 'offer' && args && args.bulk ? 'bulkOffer' : action === 'offer' && args && args.itemIds && args.itemIds.length > 1 ? 'bundleOffer' : ACT[action]);
      return c.apply(this, arguments);
    };
  }
  function boot() {
    try { v = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { v = null; }
    if (!v || !v.id || Date.now() - (v.en || 0) > GAP) fresh(); else touch();
    ['it', 'itm', 'q', 'ev'].forEach(function (k) { if (!v[k]) v[k] = (k === 'q' || k === 'ev') ? [] : {}; });
    wrapApi();
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('a,button,[role=button],summary,label,input,select,[data-id],[onclick],img');
      if (t) {
        var d = t.dataset || {}, h = t.tagName === 'A' ? (t.getAttribute('href') || '') : '', hs = h ? host(h) : '';
        var external = hs && hs !== location.hostname.replace(/^www\./, '');
        var dl = t.tagName === 'A' && (t.hasAttribute('download') || /\.(pdf|csv|zip|jpe?g|png)(\?|$)/i.test(h));
        if (d.bundle || d.addbundle) bump('act', 'bundleAdd');
        if (d.fav) bump('act', 'favorite');
        if (/facebook\.com/.test(h)) bump('act', 'toFacebook');
        if (/vinted\./.test(h)) bump('act', 'toVinted');
        if (/clz\.com/.test(h)) bump('act', 'toCLZ');
        if (d.pdfdl) bump('act', 'comicPdf');
        if (t.id === 'qrBtn' || d.pvqr) bump('act', 'qr');
        if (t.id === 'overBtn') bump('act', 'wholeProperty');
        if (dl) { bump('act', 'download'); ev('downloaded: ' + (t.getAttribute('download') || h.split('/').pop())); }
        else if (external) { bump('act', 'out:' + hs.slice(0, 34)); ev('left for ' + hs + ' (' + label(t) + ')'); outClick = { h: hs, at: Date.now() }; }
        else if (!(t.tagName === 'INPUT' && /^(text|search|email|tel|number)$/i.test(t.type))) ev('tapped: ' + label(t));
        if (!dl && !external) bump('act', 'taps');
      }
      setTimeout(tick, 0);
    }, true);
    // Fields filled in (only the field's name, never what was typed).
    document.addEventListener('change', function (e) {
      var t = e.target; if (!t || !/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
      if (t.tagName === 'SELECT') ev('picked “' + String((t.options[t.selectedIndex] || {}).text || '').slice(0, 30) + '” in ' + label(t));
      else if (/checkbox|radio/i.test(t.type)) ev((t.checked ? 'checked ' : 'unchecked ') + label(t.closest('label') || t));
      else if (/file/i.test(t.type)) ev('added ' + (t.files ? t.files.length : 0) + ' picture(s)');
      else ev('filled in ' + (t.getAttribute('aria-label') || t.placeholder || t.name || t.id || 'a field'));
    }, true);
    function typeBox(e, now) {
      var t = e.target; if (!t || (t.id !== 'q' && t.id !== 'boxQ')) return;
      if (tq.el !== t) { tq.el = t; tq.last = ''; }
      clearTimeout(tq.t); if (now) typed(); else tq.t = setTimeout(typed, 3000);
    }
    document.addEventListener('input', function (e) { typeBox(e, false); }, true);
    document.addEventListener('change', function (e) { typeBox(e, true); }, true);
    var last = 0;
    window.addEventListener('scroll', function () { var n = Date.now(); if (n - last > 5000) { last = n; tick(); } }, { passive: true });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        typed(); tick(); cur.at = 0;
        if (outClick && Date.now() - outClick.at < 8000) away = { h: outClick.h, at: Date.now() }; else { away = { h: '', at: Date.now() }; ev('left the site tab'); }
        outClick = null; store(); send(true);
      } else {
        // Time away (e.g., browsing the comics on CLZ) counts toward this visit when they come back within 2 hours.
        if (away && v) {
          var gone = Date.now() - away.at;
          if (gone < 2 * 3600000) {
            if (away.h) { var k = 'away:' + away.h.slice(0, 33); v.tm[k] = Math.round(((v.tm[k] || 0) + gone / 1000) * 10) / 10; v.sec[k] = (v.sec[k] || 0) + 1; }
            ev('came back' + (away.h ? ' from ' + away.h : '') + ' after ' + (gone < 60000 ? Math.round(gone / 1000) + ' s' : Math.round(gone / 6000) / 10 + ' min'));
            v.en = Date.now(); store();
          }
          away = null;
        }
        cur.at = Date.now(); if (v && Date.now() - v.en > GAP) { fresh(); setTimeout(send, 10000); }
      }
    });
    window.addEventListener('pagehide', function () { typed(); tick(); cur.at = 0; store(); send(true); });
    // Page changes that happen without a tap on the new place (going inside, rooms opening, the phone view).
    try { var mo = new MutationObserver(function () { setTimeout(tick, 0); }); mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      ['floorPage', 'phoneView', 'entrance'].forEach(function (id) { var el = document.getElementById(id); if (el) mo.observe(el, { attributes: true, attributeFilter: ['hidden'] }); }); } catch (e) {}
    if (!v.ev.length && document.referrer && host(document.referrer) && host(document.referrer) !== location.hostname) bump('act', 'from:' + host(document.referrer).slice(0, 33));
    if (!v.ev.length) ev('opened ' + ({ house: 'House list', more: 'More Items list', guide: 'Guide' }[PAGE] || 'the sale site') + (document.referrer && host(document.referrer) !== location.hostname ? ' from ' + host(document.referrer) : ''));
    setTimeout(tick, 1500);
    setTimeout(send, 10000);
    setInterval(function () { if (document.visibilityState === 'visible') { tick(); send(); } }, 60000); // Dec 20: every minute, for the admin's live view
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  return { item: item, sheet: sheet, search: search, hits: hits, act: act, send: send };
})();
