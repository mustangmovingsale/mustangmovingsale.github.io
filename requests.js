/* "Looking for something?" (Dec 20, 2026). Buyers tell us what they're after, since most of what we're selling
   isn't listed yet: contact info, a free note, and up to 3 pictures. It flags on the admin page only (no emails).
   Their requests show under "My offers and favorites" (phone: My offers), looked up by phone or email.
   Uses the sale page's dialog helpers (openDlg, contactFields, readContact, val, busy, fail, done). */
var Req = (function () {
  var pics = [];

  // Shrink a picture on the buyer's device before sending (long side 1280 px, JPEG).
  function shrink(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          var k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas');
          c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
          var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.8));
        };
        im.onerror = function () { rej(new Error('That picture could not be read. Try a JPG or PNG.')); };
        im.src = fr.result;
      };
      fr.onerror = function () { rej(new Error('That picture could not be read.')); };
      fr.readAsDataURL(file);
    });
  }
  function drawPics() {
    var box = document.getElementById('rqPics'); if (!box) return;
    box.innerHTML = pics.map(function (u, k) {
      return '<span class="rq-pic"><img src="' + u + '" alt="Your picture ' + (k + 1) + '"><button type="button" data-rqdel="' + k + '" title="Remove this picture" aria-label="Remove picture ' + (k + 1) + '">✕</button></span>';
    }).join('') + (pics.length < 3 ? '<label class="btn line rq-add" title="Add a picture of what you are looking for (up to 3)">📷 Add a picture <small>(' + pics.length + ' of 3)</small><input type="file" accept="image/*" multiple id="rqFile" hidden></label>' : '');
    var f = document.getElementById('rqFile');
    if (f) f.onchange = function () {
      var files = [].slice.call(f.files || []).slice(0, 3 - pics.length), err = document.getElementById('dErr');
      if (err) err.textContent = '';
      Promise.all(files.map(shrink)).then(function (L) { pics = pics.concat(L).slice(0, 3); drawPics(); }).catch(function (e) { if (err) err.textContent = e.message; });
    };
  }
  function open(q) {
    pics = [];
    var sh = document.getElementById('sheet'); if (sh && sh.open) sh.close();
    openDlg('Looking for something?',
      '<p style="margin:0">We\'ve only listed a small part of what we\'re selling. Tell us what you\'re after and we\'ll check. If we have it, we\'ll add it to your favorites and let you know.</p>' +
      contactFields(true) +
      '<label>What are you looking for?<textarea id="rqText" maxlength="2000" placeholder="Like a riding mower, a china set, or Spider-Man comics from the 1990s">' + (q ? esc(q) : '') + '</textarea></label>' +
      '<div class="rq-pics" id="rqPics"></div><div class="err" id="dErr"></div>',
      '<button class="btn line" data-close>Cancel</button><button class="btn navy" id="go">Send it to us</button>');
    drawPics();
    document.getElementById('go').onclick = function () {
      busy(true);
      Api.call('request', { text: val('rqText'), photos: pics, contact: readContact() })
        .then(function () { pics = []; done('Got it! We\'ll look through what we have. You can check on it any time under "My offers and favorites".'); })
        .catch(fail);
    };
  }
  // The buyer's own requests, for the "My offers and favorites" window.
  function mine(L) {
    if (!L || !L.length) return '';
    return '<h3 style="font-size:18px;margin-top:10px">What you asked us to look for</h3>' + L.map(function (r) {
      var st = r.status === 'New' || r.status === 'Checking' ? 'We\'re looking' : r.status === 'Listed' ? 'Found it: added to your favorites' : r.status === 'Have it' ? 'We have it' : r.status === "Don't have it" ? 'Sorry, we don\'t have it' : 'Closed';
      return '<div class="brow" style="flex-wrap:wrap"><span><b>' + esc(r.text || 'Pictures only') + '</b>' + (r.photos.length ? ' · 📷 ' + r.photos.length : '') +
        '<br><small>' + esc(st) + ' · sent ' + Sale.fmt(r.time) + '</small>' +
        (r.items.length ? '<br><small>' + r.items.map(function (x) { return esc(x.name) + ' #' + esc(x.id); }).join(', ') + '</small>' : '') + '</span></div>';
    }).join('');
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.rqopen !== undefined) { e.preventDefault(); open(b.dataset.rqopen || ''); }
    else if (b.dataset.rqdel !== undefined) { pics.splice(+b.dataset.rqdel, 1); drawPics(); }
  });
  return { open: open, mine: mine };
})();
