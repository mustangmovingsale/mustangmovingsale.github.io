/* Admin page "Facebook" tab (Dec 19, 2026): the saved link to Debbie's Marketplace seller page, the
   "New from Facebook" list (Add or Archive each), what's on the sale site, archived and sold/removed ads.
   The import itself runs in Richard's own Chrome: Check Facebook (quick or full) opens her page and his
   "Sale-site import" bookmark (fbbook.js, Dec 20) reads it and comes back here with #fbimport=. The scheduled
   task "Facebook ads check" (Claude) can still do the same and sends what it read with Fb.runImport().
   Uses globals from admin.html (A, call, esc, when, render, tab). */
function fbPrice(p) { var s = String(p).trim(); return /^\d+(\.\d+)?$/.test(s) ? (Number(s) === 0 ? 'Free' : '$' + Number(s).toLocaleString('en-US')) : s; }
var Fb = (function () {
  var editLink = false, openArch = false, openGone = false, catEdit = '', catDel = '', aPick = 'all', aShut = {};
  try { aShut = JSON.parse(localStorage.getItem('fb_ashut') || '{}') || {}; } catch (e) {}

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
      '.fbc .ph img{width:100%;height:100%;object-fit:contain;display:block}' +
      '.fbc .bd{padding:10px 12px;display:flex;flex-direction:column;gap:5px;flex:1}' +
      '.fbc .t{font-weight:800;color:#1B3A6B;font-size:16px;line-height:1.3}.fbc .p{font-weight:800;color:#1F6B3A;font-size:17px}' +
      '.fbc .d{color:#2B4A75;font-size:14px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line}' +
      '.fbc .m{color:#2B4A75;font-size:13px;font-weight:600}' +
      '.fbc .bt{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:auto;padding-top:6px}.fbc .fbopen{font-weight:700;font-size:14px;color:#1F3A5F}.fbc .bt .btn{padding:7px 12px;font-size:14px}' +
      '.fbx details{margin-top:14px}.fbx summary{cursor:pointer;font:700 17px Inter,system-ui,sans-serif;color:#1B3A6B;padding:6px 0}' +
      '.fbx .fbpick{display:flex!important;flex-direction:row;text-align:left;margin:0;align-items:center;gap:6px;width:100%;font-weight:700;font-size:13px;color:#1B3A6B}.fbsel{flex:1;min-width:0;font:600 14px Inter,system-ui,sans-serif;color:#1B3A6B;padding:6px 8px;border:1.5px solid #C9B99A;border-radius:8px;background:#fff}' +
      '.fbcats{margin-top:12px}.fbcat{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:7px 0;border-top:1px solid #EEE4D3}.fbcat:first-of-type{border-top:0}.fbcat .nm{flex:1;min-width:180px;font-weight:800;color:#1B3A6B;font-size:16px}.fbcat .nm small{font-weight:600;color:#2B4A75}' +
      '.fbcat input{flex:1;min-width:200px;font:600 15px Inter,system-ui,sans-serif;padding:8px 10px;border:1.5px solid #C9B99A;border-radius:8px;color:#1B3A6B}.fbcat .btn.sm{min-height:36px;padding:5px 10px;font-size:14px}.fbcat.del{background:#FCEDEA;border-radius:10px;padding:8px 10px;color:#7A2219}.fbcat.del select{font:inherit;padding:4px 6px}' +
      '.fbcathd{display:flex;align-items:center;gap:10px;width:100%;margin:12px 0 6px;padding:4px 0 6px;background:none;border:0;border-bottom:2px solid #E3A946;cursor:pointer;text-align:left;font:800 17px Inter,system-ui,sans-serif;color:#1B3A6B}.fbcathd span{margin-left:auto;font-size:14px;background:#FFF1D6;border-radius:999px;padding:3px 11px}' +
      '.fbchips{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 6px}.fbchips button{font:700 14px Inter,system-ui,sans-serif;color:#1F3A5F;background:#fff;border:2px solid #1F3A5F;border-radius:999px;padding:5px 12px;min-height:36px;cursor:pointer}.fbchips button.on{background:#1F3A5F;color:#fff}' +
      '.fbbook{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:12px;padding:10px 12px;background:#FFF7E6;border:1.5px dashed #E3A946;border-radius:12px}.fbbook .fbnote{flex:1;min-width:240px}' +
      '.fbbm{display:inline-block;font:800 16px Inter,system-ui,sans-serif;color:#fff!important;background:#1B3A6B;border:3px solid #E3A946;border-radius:999px;padding:8px 16px;text-decoration:none;cursor:grab}' +
      '.fbres{margin-top:10px;padding:9px 12px;border-radius:10px;font-weight:700;font-size:15px}.fbres.run{background:#FFF1D6;color:#5A3A00}.fbres.ok{background:#E3F2E6;color:#1F5A30}.fbres.err{background:#FCE3DF;color:#7A2219}' +
      '.fbwho{font-weight:800;color:#1B3A6B}' +
      '.fbtag{display:inline-block;font-size:12px;font-weight:800;padding:2px 8px;border-radius:999px;background:#FFE7B0;color:#5A3A00}.fbtag.gone{background:#F2D3CF;color:#7A2219}';
    document.head.appendChild(st);
  }
  function list() { return (A && A.fb) || []; }
  function meta() { return (A && A.fbMeta) || { url: (window.Sale && Sale.FB_DEFAULT_URL) || '' }; }
  function cats() { return (A && A.fbCats) || []; }
  function catOf(id) { return cats().filter(function (c) { return c.id === id; })[0]; }
  // Dec 20: Vinted ads (Debbie's closet) start in Clothing when that category exists.
  function startCat(r) { var cs = cats(), c = r && r.who === 'vinted' && cs.filter(function (x) { return /cloth/i.test(x.name); })[0]; return (c || cs[0] || {}).id; }
  function whoName(w) { return w === 'richard' ? 'Your FB' : w === 'vinted' ? 'Debbie\'s Vinted' : 'Debbie\'s FB'; }
  function catSelect(attr, id, cur) {
    return '<select class="fbsel" ' + attr + '="' + esc(id) + '" title="Category on the buyers\' page">' + cats().map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === cur ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select>';
  }
  // Dec 21: a sold or removed ad whose item buyers can still claim on the sale site.
  function stillUp(r) { var i = r.status === 'Added' && r.item && ((A && A.items) || []).filter(function (x) { return x.id === r.item; })[0]; return !!i && i.status !== 'Sold' && i.status !== 'Hidden'; }
  function card(r) {
    var vt = r.who === 'vinted', gone = r.live !== 'y', b = '<a class="fbopen" href="' + esc(r.url) + '" target="_blank" rel="noopener">Open on ' + (vt ? 'Vinted' : 'Facebook') + ' ↗</a>';
    if (gone) { /* only the link */ }
    else if (r.status === 'Added') b = '<label class="fbpick">Category ' + catSelect('data-fbmove', r.id, r.cat) + '</label><button class="btn line" data-fbset="Archived" data-id="' + esc(r.id) + '" title="Take it off the sale site">🗄️ Archive</button>' + b;
    else b = '<label class="fbpick">Add to ' + catSelect('data-fbpick', r.id, startCat(r)) + '</label><button class="btn green" data-fbset="Added" data-id="' + esc(r.id) + '" title="Show this ad on the sale site\'s More Items list, in the category picked above">➕ Add</button>' +
      (r.status === 'New' ? '<button class="btn line" data-fbset="Archived" data-id="' + esc(r.id) + '" title="Keep it off the sale site">🗄️ Archive</button>' : '') + b;
    return '<div class="fbc' + (r.status === 'New' ? ' new' : '') + '"><div class="ph">' + (r.photo ? '<img src="' + esc(r.photo) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '📷') + '</div><div class="bd">' +
      '<div class="t">' + esc(r.title || '(no title)') + '</div>' + (r.price !== '' && r.price != null ? '<div class="p">' + esc(fbPrice(r.price)) + '</div>' : '') +
      (r.desc ? '<div class="d">' + esc(r.desc) + '</div>' : '') +
      (r.twin ? '<div class="m"><span class="fbtag gone">Hidden from buyers: same item as the Facebook ad “' + esc(r.twin) + '”</span></div>' : '') +
      '<div class="m"><span class="fbwho">' + whoName(r.who) + '</span> · ' + (gone ? '<span class="fbtag gone">' + (vt ? 'Sold or removed on Vinted ' : r.fbs === 'Sold' ? 'Sold on Facebook, noticed ' : r.fbs === 'Removed' ? 'Removed from Facebook, noticed ' : 'Not on her active list since ') + when(r.goneAt) + '</span>' : 'Found ' + when(r.firstSeen)) + '</div>' +
      (!gone && !vt && r.fbs === 'Pending' ? '<div class="m"><span class="fbtag">⏳ Pending on Facebook' + (r.status === 'Added' ? ' (buyers can still make offers here)' : '') + '</span></div>' : '') +
      (gone && !vt && r.fbs === 'Sold' && r.item && !stillUp(r) && ((A && A.items) || []).some(function (x) { return x.id === r.item && x.status === 'Hidden'; }) ? '<div class="m"><b>Off your site.</b> To count the sale, mark ' + esc(r.item) + ' Sold in Items with the price.</div>' : '') +
      (gone && !vt && stillUp(r) ? '<div class="m"><b>Still for sale on your site as ' + esc(r.item) + '.</b> If it sold, mark it Sold in Items.</div>' : '') +
      '<div class="bt">' + b + '</div></div></div>';
  }
  // Categories box: shown in this order on the buyers' page.
  function catBox(on) {
    var cs = cats(), h = '<div class="card fbcats"><div class="fbsub" style="margin-top:0">Categories <span class="small" style="font:600 14px Inter,system-ui,sans-serif">(used by the More Items list and the House view Items list; buyers see them in this order)</span></div>';
    h += cs.map(function (c, k) {
      var n = on.filter(function (r) { return r.cat === c.id; }).length, hn = window.HouseAdmin ? HouseAdmin.count(c.id) : null;
      var what = n + ' ad' + (n === 1 ? '' : 's') + (hn != null ? ', ' + hn + ' house item' + (hn === 1 ? '' : 's') : '');
      if (catEdit === c.id) return '<div class="fbcat"><input id="fbCatName" value="' + esc(c.name) + '" maxlength="60"><button class="btn navy" data-fbcatsave="' + esc(c.id) + '">Save</button><button class="btn line" data-fbcatcancel="1">Cancel</button></div>';
      if (catDel === c.id) {
        var others = cs.filter(function (x) { return x.id !== c.id; });
        return '<div class="fbcat del"><b>Delete “' + esc(c.name) + '”?</b>' + (n || hn ? ' Its ' + what + ' move to <select id="fbCatTo">' + others.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>'; }).join('') + '</select>' : ' It has no ads.') +
          '<button class="btn red" data-fbcatdelok="' + esc(c.id) + '">🗑️ Delete it</button><button class="btn line" data-fbcatcancel="1">Cancel</button></div>';
      }
      return '<div class="fbcat"><span class="nm">' + esc(c.name) + ' <small>(' + what + ')</small></span>' +
        '<button class="btn line sm" data-fbcatmove="up" data-cid="' + esc(c.id) + '"' + (k ? '' : ' disabled') + ' title="Move this category up">↑ Up</button>' +
        '<button class="btn line sm" data-fbcatmove="down" data-cid="' + esc(c.id) + '"' + (k < cs.length - 1 ? '' : ' disabled') + ' title="Move this category down">↓ Down</button>' +
        '<button class="btn line sm" data-fbcatren="' + esc(c.id) + '" title="Rename this category">✏️ Rename</button>' +
        '<button class="btn line sm" data-fbcatdel="' + esc(c.id) + '"' + (cs.length > 1 ? '' : ' disabled') + ' title="Delete this category">🗑️ Delete</button></div>';
    }).join('');
    return h + '<div class="fbcat add"><input id="fbCatNew" placeholder="New category name" maxlength="60"><button class="btn green" data-fbcatadd="1" title="Add this category at the bottom of the list">➕ Add category</button></div></div>';
  }
  // "On the sale site": category buttons at the top (All or one) and fold-up sections, remembered per device.
  function onSite(on) {
    var cs = cats(); if (aPick !== 'all' && !catOf(aPick)) aPick = 'all';
    var h = '<div class="fbchips"><button data-fbpickcat="all" class="' + (aPick === 'all' ? 'on' : '') + '" title="Show every category">All (' + on.length + ')</button>' +
      cs.map(function (c) { var n = on.filter(function (r) { return r.cat === c.id; }).length; return '<button data-fbpickcat="' + esc(c.id) + '" class="' + (aPick === c.id ? 'on' : '') + '" title="Show only ' + esc(c.name) + '">' + esc(c.name) + ' (' + n + ')</button>'; }).join('') + '</div>';
    return h + cs.filter(function (c) { return aPick === 'all' || c.id === aPick; }).map(function (c) {
      var g = on.filter(function (r) { return r.cat === c.id; }), sh = !!aShut[c.id];
      return '<button class="fbcathd" data-fbfold="' + esc(c.id) + '" aria-expanded="' + !sh + '" title="' + (sh ? 'Show' : 'Hide') + ' this category">' + esc(c.name) + ' (' + g.length + ')<span>' + (sh ? '▸ Show' : '▾ Hide') + '</span></button>' + (sh ? '' : grid(g, 'No ads in this category yet.'));
    }).join('');
  }
  function grid(rs, empty) { return rs.length ? '<div class="fbgrid">' + rs.map(card).join('') + '</div>' : '<p class="fbnote">' + empty + '</p>'; }

  // The bookmark is fbBookmark()'s own source (fbbook.js), so it always matches the site's current code.
  function bookmark() { return typeof fbBookmark === 'function' ? 'javascript:' + encodeURIComponent('(' + fbBookmark.toString() + ')()') : '#'; }
  // Dec 21: ads off the active list whose own page couldn't be read (or the check ran from an older bookmark).
  function unsure(r) { return r && r.unsure ? '<div class="fbres err">' + r.unsure + ' ad' + (r.unsure === 1 ? ' isn\'t' : 's aren\'t') + ' on the active list, and the check couldn\'t tell if ' + (r.unsure === 1 ? 'it\'s' : 'they\'re') + ' pending or sold, so nothing was changed for ' + (r.unsure === 1 ? 'it' : 'them') + '. If you haven\'t replaced your 📥 bookmark since Dec 21, 2026, drag the 📥 button to the bookmarks bar again and run a full check.</div>' : ''; }
  function result() {
    var r = window.fbImportResult; if (!r) return '';
    var whose = r.who === 'richard' ? 'your Facebook' : r.who === 'vinted' ? 'Debbie\'s Vinted' : 'Debbie\'s Facebook';
    if (r.running) return '<div class="fbres run">⏳ Saving the check of ' + whose + ' page in the background (photos are being copied). You can keep working.</div>';
    if (r.next) return '<div class="fbres run">✅ Check of ' + whose + ' page saved (' + r.added + ' new' + (r.changed ? ', ' + r.changed + ' changed' : '') + '). Opening ' + (r.next === 'vinted' ? 'Debbie\'s Vinted closet' : 'your Facebook page') + ' next: when the listings show, click the 📥 bookmark again.</div>';
    if (r.error) return '<div class="fbres err">The Facebook check wasn\'t saved: ' + esc(r.error) + '</div>';
    return '<div class="fbres ok">✅ Check of ' + whose + ' page saved: ' + r.listed + ' ads checked, ' + r.added + ' new' + (r.changed ? ', ' + r.changed + ' changed' : '') + (r.pending ? ', ' + r.pending + ' pending' : '') + (r.gone ? ', ' + r.gone + ' sold or removed' : '') + (r.back ? ', ' + r.back + ' back with the current ads' : '') + '.</div>' + unsure(r);
  }
  // Check Facebook: opens her seller page with what the site already has (status, price, title), for the bookmark.
  // Short form: "listing.price.status.titleCode" per ad (same code as fbbook.js), so the address stays small.
  function code(t) { t = String(t || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 60); var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function pn(v) { var m = String(v == null ? '' : v).replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? Number(m[0]) : (/free/i.test(String(v)) ? 0 : ''); }
  // Check Facebook: Debbie's page first; once it's saved, Richard's page opens in the same tab (Dec 20).
  // Then Debbie's Vinted closet (Dec 20). "Check Vinted only" starts at Vinted.
  function check(mode, who, sameTab) {
    who = who || 'debbie';
    if (who === 'debbie') try { localStorage.setItem('fb_next', JSON.stringify({ mode: mode, at: Date.now() })); } catch (e) {}
    if (!sameTab) { var st = steps(who); chainSet({ who: who, state: 'waiting', i: 1, n: st.length }); setTimeout(function () { if (typeof render === 'function') render(); }, 50); }
    var k = list().filter(function (r) { return (r.who || 'debbie') === who; }).map(function (r) { return [String(r.id).replace(/^(fb|vt)/, ''), pn(r.price), String(r.fbs || '').replace(/[.,]/g, ''), code(r.title)].join('.'); }).join(',');
    // Dec 21: c = ads to look up again even on a quick check (pending, or dropped off without a known reason); x = known sold or removed.
    var mine = who === 'vinted' ? [] : list().filter(function (r) { return (r.who || 'debbie') === who; }), idOf = function (r) { return String(r.id).replace(/^fb/, ''); }, over = function (r) { return r.live !== 'y' && (r.fbs === 'Sold' || r.fbs === 'Removed'); };
    var j = JSON.stringify({ m: who === 'vinted' ? 'full' : mode, s: who, k: k, c: mine.filter(function (r) { return r.live !== 'y' ? !over(r) : r.fbs === 'Pending'; }).map(idOf).join(','), x: mine.filter(over).map(idOf).join(',') }), u = (who === 'richard' ? meta().url2 : who === 'vinted' ? meta().url3 : meta().url).replace(/#.*$/, '') + '#mmsale=' + encodeURIComponent(j);
    if (sameTab) { location.href = u; return; }
    var w = window.open(u, 'mmsale:' + j); if (!w) location.href = u;
  }
  function sellerRow(who, label, url) {
    return '<div class="small" style="font-weight:700;margin:6px 0 4px">' + label + '</div>' + (editLink === who
      ? '<div class="fblink"><input id="fbUrl" type="url" value="' + esc(url || '') + '"><button class="btn navy" data-fbsave="' + who + '">Save link</button><button class="btn line" data-fbcancel="1">Cancel</button></div>'
      : '<div class="fblink"><a class="fburl" href="' + esc(url || '') + '" target="_blank" rel="noopener">' + esc(url || '') + ' ↗</a><button class="btn line" data-fbedit="' + who + '">✏️ Change link</button></div>');
  }
  function view() {
    css();
    var m = meta(), rs = list(), live = rs.filter(function (r) { return r.live === 'y'; });
    var nw = live.filter(function (r) { return r.status === 'New'; }), on = live.filter(function (r) { return r.status === 'Added'; }),
      ar = live.filter(function (r) { return r.status === 'Archived'; }), gone = rs.filter(function (r) { return r.live !== 'y'; });
    var last = m.lastRun ? 'Last check: <b>' + when(m.lastRun) + '</b>' + (m.last && m.last.who ? ' (' + (m.last.who === 'richard' ? 'your Facebook page' : m.last.who === 'vinted' ? 'Debbie\'s Vinted closet' : 'Debbie\'s Facebook page') + ')' : '') + (m.last ? ' — ' + m.last.listed + (m.last.mode === 'quick' ? ' newest ads checked, ' : ' ads on the page, ') + m.last.added + ' new' + (m.last.pending ? ', ' + m.last.pending + ' pending' : '') + (m.last.gone ? ', ' + m.last.gone + ' sold or removed' : '') + (m.last.mode === 'quick' ? ' (quick check)' : m.last.complete === false ? ' (page only partly loaded, nothing marked sold)' : '') : '') : 'No check has run yet.';
    var h = '<div class="fbx"><h2>🛍️ More Items list: Facebook Marketplace + Vinted</h2>' + chainBanner() + '<div class="card">' +
      sellerRow('debbie', 'Debbie\'s Marketplace seller page', m.url) + sellerRow('richard', 'Your Marketplace seller page', m.url2) + sellerRow('vinted', 'Debbie\'s Vinted closet', m.url3) +
      '<div class="fbrun"><button class="btn gold" data-fbcheck="quick" title="Checks Debbie&#39;s Facebook page, then yours, then her Vinted closet: click the Sale-site import bookmark on each. On Facebook it reads only the newest ads, down to the first one the site already has unchanged">⚡ Check Facebook + Vinted (quick)</button>' +
      '<button class="btn navy" data-fbcheck="full" title="Checks Debbie&#39;s Facebook page, then yours, then her Vinted closet: click the Sale-site import bookmark on each. Reads the whole list, so ads that sold or were removed are caught too">🔎 Full check (also finds sold ads)</button>' +
      '<button class="btn line" data-fbcheck="vinted" title="Opens only Debbie&#39;s Vinted closet: click the Sale-site import bookmark there">👗 Check Vinted only</button>' +
      '<button class="btn line" data-fbreload="1" title="Reload this list">↻ Refresh list</button></div>' +
      '<p class="fbnote" style="margin:8px 0 0">' + last + '</p>' + result() +
      '<div class="fbbook"><a class="fbbm" href="' + esc(bookmark()) + '" title="Drag me to your bookmarks bar" onclick="event.preventDefault();return false">📥 Sale-site import</a>' +
      '<div class="fbnote"><b>One time:</b> drag the 📥 button to Chrome\'s bookmarks bar (on each computer you use). ' +
      '<b>Each check:</b> tap Check above. When Debbie\'s Facebook listings show, click the 📥 bookmark. It saves here, then your Facebook page opens: click the 📥 bookmark again. Then her Vinted closet opens: click it once more. Use your own Chrome (signed in to your Facebook). ' +
      '<b>New Dec 21:</b> the bookmark now tells pending ads from sold ones, so drag the 📥 button to the bookmarks bar again once (replace the old one).</div></div></div>' +
      catBox(on) +
      '<div class="fbsub">New from Facebook and Vinted (' + nw.length + ')</div>' + grid(nw, 'Nothing new. New ads from Facebook and Vinted show up here for you to Add or Archive.') +
      '<div class="fbsub">On the sale site (' + on.length + ') <a class="small" href="fb.html" target="_blank" style="font:600 14px Inter,system-ui,sans-serif;margin-left:8px">See the page buyers see ↗</a></div>' +
      (on.length ? onSite(on) : grid(on, 'None yet. Tap ➕ Add on a new ad to put it on the sale site\'s "More Items list" page.')) +
      '<details id="fbArch"' + (openArch ? ' open' : '') + '><summary>Archived (' + ar.length + ')</summary>' + grid(ar, 'Nothing archived.') + '</details>' +
      '<details id="fbGone"' + (openGone ? ' open' : '') + '><summary>No longer active on Facebook or Vinted (' + gone.length + ')</summary>' + grid(gone, 'None so far. Ads that sold or were removed land here (pending ones stay with the current ads). Sold ones come off the sale site right away; ones removed from Facebook without a sale stay until you mark the item Sold; Vinted ones that sold or were removed leave the site.') + '</details></div>';
    return h;
  }

  function wire() {
    var root = document.getElementById('main'); if (!root) return;
    ['fbArch', 'fbGone'].forEach(function (id) { var d = document.getElementById(id); if (d) d.ontoggle = function () { if (id === 'fbArch') openArch = d.open; else openGone = d.open; }; });
    root.onclick = function (e) {
      var b = e.target.closest('[data-fbcheck],[data-fbset],[data-fbedit],[data-fbsave],[data-fbcancel],[data-fbreload],[data-fbcatadd],[data-fbcatren],[data-fbcatsave],[data-fbcatcancel],[data-fbcatdel],[data-fbcatdelok],[data-fbcatmove],[data-fbpickcat],[data-fbfold]'); if (!b || tab !== 'fb' || b.disabled) return;
      var d = b.dataset;
      if (d.fbcheck) { if (d.fbcheck === 'vinted') { try { localStorage.removeItem('fb_next'); } catch (x) {} check('full', 'vinted'); } else check(d.fbcheck); return; }
      if (d.fbpickcat) { aPick = d.fbpickcat; if (aPick !== 'all') aShut[aPick] = false; render(); return; }
      if (d.fbfold) { aShut[d.fbfold] = !aShut[d.fbfold]; try { localStorage.setItem('fb_ashut', JSON.stringify(aShut)); } catch (x) {} render(); return; }
      if (catClick(d)) return;
      if (d.fbedit) { editLink = d.fbedit; render(); var i = document.getElementById('fbUrl'); if (i) i.focus(); }
      else if (d.fbcancel) { editLink = false; render(); }
      else if (d.fbsave) {
        var who = d.fbsave === 'richard' ? 'richard' : d.fbsave === 'vinted' ? 'vinted' : 'debbie', key = who === 'richard' ? 'url2' : who === 'vinted' ? 'url3' : 'url';
        var u = document.getElementById('fbUrl').value.trim(), old = meta()[key];
        A.fbMeta = A.fbMeta || {}; A.fbMeta[key] = u; editLink = false; render(); // show it at once, save in the background
        call('fbLink', { url: u, who: who }).catch(function (er) { A.fbMeta[key] = old; render(); alertMsg(er.message); });
      } else if (d.fbreload) reload();
      else if (d.fbset) {
        var r = list().filter(function (x) { return x.id === d.id; })[0]; if (!r) return;
        var sel = document.querySelector('[data-fbpick="' + d.id + '"]'), cat = d.fbset === 'Added' && sel ? sel.value : '';
        var was = r.status, wasCat = r.cat; r.status = d.fbset; if (cat) r.cat = cat; render();
        call('fbSet', { id: d.id, status: d.fbset, cat: cat }).catch(function (er) { r.status = was; r.cat = wasCat; render(); alertMsg(er.message); });
      }
    };
    root.onchange = function (e) {
      var s = e.target.closest('[data-fbmove]'); if (!s || tab !== 'fb') return;
      var r = list().filter(function (x) { return x.id === s.dataset.fbmove; })[0]; if (!r) return;
      var was = r.cat; r.cat = s.value; render();
      call('fbCat', { id: r.id, cat: s.value }).catch(function (er) { r.cat = was; render(); alertMsg(er.message); });
    };
    root.onkeydown = function (e) {
      if (e.key !== 'Enter' || tab !== 'fb') return;
      if (e.target.id === 'fbCatNew') catClick({ fbcatadd: 1 });
      else if (e.target.id === 'fbCatName') catClick({ fbcatsave: catEdit });
    };
  }
  // Category edits show at once and save in the background (put back if the save fails).
  function catClick(d) {
    var cs = A.fbCats = A.fbCats || [], snap = JSON.stringify(cs), fbSnap = list().map(function (r) { return r.cat; });
    function undo(er) { A.fbCats = JSON.parse(snap); list().forEach(function (r, k) { r.cat = fbSnap[k]; }); render(); alertMsg(er.message); }
    if (d.fbcatadd) {
      var i = document.getElementById('fbCatNew'), nm = i ? i.value.trim() : ''; if (!nm) { if (i) i.focus(); return true; }
      var tmp = { id: 'tmp' + Date.now(), name: nm }; cs.push(tmp); render();
      call('fbCats', { op: 'add', name: nm }).then(function (o) { tmp.id = o.id; render(); }).catch(undo);
    } else if (d.fbcatren) { catEdit = d.fbcatren; catDel = ''; render(); var n = document.getElementById('fbCatName'); if (n) { n.focus(); n.select(); } }
    else if (d.fbcatcancel) { catEdit = ''; catDel = ''; render(); }
    else if (d.fbcatsave) {
      var c = catOf(d.fbcatsave), v = (document.getElementById('fbCatName') || {}).value || ''; v = v.trim(); if (!c || !v) return true;
      c.name = v; catEdit = ''; render();
      call('fbCats', { op: 'rename', id: c.id, name: v }).catch(undo);
    } else if (d.fbcatdel) { catDel = d.fbcatdel; catEdit = ''; render(); }
    else if (d.fbcatdelok) {
      var id = d.fbcatdelok, toEl = document.getElementById('fbCatTo'), rest = cs.filter(function (x) { return x.id !== id; }), to = toEl ? toEl.value : (rest[0] || {}).id;
      list().forEach(function (r) { if (r.cat === id) r.cat = to; }); A.fbCats = rest; catDel = ''; render();
      call('fbCats', { op: 'delete', id: id, moveTo: to }).catch(undo);
    } else if (d.fbcatmove) {
      var k = cs.map(function (x) { return x.id; }).indexOf(d.cid), j = d.fbcatmove === 'up' ? k - 1 : k + 1;
      if (k < 0 || j < 0 || j >= cs.length) return true;
      var t = cs[k]; cs[k] = cs[j]; cs[j] = t; render();
      call('fbCats', { op: d.fbcatmove, id: d.cid }).catch(undo);
    } else return false;
    return true;
  }
  function alertMsg(m) { var n = document.createElement('div'); n.className = 'card'; n.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:9999;background:#FCE3DF;color:#7A2219;font-weight:700;max-width:420px'; n.textContent = 'Not saved: ' + m; document.body.appendChild(n); setTimeout(function () { n.remove(); }, 6000); }

  /* For the check (Claude in Chrome / Claude Code), run from this admin page in Richard's Chrome:
     Fb.known() → listing numbers already imported or archived (no need to open those ads again)
     Fb.runImport({ seen: [...], details: {...}, complete: true }) → saves and returns the counts */
  /* Hand-off from the Facebook tab: the check opens admin.html?tab=fb#fbimport=<JSON> in the same tab
     (photo links can't leave Facebook any other way). Once signed in, it saves and shows the result. */
  // Dec 21: the chain Debbie's FB → your FB → Debbie's Vinted, with a big progress card on every hand-off
  // (it used to sit on "Opening the admin page…" for ~12 s, which looked finished) and a faster move to the next
  // step (no full reload in between). The admin tab that started it shows a banner while it runs (fb_chain).
  var STEP_NAME = { debbie: 'Debbie\'s Facebook page', richard: 'YOUR Facebook page', vinted: 'Debbie\'s Vinted closet' };
  function steps(start) {
    var m = meta(), all = start === 'vinted' ? ['vinted'] : ['debbie'].concat(m.url2 ? ['richard'] : [], m.url3 ? ['vinted'] : []);
    return all;
  }
  function chainSet(o) { try { if (o) localStorage.setItem('fb_chain', JSON.stringify(Object.assign({ at: Date.now() }, o))); else localStorage.removeItem('fb_chain'); } catch (e) {} }
  function chainGet() { try { var c = JSON.parse(localStorage.getItem('fb_chain') || 'null'); return c && Date.now() - c.at < 10 * 60000 ? c : null; } catch (e) { return null; } }
  function stepCard(html, color) {
    var el = document.getElementById('fbStepCard');
    if (!el) { el = document.createElement('div'); el.id = 'fbStepCard'; document.body.appendChild(el); }
    el.style.cssText = 'position:fixed;left:50%;top:90px;transform:translateX(-50%);z-index:99999;width:min(600px,92vw);max-height:80vh;overflow:auto;background:' + (color || '#1B3A6B') + ';color:#fff;border:4px solid #E3A946;border-radius:16px;padding:20px 24px;font:700 18px/1.45 system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.4)';
    el.innerHTML = html;
    return el;
  }
  var BTN = 'margin-top:14px;font:800 17px system-ui;padding:10px 22px;border-radius:999px;border:0;background:#E3A946;color:#1B3A6B;cursor:pointer';
  // Dec 21: one box for the whole check. It lists every step (done ✅ / now ⏳ / still to do ▫️) with what each
  // found, stays up, and only moves on to the next step when Richard clicks OK.
  function stepList(st, log, cur, curState) {
    return st.map(function (w, k) {
      var done = log.filter(function (x) { return x.who === w; })[0];
      var ic = done ? '✅' : w === cur ? (curState === 'error' ? '⚠️' : '⏳') : '▫️';
      var info = done ? ' — ' + done.added + ' new' + (done.changed ? ', ' + done.changed + ' changed' : '') + (done.listed != null ? ' (' + done.listed + (w === 'vinted' ? ' items' : ' ads') + ' checked)' : '') : w === cur && curState === 'saving' ? ' — saving…' : '';
      return '<div style="margin:4px 0;font-size:17px">' + ic + ' Step ' + (k + 1) + ': ' + STEP_NAME[w] + '<span style="font-weight:600">' + info + '</span></div>';
    }).join('');
  }
  function fromHash() {
    var m = location.hash.match(/^#fbimport=(.+)$/); if (!m) return;
    var data; try { data = JSON.parse(decodeURIComponent(m[1])); } catch (e) { window.fbImportResult = { error: 'Bad import data.' }; return; }
    try { history.replaceState(null, '', location.pathname + '?tab=fb'); } catch (e) {}
    var who = data.seller === 'richard' ? 'richard' : data.seller === 'vinted' ? 'vinted' : 'debbie';
    // Dec 21: an older bookmark doesn't send the missing-ads lookup: say so on every check, and say when it's current.
    var bm = who === 'vinted' ? '' : data.missing ? '<div style="font-size:15px;font-weight:600;margin-top:8px;color:#B8F0C8">✅ Your 📥 bookmark is up to date.</div>' : '<div style="font-size:15px;font-weight:700;margin-top:8px;color:#FFD98A">⚠️ This is the OLD 📥 bookmark. Drag the 📥 button from the More Items tab to your bookmarks bar again and delete the old one.</div>';
    window.__fbChainTab = true;
    var nx = null; try { nx = JSON.parse(localStorage.getItem('fb_next') || 'null'); } catch (e) {}
    var inChain = !!(nx && Date.now() - nx.at < 30 * 60000);
    var prev = chainGet(), log = inChain && prev && prev.log ? prev.log.filter(function (x) { return x.who !== who; }) : [];
    var st = inChain ? ['debbie', 'richard', 'vinted'] : [who];
    var head = '<div style="font:800 20px system-ui;color:#FFD98A;margin-bottom:8px">📥 Facebook + Vinted check</div>';
    stepCard(head + stepList(st, log, who, 'saving') + '<div style="font-size:15px;font-weight:600;margin-top:10px">Please wait, don\'t click anything yet.</div>');
    chainSet({ who: who, state: 'saving', i: st.indexOf(who) + 1, n: st.length, log: log });
    var tries = 0, t = setInterval(function () {
      if (!A) { if (++tries > 120) { clearInterval(t); window.fbImportResult = { error: 'Not signed in on this Chrome.' }; stepCard(head + '⚠️ Not saved: this Chrome isn\'t signed in to the admin page.<br><button style="' + BTN + '" onclick="this.parentNode.remove()">OK</button>', '#7A2219'); chainSet(null); } return; }
      clearInterval(t);
      if (inChain) { var real = steps('debbie'); if (real.indexOf(who) >= 0) st = real; }
      var i = st.indexOf(who), go = inChain && i >= 0 && i < st.length - 1 ? st[i + 1] : '';
      stepCard(head + stepList(st, log, who, 'saving') + '<div style="font-size:15px;font-weight:600;margin-top:10px">Please wait, don\'t click anything yet.</div>');
      window.fbImportResult = { running: true, who: who }; tab = 'fb'; render();
      call('fbImport', data).then(function (out) {
        out.who = who; log.push({ who: who, added: out.added || 0, changed: out.changed || 0, listed: out.listed });
        window.fbImportResult = out;
        if (go) {
          chainSet({ who: go, state: 'ready', i: i + 2, n: st.length, log: log });
          var el = stepCard(head + stepList(st, log, '', '') + bm +
            '<div style="margin-top:12px;color:#FFD98A">Next, step ' + (i + 2) + ': ' + STEP_NAME[go] + '.</div>' +
            '<div style="font-size:15px;font-weight:600;margin-top:4px">Click OK to open it. When ' + (go === 'vinted' ? 'her closet' : 'the listings') + ' show, click the 📥 Sale-site import bookmark again.</div>' +
            '<button id="fbGoNext" style="' + BTN + '">OK, go to step ' + (i + 2) + '</button>');
          el.querySelector('#fbGoNext').onclick = function () { this.textContent = 'Opening…'; this.disabled = true; chainSet({ who: go, state: 'waiting', i: i + 2, n: st.length, log: log }); check(nx.mode, go, true); };
        } else {
          try { localStorage.removeItem('fb_next'); } catch (e) {}
          chainSet({ who: who, state: 'done', i: st.length, n: st.length, log: log });
          // Dec 21: the check's own tab closes on OK; the admin tab that started it refreshes and shows this summary.
          var fin = stepCard(head + stepList(st, log, '', '') + bm + '<div style="margin-top:12px;color:#B8F0C8">🎉 All done. Your other admin tab is updated: new ads are there for you to Add or Archive.</div>' +
            '<button id="fbDoneOk" style="' + BTN + '">OK, close this tab</button>', '#1E6B45');
          fin.querySelector('#fbDoneOk').onclick = function () {
            try { window.close(); } catch (e) {}
            setTimeout(function () { var c = document.getElementById('fbStepCard'); if (c) c.remove(); }, 400); // if Chrome won't close it, just clear the box
          };
          reload().then(function () { tab = 'fb'; render(); });
        }
        tab = 'fb'; render();
      }).catch(function (er) {
        window.fbImportResult = { error: er.message }; chainSet(null);
        stepCard(head + stepList(st, log, who, 'error') + '<div style="margin-top:10px">⚠️ ' + STEP_NAME[who] + ' wasn\'t saved: ' + esc(er.message) + '</div><div style="font-size:15px;font-weight:600;margin-top:6px">Nothing was changed for this step. Tap Check again to start over.</div><button style="' + BTN + '" onclick="this.parentNode.remove()">OK</button>', '#7A2219');
      });
    }, 300);
  }
  // The admin tab that started the check: a banner while the other tab works through the steps.
  function chainBanner() {
    var c = chainGet(); if (!c || /#fbimport=/.test(location.hash) || document.getElementById('fbStepCard')) return '';
    if (c.state === 'done') return '<div class="fbres ok" style="font-size:17px">🎉 The last check finished: all ' + c.n + ' step' + (c.n === 1 ? ' is' : 's are') + ' saved.</div>';
    return '<div class="fbres run" style="font-size:17px;border:3px solid #E3A946">📥 A check is running in the other tab: <b>step ' + c.i + ' of ' + c.n + ', ' + esc(STEP_NAME[c.who] || '') + '</b>' +
      (c.state === 'saving' ? ' is being saved…' : c.state === 'ready' ? ' is next. Click OK in that tab to open it.' : '. Go to that tab and click the 📥 bookmark when the listings show.') + ' Don\'t tap Check again here unless you want to start over.</div>';
  }
  window.addEventListener('storage', function (e) {
    if (e.key !== 'fb_chain' || window.__fbChainTab || !A) return;
    var c = chainGet();
    if (c && c.state === 'done' && c.log) {
      // The starting tab: fetch the new ads and show the same summary box (it stays until OK).
      reload().then(function () {
        tab = 'fb'; render();
        var st = c.n === 1 ? [c.who] : ['debbie', 'richard', 'vinted'].filter(function (w) { return c.log.some(function (x) { return x.who === w; }); });
        stepCard('<div style="font:800 20px system-ui;color:#FFD98A;margin-bottom:8px">📥 Facebook + Vinted check</div>' + stepList(st, c.log, '', '') +
          '<div style="margin-top:12px;color:#B8F0C8">🎉 All done. New ads are on this page for you to Add or Archive.</div><button style="' + BTN + '" onclick="this.parentNode.remove()">OK</button>', '#1E6B45');
      });
    } else if (typeof tab !== 'undefined' && tab === 'fb' && !document.getElementById('fbStepCard')) render();
  });
  fromHash();
  function known() { return list().filter(function (r) { return r.who !== 'vinted'; }).map(function (r) { return String(r.id).replace(/^fb/, ''); }); }
  function runImport(data) { return call('fbImport', data).then(function (out) { return reload().then(function () { return out; }); }); }
  // Shared with the House list tab (houseadmin.js): the Categories box and its buttons.
  return { catBox: function () { css(); return catBox(list().filter(function (r) { return r.live === 'y' && r.status === 'Added'; })); }, catClick: catClick, view: view, wire: wire, known: known, runImport: runImport, url: function () { return meta().url; } };
})();
