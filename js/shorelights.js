// The real lighthouses and coastal lights of Maui County and Hawaiʻi Island, flashing at night in the 3D sea, and named in the note under the picture.
// DATA: position, color, rhythm, height, range and blind sectors from the U.S. Coast Guard Light List, volume 6, corrected to 23 December 2026. Lights listed at 6 nautical miles or more. Harbor entrance lights only on the lee coast of Hawaiʻi Island, Keauhou to Kawaihae. Left out: buoys, other harbors, and airport beacons.
//   An entrance light with colored sides has one range in the list, given to all its colors here; colored sides are often fainter.
//   How long each flash lasts is not in the Light List. It follows NOAA's chart data, where a flash is a tenth of the period (a third or so for a quick light).
// PHYSICS: the earth's curve, nearer land in the way (islands.js heights), and how light fades with distance. SIMPLIFIED: the air is always as clear as the listed range assumes (10 nautical miles visibility), so in clear air a light can show from farther off.
// FOR LOOKS: dot size, and when each light's rhythm starts. No loom below the horizon.
// COPIED FROM: coastal-nav-explorer packages/engine/src/chart/light.ts and apps/web/src/explorer/pov/optics.ts@8ecd0bc2 (the on and off timing, the sector test and the fading law, cut down to what these lights need)
import { offset, drop, heightAt, looks, BENT } from "./islands.js?v=20261231155655";
export const LISTED = "23 December 2026";
const at = (d, m, s) => d + m / 60 + s / 3600;
// name, Light List number, lat, lon, kind (F: flash, Q: quick, I: equal light and dark), color, period s, height ft, range nm, { hid: blind from, to; arc: seen only from, to; red, green: that color from, to; port: a harbor light }: true bearings toward the light, clockwise
export const LIGHTS = [
  ["Kauhola Point", 28010, at(20, 14, 46.649), -at(155, 46, 17.206), "F", "W", 15, 108, 10, { hid: [306, 101] }], ["Kukuihaele Point", 28015, at(20, 7, 40.732), -at(155, 33, 21.669), "I", "W", 6, 154, 8],
  ["Laupahoehoe Point", 28020, at(19, 59, 37.39), -at(155, 14, 26.051), "F", "W", 2.5, 39, 7], ["Pepeekeo Point", 28025, at(19, 50, 50.11), -at(155, 4, 57.636), "F", "W", 4, 147, 12], ["Paukaa Point", 28030, at(19, 45, 44.02), -at(155, 5, 23.142), "F", "G", 6, 145, 9, { hid: [350, 190] }],
  ["Ka Lae", 28140, at(18, 54, 43.721), -at(155, 40, 54.622), "F", "W", 6, 60, 8], ["Milolii Point", 28145, at(19, 11, 13.166), -at(155, 54, 28.858), "F", "W", 4, 44, 6], ["Napoopoo", 28150, at(19, 28, 45.761), -at(155, 56, 11.044), "F", "W", 6, 27, 7],
  ["Kailua", 28185, at(19, 38, 16.15), -at(156, 0, 3.249), "F", "W", 6, 32, 13, { hid: [120, 263] }], ["Keahole Point", 28215, at(19, 43, 40.384), -at(156, 3, 39.889), "F", "W", 6, 43, 6, { red: [185, 343] }],
  ["Kawaihae", 28270, at(20, 2, 29.154), -at(155, 49, 58.296), "F", "W", 6, 59, 9], ["Mahukona", 28325, at(20, 10, 49.083), -at(155, 54, 5.58), "F", "W", 4, 64, 6],
  ["Nakalele Point", 28330, at(21, 1, 44.679), -at(156, 35, 25.742), "F", "W", 2.5, 142, 6], ["Pauwela Point", 28385, at(20, 56, 44.068), -at(156, 19, 16.857), "F", "W", 15, 161, 12], ["Kauiki Head", 28390, at(20, 45, 25.553), -at(155, 58, 46.559), "F", "W", 2.5, 85, 6],
  ["Hanamanioa Point", 28405, at(20, 34, 59.995), -at(156, 24, 43.41), "F", "W", 4, 73, 8, { hid: [124, 290] }], ["Molokini Island", 28410, at(20, 37, 50.043), -at(156, 29, 50.96), "F", "W", 2.5, 186, 6], ["McGregor Point", 28415, at(20, 46, 38.945), -at(156, 31, 22.585), "I", "G", 6, 72, 10, { hid: [82, 221] }],
  ["Lahaina", 28460, at(20, 52, 19.828), -at(156, 40, 43.081), "F", "R", 6, 44, 7, { hid: [142, 333] }], ["Hawea Point", 28510, at(21, 0, 14.313), -at(156, 39, 58.59), "F", "W", 6, 75, 9, { hid: [230, 24] }], ["Pohakuloa Point", 28520, at(20, 55, 44.618), -at(156, 59, 15.613), "F", "W", 6, 30, 8, { red: [268.5, 276.5] }],
  ["Palaoa Point", 28554, at(20, 43, 56.467), -at(156, 57, 53.541), "F", "W", 6, 91, 7, { red: [260, 280] }], ["Molokai", 28575, at(21, 12, 34.302), -at(156, 58, 10.82), "F", "W", 10, 213, 13], ["Cape Halawa", 28576, at(21, 9, 32.749), -at(156, 42, 45.499), "F", "W", 2.5, 321, 6, { hid: [350, 140] }],
  // harbor entrances, south to north. The Kawaihae range lights show 4° each side of the line through both, 120°.
  ["Keauhou Bay entrance", 28165, at(19, 33, 42.956), -at(155, 57, 43.612), "Q", "W", 1, 23, 14, { arc: [64, 74], red: [64, 68], green: [70, 74], port: 1 }], ["Kailua Bay entrance", 28180, at(19, 38, 18.533), -at(155, 59, 48.69), "F", "W", 4, 31, 9, { arc: [310, 60], red: [310, 20], green: [26, 60], port: 1 }],
  ["Small-boat harbor entrance south of Keahole Point", 28195, at(19, 40, 11.877), -at(156, 1, 33.742), "I", "W", 6, 27, 8, { arc: [57, 71], red: [57, 62], green: [66, 71], port: 1 }], ["Small-boat harbor channel light 3", 28200, at(19, 40, 11.555), -at(156, 1, 37.914), "F", "G", 4, 25, 5, { port: 1 }], ["Small-boat harbor channel light 4", 28205, at(19, 40, 9.447), -at(156, 1, 35.994), "F", "R", 4, 25, 5, { port: 1 }],
  ["Kawaihae small-boat harbor light 5", 28271.2, at(20, 1, 36.717), -at(155, 49, 43.342), "F", "G", 6, 15, 5, { port: 1 }], ["Kawaihae front range light", 28285, at(20, 2, 5.737), -at(155, 49, 38.454), "Q", "G", 1, 68, 12, { arc: [116, 124], port: 1 }], ["Kawaihae rear range light", 28290, at(20, 2, 2.077), -at(155, 49, 31.749), "I", "G", 6, 92, 12, { arc: [116, 124], port: 1 }],
  ["Kawaihae breakwater light 6", 28310, at(20, 2, 14.24), -at(155, 50, 2.085), "F", "R", 2.5, 20, 4, { port: 1 }], ["Kawaihae channel light 5", 28315, at(20, 2, 18.91), -at(155, 49, 55.173), "F", "G", 4, 20, 5, { port: 1 }], ["Kawaihae breakwater light 8", 28320, at(20, 2, 4.639), -at(155, 50, 1.715), "F", "R", 2.5, 20, 4, { hid: [140, 357], port: 1 }],
].map(([name, no, lat, lon, kind, color, period, ft, nm, sector = {}]) => ({ name, no, lat, lon, kind, color, period, h: ft * .3048, nm, ...sector }));
const R = Math.PI / 180, wrap = (d) => (d % 360 + 360) % 360, NM = 1852;
export const within = (b, [from, to]) => wrap(b - from) <= wrap(to - from);          // is this true bearing in the sector, going clockwise?
export const lit = (L, t) => { const x = ((t + L.no * 1.37) % L.period + L.period) % L.period; return x < L.period * ({ I: .5, Q: .3 }[L.kind] ?? .1); };
export const colorFrom = (L, bearing) => L.red && within(bearing, L.red) ? "R" : L.green && within(bearing, L.green) ? "G" : L.color;
// How many times brighter than the faintest light an eye can find (Allard). The listed range is where this is 1.
export const strength = (nm, listed) => (listed / nm) ** 2 * .05 ** ((nm - listed) / 10);
export const over = (h, eye) => (Math.sqrt(2 * BENT * h) + Math.sqrt(2 * BENT * Math.max(0, eye))) / NM;      // how far off it drops below the horizon, nautical miles
// Every light with where it stands from here, and why it can't be seen ("" if it can): far, curve, sector or land.
export function around(H, la, lo, eye = 2.5, list = LIGHTS) {
  return list.map((L) => { const [x, z] = offset(la, lo, L.lat, L.lon), d = Math.hypot(x, z), nm = d / NM, az = wrap(Math.atan2(x, -z) / R); let why = nm > L.nm ? "far" : nm > over(L.h, eye) ? "curve" : (L.hid && within(az, L.hid)) || (L.arc && !within(az, L.arc)) ? "sector" : "";
    if (!why && H) { const up = looks(L.h, d, eye); for (let s = 500; s < d - 1500; s += 500) { const g = heightAt(H, la + (L.lat - la) * s / d, lo + (L.lon - lo) * s / d); if (g > 5 && looks(g, s, eye) > up) { why = "land"; break; } } }
    return { L, x, z, d, nm, az, why, color: colorFrom(L, az) }; }).sort((a, b) => a.nm - b.nm); }
const NAMED = { W: "white", R: "red", G: "green" }, rhythm = (q) => q.L.kind === "I" ? `${NAMED[q.color]}, ${q.L.period / 2} s on and ${q.L.period / 2} off` : q.L.kind === "Q" ? `quick ${NAMED[q.color]} flashes` : `${NAMED[q.color]} flash every ${q.L.period} s`;
// way(deg): a true bearing as this page writes it
export function lightsText(H, p, way = (d) => `${Math.round(d)}°T`) {
  const A = around(H, p.lat, p.lon), S = A.filter((q) => !q.why), next = A.find((q) => !q.L.port && (q.why === "far" || q.why === "curve")), where = (q) => `${q.nm.toFixed(q.nm < 10 ? 1 : 0)} nm at ${way(q.az)}`;
  return `<b>Lights in range from here at night:</b> ${S.length ? S.map((q) => `${q.L.name}, ${rhythm(q)}, ${where(q)}`).join("; ") : `none. ${next ? `Nearest: ${next.L.name}, ${where(next)}, listed as seen from ${next.L.nm} nm` : ""}`}. From the Coast Guard's list of ${LISTED}. Lights fail and change: check the current list before you rely on one. <a class="inline" href="guide.html#lighthouses">How it works</a>`; }

// ---- drawing: after the land and before the sea, so waves and the boat stand in front
const VS = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; uniform mat4 uVP; uniform vec2 uView; uniform float uDot; out vec3 vC;
void main(){ vec4 p=uVP*vec4(aP,1.); vC=aC.rgb; gl_PointSize=1.; gl_Position=vec4(2.,2.,2.,1.); if(p.w<=0.||aC.a<=0.) return; gl_PointSize=aC.a*uDot; p.y+=gl_PointSize*.35/uView.y*p.w; p.z=0.; gl_Position=p; }`;      // lifted a third of its size, so a low light isn't cut in half by the horizon
const FS = `#version 300 es
precision highp float; in vec3 vC; out vec4 o; void main(){ float r=length(gl_PointCoord-.5)*2.; o=vec4(vC*(exp(-r*r*9.)+.35*exp(-r*r*3.))*smoothstep(1.,.7,r),0.); }`;
const TINTS = { W: [1, .95, .82], R: [1, .22, .13], G: [.25, 1, .5] };
export class ShoreLights {
  constructor(O) { const gl = O.gl; this.O = O; this.P = O.prog(VS, FS); this.vao = gl.createVertexArray(); this.b = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferData(gl.ARRAY_BUFFER, LIGHTS.length * 28, gl.DYNAMIC_DRAW); for (const [i, k, a] of [[0, 3, 0], [1, 4, 12]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, 28, a); } gl.bindVertexArray(null); }
  // at: the place the sea was set on; east, south: metres sailed since; eye: metres above the water; t: seconds; night: 0 to 1
  draw(H, at, east, south, eye, t, VP, night, view, dot) {
    const f = Math.min(1, Math.max(0, (night - .15) / .5)); if (!f) return; const key = `${at.lat.toFixed(5)},${at.lon.toFixed(5)},${Math.round(east / 100)},${Math.round(south / 100)},${Math.round(eye[1] / 2)}`;
    if (key !== this.key) { this.key = key; const la = at.lat - south / 110570, lo = at.lon + east / (111320 * Math.cos(at.lat * R)); this.seen = around(H, la, lo, Math.max(1, eye[1])).filter((q) => !q.why); }
    const list = this.seen.filter((q) => lit(q.L, t)).flatMap((q) => { const [x, z] = offset(at.lat, at.lon, q.L.lat, q.L.lon), s = strength(q.nm, q.L.nm), k = f * Math.min(1, .7 + .3 * Math.log10(s)); return [x - east, q.L.h - drop(q.d), z - south, ...TINTS[q.color].map((c) => c * k), 11 + 5 * Math.min(3, Math.log10(s))]; }); if (!list.length) return;
    const gl = this.O.gl; gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.O.use(this.P, { uVP: VP, uView: view, uDot: dot }); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list)); gl.drawArrays(gl.POINTS, 0, list.length / 7); gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); }
}
