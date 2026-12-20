/* House List View (Dec 19, 2026): everything for sale in the house as a simple list, one card per item,
   lot or collection (site-wide standard), under the same categories as the Facebook page. Tapping a card
   opens it on the sale site. Signed-in admins get a category picker on each card (saves in the background). */
(function () {
  var V = null, pw = '', cats = [], ic = {};
  try { pw = localStorage.getItem('ms_pw') || ''; } catch (e) {}
  if (Api.demo) pw = pw || 'demo';

  // One card per lot or treasure box (with its pieces), per collection of 2+ loose pieces, or per item.
  function cards() {
    var items = V.items.filter(function (i) { return i.kind !== 'fixture' && i.status !== 'Sold'; }), byId = {}, pcs = {}, colls = {}, out = [];
    items.forEach(function (i) { byId[i.id] = i; });
    items.forEach(function (i) { if (i.lot && byId[i.lot]) (pcs[i.lot] = pcs[i.lot] || []).push(i); else if (i.kind === 'item' && i.collection) (colls[i.collection] = colls[i.collection] || []).push(i); });
    var seen = {};
    items.forEach(function (i) {
      if (i.lot && byId[i.lot]) return; // shown on its lot's card
      var c = i.kind === 'item' && i.collection && colls[i.collection];
      if (c && c.length > 1) {
        if (seen['C' + i.collection]) return; seen['C' + i.collection] = 1;
        var lead = c.slice().sort(function (a, b) { return String(a.id).localeCompare(String(b.id), undefined, { numeric: true }); }).filter(function (x) { return x.photos[0]; })[0] || c[0];
        out.push({ key: 'C:' + i.collection, lead: lead, name: i.collection, n: c.length, all: c, coll: true });
      } else out.push({ key: i.id, lead: i, name: i.name, n: (pcs[i.id] || []).length, all: [i].concat(pcs[i.id] || []), box: i.kind === 'box' });
    });
    return out;
  }
  function priceLine(g) {
    var i = g.lead;
    if (g.coll) { var ps = g.all.map(function (x) { return x.price; }).filter(Boolean); return ps.length ? 'From ' + dollars(Math.min.apply(null, ps)) : 'Make an offer'; }
    if (i.price) return dollars(i.price) + (g.box && g.n ? ' for the lot' : '');
    return g.box ? 'Make an offer on the lot' : 'Make an offer';
  }
  function sub(g) {
    var i = g.lead, bits = [];
    if (g.coll) bits.push(g.n + ' pieces in this collection');
    else if (g.box && g.n) bits.push(g.n + ' piece' + (g.n === 1 ? '' : 's') + (i.lotOnly ? ', sold as one lot' : ''));
    else if (g.box && i.boxCount) bits.push(Number(i.boxCount).toLocaleString('en-US') + ' pieces');
    if (!g.coll && i.qty > 1) bits.push(i.avail + ' of ' + i.qty + ' available');
    if (i.status === 'Pending') bits.push('Pending');
    if (i.roomName) bits.push(i.roomName);
    return bits.join(' · ');
  }
  function href(g) { var i = g.lead, f = Sale.floorOf(i.room); return 'index.html?' + (f ? 'room=' + encodeURIComponent(f) + '&' : '') + 'item=' + encodeURIComponent(i.id); }
  function catOf(g) { return ic[g.key] || ''; }
  function cardHtml(g) {
    var i = g.lead, pic = i.photos[0], d = g.coll ? (i.story || '') : (i.boxNote || i.details || i.story || '');
    if (d.length > 220) d = d.slice(0, 220).replace(/\s+\S*$/, '') + '…';
    var pick = pw && cats.length ? '<label class="hpick">Category <select data-hcat="' + esc(g.key) + '">' + cats.map(function (c) { return '<option value="' + esc(c.id) + '"' + ((catOf(g) || cats[cats.length - 1].id) === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></label>' : '';
    return '<article class="card"><a class="ph" href="' + esc(href(g)) + '" aria-label="See ' + esc(g.name) + '">' + (pic ? '<img src="' + esc(pic) + '" alt="' + esc(g.name) + '" loading="lazy">' : '<span class="no">📷</span>') +
      (g.n > 1 || g.coll ? '<span class="cnt">' + (g.coll ? g.n : g.n) + ' pieces</span>' : '') + '</a>' +
      '<div class="bd"><h2>' + esc(g.name) + '</h2><div class="pr">' + esc(priceLine(g)) + '</div>' +
      (sub(g) ? '<div class="sub">' + esc(sub(g)) + '</div>' : '') + (d ? '<p class="ds">' + esc(d) + '</p>' : '') + pick +
      '<a class="go house" href="' + esc(href(g)) + '">See it in the house ›</a></div></article>';
  }
  var groups = [];
  function show() {
    groups = cards();
    CatList.start({ store: 'house_shut', cats: cats, empty: 'Nothing listed yet. Check back soon.', cards: groups.map(function (g) {
      return { cat: catOf(g), text: [g.name, g.lead.collection, g.lead.details, g.lead.story, g.lead.roomName].concat(g.all.map(function (x) { return x.name; })).join(' '), html: cardHtml(g) };
    }) });
  }
  // Admin: change a card's category right here (shows at once, saves in the background).
  document.getElementById('grid').addEventListener('change', function (e) {
    var s = e.target.closest('[data-hcat]'); if (!s) return;
    var key = s.dataset.hcat, was = ic[key]; ic[key] = s.value; show();
    Api.call('itemCat', { key: key, cat: s.value }, pw).catch(function (er) { if (was) ic[key] = was; else delete ic[key]; show(); alert('Not saved: ' + er.message); });
  });
  Api.quiet('view').then(function (v) {
    V = v; cats = v.fbCats || []; ic = v.itemCats || {};
    var fl = document.getElementById('fbCount'), n = (v.fb || []).length; if (fl && n) fl.textContent = ' (' + n + ')';
    show();
  }).catch(function () { document.getElementById('grid').innerHTML = '<div class="empty">Could not load the items. Please try again in a moment.</div>'; });
})();
