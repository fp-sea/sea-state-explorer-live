// Sails flapping: when they shake, how fast, and the noise. Used by listen.js on every page with a boat.
// PHYSICS: how fast a loose edge shakes: 0.53 x wind speed / its length, measured on one flag in a wind tunnel (Raynaud and Mulleners 2026). A real sail is bigger, heavier and held on more sides.
// SIMPLIFIED: when it happens. Four causes, each a share of the time from 0 to 1: pointed too close to the wind, a jib hidden behind the main downwind, light wind that can't hold the sail against the roll, and gusts in a strong wind.
// FOR SOUND ONLY: the noise, its level, how long each bout lasts, and every threshold below. We found no measurements of flapping sails.
// Taken as ideas from sail-physics-explorer (src/audio/levels.ts, soundEngine.ts @8d343e9): loudness rises with the square of the wind and with how much cloth is loose; each sail is heard from its own place; the noise sits in the middle of the range. The code is new.
import { sailing } from "./boat.js?v=20261231155655";
export const KT = 1.94384, LOOSE = { main: 2.9, jib: 2.1, kite: 4.2 };                  // m of cloth that shakes, our choice: the main is slower and deeper
const ease = (x, a, b) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export const beats = (air, long = LOOSE.main) => Math.min(5, Math.max(.6, .53 * air / long));                         // flaps a second, there and back; air in m/s
// off: degrees the true wind is off the bow. kt: true wind. gust: 0 in a lull to 1 in a full gust. roll: how fast the hull rises or falls, m/s.
// kite: with a spinnaker up, that is the sail hidden behind the main. It starts sooner: sailmakers warn of it from about 135 degrees felt aboard (source cw-asym-trim-2016). How often is our guess. kite "pole": a pole holds the sail out to windward of the main, so it is hidden less (our guess).
export function causes({ off, kt, gust = 0, roll = 0, kite = false }) {
  if (kt < 1 || !sailing(0, off)) return { close: 0, behind: 0, slack: 0, over: 0 }; const a = Math.abs(off);
  // closer than she can sail, her sails are down and she motors: nothing to flap
  return { close: .9 * (1 - ease(a, 36, 52)), behind: kite === "pole" ? .12 * ease(a, 160, 178) : kite ? .45 * ease(a, 142, 168) : .3 * ease(a, 155, 172), slack: .5 * (1 - ease(kt, 5, 10)) * ease(Math.abs(roll), .05, .4), over: .45 * ease(kt, 14, 34) * (.35 + .65 * gust) };
}
export function shake(o) { const c = causes(o); return Math.min(.95, 1 - (1 - c.close) * (1 - c.behind) * (1 - c.slack) * (1 - c.over)); }
// Bouts that come and go: over a long time the sails are shaking for the share of it that shake() gives, 1 to 4 seconds at a go.
export function bouts(rnd = Math.random) {
  let on = false, was = null;
  return (t, share) => { const dt = was === null ? 0 : Math.min(.5, Math.max(0, t - was)); was = t; const long = 1 + 3 * share;
    if (on) { if (share <= 0 || rnd() < dt / long) on = false; } else if (share > .01 && rnd() < dt * share / (1 - share) / long) on = true; return on; };
}
// One sail's flapping, shared by the picture (lively.js, ocean.js) and the sound. The back edge cracks each time it reaches the end of a swing and is snatched back, so twice a flap.
// phase counts flaps. SNAP is where in each half flap the drawn edge, two fifths of the way up, stops and turns: it follows from the ripple in ocean.js, sin(2 pi (phase - 1.25) + 2.6 x .4).
export const SNAP = (.25 + 1.25 - 2.6 * .4 / (2 * Math.PI)) % .5;
export class Flog {
  constructor(long, rnd = Math.random) { this.long = long; this.rnd = rnd; this.seed = rnd() * 99; this.phase = rnd(); this.k = this.want = this.wob = this.rush = 0; this.fast = false; this.base = 0; this.plan = [[.5, 1]]; this.hz = 0; }
  // Flurries: when she is really flapping, the cloth breaks into quick runs of a second or so, up to about 2.3 times the usual rate, then slows again. From a sailor's account, not a measurement.
  // want: how far the sail should be rippling now, 0..1. The rate wanders by about a tenth, and no two swings are the same size: real cloth is not a metronome.
  step(dt, air, want) {
    if (!(dt > 0)) return; this.want = want; this.k += (want - this.k) * Math.min(1, dt / (want > this.k ? .15 : .35)); this.wob += -this.wob * Math.min(1, dt / .7) + (this.rnd() - .5) * .42 * Math.sqrt(Math.min(dt, .1));
    this.fast = this.fast ? want > .2 && this.rnd() > dt / 1.3 : this.rnd() < dt * want ** 2 / 1.1; this.rush += ((this.fast ? want : 0) - this.rush) * Math.min(1, dt / .25);
    this.plan.push([dt, (1 + Math.max(-.3, Math.min(.3, this.wob))) * (1 + 1.3 * this.rush)]); this.base = beats(air, this.long);      // how fast it will go half a second from now
    for (let left = dt; left > 1e-9;) { const s = this.plan[0], d = Math.min(left, s[0]); this.hz = this.rate(s[1]); this.phase += this.hz * d; left -= d; if ((s[0] -= d) < 1e-9 && this.plan.length > 1) this.plan.shift(); }
  }
  size(n) { const x = Math.sin(n * 12.9898 + this.seed) * 43758.5453; return .5 + .5 * (x - Math.floor(x)); }      // of swing n: known ahead, so the sound can be made ready in time
  get n() { return Math.floor((this.phase - SNAP) * 2); }                    // the last crack
  get reach() { const n = this.n, f = (this.phase - SNAP) * 2 - n; return this.k * (this.size(n) + (this.size(n + 1) - this.size(n)) * f * f * (3 - 2 * f)); }
  rate(m) { return Math.min(7, this.base * m); }
  until(n) { let need = SNAP + n / 2 - this.phase, t = 0; for (const [d, m] of this.plan) { const r = this.rate(m); if (need <= r * d) return t + need / Math.max(r, .1); need -= r * d; t += d; } return t + need / Math.max(this.rate(this.plan.at(-1)[1]), .1); }   // seconds to crack n, from the plan
}
// The noise of one swing, made once and played many times: cloth sweeping through the air, the crack as it is snatched back, a thump from the whole sail, and a few loose slaps after. The crack is LEAD seconds in.
export const LEAD = .1;
export function crack(rate, big, rnd = Math.random) {
  const N = Math.round(rate * .42), out = new Float32Array(N), f0 = big ? 1 : 1.35;
  const add = (t0, vol, f, q, env) => { let lo = 0, bp = 0; const g = 2 * Math.sin(Math.PI * Math.min(f, rate / 7) / rate), d = 1 / q, a = Math.max(0, Math.round(t0 * rate)); for (let i = a; i < N; i++) { const e = env((i - a) / rate); lo += g * bp; bp += g * ((rnd() * 2 - 1) - lo - d * bp); out[i] += vol * e * bp; } };
  const drop = (rise, fall) => (t) => t < rise ? t / rise : Math.exp(-(t - rise) / fall);
  add(0, .55, 520 * f0, .7, (t) => t < LEAD ? (t / LEAD) ** 1.7 : Math.exp(-(t - LEAD) / .045));
  add(LEAD - .003, big ? 5.5 : 3, big ? 95 : 140, 1, drop(.006, big ? .055 : .038));
  add(LEAD - .006, 1.15, 820 * f0, .8, drop(.008, .034)); add(LEAD - .003, .16, 2300 * f0, .7, drop(.005, .014));
  for (let i = 0, t = LEAD; i < 4; i++) { t += .018 + .04 * rnd(); add(t, (.34 - .06 * i) * (.4 + .6 * rnd()), (750 + 800 * rnd()) * f0, 1, drop(.005, .016)); }
  const end = Math.round(rate * .05); let top = 0; for (let i = 0; i < N; i++) { if (i > N - end) out[i] *= (N - i) / end; top = Math.max(top, Math.abs(out[i])); } for (let i = 0; i < N; i++) out[i] /= top; return out;
}
export function sailSound(ctx, out, noise, space = null, rnd = Math.random) {
  const all = ctx.createGain(); all.gain.value = 1.35; all.connect(out); const bout = bouts(rnd); let on = false, was = null, own = null;
  const S = ["main", "jib"].map((k) => { const big = k === "main", takes = Array.from({ length: 6 }, () => { const d = crack(ctx.sampleRate, big, rnd), b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.getChannelData(0).set(d); return b; }), at = space ? space.at(0, { up: big ? 45 : 25, boat: true }) : ctx.createStereoPanner?.() || ctx.createGain(); at.connect(all); return { k, big, takes, at, last: null, side: 0 }; });
  const play = (s, t, v) => { const b = ctx.createBufferSource(), g = ctx.createGain(), r = .92 + .16 * rnd(), t0 = t - LEAD / r, now = ctx.currentTime, late = Math.max(0, now + .003 - t0); if (late > LEAD) return; b.buffer = s.takes[Math.floor(rnd() * s.takes.length)]; b.playbackRate.value = r; g.gain.value = v; b.connect(g); g.connect(s.at); b.start(t0 + late, late * r); };
  return { get on() { return on; }, tick(t, o) {                              // o: shake()'s list; air: the wind aboard, m/s; cloth: the two sails in the picture (lively.js). With no picture it shakes a pair of its own. lee: the side the sails are on, 1 starboard; look: where the view points off the bow, degrees
    let C = o.cloth; if (C) on = C.main.want > 0 || C.jib.want > 0; else { const dt = was === null ? 0 : Math.min(.5, t - was); on = o.on ?? bout(t, shake(o)); C = own ??= { main: new Flog(LOOSE.main, rnd), jib: new Flog(LOOSE.jib, rnd) }; C.main.step(dt, o.air, on ? .7 : 0); C.jib.step(dt, o.air, on ? .7 : 0); } was = t;
    const loud = Math.min(1.8, Math.max(.06, (o.air / 14) ** 2)), delay = Math.min(.3, ctx.outputLatency || ctx.baseLatency || 0);      // wireless earbuds play late, so each crack is sent early by as much as the browser says they lag
    for (const s of S) { const f = C[s.k], side = o.lee || 0; if (side !== s.side) { s.side = side; space?.move(s.at, side * (s.big ? 75 : 25)); } if (s.at.pan) s.at.pan.setTargetAtTime(.6 * Math.sin((side * (s.big ? 75 : 25) - (o.look || 0)) * Math.PI / 180), t, .1);
      if (s.last === null || s.f !== f || s.last > f.n + 9) { s.last = f.n; s.f = f; } const v = (f.k + f.want) / 2;
      for (let n = Math.max(s.last, f.n) + 1, w; (w = f.until(n)) < .06 + LEAD * 1.1 + delay; n++) { s.last = n; if (v > .04) play(s, t + w - delay, loud * v * f.size(n) ** 1.7 * (s.big ? 1 : .7)); } }
  } };
}
