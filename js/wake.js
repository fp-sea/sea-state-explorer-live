// The waves the boat makes. Pure functions first, then the part that follows her track and hands the pattern to ocean.js.
// PHYSICS: the steady wave pattern behind a slender hull in deep water (Michell's thin-ship theory, as in Buttle and others 2022, eq. 12): each slice of the hull that widens pushes water up and each that narrows lets it down, and only the waves
//   that keep pace with her stay in the pattern. That sets their lengths (2 pi U^2 / g straight astern) and the V of about 19.5 degrees each side. The hull is the one drawn (boat.js), scaled to her weight.
// SIMPLIFIED: the hull is treated as thin, in flat water, at her average speed; waves under about a metre are dropped and short ones die out sooner. After a turn the old waves run on straight, as real ones do.
// FOR LOOKS: the foam and the smooth trail. Her motion, the graphs, the wave counts and the sound don't feel any of it.
const G = 9.80665;
export const SPAN = { wide: 128, long: 160, ahead: 8 };                     // metres across, along, and how much of that lies ahead of her middle
// Half breadth under water on a grid of places along her (z aft from the middle) and depths, from hullTable() in boat.js.
export function under({ T, L: [L, bow, stern, curve], X: [p, q, , aft] }, tonnes, nx = 48, nd = 6) {
  const n = T.length / 4 - 1, at = (s, k) => { const x = Math.min(n - 1e-6, Math.max(0, s * n)), i = Math.floor(x); return T[i * 4 + k] + (T[i * 4 + 4 + k] - T[i * 4 + k]) * (x - i); }, deep = Math.max(...Array.from({ length: n + 1 }, (_, i) => -T[i * 4 + 2])), dz = L / nx, dd = deep / nd, f = [];
  for (let j = 0; j < nd; j++) { const y = -(j + .5) * dd, row = new Float64Array(nx + 1); for (let i = 1; i < nx; i++) { const z = -L / 2 + i * dz; let a = 0, b = 1; const v = (s) => Math.min(1, (at(s, 0) - y) / (at(s, 0) - at(s, 2))), Z = (s) => -L / 2 + s * L + (1 - s) ** 6 * v(s) ** curve * bow - s ** 8 * v(s) ** aft * stern;
    if (z < Z(0) || z > Z(1)) continue; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (Z(m) < z) a = m; else b = m; } const u = v(a); row[i] = u < 1 ? at(a, 1) * (1 - u ** p) ** q : 0; } f.push(row); }
  let vol = 0; for (const r of f) for (const b of r) vol += 2 * b * dz * dd; const k = tonnes / 1.025 / vol; for (const r of f) for (let i = 0; i <= nx; i++) r[i] *= k; return { f, dz, dd, z0: -L / 2, nx, nd, scale: k };
}
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let m = 2; m <= n; m <<= 1) { const h = m >> 1, a = 2 * Math.PI / m, c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < n; i += m) { let x = 1, y = 0; for (let k = i; k < i + h; k++) { const l = k + h, p = re[l] * x - im[l] * y, q = re[l] * y + im[l] * x; re[l] = re[k] - p; im[l] = im[k] - q; re[k] += p; im[k] += q; const t = x * c - y * s; y = x * s + y * c; x = t; } } } }
// Waves of wavenumber ky across her track that keep pace with her: along the track kx, in all k.
export const pace = (k0, ky) => { const kx = Math.sqrt(k0 / 2 * (k0 + Math.sqrt(k0 * k0 + 4 * ky * ky))); return [kx, kx * kx / k0]; };
const SHORT = 2 * Math.PI / 1.1, trim = (k) => Math.exp(-((k / SHORT) ** 4));      // drop waves shorter than about a metre
// What each slice of the hull sends into wave ky: list of [place, strength], place aft of the middle.
const slices = (H, k) => { const s = new Float64Array(H.nx); for (let j = 0; j < H.nd; j++) { const e = Math.exp(-k * (j + .5) * H.dd) * H.dd; for (let i = 0; i < H.nx; i++) s[i] += (H.f[j][i + 1] - H.f[j][i]) * e; } return s; };
// The pattern at speed U (m/s): height (m), slope astern, slope across, for rows going aft. N across, M along.
export function pattern(H, U, N = 512, M = 512) {
  const out = new Float32Array(N * M * 4); if (!(U > .3)) return out; const k0 = G / (U * U), dk = 2 * Math.PI / SPAN.wide, K = [];
  for (let j = 0; j < N / 2; j++) { const ky = j * dk, [kx, k] = pace(k0, ky), t = trim(k); if (t < 1e-3) break; const w = dk / Math.PI / (1 - k0 / k / 2) * t, s = slices(H, k); K.push({ ky, kx, k, s: s.map((v) => v * w), a: 0, b: 0, i: 0 }); }
  const h = new Float64Array(N), hi = new Float64Array(N), g = new Float64Array(N), gi = new Float64Array(N);
  for (let m = 0; m < M; m++) { const x = (m + .5) / M * SPAN.long - SPAN.ahead; h.fill(0); hi.fill(0); g.fill(0); gi.fill(0); const far = Math.max(0, x);
    K.forEach((q, j) => { while (q.i < H.nx && H.z0 + (q.i + .5) * H.dz < x) { const p = q.kx * (H.z0 + (q.i + .5) * H.dz); q.a += q.s[q.i] * Math.cos(p); q.b -= q.s[q.i] * Math.sin(p); q.i++; }
      const c = Math.cos(q.kx * x), s = Math.sin(q.kx * x), d = Math.exp(-far * q.k * q.k * .0016), C = d * (q.a * c - q.b * s), S = -d * q.kx * (q.a * s + q.b * c); h[j] += C; hi[j] += S; gi[j] = q.ky * C; if (j) { h[N - j] = C; hi[N - j] = S; gi[N - j] = -q.ky * C; } });      // the real part of the waves so far; height and slope astern share one transform
    fft(h, hi); fft(g, gi); for (let i = 0; i < N; i++) { const o = (m * N + (i + N / 2) % N) * 4; out[o] = h[i]; out[o + 1] = hi[i]; out[o + 2] = g[i]; } }
  return out;
}
// The drag of making these waves, newtons: Michell's integral, from the same slices.
export function waveDrag(H, U, n = 400) { const k0 = G / (U * U); let R = 0; for (let i = 0; i < n; i++) { const th = (i + .5) / n * Math.PI / 2, c = Math.cos(th), k = k0 / (c * c), s = slices(H, k); let a = 0, b = 0; if (k > 60) break; for (let j = 0; j < H.nx; j++) { const p = k0 / c * (H.z0 + (j + .5) * H.dz); a += s[j] * Math.cos(p); b += s[j] * Math.sin(p); } R += (a * a + b * b) / c ** 3 * Math.PI / 2 / n; } return 4 * 1025 * G * G / (Math.PI * U * U) * R; }
// Below about 6 kt the waves this theory gives would take more drag than she has in all (surge.js). So they are held to a share of that drag, and heights shrink to match. The share is our guess: the rest is friction.
export const SHARE = .6;
export function tame(H, U, tonnes, drag) { const w = waveDrag(H, U); return w > 0 ? Math.min(1, Math.sqrt(SHARE * drag * tonnes * 1000 / w)) : 0; }

// How high the water stands beside the front half of her, m: the wave her bow pushes up.
export function bowWave(P, N, long, M = 512) { let h = 0; for (let m = 0; m < M; m++) { const x = (m + .5) / M * SPAN.long - SPAN.ahead; if (x < -long / 2 - .5) continue; if (x > 0) break; for (let i = 0; i < N; i++) { const c = Math.abs((i + .5) / N - .5) * SPAN.wide; if (c > .3 && c < 2.5) h = Math.max(h, P[(m * N + i) * 4]); } } return h; }

// ---- following her. Up to two patterns lie on the water: hers now, and the one she left on her old course, which runs on without her.
const TURN = 8, KEEP = 24, GAP = 5;                                         // degrees that start a new pattern; places astern where her track is remembered, and metres between them
export class Wake {
  constructor(gl, low) { this.gl = gl; this.N = low ? 256 : 512; const t = this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 9, gl.RGBA16F, this.N, 512); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); this.clear(); }
  clear() { this.now = null; this.old = null; this.path = []; }
  // X: where she is; deg: the course she makes; v: her average speed; t: the time. She is taken to have sailed here on this course unless she is seen to turn.
  step(X, deg, v, dt) {
    if (!(v > .3)) return this.clear(); const last = this.path[0], far = last && Math.hypot(X[0] - last[0], X[1] - last[1]); if (far > 60) this.clear();
    let n = this.now; if (!n) n = this.now = { deg, run: 1e4, v }; const d = Math.abs(((deg - n.deg) % 360 + 540) % 360 - 180);
    if (d > TURN) { if (n.run > 3) this.old = { deg: n.deg, X: [...X], run: n.run, gone: 0, v: n.v }; n = this.now = { deg, run: 0, v }; this.path = []; } else if (d) n.deg = deg;
    n.v = v; n.run += v * dt; if (this.old) { const o = this.old, r = o.deg * Math.PI / 180; o.X = [o.X[0] + Math.sin(r) * o.v * dt, o.X[1] - Math.cos(r) * o.v * dt]; o.gone += o.v * dt; if (o.gone > SPAN.long - SPAN.ahead) this.old = null; }
    if (!this.path.length || Math.hypot(X[0] - this.path[0][0], X[1] - this.path[0][1]) > 1) { this.path.unshift([...X]); if (this.path.length > KEEP * GAP + 20) this.path.pop(); }
  }
  // How far her real track lies to one side of the straight line astern, every GAP metres.
  bends(X) { const o = new Float32Array(KEEP), r = this.now.deg * Math.PI / 180, h = [Math.sin(r), -Math.cos(r)]; let i = 0, a0 = 0, c0 = 0; for (let k = 1; k < KEEP; k++) { for (; i < this.path.length; i++) { const x = this.path[i][0] - X[0], z = this.path[i][1] - X[1], a = -(x * h[0] + z * h[1]), c = -x * h[1] + z * h[0]; if (a >= k * GAP) { o[k] = c0 + (c - c0) * (k * GAP - a0) / Math.max(a - a0, .01); break; } a0 = a; c0 = c; } if (i >= this.path.length) o[k] = c0; } return o; }
  uniforms(o) {
    const off = { uWake: this.tex, uWk: new Float32Array(8), uWm: new Float32Array(8), uWo: new Float32Array(KEEP), uWs: [0, 0, 0, 1] }; if (!this.now || !o.boat.on) return off;
    const U = Math.max(.3, Math.round(this.now.v / .1) * .1), key = o.kind + U; if (key !== this.key) { this.key = key; const gl = this.gl, B = o.B, H = this.hull?.kind === o.kind ? this.hull : this.hull = { kind: o.kind, ...under(o.HT, B.tonnes) }, P = pattern(H, U, this.N), k = tame(H, U, B.tonnes, o.dragOf(U)); for (let i = 0; i < P.length; i++) P[i] *= k; this.crest = bowWave(P, this.N, B.water); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.N, 512, gl.RGBA, gl.FLOAT, P); gl.generateMipmap(gl.TEXTURE_2D); }
    [this.now, this.old].forEach((w, i) => { if (!w) return; const r = w.deg * Math.PI / 180, p = i ? [w.X[0] - o.X[0], w.X[1] - o.X[1]] : [0, 0]; off.uWk.set([Math.sin(r), -Math.cos(r), ...p], i * 4); off.uWm.set([i ? w.gone : -99, Math.min(SPAN.long - SPAN.ahead, w.run + (i ? 0 : 6)), 1, 0], i * 4); });
    off.uWo = this.bends(o.X); off.uWs = [Math.min(1, this.now.v / 3), o.B.water / 2, o.B.half, this.now.v]; return off;
  }
}
// For both halves of the sea's shader. wake(): height and slope of her waves at x (metres from her), and trail: how far astern, how far to the side.
export const WAKE = `uniform sampler2D uWake; uniform vec4 uWk[2], uWm[2], uWs; uniform float uWo[${KEEP}];
vec2 astern(int i, vec2 x){ vec2 r=x-uWk[i].zw, d=uWk[i].xy; float a=-dot(r,d), c=dot(r,vec2(-d.y,d.x)); if(i==0){ float k=clamp(a/${GAP}.,0.,${KEEP - 1}.001); int j=min(int(k),${KEEP - 2}); c-=mix(uWo[j],uWo[j+1],k-float(j)); } return vec2(a,c); }
float held(int i, float a){ return uWm[i].z*smoothstep(uWm[i].x-1.5,uWm[i].x+1.5,a)*(1.-smoothstep(max(uWm[i].y*.75,uWm[i].y-30.),uWm[i].y,a)); }
vec3 wake(vec2 x, float cell){ vec3 s=vec3(0.); if(uWs.x<=0.||dot(x,x)>${(SPAN.long + 40) ** 2}.) return s; for(int i=0;i<2;i++){ if(uWm[i].z<=0.) continue; vec2 q=astern(i,x), d=uWk[i].xy; float k=held(i,q.x); if(k<=0.||abs(q.y)>${SPAN.wide / 2}.) continue; vec3 w=textureLod(uWake,vec2(q.y/${SPAN.wide}.+.5,(q.x+${SPAN.ahead}.)/${SPAN.long}.),max(0.,log2(cell/.28))).xyz*k; s+=vec3(w.x,w.z*vec2(-d.y,d.x)-w.y*d); } return s; }
`;
