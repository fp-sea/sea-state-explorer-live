// Where the stars and planets stand, which way the moon's bright side faces, and how faint a star can be seen. Pure functions; ocean.js draws them, skyclock.js has the sun and moon.
// PHYSICS: planets from JPL's approximate orbits for 1800 to 2050 (ssd.jpl.nasa.gov/planets/approx_pos.html, table 1); stars turned from catalog positions to the date, place and minute. Checked against the US Naval Observatory and JPL Horizons (web/tests/heavens.test.mjs).
// SIMPLIFIED: which stars twilight and moonlight hide, and planet brightness (within about a third of a magnitude). For learning, not for navigation.
import { sun, moon } from "./skyclock.js?v=20261231155655";
const R = Math.PI / 180, sin = (d) => Math.sin(d * R), cos = (d) => Math.cos(d * R), days = (t) => t / 864e5 - 10957.5, turn = (x) => ((x % 360) + 360) % 360, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
// Directions in the picture: x east, y up, z south.
export const dir = (el, az) => [cos(el) * sin(az), sin(el), -cos(el) * cos(az)];
export const altaz = (v) => ({ el: Math.asin(Math.max(-1, Math.min(1, v[1]))) / R, az: turn(Math.atan2(v[0], -v[2]) / R) });
export const refract = (el) => el < -1.5 ? 0 : 1 / Math.tan((el + 7.31 / (el + 4.4)) * R) / 60;      // how much the air lifts things, degrees: half a degree at the horizon
// Three rows that turn a catalog direction (J2000, toward RA 0h, RA 6h, north pole) into the picture's. The slow wobble of the Earth's axis since 2000 is included.
export function turnTo(t, la, lo) {
  const n = days(t), T = n / 36525, z = .640616 * T, th = .556753 * T, L = 280.46062 + 360.98564737 * n + lo, c = cos, s = sin;
  const P = [[c(z) * c(th) * c(z) - s(z) * s(z), -s(z) * c(th) * c(z) - c(z) * s(z), -s(th) * c(z)], [c(z) * c(th) * s(z) + s(z) * c(z), -s(z) * c(th) * s(z) + c(z) * c(z), -s(th) * s(z)], [c(z) * s(th), -s(z) * s(th), c(th)]];
  const mix = (a) => [0, 1, 2].map((i) => a[0] * P[0][i] + a[1] * P[1][i] + a[2] * P[2][i]);
  return [mix([-s(L), c(L), 0]), mix([c(L) * c(la), s(L) * c(la), s(la)]), mix([c(L) * s(la), s(L) * s(la), -c(la)])];
}
export const place = (M, v) => M.map((r) => dot(r, v));
export const radec = (ra, dec) => [cos(dec) * cos(ra), cos(dec) * sin(ra), sin(dec)];      // degrees
// a (au), e, tilt, mean longitude, perihelion, node, then the change of each per century
const ORBITS = {
  Mercury: [.38709927, .20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, .00000037, .00001906, -.00594749, 149472.67411175, .16047689, -.12534081],
  Venus: [.72333566, .00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, .0000039, -.00004107, -.0007889, 58517.81538729, .00268329, -.27769418],
  Earth: [1.00000261, .01671123, -.00001531, 100.46457166, 102.93768193, 0, .00000562, -.00004392, -.01294668, 35999.37244981, .32327364, 0],
  Mars: [1.52371034, .0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, .00001847, .00007882, -.00813131, 19140.30268499, .44441088, -.29257343],
  Jupiter: [5.202887, .04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -.00011607, -.00013253, -.00183714, 3034.74612775, .21252668, .20469106],
  Saturn: [9.53667594, .05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -.0012506, -.00050991, .00193609, 1222.49362201, -.41897216, -.28867794],
};
function orbit(name, T) {                                                   // from the sun, J2000 ecliptic, au
  const [a, e, i, L, w, N] = [0, 1, 2, 3, 4, 5].map((k) => ORBITS[name][k] + ORBITS[name][k + 6] * T), M = turn(L - w); let E = M; for (let k = 0; k < 8; k++) E -= (E - e / R * sin(E) - M) / (1 - e * cos(E));
  const x = a * (cos(E) - e), y = a * Math.sqrt(1 - e * e) * sin(E), o = w - N, u = x * cos(o) - y * sin(o), v = x * sin(o) + y * cos(o); return [u * cos(N) - v * sin(N) * cos(i), u * sin(N) + v * cos(N) * cos(i), v * sin(i)];
}
const EPS = 23.43928, equator = ([x, y, z]) => [x, y * cos(EPS) - z * sin(EPS), y * sin(EPS) + z * cos(EPS)], RING = radec(40.589, 83.537);      // Saturn's pole
const BRIGHT = { Mercury: (i) => -.42 + .038 * i - 2.73e-4 * i * i + 2e-6 * i ** 3, Venus: (i) => -4.4 + 9e-4 * i + 2.39e-4 * i * i - 6.5e-7 * i ** 3, Mars: (i) => -1.52 + .016 * i, Jupiter: (i) => -9.4 + .005 * i, Saturn: (i, B) => -8.88 + .044 * i - 2.6 * B + 1.25 * B * B };
export const TINT = { Mercury: [1, .94, .86], Venus: [1, .98, .92], Mars: [1, .62, .40], Jupiter: [1, .94, .82], Saturn: [1, .90, .70] };
export function planets(t, M) {                                             // M from turnTo()
  const T = days(t) / 36525, E = orbit("Earth", T); return Object.keys(BRIGHT).map((name) => {
    const p = orbit(name, T), g = p.map((v, i) => v - E[i]), far = Math.hypot(...g), r = Math.hypot(...p), phase = Math.acos(Math.max(-1, Math.min(1, dot(p, g) / far / r))) / R, q = norm(equator(g)), v = place(M, q);
    return { name, dir: v, ...altaz(v), mag: BRIGHT[name](phase, Math.abs(dot(q, RING))) + 5 * Math.log10(far * r) }; });
}
// The moon's bright side: degrees clockwise from straight up, as you see it.
export function brightSide(s, m) { const M = dir(m.el, m.az), S = dir(s.el, s.az), right = [cos(m.az), 0, sin(m.az)], up = [-sin(m.el) * sin(m.az), cos(m.el), sin(m.el) * cos(m.az)]; return turn(Math.atan2(dot(S, right), dot(S, up)) / R); }
// The faintest star seen overhead (magnitude). Nothing by day; Venus around sunset; everything we carry once the sun is 15 degrees down. A bright moon takes away up to 2. JUDGEMENT, set to the usual descriptions of twilight.
const STEPS = [[2, -6], [0, -4], [-4, -1], [-6, 1.2], [-9, 3], [-12, 4.6], [-15, 6.2]];
export function faintest(sunEl, moonEl, flux) { let v = STEPS.at(-1)[1]; if (sunEl >= STEPS[0][0]) return -9; for (let i = 1; i < STEPS.length; i++) { const [a, p] = STEPS[i - 1], [b, q] = STEPS[i]; if (sunEl > b) { v = p + (q - p) * (sunEl - a) / (b - a); break; } } return v - 2 * Math.sqrt(flux) * Math.min(1, Math.max(0, (moonEl + 1) / 12)) * Math.min(1, Math.max(0, (v - 1) / 3)); }
// Everything the picture needs for one moment and place.
export function heavens(t, la, lo) { const M = turnTo(t, la, lo), s = sun(t, la, lo), m = moon(t, la, lo), seen = (el, az) => dir(el + refract(el), az); return { turn: M, planets: planets(t, M), sun: seen(s.el, s.az), moon: seen(m.el, m.az), sunTrue: dir(s.el, s.az), lit: m.lit, size: m.r * R, limit: faintest(s.el, m.el, m.flux), sunEl: s.el }; }
