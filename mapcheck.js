/* Admin page (Dec 22, 2026): keeps the Google script's copy of the sale map (sale-map.js) current.
   The script looks for a new map every 30 minutes by itself. Opening the admin page also checks: if the script's copy is
   older than the site's, it is told to read it now. The Totals tab shows both versions and a button. */
var SaleMap = (function () {
  var tried = false, msg = '';
  function mine() { return Sale.cfg.v; }
  function theirs() { return window.A && A.mapV !== undefined ? A.mapV : null; } // null: the script doesn't know about the map yet
  function check(quiet) {
    msg = 'Asking the sale script to read the map…'; paint();
    return Api[quiet ? 'quiet' : 'call']('mapCheck', {}, PW).then(function (r) {
      A.mapV = r.v; msg = r.v === mine() ? 'Done. The script has the newest rooms and settings.' : 'The script read the map, but GitHub still gave it the older one. Try again in about 5 minutes.';
    }, function (e) { msg = 'That did not work: ' + e.message + ' The script is still using its last good copy.'; }).then(paint);
  }
  function auto() { if (tried || Api.demo || theirs() === null || theirs() === mine()) return; tried = true; check(true); }
  function inner() {
    var t = theirs(), ok = t === mine();
    return '<h3 style="margin-top:0">🗺️ Rooms and settings map</h3><p>' + (Api.demo ? 'The preview has no script to update.' : t === null ? 'The sale script needs its one-time update before it can read the map.' :
      ok ? '✅ The sale script is up to date.' : '⏳ The sale script has an older copy' + (t ? ' (' + esc(t) + ')' : '') + '. It updates by itself within 30 minutes.') + '</p>' +
      (t === null || Api.demo ? '' : '<button class="btn" id="mapNow" title="Tells the sale script to read the newest rooms and settings right now">🔄 Update the script’s rooms and settings now</button>') +
      '<p class="small" id="mapMsg" role="status">' + esc(msg) + '</p><p class="small">Map version ' + esc(mine()) + '</p>';
  }
  function card() { return '<div class="card" id="mapCard">' + inner() + '</div>'; }
  function paint() { var c = document.getElementById('mapCard'); if (c) c.innerHTML = inner(); }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#mapNow')) check(false); });
  return { card: card, auto: auto, check: check };
})();
