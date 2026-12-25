/* Sales-floor pop-ups, item pages, collections, treasure chest and extras.
   Build plan rules 61-88. Uses globals from index.html: V, room, render, load, itemById,
   bundle, myFavs, toggleFav, grabDlg, offerDlg, stateText, esc, dollars. */
/* Full-screen views (Dec 18): a display (shelving unit) and an item page each fill the screen with nothing competing.
   Close, Esc, or the browser's / phone's Back button returns to where you were (one Back per view). */
var FS = (function () {
  var skip = 0;
  function opened() { try { history.pushState({ msfs: Date.now() }, ''); } catch (e) {} }
  function closed() { if (history.state && history.state.msfs) { skip++; history.back(); } }
  window.addEventListener('popstate', function () {
    if (skip) { skip--; return; }
    var v = document.querySelector('dialog.fsv[open]'), s = document.getElementById('sheet'), z = document.getElementById('sfZoom');
    if (v) { v._fsPop = 1; v.close(); }
    else if (s && s.open) { s._fsPop = 1; s.close(); }
    else if (z && z.classList.contains('on')) Floor.closeUnit(true);
  });
  // A dialog that should take a Back step: opening adds one, closing (any way) removes it.
  function track(d) {
    if (!d || d._fsTracked) return; d._fsTracked = 1;
    var show = d.showModal.bind(d);
    d.showModal = function () { var was = d.open; show(); if (!was) opened(); };
    d.addEventListener('close', function () { if (d._fsPop) { d._fsPop = 0; return; } closed(); });
  }
  return { opened: opened, closed: closed, track: track };
})();

var Rooms = (function () {
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var popEl = null, focusId = '', lists = {}, seenChest = false;
  var CHEST_SVG = '<img class="chestico" src="img/chest-closed.png" alt="">';

  function stCls(s) { return s === 'Offers open' ? 'Offers' : s; }
  function pill(s) { return '<span class="pill p-' + stCls(s) + '">' + esc(s === 'Offers open' ? 'Offers in' : s) + '</span>'; }
  function priceTxt(i) { return i.lotOnly ? 'Whole lot only' : (i.price ? dollars(i.price) + (i.qty > 1 ? ' each' : '') : 'Make an offer'); }
  function thumb(i) { return cardPic(i) ? '<img' + (cardCut(i) ? ' class="iscut"' : '') + ' src="' + esc(phSz(cardPic(i), 400)) + '" alt="" loading="lazy">' : '<span class="ph2">' + (i.kind === 'box' ? '🧰' : '📷') + '</span>'; }
  function items() { return V ? V.items : []; }
  function boxes() { return items().filter(function (i) { return i.kind === 'box' && !i.noChest; }); } // only boxes kept in the treasure chest
  // Dec 19: the chest is only where you put it (any room). Not placed = not on any floor.
  function chestFloor() { var p = V && V.chestPos; return boxes().length && p && String(p.host || '').indexOf('F:') === 0 ? p.host.slice(2) : ''; }
  function onUnit(uid) { return items().filter(function (i) { return i.host === uid && i.kind === 'item'; }); }
  function takeFocus() { var f = focusId; focusId = ''; return f; }

  /* ---------- recently viewed (rule 79) ---------- */
  function recent() { try { return JSON.parse(localStorage.getItem('ms_recent') || '[]'); } catch (e) { return []; } }
  function addRecent(id) { var r = recent().filter(function (x) { return x !== id; }); r.unshift(id); try { localStorage.setItem('ms_recent', JSON.stringify(r.slice(0, 12))); } catch (e) {} }

  /* ---------- after every render ---------- */
  function decorate() {
    if (!V) return;
    // "Just sold" ribbon (rule 75)
    var rb = document.getElementById('ribbon');
    if (V.justSold && V.justSold.length) {
      rb.hidden = false;
      rb.innerHTML = '<span class="lbl">Just sold</span><span class="run">' + V.justSold.map(function (n) { return '<span>✨ ' + esc(n) + ' found a new home</span>'; }).join('') + '</span>';
    } else rb.hidden = true;
    // Treasure chest tile on the room grid (rule 83)
    var bx = boxes().filter(function (b) { return b.status !== 'Sold'; });
    var mc = document.getElementById('mapChest'); if (mc) mc.hidden = !bx.length;
    if (bx.length) {
      var g = document.getElementById('rooms');
      g.insertAdjacentHTML('afterbegin', '<button class="roomtile chest" data-chest="1"><b>🧰 Treasure chest</b><span>' + bx.length + ' treasure box' + (bx.length > 1 ? 'es' : '') + '</span></button>');
    }
    // Treasure chest card on its room's sales floor (rules 82-83)
    var host = document.getElementById('sfChest');
    host.innerHTML = room && room === chestFloor() && bx.length ? '<button class="chestcard" data-chest="1">' + CHEST_SVG + '<span><b>The treasure chest</b><span>' + bx.length + ' treasure box' + (bx.length > 1 ? 'es' : '') + ' of collections sold as a whole. Tap to open.</span></span></button>' : '';
    // Recently viewed (rule 79)
    var rv = recent().map(itemById).filter(Boolean);
    var rh = document.getElementById('recent');
    rh.hidden = !rv.length;
    if (rv.length) rh.innerHTML = '<h3 style="font-size:18px;margin:0 0 8px">Recently viewed</h3><div class="strip">' + rv.map(miniHtml).join('') + '</div>';
  }

  function miniHtml(i) {
    return '<button class="mini" data-item="' + i.id + '">' + thumb(i) + '<span class="t">' + esc(i.name) + '<small>' + priceTxt(i) + ' ' + pill(i.status) + (i.isNew ? ' <span class="pill p-New">New</span>' : '') + '</small></span></button>';
  }

  /* ---------- preview hang tag for a piece on a sales floor (rule 70) ---------- */
  function showPop(id, anchor) {
    closePop();
    var i = itemById(id); if (!i || !anchor) return;
    popEl = document.createElement('div'); popEl.className = 'sf-pop';
    popEl.innerHTML = '<button class="x2" aria-label="Close" data-popx="1">✕</button>' + (cardPic(i) ? '<img' + (cardCut(i) ? ' class="iscut"' : '') + ' src="' + esc(phSz(cardPic(i), 400)) + '" alt="">' : '<img alt="">') +
      '<div class="in"><div class="r1"><h4>' + esc(i.name) + '</h4><b>' + priceTxt(i) + '</b></div>' +
      (i.size ? '<div style="font-size:14px;font-weight:600">📏 ' + esc(i.size) + '</div>' : '') +
      (i.favs >= 2 ? '<div style="color:var(--red);font-weight:700;font-size:14px">♥ ' + i.favs + ' people love this</div>' : '') +
      '<div class="r2">' + pill(i.status) + '<button class="btn navy" data-item="' + i.id + '">See more</button></div></div>'; // Dec 21: compact text, more room for the picture
    document.body.appendChild(popEl);
    if (innerWidth <= 760) return;
    // Dec 21: the card takes the picture's own shape (tall or wide), so nothing is cropped and no blank bands show.
    var el = popEl, im = el.querySelector('img'), r = anchor.getBoundingClientRect();
    var place = function () {
      if (popEl !== el) return;
      if (im.naturalWidth) {
        var ar = im.naturalWidth / im.naturalHeight, w = Math.max(240, Math.min(400, 320 * ar));
        el.style.width = Math.round(w) + 'px'; im.style.height = Math.round(Math.min(320, w / ar)) + 'px';
      }
      var pw = el.offsetWidth, ph = el.offsetHeight, left = r.right + 8, top = r.top + r.height / 2 - ph / 2;
      if (left + pw > innerWidth - 8) left = r.left - pw - 8;
      el.style.left = Math.max(8, left) + 'px'; el.style.top = Math.max(8, Math.min(top, innerHeight - ph - 8)) + 'px';
    };
    place(); if (!im.naturalWidth) im.onload = place;
  }
  function closePop() { if (popEl) { popEl.remove(); popEl = null; } }

  /* ---------- open a room centered on an item (rule 64) ---------- */
  function openAt(id) {
    var i = itemById(id); if (!i) return;
    if (dlgOpen()) document.getElementById('sheet').close();
    var d0 = document.getElementById('dlg'); if (d0.open) d0.close();
    Floor.closeUnit(); closePop();
    if (i.kind === 'box') { openBox(id, true); return; }
    var f = Sale.spotFloor(i, itemById); // Dec 20: the floor it stands on (a shop inside a room counts)
    if (!f || !i.host) { if (f) { goRoom(f); } openItem(id); return; }
    focusId = id; goRoom(f);
  }
  function dlgOpen() { var s = document.getElementById('sheet'); return s && s.open; }

  /* ---------- full item page (rules 62, 65, 72-74, 77, 80) ---------- */
  var cur = null, vi = 0;
  function openItem(id) {
    var i = itemById(id); if (!i) return;
    if (i.kind === 'box') { openBox(id); return; }
    closePop(); cur = i; vi = 0; addRecent(id); drawItem(); if (window.Visits) Visits.item(id);
    var s = document.getElementById('sheet'); if (!s.open) s.showModal();
  }
  function views(i) {
    var v = i.photos.map(function (u, k) { return { u: u, l: i.labels[k] || (k ? 'Photo ' + (k + 1) : 'Front') }; });
    // Dec 21: cutout collections open on the cutout, then the front-and-bottom photo (a piece with 1 photo keeps it as the 2nd view)
    if (cardCut(i)) v = [{ u: i.cut, l: 'Front', cut: 1 }].concat(v.length > 1 ? v.slice(1) : v.map(function (x) { return { u: x.u, l: 'Photo' }; }));
    return v.length ? v : [{ u: '', l: 'Photo coming soon' }];
  }
  // Dec 19: on phones, Facebook items link to the ad on Facebook for the rest of their photos (only one is imported).
  function fbPhotos(i) {
    if (i.room !== 'FB' || !document.body.classList.contains('phone')) return '';
    var ad = (V.fb || []).filter(function (a) { return a.item === i.id; })[0];
    return ad && ad.url ? '<a class="btn line fbphotos" href="' + esc(ad.url) + '" rel="noopener" title="Opens this ad on Facebook Marketplace">📘 See all photos on Facebook ↗</a>' : '';
  }
  function drawItem() {
    var i = cur, v = views(i), sold = i.status === 'Sold', pend = i.status === 'Pending', inB = bundle.indexOf(i.id) >= 0;
    var cv = v[vi];
    var main = cv.u ? '<img src="' + esc(phSz(cv.u, 800)) + '" alt="' + esc(i.name + ', ' + cv.l) + '">' : '<div class="phc"><span style="font-size:34px">📷</span>Photo coming soon</div>';
    var thumbs = v.length > 1 ? '<div class="thumbs">' + v.map(function (x, k) { return '<button class="th' + (k === vi ? ' on' : '') + '" data-vi="' + k + '">' + (x.u ? '<img src="' + esc(phSz(x.u, 400)) + '" alt="">' : '') + esc(x.l) + '</button>'; }).join('') + '</div>' : '';
    // Peek inside / lights on-off quick switches (rules 72, 74)
    var quick = v.map(function (x, k) { return /light|lit|door|open|inside/i.test(x.l) && k !== vi ? '<button data-vi="' + k + '">' + (/light|lit/i.test(x.l) ? '💡 ' : '🚪 ') + esc(x.l) + '</button>' : ''; }).join('');
    var nearby = '';
    var unit = i.host && i.host.indexOf('F:') !== 0 ? itemById(i.host) : null;
    if (unit) {
      var sib = onUnit(unit.id).filter(function (x) { return x.id !== i.id; })
        .sort(function (a, b) { return (Math.hypot(a.px - i.px, a.py - i.py)) - (Math.hypot(b.px - i.px, b.py - i.py)); }).slice(0, 8);
      if (sib.length) nearby = '<div class="row"><h4>Nearby on the ' + esc(unit.name) + '</h4><div class="strip">' + sib.map(miniHtml).join('') + '</div></div>';
    }
    var col = '';
    if (i.collection) {
      var ci = items().filter(function (x) { return x.collection === i.collection && x.kind === 'item'; });
      if (ci.length > 1) col = '<div class="row"><h4>More from this collection: ' + esc(i.collection) + ' (' + ci.length + ')</h4><div class="strip">' +
        ci.map(function (x) { return miniHtml(x).replace('class="mini"', 'class="mini' + (x.id === i.id ? ' cur' : '') + '"'); }).join('') +
        '</div><button class="btn line" style="margin-top:6px" data-coll="' + esc(i.collection) + '">See the whole collection</button></div>';
    }
    document.getElementById('sheetBody').innerHTML =
      '<button class="x2 fsback" aria-label="Back" data-shx="1">← Back</button>' +
      '<div class="gal"><div class="main" id="mainPh">' + main + (cv.u ? '<button class="fsv-open" data-full="1" aria-label="See this photo full screen">⛶ Full screen</button>' : '') + (v.length > 1 ? '<button class="nav l" data-vstep="-1" aria-label="Previous photo">‹</button><button class="nav r" data-vstep="1" aria-label="Next photo">›</button>' : '') + '</div>' + thumbs +
      (quick ? '<div class="quick">' + quick + '</div>' : '') + fbPhotos(i) + '</div>' +
      '<div class="info"><h2>' + esc(i.name) + '</h2><div><span class="price' + (i.price ? '' : ' offer') + '">' + priceTxt(i) + '</span> ' + pill(i.status) + (i.isNew ? ' <span class="pill p-New">New this week</span>' : '') + '</div>' +
      '<div class="where">Item #' + esc(i.id) + ' · ' + esc(i.roomName) + (i.spot ? ' · ' + esc(i.spot) : '') + (i.collection ? ' · ' + esc(i.collection) : '') + '</div>' +
      (i.size ? '<div class="size">📏 Size: ' + esc(i.size) + '</div>' : '') +
      (i.favs >= 1 ? '<div style="color:var(--red);font-weight:700">♥ ' + i.favs + (i.favs === 1 ? ' person loves' : ' people love') + ' this</div>' : '') +
      (i.quote ? '<p class="quote">“' + esc(i.quote) + '”</p>' : '') +
      (i.details ? '<p style="margin:0;white-space:pre-wrap">' + esc(i.details) + '</p>' : '') +
      (i.story ? '<div class="story">' + esc(i.story) + '</div>' : '') +
      stateText(i) +
      lotLine(i) +
      '<div class="acts">' + (sold ? '<div class="ok">This one has found a new home.</div>' : i.lotOnly ? '' :
        (i.price && !pend ? '<button class="btn navy" data-grab="' + i.id + '">Grab It at ' + dollars(i.price) + '</button>' : '') +
        '<button class="btn gold" data-offer="' + i.id + '">' + (pend ? 'Make a backup offer' : 'Make an offer') + '</button>' +
        '<button class="btn ' + (inB ? 'green' : 'line') + '" data-bundle="' + i.id + '">' + (inB ? Bundles.inLabel() : Bundles.addLabel(1)) + '</button>') +
      '<button class="btn line" style="color:var(--red);border-color:var(--red)" data-fav="' + i.id + '">' + (myFavs[i.id] ? '♥ In my favorites' : '♡ Add to favorites') + '</button>' +
      (i.host ? '<button class="btn line" data-at="' + i.id + '">' + (unit ? 'See it on the shelves' : 'See it in the room') + '</button>' : '') + '</div>' +
      nearby + col + '</div>';
  }

  // Add a lot (Part 4): pieces that belong to a lot. Lot-only pieces can't be bought one at a time.
  function lotLine(i) {
    var L = i.lot ? itemById(i.lot) : null; if (!L) return '';
    if (i.lotOnly) return '<div class="story">This piece is sold only with the whole lot: <b>' + esc(L.name) + '</b>' + (L.price ? ' (' + dollars(L.price) + ')' : '') + '.<br><button class="btn gold" style="margin-top:8px" data-box="' + L.id + '">See the whole lot</button></div>';
    return L.status === 'Sold' ? '' : '<div class="story">Want them all? This piece is also part of the lot <b>' + esc(L.name) + '</b>' + (L.price ? ' (' + dollars(L.price) + ' for everything)' : '') + '. <button class="btn line" style="margin-top:8px" data-box="' + L.id + '">See the whole lot</button></div>';
  }
  /* ---------- whole collection (rule 80) ---------- */
  function openCollection(name) {
    if (window.Visits) Visits.sheet('collection');
    var ci = items().filter(function (x) { return x.collection === name && x.kind === 'item'; });
    var open = ci.filter(function (x) { return x.status !== 'Sold'; });
    document.getElementById('sheetBody').innerHTML = '<button class="x2 fsback" aria-label="Back" data-shx="1">← Back</button><div class="info" style="grid-column:1/-1"><h2>' + esc(name) + '</h2>' +
      '<div class="where">' + ci.length + ' pieces · ' + open.length + ' still available · buy one at a time or the whole collection</div>' +
      '<div class="dlist on" style="padding:0">' + ci.map(miniHtml).join('') + '</div>' +
      (open.length > 1 ? '<button class="btn gold" data-colloffer="' + esc(name) + '">Make one offer for the whole collection (' + open.length + ' pieces)</button>' : '') + '</div>';
    var s = document.getElementById('sheet'); if (!s.open) s.showModal();
  }

  /* ---------- treasure chest (rules 82-88) ---------- */
  function openChest() {
    if (window.Visits) Visits.sheet('chest');
    var bx = boxes();
    document.getElementById('sheetBody').innerHTML = '<button class="x2 fsback" aria-label="Back" data-shx="1">← Back</button><div class="info" style="grid-column:1/-1">' +
      '<div style="display:flex;gap:14px;align-items:center">' + CHEST_SVG + '<div><h2>The treasure chest</h2><div class="where">Collections sold only as a whole. Pick one to open it.</div></div></div>' +
      '<div class="boxes">' + bx.map(function (b) {
        return '<button class="boxrow" data-box="' + b.id + '">' + thumb(b) + '<span style="flex:1"><b>' + esc(b.name) + '</b>' +
          (b.boxCount ? b.boxCount.toLocaleString() + ' pieces · ' : '') + priceTxt(b) + ' ' + pill(b.status) + '</span><span style="font-size:22px">›</span></button>';
      }).join('') + '</div></div>';
    var s = document.getElementById('sheet'); if (!s.open) s.showModal();
  }
  function openBox(id, skipAnim) {
    if (window.Visits) Visits.sheet('box');
    var b = itemById(id); if (!b) return;
    addRecent(id);
    var go = function () { drawBox(b); var s = document.getElementById('sheet'); if (!s.open) s.showModal(); };
    var key = 'ms_opened_' + id;
    if (skipAnim || REDUCED || sessionStorage.getItem(key)) { go(); return; }
    sessionStorage.setItem(key, '1');
    var s = document.getElementById('sheet'); if (s.open) s.close();
    var a = document.getElementById('openAnim');
    var pics = b.photos.slice(0, 5), k = 0;
    a.querySelector('.sparks').innerHTML = (pics.length ? pics : ['', '', '', '', '']).map(function (p) {
      var ang = -150 + (k++) * 30, dx = Math.round(Math.cos(ang * Math.PI / 180) * 150), dy = Math.round(Math.sin(ang * Math.PI / 180) * 120) - 40;
      return '<i class="spark" style="--dx:' + dx + 'px;--dy:' + dy + 'px;--r:' + (k * 9 - 20) + 'deg;' + (p ? 'background-image:url(' + p + ')' : 'background:#FFE7A0') + '"></i>';
    }).join('');
    a.querySelector('.lbl2').textContent = b.name;
    a.classList.add('on'); a.classList.remove('go');
    var done = false, finish = function () { if (done) return; done = true; a.classList.remove('on', 'go'); go(); };
    a.onclick = finish;
    requestAnimationFrame(function () { requestAnimationFrame(function () { a.classList.add('go'); }); });
    setTimeout(finish, 1600);
  }
  function lotPieces(b) { return items().filter(function (x) { return x.lot === b.id && x.kind === 'item'; }).sort(function (a, c) { return String(a.id).localeCompare(String(c.id), undefined, { numeric: true }); }); }
  // Price and the usual buttons for one piece, shown under its photo in the full-screen viewer.
  function pieceInfo(i) {
    return function () {
      var it = itemById(i.id) || i, sold = it.status === 'Sold', pend = it.status === 'Pending', inB = bundle.indexOf(it.id) >= 0, h = '';
      h += '<span class="fi-name">#' + esc(it.id) + ' ' + esc(it.name) + '</span><span class="fi-price">' + priceTxt(it) + '</span>' + pill(it.status);
      if (it.size) h += '<span class="fi-note">📏 ' + esc(it.size) + '</span>';
      if (sold) h += '<span class="fi-note">Found a new home</span>';
      else if (it.lotOnly) h += '<span class="fi-note">Sold only with the whole lot</span>';
      else {
        if (it.price && !pend) h += '<button class="btn navy" data-grab="' + it.id + '">Grab It at ' + dollars(it.price) + '</button>';
        h += '<button class="btn gold" data-offer="' + it.id + '">' + (pend ? 'Make a backup offer' : 'Make an offer') + '</button>';
        h += '<button class="btn line" data-stay="1" data-bundle="' + it.id + '">' + (inB ? Bundles.inLabel() + ' (tap to remove)' : Bundles.addLabel(1)) + '</button>';
      }
      h += '<button class="btn line" data-stay="1" data-fav="' + it.id + '">' + (myFavs[it.id] ? '♥ In my favorites' : '♡ Add to favorites') + '</button>';
      h += '<button class="btn line" data-item="' + it.id + '">See all details</button>';
      return h;
    };
  }
  function openPieces(boxId, startId) {
    var b = itemById(boxId); if (!b) return;
    var pcs = lotPieces(b).filter(function (i) { return i.photos[0]; });
    // Dec 18: every picture of every piece (not just each piece's main one), in order; opens on the tapped piece.
    // Dec 19: the lot's own pictures come first, so tapping any lot picture steps through every related picture.
    var list = b.photos.map(function (u, n) { return { u: u, l: b.labels[n] || 'Photo ' + (n + 1) }; }), k = typeof startId === 'number' ? startId : 0;
    pcs.forEach(function (i) {
      if (i.id === startId) k = list.length;
      var vw = views(i); vw.forEach(function (x) { list.push({ u: x.u, l: i.name + (vw.length > 1 ? ' · ' + x.l : ''), info: pieceInfo(i) }); });
    });
    Viewer.open(list, k, b.name);
  }
  function drawBox(b) {
    var sold = b.status === 'Sold', pend = b.status === 'Pending', v = views(b);
    cur = b; vi = 0;
    // Dec 18: when the lot's pieces are listed, the strip shows every piece with its price; tapping one opens them all
    // full screen with Previous/Next, the price, and Grab It / offer / bundle / details for each.
    var pcs = lotPieces(b);
    // Dec 19: the box's own pictures (cover collage, value) stay on top; listed pieces (like the stand's highlights) show under them.
    var boxPics = b.photos.length ? '<div class="strip boxpics">' + b.photos.map(function (p, k) { return '<button class="mini" data-lotpic="' + k + '" data-lotof="' + b.id + '"><img src="' + esc(phSz(p, 400)) + '" alt="' + esc(b.labels[k] || b.name) + '"></button>'; }).join('') + '</div>' : '';
    var gal = boxPics + (pcs.length ? (b.photos.length ? '<h4 style="margin:10px 0 4px">Highlights from this collection</h4>' : '') + '<div class="strip">' + pcs.map(function (i) { return '<button class="mini" style="flex-basis:150px" data-piece="' + i.id + '" data-lotof="' + b.id + '">' + thumb(i) + '<span class="t">' + esc(i.name) + '<small>' + (i.photos.length > 1 ? '📷 ' + i.photos.length + ' pictures · ' : '') + priceTxt(i) + ' ' + pill(i.status) + '</small></span></button>'; }).join('') + '</div>' +
      '' : '') + (function () { var n = b.photos.length + pcs.reduce(function (t, i) { return t + i.photos.length; }, 0); return pcs.length && n > 1 ? '<button class="btn navy" style="margin:6px 0" data-lotpic="0" data-lotof="' + b.id + '">📷 See all ' + n + ' pictures</button>' : ''; })();
    document.getElementById('sheetBody').innerHTML = '<button class="x2 fsback" aria-label="Back" data-shx="1">← Back</button><div class="info" style="grid-column:1/-1">' +
      '<h2>🧰 ' + esc(b.name) + '</h2><div><span class="price' + (b.price ? '' : ' offer') + '">' + priceTxt(b) + '</span> ' + pill(b.status) + '</div>' +
      '<div class="where">' + (b.noChest ? 'Lot #' : 'Treasure box #') + esc(b.id) + ' · ' + esc(b.roomName) + (pcs.some(function (i) { return !i.lotOnly; }) ? ' · buy the whole lot or one piece at a time' : ' · sold only as a whole') + (b.boxCount ? ' · ' + b.boxCount.toLocaleString() + ' pieces' : '') + '</div>' +
      (b.boxNote ? '<div class="story" style="font-style:normal">' + esc(b.boxNote) + '</div>' : '') +
      (b.quote ? '<p class="quote">“' + esc(b.quote) + '”</p>' : '') +
      // Dec 20: the catalog link sits right under the description, not below the long highlights strip, so it's seen at once.
      (b.boxLink ? '<a class="cat-link" href="' + esc(b.boxLink) + '" target="_blank" rel="noopener"><span class="cl-ic">📚</span><span class="cl-tx"><b>Browse the whole collection online</b><small>Every ' + (b.boxCount ? b.boxCount.toLocaleString() + ' ' : '') + 'piece with its cover picture' + (/clz\.com/i.test(b.boxLink) ? ', on CLZ Cloud' : '') + '. Opens in a new tab.</small></span><span class="cl-go">Open ↗</span></a>' : '') + gal +
      (LIST_PDF[b.boxList] ? '<div class="pdfdl"><a class="btn line" style="display:block;text-align:center;text-decoration:none" href="' + esc(LIST_PDF[b.boxList][0]) + '" download="' + esc(LIST_PDF[b.boxList][2]) + '" data-pdfdl="1">⬇ Download the full list (PDF)</a><small>Big file: ' + esc(LIST_PDF[b.boxList][1]) + ', every piece with its picture. It downloads in the background while you keep browsing.</small></div>' : '') +
      (b.boxList ? '<div class="listbox"><div class="lh"><input id="boxQ" placeholder="Search this lot (title, series, publisher…)" aria-label="Search this lot"><span id="boxN" style="font-weight:600;font-size:14px"></span></div><div class="ltable" id="boxT">Loading the list…</div><div class="more" id="boxMore"></div></div>' : '') +
      stateText(b) +
      '<div class="acts">' + (sold ? '<div class="ok">This treasure box has found a new home.</div>' :
        (b.price && !pend ? '<button class="btn navy" data-grab="' + b.id + '">Grab the whole lot at ' + dollars(b.price) + '</button>' : '') +
        '<button class="btn gold" data-offer="' + b.id + '">' + (pend ? 'Make a backup offer' : 'Make an offer for the whole lot') + '</button>') +
      '<button class="btn line" style="color:var(--red);border-color:var(--red)" data-fav="' + b.id + '">' + (myFavs[b.id] ? '♥ In my favorites' : '♡ Add to favorites') + '</button>' +
      (b.noChest ? '' : '<button class="btn line" data-chest="1">← Back to the treasure chest</button>') +
      // Dec 19: admins can take a lot out of the treasure chest (or put it back) right here.
      (window.AdminBar && AdminBar.signedIn() ? '<button class="btn line adminonly" data-chesttog="' + b.id + '" title="Admin only: ' + (b.noChest ? 'show this lot in the treasure chest' : 'take this lot out of the treasure chest; it stays for sale in its room') + '">🔑 ' + (b.noChest ? '🧰 Put in the treasure chest' : '🧰 Take out of the treasure chest') + '</button>' : '') + '</div></div>';
    if (b.boxList) loadList(b).then(function (L) { boxTable(L, ''); var q = document.getElementById('boxQ'); if (q) { q.oninput = function () { boxTable(L, q.value); }; if (pendingQ) { q.value = pendingQ; pendingQ = ''; boxTable(L, q.value); } } });
  }
  var shown = 100, pendingQ = '';
  // Dec 18: printable lists that go with a box's list (CLZ "Print to PDF" export): [address, size, file name].
  var LIST_PDF = { 'data/comics.csv': ['data/comics.pdf', '65 MB', 'Comic book collection - full list.pdf'] };
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-pdfdl]'); if (!a) return;
    a.textContent = '⬇ Downloading… check your downloads'; a.classList.add('on');
    setTimeout(function () { a.textContent = '⬇ Download the full list (PDF) again'; a.classList.remove('on'); }, 8000);
  });
  function boxTable(L, q) {
    var t = document.getElementById('boxT'); if (!t) return;
    var words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    var rows = words.length ? L.rows.filter(function (r) { var s = r.join(' ').toLowerCase(); return words.every(function (w) { return s.indexOf(w) >= 0; }); }) : L.rows;
    if (!t.dataset.q || t.dataset.q !== q) shown = 100; t.dataset.q = q;
    var keep = L.head.map(function (h, k) { return /^(series|issue|title|variant|publisher|year|notes)$/i.test(h) ? k : -1; }).filter(function (k) { return k >= 0; });
    // Dec 18: small covers (lazy-loaded as people scroll); tap one to see it big, with Previous/Next through the list.
    t.innerHTML = '<table><thead><tr>' + (L.hasCov ? '<th class="cvc">Cover</th>' : '') + keep.map(function (k) { return '<th>' + esc(L.head[k]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.slice(0, shown).map(function (r, n) { return '<tr' + (words.length ? ' class="hit"' : '') + '>' +
        (L.hasCov ? '<td class="cvc">' + (r.cov ? '<button class="cv" data-cv="' + n + '" title="See this cover bigger"><img src="' + esc(covUrl(r.cov)) + '" loading="lazy" decoding="async" width="42" height="64" alt="Cover of ' + esc(covLabel(L, r)) + '"></button>' : '<span class="cv0">No cover</span>') + '</td>' : '') +
        keep.map(function (k) { return '<td>' + esc(r[k] || '') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    t.onclick = function (e) {
      var c = e.target.closest('[data-cv]'); if (!c) return;
      var r0 = rows[+c.dataset.cv], withC = rows.slice(0, shown).filter(function (r) { return r.cov; });
      Viewer.open(withC.map(function (r) { return { u: covUrl(r.cov, true), t: covUrl(r.cov), l: covLabel(L, r) }; }), withC.indexOf(r0), cur && cur.name || 'Cover');
    };
    document.getElementById('boxN').textContent = (words.length ? rows.length.toLocaleString() + ' match' + (rows.length === 1 ? '' : 'es') : rows.length.toLocaleString() + ' pieces');
    var m = document.getElementById('boxMore');
    m.innerHTML = rows.length > shown ? '<button class="btn line" id="moreBtn">Show more (' + (rows.length - shown).toLocaleString() + ' left)</button>' : '';
    var mb = document.getElementById('moreBtn'); if (mb) mb.onclick = function () { shown += 200; boxTable(L, q); };
  }
  function parseCsv(txt) {
    var rows = [], row = [], f = '', q = false;
    for (var k = 0; k < txt.length; k++) {
      var c = txt[k];
      if (q) { if (c === '"') { if (txt[k + 1] === '"') { f += '"'; k++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && txt[k + 1] === '\n') k++; row.push(f); f = ''; if (row.length > 1 || row[0]) rows.push(row); row = []; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return { head: rows[0] || [], rows: rows.slice(1) };
  }
  // Dec 18: a list may carry a Cover column (e.g. comics/c0001 = img/comics/t/c0001.jpg small, img/comics/b/c0001.jpg big).
  // It's pulled out of each row (r.cov) so search and the table columns never see it.
  function splitCov(L) {
    var ci = L.head.map(function (h) { return String(h).trim().toLowerCase(); }).indexOf('cover');
    if (ci < 0) return L;
    L.head.splice(ci, 1); L.hasCov = true;
    L.rows.forEach(function (r) { r.cov = r[ci] || ''; r.splice(ci, 1); });
    return L;
  }
  function covUrl(c, big) { var k = c.lastIndexOf('/'); return 'img/' + c.slice(0, k) + (big ? '/b/' : '/t/') + c.slice(k + 1) + '.jpg'; }
  function covLabel(L, r) {
    var at = function (n) { var k = L.head.map(function (h) { return String(h).toLowerCase(); }).indexOf(n); return k >= 0 ? (r[k] || '') : ''; };
    return [at('series'), at('issue') ? '#' + at('issue') : '', at('variant')].filter(Boolean).join(' ') || at('title') || 'Cover';
  }
  function loadList(b) {
    if (lists[b.id]) return lists[b.id];
    var get = b.boxList.indexOf('drive:') === 0 ? Api.call('boxList', { itemId: b.id }).then(function (r) { return r.text; })
      : fetch(b.boxList).then(function (r) { if (!r.ok) throw new Error(); return r.text(); });
    lists[b.id] = get.then(parseCsv).then(splitCov)
      .catch(function () { delete lists[b.id]; return { head: ['List'], rows: [['The list could not load. Please try again.']] }; });
    return lists[b.id];
  }

  /* ---------- one card per collection or lot (Dec 18, site standard) ----------
     Wherever items are listed, a lot's pieces show as the lot's one card and a collection's pieces (2 or more in the list)
     as one collection card with just its main picture; tapping opens every piece. opt.min: pieces of one lot needed
     before they fold into the lot (search uses 2, so a single matching piece still shows by itself). */
  function group(list, opt) {
    opt = opt || {}; var minLot = opt.min || 1;
    var out = [], seen = {}, byId = {}; items().forEach(function (x) { byId[x.id] = x; });
    var lots = {}, colls = {};
    list.forEach(function (i) { if (i.kind !== 'item') return; if (i.lot && byId[i.lot]) lots[i.lot] = (lots[i.lot] || 0) + 1; else if (i.collection) (colls[i.collection] = colls[i.collection] || []).push(i); });
    list.forEach(function (i) {
      if (i.kind === 'item' && i.lot && byId[i.lot] && lots[i.lot] >= minLot) { if (!seen[i.lot]) { seen[i.lot] = 1; out.push({ i: byId[i.lot], n: lots[i.lot] }); } return; }
      if (i.kind === 'box') { if (!seen[i.id]) { seen[i.id] = 1; out.push({ i: i }); } return; }
      var c = i.kind === 'item' && !(i.lot && byId[i.lot]) && i.collection && colls[i.collection];
      if (c && c.length > 1) { if (!seen['C' + i.collection]) { seen['C' + i.collection] = 1; out.push({ coll: i.collection, pcs: c }); } return; }
      out.push({ i: i });
    });
    return out;
  }
  function mainOf(pcs) {
    var byNum = pcs.slice().sort(function (a, b) { return String(a.id).localeCompare(String(b.id), undefined, { numeric: true }); });
    return byNum.filter(function (x) { return x.photos[0]; })[0] || byNum[0];
  }

  /* ---------- search (rule 64, 86) ---------- */
  function search(q) {
    if (window.Visits) { Visits.sheet('search'); Visits.search(q); }
    q = String(q || '').trim(); if (!q) return;
    var words = q.toLowerCase().split(/\s+/);
    // Dec 24: hidden search words (search.js); Debbie's Vinted ads are searched too and open on Vinted.
    var S = Finder.split(items().filter(function (i) { return i.kind !== 'fixture'; }), q, Finder.item(Finder.index(items())));
    var vt = Finder.split((V && V.fb || []).filter(function (a) { return a.src === 'vinted'; }), q, Finder.ad);
    var hits = S.exact, got = {}; hits.forEach(function (i) { got[i.id] = 1; if (i.lot) got[i.lot] = 1; else if (i.collection) got['C' + i.collection] = 1; });
    var rel = S.related.filter(function (i) { return !(i.lot ? got[i.lot] : i.collection && got['C' + i.collection]); });
    var body = document.getElementById('sheetBody');
    var rows = function (L) { return group(L, { min: 2 }).map(function (g) {
            if (g.coll) { var m = mainOf(g.pcs); return '<button class="res" data-coll="' + esc(g.coll) + '">' + thumb(m) + '<span style="flex:1"><b>' + esc(g.coll) + '</b><small>Collection · ' + g.pcs.length + ' matching pieces · ' + esc(m.roomName) + '</small></span><span>›</span></button>'; }
            var i = g.i;
            if (g.n) return '<button class="res" data-box="' + i.id + '">' + thumb(i) + '<span style="flex:1"><b>' + esc(i.name) + '</b><small>' + g.n + ' matching pieces in this lot · ' + esc(i.roomName) + ' · ' + priceTxt(i) + ' ' + pill(i.status) + '</small></span><span>›</span></button>';
            return '<button class="res" data-at="' + i.id + '">' + thumb(i) + '<span style="flex:1"><b>' + esc(i.name) + '</b><small>' + esc(i.roomName) + (i.collection ? ' · ' + esc(i.collection) : '') + ' · ' + priceTxt(i) + ' ' + pill(i.status) + '</small></span><span>›</span></button>'; }).join(''); };
    var vrow = function (a) { return '<a class="res" style="text-decoration:none" href="' + esc(a.url) + '" target="_blank" rel="noopener" title="Opens this item on Vinted, where you buy it">' + (a.photo ? '<img src="' + esc(phSz(a.photo, 400)) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<span class="ph2">📷</span>') + '<span style="flex:1"><b>' + esc(a.title) + '</b><small>View on Vinted ↗</small></span><span>›</span></a>'; };
    var draw = function (boxHits) {
      body.innerHTML = '<button class="x2 fsback" aria-label="Back" data-shx="1">← Back</button><div class="info" style="grid-column:1/-1"><h2>Search: ' + esc(q) + '</h2>' +
        (hits.length || boxHits.length || rel.length || vt.exact.length || vt.related.length ? '<div class="results">' +
          rows(hits) + vt.exact.map(vrow).join('') +
          boxHits.map(function (h) { return '<button class="res" data-boxq="' + h.b.id + '" data-q="' + esc(q) + '"><span class="ph2">🧰</span><span style="flex:1"><b>' + h.n.toLocaleString() + ' match' + (h.n === 1 ? '' : 'es') + ' inside the ' + esc(h.b.name) + ' treasure box</b><small>' + esc(h.ex) + '</small></span><span>›</span></button>'; }).join('') +
          (rel.length || vt.related.length ? '<h3 style="margin:10px 0 2px">Related items</h3>' + rows(rel) + vt.related.map(vrow).join('') : '') +
          '</div>' : '<p>Nothing matched yet. Most of what we\'re selling isn\'t listed, so we may still have it.</p><button class="btn navy" data-rqopen="' + esc(q) + '" title="Tell us what you\'re looking for and we\'ll check">🔍 Tell us what you\'re looking for</button>') + '</div>';
      var s = document.getElementById('sheet'); if (!s.open) s.showModal();
    };
    draw([]);
    var bx = boxes().filter(function (b) { return b.boxList; });
    Promise.all(bx.map(function (b) { return loadList(b).then(function (L) {
      var m = L.rows.filter(function (r) { var s = r.join(' ').toLowerCase(); return words.every(function (w) { return s.indexOf(w) >= 0; }); });
      return m.length ? { b: b, n: m.length, ex: m.slice(0, 3).map(function (r) { return r.slice(0, 2).join(' #'); }).join(', ') + (m.length > 3 ? '…' : '') } : null;
    }); })).then(function (r) { r = r.filter(Boolean); if (r.length && document.getElementById('sheet').open) draw(r); });
  }

  /* ---------- clicks ---------- */
  document.addEventListener('click', function (e) {
    var lb = e.target.closest('[data-lbl]'); // Dec 20: a shop's sign (its own room piece) opens the shop
    if (lb) { var li = itemById(lb.dataset.lbl), lg = li && Sale.portalOf(li); if (lg) { closePop(); goRoom(lg); return; } }
    var p = e.target.closest('[data-sf],[data-chest]');
    if (p && !p.matches('button')) {
      if (p.dataset.chest) { closePop(); openChest(); return; }
      var pi = itemById(p.dataset.sf), go = pi && Sale.portalOf(pi);
      if (go && !e.target.closest('[data-sf] [data-sf]')) { closePop(); goRoom(go); return; } // Dec 20: a shop sign opens the shop
      if (pi && pi.shelf && !e.target.closest('[data-sf] [data-sf]')) { closePop(); Floor.openUnit(pi.id); }
      else if (pi && pi.kind === 'box') { closePop(); openBox(pi.id, true); } // Dec 20: a whole set in a room opens straight to the set (no chest animation)
      else { closePop(); openItem(p.dataset.sf); }
      return;
    }
    var t = e.target.closest('button,a');
    if (!t) { if (popEl && !e.target.closest('.sf-pop')) closePop(); return; }
    var d = t.dataset;
    if (d.spot) { e.stopPropagation(); openItem(d.spot); }
    else if (d.sfzx) Floor.closeUnit();
    else if (d.popx) closePop();
    else if (d.item) { e.stopPropagation(); openItem(d.item); }
    else if (d.at) openAt(d.at);
    else if (d.chest) { closePop(); openChest(); }
    else if (d.box) openBox(d.box);
    else if (d.boxq) { pendingQ = d.q; openBox(d.boxq, true); }
    else if (d.coll) openCollection(d.coll);
    else if (d.colloffer) { var ids = items().filter(function (x) { return x.collection === d.colloffer && x.kind === 'item' && x.status !== 'Sold'; }).map(function (x) { return x.id; }); document.getElementById('sheet').close(); offerDlg(ids, 'bundle'); }
    else if (d.vi !== undefined) { vi = +d.vi; drawItem(); }
    else if (d.vstep) { var n = views(cur).length; vi = (vi + n + Number(d.vstep)) % n; drawItem(); }
    else if (d.shx) document.getElementById('sheet').close();
    else if (d.piece) openPieces(d.lotof, d.piece);
    else if (d.lotpic !== undefined) openPieces(d.lotof, +d.lotpic);
    else if (d.chesttog) {
      var cb = itemById(d.chesttog); if (!cb) return; t.disabled = true; t.textContent = 'Saving…';
      Api.call('updateItem', { id: cb.id, noChest: !cb.noChest }, AdminBar.pw())
        .then(function () { return load(); })
        .then(function () { var nb = itemById(cb.id); if (nb && dlgOpen()) drawBox(nb); })
        .catch(function (er) { t.disabled = false; t.textContent = 'Could not save. Tap to try again.'; });
    }
    else if (d.zoom) {
      // Dec 18: open the whole row of photos so Previous/Next steps through them without closing.
      var row = t.parentNode, sibs = row ? [].slice.call(row.querySelectorAll('[data-zoom]')) : [t];
      var ph = sibs.map(function (s, j) { var im = s.querySelector('img'); return { u: s.dataset.zoom, l: (im && im.alt) || 'Photo ' + (j + 1) }; });
      var bt = document.querySelector('#sheetBody h2'), nm = bt ? bt.textContent : '';
      Viewer.open(ph, Math.max(0, sibs.indexOf(t)), nm || (t.querySelector('img') ? t.querySelector('img').alt : ''));
    }
    else if (popEl && !t.closest('.sf-pop')) closePop();
  }, true);
  document.addEventListener('click', function (e) {
    if (e.target.closest('#mainPh img') || e.target.closest('[data-full]')) { if (cur) Viewer.open(views(cur), vi, cur.name); return; }
    var pi = e.target.closest('.sf-pop > img'); if (pi) { var b = pi.parentNode.querySelector('[data-item]'), it = b && itemById(b.dataset.item); if (it) { closePop(); Viewer.open(views(it), 0, it.name); } }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closePop(); Floor.closeUnit(); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-sf],[data-chest],[data-lbl]') && !e.target.matches('button')) { e.preventDefault(); e.target.click(); }
  });
  FS.track(document.getElementById('sheet'));
  // Hang-tag preview (rule 70) on computers: hover a piece on the floor for a moment; a click opens it full screen.
  var hoverT = null, leaveT = null;
  if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.addEventListener('mouseover', function (e) {
      if (e.target.closest('.sf-pop')) { clearTimeout(leaveT); return; }
      var p = e.target.closest('.sf-pan [data-sf]'), it = p && itemById(p.dataset.sf);
      clearTimeout(hoverT);
      if (!it || it.shelf || it.kind === 'fixture' || Sale.portalOf(it)) { if (popEl) { clearTimeout(leaveT); leaveT = setTimeout(closePop, 350); } return; }
      clearTimeout(leaveT);
      if (popEl && popEl.dataset.for === it.id) return;
      hoverT = setTimeout(function () { showPop(it.id, p); if (popEl) popEl.dataset.for = it.id; }, 300);
    });
  }
  // Buttons inside the item page that change data close it first, so the existing dialogs can open.
  document.addEventListener('click', function (e) {
    var t = e.target.closest('#sheet [data-grab],#sheet [data-offer]'); if (t) document.getElementById('sheet').close();
  }, true);
  document.addEventListener('click', function (e) {
    var t = e.target.closest('#sheet [data-bundle],#sheet [data-fav]'); if (t && cur) setTimeout(function () { var i = itemById(cur.id); if (i) { cur = i; if (i.kind === 'box') drawBox(i); else drawItem(); } }, 50);
  });

  return { group: group, mainOf: mainOf, chestFloor: chestFloor, takeFocus: takeFocus, decorate: decorate, openItem: openItem, openAt: openAt, search: search, openChest: openChest, parseCsv: parseCsv };
})();
