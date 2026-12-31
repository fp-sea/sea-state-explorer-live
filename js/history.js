// Past waves in and round the ʻAlenuihāhā Channel, and what they add up to. Files are built by scripts/build_channel.py: one byte per value, 255 = missing.
// Days and months are Hawaiʻi's (UTC-10). Pure functions, no page code.
const HST = 10;
export function decode(meta, bytes) { const v = {}; meta.cols.forEach((c, k) => { v[c] = Float32Array.from(bytes.subarray(k * meta.n, (k + 1) * meta.n), (b) => b === 255 ? NaN : b * meta.scale[k]); }); const S = { ...meta, v, month: new Uint8Array(meta.n), day: new Int32Array(meta.n) };
  for (let i = 0; i < meta.n; i++) { const h = meta.t0 + i * meta.step - HST; S.day[i] = Math.floor(h / 24); S.month[i] = new Date(h * 36e5).getUTCMonth(); } return S; }
export const pick = (S, col, m) => { const a = S.v[col], o = []; for (let i = 0; i < S.n; i++) if ((m < 0 || S.month[i] === m) && a[i] === a[i]) o.push(a[i]); return Float32Array.from(o).sort(); };       // sorted; m = -1 for all year
export const quant = (a, p) => a.length ? a[Math.round(p * (a.length - 1))] : NaN;
export const over = (a, x) => { let l = 0, h = a.length; while (l < h) { const m = (l + h) >> 1; if (a[m] > x) h = m; else l = m + 1; } return a.length ? (a.length - l) / a.length : NaN; };       // share of a sorted list above x
export const months = (S, col) => Array.from({ length: 12 }, (_, m) => { const a = pick(S, col, m); return { n: a.length, lo: quant(a, .1), mid: quant(a, .5), hi: quant(a, .9), max: quant(a, 1), a }; });
// For each month: of all the moments you might have left, how often did the height stay at or under the limit for the next so many hours? Gaps don't count either way.
export function windows(S, limit, hours) {
  const a = S.v.h, k = Math.max(1, Math.round(hours / S.step)), ok = new Array(12).fill(0), n = new Array(12).fill(0); let bad = -1, gap = -1;
  for (let i = S.n - 1; i >= 0; i--) { if (a[i] !== a[i]) gap = i; else if (a[i] > limit) bad = i; if (i + k >= S.n || (gap >= 0 && gap <= i + k)) continue; n[S.month[i]]++; if (!(bad >= 0 && bad <= i + k)) ok[S.month[i]]++; } return ok.map((x, m) => n[m] ? x / n[m] : NaN);
}
export function days(S, col) { const out = new Map(), a = S.v[col]; for (let i = 0; i < S.n; i++) { if (a[i] !== a[i]) continue; const d = out.get(S.day[i]) || { s: 0, n: 0, max: 0 }; d.s += a[i]; d.n++; d.max = Math.max(d.max, a[i]); out.set(S.day[i], d); } for (const d of out.values()) d.mean = d.s / d.n; return out; }
// One day (days since 1970, Hawaiʻi time) in one measure: its middle, lowest and highest with the time, and the share of that month's days, all years, whose average was lower. null if nothing was recorded.
export function oneDay(S, col, day, D = days(S, col)) {
  const a = S.v[col], d = D.get(day); if (!a || !d) return null; let hi = -1, lo = -1; for (let i = 0; i < S.n; i++) if (S.day[i] === day && a[i] === a[i]) { if (hi < 0 || a[i] > a[hi]) hi = i; if (lo < 0 || a[i] < a[lo]) lo = i; }
  const mon = (x) => new Date(x * 864e5).getUTCMonth(), same = [...D].filter(([x]) => mon(x) === mon(day)); return { mean: d.mean, n: d.n, hi: a[hi], hiAt: (S.t0 + hi * S.step) * 36e5, lo: a[lo], lower: same.filter(([, v]) => v.mean < d.mean).length / same.length, of: same.length };
}
export function compassShare(S, m, col = "d", bins = 16) { const o = new Array(bins).fill(0), a = S.v[col]; let n = 0; if (!a) return null; for (let i = 0; i < S.n; i++) if ((m < 0 || S.month[i] === m) && a[i] === a[i]) { o[Math.round(a[i] / (360 / bins)) % bins]++; n++; } return o.map((x) => n ? x / n : 0); }
// A real hour that stands for a month (m, or -1 for the year): the one in R, a record the map models cover, whose readings together sit closest to the middle values of S. Usually R is S itself.
// Returns { t, mid }: the time in ms and the middle values it was matched to. Each reading counts by how far it is from the middle, against how much that reading usually varies. Daylight hours only.
const lit = (h) => { const x = ((h - HST) % 24 + 24) % 24; return x >= 8 && x <= 17; };                    // 8 AM to 5 PM, so the picture's daylight is true
// rough: the same, for the roughest fifth of the month's hours. Its middle height is the one that 1 hour in 10 goes over.
export function typicalHour(S, m, R = S, from = -Infinity, rough = false) {
  const least = rough ? quant(pick(S, "h", m), .8) : -Infinity, rows = []; for (let i = 0; i < S.n; i++) if ((m < 0 || S.month[i] === m) && (!rough || S.v.h[i] >= least)) rows.push(i);
  const some = (c) => Float32Array.from(rows.map((i) => S.v[c][i]).filter((v) => v === v)).sort();
  const cols = ["h", "p", "sh", "lh"].filter((c) => S.v[c] && R.v[c]).map((c) => { const a = some(c); return { a: R.v[c], c, mid: quant(a, .5), wide: Math.max(quant(a, .75) - quant(a, .25), .1) }; }).filter((q) => q.mid === q.mid);
  const share = R.v.d && S.v.d && new Array(16).fill(0); if (share) for (const i of rows) if (S.v.d[i] === S.v.d[i]) share[Math.round(S.v.d[i] / 22.5) % 16]++;
  const dir = share && Math.max(...share) > 0 ? share.indexOf(Math.max(...share)) * 22.5 : null;      // the most common direction: an average of trades and south swell would point where hardly any waves come from
  let best = -1, low = Infinity; for (let i = 0; i < R.n; i++) { if (m >= 0 && R.month[i] !== m || (R.t0 + i * R.step) * 36e5 < from || !lit(R.t0 + i * R.step)) continue; let s = 0; for (const q of cols) s += ((q.a[i] - q.mid) / q.wide) ** 2; if (dir !== null) s += (((R.v.d[i] - dir + 540) % 360 - 180) / 60) ** 2; if (s < low) { low = s; best = i; } }
  return best < 0 ? null : { t: (R.t0 + best * R.step) * 36e5, mid: { ...Object.fromEntries(cols.map((q) => [q.c, q.mid])), d: dir } };
}
export const at = (S, t) => { const i = Math.round((t / 36e5 - S.t0) / S.step); return i >= 0 && i < S.n ? i : -1; };                    // the row nearest a time in ms
