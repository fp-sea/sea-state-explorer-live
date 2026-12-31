// Directional wave spectra as WAVEWATCH III writes them (physics; no page code). E[d * nf + i] is energy in m2 / Hz / radian,
// for frequency f[i] and the compass direction dir[d] the waves GO TO. The page shows "from", as sailors say it.
import { jonswap } from "./sea.js?v=20261231155655";
export const G = 9.80665, FROM = (d) => (d + 180) % 360;
const nums = (t) => t.trim().split(/\s+/).map(Number);

export function parseAxes(text) {
  const m = text.match(/'WAVEWATCH III SPECTRA'\s+(\d+)\s+(\d+)\s+\d+\s+'[^']*'/); if (!m) throw new Error("not a WAVEWATCH III spectrum");
  const nf = +m[1], nd = +m[2], v = nums(text.slice(m.index + m[0].length)); if (v.length !== nf + nd || v.some(Number.isNaN)) throw new Error("unexpected spectrum header");
  return makeAxes(v.slice(0, nf), v.slice(nf).map((r) => ((r * 180 / Math.PI) % 360 + 360) % 360));
}
export function makeAxes(f, dir) {
  const r = Math.sqrt(f[1] / f[0]); return { f, dir, nf: f.length, nd: dir.length, df: f.map((x) => x * (r - 1 / r)), dth: 2 * Math.PI / dir.length };
}
export function parseHour(text, ax) {
  const L = text.split("\n"), t = L[0].match(/^(\d{4})(\d\d)(\d\d) (\d\d)/), p = L[1]?.match(/^'(.{10})'(.*)$/); if (!t || !p) throw new Error("unexpected spectrum record");
  const [lat, lon, depth, wind, windFrom] = p[2].trim().replace(/(\d)-/g, "$1 -").split(/\s+/).map(Number), E = Float32Array.from(nums(L.slice(2).join(" ")));
  if (E.length !== ax.nf * ax.nd || E.some(Number.isNaN)) throw new Error("incomplete spectrum");
  return { ...ax, E, time: new Date(Date.UTC(t[1], t[2] - 1, t[3], t[4])), lat, lon, depth, wind, windFrom };
}

// SIMPLIFIED: a spectrum rebuilt from wave systems (height, peak period, direction from), each a JONSWAP shape with a smooth spread.
export function rebuild(ax, p, time) {
  const E = new Float32Array(ax.nf * ax.nd), tot = p.sys.reduce((s, x) => s + x.hs ** 2, 0);
  for (const s of p.sys) {
    const q = 8 / (s.spread * Math.PI / 180) ** 2 / 4, W = new Float64Array(E.length); let m = 0;      // cos^2q of the half angle has about this spread
    for (let d = 0; d < ax.nd; d++) { const a = (FROM(ax.dir[d]) - s.from) * Math.PI / 360, D = Math.abs(Math.cos(a)) ** (2 * q); for (let i = 0; i < ax.nf; i++) { const v = jonswap(ax.f[i] * s.tp, s.gamma) * D; W[d * ax.nf + i] = v; m += v * ax.df[i] * ax.dth; } }
    const k = s.hs ** 2 / tot * p.hs ** 2 / 16 / m; for (let c = 0; c < E.length; c++) E[c] += W[c] * k;
  }
  // The summary leaves out short wind waves. Add them at the level measured in the model's own full spectra (energy = 1.6e-4 U / f^4,
  // spread about 40 degrees on the wind; docs/RESEARCH_LOG.md, 25 Dec 2026), then scale back to the model's height.
  // While a wind is still building its sea, start at that sea's own peak, not the grown sea's, and lower the level in step (research/young_seas).
  const U = p.wind, q = 2 / (40 * Math.PI / 180) ** 2, D = ax.dir.map((d) => Math.abs(Math.cos((FROM(d) - p.windFrom) * Math.PI / 360)) ** (2 * q)), n = D.reduce((a, b) => a + b) * ax.dth, grown = G / (2 * Math.PI * Math.max(U, 1)), own = p.sys.find((s) => s.gamma === 3.3), f0 = Math.max(grown, own ? 1 / own.tp : 0), level = 1.6e-4 * grown / f0;
  let m0 = 0; for (let i = 0; i < ax.nf; i++) { let have = 0; for (let d = 0; d < ax.nd; d++) have += E[d * ax.nf + i] * ax.dth; const w = Math.min(1, Math.max(0, (ax.f[i] / f0 - 1) / .4)), add = Math.max(0, w * level * U / ax.f[i] ** 4 - have); for (let d = 0; d < ax.nd; d++) E[d * ax.nf + i] += add * D[d] / n; m0 += (have + add) * ax.df[i]; }
  for (let c = 0; c < E.length; c++) E[c] *= p.hs ** 2 / 16 / m0;
  return { ...ax, E, time, lat: p.lat, lon: p.lon, depth: 5000, wind: p.wind, windFrom: p.windFrom, approx: true };
}

// Energy, height, periods and mean direction of all of it, or of the cells where mask[c] === k.
export function stats(s, mask = null, k = 0) {
  const { nf, nd, f, df, dth, dir, E } = s, ef = new Float64Array(nf); let m0 = 0, m1 = 0, m2 = 0, x = 0, y = 0;
  for (let d = 0; d < nd; d++) for (let i = 0; i < nf; i++) { const c = d * nf + i; if (mask && mask[c] !== k) continue;
    const e = E[c] * dth, w = e * df[i]; ef[i] += e; m0 += w; m1 += w * f[i]; m2 += w * f[i] ** 2; const a = dir[d] * Math.PI / 180; x += w * Math.sin(a); y += w * Math.cos(a); }
  let p = 0; for (let i = 1; i < nf; i++) if (ef[i] > ef[p]) p = i;
  let fp = f[p]; if (p && p < nf - 1 && ef[p] > 0) { const a = ef[p - 1], b = ef[p], c = ef[p + 1], q = a - 2 * b + c; if (q < 0) fp *= (f[1] / f[0]) ** (0.5 * (a - c) / q); }
  return { m0, hs: 4 * Math.sqrt(m0), tp: 1 / fp, tz: Math.sqrt(m0 / m2), from: FROM((Math.atan2(x, y) * 180 / Math.PI + 360) % 360), spread: Math.sqrt(Math.max(0, 2 * (1 - Math.hypot(x, y) / m0))) * 180 / Math.PI, ef };
}

// Energy by period: the variance (m2) in each `step`-second band of period, from an energy-by-frequency list such as stats().ef.
// Each frequency bin is spread evenly over the periods it covers, so wide bins at long periods don't pile up in one band.
export function bands({ f, df }, ef, step = 1, top = 26) {
  const out = new Array(Math.ceil(top / step)).fill(0);
  f.forEach((q, i) => { const e = ef[i] * df[i]; if (!(e > 0)) return; const lo = Math.max(1e-6, q - df[i] / 2), hi = q + df[i] / 2; let k = Math.min(out.length - 1, Math.floor(1 / hi / step)); for (; k < out.length; k++) { const a = Math.max(lo, k === out.length - 1 ? 0 : 1 / ((k + 1) * step)), b = Math.min(hi, k ? 1 / (k * step) : Infinity); if (b > a) out[k] += e * (b - a) / (hi - lo); if (a <= lo) break; } });
  return out;
}

// Separate wave systems: every cell belongs to the peak you reach by walking uphill (a watershed); minor neighbours are merged.
export function systems(s, max = 4) {
  const { nf, nd, E } = s, N = nf * nd, up = new Int32Array(N), at = (d, i) => ((d + nd) % nd) * nf + i, S = new Float32Array(N);
  for (let d = 0; d < nd; d++) for (let i = 0; i < nf; i++) { let v = 0, w = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (i + b >= 0 && i + b < nf) { const q = (2 - Math.abs(a)) * (2 - Math.abs(b)); v += q * E[at(d + a, i + b)]; w += q; } S[at(d, i)] = v / w; }
  for (let d = 0; d < nd; d++) for (let i = 0; i < nf; i++) { let best = at(d, i); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (i + b >= 0 && i + b < nf && S[at(d + a, i + b)] > S[best]) best = at(d + a, i + b); up[at(d, i)] = best; }
  const top = (c) => { while (up[c] !== c) c = up[c]; return c; }, lab = Int32Array.from(up, (_, c) => top(c));
  for (;;) {                                                                          // merge the pair with the shallowest saddle
    const sad = new Map(); for (let d = 0; d < nd; d++) for (let i = 0; i < nf; i++) for (const o of [at(d + 1, i), i + 1 < nf ? at(d, i + 1) : -1]) { if (o < 0) continue; const c = at(d, i), a = lab[c], b = lab[o]; if (a === b) continue; const k = a < b ? a * N + b : b * N + a, v = Math.min(S[c], S[o]); if (v > (sad.get(k) ?? -1)) sad.set(k, v); }
    let best = null, r = 0; for (const [k, v] of sad) { const a = Math.floor(k / N), b = k % N, q = v / Math.min(S[a], S[b]); if (q > r) { r = q; best = [a, b]; } }
    if (!best || r < 0.65) break; const [hi, lo] = S[best[0]] >= S[best[1]] ? best : [best[1], best[0]]; for (let c = 0; c < N; c++) if (lab[c] === lo) lab[c] = hi;
  }
  const all = [...new Set(lab)].map((k) => ({ k, ...stats(s, lab, k) })).filter((x) => x.hs >= 0.15).sort((a, b) => b.hs - a.hs).slice(0, max);
  return { list: all, lab };
}
