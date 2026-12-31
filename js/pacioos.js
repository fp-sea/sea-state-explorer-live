// Finer models round Hawaiʻi from PacIOOS (University of Hawaiʻi), read straight from its ERDDAP server, which allows web pages.
// Waves: WAVEWATCH III, about 5 km, hourly since June 2011 and 5 days ahead. Wind: WRF, about 6 km. Current: ROMS, about 4 km. No page code.
const BASE = "https://pae-paha.pacioos.hawaii.edu/erddap/griddap/", HR = 36e5, DAY = 864e5;
export const FIRST = Date.UTC(2011, 5, 22), AREA = { s: 19.2, n: 21.45, w: -157.4, e: -154.5 };
const WAVES = { ds: "ww3_hawaii", depth: true, shift: 360, vars: { h: "Thgt", p: "Tper", d: "Tdir", sh: "shgt", sp: "sper", sd: "sdir", lh: "whgt", lp: "wper", ld: "wdir" } };      // total, swell (s), wind waves (l); directions are "from"
const SETS = { waves: () => WAVES, wind: () => ({ ds: "wrf_hi", vars: { u: "Uwind", v: "Vwind" } }), current: (t, now) => t < Date.UTC(2015, 3, 12) ? null : { ds: t > now - 4 * DAY ? "roms_hiig" : "roms_hiig_assim", depth: true, vars: { u: "u", v: "v" } } };
const iso = (t) => new Date(t).toISOString().slice(0, 19) + "Z", enc = (u) => u.replace(/["<>{}|[\]() ]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
async function rows(url, signal) { const r = await fetch(enc(url), { signal }); if (!r.ok) throw new Error(`PacIOOS answered ${r.status}`); return (await r.text()).trim().split("\n").map((l) => l.split(",")); }

export function toGrid(R, keys, depth, shift = 0) {                          // rows (time, [depth], lat, lon, values) to a grid; anything missing is NaN
  const o = depth ? 2 : 1, uniq = (k) => [...new Set(R.map((r) => +r[k]))].sort((a, b) => a - b), lat = uniq(o), lon = uniq(o + 1), li = new Map(lat.map((v, i) => [v, i])), lo = new Map(lon.map((v, i) => [v, i])), v = {};
  keys.forEach((k, n) => { const a = v[k] = new Float32Array(lat.length * lon.length).fill(NaN); for (const r of R) { const x = r[o + 2 + n]; if (x !== "" && x !== "NaN") a[li.get(+r[o]) * lon.length + lo.get(+r[o + 1])] = +x; } });
  return { time: Date.parse(R[0][0]), lat, lon: lon.map((x) => x - shift), v };
}
export async function loadGrid(kind, t, signal, now = Date.now()) {         // one hour of the map; null where the model has no record
  const S = SETS[kind](t, now); if (!S) return null; const q = S.shift || 0, keys = Object.keys(S.vars), box = `[(${iso(t)})]${S.depth ? "[0]" : ""}[(${AREA.s}):(${AREA.n})][(${(AREA.w + q).toFixed(1)}):(${(AREA.e + q).toFixed(1)})]`;
  const G = toGrid(await rows(`${BASE}${S.ds}.csv0?${keys.map((k) => S.vars[k] + box).join(",")}`, signal), keys, S.depth, q); return Math.abs(G.time - t) > 3 * HR ? null : G;
}
export async function loadHours(kind, t0, t1, box, signal, now = Date.now()) {      // every hour the model has between two times, for a small box: a list of grids
  const S = SETS[kind](t0, now); if (!S) return []; const q = S.shift || 0, keys = Object.keys(S.vars), b = `[(${iso(t0)}):1:(${iso(t1)})]${S.depth ? "[0]" : ""}[(${box.s}):(${box.n})][(${(box.w + q).toFixed(2)}):(${(box.e + q).toFixed(2)})]`, by = new Map();
  for (const r of await rows(`${BASE}${S.ds}.csv0?${keys.map((k) => S.vars[k] + b).join(",")}`, signal)) by.has(r[0]) ? by.get(r[0]).push(r) : by.set(r[0], [r]);
  return [...by.values()].map((R) => toGrid(R, keys, S.depth, q));
}
export async function loadPoint(lat, lon, t0, t1, keys, signal) {           // waves at one place, every 3 hours
  const box = `[(${iso(t0)}):3:(${iso(t1)})][0][(${lat})][(${lon + 360})]`, R = await rows(`${BASE}ww3_hawaii.csv0?${keys.map((k) => WAVES.vars[k] + box).join(",")}`, signal);
  return R.map((r) => ({ t: Date.parse(r[0]), ...Object.fromEntries(keys.map((k, i) => [k, r[4 + i] === "NaN" ? NaN : +r[4 + i]])) }));
}
// Value between cells, skipping land; and the nearest cell with waves, within about 8 miles.
export function between(G, a, lon, lat) {
  const x = (lon - G.lon[0]) / (G.lon[1] - G.lon[0]), y = (lat - G.lat[0]) / (G.lat[1] - G.lat[0]), i = Math.floor(x), j = Math.floor(y), n = G.lon.length; let s = 0, w = 0;
  for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const c = i + p, r = j + q; if (c < 0 || r < 0 || c >= n || r >= G.lat.length) continue; const v = a[r * n + c], k = (p ? x - i : 1 - x + i) * (q ? y - j : 1 - y + j); if (v === v) { s += v * k; w += k; } } return w > .2 ? s / w : NaN;
}
export function cell(G, a, lon, lat, reach = 2) {
  const n = G.lon.length, x = (lon - G.lon[0]) / (G.lon[1] - G.lon[0]), y = (lat - G.lat[0]) / (G.lat[1] - G.lat[0]); let b = -1, m = reach * reach + .5;
  for (let j = Math.max(0, Math.round(y) - reach); j <= Math.min(G.lat.length - 1, Math.round(y) + reach); j++) for (let i = Math.max(0, Math.round(x) - reach); i <= Math.min(n - 1, Math.round(x) + reach); i++) { const d = (i - x) ** 2 + (j - y) ** 2, v = a[j * n + i]; if (d < m && v === v) { m = d; b = j * n + i; } } return b;
}
export const fromUV = (u, v) => ({ speed: Math.hypot(u, v), to: (Math.atan2(u, v) * 180 / Math.PI + 360) % 360, from: (Math.atan2(-u, -v) * 180 / Math.PI + 360) % 360 });
// The waves in one cell as input for rebuild(): swell and wind waves, with the usual shapes. Wind from the wind model, or guessed from the wind waves.
export function parts(W, c, wind, lat, lon) {
  const v = (k) => W.v[k][c], sys = [[v("sh"), v("sp"), v("sd"), 7, 20], [v("lh"), v("lp"), v("ld"), 3.3, 30]].map(([hs, tp, from, gamma, spread]) => ({ hs, tp, from, gamma, spread })).filter((s) => s.hs > .05 && s.tp > 1 && Number.isFinite(s.from)); if (!(v("h") > 0)) return null;
  if (!sys.length) sys.push({ hs: v("h"), tp: v("p"), from: v("d"), gamma: 3.3, spread: 25 }); const guess = Math.sqrt((v("lh") > 0 ? v("lh") : 0) / .0246);
  return { hs: v("h"), wind: wind ? wind.speed : Math.max(2, guess), windFrom: wind ? wind.from : Number.isFinite(v("ld")) ? v("ld") : v("d"), guessed: !wind, sys, lat, lon };
}
