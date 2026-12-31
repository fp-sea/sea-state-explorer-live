// The Cinematic switch. FOR LOOKS ONLY: the waves, the boat's motion, the numbers and the sound are the same with it on or off.
// The scene is drawn with its true range of brightness, then developed as a camera would: glare round bright things, exposure that follows where you look, a little grain, darker corners.
// Its clouds are solid: a map of where they stand and a block of noise that eats their edges, walked through by each line of sight, with light walked in from the sun or moon.
// They drift down-wind at the sea's own wind speed, and the same clouds shade the water. Made up, not forecast.
export const WIDE = 24000, BASE = 650, TOP = 1900;                          // m: the cloud map repeats after this; where trade-wind clouds usually start (about), and how tall the tallest here grow
// How much of the sky the clouds fill, 0..1, from the light's own cover setting.
export const filled = (cover) => Math.min(.95, Math.max(.12, .30 + (cover - .47) * 2.5));
// The setting that makes our clouds cover this share of the sky, seen from straight below. Measured on the clouds themselves (docs/RESEARCH_LOG.md, 29 Dec 2026): [setting, share covered].
const COVERS = [[0, 0], [.05, .009], [.1, .052], [.2, .152], [.3, .241], [.4, .32], [.5, .4], [.6, .481], [.7, .561], [.75, .626], [.8, .709], [.85, .785], [.9, .852], [.95, .903], [1, .95]];
export function settingFor(share) { const i = COVERS.findIndex((c) => c[1] >= share); if (i < 0) return 1; if (!i) return 0; const [a, u] = COVERS[i - 1], [b, v] = COVERS[i]; return a + (b - a) * (share - u) / (v - u); }
// Repeating value noise. n: cells across; p, q: 0..1
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const ease = (f) => f * f * (3 - 2 * f), mix = (a, b, f) => a + (b - a) * f;
export function noise2(p, q, n, s) { const x = p * n, y = q * n, i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j), h = (a, b) => hash((a % n + n) % n, (b % n + n) % n, s); return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), v); }
// Where the clouds stand: n x n numbers, evenly spread over 0..1, so "above 1 - f" is exactly a share f of the sky.
export const cloudMap = (n = 512) => { const g = mapping(n); let q; do q = g.next(); while (!q.done); return q.value; };
function* mapping(n) {                                                    // some rows at a time
  const v = new Float32Array(n * n); for (let j = 0; j < n; j++) { if (j % 24 === 23) yield; for (let i = 0; i < n; i++) { const x = i / n, y = j / n, w = .05 * (noise2(x, y, 9, 8) - .5), z = .05 * (noise2(x, y, 9, 9) - .5), p = x + w, q = y + z; v[j * n + i] = .8 * noise2(2 * p + q, 2 * q - p, 2, 1) + noise2(3 * p - 2 * q, 3 * q + 2 * p, 5, 2) + .6 * noise2(2 * p + q, 2 * q - p, 17, 3) + .22 * noise2(3 * p - 2 * q, 3 * q + 2 * p, 22, 4); }      // each layer is turned a different way, by whole numbers so that it still repeats: no cloud has a square edge
  } yield;
  const order = Uint32Array.from(v.keys()).sort((a, b) => v[a] - v[b]), out = new Uint8Array(n * n); order.forEach((k, r) => { out[k] = Math.min(255, r / (n * n) * 256); }); return out;
}
// Round billows: distance to the nearest of a scatter of points, at two sizes, repeating.
export function billows(n = 48) {
  const out = new Uint8Array(n ** 3), layer = (c, s) => { const P = []; for (let i = 0; i < c ** 3; i++) P.push([hash(i, 1, s), hash(i, 2, s), hash(i, 3, s)]); return (x, y, z) => { const X = x * c, Y = y * c, Z = z * c, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z); let m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) { const q = P[((i + a + c) % c) + c * (((j + b + c) % c) + c * ((k + d + c) % c))], e = (i + a + q[0] - X) ** 2 + (j + b + q[1] - Y) ** 2 + (k + d + q[2] - Z) ** 2; if (e < m) m = e; } return 1 - Math.min(1, Math.sqrt(m)); }; }, A = layer(4, 1), B = layer(9, 2);
  for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) out[i + n * (j + n * k)] = 255 * (.65 * A(i / n, j / n, k / n) + .35 * B(i / n, j / n, k / n)); return out;
}
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler3D; in vec2 v; out vec4 o;
`;
const CLOUD = `uniform sampler2D uMap; uniform sampler3D uPuff; uniform vec3 uSun, uSunCol, uZen, uHor, uCloud; uniform vec2 uOffs; uniform float uFill, uNight;
float body(vec3 p, bool fine){ float h=(p.y-${BASE}.)/${TOP - BASE}.; if(h<0.||h>1.) return 0.; float m=textureLod(uMap,p.xz/${WIDE}.,0.).r, c=(m-1.+uFill)/max(uFill,.25); if(c<=0.) return 0.;
  // A flat base, and a top that rounds over: the higher you go, the nearer the middle you must be to still be inside. Then billows push the skin in and out.
  float flatk=smoothstep(.7,.92,uFill), k=mix(c*1.25-.95*pow(h,.85),min(1.,c*3.)*(1.-smoothstep(.2,.45,h))-.1,flatk); if(k<-.30) return 0.;
  float n=textureLod(uPuff,p/1300.,0.).r-.52; if(fine) n=n*.8+.34*(textureLod(uPuff,p.zxy/430.+.3,0.).r-.52)+.16*(textureLod(uPuff,p.yzx/150.+.6,0.).r-.52); else n*=1.1;
  k+=n*mix(1.05,.7,flatk)*(.45+.55*smoothstep(0.,.18,h)); return smoothstep(0.,.16,k)*smoothstep(0.,.045,h+n*.05)*(.45+.55*h); }
`;
// One line of sight per dot: compass angle across, square root of height up, as in ocean.js's env.
const DOME = HEAD + CLOUD + `const float R=6371000.; float reach(float y,float h){ return R*(sqrt(y*y+2.*h/R)-y); }
float hg(float c,float g){ return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5); }
void main(){ float e=v.y*v.y*1.5707963, a=v.x*6.2831853; vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a)); float t0=reach(d.y,${BASE}.), t1=min(reach(d.y,${TOP}.),t0+14000.); o=vec4(0.,0.,0.,1.); if(t0>70000.) return;
  int N=int(mix(110.,64.,d.y)); float dt=(t1-t0)/float(N), t=t0+dt*.4*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5), T=1., s0=0.; vec3 L=vec3(0.); float mu=dot(d,uSun), ph=.62*hg(mu,.45)+.38*hg(mu,-.15)+.10*hg(mu,.86);
  vec3 sun=uSunCol*smoothstep(-.02,.06,uSun.y), top=mix(uZen,uHor,.45)*1.1+uCloud*.10, low=mix(uZen,uHor,.7)*.50; vec3 S=normalize(vec3(uSun.x,max(uSun.y,.12),uSun.z));
  for(int i=0;i<N;i++,t+=dt){ vec3 p=d*t; p.y=t*d.y+t*t/(2.*R); p.xz+=uOffs; float k=body(p,true); if(k<=0.) continue; float h=(p.y-${BASE}.)/${TOP - BASE}., q=0., st=45.; vec3 r=p; for(int j=0;j<6;j++){ r+=S*st; q+=body(r,j<2)*st; st*=1.7; }
    float g=.020, od=q*g, lit=exp(-od)+.42*exp(-od*.28)*.55+.16*exp(-od*.07); lit*=mix(1.,1.-exp(-k*dt*g*3.-.35),.35); vec3 c=sun*lit*ph*.46+mix(low,top,smoothstep(0.,.8,h))*(.55+.45*(1.-k)); float a1=1.-exp(-k*dt*g*1.6); L+=T*a1*c; s0+=T*a1*t; T*=1.-a1; if(T<.01) break; }
  float A=1.-T; if(A<=0.) return; float far=exp(-pow(s0/A/26000.,1.4)); o=vec4(L*far,1.-A*far); }`;
// How much sun or moon gets down to the water at each place under the map.
const SHADE = HEAD + CLOUD + `void main(){ vec3 S=normalize(vec3(uSun.x,max(uSun.y,.22),uSun.z)), p=vec3(v.x*${WIDE}.,0.,v.y*${WIDE}.); float q=0., n=18., st=${TOP - BASE}./S.y/n; p+=S*${BASE}./S.y; for(int i=0;i<18;i++){ p+=S*st; q+=body(p,false)*st; } o=vec4(.18+.82*exp(-q*.012)); }`;
const HALF = HEAD + `uniform sampler2D uT; uniform vec2 uD; uniform float uFirst; vec3 g(vec2 p){ vec3 c=textureLod(uT,p,0.).rgb; if(uFirst>.5){ c=min(c,vec3(30.)); c/=1.+.12*max(c.r,max(c.g,c.b)); } return c; }
void main(){ vec3 c=g(v)*.25; c+=.125*(g(v+uD*vec2(1,1))+g(v+uD*vec2(-1,1))+g(v+uD*vec2(1,-1))+g(v+uD*vec2(-1,-1))); c+=.0625*(g(v+uD*vec2(2,0))+g(v-uD*vec2(2,0))+g(v+uD*vec2(0,2))+g(v-uD*vec2(0,2))); o=vec4(c,1.); }`;
const GROW = HEAD + `uniform sampler2D uT, uB; uniform vec2 uD; void main(){ vec3 c=vec3(0.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++) c+=textureLod(uT,v+uD*vec2(x,y),0.).rgb*float((2-abs(x))*(2-abs(y)))/16.; o=vec4(textureLod(uB,v,0.).rgb+c*1.05,1.); }`;
// Exposure: one dot, easing toward what this view needs, as an eye or a camera does over a second or two. It only answers for looking toward or away from the light: night stays night.
const METER = HEAD + `uniform sampler2D uT, uB; uniform float uRef, uEase; void main(){ float s=0.; for(int y=0;y<6;y++)for(int x=0;x<8;x++){ vec3 c=textureLod(uT,(vec2(x,y)+.5)/vec2(8.,6.),0.).rgb; s+=log(max(dot(c,vec3(.25,.65,.1)),.0005)); } float want=clamp(pow(uRef/exp(s/48.),.38),.72,1.18), was=textureLod(uB,vec2(.5),0.).r; o=vec4(was>0.?mix(was,want,uEase):want); }`;
const SHOW = HEAD + `uniform sampler2D uT, uB, uE; uniform vec2 uPx; uniform float uSeed; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ vec3 c=textureLod(uT,v,0.).rgb, b=textureLod(uB,v,0.).rgb/6.; c=mix(c,b,.045)+.05*max(b-.6,0.); vec2 q=(v-.5)*vec2(min(1.4,uPx.x/uPx.y),1.); c*=textureLod(uE,vec2(.5),0.).r*(1.-.42*dot(q,q)); c*=.92; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
  float l=dot(c,vec3(.3,.6,.1)); c+=(h(gl_FragCoord.xy*.71+uSeed)-.5)*(.030-.016*l); o=vec4(c,1.); }`;
const QUAD = `#version 300 es
out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(v*2.-1.,0.,1.); }`;

// A hand-held camera: slow drift with a little unrest in it, degrees [across, up, lean]. t: seconds.
export const sway = (t) => [.16 * Math.sin(t * .61) + .10 * Math.sin(t * 1.37 + 1) + .035 * Math.sin(t * 3.9 + 2), .12 * Math.sin(t * .53 + 4) + .09 * Math.sin(t * 1.61 + 3) + .03 * Math.sin(t * 4.3), .16 * Math.sin(t * .47 + 5) + .05 * Math.sin(t * 1.9 + 1)];

export class Cine {
  constructor(O, P, map) {
    this.O = O; this.P = P; const gl = this.gl = O.gl, low = O.low; this.W = low ? 1536 : 3072; this.H = low ? 512 : 1024; this.cuts = low ? 48 : 32;
    const tex = (kind, make, wrap) => { const t = gl.createTexture(); gl.bindTexture(kind, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); make(); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(kind, w, wrap); gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; };
    this.map = tex(gl.TEXTURE_2D, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 512, 512, 0, gl.RED, gl.UNSIGNED_BYTE, map), gl.REPEAT); this.puff = tex(gl.TEXTURE_3D, () => gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 48, 48, 48, 0, gl.RED, gl.UNSIGNED_BYTE, billows(48)), gl.REPEAT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    this.domes = [0, 1, 2].map(() => this.plate(this.W, this.H, gl.REPEAT)); this.shadow = O.target(512, 512, 1); this.eye = [0, 1].map(() => this.plate(1, 1)); this.off = [3000, 7000]; this.cut = 0; this.mood = null; this.fresh = true;
  }
  // Everything it needs, a piece at a time: each yield is a frame of the plain picture.
  static *making(O) {
    const P = {}, map = yield* mapping(512); yield; for (const [k, f] of Object.entries({ dome: DOME, shade: SHADE, half: HALF, grow: GROW, meter: METER, show: SHOW })) { const q = O.hand(QUAD, f); O.gl.flush(); do yield; while (!O.built(q)); P[k] = O.collect(q); for (let i = 0; i < 6; i++) yield; }      // one at a time with a rest between: Safari stops drawing while it builds one
    const c = new Cine(O, P, map); yield; for (const k of ["half", "grow", "meter"]) { c.run(P[k], c.eye[0], { uT: c.map, uB: c.map }); yield; }      // the first use of each costs time too
    while (c.sketch(O.lightU(true))) yield; return c;
  }
  // The first sky, drawn in slices. True while there is more to do.
  sketch(L) { if (!this.next) { this.mood = this.feel(L); this.next = this.skyOf(L); } this.slice(this.domes[0]); if (++this.cut < this.cuts) return true; this.cut = 0; this.one = true; this.O.pass(this.P.shade, this.shadow, { ...this.next, uOffs: [0, 0] }); this.next = this.skyOf(L); return false; }
  fill(L) { const O = this.O; return O.cloudy == null || O.light === "grey" ? filled(L.uCover) : settingFor(O.cloudy); }
  feel(L) { return [...L.uSun, ...L.uSunCol, ...L.uZen, ...L.uHor, this.fill(L)]; }
  skyOf(L, off = [...this.off]) { return { uMap: this.map, uPuff: this.puff, uSun: L.uSun, uSunCol: L.uSunCol, uZen: L.uZen, uHor: L.uHor, uCloud: L.uCloud, uNight: L.uNight, uOffs: off, uFill: this.fill(L) }; }
  slice(D) { const gl = this.gl, y0 = Math.floor(this.H * this.cut / this.cuts), y1 = Math.floor(this.H * (this.cut + 1) / this.cuts); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, this.W, y1 - y0); this.run(this.P.dome, D, this.next); gl.disable(gl.SCISSOR_TEST); }
  plate(w, h, wrap = this.gl.CLAMP_TO_EDGE) { const gl = this.gl, t = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, fb, w, h }; }
  run(P, to, U) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb); gl.viewport(0, 0, to.w, to.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false); this.O.use(P, U); gl.bindVertexArray(this.O.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  // The clouds for this moment. A new sky is drawn a slice each frame; when it is whole, the picture slides from the last one to it, so the drift is smooth. L: the light; go: metres the clouds move over her this frame.
  // A small change of light or cloud comes in with the next sky, over a second or two. A big one (day to night), or any while paused, is drawn at once.
  clouds(L, go, dt = 0) {
    const N = this.feel(L), far = this.mood ? N.reduce((s, v, i) => s + Math.abs(v - this.mood[i]), 0) : 9; this.off = this.off.map((v, i) => ((v + go[i]) % WIDE + WIDE) % WIDE); const shade = () => this.O.pass(this.P.shade, this.shadow, this.skyOf(L, [0, 0]));
    if (far > (dt ? .9 : .12)) { this.mood = N; this.run(this.P.dome, this.domes[0], this.skyOf(L)); this.one = true; shade(); this.cut = 0; this.next = this.skyOf(L); return true; }
    if (!dt) return false; this.slice(this.domes[2]);
    if (++this.cut < this.cuts) return false; this.cut = 0; if (this.one) { this.domes = [this.domes[0], this.domes[2], this.domes[1]]; this.one = false; } else this.domes.push(this.domes.shift()); const moved = far > .05; this.mood = N; this.next = this.skyOf(L); if (moved || ++this.turns % 4 === 0) shade(); return true;
  }
  turns = 0;
  uniforms() { return { uCine: 1, uDomeA: this.domes[0].t, uDomeB: this.domes[this.one ? 0 : 1].t, uDomeK: this.cut / this.cuts, uCS: this.shadow.tex[0], uCSo: this.off }; }
  drop() { const gl = this.gl; for (const q of this.all || []) { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.fb); } if (this.ms) { gl.deleteFramebuffer(this.ms.fb); gl.deleteRenderbuffer(this.ms.c); gl.deleteRenderbuffer(this.ms.d); } this.all = this.ms = null; this.w = this.h = 0; }      // the full-size pictures take a lot of memory: let them go when switched off
  begin(w, h) {
    const gl = this.gl; if (this.w !== w || this.h !== h) {
      this.drop(); this.w = w; this.h = h; this.fresh = true;
      const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES), Math.max(0, ...gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES))), M = this.ms = { fb: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, M.fb);
      for (const [b, f, a] of [[M.c, gl.RGBA16F, gl.COLOR_ATTACHMENT0], [M.d, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, b); }
      this.pic = this.plate(w, h); this.down = []; this.up = []; let x = w, y = h; for (let i = 0; i < 6 && Math.min(x, y) > 12; i++) { x = Math.ceil(x / 2); y = Math.ceil(y / 2); this.down.push(this.plate(x, y)); this.up.push(this.plate(x, y)); } this.all = [this.pic, ...this.down, ...this.up];
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms.fb);
  }
  // Develop the picture onto the screen.
  end(dt, L, t) {
    const gl = this.gl, { w, h, down, up, P } = this; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.pic.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); let from = this.pic;
    down.forEach((to, i) => { this.run(P.half, to, { uT: from.t, uD: [1 / from.w, 1 / from.h], uFirst: i ? 0 : 1 }); from = to; }); for (let i = down.length - 2; i >= 0; i--) { this.run(P.grow, up[i], { uT: from.t, uB: down[i].t, uD: [1 / from.w, 1 / from.h] }); from = up[i]; }
    const lum = (c) => .25 * c[0] + .65 * c[1] + .1 * c[2]; this.run(P.meter, this.eye[1], { uT: down.at(-1).t, uB: this.eye[0].t, uRef: .30 * lum(L.uHor) + .14 * lum(L.uZen) + .002, uEase: this.fresh ? 1 : dt ? 1 - Math.exp(-dt / 1.1) : .06 }); this.eye.reverse(); this.fresh = false;
    this.run(P.show, { fb: null, w, h }, { uT: this.pic.t, uB: from.t, uE: this.eye[0].t, uPx: [w, h], uSeed: (t * 7.13) % 17 }); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  }
}
// In ocean.js's sky: the finished clouds, light in rgb and how much of the sky still shows through in a.
export const DOMED = `#define DOME
uniform sampler2D uDomeA, uDomeB; uniform float uDomeK; vec4 dome(vec3 d){ vec2 u=vec2(atan(d.z,d.x)/6.2831853,sqrt(asin(clamp(d.y,0.,1.))/1.5707963)), h=.6/vec2(textureSize(uDomeA,0)), g=vec2(h.x,-h.y); return .25*mix(textureLod(uDomeA,u+h,0.)+textureLod(uDomeA,u-h,0.)+textureLod(uDomeA,u+g,0.)+textureLod(uDomeA,u-g,0.),textureLod(uDomeB,u+h,0.)+textureLod(uDomeB,u-h,0.)+textureLod(uDomeB,u+g,0.)+textureLod(uDomeB,u-g,0.),uDomeK); }
`;
