// The page: Pacific wave map → nearest model point → its spectrum → the sea. Physics lives in spectrum.js and field.js.
import { link, spotOf } from "./share.js?v=20261231155655";
import { latestRun, hasRun, loadLayer, loadSpectrum, loadParts, partsAt } from "./noaa.js?v=20261231155655";
import { parseAxes, parseHour, rebuild, stats, systems, FROM } from "./spectrum.js?v=20261231155655";
import { BUOY, buoyPeriod } from "./channel.js?v=20261231155655";
import { makeField, floatAt } from "./field.js?v=20261231155655"; import { light } from "./skyclock.js?v=20261231155655"; import { LIGHT } from "./ocean.js?v=20261231155655";
import { groupSpeed, wavePower, waveAge, pathBack } from "./travel.js?v=20261231155655";
import { reporting, stateOf } from "./buoys.js?v=20261231155655";
import { buoyPanel } from "./buoypanel.js?v=20261231155655";
import { analyzer } from "./analysis.js?v=20261231155655";
import { manySeas, rewind, moving } from "./manyseas.js?v=20261231155655"; import { heading } from "./boat.js?v=20261231155655";
import { movingMarks } from "./marks.js?v=20261231155655";
import { explain, slope } from "./explain.js?v=20261231155655";
import { boatMark } from "./instruments.js?v=20261231155655"; import { nearestSea, hereButton, youMark, miles, IN_NORTHWEST, IN_CHANNEL } from "./here.js?v=20261231155655";
import { $, FT, KT, save, css, dark, metric, ht, compass, e360, say, still, small, shade, fitCanvas, seaView, drawTrace, drawRose, roseTip, pageButtons } from "./seaview.js?v=20261231155655"; import { BIG } from "./waves.js?v=20261231155655";
// ---- map: Mercator, 100 E across the date line to 70 W
const L0 = 100, L1 = 290, my = (la) => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) * 180 / Math.PI, inv = (y) => (Math.atan(Math.exp(y * Math.PI / 180)) - Math.PI / 4) * 360 / Math.PI, Y1 = my(65), Y0 = my(-60);
const map = $("map"), cam = { x: 195, y: (Y0 + Y1) / 2, z: 1 }; let grid = null, G2 = {}, image = null, land = [], pts = [], sel = null, clicked = null, hover = null;
const scale = () => Math.max(map.clientWidth / (L1 - L0), map.clientHeight / (Y1 - Y0)) * cam.z, sx = (lo) => map.clientWidth / 2 + (lo - cam.x) * scale(), sy = (y) => map.clientHeight / 2 - (y - cam.y) * scale();
const at = (px, py) => [cam.x + (px - map.clientWidth / 2) / scale(), inv(cam.y - (py - map.clientHeight / 2) / scale())];
function clampCam() { cam.z = Math.min(12, Math.max(1, cam.z)); const w = map.clientWidth / 2 / scale(), h = map.clientHeight / 2 / scale(); cam.x = w * 2 >= L1 - L0 ? (L0 + L1) / 2 : Math.min(L1 - w, Math.max(L0 + w, cam.x)); cam.y = h * 2 >= Y1 - Y0 ? (Y0 + Y1) / 2 : Math.min(Y1 - h, Math.max(Y0 + h, cam.y)); }
const sample = (v, lo, la) => { if (!v) return NaN; const x = e360(lo) / .25, y = (90 - la) / .25, i = Math.floor(x), j = Math.floor(y); let s = 0, w = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const q0 = v[(j + b) * 1440 + (i + a) % 1440], q = (a ? x - i : 1 - x + i) * (b ? y - j : 1 - y + j); if (q0 === q0) { s += q0 * q; w += q; } } return w > .2 ? s / w : NaN; };
const cellOf = (lo, la) => Math.round((90 - la) * 4) * 1440 + Math.round(e360(lo) * 4) % 1440, heightAt = (lo, la) => sample(grid?.values, lo, la);
// What the map can show. need: extra NOAA fields. at(cell): the value. to: value to 0..1 for colour.
const V = (k, c) => G2[k]?.values[c], LAYER = {
  height: { name: "Wave height", need: [], at: (c) => grid.values[c], to: (v) => v * FT / 40, ticks: () => metric() ? [0, 3, 6, 9, "12+ m"] : [0, 10, 20, 30, "40+ ft"], text: ht, note: "" },
  period: { name: "Period of the main waves", need: ["period"], at: (c) => V("period", c), to: (v) => (v - 4) / 16, ticks: () => ["4 s", 8, 12, 16, "20+ s"], text: (v) => `${v.toFixed(0)} s`, note: "Long periods are swell from distant storms. Sharp edges are where one group of waves takes over from another as the main one." },
  energy: { name: "Energy arriving", need: ["period"], at: (c) => wavePower(grid.values[c], V("period", c)), to: (v) => Math.sqrt(v / 256), ticks: () => [0, 16, 64, 144, "256+ kW/m"], text: (v) => `${v.toFixed(v < 10 ? 1 : 0)} kW per metre`, note: "How much power crosses each metre of wave crest. It grows with height squared times period, so the scale is stretched at the low end. Approximate." },
  age: { name: "Wave age", kind: "age", need: ["period", "wind"], at: (c) => waveAge(V("period", c), V("wind", c)), to: (v) => .5 + Math.log2(v) / 4, ticks: () => ["¼", "½", "1", "2", "4+"], text: (v) => v < 1 ? `Age ${v.toFixed(1)}: slower than the wind` : `Age ${v.toFixed(1)}: faster than the wind`, note: "Wave speed divided by wind speed. Orange: the main waves are slower than the wind, so it can still push them. Blue: they outrun it, which means old waves or swell. It ignores whether the wind blows the same way." } };
let layer = "height";
function paint() {                                                        // values to colours, once per hour, layer or theme
  const Y = LAYER[layer]; if (!grid || Y.need.some((k) => !G2[k])) return; const D = 4, W = (L1 - L0) * D, H = Math.round((Y1 - Y0) * D), im = new ImageData(W, H);
  for (let j = 0; j < H; j++) { const la = inv(Y1 - (j + .5) / D), r = Math.round((90 - la) * 4); for (let i = 0; i < W; i++) { const c = (Math.round((L0 + (i + .5) / D) * 4)) % 1440; let h = Y.at(r * 1440 + c);
    if (!Number.isFinite(h)) { let s = 0, n = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const q = Y.at((r + b) * 1440 + (c + a + 1440) % 1440); if (Number.isFinite(q)) { s += q; n++; } } if (!n) continue; h = s / n; }
    const k = (j * W + i) * 4, q = shade(Y.to(h), Y.kind); im.data[k] = q[0]; im.data[k + 1] = q[1]; im.data[k + 2] = q[2]; im.data[k + 3] = 255; } }
  image = document.createElement("canvas"); image.width = W; image.height = H; image.getContext("2d").putImageData(im, 0, 0);
}
let her = null, mapAsk = 0; const redraw = () => { mapAsk ||= requestAnimationFrame(() => { mapAsk = 0; drawMap(); M.redraw(); speedText(); }); };
function drawMap() {
  clampCam(); const [g, w, h] = fitCanvas(map), k = scale(); g.fillStyle = css("--panel"); g.fillRect(0, 0, w, h); g.imageSmoothingQuality = "high";
  if (image) g.drawImage(image, sx(L0), sy(Y1), (L1 - L0) * k, (Y1 - Y0) * k);
  g.fillStyle = css("--land"); g.beginPath(); for (const R of land) for (const o of [0, 360]) { if (R.hi + o < L0 || R.lo + o > L1) continue; for (let i = 0; i < R.p.length; i += 2) { const X = sx(R.p[i] + o), Y = sy(R.p[i + 1]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.closePath(); } g.fill();
  const ink = dark() ? "#fff" : "#04232b", back = dark() ? "rgba(4,20,26,.75)" : "rgba(255,255,255,.85)";
  for (const q of ["none", "retired", "silent", "live"]) for (const p of pts) { if (pinOf(p) !== q) continue; const X = sx(p.x), Y = sy(p.y); if (X < -5 || Y < -5 || X > w + 5 || Y > h + 5) continue; pin(g, X, Y, q, (p === hover ? 1.4 : 1) * Math.min(1.25, .8 + cam.z * .07)); }
  if (travel) for (const t of tracks) {
    g.lineJoin = "round"; for (const [st, w0] of [[back, 5], [ink, 2]]) { g.strokeStyle = st; g.lineWidth = w0; g.beginPath(); t.p.forEach(([x, y], i) => i ? g.lineTo(sx(x), sy(y)) : g.moveTo(sx(x), sy(y))); g.stroke(); }
    g.font = "600 13px IBM Plex Sans, sans-serif"; g.textBaseline = "middle"; const tag = (s, X, Y) => { g.lineWidth = 4; g.strokeStyle = back; g.strokeText(s, X, Y); g.fillStyle = ink; g.fillText(s, X, Y); };
    for (const [x, y, hr] of t.p) if (hr && hr % 24 === 0) { const X = sx(x), Y = sy(y); g.beginPath(); g.arc(X, Y, 5, 0, 7); g.fillStyle = ink; g.strokeStyle = back; g.lineWidth = 2; g.fill(); g.stroke(); if (hr === 24 || hr === 72 || hr === 120) tag(`${hr / 24} day${hr > 24 ? "s" : ""}`, X + 9, Y); }
    const [x, y] = t.p.at(-1); tag(`${t.tp.toFixed(0)} s swell`, sx(x) + 9, sy(y) - 15); }
  { const X = sx(CH.x), Y = sy(CH.y); g.beginPath(); g.moveTo(X, Y - 7); g.lineTo(X + 7, Y); g.lineTo(X, Y + 7); g.lineTo(X - 7, Y); g.closePath(); g.fillStyle = "#ffb25e"; g.strokeStyle = "#04232b"; g.lineWidth = 1.5; g.fill(); g.stroke(); if (cam.z >= 5) { g.font = "600 14px IBM Plex Sans, sans-serif"; g.textBaseline = "middle"; g.lineWidth = 4; g.strokeStyle = back; g.strokeText(CH.name, X + 13, Y); g.fillStyle = ink; g.fillText(CH.name, X + 13, Y); } }
  if (sel) { const X = sx(sel.x), Y = sy(sel.y); map.mark = [X, Y]; if (clicked && !sel.any) { g.strokeStyle = back; g.lineWidth = 4; for (const s of [back, "#ffb25e"]) { g.strokeStyle = s; g.beginPath(); g.moveTo(sx(clicked[0]), sy(my(clicked[1]))); g.lineTo(X, Y); g.stroke(); g.lineWidth = 2; } } g.lineWidth = 5; for (const s of [back, "#ffb25e"]) { g.strokeStyle = s; g.beginPath(); g.arc(X, Y, 9, 0, 7); g.stroke(); g.lineWidth = 2.5; } if (her) boatMark(g, X, Y, her, back, ink); }
  if (you) youMark(g, sx(e360(you.lon)), sy(my(you.lat)), back);
}
// "Here" (here.js): you is the device's position; atYou: the sea on show was chosen by that button.
let you = null, sea0 = null; const atYou = () => !!you && !!sel && sel.lat === sea0?.lat && sel.lon === sea0?.lon;
// ---- pins. Shape as well as colour: dot = reporting, ring = in service but nothing recent we can read, cross = retired, speck = model point only
let buoys = {}, live = null; const pinOf = (p) => { const s = stateOf(buoys[p.id], live); return s === "unknown" ? "silent" : s; };
const PIN = { live: ["#52e08c", "#0b8043"], silent: ["#ffd84d", "#8a5a00"], retired: ["#ff8f80", "#b3261e"], none: ["#ffffff", "#04232b"] };
function pin(g, X, Y, s, k = 1) {
  const c = PIN[s][dark() ? 0 : 1], back = dark() ? "rgba(4,20,26,.85)" : "rgba(255,255,255,.95)", r = (s === "none" ? 1.6 : s === "live" ? 4 : 3.4) * k; g.lineCap = "round"; g.beginPath();
  if (s === "retired") { g.moveTo(X - r, Y - r); g.lineTo(X + r, Y + r); g.moveTo(X + r, Y - r); g.lineTo(X - r, Y + r); g.strokeStyle = back; g.lineWidth = 5 * k; g.stroke(); g.strokeStyle = c; g.lineWidth = 2.2 * k; g.stroke(); return; }
  g.arc(X, Y, r, 0, 7); if (s === "silent") { g.strokeStyle = back; g.lineWidth = 5 * k; g.stroke(); g.strokeStyle = c; g.lineWidth = 2.2 * k; g.stroke(); return; } g.strokeStyle = back; g.lineWidth = 2.5 * k; g.stroke(); g.fillStyle = c; g.fill();
}
const PINTEXT = { live: "reporting", silent: "nothing recent", retired: "retired", none: "" };
const nm = (a, b, c, d) => { const r = Math.PI / 180, q = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * 3440.065 * Math.asin(Math.sqrt(q)); };
const CH = { id: "channel", name: "ʻAlenuihāhā Channel", ...BUOY, x: e360(BUOY.lon), y: my(BUOY.lat) };
const nearest = (lo, la) => pts.reduce((m, p) => { const d = nm(la, lo, p.lat, p.lon); return d < m[1] ? [p, d] : m; }, [null, 1e9]);
const ll = (p) => `${Math.abs(p.lat).toFixed(1)}° ${p.lat < 0 ? "S" : "N"}, ${Math.abs(p.lon).toFixed(1)}° ${p.lon < 0 ? "W" : "E"}`;

const down = new Map(); let moved = 0, pinch = 0;
map.addEventListener("pointerdown", (e) => { map.setPointerCapture(e.pointerId); down.set(e.pointerId, [e.offsetX, e.offsetY]); if (down.size === 1) moved = 0; else moved = 99; pinch = 0; });
map.addEventListener("pointermove", (e) => {
  const d = down.get(e.pointerId);
  if (d) { if (down.size === 2) { const o = [...down.entries()].find(([k]) => k !== e.pointerId)[1], n = Math.hypot(e.offsetX - o[0], e.offsetY - o[1]); if (pinch) zoomAt((e.offsetX + o[0]) / 2, (e.offsetY + o[1]) / 2, n / pinch); pinch = n; } else { moved += Math.hypot(e.offsetX - d[0], e.offsetY - d[1]); if (moved > 6) { cam.x -= (e.offsetX - d[0]) / scale(); cam.y += (e.offsetY - d[1]) / scale(); } } down.set(e.pointerId, [e.offsetX, e.offsetY]); redraw(); }
  if (e.pointerType === "mouse") { const [lo, la] = at(e.offsetX, e.offsetY), h = heightAt(lo, la), t = $("tip"); hover = pts.length ? nearest(lo, la)[0] : null; const by = hover && pinOf(hover) !== "none" && Math.hypot(sx(hover.x) - e.offsetX, sy(hover.y) - e.offsetY) < 9 ? `Buoy ${hover.id} (${PINTEXT[pinOf(hover)]}). ` : "", v = by + tipText(lo, la, h); t.hidden = !(h === h) || down.size > 0; t.textContent = v; t.style.left = `${Math.min(e.offsetX + 14, Math.max(4, map.clientWidth - t.offsetWidth - 4))}px`; t.style.top = `${Math.max(4, e.offsetY - 34)}px`; redraw(); } });
const up = (e) => { const had = down.delete(e.pointerId); if (e.type === "pointerup" && had && !down.size && moved <= 6) { const [lo, la] = at(e.offsetX, e.offsetY); if (Math.hypot(e.offsetX - sx(CH.x), e.offsetY - sy(CH.y)) < (e.pointerType === "mouse" ? 11 : 20)) return openChannel(); if (!pts.length) return; if (!(heightAt(lo, la) >= 0)) return say("mapmsg", "That's land, ice or sheltered water. Try the open sea."); say("mapmsg", ""); clicked = [lo, la]; const [p, d] = nearest(lo, la); if (d <= SNAP) choose(p); else chooseAny(lo, la); } };
map.addEventListener("pointerup", up); map.addEventListener("pointercancel", up); map.addEventListener("pointerleave", () => { hover = null; $("tip").hidden = true; redraw(); });
function zoomAt(px, py, f) { const [lo, la] = at(px, py); cam.z = Math.min(12, Math.max(1, cam.z * f)); cam.x = lo - (px - map.clientWidth / 2) / scale(); cam.y = my(la) + (py - map.clientHeight / 2) / scale(); redraw(); }
map.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * .0022)); }, { passive: false });
$("zin").onclick = () => zoomAt(map.clientWidth / 2, map.clientHeight / 2, 1.6); $("zout").onclick = () => zoomAt(map.clientWidth / 2, map.clientHeight / 2, 1 / 1.6);
map.addEventListener("keydown", (e) => { const s = 40 / scale(), m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key]; if (m) { e.preventDefault(); cam.x += m[0]; cam.y += m[1]; redraw(); } });
function legend() { const Y = LAYER[layer], c = $("ramp"), [g, w, h] = fitCanvas(c); for (let i = 0; i < w; i++) { g.fillStyle = `rgb(${shade(i / w, Y.kind)})`; g.fillRect(i, 0, 1.5, h); } for (const q of document.querySelectorAll("#pins canvas")) { const [a, x, y] = fitCanvas(q); a.clearRect(0, 0, x, y); pin(a, x / 2, y / 2, q.dataset.s, 1.2); } $("lname").textContent = Y.name; $("lnote").textContent = Y.note; $("ticks").innerHTML = Y.ticks().map((x) => `<span>${x}</span>`).join(""); }
function tipText(lo, la, h) { const c = cellOf(lo, la), Y = LAYER[layer], v = layer === "height" ? h : Y.need.every((k) => G2[k]) ? Y.at(c) : NaN, T = V("period", c), D = V("from", c), at = Number.isFinite(v) ? Y.text(v) : ht(h); return T > 0 && D === D ? `${at}. Main waves ${layer === "period" ? "" : `${T.toFixed(0)} s, `}from ${compass(D)}` : at; }

// ---- moving marks: each rides the main waves at that spot, at the speed their energy travels. Speeded up; the caption says how much.
let travel = true, tracks = []; const hoursPerSec = () => Math.max(1, Math.round(10 / cam.z)), M = movingMarks($("flow"), fitCanvas, { still, dark, max: small ? 200 : 420, on: () => travel && !!G2.period && !!G2.from, toXY: (x, y) => [sx(x), sy(y)], fromXY: (X, Y) => [at(X, Y)[0], cam.y - (Y - map.clientHeight / 2) / scale()],
  motion(x, y) { const la = inv(y), c = cellOf(x, la), T = V("period", c), D = V("from", c); if (!(T > 0) || D !== D) return null; const b = (D + 180) * Math.PI / 180, ux = Math.sin(b), uy = -Math.cos(b), m = groupSpeed(T) / (111195 * Math.cos(la * Math.PI / 180)) * hoursPerSec() * 3600; return { dx: ux * m, dy: -uy * m, ux, uy, len: 6 + T * 1.3 }; } });
const speedText = () => { $("speed").textContent = still || !travel ? "" : `1 second here is ${hoursPerSec()} hour${hoursPerSec() > 1 ? "s" : ""} at sea.`; };
// Swells of 10 s and longer, followed back along the great circle for up to 6 days, or until land.
function trackBack(list) {
  tracks = []; if (!sel || !Number.isFinite(sel.lat)) return;
  for (const s of list) { if (s.tp < 10 || tracks.length === 3) continue; const p = []; let px = null; for (const [la, lo, hr] of pathBack(sel.lat, sel.lon, s.from, s.tp, 144)) { let x = e360(lo); if (px !== null && Math.abs(x - px) > 180) x += x < px ? 360 : -360; if (Math.abs(la) > 72 || (hr > 3 && grid && !(heightAt(lo, la) >= 0))) break; px = x; p.push([x, my(la), hr]); } if (p.length > 3) tracks.push({ p, tp: s.tp }); }
}

// ---- the sea
let spec = null, trace = [], label = {}; const { ocean, kick, place, tell } = seaView(() => { trace.push([ocean.t, floatAt(ocean.field, ...ocean.spot(), ocean.t).y]); while (trace[0][0] < ocean.t - 60) trace.shift(); plot(); }, "deck", { moved: (b) => { her = b; redraw(); }, turned: () => { past(); plot(); many.clear(); }, leapt: () => { past(); plot(); }, share: () => run && sel && spec && +spec.time === +run + hour * 36e5 ? { yours: atYou(), sea: sel.any ? (atYou() ? `${sel.lat.toFixed(2)},${sel.lon.toFixed(2)}` : `${sel.lat.toFixed(4)},${sel.lon.toFixed(4)}`) : sel.id, r: run, h: hour, s: seeded } : null });
function past() { trace = []; if (ocean?.field) for (let t = ocean.t - 60; t < ocean.t; t += .25) trace.push([t, floatAt(ocean.field, ...ocean.spot(t), t).y]); }
const A = analyzer({ near: () => sel ? { lat: sel.lat, lon: sel.lon, id: sel.id } : null, time: () => spec?.time && { t: +spec.time, back: !!run && hour >= 3, on: !!run && hour <= 117, go: (d) => { $("hour").value = hour + 3 * d; setHour(hour + 3 * d); } } }), panel = buoyPanel({ hourOf: () => hour, setHour: (h) => { $("hour").value = h; setHour(h); } });
const plot = () => drawTrace($("trace"), trace, Math.max(spec ? stats(spec).hs : 1, .5) * 1.05, 60, undefined, spec ? stats(spec).hs : 0); roseTip(() => spec);
const many = manySeas({ going: () => moving(ocean, heading), spot: () => ocean?.floatPos ?? [0, 0], play(seed, t) { if (!ocean) return; rewind(ocean, t, many.at(), heading); show(spec, true, seed); } });
const skyFor = (s) => { const at = atYou() ? you : sel ?? s; return light(atYou() && hour === nowHour() ? Date.now() : +s.time, at.lat, at.lon, LIGHT); };      // where you are, now: the sky of this minute, not of the forecast hour
setInterval(() => { if (ocean && spec && atYou() && hour === nowHour() && !document.hidden) { ocean.sky = skyFor(spec); ocean.onLight?.(ocean.light); kick(); } }, 60000);
let seeded = 7; function show(s, keep, seed = link?.s ?? 7) { seeded = seed; many.set(s);
  spec = s; if (sel?.any) panel.open(null); if (ocean) setTimeout(() => A.set(ocean.field, s, { spot: ocean.floatPos })); else A.set(makeField(s, { seed }), s); const a = stats(s); trace = []; if (ocean) { ocean.sky = skyFor(s); ocean.envDirty = true; ocean.onLight?.(ocean.light); ocean.setField(makeField(s, { seed }), keep); place(systems(s).list, s.windFrom); past(); } kick(); facts(a);
}
function facts(a = spec && stats(spec)) {
  if (!a) return; const s = spec, tz = buoyPeriod(s); $("title").textContent = label.title; $("sub").textContent = label.sub; tell(label.kind ?? (s.time < Date.now() - 6 * 36e5 ? "Past sea" : "Forecast"), `${label.title}, ${fmt(s.time)}. ${ht(a.hs)} at ${a.tp.toFixed(0)} s.`);
  $("facts").innerHTML = [["Significant height", ht(a.hs)], ["Peak period", `${a.tp.toFixed(0)} s`], ["Average period", `${tz.toFixed(1)} s`], ["Average steepness", `1 in ${Math.round(1.56 * tz * tz / a.hs)}`], ["Big waves (1 in 100)", ht(a.hs * BIG)], ["Wind", `${Math.round((s.row?.ms ?? s.wind) * KT)} kt from ${compass(s.windFrom)}`]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  explain({ hs: a.hs, tz, how: "NOAA's wave model works out how much wave energy arrives here at each period and direction, and we add it all up." });
  const list = systems(s).list; trackBack(list); redraw(); $("apart").href = `build.html#${[[s.wind, s.windFrom], ...list.map((x) => [x.hs, x.tp, x.from, Math.max(10, Math.min(45, x.spread)), 0])].map((q) => q.map((v) => +v.toFixed(2)).join(",")).join(";")}`;
  $("sys").innerHTML = list.map((x) => `<tr><td>${ht(x.hs)}</td><td>${x.tp.toFixed(0)} s</td><td>${compass(x.from)} (${Math.round(x.from)}°)</td></tr>`).join(""); drawRose(s); plot(); A.draw(); panel.draw();
}

// ---- time and place
const SNAP = 40; let axes = null, parts = null, run = null, hour = 0, mapJob = null, seaJob = null; const nowHour = () => Math.max(0, Math.min(120, Math.round((Date.now() - run) / 108e5) * 3));
const fmt = (t) => new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", timeZoneName: "short", ...(Date.now() - t > 200 * 864e5 ? { year: "numeric" } : {}) }).format(t);      // a link can open an old forecast
const cache = new Map(), load = async (h, key, signal) => { const k = `${h}:${key}`; if (cache.has(k)) return cache.get(k); const g = await loadLayer(run, h, key, signal); cache.set(k, g); if (cache.size > 16) cache.delete(cache.keys().next().value); return g; };
async function mapHour() {                                                // heights first, then whatever the layer and the moving marks need
  mapJob?.abort(); const J = mapJob = new AbortController(), h = hour, need = [...new Set([...LAYER[layer].need, ...(travel ? ["period", "from"] : [])])]; $("when").textContent = fmt(new Date(+run + h * 36e5)); $("hour").value = h;
  try { say("mapmsg", "Loading waves…"); const g = await load(h, "height", J.signal); if (J.signal.aborted) return; grid = g; G2 = {}; if (layer === "height") { paint(); say("mapmsg", ""); } redraw();
    const got = await Promise.all(need.map((k) => load(h, k, J.signal))); if (J.signal.aborted) return; G2 = Object.fromEntries(need.map((k, i) => [k, got[i]])); if (layer !== "height") paint(); if (spec) trackBack(systems(spec).list); say("mapmsg", ""); redraw(); }
  catch (e) { if (!J.signal.aborted) say("mapmsg", "Couldn't load the waves from NOAA. Try another time, or reload."); }
}
$("layer").onchange = (e) => { layer = e.target.value; legend(); if (run) mapHour(); }; $("travel").onchange = (e) => { travel = e.target.checked; speedText(); if (run) mapHour(); redraw(); };
const openPanel = (p) => { const [q, d] = pts.reduce((m, o) => { const k = o !== p && pinOf(o) === "live" ? nm(p.lat, p.lon, o.lat, o.lon) : 1e9; return k < m[1] ? [o, k] : m; }, [null, 100]); panel.open(p, buoys[p.id], live, run, q && { id: q.id, nm: Math.round(d) }); };
async function choose(p, keep = false) {
  sel = p; if (!atYou()) $("herenote").hidden = true; $("place").value = p.id; redraw(); if (keep) panel.draw(); else openPanel(p); if (!run) return; seaJob?.abort(); const J = seaJob = new AbortController(), h = hour; say("seamsg", "Loading this sea…");
  try { const s = await loadSpectrum(run, p.id, h, J.signal); const d = clicked ? nm(clicked[1], clicked[0], p.lat, p.lon) : 0; label = { title: `Model point ${p.id}${p.id === "51000" ? ": open-ocean reference" : ""}`, sub: `${ll(p)}. ${fmt(s.time)}.${d > 20 ? ` This is ${Math.round(d)} nautical miles from where you clicked.` : ""}` }; say("seamsg", ""); show(s, keep); }
  catch (e) { if (!J.signal.aborted) { say("seamsg", "Couldn't load this place from NOAA. Showing the previous sea."); } }
}
// Away from the dots: the model's wind waves and swells there, rebuilt into a sea. About 9 MB, kept for the hour shown.
async function chooseAny(lo, la, keep = false) {
  const x = e360(lo); sel = { x, y: my(la), lat: la, lon: x > 180 ? x - 360 : x, any: true }; if (!atYou()) $("herenote").hidden = true; $("place").value = ""; redraw(); if (!run || !axes) return;
  seaJob?.abort(); const J = seaJob = new AbortController(), h = hour; say("seamsg", parts?.h === h ? "Loading this sea…" : "Loading waves for the whole ocean (9 MB)…");
  try { if (parts?.h !== h) { const F = await loadParts(run, h, J.signal); parts = { h, F }; } if (J.signal.aborted) return; const p = partsAt(parts.F, la, lo); if (!p) return say("seamsg", "No wave data there. Showing the previous sea.");
    const s = rebuild(axes, p, new Date(+run + h * 36e5)); label = { title: `Open ocean, ${ll(sel)}`, sub: `${fmt(s.time)}. Approximate: rebuilt from the model's wind waves and swells, because NOAA publishes the full mix only at the dots.` }; say("seamsg", ""); show(s, keep); }
  catch (e) { if (!J.signal.aborted) { say("seamsg", "Couldn't load this place from NOAA. Showing the previous sea."); } }
}
// The channel has its own page.
const openChannel = () => { location.href = "channel.html"; };
let wait = 0; const setHour = (h) => { hour = h; $("when").textContent = run ? fmt(new Date(+run + h * 36e5)) : ""; clearTimeout(wait); wait = setTimeout(() => { mapHour(); if (sel) sel.any ? chooseAny(sel.lon, sel.lat, true) : choose(sel, true); }, 180); };
// The sea where you are. A buoy's or model point's full mix if one is within 10 miles, otherwise the model's summary at that spot.
async function goHere(p) {
  const N = $("herenote"); N.hidden = true; if (!grid) return say("mapmsg", "The waves haven't loaded yet. Try again in a moment."); const x = e360(p.lon); if (x < L0 || x > L1 || p.lat < -60 || p.lat > 65) return say("mapmsg", "You are outside this map, which covers the Pacific and its shores.");
  const q = nearestSea(p.lat, p.lon, (la, lo) => Number.isFinite(grid.values[cellOf(lo, la)])); if (!q) return say("mapmsg", "No sea within 300 nautical miles of you.");
  you = p; clicked = null; if (hour !== nowHour()) { hour = nowHour(); mapHour(); } cam.z = Math.max(cam.z, 6); cam.x = x; cam.y = my(p.lat); const [near, d] = nearest(q.lon, q.lat), pin = d <= 10 ? near : null, far = Math.round(pin ? miles(p.lat, p.lon, pin.lat, pin.lon) : q.nm);
  const at = pin ?? { lat: q.lat, lon: (l => l > 180 ? l - 360 : l)(e360(q.lon)) }; sea0 = { lat: at.lat, lon: at.lon };
  N.innerHTML = `${far > 1 ? `This is the nearest sea in NOAA's model, about ${far} nautical mile${far > 1 ? "s" : ""} from you.` : "This is the forecast for where you are, not a measurement."} The model's points are about 15 nautical miles apart, so close to shore the forecast is only approximate.${IN_NORTHWEST(p.lat, p.lon) ? ' <a class="inline" href="northwest.html?here">Use the PNW page here</a>: it has a finer model inside the Strait of Juan de Fuca.' : IN_CHANNEL(p.lat, p.lon) ? ' <a class="inline" href="channel.html">Open the ʻAlenuihāhā page</a>: it has more for this channel.' : ""}`; N.hidden = false;
  document.querySelector('#lights [data-v="clock"]')?.click(); if (pin) await choose(pin); else await chooseAny(at.lon, at.lat);
}
hereButton(document.querySelector(".zoom"), goHere, (t) => say("mapmsg", t));
$("hour").oninput = (e) => run && setHour(+e.target.value); $("now").onclick = () => { if (run) { $("hour").value = nowHour(); setHour(nowHour()); } };
$("place").onchange = (e) => { if (e.target.value === CH.id) return openChannel(); const p = pts.find((q) => q.id === e.target.value); if (p) { clicked = null; cam.x = p.x; cam.y = p.y; choose(p); } };

const repaint = () => { paint(); legend(); redraw(); facts(); }; pageButtons(repaint); $("layer").value = layer; $("travel").checked = travel;
new ResizeObserver(() => { redraw(); legend(); drawRose(spec); plot(); slope(); A.draw(); many.draw(); panel.draw(); M.redraw(); kick(); }).observe(document.querySelector("main"));

const json = (f) => fetch(new URL(f, import.meta.url)).then((r) => r.json()), text = (f) => fetch(new URL(f, import.meta.url)).then((r) => r.text());
repaint();
const shore = Promise.all([json("land.json"), json("points.json"), json("buoys.json")]).then(([l, p, b]) => { buoys = b.buoys; $("checked").textContent = b.checked;
  land = l.rings.map((r) => { const q = r.map((v, i) => i % 2 ? my(Math.max(-80, Math.min(80, v / 20))) : v / 20); let lo = 999, hi = -999; for (let i = 0; i < q.length; i += 2) { lo = Math.min(lo, q[i]); hi = Math.max(hi, q[i]); } return { p: q, lo, hi }; });
  pts = p.points.map(([id, lat, lon, depth]) => ({ id, lat, lon, depth, x: e360(lon), y: my(lat) })).filter((q) => q.depth >= 50 && q.lat > -59 && q.lat < 64 && q.x > L0 + 1 && q.x < L1 - 1 && !(q.x > 262 && q.lat > 17.5) && !(q.x > 277 && q.lat > 8));
  $("place").innerHTML = `<option value="" hidden>The spot you clicked</option><option value="channel">${CH.name} (its own page)</option>` + [...pts].sort((a, b) => a.id < b.id ? -1 : 1).map((q) => { const y = buoys[q.id]; return `<option value="${q.id}">${q.id}: ${y?.n || ll(q)}${q.id === "51000" ? " (open-ocean reference)" : y && !y.on ? " (retired buoy)" : ""}</option>`; }).join(""); redraw();
  reporting().then((x) => { live = x; legend(); redraw(); if (sel && !sel.any) openPanel(sel); }); });
const example = text("example.spec").then((t) => { axes = parseAxes(t.slice(0, 985)); if (spec || link) return; const s = parseHour(t.slice(985), axes); label = { kind: "Saved example", title: "Saved example: point 51000", sub: `${ll(s)}, northeast of Hawaiʻi. ${fmt(s.time)}. Shown until live data arrives.` }; show(s); });
const asked = async () => { const r = link?.r; return r && r <= Date.now() && await hasRun(r) ? r : latestRun(); };
try { [run] = await Promise.all([asked(), shore, example]); const pinned = link?.r && +run === +link.r; hour = pinned ? Math.round((link.h ?? 0) / 3) * 3 : nowHour(); if (pinned && Date.now() - run > 12 * 36e5) $("now").onclick = () => { location.href = location.pathname; }; $("run").textContent = `Model run: ${run.toISOString().slice(0, 13).replace("T", " ")}:00 UTC.`; mapHour(); const there = link && spotOf(link.sea); if (!sel) { if (there) await chooseAny(there.lon, there.lat); else await choose(pts.find((q) => q.id === location.hash.slice(1).split("&")[0]) || pts.find((q) => q.id === "51000") || pts[0]); } if (new URLSearchParams(location.search).has("here")) $("here")?.click(); if (link?.r && !pinned) setTimeout(() => say("seamsg", "The forecast in this link is no longer kept, so this is the newest one."), 1500); }
catch (e) { say("mapmsg", "Can't reach NOAA right now. The sea shown is a saved example."); console.warn(e); }
if (location.search.includes("debug")) window.app = { ocean, buoys, pinOf, panel, A, hour: () => hour, tipText, cam, redraw, pts, goHere, get tracks() { return tracks; }, get spec() { return spec; }, choose, chooseAny, setHour };
