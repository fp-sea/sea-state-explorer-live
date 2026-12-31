// Reads NOAA GFS-Wave GRIB2 messages in the browser: lat/lon grid (3.0), land bitmap, JPEG2000 packing (5.40).
// NOAA packs the sea points as ONE ROW of pixels, lossless (5/3 wavelet, 1 tile, 1 layer, 64-wide code blocks).
// This decoder handles exactly that form and refuses anything else. Written here from the JPEG2000 standard's rules,
// because the usual web decoder loses rows wider than 65,535. Checked against ecCodes (web/tests/gribwave.test.mjs).

// ---- MQ arithmetic decoder: probability, next state if more / less probable, switch
const QE = [0x5601,0x3401,0x1801,0x0ac1,0x0521,0x0221,0x5601,0x5401,0x4801,0x3801,0x3001,0x2401,0x1c01,0x1601,0x5601,0x5401,0x5101,0x4801,0x3801,0x3401,0x3001,0x2801,0x2401,0x2201,0x1c01,0x1801,0x1601,0x1401,0x1201,0x1101,0x0ac1,0x09c1,0x08a1,0x0521,0x0441,0x02a1,0x0221,0x0141,0x0111,0x0085,0x0049,0x0025,0x0015,0x0009,0x0005,0x0001,0x5601];
const NM = [1,2,3,4,5,38,7,8,9,10,11,12,13,29,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,45,46];
const NL = [1,6,9,12,29,33,6,14,14,14,17,18,20,21,14,14,15,16,17,18,19,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,46];
const SW = new Uint8Array(47); SW[0] = SW[6] = SW[14] = 1;

class MQ {
  constructor(b, p, end) {
    this.b = b; this.p = p; this.end = end; this.I = new Uint8Array(19); this.M = new Uint8Array(19); this.I[0] = 4;
    this.c = (p < end ? b[p] : 255) << 16; this.byteIn(); this.c <<= 7; this.ct -= 7; this.a = 0x8000;
  }
  byteIn() {
    const cur = this.p < this.end ? this.b[this.p] : 255, nxt = this.p + 1 < this.end ? this.b[this.p + 1] : 255;
    if (cur === 255) { if (nxt > 0x8f) { this.c += 0xff00; this.ct = 8; } else { this.p++; this.c += nxt << 9; this.ct = 7; } }
    else { this.p++; this.c += nxt << 8; this.ct = 8; }
  }
  bit(cx) {
    const i = this.I[cx], q = QE[i]; let d; this.a -= q;
    if (((this.c >>> 16) & 0xffff) < q) {                         // the less probable part of the interval
      if (this.a < q) { d = this.M[cx]; this.I[cx] = NM[i]; } else { d = 1 - this.M[cx]; if (SW[i]) this.M[cx] = d; this.I[cx] = NL[i]; }
      this.a = q;
    } else {
      this.c -= q << 16; if (this.a & 0x8000) return this.M[cx];
      if (this.a < q) { d = 1 - this.M[cx]; if (SW[i]) this.M[cx] = d; this.I[cx] = NL[i]; } else { d = this.M[cx]; this.I[cx] = NM[i]; }
    }
    do { if (this.ct === 0) this.byteIn(); this.a <<= 1; this.c <<= 1; this.ct--; } while (!(this.a & 0x8000));
    return d;
  }
}

// ---- one code block (n samples in one row): bit planes, three passes each
function block(b, p, len, passes, planes, n, high, out, o) {
  const mq = new MQ(b, p, p + len), sig = new Int8Array(n + 2), mag = new Int32Array(n), seen = new Uint8Array(n), ref = new Uint8Array(n);
  const Z = high ? [0, 3, 4] : [0, 5, 8];                         // zero-coding context from the left and right neighbours
  const ctx = (i) => Z[(sig[i] ? 1 : 0) + (sig[i + 2] ? 1 : 0)];
  const sign = (i) => { const h = sig[i] + sig[i + 2]; const s = h === 0 ? mq.bit(9) : h > 0 ? mq.bit(12) : mq.bit(12) ^ 1; sig[i + 1] = s ? -1 : 1; };
  let bp = planes - 1, kind = 2;
  for (let k = 0; k < passes; k++) {
    const one = 2 ** bp;
    if (kind === 0) { for (let i = 0; i < n; i++) { if (sig[i + 1]) continue; const c = ctx(i); if (!c) continue; seen[i] = 1; if (mq.bit(c)) { mag[i] = one; sign(i); } } }
    else if (kind === 1) { for (let i = 0; i < n; i++) if (sig[i + 1] && !seen[i]) { const c = ref[i] ? 16 : (sig[i] || sig[i + 2]) ? 15 : 14; if (mq.bit(c)) mag[i] += one; ref[i] = 1; } }
    else { for (let i = 0; i < n; i++) if (!sig[i + 1] && !seen[i] && mq.bit(ctx(i))) { mag[i] = one; sign(i); } seen.fill(0); bp--; }
    kind = (kind + 1) % 3;
  }
  for (let i = 0; i < n; i++) out[o + i] = sig[i + 1] < 0 ? -mag[i] : mag[i];
}

// ---- packet headers
class Bits { constructor(b, p) { this.b = b; this.p = p; this.n = 0; this.v = 0; this.ff = false; }
  one() { if (!this.n) { this.v = this.b[this.p++]; this.n = this.ff ? 7 : 8; this.ff = this.v === 255; } return (this.v >> --this.n) & 1; }
  get(k) { let v = 0; while (k--) v = v * 2 + this.one(); return v; }
  done() { this.n = 0; if (this.ff) { this.p++; this.ff = false; } return this.p; } }
class Tree {                                                       // tag tree over a single row of n leaves
  constructor(n) { this.L = []; for (;;) { this.L.push({ low: new Int32Array(n), known: new Uint8Array(n) }); if (n <= 1) break; n = Math.ceil(n / 2); } }
  below(bits, i, limit) {                                          // is leaf i's value < limit? (reads only as far as needed)
    let low = 0; for (let l = this.L.length - 1; l >= 0; l--) { const N = this.L[l], j = i >> l; if (N.low[j] < low) N.low[j] = low;
      while (!N.known[j] && N.low[j] < limit) { if (bits.one()) N.known[j] = 1; else N.low[j]++; } low = N.low[j]; }
    const N = this.L[0]; return N.known[i] && N.low[i] < limit; }
}
const passesOf = (b) => { if (!b.one()) return 1; if (!b.one()) return 2; let v = b.get(2); if (v < 3) return 3 + v; v = b.get(5); if (v < 31) return 6 + v; return 37 + b.get(7); };

export function decodeRow(b) {
  const u2 = (p) => (b[p] << 8) | b[p + 1], u4 = (p) => u2(p) * 65536 + u2(p + 2), no = (m) => { throw new Error("JPEG2000: " + m); };
  if (u4(0) !== 0xff4fff51) no("not a codestream");
  let p = 2, W = 0, prec = 0, levels = 0, guard = 0, eps = null; const parts = [];
  for (;;) {
    const m = u2(p), L = u2(p + 2);
    if (m === 0xff51) { W = u4(p + 6); if (u4(p + 10) !== 1 || u4(p + 14) || u4(p + 18) || u4(p + 22) < W || u2(p + 38) !== 1) no("not one row in one tile"); prec = b[p + 40] + 1; if (prec > 25) no("signed or too deep"); }
    else if (m === 0xff52) { if (b[p + 4] || u2(p + 6) !== 1 || b[p + 10] !== 4 || b[p + 11] !== 4 || b[p + 12] || b[p + 13] !== 1) no("coding style not handled"); levels = b[p + 9]; }
    else if (m === 0xff5c) { if (b[p + 4] & 31) no("quantized"); guard = b[p + 4] >> 5; eps = Array.from(b.subarray(p + 5, p + 2 + L), (x) => x >> 3); }
    else if (m === 0xff90) { const n = u4(p + 6), end = n ? p + n : b.length; let q = p + 2 + L; while (u2(q) !== 0xff93) q += 2 + u2(q + 2); parts.push(b.subarray(q + 2, end)); p = end; if (p + 1 >= b.length || u2(p) === 0xffd9) break; continue; }
    else if (m === 0xffd9) break;
    p += 2 + L;
  }
  let d = parts[0]; if (parts.length > 1) { d = new Uint8Array(parts.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of parts) { d.set(x, o); o += x.length; } }
  // resolutions: the coarsest low band, then a high band at each level
  let pos = 0, low = null;
  for (let r = 0; r <= levels; r++) {
    const wr = Math.ceil(W / 2 ** (levels - r)), n = r ? Math.floor(wr / 2) : wr, band = new Int32Array(n), PW = r ? 16384 : 32768, planes = guard + eps[r ? 3 * r - 2 : 0] - 1;
    for (let k = 0; k < Math.ceil(wr / 32768); k++) {
      const x0 = k * PW, x1 = Math.min(n, x0 + PW), nb = Math.max(0, Math.ceil((x1 - x0) / 64)), bits = new Bits(d, pos), todo = [];
      if (bits.one() && nb) { const inc = new Tree(nb), zero = new Tree(nb);
        for (let i = 0; i < nb; i++) { if (!inc.below(bits, i, 1)) continue;
          let z = 1; while (!zero.below(bits, i, z)) z++; const np = passesOf(bits); let lb = 3; while (bits.one()) lb++;
          todo.push([i, z - 1, np, bits.get(lb + Math.floor(Math.log2(np)))]); } }
      pos = bits.done();
      for (const [i, z, np, len] of todo) { const x = x0 + i * 64; block(d, pos, len, np, planes - z, Math.min(64, x1 - x), r > 0, band, x); pos += len; }
    }
    if (!r) { low = band; continue; }
    const s = low, h = band, y = new Int32Array(wr), H = h.length;                          // inverse 5/3 wavelet
    for (let i = 0; i < s.length; i++) y[2 * i] = H ? s[i] - ((h[i ? i - 1 : 0] + h[i < H ? i : H - 1] + 2) >> 2) : s[i];
    for (let i = 0; i < H; i++) y[2 * i + 1] = h[i] + ((y[2 * i] + y[2 * i + 2 < wr ? 2 * i + 2 : 2 * i]) >> 1);
    low = y;
  }
  const shift = 2 ** (prec - 1); for (let i = 0; i < W; i++) low[i] += shift;
  return low;
}

// One GRIB2 message → { ni, nj, lat1, lon1, d (degrees), values (Float32Array, NaN on land; rows run north to south) }
export function decodeField(buf) {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), neg4 = (p) => { const x = v.getUint32(p); return x & 0x80000000 ? -(x & 0x7fffffff) : x; }, neg2 = (p) => { const x = v.getUint16(p); return x & 0x8000 ? -(x & 0x7fff) : x; };
  if (v.getUint32(0) !== 0x47524942) throw new Error("not GRIB");
  let o = 16, g = null, R = 0, E = 0, D = 0, bits = 0, n = 0, map = null, data = null;
  while (v.getUint32(o) !== 0x37373737) { const L = v.getUint32(o), s = buf[o + 4];
    if (s === 3) { if (v.getUint16(o + 12) || buf[o + 71] !== 0) throw new Error("GRIB grid not handled"); g = { ni: v.getUint32(o + 30), nj: v.getUint32(o + 34), lat1: neg4(o + 46) / 1e6, lon1: neg4(o + 50) / 1e6, d: v.getUint32(o + 63) / 1e6 }; }
    else if (s === 5) { if (v.getUint16(o + 9) !== 40) throw new Error("GRIB packing not handled"); n = v.getUint32(o + 5); R = v.getFloat32(o + 11); E = neg2(o + 15); D = neg2(o + 17); bits = buf[o + 19]; }
    else if (s === 6) map = buf[o + 5] === 0 ? buf.subarray(o + 6, o + L) : null;
    else if (s === 7) data = buf.subarray(o + 5, o + L);
    o += L; }
  const row = bits && data.length ? decodeRow(data) : new Int32Array(n); if (row.length !== n) throw new Error(`decoded ${row.length} of ${n} values`);
  const values = new Float32Array(g.ni * g.nj).fill(NaN), a = 2 ** E, f = 10 ** -D; let k = 0;
  for (let i = 0; i < values.length; i++) if (!map || map[i >> 3] & (128 >> (i & 7))) values[i] = (R + row[k++] * a) * f;
  return { ...g, values };
}
