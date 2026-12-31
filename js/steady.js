// "Steady": breathing in the sound of the sea, any length from 3 to 30 minutes. Pure functions, no page code: which lines, when, how hard it blows, and the breath tone.
// Someone speaks for the first half minute or so, then nothing until the end: only the sea, the wind, the rigging and a soft tone to breathe with.
// EVIDENCE is in the guide (#trainer). The wording, the order and the timing are our judgement. No study has tested this session.
export const LINES = { s1: "Get comfortable. Eyes open or closed.", b1: "Breathe in as the tone rises. Breathe out as it falls.", bx: "In as the tone rises. Hold for four pulses. Out as it falls. Hold for four more.", sg: "Breathe in, then a little more on top. Then a long breath out.", bv: "Breathe with the guide on the screen.", in: "Breathe in.", sip: "A little more.", hold: "Hold.", out: "And out.", go: "Carry on. No more words until the end.", c2: "That's the end. Take your time." };
export const PARTS = { settle: { name: "Settle" }, breathe: { name: "Breathe" }, gusts: { name: "Gusts", least: 3 }, quiet: { name: "Quiet", from: 15 }, again: { name: "More gusts", from: 15, least: 2 }, close: { name: "Finish" } };
export const SHORT = 3, LONG = 30, SEAS = { easy: { name: "Easy", base: 9, gust: 16 }, trades: { name: "Trades", base: 14, gust: 23 }, rough: { name: "Rough", base: 18, gust: 27 } };      // knots; the top is sea.js's ceiling
// Seconds: in, hold, out, hold. The first breath or two are spoken as well.
export const BREATHS = {                                                       // slow and normal are the two timings in Fincham 2023; long and box are as timed in Marchant 2025; sigh is Balban 2023's 1 in, .25 more, 2 out, and its length is ours
  slow: { name: "Slow", s: [5.5, 0, 5.5, 0], tell: "b1" }, long: { name: "Long breath out", s: [4, 0, 6, 0], tell: "b1" }, sigh: { name: "Sigh", s: [4, 0, 6.4, 0], tell: "sg", sip: 3.2 }, box: { name: "Box", s: [4, 4, 4, 4], tell: "bx" }, normal: { name: "Normal pace", s: [2.5, 0, 2.5, 0], tell: "b1" },
};
export const cycle = (s) => s[0] + s[1] + s[2] + s[3];
export const secsOf = (text) => .6 + text.split(/\s+/).length / 2.5;           // a guess at how long a line takes, used until the real clips are measured
const SHARE = { settle: 0, breathe: 5, gusts: 4, quiet: 2, again: 3.5, close: .3 }, CAP = { breathe: 420, quiet: 240, close: 40 }, PER = 48, UNEVEN = [1, .82, 1.22, .9, 1.12, .78, 1.16];
// The whole session: { T, cues: [{ t, id, text }], parts: [{ key, name, t0, t1 }], gusts: [{ t, rise, hold, fall, peak, floor }], breath: [[t0, t1]] whole breaths with the guide on, beat: the four times, hush: when the words stop }. len(id, text) gives the length of a clip. seen: no tone, only the guide on the screen.
export function plan(mins, len = (id, text) => secsOf(text), breathing = "slow", seen = false) {
  const { s: beat, sip, tell } = BREATHS[breathing], C = cycle(beat), OUT = beat[0] + beat[1], box = beat[1] > 0, long = (id) => len(id, LINES[id]), how = seen && tell !== "sg" ? "bv" : tell;
  const T = Math.min(LONG, Math.max(SHORT, mins)) * 60, on = Object.keys(PARTS).filter((k) => mins >= (PARTS[k].from ?? 0)), G0 = mins < 5 ? 29 : 37, spoken = box ? 1 : 2, first = 1 + long(how) + 1.5, cues = [], parts = [], gusts = [];
  const D = Object.fromEntries(on.map((k) => [k, PARTS[k].least ? PARTS[k].least * G0 : { settle: 2 + long("s1") + 1, breathe: first + C * Math.max(spoken + 1, Math.ceil((mins < 5 ? 40 : 60) / C)), quiet: 30, close: 26 }[k]]));
  let spare = T - on.reduce((s, k) => s + D[k], 0), free = on.filter((k) => SHARE[k]); if (spare < 0) throw new Error(`${-Math.round(spare)} s too much for ${mins} minutes`);
  while (spare > .01 && free.length) { const w = free.reduce((s, k) => s + SHARE[k], 0); let used = 0; for (const k of free) { const add = Math.max(0, Math.min(spare * SHARE[k] / w, (CAP[k] ?? 1e9) - D[k])); D[k] += add; used += add; } spare -= used; free = free.filter((k) => D[k] < (CAP[k] ?? 1e9) - .01); }
  const say = (t, id) => cues.push({ t, id, text: LINES[id] }); let t = 0, b = 0, hush = 0;
  for (const k of on) { const t1 = t + D[k]; parts.push({ key: k, name: PARTS[k].name, t0: t, t1 });
    if (k === "settle") say(2, "s1");
    else if (k === "breathe") { say(t + 1, how); b = t + first; for (let i = 0; i < spoken; i++) { const c = b + i * C; say(c, "in"); if (sip) say(c + sip - .72, "sip"); if (box) say(c + beat[0], "hold"); say(c + OUT, "out"); if (box) say(c + OUT + beat[2], "hold"); } hush = b + spoken * C + OUT; say(hush, "go"); hush += long("go"); }
    else if (k === "close") say(t1 - 7 - long("c2"), "c2");
    else if (PARTS[k].least) { const n = PARTS[k].least + Math.max(0, Math.floor((D[k] - PARTS[k].least * G0) / PER)), w = Array.from({ length: n }, (_, i) => UNEVEN[(i + (k === "again" ? 3 : 0)) % UNEVEN.length]), room = D[k] - n * G0, ws = w.reduce((x, y) => x + y, 0); let g = t;
      for (let i = 0; i < n; i++) { const d = G0 + room * w[i] / ws, up = i / Math.max(1, n - 1), rise = mins < 5 ? 7 : 7 + 3 * w[i], fall = mins < 5 ? 8 : 12, lull = Math.min(14, d * (mins < 5 ? .08 : .18));
        gusts.push({ t: g, rise, hold: d - rise - fall - lull, fall, peak: (k === "again" ? .8 : .6) + (k === "again" ? .2 : .4) * up, floor: .35 * up }); g += d; } }      // stronger as it goes on, and the lulls let go less
    t = t1; }
  const end = cues.at(-1).t - 1.5; return { T, cues, parts, gusts, breath: [[b, b + Math.floor((end - b) / C) * C]], beat, sip, hush };      // one unbroken run of breaths, over before the last words
}
const ease = (x) => { const q = Math.min(1, Math.max(0, x)); return q * q * (3 - 2 * q); };
// How hard it blows at time t, knots: light, a little more once you are settled, the gusts, then easing for the finish.
export function windAt(P, sea, t) {
  const S = SEAS[sea], g0 = P.gusts[0].t, c0 = P.parts.at(-1).t0; let v = 0;
  for (const g of P.gusts) { const end = g.t + g.rise + g.hold; v = Math.max(v, g.peak * ease((t - g.t) / g.rise) * (1 - ease((t - end) / g.fall)), g.floor * ease((t - g.t) / g.rise) * (1 - ease((t - end - g.fall - 6) / 20))); }
  const kt = S.base * (.8 + .2 * ease(t / Math.max(20, g0))) + (S.gust - S.base) * v; return kt + (S.base * .7 - kt) * ease((t - c0 + 4) / 20);
}
// Which part of the breath it is at time t: side 0 in, 1 hold, 2 out, 3 hold; x seconds into it; of, its length. null when the tone is off.
export const LEGS = ["Breathe in", "Hold", "Breathe out", "Hold"];
export function legAt(P, t) { const w = P.breath.find(([a, b]) => t >= a && t < b); if (!w) return null; let x = (t - w[0]) % cycle(P.beat), side = 0; while (side < 3 && x >= P.beat[side]) x -= P.beat[side++]; return { side, x, of: P.beat[side] }; }
// The breath tone: up a musical fifth on the breath in, back down on the breath out, fading as it goes, and one soft pulse a second while you hold. For the box, each side starts and ends in silence, so the four are easy to tell apart. A tone, because the sea and wind are noise and would hide a breathy sound.
export const LOW = 330, HIGH = 495;                                            // Hz, above most of the rigging's hum
export function breathAt(P, t) {                                               // { level: 0..1, up: 0..1 how far up the glide }
  const w = P.breath.find(([a, b]) => t >= a && t < b); if (!w) return { level: 0, up: 0 };
  const [a, h, o, l] = P.beat, C = cycle(P.beat), u = (t - w[0]) % C;
  if (h) { const g = legAt(P, t), x = g.x, n = [a, h, o, l][g.side], edge = Math.min(1, x / .15, (n - x) / .15), q = x % 1; return g.side === 0 ? { level: edge * (.55 + .45 * x / n), up: ease(x / n) } : g.side === 2 ? { level: edge * (1 - .6 * x / n), up: 1 - ease(x / n) } : { level: .7 * ease(q / .15) * (1 - ease((q - .3) / .65)), up: g.side === 1 ? 1 : 0 }; }
  if (P.sip && u < a) { const gap = 1 - ease(Math.abs(u - P.sip) / .35), up = u < P.sip ? .6 * ease(u / P.sip) : .6 + .4 * ease((u - P.sip) / (a - P.sip)); return { level: ease(u / .9) * (.45 + .55 * u / a) * (1 - .36 * gap), up }; }     // a short dip, then the second breath in
  if (u < a) return { level: ease(u / .9) * (.45 + .55 * u / a), up: ease(u / a) };
  const x = (u - a) / o; return { level: (1 - .8 * x) * Math.min(1, (C - u) / .6), up: 1 - ease(x) };
}
// How loud the tone is, 0 to 1. Soft: easy to hear for the first breaths, then it drops well back, coming up a little in a gust so the wind doesn't cover it. Our judgement, not from a study.
export const TONES = { soft: { name: "Soft", first: .5, then: .22, gust: .2 }, clear: { name: "Clear", first: 1, then: 1, gust: 0 }, off: { name: "Off", first: 0, then: 0, gust: 0 } };
export function toneAt(P, sea, tone, t) { const q = TONES[tone], S = SEAS[sea]; if (q.first === q.then) return q.first; return q.first + (q.then - q.first) * ease((t - P.hush) / 25) + q.gust * ease((t - P.hush) / 25) * Math.min(1, Math.max(0, (windAt(P, sea, t) - S.base) / (S.gust - S.base))); }
export const allLines = () => Object.entries(LINES);
