// The Strait of Juan de Fuca and the Strait of Georgia, where NOAA's ocean wave model is blank. Data and sums only, no page code.
// Wind waves, wind and current: the University of British Columbia's SalishSeaCast wave forecast (WAVEWATCH III, 500 m, already includes the current).
// Ocean swell: that model lets in too little, so it is added here from NOAA's full wave mix at the entrance, shrunk by what buoys measured.
// Their server doesn't let other pages read it the normal way, but offers the same answer as a script (JSONP). The answer is checked before use.
import { FROM } from "./spectrum.js?v=20261231155655";
const ROOT = "https://salishsea.eos.ubc.ca/erddap/griddap/ubcSSf2DWaveFields30mV17-02", VARS = ["hs", "fp", "dir", "uwnd", "vwnd", "ucur", "vcur"], HR = 36e5;
export const AREA = { lat: [48, 50.4], lon: [235.2, 237.8] }, STRIDE = 5;
const iso = (t) => new Date(t).toISOString().slice(0, 19) + "Z";
export const gridURL = (t) => { const q = `[(${iso(t)})][(${AREA.lat[0]}):${STRIDE}:(${AREA.lat[1]})][(${AREA.lon[0]}):${STRIDE}:(${AREA.lon[1]})]`; return `${ROOT}.json?${VARS.map((v) => v + q).join(",")}`; };
export const seriesURL = (lat, lon, a, b) => { const q = `[(${iso(a)}):2:(${b === "last" ? b : iso(b)})][(${lat.toFixed(4)})][(${(lon + 360).toFixed(4)})]`; return `${ROOT}.json?${VARS.map((v) => v + q).join(",")}`; };

let n = 0;
export function jsonp(url, signal, wait = 40000) {
  return new Promise((done, fail) => { const name = `salish${++n}`, s = document.createElement("script"); let timer;
    const end = (f, v) => { clearTimeout(timer); s.remove(); window[name] = () => { delete window[name]; }; f(v); };
    window[name] = (d) => end(done, d); s.onerror = () => end(fail, new Error("the Strait model didn't answer")); timer = setTimeout(() => end(fail, new Error("the Strait model took too long")), wait);
    signal?.addEventListener("abort", () => end(fail, new DOMException("stopped", "AbortError")), { once: true }); s.src = `${url}&.jsonp=${name}`; document.head.append(s); });
}
const num = (x) => typeof x === "number" && Number.isFinite(x) ? x : NaN;
export function readRows(d) {                                              // numbers only, whatever arrives
  if (!Array.isArray(d?.table?.rows)) throw new Error("the Strait model's answer has changed shape"); const c = d.table.columnNames, at = VARS.map((v) => c.indexOf(v)); if (at.includes(-1)) throw new Error("the Strait model's answer has changed shape");
  return d.table.rows.map((r) => { const o = { t: Date.parse(r[0]), lat: num(r[1]), lon: num(r[2]) - 360 }; VARS.forEach((v, i) => { o[v] = num(r[at[i]]); }); return o; });
}
export function toGrid(R) {                                                // rows to a map, south to north
  const lat = [...new Set(R.map((r) => r.lat))].sort((a, b) => a - b), lon = [...new Set(R.map((r) => r.lon))].sort((a, b) => a - b), I = new Map(lon.map((x, i) => [x, i])), J = new Map(lat.map((x, i) => [x, i])), v = Object.fromEntries(VARS.map((k) => [k, new Float32Array(lat.length * lon.length).fill(NaN)]));
  for (const r of R) { const c = J.get(r.lat) * lon.length + I.get(r.lon); for (const k of VARS) v[k][c] = r[k]; } return { t: R[0]?.t, lat, lon, v };
}
export const loadGrid = async (t, signal) => toGrid(readRows(await jsonp(gridURL(t), signal)));
export const loadSeries = async (lat, lon, a, b, signal) => readRows(await jsonp(seriesURL(lat, lon, a, b), signal)).filter((r) => Number.isFinite(r.hs));
export function cellAt(G, lat, lon, reach = 2) {                           // the nearest water, or null
  const i0 = Math.round((lon - G.lon[0]) / (G.lon[1] - G.lon[0])), j0 = Math.round((lat - G.lat[0]) / (G.lat[1] - G.lat[0])); let best = -1, bd = 1e9; const w = G.lon.length;
  for (let j = j0 - reach; j <= j0 + reach; j++) for (let i = i0 - reach; i <= i0 + reach; i++) if (i >= 0 && j >= 0 && i < w && j < G.lat.length && Number.isFinite(G.v.hs[j * w + i])) { const d = (i - i0) ** 2 + (j - j0) ** 2; if (d < bd) { bd = d; best = j * w + i; } }
  if (best < 0) return null; const o = { t: G.t, lat: G.lat[Math.floor(best / w)], lon: G.lon[best % w] }; for (const k of VARS) o[k] = G.v[k][best]; return o;
}

// ---- which water is which. sound: Puget Sound and Hood Canal, which neither wave model covers. Judgement: the Strait model takes over east of the entrance buoy.
export const DOOR = -124.73, sound = (lat, lon) => lat > 47 && lat <= 48 && lon > -123.2 && lon < -122.1, inside = (lat, lon) => lon > DOOR && lat > 48 && lat < 50.4 && lon < -122.2;
const strait = (lat, lon) => lat < 48.62 && lon > DOOR && lon < -122.7;    // the part ocean swell can reach: not Georgia or Puget Sound. Haro and Rosario get New Dungeness's 3%: a judgement, some gets in; no buoy measures it
const islands = (lat, lon) => lat > 48.45 && lon > -123.3;                  // in those two channels it can only come up from the south. The direction, 200 degrees, is a judgement
// The share of the entrance swell's height still there. Measured at three places, from buoys 46087, 46267 and 46088 in 2024 and 2025
// (scripts/check_strait.py): all of it at the entrance, ANGELES(...) off Angeles Point, 3% at New Dungeness. Straight lines on a log scale in between.
// Off Angeles Point it is about a third for a 2 m swell from the west; less from the southwest, which Cape Flattery blocks, and less for bigger swells.
// ROUGH: fitted on one year and tried on the other, the height there was still off by 0.33 m typically. No buoy checks the Canadian side.
const PORT = -123.604, DUNGENESS = [-123.17, .033];
export const angeles = (hs, from) => Math.min(.8, Math.max(.1, .356 * Math.exp(.5 * (Math.min(310, Math.max(200, from)) - 270) / 30) * (Math.max(hs, .1) / 2) ** -.69));
export function swellShare(lat, lon, sw) {
  if (lon <= DOOR) return 1; if (!strait(lat, lon)) return 0; if (lon >= DUNGENESS[0]) return DUNGENESS[1]; const mid = angeles(sw.hs, sw.from);
  const [a, u, b, w] = lon < PORT ? [DOOR, 1, PORT, mid] : [PORT, mid, ...DUNGENESS]; return Math.exp(Math.log(u) + (Math.log(w) - Math.log(u)) * (lon - a) / (b - a));
}
export function swellOf(s, cut = .1) {                                     // from a full mix: everything longer than 10 s, as one swell
  let m = 0, x = 0, y = 0, top = 0, tp = 0; for (let i = 0; i < s.nf; i++) { if (s.f[i] >= cut) continue; let e = 0; for (let d = 0; d < s.nd; d++) { const q = s.E[d * s.nf + i] * s.dth, a = FROM(s.dir[d]) * Math.PI / 180; e += q; x += q * s.df[i] * Math.sin(a); y += q * s.df[i] * Math.cos(a); } m += e * s.df[i]; if (e > top) { top = e; tp = 1 / s.f[i]; } }
  return { hs: 4 * Math.sqrt(m), tp, from: (Math.atan2(x, y) * 180 / Math.PI + 360) % 360 };
}
const turn = (a, b, k) => { const d = ((b - a + 540) % 360) - 180; return (a + d * k + 360) % 360; }, RAD = Math.PI / 180;
export const toward = (u, v) => (Math.atan2(u, v) / RAD + 360) % 360;
// One place inside, as the wave groups that spectrum.js rebuild() takes. c: from cellAt. sw: from swellOf, or null.
export function straitSea(c, sw) {
  const k = sw ? swellShare(c.lat, c.lon, sw) : 0, bend = Math.min(1, (c.lon - DOOR) / (PORT - DOOR)), sys = [];      // swell bends to run down the Strait: buoy 46267 has it from 299 degrees
  if (c.hs > .05 && c.fp > 0) sys.push({ hs: c.hs, tp: 1 / c.fp, from: c.dir, gamma: 3.3, spread: 30 });
  if (sw && sw.hs * k > .05) sys.push({ hs: sw.hs * k, tp: sw.tp, from: islands(c.lat, c.lon) ? 200 : turn(sw.from, 299, bend), gamma: 7, spread: 20 });
  const wind = Math.hypot(c.uwnd, c.vwnd), cur = Math.hypot(c.ucur, c.vcur);
  return { hs: Math.sqrt(sys.reduce((a, s) => a + s.hs ** 2, 0)), wind, windFrom: (toward(c.uwnd, c.vwnd) + 180) % 360, sys, lat: c.lat, lon: c.lon, cur: { ms: cur, to: toward(c.ucur, c.vcur) }, share: k };
}
export const against = (curTo, wavesFrom) => { const d = Math.cos((curTo - wavesFrom) * RAD); return d > .5 ? "against the waves" : d < -.5 ? "with the waves" : "across the waves"; };
// The current at one place through the hours. R: rows with t, ucur, vcur. The line it mostly runs along (degrees toward, the end nearer east-northeast), and its speed along that line, + that way and - back.
export function axisOf(R) { let a = 0, b = 0, c = 0; for (const r of R) { a += r.ucur ** 2; b += r.vcur ** 2; c += r.ucur * r.vcur; } const d = (90 - Math.atan2(2 * c, a - b) / 2 / RAD + 360) % 360; return Math.cos((d - 65) * RAD) < 0 ? (d + 180) % 360 : d; }
export const alongAxis = (r, ax) => r.ucur * Math.sin(ax * RAD) + r.vcur * Math.cos(ax * RAD);
// What comes next after a moment: the weakest hour as it next turns, and the strongest hour each way in the rest of the forecast. Hourly rows, so within half an hour. A run the forecast cuts short is left out.
export function nextTurns(R, now) {
  const ax = axisOf(R), v = R.map((r) => alongAxis(r, ax)), sp = R.map((r) => Math.hypot(r.ucur, r.vcur)), out = { slack: null, strong: [] }; let i = 0;
  while (i < R.length) { let j = i; while (j + 1 < R.length && v[j + 1] >= 0 === v[i] >= 0) j++;
    let k = i; for (let q = i; q <= j; q++) if (sp[q] > sp[k]) k = q; const way = v[i] >= 0;
    const had = out.strong.find((s) => s.way === way); if (k > 0 && k < R.length - 1 && R[k].t >= now && !(had && sp[had.i] >= sp[k] - 1e-6)) { if (had) out.strong.splice(out.strong.indexOf(had), 1); out.strong.push({ way, i: k, t: R[k].t }); }
    if (j + 1 < R.length && !out.slack) { const m = sp[j] <= sp[j + 1] ? j : j + 1; if (R[m].t >= now) out.slack = { i: m, t: R[m].t }; } i = j + 1; }
  return out;
}
