/* Dec 19: "🪧 Edit sign" for a display stand's brass plaque, from anywhere its picture shows (admins only).
   Opened by the hover buttons in gemedit.js. Shows the change at once and saves in the background.
   Works on the sales site (V, render, AdminBar) and the admin page (A, render, PW). */
var Sign = (function () {
  function adm() { return typeof itemOf === 'function' && typeof CutQ !== 'undefined'; }
  function items() { return adm() ? (window.A ? A.items : []) : (window.V ? V.items : []); }
  function pw() { return adm() ? PW : (window.AdminBar ? AdminBar.pw() : ''); }
  function byId(id) { var L = items(); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  function isStand(it) { return !!(it && it.dsp && window.Displays && Displays.frameOf(it.dsp).style === 'stand'); }
  function h(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var dlg = null, cur = null;
  function ensure() {
    if (dlg) return;
    var st = document.createElement('style');
    st.textContent = '#signDlg{border:0;border-radius:16px;padding:0;width:min(520px,94vw);box-shadow:0 20px 60px rgba(0,0,0,.35);font-family:Inter,sans-serif;color:#1F3A5F}' +
      '#signDlg::backdrop{background:rgba(20,30,50,.45)}#signDlg .sg-in{padding:18px 20px}#signDlg h3{margin:0 0 10px;font-size:20px}' +
      '#signDlg label{display:block;font-weight:700;font-size:15px;margin:10px 0 4px}#signDlg input,#signDlg select{width:100%;box-sizing:border-box;min-height:44px;font-size:17px;padding:6px 10px;border:1.5px solid #C9D3E1;border-radius:10px;color:#1F3A5F}' +
      '#signDlg .sg-prev{position:relative;width:100%;max-width:360px;margin:12px auto 0;aspect-ratio:.615;max-height:300px;overflow:hidden}' +
      '#signDlg .sg-prev .sg-crop{position:absolute;left:0;right:0;top:0;aspect-ratio:.615}#signDlg .sg-prev img,#signDlg .sg-prev .dsp-svg{position:absolute;inset:0;width:100%;height:100%}' +
      '#signDlg .sg-ft{display:flex;gap:8px;justify-content:flex-end;padding:12px 20px;border-top:1px solid #E3E8EF}#signDlg .sg-ft button{min-height:44px;padding:8px 16px;border-radius:10px;font:700 16px Inter,sans-serif;cursor:pointer}' +
      '#signDlg .sg-save{background:#1F3A5F;color:#fff;border:0}#signDlg .sg-x{background:#fff;color:#1F3A5F;border:2px solid #1F3A5F}#signDlg .sg-err{color:#A3261B;font-weight:700;margin-top:8px}';
    document.head.appendChild(st);
    dlg = document.createElement('dialog'); dlg.id = 'signDlg'; document.body.appendChild(dlg);
    dlg.addEventListener('input', preview); dlg.addEventListener('change', preview);
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || e.target.closest('.sg-x')) dlg.close();
      else if (e.target.closest('.sg-save')) save();
    });
    dlg.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'sgText') { e.preventDefault(); save(); } });
  }
  function now() { return Object.assign({}, cur.dsp, { t: document.getElementById('sgText').value.trim(), font: document.getElementById('sgFont').value }); }
  function preview() { var d = now(); document.getElementById('sgPrev').innerHTML = '<div class="sg-crop"><img src="' + h(Displays.frameOf(d).src) + '" alt="">' + Displays.svg(d) + '</div>'; }
  function open(id) {
    var it = byId(id); if (!isStand(it)) return;
    ensure(); cur = it;
    dlg.innerHTML = '<div class="sg-in"><h3>🪧 Sign on the ' + h(it.name) + '</h3>' +
      '<label for="sgText">What the plaque says (leave blank for none)</label><input id="sgText" maxlength="40" value="' + h(it.dsp.t || '') + '" placeholder="Collector\'s Picks">' +
      '<label for="sgFont">Font</label><select id="sgFont">' + Displays.SIGN_FONTS.map(function (f) { return '<option value="' + f.id + '"' + ((it.dsp.font || 'bangers') === f.id ? ' selected' : '') + ' style="font-family:' + h(f.css) + ';font-size:18px">' + h(f.name) + '</option>'; }).join('') + '</select>' +
      '<div class="sg-prev" id="sgPrev"></div><div class="sg-err" id="sgErr"></div></div>' +
      '<div class="sg-ft"><button type="button" class="sg-x">Cancel</button><button type="button" class="sg-save">Save the sign</button></div>';
    preview(); dlg.showModal(); setTimeout(function () { var t = document.getElementById('sgText'); t.focus(); t.select(); }, 30);
  }
  // Show it right away everywhere, then save in the background.
  function save() {
    var it = cur, d = now(), old = it.dsp;
    it.dsp = d; dlg.close(); redraw(it.id);
    Api.quiet('updateItem', { id: it.id, dsp: d }, pw()).catch(function (e) {
      it.dsp = old; redraw(it.id);
      alert('The sign could not be saved: ' + (e && e.message || 'please try again.'));
    });
  }
  function redraw(id) {
    if (typeof render === 'function') try { render(); } catch (e) {}
    var z = document.getElementById('sfZoom');
    if (!adm() && z && z.classList.contains('on') && window.Floor && Floor.openUnit) Floor.openUnit(id);
    // Any other copy of the stand still on screen (e.g. the admin's arranging view) picks up the new sign.
    document.querySelectorAll('[data-sf="' + id + '"] > .dsp-svg, [data-unit="' + id + '"] > .dsp-svg').forEach(function (s) { s.outerHTML = Displays.svg(byId(id).dsp); });
  }
  return { open: open, isStand: function (id) { return isStand(byId(id)); } };
})();
