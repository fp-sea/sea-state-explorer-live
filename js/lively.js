// What the boat does as she meets the sea: spray thrown up when her bow meets a wave, and sails that shake. listen.js makes the noise of the same moments, so what is seen is what is heard.
// FROM THE WAVES AND WIND: when the bow meets a wave and how fast the water climbs it; when the sails shake (sail_sound.js).
// FOR LOOKS, drawn by eye: how much water flies, how far, and how deep the sails ripple. The hull here never truly slams, so the spray doesn't measure how wet she would be.
// The idea of a burst sized by the hit, blown off by the wind, and of a ripple that grows toward the back edge comes from sail-physics-explorer (src/scene/spraySystem.ts, sailSurface.ts @8d343e9); the code is new.
import { ride, heading, windAngle, hullTable, BOATS } from "./boat.js?v=20261231155655";
import { floatAt } from "./field.js?v=20261231155655";
import { Wash } from "./wash.js?v=20261231155655";
import { shake, bouts, causes, Flog, LOOSE } from "./sail_sound.js?v=20261231155655";
export const LASTS = 2.6, LEAST = .3, KT = 1.94384;                          // s a burst is drawn; the weakest hit that throws water
// The bow meeting a wave: how hard, 0..1, at the moment the water climbs the bow quickly. rel is the water at the bow less the bow's own height. The hull here never slams, so the limits are low, set to separate heading into a sea from running with it.
// r: her ride at this moment, if already worked out.
export function bow(B) {
  let was = null, up = false, rest = -9; const a = B.water / 2;
  return (F, x, z, t, boat, r = ride(F, x, z, boat.deg, t, B, boat.speed ?? 0)) => { const [hx, hz] = heading(boat.deg), rel = floatAt(F, x + hx * a, z + hz * a, t).y - r.y - r.pitch * a, o = { hit: 0, surge: 0, rel, climb: 0 };
    if (was && t > was.t && t - was.t < .5) { const v = (rel - was.rel) / (t - was.t); o.climb = v; o.surge = (r.y - was.y) / (t - was.t); if (rel > .06 && v > .27 && !up && t - rest > .8) { up = true; rest = t; o.hit = Math.min(1, v / 1.12); } if (rel < 0) up = false; }
    was = { t, rel, y: r.y }; return o; };
}
// How strongly a hit throws water, 0..1: nothing for a nudge, and less when she is slow.
export const throws = (hit, speed) => hit < LEAST ? 0 : ((hit - LEAST) / (1 - LEAST)) ** 1.3 * Math.min(1, .25 + speed / 3.5);
const power0 = (L, t, dt) => L.reduce((s, b) => s + (t - b.t < .8 ? .07 * b.power * dt / .8 : 0), 0);
// How far each sail ripples, 0..1, while a bout lasts. A jib hidden behind the main shakes alone; the other causes shake both.
export function ripple(o) { const c = causes(o), all = 1 - (1 - c.close) * (1 - c.slack) * (1 - c.over), jib = 1 - (1 - all) * (1 - c.behind), size = (k) => k < .02 ? 0 : Math.min(1, .22 + .85 * k); return { main: size(all), jib: size(jib) }; }

// sit, in each burst: how she lies while its drops climb (the first half second): sine of her lean (starboard down +), how far the bow is under and how far it has slid to starboard (m). turn: how much the deck climbs, and swings to starboard, for each metre aft.
// Her rail near the bow, so that spray goes round the flare and not through the deck: half breadth and height above the waterline (m), from 1 m ahead of the waterline's front end to 4.5 m behind it, every half metre.
export function edge(kind) { const { T } = hullTable(kind), B = BOATS[kind], n = T.length / 4 - 1; return Array.from({ length: 12 }, (_, k) => { const s = (B.length / 2 - B.water / 2 - 1 + k / 2) / B.length * n, i = Math.max(0, Math.min(n - 1, Math.floor(s))), f = s - i, at = (c) => T[4 * i + c] * (1 - f) + T[4 * i + 4 + c] * f; return s < 0 ? [0, T[0]] : [at(1), at(0)]; }).flat(); }
const N = 7000, SPRAY_VS = (C) => C + `uniform mat4 uVP; uniform vec3 uCam,uT; uniform vec2 uWay, uAir; uniform vec4 uGo; uniform float uPx, uLee; uniform vec2 uEdge[12]; uniform vec3 uSit; uniform vec2 uTurn; out float vA; flat out int vF; flat out vec4 vR;
float h(float n){ return fract(sin(n*91.345+uGo.z*7.13)*47453.5); }
vec2 railAt(float aft, float s){ float g=clamp((aft+1.)*2.,0.,10.99); int i=int(g); vec2 r=mix(uEdge[i],uEdge[i+1],fract(g)); return vec2(max(0.,r.x+s*(uSit.x*r.y+uSit.z+uTurn.y*aft)),max(.15,r.y-s*uSit.x*r.x-uSit.y+uTurn.x*aft)); }
void main(){ int id=gl_VertexID; float i=float(id), a=h(i), b=h(i+.31), c=h(i+.57), d=h(i+.83), e=h(i+.19), pw=uGo.y, t; vF=id%14==0?1:0; gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vA=0.; vR=vec4(0.,1.,b,d);
  if(d>.25+.75*pw) return; vec3 on=vec3(uWay.x,0.,uWay.y), side=vec3(-uWay.y,0.,uWay.x); float j=floor(a*90.), ja=h(j+3.1), jb=h(j+5.7), jc=h(j+8.3), jd=h(j+9.9), s=ja<.5-.36*uLee?-1.:1.;      // fingers of water, each with its own start and way
  float aft=jb*jb*1.5-.25; t=uGo.x-(aft*.12+.05+.16*c); if(t<0.) return; float push=(2.+9.5*pw*(.35+.65*jc))*(1.+.2*s*uLee)*(.22+.78*sqrt(b)), lift=radians(40.+34.*jd);
  vec3 v=(side*s*cos(lift)*(.75+.25*pw)+vec3(0.,sin(lift),0.))*push+on*uGo.w*(.85+.35*e)+(vec3(c,e,h(i+.71))-.5)*.7, p=uT-on*aft+side*s*(.10+.36*max(aft,0.)), air=vec3(uAir.x,0.,uAir.y); float drag=vF==1?1.9:mix(1.2,.35,c), k=(1.-exp(-drag*t))/drag;
  // Each drop starts just outside the rail, where the rail will be when the drop is level with it: by then she has sailed on, so it is beside a wider part of her, and she has rolled. The wind takes hold once it is clear, and may then bring it back over the deck.
  float late=aft*.12+.05+.16*c, fall=vF==1?1.2:4.9, fore=dot(v,on), rise=max(v.y,.1); p+=on*uGo.w*late; vec2 rail=railAt(aft,s); float clear=rail.y/rise;
  for(int n=0;n<3;n++){ clear=min(1.,(rail.y+.12+fall*clear*clear)/(rise*max(.3,1.-.5*drag*clear))); rail=railAt(aft+uGo.w*clear-fore*(1.-exp(-drag*clear))/drag,s); }
  p+=side*s*max(0.,rail.x+.16+.2*c-.10-.36*max(aft,0.)); float w0=max(0.,t-clear), wk=w0-(1.-exp(-drag*w0))/drag;
  p+=air*wk*.7+v*k-vec3(0.,(vF==1?1.2:4.9)*t*t,0.); v=air*.7+(v-air*.7)*exp(-drag*t)-vec3(0.,9.8*t,0.); if(p.y<uT.y-.5) return;
  float size, away=length(p-uCam); if(vF==1){ size=.3+1.1*t+.5*c; vA=.09*pw*smoothstep(0.,.12,t)*(1.-smoothstep(.35,1.3+.5*c,t)); } else { size=.009+.038*c*c*c+.012*t; vA=.8*(1.-smoothstep(.9,2.1,t)); }
  vA*=vF==1?smoothstep(2.5,8.,away):smoothstep(.8,3.,away); gl_Position=uVP*vec4(p,1.); float px=uPx*size/max(away,.6); vec4 q=uVP*vec4(p+v*.03,1.); vec2 w=(q.xy/q.w-gl_Position.xy/gl_Position.w); float l=length(w); vR.xy=l>1e-6?w/l:vec2(0.,1.); if(vF==0){ px*=2.4; if(px<2.2){ vA*=px/2.2; px=2.2; } } gl_PointSize=min(vF==1?160.:26.,px); }`;
const SPRAY_FS = (C) => C + `in float vA; flat in int vF; flat in vec4 vR; out vec4 o; uniform sampler2D uNoise; void main(){ vec2 q=(gl_PointCoord-.5)*2.; q.y=-q.y; float a=vA, l;
  if(vF==0){ vec2 w=vec2(dot(q,vR.xy),dot(q,vec2(-vR.y,vR.x))*2.4); a*=smoothstep(1.,.35,length(w)); l=.80+.30*fract(vR.w*17.); }
  else { float n=texture(uNoise,gl_PointCoord*.23+vR.z*vec2(3.7,9.1)).b; a*=smoothstep(1.,.1,length(q)+(.5-n)*1.3); l=.86+.14*q.y; }
  if(a<.01) discard; o=vec4(tone((mix(uHor,uZen,.4)*.95+direct()*(.55+.9*uGlare))*l),a); }`;

// One for each scene. step() after every moving frame; draw() after the boat.
export class Lively {
  constructor(rnd = Math.random) { this.rnd = rnd; this.edges = {}; this.bursts = []; this.hits = 0; this.wet = 0; this.hit = 0; this.surge = 0; this.shaking = false; this.belly = 0; this.cloth = { main: new Flog(LOOSE.main, rnd), jib: new Flog(LOOSE.jib, rnd) }; this.bout = bouts(rnd); this.wash = new Wash(); }
  // o: the scene (ocean.js); P: her pose now. hits counts up, so a listener that looks less often misses none.
  step(o, P, dt) {
    const F = o.field, B = o.B, t = o.t, v = o.way?.v ?? o.boat.speed; if (this.B !== B || this.F !== F) { this.B = B; this.F = F; this.meets = bow(B); this.bursts = []; this.wash.clear(); } if (!(dt > 0)) return;
    const m = this.meets(F, ...o.X, t, { deg: o.head, speed: o.boat.speed }, P); this.surge = m.surge; let blow = 0;
    if (m.hit) { this.hits++; this.hit = m.hit; const power = blow = throws(m.hit, v); if (power) { const h = heading(o.head), a = B.water / 2, w = floatAt(F, o.X[0] + P.T[0] + h[0] * a, o.X[1] + P.T[2] + h[1] * a, t); this.bursts.push({ t, power, v, h, seed: this.rnd() * 9, at: [o.X[0] + P.T[0] + P.R[6] * -a, w.y, o.X[1] + P.T[2] + P.R[8] * -a] }); } }
    for (const b of this.bursts) if (!b.sit || t - b.t < .5) { const a = B.water / 2, x = o.X[0] + P.T[0] - P.R[6] * a - b.at[0], z = o.X[1] + P.T[2] - P.R[8] * a - b.at[2]; b.sit = [-P.R[1], b.at[1] - P.T[1] + P.R[7] * a, z * b.h[0] - x * b.h[1]]; b.turn = [P.R[7], P.R[8] * b.h[0] - P.R[6] * b.h[1]]; }
    this.wash.step(o, dt, m, blow);
    this.wet = Math.min(1, this.wet * Math.exp(-dt / 40) + (power0(this.bursts, t, dt) + .25 * dt * (o.squall?.rain ?? 0)));      // how wet her decks are, for looks: soaked by a burst or rain, dry again in a minute or two
    this.bursts = this.bursts.filter((b) => t >= b.t && t - b.t < LASTS).slice(-3);
    const air = o.air?.felt ?? F.wind, usual = this.usual = this.usual ? this.usual + (air - this.usual) * Math.min(1, dt / 20) : air, over = air / Math.max(usual, .1) - 1, q = this.now = { off: windAngle(o.boat.deg, F.windFrom), kt: F.wind * KT, gust: Math.min(1, Math.max(0, over / .3)), roll: m.surge, air, kite: o.kite && (o.B?.kite?.pole ? "pole" : true) }; this.cloth.jib.long = LOOSE[o.kite ? "kite" : "jib"];
    this.shaking = this.bout(t, shake(q)); const to = this.shaking ? ripple(q) : { main: 0, jib: 0 }; for (const k of ["main", "jib"]) this.cloth[k].step(dt, air, to[k]);
    this.belly += (Math.max(-.3, Math.min(.3, over)) * .22 - this.belly) * Math.min(1, dt / .5);
  }
  get main() { return this.cloth.main.k; } get jib() { return this.cloth.jib.k; }
  get flap() { const { main, jib } = this.cloth; return [main.phase % 500, main.reach, jib.reach, this.belly]; } get flapJib() { return this.cloth.jib.phase % 500; }
  draw(o, VP, eye) {
    if (!this.bursts.length) return; const gl = o.gl, { COMMON, SKY } = o.glsl; this.P ??= o.prog(SPRAY_VS(COMMON), SPRAY_FS(COMMON + SKY)); const b = (o.field.windFrom + 180) * Math.PI / 180, w = o.gust?.wind ?? o.field.wind;
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(o.empty);
    for (const s of this.bursts) { o.use(this.P, { ...o.lightNow, uVP: VP, uCam: eye, uT: [s.at[0] - o.X[0], s.at[1], s.at[2] - o.X[1]], uWay: s.h, uAir: [w * Math.sin(b), -w * Math.cos(b)], uGo: [o.t - s.t, s.power, s.seed, s.v], uPx: o.canvas.height * o.lens, uSit: s.sit, uTurn: s.turn, uEdge: this.edges[o.kind] ??= edge(o.kind), uLee: Math.max(-1, Math.min(1, (this.wash.lean || 0) / 9)), uNoise: o.noise.tex[0] }); gl.drawArrays(gl.POINTS, 0, o.low ? N * .6 | 0 : N); }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
}
