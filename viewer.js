/* Full-screen photo viewer (Dec 18). A photo can carry info: a function returning price + buy/offer/details buttons.
   Full-screen photo viewer (Dec 18): tap a piece's photo to see it as big as the screen allows.
   Arrows/swipe for more views, tap the photo to zoom in on the spot, Esc or ✕ to close. */
var Viewer = (function () {
  var dlg, list = [], k = 0, title = '';
  function build() {
    dlg = document.createElement('dialog'); dlg.className = 'fsv'; dlg.setAttribute('aria-label', 'Full-screen photo');
    dlg.innerHTML = '<div class="fsv-top"><div class="fsv-t"></div><button class="fsv-x" aria-label="Close full screen">✕ Close</button></div>' +
      '<div class="fsv-stage"><img alt=""><button class="fsv-nav l" title="Previous photo (← key)">‹<span>Previous</span></button><button class="fsv-nav r" title="Next photo (→ key)"><span>Next</span>›</button></div>' +
      '<div class="fsv-info"></div><div class="fsv-bar"></div>';
    document.body.appendChild(dlg); if (window.FS) FS.track(dlg);
    var img = dlg.querySelector('img'), stage = dlg.querySelector('.fsv-stage');
    dlg.addEventListener('click', function (e) {
      if (e.target.closest('.fsv-x')) return close();
      // Buy / offer / details buttons for the piece shown: the page's own handlers do the work after this.
      var ib = e.target.closest('.fsv-info button');
      if (ib) { if (ib.hasAttribute('data-stay')) { setTimeout(draw, 0); setTimeout(draw, 900); } else close(); return; }
      if (e.target.closest('.fsv-nav')) return step(e.target.closest('.l') ? -1 : 1);
      var th = e.target.closest('[data-fk]'); if (th) { k = +th.dataset.fk; draw(); return; }
      if (e.target === img) {
        if (stage.classList.toggle('zoom')) { var r = img.getBoundingClientRect(); img.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%'; }
      }
    });
    dlg.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); });
    var sx = null;
    stage.addEventListener('touchstart', function (e) { sx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    stage.addEventListener('touchend', function (e) { if (sx === null || stage.classList.contains('zoom')) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); sx = null; });
  }
  function step(n) { if (list.length < 2) return; k = (k + n + list.length) % list.length; draw(); }
  function draw() {
    var v = list[k], img = dlg.querySelector('img');
    dlg.querySelector('.fsv-stage').classList.remove('zoom');
    img.src = phSz(v.u, 800); img.alt = title + ', ' + v.l;
    dlg.querySelector('.fsv-t').textContent = title + (list.length > 1 ? ' · ' + v.l + ' (' + (k + 1) + ' of ' + list.length + ')' : '');
    var inf = dlg.querySelector('.fsv-info'), ih = typeof v.info === 'function' ? v.info() : (v.info || '');
    inf.innerHTML = ih; inf.hidden = !ih;
    dlg.querySelectorAll('.fsv-nav').forEach(function (b) { b.hidden = list.length < 2; });
    dlg.querySelector('.fsv-bar').innerHTML = list.length > 1 ? list.map(function (x, j) { return '<button data-fk="' + j + '" class="' + (j === k ? 'on' : '') + '"><img src="' + esc(phSz(x.t || x.u, 400)) + '" loading="lazy" alt=""><span>' + esc(x.l) + '</span></button>'; }).join('') : '';
  }
  function open(photos, start, name) {
    list = photos.filter(function (x) { return x.u; }); if (!list.length) return;
    if (!dlg) build();
    k = Math.max(0, Math.min(start || 0, list.length - 1)); title = name || '';
    draw(); if (!dlg.open) dlg.showModal();
  }
  function close() { if (dlg && dlg.open) dlg.close(); }
  return { open: open, close: close };
})();
