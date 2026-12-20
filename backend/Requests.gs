/* "Looking for something?" requests, Google script side (Dec 20, 2026). This file sits after Code.gs and Logic.gs
   (the copy of the site's logic.js) in the "Moving sale backend" project. It adds the Requests sheet to the tables
   Code.gs loads and saves, lets buyers send a request without the admin password, and saves their pictures
   (up to 3) into the sale's Drive folder. Requests never go in the Activity log, so nothing about them is emailed.
   Run reqSetup() once from the editor to make the sheet before deploying (again whenever a column is added). */
TABLES.Requests = ['id', 'time', 'contactId', 'text', 'photos', 'status', 'items', 'adminNote', 'updated'];
KEYS.Requests = 'requests';
TIME_COLS.time = 1; TIME_COLS.updated = 1;
PUBLIC.request = 1;

function reqSetup() {
  var ss = book(), name = 'Requests', sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  sh.getRange(1, 1, 1, TABLES[name].length).setValues([TABLES[name]]).setFontWeight('bold'); sh.setFrozenRows(1);
  Logger.log('Requests sheet ready in ' + ss.getUrl());
}

// Buyers' pictures arrive as small JPEGs (data: links, shrunk on their device). Each is saved to Drive and
// replaced with its Drive link before the shared rules store the request.
(function () {
  var base = Sale.buyerActions.request;
  Sale.buyerActions.request = function (db, a, now) {
    var list = (Array.isArray(a.photos) ? a.photos : []).slice(0, 3), out = [];
    list.forEach(function (d, k) {
      var m = /^data:(image\/(jpeg|png|webp));base64,(.+)$/.exec(String(d || ''));
      if (!m || m[3].length > 2000000) return; // about 1.5 MB at most each
      var blob = Utilities.newBlob(Utilities.base64Decode(m[3]), m[1], 'request-' + now + '-' + (k + 1) + (m[2] === 'png' ? '.png' : m[2] === 'webp' ? '.webp' : '.jpg'));
      var f = photoFolder().createFile(blob);
      f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      out.push('https://lh3.googleusercontent.com/d/' + f.getId());
    });
    a.photos = out;
    return base(db, a, now);
  };
})();
