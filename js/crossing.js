// A crossing of the ʻAlenuihāhā, step by step: where the boat is, the sea there and then, and how fast she goes. Pure functions; chanpage.js shows it.
// PHYSICS: she steers to hold the line against the current. Her speed is boat.js's pace() in the sea at that place and hour, so waves, wind and current all come from the same models as the map.
// Her wind is the wind over the moving water: the model's wind less the current. Angles off the bow use it too.
// SIMPLIFIED: straight legs; out and back turns at once, with no stop; wind and waves from the nearest model square and hour; leeway only as an estimate for the heading to steer (boat.js); no tacking or waiting; a gust doesn't change her speed as it passes, only, if asked, the sails she carries. She sails across or doesn't go: if anywhere past ʻUpolu Point her sails would give under 4 kt, or the line is within 40 degrees of the wind, the trip stops there. Too little wind means "don't go"; wind too far ahead means tacking, which is not worked out. In the lee south of the point she may motor, at 5 kt less what the waves take. The 4 kt limit is our guess.
import { rebuild, stats } from "./spectrum.js?v=20261231155655"; import { makeField } from "./field.js?v=20261231155655"; import { onCurrent } from "./current.js?v=20261231155655"; import { pace, kept, windAngle, planOf, usual, leeway } from "./boat.js?v=20261231155655"; import { GUSTY } from "./gusts.js?v=20261231155655"; import { cell, parts, fromUV } from "./pacioos.js?v=20261231155655";
export const KT = 1.94384, BOX = { s: 20, n: 20.85, w: -156.25, e: -155.6 }, EVERY = 30;                    // EVERY: minutes between steps shown
const LEGS = [["off the Kohala coast", 20.1, -155.93], ["off ʻUpolu Point", 20.29, -155.93], ["off southeast Maui", 20.6, -155.98]], OPEN = 20.285;      // the turn: about 5 miles off Kīpahulu, 1.5 miles north of MAUI_S, so the channel is crossed and well short of Hāna. OPEN: north of this latitude she is out of the lee and only sails;
// hours: the longest a trip is followed. turn: which point is the far end of an out-and-back trip.
export const ROUTES = { round: { name: "Across the channel and back", pts: [...LEGS, ...LEGS.slice(0, -1).reverse()], turn: 2, hours: 24 }, north: { name: "Kohala coast to southeast Maui", pts: LEGS, hours: 14 }, south: { name: "Southeast Maui to the Kohala coast", pts: [...LEGS].reverse(), hours: 14 } };
export const MAUI_S = 20.574;                                                // the latitude of Maui's southernmost point, from the USGS coastline we draw
const R = Math.PI / 180, NM = 60;
export const leg = (a, b) => { const y = (b[1] - a[1]) * NM, x = (b[2] - a[2]) * NM * Math.cos((a[1] + b[1]) / 2 * R); return { nm: Math.hypot(x, y), deg: (Math.atan2(x, y) / R + 360) % 360 }; };
export const long = (pts) => pts.slice(1).reduce((s, p, i) => s + leg(pts[i], p).nm, 0);
export function at(pts, d) { let i = 0, l = leg(pts[0], pts[1]); while (i < pts.length - 2 && d > l.nm) { d -= l.nm; i++; l = leg(pts[i], pts[i + 1]); } const f = Math.min(1, d / l.nm); return { lat: pts[i][1] + f * (pts[i + 1][1] - pts[i][1]), lon: pts[i][2] + f * (pts[i + 1][2] - pts[i][2]), deg: l.deg }; }
const near = (L, t) => { const g = L.length ? L.reduce((a, b) => Math.abs(b.time - t) < Math.abs(a.time - t) ? b : a) : null; return g && Math.abs(g.time - t) <= 3.1 * 36e5 ? g : null; };
// The sea at one place and time from the hourly grids, with the current in it.
export function seaAt(axes, D, lat, lon, t) {
  const W = near(D.waves, t), U = near(D.wind, t), C = near(D.current, t), c = W ? cell(W, W.v.h, lon, lat) : -1; if (c < 0) return null; const k = U ? cell(U, U.v.u, lon, lat) : -1, q = C ? cell(C, C.v.u, lon, lat) : -1;
  const p = parts(W, c, k >= 0 ? fromUV(U.v.u[k], U.v.v[k]) : null, lat, lon); if (!p) return null; const cur = q >= 0 ? fromUV(C.v.u[q], C.v.v[q]) : { speed: 0, to: 0, none: true }, still = { ...rebuild(axes, p, new Date(t)), guessed: p.guessed }, extra = (n, f) => k >= 0 && U.v[n] ? U.v[n][k] * f : null;
  return { spec: { ...(cur.speed > .02 ? { ...onCurrent(still, cur.speed, cur.to), calm: still } : still), made: { p, cur } }, cur, gust: extra("g", KT), rain: extra("r", 3600) };
}
// Course through the water and speed over the ground that hold a line. go(deg): her speed through the water, kt, on that course. Under sail her bow points a little closer to the wind than this: see steer in cross().
export function hold(line, cur, go) {
  let deg = line, v = go(deg); const a = (cur.to - line) * R, x = cur.speed * KT * Math.sin(a), y = cur.speed * KT * Math.cos(a);
  for (let i = 0; i < 3; i++) { if (Math.abs(x) >= v) return null; deg = (line - Math.asin(x / v) / R + 360) % 360; v = go(deg); } return { deg, kt: v, over: v * Math.cos((deg - line) * R) + y };
}
// The wind a boat sails in: over the water, not over the ground.
export function overWater(F, cur) { const v = [F.wind * Math.sin((F.windFrom + 180) * R) - cur.speed * Math.sin(cur.to * R), F.wind * Math.cos((F.windFrom + 180) * R) - cur.speed * Math.cos(cur.to * R)]; return { ...F, wind: Math.hypot(...v), windFrom: (Math.atan2(v[0], v[1]) / R + 540) % 360 }; }
export const SLOW = 4, ENGINE = 5; const motors = (F, B, deg) => Math.abs(windAngle(deg, F.windFrom)) < 40 || pace(F, B, deg) < SLOW, speed = (F, B, deg, plan) => motors(F, B, deg) ? ENGINE * kept(F, B, deg, ENGINE) : pace(F, B, deg, plan);
// The sails she carries: for the average wind, or reefed for the gusts (at least the sails for the average). No gust in the forecast: 1.25 times the wind, as the buoys read. Winds in kt.
export const sailsFor = (B, kt, gust, by = "wind") => planOf(B, by === "gusts" ? Math.max(kt, gust ?? kt * GUSTY) : kt);
export function cross(axes, D, boat, route, t0, by = "wind") {
  const { pts, turn, hours } = ROUTES[route], all = long(pts), far = turn ? long(pts.slice(0, turn + 1)) : null, steps = []; let d = 0, log = 0, t = t0, s = null, F = null, turned = null;      // far: miles to the turn, where a step always ends so both legs start on their own heading
  while (t - t0 <= hours * 36e5) {
    const p = at(pts, d === far ? d + 1e-6 : d), back = far !== null && d >= far; if (back && turned === null) turned = t; if (!near(D.waves, t)) return { steps, turned, why: far === null ? "The forecast ends before she arrives." : "The forecast ends before she is home." }; s = seaAt(axes, D, p.lat, p.lon, t); if (!s) return { steps, turned, why: "The wave model has no value on part of this line." }; F = overWater(makeField(s.spec, { seed: 7 }), s.cur);
    const kn = F.wind * KT, puff = s.gust === null ? null : s.gust * kn / Math.max(.1, s.spec.wind * KT), plan = sailsFor(boat, kn, puff, by), h = hold(p.deg, s.cur, (deg) => speed(F, boat, deg, plan)); if (!h || h.over < .7) return { steps, turned, why: "She can't make headway here." };
    const z = stats(s.spec), wind = s.spec.wind * KT, off = windAngle(h.deg, F.windFrom), motor = motors(F, boat, h.deg), slip = motor ? 0 : leeway(boat, off); steps.push({ slip, steer: (h.deg + Math.sign(off) * slip + 360) % 360, bow: Math.abs(off) - slip, t, d, log, back, ...p, line: p.deg, ...h, ahead: Math.abs(off) < 40, flat: motor ? ENGINE : usual(boat, kn, off, plan), plan: motor ? null : plan, brace: by === "gusts" && !motor ? Math.max(kn, puff ?? kn * GUSTY) / KT : null, hs: z.hs, tp: z.tp, wind, from: s.spec.windFrom, off, motor, cur: s.cur, gust: s.gust, rain: s.rain, spec: s.spec, guessed: !!s.spec.guessed });
    if (motor && p.lat >= OPEN) return { steps, turned, dont: steps.at(-1), why: Math.abs(off) < 40 ? "Wind too far ahead: she would have to tack, which isn't worked out here." : "Not enough wind: don't go." };
    if (d >= all - 1e-6) return { steps, turned, nm: all, hours: (t - t0) / 36e5 }; const mark = far !== null && d < far ? far : all, dt = Math.min(EVERY / 60, (mark - d) / h.over); d = Math.min(mark, d + h.over * dt); if (mark - d < 1e-6) d = mark; log += h.kt * dt; t += dt * 36e5;
  }
  return { steps, turned, why: `Not ${far === null ? "across" : "home"} after ${hours} hours.` };
}
// One part of a trip in figures: miles over the ground (nm) and through the water (log), how long, the highest waves, strongest wind and gust, and hours under engine.
export function sum(S, end = S.at(-1)?.t) {
  const max = (k) => S.reduce((a, b) => (b[k] ?? 0) > (a[k] ?? 0) ? b : a), hrs = (f) => S.reduce((h, s, i) => { const to = S[i + 1]?.t ?? end; return h + (f(s) ? (to - s.t) / 36e5 : 0); }, 0);
  const aside = S.reduce((m, s, i) => m + ((S[i + 1]?.log ?? s.log) - s.log) * Math.sin(s.slip * R), 0);      // miles she would end up downwind if she steered her course and forgot leeway
  return S.length ? { aside, slip: hrs(() => true) ? S.reduce((m, s, i) => m + s.slip * ((S[i + 1]?.t ?? end) - s.t), 0) / (end - S[0].t) : 0, nm: S.at(-1).d - S[0].d, log: S.at(-1).log - S[0].log, hours: (end - S[0].t) / 36e5, hs: max("hs"), wind: max("wind"), gust: S.some((s) => s.gust) ? max("gust") : null, motor: hrs((s) => s.motor) } : null;
}
// When she draws level with Maui's southernmost point on the way over (or leaves it, southbound): the time, or null if she never does. The step at the turn is marked back, but she reaches it on the way over.
export function level(S) { for (let i = 1; i < S.length && !S[i - 1].back; i++) { const a = S[i - 1], b = S[i]; if ((a.lat < MAUI_S) !== (b.lat < MAUI_S)) return a.t + (b.t - a.t) * (MAUI_S - a.lat) / (b.lat - a.lat); } return null; }
// Split a trip at the turn, which counts in both parts. back is null for a one-way trip, or when she never got that far.
export const halves = (r) => { const out = r.steps.filter((s) => !s.back || s.t === r.turned), home = r.steps.filter((s) => s.back); return { out: sum(out, r.turned ?? undefined), back: sum(home) }; };
// The biggest hour's change in wave height along the way: often where she leaves or finds shelter.
export function jump(steps) { let b = null; const n = 60 / EVERY; for (let i = 0; i + n < steps.length; i++) { const v = steps[i + n].hs - steps[i].hs; if (!b || Math.abs(v) > Math.abs(b.by)) b = { by: v, a: steps[i], b: steps[i + n] }; } return b; }
const thin = (c) => ({ hours: c.hours, dont: c.dont, steps: c.steps.map(({ t, wind, gust, plan }) => ({ t, wind, gust, plan })) });      // what spread() needs, without the waves
// The same crossing leaving every few hours. Calls tell(row, i) as each is worked out and lets the page breathe between them.
export const LEAVE = { every: 3, over: 48 };
export async function leaving(axes, D, boat, route, t0, end, tell, stopped = () => false, by = "wind") {
  for (let h = 0, i = 0; h <= LEAVE.over; h += LEAVE.every, i++) { const t = t0 + h * 36e5; if (t > end) return; await new Promise((r) => setTimeout(r)); if (stopped()) return; const c = cross(axes, D, boat, route, t, by), S = c.steps, h2 = halves(c), all = sum(S); tell({ t, dont: c.dont, why: S.length ? c.why : c.why || "No forecast", hours: c.hours, hs: all?.hs.hs ?? null, wind: all?.wind.wind ?? null, log: all?.log ?? null, out: h2.out?.hs.hs ?? null, back: h2.back?.hs.hs ?? null, steps: S, thin: thin(c) }, i); }
}
// The same crossing through several forecasts of the wind: how far they disagree. The first trip is the main forecast; band is the lowest and highest wind at each of its steps.
export function spread(trips) {
  const T = trips.filter((r) => r.steps.length), home = T.filter((r) => r.hours), range = (L) => L.length ? [Math.min(...L), Math.max(...L)] : null, top = (r, k) => Math.max(...r.steps.map((s) => s[k] ?? 0));
  const near = (S, t) => { if (t > S.at(-1).t) return null; const i = Math.max(1, S.findIndex((s) => s.t >= t)), a = S[i - 1], b = S[i] ?? a, u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0; return a.wind + (b.wind - a.wind) * u; };
  return { n: T.length, stops: T.filter((r) => r.dont).length, hours: range(home.map((r) => r.hours)), wind: range(T.map((r) => top(r, "wind"))), gust: T.every((r) => r.steps.some((s) => s.gust)) ? range(T.map((r) => top(r, "gust"))) : null, plans: T.map((r) => Math.max(0, ...r.steps.map((s) => s.plan ?? 0))), band: (T[0]?.steps ?? []).map((s) => ({ t: s.t, r: range(T.map((r) => near(r.steps, s.t)).filter((v) => v !== null)) })) };
}
// Each leaving time again through the other forecasts of the wind. winds: one list of grids for each forecast. rows: from leaving(). until: where those forecasts end; a trip that runs past it is left out (null).
export async function leavingSure(axes, D, winds, boat, route, rows, until, tell, stopped = () => false, by = "wind") {
  for (const r of rows) { const trips = [r.thin]; let short = !r.thin?.steps.length || (!r.hours && !r.dont);
    for (const wind of winds) { if (short) break; await new Promise((f) => setTimeout(f)); if (stopped()) return; const c = cross(axes, { ...D, wind }, boat, route, r.t, by); if (!c.steps.length || c.steps.at(-1).t > until) short = true; else trips.push(thin(c)); }
    tell(r, short ? null : { ...spread(trips), fails: trips.filter((x) => !x.hours).length }); }
}

// Rounding ʻUpolu Point: wind, gusts and waves mile by mile on each side of it, at the hour she passes. x: miles from the spot off the point, minus on the sheltered Kohala side, plus on the channel side.
// The same sea as the steps above, read every mile, so nothing here is finer than the models: squares of about 1.5 miles for NOAA's wind and 3 for the waves.
export const AROUND = 11;
export function rounding(axes, D, r, route, boat, by = "wind") {
  const { pts } = ROUTES[route], S = r.steps, out = [];
  pts.forEach((p, i) => { if (!p[0].includes("Upolu")) return; const d0 = long(pts.slice(0, i + 1)), north = pts[i + 1][1] > p[1], L = [];
    for (let k = -AROUND; k <= AROUND; k++) { const d = d0 + k; if (d < 0 || d > S.at(-1).d) continue; const j = Math.max(1, S.findIndex((s) => s.d >= d)), a = S[j - 1], b = S[j]; if (!b) continue;
      const t = a.t + (b.t - a.t) * (b.d > a.d ? (d - a.d) / (b.d - a.d) : 0), q = at(pts, d), s = seaAt(axes, D, q.lat, q.lon, t); if (!s) continue;
      const wind = s.spec.wind * KT, kn = overWater({ wind: s.spec.wind, windFrom: s.spec.windFrom }, s.cur).wind * KT, puff = s.gust === null ? null : s.gust * kn / Math.max(.1, wind); L.push({ x: north ? k : -k, t, hs: stats(s.spec).hs, wind, from: s.spec.windFrom, gust: s.gust, cur: s.cur, plan: sailsFor(boat, kn, puff, by) }); }
    if (L.length > 3) out.push({ north, list: L }); });
  return out;
}
// The sharpest change of wind over a few miles, in the order she meets it.
export function sharpest(L, miles = 3) { let b = null; for (let i = 0; i + miles < L.length; i++) { const v = L[i + miles].wind - L[i].wind; if (!b || Math.abs(v) > Math.abs(b.by)) b = { by: v, a: L[i], b: L[i + miles] }; } return b; }
