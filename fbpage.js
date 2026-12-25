/* "Also on Facebook Marketplace" page (Dec 19, 2026): Debbie's ads that Richard added. Each one is a real sale
   item (room "Facebook Marketplace", FB1, FB2...), so buyers favorite it, add it to their bundle, and Grab It or
   make an offer on the sale site, just like the house items. The list (search, category buttons, fold-up
   sections) is catlist.js; favorites and bundle are favbundle.js, both shared with house.html. */
(function () {
  var ads = [], cats = [], byItem = {}, open = {};
  var EMPTY = 'Nothing here right now. Check back soon, or <a href="house.html">see the items in our house</a>.';
  function price(p) { var s = String(p).trim(); return /^\d+(\.\d+)?$/.test(s) ? (Number(s) === 0 ? 'Free' : '$' + Number(s).toLocaleString('en-US')) : s; }
  function short(s) { s = String(s || ''); return s.length > 400 ? s.slice(0, 400).replace(/\s+\S*$/, '') + '…' : s; }
  function itemHref(id) { return 'index.html?item=' + encodeURIComponent(id) + '&from=list' + (Api.demo ? '&demo=1' : ''); }
  // Dec 19: on phones the Facebook link opens in the same window, so the phone's Back button comes back here.
  var fbTarget = matchMedia('(max-width:760px)').matches ? '' : ' target="_blank"';
  // Dec 20: Debbie's Vinted items are links only: no favorites, bundle, Grab It or offers; the card sends buyers to her Vinted ad.
  var vtTarget = matchMedia('(max-width:760px)').matches ? '' : ' target="_blank"';
  function vintedCard(a) {
    var d = short(a.desc), long = d.length > 110 || d.split('\n').length > 3, pr = a.price !== '' && a.price != null ? price(a.price) : '';
    return '<article class="card vt' + (open[a.id] ? ' open' : '') + '">' +
      '<a class="ph" href="' + esc(a.url) + '"' + vtTarget + ' rel="noopener" aria-label="See ' + esc(a.title) + ' on Vinted">' + (a.photo ? '<img src="' + esc(phSz(a.photo, 400)) + '" alt="' + esc(a.title) + '" loading="lazy" referrerpolicy="no-referrer">' : '<span class="no">📷</span>') + '<span class="vtag">On Vinted</span></a>' +
      '<div class="bd"><h2>' + esc(a.title) + '</h2>' + (pr ? '<div class="pr">' + esc(pr) + '</div>' : '') +
      (d ? '<p class="ds">' + esc(d) + '</p>' + (long ? '<button class="more" data-more="' + esc(a.id) + '">' + (open[a.id] ? 'Show less' : 'Read more') + '</button>' : '') : '') +
      '<a class="go vt" href="' + esc(a.url) + '"' + vtTarget + ' rel="noopener" title="Opens this item on Vinted, where you buy it (Vinted ships it)">View on Vinted ↗</a></div></article>';
  }
  function cardHtml(a) {
    if (a.src === 'vinted') return vintedCard(a);
    var it = byItem[a.item], d = short(a.desc), long = d.length > 110 || d.split('\n').length > 3;
    var see = it ? itemHref(it.id) : a.url, st = it && it.status !== 'Available' ? it.status : '';
    var pr = it ? (it.price ? dollars(it.price) : 'Make an offer') : (a.price !== '' && a.price != null ? price(a.price) : '');
    return '<article class="card' + (open[a.id] ? ' open' : '') + '">' +
      '<a class="ph" href="' + esc(see) + '" aria-label="See ' + esc(a.title) + '">' + (a.photo ? '<img src="' + esc(phSz(a.photo, 400)) + '" alt="' + esc(a.title) + '" loading="lazy" referrerpolicy="no-referrer">' : '<span class="no">📷</span>') +
      (st ? '<span class="cnt">' + esc(st) + '</span>' : '') + '</a>' +
      '<div class="bd"><h2>' + esc(a.title) + '</h2>' + (pr ? '<div class="pr">' + esc(pr) + '</div>' : '') +
      (d ? '<p class="ds">' + esc(d) + '</p>' + (long ? '<button class="more" data-more="' + esc(a.id) + '">' + (open[a.id] ? 'Show less' : 'Read more') + '</button>' : '') : '') +
      (it ? FavBundle.buttons(a.id, [it], { noBundle: it.status === 'Pending' && !(it.qty > 1) }) : '') +
      (it ? '<a class="go house" href="' + esc(see) + '">Grab it or make an offer ›</a>' : '') +
      '<a class="fblnk" href="' + esc(a.url) + '"' + fbTarget + ' rel="noopener">See it on Facebook ↗</a></div></article>';
  }
  function show() { CatList.start({ store: 'fb_shut', cats: cats, empty: EMPTY, cards: ads.map(function (a) { var it = byItem[a.item], m = it ? Finder.marks(it) : Finder.ad(a); return { cat: a.cat, text: a.title + ' ' + a.desc, name: a.title, vint: m.vint, kw: m.kw, html: cardHtml(a) }; }) }); }
  var grid = document.getElementById('grid');
  grid.addEventListener('click', function (e) { var b = e.target.closest('[data-more]'); if (!b) return; open[b.dataset.more] = !open[b.dataset.more]; show(); });
  FavBundle.wire(grid, function (k) { var a = ads.filter(function (x) { return x.id === k; })[0], it = a && byItem[a.item]; return it ? [it] : null; }, show);
  Api.view(function (v) {
    ads = v.fb || []; cats = v.fbCats || []; byItem = {}; (v.items || []).forEach(function (i) { byItem[i.id] = i; });
    FavBundle.button(); show();
    document.getElementById('fbCount').textContent = ' (' + ListCounts.fb(v) + ')'; document.getElementById('houseCount').textContent = ' (' + ListCounts.house(v) + ')';
  }).catch(function () { grid.innerHTML = '<div class="empty">Could not load the items. Please try again in a moment.</div>'; });
})();
