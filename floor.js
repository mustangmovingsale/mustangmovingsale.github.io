/* Sales floors (Part 1, Dec 18): each tagged room is a watercolor showroom with the real items cut out
   of their photos and arranged by the admin. Shared drawing code for the public page and the admin arranger.
   Placement: x/y = center as % of the host picture, h = height as % of the host picture, rot in degrees. */
var Floor = (function () {
  // Backdrop pictures (Gemini, same style as the approved living room). ar = width / height.
  var ART = {
    LR: { src: 'img/floor-LR.jpg', ar: 1466 / 592 },
    KD: { src: 'img/floor-KD.jpg?v=3', ar: 1493 / 640 },
    M: { src: 'img/floor-M.jpg?v=3', ar: 1493 / 640 },
    GS: { src: 'img/floor-GS.jpg?v=3', ar: 1493 / 640 },
    B2: { src: 'img/empty/floor-B2.jpg?v=5', ar: 1493 / 830 }, // Dec 22: Bedroom 2 became the Exercise room (Gemini, empty gym)
    O: { src: 'img/floor-O.jpg?v=2', ar: 1493 / 640 },
    G: { src: 'img/floor-G.jpg', ar: 1493 / 640 },
    S: { src: 'img/floor-S.jpg', ar: 1493 / 640 },
    PS: { src: 'img/floor-PS.jpg', ar: 1493 / 640 } // Dec 20: the Pewter Shop inside the living room (Gemini, colonial shop)
    , SG: { src: 'img/empty/floor-SG.jpg?v=2', ar: 1493 / 640 } // Dec 21: the Stained Glass Room inside the primary bedroom (Gemini, stone chapel gallery)
    , SC: { src: 'img/empty/floor-SC.jpg?v=1', ar: 1493 / 640 } // Dec 22: the Sports Collectibles Room inside the exercise room (Gemini; pale sports wallpaper and carpet, left empty on purpose)
  };
  var SMALL = 14; // pieces shorter than this (% of the room height) get no hang tag until tapped or hovered
  var CHEST = 'img/chest-level.png'; // Dec 19: leveled version of chest-closed.png so it sits flat on crates and platforms

  // The original painting (decor painted in) and, Part 4, the empty backdrop the decor pieces sit on.
  function art(key) { return ART[key] || { src: '', ar: 2.4 }; }
  function emptyArt(key) { var a = art(key), bg = window.DECOR_DATA && DECOR_DATA.bg && DECOR_DATA.bg[key]; return { src: bg || a.src, ar: a.ar }; }
  // Room width: k = how many times wider than one section (placements are in % of one section).
  function kOf(key, n) { return Sale.roomTotal(key, n) / 100; }
  // The empty backdrop drawn as left part + n copies of the plain middle stretch + right part.
  function bgHtml(key, n, src) {
    var sl = Sale.slice(key), a = sl[0], b = sl[1], w = b - a, T = Sale.roomTotal(key, n), parts = [[0, 0, a]], x = a;
    for (var i = 0; i < n; i++) { parts.push([x, a, b]); x += w; }
    parts.push([x, b, 100]);
    return parts.map(function (p) { var W = p[2] - p[1]; return '<div class="bgpart" style="left:' + (p[0] / T * 100) + '%;width:' + (W / T * 100 + 0.08) + '%"><img src="' + esc(src) + '" alt="" draggable="false" style="width:' + (100 / W * 100) + '%;margin-left:' + (-p[1] / W * 100) + '%"></div>'; }).join('');
  }
  function pic(i) { return i.cut || i.photos[0] || ''; }
  function priceText(i) { // the price line, for real-photo lists only (never on the room picture)
    if (i.kind === 'fixture') return window.Shops ? Shops.tag(i) : ''; // Dec 20: a shop sign says where it leads
    if (i.lotOnly && i.status !== 'Sold') { var L = i.lot && typeof itemById === 'function' && window.V ? itemById(i.lot) : null; return L && L.price ? dollars(L.price) + ' for the set' : 'Lot only'; } // Dec 20: show the set's price
    if (i.status === 'Sold') return 'Sold';
    if (i.status === 'Pending') return 'Pending';
    return (i.price ? dollars(i.price) : 'Make an offer') + (i.qty > 1 && i.avail > 1 ? ' · ' + i.avail + ' left' : '');
  }
  // Dec 20 rule: room pictures never show prices. Tags only say where a sign leads, or Sold / Pending.
  function tagText(i) {
    if (i.kind === 'fixture') return ''; // Dec 20: a shop's "Step inside" sign is its own room piece now (decor.js)
    if (i.status === 'Sold') return 'Sold';
    if (i.status === 'Pending') return 'Pending';
    return '';
  }
  function posStyle(p, extraZ, k) {
    return 'left:' + (k && k !== 1 ? +(p.px / k).toFixed(3) : p.px) + '%;top:' + p.py + '%;height:' + p.ph + '%;z-index:' + Math.max(1, 60 + (p.pz || 0) + (extraZ || 0)) +
      ';transform:translate(-50%,-50%) rotate(' + (p.rot || 0) + 'deg)';
  }
  function imgTag(src, flip, alt) {
    return src ? '<img src="' + esc(src) + '" alt="' + esc(alt || '') + '" draggable="false"' + (flip ? ' style="transform:scaleX(-1)"' : '') + '>'
      : '<span class="nopic">📷</span>';
  }
  function onHost(items, host) {
    return items.filter(function (i) { return i.host === host && i.status !== 'Hidden'; }).sort(function (a, b) { return (a.pz || 0) - (b.pz || 0); });
  }
  // One shared sign per collection of small pieces on the same host (like "Dillard's angels $18-$30 each").
  function signs(list, k) {
    k = k || 1;
    var g = {};
    list.forEach(function (i) { if (i.collection && i.kind === 'item') (g[i.collection] = g[i.collection] || []).push(i); });
    return Object.keys(g).filter(function (c) { return g[c].length > 1; }).map(function (c) {
      var L = g[c], x = 0, y = -1e9, ps = L.filter(function (i) { return i.price && i.status !== 'Sold'; }).map(function (i) { return i.price; });
      L.forEach(function (i) { x += i.px; y = Math.max(y, i.py + i.ph / 2); });
      var lo = Math.min.apply(null, ps), hi = Math.max.apply(null, ps);
      var pr = ps.length ? (lo === hi ? dollars(lo) : dollars(lo) + '–' + dollars(hi)) + ' each' : 'Make an offer';
      var lots = L.filter(function (i) { return i.lotOnly && i.lot; }), Lb = lots.length === L.length && typeof itemById === 'function' && window.V ? itemById(lots[0].lot) : null;
      if (Lb && Lb.price) pr = dollars(Lb.price) + ' for the whole set'; // Dec 20: sold only as a set
      return '<span class="sf-sign" style="left:' + (x / L.length / k) + '%;top:' + Math.min(96, y + 3) + '%">' + esc(c) + '<br><small>Tap one to see it</small></span>'; // Dec 20: no prices on the room picture
    }).join('');
  }

  /* ---------- public drawing ---------- */
  function pieceHtml(i, all, small, k) {
    var kids = i.shelf && !i.spots ? onHost(all, i.id) : [];
    var t = tagText(i), sm = small || i.ph < SMALL, portal = Sale.portalOf(i);
    // Dec 22: a display-only piece that isn't a shelf or an entrance is "coming soon": it dresses the room, nothing opens.
    if (i.kind === 'fixture' && !i.shelf && !portal) return '<div class="sf-soon" title="' + esc(i.name) + ': coming soon" style="' + posStyle(i, 0, k) + '">' + imgTag(pic(i), i.flip, i.name + ', coming soon') + '</div>';
    return '<div class="sf-it' + (sm ? ' sm' : '') + (i.shelf ? ' unit' : '') + (i.dsp ? ' dspf' : '') + (portal ? ' portal' : '') + (i.status === 'Sold' ? ' sold' : '') + '" role="button" tabindex="0" data-sf="' + i.id + '"' +
      (i.shelf ? ' data-unit="' + i.id + '"' : '') + ' style="' + posStyle(i, 0, k) + '" aria-label="' + esc(i.name + (t ? ', ' + t : '')) + '">' +
      imgTag(pic(i), i.flip, i.name) + dspSvg(i) +
      kids.map(function (k) { return pieceHtml(k, all, true); }).join('') + (kids.length ? signs(kids) : '') +
      (t ? '<span class="ht' + (i.status === 'Sold' ? ' sold' : '') + (portal && i.kind === 'fixture' ? ' go' : '') + '">' + esc(t) + '</span>' : '') +
      (portal ? '<span class="enter" aria-hidden="true">Click to enter</span>' : '') + // Dec 21: hovering any entrance says so
      (i.shelf ? '<span class="unitbadge">' + (i.spots ? onHost(all, i.id).length : kids.length) + ' on these shelves · tap to look</span>' : '') + '</div>';
  }
  function chestHtml(pos, k) {
    return '<div class="sf-it chest" role="button" tabindex="0" data-chest="1" style="' + posStyle(pos, 0, k) + '" aria-label="Treasure chest">' +
      '<img src="' + CHEST + '" alt="" draggable="false"><span class="ht">Treasure chest!</span></div>';
  }
  function dspSvg(i) { return i.dsp && window.Displays ? Displays.svg(i.dsp) : ''; }
  // Public room scene. key = floor key (LR, KD, ...). decor = saved decor per floor (Part 4).
  // opts = { n: room width in sections, flat: { url } one-picture copy for phones }.
  // Light on phones: one picture per room. The original painting until the room's decor is rearranged,
  // then the flattened copy the admin page saves; separate decor pieces only as a fallback.
  function scene(key, items, chestPos, hasChest, decor, opts) {
    opts = opts || {}; var n = Math.max(1, opts.n || 1), k = kOf(key, n), a = art(key), host = 'F:' + key, list = onHost(items, host);
    var saved = decor && Array.isArray(decor[key]), bg = '', dec = '';
    if (opts.flat && opts.flat.url) bg = '<img class="bg" src="' + esc(opts.flat.url) + '" alt="" draggable="false">';
    else if (!saved && n === 1) bg = a.src ? '<img class="bg" src="' + a.src + '" alt="" draggable="false">' : '';
    else { bg = bgHtml(key, n, emptyArt(key).src); dec = window.Decor ? Decor.list(key, decor).filter(function (p) { return !Decor.isLabel(p); }).map(function (p) { return Decor.html(p, false, k); }).join('') : ''; }
    // Dec 20: every sign is its own piece (moved and sized in the room editor), drawn on top of everything.
    var lbls = window.Decor ? Decor.withLabels(key, Decor.list(key, decor), items).filter(Decor.isLabel).map(function (p) { return Decor.lblHtml(p, false, k, items); }).join('') : '';
    var chest = hasChest && chestPos && chestPos.host === host ? chestHtml(chestPos, k) : '';
    return '<div class="sf-pan" id="sfPan"><div class="sf-scene" style="aspect-ratio:' + (a.ar * k) + '">' + bg + dec +
      list.map(function (i) { return pieceHtml(i, items, false, k); }).join('') + (window.Decor ? lbls : signs(list.filter(function (i) { return i.ph < SMALL; }), k)) + chest +
      '</div></div>';
  }

  /* ---------- shelving unit close-up (public) ---------- */
  function unitHtml(u, items) {
    var kids = onHost(items, u.id);
    if (u.spots) {
      // The unit's photo already shows its items: glowing tap areas over the real photo.
      var n = 0;
      return '<div class="sf-spotpan"><div class="scene sf-spots"><img class="bg" src="' + esc(u.photos[0] || '') + '" alt="' + esc(u.name) + '">' + kids.map(function (i) {
        n++; var s = i.status === 'Offers open' ? 'Offers' : i.status;
        return '<button class="spot st-' + s + '" id="spot_' + i.id + '" data-spot="' + i.id + '" style="left:' + i.px + '%;top:' + i.py + '%;height:' + Math.max(8, i.ph * 1.2) + '%" aria-label="' + esc(i.name + ', ' + i.status) + '">' +
          '<span class="bd">' + (i.status === 'Sold' ? 'Sold' : n) + '</span></button>';
      }).join('') + '</div></div>';
    }
    return '<div class="sf-unitview"><div class="sf-unitbox">' + imgTag(pic(u), false, u.name) + dspSvg(u) +
      kids.map(function (k) { return pieceHtml(k, items, false).replace('class="sf-it', 'class="sf-it big'); }).join('') + signs(kids) + '</div></div>';
  }
  // Dec 19: when the pieces on a display are only part of a lot or collection, say so and link to all of it
  // (e.g., 12 comics on the stand out of the 2,334 in the comic collection).
  function moreOf(kids) {
    var lots = {}, cols = {}, out = '';
    kids.forEach(function (k) { if (k.lot) lots[k.lot] = (lots[k.lot] || 0) + 1; else if (k.collection) cols[k.collection] = (cols[k.collection] || 0) + 1; });
    Object.keys(lots).forEach(function (id) {
      var L = itemById(id); if (!L || L.status === 'Hidden') return;
      var all = Math.max(L.boxCount || 0, V.items.filter(function (x) { return x.lot === id && x.kind === 'item'; }).length);
      if (all <= lots[id]) return;
      var only = kids.some(function (k) { return k.lot === id && k.lotOnly; });
      out += '<div class="sfz-more"><span class="ic">🧰</span><div><b>These ' + lots[id] + ' are just a sample.</b> The ' + esc(L.name) + ' has ' + all.toLocaleString() + ' pieces in all' + (only ? ', sold together as one lot' : '') + (L.price ? ' (' + dollars(L.price) + ')' : '') + '.</div><button class="btn gold" data-box="' + esc(L.id) + '">See the full list</button></div>';
    });
    Object.keys(cols).forEach(function (c) {
      var all = V.items.filter(function (x) { return x.collection === c && x.kind === 'item'; }).length;
      if (all <= cols[c]) return;
      out += '<div class="sfz-more"><span class="ic">📚</span><div><b>' + cols[c] + ' of ' + all + ' pieces are on these shelves.</b> The rest of the ' + esc(c) + ' collection is elsewhere in the house.</div><button class="btn gold" data-coll="' + esc(c) + '">See the whole collection</button></div>';
    });
    return out;
  }
  function openUnit(id, focus) {
    var u = itemById(id); if (!u) return;
    var z = document.getElementById('sfZoom'), was = z.classList.contains('on');
    var kids = onHost(V.items, u.id);
    z.querySelector('.sfz-title').textContent = u.name;
    z.querySelector('.sfz-sub').textContent = kids.length ? kids.length + ' piece' + (kids.length === 1 ? '' : 's') + ' on these shelves. Tap one to see it up close.' : 'Nothing on these shelves yet.';
    z.querySelector('.sfz-body').innerHTML = moreOf(kids) + unitHtml(u, V.items) +
      (kids.length ? '<div class="dlist on">' + kids.map(function (k) { return '<button class="mini" data-item="' + k.id + '">' + (k.photos[0] ? '<img src="' + esc(k.photos[0]) + '" alt="" loading="lazy">' : '') + '<span class="t">' + esc(k.name) + '<small>' + esc(priceText(k)) + '</small></span></button>'; }).join('') + '</div>' : '');
    var own = z.querySelector('.sfz-own');
    own.hidden = u.kind === 'fixture'; own.dataset.item = u.id;
    own.textContent = 'See the ' + (u.name.length > 34 ? 'shelving unit' : u.name) + (u.price ? ' (' + dollars(u.price) + ')' : '');
    z.classList.add('on'); document.body.classList.add('sfz-open'); z.scrollTop = 0;
    if (!was && window.FS) FS.opened();
    if (focus) setTimeout(function () { var s = document.getElementById('spot_' + focus) || z.querySelector('[data-sf="' + focus + '"]'); if (s) { s.classList.add('focus'); s.scrollIntoView({ block: 'center', inline: 'center' }); } }, 80);
  }
  // byBack: closed by the browser's Back button (its history step is already gone).
  function closeUnit(byBack) {
    var z = document.getElementById('sfZoom'); if (!z || !z.classList.contains('on')) return;
    z.classList.remove('on'); document.body.classList.remove('sfz-open');
    if (!byBack && window.FS) FS.closed();
  }

  // After drawing: start the phone pan a little in, like the approved mockup.
  function afterDraw(focusId) {
    var p = document.getElementById('sfPan'); if (!p) return;
    if (focusId) {
      var el = p.querySelector('[data-sf="' + focusId + '"]');
      if (el) { el.classList.add('focus'); setTimeout(function () { el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }); }, 350); return; }
      var it = itemById(focusId);
      if (it && it.host && it.host.indexOf('F:') !== 0) { openUnit(it.host, focusId); return; }
    }
    if (p.scrollWidth > p.clientWidth) p.scrollLeft = (p.scrollWidth - p.clientWidth) * 0.35;
  }

  return { dspSvg: dspSvg, emptyArt: emptyArt, kOf: kOf, bgHtml: bgHtml, ART: ART, art: art, pic: pic, SMALL: SMALL, CHEST: CHEST, scene: scene, signs: signs, posStyle: posStyle, imgTag: imgTag, onHost: onHost, tagText: tagText,
    openUnit: openUnit, closeUnit: closeUnit, afterDraw: afterDraw };
})();
