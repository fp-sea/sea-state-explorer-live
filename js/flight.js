// Camera flights for recording and for looking round: smooth paths around the boat (or the buoy). Pure functions; ocean.js looks through them, film.js records them. FOR LOOKS.
// COPIED FROM: sail-physics-explorer src/scene/tours.ts@d1c025a (the ideas, not the code: swinging round the boat, shots with a pause and a flight, adding the view on screen. New here: a flight glides through a
// shot that has no pause instead of stopping, low flights stay above the waves, and orbits close on themselves so they loop).
// A key is a place for the camera: around = seen from outside; deck = from the helm. Bearings are degrees off the bow, positive to windward. Lengths are boat lengths for r, metres for heights.
//   around: { az, r, h, up, fov }   up: height looked at;   deck: { yaw, pitch, fov }
// hold: seconds it stays; move: seconds to the next. A whole flight is stretched or squeezed to the length asked for.
const D = Math.PI / 180, around = (az, r, h, move, hold = 0, up = 4, fov = 50) => ({ az, r, h, up, fov, move, hold }), deck = (yaw, move, hold = 0, pitch = -4, fov = 62) => ({ deck: true, yaw, pitch, fov, move, hold });
// low: metres above the wave tops' usual level, so a small sea and a gale both clear the camera
export const FLIGHTS = {
  still: { name: "As framed now", note: "The camera stays as you set it. Drag the picture first.", secs: 10, loop: true },
  zoom: { name: "Slow zoom", note: "Your own view, moving in slowly.", secs: 10 },
  orbit: { name: "Once round", note: "One circle, close to the water.", secs: 18, loop: true, even: true, keys: [0, 60, 120, 180, 240, 300, 360].map((a) => around(100 - a, 2.4, 3, 1)) },
  flyby: { name: "Fly-by", note: "From astern, up her lee side, across the bow, then high to windward.", secs: 18, keys: [around(-165, 4.6, 2, 3), around(-100, 2.1, 1.2, 3), around(-25, 2.2, 2, 3), around(60, 2.7, 9, 3, 0, 5), around(110, 4.2, 26, 0, 0, 2)] },
  waves: { name: "Over the wave tops", note: "Low and fast toward the boat, then past her into the seas.", secs: 15, up: true, keys: [{ ...around(180, 13, 1.6, 4, 0, 3, 58) }, { ...around(168, 5, 1.2, 3, 0, 4, 58) }, { ...around(100, 1.9, 1.5, 3, 0, 4, 58) }, { ...around(30, 4, 5, 0, 0, 2, 58) }] },
  rise: { name: "Up and away", note: "From the water to high above, to see the pattern of the sea.", secs: 14, keys: [around(-120, 2, .8, 6, 1), around(-150, 4.2, 22, 5), around(-172, 9, 78, 0, 1, 0, 46)] },
  deck: { name: "Round the deck", note: "From the helm: ahead, to windward, astern, to leeward.", secs: 20, boat: true, keys: [deck(0, 3, 1), deck(70, 2, 1), deck(140, 2), deck(210, 2), deck(290, 2, 1), deck(360, 0, 1)] },
  // Scenes: slower and longer, each showing one thing about the boat or the sea. log: far and near are blended by ratio, so a long approach closes in evenly.
  sky: { name: "Down from the sky", scene: true, log: true, note: "Starts high, with the whole pattern of the sea and the horizon, then glides down to her side.", secs: 25, keys: [around(158, 15, 100, 9, 1, 52, 56), around(130, 6.5, 27, 8, 0, 13, 50), around(100, 2.7, 3.2, 0, 1.5, 4.5, 44)] },
  away: { name: "Small on a big sea", scene: true, log: true, note: "Starts close to her, then draws slowly back until she is a speck among the waves.", secs: 25, keys: [around(-65, 1.9, 2.2, 7, 1.5, 4.5, 44), around(-88, 6, 9, 9, 0, 4, 44), around(-112, 15, 48, 0, 1.5, 14, 48)] },
  beside: { name: "Sailing alongside", scene: true, note: "Keeps pace with her, close to the water, drifting from her quarter to her bow.", secs: 25, keys: [around(-142, 2.9, 2, 8, .5, 4, 42), around(-98, 2.4, 1.6, 8, 0, 4, 42), around(-48, 2.9, 2.4, 0, .5, 4, 42)] },
  past: { name: "She sails past", scene: true, boat: true, past: true, note: "The camera stays put on the water and turns to follow her as she sails by.", secs: 20 },
  lens: { name: "Through a long lens", scene: true, note: "From far off with a narrow view, so the waves stack up around her and show their size.", secs: 20, keys: [around(-28, 13, 6, 8, .5, 4, 13), around(-52, 12, 5, 0, .5, 4, 12)] },
  mast: { name: "Up over the masthead", scene: true, boat: true, note: "Rises from the water astern to above the mast, and looks out over the seas ahead.", secs: 22, keys: [{ ...around(166, 2.3, 1.6, 6, 1, 5, 50), look: [0, 0, 5] }, { ...around(170, 2.2, 13, 7, 0, 5, 54), look: [8, 0, 6] }, { ...around(177, 2.5, 24, 0, 2, 5, 58), look: [24, 0, 4] }] },
  glance: { hide: true, boat: true, secs: 9, keys: [deck(-12, 8, 0, -3, 58), deck(38, 0, 0, -3, 58)] },
  short: { name: "Short film", scene: true, boat: true, cut: true, note: "Five of these shots, cut together like a film: the sky, sailing past, on deck, the long lens, then away.", secs: 45, cuts: [["sky", 11, 0, .46], ["past", 9, .27, .73], ["glance", 8, 0, 1], ["lens", 7, .1, .5], ["away", 11, .45, 1]] },
  tour: { name: "Grand tour", note: "On deck, astern, down her lee side, over the bow, then up high.", secs: 36, keys: [deck(0, 2, 2), deck(75, 3, 1), around(172, 1.9, 4, 3.5, 0, 5, 56), around(-120, 2.3, 1, 4), around(-35, 2.3, 1.2, 4, .8), around(55, 2.8, 6, 4), around(130, 5, 34, 4, 0, 1), around(172, 9, 80, 0, 2, 0, 46)] },
};
const ease = (k) => k * k * k * (10 - 15 * k + 6 * k * k);                  // starts and stops gently
export const lasts = (keys) => keys.reduce((s, k, i) => s + (k.hold || 0) + (i < keys.length - 1 ? Math.max(.2, k.move || 0) : 0), 0);

// Where a key puts the camera, as numbers that can be blended: bearing round the boat (radians), distance (m), height, the point looked at (x east, y up, z south), log of the field of view.
// S: { heading, side (+1 wind to starboard, -1 to port), size (m), sea (significant height, m), seat ([x, y, z] of the helm, or null), wide (0.6 to 1.8: picture shape) }. The boat is at 0, 0.
export function place(k, S) {
  if (k.deck && S.seat) { const b = (S.heading + k.yaw * (k.own ? 1 : S.side)) * D, p = (k.pitch || 0) * D, [x, y, z] = S.seat, R = 30; return [Math.atan2(x, -z), Math.hypot(x, z), y, x + R * Math.sin(b), y + R * Math.tan(p), z - R * Math.cos(b), Math.log(k.fov)]; }
  if (k.deck) return place(around(180 - k.yaw, 2.2, 2, 0), S);              // no boat: look on from outside
  const b = (S.heading + k.az * (k.own ? 1 : S.side)) * D, back = !k.own && S.wide < 1 ? 1.45 : 1, h = k.own ? k.h : k.h + (k.h < 12 ? .75 * S.sea : 0); let look = [0, k.up || 0, 0];
  if (k.look) { const h0 = S.heading * D, c = Math.cos(h0), s = Math.sin(h0), [f, r, u] = k.look; look = [f * s + r * c, u, -f * c + r * s]; }      // ahead, to starboard, up
  return [b, k.r * (k.own ? 1 : S.size * back), h, ...look, Math.log(k.fov || 50)];
}
// The current view as a key of its own, so a tour can fly to it. eye and dir are the camera's place and gaze; fov in degrees.
export function capture({ eye, dir, fov, heading, seat }) {
  const own = true, bear = (x, z) => Math.atan2(x, -z) / D, off = (b) => ((b - heading + 540) % 360 + 360) % 360 - 180; if (seat) return { own, deck: true, yaw: off(bear(dir[0], dir[2])), pitch: Math.asin(dir[1]) / D, fov, hold: 2, move: 3 };
  const r = Math.hypot(eye[0], eye[2]), R = Math.max(15, r), at = eye.map((v, i) => v + dir[i] * R), h = heading * D; return { own, az: off(bear(eye[0], eye[2])), r, h: eye[1], look: [at[0] * Math.sin(h) - at[2] * Math.cos(h), at[0] * Math.cos(h) + at[2] * Math.sin(h), at[1]], fov, hold: 2, move: 3 };
}
// A flight ready to fly. at(u, S), u from 0 to 1, gives { eye, look, fov }. Which way round to go is settled once, at the start, so a rolling boat can't flip it.
export function flight(keys, S0, even = false, log = false) {
  if (!keys?.length) return null; const T = []; let t = 0; for (const [i, k] of keys.entries()) { const a = t, b = a + (k.hold || 0); T.push([a, b]); t = b + (i < keys.length - 1 ? Math.max(.2, k.move || 0) : 0); } const total = t || 1, turns = []; let was = null;
  for (const k of keys) { const v = place(k, S0)[0]; turns.push(was === null ? 0 : Math.round((was - v) / (2 * Math.PI))); was = v + turns.at(-1) * 2 * Math.PI; }
  // The orbit's bearings run on past a full circle on purpose, so they are not unwound.
  const spots = (S) => keys.map((k, i) => { const v = place(k, S); if (!even) v[0] += turns[i] * 2 * Math.PI; if (log) { v[1] = Math.log(v[1]); v[2] = Math.log(Math.max(.5, v[2])); } return v; });
  return { seconds: total, at(u, S) {
    const now = Math.min(1, Math.max(0, u)) * total, V = spots(S); let i = 0, over = 0; while (i < keys.length - 1 && now >= T[i + 1][0]) i++; let v = V[i];
    if (i < keys.length - 1 && now > T[i][1]) {
      const a = T[i][1], b = T[i + 1][0], L = b - a, k = (now - a) / L, stops = (j) => !even && (j === 0 || j === keys.length - 1 || T[j][1] > T[j][0]), slope = (j, c) => { if (stops(j)) return 0; const p = Math.max(0, j - 1), n = Math.min(keys.length - 1, j + 1); return (V[n][c] - V[p][c]) / (T[n][0] - T[p][1]); };
      if (S.seat && !keys[i].deck !== !keys[i + 1].deck) over = 2.6 * Math.sin(Math.PI * k) ** 2; const both = stops(i) && stops(i + 1), k2 = k * k, k3 = k2 * k; v = v.map((x, c) => { const y = V[i + 1][c]; return both ? x + (y - x) * ease(k) : (2 * k3 - 3 * k2 + 1) * x + (k3 - 2 * k2 + k) * L * slope(i, c) + (3 * k2 - 2 * k3) * y + (k3 - k2) * L * slope(i + 1, c); });
    }
    if (log) { v = [...v]; v[1] = Math.exp(v[1]); v[2] = Math.exp(v[2]); }
    if (over) v[2] += over;                                             // stepping off or on to the deck: up over the cabin and rails, not through them
    const r = Math.max(.3, v[1]), eye = [r * Math.sin(v[0]), v[2], -r * Math.cos(v[0])], look = v.slice(3, 6); if (Math.hypot(...look.map((q, c) => q - eye[c])) < 1) look[1] = eye[1] - 1; return { eye, look, fov: Math.exp(v[6]) };
  } };
}
// The camera stands still on the sea while she sails past on its windward side. S.go: metres she sails in the whole flight. ahead: how far ahead of her the camera is now, m; left out, it is worked out from u.
export function passing(u, S, ahead = S.go * (.52 - u)) { const h = S.heading * D, off = -S.side * 1.95 * S.size * (S.wide < 1 ? 1.45 : 1), eye = [ahead * Math.sin(h) + off * Math.cos(h), 1.7 + .75 * S.sea, -ahead * Math.cos(h) + off * Math.sin(h)], far = Math.hypot(eye[0], eye[2]); return { eye, look: [0, 5, 0], fov: Math.max(12, 2 * Math.atan(9.5 / far) / D) }; }
// Which shot of a cut film is on at u, and how far into it: [index, u within that flight]. only: a shot to stay with, running on before its start or past its end, for blending two.
export function shotAt(cuts, u, only = null) { const all = cuts.reduce((s, c) => s + c[1], 0); let t = Math.min(1, Math.max(0, u)) * all, i = 0; while (only === null ? i < cuts.length - 1 && t >= cuts[i][1] : i < only) t -= cuts[i++][1]; const [, n, a, b] = cuts[i]; return [i, Math.min(1, Math.max(0, a + (b - a) * t / n))]; }
// Where the shots of a cut film meet, as shares of it, and how long one melts into the next, in seconds, for a film of so many seconds: 2 s at its own length, never more than a third of the shortest shot.
export function joins(F, secs) { const all = F.cuts.reduce((s, c) => s + c[1], 0); let t = 0; return { at: F.cuts.slice(0, -1).map((c) => (t += c[1]) / all), blend: Math.min(2 * secs / F.secs, 3, Math.min(...F.cuts.map((c) => c[1])) * secs / all / 3) }; }
// How fast the picture turns at its fastest, degrees a second, for a flight of so many seconds. S.speed: the boat, m/s. Used to say when a length is too short to be gentle; a cut doesn't count.
export function turning(id, S, secs) {
  const F = FLIGHTS[id]; if (F?.cuts) { const all = F.cuts.reduce((s, c) => s + c[1], 0); return Math.max(...F.cuts.map(([k, n, a, b]) => turning(k, S, secs * n / all / (b - a)))); } if (!F?.keys && !F?.past) return 0;
  const go = F.past ? null : flight(F.keys, S, F.even, F.log), G = { ...S, go: (S.speed || 0) * secs }, n = 120; let was = null, most = 0; for (let i = 0; i <= n; i++) { const p = go ? go.at(i / n, S) : passing(i / n, G), d = p.look.map((v, j) => v - p.eye[j]), l = Math.hypot(...d), f = d.map((v) => v / l); if (was) most = Math.max(most, Math.acos(Math.min(1, f[0] * was[0] + f[1] * was[1] + f[2] * was[2])) / D * n / secs); was = f; } return most;
}
// Keeps a camera out of the water without a jolt: well above, nothing changes; near the surface it is lifted smoothly. y: the water there; room: metres to keep.
export const clear = (h, y, room = 1.3) => { const d = (y + room - h) / .5; return h + .5 * (d > 30 ? d : Math.log1p(Math.exp(d))); };
