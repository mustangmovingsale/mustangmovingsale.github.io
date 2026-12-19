/* Build a display (Part 4, Dec 18): pick a painted empty frame, type a grid (like 5x8 or 13x2),
   and each item's cutout is placed in its own cell. The whole display then sits on the room's sales floor
   as one piece that can be moved, turned and resized while full. Uses globals from admin.html. */
var Build = (function () {
  var own = null, dlg = null, o = {}, fr = 'cubby', cols = 6, rows = 3, picks = [], coll = '', mode = '', typed = false;

  function el(h) { var d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; }
  function ensure() {
    if (dlg) return;
    dlg = el('<dialog class="cutdlg bdlg"><div class="cut-hd"><b id="bTitle">Build a display</b><button class="btn line" data-bx="1">Close</button></div><div class="b-body" id="bBody"></div></dialog>');
    document.body.appendChild(dlg);
    dlg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
      if (d.bx) dlg.close();
      else if (d.bfr) { fr = d.bfr; mode = ''; typed = false; draw(); }
      else if (d.bfit) { typed = false; prev(); }
      else if (d.bmode) { mode = d.bmode; draw(); }
      else if (d.bgo) go();
      else if (d.bnocut) noCuts();
    });
  }
  // Dec 19: a new display can hold items picked one by one ("__pick") or start empty ("__empty").
  var PICK = '__pick', EMPTY = '__empty';
  function floorKey() { return o.floor || (o.display && Sale.floorOf((itemOf(o.display) || {}).room)) || ''; }
  function roomItems() { var fl = floorKey(); return A.items.filter(function (i) { return i.kind === 'item' && !i.shelf && !i.copyOf && i.status !== 'Hidden' && i.status !== 'Sold' && (!fl || Sale.floorOf(i.room) === fl); }).sort(function (a, b) { return String(a.id).localeCompare(String(b.id), undefined, { numeric: true }); }); }
  function itemsFor() {
    if (coll === EMPTY) return [];
    if (coll === PICK) return picks.map(itemOf).filter(Boolean);
    if (o.items && !coll) return o.items.map(itemOf).filter(Boolean);
    return A.items.filter(function (i) { return coll && i.collection === coll && i.kind === 'item' && i.status !== 'Hidden'; });
  }
  function open(opts) {
    ensure(); o = opts || {}; coll = ''; typed = false; picks = [];
    var u = o.display ? itemOf(o.display) : null;
    mode = ''; own = null;
    if (o.unit) { var un = itemOf(o.unit); own = { src: Floor.pic(un), ar: 0, in: [8, 8, 92, 92] }; fr = 'own'; rows = 5; mode = 'rows'; u = null; o.display = o.unit; }
    if (u && u.dsp && u.dsp.f === 'own') own = { src: u.dsp.src, ar: u.dsp.ar, in: u.dsp.in.slice() };
    if (u && u.dsp) { fr = u.dsp.f; cols = u.dsp.c; rows = u.dsp.r; mode = u.dsp.m || ''; typed = true; }
    else if (o.items) { var n = o.items.length; cols = Math.min(8, Math.ceil(Math.sqrt(n * 1.6))); rows = Math.ceil(n / cols); coll = ''; }
    else if (!own) { var c = collections(); coll = c[0] || PICK; }
    draw(); dlg.showModal();
  }
  function collections() {
    var fl = o.floor || (o.display && Sale.floorOf((itemOf(o.display) || {}).room)), seen = {};
    A.items.forEach(function (i) { if (i.collection && i.kind === 'item' && (own || !fl || Sale.floorOf(i.room) === fl)) seen[i.collection] = (seen[i.collection] || 0) + 1; });
    return Object.keys(seen).sort();
  }
  function draw() {
    var u = o.display ? itemOf(o.display) : null, L = itemsFor(), cells = cols * rows, C = collections();
    document.getElementById('bTitle').textContent = own ? 'Fill its shelves: #' + u.id + ' ' + u.name : u ? 'Change display: #' + u.id + ' ' + u.name : 'Build a display';
    var h = '<div class="b-grid"><div>' + (own ? '<span class="lbl">1. Mark the inside of its shelves</span><p class="small" style="margin:0">Drag the two round corners in the preview so the dashed box covers the inside of the shelves: top of the top shelf space to the bottom shelf.</p>'
      : '<span class="lbl">1. Pick a frame</span><div class="b-frames">' + Displays.FRAMES().map(function (f) {
      return '<button class="b-fr' + (f.id === fr ? ' on' : '') + '" data-bfr="' + f.id + '"><img src="' + esc(f.src) + '" alt=""><span>' + esc(f.name) + '</span></button>'; }).join('') + '</div>') +
      '<span class="lbl" style="margin-top:12px">2. How things sit</span><div class="row" style="margin-top:0">' +
        '<button class="btn ' + (rowsMode() ? 'line' : 'navy') + '" data-bmode="cells">One per cubby</button><button class="btn ' + (rowsMode() ? 'navy' : 'line') + '" data-bmode="rows">Side by side on shelves (books)</button></div>' +
      (rowsMode() ? '<span class="lbl" style="margin-top:12px">3. Number of shelves</span><div class="row" style="margin-top:0"><input id="bShelves" type="number" min="1" max="30" value="' + rows + '" style="width:90px" aria-label="Number of shelves"><span class="small" id="bCells">Items stand side by side, then fill the next shelf down.</span></div>'
        : '<span class="lbl" style="margin-top:12px">3. Type the grid (columns x rows)</span><div class="row" style="margin-top:0"><input id="bGrid" value="' + cols + 'x' + rows + '" style="width:110px" inputmode="text" aria-label="Grid, like 5x8"><span class="small" id="bCells">' + cells + ' cells</span><button class="btn line" data-bfit="1" title="Pick the grid that shows these pictures biggest">Best fit</button></div><p class="small" style="margin:4px 0 0">Starts at the grid that shows the pictures biggest. Type your own to change it.</p>') +
      (u && !(own && !u.dsp) ? '' : '<span class="lbl" style="margin-top:12px">4. What goes in it</span>' +
        '<select id="bColl">' + (own ? '<option value="">What\'s on its shelves now</option>' : '') + (o.items ? '<option value="">The ' + o.items.length + ' items you just added</option>' : '') + C.map(function (c) { return '<option' + (c === coll ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + (own ? '' : '<option value="' + PICK + '"' + (coll === PICK ? ' selected' : '') + '>Pick items myself</option><option value="' + EMPTY + '"' + (coll === EMPTY ? ' selected' : '') + '>Start empty (add items later)</option>') + '</select>' + pickList() +
        (own ? '' : '<label style="margin-top:12px">Name for the display<input id="bName" value="' + esc(nameGuess()) + '"></label>')) +
      (!own && current().some(function (i) { return i.cut; }) ? '<div class="row" style="margin-top:12px"><button class="btn line" data-bnocut="1">↩ Use the full photos (remove cutouts)</button></div>' : '') +
      '<p class="small" id="bWarn"></p><div class="row"><button class="btn green" data-bgo="1">' + (own ? 'Put them on its shelves' : u ? 'Update the display' : 'Build it and put it on the floor') + '</button><span id="bMsg"></span></div></div>' +
      '<div><span class="lbl">Preview</span><div class="b-prev" id="bPrev"></div></div></div>';
    document.getElementById('bBody').innerHTML = h;
    var sh = document.getElementById('bShelves'); if (sh) sh.oninput = function () { rows = Math.max(1, Math.min(30, +sh.value || 1)); prev(); };
    var g = document.getElementById('bGrid');
    if (g) g.oninput = function () { var m = g.value.match(/(\d+)\s*[x×*,\s]\s*(\d+)/i); if (m) { typed = true; cols = Math.max(1, Math.min(30, +m[1])); rows = Math.max(1, Math.min(30, +m[2])); document.getElementById('bCells').textContent = cols * rows + ' cells'; prev(); } };
    var bc = document.getElementById('bColl'); if (bc) bc.onchange = function () { coll = bc.value; typed = false; var n = document.getElementById('bName'); if (n) n.value = nameGuess(); draw(); };
    var bb = document.getElementById('bBody');
    bb.querySelectorAll('[data-bpick]').forEach(function (cb) { cb.onchange = function () { var id = cb.dataset.bpick, k = picks.indexOf(id); if (cb.checked && k < 0) picks.push(id); if (!cb.checked && k >= 0) picks.splice(k, 1); document.getElementById('bPickN').textContent = picks.length; typed = false; prev(); }; });
    var pa = bb.querySelector('[data-bpall]'); if (pa) pa.onclick = function () { picks = roomItems().map(function (i) { return i.id; }); typed = false; draw(); };
    var pn = bb.querySelector('[data-bpnone]'); if (pn) pn.onclick = function () { picks = []; typed = false; draw(); };
    prev();
  }
  // Checklist of everything in this room, for "Pick items myself".
  function pickList() {
    if (coll === EMPTY) return '<p class="small" style="margin:4px 0 0">The display goes on the floor empty. Open its shelves afterward and tap or drag items onto it. Each one is sized to fit its shelf.</p>';
    if (coll !== PICK) return '';
    var L = roomItems();
    if (!L.length) return '<p class="small">Nothing in this room yet. Choose "Start empty" and add items later.</p>';
    return '<div class="b-picks"><div class="row" style="margin:6px 0"><span class="small"><b id="bPickN">' + picks.length + '</b> picked</span><button class="btn line" data-bpall="1" style="min-height:34px;padding:4px 10px">Pick all</button><button class="btn line" data-bpnone="1" style="min-height:34px;padding:4px 10px">Clear</button></div>' +
      L.map(function (i) { var u = i.host && i.host.indexOf('F:') !== 0 ? itemOf(i.host) : null;
        return '<label class="b-pick"><input type="checkbox" data-bpick="' + esc(i.id) + '"' + (picks.indexOf(i.id) >= 0 ? ' checked' : '') + '>' + Floor.imgTag(Floor.pic(i), false) + '<span><b>#' + esc(i.id) + '</b> ' + esc(i.name) + (u ? '<em>now on ' + esc(u.name) + '</em>' : i.host ? '<em>now on the floor</em>' : '') + '</span></label>'; }).join('') + '</div>';
  }
  function rowsMode() { return Displays.isRows({ f: fr, m: mode }); }
  function dspNow() { var d = { f: fr, c: rowsMode() ? 1 : cols, r: rows, m: rowsMode() ? 'rows' : 'cells' }; if (own) { d.src = own.src; d.ar = own.ar; d.in = own.in.map(function (v) { return +v.toFixed(1); }); } return d; }
  // Spots for a list of items (cells: one per cell; rows: packed like books).
  function spots(d, L, ars) { return Displays.isRows(d) ? Displays.pack(d, ars, L.map(function (i) { return i.h; })) : ars.map(function (ar, n) { return Displays.fit(d, n, ar); }); }
  function nameGuess() { var f = Displays.frame(fr); return ((coll === PICK || coll === EMPTY ? '' : coll) || (o.items && o.items.length ? (itemOf(o.items[0]) || {}).collection || '' : '') || 'Display') + ' ' + f.name.toLowerCase(); }
  function current() {
    var u = o.display ? itemOf(o.display) : null; if (!u) return itemsFor();
    var on = A.items.filter(function (i) { return i.host === u.id; }).sort(function (a, b) { return (a.py - b.py) || (a.px - b.px); });
    return own && coll ? itemsFor() : on;
  }
  // Live preview with the real cutouts in their cells.
  function prev() {
    if (own && !own.ar) { Displays.aspect(own.src).then(function (a) { own.ar = a; prev(); }); return; }
    var d = dspNow(), F = Displays.frameOf(d), L = current(), box = document.getElementById('bPrev');
    var w = document.getElementById('bWarn'); if (w) w.textContent = Displays.isRows(d) ? (L.length ? L.length + ' items.' : '') : L.length > cols * rows ? L.length + ' items but only ' + cols * rows + ' cells: the extra ' + (L.length - cols * rows) + ' stay off the shelves until you make the grid bigger.' : (L.length ? L.length + ' items, ' + (cols * rows - L.length) + ' empty cells.' : '');
    var I = F.inner;
    box.innerHTML = '<div class="b-pbox" id="bBox" style="aspect-ratio:' + F.ar + '"><img src="' + esc(F.src) + '" alt="">' + Displays.svg(d) + '<div id="bKids"></div>' +
      (own ? '<div class="b-in" style="left:' + I[0] + '%;top:' + I[1] + '%;width:' + (I[2] - I[0]) + '%;height:' + (I[3] - I[1]) + '%">' + Array.apply(null, Array(Math.max(0, rows - 1))).map(function (x, n) { return '<i style="top:' + ((n + 1) / rows * 100) + '%"></i>'; }).join('') + '</div><span class="b-h" data-bh="0" style="left:' + I[0] + '%;top:' + I[1] + '%"></span><span class="b-h" data-bh="1" style="left:' + I[2] + '%;top:' + I[3] + '%"></span>' : '') + '</div>';
    if (own) wireBox();
    var LL = Displays.isRows(d) ? L : L.slice(0, cols * rows);
    Promise.all(LL.map(function (i) { return Displays.aspect(Floor.pic(i)); })).then(function (ars) {
      var k = document.getElementById('bKids'); if (!k) return;
      if (!typed && !Displays.isRows(d) && !own && L.length) { // first look: size the grid to the pictures
        typed = true;
        var all = L.length === LL.length ? Promise.resolve(ars) : Promise.all(L.map(function (i) { return Displays.aspect(Floor.pic(i)); }));
        all.then(function (A2) { var b = Displays.best(d, A2); if (b) { cols = b.c; rows = b.r; var g = document.getElementById('bGrid'); if (g) g.value = cols + 'x' + rows; var bcl = document.getElementById('bCells'); if (bcl) bcl.textContent = cols * rows + ' cells'; } prev(); });
        return;
      }
      var S = spots(d, LL, ars), off = S.filter(function (x) { return !x; }).length;
      if (off && w) w.textContent = LL.length + ' items: ' + off + ' don\'t fit and stay off the shelves until you add a shelf or a bigger frame.';
      k.innerHTML = ars.map(function (ar, n) { var p = S[n], i = LL[n]; return p ? '<div class="b-kid" style="left:' + p.px + '%;top:' + p.py + '%;height:' + p.ph + '%"><img src="' + esc(Floor.pic(i)) + '" alt=""></div>' : ''; }).join('');
    });
  }
  // Drag the two corners of the inside box (own shelves).
  function wireBox() {
    var b = document.getElementById('bBox');
    b.querySelectorAll('[data-bh]').forEach(function (hd) {
      hd.onpointerdown = function (e) {
        e.preventDefault(); var k = +hd.dataset.bh; try { hd.setPointerCapture(e.pointerId); } catch (x) {}
        hd.onpointermove = function (ev) { var r = b.getBoundingClientRect(), x = Math.max(0, Math.min(100, (ev.clientX - r.left) / r.width * 100)), y = Math.max(0, Math.min(100, (ev.clientY - r.top) / r.height * 100));
          if (k === 0) { own.in[0] = Math.min(x, own.in[2] - 5); own.in[1] = Math.min(y, own.in[3] - 5); } else { own.in[2] = Math.max(x, own.in[0] + 5); own.in[3] = Math.max(y, own.in[1] + 5); }
          var I = own.in, bi = b.querySelector('.b-in'); bi.style.left = I[0] + '%'; bi.style.top = I[1] + '%'; bi.style.width = (I[2] - I[0]) + '%'; bi.style.height = (I[3] - I[1]) + '%'; hd.style.left = (k ? I[2] : I[0]) + '%'; hd.style.top = (k ? I[3] : I[1]) + '%'; };
        hd.onpointerup = function () { hd.onpointermove = null; prev(); };
      };
    });
  }
  function msg(t, cls) { var m = document.getElementById('bMsg'); if (m) { m.className = cls || ''; m.textContent = t; } }
  // Place every item in its cell (in order), sized to fit.
  function fill(id, L, d, first) { // one trip for every placement (Dec 18 speed-up); first = steps to run before them
    return Promise.all(L.map(function (i) { return Displays.aspect(Floor.pic(i)); })).then(function (ars) {
      var S = spots(d, L, ars), steps = (first || []).slice();
      L.forEach(function (i, k) {
        var p = S[k];
        if (p) steps.push({ action: 'place', args: { itemId: i.id, host: id, x: p.px, y: p.py, h: p.ph, rot: 0, flip: false, z: 1 } });
        else if (i.host === id) steps.push({ action: 'unplace', args: { itemId: i.id } });
      });
      msg('Placing ' + L.length + ' items…');
      return steps.length ? call('batch', { steps: steps }) : null;
    });
  }
  // Undo cutouts for everything on this display: the original photos come back, then the grid re-fits them.
  function noCuts() {
    var L = current().filter(function (i) { return i.cut; }), bt = dlg.querySelector('[data-bnocut]');
    if (bt) { bt.disabled = true; bt.textContent = 'Restoring ' + L.length + ' full photos…'; }
    msg('Restoring ' + L.length + ' full photos…');
    call('batch', { steps: L.map(function (i) { return { action: 'updateItem', args: { id: i.id, cut: '' } }; }) })
      .then(function () { L.forEach(function (i) { i.cut = ''; }); typed = false; draw(); msg('Full photos are back, and the grid now fits them.', 'ok'); })
      .catch(function (e) { if (bt) { bt.disabled = false; bt.textContent = '↩ Use the full photos (remove cutouts)'; } msg(e.message, 'err'); });
  }
  function go() {
    var d = dspNow(), F = Displays.frameOf(d), u = o.display ? itemOf(o.display) : null, L = current();
    var btn = dlg.querySelector('[data-bgo]'); btn.disabled = true; msg('Saving…');
    var p;
    if (u && own) p = call('updateItem', { id: u.id, dsp: d }).then(function () { return fill(u.id, L, d).then(function () { return u.id; }); });
    else if (u) p = call('updateItem', { id: u.id, dsp: d, cut: F.src, photos: [F.src] }).then(function () { return fill(u.id, L, d).then(function () { return u.id; }); });
    else {
      if (!L.length && coll !== EMPTY) { btn.disabled = false; msg(coll === PICK ? 'Tick the items that go in it, or choose "Start empty".' : 'Pick what goes in it first.', 'err'); return; }
      var fl = floorKey() || Sale.floorOf(L[0].room), fi = Sale.floorInfo(fl), room = L.length ? L[0].room : (fi && fi[2][0]);
      if (!room) { btn.disabled = false; msg('Open a room first, then build the display there.', 'err'); return; }
      p = call('addItem', { kind: 'fixture', room: room, name: (document.getElementById('bName').value || 'Display').trim(), shelf: true, cut: F.src, photos: [F.src], labels: ['Display'], dsp: d })
        .then(function (r) { return fill(r.id, L, d, [{ action: 'place', args: { itemId: r.id, host: 'F:' + fl, x: 50, y: 55, h: F.ar > 1.2 ? 30 : 55, rot: 0, flip: false, z: 5 } }]).then(function () { return r.id; }); });
    }
    p.then(function (id) { return reload().then(function () { dlg.close(); Arr.openUnit(id); tab = 'floors'; editing = null; render(); window.scrollTo(0, 0); }); })
      .catch(function (e) { btn.disabled = false; msg(e.message, 'err'); });
  }
  return { open: open };
})();
