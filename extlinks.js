/* Facebook links on phones (Dec 19, 2026), the same fix the Mazatlán dashboard uses for the Maps app:
   on Android a facebook.com link is handed straight to the Facebook app with an "intent", so the phone's Back
   button comes back to the sale (a plain link let Facebook take over and Back left the sale). If the Facebook app
   isn't installed, the phone opens the page in the browser instead. iPhones open it in the same window.
   Computers keep opening Facebook in a new tab. */
(function () {
  var ua = navigator.userAgent || '', android = /Android/i.test(ua), apple = /iPhone|iPad|iPod/i.test(ua);
  if (!android && !apple) return;
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a) return;
    var url = a.getAttribute('data-fb-web') || a.href, m = String(url).match(/^https:\/\/((?:www\.|m\.)?facebook\.com\/.*)$/i);
    if (!m) return;
    if (apple) { a.target = '_top'; return; }
    a.setAttribute('data-fb-web', url);
    a.href = 'intent://' + m[1] + '#Intent;scheme=https;package=com.facebook.katana;S.browser_fallback_url=' + encodeURIComponent(url) + ';end';
    a.target = '_top';
  }, true);
})();
