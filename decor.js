/* Movable room decor (Part 4, Dec 18). Each sales floor has an EMPTY painted backdrop (walls, windows, floor, beams)
   and separate cut-out decor pieces from one shared set: plants, platforms, stools, rugs, wall shelves...
   decor/decor-data.js (DECOR_DATA) holds the shared set and where each room's pieces start, so the rooms first
   look like they did. The admin's own arrangement per room is saved in meta.decor[floor].
   Piece: { id, src, px, py (center, % of the room picture), ph (height %), rot, flip, pz (stacking), use (items can sit on it), surf (% from its top where they sit) } */
var Decor = (function () {
  var D = window.DECOR_DATA || { set: [], rooms: {} };
  function set() { return D.set || []; }
  function info(src) { var s = set(); for (var i = 0; i < s.length; i++) if (s[i].src === src) return s[i]; return null; }
  function defaults(key) { return ((D.rooms || {})[key] || []).map(function (d) { var o = {}; for (var k in d) o[k] = d[k]; return o; }); }
  // The pieces for one floor: the admin's saved arrangement, or the starting one.
  // Dec 19: the room's name sign is a movable piece too. Rooms arranged before it existed get it at its painted spot.
  function list(key, saved) {
    var s = saved && saved[key]; if (!Array.isArray(s)) return defaults(key);
    var sg = defaults(key).filter(function (d) { return d.sign; })[0];
    return sg && !s.some(function (d) { return d.src === sg.src; }) ? s.concat([sg]) : s;
  }
  // Where items sit on a piece: the shared set's value, so a fix to a piece reaches rooms already arranged (Dec 19).
  function surf(p) { var i = info(p.src); return i && i.surf ? i.surf : (p.surf || 10); }
  // Dec 19: decor pictures get a version tag so browsers fetch cleaned-up pictures right away. Bump REV when pictures change.
  var REV = 2;
  function url(src) { return src && src.indexOf('decor/') === 0 && src.indexOf('?') < 0 ? src + '?r=' + REV : src; }
  function newId() { return 'd' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 4); }
  function html(p, admin, k) {
    var nm = (info(p.src) || {}).name || 'Decor';
    return '<div class="' + (admin ? 'ap dec' + (p.use ? ' use' : '') : 'sf-dec') + '"' + (admin ? ' data-ap="dc:' + p.id + '" title="' + esc(nm) + '"' : ' aria-hidden="true"') +
      ' style="' + Floor.posStyle(p, 0, k) + '">' + Floor.imgTag(url(p.src), p.flip, '') + (admin && p.use ? '<span class="dec-surf" style="top:' + surf(p) + '%"></span>' : '') + '</div>';
  }
  return { set: set, info: info, surf: surf, url: url, REV: REV, defaults: defaults, list: list, newId: newId, html: html, data: D };
})();
