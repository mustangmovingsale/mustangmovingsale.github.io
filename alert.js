/* Buyer alert (Dec 20, 2026). On any sale-site tab where the admin is signed in (sales pages, both item lists,
   admin page), anything a buyer sends — Grab It, an offer or raise, a whole-house offer, a message, or a
   "Looking for something" request — makes the tab as loud as a web page can be until someone taps "Got it"
   on any tab or device:
   - the tab title flashes "🔴 N NEW FROM BUYERS" and the tab icon flashes a red count,
   - a pulsing red banner sits across the bottom of the screen with the newest one and the buttons,
   - a desktop pop-up alert (if turned on) for each new one.
   Checks every minute. Tabs in the same browser share one check, and "Got it" clears them all at once;
   other devices clear on their next check. Acknowledging is saved on the Google script (meta.ackAt). */
var BuyerAlert = (function () {
  var BUYER = { grab: 1, offer: 1, raise: 1, message: 1 };
  var POLL = 'ms_alert_poll', TOLD = 'ms_alert_told', EVERY = 60000;
  var data = null, baseTitle = document.title, baseIcons = null, timer = null, flip = false, bar = null, perm = null;

  function pw() { try { return localStorage.getItem('ms_pw') || sessionStorage.getItem('ms_pw') || ''; } catch (e) { return ''; } }
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // What's new since the last "Got it": buyer notes from the activity log, plus requests.
  function summarize(A) {
    var at = Number(A.ackAt) || 0, L = [];
    (A.log || []).forEach(function (n) { if (BUYER[n.type] && Number(n.time) > at) L.push({ id: n.id, time: Number(n.time), kind: n.type, text: n.text }); });
    (A.requests || []).forEach(function (r) {
      if (Number(r.time) > at) L.push({ id: r.id, time: Number(r.time), kind: 'request', text: 'Looking for: ' + (r.text || 'see their pictures') + ' (' + ((r.contact && r.contact.name) || 'someone') + ')' });
    });
    L.sort(function (a, b) { return b.time - a.time; });
    return { t: Date.now(), ackAt: at, list: L.slice(0, 20), n: L.length };
  }
  function check(force) {
    var p = pw(); if (!p) { show(null); return; }
    var last = get(POLL);
    if (!force && last && Date.now() - last.t < EVERY - 5000) { show(last); return; } // another tab just checked
    Api.quiet('admin', {}, p).then(function (A) { var s = summarize(A); put(POLL, s); show(s); }).catch(function () {});
  }

  /* ---------- the loud part ---------- */
  function css() {
    if (document.getElementById('baCss')) return;
    var st = document.createElement('style'); st.id = 'baCss';
    st.textContent = '@keyframes bapulse{0%,100%{background:#B3261E}50%{background:#E8590C}}' +
      '#buyerAlert{position:fixed;left:0;right:0;bottom:0;z-index:10000;color:#fff;animation:bapulse 1s infinite;box-shadow:0 -4px 16px rgba(0,0,0,.35);font:700 17px/1.3 Inter,system-ui,sans-serif}' +
      '#buyerAlert .ba-in{max-width:1360px;margin:0 auto;padding:10px 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}' +
      '#buyerAlert .ba-msg{flex:1 1 300px;min-width:0}#buyerAlert .ba-msg small{display:block;font-weight:600;font-size:15px;opacity:.95;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '#buyerAlert button,#buyerAlert a{font:800 16px/1.2 Inter,system-ui,sans-serif;border-radius:999px;padding:9px 16px;cursor:pointer;text-decoration:none;white-space:nowrap;border:2px solid #fff}' +
      '#buyerAlert .ba-see{background:#fff;color:#1F3A5F}#buyerAlert .ba-ok{background:#1F3A5F;color:#fff}#buyerAlert .ba-pop{background:transparent;color:#fff}' +
      'body.ba-on{padding-bottom:var(--bah,64px)}body.ba-on #baPerm{display:none}body.ba-on #busyBadge{bottom:calc(var(--bah,64px) + 12px)}#buyerAlert .ba-msg,#buyerAlert a,#buyerAlert button{position:static}' +
      '#baPerm{position:fixed;left:12px;bottom:12px;z-index:9990;background:#1F3A5F;color:#fff;border:2px solid #FFE08A;border-radius:999px;padding:9px 16px;font:700 15px/1.2 Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25)}';
    document.head.appendChild(st);
  }
  function icons() {
    if (!baseIcons) baseIcons = [].slice.call(document.querySelectorAll('link[rel~="icon"]')).map(function (l) { return { l: l, h: l.href }; });
    return baseIcons;
  }
  var dot = {};
  function dotIcon(n) {
    if (dot[n]) return dot[n];
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d');
    g.fillStyle = '#D11A1A'; g.beginPath(); g.arc(32, 32, 31, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold ' + (n > 9 ? 34 : 44) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n > 99 ? '99' : String(n), 32, 35);
    return (dot[n] = c.toDataURL('image/png'));
  }
  function blink(n) {
    flip = !flip;
    document.title = flip ? '🔴 ' + n + ' NEW FROM BUYERS' : '🔔 ' + baseTitle;
    icons().forEach(function (x) { x.l.href = flip ? dotIcon(n) : x.h; });
  }
  function seeHref(s) {
    var onlyReq = s.list.length && s.list.every(function (x) { return x.kind === 'request'; });
    return 'admin.html?tab=' + (onlyReq ? 'requests' : 'alerts');
  }
  function show(s) {
    data = s && s.n ? s : null;
    clearInterval(timer); timer = null;
    if (!data) {
      document.title = baseTitle; if (baseIcons) baseIcons.forEach(function (x) { x.l.href = x.h; });
      if (bar) { bar.remove(); bar = null; } document.body.classList.remove('ba-on');
      return;
    }
    css();
    var n = data.n, top = data.list[0];
    if (!bar) { bar = document.createElement('div'); bar.id = 'buyerAlert'; bar.setAttribute('role', 'alert'); document.body.appendChild(bar); }
    var canPop = 'Notification' in window && Notification.permission === 'default';
    bar.innerHTML = '<div class="ba-in"><span style="font-size:26px">🔔</span><div class="ba-msg">' + n + ' new from buyer' + (n === 1 ? '' : 's') + '<small>' + esc(top.text) + '</small></div>' +
      '<a class="ba-see" href="' + seeHref(data) + '" data-baok="go" title="Open the admin page to see what buyers sent (this also marks them as seen)">See ' + (n === 1 ? 'it' : 'them') + '</a>' +
      '<button class="ba-ok" data-baok="1" title="Mark these as seen on every tab and device">✓ Got it</button>' +
      (canPop ? '<button class="ba-pop" data-bapop="1" title="Also show a pop-up on your computer for each new one">Turn on pop-up alerts</button>' : '') + '</div>';
    document.body.classList.add('ba-on'); document.body.style.setProperty('--bah', bar.offsetHeight + 'px');
    blink(n); timer = setInterval(function () { blink(n); }, 800);
    popUps(data);
  }

  // Desktop pop-up alerts, one per new thing (each told once per browser).
  function popUps(s) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    var told = get(TOLD) || [], fresh = s.list.filter(function (x) { return told.indexOf(x.id) < 0; });
    if (!fresh.length) return;
    put(TOLD, told.concat(fresh.map(function (x) { return x.id; })).slice(-300));
    fresh.slice(0, 3).reverse().forEach(function (x) {
      try {
        var nt = new Notification('Shop Our House: ' + ({ request: 'someone is looking for something', message: 'new message', grab: 'Grab It!', offer: 'new offer', raise: 'offer raised' }[x.kind] || 'new from a buyer'),
          { body: x.text, tag: 'ms-' + x.id, icon: 'img/icon-192.png', requireInteraction: true });
        nt.onclick = function () { window.focus(); location.href = seeHref({ list: [x] }); };
      } catch (e) {}
    });
  }
  function askPop() {
    if (!('Notification' in window)) return;
    Notification.requestPermission().then(function () { if (perm) { perm.remove(); perm = null; } if (data) show(data); });
  }
  function permButton() {
    if (!pw() || !('Notification' in window) || Notification.permission !== 'default' || perm) return;
    css(); perm = document.createElement('button'); perm.id = 'baPerm'; perm.type = 'button';
    perm.title = 'Show a pop-up on your computer whenever a buyer sends something';
    perm.textContent = '🔔 Turn on buyer pop-up alerts'; perm.onclick = askPop; document.body.appendChild(perm);
  }

  function gotIt(then) {
    var p = pw(); if (!p) return;
    var s = { t: Date.now(), ackAt: Date.now(), list: [], n: 0 }; put(POLL, s); show(s); // every tab here clears at once
    Api.quiet('ack', {}, p).then(function () { if (then) then(); }, function () { if (then) then(); });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-baok],[data-bapop]'); if (!b) return;
    if (b.dataset.bapop) { e.preventDefault(); askPop(); return; }
    e.preventDefault();
    if (b.dataset.baok === 'go') { var href = b.getAttribute('href'); gotIt(function () { location.href = href; }); }
    else gotIt();
  });
  window.addEventListener('storage', function (e) { if (e.key === POLL) show(get(POLL)); else if (e.key === 'ms_pw') check(true); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });

  function init() {
    setTimeout(function () { check(); permButton(); }, 2500);
    setInterval(function () { check(); permButton(); }, EVERY);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return { check: check, gotIt: gotIt };
})();
