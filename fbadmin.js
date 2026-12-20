/* Admin page "Facebook" tab (Dec 19, 2026): the saved link to Debbie's Marketplace seller page, the
   "New from Facebook" list (Add or Archive each), what's on the sale site, archived and sold/removed ads.
   The import itself runs in Richard's own Chrome (scheduled task "Facebook ads check", or the Laptop's
   "Check for new ads" button, which starts Claude Code). It sends what it read with Fb.runImport().
   Uses globals from admin.html (A, call, esc, when, render, tab). */
function fbPrice(p) { var s = String(p).trim(); return /^\d+(\.\d+)?$/.test(s) ? (Number(s) === 0 ? 'Free' : '$' + Number(s).toLocaleString('en-US')) : s; }
var Fb = (function () {
  var editLink = false, openArch = false, openGone = false;

  function css() {
    if (document.getElementById('fbCss')) return;
    var st = document.createElement('style'); st.id = 'fbCss';
    st.textContent =
      '.fbx h2{display:flex;align-items:center;gap:8px}.fbx .fbsub{margin:18px 0 8px;font:700 19px "Libre Caslon Text",Georgia,serif;color:#1B3A6B}' +
      '.fbx .fblink{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.fbx .fblink input{flex:1;min-width:240px}' +
      '.fbx .fburl{font-weight:700;color:#1B3A6B;word-break:break-all}' +
      '.fbx .fbrun{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px}' +
      '.fbx .fbnote{color:#2B4A75;font-size:15px;line-height:1.45}' +
      '.fbgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}' +
      '.fbc{background:#fff;border:1.5px solid #D9CBB0;border-radius:14px;overflow:hidden;display:flex;flex-direction:column}' +
      '.fbc.new{border-color:#E3A946;box-shadow:0 0 0 2px #FFE7B0}' +
      '.fbc .ph{aspect-ratio:4/3;background:#F3EBDD;display:flex;align-items:center;justify-content:center;font-size:40px}' +
      '.fbc .ph img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.fbc .bd{padding:10px 12px;display:flex;flex-direction:column;gap:5px;flex:1}' +
      '.fbc .t{font-weight:800;color:#1B3A6B;font-size:16px;line-height:1.3}.fbc .p{font-weight:800;color:#1F6B3A;font-size:17px}' +
      '.fbc .d{color:#2B4A75;font-size:14px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line}' +
      '.fbc .m{color:#2B4A75;font-size:13px;font-weight:600}' +
      '.fbc .bt{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:auto;padding-top:6px}.fbc .fbopen{font-weight:700;font-size:14px;color:#1F3A5F}.fbc .bt .btn{padding:7px 12px;font-size:14px}' +
      '.fbx details{margin-top:14px}.fbx summary{cursor:pointer;font:700 17px Inter,system-ui,sans-serif;color:#1B3A6B;padding:6px 0}' +
      '.fbtag{display:inline-block;font-size:12px;font-weight:800;padding:2px 8px;border-radius:999px;background:#FFE7B0;color:#5A3A00}.fbtag.gone{background:#F2D3CF;color:#7A2219}';
    document.head.appendChild(st);
  }
  function list() { return (A && A.fb) || []; }
  function meta() { return (A && A.fbMeta) || { url: (window.Sale && Sale.FB_DEFAULT_URL) || '' }; }
  function card(r) {
    var gone = r.live !== 'y', b = '<a class="fbopen" href="' + esc(r.url) + '" target="_blank" rel="noopener">Open on Facebook ↗</a>';
    if (gone) { /* only the link */ }
    else if (r.status === 'New') b = '<button class="btn green" data-fbset="Added" data-id="' + esc(r.id) + '" title="Show this ad on the sale site\'s Facebook page">➕ Add</button><button class="btn line" data-fbset="Archived" data-id="' + esc(r.id) + '" title="Keep it off the sale site">🗄️ Archive</button>' + b;
    else if (r.status === 'Added') b = '<button class="btn line" data-fbset="Archived" data-id="' + esc(r.id) + '" title="Take it off the sale site">🗄️ Archive</button>' + b;
    else b = '<button class="btn line" data-fbset="Added" data-id="' + esc(r.id) + '" title="Show it on the sale site">➕ Add</button>' + b;
    return '<div class="fbc' + (r.status === 'New' ? ' new' : '') + '"><div class="ph">' + (r.photo ? '<img src="' + esc(r.photo) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '📷') + '</div><div class="bd">' +
      '<div class="t">' + esc(r.title || '(no title)') + '</div>' + (r.price !== '' && r.price != null ? '<div class="p">' + esc(fbPrice(r.price)) + '</div>' : '') +
      (r.desc ? '<div class="d">' + esc(r.desc) + '</div>' : '') +
      '<div class="m">' + (gone ? '<span class="fbtag gone">Sold or removed on Facebook ' + when(r.goneAt) + '</span>' : 'Found ' + when(r.firstSeen)) + '</div>' +
      '<div class="bt">' + b + '</div></div></div>';
  }
  function grid(rs, empty) { return rs.length ? '<div class="fbgrid">' + rs.map(card).join('') + '</div>' : '<p class="fbnote">' + empty + '</p>'; }

  function view() {
    css();
    var m = meta(), rs = list(), live = rs.filter(function (r) { return r.live === 'y'; });
    var nw = live.filter(function (r) { return r.status === 'New'; }), on = live.filter(function (r) { return r.status === 'Added'; }),
      ar = live.filter(function (r) { return r.status === 'Archived'; }), gone = rs.filter(function (r) { return r.live !== 'y'; });
    var last = m.lastRun ? 'Last check: <b>' + when(m.lastRun) + '</b>' + (m.last ? ' — ' + m.last.listed + ' ads on her page, ' + m.last.added + ' new' + (m.last.gone ? ', ' + m.last.gone + ' sold or removed' : '') + (m.last.complete === false ? ' (page only partly loaded, nothing marked sold)' : '') : '') : 'No check has run yet.';
    var h = '<div class="fbx"><h2>📘 Facebook Marketplace</h2><div class="card">' +
      '<div class="small" style="font-weight:700;margin-bottom:4px">Debbie\'s Marketplace seller page</div>' +
      (editLink ? '<div class="fblink"><input id="fbUrl" type="url" value="' + esc(m.url) + '"><button class="btn navy" data-fbsave="1">Save link</button><button class="btn line" data-fbcancel="1">Cancel</button></div>'
        : '<div class="fblink"><a class="fburl" href="' + esc(m.url) + '" target="_blank" rel="noopener">' + esc(m.url) + ' ↗</a><button class="btn line" data-fbedit="1">✏️ Change link</button></div>') +
      '<div class="fbrun"><a class="btn gold" href="salecheck://run" title="On the Laptop: starts Claude Code, which reads her page in your own Chrome and brings in new ads">🔄 Check for new ads (Laptop)</a>' +
      '<button class="btn line" data-fbreload="1" title="Reload this list after a check finishes">↻ Refresh list</button></div>' +
      '<p class="fbnote" style="margin:8px 0 0">' + last + '<br>The check button works only on the Laptop. Anywhere else, open Claude and tap <b>Run now</b> on the scheduled task <b>Facebook ads check</b>. A check takes a few minutes; then tap Refresh list.</p></div>' +
      '<div class="fbsub">New from Facebook (' + nw.length + ')</div>' + grid(nw, 'Nothing new. New ads from her page show up here for you to Add or Archive.') +
      '<div class="fbsub">On the sale site (' + on.length + ') <a class="small" href="fb.html" target="_blank" style="font:600 14px Inter,system-ui,sans-serif;margin-left:8px">See the page buyers see ↗</a></div>' + grid(on, 'None yet. Tap ➕ Add on a new ad to put it on the sale site\'s "Also on Facebook Marketplace" page.') +
      '<details id="fbArch"' + (openArch ? ' open' : '') + '><summary>Archived (' + ar.length + ')</summary>' + grid(ar, 'Nothing archived.') + '</details>' +
      '<details id="fbGone"' + (openGone ? ' open' : '') + '><summary>Sold or removed on Facebook (' + gone.length + ')</summary>' + grid(gone, 'None so far. Ads that disappear from her page land here and leave the sale site.') + '</details></div>';
    return h;
  }

  function wire() {
    var root = document.getElementById('main'); if (!root) return;
    ['fbArch', 'fbGone'].forEach(function (id) { var d = document.getElementById(id); if (d) d.ontoggle = function () { if (id === 'fbArch') openArch = d.open; else openGone = d.open; }; });
    root.onclick = function (e) {
      var b = e.target.closest('[data-fbset],[data-fbedit],[data-fbsave],[data-fbcancel],[data-fbreload]'); if (!b || tab !== 'fb') return;
      var d = b.dataset;
      if (d.fbedit) { editLink = true; render(); var i = document.getElementById('fbUrl'); if (i) i.focus(); }
      else if (d.fbcancel) { editLink = false; render(); }
      else if (d.fbsave) {
        var u = document.getElementById('fbUrl').value.trim(), old = meta().url;
        A.fbMeta = A.fbMeta || {}; A.fbMeta.url = u; editLink = false; render(); // show it at once, save in the background
        call('fbLink', { url: u }).catch(function (er) { A.fbMeta.url = old; render(); alertMsg(er.message); });
      } else if (d.fbreload) reload();
      else if (d.fbset) {
        var r = list().filter(function (x) { return x.id === d.id; })[0]; if (!r) return;
        var was = r.status; r.status = d.fbset; render();
        call('fbSet', { id: d.id, status: d.fbset }).catch(function (er) { r.status = was; render(); alertMsg(er.message); });
      }
    };
  }
  function alertMsg(m) { var n = document.createElement('div'); n.className = 'card'; n.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:9999;background:#FCE3DF;color:#7A2219;font-weight:700;max-width:420px'; n.textContent = 'Not saved: ' + m; document.body.appendChild(n); setTimeout(function () { n.remove(); }, 6000); }

  /* For the check (Claude in Chrome / Claude Code), run from this admin page in Richard's Chrome:
     Fb.known() → listing numbers already imported or archived (no need to open those ads again)
     Fb.runImport({ seen: [...], details: {...}, complete: true }) → saves and returns the counts */
  /* Hand-off from the Facebook tab: the check opens admin.html?tab=fb#fbimport=<JSON> in the same tab
     (photo links can't leave Facebook any other way). Once signed in, it saves and shows the result. */
  function fromHash() {
    var m = location.hash.match(/^#fbimport=(.+)$/); if (!m) return;
    var data; try { data = JSON.parse(decodeURIComponent(m[1])); } catch (e) { window.fbImportResult = { error: 'Bad import data.' }; return; }
    try { history.replaceState(null, '', location.pathname + '?tab=fb'); } catch (e) {}
    var tries = 0, t = setInterval(function () {
      if (!A) { if (++tries > 120) { clearInterval(t); window.fbImportResult = { error: 'Not signed in on this Chrome.' }; } return; }
      clearInterval(t); window.fbImportResult = { running: true };
      runImport(data).then(function (out) { window.fbImportResult = out; tab = 'fb'; render(); })
        .catch(function (er) { window.fbImportResult = { error: er.message }; alertMsg(er.message); });
    }, 500);
  }
  fromHash();
  function known() { return list().map(function (r) { return String(r.id).replace(/^fb/, ''); }); }
  function runImport(data) { return call('fbImport', data).then(function (out) { return reload().then(function () { return out; }); }); }
  return { view: view, wire: wire, known: known, runImport: runImport, url: function () { return meta().url; } };
})();
