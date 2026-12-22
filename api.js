/* Talks to the Google script, or runs a self-contained demo when no script address is set. */
var SITE = {
  // Filled in at setup: the Google Apps Script web app address on Debbie's account.
  API_URL: 'https://script.google.com/macros/s/AKfycbwpP_YNuhfX3mQIroBCy4Uz9aytHPBNbU4iWgnHAB26BQ1BOPShxEZlrdAeDPcbjnok0w/exec',
  TITLE: 'Shop Our House',
  SUBTITLE: 'Richard & Debbie are moving to Mazatlán',
  PICKUP: 'Pickup by appointment in Mustang, OK (near SW 54th & Cemetery Rd)',
  // Google Photos picker (Add a lot): the OAuth Client ID from the one-time setup on Debbie's Google account.
  GOOGLE_CLIENT_ID: '205191138982-9iad3oau4s4i21ges65s7lh8dp8inmme.apps.googleusercontent.com'
};

var Api = (function () {
  var demo = !SITE.API_URL || /[?&]demo/.test(location.search);

  function demoDb() {
    var db = null;
    try { db = JSON.parse(localStorage.getItem('ms_demo_db4') || 'null'); } catch (e) {}
    if (!db) { db = Sale.empty(); seed(db); save(db); }
    if (Sale.migrate(db)) save(db);
    return db;
  }
  function save(db) { try { localStorage.setItem('ms_demo_db4', JSON.stringify(db)); } catch (e) {} }
  function seed(db) {
    var DAY = 86400000, now = Date.now(), old = now - 20 * DAY, A = Sale.adminActions, B = Sale.buyerActions;
    // Angel shelf: one display photo with 18 tap spots (sample names and prices).
    var d = A.addDisplay(db, { room: 'Living room', title: 'Angel display shelves (left)', photo: 'photos/angel-shelf.jpg' }, old).id;
    var ANG = [["Garden angel with flower pot", 18, 18.12, 20.27], ["Angel in red with mandolin", 25, 27.5, 20.27], ["Little angel with horn", 15, 38.25, 20.27], ["Angel with tambourine", 22, 49.69, 20.27], ["Angel with rose bouquet", 28, 60.62, 20.27], ["Angel in blue-and-white gown", 24, 71.56, 20.27], ["White porcelain angel", 20, 14.38, 43.24], ["Angel playing the flute", 22, 26.25, 43.24], ["Angel with lute", 24, 38.44, 43.24], ["Angel with horn in yellow", 20, 49.38, 43.24], ["Reclining angel with dove", 26, 60.94, 43.24], ["Praying angel in cream", 18, 72.5, 43.24], ["Christmas angel with holly", 22, 12.81, 70.27], ["Angel with harp", 28, 25.0, 70.27], ["Dancing angel in blue", 24, 37.19, 70.27], ["Angel with poinsettias", 22, 50.0, 70.27], ["Angel holding a baby", 30, 61.25, 70.27], ["Holiday angel with garland", 22, 76.25, 70.27]];
    ANG.forEach(function (r, k) {
      var id = A.addItem(db, { room: 'Living room', name: 'Sample: ' + r[0], price: r[1], collection: "Dillard's angels", photos: ['photos/angel-' + (k + 1) + '.jpg'], labels: ['Front'],
        story: "Most of our angels came from Dillard's.", details: 'Hand-painted angel figurine. Size and condition notes go here.' }, k > 15 ? now - DAY : old).id;
      A.placeSpot(db, { itemId: id, displayId: d, x: r[2], y: r[3] });
    });
    // Furniture from the floor plan (sample prices).
    var F = [
      ['Living room', 'Carved LED-lit entertainment wall unit', '', ['photos/living-room-entertainment-center.jpg'], ['Front'], 'Arched carved bridge and center shelf expand or contract to fit different TV sizes. Two glass-door curio towers with cabinets below, rounded corner shelves that bolt to the towers. Black glass TV stand included.', ''],
      ['Living room', 'Lighted curio display cabinet', 350, ['photos/living-room-curio-cabinet.jpg'], ['Lights on'], 'Oak frame, curved glass sides, two etched-glass doors, glass shelves, lights at the top.', ''],
      ['Living room', 'Wooden wall display shelf (18 cubbies)', 85, ['photos/living-room-display-shelf-right.jpg'], ['Front'], 'Turned spindle dividers, arched top rail. Shown with angels; the angels are sold separately.', ''],
      ['Dining', 'Ornate marble-top buffet with lighted glass cabinets', '', ['photos/dining-marble-top-buffet.jpg'], ['Front'], 'Dark marble top, two drawers, center doors with a brass medallion, glass side cabinets that light up.', ''],
      ['Garage', 'Thomasville china cabinet', 450, ['photos/garage-thomasville-china-cabinet.jpg', 'photos/garage-thomasville-china-cabinet-open.jpg'], ['Doors closed', 'Doors open'], 'Carved oak, glass doors and shelves, drawer and cabinet below.', ''],
      ['Guest suite', 'Oval-back accent armchair', 140, ['photos/armchair-oval-back.jpg'], ['Front'], 'Carved wood frame, gold damask upholstery, nailhead trim, padded arms.', 'Oval-back armchairs'],
      ['Office', 'Oval-back accent armchair', 140, ['photos/armchair-oval-back.jpg'], ['Front'], 'Carved wood frame, gold damask upholstery, nailhead trim, padded arms.', 'Oval-back armchairs'],
      ['Primary bedroom', '5-shelf bookcase', 35, ['photos/bookcase-5-shelf.jpg'], ['Front'], 'Oak wood-grain finish.', '5-shelf bookcases'],
      ['Garage', '5-shelf bookcase', 35, ['photos/bookcase-5-shelf.jpg'], ['Front'], 'Oak wood-grain finish.', '5-shelf bookcases']
    ];
    var CUT = ['cut/ent.webp', 'cut/curio.webp', 'cut/wall-shelf.webp', 'cut/buffet.webp', 'cut/china.webp', 'cut/armchair.webp', 'cut/armchair.webp', 'cut/bookcase.webp', 'cut/bookcase.webp'];
    var SIZE = [[96, 22, 86], [40, 16, 78], [44, 7, 30], [60, 20, 40], [48, 17, 80], [27, 26, 40], [27, 26, 40], [30, 12, 71], [30, 12, 71]];
    var fur = F.map(function (r, k) { return A.addItem(db, { room: r[0], name: r[1], price: r[2], photos: r[3], labels: r[4], details: r[5], collection: r[6], cut: CUT[k],
      shelf: k === 1 || k === 7, w: SIZE[k][0], d: SIZE[k][1], h: SIZE[k][2] }, old).id; });
    // Sales floors: where each piece sits (center x/y and height, % of the room picture).
    var P = [['F:LR', 41.6, 63, 44], ['F:LR', 61, 46.2, 40.5], ['F:LR', 75, 41, 18], ['F:KD', 42, 61, 34], ['F:G', 36, 55, 56], ['F:GS', 40, 60, 34], ['F:O', 40, 62, 34], ['F:M', 37, 57, 46], ['F:G', 49.5, 60, 44]];
    fur.forEach(function (id, k) { A.place(db, { itemId: id, host: P[k][0], x: P[k][1], y: P[k][2], h: P[k][3], z: k }); });
    // Treasure boxes (rules 82-88).
    A.addItem(db, { room: 'Office', kind: 'box', name: 'Comic book collection', price: '', boxCount: 2334, boxList: 'data/comics.csv', photos: ['img/comics/collage.jpg', 'img/comics/clz-value.jpg'], labels: ['Some of the covers', 'Collection value (CLZ / CovrPrice)'], boxLink: 'https://cloud.clz.com/1095029/comics',
      boxNote: '2,334 comics across 808 series, 1947 to 2024. Marvel, DC, Image, Malibu and more, with long runs of Groo, Elfquest, The Punisher and Hellblazer. Three signed books. All ungraded (raw).' }, now - 2 * DAY);
    A.addItem(db, { room: 'Office', kind: 'box', name: 'Sample: board game box', price: 60, boxNote: 'A sample treasure box with no list, to show how a simple one looks.' }, old);
    // A little activity so statuses, hearts and the "just sold" ribbon show.
    var ids = db.items.map(function (i) { return i.id; });
    A.markSold(db, { itemId: ids[2], price: 15 }, now - 2 * 3600000);
    A.markSold(db, { itemId: ids[14], price: 24 }, now - 5 * 3600000);
    B.grab(db, { itemId: ids[9], contact: { name: 'Demo buyer', phone: '4055550100' } }, now - 3600000);
    B.offer(db, { itemIds: ids[4], amount: 20, contact: { name: 'Demo buyer 2', email: 'demo@example.com' } }, now - 2 * 3600000);
    [ids[1], ids[1], ids[1], ids[18], ids[18]].forEach(function (id, k) { B.favorite(db, { itemId: id, device: 'seed' + k, on: true }, now); });
    // The old angel display becomes a shelving unit (display only) with its 18 angels; it hangs on the living room wall.
    Sale.migrate(db);
    var fx = db.items.filter(function (i) { return i.kind === 'fixture'; })[0];
    A.updateItem(db, { id: fx.id, cut: 'cut/angel-shelf.webp' });
    A.place(db, { itemId: fx.id, host: 'F:LR', x: 24, y: 39, h: 23, z: 1 });
    A.place(db, { itemId: '_chest', host: 'F:O', x: 76, y: 74, h: 22, z: 5 });
  }

  /* Busy feedback (rule, Dec 18): every button that starts work shows it right away. The clicked button locks and
     reads "Working…" with a spinner, and a "Working…" badge shows, until all the work it started has finished
     (chains of saves count as one). Background refreshes that no click started stay silent. */
  var Busy = (function () {
    var last = null, lastAt = 0, pending = 0, on = false, held = [], badge = null, t = null;
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button,[role=button],a.btn'); if (b) { last = b; lastAt = Date.now(); } }, true);
    function css() {
      if (document.getElementById('busyCss')) return;
      var st = document.createElement('style'); st.id = 'busyCss';
      st.textContent = '.is-busy,.is-busy:disabled{position:relative;cursor:progress!important;opacity:1!important;color:#1E3A5F!important;filter:none!important}.is-busy::after{content:"";display:inline-block;width:.9em;height:.9em;margin-left:.5em;vertical-align:-.12em;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:busyspin .7s linear infinite}' +
        '@keyframes busyspin{to{transform:rotate(360deg)}}#busyBadge{position:fixed;right:16px;bottom:16px;z-index:9999;background:#1E3A5F;color:#fff;font-weight:700;font-size:15px;padding:10px 16px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.25);display:flex;align-items:center;gap:8px}' +
        '#busyBadge i{width:14px;height:14px;border:2px solid #fff;border-right-color:transparent;border-radius:50%;animation:busyspin .7s linear infinite}';
      document.head.appendChild(st);
    }
    function start() {
      clearTimeout(t); pending++;
      if (!on && last && Date.now() - lastAt < 1500) {
        on = true; css();
        if (!badge) { badge = document.createElement('div'); badge.id = 'busyBadge'; badge.setAttribute('role', 'status'); badge.innerHTML = '<i></i>Working…'; }
        var dl = document.querySelectorAll('dialog[open]'); (dl.length ? dl[dl.length - 1] : document.body).appendChild(badge); // inside an open window so it isn't dimmed
        if (last.isConnected && !last.classList.contains('is-busy')) { held.push({ b: last, d: last.disabled }); last.classList.add('is-busy'); last.setAttribute('aria-busy', 'true'); last.disabled = true; }
      }
    }
    function end() {
      pending = Math.max(0, pending - 1);
      if (!pending && on) t = setTimeout(function () {
        if (pending) return; on = false; last = null;
        held.forEach(function (h) { h.b.classList.remove('is-busy'); h.b.removeAttribute('aria-busy'); h.b.disabled = h.d; }); held = [];
        if (badge && badge.parentNode) badge.parentNode.removeChild(badge);
      }, 500);
    }
    return { start: start, end: end };
  })();

  function call(action, args, pass) {
    Busy.start();
    var p = rawCall(action, args, pass);
    p.then(Busy.end, Busy.end);
    return p;
  }
  // Dec 22: room names always come from the site's own list (logic.js), so renaming a room shows everywhere at once
  // even before the Google script has the new name.
  function names(j) {
    if (!j || typeof j !== 'object' || !window.Sale) return j;
    var R = {}, F = {}; Sale.ROOMS.forEach(function (r) { R[r[0]] = r[1]; }); Sale.FLOORS.forEach(function (f) { F[f[0]] = f[1]; });
    if (Array.isArray(j.rooms)) j.rooms.forEach(function (r) { if (r && R[r[0]]) r[1] = R[r[0]]; });
    if (Array.isArray(j.floors)) j.floors.forEach(function (f) { if (f && F[f[0]]) f[1] = F[f[0]]; });
    if (Array.isArray(j.items)) j.items.forEach(function (i) { if (i && i.roomName && R[i.room]) i.roomName = R[i.room]; });
    return j;
  }
  // Dec 22: room saves carry the site's list of rooms inside rooms (with each one's stretch), so the script knows new ones.
  var ROOMY = { saveDecor: 1, setWidth: 1, setFlat: 1, resetDecor: 1, place: 1 };
  function withSubs(action, args) {
    var a = args || {}, list = function (x) { return Object.assign({}, x, { subs: Sale.SUBS.map(function (s) { return [s[0], s[1], s[2], Sale.slice(s[0])]; }) }); };
    if (!window.Sale) return a;
    if (ROOMY[action]) return list(a);
    if (action === 'batch' && Array.isArray(a.steps)) return Object.assign({}, a, { steps: a.steps.map(function (st) { return st && ROOMY[st.action] ? Object.assign({}, st, { args: list(st.args || {}) }) : st; }) });
    return a;
  }
  function rawCall(action, args, pass) {
    // Who's who (Dec 20): whatever a buyer sends carries this device, so the device's visits join their name.
    if (args && args.contact && typeof args.contact === 'object') { try { args.contact.device = deviceId(); } catch (e) {} }
    if (demo) {
      return new Promise(function (res, rej) {
        setTimeout(function () {
          try {
            var db = demoDb(), now = Date.now(), out;
            Sale.sweep(db, now);
            if (action === 'view') out = Sale.publicView(db, now);
            else if (action === 'admin') out = Sale.adminView(db, now);
            else if (action === 'visit') { var VL = []; try { VL = JSON.parse(localStorage.getItem('ms_demo_vis') || '[]'); } catch (e) {} var vv = args || {}; VL = VL.filter(function (x) { return x.id !== vv.id; }); VL.push(vv); localStorage.setItem('ms_demo_vis', JSON.stringify(VL.slice(-300))); out = { ok: true }; }
            else if (action === 'usage') { var VS = []; try { VS = JSON.parse(localStorage.getItem('ms_demo_vis') || '[]'); } catch (e) {} var own = {}, nm = {}; db.contacts.forEach(function (c) { if (!c.merged) String(c.devices || '').split(',').filter(String).forEach(function (d) { own[d] = c.id; }); }); db.items.forEach(function (i) { nm[i.id] = i.name; });
              out = { ok: true, days: (args || {}).days || 30, monthly: [], owner: own, itemNames: nm, visits: VS.map(function (x) { return [x.st, x.en, x.dev, (x.dv === 'phone' ? 'phone' : 'computer') + (x.os ? ' · ' + x.os : ''), x.lang || 'en', x.pg || '', x.sec || {}, x.act || {}, x.tm || {}, x.it || {}, x.itm || {}, x.q || []]; }) }; }
            else if (action === 'seen') { db.log.forEach(function (n) { n.seen = true; }); out = { ok: true }; }
            else if (action === 'upload') out = { ok: true, urls: (args.images || []).map(function (im) { return im.data; }) };
            else if (action === 'uploadList') out = { ok: true, url: 'data:text/csv;charset=utf-8,' + encodeURIComponent(args.text || '') };
            else if (action === 'batch') out = ((args || {}).steps || []).map(function (st) { var f = Sale.adminActions[st.action]; if (!f) throw new Error('Unknown action in batch.'); return f(db, st.args || {}, now); });
            else if (Sale.buyerActions[action]) out = Sale.buyerActions[action](db, args || {}, now);
            else if (Sale.adminActions[action]) out = Sale.adminActions[action](db, args || {}, now);
            else throw new Error('Unknown action');
            save(db); res(out);
          } catch (e) { rej(e); }
        }, 150);
      });
    }
    return fetch(SITE.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, args: withSubs(action, args), pass: pass || '' }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.error) throw new Error(j.error); return names(j); });
  }
  /* Dec 19 (speed): the sale's item data, shown at once from the copy saved on this device, then checked with
     Google in the background. onData(v, fromCopy) runs right away with the saved copy (if there is one) and again
     only if Google's answer differs. One copy is shared by the sale page and both list pages. Buying (Grab It,
     offers, messages) always goes straight to Google, so nobody acts on an old status. */
  var VKEY = 'ms_view_copy';
  function strip(v) { var o = {}; for (var k in v) if (k !== 'now') o[k] = v[k]; return JSON.stringify(o); }
  function view(onData, busy, fresh) {
    var shown = '';
    if (!demo && !fresh) { try { var c = JSON.parse(localStorage.getItem(VKEY) || 'null'); if (c && c.v) { shown = strip(c.v); onData(c.v, true); } } catch (e) {} }
    return (busy && !shown ? call : rawCall)('view').then(function (v) {
      if (!demo) { try { localStorage.setItem(VKEY, JSON.stringify({ t: Date.now(), v: v })); } catch (e) {} }
      if (strip(v) !== shown) onData(v, false);
      return v;
    }, function (e) { if (shown) return null; throw e; });
  }
  // quiet: background work (like cutouts made while the page is open) that no button started, so no Busy badge.
  return { call: call, quiet: rawCall, view: view, demo: demo, resetDemo: function () { localStorage.removeItem('ms_demo_db4'); } };
})();

function deviceId() {
  var d = null;
  try { d = localStorage.getItem('ms_device'); if (!d) { d = 'd' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('ms_device', d); } } catch (e) { d = 'nodevice'; }
  return d;
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function dollars(n) { return '$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
function hoursLeft(t) { var h = Math.max(0, (t - Date.now()) / 3600000); return h < 1 ? Math.max(1, Math.round(h * 60)) + ' min' : Math.round(h) + ' hours'; }
