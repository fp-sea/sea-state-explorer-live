// The Steady page: choose a length, wind and voice, make the audio file, play or keep it. Nothing leaves this device.
import { plan, windAt, SEAS, SHORT, LONG, BREATHS, TONES, cycle, legAt, breathAt, LEGS } from "./steady.js?v=20261231155655";
import { make, opens } from "./steadytrack.js?v=20261231155655";
const ABOUT = {
  slow: "5½ seconds in, 5½ out. The best tested: 400 people, four weeks. It did no better than a normal pace. Keep each breath easy, not big.",
  long: "4 seconds in, 6 out. In a small trial, people taught six breaths a minute felt less sick on a virtual boat. Keep each breath easy, not big.",
  sigh: "In, a little more on top, then a long breath out. In through the nose and out through the mouth if you can. It did best for mood in one small trial.",
  box: "In, hold, out, hold, 4 seconds each. The tone rises, pulses four times, falls, then pulses four times low. It lifted mood in one small trial, but not clearly more than mindfulness did. Skip it if holding is a strain, if you are pregnant, or if you have heart, lung or blood pressure trouble.",
  normal: "2½ seconds in, 2½ out. The other half of the 400-person trial: it did as well as slow. Good if slow feels like hard work.",
};
const $ = (id) => document.getElementById(id), load = () => { try { return JSON.parse(localStorage.getItem("prefs") || "{}") || {}; } catch { return {}; } }, store = (p) => { try { localStorage.setItem("prefs", JSON.stringify(p)); } catch { /* private window */ } };
const pick = { mins: 10, sea: "easy", voice: "heart", phones: false, breath: "slow", tone: "soft", guide: "circle", ...load().steady }, LINES = await fetch(new URL("../voice/lines.json", import.meta.url)).then((r) => r.json()), mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const LEN = (id) => Math.max(...Object.values(LINES).map((v) => v[id].secs));           // the longer voice, so either fits the same plan
let P = null, run = 0, url = null, made = null;
const show = () => { if (!BREATHS[pick.breath]) pick.breath = "slow"; if (!TONES[pick.tone]) pick.tone = "soft"; P = plan(pick.mins, LEN, pick.breath, pick.tone === "off"); $("mins").value = pick.mins; $("mins-out").textContent = `${pick.mins} minutes`; const part = (k) => P.parts.find((p) => p.key === k), m = (p) => { const s = Math.round((p.t1 - p.t0) / 30) / 2; return s < 1 ? "under a minute" : `${s} min`; };
  $("shape").textContent = [part("breathe") && `${{ 5: "Five or six", 6: "Six", 4: "Nearly four", 12: "Twelve" }[Math.round(60 / cycle(P.beat))]} breaths a minute. ${pick.voice ? "Spoken" : "Written"} for the first ${Math.ceil(P.hush / 5) * 5} seconds, then no words until the end. Light wind ${m(part("breathe"))}`, `${P.gusts.length} gusts`, part("quiet") && "a quiet stretch"].filter(Boolean).join(", ").replace(/^\w/, (c) => c.toUpperCase()) + "."; $("holds").textContent = ABOUT[pick.breath]; if ($("guide").firstChild) $("guide").firstChild.textContent = pick.breath === "box" ? "Square" : "Circle"; };
const keepPick = () => { const p = load(); p.steady = pick; store(p); show(); };
function group(box, key, options) { for (const [v, name] of options) { const b = document.createElement("button"); b.type = "button"; b.textContent = name; b.setAttribute("aria-pressed", pick[key] === v); b.onclick = () => { pick[key] = v; for (const x of box.children) x.setAttribute("aria-pressed", x === b); keepPick(); }; box.append(b); } }
group($("rate"), "breath", Object.entries(BREATHS).map(([k, b]) => [k, b.name])); group($("topwind"), "sea", Object.entries(SEAS).map(([k, s]) => [k, `${s.gust} kt`])); group($("tone"), "tone", Object.entries(TONES).map(([k, v]) => [k, v.name])); group($("guide"), "guide", [["circle", "Circle"], ["wave", "Wave"]]); group($("who"), "voice", [["heart", "Woman"], ["michael", "Man"], ["", "None"]]); group($("ears"), "phones", [[false, "Speakers"], [true, "Headphones"]]);
$("mins").min = SHORT; $("mins").max = LONG; $("mins").oninput = () => { pick.mins = +$("mins").value; keepPick(); };
$("make").onclick = async () => {
  if ($("make").dataset.busy) { run++; return; } const mine = ++run, b = $("make"); b.dataset.busy = "1"; b.textContent = "Making it, 0%. Tap to stop"; $("set").classList.add("busy");
  $("oops").textContent = "";
  try { const wanted = { ...pick }, plan0 = P, go = (plain) => make({ P: plan0, sea: wanted.sea, voice: wanted.voice, phones: wanted.phones, tone: wanted.tone, plain, seed: (Date.now() / 1000) | 0, progress: (x) => { if (run === mine) b.textContent = `Making it, ${Math.round(100 * x)}%. Tap to stop`; }, stop: () => run !== mine });
    let r = await go(false).catch((e) => { console.warn(e); return go(true); });              // if packing fails, or the file won't open, make a plain (much bigger) one
    if (r && r.ext !== "wav") { const u = URL.createObjectURL(r.blob), fine = await opens(u); URL.revokeObjectURL(u); if (!fine) r = await go(true); }
    if (r && run === mine) { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(r.blob); made = { P: plan0, ...wanted }; $("player").src = url; $("keep").href = url; $("keep").download = `steady-${wanted.mins}-min-${wanted.breath}-${wanted.sea}.${r.ext}`; $("keep").textContent = `Save the audio (${Math.max(1, Math.round(r.blob.size / 1e6))} MB)`; $("set").hidden = true; $("play").hidden = false; words(); follow(); $("play").scrollIntoView({ block: "center" });
      if (navigator.mediaSession && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: `Steady, ${wanted.mins} minutes`, artist: "Sea State Explorer" }); $("player").play().catch(() => {}); } }
  catch (e) { console.error(e); if (run === mine) $("oops").textContent = `It couldn't make the audio (${e.name}: ${e.message}). Try a shorter length.`; }
  finally { delete b.dataset.busy; b.textContent = "Make the session"; $("set").classList.remove("busy"); }
};
function words() { if (!made) return; const t = $("player").currentTime, c = made.P.cues.filter((x) => x.t <= t).at(-1), part = made.P.parts.filter((x) => x.t0 <= t).at(-1); $("line").textContent = $("player").ended ? "Done." : c && !["in", "sip", "hold", "out"].includes(c.id) && t < c.t + LEN(c.id) + 2 ? c.text : ""; $("now").textContent = `${part.name}. Wind ${Math.round(windAt(made.P, made.sea, t))} kt.`; }
// Follow the breath by eye: a circle that grows as you breathe in, or a wave to ride that shows the next breath coming; for the box, a dot going round its four sides. The same breath as the tone, worked out from the same numbers.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
function follow() { const p = $("player"), P = made?.P, t = p.currentTime, g = P && !p.ended && legAt(P, t), box = P?.beat[1] > 0, wave = made?.guide === "wave", up = P ? breathAt(P, t).up : 0; $("leg").textContent = g ? `${LEGS[g.side]}${box ? ` ${Math.min(g.of, Math.floor(g.x) + 1)}` : ""}` : "";
  $("box").style.display = box && !wave ? "" : "none"; $("ring").style.display = !box && !wave ? "" : "none"; $("ride").style.display = wave ? "" : "none"; for (const id of ["box", "ring", "ride"]) $(id).classList.toggle("off", !g);
  if (wave && P) { const y = (u) => 82 - 64 * u, pts = []; for (let x = 0; x <= 300; x += 3) pts.push(`${x},${y(breathAt(P, t + (x - 90) / 22).up).toFixed(1)}`); $("line-ahead").setAttribute("points", pts.join(" ")); $("float").setAttribute("cy", y(up)); }
  else if (!box) { $("disc").setAttribute("r", calm.matches ? 38 + 10 * up : 22 + 38 * up); $("disc").style.opacity = .35 + .55 * up; }
  else if (g) { const f = g.x / g.of * 100, [x, y] = [[0, 100 - f], [f, 0], [100, f], [100 - f, 100]][g.side]; $("dot").setAttribute("cx", x); $("dot").setAttribute("cy", y); [...$("box").querySelectorAll("line")].forEach((l, i) => l.classList.toggle("on", i === g.side)); }
  cancelAnimationFrame(frame); if (!p.paused && !p.ended) frame = requestAnimationFrame(follow); }
// Keep the screen on while it plays and is being looked at. Turning it off by hand still works, and the sound goes on.
let frame = 0, lock = null; const awake = async (on) => { try { if (on && !lock) { lock = await navigator.wakeLock.request("screen"); lock.onrelease = () => { lock = null; }; if ($("player").paused) awake(false); } else if (!on) { await lock?.release(); lock = null; } } catch { /* not allowed here */ } };
$("player").addEventListener("play", () => awake(true)); for (const e of ["pause", "ended"]) $("player").addEventListener(e, () => awake(false)); document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("player").paused) awake(true); });
$("player").onplay = follow; $("player").onseeked = follow; $("player").onpause = follow;
$("player").ontimeupdate = words; $("player").onended = words; $("back").onclick = () => { $("player").pause(); $("play").hidden = true; $("set").hidden = false; };
const root = document.documentElement, lab = () => { $("theme").textContent = root.dataset.theme === "dark" ? "Light theme" : "Dark theme"; }; $("theme").onclick = () => { root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark"; lab(); const p = load(); p.theme = root.dataset.theme; store(p); };
lab(); show(); $("make").disabled = false; $("make").textContent = "Make the session";
