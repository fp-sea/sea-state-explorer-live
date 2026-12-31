// The boat from second to second: faster down the face of a wave, slower up it, and answering each gust; and the wind felt aboard. Pure functions, no page code.
// PHYSICS: the push of a wave is her weight times the slope of the water along her, averaged over a hull that is fullest amidships. Checked against a towing tank: Harris 1999, figure 12 (web/tests/surge.test.mjs).
//   The water in a crest moves with the wave and in a trough against it, and her drag is measured against that water. Flat water drag is the one in boat.js: 1.3% of her weight at Froude number .325, growing as speed^4.
//   What the sails give in a gust comes from her own speed table with the sails she has up; no re-reefing for a gust. As she speeds up, the wind felt aboard changes and so does the drive.
// GUESSED: water carried along with her, 5% of her weight; how lift and drag are shared in the sails. LEFT OUT: planing, steering, broaching, and leeway's few degrees (ocean.js adds them to where she points).
import { heading, usual, windAngle, heel } from "./boat.js?v=20261231155655";
const G = 9.80665, KT = 1.94384, R = Math.PI / 180, sinc = (u) => Math.abs(u) < 1e-3 ? 1 : Math.sin(u) / u, full = (u) => Math.abs(u) < 1e-2 ? 1 - u * u / 10 : 3 * (Math.sin(u) - u * Math.cos(u)) / u ** 3;
// What the waves do to her along her course: push (m/s2, forward +) and the speed of the water she sits in (m/s).
export function push(F, x, z, deg, t, B) {
  const [hx, hz] = heading(deg), a = B.water / 2, b = B.half; let p = 0, w = 0;
  for (const L of [F.long, F.chop]) for (const q of L) { const u = q.kx * hx + q.kz * hz, s = q.kx * x + q.kz * z - q.om * t + q.ph, m = q.a * full(u * a) * sinc((q.kz * hx - q.kx * hz) * b); p += m * u * Math.sin(s); w += m * q.om * u / q.k * Math.cos(s); }
  return { push: G * p, water: w };
}
export const drag = (v, B) => Math.sign(v) * .013 * G * (Math.abs(v) / Math.sqrt(G * B.water) / .325) ** 4;       // flat water, m/s2
// How hard the sails pull forward at boat speed v, on a loose scale: lift and drag from the wind felt aboard.
function pull(wind, off, v) { const a = Math.abs(off) * R, x = wind * Math.cos(a) + v, y = wind * Math.sin(a), s = Math.hypot(x, y), back = Math.min(1, Math.max(0, -x / Math.max(s, .1))); return s * ((1 - .5 * back) * y - (.25 + .75 * back) * x); }
// One step of dt seconds. s: { v } her speed now. o: { deg, speed (her average, m/s), air (the wind now, from gustAt), mean (m/s) and from: the average wind her speed belongs to, plans: [sails then, sails now], kites: [spinnaker up then, now] }
export function surge(s, F, x, z, t, dt, B, o) {
  if (!(o.speed > 0)) return { v: 0 }; const off0 = windAngle(o.deg, o.from), off = windAngle(o.deg, o.air.from), sails = Math.abs(off0) >= 40, w = push(F, x, z, o.deg, t, B); let v = s.v;
  const goal = sails ? o.speed * Math.min(1.6, Math.max(.2, usual(B, o.air.wind * KT, off, o.plans?.[1], o.kites?.[1]) / Math.max(.1, usual(B, o.mean * KT, off0, o.plans?.[0], o.kites?.[0])))) : o.speed, own = drag(goal, B), base = pull(o.air.wind, off, goal), n = Math.max(1, Math.ceil(dt / .05));
  for (let i = 0; i < n; i++) { const k = sails && base > .5 ? Math.min(2, Math.max(0, pull(o.air.wind, off, v) / base)) : 1; v = Math.max(0, v + dt / n * (w.push + own * k - drag(v - w.water, B)) / 1.05); }
  return { v, ...w, goal };
}
// Her lean in this second's wind, degrees. The pull on the sails grows as wind squared and falls as she leans. mean is the wind she is trimmed for.
export function lean(deg, from, mean, air) { const h0 = heel(deg, from, mean); if (!h0) return 0; const a = Math.abs(h0) * R, r = (air.wind / Math.max(mean, .5)) ** 2 * a / Math.cos(a) ** 2; let h = a; for (let i = 0; i < 12; i++) h += .5 * (r * Math.cos(h) ** 2 - h); return Math.sign(h0) * h / R; }
// The wind felt by something moving at [east, south] m/s: speed (m/s), and its angle off the bow, + from starboard.
export function felt(air, deg, [vx, vz]) { const a = air.from * R, x = Math.sin(a) * air.wind + vx, y = Math.cos(a) * air.wind - vz; return { wind: Math.hypot(x, y), off: windAngle(deg, Math.atan2(x, y) / R) }; }
