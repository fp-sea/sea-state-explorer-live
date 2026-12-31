// Single waves at a real buoy: three hours of water height from CDIP (Scripps), which lets web pages read slices of its records. No page code.
// PHYSICS: the readings are the buoy's own, 1.28 times a second. Waves are counted exactly as in our simulated sea (waves.js).
import { waves } from "./waves.js?v=20261231155655";
const HOURS = 3, base = (id) => `https://thredds.cdip.ucsd.edu/thredds/dodsC/cdip/realtime/${id}p1_xy.nc`, HI = "Pacific/Honolulu", PT = "America/Los_Angeles";
// Buoys whose water-height records were current on 27 Dec 2026. Off Maui, Hilo and Kauaʻi there were none.
export const BUOYS = [["098", "Mōkapu Point, Oʻahu", 21.415, -157.681, HI], ["106", "Waimea Bay, Oʻahu", 21.67, -158.118, HI], ["189", "Aunuʻu, American Samoa", -14.272, -170.501, "Pacific/Pago_Pago"], ["036", "Grays Harbor, Washington", 46.857, -124.243, PT], ["179", "Astoria Canyon, Oregon", 46.133, -124.644, PT], ["139", "Umpqua, Oregon", 43.771, -124.553, PT], ["168", "Humboldt Bay, California", 40.896, -124.357, PT], ["029", "Point Reyes, California", 37.941, -123.465, PT], ["203", "Santa Cruz Basin, California", 33.769, -119.563, PT], ["067", "San Nicolas Island, California", 33.225, -119.891, PT]].map(([id, name, lat, lon, zone]) => ({ id, name, lat, lon, zone }));
export const miles = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 2 * 3440.1 * Math.asin(Math.sqrt(h)); };      // nautical miles
// Is there a wave-by-wave record at this place? The nearest buoy on our list, how far it is, and whether it counts as the same place.
export const AT = 5; export function nearest(p) { const b = BUOYS.map((q) => ({ ...q, d: miles(p, q) })).sort((a, c) => a.d - c.d)[0]; return { ...b, here: b.d <= AT }; }
// The server's binary answer: a text header, then the quality flags, then the heights in metres.
export function parse(buf) {
  const b = new Uint8Array(buf), D = new DataView(buf), key = [..."\nData:\n"].map((c) => c.charCodeAt(0)); let p = -1; for (let i = 0; i < Math.min(b.length, 4000) && p < 0; i++) if (key.every((k, j) => b[i + j] === k)) p = i + key.length; if (p < 0) throw new Error("not a buoy record");
  const n = D.getInt32(p); p += 8; const flags = b.slice(p, p + n); p += Math.ceil(n / 4) * 4 + 8; const y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = D.getFloat32(p + 4 * i); return { flags, y };
}
// Flags: 1 good, 2 not evaluated (most of them), 3 questionable, 4 bad, 9 missing. One doubtful reading rules out the whole stretch: a spike would count as a huge wave.
export const clean = ({ flags, y }) => flags.every((f) => f === 1 || f === 2) && y.every((v) => Math.abs(v) < 30);
// Every wave as a multiple of the significant height, which is 4 times the spread of the water level.
export function scaled(y, dt) { let m = 0, s = 0; for (const v of y) m += v / y.length; const z = Float32Array.from(y, (v) => v - m); for (const v of z) s += v * v / z.length; const hs = 4 * Math.sqrt(s); return { hs, h: waves({ y: z, dt }).map((w) => w.h / hs).sort((a, b) => b - a) }; }
export const top = (h, p) => h[Math.min(h.length - 1, Math.floor(p * h.length))];                    // the height that a share p of the waves are over; h sorted, highest first
export async function lastHours(id, signal, tries = 8) {
  const get = async (q) => { const r = await fetch(base(id) + q, { signal }); if (!r.ok) throw new Error(`the buoy server answered ${r.status}`); return r; };
  const [a, b] = await Promise.all([get(".dds").then((r) => r.text()), get(".ascii?xyzStartTime,xyzSampleRate,xyzFilterDelay").then((r) => r.text())]), n = +/xyzCount = (\d+)/.exec(a)[1], v = (k) => +new RegExp(`${k}, ([\\d.]+)`).exec(b)[1], hz = v("xyzSampleRate"), L = Math.round(HOURS * 3600 * hz);
  for (let k = 1; k <= tries && n >= k * L; k++) { const i = n - k * L, s = `%5B${i}:1:${i + L - 1}%5D`, r = parse(await (await get(`.dods?xyzFlagPrimary${s},xyzZDisplacement${s}`)).arrayBuffer()); if (clean(r)) return { ...scaled(r.y, 1 / hz), hz, t: (v("xyzStartTime") + i / hz - v("xyzFilterDelay")) * 1000, hours: HOURS }; } throw new Error("no clean three hours lately");
}
