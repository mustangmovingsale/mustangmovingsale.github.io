/* Admin "📇 Who's who" tab (Dec 20, 2026), modeled on the Mazatlán Dashboard's Who's who and 📊 Usage panel.
   Two views in one tab:
   - 📇 Who's who: one card per person who sent anything (Grab It, offer, favorite with contact, request,
     message). All their phones, emails and devices, what they did and when they last visited. ✏️ gives them
     your own name and a private note (admin lists then show your name first). "Same person as…" merges two
     cards when someone reached out different ways.
   - 📊 Visits: what people do on the site, how often and how long (Today / 7 / 30 / 90 days), with charts,
     places used, items looked at, searches, and each person's (or device's) visit history.
   Visits load in the background when the admin page signs in, and again on open if older than 5 minutes.
   Uses globals from admin.html (A, call, reload, render, esc, when, fmtPhone, itemOf). */
var Who = (function () {
  var S = { view: 'who', days: 1, kind: 'all', group: 'person', data: null, at: 0, busy: false, open: '', edit: '', cats: {}, merge: '', refreshing: false, failed: false, col: 'last', dir: -1, qmode: 'word', qcol: 'n', qdir: -1, qall: false };
  var TZ = 'America/Chicago';
  var NAMES = {
    front: 'Front of the house', map: 'House map', phoneHome: 'Phone home page', houseList: 'House view Items list', moreList: 'More Items list', guide: 'Guide',
    item: 'Item pages', photos: 'Full-screen photos', search: 'Search results', chest: 'Treasure chest', box: 'Treasure boxes', collection: 'Collections',
    grab: 'Grab It window', offer: 'Offer window', bulkOffer: 'Whole-house offer window', bundles: 'My bundles', mine: 'My offers and favorites', request: 'Looking for something window',
    message: 'Message window', favorites: 'My favorites', qr: 'QR code & share', thanks: 'Thank-you messages', dialog: 'Other pop-ups',
    room_LR: 'Living room', room_KD: 'Kitchen & dining', room_M: 'Primary bedroom', room_GS: 'Guest suite', room_B2: 'Exercise room', room_O: 'Office', room_G: 'Garage', room_S: 'Shop', room_PS: 'Pewter Shop', room_SG: 'Stained Glass Room', room_SC: 'Sports Collectibles Room',
    // actions
    search: 'Searches', bundleAdd: 'Added to a bundle', favorite: 'Favorites', lookup: 'Looked up their offers', raise: 'Raised an offer', bundleOffer: 'Bundle offers',
    toFacebook: 'Went to Facebook', toVinted: 'Went to Vinted', wholeProperty: 'Whole property view',
    toCLZ: 'Went to the comic collection (CLZ)', comicPdf: 'Downloaded the comic list (PDF)', download: 'Downloads', taps: 'Taps on the site'
  };
  NAMES.grab_a = 'Grab Its';
  function nm(k, isAct) { if (isAct && k === 'grab') return 'Grab Its'; if (isAct && k === 'offer') return 'Offers'; if (isAct && k === 'request') return 'Requests'; if (isAct && k === 'message') return 'Messages'; if (isAct && k === 'qr') return 'QR code opened'; if (isAct && k === 'bulkOffer') return 'Whole-house offers'; if (NAMES[k]) return NAMES[k]; if (/^out:/.test(k)) return 'Went to ' + k.slice(4); if (/^from:/.test(k)) return 'Came from ' + k.slice(5); if (/^away:/.test(k)) return 'Away on ' + k.slice(5) + (/clz\.com/.test(k) ? ' (comic collection)' : ''); return k; }

  /* ---------- data ---------- */
  // Dec 20: retries on its own (up to 3 tries) — the first call can fail while the admin page is still signing in.
  function load(force, tries) {
    if (S.busy || (!force && S.data && S.data.ok && Date.now() - S.at < 300000 && S.data.days >= S.days)) return;
    S.busy = true; tries = tries || 0;
    var show = function () {
      S.silent = false;
      if (typeof tab === 'undefined' || (tab !== 'people' && tab !== 'visits')) return;
      // Keep what's open (step-by-step lists) and the scroll spot when the live refresh redraws the page.
      var openD = [].map.call(document.querySelectorAll('#main details[open][data-dk]'), function (d) { return d.dataset.dk; }), y = window.scrollY;
      render();
      openD.forEach(function (k) { var d = document.querySelector('#main details[data-dk="' + k + '"]'); if (d) d.open = true; });
      window.scrollTo(0, y);
    };
    Api.quiet('usage', { days: Math.max(S.days, 30) }, AdminBar.pw()).then(function (d) {
      S.busy = false;
      if (!d || !d.ok) throw new Error((d && d.error) || 'not ok');
      S.data = d; S.at = Date.now(); S.refreshing = S.failed = false; show();
    }).catch(function (er) {
      S.busy = false;
      try { console.warn('Visits load failed (try ' + (tries + 1) + '):', er && er.message); } catch (e) {}
      if (tries < 2) { setTimeout(function () { load(true, tries + 1); }, 3000 * (tries + 1)); return; }
      S.refreshing = false; S.failed = true;
      if (!S.data || !S.data.ok) S.data = { ok: false }; // a failed refresh keeps the visits already on screen
      show();
    });
  }
  function fmt(t, o) { try { return new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: TZ }, o)).format(new Date(t)); } catch (e) { return new Date(t).toLocaleString(); } }
  function day(t) { return fmt(t, { year: 'numeric', month: '2-digit', day: '2-digit' }); }
  function dShort(t) { return fmt(t, { month: 'short', day: 'numeric' }); }
  function dWeek(t) { return fmt(t, { weekday: 'short', month: 'short', day: 'numeric' }); }
  function tm(t) { return fmt(t, { hour: 'numeric', minute: '2-digit' }); }
  function mins(m) { m = Math.round(m * 10) / 10; return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + Math.round(m % 60) + ' min'; }
  function dur(s) { s = Math.round(s || 0); return s < 60 ? s + ' s' : mins(s / 60); }
  function pct(a, b) { return b ? Math.round(100 * a / b) + '%' : '–'; }
  function contactById(id) { for (var i = 0; i < A.contacts.length; i++) if (A.contacts[i].id === id) return A.contacts[i]; return null; }
  function owner(dev) { var d = S.data; return d && d.owner && d.owner[dev] ? contactById(d.owner[dev]) : null; }
  function itemName(id) { var i = itemOf(id); return i ? i.name : (S.data && S.data.itemNames && S.data.itemNames[id]) || id; }
  // visit = [start, end, device, deviceTxt, lang, page, sec, act, tm, it, itm, q]
  function visits() {
    var d = S.data; if (!d || !d.ok) return [];
    var from = Date.now() - S.days * 86400000;
    if (S.days === 1) { var now = new Date(), p = fmt(now, { hour: 'numeric', hour12: false, minute: 'numeric' }).split(':'); from = Date.now() - ((+p[0] % 24) * 60 + (+p[1])) * 60000; }
    var L = d.visits.filter(function (v) { return v[0] >= from; });
    if (S.days === 7) { var k7 = {}; lastDays(7).forEach(function (x) { k7[x.k] = 1; }); L = L.filter(function (v) { return k7[day(v[0])]; }); } // whole days, so the day-by-day counts add up to the total
    return L;
  }
  // The last n calendar days, today first: k = day key, t = a time in that day.
  function lastDays(n) { var o = []; for (var j = 0; j < n; j++) { var t = Date.now() - j * 86400000; o.push({ k: day(t), t: t }); } return o; }
  function active(v) { return Object.keys(v[7] || {}).length || Object.keys(v[9] || {}).length || Object.keys(v[6] || {}).length > 1; }

  /* ---------- 📇 Who's who ---------- */
  function personStats(c) {
    var offers = A.offers.filter(function (o) { return o.contact && o.contact.id === c.id; });
    var reqs = (A.requests || []).filter(function (r) { return r.contact && r.contact.id === c.id; });
    var favs = A.items.filter(function (i) { return (i.favContacts || []).some(function (x) { return x && x.id === c.id; }); });
    var vis = S.data && S.data.ok ? S.data.visits.filter(function (v) { return (c.devices || []).indexOf(v[2]) >= 0; }) : [];
    var last = Math.max.apply(null, [c.created || 0].concat(offers.map(function (o) { return +o.created || 0; }), reqs.map(function (r) { return +r.time || 0; }), vis.map(function (v) { return v[1]; })));
    return { offers: offers, reqs: reqs, favs: favs, vis: vis, last: last };
  }
  function whoCard(c, st) {
    var phones = [c.phone].concat(c.phones || []).filter(Boolean), emails = [c.email].concat(c.emails || []).filter(Boolean);
    var openO = st.offers.filter(function (o) { return o.status === 'open'; }).length, mins0 = st.vis.reduce(function (a, v) { return a + Math.max(0, (v[1] - v[0]) / 60000); }, 0);
    var h = '<div class="card who-c"><div class="row" style="margin-top:0;justify-content:space-between"><div><b style="font-size:19px">' + esc(c.alias || c.typed || 'No name given') + '</b>' +
      (c.alias && c.typed && c.alias !== c.typed ? ' <span class="small">(typed “' + esc(c.typed) + '”)</span>' : '') + '</div>' +
      '<button class="btn line bsm" data-whoedit="' + esc(c.id) + '" title="Give them your own name and a private note (only you see these)">✏️ Your name / note</button></div>';
    if (S.edit === c.id) h += '<div class="row"><input id="whoA" value="' + esc(c.alias) + '" placeholder="Your name for them" style="flex:1;min-width:160px"><input id="whoN" value="' + esc(c.note) + '" placeholder="Private note" style="flex:2;min-width:200px">' +
      '<button class="btn navy" data-whosave="' + esc(c.id) + '" title="Save your name and note for this person">Save</button><button class="btn line" data-whoedit="" title="Close without saving">Cancel</button></div>';
    else if (c.note) h += '<p class="small" style="margin:4px 0">📝 ' + esc(c.note) + '</p>';
    h += '<div class="who-l">' + phones.map(function (p) { return '📞 <a href="tel:' + esc(p) + '" title="Call or text this number">' + esc(fmtPhone(p)) + '</a>'; }).join(' · ') +
      (phones.length && emails.length ? ' · ' : '') + emails.map(function (e) { return '✉️ <a href="mailto:' + esc(e) + '" title="Email this address">' + esc(e) + '</a>'; }).join(' · ') +
      (c.bestTime ? ' · 🕑 Best time: ' + esc(c.bestTime) : '') + '</div>';
    h += '<div class="who-l small">First contact ' + (c.created ? esc(dShort(c.created)) : '–') + ' · last activity ' + (st.last ? esc(dShort(st.last) + ' ' + tm(st.last)) : '–') +
      ' · ' + (c.devices || []).length + ' device' + ((c.devices || []).length === 1 ? '' : 's') +
      (S.data && S.data.ok ? ' · ' + st.vis.length + ' visit' + (st.vis.length === 1 ? '' : 's') + (st.vis.length ? ', ' + mins(mins0) : '') : '') + '</div>';
    var did = [];
    if (st.offers.length) did.push('💬 ' + st.offers.length + ' offer' + (st.offers.length === 1 ? '' : 's') + (openO ? ' (' + openO + ' open)' : ''));
    if (st.reqs.length) did.push('🔍 ' + st.reqs.length + ' request' + (st.reqs.length === 1 ? '' : 's'));
    if (st.favs.length) did.push('♥ ' + st.favs.length + ' favorite' + (st.favs.length === 1 ? '' : 's'));
    h += '<div class="who-l">' + (did.length ? did.join(' · ') : '<span class="small">Nothing else yet</span>') +
      (st.vis.length ? ' · <button class="btn line bsm" data-whovis="' + esc(c.id) + '" title="See this person\'s visit history">📊 Their visits</button>' : '') + '</div>';
    var others = A.contacts.filter(function (x) { return x.id !== c.id; });
    if (others.length) h += '<div class="row"><label style="flex-direction:row;align-items:center;gap:8px">Same person as <select id="whm_' + esc(c.id) + '" title="Pick the other card if it is really this same person"><option value="">pick…</option>' +
      others.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc((x.alias || x.typed || 'No name') + ' · ' + ([x.phone ? fmtPhone(x.phone) : '', x.email].filter(Boolean).join(' · '))) + '</option>'; }).join('') + '</select></label>' +
      '<button class="btn line bsm" data-whomerge="' + esc(c.id) + '" title="Join the picked card into this one: offers, requests, favorites, phones, emails and devices all move here">' +
      (S.merge === c.id ? 'Tap again to merge' : 'Merge into this card') + '</button></div>';
    return h + '<div class="err" id="whe_' + esc(c.id) + '"></div></div>';
  }
  function whoView() {
    var L = A.contacts.map(function (c) { return [c, personStats(c)]; }).sort(function (a, b) { return b[1].last - a[1].last; });
    return '<p class="small" style="margin:0 0 10px">Everyone who sent us anything, newest activity first. Your names and notes are only for you; admin lists show your name first. If someone reached out different ways (another phone, email or device), use “Same person as” to join the cards.</p>' +
      (L.length ? L.map(function (x) { return whoCard(x[0], x[1]); }).join('') : '<div class="card"><p style="margin:0">Nobody yet.</p></div>');
  }

  /* ---------- 📊 Visits ---------- */
  function chips(name, list, cur) { return '<div class="filters">' + list.map(function (x) { return '<button data-' + name + '="' + x[0] + '" class="' + (String(cur) === String(x[0]) ? 'on' : '') + '" title="' + esc(x[2] || x[1]) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>'; }
  function bars(rows, max) { return rows.map(function (r) { return '<div class="vbar"><span>' + esc(r[0]) + '</span><i><b style="width:' + Math.max(2, Math.round(100 * r[1] / (max || 1))) + '%"></b></i><em>' + esc(r[2] || String(r[1])) + '</em></div>'; }).join(''); }
  function keyOf(v) { if (S.group === 'device') return 'd:' + v[2]; var c = owner(v[2]); return c ? 'c:' + c.id : 'd:' + v[2]; }
  function who(k) { if (k.indexOf('c:') === 0) { var c = contactById(k.slice(2)); return c ? (c.alias || c.typed || 'No name') : 'Someone'; } var o = owner(k.slice(2)); return (o ? (o.alias || o.typed) + ' · ' : 'Visitor ') + '#' + k.slice(-4); }
  function agg(list) {
    var rows = {};
    list.forEach(function (v) {
      var k = keyOf(v), p = rows[k] || (rows[k] = { k: k, n: 0, min: 0, first: v[0], last: v[1], days: {}, dev: {}, sec: {}, tm: {}, act: {}, it: {}, vis: [] });
      p.n++; p.min += Math.max(0, (v[1] - v[0]) / 60000); p.first = Math.min(p.first, v[0]); p.last = Math.max(p.last, v[1]); p.days[day(v[0])] = 1; p.dev[v[3]] = 1; p.vis.push(v);
      Object.keys(v[6] || {}).forEach(function (x) { p.sec[x] = (p.sec[x] || 0) + 1; });
      Object.keys(v[8] || {}).forEach(function (x) { p.tm[x] = (p.tm[x] || 0) + v[8][x]; });
      Object.keys(v[7] || {}).forEach(function (x) { p.act[x] = (p.act[x] || 0) + v[7][x]; });
      Object.keys(v[9] || {}).forEach(function (x) { p.it[x] = (p.it[x] || 0) + v[9][x]; });
    });
    return Object.keys(rows).map(function (k) { return rows[k]; }).sort(function (a, b) { return b.last - a.last; });
  }
  function top(o, isAct, n) { return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, n || 3); }
  // Dec 20: TRACK EVERYTHING — each visit also lists what they did, the items they opened, and a step-by-step timeline.
  function visDetail(v) {
    var a = Object.keys(v[7] || {}).filter(function (k) { return k !== 'taps'; }).map(function (k) { return nm(k, true) + (v[7][k] > 1 ? ' ×' + v[7][k] : ''); }).join(', ');
    var its = Object.keys(v[9] || {}).map(function (k) { return itemName(k) + ' #' + k + (v[10] && v[10][k] ? ' ' + dur(v[10][k]) : ''); }).join(', ');
    var evs = v[12] || [], h = '';
    if (a) h += '<div class="small" style="margin-left:14px"><b>Did:</b> ' + esc(a) + '</div>';
    if (its) h += '<div class="small" style="margin-left:14px"><b>Items:</b> ' + esc(its) + '</div>';
    if (evs.length) h += '<details data-dk="' + esc(v[0] + '_' + v[2]) + '" style="margin-left:14px"><summary class="small" style="cursor:pointer;font-weight:700">Step by step (' + evs.length + ')</summary><div class="small" style="max-height:260px;overflow:auto">' +
      evs.map(function (e) { return '<div><b>' + esc(fmt(v[0] + e[0] * 1000, { hour: 'numeric', minute: '2-digit', second: '2-digit' })) + '</b> ' + esc(String(e[1]).replace(/→ ([A-Za-z_:.]+)/, function (m, k) { return '→ ' + nm(k); })) + '</div>'; }).join('') + '</div></details>';
    return h;
  }
  // Dec 24: every column title sorts its list, like the dashboard's Usage panel. One choice for all the lists;
  // tap the same title again to flip it. [key, title, numeric (starts high to low)]
  var COLS = [['who', 'Who', 0], ['visits', 'Visits', 1], ['days', 'Days', 1], ['time', 'Time', 1], ['used', 'Used most', 1], ['last', 'Last seen', 1], ['device', 'Device', 0]];
  function sortVal(p, c) {
    return c === 'who' ? who(p.k) : c === 'visits' ? p.n : c === 'days' ? Object.keys(p.days).length : c === 'time' ? p.min :
      c === 'used' ? (top(p.tm, false, 1)[0] || [0, 0])[1] : c === 'device' ? Object.keys(p.dev).join(', ') : p.last;
  }
  function sortRows(rows) {
    return rows.map(function (p) { return [sortVal(p, S.col), p]; }).sort(function (a, b) {
      var d = typeof a[0] === 'number' ? a[0] - b[0] : a[0].localeCompare(b[0], undefined, { numeric: true, sensitivity: 'base' });
      return d * S.dir || b[1].last - a[1].last;
    }).map(function (x) { return x[1]; });
  }
  function headRow() {
    return '<tr>' + COLS.map(function (c) {
      var on = S.col === c[0];
      return '<th aria-sort="' + (on ? (S.dir < 0 ? 'descending' : 'ascending') : 'none') + '"><button class="vsort' + (on ? ' on' : '') + '" data-vsort="' + c[0] + '" title="Sort by ' + c[1] + (on ? ' (tap to reverse)' : '') + '">' + c[1] + ' <i>' + (on ? (S.dir < 0 ? '▼' : '▲') : '↕') + '</i></button></th>';
    }).join('') + '</tr>';
  }
  function setSort(k) {
    if (S.col === k) S.dir = -S.dir; else { S.col = k; S.dir = COLS.filter(function (c) { return c[0] === k; })[0][2] ? -1 : 1; }
    redraw();
  }
  function redraw() {
    var x = [].map.call(document.querySelectorAll('#main .vscr'), function (e) { return e.scrollLeft; }); // keep the sideways spot on phones
    render();
    [].forEach.call(document.querySelectorAll('#main .vscr'), function (e, i) { e.scrollLeft = x[i] || 0; });
  }
  // Dec 26: a saved search is "words|=hits". Searches from before hits were saved get an estimate: the same search
  // run on what's listed today, treasure box lists included (the phone search never looked inside those).
  function qOf(s) { var m = /^(.*)\|=(\d+)$/.exec(String(s)); return m ? { q: m[1], h: +m[2] } : { q: String(s), h: null }; }
  function qShow(s) { var x = qOf(s); return '“' + x.q + '”' + (x.h === null ? '' : ' (' + x.h + ' found)'); }
  var EST = { items: null, lists: null, memo: {} };
  function estimate(q, phone) {
    if (EST.items !== A.items) { EST.items = A.items; EST.memo = {}; }
    if (!EST.lists) {
      EST.lists = [];
      A.items.filter(function (i) { return i.kind === 'box' && !i.noChest && !i.draft && i.boxList; }).forEach(function (b) {
        (b.boxList.indexOf('drive:') === 0 ? Api.quiet('boxList', { itemId: b.id }).then(function (r) { return r.text; }) : fetch(b.boxList).then(function (r) { if (!r.ok) throw new Error(); return r.text(); })).then(function (t) {
          var L = Finder.csv(t), c = L.head.map(function (x) { return /^cover$/i.test(String(x).trim()); }).indexOf(true);
          EST.lists.push(L.rows.map(function (r) { return r.filter(function (x, k) { return k !== c; }).join(' ').toLowerCase(); }));
          EST.memo = {}; if (typeof tab !== 'undefined' && tab === 'visits') redraw();
        }).catch(function () {});
      });
    }
    var key = (phone ? 'p:' : 'c:') + q; if (EST.memo[key] !== undefined) return EST.memo[key];
    var I = A.items.filter(function (i) { return i.kind !== 'fixture' && !i.draft && !i.copyOf && i.status !== 'Hidden' && i.status !== 'Sold'; });
    var a = Finder.split(I, q, Finder.item(Finder.index(A.items))), n = a.exact.length + a.related.length;
    a = Finder.split((A.fb || []).filter(function (x) { return x.src === 'vinted' && x.status === 'Added' && x.live === 'y' && !x.twin; }), q, Finder.ad); n += a.exact.length + a.related.length;
    var w = q.split(' '); if (!phone) EST.lists.forEach(function (L) { n += L.filter(function (s) { return w.every(function (x) { return s.indexOf(x) >= 0; }); }).length; });
    return (EST.memo[key] = n);
  }
  // Dec 26: how many times each word was searched, and how many results its latest search returned, in the range picked at the top. "Whole searches" counts
  // exactly what was typed. A word counts once per search; filler words (the, for…) are left out.
  var QCOLS = [['w', 'Word', 0], ['n', 'Times', 1], ['h', 'Hits', 1], ['p', 'People', 1], ['last', 'Last', 1]], QSKIP = /^(a|an|the|and|or|of|for|with|any|some|to|in|on)$/;
  function searchGrid(all) {
    var g = {}, total = 0, word = S.qmode === 'word';
    all.forEach(function (v) {
      var o = owner(v[2]), p = o ? o.id : v[2];
      (v[11] || []).forEach(function (s) {
        var x = qOf(s), q = x.q.toLowerCase().replace(/\s+/g, ' ').trim(); if (!q) return; total++;
        var L = [q], seen = {};
        if (word) { L = q.split(/[^\p{L}\p{N}'’&-]+/u).filter(Boolean); var k = L.filter(function (w) { return !QSKIP.test(w); }); if (k.length) L = k; }
        L.forEach(function (w) {
          if (seen['_' + w]) return; seen['_' + w] = 1;
          var r = g['_' + w] || (g['_' + w] = { w: w, n: 0, ppl: {}, p: 0, last: 0, h: 0, est: false });
          r.n++; if (v[1] >= r.last) { r.last = v[1]; r.est = x.h === null; r.h = r.est ? estimate(q, /^phone/.test(v[3])) : x.h; } if (!r.ppl[p]) { r.ppl[p] = 1; r.p++; }
        });
      });
    });
    var rows = Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) {
      var c = S.qcol, d = c === 'w' ? a.w.localeCompare(b.w, undefined, { numeric: true }) : a[c] - b[c];
      return d * S.qdir || b.n - a.n || b.last - a.last;
    }), show = S.qall ? rows : rows.slice(0, 10);
    var h = '<div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">🔎 Search words <span class="small">(' + total + ' search' + (total === 1 ? '' : 'es') + ')</span></h3>' +
      chips('qmode', [['word', 'Single words', 'Count each word by itself'], ['full', 'Whole searches', 'Count exactly what was typed']], S.qmode);
    if (!rows.length) return h + '<p class="small">No searches in this range.</p></div>';
    h += '<div class="vscr" style="overflow-x:auto"><table><tr>' + QCOLS.map(function (c) {
      var on = S.qcol === c[0], t = c[0] === 'w' && !word ? 'Search' : c[1];
      return '<th aria-sort="' + (on ? (S.qdir < 0 ? 'descending' : 'ascending') : 'none') + '"><button class="vsort' + (on ? ' on' : '') + '" data-qsort="' + c[0] + '" title="Sort by ' + t + (on ? ' (tap to reverse)' : '') + '">' + t + ' <i>' + (on ? (S.qdir < 0 ? '▼' : '▲') : '↕') + '</i></button></th>';
    }).join('') + '</tr>' + show.map(function (r) {
      return '<tr><td style="overflow-wrap:anywhere"><b>' + esc(r.w) + '</b></td><td><b>' + r.n + '</b></td><td' + (r.h ? '' : ' style="color:#A8322A;font-weight:700"') + '>' + (r.est ? '≈ ' : '') + r.h.toLocaleString() + '</td><td>' + r.p + '</td><td style="white-space:nowrap">' + esc(dShort(r.last)) + '</td></tr>';
    }).join('') + '</table></div>';
    h += '<p class="small" style="margin:8px 0 0">Hits = results the buyer got the last time it was searched.' + (rows.some(function (r) { return r.est; }) ? ' ≈ = searched before hits were saved, so this is what it finds today.' : '') + '</p>';
    if (rows.length > 10) h += '<div class="row"><button class="btn line bsm" data-qall="1" title="' + (S.qall ? 'Show only the first 10' : 'Show every one') + '">' + (S.qall ? 'Show only the first 10' : 'Show all ' + rows.length) + '</button></div>';
    return h + '</div>';
  }
  // pre: which day the table belongs to (7-day view), so one person can be open on one day only.
  function table(rows, pre) {
    pre = pre || '';
    var h = '<div class="vscr" style="overflow-x:auto"><table>' + headRow();
    sortRows(rows).forEach(function (p) {
      var used = top(p.tm, false, 3).map(function (x) { return nm(x[0]) + ' ' + dur(x[1]); }).join(', ');
      h += '<tr class="vrow" data-vrow="' + esc(pre + p.k) + '" title="Tap for the visit history"><td><b>' + esc(who(p.k)) + '</b></td><td>' + p.n + '</td><td>' + Object.keys(p.days).length + '</td><td>' + esc(mins(p.min)) + '</td><td>' + esc(used || '–') + '</td><td>' + esc(dShort(p.last) + ' ' + tm(p.last)) + '</td><td>' + esc(Object.keys(p.dev).join(', ')) + '</td></tr>';
      if (S.open === pre + p.k) {
        var did = top(p.act, true, 40).map(function (x) { return nm(x[0], true) + ' ' + x[1]; }).join(', ');
        var its = top(p.it, false, 10).map(function (x) { return itemName(x[0]) + ' (#' + x[0] + ')' + (x[1] > 1 ? ' ×' + x[1] : ''); }).join(', ');
        h += '<tr class="vhist"><td colspan="7"><b>Visit history</b> · first seen ' + esc(dShort(p.first)) + ' · last seen ' + esc(dShort(p.last)) +
          (did ? '<br><b>Did:</b> ' + esc(did) : '') + (its ? '<br><b>Items looked at:</b> ' + esc(its) : '') + '<br>' +
          p.vis.slice().sort(function (a, b) { return b[0] - a[0]; }).map(function (v) {
            var sc = Object.keys(v[6] || {}).map(function (k) { return nm(k) + (v[8] && v[8][k] ? ' ' + dur(v[8][k]) : ''); }).join(', ');
            var q = (v[11] || []).length ? ' · 🔎 ' + v[11].map(qShow).join(', ') : '';
            return '<div>' + esc(dWeek(v[0]) + ' · ' + tm(v[0]) + '–' + tm(v[1]) + ' · ' + mins(Math.max(0, (v[1] - v[0]) / 60000)) + ' · ' + v[3] + ' · ' + ({ house: 'House list', more: 'More Items list', guide: 'Guide' }[v[5]] || 'Sale page')) +
              (sc ? ' · <span class="small">' + esc(sc) + '</span>' : '') + esc(q) +
              visDetail(v) + '</div>';
          }).join('') + '</td></tr>';
      }
    });
    return h + '</table></div>';
  }
  // Dec 20: live view — who is on the site right now (activity in the last 3 minutes). The Visits tab refreshes
  // itself every minute while it's open and on screen; visitors' pages report every minute.
  function liveBox() {
    var now = Date.now(), live = visits().filter(function (v) { return now - v[1] < 180000; }).sort(function (a, b) { return b[1] - a[1]; });
    var h = '<div class="card" style="border:2px solid #2E8B57;margin-bottom:12px"><div class="row" style="margin-top:0;justify-content:space-between;align-items:center"><h3 style="margin:0">🟢 On the site now <span class="small">(' + live.length + ')</span></h3>' +
      '<span class="row" style="margin:0;align-items:center"><span class="small" id="vUpd" style="font-weight:700">' + (S.failed ? '⚠️ Couldn\'t refresh. Still showing ' : 'Updated ') + esc(fmt(S.at || now, { hour: 'numeric', minute: '2-digit', second: '2-digit' })) + ' · refreshes every minute</span>' +
      '<button class="btn line bsm" data-vrefresh="1" title="Get the latest visits now, without reloading the page"' + (S.refreshing ? ' disabled' : '') + '>' + (S.refreshing ? '⏳ Refreshing…' : '🔄 Refresh visits') + '</button></span></div>';
    if (!live.length) return h + '<p class="small" style="margin-bottom:0">Nobody right now.</p></div>';
    live.forEach(function (v) {
      var evs = v[12] || [], here = '', last = [];
      for (var i = evs.length - 1; i >= 0; i--) { var t = String(evs[i][1]); if (!here && /^→ /.test(t)) here = t.slice(2); else if (!/^→ /.test(t) && last.length < 3) last.push(t); }
      if (!here) { var sk = Object.keys(v[6] || {}); here = sk[sk.length - 1] || ''; }
      var k = (function () { var c = owner(v[2]); return c ? 'c:' + c.id : 'd:' + v[2]; })();
      h += '<div style="padding:6px 0;border-top:1px solid #E3E8F0"><b>' + esc(who(k)) + '</b> · ' + esc(v[3]) + ' · on ' + esc(mins(Math.max(0, (v[1] - v[0]) / 60000))) +
        (here ? ' · now: <b>' + esc(nm(here.replace(/ #.*/, '')) + (/ #/.test(here) ? ' ' + here.replace(/^[^#]*/, '') : '')) + '</b>' : '') +
        (last.length ? '<div class="small">' + esc(last.join(' · ')) + '</div>' : '') + '</div>';
    });
    return h + '</div>';
  }
  setInterval(function () { if (typeof tab !== 'undefined' && tab === 'visits' && document.visibilityState === 'visible' && document.getElementById('app') && !S.busy) { S.silent = true; load(true); } }, 60000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && typeof tab !== 'undefined' && tab === 'visits' && !S.busy && Date.now() - S.at > 60000) { S.silent = true; load(true); } });
  // Groups and days that open and close. Until tapped: today is open, other days closed; "didn't tap anything" closed.
  function isOpen(k) { return k in S.cats ? !!S.cats[k] : k.indexOf('day:') === 0 ? k === 'day:' + day(Date.now()) : !/idle$/.test(k); }
  function catHead(k, title, info) { var op = isOpen(k); return '<button class="vcat-h" data-vcat="' + esc(k) + '" aria-expanded="' + op + '" title="' + (op ? 'Hide' : 'Show') + ' this ' + (k.indexOf('day:') === 0 ? 'day' : 'group') + '">' + (op ? '▾ ' : '▸ ') + title + ' <span class="small">(' + info + ')</span></button>'; }
  function vN(n) { return n + ' visit' + (n === 1 ? '' : 's'); }
  function groups(list, pre) {
    var g = { known: [], out: [], idle: [] };
    list.forEach(function (v) { g[!active(v) ? 'idle' : owner(v[2]) ? 'known' : 'out'].push(v); });
    return [['known', '✅', 'People we know · used the site'], ['out', '👀', 'Visitors · used the site'], ['idle', '💤', 'Opened, didn\'t tap anything']].map(function (c) {
      var L = g[c[0]], rows = agg(L), k = pre + c[0];
      if (pre && !rows.length) return '';
      return '<div class="vcat">' + catHead(k, c[1] + ' ' + esc(c[2]), rows.length + ' · ' + vN(L.length)) + (isOpen(k) ? (rows.length ? table(rows, pre) : '<p class="small">None in this range.</p>') : '') + '</div>';
    }).join('');
  }
  // 7 days view (Dec 24): one collapsible section per day, today first.
  function byDay(all) {
    var per = {}; all.forEach(function (v) { var k = day(v[0]); (per[k] || (per[k] = [])).push(v); });
    return lastDays(7).map(function (x, i) {
      var L = per[x.k] || [], k = 'day:' + x.k, ppl = {}, m = 0;
      L.forEach(function (v) { ppl[keyOf(v)] = 1; m += Math.max(0, (v[1] - v[0]) / 60000); });
      var n = Object.keys(ppl).length;
      return '<div class="vcat vday">' + catHead(k, '📅 ' + (i === 0 ? 'Today · ' : i === 1 ? 'Yesterday · ' : '') + esc(dWeek(x.t)), L.length ? vN(L.length) + ' · ' + n + (S.group === 'device' ? ' device' : ' visitor') + (n === 1 ? '' : 's') + ' · ' + mins(m) : 'no visits') +
        (isOpen(k) ? '<div style="margin-left:14px">' + (L.length ? groups(L, x.k + '|') : '<p class="small">No visits this day.</p>') + '</div>' : '') + '</div>';
    }).join('');
  }
  function listCard(title, body) {
    return '<div class="card"><div class="row" style="margin-top:0;justify-content:space-between"><h3 style="margin:0">' + title + '</h3>' +
      chips('vgroup', [['person', 'Person'], ['device', 'Device']], S.group).replace('class="filters"', 'class="filters" style="margin:0"') + '</div>' + body + '</div>';
  }
  function visitsView() {
    var d = S.data;
    var h = chips('vdays', [[1, 'Today'], [7, '7 days'], [30, '30 days'], [90, '90 days']], S.days) +
      chips('vkind', [['all', 'Everyone'], ['known', 'People we know', 'Visits from devices of people who sent us something'], ['out', 'Visitors', 'Devices we can\'t tie to a person yet']], S.kind);
    if (!d) { load(); return h + '<p>Loading visits…</p>'; }
    if (!d.ok) return h + '<p>Visits are unavailable right now. <button class="btn line bsm" data-vreload="1" title="Try loading the visits again">Try again</button></p>';
    if (S.busy && !S.silent) h += '<p class="small">Updating…</p>';
    h += liveBox();
    var all = visits().filter(function (v) { var k = !!owner(v[2]); return S.kind === 'all' || (S.kind === 'known' ? k : !k); });
    var ppl = {}, totMin = 0, phone = 0, act = 0, known = {};
    all.forEach(function (v) { var k = keyOf(v); (ppl[k] || (ppl[k] = {}))[day(v[0])] = 1; totMin += Math.max(0, (v[1] - v[0]) / 60000); if (/^phone/.test(v[3])) phone++; if (active(v)) act++; if (owner(v[2])) known[owner(v[2]).id] = 1; });
    var ret = Object.keys(ppl).filter(function (k) { return Object.keys(ppl[k]).length > 1; }).length, devN = Object.keys(ppl).filter(function (k) { return k.indexOf('d:') === 0; }).length;
    h += '<p class="small" style="font-weight:700">' + [all.length + ' visits', act + ' active', (all.length - act) + ' no taps', ret + ' returning'].join(' · ') + ' · Times are Oklahoma (Central) time. Your own devices are never counted.</p>';
    var tile = function (n, t) { return '<div class="stat"><span>' + esc(t) + '</span><b>' + esc(String(n)) + '</b></div>'; };
    h += '<div class="stats">' + tile(all.length, 'Visits') + tile(Object.keys(known).length, 'People we know who visited') + tile(devN, 'Visitors (devices)') +
      tile(all.length ? mins(totMin / all.length) : '–', 'Average visit') + tile(mins(totMin), 'Total time') + tile(pct(phone, all.length), 'On phones') + '</div>';
    if (S.days === 7) h += listCard('Day by day', byDay(all));
    // charts
    var hours = []; for (var i = 0; i < 24; i++) hours.push(0);
    all.forEach(function (v) { var hr = parseInt(fmt(v[0], { hour: 'numeric', hour12: false }), 10) % 24; hours[hr]++; });
    h += searchGrid(all) + '<div class="vcols">';
    if (S.days > 1) {
      var keys = [], per = {}; for (var j = S.days - 1; j >= 0; j--) { var dk = day(Date.now() - j * 86400000); keys.push(dk); per[dk] = {}; }
      all.forEach(function (v) { var dk = day(v[0]); if (per[dk]) per[dk][keyOf(v)] = 1; });
      var dn = keys.map(function (k) { return Object.keys(per[k]).length; }), dm = Math.max.apply(null, dn.concat([1]));
      h += '<div class="card"><h3 style="margin-top:0">People per day</h3><div class="vchart">' + dn.map(function (c, k) { return '<div title="' + esc(keys[k] + ': ' + c) + '" style="height:' + Math.round(100 * c / dm) + '%"></div>'; }).join('') + '</div><div class="vaxis"><span>' + esc(keys[0]) + '</span><span>max ' + dm + '</span><span>today</span></div></div>';
    }
    var hm = Math.max.apply(null, hours.concat([1]));
    h += '<div class="card"><h3 style="margin-top:0">Busiest hours (visits started)</h3><div class="vchart">' + hours.map(function (c, k) { return '<div title="' + k + ':00 – ' + c + '" style="height:' + Math.round(100 * c / hm) + '%"></div>'; }).join('') + '</div><div class="vaxis"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>11 PM</span></div></div>';
    var secT = {}, tmT = {}, actT = {}, itT = {}, itm = {};
    all.forEach(function (v) {
      Object.keys(v[6] || {}).forEach(function (k) { secT[k] = (secT[k] || 0) + 1; });
      Object.keys(v[8] || {}).forEach(function (k) { tmT[k] = (tmT[k] || 0) + v[8][k]; });
      Object.keys(v[7] || {}).forEach(function (k) { actT[k] = (actT[k] || 0) + v[7][k]; });
      Object.keys(v[9] || {}).forEach(function (k) { itT[k] = (itT[k] || 0) + v[9][k]; });
      Object.keys(v[10] || {}).forEach(function (k) { itm[k] = (itm[k] || 0) + v[10][k]; });
    });
    var sec = top(secT, false, 14), sm = sec.length ? sec[0][1] : 1;
    h += '<div class="card"><h3 style="margin-top:0">Places used (visits · time)</h3>' + (sec.length ? bars(sec.map(function (x) { return [nm(x[0]), x[1], x[1] + ' · ' + dur(tmT[x[0]] || 0)]; }), sm) : '<p class="small">None yet.</p>') + '</div>';
    var ac = top(actT, true, 14), am = ac.length ? ac[0][1] : 1;
    h += '<div class="card"><h3 style="margin-top:0">What they did</h3>' + (ac.length ? bars(ac.map(function (x) { return [nm(x[0], true), x[1]]; }), am) : '<p class="small">Nothing yet.</p>') + '</div>';
    var it = top(itT, false, 12), im = it.length ? it[0][1] : 1;
    h += '<div class="card"><h3 style="margin-top:0">Items looked at most (opens · time)</h3>' + (it.length ? bars(it.map(function (x) { return [itemName(x[0]) + ' #' + x[0], x[1], x[1] + ' · ' + dur(itm[x[0]] || 0)]; }), im) : '<p class="small">None yet.</p>') + '</div>';
    h += '</div>';
    return h + (S.days === 7 ? '' : listCard('By person / device', groups(all, '')));
  }

  // Dec 20, 2026: People and Visits are separate admin tabs (Visits used to hide behind a button inside Who's who).
  function view() {
    if (!S.data) load();
    return '<h2>📇 Who\'s who <span class="small">(' + A.contacts.length + ' people)</span></h2>' + whoView();
  }
  function visitsTab() {
    if (S.data && Date.now() - S.at > 300000) load(true); else if (!S.data) load();
    return '<h2>📊 Visits <span class="small">(visit tracking)</span></h2>' + visitsView();
  }
  function wire() {}
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button,tr[data-vrow]'); if (!b || !document.getElementById('app')) return; var d = b.dataset;
    if (d.vdays) { S.days = +d.vdays; if (S.data && S.data.days < S.days) load(true); render(); }
    else if (d.vkind) { S.kind = d.vkind; render(); }
    else if (d.vgroup) { S.group = d.vgroup; S.open = ''; render(); }
    else if (d.vsort) setSort(d.vsort);
    else if (d.qsort) { if (S.qcol === d.qsort) S.qdir = -S.qdir; else { S.qcol = d.qsort; S.qdir = d.qsort === 'w' ? 1 : -1; } redraw(); }
    else if (d.qmode) { S.qmode = d.qmode; redraw(); }
    else if (d.qall) { S.qall = !S.qall; redraw(); }
    else if (d.vcat) { S.cats[d.vcat] = !isOpen(d.vcat); render(); }
    else if (d.vrow) { S.open = S.open === d.vrow ? '' : d.vrow; render(); }
    else if (d.vrefresh) { // only the visits are fetched; the page itself never reloads
      S.refreshing = S.silent = true; S.failed = false; b.disabled = true; b.textContent = '⏳ Refreshing…'; load(true);
    }
    else if (d.vreload) { load(true); render(); }
    else if (d.whoedit !== undefined) { S.edit = d.whoedit; render(); }
    else if (d.whosave) { var id = d.whosave; call('whoEdit', { id: id, alias: (document.getElementById('whoA') || {}).value, note: (document.getElementById('whoN') || {}).value }).then(function () { S.edit = ''; return reload(); }).catch(function (er) { var el = document.getElementById('whe_' + id); if (el) el.textContent = er.message; }); }
    else if (d.whovis) { tab = 'visits'; S.group = 'person'; S.kind = 'known'; S.days = 90; S.cats.known = 1; S.open = 'c:' + d.whovis; load(true); render(); window.scrollTo(0, 0); }
    else if (d.whomerge) {
      var keep = d.whomerge, sel = document.getElementById('whm_' + keep), from = sel ? sel.value : '';
      if (!from) { var el = document.getElementById('whe_' + keep); if (el) el.textContent = 'Pick the other card first.'; return; }
      if (S.merge !== keep) { S.merge = keep; b.textContent = 'Tap again to merge'; b.style.borderColor = '#A8322A'; b.style.color = '#A8322A'; return; }
      S.merge = ''; call('whoMerge', { keep: keep, from: from }).then(function () { load(true); return reload(); }).catch(function (er) { var el2 = document.getElementById('whe_' + keep); if (el2) el2.textContent = er.message; });
    }
  });
  return { view: view, visits: visitsTab, wire: wire, load: load };
})();
