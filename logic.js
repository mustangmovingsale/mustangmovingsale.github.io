/* Moving sale rules engine (shared by the Google script and the demo preview).
   Rule numbers refer to the build plan on the canvas. */
var Sale = (function () {
  var HOUR = 3600000, DAY = 24 * HOUR;

  var ROOMS = [
    ['LR', 'Living room'], ['K', 'Kitchen'], ['D', 'Dining'], ['M', 'Primary bedroom'],
    ['B2', 'Exercise room'], ['O', 'Office'], ['GS', 'Guest suite'], ['E', 'Entry'],
    ['H', 'Halls and closets'], ['BA', 'Bathrooms'], ['L', 'Laundry'], ['G', 'Garage'],
    ['S', 'Shop'], ['P', 'Screened porch'], ['Y', 'Backyard']
  ];
  // The 8 tagged areas that get a sales floor (Kitchen and Dining share one).
  var FLOORS = [
    ['LR', 'Living room', ['LR']], ['KD', 'Kitchen & dining', ['K', 'D']], ['M', 'Primary bedroom', ['M']], ['GS', 'Guest suite', ['GS']],
    ['B2', 'Exercise room', ['B2']], ['O', 'Office', ['O']], ['G', 'Garage', ['G']], ['S', 'Shop', ['S']]
  ];
  // Dec 20: shops inside a room. A sub-floor is its own sales floor that belongs to a parent room: its pieces keep the
  // parent's room code (so they count and list in that room) but are placed on the sub-floor ('F:PS').
  // [key, name, parent floor]. Reached from a sign hanging in the parent room (see Sale.portalOf).
  var SUBS = [['PS', 'Pewter Shop', 'LR'], ['SG', 'Stained Glass Room', 'M'], ['SC', 'Sports Collectibles Room', 'B2']];
  /* ---------- The sale map (Dec 22) ----------
     Rooms and settings come from sale-map.js. The lists above are only the built-in fallback. useMap checks every entry
     and changes the lists in place; a bad map changes nothing. Rooms are added or renamed, never removed. */
  var CFG = { v: '', offerHours: 24, pendingHours: 24, newDays: 7, justSoldDays: 14, fields: [], stores: [] };
  function useMap(m) {
    var bad = function (t) { throw new Error('Sale map: ' + t); }, KEY = /^[A-Z][A-Z0-9]{0,3}$/, FK = /^[a-z][a-zA-Z0-9]{0,19}$/;
    var nm = function (t, k) { t = String(t || '').trim(); if (!t || t.length > 60 || /[<>]/.test(t)) bad('name of ' + k); return t; };
    var arr = function (x, k, max) { if (x === undefined) return []; if (!Array.isArray(x) || x.length > max) bad(k); return x; };
    if (!m || typeof m !== 'object' || !/^[0-9A-Za-z.\-]{1,40}$/.test(String(m.v || ''))) bad('version');
    var rooms = arr(m.rooms, 'rooms', 60).map(function (r) { if (!Array.isArray(r) || !KEY.test(r[0])) bad('room ' + r); return [r[0], nm(r[1], r[0])]; });
    var codes = {}, fl = {}, sb = {}; ROOMS.concat(rooms).forEach(function (r) { codes[r[0]] = 1; });
    SUBS.forEach(function (x) { sb[x[0]] = 1; });
    var floors = arr(m.floors, 'floors', 40).map(function (f) { if (!Array.isArray(f) || !KEY.test(f[0]) || sb[f[0]] || !Array.isArray(f[2]) || !f[2].length || f[2].some(function (c) { return !codes[c]; })) bad('floor ' + f); return [f[0], nm(f[1], f[0]), f[2].slice()]; });
    FLOORS.concat(floors).forEach(function (f) { fl[f[0]] = 1; });
    var subs = arr(m.subs, 'subs', 60).map(function (x) { if (!Array.isArray(x) || !KEY.test(x[0]) || fl[x[0]] || !fl[x[2]]) bad('sub-room ' + x); return [x[0], nm(x[1], x[0]), x[2]]; });
    var sl = m.slices || {}; Object.keys(sl).forEach(function (k) { var v = sl[k]; if (!KEY.test(k) || !Array.isArray(v) || !(v[0] >= 0) || !(v[1] > v[0]) || !(v[1] <= 100)) bad('slice ' + k); });
    var st = m.settings || {}, lim = { offerHours: [1, 336], pendingHours: [1, 336], newDays: [0, 60], justSoldDays: [0, 90], maxSections: [1, 30] };
    Object.keys(lim).forEach(function (k) { if (st[k] !== undefined && !(typeof st[k] === 'number' && st[k] >= lim[k][0] && st[k] <= lim[k][1])) bad('setting ' + k); });
    var fields = arr(m.fields, 'fields', 30).map(function (f) { if (!Array.isArray(f) || !FK.test(f[0])) bad('field ' + f); return [f[0], nm(f[1], f[0]), f[2] === 'public' ? 'public' : 'admin']; });
    var stores = arr(m.stores, 'stores', 30).map(function (f) { if (!Array.isArray(f) || !FK.test(f[0])) bad('store ' + f); return [f[0], f[1] === 'public' ? 'public' : 'admin']; });
    // Everything checked out: apply it.
    var put = function (L, x) { for (var i = 0; i < L.length; i++) if (L[i][0] === x[0]) { L[i] = x; return; } L.push(x); };
    rooms.forEach(function (r) { put(ROOMS, r); }); floors.forEach(function (f) { put(FLOORS, f); }); subs.forEach(function (x) { put(SUBS, x); });
    Object.keys(sl).forEach(function (k) { SLICES[k] = [sl[k][0], sl[k][1]]; });
    ['offerHours', 'pendingHours', 'newDays', 'justSoldDays'].forEach(function (k) { if (st[k] !== undefined) CFG[k] = st[k]; });
    if (st.maxSections !== undefined) MAXW = Math.round(st.maxSections);
    CFG.fields = fields; CFG.stores = stores; CFG.v = String(m.v);
    return CFG.v;
  }
  function offerMs() { return CFG.offerHours * HOUR; }
  function pendMs() { return CFG.pendingHours * HOUR; }
  // Extra item details named in the map ("fields"). Kept with the sale's settings, by item number; copies share the main item's.
  function setExtra(db, it, x) {
    if (!x || typeof x !== 'object') return;
    var all = JSON.parse(JSON.stringify(db.meta.extra || {})), id = it.copyOf || it.id, o = all[id] || {};
    CFG.fields.forEach(function (f) { if (x[f[0]] === undefined) return; var v = String(x[f[0]] === null ? '' : x[f[0]]).trim().slice(0, 300); if (v) o[f[0]] = v; else delete o[f[0]]; });
    if (Object.keys(o).length) all[id] = o; else delete all[id];
    if (JSON.stringify(all).length > 40000) err('There is no more room for extra item details.');
    db.meta.extra = all;
  }
  function extraOf(db, it, admin) {
    var o = (db.meta.extra || {})[it.copyOf || it.id] || {}, out = {};
    CFG.fields.forEach(function (f) { if ((admin || f[2] === 'public') && o[f[0]]) out[f[0]] = o[f[0]]; });
    return out;
  }
  // Data the site saves for itself, in the places named in the map ("stores"), so new site features need no script change.
  function saveStore(db, a) {
    var k = String(a.key || ''); if (!CFG.stores.some(function (s) { return s[0] === k; })) err('Unknown store.');
    if (a.value === undefined || a.value === null) { delete db.meta['store_' + k]; return { ok: true }; }
    if (JSON.stringify(a.value).length > 40000) err('That is too much to save in one place.');
    db.meta['store_' + k] = a.value; return { ok: true };
  }
  function storesOut(db, admin) { var o = {}; CFG.stores.forEach(function (s) { if ((admin || s[1] === 'public') && db.meta['store_' + s[0]] !== undefined) o[s[0]] = db.meta['store_' + s[0]]; }); return o; }
  // Room width (Part 4): each floor can repeat a plain stretch of wall and floor in its middle.
  // [start, end] of that stretch in % of the 1-section picture. Placements are stored in "room units":
  // % of the 1-section width, so a 3-section room runs from 0 to 100 + 2 x (end - start).
  var SLICES = { PS: [47, 55], SG: [37.04, 63.36], SC: [38.781, 60.5492], LR: [44, 54.5], KD: [47.6, 56], M: [50.6, 58.6], GS: [50.4, 59.6], B2: [43.5365, 57.4682], O: [50.8, 61.8], G: [44, 66], S: [44, 66] };
  var MAXW = 12;
  function slice(key) { return SLICES[key] || [44, 54]; }
  function roomTotal(key, n) { var s = slice(key); return 100 + (Math.max(1, n || 1) - 1) * (s[1] - s[0]); }
  function floorOf(room) { for (var i = 0; i < FLOORS.length; i++) if (FLOORS[i][2].indexOf(room) >= 0) return FLOORS[i][0]; return ''; }
  function floorInfo(key) {
    for (var i = 0; i < FLOORS.length; i++) if (FLOORS[i][0] === key) return FLOORS[i];
    for (var j = 0; j < SUBS.length; j++) if (SUBS[j][0] === key) { var p = floorInfo(SUBS[j][2]); return [SUBS[j][0], SUBS[j][1], p ? p[2] : [], SUBS[j][2]]; }
    return null;
  }
  // Which sales floor an item actually stands on: its host floor, or the floor of the unit it sits on; else its room's.
  function spotFloor(it, find) {
    var h = String((it && it.host) || ''), n = 0;
    while (h && h.indexOf('F:') !== 0 && find && n++ < 4) { var u = find(h); h = u ? String(u.host || '') : ''; }
    if (h.indexOf('F:') === 0 && floorInfo(h.slice(2))) return h.slice(2);
    return floorOf(it && it.room);
  }
  function parentOf(key) { var f = floorInfo(key); return f && f[3] ? f[3] : key; }
  // Can an item of this room stand on this floor? Its own room's floor or any shop inside it.
  function fits(room, key) { var f = floorOf(room); return !!f && (f === key || parentOf(key) === f); }
  function subsOf(key) { return SUBS.filter(function (s) { return s[2] === key; }).map(function (s) { return s[0]; }); }
  // Dec 20: a sign item that opens a shop: its boxLink reads "room:PS". Works for a display-only sign (fixture) and,
  // later, for a sign that's for sale itself.
  function portalOf(it) { var m = /^room:([A-Z0-9]+)$/.exec(String((it && it.boxLink) || '')); return m && floorInfo(m[1]) && floorInfo(m[1])[3] ? m[1] : ''; }
  function roomName(code) { for (var i = 0; i < ROOMS.length; i++) if (ROOMS[i][0] === code) return ROOMS[i][1]; return code; }
  function roomCode(name) { for (var i = 0; i < ROOMS.length; i++) if (ROOMS[i][1] === name || ROOMS[i][0] === name) return ROOMS[i][0]; return null; }

  function err(msg) { var e = new Error(msg); e.user = true; throw e; }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function money(v) { return Math.round(num(v) * 100) / 100; }
  function uid(db, p) { db.meta.seq = (db.meta.seq || 0) + 1; return p + db.meta.seq.toString(36) + Math.random().toString(36).slice(2, 6); }
  function ids(s) { return String(s || '').split(',').filter(function (x) { return x; }); }

  function empty() { return { items: [], displays: [], offers: [], contacts: [], favs: [], log: [], requests: [], meta: { counters: {}, seq: 0 } }; }
  function isOn(v) { return v === true || v === 'y' || v === 'TRUE' || v === 1; }
  // Drafts (Dec 18): saved but not on the site yet. Separate from items hidden on purpose (status Hidden).
  function isDraft(it) { return !!it && isOn(it.draft); }
  function listed(it) { return it.status !== 'Hidden' && !isDraft(it); }

  // Old "Displays" (photo + tap spots) become shelving units: a display-only fixture whose picture already
  // shows its items (spots mode). The items keep their spots, now as placements on that unit.
  function migrate(db) {
    var ds = db.displays || []; if (!ds.length) return false;
    ds.forEach(function (d) {
      var fx = { id: nextId(db, d.room), room: d.room, name: d.title || 'Display shelves', price: '', quote: '', details: '', spot: '', photos: String(d.photo || ''), labels: '["Front"]',
        status: 'Available', windowEnds: '', pendingOffer: '', pendingUntil: '', pendingNoted: '', soldPrice: '', soldAt: '', created: d.created || 0,
        kind: 'fixture', collection: '', story: '', display: '', sx: '', sy: '', boxLink: '', boxList: '', boxCount: '', boxNote: '', w: '', d: '', h: '',
        shelf: 'y', spots: 'y', cut: '', host: '', px: '', py: '', ph: '', rot: '', flip: '', pz: '' };
      db.items.push(fx);
      db.items.forEach(function (i) {
        if (i.display !== d.id) return;
        i.host = fx.id; i.px = num(i.sx); i.py = Math.max(0, num(i.sy) - 2); i.ph = 20; i.rot = 0; i.flip = ''; i.pz = 1;
        i.display = ''; i.sx = ''; i.sy = '';
      });
    });
    db.displays = [];
    return true;
  }
  function display(db, id) { db.displays = db.displays || []; for (var i = 0; i < db.displays.length; i++) if (db.displays[i].id === id) return db.displays[i]; return null; }
  function strs(v) { return Array.isArray(v) ? v.map(String) : ids(v); }
  function labelsOf(v) { if (Array.isArray(v)) return v.map(String); try { var j = JSON.parse(v || '[]'); return Array.isArray(j) ? j : []; } catch (e) { return []; } }

  function item(db, id) { for (var i = 0; i < db.items.length; i++) if (db.items[i].id === id) return db.items[i]; return null; }
  /* ---------- How many (Dec 19): an item can have extra copies ----------
     Extra copies are their own rows (copyOf = the main item's #), so holds, pending and sold work per copy.
     Buyers see only the main item, with "N available". Offers on it say how many; accepting one picks free copies. */
  function family(db, it) { var m = it.copyOf ? item(db, it.copyOf) || it : it; return [m].concat(db.items.filter(function (x) { return x.copyOf === m.id; })); }
  function freeOf(db, fam) { // copies first, the main item last, so it stays the face buyers see
    return fam.filter(function (x) { return listed(x) && (x.status === 'Available' || x.status === 'Offers open'); })
      .sort(function (a, b) { return (a.copyOf ? 0 : 1) - (b.copyOf ? 0 : 1); });
  }
  function count(v) { var n = Math.floor(num(v)); return n > 0 ? n : 1; }
  var COPY_SKIP = { id: 1, copyOf: 1, status: 1, windowEnds: 1, pendingOffer: 1, pendingUntil: 1, pendingNoted: 1, windowNoted: 1, soldPrice: 1, soldAt: 1, created: 1,
    host: 1, px: 1, py: 1, ph: 1, rot: 1, flip: 1, pz: 1, on: 1, shelf: 1, spots: 1, lot: 1, lotOnly: 1, noChest: 1, dsp: 1 };
  function syncCopies(db, m) { db.items.forEach(function (x) { if (x.copyOf !== m.id) return; Object.keys(m).forEach(function (k) { if (!COPY_SKIP[k]) x[k] = m[k]; }); }); }
  // Set how many there are in all (1 = just the item). Extra copies that are held or sold are never removed.
  function setQty(db, a, now) {
    var it = item(db, a.id); if (!it) err('Item not found.');
    var m = it.copyOf ? item(db, it.copyOf) : it; if (m.kind !== 'item') err('Only single items can have more than one.');
    var want = Math.min(200, count(a.qty)), fam = family(db, m); // Dec 20: up to 200 (about 100 coin medallions)
    while (fam.length < want) {
      var c = {}; Object.keys(m).forEach(function (k) { c[k] = COPY_SKIP[k] ? '' : m[k]; });
      c.id = nextId(db, m.room); c.copyOf = m.id; c.status = m.status === 'Hidden' ? 'Hidden' : 'Available'; c.created = now || m.created;
      db.items.push(c); fam.push(c);
    }
    if (fam.length > want) {
      var spare = fam.filter(function (x) { return x.copyOf && x.status === 'Available' && !db.offers.some(function (o) { return o.status === 'open' && ids(o.items).indexOf(x.id) >= 0; }); }).reverse();
      if (fam.length - spare.length > want) err('Only ' + spare.length + ' of the extra copies are free to remove (the rest are on hold or sold).');
      spare.slice(0, fam.length - want).forEach(function (x) { db.items.splice(db.items.indexOf(x), 1); db.favs = db.favs.filter(function (f) { return f.itemId !== x.id; }); });
    }
    return { ok: true, qty: want };
  }
  function offer(db, id) { for (var i = 0; i < db.offers.length; i++) if (db.offers[i].id === id) return db.offers[i]; return null; }
  function contact(db, id) { for (var i = 0; i < db.contacts.length; i++) if (db.contacts[i].id === id) return db.contacts[i]; return null; }

  function normPhone(p) { var d = String(p || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d; }
  function normEmail(e) { return String(e || '').trim().toLowerCase(); }
  // Who's who (Dec 20): a person can have extra phones/emails (from merges); merged records point to the one kept.
  function listOf(v) { return String(v || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
  function findContact(db, phone, email) {
    var ph = normPhone(phone), em = normEmail(email);
    for (var i = 0; i < db.contacts.length; i++) {
      var c = db.contacts[i]; if (c.merged) continue;
      var phs = [c.phone].concat(listOf(c.phones)).map(normPhone), ems = [c.email].concat(listOf(c.emails)).map(normEmail);
      if ((ph && phs.indexOf(ph) >= 0) || (em && ems.indexOf(em) >= 0)) return c;
    }
    return null;
  }
  // The device a buyer used (Visits tracking ties a device's visits to that person).
  function addDevice(c, dev) {
    dev = String(dev || '').replace(/[^a-z0-9]/gi, '').slice(0, 40); if (!dev) return;
    var L = listOf(c.devices); if (L.indexOf(dev) < 0) { L.push(dev); c.devices = L.slice(-20).join(','); }
  }
  // Rule 19 (Dec 19): ask for name, phone and email; only a phone number or email is required.
  function who(c) { return c.name || c.phone || c.email || 'Someone'; }
  function reach(c) { return c.bestTime ? ' Best time to reach them: ' + c.bestTime + '.' : ''; }
  function useContact(db, info, now, requireName) {
    info = info || {};
    var ph = normPhone(info.phone), em = normEmail(info.email);
    if (!ph && !em) err('Please enter a phone number or email so we can reach you.');
    if (ph && ph.length < 10) err('Please enter a full phone number, with area code.');
    if (em && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) err('Please check the email address.');
    var name = String(info.name || '').trim();
    if (requireName && !name) err('Please enter your name.');
    var bt = String(info.bestTime || '').trim().slice(0, 100);
    var c = findContact(db, ph, em);
    if (!c) { c = { id: uid(db, 'c'), name: name, phone: ph, email: em, bestTime: bt, created: now }; db.contacts.push(c); }
    else {
      if (name) c.name = name; if (bt) c.bestTime = bt;
      // a new phone or email for someone we know: keep it as an extra one (Who's who)
      if (ph) { if (!c.phone) c.phone = ph; else if ([c.phone].concat(listOf(c.phones)).map(normPhone).indexOf(ph) < 0) c.phones = listOf(c.phones).concat([ph]).join(','); }
      if (em) { if (!c.email) c.email = em; else if ([c.email].concat(listOf(c.emails)).map(normEmail).indexOf(em) < 0) c.emails = listOf(c.emails).concat([em]).join(','); }
    }
    addDevice(c, info.device);
    return c;
  }

  function note(db, now, type, text, itemIds) {
    var n = { id: uid(db, 'n'), time: now, type: type, text: text, items: (itemIds || []).join(','), seen: false, emailed: false };
    db.log.push(n); return n;
  }

  function openOffersOn(db, itemId) {
    return db.offers.filter(function (o) { return (o.status === 'open') && ids(o.items).indexOf(itemId) >= 0; });
  }
  var KIND_ORDER = { single: 0, grab: 0, bundle: 1, bulk: 2 };
  function rank(a, b) { return (KIND_ORDER[a.kind] - KIND_ORDER[b.kind]) || (num(b.amount) - num(a.amount)) || (num(a.amountAt) - num(b.amountAt)); }

  // Recompute what buyers see for one item (rule 36).
  function refresh(db, it, now) {
    if (it.status === 'Sold' || it.status === 'Pending' || it.status === 'Hidden') return;
    var open = openOffersOn(db, it.id);
    if (open.length) { it.status = 'Offers open'; if (!it.windowEnds) it.windowEnds = now + offerMs(); }
    else { it.status = 'Available'; it.windowEnds = ''; }
  }

  /* ---------- Buyer actions ---------- */

  // Rules 14, 16, 29: Grab It takes it at the set price; item goes Pending for 24 hours.
  function grab(db, a, now) {
    var it = item(db, a.itemId); if (!it || !listed(it) || it.kind === 'fixture') err('That item is no longer listed.');
    if (isOn(it.lotOnly)) err('This piece is sold only as part of its whole lot.');
    if (!(num(it.price) > 0)) err('This item takes offers only.');
    var fam = family(db, it);
    if (fam.length > 1) return grabMany(db, a, fam, now);
    if (it.status === 'Sold') err('Sorry, this item has sold.');
    if (it.status === 'Pending') err('This item is pending with another buyer. You can still make a backup offer.');
    var c = useContact(db, a.contact, now, false);
    var o = { id: uid(db, 'o'), items: it.id, kind: 'grab', amount: money(it.price), contactId: c.id, created: now, amountAt: now, status: 'accepted', note: String(a.note || '').slice(0, 500) };
    db.offers.push(o);
    setPending(db, it, o, now);
    note(db, now, 'grab', who(c) + ' tapped Grab It on ' + it.id + ' ' + it.name + ' at $' + o.amount + '. Pending until ' + fmt(it.pendingUntil) + '.' + reach(c), [it.id]);
    return { ok: true, offerId: o.id, pendingUntil: it.pendingUntil };
  }

  function grabMany(db, a, fam, now) {
    var m = fam[0], n = count(a.count), free = freeOf(db, fam);
    if (!free.length) err(fam.some(function (x) { return x.status === 'Pending'; }) ? 'All of these are pending with other buyers. You can still make a backup offer.' : 'Sorry, these have all sold.');
    if (n > free.length) err('Only ' + free.length + ' left. Please pick ' + free.length + ' or fewer.');
    var c = useContact(db, a.contact, now, false), list = free.slice(0, n);
    var o = { id: uid(db, 'o'), items: list.map(function (x) { return x.id; }).join(','), kind: 'grab', count: n, amount: money(num(m.price) * n), contactId: c.id, created: now, amountAt: now, status: 'accepted', note: String(a.note || '').slice(0, 500) };
    db.offers.push(o);
    list.forEach(function (x) { setPending(db, x, o, now); });
    note(db, now, 'grab', who(c) + ' tapped Grab It on ' + n + ' of ' + m.id + ' ' + m.name + ' (' + o.items + ') at $' + m.price + ' each, $' + o.amount + ' in all. Pending until ' + fmt(now + pendMs()) + '.' + reach(c), ids(o.items));
    return { ok: true, offerId: o.id, pendingUntil: now + pendMs() };
  }

  function setPending(db, it, o, now, until) {
    it.status = 'Pending'; it.pendingOffer = o.id; it.pendingUntil = until || (now + pendMs());
    it.pendingNoted = ''; it.windowEnds = '';
  }

  // Rules 15, 17-18, 22-24, 12: single, bundle or bulk offers.
  function makeOffer(db, a, now) {
    var amount = money(a.amount);
    if (!(amount > 0)) err('Please enter your offer amount.');
    var list = a.bulk ? db.items.filter(function (i) { return i.status !== 'Sold' && listed(i) && i.kind !== 'fixture' && !isOn(i.lotOnly); }).map(function (i) { return i.id; })
      : ids(Array.isArray(a.itemIds) ? a.itemIds.join(',') : a.itemIds);
    var seen = {}; list = list.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; });
    if (!list.length) err('Please pick at least one item.');
    list.forEach(function (id) {
      var it = item(db, id);
      if (!it || !listed(it) || it.kind === 'fixture') err('One of those items is no longer listed.');
      if (it.status === 'Sold') err(it.name + ' has already sold. Please remove it and try again.');
      if (!a.bulk && isOn(it.lotOnly)) err(it.name + ' is sold only as part of its whole lot.');
    });
    var kind = a.bulk ? 'bulk' : (list.length > 1 ? 'bundle' : 'single'), n = 1;
    if (kind === 'single') { var fam = family(db, item(db, list[0])); if (fam.length > 1) { list = [fam[0].id]; n = count(a.count);
      var free = freeOf(db, fam).length, held = fam.filter(function (x) { return x.status === 'Pending'; }).length;
      if (n > free + held) err('There are only ' + (free + held) + ' left. Please ask for ' + (free + held) + ' or fewer.'); } }
    var c = useContact(db, a.contact, now, false);
    var o = { id: uid(db, 'o'), items: list.join(','), kind: kind, count: n > 1 ? n : '', amount: amount, contactId: c.id, created: now, amountAt: now, status: 'open', note: String(a.note || '').slice(0, 500) };
    db.offers.push(o);
    list.forEach(function (id) {
      var it = item(db, id);
      if (it.status === 'Available') { it.status = 'Offers open'; it.windowEnds = now + offerMs(); } // rule 22
    });
    var what = kind === 'bulk' ? 'a BULK offer on everything for sale' : (kind === 'bundle' ? 'a bundle offer on ' + list.join(', ') : 'an offer on ' + (n > 1 ? n + ' of ' : '') + list[0] + ' ' + item(db, list[0]).name);
    note(db, now, 'offer', who(c) + ' made ' + what + ': $' + amount + '.' + reach(c), list);
    return { ok: true, offerId: o.id };
  }

  // Rule 23: buyers can raise their own offer; the window doesn't change; ties count from the raise.
  function raiseOffer(db, a, now) {
    var o = offer(db, a.offerId); if (!o || o.status !== 'open') err('That offer is no longer open.');
    var c = contact(db, o.contactId), me = findContact(db, a.contact && a.contact.phone, a.contact && a.contact.email);
    if (!me || !c || me.id !== c.id) err('Please look up your offers with the phone or email you used.');
    var amount = money(a.amount);
    if (!(amount > num(o.amount))) err('A new offer must be higher than your current $' + o.amount + '.');
    o.amount = amount; o.amountAt = now;
    note(db, now, 'raise', who(c) + ' raised their ' + o.kind + ' offer on ' + ids(o.items).join(', ') + ' to $' + amount + '.', ids(o.items));
    return { ok: true };
  }

  // Rules 38-41: favorites. Device-based, contact optional.
  function favorite(db, a, now) {
    var it = item(db, a.itemId); if (!it || isDraft(it)) err('That item is no longer listed.');
    var dev = String(a.device || '').slice(0, 64); if (!dev) err('Missing device id.');
    var c = null;
    if (a.contact && (a.contact.phone || a.contact.email)) c = useContact(db, a.contact, now, false);
    var f = null;
    for (var i = 0; i < db.favs.length; i++) if (db.favs[i].itemId === it.id && db.favs[i].device === dev) f = db.favs[i];
    if (a.on === false) { if (f) db.favs.splice(db.favs.indexOf(f), 1); }
    else if (!f) db.favs.push({ itemId: it.id, device: dev, contactId: c ? c.id : '', created: now });
    else if (c) f.contactId = c.id;
    if (c) db.favs.forEach(function (x) { if (x.device === dev && !x.contactId) x.contactId = c.id; });
    return { ok: true, count: favCount(db, it.id) };
  }
  function favCount(db, itemId) { return db.favs.filter(function (f) { return f.itemId === itemId; }).length; }

  // Rule 41: buyers see only their own offers and favorites.
  function lookup(db, a) {
    var c = findContact(db, a.phone, a.email);
    if (!c) return { offers: [], favorites: [], requests: [] };
    var offers = db.offers.filter(function (o) { return o.contactId === c.id && o.kind !== 'grab'; }).map(function (o) {
      return { id: o.id, kind: o.kind, amount: o.amount, status: o.status, created: o.created,
        items: ids(o.items).map(function (id) { var it = item(db, id); return { id: id, name: it ? it.name : id, status: it ? it.status : '' }; }) };
    });
    var favs = db.favs.filter(function (f) { return f.contactId === c.id; }).map(function (f) { return f.itemId; });
    var rq = reqs(db).filter(function (r) { return r.contactId === c.id; }).sort(function (x, y) { return num(y.time) - num(x.time); }).map(function (r) { return reqOut(db, r, false); });
    return { name: c.name, contact: { name: c.name || '', phone: c.phone || '', email: c.email || '', bestTime: c.bestTime || '' }, offers: offers, favorites: favs, requests: rq };
  }

  function message(db, a, now) {
    var text = String(a.text || '').trim().slice(0, 2000); if (!text) err('Please write a message.');
    var c = useContact(db, a.contact, now, false);
    note(db, now, 'message', 'Message from ' + who(c) + ': ' + text + reach(c), []);
    return { ok: true };
  }

  /* ---------- "Looking for something?" requests (Dec 20) ----------
     A buyer tells us what they want: contact info, a note and up to 3 pictures. Requests never go in the activity
     log (so nothing is emailed); they flag on the admin page only. Linking items to a request adds them to that
     buyer's favorites, and Richard lets them know himself. */
  var REQ_STATUS = ['New', 'Checking', 'Have it', "Don't have it", 'Listed', 'Closed'];
  function reqs(db) { if (!db.requests) db.requests = []; return db.requests; }
  function reqById(db, id) { var L = reqs(db); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  function request(db, a, now) {
    var text = String(a.text || '').trim().slice(0, 2000);
    var photos = strs(a.photos).filter(function (u) { return /^(https:|data:image\/)/.test(u); }).slice(0, 3);
    if (!text && !photos.length) err('Please tell us what you are looking for, or add a picture.');
    var c = useContact(db, a.contact, now, true);
    var open = reqs(db).filter(function (r) { return r.contactId === c.id && r.status !== 'Closed'; }).length;
    if (open >= 20) err('You already have a lot of open requests. We will get back to you on those first.');
    var r = { id: uid(db, 'r'), time: now, contactId: c.id, text: text, photos: JSON.stringify(photos), status: 'New', items: '', adminNote: '', updated: now };
    reqs(db).push(r);
    return { ok: true, id: r.id };
  }
  function reqPics(v) { if (Array.isArray(v)) return v; try { var L = JSON.parse(v || '[]'); return Array.isArray(L) ? L : []; } catch (e) { return ids(v); } }
  function reqOut(db, r, admin) {
    var o = { id: r.id, time: num(r.time), text: r.text || '', photos: reqPics(r.photos), status: r.status || 'New', updated: num(r.updated),
      items: ids(r.items).map(function (id) { var it = item(db, id); return { id: id, name: it ? it.name : id, status: it ? it.status : '' }; }) };
    if (admin) { o.adminNote = r.adminNote || ''; o.contact = contactOut(contact(db, r.contactId)); }
    return o;
  }
  // Admin: change a request's status or private note.
  function reqUpdate(db, a, now) {
    var r = reqById(db, a.id); if (!r) err('Request not found.');
    if (a.status !== undefined) { if (REQ_STATUS.indexOf(a.status) < 0) err('Unknown status.'); r.status = a.status; }
    if (a.adminNote !== undefined) r.adminNote = String(a.adminNote || '').slice(0, 2000);
    r.updated = now; return { ok: true };
  }
  // Admin: tie items to a request. Each one goes into that buyer's favorites; the request becomes Listed.
  function reqLink(db, a, now) {
    var r = reqById(db, a.id); if (!r) err('Request not found.');
    var add = strs(a.itemIds).map(function (x) { return String(x).trim().toUpperCase(); }).filter(Boolean), have = ids(r.items), bad = [];
    add.forEach(function (id) {
      var it = item(db, id); if (!it || it.copyOf) { bad.push(id); return; }
      if (have.indexOf(it.id) < 0) have.push(it.id);
      var dev = 'req:' + r.id, f = null;
      for (var i = 0; i < db.favs.length; i++) if (db.favs[i].itemId === it.id && db.favs[i].contactId === r.contactId) f = db.favs[i];
      if (!f) db.favs.push({ itemId: it.id, device: dev, contactId: r.contactId, created: now });
    });
    if (bad.length) err('No item numbered ' + bad.join(', ') + '. Check the # and try again.');
    r.items = have.join(','); if (have.length) r.status = 'Listed'; r.updated = now;
    return { ok: true };
  }
  // Admin: untie one item (its favorite added by the request goes too).
  function reqUnlink(db, a, now) {
    var r = reqById(db, a.id); if (!r) err('Request not found.');
    r.items = ids(r.items).filter(function (x) { return x !== a.itemId; }).join(',');
    db.favs = db.favs.filter(function (f) { return !(f.itemId === a.itemId && f.device === 'req:' + r.id); });
    r.updated = now; return { ok: true };
  }

  // Buyer alert (Dec 20): "Got it" from any tab or device. Everything buyers sent before this time is acknowledged.
  function ack(db, a, now) { db.meta.ackAt = now; return { ok: true, ackAt: now }; }

  /* ---------- What the public sees (no amounts, no contact info) ---------- */
  function publicView(db, now) {
    var WEEK = CFG.newDays * DAY;
    var items = db.items.filter(function (it) { return listed(it) && !it.copyOf; }).map(function (it) {
      var open = openOffersOn(db, it.id), fam = family(db, it).filter(listed), st = it.status, pu = it.pendingUntil;
      var free = fam.length > 1 ? freeOf(db, fam).length : 0;
      if (fam.length > 1 && st !== 'Available' && st !== 'Offers open') {
        if (free) st = open.length ? 'Offers open' : 'Available';
        else { var pe = fam.filter(function (x) { return x.status === 'Pending'; }); st = pe.length ? 'Pending' : 'Sold'; if (pe.length) pu = Math.min.apply(null, pe.map(function (x) { return num(x.pendingUntil); })); }
      }
      return { extra: extraOf(db, it), qty: fam.length, avail: fam.length > 1 ? free : (st === 'Available' || st === 'Offers open' ? 1 : 0),
        id: it.id, room: it.room, roomName: roomName(it.room), name: it.name, price: num(it.price) > 0 ? num(it.price) : null,
        quote: it.quote || '', details: it.details || '', spot: it.spot || '', photos: ids(it.photos), labels: labelsOf(it.labels), size: sizeText(it),
        status: st, windowEnds: st === 'Offers open' ? num(it.windowEnds) : null,
        windowClosed: st === 'Offers open' && num(it.windowEnds) <= now,
        pendingUntil: st === 'Pending' ? num(pu) : null,
        hasOffers: open.length > 0, favs: favCount(db, it.id), created: num(it.created),
        // Rules 61-88: displays, collections, story notes, treasure boxes.
        kind: kindOf(it), collection: it.collection || '', story: it.story || '',
        shelf: isOn(it.shelf), spots: isOn(it.spots), cut: it.cut || '', host: it.host || '', floor: floorOf(it.room),
        px: num(it.px), py: num(it.py), ph: num(it.ph), rot: num(it.rot), flip: isOn(it.flip), pz: num(it.pz),
        isNew: num(it.created) > now - WEEK && st !== 'Sold',
        lot: it.lot || '', lotOnly: isOn(it.lotOnly), noChest: isOn(it.noChest), dsp: dspOf(it), on: it.on || '',
        boxLink: it.boxLink || '', boxList: it.boxList || '', boxCount: num(it.boxCount) || 0, boxNote: it.boxNote || ''
      };
    });
    var cols = {}; items.forEach(function (i) { if (i.collection && i.kind === 'item') cols[i.collection] = (cols[i.collection] || 0) + 1; });
    // Rule 75: recent sales for the "just sold" ribbon (names only, no buyers, no prices).
    var justSold = db.items.filter(function (i) { return i.status === 'Sold' && !isDraft(i) && num(i.soldAt) > now - CFG.justSoldDays * DAY; })
      .sort(function (a, b) { return num(b.soldAt) - num(a.soldAt); }).slice(0, 8).map(function (i) { return i.name; });
    var forSale = items.filter(function (i) { return i.kind !== 'fixture'; });
    var total = forSale.length, sold = forSale.filter(function (i) { return i.status === 'Sold'; }).length;
    return { mapV: CFG.v, store: storesOut(db), now: now, items: items, floors: FLOORS, subs: SUBS, chestPos: db.meta.chestPos || null, decor: db.meta.decor || {}, floorN: db.meta.floorN || {}, flat: db.meta.flat || {}, collections: cols, justSold: justSold, rooms: ROOMS,
      progress: total ? Math.round(sold * 100 / total) : 0, left: total - sold };
  }

  /* ---------- Admin actions ---------- */

  // Rules 43-44: inventory numbers by room, never reused.
  // Item size in inches (width, depth, height); blank when not entered.
  function dim(v) { var n = num(v); return n > 0 ? Math.round(n * 4) / 4 : ''; }
  function inch(n) { return String(n).replace(/\.0+$/, '') + '"'; }
  function sizeText(it) {
    var w = num(it.w), d = num(it.d), h = num(it.h);
    if (!w && !d && h) return inch(h) + ' tall';
    var p = []; if (w) p.push(inch(w) + ' W'); if (d) p.push(inch(d) + ' D'); if (h) p.push(inch(h) + ' H');
    return p.join(' × ');
  }
  // Display built from a painted frame (Part 4): { f: frame id, c: columns, r: rows }.
  function dspOf(it) { if (!it.dsp) return null; if (typeof it.dsp === 'object') return it.dsp; try { return JSON.parse(it.dsp); } catch (e) { return null; } }
  function kindOf(it) { return it.kind === 'box' ? 'box' : (it.kind === 'fixture' ? 'fixture' : 'item'); }
  function nextId(db, code) {
    var n = (db.meta.counters[code] || 0) + 1; db.meta.counters[code] = n; return code + n;
  }
  function addItem(db, a, now) {
    var code = roomCode(a.room); if (!code) err('Please pick a room.');
    var name = String(a.name || '').trim(); if (!name) err('Please enter the item name.');
    var it = { id: nextId(db, code), room: code, name: name, price: num(a.price) > 0 ? money(a.price) : '', quote: a.quote || '', details: a.details || '',
      spot: a.spot || '', photos: strs(a.photos).join(','), labels: JSON.stringify(labelsOf(a.labels)), status: 'Available', windowEnds: '', pendingOffer: '', pendingUntil: '', pendingNoted: '',
      soldPrice: '', soldAt: '', created: now,
      kind: kindOf(a), collection: String(a.collection || '').trim(), story: a.story || '', display: '', sx: '', sy: '',
      shelf: a.shelf ? 'y' : '', spots: a.spots ? 'y' : '', cut: a.cut || '', host: '', px: '', py: '', ph: '', rot: '', flip: '', pz: '',
      boxLink: a.boxLink || '', boxList: a.boxList || '', boxCount: num(a.boxCount) || '', boxNote: a.boxNote || '',
      w: dim(a.w), d: dim(a.d), h: dim(a.h), lot: String(a.lot || ''), lotOnly: a.lotOnly ? 'y' : '', dsp: a.dsp ? JSON.stringify(a.dsp) : '', on: '', noChest: a.noChest ? 'y' : '',
      draft: a.draft ? 'y' : '' };
    db.items.push(it); setExtra(db, it, a.extra);
    if (count(a.qty) > 1 && it.kind === 'item') setQty(db, { id: it.id, qty: a.qty }, now);
    return { ok: true, id: it.id };
  }
  // Rule 45: edit, change price, move rooms (keeps its number, rule 44).
  function updateItem(db, a, now) {
    var it = item(db, a.id); if (!it) err('Item not found.');
    if (it.copyOf && item(db, it.copyOf)) { // copies share the main item's details
      if (a.hidden !== undefined) { if (a.hidden === true && it.status !== 'Sold') it.status = 'Hidden'; if (a.hidden === false && it.status === 'Hidden') it.status = 'Available'; }
      var b = {}; Object.keys(a).forEach(function (k) { if (k !== 'hidden') b[k] = a[k]; }); b.id = it.copyOf; return updateItem(db, b, now);
    }
    ['name', 'quote', 'details', 'spot', 'story', 'boxLink', 'boxList', 'boxNote'].forEach(function (k) { if (a[k] !== undefined) it[k] = String(a[k]); });
    if (a.collection !== undefined) it.collection = String(a.collection).trim();
    if (a.kind !== undefined) it.kind = kindOf(a);
    if (a.cut !== undefined) it.cut = String(a.cut);
    if (a.spots !== undefined) it.spots = a.spots ? 'y' : '';
    if (a.shelf !== undefined) {
      it.shelf = a.shelf ? 'y' : '';
      if (!a.shelf) db.items.forEach(function (x) { if (x.host === it.id) clearPlace(x); }); // its items go back off the floor
    }
    if (a.boxCount !== undefined) it.boxCount = num(a.boxCount) || '';
    if (a.lot !== undefined) it.lot = String(a.lot || '');
    if (a.lotOnly !== undefined) it.lotOnly = a.lotOnly ? 'y' : '';
    if (a.noChest !== undefined) it.noChest = a.noChest ? 'y' : ''; // Dec 18: a treasure box can stay out of the chest
    if (a.dsp !== undefined) it.dsp = a.dsp ? JSON.stringify(a.dsp) : '';
    ['w', 'd', 'h'].forEach(function (k) { if (a[k] !== undefined) it[k] = dim(a[k]); });
    if (a.labels !== undefined) it.labels = JSON.stringify(labelsOf(a.labels));
    if (a.price !== undefined) it.price = num(a.price) > 0 ? money(a.price) : '';
    if (a.room !== undefined) { var code = roomCode(a.room); if (!code) err('Unknown room.');
      if (code !== it.room && String(it.host).indexOf('F:') === 0 && !fits(code, it.host.slice(2))) clearPlace(it);
      it.room = code; }
    if (a.photos !== undefined) it.photos = strs(a.photos).join(',');
    if (a.hidden === true && it.status !== 'Sold') it.status = 'Hidden';
    if (a.hidden === false && it.status === 'Hidden') { it.status = 'Available'; }
    if (a.draft !== undefined) it.draft = a.draft ? 'y' : '';
    setExtra(db, it, a.extra);
    syncCopies(db, it);
    if (a.qty !== undefined) setQty(db, { id: it.id, qty: a.qty }, now);
    return { ok: true };
  }
  // Dec 18: put drafts on sale. A lot box brings all its pieces; a piece brings its whole lot (box + other pieces),
  // so buyers never see a piece whose lot is still a draft.
  function goLive(db, a, now) {
    var want = {}, list = strs(Array.isArray(a.ids) ? a.ids : a.ids || a.id);
    list.forEach(function (id) { var it = item(db, id); if (!it) return; want[it.id] = 1; if (it.lot) want[it.lot] = 1; });
    Object.keys(want).forEach(function (id) { var it = item(db, id); if (it && it.kind === 'box') db.items.forEach(function (x) { if (x.lot === it.id) want[x.id] = 1; }); });
    Object.keys(want).forEach(function (id) { var it = item(db, id); if (it) family(db, it).forEach(function (x) { want[x.id] = 1; }); }); // copies go live with their item
    var done = [];
    Object.keys(want).forEach(function (id) { var it = item(db, id); if (it && isDraft(it)) { it.draft = ''; it.created = now; done.push(it.id); } });
    if (!done.length) err('Those are already on sale.');
    note(db, now, 'live', 'You put ' + done.length + ' item' + (done.length === 1 ? '' : 's') + ' on sale: ' + done.join(', ') + '.', done);
    return { ok: true, ids: done };
  }

  // Rules 61, 67: display photos and tap spots.
  function addDisplay(db, a, now) {
    var code = roomCode(a.room); if (!code) err('Please pick a room.');
    if (!a.photo) err('Please add the display photo.');
    db.displays = db.displays || [];
    var d = { id: 'D' + ((db.meta.counters.D || 0) + 1), room: code, title: String(a.title || 'Display').trim(), photo: String(a.photo), created: now };
    db.meta.counters.D = (db.meta.counters.D || 0) + 1; db.displays.push(d);
    return { ok: true, id: d.id };
  }
  function updateDisplay(db, a) {
    var d = display(db, a.id); if (!d) err('Display not found.');
    if (a.title !== undefined) d.title = String(a.title);
    if (a.photo !== undefined) d.photo = String(a.photo);
    if (a.room !== undefined) { var code = roomCode(a.room); if (!code) err('Unknown room.'); d.room = code; }
    if (a.remove) { db.displays = db.displays.filter(function (x) { return x.id !== d.id; }); db.items.forEach(function (i) { if (i.display === d.id) { i.display = ''; i.sx = ''; i.sy = ''; } }); }
    return { ok: true };
  }
  function placeSpot(db, a) {
    var it = item(db, a.itemId); if (!it) err('Item not found.');
    if (!a.displayId) { it.display = ''; it.sx = ''; it.sy = ''; return { ok: true }; }
    if (!display(db, a.displayId)) err('Display not found.');
    var x = num(a.x), y = num(a.y); if (x < 0 || x > 100 || y < 0 || y > 100) err('Tap inside the photo.');
    it.display = a.displayId; it.sx = Math.round(x * 100) / 100; it.sy = Math.round(y * 100) / 100;
    return { ok: true };
  }

  /* ---------- Sales floors: where each cutout sits (Part 1, Dec 18) ----------
     host is "F:<floor>" for a room's sales floor, or a shelving unit's item number.
     x, y = center as % of the host picture; h = height as % of the host picture; rot in degrees. */
  function cap(u) { u = String(u || ''); return u.indexOf('data:') === 0 ? u : u.slice(0, 400); } // preview keeps pictures inline
  function clearPlace(it) { it.host = ''; it.px = ''; it.py = ''; it.ph = ''; it.rot = ''; it.flip = ''; it.pz = ''; it.on = ''; }
  // Movable room decor (Part 4): plants, platforms, stools, rugs, shelves... per floor, saved as a whole list.
  // Each piece: { id, src, px, py, ph, rot, flip, pz, use (items can sit on it), surf (% from its top where items sit) }.
  function saveDecor(db, a) {
    var key = String(a.floor || ''); if (!floorInfo(key)) err('Unknown room floor.');
    var list = (Array.isArray(a.list) ? a.list : []).slice(0, 80).map(function (d) {
      return { id: String(d.id || '').slice(0, 24), src: cap(d.src), px: Math.round(clamp(d.px, -20, 120 + MAXW * 25) * 100) / 100, py: Math.round(clamp(d.py, -20, 120) * 100) / 100,
        ph: Math.round(clamp(d.ph, 0.5, 300) * 100) / 100, rot: Math.round(num(d.rot) * 10) / 10 % 360, flip: !!d.flip, pz: Math.round(num(d.pz)), use: !!d.use, surf: Math.round(clamp(d.surf, 0, 100) * 10) / 10 };
    }).filter(function (d) { return d.id && d.src; });
    db.meta.decor = db.meta.decor || {}; db.meta.decor[key] = list;
    // Items that sat on a removed piece stay where they are, just no longer attached.
    var have = {}; list.forEach(function (d) { have[d.id] = 1; });
    db.items.forEach(function (i) { if (i.on && i.host === 'F:' + key && !have[i.on]) i.on = ''; });
    // Items sitting on a piece move with it (the page sends their new spots).
    (Array.isArray(a.moved) ? a.moved : []).forEach(function (m) { var it = item(db, m.id); if (it && it.host === 'F:' + key) { it.px = Math.round(clamp(m.px, -20, 120 + MAXW * 25) * 100) / 100; it.py = Math.round(clamp(m.py, -20, 120) * 100) / 100; } });
    if (db.meta.flat) delete db.meta.flat[key]; // the one-picture copy for phones is redone by the admin page
    return { ok: true };
  }
  // Make a room wider or narrower. Everything right of the repeated stretch shifts with it.
  // The page sends the room's decor already shifted (its starting decor lives on the page, not here).
  function setWidth(db, a) {
    var key = String(a.floor || ''); if (!floorInfo(key)) err('Unknown room floor.');
    db.meta.floorN = db.meta.floorN || {};
    var old = Math.max(1, num(db.meta.floorN[key]) || 1), n = Math.max(1, Math.min(MAXW, Math.round(num(a.n) || 1))), s = slice(key), w = s[1] - s[0];
    if (n < old) { // nothing may be left in the part that goes away
      var lo = s[1] + (n - 1) * w, hi = s[1] + (old - 1) * w;
      db.items.forEach(function (i) { if (i.host === 'F:' + key && num(i.px) > lo && num(i.px) < hi) err('Move the pieces out of the last section first (like #' + i.id + ').'); });
    }
    var cut = s[1] + (old - 1) * w - 0.001, shift = (n - old) * w;
    db.items.forEach(function (i) { if (i.host === 'F:' + key && num(i.px) >= cut) i.px = Math.round((num(i.px) + shift) * 100) / 100; });
    if (db.meta.chestPos && db.meta.chestPos.host === 'F:' + key && num(db.meta.chestPos.px) >= cut) db.meta.chestPos.px = Math.round((num(db.meta.chestPos.px) + shift) * 100) / 100;
    db.meta.floorN[key] = n;
    if (Array.isArray(a.list)) saveDecor(db, { floor: key, list: a.list });
    else if (db.meta.flat) delete db.meta.flat[key];
    return { ok: true, n: n };
  }
  function setFlat(db, a) { var key = String(a.floor || ''); if (!floorInfo(key)) err('Unknown room floor.'); db.meta.flat = db.meta.flat || {}; db.meta.flat[key] = a.url ? { url: cap(a.url), sig: String(a.sig || '').slice(0, 80) } : null; return { ok: true }; }
  function resetDecor(db, a) { var key = String(a.floor || ''); if (db.meta.decor) delete db.meta.decor[key]; if (db.meta.flat) delete db.meta.flat[key]; db.items.forEach(function (i) { if (i.host === 'F:' + key) i.on = ''; }); return { ok: true }; }
  function clamp(v, lo, hi) { v = num(v); return v < lo ? lo : v > hi ? hi : v; }
  function place(db, a) {
    var host = String(a.host || '');
    var pos = { host: host, px: Math.round(clamp(a.x, -20, 120 + MAXW * 25) * 100) / 100, py: Math.round(clamp(a.y, -20, 120) * 100) / 100, ph: Math.round(clamp(a.h, 0.5, 300) * 100) / 100,
      rot: Math.round(num(a.rot) * 10) / 10 % 360, flip: a.flip ? 'y' : '', pz: Math.round(num(a.z)), on: String(a.on || '') };
    if (host.indexOf('F:') === 0) { if (!floorInfo(host.slice(2))) err('Unknown room floor.'); }
    else { var u = item(db, host); if (!u || !isOn(u.shelf)) err('That shelving unit was not found.'); }
    if (a.itemId === '_chest') { delete pos.on; db.meta.chestPos = pos; return { ok: true }; }
    var it = item(db, a.itemId); if (!it) err('Item not found.');
    if (host === it.id) err('An item cannot go on itself.');
    if (host.indexOf('F:') !== 0 && isOn(it.shelf)) err('A shelving unit goes on the floor, not on another unit.');
    if (host.indexOf('F:') === 0 && !fits(it.room, host.slice(2))) err('That item belongs to another room. Change its room first.');
    Object.keys(pos).forEach(function (k) { it[k] = pos[k]; });
    return { ok: true };
  }
  function unplace(db, a) {
    if (a.itemId === '_chest') { db.meta.chestPos = null; return { ok: true }; }
    var it = item(db, a.itemId); if (!it) err('Item not found.'); clearPlace(it); return { ok: true };
  }

  // Rules 26, 29: accept an offer (single, bundle or bulk). Every item in it goes Pending.
  function accept(db, a, now) {
    var o = offer(db, a.offerId); if (!o || o.status !== 'open') err('That offer is not open.');
    var list = ids(o.items), fam = o.kind === 'single' && item(db, list[0]) ? family(db, item(db, list[0])) : [];
    if (fam.length > 1) { // an offer on an item with copies: give it free copies
      var want = count(o.count), free = freeOf(db, fam);
      if (free.length < want) err('This offer is for ' + want + ', but only ' + free.length + ' are free right now. Release a hold first, or decline it.');
      list = free.slice(0, want).map(function (x) { return x.id; }); o.items = list.join(',');
    }
    list.forEach(function (id) { var it = item(db, id); if (!it || it.status === 'Sold') err(id + ' has already sold.'); if (it.status === 'Pending') err(id + ' is already pending. Release it first.'); });
    o.status = 'accepted'; o.decidedAt = now;
    list.forEach(function (id) { setPending(db, item(db, id), o, now); });
    if (fam.length > 1) refresh(db, fam[0], now);
    var c = contact(db, o.contactId);
    note(db, now, 'accepted', 'You accepted ' + who(c) + "'s " + o.kind + ' offer of $' + o.amount + ' on ' + list.join(', ') + '. Pending until ' + fmt(now + pendMs()) + '.', list);
    return { ok: true };
  }

  // Rule 28: accept none. Item goes back to Available; offers marked not accepted (you contact them).
  function declineAll(db, a, now) {
    var it = item(db, a.itemId); if (!it) err('Item not found.');
    var open = openOffersOn(db, it.id);
    open.forEach(function (o) { o.status = 'declined'; o.decidedAt = now; });
    // Bundle offers that included this item are declined too; their other items refresh.
    open.forEach(function (o) { ids(o.items).forEach(function (id) { var x = item(db, id); if (x) refresh(db, x, now); }); });
    if (it.status !== 'Pending' && it.status !== 'Sold') { it.status = 'Available'; it.windowEnds = ''; }
    refresh(db, it, now);
    note(db, now, 'declined', 'No offer accepted on ' + it.id + ' ' + it.name + '. ' + open.length + ' buyer(s) to let know.', [it.id]);
    return { ok: true, declined: open.map(function (o) { return o.id; }) };
  }
  function declineOne(db, a, now) {
    var o = offer(db, a.offerId); if (!o || o.status !== 'open') err('That offer is not open.');
    o.status = 'declined'; o.decidedAt = now;
    ids(o.items).forEach(function (id) { var x = item(db, id); if (x) refresh(db, x, now); });
    return { ok: true };
  }

  // Rule 31: extend Pending to a set date and time.
  function extendPending(db, a, now) {
    var it = item(db, a.itemId); if (!it || it.status !== 'Pending') err('That item is not pending.');
    var until = num(a.until); if (!(until > now)) err('Please pick a future date and time.');
    var o = offer(db, it.pendingOffer);
    var list = o ? ids(o.items) : [it.id];
    list.forEach(function (id) { var x = item(db, id); if (x && x.status === 'Pending' && x.pendingOffer === it.pendingOffer) { x.pendingUntil = until; x.pendingNoted = ''; } });
    return { ok: true };
  }

  // Rules 34-35: release Pending: to a backup offer (if acceptable) or back to Available.
  function release(db, a, now) {
    var it = item(db, a.itemId); if (!it || it.status !== 'Pending') err('That item is not pending.');
    var old = offer(db, it.pendingOffer);
    var list = old ? ids(old.items) : [it.id];
    if (old) { old.status = 'fell through'; old.decidedAt = now; }
    list.forEach(function (id) { var x = item(db, id); if (x && x.status === 'Pending' && x.pendingOffer === it.pendingOffer) { x.status = 'Available'; x.pendingOffer = ''; x.pendingUntil = ''; x.windowEnds = ''; } });
    if (a.toOfferId) return accept(db, { offerId: a.toOfferId }, now);
    // Items with backup offers reopen their offer window (rule 22); others are Available.
    list.forEach(function (id) { var x = item(db, id); if (x && x.status === 'Available' && openOffersOn(db, id).length) { x.status = 'Offers open'; x.windowEnds = now + offerMs(); } });
    note(db, now, 'released', 'Pending released on ' + list.join(', ') + (old ? ' (' + (contact(db, old.contactId) || {}).name + ')' : '') + '.', list);
    return { ok: true };
  }

  // Rule 37: mark sold with the sold price. For a bundle, the total is split by the admin (default: evenly).
  function markSold(db, a, now) {
    var it = item(db, a.itemId); if (!it) err('Item not found.');
    var price = money(a.price); if (!(price >= 0)) err('Please enter the sold price.');
    it.status = 'Sold'; it.soldPrice = price; it.soldAt = now; it.windowEnds = '';
    var o = offer(db, it.pendingOffer);
    if (o) { var left = ids(o.items).filter(function (id) { var x = item(db, id); return x && x.status === 'Pending' && x.pendingOffer === o.id; });
      if (!left.length) o.status = 'sold'; }
    // Other open offers on a sold item can no longer win; bundles keep their other items.
    var famLeft = family(db, it).length > 1 && freeOf(db, family(db, it)).length > 0;
    if (!famLeft) openOffersOn(db, it.id).forEach(function (x) {
      if (ids(x.items).length === 1) x.status = 'item sold';
    });
    note(db, now, 'sold', it.id + ' ' + it.name + ' marked sold for $' + price + '.', [it.id]);
    // A whole lot sold: its pieces go with it. A piece sold alone: the lot is no longer complete.
    if (it.kind === 'box') db.items.forEach(function (x) { if (x.lot === it.id && x.status !== 'Sold') { x.status = 'Sold'; x.soldPrice = 0; x.soldAt = now; x.windowEnds = ''; x.pendingOffer = ''; x.pendingUntil = ''; } });
    else if (it.lot) { var L = item(db, it.lot); if (L && L.status !== 'Sold') note(db, now, 'lot', 'Heads up: ' + it.id + ' sold by itself, so lot ' + L.id + ' ' + L.name + ' is missing a piece now. Update its price or note.', [L.id]); }
    return { ok: true };
  }
  function relist(db, a, now) {
    var it = item(db, a.itemId); if (!it) err('Item not found.');
    if (it.kind === 'box' && it.status === 'Sold') db.items.forEach(function (x) { if (x.lot === it.id && x.status === 'Sold' && num(x.soldAt) === num(it.soldAt)) { x.status = 'Available'; x.soldPrice = ''; x.soldAt = ''; refresh(db, x, now); } });
    it.status = 'Available'; it.soldPrice = ''; it.soldAt = ''; it.pendingOffer = ''; it.pendingUntil = ''; it.windowEnds = '';
    refresh(db, it, now);
    return { ok: true };
  }

  // Runs every 30 minutes: tell the admin when windows close and Pending deadlines pass.
  function sweep(db, now) {
    var notes = [];
    db.items.forEach(function (it) {
      if (it.status === 'Offers open' && num(it.windowEnds) && num(it.windowEnds) <= now && !it.windowNoted) {
        var open = openOffersOn(db, it.id).sort(rank);
        it.windowNoted = 'y';
        var singles = open.filter(function (o) { return o.kind === 'single'; }), multi = open.length - singles.length;
        notes.push(note(db, now, 'window', 'Offer window closed on ' + it.id + ' ' + it.name + ': ' + singles.length + ' single offer(s)' +
          (singles.length ? ', highest $' + singles[0].amount : '') + (multi ? ', plus ' + multi + ' bundle/bulk offer(s)' : '') + '. Accept one or none.', [it.id]));
      }
      if (it.status === 'Pending' && num(it.pendingUntil) <= now && !it.pendingNoted) {
        it.pendingNoted = 'y';
        notes.push(note(db, now, 'pending', 'Pending deadline passed on ' + it.id + ' ' + it.name + '. Extend it, mark it sold, or release it to a backup or back to Available.', [it.id]));
      }
      if (it.status !== 'Offers open') it.windowNoted = '';
    });
    return notes;
  }

  // Rule 48: totals.
  function totals(db) {
    var sold = db.items.filter(function (i) { return i.status === 'Sold'; });
    var pend = db.items.filter(function (i) { return i.status === 'Pending'; });
    var pendOffers = {}; pend.forEach(function (i) { pendOffers[i.pendingOffer] = 1; });
    var pendDollars = Object.keys(pendOffers).reduce(function (s, id) { var o = offer(db, id); return s + (o ? num(o.amount) : 0); }, 0);
    return {
      listed: db.items.filter(function (i) { return listed(i) && i.kind !== 'fixture'; }).length,
      available: db.items.filter(function (i) { return i.status === 'Available' && !isDraft(i); }).length,
      drafts: db.items.filter(isDraft).length,
      offersOpen: db.items.filter(function (i) { return i.status === 'Offers open'; }).length,
      soldCount: sold.length, soldDollars: money(sold.reduce(function (s, i) { return s + num(i.soldPrice); }, 0)),
      pendingCount: pend.length, pendingDollars: money(pendDollars)
    };
  }

  // Everything for the admin page.
  function adminView(db, now) {
    var items = db.items.map(function (it) {
      var open = openOffersOn(db, it.id).sort(rank).map(function (o) { return offerOut(db, o); });
      var p = offer(db, it.pendingOffer);
      var favs = db.favs.filter(function (f) { return f.itemId === it.id; });
      return { id: it.id, room: it.room, roomName: roomName(it.room), name: it.name, price: it.price, quote: it.quote, details: it.details, spot: it.spot, w: it.w || '', d: it.d || '', h: it.h || '', size: sizeText(it),
        photos: ids(it.photos), labels: labelsOf(it.labels), kind: kindOf(it), collection: it.collection || '', story: it.story || '',
        shelf: isOn(it.shelf), spots: isOn(it.spots), cut: it.cut || '', host: it.host || '', floor: floorOf(it.room),
        px: num(it.px), py: num(it.py), ph: num(it.ph), rot: num(it.rot), flip: isOn(it.flip), pz: num(it.pz), boxLink: it.boxLink || '', boxList: it.boxList || '', boxCount: it.boxCount || '', boxNote: it.boxNote || '',
        lot: it.lot || '', lotOnly: isOn(it.lotOnly), noChest: isOn(it.noChest), dsp: dspOf(it), on: it.on || '', draft: isDraft(it),
        extra: extraOf(db, it, true), copyOf: it.copyOf || '', qty: it.copyOf ? 0 : family(db, it).length,
        status: it.status, windowEnds: it.windowEnds, pendingUntil: it.pendingUntil, soldPrice: it.soldPrice, soldAt: it.soldAt,
        created: it.created, pending: p ? offerOut(db, p) : null, offers: open, favCount: favs.length,
        favContacts: favs.filter(function (f) { return f.contactId; }).map(function (f) { return contactOut(contact(db, f.contactId)); }) };
    });
    var offers = db.offers.slice().sort(function (a, b) { return num(b.created) - num(a.created); }).map(function (o) { return offerOut(db, o); });
    return { mapV: CFG.v, store: storesOut(db, true), now: now, items: items, floors: FLOORS, subs: SUBS, chestPos: db.meta.chestPos || null, decor: db.meta.decor || {}, floorN: db.meta.floorN || {}, flat: db.meta.flat || {}, offers: offers, contacts: db.contacts.filter(function (c) { return !c.merged; }).map(contactOut), requests: reqs(db).slice().sort(function (x, y) { return num(y.time) - num(x.time); }).map(function (r) { return reqOut(db, r, true); }), reqStatus: REQ_STATUS, ackAt: num(db.meta.ackAt), log: db.log.slice().reverse().slice(0, 300), totals: totals(db), rooms: ROOMS };
  }
  // Admin lists show your own name for a person first (Who's who), then the name they typed.
  function contactOut(c) {
    if (!c) return null;
    return { id: c.id, name: c.alias ? c.alias + (c.name && c.name !== c.alias ? ' (' + c.name + ')' : '') : c.name, typed: c.name || '', alias: c.alias || '', note: c.note || '',
      phone: c.phone, email: c.email, phones: listOf(c.phones), emails: listOf(c.emails), devices: listOf(c.devices), bestTime: c.bestTime || '', created: num(c.created) };
  }
  // Who's who: your own name and note for a person (only you see them).
  function whoEdit(db, a) {
    var c = contact(db, a.id); if (!c) err('Person not found.');
    if (a.alias !== undefined) c.alias = String(a.alias || '').trim().slice(0, 80);
    if (a.note !== undefined) c.note = String(a.note || '').slice(0, 1000);
    return { ok: true };
  }
  // Who's who: two records turn out to be the same person. Everything of "from" moves to "keep".
  function whoMerge(db, a) {
    var k = contact(db, a.keep), f = contact(db, a.from);
    if (!k || !f || k === f) err('Pick two different people.');
    if (k.merged || f.merged) err('One of them was already merged.');
    db.offers.forEach(function (o) { if (o.contactId === f.id) o.contactId = k.id; });
    db.favs.forEach(function (x) { if (x.contactId === f.id) x.contactId = k.id; });
    reqs(db).forEach(function (r) { if (r.contactId === f.id) r.contactId = k.id; });
    var phs = [k.phone].concat(listOf(k.phones)).map(normPhone), ems = [k.email].concat(listOf(k.emails)).map(normEmail);
    [f.phone].concat(listOf(f.phones)).forEach(function (p) { p = normPhone(p); if (p && phs.indexOf(p) < 0) { if (!k.phone) k.phone = p; else k.phones = listOf(k.phones).concat([p]).join(','); phs.push(p); } });
    [f.email].concat(listOf(f.emails)).forEach(function (e) { e = normEmail(e); if (e && ems.indexOf(e) < 0) { if (!k.email) k.email = e; else k.emails = listOf(k.emails).concat([e]).join(','); ems.push(e); } });
    listOf(f.devices).forEach(function (d) { addDevice(k, d); });
    if (!k.name && f.name) k.name = f.name; if (!k.bestTime && f.bestTime) k.bestTime = f.bestTime;
    if (f.alias && !k.alias) k.alias = f.alias; if (f.note) k.note = (k.note ? k.note + '\n' : '') + f.note;
    f.merged = k.id;
    return { ok: true };
  }
  function offerOut(db, o) {
    return { id: o.id, kind: o.kind, amount: o.amount, status: o.status, created: o.created, amountAt: o.amountAt, note: o.note || '',
      items: ids(o.items), count: num(o.count) || 1, contact: contactOut(contact(db, o.contactId)) };
  }

  function fmt(t) {
    var d = new Date(num(t));
    var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
    var h = d.getHours(), ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    return m + ' ' + d.getDate() + ', ' + h + ':' + ('0' + d.getMinutes()).slice(-2) + ' ' + ap;
  }

  var buyerActions = { grab: grab, offer: makeOffer, raise: raiseOffer, favorite: favorite, lookup: lookup, message: message, request: request };
  var adminActions = { addItem: addItem, updateItem: updateItem, accept: accept, declineAll: declineAll, declineOne: declineOne,
    extendPending: extendPending, release: release, markSold: markSold, relist: relist,
    addDisplay: addDisplay, updateDisplay: updateDisplay, placeSpot: placeSpot, place: place, unplace: unplace, saveDecor: saveDecor, resetDecor: resetDecor, setWidth: setWidth, setFlat: setFlat, goLive: goLive, setQty: setQty,
    reqUpdate: reqUpdate, reqLink: reqLink, reqUnlink: reqUnlink, ack: ack, whoEdit: whoEdit, whoMerge: whoMerge, saveStore: saveStore };

  return { useMap: useMap, cfg: CFG, slice: slice, roomTotal: roomTotal, get MAXW() { return MAXW; }, ROOMS: ROOMS, FLOORS: FLOORS, SUBS: SUBS, floorOf: floorOf, floorInfo: floorInfo, parentOf: parentOf, fits: fits, subsOf: subsOf, portalOf: portalOf, spotFloor: spotFloor, migrate: migrate, sizeText: sizeText, roomName: roomName, roomCode: roomCode, empty: empty, publicView: publicView, adminView: adminView,
    sweep: sweep, totals: totals, buyerActions: buyerActions, adminActions: adminActions, fmt: fmt, DAY: DAY };
})();
if (typeof SALE_MAP !== 'undefined') { try { Sale.useMap(SALE_MAP); } catch (e) { if (typeof console !== 'undefined') console.error(e); } } // the site: sale-map.js loads first
if (typeof module !== 'undefined') module.exports = Sale;
/* Dec 22, Google script only: read the sale map from the site's GitHub. The last good copy is kept in the script's properties
   and used on every run. The 30-minute job looks for a new one; visitors never wait for it. The admin page can ask right away
   (action mapCheck). The map is data only: it is parsed as JSON and checked by useMap, never run as code. */
var SALE_WEB = false;
if (typeof UrlFetchApp !== 'undefined' && typeof PropertiesService !== 'undefined') (function () {
  var URL = 'https://raw.githubusercontent.com/mustangmovingsale/mustangmovingsale.github.io/main/sale-map.js';
  var P = PropertiesService.getScriptProperties(), last = '';
  function load() { var n = Number(P.getProperty('MAP_N') || 0), t = ''; for (var i = 0; i < n; i++) t += P.getProperty('MAP_' + i) || ''; return t; }
  function store(t) { var o = {}, n = Math.ceil(t.length / 2500); for (var i = 0; i < n; i++) o['MAP_' + i] = t.substr(i * 2500, 2500); o.MAP_N = String(n); P.setProperties(o); }
  try { last = load(); if (last) Sale.useMap(JSON.parse(last)); } catch (e) {}
  Sale.mapCheck = function () {
    var r = UrlFetchApp.fetch(URL + '?t=' + Date.now(), { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('Sale map: the file could not be read (' + r.getResponseCode() + ').');
    var t = r.getContentText(), a = t.indexOf('var SALE_MAP'), b = t.lastIndexOf('}'); a = t.indexOf('{', a < 0 ? 0 : a);
    if (a < 0 || b < a || b - a > 60000) throw new Error('Sale map: the file is not readable.');
    var m = JSON.parse(t.slice(a, b + 1)), s = JSON.stringify(m), v = Sale.useMap(m);
    if (s !== last) { store(s); last = s; }
    return v;
  };
  Sale.adminActions.mapCheck = function () { try { return { ok: true, v: Sale.mapCheck() }; } catch (e) { e.user = true; throw e; } };
  if (typeof run === 'function') { var webRun = run; run = function (req) { SALE_WEB = true; return webRun(req); }; } // a page called: don't look for a new map
  var baseSweep = Sale.sweep;
  Sale.sweep = function (db, now) { if (!SALE_WEB) { try { Sale.mapCheck(); } catch (e) {} } return baseSweep(db, now); };
})();
// Dec 19: buyers' optional "best time to contact" gets its own column in the Buyers sheet (Google script only).
if (typeof TABLES !== 'undefined' && TABLES.Buyers && TABLES.Buyers.indexOf('bestTime') < 0) TABLES.Buyers.push('bestTime');
function buyersSetup() { // run once from the script editor: adds the bestTime header to the Buyers sheet
  var sh = book().getSheetByName('Buyers'); sh.getRange(1, 1, 1, TABLES.Buyers.length).setValues([TABLES.Buyers]).setFontWeight('bold');
}
