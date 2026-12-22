/* Shops inside a room (Dec 20, 2026): the Pewter Shop in the living room and, Dec 21, the Stained Glass Room in the primary bedroom, and Dec 22, the Sports Collectibles Room in the exercise room (computer site only).
   A shop is a sub-floor (Sale.SUBS in logic.js): its own painted sales floor whose pieces keep their parent room,
   so every piece still counts and lists in the parent room (Living room totals include the Pewter Shop).
   A sign hanging in the parent room opens it: any item whose boxLink reads "room:PS". The sign starts as
   decoration only (a fixture: no price or buttons). To sell it later, make it an item and give it a price; it then
   shows its price tag in the room and a "the sign itself is for sale" line in the shop, and still opens the shop.
   Uses globals from the page: V (sale data), itemById. */
var Shops = (function () {
  function isShop(k) { var f = Sale.floorInfo(k); return !!(f && f[3]); }
  function parent(k) { return Sale.parentOf(k); }
  function name(k) { var f = Sale.floorInfo(k); return f ? f[1] : k; }
  function find(id) { return typeof itemById === 'function' && window.V ? itemById(id) : null; }
  // Is this piece in the shop? Pieces: where they stand (on the shop floor, or on a display standing there).
  // Lots and collections: the lot box goes where its pieces are.
  function inShop(i, k) {
    if (!Sale.fits(i.room, k)) return false;
    if (i.kind === 'box' && String(i.host || '') === 'F:' + k) return true; // a whole set standing in the shop as one piece
    if (i.kind === 'box') return (V.items || []).some(function (x) { return x.lot === i.id && Sale.spotFloor(x, find) === k; });
    if (!i.host && i.lot) { var L = find(i.lot); return !!L && inShop(L, k); } // an unplaced piece of a lot that's in the shop
    return Sale.spotFloor(i, find) === k;
  }
  // The sign(s) in a room that open a shop.
  function signsTo(k) { return (V.items || []).filter(function (i) { return Sale.portalOf(i) === k; }); }
  function tag(i) { var k = Sale.portalOf(i); return k ? 'Step inside the ' + name(k) + ' ›' : ''; }
  // In the shop: the sign itself, once it's for sale.
  function signLine(k) {
    return signsTo(k).filter(function (s) { return s.kind === 'item' && s.status !== 'Hidden'; }).map(function (s) {
      return '<p class="sf-signsale">🪧 The shop sign itself is for sale' + (s.status === 'Sold' ? ' (sold)' : ': ' + (s.price ? dollars(s.price) : 'make an offer')) + '. <button class="btn line bsm" data-open="' + esc(s.id) + '">See the sign</button></p>';
    }).join('');
  }
  return { isShop: isShop, parent: parent, name: name, inShop: inShop, signsTo: signsTo, tag: tag, signLine: signLine };
})();
