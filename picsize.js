/* Smaller pictures on phones (Dec 19, 2026). Item photos live on Google (lh3.googleusercontent.com/d/<id>),
   which can send a smaller copy when asked (=w400 is about 46 KB instead of about 600 KB). On phones every
   picture is shown from a smaller copy: cards and thumbnails 400 px wide, item pages and full screen 800 px
   (people can still pinch to zoom). Computers keep the full-size pictures. Other picture links are left alone. */
function phSz(u, w) {
  if (!u || !matchMedia('(max-width:760px)').matches) return u;
  u = String(u);
  return /^https:\/\/lh3\.googleusercontent\.com\/d\/[^=?#\/]+$/.test(u) ? u + '=w' + (w || 400) : u;
}
/* Dec 21, 2026: collections whose pieces show their cutout (no background) on hover cards, small pictures and list
   cards. The item page keeps the real photos. Add a collection's name here to give it the same look. */
var CUT_CARDS = ['Myth & Magic', 'Kinkade Old World Santas'];
function cardCut(i) { return !!(i && i.cut && CUT_CARDS.indexOf(i.collection) >= 0); }
function cardPic(i) { return cardCut(i) ? i.cut : (i && i.photos && i.photos[0]) || ''; }
