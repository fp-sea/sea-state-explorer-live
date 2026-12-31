// Her heading from second to second: the waves swing the bow, gusts turn her up toward the wind, and whoever is steering brings her back. Pure functions, no page code.
// PHYSICS, SIMPLIFIED: under a slanting wave the water at her bow and at her stern moves sideways by different amounts, and that turns her. Two parts: the water's push on hull and keel, worked out along her length,
//   and the grip of a long hull moving ahead, which makes her turn with the water around her and quickly stops any other swing (slender-body theory). Strongest with the sea at a slant, nothing from dead ahead, astern or abeam.
//   Gusts: heeled over, the sails pull from out to leeward of the hull, which turns her into the wind. Only the change from her usual lean counts, since the helm already balances that.
// ESTIMATED: draft (.17 of the waterline, both boats), how her weight is spread along her, rudder size. GUESSED: the helmsman, a fair one who sees the swing and answers it within about a second.
// LEFT OUT: tiredness, broaching, and leeway's few degrees in how waves turn her (ocean.js adds leeway to where she points). No published measurements of a yacht's yaw in waves were found to check the size against.
import { heading, windAngle } from "./boat.js?v=20261231155655"; import { lean, drag } from "./surge.js?v=20261231155655";
const G = 9.80665, RHO = 1025, R = Math.PI / 180, MOST = 30 * R, QUICK = 25 * R, sinc = (u) => Math.abs(u) < 1e-3 ? 1 : Math.sin(u) / u, tilt = (u) => Math.abs(u) < 1e-2 ? 1 - u * u / 10 : 3 * (Math.sin(u) - u * Math.cos(u)) / u ** 3;
// Her turning numbers. swing: weight and the water that swings with it, as (m2) per kg of boat; grip: how firmly the hull resists turning, 1/m; rudder: how hard it turns her, 1/m2; arm: how far up the sails pull, m
const kept = new WeakMap(); export function hull(B) { let q = kept.get(B); if (q) return q; const m = B.tonnes * 1000, L = B.water, T = .17 * L, I = 2 * m * (.25 * L) ** 2; q = { grip: RHO * Math.PI / 2 * T * T * (.42 * L) ** 2 / I, rudder: .5 * RHO * .065 * L * T * 2.8 * .45 * L / I, arm: .4 * B.mast, sway: m / I, depth: T / 2 }; kept.set(B, q); return q; }
// What the waves do: spin, how fast the water along her is turning (rad/s), and kick, how hard its sideways push turns her (rad/s2). Bow to starboard +.
export function twist(F, x, z, deg, t, B) {
  const [hx, hz] = heading(deg), a = B.water / 2, b = B.half, d = hull(B).depth; let spin = 0, kick = 0;
  for (const L of [F.long, F.chop]) for (const q of L) { const u = q.kx * hx + q.kz * hz, v = q.kz * hx - q.kx * hz, p = q.kx * x + q.kz * z - q.om * t + q.ph, m = q.a * u * v * tilt(u * a) * sinc(v * b) * Math.exp(-q.k * d); kick += G * m * Math.cos(p); spin -= q.om / q.k * m * Math.sin(p); }
  return { spin, kick };
}
// One step of dt seconds. s: { yaw (rad off her course, starboard +), rate, helm (rudder, rad) }. o: { deg, v (m/s through the water), from, mean, air }
export function steer(s, F, x, z, t, dt, B, o) {
  if (!(o.v > .5)) return { yaw: s.yaw * Math.exp(-dt / 3), rate: 0, helm: 0 }; const H = hull(B), w = twist(F, x, z, o.deg + s.yaw / R, t, B), n = Math.max(1, Math.ceil(dt / .05)), q = dt / n;
  const off = windAngle(o.deg, o.from), more = Math.abs(off) < 40 ? 0 : Math.sin(Math.abs(lean(o.deg, o.from, o.mean, o.air)) * R) - Math.sin(Math.abs(lean(o.deg, o.from, o.mean, { wind: o.mean })) * R), up = Math.sign(off) * drag(o.v, B) * H.arm * more * H.sway; let { yaw, rate, helm } = s;
  for (let i = 0; i < n; i++) { const want = Math.max(-MOST, Math.min(MOST, -(1.2 * yaw + 1.5 * rate))), d = (want - helm) / .5; helm += q * Math.max(-QUICK, Math.min(QUICK, d)); rate = (rate + q * (w.kick + H.grip * o.v * w.spin + up + H.rudder * o.v * o.v * helm)) / (1 + q * H.grip * o.v); yaw += q * rate; }
  return { yaw, rate, helm };
}
export const STILL = { yaw: 0, rate: 0, helm: 0 };
