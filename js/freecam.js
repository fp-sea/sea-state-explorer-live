// The free camera: Shift and left-click on the sea. It starts from the view on screen, goes anywhere round the boat, and travels with her. FOR LOOKS.
// Drag looks around; Shift and drag slides it, so what you touch follows the hand; the wheel or W A S D flies, Q and E go down and up. T adds a stop to the tour in Record. Shift and click again, Esc or a view button leaves.
export const REACH = 600, TOP = 300, FAST = 3;                              // m from the boat, m up, times faster with Shift
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
export class FreeCam {
  constructor(eye, gaze) { const g = norm(gaze); this.eye = [...eye]; this.yaw = Math.atan2(g[0], -g[2]); this.pitch = Math.asin(g[1]); this.shot = () => { const e = [...this.eye], g = this.gaze; return { eye: e, look: e.map((v, i) => v + g[i]) }; }; }
  get gaze() { const c = Math.cos(this.pitch); return [Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c]; }
  turn(dx, dy) { this.yaw += dx; this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch + dy)); }
  // metres to the right of the view, up the picture and along the gaze
  move(right, up, ahead) {
    const g = this.gaze, r = [Math.cos(this.yaw), 0, Math.sin(this.yaw)], u = [-Math.sin(this.yaw) * Math.sin(this.pitch), Math.cos(this.pitch), Math.cos(this.yaw) * Math.sin(this.pitch)], e = this.eye.map((v, i) => v + r[i] * right + u[i] * up + g[i] * ahead), far = Math.hypot(e[0], e[2]), k = far > REACH ? REACH / far : 1;
    this.eye = [e[0] * k, Math.max(.5, Math.min(TOP, e[1])), e[2] * k];
  }
  get span() { return Math.max(4, Math.min(150, Math.hypot(...this.eye))); }      // far off it moves in bigger steps, close in with care
}
const KEYS = { KeyW: [0, 0, 1], KeyS: [0, 0, -1], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyE: [0, 1, 0], KeyQ: [0, -1, 0] };      // by place on the keyboard, so other layouts work
// Fingers on the sea: one looks round, two slide it (what you touch follows them), and spreading or closing them flies in or out. Ids keep it from jumping when a finger lifts.
export class Fingers {
  constructor() { this.at = new Map(); }
  down(id, x, y) { if (this.at.size < 2) this.at.set(id, [x, y]); }
  up(id) { this.at.delete(id); }
  // What this finger's move means: { look } or { slide, ahead }, in pixels and as a share of the distance. Null for a finger not in use.
  move(id, x, y) {
    const p = this.at.get(id); if (!p) return null; const d = [x - p[0], y - p[1]], other = [...this.at].find(([k]) => k !== id)?.[1]; this.at.set(id, [x, y]); if (!other) return { look: d };
    const far = (q) => Math.max(40, Math.hypot(q[0] - other[0], q[1] - other[1])); return { slide: [d[0] / 2, d[1] / 2], ahead: Math.log(far([x, y]) / far(p)) };
  }
}
// The page's part. changed(on): the page marks its view buttons. Returns { on, leave, down, drag, up, wheel, fly }, which seaview.js calls.
// stop: adds the view as a stop on the tour in Record, and returns what to say.
export function freeCam({ ocean, scene, kick, changed, stop }) {
  const chip = document.createElement("div"), held = new Set(), pads = new Fingers(), touch = navigator.maxTouchPoints > 0 && matchMedia("(pointer: coarse)").matches; let start = null, fast = false; chip.id = "free"; chip.hidden = true;
  chip.innerHTML = `<span><b>Free camera.</b> ${touch ? "One finger looks. Two fingers slide. Spread or pinch to fly in or out." : "Drag to look. Shift-drag to move. Wheel or W A S D to fly, Q and E for down and up."}</span><button type="button" class="act" data-a="stop">Add stop${touch ? "" : " (T)"}</button><button type="button" class="act" data-a="leave">Leave${touch ? "" : " (Esc)"}</button>`; scene.append(chip);
  // Under the buttons in full screen, however many rows they take. In the page they aren't over the picture.
  const bar = scene.parentElement.querySelector(".over.top"), watch = new ResizeObserver(() => { const a = bar.getBoundingClientRect(), b = scene.getBoundingClientRect(); chip.style.setProperty("--under", `${Math.max(0, Math.round(a.bottom - b.top))}px`); }); if (bar) { watch.observe(bar); watch.observe(scene); }
  const enter = (eye = ocean.eye, gaze = ocean.gaze) => { if (!eye || !gaze) return false; ocean.roam(new FreeCam(eye, gaze)); chip.hidden = false; changed(true); kick(); return true; };
  const leave = () => { held.clear(); pads.at.clear(); if (!ocean.free) return; ocean.roam(null); chip.hidden = true; changed(false); kick(); }; let told = 0; const help = chip.firstElementChild.innerHTML, add = () => { chip.firstElementChild.textContent = stop(); clearTimeout(told); told = setTimeout(() => { chip.firstElementChild.innerHTML = help; }, 3000); };
  chip.onclick = (e) => { const a = e.target.dataset.a; if (a === "stop") add(); else if (a === "leave") leave(); };
  const typing = (e) => e.target.closest?.("input, select, textarea, [contenteditable]");
  addEventListener("keydown", (e) => { if (!ocean.roams || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === "Escape") return leave(); if (typing(e)) return; if (e.code === "KeyT" && !e.repeat) return add(); if (!KEYS[e.code]) return; fast = e.shiftKey; held.add(e.code); e.preventDefault(); kick(); });
  addEventListener("keyup", (e) => { fast = e.shiftKey; held.delete(e.code); }); addEventListener("blur", () => held.clear());
  return {
    get on() { return ocean.roams; }, leave, to: enter,
    down(e) { start = null; if (!e.shiftKey || e.button !== 0) return false; const was = ocean.roams; if (!was && !enter()) return false; start = { was, moved: 0 }; return true; },      // true: this drag slides the camera
    slide(dx, dy) { const k = 2 * Math.tan(ocean.fov * Math.PI / 360) / ocean.canvas.clientHeight * ocean.free.span; ocean.free.move(-dx * k, dy * k, 0); },
    drag(dx, dy) { start.moved += Math.hypot(dx, dy); this.slide(dx, dy); },
    pads, finger(e) { const m = pads.move(e.pointerId, e.clientX, e.clientY); if (!m) return; if (m.look) { const k = 1.1 / ocean.canvas.clientHeight / ocean.zoom; ocean.drag(m.look[0] * k, m.look[1] * k); } else { this.slide(...m.slide); ocean.free.move(0, 0, m.ahead * ocean.free.span); } },
    up() { const s = start; start = null; if (s?.was && s.moved < 5) leave(); },
    wheel(e) { const lines = e.deltaMode ? 16 : 1; ocean.free.move(0, 0, -Math.max(-120, Math.min(120, e.deltaY * lines)) * .0016 * ocean.free.span); },
    fly(dt) { if (!chip.hidden && !ocean.free) { chip.hidden = true; held.clear(); } if (!held.size || !ocean.roams) return false; const v = [0, 1, 2].map((i) => [...held].reduce((s, k) => s + KEYS[k][i], 0)), s = Math.max(3, .5 * ocean.free.span) * dt * (fast ? FAST : 1); ocean.free.move(...v.map((x) => x * s)); return true; },
  };
}
