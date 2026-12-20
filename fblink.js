/* Sale site buttons (Dec 19, 2026): "🏠 House List View" (house.html) on top and "📘 … on Facebook Marketplace"
   (fb.html, only when there are Facebook ads) below it, stacked on the right of the pickup line under the
   header, made bold and bright so they're easy to spot. Phone: just the header pair (the duplicate under the bulk strip was removed Dec 19). */
(function () {
  var st = document.createElement('style');
  st.textContent =
    'header.top .wrap{position:relative}' +
    '.fbls{display:flex;flex-direction:column;align-items:stretch;gap:6px}' +
    '@media (min-width:1200px){.fbls{position:absolute;right:20px;bottom:6px;z-index:2;gap:5px}.fbls .fbl{padding:6px 16px;font-size:15px}.fbls .fbl .ic{font-size:18px}}' +
    '@media (max-width:1199px){.fbls{flex-direction:row;flex-wrap:wrap;margin:6px 0 2px}.fbls .fbl{min-width:0;flex:1 1 260px}}' +
    '.fbl{display:flex;align-items:center;justify-content:center;gap:8px;text-decoration:none;font:800 16px/1.2 Inter,system-ui,sans-serif;border-radius:12px;padding:10px 18px;min-width:290px;box-shadow:0 3px 10px rgba(20,30,50,.22);transition:transform .15s,box-shadow .15s}' +
    '.fbl:hover{transform:translateY(-1px);box-shadow:0 6px 16px rgba(20,30,50,.28)}' +
    '.fbl .ic{font-size:20px}.fbl .go{margin-left:auto;font-size:18px}' +
    '.fbl.hs{background:linear-gradient(135deg,#2D8CFF,#1877F2);color:#fff!important;border:2px solid #0F63D1;animation:fblGlow 2.6s ease-in-out infinite}' +
    '.fbl.fb{background:linear-gradient(135deg,#2D8CFF,#1877F2);color:#fff!important;border:2px solid #0F63D1}' +
    '@keyframes fblGlow{0%,100%{box-shadow:0 3px 10px rgba(20,30,50,.22),0 0 0 0 rgba(24,119,242,.5)}50%{box-shadow:0 3px 10px rgba(20,30,50,.22),0 0 0 7px rgba(24,119,242,0)}}' +
    '@media (prefers-reduced-motion:reduce){.fbl.hs{animation:none}}' +
    '.pv-fbls{display:flex;flex-direction:column;gap:6px;margin:8px 0}' +
    '.pv-fbl{display:flex;align-items:center;gap:8px;text-decoration:none;font:800 15px/1.2 Inter,system-ui,sans-serif;border-radius:12px;padding:10px 12px;min-height:46px;box-shadow:0 2px 8px rgba(20,30,50,.18)}' +
    '.pv-fbl.hs{background:linear-gradient(135deg,#2D8CFF,#1877F2);color:#fff;border:2px solid #0F63D1}' +
    '.pv-fbl.fb{background:linear-gradient(135deg,#2D8CFF,#1877F2);color:#fff;border:2px solid #0F63D1}' +
    '.pv-fbl .ic{font-size:19px}.pv-fbl span.go{margin-left:auto;font-size:20px}' +
    '';
  document.head.appendChild(st);
  function q(h) { return window.Api && Api.demo ? h + '?demo=1' : h; }
  function links(v, phone) {
    var hn = ListCounts.house(v), n = ListCounts.fb(v);
    var c = phone ? 'pv-fbl' : 'fbl';
    var h = '<a class="' + c + ' hs" href="' + q('house.html') + '" title="Everything in our house as one simple list"><span class="ic">🏠</span>' + (matchMedia('(max-width:760px)').matches ? 'House Items list' : 'House view Items list') + ' (' + hn + ')<span class="go">›</span></a>';
    if (n) h += '<a class="' + c + ' fb" href="' + q('fb.html') + '" title="More of our things for sale on Facebook Marketplace and Vinted"><span class="ic">🛍️</span>More Items list (' + n + ')<span class="go">›</span></a>';
    return h;
  }
  var tries = 0, t = setInterval(function () {
    if (++tries > 120) { clearInterval(t); return; }
    var v = window.V; if (!v) return;
    var n = (v.fb || []).length, pk = document.getElementById('pickup');
    if (pk && !document.getElementById('fbLink')) { var a = document.createElement('div'); a.id = 'fbLink'; a.className = 'fbls'; a.innerHTML = links(v); pk.closest('.wrap').appendChild(a); }
    // Dec 19: no second copy of the buttons on phones; the header pair is enough
    if (document.getElementById('fbLink')) clearInterval(t);
  }, 500);
})();
