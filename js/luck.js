// One forecast, many seas: the same spectrum with different random timings, and the highest wave each one makes. Pure functions.
// PHYSICS: a random sea with the set-up that makes crests taller than troughs (field.js). SIMPLIFIED: waves don't otherwise change each other, so rare giants may be missed. The highest wave runs about a tenth under the simple Rayleigh figure below, as storm waves measured at sea did (Forristall 1978).
import { makeField } from "./field.js?v=20261231155655"; import { record } from "./waves.js?v=20261231155655";
export const SEAS = 40, HOURS = 3;
export function highest({ y, dt }) {                                        // the highest wave in a record, and when its top (or the trough before it) comes
  let b = { h: 0, t: 0 }, a = -1, hi = 0, lo = 0, top = 0; for (let i = 1; i < y.length; i++) { if (y[i - 1] < 0 && y[i] >= 0) { if (a >= 0 && hi - lo > b.h) b = { h: hi - lo, t: top * dt }; a = i; hi = lo = 0; } if (y[i] > hi) { hi = y[i]; top = i; } lo = Math.min(lo, y[i]); } return b;
}
// going: metres a second east and south. A moving boat meets each wave at a different rate, so the record is what passes under her, not what passes a fixed post.
export function one(spec, seed, spot = [0, 0], going = [0, 0]) { const F = makeField(spec, { seed }), met = (L) => L.map((w) => ({ ...w, om: w.om - w.kx * going[0] - w.kz * going[1] })); return { seed, ...highest(record({ long: met(F.long), chop: met(F.chop) }, HOURS, .4, ...spot)) }; }
// What the textbook (Rayleigh) expects for the middle value of the highest of n waves, in significant heights.
export const middle = (n) => Math.sqrt(Math.log(n / Math.LN2) / 2);
export const quant = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
