// The boat's instruments: what the dial and the numbers under the 3D sea show. Pure functions, no page code (aboardpanel.js draws them).
// COPIED FROM: alenuihaha_wx helm.js, helm.py@6c8790e (the magnetic variation, the sum of boat and current, the two channel headings, and the look of the dial; here the figures are live, second by second, and the speed comes from this project's own boat)
// PHYSICS: movement over the ground is her own through the water plus the current. ESTIMATE: leeway (boat.js) turns her bow, not the way she goes.
const R = Math.PI / 180, wrap = (d) => ((d % 360) + 360) % 360;
// Magnetic variation in mid-channel, degrees east, from NOAA's World Magnetic Model 2025 at 20.515 N, 155.925 W, and its change a year.
export const CHANNEL = { east: 9.31, year: -.042, at: 2026.986 };
export const variation = (V, now = Date.now()) => V.east + V.year * (1970 + now / 31556952000 - V.at);
export const ACROSS = [["Toward Maui", 336], ["Toward Hawaiʻi Island", 156]];      // compass headings along the line between ʻUpolu Point and Hāna
export const deg3 = (d) => `${String(Math.round(wrap(d)) % 360).padStart(3, "0")}°`;
// A current { speed, to } as movement [east, south], the way the 3D sea counts
export const drift = (cur) => cur && cur.speed > 0 ? [cur.speed * Math.sin(cur.to * R), -cur.speed * Math.cos(cur.to * R)] : [0, 0];
// Over the ground: heading (true), speed through the water, current. Any speed unit, the same for both. set: how far the current turns her track, + to starboard
export function ground(deg, v, cur) { const d = drift(cur), x = v * Math.sin(deg * R) + d[0], y = v * Math.cos(deg * R) - d[1], sog = Math.hypot(x, y), cog = sog > .03 ? wrap(Math.atan2(x, y) / R) : null; return { sog, cog, set: cog === null ? 0 : wrap(cog - deg + 180) - 180 }; }
// The boat on a map at X, Y (the canvas keeps the place as .mark, for recordings): her bow points along her heading, and a line runs the way she travels over the ground. b: { deg (her course through the water), head (where she points, if leeway turns her), speed m/s, cur }. px: pixels to a knot over the time wanted (two hours on these maps), which sets the length of the line; without it the line only shows the direction.
export function boatMark(g, X, Y, b, back, ink, px = 0) {
  const t = ground(b.deg, b.speed, b.cur), k = t.cog === null ? 0 : t.cog * R, r = px ? t.sog * 1.94384 * px : 34;
  if (g.canvas) g.canvas.mark = [X, Y]; g.save(); g.translate(X, Y); g.lineCap = g.lineJoin = "round"; if (t.cog !== null && r > 14) for (const [c, w] of [[back, 6], ["#ffb25e", 2.5]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(11 * Math.sin(k), -11 * Math.cos(k)); g.lineTo(r * Math.sin(k), -r * Math.cos(k)); for (const s of [2.6, -2.6]) { g.moveTo(r * Math.sin(k), -r * Math.cos(k)); g.lineTo(r * Math.sin(k) + 8 * Math.sin(k + s), -r * Math.cos(k) - 8 * Math.cos(k + s)); } g.stroke(); }
  g.rotate((b.head ?? b.deg) * R); g.beginPath(); g.moveTo(0, -11); g.quadraticCurveTo(7, -1, 4, 8); g.lineTo(-4, 8); g.quadraticCurveTo(-7, -1, 0, -11); g.fillStyle = ink; g.strokeStyle = back; g.lineWidth = 2.5; g.stroke(); g.fill(); g.restore();
}
export const side = (a) => Math.abs(a) < 2 ? "ahead" : Math.abs(a) > 178 ? "astern" : a > 0 ? "starboard" : "port";
// Where the dial and numbers go on a recorded picture W by H: its top left corner, a column when there is height for one, a strip when there isn't. n: how many numbers; a small wide GIF leaves out the two over the ground, or they would hide the boat
export function layout(W, H, n) { const little = W >= H && H < 400, least = little ? .8 : .95; if (little) n = Math.min(n, 4); const s = Math.min(W, H) / 1080, pad = 40 * Math.max(s, .42), rows = Math.ceil(n / 2), tall = 168 + rows * 58, k = Math.max(1.55 * s, least); if (W >= H && tall * k <= .7 * H) return { x: pad, y: pad, k, w: 190, h: tall, cols: 2, dial: 140, n }; const cols = n > 4 ? 3 : 2, w = 122 + 78 * cols; return { x: pad, y: pad, k: Math.min(Math.max(little ? 0 : 2.4 * s, least), (W - 2 * pad) / w), w, h: 116, cols, dial: 92, n }; }
// ---- moving along a map
const NM = 1852, flat = (lat) => Math.cos(lat * R);
// From p { lat, lon }, so many metres east and north. Good for the short steps a boat makes.
export const shifted = (p, east, north) => { const lat = p.lat + north / NM / 60; return { lat, lon: p.lon + east / NM / 60 / flat((p.lat + lat) / 2) }; };
export const apart = (a, b) => Math.hypot(b.lat - a.lat, (b.lon - a.lon) * flat((a.lat + b.lat) / 2)) * 60;      // nautical miles
// secs of sailing on heading deg at speed m/s through the water, in a current
export function onward(p, deg, speed, cur, secs) { const g = ground(deg, speed, cur), k = (g.cog ?? 0) * R, m = g.cog === null ? 0 : g.sog * secs; return shifted(p, m * Math.sin(k), m * Math.cos(k)); }
// Is this place on land? rings: the coastline the map draws, each a flat list of lon, lat.
export function onLand(rings, { lat, lon }) { let odd = false; for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > lat !== r[j + 1] > lat && lon < (r[j] - r[i]) * (lat - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) odd = !odd; return odd; }
