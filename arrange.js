/* Admin "Room floors" arranger (Part 1, Dec 18; Part 4 adds decor, displays and Straighten).
   Drag to move, corner to resize, round handle to rotate, Flip, Front/Back, Off the floor.
   Decor pieces (plants, platforms, stools, rugs, shelves) move, turn, resize, flip or go away the same way;
   any of them can be marked "Items can sit on it" so dropped items snap onto it and move with it.
   Shelving units and displays open big so smaller items can be dropped on their shelves.
   Every change saves right away; the public room shows exactly this arrangement.
   Uses globals from admin.html: A, call, $, esc, itemOf, render, Cutout, Straighten, Displays, Decor. */
var Arr = (function () {
  var floor = 'LR', unit = '', sel = '', drag = null, status = '', decT = null, flatMsg = '', flatT = null;

  function F() { return Sale.floorInfo(floor) || Sale.FLOORS[0]; }
  function host() { return unit || 'F:' + floor; }
  function inFloor(i) { return Sale.fits(i.room, floor); } // Dec 20: a shop inside a room (Pewter Shop) takes that room's pieces
  // The chest sits in the room of the first box buyers can see that is kept in the chest (same rule as the sales site).
  // Dec 19: the chest can go in any room; until it's placed it waits in every room's tray.
  function chestHere() { return A.items.some(function (i) { return i.kind === 'box' && i.status !== 'Hidden' && !i.draft && !i.noChest; }); }
  function chestItem() { var p = A.chestPos || {}; return { id: '_chest', name: 'Treasure chest', kind: 'chest', host: p.host || '', px: p.px, py: p.py, ph: p.ph, rot: p.rot, flip: p.flip === 'y' || p.flip === true, pz: p.pz, cut: Floor.CHEST, photos: [Floor.CHEST], shelf: false }; }
  // Decor for this floor (a working copy; saved as a whole list)
  function decList() { A.decor = A.decor || {}; var L = Decor.list(floor, Array.isArray(A.decor[floor]) ? A.decor : null); A.decor[floor] = unit ? L : Decor.withLabels(floor, L, A.items); return A.decor[floor]; } // Dec 20: + the room's signs // Decor.list adds the room sign when missing
  function isDec(id) { return String(id).indexOf('dc:') === 0; }
  function decOf(id) { var k = String(id).slice(3), L = decList(); for (var i = 0; i < L.length; i++) if (L[i].id === k) return L[i]; return null; }
  function decName(p) { if (Decor.isLabel(p)) return 'Sign: ' + Decor.words(p, A.items).replace(/\n/g, ' / '); return ((Decor.info(p.src) || {}).name) || 'Decor piece'; }
  // Dec 20: the decor list = the shared set + every one of the admin's own decor pictures used in any room.
  function lib() {
    var out = Decor.set().slice(), seen = {}; out.forEach(function (d) { seen[d.src] = 1; });
    Object.keys(A.decor || {}).forEach(function (f) { (Array.isArray(A.decor[f]) ? A.decor[f] : []).forEach(function (p) {
      var c = !Decor.isLabel(p) && Decor.custom(p.src); if (c && !seen[p.src]) { seen[p.src] = 1; out.push(c); } }); });
    return out;
  }
  function copiesOf(src) { var n = 0; Object.keys(A.decor || {}).forEach(function (f) { (Array.isArray(A.decor[f]) ? A.decor[f] : []).forEach(function (p) { if (p.src === src && Decor.shown(p)) n++; }); }); return n; }
  function get(id) { return id === '_chest' ? chestItem() : (isDec(id) ? decOf(id) : itemOf(id)); }
  function placedHere() {
    var L = A.items.filter(function (i) { return i.host === host() && i.status !== 'Hidden'; });
    if (!unit && chestHere() && A.chestPos && A.chestPos.host === host()) L.push(chestItem());
    return L.sort(function (a, b) { return (a.pz || 0) - (b.pz || 0); });
  }
  function tray() {
    // Dec 20: a piece sold only with its set doesn't need its own spot once the whole set stands on a floor.
    var setUp = function (i) { var s = i.lotOnly && i.lot && itemOf(i.lot); return !!(s && s.host); };
    var L = A.items.filter(function (i) { return inFloor(i) && !i.host && !i.copyOf && i.kind !== 'box' && i.status !== 'Hidden' && (!unit || !i.shelf) && !setUp(i); });
    if (!unit && chestHere() && !(A.chestPos && A.chestPos.host)) L.unshift(chestItem());
    return L;
  }
  // Dec 20: room buttons, with each shop right after its room (Living room, Pewter Shop, Kitchen…).
  function floorsList() { var out = []; Sale.FLOORS.forEach(function (f) { out.push(f); Sale.subsOf(f[0]).forEach(function (k) { var s = Sale.floorInfo(k); out.push([s[0], '↳ ' + s[1]]); }); }); return out; }
  function nOf() { return Math.max(1, (A.floorN || {})[floor] || 1); }
  function K() { return unit ? 1 : Floor.kOf(floor, nOf()); }
  function art() { if (unit) { var u = itemOf(unit); return { src: u ? (u.spots ? u.photos[0] : Floor.pic(u)) : '', unit: true }; } return Floor.emptyArt(floor); }
  function allZ() { return placedHere().map(function (p) { return p.pz || 0; }).concat(unit ? [] : decList().map(function (d) { return d.pz || 0; })); }

  /* ---------- drawing ---------- */
  function pieceHtml(i) {
    var kids = !unit && i.shelf && !i.spots ? A.items.filter(function (k) { return k.host === i.id; }) : [];
    var ghost = unit && itemOf(unit) && itemOf(unit).spots; // tap-spot units: items show as markers
    return '<div class="ap' + (sel === i.id ? ' sel' : '') + (i.shelf ? ' unit' : '') + (ghost ? ' spot' : '') + (i.status === 'Sold' ? ' sold' : '') + '" data-ap="' + i.id + '" style="' + Floor.posStyle(i, 0, K()) + '" title="' + esc('#' + i.id + ' ' + i.name) + '">' +
      (ghost ? '<span class="apdot">' + esc(i.id) + '</span>' : Floor.imgTag(Floor.pic(i), i.flip, i.name)) + Floor.dspSvg(i) +
      kids.map(function (k) { return '<div class="ap kid" style="' + Floor.posStyle(k) + '">' + Floor.imgTag(Floor.pic(k), k.flip) + '</div>'; }).join('') +
      (!i.cut && i.id !== '_chest' && !ghost ? '<span class="apwarn">No cutout yet</span>' : '') + (i.draft ? '<span class="apdraft">Draft</span>' : '') +
      (sel === i.id ? handles() : '') + '</div>';
  }
  // Dec 20: exact sizing for any selected piece (the corner handle is hard to match between two pieces)
  function sizeBtns() { return '<span class="arr-size"><button class="btn line" data-asize="-1" title="A little smaller">−</button><span class="small">Size</span><button class="btn line" data-asize="1" title="A little bigger">+</button></span>'; }
  // Dec 20: Undo, and what a dropped or pasted picture becomes (an item for sale, or reusable decor)
  function dropMode() { try { return localStorage.getItem('arr_dropmode') === 'decor' ? 'decor' : 'item'; } catch (e) { return 'item'; } }
  function toolsHtml() {
    if (unit) return '<button class="btn line" data-aundo="1"' + (U.stack.length ? '' : ' disabled') + ' title="Undo the last change (Ctrl+Z)">↶ Undo</button>';
    var m = dropMode();
    return '<button class="btn line" data-aundo="1"' + (U.stack.length ? '' : ' disabled') + ' title="Undo the last change (Ctrl+Z)">↶ Undo</button>' +
      '<span class="arr-drop"><span class="small">Dropped pictures become</span><button class="btn ' + (m === 'item' ? 'navy' : 'line') + '" data-adrop="item">Items for sale</button><button class="btn ' + (m === 'decor' ? 'navy' : 'line') + '" data-adrop="decor">Decor</button></span><span class="arr-sep"></span>';
  }
  function handles() { return '<span class="h-rot" data-h="rot" title="Drag to rotate"></span><span class="h-size" data-h="size" title="Drag to resize"></span>'; }
  function decHtml(p) { return Decor.html(p, true, K()).replace('class="ap dec', 'class="ap dec' + (sel === 'dc:' + p.id ? ' sel' : '')).replace(/<\/div>$/, (sel === 'dc:' + p.id ? handles() : '') + '</div>'); }
  function view() {
    room0();
    var FL = floorsList(), a = art(), u = unit ? itemOf(unit) : null, pl = placedHere(), tr = tray();
    var counts = {}; A.items.forEach(function (i) { if (i.host && i.host.indexOf('F:') === 0) counts[i.host.slice(2)] = (counts[i.host.slice(2)] || 0) + 1; });
    var h = '<h2>Room floors</h2><p class="small" style="margin-top:-6px">Arrange each room\'s sales floor. Drag a piece to move it, pull the corner to resize, use the round handle to rotate. The plants, platforms, stools, rugs and shelves are pieces too. Changes save as you go, and the public room shows exactly this.</p>' +
      '<div class="filters">' + FL.map(function (f) { return '<button data-afloor="' + f[0] + '" class="' + (floor === f[0] ? 'on' : '') + '">' + esc(f[1]) + (counts[f[0]] ? ' (' + counts[f[0]] + ')' : '') + '</button>'; }).join('') + '</div>';
    if (u) h += '<div class="card arr-unithd"><button class="btn line" data-aback="1">‹ Back to the ' + esc(F()[1].toLowerCase()) + ' floor</button><div><b>Shelves: #' + esc(u.id) + ' ' + esc(u.name) + '</b><br><span class="small">' +
      (u.spots ? 'This unit\'s photo already shows its items, so they appear as tap spots. Drag a marker to where the item sits.' : (u.dsp ? 'Each item has its own cell. Drag to fine-tune, or use Change grid to refit them all.' : 'Drop smaller items onto the shelves, then drag and resize them to sit right.')) + '</span></div>' +
      (u.dsp ? '<button class="btn gold" data-adsp="' + u.id + '">' + (u.dsp.f === 'own' ? 'Change its shelves' : 'Change grid or frame') + '</button>' : (!u.spots ? '<button class="btn gold" data-aown="' + u.id + '">📚 Fill its shelves</button>' : '')) + '</div>';
    if (!unit) h += '<div class="row arr-width"><b>Room width</b><button class="btn line" data-awid="-1"' + (nOf() <= 1 ? ' disabled' : '') + ' aria-label="Make the room narrower">−</button>' +
      '<span>' + nOf() + ' section' + (nOf() === 1 ? '' : 's') + '</span><button class="btn line" data-awid="1"' + (nOf() >= Sale.MAXW ? ' disabled' : '') + ' aria-label="Make the room wider">+</button>' +
      '<span class="small">Each + adds a stretch of plain wall and floor in the middle, for rows of bookcases or more displays.</span>' +
      '<span class="small arr-flat" id="arrFlat">' + esc(flatMsg) + '</span></div>';
    if (!unit && editRoom !== floor) { var dr = A.items.filter(function (i) { return i.draft && inFloor(i) && !i.copyOf; }), drn = dr.filter(function (i) { return i.kind !== 'box'; }).length || dr.length;
      if (dr.length) h += '<div class="drstrip"><span>📝 ' + drn + ' draft item' + (drn === 1 ? '' : 's') + ' in this room (buyers can\'t see ' + (drn === 1 ? 'it' : 'them') + ' yet)</span><button class="btn green" data-golive="' + esc(dr.map(function (i) { return i.id; }).join(',')) + '">🟢 Put ' + (drn === 1 ? 'it' : 'them') + ' on sale</button></div>'; }
    h += barHtml();
    var ratio = unit ? '' : 'aspect-ratio:' + (a.ar * K()) + ';width:' + (100 * K()) + '%;min-width:' + Math.round(900 * K()) + 'px;';
    h += '<div class="arr-pan" id="arrPan"><div class="arr-stage' + (unit ? ' unitstage' : '') + '" id="arrStage" style="' + ratio + '">' +
      (unit ? '<img class="ubg" id="arrBg" src="' + esc(a.src || '') + '" alt="" draggable="false">' + (u && u.dsp ? Displays.svg(u.dsp) : '') : Floor.bgHtml(floor, nOf(), a.src) + decList().filter(Decor.shown).map(decHtml).join('')) +
      pl.map(pieceHtml).join('') + '</div></div>';
    h += '<h3 style="margin:16px 0 6px">Off the ' + (unit ? 'shelves' : 'floor') + ' (' + tr.length + ')</h3>' +
      (tr.length ? '<div class="arr-tray">' + tr.map(function (i) {
        return '<div class="arr-ti" data-at="' + i.id + '" title="Tap to add, or drag onto the ' + (unit ? 'shelves' : 'floor') + '">' + Floor.imgTag(Floor.pic(i), false) +
          '<span>' + (i.id === '_chest' ? '' : '#' + esc(i.id) + ' ') + esc(i.name) + (i.cut || i.id === '_chest' ? '' : '<em>no cutout</em>') + (i.draft ? '<em class="dr">draft, not on sale yet</em>' : '') + (i.shelf ? '<em class="u">shelving unit</em>' : '') + '</span></div>';
      }).join('') + '</div>' : '<p class="small">Everything in this room is ' + (unit ? 'on these shelves or elsewhere.' : 'on the floor or on shelves.') + '</p>');
    if (!unit) {
      var units = pl.filter(function (i) { return i.shelf; });
      if (units.length) h += '<p class="small">Shelving units and displays here: ' + units.map(function (x) { return '<button class="btn line" style="min-height:36px;padding:4px 10px" data-aunit="' + x.id + '">' + esc(x.name) + '</button>'; }).join(' ') + ' (or double-tap one on the floor)</p>';
      h += '<div class="row"><button class="btn navy" data-adspnew="1">🗄 Build a display here</button></div>';
      h += '<details class="more arr-decset"' + (A._decOpen ? ' open' : '') + '><summary>Room decor: add a plant, platform, stool, rug, shelf, doorway or sign (' + lib().length + ' pieces, shared by every room)</summary>' +
        '<div class="row" style="margin:6px 0"><button class="btn gold" data-asignnew="1">🪧 Add a sign</button><span class="small">Your own pictures: set "Dropped pictures become" (in the bar above the room) to Decor, then drop or paste a picture onto the room. It joins this list for every room.</span></div>' +
        '<div class="arr-tray">' + lib().map(function (d, k) { return '<div class="arr-ti" data-adec="' + k + '" title="Tap to add, or drag onto the floor">' + Floor.imgTag(Decor.url(d.src), false) + '<span>' + esc(d.name) + (d.mine ? '<em class="u">your picture</em>' : '') + (d.use ? '<em class="u">items can sit on it</em>' : '') + '</span></div>'; }).join('') + '</div>' +
        '<div class="row"><button class="btn line" data-adecreset="1">Put this room\'s decor back the way it started</button></div></details>';
    }
    return h;
  }
  function barHtml() {
    var s = sel ? get(sel) : null, d = isDec(sel);
    var b = '<div class="arr-bar" id="arrBar">' + toolsHtml();
    if (s && d && Decor.isLabel(s)) { var lw = Decor.lblParts(s).w, li = Decor.lblInfo(s, A.items);
      b += '<b class="arr-name">🪧 Sign</b><label class="arr-lblw">Wording <textarea data-alblw="1" rows="2" aria-label="The sign\'s wording (Enter makes a second line)" placeholder="' + esc(li.def) + '">' + esc(lw || li.def) + '</textarea></label>' +
        (lw && !li.free ? '<button class="btn line" data-alblreset="1" title="Go back to the automatic wording">Automatic wording</button>' : '') +
        '<button class="btn line" data-az="1">Front</button><button class="btn line" data-az="-1">Back</button>' +
        '<button class="btn line" data-arotby="-1" title="Turn it 1 degree to the left">↺ 1°</button><button class="btn line" data-arot0="1">' + Math.round(s.rot || 0) + '° · Level</button>' +
        '<button class="btn line" data-arotby="1" title="Turn it 1 degree to the right">↻ 1°</button>' + sizeBtns() +
        '<button class="btn line" data-adup="1" title="Make a copy of this sign next to it">⧉ Duplicate</button><button class="btn red" data-adecdel="1">Remove</button>' +
        '<span class="small">Drag to move it, pull the corner to size it.' + (li.kind === 'shop' && !li.free ? ' Buyers click it to step inside.' : '') + '</span>'; }
    else if (s && d) b += (Decor.custom(s.src) ? '<label class="arr-lblw" style="min-width:160px">Name <input data-adecname="1" value="' + esc(decName(s)) + '" aria-label="This decor picture\'s name"></label>' : '<b class="arr-name">' + esc(decName(s)) + ' <span class="small">(' + (Decor.isDoor(s) ? 'doorway' : 'decor') + ')</span></b>') +
      '<button class="btn line" data-aflip="1">↔ Flip</button><button class="btn line" data-az="1">Front</button><button class="btn line" data-az="-1">Back</button>' +
      '<button class="btn line" data-arotby="-1" title="Turn it 1 degree to the left">↺ 1°</button><button class="btn line" data-arot0="1">' + Math.round(s.rot || 0) + '° · Level</button>' +
      '<button class="btn line" data-arotby="1" title="Turn it 1 degree to the right">↻ 1°</button>' + sizeBtns() +
      '<button class="btn line" data-astr="1">📐 Straighten or tip back</button>' +
      '<button class="btn ' + (s.use ? 'green' : 'line') + '" data-ause="1">' + (s.use ? '✓ Items can sit on it' : 'Let items sit on it') + '</button>' +
      '<button class="btn line" data-adup="1" title="Make a copy next to it, same size and turn">⧉ Duplicate</button><button class="btn red" data-adecdel="1">Remove</button>';
    else if (s && s.id !== '_chest') b += '<span class="arr-quick"><b>#' + esc(s.id) + '</b><input data-qname="' + esc(s.id) + '" value="' + esc(s.name) + '" aria-label="Name" title="Name: type to change it, it saves as you go">' +
      '<label>$<input data-qprice="' + esc(s.id) + '" value="' + esc(s.price || '') + '" inputmode="decimal" placeholder="offer" aria-label="Price (leave empty for make an offer)" title="Price: leave empty for make an offer"></label>' +
      (s.draft ? '<button class="btn green" data-golive="' + esc(s.id) + '" title="Show it to buyers">🟢 Put it on sale</button>' : '') + '</span>' +
      '<button class="btn line" data-aflip="1">↔ Flip</button><button class="btn line" data-az="1">Front</button><button class="btn line" data-az="-1">Back</button>' +
      '<button class="btn line" data-arotby="-1" title="Turn it 1 degree to the left">↺ 1°</button><button class="btn line" data-arot0="1">' + Math.round(s.rot || 0) + '° · Level</button>' +
      '<button class="btn line" data-arotby="1" title="Turn it 1 degree to the right">↻ 1°</button>' + sizeBtns() +
      '<button class="btn line" data-astr="1">📐 Straighten or tip back</button>' +
      '<button class="btn line" data-edit="' + esc(s.id) + '" data-goitems="1" title="Change its photos, size, story and more">✏️ All its details</button>' +
      (s.photos && s.photos.length ? '<button class="btn gold" data-gedit="' + esc(s.id) + '" title="Have Gemini edit this item\'s picture (like isolating it from the background), free in the Gemini app">✨ Edit picture with Gemini</button><button class="btn line" data-gpaste="' + esc(s.id) + '" title="Replace this item\'s picture (or add one) with a picture you copied, like one from Gemini">📋 Paste new picture</button>' : '') +
      (s.shelf && !unit ? '<button class="btn navy" data-aunit="' + s.id + '">Open shelves</button>' : '') +
      (s.dsp ? '<button class="btn gold" data-adsp="' + s.id + '">' + (s.dsp.f === 'own' ? 'Change its shelves' : 'Change grid or frame') + '</button>' : (s.shelf && !s.spots ? '<button class="btn gold" data-aown="' + s.id + '">📚 Fill its shelves</button>' : '')) +
      (!s.dsp ? '<button class="btn gold" data-acut="' + s.id + '">' + (s.cut ? 'Redo cutout' : 'Make cutout') + '</button>' : '') +
      (s.on ? '<span class="small">Sitting on decor</span>' : '') +
      '<button class="btn red" data-aoff="' + s.id + '">Off the ' + (unit ? 'shelves' : 'floor') + '</button>';
    else if (s) b += '<b class="arr-name">#' + esc(s.id === '_chest' ? 'chest' : s.id) + ' ' + esc(s.name) + '</b>' +
      '<button class="btn line" data-aflip="1">↔ Flip</button><button class="btn line" data-az="1">Front</button><button class="btn line" data-az="-1">Back</button>' +
      '<button class="btn line" data-arotby="-1" title="Turn it 1 degree to the left">↺ 1°</button><button class="btn line" data-arot0="1">' + Math.round(s.rot || 0) + '° · Level</button>' +
      '<button class="btn line" data-arotby="1" title="Turn it 1 degree to the right">↻ 1°</button>' + sizeBtns() +
      (s.id !== '_chest' ? '<button class="btn line" data-astr="1">📐 Straighten or tip back</button>' : '') +
      (s.id !== '_chest' ? '<button class="btn line" data-edit="' + esc(s.id) + '" data-goitems="1" title="Change its name, price, photos, size and story">✏️ Edit its details</button>' : '') +
      (s.id !== '_chest' && s.photos && s.photos.length ? '<button class="btn gold" data-gedit="' + esc(s.id) + '" title="Have Gemini edit this item\'s picture (like isolating it from the background), free in the Gemini app">✨ Edit picture with Gemini</button><button class="btn line" data-gpaste="' + esc(s.id) + '" title="Replace this item\'s picture (or add one) with a picture you copied, like one from Gemini">📋 Paste new picture</button>' : '') +
      (s.shelf && !unit ? '<button class="btn navy" data-aunit="' + s.id + '">Open shelves</button>' : '') +
      (s.dsp ? '<button class="btn gold" data-adsp="' + s.id + '">' + (s.dsp.f === 'own' ? 'Change its shelves' : 'Change grid or frame') + '</button>' : (s.shelf && !s.spots ? '<button class="btn gold" data-aown="' + s.id + '">📚 Fill its shelves</button>' : '')) +
      (s.id !== '_chest' && !s.dsp ? '<button class="btn gold" data-acut="' + s.id + '">' + (s.cut ? 'Redo cutout' : 'Make cutout') + '</button>' : '') +
      (s.on ? '<span class="small">Sitting on decor</span>' : '') +
      '<button class="btn red" data-aoff="' + s.id + '">Off the floor</button>';
    else b += '<span class="small"><b>📷 Drop a picture onto the ' + (unit ? 'shelves' : 'room') + ' (or paste one with Ctrl+V) to add a new item right there.</b> Tap a piece to select it. Tap a piece in the tray below (or drag it) to put it on the ' + (unit ? 'shelves' : 'floor') + '.</span>';
    return b + '<span class="arr-status" id="arrStatus">' + esc(status) + '</span></div>';
  }
  // Dec 19: a piece's center always stays inside the room (or the shelves), and its bottom never drops below the floor's edge.
  // Pieces dragged out before this existed are pulled back in the next time the room is opened, and saved.
  function inside(i, px, py) {
    var W = 100 * K(), half = Math.min(49, (i.ph || 10) / 2);
    return { px: +Math.max(0, Math.min(W, px)).toFixed(2), py: +Math.max(2, Math.min(100 - half, py)).toFixed(2) };
  }
  function rescue() {
    var moved = [], dec = false;
    placedHere().forEach(function (i) { var l = inside(i, i.px, i.py); if (l.px !== i.px || l.py !== i.py) { setPos(i, l); moved.push(i); } });
    if (!unit) decList().forEach(function (p) { var l = inside(p, p.px, p.py); if (l.px !== p.px || l.py !== p.py) { p.px = l.px; p.py = l.py; dec = true; } });
    moved.forEach(function (i) { save(i); }); if (dec) saveDec();
    return moved.length || dec;
  }
  function room0() { var key = floor + '|' + unit; if (key !== U.key) { U.key = key; U.stack = []; U.last = snap(); } } // a new room starts a fresh Undo list
  function draw() { room0(); var r = rescue(); $('main').innerHTML = view(); wire(); refreshStale(); if (r) setStatus('Moved pieces that were off the edge back into the room ✓'); }

  function selectPiece(id) {
    sel = id;
    document.querySelectorAll('#arrStage [data-ap]').forEach(function (x) {
      var on = x.dataset.ap === id; x.classList.toggle('sel', on);
      x.querySelectorAll(':scope>.h-rot,:scope>.h-size').forEach(function (h) { h.remove(); });
      if (on) x.insertAdjacentHTML('beforeend', handles());
    });
    var b = $('arrBar'); if (b) { b.outerHTML = barHtml(); wireBar(); }
  }

  /* ---------- undo (Dec 20) ----------
     The room's state after each saved change: its decor list (with signs and doorways) and where every item and the chest sit.
     Changes saved within a moment of each other (like the items riding on a moved shelf) undo together. */
  var U = { key: '', stack: [], last: null, at: 0, busy: false };
  function snap() {
    return JSON.stringify({ d: unit ? null : decList(), c: A.chestPos || null,
      i: A.items.map(function (x) { return [x.id, x.host || '', x.px, x.py, x.ph, x.rot, x.flip, x.pz, x.on || '']; }) });
  }
  function mark() {
    if (U.busy) return; var now = snap();
    if (U.last === null) { U.last = now; return; }
    if (now === U.last) return;
    if (Date.now() - U.at > 500) { U.stack.push(U.last); if (U.stack.length > 40) U.stack.shift(); }
    U.last = now; U.at = Date.now();
    var b = document.querySelector('[data-aundo]'); if (b) b.disabled = false;
  }
  function undo() {
    if (!U.stack.length) return setStatus('Nothing to undo.');
    var prev = JSON.parse(U.stack.pop()), jobs = [];
    U.busy = true; setStatus('Undoing…');
    if (prev.d && !unit) { A.decor = A.decor || {}; A.decor[floor] = prev.d; jobs.push(call('saveDecor', { floor: floor, list: prev.d, moved: [] })); }
    var was = {}; prev.i.forEach(function (r) { was[r[0]] = r; });
    A.items.forEach(function (x) {
      var r = was[x.id]; if (!r) return;
      var cur = [x.id, x.host || '', x.px, x.py, x.ph, x.rot, x.flip, x.pz, x.on || ''];
      if (JSON.stringify(cur) === JSON.stringify(r)) return;
      x.host = r[1]; x.px = r[2]; x.py = r[3]; x.ph = r[4]; x.rot = r[5]; x.flip = r[6]; x.pz = r[7]; x.on = r[8];
      jobs.push(r[1] ? call('place', { itemId: x.id, host: r[1], x: r[2], y: r[3], h: r[4], rot: r[5] || 0, flip: !!r[6], z: r[7] || 0, on: r[8] }) : call('unplace', { itemId: x.id }));
    });
    if (JSON.stringify(prev.c || null) !== JSON.stringify(A.chestPos || null)) {
      var c = prev.c; A.chestPos = c;
      jobs.push(c && c.host ? call('place', { itemId: '_chest', host: c.host, x: c.px, y: c.py, h: c.ph, rot: c.rot || 0, flip: !!c.flip, z: c.pz || 0, on: '' }) : call('unplace', { itemId: '_chest' }));
    }
    sel = ''; U.last = snap(); U.busy = false; draw();
    Promise.all(jobs).then(function () { setStatus('Undone ✓'); A.flat = A.flat || {}; A.flat[floor] = null; flatSoon(floor); }).catch(function (e) { setStatus(''); alertBox(e.message); });
  }
  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || e.shiftKey) return;
    var st = $('arrStage'); if (!st || !st.isConnected || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) || document.querySelector('dialog[open]')) return;
    e.preventDefault(); undo();
  });

  /* ---------- saving ---------- */
  function setStatus(t) { status = t; var el = $('arrStatus'); if (el) el.textContent = t; }
  function save(i) {
    if (isDec('dc:' + i.id) && decOf('dc:' + i.id) === i) return saveDec();
    var p = { itemId: i.id, host: i.host, x: i.px, y: i.py, h: i.ph, rot: i.rot || 0, flip: !!i.flip, z: i.pz || 0, on: i.on || '' };
    mark(); setStatus('Saving…');
    return call('place', p).then(function () { setStatus('Saved ✓'); }).catch(function (e) { setStatus(''); alertBox(e.message); });
  }
  function saveDec(moved) {
    mark(); setStatus('Saving…');
    var f = floor;
    return call('saveDecor', { floor: f, list: decList(), moved: moved || [] }).then(function () { setStatus('Saved ✓'); A.flat = A.flat || {}; A.flat[f] = null; flatSoon(f); }).catch(function (e) { setStatus(''); alertBox(e.message); });
  }
  function setPos(i, o) {
    Object.keys(o).forEach(function (k) { i[k] = o[k]; });
    if (i.id === '_chest') { A.chestPos = { host: i.host, px: i.px, py: i.py, ph: i.ph, rot: i.rot, flip: i.flip, pz: i.pz }; }
  }
  function defaultH(i) {
    if (unit) return 22;
    if (i.id === '_chest') return 18;
    var hIn = Number(i.h) || 0;
    if (hIn) return Math.max(5, Math.min(70, hIn / 110 * 100)); // the floor is roughly 9 feet tall
    return i.shelf ? 45 : 30;
  }
  function addTo(id, x, y, tapped) {
    var i = get(id); if (!i) return;
    var top = allZ().reduce(function (m, z) { return Math.max(m, z); }, 0);
    setPos(i, { host: host(), px: x, py: y, ph: defaultH(i), rot: 0, flip: false, pz: top + 1, on: '' });
    sel = id;
    if (unit) { draw(); shelfFit(i, tapped ? null : x, tapped ? null : y).then(function (p) { if (p) setPos(i, p); save(i).then(draw); draw(); }); return; }
    save(i).then(draw); draw();
  }

  /* ---------- sizing to the shelf (Dec 19) ----------
     On a display or a unit whose shelves were marked (Fill its shelves), an item added or moved to a shelf or cubby
     is sized to fit it and stands on its board. Tapped in the tray, it goes to the first open spot. */
  function unitDsp() { var u = unit ? itemOf(unit) : null; return u && u.dsp ? u.dsp : null; }
  function cellAt(C, x, y) {
    var best = -1, bd = 1e9;
    C.forEach(function (c, k) {
      var inX = Math.abs(x - c.cx) <= c.w / 2, inY = y >= c.base - c.h - 1 && y <= c.base + 1;
      var dd = inX && inY ? -1 : Math.hypot(x - c.cx, y - (c.base - c.h / 2));
      if (dd < bd) { bd = dd; best = k; }
    });
    return best;
  }
  // Placed pieces on this unit (except one), with their edges in % of the picture, from the screen.
  function boxesOn(except) {
    var st = $('arrStage'); if (!st) return [];
    var r0 = st.getBoundingClientRect();
    return [].slice.call(st.querySelectorAll(':scope > [data-ap]')).filter(function (el) { return el.dataset.ap !== except; }).map(function (el) {
      var r = el.getBoundingClientRect(); return { l: (r.left - r0.left) / r0.width * 100, r: (r.right - r0.left) / r0.width * 100, cy: ((r.top + r.bottom) / 2 - r0.top) / r0.height * 100, cx: ((r.left + r.right) / 2 - r0.left) / r0.width * 100 };
    });
  }
  function shelfFit(i, x, y) {
    var d = unitDsp(); if (!d) return Promise.resolve(null);
    return Displays.aspect(Floor.pic(i)).then(function (ar) {
      var C = Displays.cells(d), F = Displays.frameOf(d), rows = Displays.isRows(d), B = boxesOn(i.id), k;
      if (!C.length) return null;
      var size = function (c) { var ph = c.h * (rows ? 0.86 : 0.88), w = ph * ar / F.ar, wmax = c.w * (rows ? 0.98 : 0.86); if (w > wmax) { w = wmax; ph = w * F.ar / ar; } return { ph: ph, w: w }; };
      var inCell = function (b, c) { return Math.abs(b.cx - c.cx) <= c.w / 2 && b.cy >= c.base - c.h - 1 && b.cy <= c.base + 1; };
      if (x === null) { // tapped: the first cubby with nothing in it, or the first shelf with room left
        for (k = 0; k < C.length; k++) {
          var c = C[k], z = size(c), mine = B.filter(function (b) { return inCell(b, c); });
          if (!rows) { if (!mine.length) break; continue; }
          var x0 = c.cx - c.w / 2 + 0.6, edge = mine.reduce(function (m, b) { return Math.max(m, b.r); }, x0);
          if (edge + 0.35 + z.w <= c.cx + c.w / 2 - 0.6) { x = edge + 0.35 + z.w / 2; break; }
        }
        if (k >= C.length) k = 0;
        if (x === null) x = C[k].cx;
      } else k = cellAt(C, x, y);
      var cc = C[k], s2 = size(cc), half = s2.w / 2, lo = cc.cx - cc.w / 2 + half + 0.3, hi = cc.cx + cc.w / 2 - half - 0.3;
      var px = rows ? Math.max(lo, Math.min(hi, x)) : cc.cx;
      return { px: +px.toFixed(2), py: +(cc.base - s2.ph / 2).toFixed(2), ph: +s2.ph.toFixed(2), rot: 0 };
    });
  }
  function addDecor(k, x, y) {
    var d = lib()[k]; if (!d) return;
    var p = { id: Decor.newId(), src: d.src, px: x, py: y, ph: d.ph || 25, rot: 0, flip: false, pz: -1, use: !!d.use, surf: d.surf || 10 };
    decList().push(p); sel = 'dc:' + p.id; A._decOpen = true; saveDec(); draw();
  }

  /* ---------- items sitting on decor ---------- */
  function elRect(id) { var el = document.querySelector('#arrStage [data-ap="' + id + '"]'); return el ? el.getBoundingClientRect() : null; }
  // After an item is dropped on the floor: if its foot lands on a usable decor piece, it snaps onto that piece's top.
  function snapOnto(i) {
    if (unit || isDec(i.id)) return;
    var r = elRect(i.id), st = stageRect(); if (!r) return;
    var footX = r.left + r.width / 2, footY = r.bottom, hit = null;
    decList().filter(function (d) { return d.use; }).sort(function (a, b) { return (b.pz || 0) - (a.pz || 0); }).forEach(function (d) {
      if (hit) return; var dr = elRect('dc:' + d.id); if (!dr) return;
      var top = dr.top + dr.height * Decor.surf(d) / 100;
      if (footX > dr.left && footX < dr.right && footY > dr.top - dr.height * 0.15 && footY < dr.bottom) hit = { d: d, y: top };
    });
    if (hit && i.id === '_chest') { setPos(i, { py: +(i.py + (hit.y - footY) / st.height * 100).toFixed(2), pz: Math.max(i.pz || 0, (hit.d.pz || 0) + 1) }); return; }
    if (hit) { setPos(i, { on: hit.d.id, py: +(i.py + (hit.y - footY) / st.height * 100).toFixed(2), pz: Math.max(i.pz || 0, (hit.d.pz || 0) + 1) }); }
    else if (i.on && i.id !== '_chest') setPos(i, { on: '' });
  }
  function riders(d) { return A.items.filter(function (x) { return x.on === d.id && x.host === 'F:' + floor; }); }

  /* ---------- add a picture by dropping or pasting it (Dec 19) ----------
     Drop picture files onto the room (or the shelves), or paste one with Ctrl+V: each becomes a new draft item in this room,
     placed right where it was dropped, selected so its name and price can be typed in the bar. Its cutout is made in the background. */
  var quickT = {};
  function wireAdd(st) {
    var pan = $('arrPan') || st, over = function (on) { st.classList.toggle('filedrop', on); };
    var hasFiles = function (e) { return e.dataTransfer && [].slice.call(e.dataTransfer.types || []).indexOf('Files') >= 0; };
    pan.ondragover = function (e) { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; over(true); };
    pan.ondragleave = function (e) { if (!pan.contains(e.relatedTarget)) over(false); };
    pan.ondrop = function (e) {
      if (!hasFiles(e)) return; e.preventDefault(); over(false);
      var files = [].slice.call(e.dataTransfer.files).filter(function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name); });
      if (!files.length) return setStatus('That wasn\'t a picture.');
      var r = stageRect(), x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / r.height * 100;
      files.forEach(function (f, n) { (dropMode() === 'decor' && !unit ? addDecorPicture : addPicture)(f, Math.max(2, Math.min(98, x + n * 4)) * K(), Math.max(5, Math.min(95, y))); });
    };
    wireBar();
  }
  // The bar's typing boxes (sign wording, decor name, item name/price); wired again whenever the bar is redrawn.
  function wireBar() {
    // Dec 20: your own decor picture's name: saves as you type, on every copy in every room
    var dn = document.querySelector('[data-adecname]');
    if (dn) dn.oninput = function () { var p = get(sel); if (!p || !Decor.custom(p.src)) return; var old = p.src, nw = Decor.customSrc(old, dn.value.trim() || 'My decor'), fl = [];
      Object.keys(A.decor || {}).forEach(function (f) { var hit = false; (Array.isArray(A.decor[f]) ? A.decor[f] : []).forEach(function (x) { if (x.src === old) { x.src = nw; hit = true; } }); if (hit && f !== floor) fl.push(f); });
      clearTimeout(quickT.dn); setStatus('Saving…'); quickT.dn = setTimeout(function () { saveDec(); fl.forEach(function (f) { call('saveDecor', { floor: f, list: A.decor[f], moved: [] }); }); }, 700); };
    // Dec 20: a sign's wording: saves as you type (Enter makes a second line)
    var lw = document.querySelector('[data-alblw]');
    if (lw) lw.oninput = function () { var p = get(sel); if (!p || !Decor.isLabel(p)) return; var inf = Decor.lblInfo(p, A.items), v = lw.value.replace(/\r/g, '').trim();
      p.src = Decor.lblSrc(Decor.lblParts(p).t, v === inf.def ? '' : v);
      var el = document.querySelector('[data-ap="dc:' + p.id + '"]'); if (el) { var t = document.createElement('div'); t.innerHTML = Decor.lblHtml(p, true, K(), A.items); el.replaceChild(t.firstElementChild.firstElementChild, el.querySelector('svg')); }
      clearTimeout(quickT.lbl); setStatus('Saving…'); quickT.lbl = setTimeout(function () { saveDec(); }, 700); };
    // quick name / price in the bar: saves as you type
    [].slice.call(document.querySelectorAll('[data-qname],[data-qprice]')).forEach(function (inp) {
      inp.oninput = function () {
        var id = inp.dataset.qname || inp.dataset.qprice, k = inp.dataset.qname ? 'name' : 'price', v = inp.value.trim(), i = itemOf(id); if (!i) return;
        if (k === 'name' && !v) return;
        i[k] = k === 'price' ? (Number(v.replace(/[^0-9.]/g, '')) || '') : v;
        clearTimeout(quickT[id + k]); setStatus('Saving…');
        quickT[id + k] = setTimeout(function () { var a = { id: id }; a[k] = i[k]; call('updateItem', a).then(function () { setStatus('Saved ✓'); }).catch(function (er) { setStatus(''); alertBox(er.message); }); }, 700);
      };
      inp.onkeydown = function (e) { if (e.key === 'Enter') inp.blur(); };
    });
  }
  // Ctrl+V with a picture on the clipboard while a room is open: added in the middle of what's on screen.
  document.addEventListener('paste', function (e) {
    var st = $('arrStage'); if (!st || !st.isConnected || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) || document.querySelector('dialog[open]')) return;
    var f = [].slice.call((e.clipboardData || {}).items || []).filter(function (it) { return it.kind === 'file' && /^image\//.test(it.type); }).map(function (it) { return it.getAsFile(); })[0];
    if (!f) return; e.preventDefault();
    var pan = $('arrPan'), r = stageRect(), vx = !unit && pan ? (pan.scrollLeft + pan.clientWidth / 2) / r.width * 100 : 50;
    (dropMode() === 'decor' && !unit ? addDecorPicture : addPicture)(f, Math.max(5, Math.min(95, vx)) * K(), unit ? 50 : 60);
  });
  function nameFrom(fn) {
    var n = String(fn || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    return !n || /^(img|pxl|dsc|dscn|mvimg|photo|image|screenshot|scan|pasted|20\d\d)\b/i.test(n) || /^\d+$/.test(n) || /^[a-f0-9 ]{16,}$/i.test(n) ? 'New item' : n.charAt(0).toUpperCase() + n.slice(1);
  }
  /* Dec 20: a picture dropped or pasted while "Dropped pictures become: Decor" is on becomes reusable room decor, not an item.
     Its background is cut away first (unless it's already see-through), then it joins the decor list for every room. */
  function addDecorPicture(file, x, y) {
    var st = $('arrStage'); if (!st) return;
    var ph = document.createElement('div'); ph.className = 'ap adding'; ph.setAttribute('style', Floor.posStyle({ px: x, py: y, ph: 25 }, 5, K()));
    ph.innerHTML = '<img src="' + URL.createObjectURL(file) + '" alt=""><span class="apwarn">Cutting out…</span>'; st.appendChild(ph);
    setStatus('Adding your decor picture (cutting out its background)…');
    var name = nameFrom(file.name); if (name === 'New item') name = 'My decor';
    shrink(file).then(function (sh) { return sh.alpha ? sh.data : Cutout.auto(sh.data); })
      .then(function (data) { return call('upload', { images: [{ name: 'decor-' + Date.now() + (data.indexOf('image/webp') > 0 ? '.webp' : '.png'), data: data }] }); })
      .then(function (u) {
        var top = allZ().reduce(function (m, z) { return Math.max(m, z); }, 0);
        var p = { id: Decor.newId(), src: Decor.customSrc(u.urls[0], name), px: +x.toFixed(2), py: +y.toFixed(2), ph: 25, rot: 0, flip: false, pz: top + 1, use: false, surf: 10 };
        var l = inside(p, p.px, p.py); p.px = l.px; p.py = l.py;
        decList().push(p); sel = 'dc:' + p.id; ph.remove(); A._decOpen = true;
        return saveDec().then(function () { draw(); setStatus('Added as decor ✓ Give it a name above. It\'s in the decor list for every room now.'); var n = document.querySelector('[data-adecname]'); if (n) { n.focus(); n.select(); } });
      })
      .catch(function (e) { ph.remove(); setStatus(''); alertBox('The decor picture could not be added: ' + e.message); });
  }
  function addPicture(file, x, y) {
    var st = $('arrStage'); if (!st) return;
    var u0 = unit ? itemOf(unit) : null, fi = Sale.floorInfo(floor), room = u0 ? u0.room : (fi && fi[2][0]);
    if (!room) return alertBox('Open a room first.');
    // show it right away where it was dropped; the saving happens behind it
    var ph = document.createElement('div'); ph.className = 'ap adding'; ph.setAttribute('style', Floor.posStyle({ px: x, py: y, ph: unit ? 22 : 30 }, 5, K()));
    ph.innerHTML = '<img src="' + URL.createObjectURL(file) + '" alt=""><span class="apwarn">Adding…</span>'; st.appendChild(ph);
    setStatus('Adding the picture…');
    var data, url, id, alpha = false;
    shrink(file).then(function (sh) { data = sh.data; alpha = !!sh.alpha; return call('upload', { images: [{ name: sh.name, data: sh.data }] }); })
      .then(function (r) { url = r.urls[0]; return call('addItem', { kind: 'item', room: room, name: nameFrom(file.name), photos: [url], labels: ['Front'], draft: true, cut: alpha ? url : '' }); })
      .then(function (r) { id = r.id; return reload(); })
      .then(function () {
        var i = itemOf(id); if (!i) throw new Error('The new item could not be found.');
        var top = allZ().reduce(function (m, z) { return Math.max(m, z); }, 0);
        setPos(i, { host: host(), px: +x.toFixed(2), py: +y.toFixed(2), ph: unit ? 22 : 30, rot: 0, flip: false, pz: top + 1, on: '' });
        return (unit ? shelfFit(i, x, y) : Promise.resolve(null)).then(function (p) { if (p) setPos(i, p); var l = inside(i, i.px, i.py); setPos(i, l); return save(i); });
      })
      .then(function () {
        sel = id; ph.remove(); draw(); setStatus('Added as a draft ✓ Type its name and price above.');
        var q = document.querySelector('[data-qname="' + id + '"]'); if (q) { q.focus(); q.select(); }
        if (!unit) setTimeout(function () { var i = itemOf(id); if (i) { snapOnto(i); save(i); } }, 80);
        if (!alpha) CutQ.add([{ id: id, src: url, local: data }]);
      })
      .catch(function (e) { ph.remove(); setStatus(''); alertBox('The picture could not be added: ' + e.message); });
  }

  /* ---------- pointer handling ---------- */
  function stageRect() { return $('arrStage').getBoundingClientRect(); }
  function wire() {
    var st = $('arrStage'); if (!st) return;
    wireAdd(st);
    st.onpointerdown = function (e) {
      var hnd = e.target.closest('[data-h]'), el = e.target.closest('[data-ap]');
      if (!el || el.classList.contains('kid')) { if (sel) selectPiece(''); return; }
      var id = el.dataset.ap, i = get(id); if (!i) return;
      e.preventDefault();
      if (sel !== id) selectPiece(id);
      var r = stageRect(), pr = el.getBoundingClientRect(), cx = pr.left + pr.width / 2, cy = pr.top + pr.height / 2;
      drag = { id: id, mode: hnd ? hnd.dataset.h : 'move', sx: e.clientX, sy: e.clientY, px: i.px, py: i.py, ph: i.ph, rot: i.rot || 0, r: r, cx: cx, cy: cy,
        d0: Math.hypot(e.clientX - cx, e.clientY - cy) || 1, el: el, moved: false, cell: unitDsp() ? cellAt(Displays.cells(unitDsp()), i.px, i.py) : -1,
        rid: isDec(id) ? riders(i).map(function (x) { return { i: x, px: x.px, py: x.py, el: document.querySelector('#arrStage [data-ap="' + x.id + '"]') }; }) : [] };
      try { st.setPointerCapture(e.pointerId); } catch (x) {}
      if (!isDec(id) && !unit && !hnd) st.classList.add('dragging');
    };
    st.onpointermove = function (e) {
      if (!drag) return;
      var i = get(drag.id), d = drag, dx = e.clientX - d.sx, dy = e.clientY - d.sy;
      if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
      if (d.mode === 'move') {
        var kk = K(), mx = dx / d.r.width * 100 * kk, my = dy / d.r.height * 100;
        var lim = inside(i, d.px + mx, d.py + my); setPos(i, { px: lim.px, py: lim.py });
        d.rid.forEach(function (r) { setPos(r.i, { px: +(r.px + mx).toFixed(2), py: +(r.py + my).toFixed(2) }); if (r.el) r.el.setAttribute('style', Floor.posStyle(r.i, 0, K())); });
      }
      else if (d.mode === 'size') setPos(i, { ph: +Math.max(1, d.ph * Math.hypot(e.clientX - d.cx, e.clientY - d.cy) / d.d0).toFixed(2) });
      else if (d.mode === 'rot') {
        var a = Math.atan2(e.clientY - d.cy, e.clientX - d.cx) * 180 / Math.PI + 90;
        if (!e.shiftKey) { var sn = Math.round(a / 45) * 45; if (Math.abs(a - sn) < 5) a = sn; }
        a = ((a % 360) + 540) % 360 - 180; setPos(i, { rot: +a.toFixed(1) });
      }
      d.el.setAttribute('style', Floor.posStyle(i, 0, K()));
    };
    var end = function () {
      st.classList.remove('dragging');
      if (!drag) return;
      var d = drag, i = get(d.id); drag = null;
      if (!d.moved) return;
      if (isDec(d.id)) saveDec(d.rid.map(function (r) { return { id: r.i.id, px: r.i.px, py: r.i.py }; }));
      else if (d.mode === 'move' && unitDsp() && cellAt(Displays.cells(unitDsp()), i.px, i.py) !== d.cell) {
        shelfFit(i, i.px, i.py).then(function (p) { if (p) { setPos(i, p); d.el.setAttribute('style', Floor.posStyle(i, 0, K())); } save(i); var b = $('arrBar'); if (b) { b.outerHTML = barHtml(); wireBar(); } });
      }
      else { if (d.mode === 'move') { snapOnto(i); d.el.setAttribute('style', Floor.posStyle(i, 0, K())); } save(i); var b = $('arrBar'); if (b) { b.outerHTML = barHtml(); wireBar(); } }
      var rb = document.querySelector('[data-arot0]'); if (rb) rb.textContent = Math.round(i.rot || 0) + '° · Level';
    };
    st.onpointerup = end; st.onpointercancel = end;
    st.ondblclick = function (e) { var el = e.target.closest('[data-ap]'); var i = el && get(el.dataset.ap); if (i && i.shelf && !unit) { unit = i.id; sel = ''; draw(); } };
    // trays: tap to add in the middle, or drag onto the stage
    document.querySelectorAll('.arr-ti').forEach(function (t) {
      t.onpointerdown = function (e) {
        e.preventDefault();
        var id = t.dataset.at, dk = t.dataset.adec, sx = e.clientX, sy = e.clientY, gh = null;
        var mv = function (ev) {
          if (!gh && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 6) { gh = document.createElement('div'); gh.className = 'arr-ghost'; var im = t.querySelector('img'); if (im) gh.appendChild(im.cloneNode()); document.body.appendChild(gh); var sg = $('arrStage'); if (sg && dk === undefined) sg.classList.add('dragging'); }
          if (gh) { gh.style.left = ev.clientX + 'px'; gh.style.top = ev.clientY + 'px'; }
        };
        var up = function (ev) {
          removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
          if (gh) gh.remove(); var sg2 = $('arrStage'); if (sg2) sg2.classList.remove('dragging');
          var r = stageRect(), tap = false, go = function (x, y) { x = x * K(); if (dk !== undefined) addDecor(+dk, x, y); else addTo(id, x, y, tap); };
          if (!gh) { tap = true; var pan = $('arrPan'), vx = !unit && pan ? (pan.scrollLeft + pan.clientWidth / 2) / r.width * 100 : 50; go(Math.min(90, Math.max(10, vx)), unit ? 50 : 55); }
          else if (ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom) {
            go((ev.clientX - r.left) / r.width * 100, (ev.clientY - r.top) / r.height * 100);
            if (dk === undefined) setTimeout(function () { var i = get(id); if (i && !unit) { snapOnto(i); save(i).then(draw); } }, 60);
          }
        };
        addEventListener('pointermove', mv); addEventListener('pointerup', up);
      };
    });
    if (unit) { var bg = $('arrBg'); var fit = function () { st.style.width = bg.offsetWidth + 'px'; }; if (bg.complete) fit(); else bg.onload = fit; }
    var ds = document.querySelector('.arr-decset'); if (ds) ds.ontoggle = function () { A._decOpen = ds.open; };
  }

  /* ---------- buttons ---------- */
  function click(d) {
    var i = sel ? get(sel) : null;
    if (d.afloor) { floor = d.afloor; unit = ''; sel = ''; status = ''; draw(); return true; }
    if (d.aback) { unit = ''; sel = ''; draw(); return true; }
    if (d.aunit) { unit = d.aunit; sel = ''; draw(); return true; }
    if (d.aflip && i) { setPos(i, { flip: !i.flip }); save(i); draw(); return true; }
    if (d.az && i) {
      var L = allZ(), me = i.pz || 0, k = L.indexOf(me); if (k >= 0) L.splice(k, 1);
      setPos(i, { pz: Number(d.az) > 0 ? (L.length ? Math.max.apply(null, L) + 1 : 1) : (L.length ? Math.min.apply(null, L) - 1 : 0) });
      save(i); draw(); return true;
    }
    if (d.arot0 && i) { setPos(i, { rot: 0 }); save(i); draw(); return true; }
    // Dec 19: nudge the turn 1 degree at a time (the round handle is hard to fine-tune)
    if (d.arotby && i) { var nr = Math.round((i.rot || 0) + Number(d.arotby)); nr = ((nr % 360) + 540) % 360 - 180; setPos(i, { rot: nr }); save(i); draw(); return true; }
    if (d.alblreset && i && Decor.isLabel(i)) { i.src = Decor.lblSrc(Decor.lblParts(i).t, ''); saveDec(); draw(); return true; }
    if (d.ause && i && isDec(sel)) { i.use = !i.use; if (!i.use) riders(i).forEach(function (x) { x.on = ''; save(x); }); saveDec(); draw(); return true; }
    if (d.adecdel && i && isDec(sel)) {
      var L2 = decList(), auto = Decor.isLabel(i) && !Decor.lblInfo(i, A.items).free, mine = !Decor.isLabel(i) && Decor.custom(i.src) && copiesOf(i.src) <= 1;
      riders(i).forEach(function (x) { x.on = ''; });
      // Dec 20: a removed room sign or doorway is kept out of sight so it doesn't come back by itself; the last copy of
      // your own decor picture is kept out of sight too, so it stays in the decor list for later.
      if (auto || Decor.isDoor(i) || mine) i.id = ('pk' + i.id).slice(0, 24); else L2.splice(L2.indexOf(i), 1);
      sel = ''; saveDec(); draw(); setStatus('Removed ✓ (Undo brings it back)'); return true;
    }
    if (d.aundo) { undo(); return true; }
    if (d.adrop) { try { localStorage.setItem('arr_dropmode', d.adrop); } catch (e) {} var bb = $('arrBar'); if (bb) { bb.outerHTML = barHtml(); wireBar(); } return true; }
    if (d.asize && i) {
      var f2 = Number(d.asize) > 0 ? 1.06 : 1 / 1.06; setPos(i, { ph: +Math.max(0.5, Math.min(300, (i.ph || 10) * f2)).toFixed(2) });
      var el2 = document.querySelector('#arrStage [data-ap="' + sel + '"]'); if (el2) el2.setAttribute('style', Floor.posStyle(i, 0, K()));
      clearTimeout(quickT.size); quickT.size = setTimeout(function () { save(i); }, 450); return true;
    }
    if (d.adup && i && isDec(sel)) {
      var cp = {}; for (var q in i) cp[q] = i[q];
      cp.id = Decor.newId(); cp.px = +Math.min(100 * K() - 1, i.px + 6).toFixed(2); cp.pz = (i.pz || 0) + 1;
      if (Decor.isLabel(i)) { var inf = Decor.lblInfo(i, A.items); cp.src = Decor.lblSrc('f:' + (inf.kind === 'shop' ? 's' : 'c') + cp.id, Decor.words(i, A.items)); }
      decList().push(cp); sel = 'dc:' + cp.id; saveDec(); draw(); return true;
    }
    if (d.asignnew) {
      var pan = $('arrPan'), r0 = stageRect(), vx = pan ? (pan.scrollLeft + pan.clientWidth / 2) / r0.width * 100 : 50;
      var sg = { id: Decor.newId(), src: '', px: +(Math.max(5, Math.min(95, vx)) * K()).toFixed(2), py: 30, ph: 8, rot: 0, flip: false, pz: 900, use: false, surf: 0 };
      sg.src = Decor.lblSrc('f:c' + sg.id, 'New sign'); decList().push(sg); sel = 'dc:' + sg.id; saveDec(); draw();
      var ta = document.querySelector('[data-alblw]'); if (ta) { ta.focus(); ta.select(); } return true;
    }
    if (d.adecreset) {
      if (!confirm('Put the plants, platforms, stools, rugs and shelves in this room back the way they started? Items stay where they are.')) return true;
      setStatus('Saving…'); call('resetDecor', { floor: floor }).then(function () { A.decor[floor] = Decor.defaults(floor); if (A.flat) A.flat[floor] = null; A.items.forEach(function (x) { if (x.host === 'F:' + floor) x.on = ''; }); sel = ''; status = 'Saved ✓'; draw(); if (nOf() > 1) flatSoon(floor); }).catch(function (e) { alertBox(e.message); });
      return true;
    }
    if (d.astr && i) { straighten(i); return true; }
    if (d.awid) { setWidth(nOf() + Number(d.awid)); return true; }
    if (d.adsp) { Build.open({ display: d.adsp }); return true; }
    if (d.adspnew) { Build.open({ floor: floor }); return true; }
    if (d.aown) { Build.open({ unit: d.aown }); return true; }
    if (d.aoff) {
      var it = get(d.aoff); setStatus('Saving…');
      if (d.aoff === '_chest') A.chestPos = null; else { it.host = ''; it.on = ''; } mark();
      call('unplace', { itemId: d.aoff }).then(function () { sel = ''; status = 'Saved ✓'; draw(); }).catch(function (e) { alertBox(e.message); });
      return true;
    }
    if (d.acut) { Cutout.open(d.acut, function (url) { var x = itemOf(d.acut); if (x) x.cut = url; if (tab === 'floors') draw(); else render(); }); return true; }
    return false;
  }
  // Room width: + adds one more stretch of plain wall in the middle; everything to its right moves over.
  function setWidth(n) {
    var sl = Sale.slice(floor), w = sl[1] - sl[0], old = nOf(); n = Math.max(1, Math.min(Sale.MAXW, n)); if (n === old) return;
    var cut = sl[1] + (old - 1) * w - 0.001, shift = (n - old) * w;
    if (n < old) { var lo = sl[1] + (n - 1) * w, hi = sl[1] + (old - 1) * w, busy = decList().filter(function (p) { return Decor.shown(p) && p.px > lo && p.px < hi; });
      if (busy.length) return alertBox('Move the decor out of the last section first (like the ' + decName(busy[0]).toLowerCase() + ').'); }
    var list = decList().map(function (p) { var o = {}; for (var q in p) o[q] = p[q]; if (o.px >= cut) o.px = Math.round((o.px + shift) * 100) / 100; return o; });
    setStatus('Saving…'); var f = floor;
    call('setWidth', { floor: f, n: n, list: list }).then(function () { return reload(); }).then(function () { setStatus('Saved ✓'); sel = ''; draw(); flatSoon(f); }).catch(function (e) { setStatus(''); alertBox(e.message); });
  }
  // One picture per room for phones: the backdrop and decor flattened into a single JPG, saved after changes settle.
  function flatSoon(f) { clearTimeout(flatT); flatMsg = 'Updating the phone picture…'; var m = $('arrFlat'); if (m) m.textContent = flatMsg; flatT = setTimeout(function () { flatten(f); }, 2500); }
  function loadImg(src) { return new Promise(function (res, rej) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { res(im); }; im.onerror = rej; im.src = src; }); }
  // Dec 19: bump FLAT_REV when shared decor pictures are cleaned up, so each room's phone/flat picture is made again.
  var FLAT_REV = 4, staleDone = false;
  function flatSig(f) { var n = Math.max(1, (A.floorN || {})[f] || 1); return n + ':' + Decor.list(f, A.decor && Array.isArray(A.decor[f]) ? A.decor : null).filter(Decor.shown).length + ':r' + FLAT_REV; }
  function refreshStale() {
    if (staleDone || !A.flat) return; staleDone = true;
    Object.keys(A.flat).filter(function (f) { return A.flat[f] && A.flat[f].url && A.flat[f].sig !== flatSig(f); })
      .reduce(function (p, f) { return p.then(function () { return flatten(f); }); }, Promise.resolve());
  }
  function flatten(f) {
    var n = Math.max(1, (A.floorN || {})[f] || 1), k = Floor.kOf(f, n), ea = Floor.emptyArt(f), list = Decor.list(f, A.decor && Array.isArray(A.decor[f]) ? A.decor : null).filter(function (p) { return !Decor.isLabel(p) && Decor.shown(p); }).sort(function (a, b) { return (a.pz || 0) - (b.pz || 0); });
    var H = 640, W = Math.round(H * ea.ar * k); if (W > 14000) { H = Math.round(H * 14000 / W); W = 14000; }
    var sl = Sale.slice(f), T = Sale.roomTotal(f, n);
    return Promise.all([loadImg(ea.src)].concat(list.map(function (p) { return loadImg(Decor.url(p.src)); }))).then(function (ims) {
      var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'), bg = ims[0], bw = bg.naturalWidth, bh = bg.naturalHeight;
      var parts = [[0, 0, sl[0]]], x = sl[0]; for (var i = 0; i < n; i++) { parts.push([x, sl[0], sl[1]]); x += sl[1] - sl[0]; } parts.push([x, sl[1], 100]);
      parts.forEach(function (p) { g.drawImage(bg, p[1] / 100 * bw, 0, (p[2] - p[1]) / 100 * bw, bh, p[0] / T * W, 0, (p[2] - p[1]) / T * W + 1, H); });
      list.forEach(function (p, j) {
        var im = ims[j + 1], h = p.ph / 100 * H, w = h * im.naturalWidth / im.naturalHeight;
        g.save(); g.translate(p.px / k / 100 * W, p.py / 100 * H); g.rotate((p.rot || 0) * Math.PI / 180); if (p.flip) g.scale(-1, 1); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
      });
      var data = c.toDataURL('image/jpeg', 0.84);
      return call('upload', { images: [{ name: 'room-' + f + '.jpg', data: data }] }).then(function (u) { var sg = flatSig(f); return call('setFlat', { floor: f, url: u.urls[0], sig: sg }).then(function () { A.flat = A.flat || {}; A.flat[f] = { url: u.urls[0], sig: sg }; }); });
    }).then(function () { flatMsg = 'Phone picture updated ✓'; }).catch(function () { flatMsg = 'Phones show the pieces one by one for this room (a picture could not be flattened).'; })
      .then(function () { var m = $('arrFlat'); if (m && f === floor) m.textContent = flatMsg; });
  }
  // Straighten the selected piece's picture (its cutout if it has one, otherwise its main photo).
  function straighten(i) {
    var dec = isDec(sel), src = dec ? i.src : (i.cut || i.photos[0]), isCut = dec || !!i.cut;
    if (!src) return alertBox('This piece has no picture yet.');
    Straighten.open(src, function (data) {
      setStatus('Saving…');
      call('upload', { images: [{ name: (dec ? 'decor-' : 'straight-' + i.id) + (data.indexOf('image/jpeg') > 0 ? '.jpg' : data.indexOf('image/webp') > 0 ? '.webp' : '.png'), data: data }] }).then(function (u) {
        var url = u.urls[0];
        if (dec) { i.src = url; return saveDec(); }
        if (isCut) { i.cut = url; return call('updateItem', { id: i.id, cut: url }); }
        var ph = i.photos.slice(); ph[0] = url; i.photos = ph; return call('updateItem', { id: i.id, photos: ph });
      }).then(function () { setStatus('Saved ✓'); draw(); }).catch(function (e) { setStatus(''); alertBox(e.message); });
    }, { title: dec ? decName(i) : '#' + i.id + ' ' + i.name, cut: isCut });
  }
  function openFor(id) { var i = itemOf(id); if (!i) return; floor = Sale.spotFloor(i, itemOf) || floor; unit = i.host && i.host.indexOf('F:') !== 0 ? i.host : ''; sel = i.host ? id : ''; }
  function setFloor(k) { if (Sale.floorInfo(k)) { floor = k; unit = ''; sel = ''; } }
  function openUnit(id) { var i = itemOf(id); if (!i) return; floor = Sale.spotFloor(i, itemOf) || floor; unit = id; sel = ''; }
  return { view: view, wire: wire, draw: draw, click: click, openFor: openFor, setFloor: setFloor, openUnit: openUnit, floor: function () { return floor; } };
})();
