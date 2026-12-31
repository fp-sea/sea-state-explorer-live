// Waves that run from still water onto a steady current (physics, deep water, linear waves; no page code). Two rules:
//   1. The time between crests past a fixed point stays the same (w = s + k u), so waves shorten against a current and stretch with one.
//   2. Wave action (energy / s) is conserved, not energy, so shortened waves also grow (Phillips 1977, in Rapizo and others 2016).
// Against a current of a quarter of a wave's own speed its energy can no longer advance: it is stopped and breaks.
// SIMPLIFIED: only the current's part along each wave counts. Turning and focusing by the current are left out, and can matter as much. Breaking is a cap, not a process.
// The result is the sea as seen by a boat drifting with the water: periods are those met there.
import { G, stats } from "./spectrum.js?v=20261231155655";
import { partSpectrum, energyOf, length, outcome } from "./parts.js?v=20261231155655";
const RAD = Math.PI / 180, CUT = .4;
export const GROW = 4, STEEP = 1 / 16, BREAK = 1 / 7;                      // judgement: no wave's energy grows more than 4 times; no sea gets steeper than the steepest hour buoy 51005 measured, 1 in 16, unless it began steeper. Drifting buoys on opposing currents at the Columbia River mouth found the same ceiling, Hs k < 0.4 (Zippel and Thomson 2017, eq. 15). So a sea already at the ceiling breaks and gets lower as the current shortens it; 1 in 7 is a single wave's limit
export const along = (U, to, waveTo) => U * Math.cos((waveTo - to) * RAD);
export const stopping = (T) => G * T / (8 * Math.PI);                      // the opposing current, m/s, that stops waves of this period
export function meet(T, u) {                                               // T: period in still water, s; u: current along the wave, m/s. null: stopped
  const c0 = G * T / (2 * Math.PI), r = 1 + 4 * u / c0; if (r <= 1e-9) return null; const c = c0 * (1 + Math.sqrt(r)) / 2;
  return { T: 2 * Math.PI * c / G, L: 2 * Math.PI * c * c / G, energy: c0 * c0 / (c * (c + 2 * u)) };
}
function move(s, E, U, to) {                                               // a whole spectrum, each slice of energy to its new period
  const { nf, nd, f, df, dir, dth } = s, R = new Float32Array(E.length), lr = Math.log(f[nf - 1] / f[0]) / (nf - 1), n = 6; let lost = 0, all = 0;
  for (let d = 0; d < nd; d++) { const u = along(U, to, dir[d]); for (let i = 0; i < nf; i++) { const e = E[d * nf + i] * df[i]; if (!(e > 0)) continue; all += e;
    for (let j = 0; j < n; j++) { const m = meet(1 / (f[i] * Math.exp(lr * ((j + .5) / n - .5))), u); if (!m) { lost += e / n; continue; } const x = Math.log(1 / m.T / f[0]) / lr, k = Math.floor(x), w = x - k, g = e / n * Math.min(GROW, m.energy);
      for (const [h, v] of [[k, 1 - w], [k + 1, w]]) { const q = Math.min(nf - 1, Math.max(0, h)); if (Math.abs(q - h) < 2) R[d * nf + q] += g * v / df[q]; } } } }
  return { E: R, lost: lost * dth, all: all * dth };
}
const steep = (hs, tz) => hs / length(tz);
export function onCurrent(s, U, to) {                                      // s: a spectrum, with or without parts. Returns the same kind, plus lost: the share of energy that was stopped
  if (!(U > 0)) return { ...s, lost: 0 };
  if (!s.parts) { const m = move(s, s.E, U, to), a = tzOf(s, s.E), b = tzOf(s, m.E), k = cap(a, b); for (let i = 0; i < m.E.length; i++) m.E[i] *= k; return { ...s, E: m.E, lost: m.all ? m.lost / m.all : 0, held: k < .999 }; }
  let lost = 0, all = 0; const parts = [], each = []; s.parts.forEach((p, i) => { const e = energyOf(p); all += e;
    if (p.steady) { const m = meet(p.tp, along(U, to, p.from + 180)); if (!m) lost += e; const q = m ? { ...p, tp: m.T, hs: Math.min(p.hs * Math.sqrt(m.energy), m.L * Math.max(BREAK, p.hs / length(p.tp))) } : { ...p, hs: 0 }; parts.push(q); each.push(m ? partSpectrum(s, q) : new Float32Array(s.E.length)); return; }
    const m = move(s, s.each[i], U, to), S = stats({ ...s, E: m.E }); lost += m.lost; parts.push({ ...p, hs: S.hs, tp: S.m0 > 0 ? S.tp : p.tp }); each.push(m.E); });
  let out = { ...s, parts, each }; const a = outcome(s), b = outcome(out), only = parts.every((p) => p.steady), k = only ? 1 : cap(a, b);
  if (k < .999) { parts.forEach((p) => { p.hs *= Math.sqrt(k); }); each.forEach((e) => { for (let i = 0; i < e.length; i++) e[i] *= k; }); }
  out.E = new Float32Array(s.E.length); for (const e of each) for (let i = 0; i < e.length; i++) out.E[i] += e[i]; return { ...out, lost: all ? lost / all : 0, held: k < .999 };
}
function tzOf(s, E) { const { ef } = stats({ ...s, E }); let a = 0, b = 0, m = 0; s.f.forEach((f, i) => { const e = ef[i] * s.df[i]; m += e; if (f <= CUT) { a += e; b += e * f * f; } }); return { hs: 4 * Math.sqrt(m), tz: Math.sqrt(a / b) }; }
function cap(a, b) { if (!(b.hs > .01) || !(b.tz > 0)) return 1; const lim = Math.max(STEEP, steep(a.hs, a.tz)), now = steep(b.hs, b.tz); return now > lim ? (lim / now) ** 2 : 1; }      // factor on energy
