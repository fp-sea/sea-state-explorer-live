// The wave builder page: sliders → parts.js (one sea from its parts) → the 3D sea and the plots. The page's address holds the whole sea.
import { parseAxes } from "./spectrum.js?v=20261231155655";
import { MAX, build, outcome, partsField, heights, length, carryOn } from "./parts.js?v=20261231155655";
import { grow, full } from "./growth.js?v=20261231155655"; import { chart, line, nice } from "./charts.js?v=20261231155655";
import { phaseSpeed } from "./travel.js?v=20261231155655";
import { onCurrent } from "./current.js?v=20261231155655"; import { floatAt } from "./field.js?v=20261231155655";
import { analyzer } from "./analysis.js?v=20261231155655";
import { explain, slope } from "./explain.js?v=20261231155655";
import { BIG, fitter } from "./waves.js?v=20261231155655"; import { $, FT, KT, css, metric, ht, compass, seaView, drawTrace, drawRose, roseTip, pageButtons, say } from "./seaview.js?v=20261231155655";
const SECS = 120, STEP = 0.25, STEEPEST = 1 / 16;                         // steepest hour with waves over 1 m at buoy 51005, 1985-88 (docs/RESEARCH_LOG.md)
const group = (hs, tp, from, spread = 25) => ({ hs, tp, from, spread, steady: 0 }), one = (hs, tp, from) => ({ hs, tp, from, spread: 25, steady: 1 });
const PRESETS = [
  ["Trade sea and northwest swell", 9, 60, [group(1.8, 8, 65, 30), group(1.5, 14, 325, 15)]],
  ["One steady wave", 2, 60, [one(2, 10, 60)]],
  ["Two swells that make sets", 2, 60, [one(1.2, 12, 60), one(1.2, 13, 60)]],
  ["Crossing seas", 7, 60, [group(2, 9, 60, 20), group(2, 9, 330, 20)]],
  ["Same height, long and short", 3, 60, [group(2, 14, 60, 20), group(2, 5, 60, 30)]],
  ["Wind against a 2.5 kt current", 10, 60, [group(1.8, 7, 60, 25)], 2.5 / KT, 60],
  ["A 25 kt wind building a sea", 25 / KT, 60, [group(1, 13, 325, 15)], 0, 60, [12, 500]],
  ["Empty sea", 3, 60, []] ];
const A = analyzer(); let S, next = 0, axes, calm, spec, out, limit = 0, field, trace = [], each = [], wait = 0, asked = 0;
// grown: [hours blowing, nautical miles of open water], or none. The wind's own sea is then one of the parts, marked made.
const set = (wind, windFrom, parts, cur = 0, curTo = 60, grown = null) => { halt(); S = { wind, windFrom, cur, curTo, grown: grown && [...grown], parts: parts.slice(0, grown ? MAX - 1 : MAX).map((p) => ({ ...p, on: true, id: next++ })) }; if (grown) S.parts.unshift({ ...group(0, 3, windFrom, 30), on: true, made: true, id: next++ }); windSea(); };
const NM = 1.852, made = () => S.parts.find((p) => p.made), windSea = () => { const p = made(); if (!p) return null; const q = grow(S.wind, S.grown[0], S.grown[1] * NM); p.hs = q.hs; p.tp = Math.max(1.8, q.tp); p.from = S.windFrom; return q; };
const milesOf = (v) => { const m = 10 ** (v / 20), p = 10 ** Math.floor(Math.log10(m) - (m < 10 ? 0 : 1)); return Math.round(m / p) * p; }; let playing = 0; const halt = () => { if (playing) { cancelAnimationFrame(playing); playing = 0; $("gplay").textContent = "Watch it grow"; } };
const color = (k) => css(`--w${k + 1}`), slot = (p) => p.slot ?? (p.slot = [0, 1, 2, 3, 4].find((n) => !S.parts.some((q) => q !== p && q.slot === n)) ?? 0), name = (p) => `${p.made ? "Wind sea, " : ""}${p.tp.toFixed(p.tp % 1 ? 1 : 0)} s from ${compass(p.from)}`;
const unit = () => metric() ? 1 : FT;

function read() {                                                         // #wind,from[,current,to[,hours blowing,miles of open water]];height,period,from,spread,steady;... in metres, seconds, m/s
  const q = location.hash.slice(1).split("&")[0].split(";").filter(Boolean).map((x) => x.split(",").map(Number)); if (!q.length || q.flat().some((v) => !Number.isFinite(v)) || ![2, 4, 6].includes(q[0].length) || q.slice(1).some((x) => x.length !== 5)) return false;
  const c = (v, a, b) => Math.min(b, Math.max(a, v)), d = (v) => ((v % 360) + 360) % 360; set(c(q[0][0], 0, 40 / KT), d(q[0][1]), q.slice(1).map(([hs, tp, from, spread, st]) => ({ hs: c(hs, 0, 8), tp: c(tp, 3, 22), from: d(from), spread: c(spread, 10, 45), steady: st ? 1 : 0 })), c(q[0][2] || 0, 0, 5 / KT), d(q[0][3] ?? 60), q[0].length === 6 ? [c(q[0][4], 1, 72), c(q[0][5], 1, 1000)] : null); return true;
}
const address = (n = 2) => `#${[[S.wind, S.windFrom, ...(S.cur || S.grown ? [S.cur, S.curTo] : []), ...(S.grown || [])], ...S.parts.filter((p) => p.on && !p.made).map((p) => [p.hs, p.tp, p.from, p.spread, p.steady])].map((q) => q.map((v) => +v.toFixed(n)).join(",")).join(";")}`;

// ---- the cards
const dial = (id, k, label, min, max, step) => `<label class="dial"><span>${label}</span><input data-id="${id}" data-k="${k}" type="range" min="${min}" max="${max}" step="${step}"><output></output></label>`;
function cards() {
  $("parts").innerHTML = S.parts.filter((p) => !p.made).map((p, i) => `<div class="card" data-id="${p.id}" style="--c: var(--w${slot(p) + 1})"><div class="cardtop"><h3><i class="dot"></i><span class="nm"></span></h3><label class="check"><input type="checkbox" data-id="${p.id}" data-k="on" ${p.on ? "checked" : ""}> On</label><button type="button" data-del="${p.id}" aria-label="Remove waves ${i + 1}">Remove</button></div>
    ${dial(p.id, "hs", "Height", 0, metric() ? 8 : 25, metric() ? .1 : .5)}${dial(p.id, "tp", "Period", 3, 22, .5)}${dial(p.id, "from", "From", 0, 355, 5)}<div ${p.steady ? "hidden" : ""} class="sp">${dial(p.id, "spread", "Spread", 10, 45, 1)}</div>
    <label class="dial"><span>Kind</span><select data-id="${p.id}" data-k="steady"><option value="0">Natural group</option><option value="1">One steady wave</option></select></label><p class="note about"></p></div>`).join("");
  $("add").hidden = S.parts.length >= MAX; texts();
  $("each").innerHTML = S.parts.map((p) => `<figure data-id="${p.id}"><figcaption><i class="dot" style="--c: var(--w${slot(p) + 1})"></i> <span></span></figcaption><canvas role="img" aria-label="Height of these waves alone at the buoy"></canvas></figure>`).join("");
}
function texts() {
  for (const p of S.parts) { if (p.made) continue; const c = document.querySelector(`.card[data-id="${p.id}"]`), v = { hs: p.hs * unit(), tp: p.tp, from: p.from, spread: p.spread }, t = { hs: ht(p.hs), tp: `${p.tp.toFixed(1)} s`, from: `${compass(p.from)} ${Math.round(p.from)}°`, spread: `±${Math.round(p.spread)}°` };
    c.querySelector(".nm").textContent = name(p); for (const i of c.querySelectorAll("input[type=range]")) { if (document.activeElement !== i) i.value = v[i.dataset.k]; i.nextElementSibling.textContent = t[i.dataset.k]; } c.querySelector("select").value = p.steady; c.querySelector(".sp").hidden = !!p.steady; c.classList.toggle("off", !p.on);
    const L = length(p.tp), r = L / Math.max(p.hs, .01); c.querySelector(".about").innerHTML = `${metric() ? `${Math.round(L)} m` : `${Math.round(L * FT).toLocaleString("en-US")} ft`} long, moving at ${Math.round(phaseSpeed(p.tp) * KT)} kt.${p.hs && r < 7 ? ` <b>Too steep to exist:</b> a wave breaks before 1 in 7.` : ""}`; }
  if (document.activeElement !== $("cspeed")) $("cspeed").value = S.cur * KT; if (document.activeElement !== $("cto")) $("cto").value = S.curTo; $("cspeedo").textContent = S.cur ? `${+(S.cur * KT).toFixed(2)} kt` : "None"; $("ctoo").textContent = `${compass(S.curTo)} ${Math.round(S.curTo)}°`;
  if (document.activeElement !== $("wspeed")) $("wspeed").value = S.wind * KT; if (document.activeElement !== $("wfrom")) $("wfrom").value = S.windFrom; $("wspeedo").textContent = `${Math.round(S.wind * KT)} kt`; $("wfromo").textContent = `${compass(S.windFrom)} ${Math.round(S.windFrom)}°`; windText();
}

// ---- the wind's own sea: its sliders, what holds it back, and its growth over time
function windText() {
  const on = !!S.grown, q = on && grow(S.wind, S.grown[0], S.grown[1] * NM), room = on || S.parts.length < MAX; $("grow").checked = on; $("grow").disabled = !room; $("growbox").hidden = !on;
  if (!on) { $("windnote").textContent = room ? "Now the wind only roughens the surface and adds foam. The waves are the ones you set." : "Remove one group of waves to make room for the wind's own sea."; return; }
  const [h, m] = S.grown; if (document.activeElement !== $("ghours") || playing) $("ghours").value = h; if (document.activeElement !== $("gmiles")) $("gmiles").value = 20 * Math.log10(m); $("ghourso").textContent = `${Math.round(h)} h`; $("gmileso").textContent = `${Math.round(m)} nm`;
  const twin = S.parts.find((p) => !p.made && p.on && p.hs > .3 && Math.abs(((p.from - S.windFrom + 540) % 360) - 180) <= 45 && p.tp < full(S.wind).tp * 1.3), none = q.hs < .01, end = grow(S.wind, 1e4, m * NM); $("gplay").disabled = none && !playing;
  $("gwhat").innerHTML = none ? "No wind, no waves." : `<span><i class="dot" style="--c: var(--w${slot(made()) + 1})"></i> <b>${ht(q.hs)}, ${q.tp.toFixed(1)} s</b> after ${Math.max(1, Math.round(h))} h of wind over ${Math.round(m)} nm of open water</span>`;
  $("windnote").textContent = none ? "" : (q.limit === "time" ? `Still growing. With more hours it would reach ${ht(end.hs)}.` : q.limit === "distance" ? `Held back by distance: more hours won't help. With endless open water it would reach ${ht(full(S.wind).hs)}.` : "Fully grown: this wind can't build it higher.") + (twin ? ` Your ${twin.tp.toFixed(1)} s waves come from the same way and may be this wind's work too: switch them off to avoid counting it twice.` : "") + " Rules for a steady wind over deep water. A real sea can easily be a quarter higher or lower.";
}
function growth() {
  const p = made(); if (!p || !S.wind) { $("gplot").parentElement.hidden = true; return; } $("gplot").parentElement.hidden = false; const at = (h) => grow(S.wind, h, S.grown[1] * NM), pts = []; for (let h = 0; h <= 72; h += .5) pts.push([h, at(h).hs * unit()]);
  const yt = nice(Math.max(pts.at(-1)[1], .5) * 1.1, 3), col = color(slot(p)), u = metric() ? "m" : "ft", top = Math.max(yt.at(-1), pts.at(-1)[1] * 1.12);
  chart($("gplot"), { x: [0, 72], y: [0, top], yt: yt.map((v) => [v, `${v} ${u}`]), xt: [0, 12, 24, 36, 48, 60].map((v) => [v, v ? `${v} h` : "0"]), label: `Wave height against hours of wind, up to ${ht(at(72).hs)} after 72 hours`, tip: (h) => { const v = Math.min(72, Math.max(0, Math.round(h))), a = at(v); return `${v} h: ${ht(a.hs)}${a.hs ? `, ${a.tp.toFixed(1)} s` : ""}`; },
    draw: (g, X, Y) => { line(g, pts, X, Y, col); g.beginPath(); g.arc(X(S.grown[0]), Y(at(S.grown[0]).hs * unit()), 5, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 2; g.strokeStyle = css("--panel"); g.stroke(); } });
}
function play() {                                                         // run the hours from the start to where the slider stands, in 20 seconds or less
  const end = S.grown[0], secs = Math.min(20, 4 + end * .7), t0 = performance.now(); let last = 0; $("gplay").textContent = "Stop here"; $("preset").value = "";
  const go = (now) => { const k = Math.min(1, (now - t0) / 1000 / secs); if (now - last > 90 || k === 1) { last = now; S.grown[0] = k === 1 ? end : Math.max(.25, end * k); windSea(); limit = 0; texts(); sea(true, true); } if (k < 1) playing = requestAnimationFrame(go); else stopPlay(); }; playing = requestAnimationFrame(go);
}
function stopPlay() { halt(); S.grown[0] = Math.max(1, Math.round(S.grown[0])); windSea(); texts(); sea(false, true); history.replaceState(null, "", address()); }

// ---- the sea and its numbers
let carried = false;                                                      // waves carried on from an earlier sea (Watch it grow) do not come from their seed, so sharing redraws them
const past = () => { const t = ocean?.t ?? 0; trace = []; each = S.parts.filter((p) => p.on).map(() => []); for (let q = t - SECS; q <= t; q += STEP) push(q); }, { ocean, kick, place, tell } = seaView(() => { push(ocean.t); plot(); }, "deck", { turned: () => { past(); plot(); }, share: () => { if (carried) { halt(); sea(false); } return { sea: address(4).slice(1) }; } }), spot = () => ocean?.floatPos || [0, 0], where = (t) => ocean ? ocean.spot(t) : [0, 0]; roseTip(() => spec);
function push(t) { const y = heights(field, spec.parts.length, ...where(t), t); trace.push([t, floatAt(field, ...where(t), t).y]); y.forEach((v, k) => each[k].push([t, v])); while (trace[0][0] < t - SECS) { trace.shift(); each.forEach((e) => e.shift()); } }
const fit = fitter();                                                     // one scale for all the graphs
function plot() {
  const top = fit(Math.max(out.only ? out.most / 2 : out.hs, .5) * 1.05, [trace, ...each]); drawTrace($("trace"), trace, top, SECS, undefined, out.only ? 0 : out.hs); const on = S.parts.filter((p) => p.on);
  for (const f of $("each").children) { const p = S.parts.find((q) => q.id === +f.dataset.id), k = on.indexOf(p); f.hidden = k < 0; if (k >= 0) { f.querySelector("span").textContent = `${name(p)}, alone (same scale)`; drawTrace(f.querySelector("canvas"), each[k] || [], top, SECS, color(slot(p))); } }
}
function sea(quick, smooth) {
  const on = S.parts.filter((p) => p.on), first = !field; calm = build(axes, on, S.wind, S.windFrom); spec = onCurrent(calm, S.cur, S.curTo); out = outcome(spec); const ids = on.map(slot), keep = !first && !asked, was = field; asked = 0; field = partsField(spec, ids); carried = !!(smooth && was && ocean); if (carried) carryOn(was, field, ...where(ocean.t), ocean.t);
  if (S.cur && ocean) { if (!quick || !limit) { ocean.setField(partsField(calm, ids), keep); limit = ocean.limit; } field.limit = limit; ocean.setField(field, true, quick); } else ocean?.setField(field, keep, quick);
  place(spec.parts.filter((p) => p.hs > .01), S.windFrom); stream(); past(); kick(); numbers(on); plot(); growth(); if (!quick) A.set(field, spec, { spot: spot(), only: out.only, hs: out.hs, tp: out.tp, parts: on.map((p) => css(`--w${slot(p) + 1}`)) });
}
// What the current does to these waves, before and after.
function stream() {
  const a = outcome(calm), b = out, any = S.cur > 0 && a.hs > .01, L = (m) => metric() ? `${Math.round(m)} m` : `${Math.round(m * FT)} ft`, n = (o) => `1 in ${Math.round(o.only ? length(o.tz) / o.most : 1 / o.steep)}`, h = (o) => ht(o.only ? o.most : o.hs), gone = b.hs < .01;
  $("ctable").hidden = !any; $("ctable").innerHTML = any ? `<thead><tr><th></th><th>Still water</th><th>On the current</th></tr></thead><tbody>${[["Height", h(a), gone ? "–" : h(b)], ["Average length", L(length(a.tz)), gone ? "–" : L(length(b.tz))], ["Steepness", n(a), gone ? "–" : n(b)]].map((r) => `<tr>${r.map((v) => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody>` : "";
  $("cnote").textContent = !any ? "The heights above are for still water. Add a current and see the same waves run onto it." : `${gone ? "This current stops all of these waves. They break and die out." : spec.held && b.hs < a.hs * .98 ? "These waves were already about as steep as a sea can be. The current shortens them, so they break and lose height." : b.steep > a.steep * 1.03 ? "Against the current the waves bunch up: shorter, higher and steeper." : b.steep < a.steep * .97 ? "Going with the current the waves stretch: longer, lower and flatter." : "Running mostly across them, this current hardly changes the waves."}${!gone && spec.lost > .005 ? ` It stops the shortest waves, ${Math.max(1, Math.round(spec.lost * 100))}% of the energy.` : ""}${spec.held && b.hs >= a.hs * .98 ? " Breaking holds the height at about 1 in 16, the steepest hour on record in the ʻAlenuihāhā." : ""} You are drifting with the water, so nothing on screen shows the current itself.`;
}
function numbers(on) {
  const o = out, none = !(o.hs > .01), f = [[o.only && !none ? "A buoy would report" : "Significant height", ht(o.hs)], ["Peak period", none ? "–" : `${o.tp.toFixed(0)} s`], ["Average period", none ? "–" : `${o.tz.toFixed(1)} s`], [o.only ? "Steepness" : "Average steepness", none ? "–" : `1 in ${Math.round(o.only ? length(o.tz) / o.most : 1 / o.steep)}`], o.only ? ["Highest, if crests line up", ht(o.most)] : ["Big waves (1 in 100)", ht(o.hs * BIG)]];
  explain({ hs: o.hs, tz: o.tz, only: o.only, most: o.most, how: (on.length > 1 ? "Your groups' heights are squared, added, and the square root taken, because energy goes with height squared." : on[0]?.made ? "This is the height the wind rules give." : "This is the height you set.") + (S.cur ? " Then the current changes it." : "") });
  if (o.only && on.length === 2 && Math.abs(on[0].tp - on[1].tp) >= .5) f.push(["A set every", `${Math.round(1 / Math.abs(1 / on[0].tp - 1 / on[1].tp))} s`]); else f.push(["Wind", `${Math.round(S.wind * KT)} kt from ${compass(S.windFrom)}`]);
  tell("Built here", none ? "Flat water. Add some waves." : `${on.length === 1 ? "One group of waves" : `${on.length} groups of waves`}${S.cur ? " on a current" : ""}, wind ${Math.round(S.wind * KT)} kt. ${ht(o.hs)} at ${o.tp.toFixed(0)} s. Not a real place or day.`);
  $("facts").innerHTML = f.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  say("warn", !none && !o.only && o.hs > 1 && o.steep > STEEPEST ? "This is steeper than any hour the ʻAlenuihāhā Channel buoy recorded in 1985–88 (1 in 16). A real sea like this would break and lose height." : "");
  $("share").innerHTML = none ? "" : on.map((p, k) => `<i style="flex: ${Math.max(o.share[k], .004)}; background: var(--w${slot(p) + 1})"></i>`).join(""); $("sharelist").innerHTML = none ? "<li>No waves yet.</li>" : on.map((p, k) => `<li><i class="dot" style="--c: var(--w${slot(p) + 1})"></i> ${name(p)}: ${Math.round(o.share[k] * 100)}%</li>`).join(""); drawRose(spec);
}
let frame = 0; function change() { halt(); windSea();                                        // follow the slider; settle the foam and the address once it rests
  texts(); frame ||= requestAnimationFrame(() => { frame = 0; sea(true); }); clearTimeout(wait); wait = setTimeout(() => { sea(false); history.replaceState(null, "", address()); }, 350); $("preset").value = ""; }
const whole = () => { halt(); cards(); sea(false); history.replaceState(null, "", address()); };

$("parts").addEventListener("input", (e) => { const { id, k } = e.target.dataset, p = S.parts.find((q) => q.id === +id); if (!p) return; p[k] = k === "on" ? e.target.checked : k === "hs" ? +e.target.value / unit() : +e.target.value; change(); });
$("parts").addEventListener("click", (e) => { const d = e.target.dataset.del; if (d === undefined) return; S.parts = S.parts.filter((p) => p.id !== +d); $("preset").value = ""; whole(); });
$("add").onclick = () => { S.parts.push({ ...group(1.5, 10, 0, 25), on: true, id: next++ }); $("preset").value = ""; whole(); };
$("wspeed").oninput = (e) => { S.wind = e.target.value / KT; limit = 0; change(); }; $("cspeed").oninput = (e) => { S.cur = e.target.value / KT; change(); }; $("cto").oninput = (e) => { S.curTo = +e.target.value; change(); }; $("wfrom").oninput = (e) => { S.windFrom = +e.target.value; change(); };
$("grow").onchange = (e) => { if (e.target.checked) { S.grown = [12, 500]; S.parts.unshift({ ...group(0, 3, S.windFrom, 30), on: true, made: true, id: next++ }); if (S.wind < 5) S.wind = 20 / KT; } else { S.grown = null; S.parts = S.parts.filter((p) => !p.made); } windSea(); limit = 0; $("preset").value = ""; whole(); };
$("ghours").oninput = (e) => { S.grown[0] = +e.target.value; limit = 0; change(); }; $("gmiles").oninput = (e) => { S.grown[1] = milesOf(+e.target.value); limit = 0; change(); }; $("gplay").onclick = () => playing ? stopPlay() : play();
$("preset").innerHTML = `<option value="" hidden>Your own sea</option>` + PRESETS.map(([n], i) => `<option value="${i}">${n}</option>`).join("");
$("preset").onchange = (e) => { const [, ...q] = PRESETS[e.target.value]; set(...q); asked = 1; whole(); };
addEventListener("hashchange", () => { if (!location.hash.includes("&") && read()) { asked = 1; $("preset").value = ""; whole(); } });
axes = parseAxes((await (await fetch(new URL("example.spec", import.meta.url))).text()).slice(0, 985));
if (read()) $("preset").value = ""; else { const [, w, d, p] = PRESETS[0]; set(w, d, p); $("preset").value = "0"; }
cards(); sea(false); pageButtons(() => { cards(); sea(false); });
new ResizeObserver(() => { drawRose(spec); plot(); growth(); slope(); A.draw(); kick(); }).observe(document.querySelector("main"));
if (location.search.includes("debug")) window.app = { ocean, get out() { return out; }, get S() { return S; }, sea };
