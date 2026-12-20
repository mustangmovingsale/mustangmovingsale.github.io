/* House cards (Dec 19, 2026), shared by the House List View (housepage.js) and the admin House list tab
   (houseadmin.js): one card per lot or treasure box (with its pieces), per collection of 2+ loose pieces,
   or per item (site-wide one-card-per-group standard). Each card's category key is the lot/box/item id,
   or "C:" + collection name. Takes the sale's public view items (Facebook items, room FB, are left out:
   they have their own page). */
var HouseGroups = (function () {
  function build(all) {
    var items = all.filter(function (i) { return i.kind !== 'fixture' && i.status !== 'Sold' && i.room !== 'FB'; }), byId = {}, pcs = {}, colls = {}, out = [], seen = {};
    items.forEach(function (i) { byId[i.id] = i; });
    items.forEach(function (i) { if (i.lot && byId[i.lot]) (pcs[i.lot] = pcs[i.lot] || []).push(i); else if (i.kind === 'item' && i.collection) (colls[i.collection] = colls[i.collection] || []).push(i); });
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
  function price(g) {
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
  function href(g) { var i = g.lead, f = Sale.floorOf(i.room); return 'index.html?' + (f ? 'room=' + encodeURIComponent(f) + '&' : '') + 'item=' + encodeURIComponent(i.id) + '&from=list'; }
  // A card with no category yet goes in "Miscellaneous for Sale" (the starting category c2, whatever it's renamed),
  // or the bottom category if that one was deleted.
  function catOf(g, ic, cats) {
    var c = ic[g.key], has = function (id) { return cats.some(function (x) { return x.id === id; }); };
    return has(c) ? c : has('c2') ? 'c2' : (cats.length ? cats[cats.length - 1].id : '');
  }
  return { build: build, price: price, sub: sub, href: href, catOf: catOf };
})();
