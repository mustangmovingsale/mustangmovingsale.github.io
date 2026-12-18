/* "✨ Edit picture with Gemini" (Dec 18). Free: uses the Gemini app you already use (Google's API has no free picture edits).
   1. Pick the photo and the instructions ("Isolate it from the background" is ready to go; that's the usual job).
   2. "Open in Gemini" copies the picture and the words, and opens Gemini in a window beside this one. Paste and send there.
   3. Copy Gemini's picture (right-click > Copy image) and paste it here, or drop the downloaded file.
   4. Before and after side by side: use it for the room cutout, replace the photo, or add it as a new view.
   Works on the admin page and, for a signed-in admin, on the sales site: point at any item picture and an
   "✨ Edit picture" button shows on it (cards, item pages, the full-screen viewer, lots, collections, the room floor).
   Uses esc (api.js). On the admin page also A, call, itemOf, reload, editing, editPhotos, CutQ; on the sales site V, load, AdminBar. */
var GEdit = (function () {
  function adm() { return typeof itemOf === 'function' && typeof CutQ !== 'undefined'; } // decided when used: admin.html defines itemOf after this file loads
  var ENV = {
    items: function () { return adm() ? (window.A ? A.items : []) : (window.V ? V.items : []); },
    call: function (a, args) { return adm() ? call(a, args) : Api.call(a, args, window.AdminBar ? AdminBar.pw() : ''); },
    after: function () { return adm() ? reload() : (typeof load === 'function' ? load() : Promise.resolve()); },
    admin: function () { return adm() ? !!window.A : !!(window.AdminBar && AdminBar.signedIn()); }
  };
  function itemById(id) { var L = ENV.items(); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  var dlg = null, it = null, pi = 0, mode = 'iso', words = '', result = null, msgT = '';
  var ISO = function (n) { return 'Isolate the ' + n + ' from its background. Keep the item exactly as it is: same shape, colors and details, nothing added or removed from it. Put it on a plain pure white background with nothing else in the picture, and keep the whole item in the frame.'; };

  function css() {
    if (document.getElementById('geCss')) return;
    var s = document.createElement('style'); s.id = 'geCss';
    s.textContent = '.gedlg{width:min(1100px,calc(100% - 24px));max-height:94vh;padding:0;border:0;border-radius:14px;color:#1F3A5F}.gedlg::backdrop{background:rgba(20,30,50,.5)}' +
      '.gedlg .hd{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 16px;background:#F8F0E0;position:sticky;top:0;z-index:2}.gedlg .bd{padding:14px 16px}' +
      '.ge-steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}.ge-step{border:1.5px solid #D9E2EE;border-radius:12px;padding:12px;background:#fff}' +
      '.ge-step h4{margin:0 0 8px;font-size:17px}.ge-num{display:inline-flex;width:26px;height:26px;border-radius:50%;background:#1F3A5F;color:#fff;align-items:center;justify-content:center;font-size:14px;margin-right:6px}' +
      '.ge-ths{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.ge-th{width:64px;height:64px;border:3px solid transparent;border-radius:8px;padding:0;overflow:hidden;background:#eee;cursor:pointer}.ge-th.on{border-color:#C9A24B}.ge-th img{width:100%;height:100%;object-fit:cover}' +
      '.ge-modes{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.ge-modes button.on{background:#1F3A5F;color:#fff}' +
      '.gedlg textarea{width:100%;min-height:96px;font:inherit;font-size:15px;color:#1F3A5F;border:1.5px solid #C8D3E2;border-radius:8px;padding:8px}' +
      '.ge-drop{border:2.5px dashed #9FB3CC;border-radius:12px;min-height:150px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;padding:12px;background:#F5F8FC}.ge-drop.over{border-color:#C9A24B;background:#FFF9EA}' +
      '.ge-cmp{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}.ge-cmp figure{margin:0;border:1.5px solid #D9E2EE;border-radius:12px;overflow:hidden;background:repeating-conic-gradient(#F1F1F1 0 25%,#fff 0 50%) 0 0/16px 16px}' +
      '.ge-cmp img{width:100%;height:min(280px,34vh);object-fit:contain;display:block}.ge-cmp figcaption{background:#1F3A5F;color:#fff;font-weight:700;padding:6px 10px;font-size:15px}' +
      '.ge-hover{position:fixed;z-index:9990;display:none;background:#C9A24B;color:#1F3A5F;border:2px solid #fff;font:700 15px Inter,sans-serif;padding:7px 12px;border-radius:999px;box-shadow:0 3px 10px rgba(0,0,0,.3);cursor:pointer}.ge-hover:hover{background:#E3B95B}' +
      '.ge-msg{font-weight:700;margin-top:8px}.ge-msg.err{color:#A3261A}.ge-msg.ok{color:#2E6B3F}';
    document.head.appendChild(s);
  }
  function ensure() {
    if (dlg) return; css();
    dlg = document.createElement('dialog'); dlg.className = 'gedlg'; document.body.appendChild(dlg);
    dlg.addEventListener('click', click);
    dlg.addEventListener('dragover', function (e) { var z = e.target.closest('.ge-drop'); if (z) { e.preventDefault(); z.classList.add('over'); } });
    dlg.addEventListener('dragleave', function (e) { var z = e.target.closest('.ge-drop'); if (z) z.classList.remove('over'); });
    dlg.addEventListener('drop', function (e) { var z = e.target.closest('.ge-drop'); if (!z) return; e.preventDefault(); z.classList.remove('over'); takeFiles(e.dataTransfer.files); });
    dlg.addEventListener('change', function (e) { if (e.target.id === 'geFile') takeFiles(e.target.files); });
    dlg.addEventListener('input', function (e) { if (e.target.id === 'geWords') words = e.target.value; });
    // Ctrl+V anywhere while the window is open brings in Gemini's picture.
    document.addEventListener('paste', function (e) {
      if (!dlg.open) return; var f = [].slice.call((e.clipboardData || {}).files || []);
      if (!f.length) { var its = [].slice.call((e.clipboardData || {}).items || []).filter(function (x) { return x.kind === 'file'; }).map(function (x) { return x.getAsFile(); }); f = its; }
      if (f.length) { e.preventDefault(); takeFiles(f); }
    });
  }
  function open(id, start) {
    ensure(); it = itemById(id); if (!it) return;
    pi = Math.max(0, Math.min(+start || 0, it.photos.length - 1)); mode = 'iso'; words = ISO(shortName(it.name)); result = null; msgT = '';
    draw(); dlg.showModal();
  }
  function shortName(n) { return String(n || 'item').replace(/^Sample:\s*/i, '').toLowerCase(); }
  function draw() {
    var p = it.photos[pi] || '';
    var h = '<div class="hd"><b>✨ Edit picture with Gemini: #' + esc(it.id) + ' ' + esc(it.name) + '</b><button class="btn line" data-gex="1">Close</button></div><div class="bd">';
    h += '<div class="ge-steps"><div class="ge-step"><h4><span class="ge-num">1</span>What should Gemini do?</h4>' +
      (it.photos.length > 1 ? '<span class="small">Photo to edit:</span><div class="ge-ths">' + it.photos.map(function (u, k) { return '<button class="ge-th' + (k === pi ? ' on' : '') + '" data-gepi="' + k + '" title="Use this photo"><img src="' + esc(u) + '" alt=""></button>'; }).join('') + '</div>' : '') +
      '<div class="ge-modes"><button class="btn line' + (mode === 'iso' ? ' on' : '') + '" data-gemode="iso">✂️ Isolate it from the background</button><button class="btn line' + (mode === 'own' ? ' on' : '') + '" data-gemode="own">✏️ My own instructions</button></div>' +
      '<textarea id="geWords" placeholder="Tell Gemini what to change, like: remove the cord on the left and brighten it">' + esc(words) + '</textarea>' +
      '<div class="row"><button class="btn navy" data-geopen="1">🚀 Open in Gemini (copies the picture and words)</button></div>' +
      '<p class="small" style="margin:4px 0 0">In Gemini: click the message box, press Ctrl+V, and send. If only the picture or only the words went in, use <button class="btn line" style="min-height:0;padding:2px 8px" data-gecopy="img">Copy picture</button> <button class="btn line" style="min-height:0;padding:2px 8px" data-gecopy="txt">Copy words</button></p></div>';
    h += '<div class="ge-step"><h4><span class="ge-num">2</span>Bring Gemini\'s picture back</h4>' +
      '<div class="ge-drop" id="geDrop"><b>In Gemini, right-click the new picture and choose “Copy image”.<br>Then press Ctrl+V here.</b><span class="small">Or drop the downloaded picture here, or</span><label class="btn line" style="cursor:pointer">📁 Choose the file<input type="file" id="geFile" accept="image/*" hidden></label></div></div></div>';
    if (result) {
      h += '<div class="ge-cmp"><figure><figcaption>Before (the photo now)</figcaption><img src="' + esc(p) + '" alt="Before"></figure><figure><figcaption>After (from Gemini)</figcaption><img src="' + esc(result.data) + '" alt="After"></figure></div>' +
        '<div class="row" style="margin-top:12px">' +
        (it.kind !== 'box' ? '<button class="btn green" data-gekeep="cut" title="Keep every photo as it is; make the item\'s cutout for the room from this picture">✂️ Use it for the room cutout</button>' : '') +
        '<button class="btn navy" data-gekeep="replace" title="Put this picture in place of the photo on the left">🔁 Replace this photo</button>' +
        '<button class="btn line" data-gekeep="add" title="Keep the photo on the left and add this one as another view">➕ Add as a new view</button>' +
        '<button class="btn line" data-geagain="1" title="Clear this picture and bring in another one">↺ Try again</button></div>';
    }
    h += '<div class="ge-msg' + (msgT && msgT.indexOf('!') === 0 ? ' err' : msgT ? ' ok' : '') + '" id="geMsg">' + esc(msgT.replace(/^!/, '')) + '</div></div>';
    dlg.innerHTML = h;
  }
  function say(t) { msgT = t || ''; var m = document.getElementById('geMsg'); if (m) { m.className = 'ge-msg' + (msgT.indexOf('!') === 0 ? ' err' : msgT ? ' ok' : ''); m.textContent = msgT.replace(/^!/, ''); } }

  // The photo as a PNG (the clipboard only takes PNG pictures).
  function pngBlob(url) {
    return new Promise(function (res, rej) {
      var im = new Image(); if (!/^data:|^blob:/.test(url)) im.crossOrigin = 'anonymous';
      im.onload = function () { var c = document.createElement('canvas'), s = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); try { c.toBlob(function (b) { b ? res(b) : rej(new Error('no picture')); }, 'image/png'); } catch (e) { rej(e); } };
      im.onerror = function () { rej(new Error('The photo could not be opened.')); }; im.src = url;
    });
  }
  function copy(what) {
    if (what === 'txt') return navigator.clipboard.writeText(words);
    return pngBlob(it.photos[pi]).then(function (b) {
      var o = { 'image/png': b }; if (what === 'both') o['text/plain'] = new Blob([words], { type: 'text/plain' });
      return navigator.clipboard.write([new ClipboardItem(o)]);
    });
  }
  function openGemini() {
    var w = Math.round(screen.availWidth / 2), x = screen.availLeft != null ? screen.availLeft + screen.availWidth - w : w;
    var win = window.open('https://gemini.google.com/app', 'ms_gemini', 'popup=yes,width=' + w + ',height=' + screen.availHeight + ',left=' + x + ',top=0');
    if (win) try { win.focus(); } catch (e) {}
    return win;
  }
  function click(e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
    if (d.gex) { dlg.close(); return; }
    if (d.gepi !== undefined) { pi = +d.gepi; draw(); return; }
    if (d.gemode) { mode = d.gemode; words = mode === 'iso' ? ISO(shortName(it.name)) : ''; draw(); if (mode === 'own') document.getElementById('geWords').focus(); return; }
    if (d.geopen) {
      if (!words.trim()) { say('!Please type what Gemini should do first.'); return; }
      var win = openGemini(); // open right away (inside the click), then fill the clipboard
      copy('both').then(function () { say('Copied the picture and the words. In the Gemini window: click the message box, press Ctrl+V, and send.'); },
        function () { return copy('txt').then(function () { say('!Copied the words. The picture couldn\'t be copied here: in Gemini, use + to add it, or right-click the photo above and Copy image.'); }); })
        .catch(function () { say('!Couldn\'t copy. Use Copy picture and Copy words.'); });
      if (!win) say('!Your browser blocked the Gemini window. Allow pop-ups for this site, then tap the button again.');
      return;
    }
    if (d.gecopy) { copy(d.gecopy).then(function () { say(d.gecopy === 'img' ? 'Picture copied. Press Ctrl+V in Gemini.' : 'Words copied. Press Ctrl+V in Gemini.'); }, function () { say('!That couldn\'t be copied in this browser.'); }); return; }
    if (d.geagain) { result = null; say(''); draw(); return; }
    if (d.gekeep) keep(d.gekeep, b);
  }
  function takeFiles(list) {
    var f = [].slice.call(list || []).filter(function (x) { return /^image\//.test(x.type); })[0];
    if (!f) { say('!That wasn\'t a picture. In Gemini, right-click the new picture and choose Copy image.'); return; }
    shrink(f).then(function (data) { result = { name: 'gemini-' + it.id + '.jpg', data: data }; msgT = 'Got it. Compare them below and choose what to do.'; draw(); });
  }
  function shrink(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var s = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s); var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.9)); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('That picture could not be opened.')); }; im.src = u;
    });
  }
  // The room cutout: on the admin page the background cutout queue does it; on the sales site it's made right here.
  function makeCut(id, url, local) {
    if (adm()) { CutQ.add([{ id: id, src: url, local: local }]); return Promise.resolve('The cutout is being made from this picture. The room shows it in a moment.'); }
    say('Making the cutout (the first time loads the free cutout tool, about 45 MB)…');
    var lib = window.Cutout ? Promise.resolve() : new Promise(function (res, rej) { var sc = document.createElement('script'); sc.src = 'cutout.js?v=3'; sc.onload = res; sc.onerror = function () { rej(new Error('The cutout tool could not load.')); }; document.head.appendChild(sc); });
    return lib.then(function () { return Cutout.auto(local); }).then(function (data) {
      return ENV.call('upload', { images: [{ name: 'cutout-' + id + (data.indexOf('image/webp') > 0 ? '.webp' : '.png'), data: data }] });
    }).then(function (u) { return ENV.call('updateItem', { id: id, cut: u.urls[0] }); }).then(function () { return 'The room cutout is made from this picture.'; });
  }
  function keep(how, btn) {
    btn.classList.add('is-busy'); btn.disabled = true;
    say(how === 'cut' ? 'Saving, then making the cutout…' : 'Saving…');
    var id = it.id, local = result.data;
    ENV.call('upload', { images: [result] }).then(function (u) {
      var url = u.urls[0];
      if (how === 'cut') return makeCut(id, url, local);
      var photos = it.photos.slice(), labels = it.labels.slice();
      while (labels.length < photos.length) labels.push('');
      if (how === 'replace') photos[pi] = url;
      else { photos.push(url); labels.push('Edited'); }
      return ENV.call('updateItem', { id: id, photos: photos, labels: labels }).then(function () {
        if (how === 'replace' && pi === 0 && it.kind !== 'box') return makeCut(id, url, local).then(function (m) { return 'Photo replaced. ' + m; }); // main photo changed: remake the cutout
        return how === 'replace' ? 'Photo replaced.' : 'Added as a new view.';
      });
    }).then(function (done) {
      return ENV.after().then(function () {
        it = itemById(id) || it;
        if (typeof editing !== 'undefined' && editing === id && it) { editPhotos = it.photos.map(function (u, k) { return { url: u, label: it.labels[k] || '' }; }); if (typeof drawEditPhotos === 'function' && document.getElementById('e_prev')) drawEditPhotos(); }
        result = null; msgT = done + ' Want another change? Start again at step 1, or Close.'; draw();
      });
    }).catch(function (e) { btn.classList.remove('is-busy'); btn.disabled = false; say('!' + e.message); });
  }
  /* ---------- "✨ Edit picture" on any item picture (admins only) ---------- */
  var hb = null, hImg = null, hT = null;
  function norm(u) { u = String(u || ''); if (u.indexOf('data:') === 0) return u; try { u = new URL(u, location.href).href; } catch (e) {} try { u = decodeURIComponent(u); } catch (e) {} return u.replace(/[?#].*$/, ''); }
  function findPic(src) {
    var n = norm(src); if (!n) return null; var L = ENV.items(), boxHit = null;
    for (var i = 0; i < L.length; i++) {
      var x = L[i], hit = null; if (!x.photos || !x.photos.length) continue;
      for (var k = 0; k < x.photos.length && !hit; k++) if (norm(x.photos[k]) === n) hit = { id: x.id, k: k };
      if (!hit && x.cut && norm(x.cut) === n) hit = { id: x.id, k: 0 };
      if (hit && x.kind !== 'box') return hit; // a lot box reuses its pieces' pictures: edit the piece's own
      if (hit && !boxHit) boxHit = hit;
    }
    return boxHit;
  }
  function hideBtn() { if (hb) hb.style.display = 'none'; hImg = null; }
  function place(img, hit) {
    if (!hb) {
      css(); hb = document.createElement('button'); hb.type = 'button'; hb.className = 'ge-hover';
      hb.title = 'Have Gemini edit this picture (like isolating it from the background), free in the Gemini app';
      hb.addEventListener('mouseenter', function () { clearTimeout(hT); });
      hb.addEventListener('mouseleave', function () { hT = setTimeout(hideBtn, 250); });
      hb.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var d = hb.dataset; hideBtn(); open(d.id, +d.k); }, true);
    }
    var host = img.closest('dialog[open]') || document.body; if (hb.parentNode !== host) host.appendChild(hb);
    var r = img.getBoundingClientRect();
    hb.textContent = '✨ Edit picture'; hb.dataset.id = hit.id; hb.dataset.k = hit.k;
    hb.style.display = 'block'; hb.style.top = Math.max(4, r.top + 6) + 'px'; hb.style.left = Math.max(4, Math.min(innerWidth - hb.offsetWidth - 6, r.right - hb.offsetWidth - 6)) + 'px';
    hImg = img;
  }
  function watch() {
    css();
    document.addEventListener('mouseover', function (e) {
      var img = e.target.closest && e.target.closest('img'); if (!img || img === hImg) return;
      if ((dlg && dlg.contains(img)) || !ENV.admin()) return;
      var r = img.getBoundingClientRect(); if (r.width < 48 || r.height < 48) return;
      var hit = findPic(img.currentSrc || img.src); if (!hit) return;
      clearTimeout(hT); place(img, hit);
    });
    document.addEventListener('mouseout', function (e) { if (hImg && e.target === hImg && e.relatedTarget !== hb) { clearTimeout(hT); hT = setTimeout(hideBtn, 250); } });
    addEventListener('scroll', function () { // keep the button on its picture while the page moves
      if (!hImg || !hb || hb.style.display === 'none') return;
      var r = hImg.getBoundingClientRect(); if (!hImg.isConnected || r.bottom < 0 || r.top > innerHeight) return hideBtn();
      hb.style.top = Math.max(4, r.top + 6) + 'px'; hb.style.left = Math.max(4, Math.min(innerWidth - hb.offsetWidth - 6, r.right - hb.offsetWidth - 6)) + 'px';
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  return { open: open };
})();
