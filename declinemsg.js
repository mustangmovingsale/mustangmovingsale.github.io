/* Let the buyer know (Dec 20, 2026). Declining an offer (one, or "Accept none") opens this pop-up for each buyer:
   a friendly message, already filled in and editable, with an optional counteroffer amount, sent from the
   admin's own phone or email (Text, Email, Copy). Nothing is sent automatically; buyers are contacted by hand.
   Also opened from the 💬 Message button on any offer in the Offers tab. Uses admin.html globals (esc, itemOf, fmtPhone). */
var DeclineMsg = (function () {
  var queue = [], cur = null, box = null;
  var SITE_ADDR = 'mustangmovingsale.github.io';

  function first(c) { var n = String((c && c.name) || '').trim().split(/\s+/)[0]; return n || 'there'; }
  function what(o) {
    var names = (o.items || []).map(function (id) { var it = itemOf(id); return it ? it.name : '#' + id; });
    var t = names.length > 2 ? names.slice(0, 2).join(', ') + ' and ' + (names.length - 2) + ' more' : names.join(' and ');
    return (o.count > 1 ? o.count + ' of the ' : 'the ') + t;
  }
  function text(o, counter) {
    var hi = 'Hi ' + first(o.contact) + ', this is Richard & Debbie from the moving sale. Thank you for your offer of $' + o.amount + ' on ' + what(o) + '. ';
    if (counter) return hi + 'We can\'t take that one, but we would take $' + counter + '. If that works for you, just reply and we\'ll set up a pickup time.';
    return hi + 'We\'ve decided to pass on it, but we really appreciate you looking. You\'re welcome to make a new offer anytime at ' + SITE_ADDR + '.';
  }
  function draw() {
    var o = cur, c = o.contact || {}, left = queue.length, fix = c.email && window.EmailFix ? EmailFix.suggest(c.email) : null;
    box.innerHTML = '<div class="card dm"><h2 style="margin:0 0 4px">💬 Let ' + esc(c.name || 'the buyer') + ' know</h2>' +
      '<div class="small" style="margin-bottom:8px">' + [c.phone ? '📞 ' + esc(fmtPhone(c.phone)) : '', c.email ? '✉️ ' + esc(c.email) : '', c.bestTime ? '🕑 Best time: ' + esc(c.bestTime) : ''].filter(Boolean).join(' · ') + '</div>' +
      (fix ? '<div style="margin-bottom:8px;padding:6px 10px;border-radius:10px;background:#FFF4DA;border:2px solid #E3A946;color:#1B3A6B;font-weight:700">⚠️ ' + esc(c.email) + ' looks mistyped. Did they mean <b>' + esc(fix) + '</b>?</div>' : '') +
      '<label style="flex-direction:row;align-items:center;gap:8px;margin-bottom:8px">Counteroffer (optional) $<input id="dmCounter" type="number" min="0" style="width:120px" placeholder="none"></label>' +
      '<label>Message (change anything you like)<textarea id="dmText" rows="6" style="width:100%;font:inherit;font-size:16px">' + esc(text(o, '')) + '</textarea></label>' +
      '<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:10px">' +
      (c.phone ? '<button class="btn navy" data-dm="sms">📱 Text it</button>' : '') +
      (c.email ? '<button class="btn navy" data-dm="mail">✉️ Email it' + (fix ? ' (as typed)' : '') + '</button>' : '') +
      (fix ? '<button class="btn navy" data-dm="mailfix">✉️ Email ' + esc(fix) + '</button>' : '') +
      '<button class="btn gold" data-dm="copy">📋 Copy message</button>' +
      '<button class="btn line" data-dm="next" style="margin-left:auto">' + (left ? 'Next buyer (' + left + ' more) ›' : 'Done') + '</button></div>' +
      '<div class="small" id="dmNote" style="margin-top:6px;min-height:1.2em"></div></div>';
    var ta = box.querySelector('#dmText'), ctr = box.querySelector('#dmCounter'), typed = false;
    ta.oninput = function () { typed = true; };
    ctr.oninput = function () { if (!typed || confirm('Replace your edited message with the counteroffer wording?')) { ta.value = text(o, ctr.value.trim()); typed = false; } };
    setTimeout(function () { ta.focus(); }, 30);
  }
  function note(t) { var n = box.querySelector('#dmNote'); if (n) n.textContent = t; }
  function copy(t) {
    if (navigator.clipboard) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return false; });
    return Promise.resolve(false);
  }
  function next() { cur = queue.shift() || null; if (cur) draw(); else close(); }
  function close() { if (box) box.remove(); box = null; cur = null; queue = []; }
  function open(list) {
    list = (list || []).filter(function (o) { return o && o.contact; }); if (!list.length) return;
    if (!box) {
      box = document.createElement('div'); box.className = 'glv'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
      document.body.appendChild(box);
      box.addEventListener('click', function (e) {
        if (e.target === box) { if (confirm('Close without finishing? You can message buyers later from the Offers tab (💬 Message).')) close(); return; }
        var b = e.target.closest('[data-dm]'); if (!b) return;
        var msg = box.querySelector('#dmText').value, c = cur.contact || {}, k = b.dataset.dm;
        if (k === 'sms') {
          var to = (String(c.phone).replace(/\D/g, '').length === 10 ? '+1' : '') + c.phone;
          copy(msg);
          // On a phone the texting app opens fine; on a computer (Dec 20) it opens Google Messages for web, and the
          // 📥 Sale-site bookmark fills in the number and message there (it reads them from the tab name/address).
          if (/Android|iPhone|iPad/i.test(navigator.userAgent)) { location.href = 'sms:' + to + '?body=' + encodeURIComponent(msg); note('Opening your texting app… (the message is also copied, in case it doesn\'t fill in).'); }
          else {
            var d = JSON.stringify({ to: to, msg: msg, name: c.name || '' });
            window.open('https://messages.google.com/web/conversations/new#mmstext=' + encodeURIComponent(d), 'mmstext:' + d);
            note('Google Messages opened in a new tab. Click your 📥 Sale-site import bookmark there to fill in the number and message, then press Send. (The message is also copied.)');
            var bm = box.querySelector('#dmNote'), a = document.createElement('a');
            a.href = 'javascript:' + encodeURIComponent('(' + fbBookmark.toString() + ')()'); a.className = 'fbbm'; a.textContent = '📥 Sale-site import';
            a.title = 'Drag me to your bookmarks bar'; a.onclick = function (e) { e.preventDefault(); };
            a.style.cssText = 'display:inline-block;margin-left:6px;padding:3px 10px;border-radius:999px;background:#E3A946;color:#1B3A6B;font-weight:800;text-decoration:none;cursor:grab';
            bm.appendChild(document.createElement('br')); bm.appendChild(document.createTextNode('First time since this update? Drag this onto your bookmarks bar to replace the old one:')); bm.appendChild(a);
          }
        }
        // Dec 20: opens Gmail's compose page in a new tab (mailto: stalled with no mail app set up on Windows).
        else if (k === 'mail' || k === 'mailfix') { copy(msg); window.open('https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(k === 'mailfix' ? EmailFix.suggest(c.email) : c.email) + '&su=' + encodeURIComponent('Your offer at our moving sale') + '&body=' + encodeURIComponent(msg), '_blank', 'noopener'); note('Gmail opened in a new tab with the message filled in; just press Send there. (The message is also copied.)'); }
        else if (k === 'copy') copy(msg).then(function (ok) { note(ok ? '✓ Copied. Paste it into a text, email or Facebook message.' : 'Could not copy. Select the message and press Ctrl+C.'); });
        else if (k === 'next') next();
      });
    }
    queue = queue.concat(list); if (!cur) next();
  }
  return { open: open };
})();
