// The ʻAlenuihāhā Channel from buoy 51005, mid-channel, December 1985 to July 1988. No page or drawing code.
// MEASURED: wind, height, dominant and average period (research/channel_buoy/summarise.py). Medians of the trade-wind hours at each wind.
// SIMPLIFIED: the buoy recorded no wave directions and no spectrum. The sea is taken as two parts: longer trade-wind waves at the dominant
// period, and a local wind sea at the period seen in hours when short waves dominated. Their shares are set so that the average period
// comes out as measured; that split is weak (it moves with CUT). Longer waves are assumed to come from the middle of the gap open to the Pacific (015 to 110 degrees).
import { rebuild, stats } from "./spectrum.js?v=20261231155655";
export const BUOY = { lat: 20.40, lon: -156.10 }, CUT = 0.4;               // CUT: highest frequency the buoy is assumed to have counted, Hz
const OPEN = 63, TO10M = 1.079;                                            // wind at 5 m to wind at 10 m, from an earlier study of this buoy
export const ROWS = [   // wind m/s at 5 m, hours, height m (median, 10th, 90th percentile), periods s, wind from, local period s, % of hours steeper than 1 in 20
  { ms: 8, n: 2784, hs: 1.6, lo: 1.3, hi: 2.1, tp: 9.1, tz: 5.5, from: 70, local: 5.9, steep: 0 },
  { ms: 9, n: 4218, hs: 1.7, lo: 1.4, hi: 2.2, tp: 8.3, tz: 5.4, from: 70, local: 5.9, steep: 0 },
  { ms: 10, n: 3991, hs: 1.9, lo: 1.6, hi: 2.4, tp: 8.3, tz: 5.5, from: 60, local: 5.9, steep: 1 },
  { ms: 11, n: 2481, hs: 2.2, lo: 1.8, hi: 2.7, tp: 8.3, tz: 5.6, from: 60, local: 6.2, steep: 6 },
  { ms: 12, n: 1206, hs: 2.4, lo: 2.0, hi: 3.1, tp: 8.3, tz: 5.7, from: 60, local: 6.3, steep: 21 },
  { ms: 13, n: 544, hs: 2.6, lo: 2.2, hi: 3.5, tp: 8.3, tz: 5.8, from: 50, local: 6.3, steep: 47 },
  { ms: 14, n: 188, hs: 3.2, lo: 2.4, hi: 3.9, tp: 9.1, tz: 6.3, from: 50, local: 6.7, steep: 69 },
  { ms: 15, n: 68, hs: 3.35, lo: 2.6, hi: 4.5, tp: 9.1, tz: 6.3, from: 40, local: 6.9, steep: 90 }
];
// Average period as a buoy reports it: only up to the frequency it can feel.
export function buoyPeriod(s, cut = CUT) { const { ef } = stats(s); let m0 = 0, m2 = 0; s.f.forEach((f, i) => { if (f > cut) return; const e = ef[i] * s.df[i]; m0 += e; m2 += e * f * f; }); return Math.sqrt(m0 / m2); }

export function channelSea(ax, ms, cut = CUT) {
  const r = ROWS.find((x) => x.ms === ms); if (!r) throw new Error("no buoy record for that wind");
  const make = (q) => rebuild(ax, { ...BUOY, hs: r.hs, wind: r.ms * TO10M, windFrom: r.from, sys: [
    { hs: r.hs * Math.sqrt(1 - q), tp: r.tp, from: OPEN, gamma: 2, spread: 25 }, { hs: r.hs * Math.sqrt(q), tp: r.local, from: r.from, gamma: 2, spread: 32 }] }, null);
  let lo = 0.001, hi = 0.8; for (let i = 0; i < 14; i++) { const q = (lo + hi) / 2; if (buoyPeriod(make(q), cut) > r.tz) lo = q; else hi = q; }
  return { ...make((lo + hi) / 2), share: (lo + hi) / 2, row: r };
}
