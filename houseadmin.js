/* Admin page "House list" tab (Dec 19, 2026): the House List View's admin side. The same Categories box
   as the Facebook tab (shared categories: rename, add, reorder, delete), then every house card (one per
   item, lot or collection) with a category picker that saves in the background, plus All/category buttons
   and fold-up sections like the Facebook tab. Reads the sale's public view (the same data buyers see).
   Uses globals from admin.html (call, esc, render, tab) and fbadmin.js (Fb). */
var HouseAdmin = (function () {
  var V = null, loading = null, aPick = 'all', aShut = {};
  try { aShut = JSON.parse(localStorage.getItem('house_ashut') || '{}') || {}; } catch (e) {}

  function load() {
    if (!loading) loading = Api.quiet('view').then(function (v) { V = v; loading = null; if (typeof A !== 'undefined' && A && (tab === 'house' || tab === 'fb')) render(); }).catch(function () { loading = null; });
    return loading;
  }
  function cats() { return (A && A.fbCats) || (V && V.fbCats) || []; }
  function ic() { return (V && V.itemCats) || {}; }
  function groups() { return V ? HouseGroups.build(V.items) : []; }
  function count(cid) { if (!V) return null; var cs = cats(); return groups().filter(function (g) { return HouseGroups.catOf(g, ic(), cs) === cid; }).length; }

  function card(g, cs) {
    var i = g.lead, pic = i.photos[0], cur = HouseGroups.catOf(g, ic(), cs);
    return '<div class="fbc"><a class="ph" href="' + esc(HouseGroups.href(g)) + '" target="_blank" title="Open it on the sale site">' + (pic ? '<img src="' + esc(pic) + '" alt="" loading="lazy">' : '📷') + '</a><div class="bd">' +
      '<div class="t">' + esc(g.name) + '</div><div class="p">' + esc(HouseGroups.price(g)) + '</div>' +
      (HouseGroups.sub(g) ? '<div class="m">' + esc(HouseGroups.sub(g)) + '</div>' : '') +
      '<div class="bt"><label class="fbpick">Category <select class="fbsel" data-hmove="' + esc(g.key) + '" title="Category on the House view Items list">' +
      cs.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === cur ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></label>' +
      '<a class="fbopen" href="' + esc(HouseGroups.href(g)) + '" target="_blank" rel="noopener">Open on the sale site ↗</a></div></div></div>';
  }
  function view() {
    if (!V) { load(); return '<div class="fbx"><h2>🏠 House list</h2>' + Fb.catBox() + '<p class="fbnote">Loading the house items…</p></div>'; }
    var cs = cats(), gs = groups(); if (aPick !== 'all' && !cs.some(function (c) { return c.id === aPick; })) aPick = 'all';
    var h = '<div class="fbx"><h2>🏠 House list</h2>' +
      '<p class="fbnote" style="margin:0 0 10px">Every item, lot and collection in the house, one card each, as buyers see them on the <a href="house.html" target="_blank">House view Items list ↗</a>. Pick a category on each card; it saves right away.</p>' +
      Fb.catBox() +
      '<div class="fbsub">House items (' + gs.length + ')</div>' +
      '<div class="fbchips"><button data-hpick="all" class="' + (aPick === 'all' ? 'on' : '') + '" title="Show every category">All (' + gs.length + ')</button>' +
      cs.map(function (c) { var n = gs.filter(function (g) { return HouseGroups.catOf(g, ic(), cs) === c.id; }).length; return '<button data-hpick="' + esc(c.id) + '" class="' + (aPick === c.id ? 'on' : '') + '" title="Show only ' + esc(c.name) + '">' + esc(c.name) + ' (' + n + ')</button>'; }).join('') + '</div>';
    h += cs.filter(function (c) { return aPick === 'all' || c.id === aPick; }).map(function (c) {
      var g = gs.filter(function (x) { return HouseGroups.catOf(x, ic(), cs) === c.id; }), sh = !!aShut[c.id];
      return '<button class="fbcathd" data-hfold="' + esc(c.id) + '" aria-expanded="' + !sh + '" title="' + (sh ? 'Show' : 'Hide') + ' this category">' + esc(c.name) + ' (' + g.length + ')<span>' + (sh ? '▸ Show' : '▾ Hide') + '</span></button>' +
        (sh ? '' : g.length ? '<div class="fbgrid">' + g.map(function (x) { return card(x, cs); }).join('') + '</div>' : '<p class="fbnote">No house items in this category yet.</p>');
    }).join('');
    return h + '</div>';
  }
  function wire() {
    var root = document.getElementById('main'); if (!root) return;
    root.onclick = function (e) {
      var b = e.target.closest('button'); if (!b || tab !== 'house' || b.disabled) return; var d = b.dataset;
      if (d.hpick) { aPick = d.hpick; if (aPick !== 'all') aShut[aPick] = false; render(); return; }
      if (d.hfold) { aShut[d.hfold] = !aShut[d.hfold]; try { localStorage.setItem('house_ashut', JSON.stringify(aShut)); } catch (x) {} render(); return; }
      if (Fb.catClick(d)) { if (d.fbcatdelok) setTimeout(function () { V = null; load(); }, 2500); } // a delete moves house items too: reload them
    };
    root.onchange = function (e) {
      var s = e.target.closest('[data-hmove]'); if (!s || tab !== 'house') return;
      var key = s.dataset.hmove, map = V.itemCats = V.itemCats || {}, was = map[key]; map[key] = s.value; render();
      call('itemCat', { key: key, cat: s.value }).catch(function (er) { if (was) map[key] = was; else delete map[key]; render(); alert('Not saved: ' + er.message); });
    };
    root.onkeydown = function (e) {
      if (e.key !== 'Enter' || tab !== 'house') return;
      if (e.target.id === 'fbCatNew') Fb.catClick({ fbcatadd: 1 });
      else if (e.target.id === 'fbCatName') { var b = document.querySelector('[data-fbcatsave]'); if (b) b.click(); }
    };
  }
  load(); // in the background at sign-in, so the tab (and the house counts on the Facebook tab) open at once
  return { view: view, wire: wire, count: count };
})();
