/* Ayush Shaw · Portfolio & CV
   Small, dependency-free enhancements. All dynamic text uses textContent. */
(function () {
  "use strict";

  /* Marksheets: public, redacted copies only. Leave pdf empty to show the
     "available on request" state. Details hold only what the marksheet states. */
  var MARKSHEETS = {
    x: { details: [], pdf: "" },
    xii: { details: [], pdf: "" }
  };

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- Header state ---------- */
  var header = $(".site-header");
  function onScroll() {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 12);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile navigation ---------- */
  var toggle = $(".nav-toggle");
  var nav = $("#site-nav");
  var toggleLabel = toggle ? $(".sr-only", toggle) : null;

  function setMenu(open) {
    if (!toggle || !nav) return;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    nav.classList.toggle("is-open", open);
    header.classList.toggle("menu-open", open);
    if (toggleLabel) toggleLabel.textContent = open ? "Close menu" : "Open menu";
  }

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      setMenu(toggle.getAttribute("aria-expanded") !== "true");
    });
    $$("a", nav).forEach(function (a) {
      a.addEventListener("click", function () { setMenu(false); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setMenu(false);
        toggle.focus();
      }
    });
    document.addEventListener("click", function (e) {
      if (toggle.getAttribute("aria-expanded") === "true" && !header.contains(e.target)) setMenu(false);
    });
    window.matchMedia("(min-width: 861px)").addEventListener("change", function (mq) {
      if (mq.matches) setMenu(false);
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var reveals = $$(".reveal").filter(function (el) { return !el.closest(".hero"); });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        // Reveal on entry, and anything already scrolled past (fast jumps).
        if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------- Active section in nav ---------- */
  var navLinks = $$('.site-nav ul a[href^="#"]');
  var sections = navLinks
    .map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); })
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (a) {
          if (a.getAttribute("href") === "#" + entry.target.id) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(function (s) { spy.observe(s); });
  }

  /* ---------- Marksheets ---------- */
  var ICON_PATHS = {
    view: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
    download: "M12 3v12m0 0-5-5m5 5 5-5M4 19h16"
  };
  function icon(name) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS(ns, "path");
    path.setAttribute("d", ICON_PATHS[name]);
    svg.appendChild(path);
    return svg;
  }
  function button(label, href, kind, iconName, extra) {
    var a = document.createElement("a");
    a.className = "btn btn-sm " + kind;
    a.href = href;
    a.appendChild(icon(iconName));
    a.appendChild(document.createTextNode(label));
    Object.keys(extra || {}).forEach(function (k) { a.setAttribute(k, extra[k]); });
    return a;
  }

  $$("[data-marksheet]").forEach(function (card) {
    var key = card.getAttribute("data-marksheet");
    var data = MARKSHEETS[key];
    if (!data) return;

    var dl = $('[data-fill="details"]', card);
    if (dl && data.details.length) {
      data.details.forEach(function (pair) {
        var wrap = document.createElement("div");
        var dt = document.createElement("dt");
        var dd = document.createElement("dd");
        dt.textContent = pair[0];
        dd.textContent = pair[1];
        wrap.appendChild(dt);
        wrap.appendChild(dd);
        dl.appendChild(wrap);
      });
    }

    var actions = $('[data-fill="actions"]', card);
    if (actions && data.pdf) {
      var label = key === "x" ? "Class X" : "Class XII";
      actions.textContent = "";
      actions.appendChild(button("View Marksheet", data.pdf, "btn-ghost", "view", {
        target: "_blank",
        rel: "noopener",
        "aria-label": "View " + label + " marksheet (PDF, opens in a new tab)"
      }));
      actions.appendChild(button("Download Marksheet PDF", data.pdf, "btn-primary", "download", {
        download: "",
        "aria-label": "Download " + label + " marksheet (PDF)"
      }));
    }
  });

  /* ---------- Footer year ---------- */
  $$("[data-year]").forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
})();
