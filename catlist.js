/* Shared category list (Dec 19, 2026) for the House List View (house.html) and "Also on Facebook
   Marketplace" (fb.html): search, category buttons at the top (All or one), and fold-up sections
   remembered per device. Both pages use the same categories, set on the admin page's Facebook tab.
   CatList.start({ store, cards: [{ cat, text, html }], cats: [{ id, name }] }) */
var CatList = (function () {
  var o = null, q = '', pick = 'all', shut = {};
  var grid = document.getElementById('grid'), chips = document.getElementById('chips'), count = document.getElementById('count');

  function draw() {
    var cards = o.cards, cats = o.cats, hit = Finder.split(cards, q, function (c) { return c; });
    if (q && cards.length && window.Visits) Visits.hits(q, hit.exact.length + hit.related.length);
    var list = hit.exact, rel = hit.related; // Dec 24: hidden search words (search.js)
    count.textContent = cards.length ? list.length + (list.length === cards.length ? '' : ' of ' + cards.length) + ' item' + (cards.length === 1 ? '' : 's') + (rel.length ? ' + ' + rel.length + ' related' : '') : '';
    if (!cards.length) { chips.hidden = true; grid.innerHTML = '<div class="empty">' + o.empty + '</div>'; return; }
    var relHtml = rel.length ? '<section class="sec"><h2 class="cathd" style="cursor:default;margin:0">Related items <small>(' + rel.length + ')</small></h2><div class="grid">' + rel.map(function (x) { return x.html; }).join('') + '</div></section>' : '';
    if (!list.length) { chips.hidden = true; chips.innerHTML = ''; grid.innerHTML = rel.length ? relHtml : '<div class="empty">No items match “' + esc(q) + '”.</div>'; return; }
    var known = {}; cats.forEach(function (c) { known[c.id] = 1; });
    var last = cats.length ? cats[cats.length - 1].id : '_more';
    var groups = cats.map(function (c) { return { id: c.id, name: c.name, items: list.filter(function (x) { return (known[x.cat] ? x.cat : last) === c.id; }) }; });
    if (!cats.length) groups = [{ id: '_more', name: '', items: list }];
    groups = groups.filter(function (g) { return g.items.length; });
    if (pick !== 'all' && !groups.some(function (g) { return g.id === pick; })) pick = 'all';
    chips.hidden = groups.length < 2 && pick === 'all';
    chips.innerHTML = '<button data-pick="all" class="' + (pick === 'all' ? 'on' : '') + '" title="Show every category">All <small>(' + list.length + ')</small></button>' +
      groups.map(function (g) { return '<button data-pick="' + esc(g.id) + '" class="' + (pick === g.id ? 'on' : '') + '" title="Show only ' + esc(g.name) + '">' + esc(g.name) + ' <small>(' + g.items.length + ')</small></button>'; }).join('');
    grid.innerHTML = groups.filter(function (g) { return pick === 'all' || g.id === pick; }).map(function (g) {
      var sh = !!shut[g.id];
      return '<section class="sec' + (sh ? ' shut' : '') + '">' + (g.name ? '<button class="cathd" data-fold="' + esc(g.id) + '" aria-expanded="' + !sh + '" title="' + (sh ? 'Show' : 'Hide') + ' this category">' +
        esc(g.name) + ' <small>(' + g.items.length + ')</small><span class="tw">' + (sh ? '▸ Show' : '▾ Hide') + '</span></button>' : '') +
        '<div class="grid">' + g.items.map(function (x) { return x.html; }).join('') + '</div></section>';
    }).join('') + (pick === 'all' ? relHtml : '');
  }
  grid.addEventListener('click', function (e) {
    var f = e.target.closest('[data-fold]'); if (!f) return;
    shut[f.dataset.fold] = !shut[f.dataset.fold]; try { localStorage.setItem(o.store, JSON.stringify(shut)); } catch (x) {} draw();
  });
  chips.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pick]'); if (!b) return;
    pick = b.dataset.pick; if (pick !== 'all') shut[pick] = false; draw();
    window.scrollTo({ top: Math.max(0, chips.getBoundingClientRect().top + window.scrollY - 70), behavior: 'smooth' });
  });
  document.getElementById('q').addEventListener('input', function () { q = this.value.trim(); draw(); });

  function start(opt) { o = opt; try { shut = JSON.parse(localStorage.getItem(o.store) || '{}') || {}; } catch (e) { shut = {}; } draw(); }
  return { start: start, draw: draw };
})();
