/* "Make cutout" (Part 1, Dec 18): removes a photo's background right in the browser, for free.
   Uses an open-source model that ships with the site (bgr/ folder, downloaded once, ~45 MB, then cached).
   If that can't run, a simple color-based cutout is used instead. Erase/Restore brush, Undo, Start over,
   or upload an already-clean photo. Saves a trimmed picture with a see-through background as the item's cutout.
   Uses globals from admin.html: A, call, $, esc, itemOf. */
var Cutout = (function () {
  var MAX = 1000;              // working size (longest side)
  var it = null, onDone = null, src = null, mask = null, view = null, undo = [], tool = 'erase', size = 28, busy = false, painting = false, aiState = '';
  var dlg = null;

  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function ensure() {
    if (dlg) return;
    dlg = el('<dialog class="cutdlg"><div class="cut-hd"><b id="cutTitle">Make cutout</b><button class="btn line" data-cutx="1">Close</button></div>' +
      '<div class="cut-body"><div class="cut-left"><div class="cut-pick" id="cutPick"></div>' +
      '<div class="cut-stage" id="cutStage"><canvas id="cutCv"></canvas><div class="cut-wait" id="cutWait" hidden></div></div></div>' +
      '<div class="cut-side"><p class="small" id="cutMsg">Pick the photo to cut out.</p>' +
      '<div class="row"><button class="btn navy" id="cutRun">✨ Remove background</button></div>' +
      '<div class="cut-tools"><span class="lbl">Touch up with the brush</span><div class="row" style="margin-top:4px">' +
      '<button class="btn line on" data-ctool="erase">Erase</button><button class="btn line" data-ctool="restore">Restore</button></div>' +
      '<label style="margin-top:8px">Brush size<input type="range" id="cutSize" min="6" max="90" value="28"></label>' +
      '<div class="row"><button class="btn line" id="cutUndo">↶ Undo</button><button class="btn line" id="cutReset">Start over</button></div></div>' +
      '<label style="margin-top:10px">Or upload a photo that already has a clean background<input type="file" id="cutFile" accept="image/*"></label>' +
      '<div class="row" style="margin-top:14px"><button class="btn green" id="cutSave">Save cutout</button><span id="cutSaving"></span></div>' +
      '<p class="small">Your photo never leaves your browser while it\'s being cut out. The first cutout downloads the free cutout tool (about 45 MB, once).</p></div></div></dialog>');
    document.body.appendChild(dlg);
    dlg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.cutx) dlg.close();
      else if (b.dataset.ctool) { tool = b.dataset.ctool; dlg.querySelectorAll('[data-ctool]').forEach(function (x) { x.classList.toggle('on', x === b); }); }
      else if (b.dataset.cpick !== undefined) loadSrc(it.photos[+b.dataset.cpick]);
    });
    $('cutRun').onclick = runAI;
    $('cutUndo').onclick = function () { if (undo.length) { mask.getContext('2d').putImageData(undo.pop(), 0, 0); draw(); } };
    $('cutReset').onclick = function () { if (!src) return; pushUndo(); var m = mask.getContext('2d'); m.globalCompositeOperation = 'source-over'; m.fillStyle = '#fff'; m.fillRect(0, 0, mask.width, mask.height); draw(); msg('Back to the whole photo. Tap "Remove background" to try again.'); };
    $('cutSize').oninput = function () { size = +this.value; };
    $('cutFile').onchange = function (e) { var f = e.target.files[0]; if (!f) return; var u = URL.createObjectURL(f); loadSrc(u, true); };
    $('cutSave').onclick = saveCut;
    var cv = $('cutCv');
    cv.onpointerdown = function (e) { if (!src || busy) return; painting = true; pushUndo(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} paint(e); };
    cv.onpointermove = function (e) { if (painting) paint(e); };
    cv.onpointerup = cv.onpointercancel = function () { painting = false; };
  }
  function msg(t) { $('cutMsg').textContent = t; }
  function wait(t) { var w = $('cutWait'); w.hidden = !t; w.textContent = t || ''; }

  function open(id, done) {
    ensure(); it = itemOf(id); onDone = done; if (!it) return;
    $('cutTitle').textContent = 'Make cutout: #' + it.id + ' ' + it.name;
    $('cutPick').innerHTML = it.photos.length > 1 ? '<span class="small">Photo to use:</span> ' + it.photos.map(function (p, k) { return '<button class="cut-th" data-cpick="' + k + '"><img src="' + esc(p) + '" alt=""></button>'; }).join('') : '';
    $('cutSaving').textContent = ''; undo = [];
    dlg.showModal();
    if (it.photos[0]) loadSrc(it.photos[0]); else { src = null; msg('This item has no photo yet. Upload a clean photo below.'); }
  }

  // Load the photo into the working canvases (src = photo, mask = what stays; white = keep).
  function loadSrc(url, isUpload) {
    var im = new Image(); im.crossOrigin = 'anonymous';
    wait('Loading the photo…');
    im.onload = function () {
      var s = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * s), h = Math.round(im.naturalHeight * s);
      src = document.createElement('canvas'); src.width = w; src.height = h; var c = src.getContext('2d'); c.drawImage(im, 0, 0, w, h);
      try { c.getImageData(0, 0, 1, 1); } catch (e) { src = null; wait(''); msg('This photo can\'t be edited here. Download it and upload it with the button below.'); return; }
      mask = document.createElement('canvas'); mask.width = w; mask.height = h;
      var m = mask.getContext('2d'); m.fillStyle = '#fff'; m.fillRect(0, 0, w, h);
      if (isUpload) { // keep any see-through areas the uploaded picture already has
        var d = c.getImageData(0, 0, w, h).data, md = m.getImageData(0, 0, w, h), clear = 0;
        for (var k = 3; k < d.length; k += 4) { md.data[k] = d[k]; md.data[k - 1] = md.data[k - 2] = md.data[k - 3] = 255; if (d[k] < 250) clear++; }
        m.putImageData(md, 0, 0);
        msg(clear > w * h * 0.05 ? 'Clean photo loaded. Touch it up if needed, then Save cutout.' : 'Photo loaded. Tap "Remove background" to cut it out, or Save it as is.');
      } else msg('Tap "Remove background". It takes a few seconds.');
      undo = []; var cv = $('cutCv'); cv.width = w; cv.height = h; draw(); wait('');
    };
    im.onerror = function () { wait(''); msg('The photo could not be loaded. Upload it with the button below.'); };
    im.src = url;
  }
  // Show the result on a checkerboard so see-through parts are easy to spot.
  function draw() {
    var cv = $('cutCv'), c = cv.getContext('2d'), w = cv.width, h = cv.height;
    var t = document.createElement('canvas'); t.width = w; t.height = h; var tc = t.getContext('2d');
    tc.drawImage(src, 0, 0); tc.globalCompositeOperation = 'destination-in'; tc.drawImage(mask, 0, 0);
    c.clearRect(0, 0, w, h); c.drawImage(t, 0, 0);
    view = t;
  }
  function pushUndo() { if (mask) { undo.push(mask.getContext('2d').getImageData(0, 0, mask.width, mask.height)); if (undo.length > 20) undo.shift(); } }
  function paint(e) {
    var cv = $('cutCv'), r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * cv.width, y = (e.clientY - r.top) / r.height * cv.height;
    var m = mask.getContext('2d'), rad = size * cv.width / r.width / 2;
    var g = m.createRadialGradient(x, y, rad * 0.5, x, y, rad);
    if (tool === 'erase') { m.globalCompositeOperation = 'destination-out'; g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); }
    else { m.globalCompositeOperation = 'source-over'; g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); }
    m.fillStyle = g; m.beginPath(); m.arc(x, y, rad, 0, 7); m.fill(); m.globalCompositeOperation = 'source-over';
    draw();
  }

  /* ---------- background removal ---------- */
  // Keep the cutout tool (bgr/, ~53 MB) in a permanent browser store, so it downloads once per computer.
  // Bump BGR_VER whenever the files in bgr/ are replaced: the old copy is then dropped and the new one saved.
  var BGR_VER = 'ms-bgr-v1', hooked = false;
  function keepTool() {
    if (hooked || !window.caches || !window.fetch) return; hooked = true;
    var base = new URL('bgr/', location.href).href, real = window.fetch.bind(window);
    caches.keys().then(function (ks) { ks.forEach(function (k) { if (/^ms-bgr-/.test(k) && k !== BGR_VER) caches.delete(k); }); }).catch(function () {});
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : input && input.url;
      if (!url || String(url).indexOf(base) !== 0 || (init && init.method && init.method !== 'GET')) return real(input, init);
      return caches.open(BGR_VER).then(function (c) {
        return c.match(url).then(function (hit) {
          return hit || real(input, init).then(function (r) { if (r && r.ok) c.put(url, r.clone()).catch(function () {}); return r; });
        });
      }).catch(function () { return real(input, init); });
    };
  }
  function loadLib() {
    keepTool();
    if (window.ImglyRemoveBackground) return Promise.resolve();
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = 'bgr/bgremove.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  function runAI() {
    if (!src || busy) return;
    busy = true; pushUndo(); wait('Getting the cutout tool ready…');
    var base = new URL('bgr/', location.href).href;
    loadLib().then(function () {
      return new Promise(function (res) { src.toBlob(res, 'image/png'); });
    }).then(function (blob) {
      return window.ImglyRemoveBackground(blob, { publicPath: base, model: 'small', proxyToWorker: false, output: { format: 'image/png' },
        progress: function (k, cur, tot) { if (/fetch/.test(k) && tot) wait('Downloading the cutout tool (first time only): ' + Math.round(cur / tot * 100) + '%'); else wait('Cutting out the background… the page may pause for a few seconds.'); } });
    }).then(function (out) {
      return createImageBitmap(out);
    }).then(function (bmp) {
      var t = document.createElement('canvas'); t.width = mask.width; t.height = mask.height; var tc = t.getContext('2d'); tc.drawImage(bmp, 0, 0, t.width, t.height);
      var d = tc.getImageData(0, 0, t.width, t.height), m = mask.getContext('2d'), md = m.createImageData(t.width, t.height);
      for (var k = 0; k < d.data.length; k += 4) { var a = d.data[k + 3]; a = a < 40 ? 0 : a; md.data[k] = md.data[k + 1] = md.data[k + 2] = 255; md.data[k + 3] = a; }
      m.putImageData(md, 0, 0); keepBiggest(); draw();
      aiState = 'ok'; msg('Done. Check the edges: use Erase or Restore to touch up, then Save cutout.');
    }).catch(function (e) {
      console.warn('AI cutout failed, using the simple cutout', e);
      aiState = 'fail'; quickCut(); draw();
      msg('The smart cutout could not run on this device, so a simple one was used. Touch it up with the brush, or upload a clean photo.');
    }).then(function () { busy = false; wait(''); });
  }
  // Drop specks: keep only the largest connected shape (plus anything close to it).
  function keepBiggest(mk) {
    mk = mk || mask;
    var w = mk.width, h = mk.height, m = mk.getContext('2d'), md = m.getImageData(0, 0, w, h), a = md.data;
    var lab = new Int32Array(w * h), best = 0, bestN = 0, cur = 0, stack = [];
    for (var p = 0; p < w * h; p++) {
      if (lab[p] || a[p * 4 + 3] < 128) continue;
      cur++; var n = 0; stack.push(p); lab[p] = cur;
      while (stack.length) { var q = stack.pop(); n++; var x = q % w, y = (q - x) / w;
        if (x > 0 && !lab[q - 1] && a[(q - 1) * 4 + 3] >= 128) { lab[q - 1] = cur; stack.push(q - 1); }
        if (x < w - 1 && !lab[q + 1] && a[(q + 1) * 4 + 3] >= 128) { lab[q + 1] = cur; stack.push(q + 1); }
        if (y > 0 && !lab[q - w] && a[(q - w) * 4 + 3] >= 128) { lab[q - w] = cur; stack.push(q - w); }
        if (y < h - 1 && !lab[q + w] && a[(q + w) * 4 + 3] >= 128) { lab[q + w] = cur; stack.push(q + w); } }
      if (n > bestN) { bestN = n; best = cur; }
    }
    if (!best) return;
    // grow the kept shape a little so soft edges stay
    var keep = new Uint8Array(w * h), R = Math.max(3, Math.round(Math.max(w, h) / 150));
    for (p = 0; p < w * h; p++) if (lab[p] === best) keep[p] = 1;
    for (var it2 = 0; it2 < R; it2++) { var nk = keep.slice(); for (p = 0; p < w * h; p++) if (!keep[p]) { var x2 = p % w; if ((x2 > 0 && keep[p - 1]) || (x2 < w - 1 && keep[p + 1]) || (p >= w && keep[p - w]) || (p < w * h - w && keep[p + w])) nk[p] = 1; } keep = nk; }
    for (p = 0; p < w * h; p++) if (!keep[p]) a[p * 4 + 3] = 0;
    m.putImageData(md, 0, 0);
  }
  // Simple fallback: remove colors that match the photo's edges, flooding in from the border.
  function quickCut() {
    var w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data;
    var sum = [0, 0, 0], n = 0, P = function (x, y) { var i = (y * w + x) * 4; sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; n++; };
    for (var x = 0; x < w; x += 4) { P(x, 0); P(x, h - 1); } for (var y = 0; y < h; y += 4) { P(0, y); P(w - 1, y); }
    var bg = [sum[0] / n, sum[1] / n, sum[2] / n], tol = 48 * 48 * 3;
    var seen = new Uint8Array(w * h), st = [];
    for (x = 0; x < w; x++) { st.push(x, (h - 1) * w + x); } for (y = 0; y < h; y++) { st.push(y * w, y * w + w - 1); }
    var m = mask.getContext('2d'), md = m.getImageData(0, 0, w, h);
    while (st.length) {
      var p = st.pop(); if (seen[p]) continue; seen[p] = 1;
      var i = p * 4, dr = d[i] - bg[0], dg = d[i + 1] - bg[1], db = d[i + 2] - bg[2];
      if (dr * dr + dg * dg + db * db > tol) continue;
      md.data[i + 3] = 0; var px = p % w;
      if (px > 0) st.push(p - 1); if (px < w - 1) st.push(p + 1); if (p >= w) st.push(p - w); if (p < w * h - w) st.push(p + w);
    }
    m.putImageData(md, 0, 0);
  }

  /* ---------- save ---------- */
  function saveCut() {
    if (!src || busy) return;
    draw();
    var w = view.width, h = view.height, a = view.getContext('2d').getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { msg('Nothing is left to save. Tap Start over.'); return; }
    var cw = x1 - x0 + 1, ch = y1 - y0 + 1, s = Math.min(1, 760 / Math.max(cw, ch));
    var o = document.createElement('canvas'); o.width = Math.round(cw * s); o.height = Math.round(ch * s);
    o.getContext('2d').drawImage(view, x0, y0, cw, ch, 0, 0, o.width, o.height);
    var data = o.toDataURL('image/webp', 0.86); if (data.indexOf('data:image/webp') !== 0) data = o.toDataURL('image/png');
    var ext = data.indexOf('image/webp') > 0 ? '.webp' : '.png';
    busy = true; $('cutSaving').textContent = 'Saving…';
    call('upload', { images: [{ name: 'cutout-' + it.id + ext, data: data }] }).then(function (u) {
      return call('updateItem', { id: it.id, cut: u.urls[0] }).then(function () { return u.urls[0]; });
    }).then(function (url) {
      busy = false; $('cutSaving').textContent = ''; dlg.close(); if (onDone) onDone(url);
    }).catch(function (e) { busy = false; $('cutSaving').innerHTML = '<span class="err">' + esc(e.message) + '</span>'; });
  }

  // Add a lot (Part 4): cut out many photos in a row with no dialog. Resolves to a trimmed see-through picture (data URL).
  function auto(url) {
    return new Promise(function (res, rej) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { res(im); }; im.onerror = rej; im.src = url; }).then(function (im) {
      var s = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * s), h = Math.round(im.naturalHeight * s);
      var sc = document.createElement('canvas'); sc.width = w; sc.height = h; sc.getContext('2d').drawImage(im, 0, 0, w, h);
      return loadLib().then(function () { return new Promise(function (r) { sc.toBlob(r, 'image/png'); }); })
        .then(function (blob) { return window.ImglyRemoveBackground(blob, { publicPath: new URL('bgr/', location.href).href, model: 'small', proxyToWorker: false, output: { format: 'image/png' } }); })
        .then(function (out) { return createImageBitmap(out); })
        .then(function (bmp) {
          var mk = document.createElement('canvas'); mk.width = w; mk.height = h; var mc = mk.getContext('2d'); mc.drawImage(bmp, 0, 0, w, h);
          var md = mc.getImageData(0, 0, w, h); for (var k = 0; k < md.data.length; k += 4) { var a = md.data[k + 3]; md.data[k] = md.data[k + 1] = md.data[k + 2] = 255; md.data[k + 3] = a < 40 ? 0 : a; } mc.putImageData(md, 0, 0);
          keepBiggest(mk);
          var v = document.createElement('canvas'); v.width = w; v.height = h; var vc = v.getContext('2d'); vc.drawImage(sc, 0, 0); vc.globalCompositeOperation = 'destination-in'; vc.drawImage(mk, 0, 0);
          var a = vc.getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = -1, y1 = -1;
          for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          if (x1 < 0) throw new Error('Nothing was found in the photo.');
          var cw = x1 - x0 + 1, ch = y1 - y0 + 1, z = Math.min(1, 760 / Math.max(cw, ch)), o = document.createElement('canvas'); o.width = Math.round(cw * z); o.height = Math.round(ch * z);
          o.getContext('2d').drawImage(v, x0, y0, cw, ch, 0, 0, o.width, o.height);
          var data = o.toDataURL('image/webp', 0.86); return data.indexOf('data:image/webp') === 0 ? data : o.toDataURL('image/png');
        });
    });
  }
  return { open: open, auto: auto };
})();
