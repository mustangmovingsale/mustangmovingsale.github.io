/* Site search with hidden search words (Dec 24, 2026). One matcher for the front page, both list pages and the phone.
   Finder.split(list, query, describe) gives { exact, related }:
     exact   = the item has every word typed (its own text, its hidden words, or its Vintage tick)
     related = a word group below ties the words to the item ("china cabinet" finds the hutch)
   Buyers never see these words on the page, but this file is public: nothing private here.
   RULES: [items whose NAME has this, words buyers may type]. New items join by their name, Facebook and Vinted included.
   START: vintage ticks and extra words for items already listed, until changed on the admin page (item fields vint, kw). */
var Finder = (function () {
  var RULES = [
    [/hutch|china cabinet|curio/, 'china cabinet|china hutch|hutch|curio cabinet|curio|display cabinet|buffet|sideboard|dining room|dining|furniture|cabinet'],
    [/entertainment (center|system)/, 'tv stand|tv cabinet|tv console|television|tv|media console|media center|wall unit|entertainment center|cabinet|furniture|living room furniture'],
    [/cedar.*chest|hope chest/, 'hope chest|cedar chest|trunk|keepsake box|blanket chest|jewelry box|wooden box'],
    [/school desk/, 'desk|chair|student desk|school|furniture|kids furniture'],
    [/wine cooler/, 'wine fridge|wine refrigerator|wine rack|refrigerator|fridge|appliance|bar'],
    [/stoneware|dishware|dishes/, 'plate|bowl|mug|dinnerware|dish set|dish|dishware|tableware|china|grape|wine decor|kitchen'],
    [/salad bowl/, 'bowl|wooden bowl|serving bowl|tableware|kitchen|wood'],
    [/serving set|\bewer\b/, 'pitcher|jug|goblet|platter|tray|tableware|serveware|wine decor'],
    [/pewter|locomotives|myth magic/, 'pewter|metal figurine|figurine|miniature|statue|collectible|metal'],
    [/serving set|pewter ewer/, 'pewter|tankard|colonial|metal'],
    [/locomotive/, 'train|railroad|railway|steam engine|steam train|model train|franklin mint'],
    [/myth magic/, 'wizard|dragon|castle|fantasy|sorcerer|magic|merlin|medieval|tudor mint'],
    [/coin|medallion/, 'coin|medal|token|patriotic|american history|constitution|collectible'],
    [/stained glass/, 'suncatcher|sun catcher|window hanging|window panel|leaded glass|glass art|glass panel|wall art'],
    [/jesus|angel(?!o)|praying|faith/, 'religious|christian|church|catholic|faith|bible|prayer|spiritual|inspirational'],
    [/santa|ornament|christmas|light show/, 'christmas|xmas|holiday|ornament|christmas decoration|decoration|decor|christmas tree'],
    [/light show/, 'projector|outdoor light|halloween|christmas light|laser light'],
    [/comic book/, 'comic|graphic novel|superhero|marvel|dc|spiderman|batman|superman|x men'],
    [/star wars/, 'star wars|jedi|darth vader|sci fi|graphic novel|collectible'],
    [/stan lee/, 'marvel|superhero|comic|funko|action figure|figurine|collectible'],
    [/fallout/, 'gaming|gamer|video game|action figure|statue|collectible|usb charger'],
    [/\b(xbox|nintendo|switch|ps3|playstation)\b/, 'video game|game|gaming|gamer|console|videogame'],
    [/\b(nintendo|switch|mario)\b/, 'nintendo|mario'],
    [/ps3/, 'playstation|sony'],
    [/elmo|toy story|teddy bear|\bbear\b|bb 8|droid|disney infinity|thomas and friends|speedboat|minico|minifigure/, 'toy|kid|children|gift for kids'],
    [/elmo|elvis|pepsi/, 'plush|stuffed animal|stuffed toy'],
    [/speedboat|bb 8/, 'remote control|rc|radio control|robot'],
    [/thomas and friends/, 'train|picture frame|frame|nursery|baby shower'],
    [/toy story/, 'disney|pixar|lego|clock'],
    [/bb 8/, 'disney|star wars'],
    [/coca cola|pepsi/, 'soda|pop|coke|advertising|soda collectible'],
    [/figurine|minico|teddy bear|praying hands/, 'figurine|statue|knick knack|collectible|decor'],
    [/elvis/, 'music|rock and roll|singer|memorabilia'],
    [/clock|wind chime|plaque|mask|praying hands|figurine/, 'home decor|decor|decoration'],
    [/plaque|mask/, 'wall art|wall decor|wall hanging'],
    [/curtain/, 'drapes|window treatment|window covering|blackout|bedroom'],
    [/coat|jacket|sweater|sweatshirt/, 'coat|jacket|outerwear|winter clothes|warm clothes|clothes|clothing'],
    [/sweatshirt/, 'hoodie|sweater'],
    [/dress(?! pants)/, 'gown|formal|prom|cocktail dress|party dress|evening gown|wedding guest|womens clothes|clothes|clothing'],
    [/jeans|pants|skirt|vest/, 'clothes|clothing'],
    [/jeans/, 'denim|pants'], [/slacks|dress pants/, 'trousers|work clothes|office wear'],
    [/oxfords|martens/, 'shoe|footwear|boot'],
    [/toddler|youth/, 'kids clothes|boys clothes|childrens clothes|baby clothes|kid|clothes|clothing'],
    [/motorcycle|leather.*(vest|jacket)|(vest|jacket).*leather/, 'biker|harley|riding gear|motorcycle|motorcycle gear'],
    [/helmet communicator/, 'headset|intercom|bluetooth'],
    [/\bou\b/, 'sooners|sooner|oklahoma|university of oklahoma|football|college|boomer sooner|fan gear'],
    [/monkey pod|monkeypod/, 'mid century|mid century modern|tiki|hawaiian|wooden|wood'],
    [/french country|wrought iron|wine grapes|cabernet/, 'farmhouse|rustic|tuscan|country decor']
  ];
  var OLD = 'vintage|antique|retro|old|old fashioned|classic|estate|heirloom|nostalgia|nostalgic|older';
  // Words buyers spell another way: read as the second one.
  var SAME = [['doc martens?', 'dr martens'], ['doctor martens?', 'dr martens'], ['dr martins?', 'dr martens'], ['doc martins?', 'dr martens'], ['kincaid', 'kinkade'], ['kincade', 'kinkade'], ['kinkaid', 'kinkade'],
    ['pewtar', 'pewter'], ['spider ?man', 'spider man'], ['play station', 'playstation'], ['x box', 'xbox'], ['bb8', 'bb 8'], ['coke', 'coca cola'], ['tee shirt', 't shirt'],
    ['seventies', '70s'], ['eighties', '80s'], ['nineties', '90s'], ['stain glass', 'stained glass'], ['degrazia', 'de grazia'], ['armour', 'armor'], ['jewellery', 'jewelry']];
  // Items already listed. "C:" = every piece of a collection. A lot's marks cover its pieces.
  var START = {
    LR1: { vint: 1 }, LR22: { vint: 1, kw: '80s' }, LR37: { vint: 1, kw: '80s, commemorative' },
    'C:stained glass angels': { vint: 1 }, M14: { vint: 1 }, M15: { vint: 1 }, O1: { vint: 1 },
    M16: { kw: 'Thomas Kinkade, Christmas tree, Father Christmas, Saint Nick, St Nicholas' }, M1: { kw: 'nautical, beach, ocean, coastal' },
    LR34: { kw: 'vase, Italian, Italy' }, LR138: { kw: 'wood' }, G1: { kw: 'Star Shower, slide projector' }, O3: { kw: 'graphic novels, Dark Horse, Marvel, books' },
    FB24: { vint: 1 }, FB26: { vint: 1 }
  };
  var STOP = { a: 1, an: 1, the: 1, and: 1, or: 1, of: 1, for: 1, with: 1, any: 1, some: 1, sale: 1 };

  function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function one(w) { return w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + 'y' : w.length > 4 && /(ss|x|ch|sh)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && /[^su]s$/.test(w) && !/\d/.test(w) ? w.slice(0, -1) : w; }
  function ones(t) { return t.split(' ').map(one).join(' '); }
  var RX = SAME.map(function (p) { return [new RegExp('\\b' + p[0] + '\\b', 'g'), p[1]]; }), FIND = {};
  RULES.forEach(function (r, k) { r[1].split('|').forEach(function (t) { t = ones(t); (FIND[t] = FIND[t] || []).push(k); }); });
  OLD.split('|').forEach(function (t) { FIND[ones(t)] = (FIND[ones(t)] || []).concat('old'); });

  function parse(q) {
    q = norm(q); RX.forEach(function (r) { q = q.replace(r[0], r[1]); });
    var w = q.split(' ').filter(Boolean), keep = w.filter(function (x) { return !STOP[x]; }); if (keep.length) w = keep;
    var units = [], i = 0;
    while (i < w.length) {
      var n = Math.min(4, w.length - i), hit = null;
      for (; n > 0 && !hit; n--) { var p = ones(w.slice(i, i + n).join(' ')); if (Object.prototype.hasOwnProperty.call(FIND, p)) hit = { words: w.slice(i, i + n), rules: FIND[p] }; }
      if (!hit) hit = { words: [w[i]], rules: [] };
      units.push(hit); i += hit.words.length;
    }
    return { words: w, units: units };
  }
  // Is a typed word in the text? 1-2 letters must be a whole word ("ou" is not in "house"); 3 letters must start a word.
  function has(t, w, loose) {
    var p = ' ' + t + ' ';
    if (w.length < 3) return p.indexOf(' ' + w + (loose ? '' : ' ')) >= 0;
    if (w.length === 3 && !/\d/.test(w)) return p.indexOf(' ' + w) >= 0;
    var s = one(w); return t.indexOf(w) >= 0 || (s !== w && p.indexOf(' ' + s) >= 0);
  }
  // d: { text, name, vint, kw } from describe(item)
  function split(list, q, describe) {
    var P = parse(q); if (!P.words.length) return { exact: list.slice(), related: [] };
    var D = list.map(function (x) { var d = describe(x); return { x: x, text: norm([d.text, d.kw, d.vint ? 'vintage' : ''].join(' ')), name: norm(d.name), vint: d.vint }; });
    var pick = function (loose) { return D.filter(function (d) { return P.words.every(function (w) { return has(d.text, w, loose); }); }); };
    var ex = pick(false); if (!ex.length) ex = pick(true);
    var member = function (d, k) { return k === 'old' ? d.vint || /\b(vintage|antique|retro)\b/.test(d.name) : RULES[k][0].test(d.name); };
    var rel = D.filter(function (d) { return ex.indexOf(d) < 0 && P.units.every(function (u) {
      return u.words.every(function (w) { return has(d.text, w); }) || u.rules.some(function (k) { return member(d, k); });
    }); });
    var out = function (L) { return L.map(function (d) { return d.x; }); };
    return { exact: out(ex), related: out(rel) };
  }

  /* An item's Vintage tick and hidden words: its own if set on the admin page, else the starting ones; then its lot's. */
  function start(i) { return START[i.id] || (i.copyOf && START[i.copyOf]) || {}; }
  function own(i) { var e = i.extra || {}, s = start(i), c = START['C:' + norm(i.collection)] || {};
    return { vint: e.vint ? e.vint === 'y' : !!(s.vint || c.vint), kw: e.kw ? (e.kw === '-' ? '' : e.kw) : s.kw || '' }; }
  function marks(i, lot) { var o = own(i); if (!lot) return o; var l = own(lot); return { vint: o.vint || l.vint, kw: o.kw + ' ' + l.kw }; }
  function item(byId) { return function (i) { var lot = i.lot && byId[i.lot], m = marks(i, lot);
    return { text: [i.name, i.collection, i.story, i.details, i.quote, i.roomName, i.boxNote, (i.labels || []).join(' ')].join(' '), name: [i.name, i.collection, lot ? lot.name : ''].join(' '), vint: m.vint, kw: m.kw }; }; }
  function ad(a) { return { text: a.title + ' ' + a.desc, name: a.title, vint: false, kw: '' }; }
  function index(items) { var o = {}; items.forEach(function (i) { o[i.id] = i; }); return o; }

  /* Admin page: the two fields on the item forms, and what they save. */
  function form(p, i) { var o = i ? own(i) : { vint: false, kw: '' };
    return '<label class="chk full"><input type="checkbox" id="' + p + '_vint"' + (o.vint ? ' checked' : '') + '> 🕰️ Vintage (searches for vintage, antique, retro or old find it)</label>' +
      '<label class="full">Hidden search words (buyers never see these; separate with commas)<input id="' + p + '_kw" maxlength="300" value="' + esc(o.kw) + '" placeholder="Other words people might type to find this"></label>'; }
  function read(p, i) { var v = document.getElementById(p + '_vint'), k = document.getElementById(p + '_kw'); if (!v) return undefined;
    var base = own({ id: i ? i.id : '', copyOf: i && i.copyOf, collection: i ? i.collection : '' }), kw = k.value.trim();
    return { vint: v.checked === base.vint ? '' : v.checked ? 'y' : 'n', kw: kw === base.kw ? '' : kw || '-' }; }
  // A treasure box's list (CSV text) as { head, rows }.
  function csv(txt) {
    var rows = [], row = [], f = '', q = false;
    for (var k = 0; k < txt.length; k++) {
      var c = txt[k];
      if (q) { if (c === '"') { if (txt[k + 1] === '"') { f += '"'; k++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && txt[k + 1] === '\n') k++; row.push(f); f = ''; if (row.length > 1 || row[0]) rows.push(row); row = []; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return { head: rows[0] || [], rows: rows.slice(1) };
  }
  return { csv: csv, split: split, item: item, ad: ad, index: index, marks: marks, form: form, read: read };
})();
if (typeof module !== 'undefined') module.exports = Finder;
