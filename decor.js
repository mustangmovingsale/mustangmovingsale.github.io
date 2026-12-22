/* Movable room decor (Part 4, Dec 18). Each sales floor has an EMPTY painted backdrop (walls, windows, floor, beams)
   and separate cut-out decor pieces from one shared set: plants, platforms, stools, rugs, wall shelves...
   decor/decor-data.js (DECOR_DATA) holds the shared set and where each room's pieces start, so the rooms first
   look like they did. The admin's own arrangement per room is saved in meta.decor[floor].
   Piece: { id, src, px, py (center, % of the room picture), ph (height %), rot, flip, pz (stacking), use (items can sit on it), surf (% from its top where they sit) } */
var Decor = (function () {
  var D = window.DECOR_DATA || { set: [], rooms: {} };
  function set() { return D.set || []; }
  function info(src) { var s = set(); for (var i = 0; i < s.length; i++) if (s[i].src === src) return s[i]; return custom(src); }
  /* Dec 20: the admin's own decor pictures (dropped into a room as Decor). Their name rides along in the address
     ("…#n=Big%20fern"), so they need no list of their own: every one used in any room shows in the decor list. */
  function custom(src) { var m = /#n=([^&]*)/.exec(String(src || '')); return m ? { name: decodeURIComponent(m[1]) || 'My decor', src: src, use: false, surf: 10, ph: 25, mine: true } : null; }
  function customSrc(url, name) { return String(url).split('#')[0] + '#n=' + encodeURIComponent(String(name || 'My decor').slice(0, 60)); }
  /* Dec 20: a piece kept out of sight ("parked", id starts with pk): a removed room sign or doorway that must not come back
     on its own, or the last copy of one of the admin's own decor pictures, kept so it stays in the decor list. */
  function parked(p) { return !!p && /^pk/.test(String(p.id || '')); }
  function shown(p) { return !parked(p); }
  function isDoor(p) { return !!p && /^decor\/door-/.test(String(p.src || '')); }
  function defaults(key) { return ((D.rooms || {})[key] || []).map(function (d) { var o = {}; for (var k in d) o[k] = d[k]; return o; }); }
  // The pieces for one floor: the admin's saved arrangement, or the starting one.
  // Dec 19: the room's name sign is a movable piece too. Rooms arranged before it existed get it at its painted spot.
  /* Dec 20: the old group pictures (plant groups, stool sets, crates, workbench with plants) are split into single
     pieces, each movable on its own. A room still holding a group gets its pieces where the group stood (same size,
     turn and flip); the piece items sat on keeps the group's id so they stay on it. */
  function split(p, key) {
    var sp = (D.split || {})[p.src], L = sp && (D.layouts || {})[sp.layout]; if (!L) return [p];
    var W = sp.size[0], H = sp.size[1], s = (p.ph || 10) / H, ar = (window.Floor && Floor.emptyArt && Floor.emptyArt(key) || {}).ar || 2.4;
    var th = (p.rot || 0) * Math.PI / 180, c = Math.cos(th), si = Math.sin(th);
    return L.parts.map(function (q, j) {
      var x0 = q[1] / L.W * W, x1 = q[3] / L.W * W, y0 = q[2] / L.H * H, y1 = q[4] / L.H * H;
      var dx = ((x0 + x1) / 2 - W / 2) * s, dy = ((y0 + y1) / 2 - H / 2) * s; if (p.flip) dx = -dx;
      var rx = dx * c - dy * si, ry = dx * si + dy * c, src = 'decor/p-' + q[0] + '.webp', inf = info(src) || {};
      return { id: j === (L.keep || 0) ? p.id : (p.id + 'p' + j).slice(0, 24), src: src, px: Math.round((p.px + rx / ar) * 100) / 100, py: Math.round((p.py + ry) * 100) / 100,
        ph: Math.round((y1 - y0) * s * 100) / 100, rot: p.rot || 0, flip: !!p.flip, pz: p.pz || 0, use: !!inf.use, surf: inf.surf || 0 };
    });
  }
  function splitAll(L, key) { var out = []; L.forEach(function (p) { out.push.apply(out, split(p, key)); }); return out; }
  function list(key, saved) { return splitAll(list0(key, saved), key); }
  function list0(key, saved) {
    var s = saved && saved[key]; if (!Array.isArray(s)) return defaults(key);
    var sg = defaults(key).filter(function (d) { return d.sign; })[0];
    var out = sg && !s.some(function (d) { return d.src === sg.src; }) ? s.concat([sg]) : s;
    // Dec 20: doorways came out of the painted walls and became pieces. A room arranged before that gets its doorway
    // back where it was painted (moved over with the room's added width), unless its doorways were removed on purpose.
    var dr = (D.doors || {})[key];
    if (dr && !out.some(isDoor)) {
      var o = {}; for (var q in dr) o[q] = dr[q];
      var sl = Sale.slice(key), n = Math.max(1, (((window.A && A.floorN) || (window.V && V.floorN) || {})[key]) || 1);
      if (o.px >= sl[1]) o.px = Math.round((o.px + (n - 1) * (sl[1] - sl[0])) * 100) / 100;
      out = [o].concat(out);
    }
    return out;
  }
  // Where items sit on a piece: the shared set's value, so a fix to a piece reaches rooms already arranged (Dec 19).
  function surf(p) { var i = info(p.src); return i && i.surf ? i.surf : (p.surf || 10); }
  // Dec 19: decor pictures get a version tag so browsers fetch cleaned-up pictures right away. Bump REV when pictures change.
  var REV = 3;
  function url(src) { return src && src.indexOf('decor/') === 0 && src.indexOf('?') < 0 ? src + '?r=' + REV : src; }
  function newId() { return 'd' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 4); }
  function html(p, admin, k, items) {
    if (parked(p)) return '';
    if (isLabel(p)) return lblHtml(p, admin, k, items || (window.A && A.items) || (window.V && V.items) || []);
    var nm = (info(p.src) || {}).name || 'Decor';
    return '<div class="' + (admin ? 'ap dec' + (p.use ? ' use' : '') : 'sf-dec') + '"' + (admin ? ' data-ap="dc:' + p.id + '" title="' + esc(nm) + '"' : ' aria-hidden="true"') +
      ' style="' + Floor.posStyle(p, 0, k) + '">' + Floor.imgTag(url(p.src), p.flip, '') + (admin && p.use ? '<span class="dec-surf" style="top:' + surf(p) + '%"></span>' : '') + '</div>';
  }
  /* ---------- Signs as room pieces (Dec 20) ----------
     Every sign in a room is its own piece: move it, size it, turn it and change its wording, and it shows while editing.
     Stored with the room's decor as src "label:<target>|<wording>" (target i:<item id> = a shop sign's "Step inside" label,
     c:<collection> = a collection sign). Empty wording = the automatic wording. A line break makes a second line.
     Signs a room doesn't have yet are added at their old automatic spot. Signs whose item or collection is gone aren't shown. */
  function isLabel(p) { return !!p && String(p.src || '').indexOf('label:') === 0; }
  function lblParts(p) { var s = String(p.src).slice(6), b = s.indexOf('|'); return { t: b < 0 ? s : s.slice(0, b), w: b < 0 ? '' : s.slice(b + 1) }; }
  function lblSrc(target, words) { return 'label:' + target + '|' + String(words || '').slice(0, 300); }
  // Dec 22: does the room behind an entrance have anything for sale yet?
  function stocked(k) {
    var L = (window.A && A.items) || (window.V && V.items) || [], by = {}; L.forEach(function (i) { by[i.id] = i; });
    return L.some(function (i) { return i.kind !== 'fixture' && !i.draft && i.host && i.status !== 'Hidden' && Sale.spotFloor(i, function (id) { return by[id]; }) === k; });
  }
  // An entrance whose picture already carries its words (boxNote "words-in-picture") only gets a "Coming soon" sign, and
  // that goes away by itself once the room behind it has something for sale.
  function shopTag(it) { var k = Sale.portalOf(it), f = k && Sale.floorInfo(k); if (f && it.boxNote === 'words-in-picture') return stocked(k) ? '' : 'Coming soon'; return f ? 'Step inside the ' + f[1] + ' ›' : ''; }
  // What signs this floor should have now: { target: { kind, def (wording), px, py, item } }
  function wanted(key, items) {
    var host = 'F:' + key, out = {}, on = (items || []).filter(function (i) { return i.host === host && i.status !== 'Hidden'; }), g = {};
    on.forEach(function (i) { if (Sale.portalOf(i)) out['i:' + i.id] = { kind: 'shop', def: shopTag(i), px: i.px, py: Math.min(97, i.py + i.ph / 2 + 3), item: i }; });
    on.forEach(function (i) { if (i.collection && i.kind === 'item' && i.ph < (Floor.SMALL || 14)) (g[i.collection] = g[i.collection] || []).push(i); });
    Object.keys(g).forEach(function (c) {
      var L = g[c]; if (L.length < 2) return; var x = 0, y = -1e9; L.forEach(function (i) { x += i.px; y = Math.max(y, i.py + i.ph / 2); });
      out['c:' + c] = { kind: 'coll', def: c + '\nTap one to see it', px: x / L.length, py: Math.min(95, y + 6) };
    });
    return out;
  }
  // The room's decor list with its signs: missing ones added, gone ones dropped (only from what's drawn).
  function withLabels(key, list, items) {
    var w = wanted(key, items), have = {};
    var out = (list || []).filter(function (p) { if (!isLabel(p)) return true; var t = lblParts(p).t; if (t.indexOf('f:') === 0) return true; if (!w[t] || have[t]) return false; have[t] = 1; return true; });
    Object.keys(w).forEach(function (t) { if (have[t]) return; var d = w[t];
      out.push({ id: 'lb' + newId().slice(1), src: lblSrc(t, ''), px: +(+d.px).toFixed(2), py: +(+d.py).toFixed(2), ph: d.kind === 'shop' ? 5.5 : 8, rot: 0, flip: false, pz: 900, use: false, surf: 0 }); });
    return out;
  }
  // Dec 20: free signs (target f:s… shop style, f:c… note style) are the admin's own: any wording, no automatic one.
  function lblInfo(p, items) { var t = lblParts(p).t, d = wanted('', []), o = { kind: t.indexOf('i:') === 0 || t.indexOf('f:s') === 0 ? 'shop' : 'coll', target: t, item: null, def: '', free: t.indexOf('f:') === 0 };
    if (o.free) return o;
    if (o.kind === 'shop') { var id = t.slice(2); o.item = (items || []).filter(function (i) { return i.id === id; })[0] || null; o.def = o.item ? shopTag(o.item) : 'Step inside ›'; }
    else o.def = t.slice(2) + '\nTap one to see it';
    return o; }
  function words(p, items) { var w = lblParts(p).w; return w || lblInfo(p, items).def; }
  function svgEsc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  // The sign drawn as a picture, so it grows and shrinks with its height like every other piece.
  function lblSvg(text, kind) {
    var lines = String(text || ' ').split('\n').slice(0, 3), shop = kind === 'shop', fs = shop ? 22 : 26, lh = fs * 1.15;
    var wd = function (l) { return Math.max(2, l.length) * fs * (shop ? 0.56 : 0.46); }, W = Math.ceil(Math.max.apply(null, lines.map(wd)) + 30), H = Math.ceil(lines.length * lh + 14);
    var fam = shop ? "'Libre Caslon Text',Georgia,serif" : 'Caveat,cursive', bg = shop ? '#3B2412' : '#F4E7CF', bd = shop ? '#1F120A' : '#E1C99A';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" style="height:100%;width:auto;display:block;overflow:visible">' +
      '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" rx="' + (shop ? 9 : 10) + '" fill="' + bg + '" stroke="' + bd + '" stroke-width="2"/>' +
      lines.map(function (l, n) { var sub = !shop && n > 0;
        return '<text x="' + (W / 2) + '" y="' + (7 + lh * (n + 0.8)) + '" text-anchor="middle" font-family="' + fam + '" font-weight="700" font-size="' + (sub ? fs * 0.8 : fs) + '" fill="' + (shop ? '#FFE7B0' : (sub ? '#1B3A6B' : '#9A5C08')) + '">' + svgEsc(l) + '</text>'; }).join('') + '</svg>';
  }
  function lblHtml(p, admin, k, items) {
    if (parked(p) || !words(p, items)) return '';
    var inf = lblInfo(p, items), go = inf.kind === 'shop' && inf.item ? inf.item.id : '';
    return '<div class="' + (admin ? 'ap dec lbl' : 'sf-lbl' + (go ? ' go' : '')) + '"' +
      (admin ? ' data-ap="dc:' + p.id + '" title="Sign: drag to move, corner to size"' : (go ? ' role="button" tabindex="0" title="Click to enter" data-lbl="' + esc(go) + '" aria-label="' + esc(words(p, items).replace(/\n/g, ' ')) + '"' : ' aria-hidden="true"')) +
      ' style="' + Floor.posStyle(p, 0, k) + '">' + lblSvg(words(p, items), inf.kind) + '</div>';
  }
  return { set: set, info: info, surf: surf, url: url, REV: REV, defaults: defaults, list: list, newId: newId, html: html, data: D,
    custom: custom, customSrc: customSrc, parked: parked, shown: shown, isDoor: isDoor,
    isLabel: isLabel, withLabels: withLabels, lblParts: lblParts, lblSrc: lblSrc, lblInfo: lblInfo, words: words, lblHtml: lblHtml };
})();
