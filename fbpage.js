/* "Also on Facebook Marketplace" page: Debbie's ads that Richard added on the admin page (Dec 19, 2026).
   The list itself (search, category buttons, fold-up sections) is catlist.js, shared with house.html. */
(function () {
  var ads = [], cats = [], open = {};
  var EMPTY = 'Nothing here right now. Check back soon, or <a href="house.html">see the items in our house</a>.';
  function price(p) { var s = String(p).trim(); return /^\d+(\.\d+)?$/.test(s) ? (Number(s) === 0 ? 'Free' : '$' + Number(s).toLocaleString('en-US')) : s; }
  function short(s) { s = String(s || ''); return s.length > 400 ? s.slice(0, 400).replace(/\s+\S*$/, '') + '…' : s; }
  function cardHtml(a) {
    var d = short(a.desc), long = d.length > 110 || d.split('\n').length > 3;
    return '<article class="card' + (open[a.id] ? ' open' : '') + '">' +
      '<a class="ph" href="' + esc(a.url) + '" target="_blank" rel="noopener" aria-label="Open ' + esc(a.title) + ' on Facebook">' + (a.photo ? '<img src="' + esc(a.photo) + '" alt="' + esc(a.title) + '" loading="lazy" referrerpolicy="no-referrer">' : '<span class="no">📷</span>') + '</a>' +
      '<div class="bd"><h2>' + esc(a.title) + '</h2>' + (a.price !== '' && a.price != null ? '<div class="pr">' + esc(price(a.price)) + '</div>' : '') +
      (d ? '<p class="ds">' + esc(d) + '</p>' + (long ? '<button class="more" data-more="' + esc(a.id) + '">' + (open[a.id] ? 'Show less' : 'Read more') + '</button>' : '') : '') +
      '<a class="go" href="' + esc(a.url) + '" target="_blank" rel="noopener">View on Facebook ↗</a></div></article>';
  }
  function show() { CatList.start({ store: 'fb_shut', cats: cats, empty: EMPTY, cards: ads.map(function (a) { return { cat: a.cat, text: a.title + ' ' + a.desc, html: cardHtml(a) }; }) }); }
  document.getElementById('grid').addEventListener('click', function (e) { var b = e.target.closest('[data-more]'); if (!b) return; open[b.dataset.more] = !open[b.dataset.more]; show(); });
  Api.quiet('view').then(function (v) { ads = v.fb || []; cats = v.fbCats || []; show(); })
    .catch(function () { document.getElementById('grid').innerHTML = '<div class="empty">Could not load the items. Please try again in a moment.</div>'; });
})();
