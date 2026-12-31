// Writes an MP4 file from pictures and sound the browser has already packed (H.264 and AAC). Pure functions, no libraries: only the parts of the file format a player needs (ISO 14496-12, -14, -15).
// The index comes first, so a video starts playing before it has all arrived. Every picture is its own chunk, laid down in time order with the sound beside it.
const enc = new TextEncoder(), u = (n, v) => { const o = []; for (let i = n - 1; i >= 0; i--) o.push(Math.floor(v / 256 ** i) & 255); return o; }, u16 = (v) => u(2, v), u32 = (v) => u(4, v), i32 = (v) => u32(v < 0 ? v + 2 ** 32 : v);
const box = (name, ...parts) => { const b = parts.flat(Infinity), o = new Uint8Array(8 + b.length); o.set(u32(o.length)); o.set(enc.encode(name), 4); o.set(b, 8); return Array.from(o); };
const full = (name, ver, flags, ...p) => box(name, ver, u(3, flags), ...p), MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(u32), list = (rows) => [u32(rows.length), rows];
const runs = (a) => { const o = []; for (const v of a) if (o.length && o.at(-1)[1] === v) o.at(-1)[0]++; else o.push([1, v]); return o; };
const COLOUR = { primaries: { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 }, transfer: { bt709: 1, smpte170m: 6, "iec61966-2-1": 13, linear: 8 }, matrix: { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, "bt2020-ncl": 9 } };
const des = (tag, body) => [tag, 0x80, 0x80, 0x80, body.length, ...body];
// The few bytes that say how the sound is packed. Chrome gives them bare; Safari gives them inside a longer descriptor (tag 3, holding tag 4, holding tag 5), and a file with that whole thing in it won't play.
export function soundConfig(b) {
  b = Array.from(b); if (b[0] !== 3) return b; let i = 0; const open = () => { const tag = b[i++]; let n = 0, c; do { c = b[i++]; n = n * 128 + (c & 127); } while (c & 128); return [tag, n]; };
  open(); const f = b[i + 2]; i += 3 + (f & 128 ? 2 : 0) + (f & 64 ? 1 + b[i + 3] : 0) + (f & 32 ? 2 : 0);
  while (i < b.length) { const [tag, n] = open(); if (tag === 5) return b.slice(i, i + n); i += tag === 4 ? 13 : n; } throw new Error("unknown sound settings");
}
// track: { kind: "video" | "audio", scale (ticks a second), step (ticks a sample), samples: [{ data, key, time (ticks) }], config (bytes), width, height, colour, rate, channels }
function trak(tr, id, movie, offsets, end) {                               // end: a track never plays on past the picture, so films loop cleanly
  const { samples: S, step, scale } = tr, len = S.length * step, dur = Math.min(end, Math.round(len / scale * movie)), v = tr.kind === "video", shift = Math.max(0, ...S.map((s, i) => i * step - s.time)), late = S.map((s, i) => s.time + shift - i * step);
  const entry = v ? box("avc1", u(6, 0), u16(1), u(16, 0), u16(tr.width), u16(tr.height), u32(0x480000), u32(0x480000), u32(0), u16(1), u(32, 0), u16(24), u16(0xffff), box("avcC", Array.from(tr.config)), tr.colour ? box("colr", Array.from(enc.encode("nclx")), u16(COLOUR.primaries[tr.colour.primaries] ?? 1), u16(COLOUR.transfer[tr.colour.transfer] ?? 1), u16(COLOUR.matrix[tr.colour.matrix] ?? 1), tr.colour.fullRange ? 128 : 0) : [])
    : box("mp4a", u(6, 0), u16(1), u(8, 0), u16(tr.channels), u16(16), u32(0), u32(tr.rate * 65536), full("esds", 0, 0, des(3, [...u16(id), 0, ...des(4, [0x40, 0x15, ...u(3, 0), ...u32(tr.bits || 160000), ...u32(tr.bits || 160000), ...des(5, soundConfig(tr.config))]), ...des(6, [2])])));
  return box("trak", full("tkhd", 0, 3, u32(0), u32(0), u32(id), u32(0), u32(dur), u(8, 0), u16(0), u16(0), u16(v ? 0 : 0x100), u16(0), MATRIX, u32((tr.width || 0) * 65536), u32((tr.height || 0) * 65536)), shift || dur < Math.round(len / scale * movie) ? box("edts", full("elst", 0, 0, u32(1), u32(dur), u32(shift), u32(0x10000))) : [],
    box("mdia", full("mdhd", 0, 0, u32(0), u32(0), u32(scale), u32(len), u16(0x55c4), u16(0)), full("hdlr", 0, 0, u32(0), Array.from(enc.encode(v ? "vide" : "soun")), u(12, 0), 0),
      box("minf", v ? full("vmhd", 0, 1, u(8, 0)) : full("smhd", 0, 0, u32(0)), box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1))),
        box("stbl", full("stsd", 0, 0, u32(1), entry), full("stts", 0, 0, u32(1), u32(S.length), u32(step)), late.some(Boolean) ? full("ctts", 1, 0, list(runs(late).map(([n, d]) => [u32(n), i32(d)]))) : [], full("stsc", 0, 0, u32(1), u32(1), u32(1), u32(1)),
          full("stsz", 0, 0, u32(0), list(S.map((s) => u32(s.data.length)))), full("stco", 0, 0, list(offsets.map(u32))), v ? full("stss", 0, 0, list(S.flatMap((s, i) => s.key ? [u32(i + 1)] : []))) : []))));
}
export function mp4(tracks) {
  const movie = 1000, long = (t) => Math.round(t.samples.length * t.step / t.scale * movie), end = long(tracks[0]), order = tracks.flatMap((tr, k) => tr.samples.map((s, i) => ({ k, i, at: i * tr.step / tr.scale, n: s.data.length }))).sort((a, b) => a.at - b.at || a.k - b.k), top = box("ftyp", Array.from(enc.encode("isom")), u32(512), Array.from(enc.encode("isomiso2avc1mp41")));
  const head = (start) => { const off = tracks.map((t) => new Array(t.samples.length)); let p = start; for (const o of order) { off[o.k][o.i] = p; p += o.n; } return box("moov", full("mvhd", 0, 0, u32(0), u32(0), u32(movie), u32(end), u32(0x10000), u16(0x100), u(10, 0), MATRIX, u(24, 0), u32(tracks.length + 1)), tracks.map((t, k) => trak(t, k + 1, movie, off[k], end))); };
  const size = head(0).length, body = order.reduce((s, o) => s + o.n, 0); return [new Uint8Array(top), new Uint8Array(head(top.length + size + 8)), new Uint8Array([...u32(body + 8), ...enc.encode("mdat")]), ...order.map((o) => tracks[o.k].samples[o.i].data)];      // pieces for a Blob
}
