// A buoy's own measurements turned into the same kind of spectrum the rest of the page uses. Pure functions.
import { G, FROM } from "./spectrum.js?v=20261231155655";
// c: f (Hz), e (m2/Hz), a (mean direction FROM, degrees), r (how tightly bunched, 0..1), wind m/s at 10 m, windFrom, depth.
// The buoy gives energy and a mean direction for each period, not the full pattern: each period's energy is spread round its mean direction as cos^2q of the half angle.
export function toSpectrum(c, fill = true) {
  const blow = Number.isFinite(c.windFrom) ? c.windFrom : 0;               // a missing direction can come as null or NaN
  const nd = 72, dth = 2 * Math.PI / nd, dir = Array.from({ length: nd }, (_, i) => i * 5), f = c.f, n = f.length, E = new Float32Array(n * nd);
  const df = f.map((x, i) => ((f[i + 1] ?? 2 * x - f[i - 1]) - (f[i - 1] ?? 2 * x - f[i + 1])) / 2);
  const fan = (from, q) => { const D = dir.map((d) => Math.abs(Math.cos((FROM(d) - from) * Math.PI / 360)) ** (2 * q)), s = D.reduce((x, y) => x + y) * dth; return D.map((v) => v / s); };
  // The live files are rounded to about 1% of the highest band, so short waves often read zero. Fill by at most that rounding step (step), up to the level used elsewhere (spectrum.js, rebuild): 1.6e-4 U / f^4 on the wind.
  const U = c.wind, f0 = G / (2 * Math.PI * Math.max(U, 1)), W = fan(blow, 2 / (40 * Math.PI / 180) ** 2);
  const step = Math.min(...c.e.filter((v) => v > 0));                        // the smallest energy the buoy could report that hour
  for (let i = 0; i < n; i++) {
    const r = Math.min(.97, Math.max(.05, c.r[i] > 1 ? .5 : c.r[i])), D = fan(c.a[i] <= 360 ? c.a[i] : blow, r / (1 - r));
    const add = fill ? Math.min(step, Math.max(0, Math.min(1, Math.max(0, (f[i] / f0 - 1) / .4)) * 1.6e-4 * U / f[i] ** 4 - c.e[i])) : 0;
    for (let d = 0; d < nd; d++) E[d * n + i] = c.e[i] * D[d] + add * W[d];
  }
  return { f, dir, nf: n, nd, df, dth, E, depth: c.depth, wind: U, windFrom: blow, time: new Date(c.when + "Z"), lat: c.lat, lon: c.lon };
}
// What kind of sea is it? Rough labels from three readings: height m, main period s, wind m/s. Our own cut-offs, for sorting photos only.
export function kindOf({ h, p, w }) {
  if (!(h >= 0)) return ""; if (h < .5) return "Nearly flat"; if (!(w >= 0)) return p >= 12 ? "Long swell" : "Mixed sea"; if (w >= 17) return "Gale";
  if (w >= 9) return p >= 12 ? "Wind sea over swell" : "Wind sea"; if (p >= 18) return "Very long swell"; if (p >= 11 && w < 5) return "Swell, little wind"; return p >= 11 ? "Swell and a breeze" : "Mixed sea";
}
// Share of the sea covered by whitecaps, per cent, from the wind at 10 m: Callaghan and others 2008, equations 1 and 2, joined where they cross (near 10.2 m/s).
export const whitecaps = (U) => U <= 3.7 ? 0 : U < 10.18 ? 3.18e-3 * (U - 3.7) ** 3 : 4.82e-4 * (Math.min(U, 23.09) + 1.98) ** 3;
// The compass bearing at the middle of a photo strip's view. left = bearing of the strip's left edge; x = 0..1 along it; six cameras share the circle.
export const bearingAt = (left, x) => (((left + 360 * x) % 360) + 360) % 360;
