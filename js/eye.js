// Read the sea: the true answers for a simulated sea, and how a sailor's reading compares. Pure functions.
import { record, waves } from "./waves.js?v=20261231155655";
// What to compare with: significant height, and the average period of the bigger waves (highest third); timing every clear crest comes out within a few per cent of it.
export function truth(F) { const W = waves(record(F, 1, .4, ...(F.spot || [0, 0]))).sort((a, b) => b.h - a.h), n = Math.max(1, Math.round(W.length / 3)); return { h: F.hs, p: W.slice(0, n).reduce((s, w) => s + w.t, 0) / n, w: F.wind }; }
// Taps (seconds) on successive crests: the average time between them. A long gap means a new start.
export function timed(taps, gap = 40) { let from = 0; for (let i = 1; i < taps.length; i++) if (taps[i] - taps[i - 1] > gap) from = i; const T = taps.slice(from), n = T.length - 1; return { n: T.length, p: n > 0 ? (T[n] - T[0]) / n : null }; }
// Close enough: height within 30% or 0.3 m (1 ft), period within 25% or 1.5 s, wind within 3 m/s (6 kt). Our own limits; ten crests of one sea already scatter by about 15% (research/read_the_sea).
export const close = (g, t) => ({ h: Math.abs(g.h - t.h) <= Math.max(.3, .3 * t.h), p: g.p == null ? null : Math.abs(g.p - t.p) <= Math.max(1.5, .25 * t.p), w: Math.abs(g.w - t.w) <= 3 });
// Your habit over recent seas: the typical (middle) ratio of reading to truth. Null until there are three.
const middle = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n < 3 ? null : n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
export const habit = (log) => ({ n: log.length, h: middle(log.map((x) => x[0])), p: middle(log.map((x) => x[1]).filter((v) => v != null)) });
