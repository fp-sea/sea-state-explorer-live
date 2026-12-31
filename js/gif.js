// Makes an animated GIF. Pure functions, no libraries. One palette of 255 colours is chosen from the whole clip, so colours don't flicker, and a fixed fine pattern blends between them, so sky and water don't band.
// Points that keep their colour from one picture to the next are left clear, which makes the file smaller. Pictures are RGB bytes, 3 a pixel.
const Q = 5, N = 1 << Q, cell = (r, g, b) => (r >> 3) << 10 | (g >> 3) << 5 | b >> 3;
export function palette(frames, max = 255) {
  const n = new Float64Array(N ** 3), sum = new Float64Array(3 * N ** 3); for (const f of frames) for (let i = 0; i < f.length; i += 3 * 5) { const c = cell(f[i], f[i + 1], f[i + 2]); n[c]++; sum[3 * c] += f[i]; sum[3 * c + 1] += f[i + 1]; sum[3 * c + 2] += f[i + 2]; }
  const pts = []; for (let c = 0; c < n.length; c++) if (n[c]) pts.push([sum[3 * c] / n[c], sum[3 * c + 1] / n[c], sum[3 * c + 2] / n[c], n[c] ** .6]); if (!pts.length) return [[0, 0, 0]];
  const spread = (b) => { let best = 0, ax = 0; for (let a = 0; a < 3; a++) { let m = 0, v = 0, w = 0; for (const p of b) { w += p[3]; m += p[3] * p[a]; } m /= w; for (const p of b) v += p[3] * (p[a] - m) ** 2; if (v > best) { best = v; ax = a; } } return [best, ax]; };      // split the box whose colours differ most
  let boxes = [{ b: pts, s: spread(pts) }]; while (boxes.length < max) { let k = 0; boxes.forEach((x, i) => { if (x.s[0] > boxes[k].s[0]) k = i; }); const { b, s } = boxes[k]; if (b.length < 2 || !s[0]) break; b.sort((p, q) => p[s[1]] - q[s[1]]); const half = b.reduce((t, p) => t + p[3], 0) / 2; let w = 0, i = 0; while (i < b.length - 1 && (w += b[i][3]) < half) i++; i = Math.max(1, i); const L = b.slice(0, i), R = b.slice(i); boxes.splice(k, 1, { b: L, s: spread(L) }, { b: R, s: spread(R) }); }
  let C = boxes.map(({ b }) => { const w = b.reduce((t, p) => t + p[3], 0); return [0, 1, 2].map((a) => b.reduce((t, p) => t + p[3] * p[a], 0) / w); });
  for (let r = 0; r < 3; r++) { const S = C.map(() => [0, 0, 0, 0]); for (const p of pts) { const s = S[near(C, p[0], p[1], p[2])]; for (let a = 0; a < 3; a++) s[a] += p[3] * p[a]; s[3] += p[3]; } C = C.map((c, i) => S[i][3] ? S[i].slice(0, 3).map((v) => v / S[i][3]) : c); }
  return C.map((c) => c.map(Math.round));
}
function near(C, r, g, b) { let k = 0, m = 1e9; for (let i = 0; i < C.length; i++) { const c = C[i], d = 2 * (c[0] - r) ** 2 + 4 * (c[1] - g) ** 2 + 3 * (c[2] - b) ** 2; if (d < m) { m = d; k = i; } } return k; }
const BAYER = (() => { let m = [0]; for (let s = 1; s < 8; s *= 2) { const o = new Array(4 * s * s); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const v = 4 * m[y * s + x]; o[y * 2 * s + x] = v; o[y * 2 * s + x + s] = v + 2; o[(y + s) * 2 * s + x] = v + 3; o[(y + s) * 2 * s + x + s] = v + 1; } m = o; } return m.map((v) => (v + .5) / 64 - .5); })();
export function mapper(C, W, strength = 14) {                               // picture to palette numbers
  const lut = new Int16Array(N ** 3).fill(-1); return (f) => { const o = new Uint8Array(f.length / 3); for (let i = 0, j = 0; j < o.length; i += 3, j++) { const d = BAYER[((j / W | 0) & 7) * 8 + (j % W & 7)] * strength, r = Math.min(255, Math.max(0, f[i] + d)), g = Math.min(255, Math.max(0, f[i + 1] + d)), b = Math.min(255, Math.max(0, f[i + 2] + d)), c = cell(r, g, b); o[j] = lut[c] < 0 ? lut[c] = near(C, (r & 248) + 4, (g & 248) + 4, (b & 248) + 4) : lut[c]; } return o; };
}
export function lzw(px, bits) {                                             // GIF's own packing, in blocks of up to 255 bytes
  const clear = 1 << bits, out = [], block = []; let size = bits + 1, next = clear + 2, acc = 0, n = 0; const flush = () => { out.push(block.length, ...block); block.length = 0; }, put = (c) => { acc |= c << n; n += size; while (n >= 8) { block.push(acc & 255); acc >>>= 8; n -= 8; if (block.length === 255) flush(); } };
  let dict = new Map(), cur = px[0]; put(clear); for (let i = 1; i < px.length; i++) { const p = px[i], k = cur << 8 | p, h = dict.get(k); if (h !== undefined) { cur = h; continue; } put(cur); if (next < 4096) { if (next === 1 << size && size < 12) size++; dict.set(k, next++); } else { put(clear); dict = new Map(); size = bits + 1; next = clear + 2; } cur = p; }
  put(cur); if (next === 1 << size && size < 12) size++; put(clear + 1); if (n) block.push(acc & 255); if (block.length) flush(); return [bits, ...out, 0];
}
export function gif(W, H, C) {                                              // delay in hundredths of a second; loops for ever
  const w = (v) => [v & 255, v >> 8], text = (s) => [...s].map((c) => c.charCodeAt(0)), table = [...C, ...Array(256 - C.length).fill([0, 0, 0])].flat(), CLEAR = 255, map = mapper(C, W), parts = [new Uint8Array([...text("GIF89a"), ...w(W), ...w(H), 0xf7, 0, 0, ...table, 0x21, 0xff, 11, ...text("NETSCAPE2.0"), 3, 1, 0, 0, 0])]; let was = null;
  return { add(f, delay) { const px = map(f), o = was ? px.map((v, i) => v === was[i] ? CLEAR : v) : px; was = px; parts.push(new Uint8Array([0x21, 0xf9, 4, o === px ? 4 : 5, ...w(delay), CLEAR, 0, 0x2c, 0, 0, 0, 0, ...w(W), ...w(H), 0]), Uint8Array.from(lzw(o, 8))); }, end() { return [...parts, new Uint8Array([0x3b])]; } };
}
