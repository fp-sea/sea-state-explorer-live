// A humpback that breaches once in a while on the channel page. FOR LOOKS, a small surprise: it changes no number, wave or sound.
// The leap follows from one speed (LEAP); the shape, turn, fall and splash are drawn by eye. It comes only from November to May, when humpbacks visit
// Hawaiʻi, and never within 100 yards, the distance boats must keep (both NOAA: library/sources.yaml, noaa-humpback-boating).
export const LONG = 13, LEAP = 8, STEEP = 66, NEAR = 100, FAR = 170, EVERY = 480, G = 9.80665;      // m, m/s along the body, degrees, m, m, s between breaches on average
const RAD = Math.PI / 180;
export const season = (month) => month >= 11 || month <= 5;
// How far she comes out. In the water she floats; each metre of her out of it weighs on her, so she slows as if on a spring: speed² = g × out² × sin(steepness) / length.
// A kind of whale: its size, leap, distances, body and skin, and the times that follow. orca.js makes the other one.
export function kindOf(q) { const w = Math.sqrt(G * Math.sin(q.steep * RAD) / q.long), up = Math.PI / 2 / w, lands = up + q.fall; return { ...q, w, up, lands, out: Math.min(.9 * q.long, q.leap / w), ends: lands + 11 }; }
export const HUMPBACK = kindOf({ name: "Whale", long: LONG, leap: LEAP, steep: STEEP, near: NEAR, far: FAR, fall: 1.7, splash: 1, trail: 1, turn: 20, wet: .8, body: () => body(), paint: () => PAINT });
export const OUT = HUMPBACK.out, UP = HUMPBACK.up, LANDS = HUMPBACK.lands, SINKS = 3.2;
// t seconds after her snout breaks the surface: metres of her out along her length, her steepness, her turn about her own length, and how far she has sunk.
export function leap(t, K = HUMPBACK) {
  if (t < 0 || t > K.lands + SINKS) return null; const f = Math.max(0, Math.min(1, (t - K.up) / K.fall)), gone = Math.max(0, t - K.lands);
  return { out: K.out * (t < K.up ? Math.sin(K.w * t) : 1), steep: K.steep * (1 - f ** 2.2), turn: K.turn + 125 * Math.min(1, t / K.lands) ** 1.3, sunk: .9 * f ** 2 + .75 * gone + .35 * gone * gone };
}
// Joins rings of points into triangles, with normals. col(along, round): what goes with each corner.
export const skinner = (v) => (rings, col) => { const n = rings.length, m = rings[0].length, at = (i, j) => rings[Math.max(0, Math.min(n - 1, i))][(j + m) % m], nor = (i, j) => { const a = at(i + 1, j), b = at(i - 1, j), c = at(i, j + 1), d = at(i, j - 1), p = a.map((x, k) => x - b[k]), q = c.map((x, k) => x - d[k]), r = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = Math.hypot(...r) || 1; return r.map((x) => x / l); };
    const put = (i, j) => v.push(...at(i, j), ...nor(i, j), ...col(i / (n - 1), ((j + m) % m) / m)); for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { put(i, j); put(i + 1, j); put(i, j + 1); put(i, j + 1); put(i + 1, j); put(i + 1, j + 1); } };
// Her body as triangles, snout at 0 and tail at y = -LONG, back toward +z. Nine numbers a corner: place, normal, then where on her it is, for the skin: how far along (0 to 1), how far round (0 to 1, back at 1/4 and belly at 3/4), and which part (0 body, 1 flipper, 2 tail).
export function body() {
  const v = [], L = LONG;
  const skin = skinner(v);
  const P = [[0, .004], [.02, .028], [.06, .05], [.12, .068], [.2, .088], [.3, .102], [.4, .102], [.5, .09], [.6, .071], [.7, .05], [.8, .032], [.9, .018], [.97, .011], [1, .008]], girth = (s) => { let i = 1; while (i < P.length - 1 && P[i][0] < s) i++; const [a, p] = P[i - 1], [b, q] = P[i], u = (s - a) / (b - a), w = u * u * (3 - 2 * u); return p + (q - p) * w; };
  // Her head is flat on top and deep in the lower jaw, and the throat hangs a little.
  const top = (q) => .95 - .36 * Math.exp(-(((q - .07) / .085) ** 2)), low = (q) => .95 + .2 * Math.exp(-(((q - .2) / .16) ** 2));
  skin(Array.from({ length: 65 }, (_, i) => { const q = i / 64, r = girth(q) * L, thin = 1 - .45 * Math.max(0, (q - .6) / .4); return Array.from({ length: 48 }, (_, j) => { const a = 2 * Math.PI * j / 48, c = Math.sin(a), hump = q > .58 && q < .74 && c > .9 ? .045 * L * Math.max(0, 1 - Math.abs(q - .655) / .075) * (c - .9) * 10 : 0; return [r * thin * Math.cos(a), -q * L, r * c * (c < 0 ? low(q) : top(q)) + hump]; }); }), (q, a) => [q, a, 0]);
  // Fins as flattened tubes: [middle, half-width along the body, half thickness] from root to tip
  const fin = (S, col) => skin(S.map(([p, w, h]) => Array.from({ length: 12 }, (_, j) => { const a = 2 * Math.PI * j / 12; return [p[0], p[1] + w * Math.cos(a), p[2] + h * Math.sin(a)]; })), col);
  for (const k of [-1, 1]) {
    fin(Array.from({ length: 15 }, (_, i) => { const u = i / 14, w = (.5 + .28 * Math.sin(Math.PI * Math.min(1, u * 1.1))) * (1 - u ** 5) + .04, knob = .055 * Math.sin(u * 34); return [[k * (.09 * L - .1 + 3.9 * u), -.27 * L - 1.9 * u * u + knob, -.35 - .5 * u + .9 * u * u], w, .13 * (1 - .75 * u)]; }), (u, a) => [u, a, 1]);
    fin(Array.from({ length: 11 }, (_, i) => { const u = i / 10; return [[k * 2.2 * u, -L + .15 - .75 * u ** 1.6, 0], .62 * (1 - .9 * u) + .04, .1 * (1 - .8 * u)]; }), (u, a) => [u, a, 2]);
  }
  return new Float32Array(v);
}
// Where she comes up: in the picture but off to one side, so the boat does not hide her. half: half the width of the picture, radians. eye and gaze as the scene has them; X the scene's own place on the sea.
export function spotFor(X, eye, gaze, half = .6, rnd = Math.random, wide = 1, { near: NEAR, far: FAR, aside = .42 } = HUMPBACK) { const a = Math.atan2(gaze[0], -gaze[2]) + (rnd() < .5 ? -1 : 1) * Math.atan(Math.tan(half) * ((half < .5 ? .62 : aside) + .18 * wide * rnd())), d = NEAR + (FAR - NEAR) * wide * rnd(), way = a + (rnd() < .5 ? -1 : 1) * (70 + 40 * rnd()) * RAD; return { at: [X[0] + eye[0] + d * Math.sin(a), X[1] + eye[2] - d * Math.cos(a)], way: [Math.sin(way), -Math.cos(way)] }; }

// For a recording: when and where she leaps, so the camera has her in the picture and clear of the boat, which keeps its 100 yards. pose(s): the camera s seconds of sea time in, { eye: [x, height, z] in metres on the sea, dir, fov (degrees, up and down), boat: [x, z] or null }.
// total: the length in seconds of sea time, 0 for a single picture; wide: the picture's width over its height; long: the boat, m; along: the way she points, [x, z], so end-on she hides less; cover: what lies over the picture, [[left, top, right, bottom], …] as shares of it. Gives { from (when she surfaces, which can be before the start of a short one), at, way, seen (0 to 1: how much of the leap shows) }, or null if she can't be shown.
export function planned(pose, total, wide, { rnd = Math.random, long = 11, along = null, cover = [], kind = HUMPBACK } = {}) {
  const { near: NEAR, up: UP, lands: LANDS } = kind;
  const room = total - LANDS - .6, starts = !total ? [-UP] : room <= 0 ? [room / 2] : Array.from({ length: 25 }, (_, i) => .3 + (room - .3) * i / 24).filter((s) => s >= 0), S = Array.from({ length: 25 }, (_, i) => LANDS * i / 24); let best = null;
  for (const from of starts) {
    const looks = (total ? S : [UP]).map((s) => { const p = pose(Math.min(total, Math.max(0, from + s))), n = Math.hypot(...p.dir), f = p.dir.map((v) => v / n), q = Math.hypot(f[0], f[2]) || 1e-6, r = [-f[2] / q, 0, f[0] / q]; return { ...p, f, r, u: [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], tan: Math.tan(p.fov * RAD / 2) }; }), mid = looks[looks.length >> 1];
    for (let i = 0; i < 40; i++) {
      const { at, way } = spotFor([0, 0], mid.eye, mid.f, Math.atan(mid.tan * wide), rnd, 1.8, kind), off = mid.boat ? Math.hypot(mid.eye[0] - mid.boat[0], mid.eye[2] - mid.boat[1]) : 0; if (off > 60) { const d = [at[0] - mid.eye[0], at[1] - mid.eye[2]], k = (off + NEAR + 40 * rnd()) / Math.hypot(...d); at[0] = mid.eye[0] + d[0] * k; at[1] = mid.eye[2] + d[1] * k; }      // a camera far from the boat sees her beyond it
      let seen = 0, near = false, hidden = 0;
      for (const p of looks) { const d = [at[0] - p.eye[0], 3 - p.eye[1], at[1] - p.eye[2]], dot = (a) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2], z = dot(p.f); if (Math.hypot(d[0], d[2]) < (p.boat ? .45 : .92) * NEAR || p.boat && Math.hypot(at[0] - p.boat[0], at[1] - p.boat[1]) < NEAR * .92) near = true;
        if (z > 0 && Math.abs(dot(p.r)) < z * p.tan * wide * .88 && Math.abs(dot(p.u)) < z * p.tan * .85 && !cover.some((c) => { const x = (dot(p.r) / (z * p.tan * wide) + 1) / 2, y = (1 - dot(p.u) / (z * p.tan)) / 2; return x > c[0] - .04 && x < c[2] + .04 && y > c[1] - .04 && y < c[3] + .04; })) { seen++; if (p.boat) { const b = [p.boat[0] - p.eye[0], p.boat[1] - p.eye[2]], c = Math.hypot(...b), turn = Math.abs(((Math.atan2(d[0], -d[2]) - Math.atan2(b[0], -b[1])) / Math.PI + 3) % 2 - 1) * Math.PI; if (c > long && turn < Math.atan((.5 * long * (along ? Math.abs(b[0] * along[1] - b[1] * along[0]) / c : 1) + 1.5) / c)) hidden++; } } }
      if (near || !seen) continue; const score = (seen - .8 * hidden) / looks.length - .15 * (total ? Math.abs((from + LANDS / 2) / total - .45) : 0) - .002 * Math.hypot(at[0] - mid.eye[0], at[1] - mid.eye[2]); if (!best || score > best.score) best = { score, from, at, way, seen: (seen - hidden) / looks.length };
    }
  }
  return best && best.seen > 0 ? best : null;
}

// A humpback's colours: sets b, the skin's own colour, from s (how far along), back (1 on top, -1 under) and vK (which part); may roughen N.
const PAINT = `  float n=fbm(P.xy*vec2(1.1,.7)+P.z*.9), f=fbm(P.yz*2.6+P.x*1.7+9.), pale=0., deep=0.; vec3 across=normalize(cross(N,uUp));
  if(vK==0.){                                                               // throat grooves, chin to navel, fading out raggedly; white patches under her; the mouth line; knobs on the head
    float under=-back, edge=smoothstep(.12,.42,under+(n-.5)*.7-.45*smoothstep(.40,.62,s)), run=smoothstep(.015,.05,s)*(1.-smoothstep(.46,.60,s+(f-.5)*.12)), ph=a*30.+(n-.5)*1.6, w=fwidth(ph), g=edge*run*clamp(1.4-w*.45,0.,1.);
    pale=edge*(1.-smoothstep(.5,.66,s+(n-.5)*.25))*smoothstep(.36,.60,f+.16*under+.06); deep=g*smoothstep(-.1,.9,cos(ph)); N=normalize(N+across*sin(ph)*.45*g);
    float jaw=back+.02-.35*smoothstep(.0,.2,s)*(1.-smoothstep(.12,.21,s)); deep=max(deep,.8*(1.-smoothstep(.03,.09,abs(jaw)))*(1.-smoothstep(.17,.21,s)));
    vec2 kn=vec2(s*62.,a*4.2), kc=fract(kn)-.5; float knob=(1.-smoothstep(.12,.34,length(kc)))*step(back,.96)*step(.05,back+.1)*(1.-smoothstep(.13,.17,s))*step(.35,h21(floor(kn))); N=normalize(N+across*kc.y*1.6*knob); pale=max(pale,knob*.10);
  } else pale=back<.55?smoothstep(.22,.42,f+.12):smoothstep(.62,1.,s+(f-.5)*.7)*(vK==1.?.8:.25);
  float scar=smoothstep(.024,.0,abs(vn(P.yz*vec2(.8,2.3)+P.x)-.5))*smoothstep(.45,.65,vn(P.xy*1.3+4.)); vec3 b=mix(vec3(.022,.027,.033)*(.65+.8*n),vec3(.50,.53,.54)*(.72+.45*f),pale); b=mix(b,vec3(.26,.28,.29),scar*.35*(1.-pale)); b*=1.-.72*deep;
`;
// A whale's skin, drawn by eye. uBend: how much she arches, how far her flippers trail; uWet: seconds since she broke the surface, metres of her out.
const SKIN_VS = (C, K) => C + `layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in vec3 c; uniform mat4 uVP; uniform mat3 uR; uniform vec3 uT; uniform vec2 uBend; uniform float uFin; out vec3 vN,vW,vP; out vec2 vS; flat out float vK;
void main(){ vec3 p=a, m=n; vP=a; vS=c.xy; vK=floor(c.z+.5);
  if(vK==1.){ float u=c.x*c.x; p.y-=u*uBend.y; p.z+=u*uBend.y*.55; }
  if(vK==3.) p.z+=c.x*uFin;
  float k=uBend.x, y0=-${(K.long * .45).toFixed(2)}, q=k*(p.y-y0), s=sin(q), w=cos(q), far=abs(k)<1e-4?0.:(1.-w)/k, along=abs(k)<1e-4?p.y-y0:s/k; p=vec3(p.x,y0+along-p.z*s,far+p.z*w); m=vec3(m.x,m.y*w-m.z*s,m.y*s+m.z*w);
  vW=uR*p+uT; vN=uR*m; gl_Position=uVP*vec4(vW,1.); }`;
const SKIN_FS = (C, K) => C + `in vec3 vN,vW,vP; in vec2 vS; flat in float vK; out vec4 o; uniform vec3 uCam, uUp; uniform vec2 uWet;
void main(){ vec3 V=normalize(uCam-vW), N=normalize(vN), P=vP; if(dot(N,V)<0.) N=-N; float s=vS.x, a=vS.y*6.28318, back=sin(a), side=cos(a);
${K.paint()}  // water running off her: thin white threads down her sides, thickest just after she rises
  float dry=exp(-uWet.x*.42), run2=fbm(vK==0.?vec2(vS.y*46.+P.x*1.5,P.y*.55+uWet.x*2.6):vec2(P.y*5.,P.x*.6+uWet.x)), sheet=smoothstep(.60-.13*dry,.80-.1*dry,run2)*(.25+.75*smoothstep(${(-K.long).toFixed(1)},0.,P.y+uWet.y*.2)); float near=1.-smoothstep(.0,3.2,P.y+uWet.y); sheet=max(sheet*dry,near*smoothstep(.42,.62,run2)*.8);
  N=normalize(N+across*(run2-.5)*.5+(f-.5)*.12); vec3 up=mix(uHor,uZen,.45), low=up*vec3(.17,.27,.34)+uSunCol*vec3(.03,.05,.06)*max(uSun.y,0.), amb=mix(low*1.3,up*.9,smoothstep(-.8,.75,N.y)); float sun=max(dot(N,uSun),0.);
  vec3 c=b*(amb+direct()*.62*sun), R=reflect(-V,N), env=mix(low*.8,mix(uHor,uZen,1.-exp(-max(R.y,0.)*uFall)),smoothstep(-.06,.06,R.y)); float F=.03+.97*pow(1.-max(dot(N,V),0.),5.), sp=max(dot(R,uSun),0.);      // wet, so she shines like the sea does
  c=mix(c,env,min(F,.75))+direct()*(.9*pow(sp,140.)+.10*pow(sp,18.)); c=mix(c,(up*.95+direct()*.5*(.35+.65*sun)),sheet*${K.wet.toFixed(2)}); o=vec4(tone(c),1.); }`;
// Her splash, drawn by eye. Four kinds of water, each a point: 0 threads and drops thrown in jets (stretched along the way they fly), 1 drops shed from her body as she rises, 2 mist that the wind takes, 3 foam left on the sea.
const N = 8000, SPLASH = (C) => C + `uniform mat4 uVP; uniform vec3 uCam,uT; uniform vec2 uWay; uniform vec4 uGo, uSea; uniform float uPx, uBig; out float vA; flat out int vF; flat out vec4 vR;
float h(float n){ return fract(sin(n*91.345)*47453.5); }
void main(){ int id=gl_VertexID, k=id%20; vF=k<12?0:k<15?1:k<16?2:3; float i=float(id), a=h(i), b=h(i+.31), c=h(i+.57), d=h(i+.83), up=uGo.y, land=uGo.z, t; gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vA=0.; vR=vec4(1.,0.,1.,b);
  vec3 along=vec3(uWay.x,0.,uWay.y), side=vec3(-uWay.y,0.,uWay.x), p, v=vec3(0.); float size;
  if(vF==0){                                                                // jets: drops in one jet share a start and a way, and spread out along it, so the sheet breaks into fingers
    float j=floor(a*170.), ja=h(j+3.1), jb=h(j+5.7), jc=h(j+8.3), jd=h(j+9.9); t=uGo.x-(land-.32+.34*ja); if(t<0.) return; float s=ja<.5?-1.:1., push=(4.5+7.*jc*sqrt(jc))*(.30+.70*sqrt(b))*sqrt(uBig), lift=radians(38.+38.*jd);
    v=(side*s*cos(lift)+vec3(0.,sin(lift),0.)+along*(jb-.35)*.45)*push+(vec3(c,d,h(i+.19))-.5)*.9; vec3 from=uT+along*uGo.w*jb*1.05+side*s*.9*uBig; p=from+v*t*(1.-.10*t)-vec3(0.,4.9*t*t,0.); v.y-=9.8*t; size=.05+.16*c*c*c+.05*t; vA=.75*(1.-smoothstep(1.3,2.4,t)); }
  else if(vF==1){ float tb=b*(land-.3); t=uGo.x-tb; if(t<0.||t>1.6) return; float outs=uGo.w*sin(min(tb/up,1.)*1.5708), e=c*outs, r=6.2832*d; float st=radians(66.)*(1.-pow(clamp((tb-up)/(land-up),0.,1.),2.2)); vec3 ax=along*cos(st)+vec3(0.,sin(st),0.);
    v=(side*cos(r)+along*sin(r)*.5)*(.5+1.2*a)+ax*max(0.,1.-tb/up)*5.; p=uT+ax*e+(side*cos(r)+along*sin(r)*.6)*1.15*uBig+v*t-vec3(0.,4.9*t*t,0.); v.y-=9.8*t; size=.04+.10*a*a+.03*t; vA=.55*(1.-smoothstep(.9,1.6,t))*(1.-.6*tb/land); }
  else if(vF==2){ t=uGo.x-(land-.1+.35*b); if(t<0.) return; float s=a<.5?-1.:1.; p=uT+along*uGo.w*d*1.05+side*s*(1.+(2.+3.*c)*(1.-exp(-t*1.2)))*uBig+vec3(0.,uBig*(2.6*c+.6)*(1.-exp(-t*2.5))*exp(-t*.45),0.)+vec3(uSea.z,0.,uSea.w)*t*.35; size=(1.+2.4*(1.-exp(-t*.9))+c)*uBig; vA=.055*smoothstep(0.,.25,t)*(1.-smoothstep(.7,2.6+c,t)); }
  else { bool ring=d<.3; t=uGo.x-(ring?b*.8:land+.45*b); if(t<0.) return; float g=uBig*sqrt(c)*(ring?1.7:2.2+3.6*(1.-exp(-t*.45))), r=6.2832*h(i+.47); vec2 q=vec2((ring?0.:(b*1.15-.08)*uGo.w)+g*cos(r),g*sin(r)*.8); p=uT+along*q.x+side*q.y; p.y+=clamp(dot(p.xz-uT.xz,uSea.xy),-1.5,1.5)+.10; size=.5+1.3*a; vA=(ring?.16:.34)*smoothstep(0.,.4,t)*(1.-smoothstep(2.5,8.+c*3.,t)); vR.z=t; }
  if(vF<2&&p.y<uT.y-.4) return;
  gl_Position=uVP*vec4(p,1.); float px=uPx*size/max(length(p-uCam),1.); vec4 q=uVP*vec4(p+v*.04,1.); vec2 w=q.xy/q.w-gl_Position.xy/gl_Position.w; float l=length(w); vR.xy=l>1e-6?w/l:vec2(0.,1.); if(vF<2){ px*=2.2; if(px<2.2){ vA*=px/2.2; px=2.2; } } gl_PointSize=min(220.,px); }`;
const FOAMY = (C) => C + `in float vA; flat in int vF; flat in vec4 vR; out vec4 o; uniform sampler2D uNoise; void main(){ vec2 q=(gl_PointCoord-.5)*2.; q.y=-q.y; float a=vA, l=1.;
  if(vF<2){ vec2 w=vec2(dot(q,vR.xy),dot(q,vec2(-vR.y,vR.x))*2.6); a*=smoothstep(1.,.35,length(w)); l=.80+.30*fract(vR.w*17.); }
  else if(vF==2){ float n=texture(uNoise,gl_PointCoord*.23+vR.w*vec2(3.7,9.1)).b; a*=smoothstep(1.,.1,length(q)+(.5-n)*1.3); l=.86+.14*q.y; }
  else { q.y*=3.6; vec4 n=texture(uNoise,gl_PointCoord*vec2(.16,.045)+vR.w*vec2(3.7,9.1)); a*=smoothstep(1.,.3,length(q)+(.5-n.b)*.8)*smoothstep(.12+.07*vR.z,.42+.07*vR.z,n.a*.75+n.r*.45); }
  if(a<.01) discard; o=vec4(tone((mix(uHor,uZen,.4)*.95+direct()*.55)*l),a); }`;

const wind = (F) => { const b = ((F?.windFrom ?? 0) + 180) * RAD, w = F?.wind ?? 0; return [w * Math.sin(b), -w * Math.cos(b)]; };
// The scene draws her through draw(). ok(): is this a time and place for one?
export class Whale {
  constructor(ok, show = null, kind = HUMPBACK) { this.kind = kind; this.ok = ok; this.show = show; this.t = null; this.count = 0; this.wait = this.rest(); }      // show: all the whales of a show, this one among them
  rest() { return this.show ? 1 + 9 * Math.random() : 60 - EVERY * Math.log(1 - Math.random()); }
  soon(s = 3) { this.wait = s; this.asked = true; }                          // asked for: whatever the season, light or rain
  go(o, at, way, t = 0) { if (!this.vao) this.setup(o); const high = Array.from({ length: 8 }, (_, i) => i ? [at[0] + 10 * Math.sin(i), at[1] + 10 * Math.cos(i)] : at), up = (q) => o.floating(...q).y; this.at = high.reduce((p, q) => up(q) > up(p) ? q : p); this.way = way; this.t = t; this.mates = null; this.count++; }      // now, here: for a recording
  setup(o) { const had = this.show?.find((w) => w.vao); if (had) { this.vao = had.vao; this.n = had.n; this.P = had.P; this.Q = had.Q; return; } const gl = o.gl, K = this.kind, v = K.body(), { COMMON, SKY } = o.glsl; this.n = v.length / 9; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); } this.P = o.prog(SPLASH(COMMON), FOAMY(COMMON + SKY)); this.Q = o.prog(SKIN_VS(COMMON, K), SKIN_FS(COMMON + SKY, K)); }
  draw(o, VP, eye, dt) {
    const K = this.kind;
    if (this.t === null) { this.wait -= dt; if (this.wait > 0 || !dt) return; if (!this.show && !this.asked && (!this.ok() || o.lightNow.uNight > .35 || o.squall?.rain)) { this.wait = 20; return; } if (!this.vao) this.setup(o); const lead = this.show ? 0 : K.lead || 0, go = lead && o.boat?.on ? o.boat.speed * (lead + K.up) : 0, on = [go * Math.sin((o.boat?.deg || 0) * RAD), -go * Math.cos((o.boat?.deg || 0) * RAD)], half = Math.atan(.5 * o.canvas.width / o.canvas.height / o.lens), some = Array.from({ length: 8 }, () => spotFor(o.X, eye, o.gaze, half, Math.random, this.show ? 1.8 : 1, K)).map((q) => ({ ...q, at: [q.at[0] + on[0], q.at[1] + on[1]] })).filter((q) => !this.show?.some((w) => w.t !== null && Math.hypot(w.at[0] - q.at[0], w.at[1] - q.at[1]) < 30)), high = (q) => o.floating(...q.at).y; if (!some.length) { this.wait = 1; return; } Object.assign(this, some.reduce((p, q) => high(q) > high(p) ? q : p));      // placed from where the boat will be at the leap; the highest water of eight places, or a wave may hide her
      this.t = this.show ? 0 : -(K.lead || 0); this.mates = null; this.count++; this.asked = false; }
    else this.t += dt; if (this.t > K.ends) { this.t = null; this.wait = this.rest(); return; }
    const gl = o.gl, f = o.floating(...this.at), T = [f.x - o.X[0], f.y, f.z - o.X[1]], [a, b] = this.way, p = leap(this.t, K), Lt = o.lightNow;
    if (p) { const s = Math.sin(p.steep * RAD), c = Math.cos(p.steep * RAD), x0 = [-b, 0, a], q = (x0[0] * (eye[0] - T[0]) + x0[2] * (eye[2] - T[2]) < 0 ? -1 : 1) * p.turn * RAD, y = [a * c, s, b * c], z0 = [x0[1] * y[2] - x0[2] * y[1], x0[2] * y[0] - x0[0] * y[2], x0[0] * y[1] - x0[1] * y[0]], x = x0.map((v, i) => v * Math.cos(q) + z0[i] * Math.sin(q)), z = z0.map((v, i) => v * Math.cos(q) - x0[i] * Math.sin(q));
      const fell = Math.max(0, this.t - K.up); o.use(this.Q, { uFin: 0, ...Lt, uVP: VP, uUp: y, uBend: [.015 + .03 * Math.min(1, this.t / K.up) - .02 * Math.min(1, fell / K.fall), K.trail * (.9 * Math.cos(Math.min(1, this.t / K.up) * 2) - .8 * Math.min(1, fell / K.fall))], uWet: [this.t, p.out], uR: [...x, ...y, ...z], uT: [T[0] + y[0] * p.out, T[1] + y[1] * p.out - p.sunk, T[2] + y[2] * p.out], uCam: eye }); gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, this.n); }
    K.company?.(this, o, VP, eye);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); o.use(this.P, { ...Lt, uVP: VP, uCam: eye, uT: T, uWay: this.way, uBig: K.splash, uGo: [this.t, K.up, K.lands, K.out], uSea: [f.sx || 0, f.sz || 0, ...wind(o.field)], uPx: o.canvas.height * o.lens, uNoise: o.noise.tex[0] }); gl.bindVertexArray(o.empty); gl.drawArrays(gl.POINTS, 0, o.low ? N / 2 : N); gl.depthMask(true); gl.disable(gl.BLEND);
  }
}
// Several whales, often: ?whales on the channel page. Each rests 1 to 10 s after her foam fades, so with six one leaps every 3 or 4 s.
export class Show { constructor(many = 6, kind = HUMPBACK) { this.kind = kind; this.pod = []; for (let i = 0; i < many; i++) { const w = new Whale(null, this.pod, kind); w.wait = 4 + 3 * i; this.pod.push(w); } } get count() { return this.pod.reduce((s, w) => s + w.count, 0); } draw(...a) { for (const w of this.pod) w.draw(...a); } }
