/* © 2025-2026 Ayush Shaw. All rights reserved. */
/*
   Playable 6-string guitar
   - Karplus-Strong plucked-string synthesis (Web Audio)
   - Hold frets with mouse / touch, drag to slide
   - Right-click (or long-press) to pin a finger
   - Chords, strumming, keyboard: e a d g b E(shift)
   - Capo (frets 1-7), auto-play of Perfect, and Jam Mode (chord pads + rhythm)
*/
(function () {
  "use strict";

  /* ---------------- AUDIO ---------------- */
  const Audio = {
    ctx: null, master: null, out: null, muted: false, cache: new Map(), unlocked: false,

    /* Browsers only allow sound after the visitor's first click / tap / key press.
       Until then ensure() returns null and every sound quietly skips itself
       (no "AudioContext was not allowed to start" warnings in the console). */
    ensure() {
      const active = this.unlocked || (navigator.userActivation && navigator.userActivation.hasBeenActive);
      if (!active) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        const ctx = (this.ctx = new AC());
        // master -> body EQ -> lowpass -> (dry + reverb) -> destination
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.9;
        const body = ctx.createBiquadFilter();
        body.type = "peaking"; body.frequency.value = 180; body.Q.value = 0.9; body.gain.value = 3;
        // wooden body: air resonance (~100 Hz) + top plate (~230 Hz), a little scoop of boxiness
        const air = ctx.createBiquadFilter();
        air.type = "peaking"; air.frequency.value = 100; air.Q.value = 1.4; air.gain.value = 3;
        const top = ctx.createBiquadFilter();
        top.type = "peaking"; top.frequency.value = 230; top.Q.value = 1.6; top.gain.value = 2.5;
        const scoop = ctx.createBiquadFilter();
        scoop.type = "peaking"; scoop.frequency.value = 650; scoop.Q.value = 1; scoop.gain.value = -2;
        body.connect(air); air.connect(top); top.connect(scoop);
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass"; lp.frequency.value = 5200;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 3;
        const verb = ctx.createConvolver();
        verb.buffer = this.impulse(1.6);
        const wet = ctx.createGain(); wet.gain.value = 0.18;
        this.out = body;
        scoop.connect(lp); lp.connect(comp); comp.connect(this.master);
        lp.connect(verb); verb.connect(wet); wet.connect(this.master);
        this.master.connect(ctx.destination);
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      return this.ctx;
    },

    impulse(sec) {
      const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
      const b = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      }
      return b;
    },

    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02);
    },

    /**
     * Natural-sounding string for a MIDI note (Karplus-Strong, improved):
     *  - pick position: the string is plucked ~1/7 from the bridge, which removes some harmonics like a real pick does
     *  - two vibration planes, a hair out of tune with each other, give the slow natural "shimmer" of a real string
     *  - a tiny pick/finger noise at the start
     */
    stringBuffer(midi) {
      if (this.cache.has(midi)) return this.cache.get(midi);
      const ctx = this.ctx, sr = ctx.sampleRate;
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      // lower notes ring longer, like a real acoustic
      const t60 = Math.max(1.6, 5.2 - (3.2 * (midi - 40)) / 36);
      const dur = Math.min(t60 + 0.5, 5);
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr), out = buf.getChannelData(0);

      const pluckShape = (size) => {
        const x = new Float32Array(size), y = new Float32Array(size);
        let lp = 0;
        for (let i = 0; i < size; i++) { lp += 0.5 * (Math.random() * 2 - 1 - lp); x[i] = lp; }
        const p = Math.max(1, Math.round(size * 0.14));          // pick position comb filter
        let mean = 0;
        for (let i = 0; i < size; i++) { y[i] = x[i] - x[(i + p) % size]; mean += y[i]; }
        mean /= size;
        for (let i = 0; i < size; i++) y[i] -= mean;
        return y;
      };
      // one vibrating plane; loop delay = (size - frac) [interpolated read] + 0.5 [averaging filter] = sr/f
      const ks = (f, t, gain) => {
        const D = sr / f - 0.5, size = Math.max(3, Math.ceil(D)), frac = size - D;
        const ring = pluckShape(size);
        const rho = Math.pow(Math.pow(10, -3 / t), 1 / f);
        let idx = 0, prev = 0;
        for (let i = 0; i < len; i++) {
          const a = ring[idx], b = ring[(idx + 1) % size];
          const v = a + (b - a) * frac;          // fractional read
          out[i] += v * gain;
          ring[idx] = rho * 0.5 * (v + prev);    // averaging low-pass = highs die first
          prev = v;
          idx = (idx + 1) % size;
        }
      };
      ks(freq, t60, 1);
      ks(freq * 1.0011, t60 * 1.35, 0.42);       // second plane: ~2 cents sharp, rings a bit longer
      // pick / fingertip noise
      const atk = Math.floor(sr * 0.012);
      let n = 0;
      for (let i = 0; i < atk; i++) { n += 0.35 * (Math.random() * 2 - 1 - n); out[i] += n * 0.22 * Math.exp(-i / (sr * 0.0025)); }

      // fade out tail + normalise
      let peak = 0;
      for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
      const fadeStart = len - Math.floor(sr * 0.35);
      for (let i = 0; i < len; i++) {
        let g = 0.8 / (peak || 1);
        if (i > fadeStart) g *= 1 - (i - fadeStart) / (len - fadeStart);
        out[i] *= g;
      }
      this.cache.set(midi, buf);
      return buf;
    },

    /** small UI blip */
    blip(freq = 660, dur = 0.07, type = "square", vol = 0.08) {
      const ctx = this.ensure(); if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      o.connect(g); g.connect(this.master);
      o.start(); o.stop(ctx.currentTime + dur + 0.02);
    },
  };

  // the visitor's first click / tap / key press unlocks sound (browser autoplay rule)
  ["pointerdown", "keydown", "touchstart"].forEach((ev) =>
    window.addEventListener(ev, () => { Audio.unlocked = true; }, { capture: true, once: true, passive: true }));

  /* ---------------- MUSIC DATA ---------------- */
  const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const noteName = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);

  // index 0 = low E (thickest) ... 5 = high E (thinnest)
  const STRINGS = [
    { midi: 40, key: "e", keyLabel: "e",  label: "E", desc: "low E" },
    { midi: 45, key: "a", keyLabel: "a",  label: "A", desc: "A" },
    { midi: 50, key: "d", keyLabel: "d",  label: "D", desc: "D" },
    { midi: 55, key: "g", keyLabel: "g",  label: "G", desc: "G" },
    { midi: 59, key: "b", keyLabel: "b",  label: "B", desc: "B" },
    { midi: 64, key: "E", keyLabel: "⇧E", label: "E", desc: "high E" },
  ];
  const THICK = [5, 4.3, 3.6, 3, 2.3, 1.7];
  const FRETS = 16;   // 16 playable frets (every fret = one semitone)

  // low E -> high E, -1 = muted
  const CHORDS = {
    G: { shape: [3, 2, 0, 0, 0, 3], name: "G major" },
    C: { shape: [-1, 3, 2, 0, 1, 0], name: "C major" },
    D: { shape: [-1, -1, 0, 2, 3, 2], name: "D major" },
    Em: { shape: [0, 2, 2, 0, 0, 0], name: "E minor" },
    Am: { shape: [-1, 0, 2, 2, 1, 0], name: "A minor" },
    E: { shape: [0, 2, 2, 1, 0, 0], name: "E major" },
    A: { shape: [-1, 0, 2, 2, 2, 0], name: "A major" },
    Dm: { shape: [-1, -1, 0, 2, 3, 1], name: "D minor" },
    F: { shape: [1, 3, 3, 2, 1, 1], name: "F major (barre)" },
    Asus2: { shape: [-1, 0, 2, 2, 0, 0], name: "A sus2" },
    Bm7: { shape: [-1, 2, 4, 2, 3, 2], name: "B minor 7" },
    "D/F#": { shape: [2, -1, 0, 2, 3, 2], name: "D over F#", hidden: true }, // used by Perfect, no button
  };
  const MAX_CAPO = 7;

  /* ---------------- STATE ---------------- */
  const pinned = [0, 0, 0, 0, 0, 0];        // pinned fret per string (0 = open)
  const muted = [false, false, false, false, false, false];
  const pointers = new Map();                // pointerId -> {s, f}
  const voices = [null, null, null, null, null, null];
  let els = {}, cells = [], stringEls = [], currentChord = null, riffTimers = [], noteCount = 0;
  let capo = 0;              // fret the capo is clamped on (0 = no capo)
  let currentChordKey = null; // chord shape currently pinned (re-pinned above the capo when it moves)
  let fretGeom = [];          // fret -> { left, width } in % of the fretboard (for drawing the capo)

  const heldFret = (s) => {
    let f = 0;
    pointers.forEach((p) => { if (p.s === s) f = Math.max(f, p.f); });
    return f;
  };
  const fretOf = (s) => Math.max(heldFret(s), pinned[s]);

  /* ---------------- SOUND ---------------- */
  function pluck(s, vol = 1, quiet = false) {
    const ctx = Audio.ensure(); if (!ctx) return;
    const f = fretOf(s);
    // like a real capo: an open string (or a fret behind the capo) sounds at the capo's fret
    const eff = Math.max(f, capo);
    const midi = STRINGS[s].midi + eff;
    const buf = Audio.stringBuffer(midi);
    // a string can only ring one note: damp the previous one
    if (voices[s]) {
      const v = voices[s];
      v.g.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
      v.src.stop(ctx.currentTime + 0.1);
    }
    const src = ctx.createBufferSource(); src.buffer = buf;
    // pick harder = brighter, softer = warmer (like a real string)
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass"; tone.Q.value = 0.5;
    tone.frequency.value = 1500 + 4500 * Math.min(1, vol);
    const g = ctx.createGain(); g.gain.value = 0.55 * vol;
    src.connect(tone); tone.connect(g);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) { pan.pan.value = (s - 2.5) * 0.08; g.connect(pan); pan.connect(Audio.out); }
    else g.connect(Audio.out);
    src.start();
    voices[s] = { src, g };
    src.onended = () => { if (voices[s] && voices[s].src === src) voices[s] = null; };

    vibrate(s, buf.duration);
    const where = f > capo ? "fret " + f : capo ? "open · capo " + capo : "open";
    if (!quiet) show(`${noteName(midi)} <span class="muted">· ${STRINGS[s].desc} string, ${where}</span>`);
    noteCount++;
    document.dispatchEvent(new CustomEvent("guitar:note", { detail: { count: noteCount } }));
  }

  function damp(s) {
    const v = voices[s]; if (!v || !Audio.ctx) return;
    v.g.gain.setTargetAtTime(0.0001, Audio.ctx.currentTime, 0.06);
  }

  function strum(dir = "down", vol = 1, onlyTop = false) {
    const order = [0, 1, 2, 3, 4, 5];
    if (dir === "up") order.reverse();
    // a real strum: the pick reaches each string a few ms later, never perfectly even,
    // and loses a little energy as it travels across the strings
    let t = 0, i = 0;
    order.forEach((s) => {
      if (muted[s]) return;
      if (onlyTop && s < 2) return;
      const v = vol * (0.85 + Math.random() * 0.2) * (1 - i * 0.035);
      setTimeout(() => pluck(s, v, true), t);
      t += (dir === "up" ? 11 : 17) + Math.random() * 7;
      i++;
    });
    if (currentSong) return; // the song shows its own label
    show(currentChord ? `${currentChord} <span class="muted">· strum ${dir === "up" ? "↑" : "↓"}</span>` : `Open strings <span class="muted">· strum ${dir === "up" ? "↑" : "↓"}</span>`);
  }

  /* ---------------- VISUALS ---------------- */
  function vibrate(s, dur) {
    const el = stringEls[s]; if (!el) return;
    el.classList.remove("fade");
    el.classList.add("vib", "glow");
    clearTimeout(el._t1); clearTimeout(el._t2); clearTimeout(el._t3);
    el._t1 = setTimeout(() => el.classList.remove("glow"), 180);
    el._t2 = setTimeout(() => el.classList.add("fade"), Math.min(600, dur * 250));
    el._t3 = setTimeout(() => el.classList.remove("vib", "fade"), Math.min(1600, dur * 600));
  }

  function show(html) { if (els.now) els.now.innerHTML = html; }

  function render() {
    for (let s = 0; s < 6; s++) {
      const h = heldFret(s);
      for (let f = 1; f <= FRETS; f++) {
        const c = cells[s][f];
        c.classList.toggle("held", h === f);
        c.classList.toggle("pinned", pinned[s] === f && h !== f);
        c.classList.toggle("behind-capo", f <= capo);
      }
      const peg = els.pegs.children[s];
      if (peg) peg.style.opacity = muted[s] ? 0.45 : 1;
    }
  }

  /* ---------------- BUILD DOM ---------------- */
  function build() {
    els = {
      guitar: document.getElementById("guitarEl"),
      board: document.getElementById("fretboard"),
      strings: document.getElementById("strings"),
      pegs: document.getElementById("pegs"),
      zone: document.getElementById("strumZone"),
      now: document.getElementById("nowPlaying"),
      chords: document.getElementById("chords"),
    };
    if (!els.guitar) return false;

    /* RIGHT-HANDED GUITAR, FRONT VIEW (as the audience sees it):
       body on the LEFT, headstock on the RIGHT, so fret 16 is next to the body
       and fret 1 is next to the nut. The thick low E string is on TOP. */
    const fretWidth = (f) => Math.pow(2, -(f - 1) / 12);      // real frets get narrower up the neck
    const colToFret = (c) => FRETS - c + 1;                   // column 1 (left, next to the body) = fret 16
    const colWidths = [];
    for (let c = 1; c <= FRETS; c++) colWidths.push(fretWidth(colToFret(c)));
    const total = colWidths.reduce((a, b) => a + b, 0);
    els.board.style.gridTemplateColumns = colWidths.map((w) => w.toFixed(4) + "fr").join(" ");
    els.board.style.gridTemplateRows = "repeat(6, 1fr)";

    cells = [[], [], [], [], [], []];
    for (let s = 0; s < 6; s++) {          // row s+1: low E on top ... high E at the bottom
      for (let f = 1; f <= FRETS; f++) {
        const c = document.createElement("div");
        c.className = "fret-cell";
        c.dataset.s = s; c.dataset.f = f;
        c.style.gridRow = s + 1; c.style.gridColumn = FRETS - f + 1;
        c.title = `${STRINGS[s].desc} string · fret ${f}`;
        els.board.appendChild(c);
        cells[s][f] = c;
      }
    }
    // inlays + fret numbers
    let acc = 0;
    colWidths.forEach((w, i) => {
      const f = colToFret(i + 1), center = ((acc + w / 2) / total) * 100;
      fretGeom[f] = { left: (acc / total) * 100, width: (w / total) * 100 };
      acc += w;
      const tops = f === 12 ? [33.33, 66.67] : [3, 5, 7, 9, 15].includes(f) ? [50] : [];
      tops.forEach((t) => {
        const d = document.createElement("div");
        d.className = "inlay"; d.style.left = center + "%"; d.style.top = t + "%";
        els.board.appendChild(d);
      });
      const n = document.createElement("span");
      n.className = "fret-num"; n.textContent = f; n.style.left = center + "%";
      els.board.appendChild(n);
    });
    // the capo: a clamp across all six strings, just behind its fret wire
    els.capoBar = document.createElement("div");
    els.capoBar.className = "capo-bar";
    els.capoBar.title = "Capo";
    els.board.appendChild(els.capoBar);

    // strings + pegs (top = low E)
    for (let s = 0; s < 6; s++) {
      const top = ((s + 0.5) / 6) * 100;
      const st = document.createElement("div");
      st.className = "string" + (s <= 3 ? " wound" : "");
      st.style.top = top + "%"; st.style.height = THICK[s] + "px";
      els.strings.appendChild(st);
      stringEls[s] = st;

      const peg = document.createElement("div");
      peg.className = "peg";
      peg.style.top = `calc(11px + ${(s + 0.5) * (194 / 6)}px)`;
      peg.innerHTML = `<i></i>${STRINGS[s].label}<em>${STRINGS[s].keyLabel}</em>`;
      peg.title = `${STRINGS[s].desc} string: key "${STRINGS[s].keyLabel}"`;
      peg.addEventListener("pointerdown", (e) => { e.preventDefault(); muted[s] = false; render(); pluck(s); });
      els.pegs.appendChild(peg);
    }

    // chord buttons
    Object.keys(CHORDS).filter((k) => !CHORDS[k].hidden).forEach((k) => {
      const b = document.createElement("button");
      b.className = "g-btn chord-btn"; b.textContent = k; b.dataset.chord = k;
      b.title = CHORDS[k].name;
      b.addEventListener("click", () => playChord(k));
      els.chords.appendChild(b);
    });

    bindFretboard();
    bindStrumZone();
    bindKeys();
    document.getElementById("strumBtn")?.addEventListener("click", () => strum("down"));
    document.getElementById("clearBtn")?.addEventListener("click", clear);
    document.getElementById("songBtn")?.addEventListener("click", () => toggleSong("perfect"));
    document.getElementById("jamBtn")?.addEventListener("click", () => (jam.open ? jamExit() : jamOpen()));
    document.getElementById("capoDown")?.addEventListener("click", () => setCapo(capo - 1));
    document.getElementById("capoUp")?.addEventListener("click", () => setCapo(capo + 1));
    setCapo(0);
    render();
    return true;
  }

  /* ---------------- INPUT: FRETBOARD ---------------- */
  function cellAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el && el.classList && el.classList.contains("fret-cell") ? el : null;
  }

  function bindFretboard() {
    const board = els.board;
    board.addEventListener("contextmenu", (e) => {
      const c = e.target.closest(".fret-cell"); if (!c) return;
      e.preventDefault();
      pin(+c.dataset.s, +c.dataset.f);
    });

    board.addEventListener("pointerdown", (e) => {
      if (e.button === 2) return; // right click handled by contextmenu
      const c = e.target.closest(".fret-cell"); if (!c) return;
      e.preventDefault();
      try { board.setPointerCapture(e.pointerId); } catch (_) {}
      const s = +c.dataset.s, f = +c.dataset.f;
      pointers.set(e.pointerId, { s, f, x: e.clientX, y: e.clientY });
      muted[s] = false;
      render();
      pluck(s);
      if (e.pointerType === "touch") {
        const p = pointers.get(e.pointerId);
        p.lp = setTimeout(() => { pin(s, f); }, 550);
      }
    });

    board.addEventListener("pointermove", (e) => {
      const p = pointers.get(e.pointerId); if (!p) return;
      const c = cellAt(e.clientX, e.clientY); if (!c) return;
      const s = +c.dataset.s, f = +c.dataset.f;
      if (s === p.s && f === p.f) return;
      clearTimeout(p.lp);
      const sameString = s === p.s;
      if (!sameString) damp(p.s);
      p.s = s; p.f = f;
      muted[s] = false;
      render();
      pluck(s, sameString ? 0.6 : 1); // slide = softer re-attack
    });

    const up = (e) => {
      const p = pointers.get(e.pointerId); if (!p) return;
      clearTimeout(p.lp);
      pointers.delete(e.pointerId);
      if (pinned[p.s] !== p.f) damp(p.s); // lifting a finger mutes the string
      render();
    };
    board.addEventListener("pointerup", up);
    board.addEventListener("pointercancel", up);
  }

  function pin(s, f) {
    pinned[s] = pinned[s] === f ? 0 : f;
    muted[s] = false;
    currentChord = null; currentChordKey = null;
    markChord(null);
    render();
    Audio.blip(pinned[s] ? 880 : 440, 0.05, "square", 0.05);
  }

  /* ---------------- INPUT: STRUM ZONE ---------------- */
  function bindStrumZone() {
    const z = els.zone;
    let lastY = null, lastT = 0;
    const rowOf = (y, h) => Math.min(5, Math.max(0, Math.floor((y / h) * 6)));

    z.addEventListener("pointerenter", (e) => { lastY = e.clientY - z.getBoundingClientRect().top; lastT = performance.now(); });
    z.addEventListener("pointerleave", () => { lastY = null; });
    z.addEventListener("pointermove", (e) => {
      const r = z.getBoundingClientRect(), y = e.clientY - r.top, h = r.height;
      if (lastY === null) { lastY = y; return; }
      const now = performance.now();
      const speed = Math.abs(y - lastY) / Math.max(1, now - lastT);
      for (let row = 0; row < 6; row++) {
        const sy = ((row + 0.5) / 6) * h;
        if ((lastY < sy && y >= sy) || (lastY > sy && y <= sy)) {
          const s = row; // top row = low E
          if (!muted[s]) pluck(s, Math.min(1.1, 0.45 + speed * 0.6));
        }
      }
      lastY = y; lastT = now;
    });
    z.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      const r = z.getBoundingClientRect();
      const s = rowOf(e.clientY - r.top, r.height); // top row = low E
      muted[s] = false; render();
      pluck(s);
      lastY = e.clientY - r.top;
    });
  }

  /* ---------------- INPUT: KEYBOARD ---------------- */
  let guitarVisible = false;
  function bindKeys() {
    const sec = document.getElementById("guitar");
    if (sec && "IntersectionObserver" in window) {
      new IntersectionObserver((en) => { guitarVisible = en[0].isIntersecting; }, { threshold: 0.25 }).observe(sec);
    }
    document.addEventListener("keydown", (e) => {
      const t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (!guitarVisible || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key === " ") { e.preventDefault(); strum(e.shiftKey ? "up" : "down"); return; }
      // Capital E (Shift+E or CapsLock) = high E, lowercase e = low E
      const idx = STRINGS.findIndex((s) => s.key === e.key);
      const lower = e.key.toLowerCase();
      let s = idx;
      if (s < 0 && ["a", "d", "g", "b"].includes(lower)) s = STRINGS.findIndex((x) => x.key === lower);
      if (s >= 0) { e.preventDefault(); muted[s] = false; render(); pluck(s); }
    });
  }

  /* ---------------- CHORDS / RIFF ---------------- */
  function markChord(k) {
    els.chords?.querySelectorAll(".chord-btn").forEach((b) => b.classList.toggle("on", b.dataset.chord === k));
  }

  function setChord(k) {
    const c = CHORDS[k]; if (!c) return false;
    // chord shapes are played relative to the capo, exactly like on a real guitar
    c.shape.forEach((f, s) => { muted[s] = f < 0; pinned[s] = f > 0 ? f + capo : 0; });
    currentChord = c.name + (capo ? ` (capo ${capo})` : "");
    currentChordKey = k;
    markChord(k);
    render();
    return true;
  }

  /** Clamp the capo on a fret (0 = take it off). Any pinned chord moves up with it. */
  function setCapo(n) {
    capo = Math.max(0, Math.min(MAX_CAPO, Math.round(Number(n) || 0)));
    const val = document.getElementById("capoVal");
    if (val) val.textContent = capo ? "Fret " + capo : "Off";
    const bar = els.capoBar;
    if (bar) {
      const g = fretGeom[capo];
      bar.style.display = capo && g ? "block" : "none";
      if (g) bar.style.left = `calc(${g.left + g.width * 0.12}% )`;
    }
    if (currentChordKey) setChord(currentChordKey);
    else render();
    if (jam.open) { jamWarm(); jamMark(); }
    if (!currentSong) show(capo ? `Capo on fret ${capo} <span class="muted">· every open string is ${capo} semitone${capo > 1 ? "s" : ""} higher</span>` : `Capo off`);
    return capo;
  }

  function playChord(k) {
    const key = Object.keys(CHORDS).find((x) => x.toLowerCase() === String(k).toLowerCase());
    if (!key) return false;
    setChord(key);
    strum("down");
    return CHORDS[key].name;
  }

  function clear() {
    stopSong();
    pinned.fill(0); muted.fill(false); currentChord = null; currentChordKey = null;
    markChord(null); render(); show("—");
  }

  /* ---------------- AUTO-PLAY SONGS ----------------
     A song = sections; each section has a playing style, a loudness (vol) and a list of chords, one per bar.
     Chord entries:  "G"          = the whole bar
                     ["G", "D"]   = split the bar (half each)
                     "D!"         = strum once and cut (hand mutes the strings), like the stops in the song
     The song clamps its own capo on while it plays and gives yours back when it stops.
     Styles (positions are in eighth notes):
       waltz  : 6/8, ALL downstrokes in triplets "D d d D d d": how Ed Sheeran strums Perfect:
                the first stroke of each group is full and heavier, the two after it are lighter
                and mostly catch the higher strings
       strum4 : 4/4 pop strumming  D . D U . U D U
       strum6 : 6/8 strumming      D . D U D U
       pick   : 6/8 fingerpicking  bass note, then G-B-e-B-G */
  const PERFECT_CHORUS = ["Em", "C", "G", "D", "Em", "C", "G", "D", "Em", "C", "G", "D", "Em"];
  const PERFECT_VERSE = ["G", "Em", "C", "D", "G", "Em", "C", "D!"];
  const PERFECT_PRE = ["G", "Em", "C", ["G", "D"], "G", "Em", "C", "D", "D"];
  const PERFECT_LINK = ["G", "D/F#", "Em", "D", "C", "D!"];
  const SONGS = {
    perfect: {
      title: "Perfect (Ed Sheeran)",
      capo: 1,          // G-shapes with the capo on fret 1 = the record's key (A♭)
      eighth: 0.317,    // 6/8 at 63 beats (dotted quarters) per minute, the record's tempo: one chord ≈ 1.9 s
      sections: [
        { name: "Intro", style: "waltz", vol: 0.55, chords: ["G", "G"] },
        { name: "Verse 1", style: "waltz", vol: 0.66, chords: PERFECT_VERSE },
        { name: "Pre-chorus", style: "waltz", vol: 0.78, chords: PERFECT_PRE },
        { name: "Chorus", style: "waltz", vol: 1, chords: PERFECT_CHORUS },
        { name: "Link", style: "waltz", vol: 0.85, chords: PERFECT_LINK },
        { name: "Verse 2", style: "waltz", vol: 0.7, chords: PERFECT_VERSE },
        { name: "Pre-chorus", style: "waltz", vol: 0.8, chords: PERFECT_PRE },
        { name: "Chorus", style: "waltz", vol: 1, chords: PERFECT_CHORUS },
        { name: "Interlude", style: "waltz", vol: 0.75, chords: ["G", "Em", "C", "D"] },
        { name: "Final chorus", style: "waltz", vol: 1, chords: PERFECT_CHORUS },
        { name: "Link", style: "waltz", vol: 0.85, chords: PERFECT_LINK },
        { name: "Outro", style: "waltz", vol: 0.68, chords: ["G", "C", "D"] },
      ],
      end: "G",         // last G: strum and let it ring
    },
  };
  // bass string of each chord (0 = low E, 1 = A, 2 = D)
  const ROOT = { G: 0, Em: 0, E: 0, F: 0, "D/F#": 0, C: 1, Am: 1, A: 1, Asus2: 1, Bm7: 1, D: 2, Dm: 2 };
  const D = (v = 0.95, light = false) => () => strum("down", v, light);
  const U = (v = 0.6) => () => strum("up", v, true);
  const P = (s, v) => () => pluck(s, v, true);
  // each pattern gets: chord, length in eighths, whether it starts the bar, loudness
  const PATTERNS = {
    waltz: (ch, len, barStart, v = 1) => {
      const hits = [];
      for (let i = 0; i < len; i++) {
        const groupStart = i % 3 === 0;
        const level = groupStart ? (i === 0 && barStart ? 1 : 0.86) : 0.48 + Math.random() * 0.12;
        hits.push([i, D(level * v, !groupStart)]);   // light strokes skip the two bass strings
      }
      return hits;
    },
    strum4: (ch, len, barStart, v = 1) => [[0, D(1 * v)], [2, D(0.85 * v)], [3, U(0.6 * v)], [5, U(0.6 * v)], [6, D(0.85 * v)], [7, U(0.6 * v)]],
    strum6: (ch, len, barStart, v = 1) => [[0, D(1 * v)], [2, D(0.8 * v)], [3, U(0.6 * v)], [4, D(0.8 * v)], [5, U(0.6 * v)]],
    pick: (ch, len, barStart, v = 1) => [[0, P(ROOT[ch] ?? 0, 0.95 * v)], [1, P(3, 0.6 * v)], [2, P(4, 0.62 * v)], [3, P(5, 0.66 * v)], [4, P(4, 0.55 * v)], [5, P(3, 0.55 * v)]],
  };
  const BAR_LEN = { waltz: 6, strum4: 8, strum6: 6, pick: 6 };
  let currentSong = null, capoBeforeSong = null;
  const songBtns = { perfect: "songBtn" };

  function muteAll() { for (let s = 0; s < 6; s++) damp(s); }

  function stopSong() {
    riffTimers.forEach(clearTimeout); riffTimers = [];
    const wasPlaying = currentSong;
    currentSong = null;
    if (wasPlaying && capoBeforeSong !== null) setCapo(capoBeforeSong); // give the listener's capo back
    capoBeforeSong = null;
    Object.values(songBtns).forEach((id) => {
      const b = document.getElementById(id);
      if (b) { if (b.dataset.label) b.textContent = b.dataset.label; b.classList.remove("on"); }
    });
  }

  function toggleSong(id = "perfect") {
    const wasPlaying = currentSong;
    stopSong();
    if (wasPlaying === id || !SONGS[id]) return false;
    if (jam.open) jamExit();
    const song = SONGS[id];
    Audio.ensure();
    currentSong = id;
    capoBeforeSong = capo;
    setCapo(song.capo);   // the song clamps its own capo on (you can see it move on the neck)
    const b = document.getElementById(songBtns[id]);
    if (b) { b.dataset.label = b.dataset.label || b.textContent; b.textContent = "■ Stop"; b.classList.add("on"); }

    const at = (sec, fn) => riffTimers.push(setTimeout(fn, Math.max(0, sec) * 1000));
    const human = () => (Math.random() - 0.5) * 0.018;   // a real hand is never exactly on the grid (±9 ms)
    let t = 0.08;
    song.sections.forEach((sec) => {
      const barLen = BAR_LEN[sec.style];
      sec.chords.forEach((entry) => {
        const parts = Array.isArray(entry) ? entry : [entry];
        const partLen = barLen / parts.length;
        parts.forEach((raw, pi) => {
          const cut = raw.endsWith("!");
          const ch = raw.replace("!", "");
          const start = t + pi * partLen * song.eighth;
          at(start - 0.03, () => {
            setChord(ch);
            show(`${song.title} <span class="muted">· ${sec.name} · ${ch}${capo ? " · capo " + capo : ""}</span>`);
          });
          if (cut) {
            at(start, D(0.95 * sec.vol));
            at(start + 1.1 * song.eighth, muteAll);   // strum and cut
          } else {
            PATTERNS[sec.style](ch, partLen, pi === 0, sec.vol).forEach(([pos, fn]) => at(start + pos * song.eighth + (pos ? human() : 0), fn));
          }
        });
        t += barLen * song.eighth;
      });
    });
    at(t - 0.03, () => setChord(song.end));
    at(t, () => { strum("down", 0.8); show(`${song.title} <span class="muted">· the end 🎶</span>`); });
    at(t + 4, stopSong);
    return song.title;
  }


  /* ---------------- JAM MODE ----------------
     Chord pads (keys 1-9, 0, -), strum buttons, and an optional rhythm that keeps strumming
     while you switch chords. A chord picked while the rhythm runs changes on the next stroke,
     so the change always lands in time. Progressions loop one chord per bar. */
  const JAM_STYLES = {
    pop:   { name: "Pop 4/4",        steps: 8, perBeat: 2, hits: { 0: "D", 2: "D", 3: "U", 5: "U", 6: "D", 7: "U" } },
    waltz: { name: "Waltz 6/8",      steps: 6, perBeat: 3, hits: { 0: "D", 1: "d", 2: "d", 3: "D", 4: "d", 5: "d" } },
    pick:  { name: "Fingerpick 6/8", steps: 6, perBeat: 3, hits: { 0: "B", 1: 3, 2: 4, 3: 5, 4: 4, 5: 3 } },
    ballad:{ name: "Ballad 4/4",     steps: 8, perBeat: 2, hits: { 0: "D", 4: "D", 6: "D", 7: "U" } },
  };
  // every chord here is diatonic to its key (checked note by note in the README)
  const JAM_PROGRESSIONS = [
    { name: "G – D – Em – C", key: "G: I–V–vi–IV", chords: ["G", "D", "Em", "C"] },
    { name: "G – Em – C – D", key: "G: I–vi–IV–V", chords: ["G", "Em", "C", "D"] },
    { name: "Em – C – G – D", key: "G: vi–IV–I–V", chords: ["Em", "C", "G", "D"] },
    { name: "C – G – Am – F", key: "C: I–V–vi–IV", chords: ["C", "G", "Am", "F"] },
    { name: "Am – F – C – G", key: "C: vi–IV–I–V", chords: ["Am", "F", "C", "G"] },
    { name: "D – A – Bm7 – G", key: "D: I–V–vi7–IV", chords: ["D", "A", "Bm7", "G"] },
  ];
  const JAM_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-"];
  const jam = { open: false, playing: false, style: "pop", bpm: 90, step: 0, next: 0, timer: null, queued: null, prog: null, bar: 0 };
  const padKeys = () => Object.keys(CHORDS).filter((k) => !CHORDS[k].hidden);
  const $id = (id) => document.getElementById(id);

  function jamBuild() {
    const pads = $id("jamPads"); if (!pads || pads.childElementCount) return;
    padKeys().forEach((k, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "jam-pad"; b.dataset.chord = k;
      b.innerHTML = `<b>${k}</b><small>${CHORDS[k].name}</small><kbd>${JAM_KEYS[i] || ""}</kbd>`;
      b.title = `${CHORDS[k].name} (key ${JAM_KEYS[i]})`;
      b.addEventListener("click", () => jamChord(k, true));
      pads.appendChild(b);
    });
    const progs = $id("jamProgs");
    JAM_PROGRESSIONS.forEach((p, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "jam-prog"; b.dataset.i = i;
      b.innerHTML = `${p.name}<small>${p.key}</small>`;
      b.addEventListener("click", () => jamProgression(i));
      progs.appendChild(b);
    });
    const sel = $id("jamStyle");
    Object.entries(JAM_STYLES).forEach(([k, v]) => { const o = document.createElement("option"); o.value = k; o.textContent = v.name; sel.appendChild(o); });
    sel.value = jam.style;
    sel.addEventListener("change", () => { jam.style = sel.value; jam.step = 0; jamBeatDots(); });
    const tempo = $id("jamTempo");
    tempo.addEventListener("input", () => { jam.bpm = +tempo.value; $id("jamBpm").textContent = jam.bpm + " BPM"; });
    $id("jamPlay").addEventListener("click", () => (jam.playing ? jamStop() : jamStart()));
    $id("jamDown").addEventListener("click", () => jamStrum("down"));
    $id("jamUp").addEventListener("click", () => jamStrum("up"));
    $id("jamMute").addEventListener("click", jamMute);
    $id("jamExit").addEventListener("click", jamExit);
    // keys only while Jam Mode is open: they would otherwise jump around the page
    window.addEventListener("keydown", (e) => {
      if (!jam.open || !guitarVisible || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === "INPUT" && t.type !== "range" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      const i = JAM_KEYS.indexOf(e.key);
      let used = true;
      if (i >= 0 && padKeys()[i]) { if (!e.repeat) jamChord(padKeys()[i], true); }
      else if (e.key === " ") { if (!e.repeat) jamStrum(e.shiftKey ? "up" : "down"); }
      else if (e.key === "ArrowDown") { if (!e.repeat) jamStrum("down"); }
      else if (e.key === "ArrowUp") { if (!e.repeat) jamStrum("up"); }
      else if (e.key === "m" || e.key === "M") jamMute();
      else if (e.key === "Enter") { if (!e.repeat) (jam.playing ? jamStop() : jamStart()); }
      else if (e.key === "Escape") jamExit();
      else used = false;
      if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    jamBeatDots();
  }

  function jamBeatDots() {
    const box = $id("jamBeats"); if (!box) return;
    const st = JAM_STYLES[jam.style], beats = st.steps / st.perBeat;
    box.replaceChildren(...Array.from({ length: beats }, () => document.createElement("i")));
  }

  // make the notes of the chords ready before they are needed (no delay on the first strum)
  function jamWarm() {
    const ctx = Audio.ensure(); if (!ctx) return;
    const notes = new Set();
    padKeys().forEach((k) => CHORDS[k].shape.forEach((f, s) => { if (f >= 0) notes.add(STRINGS[s].midi + Math.max(f + capo, capo)); }));
    const list = [...notes].filter((m) => !Audio.cache.has(m));
    const one = () => { const m = list.shift(); if (m === undefined) return; Audio.stringBuffer(m); setTimeout(one, 0); };
    one();
  }

  function jamMark() {
    const now = currentChordKey, q = jam.queued;
    document.querySelectorAll(".jam-pad").forEach((b) => {
      b.classList.toggle("on", b.dataset.chord === now);
      b.classList.toggle("next", !!q && b.dataset.chord === q && q !== now);
    });
    document.querySelectorAll(".jam-prog").forEach((b) => b.classList.toggle("on", jam.prog !== null && +b.dataset.i === jam.prog));
    const label = $id("jamNow");
    if (label) label.textContent = now ? CHORDS[now].name + (capo ? ` · capo ${capo}` : "") : "Pick a chord";
  }

  function jamChord(k, byHand) {
    if (byHand && jam.prog !== null) jam.prog = null;          // taking over by hand stops the progression
    if (jam.playing) { jam.queued = k; jamMark(); return; }   // lands on the next stroke
    setChord(k); jamMark(); strum("down");
  }

  function jamStrum(dir) {
    if (jam.queued) { setChord(jam.queued); jam.queued = null; jamMark(); }
    strum(dir, dir === "up" ? 0.75 : 1, dir === "up");
  }

  function jamMute() { muteAll(); show(`Strings muted <span class="muted">· pick a chord or strum again</span>`); }

  function jamProgression(i) {
    jam.prog = i; jam.bar = 0;
    jam.queued = JAM_PROGRESSIONS[i].chords[0];
    if (!jam.playing) jamStart(); else jam.step = 0;
    jamMark();
  }

  function jamTick() {
    const st = JAM_STYLES[jam.style];
    const stepLen = 60 / jam.bpm / st.perBeat * 1000;
    const now = performance.now();
    if (now < jam.next) return;
    jam.next += stepLen;
    if (now - jam.next > 250) jam.next = now + stepLen;      // the tab was asleep: don't fire a burst of strums
    const step = jam.step;
    jam.step = (jam.step + 1) % st.steps;
    if (step === 0 && jam.prog !== null) {
      const p = JAM_PROGRESSIONS[jam.prog].chords;
      jam.queued = p[jam.bar % p.length]; jam.bar++;
    }
    if (jam.queued && (step === 0 || st.hits[step] !== undefined)) { setChord(jam.queued); jam.queued = null; jamMark(); }
    const dots = $id("jamBeats")?.children;
    if (dots && step % st.perBeat === 0) [...dots].forEach((d, i) => d.classList.toggle("on", i === step / st.perBeat));
    if (!currentChordKey) return;                              // nothing to play yet
    const h = st.hits[step];
    if (h === undefined) return;
    if (h === "D") strum("down", step === 0 ? 1 : 0.85);
    else if (h === "d") strum("down", 0.5 + Math.random() * 0.1, true);
    else if (h === "U") strum("up", 0.6, true);
    else if (h === "B") pluck(ROOT[currentChordKey] ?? 0, 0.95, true);
    else pluck(h, 0.6, true);
  }

  function jamStart() {
    if (!jam.open) jamOpen();
    stopSong();
    if (!currentChordKey && !jam.queued) jam.queued = "G";
    jam.playing = true; jam.step = 0; jam.next = performance.now() + 40;
    clearInterval(jam.timer);
    jam.timer = setInterval(jamTick, 8);
    const b = $id("jamPlay"); if (b) { b.textContent = "■ Stop rhythm"; b.classList.add("on"); }
    jamMark();
  }

  function jamStop() {
    jam.playing = false; clearInterval(jam.timer); jam.timer = null; jam.prog = null;
    if (jam.queued) { setChord(jam.queued); jam.queued = null; }
    const b = $id("jamPlay"); if (b) { b.textContent = "▶ Start rhythm"; b.classList.remove("on"); }
    document.querySelectorAll("#jamBeats i").forEach((d) => d.classList.remove("on"));
    jamMark();
  }

  function jamOpen(progression) {
    stopSong();
    jamBuild();
    const panel = $id("jamPanel"); if (!panel) return false;
    jam.open = true; panel.hidden = false;
    const b = $id("jamBtn"); if (b) { b.classList.add("on"); b.setAttribute("aria-expanded", "true"); }
    jamWarm();
    jamMark();
    show(`Jam Mode <span class="muted">· pick a chord (keys 1-9, 0, -) and strum (↓ ↑)</span>`);
    if (progression !== undefined) jamProgression(progression);
    return "Jam Mode";
  }

  function jamExit() {
    jamStop();
    jam.open = false;
    const panel = $id("jamPanel"); if (panel) panel.hidden = true;
    const b = $id("jamBtn"); if (b) { b.classList.remove("on"); b.setAttribute("aria-expanded", "false"); }
    muteAll();
    show("Jam Mode closed");
    return false;
  }

  /* ---------------- EXPORT ---------------- */
  window.Guitar = {
    audio: Audio,
    chords: CHORDS,
    strings: STRINGS,
    pluck: (s) => pluck(s),
    strum,
    playChord,
    riff: () => toggleSong("perfect"),
    jam: () => (jam.open ? jamExit() : jamOpen(0)),
    jamProgressions: JAM_PROGRESSIONS,
    setCapo,
    getCapo: () => capo,
    stop: stopSong,
    clear,
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
