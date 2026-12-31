// COPIED FROM: alenuihaha_wx sea_sound.js@30df071 (added: the export line, s.breaks, and separate levels for waves and wind, optional sound all round for headphones: space.js, the whitecap rule of measured.js, thunder, s.puffs, wind that comes in puffs, and s.blow, how many times louder the wind is). For sound only.
// The sound of the sea, made from the forecast's numbers (no recordings): filtered noise in four layers. The swell is
// a low surge and the wind sea a fuller wash, each rising and falling with its own waves; the wind is a hiss that
// brightens as it blows harder; the tallest crests break, as many as observers count at sea. Levels are on one fixed
// scale, so two hours or two places can be compared. tick(t, s) sets everything for the moment t on ctx's clock:
// s = {zw, zs: the wind sea's and the swell's surface in units of Hs/4, whs, wper, shs, sper: m and s,
// rain: 0..1, optional; kt, gust: the 10 m wind and gust, crest: the height (as zw) a wind-sea crest must top to break, mute: true
// leaves the wind's own sound out (it still breaks the crests), breaks: a list of crests breaking now, each {vol: 0..1, pan: -1..1}.
// With that list, only those break; without it, breaks come at random at the rate observers count}.
// Checked 25 Dec 2026 on the page's own four minutes: the loudness follows each wave
// line with the forecast's period; wind noise gains 12 dB per doubling of the wind and falls 6 dB an octave above a few
// hundred Hz, as measured at the ear (J. Am. Acad. Audiol. 28, 46, 2017).
// The share of waves that break: none in light wind, then the 10-16% Holthuijsen and Herbers (1986) saw in open sea.
import { whitecaps } from "./measured.js?v=20261231155655"; import { wobble } from "./wobble.js?v=20261231155655";
const breakShare = kt => kt < 10 ? 0 : kt < 16 ? (kt - 10) / 6 * .10 : Math.min(.10 + (kt - 16) / 14 * .06, .16);
// With space, the waves come from four sides (s.round: [{zw, zs}] north, east, south, west) and each break from its own bearing. Wind stays as it was: that noise is made at the ear.
function seaSound(ctx, out, rnd = Math.random, space = null) {
  const sr = ctx.sampleRate, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
  // a loop of noise, its end faded into its start so the join is silent, at an RMS of 0.2
  const loop = (secs, brown) => {
    const c = Math.exp(-6.2832 * 220 / sr), n = Math.round(secs * sr), f = Math.round(sr / 2), a = new Float32Array(n + f); let y = 0;
    for (let i = 0; i < a.length; i++) { const w = rnd() * 2 - 1; a[i] = brown ? (y = c * y + w) : w; }
    const b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let q = 0;
    for (let i = 0; i < n; i++) { const k = i / f; d[i] = i < f ? a[i] * Math.sqrt(k) + a[n + i] * Math.sqrt(1 - k) : a[i]; q += d[i] * d[i]; }
    const g = .2 / Math.sqrt(q / n); for (let i = 0; i < n; i++) d[i] *= g;
    return b; };
  const WHITE = loop(11, false), BROWN = loop(13, true);
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filt = (type, f, q = .5) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const pan = p => { if (!ctx.createStereoPanner) return gain(1); const s = ctx.createStereoPanner(); s.pan.value = p; return s; };
  const master = gain(0), lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 12; lim.attack.value = .01; lim.release.value = .3;
  const bus = gain(.62); bus.connect(lim); lim.connect(master); master.connect(out);
  const waves = gain(1), air = gain(1); waves.connect(bus); air.connect(bus); let gusty = 0;     // so each can be switched off
  // one steady layer: the same loop twice from different places, left and right, through one filter and one level
  const layer = (buf, f, dest = waves) => { const g = gain(0);
    [-.7, .7].forEach((p, i) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
      const q = pan(p); s.connect(q); q.connect(f); s.start(0, (i * .5 + rnd() * .4) * buf.duration); });
    f.connect(g); g.connect(dest); return {f, g}; };
  const side = (buf, f, dest) => { const g = gain(0), s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(f); s.start(0, rnd() * buf.duration); f.connect(g); g.connect(dest); return {f, g}; };
  const make = (one, dest) => ({swell: one(BROWN, filt('lowpass', 300), dest), wash: one(BROWN, filt('lowpass', 700), dest), foam: one(WHITE, filt('highpass', 3000), dest)});
  const sides = space ? [0, 90, 180, 270].map(b => { const p = space.at(b, {up: -10}); p.connect(waves); const part = gain(.48); part.connect(p); return make(side, part); }) : [make(layer, waves)];
  const wind = layer(BROWN, filt('highshelf', 500), air), rain = layer(WHITE, filt('bandpass', 5200, .45), air);
  // ADDED: puffs. The hiss swells and drops, and a low buffeting comes to each ear on its own. Made the first time s.puffs is sent; without it the wind is as it was.
  let puff = null; const puffs = () => { wind.g.disconnect(); const all = wobble(ctx, .15, 2.2, .75, rnd); wind.g.connect(all.node); all.node.connect(air); const low = [-.85, .85].map(p => { const s = ctx.createBufferSource(), f = filt('lowpass', 150), g = gain(0), w = wobble(ctx, .35, 5, 1.15, rnd), q = pan(p); s.buffer = BROWN; s.loop = true; s.connect(f); f.connect(g); g.connect(w.node); w.node.connect(q); q.connect(air); w.depth.value = 1; s.start(0, rnd() * 12); return g; }); return { all, low }; };
  const to = (p, v, t, tau) => p.setTargetAtTime(v, t, tau);
  // one breaking crest: a rush that opens quickly, then thins out as the foam fizzes away
  function crash(t, vol, p, secs, bearing) {
    const s = ctx.createBufferSource(), f = filt('lowpass', 500, .4), g = gain(0), q = space && bearing !== undefined ? space.at(bearing, {up: -10}) : pan(p);
    if (space) s.onended = () => space.drop(q);
    s.buffer = WHITE; s.loop = true; s.connect(f); f.connect(g); g.connect(q); q.connect(waves);
    f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(4200, t + .45); f.frequency.exponentialRampToValueAtTime(1300, t + secs);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .4); g.gain.setTargetAtTime(0, t + .5, secs / 4);
    s.start(t, rnd() * 10); s.stop(t + secs * 1.5 + .5); }
  // thunder: a low rumble in uneven rolls, longer and duller the farther off it is. ADDED here, for sound only; goes with the wind switch
  function thunder(t, nm) {
    const s = ctx.createBufferSource(), f = filt('lowpass', clamp(700 / (.4 + nm), 90, 700), .5), g = gain(0), top = 3 / (1 + .6 * nm), secs = 3 + 2 * nm; s.buffer = BROWN; s.loop = true; s.connect(f); f.connect(g); g.connect(air);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(top * (nm < 1 ? 1 : .6), t + .06 + .25 * nm); for (let k = 1; k < 7; k++) g.gain.linearRampToValueAtTime(top * (.35 + .65 * rnd()) * (1 - k / 7.5), t + .1 + .25 * nm + secs * k / 7); g.gain.setTargetAtTime(0, t + .1 + .25 * nm + secs * 6 / 7, .7);
    s.start(t, rnd() * 10); s.stop(t + secs + 5); }
  let armed = true, was = null, breaks = 0, here = 0;
  function tick(t, s) {
    const dt = was == null ? 0 : clamp(t - was, 0, .5); was = t;
    // sent: a gust called for at this moment, { on: 0..1, to: times the mean }, taking over from the wandering as on nears 1.
    // now: the wind this second (kt), from the sea on screen. Without it, the wind wanders between the model's mean and its gust over tens of seconds
    const w3 = (Math.sin(t / 3.1) + Math.sin(t / 5.3 + 1) + Math.sin(t / 7.7 + 2)) / 3, g = clamp((w3 + .1) / .7, 0, 1);
    const own = s.now ?? s.kt + Math.max(s.gust - s.kt, 0) * g * g * (3 - 2 * g), kt = s.sent ? own + (s.sent.to * s.kt - own) * s.sent.on : own, U = kt / 1.943844; gusty = U;
    const W = clamp(whitecaps(U) / 100, 0, .3);                 // whitecap share, as in the picture
    const lift = z => .3 + .7 * clamp((z + 1.6) / 4, 0, 1.2) ** 1.5;    // quiet in the trough, full on the crest
    sides.forEach(({swell, wash, foam}, i) => { const z = s.round && space ? s.round[i] : s, mw = lift(z.zw), ms = lift(z.zs);
    to(swell.g.gain, s.shs > .05 ? .75 * clamp(s.shs / 4, 0, 1.5) * ms : 0, t, .3);
    to(swell.f.frequency, 200 + 350 * ms, t, .3);
    to(wash.g.gain, s.whs > .05 ? 1.1 * clamp(s.whs / 4, 0, 1.5) * mw : 0, t, .15);
    to(wash.f.frequency, 1500 * (7 / clamp(s.wper, 3, 14)) ** .7 * (.5 + .8 * mw), t, .15);
    to(foam.g.gain, W > .002 && s.whs > .05 ? .8 * Math.sqrt(W) * mw : 0, t, .2); });
    to(wind.g.gain, s.mute ? 0 : (s.blow || 1) * .45 * (1 - .25 * (s.puffs || 0)) * clamp(kt / 35, 0, 1.4) ** 1.8, t, .5);
    if (s.puffs) { puff ??= puffs(); to(puff.all.depth, s.puffs, t, .3); for (const g of puff.low) to(g.gain, s.mute ? 0 : (s.blow || 1) * .27 * s.puffs * clamp(kt / 35, 0, 1.4) ** 1.8, t, .5); }
    to(rain.g.gain, .34 * clamp(s.rain || 0, 0, 1) ** 1.3, t, .4);      // rain on the water and deck, goes with the wind switch
    to(wind.f.gain, 20 * Math.log10(clamp(kt / 15, .5, 3)), t, .5);      // the turbulence quickens with the wind
    if (s.thunder) thunder(t, s.thunder);
    if (s.breaks) { for (const b of s.breaks) { crash(t, b.vol * clamp(s.whs / 3, .2, 1.3), b.pan, 1.5 + s.whs * .6, b.bearing); breaks++; } return; }
    if (W > .002 && s.whs > .05) {
      const big = clamp(s.whs / 3, .2, 1.3);
      if (rnd() < 12 * W * dt) { crash(t, (.08 + .22 * rnd()) * big, rnd() * 1.8 - .9, 1.5 + s.whs * .6, rnd() * 360); breaks++; }            // round about
    }
    if (armed && s.whs > .05 && s.zw > (s.crest ?? 9)) {                 // here
      armed = false; here++; crash(t, .9 * clamp(s.whs / 3, .2, 1.3), rnd() * .8 - .4, 2 + s.whs, rnd() * 60 - 30); }
    if (s.zw < 0) armed = true; }
  return {tick, master, bus, waves, air, noise: WHITE, get gusty() { return gusty; }, get breaks() { return breaks; }, get here() { return here; },
    fade: (v, t, tau) => { master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(v, t, tau); }}; }

export { seaSound, breakShare };
