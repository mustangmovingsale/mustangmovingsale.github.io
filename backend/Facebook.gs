/* Facebook Marketplace import, Google script side (Dec 19, 2026). This file sits after Code.gs and FbLogic.gs
   (a copy of the site's fb-logic.js) in the "Moving sale backend" project. It adds the Marketplace sheet to the
   tables Code.gs loads and saves, and copies Facebook photos into the sale's Drive folder (their links expire).
   Run fbSetup() once from the editor to make the sheet before deploying (again whenever a column is added). */
TABLES.Marketplace = ['id', 'url', 'title', 'price', 'photo', 'desc', 'status', 'live', 'firstSeen', 'lastSeen', 'goneAt', 'decidedAt', 'cat', 'item', 'fbs', 'who'];
KEYS.Marketplace = 'fb';
TIME_COLS.firstSeen = 1; TIME_COLS.lastSeen = 1; TIME_COLS.goneAt = 1; TIME_COLS.decidedAt = 1;

function fbSetup() {
  var ss = book(), name = 'Marketplace', sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  sh.getRange(1, 1, 1, TABLES[name].length).setValues([TABLES[name]]).setFontWeight('bold'); sh.setFrozenRows(1);
  sh.getRange('A:A').setNumberFormat('@'); // listing numbers stay text
  Logger.log('Marketplace sheet ready in ' + ss.getUrl());
}

// Dec 20: copies every photo of one import at once (fetchAll), instead of about 1 s per ad. Returns {fbLink: driveLink}.
Sale.fbCopyPhotos = function (list) {
  var out = {}, rs = UrlFetchApp.fetchAll(list.map(function (x) { return { url: String(x.u), muteHttpExceptions: true, followRedirects: true }; }));
  rs.forEach(function (r, k) {
    try {
      if (r.getResponseCode() !== 200) return;
      var blob = r.getBlob(), type = blob.getContentType() || ''; if (type.indexOf('image/') !== 0) return;
      var f = photoFolder().createFile(blob.setName('facebook-' + list[k].n + (type.indexOf('png') > 0 ? '.png' : '.jpg')));
      f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      out[list[k].u] = 'https://lh3.googleusercontent.com/d/' + f.getId();
    } catch (e) {}
  });
  return out;
};

Sale.fbCopyPhoto = function (url, n) {
  var r = UrlFetchApp.fetch(String(url), { muteHttpExceptions: true, followRedirects: true });
  if (r.getResponseCode() !== 200) return '';
  var blob = r.getBlob(), type = blob.getContentType() || '';
  if (type.indexOf('image/') !== 0) return '';
  var f = photoFolder().createFile(blob.setName('facebook-' + n + (type.indexOf('png') > 0 ? '.png' : '.jpg')));
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://lh3.googleusercontent.com/d/' + f.getId();
};
