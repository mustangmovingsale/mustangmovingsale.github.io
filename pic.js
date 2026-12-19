/* Pictures before upload (Dec 19): turned upright by the browser and shrunk to fit max px.
   A picture with see-through parts (an item already cut out, e.g. from Gemini) keeps them: it's saved as WebP/PNG,
   never flattened onto white, and alpha = true tells the caller it can be used as the room cutout as is. */
var Pic = (function () {
  function hasAlpha(g, w, h) {
    var d = g.getImageData(0, 0, w, h).data, step = Math.max(4, Math.floor(d.length / 4 / 60000)) * 4;
    for (var k = 3; k < d.length; k += step) if (d[k] < 250) return true;
    return false;
  }
  function prep(file, max) {
    max = max || 1600;
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
        var g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        var base = String(file.name || 'picture').replace(/\.[^.]+$/, ''), alpha = hasAlpha(g, c.width, c.height), data;
        if (alpha) { data = c.toDataURL('image/webp', 0.9); if (data.indexOf('data:image/webp') !== 0) data = c.toDataURL('image/png'); }
        else data = c.toDataURL('image/jpeg', 0.88);
        res({ name: base + ext(data), data: data, alpha: alpha });
      };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('That picture could not be opened.')); };
      im.src = u;
    });
  }
  function ext(data) { return data.indexOf('image/webp') > 0 ? '.webp' : data.indexOf('image/png') > 0 ? '.png' : '.jpg'; }
  return { prep: prep, ext: ext };
})();
