// White water along her side: the bow turns the sea over, throws it out, and she sails past the foam it leaves. Seen on video from a Cape George 31.
// FROM THE PHYSICS: how high a wave her bow makes at this speed (wake.js, so each hull has its own); how deep the bow goes in and how fast (lively.js); that foam stays on the water while she moves on, so each patch is as old as the time since her bow passed it.
// FOR LOOKS, by eye: how white it turns, how far it spreads, how long it lasts. Her motion, the graphs and the sound don't feel it.
import { lean } from "./surge.js?v=20261231155655";
export const STEP = .7, KEPT = 64;                                          // metres sailed between remembered places, and how many: about 43 m of her side. By distance, not time, so the foam lies still on the water while she surges
// How strongly the bow turns water over now, 0..1. crest: height of her own bow wave, m. rel: water at the bow above its usual level, m. climb: how fast it rises, m/s. hit: what is left of the last blow, 0..1.
export const churn = (crest, rel = 0, climb = 0, hit = 0) => { const own = Math.min(1, crest / .2); return Math.min(1, Math.max(0, own * (.5 + Math.max(-.3, Math.min(.5, rel * .9)) + .3 * Math.max(0, Math.min(1, climb))) + .75 * hit * Math.min(1, own + .3))); };
// Share for each side [port, starboard]: heeled, the low side is pressed in deeper and makes most of it. lean: degrees, starboard down +.
export const sides = (lean) => { const k = .7 * Math.min(1, Math.abs(lean) / 9); return lean > 0 ? [1 - k, 1] : [1, 1 - k]; };
export class Wash {
  constructor() { this.clear(); }
  clear() { this.mem = null; this.part = 0; this.hit = 0; }
  // o: the scene; m: what the bow is doing (lively.js); blow: strength of a new hit, 0 if none
  step(o, dt, m, blow) {
    const crest = o.wake?.crest; if (!Number.isFinite(crest) || !o.boat.on) return this.clear(); this.lean = lean(o.boat.deg, o.field.windFrom, o.field.wind, o.gust ?? o.field); const s = sides(this.lean);
    if (!this.mem) { const w = churn(crest); this.mem = Array.from({ length: KEPT }, () => [w * s[0], w * s[1]]); }
    this.hit = Math.max(blow, this.hit * Math.exp(-dt / .5)); const w = this.now = churn(crest, m.rel, m.climb, this.hit), M = this.mem; const far = o.step ? Math.hypot(...o.step) : o.boat.speed * dt; this.part += far < 60 ? far : 0; for (let i = 0; this.part >= STEP && i < KEPT; i++) { this.part -= STEP; M.unshift([w * s[0], w * s[1]]); M.length = KEPT; } M[0] = [w * s[0], w * s[1]];
  }
  // For the sound: how white the water is by the cockpit and at the bow together, [port, starboard]
  beside(o) { const M = this.mem; if (!M) return undefined; const j = Math.min(KEPT - 1, Math.round(o.B.water * .6 / STEP)); return [0, 1].map((i) => Math.min(1, .65 * M[0][i] + .5 * M[j][i])); }
  uniforms(o) { const a = this.buf ??= new Float32Array(KEPT * 2); if (this.mem) this.mem.forEach((m, i) => a.set(m, i * 2)); return { uWa: a, uWd: [o.B.beam / 2 * .92, o.B.water, 1 - this.part / STEP, this.mem && o.boat.on ? 1 : 0] }; }
}
// For both halves of the sea's shader, after WAKE. wash(): x solid white, y older foam, z how high the tumbling water stands (m). rag: noise about 0, for a torn edge. cell: how far apart the drawn points are (m), so the raised lip is never narrower than they can carry.
// Entry 1 was laid down uWd.z steps short of one step ago; entry 0 is what the bow does now.
export const WASH = `uniform vec4 uWa[${KEPT / 2}], uWd;
float shed(int i, bool right){ i=clamp(i,0,${KEPT - 1}); vec4 v=uWa[i>>1]; vec2 p=(i&1)==0?v.xy:v.zw; return right?p.y:p.x; }
vec3 wash(vec2 x, float rag, float cell){ vec3 r=vec3(0.); if(uWd.w<=0.||uWs.x<=0.||dot(x,x)>3600.) return r; for(int i=0;i<2;i++){ if(uWm[i].z<=0.) continue; vec2 q=astern(i,x); float a=q.x+uWd.y*.5, t=a/uWs.w, k=held(i,q.x); if(a<=0.||a>${((KEPT - 2) * STEP).toFixed(1)}||abs(q.y)>8.||k<=0.) continue;
  float n=a/${STEP}+uWd.z, l=floor(n); int j=int(l); float W=mix(shed(j,q.y>0.),shed(j+1,q.y>0.),n-l); if(W<.02) continue;
  float u=a/uWd.y, b=uWd.x*pow(max(1.-pow(1.-min(u*2.,1.),2.),0.),.7)*(1.-.4*smoothstep(.5,1.,u))*(1.-smoothstep(1.,1.7,u)), y=abs(q.y)-b, e=(.35+3.9*W)*(1.-exp(-1.7*t))+.28*sqrt(t), z=y+rag*(.35+.9*W)*min(1.,t*2.);
  float in1=1.-smoothstep(e*.72,e*1.12,z), old=exp(-t/(2.+6.*W)), new1=exp(-t/(1.2+2.6*W)); k*=smoothstep(0.,.12,t)*(1.-smoothstep(${((KEPT - 2) * STEP - 10).toFixed(1)},${((KEPT - 2) * STEP).toFixed(1)},a));
  float w0=.18+.28*e, w1=max(w0,1.6*cell), lip=(z-e*.7)/w1; r=max(r,k*vec3(in1*smoothstep(.05,.42,W)*new1,in1*min(1.,.45+1.5*W)*old,W*(.62*w0/w1*exp(-lip*lip)+.22*in1)*exp(-t/(.9+.8*W))*smoothstep(0.,.3,t))); } return r; }
`;
