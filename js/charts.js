// Small canvas charts in the page's style. chart() draws axes, calls draw(g, X, Y) for the marks and shows tip(x, y, X, Y) on hover or touch.
import { css, fitCanvas } from "./seaview.js?v=20261231155655";
const FONT = "13px IBM Plex Sans, sans-serif";
export function chart(c, o) {
  const [g, w, h] = fitCanvas(c); if (w < 20) return; const L = o.left ?? 46, B = 24, T = 8, R = o.right ?? 10, lx = o.log ? Math.log : (v) => v, X = (v) => L + (lx(v) - lx(o.x[0])) / (lx(o.x[1]) - lx(o.x[0])) * (w - L - R), Y = (v) => h - B - (v - o.y[0]) / (o.y[1] - o.y[0]) * (h - B - T);
  g.clearRect(0, 0, w, h); g.font = FONT; g.lineWidth = 1; g.textBaseline = "middle"; g.textAlign = "right";
  for (const [v, t] of o.yt || []) { g.strokeStyle = css("--grid"); g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(w - R, Y(v)); g.stroke(); g.fillStyle = css("--ink-soft"); g.fillText(t, L - 8, Y(v)); }
  g.textAlign = "center"; let end = -99; for (const [v, t] of o.xt || []) { const x = X(v), q = g.measureText(t).width / 2; if (x - q < end + 8 || x + q > w + 2) continue; g.fillStyle = css("--ink-soft"); g.fillText(t, x, h - 9); end = x + q; }
  g.save(); g.beginPath(); g.rect(L, 0, w - L - R + 4, h - B + 1); g.clip(); o.draw(g, X, Y); g.restore(); if (!(o.yt || []).length) { g.strokeStyle = css("--grid"); g.beginPath(); g.moveTo(L, h - B); g.lineTo(w - R, h - B); g.stroke(); }
  c.setAttribute("aria-label", o.label || ""); c._o = { ...o, X, Y, L, R, w, h };
  if (c._t) return; const t = c._t = document.createElement("div"); t.className = "tip"; t.hidden = true; c.parentElement.style.position = "relative"; c.parentElement.append(t); c.style.touchAction = "pan-y";
  const hide = () => { t.hidden = true; }, move = (e) => { const q = c._o; if (!q.tip) return; const f = (e.offsetX - q.L) / (q.w - q.L - q.R), a = q.log ? q.x[0] * (q.x[1] / q.x[0]) ** f : q.x[0] + f * (q.x[1] - q.x[0]), s = f < 0 || f > 1 ? null : q.tip(a, e.offsetX, e.offsetY, q.X, q.Y); t.hidden = !s; if (!s) return; t.textContent = s; t.style.left = `${Math.max(0, Math.min(e.offsetX + 12, q.w - t.offsetWidth - 2))}px`; t.style.top = `${c.offsetTop + Math.max(0, e.offsetY - 38)}px`; };
  c.addEventListener("pointermove", move); c.addEventListener("pointerdown", move); c.addEventListener("pointerleave", hide);
}
export const line = (g, pts, X, Y, color, width = 2, gap = Infinity) => { g.strokeStyle = color; g.lineWidth = width; g.lineJoin = "round"; g.beginPath(); let p = null; for (const [x, y] of pts) { if (!Number.isFinite(y)) continue; if (p === null || x - p > gap) g.moveTo(X(x), Y(y)); else g.lineTo(X(x), Y(y)); p = x; } g.stroke(); };
export const bars = (g, n, step, X, Y, color) => { g.fillStyle = color; n.forEach((v, i) => { const a = X(i * step) + 1, b = X((i + 1) * step) - 1, y = Y(v), z = Y(0); if (v > 0) { g.beginPath(); g.roundRect(a, y, Math.max(1, b - a), z - y, [Math.min(4, (b - a) / 2, z - y), Math.min(4, (b - a) / 2, z - y), 0, 0]); g.fill(); } }); };
export const nice = (max, n = 4) => { const r = max / n, p = 10 ** Math.floor(Math.log10(r)), s = [1, 2, 2.5, 5, 10].find((k) => k * p >= r) * p, out = []; for (let v = 0; v <= max * 1.001; v += s) out.push(+v.toFixed(6)); return out; };
