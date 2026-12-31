// A rain squall passing over, by seconds since it was sent. MADE UP, not forecast: one squall squeezed into about two and a half minutes.
// Two kinds. usual: a typical one from five buoys near Hawaiʻi, 2009 to 2020 (research/squalls/): 7 kt above the wind before, up quickly and down slowly, no calm behind. Really about 20 minutes, so squeezed about 15 times. How dark and how wet is for looks: the buoys record no rain.
// strong: its wind follows the US National Weather Service's definition: up by at least 16 knots, to 22 or more, for at least a minute. The waves stay as they were: too short a blow to build them.
export const LASTS = 165, RISE = 16, LEAST = 22, USUAL = 7;
const ease = (a, b, x) => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
export const peak = (kt, strong) => strong ? Math.max(kt + RISE, LEAST) : kt + USUAL;
export function squall(s, kt, strong) {                                             // near: how far it has come; over: how much of the sky it fills; rain 0..1; wind in knots; null when gone
  if (s < 0 || s >= LASTS) return null; const near = ease(0, 42, s) * (1 - ease(135, LASTS, s));
  if (!strong) return { near: near * .7, over: .6 * ease(34, 52, s) * (1 - ease(105, 150, s)), rain: .45 * ease(46, 60, s) * (1 - ease(85, 125, s)), wind: kt + USUAL * ease(37, 49, s) * (1 - ease(90, 156, s)) };
  const blow = ease(38, 46, s) * (1 - ease(108, 140, s)), lull = ease(118, 140, s) * (1 - ease(150, LASTS, s));
  return { near, over: ease(34, 52, s) * (1 - ease(112, 150, s)), rain: ease(44, 58, s) * (1 - ease(98, 132, s)), wind: kt + (peak(kt, true) - kt) * blow - kt * .25 * lull };
}
// "Next big wave" skips the sea ahead by minutes. A squall comes along, and is put at its height, so it is blowing when the wave arrives 15 s later. s: seconds since it was sent; gives its new age.
export const held = (s) => Math.min(75, Math.max(46, s));
// Pressed again: the strong one comes in behind the one already blowing. last: the squall as it was then; s: seconds on the strong one's clock, which starts at s0: NEXT, or sooner if the first had only just been sent.
export const NEXT = 28;
export function stronger(last, s0, s, kt) { const q = squall(s, kt, true), k = 1 - ease(s0 + 8, s0 + 20, s); if (!q || k <= 0) return q; const m = (a) => Math.max(last[a] * k, q[a]); return { near: m("near"), over: m("over"), rain: m("rain"), wind: kt + Math.max((last.wind - kt) * k, q.wind - kt) }; }
// Lightning, with the strong one only. Where and when it strikes is MADE UP, and so is its look: one soft flash that fades, never two close together, far below the three a second that can bring on a seizure (WCAG 2.3.1).
// PHYSICS: thunder comes after it at the speed of sound, 343 m/s: about 5 seconds a mile.
export const STRIKES = [[30, 10, 2.6], [57, -13, 1.1], [76, 15, .7], [101, 4, 1.8]], HEARD = 1852 / 343;      // seconds on the squall's clock, degrees to the right of the wind, nautical miles off; HEARD: seconds a nautical mile
export function lightning(s) {                                              // v: how bright now, 0..1; claps: how many have been heard so far; far: how far off the latest was
  const i = STRIKES.findLastIndex(([t]) => s >= t), claps = STRIKES.filter(([t, , nm]) => s >= t + nm * HEARD).length; if (i < 0) return { v: 0, off: 0, nm: 9, n: 0, claps: 0, far: 0 };
  const [t, off, nm] = STRIKES[i], x = s - t; return { v: x > 1.5 ? 0 : x < .06 ? x / .06 : Math.exp((.06 - x) / .24), off, nm, n: i + 1, claps, far: claps ? STRIKES[claps - 1][2] : 0 }; }
