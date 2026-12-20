/* Link to the "Also on Facebook Marketplace" page (Dec 19, 2026). Shows only when there are Facebook ads:
   on the computer in the pickup line under the header, on the phone as a bar above the listings. */
(function () {
  var st = document.createElement('style');
  st.textContent = '.fbl{display:inline-flex;align-items:center;gap:6px;margin-left:12px;background:#1877F2;color:#fff!important;text-decoration:none;font-weight:800;font-size:14px;border-radius:999px;padding:4px 12px}' +
    '.fbl:hover{background:#0F63D1}.pv-fbl{display:flex;align-items:center;gap:8px;margin:6px 0;background:#E7F0FE;color:#1B3A6B;text-decoration:none;font-weight:800;font-size:15px;border-radius:10px;padding:9px 12px;min-height:40px}' +
    '.pv-fbl span{margin-left:auto;font-size:20px}@media (max-width:640px){.fbl{margin:6px 0 0;display:flex;width:max-content}}';
  document.head.appendChild(st);
  var tries = 0, t = setInterval(function () {
    if (++tries > 120) { clearInterval(t); return; }
    var v = window.V; if (!v) return;
    var n = (v.fb || []).length, lbl = n + ' more item' + (n === 1 ? '' : 's') + ' on Facebook Marketplace';
    if (!n) { clearInterval(t); return; }
    var pk = document.getElementById('pickup');
    if (pk && !document.getElementById('fbLink')) { var a = document.createElement('a'); a.id = 'fbLink'; a.className = 'fbl'; a.href = 'fb.html'; a.textContent = '📘 ' + lbl + ' ›'; pk.appendChild(a); }
    var bulk = document.getElementById('pvBulk');
    if (bulk && !document.getElementById('pvFbLink')) { var b = document.createElement('a'); b.id = 'pvFbLink'; b.className = 'pv-fbl'; b.href = 'fb.html'; b.innerHTML = '📘 ' + lbl + '<span>›</span>'; bulk.parentNode.insertBefore(b, bulk.nextSibling); }
    if (document.getElementById('fbLink') && (bulk ? document.getElementById('pvFbLink') : tries > 40)) clearInterval(t);
  }, 500);
})();
