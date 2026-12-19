/* © 2026 Ayush Shaw. All rights reserved.
   Page behaviour: header, rail, reveals, hero effects, skills tabs, network
   background and the command palette. Dynamic text always uses textContent. */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Header, scroll progress, rail ---------- */
  var header = $(".site-header");
  var progress = $(".scroll-progress span");
  var railFill = $(".rail-fill");
  var railLinks = $$(".rail a[data-rail]");
  var navLinks = $$('.site-nav ul a[href^="#"]');
  var sectionIds = railLinks.map(function (a) { return a.getAttribute("data-rail"); });
  var sectionEls = sectionIds.map(function (id) {
    return id === "top" ? $("#hero") : document.getElementById(id);
  });
  var activeId = "top";

  function setActive(id) {
    if (id === activeId) return;
    activeId = id;
    var idx = sectionIds.indexOf(id);
    railLinks.forEach(function (a, i) {
      a.classList.toggle("is-active", i === idx);
      a.classList.toggle("is-passed", i < idx);
      if (i === idx) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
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
      var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      var p = Math.min(1, y / max);
      if (header) header.classList.toggle("is-scrolled", y > 12);
      if (progress) progress.style.transform = "scaleX(" + p.toFixed(4) + ")";
      if (railFill) railFill.style.transform = "scaleY(" + p.toFixed(4) + ")";
      // the active section is the last one whose top has crossed 40% of the viewport
      var line = window.innerHeight * 0.4;
      var current = "top";
      sectionEls.forEach(function (el, i) {
        if (el && el.getBoundingClientRect().top <= line) current = sectionIds[i];
      });
      if (y + window.innerHeight >= document.documentElement.scrollHeight - 4) current = sectionIds[sectionIds.length - 1];
      setActive(current);
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  activeId = "";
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
    toggle.addEventListener("click", function () { setMenu(toggle.getAttribute("aria-expanded") !== "true"); });
    $$("a", nav).forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") { setMenu(false); toggle.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (toggle.getAttribute("aria-expanded") === "true" && !header.contains(e.target)) setMenu(false);
    });
    window.matchMedia("(min-width: 901px)").addEventListener("change", function (mq) { if (mq.matches) setMenu(false); });
  }

  /* ---------- Reveal on scroll (hero animates on its own) ---------- */
  var reveals = $$(".reveal").filter(function (el) { return !el.closest(".hero"); });
  function reveal(el) {
    el.classList.add("is-visible");
    $$("[data-count]", el).forEach(countUp);
  }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting || entry.boundingClientRect.top < 0) { reveal(entry.target); io.unobserve(entry.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(reveal);
  }

  /* ---------- Count-up numbers ---------- */
  function countUp(el) {
    if (el.dataset.counted) return;
    el.dataset.counted = "1";
    var end = parseInt(el.getAttribute("data-count"), 10);
    var suffix = el.getAttribute("data-suffix") || "";
    if (!isFinite(end) || reduceMotion.matches) { el.textContent = end + suffix; return; }
    var start = performance.now(), dur = 1100;
    (function step(now) {
      var t = Math.min(1, (now - start) / dur);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(end * eased) + (t === 1 ? suffix : "");
      if (t < 1) requestAnimationFrame(step);
    })(start);
  }
  $$(".hero [data-count]").forEach(function (el) { setTimeout(function () { countUp(el); }, 700); });

  /* ---------- Hero name scramble ---------- */
  var scramble = $(".scramble");
  if (scramble && !reduceMotion.matches) {
    var finalText = scramble.getAttribute("data-text") || scramble.textContent;
    var glyphs = "01<>/{}[]#$%&*+=_~ABCDEFXYZ";
    var frame = 0, total = 26;
    var done = document.createElement("span"); done.className = "sc-done";
    var rand = document.createElement("span"); rand.className = "sc-rand";
    scramble.textContent = "";
    scramble.appendChild(done); scramble.appendChild(rand);
    (function tick() {
      var settled = Math.floor((frame / total) * finalText.length);
      done.textContent = finalText.slice(0, settled);
      var noise = "";
      for (var i = settled; i < finalText.length; i++) {
        noise += finalText[i] === " " ? " " : glyphs[Math.floor(Math.random() * glyphs.length)];
      }
      rand.textContent = noise;
      frame++;
      if (frame <= total) setTimeout(tick, 42);
      else { done.textContent = finalText; rand.textContent = ""; }
    })();
  }

  /* ---------- Spotlight cards ---------- */
  document.addEventListener("pointermove", function (e) {
    var card = e.target.closest && e.target.closest(".spot");
    if (!card) return;
    var r = card.getBoundingClientRect();
    card.style.setProperty("--mx", (e.clientX - r.left) + "px");
    card.style.setProperty("--my", (e.clientY - r.top) + "px");
  }, { passive: true });

  /* ---------- Skills editor tabs ---------- */
  var tabs = $$(".editor-tab");
  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      var panel = document.getElementById(t.getAttribute("aria-controls"));
      if (panel) {
        panel.hidden = !on;
        if (on) { panel.classList.remove("is-in"); void panel.offsetWidth; panel.classList.add("is-in"); }
      }
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { selectTab(tab, false); });
    tab.addEventListener("keydown", function (e) {
      var next = null;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === "Home") next = tabs[0];
      else if (e.key === "End") next = tabs[tabs.length - 1];
      if (next) { e.preventDefault(); selectTab(next, true); }
    });
  });

  /* ---------- Network background ---------- */
  var canvas = $(".net-canvas");
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext("2d");
    var nodes = [], w = 0, h = 0, dpr = 1, raf = 0, pointer = { x: -9999, y: -9999 };
    var resize = function () {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = Math.round(Math.min(64, Math.max(24, (w * h) / 26000)));
      nodes = [];
      for (var i = 0; i < count; i++) {
        nodes.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25 });
      }
    };
    var draw = function () {
      ctx.clearRect(0, 0, w, h);
      var link = 140;
      for (var i = 0; i < nodes.length; i++) {
        var a = nodes[i];
        a.x += a.vx; a.y += a.vy;
        if (a.x < 0 || a.x > w) a.vx *= -1;
        if (a.y < 0 || a.y > h) a.vy *= -1;
        for (var j = i + 1; j < nodes.length; j++) {
          var b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < link) {
            ctx.strokeStyle = "rgba(57,255,136," + (0.11 * (1 - d / link)).toFixed(3) + ")";
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        var pd = Math.hypot(a.x - pointer.x, a.y - pointer.y);
        if (pd < 180) {
          ctx.strokeStyle = "rgba(57,255,136," + (0.22 * (1 - pd / 180)).toFixed(3) + ")";
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(pointer.x, pointer.y); ctx.stroke();
        }
        ctx.fillStyle = pd < 180 ? "rgba(57,255,136,0.85)" : "rgba(57,255,136,0.38)";
        ctx.beginPath(); ctx.arc(a.x, a.y, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    var start = function () {
      cancelAnimationFrame(raf);
      if (reduceMotion.matches || document.hidden) { ctx.clearRect(0, 0, w, h); return; }
      raf = requestAnimationFrame(draw);
    };
    resize();
    start();
    window.addEventListener("resize", function () { resize(); }, { passive: true });
    window.addEventListener("pointermove", function (e) { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
    document.addEventListener("pointerleave", function () { pointer.x = pointer.y = -9999; });
    document.addEventListener("visibilitychange", start);
    reduceMotion.addEventListener("change", start);
  }

  /* ---------- Contact typing line ---------- */
  var typing = $(".term-typing");
  if (typing) {
    var lines = [
      "open to internships, collabs, hackathons & jam sessions",
      "currently building: Guardian Glove",
      "reply time: usually within a day"
    ];
    if (reduceMotion.matches) typing.textContent = lines[0];
    else {
      var li = 0, ci = 0, deleting = false, started = false;
      var typeTick = function () {
        var text = lines[li];
        ci += deleting ? -1 : 1;
        typing.textContent = text.slice(0, ci);
        var delay = deleting ? 22 : 48;
        if (!deleting && ci === text.length) { deleting = true; delay = 2400; }
        else if (deleting && ci === 0) { deleting = false; li = (li + 1) % lines.length; delay = 400; }
        setTimeout(typeTick, delay);
      };
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (en, obs) {
          if (en[0].isIntersecting && !started) { started = true; obs.disconnect(); typeTick(); }
        }).observe(typing);
      } else typeTick();
    }
  }

  /* ---------- Command palette ---------- */
  var palette = $("#palette");
  var pInput = $("#paletteInput");
  var pList = $("#paletteList");
  var opener = null;

  function goTo(id) {
    var el = id === "top" ? document.body : document.getElementById(id);
    if (!el) return;
    if (id === "top") window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
    else el.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
    if (history.replaceState) history.replaceState(null, "", id === "top" ? location.pathname : "#" + id);
  }
  function openTab(url) { var w = window.open(url, "_blank", "noopener,noreferrer"); if (w) w.opener = null; }
  function download(url) { var a = document.createElement("a"); a.href = url; a.download = ""; document.body.appendChild(a); a.click(); a.remove(); }

  var COMMANDS = [
    { label: "Boot · back to top", kind: "section", keys: "home hero start top", run: function () { goTo("top"); } },
    { label: "About me", kind: "section", keys: "about bio roles", run: function () { goTo("about"); } },
    { label: "Education", kind: "section", keys: "education school college btech marks", run: function () { goTo("education"); } },
    { label: "Tech stack & skills", kind: "section", keys: "skills stack languages python", run: function () { goTo("skills"); } },
    { label: "Projects", kind: "section", keys: "projects work builds suryantra packsmart veridian robotic", run: function () { goTo("projects"); } },
    { label: "Wins & certifications", kind: "section", keys: "achievements wins medals certificates", run: function () { goTo("achievements"); } },
    { label: "Guitar", kind: "section", keys: "guitar music hobbies", run: function () { goTo("guitar"); } },
    { label: "Contact", kind: "section", keys: "contact email phone reach", run: function () { goTo("contact"); } },
    { label: "Download CV (PDF)", kind: "action", keys: "cv resume pdf download", run: function () { download("/cv/Ayush_Shaw_CV.pdf"); } },
    { label: "Open printable CV", kind: "action", keys: "cv print resume", run: function () { location.href = "/cv/?print=1"; } },
    { label: "Take the tour with Bit", kind: "guide", keys: "tour guide robot bit help", run: function () { if (window.Guide) window.Guide.startTour(); } },
    { label: "Play “Perfect” on the guitar", kind: "guitar", keys: "play song perfect ed sheeran music", run: function () { goTo("guitar"); if (window.Guitar) window.Guitar.riff(); } },
    { label: "Open Jam Mode", kind: "guitar", keys: "jam chords rhythm", run: function () { goTo("guitar"); if (window.Guitar) window.Guitar.jam(); } },
    { label: "Email Ayush", kind: "link", keys: "email mail contact", run: function () { location.href = "mailto:ayushshaw280807@gmail.com"; } },
    { label: "GitHub profile", kind: "link", keys: "github code source", run: function () { openTab("https://github.com/Ayush280807"); } },
    { label: "LinkedIn profile", kind: "link", keys: "linkedin network", run: function () { openTab("https://www.linkedin.com/in/ayush-shaw-314b07389"); } }
  ];
  var filtered = COMMANDS.slice(), cursor = 0;

  function renderList() {
    var q = pInput.value.trim().toLowerCase();
    filtered = COMMANDS.filter(function (c) {
      return !q || (c.label + " " + c.keys + " " + c.kind).toLowerCase().indexOf(q) !== -1;
    });
    if (cursor >= filtered.length) cursor = 0;
    pList.textContent = "";
    if (!filtered.length) {
      var empty = document.createElement("li");
      empty.className = "palette-empty";
      empty.setAttribute("role", "presentation");
      empty.textContent = "no match. try “projects”, “cv” or “guitar”";
      pList.appendChild(empty);
      pInput.removeAttribute("aria-activedescendant");
      return;
    }
    filtered.forEach(function (c, i) {
      var li = document.createElement("li");
      li.id = "pal-opt-" + i;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", i === cursor ? "true" : "false");
      var name = document.createElement("span"); name.textContent = c.label;
      var kind = document.createElement("span"); kind.className = "p-kind"; kind.textContent = c.kind;
      li.appendChild(name); li.appendChild(kind);
      li.addEventListener("click", function () { runCommand(c); });
      li.addEventListener("pointermove", function () { if (cursor !== i) { cursor = i; mark(); } });
      pList.appendChild(li);
    });
    mark();
  }
  function mark() {
    $$("li[role=option]", pList).forEach(function (li, i) {
      var on = i === cursor;
      li.setAttribute("aria-selected", on ? "true" : "false");
      if (on) { pInput.setAttribute("aria-activedescendant", li.id); li.scrollIntoView({ block: "nearest" }); }
    });
  }
  function runCommand(c) { closePalette(false); setTimeout(c.run, 30); }

  function openPalette() {
    if (!palette || palette.open) return;
    opener = document.activeElement;
    pInput.value = ""; cursor = 0; renderList();
    if (palette.showModal) palette.showModal(); else palette.setAttribute("open", "");
    pInput.focus();
  }
  function closePalette(restore) {
    if (!palette || !palette.open) return;
    if (palette.close) palette.close(); else palette.removeAttribute("open");
    if (restore !== false && opener && opener.focus) opener.focus();
  }

  if (palette && pInput && pList) {
    $$("[data-open-palette]").forEach(function (b) { b.addEventListener("click", openPalette); });
    pInput.addEventListener("input", function () { cursor = 0; renderList(); });
    pInput.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); if (filtered.length) { cursor = (cursor + 1) % filtered.length; mark(); } }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (filtered.length) { cursor = (cursor - 1 + filtered.length) % filtered.length; mark(); } }
      else if (e.key === "Enter") { e.preventDefault(); if (filtered[cursor]) runCommand(filtered[cursor]); }
    });
    palette.addEventListener("click", function (e) { if (e.target === palette) closePalette(); });
    palette.addEventListener("cancel", function (e) { e.preventDefault(); closePalette(); });
    document.addEventListener("keydown", function (e) {
      var t = e.target;
      var typingInField = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        if (palette.open) closePalette(); else openPalette();
      } else if (e.key === "/" && !typingInField && !palette.open) {
        e.preventDefault();
        openPalette();
      }
    });
  }

  window.Site = { goTo: goTo, openPalette: openPalette, sectionEl: function (id) { return sectionEls[sectionIds.indexOf(id)] || null; } };

  /* ---------- Footer year ---------- */
  $$("[data-year]").forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
})();
