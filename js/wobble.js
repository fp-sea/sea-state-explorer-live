// Slow, uneven changes in loudness, so wind and water come in puffs and patches instead of a steady hiss. FOR SOUND ONLY.
// How lively it should be was set against the sound of a private phone video from a Cape George 31 (docs/RESEARCH_LOG.md, 29 Dec 2026).
// curve(): random, changing between lo and hi times a second, never below -1, averaging 0; swing: how extreme the peaks are. Added to a level of 1 it gives a level that averages 1.
export const RATE = 8000;
export function curve(secs, lo, hi, swing, rnd = Math.random, rate = RATE) {
  const n = Math.round(secs * rate), W = []; for (let i = 0; i < 48; i++) { const f = Math.max(1, Math.round(lo * (hi / lo) ** ((i + rnd()) / 48) * secs)); W.push([2 * Math.PI * f / n, rnd() * 2 * Math.PI]); }      // whole turns in the loop, so its end meets its start
  const step = 40, m = Math.ceil(n / step), a = new Float32Array(m + 1); let sum = 0; for (let j = 0; j < m; j++) { let x = 0; for (const [w, p] of W) x += Math.cos(w * j * step + p); a[j] = Math.exp(swing * x / Math.sqrt(24)); sum += a[j]; } a[m] = a[0];
  const d = new Float32Array(n); for (let i = 0; i < n; i++) { const j = Math.floor(i / step), f = i / step - j; d[i] = (a[j] + (a[j + 1] - a[j]) * f) / (sum / m) - 1; } return d;
}
// Makes a level wobble. Returns { node, depth }: put node in the path, set depth (0 none, 1 all of it).
export function wobble(ctx, lo, hi, swing, rnd = Math.random) {
  const node = ctx.createGain(), depth = ctx.createGain(), s = ctx.createBufferSource(), d = curve(23, lo, hi, swing, rnd), b = ctx.createBuffer(1, d.length, RATE); b.getChannelData(0).set(d); node.gain.value = 1; depth.gain.value = 0; s.buffer = b; s.loop = true; s.connect(depth); depth.connect(node.gain); s.start(0, rnd() * 22); return { node, depth: depth.gain };
}
