/* © 2026 Ayush Shaw. All rights reserved.
   Page behaviour: header, active section, mobile menu, reveals, counters,
   card spotlight, background network and the message form.
   Dynamic text always uses textContent. */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Header, progress, active section ---------- */
  var header = $(".site-header");
  var progress = $(".scroll-progress span");
  var sections = $$("[data-section]");
  var navLinks = $$('.site-nav a[href^="#"]');
  var activeId = "";

  function setActive(id) {
    if (id === activeId) return;
    activeId = id;
    navLinks.forEach(function (a) {
      if (a.getAttribute("href") === "#" + id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
    document.dispatchEvent(new CustomEvent("site:section", { detail: { id: id } }));
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = window.scrollY;
      var doc = document.documentElement;
      var max = Math.max(1, doc.scrollHeight - window.innerHeight);
      if (header) header.classList.toggle("is-scrolled", y > 12);
      if (progress) progress.style.transform = "scaleX(" + Math.min(1, y / max).toFixed(4) + ")";
      var line = window.innerHeight * 0.4;
      var current = sections.length ? sections[0].id : "";
      sections.forEach(function (el) { if (el.getBoundingClientRect().top <= line) current = el.id; });
      if (y + window.innerHeight >= doc.scrollHeight - 4 && sections.length) current = sections[sections.length - 1].id;
      setActive(current);
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  var toggle = $(".nav-toggle");
  var nav = $("#site-nav");
  var toggleLabel = toggle ? $(".sr-only", toggle) : null;

  function setMenu(open) {
    if (!toggle || !nav) return;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    nav.classList.toggle("is-open", open);
    if (header) header.classList.toggle("menu-open", open);
    if (toggleLabel) toggleLabel.textContent = open ? "Close menu" : "Open menu";
  }
  if (toggle && nav) {
    toggle.addEventListener("click", function () { setMenu(toggle.getAttribute("aria-expanded") !== "true"); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") { setMenu(false); toggle.focus(); }
    });
    window.matchMedia("(min-width: 981px)").addEventListener("change", function (m) { if (m.matches) setMenu(false); });
  }

  /* ---------- Counters ---------- */
  function countUp(el) {
    var target = parseFloat(el.getAttribute("data-count"));
    if (isNaN(target)) return;
    var decimals = parseInt(el.getAttribute("data-decimals") || "0", 10);
    var suffix = el.getAttribute("data-suffix") || "";
    if (reduceMotion.matches) { el.textContent = target.toFixed(decimals) + suffix; return; }
    var start = null;
    var dur = 1100;
    function step(t) {
      if (start === null) start = t;
      var p = Math.min(1, (t - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * eased).toFixed(decimals) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    el.textContent = (0).toFixed(decimals) + suffix;
    requestAnimationFrame(step);
  }

  /* ---------- Reveal on scroll ---------- */
  var reveals = $$(".reveal");
  function revealed(el) {
    if (el.classList.contains("is-in")) return;
    el.classList.add("is-in");
    $$("[data-count]", el).forEach(countUp);
  }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { revealed(en.target); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(revealed);
  }
  // the hero animates with CSS on load, so its counters start straight away
  $$(".hero .reveal").forEach(revealed);

  /* ---------- Background glow follows the pointer ---------- */
  var glow = $(".cursor-glow");
  if (glow && !reduceMotion.matches) {
    document.addEventListener("pointermove", function (e) {
      glow.style.setProperty("--gx", e.clientX + "px");
      glow.style.setProperty("--gy", e.clientY + "px");
    }, { passive: true });
  }

  /* ---------- Card spotlight ---------- */
  document.addEventListener("pointermove", function (e) {
    var card = e.target.closest && e.target.closest(".spot");
    if (!card) return;
    var r = card.getBoundingClientRect();
    card.style.setProperty("--mx", (e.clientX - r.left).toFixed(0) + "px");
    card.style.setProperty("--my", (e.clientY - r.top).toFixed(0) + "px");
  }, { passive: true });

  /* ---------- Background network ---------- */
  var canvas = $(".net-canvas");
  if (canvas && canvas.getContext && !reduceMotion.matches) {
    var ctx = canvas.getContext("2d");
    var dots = [];
    var w = 0, h = 0, dpr = 1, raf = 0, running = false;
    var size = function () {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = Math.round(Math.min(56, (w * h) / 26000));
      dots = [];
      for (var i = 0; i < count; i++) {
        dots.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.18, vy: (Math.random() - 0.5) * 0.18 });
      }
    };
    var frame = function () {
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < dots.length; i++) {
        var a = dots[i];
        a.x += a.vx; a.y += a.vy;
        if (a.x < 0 || a.x > w) a.vx *= -1;
        if (a.y < 0 || a.y > h) a.vy *= -1;
        for (var j = i + 1; j < dots.length; j++) {
          var b = dots[j];
          var dx = a.x - b.x, dy = a.y - b.y;
          var d2 = dx * dx + dy * dy;
          if (d2 < 15000) {
            ctx.strokeStyle = "rgba(56,189,248," + (0.12 * (1 - d2 / 15000)).toFixed(3) + ")";
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        ctx.fillStyle = "rgba(125,211,252,.45)";
        ctx.fillRect(a.x - 0.8, a.y - 0.8, 1.6, 1.6);
      }
      raf = requestAnimationFrame(frame);
    };
    var start = function () { if (!running) { running = true; raf = requestAnimationFrame(frame); } };
    var stop = function () { running = false; cancelAnimationFrame(raf); };
    size(); start();
    var resizeT = 0;
    window.addEventListener("resize", function () { clearTimeout(resizeT); resizeT = setTimeout(size, 200); }, { passive: true });
    document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else start(); });
  }

  /* ---------- Message form: opens the visitor's email app ---------- */
  var form = $("#msgForm");
  var formError = $("#msgError");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = form.elements.name.value.trim();
      var email = form.elements.email.value.trim();
      var message = form.elements.message.value.trim();
      var problem = "";
      if (!name) problem = "Please add your name.";
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problem = "Please add a valid email address.";
      else if (message.length < 5) problem = "Please write a short message.";
      if (problem) {
        formError.textContent = problem;
        formError.hidden = false;
        return;
      }
      formError.hidden = true;
      var subject = "Hello from " + name;
      var body = message + "\n\n" + name + "\n" + email;
      window.location.href = "mailto:ayushshaw280807@gmail.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    });
  }

  /* ---------- Footer year ---------- */
  $$("[data-year]").forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

  /* ---------- Shared helpers for the companion ---------- */
  function goTo(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
    if (history.replaceState) history.replaceState(null, "", "#" + id);
  }
  window.Site = { goTo: goTo, current: function () { return activeId; } };
})();
