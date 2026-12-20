/* Email typo check (Dec 20, 2026). When a buyer types an email that looks mistyped (gmial.com, yaho.com,
   gmail.con, a missing @…), a gold note under the Email box asks "Did you mean …?" with a one-tap fix.
   It never blocks sending. Works on every contact form (offers, Grab It, bundles, requests) on the computer
   and phone, because they all use the #cEmail box. EmailFix.suggest() is also used on the admin page. */
var EmailFix = (function () {
  var DOMAINS = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'aol.com', 'live.com', 'msn.com',
    'me.com', 'mac.com', 'att.net', 'sbcglobal.net', 'cox.net', 'comcast.net', 'verizon.net', 'charter.net', 'ymail.com',
    'protonmail.com', 'proton.me', 'yahoo.com.mx', 'hotmail.com.mx', 'outlook.com.mx', 'rocketmail.com', 'mail.com', 'gmx.com'];
  var TLDS = ['com', 'net', 'org', 'edu', 'gov', 'us', 'mx', 'ca', 'me', 'io', 'co', 'info', 'biz'];
  function dist(a, b) { // edit distance, counting a swap of two neighbouring letters as one typo
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
      var c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  function best(x, list, max) { var b = null, bd = max + 1; list.forEach(function (w) { var k = dist(x, w); if (k < bd) { bd = k; b = w; } }); return bd > 0 && bd <= max ? b : null; }
  function suggest(email) {
    var e = String(email || '').trim().toLowerCase().replace(/\s+/g, '').replace(/,/g, '.');
    if (!e) return null;
    if (e.indexOf('@') < 0) { // "johngmail.com" → "john@gmail.com"
      for (var k = 0; k < DOMAINS.length; k++) { var dn = DOMAINS[k].split('.')[0]; var at = e.lastIndexOf(dn); if (at > 0) return e.slice(0, at) + '@' + DOMAINS[k]; }
      return null;
    }
    var p = e.split('@'), user = p[0], dom = p.slice(1).join('').replace(/\.{2,}/g, '.').replace(/^\.|\.$/g, '');
    if (!user || !dom) return null;
    if (DOMAINS.indexOf(dom) >= 0) return e === user + '@' + dom ? null : user + '@' + dom;
    var full = best(dom, DOMAINS, dom.length > 9 ? 2 : 1);
    if (!full && dom.indexOf('.') < 0) full = best(dom, DOMAINS.map(function (d) { return d.split('.')[0]; }), 2) ? best(dom, DOMAINS.map(function (d) { return d.split('.')[0]; }), 2) + '.com' : null;
    if (!full) { // Dec 20: two wrong letters in a well-known name with the right ending (tagoo.com → yahoo.com)
      var dd = dom.lastIndexOf('.'), nm = dom.slice(0, dd), tl = dom.slice(dd + 1);
      if (dd > 0 && nm.length >= 5) { var same = DOMAINS.filter(function (d) { return d.slice(d.indexOf('.') + 1) === tl && d.split('.')[0].length >= 5; }); var hit = best(nm, same.map(function (d) { return d.split('.')[0]; }), 2); if (hit) full = hit + '.' + tl; }
    }
    if (full) return user + '@' + full;
    var dot = dom.lastIndexOf('.');
    if (dot > 0) { var tld = dom.slice(dot + 1); if (TLDS.indexOf(tld) < 0) { var t = best(tld, TLDS, 1); if (t) return user + '@' + dom.slice(0, dot + 1) + t; } }
    var out = user + '@' + dom; return out === e ? null : out;
  }
  // Sale page: watch the Email box in any contact form.
  function check(inp) {
    var host = inp.closest('label') || inp.parentNode, n = host.parentNode.querySelector('.efix'), s = suggest(inp.value);
    if (!s) { if (n) n.remove(); return; }
    if (n && n.dataset.s === s) return; // same note already showing: keep its button (a rebuild would eat the tap)
    if (!n) { n = document.createElement('div'); n.className = 'efix'; host.parentNode.insertBefore(n, host.nextSibling); }
    n.dataset.s = s;
    n.style.cssText = 'grid-column:1/-1;margin:4px 0 2px;padding:6px 10px;border-radius:10px;background:#FFF4DA;border:2px solid #E3A946;color:#1B3A6B;font-weight:700;font-size:15px';
    n.textContent = 'Did you mean ' + s + '? ';
    var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Yes, fix it';
    b.style.cssText = 'margin-left:6px;padding:3px 12px;border-radius:999px;border:0;background:#1B3A6B;color:#fff;font-weight:800;cursor:pointer';
    b.onclick = function () { inp.value = s; inp.dispatchEvent(new Event('input', { bubbles: true })); n.remove(); };
    n.appendChild(b);
  }
  var tm = null;
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'cEmail') { clearTimeout(tm); var t = e.target; tm = setTimeout(function () { check(t); }, 700); } });
  document.addEventListener('focusout', function (e) { if (e.target && e.target.id === 'cEmail') check(e.target); });
  return { suggest: suggest };
})();
