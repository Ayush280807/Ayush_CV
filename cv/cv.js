/* CV page: print button and ?print=1 auto-print. */
(function () {
  "use strict";

  var btn = document.querySelector("[data-print]");
  if (btn) btn.addEventListener("click", function () { window.print(); });

  if (new URLSearchParams(window.location.search).get("print") === "1") {
    var go = function () { setTimeout(function () { window.print(); }, 300); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
    else window.addEventListener("load", go);
  }
})();
