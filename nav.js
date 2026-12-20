/* Phone and browser Back button (Dec 19, 2026). Going inside the house, into a room, or opening a pop-up each
   adds a step to the browser history, so Back returns to the previous view instead of leaving the site:
   pop-up → closes it; room → back to the house; inside → back to the front of the house. */
var Nav = (function () {
  var skip = 0;
  function st() { return history.state || {}; }
  function depth() { return st().d || 0; }
  function push(extra) { var s = { ms: 'in', d: depth() + 1, room: st().room || '' }; for (var k in extra) s[k] = extra[k]; history.pushState(s, ''); }
  function openDialogs() { return Array.prototype.slice.call(document.querySelectorAll('dialog[open]')); }
  // Entrance.set() calls this when the visitor goes in or out.
  function inside(on) {
    if (on) { if (st().ms !== 'in') { if (!history.state) history.replaceState({ ms: 'out' }, ''); push({}); } }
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
        setTimeout(function () { if (st().dlg && !openDialogs().length) { skip++; history.back(); } }, 0);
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
  });
  wrapDialogs();
  function init() {
    wrapRoom(); roomButtons();
    if (!document.body.classList.contains('outside')) inside(true); // reloaded while inside
  }
  return { init: init, inside: inside };
})();
