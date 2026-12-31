// Where the instruments and the map go in a recording: over the picture, or beside it with the picture made smaller to fit. arrange() is pure; the rest draws. For film.js.
import { layout } from "./instruments.js?v=20261231155655";
const even = (n) => Math.round(n / 2) * 2;
// W, H: the whole film. n: how many numbers the instruments have, 0 for none. Gives { movie: [x, y, w, h], dials: where instruments.js would put them, or null, map: [x, y, w, h] or null, cover: what hides the picture, [[left, top, right, bottom], …] as shares of it }.
export function arrange(W, H, { n = 0, map = false, beside = true } = {}) {
  const s = Math.min(W, H) / 1080, little = Math.min(W, H) < 400, p = Math.max(8, Math.round(22 * s)), whole = [0, 0, W, H], tall = H > W;
  if (!n && !map) return { movie: whole, dials: null, map: null, cover: [] };
  if (!beside) {
    const L = n ? layout(W, H, n) : null, pad = 40 * Math.max(s, .42), w = Math.round(W * (tall ? .42 : W / H < 1.2 ? .32 : .23)), h = Math.round(w * (tall ? .8 : .95)), box = map ? [W - pad - w, L && L.x + L.w * L.k > W - pad - w - p ? L.y + L.h * L.k + p : pad, w, h] : null, share = (x, y, a, b) => [x / W, y / H, (x + a) / W, (y + b) / H];
    return { movie: whole, dials: L, map: box, cover: [...(L ? [share(L.x, L.y, L.w * L.k, L.h * L.k)] : []), ...(box ? [share(...box)] : [])] };
  }
  if (tall) {                                                              // instruments across the top, the map across the bottom
    let L = null, top = 0, low = 0; if (n) { const m = little ? Math.min(n, 4) : n, cols = m > 4 ? 3 : 2, w = 122 + 78 * cols, k = Math.min((W - 2 * p) / w, little ? 1 : 2.6 * s); top = even(116 * k + 2 * p); L = { x: (W - w * k) / 2, y: p, k, w, h: 116, cols, dial: 92, n: m }; }
    if (map) low = even(.24 * H); return { movie: [0, top, W, H - top - low], dials: L, map: map ? [p, H - low + p, W - 2 * p, low - 2 * p] : null, cover: [] };
  }
  const side = even(W * (little ? map && n ? .29 : .36 : W / H < 1.2 ? .28 : .24)), w = side - 2 * p; let L = null, used = 0;      // a column down the left; a small GIF with both keeps the dial and drops the numbers
  if (n) { const m = little ? map ? 0 : Math.min(n, 4) : n, h = m ? 168 + Math.ceil(m / 2) * 58 : 164, k = Math.min(w / 190, (map ? .56 * H : H - 2 * p) / h); used = h * k; L = { x: (side - 190 * k) / 2, y: 0, k, w: 190, h, cols: 2, dial: 140, n: m }; }
  const room = H - 2 * p - (n ? used + p : 0), mh = map ? Math.min(room, 1.5 * w) : 0, y = (H - used - mh - (n && map ? p : 0)) / 2; if (L) L.y = y;
  return { movie: [side, 0, W - side, H], dials: L, map: map ? [p, H - y - mh, w, mh] : null, cover: [] };
}
// A copy of the map on the page, as it stands: its layer, its zoom and the boat. Taken once, since at true speed she hardly moves on it during a film.
export function mapNow() {
  const m = document.getElementById("map"); if (!m?.clientWidth || !m.width) return null; const c = document.createElement("canvas"); c.width = m.width; c.height = m.height; c.getContext("2d").drawImage(m, 0, 0); const d = m.width / m.clientWidth, r = document.getElementById("ramp"), ticks = [...document.querySelectorAll("#ticks span")].map((q) => q.textContent); let ramp = null; if (r?.width) { ramp = document.createElement("canvas"); ramp.width = r.width; ramp.height = r.height; ramp.getContext("2d").drawImage(r, 0, 0); }
  return { c, d, at: m.mark?.map((v) => v * d) || null, name: document.getElementById("lname")?.textContent || "", ramp, from: ticks[0] || "", to: ticks.at(-1) || "" };
}
// The part of a map Mw by Mh to show in a box w by h: up to two thirds of it, with the boat or the ring in the middle where the edges allow. at: her place on it, or null.
export function crop(Mw, Mh, w, h, at) { const on = at && at[0] >= 0 && at[1] >= 0 && at[0] <= Mw && at[1] <= Mh, k = Math.min(Mw / w, Mh / h) * (on ? .72 : 1), a = w * k, b = h * k, [x, y] = on ? at : [Mw / 2, Mh / 2]; return [Math.min(Mw - a, Math.max(0, x - a / 2)), Math.min(Mh - b, Math.max(0, y - b / 2)), a, b]; }
export function drawMap(g, [x, y, w, h], M) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, Math.min(12, w * .04)); g.clip(); g.imageSmoothingQuality = "high"; const strip = w >= 190 && M.name, f = Math.min(24, Math.max(11, Math.min(w * .055, h * .08))), b = strip ? f * 2.9 : 0; g.drawImage(M.c, ...crop(M.c.width, M.c.height, w, h - b, M.at), x, y, w, h - b);
  if (strip) { g.fillStyle = "#08161c"; g.fillRect(x, y + h - b, w, b); g.fillStyle = "#eaf4f6"; g.textBaseline = "alphabetic"; g.textAlign = "left"; g.font = `500 ${f}px "IBM Plex Sans", sans-serif`; g.fillText(M.name, x + f * .7, y + h - b + f * 1.2, w - f * 1.4); g.font = `400 ${f * .9}px "IBM Plex Sans", sans-serif`; const a = g.measureText(M.from).width, e = g.measureText(M.to).width, Y = y + h - f * .65; g.fillText(M.from, x + f * .7, Y); g.fillText(M.to, x + w - f * .7 - e, Y); if (M.ramp) g.drawImage(M.ramp, x + f * 1.2 + a, Y - f * .6, w - f * 2.4 - a - e, f * .5); }
  g.restore();
}
