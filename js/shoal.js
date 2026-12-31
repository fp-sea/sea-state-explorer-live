// A single steady wave running straight into shallower water over a gentle, even slope (physics, linear theory; no page code).
//   Its period stays the same. Its length and speed follow w2 = g k tanh(k h). Its energy flow (group speed x height squared) stays the same.
//   WMO-No. 702 (1998), section 4.5.1.1, eq. 4.10-4.11, checked against its Table 4.10 in tests/lessons.test.mjs.
// It breaks where the depth is 1.3 times its height (Bowditch 2024, art. 3816; US Coast Guard Boat Crew Handbook 2017, p. 5-18).
// SIMPLIFIED: no bending, no friction, no current. Real waves peak up more than this just before they break.
import { G } from "./spectrum.js?v=20261231155655"; import { wavenumber } from "./field.js?v=20261231155655";
export const BREAKS = 1.3;
export function inDepth(T, h) {
  const om = 2 * Math.PI / T, k = wavenumber(om, h), kh = Math.min(k * h, 300), c = om / k, group = c * (.5 + kh / Math.sinh(2 * kh)), deep = G / (2 * om);
  return { k, L: 2 * Math.PI / k, c, group, grow: Math.sqrt(deep / group) };
}
export function breaker(T, H, from = 80, step = .02) {                     // where a wave of deep-water height H breaks: { depth, height }
  for (let h = from; h > 0; h -= step) { const height = H * inDepth(T, h).grow; if (h <= BREAKS * height) return { depth: h, height }; } return { depth: 0, height: 0 };
}
