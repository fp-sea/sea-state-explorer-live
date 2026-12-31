// The "wave by wave" plots, shared by the explorer and the builder: counts of height, period and steepness, and the share of energy at each period.
import { stats, bands } from "./spectrum.js?v=20261231155655";
import { record, waves, summary, quartiles, steepness, over, bins } from "./waves.js?v=20261231155655";
import { chart, bars, line, nice } from "./charts.js?v=20261231155655";
import { $, FT, css, metric, ht } from "./seaview.js?v=20261231155655";
import { realWaves } from "./realwaves.js?v=20261231155655";
import { counted, above } from "./explain.js?v=20261231155655";
const HOURS = 3;
// time() → null for a sea with no date, or { t: ms when these 3 hours start, zone, go(-1 or 1), back, on: whether each step exists }.
// near() → { lat, lon } of the sea shown, or null: which real buoys to offer first.
export function analyzer({ time = () => null, near } = {}) {
  let F = null, s = null, o = {}, W = [], from = 0, wait = 0; const u = () => metric() ? 1 : FT;
  const count = () => { if (!F) return; W = waves(record(F, HOURS, .4, ...(o.spot || [0, 0]), from * 3600)); counted(W); draw(); R.set(); };
  $("sample").innerHTML = `<div class="step"><button type="button" data-d="-1">Previous 3 hours</button><b></b><button type="button" data-d="1">Next 3 hours</button></div><p class="note"></p><button type="button" data-d="0">Same 3 hours, different waves</button>`; const [prev, next, again] = $("sample").querySelectorAll("button");
  const box = document.createElement("div"); box.className = "quart"; $("histnote").before(box);     // quartiles, under the counts
  const R = realWaves({ sea: () => ({ F, spot: o.spot, only: o.only, at: from * 3600 }), near });
  function steps() {                                                       // dated seas step through real time; undated ones step through more of the same sea
    const T = time(), n = from / HOURS + 1; again.hidden = !T; if (T) { const f = new Intl.DateTimeFormat("en-US", { timeZone: T.zone, weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", timeZoneName: "short" }); $("sample").querySelector("b").textContent = f.formatRange(T.t, T.t + HOURS * 36e5); prev.disabled = !T.back; next.disabled = !T.on; $("sample").querySelector("p").textContent = `The buttons move the whole page to the 3 hours before or after. Within each 3 hours the sea is held steady.${n > 1 ? ` This is version ${n} of the same sea: only the luck has changed.` : ""}`; }
    else { $("sample").querySelector("b").textContent = `Hours ${from} to ${from + HOURS}`; prev.disabled = !from; next.disabled = false; $("sample").querySelector("p").textContent = "This sea has no date. It stays the same from hour to hour, and only the luck changes."; }
  }
  $("sample").onclick = (e) => { const d = e.target.dataset.d, T = time(); if (d === undefined) return; if (T && +d) { prev.disabled = next.disabled = true; return T.go(+d); } from = Math.max(0, from + (+d || 1) * HOURS); count(); };
  const mark = (g, X, h, list) => { g.font = "600 13px IBM Plex Sans, sans-serif"; g.textBaseline = "middle"; list.forEach(([x, t], i) => { const y = 14 + i * 18, q = X(x); g.strokeStyle = css("--ink"); g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(q, y + 8); g.lineTo(q, h - 24); g.stroke(); g.setLineDash([]); const w = g.measureText(t).width, left = q + w + 8 > g.canvas.clientWidth - 6; g.textAlign = left ? "right" : "left"; g.lineWidth = 4; g.strokeStyle = css("--paper"); g.strokeText(t, q + (left ? -4 : 4), y); g.fillStyle = css("--ink"); g.fillText(t, q + (left ? -4 : 4), y); }); };
  function draw() {
    const c = $("hist"), k = $("histview").value, H = c.clientHeight; steps(); if (!s) return;
    if (!W.length) { chart(c, { x: [0, 1], y: [0, 1], draw() {}, label: "No waves" }); $("histnote").textContent = "No waves to count."; box.innerHTML = ""; $("raykey").hidden = true; energy(); return; }
    const q = summary(W), hs = o.hs ?? stats(s).hs, unit = metric() ? "m" : "ft", hours = `${HOURS} hours`, higher = W.filter((w) => w.h > hs).length / q.n;
    let v, step, ticks, marks, curve = null, tip, note;
    if (k === "height") {
      v = W.map((w) => w.h * u()); const top = q.max * u(); step = [.1, .2, .25, .5, 1, 2, 5].find((x) => top / x <= 18) || 5; marks = [[q.mean * u(), "Average"], [q.third * u(), "Top third"], [top, `Highest: ${ht(q.max)}`]];
      if (!o.only) curve = (a) => q.n * (over(a / u(), hs) - over((a + step) / u(), hs));
      tip = (a, n) => `${+a.toFixed(2)} to ${+(a + step).toFixed(2)} ${unit}: ${n} waves (${Math.round(100 * n / q.n)}%)`; ticks = (x) => `${x} ${unit}`;
      note = o.only ? `${hours}, ${q.n} waves. Steady waves repeat, so there is no spread of luck here.` : `${hours}, ${q.n} waves. “Top third” is the average of the highest third, close to the significant height (${ht(hs)}); the highest was ${(q.max / hs).toFixed(1)} times it. ${Math.round(100 * higher)}% of waves were higher than the significant height, against 14% in the textbook. The line is that textbook spread (Rayleigh). In this simulation the biggest waves usually come in a little below it.`;
    } else if (k === "period") {
      v = W.map((w) => w.t); step = 1; const mean = v.reduce((a, b) => a + b, 0) / v.length, tp = o.tp ?? stats(s).tp; marks = [[mean, `Average: ${mean.toFixed(1)} s`], [tp, `Peak: ${tp.toFixed(0)} s`]].sort((a, b) => a[0] - b[0]); tip = (a, n) => `${a} to ${a + 1} s: ${n} waves (${Math.round(100 * n / q.n)}%)`; ticks = (x) => `${x} s`;
      note = `${hours}, ${q.n} waves, timed as they pass. Peak period is where the energy is. Many of the waves you'd count are shorter than that.`;
    } else {
      v = W.map((w) => 100 * steepness(w)); step = 1; const m = v.reduce((a, b) => a + b, 0) / v.length; marks = [[m, `Average: 1 in ${Math.round(100 / m)}`], [100 / 7, "1 in 7: breaks"]]; tip = (a, n) => `${a ? `1 in ${Math.round(100 / a)}` : "Flat"} to 1 in ${Math.round(100 / (a + 1))}: ${n} waves (${Math.round(100 * n / q.n)}%)`; ticks = (x) => x ? `1 in ${Math.round(100 / x)}` : "flat";
      const b = v.filter((x) => x > 100 / 7).length; note = `${hours}, ${q.n} waves. Steeper is to the right. ${b ? `${b} of them (${(100 * b / q.n).toFixed(b / q.n < .01 ? 1 : 0)}%) pass 1 in 7, where a real wave would break. The graph shows them as they would be without breaking.` : "None pass 1 in 7, where a real wave breaks."} Each wave's height is divided by its length, which is estimated from its period.`;
    }
    const Q = o.only ? null : quartiles(v), say = k === "height" ? (x) => ht(x / u()) : k === "period" ? (x) => `${x.toFixed(1)} s` : (x) => `1 in ${Math.round(100 / x)}`, [low, high] = k === "steep" ? ["flatter than", "steeper than"] : k === "period" ? ["shorter than", "longer than"] : ["lower than", "higher than"], four = (name, a) => `<tr><td>${name}</td>${a.map((x) => `<td>${say(x)}</td>`).join("")}</tr>`;
    box.innerHTML = Q ? `<p class="key"><span><i class="band"></i> Middle half of the waves</span></p><table><thead><tr><th></th><th>A quarter are ${low}</th><th>Half are ${low}</th><th>A quarter are ${high}</th></tr></thead><tbody>${four("Counted", Q)}${k === "height" ? four("Expected", [.75, .5, .25].map((p) => above(p) * hs * u())) : ""}</tbody></table>` : "";
    const n = bins(v, step), X1 = Math.max(n.length * step, ...marks.map((m) => m[0] * 1.04)), top = Math.max(...n, curve ? Math.max(...n.map((_, i) => curve(i * step))) : 0) * 1.42, xt = k === "steep" ? [0, 2, 5, 10, 100 / 7, 20].filter((x) => x <= X1) : nice(X1, 6).filter((x) => x <= X1);
    chart(c, { x: [0, X1], y: [0, top], yt: nice(top, 3).map((x) => [x, x]), xt: xt.map((x) => [x, ticks(x)]), label: note, draw(g, X, Y) { if (Q) { g.fillStyle = css("--line"); g.globalAlpha = .16; g.fillRect(X(Q[0]), 0, X(Q[2]) - X(Q[0]), Y(0)); g.globalAlpha = 1; } bars(g, n, step, X, Y, css("--line")); if (curve) { const q = n.map((_, i) => [(i + .5) * step, curve(i * step)]); line(g, q, X, Y, css("--paper"), 5); line(g, q, X, Y, css("--ink"), 2); } mark(g, X, H, marks); }, tip: (x) => { const i = Math.floor(x / step); return n[i] === undefined ? null : tip(i * step, n[i]); } });
    $("histnote").textContent = note; $("raykey").hidden = !curve; energy();
  }
  // Energy by period: one bar per second of period, as a share of all the energy, so the bars add up to 100%.
  function energy() {
    const c = $("energy"); if (!s) return; const S = stats(s), B = bands(s, S.ef), all = B.reduce((a, b) => a + b, 0), note = $("energynote"); if (!(all > 0)) { chart(c, { x: [0, 1], y: [0, 1], draw() {}, label: "No waves" }); note.textContent = "No waves, so no energy."; return; }
    const share = B.map((v) => 100 * v / all), stack = o.parts && s.each?.length > 1 ? s.each.map((E) => bands(s, stats({ ...s, E }).ef).map((v) => 100 * v / all)) : null, end = Math.min(B.length, Math.max(12, share.findLastIndex((v) => v > .3) + 2)), most = Math.max(...share), top = most * 1.3, tp = o.tp ?? S.tp;
    let run = 0, half = 0; for (; half < B.length && run + share[half] < 50; half++) run += share[half]; half += (50 - run) / share[half]; const longer = (a) => share.slice(a).reduce((p, q) => p + q, 0), alone = (v) => ht(4 * Math.sqrt(v));
    const say = o.only ? "Steady waves have one period each, so each fills only a bar or two." : `Half the energy here is in waves longer than ${half.toFixed(half < 10 ? 1 : 0)} s.`;
    chart(c, { x: [0, end], y: [0, top], yt: nice(top, 3).map((v) => [v, `${v}%`]), xt: nice(end, 6).filter((v) => v <= end).map((v) => [v, `${v} s`]), label: `Share of the wave energy in each second of period. ${say}`,
      draw(g, X, Y) { if (stack) { const base = new Array(B.length).fill(0); stack.forEach((q, k) => { g.fillStyle = o.parts[k]; q.forEach((v, i) => { const h = Y(base[i]) - Y(base[i] + v); if (h > .3) g.fillRect(X(i) + 1, Y(base[i] + v), Math.max(1, X(i + 1) - X(i) - 2), Math.max(.5, h - (base[i] > 0 ? 1 : 0))); base[i] += v; }); }); } else bars(g, share, 1, X, Y, css("--line")); mark(g, X, c.clientHeight, [[tp, `Peak period: ${tp.toFixed(0)} s`]]); },
      tip: (x) => { const i = Math.floor(x); return share[i] === undefined ? null : `${i} to ${i + 1} s: ${share[i].toFixed(share[i] < 10 ? 1 : 0)}% of the energy. Alone: a ${alone(B[i])} sea. ${Math.round(longer(i + 1))}% is in longer waves.`; } });
    note.textContent = `Each bar is one second of wave period. Its height is that band's share of all the wave energy, so the bars add up to 100%. ${say}${stack ? " Colors match your wave groups." : " Two humps mean two groups of waves."}${Math.abs(share.indexOf(most) + .5 - tp) > 1.6 ? ` The peak period is not at the tallest bar: forecasts find it by frequency, which squeezes long swell into a narrow, tall spike.` : ""}`;
  }
  $("histview").onchange = draw;
  // opts: spot [x, z]; only: nothing but steady waves; hs, tp: when the caller knows them exactly; parts: a colour per part
  return { set(field, spec, opts = {}) { F = field; s = spec; o = opts; from = 0; clearTimeout(wait); wait = setTimeout(count, 60); }, draw() { draw(); R.draw(); } };
}
