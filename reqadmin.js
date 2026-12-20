/* Admin page "Requests" tab (Dec 20, 2026): what buyers told us they're looking for. Each request shows the
   buyer's contact info, their note and pictures, a status and a private note. Tying items to a request adds
   them to that buyer's favorites (Richard lets them know how to find them). New requests flag here and on the
   admin bar only; nothing is emailed. Uses globals from admin.html (A, call, reload, esc, when, itemOf, fmtPhone). */
var ReqAdmin = (function () {
  var filt = 'open';
  var OPEN = function (r) { return r.status !== 'Closed' && r.status !== "Don't have it"; };

  function list() { return (A && A.requests) || []; }
  function newCount(R) { return (R || list()).filter(function (r) { return r.status === 'New'; }).length; }
  function itemPick() {
    return '<datalist id="rqItems">' + A.items.filter(function (i) { return !i.copyOf && i.kind !== 'fixture' && i.status !== 'Sold'; })
      .map(function (i) { return '<option value="' + esc(i.id) + '">' + esc(i.name) + '</option>'; }).join('') + '</datalist>';
  }
  function card(r) {
    var c = r.contact || {}, sts = A.reqStatus || ['New', 'Checking', 'Have it', "Don't have it", 'Listed', 'Closed'];
    return '<div class="card rqc' + (r.status === 'New' ? ' rqnew' : '') + '">' +
      '<div class="row" style="justify-content:space-between;margin-top:0"><b style="font-size:18px">' + esc(c.name || 'Someone') + '</b><small style="font-weight:600;color:var(--ink2)">Sent ' + when(r.time) + '</small></div>' +
      '<div class="rqwho">' + [c.phone ? '📞 <a href="tel:' + esc(c.phone) + '">' + esc(fmtPhone(c.phone)) + '</a>' : '', c.email ? '✉️ <a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>' : '', c.bestTime ? '🕑 Best time: ' + esc(c.bestTime) : ''].filter(Boolean).join(' · ') + '</div>' +
      (r.text ? '<p class="rqtext">' + esc(r.text) + '</p>' : '') +
      (r.photos.length ? '<div class="prev">' + r.photos.map(function (u, k) { return '<a href="' + esc(u) + '" target="_blank" rel="noopener" title="Open their picture full size"><img src="' + esc(u) + '" alt="Their picture ' + (k + 1) + '" referrerpolicy="no-referrer"></a>'; }).join('') + '</div>' : '') +
      '<div class="row"><label style="flex-direction:row;align-items:center;gap:8px">Status <select data-rqst="' + esc(r.id) + '" title="Change this request\'s status (saves right away)">' +
      sts.map(function (s) { return '<option' + (s === r.status ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="rqlink"><b>Items tied to this request</b> <small>(each one is in their favorites)</small>' +
      (r.items.length ? '<div class="row">' + r.items.map(function (x) {
        return '<span class="rqi"><a href="admin.html?edit=' + encodeURIComponent(x.id) + '" title="Open this item">#' + esc(x.id) + ' ' + esc(x.name) + '</a> <small>' + esc(x.status) + '</small><button class="btn line bsm" data-rqun="' + esc(r.id) + '" data-it="' + esc(x.id) + '" title="Untie this item and take it out of their favorites">✕ Untie</button></span>';
      }).join('') + '</div>' : '<p class="small" style="margin:4px 0">None yet.</p>') +
      '<div class="row"><input id="rqa_' + esc(r.id) + '" list="rqItems" placeholder="Item numbers, like K4, LR3" style="flex:1;min-width:180px" title="Type or pick item numbers, separated by commas">' +
      '<button class="btn navy" data-rqadd="' + esc(r.id) + '" title="Tie these items to the request and add them to the buyer\'s favorites">Add to their favorites</button></div></div>' +
      '<div class="row"><input id="rqn_' + esc(r.id) + '" value="' + esc(r.adminNote) + '" placeholder="Private note (only you see this)" style="flex:1;min-width:180px">' +
      '<button class="btn line" data-rqnote="' + esc(r.id) + '" title="Save your private note">Save note</button></div>' +
      '<div class="err" id="rqe_' + esc(r.id) + '"></div></div>';
  }
  function view() {
    var R = list(), open = R.filter(OPEN), nw = newCount(R);
    var L = filt === 'new' ? R.filter(function (r) { return r.status === 'New'; }) : filt === 'open' ? open : R;
    return '<h2>🔍 Requests <span class="small">(' + R.length + ')</span></h2>' +
      '<p class="small" style="margin:0 0 10px">What buyers told us they\'re looking for. Tie items to a request to put them in that buyer\'s favorites, then let them know how to find them.</p>' +
      '<div class="filters"><button data-rqf="new" class="' + (filt === 'new' ? 'on' : '') + '" title="Requests you haven\'t worked on yet">New (' + nw + ')</button>' +
      '<button data-rqf="open" class="' + (filt === 'open' ? 'on' : '') + '" title="Everything not closed">Open (' + open.length + ')</button>' +
      '<button data-rqf="all" class="' + (filt === 'all' ? 'on' : '') + '" title="Every request">All (' + R.length + ')</button></div>' +
      itemPick() + (L.length ? L.map(card).join('') : '<div class="card"><p style="margin:0">No requests here.</p></div>');
  }
  function errOf(id, e) { var el = document.getElementById('rqe_' + id); if (el) el.textContent = e && e.message ? e.message : 'Could not save. Try again.'; }
  function wire() {
    document.querySelectorAll('[data-rqst]').forEach(function (s) {
      s.onchange = function () { var id = s.dataset.rqst; call('reqUpdate', { id: id, status: s.value }).then(reload).catch(function (e) { errOf(id, e); }); };
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
    if (d.rqf) { filt = d.rqf; render(); }
    else if (d.rqadd) {
      var inp = document.getElementById('rqa_' + d.rqadd), v = inp ? inp.value.split(/[\s,]+/).filter(Boolean) : [];
      if (!v.length) { errOf(d.rqadd, { message: 'Type at least one item number, like K4.' }); return; }
      call('reqLink', { id: d.rqadd, itemIds: v }).then(reload).catch(function (er) { errOf(d.rqadd, er); });
    }
    else if (d.rqun) call('reqUnlink', { id: d.rqun, itemId: d.it }).then(reload).catch(function (er) { errOf(d.rqun, er); });
    else if (d.rqnote) { var n = document.getElementById('rqn_' + d.rqnote); call('reqUpdate', { id: d.rqnote, adminNote: n ? n.value : '' }).then(reload).catch(function (er) { errOf(d.rqnote, er); }); }
  });
  return { view: view, wire: wire, newCount: newCount };
})();
