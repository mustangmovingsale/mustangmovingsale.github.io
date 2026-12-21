/* One-click Facebook check (Dec 20, 2026). The admin page's Facebook tab turns fbBookmark() into a bookmark
   ("📥 Sale-site import") that Richard drags to Chrome's bookmarks bar once. Use: on the admin Facebook tab tap
   Check Facebook (quick or full); that opens the seller page with the list of ads the site already has. Once her
   listings show, he clicks the bookmark. It runs in his own Chrome with his own Facebook sign-in, read only, no AI:
     1. waits for the seller pop-up (no fixed waits: it moves on as soon as things appear),
     2. scrolls her listings. Quick check: stops at the first ad the site already has with the same status, price
        and title (any update moves an ad to the top). Full check: reads to the end so sold ads are caught.
     3. opens only new or changed ads (each opens as a pop-up over her page, so the script keeps running), reads the
        full description and big photo, then closes it,
     4. hands everything to the admin page (admin.html?tab=fb#fbimport=...), which saves it in the background.
   Dec 20: the same bookmark also reads Debbie's Vinted closet (vinted.com/member/…). There it asks Vinted's own
   closet list (one quick read, every time the whole closet), opens only new or changed items for the description,
   leaves out sold ones (so they come off the site) and hands everything to the admin page the same way.
   It must stay one self-contained function: the bookmark is this function's own source text. */
function fbBookmark() {
  var ADMIN = 'https://mustangmovingsale.github.io/admin.html?tab=fb';
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  async function until(fn, ms) { var end = Date.now() + ms; while (Date.now() < end) { var v = fn(); if (v) return v; await sleep(200); } return fn(); }
  var old = document.getElementById('mmsBox'); if (old) old.remove();
  var box = document.createElement('div'); box.id = 'mmsBox';
  box.style.cssText = 'position:fixed;top:70px;right:18px;z-index:2147483647;width:320px;background:#1B3A6B;color:#fff;border:3px solid #E3A946;border-radius:14px;padding:14px 16px;font:600 15px/1.45 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)';
  // Dec 20: Google's pages (Messages) refuse innerHTML ("Trusted Types"), so the box is built from plain elements
  // and messages fall back to plain text there.
  var TT = null; try { if (window.trustedTypes) TT = trustedTypes.createPolicy('mmsale' + Date.now(), { createHTML: function (x) { return x; } }); } catch (e) {}
  function setH(el, h) {
    try { el.innerHTML = TT ? TT.createHTML(h) : h; return; } catch (e) {}
    el.style.whiteSpace = 'pre-line';
    el.textContent = String(h).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  }
  var hd = document.createElement('div'); hd.style.cssText = 'font:800 17px system-ui,sans-serif;color:#FFD98A;margin-bottom:6px'; hd.textContent = '📥 Sale-site import';
  var mg = document.createElement('div'); mg.id = 'mmsMsg'; mg.textContent = 'Starting…'; box.appendChild(hd); box.appendChild(mg);
  document.body.appendChild(box);
  function say(h) { var m = document.getElementById('mmsMsg'); if (m) setH(m, h); }
  function stop(h) { say(h); var x = document.createElement('button'); x.textContent = 'Close'; x.style.cssText = 'display:block;margin-top:10px;font:700 14px system-ui;padding:6px 14px;border-radius:999px;border:0;background:#E3A946;color:#1B3A6B;cursor:pointer'; x.onclick = function () { box.remove(); }; box.appendChild(x); }

  async function vinted() {
    var P = null, h = location.hash.match(/mmsale=([^&]+)/);
    try { if (h) P = JSON.parse(decodeURIComponent(h[1])); } catch (e) {}
    try { if (!P) P = JSON.parse(sessionStorage.getItem('mmsale') || 'null'); } catch (e) {}
    if (P) try { sessionStorage.setItem('mmsale', JSON.stringify(P)); } catch (e) {}
    var known = {}; // without the list from the admin page every item is read again (slower, still right)
    String(P && P.k || '').split(',').forEach(function (x) { var f = x.split('.'); if (f[0]) known[f[0]] = { p: f[1], s: f[2] || '', h: f[3] || '' }; });
    var mm = location.pathname.match(/\/member\/(\d+)/);
    if (!mm) return stop('Open Debbie\'s Vinted closet first. On the sale site\'s admin page tap <b>Check Vinted only</b>.');
    function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 60); }
    function code(s) { s = norm(s); var x = 5381; for (var i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return (x >>> 0).toString(36); }
    function pn(v) { var m = String(v == null ? '' : v).replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? Number(m[0]) : ''; }
    var H = { credentials: 'include', headers: { accept: 'application/json' } }, all = [], pg = 1, pages = 1;
    say('Reading her Vinted closet…');
    do {
      var res = await fetch('/api/v2/wardrobe/' + mm[1] + '/items?page=' + pg + '&per_page=96&order=relevance', H);
      if (!res.ok) return stop('Vinted didn\'t answer (' + res.status + '). Nothing was changed. Reload the page and click the bookmark again.');
      var j = await res.json(); all = all.concat(j.items || []); pages = (j.pagination && j.pagination.total_pages) || 1; pg++;
    } while (pg <= pages && pg < 20);
    var seen = all.filter(function (it) { return !it.is_draft && !it.is_hidden && !it.is_closed && it.item_closing_action !== 'sold'; }).map(function (it) {
      var ph = (it.photos || []).filter(function (x) { return x.is_main; })[0] || (it.photos || [])[0] || {};
      var amt = it.price && it.price.amount != null ? Number(it.price.amount) : '';
      return { id: String(it.id), url: it.url || ('https://www.vinted.com/items/' + it.id), title: it.title || '', price: amt === '' ? '' : (amt === 0 ? 'Free' : '$' + (amt % 1 ? amt.toFixed(2) : amt)), photo: ph.url || '', fbs: it.is_reserved ? 'Reserved' : '' };
    });
    if (!seen.length && !all.length) return stop('No items were read from her closet, so nothing was changed.');
    var read = seen.filter(function (c) { var k = known[c.id]; return !(k && String(k.p) === String(pn(c.price)) && k.s.toLowerCase() === c.fbs.toLowerCase() && k.h === code(c.title)); });
    var details = {};
    for (var i = 0; i < read.length; i++) {
      var c = read[i]; say('Reading item ' + (i + 1) + ' of ' + read.length + ' (new or changed)…<br><small>' + c.title.replace(/</g, '&lt;').slice(0, 70) + '</small>');
      try {
        var t = await (await fetch(c.url, { credentials: 'include' })).text(), doc = new DOMParser().parseFromString(t, 'text/html'), desc = '';
        [].slice.call(doc.querySelectorAll('script[type="application/ld+json"]')).forEach(function (s) { try { var o = JSON.parse(s.textContent); if (!desc && o && o.description) desc = o.description; } catch (e) {} });
        details[c.id] = { title: c.title, desc: String(desc).trim(), photo: c.photo };
      } catch (e) { details[c.id] = { title: c.title, photo: c.photo }; }
    }
    say('Done: ' + seen.length + ' items for sale in her closet, ' + read.length + ' new or changed.<br>Taking you to the admin page to save…');
    var data = { seen: seen, details: details, complete: true, mode: 'full', seller: 'vinted' };
    setTimeout(function () { location.href = ADMIN + '#fbimport=' + encodeURIComponent(JSON.stringify(data)); }, 700);
  }

  // Dec 20: on Google Messages for web, the same bookmark fills in a text from the admin page's "Text it"
  // (buyer's number + message come along in the tab's name/address). It never presses Send: Richard does.
  async function textFill() {
    var P = null, h = location.hash.match(/mmstext=([^&]+)/);
    try { if (h) P = JSON.parse(decodeURIComponent(h[1])); } catch (e) {}
    try { if (!P && /^mmstext:/.test(window.name)) P = JSON.parse(window.name.slice(8)); } catch (e) {}
    try { if (!P) P = JSON.parse(sessionStorage.getItem('mmstext') || 'null'); } catch (e) {}
    if (!P || !P.to) return stop('Start from the sale site: admin page → 💬 Let the buyer know → <b>Text it</b>. That opens this page with the buyer\'s number and message.');
    try { sessionStorage.setItem('mmstext', JSON.stringify(P)); } catch (e) {}
    var who = String(P.name || 'the buyer').replace(/</g, '&lt;'), digits = String(P.to).replace(/\D/g, '').slice(-10);
    function fail(why) { stop(why + '<br><br>The message is already copied. Start a chat with <b>' + String(P.to).replace(/</g, '&lt;') + '</b> and press Ctrl+V to paste it.'); }
    function type(el, t) { el.focus(); if (!document.execCommand('insertText', false, t)) { el.value = t; el.dispatchEvent(new Event('input', { bubbles: true })); } }
    function vis(el) { return el && el.getBoundingClientRect().width > 0; }
    say('Filling in a text to ' + who + '…');
    if (location.pathname.indexOf('/conversations/new') < 0) { var st = document.querySelector('a[href*="conversations/new"]'); if (st) st.click(); }
    var inp = await until(function () { return [].slice.call(document.querySelectorAll('input')).filter(function (i) { return vis(i) && /name|phone|number/i.test((i.placeholder || '') + ' ' + (i.getAttribute('aria-label') || '')); })[0]; }, 15000);
    if (!inp) return fail(/pair|qr/i.test(document.body.innerText) ? 'Messages isn\'t paired with your Phone yet. On your Phone open Messages → your picture → <b>Device pairing</b> and scan the code on this page, then click <b>Text it</b> again.' : 'I couldn\'t find where to type the number.');
    type(inp, P.to);
    // Dec 20: click Google's real "Send to +1…" button (its outer mw-contact-selector-button wrapper ignores clicks).
    var pick = await until(function () { var m = function (b) { var t = b.innerText || ''; return vis(b) && (/send to/i.test(t) || (digits && t.replace(/\D/g, '').slice(-10) === digits)); };
      return [].slice.call(document.querySelectorAll('mw-contact-selector-button button, button')).filter(m)[0] || [].slice.call(document.querySelectorAll('[role=option]')).filter(m)[0]; }, 8000);
    if (pick) pick.click(); else inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
    // Dec 20: wait until the chat itself has opened (address leaves /new) and its message box is ready, then type
    // and check the words really landed (Google swaps the box while the chat loads), trying again if not.
    await until(function () { return location.pathname.indexOf('/conversations/new') < 0; }, 12000);
    function box2() { return [].slice.call(document.querySelectorAll('textarea, [contenteditable=true]')).filter(function (e) { return vis(e) && /message/i.test((e.getAttribute('aria-label') || '') + ' ' + (e.placeholder || '') + ' ' + (e.getAttribute('data-placeholder') || '')); })[0] || [].slice.call(document.querySelectorAll('mws-message-compose [contenteditable=true], mws-message-compose textarea')).filter(vis)[0]; }
    var want = String(P.msg || ''), ok = false;
    for (var tr = 0; tr < 6 && !ok; tr++) {
      var ta = await until(box2, 8000);
      if (!ta) break;
      await sleep(700);
      ta = box2() || ta;
      var have = (ta.value != null && ta.tagName === 'TEXTAREA' ? ta.value : ta.innerText) || '';
      if (have.trim().indexOf(want.slice(0, 20).trim()) < 0) type(ta, want);
      await sleep(500);
      ta = box2() || ta;
      have = (ta.tagName === 'TEXTAREA' ? ta.value : ta.innerText) || '';
      ok = have.trim().indexOf(want.slice(0, 20).trim()) >= 0;
    }
    if (!ok) return fail('The chat with ' + who + ' opened, but the message wouldn\'t go in.');
    try { window.name = ''; sessionStorage.removeItem('mmstext'); } catch (e) {}
    stop('✓ Text to <b>' + who + '</b> is filled in.<br>Check it, then press <b>Send</b> (➤). Nothing was sent yet.');
  }

  (async function () {
    if (location.hostname === 'messages.google.com') return textFill();
    if (/(^|\.)vinted\.com$/.test(location.hostname)) return vinted();
    if (!/(^|\.)facebook\.com$/.test(location.hostname)) return stop('Open her Marketplace seller page or Vinted closet first. On the sale site\'s admin page, More Items tab, tap <b>Check</b>.');
    // The list of ads the site already has comes with the page (address or tab name), from Check Facebook.
    var P = null, h = location.hash.match(/mmsale=([^&]+)/);
    try { if (h) P = JSON.parse(decodeURIComponent(h[1])); } catch (e) {}
    try { if (!P && /^mmsale:/.test(window.name)) P = JSON.parse(window.name.slice(7)); } catch (e) {}
    try { if (!P) P = JSON.parse(sessionStorage.getItem('mmsale') || 'null'); } catch (e) {}
    if (!P) return stop('Start from the sale site: admin page → <b>Facebook</b> tab → <b>Check Facebook</b>. That opens this page with the list of ads the site already has.');
    try { sessionStorage.setItem('mmsale', JSON.stringify(P)); } catch (e) {}
    // P.k = "listing.price.status.titleCode,…" (kept short so the page address stays small)
    var full = P.m === 'full', known = {};
    String(P.r ? '' : P.k || '').split(',').forEach(function (x) { var f = x.split('.'); if (f[0]) known[f[0]] = { p: f[1], s: f[2] || '', h: f[3] || '' }; });

    say('Waiting for her listings…');
    var dlg = await until(function () { return [].slice.call(document.querySelectorAll('[role=dialog]')).filter(function (d) { return /active listings/i.test(d.innerText); })[0]; }, 20000);
    if (!dlg) return stop('Her listings didn\'t show (no seller pop-up). Nothing was changed. Reload the page and click the bookmark again.');
    var sc = [].slice.call(dlg.querySelectorAll('*')).filter(function (e) { return e.scrollHeight > e.clientHeight + 50 && getComputedStyle(e).overflowY !== 'visible'; })[0] || dlg;
    await until(function () { return dlg.querySelector('a[href*="/marketplace/item/"]'); }, 10000);

    var PR = /^(\$|US\$|Free)/i, ST = /^(Pending|Sold|Reserved|Unavailable|Out of stock)$/i;
    function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 60); }
    function code(s) { s = norm(s); var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
    function pn(v) { var m = String(v == null ? '' : v).replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? Number(m[0]) : (/free/i.test(String(v)) ? 0 : null); }
    function cards() {
      var out = [], got = {};
      [].slice.call(dlg.querySelectorAll('a[href*="/marketplace/item/"]')).forEach(function (a) {
        var m = a.href.match(/marketplace\/item\/(\d+)/); if (!m || got[m[1]]) return; got[m[1]] = 1;
        var L = a.innerText.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
        var st = L.filter(function (s) { return ST.test(s); })[0] || ''; L = L.filter(function (s) { return !ST.test(s); });
        var pi = -1; for (var i = 0; i < L.length; i++) if (PR.test(L[i])) { pi = i; break; }
        var ti = pi; while (ti >= 0 && ti < L.length && PR.test(L[ti])) ti++;
        var img = a.querySelector('img');
        out.push({ id: m[1], price: pi >= 0 ? L[pi] : '', title: (ti >= 0 ? L[ti] : L[0]) || (img && img.alt) || '', photo: img ? img.src : '', fbs: st });
      });
      return out;
    }
    function same(c) { var k = known[c.id]; return !!k && String(k.p) === String(pn(c.price) == null ? '' : pn(c.price)) && k.s.toLowerCase() === c.fbs.toLowerCase().replace(/[.,]/g, '') && k.h === code(c.title); }
    function quickStop(list) { for (var i = 0; i < list.length; i++) if (same(list[i])) return i; return -1; }

    // Scroll: wait for more ads to appear instead of a fixed wait; the end is when two scrolls bring nothing.
    var list = cards(), ended = false, stuck = 0, stopAt = -1;
    for (var r = 0; r < 80; r++) {
      stopAt = full ? -1 : quickStop(list);
      say((full ? 'Full check' : 'Quick check') + ': ' + list.length + ' ads read so far…');
      if (stopAt >= 0) break;
      var n = list.length; sc.scrollTop = sc.scrollHeight;
      await until(function () { return cards().length > n; }, 2500);
      list = cards();
      if (list.length > n) stuck = 0; else if (++stuck >= 2) { ended = true; break; }
    }
    if (!list.length) return stop('No ads were read from her page, so nothing was changed.');
    var seen = stopAt >= 0 ? list.slice(0, stopAt + 1) : list;
    var read = seen.filter(function (c) { return !same(c); });

    // Open each new or changed ad (a pop-up over her page), read it, close it.
    var details = {}, failed = 0;
    for (var j = 0; j < read.length; j++) {
      var c = read[j]; say('Reading ad ' + (j + 1) + ' of ' + read.length + ' (new or changed)…<br><small>' + c.title.replace(/</g, '&lt;').slice(0, 70) + '</small>');
      var a = dlg.querySelector('a[href*="/marketplace/item/' + c.id + '"]');
      if (!a) { failed++; continue; }
      a.click();
      var ad = await until(function () { return location.pathname.indexOf('/item/' + c.id) >= 0 && [].slice.call(document.querySelectorAll('[role=dialog]')).filter(function (d) { return /\nDetails\n/.test(d.innerText); })[0]; }, 10000);
      if (ad) {
        var more = [].slice.call(ad.querySelectorAll('[role=button]')).filter(function (b) { return /^See more$/i.test(b.innerText.trim()); });
        if (more.length) { more.forEach(function (b) { b.click(); }); await sleep(300); }
        var t = ad.innerText, at = t.indexOf('\nDetails\n'), seg = at >= 0 ? t.slice(at + 9) : '', e = seg.indexOf('Location is approximate');
        seg = e >= 0 ? seg.slice(0, e) : seg;
        var L = seg.split('\n'); L.pop();
        while (L.length > 2 && L[0].length < 25 && L[1].length < 40 && !/[.!]/.test(L[0])) L.splice(0, 2);
        var desc = L.join('\n').replace(/\n?See less$/i, '').trim();
        // The ad's cover = the first big picture shown (same as Facebook's first photo), not the biggest file (Dec 20).
        var imgs = [].slice.call(ad.querySelectorAll('img')).filter(function (i) { return /scontent|fbcdn/.test(i.src); });
        var big = imgs.filter(function (i) { return i.getBoundingClientRect().width > 200; })[0] || imgs[0];
        var top = t.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
        var tl = top.filter(function (x) { return norm(x).indexOf(norm(c.title).slice(0, 20)) === 0; })[0]; // skip banners like "Renew your listing?"
        details[c.id] = { title: tl || c.title, desc: desc, photo: big ? big.src : '' };
      } else failed++;
      history.back();
      await until(function () { return /\/marketplace\/profile\//.test(location.pathname) && ![].slice.call(document.querySelectorAll('[role=dialog]')).some(function (d) { return /\nDetails\n/.test(d.innerText); }); }, 6000);
    }

    // Dec 21: her seller page lists only ACTIVE ads, so a Pending ad drops off it just like a sold one. Each ad that's
    // missing is looked up on its own page, which says live, pending or sold. (P.c = ads to look up again on any check,
    // P.x = already known sold or removed.) First an ad that IS listed is looked up: if that one can't be read,
    // Facebook changed its pages, and every missing ad is left as it is instead of being guessed at.
    async function look(id) {
      try {
        var rs = await fetch('/marketplace/item/' + id + '/', { credentials: 'include', headers: { Accept: 'text/html' } }), t = await rs.text();
        if (!rs.ok) return 'Unknown';
        // The page also holds the status of ~20 other ads, in any order: use only the one right next to this ad's number.
        var key = '"id":"' + id + '"', re = /"is_live":(\w+),"is_pending":(\w+),"is_sold":(\w+)/g, m;
        while ((m = re.exec(t))) if (t.slice(m.index, m.index + 1500).indexOf(key) >= 0) return m[3] === 'true' ? 'Sold' : m[2] === 'true' ? 'Pending' : m[1] === 'true' ? 'Live' : 'Removed';
        return t.indexOf(key) < 0 && t.indexOf('"marketplace_product_details_page":{') < 0 ? 'Removed' : 'Unknown';
      } catch (e) { return 'Unknown'; }
    }
    var on = {}, skip = {}, missing = {}, todo = String(P.c || '').split(',').filter(Boolean);
    list.forEach(function (c) { on[c.id] = 1; }); String(P.x || '').split(',').forEach(function (x) { skip[x] = 1; });
    if (full && ended) todo = todo.concat(Object.keys(known));
    todo = todo.filter(function (x, i) { return !on[x] && !skip[x] && todo.indexOf(x) === i; });
    if (todo.length) {
      say('Looking up ' + todo.length + ' ad' + (todo.length === 1 ? '' : 's') + ' not on the active list (pending, sold or removed?)…');
      var sure = await look(list[0].id) === 'Live';
      for (var q = 0; q < todo.length; q++) missing[todo[q]] = sure ? await look(todo[q]) : 'Unknown';
    }

    var data = { seen: seen, details: details, complete: full && ended, mode: full ? 'full' : 'quick', seller: P.s || '', refresh: !!P.r, missing: missing };
    say('Done: ' + seen.length + ' ads checked, ' + Object.keys(details).length + ' read' + (failed ? ', ' + failed + ' couldn\'t be opened' : '') + '.<br>Taking you to the admin page to save…');
    try { window.name = ''; } catch (e) {}
    setTimeout(function () { location.href = ADMIN + '#fbimport=' + encodeURIComponent(JSON.stringify(data)); }, 700);
  })().catch(function (er) { stop('Something went wrong: ' + String(er && er.message || er).replace(/</g, '&lt;') + '<br>Nothing was changed.'); });
}
