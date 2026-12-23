/* © 2026 Ayush Shaw. All rights reserved.
   A Y U, the site companion. A hand-drawn SVG character that follows the
   cursor, reacts to what the visitor does, comments on each section, answers
   a fixed set of questions and runs an optional tour.
   Every reply is written in advance from the page content; nothing is sent
   anywhere. Dynamic text always uses textContent. */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var host = $("#ayu");
  if (!host) return;

  var slot = $("#ayuSlot");
  var figure = $("#ayuFigure");
  var art = $("#ayuArt");
  var bubble = $("#ayuBubble");
  var sayEl = $("#ayuSay");
  var actionsEl = $("#ayuActions");
  var stepsEl = $("#ayuSteps");
  var bubbleClose = $("#ayuBubbleClose");
  var panel = $("#ayuPanel");
  var logEl = $("#ayuLog");
  var chipsEl = $("#ayuChips");
  var form = $("#ayuForm");
  var input = $("#ayuInput");
  var muteBtn = $("#ayuMute");
  var panelClose = $("#ayuPanelClose");

  var parts = {
    root: $(".a-root", art), head: $("#ayuHead"), face: $("#ayuFace"), hair: $("#ayuHairFront"),
    irisL: $("#ayuIrisL"), irisR: $("#ayuIrisR"),
    armL: $("#ayuArmL"), foreL: $("#ayuForeL"), armR: $("#ayuArmR"), foreR: $("#ayuForeR"),
    legL: $("#ayuLegL"), legR: $("#ayuLegR")
  };

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  var now = function () { return performance.now(); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var store = function (k, v) {
    try {
      if (v === undefined) return window.localStorage.getItem(k);
      window.localStorage.setItem(k, v);
    } catch (e) { /* storage blocked */ }
    return null;
  };
  var goTo = function (id) { if (window.Site) window.Site.goTo(id); };

  /* ================================================================
     Words. Facts come only from the page. A Y U talks about Ayush,
     never as Ayush.
     ================================================================ */
  var LINES = {
    home: [
      "Hey there! Scroll whenever you're ready, I'll keep up.",
      "Psst: press Ctrl K, or click me, to ask about Ayush.",
      "Software and hardware, both. The projects are a scroll away.",
      "There's a guitar further down that actually plays. Just saying.",
      "Looking for the CV? The Download CV button has it."
    ],
    about: [
      "This is the human behind the code. Fast learner, big explorer.",
      "Good feedback or bad, Ayush takes it and keeps improving.",
      "Curiosity: max. I checked.",
      "GDG on Campus, Campus Crew, Impulse 2026. Ayush likes being where things happen.",
      "Final goal: a dream job. And keep playing guitar. Priorities!"
    ],
    education: [
      "Class X: 100 out of 100 in Computer Applications. Not bad at all.",
      "First-year YGPA of 8.24, and semester 3 of B.Tech CSE (AI & ML) is underway.",
      "90.4% in Class X, 90.25% in Class XII. Consistent, right?",
      "Semester 1 SGPA: 8.86. Semester 3 is happening as we speak.",
      "Best Overall Performer back in 2014–15. Started early."
    ],
    skills: [
      "Python is the go-to: scripts, AI tools, projects, all of it.",
      "Hardware too: a solar drying machine, a robotic car and a safety glove in progress.",
      "Prompt engineering, generative AI, Firebase. Ayush likes the new stuff.",
      "Design counts as a skill here: fest graphics and drawing prizes.",
      "Communication and teamwork made the list. Hackathons need both."
    ],
    projects: [
      "Six projects, from a banking platform to a solar machine.",
      "Suryantra and PackSmart AI both came out of Smart India Hackathon 2026.",
      "That robotic car took 1st prize at the college TechFest.",
      "Most cards have a live demo or a repository. Go on, click one.",
      "Guardian Glove is still being built: a wearable safety glove for women."
    ],
    achievements: [
      "Bits to Bytes 2K26: 3 gold, 2 silver, 1 bronze and a trophy. At one fest!",
      "Ten certificates and counting.",
      "3rd place at the SIH 2025 internal hackathon, hardware track.",
      "Drawing prizes and a district karate bronze. That's range."
    ],
    interests: [
      "Guitar is Ayush's reset button. The one below plays real notes.",
      "Hit ▶ Perfect on the guitar if you'd like a song.",
      "Encyclopedias and visual dictionaries for fun. Respect.",
      "Minecraft at heart: building and exploring. That explains a lot.",
      "Jam Mode lets you strum chords along with a rhythm."
    ],
    arcade: [
      "Arcade time! Four games, all built from scratch by Ayush.",
      "Bug Sweeper: flag the bugs, open everything else. Very on brand for a developer.",
      "Block 2048 goes Bit, Nibble, Byte... all the way to Unicorn.",
      "Your best scores stay saved on this device. Go set a record."
    ],
    resume: [
      "Need it offline? The PDF is right there.",
      "Two A4 pages, printer friendly. Recruiters, this one's for you."
    ],
    contact: [
      "Email is the quickest way to reach Ayush.",
      "Open to internships, collabs, hackathons and jam sessions.",
      "Prefer chat? WhatsApp is listed too.",
      "The form opens your email app. Nothing is stored here."
    ]
  };

  var HOVER = {
    linkedin: ["LinkedIn: the professional side.", "Say hi on LinkedIn, Ayush is easy to talk to."],
    github: ["GitHub: where the code lives.", "The GitHub profile. Repositories inside."],
    instagram: ["Instagram: the less formal side.", "Instagram, for the off-duty Ayush."],
    x: ["That's the X account.", "X, formerly Twitter. Yes, it's still confusing."],
    email: ["Email works best.", "Drop a line, Ayush reads them."],
    cv: ["Good call. Everything fits on two pages.", "The PDF: education, projects, achievements."],
    "interest:guitar": ["Don't just look at it. Scroll down and play it."],
    "interest:gaming": ["Builder and explorer, in games and out of them."],
    "interest:reading": ["Encyclopedias. Ask Ayush a random fact sometime."],
    "interest:design": ["Those Impulse 2026 graphics? That's Ayush."],
    "interest:video": ["Video editing, now and then. When inspiration hits."],
    "interest:drawing": ["Drawing since school, with a pile of 1st prizes."],
    "interest:karate": ["District-level bronze. I'd stay polite."]
  };
  var PROJECT_LINES = [
    "{n}: nice pick. Links are at the bottom of the card.",
    "Ooh, {n}. Take a closer look.",
    "{n}! The tags show what it's built with."
  ];
  var NEAR_LINES = [
    "Oh, hi! Need something? Click me.",
    "Hey! Ask me anything about Ayush.",
    "Personal space! Kidding. Click me to chat.",
    "I see you. Want the quick tour?"
  ];
  var IDLE_LINES = [
    "Still there? Ask me anything, or keep scrolling.",
    "Quiet in here. Want me to show you around?"
  ];
  var WIN_LINES = ["Let's go! That's a win.", "Okay, you're good at this.", "Legendary move right there!"];
  var GAME_LINES = { bubbles: "Bubble Shooter: match three of a colour to pop them.", snake: "Snake! Arrow keys or swipe. Don't bite yourself.", sweeper: "Bug Sweeper: right-click or long-press to flag a bug.", blocks: "Block 2048: swipe or use arrow keys to merge tiles." };
  var GUITAR_LINES = [
    "Nice note! Try a chord next.",
    "Ooh, you play? Hit ▶ Perfect for the full song.",
    "Now we're jamming."
  ];

  /* ---------- Commands ---------- */
  var SITE_LINKS = {
    github: "https://github.com/Ayush280807",
    source: "https://github.com/Ayush280807/Ayush_CV",
    linkedin: "https://www.linkedin.com/in/ayush-shaw-314b07389/",
    instagram: "https://www.instagram.com/ayushyappss/",
    x: "https://x.com/AyushSh50731018",
    whatsapp: "https://wa.me/918481884270"
  };

  var COMMANDS = [
    { id: "self", keys: ["who are you", "what are you", "your name", "are you ai", "are you an ai", "are you real", "are you ayush", "chatgpt", "gpt", "bot", "a y u", "ayu", "robot"],
      reply: { text: "I'm A Y U, the companion on Ayush's site. I'm not Ayush, and I'm not an AI model: every reply I give was written in advance from what's on this page. Think of me as a friendly, slightly nosy guide." } },
    { id: "greet", keys: ["hi", "hello", "hey", "yo", "hii", "namaste", "sup", "good morning", "good evening", "good afternoon"],
      reply: { text: "Hey! Ask me about Ayush's projects, education, hobbies or socials. Or type help to see everything I know." } },
    { id: "thanks", keys: ["thanks", "thank you", "thx", "ty", "cool", "nice", "great", "awesome"],
      reply: { text: "Anytime! Anything else you'd like to see?" } },
    { id: "joke", keys: ["joke", "funny", "make me laugh"],
      reply: function () {
        return { text: pick("jokes", [
          "Why do programmers prefer dark mode? Because light attracts bugs.",
          "I'd tell you a UDP joke, but you might not get it.",
          "There are 10 kinds of people: those who read binary and those who don't.",
          "A SQL query walks into a bar, walks up to two tables and asks: can I join you?"
        ]) };
      } },
    { id: "about", label: "About Ayush", go: "about",
      keys: ["about", "about ayush", "who is ayush", "ayush", "bio", "introduce", "introduction", "tell me about", "background", "profile", "summary"],
      reply: { text: "Ayush Shaw is a B.Tech CSE (AI & ML) student in the 2nd year, 3rd semester, at Techno Bengal Institute of Technology (MAKAUT), West Bengal. Ayush builds software and hardware: a banking platform, two SIH 2026 projects, a Python management system and a prize-winning robotic car.",
        list: ["Fast learner and explorer", "Open to good and bad feedback", "Guitarist, graphic designer, reader"] } },
    { id: "personality", label: "Personality", go: "about",
      keys: ["personality", "character", "traits", "trait", "strengths", "strength", "nature", "kind of person", "characteristics", "attitude"],
      reply: { text: "In Ayush's own words: \"I'm a fast learner who loves exploring new things and unlocking new skills. I take both good and bad feedback, learn from it and keep improving. I'm always ready to fix things, including myself.\"",
        list: ["Curiosity: max, hunger for knowledge", "Good at talking with people and coordinating teams", "Teamwork: hackathons, fests and team projects", "Playstyle: builder and explorer"] } },
    { id: "goals", label: "Goals", go: "about",
      keys: ["goal", "goals", "future", "plan", "plans", "dream", "aim", "ambition", "next", "internship", "internships", "hire", "hiring", "job"],
      reply: { text: "Where Ayush is headed:",
        list: ["Now: semester 3, and building the Guardian Glove", "Next: unlock new skills (languages, tools, AI, hardware)", "Then: land internships", "Final goal: the dream job (and keep playing guitar!)"],
        after: "Open to internships, collabs and hackathons, so the contact section is a good next stop." } },
    { id: "cgpa", keys: ["cgpa", "cumulative", "overall gpa"], go: "education",
      reply: { text: "There's no CGPA on this site. What's published: Semester 1 SGPA 8.86, Semester 2 SGPA 7.71 and a first-year YGPA of 8.24. Semester 3 is in progress." } },
    { id: "education", label: "Education", go: "education",
      keys: ["education", "study", "studies", "college", "school", "university", "marks", "mark", "percentage", "result", "results", "grade", "grades", "sgpa", "ygpa", "gpa", "cgpa", "class 10", "class 12", "class x", "class xii", "10th", "12th", "icse", "isc", "btech", "b tech", "degree", "academics", "academic", "semester", "makaut", "tbit"],
      reply: { text: "B.Tech CSE (AI & ML) at Techno Bengal Institute of Technology (MAKAUT), now in semester 3.",
        list: ["Semester 1 SGPA: 8.86", "Semester 2 SGPA: 7.71", "First-year YGPA: 8.24", "Class XII, ISC 2025: 90.25% (Mathematics 94, Hindi 93, Computer Science 92)", "Class X, ICSE 2023: 90.4% (Computer Applications 100/100, Hindi 92, Geography 92, Mathematics 90)", "School: Grace Ling Liang English School, Kolkata"] } },
    { id: "skills", label: "Skills", go: "skills",
      keys: ["skill", "skills", "tech stack", "stack", "language", "languages", "python", "java", "c++", "cpp", "html", "tools", "technologies", "know", "programming", "coding"],
      reply: { text: "What Ayush works with:",
        list: ["Languages: Python, C++, Java, HTML", "AI: prompt engineering, generative AI, Firebase & AI, PWAs", "Python libraries: Tkinter, SQLite, NumPy, Matplotlib, unittest", "Hardware: prototyping, robotics, wearables", "Design: graphic design, video editing, drawing", "People: communication, teamwork, event management"] } },
    { id: "projects", label: "Projects", go: "projects",
      keys: ["project", "projects", "work", "portfolio", "built", "build", "made", "suryantra", "packsmart", "veridian", "bank", "banking", "repair", "robotic car", "car", "glove", "guardian", "demo", "apps", "app"],
      reply: { text: "Six projects so far:",
        list: ["Suryantra: solar agarbatti drying & packaging machine (SIH 2026)", "PackSmart AI: AI packaging assistant (SIH 2026)", "Veridian Bank: paperless banking platform, team project", "Electronics Repair Service Management System: Python, Tkinter, SQLite", "Smart Autonomous Robotic Car: 1st prize, TechFest", "Guardian Glove: wearable safety glove for women, in progress"] } },
    { id: "hobbies", label: "Hobbies", go: "interests",
      keys: ["hobby", "hobbies", "free time", "fun", "outside", "spare time", "pastime", "weekend"],
      reply: { text: "Off the keyboard, Ayush:",
        list: ["Plays guitar (the reset button)", "Games: Minecraft at heart, building and exploring", "Reads encyclopedias and visual dictionaries", "Does graphic design", "Edits videos now and then", "Draws (many 1st prizes)", "Trained in karate (district bronze)"] } },
    { id: "interests", label: "Interests", go: "interests",
      keys: ["interest", "interests", "passion", "passions", "likes", "loves", "enjoys"],
      reply: { text: "In tech, Ayush loves exploring and unlocking new skills: new languages, tools, AI and hardware, and building things in teams at hackathons. Outside tech: music, gaming, reading, design, drawing and video editing." } },
    { id: "talents", label: "Talents", go: "interests",
      keys: ["talent", "talents", "gifted", "good at", "special"],
      reply: { text: "Talents with something to show for them:",
        list: ["Drawing: many 1st prizes since school", "Karate: district-level bronze", "Graphic design: Impulse 2026 fest designer", "Guitar: plays acoustic", "Best Overall Performer of the Year, 2014–15"] } },
    { id: "guitar", label: "Guitar", go: "guitar",
      keys: ["guitar", "music", "song", "songs", "play", "perfect", "ed sheeran", "jam", "chord", "chords", "strum"],
      reply: { text: "Guitar is Ayush's reset button. The acoustic on this page is playable: hold a fret and strum over the soundhole, tap a chord, try Jam Mode, or play \"Perfect\" by Ed Sheeran.",
        actions: [{ label: "▶ Play Perfect", run: function () { var b = $("#songBtn"); if (b) { goTo("guitar"); b.click(); } } }] } },
    { id: "achievements", label: "Achievements", go: "achievements",
      keys: ["achievement", "achievements", "award", "awards", "prize", "prizes", "medal", "medals", "won", "win", "trophy", "certificate", "certificates", "certification", "certifications", "hackathon", "sih", "bits to bytes"],
      reply: { text: "Highlights:",
        list: ["Bits to Bytes 2K26: 3 gold, 2 silver, 1 bronze and a trophy", "1st prize at the college TechFest (robotic car)", "3rd place, SIH 2025 internal hackathon (hardware)", "Smart India Hackathon 2026: Suryantra and PackSmart AI", "100/100 in Computer Applications, ICSE 2023", "Best Overall Performer 2014–15, drawing prizes, karate bronze", "10 certificates, from be10X and Outskill to GDG and Unstop"] } },
    { id: "arcade", label: "Arcade", go: "arcade",
      keys: ["arcade", "game", "games", "play games", "play a game", "some games", "mini games", "bubble", "bubble shooter", "snake", "sweeper", "bug sweeper", "minesweeper", "2048", "block 2048"],
      reply: { text: "The arcade has four games Ayush built from scratch on an HTML canvas:",
        list: ["Bubble Shooter: aim, match 3, pop", "Snake: eat, grow, survive", "Bug Sweeper: find the hidden bugs", "Block 2048: merge Bit all the way to Unicorn"],
        after: "Best scores are saved on your device." } },
    { id: "resume", label: "Resume", go: "resume",
      keys: ["resume", "cv", "pdf", "download", "print", "curriculum"],
      reply: { text: "The CV is two A4 pages: education, skills, projects, achievements and roles.",
        links: [{ label: "Download PDF", href: "/cv/Ayush_Shaw_CV.pdf", download: true }, { label: "View online", href: "/cv/" }] } },
    { id: "github", label: "GitHub",
      keys: ["github", "git", "repo", "repos", "repository", "code", "source"],
      reply: { text: "Ayush's GitHub profile is github.com/Ayush280807. This site's own code is in the Ayush_CV repository.",
        links: [{ label: "Open GitHub", href: SITE_LINKS.github, ext: true }, { label: "This site's source", href: SITE_LINKS.source, ext: true }] } },
    { id: "linkedin", label: "LinkedIn",
      keys: ["linkedin", "linked in", "professional"],
      reply: { text: "Ayush on LinkedIn: in/ayush-shaw-314b07389.", links: [{ label: "Open LinkedIn", href: SITE_LINKS.linkedin, ext: true }] } },
    { id: "instagram", label: "Instagram",
      keys: ["instagram", "insta", "ig"],
      reply: { text: "Instagram: @ayushyappss.", links: [{ label: "Open Instagram", href: SITE_LINKS.instagram, ext: true }] } },
    { id: "twitter", label: "Twitter",
      keys: ["twitter", "x", "tweet", "tweets", "x com"],
      reply: { text: "On X (formerly Twitter): @AyushSh50731018.", links: [{ label: "Open X", href: SITE_LINKS.x, ext: true }] } },
    { id: "contact", label: "Contact", go: "contact",
      keys: ["contact", "email", "mail", "phone", "call", "number", "whatsapp", "reach", "message", "hire", "connect", "location", "where", "socials", "social"],
      reply: { text: "Reach Ayush here:",
        list: ["Email: ayushshaw280807@gmail.com", "Phone: +91 84818 84270", "WhatsApp: wa.me/918481884270", "Based in West Bengal, India"],
        links: [{ label: "Send an email", href: "mailto:ayushshaw280807@gmail.com" }, { label: "WhatsApp", href: SITE_LINKS.whatsapp, ext: true }] } },
    { id: "quiet", keys: ["quiet", "mute", "shut up", "stop talking", "silent", "be quiet", "unmute", "talk again"],
      reply: function () { setQuiet(!quiet); return { text: quiet ? "Quiet mode on. I'll only speak when you ask." : "Quiet mode off. I'll chip in now and then." }; } },
    { id: "tour", label: "Start tour",
      keys: ["tour", "start tour", "guide", "show me around", "walkthrough", "walk me through", "show around"],
      reply: function () { setTimeout(function () { closePanel(true); startTour(); }, 500); return { text: "Starting the tour. You can go back, skip or exit any time." }; } },
    { id: "help", label: "Help",
      keys: ["help", "commands", "command", "menu", "options", "what can you do", "how", "?"],
      reply: function () {
        return { text: "Ask in your own words or tap a suggestion. I know about:",
          list: ["About Ayush, personality and goals", "Education, skills and projects", "Hobbies, interests and talents", "Achievements, the arcade, resume and the guitar", "GitHub, LinkedIn, Instagram, Twitter and contact", "Start tour, or quiet mode if I talk too much"],
          after: "Tricks: drag me anywhere (or focus me and use the arrow keys), or double-click an empty spot and I'll run there. I'm scripted from this site's content, not an AI, so I can't answer things that aren't here." };
      } }
  ];
  var CHIP_IDS = ["about", "education", "skills", "projects", "hobbies", "interests", "talents", "achievements", "arcade", "resume", "guitar", "github", "linkedin", "instagram", "twitter", "contact", "tour", "help"];
  var byId = {};
  COMMANDS.forEach(function (c) { byId[c.id] = c; });

  /* shuffle-bag picking: no line repeats until the bag is empty */
  var bags = {};
  function pick(key, list) {
    if (!list || !list.length) return "";
    var bag = bags[key];
    if (!bag || !bag.length) {
      bag = list.map(function (_, i) { return i; });
      for (var i = bag.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = bag[i]; bag[i] = bag[j]; bag[j] = t; }
      bags[key] = bag;
    }
    return list[bag.pop()];
  }

  /* ================================================================
     Motion: pose targets eased every frame, loop sleeps when settled
     ================================================================ */
  var KEYS = ["ex", "ey", "hr", "hx", "hy", "lean", "aLs", "aLe", "aRs", "aRe", "lL", "lR", "bob"];
  var cur = {}, tgt = {}, extra = {};
  KEYS.forEach(function (k) { cur[k] = 0; tgt[k] = 0; extra[k] = 0; });
  var ptr = { x: 0, y: 0, has: false };
  var lookAt = null;           // { x, y, until }
  var gesture = null;          // { fn, start, dur }
  var raf = 0, lastT = 0;
  var near = false;
  var lastActivity = now();
  /* where the companion stands on screen when it is out of the hero */
  var pos = { x: 0, y: 0 }, dest = { x: 0, y: 0 };
  var runPhase = 0, runSpeed = 0, runDir = 0;
  var drag = null, dragEnd = -1e9, parkedUntil = 0, lastFollow = -1e9, visitT = 0;
  var parked = function () { return now() < parkedUntil; };

  function headPoint() {
    var r = art.getBoundingClientRect();
    var vb = art.viewBox.baseVal;
    if (!r.width || !vb || !vb.width) return { x: r.left + r.width / 2, y: r.top + r.height / 3, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    var s = Math.min(r.width / vb.width, r.height / vb.height);
    var ox = r.left + (r.width - vb.width * s) / 2;
    var oy = r.top + (r.height - vb.height * s) / 2;
    return { x: ox + (100 - vb.x) * s, y: oy + (104 - vb.y) * s, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  }

  function computeTargets(t) {
    KEYS.forEach(function (k) { extra[k] = 0; });
    var aim = null;
    if (runSpeed > 0.15) aim = { x: dest.x + (layout.w || 0) / 2, y: dest.y + 30 };
    else if (lookAt && lookAt.until > t) aim = lookAt;
    else if (ptr.has) aim = ptr;
    var hp = headPoint();
    if (aim) {
      var dx = aim.x - hp.x, dy = aim.y - hp.y;
      var dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      var reach = Math.min(1, dist / 160);
      tgt.ex = 3.6 * (dx / dist) * reach;
      tgt.ey = 3.4 * (dy / dist) * reach;
      tgt.hr = clamp(dx * 0.02, -10, 10);
      tgt.hx = clamp(dx * 0.014, -5, 5);
      tgt.hy = clamp(dy * 0.01, -3, 4);
      tgt.lean = clamp(dx * 0.003, -2.5, 2.5);
      if (finePointer.matches && aim === ptr) {
        var bx = ptr.x - hp.cx, by = ptr.y - hp.cy;
        var bd = Math.sqrt(bx * bx + by * by);
        if (!near && bd < 150) { near = true; onNear(); }
        else if (near && bd > 240) near = false;
      }
    } else {
      tgt.ex = 0; tgt.ey = 1; tgt.hr = 0; tgt.hx = 0; tgt.hy = 0; tgt.lean = 0;
    }
    if (tucked && mode === "dock") tgt.lean = side === "right" ? -9 : 9;
    tgt.aLs = 0; tgt.aLe = 0; tgt.aRs = 0; tgt.aRe = 0; tgt.lL = 0; tgt.lR = 0; tgt.bob = 0;
    if (runSpeed > 0.15) {
      /* running: legs and arms swing in opposition, body bobs and leans in */
      var sw = Math.sin(runPhase), amp = Math.min(1, runSpeed);
      tgt.lL = 30 * sw * amp; tgt.lR = -30 * sw * amp;
      tgt.aLs = -34 * sw * amp; tgt.aLe = -28 * amp; tgt.aRs = -34 * sw * amp; tgt.aRe = 28 * amp;
      tgt.bob = -Math.abs(Math.cos(runPhase)) * 6 * amp;
      tgt.lean = clamp(runDir * 8, -8, 8) * amp;
    }
    if (gesture) {
      var p = (t - gesture.start) / gesture.dur;
      if (p >= 1) gesture = null;
      else gesture.fn(p, (t - gesture.start) / 1000);
    }
  }

  function apply() {
    var f = function (n) { return n.toFixed(2); };
    var hr = cur.hr + extra.hr, hx = cur.hx + extra.hx, hy = cur.hy + extra.hy;
    parts.irisL.setAttribute("transform", "translate(" + f(cur.ex) + " " + f(cur.ey) + ")");
    parts.irisR.setAttribute("transform", "translate(" + f(cur.ex) + " " + f(cur.ey) + ")");
    parts.head.setAttribute("transform", "translate(" + f(hx) + " " + f(hy) + ") rotate(" + f(hr) + " 100 160)");
    parts.face.setAttribute("transform", "translate(" + f(hx * 0.6) + " " + f(hy * 0.5) + ")");
    parts.hair.setAttribute("transform", "translate(" + f(hx * 0.2) + " " + f(hy * 0.15) + ")");
    parts.root.setAttribute("transform", "translate(0 " + f(cur.bob + extra.bob) + ") rotate(" + f(cur.lean) + " 100 284)");
    parts.armL.setAttribute("transform", "rotate(" + f(cur.aLs) + " 68 184)");
    parts.foreL.setAttribute("transform", "rotate(" + f(cur.aLe) + " 59 212)");
    parts.armR.setAttribute("transform", "rotate(" + f(cur.aRs) + " 132 184)");
    parts.foreR.setAttribute("transform", "rotate(" + f(cur.aRe) + " 141 212)");
    parts.legL.setAttribute("transform", "rotate(" + f(cur.lL) + " 88 236)");
    parts.legR.setAttribute("transform", "rotate(" + f(cur.lR) + " 112 236)");
  }

  function locomote(dt) {
    if (mode === "hero") { runSpeed = 0; return false; }
    if (drag && drag.on) return true;
    var dx = dest.x - pos.x, dy = dest.y - pos.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 0.6) {
      pos.x = dest.x; pos.y = dest.y;
      if (runSpeed > 0) { runSpeed = 0; onArrive(); }
      host.style.transform = "translate(" + pos.x.toFixed(1) + "px," + pos.y.toFixed(1) + "px)";
      return false;
    }
    if (reduce.matches) { pos.x = dest.x; pos.y = dest.y; }
    else {
      var speed = Math.min(0.9, 0.2 + dist / 420);           // px per ms: quick start, eases in at the end
      var step = Math.min(dist, speed * dt);
      pos.x += dx / dist * step; pos.y += dy / dist * step;
      runSpeed = Math.min(1, dist / 60);
      runDir = dx / dist;
      runPhase += dt * 0.024;
    }
    host.style.transform = "translate(" + pos.x.toFixed(1) + "px," + pos.y.toFixed(1) + "px)";
    return true;
  }

  function frame(t) {
    raf = 0;
    var dt = lastT ? Math.min(64, t - lastT) : 16.7;
    lastT = t;
    var walking = locomote(dt);
    computeTargets(t);
    var moving = walking;
    for (var i = 0; i < KEYS.length; i++) {
      var k = KEYS[i];
      var base = k.charAt(0) === "a" || k.charAt(0) === "l" ? 0.22 : (k === "ex" || k === "ey" ? 0.25 : 0.12);
      var a = reduce.matches ? 1 : 1 - Math.pow(1 - base, dt / 16.7);
      var d = tgt[k] - cur[k];
      if (Math.abs(d) > 0.02) { cur[k] += d * a; moving = true; } else cur[k] = tgt[k];
    }
    apply();
    if (moving || gesture || talking || (lookAt && lookAt.until > t)) raf = requestAnimationFrame(frame);
    else lastT = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  /* ---------- Gestures ---------- */
  var env = function (p, a, b) { return p < a ? p / a : p > 1 - b ? (1 - p) / b : 1; };
  var smooth = function (x) { return x * x * (3 - 2 * x); };
  function towardContent() {
    var r = figure.getBoundingClientRect();
    return r.left + r.width / 2 > window.innerWidth / 2 ? -1 : 1;
  }
  function play(name) {
    if (reduce.matches) return;
    var dir = towardContent();
    var g = GESTURES[name];
    if (!g) return;
    gesture = { fn: function (p, s) { g.fn(p, s, dir); }, start: now(), dur: g.dur };
    kick();
  }
  var GESTURES = {
    wave: { dur: 1900, fn: function (p, s, dir) {
      var e = smooth(env(p, 0.18, 0.2));
      var swing = Math.sin(s * Math.PI * 2 * 2.1) * 22;
      if (dir < 0) { tgt.aLs = 148 * e; tgt.aLe = (12 + swing) * e; }
      else { tgt.aRs = -148 * e; tgt.aRe = (-12 + swing) * e; }
      extra.hr = 3 * e * -dir;
    } },
    point: { dur: 1700, fn: function (p, s, dir) {
      var e = smooth(env(p, 0.2, 0.25));
      if (dir < 0) { tgt.aLs = 78 * e; tgt.aLe = 14 * e; }
      else { tgt.aRs = -78 * e; tgt.aRe = -14 * e; }
    } },
    nod: { dur: 900, fn: function (p) {
      extra.hy = Math.sin(p * Math.PI * 4) * 2.4 * (1 - p);
      extra.hr = Math.sin(p * Math.PI * 2) * 1.5 * (1 - p);
    } },
    bob: { dur: 420, fn: function (p) { extra.hy = Math.sin(p * Math.PI) * 2.2; } },
    hop: { dur: 620, fn: function (p) { extra.bob = -Math.sin(p * Math.PI) * 16; tgt.aLs = 40 * Math.sin(p * Math.PI); tgt.aRs = -40 * Math.sin(p * Math.PI); } },
    shrug: { dur: 1300, fn: function (p) {
      var e = smooth(env(p, 0.25, 0.3));
      tgt.aLs = 28 * e; tgt.aLe = -62 * e; tgt.aRs = -28 * e; tgt.aRe = 62 * e;
      extra.hr = 5 * e; extra.hy = -1.5 * e;
    } },
    cheer: { dur: 1800, fn: function (p, s) {
      var e = smooth(env(p, 0.18, 0.22));
      var w = Math.sin(s * Math.PI * 2 * 2.4) * 14;
      tgt.aLs = 150 * e; tgt.aLe = (10 + w) * e; tgt.aRs = -150 * e; tgt.aRe = (-10 - w) * e;
      extra.hy = Math.sin(s * Math.PI * 2 * 2.4) * 1.5 * e;
    } }
  };

  /* ---------- Face: blinking and expressions ---------- */
  var baseExpr = "smile";
  var exprTimer = 0;
  function setExpr(name, ms) {
    clearTimeout(exprTimer);
    art.setAttribute("data-expr", name);
    art.classList.toggle("is-happy", name === "grin");
    if (ms) exprTimer = setTimeout(function () { if (!talking) { art.setAttribute("data-expr", baseExpr); art.classList.remove("is-happy"); } }, ms);
  }
  function brows(cls, ms) {
    art.classList.add(cls);
    setTimeout(function () { art.classList.remove(cls); }, ms || 900);
  }
  function blink() {
    if (!document.hidden) {
      art.classList.add("is-blink");
      setTimeout(function () { art.classList.remove("is-blink"); }, 110);
      if (Math.random() < 0.18) setTimeout(function () {
        art.classList.add("is-blink");
        setTimeout(function () { art.classList.remove("is-blink"); }, 100);
      }, 240);
    }
    setTimeout(blink, 2400 + Math.random() * 3800);
  }
  setTimeout(blink, 1800);

  /* ================================================================
     Placement: the hero stage first; after that A Y U runs around the
     page edges (side gutters on wide screens, the bottom corners and
     top edge on smaller ones) and never parks on top of a control.
     ================================================================ */
  var mode = "hero";
  var side = "right";
  var vert = "bottom";
  var inHero = true;
  var tucked = false;              // leaning in from the screen edge
  var layout = {};
  var headerH = function () { var hd = $(".site-header"); return hd ? hd.offsetHeight : 64; };

  function measure() {
    var w = document.documentElement.clientWidth, ih = window.innerHeight;
    var cw = Math.min(w - 40, 1120);
    var gutter = (w - cw) / 2;
    /* the margin beside the content: from about 1265px wide it fits there and covers nothing */
    var fw = Math.min(clamp(ih * 0.3, 170, 250) * 200 / 292, gutter - 8);
    var h = fw * 292 / 200;
    if (ih >= 480 && fw >= 62) return { mode: "side", h: h, w: fw, gutter: gutter, edge: (gutter - fw) / 2 };
    h = w < 600 ? 104 : 132;
    return { mode: "dock", h: h, w: h * 200 / 292, gutter: gutter, edge: w < 600 ? 8 : 14 };
  }

  function spot(sd, vt) {
    var L = layout, top = headerH() + 18, bottom = window.innerHeight - L.h - 10;
    var x = sd === "right" ? document.documentElement.clientWidth - L.edge - L.w : L.edge;
    var y = vt === "top" ? top : vt === "mid" ? (top + bottom) / 2 : bottom;
    return { x: x, y: Math.max(top, y), left: x, top: y, right: x + L.w, bottom: y + L.h, width: L.w, height: L.h };
  }

  function goSpot(prefSide, prefVert, run) {
    if (mode === "hero") return;
    vert = prefVert;
    if (layout.mode === "dock") { goClear(prefSide, spot(prefSide, prefVert).y, run); return; }
    var s = spot(prefSide, prefVert);
    settle(prefSide, s.x, s.y, false, run);
  }

  function settle(sd, x, y, tuck, run) {
    side = sd; tucked = tuck;
    host.setAttribute("data-side", side);
    host.setAttribute("data-vert", y < headerH() + 140 ? "below" : "above");
    dest.x = x; dest.y = y;
    fitBubble();
    if (!run) { pos.x = dest.x; pos.y = dest.y; host.style.transform = "translate(" + pos.x + "px," + pos.y + "px)"; }
    placePanel();
    kick();
  }

  /* Small screens have no free margin. Try places down both edges and take the
     one that hides the least; if every place would hide something, lean in
     from the edge instead and leave the text readable. */
  function goClear(prefSide, prefY, run) {
    var L = layout, vw = document.documentElement.clientWidth, ih = window.innerHeight;
    var top = headerH() + 12, bottom = Math.max(top, ih - L.h - 10);
    var pickBest = function (inset) {
      var found = null;
      for (var j = 0; j < 2; j++) {
        var sd = j ? (prefSide === "left" ? "right" : "left") : prefSide;
        var x = sd === "right" ? vw - L.w - inset : inset;
        for (var i = 0; i < 7; i++) {
          var y = top + (bottom - top) * i / 6;
          var cover = covers(Math.max(0, x), y, Math.min(vw, x + L.w), y + L.h);
          var cost = cover * 100 + Math.abs(y - prefY) / ih * 40 + j * 12;
          if (!found || cost < found.cost) found = { cost: cost, cover: cover, side: sd, x: x, y: y };
        }
      }
      return found;
    };
    var best = pickBest(L.edge);
    var tuck = best.cover > 0 && bubble.hidden && !tour.active;
    if (tuck) best = pickBest(-L.w * 0.6);
    settle(best.side, best.x, best.y, tuck, run);
  }

  /* wander somewhere new: a different height, sometimes the other side */
  function roam(force) {
    if (mode === "hero" || tour.active && !force) return;
    var verts = layout.mode === "side" ? ["top", "mid", "bottom"] : ["bottom", "bottom", "top"];
    var v = verts[Math.floor(Math.random() * verts.length)];
    if (v === vert && layout.mode === "side") v = vert === "bottom" ? "mid" : "bottom";
    var s = Math.random() < (layout.mode === "side" ? 0.3 : 0.45) ? (side === "right" ? "left" : "right") : side;
    goSpot(s, v, true);
  }

  function onArrive() {
    /* the page may have scrolled during the run: is this spot still free? */
    clearTimeout(scrollT);
    scrollT = setTimeout(checkClear, 160);
    setExpr("smile", 600);
    if (!reduce.matches && !tucked && Math.random() < 0.35 && !gesture) play(Math.random() < 0.5 ? "hop" : "wave");
  }

  function applyLayout() {
    host.style.setProperty("--ayu-h", (layout.h || 130).toFixed(0) + "px");
    host.style.setProperty("--ayu-w", (layout.w || 90).toFixed(0) + "px");
    bubble.style.maxWidth = mode === "side" ? Math.max(220, Math.min(300, layout.gutter + 40)).toFixed(0) + "px" : "";
  }

  function setMode(next) {
    var prev = mode;
    var from = figure.getBoundingClientRect();
    mode = next;
    host.setAttribute("data-mode", next);
    applyLayout();
    if (next === "hero") {
      host.style.transform = "";
      host.setAttribute("data-side", "right");
      if (host.parentNode !== slot) slot.appendChild(host);
      runSpeed = 0;
      if (!reduce.matches && prev !== next) figure.animate([{ opacity: 0, transform: "translateY(16px) scale(.9)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.2,.7,.2,1)" });
    } else {
      if (host.parentNode !== document.body) document.body.appendChild(host);
      if (prev === "hero" && from.width) {
        /* run out of the hero stage to the edge */
        pos.x = clamp(from.left + from.width / 2 - layout.w / 2, 0, window.innerWidth - layout.w);
        pos.y = clamp(from.bottom - layout.h, headerH(), window.innerHeight - layout.h);
        host.style.transform = "translate(" + pos.x + "px," + pos.y + "px)";
        goSpot(side, layout.mode === "side" ? "mid" : "bottom", true);
        if (reading()) followCard(lastHoverEl);
      } else goSpot(side, vert, prev === next);
    }
    placePanel();
  }

  function updateMode() {
    layout = measure();
    var want = inHero ? "hero" : layout.mode;
    if (want !== mode) setMode(want);
    else { applyLayout(); if (mode !== "hero") goSpot(side, vert, false); }
  }

  var stage = $(".hero-stage");
  if ("IntersectionObserver" in window && stage) {
    new IntersectionObserver(function (entries) {
      var en = entries[entries.length - 1];
      inHero = en.isIntersecting && en.intersectionRatio >= 0.35;
      updateMode();
    }, { threshold: [0, 0.35, 0.6] }).observe(stage);
  }
  var resizeT = 0;
  window.addEventListener("resize", function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(updateMode, 150);
  }, { passive: true });
  layout = measure();

  /* how much a rectangle would hide: 0 nothing, 1 text or a picture, 3 a control */
  var INTERACTIVE = "a, button, input, textarea, select, label, summary, canvas, [role='button'], .fret-cell, .strum-zone, .g-btn, .jam-pad";
  function hasTextIn(el, l, t, r, b) {
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType !== 3 || !n.nodeValue.trim()) continue;
      var range = document.createRange();
      range.selectNodeContents(n);
      var rects = range.getClientRects();
      for (var i = 0; i < rects.length; i++) {
        var q = rects[i];
        if (q.left < r && q.right > l && q.top < b && q.bottom > t) return true;
      }
    }
    return false;
  }
  function covers(l, t, r, b) {
    if (!document.elementsFromPoint) return 0;
    var seen = [], worst = 0;
    for (var i = 0; i < 3; i++) {
      for (var j = 0; j < 5; j++) {
        var stack = document.elementsFromPoint(l + 2 + (r - l - 4) * i / 2, t + 2 + (b - t - 4) * j / 4);
        for (var k = 0; k < stack.length; k++) {
          var el = stack[k];
          if (seen.indexOf(el) >= 0 || host.contains(el) || panel.contains(el)) continue;
          seen.push(el);
          if (el.closest(INTERACTIVE)) return 3;
          if (el.tagName === "IMG" || hasTextIn(el, l, t, r, b)) worst = 1;
        }
      }
    }
    return worst;
  }
  /* after a scroll: stay if the spot is still free, otherwise find a better one */
  function checkClear() {
    if (mode !== "dock" || runSpeed > 0.15 || parked() || drag || !panel.hidden) return;
    if (!tucked && !covers(dest.x, dest.y, dest.x + layout.w, dest.y + layout.h)) return;
    goClear(side, dest.y, true);
  }
  var scrollT = 0;
  window.addEventListener("scroll", function () {
    lastActivity = now();
    clearTimeout(scrollT);
    scrollT = setTimeout(checkClear, 160);
  }, { passive: true });

  /* every so often, stretch the legs */
  (function wander() {
    setTimeout(function () {
      if (!document.hidden && mode !== "hero" && !tour.active && bubble.hidden && panel.hidden && runSpeed === 0 && !parked() && !reading()) roam();
      wander();
    }, 14000 + Math.random() * 12000);
  })();

  /* ================================================================
     Speech bubble
     ================================================================ */
  var live = document.createElement("p");
  live.className = "sr-only";
  live.setAttribute("aria-live", "polite");
  document.body.appendChild(live);
  bubble.removeAttribute("role");
  bubble.setAttribute("aria-live", "off");

  var typeTimer = 0, hideTimer = 0, talkTimer = 0;
  var talking = false;
  var lastSpoke = -1e9;
  var bubbleHeld = false;
  var persistent = false;
  var fullText = "";

  function stopTalking() {
    talking = false;
    clearInterval(talkTimer);
    setExpr(baseExpr);
  }
  function startTalking() {
    if (reduce.matches) return;
    talking = true;
    var seq = ["open", "smile", "o", "smile", "open", "neutral"];
    var i = 0;
    clearInterval(talkTimer);
    talkTimer = setInterval(function () { art.setAttribute("data-expr", seq[i++ % seq.length]); }, 115);
    kick();
  }

  function makeAction(a) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ayu-act" + (a.primary ? " is-primary" : "");
    b.textContent = a.label;
    if (a.disabled) b.disabled = true;
    b.addEventListener("click", function (e) { e.stopPropagation(); a.run(); });
    return b;
  }

  function say(text, opts) {
    opts = opts || {};
    clearTimeout(typeTimer); clearTimeout(hideTimer);
    persistent = !!opts.persist;
    bubble.hidden = false;
    if (tucked) goClear(side, dest.y, true);
    bubble.style.animation = "none";
    void bubble.offsetWidth;
    bubble.style.animation = "";
    actionsEl.textContent = "";
    (opts.actions || []).forEach(function (a) { actionsEl.appendChild(makeAction(a)); });
    stepsEl.textContent = "";
    if (opts.steps) {
      for (var s = 0; s < opts.steps.total; s++) {
        var dot = document.createElement("i");
        if (s <= opts.steps.at) dot.className = "on";
        stepsEl.appendChild(dot);
      }
    }
    fullText = text;
    fitBubble();
    if (!opts.expr) opts.expr = /!/.test(text) ? "grin" : "smile";
    if (/\?/.test(text)) brows("brows-up", 1400);
    live.textContent = "A Y U: " + text;
    lastSpoke = now();
    if (reduce.matches) {
      sayEl.textContent = text;
      setExpr(opts.expr || "smile", 1500);
    } else {
      sayEl.textContent = "";
      var i = 0;
      startTalking();
      var step = function () {
        i = Math.min(text.length, i + 2);
        sayEl.textContent = text.slice(0, i);
        if (i < text.length) typeTimer = setTimeout(step, 22);
        else { stopTalking(); if (opts.expr) setExpr(opts.expr, 1600); }
      };
      step();
    }
    if (!persistent) scheduleHide(Math.max(5200, 2400 + text.length * 55));
    if (opts.gesture) play(opts.gesture);
    return true;
  }
  /* measured with the full line, so it stays put while the text types out */
  function fitBubble() {
    if (bubble.hidden) return;
    var shown = sayEl.textContent;
    sayEl.textContent = fullText;
    bubble.style.marginLeft = bubble.style.marginRight = bubble.style.marginTop = "";
    bubble.style.minWidth = "";
    placeBubble();
    sayEl.textContent = shown;
  }
  function placeBubble() {
    if (mode === "hero") {
      /* low screens: lift it so the buttons are not cut off */
      var fig = figure.getBoundingClientRect(), top = fig.top + fig.height * 0.58;
      var low = top + bubble.offsetHeight + 12 - window.innerHeight;
      if (low > 0 && fig.top >= 0) bubble.style.marginTop = -Math.min(low, fig.height * 0.4).toFixed(0) + "px";
      return;
    }
    var bw = bubble.offsetWidth, bh = bubble.offsetHeight, vw = document.documentElement.clientWidth;
    var over = dest.y - bh - 12 >= headerH(), under = dest.y + layout.h + bh + 12 <= window.innerHeight;
    if (!over && under) host.setAttribute("data-vert", "below");
    else if (over && !under) host.setAttribute("data-vert", "above");
    bubble.style.minWidth = bw + "px";
    var left = side === "right" ? dest.x + layout.w - bw : dest.x;
    var shift = clamp(left, 8, Math.max(8, vw - bw - 8)) - left;
    if (side === "right") bubble.style.marginRight = -shift + "px";
    else bubble.style.marginLeft = shift + "px";
  }
  function scheduleHide(ms) {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () { if (bubbleHeld) scheduleHide(2500); else hideBubble(); }, ms);
  }
  function hideBubble() {
    clearTimeout(typeTimer); clearTimeout(hideTimer);
    if (talking) stopTalking();
    bubble.hidden = true;
    persistent = false;
    clearTimeout(scrollT);
    scrollT = setTimeout(checkClear, 400);
  }
  bubble.addEventListener("pointerenter", function () { bubbleHeld = true; });
  bubble.addEventListener("pointerleave", function () { bubbleHeld = false; });
  bubble.addEventListener("focusin", function () { bubbleHeld = true; });
  bubble.addEventListener("focusout", function () { bubbleHeld = false; });
  bubbleClose.addEventListener("click", function (e) {
    e.stopPropagation();
    if (tour.active) endTour(false); else hideBubble();
  });

  /* proactive lines wait their turn: never during the tour, while the
     panel is open, while the visitor types, or too soon after the last */
  var quiet = store("ayu.quiet") === "1";
  function typing() {
    var a = document.activeElement;
    return a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.tagName === "SELECT") && !panel.contains(a);
  }
  function canChime(gap) {
    if (quiet || tour.active || !panel.hidden || document.hidden || typing()) return false;
    if (!bubble.hidden && persistent) return false;
    return now() - lastSpoke > (gap || 16000);
  }

  /* ================================================================
     Reactions
     ================================================================ */
  function onNear() {
    setExpr("grin", 1400);
    brows("brows-up", 800);
    if (canChime(30000) && Math.random() < 0.45) say(pick("near", NEAR_LINES), { proactive: true });
  }

  document.addEventListener("pointermove", function (e) {
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.has = true;
    lastActivity = now();
    kick();
  }, { passive: true });

  document.addEventListener("pointerdown", function (e) {
    lastActivity = now();
    if (e.pointerType !== "mouse") {
      lookAt = { x: e.clientX, y: e.clientY, until: now() + 1400 };
      kick();
    }
  }, { passive: true });

  var lastHoverEl = null, lastHoverLine = -1e9;
  document.addEventListener("pointerover", function (e) {
    if (!finePointer.matches || !e.target.closest) return;
    var el = e.target.closest("[data-ayu-hover], .btn, .link, .social, .s-card, .spot, .g-btn, .site-nav a");
    if (!el || el === lastHoverEl || host.contains(el) || panel.contains(el)) return;
    lastHoverEl = el;
    followCard(el);
    var r = el.getBoundingClientRect();
    lookAt = { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 60), until: now() + 1500 };
    kick();
    if (el.matches(".btn, .link, .social, .s-card, .g-btn, [data-ayu-hover]")) { setExpr("smile", 1200); brows("brows-up", 600); }
    var key = el.getAttribute("data-ayu-hover");
    if (!key) return;
    if (now() - lastHoverLine < 22000 || !canChime(12000) || Math.random() > 0.4) return;
    var line = "";
    if (key.indexOf("project:") === 0) line = pick("proj", PROJECT_LINES).replace("{n}", key.slice(8));
    else if (HOVER[key]) line = pick("h-" + key, HOVER[key]);
    if (line) { lastHoverLine = now(); say(line, { proactive: true, expr: "grin" }); }
  });
  document.addEventListener("pointerout", function (e) {
    if (lastHoverEl && (!e.relatedTarget || !lastHoverEl.contains(e.relatedTarget))) lastHoverEl = null;
  });

  /* ================================================================
     Hands-on: carry it, call it over, it walks to what you read
     ================================================================ */
  var DROP_LINES = ["Wheee! Nice spot.", "Okay, I'll hang out here for a bit.", "Smooth landing!", "Ha, that tickles. Right here then.", "New view, I like it."];
  var CALL_LINES = ["On my way!", "Coming!", "You called?", "Zoom zoom!"];
  function sendTo(x, y, sd) {
    tucked = false;
    dest.x = clamp(x, 4, document.documentElement.clientWidth - layout.w - 4);
    dest.y = clamp(y, headerH() + 4, window.innerHeight - layout.h - 6);
    if (sd) { side = sd; host.setAttribute("data-side", sd); }
    host.setAttribute("data-vert", dest.y < headerH() + 140 ? "below" : "above");
    fitBubble();
    kick();
  }
  /* the mouse is on a card: stay beside it instead of wandering off */
  var CARDS = ".zz, .glass, .arc-card, .h-card, .cert";
  function reading() { return !!(lastHoverEl && document.contains(lastHoverEl) && lastHoverEl.closest(CARDS)); }
  var followT = 0;
  function followCard(el) {
    clearTimeout(followT);
    if (mode === "hero" || tour.active || parked() || drag || !bubble.hidden && persistent) return;
    var card = el.closest(CARDS);
    if (!card) return;
    var pause = 1400 - (now() - lastFollow);
    if (pause > 0) {
      followT = setTimeout(function () { if (lastHoverEl === el) followCard(el); }, pause);
      return;
    }
    var r = card.getBoundingClientRect();
    var y = clamp(r.top + Math.min(40, r.height / 4), headerH() + 18, window.innerHeight - layout.h - 10);
    var sd = r.left + r.width / 2 < window.innerWidth / 2 ? "left" : "right";
    if (Math.abs(y - pos.y) < 70 && sd === side) return;
    lastFollow = now();
    if (layout.mode === "dock") goClear(sd, y, true);
    else sendTo(spot(sd, "top").x, y, sd);
  }
  figure.style.touchAction = "none";
  figure.addEventListener("pointerdown", function (e) {
    if (mode === "hero" || tour.active || e.button > 0) return;
    drag = { x: e.clientX, y: e.clientY, ox: e.clientX - pos.x, oy: e.clientY - pos.y, id: e.pointerId, on: false, lx: e.clientX };
  });
  document.addEventListener("pointermove", function (e) {
    if (!drag) return;
    if (!drag.on) {
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 7) return;
      drag.on = true;
      tucked = false;
      try { figure.setPointerCapture(drag.id); } catch (_) {}
      host.classList.add("is-dragging");
      hideBubble();
      setExpr("o");
      art.classList.add("brows-up");
    }
    pos.x = dest.x = clamp(e.clientX - drag.ox, 0, window.innerWidth - layout.w);
    pos.y = dest.y = clamp(e.clientY - drag.oy, headerH(), window.innerHeight - layout.h);
    host.style.transform = "translate(" + pos.x.toFixed(1) + "px," + pos.y.toFixed(1) + "px)";
    runSpeed = 0.7; runDir = e.clientX >= drag.lx ? 1 : -1; runPhase += 0.35; drag.lx = e.clientX;
    kick();
  });
  function endDrag() {
    if (!drag) return;
    var was = drag.on;
    drag = null;
    if (!was) return;
    dragEnd = now();
    parkedUntil = now() + 45000;
    runSpeed = 0;
    host.classList.remove("is-dragging");
    art.classList.remove("brows-up");
    side = pos.x + layout.w / 2 < window.innerWidth / 2 ? "left" : "right";
    host.setAttribute("data-side", side);
    host.setAttribute("data-vert", pos.y < headerH() + 140 ? "below" : "above");
    play("hop");
    say(pick("drop", DROP_LINES), { expr: "grin" });
  }
  figure.addEventListener("keydown", function (e) {
    var step = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key];
    if (!step || mode === "hero" || tour.active) return;
    e.preventDefault();
    var x = dest.x + step[0];
    parkedUntil = now() + 45000;
    sendTo(x, dest.y + step[1], x + layout.w / 2 < window.innerWidth / 2 ? "left" : "right");
  });
  document.addEventListener("pointerup", endDrag);
  document.addEventListener("pointercancel", endDrag);

  /* double-click empty space: it runs over, then heads back after a while */
  document.addEventListener("dblclick", function (e) {
    if (mode === "hero" || tour.active || !e.target.closest) return;
    if (e.target.closest("p, h1, h2, h3, h4, li, dd, dt, a, button, input, textarea, select, label, canvas, img, .glass, .ayu-host, .ayu-panel, .music, .tag")) return;
    var sel = window.getSelection && window.getSelection();
    if (sel && sel.removeAllRanges) sel.removeAllRanges();
    sendTo(e.clientX - layout.w / 2, e.clientY - layout.h + 8, e.clientX < window.innerWidth / 2 ? "left" : "right");
    parkedUntil = now() + 9000;
    say(pick("call", CALL_LINES), { expr: "grin" });
    clearTimeout(visitT);
    visitT = setTimeout(function () { if (!drag && !parked() && mode !== "hero") goSpot(side, layout.mode === "side" ? "mid" : "bottom", true); }, 9500);
  });

  /* a click on empty space: a quick look */
  document.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "mouse" || !e.target.closest || e.target.closest("a, button, input, textarea, .ayu-host, .ayu-panel")) return;
    lookAt = { x: e.clientX, y: e.clientY, until: now() + 1200 };
    brows("brows-up", 500);
    kick();
  }, { passive: true });

  /* new best score in any game */
  document.addEventListener("arcade:best", function () {
    if (!quiet) { setExpr("grin", 1600); play("cheer"); }
  });

  /* section awareness: a line after a short dwell, first visits first */
  var seen = {};
  var dwellT = 0;
  var currentSection = "home";
  document.addEventListener("site:section", function (e) {
    currentSection = e.detail.id;
    if (Math.random() < 0.6 && !parked()) setTimeout(function () { if (!parked() && !reading() && (bubble.hidden || !persistent)) roam(); }, 300);
    clearTimeout(dwellT);
    var id = currentSection;
    dwellT = setTimeout(function () {
      if (id !== currentSection || !LINES[id]) return;
      if (id === "home" && !seen.home) { seen.home = true; return; }
      var first = !seen[id];
      seen[id] = true;
      if (!first && Math.random() > 0.3) return;
      if (!canChime(first ? 9000 : 20000)) return;
      say(pick("sec-" + id, LINES[id]), { proactive: true, gesture: "point" });
    }, 1500);
  });

  /* idle nudge, twice per visit at most */
  var idleCount = 0;
  setInterval(function () {
    if (idleCount >= 2 || now() - lastActivity < 40000 || !canChime(30000)) return;
    idleCount++;
    say(pick("idle", IDLE_LINES), { proactive: true, gesture: "wave",
      actions: [{ label: "Take the tour", primary: true, run: startTour }, { label: "Ask something", run: function () { openPanel(); } }] });
  }, 5000);

  /* the guitar: nod along, and say something the first time */
  var lastBob = 0, guitarSaid = false;
  document.addEventListener("guitar:note", function () {
    var t = now();
    lastActivity = t;
    if (t - lastBob > 260 && !gesture) { lastBob = t; play("bob"); }
    setExpr("grin", 900);
    if (!guitarSaid && canChime(6000)) { guitarSaid = true; say(pick("guitar", GUITAR_LINES), { proactive: true }); }
  });

  /* the arcade: cheer for wins, tips when a game opens */
  document.addEventListener("arcade:win", function () {
    play("cheer"); setExpr("grin", 1800); brows("brows-up", 1000);
    if (!quiet && panel.hidden && !tour.active) say(pick("win", WIN_LINES), { expr: "grin" });
  });
  document.addEventListener("arcade:open", function (e) {
    var g = e.detail && GAME_LINES[e.detail.game];
    if (g && canChime(8000)) say(g, { proactive: true, gesture: "point" });
  });

  /* figure: click or tap to talk */
  figure.addEventListener("click", function () {
    if (tour.active || now() - dragEnd < 350) return;
    setExpr("grin", 1000);
    if (panel.hidden) { play("wave"); openPanel(); } else closePanel();
  });

  /* ================================================================
     Talk panel
     ================================================================ */
  var opener = null;
  function placePanel() {
    var right = 18;
    if (!panel.hidden && mode === "side" && side === "right" && window.innerWidth > 600) {
      right = Math.round((layout.edge || 18) + (layout.w || 0) + 18);
    }
    panel.style.setProperty("--ayu-panel-right", right + "px");
  }
  function openPanel(fromEl) {
    if (tour.active) endTour(false);
    opener = fromEl || document.activeElement;
    hideBubble();
    panel.hidden = false;
    host.classList.add("panel-open");
    figure.setAttribute("aria-expanded", "true");
    document.querySelectorAll("[data-ayu-open]").forEach(function (b) { b.setAttribute("aria-expanded", "true"); });
    placePanel();
    if (!logEl.children.length) {
      addMsg("ayu", { text: "Hi, I'm A Y U. Ask me about Ayush: projects, education, skills, hobbies or socials. Tap a suggestion or type help. My replies are scripted from this site, so I'm quick, but not a mind reader." });
    }
    setTimeout(function () { input.focus({ preventScroll: true }); }, 30);
  }
  function closePanel(silent) {
    if (panel.hidden) return;
    panel.hidden = true;
    host.classList.remove("panel-open");
    figure.setAttribute("aria-expanded", "false");
    document.querySelectorAll("[data-ayu-open]").forEach(function (b) { b.setAttribute("aria-expanded", "false"); });
    placePanel();
    if (!silent && opener && opener.focus && document.contains(opener)) opener.focus({ preventScroll: true });
  }
  document.querySelectorAll("[data-ayu-open]").forEach(function (b) {
    b.setAttribute("aria-expanded", "false");
    b.addEventListener("click", function () { if (panel.hidden) openPanel(b); else closePanel(); });
  });
  panelClose.addEventListener("click", function () { closePanel(); });
  document.addEventListener("keydown", function (e) {
    var k = e.key;
    if ((e.ctrlKey || e.metaKey) && (k === "k" || k === "K")) {
      e.preventDefault();
      if (panel.hidden) openPanel(); else closePanel();
      return;
    }
    if (k === "Escape") {
      if (!panel.hidden) { closePanel(); return; }
      if (tour.active) { endTour(false); return; }
      if (!bubble.hidden) hideBubble();
      return;
    }
    if (tour.active && !typing()) {
      if (k === "ArrowRight") { e.preventDefault(); tourGo(tour.i + 1); }
      else if (k === "ArrowLeft") { e.preventDefault(); tourGo(tour.i - 1); }
    }
  });

  /* chips */
  CHIP_IDS.forEach(function (id) {
    var c = byId[id];
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ayu-chip";
    b.textContent = c.label;
    b.addEventListener("click", function () { ask(c.label); input.focus({ preventScroll: true }); });
    chipsEl.appendChild(b);
  });

  function addMsg(from, reply) {
    var li = document.createElement("li");
    li.className = "ayu-msg from-" + from;
    if (typeof reply === "string") reply = { text: reply };
    var p = document.createElement("p");
    p.textContent = reply.text;
    li.appendChild(p);
    if (reply.list) {
      var ul = document.createElement("ul");
      reply.list.forEach(function (t) { var x = document.createElement("li"); x.textContent = t; ul.appendChild(x); });
      li.appendChild(ul);
    }
    if (reply.after) {
      var p2 = document.createElement("p");
      p2.textContent = reply.after;
      p2.style.marginTop = "8px";
      li.appendChild(p2);
    }
    var row = null;
    var addRow = function (el) {
      if (!row) { row = document.createElement("div"); li.appendChild(row); }
      row.appendChild(el);
    };
    (reply.links || []).forEach(function (l) {
      var a = document.createElement("a");
      a.className = "ayu-act";
      a.href = l.href;
      a.textContent = l.label;
      if (l.ext) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
      if (l.download) a.setAttribute("download", "");
      addRow(a);
    });
    (reply.actions || []).forEach(function (act) { addRow(makeAction(act)); });
    logEl.appendChild(li);
    while (logEl.children.length > 40) logEl.removeChild(logEl.firstChild);
    logEl.scrollTop = logEl.scrollHeight;
  }

  function normalise(s) {
    return " " + s.toLowerCase().replace(/\?/g, " ? ").replace(/[^a-z0-9+?\s]/g, " ").replace(/\s+/g, " ").trim() + " ";
  }
  function match(text) {
    var n = normalise(text);
    var best = null, bestScore = 0;
    COMMANDS.forEach(function (c) {
      var score = 0;
      c.keys.forEach(function (k) {
        if (n.indexOf(" " + k + " ") >= 0) score += k === "ayush" || k === "?" ? 1 : k.split(" ").length * 2 + (k.length > 5 ? 1 : 0);
      });
      if (c.label && n.trim() === c.label.toLowerCase()) score += 10;
      if (score > bestScore) { bestScore = score; best = c; }
    });
    return best;
  }

  function ask(text) {
    text = String(text || "").trim().slice(0, 120);
    if (!text) return;
    addMsg("you", text);
    var c = match(text);
    var reply;
    if (!c) {
      play("shrug");
      setExpr("o", 900);
      brows("brows-in", 900);
      reply = { text: "I don't have an answer for that. I only know what's on this site, and I'm scripted, not an AI. Try help, or one of the suggestions below." };
    } else {
      reply = typeof c.reply === "function" ? c.reply() : c.reply;
      play("nod");
      setExpr("smile", 1200);
      if (c.go) {
        var target = c.go;
        if (window.innerWidth > 600) setTimeout(function () { goTo(target); }, 250);
        else reply = Object.assign({}, reply, { actions: (reply.actions || []).concat([{ label: "Take me there", primary: true, run: function () { closePanel(true); goTo(target); } }]) });
      }
    }
    setTimeout(function () { addMsg("ayu", reply); }, reduce.matches ? 0 : 260);
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = input.value;
    input.value = "";
    ask(v);
  });

  function setQuiet(on) {
    quiet = !!on;
    store("ayu.quiet", quiet ? "1" : "0");
    muteBtn.setAttribute("aria-pressed", quiet ? "true" : "false");
    muteBtn.textContent = quiet ? "Quiet mode: on" : "Quiet mode";
    if (quiet && !persistent) hideBubble();
  }
  setQuiet(quiet);
  muteBtn.addEventListener("click", function () {
    setQuiet(!quiet);
    addMsg("ayu", quiet ? "Quiet mode on. I'll only speak when you ask." : "Quiet mode off. I'll chip in now and then.");
  });

  /* ================================================================
     Optional tour: only starts when the visitor asks for it
     ================================================================ */
  var TOUR = [
    { id: "home", text: "Welcome! This is Ayush Shaw: developer, hardware builder, designer and guitarist. Ten quick stops, starting here." },
    { id: "about", text: "About: the person, the character traits, the communities and the goals." },
    { id: "education", text: "Education: school results, that 100/100 in Computer Applications, and the B.Tech SGPAs." },
    { id: "skills", text: "Skills: languages, AI tools, Python libraries, hardware, design and people skills." },
    { id: "projects", text: "Projects: six builds, with live demos and repositories where they exist." },
    { id: "achievements", text: "Achievements: medals, prizes and ten certificates." },
    { id: "interests", text: "Interests: hobbies and talents, plus a guitar you can actually play." },
    { id: "arcade", text: "Arcade: four mini games Ayush built from scratch. Try to beat your best!" },
    { id: "resume", text: "Resume: download the PDF, view it online, or print it." },
    { id: "contact", text: "Contact: email, phone, WhatsApp and socials. That's the tour! I'll stay around if you need me." }
  ];
  var tour = { active: false, i: 0 };

  function tourGo(i) {
    if (i < 0) return;
    if (i >= TOUR.length) { endTour(true); return; }
    tour.i = i;
    var step = TOUR[i];
    goTo(step.id);
    if (mode !== "hero") goSpot(i % 2 ? "left" : "right", ["mid", "top", "bottom"][i % 3], true);
    var last = i === TOUR.length - 1;
    say(step.text, {
      persist: true,
      gesture: i === 0 ? "wave" : last ? "cheer" : "point",
      steps: { at: i, total: TOUR.length },
      actions: [
        { label: "← Previous", disabled: i === 0, run: function () { tourGo(tour.i - 1); } },
        { label: last ? "Finish" : "Next →", primary: true, run: function () { tourGo(tour.i + 1); } },
        { label: "Skip tour", run: function () { endTour(true); } }
      ]
    });
  }
  function startTour() {
    closePanel(true);
    tour.active = true;
    tourGo(0);
  }
  function endTour(done) {
    tour.active = false;
    if (done) store("ayu.toured", "1");
    hideBubble();
    setExpr("smile", 800);
  }

  /* ================================================================
     First hello
     ================================================================ */
  apply();
  updateMode();
  setTimeout(function () {
    if (!store("ayu.greeted")) {
      store("ayu.greeted", "1");
      say("Hey, I'm A Y U! I'll keep you company while you explore Ayush's portfolio. Ask me anything, or take a quick tour.", {
        gesture: "wave", expr: "grin",
        actions: [{ label: "Take the tour", primary: true, run: startTour }, { label: "Ask something", run: function () { openPanel(); } }]
      });
    } else if (!quiet) {
      say(store("ayu.toured") ? "Welcome back! Click me or press Ctrl K if you need anything." : "Welcome back! Want the quick tour this time?", {
        gesture: "wave",
        actions: store("ayu.toured") ? [] : [{ label: "Take the tour", primary: true, run: startTour }]
      });
    }
  }, 1300);

  window.AYU = { say: function (t) { return say(String(t)); }, startTour: startTour, open: openPanel, close: closePanel };
})();
