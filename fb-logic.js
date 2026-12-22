/* Facebook Marketplace import (Dec 19, 2026). Adds to the shared sale rules (logic.js), on the site and in the
   Google script (copy of this file = FbLogic.gs). Debbie's Marketplace ads are read in Richard's own Chrome and
   sent here with fbImport. Each ad is one row of the "Marketplace" sheet:
     id (fb + listing number), url, title, price, photo, desc, status (New | Added | Archived),
     live (y = still for sale there, Pending included; gone = sold or removed; fbs says which), firstSeen, lastSeen, goneAt, decidedAt.
   New ads wait on the admin page until Richard taps Add or Archive. Only Added + still-listed ads show to buyers. */
(function () {
  if (typeof Sale === 'undefined') return;
  var DEFAULT_URL = 'https://www.facebook.com/marketplace/profile/1143217094/';
  // Dec 20: Richard's ads come in too, mixed in with Debbie's. Each ad's "who" says whose page it came from
  // (shown on the admin page only), so a full check of one page never marks the other one's ads as gone.
  var RICHARD_URL = 'https://www.facebook.com/marketplace/profile/530276663/';
  // Dec 20: Debbie's Vinted closet comes in too (who = 'vinted', id "vt" + item number). Vinted items are NOT sale
  // items: no favorites, bundles, Grab It or offers; buyers only get a link to her Vinted ad. They show while
  // Added and still listed on Vinted (sold or removed on Vinted takes them off).
  var VINTED_URL = 'https://www.vinted.com/member/3177390944';
  function whoOf(r) { return r.who === 'richard' ? 'richard' : r.who === 'vinted' ? 'vinted' : 'debbie'; }
  function isVt(r) { return r && r.who === 'vinted'; }
  function pre(who) { return who === 'vinted' ? 'vt' : 'fb'; }
  /* Dec 20: the same item on both Facebook and Vinted shows only the Facebook one (it can be favorited, bundled
     and offered on). Same item = the titles share at least 80% of their words (3 or more words), ignoring
     filler words. The Facebook ad counts while it's on the sale site (Added), even once its item is sold. */
  var FILL = { the: 1, and: 1, for: 1, with: 1, size: 1, new: 1, used: 1, vintage: 1 };
  function words(t) { var o = {}; String(t || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).forEach(function (w) { if (w.length > 2 && !FILL[w]) o[w] = 1; }); return o; }
  function sameItem(a, b) { var x = words(a), y = words(b), nx = Object.keys(x).length, ny = Object.keys(y).length, c = 0; Object.keys(x).forEach(function (w) { if (y[w]) c++; }); return c >= 3 && c / Math.min(nx, ny) >= 0.8; }
  function fbTwin(db, r) { if (!isVt(r)) return null; var all = rows(db); for (var i = 0; i < all.length; i++) { var f = all[i]; if (!isVt(f) && f.status === 'Added' && sameItem(r.title, f.title)) return f; } return null; }
  var STATUSES = { New: 1, Added: 1, Archived: 1 };

  function bad(m) { var e = new Error(m); e.user = true; throw e; }
  function rows(db) { if (!db.fb) db.fb = []; return db.fb; }
  function meta(db) { db.meta = db.meta || {}; if (!db.meta.fb) db.meta.fb = {}; return db.meta.fb; }
  function cut(s, n) { return String(s == null ? '' : s).replace(/\s+$/, '').slice(0, n); }
  // Listing number from a number, "fb123…" or an item link. Kept as text ("fb" + digits) so the sheet never rounds it.
  function num(v) { var m = String(v == null ? '' : v).match(/(?:items?\/|^fb|^vt|^)(\d{6,})/); return m ? m[1] : ''; }
  function find(db, n, p) { var id = (p || 'fb') + n, r = rows(db); for (var i = 0; i < r.length; i++) if (String(r[i].id) === id) return r[i]; return null; }
  // A row by its full id ("fb…" or "vt…"); a bare number or Facebook link means a Facebook ad.
  function findId(db, x) { var s = String(x == null ? '' : x), m = s.match(/^(fb|vt)(\d{6,})$/); return m ? find(db, m[2], m[1]) : find(db, num(s)); }
  function itemUrl(n) { return 'https://www.facebook.com/marketplace/item/' + n + '/'; }
  function isFbPic(u) { return /fbcdn\.net|facebook\.com|vinted\.net/.test(String(u || '')); }
  // Google script only: copies a Facebook photo into the sale's Drive folder (Facebook photo links expire).
  // Dec 20: photos for one import are copied all at once first (Sale.fbCopyPhotos), then picked up here.
  var copied = {};
  function keepPhoto(u, n) { if (!u || !isFbPic(u)) return u; if (copied[u]) return copied[u]; if (typeof Sale.fbCopyPhoto !== 'function') return u; try { return Sale.fbCopyPhoto(u, n) || u; } catch (e) { return u; } }
  function copyAll(list) {
    copied = {}; list = list.filter(function (x) { return x.u && isFbPic(x.u); });
    if (!list.length || typeof Sale.fbCopyPhotos !== 'function') return;
    try { copied = Sale.fbCopyPhotos(list) || {}; } catch (e) { copied = {}; }
  }

  function setLink(db, a) {
    var u = String(a.url || '').trim();
    if (a.who === 'vinted') {
      if (!/^https:\/\/(www\.)?vinted\.com\/member\/\d+/.test(u)) bad('Please paste her vinted.com member page link (like https://www.vinted.com/member/123…).');
      meta(db).url3 = u.slice(0, 300); return { ok: true, url: meta(db).url3 };
    }
    if (!/^https:\/\/(www\.|m\.|web\.)?facebook\.com\/\S+$/.test(u)) bad('Please paste a facebook.com link (a Marketplace seller page).');
    if (a.who === 'richard') { meta(db).url2 = u.slice(0, 300); return { ok: true, url: meta(db).url2 }; }
    meta(db).url = u.slice(0, 300); return { ok: true, url: meta(db).url };
  }

  /* a.seen: every ad on her seller page right now [{id or url, title, price, photo}]
     a.details: { listingNumber: { desc, photo, title, price } } read from each NEW ad's own page
     a.complete: false if the seller page didn't fully load, or it was a quick check (then nothing is marked sold/removed)
     a.missing: { listingNumber: 'Pending'|'Live'|'Sold'|'Removed'|'Unknown' } (Dec 21): what each ad that isn't on the active list
       says on its own page. Pending stays with the current ads; only Sold or Removed drops off; Unknown changes nothing.
     a.statusOnly: only a.missing is applied (no page was read).
     a.mode: 'quick' | 'full' (Dec 20 bookmark). Each seen ad may carry fbs: a status word shown on her page (Pending…). */
  function importAds(db, a, now) {
    var who = a.seller === 'richard' ? 'richard' : a.seller === 'vinted' ? 'vinted' : 'debbie', P = pre(who);
    var seen = a.seen || [], det = a.details || {}, complete = a.complete !== false, got = {}, goneNames = [], out = { ok: true, added: 0, back: 0, gone: 0, changed: 0, listed: 0, pending: 0, unsure: 0 }, miss = a.missing || {};
    if (complete && !seen.length) bad('No ads were read from her page, so nothing was changed. Check that the page loaded.');
    copyAll(seen.map(function (s) { var n = num(s.id || s.url), d = det[n] || {}, r = n && find(db, n, P); return (!r || isFbPic(r.photo) || !r.photo || (a.refresh && d.photo)) ? { u: d.photo || s.photo || (r && r.photo), n: n } : {}; }));
    seen.forEach(function (s) {
      var n = num(s.id || s.url); if (!n || got[n]) return; got[n] = 1; out.listed++;
      var d = det[n] || {}, r = find(db, n, P);
      // Dec 20: on the seller's own ads Facebook puts a banner ("Renew your listing?") above the title, so the ad
      // page's first line is only used when it starts like the title on the seller page.
      var lo = function (x) { return String(x || '').toLowerCase().replace(/\s+/g, ' ').trim(); };
      if (d.title && s.title && lo(d.title).indexOf(lo(s.title).slice(0, 20)) !== 0) d = Object.assign({}, d, { title: s.title });
      var title = cut(d.title || s.title, 200), price = cut(d.price || s.price, 40);
      if (!r) {
        r = { id: P + n, url: who === 'vinted' ? cut(s.url, 300) || 'https://www.vinted.com/items/' + n : itemUrl(n), title: title, price: price, photo: '', desc: cut(d.desc, 4000), status: 'New', live: 'y', firstSeen: now, lastSeen: now, goneAt: '', decidedAt: '', fbs: cut(s.fbs, 30), who: who };
        r.photo = keepPhoto(d.photo || s.photo, n);
        rows(db).push(r); out.added++; return;
      }
      r.lastSeen = now; r.who = who;
      if (r.live !== 'y') { r.live = 'y'; r.goneAt = ''; out.back++; }
      // Only real changes count: the sheet keeps "$20" as 20, and the seller page shortens titles, so compare
      // prices by amount and take a new title only from the ad's own page.
      var pn = function (v) { var m = String(v == null ? '' : v).replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? Number(m[0]) : (/free/i.test(String(v)) ? 0 : null); };
      var changed = false;
      if (d.title && cut(d.title, 200) !== String(r.title)) { r.title = cut(d.title, 200); changed = true; }
      if (price && pn(price) !== null && pn(price) !== pn(r.price)) { r.price = price; changed = true; }
      if (cut(s.fbs, 30) !== String(r.fbs || '')) { r.fbs = cut(s.fbs, 30); changed = true; }
      if (d.desc && cut(d.desc, 4000) !== String(r.desc || '')) { if (r.desc) changed = true; r.desc = cut(d.desc, 4000); }
      if (changed) out.changed++;
      if (a.refresh && d.photo) { r.photo = keepPhoto(d.photo, n); changed = true; } // Dec 20: re-take the cover picture
      else if (isFbPic(r.photo) || !r.photo) r.photo = keepPhoto(d.photo || s.photo || r.photo, n); // retry an earlier copy that failed
    });
    // Vinted: an item marked Sold in her closet leaves the site at once (only Sold counts, like Facebook).
    if (who === 'vinted') rows(db).forEach(function (r) { if (isVt(r) && r.live === 'y' && /^sold$/i.test(r.fbs || '')) { r.live = 'gone'; r.goneAt = now; out.gone++; goneNames.push(String(r.title || '').slice(0, 40)); } });
    // Dec 21: Facebook ads that aren't on the active list go by what their own page says.
    if (who !== 'vinted') rows(db).forEach(function (r) {
      var n = num(r.id), st = miss[n]; if (got[n] || whoOf(r) !== who) return;
      if (st === 'Pending' || st === 'Live') {
        if (r.live !== 'y') { r.live = 'y'; r.goneAt = ''; out.back++; }
        var f = st === 'Pending' ? 'Pending' : ''; if (String(r.fbs || '') !== f) { r.fbs = f; out.changed++; }
        if (f) out.pending++; r.lastSeen = now;
      } else if (st === 'Sold' || st === 'Removed') {
        if (r.live === 'y') { r.live = 'gone'; r.goneAt = now; out.gone++; var gi = itemOf(db, r.item); goneNames.push((gi ? gi.id + ' ' : '') + String(r.title || '').slice(0, 40) + ': ' + st.toLowerCase()); }
        else if (r.fbs !== st) out.changed++;
        // Dec 21: sold on Facebook = off the sale site at once (hidden, so no sale price is made up; Richard enters it when he
        // marks it Sold). Done once, so showing it again by hand sticks. An item with more copies stays: only one sold.
        var si = st === 'Sold' && r.fbs !== st && r.status === 'Added' ? itemOf(db, r.item) : null;
        if (si && (si.status === 'Available' || si.status === 'Offers open') && !db.items.some(function (x) { return x.copyOf === si.id; })) { si.status = 'Hidden'; out.off = (out.off || 0) + 1; }
        r.fbs = st;
      } else if (complete && !a.statusOnly && r.live === 'y') out.unsure++; // couldn't be read: left as it is
    });
    if (complete && who === 'vinted') rows(db).forEach(function (r) { var n = num(r.id); if (r.live === 'y' && !got[n] && whoOf(r) === who) { r.live = 'gone'; r.goneAt = now; out.gone++; var gi = itemOf(db, r.item); goneNames.push((gi ? gi.id + ' ' : '') + String(r.title || '').slice(0, 40)); } });
    var m = meta(db); if (!a.statusOnly) m.lastRun = now; if (!a.statusOnly) m.last = { added: out.added, gone: out.gone, pending: out.pending, unsure: out.unsure, back: out.back, listed: out.listed, complete: complete, mode: a.mode || 'full', who: who };
    if (out.added || out.gone) {
      var txt = (who === 'vinted' ? 'Vinted check (Debbie\'s closet): ' : 'Facebook check (' + (who === 'richard' ? 'Richard' : 'Debbie') + '\'s page): ') + [out.added ? out.added + ' new ad' + (out.added === 1 ? '' : 's') + ' waiting for Add or Archive' : '', out.gone ? out.gone + (who === 'vinted' ? ' sold or removed on Vinted (' + goneNames.join('; ') + '). They are off the site' : ' sold or removed on Facebook (' + goneNames.join('; ') + '). Sold ones are off the site: mark them Sold in Items with the price to count them. Removed ones stay for sale') : ''].filter(Boolean).join(', ') + '.';
      db.log = db.log || []; db.log.push({ id: 'n' + now.toString(36) + 'fb', time: now, type: 'facebook', text: txt, items: '', seen: false, emailed: false });
    }
    syncItems(db, now);
    return out;
  }

  /* Categories (Dec 19, 2026): an ordered list Richard can rename, add to, reorder and delete, kept in
     meta.fb.cats as [{id, name}]. Each ad's category id is in its "cat" column. The first time categories
     are used, the two starting ones are made and every ad already added goes into the first one. */
  function cats(db) {
    var m = meta(db);
    if (!m.cats) {
      m.cats = [{ id: 'c1', name: 'New Items for Christmas' }, { id: 'c2', name: 'Miscellaneous for Sale' }]; m.catSeq = 2;
      rows(db).forEach(function (r) { if (r.status === 'Added' && !r.cat) r.cat = 'c1'; });
    }
    return m.cats;
  }
  function catOk(db, id) { return cats(db).some(function (c) { return c.id === id; }); }
  function catName(n) { n = String(n || '').trim().slice(0, 60); if (!n) bad('Please type a name for the category.'); return n; }
  function setCats(db, a) {
    var cs = cats(db), m = meta(db), i = -1, op = String(a.op || '');
    cs.forEach(function (c, k) { if (c.id === a.id) i = k; });
    if (op === 'add') { m.catSeq = (m.catSeq || cs.length) + 1; var c = { id: 'c' + m.catSeq, name: catName(a.name) }; cs.push(c); return { ok: true, id: c.id }; }
    if (i < 0) bad('That category was not found. Reload the page.');
    if (op === 'rename') cs[i].name = catName(a.name);
    else if (op === 'up' || op === 'down') { var j = op === 'up' ? i - 1 : i + 1; if (j >= 0 && j < cs.length) { var t = cs[i]; cs[i] = cs[j]; cs[j] = t; } }
    else if (op === 'delete') {
      if (cs.length < 2) bad('Keep at least one category.');
      var to = a.moveTo && a.moveTo !== a.id && catOk(db, a.moveTo) ? a.moveTo : cs[i === 0 ? 1 : 0].id;
      rows(db).forEach(function (r) { if (r.cat === a.id) r.cat = to; });
      var ic = itemCats(db); Object.keys(ic).forEach(function (k) { if (ic[k] === a.id) ic[k] = to; });
      cs.splice(i, 1); return { ok: true, movedTo: to };
    } else bad('Unknown choice.');
    return { ok: true };
  }
  function setCat(db, a) {
    cats(db); if (!catOk(db, a.cat)) bad('Pick a category.');
    var r = findId(db, a.id); if (!r) bad('That ad was not found. Reload the page.');
    r.cat = a.cat; return { ok: true };
  }

  /* House List View (Dec 19, 2026): the house items share these categories. meta.fb.itemCats maps a card's
     lead id (the lot or treasure box, "C:" + collection name, or the item) to a category id. */
  function itemCats(db) { var m = meta(db); if (!m.itemCats) m.itemCats = {}; return m.itemCats; }
  function setItemCat(db, a) {
    cats(db); var keys = [].concat(a.keys || a.key || []); if (!keys.length) bad('Nothing picked.');
    if (!catOk(db, a.cat)) bad('Pick a category.');
    keys.forEach(function (k) { itemCats(db)[String(k).slice(0, 120)] = a.cat; }); return { ok: true };
  }

  /* Facebook ads as real sale items (Dec 19, 2026): every ad Richard adds becomes an item in the
     "Facebook Marketplace" room (FB1, FB2, ...), so buyers can favorite it, bundle it, Grab It or make an
     offer, and it goes Pending/Sold like the house items. The room has no sales floor. The ad row keeps the
     item's number in its "item" column. Archived ads hide their item. Dec 21: an ad that is
     Sold on Facebook takes its item off the site (Hidden) and Richard gets a notice to mark it Sold with the price;
     a Pending ad, or one removed from Facebook without a sale, stays listed. */
  if (!Sale.roomCode('FB')) Sale.ROOMS.push(['FB', 'Facebook Marketplace']);
  function pnum(v) { var m = String(v == null ? '' : v).replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? Number(m[0]) : 0; }
  function itemOf(db, id) { if (!id) return null; for (var i = 0; i < db.items.length; i++) if (db.items[i].id === id) return db.items[i]; return null; }
  function syncItems(db, now) {
    var made = 0;
    rows(db).forEach(function (r) {
      if (isVt(r)) return; // Vinted ads are links only, never sale items
      var it = itemOf(db, r.item), open = it && (it.status === 'Available' || it.status === 'Offers open');
      if (r.status === 'Added' && r.live === 'y') {
        if (!it) {
          r.item = Sale.adminActions.addItem(db, { room: 'FB', name: r.title || 'Facebook item', price: pnum(r.price), photos: r.photo ? [r.photo] : [], labels: ['Front'], details: r.desc || '' }, now).id;
          made++; return;
        }
        if (it.status === 'Hidden') it.status = 'Available';
        if (open || it.status === 'Available') { it.name = r.title || it.name; var p = pnum(r.price); it.price = p > 0 ? p : ''; if (r.photo && String(it.photos).split(',')[0] !== r.photo) it.photos = r.photo; if (r.desc && !it.details) it.details = r.desc; }
      } else if (it && r.status === 'Added') {
        if (it.status === 'Hidden' && r.fbs !== 'Sold') it.status = 'Available'; // removed from Facebook (not sold): keep it listed until marked Sold
      } else if (it && open) it.status = 'Hidden';
    });
    return made;
  }
  function fbSync(db, a, now) { return { ok: true, made: syncItems(db, now) }; }

  function setStatus(db, a, now) {
    var st = String(a.status || ''); if (!STATUSES[st]) bad('Unknown choice.');
    var cs = cats(db), cat = a.cat && catOk(db, a.cat) ? a.cat : '';
    var list = [].concat(a.ids || a.id || []), n = 0;
    list.forEach(function (x) { var r = findId(db, x); if (r) { r.status = st; r.decidedAt = now; if (cat) r.cat = cat; else if (st === 'Added' && !catOk(db, r.cat)) r.cat = cs[0].id; n++; } });
    if (!n) bad('That ad was not found. Reload the page.');
    syncItems(db, now);
    return { ok: true, n: n };
  }

  function pub(r) { var o = { id: r.id, url: r.url, title: r.title, price: r.price, photo: r.photo, desc: r.desc, firstSeen: r.firstSeen, cat: r.cat || '', item: r.item || '' }; if (isVt(r)) { o.src = 'vinted'; o.item = ''; } return o; }
  function newest(a, b) { return Number(b.firstSeen || 0) - Number(a.firstSeen || 0); }

  // Sample ads for the demo preview only (admin.html?demo=1).
  function demoSeed(db, now) {
    if (typeof Api === 'undefined' || !Api.demo || meta(db).seeded) return;
    meta(db).seeded = 1; meta(db).url = DEFAULT_URL; meta(db).lastRun = now - 3600000;
    [['1111111111111111', 'Sample: Wicker patio set (4 pieces)', '$120', 'Sofa, two chairs and a glass-top table. Cushions included. Some fading on the arms.', 'Added'],
     ['2222222222222222', 'Sample: Kids bike, 20 inch', '$35', 'Blue, training wheels removed. Tires hold air.', 'Added'],
     ['3333333333333333', 'Sample: Crock-Pot 6 quart', '$15', 'Works great, lid and insert have no chips.', 'New'],
     ['4444444444444444', 'Sample: Box of Christmas lights', '$10', 'About 15 strands, all tested.', 'New']].forEach(function (s, k) {
      rows(db).push({ id: 'fb' + s[0], url: itemUrl(s[0]), title: s[1], price: s[2], photo: '', desc: s[3], status: s[4], live: 'y', firstSeen: now - k * 3600000, lastSeen: now, goneAt: '', decidedAt: '', cat: s[4] === 'Added' ? 'c1' : '' });
    });
    rows(db).push({ id: 'vt5555555555', url: 'https://www.vinted.com/items/5555555555-sample', title: 'Sample (Vinted): Carter\'s toddler sweater, 3T', price: '$10', photo: '', desc: 'Knit button front. Very good condition.', status: 'New', live: 'y', firstSeen: now, lastSeen: now, goneAt: '', decidedAt: '', cat: '', who: 'vinted' });
    syncItems(db, now);
  }

  var basePublic = Sale.publicView, baseAdmin = Sale.adminView;
  Sale.publicView = function (db, now) {
    demoSeed(db, now);
    var out = basePublic(db, now);
    var cs = cats(db);
    out.fb = rows(db).filter(function (r) { if (isVt(r)) return r.status === 'Added' && r.live === 'y' && !fbTwin(db, r); var it = itemOf(db, r.item); return r.status === 'Added' && (it ? !(it.status === 'Sold' || it.status === 'Hidden') : r.live === 'y'); }).sort(newest).map(function (r) { var o = pub(r); if (!catOk(db, o.cat)) o.cat = cs[cs.length - 1].id; return o; });
    out.fbCats = cs;
    out.itemCats = itemCats(db);
    return out;
  };
  Sale.adminView = function (db, now) {
    demoSeed(db, now);
    var out = baseAdmin(db, now), m = meta(db);
    out.fbCats = cats(db);
    out.fb = rows(db).slice().sort(newest).map(function (r) { var o = pub(r); o.status = r.status; o.live = r.live; o.fbs = r.fbs || ''; o.who = whoOf(r); var tw = fbTwin(db, r); if (tw) o.twin = tw.title; o.lastSeen = r.lastSeen; o.goneAt = r.goneAt; o.decidedAt = r.decidedAt; return o; });
    out.fbMeta = { url: m.url || DEFAULT_URL, url2: m.url2 || RICHARD_URL, url3: m.url3 || VINTED_URL, lastRun: m.lastRun || '', last: m.last || null };
    return out;
  };
  Sale.adminActions.fbImport = importAds;
  Sale.adminActions.fbSet = setStatus;
  Sale.adminActions.fbLink = setLink;
  Sale.adminActions.fbCats = setCats;
  Sale.adminActions.fbCat = setCat;
  Sale.adminActions.itemCat = setItemCat;
  Sale.adminActions.fbSync = fbSync;
  Sale.fbNum = num;
  Sale.FB_DEFAULT_URL = DEFAULT_URL;
})();
