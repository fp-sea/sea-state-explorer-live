// A sea put together from parts (physics; no page code). A part is either a natural group of waves (JONSWAP shape, peakedness 3.3, spread around
// one direction) or one steady wave. Parts add as linear waves do: their heights at a point add moment by moment, and their energies add on average.
//   part = { hs, tp, from, spread, steady }   metres, seconds, degrees. For a steady wave hs is its trough-to-crest height.
import { G, FROM, stats } from "./spectrum.js?v=20261231155655";
import { jonswap, rng } from "./sea.js?v=20261231155655";
import { sample, fit, wave, ripples, slope2, SPLIT, TOP, TILE } from "./field.js?v=20261231155655";
export const MAX = 5, length = (T) => G * T * T / (2 * Math.PI);
export const energyOf = (p) => p.steady ? p.hs ** 2 / 8 : p.hs ** 2 / 16;                    // variance of the surface, m2

export function partSpectrum(ax, p) {
  const E = new Float32Array(ax.nf * ax.nd), m0 = energyOf(p); let m = 0;
  if (p.steady) { let i = 0, d = 0; const g = (a) => Math.abs(((FROM(a) - p.from + 540) % 360) - 180); ax.f.forEach((f, k) => { if (Math.abs(Math.log(f * p.tp)) < Math.abs(Math.log(ax.f[i] * p.tp))) i = k; }); ax.dir.forEach((v, k) => { if (g(v) < g(ax.dir[d])) d = k; }); E[d * ax.nf + i] = m0 / (ax.df[i] * ax.dth); return E; }
  const q = 2 / (p.spread * Math.PI / 180) ** 2; for (let d = 0; d < ax.nd; d++) { const D = Math.abs(Math.cos((FROM(ax.dir[d]) - p.from) * Math.PI / 360)) ** (2 * q); for (let i = 0; i < ax.nf; i++) { const v = jonswap(ax.f[i] * p.tp, 3.3) * D; E[d * ax.nf + i] = v; m += v * ax.df[i] * ax.dth; } }
  for (let c = 0; c < E.length; c++) E[c] *= m0 / m; return E;
}
export function build(ax, parts, wind, windFrom) {                                            // all parts together, as one spectrum
  const each = parts.map((p) => partSpectrum(ax, p)), E = new Float32Array(ax.nf * ax.nd); for (const e of each) for (let c = 0; c < E.length; c++) E[c] += e[c];
  return { ...ax, E, each, parts, wind, windFrom, depth: 5000 };
}
// Height, average period and the share of energy in each part. Steady waves are counted exactly, not through the spectrum's grid.
export function outcome(s, cut = 0.4) {
  let m0 = 0, m0b = 0, m2 = 0; const e = s.parts.map(energyOf); s.parts.forEach((p, k) => { m0 += e[k]; if (p.steady) { if (1 / p.tp <= cut) { m0b += e[k]; m2 += e[k] / p.tp ** 2; } } else { const { ef } = stats({ ...s, E: s.each[k] }); s.f.forEach((f, i) => { if (f <= cut) { m0b += ef[i] * s.df[i]; m2 += ef[i] * s.df[i] * f * f; } }); } });
  const only = s.parts.length && s.parts.every((p) => p.steady), tz = Math.sqrt(m0b / m2), big = s.parts.reduce((a, p) => energyOf(p) * p.tp > energyOf(a) * a.tp ? p : a, s.parts[0] || { hs: 0, tp: 1 });
  return { hs: 4 * Math.sqrt(m0), tz, tp: only ? big.tp : stats(s).tp, steep: 4 * Math.sqrt(m0) / length(tz), share: e.map((x) => m0 ? x / m0 : 0), only, most: s.parts.reduce((a, p) => a + p.hs, 0) };
}
// The waves to draw. Each carries the number of its part, so a part can be plotted alone. Same seed per part: moving one slider leaves the others be.
export function partsField(s, ids = s.parts.map((_, k) => k)) {
  const n = s.parts.filter((p) => !p.steady).length, one = s.parts.length - n, long = [], chop = []; s.parts.forEach((p, k) => {
    const r = rng(101 + 37 * ids[k]), tag = (l) => l.map((w) => ({ ...w, part: k }));
    if (p.steady) { const w = wave(1 / p.tp, p.from + 180, p.hs / 2, s.depth, r); (1 / p.tp < SPLIT ? long : chop).push(...tag(1 / p.tp < SPLIT ? [w] : fit([w], TILE.chop, s.depth))); return; }
    const q = { ...s, E: s.each[k] }, A = sample(q, 0, SPLIT, Math.floor((110 - one) / n), r), B = sample(q, SPLIT, TOP, Math.floor((64 - one) / n), r); long.push(...tag(A.list)); chop.push(...tag(fit(B.list, TILE.chop, s.depth))); });
  const have = slope2(long) + slope2(chop); while (chop.length < 64) chop.push({ kx: 2 * Math.PI / TILE.chop, kz: 0, k: 2 * Math.PI / TILE.chop, om: 1, a: 0, ph: 0, part: -1 });      // the drawing code wants 64
  for (const L of [long, chop]) L.forEach((w, i) => { w.n = i; });          // its own number, because drawing sorts the lists by length
  return { long, chop, ...ripples(s.wind, s.windFrom, have, rng(5)), hs: 4 * Math.sqrt(s.parts.reduce((a, p) => a + energyOf(p), 0)), wind: s.wind, windFrom: s.windFrom };
}
// When the same sea is redrawn a little bigger, carry each wave on from where it was, so nothing jumps at the boat (x, z) at time t.
export function carryOn(was, now, x, z, t) {
  for (const k of ["long", "chop"]) { const a = was[k], b = now[k]; if (a.length !== b.length) continue; const at = new Map(a.map((v) => [v.n, v])); b.forEach((w) => { const v = at.get(w.n); if (v?.part === w.part) w.ph = v.ph + (v.kx - w.kx) * x + (v.kz - w.kz) * z - (v.om - w.om) * t; }); } return now;
}
// Height of each part at a resting point (x, z) at time t. Their sum is the sea there.
export function heights(F, n, x, z, t) { const y = new Array(n).fill(0); for (const S of [F.long, F.chop]) for (const w of S) if (w.part >= 0) y[w.part] += w.a * Math.cos(w.kx * x + w.kz * z - w.om * t + w.ph); return y; }
