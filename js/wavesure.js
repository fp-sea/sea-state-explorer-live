// How sure the wave forecast is. NOAA runs its global wave model many times over from slightly different winds (GEFS-Wave, 25 km squares) and publishes the average and the spread of wave height.
// The spread is the standard deviation of the runs: checked against the runs themselves, 26 Dec 2026. Only the share is used here, as a doubt to put on a finer forecast's height.
import { decodeField } from "./gribwave.js?v=20261231155655";
const S3 = "https://noaa-gefs-pds.s3.amazonaws.com/", HR = 36e5, two = (n) => String(n).padStart(2, "0");
export const STEP = 3, REACH = 240;                                            // hours between fields, and how far ahead we ask
export const fileOf = (run, kind, h) => { const d = new Date(run), c = two(d.getUTCHours()); return `${S3}gefs.${d.toISOString().slice(0, 10).replace(/-/g, "")}/${c}/wave/gridded/gefs.wave.t${c}z.${kind}.global.0p25.f${String(h).padStart(3, "0")}.grib2`; };
export function bytesOf(idx, name = "HTSGW") { const L = idx.trim().split("\n").map((l) => l.split(":")), i = L.findIndex((l) => l[3] === name); return i < 0 ? null : `${L[i][1]}-${L[i + 1] ? +L[i + 1][1] - 1 : ""}`; }
// A value between grid points, leaving out land.
export function valueAt(g, lat, lon) { const x = ((lon - g.lon1 + 720) % 360) / g.d, y = (g.lat1 - lat) / g.d, i = Math.floor(x), j = Math.floor(y); let s = 0, w = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const v = g.values[Math.min(g.nj - 1, j + b) * g.ni + (i + a) % g.ni], k = (a ? x - i : 1 - x + i) * (b ? y - j : 1 - y + j); if (!Number.isNaN(v)) { s += v * k; w += k; } } return w > .01 ? s / w : NaN; }
// One standard deviation as a share of the height, at each point of a trip. F: [{ t, mean, spread }] in time order. null where it isn't known.
export function doubt(steps, F) { return steps.map((s) => { const i = F.findIndex((f) => f.t >= s.t), b = F[i], a = b?.t === s.t ? b : F[i - 1]; if (!a || !b) return null; const q = (f) => valueAt(f.spread, s.lat, s.lon) / valueAt(f.mean, s.lat, s.lon), u = b.t > a.t ? (s.t - a.t) / (b.t - a.t) : 0, v = q(a) * (1 - u) + q(b) * u; return Number.isFinite(v) ? v : null; }); }
// The range at a trip's highest waves (of the hours that have a doubt): twice the doubt either side, which holds about 19 in 20 of NOAA's runs. null if none is known.
export function atHighest(steps, q) { const i = steps.reduce((a, s, k) => q[k] !== null && s.hs > (steps[a]?.hs ?? 0) ? k : a, -1); return i < 0 ? null : { i, hs: steps[i].hs, lo: Math.max(0, steps[i].hs * (1 - 2 * q[i])), hi: steps[i].hs * (1 + 2 * q[i]) }; }
// Only the part of a world grid round the islands: a whole one is 4 MB in memory, and two days of leaving times need fifty.
export function crop(g, { n, s, w, e } = { n: 23, s: 18, w: 200, e: 207 }) { const i0 = Math.round((w - g.lon1) / g.d), j0 = Math.round((g.lat1 - n) / g.d), ni = Math.round((e - w) / g.d) + 1, nj = Math.round((n - s) / g.d) + 1, values = new Float32Array(ni * nj); for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) values[j * ni + i] = g.values[(j0 + j) * g.ni + i0 + i]; return { ni, nj, lat1: n, lon1: w, d: g.d, values }; }
const read = async (url, signal, range) => { const r = await fetch(url, { signal, ...(range ? { headers: { Range: `bytes=${range}` } } : {}) }); if (!r.ok) throw new Error(`NOAA answered ${r.status}`); return r; };
// The fields for a stretch of time, from the newest run that reaches it. [] if none does.
export async function loadDoubt(t0, t1, signal, now = Date.now(), tell = () => {}) {
  const top = Math.floor(now / HR / 6) * 6 * HR;
  for (let k = 0; k < 6; k++) { const run = top - k * 6 * HR, a = Math.floor((t0 - run) / HR / STEP) * STEP, b = Math.ceil((t1 - run) / HR / STEP) * STEP; if (a < 0) continue; if (b > REACH) return [];
    if (!(await fetch(`${fileOf(run, "spread", b)}.idx`, { signal }).catch((e) => { if (signal?.aborted) throw e; }))?.ok) continue;      // the server lets a page read a file, but not ask only whether it is there
    const one = async (kind, h) => { const u = fileOf(run, kind, h), q = bytesOf(await (await read(`${u}.idx`, signal)).text()); if (!q) throw new Error("no wave height"); return crop(decodeField(new Uint8Array(await (await read(u, signal, q)).arrayBuffer()))); };
    const n = (b - a) / STEP + 1, out = []; let next = 0, done = 0;
    await Promise.all(Array.from({ length: 4 }, async () => { while (next < n) { const i = next++, h = a + i * STEP, [mean, spread] = await Promise.all([one("mean", h), one("spread", h)]); out[i] = { t: run + h * HR, mean, spread }; tell(++done, n); } })); return out; }
  return [];
}
