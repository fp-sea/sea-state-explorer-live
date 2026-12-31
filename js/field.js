// From a directional spectrum to a list of waves that make one possible sea with that spectrum (physics: linear waves, random
// phases). The surface on screen, the floating buoy and its trace are all sums over these same waves. No page or drawing code.
//   long:  metres of wavelength from about 25 up; drawn wave by wave, free directions, so the pattern never repeats
//   chop:  about 4 to 25 m; the wave numbers are nudged to fit a repeating square tile, so a graphics card can draw them cheaply
//   ripple/glint: shorter than the model carries. FOR LOOKS ONLY: sized so the surface is as rough as aircraft measured at that wind.
import { G } from "./spectrum.js?v=20261231155655";
import { rng } from "./sea.js?v=20261231155655";
const TAU = 2 * Math.PI; export const SPLIT = 0.25, TOP = 0.62;
export const TILE = { chop: 230, ripple: 17, glint: 1.9 };

export function wavenumber(om, depth) {                                   // om^2 = g k tanh(k h)
  let k = om * om / G; const h = Math.max(depth || 1e4, .1); if (k * h > 6) return k;
  k = Math.max(k, om / Math.sqrt(G * h)); for (let i = 0; i < 12; i++) { const t = Math.tanh(k * h), F = G * k * t - om * om; k -= F / (G * t + G * k * h * (1 - t * t)); } return k;
}
// x is east, z is south. A wave going to compass bearing b has k = (sin b, -cos b) * k.
export const wave = (f, bearing, a, depth, r) => { const om = TAU * f, k = wavenumber(om, depth), b = bearing * Math.PI / 180; return { kx: k * Math.sin(b), kz: -k * Math.cos(b), k, om, a, ph: r() * TAU }; };

// n waves for the cells in a frequency band. Cells are drawn evenly along the list with weight energy^0.6, so small systems are kept
// too; each wave carries the energy its cell stands for, then the band is scaled to hold exactly the spectrum's energy.
// Each wave lands anywhere in its cell: NOAA's bands widen by the same ratio each time, a buoy's are even steps.
export function sample(s, lo, hi, n, r) {
  const { nf, nd, f, df, dth, dir, E } = s, ratio = Math.sqrt(f[1] / f[0]), even = f.some((v, i) => i && Math.abs(v / f[i - 1] / ratio ** 2 - 1) > .01), dd = 360 / nd, cells = []; let W = 0, m0 = 0;
  for (let i = 0; i < nf; i++) if (f[i] >= lo && f[i] < hi) for (let q = 0; q < nd; q++) { const d = i % 2 ? nd - 1 - q : q, e = E[d * nf + i] * df[i] * dth; if (!(e > 0)) continue; const w = e ** 0.6; cells.push({ i, d, e, w }); W += w; m0 += e; }
  if (!cells.length || m0 < 1e-8) return { list: [], m0: 0 };
  const list = []; let c = 0, acc = cells[0].w, tot = 0;
  for (let j = 0; j < n; j++) { const at = (j + r()) * W / n; while (acc < at && c < cells.length - 1) acc += cells[++c].w; const x = cells[c], e = x.e * W / (x.w * n); tot += e; list.push(wave(even ? Math.max(f[x.i] / 2, f[x.i] + (r() - .5) * df[x.i]) : f[x.i] * ratio ** (2 * r() - 1), dir[x.d] + (r() - 0.5) * dd, Math.sqrt(2 * e), s.depth, r)); }
  const g = Math.sqrt(m0 / tot); for (const w of list) w.a *= g; return { list, m0 };
}
export function fit(list, L, depth) {                                            // move each wave to the nearest one that repeats over L metres
  const d = TAU / L; for (const w of list) { let i = Math.round(w.kx / d), j = Math.round(w.kz / d); if (!i && !j) i = 1; w.kx = i * d; w.kz = j * d; w.k = Math.hypot(w.kx, w.kz); w.om = Math.sqrt(G * w.k * Math.tanh(Math.min(w.k * (depth || 1e4), 20))); } return list;
}
export const slope2 = (list) => list.reduce((s, w) => s + (w.a * w.k) ** 2 / 2, 0);        // mean square slope
export const roughness = (wind) => 0.00431 + 0.00493 * wind;                             // Lenain and others 2019, eqs 10 + 11, 10 m wind in m/s

// Short waves for looks: equal slope per octave, spread around the wind, filling the gap up to the observed roughness.
export function ripples(wind, windFrom, have, r, nFine = 48) {
  const gap = Math.max(roughness(wind) - have, 0.002), to = windFrom + 180, fine = (L, k0, k1, share) => fit(Array.from({ length: nFine }, (_, i) => {
    const k = k0 * (k1 / k0) ** ((i + r()) / nFine), b = (to + (r() + r() + r() - 1.5) * 110) * Math.PI / 180, a = Math.sqrt(2 * gap * share / nFine) / k; return { kx: k * Math.sin(b), kz: -k * Math.cos(b), k, om: 0, a, ph: r() * TAU }; }), L, 0);
  return { ripple: fine(TILE.ripple, 1.6, 40, 0.6), glint: fine(TILE.glint, 40, 330, 0.4) };
}
export function makeField(s, { seed = 1, nLong = 110, nChop = 64, nFine = 48 } = {}) {
  const r = rng(seed), A = sample(s, 0, SPLIT, nLong, r), B = sample(s, SPLIT, TOP, nChop, r), long = A.list, chop = fit(B.list, TILE.chop, s.depth);
  return { long, chop, ...ripples(s.wind, s.windFrom, slope2(long) + slope2(chop), r, nFine), hs: 4 * Math.sqrt(A.m0 + B.m0), wind: s.wind, windFrom: s.windFrom, seed };
}
// How much a wave counts toward a crest breaking: crowding is averaged over a few metres, so crests of waves over about 8 m long spill as big breakers. Small breakers (ocean.js, SMALL) use a finer blur.
// It matches reading the chop tile BLUR mip levels down (a box, then a blend between boxes). Our choice; the total white area still follows the photographs.
export const BLUR = 3; export const counts = (w, blur = BLUR) => { const h = TILE.chop / 512 * 2 ** blur / 2, f = (u) => Math.abs(u) < 1e-3 ? 1 : (Math.sin(u) / u) ** 2; return f(w.kx * h) * f(w.kz * h); };
// The set-up: under a group of high waves the water stands a little higher, and between groups a little lower. PHYSICS, second order: adding
// half the sum of min(k1,k2) a1 a2 cos(p1-p2) to waves that already circle makes crests taller than troughs are deep, by Longuet-Higgins' (1963)
// amount for waves of one direction in deep water; SIMPLIFIED: the same amount is used whatever the directions, and it is left out of the slopes.
// Drifting water then averages a little above the mean level (rest, m) while any fixed point averages zero, as theory asks.
// Worked out in one pass: with the waves in order, shortest first, it is half the sum of (running total)^2 times the step in k to the next wave.
const inOrder = new WeakMap(); export function ready(F) {                    // sorts both lists once, shortest wave first; dk is each wave's step down to the next
  let q = inOrder.get(F); if (q && q.long === F.long && q.chop === F.chop) return q; for (const L of [F.chop, F.long]) L.sort((a, b) => b.k - a.k);
  const all = [...F.chop, ...F.long].filter((w) => w.a); q = { long: F.long, chop: F.chop, all, dk: all.map((w, i) => (w.k - (all[i + 1]?.k ?? 0)) / 2), rest: all.reduce((s, w) => s + w.a * w.a * w.k / 2, 0) }; inOrder.set(F, q); return q;
}
// Where the water that rests at (x, z) is at time t: a small float follows it. dx, dz are the sideways parts of the wave's circles.
export function floatAt(F, x, z, t) {
  const { all, dk } = ready(F); let y = 0, q = 0, up = 0, dx = 0, dz = 0, sx = 0, sz = 0;
  for (let i = 0; i < all.length; i++) { const w = all[i], p = w.kx * x + w.kz * z - w.om * t + w.ph, c = w.a * Math.cos(p), n = w.a * Math.sin(p); y += c; q += n; up += (y * y + q * q) * dk[i]; dx -= n * w.kx / w.k; dz -= n * w.kz / w.k; sx -= n * w.kx; sz -= n * w.kz; }
  return { x: x + dx, y: y + up, z: z + dz, sx, sz, up };
}
