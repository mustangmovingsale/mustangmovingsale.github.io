/* Part 3 (Dec 18): landing page. Starts outside once per browser session; going in shows the dollhouse map. */
var Entrance = (function () {
  var KEY = 'ms_inside';
  function isInside() { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function set(inside) { try { sessionStorage.setItem(KEY, inside ? '1' : '0'); } catch (e) {} document.body.classList.toggle('outside', !inside); if (window.Nav) Nav.inside(inside); }
  function goIn(instant) {
    var en = document.getElementById('entrance');
    if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('outside') === false) { set(true); return; }
    en.classList.add('going');
    setTimeout(function () { set(true); en.classList.remove('going'); window.scrollTo({ top: 0 }); if (window.Dollhouse) Dollhouse.go('property'); }, 1000);
  }
  // Zoom back out of the front door to the full front-of-house photo.
  function goOut() {
    var en = document.getElementById('entrance'), st = en.querySelector('.en-stage');
    st.style.transition = 'none'; en.classList.add('going'); set(false); window.scrollTo({ top: 0 });
    void st.offsetWidth; st.style.transition = '';
    requestAnimationFrame(function () { requestAnimationFrame(function () { en.classList.remove('going'); }); });
  }
  function overhead() {
    // Full screen, like item photos.
    Viewer.open([{ u: 'photos/house/overhead.jpg?v=2', l: 'From above' }], 0, 'Our whole property: 1.8 acres');
  }
  function init() {
    set(isInside());
    document.getElementById('entrance').addEventListener('click', function (e) {
      if (e.target.closest('[data-enover]')) { overhead(); return; }
      if (e.target.closest('[data-enin]') || e.target.closest('.en-stage')) goIn();
    });
    // Any shortcut into a room (tabs, search, room tiles) takes the visitor inside first.
    if (typeof window.goRoom === 'function') { var og = window.goRoom; window.goRoom = function (k) { set(true); return og(k); }; }
  }
  return { init: init, goIn: goIn, goOut: goOut, overhead: overhead };
})();
