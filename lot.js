/* Add a lot (Part 4, Dec 18). Drop a whole folder or a batch of pictures, or pick from Google Photos.
   1. Counts the pictures, reads when each was taken, and groups them into items: a pause between shots = next item.
   2. Guesses each item's main photo: a face looking straight ahead, otherwise the clearest centered shot. One tap changes it.
   3. Drag strays between items (or use the ⋯ menu on a phone). 4. Choose how the lot sells, name, room, prices.
   Joined photos (Dec 18): photos that are 2 pictures side by side are found after loading; tick which to split and tap
   which half gets a cutout (split.js). After saving, cutouts are made in the background (CutQ).
   Photos are copied into the sale site's storage. Uses globals from admin.html: A, call, $, esc, render, reload, tab. */
var Lot = (function () {
  var P = [], G = [], gap = 20, autoGap = 20, busy = '', mode = 'each', saved = null, sel = -1, note = '', finding = 0, loads = [], queued = false;
  // Pictures still coming in (folder reading or Google Photos copying). Save waits for these (Dec 18).
  function track(p) { loads.push(p); var done = function () { loads.splice(loads.indexOf(p), 1); }; p.then(done, done); return p; }
  function whenLoaded() { return loads.length ? Promise.all(loads.map(function (p) { return p.catch(function () {}); })).then(whenLoaded) : Promise.resolve(); }
  var S = { coll: '', room: '', price: '', lotPrice: '', story: '', chest: false };

  /* ---------- 1. bringing pictures in ---------- */
  var IMG = /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i;
  function addFiles(files) {
    files = files.filter(function (f) { return /^image\//.test(f.type) || IMG.test(f.name); });
    if (!files.length) { note = 'No pictures were found there.'; draw(); return; }
    saved = null; var n = 0, skipped = 0, start = P.length;
    busy = 'Reading ' + files.length + ' pictures…'; draw();
    var chain = Promise.resolve();
    track(new Promise(function (res) { setTimeout(function () { chain.then(res, res); }, 0); }));
    files.forEach(function (f) {
      chain = chain.then(function () {
        return Promise.all([exifTime(f), decode(f)]).then(function (r) {
          if (!r[1]) { skipped++; return; }
          P.push({ id: 'p' + (P.length + 1), name: f.name, time: r[0] || f.lastModified || 0, timeSrc: r[0] ? 'camera' : 'file', thumb: r[1].thumb, full: r[1].full, url: '' });
          return score(P[P.length - 1]);
        }).then(function () { n++; if (n % 3 === 0 || n === files.length) setBusy('Reading pictures: ' + n + ' of ' + files.length + '…'); });
      });
    });
    chain.then(function () {
      busy = ''; note = (P.length - start) + ' picture' + (P.length - start === 1 ? '' : 's') + ' came in' + (skipped ? ' (' + skipped + ' could not be opened in this browser, like iPhone HEIC files: save them as JPG first)' : '') + '.';
      regroup(true); draw(); findJoins(start);
    });
  }
  function setBusy(t) { busy = t; var b = $('lotBusy'); if (b) b.textContent = t; else draw(); }
  // Folder drag and drop: walk every folder inside.
  function walk(entry) {
    return new Promise(function (res) {
      if (entry.isFile) return entry.file(function (f) { res([f]); }, function () { res([]); });
      if (!entry.isDirectory) return res([]);
      var rd = entry.createReader(), all = [];
      var more = function () { rd.readEntries(function (L) { if (!L.length) return Promise.all(all.map(walk)).then(function (x) { res([].concat.apply([], x)); }); all = all.concat(L); more(); }, function () { res([]); }); };
      more();
    });
  }
  // Photos are turned upright by the browser and shrunk: 1600 px to keep, 360 px to sort with.
  function decode(f) {
    return new Promise(function (res) {
      var url = URL.createObjectURL(f), im = new Image();
      im.onload = function () {
        var mk = function (m, q) { var s = Math.min(1, m / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s); var g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height); if (/png|webp|gif|avif/i.test(f.type)) { var d = g.getImageData(0, 0, c.width, c.height).data; for (var k = 3; k < d.length; k += 400) if (d[k] < 250) { var w = c.toDataURL('image/webp', q + 0.05); return w.indexOf('data:image/webp') === 0 ? w : c.toDataURL('image/png'); } } return c.toDataURL('image/jpeg', q); };
        var out = { full: mk(1600, 0.85), thumb: mk(360, 0.8) }; URL.revokeObjectURL(url); res(out);
      };
      im.onerror = function () { URL.revokeObjectURL(url); res(null); };
      im.src = url;
    });
  }
  // When the photo was taken (camera EXIF DateTimeOriginal). Falls back to the file date.
  function exifTime(f) {
    if (!/jpe?g$/i.test(f.name) && f.type !== 'image/jpeg') return Promise.resolve(0);
    return f.slice(0, 196608).arrayBuffer().then(function (buf) {
      var v = new DataView(buf), o = 2; if (v.getUint16(0) !== 0xFFD8) return 0;
      while (o + 4 < v.byteLength) {
        var mk = v.getUint16(o), len = v.getUint16(o + 2);
        if (mk === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return tiff(v, o + 10);
        if ((mk & 0xFF00) !== 0xFF00) break; o += 2 + len;
      }
      return 0;
    }).catch(function () { return 0; });
  }
  function tiff(v, t) {
    var le = v.getUint16(t) === 0x4949, u16 = function (p) { return v.getUint16(p, le); }, u32 = function (p) { return v.getUint32(p, le); };
    var find = function (ifd, tag) { var n = u16(ifd); for (var k = 0; k < n; k++) { var e = ifd + 2 + k * 12; if (u16(e) === tag) return e; } return 0; };
    var str = function (e) { var c = u32(e + 4), p = t + u32(e + 8), s = ''; for (var k = 0; k < c - 1 && p + k < v.byteLength; k++) s += String.fromCharCode(v.getUint8(p + k)); return s; };
    var ifd0 = t + u32(t + 4), ex = find(ifd0, 0x8769), dt = '';
    if (ex) { var sub = t + u32(ex + 8), e = find(sub, 0x9003) || find(sub, 0x9004); if (e) dt = str(e); }
    if (!dt) { var e0 = find(ifd0, 0x0132); if (e0) dt = str(e0); }
    var m = dt.match(/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/); if (!m) return 0;
    return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
  }

  /* ---------- 2. which photo is the main one ---------- */
  function score(p) {
    return new Promise(function (res) {
      var im = new Image(); im.onload = function () {
        var w = 128, h = Math.max(8, Math.round(128 * im.naturalHeight / im.naturalWidth)), c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h); var d = g.getImageData(0, 0, w, h).data, L = new Float32Array(w * h);
        for (var i = 0; i < w * h; i++) L[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
        // sharpness: how crisp the middle is (Laplacian variance); centering: where the detail sits; symmetry: front-on things mirror left/right
        var x0 = Math.round(w * .2), x1 = Math.round(w * .8), y0 = Math.round(h * .2), y1 = Math.round(h * .8), sum = 0, sq = 0, n = 0, ex = 0, ey = 0, et = 0, sym = 0, sn = 0;
        for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
          var q = y * w + x, lap = 4 * L[q] - L[q - 1] - L[q + 1] - L[q - w] - L[q + w], e = Math.abs(lap);
          ex += e * x; ey += e * y; et += e;
          if (x >= x0 && x < x1 && y >= y0 && y < y1) { sum += lap; sq += lap * lap; n++; }
        }
        var cx = ex / (et || 1) / w, cy = ey / (et || 1) / h;
        var mid = Math.round(cx * w); for (y = y0; y < y1; y++) for (var k = 1; k < Math.min(mid, w - mid) * 0.8; k++) { sym += Math.abs(L[y * w + mid - k] - L[y * w + mid + k]); sn++; }
        p.sharp = n ? Math.sqrt(sq / n - (sum / n) * (sum / n)) : 0;
        p.center = 1 - Math.min(1, Math.hypot(cx - .5, cy - .5) * 2.2);
        p.sym = sn ? 1 - Math.min(1, sym / sn / 60) : 0;
        p.face = 0;
        if ('FaceDetector' in window) {
          try {
            new window.FaceDetector({ fastMode: true, maxDetectedFaces: 3 }).detect(c).then(function (F) {
              F.forEach(function (f) {
                var b = f.boundingBox, eyes = (f.landmarks || []).filter(function (l) { return l.type === 'eye'; });
                var fc = 1 - Math.min(1, Math.abs((b.x + b.width / 2) / w - .5) * 2.5), front = 0.5;
                if (eyes.length === 2) { var e1 = eyes[0].locations[0], e2 = eyes[1].locations[0], mx = (e1.x + e2.x) / 2; front = 1 - Math.min(1, Math.abs(e1.y - e2.y) / (b.height * .15) * .5 + Math.abs(mx - (b.x + b.width / 2)) / (b.width * .2) * .5); }
                p.face = Math.max(p.face, fc * front);
              });
              res();
            }).catch(function () { res(); });
            return;
          } catch (e) {}
        }
        res();
      };
      im.onerror = function () { res(); };
      im.src = p.thumb;
    });
  }
  function bestOf(g) {
    var mx = Math.max.apply(null, g.photos.map(function (k) { return P[k].sharp || 0; })) || 1, best = g.photos[0], bs = -1e9;
    g.photos.forEach(function (k) { var p = P[k], s = (p.face || 0) * 2.5 + (p.sharp || 0) / mx * 1 + (p.center || 0) * .8 + (p.sym || 0) * 1.2; if (s > bs) { bs = s; best = k; } });
    return best;
  }

  /* ---------- grouping by the time between shots ---------- */
  function order() { return P.map(function (p, k) { return k; }).filter(function (k) { return !P[k].gone; }).sort(function (a, b) { return P[a].time - P[b].time || a - b; }); }
  function guessGap() {
    var o = order(), d = []; for (var k = 1; k < o.length; k++) d.push((P[o[k]].time - P[o[k - 1]].time) / 1000);
    if (!d.length) return 20;
    var s = d.slice().sort(function (a, b) { return a - b; }), med = s[Math.floor(s.length / 2)] || 2;
    // the natural break: the biggest jump between the short (same item) and long (next item) pauses
    var best = Math.max(6, med * 2.5), jump = 0;
    for (k = 1; k < s.length; k++) { var r = (s[k] + 1) / (s[k - 1] + 1); if (s[k] >= 4 && s[k - 1] <= 120 && r > jump) { jump = r; best = (s[k] + s[k - 1]) / 2; } }
    return Math.round(Math.max(4, Math.min(180, best)));
  }
  function regroup(auto) {
    var old = {}; G.forEach(function (g) { old[g.photos.slice().sort().join(',')] = g; });
    if (auto) { gap = autoGap = guessGap(); }
    var o = order(), NG = [], cur = null;
    o.forEach(function (k, n) { if (!cur || (P[k].time - P[o[n - 1]].time) / 1000 > gap) { cur = { photos: [] }; NG.push(cur); } cur.photos.push(k); });
    NG.forEach(function (g, n) { var was = old[g.photos.slice().sort().join(',')]; g.name = was ? was.name : ''; g.price = was ? was.price : ''; g.main = was && g.photos.indexOf(was.main) >= 0 ? was.main : bestOf(g); });
    G = NG; sel = -1;
  }

  /* ---------- joined photos (2 pictures side by side) ---------- */
  function findJoins(from) {
    var list = []; for (var k = from; k < P.length; k++) if (!P[k].gone && !P[k].je) list.push(k);
    if (!list.length) return;
    finding++; var n = 0, chain = Promise.resolve();
    list.forEach(function (k) {
      chain = chain.then(function () { return Joins.detect(P[k].thumb).then(function (j) { if (j) P[k].je = { key: String(k), thumb: P[k].thumb, j: j, on: false, half: '' }; n++; if (n % 5 === 0) setBusy('Checking for joined photos: ' + n + ' of ' + list.length + '…'); }); });
    });
    chain.then(function () { finding--; busy = ''; draw(); });
  }
  function joins() { return order().map(function (k) { return P[k].je; }).filter(Boolean); }
  function isSplit(k) { return !!(P[k].je && P[k].je.on); }

  /* ---------- drawing ---------- */
  function view() {
    var h = '<h2>Add a lot</h2><p class="small" style="margin-top:-6px">Bring in a whole set of pictures at once (like 90 pictures of 30 angels, 3 views each). They are sorted into items by when each was taken: a pause between shots means the next item.</p>';
    h += '<div class="card lot-in" id="lotDrop"><b>Drop a folder or a batch of pictures here</b><div class="row"><label class="btn navy lot-pick">📁 Choose a folder<input type="file" id="lotDir" webkitdirectory directory multiple hidden></label>' +
      '<label class="btn navy lot-pick">🖼 Choose pictures<input type="file" id="lotFiles" accept="image/*" multiple hidden></label>' +
      '<button class="btn gold" data-lgp="1">Pick from Google Photos</button>' + (P.length ? '<button class="btn line" data-lclear="1">Start over</button>' : '') + '</div>' +
      '<div class="small" id="lotBusy">' + esc(busy) + '</div>' + (note ? '<div class="ok" style="margin-top:4px">' + esc(note) + '</div>' : '') + '</div>';
    h += gpPanel();
    if (saved) return h + savedHtml();
    if (!P.length) return h;
    var live = order().length;
    h += '<div class="card"><div class="row" style="margin:0;justify-content:space-between"><b>' + live + ' picture' + (live === 1 ? '' : 's') + ' → ' + G.length + ' item' + (G.length === 1 ? '' : 's') + '</b>' +
      '<label class="lot-gap">Next item after a pause of <b id="gapV">' + gap + ' sec</b><input type="range" id="lotGap" min="2" max="240" value="' + gap + '"></label>' +
      (gap !== autoGap ? '<button class="btn line" data-lauto="1">Back to my guess (' + autoGap + ' sec)</button>' : '') + '</div>' +
      (finding ? '<p class="small" style="margin:6px 0 0">Checking for photos that are 2 pictures side by side…</p>' : '') +
      '<p class="small" style="margin:6px 0 0">Check each item. ★ = main photo (my guess: a face looking straight ahead, otherwise the clearest centered shot). <b>Tap a photo to make it the main one.</b> Drag a stray photo onto the item it belongs to, or onto “New item”. On a phone, use ⋯.</p></div>';
    h += Joins.panel(joins(), live);
    h += '<div class="lot-groups" id="lotGroups">' + G.map(groupHtml).join('') +
      '<div class="lot-g lot-new" data-lg="new"><b>＋ New item</b><span class="small">Drop a photo here to start a new item</span></div></div>';
    h += settingsHtml();
    return h;
  }
  function groupHtml(g, n) {
    var each = mode !== 'whole';
    return '<div class="lot-g" data-lg="' + n + '"><div class="lot-gh"><b>Item ' + (n + 1) + '</b><span class="small">' + g.photos.length + ' photo' + (g.photos.length === 1 ? '' : 's') + '</span>' +
      (n ? '<button class="lot-mini" data-lmerge="' + n + '" title="Join this item with the one before it">⤴ Join with item ' + n + '</button>' : '') + '</div>' +
      '<div class="lot-ph">' + g.photos.map(function (k) {
        var p = P[k];
        return '<div class="lot-t' + (k === g.main ? ' main' : '') + (k === sel ? ' sel' : '') + '" data-lp="' + k + '"><img src="' + esc(p.thumb) + '" alt="" draggable="false">' + (k === g.main ? '<span class="lot-star">★ Main</span>' : '') + (P[k].je ? '<span class="jn-badge" title="' + (isSplit(k) ? 'Will be split into 2 pictures' + (P[k].je.half ? '; cutout from the ' + (P[k].je.half === 'L' ? 'left' : 'right') + ' half' : '') : 'Looks like 2 pictures side by side') + '">' + (isSplit(k) ? '✂ Split' + (P[k].je.half ? ' ' + P[k].je.half : '') : '2 in 1?') + '</span>' : '') +
          '<button class="lot-more" data-lmenu="' + k + '" aria-label="More for this photo">⋯</button></div>';
      }).join('') + '</div>' +
      (sel >= 0 && g.photos.indexOf(sel) >= 0 ? menuHtml(sel, n) : '') +
      '<div class="lot-gf"><input data-lname="' + n + '" value="' + esc(g.name) + '" placeholder="' + esc((S.coll || 'Item') + ' ' + (n + 1)) + '" aria-label="Item ' + (n + 1) + ' name">' +
      (each ? '<input data-lprice="' + n + '" type="number" min="0" inputmode="decimal" value="' + esc(g.price) + '" placeholder="' + (S.price ? '$' + S.price : 'Price') + '" aria-label="Item ' + (n + 1) + ' price" style="width:96px">' : '') + '</div></div>';
  }
  function menuHtml(k, n) {
    return '<div class="lot-menu"><button class="btn line" data-lmain="' + k + '">★ Main photo</button><button class="btn line" data-lsplit="' + k + '">Start a new item here</button>' +
      '<select data-lmove="' + k + '" aria-label="Move to item"><option value="">Move to item…</option>' + G.map(function (g, m) { return m === n ? '' : '<option value="' + m + '">Item ' + (m + 1) + '</option>'; }).join('') + '<option value="new">A new item</option></select>' +
      (isSplit(k) ? '' : '<button class="btn line" data-ljoin="' + k + '">↔ Cut into 2 pictures</button>') + '<button class="btn line" data-lstr="' + k + '">📐 Straighten</button><button class="btn red" data-ldel="' + k + '">Remove</button></div>';
  }
  function settingsHtml() {
    var C = {}; A.items.forEach(function (i) { if (i.collection) C[i.collection] = 1; });
    return '<div class="card"><h3 style="margin-top:0">How this lot sells</h3><div class="lot-modes">' +
      [['each', 'Sell each piece separately', 'Every item gets its own price, Grab It and offers.'], ['whole', 'The whole lot only', 'One price for everything. Pieces show in the room but can\'t be bought one at a time.'], ['both', 'Both', 'Pieces sell one at a time, and buyers can also take the whole lot at the lot price.']].map(function (m) {
        return '<label class="lot-mode' + (mode === m[0] ? ' on' : '') + '"><input type="radio" name="lotMode" value="' + m[0] + '"' + (mode === m[0] ? ' checked' : '') + '><b>' + m[1] + '</b><span class="small">' + m[2] + '</span></label>';
      }).join('') + '</div><div class="form" style="margin-top:12px">' +
      '<label>Collection name<input id="lotColl" list="lotCollList" value="' + esc(S.coll) + '" placeholder="Dillard\'s angels"></label><datalist id="lotCollList">' + Object.keys(C).sort().map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>' +
      '<label>Room ' + roomSelect('lotRoom', S.room) + '</label>' +
      (mode !== 'whole' ? '<label>Price each (used where an item has no price; blank = make an offer)<input id="lotPrice" type="number" min="0" inputmode="decimal" value="' + esc(S.price) + '"></label>' : '') +
      (mode !== 'each' ? '<label>Price for the whole lot (blank = make an offer)<input id="lotLotPrice" type="number" min="0" inputmode="decimal" value="' + esc(S.lotPrice) + '"></label>' : '') +
      (mode !== 'each' ? '<label class="chk full"><input type="checkbox" id="lotChest"' + (S.chest ? ' checked' : '') + '> 🧰 Put this lot in the treasure chest (you can take it out or put it back later from Items)</label>' : '') +
      '<label class="full">Story note (optional, shown on each piece)<input id="lotStory" value="' + esc(S.story) + '" placeholder="Most of our angels came from Dillard\'s."></label></div>' +
      '<div class="row"><button class="btn green' + (queued ? ' is-busy' : '') + '" data-lsave="1"' + (queued ? ' disabled aria-busy="true"' : '') + '>💾 Save as draft (not on the site yet)</button><span id="lotMsg">' + (queued ? 'Waiting for the pictures to finish copying, then saving…' : '') + '</span></div>' +
      '<p class="small" style="margin:6px 0 0">Saves ' + G.length + ' item' + (G.length === 1 ? '' : 's') + (mode !== 'each' ? ' and the lot box' : '') + ' as drafts: hidden from buyers until you tap 🟢 Put it on sale. You can place them in the room and change names and prices first.</p></div>';
  }
  function savedHtml() {
    var s = saved, all = s.ids.concat(s.lot ? [s.lot] : []), still = all.filter(function (id) { var x = itemOf(id); return x && x.draft; }).length, fl = Sale.floorOf(s.room);
    var live = !still;
    return '<div class="card"><h3 style="margin-top:0">' + (live ? 'On sale ✓' : 'Saved as drafts ✓') + '</h3><p>' + s.ids.length + ' item' + (s.ids.length === 1 ? '' : 's') + ' (#' + esc(s.ids[0]) + (s.ids.length > 1 ? ' to #' + esc(s.ids[s.ids.length - 1]) : '') + ')' + (s.lot ? ' and the lot #' + esc(s.lot) : '') + ' in the ' + esc(Sale.roomName(s.room).toLowerCase()) + '. ' +
      (live ? 'Buyers can see them now.' : '<b>Not on the site yet.</b> They wait in the room\'s edit tray, so you can place them on the sales floor and fix names and prices first.') + '</p>' +
      '<div class="row">' + (!live && fl ? '<button class="btn navy" data-lplace="1">🧱 Place them in the room</button>' : '') + (!live ? '<button class="btn green" data-golive="' + esc(all.join(',')) + '">🟢 Put it on sale</button>' : '') +
      (s.cutDone ? '<button class="btn line" data-lnocut="1">↩ Undo cutouts (use full photos)</button>' : '') + '<button class="btn line" data-lbuild="1">🗄 Build a display with them</button><button class="btn line" data-lnew="1">Add another lot</button></div>' +
      '<p class="small" id="lotCutMsg">' + esc(s.cutMsg || '') + '</p></div>';
  }
  function roomSelect(id, cur) { return '<select id="' + id + '"><option value="">Pick a room</option>' + A.rooms.map(function (r) { return '<option value="' + r[0] + '"' + (cur === r[0] ? ' selected' : '') + '>' + esc(r[1]) + '</option>'; }).join('') + '</select>'; }
  function draw() { if (tab !== 'lot') return; $('main').innerHTML = view(); wire(); }

  /* ---------- events ---------- */
  function keep() {
    var v = function (id) { var e = $(id); return e ? e.value : undefined; };
    var lc = document.getElementById('lotChest'); if (lc) S.chest = lc.checked;
    if (v('lotColl') !== undefined) S.coll = v('lotColl'); if (v('lotRoom') !== undefined) S.room = v('lotRoom');
    if (v('lotPrice') !== undefined) S.price = v('lotPrice'); if (v('lotLotPrice') !== undefined) S.lotPrice = v('lotLotPrice'); if (v('lotStory') !== undefined) S.story = v('lotStory');
  }
  function wire() {
    var pick = function (e) { addFiles(Array.prototype.slice.call(e.target.files || [])); };
    if ($('lotDir')) $('lotDir').onchange = pick; if ($('lotFiles')) $('lotFiles').onchange = pick;
    var dz = $('lotDrop');
    if (dz) {
      dz.ondragover = function (e) { e.preventDefault(); dz.classList.add('over'); }; dz.ondragleave = function () { dz.classList.remove('over'); };
      dz.ondrop = function (e) {
        e.preventDefault(); dz.classList.remove('over');
        var its = Array.prototype.slice.call(e.dataTransfer.items || []).map(function (i) { return i.webkitGetAsEntry ? i.webkitGetAsEntry() : null; }).filter(Boolean);
        if (its.length) Promise.all(its.map(walk)).then(function (x) { addFiles([].concat.apply([], x)); });
        else addFiles(Array.prototype.slice.call(e.dataTransfer.files || []));
      };
    }
    Joins.wire($('joinPanel'), joins(), draw);
    var gs = $('lotGap'); if (gs) gs.oninput = function () { gap = +gs.value; $('gapV').textContent = gap + ' sec'; clearTimeout(gs._t); gs._t = setTimeout(function () { regroup(false); draw(); }, 250); };
    document.querySelectorAll('[name=lotMode]').forEach(function (r) { r.onchange = function () { keep(); mode = r.value; draw(); }; });
    ['lotColl', 'lotRoom', 'lotPrice', 'lotLotPrice', 'lotStory'].forEach(function (id) { var e = $(id); if (e) e.oninput = e.onchange = keep; });
    document.querySelectorAll('[data-lname]').forEach(function (e) { e.oninput = function () { G[+e.dataset.lname].name = e.value; }; });
    document.querySelectorAll('[data-lprice]').forEach(function (e) { e.oninput = function () { G[+e.dataset.lprice].price = e.value; }; });
    document.querySelectorAll('[data-lmove]').forEach(function (e) { e.onchange = function () { if (e.value !== '') move(+e.dataset.lmove, e.value); }; });
    // tap = main photo; drag = move to another item (or New item)
    document.querySelectorAll('.lot-t').forEach(function (t) {
      t.onpointerdown = function (e) {
        if (e.target.closest('button')) return;
        e.preventDefault();
        var k = +t.dataset.lp, sx = e.clientX, sy = e.clientY, gh = null, over = null;
        var mv = function (ev) {
          if (!gh && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 8) { gh = document.createElement('div'); gh.className = 'arr-ghost'; gh.appendChild(t.querySelector('img').cloneNode()); document.body.appendChild(gh); }
          if (!gh) return; gh.style.left = ev.clientX + 'px'; gh.style.top = ev.clientY + 'px';
          var u = document.elementFromPoint(ev.clientX, ev.clientY), g = u && u.closest('[data-lg]');
          if (over && over !== g) over.classList.remove('over'); over = g; if (g) g.classList.add('over');
          if (ev.clientY < 60) scrollBy(0, -14); else if (ev.clientY > innerHeight - 60) scrollBy(0, 14);
        };
        var up = function () {
          removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
          if (over) over.classList.remove('over');
          if (gh) { gh.remove(); if (over) move(k, over.dataset.lg); }
          else setMain(k);
        };
        addEventListener('pointermove', mv); addEventListener('pointerup', up);
      };
    });
  }
  function groupOf(k) { for (var n = 0; n < G.length; n++) if (G[n].photos.indexOf(k) >= 0) return n; return -1; }
  function setMain(k) { var n = groupOf(k); if (n < 0) return; G[n].main = k; sel = -1; draw(); }
  function move(k, to) {
    var n = groupOf(k); if (n < 0) return; var from = G[n];
    if (String(to) === String(n)) return;
    from.photos.splice(from.photos.indexOf(k), 1);
    var dest; if (to === 'new') { dest = { photos: [], name: '', price: '' }; G.splice(n + 1, 0, dest); } else dest = G[+to];
    dest.photos.push(k); dest.photos.sort(function (a, b) { return P[a].time - P[b].time; }); if (dest.photos.length === 1 || dest.main === undefined) dest.main = k;
    if (!from.photos.length) G.splice(G.indexOf(from), 1); else if (from.main === k) from.main = bestOf(from);
    sel = -1; draw();
  }
  function split(k) { var n = groupOf(k), g = G[n], at = g.photos.indexOf(k); if (at <= 0) return; var rest = g.photos.splice(at); var ng = { photos: rest, name: '', price: '' }; ng.main = bestOf(ng); if (rest.indexOf(g.main) >= 0) g.main = bestOf(g); G.splice(n + 1, 0, ng); sel = -1; draw(); }
  function click(d) {
    if (tab !== 'lot') return false;
    if (d.lgp) { GP.start(); return true; }
    if (d.lgpsave !== undefined) { var v = ($('gpClient') || {}).value || ''; try { localStorage.setItem('ms_gp_client', v.trim()); } catch (e) {} GP.msg = v.trim() ? 'Saved. Tap “Pick from Google Photos”.' : ''; draw(); return true; }
    if (d.lgphide) { GP.show = false; draw(); return true; }
    if (d.lclear) { if (P.length && !confirm('Clear these pictures and start over?')) return true; P = []; G = []; note = ''; saved = null; draw(); return true; }
    if (d.lauto) { gap = autoGap; regroup(false); draw(); return true; }
    if (d.lmenu !== undefined) { keep(); sel = sel === +d.lmenu ? -1 : +d.lmenu; draw(); return true; }
    if (d.lmain !== undefined) { setMain(+d.lmain); return true; }
    if (d.lsplit !== undefined) { split(+d.lsplit); return true; }
    if (d.ldel !== undefined) { var n = groupOf(+d.ldel); P[+d.ldel].gone = true; G[n].photos.splice(G[n].photos.indexOf(+d.ldel), 1); if (!G[n].photos.length) G.splice(n, 1); else if (G[n].main === +d.ldel) G[n].main = bestOf(G[n]); sel = -1; draw(); return true; }
    if (d.ljoin !== undefined) { var pj = P[+d.ljoin]; sel = -1; if (pj.je) { pj.je.on = true; draw(); return true; } Joins.guess(pj.thumb).then(function (j) { pj.je = { key: d.ljoin, thumb: pj.thumb, j: j, on: true, half: '' }; draw(); }); return true; }
    if (d.lstr !== undefined) { var p = P[+d.lstr]; Straighten.open(p.full || p.url, function (data) { p.full = data; p.url = ''; p.thumb = data; draw(); }, { title: 'photo ' + p.name }); return true; }
    if (d.lmerge !== undefined) { var m = +d.lmerge, a = G[m - 1], b = G[m]; a.photos = a.photos.concat(b.photos).sort(function (x, y) { return P[x].time - P[y].time; }); G.splice(m, 1); sel = -1; draw(); return true; }
    if (d.lsave) { keep(); if (queued) return true;
      if (loads.length) { queued = true; draw(); whenLoaded().then(function () { queued = false; keep(); draw(); if (G.length) saveAll(); }); return true; }
      saveAll(); return true; }
    if (d.lplace) { Arr.setFloor(Sale.floorOf(saved.room)); tab = 'floors'; render(); window.scrollTo(0, 0); return true; }
    if (d.lnocut) { var s2 = saved; s2.cutMsg = 'Restoring the full photos on all ' + s2.ids.length + ' items…'; draw();
      call('batch', { steps: s2.ids.map(function (id) { return { action: 'updateItem', args: { id: id, cut: '' } }; }) })
        .then(function () { s2.cutDone = false; s2.cutMsg = 'Full photos are back on all ' + s2.ids.length + ' items.'; return reload(); }).then(function () { draw(); }).catch(function (e) { s2.cutMsg = e.message; draw(); }); return true; }
    if (d.lbuild) { Build.open({ items: saved.ids, floor: Sale.floorOf(saved.room) }); return true; }
    if (d.lnew) { P = []; G = []; saved = null; note = ''; S.coll = ''; S.chest = false; draw(); return true; }
    return false;
  }

  /* ---------- saving: photos into the sale's storage, then the items ---------- */
  function msg(t, c) { var m = $('lotMsg'); if (m) { m.className = c || ''; m.textContent = t; } }
  function uploadPhotos(list) { // list of P indexes -> urls (already-stored Google Photos copies are reused)
    var out = {}, todo = list.filter(function (k) { if (P[k].url) { out[k] = P[k].url; return false; } return true; }), lanes = [Promise.resolve(), Promise.resolve()], done = 0;
    for (var i = 0, n = 0; i < todo.length; i += 6, n++) (function (part, L) { // two uploads at a time
      lanes[L] = lanes[L].then(function () {
        return call('upload', { images: part.map(function (k) { return { name: P[k].name.replace(/\.[^.]+$/, '') + '.jpg', data: P[k].full }; }) }).then(function (r) {
          part.forEach(function (k, j) { out[k] = r.urls[j]; }); done += part.length; msg('Copying photos into the sale: ' + done + ' of ' + todo.length + '…');
        });
      });
    })(todo.slice(i, i + 6), n % 2);
    return Promise.all(lanes).then(function () { return out; });
  }
  // The photos of one item in order (main first), with split photos expanded into [cutout-or-left half, other half, original].
  function expand(g) {
    var out = [], n = 0;
    g.photos.slice().sort(function (a, b) { return (b === g.main) - (a === g.main) || P[a].time - P[b].time; }).forEach(function (k, j) {
      n++;
      if (isSplit(k) && P[k].hv) {
        var first = P[k].je.half === 'R' ? 1 : 0, names = Joins.viewLabels(j === 0, 'Photo ' + n);
        out.push({ k: P[k].hv[first], l: names[0], half: !!P[k].je.half }, { k: P[k].hv[1 - first], l: names[1] }, { k: k, l: names[2] });
      } else out.push({ k: k, l: j ? 'Photo ' + n : 'Front', joined: !!P[k].je });
    });
    return out;
  }
  // Cut every ticked photo into its 2 halves (kept as hidden extra pictures so they upload with the rest).
  function makeHalves() {
    var list = []; G.forEach(function (g) { g.photos.forEach(function (k) { if (isSplit(k) && !P[k].hv) list.push(k); }); });
    var n = 0;
    return list.reduce(function (p, k) {
      return p.then(function () { return Joins.halves(P[k].full || P[k].url, P[k].je.j); }).then(function (hv) {
        var base = P[k].name.replace(/\.[^.]+$/, '');
        P.push({ id: P[k].id + 'L', name: base + '-left.jpg', time: P[k].time, thumb: hv[0], full: hv[0], url: '', gone: true });
        P.push({ id: P[k].id + 'R', name: base + '-right.jpg', time: P[k].time, thumb: hv[1], full: hv[1], url: '', gone: true });
        P[k].hv = [P.length - 2, P.length - 1]; n++; msg('Cutting joined photos in two: ' + n + ' of ' + list.length + '…');
      });
    }, Promise.resolve());
  }
  function saveAll() {
    if (!S.coll.trim()) return msg('Please give the collection a name.', 'err');
    if (!S.room) return msg('Please pick a room.', 'err');
    var btn = document.querySelector('[data-lsave]'); Joins.busyBtn(btn, true);
    var ids = [], lotId = '', X = [];
    makeHalves().then(function () {
      X = G.map(expand);
      var all = []; X.forEach(function (x) { x.forEach(function (v) { all.push(v.k); }); });
      return uploadPhotos(all);
    }).then(function (U) {
      var chain = Promise.resolve();
      if (mode !== 'each') chain = chain.then(function () {
        msg('Adding the lot…');
        return call('addItem', { kind: 'box', draft: true, room: S.room, name: S.coll.trim() + ' (whole lot)', price: S.lotPrice, collection: '', story: S.story, noChest: !S.chest,
          photos: X.slice(0, 12).map(function (x) { return U[x[0].k]; }), labels: G.slice(0, 12).map(function (g, n) { return g.name || S.coll + ' ' + (n + 1); }),
          boxNote: G.length + ' pieces, sold together' + (mode === 'both' ? ' (or one at a time)' : '') + '. Tap any piece in the room to see it up close.' }).then(function (r) { lotId = r.id; });
      });
      chain = chain.then(function () { // every item in one trip (Dec 18 speed-up)
        msg('Adding ' + G.length + ' items…');
        var steps = G.map(function (g, n) {
          return { action: 'addItem', args: { kind: 'item', room: S.room, name: (g.name || S.coll.trim() + ' ' + (n + 1)).trim(), price: mode === 'whole' ? '' : (g.price !== '' ? g.price : S.price),
            collection: S.coll.trim(), story: S.story, photos: X[n].map(function (v) { return U[v.k]; }), labels: X[n].map(function (v) { return v.l; }),
            lot: lotId, lotOnly: mode === 'whole', draft: true } };
        });
        return call('batch', { steps: steps }).then(function (rs) { rs.forEach(function (r, n) { ids.push(r.id); G[n].saved = r.id; }); });
      });
      return chain.then(function () { return U; });
    }).then(function (U) {
      // Background cutouts: the picked half where one was tapped, otherwise the main photo (never a joined photo that wasn't split).
      var jobs = [], skipped = 0;
      G.forEach(function (g, n) {
        var pick = X[n].filter(function (v) { return v.half; })[0], v = pick || X[n][0];
        if (!pick && (isSplit(g.main) || v.joined)) { skipped++; return; }
        jobs.push({ id: g.saved, src: U[v.k], local: P[v.k].full || '' });
      });
      saved = { ids: ids, lot: lotId, room: S.room, cutting: jobs.length > 0, skipped: skipped,
        cutMsg: jobs.length ? 'Making cutouts for ' + jobs.length + ' item' + (jobs.length === 1 ? '' : 's') + ' in the background while this admin page is open. If you close it, they pick up where they left off next time you open it.' + (skipped ? ' ' + skipped + ' with a joined photo and no cutout half picked were skipped.' : '') : 'No cutouts to make.' };
      saved.jobs = jobs;
      return reload();
    }).then(function () { tab = 'lot'; draw(); window.scrollTo(0, 0); CutQ.add(saved.jobs); saved.jobs = null; })
      .catch(function (e) { Joins.busyBtn(btn, false); msg(e.message, 'err'); });
  }
  // Called by the background cutouts (split.js).
  function cutsSaved() { if (saved && tab === 'lot' && !document.querySelector('#main input:focus')) { var m = $('lotCutMsg'); if (m) m.textContent = CutQ.status() || saved.cutMsg; } }
  function cutsDone(q) {
    if (!saved || !saved.cutting) return;
    var ok = q.done - (q.bad || 0);
    saved.cutting = false; saved.cutDone = true;
    saved.cutMsg = 'Cutouts done: ' + ok + ' of ' + q.done + '.' + (q.bad ? ' ' + q.bad + ' need a hand: open them in Items and tap Make cutout.' : ' Check the edges on the room floor; Redo cutout touches any up.') + (saved.skipped ? ' ' + saved.skipped + ' with a joined photo and no cutout half picked were skipped.' : '');
    if (tab === 'lot') draw();
  }

  /* ---------- Google Photos (Picker API) ---------- */
  var GP = { show: false, msg: '' };
  function clientId() { var v = ''; try { v = localStorage.getItem('ms_gp_client') || ''; } catch (e) {} return v || SITE.GOOGLE_CLIENT_ID || ''; }
  function gpPanel() {
    if (!GP.show) return '';
    var id = clientId();
    return '<div class="card gp"><div class="row" style="margin:0;justify-content:space-between"><b>Google Photos</b><button class="btn line" data-lgphide="1">Hide</button></div>' +
      (GP.msg ? '<p class="ok">' + esc(GP.msg) + '</p>' : '') +
      (id ? '' : '<p>Google Photos needs a one-time setup on <b>Debbie\'s Google account</b>. After that, you and Debbie each pick from your own library.</p><ol class="gp-steps">' +
        '<li>Open <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">Google Cloud: new project</a> (signed in as Debbie) and name it <b>Moving sale</b>.</li>' +
        '<li>Turn on the <a href="https://console.cloud.google.com/apis/library/photospicker.googleapis.com" target="_blank" rel="noopener">Google Photos Picker API</a> for that project.</li>' +
        '<li>Open the <a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noopener">sign-in (OAuth) screen setup</a>: choose External, app name Moving sale. Leave it in Testing and add both Gmail addresses (rdashare@gmail.com and Debbie\'s) as test users.</li>' +
        '<li>Open <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Clients</a> → Create client → Web application. Under Authorized JavaScript origins add <b>https://mustangmovingsale.github.io</b> and <b>' + esc(location.origin) + '</b>.</li>' +
        '<li>Copy the Client ID it shows and paste it here:</li></ol>') +
      '<div class="row"><input id="gpClient" value="' + esc(id) + '" placeholder="1234-abc.apps.googleusercontent.com" style="flex:1;min-width:220px"><button class="btn navy" data-lgpsave="1">Save</button></div>' +
      '<p class="small">Albums: the Google Photos picker doesn\'t list albums as folders. Search by the album\'s name in it. Albums other people shared with you show up only after you add them to your own library, so we\'ll check yours when we try it.</p></div>';
  }
  GP.start = function () {
    var id = clientId(); if (!id) { GP.show = true; draw(); return; }
    GP.show = true; GP.msg = 'Opening Google sign-in…'; draw();
    loadGis().then(function () {
      return new Promise(function (res, rej) {
        var tc = google.accounts.oauth2.initTokenClient({ client_id: id, scope: 'https://www.googleapis.com/auth/photospicker.mediaitems.readonly',
          callback: function (t) { if (t && t.access_token) res(t.access_token); else rej(new Error('Google sign-in was cancelled.')); }, error_callback: function () { rej(new Error('Google sign-in was closed.')); } });
        tc.requestAccessToken({ prompt: 'select_account' });
      });
    }).then(function (tok) {
      GP.tok = tok;
      return gfetch('https://photospicker.googleapis.com/v1/sessions', { method: 'POST', body: '{}' });
    }).then(function (s) {
      GP.session = s; GP.msg = 'Pick your pictures in the Google Photos window, then tap Done there. This page waits for you.'; draw();
      var w = window.open(s.pickerUri + '/autoclose', 'gphotos', 'width=1000,height=760');
      if (!w) { GP.msg = 'Your browser blocked the Google Photos window. Allow pop-ups for this page and tap the button again.'; draw(); throw new Error('blocked'); }
      return poll(s);
    }).then(function () { return listAll(GP.session.id); })
      .then(function (items) { return bring(items.filter(function (m) { return m.type !== 'VIDEO'; })); })
      .catch(function (e) { if (e.message !== 'blocked') { GP.msg = e.message; draw(); } });
  };
  function loadGis() { if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve(); return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = res; s.onerror = function () { rej(new Error('Google sign-in could not load.')); }; document.head.appendChild(s); }); }
  function gfetch(url, o) {
    o = o || {}; o.headers = { Authorization: 'Bearer ' + GP.tok, 'Content-Type': 'application/json' };
    return fetch(url, o).then(function (r) { if (!r.ok) throw new Error('Google Photos said ' + r.status + '. Try again.'); return r.status === 204 ? {} : r.json(); });
  }
  function poll(s) {
    var every = Math.max(2000, parseFloat((s.pollingConfig || {}).pollInterval || '4') * 1000), until = Date.now() + 25 * 60000;
    return new Promise(function (res, rej) {
      var tick = function () {
        gfetch('https://photospicker.googleapis.com/v1/sessions/' + s.id).then(function (x) { if (x.mediaItemsSet) res(); else if (Date.now() > until) rej(new Error('Google Photos timed out. Tap the button to try again.')); else setTimeout(tick, every); }).catch(rej);
      };
      tick();
    });
  }
  function listAll(sid) {
    var out = [];
    var page = function (tok) { return gfetch('https://photospicker.googleapis.com/v1/mediaItems?sessionId=' + sid + '&pageSize=100' + (tok ? '&pageToken=' + tok : '')).then(function (r) { out = out.concat(r.mediaItems || []); return r.nextPageToken ? page(r.nextPageToken) : out; }); };
    return page('');
  }
  // Copy the picked photos into the sale's storage (on the Google script), and keep small previews here for sorting.
  function bring(items) {
    if (!items.length) { GP.msg = 'No pictures were picked.'; draw(); return; }
    GP.msg = items.length + ' pictures picked. Copying them into the sale…'; saved = null; draw();
    var start = P.length, chain = Promise.resolve(), n = 0;
    track(new Promise(function (res) { setTimeout(function () { chain.then(res, res); }, 0); }));
    var meta = function (m) { return { id: m.id, baseUrl: m.mediaFile.baseUrl, filename: m.mediaFile.filename || '' }; };
    if (Api.demo) { // preview: no Google script yet, so the page fetches the pictures itself
      items.forEach(function (m) { chain = chain.then(function () {
        return fetch(m.mediaFile.baseUrl + '=w1600-h1600', { headers: { Authorization: 'Bearer ' + GP.tok } }).then(function (r) { return r.blob(); }).then(function (b) { return decode(new File([b], m.mediaFile.filename || 'photo.jpg', { type: b.type })); })
          .then(function (d) { if (d) { P.push({ id: 'g' + m.id, name: m.mediaFile.filename || 'photo.jpg', time: Date.parse(m.createTime) || 0, timeSrc: 'google', thumb: d.thumb, full: d.full, url: '' }); return score(P[P.length - 1]); } })
          .then(function () { n++; setBusy('Copying from Google Photos: ' + n + ' of ' + items.length + '…'); });
      }); });
    } else {
      for (var i = 0; i < items.length; i += 20) (function (part) {
        chain = chain.then(function () {
          return call('gpCopy', { token: GP.tok, items: part.map(meta) }).then(function (r) {
            return Promise.all(r.items.map(function (x) {
              var m = part.filter(function (q) { return q.id === x.id; })[0]; if (!x.url) return;
              P.push({ id: 'g' + x.id, name: m.mediaFile.filename || 'photo.jpg', time: Date.parse(m.createTime) || 0, timeSrc: 'google', thumb: x.thumb, full: '', url: x.url });
              return score(P[P.length - 1]);
            })).then(function () { n += part.length; setBusy('Copying from Google Photos: ' + n + ' of ' + items.length + '…'); });
          });
        });
      })(items.slice(i, i + 20));
    }
    return chain.then(function () {
      gfetch('https://photospicker.googleapis.com/v1/sessions/' + GP.session.id, { method: 'DELETE' }).catch(function () {});
      busy = ''; GP.msg = ''; GP.show = false; note = (P.length - start) + ' pictures came in from Google Photos.'; regroup(true); draw(); findJoins(start);
    }).catch(function (e) { busy = ''; GP.msg = 'Copying stopped: ' + e.message; draw(); });
  }

  return { view: view, wire: wire, click: click, draw: draw, cutsSaved: cutsSaved, cutsDone: cutsDone, setRoom: function (r) { S.room = r; } };
})();
