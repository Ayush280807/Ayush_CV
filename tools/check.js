#!/usr/bin/env node
/* © 2026 Ayush Shaw. All rights reserved.
   Browser checks for the whole site, run in headless Chrome with real mouse,
   touch and keyboard input. No dependencies; needs Node 22+ and Google Chrome.
   Usage:  node tools/check.js [url] [folder for screenshots] [part,part]
   Parts:  layout (or layout-375, -768, -1100, -1280, -1536), tour, ayu, arcade, blocks, phone, page (default: all)
   The default url is the local server: node tools/serve.js 5180 */
"use strict";

const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const BASE = (process.argv[2] || "http://127.0.0.1:5180/").replace(/\/?$/, "/");
const SHOTS = process.argv[3] || "";
const ONLY = (process.argv[4] || "").split(",").filter(Boolean);
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let failed = 0, passed = 0;
function check(group, name, ok, detail) {
  if (ok) passed++; else failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${group}: ${name}${ok || detail === undefined ? "" : "  -> " + JSON.stringify(detail)}`);
}

async function launch() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "cv-check-"));
  const proc = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", "--no-first-run", "--no-default-browser-check",
    "--mute-audio", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--autoplay-policy=no-user-gesture-required", "--user-data-dir=" + profile, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const ws = await new Promise((resolve, reject) => {
    let log = "";
    proc.stderr.on("data", (d) => { log += d; const m = log.match(/ws:\/\/\S+/); if (m) resolve(m[0]); });
    setTimeout(() => { reject(new Error("Chrome did not start")); if (!/ws:/.test(log)) proc.kill(); }, 45000).unref();
  });
  const sock = new WebSocket(ws);
  await new Promise((r) => { sock.onopen = r; });
  let id = 0;
  const calls = new Map(), listeners = [];
  sock.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const c = calls.get(d.id); calls.delete(d.id); if (d.error) c.reject(new Error(d.error.message)); else c.resolve(d.result); }
    else listeners.forEach((l) => l(d));
  };
  const send = (method, params, sessionId) => new Promise((resolve, reject) => {
    calls.set(++id, { resolve, reject });
    sock.send(JSON.stringify({ id, method, params: params || {}, sessionId }));
  });
  const close = async () => {
    const gone = new Promise((r) => proc.once("exit", r));
    send("Browser.close").catch(() => {});
    await Promise.race([gone, wait(8000).then(() => proc.kill())]);
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (_) {}
  };
  return { send, listeners, close };
}

/* one isolated visitor per screen size */
async function visitor(browser, { width, height, touch, reduced, visited = true, before = "", rewrite, path: at = "" }) {
  const { browserContextId } = await browser.send("Target.createBrowserContext");
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId } = await browser.send("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => browser.send(m, p, sessionId);
  const problems = [];
  browser.listeners.push(async (d) => {
    if (d.sessionId !== sessionId) return;
    if (d.method === "Runtime.exceptionThrown") problems.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") problems.push(d.params.args.map((a) => a.value).join(" "));
    if (d.method === "Log.entryAdded" && d.params.entry.level === "error") problems.push(d.params.entry.text + " " + (d.params.entry.url || ""));
    if (d.method === "Fetch.requestPaused") {
      const { requestId } = d.params;
      const { body, base64Encoded } = await s("Fetch.getResponseBody", { requestId });
      const text = rewrite.edit(base64Encoded ? Buffer.from(body, "base64").toString("utf8") : body);
      await s("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "text/javascript; charset=utf-8" }], body: Buffer.from(text).toString("base64") });
    }
  });
  await Promise.all([s("Page.enable"), s("Runtime.enable"), s("Log.enable")]);
  if (rewrite) await s("Fetch.enable", { patterns: [{ urlPattern: "*" + rewrite.file, requestStage: "Response" }] });
  await s("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: !!touch });
  await s("Emulation.setFocusEmulationEnabled", { enabled: true });
  if (touch) await s("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await s("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }] });
  await s("Page.addScriptToEvaluateOnNewDocument", { source: `try { ${visited ? 'if (!sessionStorage.seen) { sessionStorage.seen = 1; localStorage.setItem("ayu.greeted", "1"); localStorage.setItem("ayu.quiet", "1"); }' : ""} } catch (_) {} ${before}` });
  const js = async (fn, ...args) => {
    const src = typeof fn === "string" ? fn : `(${fn})(${args.map((a) => JSON.stringify(a)).join(",")})`;
    const r = await s("Runtime.evaluate", { expression: src, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const ready = async () => {
    for (let i = 0; i < 100; i++) { await wait(100); try { if (await js(() => location.href !== "about:blank" && document.readyState === "complete")) break; } catch (_) {} }
    await wait(1500);
  };
  await s("Page.navigate", { url: BASE + at });
  await ready();
  const mouse = (type, x, y, extra) => s("Input.dispatchMouseEvent", { type, x, y, button: "none", ...extra });
  const press = (x, y, button = "left", clickCount = 1) => mouse("mousePressed", x, y, { button, buttons: button === "right" ? 2 : 1, clickCount });
  const release = (x, y, button = "left", clickCount = 1) => mouse("mouseReleased", x, y, { button, clickCount });
  const finger = (type, pts) => s("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y]) => ({ x, y })) });
  const v = {
    js, ready, problems, mouse,
    until: async (fn, ms = 6000, ...args) => { for (let t = 0; t < ms; t += 150) { if (await js(fn, ...args)) return true; await wait(150); } return false; },
    settled: async () => { let a = "", same = 0; for (let i = 0; i < 50 && same < 3; i++) { const b = JSON.stringify(await js(companion)); same = a === b ? same + 1 : 0; a = b; await wait(120); } return JSON.parse(a); }, press, release, finger,
    click: async (x, y, button, n) => { await mouse("mouseMoved", x, y); await press(x, y, button, n); await release(x, y, button, n); },
    tap: async (x, y) => { await finger("touchStart", [[x, y]]); await finger("touchEnd", []); },
    key: async (key, code, vk, text) => {
      await s("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", key, code: code || key, windowsVirtualKeyCode: vk, text });
      await s("Input.dispatchKeyEvent", { type: "keyUp", key, code: code || key, windowsVirtualKeyCode: vk });
    },
    box: (sel, i = 0) => js((q, n) => { const r = document.querySelectorAll(q)[n].getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; }, sel, i),
    scrollTo: async (sel, block = "center") => { await js((q, b) => { document.querySelector(q).scrollIntoView({ behavior: "instant", block: b }); }, sel, block); await wait(350); },
    shot: async (name) => { if (!SHOTS) return; const { data } = await s("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(path.join(SHOTS, name + ".png"), Buffer.from(data, "base64")); },
    close: () => browser.send("Target.disposeBrowserContext", { browserContextId }),
  };
  return v;
}

const SECTIONS = ["home", "about", "education", "skills", "projects", "achievements", "interests", "arcade", "resume", "contact"];
const companion = () => {
  const h = document.getElementById("ayu"), r = document.getElementById("ayuFigure").getBoundingClientRect();
  return { mode: h.dataset.mode, side: h.dataset.side, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
};
/* does the figure sit on top of a control, or on text that starts inside it? */
const hides = () => {
  const host = document.getElementById("ayu"), f = document.getElementById("ayuFigure").getBoundingClientRect();
  const l = Math.max(0, f.left) + 6, r = Math.min(document.documentElement.clientWidth, f.right) - 6, t = f.top + 6, b = f.bottom - 6;
  const out = [];
  for (const el of document.querySelectorAll("main a, main button, main input, main textarea, main canvas#arcCanvas")) {
    if (host.contains(el) || !el.offsetParent) continue;
    const q = el.getBoundingClientRect();
    if (q.left < r && q.right > l && q.top < b && q.bottom > t) out.push((el.id || el.textContent.trim()).slice(0, 24));
  }
  return out;
};

async function layout(browser, size) {
  const g = `${size.width}x${size.height}${size.touch ? " touch" : ""}`;
  const v = await visitor(browser, size);
  const wide = [], hidden = [];
  for (const id of SECTIONS) {
    await v.scrollTo("#" + id, "start");
    await wait(size.reduced ? 500 : 1500);
    const o = await v.js(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (o > 0) wide.push([id, o]);
    if (id !== "home") { await v.settled(); await wait(300); await v.settled(); const c = await v.js(hides); if (c.length) hidden.push([id, c]); }
    if (["home", "skills", "projects", "arcade"].includes(id)) await v.shot(`${size.width}-${id}`);
  }
  check(g, "no sideways scroll in any section", !wide.length, wide);
  check(g, "A Y U rests clear of every control", !hidden.length, hidden);
  const c = await v.js(companion);
  check(g, "A Y U is a readable size", c.h >= 90 && c.w >= 60, c);
  check(g, "nothing in the console", !v.problems.length, v.problems);
  await v.close();
}

async function tour(browser) {
  const g = "A Y U";
  const v = await visitor(browser, { width: 1366, height: 700, visited: false });
  await wait(1200);
  check(g, "greets a first visitor and offers the tour", await v.js(() => !document.getElementById("ayuBubble").hidden && /tour/i.test(document.getElementById("ayuActions").textContent)));
  await v.js(() => AYU.startTour());
  const stops = [];
  for (let i = 0; i < 10; i++) {
    await v.until((id) => Site.current() === id, 6000, SECTIONS[i]); await v.settled();
    await v.until(() => { const b = document.getElementById("ayuBubble").getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }, 3000);
    stops.push(await v.js(() => { const b = document.getElementById("ayuBubble").getBoundingClientRect(); return [Site.current(), !document.getElementById("ayuBubble").hidden && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight, document.getElementById("ayu").dataset.mode, Math.round(b.top), Math.round(b.bottom)]; }));
    if (i === 4) { await v.key("ArrowLeft", "ArrowLeft", 37); await wait(1500); check(g, "tour goes back with the arrow key", await v.js(() => Site.current()) === "skills"); await v.key("ArrowRight", "ArrowRight", 39); await wait(1500); }
    await v.js(() => document.querySelectorAll("#ayuActions button")[1].click());
  }
  check(g, "tour visits all ten sections in order", stops.map((s) => s[0]).join() === SECTIONS.join(), stops);
  check(g, "tour bubble stays fully on screen", stops.every((s) => s[1]), stops);
  check(g, "tour finishes", await v.js(() => document.getElementById("ayuBubble").hidden && localStorage.getItem("ayu.toured") === "1"));
  await v.js(() => AYU.startTour()); await wait(400);
  await v.js(() => document.querySelectorAll("#ayuActions button")[2].click());
  check(g, "tour can be skipped", await v.js(() => document.getElementById("ayuBubble").hidden));
  await v.js(() => AYU.startTour()); await wait(400);
  await v.js(() => document.getElementById("ayuBubbleClose").click());
  check(g, "tour can be exited", await v.js(() => document.getElementById("ayuBubble").hidden));
  await v.close();
}

async function companionTests(browser) {
  const g = "A Y U";
  let v = await visitor(browser, { width: 1366, height: 700 });
  await v.scrollTo("#projects", "start"); await wait(1500);
  for (const i of [0, 1]) {
    await v.js((n) => document.querySelectorAll(".zz")[n].scrollIntoView({ behavior: "instant", block: "center" }), i); await wait(1700);
    const b = await v.box(".zz .project", i); await v.mouse("mouseMoved", b.cx, b.cy); await wait(500);
    const c = await v.settled();
    check(g, `walks to the ${i ? "right" : "left"} card on a laptop`, c.side === (i ? "right" : "left"), c);
  }
  await v.settled();
  let a = await v.box("#ayuFigure");
  await v.mouse("mouseMoved", a.cx, a.cy); await v.press(a.cx, a.cy);
  for (let i = 1; i <= 6; i++) await v.mouse("mouseMoved", a.cx - i * 60, a.cy - i * 15, { button: "left", buttons: 1 });
  await v.release(a.cx - 360, a.cy - 90); await wait(500);
  let c = await v.js(companion);
  check(g, "can be dragged with the mouse", Math.abs(c.x - (a.x - 360)) < 25 && Math.abs(c.y - (a.y - 90)) < 25, [a, c]);
  check(g, "a drag does not open the panel", await v.js(() => document.getElementById("ayuPanel").hidden));
  await v.js(() => document.getElementById("ayuFigure").focus());
  const x0 = c.x; await v.key("ArrowLeft", "ArrowLeft", 37); await wait(900); c = await v.js(companion);
  check(g, "moves with the arrow keys", x0 - c.x > 40, [x0, c.x]);
  await v.js(() => { document.getElementById("projects").scrollIntoView({ behavior: "instant", block: "start" }); }); await wait(600);
  await v.click(20, 300, "left", 1); await v.click(20, 300, "left", 2); await wait(300); c = await v.settled();
  await v.js(() => AYU.say("Right here at the edge, and every word of this should still be readable."));
  const bub = await v.box("#ayuBubble");
  check(g, "comes when empty space is double-clicked", c.x < 30 && c.side === "left", c);
  check(g, "speech bubble is not cut off at the edge", bub.x >= 0 && bub.w > 0, bub);
  await v.js(() => document.getElementById("ayuBubbleClose").click());

  await v.key("k", "KeyK", 75); // a plain k must not open it
  check(g, "plain keys do not open the panel", await v.js(() => document.getElementById("ayuPanel").hidden));
  await v.js(() => document.querySelector(".chip-btn").click()); await wait(200);
  const replies = await v.js(async () => {
    const out = {}, last = () => [...document.querySelectorAll(".ayu-msg.from-ayu")].pop();
    for (const b of document.querySelectorAll("#ayuChips button")) {
      if (/tour/i.test(b.textContent)) continue;
      const n = document.querySelectorAll(".ayu-msg.from-ayu").length; b.click(); await new Promise((r) => setTimeout(r, 330));
      out[b.textContent] = document.querySelectorAll(".ayu-msg.from-ayu").length > n && !/don't have an answer/.test(last().textContent);
    }
    return out;
  });
  check(g, "answers all 17 suggestion chips", Object.keys(replies).length === 17 && Object.values(replies).every(Boolean), replies);
  const said = await v.js(async () => {
    const i = document.getElementById("ayuInput"), f = document.getElementById("ayuForm"), out = [];
    for (const q of ["play some games", "what is the cgpa?", "show me the projects", "qwerty zzz"]) { i.value = q; f.requestSubmit(); await new Promise((r) => setTimeout(r, 330)); out.push([...document.querySelectorAll(".ayu-msg.from-ayu")].pop().textContent.slice(0, 40)); }
    return out;
  });
  check(g, "understands typed questions", /arcade/i.test(said[0]) && /no CGPA/i.test(said[1]) && /project/i.test(said[2]) && /don't have/.test(said[3]), said);
  await v.key("Escape", "Escape", 27);
  check(g, "Escape closes the panel", await v.js(() => document.getElementById("ayuPanel").hidden));
  check(g, "nothing in the console", !v.problems.length, v.problems);
  await v.close();

  v = await visitor(browser, { width: 390, height: 844, touch: true });
  await v.scrollTo("#skills", "start"); await wait(600); await v.settled();
  const to = [195, 420];
  await v.js(() => { window.__hit = false; document.addEventListener("pointerdown", (e) => { __hit = !!e.target.closest("#ayuFigure"); }, true); });
  for (let tries = 0, hit = false; tries < 3 && !hit; tries++) { // it may walk off just before the finger lands: aim again
    a = await v.box("#ayuFigure"); const sx = Math.min(380, Math.max(10, a.cx));
    await v.finger("touchStart", [[sx, a.cy]]); hit = await v.js(() => __hit);
    if (hit) for (let i = 1; i <= 6; i++) await v.finger("touchMove", [[sx + (to[0] - sx) * i / 6, a.cy + (to[1] - a.cy) * i / 6]]);
    await v.finger("touchEnd", []); await wait(500);
  }
  c = await v.settled();
  check(g, "can be dragged by touch", Math.abs(c.x + c.w / 2 - to[0]) < 45, c);
  await v.tap(c.x + c.w / 2, c.y + c.h / 2);
  check(g, "a tap opens the panel", await v.until(() => !document.getElementById("ayuPanel").hidden, 4000));
  await v.shot("phone-panel");
  await v.js(() => { [...document.querySelectorAll("#ayuChips button")].find((b) => b.textContent === "Projects").click(); }); await wait(400);
  await v.js(() => { [...document.querySelectorAll(".ayu-msg button")].find((b) => b.textContent === "Take me there").click(); }); await wait(1800);
  check(g, "Take me there works on a phone", await v.js(() => Site.current()) === "projects");
  await v.close();
}

const center = (r, fx, fy) => [r.x + r.w * fx, r.y + r.h * fy];
const pixel = (cells, size) => { // colour in the middle of every cell of the open game's board
  const cv = document.getElementById("arcCanvas"), k = cv.width / size[0], d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data, out = [];
  for (let r = 0; r < cells; r++) for (let c = 0; c < cells; c++) {
    const s = size[0] / cells, i = (Math.floor((r * s + s / 2 + 1) * k) * cv.width + Math.floor((c * s + s / 2) * k)) * 4;
    out.push([d[i], d[i + 1], d[i + 2]]);
  }
  return out;
};
const open = async (v, id) => { await v.js((g) => document.querySelector(`[data-game=${g}]`).click(), id); await v.scrollTo("#arcCanvas"); await wait(200); };
const best = (v, id) => v.js((g) => [+localStorage.getItem("arcade-best-" + g), document.querySelector(`#arcBoard [data-k=${g}] b`).textContent], id);

async function snakeRun(v, steer) {
  const near = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 30;
  let dir = [1, 0];
  for (let i = 0; i < 260; i++) {
    const px = await v.js(pixel, 20, [440, 440]);
    const find = (c) => { const n = px.findIndex((p) => near(p, c)); return n < 0 ? null : [n % 20, Math.floor(n / 20)]; };
    if (await v.js(() => { const over = !document.getElementById("arcOverlay").hidden; if (over) document.getElementById("arcOvBtn").click(); return over; })) { dir = [1, 0]; continue; }
    const head = find([125, 211, 252]), apple = find([226, 59, 59]);
    if (!head || !apple) { await wait(20); continue; }
    if (+(await v.js(() => document.getElementById("arcS1").textContent)) >= 2) return true;
    const dx = Math.sign(apple[0] - head[0]), dy = Math.sign(apple[1] - head[1]);
    let want = dx && dx !== -dir[0] ? [dx, 0] : dy && dy !== -dir[1] ? [0, dy] : dir[0] ? [0, head[1] > 10 ? -1 : 1] : [head[0] > 10 ? -1 : 1, 0];
    if (want[0] !== dir[0] || want[1] !== dir[1]) { dir = want; await steer(want); }
    await wait(35);
  }
  return false;
}

const logRandom = "window.__rolls = []; const __r = Math.random; Math.random = () => { const v = __r(); if (/plant/.test(new Error().stack)) window.__rolls.push(v); return v; };";
async function arcade(browser) {
  const g = "Arcade";
  let v = await visitor(browser, { width: 1366, height: 900, before: logRandom });
  await v.js(() => { window.__ev = []; ["arcade:win", "arcade:best"].forEach((n) => document.addEventListener(n, (e) => __ev.push([n, e.detail]))); });

  /* Snake: eat three apples with the keyboard, then leave */
  const KEYS = { "1,0": ["ArrowRight", 39], "-1,0": ["ArrowLeft", 37], "0,1": ["ArrowDown", 40], "0,-1": ["ArrowUp", 38] };
  await open(v, "snake");
  await v.js(() => document.getElementById("arcOvBtn").focus()); await v.key(" ", "Space", 32, " "); await wait(100);
  check(g, "Space presses the Start button", await v.js(() => document.getElementById("arcOverlay").hidden));
  const ate = await snakeRun(v, (d) => v.key(KEYS[d][0], KEYS[d][0], KEYS[d][1]));
  check(g, "Snake eats apples with the keyboard", ate);
  await v.key("p", "KeyP", 80, "p");
  check(g, "Snake pauses", await v.js(() => /Resume/.test(document.getElementById("arcPause").textContent)));
  await open(v, "bubbles");
  let b = await best(v, "snake");
  check(g, "Snake keeps its best when you leave mid-game", b[0] >= 2 && b[1] === String(b[0]), b);

  /* Bubble Shooter: shoot across the board with the mouse */
  await v.js(() => document.getElementById("arcOvBtn").focus()); await v.key(" ", "Space", 32, " "); await wait(100);
  let r = await v.box("#arcCanvas");
  for (let i = 0; i < 24; i++) { const [x, y] = center(r, 0.06 + (i * 0.37) % 0.88, 0.35); await v.click(x, y); await wait(520); if (+(await v.js(() => document.getElementById("arcS1").textContent)) > 60) break; }
  const pts = await v.js(() => +document.getElementById("arcS1").textContent);
  b = await best(v, "bubbles");
  check(g, "Bubble Shooter scores and saves live", pts > 0 && b[0] === pts, [pts, b]);

  /* Bug Sweeper: work out the bugs from the random rolls, then win */
  await open(v, "sweeper"); await v.js(() => { document.getElementById("arcOvBtn").click(); __rolls.length = 0; });
  r = await v.box("#arcCanvas"); const sq = (n) => center(r, (n % 10 + 0.5) / 10, (Math.floor(n / 10) + 0.5) / 10);
  await v.click(...sq(44)); await wait(150);
  const bugs = await v.js(() => { const m = new Set(); for (const x of __rolls) { const i = Math.floor(x * 100), R = Math.floor(i / 10), C = i % 10; if (m.has(i) || (Math.abs(R - 4) <= 1 && Math.abs(C - 4) <= 1)) continue; m.add(i); if (m.size === 14) break; } return [...m]; });
  await v.click(...sq(bugs[0]), "right"); await wait(120);
  const flagged = await v.js(pixel, 10, [380, 380]);
  check(g, "right-click flags a bug", Math.abs(flagged[bugs[0]][0] - flagged[bugs[1]][0]) > 40, [flagged[bugs[0]], flagged[bugs[1]]]);
  await v.js(() => document.getElementById("arcAlt").click());
  await v.click(...sq(bugs[1])); await wait(120);
  check(g, "Flag mode flags with a normal click", await v.js(() => document.getElementById("arcOverlay").hidden) && /on/.test(await v.js(() => document.getElementById("arcAlt").textContent)));
  await v.js(() => document.getElementById("arcAlt").click());
  const playing = () => v.js(() => document.getElementById("arcOverlay").hidden);
  for (let pass = 0; pass < 4 && await playing(); pass++) {
    const px = await v.js(pixel, 10, [380, 380]);
    for (let n = 0; n < 100 && await playing(); n++) {
      if (bugs.includes(n)) continue;
      const flag = Math.abs(px[n][0] - 148) + Math.abs(px[n][1] - 163) + Math.abs(px[n][2] - 184) < 30;
      if (flag) await v.click(...sq(n), "right"); // on a slow machine a click can last long enough to count as a long press
      await v.click(...sq(n));
    }
  }
  await wait(200);
  check(g, "Bug Sweeper can be won", await v.js(() => document.getElementById("arcOvTitle").textContent) === "Field cleared!", await v.js(() => document.getElementById("arcOvTitle").textContent));
  b = await best(v, "sweeper");
  check(g, "Bug Sweeper saves the winning time", b[0] >= 1 && b[1] === b[0] + "s", b);
  check(g, "a win is announced to A Y U", await v.js(() => __ev.some((e) => e[0] === "arcade:win") && __ev.some((e) => e[0] === "arcade:best")));
  await v.js(() => { document.getElementById("arcOvBtn").click(); document.getElementById("arcAlt").click(); document.getElementById("arcRestart").click(); });
  check(g, "Restart also resets Flag mode", await v.js(() => !document.getElementById("arcAlt").classList.contains("on")));

  check(g, "nothing in the console", !v.problems.length, v.problems);
  await v.close();
}

async function blocks(browser) {
  const g = "Arcade";
  /* 2048: play until it ends */
  let v = await visitor(browser, { width: 1366, height: 900 });
  await open(v, "blocks"); await v.js(() => document.getElementById("arcOvBtn").click());
  for (let i = 0; i < 700; i++) { const k = ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"][i % 4]; await v.key(k, k, 37 + (i % 4)); await wait(60); if (i % 10 === 0 && !(await v.js(() => document.getElementById("arcOverlay").hidden))) break; }
  const b = await best(v, "blocks");
  check(g, "Block 2048 plays through to the end", await v.js(() => document.getElementById("arcOvTitle").textContent) === "No moves left");
  check(g, "Block 2048 shows a new best", b[0] > 0 && await v.js(() => /New best!/.test(document.getElementById("arcOvText").textContent)), b);
  await v.shot("arcade-end");

  /* leaving the arcade gives the keys back to the page */
  await v.scrollTo("#about", "start"); await wait(300);
  const y0 = await v.js(() => scrollY); await v.key("ArrowDown", "ArrowDown", 40);
  check(g, "arrow keys scroll the page again after leaving", await v.until((y) => scrollY > y, 5000, y0));
  await v.js(() => location.reload()); await v.ready();
  check(g, "scores are still there after a reload", (await best(v, "blocks"))[1] !== "–");
  check(g, "nothing in the console", !v.problems.length, v.problems);
  await v.close();

  /* 2048 victory, with the target lowered to 32 in this test only */
  v = await visitor(browser, { width: 1366, height: 900, rewrite: { file: "/games.js", edit: (t) => t.replace("target.v === 2048", "target.v === 32") } });
  await open(v, "blocks"); await v.js(() => document.getElementById("arcOvBtn").click());
  for (let i = 0; i < 200; i++) { const k = ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"][i % 4]; await v.key(k, k, 37 + (i % 4)); await wait(130); if (!(await v.js(() => document.getElementById("arcOverlay").hidden))) break; }
  check(g, "Block 2048 victory screen appears and play continues", await v.js(async () => { const t = document.getElementById("arcOvTitle").textContent; document.getElementById("arcOvBtn").click(); return t === "Unicorn unlocked!" && document.getElementById("arcOverlay").hidden; }));
  await v.close();

}

async function phone(browser) {
  const g = "Arcade";
  /* phone: swipes, taps, long press */
  const v = await visitor(browser, { width: 390, height: 844, touch: true, before: logRandom });
  const swipe = async (d) => { const q = await v.box("#arcCanvas"); await v.finger("touchStart", [[q.cx, q.cy]]); await v.finger("touchMove", [[q.cx + d[0] * 70, q.cy + d[1] * 70]]); await v.finger("touchEnd", []); };
  let turned = false;
  await open(v, "snake"); await swipe([0, -1]);
  for (let tries = 0; tries < 4 && !turned; tries++) { // starts on row 10 heading right; a swipe up must change the row
    await v.js(() => { document.getElementById("arcRestart").click(); }); await swipe([0, -1]);
    for (let i = 0; i < 8 && !turned; i++) { const n = (await v.js(pixel, 20, [440, 440])).findIndex((p) => Math.abs(p[0] - 125) + Math.abs(p[1] - 211) + Math.abs(p[2] - 252) < 30); turned = n >= 0 && Math.floor(n / 20) < 10; await wait(60); }
  }
  check(g, "Snake turns with a swipe on a phone", turned);
  await open(v, "blocks"); await v.js(() => document.getElementById("arcOvBtn").click());
  for (let i = 0; i < 24; i++) { await swipe([[-1, 0], [0, 1], [1, 0], [0, 1]][i % 4]); await wait(150); }
  check(g, "Block 2048 works with swipes", await v.js(() => +document.getElementById("arcS1").textContent) > 0);
  await open(v, "bubbles"); await v.js(() => document.getElementById("arcOvBtn").click()); let r = await v.box("#arcCanvas");
  for (let i = 0; i < 20; i++) { await v.tap(...center(r, 0.06 + (i * 0.37) % 0.88, 0.35)); await wait(520); if (+(await v.js(() => document.getElementById("arcS1").textContent)) > 0) break; }
  check(g, "Bubble Shooter works with taps", await v.js(() => +document.getElementById("arcS1").textContent) > 0);
  await open(v, "sweeper"); await v.js(() => document.getElementById("arcOvBtn").click()); r = await v.box("#arcCanvas");
  const before = (await v.js(pixel, 10, [380, 380]))[0];
  await v.finger("touchStart", [center(r, 0.05, 0.05)]); await wait(520); await v.finger("touchEnd", []); await wait(150);
  const after = (await v.js(pixel, 10, [380, 380]))[0];
  check(g, "long press flags on a phone", Math.abs(before[0] - after[0]) > 40, [before, after]);
  await v.shot("phone-arcade");
  check(g, "nothing in the phone console", !v.problems.length, v.problems);
  await v.close();
}

async function rest(browser) {
  let v = await visitor(browser, { width: 1366, height: 800, before: "window.__notes = 0; document.addEventListener('guitar:note', () => window.__notes++);" });
  const notes = () => v.js(() => __notes);
  await v.scrollTo("#fretboard"); await wait(300);
  check("Guitar", "has 16 frets on 6 strings", await v.js(() => document.querySelectorAll(".fret-cell").length) === 96);
  for (const [name, id, ms] of [["strum button", "strumBtn", 300], ["Perfect", "songBtn", 3000]]) { const n = await notes(); await v.js((q) => document.getElementById(q).click(), id); await wait(ms); check("Guitar", name + " plays", await notes() > n); }
  await v.js(() => Guitar.stop());
  let n = await notes(); await v.js(() => document.querySelector("#chords button").click()); await wait(300);
  check("Guitar", "chord buttons play", await notes() > n);
  n = await notes(); const z = await v.box("#strumZone"); await v.mouse("mouseMoved", z.cx, z.y + 4); await v.press(z.cx, z.y + 4);
  for (let i = 1; i <= 8; i++) await v.mouse("mouseMoved", z.cx, z.y + 4 + (z.h - 8) * i / 8, { button: "left", buttons: 1 });
  await v.release(z.cx, z.y + z.h - 4);
  check("Guitar", "dragging across the strings strums", await notes() - n >= 4, await notes() - n);
  const level = await v.js(async () => {
    const a = Guitar.audio, c = a.ctx || a.ac || a.context; if (!c) return "no context exposed";
    return c.state;
  });
  console.log("INFO  Guitar: audio context is", level);
  await v.js(() => document.getElementById("jamBtn").click()); n = await notes(); await v.js(() => document.getElementById("jamPlay").click()); await wait(2000);
  check("Guitar", "Jam Mode plays", await notes() > n); await v.js(() => document.getElementById("jamExit").click());

  await v.js(() => { document.querySelector("#msgForm button").click(); });
  check("Form", "asks for a name first", /name/i.test(await v.js(() => document.getElementById("msgError").textContent)));
  await v.js(() => { const f = document.getElementById("msgForm").elements; f.name.value = "Test"; f.email.value = "bad"; f.message.value = "Hello there"; document.querySelector("#msgForm button").click(); });
  check("Form", "rejects a bad email address", /email/i.test(await v.js(() => document.getElementById("msgError").textContent)));
  const links = await v.js(() => ({
    anchors: [...document.querySelectorAll('a[href^="#"]')].filter((a) => !document.querySelector(a.getAttribute("href"))).map((a) => a.href),
    unsafe: [...document.querySelectorAll('a[target="_blank"]')].filter((a) => !/noopener/.test(a.rel) || !/noreferrer/.test(a.rel)).map((a) => a.href),
    images: [...document.images].map((i) => { i.loading = "eager"; return i; }).length,
    unnamed: [...document.querySelectorAll("button, a")].filter((e) => !e.hidden && !(e.textContent.trim() || e.getAttribute("aria-label") || e.querySelector("img[alt]:not([alt=''])"))).map((e) => e.outerHTML.slice(0, 120)),
  }));
  await wait(800);
  check("Links", "every in-page link has a target", !links.anchors.length, links.anchors);
  check("Links", "every new-tab link is protected", !links.unsafe.length, links.unsafe);
  check("Links", "every button and link has a name", !links.unnamed.length, links.unnamed);
  check("Images", "all images load", await v.until(() => [...document.images].every((i) => i.complete && i.naturalWidth), 15000));
  check("Fonts", "all four typefaces load", await v.js(async () => { await document.fonts.ready; return ['800 40px "Bricolage Grotesque"', '16px "Geist"', '16px "Geist Mono"', 'italic 20px "Instrument Serif"'].every((f) => document.fonts.check(f)) && document.fonts.size > 3; }));
  check("Page", "nothing in the console", !v.problems.length, v.problems);
  await v.close();

  v = await visitor(browser, { width: 1366, height: 700, reduced: true });
  await v.scrollTo("#skills", "start"); await wait(600);
  const calm = await v.js(() => ({ net: getComputedStyle(document.querySelector(".net-canvas")).display, unseen: [...document.querySelectorAll(".reveal")].filter((e) => getComputedStyle(e).opacity !== "1").length, moving: document.getAnimations().filter((a) => a.playState === "running" && a.effect.getComputedTiming().duration > 20).length }));
  check("Reduced motion", "background off, content visible, nothing animating", calm.net === "none" && !calm.unseen && !calm.moving, calm);
  await v.js(() => AYU.say("Hello")); await wait(100);
  check("Reduced motion", "speech appears at once", await v.js(() => document.getElementById("ayuSay").textContent) === "Hello");
  const p = await v.js(companion); await v.js(() => document.getElementById("contact").scrollIntoView({ behavior: "instant" })); await wait(700);
  check("Reduced motion", "A Y U is still there", (await v.js(companion)).w > 0, p);
  await v.close();

  for (const width of [390, 1366]) {
    v = await visitor(browser, { width, height: 844, path: "cv/" });
    check("CV page", `fits a ${width}px screen, no console errors`, await v.js(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth) && !v.problems.length, v.problems);
    await v.shot("cv-" + width); await v.close();
  }
  v = await visitor(browser, { width: 390, height: 844, path: "missing-page/" });
  check("404 page", "shows the custom page", /Lost/.test(await v.js(() => document.querySelector("h1").textContent)));
  await v.shot("404"); await v.close();
}

if (require.main !== module) module.exports = { launch, visitor };
else (async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await launch();
  const part = async (name, run) => { try { await run(); } catch (e) { check(name, "ran to the end", false, e.message); } };
  const parts = {
    ...Object.fromEntries([{ width: 375, height: 812, touch: true }, { width: 768, height: 1024, touch: true }, { width: 1100, height: 760 }, { width: 1280, height: 680 }, { width: 1536, height: 760 }].map((z) => ["layout-" + z.width, [() => layout(browser, z)]])),
    tour: [() => tour(browser)], ayu: [() => companionTests(browser)], arcade: [() => arcade(browser)],
    blocks: [() => blocks(browser)], phone: [() => phone(browser)], page: [() => rest(browser)],
  };
  /* a few pages at a time, so the timing stays true on a small machine */
  const jobs = Object.keys(parts).filter((k) => !ONLY.length || ONLY.some((p) => k === p || k.startsWith(p + "-"))).flatMap((k) => parts[k].map((run) => () => part(k, run)));
  const worker = async () => { while (jobs.length) await jobs.shift()(); };
  await Promise.all(Array.from({ length: Math.max(2, Math.min(5, os.cpus().length)) }, worker));
  await browser.close();
  console.log(`\n${passed} passed, ${failed} failed  (${BASE})`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
