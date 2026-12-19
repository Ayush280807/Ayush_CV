/* CV page: print button, ?print=1 auto-print, and education details. */
(function () {
  "use strict";

  /* Filled in only from the marksheets themselves (board, school, year). */
  var EDU = { x: "", xii: "" };

  Array.prototype.forEach.call(document.querySelectorAll("[data-cv-edu]"), function (el) {
    var text = EDU[el.getAttribute("data-cv-edu")];
    if (text) el.textContent = text;
  });

  var btn = document.querySelector("[data-print]");
  if (btn) btn.addEventListener("click", function () { window.print(); });

  if (new URLSearchParams(window.location.search).get("print") === "1") {
    var go = function () { setTimeout(function () { window.print(); }, 300); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
    else window.addEventListener("load", go);
  }
})();
