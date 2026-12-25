/* House List View (Dec 19, 2026): everything for sale in the house as a simple list, one card per item,
   lot or collection (site-wide standard), under the same categories as the Facebook page. Tapping a card
   opens it on the sale site. Buyers can favorite cards and add them to their bundle right here (same favorites
   and bundle as the rest of the site, kept on this device). Signed-in admins get a category picker on each card. */
(function () {
  var V = null, pw = '', cats = [], ic = {};
  try { pw = localStorage.getItem('ms_pw') || ''; } catch (e) {}
  if (Api.demo) pw = pw || 'demo';

  var cards = function () { return HouseGroups.build(V.items); }, priceLine = HouseGroups.price, sub = HouseGroups.sub, href = HouseGroups.href;
  function catOf(g) { return HouseGroups.catOf(g, ic, cats); }
  // What a card's heart and bundle button act on: every piece of a collection, otherwise the lot/box or item itself.
  function targets(g) { return g.coll ? g.all : [g.lead]; }
  function buyable(g) { return g.lead.status !== 'Pending' || g.coll || g.lead.qty > 1; }
  function cardHtml(g) {
    var i = g.lead, pic = cardPic(i), d = g.coll ? (i.story || '') : (i.boxNote || i.details || i.story || '');
    if (d.length > 220) d = d.slice(0, 220).replace(/\s+\S*$/, '') + '…';
    var pick = pw && cats.length ? '<label class="hpick">Category <select data-hcat="' + esc(g.key) + '">' + cats.map(function (c) { return '<option value="' + esc(c.id) + '"' + (catOf(g) === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></label>' : '';
    return '<article class="card"><a class="ph" href="' + esc(href(g)) + '" aria-label="See ' + esc(g.name) + '">' + (pic ? '<img' + (cardCut(i) ? ' class="iscut"' : '') + ' src="' + esc(phSz(pic, 400)) + '" alt="' + esc(g.name) + '" loading="lazy">' : '<span class="no">📷</span>') +
      (g.n > 1 || g.coll ? '<span class="cnt">' + (g.coll ? g.n : g.n) + ' pieces</span>' : '') + '</a>' +
      '<div class="bd"><h2>' + esc(g.name) + '</h2><div class="pr">' + esc(priceLine(g)) + '</div>' +
      (sub(g) ? '<div class="sub">' + esc(sub(g)) + '</div>' : '') + (d ? '<p class="ds">' + esc(d) + '</p>' : '') + pick +
      FavBundle.buttons(g.key, targets(g), { noBundle: !buyable(g) }) +
      '<a class="go house" href="' + esc(href(g)) + '">See it in the house ›</a></div></article>';
  }
  var groups = [];
  function show() {
    groups = cards(); var byId = Finder.index(V.items), tell = Finder.item(byId);
    CatList.start({ store: 'house_shut', cats: cats, empty: 'Nothing listed yet. Check back soon.', cards: groups.map(function (g) {
      var D = g.all.map(tell), all = function (k) { return D.map(function (d) { return d[k]; }).join(' '); }; // Dec 24: search.js
      return { cat: catOf(g), text: g.name + ' ' + all('text'), name: g.name + ' ' + all('name'), vint: D.some(function (d) { return d.vint; }), kw: all('kw'), html: cardHtml(g) };
    }) });
  }
  function byKey(k) { return groups.filter(function (g) { return g.key === k; })[0]; }
  FavBundle.wire(document.getElementById('grid'), function (k) { var g = byKey(k); return g ? targets(g) : null; }, show);
  // Admin: change a card's category right here (shows at once, saves in the background).
  document.getElementById('grid').addEventListener('change', function (e) {
    var s = e.target.closest('[data-hcat]'); if (!s) return;
    var key = s.dataset.hcat, was = ic[key]; ic[key] = s.value; show();
    Api.call('itemCat', { key: key, cat: s.value }, pw).catch(function (er) { if (was) ic[key] = was; else delete ic[key]; show(); alert('Not saved: ' + er.message); });
  });
  Api.view(function (v) {
    V = v; cats = v.fbCats || []; ic = v.itemCats || {}; FavBundle.button();
    document.getElementById('fbCount').textContent = ' (' + ListCounts.fb(v) + ')'; document.getElementById('houseCount').textContent = ' (' + ListCounts.house(v) + ')';
    show();
  }).catch(function () { document.getElementById('grid').innerHTML = '<div class="empty">Could not load the items. Please try again in a moment.</div>'; });
})();
