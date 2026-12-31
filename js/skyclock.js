// Where the sun and moon are at a place and time, and the light they give. Pure functions; ocean.js draws it.
// PHYSICS: positions from the usual short almanac formulas. Rises and sets checked against the US Naval Observatory: sun within 2 minutes, moon within 4 (web/tests/sky.test.mjs). FOR LOOKS: brightness and colours.
// SIMPLIFIED: flat horizon, no haze or cloud from the forecast; stars, planets and the moon's face are in heavens.js.
const R = Math.PI / 180, sin = (d) => Math.sin(d * R), cos = (d) => Math.cos(d * R), turn = (x) => ((x % 360) + 360) % 360;
const days = (t) => t / 864e5 - 10957.5;                                    // from noon UTC, 1 January 2000
function altaz(lon, bt, t, la, lo) {                                        // ecliptic position to height and bearing
  const n = days(t), e = 23.439 - 4e-7 * n, y = sin(lon) * cos(e) * cos(bt) - sin(bt) * sin(e), x = cos(lon) * cos(bt), ra = Math.atan2(y, x) / R, de = Math.asin(sin(bt) * cos(e) + cos(bt) * sin(e) * sin(lon)) / R, H = turn(280.46062 + 360.98564737 * n + lo) - ra;
  return { el: Math.asin(sin(la) * sin(de) + cos(la) * cos(de) * cos(H)) / R, az: turn(Math.atan2(-cos(de) * sin(H), sin(de) * cos(la) - cos(de) * cos(H) * sin(la)) / R) };
}
const sunLon = (t) => { const n = days(t), g = 357.528 + .9856003 * n; return 280.46 + .9856474 * n + 1.915 * sin(g) + .02 * sin(2 * g); };
export const sun = (t, la, lo) => altaz(sunLon(t), 0, t, la, lo);
// Seen from a spot on the Earth instead of its center, the moon stands up to a degree lower.
const near = (p, up) => Math.atan2(sin(p.el) - sin(up), cos(p.el)) / R;
export function moon(t, la, lo) {
  const T = days(t) / 36525, L = 218.32 + 481267.881 * T + 6.29 * sin(135 + 477198.87 * T) - 1.27 * sin(259.3 - 413335.36 * T) + .66 * sin(235.7 + 890534.22 * T) + .21 * sin(269.9 + 954397.74 * T) - .19 * sin(357.5 + 35999.05 * T) - .11 * sin(186.5 + 966404.03 * T);
  const par = .9508 + .0518 * cos(135 + 477198.87 * T) + .0095 * cos(259.3 - 413335.36 * T) + .0078 * cos(235.7 + 890534.22 * T) + .0028 * cos(269.9 + 954397.74 * T);      // how far it shifts, from its distance
  const B = 5.13 * sin(93.3 + 483202.02 * T) + .28 * sin(228.2 + 960400.89 * T) - .28 * sin(318.3 + 6003.15 * T) - .17 * sin(217.6 - 407332.21 * T), p = altaz(L, B, t, la, lo), c = cos(B) * cos(L - sunLon(t)), full = 180 - Math.acos(c) / R;   // full: 0 at full moon, 180 at new
  return { az: p.az, high: p.el, el: near(p, par), lit: (1 - c) / 2, r: .2725 * par, flux: 10 ** (-.4 * (.026 * full + 4e-9 * full ** 4)) };      // el allows for how close the moon is; high doesn't
}
export function events(t0, t1, la, lo) {                                    // rises and sets between two times, to the minute
  const out = []; for (const [name, f] of [["Sun", (t) => sun(t, la, lo).el + .833], ["Moon", (t) => moon(t, la, lo).high - .125]]) { let a = f(t0); for (let t = t0; t < t1; t += 6e5) { const u = Math.min(t1, t + 6e5), b = f(u); if (a < 0 !== b < 0) { const x = t + (u - t) * a / (a - b); out.push({ t: Math.round(x / 6e4) * 6e4, what: `${name}${b >= 0 ? "rise" : "set"}` }); } a = b; } } return out.sort((a, b) => a.t - b.t);
}
const ease = (a, b, x) => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
// The light for the picture, mixed from ocean.js's day, dusk and night. The sun hands over to the moon 7 degrees below the horizon.
export function light(t, la, lo, L) {
  const s = sun(t, la, lo), m = moon(t, la, lo), dark = ease(-1, -11, s.el), warm = ease(24, 5, s.el), moonUp = s.el < -7, up = ease(-1, 6, m.el) * Math.sqrt(m.flux), mix = (a, b, f) => a.map((x, i) => x + (b[i] - x) * f), at = (k) => mix(mix(L.day[k], L.dusk[k], warm), L.night[k], dark), num = (k) => at2(L.day[k] ?? 3.6, L.dusk[k] ?? 3.6, L.night[k] ?? 3.6), at2 = (a, b, c) => { const d = a + (b - a) * warm; return d + (c - d) * dark; };
  const dim = 1 - dark * .45 * (1 - up); return { el: moonUp ? m.el : s.el, az: moonUp ? m.az : s.az, col: moonUp ? L.night.col.map((c) => c * up * ease(-7, -11, s.el)) : mix(L.day.col, L.dusk.col, warm).map((c) => c * ease(-7, 1, s.el)), zen: at("zen").map((c) => c * dim), hor: at("hor").map((c) => c * dim), cloud: at("cloud").map((c) => c * dim), deep: at("deep"), scat: at("scat"), night: dark, cover: num("cover"), fall: num("fall"), sun: s, moon: m, t, la, lo };
}
// The moment the Night button shows: this one if it is fully dark, else when the sun is lowest in the next 24 hours. Null where the sun hardly sets.
export function nightOf(t, la, lo) {
  const up = (x) => sun(x, la, lo).el; if (up(t) < -18) return t; let best = t; for (let x = t; x <= t + 864e5; x += 6e5) if (up(x) < up(best)) best = x; return up(best) < -6 ? best : null;
}
