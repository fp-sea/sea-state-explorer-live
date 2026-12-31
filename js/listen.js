// The sound of the waves on screen: what a listener at one spot would hear from this list of waves (field.js), handed to sea_sound.js (waves and wind) , boat_sound.js (hull and rigging) and sail_sound.js (flapping sails) to make.
// FROM THE WAVES: when the surge and wash rise, how fast they come, which crests break, and when the bow meets a wave. FOR SOUND ONLY: the noise itself, gusts, and how loud each part is.
// No page code, except SeaVoice (the browser's audio) and the switches.
import { seaSound } from "./sea_sound.js?v=20261231155655";
import { boatSound } from "./boat_sound.js?v=20261231155655";
import { sailSound } from "./sail_sound.js?v=20261231155655";
import { windAngle } from "./boat.js?v=20261231155655";
import { counts } from "./field.js?v=20261231155655";
import { bow } from "./lively.js?v=20261231155655"; export { bow };
import { space } from "./space.js?v=20261231155655";
const SPOTS = Array.from({ length: 18 }, (_, i) => { const a = i * 2.39996, r = 5 + 30 * Math.sqrt(i / 18); return [r * Math.cos(a), r * Math.sin(a), r]; });      // where we listen for breaking, 5 to 35 m off
export const BLOW = 1.8;                                                 // the wind turned up by 5 dB: about as loud as the hull at 17 kt, where it was half as loud and got lost (29 Dec 2026)
export const PUFFS = .8;                                                   // how much the wind comes in puffs, 0..1 (wobble.js)
export const GUST = 1.3, KT = 1.94384;
// Waves the wind is still pushing (slower than 1.2 times the wind along their path) make the wash; the rest are swell and make the surge.
export function split(F) {
  const b = (F.windFrom + 180) * Math.PI / 180, wx = Math.sin(b) * F.wind, wz = -Math.cos(b) * F.wind, W = [], S = [];
  for (const L of [F.long, F.chop]) for (const w of L) if (w.a) (w.om / w.k < 1.2 * (w.kx * wx + w.kz * wz) / w.k ? W : S).push(w);
  const about = (L) => { let e = 0, f = 0; for (const w of L) { e += w.a * w.a; f += w.a * w.a * w.om; } return { list: L, hs: 4 * Math.sqrt(e / 2), per: e ? 2 * Math.PI * e / f : 8 }; };
  return { wind: about(W), swell: about(S) };
}
export const ROUND = [[0, -10], [10, 0], [0, 10], [-10, 0]];                // 10 m north, east, south and west: with headphones each side follows the water there, so a wave is heard coming and going
const level = (P, x, z, t) => { if (P.hs < .01) return 0; let y = 0; for (const w of P.list) y += w.a * Math.cos(w.kx * x + w.kz * z - w.om * t + w.ph); return y / (P.hs / 4); };
// How crowded the crest is at a spot: the same figure the picture compares with its limit to turn a crest white.
export const crowding = (F, x, z, t) => { let q = 0; for (const L of [F.long, F.chop]) for (const w of L) q += w.a * w.k * (L === F.chop ? w.count ??= counts(w) : 1) * Math.cos(w.kx * x + w.kz * z - w.om * t + w.ph); return q; };
// Which nearby crests have just turned white. look: the bearing faced, so a crest to the right is heard on the right.
export function breaker() {
  const armed = SPOTS.map(() => true);
  return (F, x, z, t, limit, look) => { const out = [], a = look * Math.PI / 180, rx = Math.cos(a), rz = Math.sin(a);
    SPOTS.forEach(([dx, dz, r], i) => { const q = crowding(F, x + dx, z + dz, t); if (armed[i] && q > limit * 1.1) { armed[i] = false; out.push({ bearing: Math.atan2(dx, -dz) * 180 / Math.PI, vol: Math.min(.9, 5 / r), pan: Math.max(-.9, Math.min(.9, (dx * rx + dz * rz) / r)) }); } else if (q < 0) armed[i] = true; });
    return out; };
}
// Wind felt aboard, m/s: the true wind with the boat's own movement added.
export function felt(F, boat) { if (!boat?.on || !boat.speed) return F.wind; const a = F.windFrom * Math.PI / 180, b = boat.deg * Math.PI / 180; return Math.hypot(Math.sin(a) * F.wind + Math.sin(b) * boat.speed, Math.cos(a) * F.wind + Math.cos(b) * boat.speed); }
export function hear(F, P, x, z, t, air = F.wind) { const kt = air * KT; return { zw: level(P.wind, x, z, t), zs: level(P.swell, x, z, t), whs: P.wind.hs, wper: P.wind.per, shs: P.swell.hs, sper: P.swell.per, kt, gust: kt * GUST }; }

// The four parts, each with a switch. Which are on is remembered by the page.
export const PARTS = { waves: "Waves", wind: "Wind", boat: "Boat and rig", sails: "Sails" };
export function switches(box, mix, change, parts = PARTS) { for (const [k, name] of Object.entries(parts)) { const b = document.createElement("button"); b.type = "button"; b.textContent = name; b.dataset.k = k; b.setAttribute("aria-pressed", mix[k]); b.onclick = () => { mix[k] = !mix[k]; b.setAttribute("aria-pressed", mix[k]); change(mix); }; box.append(b); } }

// The headphones button. A browser can't tell what you are listening on, so it has to be asked.
export function phonesButton(box, V, change) { const b = document.createElement("button"); b.type = "button"; b.textContent = "Headphones"; b.title = "Places each sound around you. Leave it off for loudspeakers."; b.dataset.k = "phones"; b.setAttribute("aria-pressed", V.phones); b.onclick = async () => { b.disabled = true; try { await V.setPhones(!V.phones); } finally { b.disabled = false; b.setAttribute("aria-pressed", V.phones); change(V.phones); } }; box.append(b); }

// One voice for the page. follow(ocean) after every moving frame; it goes quiet by itself when the frames stop.
export class SeaVoice {
  constructor(mix, phones = false) { this.phones = phones; this.on = false; this.vol = .6; this.F = null; this.last = 0; this.find = breaker(); this.mix = { waves: true, wind: true, boat: true, sails: true, ...mix }; }
  async start() {                                                          // must be called from a click or tap
    if (!this.ctx) { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.out = this.ctx.createGain(); this.out.gain.value = 0; this.out.connect(this.ctx.destination); this.wire(this.ctx, this.out); }
    this.on = true; await this.ctx.resume();
  }
  // Headphones on or off: the sound is built differently, so start again. Call from a click.
  async setPhones(v) { this.phones = v; if (!this.ctx) return; clearTimeout(this.rest); clearTimeout(this.idle); const was = this.on, old = this.ctx; this.on = false; this.ctx = null; this.F = this.B = null; this.last = 0; this.quiet = false; old.close(); if (was) await this.start(); }
  wire(ctx, out) { this.space = this.phones ? space(ctx) : null; this.snd = seaSound(ctx, out, Math.random, this.space); this.snd.fade(1, 0, .05); this.hull = ctx.createGain(); this.hull.gain.value = 0; this.hull.connect(this.snd.bus); this.rig = boatSound(ctx, this.hull, this.snd.noise, this.space); this.cloth = ctx.createGain(); this.cloth.gain.value = 0; this.cloth.connect(this.snd.bus); this.sails = sailSound(ctx, this.cloth, this.snd.noise, this.space); }
  stop() { this.on = false; this.hush(); }
  hush(tau = .25) { if (this.ctx) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, tau); clearTimeout(this.rest); this.rest = setTimeout(() => this.ctx?.suspend(), tau * 6000); this.quiet = true; }
  follow(o) {
    if (!this.on) return; const now = this.ctx.currentTime;
    if (this.quiet) { this.quiet = false; clearTimeout(this.rest); this.ctx.resume(); } clearTimeout(this.idle); this.idle = setTimeout(() => this.hush(), 400);
    if (now - this.last < .05 && now >= this.last) return; this.last = now; this.step(now, o); this.out.gain.setTargetAtTime(this.vol ** 1.5 * .8, now, .3);
  }
  step(now, o) {                                                            // o: field, t, spot(), boat, B (the boat's sizes), limit, bearing()
    const F = o.field, [x, z] = o.spot(), air = felt(F, o.boat), aboard = o.boat?.on; if (F !== this.F) { this.F = F; this.P = split(F); this.find = breaker(); } if (aboard && this.B !== o.B) { this.B = o.B; this.bow = bow(o.B); }
    this.space?.face(o.bearing(), aboard ? o.head ?? o.boat.deg : 0, now); const round = this.space && ROUND.map(([dx, dz]) => ({ zw: level(this.P.wind, x + dx, z + dz, o.t), zs: level(this.P.swell, x + dx, z + dz, o.t) }));
    const claps = o.squall?.flash?.claps || 0, thunder = claps > (this.claps || 0) ? o.squall.flash.far : 0; this.claps = claps;
    const look = o.bearing() - (o.head ?? o.boat?.deg ?? 0); this.snd.tick(now, { thunder, puffs: PUFFS, blow: BLOW, ...hear(F, this.P, x, z, o.t, air), now: (o.air?.felt ?? o.gust?.wind) * KT || undefined, rain: o.squall?.rain || 0, round, breaks: this.find(F, x, z, o.t, o.limit, o.bearing()) });
    if (aboard) { const L = o.lively, b = L ? { hit: L.hits > (this.hits ?? L.hits) ? L.hit : 0, surge: L.surge } : this.bow(F, x, z, o.t, o.boat); this.hits = L?.hits; this.rig.tick(now, { ...b, speed: o.air?.v ?? o.boat.speed, air: this.snd.gusty, wash: L?.wash?.beside(o), look }); this.sails.tick(now, { off: windAngle(o.boat.deg, F.windFrom), kt: F.wind * KT, gust: Math.min(1, Math.max(0, (this.snd.gusty / Math.max(air, .1) - 1) / (GUST - 1))), roll: b.surge, air: this.snd.gusty, on: L?.shaking, cloth: L?.cloth, lee: -Math.sign(windAngle(o.boat.deg, F.windFrom)), look }); }
    for (const [g, on] of [[this.snd.waves, this.mix.waves], [this.snd.air, this.mix.wind], [this.hull, this.mix.boat && aboard], [this.cloth, this.mix.sails && aboard]]) g.gain.setTargetAtTime(on ? 1 : 0, now, .12);
  }
}
