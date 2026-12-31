// The rehearsal page: one clock (the audio clock) runs the sea, the sound, the wave line and the prompts, so what you see
// and what you hear are the same sea. With the 3D view, the sea is seaway.js instead of the single point, and the sound comes from its waves at the boat. Pausing stops that clock. ?speed=20 runs a session faster, for testing only.
import { PointSea, seaFor, crestLimit, rng } from "../js/sea.js?v=20261231155655";
import { seaSound, breakShare } from "../js/sea_sound.js?v=20261231155655";
import { boatSound } from "../js/boat_sound.js?v=20261231155655";
import { switches, phonesButton, SeaVoice } from "../js/listen.js?v=20261231155655";
import { Ocean, LIGHT } from "../js/ocean.js?v=20261231155655";
import { light } from "../js/skyclock.js?v=20261231155655";
import { pace } from "../js/boat.js?v=20261231155655";
import { seaway, courseAt, placeAt, skySpan, skyAt, KT } from "./seaway.js?v=20261231155655";
import { space } from "../js/space.js?v=20261231155655";
import { SESSIONS, PLAN, SETTLE, END, ANSWER_AFTER, cuesFor, windAt, gustSent, breathAt } from "./sessions.js?v=20261231155655";

const $ = (id) => document.getElementById(id), SPEED = Math.min(60, Math.max(1, +new URLSearchParams(location.search).get("speed") || 1));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const show = (id) => { for (const s of document.querySelectorAll("main > section")) s.hidden = s.id !== id; scrollTo(0, 0); };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// ---------- home ----------
let plan = load("sse-trainer-plan", {}), log = load("sse-trainer-log", []), S = null;
function home() {
  $("ladder").replaceChildren(...SESSIONS.map((s) => {
    const li = el("li"), d = el("div"), n = log.filter((x) => x.session === s.id && !x.early).length;
    d.append(el("b", `${s.id}. ${s.name}`), el("small", `${s.sub}. Up to ${s.top} kt.${n ? " Done." : ""}`));
    const b = el("button", "Start", "quiet"); b.type = "button"; b.setAttribute("aria-label", `Start session ${s.id}, ${s.name}`); b.onclick = () => start(s);
    li.append(d, b); return li; }));
  $("logbox").hidden = !log.length;
  $("log").replaceChildren(...log.slice().reverse().map((x) => el("p", `${new Date(x.when).toLocaleDateString(undefined, { month: "short", day: "numeric" })}: ${SESSIONS[x.session - 1].name}${x.early ? `, stopped at ${mmss(x.early)}` : ""}${x.note ? `. ${x.note}` : ""}`)));
  show("home");
}
for (const [k, name] of PLAN) { const l = el("label", name, "tx"), a = el("textarea"); a.rows = 2; a.value = plan[k] || "";
  a.oninput = () => { plan[k] = a.value; store("sse-trainer-plan", plan); }; l.append(a); $("plan").append(l); }

// ---------- the 3D view: optional, chosen before a session ----------
let how = load("sse-trainer-view", "line"), ocean = null, V = null, parts = null, tuned = 0, drawn = 0, late = 0, frames = 0, turning = false;
const narrow = matchMedia("(max-width: 900px), (pointer: coarse)").matches;
function pickView(v) { how = v; store("sse-trainer-view", v); for (const b of $("how").children) b.setAttribute("aria-pressed", b.dataset.v === v); $("hownote").hidden = $("when").hidden = v !== "helm"; pickLight(dark); }
$("how").onclick = (e) => { if (e.target.dataset.v) pickView(e.target.dataset.v); };
let dark = load("sse-trainer-dark", false), span = null, lit = 0;           // in the dark: the sun and moon as they stand today, run through the session (seaway.js)
function pickLight(v) { dark = v; store("sse-trainer-dark", v); for (const b of $("when").children) b.setAttribute("aria-pressed", (b.dataset.v === "dark") === v); $("whennote").hidden = !v || how !== "helm"; }
$("when").onclick = (e) => { if (e.target.dataset.v) pickLight(e.target.dataset.v === "dark"); };
function sky(t, now) { if (!span || now - lit < 250) return; lit = now; const p = placeAt(S.id, t); ocean.sky = light(skyAt(span, t), p.lat, p.lon, LIGHT); ocean.envDirty = true; }
// Foam is measured once at four winds as the sea is made; in between, the share is read off a line.
function launch(seed) {
  ocean ??= new Ocean($("sea"), { low: narrow, boat: "cutter" }); ocean.t = 0; ocean.setBoat({ on: true, deg: courseAt(S.id, 0), speed: 3 }); ocean.setView("helm"); ocean.setPlace(placeAt(S.id, 0)); span = dark ? skySpan(S.id, Date.now()) : null; lit = -1e9; sky(0, performance.now()); ocean.setLight(span ? "clock" : "day");      // the islands load while you settle
  const F = seaway(seed); parts = [12, 17, 22, 27].map((kt, i) => { F.set({ kt, gust: kt * 1.25, shelter: 1 }); ocean.setField(F, i > 0); return [kt, ocean.part]; });
  F.set(windAt(S, 0)); helm(windAt(S, 0)); ocean.settle(); tuned = 0; drawn = 0; turning = false; $("sea").classList.remove("dip");
}
function helm(w) {                                     // foam, streaks and her speed for this wind
  const F = ocean.field, i = Math.min(2, Math.max(0, Math.floor((w.kt - 12) / 5))), u = Math.min(1, Math.max(0, (w.kt - parts[i][0]) / 5)); ocean.tune(Math.exp(Math.log(parts[i][1]) * (1 - u) + Math.log(parts[i + 1][1]) * u));
  ocean.boat.speed = pace(F, ocean.B, ocean.boat.deg) / KT;
}
function sail(dt, w) {                                 // moves the 3D sea's numbers on; the picture itself moves in draw()
  const s = ocean.field.set(w); ocean.field.sent = R.gust; if ((tuned -= dt) <= 0) { tuned = .5; helm(w); } V.P = ocean.field.heard; V.F = ocean.field;
  if (performance.now() - drawn > 400) ocean.unseen(dt);
  const deg = courseAt(S.id, R.t); if (deg !== ocean.boat.deg && !turning) { turning = true; $("sea").classList.add("dip"); setTimeout(() => { if (R && ocean) { ocean.setBoat({ deg }); tuned = 0; ocean.settle(); } $("sea").classList.remove("dip"); turning = false; }, 1300); }
  V.step(ctx.currentTime, ocean); return s;
}
let grab = null; $("sea").onpointerdown = (e) => { if (grab) return; grab = [e.clientX, e.clientY, e.pointerId]; $("sea").setPointerCapture(e.pointerId); };
$("sea").onpointermove = (e) => { if (!ocean || e.pointerId !== grab?.[2]) return; const k = 1.1 / $("sea").clientHeight; ocean.drag((e.clientX - grab[0]) * k, (e.clientY - grab[1]) * k); grab = [e.clientX, e.clientY, e.pointerId]; };
$("sea").onpointerup = $("sea").onpointercancel = (e) => { if (e.pointerId === grab?.[2]) grab = null; };

// ---------- sound ----------
const mix = { waves: true, wind: true, boat: true, sails: true, ...load("prefs", {}).mix }, HULL = 6 * .514444;       // the rehearsal boat makes a steady 6 kt
const ears = { phones: !!load("prefs", {}).phones, async setPhones(v) { this.phones = v; if (ctx) { const on = out.gain.value, old = ctx, going = old.state === "running"; ctx = null; audio(); await (going ? ctx.resume() : ctx.suspend()); last = ctx.currentTime; out.gain.value = on; old.close(); } } };      // the sea here is one point, so its waves come from all round at once; the boat faces ahead
let breath = load("sse-trainer-breath", true), tone = null, ctx = null, snd, rig, hull, before = null, slapped = 0, out, meter, buf, sea, clock = 0, last = 0, level = 1, slow = 0, slowT = 0, hist = [], speaking = false;
function audio() {
  if (ctx) return; tone = null;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  out = ctx.createGain(); out.gain.value = 0;
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = 0.003; lim.release.value = 0.2;
  const pre = ctx.createGain(); meter = ctx.createAnalyser(); meter.fftSize = 2048; buf = new Float32Array(2048);
  pre.connect(meter); pre.connect(out); out.connect(lim); lim.connect(ctx.destination);
  // The breath tone skips the loudness meter, so it doesn't push the sea down.
  tone = [1, 2].map((n) => { const o = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = 0; o.connect(g); g.connect(out); o.start(); return { o, g, n }; });
  if (R?.view ?? how === "helm") { V = new SeaVoice(mix, ears.phones); V.mix = mix; V.wire(ctx, pre); snd = V.snd; return; }
  V = null; const all = ears.phones ? space(ctx) : null; snd = seaSound(ctx, pre, Math.random, all); snd.fade(1, ctx.currentTime, 0.05); hull = ctx.createGain(); hull.connect(snd.bus); rig = boatSound(ctx, hull, snd.noise, all);
}
const TONE = .05;                                       // the tone's height at the top of a breath; the sea is held near .09 on average (trim). Set by measurement, not by ear
function breathe(t) { const b = breathAt(t), v = breath ? TONE * b.loud / level : 0; for (const { o, g, n } of tone) { o.frequency.setTargetAtTime(b.hz * n, ctx.currentTime, .06); g.gain.setTargetAtTime(n === 1 ? v : v * .2, ctx.currentTime, .08); } }
// Loudness is evened out over about 20 s, so rougher seas differ in character, not in average level (sound only).
function trim(dt) {
  meter.getFloatTimeDomainData(buf); let q = 0; for (const v of buf) q += v * v; q /= buf.length;
  slowT += dt; slow += (q - slow) * Math.min(1, dt / Math.min(20, Math.max(0.5, slowT)));   // a plain average at first, then 20 s
  level = Math.min(4, Math.max(0.3, 0.09 / Math.sqrt(slow + 1e-7)));
}
const setOut = (on, tau) => out.gain.setTargetAtTime(on ? Number($("vol").value) ** 1.5 * 1.6 * level * (speaking ? 0.55 : 1) : 0, ctx.currentTime, tau);
function seaStep(dt, w) {                              // moves the one sea on and hands it to the sound
  const s = seaFor(w.kt, w.gust, w.shelter); let z; const n = Math.max(1, Math.ceil(dt / 0.05));
  for (let i = 0; i < n; i++) { z = sea.advance(dt / n, s.wper, s.sper); clock += dt / n; hist.push([clock, (z.zw * s.whs + z.zs * s.shs) / 4]); }
  while (hist.length && hist[0][0] < clock - 41) hist.shift();
  snd.tick(ctx.currentTime, { ...z, whs: s.whs, wper: s.wper, shs: s.shs, sper: s.sper, kt: s.kt, gust: s.gust, sent: R.gust, crest: crestLimit(breakShare(s.kt)) });
  // The boat: this sea is a single point, so a slap is simply a wind wave rising fast past the bow, at most one every 2 s.
  const v = before ? (z.zw - before.zw) * s.whs / 4 / dt : 0, hit = before && before.v < 1.1 && v >= 1.1 && clock - slapped > 2 ? Math.min(.6, v / 3) : 0; if (hit) slapped = clock; before = { zw: z.zw, v };
  rig.tick(ctx.currentTime, { speed: HULL, surge: v, air: snd.gusty, hit }); for (const [g, on] of [[snd.waves, mix.waves], [snd.air, mix.wind], [hull, mix.boat]]) g.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .12);
  return s;
}

// ---------- a session ----------
let R = null, resting = 0, timer = 0, voice = true, raf = 0, lock = null, hush = 0;
const say = (text) => { if (!voice || !window.speechSynthesis) return;
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/ʻ/g, "")); u.lang = "en-US"; u.rate = 0.92;
  u.onstart = () => { speaking = true; clearTimeout(hush); hush = setTimeout(() => { speaking = false; }, 25000); }; u.onend = u.onerror = () => { speaking = false; }; speechSynthesis.speak(u); };
const wake = async (on) => { try { if (on) lock = await navigator.wakeLock?.request("screen"); else { await lock?.release(); lock = null; } } catch { /* not offered here */ } };
async function start(s) {
  clearTimeout(resting); S = s; say("Two minutes to settle.");                        // spoken from the tap itself, which iPhones require
  let view = how === "helm"; if (ctx && !!V !== view) { ctx.close(); ctx = null; } R = null; audio(); await ctx.resume();
  const seed = (Date.now() / 1000) | 0; sea = new PointSea(seed); hist = []; slow = slowT = 0; clock = 0; slapped = 0; before = null; last = ctx.currentTime;
  $("scene").hidden = !view; $("wave").hidden = view; document.querySelector("main").classList.toggle("seen", view); for (const b of $("mix").querySelectorAll("[data-k=sails]")) b.hidden = !view;
  if (view) { $("cue").textContent = $("breath").textContent = $("answer").textContent = $("phase").textContent = $("clock").textContent = $("seanow").textContent = ""; $("ring").hidden = true; $("words").hidden = false; $("cue").textContent = "Making the sea…"; show("run"); await new Promise((r) => setTimeout(r, 60));
    try { launch(seed); } catch (e) { view = false; ocean = null; ctx.close(); ctx = null; const was = how; how = "line"; audio(); how = was; await ctx.resume(); $("scene").hidden = true; $("wave").hidden = false; document.querySelector("main").classList.remove("seen"); alert(`The 3D sea can't be shown here (${e.message}). Using the wave line.`); } last = ctx.currentTime; }
  R = { view, t: 0, cues: cuesFor(S, rng(seed)), next: 0, plan: null, eased: 0, easeNow: 0, when: new Date().toISOString() };
  $("cue").textContent = ""; $("answer").textContent = ""; $("pause").textContent = "Pause"; $("ease").disabled = false; show("run"); wake(true); clearInterval(timer);
  timer = setInterval(step, 50); cancelAnimationFrame(raf); draw();
}
function step() {
  if (!R || ctx.state !== "running") { if (R) $("pause").textContent = "Resume"; return; }
  const dt = Math.min(5, ctx.currentTime - last); last = ctx.currentTime; if (!(dt > 0)) return;
  R.t += dt * SPEED; R.easeNow += (R.eased * 4 - R.easeNow) * Math.min(1, dt * SPEED / 12);
  R.w = windAt(S, R.t, R.easeNow); const q = gustSent(R.cues, R.t); R.gust = q && { on: q.on, to: 1 + q.up * q.size * (R.w.gust / R.w.kt - 1) }; R.s = R.view ? sail(dt, R.w) : seaStep(dt, R.w); trim(dt); breathe(R.t);
  setOut(true, R.t < 6 ? 2.5 : 0.8);
  while (R.next < R.cues.length && R.t >= R.cues[R.next][0]) { const [t, k, text] = R.cues[R.next++]; $("cue").textContent = text; $("answer").textContent = ""; R.plan = [t + ANSWER_AFTER, k]; say(text); }
  if (R.plan && R.t >= R.plan[0]) { $("answer").textContent = plan[R.plan[1]]?.trim() || ""; R.plan = null; }
  if (R.t >= END) finish(false);
}
function draw() {
  if (!R) return; raf = requestAnimationFrame(draw);
  if (R.view && $("black").hidden) { const now = performance.now(), gap = (now - drawn) / 1000, back = gap > .4; drawn = now; if (back && R.s) ocean.settle(); ocean.setPlace(placeAt(S.id, R.t)); sky(R.t, now); ocean.frame(ctx.state === "running" && !back ? Math.min(.1, gap) : 0);
    if (gap < .25) { late += gap; if (++frames === 45) { if (late / 45 > .026 && ocean.scale > .8) ocean.scale *= .82; late = frames = 0; } } }      // keep it smooth: fewer pixels, same waves
  const settling = R.t < SETTLE; $("ring").hidden = $("breath").hidden = !settling; $("words").hidden = settling; $("tone").hidden = !settling;
  $("phase").textContent = settling ? "Settle" : S.name; $("clock").textContent = `${mmss(Math.max(0, END - R.t))} left`;
  if (settling) { const { up, inn } = breathAt(R.t);
    $("ring").style.transform = `scale(${(0.55 + 0.45 * up).toFixed(3)})`; const b = inn ? "In" : "Out"; if ($("breath").textContent !== b) $("breath").textContent = b; }
  if (R.s) $("seanow").textContent = `${Math.round(R.s.kt)} kt, gusts ${Math.round(R.s.gust)}. Seas ${Math.round(R.s.hs / 0.3048)} ft.`;
  if (R.view) return; const c = $("wave"), r = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(W * r)) { c.width = Math.round(W * r); c.height = Math.round(H * r); }
  const g = c.getContext("2d"), css = getComputedStyle(document.documentElement); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H);
  g.strokeStyle = css.getPropertyValue("--grid"); g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
  g.strokeStyle = css.getPropertyValue("--sea"); g.lineWidth = 2; g.beginPath();                         // full height = 3.5 m either side of level
  hist.forEach(([t, z], i) => { const x = W - (clock - t) / 40 * W, y = H / 2 - Math.max(-1, Math.min(1, z / 3.5)) * (H / 2 - 3); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
}
$("pause").onclick = async () => { if (!R) return;
  if (ctx.state === "running") { $("pause").textContent = "Resume"; window.speechSynthesis?.cancel(); speaking = false; await ctx.suspend(); }
  else { await ctx.resume(); last = ctx.currentTime; $("pause").textContent = "Pause"; } };
$("ease").onclick = () => { if (!R) return; R.eased++; if (R.eased >= 3) $("ease").disabled = true; };
$("dim").onclick = () => { $("black").hidden = false; }; $("black").onclick = () => { $("black").hidden = true; };
$("voice").onclick = () => { voice = !voice; $("voice").textContent = voice ? "Voice on" : "Voice off"; $("voice").setAttribute("aria-pressed", voice); if (!voice) { window.speechSynthesis?.cancel(); speaking = false; } };
switches($("mix"), mix, () => { const p = load("prefs", {}); p.mix = mix; store("prefs", p); });
phonesButton($("mix"), ears, (v) => { const p = load("prefs", {}); p.phones = v; store("prefs", p); });
const toneLabel = () => { $("tone").textContent = breath ? "Breath tone on" : "Breath tone off"; $("tone").setAttribute("aria-pressed", breath); }; $("tone").onclick = () => { breath = !breath; store("sse-trainer-breath", breath); toneLabel(); }; toneLabel();
$("stop").onclick = () => finish(true);
function finish(early) {
  if (!R || R.done) return; R.done = true; R.early = early ? Math.max(1, Math.round(R.t)) : 0; cancelAnimationFrame(raf); clearInterval(timer); timer = 0; wake(false); document.querySelector("main").classList.remove("seen");
  window.speechSynthesis?.cancel(); speaking = false; $("black").hidden = true; ctx.resume().then(() => setOut(false, early ? 0.4 : 1.5));
  $("d-sum").textContent = early ? `Stopped at ${mmss(R.t)}` : "Done"; $("note").value = ""; show("done");
}
const leave = () => { R = null; home(); clearTimeout(resting); resting = setTimeout(() => { if (!R) ctx?.suspend(); }, 4000); };
$("save").onclick = () => { log.push({ when: R.when, session: S.id, eased: R.eased, early: R.early, note: $("note").value.trim() });
  if (!store("sse-trainer-log", log)) alert("This browser would not save the log."); leave(); };
$("discard").onclick = leave;

// ---------- theme ----------
const root = document.documentElement, lab = () => { $("theme").textContent = root.dataset.theme === "dark" ? "Light theme" : "Dark theme"; };
$("theme").onclick = () => { root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark"; lab(); const p = load("prefs", {}); p.theme = root.dataset.theme; store("prefs", p); };
lab(); pickView(how); home();
if (SPEED > 1) window.sse = { get R() { return R; }, get ctx() { return ctx; }, get level() { return level; }, get out() { return out; }, get tone() { return tone; }, get slow() { return slow; }, get snd() { return snd; }, get hist() { return hist; }, get ocean() { return ocean; }, get V() { return V; } };
