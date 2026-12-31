// Real buoys: who is still out there, their latest readings, and NOAA's hour-by-hour forecast for a point. Data only, no page code.
// NDBC's own site doesn't let other web pages read it. These two do: the IOOS sensor server (NDBC and Canadian buoys) and CDIP at Scripps.
import { FROM } from "./spectrum.js?v=20261231155655";
const IOOS = "https://erddap.sensors.ioos.us/erddap/tabledap/", CDIP = "https://erddap.cdip.ucsd.edu/erddap/tabledap/wave_agg", DAY = 864e5;
const COLS = { h: "sea_surface_wave_significant_height", p: "sea_surface_wave_period_at_variance_spectral_density_maximum", a: "sea_surface_wave_mean_period", d: "sea_surface_wave_from_direction", s: "sea_surface_swell_wave_significant_height", l: "sea_surface_wind_wave_significant_height", w: "wind_speed", f: "wind_from_direction" };
async function rows(url, signal) { const r = await fetch(url.replace(/["<>{}|[\]() ]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()), { signal }); if (r.status === 404) return []; if (!r.ok) throw new Error(`buoy server answered ${r.status}`); return (await r.text()).trim().split("\n").filter(Boolean).map((l) => l.split(",")); }
// CDIP answers from several machines and some run a day behind (26 Dec 2026: 19 of 42 requests found nothing). Ask again until the newest reading is recent, and keep the newest.
export async function freshest(ask, col = 0, tries = 6, now = Date.now(), pause = 250) {
  let best = [], top = -Infinity, err = null, ok = false; for (let k = 0; k < tries; k++) { if (k) await new Promise((r) => setTimeout(r, pause)); try { const R = await ask(); ok = true; const t = R.reduce((m, r) => Math.max(m, Date.parse(r[col])), -Infinity); if (t > top) { best = R; top = t; } if (now - top < 3 * 36e5) break; } catch (e) { if (e.name === "AbortError") throw e; err = e; } }
  if (!ok) throw err; return best;
}
const iso = (ms) => new Date(ms).toISOString().slice(0, 19) + "Z";

// Which buoys have sent anything in the last day: a Set of "cdip:187" and "ioos:gov-ndbc-51000"
export async function reporting(now = Date.now()) {
  const [a, b] = await Promise.allSettled([freshest(() => rows(`${CDIP}.csv0?station_id,time&time>=${iso(now - DAY)}&orderByMax("station_id,time")`), 1), rows(`${IOOS}allDatasets.csv0?datasetID,maxTime&datasetID=~"(gov-ndbc-|wmo_|[0-9]{5}-).*"&maxTime>=${iso(now - DAY)}`)]);
  return { cdip: a.status === "fulfilled" && a.value.length ? new Set(a.value.map((r) => r[0])) : null, ioos: b.status === "fulfilled" && b.value.length ? new Set(b.value.map((r) => r[0])) : null };
}
// live: sent data in the last day. silent: in service, nothing lately. retired: no longer in service. unknown: could not check. none: a model point without a NOAA buoy record.
export function stateOf(b, live) { if (!b) return "none"; if (!b.on) return "retired"; const k = b.cdip ? "cdip" : b.ioos ? "ioos" : null; if (!k || !live?.[k]) return "unknown"; return live[k].has(b[k]) ? "live" : "silent"; }

export function parseReadings(R, cols) {                                  // rows of text to numbers; impossible heights are dropped
  return R.map((r) => { const o = { t: Date.parse(r[0]) }; [...cols].forEach((k, i) => { const v = r[i + 1] === "" ? NaN : +r[i + 1]; o[k] = v; }); if (!(o.h > 0 && o.h < 25)) o.h = NaN; return o; }).filter((o) => Number.isFinite(o.t)).sort((a, b) => a.t - b.t);
}
export async function readings(b, days, signal, now = Date.now()) {
  const from = iso(now - days * DAY); if (b.cdip) return parseReadings(await freshest(() => rows(`${CDIP}.csv0?time,waveHs,waveTp,waveTa,waveDp&station_id="${b.cdip}"&waveFlagPrimary=1&time>=${from}`, signal)), "hpad");
  return parseReadings(await rows(`${IOOS}${b.ioos}.csv0?time,${[...b.cols].map((k) => COLS[k]).join(",")}&time>=${from}`, signal), b.cols);
}
// Which photo to show from a buoy's cameras: the latest if the sun is up there, else the last one from about midday. They are taken at ten past each hour, UTC.
export function sunUp(t, lat, lon) { const r = Math.PI / 180, day = (t - Date.UTC(new Date(t).getUTCFullYear(), 0, 1)) / 864e5, dec = -23.44 * Math.cos(2 * Math.PI * (day + 10) / 365.24) * r, h = ((t / 36e5) % 24 - 12) * 15 + lon; return Math.asin(Math.sin(lat * r) * Math.sin(dec) + Math.cos(lat * r) * Math.cos(dec) * Math.cos(h * r)) / r; }      // degrees above the horizon, good to about 4
export function photoOf(id, cam, lat, lon, now = Date.now()) {
  const live = `https://www.ndbc.noaa.gov/buoycam.php?station=${id}&t=${Math.floor(now / 6e5)}`; if (sunUp(now - 36e5, lat, lon) > 8) return { src: live, live };
  const noon = (((12 - lon / 15) % 24) + 24) % 24; let t = Math.floor(now / 864e5) * 864e5 + Math.floor(noon) * 36e5 + 6e5; while (t > now - 36e5) t -= 864e5; const p = (n) => String(n).padStart(2, "0"), d = new Date(t);
  return { t, live, src: `https://www.ndbc.noaa.gov/images/buoycam/${cam}_${d.getUTCFullYear()}_${p(d.getUTCMonth() + 1)}_${p(d.getUTCDate())}_${p(d.getUTCHours())}10.jpg` };
}
export const latest = (R, key = "h") => { for (let i = R.length - 1; i >= 0; i--) if (Number.isFinite(R[i][key])) return R[i]; return null; };

// NOAA's bulletin: every hour, the total height and up to six wave groups. Directions in it are where waves go TO.
export function parseBulletin(text) {
  const c = text.match(/Cycle\s*:\s*(\d{4})(\d\d)(\d\d)\s+(\d+)\s+UTC/); if (!c) throw new Error("not a wave bulletin"); const t0 = Date.UTC(+c[1], c[2] - 1, +c[3], +c[4]), out = [];
  for (const l of text.split("\n")) { const m = l.match(/^\s*\|\s*(\d+)\s+(\d+)\s*\|\s*([\d.]+)/); if (!m) continue; const t = t0 + out.length * 36e5, d = new Date(t); if (d.getUTCDate() !== +m[1] || d.getUTCHours() !== +m[2]) throw new Error("the bulletin's hours have changed");
    out.push({ t, hs: +m[3], groups: l.split("|").slice(3).map((g) => g.match(/([\d.]+)\s+([\d.]+)\s+(\d+)\s*$/)).filter(Boolean).map((g) => ({ hs: +g[1], tp: +g[2], from: FROM(+g[3]) })) }); }
  return out;
}
// The model at time t, between its hourly values (NaN across gaps), and how far it was from the buoy on average.
export const mid = (M, t, get) => { const i = M.findIndex((m) => m.t >= t); if (i < 0 || (i === 0 && M[0].t !== t)) return NaN; if (!i) return get(M[0]); const a = M[i - 1], b = M[i]; return b.t - a.t > 72e5 ? NaN : get(a) + (get(b) - get(a)) * (t - a.t) / (b.t - a.t); };
export function compare(R, M) { const d = R.filter((r) => Number.isFinite(r.h)).map((r) => mid(M, r.t, (m) => m.hs) - r.h).filter(Number.isFinite); return d.length < 12 ? null : { n: d.length, bias: d.reduce((a, b) => a + b, 0) / d.length, miss: d.reduce((a, b) => a + Math.abs(b), 0) / d.length }; }
