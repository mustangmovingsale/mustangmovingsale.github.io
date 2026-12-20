/* House List View (Dec 19, 2026): everything for sale in the house as a simple list, one card per item,
   lot or collection (site-wide standard), under the same categories as the Facebook page. Tapping a card
   opens it on the sale site. Buyers can favorite cards and add them to their bundle right here (same favorites
   and bundle as the rest of the site, kept on this device). Signed-in admins get a category picker on each card. */
(function () {
  var V = null, pw = '', cats = [], ic = {}, bundle = [], myFavs = {};
  try { bundle = JSON.parse(localStorage.getItem('ms_bundle') || '[]'); myFavs = JSON.parse(localStorage.getItem('ms_favs') || '{}'); } catch (e) {}
  try { pw = localStorage.getItem('ms_pw') || ''; } catch (e) {}
  if (Api.demo) pw = pw || 'demo';

  var cards = function () { return HouseGroups.build(V.items); }, priceLine = HouseGroups.price, sub = HouseGroups.sub, href = HouseGroups.href;
  function catOf(g) { return HouseGroups.catOf(g, ic, cats); }
  // What a card's heart and bundle button act on: every piece of a collection, otherwise the lot/box or item itself.
  function ids(g) { return g.coll ? g.all.map(function (x) { return x.id; }) : [g.lead.id]; }
  function favOn(g) { return ids(g).every(function (id) { return myFavs[id]; }); }
  function inBundle(g) { return ids(g).every(function (id) { return bundle.indexOf(id) >= 0; }); }
  function favCount(g) { return g.coll ? g.all.reduce(function (t, x) { return t + (x.favs || 0); }, 0) : (g.lead.favs || 0); }
  function buyable(g) { return g.lead.status !== 'Pending' || g.coll || g.lead.qty > 1; }
  function cardHtml(g) {
    var i = g.lead, pic = i.photos[0], d = g.coll ? (i.story || '') : (i.boxNote || i.details || i.story || '');
    if (d.length > 220) d = d.slice(0, 220).replace(/\s+\S*$/, '') + '…';
    var pick = pw && cats.length ? '<label class="hpick">Category <select data-hcat="' + esc(g.key) + '">' + cats.map(function (c) { return '<option value="' + esc(c.id) + '"' + (catOf(g) === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></label>' : '';
    return '<article class="card"><a class="ph" href="' + esc(href(g)) + '" aria-label="See ' + esc(g.name) + '">' + (pic ? '<img src="' + esc(pic) + '" alt="' + esc(g.name) + '" loading="lazy">' : '<span class="no">📷</span>') +
      (g.n > 1 || g.coll ? '<span class="cnt">' + (g.coll ? g.n : g.n) + ' pieces</span>' : '') + '</a>' +
      '<div class="bd"><h2>' + esc(g.name) + '</h2><div class="pr">' + esc(priceLine(g)) + '</div>' +
      (sub(g) ? '<div class="sub">' + esc(sub(g)) + '</div>' : '') + (d ? '<p class="ds">' + esc(d) + '</p>' : '') + pick +
      '<div class="acts"><button class="heart' + (favOn(g) ? ' on' : '') + '" data-hfav="' + esc(g.key) + '" title="' + (favOn(g) ? 'Remove from' : 'Add to') + ' my favorites' + (g.coll ? ' (all ' + g.n + ' pieces)' : '') + '">' + (favOn(g) ? '♥' : '♡') + ' ' + favCount(g) + '</button>' +
      (buyable(g) ? '<button class="bnd' + (inBundle(g) ? ' on' : '') + '" data-hbnd="' + esc(g.key) + '" title="' + (inBundle(g) ? 'Take it out of my bundle' : 'Add to my bundle, then make one offer for everything in it') + '">' + (inBundle(g) ? '✓ In my bundle' : '+ Add to bundle' + (g.coll ? ' (all ' + g.n + ')' : '')) + '</button>' : '') + '</div>' +
      '<a class="go house" href="' + esc(href(g)) + '">See it in the house ›</a></div></article>';
  }
  var groups = [];
  function show() {
    groups = cards();
    CatList.start({ store: 'house_shut', cats: cats, empty: 'Nothing listed yet. Check back soon.', cards: groups.map(function (g) {
      return { cat: catOf(g), text: [g.name, g.lead.collection, g.lead.details, g.lead.story, g.lead.roomName].concat(g.all.map(function (x) { return x.name; })).join(' '), html: cardHtml(g) };
    }) });
  }
  function byKey(k) { return groups.filter(function (g) { return g.key === k; })[0]; }
  function bundleBtn() { var b = document.getElementById('bundleBtn'); if (b && Api.demo) b.href = 'index.html?bundle=1&demo=1'; if (b) b.textContent = '🧺 My bundle (' + bundle.length + ')'; }
  // Favorites and bundle: show the change at once; favorites also save to the sale in the background.
  document.getElementById('grid').addEventListener('click', function (e) {
    var f = e.target.closest('[data-hfav]'), b = e.target.closest('[data-hbnd]');
    if (f) {
      var g = byKey(f.dataset.hfav); if (!g) return; var on = !favOn(g);
      ids(g).forEach(function (id) {
        if (!!myFavs[id] === on) return; if (on) myFavs[id] = 1; else delete myFavs[id];
        var it = g.all.filter(function (x) { return x.id === id; })[0]; if (it) it.favs = Math.max(0, (it.favs || 0) + (on ? 1 : -1));
        Api.call('favorite', { itemId: id, device: deviceId(), on: on, contact: null }).then(function (r) { if (it && r && r.count != null) { it.favs = r.count; show(); } }).catch(function () {});
      });
      try { localStorage.setItem('ms_favs', JSON.stringify(myFavs)); } catch (x) {}
      show();
    } else if (b) {
      var g2 = byKey(b.dataset.hbnd); if (!g2) return; var all = inBundle(g2);
      ids(g2).forEach(function (id) { var k = bundle.indexOf(id); if (all && k >= 0) bundle.splice(k, 1); else if (!all && k < 0) bundle.push(id); });
      try { localStorage.setItem('ms_bundle', JSON.stringify(bundle)); } catch (x) {}
      bundleBtn(); show();
    }
  });
  // Admin: change a card's category right here (shows at once, saves in the background).
  document.getElementById('grid').addEventListener('change', function (e) {
    var s = e.target.closest('[data-hcat]'); if (!s) return;
    var key = s.dataset.hcat, was = ic[key]; ic[key] = s.value; show();
    Api.call('itemCat', { key: key, cat: s.value }, pw).catch(function (er) { if (was) ic[key] = was; else delete ic[key]; show(); alert('Not saved: ' + er.message); });
  });
  Api.quiet('view').then(function (v) {
    V = v; cats = v.fbCats || []; ic = v.itemCats || {}; bundleBtn();
    var fl = document.getElementById('fbCount'), n = (v.fb || []).length; if (fl && n) fl.textContent = ' (' + n + ')';
    show();
  }).catch(function () { document.getElementById('grid').innerHTML = '<div class="empty">Could not load the items. Please try again in a moment.</div>'; });
})();
