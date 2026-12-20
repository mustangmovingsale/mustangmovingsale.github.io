/* Back trail (Dec 18): a bar at the bottom of the screen that shows where you are
   (Front of the house › House & shop › The house › Living room) with a Back button that retraces one step,
   and every step in the trail is tappable to jump back to it. */
var Trail = (function () {
  var bar;
  function level() { return window.Dollhouse ? Dollhouse.level() : 'property'; }
  function steps() {
    if (document.body.classList.contains('outside')) return [];
    var s = [{ k: 'out', t: '🏡 Front of the house', sm: 'Outside' }, { k: 'property', t: '🗺️ House & shop', sm: 'Map' }];
    var L = level(), fl = window.room || '';
    if (fl === 'S' || (!fl && L === 'shop')) s.push({ k: 'shop', t: 'The shop', sm: 'Shop' });
    else if (fl || L === 'house' || L === 'room') s.push({ k: 'house', t: 'The house', sm: 'House' });
    var par = fl && window.Shops && Shops.isShop(fl) ? Shops.parent(fl) : ''; // Dec 20: House › Living room › Pewter Shop
    if (par) { var pn = floorName(par); s.push({ k: 'floor:' + par, t: pn, sm: pn }); }
    if (fl) { var n = window.floorName ? floorName(fl) : fl; if (fl !== 'S') s.push({ k: 'floor', t: n, sm: n }); else s[s.length - 1] = { k: 'floor', t: 'The shop', sm: 'Shop' }; }
    return s;
  }
  function closeFloor(then) { if (window.room) { window.room = ''; render(); window.scrollTo({ top: 0 }); } if (then) setTimeout(then, 60); }
  function jump(k) {
    if (k === 'out') { if (window.room) { window.room = ''; render(); } Entrance.goOut(); }
    else if (k.indexOf('floor:') === 0) { goRoom(k.slice(6)); }
    else if (k === 'property' || k === 'house' || k === 'shop') { var was = !!window.room; closeFloor(function () { Dollhouse.go(k); }); if (!was) Dollhouse.go(k); }
    update();
  }
  function back() {
    var s = steps(); if (s.length < 2) return;
    jump(s[s.length - 2].k);
  }
  function update() {
    if (!bar) return;
    var s = steps();
    bar.hidden = !s.length;
    if (!s.length) return;
    bar.innerHTML = '<button class="tr-back" data-trback="1" aria-label="Go back one step">‹ Back</button><nav class="tr-steps" aria-label="Where you are">' +
      s.map(function (x, i) { var last = i === s.length - 1, old = i < s.length - 2 ? ' old' : ''; return (i ? '<span class="tr-sep' + old + '">›</span>' : '') + (last ? '<b aria-current="page"><span class="lg">' + esc(x.t) + '</span><span class="sm">' + esc(x.sm) + '</span></b>' : '<button class="' + old.trim() + '" data-trgo="' + x.k + '"><span class="lg">' + esc(x.t) + '</span><span class="sm">' + esc(x.sm) + '</span></button>'); }).join('') + '</nav>';
  }
  function init() {
    bar = document.createElement('div'); bar.className = 'trail'; bar.hidden = true; document.body.appendChild(bar);
    bar.addEventListener('click', function (e) {
      if (e.target.closest('[data-trback]')) back();
      var g = e.target.closest('[data-trgo]'); if (g) jump(g.dataset.trgo);
    });
    setInterval(update, 400); // cheap: keeps the trail in step with every way of moving around
    update();
  }
  return { init: init, update: update, back: back };
})();
