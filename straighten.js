/* Straighten (Part 4, Dec 18): fixes a photo or cutout taken at a slight angle so it looks front-on.
   Pure geometry, no AI: drag the 4 corners onto the front face of the piece (or use Tilt / Auto level),
   and the picture is re-projected to a flat rectangle. It never invents new parts of an item.
   Straighten.open(url, done(dataUrl), { title, cut }) — cut = picture has see-through parts (keep them). */
var Straighten = (function () {
  var tip = 0, dlg = null, im = null, W = 0, H = 0, base = null, q = null, tilt = 0, drag = -1, done = null, opts = {}, showRes = false;

  function el(h) { var d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; }
  function $s(id) { return document.getElementById(id); }
  function ensure() {
    if (dlg) return;
    dlg = el('<dialog class="cutdlg stdlg"><div class="cut-hd"><b id="stTitle">Straighten</b><button class="btn line" data-stx="1">Close</button></div>' +
      '<div class="cut-body"><div><div class="cut-stage st-stage" id="stStage"><canvas id="stCv"></canvas></div></div>' +
      '<div class="cut-side"><p class="small" id="stMsg">Drag the 4 round corners onto the front corners of the piece (the edges that should be straight up and level). The picture is squared up to match.</p>' +
      '<label>Tilt (turn left or right) <span id="stTv">0°</span><input type="range" id="stTilt" min="-20" max="20" step="0.25" value="0"></label>' +
      '<label>Tip back or forward <span id="stPv">0</span><input type="range" id="stTip" min="-40" max="40" step="1" value="0"></label>' +
      '<p class="small" style="margin-top:-2px">Photo taken from above, so the piece looks like it leans toward you? Slide Tip to the right to tip it back.</p>' +
      '<div class="row"><button class="btn line" id="stAuto">✨ Auto level</button><button class="btn line" id="stReset">Start over</button></div>' +
      '<div class="row"><button class="btn line" id="stPrev">👁 Preview result</button></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn green" id="stSave">Use the straightened picture</button></div>' +
      '<p class="small">This only turns and squares up the real photo. It never makes up a new view of an item.</p></div></div></dialog>');
    document.body.appendChild(dlg);
    dlg.addEventListener('click', function (e) { var b = e.target.closest('[data-stx]'); if (b) dlg.close(); });
    $s('stTip').oninput = function () { tip = +this.value; $s('stPv').textContent = tip > 0 ? 'back ' + tip : tip < 0 ? 'forward ' + (-tip) : '0'; showRes = false; draw(); };
    $s('stTilt').oninput = function () { tilt = +this.value; $s('stTv').textContent = tilt + '°'; showRes = false; draw(); };
    $s('stAuto').onclick = function () { var a = autoAngle(); tilt = Math.max(-20, Math.min(20, Math.round(a * 4) / 4)); $s('stTilt').value = tilt; $s('stTv').textContent = tilt + '°'; showRes = false; draw();
      msg(Math.abs(a) < 0.3 ? 'It already looks level. Drag the corners if it leans toward or away from the camera.' : 'Leveled by ' + tilt + '°. Check it with Preview, or fine-tune with the corners.'); };
    $s('stReset').onclick = function () { reset(); draw(); };
    $s('stPrev').onclick = function () { showRes = !showRes; this.textContent = showRes ? '✏️ Back to the corners' : '👁 Preview result'; draw(); };
    $s('stSave').onclick = save;
    var cv = $s('stCv');
    cv.onpointerdown = function (e) {
      if (showRes) return; var p = pt(e), Q = quad(), best = -1, bd = 1e9;
      Q.forEach(function (c, k) { var d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < bd) { bd = d; best = k; } });
      var r = cv.getBoundingClientRect(), tol = 40 * cv.width / r.width;
      if (bd < tol) { drag = best; bakeTilt(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} }
    };
    cv.onpointermove = function (e) { if (drag < 0) return; var p = pt(e); q[drag] = [Math.max(-W * .2, Math.min(W * 1.2, p[0])), Math.max(-H * .2, Math.min(H * 1.2, p[1]))]; draw(); };
    cv.onpointerup = cv.onpointercancel = function () { drag = -1; };
  }
  function msg(t) { $s('stMsg').textContent = t; }
  function pt(e) { var cv = $s('stCv'), r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width - PAD, (e.clientY - r.top) / r.height * cv.height - PAD]; }
  var PAD = 40;

  function open(url, cb, o) {
    ensure(); done = cb; opts = o || {}; showRes = false; $s('stPrev').textContent = '👁 Preview result';
    $s('stTitle').textContent = 'Straighten' + (opts.title ? ': ' + opts.title : '');
    im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = function () {
      var s = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)); W = Math.round(im.naturalWidth * s); H = Math.round(im.naturalHeight * s);
      base = document.createElement('canvas'); base.width = W; base.height = H; base.getContext('2d').drawImage(im, 0, 0, W, H);
      try { base.getContext('2d').getImageData(0, 0, 1, 1); } catch (e) { msg('This picture can\'t be edited here (it is stored on another site).'); return; }
      var cv = $s('stCv'); cv.width = W + PAD * 2; cv.height = H + PAD * 2; reset(); draw();
    };
    im.onerror = function () { msg('The picture could not be loaded.'); };
    im.src = url; dlg.showModal();
  }
  function reset() { var i = opts.cut ? 0 : Math.round(Math.min(W, H) * 0.02); q = [[i, i], [W - i, i], [W - i, H - i], [i, H - i]]; tilt = 0; tip = 0; if ($s('stTilt')) { $s('stTilt').value = 0; $s('stTv').textContent = '0°'; $s('stTip').value = 0; $s('stPv').textContent = '0'; } }
  // The quad actually used: corners turned by the tilt around their middle (shrunk so a full photo stays inside).
  function quad() {
    var Q = turned();
    if (!tip) return Q;
    // Tip back: the top of the piece ends up smaller than its bottom (cutouts widen the top sample, photos narrow the bottom).
    var t = tip / 100, wt = Q[1][0] - Q[0][0], wb = Q[2][0] - Q[3][0];
    Q = Q.map(function (c) { return c.slice(); });
    if (opts.cut) { Q[0][0] -= t * wt / 2; Q[1][0] += t * wt / 2; }
    else { Q[3][0] += t * wb / 2; Q[2][0] -= t * wb / 2; }
    return Q;
  }
  function turned() {
    if (!tilt) return q;
    var a = tilt * Math.PI / 180, cx = 0, cy = 0; q.forEach(function (c) { cx += c[0] / 4; cy += c[1] / 4; });
    var k = opts.cut ? 1 : fitScale(a);
    return q.map(function (c) { var x = (c[0] - cx) * k, y = (c[1] - cy) * k; return [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]; });
  }
  function fitScale(a) { var w = q[1][0] - q[0][0], h = q[3][1] - q[0][1], c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return Math.min(w / (w * c + h * s), h / (w * s + h * c)); }
  function bakeTilt() { if (tilt || tip) { q = quad(); tilt = 0; tip = 0; $s('stTilt').value = 0; $s('stTv').textContent = '0°'; $s('stTip').value = 0; $s('stPv').textContent = '0'; } }

  function draw() {
    var cv = $s('stCv'), c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height);
    if (showRes) { var r = result(900); var s = Math.min((cv.width) / r.width, (cv.height) / r.height); c.drawImage(r, (cv.width - r.width * s) / 2, (cv.height - r.height * s) / 2, r.width * s, r.height * s); return; }
    c.drawImage(base, PAD, PAD);
    var Q = quad().map(function (p) { return [p[0] + PAD, p[1] + PAD]; });
    c.save(); c.fillStyle = 'rgba(20,30,50,.45)'; c.beginPath(); c.rect(0, 0, cv.width, cv.height); c.moveTo(Q[0][0], Q[0][1]); for (var k = 3; k >= 0; k--) c.lineTo(Q[k][0], Q[k][1]); c.closePath(); c.fill('evenodd'); c.restore();
    c.strokeStyle = '#E3A946'; c.lineWidth = Math.max(2, W / 400); c.beginPath(); Q.forEach(function (p, k) { k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath(); c.stroke();
    // thin guide lines inside so leaning edges are easy to see
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1;
    for (var t = 1; t < 4; t++) { var u = t / 4; line(c, lerp(Q[0], Q[1], u), lerp(Q[3], Q[2], u)); line(c, lerp(Q[0], Q[3], u), lerp(Q[1], Q[2], u)); }
    var rr = Math.max(9, W / 70); Q.forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], rr, 0, 7); c.fillStyle = '#1F3A5F'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); });
  }
  function lerp(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
  function line(c, a, b) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }

  /* ---------- the math: map the quad to a flat rectangle ---------- */
  function homography(src, dst) { // 4 point pairs -> 3x3 matrix (dst -> src when called with swapped args)
    var A = [], B = [];
    for (var i = 0; i < 4; i++) {
      var x = src[i][0], y = src[i][1], u = dst[i][0], v = dst[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
    }
    var h = solve(A, B); return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
  }
  function solve(A, b) {
    var n = b.length, M = A.map(function (r, i) { return r.concat([b[i]]); });
    for (var c = 0; c < n; c++) {
      var p = c; for (var r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      var t = M[c]; M[c] = M[p]; M[p] = t;
      for (r = 0; r < n; r++) if (r !== c) { var f = M[r][c] / M[c][c]; for (var k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map(function (r, i) { return r[n] / r[i]; });
  }
  function result(maxSide) {
    var Q = quad(), wTop = Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]), wBot = Math.hypot(Q[2][0] - Q[3][0], Q[2][1] - Q[3][1]),
      hL = Math.hypot(Q[3][0] - Q[0][0], Q[3][1] - Q[0][1]), hR = Math.hypot(Q[2][0] - Q[1][0], Q[2][1] - Q[1][1]);
    var ow = Math.max(wTop, wBot), oh = Math.max(hL, hR), s = Math.min(1, (maxSide || 1600) / Math.max(ow, oh));
    ow = Math.max(8, Math.round(ow * s)); oh = Math.max(8, Math.round(oh * s));
    var Hm = homography([[0, 0], [ow, 0], [ow, oh], [0, oh]], Q); // output pixel -> source pixel
    var sd = base.getContext('2d').getImageData(0, 0, W, H).data, out = document.createElement('canvas'); out.width = ow; out.height = oh;
    var oc = out.getContext('2d'), od = oc.createImageData(ow, oh), D = od.data, keepClear = !!opts.cut;
    for (var y = 0; y < oh; y++) for (var x = 0; x < ow; x++) {
      var X = x + 0.5, Y = y + 0.5, z = Hm[6] * X + Hm[7] * Y + 1, sx = (Hm[0] * X + Hm[1] * Y + Hm[2]) / z - 0.5, sy = (Hm[3] * X + Hm[4] * Y + Hm[5]) / z - 0.5, o = (y * ow + x) * 4;
      if (sx < -0.5 || sy < -0.5 || sx > W - 0.5 || sy > H - 0.5) { if (keepClear) { D[o + 3] = 0; continue; } sx = Math.max(0, Math.min(W - 1, sx)); sy = Math.max(0, Math.min(H - 1, sy)); }
      var x0 = Math.max(0, Math.min(W - 1, Math.floor(sx))), y0 = Math.max(0, Math.min(H - 1, Math.floor(sy))), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), fx = Math.max(0, sx - x0), fy = Math.max(0, sy - y0);
      for (var ch = 0; ch < 4; ch++) {
        var a = sd[(y0 * W + x0) * 4 + ch], b = sd[(y0 * W + x1) * 4 + ch], c2 = sd[(y1 * W + x0) * 4 + ch], d = sd[(y1 * W + x1) * 4 + ch];
        D[o + ch] = (a * (1 - fx) + b * fx) * (1 - fy) + (c2 * (1 - fx) + d * fx) * fy;
      }
    }
    oc.putImageData(od, 0, 0);
    return keepClear ? trim(out) : out;
  }
  function trim(cv) {
    var w = cv.width, h = cv.height, a = cv.getContext('2d').getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return cv;
    var o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(cv, -x0, -y0); return o;
  }
  // Auto level: the most common lean of strong near-vertical and near-horizontal edges.
  function autoAngle() {
    var s = Math.min(1, 700 / Math.max(W, H)), w = Math.round(W * s), h = Math.round(H * s), c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.filter = 'blur(1px)'; g.drawImage(base, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h).data, L = new Float32Array(w * h);
    for (var i = 0; i < w * h; i++) L[i] = d[i * 4 + 3] < 30 ? -1 : d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
    var bins = new Float32Array(161), devs = [], ws = []; // -20..20 in 0.25 steps
    for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
      var p = y * w + x; if (L[p] < 0 || L[p - 1] < 0 || L[p + 1] < 0 || L[p - w] < 0 || L[p + w] < 0) continue;
      if (L[p - w - 1] < 0 || L[p - w + 1] < 0 || L[p + w - 1] < 0 || L[p + w + 1] < 0) continue;
      // Sobel: steadier edge directions than simple differences
      var gx = (L[p - w + 1] + 2 * L[p + 1] + L[p + w + 1]) - (L[p - w - 1] + 2 * L[p - 1] + L[p + w - 1]),
        gy = (L[p + w - 1] + 2 * L[p + w] + L[p + w + 1]) - (L[p - w - 1] + 2 * L[p - w] + L[p - w + 1]), m = Math.hypot(gx, gy); if (m < 100) continue;
      var ang = Math.atan2(gy, gx) * 180 / Math.PI; // gradient direction; edge is 90° off
      var dev = ((ang % 90) + 90) % 90; if (dev > 45) dev -= 90; // lean from the nearest axis
      if (Math.abs(dev) > 20) continue;
      bins[Math.round((dev + 20) * 4)] += m; devs.push(dev); ws.push(m);
    }
    for (var k = 0, sm = new Float32Array(161); k < 161; k++) for (var j = -2; j <= 2; j++) if (bins[k + j] !== undefined) sm[k] += bins[k + j] * (3 - Math.abs(j));
    var best = 80; for (k = 0; k < 161; k++) if (sm[k] > sm[best]) best = k;
    // refine: weighted average of the edges close to that peak
    var pk = best / 4 - 20, sw = 0, sv = 0;
    for (k = 0; k < devs.length; k++) if (Math.abs(devs[k] - pk) <= 2) { sw += ws[k]; sv += ws[k] * devs[k]; }
    return sw ? sv / sw : pk;
  }
  function save() {
    var r = result(1600), t = opts.cut ? 'image/webp' : 'image/jpeg', data = r.toDataURL(t, 0.88);
    if (opts.cut && data.indexOf('data:image/webp') !== 0) data = r.toDataURL('image/png');
    dlg.close(); if (done) done(data);
  }
  return { open: open };
})();
