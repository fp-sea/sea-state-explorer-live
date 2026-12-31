// The sea for the rehearsal's 3D view: one set of waves that grows and eases as the session's wind does. Pure functions, no page or drawing code.
// The waves are chosen once and keep their directions and rhythm; only their heights change, so the water never jumps.
// Heights and periods are sea.js seaFor(), the same numbers the wave line uses: PHYSICS in the shape of the spectrum, ASSUMED in the swell, the lee and the period.
// SIMPLIFIED: the sea follows the wind at once; a real one takes hours. The wind keeps one direction.
import { makeAxes, rebuild } from "../js/spectrum.js?v=20261231155655";
import { sample, fit, ripples, slope2, roughness, SPLIT, TOP, TILE } from "../js/field.js?v=20261231155655";
import { jonswap, rng, seaFor } from "../js/sea.js?v=20261231155655";
import { events } from "../js/skyclock.js?v=20261231155655";
export const KT = 1.94384, FROM = 70, SWELL = 335;                          // trade wind from east-northeast; the assumed 13 s swell from north-northwest
const AX = makeAxes(Array.from({ length: 48 }, (_, i) => .035 * 1.07 ** i), Array.from({ length: 24 }, (_, i) => i * 15)), G = 3.3, T0 = 7.5;
const energy = (L) => L.reduce((s, w) => s + w.a * w.a / 2, 0), shape = (f, T) => T * jonswap(Math.max(.45, f * T), G);

export function seaway(seed = 1) {
  const r = rng(seed), of = (hs, tp, from, gamma, spread) => ({ ...rebuild(AX, { hs, wind: 0, windFrom: from, sys: [{ hs, tp, from, gamma, spread }] }, null), depth: 5000 });
  const W = of(2, T0, FROM, G, 32), swell = sample(of(1, 13, SWELL, 7, 15), 0, SPLIT, 22, r).list, long = sample(W, 0, SPLIT, 88, r).list, chop = fit(sample(W, SPLIT, TOP, 64, r).list, TILE.chop, 5000);
  const F = { long: [...long, ...swell], chop, ...ripples(12, FROM, 0, r), windFrom: FROM, seed, carry: 18 / KT }, wind = [...long, ...chop], fine = [...F.ripple, ...F.glint];
  const base = wind.map((w) => w.a / Math.sqrt(shape(w.om / 2 / Math.PI, T0))), ripple = fine.map((w) => w.a / Math.sqrt(roughness(12))), one = swell.map((w) => w.a / Math.sqrt(energy(swell) * 16));
  // Set the whole sea to a wind, gust (kt) and shelter, as windAt() gives them.
  F.set = ({ kt, gust, shelter }) => {
    const s = seaFor(kt, gust, shelter); let e = 0; wind.forEach((w, i) => { w.a = base[i] * Math.sqrt(shape(w.om / 2 / Math.PI, s.wper)); e += w.a * w.a / 2; });
    const g = s.whs / 4 / Math.sqrt(e); for (const w of wind) w.a *= g; swell.forEach((w, i) => { w.a = one[i] * s.shs; });
    F.wind = kt / KT; F.hs = s.hs; F.gusty = Math.max(.5, (gust / kt - 1) / .25);                       // gusts.js gives 1.25 times the average as usual
    const gap = Math.sqrt(Math.max(roughness(F.wind) - slope2(F.long) - slope2(chop), .002)); fine.forEach((w, i) => { w.a = ripple[i] * gap; });
    F.heard = { wind: { list: wind, hs: s.whs, per: s.wper }, swell: { list: swell, hs: s.shs, per: s.sper } }; return s;      // the two seas as the sound wants them (listen.js)
  };
  F.set({ kt: 12, gust: 14, shelter: 1 }); return F;
}
// Her course through a session. at: seconds when she comes round. The turn itself isn't drawn: the picture dips to dark and comes back on the new course.
export const COURSES = { 1: [[0, 5]], 2: [[0, 354]], 3: [[0, 354]], 4: [[0, 174]], 5: [[0, 354]], 6: [[0, 354], [470, 174]] };
export const courseAt = (id, t) => COURSES[id].filter(([at]) => t >= at).at(-1)[1];
// Where she is, for the land around her (../js/islands.js): [seconds, latitude, longitude], placed so each prompt fits what is in sight. Straight lines between.
// SIMPLIFIED: ten minutes stand for hours, so the land goes by 15 to 50 times faster than it would. The water and the boat keep real time. She waits at the start while you settle.
const E = -155.93, M = -155.98, off = (lat) => E + (M - E) * Math.max(0, (lat - 20.29) / .31);      // the Channel page's line, ʻUpolu Point to southeast Maui (../js/crossing.js)
const line = (...L) => L.map(([t, lat, lon = off(lat)]) => [t, lat, lon]);
export const TRACKS = { 1: line([120, 19.91, -155.94], [325, 19.935, -155.938], [720, 20.13, -155.92]), 2: line([120, 20.2], [225, 20.268], [720, 20.38]), 3: line([120, 20.34], [720, 20.58]), 4: line([120, 20.58], [620, 20.37], [720, 20.33]), 5: line([120, 20.38], [720, 20.54]), 6: line([120, 20.2], [225, 20.31], [420, 20.58], [470, 20.6], [625, 20.36], [720, 20.2]) };
export function placeAt(id, t) { const L = TRACKS[id]; if (t <= L[0][0]) return { lat: L[0][1], lon: L[0][2] }; const i = L.findIndex(([at]) => at > t); if (i < 0) return { lat: L.at(-1)[1], lon: L.at(-1)[2] }; const a = L[i - 1], b = L[i], u = (t - a[0]) / (b[0] - a[0]); return { lat: a[1] + (b[1] - a[1]) * u, lon: a[2] + (b[2] - a[2]) * u }; }
// The hour of the sky for "In the dark": minutes from sunrise or sunset when she sets off (120 s) and when the session ends (720 s). Today's date, so the moon is the real one.
// SIMPLIFIED: the sky runs 5 to 70 times faster than it would, as the land does. Which sessions are dark, and when, is judgement.
export const HOURS = { 1: ["Sunrise", -80, "Sunrise", 10], 2: ["Sunrise", -80, "Sunrise", 10], 3: ["Sunrise", -80, "Sunrise", 10], 4: ["Sunset", -45, "Sunset", 35], 5: ["Sunrise", -80, "Sunrise", 10], 6: ["Sunrise", -45, "Sunset", 45] };
export function skySpan(id, now) {                                          // [start, end] in ms, for the day it is in Hawaiʻi
  const day = 864e5, hst = 36e5 * 10, dawn = Math.floor((now - hst) / day) * day + hst, E = events(dawn, dawn + day, 20.3, -155.95), at = (what, min) => E.find((e) => e.what === what).t + min * 6e4, [a, m, b, n] = HOURS[id]; return [at(a, m), at(b, n)];
}
export const skyAt = ([a, b], t) => a + (b - a) * Math.min(1, Math.max(0, (t - 120) / 600));
