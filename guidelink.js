/* The "?" in the header (Dec 22, 2026): opens the computer guide on a computer and the phone guide on a phone.
   Same width test as the phone version of the site (phone.js). The two guides link to each other. */
(function () {
  var MQ = matchMedia('(max-width:760px)');
  function set() { Array.prototype.forEach.call(document.querySelectorAll('a.helpq'), function (a) { a.href = MQ.matches ? 'guide.html' : 'guide-computer.html'; }); }
  set(); MQ.addEventListener('change', set);
})();
