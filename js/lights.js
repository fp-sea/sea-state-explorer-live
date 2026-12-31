// Moving lights: the sessions, how the lights turn, and which session comes next. Pure functions; lightspage.js draws them.
// SIMPLIFIED from a clinic's method (Bonne 2013: lights at 20 to 40 degrees a second, sideways, then at a slant, then up and down, then with head movements) and from stepped doses
// (Zhang 2026: 60, 120, then 180 seconds). OUR CHOICES, not tested: the exact order, the changes of direction, the swell pattern, and doing it at home on a screen.
const D2R = Math.PI / 180, BLOCK = 20, EASE = 2, SWELL = 10;        // seconds each way, to start or stop, and per roll of the swell pattern
export const STEPS = [
  { name: "Sideways", secs: 60, speed: 20, way: "side" }, { name: "Sideways, longer", secs: 120, speed: 20, way: "side" }, { name: "Sideways, full length", secs: 180, speed: 20, way: "side" },
  { name: "At a slant", secs: 180, speed: 20, way: "slant" }, { name: "Up and down", secs: 180, speed: 20, way: "up" }, { name: "All directions, faster", secs: 180, speed: 30, way: "all" },
  { name: "Like a swell", secs: 180, speed: 30, way: "swell" }, { name: "All directions, fastest", secs: 180, speed: 40, way: "all" },
  { name: "Sideways, turning your head", secs: 120, speed: 20, way: "side", head: true }, { name: "Like a swell, turning your head", secs: 180, speed: 30, way: "swell", head: true } ];
const TURN = { side: [0], slant: [45, 135], up: [90], all: [0, 90, 45, 135] };                 // which way the lights drift, degrees from level
// Turning rate of the field of lights at time t, degrees a second about [right, up, toward you].
export function turning(s, t) {
  if (t <= 0 || t >= s.secs) return [0, 0, 0]; const ends = Math.min(1, t / EASE, (s.secs - t) / EASE);
  if (s.way === "swell") { const a = (20 + 50 * Math.sin(2 * Math.PI * t / 47)) * D2R, v = s.speed * ends * Math.sin(2 * Math.PI * t / SWELL); return [v * Math.sin(a) * .95, v * Math.cos(a) * .95, v * .3]; }
  const k = Math.floor(t / BLOCK), u = t - k * BLOCK, ways = TURN[s.way], a = ways[(k >> 1) % ways.length] * D2R, v = s.speed * (k % 2 ? -1 : 1) * Math.min(ends, u / EASE, (BLOCK - u) / EASE);
  return [v * Math.sin(a), v * Math.cos(a), 0];
}
// Head cue: slowly left, then right, three seconds each. Empty for sessions with the head still.
export const headCue = (s, t) => !s.head || t < 6 || t > s.secs - 4 ? "" : Math.floor(t / 3) % 2 ? "Head slowly right" : "Head slowly left";
// Lights spread evenly over a sphere around you, each with its own size.
export function lights(n) { const p = []; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963 + Math.sin(i * 12.9898) * .5; p.push([r * Math.cos(a), y, r * Math.sin(a), .6 + .4 * Math.abs(Math.sin(i * 78.233))]); } return p; }
// Turn every light by rate w (degrees a second) for dt seconds.
export function spin(P, w, dt) { const g = Math.hypot(...w); if (!g) return; const a = g * dt * D2R, [x, y, z] = w.map((v) => v / g), c = Math.cos(a), s = Math.sin(a), k = 1 - c;
  for (const p of P) { const [X, Y, Z] = p, d = (x * X + y * Y + z * Z) * k; p[0] = X * c + (y * Z - z * Y) * s + x * d; p[1] = Y * c + (z * X - x * Z) * s + y * d; p[2] = Z * c + (x * Y - y * X) * s + z * d; } }
// How much of your view a screen fills, degrees: its width and your distance in the same units.
export const fills = (width, away) => 2 * Math.atan(width / 2 / away) / D2R;
// What next. log: [{ day, step, secs, felt }], felt 0 fine, 1 a little off, 2 queasy. Fine and finished: move on. A little off, or stopped early: the same again. Queasy: one back.
export const day = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function next(log) { const l = log.at(-1); if (!l) return 0; const s = l.felt === 2 ? l.step - 1 : l.felt === 0 && l.secs >= STEPS[l.step].secs - 1 ? l.step + 1 : l.step; return Math.max(0, Math.min(STEPS.length - 1, s)); }
export const doneToday = (log, now) => log.at(-1)?.day === day(now);
