/* "Also on Facebook Marketplace" page: Debbie's ads that Richard added on the admin page (Dec 19, 2026). */
(function () {
  var ads = [], cats = [], q = '', open = {}, pick = 'all', shut = {};
  try { shut = JSON.parse(localStorage.getItem('fb_shut') || '{}') || {}; } catch (e) {}
  var grid = document.getElementById('grid'), chips = document.getElementById('chips'), count = document.getElementById('count');
  function price(p) { var s = String(p).trim(); return /^\d+(\.\d+)?$/.test(s) ? (Number(s) === 0 ? 'Free' : '$' + Number(s).toLocaleString('en-US')) : s; }
  function short(s) { s = String(s || ''); return s.length > 400 ? s.slice(0, 400).replace(/\s+\S*$/, '') + '…' : s; }
  function draw() {
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    var list = ads.filter(function (a) { var t = (a.title + ' ' + a.desc).toLowerCase(); return words.every(function (w) { return t.indexOf(w) >= 0; }); });
    count.textContent = ads.length ? list.length + (list.length === ads.length ? '' : ' of ' + ads.length) + ' item' + (ads.length === 1 ? '' : 's') : '';
    if (!ads.length) { grid.innerHTML = '<div class="empty">Nothing here right now. Check back soon, or <a href="index.html">browse the rest of our sale</a>.</div>'; return; }
    if (!list.length) { grid.innerHTML = '<div class="empty">No items match “' + esc(q) + '”.</div>'; return; }
    // One fold-up section per category, in the order set on the admin page; empty ones are left out.
    var known = {}; cats.forEach(function (c) { known[c.id] = 1; });
    var groups = cats.map(function (c) { return { id: c.id, name: c.name, items: list.filter(function (a) { return a.cat === c.id; }) }; });
    var rest = list.filter(function (a) { return !known[a.cat]; }); if (rest.length) groups.push({ id: '_more', name: 'More items', items: rest });
    groups = groups.filter(function (g) { return g.items.length; });
    // Category buttons across the top: All, then each category with items.
    var all = ads.length, seen = groups.map(function (g) { return g.id; });
    if (pick !== 'all' && seen.indexOf(pick) < 0) pick = 'all';
    chips.hidden = groups.length < 2 && pick === 'all';
    chips.innerHTML = '<button data-pick="all" class="' + (pick === 'all' ? 'on' : '') + '" title="Show every category">All <small>(' + list.length + ')</small></button>' +
      groups.map(function (g) { return '<button data-pick="' + esc(g.id) + '" class="' + (pick === g.id ? 'on' : '') + '" title="Show only ' + esc(g.name) + '">' + esc(g.name) + ' <small>(' + g.items.length + ')</small></button>'; }).join('');
    grid.innerHTML = groups.filter(function (g) { return pick === 'all' || g.id === pick; }).map(function (g) {
      var isShut = !!shut[g.id];
      return '<section class="sec' + (isShut ? ' shut' : '') + '"><button class="cathd" data-fold="' + esc(g.id) + '" aria-expanded="' + !isShut + '" title="' + (isShut ? 'Show' : 'Hide') + ' this category">' +
        esc(g.name) + ' <small>(' + g.items.length + ')</small><span class="tw">' + (isShut ? '▸ Show' : '▾ Hide') + '</span></button>' +
        '<div class="grid">' + g.items.map(cardHtml).join('') + '</div></section>';
    }).join('');
  }
  function cardHtml(a) {
    var d = short(a.desc), long = d.length > 110 || d.split('\n').length > 3;
    return '<article class="card' + (open[a.id] ? ' open' : '') + '">' +
        '<a class="ph" href="' + esc(a.url) + '" target="_blank" rel="noopener" aria-label="Open ' + esc(a.title) + ' on Facebook">' + (a.photo ? '<img src="' + esc(a.photo) + '" alt="' + esc(a.title) + '" loading="lazy" referrerpolicy="no-referrer">' : '<span class="no">📷</span>') + '</a>' +
        '<div class="bd"><h2>' + esc(a.title) + '</h2>' + (a.price !== '' && a.price != null ? '<div class="pr">' + esc(price(a.price)) + '</div>' : '') +
        (d ? '<p class="ds">' + esc(d) + '</p>' + (long ? '<button class="more" data-more="' + esc(a.id) + '">' + (open[a.id] ? 'Show less' : 'Read more') + '</button>' : '') : '') +
        '<a class="go" href="' + esc(a.url) + '" target="_blank" rel="noopener">View on Facebook ↗</a></div></article>';
  }
  grid.addEventListener('click', function (e) {
    var f = e.target.closest('[data-fold]');
    if (f) { var id = f.dataset.fold; shut[id] = !shut[id]; try { localStorage.setItem('fb_shut', JSON.stringify(shut)); } catch (x) {} draw(); return; }
    var b = e.target.closest('[data-more]'); if (!b) return; open[b.dataset.more] = !open[b.dataset.more]; draw();
  });
  chips.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pick]'); if (!b) return;
    pick = b.dataset.pick; if (pick !== 'all') shut[pick] = false; draw(); window.scrollTo({ top: chips.offsetTop - 70, behavior: 'smooth' });
  });
  document.getElementById('q').addEventListener('input', function () { q = this.value.trim(); draw(); });
  Api.quiet('view').then(function (v) { ads = v.fb || []; cats = v.fbCats || []; draw(); })
    .catch(function () { grid.innerHTML = '<div class="empty">Could not load the items. Please try again in a moment.</div>'; });
})();
