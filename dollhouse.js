/* Part 2 (Dec 18): tilted dollhouse map with 8 big edge tags and zoom: whole property -> house (or shop) -> room -> sales floor.
   Picture: img/dollhouse.jpg, painted by Gemini over a 3D layout built from the floor plan (line model draft 6). All positions below are % of the picture. */
var Dollhouse = (function () {
  var A = {"S":{"c":[23.29,29.28],"b":[17.24,21.82,29.66,36.19],"q":[[17.24,25.97],[28.57,21.82],[29.66,34.25],[18.87,36.19]]},"M":{"c":[33.93,49.03],"b":[29.74,41.71,38.2,55.8],"q":[[29.74,43.92],[36.49,41.71],[38.2,53.31],[31.06,55.8]]},"KD":{"c":[46.58,44.89],"b":[37.11,36.19,57.3,53.87],"q":[[37.11,41.71],[54.97,36.19],[57.3,47.65],[39.44,53.87]]},"LR":{"c":[63.28,43.92],"b":[57.61,31.49,69.25,55.52],"q":[[57.61,35.64],[67.39,31.49],[69.25,51.38],[59.01,55.52]]},"GS":{"c":[72.05,29.28],"b":[66.93,22.1,77.25,36.19],"q":[[66.93,25.14],[75.7,22.1],[77.25,33.43],[68.32,36.19]]},"O":{"c":[67.55,63.26],"b":[63.51,55.25,71.04,70.17],"q":[[63.51,57.73],[69.88,55.25],[71.04,67.96],[64.83,70.17]]},"B2":{"c":[76.48,60.77],"b":[70.03,52.76,82.45,68.51],"q":[[70.03,55.8],[80.75,52.76],[82.45,64.92],[71.12,68.51]]},"G":{"c":[43.87,72.1],"b":[25.47,57.73,63.04,85.64],"q":[[25.47,69.06],[61.34,57.73],[63.04,73.48],[27.8,85.64]]},"house":{"c":[51.24,52.49],"b":[19.41,17.96,84.01,88.67],"q":[[19.41,40.33],[72.36,17.96],[84.01,65.19],[27.95,88.67]]},"shop":{"c":[23.29,29.28],"b":[17.24,21.82,29.66,36.19],"q":[[17.24,25.97],[28.57,21.82],[29.66,34.25],[18.87,36.19]]}};
  var SIDES = { L: ['S', 'M', 'KD', 'G'], R: ['GS', 'LR', 'O', 'B2'] };
  var ICON = { LR: '📺', KD: '🍽️', M: '🛏️', GS: '🧳', B2: '🏋️', O: '📚', G: '🚗', S: '🔧' };
  var ORDER = ['S', 'GS', 'M', 'LR', 'KD', 'O', 'B2', 'G'];
  var view = { level: 'property', s: 1, x: 0, y: 0 }, built = false, lastOpen = '', busyT = 0;
  var el = {};
  function inQuad(p, q) { var c = false; for (var i = 0, j = q.length - 1; i < q.length; j = i++) { if (((q[i][1] > p[1]) !== (q[j][1] > p[1])) && (p[0] < (q[j][0] - q[i][0]) * (p[1] - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0])) c = !c; } return c; }
  function fit(b, pad, byWidth) {
    var w = b[2] - b[0], h = b[3] - b[1], s = byWidth ? Math.min(100 / (w * pad), 5.5) : Math.min(100 / (w * pad), 100 / (h * pad), 5.5);
    var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, x = 50 - cx * s, y = 50 - cy * s;
    x = Math.min(0, Math.max(100 - 100 * s, x)); y = Math.min(0, Math.max(100 - 100 * s, y));
    return { s: s, x: x, y: y };
  }
  function reduced() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function apply(v, level, instant) {
    view = { level: level, s: v.s, x: v.x, y: v.y };
    var st = el.stage; st.style.setProperty('--s', v.s);
    if (instant || reduced()) { st.style.transition = 'none'; }
    st.style.transform = 'translate(' + v.x + '%,' + v.y + '%) scale(' + v.s + ')';
    if (instant || reduced()) { void st.offsetWidth; st.style.transition = ''; }
    el.frame.setAttribute('data-level', level);
    el.lines.style.opacity = 0;
    clearTimeout(busyT); busyT = setTimeout(lines, instant || reduced() ? 0 : 820);
    bar();
  }
  function go(level) {
    if (level === 'property') apply({ s: 1, x: 0, y: 0 }, 'property');
    else if (level === 'house') apply(fit(A.house.b, 1.04, true), 'house');
    else if (level === 'shop') apply(fit(A.S.b, 1.7), 'shop');
  }
  function openRoom(code) {
    lastOpen = code;
    apply(fit(A[code].b, code === 'G' ? 1.05 : 1.25), 'room');
    setTimeout(function () { if (window.goRoom) window.goRoom(code); }, reduced() ? 0 : 780);
  }
  function bar() {
    var L = view.level, h = '';
    h += '<button data-dvout="1" title="Zoom back out to the front of the house">🏡 <span class="lg">Front of the house</span><span class="sm">Outside</span></button>';
    h += '<button data-dvover="1" title="See all 1.8 acres from above">🛰️ <span class="lg">Whole property (1.8 acres)</span><span class="sm">1.8 acres</span></button>';
    h += '<button data-dvgo="property" class="' + (L === 'property' ? 'on' : '') + '">🗺️ <span class="lg">House &amp; shop</span><span class="sm">Map</span></button>';
    h += '<button data-dvgo="house" class="' + (L === 'house' ? 'on' : '') + '">🔍 <span class="lg">The </span>house</button>';
    h += '<button data-dvgo="shop" class="' + (L === 'shop' ? 'on' : '') + '">🔍 <span class="lg">The </span>shop</button>';

    el.bar.innerHTML = h;
    el.hint.textContent = L === 'property' ? 'Tap a room to step inside, or tap the shop to zoom in.' : L === 'room' ? 'Opening the room…' : 'Tap a tagged room to step inside.';
  }
  function tagHtml(code, n, i) {
    var name = (window.floorName ? floorName(code) : code);
    return '<button class="dv-tag' + (n ? '' : ' soon') + '" data-dv="' + code + '" aria-label="' + name + (n ? ', ' + n + ' item' + (n === 1 ? '' : 's') : ', coming soon') + '">' +
      '<span class="ic">' + ICON[code] + '</span><span class="tx"><b>' + name + '</b><small>' + (n ? n + ' item' + (n === 1 ? '' : 's') : 'Coming soon') + '</small></span><span class="no">' + (i + 1) + '</span></button>';
  }
  function draw(counts) {
    if (!built) build();
    var num = {}; ORDER.forEach(function (c, i) { num[c] = i; });
    ['L', 'R'].forEach(function (s) {
      var list = SIDES[s].slice().sort(function (a, b) { return A[a].c[1] - A[b].c[1]; });
      el['col' + s].innerHTML = list.map(function (c) { return tagHtml(c, counts[c] || 0, num[c]); }).join('');
    });
    el.ptags.innerHTML = ORDER.map(function (c, i) { return tagHtml(c, counts[c] || 0, i); }).join('');
    el.dots.innerHTML = ORDER.map(function (c, i) { return '<button class="dv-dot" data-dv="' + c + '" style="left:' + A[c].c[0] + '%;top:' + A[c].c[1] + '%" aria-label="' + (window.floorName ? floorName(c) : c) + '"><i>' + (i + 1) + '</i></button>'; }).join('');
    if (lastOpen) { // coming back from a sales floor: start on that room and pull back out
      var back = lastOpen === 'S' ? 'shop' : 'house';
      apply(fit(A[lastOpen].b, 1.25), 'room', true); lastOpen = '';
      requestAnimationFrame(function () { requestAnimationFrame(function () { go(back); }); });
    } else { setTimeout(lines, 30); bar(); }
  }
  function lines() {
    var fr = el.frame.getBoundingClientRect(), W = fr.width, H = fr.height, svg = '';
    if (!W || getComputedStyle(el.colL).display === 'none') { el.lines.innerHTML = ''; return; }
    el.frame.querySelectorAll('.dv-col .dv-tag').forEach(function (t) {
      var c = t.getAttribute('data-dv'), r = t.getBoundingClientRect();
      var dx = (A[c].c[0] * view.s / 100 + view.x / 100) * W, dy = (A[c].c[1] * view.s / 100 + view.y / 100) * H;
      var left = t.parentNode === el.colL, tx = (left ? r.right : r.left) - fr.left, ty = r.top + r.height / 2 - fr.top;
      var off = dx < 4 || dy < 4 || dx > W - 4 || dy > H - 4;
      t.classList.toggle('away', off && view.level !== 'property');
      if (off) return;
      svg += '<path d="M' + tx + ' ' + ty + ' L' + dx + ' ' + dy + '"/><circle cx="' + tx + '" cy="' + ty + '" r="3.5"/>';
    });
    el.lines.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    el.lines.innerHTML = svg; el.lines.style.opacity = 1;
  }
  function build() {
    built = true;
    ['frame', 'stage', 'dots', 'lines', 'colL', 'colR', 'bar', 'hint', 'ptags'].forEach(function (k) { el[k] = document.getElementById('dv' + k.charAt(0).toUpperCase() + k.slice(1)); });
    el.stage.addEventListener('click', function (e) {
      if (e.target.closest('button')) return;
      var r = el.stage.getBoundingClientRect(), p = [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100];
      var L = view.level, hit = '';
      ORDER.forEach(function (c) { if (!hit && inQuad(p, A[c].q)) hit = c; });
      if (L === 'property') { if (inQuad(p, A.S.q)) go('shop'); else if (hit && hit !== 'S') openRoom(hit); else if (inQuad(p, A.house.q)) go('house'); return; } // Dec 18: house rooms open in one click; the shop still zooms first
      if (L === 'shop') { if (hit === 'S') openRoom('S'); else go('property'); return; }
      if (L === 'house') {
        if (hit) openRoom(hit);
        else if (inQuad(p, A.house.q)) toast(p, 'Just for looking: nothing for sale in here');
        else if (inQuad(p, A.S.q)) go('shop'); else go('property');
      }
    });
    document.getElementById('dv').addEventListener('click', function (e) {
      if (e.target.closest('[data-dvout]')) { if (window.Entrance) Entrance.goOut(); return; }
      if (e.target.closest('[data-dvover]')) { if (window.Entrance) Entrance.overhead(); return; }
      var t = e.target.closest('[data-dv],[data-dvgo]'); if (!t) return;
      if (t.dataset.dvgo) go(t.dataset.dvgo); else openRoom(t.dataset.dv);
    });
    window.addEventListener('resize', function () { clearTimeout(busyT); busyT = setTimeout(lines, 150); });
  }
  function toast(p, msg) {
    var t = document.createElement('div'); t.className = 'dv-toast'; t.textContent = msg;
    t.style.left = p[0] + '%'; t.style.top = p[1] + '%'; el.stage.appendChild(t);
    setTimeout(function () { t.remove(); }, 1800);
  }
  return { draw: draw, go: go, openRoom: openRoom, level: function () { return view.level; } };
})();
