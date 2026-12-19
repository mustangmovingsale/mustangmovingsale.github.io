/* Displays (Part 4, Dec 18): pretty EMPTY painted frames (Gemini) + a grid typed by the admin.
   The shelf boards and dividers are drawn in code to fit the grid, and each item's cutout sits in its own cell.
   A display is a display-only shelving unit (kind fixture) with dsp = { f: frame id, c: columns, r: rows }.
   inner = the frame's empty inside area, marked once: [left, top, right, bottom] in % of the picture. */
var Displays = (function () {
  var FRAMES = [
    { id: 'cubby', name: 'Wall cubby shelf', src: 'frames/cubby.webp', ar: 1.052, inner: [14.1, 22.7, 86.4, 89.0], style: 'wood' },
    { id: 'curio', name: 'Curio cabinet', src: 'frames/curio.webp', ar: 0.656, inner: [19.7, 18.9, 80.1, 84.2], style: 'glass' },
    { id: 'bookcase', name: 'Bookcase', src: 'frames/bookcase.webp', ar: 0.684, inner: [15.5, 11.5, 84.8, 86.0], style: 'wood' },
    { id: 'glass', name: 'Glass shelves', src: 'frames/glass.webp', ar: 0.647, inner: [15.4, 10.1, 84.5, 83.9], style: 'glass' },
    { id: 'riser', name: 'Display riser', src: 'frames/riser.webp', ar: 1.927, inner: [10.8, 14.9, 89.3, 75.2], style: 'step' },
    // Dec 19: a stand that shows things face-out on thin ledges (comic covers, prints, plates). Rows and columns are yours.
    { id: 'stand', name: 'Display stand', src: 'frames/stand.webp', ar: 0.615, inner: [14.5, 18.6, 85.5, 88.4], style: 'stand' }
  ];
  // Two ways to fill a display: 'cells' = one item per cubby (dividers drawn), 'rows' = items stand side by side
  // on each shelf like books on a bookcase (no dividers). Bookcases, curios and glass shelves start as rows.
  // Dec 19: the stand's brass plaque can carry a sign in a font you pick. d.t = text, d.font = one of these ids.
  // k = rough width of one letter (x font size), used to shrink long signs to fit the plaque.
  var SIGN_FONTS = [
    { id: 'bangers', name: 'Comic book (Bangers)', css: "Bangers, Impact, sans-serif", k: 0.46, w: 400 },
    { id: 'cinzel', name: 'Engraved (Cinzel)', css: "Cinzel, Georgia, serif", k: 0.74, w: 700 },
    { id: 'caslon', name: 'Classic (Libre Caslon)', css: "'Libre Caslon Text', Georgia, serif", k: 0.56, w: 700 },
    { id: 'oswald', name: 'Bold block (Oswald)', css: "Oswald, 'Arial Narrow', sans-serif", k: 0.46, w: 700 },
    { id: 'marker', name: 'Marker (Permanent Marker)', css: "'Permanent Marker', cursive", k: 0.62, w: 400 },
    { id: 'pacifico', name: 'Script (Pacifico)', css: "Pacifico, cursive", k: 0.6, w: 400 },
    { id: 'caveat', name: 'Handwritten (Caveat)', css: "Caveat, cursive", k: 0.42, w: 700 },
    { id: 'typewriter', name: 'Typewriter (Special Elite)', css: "'Special Elite', 'Courier New', monospace", k: 0.6, w: 400 },
    { id: 'inter', name: 'Clean (Inter)', css: "Inter, Arial, sans-serif", k: 0.58, w: 700 }
  ];
  function signFont(id) { for (var i = 0; i < SIGN_FONTS.length; i++) if (SIGN_FONTS[i].id === id) return SIGN_FONTS[i]; return SIGN_FONTS[0]; }
  function escX(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function signSvg(d, W, H) {
    var t = String(d.t || '').trim(); if (!t) return '';
    var f = signFont(d.font), maxW = 0.69 * W, cy = 0.1125 * H, fs = Math.min(0.038 * H, maxW / Math.max(1, t.length * f.k)), min = 0.02 * H;
    var squeeze = fs < min ? ' textLength="' + maxW.toFixed(0) + '" lengthAdjust="spacingAndGlyphs"' : '';
    fs = Math.max(fs, min);
    var a = ' x="' + (W / 2) + '" text-anchor="middle" dominant-baseline="central" font-family="' + escX(f.css) + '" font-weight="' + f.w + '" font-size="' + fs.toFixed(1) + '"' + squeeze;
    return '<text' + a + ' y="' + (cy + 2.5).toFixed(1) + '" fill="#FFF3C9" fill-opacity=".55">' + escX(t) + '</text><text' + a + ' y="' + cy.toFixed(1) + '" fill="#3B2709">' + escX(t) + '</text>';
  }
  function isRows(d) { return d && (d.m ? d.m === 'rows' : /^(bookcase|curio|glass|own)$/.test(d.f)); }
  // A real shelving unit's own photo used as the frame: d = { f: 'own', src, ar, in: inside area }.
  function frameOf(d) { return d && d.f === 'own' ? { id: 'own', name: 'Its own shelves', src: d.src || '', ar: d.ar || 0.6, inner: d.in || [8, 8, 92, 92], style: 'none' } : frame(d && d.f); }
  function frame(id) { for (var i = 0; i < FRAMES.length; i++) if (FRAMES[i].id === id) return FRAMES[i]; return FRAMES[0]; }
  function setFrames(list) { if (Array.isArray(list) && list.length) FRAMES = list; }
  function grid(d) { var c = Math.max(1, Math.min(30, Math.round(d.c || 1))), r = Math.max(1, Math.min(30, Math.round(d.r || 1))); return { c: c, r: r }; }

  // Board and divider sizes in % of the picture (height for boards, width for dividers).
  function dims(d) {
    var F = frameOf(d), g = grid(d), I = F.inner, cw = (I[2] - I[0]) / g.c, rh = (I[3] - I[1]) / g.r;
    var bt = Math.min(rh * 0.09, 3.2), dw = F.style === 'wood' && !isRows(d) ? Math.min(cw * 0.06, 2.4) : 0;
    return { F: F, g: g, I: I, cw: cw, rh: rh, bt: bt, dw: dw };
  }
  // Cells in reading order: center x, the y the item stands on, usable width and height (all % of the picture).
  function cells(d) {
    var m = dims(d), out = [];
    for (var r = 0; r < m.g.r; r++) for (var c = 0; c < m.g.c; c++) {
      var x0 = m.I[0] + c * m.cw + m.dw / 2, x1 = m.I[0] + (c + 1) * m.cw - m.dw / 2, y0 = m.I[1] + r * m.rh, base = m.I[1] + (r + 1) * m.rh - m.bt;
      if (m.F.style === 'step') base -= (m.g.r - 1 - r) * 0; // steps: each row is its own tier
      out.push({ cx: (x0 + x1) / 2, base: base, w: x1 - x0, h: base - y0 });
    }
    return out;
  }
  // The shelves drawn over the empty frame, sized to the grid.
  function svg(d) {
    if (!d || frameOf(d).style === 'none') return '';
    var m = dims(d), W = 1000, H = 1000 / m.F.ar, X = function (p) { return p / 100 * W; }, Y = function (p) { return p / 100 * H; }, s = '';
    var id = 'g' + Math.random().toString(36).slice(2, 7);
    var defs = '<defs><linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B98A57"/><stop offset=".45" stop-color="#8E6136"/><stop offset="1" stop-color="#5E3C1E"/></linearGradient>' +
      '<linearGradient id="' + id + 'd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6E4826"/><stop offset=".5" stop-color="#A57444"/><stop offset="1" stop-color="#5E3C1E"/></linearGradient>' +
      '<linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4FBFF" stop-opacity=".85"/><stop offset="1" stop-color="#A9CFE0" stop-opacity=".7"/></linearGradient></defs>';
    for (var r = 0; r < m.g.r; r++) {
      var yb = m.I[1] + (r + 1) * m.rh - m.bt;
      if (m.F.style === 'stand') s += '<rect x="' + X(m.I[0]) + '" y="' + Y(yb + m.bt * 0.35) + '" width="' + X(m.I[2] - m.I[0]) + '" height="' + Math.max(3, Y(m.bt * 0.65)) + '" rx="2" fill="#2A2D33"/><rect x="' + X(m.I[0]) + '" y="' + Y(yb + m.bt * 0.35) + '" width="' + X(m.I[2] - m.I[0]) + '" height="' + Math.max(1, Y(m.bt * 0.18)) + '" fill="#6B7078"/>';
      else if (m.F.style === 'glass') s += '<rect x="' + X(m.I[0]) + '" y="' + Y(yb) + '" width="' + X(m.I[2] - m.I[0]) + '" height="' + Math.max(3, Y(m.bt * 0.55)) + '" fill="url(#' + id + 'g)" stroke="#fff" stroke-opacity=".9" stroke-width="1.5"/>';
      else if (m.F.style === 'step') s += '<rect x="' + X(m.I[0]) + '" y="' + Y(yb) + '" width="' + X(m.I[2] - m.I[0]) + '" height="' + Y(m.bt) + '" fill="url(#' + id + 'b)"/><rect x="' + X(m.I[0]) + '" y="' + Y(yb) + '" width="' + X(m.I[2] - m.I[0]) + '" height="' + Math.max(2, Y(m.bt) * .22) + '" fill="#D8B486"/>' +
        '<rect x="' + X(m.I[0]) + '" y="' + Y(yb + m.bt) + '" width="' + X(m.I[2] - m.I[0]) + '" height="' + Y(Math.min(m.rh * 0.18, (m.I[3] - yb - m.bt))) + '" fill="#000" fill-opacity=".10"/>';
      else s += '<rect x="' + X(m.I[0]) + '" y="' + Y(yb) + '" width="' + X(m.I[2] - m.I[0]) + '" height="' + Y(m.bt) + '" fill="url(#' + id + 'b)"/><rect x="' + X(m.I[0]) + '" y="' + Y(yb) + '" width="' + X(m.I[2] - m.I[0]) + '" height="' + Math.max(2, Y(m.bt) * .25) + '" fill="#D2A774"/>' +
        '<rect x="' + X(m.I[0]) + '" y="' + Y(yb + m.bt) + '" width="' + X(m.I[2] - m.I[0]) + '" height="' + Y(Math.min(m.rh * 0.10, m.I[3] - yb - m.bt + 0.001)) + '" fill="#000" fill-opacity=".12"/>';
    }
    if (m.dw) for (var c = 1; c < m.g.c; c++) {
      var xc = m.I[0] + c * m.cw;
      s += '<rect x="' + X(xc - m.dw / 2) + '" y="' + Y(m.I[1]) + '" width="' + X(m.dw) + '" height="' + Y(m.I[3] - m.I[1]) + '" fill="url(#' + id + 'd)"/>';
    }
    if (m.F.style === 'stand') s += signSvg(d, W, H);
    return '<svg class="dsp-svg" viewBox="0 0 ' + W + ' ' + H.toFixed(1) + '" preserveAspectRatio="none" aria-hidden="true">' + defs + s + '</svg>';
  }

  // Where each item goes: cell by cell, sized to fit its cell. ar = the item picture's width / height.
  function fit(d, k, ar) {
    var C = cells(d), m = dims(d), c = C[k]; if (!c) return null;
    var ph = Math.min(c.h * 0.88, 0.86 * c.w * m.F.ar / (ar || 1));
    return { px: +c.cx.toFixed(2), py: +(c.base - ph / 2).toFixed(2), ph: +ph.toFixed(2) };
  }
  // Rows: everything at one scale (taller things stay taller when their heights in inches are known),
  // packed left to right on each shelf, then onto the next shelf. Returns one spot per item, null when it doesn't fit.
  function pack(d, ars, inches) {
    var m = dims(d), use = m.rh - m.bt, hi = Math.max.apply(null, inches.map(function (h) { return Number(h) || 0; }).concat([0])), out = [], r = 0;
    var left = m.I[0] + 0.6, right = m.I[2] - 0.6, x = left, gap = 0.35;
    for (var k = 0; k < ars.length; k++) {
      var hk = Number(inches[k]) || 0, ph = use * 0.86 * (hi && hk ? hk / hi : 1);
      var w = ph * ars[k] / m.F.ar;
      if (w > right - left) { w = right - left; ph = w * m.F.ar / ars[k]; }
      if (x + w > right + 0.01) { r++; x = left; }
      if (r >= m.g.r) { out.push(null); continue; }
      var base = m.I[1] + (r + 1) * m.rh - m.bt;
      out.push({ px: +(x + w / 2).toFixed(2), py: +(base - ph / 2).toFixed(2), ph: +ph.toFixed(2) }); x += w + gap;
    }
    return out;
  }
  // Best grid for n pictures in this frame (one per cubby): tries every column count and keeps the one that
  // shows the pictures biggest, given their usual shape (median width / height). Fewer empty cells wins a tie.
  function best(d, ars) {
    var n = ars.length; if (!n) return null;
    var a = ars.slice().sort(function (x, y) { return x - y; })[Math.floor(n / 2)] || 1, top = null;
    for (var c = 1; c <= Math.min(30, n); c++) {
      var r = Math.ceil(n / c); if (r > 30) continue;
      var t = { f: d.f, m: 'cells', c: c, r: r, src: d.src, ar: d.ar, in: d.in }, m = dims(t);
      var ph = Math.min((m.rh - m.bt) * 0.88, 0.86 * (m.cw - m.dw) * m.F.ar / a), empty = c * r - n;
      if (!top || ph > top.ph + 0.01 || (Math.abs(ph - top.ph) <= 0.01 && empty < top.empty)) top = { c: c, r: r, ph: ph, empty: empty };
    }
    return top;
  }
  function aspect(src) {
    return new Promise(function (res) { if (!src) return res(0.75); var im = new Image(); im.onload = function () { res(im.naturalWidth / im.naturalHeight || 1); }; im.onerror = function () { res(0.75); }; im.src = src; });
  }
  return { SIGN_FONTS: SIGN_FONTS, frameOf: frameOf, isRows: isRows, pack: pack, FRAMES: function () { return FRAMES; }, frame: frame, setFrames: setFrames, grid: grid, cells: cells, svg: svg, fit: fit, best: best, aspect: aspect };
})();
