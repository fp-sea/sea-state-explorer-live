// The wind from second to second: gusts and lulls, and small swings in direction. Pure functions, no page code.
// PHYSICS: how the unevenness is shared between quick and slow gusts is Kaimal's formula for wind near the surface. Measurements 6 to 45 m above the sea fit its quick end (Putri 2022, equations 5 and 6, figure 8).
// MEASURED: how strong. The highest gust in 8 minutes is 1.25 times the average: the middle of 109,000 readings from 17 NOAA buoys (docs/RESEARCH_LOG.md, 26 Dec 2026). SHARE is set to give that.
// SIMPLIFIED: the pattern blows past at the average wind speed without changing, and is the same all across the wind. Nothing quicker than 4 s, which a sail evens out, or slower than 10 minutes. Squalls are separate (squall.js).
import { rng } from "./sea.js?v=20261231155655";
export const GUSTY = 1.25, SHARE = .0625, HIGH = 10; const N = 36, SLOW = 1 / 600, QUICK = 1 / 4, STEP = Math.log(QUICK / SLOW) / N;
// Share of the unevenness at n gusts a second, over (friction speed) squared: along the wind, and across it.
export const along = (f) => 105 * f / (1 + 33 * f) ** (5 / 3), across = (f) => 17 * f / (1 + 9.5 * f) ** (5 / 3);
const kept = new WeakMap(); function parts(F) { const U = Math.max(F.carry ?? F.steady ?? F.wind, 1); let q = kept.get(F); if (q?.U === U) return q; const r = rng((F.seed ?? 1) * 7919 + 13); q = { U, L: [] };
  for (let i = 0; i < N; i++) { const n = SLOW * Math.exp(STEP * (i + r())), f = n * HIGH / U; q.L.push([2 * Math.PI * n, SHARE * Math.sqrt(2 * along(f) * STEP), 2 * Math.PI * r(), SHARE * Math.sqrt(2 * across(f) * STEP), 2 * Math.PI * r()]); } kept.set(F, q); return q; }
// Two extras for a sea whose wind changes as you watch: carry holds the speed the pattern blows past at, m/s, so it never jumps; gusty makes gusts stronger or weaker than usual (1).
// sent: a gust called for at this moment, { on: 0..1, to: times the average }, which takes over from the pattern as on nears 1.
// The wind at one place (x east, z south, m) and moment: { wind (m/s), from (bearing) }. The same field, place and time always give the same wind.
export function gustAt(F, x, z, t) {
  const { U, L } = parts(F), b = (F.windFrom + 180) * Math.PI / 180, s = t - (x * Math.sin(b) - z * Math.cos(b)) / U; let u = 1, v = 0; const g = F.gusty ?? 1;
  for (const [w, a, p, c, q] of L) { u += g * a * Math.cos(w * s + p); v += g * c * Math.cos(w * s + q); } if (F.sent) { u += (F.sent.to - u) * F.sent.on; v *= 1 - F.sent.on; } u = Math.max(.2, u); return { wind: F.wind * Math.hypot(u, v), from: F.windFrom + Math.atan2(v, u) * 180 / Math.PI };
}
