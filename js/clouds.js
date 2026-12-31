// How much of the sky low cloud fills, from NOAA's GFS weather model, for the Cinematic sky (cine.js). Read straight from NOAA's public files, about 0.3 MB for each forecast hour. No page code.
// The amount is the model's; where each cloud stands and its shape are made up. Half-degree grid (about 30 nautical miles north to south), every 3 hours: too coarse for cloud piled against an island or the clear air behind one.
import { decode } from "./rrfs.js?v=20261231155655";
const HR = 36e5, ROOT = "https://noaa-gfs-bdp-pds.s3.amazonaws.com/", two = (n) => String(n).padStart(2, "0"); export const BACK = 10, AHEAD = 8;      // days either side of now that we ask for
const file = (run, h) => { const d = new Date(run), c = two(d.getUTCHours()); return `${ROOT}gfs.${d.toISOString().slice(0, 10).replace(/-/g, "")}/${c}/atmos/gfs.t${c}z.pgrb2.0p50.f${String(h).padStart(3, "0")}`; };
// Which files to try for a time, best first: the newest run likely to be out (about 5 hours after its start) that begins at least 3 hours before it.
export function choices(t, now = Date.now()) { const at = Math.round(t / (3 * HR)) * 3 * HR, r0 = Math.floor(Math.min(at - 3 * HR, now - 5 * HR) / (6 * HR)) * 6 * HR; return [0, 1, 2].map((k) => { const run = r0 - k * 6 * HR; return { run, h: Math.round((at - run) / HR) }; }); }
// The value between four grid points. g: { ni, nj, lat, lon (of the first point), d }, rows from north to south.
export function between(g, a, la, lo) { const y = Math.min(g.nj - 1.001, Math.max(0, (g.lat - la) / g.d)), x = (((lo - g.lon) % 360) + 360) % 360 / g.d, j = Math.floor(y), i = Math.floor(x), p = x - i, q = y - j, v = (r, c) => a[r * g.ni + c % g.ni]; return (v(j, i) * (1 - p) + v(j, i + 1) * p) * (1 - q) + (v(j + 1, i) * (1 - p) + v(j + 1, i + 1) * p) * q; }
const kept = new Map();
function field(run, h, signal) {
  const url = file(run, h); let p = kept.get(url); if (p) return p;
  p = (async () => { const r = await fetch(`${url}.idx`, { signal }); if (!r.ok) throw new Error(`NOAA answered ${r.status}`); const L = (await r.text()).trim().split("\n"), i = L.findIndex((l) => /:LCDC:low cloud layer:\d+ hour fcst:/.test(l)); if (i < 0) throw new Error("no low cloud in this file");
    const a = +L[i].split(":")[1], b = +L[i + 1].split(":")[1] - 1, q = await fetch(url, { signal, cache: "no-store", headers: { Range: `bytes=${a}-${b}` } }); if (q.status !== 206) throw new Error(`NOAA answered ${q.status}`); const got = new Uint8Array(await q.arrayBuffer()); if (got.length !== b - a + 1) throw new Error("NOAA piece cut short"); return decode(got); })();
  kept.set(url, p); p.catch(() => kept.delete(url)); if (kept.size > 12) kept.delete(kept.keys().next().value); return p;
}
// Low cloud, 0 to 1, at a time and place; null when NOAA has no forecast for then.
export async function lowCloud(t, la, lo, { signal, now = Date.now() } = {}) {
  if (!(t > now - BACK * 24 * HR && t < now + AHEAD * 24 * HR)) return null;
  for (const c of choices(t, now)) try { const m = await field(c.run, c.h, signal), v = between(m.grid, m.values, la, lo) / 100; return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : null; } catch (e) { if (signal?.aborted) throw e; }
  return null;
}
