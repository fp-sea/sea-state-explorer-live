// The real land on the 3D sea's horizon. Hawaiʻi: Maui, Molokaʻi, Lānaʻi, Kahoʻolawe and Hawaiʻi Island, from heights every half kilometre.
// The Northwest: Washington, Vancouver Island and the mainland behind, every kilometre, with a 300 m grid around the Strait of Juan de Fuca, where the shores are close.
// Physics: where each summit stands, how high it looks, and how much the earth's curve hides. Simplified: one clear-day haze, thinner higher up, one sun angle for all the land, no cloud on it.
// Data: scripts/build_islands.py, and scripts/fetch_northwest.py with build_northwest.py. Terrain: AWS Terrain Tiles (Terrarium). Photo: Sentinel-2 cloudless 2024 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2024), CC BY-NC-SA 4.0.
export const GRID = { nx: 650, ny: 598, s: 18.6, n: 21.3, w: -157.6, e: -154.5 };
export const BENT = 6371000 * 7 / 6;                                        // the earth's radius as light sees it: air bends it down by about 1/7 of the earth's own curve (Young: about 1/6 or 1/7 is usual at sea level; it varies a lot)
export const CLEAR = 130, THIN = 1500;                                       // km at which dark land at sea level fades out, and the height (m) by which the haze thins to about a third: our choices for a very clear day
const R = Math.PI / 180, KY = 110570, KX = 111320, FAR = 250000;
export const SUMMITS = [["Haleakalā", 20.7075, -156.2578, 3055], ["Mauna Kea", 19.8211, -155.4696, 4207], ["Mauna Loa", 19.4774, -155.6082, 4169], ["Hualālai", 19.6899, -155.8709, 2521], ["the Kohala hills", 20.0879, -155.718, 1670], ["West Maui", 20.893, -156.5874, 1764], ["Lānaʻi", 20.8116, -156.8692, 1026], ["Kahoʻolawe", 20.5583, -156.573, 452]];
// A region: its grids (the finest last; it replaces the ones before it where they overlap) and its summits. Northwest heights are the highest point of the same terrain data at about 25 m; published figures agree within about 30 m.
export const HAWAII = { grids: [{ ...GRID, file: "islands" }], summits: SUMMITS };
export const NORTHWEST = { grids: [{ nx: 560, ny: 646, s: 45.5, n: 51.3, w: -128.8, e: -121.3, file: "northwest-wide" }, { nx: 596, ny: 390, s: 47.7, n: 48.75, w: -125, e: -122.6, file: "northwest-strait" }],
  summits: [["Mount Olympus", 47.8013, -123.7107, 2419], ["Mount Angeles", 47.9953, -123.4673, 1954], ["Mount Constance", 47.7727, -123.1274, 2344], ["Mount Baker", 48.7758, -121.82, 3285], ["Mount Rainier", 46.8528, -121.7606, 4388], ["Mount Constitution, Orcas Island", 48.6775, -122.8311, 734], ["the hills east of Port Renfrew", 48.5297, -124.0832, 1105], ["the hills behind Cape Flattery", 48.3678, -124.6641, 421], ["Mount Arrowsmith", 49.2235, -124.5947, 1810], ["Golden Hinde", 49.6626, -125.7469, 2188], ["Victoria Peak", 50.0544, -126.1012, 2133], ["the Brooks Peninsula", 50.2163, -127.6939, 804]] };
// East and south of the eye, in metres, as the 3D view counts them (x east, z south)
// Meridians lean toward each other, so the true bearing from here differs from the one halfway there by half of that lean: up to a degree or so for far peaks at 48 N.
export function offset(la0, lo0, la, lo) { const m = (la + la0) / 2 * R, x = (lo - lo0) * KX * Math.cos(m), z = (la0 - la) * KY, g = (lo - lo0) * R * Math.sin(m) / 2, c = Math.cos(g), s = Math.sin(g); return [x * c + z * s, z * c - x * s]; }
export const drop = (d) => d * d / (2 * BENT);                              // how far the ground has curved away below the eye's level, m
export function bearingTo(name, la, lo) { const [, a, o] = SUMMITS.find((s) => s[0] === name), [x, z] = offset(la, lo, a, o); return (Math.atan2(x, -z) / R + 360) % 360; }      // true bearing of a summit, degrees
export const looks = (h, d, eye) => Math.atan2(h - drop(d) - eye, d) / R;   // degrees above level
export const fades = (d, h = 0) => Math.exp(-3.912 * d / 1000 / CLEAR * (h > 1 ? (1 - Math.exp(-h / THIN)) * THIN / h : 1));      // share of the contrast left, looking up from the sea to height h (Koschmieder: 2% left at the visibility)
// H: one grid's heights (with G), or a list of [G, H], the finest last
export function heightAt(H, la, lo, G = GRID) { if (Array.isArray(H)) { for (let q = H.length - 1; q >= 0; q--) { const [g, h] = H[q]; if (!q || la > g.s && la < g.n && lo > g.w && lo < g.e) return heightAt(h, la, lo, g); } }
  const x = (lo - G.w) / (G.e - G.w) * (G.nx - 1), y = (la - G.s) / (G.n - G.s) * (G.ny - 1), i = Math.floor(x), j = Math.floor(y); if (!(i >= 0 && j >= 0 && i < G.nx - 1 && j < G.ny - 1)) return -40;
  const a = x - i, b = y - j, k = j * G.nx + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + G.nx] * (1 - a) + H[k + G.nx + 1] * a) * b; }
// The summits a person at this place could see on a clear day: not behind nearer land or below the horizon, highest first
export function inSight(H, la, lo, eye = 2.5, summits = SUMMITS) {
  const out = []; for (const [name, sa, so, m] of summits) { const [x, z] = offset(la, lo, sa, so), d = Math.hypot(x, z), up = looks(m, d, eye); if (d > FAR || up < .15 || fades(d, m) < .02) continue;
    let hid = false; for (let s = 500; s < d - 4000 && !hid; s += 500) hid = looks(heightAt(H, la + (sa - la) * s / d, lo + (so - lo) * s / d), s, eye) > up; if (!hid) out.push({ name, az: (Math.atan2(x, -z) / R + 360) % 360, up, nm: d / 1852 }); }
  return out.sort((a, b) => b.up - a.up); }
// The shape to draw: only squares that touch land. Five numbers a corner: how far east and north (0 to 1), height, and which way the ground faces (east, north)
export function shape(H, G = GRID, hole = null) {      // hole: a finer grid that takes over inside its own edges
  const la = (j) => G.s + (G.n - G.s) * j / (G.ny - 1), lo = (i) => G.w + (G.e - G.w) * i / (G.nx - 1), gone = (i, j) => hole && lo(i) > hole.w && lo(i + 1) < hole.e && la(j) > hole.s && la(j + 1) < hole.n;
  const at = new Int32Array(G.nx * G.ny).fill(-1), v = [], ix = [], dy = (G.n - G.s) / (G.ny - 1) * KY, dx = (G.e - G.w) / (G.nx - 1) * KX * Math.cos((G.s + G.n) / 2 * R), up = (k) => Math.max(H[k], 0);
  const put = (i, j) => { const k = j * G.nx + i; if (at[k] < 0) { at[k] = v.length / 5; const a = up(k + (i < G.nx - 1 ? 1 : 0)) - up(k - (i ? 1 : 0)), b = up(k + (j < G.ny - 1 ? G.nx : 0)) - up(k - (j ? G.nx : 0)), n = Math.hypot(a / (2 * dx), b / (2 * dy), 1); v.push(i / (G.nx - 1), j / (G.ny - 1), H[k], -a / (2 * dx) / n, -b / (2 * dy) / n); } return at[k]; };
  for (let j = 0; j < G.ny - 1; j++) for (let i = 0; i < G.nx - 1; i++) { const k = j * G.nx + i; if (Math.max(H[k], H[k + 1], H[k + G.nx], H[k + G.nx + 1]) <= 0 || gone(i, j)) continue; const a = put(i, j), b = put(i + 1, j), c = put(i, j + 1), d = put(i + 1, j + 1); ix.push(a, b, d, a, d, c); }
  return { v: new Float32Array(v), ix: new Uint32Array(ix) }; }
const here = (f) => new URL(`../img/${f}`, import.meta.url), heights = (f) => fetch(here(`${f}.bin`)).then((r) => { if (!r.ok) throw new Error(`heights ${r.status}`); return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); }).then((b) => new Int16Array(b));
const photo = (f) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("photo")); i.src = here(`${f}.jpg`); });
export const loadLand = (place) => Promise.all(place.grids.map(async (G) => { const [H, img] = await Promise.all([heights(G.file), photo(G.file)]); return { G, H, img }; }));
// "Land from here", for the line under the picture
export const seenFrom = (land, p) => { const L = inSight(land.H, p.lat, p.lon, 2.5, land.place.summits); return `<b>Land from here, if it's clear:</b> ${L.length ? L.map((s) => `${s.name} ${Math.round(s.az)}°T, ${s.up.toFixed(1)}° high, ${Math.round(s.nm)} nm`).join("; ") : "none"}. Real shapes and places; the haze is a guess, and cloud, which often hides the summits, isn't drawn on them. Land photo: Sentinel-2 cloudless 2024 by EOX (contains modified Copernicus Sentinel data 2024), CC BY-NC-SA 4.0. <a class="inline" href="guide.html#land">How it works</a>`; };

// ---- drawing: its own depth, before the sea, so every wave can stand in front of it
const N = (x) => x.toFixed(6);
export const LAND_VS = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec2 aN; uniform mat4 uVP; uniform vec4 uAt, uBox; out vec3 vP; out vec3 vN; out vec2 vT;      // uAt: latitude, longitude, then metres sailed east and south. uBox: the south and west edges, then degrees north and east
void main(){ float la=uBox.x+aP.y*uBox.z, lo=uBox.y+aP.x*uBox.w; float m=(la+uAt.x)*.5*${(R).toFixed(10)}, g=(lo-uAt.y)*.5*${(R).toFixed(10)}*sin(m), c=cos(g), s=sin(g); vec2 p=vec2((lo-uAt.y)*${N(KX)}*cos(m),(uAt.x-la)*${N(KY)}); p=vec2(p.x*c+p.y*s,p.y*c-p.x*s)-uAt.zw;
  vP=vec3(p.x,aP.z-dot(p,p)/${N(2 * BENT)},p.y); vN=vec3(aN.x,sqrt(max(0.,1.-dot(aN,aN))),-aN.y); vT=vec2(aP.x,1.-aP.y); gl_Position=uVP*vec4(vP,1.); }`;
export const landFS = (COMMON, SKY) => COMMON + SKY + `in vec3 vP, vN; in vec2 vT; out vec4 o; uniform vec3 uCam; uniform sampler2D uPhoto;
void main(){ vec3 q=vP-uCam; float d=length(q), h=max(vP.y+dot(q.xz,q.xz)/${N(2 * BENT)},1.)/${N(THIN)}, T=exp(-3.912*d/${N(CLEAR * 1000)}*(1.-exp(-h))/h*mix(1.,12.,uSq.w)); vec3 N=normalize(vN), a=pow(texture(uPhoto,vT).rgb,vec3(1.9))*1.25;
  if(uSq.z>0.){ float off=acos(clamp(dot(normalize(q.xz),uSq.xy),-1.,1.)), wide=mix(.12,1.1,uSq.z)+uSq.w*3.4; T*=1.-.95*uSq.z*(1.-smoothstep(wide*.72,wide,off)); }      // rain hides the land behind it
  vec3 c=a*(direct()*max(dot(N,uSun),0.)+mix(uHor,uZen,.4+.3*N.y)*.9), air=sky(normalize(vec3(q.x,0.,q.z)),false); o=vec4(tone(mix(air,c,T)),1.); }`;
export class Land {                                                        // a region ready to draw: one mesh and photo for each grid
  constructor(gl, place, got) { this.place = place; this.H = got.map(({ G, H }) => [G, H]); this.parts = got.map(({ G, H, img }, i) => new Part(gl, H, img, G, got[i + 1]?.G)); }
}
class Part {
  constructor(gl, H, img, G, hole) { const { v, ix } = shape(H, G, hole); this.box = [G.s, G.w, G.n - G.s, G.e - G.w]; this.n = ix.length; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); }
}
