// NOAA's RRFS weather model for Hawaiʻi: run at 3 km, published on a 2.5 km grid. Read straight from its public files on Amazon, which allow web pages. Wind and gusts 10 m up, and rain. No page code.
// Runs at 00, 06, 12 and 18 UTC go 84 hours ahead. Only the pieces needed are fetched: about 0.2 MB an hour. Checked against ecCodes (web/tests/rrfs.test.mjs).
// The same runs come with five more forecasts to 60 hours ahead, with different starting conditions, edges and physics: members 1 to 5. Member 0 is the main forecast.
// The decoder handles GRIB2 complex packing with spatial differences (template 5.3) on a Mercator grid (3.10) or an even latitude and longitude grid (3.0), and refuses anything else.
const S3 = "https://noaa-rrfs-ops-pds.s3.amazonaws.com/", HR = 36e5, two = (n) => String(n).padStart(2, "0"), three = (n) => String(n).padStart(3, "0");
export const AHEAD = 84, MEMBERS = 5, FAR = 60, WANT = { u: [":UGRD:10 m above ground:"], v: [":VGRD:10 m above ground:"], g: [":GUST:surface:"], r: [":PRATE:surface:"] };
const key = (run, h, m = 0) => { const d = new Date(run), c = two(d.getUTCHours()); if (m) return `${S3}rrfsens.${d.toISOString().slice(0, 10).replace(/-/g, "")}/${c}/m${three(m)}/rrfs.t${c}z.m${three(m)}.2dfldnomads.2p5km.f${three(h)}.hi.grib2`; return `${S3}rrfs.${d.toISOString().slice(0, 10).replace(/-/g, "")}/${c}/rrfs.t${c}z.2dfld.2p5km.f${three(h)}.hi.grib2`; };

class Bits { constructor(b, p) { this.b = b; this.p = p * 8; } get(n) { let v = 0; while (n) { const o = this.p & 7, k = Math.min(n, 8 - o); v = v * 2 ** k + ((this.b[this.p >> 3] >> (8 - o - k)) & ((1 << k) - 1)); this.p += k; n -= k; } return v; } align() { this.p = (this.p + 7) & ~7; } }
export function decode(b) {                                                 // one GRIB2 message to { grid, values }
  const D = new DataView(b.buffer, b.byteOffset, b.byteLength), sm = (p, n) => { let v = b[p] & 127; for (let i = 1; i < n; i++) v = v * 256 + b[p + i]; return b[p] & 128 ? -v : v; }; if (String.fromCharCode(...b.subarray(0, 4)) !== "GRIB") throw new Error("not GRIB"); if (D.getUint32(12) > b.length) throw new Error("cut short");
  let p = 16, G = null, K = null, mask = null, out = null;
  while (p < b.length - 4 && !(b[p] === 55 && b[p + 1] === 55 && b[p + 2] === 55 && b[p + 3] === 55)) {
    const n = D.getUint32(p), s = b[p + 4];
    if (s === 3 && D.getUint16(p + 12) === 0) { if (b[p + 71] !== 0) throw new Error("rows not west to east, north to south"); G = { ni: D.getUint32(p + 30), nj: D.getUint32(p + 34), nx: D.getUint32(p + 30), ny: D.getUint32(p + 34), lat: sm(p + 46, 4) / 1e6, lon: sm(p + 50, 4) / 1e6, d: D.getUint32(p + 63) / 1e6 }; }      // even steps of latitude and longitude, as in NOAA's global model (clouds.js)
    else if (s === 3) { if (D.getUint16(p + 12) !== 10) throw new Error("grid not Mercator"); if (b[p + 59] !== 64) throw new Error("rows not west to east, south to north"); G = { nx: D.getUint32(p + 30), ny: D.getUint32(p + 34), lat0: sm(p + 38, 4) / 1e6, lon0: sm(p + 42, 4) / 1e6, at: sm(p + 47, 4) / 1e6, lat1: sm(p + 51, 4) / 1e6, lon1: sm(p + 55, 4) / 1e6 }; }
    if (s === 5) { const t = D.getUint16(p + 9); K = { t, n: D.getUint32(p + 5), R: D.getFloat32(p + 11), E: sm(p + 15, 2), D: sm(p + 17, 2), nb: b[p + 19] }; if (t !== 0 && t !== 3) throw new Error(`packing 5.${t}`);
      if (t === 3) Object.assign(K, { miss: b[p + 22], NG: D.getUint32(p + 31), wr: b[p + 35], wb: b[p + 36], lr: D.getUint32(p + 37), li: b[p + 41], last: D.getUint32(p + 42), lb: b[p + 46], ord: b[p + 47], ex: b[p + 48] }); }
    if (s === 6) { if (b[p + 5] !== 0 && b[p + 5] !== 255) throw new Error("unknown mask"); mask = b[p + 5] ? null : b.subarray(p + 6, p + n); }
    if (s === 7) { out = unpack(b, p + 5, K, sm); if (mask) { const a = new Float32Array(G.nx * G.ny); let q = 0; for (let i = 0; i < a.length; i++) a[i] = mask[i >> 3] >> (7 - (i & 7)) & 1 ? out[q++] : NaN; if (q !== K.n) throw new Error("mask doesn't match"); out = a; } } p += n;
  }
  if (!out) throw new Error("cut short"); return { grid: G, values: out };
}
function unpack(b, p, K, sm) {
  const v = new Float32Array(K.n), f = 2 ** K.E, d = 10 ** -K.D, fin = (x) => (K.R + x * f) * d; if (K.t === 0) { const B = new Bits(b, p); for (let i = 0; i < K.n; i++) v[i] = fin(K.nb ? B.get(K.nb) : 0); return v; }
  if (!K.NG) return v.fill(fin(0)); if (K.miss) throw new Error("has missing values"); const h = [], ord = K.ord; for (let i = 0; i < ord; i++, p += K.ex) h.push(sm(p, K.ex)); const least = sm(p, K.ex); p += K.ex;
  const B = new Bits(b, p), ref = [], w = [], len = []; for (let i = 0; i < K.NG; i++) ref.push(K.nb ? B.get(K.nb) : 0); B.align(); for (let i = 0; i < K.NG; i++) w.push(K.wr + (K.wb ? B.get(K.wb) : 0)); B.align(); for (let i = 0; i < K.NG; i++) len.push(K.lr + K.li * (K.lb ? B.get(K.lb) : 0)); len[K.NG - 1] = K.last; B.align();
  const x = new Float64Array(K.n); let q = 0; for (let g = 0; g < K.NG; g++) for (let i = 0; i < len[g]; i++) x[q++] = ref[g] + (w[g] ? B.get(w[g]) : 0); if (q !== K.n) throw new Error("wrong number of values");
  if (ord >= 1) x[0] = h[0]; if (ord === 2) x[1] = h[1]; for (let i = ord; i < K.n; i++) x[i] += least + (ord === 1 ? x[i - 1] : 2 * x[i - 1] - x[i - 2]); for (let i = 0; i < K.n; i++) v[i] = fin(x[i]); return v;
}
const R = Math.PI / 180, merc = (la) => Math.log(Math.tan(Math.PI / 4 + la * R / 2));
export function regular(G, a, box, step = .025) {                            // the model's Mercator squares onto even steps of latitude and longitude, in a box
  const nx = Math.round((box.e - box.w) / step) + 1, ny = Math.round((box.n - box.s) / step) + 1, o = new Float32Array(nx * ny), west = ((G.lon0 + 540) % 360) - 180, dx = (((G.lon1 - G.lon0) + 360) % 360) / (G.nx - 1), y0 = merc(G.lat0), dy = (merc(G.lat1) - y0) / (G.ny - 1);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = (box.w + i * step - west) / dx, y = (merc(box.s + j * step) - y0) / dy, c = Math.floor(x), r = Math.floor(y), p = x - c, q = y - r, k = r * G.nx + c; o[j * nx + i] = c < 0 || r < 0 || c >= G.nx - 1 || r >= G.ny - 1 ? NaN : (a[k] * (1 - p) + a[k + 1] * p) * (1 - q) + (a[k + G.nx] * (1 - p) + a[k + G.nx + 1] * p) * q; } return o;
}
const axis = (a, b, s) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => a + i * s);
const found = {};                                                   // the newest finished run, looked up at most every 20 minutes
export async function latest(now = Date.now(), m = 0) {
  const k = m ? "set" : "main"; if (found[k] && now - found[k].asked < HR / 3) return found[k].run; const c = Math.floor(now / (6 * HR)) * 6 * HR; for (let i = 0; i < 4; i++) { const r = await fetch(`${m ? key(c - i * 6 * HR, FAR, MEMBERS) : key(c - i * 6 * HR, AHEAD)}.idx`, { method: "HEAD" }).catch(() => null); if (r?.ok) return (found[k] = { asked: now, run: c - i * 6 * HR }).run; } throw new Error("no recent RRFS run");
}
const kept = new Map(), once = (k, f) => { let p = kept.get(k); if (!p) { p = f(); kept.set(k, p); p.catch(() => kept.delete(k)); if (kept.size > 1500) kept.delete(kept.keys().next().value); } return p; };
async function hour(run, h, box, keys, signal, m = 0) {                             // each piece is kept, so asking again for more of the same hour is cheap
  const url = key(run, h, m), at = `${run}/${h}/${m}`, v = {};
  await Promise.all(keys.map(async (k) => { v[k] = await once(`${at}/${Object.values(box)}/${k}`, async () => {
    const L = await once(at, async () => { const r = await fetch(`${url}.idx`, { signal }); if (!r.ok) throw new Error(`RRFS answered ${r.status}`); return (await r.text()).trim().split("\n"); }), i = L.findIndex((l) => l.includes(WANT[k][0]) && (/:(anl|\d+ hour fcst):/.test(l))); if (i < 0) throw new Error(`RRFS has no ${k}`);
    const a = +L[i].split(":")[1], b = L[i + 1] ? +L[i + 1].split(":")[1] - 1 : "", r = await fetch(url, { signal, cache: "no-store", headers: { Range: `bytes=${a}-${b}` } }); if (r.status !== 206) throw new Error(`RRFS answered ${r.status}`); const got = new Uint8Array(await r.arrayBuffer()); if (b && got.length !== b - a + 1) throw new Error("RRFS piece cut short"); const m = decode(got);      // no-store: the browser's cache can hand back a cut-off piece when several are asked for at once
    return regular(m.grid, m.values, box); }); }));
  return { time: run + h * HR, lat: axis(box.s, box.n, .025), lon: axis(box.w, box.e, .025), v, fine: true };
}
export async function loadHours(t0, t1, box, keys, signal, now, m = 0) {             // every hour between two times; [] when the newest run doesn't cover them. Six at a time.
  const r = await latest(now, m), a = Math.floor((t0 - r) / HR), b = Math.ceil((t1 - r) / HR); if (a < 0 || b > (m ? FAR : AHEAD)) return []; const out = [], left = []; for (let h = a; h <= b; h++) left.push(h);
  await Promise.all(Array.from({ length: 6 }, async () => { while (left.length) out.push(await hour(r, left.shift(), box, keys, signal, m)); })); return out.sort((x, y) => x.time - y.time);
}
