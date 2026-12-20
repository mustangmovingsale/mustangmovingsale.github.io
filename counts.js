/* Item counts for the two list buttons (Dec 19, 2026), used on the sale page, the House view Items list and
   the Facebook Items list so every button and link shows the same numbers.
   House: every piece still for sale in the house (Facebook items, fixtures and sold pieces left out).
   Facebook: Debbie's ads that are on the site and not sold. */
var ListCounts = {
  house: function (v) { return (v && v.items || []).filter(function (i) { return i.kind !== 'fixture' && i.status !== 'Sold' && i.status !== 'Hidden' && i.room !== 'FB'; }).length; },
  fb: function (v) { return (v && v.fb || []).length; }
};
