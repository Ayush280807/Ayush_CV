/* © 2025-2026 Ayush Shaw. All rights reserved. */
/* Arcade: four small canvas games
   Bubble Shooter, Snake, Bug Sweeper (minesweeper) and Block 2048.
   Each game is an object with the same shape:
     { title, help, size: [w, h], stats: [label1, label2], reset(), frame(dt), key(e), down(x, y, e), move(x, y), up(x, y) }
   One shared loop draws whichever game is open. High scores stay in localStorage. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const canvas = $("#arcCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  // small sounds, and a "win" event the companion reacts to
  let ac = null;
  const audio = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); } catch (_) { ac = null; } return ac; };
  const beep = (f, d = 0.06, type = "square", v = 0.05) => {
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + 0.02);
  };
  const boom = () => { beep(90, 0.35, "sawtooth", 0.08); beep(60, 0.45, "square", 0.05); };
  const adv = (icon, title, text) => document.dispatchEvent(new CustomEvent("arcade:win", { detail: { title, text } }));
  const track = (g) => document.dispatchEvent(new CustomEvent("arcade:open", { detail: { game: g } }));

  const rand = (n) => Math.floor(Math.random() * n);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const memory = {};                       // used when the browser blocks localStorage
  const best = {
    get: (k) => { try { const v = localStorage.getItem("arcade-best-" + k); if (v !== null) return +v || 0; } catch (_) {} return memory[k] || 0; },
    set: (k, v) => { memory[k] = v; try { localStorage.setItem("arcade-best-" + k, v); } catch (_) {} board(); },
  };
  /* Points games save a new best the moment it is beaten, so leaving mid-game keeps it.
     startBest is the best when the round began: it decides the "New best!" message. */
  let startBest = 0;
  const begin = (k) => { startBest = best.get(k); };
  const record = (k, score) => { if (score > best.get(k)) best.set(k, score); hud(score, best.get(k)); };
  const announce = (k, score) => document.dispatchEvent(new CustomEvent("arcade:best", { detail: { game: k, score } }));
  const finish = (k, score) => { record(k, score); const isNew = score > startBest; if (isNew) announce(k, score); return isNew; };
  /* one scoreboard shared by all four games */
  function board(cur) {
    document.querySelectorAll("#arcBoard li").forEach((li) => {
      const v = best.get(li.dataset.k);
      li.lastElementChild.textContent = v ? (li.dataset.k === "sweeper" ? v + "s" : String(v)) : "–";
      if (cur) li.classList.toggle("is-on", li.dataset.k === cur);
    });
  }
  const roundRect = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  };

  /* ---------- shared screen, HUD and overlay ---------- */
  let W = 400, H = 400;
  function setSize(w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = w; H = h;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.parentElement.style.maxWidth = w + "px";
    canvas.style.aspectRatio = `${w} / ${h}`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const ui = {
    title: $("#arcTitle"), help: $("#arcHelp"), s1l: $("#arcS1Label"), s1: $("#arcS1"), s2l: $("#arcS2Label"), s2: $("#arcS2"),
    alt: $("#arcAlt"), restart: $("#arcRestart"), pause: $("#arcPause"), ov: $("#arcOverlay"), ovT: $("#arcOvTitle"), ovP: $("#arcOvText"), ovB: $("#arcOvBtn"),
  };
  const hud = (a, b) => { if (a !== undefined) ui.s1.textContent = a; if (b !== undefined) ui.s2.textContent = b; };
  let ovAction = null;
  function overlay(title, text, button, action) {
    ui.ovT.textContent = title; ui.ovP.textContent = text; ui.ovB.textContent = button;
    ovAction = action; ui.ov.hidden = false;
  }
  const hideOverlay = () => { ui.ov.hidden = true; };
  ui.ovB.addEventListener("click", () => { hideOverlay(); focused = true; ovAction && ovAction(); });

  /* Snake */
  const snake = (() => {
    const N = 20, S = 22;
    let body, dir, queue, food, gold, goldT, score, acc, step, running, paused;
    const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
    const free = () => {
      let p;
      do p = [rand(N), rand(N)]; while (body.some((b) => same(b, p)) || same(p, food) || same(p, gold));
      return p;
    };
    function reset() {
      body = [[7, 10], [6, 10], [5, 10], [4, 10]]; dir = [1, 0]; queue = [];
      score = 0; acc = 0; step = 0.13; running = false; paused = false; food = null; gold = null;
      food = free();
      begin("snake"); hud(0, best.get("snake"));
      overlay("Snake", "Eat apples, grow longer, don't hit the walls or yourself. Golden apples are worth 5.", "Start", () => { running = true; });
    }
    function turn(dx, dy) {
      const last = queue.length ? queue[queue.length - 1] : dir;
      if ((last[0] === -dx && last[1] === -dy) || (last[0] === dx && last[1] === dy)) return;
      if (queue.length < 2) queue.push([dx, dy]);
    }
    function over() {
      running = false;
      beep(140, 0.3, "sawtooth", 0.06);
      const isNew = finish("snake", score);
      overlay("Game over", `You scored ${score}.` + (isNew ? " New best!" : ""), "Play again", () => { reset(); hideOverlay(); running = true; });
    }
    function win() {
      running = false;
      finish("snake", score);
      overlay("You filled the board!", `Perfect game: ${score} points.`, "Play again", start);
    }
    function start() { reset(); hideOverlay(); running = true; }
    function tick() {
      if (queue.length) dir = queue.shift();
      const head = [body[0][0] + dir[0], body[0][1] + dir[1]];
      const hit = head[0] < 0 || head[1] < 0 || head[0] >= N || head[1] >= N || body.slice(0, -1).some((b) => same(b, head));
      if (hit) return over();
      body.unshift(head);
      if (same(head, food)) {
        score++; step = Math.max(0.065, step - 0.003); beep(660, 0.05);
        if (body.length >= N * N - 1) return win();
        food = free();
        if (!gold && Math.random() < 0.18) { gold = free(); goldT = 6; }
        if (score === 15) adv("🐍", "Snake Charmer", "Scored 15 in Snake");
      } else if (same(head, gold)) {
        score += 5; gold = null; beep(990, 0.08); setTimeout(() => beep(1320, 0.08), 70);
      } else body.pop();
      record("snake", score);
    }
    function frame(dt) {
      if (running && !paused) {
        acc += dt;
        while (acc >= step && running) { acc -= step; tick(); }
        if (gold && (goldT -= dt) <= 0) gold = null;
      }
      draw();
    }
    function draw() {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        ctx.fillStyle = (x + y) & 1 ? "#141c28" : "#111925"; ctx.fillRect(x * S, y * S, S, S);
      }
      const apple = (p, col) => {
        const cx = p[0] * S + S / 2, cy = p[1] * S + S / 2 + 1;
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, S * 0.38, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.beginPath(); ctx.arc(cx - 3, cy - 3, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#5a3a1a"; ctx.fillRect(cx - 1, cy - S * 0.5, 2, 5);
        ctx.fillStyle = "#3e8e2f"; ctx.beginPath(); ctx.ellipse(cx + 4, cy - S * 0.42, 4, 2, -0.5, 0, Math.PI * 2); ctx.fill();
      };
      apple(food, "#e23b3b");
      if (gold) apple(gold, goldT < 2 && (goldT * 6) % 1 < 0.5 ? "#fff3a0" : "#f5c518");
      body.forEach((b, i) => {
        const t = i / body.length;
        ctx.fillStyle = i === 0 ? "#7dd3fc" : `hsl(${199 + t * 40}, 85%, ${58 - t * 14}%)`;
        roundRect(b[0] * S + 1.5, b[1] * S + 1.5, S - 3, S - 3, i === 0 ? 7 : 5); ctx.fill();
      });
      const h = body[0], hx = h[0] * S + S / 2, hy = h[1] * S + S / 2;
      const ex = dir[1] !== 0 ? 5 : 0, ey = dir[0] !== 0 ? 5 : 0;
      ctx.fillStyle = "#fff";
      [[1, 1], [-1, -1]].forEach(([a]) => { ctx.beginPath(); ctx.arc(hx + dir[0] * 4 + ex * a, hy + dir[1] * 4 + ey * a, 3, 0, Math.PI * 2); ctx.fill(); });
      ctx.fillStyle = "#111";
      [[1], [-1]].forEach(([a]) => { ctx.beginPath(); ctx.arc(hx + dir[0] * 5 + ex * a, hy + dir[1] * 5 + ey * a, 1.5, 0, Math.PI * 2); ctx.fill(); });
      if (paused) { ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(0, 0, W, H); ctx.fillStyle = "#fff"; ctx.font = "600 28px Bricolage Grotesque, sans-serif"; ctx.textAlign = "center"; ctx.fillText("Paused", W / 2, H / 2); }
    }
    const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
    let sw = null;
    return {
      id: "snake", title: "Snake", size: [N * S, N * S], stats: ["Score", "Best"],
      help: "Arrow keys or W A S D to turn · P or ⏸ to pause · on phones, swipe on the board.",
      reset, frame, start,
      pause(on) { if (!running) return false; paused = on === undefined ? !paused : on; return paused; },
      key(e) {
        const k = KEYS[e.key] || KEYS[e.key.toLowerCase()];
        if (k) { if (running && !paused) turn(...k); return true; }
        return false;
      },
      down(x, y) { sw = [x, y]; },
      up(x, y) {
        if (!sw) return;
        const dx = x - sw[0], dy = y - sw[1]; sw = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 18 || !running || paused) return;
        if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0); else turn(0, Math.sign(dy));
      },
      stop() { running = false; },
    };
  })();

  /* Bubble shooter */
  const bubbles = (() => {
    const R = 16, D = 32, COLS = 12, RH = R * Math.sqrt(3), BW = 400, BH = 580;
    const SX = BW / 2, SY = BH - 44, DANGER = BH - 100, SPEED = 760;
    const COLORS = ["#ef4444", "#facc15", "#22c55e", "#3b82f6", "#a855f7", "#f97316"];
    let grid, parity, shot, cur, next, angle, score, level, shots, fx, running, paused = false;
    const off = (r) => ((r + parity) & 1 ? R : 0);
    const cols = (r) => (off(r) ? COLS - 1 : COLS);
    const pos = (r, c) => [R + c * D + off(r), R + r * RH];
    const get = (r, c) => (grid[r] ? grid[r][c] || null : null);
    const neighbours = (r, c) => {
      const o = off(r) ? 1 : 0;
      return [[r, c - 1], [r, c + 1], [r - 1, c - 1 + o], [r - 1, c + o], [r + 1, c - 1 + o], [r + 1, c + o]]
        .filter(([a, b]) => a >= 0 && b >= 0 && b < cols(a));
    };
    const palette = () => COLORS.slice(0, Math.min(6, 4 + Math.floor((level - 1) / 2)));
    const onBoard = () => { const s = new Set(); grid.forEach((row) => row.forEach((v) => v && s.add(v))); return [...s]; };
    const pickColour = () => { const b = onBoard(); const p = b.length ? b : palette(); return p[rand(p.length)]; };
    function build(rows) {
      grid = []; parity = 0;
      const p = palette();
      for (let r = 0; r < rows; r++) { const row = Array(COLS).fill(null); for (let c = 0; c < cols(r); c++) row[c] = p[rand(p.length)]; grid.push(row); }
    }
    function reset() {
      level = 1; score = 0; shots = 0; fx = []; shot = null; angle = -Math.PI / 2; running = false; paused = false;
      build(6); cur = pickColour(); next = pickColour();
      begin("bubbles"); hud(0, best.get("bubbles"));
      overlay("Bubble Shooter", "Aim and shoot. Join 3 or more of the same colour to pop them, and drop everything hanging below.", "Start", () => { running = true; });
    }
    function fire() {
      if (!running || paused || shot) return;
      shot = { x: SX, y: SY, vx: Math.cos(angle) * SPEED, vy: Math.sin(angle) * SPEED, c: cur };
      cur = next; next = pickColour();
      beep(520, 0.04, "triangle", 0.05);
    }
    function flood(r, c, test) {
      const seen = new Set([r + "," + c]), out = [[r, c]];
      for (let i = 0; i < out.length; i++) for (const [a, b] of neighbours(...out[i])) {
        const k = a + "," + b;
        if (!seen.has(k) && get(a, b) && test(get(a, b))) { seen.add(k); out.push([a, b]); }
      }
      return out;
    }
    function snap(x, y, colour) {
      const r0 = Math.max(0, Math.round((y - R) / RH));
      let bestCell = null, bd = Infinity;
      for (let r = Math.max(0, r0 - 1); r <= r0 + 1; r++) for (let c = 0; c < cols(r); c++) {
        if (get(r, c)) continue;
        const [cx, cy] = pos(r, c), d = (cx - x) ** 2 + (cy - y) ** 2;
        const attached = r === 0 || neighbours(r, c).some(([a, b]) => get(a, b));
        if (attached && d < bd) { bd = d; bestCell = [r, c]; }
      }
      if (!bestCell) bestCell = [r0, clamp(Math.round((x - R - off(r0)) / D), 0, cols(r0) - 1)];
      const [r, c] = bestCell;
      while (grid.length <= r) grid.push(Array(COLS).fill(null));
      grid[r][c] = colour;

      const group = flood(r, c, (v) => v === colour);
      if (group.length >= 3) {
        group.forEach(([a, b]) => { const [px, py] = pos(a, b); fx.push({ x: px, y: py, c: grid[a][b], t: 0, kind: "pop" }); grid[a][b] = null; });
        score += group.length * 10;
        // anything no longer connected to the top row falls
        const kept = new Set();
        grid[0] && grid[0].forEach((v, b) => { if (v) flood(0, b, () => true).forEach(([a, bb]) => kept.add(a + "," + bb)); });
        let dropped = 0;
        grid.forEach((row, a) => row.forEach((v, b) => {
          if (v && !kept.has(a + "," + b)) { const [px, py] = pos(a, b); fx.push({ x: px, y: py, c: v, vy: -60 - Math.random() * 80, vx: (Math.random() - 0.5) * 80, kind: "fall" }); row[b] = null; dropped++; }
        }));
        score += dropped * 20;
        beep(880, 0.05, "triangle", 0.06); setTimeout(() => beep(1175, 0.06, "triangle", 0.05), 50);
        if (group.length + dropped >= 10) adv("🫧", "Pop Star", "Popped 10 bubbles with one shot");
      } else {
        shots++;
        beep(220, 0.04, "sine", 0.05);
        if (shots >= Math.max(3, 7 - level)) { shots = 0; addRow(); }
      }
      while (grid.length && grid[grid.length - 1].every((v) => !v)) grid.pop();
      record("bubbles", score);
      if (!grid.length) {
        score += 100 * level; level++; record("bubbles", score);
        adv("🏁", "Board Cleared", "Cleared a whole Bubble Shooter board");
        build(5 + Math.min(level, 4)); cur = pickColour(); next = pickColour(); shots = 0;
        hud(score);
        return;
      }
      if ((grid.length - 1) * RH + R * 2 > DANGER) over();
    }
    function addRow() {
      parity ^= 1;
      const p = onBoard().length ? onBoard() : palette();
      const row = Array(COLS).fill(null);
      for (let c = 0; c < cols(0); c++) row[c] = p[rand(p.length)];
      grid.unshift(row);
    }
    function over() {
      running = false; shot = null;
      beep(150, 0.4, "sawtooth", 0.06);
      const isNew = finish("bubbles", score);
      overlay("The bubbles reached the line", `You scored ${score}.` + (isNew ? " New best!" : ""), "Play again", () => { reset(); hideOverlay(); running = true; });
    }
    function update(dt) {
      if (shot) {
        let dist = SPEED * dt;
        const n = Math.ceil(dist / 4);
        for (let i = 0; i < n && shot; i++) {
          shot.x += (shot.vx * dt) / n; shot.y += (shot.vy * dt) / n;
          if (shot.x < R) { shot.x = R; shot.vx *= -1; }
          if (shot.x > BW - R) { shot.x = BW - R; shot.vx *= -1; }
          let hit = shot.y <= R;
          if (!hit) {
            const r0 = Math.round((shot.y - R) / RH);
            for (let r = Math.max(0, r0 - 1); r <= r0 + 1 && !hit; r++) for (let c = 0; c < cols(r); c++) {
              if (!get(r, c)) continue;
              const [cx, cy] = pos(r, c);
              if ((cx - shot.x) ** 2 + (cy - shot.y) ** 2 < (D - 5) ** 2) { hit = true; break; }
            }
          }
          if (hit) { const s = shot; shot = null; snap(s.x, s.y, s.c); }
        }
      }
      fx = fx.filter((f) => {
        if (f.kind === "pop") { f.t += dt; return f.t < 0.25; }
        f.vy += 900 * dt; f.y += f.vy * dt; f.x += f.vx * dt; return f.y < BH + R;
      });
    }
    function ball(x, y, c, s = 1, a = 1) {
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(x - 5 * s, y - 6 * s, 2, x, y, R * s);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.18, c); g.addColorStop(1, shade(c));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, (R - 1) * s, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    const shadeCache = {};
    function shade(hex) {
      if (shadeCache[hex]) return shadeCache[hex];
      const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(v * 0.55);
      return (shadeCache[hex] = `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`);
    }
    function draw() {
      const bg = ctx.createLinearGradient(0, 0, 0, BH);
      bg.addColorStop(0, "#1e1b4b"); bg.addColorStop(1, "#0f172a");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, BW, BH);
      ctx.strokeStyle = "rgba(248,113,113,.55)"; ctx.setLineDash([8, 8]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, DANGER); ctx.lineTo(BW, DANGER); ctx.stroke(); ctx.setLineDash([]);
      grid.forEach((row, r) => row.forEach((v, c) => { if (v) { const [x, y] = pos(r, c); ball(x, y, v); } }));
      // aiming guide with one bounce
      if (running && !shot) {
        let x = SX, y = SY, vx = Math.cos(angle), vy = Math.sin(angle);
        ctx.fillStyle = "rgba(255,255,255,.55)";
        for (let i = 0; i < 36; i++) {
          x += vx * 12; y += vy * 12;
          if (x < R || x > BW - R) { vx *= -1; x = clamp(x, R, BW - R); }
          if (y < R) break;
          ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
        }
      }
      fx.forEach((f) => f.kind === "pop" ? ball(f.x, f.y, f.c, 1 + f.t * 2, 1 - f.t * 4) : ball(f.x, f.y, f.c));
      if (shot) ball(shot.x, shot.y, shot.c);
      // launcher
      ctx.fillStyle = "#334155"; ctx.beginPath(); ctx.arc(SX, SY + 8, 30, Math.PI, 0); ctx.fill();
      ctx.save(); ctx.translate(SX, SY); ctx.rotate(angle + Math.PI / 2);
      ctx.fillStyle = "#94a3b8"; roundRect(-6, -40, 12, 30, 4); ctx.fill(); ctx.restore();
      if (!shot) ball(SX, SY, cur);
      ball(SX + 70, SY + 14, next, 0.7);
      ctx.fillStyle = "#cbd5e1"; ctx.font = "500 12px Bricolage Grotesque, sans-serif"; ctx.textAlign = "left"; ctx.fillText("next", SX + 88, SY + 18);
      ctx.fillText("level " + level, 12, BH - 14);
      if (paused) { ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.fillRect(0, 0, BW, BH); ctx.fillStyle = "#fff"; ctx.font = "600 28px Bricolage Grotesque, sans-serif"; ctx.textAlign = "center"; ctx.fillText("Paused", BW / 2, BH / 2); }
    }
    const aimAt = (x, y) => { angle = clamp(Math.atan2(y - SY, x - SX), -Math.PI + 0.12, -0.12); };
    return {
      id: "bubbles", title: "Bubble Shooter", size: [BW, BH], stats: ["Score", "Best"],
      help: "Move to aim, click or tap to shoot (on phones: drag to aim, let go to shoot) · keyboard: ← → aim, Space shoot, P pause.",
      reset, start() { reset(); hideOverlay(); running = true; },
      pause(on) { if (!running) return false; paused = on === undefined ? !paused : on; return paused; },
      frame(dt) { if ((running && !paused) || (!running && fx.length)) update(dt); draw(); },
      key(e) {
        if (paused) return ["ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(e.key);
        if (e.key === "ArrowLeft") { angle = clamp(angle - 0.06, -Math.PI + 0.12, -0.12); return true; }
        if (e.key === "ArrowRight") { angle = clamp(angle + 0.06, -Math.PI + 0.12, -0.12); return true; }
        if (e.key === " " || e.key === "ArrowUp") { fire(); return true; }
        return false;
      },
      move(x, y) { if (!paused) aimAt(x, y); },
      down(x, y) { if (!paused) aimAt(x, y); },
      up(x, y) { if (paused) return; aimAt(x, y); fire(); },
      stop() { running = false; },
    };
  })();

  /* Bug sweeper */
  const sweeper = (() => {
    const N = 10, MINES = 14, C = 38;
    let cells, started, done, flags, t0, time, flagMode, hover, pressT, longPressed, pressAt = null;
    const at = (r, c) => (r >= 0 && c >= 0 && r < N && c < N ? cells[r * N + c] : null);
    const around = (r, c) => { const o = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) { const x = at(r + a, c + b); if (x) o.push(x); } return o; };
    function reset() {
      cells = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) cells.push({ r, c, mine: false, n: 0, open: false, flag: false, shade: Math.random() });
      started = false; done = false; flags = 0; time = 0; flagMode = false; hover = null;
      ui.alt.hidden = false; ui.alt.textContent = "🚩 Flag mode: off"; ui.alt.classList.remove("on");
      hud("0s", best.get("sweeper") ? best.get("sweeper") + "s" : "–");
      overlay("Bug Sweeper", `${MINES} bugs are hiding in the code. Numbers tell you how many bugs touch that square. Flag them all, open everything else.`, "Start", () => {});
    }
    function plant(sr, sc) {
      let placed = 0;
      while (placed < MINES) {
        const x = cells[rand(N * N)];
        if (x.mine || (Math.abs(x.r - sr) <= 1 && Math.abs(x.c - sc) <= 1)) continue;
        x.mine = true; placed++;
      }
      cells.forEach((x) => { x.n = around(x.r, x.c).filter((y) => y.mine).length; });
      started = true; t0 = performance.now();
    }
    function open(x) {
      if (done || x.open || x.flag) return;
      if (!started) plant(x.r, x.c);
      if (x.mine) return lose(x);
      const stack = [x];
      while (stack.length) {
        const y = stack.pop();
        if (y.open || y.flag) continue;
        y.open = true;
        if (y.n === 0) around(y.r, y.c).forEach((z) => !z.open && !z.mine && stack.push(z));
      }
      beep(440 + rand(80), 0.03, "triangle", 0.04);
      if (cells.every((y) => y.mine || y.open)) win();
    }
    function chord(x) {
      if (!x.open || !x.n) return;
      const ns = around(x.r, x.c);
      if (ns.filter((y) => y.flag).length === x.n) ns.forEach((y) => !y.flag && !y.open && open(y));
    }
    function toggleFlag(x) {
      if (done || x.open) return;
      x.flag = !x.flag; flags += x.flag ? 1 : -1;
      beep(x.flag ? 760 : 380, 0.04, "square", 0.04);
    }
    function lose(x) {
      done = true; x.boom = true;
      cells.forEach((y) => { if (y.mine) y.open = true; });
      boom();
      overlay("Bug found!", "That square had a bug in it. Debug and try again.", "Try again", () => { reset(); hideOverlay(); });
    }
    function win() {
      done = true;
      time = Math.max(1, time);
      const b = best.get("sweeper");
      if (!b || time < b) { best.set("sweeper", time); announce("sweeper", time); }
      hud(time + "s", (!b || time < b ? time : b) + "s");
      adv("🐞", "Bug Hunter", "Cleared Bug Sweeper without hitting a bug", "challenge");
      overlay("Field cleared!", `Every bug found in ${time}s.` + (!b || time < b ? " New best!" : ""), "Play again", () => { reset(); hideOverlay(); });
    }
    const cellAt = (x, y) => at(Math.floor(y / C), Math.floor(x / C));
    function draw() {
      if (started && !done) { time = Math.floor((performance.now() - t0) / 1000); hud(time + "s"); }
      cells.forEach((x) => {
        const px = x.c * C, py = x.r * C;
        if (!x.open) {
          ctx.fillStyle = (x.r + x.c) & 1 ? "#1d2738" : "#1a2333"; ctx.fillRect(px, py, C, C);
          ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(px, py, C, 4);
          ctx.fillStyle = "rgba(0,0,0,.14)"; ctx.fillRect(px, py + C - 4, C, 4);
          if (hover === x && !done) { ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(px, py, C, C); }
          if (x.flag) {
            ctx.fillStyle = "#94a3b8"; ctx.fillRect(px + C / 2 - 1, py + 8, 3, C - 16);
            ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.moveTo(px + C / 2 + 2, py + 8); ctx.lineTo(px + C - 9, py + 13); ctx.lineTo(px + C / 2 + 2, py + 18); ctx.fill();
          }
        } else {
          ctx.fillStyle = x.boom ? "#7f1d1d" : (x.r + x.c) & 1 ? "#0e141d" : "#101722"; ctx.fillRect(px, py, C, C);
          if (x.mine) bugIcon(px + 7, py + 7, C - 14);
          else if (x.n) {
            ctx.fillStyle = ["", "#38bdf8", "#4ade80", "#f87171", "#a78bfa", "#fbbf24", "#2dd4bf", "#e2e8f0", "#94a3b8"][x.n];
            ctx.font = "700 20px Bricolage Grotesque, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(x.n, px + C / 2, py + C / 2 + 1);
          }
        }
      });
      ctx.strokeStyle = "rgba(0,0,0,.12)"; ctx.lineWidth = 1;
      for (let i = 1; i < N; i++) { ctx.beginPath(); ctx.moveTo(i * C + 0.5, 0); ctx.lineTo(i * C + 0.5, H); ctx.moveTo(0, i * C + 0.5); ctx.lineTo(W, i * C + 0.5); ctx.stroke(); }
    }
    function bugIcon(x, y, s) {
      const cx = x + s / 2, cy = y + s / 2 + 1, r = s * 0.32;
      ctx.strokeStyle = "#fecaca"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
      [-1, 1].forEach((d) => {
        [-0.5, 0, 0.5].forEach((o) => { ctx.beginPath(); ctx.moveTo(cx + d * r * 0.6, cy + o * r); ctx.lineTo(cx + d * r * 1.45, cy + o * r * 1.6); ctx.stroke(); });
        ctx.beginPath(); ctx.moveTo(cx + d * r * 0.3, cy - r * 1.05); ctx.lineTo(cx + d * r * 0.75, cy - r * 1.6); ctx.stroke();
      });
      ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 1.15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#1f0a0a"; ctx.beginPath(); ctx.arc(cx, cy - r * 1.05, r * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(cx - 0.8, cy - r * 0.6, 1.6, r * 1.7);
      ctx.beginPath(); ctx.arc(cx - r * 0.45, cy, r * 0.18, 0, Math.PI * 2); ctx.arc(cx + r * 0.45, cy + r * 0.35, r * 0.18, 0, Math.PI * 2); ctx.fill();
    }
    return {
      id: "sweeper", title: "Bug Sweeper", size: [N * C, N * C], stats: ["Time", "Best"],
      help: "Click to open a square · right-click (or long-press, or Flag mode) to flag a bug · click a number to open around it.",
      reset, frame() { draw(); }, start() { reset(); hideOverlay(); },
      alt() { flagMode = !flagMode; ui.alt.textContent = `🚩 Flag mode: ${flagMode ? "on" : "off"}`; ui.alt.classList.toggle("on", flagMode); },
      key() { return false; },
      down(x, y, e) {
        const cell = cellAt(x, y); if (!cell) return;
        longPressed = false;
        if (e.button === 2) { toggleFlag(cell); longPressed = true; return; }
        clearTimeout(pressT);
        pressAt = [x, y];
        pressT = setTimeout(() => { longPressed = true; toggleFlag(cell); if (navigator.vibrate) navigator.vibrate(15); }, 420);
      },
      move(x, y) {
        hover = cellAt(x, y);
        if (pressAt && Math.hypot(x - pressAt[0], y - pressAt[1]) > 12) { clearTimeout(pressT); pressAt = null; }
      },
      up(x, y) {
        clearTimeout(pressT); pressAt = null;
        const cell = cellAt(x, y); if (!cell || longPressed) return;
        if (flagMode) toggleFlag(cell);
        else if (cell.open) chord(cell);
        else open(cell);
      },
      cancel() { clearTimeout(pressT); pressAt = null; },
      stop() { clearTimeout(pressT); },
    };
  })();

  /* Block 2048 */
  const blocks = (() => {
    const N = 4, SIZE = 400, GAP = 12, T = (SIZE - GAP * (N + 1)) / N, ANIM = 0.11;
    const BLOCK = {
      2: ["Bit", "#1e293b", "#cbd5e1"], 4: ["Nibble", "#1e3a5f", "#e0f2fe"], 8: ["Byte", "#1d4e89", "#fff"], 16: ["Word", "#1e64b0", "#fff"],
      32: ["Loop", "#0e7fc4", "#fff"], 64: ["Function", "#0ea5e9", "#04121c"], 128: ["Module", "#22d3ee", "#04121c"], 256: ["Library", "#2dd4bf", "#04121c"],
      512: ["App", "#818cf8", "#fff"], 1024: ["Startup", "#a78bfa", "#fff"], 2048: ["Unicorn", "#f0abfc", "#3b0764"], 4096: ["Legend", "#fbbf24", "#3a2a00"],
    };
    let tiles, score, animT, running, won, sw, pending = null, gen = 0;
    const empty = () => {
      const taken = new Set(tiles.filter((t) => !t.dead).map((t) => t.r * N + t.c)), out = [];
      for (let i = 0; i < N * N; i++) if (!taken.has(i)) out.push(i);
      return out;
    };
    function spawn() {
      const e = empty(); if (!e.length) return;
      const i = e[rand(e.length)];
      tiles.push({ v: Math.random() < 0.9 ? 2 : 4, r: Math.floor(i / N), c: i % N, fr: Math.floor(i / N), fc: i % N, born: 0 });
    }
    function reset() {
      tiles = []; score = 0; animT = 1; running = false; won = false; pending = null; gen++;
      spawn(); spawn();
      begin("blocks"); hud(0, best.get("blocks"));
      overlay("Block 2048", "Slide the tiles. Two of the same merge into the next one: Bit → Nibble → Byte … all the way to Unicorn (2048).", "Start", () => { running = true; });
    }
    function move(dr, dc) {
      if (!running) return;
      if (animT < 1) { pending = [dr, dc]; return; }
      const live = tiles.filter((t) => !t.dead);
      live.forEach((t) => { t.fr = t.r; t.fc = t.c; t.merged = false; });
      const g = Array.from({ length: N }, () => Array(N).fill(null));
      live.forEach((t) => { g[t.r][t.c] = t; });
      const order = [...Array(N).keys()];
      const rows = dr > 0 ? [...order].reverse() : order, colsO = dc > 0 ? [...order].reverse() : order;
      let moved = false;
      for (const r of rows) for (const c of colsO) {
        const t = g[r][c]; if (!t) continue;
        let nr = r, nc = c;
        while (nr + dr >= 0 && nr + dr < N && nc + dc >= 0 && nc + dc < N && !g[nr + dr][nc + dc]) { nr += dr; nc += dc; }
        const tr = nr + dr, tc = nc + dc;
        const target = tr >= 0 && tr < N && tc >= 0 && tc < N ? g[tr][tc] : null;
        if (target && target.v === t.v && !target.merged) {
          g[r][c] = null; t.r = tr; t.c = tc; t.dead = true;
          target.v *= 2; target.merged = true; target.born = -0.6; score += target.v; moved = true;
          if (target.v === 2048 && !won) { won = true; setTimeout(() => { adv("🦄", "Unicorn", "Reached the 2048 tile", "challenge"); overlay("Unicorn unlocked!", "2048 reached. Keep going for Legend?", "Keep playing", () => {}); }, 200); }
        } else if (nr !== r || nc !== c) {
          g[r][c] = null; g[nr][nc] = t; t.r = nr; t.c = nc; moved = true;
        }
      }
      if (!moved) return;
      animT = 0;
      beep(330 + rand(60), 0.03, "triangle", 0.03);
      const myGen = gen;
      setTimeout(() => {
        if (myGen !== gen) return;             // a new game started meanwhile
        tiles = tiles.filter((t) => !t.dead); spawn(); record("blocks", score);
        animT = 1;
        if (stuck()) return over();
        if (pending) { const p = pending; pending = null; move(...p); }
      }, ANIM * 1000);
    }
    function stuck() {
      if (empty().length) return false;
      const g = Array.from({ length: N }, () => Array(N).fill(0));
      tiles.forEach((t) => { g[t.r][t.c] = t.v; });
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if ((c + 1 < N && g[r][c] === g[r][c + 1]) || (r + 1 < N && g[r][c] === g[r + 1][c])) return false;
      return true;
    }
    function over() {
      running = false;
      const isNew = finish("blocks", score);
      overlay("No moves left", `You scored ${score}.` + (isNew ? " New best!" : ""), "Play again", () => { reset(); hideOverlay(); running = true; });
    }
    const ease = (p) => 1 - (1 - p) * (1 - p);
    function draw(dt) {
      animT = Math.min(1, animT + dt / ANIM);
      ctx.fillStyle = "#0b1119"; roundRect(0, 0, SIZE, SIZE, 14); ctx.fill();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { ctx.fillStyle = "#151d2a"; roundRect(GAP + c * (T + GAP), GAP + r * (T + GAP), T, T, 8); ctx.fill(); }
      const p = ease(animT);
      [...tiles].sort((a, b) => (a.dead ? -1 : 0) - (b.dead ? -1 : 0)).forEach((t) => {
        t.born = Math.min(1, t.born + dt * 6);
        const s = t.born < 0 ? 1 + Math.sin((t.born + 0.6) / 0.6 * Math.PI) * 0.12 : 0.4 + 0.6 * ease(Math.max(0, t.born));
        const x = GAP + (t.fc + (t.c - t.fc) * p) * (T + GAP), y = GAP + (t.fr + (t.r - t.fr) * p) * (T + GAP);
        const [name, col, ink] = BLOCK[t.v] || ["Legend+", "#f8fafc", "#0f172a"];
        ctx.save(); ctx.translate(x + T / 2, y + T / 2); ctx.scale(s, s);
        ctx.fillStyle = col; roundRect(-T / 2, -T / 2, T, T, 8); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.16)"; roundRect(-T / 2, -T / 2, T, T * 0.35, 8); ctx.fill();
        ctx.fillStyle = ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = `700 ${t.v >= 1024 ? 26 : 30}px Bricolage Grotesque, sans-serif`; ctx.fillText(t.v, 0, -6);
        ctx.font = "500 12px Bricolage Grotesque, sans-serif"; ctx.globalAlpha = 0.85; ctx.fillText(name, 0, 22); ctx.globalAlpha = 1;
        ctx.restore();
      });
    }
    const DIRS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], w: [-1, 0], s: [1, 0], a: [0, -1], d: [0, 1] };
    return {
      id: "blocks", title: "Block 2048", size: [SIZE, SIZE], stats: ["Score", "Best"],
      help: "Arrow keys or W A S D to slide · on phones, swipe on the board.",
      reset, frame(dt) { draw(dt); }, start() { reset(); hideOverlay(); running = true; },
      key(e) { const d = DIRS[e.key] || DIRS[e.key.toLowerCase()]; if (d) { move(...d); return true; } return false; },
      down(x, y) { sw = [x, y]; },
      up(x, y) {
        if (!sw) return;
        const dx = x - sw[0], dy = y - sw[1]; sw = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        if (Math.abs(dx) > Math.abs(dy)) move(0, Math.sign(dx)); else move(Math.sign(dy), 0);
      },
      stop() { running = false; },
    };
  })();

  /* ---------- picking a game, input, loop ---------- */
  const GAMES = { bubbles, snake, sweeper, blocks };
  let game = null, focused = false;
  function load(id) {
    if (!GAMES[id]) return;
    game && game.stop && game.stop();
    game = GAMES[id];
    document.querySelectorAll(".arc-card").forEach((b) => b.classList.toggle("on", b.dataset.game === id));
    board(id);
    ui.title.textContent = game.title; ui.help.textContent = game.help;
    ui.s1l.textContent = game.stats[0]; ui.s2l.textContent = game.stats[1];
    ui.alt.hidden = true; ui.alt.classList.remove("on");
    ui.pause.hidden = !game.pause; showPaused(false);
    setSize(...game.size);
    game.reset();
  }
  let visible = false;
  document.querySelectorAll(".arc-card").forEach((b) => b.addEventListener("click", () => { load(b.dataset.game); focused = true; track(b.dataset.game); }));
  function showPaused(p) { ui.pause.textContent = p ? "▶ Resume" : "⏸ Pause"; ui.pause.classList.toggle("on", !!p); ui.pause.setAttribute("aria-pressed", p ? "true" : "false"); }
  function setPause(on) { if (!game || !game.pause) return; showPaused(game.pause(on)); }
  ui.restart.addEventListener("click", () => { (game.start || game.reset)(); showPaused(false); focused = true; });
  ui.pause.addEventListener("click", () => { setPause(); focused = true; });
  document.addEventListener("visibilitychange", () => { if (document.hidden) setPause(true); });
  ui.alt.addEventListener("click", () => { game.alt && game.alt(); focused = true; });

  const local = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
  };
  canvas.addEventListener("pointerdown", (e) => { focused = true; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} game.down && game.down(...local(e), e); });
  canvas.addEventListener("pointermove", (e) => game.move && game.move(...local(e), e));
  canvas.addEventListener("pointerup", (e) => game.up && game.up(...local(e), e));
  canvas.addEventListener("pointercancel", () => game.cancel && game.cancel());
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  // keys go to the game only while you're playing it (so the guitar keys and page scrolling keep working elsewhere)
  document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#arcade")) focused = false; });
  window.addEventListener("keydown", (e) => {
    if (!focused || !visible || !game || e.ctrlKey || e.metaKey || e.altKey) return;
    // while a Start or Play again card is up, Space and Enter belong to its button
    if (!ui.ov.hidden && (e.key === " " || e.key === "Enter")) return;
    if (/INPUT|TEXTAREA/.test((e.target && e.target.tagName) || "")) return;
    if ((e.key === "p" || e.key === "P") && game.pause) { setPause(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (game.key(e)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  let last = performance.now();
  new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (!visible) setPause(true); }).observe($("#arcade"));
  (function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (game && visible) game.frame(dt);
    requestAnimationFrame(loop);
  })(last);

  load("bubbles");
  window.Arcade = { load };
})();
