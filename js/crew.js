// Two people aboard, FOR LOOKS: one at the helm, one sitting to windward nearer the cabin. Made up: not modelled on anyone. The first holds the tiller or wheel, which turns with the simulated rudder (yaw.js), lean toward upright as she rolls, and look about.
// They change nothing: her motion, speed and steering are worked out without them. Pure sums at the top; the drawing is the Crew class at the end.
// Boat coordinates, metres: x to windward here (ocean.js mirrors them on the other tack), y up, z aft.
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); }, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// 3 x 3 turns, by rows
const mv = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]], mm = (A, B) => [0, 3, 6].flatMap((r) => [0, 1, 2].map((c) => A[r] * B[c] + A[r + 1] * B[c + 3] + A[r + 2] * B[c + 6]));
const spin = (k, a) => { const [x, y, z] = k, c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };
const from = (a, b) => { const k = cross(a, b), l = len(k); return l < 1e-6 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : spin(k.map((v) => v / l), Math.atan2(l, dot(a, b))); };
// Where they sit: on the windward cockpit seat, back to the coaming, feet in the well. steer: which hand is on the helm (+1 the one nearer the bow). Seat and floor heights come from the boat's own shape.
export const PLACE = { cutter: { x: .65, z: 2.98, steer: -1 }, ps37: { x: .76, z: 3.86, steer: 1 } }, MATE = { cutter: { x: .66, z: 2.36, steer: 0 }, ps37: { x: .74, z: 3.08, steer: 0 } };
export const GEAR = 8, SLIP = .6;                                           // wheel turns this many times as far as the rudder (a guess); a hand rides the rim this far (rad) before it lets it slide by
// What turns with the rudder. helm: rudder angle, rad, + turns her to starboard. Gives the turn and the point it goes round.
export const turned = (st, helm) => st.wheel ? { M: spin([0, 0, 1], -helm * GEAR), at: st.wheel } : { M: spin(st.axis, helm), at: st.post };
const ARM = .285, FORE = .325;
// Two-bone reach: where the elbow goes when the shoulder is at s and the hand at h, bent toward p.
export function elbow(s, h, p) { const d = sub(h, s), l = clamp(len(d), .08, (ARM + FORE) * .995), u = unit(d), a = (ARM * ARM - FORE * FORE + l * l) / (2 * l), r = Math.sqrt(Math.max(0, ARM * ARM - a * a)), q = unit(sub(p, u.map((v) => v * dot(p, u)))); return { elbow: add(add(s, u, a), q, r), hand: add(s, u, l) }; }
// The whole skeleton. up: which way is really up, in boat coordinates; look: [turn, nod] of the head beyond facing forward, rad; helm as above, already mirrored.
// When the helm is out of reach they lean toward it, just far enough.
export function skeleton(st, kind, o = {}) { let k = bones(st, kind, o); if (k.short <= 0) return k; let a = 0, b = .6; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; bones(st, kind, o, m).short > 0 ? a = m : b = m; } return bones(st, kind, o, b); }
function bones(st, kind, { up = [0, 1, 0], look = [0, 0], helm = 0, mate = false }, lunge = 0) {
  const W = (mate ? MATE : PLACE)[kind], hip = [W.x, st.seat + .115, W.z], f = [-1, 0, 0], s = [0, 0, -1];      // f: the way the hips face, inboard; s: toward the bow, their right hand side
  const sway = clamp(Math.atan2(up[0], up[1]) * .55, -.12, .24), nod = clamp(Math.atan2(up[2], up[1]) * .6, -.18, .18), lean = mm(spin([0, 0, 1], -(sway + .07) + lunge), spin([1, 0, 0], nod)), body = mm(lean, spin([0, 1, 0], -.42));      // the trunk turns toward the bow and leans back to stay nearer upright
  const at = (v) => add(hip, mv(body, v)), neck = at([-.02, .50, 0]), level = mm(from([0, 1, 0], unit([up[0] * .85, 1, up[2] * .85])), mm(spin([0, 1, 0], -1.35 + look[0]), spin([0, 0, 1], .05 + look[1]))), head = add(neck, mv(level, [-.025, .145, 0]));
  const sh = [1, -1].map((e) => at([-.02, .425, -.185 * e])), knee = [1, -1].map((e) => [W.x - .43, st.floor + .53, W.z - .13 * e - .03]), foot = [1, -1].map((e) => [W.x - .49 - .05 * e, st.floor + .085, W.z - .15 * e - .02]), hips = [1, -1].map((e) => [W.x - .02, hip[1], W.z - .095 * e]);
  const T = turned(st, helm), grip = st.wheel ? (() => { const a = .50 - clamp(helm * GEAR, -SLIP, SLIP); return add(st.wheel, [Math.cos(a) * .36, Math.sin(a) * .36, .02]); })() : add(T.at, mv(T.M, sub(st.grip, T.at))), rest = (e) => [W.x - .30, st.floor + .655, W.z - .13 * e - .03];
  let short = 0; const arms = [1, -1].map((e, i) => { const mine = e === W.steer, h = add(mine ? grip : rest(e), unit(sub(sh[i], mine ? grip : rest(e))), mine ? .055 : .02); if (mine) short = len(sub(h, sh[i])) - (ARM + FORE) * .985; return { shoulder: sh[i], ...elbow(sh[i], h, add([.35, -1, 0], s, .55 * e)) }; });
  return { hip, body, neck, head, level, arms, legs: [0, 1].map((i) => ({ hip: hips[i], knee: knee[i], foot: foot[i] })), f, grip, short };
}
// ---- clothes, by a simple rule of ours, not advice. o: { la, month (0 to 11), wind (kt), rain, dark, dull }; was: what they have on, so a wind near a limit doesn't have them changing back and forth.
// How warm a place is goes by its latitude and the season, since the page has no air temperature: warm in Hawaiʻi all year, cold off Washington all year. With no place, mild.
export const warmth = (la, month) => { if (la == null) return "mild"; const w = Math.cos((month - (la < 0 ? 1 : 7)) * Math.PI / 6), c = Math.abs(la) - 5 * w; return c < 28 ? "warm" : c < 40 ? "mild" : "cold"; };      // w: 1 in August, -1 in February, north of the equator
export function outfit({ la = null, month = 0, wind = 10, rain = 0, dark = false, dull = false }, was = null) {
  const T = warmth(la, month), over = (kt, had) => wind >= kt - (had ? 3 : 0), wet = rain > .05, spray = over(20, was?.coat && T === "warm" && !was.dark), rough = over(28, was?.rough), coat = T !== "warm" || wet || spray || dark, long = T !== "warm" || rough || dark;
  return { coat, long, rough, dark, gloves: T === "cold" || rough, hat: wet ? "hood" : T === "cold" || T === "mild" && dark ? "beanie" : "cap", glasses: !dark && !dull && !wet };
}
export const named = (w) => [w.coat, w.long, w.gloves, w.hat, w.glasses].join();
// ---- shapes: distance to a tapered limb and to an egg, blended where they meet
const limb = (a, b, r, q = r) => { const d = sub(b, a), l = dot(d, d) || 1; return (p) => { const t = clamp(dot(sub(p, a), d) / l, 0, 1), x = p[0] - a[0] - d[0] * t, y = p[1] - a[1] - d[1] * t, z = p[2] - a[2] - d[2] * t; return Math.sqrt(x * x + y * y + z * z) - (r + (q - r) * t); }; };
const egg = (c, r, M) => (p) => { let v = sub(p, c); if (M) v = [M[0] * v[0] + M[3] * v[1] + M[6] * v[2], M[1] * v[0] + M[4] * v[1] + M[7] * v[2], M[2] * v[0] + M[5] * v[1] + M[8] * v[2]]; const a = Math.hypot(v[0] / r[0], v[1] / r[1], v[2] / r[2]), b = Math.hypot(v[0] / r[0] ** 2, v[1] / r[1] ** 2, v[2] / r[2] ** 2); return b < 1e-9 ? -Math.min(...r) : a * (a - 1) / b; };
const join = (k, ...F) => (p) => { let d = F[0](p); for (let i = 1; i < F.length; i++) { const e = F[i](p), h = Math.max(0, k - Math.abs(d - e)) / k; d = Math.min(d, e) - h * h * k * .25; } return d; };
// The surface where a distance is zero, as points, normals and triangles (surface nets), with g between grid points.
export function skin(F, lo, hi, g) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / g) + 1), D = new Float32Array(n[0] * n[1] * n[2]), id = (i, j, k) => i + n[0] * (j + n[1] * k), B = 4, P = [], N = [], I = [], cell = new Int32Array(D.length).fill(-1);
  // block by block: one far from the surface needs only a single look
  for (let K = 0; K < n[2]; K += B) for (let J = 0; J < n[1]; J += B) for (let A = 0; A < n[0]; A += B) { const m = F([lo[0] + (A + 1.5) * g, lo[1] + (J + 1.5) * g, lo[2] + (K + 1.5) * g]), far = Math.abs(m) > 8 * g; for (let k = K; k < Math.min(K + B, n[2]); k++) for (let j = J; j < Math.min(J + B, n[1]); j++) for (let i = A; i < Math.min(A + B, n[0]); i++) D[id(i, j, k)] = far ? m : F([lo[0] + i * g, lo[1] + j * g, lo[2] + k * g]); }
  const grad = (p) => { const e = .004; return unit([0, 1, 2].map((i) => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return F(a) - F(b); })); };
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const v = [], c = []; for (let q = 0; q < 8; q++) { c.push([q & 1, q >> 1 & 1, q >> 2]); v.push(D[id(i + c[q][0], j + c[q][1], k + c[q][2])]); } if (v.every((x) => x > 0) || v.every((x) => x <= 0)) continue; let s = [0, 0, 0], m = 0;
    for (let a = 0; a < 8; a++) for (const b of [a | 1, a | 2, a | 4]) if (b !== a && v[a] > 0 !== v[b] > 0) { const t = v[a] / (v[a] - v[b]); s = s.map((x, q) => x + c[a][q] + (c[b][q] - c[a][q]) * t); m++; }
    let p = [i, j, k].map((x, q) => lo[q] + (x + s[q] / m) * g); const w = grad(p); p = add(p, w, -F(p)); cell[id(i, j, k)] = P.length; P.push(p); N.push(grad(p)); }
  const U = [1, n[0], n[0] * n[1]]; for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const o = id(i, j, k); for (let a = 0; a < 3; a++) { const inn = D[o] <= 0; if (inn === D[o + U[a]] <= 0) continue; const u = U[(a + 1) % 3], w = U[(a + 2) % 3], q = [cell[o], cell[o - u], cell[o - u - w], cell[o - w]]; if (q.some((x) => x < 0)) continue; I.push(...(inn ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]])); } }
  return { P, N, I };
}
// Colours as in boat.js: the blue number also says what the surface is, 2 a step (0 plain, 3 gloss, 7 cloth with folds).
const c = (r, g, b, k = 0) => [r, g, b + 2 * k], JACKET = c(.40, .075, .035, 7), TROUSER = c(.030, .038, .052, 7), BOOT = c(.05, .048, .045), GLOVE = c(.055, .055, .06), FLESH = c(.42, .24, .155), CAP = c(.50, .47, .40), VEST = c(.035, .06, .13, 7), LENS = c(.012, .012, .014, 3), HAIR = c(.05, .032, .02), BRAID = c(.55, .42, .06), SHIRT = c(.46, .55, .60, 7), SHORTS = c(.20, .17, .12, 7), SHOE = c(.17, .10, .06), KNIT = c(.03, .10, .12, 7);
// Which bone moves a point: 0 legs and seat (still), 1 trunk, 2 head, 3 and 4 the bow-side arm, 5 and 6 the other.
export const FOUL = { coat: true, long: true, gloves: true, hat: "cap", glasses: true };
const LOOKS = [{}, { JACKET: c(.055, .13, .20, 7), TROUSER: c(.045, .045, .050, 7), CAP: c(.045, .07, .12), VEST: c(.24, .030, .028, 7), FLESH: c(.27, .145, .085), HAIR: c(.018, .014, .012), SHIRT: c(.60, .52, .42, 7), SHORTS: c(.06, .08, .11, 7), KNIT: c(.32, .10, .05, 7) }];      // the second person's own colours
function* dress(k, w = FOUL, mate = false) {
  const hue = { JACKET, TROUSER, CAP, VEST, FLESH, HAIR, SHIRT, SHORTS, KNIT, ...LOOKS[+mate] };
  const { hip, body, head, level, arms, legs } = k, at = (x, y, z) => add(hip, mv(body, [x, y, z])), h = (x, y, z) => add(head, mv(level, [x, y, z])), parts = [], put = (F, col, g, pts, pad, bone) => { const lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])) - pad), hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])) + pad); parts.push({ ...skin(F, lo, hi, g), col, bone }); };
  const z0 = w.coat ? 0 : -.014, trunk = [egg(at(0, .05, 0), [.135 + z0, .15, .185 + z0], body), egg(at(-.005, .20, 0), [.130 + z0, .17, .170 + z0], body), egg(at(-.012, .345, 0), [.130 + z0, .16, .195 + z0], body), limb(at(-.01, .44, -.12), at(-.01, .44, .12), .066 + z0), limb(at(0, .43, 0), at(-.015, w.coat ? .545 : .49, 0), .088 + 1.5 * z0, .080 + 1.5 * z0), ...(w.coat && w.hat !== "hood" ? [limb(at(.085, .46, -.06), at(.085, .46, .06), .062), limb(at(.09, .47, 0), at(.10, .36, 0), .060, .035)] : []), limb(at(0, .0, -.05), at(0, .0, .05), .155 + z0)], sleeves = arms.map((a) => join(.03, limb(a.shoulder, a.elbow, .082 + 1.3 * z0, .068 + 1.3 * z0), limb(a.elbow, add(a.hand, sub(a.elbow, a.hand), .14), .068 + 1.3 * z0, .054 + 1.3 * z0)));
  const near = (p) => { const d = [Math.min(...trunk.map((F) => F(p))), ...sleeves.map((F) => F(p))]; const w = [0, 0, 0, 0, 0, 0, 0], e = d.map((x) => Math.exp(-Math.max(0, x + .02) / .022)), all = e[0] + e[1] + e[2], y = clamp((dot(sub(p, hip), [body[1], body[4], body[7]]) + .02) / .16, 0, 1); w[1] = e[0] / all * y; w[0] = e[0] / all * (1 - y); arms.forEach((a, i) => { const u = unit(sub(a.elbow, a.shoulder)), v = unit(sub(a.hand, a.elbow)), t = clamp(.5 + dot(sub(p, a.elbow), unit(add(u, v))) / .09, 0, 1), s = e[1 + i] / all; w[3 + 2 * i] = s * (1 - t); w[4 + 2 * i] = s * t; }); return w; }, only = (b) => () => { const w = [0, 0, 0, 0, 0, 0, 0]; w[b] = 1; return w; };
  const coat = join(.045, ...trunk, ...sleeves), folds = (p) => { const [x, y, z] = p; return .0045 * Math.sin(38 * y + 9 * Math.sin(11 * z + 3 * x)) * Math.sin(17 * z + 14 * x + 2 * Math.sin(23 * y)) + .0030 * Math.sin(61 * (y + .5 * x) + 5 * Math.sin(19 * z)); };      // stiff waterproof cloth, creased
  put((p) => { const d = coat(p); return d > .05 ? d : d + folds(p) * (w.coat ? 1 : .6); }, w.coat ? hue.JACKET : hue.SHIRT, .019, [at(0, -.1, 0), at(0, .5, 0), ...arms.flatMap((a) => [a.shoulder, a.elbow, a.hand])], .22, near);
  yield;
  const fall = (l, t) => add(l.hip, sub(l.knee, l.hip), t);      // long waterproof trousers, or shorts and bare legs
  put(join(.05, egg(add(hip, [0, -.03, 0]), [.115, .085, .16]), ...legs.flatMap((l) => w.long ? [limb(l.hip, l.knee, .092, .070), limb(l.knee, add(l.foot, [0, .1, 0]), .069, .062)] : [limb(l.hip, fall(l, .74), .090, .080)])), w.long ? hue.TROUSER : hue.SHORTS, .02, [hip, ...legs.flatMap((l) => w.long ? [l.knee, l.foot] : [l.knee])], .21, only(0));
  if (!w.long) for (const l of legs) { const calf = add(add(l.knee, sub(l.foot, l.knee), .30), [.018, 0, 0]); put(join(.04, limb(fall(l, .6), l.knee, .066, .053), limb(l.knee, calf, .050, .054), limb(calf, add(l.foot, [0, .03, 0]), .054, .036)), hue.FLESH, .013, [fall(l, .6), l.knee, calf, l.foot], .09, only(0)); }
  yield;
  for (const l of legs) put(join(.03, limb(add(l.foot, [0, w.long ? .16 : -.005, 0]), l.foot, w.long ? .055 : .044, w.long ? .052 : .046), limb(add(l.foot, [.02, -.03, 0]), add(l.foot, [-.155, -.042, -.02]), .046, .040)), w.long ? BOOT : SHOE, .013, [l.foot, add(l.foot, [-.16, 0, 0]), add(l.foot, [0, .16, 0])], .08, only(0));
  arms.forEach((a, i) => { const u = unit(sub(a.hand, a.elbow)), v = unit(cross(u, [0, 1, 0])), p = (x, y, z) => add(add(add(a.hand, u, x), cross(v, u), y), v, z); put(join(.018, limb(p(-.075, 0, 0), p(-.01, 0, 0), .031, .034), limb(p(.03, .008, -.026), p(.03, .008, .026), .029), limb(p(.062, -.014, -.030), p(.062, -.014, .030), .019), limb(p(.045, -.04, -.026), p(.045, -.04, .026), .016), limb(p(.0, -.005, .028 * (i ? -1 : 1)), p(.045, -.028, .04 * (i ? -1 : 1)), .017, .014)), w.gloves ? GLOVE : hue.FLESH, .010, [p(-.08, 0, 0), p(.07, 0, 0)], .075, only(4 + 2 * i)); });
  yield;
  // Head: faces -x in its own frame. Skull, jaw, nose, ears; a cap with a peak, hair below it at the back, wrap-round sunglasses.
  const E = (x, y, z, r) => egg(h(x, y, z), r, level), L = (a, b, r, q) => limb(h(...a), h(...b), r, q), box = [h(-.19, 0, 0), h(.12, 0, 0), h(0, .14, 0), h(0, -.2, 0), h(0, 0, .1), h(0, 0, -.1)];
  put(join(.022, E(.008, .025, 0, [.094, .104, .074]), E(-.036, -.045, 0, [.056, .066, .054]), L([-.080, -.088, -.012], [-.080, -.088, .012], .020), L([-.088, .012, 0], [-.107, -.022, 0], .011, .015), L([-.084, -.055, -.018], [-.084, -.055, .018], .013), L([0, -.05, 0], [.022, -.17, 0], .056, .060), E(.012, -.012, .076, [.020, .031, .010]), E(.012, -.012, -.076, [.020, .031, .010])), hue.FLESH, .009, box, .03, only(2));
  if (w.hat !== "beanie") put(join(.02, (p) => Math.max(E(.012, .036, 0, [.104, .108, .084])(p), -dot(sub(p, h(0, .040, 0)), mv(level, [.18, .98, 0]))), E(-.115, .050, 0, [.078, .010, .068])), hue.CAP, .009, box, .04, only(2));
  if (w.hat === "beanie") put((p) => Math.max(E(.010, .030, 0, [.108, .118, .090])(p), -dot(sub(p, h(0, .022, 0)), mv(level, [.42, .91, 0]))) - .003, hue.KNIT, .009, [...box, h(0, .17, 0)], .04, only(2));
  if (w.hat === "hood") put((p) => Math.max(join(.05, E(.018, .020, 0, [.132, .142, .116]), limb(h(.02, -.07, 0), h(.03, -.17, 0), .098, .096))(p), -E(-.03, .0, 0, [.118, .118, .094])(p), dot(sub(p, h(-.082, 0, 0)), mv(level, [-1, .18, 0]))) + .003 * Math.sin(70 * p[1] + 40 * p[2]), hue.JACKET, .011, [...box, h(.02, -.22, .1), h(.02, -.22, -.1), h(0, .17, 0)], .07, only(2));
  put((p) => Math.max(E(.014, .012, 0, [.101, .104, .081])(p), dot(sub(p, h(.012, 0, 0)), mv(level, [-1, .25, 0])), -dot(sub(p, h(0, -.062, 0)), mv(level, [0, 1, 0]))), hue.HAIR, .010, box, .03, only(2));
  if (!w.glasses) for (const e of [-1, 1]) { put(E(-.0765, .010, .030 * e, [.0085, .0055, .013]), LENS, .004, [h(-.0765, .010, .030 * e)], .02, only(2)); put(L([-.086, .031, .016 * e], [-.076, .031, .046 * e], .0055, .004), hue.HAIR, .004, [h(-.082, .031, .03 * e)], .026, only(2)); }
  if (w.glasses) put((p) => Math.max(E(.004, .020, 0, [.103, .110, .080])(p), Math.abs(dot(sub(p, h(0, .012, 0)), mv(level, [0, 1, 0]))) - .019, dot(sub(p, h(-.048, 0, 0)), mv(level, [1, 0, 0]))), LENS, .008, box, .03, only(2));
  yield;
  // An inflatable life jacket: a flat collar round the neck and down the chest, and its belt.
  const lobe = (e) => join(.03, limb(at(.075, .505, .03 * e), at(.0, .52, .105 * e), .030), limb(at(.0, .52, .105 * e), at(-.128, .43, .085 * e), .030, .034), limb(at(-.128, .43, .085 * e), at(-.168, .22, .075 * e), .034, .038)); put(join(.02, lobe(1), lobe(-1)), hue.VEST, .013, [at(.1, .55, 0), at(-.17, .18, .12), at(-.17, .18, -.12), at(0, .5, .12), at(0, .5, -.12)], .06, only(1));
  put((p) => Math.max(join(.045, ...trunk)(p) - .010, Math.abs(dot(sub(p, at(0, .20, 0)), [body[1], body[4], body[7]])) - .020), hue.VEST, .014, [at(-.19, .2, .2), at(.19, .2, -.21), at(-.19, .2, -.21), at(.15, .2, .2)], .03, only(1));
  yield;
  // The tether: from the chest down to a strong point low in the well. Its top moves with the trunk and its foot stays put.
  { const a = at(-.175, .20, 0), b = add(hip, [-.62, -.42, -.42]), n = 9, q = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return add(a, sub(b, a), t).map((v, k) => k === 1 ? v - .5 * t * (1 - t) : v); }), t = (p) => clamp(dot(sub(p, a), sub(b, a)) / dot(sub(b, a), sub(b, a)), 0, 1); put((p) => Math.min(...q.slice(1).map((e, i) => limb(q[i], e, .011)(p))), BRAID, .012, q, .03, (p) => { const k = t(p); return [k, 1 - k, 0, 0, 0, 0, 0]; }); }
  yield; return parts;
}
// w: what they wear. A part at a time, so that a change of clothes never holds up the picture.
export function person(st, kind, w, mate) { const g = making(st, kind, w, mate); let q; while (!(q = g.next()).done); return q.value; }
export function* making(st, kind, w, mate = false) {
  const k0 = skeleton(st, kind, { mate }), parts = yield* dress(k0, w, mate), V = [], I = [], W = []; for (const q of parts) { const o = V.length / 9; q.P.forEach((p, i) => { V.push(...p, ...q.N[i], ...q.col); const g = q.bone(p).map((v) => v > .004 ? v : 0), all = g.reduce((x, y) => x + y, 0); W.push(...g.map((v) => v / all)); }); for (const i of q.I) I.push(i + o); }
  return { k0, rest: Float32Array.from(V), now: Float32Array.from(V), I: Uint32Array.from(I), W: Float32Array.from(W) };
}
// Move every point with its bones, into M.now.
export function move(M, k) {
  const a = M.k0, back = (R) => [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]], bone = (R, p, q) => [...R, ...sub(q, mv(R, p))], arm = (i) => { const u = a.arms[i], v = k.arms[i]; return [bone(from(unit(sub(u.elbow, u.shoulder)), unit(sub(v.elbow, v.shoulder))), u.shoulder, v.shoulder), bone(from(unit(sub(u.hand, u.elbow)), unit(sub(v.hand, v.elbow))), u.elbow, v.elbow)]; };
  const B = [[1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], bone(mm(k.body, back(a.body)), a.hip, k.hip), bone(mm(k.level, back(a.level)), a.neck, k.neck), ...arm(0), ...arm(1)], { rest: r, now: o, W } = M, m = new Float64Array(12);
  for (let i = 0, n = r.length / 9; i < n; i++) { m.fill(0); for (let b = 0; b < 7; b++) { const w = W[i * 7 + b]; if (w) for (let q = 0; q < 12; q++) m[q] += w * B[b][q]; } const j = i * 9, x = r[j], y = r[j + 1], z = r[j + 2], u = r[j + 3], v = r[j + 4], w = r[j + 5]; for (let q = 0; q < 3; q++) { o[j + q] = m[3 * q] * x + m[3 * q + 1] * y + m[3 * q + 2] * z + m[9 + q]; o[j + 3 + q] = m[3 * q] * u + m[3 * q + 1] * v + m[3 * q + 2] * w; } }
}
// Where they look: ahead mostly, with slow glances up at the sails and out to windward. t: seconds.
export function glance(t) { const g = (T, p, w) => { const x = ((t + p) % T + T) % T / w; return x > 1 ? 0 : Math.sin(Math.PI * x) ** .6; }, sail = g(19, 4, 2.6), out = g(27, 15, 3.2); return [.10 * Math.sin(t * .37) - .15 * sail - 1.0 * out + .06 * Math.sin(t * .9 + 2), -.42 * sail + .03 * Math.sin(t * .6)]; }

// One of them, drawn. mate: the one who isn't steering.
class Body {
  constructor(O, mate) { this.O = O; this.mate = mate; this.kept = {}; this.M = null; this.wears = null; }
  build(M) { const gl = this.O.gl; this.M = M; this.vao ??= gl.createVertexArray(); this.vb ??= gl.createBuffer(); this.ib ??= gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, M.now, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, M.I, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); } gl.bindVertexArray(null); }
  // Until new clothes are ready they keep the old ones on. Returns true when it did some making this frame.
  wear(w) { const O = this.O, want = `${O.kind},${named(w)}`; if (this.wears && !this.wears.startsWith(O.kind)) { this.M = null; this.wears = null; } if (this.wears === want) return false; if (this.making?.for !== want) this.making = { for: want, g: making(O.yard.steer, O.kind, w, this.mate) }; const had = this.kept[want], q = had ?? this.making.g.next().value; if (q?.now) { this.kept[want] = q; this.wears = want; this.build(q); } return !had; }
  pose(o) { move(this.M, skeleton(this.O.yard.steer, this.O.kind, { ...o, mate: this.mate })); const gl = this.O.gl; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.M.now); }
  draw() { const gl = this.O.gl; gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, this.M.I.length, gl.UNSIGNED_INT, 0); }
}
export class Crew {
  constructor(O) { this.O = O; this.up = null; this.helm = 0; this.on = true; this.two = [new Body(O, false), new Body(O, true)]; this.shown = []; }
  // What to put on now.
  conditions() { const o = this.O, F = o.field, q = o.squall, L = o.lightNow, S = o.sky; return { la: S?.la ?? o.at?.lat, month: new Date(S?.t ?? Date.now()).getUTCMonth(), wind: Math.max(F.steady ?? F.wind, q?.brace ?? 0) * 1.94384, rain: q?.rain ?? 0, dark: L.uNight > .5, dull: L.uSunCol[0] < .5 || (q?.over ?? 0) > .3 }; }
  // P: how she lies; side: +1 with the wind from starboard; helm: rudder, rad; aboard: false when the camera is where the helmsman sits
  step(P, side, helm, dt, aboard) {
    this.side = side; this.helm = helm; this.shown = []; const e = 1 - Math.exp(-dt / .45), R = P.R, want = [R[1] * side, R[4], R[7]]; this.up = this.up ? this.up.map((v, i) => v + (want[i] - v) * e) : want; if (!this.on) return; const w = this.wear = outfit(this.conditions(), this.wear);
    for (const b of this.two) { if (!b.mate && !aboard) continue; const busy = b.wear(w); if (b.M) { b.pose({ up: this.up, look: glance(this.O.t + (b.mate ? 11.3 : 0)), helm: helm * side }); this.shown.push(b); } if (busy) break; }      // one made at a time
  }
  get seen() { return this.shown.length; }
  // Draw them and whatever turns with the rudder. use(R, T): set the program's place for the next piece.
  draw(P, RM, use) {
    const gl = this.O.gl, S = this.O.yard.steer, { M, at } = turned(S, this.helm), R = P.R, a = sub(at, mv(M, at)), col = [0, 1, 2].flatMap((c) => [0, 1, 2].map((r) => R[r] * M[c] + R[3 + r] * M[3 + c] + R[6 + r] * M[6 + c]));
    gl.bindVertexArray(this.O.yvao); use(col, [0, 1, 2].map((r) => P.T[r] + R[r] * a[0] + R[3 + r] * a[1] + R[6 + r] * a[2])); gl.drawArrays(gl.TRIANGLES, ...S.part);
    if (this.shown.length) { use(RM, P.T); for (const b of this.shown) b.draw(); }
  }
}
