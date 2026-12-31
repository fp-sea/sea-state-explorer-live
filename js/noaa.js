// NOAA GFS-Wave (WAVEWATCH III) straight from NOAA's public bucket to the browser. No server and no saved copy.
// Runs at 00, 06, 12 and 18 UTC. Two products: the global 0.25-degree map, and hourly directional spectra at 918 points.
import { decodeField } from "./gribwave.js?v=20261231155655";
import { parseAxes, parseHour } from "./spectrum.js?v=20261231155655";

const ROOT = "https://noaa-gfs-bdp-pds.s3.amazonaws.com/", HEAD = 985, REC = 20137;     // the .spec files have a fixed layout, checked on read
export const HOURS = 120;                                                             // offered here; the files go to 384
const two = (n) => String(n).padStart(2, "0");
const dir = (run) => { const h = two(run.getUTCHours()); return { base: `${ROOT}gfs.${run.toISOString().slice(0, 10).replace(/-/g, "")}/${h}/wave/`, h }; };
const mapURL = (run, f) => { const { base, h } = dir(run); return `${base}gridded/gfswave.t${h}z.global.0p25.f${String(f).padStart(3, "0")}.grib2`; };
const specURL = (run, id) => { const { base, h } = dir(run); return `${base}station/bulls.t${h}z/gfswave.${id}.spec`; };

async function get(url, range, signal) {
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(url, range ? { signal, cache: "no-store", headers: { Range: `bytes=${range}` } } : { signal });      // no-store: the browser's cache can hand back a cut-off piece when several are asked for at once
      if (r.status === 206 && range) { const [a, b] = range.split("-"), body = await r.arrayBuffer(); if (b && body.byteLength !== b - a + 1) throw new Error("NOAA piece cut short"); return new Response(body); }
      if (r.status === 200 && !range) return r;
      const e = new Error(`NOAA answered ${r.status}`); e.final = r.status < 500; throw e;
    } catch (e) { if (k === 2 || e.final || signal?.aborted) throw e; await new Promise((q) => setTimeout(q, 800 * (k + 1))); }
  }
}
// The newest run that has both the last map hour we offer and the spectra.
export async function latestRun(now = new Date()) {
  const t0 = Math.floor(now / 216e5) * 216e5;
  for (let k = 0; k < 7; k++) {
    const run = new Date(t0 - k * 216e5);
    try { await Promise.all([get(mapURL(run, HOURS) + ".idx", "0-0"), get(specURL(run, "51000"), "0-0")]); return run; } catch (e) { if (!e.final) throw e; }
  }
  throw new Error("no recent wave-model run found");
}
// Is this older run still there? For links that name one.
export const hasRun = (run) => Promise.all([get(mapURL(run, HOURS) + ".idx", "0-0"), get(specURL(run, "51000"), "0-0")]).then(() => true, (e) => { if (e.final) return false; throw e; });
async function fields(run, f, keys, signal) {
  const url = mapURL(run, f), rows = (await (await get(url + ".idx", null, signal)).text()).trim().split("\n").map((l) => l.split(":"));
  return Promise.all(keys.map(async (k) => {
    const i = rows.findIndex((r) => `${r[3]}:${r[4]}` === k); if (i < 0) throw new Error(`${k} is missing from this file`);
    return decodeField(new Uint8Array(await (await get(url, `${rows[i][1]}-${rows[i + 1] ? +rows[i + 1][1] - 1 : ""}`, signal)).arrayBuffer()));
  }));
}
const LAYERS = { height: "HTSGW:surface", period: "PERPW:surface", from: "DIRPW:surface", wind: "WIND:surface", windFrom: "WDIR:surface" };                  // period and direction: of the main waves
export const loadLayer = async (run, f, key, signal) => (await fields(run, f, [LAYERS[key]], signal))[0];
// The model's own summary of the sea everywhere: wind waves and up to three swells (height, period, direction from), and the wind.
const PARTS = ["HTSGW:surface", "WIND:surface", "WDIR:surface", "WVHGT:surface", "WVPER:surface", "WVDIR:surface", ...[1, 2, 3].flatMap((k) => ["SWELL", "SWPER", "SWDIR"].map((n) => `${n}:${k} in sequence`))];
export const loadParts = (run, f, signal) => fields(run, f, PARTS, signal);
export function partsAt(F, lat, lon) {                                                // nearest sea cell within about 30 miles, or null
  const g = F[0], x = (((lon % 360) + 360) % 360) / g.d, y = (g.lat1 - lat) / g.d; let best = -1, bd = 9;
  for (let j = Math.round(y) - 2; j <= Math.round(y) + 2; j++) for (let i = Math.round(x) - 2; i <= Math.round(x) + 2; i++) { if (j < 0 || j >= g.nj) continue; const c = j * g.ni + (i + g.ni) % g.ni, d = (i - x) ** 2 + (j - y) ** 2; if (d < bd && d <= 4 && Number.isFinite(g.values[c])) { bd = d; best = c; } }
  if (best < 0) return null; const v = F.map((q) => q.values[best]), sys = [[3, 3.3, 30], [6, 7, 20], [9, 7, 20], [12, 7, 20]].map(([k, gamma, spread]) => ({ hs: v[k], tp: v[k + 1], from: v[k + 2], gamma, spread })).filter((s) => s.hs > .05 && s.tp > 1 && Number.isFinite(s.from));
  const la = g.lat1 - Math.floor(best / g.ni) * g.d, lo = (best % g.ni) * g.d; return sys.length ? { hs: v[0], wind: v[1], windFrom: v[2], sys, lat: la, lon: lo > 180 ? lo - 360 : lo } : null;
}
export const loadBulletin = async (run, id, signal) => (await get(specURL(run, id).replace(/spec$/, "bull"), null, signal)).text();      // 52 kB: hourly height and wave groups
let axes = null;                                                                      // frequencies and directions, the same for every point
export async function loadSpectrum(run, id, f, signal) {
  const url = specURL(run, id), at = HEAD + f * REC, txt = async (r) => (await get(url, r, signal)).text();
  const [head, rec] = await Promise.all([axes ? null : txt(`0-${HEAD - 1}`), txt(`${at}-${at + REC - 1}`)]);
  axes ||= parseAxes(head);
  const s = parseHour(rec, axes); if (Math.abs(s.time - run - f * 36e5) > 1000) throw new Error("the spectrum file's layout has changed");
  return s;
}
