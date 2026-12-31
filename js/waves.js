// Wave-by-wave statistics of a simulated sea (pure functions). A wave runs from one upward crossing of the mean level to the next.
import { G } from "./spectrum.js?v=20261231155655"; import { ready } from "./field.js?v=20261231155655";
export function record(F, hours = 3, dt = 0.4, x = 0, z = 0, t0 = 0) {            // height at one spot, as a float would record it
  const n = Math.round(hours * 3600 / dt), { all, dk, rest } = ready(F), y = new Float32Array(n).fill(-rest), C = new Float32Array(n), S = new Float32Array(n);       // each wave steps by a fixed turn: a rotation is much cheaper than a cosine
  for (let j = 0; j < all.length; j++) { const w = all[j], d = dk[j], p = w.kx * x + w.kz * z + w.ph - w.om * t0, cr = Math.cos(w.om * dt), sr = -Math.sin(w.om * dt); let c = w.a * Math.cos(p), s = w.a * Math.sin(p); for (let i = 0; i < n; i++) { const a = C[i] += c, b = S[i] += s; y[i] += (a * a + b * b) * d; const q = c * cr - s * sr; s = c * sr + s * cr; c = q; } }
  for (let i = 0; i < n; i++) y[i] += C[i];                                // the waves themselves, and the set-up that makes crests taller than troughs, about the float's own average level (-rest)
  return { y, dt };
}
export function waves({ y, dt }) {
  const out = []; let last = NaN, hi = 0, lo = 0; for (let i = 1; i < y.length; i++) { if (y[i - 1] < 0 && y[i] >= 0) { const t = (i - 1 + y[i - 1] / (y[i - 1] - y[i])) * dt; if (last === last) out.push({ h: hi - lo, t: t - last }); last = t; hi = lo = 0; } hi = Math.max(hi, y[i]); lo = Math.min(lo, y[i]); }
  return out;
}
export function summary(W) { const h = W.map((w) => w.h).sort((a, b) => b - a), n = Math.max(1, Math.round(h.length / 3)); return { n: h.length, mean: h.reduce((a, b) => a + b, 0) / (h.length || 1), third: h.slice(0, n).reduce((a, b) => a + b, 0) / n, max: h[0] || 0 }; }
// The three values that cut a list into four equal parts: a quarter of the waves are below the first, half below the second, a quarter above the third.
export function quartiles(v) { const a = [...v].sort((p, q) => p - q), at = (p) => { const x = p * (a.length - 1), i = Math.floor(x); return a[i] + (x - i) * ((a[i + 1] ?? a[i]) - a[i]); }; return a.length ? [at(.25), at(.5), at(.75)] : null; }
export const steepness = (w) => w.h / (G * w.t * w.t / (2 * Math.PI));     // height over deep-water length
export const over = (h, hs) => Math.exp(-2 * (h / hs) ** 2);               // Rayleigh: share of waves higher than h
export function bins(v, step, weight = () => 1) { const n = Math.max(1, Math.floor(Math.max(0, ...v) / step) + 1), out = new Array(n).fill(0); v.forEach((x, i) => { out[Math.floor(x / step)] += weight(i); }); return out; }
// Big waves on the height graph. BIG: about the highest 1 in 100 waves of a simulated sea start at this many significant heights. Counted: 1.35 to 1.46 in five kinds of sea, 30 hours each. The textbook's 1.52 comes only 1 in 160 to 1 in 430, because real seas mix periods.
export const BIG = 1.4;
export function bigWaves(pts, hs) {                                        // pts = [t, height], oldest first. Whole waves only, from one upward crossing to the next
  const out = []; let from = -1, hi = 0, lo = 0; if (!(hs > 0)) return out;
  for (let i = 1; i < pts.length; i++) { if (pts[i - 1][1] < 0 && pts[i][1] >= 0) { if (from >= 0 && pts[hi][1] - pts[lo][1] >= BIG * hs) out.push({ from, to: i, top: hi, h: pts[hi][1] - pts[lo][1] }); from = hi = lo = i; } if (from >= 0) { if (pts[i][1] > pts[hi][1]) hi = i; if (pts[i][1] < pts[lo][1]) lo = i; } }
  return out;
}
// The big waves that will pass a buoy, or a boat going at a steady speed (going: metres a second east and south), in the secs from time t. at: where she is at time t. Times are the sea's own clock; top is when the crest comes.
export function bigAhead(F, hs, { at = [0, 0], going = [0, 0], t = 0, secs = 60, dt = .25 }) {
  const m = (L) => L.map((w) => ({ ...w, om: w.om - w.kx * going[0] - w.kz * going[1] })), { y } = record({ long: m(F.long), chop: m(F.chop) }, secs / 3600, dt, at[0] - going[0] * t, at[1] - going[1] * t, t);
  return bigWaves(Array.from(y, (v, i) => [t + i * dt, v]), hs).map((b) => ({ from: t + b.from * dt, top: t + b.top * dt, to: t + b.to * dt, h: b.h }));
}
// The first one whose crest comes later than after. Looks three hours ahead, twenty minutes at a time; null if there is none.
export function nextBig(F, hs, o, after = o.t) {
  const g = o.going || [0, 0], at = o.at || [0, 0], L = 1200; for (let k = 0; k < 9; k++) { const t = o.t + k * L - 30, s = t - o.t, b = bigAhead(F, hs, { at: [at[0] + g[0] * s, at[1] + g[1] * s], going: g, t, secs: L + 60 }).find((q) => q.top > after); if (b) return b; } return null;      // windows overlap by a minute, so no wave is cut in two
}
// The scale of the height graph: at least base, stretched at once for a higher wave, and easing back over a few seconds when it has gone. lists: one or more of pts.
export function fitter() {
  let was = 0, at = 0, floor = 0; return (base, lists) => { let need = base, t = at; for (const L of lists) { for (const p of L) need = Math.max(need, Math.abs(p[1]) * 1.05); if (L.length) t = L.at(-1)[0]; } const dt = t - at; was = need >= was || base !== floor || dt < 0 || dt > 2 ? need : need + (was - need) * Math.exp(-dt / 1.5); at = t; floor = base; return was; };
}
