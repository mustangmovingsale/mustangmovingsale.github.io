/* Phone version (Dec 19, 2026). On narrow screens the dollhouse map and the sales-floor rooms are skipped:
   after the front of the house, visitors get room chips, live search, filters, sort, a "new since your last visit" row,
   item cards with countdowns, a bundle bubble, a slim whole-house-offer strip and a swipe-to-browse mode.
   The item page gets swipeable photos, buttons pinned to the bottom and a Share button.
   Everything else (offers, bundle, favorites, chest, lots) uses the same code as the computer version. */
var Phone = (function () {
  var MQ = matchMedia('(max-width:760px)');
  var pRoom = '', pFilt = 'all', pSort = 'new', pMax = 0, pQ = '', bulkOpen = false, el = {};
  function on() { return MQ.matches; }

  /* ---------- "new since your last visit" ---------- */
  var prevVisit = (function () {
    var p = null; try { p = sessionStorage.getItem('ms_prevVisit'); } catch (e) {}
    if (p === null) { try { p = localStorage.getItem('ms_lastVisit') || '0'; sessionStorage.setItem('ms_prevVisit', p); localStorage.setItem('ms_lastVisit', String(Date.now())); } catch (e) { p = '0'; } }
    return +p || 0;
  })();

  /* ---------- helpers ---------- */
  function left(ms) { var m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60); return h ? h + 'h' + (h < 10 && m % 60 ? ' ' + (m % 60) + 'm' : '') : m + 'm'; }
  function shortWhen(t) {
    var d = new Date(+t), now = new Date(), time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: d.getMinutes() ? '2-digit' : undefined });
    return d.toDateString() === now.toDateString() ? time : d.toLocaleDateString('en-US', { weekday: 'short' }) + ' ' + time;
  }
  function timer(i) {
    if (i.status === 'Offers open' && !i.windowClosed && i.windowEnds) return '<span class="pc-tm">⏳ Offers close in ' + left(+i.windowEnds - Date.now()) + '</span>';
    if (i.status === 'Pending' && i.pendingUntil) return '<span class="pc-tm pend">Pending until ' + esc(shortWhen(i.pendingUntil)) + '</span>';
    return '';
  }
  function collTimer(pcs) {
    var w = pcs.filter(function (x) { return x.status === 'Offers open' && !x.windowClosed && x.windowEnds; }).map(function (x) { return +x.windowEnds; });
    return w.length ? '<span class="pc-tm">⏳ Offers on ' + w.length + (w.length === 1 ? ' piece' : ' pieces') + ' close in ' + left(Math.min.apply(null, w) - Date.now()) + '</span>' : '';
  }
  function biggest(s) { var n = String(s || '').match(/\d+(\.\d+)?/g); return n ? Math.max.apply(null, n.map(Number)) : 0; }
  function stLabel(s) { return s === 'Offers open' ? 'Offers in' : s; }
  function matches(i, words) {
    var s = [i.name, i.collection, i.story, i.details, i.quote, i.roomName, (i.labels || []).join(' ')].join(' ').toLowerCase();
    return words.every(function (w) { return s.indexOf(w) >= 0; });
  }
  function boxes() { return V ? V.items.filter(function (i) { return i.kind === 'box' && !i.noChest; }) : []; }

  /* ---------- the list ---------- */
  function filtered() {
    var words = pQ ? pQ.toLowerCase().split(/\s+/) : null;
    return V.items.filter(function (i) {
      if (i.kind === 'fixture' || i.status === 'Hidden') return false;
      if (words) return matches(i, words); // search covers the whole house
      if (pRoom && Sale.floorOf(i.room) !== pRoom) return false;
      if (pMax && !(biggest(i.size) && biggest(i.size) <= pMax)) return false;
      if (pFilt === 'avail') return i.status !== 'Sold' && i.status !== 'Pending';
      if (pFilt === 'price') return i.price && i.status !== 'Sold';
      if (pFilt === 'offer') return !i.price && i.status !== 'Sold';
      if (pFilt === 'new') return i.isNew;
      if (pFilt === 'fav') return myFavs[i.id];
      return true;
    });
  }
  function gInfo(g) {
    var pcs = g.coll ? g.pcs : [g.i];
    var open = pcs.filter(function (x) { return x.status !== 'Sold'; });
    var prices = open.map(function (x) { return +x.price || 0; }).filter(Boolean);
    return {
      sold: !open.length, price: prices.length ? Math.min.apply(null, prices) : 0,
      loved: pcs.reduce(function (a, x) { return a + (+x.favs || 0); }, 0),
      created: Math.max.apply(null, pcs.map(function (x) { return +x.created || 0; }))
    };
  }
  function sorted(groups) {
    var G = groups.map(function (g) { g.inf = gInfo(g); return g; });
    return G.sort(function (a, b) {
      var s = a.inf.sold - b.inf.sold; if (s) return s;
      if (pSort === 'lo' || pSort === 'hi') { var ap = a.inf.price || Infinity, bp = b.inf.price || Infinity; if (ap !== bp) return pSort === 'lo' ? ap - bp : (b.inf.price || -1) - (a.inf.price || -1); }
      if (pSort === 'loved' && b.inf.loved !== a.inf.loved) return b.inf.loved - a.inf.loved;
      return b.inf.created - a.inf.created;
    });
  }
  function card(g) {
    if (g.coll) {
      var m = Rooms.mainOf(g.pcs), open = g.pcs.filter(function (x) { return x.status !== 'Sold'; });
      return '<article class="pc"><button class="pc-ph" data-coll="' + esc(g.coll) + '" aria-label="See all ' + g.pcs.length + ' pieces of ' + esc(g.coll) + '">' +
        (cardPic(m) ? '<img src="' + esc(cardPic(m)) + '" alt="" loading="lazy">' : '<span class="pc-no">📷</span>') + (open.length ? '' : '<span class="pc-stamp">Sold</span>') + '</button>' +
        '<span class="pc-st c">📚 ' + g.pcs.length + ' pieces</span>' +
        '<button class="pc-b" data-coll="' + esc(g.coll) + '"><b>' + esc(g.coll) + '</b><span class="pc-pr">' + (g.inf.price ? 'From ' + dollars(g.inf.price) : open.length ? 'Make an offer' : 'Sold') + '</span>' +
        '<small>' + open.length + ' of ' + g.pcs.length + ' available</small>' + collTimer(g.pcs) + '</button></article>';
    }
    var i = g.i, sold = i.status === 'Sold', box = i.kind === 'box';
    return '<article class="pc"><button class="pc-ph" data-open="' + i.id + '" aria-label="See ' + esc(i.name) + '">' +
      (cardPic(i) ? '<img src="' + esc(cardPic(i)) + '" alt="" loading="lazy">' : '<span class="pc-no">' + (box ? '🧰' : '📷') + '</span>') + (sold ? '<span class="pc-stamp">Sold</span>' : '') + '</button>' +
      '<span class="pc-st s-' + (i.status === 'Offers open' ? 'Offers' : i.status) + '">' + (box ? '🧰 ' : '') + esc(stLabel(i.status)) + '</span>' +
      (box ? '' : '<button class="pc-heart" data-fav="' + i.id + '" aria-label="' + (myFavs[i.id] ? 'Remove from' : 'Add to') + ' my favorites">' + (myFavs[i.id] ? '♥' : '♡') + (i.favs ? ' ' + i.favs : '') + '</button>') +
      '<button class="pc-b" data-open="' + i.id + '"><b>' + esc(i.name) + '</b><span class="pc-pr' + (i.price ? '' : ' o') + '">' + (i.lotOnly ? 'Whole lot only' : i.price ? dollars(i.price) + (i.qty > 1 ? ' each' : '') : 'Make an offer') + '</span>' +
      (i.qty > 1 && !sold ? '<small>' + (i.avail || 0) + ' of ' + i.qty + ' available</small>' : '') +
      (i.size ? '<small>📏 ' + esc(i.size) + '</small>' : '') + timer(i) + '</button></article>';
  }
  function mini(i) {
    return '<button class="pv-mini" data-open="' + i.id + '">' + (cardPic(i) ? '<img src="' + esc(phSz(cardPic(i), 400)) + '" alt="" loading="lazy">' : '<span class="pc-no">📷</span>') +
      '<b>' + esc(i.name) + '</b><span>' + (i.price ? dollars(i.price) : 'Make an offer') + '</span></button>';
  }

  /* ---------- drawing ---------- */
  function build() {
    var s = document.createElement('section'); s.id = 'phoneView'; s.className = 'pv'; s.hidden = true;
    s.innerHTML =
      '<div class="pv-top"><button class="pv-out" data-pvout="1" title="Back to the front of the house">‹ 🏡 Front</button><a class="pv-mine pv-guide" href="guide.html" title="How to shop our sale on your phone">📖 Guide</a>' +
      '<button class="pv-mine" data-pvqr="1" title="Show the sale\'s QR code and ways to share it">📱 QR &amp; share</button>' +
      '<form id="pvSearchF" role="search"><input id="pvSearch" type="search" placeholder="Search the house and more items" aria-label="Search everything for sale, in the house, on Facebook and on Vinted" enterkeyhint="search"></form></div>' +
      '<div id="pvRes"></div>' +
      '<nav class="pv-chips" id="pvRooms" aria-label="Treasure chest"></nav>' +
      '<div class="pv-bulk" id="pvBulk"></div>' +
      '<div id="pvNew"></div>' +
      '<nav class="pv-chips sm" id="pvFilt" aria-label="My things"></nav>' +
      '<div class="pv-foot"><b>Pickup</b><span id="pvPick"></span>' +
      '<div class="pv-qr"><img src="qr.svg" alt="QR code that opens mustangmovingsale.github.io" width="132" height="132"><span><b>Our sale\'s QR code</b>Show this to a friend. They point their phone camera at it to open the sale.</span></div>' +
      '<div class="pv-fb"><button class="btn navy" data-pvmsg="1">Message us</button><button class="btn line" data-pvshareall="1">📤 Share our sale</button></div></div>' +
      '<button class="pv-bubble" id="pvBubble" data-pvbundle="1" hidden aria-label="Open my bundle">🧺 <b>0</b></button>';
    document.querySelector('main').appendChild(s);
    ['Rooms', 'Bulk', 'New', 'Filt', 'Bubble', 'Pick', 'Search', 'Res'].forEach(function (k) { el[k] = document.getElementById('pv' + k); });
    el.Pick.textContent = SITE.PICKUP;
    el.Search.addEventListener('input', function () { pQ = this.value.trim(); results(); });
    el.Search.addEventListener('change', function () { if (window.Visits && this.value.trim().length >= 2) Visits.search(this.value); });
    document.getElementById('pvSearchF').onsubmit = function (e) { e.preventDefault(); el.Search.blur(); };
  }
  function draw() {
    if (!el.Rooms || !V) return;
    var show = on();
    document.getElementById('phoneView').hidden = !show;
    if (!show) return;
    // Dec 19: search, room buttons, filters, Sort and Size removed (they had no list to act on); the chest stays.
    var bx = boxes();
    el.Rooms.innerHTML = bx.length ? '<button data-pvchest="1" class="chest" title="Open the treasure chest of boxed lots">🧰 Treasure chest <small>' + bx.length + '</small></button>' : '';
    el.Rooms.hidden = !bx.length;
    el.Bulk.innerHTML = bulkOpen ?
      '<p><b>Want it all?</b> Make us one offer for everything we\'re selling, including items we haven\'t listed yet. Serious inquiries only.</p><div class="pv-fb"><button class="btn gold" data-pvbulkgo="1">Make a whole-house offer</button><button class="btn line" data-pvbulk="1">Close</button></div>' :
      '<button class="pv-bulkbar" data-pvbulk="1">💰 <b>Want it all?</b> Make us one offer <span>›</span></button>';
    // New since the last visit (whole house, only on the "Everything" view)
    var fresh = prevVisit && !pRoom && !pQ ? V.items.filter(function (i) { return i.kind !== 'fixture' && i.status !== 'Sold' && i.status !== 'Hidden' && +i.created > prevVisit; }).sort(function (a, b) { return b.created - a.created; }).slice(0, 12) : [];
    el.New.innerHTML = fresh.length ? '<div class="pv-new"><h3>✨ New since your last visit</h3><div class="pv-strip">' + fresh.map(mini).join('') + '</div></div>' : '';
    results();
    // Dec 19: the buyer's own things
    var nf = Object.keys(myFavs).filter(function (id) { return itemById(id); }).length, nb = Bundles.total();
    el.Filt.innerHTML = '<button data-pvfavs="1" title="See the items you saved with ♡">♥ My favorites <small>' + nf + '</small></button>' +
      '<button data-pvbundle="1" title="See your bundles and make an offer on any of them">🧺 My bundle' + (Bundles.list().length > 1 ? 's' : '') + ' <small>' + nb + '</small></button>' +
      '<button data-pvmine="1" title="Look up your offers and requests by phone or email">📋 My offers</button>' +
      '<button class="pv-rqb" data-rqopen="" title="Tell us what you\'re looking for. Most of what we\'re selling isn\'t listed yet."><span class="pv-rq">🔍 Looking for something<small>not posted yet?</small></span></button>';
    // Dec 19: the phone listings grid and Swipe to browse were removed (the House List View covers browsing)
    var bt = Bundles.total(); el.Bubble.hidden = !bt; el.Bubble.querySelector('b').textContent = bt; el.Bubble.setAttribute('aria-label', 'Open my bundles (' + bt + ' items)');
  }

  /* ---------- swipe to browse ---------- */
  var sw = null, swList = [], swK = 0;
  function seen() { try { return JSON.parse(localStorage.getItem('ms_swiped') || '{}'); } catch (e) { return {}; } }
  function markSeen(id) { var s = seen(); s[id] = 1; try { localStorage.setItem('ms_swiped', JSON.stringify(s)); } catch (e) {} }
  function swipePool() {
    return V.items.filter(function (i) { return i.kind === 'item' && !i.lotOnly && i.status !== 'Sold' && i.status !== 'Hidden' && (!pRoom || Sale.floorOf(i.room) === pRoom); });
  }
  function openSwipe() {
    if (!sw) {
      sw = document.createElement('div'); sw.className = 'pv-sw'; sw.setAttribute('role', 'dialog'); sw.setAttribute('aria-label', 'Swipe to browse');
      document.body.appendChild(sw);
      sw.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.swx) closeSwipe();
        else if (b.dataset.swgo) decide(b.dataset.swgo === 'love');
        else if (b.dataset.swinfo) Rooms.openItem(b.dataset.swinfo);
        else if (b.dataset.swreset) { var s = seen(); swipePool().forEach(function (i) { delete s[i.id]; }); localStorage.setItem('ms_swiped', JSON.stringify(s)); startSwipe(); }
        else if (b.dataset.swfav) { closeSwipe(); pFilt = 'fav'; draw(); }
      });
    }
    startSwipe(); sw.classList.add('on'); document.body.classList.add('pv-swon');
  }
  function closeSwipe() { if (sw) sw.classList.remove('on'); document.body.classList.remove('pv-swon'); draw(); }
  function startSwipe() { var s = seen(); swList = swipePool().filter(function (i) { return !s[i.id]; }); swK = 0; drawSwipe(); }
  function drawSwipe() {
    var i = swList[swK], where = pRoom ? floorName(pRoom) : 'The whole house';
    var head = '<div class="sw-hd"><b>👆 ' + esc(where) + '</b><span>' + (i ? (swK + 1) + ' of ' + swList.length : '') + '</span><button class="sw-x" data-swx="1">✕ Done</button></div>';
    if (!i) {
      sw.innerHTML = head + '<div class="sw-end"><div style="font-size:52px">🎉</div><h3>You\'ve seen everything here</h3><p>New items are added as we go. Check back soon.</p>' +
        '<button class="btn navy" data-swfav="1">See my favorites</button><button class="btn line" data-swreset="1">Start over</button></div>';
      return;
    }
    sw.innerHTML = head + '<div class="sw-card" id="swCard"><div class="sw-ph">' + (i.photos[0] ? '<img src="' + esc(i.photos[0]) + '" alt="" draggable="false">' : '<span class="pc-no">📷</span>') +
      '<span class="sw-stamp love">LOVE IT</span><span class="sw-stamp skip">SKIP</span></div>' +
      '<div class="sw-in"><h3>' + esc(i.name) + '</h3><div class="sw-pr">' + (i.price ? dollars(i.price) + (i.qty > 1 ? ' each' : '') : 'Make an offer') + ' <span class="pc-st s-' + (i.status === 'Offers open' ? 'Offers' : i.status) + '">' + esc(stLabel(i.status)) + '</span></div>' +
      '<small>' + esc(i.roomName) + (i.size ? ' · 📏 ' + esc(i.size) : '') + '</small>' + timer(i) + '</div></div>' +
      '<div class="sw-btns"><button class="sw-b skip" data-swgo="skip" aria-label="Skip">✕</button><button class="sw-b info" data-swinfo="' + i.id + '">Details</button><button class="sw-b love" data-swgo="love" aria-label="Love it, add to my favorites">♥</button></div>' +
      '<p class="sw-tip">Swipe right to add to your favorites, left to skip.</p>';
    drag(document.getElementById('swCard'));
  }
  function decide(love) {
    var i = swList[swK]; if (!i) return;
    var c = document.getElementById('swCard');
    markSeen(i.id);
    if (love && !myFavs[i.id]) toggleFav(i.id);
    if (c) { c.style.transition = 'transform .25s ease, opacity .25s'; c.style.transform = 'translateX(' + (love ? 130 : -130) + '%) rotate(' + (love ? 18 : -18) + 'deg)'; c.style.opacity = '0'; }
    setTimeout(function () { swK++; drawSwipe(); }, 230);
  }
  function drag(c) {
    if (!c) return;
    var x0 = null, dx = 0;
    c.addEventListener('pointerdown', function (e) { x0 = e.clientX; dx = 0; c.setPointerCapture(e.pointerId); c.style.transition = 'none'; });
    c.addEventListener('pointermove', function (e) {
      if (x0 === null) return; dx = e.clientX - x0;
      c.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 18 + 'deg)';
      c.classList.toggle('l', dx > 40); c.classList.toggle('s', dx < -40);
    });
    function up() {
      if (x0 === null) return; x0 = null;
      if (Math.abs(dx) > 90) decide(dx > 0);
      else { c.style.transition = 'transform .2s'; c.style.transform = ''; c.classList.remove('l', 's'); if (Math.abs(dx) < 6) Rooms.openItem(swList[swK].id); }
    }
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }

  /* ---------- item page touches (photos swipe, pinned buttons, Share) ---------- */
  function fixSheet() {
    if (!on()) return;
    var body = document.getElementById('sheetBody'), acts = body.querySelector('.info > .acts'), info = acts && acts.parentNode;
    if (acts && !acts.dataset.pv) {
      acts.dataset.pv = '1'; acts.classList.add('pv-acts');
      var fav = acts.querySelector('[data-fav]'), id = fav && fav.dataset.fav;
      if (id) acts.insertAdjacentHTML('beforeend', '<button class="btn line" data-pvshare="' + esc(id) + '">📤 Share</button>');
      info.appendChild(acts); // last in the page, so it stays pinned to the bottom of the screen
    }
    var m = body.querySelector('#mainPh');
    if (m && !m.dataset.pv) {
      m.dataset.pv = '1';
      var sx = null, sy = 0;
      m.addEventListener('touchstart', function (e) { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } else sx = null; }, { passive: true });
      m.addEventListener('touchend', function (e) {
        if (sx === null) return; var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { var n = m.querySelector(dx < 0 ? '.nav.r' : '.nav.l'); if (n) n.click(); }
      });
      var img = m.querySelector('img'), full = m.querySelector('[data-full]');
      if (img && full) img.addEventListener('click', function () { full.click(); }); // tap the photo to see it full screen (pinch to zoom there)
    }
  }
  function share(id) {
    var i = V && V.items.filter(function (x) { return x.id === id; })[0];
    var url = 'https://mustangmovingsale.github.io/' + (id ? '?item=' + encodeURIComponent(id) : '');
    var title = i ? i.name + (i.price ? ' – ' + dollars(i.price) : '') : SITE.TITLE;
    var btn = document.querySelector(id ? '[data-pvshare="' + id + '"]' : '[data-pvshareall]');
    if (navigator.share) { navigator.share({ title: title, text: i ? 'Look what\'s for sale at our moving sale: ' + title : 'Our moving sale in Mustang', url: url }).catch(function () {}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { if (btn) btn.textContent = '✓ Link copied'; }).catch(function () { if (btn) btn.textContent = url; });
  }

  /* ---------- search both lists (Dec 19): the House view Items list and the More Items list (Facebook items, plus Debbie's Vinted items as links, Dec 20) ---------- */
  function row(i, attr) {
    return '<button class="brow pv-favrow" ' + attr + '="' + i.id + '" title="See ' + esc(i.name) + '">' + (i.photos[0] ? '<img src="' + esc(phSz(i.photos[0], 400)) + '" alt="" loading="lazy">' : '<span class="pc-no">📷</span>') +
      '<span><b>' + esc(i.name) + '</b><br>' + (i.lotOnly ? 'Whole lot only' : i.price ? dollars(i.price) : 'Make an offer') + ' · ' + esc(stLabel(i.status)) + '</span><span class="go">›</span></button>';
  }
  function results() {
    if (!el.Res || !V) return;
    if (pQ.length < 2) { el.Res.innerHTML = ''; return; }
    // Dec 24: hidden search words (search.js): exact matches first, then related ones.
    var S = Finder.split(V.items.filter(function (i) { return i.kind !== 'fixture' && i.status !== 'Sold' && i.status !== 'Hidden'; }), pQ, Finder.item(Finder.index(V.items)));
    var VS = Finder.split((V.fb || []).filter(function (a) { return a.src === 'vinted'; }), pQ, Finder.ad);
    var house = S.exact.filter(function (i) { return i.room !== 'FB'; }), fb = S.exact.filter(function (i) { return i.room === 'FB'; }), vt = VS.exact, rel = S.related, rv = VS.related;
    var top = {}; S.exact.concat(rel).forEach(function (i) { if (i.kind === 'box') top[i.id] = 1; }); // a lot that shows stands for its pieces
    var fold = function (i) { return !(i.lot && top[i.lot]); }; house = house.filter(fold); rel = rel.filter(fold);
    if (window.Visits) Visits.hits(pQ, house.length + fb.length + vt.length + rel.length + rv.length);
    function vrow(a) { return '<a class="brow pv-favrow" href="' + esc(a.url) + '" rel="noopener" title="Opens this item on Vinted, where you buy it">' + (a.photo ? '<img src="' + esc(phSz(a.photo, 400)) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<span class="pc-no">📷</span>') + '<span><b>' + esc(a.title) + '</b><br>' + esc(a.price || '') + ' · View on Vinted ↗</span><span class="go">›</span></a>'; }
    function part(t, L, V2) { var n = L.length + (V2 ? V2.length : 0); return '<h3>' + t + ' <small>(' + n + ')</small></h3>' + (n ? '<div class="blist">' + L.map(function (i) { return row(i, 'data-pvhit'); }).join('') + (V2 || []).map(vrow).join('') + '</div>' : '<p class="pv-none">Nothing here for that search.</p>'); }
    el.Res.innerHTML = '<div class="pv-res"><div class="pv-reshd"><b>Results for “' + esc(pQ) + '”</b><button data-pvclear="1" title="Clear the search">✕ Clear</button></div>' +
      part('🏠 House view Items list', house) + part('🛍️ More Items list', fb, vt) + (rel.length || rv.length ? part('Related items', rel, rv) : '') +
      (house.length || fb.length || vt.length || rel.length || rv.length ? '' : '<button class="btn navy" data-rqopen="' + esc(pQ) + '" title="Most of what we\'re selling isn\'t listed yet">🔍 Tell us you\'re looking for this</button>') + '</div>';
  }

  /* ---------- my favorites (Dec 19) ---------- */
  function favsDlg() {
    var L = Object.keys(myFavs).map(itemById).filter(Boolean);
    openDlg('My favorites', L.length ? '<div class="blist">' + L.map(function (i) {
      return row(i, 'data-pvfavopen');
    }).join('') + '</div>' : '<p style="margin:0">No favorites yet. Tap the ♡ on any item to save it here.</p>', '<button class="btn navy" data-close>Close</button>');
  }

  /* ---------- clicks ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
    if (d.pvfavs) favsDlg();
    else if (d.pvfavopen) { closeDlg(); showItem(d.pvfavopen); }
    else if (d.pvhit) showItem(d.pvhit);
    else if (d.pvclear) { pQ = ''; el.Search.value = ''; results(); }
    else if (d.pvchest) Rooms.openChest();
    else if (d.pvbulk) { bulkOpen = !bulkOpen; draw(); }
    else if (d.pvbulkgo) offerDlg([], 'bulk');
    else if (d.pvmine) mineDlg();
    else if (d.pvqr) qrDlg();
    else if (d.pvbundle) bundleDlg();
    else if (d.pvmsg) msgDlg();
    else if (d.pvout) Entrance.goOut();
    else if (d.pvboxq) Rooms.search(pQ);
    else if (d.pvswipe) openSwipe();
    else if (d.pvshare) share(d.pvshare);
    else if (d.pvshareall) share('');
  });

  /* ---------- hooks into the computer version ---------- */
  function init() {
    build();
    var oRender = window.render, oGo = window.goRoom;
    window.render = function () {
      if (on() && window.room) { pRoom = window.room; window.room = ''; }
      oRender(); draw();
    };
    // On a phone, "go to a room" (search results, deep links, "see it in the room") just picks that room's chip.
    window.goRoom = function (k) {
      if (!on()) return oGo(k);
      Entrance.goIn(true); pRoom = k;
      var f = Rooms.takeFocus(); draw(); window.scrollTo({ top: 0 });
      if (f) Rooms.openItem(f);
    };
    document.body.classList.toggle('phone', on());
    MQ.addEventListener('change', function () { document.body.classList.toggle('phone', on()); if (!on() && pRoom) { window.room = pRoom; } if (window.V) render(); });
    new MutationObserver(fixSheet).observe(document.getElementById('sheetBody'), { childList: true });
    // (countdown refresh removed with the phone listings grid, Dec 19)
    // Dec 20 fix: the saved copy of the items can arrive before this file loads, so render() already ran
    // without the phone panel. Draw it now (and once more after start-up) so it never stays blank.
    if (window.V) draw();
    setTimeout(function () { if (window.V) draw(); }, 0);
  }
  init();
  return { on: on, draw: draw };
})();
