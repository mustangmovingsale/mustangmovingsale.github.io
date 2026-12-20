/* Admin bar (Dec 18, 2026): one sign-in per device, then a bar at the top of the sales site and the admin
   page to jump between Sales site, Admin, Add pictures (Add a lot) and Add item from anywhere.
   - Sales site: a small "🔑 Admin" button in the header signs in; the bar replaces it once signed in.
   - Live counts (new notifications, offers open, pending) each go straight to that list.
   - Context: in a room you get "Arrange this room" and the add buttons pick that room; an open item gets
     "Edit this item" and "Arrange it on the floor" inside the item page.
   - Back to where I was: the sales site remembers your room and item, the admin page remembers its tab. */
var AdminBar = (function () {
  var K = 'ms_pw', RET = 'ms_ab_ret', TAB = 'ms_ab_tab';
  var isAdminPage = /admin\.html/i.test(location.pathname);
  var signedIn = false, counts = null, adminTab = '', ctx = { room: '', item: '' }, bar = null;

  function get(k, store) { try { return (store || localStorage).getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v, store) { try { (store || localStorage).setItem(k, v); } catch (e) {} }
  function del(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} }
  function pw() { var p = get(K); if (!p) { p = get(K, sessionStorage); if (p) put(K, p); } return p; }
  function savePw(p) { put(K, p); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function floorRoom(f) { var i = window.Sale && Sale.floorInfo(f); return i ? i[2][0] : ''; }
  function floorName(f) { var i = window.Sale && Sale.floorInfo(f); return i ? i[1] : ''; }
  function ret() { try { return JSON.parse(get(RET) || '{}'); } catch (e) { return {}; } }

  function css() {
    if (document.getElementById('abCss')) return;
    var st = document.createElement('style'); st.id = 'abCss';
    st.textContent =
      '.ab{position:sticky;top:0;z-index:45;background:#1F3A5F;color:#fff;font:600 15px/1.3 Inter,system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.2)}' +
      '.ab-in{max-width:1360px;margin:0 auto;padding:6px 14px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}' +
      '.ab-lbl{font-weight:800;color:#FFE08A;margin-right:4px;white-space:nowrap}' +
      '.ab a,.ab button{display:inline-block;color:#fff;background:rgba(255,255,255,.12);border:1.5px solid rgba(255,255,255,.35);border-radius:999px;padding:5px 12px;text-decoration:none;font:700 15px/1.2 Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap}' +
      '.ab a:hover,.ab button:hover{background:rgba(255,255,255,.24)}' +
      '.ab a.on{background:#E3A946;border-color:#E3A946;color:#2A1A02}' +
      '.ab .ab-ctx{background:#2F5A8A;border-color:#7FB0E6}' +
      '.ab .ab-chip{background:#FFF0CC;border-color:#FFF0CC;color:#4A2E05}' +
      '.ab .ab-chip.zero{background:transparent;border-color:rgba(255,255,255,.35);color:#fff}' +
      '.ab .ab-sep{flex:1}' +
      '.ab .ab-out{background:transparent}' +
      '.ab-key{min-height:0!important;padding:6px 12px!important;font-size:14px!important}' +
      '.ab-sheet{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:center;gap:6px;background:#1F3A5F;color:#fff;border-radius:12px;padding:8px 10px;margin:0 0 10px;font:700 15px/1.3 Inter,system-ui,sans-serif}' +
      '.ab-sheet b{color:#FFE08A}.ab-sheet a{color:#fff;background:rgba(255,255,255,.14);border:1.5px solid rgba(255,255,255,.4);border-radius:999px;padding:5px 12px;text-decoration:none}' +
      '.ab-sheet a:hover{background:rgba(255,255,255,.26)}' +
      '.ab-dlg{border:none;border-radius:16px;padding:20px;max-width:360px;width:calc(100% - 32px);box-shadow:0 12px 40px rgba(0,0,0,.3);color:#1B3A6B;font:16px/1.5 Inter,system-ui,sans-serif}' +
      '.ab-dlg::backdrop{background:rgba(20,15,8,.55)}.ab-dlg h3{margin:0 0 10px;font-family:"Libre Caslon Text",Georgia,serif}' +
      '.ab-dlg input{width:100%;font:inherit;padding:10px 12px;border:1.5px solid #C9B99A;border-radius:10px;margin:6px 0 12px;box-sizing:border-box}' +
      '.ab-dlg .r{display:flex;gap:8px;justify-content:flex-end}.ab-dlg button{font:700 15px Inter,system-ui,sans-serif;padding:9px 16px;border-radius:999px;cursor:pointer;border:1.5px solid #1F3A5F}' +
      '.ab-dlg .go{background:#1F3A5F;color:#fff}.ab-dlg .no{background:#fff;color:#1F3A5F}.ab-dlg .e{color:#B23A2E;font-weight:700;min-height:1.4em;margin:0 0 8px}' +
      '@media (max-width:640px){.ab-in{padding:5px 8px;gap:5px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.ab-in::-webkit-scrollbar{display:none}.ab .ab-sep{flex:0 0 4px}.ab a,.ab button{padding:4px 9px;font-size:14px}.ab .lg{display:none}}';
    document.head.appendChild(st);
  }

  /* ---------- the bar ---------- */
  function link(href, label, opts) {
    opts = opts || {};
    return '<a href="' + esc(href) + '" class="' + (opts.cls || '') + '"' + (opts.tab ? ' data-abtab="' + esc(opts.tab) + '"' : '') + (opts.title ? ' title="' + esc(opts.title) + '"' : '') + '>' + label + '</a>';
  }
  // Sample-data preview keeps its ?demo flag when hopping between pages.
  function dq(h) { return window.Api && Api.demo && !/[?&]demo/.test(h) ? h + (h.indexOf('?') < 0 ? '?' : '&') + 'demo=1' : h; }
  function adminHref(q) { return dq('admin.html' + (q ? '?' + q : '')); }
  function sfAdmin() { var e = document.getElementById('sfAdmin'); if (e) e.hidden = !signedIn; }
  function draw() {
    sfAdmin();
    if (!signedIn) { if (bar) bar.hidden = true; document.body.classList.remove('ab-on'); keyBtn(); return; }
    if (window.AdminTools) AdminTools.load(); // Dec 19: admin-only tools load once signed in
    css();
    if (!bar) { bar = document.createElement('div'); bar.id = 'adminBar'; bar.className = 'ab'; document.body.insertBefore(bar, document.body.firstChild); bar.addEventListener('click', onBarClick); }
    bar.hidden = false; document.body.classList.add('ab-on'); keyBtn();
    var r = isAdminPage ? ret() : ctx, rq = r.room ? 'room=' + encodeURIComponent(floorRoom(r.room) || r.room) : '';
    var h = '<div class="ab-in"><span class="ab-lbl">🔑 Admin</span>';
    // Sales site: from the admin page it goes back to the room/item you came from.
    var sHref = 'index.html', sLab = '🛍️ Sales site';
    if (isAdminPage && (r.room || r.item)) {
      sHref += '?' + (r.room ? 'room=' + encodeURIComponent(r.room) : '') + (r.item ? (r.room ? '&' : '') + 'item=' + encodeURIComponent(r.item) : '');
      sLab = '↩️ Back to the sales site<span class="lg">' + (r.room ? ': ' + esc(floorName(r.room)) : '') + '</span>';
    }
    h += link(dq(sHref), sLab, { cls: isAdminPage ? '' : 'on', title: 'Open the sales site' + (isAdminPage && r.room ? ' in the ' + floorName(r.room) : '') });
    var lastTab = get(TAB) || 'alerts';
    h += link(adminHref(isAdminPage ? 'tab=alerts' : 'tab=' + lastTab), '🛠️ Admin', { tab: 'alerts', cls: isAdminPage && ['lot', 'add'].indexOf(adminTab) < 0 ? 'on' : '', title: isAdminPage ? 'Admin notifications' : 'Open the admin page where you left it' });
    h += link(adminHref('tab=lot' + (rq ? '&' + rq : '')), '📷 Add pictures', { tab: 'lot', cls: adminTab === 'lot' && isAdminPage ? 'on' : '', title: 'Load a batch of pictures (Add a lot)' + (r.room ? ' into the ' + floorName(r.room) : '') });
    h += link(adminHref('tab=add' + (rq ? '&' + rq : '')), '➕ Add item', { tab: 'add', cls: adminTab === 'add' && isAdminPage ? 'on' : '', title: 'Add one item' + (r.room ? ' to the ' + floorName(r.room) : '') });
    if (!isAdminPage && ctx.room) h += link(adminHref('floor=' + encodeURIComponent(ctx.room) + '&editroom=1'), '✏️ Edit this room', { cls: 'ab-ctx', title: 'Edit mode: move, turn, resize, add or remove anything in the ' + floorName(ctx.room) });
    if (counts) {
      h += chip(adminHref('tab=alerts'), '🔔', counts.alerts, 'new', 'alerts', 'See new notifications');
      h += chip(adminHref('tab=items&ifilt=' + encodeURIComponent('Offers open')), '💬', counts.offers, counts.offers === 1 ? 'offer open' : 'offers open', 'items:Offers open', 'See items with open offers');
      h += chip(adminHref('tab=items&ifilt=Pending'), '⏳', counts.pending, 'pending', 'items:Pending', 'See pending sales');
      if (counts.requests) h += chip(adminHref('tab=requests'), '🔍', counts.requests, counts.requests === 1 ? 'new request' : 'new requests', 'requests', 'See what buyers are looking for');
      if (counts.drafts) h += chip(adminHref('tab=items&ifilt=draft'), '📝', counts.drafts, counts.drafts === 1 ? 'draft' : 'drafts', 'items:draft', 'See drafts: saved but not on the site yet');
    }
    h += '<span class="ab-sep"></span><span class="site-ver-top"></span><button class="ab-out" data-about="1" title="Sign out of admin on this device">🚪 Sign out</button></div>';
    bar.innerHTML = h;
    if (window.SiteVer) SiteVer.paint(); // Dec 19: version sits left of Sign out (landing page, computer)
    setH();
    sheetStrip();
  }
  function setH() { if (bar && !bar.hidden) document.documentElement.style.setProperty('--abh', bar.offsetHeight + 'px'); }
  window.addEventListener('resize', setH);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(setH);
  function chip(href, ic, n, word, tab, title) {
    return link(href, ic + ' ' + n + ' ' + word, { cls: 'ab-chip' + (n ? '' : ' zero'), tab: tab, title: title });
  }
  function onBarClick(e) {
    var o = e.target.closest('[data-about]');
    if (o) { if (confirm('Sign out of admin on this device?')) signOut(); return; }
    var a = e.target.closest('a[data-abtab]');
    if (a && isAdminPage && typeof window.abGo === 'function') {
      e.preventDefault();
      var q = new URLSearchParams(a.getAttribute('href').split('?')[1] || '');
      window.abGo(q);
    }
  }
  function signOut() {
    del(K); signedIn = false; counts = null;
    if (isAdminPage) location.reload(); else draw();
  }

  /* ---------- sales site: sign-in key, context, live counts ---------- */
  function keyBtn() {
    if (isAdminPage) return;
    var k = document.getElementById('abKey');
    if (!k) {
      var host = document.querySelector('header.top .actions'); if (!host) return;
      css();
      k = document.createElement('button'); k.id = 'abKey'; k.className = 'btn line ab-key'; k.type = 'button';
      k.title = 'Admin sign in (once per device)'; k.setAttribute('aria-label', 'Admin sign in'); k.textContent = '🔑';
      k.onclick = signInDlg; host.appendChild(k);
    }
    k.hidden = signedIn;
  }
  function signInDlg() {
    css();
    var d = document.getElementById('abDlg');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'abDlg'; d.className = 'ab-dlg';
      d.innerHTML = '<h3>Admin sign in</h3><p style="margin:0">You only need to do this once on this device.</p>' +
        '<label>Password<input id="abPw" type="password" autocomplete="current-password"></label><div class="e" id="abErr"></div>' +
        '<div class="r"><button class="no" type="button" data-abx="1">Cancel</button><button class="go" type="button" id="abGo">Sign in</button></div>';
      document.body.appendChild(d);
      d.querySelector('[data-abx]').onclick = function () { d.close(); };
      var go = function () {
        var p = document.getElementById('abPw').value, err = document.getElementById('abErr');
        if (!p) { err.textContent = 'Type the password first.'; return; }
        err.textContent = '';
        Api.call('admin', {}, p).then(function (A) { savePw(p); signedIn = true; setCounts(A); d.close(); draw(); })
          .catch(function (e) { err.textContent = e && e.message ? e.message : 'That didn\'t work. Try again.'; });
      };
      document.getElementById('abGo').onclick = go;
      document.getElementById('abPw').onkeydown = function (e) { if (e.key === 'Enter') go(); };
    }
    document.getElementById('abPw').value = ''; document.getElementById('abErr').textContent = '';
    d.showModal(); document.getElementById('abPw').focus();
  }
  function setCounts(A) {
    if (!A) return;
    var t = A.totals || {};
    counts = {
      alerts: (A.log || []).filter(function (n) { return !n.seen; }).length,
      offers: t.offersOpen != null ? t.offersOpen : (A.items || []).filter(function (i) { return i.status === 'Offers open'; }).length,
      pending: t.pendingCount != null ? t.pendingCount : (A.items || []).filter(function (i) { return i.status === 'Pending'; }).length,
      requests: (A.requests || []).filter(function (r) { return r.status === 'New'; }).length,
      drafts: A.items ? A.items.filter(function (i) { return i.draft && !i.copyOf; }).length : t.drafts // Dec 20: extra copies (like 100 coins) count once
    };
  }
  function refreshCounts() {
    var p = pw(); if (!p) return;
    Api.quiet('admin', {}, p).then(function (A) { signedIn = true; setCounts(A); draw(); })
      .catch(function (e) {
        // A network hiccup (TypeError) keeps you signed in; a refused password signs you out.
        if (e && e.name !== 'TypeError') { del(K); signedIn = false; counts = null; draw(); }
      });
  }
  var openId = '';
  function watchSales() {
    // Know which item page is open.
    if (window.Rooms && Rooms.openItem && !Rooms.openItem._ab) {
      var oi = Rooms.openItem; Rooms.openItem = function (id) { openId = id; var r = oi.apply(this, arguments); later(); return r; }; Rooms.openItem._ab = 1;
    }
    var sh = document.getElementById('sheet');
    if (sh) {
      sh.addEventListener('close', function () { openId = ''; later(); });
      new MutationObserver(function () { if (sh.open) sheetStrip(); }).observe(document.getElementById('sheetBody'), { childList: true });
    }
    document.addEventListener('click', function () { later(); }, true);
    setInterval(sync, 1500);
  }
  var lt = 0; function later() { clearTimeout(lt); lt = setTimeout(sync, 250); }
  function sync() {
    var sh = document.getElementById('sheet');
    var c = { room: window.room || '', item: sh && sh.open ? openId : '' };
    if (c.room !== ctx.room || c.item !== ctx.item) { ctx = c; put(RET, JSON.stringify(ctx)); if (signedIn) draw(); }
  }
  function sheetStrip() {
    if (isAdminPage || !signedIn) return;
    var sh = document.getElementById('sheet'), b = document.getElementById('sheetBody');
    if (!sh || !sh.open || !openId || !b || b.querySelector('.ab-sheet')) return;
    var it = window.V && V.items ? V.items.filter(function (x) { return x.id === openId; })[0] : null;
    var s = document.createElement('div'); s.className = 'ab-sheet';
    s.innerHTML = '<b>🔑 Admin #' + esc(openId) + '</b>' +
      '<a href="' + adminHref('edit=' + encodeURIComponent(openId)) + '" title="Change this item\'s name, price, photos and more">✏️ Edit this item</a>' +
      (it && it.floor && it.kind !== 'box' ? '<a href="' + adminHref('arrange=' + encodeURIComponent(openId) + '&editroom=1') + '" title="Place, move or turn it on the room floor">🧱 Arrange it on the floor</a>' : '') +
      '<a href="' + adminHref('tab=items&ifilt=all&q=' + encodeURIComponent(openId)) + '" title="See its offers, buyers and status">💬 Its offers and status</a>';
    b.insertBefore(s, b.firstChild);
  }

  /* ---------- admin page hooks ---------- */
  function adminSignedIn(A) { signedIn = true; setCounts(A); draw(); }
  function adminTabChanged(t) { adminTab = t; if (t) put(TAB, t); if (signedIn) draw(); }

  function init() {
    if (isAdminPage) return; // admin.html calls adminSignedIn() after its own sign-in
    keyBtn(); watchSales();
    if (pw()) { signedIn = true; draw(); refreshCounts(); }
    setInterval(function () { if (signedIn && !document.hidden) refreshCounts(); }, 120000);
  }
  return { init: init, signedIn: function () { return signedIn; }, pw: pw, savePw: savePw, clear: function () { del(K); }, adminSignedIn: adminSignedIn, adminTabChanged: adminTabChanged, counts: function (A) { setCounts(A); draw(); } };
})();
