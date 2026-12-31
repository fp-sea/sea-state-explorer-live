// The Moving lights page: draws the lights full screen, runs one session, and keeps the log on this device.
import { STEPS, turning, lights, spin, fills, next, doneToday, day, headCue } from "./lights.js?v=20261231155655";
const $ = (id) => document.getElementById(id), read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const phone = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600, PPCM = (phone ? 153 : 109) / 2.54;      // page dots per cm: the same guess as Life size in the 3D views
let log = read("lights", []), away = read("lights-away", phone ? 25 : 40), run = null, lock = null; if (!Array.isArray(log)) log = [];
const box = $("stage"), cv = $("lights"), g = cv.getContext("2d"), FELT = ["Fine", "A little off", "Queasy"], mins = (s) => s < 60 ? `${s} s` : `${+(s / 60).toFixed(1)} min`;
// One soft light, drawn once and stamped.
const dot = document.createElement("canvas"); dot.width = dot.height = 64; { const d = dot.getContext("2d"), r = d.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgb(214 228 231 / .8)"); r.addColorStop(.35, "rgb(214 228 231 / .55)"); r.addColorStop(1, "rgb(214 228 231 / 0)"); d.fillStyle = r; d.fillRect(0, 0, 64, 64); }

function show() {
  const done = doneToday(log, new Date()), k = next(log), s = STEPS[k], ready = $("well").checked; $("step").textContent = `Session ${k + 1} of ${STEPS.length}: ${s.name}`;
  $("about").textContent = `${mins(s.secs)}, ${s.speed}° a second.${s.head ? " Follow the words on screen and turn your head slowly, only as far as is comfortable." : " Keep your head still."}`;
  $("start").disabled = !ready || done; $("preview").disabled = !ready; $("today").textContent = done ? "Today's session is done. The next one opens tomorrow." : ""; const w = fills(Math.max(innerWidth, screen.width) / PPCM, away);
  $("away").value = away; $("awayo").textContent = `${away} cm`; $("fills").textContent = `Full screen fills about ${Math.round(w)}° of your view at that distance.${w < 45 ? " That is narrow. A bigger screen is closer to what the clinics do." : ""}`;
  $("logbox").hidden = !log.length; $("log").innerHTML = log.slice(-14).reverse().map((l) => `<tr><td>${l.day}</td><td>${l.step + 1}. ${STEPS[l.step]?.name ?? ""}</td><td>${mins(l.secs)}</td><td>${FELT[l.felt]}</td></tr>`).join("");
}
function draw() {
  const r = Math.min(2, devicePixelRatio || 1), W = box.clientWidth, H = box.clientHeight; if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
  g.setTransform(r, 0, 0, r, 0, 0); g.fillStyle = "#04090c"; g.fillRect(0, 0, W, H); const f = away * PPCM, fade = Math.min(1, run.t / 2, (run.s.secs - run.t) / 2 + .001); g.globalAlpha = Math.max(0, fade);
  for (const [x, y, z, size] of run.P) { if (z < .15) continue; const X = W / 2 + f * x / z, Y = H / 2 - f * y / z, R = f * .014 * size / z; if (X > -R && X < W + R && Y > -R && Y < H + R) g.drawImage(dot, X - R, Y - R, 2 * R, 2 * R); } g.globalAlpha = 1;
}
async function begin(preview) {
  const k = next(log), s = preview ? { ...STEPS[k], secs: 15 } : STEPS[k]; run = { s, k, preview, t: 0, P: lights(2600), last: performance.now() }; box.hidden = false; $("asked").hidden = true; $("cue").textContent = "Tap or press any key to stop"; document.body.style.overflow = "hidden"; box.focus();
  try { await box.requestFullscreen?.(); } catch {} try { lock = await navigator.wakeLock?.request("screen"); } catch {} if (run) { run.last = performance.now(); requestAnimationFrame(frame); }
}
function frame(now) {
  if (!run || run.over) return; const dt = Math.min(.05, Math.max(0, (now - run.last) / 1000)); run.last = now; run.t += dt; spin(run.P, turning(run.s, run.t), dt); draw();
  const h = headCue(run.s, run.t); $("cue").textContent = run.t < 5 ? "Tap or press any key to stop" : h; if (run.t >= run.s.secs) end(); else requestAnimationFrame(frame);
}
function end() {
  if (!run || run.over) return; run.over = true; const r = run; lock?.release?.().catch(() => {}); lock = null; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); box.hidden = true; document.body.style.overflow = "";
  if (r.preview || r.t < 10) { run = null; $("told").textContent = r.preview ? "" : "Stopped straight away, so it isn't counted."; return; }                    // under 10 s doesn't count as the day's session
  $("asked").hidden = false; $("told").textContent = ""; $("setup").hidden = true; $("secs").textContent = r.t >= r.s.secs ? "Done." : `Stopped after ${Math.round(r.t)} s.`; $("felt").focus();
}
$("feel").onclick = (e) => { const b = e.target.closest("button"); if (!b || !run?.over) return; const felt = +b.dataset.v; log = [...log, { day: day(new Date()), step: run.k, secs: Math.min(run.s.secs, Math.round(run.t)), felt }]; keep("lights", log); run = null; $("asked").hidden = true; $("setup").hidden = false; $("well").checked = false; show();
  $("told").textContent = ["Tomorrow moves on if you finished this one.", "Tomorrow repeats this session. Rest your eyes on something far away and still.", "Tomorrow goes back a step. Skip it if you still feel off. Don't drive or go out on the water until you feel normal."][felt]; };
$("start").onclick = () => begin(false); $("preview").onclick = () => begin(true); $("well").onchange = show; $("away").oninput = () => { away = +$("away").value; keep("lights-away", away); show(); }; addEventListener("resize", show);
box.addEventListener("click", end); addEventListener("keydown", (e) => { if (run && !run.over && run.t > .3) { e.preventDefault(); end(); } }); document.addEventListener("visibilitychange", () => { if (document.hidden) end(); }); document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && run && run.t > .3) end(); });
$("copy").onclick = async () => { const t = log.map((l) => `${l.day}  session ${l.step + 1} (${STEPS[l.step]?.name})  ${l.secs} s  ${FELT[l.felt]}`).join("\n"); try { await navigator.clipboard.writeText(t); $("copied").textContent = "Copied."; } catch { $("copied").textContent = "Copying was blocked."; } };
$("clear").onclick = () => { if (confirm("Delete every session kept on this device?")) { log = []; keep("lights", log); $("told").textContent = ""; show(); } };
$("theme").onclick = () => { const v = document.documentElement.dataset.theme === "light" ? "dark" : "light", p = read("prefs", {}) || {}; document.documentElement.dataset.theme = v; keep("prefs", { ...p, theme: v }); label(); }; const label = () => { $("theme").textContent = document.documentElement.dataset.theme === "light" ? "Dark theme" : "Light theme"; }; label();
$("less").hidden = !matchMedia("(prefers-reduced-motion: reduce)").matches; show(); if (location.search.includes("debug")) window.lightsRun = (t) => { if (run && t) run.t = t; return run; };
