// Moving marks on a map: tapered streaks that lie along the direction of travel, thick end leading. Shared by the Pacific and channel maps.
// Why streaks: in tests, people read moving streaks along the flow faster and better than arrows, and worst of all short lines lying across it (Ware 2016, abstract).
// No flicker: each streak fades in and out, starts from an evenly spread set of places, turns smoothly, and is drawn on every screen refresh.
const LEVELS = 8, IN = .6, OUT = .9;
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export const fade = (age, life) => Math.max(0, Math.min(1, age / IN, (life - age) / OUT));
// opts: toXY(x, y) and fromXY(X, Y) between map and screen; motion(x, y) → null, or { dx, dy: map units a second, ux, uy: screen direction, len: pixels };
// on() → show at all; still: no movement; dark() → theme; after(g) → draw over the top, such as cutting out land.
export function movingMarks(canvas, fit, o) {
  const swarm = []; let seen = true, last = 0, k = 1, dirty = true; new IntersectionObserver((x) => { seen = x.at(-1).isIntersecting; }).observe(canvas.parentElement);
  const born = (p, w, h, spread) => { for (let i = 0; i < 4; i++) { const X = halton(k, 2) * w, Y = halton(k, 3) * h; k = k % 60000 + 1; const [x, y] = o.fromXY(X, Y), m = o.motion(x, y); if (m) { Object.assign(p, { x, y, ux: m.ux, uy: m.uy, len: m.len, life: 3.5 + Math.random() * 3.5, dead: 0 }); p.age = spread ? Math.random() * p.life : 0; return; } } p.dead = .4 + Math.random() * .4; };
  requestAnimationFrame(function draw(now) {
    requestAnimationFrame(draw); const dt = Math.min(.05, (now - last) / 1000); last = now; const on = o.on(); canvas.hidden = !on; if (!on || !seen || (o.still && !dirty)) return; dirty = false;
    const [g, w, h] = fit(canvas), n = Math.min(o.max || 420, Math.round(w * h / 1250)), P = Array.from({ length: LEVELS }, () => new Path2D()), turn = Math.min(1, dt / .35), fresh = !swarm.length || o.still; if (o.still) { swarm.length = 0; k = 1; } while (swarm.length < n) swarm.push({ dead: 0, life: 0, age: 1, new: fresh }); swarm.length = n; g.clearRect(0, 0, w, h);
    for (const p of swarm) {
      if (p.dead > 0) { p.dead -= dt; if (p.dead > 0) continue; } if (p.age >= p.life) { born(p, w, h, p.new); p.new = false; if (p.dead > 0) continue; }
      const m = o.motion(p.x, p.y); if (m) { p.ux += (m.ux - p.ux) * turn; p.uy += (m.uy - p.uy) * turn; const q = Math.hypot(p.ux, p.uy) || 1; p.ux /= q; p.uy /= q; p.len += (m.len - p.len) * turn; if (!o.still) { p.x += m.dx * dt; p.y += m.dy * dt; } } else p.life = Math.min(p.life, p.age + OUT * .5);
      if (!o.still) p.age += dt; const [X, Y] = o.toXY(p.x, p.y); if (X < -40 || Y < -40 || X > w + 40 || Y > h + 40) { p.age = p.life; continue; }
      const f = o.still ? 1 : fade(p.age, p.life), v = Math.ceil(f * LEVELS) - 1; if (v < 0) continue; const r = 1.9, nx = -p.uy * r, ny = p.ux * r, a = Math.atan2(p.uy, p.ux), c = P[v]; c.moveTo(X - p.ux * p.len, Y - p.uy * p.len); c.lineTo(X + nx, Y + ny); c.arc(X, Y, r, a + Math.PI / 2, a - Math.PI / 2, true); c.closePath();
    }
    const D = o.dark(); g.lineJoin = "round"; g.strokeStyle = D ? "#03121a" : "#fff"; g.lineWidth = 1.6; P.forEach((c, i) => { const v = (i + 1) / LEVELS; g.globalAlpha = v * (D ? .5 : .75); g.stroke(c); g.globalAlpha = v * .9; g.fillStyle = D ? "#fff" : "#04232b"; g.fill(c); }); g.globalAlpha = 1; o.after?.(g);
  });
  return { redraw() { dirty = true; } };
}
