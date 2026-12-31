// Draws the stars, planets, constellation lines and names for "By the clock" and "Night". Positions come from heavens.js, the stars from stars.json (scripts/build_stars.py).
// They are drawn straight after the sky and before the land, sea and boat, so all of those hide them; clouds and squalls dim them through veil() in ocean.js.
// PHYSICS: where each one is, the lift of the air near the horizon, how air dims and reddens low stars, brightness order. FOR LOOKS: dot sizes, and how much brighter one star is drawn than another (the real range is far wider than a screen's).
import { TINT } from "./heavens.js?v=20261231155655";
const VS = (common, sky, words) => common + sky + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; layout(location=2) in float aRow; uniform mat3 uTurn; uniform mat4 uVR; uniform float uLimit, uDot; uniform vec2 uView; uniform int uKind; out vec4 vC; out vec2 vT;
void main(){ vec3 d=uTurn*aP; float e=degrees(asin(clamp(d.y,-1.,1.))), up=radians(e+(e<-1.5?0.:1./tan(radians(e+7.31/(e+4.4)))/60.)); d=vec3(d.xz/max(length(d.xz),1e-5)*cos(up),sin(up)).xzy; vT=vec2(0.); vC=vec4(0.); gl_PointSize=1.; gl_Position=vec4(2.,2.,2.,1.);
  if(d.y<0.||uMoon.w>0.&&length(d-uMoon.xyz)<uMoon.w) return; vec3 a=air(d.y); float gone=-2.5*log(a.g/air(1.).g)/log(10.), m=aC.w+gone, v=veil(d); vec4 p=uVR*vec4(d,1.); if(p.w<=0.) return; p.z=p.w*.9999;
  ${words ? `if(uLimit-m<.4||v<.3) return; vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); bool fig=aRow>63.5; p.xy+=(vec2(fig?-75.:7.,-9.)+q*vec2(150.,18.))*uDot*2./uView*p.w; vT=vec2((q.x+(fig?1.:0.))/2.,(mod(aRow,64.)+1.-q.y)/64.); vC=vec4(fig?vec3(.86,.72,.46):aRow<4.5?vec3(1.):vec3(.62,.74,.86),.8*v*smoothstep(.4,1.2,uLimit-m)); gl_Position=p; }`
  : `if(uKind==1){ vC=vec4(vec3(.16,.25,.36)*smoothstep(2.,4.5,uLimit)*(.25+.75*v)*smoothstep(0.,.12,d.y),1.); gl_Position=p; return; }
  float b=pow(10.,-.15*(m-1.3)); vC=vec4(mix(vec3(1.),aC.rgb,smoothstep(4.,1.5,aC.w))*mix(vec3(1.),a/a.g,.6)*min(b,1.)*v*smoothstep(0.,1.2,uLimit-m),1.); gl_PointSize=uDot*(3.8+2.3*max(0.,log2(max(b,.7)/.7))); gl_Position=p; }`}`;
const DOT = (common) => common + `in vec4 vC; in vec2 vT; uniform int uKind; uniform float uCine; out vec4 o; void main(){ float r=length(gl_PointCoord-.5)*2.; o=vec4(uKind==1?vC.rgb:vC.rgb*exp(-r*r*3.2)*smoothstep(1.,.7,r),0.); if(uCine>.5) o.rgb*=sqrt(o.rgb)*.8; }`;
const WORD = (common) => common + `in vec4 vC; in vec2 vT; uniform sampler2D uWords; uniform float uCine; out vec4 o; void main(){ o=vec4(vC.rgb*vC.a*texture(uWords,vT).a,0.); if(uCine>.5) o.rgb*=sqrt(o.rgb)*.6; }`;
// B-V color to a slight tint: blue-white, white, yellow, orange.
const tint = (bv) => { const x = Math.max(-.3, Math.min(1.9, bv)), c = x < .4 ? [.78 + .31 * (x + .3), .87 + .186 * (x + .3), 1] : [1, 1 - .20 * (x - .4), 1 - .42 * (x - .4)]; return c; };
export const flat = (M) => [0, 1, 2].flatMap((c) => M.map((r) => r[c]));
export class Stars {
  constructor(O, common, sky) { this.O = O; this.dots = O.prog(VS(common, sky, false), DOT(common)); this.words = O.prog(VS(common, sky, true), WORD(common)); this.names = false; this.wander = this.set(5, true); this.load(); }
  set(n, moves) { const gl = this.O.gl, vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, n * 32, moves ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); const tie = (each) => { for (const [i, k, at] of [[0, 3, 0], [1, 4, 12], [2, 1, 28]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, 32, at); gl.vertexAttribDivisor(i, each); } }; tie(0); const each = gl.createVertexArray(); gl.bindVertexArray(each); gl.bindBuffer(gl.ARRAY_BUFFER, b); tie(1); gl.bindVertexArray(null); return { vao, each, b, n }; }
  fill(s, list) { const gl = this.O.gl; gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list)); }
  async load() {
    try {
      const S = await (await fetch(new URL("./stars.json", import.meta.url))).json(), gl = this.O.gl, n = S.stars.length / 4, R = Math.PI / 180, list = [], named = []; let row = 5;
      for (let i = 0; i < n; i++) { const [ra, de, m, bv] = [S.stars[4 * i] * R / 1e3, S.stars[4 * i + 1] * R / 1e3, S.stars[4 * i + 2] / 100, S.stars[4 * i + 3] / 100], v = [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de), ...tint(bv), m, 0]; list.push(...v); if (S.names[i]) { v[7] = row++; named.push(...v); } }
      this.all = this.set(n); this.fill(this.all, list); this.named = this.set(named.length / 8); this.fill(this.named, named); this.labels = [...Object.keys(TINT), ...Object.keys(S.names).map((i) => S.names[i])];
      const F = S.figures || []; this.figures = this.set(F.length); this.titles = F.map((f) => f[3]); this.fill(this.figures, F.flatMap(([ra, de, m], i) => { const [a, d] = [ra * R / 1e3, de * R / 1e3]; return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d), 1, 1, 1, m / 100, 64 + i]; }));      // constellation names, in the second column of the picture of words
      this.ix = gl.createBuffer(); gl.bindVertexArray(this.all.vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ix); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(S.lines), gl.STATIC_DRAW); this.links = S.lines.length; gl.bindVertexArray(null); this.O.onStars?.();
    } catch (e) { this.lost = e; }
  }
  write(scale) {                                                            // the names, drawn once into a picture at the screen's own sharpness
    const gl = this.O.gl, c = document.createElement("canvas"), k = Math.min(3, Math.max(1, scale)); c.width = 300 * k; c.height = 64 * 18 * k; const g = c.getContext("2d"); g.scale(k, k); g.font = "500 12.5px 'IBM Plex Sans', system-ui, sans-serif"; g.textBaseline = "middle"; g.fillStyle = "#fff"; this.labels.forEach((s, i) => g.fillText(s, 1, i * 18 + 9)); g.textAlign = "center"; this.titles.forEach((s, i) => g.fillText(s, 225, i * 18 + 9)); this.tex ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v); this.sharp = scale;
  }
  draw(H, Lt, VR, w, h, scale) {
    if (H.limit < -5) return; const gl = this.O.gl, U = { ...Lt, uVR: VR, uLimit: H.limit, uDot: scale, uView: [w, h], uKind: 0 }, own = [1, 0, 0, 0, 1, 0, 0, 0, 1], sky = flat(H.turn); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    this.fill(this.wander, H.planets.flatMap((p, i) => [...p.dir, ...TINT[p.name], p.mag, i]));
    this.O.use(this.dots, { ...U, uTurn: own }); gl.bindVertexArray(this.wander.vao); gl.drawArrays(gl.POINTS, 0, 5);
    if (this.all && H.limit > -1.6) { this.O.use(this.dots, { ...U, uTurn: sky }); gl.bindVertexArray(this.all.vao); gl.drawArrays(gl.POINTS, 0, this.all.n); if (this.names && H.limit > 2) { this.O.use(this.dots, { ...U, uTurn: sky, uKind: 1 }); gl.drawElements(gl.LINES, this.links, gl.UNSIGNED_SHORT, 0); } }
    if (this.names && this.named) { if (this.sharp !== scale) this.write(scale); for (const [s, turn] of [[this.figures, sky], [this.wander, own], [this.named, sky]]) { this.O.use(this.words, { ...U, uTurn: turn, uWords: this.tex }); gl.bindVertexArray(s.each); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.n); } }
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  }
}
