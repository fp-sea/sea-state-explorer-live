// Orcas (Bigg's killer whales) for the Northwest page, FOR LOOKS, as the humpback is on the channel page: one leaps now and then while others of its group roll beside it.
// They change no number, wave or sound. Never within 200 yards, the least a boat must keep from Bigg's killer whales in Washington (library/sources.yaml, bewhalewise-orca).
// The leap follows from one speed, our choice; shape, markings and movements are drawn by eye. The drawing itself is whale.js.
import { kindOf, skinner } from "./whale.js?v=20261231155655";
const L = 7, RAD = Math.PI / 180;
// Body as triangles, laid out as body() in whale.js. Part 3 is the fin on the back: its first number is how far up it, so a male's can be drawn taller.
export const FIN = .85, MALE = { big: 1.18, taller: .6 };                  // m; how much longer a grown male is, and what that adds to the fin before scaling
export function orcaBody() {
  const v = [], skin = skinner(v);
  const P = [[0, .006], [.015, .028], [.05, .05], [.1, .068], [.18, .087], [.28, .1], [.38, .104], [.48, .098], [.6, .078], [.7, .056], [.8, .035], [.88, .021], [.95, .012], [1, .007]], girth = (s) => { let i = 1; while (i < P.length - 1 && P[i][0] < s) i++; const [a, p] = P[i - 1], [b, q] = P[i], u = (s - a) / (b - a), w = .5 * u + .5 * u * u * (3 - 2 * u); return p + (q - p) * w; };
  skin(Array.from({ length: 57 }, (_, i) => { const q = i / 56, r = girth(q) * L, thin = 1 - .5 * Math.max(0, (q - .6) / .4); return Array.from({ length: 40 }, (_, j) => { const a = 2 * Math.PI * j / 40; return [r * thin * Math.cos(a), -q * L, r * Math.sin(a) * .97]; }); }), (q, a) => [q, a, 0]);
  const flat = (S, part) => skin(S.map(([p, w, h]) => Array.from({ length: 12 }, (_, j) => { const a = 2 * Math.PI * j / 12; return [p[0], p[1] + w * Math.cos(a), p[2] + h * Math.sin(a)]; })), (u, a) => [u, a, part]);
  for (const k of [-1, 1]) {
    flat(Array.from({ length: 11 }, (_, i) => { const u = i / 10; return [[k * (.5 + 1.05 * u), -.235 * L - .5 * u * u, -.32 - .35 * u], (.24 + .16 * Math.sin(Math.PI * Math.min(1, u * 1.15))) * Math.sqrt(1 - u ** 4) + .02, .07 * (1 - .7 * u)]; }), 1);      // paddle-shaped flippers
    flat(Array.from({ length: 11 }, (_, i) => { const u = i / 10; return [[k * 1.05 * u, -L + .08 - .42 * u ** 1.6, 0], .34 * (1 - .88 * u) + .02, .06 * (1 - .8 * u)]; }), 2);
  }
  skin(Array.from({ length: 13 }, (_, i) => { const u = i / 12, w = .46 * (1 - u) ** .8 + .035, y = -.44 * L - .42 * u ** 1.3; return Array.from({ length: 12 }, (_, j) => { const a = 2 * Math.PI * j / 12; return [.06 * (1 - .8 * u) * Math.sin(a), y + w * Math.cos(a), .082 * L + (FIN + .1) * u]; }); }), (u, a) => [u, a, 3]);
  return new Float32Array(v);
}
// Black above, white chin and belly, a white patch behind each eye, a white lobe running up each flank toward the tail, a grey saddle behind the fin.
const PAINT = `  float n=fbm(P.xy*vec2(1.1,.7)+P.z*.9), f=fbm(P.yz*2.6+P.x*1.7+9.), white=0., grey=0.; vec3 across=normalize(cross(N,uUp)); float e=.02+fwidth(back);
  if(vK==0.){
    float line=mix(-.12,-.86,smoothstep(.07,.21,s)); line=mix(line,-.62,smoothstep(.34,.52,s)); line=mix(line,-1.3,smoothstep(.70,.80,s)); white=1.-smoothstep(line-e,line+e,back);
    vec2 lobe=vec2(s-.645-.10*(back+.35),(back+.35)*.5); lobe=vec2(lobe.x/.05,lobe.y/.26); float w=.10+fwidth(length(lobe)); white=max(white,1.-smoothstep(1.-w,1.+w,length(lobe)));
    vec2 eye=vec2(s-.155,back-.34-(s-.155)*2.2); eye/=vec2(.042,.17); w=.08+fwidth(length(eye)); white=max(white,1.-smoothstep(1.-w,1.+w,length(eye)));
    vec2 sad=vec2((s-.575+.05*(1.-back))/.062,(back-.95)/.42); grey=1.-smoothstep(.75,1.1,length(sad)+(n-.5)*.35);
  } else if(vK==2.) white=back<-.1?.8*(1.-smoothstep(.75,.95,s)):0.;
  vec3 b=mix(vec3(.012,.014,.017)*(.8+.4*n),vec3(.24,.26,.28),grey*.8); b=mix(b,vec3(.74,.75,.73)*(.92+.12*f),white);
`;
// One roll at the surface, u from 0 to 1: how high the middle of its back rides against the water, in body radii, and the slope of its body. Drawn by eye.
export const ROLL = 3.2, PACE = 2.4;                                        // s, m/s
export function roll(t, tall = FIN) { if (t < 0 || t > ROLL) return null; const u = t / ROLL, deep = .8 + tall + .45; return { up: -deep + (deep - .22) * Math.sin(Math.PI * u) ** .8, slope: 15 - 34 * u, on: PACE * (t - ROLL / 2) }; }
// The others: a big male and two smaller ones, behind the leaper as seen from the camera, so no nearer than it is.
function company(w, o, VP, eye) {
  if (w.show) return; const X = o.X, [a, b] = w.way;
  if (!w.mates) { const d = [w.at[0] - X[0] - eye[0], w.at[1] - X[1] - eye[2]], l = Math.hypot(...d) || 1, u = d.map((v) => v / l); w.mates = [[-13, 5, MALE.big, MALE.taller, [-6.5, 3.4]], [12, 9, 1, 0, [-5.2, 4.8]], [21, 13, .85, 0, [-3.6, 6.6]]].map(([side, back, big, taller, when]) => ({ at: [w.at[0] + u[0] * back - u[1] * side, w.at[1] + u[1] * back + u[0] * side], big, taller, when })); }
  const gl = o.gl; for (const m of w.mates) for (const when of m.when) {
    const p = roll(w.t - when, (FIN + m.taller) * m.big); if (!p) continue; const f = o.floating(m.at[0] + a * p.on, m.at[1] + b * p.on), c = Math.cos(p.slope * RAD), s = Math.sin(p.slope * RAD), y = [a * c, s, b * c], z = [-a * s, c, -b * s], x = [-b, 0, a], k = m.big, half = .45 * L * k;
    o.use(w.Q, { ...o.lightNow, uVP: VP, uUp: y, uFin: m.taller, uBend: [-.10, 0], uWet: [w.t - when, 20], uR: [...x, ...y, ...z].map((v) => v * k), uT: [f.x - X[0] + y[0] * half, f.y + p.up + y[1] * half, f.z - X[1] + y[2] * half], uCam: eye }); gl.bindVertexArray(w.vao); gl.drawArrays(gl.TRIANGLES, 0, w.n);
  }
}
// near leaves room for her sailing on while they show, for the camera standing off from the boat and for the search for high water. lead: how many seconds the group shows before the leap.
export const ORCA = kindOf({ name: "Orcas", long: L, leap: 7, steep: 62, near: 225, far: 255, aside: .62, fall: 1.2, splash: .6, trail: .3, turn: -45, wet: .3, lead: 7, body: orcaBody, paint: () => PAINT, company });
