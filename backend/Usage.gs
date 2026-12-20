/* Visits tracking + Who's who columns, Google script side (Dec 20, 2026), modeled on the Mazatlán Dashboard's
   usage.gs. This file sits after Code.gs, Logic.gs, FbLogic.gs, Facebook.gs and Requests.gs in the
   "Moving sale backend" project.
   - Visits: one row per visit in its own sheet (not one of the sale tables, so the sale stays fast). The page
     sends the visit 10 s after opening and whenever it is hidden or closed (same VisitId = same row, updated).
     Never recorded: devices signed in as admin (the page doesn't send), test copies and automated browsers.
     Visits older than 90 days roll into VisitsMonthly totals.
   - Who's who: extra Buyers columns (best time, devices, extra phones/emails, your name and note, merged).
   Run visSetup() once from the editor before deploying (again whenever a column is added). */
var VIS_KEEP_DAYS = 90, VIS_TZ = 'America/Chicago';
var VIS_COLS = ['VisitId', 'Date', 'DeviceId', 'Device', 'Lang', 'Page', 'Start', 'End', 'Minutes', 'Sections', 'Actions', 'Times', 'Items', 'ItemTimes', 'Searches', 'Events'];
var VIS_MCOLS = ['Month', 'DeviceId', 'Visits', 'Minutes', 'Days'];
['bestTime', 'devices', 'phones', 'emails', 'alias', 'note', 'merged'].forEach(function (c) { if (TABLES.Buyers.indexOf(c) < 0) TABLES.Buyers.push(c); });

function visSetup() {
  var ss = book();
  [['Visits', VIS_COLS], ['VisitsMonthly', VIS_MCOLS], ['Buyers', TABLES.Buyers]].forEach(function (t) {
    var sh = ss.getSheetByName(t[0]) || ss.insertSheet(t[0]);
    sh.getRange(1, 1, 1, t[1].length).setValues([t[1]]).setFontWeight('bold'); sh.setFrozenRows(1);
  });
  Logger.log('Visits sheets and Buyers columns ready in ' + ss.getUrl());
}
function visSheet_(name) { return book().getSheetByName(name); }

// Counts sent by the page: { key: number }, short keys only.
function visCounts_(o, maxKeys) {
  var out = {}, n = 0;
  if (!o || typeof o !== 'object') return out;
  Object.keys(o).forEach(function (k) {
    if (n >= (maxKeys || 80) || !/^[A-Za-z0-9:._-]{1,40}$/.test(k)) return;  // Dec 20: longer keys (sites like away:cloud.clz.com), more of them
    var v = Math.max(0, Math.min(99999, Math.round((Number(o[k]) || 0) * 10) / 10));
    if (v) { out[k] = v; n++; }
  });
  return out;
}

// Dec 20: step-by-step timeline [[seconds, text], …] (TRACK EVERYTHING), capped at 400 steps.
function visEvents_(a) {
  return (Array.isArray(a) ? a : []).slice(0, 400).map(function (e) {
    return Array.isArray(e) ? [Math.max(0, Math.min(999999, Math.round(Number(e[0]) || 0))), String(e[1] || '').replace(/[\r\n]/g, ' ').slice(0, 70)] : null;
  }).filter(function (e) { return e && e[1]; });
}
/** From the page: v = { id, dev, st, en, sec, act, tm, it, itm, q, ev, dv, os, lang, pg } */
function visLog(v) {
  v = v || {};
  var id = String(v.id || ''), dev = String(v.dev || '').replace(/[^a-z0-9]/gi, '').slice(0, 40);
  if (!/^v[a-z0-9]{8,30}$/.test(id) || !dev) return { ok: false };
  var now = Date.now(), st = Number(v.st) || now, en = Number(v.en) || now;
  if (st > now + 60000 || st < now - 2 * 86400000) st = now;
  en = Math.min(Math.max(en, st), now + 60000);
  var q = (Array.isArray(v.q) ? v.q : []).map(function (x) { return String(x).replace(/[\r\n]/g, ' ').slice(0, 60); }).filter(String).slice(0, 15);
  var device = (v.dv === 'phone' ? 'phone' : 'computer') + (v.os ? ' · ' + String(v.os).replace(/[^A-Za-z ]/g, '').slice(0, 12) : '');
  var row = [id, Utilities.formatDate(new Date(st), VIS_TZ, 'yyyy-MM-dd'), dev, device, v.lang === 'es' ? 'es' : 'en', String(v.pg || '').replace(/[^a-z]/gi, '').slice(0, 12),
    new Date(st), new Date(en), Math.round((en - st) / 6000) / 10,
    JSON.stringify(visCounts_(v.sec)), JSON.stringify(visCounts_(v.act, 150)), JSON.stringify(visCounts_(v.tm)),
    JSON.stringify(visCounts_(v.it, 150)), JSON.stringify(visCounts_(v.itm, 150)), JSON.stringify(q), JSON.stringify(visEvents_(v.ev))];
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = visSheet_('Visits'); if (!sh) return { ok: false };
    if (String(sh.getRange(1, VIS_COLS.length).getValue()) !== VIS_COLS[VIS_COLS.length - 1]) sh.getRange(1, 1, 1, VIS_COLS.length).setValues([VIS_COLS]).setFontWeight('bold'); // new Events column header
    var r = visFind_(sh, id);
    if (r) sh.getRange(r, 1, 1, row.length).setValues([row]);
    else { sh.appendRow(row); CacheService.getScriptCache().put('visRow_' + id, String(sh.getLastRow()), 21600); }
  } finally { lock.releaseLock(); }
  return { ok: true };
}
function visFind_(sh, id) {
  var c = CacheService.getScriptCache(), r = Number(c.get('visRow_' + id) || 0);
  if (r > 1 && r <= sh.getLastRow() && String(sh.getRange(r, 1).getValue()) === id) return r;
  var f = sh.getRange('A:A').createTextFinder(id).matchEntireCell(true).findNext();
  r = f ? f.getRow() : 0;
  if (r) c.put('visRow_' + id, String(r), 21600);
  return r;
}
function visJson_(s) { try { return JSON.parse(s || '{}'); } catch (e) { return {}; } }

/** Admin only: visits of the last `days` days (max 90), monthly totals, and who each device belongs to. */
function visAdmin(a) {
  visTrim_();
  var days = Math.max(1, Math.min(VIS_KEEP_DAYS, Number(a && a.days) || 30)), from = Date.now() - days * 86400000;
  var sh = visSheet_('Visits'), n = sh ? sh.getLastRow() : 0;
  var t = n > 1 ? sh.getRange(2, 1, n - 1, VIS_COLS.length).getValues() : [], visits = [];
  t.forEach(function (r) {
    var st = r[6] instanceof Date ? r[6].getTime() : 0; if (!st || st < from) return;
    var en = r[7] instanceof Date ? r[7].getTime() : st;
    visits.push([st, en, String(r[2]), String(r[3]), String(r[4]), String(r[5]), visJson_(r[9]), visJson_(r[10]), visJson_(r[11]), visJson_(r[12]), visJson_(r[13]), (function () { try { return JSON.parse(r[14] || '[]'); } catch (e) { return []; } })(), (function () { try { return JSON.parse(r[15] || '[]'); } catch (e) { return []; } })()]);
  });
  var ms = visSheet_('VisitsMonthly'), mn = ms ? ms.getLastRow() : 0;
  var monthly = mn > 1 ? ms.getRange(2, 1, mn - 1, VIS_MCOLS.length).getValues().map(function (r) { return [String(r[0]), String(r[1]), Number(r[2]) || 0, Number(r[3]) || 0, Number(r[4]) || 0]; }) : [];
  // device -> person (from what buyers sent), plus item names for the "most looked at" lists
  var db = load(), owner = {}, names = {};
  db.contacts.forEach(function (c) { if (c.merged) return; String(c.devices || '').split(',').filter(String).forEach(function (d) { owner[d] = c.id; }); });
  db.items.forEach(function (i) { names[i.id] = i.name; });
  return { ok: true, days: days, visits: visits, monthly: monthly, owner: owner, itemNames: names };
}

/* Visits older than 90 days -> VisitsMonthly totals, then removed (checked at most every 6 hours). */
function visTrim_() {
  var c = CacheService.getScriptCache(); if (c.get('visTrim')) return; c.put('visTrim', '1', 21600);
  var sh = visSheet_('Visits'), n = sh ? sh.getLastRow() : 0; if (n < 2) return;
  var rows = sh.getRange(2, 1, n - 1, VIS_COLS.length).getValues(), cut = Date.now() - VIS_KEEP_DAYS * 86400000, old = 0;
  while (old < rows.length && rows[old][6] instanceof Date && rows[old][6].getTime() < cut) old++;
  if (!old) return;
  var agg = {}, dd = {};
  rows.slice(0, old).forEach(function (r) {
    var dt = r[1] instanceof Date ? Utilities.formatDate(r[1], VIS_TZ, 'yyyy-MM-dd') : String(r[1]), mo = dt.slice(0, 7), k = mo + '|' + r[2];
    var x = agg[k] || (agg[k] = [mo, String(r[2]), 0, 0, 0]); x[2]++; x[3] += Number(r[8]) || 0;
    if (!dd[k + '|' + dt]) { dd[k + '|' + dt] = 1; x[4]++; }
  });
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ms = visSheet_('VisitsMonthly'), add = Object.keys(agg).map(function (k) { return agg[k]; });
    if (add.length) ms.getRange(ms.getLastRow() + 1, 1, add.length, VIS_MCOLS.length).setValues(add);
    sh.deleteRows(2, old);
  } finally { lock.releaseLock(); }
}

// Route the two new calls before the sale's own handler (no change to Code.gs).
var visRunBase_ = run;
run = function (req) {
  var action = String((req && req.action) || '');
  try {
    if (action === 'visit') return visLog((req.args) || {});
    if (action === 'usage') { checkPass(req.pass); return visAdmin(req.args || {}); }
  } catch (e) { return { error: e && e.user ? e.message : String(e && e.message || e) }; }
  return visRunBase_(req);
};
