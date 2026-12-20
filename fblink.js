/* Sale site buttons (Dec 19, 2026): "🏠 House List View" (house.html) next to "📘 … on Facebook Marketplace"
   (fb.html, only when there are Facebook ads). Computer: in the pickup line under the header.
   Phone: a bar above the listings. */
(function () {
  var st = document.createElement('style');
  st.textContent = '.fbls{display:inline-flex;flex-wrap:wrap;gap:8px;margin-left:12px;vertical-align:middle}' +
    '.fbl{display:inline-flex;align-items:center;gap:6px;color:#fff!important;text-decoration:none;font-weight:800;font-size:14px;border-radius:999px;padding:4px 12px}' +
    '.fbl.fb{background:#1877F2}.fbl.fb:hover{background:#0F63D1}.fbl.hs{background:#1F3A5F}.fbl.hs:hover{background:#2B4C78}' +
    '.pv-fbls{display:flex;gap:6px;margin:6px 0}.pv-fbl{flex:1;display:flex;align-items:center;gap:6px;text-decoration:none;font-weight:800;font-size:14px;border-radius:10px;padding:8px 10px;min-height:40px;line-height:1.2}' +
    '.pv-fbl.fb{background:#E7F0FE;color:#1B3A6B}.pv-fbl.hs{background:#FFF1D6;color:#1B3A6B}.pv-fbl span{margin-left:auto;font-size:18px}' +
    '@media (max-width:640px){.fbls{margin:6px 0 0;display:flex}}';
  document.head.appendChild(st);
  function links(n, phone) {
    var h = phone ? '<a class="pv-fbl hs" href="house.html">🏠 House List View<span>›</span></a>' : '<a class="fbl hs" href="house.html" title="Everything in our house as one simple list">🏠 House List View</a>';
    if (n) h += phone ? '<a class="pv-fbl fb" href="fb.html">📘 ' + n + ' more on Facebook<span>›</span></a>' : '<a class="fbl fb" href="fb.html" title="More of our things for sale on Facebook Marketplace">📘 ' + n + ' more on Facebook Marketplace ›</a>';
    return h;
  }
  var tries = 0, t = setInterval(function () {
    if (++tries > 120) { clearInterval(t); return; }
    var v = window.V; if (!v) return;
    var n = (v.fb || []).length, pk = document.getElementById('pickup'), bulk = document.getElementById('pvBulk');
    if (pk && !document.getElementById('fbLink')) { var a = document.createElement('span'); a.id = 'fbLink'; a.className = 'fbls'; a.innerHTML = links(n); pk.appendChild(a); }
    if (bulk && !document.getElementById('pvFbLink')) { var b = document.createElement('div'); b.id = 'pvFbLink'; b.className = 'pv-fbls'; b.innerHTML = links(n, true); bulk.parentNode.insertBefore(b, bulk.nextSibling); }
    if (document.getElementById('fbLink') && (bulk ? document.getElementById('pvFbLink') : tries > 40)) clearInterval(t);
  }, 500);
})();
