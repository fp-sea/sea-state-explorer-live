// The simulated sea at one point: the wind sea and the swell, each a sum of many simple waves (physics: linear waves,
// JONSWAP shape). The same numbers draw the wave line and drive the sound. Pure functions, no page or audio code.
// Spectrum shape after wind-volume-explorer web/model/waves.js@6302594; spacing is new: each wave gets a random place
// inside its own slice of the spectrum, so the sea does not repeat during a session.

const TAU = 2 * Math.PI, FT = 0.3048, KT = 0.514444;
export function rng(seed) {                       // mulberry32
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function jonswap(x, gamma) {               // x = frequency / peak frequency
  const s = x <= 1 ? 0.07 : 0.09;
  return x ** -5 * Math.exp(-1.25 * x ** -4) * gamma ** Math.exp(-((x - 1) ** 2) / (2 * s * s));
}
// n waves over lo..hi times the peak frequency, scaled so the surface has variance 1 (units of Hs/4).
export function components(n, gamma, rand, lo = 0.6, hi = 3.5) {
  const out = []; let e = 0;
  for (let i = 0; i < n; i++) {
    const x = lo * (hi / lo) ** ((i + rand()) / n), S = jonswap(x, gamma) * x;       // slices of equal ratio
    out.push({ x, a: Math.sqrt(S), ph: rand() * TAU }); e += S / 2;
  }
  for (const c of out) c.a /= Math.sqrt(e);
  return out;
}
export class PointSea {
  constructor(seed = 1, nWind = 160, nSwell = 80) {
    const r = rng(seed); this.w = components(nWind, 3.3, r); this.s = components(nSwell, 7, r, 0.7, 2.2);
  }
  // Move on by dt seconds with peak periods tw, ts (s). Phases accumulate, so conditions can change smoothly.
  advance(dt, tw, ts) {
    const run = (C, T) => { let z = 0; for (const c of C) { c.ph = (c.ph + TAU * c.x * dt / T) % TAU; z += c.a * Math.cos(c.ph); } return z; };
    return { zw: run(this.w, tw), zs: run(this.s, ts) };
  }
}

// Typical significant height (ft) at each wind (kt, as the buoy measured it), NDBC 51005 mid-channel, 1985-88.
const HS = [[11.7, 4.6], [13.6, 4.9], [15.6, 5.2], [17.5, 5.6], [19.4, 6.2], [21.4, 7.2], [23.3, 7.9], [25.3, 8.5], [27.2, 10.5]];
export const CEILING_KT = 27;
export function typicalHs(kt) {                   // metres
  const k = Math.min(Math.max(kt, HS[0][0]), HS.at(-1)[0]);
  for (let i = 1; i < HS.length; i++) if (k <= HS[i][0]) {
    const [a, h] = HS[i - 1], [b, j] = HS[i]; return (h + (j - h) * (k - a) / (b - a)) * FT; }
}
// A wind and gust (kt) to a full set of sea numbers. Total height is measured (above). ASSUMED: the swell (1 m at 13 s,
// from the north-northwest) and the wind sea's peak period (7 to 8 s, from the buoy's 5.5-6.3 s average period).
// shelter < 1 lowers the wind sea in the lee of land (a guess: no wave measurements there were used).
export function seaFor(kt, gust = kt * 1.23, shelter = 1, shs = 1.0) {
  const open = typicalHs(kt), whs = shelter * Math.sqrt(Math.max(open * open - shs * shs, 0.04)), k = Math.min(Math.max(kt, 12), CEILING_KT);
  return { kt, gust, hs: Math.hypot(whs, shs), whs, wper: 7 + (k - 12) / 15, shs, sper: 13 };
}
// The height (in Hs/4) a wind-sea crest must pass to break, so that a given share of crests do (Rayleigh crests).
export const crestLimit = (share) => share > 0 ? Math.sqrt(-2 * Math.log(share)) : 9;
