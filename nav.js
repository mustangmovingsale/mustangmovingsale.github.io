/* Phone and browser Back button (Dec 19, 2026). Going inside the house, into a room, or opening a pop-up each
   adds a step to the browser history, so Back returns to the previous view instead of leaving the site:
   pop-up → closes it; room → back to the house; inside → back to the front of the house. */
var Nav = (function () {
  var skip = 0, toList = false;
  // Dec 19: every history step remembers its position (_i), so "back to the list page" knows how far to go.
  var base = history.length - 1, hp = history.pushState.bind(history), hr = history.replaceState.bind(history);
  function pos() { var s = history.state; return s && s._i != null ? s._i : base; }
  function withPos(s, i) { var o = {}; if (s && typeof s === 'object') for (var k in s) o[k] = s[k]; o._i = i; return o; }
  history.pushState = function (s, t, u) { return hp(withPos(s, pos() + 1), t, u); };
  history.replaceState = function (s, t, u) { return hr(withPos(s, pos()), t, u); };
  var listAt = -1; // position of the list page an item was opened from
  function st() { return history.state || {}; }
  function depth() { return st().d || 0; }
  function push(extra) { var s = { ms: 'in', d: depth() + 1, room: st().room || '' }; for (var k in extra) s[k] = extra[k]; history.pushState(s, ''); }
  function openDialogs() { return Array.prototype.slice.call(document.querySelectorAll('dialog[open]')); }
  // Entrance.set() calls this when the visitor goes in or out.
  function inside(on) {
    if (on) { if (st().ms !== 'in') { if (!st().ms) history.replaceState({ ms: 'out' }, ''); push({}); } }
    else if (depth() > 0) { skip++; history.go(-depth()); } // left by a button: drop the steps we added
  }
  // Rooms (computer): each room is a step.
  function wrapRoom() {
    if (typeof window.goRoom !== 'function') return;
    var og = window.goRoom;
    window.goRoom = function (k) { var r = og(k); if (k && st().room !== k && !st().dlg) push({ room: k }); return r; };
  }
  function roomButtons() {
    ['sfBack', 'backAll'].forEach(function (id) {
      var b = document.getElementById(id); if (!b) return;
      b.addEventListener('click', function () { if (st().room && !st().dlg) { skip++; history.back(); } });
    });
  }
  // Pop-ups: opening one is a step; closing it with ✕/Cancel removes that step.
  function wrapDialogs() {
    var show = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function () {
      var r = show.apply(this, arguments);
      if (!st().dlg) push({ dlg: 1 });
      if (!this.__navWired) { this.__navWired = 1; this.addEventListener('close', function () {
        setTimeout(function () {
          if (toList && !openDialogs().length) { toList = false; var n = listAt - pos(); if (n < 0) history.go(n); return; } // back to the list page it came from
          if (st().dlg && !openDialogs().length) { skip++; history.back(); }
        }, 60);
      }); }
      return r;
    };
  }
  window.addEventListener('popstate', function () {
    if (skip) { skip--; return; }
    var s = st();
    if (!s.dlg) openDialogs().forEach(function (d) { try { d.close(); } catch (e) {} });
    if (s.ms !== 'in') { if (!document.body.classList.contains('outside') && window.Entrance) Entrance.goOut(); return; }
    if (typeof room !== 'undefined' && room && !s.room && typeof render === 'function') { room = ''; render(); window.scrollTo({ top: 0 }); }
    else if (typeof room !== 'undefined' && s.room && room !== s.room && typeof render === 'function') { room = s.room; lastFloor = ''; render(); window.scrollTo({ top: 0 }); } // Dec 20: shop ⇄ its room
  });
  wrapDialogs();
  function init() {
    wrapRoom(); roomButtons();
    if (!document.body.classList.contains('outside')) inside(true); // reloaded while inside
  }
  return { init: init, inside: inside, returnOnClose: function () { toList = true; listAt = base - 1; var sh = document.getElementById('sheet'); if (sh && !sh.__navList) { sh.__navList = 1; sh.addEventListener('close', function () { setTimeout(function () { if (toList && !openDialogs().length) { toList = false; var n = listAt - pos(); if (n < 0) history.go(n); } }, 60); }); } } };
})();
