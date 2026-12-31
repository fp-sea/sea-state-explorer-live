// What the boat adds to the sound: water along the hull, the bow meeting a wave, and wind humming in the rigging. Noise is made up; levels are this project's choice.
// PHYSICS: the hum's pitch, 0.185 x wind speed / wire thickness (Strouhal's rule, in Rayleigh 1915), so it climbs with each gust. When the bow slaps comes from the waves (listen.js).
import { wobble } from "./wobble.js?v=20261231155655";
export const WIRES = [.006, .008, .010, .012], hum = (air, d) => .185 * air / d;       // metres: lifelines and halyards to stays, typical sizes; Hz
// With space (headphones) the bow is ahead along the boat's heading and the wires are overhead.
// wires: where the rigging goes, if it needs its own level.
export function boatSound(ctx, out, noise, space = null, aloft = out) {
  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; }, filt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }, to = (p, v, t, tau) => p.setTargetAtTime(v, t, tau);
  const pan = (p) => { if (!ctx.createStereoPanner) return gain(1); const s = ctx.createStereoPanner(); s.pan.value = p; return s; }, source = (at) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.start(0, at); return s; };
  const ahead = space ? space.at(0, { up: -15, boat: true }) : out; if (space) ahead.connect(out);
  const rush = gain(0), low = filt("bandpass", 500, .5), high = filt("highpass", 1800, .5), hiss = gain(.35); source(1).connect(low); low.connect(rush); source(4).connect(high); high.connect(hiss); hiss.connect(rush); rush.connect(ahead);
  // The white water along each side (wash.js), port and starboard: a churning wash that comes in patches. Made the first time it is sent.
  let sides = null; const churned = () => [-1, 1].map((k) => { const top = filt("lowpass", 5200, .5), g = gain(0), w = wobble(ctx, .5, 5, .55), p = space ? space.at(65 * k, { up: -25, boat: true }) : pan(0), a = filt("bandpass", 420, .5), b = filt("bandpass", 1500, .45), ga = gain(1.5), gb = gain(.6); for (const [f, v, t] of [[a, ga, 2], [b, gb, 5]]) { source(t + k + Math.random()).connect(f); f.connect(v); v.connect(top); } top.connect(g); g.connect(w.node); w.node.connect(p); p.connect(out); w.depth.value = 1; return { k, g, p, top }; });
  const wires = WIRES.map((d, i) => { const f = filt("bandpass", 200, 16), g = gain(0), p = space ? space.at([-90, 90, -20, 160][i], { up: [20, 20, 55, 55][i], boat: true }) : pan([-.6, .5, -.2, .3][i]); source(2 + i * 1.7).connect(f); f.connect(g); g.connect(p); p.connect(aloft); return { d, f, g }; });
  function slap(t, v) {                                                     // a low thump, then thrown water
    for (const [type, f0, f1, vol, secs] of [["lowpass", 260, 70, 1.6, .16], ["bandpass", 1500, 700, .45, .5]]) { const s = ctx.createBufferSource(), f = filt(type, f0, .7), g = gain(0); s.buffer = noise; s.loop = true; s.connect(f); f.connect(g); g.connect(ahead); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + secs); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + .015); g.gain.setTargetAtTime(0, t + .03, secs / 2); s.start(t, Math.random() * 8); s.stop(t + secs * 4); }
  }
  // speed: through the water, m/s; surge: how fast the hull is rising or falling, m/s; air: the wind aboard with gusts, m/s; hit: 0, or how hard the bow just met a wave, up to 1
  // wash: [port, starboard], how white the water beside her is, 0..1; look: where the view points off the bow, degrees
  return { tick(t, { speed, surge, air, hit, wash, look = 0 }) {
    const v = Math.min(speed / 3.6, 1.3); to(rush.gain, (wash ? .16 : .5) * v * v * (1 + Math.min(.8, Math.abs(surge) * .6)), t, .15); to(low.frequency, 350 + 450 * v, t, .3);
    if (wash) { sides ??= churned(); for (const s of sides) { const W = wash[(s.k + 1) / 2]; to(s.g.gain, .85 * W ** 1.4, t, .08); to(s.top.frequency, 2200 + 4200 * W, t, .1); if (s.p.pan) to(s.p.pan, .7 * Math.sin((65 * s.k - look) * Math.PI / 180), t, .1); } }
    for (const w of wires) { to(w.f.frequency, Math.max(40, hum(air, w.d)), t, .25); to(w.g.gain, .012 * Math.min((air / 10.3) ** 3, 7) / (.2 * Math.sqrt(1.57 * Math.max(40, hum(air, w.d)) / 16 / (ctx.sampleRate / 2))), t, .3); }      // the divisor is how much of the noise the filter lets through
    if (hit) slap(t, hit);
  } };
}
