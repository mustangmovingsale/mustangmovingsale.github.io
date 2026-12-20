/* Several bundles per buyer (Dec 19, 2026). Kept on this device (localStorage "ms_bundles"), shared by the
   sale page, the House view Items list and the Facebook Items list. Buyers can name as many bundles as they like
   and change them freely until they send an offer on one; once the offer is sent, that bundle leaves this list
   (it's then under "My offers"). "Add to bundle" always adds to the bundle picked as the current one.
   Replaces the single bundle in "ms_bundle" (moved over automatically). */
var Bundles = (function () {
  var KEY = 'ms_bundles', S = null;
  function fresh(items) { return { id: 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1000), name: 'My bundle', items: items || [] }; }
  function read() {
    try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
    if (!S || !Array.isArray(S.list)) {
      var old = []; try { old = JSON.parse(localStorage.getItem('ms_bundle') || '[]'); } catch (e) {}
      var b = fresh(Array.isArray(old) ? old : []); S = { list: [b], cur: b.id }; save();
      try { localStorage.removeItem('ms_bundle'); } catch (e) {}
    }
    if (!S.list.length) { var n = fresh(); S.list.push(n); S.cur = n.id; }
    if (!byId(S.cur)) S.cur = S.list[0].id;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function byId(id) { for (var i = 0; i < S.list.length; i++) if (S.list[i].id === id) return S.list[i]; return null; }
  function cur() { return byId(S.cur); }
  function many() { return S.list.length > 1 || cur().name !== 'My bundle'; }
  function nextName() { var n = S.list.length + 1; while (S.list.some(function (b) { return b.name === 'Bundle ' + n; })) n++; return 'Bundle ' + n; }
  read();
  window.addEventListener('storage', function (e) { if (e.key === KEY) { read(); if (Bundles.onChange) Bundles.onChange(); } });
  var Bundles = {
    list: function () { return S.list; },
    get: byId,
    cur: cur,
    total: function () { return S.list.reduce(function (t, b) { return t + b.items.length; }, 0); },
    setCur: function (id) { if (byId(id)) { S.cur = id; save(); } },
    add: function (name) { var b = fresh(); b.name = String(name || '').trim() || nextName(); S.list.push(b); S.cur = b.id; save(); return b; },
    rename: function (id, name) { var b = byId(id); name = String(name || '').trim().slice(0, 60); if (b && name) { b.name = name; save(); } },
    drop: function (id) { S.list = S.list.filter(function (b) { return b.id !== id; }); if (!S.list.length) S.list.push(fresh()); if (!byId(S.cur)) S.cur = S.list[0].id; save(); },
    has: function (id) { return cur().items.indexOf(id) >= 0; },
    hasAll: function (ids) { var c = cur().items; return ids.length > 0 && ids.every(function (id) { return c.indexOf(id) >= 0; }); },
    // Adds the ids to the current bundle, or takes them out if they're all already in it.
    toggle: function (ids) {
      var c = cur().items, all = Bundles.hasAll(ids);
      ids.forEach(function (id) { var k = c.indexOf(id); if (all && k >= 0) c.splice(k, 1); else if (!all && k < 0) c.push(id); });
      save();
    },
    removeItem: function (bid, id) { var b = byId(bid); if (b) { var k = b.items.indexOf(id); if (k >= 0) { b.items.splice(k, 1); save(); } } },
    // Button words: plain "Add to bundle" while there's just the one unnamed bundle, the bundle's name otherwise.
    addLabel: function (n) { return many() ? '+ Add to “' + cur().name + '”' : '+ Add to bundle' + (n > 1 ? ' (all ' + n + ')' : ''); },
    inLabel: function () { return many() ? '✓ In “' + cur().name + '”' : '✓ In my bundle'; },
    headLabel: function () { return '🧺 My bundle' + (S.list.length > 1 ? 's' : '') + ' (' + Bundles.total() + ')'; },
    onChange: null
  };
  return Bundles;
})();
