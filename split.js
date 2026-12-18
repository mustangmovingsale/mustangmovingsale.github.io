/* Joined photos (Dec 18): some photos are 2 pictures side by side (like a pewter piece's front and its bottom mark).
   Joins: finds the straight vertical seam or divider, shows the chooser (tick which to split, tap which half gets a
   cutout), and cuts a photo into its 2 halves. Pairs only for now.
   CutQ: makes cutouts in the background while the admin page is open, saved with the batch action. The list of
   cutouts still to make is kept on this computer, so it picks up where it left off if the page was closed.
   Uses globals from admin.html: A, call, $, esc, itemOf, tab, render. */
var Joins = (function () {
  var W = 400; // analysis width

  function css() {
    if (document.getElementById('joinCss')) return;
    var s = document.createElement('style'); s.id = 'joinCss';
    s.textContent = '.jn{border:2px solid #C9A24B;background:#FFF9EA}.jn h3{margin:0 0 4px}.jn-grid{display:flex;flex-wrap:wrap;gap:14px;margin-top:10px}' +
      '.jn-c{width:250px;display:flex;flex-direction:column;gap:6px}.jn-c.off .jn-t{opacity:.75}.jn-c .small b{color:#1E3A5F}' +
      '.jn-t{position:relative;border-radius:8px;overflow:hidden;background:#eee;line-height:0;box-shadow:0 1px 4px rgba(0,0,0,.2)}.jn-t img{width:100%;height:auto;display:block}' +
      '.jn-line{position:absolute;top:0;bottom:0;border-left:3px dashed #D7263D;margin-left:-1.5px;pointer-events:none;box-shadow:0 0 0 1px rgba(255,255,255,.7)}.jn-c.off .jn-line{border-left-color:#7A8BA3}' +
      '.jn-drag{position:absolute;top:50%;transform:translate(-50%,-50%);z-index:3;width:34px;height:34px;border-radius:50%;border:2px solid #fff;background:#D7263D;color:#fff;font:800 16px Inter,sans-serif;cursor:ew-resize;padding:0;touch-action:none;box-shadow:0 2px 6px rgba(0,0,0,.35)}' +
      '.jn-h{position:absolute;top:0;bottom:0;border:0;background:transparent;cursor:pointer;padding:0;display:flex;align-items:flex-end;justify-content:center}' +
      '.jn-h span{margin-bottom:6px;font:700 13px/1.2 Inter,sans-serif;padding:4px 8px;border-radius:999px;background:rgba(30,58,95,.85);color:#fff;white-space:nowrap}' +
      '.jn-h:hover{background:rgba(255,255,255,.18)}.jn-h.pick{background:rgba(201,162,75,.28);outline:3px solid #C9A24B;outline-offset:-3px}.jn-h.pick span{background:#C9A24B;color:#1E3A5F}' +
      '.jn .jn-ck{display:flex;flex-direction:row;align-items:center;gap:8px;margin:0;font-weight:700;color:#1E3A5F;cursor:pointer}.jn-ck input{width:20px;height:20px}' +
      '.lot-t .jn-badge{position:absolute;left:4px;top:4px;white-space:nowrap;background:#C9A24B;color:#1E3A5F;font:700 11px Inter,sans-serif;padding:2px 6px;border-radius:999px;line-height:1.3}' +
      '#cutChip{position:fixed;left:16px;bottom:16px;z-index:9998;background:#FFF9EA;color:#1E3A5F;border:2px solid #C9A24B;font-weight:700;font-size:15px;padding:9px 14px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.2);display:flex;align-items:center;gap:8px;max-width:calc(100vw - 200px)}' +
      '#cutChip i{width:14px;height:14px;border:2px solid #1E3A5F;border-right-color:transparent;border-radius:50%;animation:busyspin .7s linear infinite;flex:none}#cutChip.done i{display:none}' +
      '.is-busy,.is-busy:disabled{position:relative;cursor:progress!important;opacity:1!important;color:#1E3A5F!important}.is-busy::after{content:"";display:inline-block;width:.9em;height:.9em;margin-left:.5em;vertical-align:-.12em;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:busyspin .7s linear infinite}' +
      '@keyframes busyspin{to{transform:rotate(360deg)}}.jdlg{width:min(1120px,calc(100% - 24px));max-height:92vh;padding:0;border:0;border-radius:14px}.jdlg .hd{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 16px;background:#F8F0E0;position:sticky;top:0;z-index:2}.jdlg .bd{padding:14px 16px}';
    document.head.appendChild(s);
  }
  css();
  // A clicked button shows it's working until the work ends (site rule, Dec 18), even before the first save starts.
  function busyBtn(b, on) { if (!b) return; b.classList.toggle('is-busy', !!on); b.disabled = !!on; if (on) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); }

  function load(src) {
    return new Promise(function (res, rej) {
      var im = new Image(); if (!/^data:|^blob:/.test(src)) im.crossOrigin = 'anonymous';
      im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('The photo could not be opened.')); }; im.src = src;
    });
  }

  /* ---------- finding the seam ---------- */
  // Returns { a, b } (the split as fractions of the width: left half = 0..a, right half = b..1; a = b for a plain seam)
  // or null when the photo looks like one picture.
  function detect(src) { return load(src).then(function (im) { return analyze(im); }).catch(function () { return null; }); }
  // Best guess for a photo I'm told is 2 pictures (looser rules, falls back to the middle).
  function guess(src) { return load(src).then(function (im) { return analyze(im) || analyze(im, true) || { a: .5, b: .5, kind: 'middle' }; }).catch(function () { return { a: .5, b: .5, kind: 'middle' }; }); }
  function analyze(im, loose) {
    var w = Math.min(W, im.naturalWidth), h = Math.max(20, Math.round(w * im.naturalHeight / im.naturalWidth));
    if (h > 700) { h = 700; w = Math.round(h * im.naturalWidth / im.naturalHeight); }
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
    var d; try { d = g.getImageData(0, 0, w, h).data; } catch (e) { return null; }
    var L = new Float32Array(w * h), R = new Float32Array(w * h), G = new Float32Array(w * h), B = new Float32Array(w * h);
    for (var i = 0; i < w * h; i++) { R[i] = d[i * 4]; G[i] = d[i * 4 + 1]; B[i] = d[i * 4 + 2]; L[i] = R[i] * .3 + G[i] * .59 + B[i] * .11; }
    var ar = w / h, lo = Math.round(w * .2), hi = Math.round(w * .8), y0 = Math.round(h * .03), y1 = Math.round(h * .97), rows = y1 - y0;

    // 1. Divider: a narrow band of columns that are one flat color top to bottom (a white or black line between the pictures).
    var flat = new Uint8Array(w), mean = new Float32Array(w), sd = new Float32Array(w);
    for (var x = 0; x < w; x++) {
      var s = 0, s2 = 0, cs = 0;
      for (var y = y0; y < y1; y++) { var v = L[y * w + x]; s += v; s2 += v * v; var q = y * w + x; cs += Math.abs(R[q] - G[q]) + Math.abs(G[q] - B[q]); }
      mean[x] = s / rows; sd[x] = Math.sqrt(Math.max(0, s2 / rows - mean[x] * mean[x]));
      flat[x] = sd[x] < 4.5 ? 1 : 0;
    }
    var best = null;
    for (x = lo; x < hi; x++) {
      if (!flat[x] || flat[x - 1]) continue;
      var e = x; while (e < hi && flat[e]) e++;
      var bw = e - x, mid = (x + e) / 2 / w;
      if (bw <= Math.max(2, w * .07)) { // narrow line: the sides next to it must be real picture (busy or a different shade)
        var lsd = (sd[x - 1] + sd[x - 2] + sd[x - 3]) / 3, rsd = (sd[e] + sd[e + 1] + sd[e + 2]) / 3, lm = mean[x - 2], rm = mean[e + 1], bm = mean[Math.floor((x + e) / 2)];
        var okL = lsd > 9 || Math.abs(lm - bm) > 14, okR = rsd > 9 || Math.abs(rm - bm) > 14;
        if (okL && okR) { var sc = 3 - Math.abs(mid - .5) * 4; if (!best || sc > best.sc) best = { a: x / w, b: e / w, sc: sc, kind: 'line' }; }
      } else if (ar > 1.15 && bw < w * .3 && Math.abs(mid - .5) < .12 && sd[x - 3] > 10 && sd[e + 2] > 10) { // wide plain gap in the middle of a wide photo
        if (!best) best = { a: x / w, b: e / w, sc: 1, kind: 'gap' };
      }
      x = e;
    }
    if (best) return { a: r3(best.a), b: r3(best.b), kind: best.kind };

    // 2. Seam: a straight vertical step that runs the whole height (two photos butted together, no line).
    // For each boundary, how many rows jump there more sharply than right beside it, and how steady the jump is.
    var score = new Float32Array(w), avg = new Float32Array(w), spread = new Float32Array(w), NB = 10;
    for (x = Math.max(lo, 4); x < Math.min(hi, w - 4); x++) {
      var votes = 0, sum = 0, sgn = 0, band = new Int32Array(NB);
      for (y = y0; y < y1; y++) {
        var p = y * w + x, dd = L[p] - L[p - 1], dl = Math.abs(L[p - 1] - L[p - 3]), dr = Math.abs(L[p + 2] - L[p]);
        var ad = Math.abs(dd); sum += ad; sgn += dd > 1.5 ? 1 : dd < -1.5 ? -1 : 0;
        if (ad > 6 && ad > 1.8 * Math.max(dl, dr) + 2) { votes++; band[Math.min(NB - 1, Math.floor((y - y0) / rows * NB))]++; }
      }
      // a real seam runs top to bottom: most tenths of the height must show it (a cabinet's straight side usually doesn't)
      var nb2 = 0; for (var q2 = 0; q2 < NB; q2++) if (band[q2] > rows / NB * .15) nb2++; spread[x] = nb2;
      avg[x] = sum / rows; score[x] = votes / rows + Math.abs(sgn) / rows * .5;
    }
    var bx = -1, bs = 0;
    for (x = lo + 6; x < hi - 6; x++) {
      var nb = []; for (var k = -8; k <= 8; k++) if (Math.abs(k) > 2) nb.push(avg[x + k] || 0);
      nb.sort(function (m, n) { return m - n; });
      var base = nb[Math.floor(nb.length / 2)] + .8, ratio = avg[x] / base;
      var sc2 = score[x] * Math.min(3, ratio / 2.5) - Math.abs(x / w - .5) * .6;
      if ((loose ? score[x] > .2 && ratio > 1.6 && spread[x] >= 4 : score[x] > .42 && ratio > 2.6 && spread[x] >= 6) && sc2 > bs) { bs = sc2; bx = x; }
    }
    var need = loose ? .15 : ar < .9 ? .9 : .55; // portrait photos are rarely 2 side by side: be stricter
    if (bx > 0 && bs > need) return { a: r3(bx / w), b: r3(bx / w), kind: 'seam' };
    return null;
  }
  function r3(v) { return Math.round(v * 1000) / 1000; }

  /* ---------- cutting a photo in two ---------- */
  // Resolves to [leftDataUrl, rightDataUrl], full size (longest side up to 1600).
  function halves(src, j) {
    return load(src).then(function (im) {
      var s = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * s), h = Math.round(im.naturalHeight * s);
      var mk = function (x0, x1) {
        var c = document.createElement('canvas'), px0 = Math.round(x0 * w), px1 = Math.round(x1 * w);
        c.width = Math.max(1, px1 - px0); c.height = h;
        c.getContext('2d').drawImage(im, px0 / s, 0, (px1 - px0) / s, im.naturalHeight, 0, 0, c.width, h);
        return c.toDataURL('image/jpeg', .88);
      };
      var pad = j.a === j.b ? .004 : 0; // trim a hair off each side of a plain seam
      return [mk(0, Math.max(.05, j.a - pad)), mk(Math.min(.95, j.b + pad), 1)];
    });
  }

  /* ---------- the chooser ---------- */
  // E = [{ key, thumb, j: {a,b}, on: bool, half: 'L'|'R'|'', label }]. Keys must be strings without "|".
  function panel(E, total, opts) {
    opts = opts || {};
    if (!E.length) return '';
    var on = E.filter(function (e) { return e.on; }).length;
    return '<div class="card jn" id="joinPanel"><h3>' + E.length + ' of ' + total + ' photo' + (total === 1 ? '' : 's') + ' look like 2 pictures side by side</h3>' +
      '<p class="small" style="margin:0">The dashed line shows where I\'d cut. Tick the ones to split: each keeps the original photo plus both halves as separate views. ' +
      'Drag ↔ to move the line if it\'s off. <b>Tap a half to make its cutout</b> (for the room floor and displays). A half you don\'t tap stays a plain photo.</p>' +
      '<div class="row"><button class="btn navy" data-jall="1">' + (on === E.length ? 'Unsplit all' : 'Split all ' + E.length) + '</button>' +
      '<button class="btn line" data-jallhalf="L">Left half for all</button><button class="btn line" data-jallhalf="R">Right half for all</button><button class="btn line" data-jallhalf="">No cutout halves</button>' +
      (opts.extra || '') + '</div>' +
      '<div class="jn-grid">' + E.map(function (e) {
        var j = e.j, k = esc(e.key);
        return '<div class="jn-c' + (e.on ? '' : ' off') + '"><div class="jn-t"><img src="' + esc(e.thumb) + '" alt="" draggable="false">' +
          '<div class="jn-line" style="left:' + ((j.a + j.b) / 2 * 100) + '%"></div><button class="jn-drag" data-jdrag="' + k + '" style="left:' + ((j.a + j.b) / 2 * 100) + '%" aria-label="Drag to move the cut line" title="Drag to move the cut line">↔</button>' +
          '<button class="jn-h' + (e.on && e.half === 'L' ? ' pick' : '') + '" style="left:0;width:' + (j.a * 100) + '%" data-jhalf="' + k + '|L" aria-label="Cutout from the left half"><span>' + (e.on && e.half === 'L' ? '✂ Cutout' : 'Tap: cutout') + '</span></button>' +
          '<button class="jn-h' + (e.on && e.half === 'R' ? ' pick' : '') + '" style="left:' + (j.b * 100) + '%;right:0" data-jhalf="' + k + '|R" aria-label="Cutout from the right half"><span>' + (e.on && e.half === 'R' ? '✂ Cutout' : 'Tap: cutout') + '</span></button></div>' +
          '<label class="jn-ck"><input type="checkbox" data-jon="' + k + '"' + (e.on ? ' checked' : '') + '>Split this one</label>' +
          (e.label ? '<div class="small">' + esc(e.label) + '</div>' : '') + '</div>';
      }).join('') + '</div></div>';
  }
  // Handles a click or checkbox change inside the panel. Returns true when it changed something (caller redraws).
  function click(el, E) {
    var d = el.dataset, find = function (k) { for (var i = 0; i < E.length; i++) if (E[i].key === k) return E[i]; return null; };
    if (d.jall) { var all = E.every(function (e) { return e.on; }); E.forEach(function (e) { e.on = !all; }); return true; }
    if (d.jallhalf !== undefined) { E.forEach(function (e) { e.half = d.jallhalf; if (d.jallhalf) e.on = true; }); return true; }
    if (d.jon !== undefined) { var e = find(d.jon); if (e) e.on = el.checked; return !!e; }
    if (d.jhalf) { var p = d.jhalf.split('|'), e2 = find(p[0]); if (!e2) return false; e2.half = e2.on && e2.half === p[1] ? '' : p[1]; e2.on = true; return true; }
    return false;
  }
  function wire(root, E, redraw) {
    if (!root) return;
    // drag the ↔ handle to move the cut line (for a photo the line missed)
    root.querySelectorAll('[data-jdrag]').forEach(function (h) {
      h.onclick = function (ev) { ev.stopPropagation(); };
      h.onpointerdown = function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        var e = null; E.forEach(function (x) { if (x.key === h.dataset.jdrag) e = x; }); if (!e) return;
        var t = h.parentNode, r = t.getBoundingClientRect(), line = t.querySelector('.jn-line'), hs = t.querySelectorAll('.jn-h');
        var mv = function (m) {
          var f = Math.max(.08, Math.min(.92, (m.clientX - r.left) / r.width)); e.j = { a: r3(f), b: r3(f), kind: 'hand' };
          line.style.left = h.style.left = f * 100 + '%'; hs[0].style.width = f * 100 + '%'; hs[1].style.left = f * 100 + '%';
        };
        var up = function () { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); e.on = true; redraw(); };
        addEventListener('pointermove', mv); addEventListener('pointerup', up);
      };
    });
    root.querySelectorAll('[data-jon]').forEach(function (c) { c.onchange = function () { if (click(c, E)) redraw(); }; });
    root.querySelectorAll('[data-jall],[data-jallhalf],[data-jhalf]').forEach(function (b) { b.onclick = function (ev) { ev.stopPropagation(); if (click(b, E)) redraw(); }; });
  }

  /* ---------- labels for the new views ---------- */
  // first = the item's main photo. Returns labels for [cutout-or-left half, other half, original].
  function viewLabels(first, base) {
    if (first) return ['Front', 'Bottom', 'Both'];
    base = base || 'Photo'; return [base + ' (one side)', base + ' (other side)', base + ' (both)'];
  }

  /* ---------- fixing items already in the sale (rule Dec 18, item 5) ---------- */
  var dlg = null, S = { coll: '', E: [], total: 0, busy: '', msg: '' };
  function ensure() {
    if (dlg) return;
    dlg = document.createElement('dialog'); dlg.className = 'jdlg';
    dlg.innerHTML = '<div class="hd"><b style="font-size:18px">✂ Split joined photos</b><button class="btn line" data-jx="1">Close</button></div><div class="bd" id="jdBody"></div>';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.jx) dlg.close();
      else if (b.dataset.jscan) { busyBtn(b, true); scan(); }
      else if (b.dataset.japply) apply();
    });
  }
  function colls() { var C = {}; A.items.forEach(function (i) { if (i.collection && i.kind === 'item' && i.status !== 'Sold') C[i.collection] = (C[i.collection] || 0) + 1; }); return C; }
  function openFix(preset) {
    ensure(); var C = colls();
    if (preset !== undefined) S.coll = preset; else if (!S.coll) S.coll = Object.keys(C).sort(function (a, b) { return C[b] - C[a]; })[0] || '';
    S.E = []; S.total = 0; S.msg = ''; S.busy = ''; drawFix(); dlg.showModal();
  }
  function pool() {
    if (S.coll.indexOf('#') === 0) { var one = itemOf(S.coll.slice(1)); return one ? [one] : []; }
    return A.items.filter(function (i) { return i.kind === 'item' && i.status !== 'Sold' && (S.coll === '*' ? true : i.collection === S.coll); });
  }
  function drawFix() {
    var C = colls(), body = document.getElementById('jdBody');
    var sel = '<select id="jdColl"><option value="*"' + (S.coll === '*' ? ' selected' : '') + '>Every item in the sale</option>' + Object.keys(C).sort().map(function (c) { return '<option value="' + esc(c) + '"' + (S.coll === c ? ' selected' : '') + '>' + esc(c) + ' (' + C[c] + ')</option>'; }).join('') +
      (S.coll.indexOf('#') === 0 ? '<option value="' + esc(S.coll) + '" selected>Item ' + esc(S.coll) + '</option>' : '') + '</select>';
    var h = '<p style="margin-top:0">Fix photos of items already in the sale that are 2 pictures side by side. Nothing changes until you tap <b>Split the ticked photos</b>.</p>' +
      '<div class="row"><label style="flex-direction:row;align-items:center;gap:8px">Look at ' + sel + '</label><button class="btn navy" data-jscan="1">🔎 Look for joined photos</button></div>' +
      '<p class="small" id="jdBusy">' + esc(S.busy) + '</p>' + (S.msg ? '<p class="ok">' + esc(S.msg) + '</p>' : '');
    if (S.total && !S.E.length) h += '<p>None of the ' + S.total + ' photos look like 2 pictures side by side.</p>';
    h += Joins.panel(S.E, S.total, { extra: S.E.length ? '<button class="btn green" data-japply="1">Split the ticked photos</button>' : '' });
    body.innerHTML = h;
    var cs = document.getElementById('jdColl'); cs.onchange = function () { S.coll = cs.value; S.E = []; S.total = 0; S.msg = ''; drawFix(); };
    wire(body, S.E, drawFix);
  }
  function say(t) { S.busy = t; var b = document.getElementById('jdBusy'); if (b) b.textContent = t; }
  function scan() {
    var L = pool(), list = [];
    L.forEach(function (i) { i.photos.forEach(function (u, k) { if (!/\((both|one side|other side)\)$|^(Both|Bottom)$/.test(i.labels[k] || '')) list.push({ it: i, k: k, u: u }); }); });
    S.E = []; S.total = list.length; S.msg = ''; var n = 0, bad = 0, chain = Promise.resolve();
    say('Looking at ' + list.length + ' photos…');
    list.forEach(function (x) {
      chain = chain.then(function () {
        return load(x.u).then(function (im) {
          var j = analyze(im); if (j === null && !canRead(im)) bad++;
          if (j) S.E.push({ key: x.it.id + ':' + x.k, thumb: x.u, j: j, on: false, half: '', label: '#' + x.it.id + ' ' + x.it.name + (x.k ? ' · photo ' + (x.k + 1) : ' · main photo'), id: x.it.id, k: x.k, url: x.u });
        }).catch(function () { bad++; }).then(function () { n++; if (n % 3 === 0 || n === list.length) say('Looked at ' + n + ' of ' + list.length + ' photos…'); });
      });
    });
    chain.then(function () { say(bad ? bad + ' photo' + (bad === 1 ? '' : 's') + ' could not be read here.' : ''); drawFix(); });
  }
  function canRead(im) { try { var c = document.createElement('canvas'); c.width = c.height = 2; var g = c.getContext('2d'); g.drawImage(im, 0, 0, 2, 2); g.getImageData(0, 0, 1, 1); return true; } catch (e) { return false; } }
  function apply() {
    var todo = S.E.filter(function (e) { return e.on; }); if (!todo.length) { S.msg = 'Tick at least one photo to split.'; drawFix(); return; }
    var btn = dlg.querySelector('[data-japply]'); busyBtn(btn, true);
    var byItem = {}, n = 0;
    todo.forEach(function (e) { (byItem[e.id] = byItem[e.id] || []).push(e); });
    var chain = Promise.resolve(), steps = [], cuts = [];
    Object.keys(byItem).forEach(function (id) {
      chain = chain.then(function () {
        var it = itemOf(id); if (!it) return;
        var E = byItem[id], made = {};
        return E.reduce(function (p, e) {
          return p.then(function () { return halves(e.url, e.j); }).then(function (hv) {
            say('Cutting photos in two: ' + (++n) + ' of ' + todo.length + '…');
            return call('upload', { images: [{ name: 'item-' + id + '-' + e.k + '-left.jpg', data: hv[0] }, { name: 'item-' + id + '-' + e.k + '-right.jpg', data: hv[1] }] })
              .then(function (u) { made[e.k] = { L: u.urls[0], R: u.urls[1], half: e.half, dL: hv[0], dR: hv[1] }; });
          });
        }, Promise.resolve()).then(function () {
          var ph = [], lb = [], cut = null;
          it.photos.forEach(function (u, k) {
            var m = made[k], base = it.labels[k] || (k ? 'Photo ' + (k + 1) : 'Front');
            if (!m) { ph.push(u); lb.push(it.labels[k] || ''); return; }
            var first = m.half === 'R' ? 'R' : 'L', other = first === 'L' ? 'R' : 'L', names = viewLabels(k === 0, base);
            ph.push(m[first], m[other], u); lb.push(names[0], names[1], names[2]);
            if (m.half && !cut) cut = { src: m[m.half], local: m['d' + m.half] };
          });
          steps.push({ action: 'updateItem', args: { id: id, photos: ph, labels: lb } });
          if (cut) cuts.push({ id: id, src: cut.src, local: cut.local });
        });
      });
    });
    chain.then(function () {
      say('Saving ' + steps.length + ' item' + (steps.length === 1 ? '' : 's') + '…');
      return call('batch', { steps: steps });
    }).then(function () {
      CutQ.add(cuts);
      S.msg = 'Split ' + todo.length + ' photo' + (todo.length === 1 ? '' : 's') + ' on ' + steps.length + ' item' + (steps.length === 1 ? '' : 's') + '.' + (cuts.length ? ' ' + cuts.length + ' cutout' + (cuts.length === 1 ? ' is' : 's are') + ' being made in the background.' : '');
      S.E = []; S.total = 0; say(''); return reload();
    }).then(function () { if (dlg.open) drawFix(); })
      .catch(function (e) { busyBtn(btn, false); say(''); S.msg = ''; drawFix(); var b = document.getElementById('jdBusy'); if (b) b.innerHTML = '<span class="err">' + esc(e.message) + '</span>'; });
  }

  return { busyBtn: busyBtn, guess: guess, detect: detect, analyze: analyze, halves: halves, panel: panel, click: click, wire: wire, viewLabels: viewLabels, openFix: openFix, load: load };
})();

/* ---------- background cutouts ---------- */
var CutQ = (function () {
  var KEY = 'ms_cutq_v1', LOCAL = {}, running = false, chip = null, SAVE_EVERY = 4, lastMsg = '';
  function get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || { jobs: [], done: 0, total: 0, bad: 0 }; } catch (e) { return { jobs: [], done: 0, total: 0, bad: 0 }; } }
  function put(q) { try { localStorage.setItem(KEY, JSON.stringify(q)); } catch (e) {} }
  // jobs: [{ id, src, local? }] - local = the picture still in memory (faster, no download)
  function add(jobs) {
    jobs = (jobs || []).filter(function (j) { return j && j.id && j.src; }); if (!jobs.length) return;
    var q = get(); if (!q.jobs.length) { q.done = 0; q.total = 0; q.bad = 0; }
    jobs.forEach(function (j) { if (j.local) LOCAL[j.src] = j.local; q.jobs = q.jobs.filter(function (x) { return x.id !== j.id; }); q.jobs.push({ id: j.id, src: j.src }); });
    q.total = q.done + q.jobs.length; put(q); start();
  }
  function pending() { return get().jobs.length; }
  function show(t, done) {
    if (!chip) { chip = document.createElement('div'); chip.id = 'cutChip'; chip.setAttribute('role', 'status'); }
    chip.className = done ? 'done' : ''; chip.innerHTML = '<i></i><span></span>'; chip.querySelector('span').textContent = t; lastMsg = t;
    if (!chip.isConnected) document.body.appendChild(chip);
    if (done) setTimeout(function () { if (chip && chip.className === 'done') chip.remove(); }, 12000);
  }
  function start() {
    if (running || typeof A === 'undefined' || !A) return;
    var q = get(); if (!q.jobs.length) return;
    running = true; loop([]);
  }
  function quiet(action, args) { return (Api.quiet || Api.call)(action, args, typeof PW !== 'undefined' ? PW : ''); }
  // Make one cutout, upload it while the next one is made, and save every few with one batch.
  function loop(steps) {
    var q = get(), seen = {}; steps.forEach(function (s) { seen[s.args.id] = 1; });
    var job = null; for (var i = 0; i < q.jobs.length; i++) if (!seen[q.jobs[i].id]) { job = q.jobs[i]; break; }
    if (!job || steps.length >= SAVE_EVERY) {
      if (!steps.length) return finish();
      return save(steps).then(function () { loop([]); }, function () { running = false; show('Background cutouts paused: saving failed. They\'ll pick up again when the page reloads.', true); });
    }
    var it = itemOf(job.id);
    show('✂️ Making cutouts in the background: ' + (q.done + steps.length + 1) + ' of ' + q.total + (q.done + steps.length === 0 && !window.ImglyRemoveBackground ? ' (getting the cutout tool ready)' : '') + '. Keep this page open.');
    if (!it) { // maybe just added: refresh the list once before giving up on it
      if (!job.tried) { job.tried = 1; var q3 = get(); q3.jobs.forEach(function (x) { if (x.id === job.id) x.tried = 1; }); put(q3); return quiet('admin').then(function (d) { A = d; }, function () {}).then(function () { loop(steps); }); }
      drop(job.id, false); return loop(steps);
    }
    Cutout.auto(LOCAL[job.src] || job.src).then(function (data) {
      return quiet('upload', { images: [{ name: 'cutout-' + job.id + (data.indexOf('image/webp') > 0 ? '.webp' : '.png'), data: data }] });
    }).then(function (u) { steps.push({ action: 'updateItem', args: { id: job.id, cut: u.urls[0] } }); },
      function (e) { console.warn('Cutout failed for', job.id, e); drop(job.id, true); })
      .then(function () { setTimeout(function () { loop(steps); }, 30); });
  }
  function save(steps) {
    steps = steps.filter(function (s) { return itemOf(s.args.id); });
    if (!steps.length) return Promise.resolve();
    return quiet('batch', { steps: steps }).then(function () {
      steps.forEach(function (s) { var x = itemOf(s.args.id); if (x) x.cut = s.args.cut; drop(s.args.id, false); });
      if (window.Lot && Lot.cutsSaved) Lot.cutsSaved(steps.map(function (s) { return s.args.id; }));
    });
  }
  function drop(id, bad) { var q = get(); q.jobs = q.jobs.filter(function (x) { return x.id !== id; }); q.done++; if (bad) q.bad = (q.bad || 0) + 1; put(q); }
  function finish() {
    running = false; var q = get(), ok = q.done - (q.bad || 0);
    show('✂️ Cutouts done: ' + ok + ' of ' + q.done + '.' + (q.bad ? ' ' + q.bad + ' need a hand: open them in Items and tap Make cutout.' : ''), true);
    if (window.Lot && Lot.cutsDone) Lot.cutsDone(q);
    put({ jobs: [], done: 0, total: 0, bad: 0 });
  }
  return { add: add, start: start, pending: pending, status: function () { return running ? lastMsg : ''; } };
})();
