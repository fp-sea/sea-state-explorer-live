// "Share this scene": a link that opens the same sea, at the same moment, seen the same way. Pure functions, no page code; seaview.js draws the button and puts the scene back.
// COPIED FROM: wind-volume-explorer web/shell/links.js@6302594 (the idea only, not the code: each part writes itself, bad values are dropped, and a broken view never loads).
// The link is page.html#<sea>&s=7&t=812.4&... Nothing after # is sent to the web server. <sea> is what each page already understood: a buoy, a saved case, a built sea, or "lat,lon".
// The waves are drawn from a spectrum and a seed, so those two and the time give the same waves on any device. Foam, spray and ripples may differ a little.
const num = (a, b, d) => ({ put: (v) => String(+(+v).toFixed(d)), get: (s) => { const v = Number(s); return s.trim() && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : undefined; } });
const turn = { put: (v) => String(+((((v % 360) + 360) % 360).toFixed(1))), get: (s) => { const v = Number(s); return s.trim() && Number.isFinite(v) ? ((v % 360) + 360) % 360 : undefined; } };
const one = (...L) => ({ put: String, get: (s) => L.includes(s) ? s : undefined }), pair = { put: (v) => v.map((x) => +x.toFixed(2)).join(","), get: (s) => { const v = s.split(",").map(Number); return s && v.length === 2 && v.every((x) => Number.isFinite(x) && Math.abs(x) < 1e6) ? v : undefined; } };
// Waves carried in the link itself, for places whose forecast is not kept: height;wind,from;current,to;then height,period,from,spread,peakedness for each group. metres, seconds, m/s, degrees.
const six = (v) => +(+v).toPrecision(6);
export const packSea = (p, cur) => [[p.hs], [p.wind, p.windFrom], cur ? [cur.speed, cur.to] : [0, 0], ...p.sys.map((s) => [s.hs, s.tp, s.from, s.spread, s.gamma])].map((q) => q.map(six).join(",")).join(";");
export function openSea(s) {
  const q = s.split(";").map((x) => x.split(",").map((v) => v.trim() ? Number(v) : NaN)), c = (v, a, b) => Math.min(b, Math.max(a, v)), d = (v) => ((v % 360) + 360) % 360;
  if (q.length < 4 || q.length > 8 || q.flat().some((v) => !Number.isFinite(v)) || q[0].length !== 1 || q[1].length !== 2 || q[2].length !== 2 || q.slice(3).some((x) => x.length !== 5) || !(q[0][0] > 0)) return undefined;
  return { hs: c(q[0][0], .02, 20), wind: c(q[1][0], 0, 60), windFrom: d(q[1][1]), cur: { speed: c(q[2][0], 0, 5), to: d(q[2][1]) }, sys: q.slice(3).map(([hs, tp, from, spread, gamma]) => ({ hs: c(hs, .01, 20), tp: c(tp, 1, 30), from: d(from), spread: c(spread, 5, 60), gamma: c(gamma, 1, 10) })) };
}
const RUN = { put: (d) => d.toISOString().slice(0, 13).replace(/[-T]/g, ""), get: (s) => { const m = /^(20\d\d)(\d\d)(\d\d)(00|06|12|18)$/.exec(s), d = m && new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:00:00Z`); return d && !Number.isNaN(+d) && RUN.put(d) === s ? d : undefined; } };
const SECS = { put: (t) => String(Math.round(t / 1000)), get: (s) => /^\d{9,10}$/.test(s) ? s * 1000 : undefined };      // a moment, as Unix seconds
const KEYS = { r: RUN, h: num(0, 120, 0), at: SECS, w: { put: String, get: openSea }, s: num(1, 1e6, 0), t: num(-600, 1e6, 2), x: pair, f: pair, d: turn, p: num(-69, 69, 1), z: num(.8, 6, 2), v: one("helm", "deck", "mast", "above"), l: one("day", "grey", "dusk", "night", "clock"), b: one("none", "cutter", "ps37"), k: one("1"), c: turn, u: num(0, 15, 2), y: { put: (v) => v.map((x) => +x.toFixed(2)).join(","), get: (s) => { const v = s.split(",").map(Number); return s && v.length === 3 && v.every((x) => Math.abs(x) <= 60) ? v : undefined; } } };      // k: her spinnaker is wanted. y: her swing off course, how fast, and the rudder, degrees
// Writes what is there. Order is fixed, so the same scene always gives the same link.
export function write(sea, scene) { const q = [sea]; for (const [k, K] of Object.entries(KEYS)) if (scene[k] !== undefined && scene[k] !== null) q.push(`${k}=${K.put(scene[k])}`); return `#${q.join("&")}`; }
// { sea, ...values }, or null for an ordinary address. Values that make no sense are left out, so the page falls back to its own.
export function read(hash) {
  const [sea, ...q] = String(hash || "").replace(/^#/, "").replace(/%([0-7][0-9A-F])/gi, (m, x) => String.fromCharCode(parseInt(x, 16))).slice(0, 2000).split("&"); if (!q.length) return null; const o = { sea };
  for (const x of q) { const i = x.indexOf("="), k = x.slice(0, i); if (i < 1 || !Object.hasOwn(KEYS, k)) continue; const v = KEYS[k].get(x.slice(i + 1)); if (v !== undefined) o[k] = v; } return o;
}
export const spotOf = (sea) => { const v = String(sea).split(",").map((x) => x.trim() ? Number(x) : NaN); return v.length === 2 && v.every(Number.isFinite) && Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 360 ? { lat: v[0], lon: v[1] } : null; };
export const link = typeof location === "undefined" ? null : read(location.hash);      // the scene this page was opened with, if any
