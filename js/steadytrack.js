// Makes the whole Steady session as one audio file, on this device: sea, wind, boat, breathing sound and voice. One file plays on with the screen locked and can be kept.
// It is made in short pieces, several at once, joined where nobody is speaking. Same sound code and same simulated sea as the rest of the project.
import { PointSea, seaFor, crestLimit } from "./sea.js?v=20261231155655";
import { seaSound, breakShare } from "./sea_sound.js?v=20261231155655";
import { boatSound } from "./boat_sound.js?v=20261231155655";
import { space } from "./space.js?v=20261231155655";
import { mp4 } from "./mp4.js?v=20261231155655";
import { SEAS, windAt, breathAt, toneAt, LOW, HIGH } from "./steady.js?v=20261231155655";

const STEP = .1, LEAD = 3, JOIN = 1, HULL = 6 * .514444, LEVEL = { waves: .8, wind: 1.8, boat: .3, rigging: 6, sea: .68, voice: 1.1, duck: .35, tone: .18 };       // the boat makes a steady 6 kt; levels are for listening only: the wind and rigging are brought forward and the hull held back so that each gust can be heard
// The sea for the whole session, one row a step. The waves stay as they are; only the wind answers each gust, because seas take hours to build.
export function seaRows(P, sea, seed) {
  const S = SEAS[sea], s = seaFor(S.base + (S.gust - S.base) * .5), p = new PointSea(seed), rows = []; let before = null, slapped = -9;
  for (let i = 0; i * STEP < P.T; i++) { const t = i * STEP, z = p.advance(STEP, s.wper, s.sper), v = before ? (z.zw - before.zw) * s.whs / 4 / STEP : 0, hit = before && before.v < 1.1 && v >= 1.1 && t - slapped > 2 ? Math.min(.6, v / 3) : 0;
    if (hit) slapped = t; before = { zw: z.zw, v }; rows.push({ zw: z.zw, zs: z.zs, v, hit, now: windAt(P, sea, t) }); }
  return { s, rows, crest: crestLimit(breakShare(s.kt)) };
}
// The breath tone, added after the pieces are joined so it never jumps. Works out each sample from the time alone; it drops back a little under speech.
export function addTone(P, out, from, rate, spoken) {
  let lv = P.lv || 0, hush = P.ducked ?? 1; const n = out[0].length, every = 64;
  for (let i = 0; i < n; i += every) { const t = from + i / rate, b = breathAt(P, t), f = LOW * (HIGH / LOW) ** b.up, talk = spoken.some(([a, z]) => t > a - .2 && t < z); hush += ((talk ? .6 : 1) - hush) * Math.min(1, every / rate / .15); const to = LEVEL.tone * b.level * hush * (P.tone ? toneAt(P, P.sea, P.tone, t) : 1), d = (to - lv) / every;
    if (!to && !lv) { P.phase = 0; continue; } let ph = P.phase || 0; const s = 2 * Math.PI * f / rate, end = Math.min(n, i + every);
    for (let j = i; j < end; j++) { lv += d; ph += s; const v = lv * (Math.sin(ph) + .2 * Math.sin(2 * ph)); out[0][j] += v; out[1][j] += v; } P.phase = ph % (2 * Math.PI); lv = to; } P.lv = lv; P.ducked = hush;
}
// Where to join the pieces: about every 45 s, never near a spoken line.
export function joins(P, len, every = 45) { const out = [0]; for (;;) { let t = out.at(-1) + every; if (t > P.T - 20) break; while (P.cues.some((c) => t > c.t - JOIN - .3 && t < c.t + len(c.id) + JOIN + .3)) t += .25; if (t > P.T - 8) break; out.push(t); } return [...out, P.T]; }

async function piece(P, sea, t0, t1, clips, phones, rate) {
  const from = t0 - LEAD, secs = t1 - from + JOIN, ctx = new OfflineAudioContext(2, Math.round(secs * rate), rate), gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = .003; lim.release.value = .2; lim.connect(ctx.destination);
  const all = gain(1, lim), bed = gain(LEVEL.sea, all), around = phones ? space(ctx) : null, snd = seaSound(ctx, bed, Math.random, around); snd.fade(1, 0, .05); snd.waves.gain.value = LEVEL.waves; snd.air.gain.value = LEVEL.wind; const rig = boatSound(ctx, gain(LEVEL.boat, snd.bus), snd.noise, around, gain(LEVEL.rigging, snd.bus));
  for (let t = 0; t < secs; t += STEP) { const at = from + t, r = sea.rows[Math.min(sea.rows.length - 1, Math.max(0, Math.round(at / STEP)))], s = sea.s;
    snd.tick(t, { zw: r.zw, zs: r.zs, whs: s.whs, wper: s.wper, shs: s.shs, sper: s.sper, kt: s.kt, gust: s.kt, now: r.now, crest: sea.crest }); rig.tick(t, { speed: HULL, surge: r.v, air: snd.gusty, hit: at >= 0 ? r.hit : 0 }); }
  for (const c of clips ? P.cues : []) { const b = clips[c.id], t = c.t - from; if (t + b.duration < 0 || t > secs || c.t < t0 - JOIN) continue; const s = ctx.createBufferSource(); s.buffer = b; const g = gain(LEVEL.voice, all); s.connect(g); s.start(t);
    bed.gain.setTargetAtTime(LEVEL.sea * LEVEL.duck, Math.max(0, t - .5), .2); bed.gain.setTargetAtTime(LEVEL.sea, t + b.duration + .3, .6); }      // the sea drops back while someone speaks
  const h = await ctx.startRendering(), a = Math.round(LEAD * rate); return [0, 1].map((k) => h.getChannelData(k).subarray(a));
}
// Everything: returns { blob, name }. progress(0..1) is called as it goes; stop() says whether to give up.
export async function make({ P, sea, voice, phones, tone = "soft", seed = 1, plain = false, progress = () => {}, stop = () => false }) {
  const rate = 44100, dir = voice && new URL(`../voice/${voice}/`, import.meta.url); let clips = null;
  if (voice) { const ctx = new OfflineAudioContext(1, 1, rate); clips = Object.fromEntries(await Promise.all([...new Set(P.cues.map((c) => c.id))].map(async (id) => { const r = await fetch(new URL(`${id}.m4a`, dir)); if (!r.ok) throw new Error("The voice didn't load."); return [id, await ctx.decodeAudioData(await r.arrayBuffer())]; }))); }
  const S = seaRows(P, sea, seed), J = joins(P, (id) => clips?.[id].duration ?? 0), n = J.length - 1, many = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) >> 1)), jobs = [], pack = await packer(rate, plain), tuned = { ...P, phase: 0, tone, sea }, spoken = clips ? P.cues.map((c) => [c.t, c.t + clips[c.id].duration]) : []; let tail = null;
  const start = (i) => { jobs[i] = piece(P, S, J[i], J[i + 1], clips, phones, rate); jobs[i].catch(() => {}); };
  for (let i = 0; i < Math.min(many, n); i++) start(i);
  for (let i = 0; i < n; i++) { const p = await jobs[i]; jobs[i] = null; if (stop()) { pack.drop(); return null; } if (i + many < n) start(i + many);
    const len = Math.round(J[i + 1] * rate) - Math.round(J[i] * rate), over = Math.round(JOIN * rate), out = p.map((ch) => ch.slice(0, len));
    if (tail) out.forEach((ch, k) => { for (let j = 0; j < over; j++) { const u = j / over; ch[j] = ch[j] * Math.sqrt(u) + (tail[k][j] || 0) * Math.sqrt(1 - u); } });                    // two noises, so an equal-power join
    tail = p.map((ch) => ch.slice(len, len + over));
    if (!i) out.forEach((ch) => { for (let j = 0; j < 2 * rate; j++) ch[j] *= j / (2 * rate); }); if (i === n - 1) out.forEach((ch) => { const m = 4 * rate; for (let j = 0; j < m; j++) ch[len - 1 - j] *= j / m; });
    addTone(tuned, out, J[i], rate, spoken); await pack.add(out); progress((i + 1) / n); }
  return pack.done();
}
// Can this browser open the file it made?
export const opens = (url) => new Promise((yes) => { const a = new Audio(), end = (v) => { clearTimeout(t); a.removeAttribute("src"); yes(v); }, t = setTimeout(() => end(true), 6000); a.preload = "metadata"; a.onloadedmetadata = () => end(true); a.onerror = () => end(false); a.src = url; });      // slow is not broken
// Packs sound as it arrives: AAC in an M4A where the browser can, otherwise a plain mono WAV.
async function packer(rate, plain) {
  const cfg = { codec: "mp4a.40.2", sampleRate: rate, numberOfChannels: 2, bitrate: 96000 }; let ok = false; if (!plain) try { ok = (await AudioEncoder.isConfigSupported(cfg)).supported; } catch { /* no encoder here */ }
  if (!ok) { const parts = []; let n = 0; return { drop() {}, async add([L, R]) { const o = new Int16Array(L.length); for (let i = 0; i < o.length; i++) o[i] = Math.max(-1, Math.min(1, (L[i] + R[i]) / 2)) * 32767; parts.push(o); n += o.length; },
    done() { const v = new DataView(new ArrayBuffer(44)), str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); str(0, "RIFF"); v.setUint32(4, 36 + 2 * n, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, 2 * rate, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, 2 * n, true); return { blob: new Blob([v, ...parts], { type: "audio/wav" }), ext: "wav" }; } }; }
  const samples = []; let config = null, bad = null, at = 0; const enc = new AudioEncoder({ error: (e) => { bad = e; }, output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); samples.push({ data: d, key: true, time: samples.length * 1024 }); const x = m?.decoderConfig?.description; if (x) config = new Uint8Array(x.buffer ? x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength) : x.slice(0)); } }); enc.configure(cfg);
  return { drop() { enc.close(); }, async add([L, R]) { for (let i = 0; i < L.length; i += 3200) { const n = Math.min(3200, L.length - i), d = new Float32Array(2 * n); d.set(L.subarray(i, i + n)); d.set(R.subarray(i, i + n), n); const a = new AudioData({ format: "f32-planar", sampleRate: rate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(at / rate * 1e6), data: d }); at += n; enc.encode(a); a.close(); } while (enc.encodeQueueSize > 200 && !bad) await new Promise((r) => setTimeout(r, 5)); if (bad) throw bad; },
    async done() { await enc.flush(); enc.close(); if (bad) throw bad; return { blob: new Blob(mp4([{ kind: "audio", scale: rate, step: 1024, samples, config: config || new Uint8Array([0x12, 0x10]), rate, channels: 2, bits: cfg.bitrate }]), { type: "audio/mp4" }), ext: "m4a" }; } };
}
