/* Site version (Dec 19, 2026): shown small at the bottom so you can tell whether a phone has the latest update.
   Also turns on sw.js, which saves the site and pictures on the phone. Change VER here and in sw.js together. */
var SITE_VER = '2026.12.19-2249';
(function () {
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
  function show() { var d = new Date(SITE_VER.replace(/^(\d+)\.(\d+)\.(\d+)-(\d\d)(\d\d)$/, '$1-$2-$3T$4:$5:00'));
    var t = isNaN(d) ? SITE_VER : 'Version ' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    var el = document.createElement('div'); el.className = 'site-ver'; el.textContent = t;
    el.style.cssText = 'text-align:center;font:600 12px Inter,system-ui,sans-serif;color:#2E5185;padding:14px 0 calc(14px + env(safe-area-inset-bottom))';
    document.body.appendChild(el); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
})();
