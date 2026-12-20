/* Favorites and bundle outside the main sale page (Dec 19, 2026), shared by the House List View and the
   "Also on Facebook Marketplace" page. Same favorites (ms_favs) and bundle (ms_bundle) as the rest of the
   site, kept on this device; favorites also save to the sale (counts) in the background.
   The page's "🧺 My bundle (N)" link (#bundleBtn) opens the bundle on the sale page to send one offer. */
var FavBundle = (function () {
  var bundle = [], favs = {};
  try { bundle = JSON.parse(localStorage.getItem('ms_bundle') || '[]'); favs = JSON.parse(localStorage.getItem('ms_favs') || '{}'); } catch (e) {}
  function save() { try { localStorage.setItem('ms_bundle', JSON.stringify(bundle)); localStorage.setItem('ms_favs', JSON.stringify(favs)); } catch (e) {} }
  function favOn(ids) { return ids.length > 0 && ids.every(function (id) { return favs[id]; }); }
  function inBundle(ids) { return ids.length > 0 && ids.every(function (id) { return bundle.indexOf(id) >= 0; }); }
  // items: the sale items behind one card (their favs counts are updated in place). done(): redraw.
  function toggleFav(items, done) {
    var ids = items.map(function (x) { return x.id; }), on = !favOn(ids);
    items.forEach(function (it) {
      if (!!favs[it.id] === on) return; if (on) favs[it.id] = 1; else delete favs[it.id];
      it.favs = Math.max(0, (it.favs || 0) + (on ? 1 : -1));
      Api.call('favorite', { itemId: it.id, device: deviceId(), on: on, contact: null }).then(function (r) { if (r && r.count != null) { it.favs = r.count; done(); } }).catch(function () {});
    });
    save(); done();
  }
  function toggleBundle(ids, done) {
    var all = inBundle(ids);
    ids.forEach(function (id) { var k = bundle.indexOf(id); if (all && k >= 0) bundle.splice(k, 1); else if (!all && k < 0) bundle.push(id); });
    save(); button(); done();
  }
  function button() {
    var b = document.getElementById('bundleBtn'); if (!b) return;
    if (window.Api && Api.demo) b.href = 'index.html?bundle=1&demo=1';
    b.textContent = '🧺 My bundle (' + bundle.length + ')';
  }
  // The two buttons for a card. key: what the page uses to find the card again; items: its sale items.
  function buttons(key, items, opts) {
    opts = opts || {}; var ids = items.map(function (x) { return x.id; }), f = favOn(ids), b = inBundle(ids), n = items.length;
    var count = items.reduce(function (t, x) { return t + (x.favs || 0); }, 0);
    return '<div class="acts"><button class="heart' + (f ? ' on' : '') + '" data-fbk="' + esc(key) + '" title="' + (f ? 'Remove from' : 'Add to') + ' my favorites' + (n > 1 ? ' (all ' + n + ' pieces)' : '') + '">' + (f ? '♥' : '♡') + ' ' + count + '</button>' +
      (opts.noBundle ? '' : '<button class="bnd' + (b ? ' on' : '') + '" data-bbk="' + esc(key) + '" title="' + (b ? 'Take it out of my bundle' : 'Add to my bundle, then make one offer for everything in it') + '">' + (b ? '✓ In my bundle' : '+ Add to bundle' + (n > 1 ? ' (all ' + n + ')' : '')) + '</button>') + '</div>';
  }
  // Wire a grid: find(key) returns the card's sale items; redraw() repaints the page.
  function wire(grid, find, redraw) {
    grid.addEventListener('click', function (e) {
      var f = e.target.closest('[data-fbk]'), b = e.target.closest('[data-bbk]'); if (!f && !b) return;
      var items = find((f || b).dataset[f ? 'fbk' : 'bbk']); if (!items || !items.length) return;
      if (f) toggleFav(items, redraw); else toggleBundle(items.map(function (x) { return x.id; }), redraw);
    });
  }
  return { buttons: buttons, wire: wire, button: button, favOn: favOn, inBundle: inBundle };
})();
