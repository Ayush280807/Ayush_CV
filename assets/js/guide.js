/* © 2026 Ayush Shaw. All rights reserved.
   Bit, the site guide: greets, runs a short tour, gives one tip per section
   and reacts to the guitar. All text is set with textContent. */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  var guide = $("#guide");
  var bubble = $("#guideBubble");
  var textEl = $("#guideText");
  var actionsEl = $("#guideActions");
  var stepsEl = $("#guideSteps");
  var closeBtn = $("#guideClose");
  var bot = $("#guideBot");
  var art = $("#guideArt");
  var heroRobot = $(".robot-full");
  var hero = $("#hero");
  if (!guide || !bubble || !bot || !heroRobot) return;

  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }
  };

  /* ---------- Mini Bit for the dock (a cropped copy of the hero robot) ---------- */
  var mini = heroRobot.cloneNode(true);
  mini.setAttribute("viewBox", "60 4 140 150");
  mini.removeAttribute("role");
  mini.removeAttribute("aria-label");
  mini.setAttribute("aria-hidden", "true");
  mini.setAttribute("focusable", "false");
  mini.classList.remove("robot-full");
  mini.classList.add("robot-mini");
  art.appendChild(mini);
  var robots = [heroRobot, mini];

  function robotClass(name, ms) {
    robots.forEach(function (r) {
      r.classList.remove(name);
      void r.getBoundingClientRect();
      r.classList.add(name);
    });
    if (ms) setTimeout(function () { robots.forEach(function (r) { r.classList.remove(name); }); }, ms);
  }

  /* ---------- Eyes follow the pointer ---------- */
  var eyeFrame = 0, px = 0, py = 0;
  window.addEventListener("pointermove", function (e) {
    px = e.clientX; py = e.clientY;
    if (eyeFrame || reduceMotion.matches) return;
    eyeFrame = requestAnimationFrame(function () {
      eyeFrame = 0;
      robots.forEach(function (r) {
        var eyes = $(".rb-eyes", r), visor = $(".rb-visor", r);
        if (!eyes || !visor) return;
        var b = visor.getBoundingClientRect();
        if (!b.width) return;
        var dx = px - (b.left + b.width / 2), dy = py - (b.top + b.height / 2);
        var d = Math.max(1, Math.hypot(dx, dy));
        var k = Math.min(1, d / 400);
        eyes.style.transform = "translate(" + (dx / d * 9 * k).toFixed(2) + "px," + (dy / d * 5 * k).toFixed(2) + "px)";
      });
    });
  }, { passive: true });

  /* ---------- Speech bubble ---------- */
  var typeTimer = 0, hideTimer = 0, open = false, mode = "";
  var srText = document.createElement("span"); srText.className = "sr-only";
  var shownText = document.createElement("span"); shownText.setAttribute("aria-hidden", "true");
  textEl.appendChild(srText); textEl.appendChild(shownText);

  function setOpen(v) {
    open = v;
    bubble.hidden = !v;
    bot.setAttribute("aria-expanded", v ? "true" : "false");
    updateDock();
  }

  function say(message, opts) {
    opts = opts || {};
    mode = opts.mode || "chat";
    clearTimeout(typeTimer); clearTimeout(hideTimer);
    var hadFocus = actionsEl.contains(document.activeElement) ? document.activeElement.getAttribute("data-act") : null;

    srText.textContent = message;
    shownText.textContent = "";
    setOpen(true);

    actionsEl.textContent = "";
    (opts.actions || []).forEach(function (a) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = a.label;
      b.setAttribute("data-act", a.id || a.label);
      if (a.primary) b.className = "primary";
      b.addEventListener("click", a.run);
      actionsEl.appendChild(b);
    });
    if (hadFocus) {
      var same = $('[data-act="' + hadFocus + '"]', actionsEl) || $("button", actionsEl);
      if (same) same.focus();
    }

    stepsEl.textContent = "";
    if (opts.total) {
      for (var i = 0; i < opts.total; i++) {
        var dot = document.createElement("i");
        if (i <= opts.step) dot.className = "on";
        stepsEl.appendChild(dot);
      }
    }

    robots.forEach(function (r) { r.classList.add("is-talking"); });
    var stopTalking = function () { robots.forEach(function (r) { r.classList.remove("is-talking"); }); };
    if (reduceMotion.matches) { shownText.textContent = message; stopTalking(); }
    else {
      var n = 0;
      (function type() {
        n = Math.min(message.length, n + 2);
        shownText.textContent = message.slice(0, n);
        if (n < message.length) typeTimer = setTimeout(type, 16);
        else stopTalking();
      })();
    }
    if (opts.autoHide) hideTimer = setTimeout(function () { if (mode === opts.mode) hide(); }, opts.autoHide);
  }

  function hide() {
    clearTimeout(typeTimer); clearTimeout(hideTimer);
    robots.forEach(function (r) { r.classList.remove("is-talking"); });
    setOpen(false);
    mode = "";
  }

  /* ---------- Docking: Bit sits in the corner once you leave the hero ---------- */
  var heroInView = true;
  function updateDock() {
    guide.classList.toggle("is-docked", !heroInView || open || touring);
  }
  if ("IntersectionObserver" in window && hero) {
    new IntersectionObserver(function (en) {
      heroInView = en[0].intersectionRatio > 0.35;
      updateDock();
    }, { threshold: [0, 0.35, 0.6] }).observe(hero);
  } else heroInView = false;

  /* ---------- Spotlight a section's heading ---------- */
  var lit = null, litTimer = 0;
  function spotlight(id) {
    if (lit) lit.classList.remove("is-spotlit");
    clearTimeout(litTimer);
    var sec = id === "top" ? hero : document.getElementById(id);
    if (!sec) return;
    lit = $(".section-head, .contact-copy, .hero-copy", sec);
    if (!lit) return;
    lit.classList.add("is-spotlit");
    litTimer = setTimeout(function () { if (lit) lit.classList.remove("is-spotlit"); }, 2400);
  }

  function goTo(id) {
    if (window.Site) window.Site.goTo(id);
    else {
      var el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth" });
    }
  }

  /* ---------- Tour ---------- */
  var TOUR = [
    { id: "top", text: "Ayush Shaw: B.Tech CSE student, 2nd year, 3rd semester, building in both code and hardware. The green button downloads his CV any time." },
    { id: "about", text: "About: how Ayush works, and the roles he holds at GDG on Campus, Campus Crew and Impulse 2026. The code window sums him up as a JavaScript object." },
    { id: "education", text: "Education, read like a git log: B.Tech CSE at Techno Bengal Institute of Technology (MAKAUT) at HEAD, then 90.25% in Class XII and 90.4% in Class X." },
    { id: "skills", text: "Skills live in an editor. Click a file on the left, or use the arrow keys, to switch between languages, AI, Python libraries, hardware, design and soft skills." },
    { id: "projects", text: "Projects: Suryantra and PackSmart AI from SIH 2026, the Veridian Bank team platform, a Python repair-shop system, and the robotic car that won 1st prize." },
    { id: "achievements", text: "Wins: 3 gold, 2 silver, 1 bronze and a trophy at Bits to Bytes 2K26, 1st prize at TechFest, and 10 certifications." },
    { id: "guitar", text: "My favourite stop: a 16-fret acoustic guitar you can actually play. Hold a fret and strum over the soundhole, or press ▶ to hear Perfect." },
    { id: "contact", text: "That's the tour. Email, phone, WhatsApp and socials are all here. Press Ctrl K (or /) any time to jump anywhere." }
  ];
  var touring = false, step = 0;
  var tipped = {};

  function showStep(i) {
    step = Math.max(0, Math.min(TOUR.length - 1, i));
    var s = TOUR[step];
    tipped[s.id] = true;
    goTo(s.id);
    setTimeout(function () { spotlight(s.id); }, reduceMotion.matches ? 0 : 450);
    var last = step === TOUR.length - 1;
    var actions = [];
    if (step > 0) actions.push({ id: "back", label: "← Back", run: function () { showStep(step - 1); } });
    actions.push({ id: "next", label: last ? "Finish ✓" : "Next →", primary: true, run: function () { if (last) endTour(true); else showStep(step + 1); } });
    if (!last) actions.push({ id: "end", label: "End tour", run: function () { endTour(false); } });
    say(s.text, { mode: "tour", actions: actions, step: step, total: TOUR.length });
  }

  function startTour() {
    touring = true;
    store.set("bit.greeted", "1");
    showStep(0);
  }

  function endTour(finished) {
    touring = false;
    store.set("bit.toured", "1");
    if (lit) lit.classList.remove("is-spotlit");
    if (finished) {
      robotClass("is-waving", 2900);
      say("Tour complete. Click me any time if you need a hand.", { mode: "tip", autoHide: 5000 });
    } else hide();
  }

  /* ---------- Menu when you click Bit ---------- */
  function menu() {
    say("Need a hand? I can walk you through the site, or you can jump straight to a section.", {
      mode: "menu",
      actions: [
        { id: "tour", label: store.get("bit.toured") ? "Tour again" : "Start tour", primary: true, run: startTour },
        { id: "jump", label: "Jump to… (Ctrl K)", run: function () { hide(); if (window.Site) window.Site.openPalette(); } },
        { id: "play", label: "Play the guitar", run: function () { hide(); goTo("guitar"); } }
      ]
    });
  }

  bot.addEventListener("click", function () {
    if (open && mode === "menu") hide();
    else if (touring) showStep(step);
    else menu();
  });
  closeBtn.addEventListener("click", function () {
    if (touring) endTour(false);
    else { if (mode === "tip") quiet = true; hide(); }
    bot.focus();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !open) return;
    var pal = document.getElementById("palette");
    if (pal && pal.open) return;
    if (touring) endTour(false); else hide();
  });

  /* ---------- One tip per section ---------- */
  var TIPS = {
    about: "Tip: the roles list shows what Ayush is active in right now.",
    education: "The rings fill to the real results: 90.25% and 90.4%.",
    skills: "Click the files on the left to switch skill groups.",
    projects: "Live demos open in a new tab; source links go to GitHub.",
    achievements: "Six medals and a trophy, all from one college fest.",
    guitar: "Hold a fret, then swipe across the strings on the body. Keys e a d g b play single strings.",
    contact: "Email is the quickest way to reach Ayush."
  };
  var quiet = false, tipTimer = 0;
  document.addEventListener("site:section", function (e) {
    var id = e.detail && e.detail.id;
    clearTimeout(tipTimer);
    if (touring || quiet || !TIPS[id] || tipped[id]) return;
    tipTimer = setTimeout(function () {
      if (touring || quiet || tipped[id]) return;
      if (open && mode !== "tip") return;
      tipped[id] = true;
      say(TIPS[id], { mode: "tip", autoHide: 6500 });
    }, 1100);
  });

  /* ---------- Bit grooves along with the guitar ---------- */
  var cheered = false, grooveAt = 0;
  document.addEventListener("guitar:note", function () {
    var now = Date.now();
    if (now - grooveAt > 450) { grooveAt = now; robotClass("is-grooving", 500); }
    if (!cheered && !touring) {
      cheered = true;
      tipped.guitar = true;
      say("Nice note! Try Jam Mode for chord pads and a rhythm to play along with.", { mode: "tip", autoHide: 5500 });
    }
  });

  /* ---------- First visit: wave and greet ---------- */
  setTimeout(function () { robotClass("is-waving", 2900); }, reduceMotion.matches ? 0 : 900);
  if (!store.get("bit.greeted")) {
    setTimeout(function () {
      if (open || touring) return;
      say("Hi, I'm Bit, Ayush's site guide. Want a quick tour? It takes about a minute.", {
        mode: "greet",
        actions: [
          { id: "tour", label: "Start tour", primary: true, run: startTour },
          { id: "skip", label: "I'll explore", run: function () { store.set("bit.greeted", "1"); say("Cool. I'll drop a tip here and there. Click me if you need anything.", { mode: "tip", autoHide: 4000 }); } }
        ]
      });
    }, 2600);
  }

  window.Guide = { startTour: startTour, say: say, hide: hide };
})();
