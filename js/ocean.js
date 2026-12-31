// Draws the sea from field.js in WebGL 2. Geometry is physics (the listed waves, true scale, real time). Light on the water is
// simplified physics (Fresnel reflection, sun glitter from surface roughness). Sky, clouds and water colour are FOR LOOKS.
// Breaking is SIMPLIFIED: a crest starts to break where its water crowds past a limit, keeps breaking for about half a wave period as it
// travels, and leaves foam behind. The shape of the tumbling water is FOR LOOKS: the graphs, the buoy and the boat don't feel it.
import { light, nightOf } from "./skyclock.js?v=20261231155655"; import { heavens } from "./heavens.js?v=20261231155655"; import { Stars } from "./starview.js?v=20261231155655";
import { clear } from "./flight.js?v=20261231155655"; import { Crew } from "./crew.js?v=20261231155655"; import { Cine, DOMED, WIDE, sway } from "./cine.js?v=20261231155655";
import { TILE, BLUR, counts, floatAt, ready, slope2 } from "./field.js?v=20261231155655";
import { whitecaps as percent } from "./measured.js?v=20261231155655";
import { gustAt } from "./gusts.js?v=20261231155655";
import { steer, STILL } from "./yaw.js?v=20261231155655";
import { surge, lean, felt, drag } from "./surge.js?v=20261231155655";
import { BOATS, shape, hullTable, PAINT, ride, heading, windAngle, crab, sailSet, kiteSet, KITE, CHUTE, flies, noKite, planOf } from "./boat.js?v=20261231155655";
import { Lively } from "./lively.js?v=20261231155655"; import { Wake, WAKE } from "./wake.js?v=20261231155655"; import { WASH } from "./wash.js?v=20261231155655";
import { LAND_VS, landFS, Land, loadLand, HAWAII } from "./islands.js?v=20261231155655"; import { ShoreLights } from "./shorelights.js?v=20261231155655";

// How closely the sea's points are set, least to most: see mesh(). A must divide by SLICES. More than this brought the picture no nearer the reference (docs/RESEARCH_LOG.md, 29 Dec 2026).
export const DETAIL = [{ A: 270, near: .03, mid: .03, far: .08, fine: .12 }, { A: 450, near: .016, mid: .014, far: .06, fine: .08 }, { A: 900, near: .009, mid: .008, far: .04, fine: .04 }, { A: 1350, near: .006, mid: .006, far: .03, fine: .03 }];
const SLICES = 90, EDGE = 32000, SPRAY = 176, FOAM = 640, R_EARTH = 6371000;
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define PI 3.14159265
`;
const SKY = `
uniform vec3 uSun, uSunCol, uZen, uHor, uCloud; uniform float uNight, uCover, uTime, uFall; uniform vec4 uSq, uFl;      // uFl: lightning, its bearing (radians), how bright now, how high its cloud looks, and a number that shapes it; uSq: bearing of a squall (x, z), how near it is, how much of the sky it fills
uniform float uCine, uGlare; float cshade=1.;      // uCine: the Cinematic switch (cine.js); uGlare: how squarely you look toward the sun, which lights spray from behind; cshade: how much sun its clouds let through here
vec3 direct(){ return uSunCol*smoothstep(-.02,.02,uSun.y)*cshade; }      // light that falls on things: none until the sun or moon is up, though the sky glows before that
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
// The real sky, for "By the clock": uTrue 1. uMoon: where the moon is and its radius; uSunD: the same for the sun; uMoonS: which way the sun lies from the moon; uMoonL: how bright its lit and dark sides are; uPixA: one screen dot, in radians.
uniform float uTrue, uPixA; uniform vec4 uMoon, uSunD; uniform vec3 uMoonS; uniform vec2 uMoonL;
vec3 air(float y){ float h=degrees(asin(clamp(y,0.,1.))); return exp(-vec3(.09,.15,.27)/(max(y,0.)+.50572*pow(h+6.07995,-1.6364))); }      // light left after the air: low things are dimmer and redder (Kasten and Young's path length)
float zig(float x, float n){ float i=floor(x); return mix(h21(vec2(i,n)),h21(vec2(i+1.,n)),x-i)-.5; }      // straight pieces between random points
vec2 cloudAt(vec3 d){ return d.xz/(d.y+.09)*1.15+vec2(uTime*.0012,3.7); }
float cloudN(vec2 p){ return fbm(p*1.1+.6*fbm(p*.7)); }
float cloudK(float n){ return smoothstep(1.-uCover,1.-uCover+.26,n); }
vec3 squallK(vec3 d, float e){ float a=acos(clamp(dot(normalize(d.xz+vec2(1e-5)),uSq.xy),-1.,1.)), wide=mix(.12,1.1,uSq.z)+uSq.w*3.4, n=fbm(vec2(a*3.+4.,e*5.))-.5, k=1.-smoothstep(wide*.72,wide,a+n*.35), top=mix(.12,.8,uSq.z)+uSq.w*1.2; return vec3(k*(1.-smoothstep(top*.62,top,e+n*.28)),n,mix(.03,.17,uSq.z)*(1.-.5*uSq.w)); }
float veil(vec3 d){ float v=1.;
#ifdef DOME
  if(uCine>.5) v=dome(d).a; else
#endif
  if(d.y>.012) v-=min(1.,cloudK(cloudN(cloudAt(d)))*1.15)*smoothstep(.012,.14,d.y); if(uSq.z>0.) v*=1.-squallK(d,max(d.y,0.)).x*smoothstep(0.,.25,uSq.z); return max(v,0.); }      // how much of a star, planet, sun or moon gets past cloud and squall
vec3 discs(vec3 d){
  vec3 c=vec3(0.); float a=uPixA; vec3 q=d-uSunD.xyz; if(uSunD.w>0.&&dot(q,q)<.0004) c+=uSunCol*26.*smoothstep(uSunD.w+a,uSunD.w-a,length(q));
  q=(d-uMoon.xyz)/max(uMoon.w,1e-4); float p=dot(q,q); a/=max(uMoon.w,1e-4);
  if(uMoon.w>0.&&p<4.){ float mu=sqrt(max(0.,1.-p)), s=dot(normalize(q-uMoon.xyz*mu),uMoonS), up=smoothstep(-a*.7,a*.7+.02,s); c+=vec3(1.,.97,.90)*air(uMoon.y)/air(1.)*smoothstep(1.+a,1.-a,sqrt(p))*(up*uMoonL.x*min(1.3,2.*max(s,.02)/(max(s,.02)+mu))+uMoonL.y); }
  return dot(c,c)>0.?c*veil(d):c;
}
vec3 sky(vec3 d, bool disk){
  float e=max(d.y,0.), m=max(dot(d,uSun),0.);
  vec3 c=mix(uHor,uZen,1.-exp(-e*uFall));
  c+=uSunCol*(.055*pow(m,6.)+.16*pow(m,48.)+.5*pow(m,700.))*(1.-.75*uNight);
  c+=uSunCol*vec3(1.,.55,.25)*.09*exp(-e*9.)*pow(m,3.)*(1.-smoothstep(.12,.5,uSun.y))*(1.-uNight);
#ifdef DOME
  if(uCine>.5){ vec4 k=dome(d); c=c*k.a+k.rgb;
    if(uNight>.5&&uTrue<.5&&d.y>.012){ vec2 q=d.xz/(d.y+.35)*150.; float s=h21(floor(q)); vec2 o=fract(q)-.5; c+=step(.985,s)*smoothstep(.32,.0,length(o))*(s-.985)*9.*k.a*smoothstep(.012,.14,d.y); } } else
#endif
  if(d.y>.012){
    vec2 p=cloudAt(d);
    float n=cloudN(p), k=cloudK(n), n2=fbm((p+uSun.xz*.16)*1.1+.6*fbm(p*.7));
    float lit=clamp(.62+2.1*(n-n2),0.,1.), fade=smoothstep(.012,.14,d.y);
    vec3 cc=mix(uCloud*.5+uZen*.22,uCloud*1.12,lit)+uSunCol*.28*pow(m,12.)*(1.-k*.6);
    c=mix(c,cc,k*fade*.88);
    if(uNight>.5&&uTrue<.5){ vec2 q=d.xz/(d.y+.35)*150.; float s=h21(floor(q)); vec2 o=fract(q)-.5; c+=step(.985,s)*smoothstep(.32,.0,length(o))*(s-.985)*30.*(1.-k)*fade*.5; }
  }
  if(uSq.z>0.){                                                             // a squall, for looks: dark cloud with a grey curtain of rain under it, growing until it covers the sky
    vec3 S=squallK(d,e); float k=S.x, n=S.y, base=S.z;
    vec3 hz=mix(uHor,vec3(dot(uHor,vec3(.3,.6,.1))),.75), cl=hz*.17*(.85+1.1*(fbm(d.xz/(d.y+.2)*1.7)-.5)), rn=hz*.40; c=mix(c,mix(rn,cl,smoothstep(base*.45,base*1.15,e+n*.1)),k*smoothstep(0.,.25,uSq.z)*.95);
  }
  if(uFl.y>0.){                                                             // lightning, for looks: the cloud lights up round it, and a thin crooked line under the cloud
    float b=mod(atan(d.x,-d.z)-uFl.x+PI,2.*PI)-PI, h=(e-uFl.z)*3.; c+=vec3(.72,.8,1.)*uFl.y*(.05+.45*exp(-b*b*3.)*(.25+.75*exp(-h*h)));
    if(disk&&e<uFl.z&&d.y>0.){ float q=e/uFl.z, x=(zig(q*3.,uFl.w)*.3+zig(q*11.,uFl.w+3.)*.13+zig(q*37.,uFl.w+7.)*.045)*uFl.z; c+=vec3(.85,.92,1.)*7.*uFl.y*(smoothstep(.0022,.0,abs(b-x))+.05*exp(-abs(b-x)*90.)); }
  }
  if(disk&&uTrue>.5) c+=discs(d); else if(disk) c+=veil(d)*uSunCol*(1.-uSq.w)*smoothstep(.99994,.99998,dot(d,uSun))*mix(26.,3.,uNight);
  return c;
}
vec3 tone(vec3 c){ if(uCine>.5) return min(c,vec3(24.)); c*=.92; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
`;
const QUAD = COMMON + `out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(v*2.-1.,.9999,1.); }`;
const SKY_FS = COMMON + DOMED + SKY + `in vec2 v; out vec4 o; uniform mat4 uInv; void main(){ vec4 p=uInv*vec4(v*2.-1.,1.,1.); vec3 d=normalize(p.xyz/p.w); if(d.y<0.) d=normalize(vec3(d.x,0.,d.z)); o=vec4(tone(sky(d,true))+uTrue*(1.-uCine)*(h21(gl_FragCoord.xy*.013)-.5)/255.,1.); }`;
// the sky by compass angle and (square root of) elevation, blurred by mipmaps for reflections
const ENV_FS = COMMON + DOMED + SKY + `in vec2 v; out vec4 o; void main(){ float e=v.y*v.y*PI*.5, a=v.x*2.*PI; o=vec4(sky(vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a)),false),1.); }`;
const tileFS = (n) => COMMON + `in vec2 v; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform vec4 W[${n}]; uniform float uL, uK;
void main(){ vec2 x=v*uL, s=vec2(0), d=vec2(0); float h=0., q=0., S=0., up=0., k=length(W[0].xy), kn; for(int i=0;i<${n};i++){ vec4 w=W[i]; kn=i<${n - 1}?length(W[i+1].xy):uK; float p=dot(w.xy,x)+w.w, c=w.z*cos(p), n=w.z*sin(p); h+=c; S+=n; up+=.5*(h*h+S*S)*(k-kn); q+=c*k; s-=n*w.xy; d-=n*w.xy/max(k,1e-6); k=kn; } o0=vec4(s,dot(s,s),q); o1=vec4(d.x,h+up,d.y,S); }`;
// Whitecaps come from two sets of breakers. The big ones follow the crest of the whole sea and tumble. The small ones are the crests of waves 4 to 25 m long, breaking by themselves;
// in field studies the most common breakers move at about half the speed of the main waves (Schwendeman and others 2014), and slow ones sweep most of the water (Melville and Matusov 2002). SMALL: their share of the white water, our choice.
const SMALL = .75, FINE = 1, LIFT = .8;                                                 // FINE: mip level of the chop tile they are judged at, about 0.9 m. LIFT: how much the longer waves' own crowding helps. Short waves break mostly on the crests of long ones: e^(22.9 x steepness) as often (Dulov and others 2021). At .8 ours give 20 to 28 (research/whitecap_groups)
const LITTLE = `uniform vec4 uLit;                                             // the short waves' usual direction (x, z), wavenumber, and their limit
float little(vec4 c, float q){ float ph=atan(-dot(c.xy,uLit.xy),c.w); return smoothstep(uLit.w,uLit.w*1.25,c.w+${LIFT}*q)*step(0.,c.w)*smoothstep(-.5,0.,ph)*(1.-smoothstep(.55,.9,ph)); }
`;
// Breaking. Water at a crest moves at (a k) times the crest's own speed in this model, so the crowding q is also how close the water comes to
// outrunning its wave. D: which way the breaking wave goes; kb: its wavenumber; ph: where we are on it (0 at the crest, positive down the front face).
const BREAK = `uniform vec4 uMean;                                             // the sea's usual direction (x, z), wavenumber, and the limit
void crest(vec2 dv, vec2 dn, float q, float kk, out vec2 D, out float kb, out float ph){ float w=uMean.w*.35; D=normalize(dv+uMean.xy*w+1e-5); kb=clamp((max(kk,0.)+uMean.z*w)/(max(q,0.)+w),uMean.z*.4,.9); ph=atan(dot(dn,D),q); }
float toe(float b){ return .22+.85*b; }                                     // how far down the face the spill has run
float spill(float ph, float b){ float e=toe(b); return smoothstep(-.3,.0,ph)*(1.-smoothstep(e-.06,e+.06,ph)); }
`;
const longSum = (n) => `uniform vec4 LW[${n}]; uniform int uN;`;
const foamFS = (n) => COMMON + longSum(n) + BREAK + LITTLE + `in vec2 v; out vec4 o; uniform sampler2D uPrev, uChop; uniform float uLim, uDt, uLchop; uniform vec4 uMove, uHull;
void main(){ vec2 x=(v-.5)*${FOAM}.+uMove.zw, dv=vec2(0), dn=vec2(0), D; float q=0., kk=0., kb, ph; for(int i=0;i<uN;i++){ vec4 w=LW[i]; float k=length(w.xy), p=dot(w.xy,x)+w.w, c=w.z*cos(p); q+=c*k; dv+=c*w.xy; dn+=w.z*sin(p)*w.xy; kk+=c*k*k; } float ql=q; vec4 ch=textureLod(uChop,x/uLchop,${BLUR}.); q+=ch.w; dn-=ch.xy; kk+=ch.w*.35;
  crest(dv,dn,q,kk,D,kb,ph); float T=2.*PI/sqrt(9.80665*kb), C=sqrt(9.80665/kb);
  vec2 pv=v+uMove.xy/${FOAM}., pb=pv-D*C*uDt/${FOAM}.; float seed=smoothstep(uLim,uLim*1.5,q)*.8; vec3 old=max(abs(pv.x-.5),abs(pv.y-.5))<.5?texture(uPrev,pv).rga:vec3(seed,seed,0.);      // water new to the map starts with the simple whitecaps drawn beyond it
  float b=max(abs(pb.x-.5),abs(pb.y-.5))<.5?texture(uPrev,pb).b:0.;      // b: how hard this crest is breaking. It travels with the wave
  b*=exp(-uDt/(.32*T)-uDt*6.*(1.-smoothstep(uLim*.1,uLim*.45,q))); b+=(1.-b)*(1.-exp(-uDt*smoothstep(uLim,uLim*1.3,q)/(.08*T)));
  float lit=little(textureLod(uChop,x/uLchop,FINE.),ql), now=max(smoothstep(.12,.45,b)*spill(ph,b)*step(0.,q),lit), s=max(old.b*exp(-uDt/3.2),lit), a=max(old.g*exp(-uDt/.35),now), f=max(old.r*exp(-uDt/3.2),now);      // r: all foam, fading over 3 to 4 s (Monahan). g: water breaking now, solid white for about half a second after the crest has gone by
  if(uHull.z>0.){ float al=dot(x,uHull.xy)/uHull.w, ac=abs(dot(x,vec2(-uHull.y,uHull.x)))/uHull.w; f=max(f,uHull.z*(1.-smoothstep(.5,1.3,abs(ac-1.25*clamp((5.2-al)/3.,0.,1.))))*(1.-smoothstep(4.6,5.6,abs(al)))); } o=vec4(f,a,b,s); }`.replace("FINE.", `${FINE}.`);      // s: the foam left by small breakers alone, so each kind can be measured
const seaVS = (n) => COMMON + longSum(n) + BREAK + WAKE + WASH + `layout(location=0) in vec3 aa; uniform mat4 uVP; uniform vec3 uCam; uniform sampler2D uDisp, uChopS, uFoam, uNoise, uRipD; uniform float uLchop; uniform vec2 uFc; uniform vec4 uRoll; const mat2 TW=mat2(.906,.423,-.423,.906); out vec2 vP; out vec3 vW; out vec4 vS, vB; out float vQ;
void main(){ vec2 a=aa.xy; float r=length(a), cell=max(aa.z,.05); vec2 x=a+uCam.xz, s=vec2(0); vec3 d=vec3(0); float q=0., lost=0.;
  vec2 gx=vec2(0), gz=vec2(0), dv=vec2(0); float kk=0., g=1.-smoothstep(40.,220.,r), C=0., S=0., up=0., k=length(LW[0].xy), kn; vec4 ch=vec4(0); if(g>0.){ ch=g*textureLod(uDisp,x/uLchop,max(0.,log2(cell*512./uLchop))); C=ch.y; S=ch.w; }      // up: the set-up, as in field.js, so crests stand taller than troughs are deep
  for(int i=0;i<uN;i++){ vec4 w=LW[i]; kn=i<uN-1?length(LW[i+1].xy):0.; float f=1.-smoothstep(.9,2.1,k*cell), p=dot(w.xy,x)+w.w, c=w.z*cos(p)*f, n=w.z*sin(p)*f; vec2 u=w.xy/k;
    d.y+=c; d.xz-=n*u; s-=n*w.xy; q+=c*k; dv+=c*w.xy; kk+=c*k*k; gx-=c*u.x*w.xy; gz-=c*u.y*w.xy; lost+=.5*w.z*w.z*k*k*(1.-f*f); C+=c; S+=n; up+=.5*(C*C+S*S)*(k-kn); k=kn; }
  // Near the viewer the longer ripples have real height, from the same two copies of the tile the shading uses, so their faces and backs hide one another. The mesh can carry those longer than about 1.3 m at 20 m.
  float gr=1.-smoothstep(30.,90.,r); if(gr>0.){ float L=${TILE.ripple}., tx=2.*cell*float(textureSize(uRipD,0).x)/L; vec3 a1=textureLod(uRipD,x/L,max(0.,log2(tx))).xyz, b1=textureLod(uRipD,TW*x/(L*1.63)+.37,max(0.,log2(tx/1.63))).xyz; b1.xz=b1.xz*TW; d+=gr*.67*(a1+1.63*b1); }
  d+=ch.xyz; d.y+=up; vB=vec4(0.,0.,1.,0.);
  vec2 fb=x-uCam.xz, fv=(x-uFc)/${FOAM}.+.5; float inn=1.-smoothstep(.40,.48,max(abs(fv.x-.5),abs(fv.y-.5))), b=inn>0.?textureLod(uFoam,fv,0.).b*inn:0.;
  if(b>.02){ vec4 sh=textureLod(uChopS,x/uLchop,${BLUR}.); vec2 D; float kb, ph, qq=q+sh.w; crest(dv,-s-sh.xy,qq,kk+sh.w*.35,D,kb,ph); float on=smoothstep(.05,.5,b)*step(0.,qq)*smoothstep(.9,.25,cell*kb*2.), A=min(max(qq,0.)/kb,.45/kb), e=toe(b);
    float lump=textureLod(uNoise,(x+uRoll.xy)/7.+D*uRoll.z*.1,2.).g, R=smoothstep(-.15,e*.55,ph)*(1.-smoothstep(e*.75,e+.1,ph));      // the crest leans over its front face; a ridge of tumbling water sits on the face
    d.xz+=D*on*A*.55*exp(-1.6*ph*ph); d.y+=on*A*(.26*R*(.55+.9*lump)-.10*exp(-4.*ph*ph)); vB=vec4(b*step(0.,qq),ph,D*kb); }
  if(r<400.) d.y+=wake(x,cell*1.6).x; if(r<60.){ float n=textureLod(uNoise,(x+uRoll.xy)/3.1,max(0.,log2(cell*165.))).g-.42; vec3 k=wash(x,n,cell); d.y+=k.z*(1.+1.1*n)+k.x*n*.1; }      // the waves she makes (wake.js); their slopes are added point by point below
  vec3 tx=vec3(1.+gx.x,s.x,gz.x), tz=vec3(gx.y,s.y,1.+gz.y), N=cross(tz,tx); if(N.y<.2) N.y=.2;
  vec3 P=vec3(x.x,0,x.y)+d; float R=length(P.xz-uCam.xz); P.y-=R*R/(2.*${R_EARTH}.); vP=x; vW=P; vS=vec4(-N.xz/N.y,lost,d.y); vQ=q; gl_Position=uVP*vec4(P,1.); }`;
// Foam streaks along the wind, FOR LOOKS: thin ragged lines 2 to 6 m apart, where smooth noise stretched ten times down-wind crosses its middle value.
// uStk: down-wind direction, how much of the sea has them (0..1), half their width in metres. They sit on the water, so the waves carry them.
export const STREAK = `uniform vec4 uStk;
vec4 nz(vec2 p,vec2 a,vec2 b,float s,float o){ return textureGrad(uNoise,p/s+o,a/s,b/s); }      // noise at s metres a tile, safe inside an if
float lines(vec2 q, vec2 o, float L, float w, float pc){ float e=L/90., lod=max(0.,log2(pc*512./L)); vec2 t=vec2(q.x/(L*9.)+q.y/L*.381,q.y/L)+o; float n=textureLod(uNoise,t,lod).g, m=textureLod(uNoise,t+vec2(0.,1./90.),lod).g;
  float d=abs(n-.5)*e/max(abs(m-n),.0025), v=textureLod(uNoise,q.yx/vec2(5.,13.)+o,max(0.,log2(pc*102.))).b, u=textureLod(uNoise,q.yx/vec2(2.1,4.7)+o,max(0.,log2(pc*240.))).g; w*=.15+3.4*smoothstep(.3,.8,v*.6+u*.4); d+=(u-.5)*w*1.2; float r=max(w,pc*.8); return (clamp(1.25-d/r,0.,1.)+.16*clamp(1.-d/(r*5.),0.,1.))*w/r*(1.-smoothstep(.2,.7,pc/L)); }
float streaks(vec2 p){ vec2 a=dFdx(p), b=dFdy(p); if(uStk.z<=0.) return 0.; vec2 q=vec2(dot(p,uStk.xy),dot(p,vec2(-uStk.y,uStk.x))); float pc=length(vec2(dFdx(q.y),dFdy(q.y))), pa=length(vec2(dFdx(q.x),dFdy(q.x))), far=1.-smoothstep(.3,2.5,max(pc,pa*.3));
  float g=textureLod(uNoise,q/vec2(330.,120.)+.21,max(0.,log2(pc*4.))).b, on=smoothstep(1.-uStk.z,1.3-uStk.z,g); if(on<=0.) return 0.;
  vec3 k=smoothstep(.30,.62,textureLod(uNoise,q/vec2(530.,210.)+.37,0.).gbr)*1.55;      // each set of lines comes and goes on its own
  q.y+=(textureLod(uNoise,q/vec2(910.,640.)+.13,0.).g-.5)*27.+(textureLod(uNoise,q/vec2(260.,170.),0.).b-.5)*11.+(textureLod(uNoise,q/37.,max(0.,log2(pc*14.))).g-.5)*1.1;
  mat2 T=mat2(.906,.423,-.423,.906); float cl=1.-smoothstep(.05,.30,max(pc,pa)), lace=cl<=0.?.55:mix(.55,smoothstep(.40,.50,nz(p,a,b,7.3,0.).a*.5+nz(T*p,T*a,T*b,2.6,0.).a*.35+(nz(p,a,b,.47,.15).g+nz(p,a,b,.21,0.).b-1.)*.18+(nz(p,a,b,4.7,0.).g-.5)*.3),cl)*mix(1.,.45+1.1*nz(p,a,b,17.,.4).b,far), gap=smoothstep(.28,.6,textureLod(uNoise,q/vec2(95.,23.)+.6,max(0.,log2(pc*22.))).b);
  return min(1.,on*gap*lace*(k.x*lines(q,vec2(0.,.13),34.,uStk.w*1.9,pc)+.8*k.y*lines(q,vec2(.4,.71),15.,uStk.w*1.15,pc)+.6*k.z*lines(q,vec2(.8,.37),61.,uStk.w*2.8,pc))); }`;
const SEA_FS = COMMON + SKY + LITTLE + WAKE + WASH + `in vec2 vP; in vec3 vW; in vec4 vS, vB; in float vQ; uniform vec4 uRoll; uniform vec2 uMss, uCSo; uniform sampler2D uCS; out vec4 o; uniform vec3 uCam, uDeep, uScat; uniform sampler2D uEnv, uChopS, uRip, uGli, uFoam, uNoise; uniform vec4 uL; uniform float uHs, uLim; uniform vec2 uFc; uniform vec4 uOff; uniform mat3 uBR; uniform vec3 uBT; uniform float uBoat; uniform vec4 uHT[33], uHL, uHX; uniform mat4 uVP, uSVP; uniform highp sampler2DShadow uShade; uniform sampler2D uMir; uniform vec2 uMirH; const mat2 TW=mat2(.906,.423,-.423,.906); vec3 stn(float s){ float x=clamp(s,0.,1.)*32.; int i=min(int(x),31); return mix(uHT[i].xyz,uHT[i+1].xyz,x-float(i)); }
${STREAK}
float toe(float b){ return .22+.85*b; }
float froth(vec2 p){ return texture(uNoise,p/6.1).g*.34+texture(uNoise,p/2.3+.3).b*.28+texture(uNoise,p/.83+.6).g*.22+texture(uNoise,p/.27+.1).b*.16; }
vec3 env(vec3 d, float lod){ float e=asin(clamp(d.y,0.,1.)); vec2 u=vec2(atan(d.z,d.x)/(2.*PI),sqrt(e/(PI*.5))); vec2 u2=vec2(fract(u.x+.5)-.5,u.y); vec2 uu=abs(dFdx(u.x))+abs(dFdy(u.x))<abs(dFdx(u2.x))+abs(dFdy(u2.x))?u:u2; return textureLod(uEnv,uu,lod).rgb; }
// Wind patches, FOR LOOKS. The noise picture repeats every 61 and 19 m, which from high up lined up in rows to the horizon. So each area, a few hundred metres across,
// takes it from a different random place, and neighbours fade into each other. Dividing by the length of the two shares keeps the patches as strong in between.
float patches(vec2 x){ float k=(textureLod(uNoise,TW*x/1430.,2.).b+textureLod(uNoise,x*TW/870.+.3,2.).b)*9., i=floor(k), f=smoothstep(.35,.65,k-i), g=0.; vec2 u=x/61., w=x/19.+.4, ux=dFdx(u), uy=dFdy(u), wx=dFdx(w), wy=dFdy(w), o;
  if(f<1.){ o=fract(sin(vec2(127.1,269.5)*(i+1.))*437.5); g+=(1.-f)*(textureGrad(uNoise,u+o,ux,uy).g*.6+textureGrad(uNoise,w+o.yx,wx,wy).b*.4-.5); }
  if(f>0.){ o=fract(sin(vec2(127.1,269.5)*(i+2.))*437.5); g+=f*(textureGrad(uNoise,u+o,ux,uy).g*.6+textureGrad(uNoise,w+o.yx,wx,wy).b*.4-.5); }
  return g/sqrt(f*f+(1.-f)*(1.-f)); }
void main(){
  if(uBoat>.5){ vec3 q=(vW-uBT)*uBR; float h=uHL.x*.5, s=clamp((q.z+h)/uHL.x,0.,1.), v=0.; if(abs(q.z)<h&&abs(q.x)<uHX.z&&q.y<1.3){ vec3 k; for(int i=0;i<7;i++){ k=stn(s); v=clamp((k.x-q.y)/(k.x-k.z),0.,1.); float r=pow(v,uHL.w)*uHL.y, t=pow(v,uHX.w)*uHL.z; s=clamp(s-(s*uHL.x+pow(1.-s,6.)*r-pow(s,8.)*t-q.z-h)/max(uHL.x-6.*pow(1.-s,5.)*r-8.*pow(s,7.)*t,1.5),0.,1.); }      // the hull's own outline from boat.js: no water inside her
    if(s>.005&&s<.99&&abs(q.x)<k.y*pow(1.-pow(v,uHX.x),uHX.y)-.05) discard; } }
  vec3 V=uCam-vW; float D=length(V); V/=D; if(uCine>.5) cshade=texture(uCS,(vP+uCSo)/${WIDE}.).r;
  vec4 c=texture(uChopS,vP/uL.x), r=texture(uRip,vP/uL.y), r2=texture(uRip,TW*vP/(uL.y*1.63)+.37), g=texture(uGli,vP/uL.z); vec2 np=vP+uOff.xy;
  // The ripple tile is laid twice, turned and stretched, so it doesn't repeat. Ripples come in patches and stand up near crests; their average steepness is unchanged.
  // Her wake. trail: churned water astern of the hull. It holds foam for a few boat lengths, and smooths the ripples for longer. FOR LOOKS.
  vec3 wk=vec3(0.); float trail=0., slick=0.; if(uBoat>.5&&uWs.x>0.&&D<500.){ wk=wake(vP,max(length(dFdx(vP)),length(dFdy(vP)))); for(int i=0;i<2;i++){ if(uWm[i].z<=0.) continue; vec2 q=astern(i,vP); float a=q.x-uWs.y*.86, k=held(i,q.x)*smoothstep(-.6,.6,a); if(k<=0.) continue; float w=uWs.z*.62+.30*sqrt(max(a,0.)), e=abs(q.y)/w+(texture(uNoise,np/5.3).g-.5)*.55, in1=1.-smoothstep(.55,1.15,e); trail=max(trail,k*in1*exp(-a/(uWs.w*3.6))); slick=max(slick,k*in1*exp(-a/(uWs.w*22.))); } }
  vec3 ws=vec3(0.); if(uBoat>.5&&uWd.w>0.&&D<500.) ws=wash(vP,texture(uNoise,np/3.1).g*.6+texture(uNoise,np/1.13+.4).b*.4-.42,0.);      // white water along her side (wash.js)
  float gust=patches(np), m=clamp(1.+1.9*gust+.5*clamp(vS.w/uHs,-.6,.6),.35,1.9)*.95*(1.-.5*slick), m2=m*m*.5; vec2 rs=(r.xy+r2.xy*TW)*.7071*m, gs=g.xy*m;
  vec2 s=vS.xy+wk.yz+(c.xy+rs)/(1.-clamp(c.w+(r.w+r2.w)*.7*m,-.6,.55))+gs;                 // crests sharper than troughs, as in the long waves
  // Water tumbling down the front of a breaking crest. The froth pattern rides forward with the wave; two copies fade into each other so it never stretches.
  float roll=0., frn=.5; if(vB.x>.03){ float kb=max(length(vB.zw),.01), C=sqrt(9.80665/kb), pxl=fwidth(vP.x)+fwidth(vP.y), ph=vB.y; vec2 D=vB.zw/kb, nq=np*mat2(D.x,-D.y,D.y,D.x);
    vec2 fl=vec2(C*.8,0.); float t0=fract(uRoll.z/1.3), t1=fract(uRoll.z/1.3+.5), mixw=abs(2.*t0-1.); vec2 qa=(nq-fl*(t0-.5)*1.3)*vec2(.7,1.25), qb=(nq-fl*(t1-.5)*1.3)*vec2(.7,1.25)+3.7; float e=.07;
    float n0=mix(froth(qa),froth(qb),mixw), nx=mix(froth(qa+vec2(e,0.)),froth(qb+vec2(e,0.)),mixw), nz=mix(froth(qa+vec2(0.,e)),froth(qb+vec2(0.,e)),mixw), rag=texture(uNoise,nq/vec2(23.,9.)).b-.5;
    float bb=vB.x, lace=texture(uNoise,mix(qa,qb,step(.5,mixw))/2.9).r, fine=texture(uNoise,mix(qa,qb,step(.5,mixw))/.97+.2).r, ed=ph+(n0-.5)*.45+rag*.5+(lace-.42)*.45+(fine-.42)*.4; roll=smoothstep(.10,.42,bb+(n0-.5)*.25)*smoothstep(-.42,-.02,ed)*(1.-smoothstep(toe(bb)-.05,toe(bb)+.05,ed)); frn=n0;
    float near=1.-smoothstep(.15,1.2,pxl); vec2 gl2=(vec2(nx,nz)-n0)/e*.42*near; s+=roll*(D*gl2.x+vec2(-D.y,D.x)*gl2.y); s=mix(s,s-D*.35*smoothstep(toe(bb)*.45,toe(bb),ph),roll); }
  // Her shadow on the water: it takes the sparkle and the light the sun puts into the water, not the sky's reflection.
  vec3 sunc=direct(); if(uBoat>.5&&D<150.){ vec3 q=(uSVP*vec4(vW,1.)).xyz*.5+.5; q.xy+=s*.006; vec2 w=smoothstep(vec2(.5),vec2(.46),abs(q.xy-.5)); if(w.x*w.y>0.&&q.z<1.){ float t=0.; for(int i=0;i<8;i++){ float a=float(i)*2.4, r=sqrt((float(i)+.5)/8.)*.0032; t+=texture(uShade,vec3(q.xy+r*vec2(cos(a),sin(a)),q.z-.002)); } sunc*=1.-(1.-t/8.)*w.x*w.y; } }
  float var=vS.z+max(c.z-dot(c.xy,c.xy),0.)+m2*(max(r.z-dot(r.xy,r.xy),0.)+max(r2.z-dot(r2.xy,r2.xy),0.))+m*m*max(g.z-dot(g.xy,g.xy),0.)+.0006;
  // PHYSICS: how much of the view a small face takes depends on how squarely it faces you, so from low down you see the fronts of wavelets and hardly any backs. Painted slopes don't hide one another.
  // So each slope toward the eye, t, is moved to where the visible ones lie. The square root is a stand-in for the exact law, within 8% on average (docs/RESEARCH_LOG.md, 27 Dec 2026). sv: how steep the slopes are that have no real height here.
  vec2 s0=s; { float h=max(length(V.xz),.02); vec2 vh=V.xz/h; float sv=.5*(m*m*uMss.x+uMss.y*smoothstep(40.,220.,D)+vS.z), t=V.y/h-dot(s,vh); s+=vh*(t-.5*(t+sqrt(t*t+4.5*sv)))*(1.-roll); }
  vec3 N=normalize(vec3(-s.x,1.,-s.y)); float nv=dot(N,V); if(nv<.02){ N=normalize(N+V*(.03-nv)); nv=dot(N,V); } nv=max(nv,.01);
  float sg=sqrt(var), F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
  vec3 Rf=reflect(-V,N); Rf.y=abs(Rf.y)+sg*.35*(1.-nv); Rf=normalize(Rf);
  vec3 refl=env(Rf,clamp(1.+log2(1.+sg*40.),0.,7.));
  // Her reflection: the picture of the boat upside down (mirror() below), looked up where the bounced ray goes and blurred by the roughness of the water.
  if(uBoat>.5&&D<250.){ vec3 q=(vW-uBT)*uBR, rl=Rf*uBR; float away=clamp(max(abs(q.x)-uHX.z*.6,.3)/max(abs(rl.x),.25),.4,14.); vec3 P=vW+Rf*away; P.y=2.*uMirH.x-P.y; vec4 k=uVP*vec4(P,1.); if(k.w>.2){ vec2 u=k.xy/k.w*.5+.5, w=smoothstep(vec2(.5),vec2(.45),abs(u-.5)); vec4 b=textureLod(uMir,u,clamp(log2(1.+sg*away/D*uMirH.y),.3,6.))*w.x*w.y; refl=refl*(1.-b.a)+b.rgb; } }
  float up=clamp(vS.w/uHs+.5,0.,1.);
  float back=pow(max(dot(normalize(vec3(uSun.x,0.,uSun.z)),-normalize(vec3(V.x,0.,V.z))),0.),3.)*(1.-smoothstep(.3,.95,uSun.y));
  vec3 amb=mix(uHor,uZen,.6), water=uDeep*(amb*1.15+sunc*.16*max(uSun.y,0.));
  water+=uScat*(amb+sunc*(.10+.85*back))*(.10+.9*up*up)*(.16+.9*clamp(length(s),0.,.7))*.55;
  if(uCine>.5){ float thin=smoothstep(.5,1.15,vS.w/uHs+.5+.35*length(s)); water+=uScat*sunc*(.35+1.5*back)*thin*(.25+clamp(length(s),0.,.8)); }      // light coming through the thin tops of the waves
  vec3 col=mix(water,refl,F);
  vec3 H=normalize(uSun+V); float hy=max(dot(H,vec3(0,1,0)),.05); vec2 hs=-H.xz/hy; vec2 dl=hs-s0; float nv0=max(dot(normalize(vec3(-s0.x,1.,-s0.y)),V),.03); float v2=var*.5+.00004;
  float P=exp(-dot(dl,dl)/(2.*v2))/(2.*PI*v2); float Fh=.02+.98*pow(1.-max(dot(H,V),0.),5.);
  float gl=P*Fh/(4.*max(nv0,.06)*pow(hy,4.)); col+=sunc*min(gl*mix(.55,.35,uNight),mix(9.,3.,uNight))*smoothstep(-.02,.03,uSun.y);
  vec2 wb=vec2(texture(uNoise,np/31.).r,texture(uNoise,np/31.+.43).r)-.45; vec2 fu=(vP-uFc+wb*9.)/${FOAM}.+.5; vec2 ed=abs(fu-.5); float inn=1.-smoothstep(.42,.5,max(ed.x,ed.y));
  float lod=log2(max(length(dFdx(vP)),length(dFdy(vP)))*512./uL.x), q=vQ+textureLod(uChopS,vP/uL.x,max(${BLUR}.,lod)).w, far=max(smoothstep(uLim,uLim*1.5,q),little(textureLod(uChopS,vP/uL.x,max(${FINE}.,lod)),vQ))*.8, fo=mix(far,texture(uFoam,fu).r,inn), now=mix(smoothstep(uLim*1.1,uLim*1.6,q),texture(uFoam,(vP-uFc+wb*4.)/${FOAM}.+.5).g,inn);
  { float st=length(wk.yz), near0=1.-smoothstep(uWs.y,uWs.y*3.,length(vP)); fo=max(fo,uWs.x*max(.80*trail,.75*near0*smoothstep(.16,.42,st))); now=max(now,uWs.x*max(.42*trail*trail,.5*near0*smoothstep(.28,.6,st))); fo=max(fo,ws.y); now=max(now,ws.x); }      // foam: the churned trail, and where her own waves stand steep beside the hull
  if(vB.x>.03){ float fr=smoothstep(.06,.3,vB.x)*smoothstep(-.35,-.05,vB.y)*(1.-smoothstep(1.4,2.,vB.y)); now*=1.-fr; fo=mix(fo,min(fo,.45),fr); }      // on the front face the detailed froth takes over from the coarse foam map
  float pix=fwidth(vP.x)+fwidth(vP.y), near=1.-smoothstep(.04,.35,pix), mid=1.-smoothstep(.3,2.4,pix), st=streaks(np)*uOff.z; vec2 nx=dFdx(np), ny=dFdy(np), rp=TW*np, rx=TW*nx, ry=TW*ny;
  if(fo>.02||now>.05||roll>0.||st>.004){      // most of the sea has no foam: skip all this there
  float n=nz(np,nx,ny,9.,0.).r*.5+nz(np,nx,ny,2.3,.37).r*.3+nz(np,nx,ny,.83,.6).r*.2;
  // Foam from close to is a net of threads round open holes. Fresh, it fills in; as it ages the holes grow and the threads break up.
  float net=nz(np,nx,ny,9.7,0.).a*.50+nz(rp,rx,ry,3.9,0.).a*.32+mix(.106,nz(np,nx,ny,1.35,.2).a*.18,near), clump=nz(np,nx,ny,6.1,.3).g*.6+nz(rp,rx,ry,2.2,0.).b*.4-.5, fine=(nz(np,nx,ny,.47,.15).g+nz(rp,rx,ry,.19,0.).b-1.)*near;
  // Edges are never sharper than a pixel (fw, ww): sharper ones showed as hard chips that flickered as they moved.
  // Fresh white water beside her is seen from a few feet away, so it gets finer grain than the breakers do: clots, bubbles, and threads at the edges.
  float g1=0., g2=0.; vec2 gl3=vec2(0.); if(ws.y>.02&&near>0.){ float e2=.006; g1=nz(rp,rx,ry,.23,.1).g; g2=nz(np,nx,ny,.085,.4).b; gl3=vec2(nz(rp+.23*vec2(e2,0.),rx,ry,.23,.1).g-g1,nz(rp+.23*vec2(0.,e2),rx,ry,.23,.1).g-g1)*TW/e2*.055+vec2(nz(np+.085*vec2(e2,0.),nx,ny,.085,.4).b-g2,nz(np+.085*vec2(0.,e2),nx,ny,.085,.4).b-g2)/e2*.03; gl3*=near*min(1.,ws.y*1.6); fine+=((g1-.5)*1.5+(g2-.5)*1.1)*near*min(1.,ws.y*2.); }
  float soft=.75*(1.+min(1.6,.0083*uWs.w/max(pix,.002))*smoothstep(0.,.1,ws.y));      // beside her the foam streams past the eye, so it is smeared as a camera would: half a sixtieth of a second of her speed
  float ta=1.03-fo*(.42+.30*fo), fq=net+clump*.35+fine*.12, fw=min(.35,soft*fwidth(fq)), fa=mix(smoothstep(ta-.05*g1-fw,ta+.10+.10*min(1.,ws.y*2.)+fw,fq),fo*.55,smoothstep(.4,4.,pix))*smoothstep(.02,.12,fo);
  float tb=.54-now*.59, wq=net*.5+n*.35+clump*.35+fine*.42, ww=min(.35,soft*fwidth(wq)), white=mix(smoothstep(tb-ww,tb+.10+.14*ws.x+ww,wq),now,smoothstep(.6,5.,pix))*smoothstep(.05,.3,now); white=max(white*.95,roll);
  col=mix(col,(amb*.55+sunc*.3)*vec3(.27,.54,.59),.29*smoothstep(.12,.7,fo)*(1.-smoothstep(1.,6.,pix)));      // bubbles under old foam: a slightly paler patch
  // Heaps of froth: light and shade from the noise's own slope, so it doesn't look like cut paper.
  float e1=.012, h1=nz(np,nx,ny,1.9,0.).g, h2=nz(rp,rx,ry,.61,0.).b; vec2 lump=(1.+1.3*ws.x)*vec2(nz(np+1.9*vec2(e1,0.),nx,ny,1.9,0.).g-h1,nz(np+1.9*vec2(0.,e1),nx,ny,1.9,0.).g-h1)/e1*.16+vec2(nz(rp+.61*vec2(e1,0.),rx,ry,.61,0.).b-h2,nz(rp+.61*vec2(0.,e1),rx,ry,.61,0.).b-h2)*TW/e1*.10*near;
  float lit=max(dot(normalize(vec3(-s.x*.7-(lump.x+gl3.x)*mid,1.,-s.y*.7-(lump.y+gl3.y)*mid)),uSun),0.), deepn=mix(1.,smoothstep(.12,.62,h1*.55+h2*.45),.55*mid);
  vec3 foam=(amb*.80+sunc*.66*lit)*mix(.62+.30*n,.98*deepn+.10,white); { float w=min(1.,ws.x*1.2); vec3 lift3=(mix(vec3(dot(amb,vec3(.333))),amb,.45)*.92+sunc*(.20+.60*lit))*(.72+.34*mix(deepn,h2*.5+g1*.5+.1,.6)); foam=mix(foam,lift3,w*mid); } foam=mix(foam,(amb*.95+sunc*.72*max(dot(normalize(vec3(-s.x,1.,-s.y)),uSun),0.))*mix(vec3(.50,.62,.68),vec3(1.),smoothstep(.36,.60,frn)),roll); col=mix(col,foam,clamp(max(max(fa*.85,white),st),0.,.96)); }
  vec3 hz=env(normalize(vec3(-V.x,.015,-V.z)),3.); col=mix(col,hz,1.-exp(-pow(D/mix(15000.,7500.,uCine),1.25)));
  o=vec4(tone(col),1.); }`;
// Spray torn off breaking crests, FOR LOOKS. Each puff belongs to a fixed patch of water; it shows only while that patch is breaking, then lifts, blows down-wind and thins out.
// It starts near 25 kt and is full by 45 (Beaufort 8: crest edges break into spindrift). uWind: down-wind direction, wind m/s, how much.
const sprayVS = (n) => COMMON + longSum(n) + `uniform mat4 uVP; uniform vec3 uCam; uniform sampler2D uFoam, uDisp; uniform vec2 uFc; uniform float uLchop, uTime, uPx; uniform vec4 uWind, uOff; uniform float uCine; out float vA; out float vR;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ const float G=1.5; int side=${SPRAY}; vec2 id=vec2(gl_VertexID%side,gl_VertexID/side)-float(side)*.5+floor((uOff.xy+uCam.xz)/G), idm=mod(id,997.); float a=h(idm+.7), b=h(idm.yx+3.1), life=.7+.6*b, tt=uTime/life+a*7., age=fract(tt), cyc=mod(floor(tt),61.);
  vec2 x=(id+vec2(h(idm+cyc),h(idm.yx+cyc+9.)))*G-uOff.xy; vec2 now=textureLod(uFoam,(x-uFc)/${FOAM}.+.5,0.).rg; gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; vA=0.; vR=b; float on=smoothstep(.3,.8,now.g)*uWind.w; if(on<.02) return;
  vec3 d=vec3(0); for(int i=0;i<uN;i++){ vec4 w=LW[i]; float p=dot(w.xy,x)+w.w, k=length(w.xy); d.y+=w.z*cos(p); d.xz-=w.z*sin(p)*w.xy/k; } d+=textureLod(uDisp,x/uLchop,0.).xyz;
  vec3 P=vec3(x.x,.1,x.y)+d; P.xz+=uWind.xy*uWind.z*mix(.55,.8,uCine)*age*life; P.y+=.12+(.12+.5*b*b)*age*(1.7-age)*min(1.6,uWind.z/14.); float D=length(P-uCam); gl_Position=uVP*vec4(P,1.); gl_PointSize=min(160.,uPx*(.5+mix(2.6,4.4,uCine)*age)*(.6+.8*a)/max(D,1.)); vA=on*(1.-age)*smoothstep(0.,.12,age)*smoothstep(1.5,5.,D)*(1.-smoothstep(90.,150.,D))*(.22+.22*b); }`;
const SPRAY_FS = COMMON + SKY + `in float vA, vR; out vec4 o; uniform sampler2D uNoise; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2., n=texture(uNoise,q*.16+vR*vec2(3.7,9.1)).g*.55+texture(uNoise,q*.45+vR*5.3).b*.45, a=vA*smoothstep(1.,.0,r+(.5-n)*1.3)*(.4+1.2*n)*smoothstep(1.,.8,r); if(a<.004) discard; o=vec4(tone((mix(uHor,uZen,.4)*.9+direct()*(.5+1.1*uGlare))),a); }`;
const NOISE_FS = COMMON + `in vec2 v; out vec4 o; float h(vec2 p,float m){ p=mod(p,m); p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float cell(vec2 p,float m){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),q=g+vec2(h(i+g,m),h(i+g+17.3,m))-f; float d=dot(q,q); if(d<a){b=a;a=d;}else if(d<b)b=d; } return sqrt(b)-sqrt(a); }
float vn(vec2 p,float m){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i,m),h(i+vec2(1,0),m),f.x),mix(h(i+vec2(0,1),m),h(i+vec2(1,1),m),f.x),f.y); }
void main(){ float w=vn(v*8.,8.)*.5+vn(v*16.,16.)*.3+vn(v*32.,32.)*.2; vec2 u=v+(w-.5)*.09; float e=(1.-smoothstep(.0,.34,cell(u*14.,14.)))*.6+(1.-smoothstep(.0,.4,cell(u*31.,31.)))*.4; o=vec4(clamp(.55*e+.62*w,0.,1.),vn(v*8.,8.)*.75+vn(v*16.+.5,16.)*.25,vn(v*8.+3.3,8.)*.7+vn(v*16.+7.7,16.)*.3,0.); vec2 u2=v+(vec2(vn(v*9.+2.,9.),vn(v*9.+5.,9.))-.5)*.10+(vec2(vn(v*40.,40.),vn(v*40.+9.,40.))-.5)*.022; o.a=max(1.-smoothstep(0.,.42,cell(u2*12.,12.)),.8*(1.-smoothstep(0.,.36,cell(u2*29.+.5,29.)))); }`;
const OBJ_VS = COMMON + `layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in vec3 c; uniform mat4 uVP; uniform mat3 uR; uniform vec3 uT, uCam; uniform float uPix; uniform vec4 uFlap; uniform float uFlapJ; out vec3 vN,vC,vW,vP; void main(){ vec3 p=a, m=n; vP=a;
  if(c.b>=4.&&c.b<5.){ float s=floor(c.g*.5+.0004), u=c.g-2.*s, v=(c.b-4.)/.98, k=s>=2.&&s<6.?uFlap.y:uFlap.z, hold=sin(3.14159*min(1.,v*.86+.02)), q=6.28318*((s>=2.&&s<6.?uFlap.x:uFlapJ)-1.25*u)+2.6*v, g=.62*k*hold*(.30*sin(3.14159*min(1.,u*1.5))+u*u);      // cloth: a ripple running aft (lively.js), held at the luff and the corners, widest at the back edge; and fuller in a gust
    p+=n*(g*sin(q)+uFlap.w*(s>=6.?3.:1.)*sin(3.14159*u)*hold); m=normalize(n+vec3(n.z,0.,-n.x)*(-g*7.85*cos(q)/(3.6*(1.05-v)))); }
  float blue=c.b; if(c.b>=18.&&c.b<22.){ float main1=step(20.,c.b), t=(c.b-18.-2.*main1)/1.96, k=main1>.5?uFlap.y:uFlap.z, ph=6.28318*(main1>.5?uFlap.x:uFlapJ), s=sin(3.14159*t); blue=16.+.9*c.g;      // a sheet: still at both ends; it hums a little while the sail draws, and jumps and sags when the sail shakes
    p+=s*(vec3(.8,.35,.5)*(.004+.13*k)*sin(ph+5.*t)+vec3(.5,.6,-.4)*(.002+.05*k)*sin(2.3*ph-11.*t)-vec3(0.,.10*k,0.)); }
  vW=uR*p+uT; vN=uR*m; vC=vec3(c.rg,blue); if(c.r<0.) vC=vec3(determinant(uR)>0.?vec2(.55,.03):vec2(.02,.30),determinant(uR)>0.?16.03:16.09); if(blue>15.9) vW+=vN*max(0.,.55*uPix*length(vW-uCam)-.007);      // rigging stays at least a pixel wide, so it does not break into dots
  gl_Position=uVP*vec4(vW,1.); }`;
// The boats and the buoy. FOR LOOKS: paint, varnish, cloth and glass, lit by the same sun and sky as the sea. The surface kinds and the hull's paint come from boat.js.
const OBJ_FS = COMMON + SKY + `in vec3 vN,vC,vW,vP; out vec4 o; uniform vec3 uCam, uPnt[4]; uniform vec4 uLine; uniform vec3 uCove, uCanvas; uniform mat4 uSVP; uniform highp sampler2DShadow uShade; uniform float uShOn, uShPx, uWet; uniform sampler2D uCS; uniform vec2 uCSo;
float below(float y, float at){ float w=max(fwidth(y)*.8,1e-4); return 1.-smoothstep(at-w,at+w,y); }
// Her own shadow: how much sun reaches this point past her sails, rig and cabin. The boat is drawn once from the sun's side first (shade() below).
float lit(vec3 N){ if(uShOn<.5) return 1.; vec3 q=(uSVP*vec4(vW+N*(dot(N,uSun)<0.?-.025:.025),1.)).xyz*.5+.5; float s=0.; for(int i=0;i<12;i++){ float a=float(i)*2.4, r=sqrt((float(i)+.5)/12.)*3.4*uShPx; s+=texture(uShade,vec3(q.xy+r*vec2(cos(a),sin(a)),q.z-.0009)); } return s/12.; }
void main(){ if(uCine>.5) cshade=textureLod(uCS,(vW.xz+uCSo)/${WIDE}.,2.).r;
  vec3 V=normalize(uCam-vW), N=normalize(vN); if(dot(N,V)<0.) N=-N; float sh=lit(N);
  int m=int(floor(vC.b*.5+.0005)); vec3 b=vec3(vC.rg,vC.b-2.*float(m)), up=mix(uHor,uZen,.45); up=mix(vec3(dot(up,vec3(.3,.55,.15))),up,.55);
  vec3 low=up*vec3(.17,.27,.34)+uSunCol*vec3(.03,.05,.06)*max(uSun.y,0.), amb=mix(low*1.5,up*.92,smoothstep(-.8,.75,N.y)); amb*=mix(.8,1.,sh); float sun=max(dot(N,uSun),0.)*sh, gloss=0., tight=60.;
  if(m==1){ float e=vP.z/uLine.w*2., y=vP.y-uLine.z*e*e, bot=below(y,uLine.x), d=vC.r; vec3 c=mix(uPnt[0],uPnt[3],clamp((vC.g-.5)/max(fwidth(vC.g),1e-4)+.5,0.,1.)*below(d,uCove.y)*(1.-below(d,uCove.x))); c=mix(c,uPnt[1],below(y,uLine.y)); c=mix(c,uPnt[0],below(y,uLine.x+uCove.z)); b=mix(c,uPnt[2],bot); gloss=mix(1.,.15,bot); tight=220.; }
  else if(m==2){                                                            // sailcloth lets light through; panels are sewn across, hems and corners are doubled
    float sort=floor(vC.g*.5+.0004), u=vC.g-2.*sort, v=b.b/.98, t=(vP.y+.05*vP.z)/.92, w=fwidth(t), seam=(1.-smoothstep(.016,.016+w*1.5,abs(fract(t)-.5)))*min(1.,.04/max(w,.001)), hem=1.-smoothstep(.018,.024,min(min(u,1.-u),v)), q=length(vec2(min(u,1.-u)*1.6,v*2.8)); q=min(q,(1.-v)*4.);
    float thick=clamp(seam*.55+hem*.7+.5*(1.-smoothstep(.2,.215,q)),0.,1.); b=vec3(.84,.83,.79)*(1.-.10*thick); float strip=0.;
    if(sort==1.){ float s1=(1.-u)*(1.-v)*5.8, s2=v*11., f1=fwidth(s1)+.001, f2=fwidth(s2)+.001; strip=max(1.-smoothstep(.27-f1,.27+f1,s1),1.-smoothstep(.29-f2,.29+f2,s2)); }      // sun strip along the leech and foot
    if(sort>=7.){ float a=min(u,1.-u)*${CHUTE.girth.toFixed(1)}, h=v*${CHUTE.luff.toFixed(1)}, r1=atan(h,a)*7., s1=abs(fract(r1)-.5), f1=fwidth(r1), y=v*9., s2=abs(fract(y)-.5), f2=fwidth(y), g=u*10., s3=abs(fract(g)-.5), f3=fwidth(g);      // the Cape George's, all white: seams fan out from the corners, run across the middle, and gather at the head
      float ln=v<.34?(1.-smoothstep(.02,.02+f1*1.5,.5-s1))*min(1.,.05/max(f1,.001)):v>.66?(1.-smoothstep(.02,.02+f3*1.5,.5-s3))*min(1.,.05/max(f3,.001)):(1.-smoothstep(.02,.02+f2*1.5,.5-s2))*min(1.,.05/max(f2,.001)); thick=clamp(.6*ln+hem*.6+.55*(1.-smoothstep(.7,.72,length(vec2(a,h)))),0.,1.); b=vec3(.84,.85,.85)*(1.-.18*thick); }
    else if(sort>=6.){ float a=min(u,1.-u)*${KITE.foot.toFixed(1)}, h=v*${KITE.luff.toFixed(1)}-${KITE.round.toFixed(2)}*sin(3.14159*u)*pow(1.-v,3.), y=v+.03*(1.-pow(2.*u-1.,2.)), g=abs(u-.5), ray=atan(h,a), wy=fwidth(y)+1e-5, wg=fwidth(g)+1e-5, wr=min(fwidth(ray),.5)+1e-5;      // the spinnaker: five gores from the head, a green and a blue band, then panels fanning out from the two lower corners
      vec3 B=vec3(.006,.050,.46), G=vec3(.045,.40,.13), W=vec3(.80,.81,.80); vec3 top=mix(mix(G,W,smoothstep(-wg,wg,g-.10)),B,smoothstep(-wg,wg,g-.28)), low=B; low=mix(low,W,smoothstep(-wr,wr,ray-.02)); low=mix(low,G,smoothstep(-wr,wr,ray-.55)); low=mix(low,W,smoothstep(-wr,wr,ray-.985)); low=mix(low,B,smoothstep(-wr,wr,ray-1.32));
      b=mix(low,B,smoothstep(-wy,wy,y-.48)); b=mix(b,G,smoothstep(-wy,wy,y-.57)); b=mix(b,top,smoothstep(-wy,wy,y-.65));
      float s1=abs(fract(ray*7.)-.5), s2=abs(fract(u*18.)-.5), f1=fwidth(ray*7.), f2=fwidth(u*18.), ln=y<.48?(1.-smoothstep(.02,.02+f1*1.5,.5-s1))*min(1.,.05/max(f1,.001)):y>.65?(1.-smoothstep(.02,.02+f2*1.5,.5-s2))*min(1.,.05/max(f2,.001)):0.; ln=max(ln,y<.48?1.-smoothstep(.02,.02+fwidth(a),abs(a-${(KITE.foot / 2).toFixed(1)})):0.); thick=clamp(.6*ln+hem*.6+.55*(1.-smoothstep(1.05,1.07,length(vec2(a,h)))),0.,1.); b*=1.-.22*thick; }
    else if(sort>=2.){ float bt=abs(fract(v*5.)-.5), fb=fwidth(v*5.); thick=max(thick,(1.-smoothstep(.012,.012+fb*1.5,bt))*step(.5,u+v*.35)*min(1.,.03/max(fb,.001))); vec2 g=vec2((fract(u*6.)-.5)*.7*(1.-v),0.); for(int i=1;i<4;i++){ if(float(i)>5.-sort) break; g.y=(v-.135*float(i))*11.5; float d=abs(g.x)+abs(g.y); thick=max(thick,1.-smoothstep(.05,.05+fwidth(v)*12.+.004,d)); } b=vec3(.84,.83,.79)*(1.-.12*thick); }      // battens, reef points
    b=mix(b,uCanvas,strip); amb*=1.06; vec3 thru=direct()*(sort>=6.?vec3(.62):vec3(1.,.93,.80)*.36)*max(-dot(N,uSun),0.)*(1.-.45*thick)*sh*mix(1.,.0,strip); amb+=thru; }
  else if(m==3){ gloss=.55; tight=90.; }
  else if(m==4){ vec2 g=vec2(vP.z*2.2+vP.y*1.3,(vP.x+vP.y*1.6)*38.); float k=clamp(1.-1.4*max(fwidth(g.x),fwidth(g.y)),0.,1.); b*=1.+(vn(g)-.5)*.55*k; gloss=.5; tight=120.; }
  else if(m==5&&b.r>2.*b.b){ vec3 q=vP*24.; float w=max(fwidth(q.x),max(fwidth(q.y),fwidth(q.z))), n=mix(vn(q.xy+q.z*.6)*.6+vn(q.zy*2.3+q.x)*.4,.5,clamp(w*.8-.3,0.,1.)); b=mix(b,vec3(.24,.36,.28),.5*smoothstep(.35,.95,n+.12*N.y)); }      // bronze (the only metal this red) with some green patina
  else if(m==6){ gloss=2.2; tight=500.; }
  else if(m==7){ vec3 q=vP*vec3(5.,4.2,2.6); float e=.12, k=clamp(1.2-1.6*max(fwidth(q.x),max(fwidth(q.y),fwidth(q.z))),0.,1.); vec2 a=q.zy+q.x*.7, h=a*2.7+3.1; float n0=vn(a)+.45*vn(h), nx=vn(a+vec2(e,0.))+.45*vn(h+vec2(e*2.7,0.)), ny=vn(a+vec2(0.,e))+.45*vn(h+vec2(0.,e*2.7));
    N=normalize(N+k*.32*(vec3(0.,ny-n0,nx-n0)/e*.6)); sun=max(dot(N,uSun),0.)*sh; amb*=mix(1.,.80+.36*n0/1.45,k); }      // canvas: folds and creases
  else if(m==8){ gloss=.4; tight=40.; }
  // Wet decks, for looks, with Cinematic on: spray and rain darken what faces up and make it shine, in patches that dry last where they were wettest, more toward the bow.
  if(uWet>.01&&(m==0||m==3||m==4)&&vP.y>.3){ float face=smoothstep(.55,.9,normalize(vN).y*sign(dot(normalize(vN),V))), q=.62*vn(vP.xz*2.6)+.28*vn(vP.xz*7.)+.1*vn(vP.xz*21.), w=smoothstep(.0,.16,uWet*1.05-.03*(vP.z+4.)-q)*face; b*=mix(1.,m==4?.55:.84,w); gloss=mix(gloss,2.4,w); tight=mix(tight,320.,w); }
  vec3 c=b*(amb+direct()*.62*sun), R=reflect(-V,N); float F=.04+.96*pow(1.-max(dot(N,V),0.),5.);
  vec3 env=mix(low*.8,mix(uHor,uZen,1.-exp(-max(R.y,0.)*uFall)),smoothstep(-.06,.06,R.y));
  if(m==5) c=b*(amb*.5+direct()*.18*sun+mix(vec3(dot(env,vec3(.3,.55,.15))),env,.35)*.6+direct()*1.6*sh*pow(max(dot(R,uSun),0.),40.));
  else c=mix(c,env,min(F*gloss,.9))+direct()*sh*min(gloss,1.)*(.06+F)*tight*.02*pow(max(dot(R,uSun),0.),tight);
  o=vec4(tone(c),1.); }`;

// Rain: a grey haze that thickens toward the horizon (drawn behind the boat), then streaks in front. FOR LOOKS.
const RAIN_FS = COMMON + SKY + `in vec2 v; out vec4 o; uniform mat4 uInv; uniform vec4 uRain; uniform vec2 uPx;
float lay(vec2 p, float n, float sp){ p.x+=p.y*uRain.z; p*=vec2(n,n*.09); float col=floor(p.x), r=h21(vec2(col,7.)); p.y+=uRain.w*sp*(.8+.4*r)+r*9.; float g=h21(vec2(col,floor(p.y))), x=abs(fract(p.x)-.5), y=fract(p.y); return step(1.-uRain.x*.45,g)*smoothstep(.09,.0,x)*smoothstep(0.,.3,y)*smoothstep(1.,.55,y); }
void main(){ if(uRain.y<.5){ vec4 p=uInv*vec4(v*2.-1.,1.,1.); vec3 d=normalize(p.xyz/p.w); o=vec4(tone(uHor*.46),uRain.x*.86*exp(-abs(d.y)*(d.y<0.?9.:4.))); return; }
  vec2 p=(v-.5)*uPx/uPx.y; float a=lay(p,34.,2.6)*.30+lay(p+3.7,62.,2.1)*.22+lay(p+8.1,110.,1.7)*.15; o=vec4(tone(uHor*1.05+.04),a); }`;
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
export const LIGHT = {
  day: { el: 38, col: [1.5, 1.42, 1.26], zen: [.055, .17, .46], hor: [.36, .55, .79], cloud: [1, 1, 1.02], deep: [.005, .038, .068], scat: [.007, .075, .078], night: 0, cover: .47, fall: 5.5 },
  grey: { el: 34, col: [.16, .16, .16], zen: [.33, .37, .43], hor: [.60, .64, .70], cloud: [.62, .64, .68], deep: [.012, .05, .075], scat: [.012, .07, .075], night: 0, cover: .72, fall: 3.6 },
  dusk: { el: 5, col: [1.55, .78, .34], zen: [.075, .125, .27], hor: [.62, .42, .34], cloud: [.78, .52, .44], deep: [.014, .06, .09], scat: [.03, .13, .11], night: 0, cover: .5 },
  night: { el: 32, col: [.30, .34, .42], zen: [.012, .020, .042], hor: [.045, .062, .092], cloud: [.085, .10, .135], deep: [.01, .05, .075], scat: [.01, .06, .06], night: 1, cover: .45 },
};
// back: metres the camera stands from the boat, when there is one. The helm view is fixed to the boat; its gaze stays level.
export const VIEWS = { helm: { helm: 1, h: 2.5, ride: 1, pitch: -4, fov: 62 }, deck: { h: 2.4, ride: 1, pitch: -1, fov: 50, back: 22 }, mast: { h: 15, ride: 0, pitch: -11, fov: 52, back: 48 }, above: { h: 75, ride: 0, pitch: -30, fov: 48, back: 118 } };

export class Ocean {
  constructor(canvas, { low = false, boat = "ps37" } = {}) {
    this.kind = boat; this.B = BOATS[boat]; this.HT = hullTable(boat);
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" }); if (!gl) throw new Error("this browser has no WebGL 2");
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("this graphics chip cannot draw the sea");
    this.gl = gl; this.canvas = canvas; this.low = low; this.scale = low ? 1.25 : 2; this.detail = low ? 1 : 2; this.t = 0; this.yaw = 0; this.pitch = 0; this.zoom = 1; this.view = "mast"; this.light = "day"; this.sunAz = 120; this.eyeY = null; this.floatPos = [0, -26]; this.field = null; this.boat = { on: false, deg: 0, speed: 0 }; this.X = [0, 0]; this.step = [0, 0]; this.aim = this.mid = this.square = [0, 0];
    const an = gl.getExtension("EXT_texture_filter_anisotropic"); this.aniso = an ? [an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(low ? 4 : 12, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))] : null;
    this.NL = 110; this.P = { sky: this.prog(QUAD, SKY_FS), env: this.prog(QUAD, ENV_FS), t64: this.prog(QUAD, tileFS(64)), t48: this.prog(QUAD, tileFS(48)), foam: this.prog(QUAD, foamFS(this.NL)), sea: this.prog(seaVS(this.NL), SEA_FS), noise: this.prog(QUAD, NOISE_FS), spray: this.prog(sprayVS(this.NL), SPRAY_FS), obj: this.prog(OBJ_VS, OBJ_FS), mir: this.prog(OBJ_VS, OBJ_FS.replace("void main(){", "uniform float uFlat; void main(){ if(vW.y<uFlat-.03) discard;").replace("o=vec4(tone(c),1.);", "o=vec4(c,1.);")), shade: this.prog(OBJ_VS, "#version 300 es\nprecision mediump float; void main(){}"), rain: this.prog(QUAD, RAIN_FS) }; this.at = null; this.drift = [0, 0]; this.steering = { ...STILL }; this.land = null; this.sky = null; this.cloudy = null; this.squall = null; this.lively = new Lively(); this.crew = new Crew(this); this.wake = new Wake(gl, low); this.dragOf = (v) => drag(v, this.B);
    this.empty = gl.createVertexArray(); this.mesh(); this.buoy(); this.yacht();
    const T = low ? 256 : 512; this.tiles = { chop: this.target(512, 512, 2), ripple: this.target(T, T, 2), glint: this.target(T, T, 2) }; this.env = this.target(1024, 512, 1, [gl.REPEAT, gl.CLAMP_TO_EDGE]);
    this.foamN = low ? 512 : 1024; this.foam = [0, 1].map(() => this.target(this.foamN, this.foamN, 1, [gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE])); this.noise = this.target(512, 512, 1);
    { const [w, h] = low ? [512, 512] : [1024, 1024]; this.mir = this.target(w, h, 1, [gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE]); const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, this.mir.fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); }
    this.pass(this.P.noise, this.noise, {}); this.envDirty = true;
  }
  // Building a program, in two halves so that the browser can do the slow part beside us: hand it over, and collect it when built() says so. Asking for the result sooner freezes the page until it is done.
  hand(vs, fs) { const gl = this.gl, p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; }); gl.linkProgram(p); return { p, sh }; }
  built({ p }) { const X = this.beside ??= this.gl.getExtension("KHR_parallel_shader_compile") || false; return !X || this.gl.isContextLost() || this.gl.getProgramParameter(p, X.COMPLETION_STATUS_KHR); }
  collect({ p, sh }) { const gl = this.gl; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { for (const h of sh) if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error("shader: " + gl.getShaderInfoLog(h)); throw new Error("link: " + gl.getProgramInfoLog(p)); } const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace("[0]", "")] = [gl.getUniformLocation(p, a.name), a.type]; } return { p, u }; }
  prog(vs, fs) { return this.collect(this.hand(vs, fs)); }
  use(P, U) { const gl = this.gl; gl.useProgram(P.p); let unit = 0; for (const [k, v] of Object.entries(U)) { const u = P.u[k]; if (!u) continue; const [l, t] = u; switch (t) { case gl.FLOAT: v.length ? gl.uniform1fv(l, v) : gl.uniform1f(l, v); break; case gl.INT: gl.uniform1i(l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(l, false, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break; case gl.SAMPLER_3D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_3D, v); gl.uniform1i(l, unit++); break; case gl.SAMPLER_2D: case gl.SAMPLER_2D_SHADOW: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, unit++); break; } } }
  target(w, h, n, wrap) { const gl = this.gl, fb = gl.createFramebuffer(), tex = []; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); for (let i = 0; i < n; i++) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA16F, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? wrap[0] : gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap ? wrap[1] : gl.REPEAT); if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, ...this.aniso); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); tex.push(t); } gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("this graphics chip cannot draw the sea"); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); for (const t of tex) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); } return { fb, tex, w, h }; }
  pass(P, T, U) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, T.w, T.h); gl.disable(gl.DEPTH_TEST); this.use(P, U); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); for (const t of T.tex) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); } }
  // Rings round the camera. near, mid, far: the gap to the next ring as a share of the distance, close by, out to about 2.5 km, and at the outer edge; A: points in a ring; fine: the closest two rings get, in metres.
  // Close rings are always drawn. Beyond them each ring is cut in SLICES, and only the slices in view are worked out: that pays for closer rings where waves lose their shape.
  mesh({ A, near, mid, far, fine } = DETAIL[this.detail]) {
    const gl = this.gl, gap = (r) => { const l = Math.log, up = (a, b) => Math.min(1, Math.max(0, (l(r) - l(a)) / (l(b) - l(a)))), k = up(12, 45), m = up(2500, EDGE); return Math.max(near ** (1 - k) * mid ** (k - m) * far ** m, fine / r); }, rs = [.4]; while (rs.at(-1) < EDGE) rs.push(rs.at(-1) * (1 + gap(rs.at(-1))));
    const R = rs.length, v = new Float32Array((R * A + 1) * 3), ix = new Uint32Array((R - 1) * A * 6 + A * 3), turn = 2 * Math.PI / A; let k = 0;
    rs.forEach((r, i) => { for (let j = 0; j < A; j++) { const a = turn * (j + (i % 2) / 2); v.set([r * Math.cos(a), r * Math.sin(a), r * Math.max(gap(r), turn)], 3 * (1 + i * A + j)); } });
    const strip = (i, from, to) => { for (let j = from; j < to; j++) { const a = 1 + i * A + j, b = 1 + i * A + (j + 1) % A, c = a + A, d = b + A; for (const x of i % 2 ? [a, c, d, a, d, b] : [a, c, b, b, c, d]) ix[k++] = x; } };
    for (let j = 0; j < A; j++) { ix[k++] = 0; ix[k++] = 1 + j; ix[k++] = 1 + (j + 1) % A; } const near1 = rs.findIndex((r) => r > 15); 
    const W = A / SLICES, cut = (s, from, to) => { for (let i = from; i < to; i++) strip(i, s * W, (s + 1) * W); }; for (let s = 0; s < SLICES; s++) cut(s, 0, near1);      // narrow runs, so the graphics chip can use each point again
    this.near = k; for (let s = 0; s < SLICES; s++) cut(s, near1, R - 1);
    this.n = k; this.slice = (k - this.near) / SLICES; this.vao ??= gl.createVertexArray(); gl.bindVertexArray(this.vao); this.vb ??= [gl.createBuffer(), gl.createBuffer()]; gl.bindBuffer(gl.ARRAY_BUFFER, this.vb[0]); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.vb[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
  }
  buoy() {                                                                  // a 3 m disc buoy with a mast to 4 m, for scale
    const v = [], Y = [.95, .62, .06], W = [.82, .84, .84], K = [.2, .22, .24], n = 40;
    const cone = (r0, y0, r1, y1, c, m = n, ox = 0, oz = 0, tx = ox, tz = oz) => { for (let i = 0; i < m; i++) { const a = 2 * Math.PI * i / m, b = 2 * Math.PI * (i + 1) / m, ny = (r0 - r1) / Math.hypot(y1 - y0, r0 - r1), nr = Math.sqrt(1 - ny * ny), p = (r, y, t) => [(y === y1 ? tx : ox) + r * Math.cos(t), y, (y === y1 ? tz : oz) + r * Math.sin(t), nr * Math.cos(t), ny, nr * Math.sin(t), ...c]; const A = p(r0, y0, a), B = p(r0, y0, b), C = p(r1, y1, a), D = p(r1, y1, b); v.push(...A, ...C, ...B, ...B, ...C, ...D); } };
    const disc = (r, y, c, m = n) => { for (let i = 0; i < m; i++) { const a = 2 * Math.PI * i / m, b = 2 * Math.PI * (i + 1) / m; v.push(0, y, 0, 0, 1, 0, ...c, r * Math.cos(b), y, r * Math.sin(b), 0, 1, 0, ...c, r * Math.cos(a), y, r * Math.sin(a), 0, 1, 0, ...c); } };
    cone(.9, -.6, 1.5, -.1, K); cone(1.5, -.1, 1.5, .45, Y); disc(1.5, .45, Y); cone(.5, .45, .42, 1.05, W); disc(.42, 1.05, W);
    for (const a of [.5, 2.6, 4.7]) { const c = Math.cos(a), s = Math.sin(a); cone(.035, .45, .035, 3.15, W, 8, .75 * c, .75 * s, .16 * c, .16 * s); }
    cone(.26, 3.1, .26, 3.18, W, 20); disc(.26, 3.18, W, 20); cone(.03, 3.1, .03, 4, W, 6); cone(.09, 3.95, .09, 4.15, Y, 12); disc(.09, 4.15, Y, 12);
    const gl = this.gl; this.bn = v.length / 9; this.bvao = gl.createVertexArray(); gl.bindVertexArray(this.bvao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
  }
  setKind(kind) { if (kind === this.kind) return; this.kind = kind; this.B = BOATS[kind]; this.HT = hullTable(kind); this.gl.deleteBuffer(this.ybuf); this.gl.deleteVertexArray(this.yvao); this.yacht(); this.eyeY = null; }
  yacht() { const gl = this.gl, S = this.yard = shape(this.kind); this.yvao = gl.createVertexArray(); gl.bindVertexArray(this.yvao); this.ybuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ybuf); gl.bufferData(gl.ARRAY_BUFFER, S.v, gl.STATIC_DRAW); S.v = null; for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); } }
  // The boat seen from the sun: a depth picture 20 m across, so she can shade herself. m mirrors the sails.
  shade(P, sun, S, i0, n, RM) {
    const gl = this.gl, N = this.low ? 1024 : 2048, r = 10; if (!this.shadow) { const t = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, N, N); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); this.shadow = { t, fb, vp: null }; }
    const x = norm(Math.abs(sun[1]) > .99 ? [1, 0, 0] : [sun[2], 0, -sun[0]]), y = [sun[1] * x[2] - sun[2] * x[1], sun[2] * x[0] - sun[0] * x[2], sun[0] * x[1] - sun[1] * x[0]], c = [0, 1, 2].map((i) => P.T[i] + P.R[3 + i] * 5.6), d = (a) => -(a[0] * c[0] + a[1] * c[1] + a[2] * c[2]) / r;
    const vp = this.shadow.vp = [x[0] / r, y[0] / r, -sun[0] / r, 0, x[1] / r, y[1] / r, -sun[1] / r, 0, x[2] / r, y[2] / r, -sun[2] / r, 0, d(x), d(y), -d(sun), 1];
    gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow.fb); gl.viewport(0, 0, N, N); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(this.yvao); this.use(this.P.shade, { uVP: vp, uT: P.T, uR: P.R }); gl.drawArrays(gl.TRIANGLES, 0, S.hull); this.use(this.P.shade, { uVP: vp, uT: P.T, uR: RM, uFlap: this.lively.flap, uFlapJ: this.lively.flapJib }); gl.drawArrays(gl.TRIANGLES, i0, n); if (this.poseNow) this.crew.draw(P, RM, (uR, uT) => this.use(this.P.shade, { uVP: vp, uT, uR }));
  }
  // The boat upside down in still water at height y, for her reflection. The waves then bend and blur it.
  mirror(VP, eye, y, U, S, i0, n, R, RM) {
    const gl = this.gl, T = this.mir, W = { ...U, uVP: mul(VP, [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * y, 0, 1]), uCam: [eye[0], 2 * y - eye[1], eye[2]], uFlat: y };
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, T.w, T.h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(this.yvao); this.use(this.P.mir, { ...W, uR: R }); gl.drawArrays(gl.TRIANGLES, 0, S.hull); this.use(this.P.mir, { ...W, uR: RM }); gl.drawArrays(gl.TRIANGLES, i0, n); this.crew.draw(this.poseNow, RM, (uR, uT) => this.use(this.P.mir, { ...W, uR, uT })); gl.bindTexture(gl.TEXTURE_2D, T.tex[0]); gl.generateMipmap(gl.TEXTURE_2D);
  }
  // Everything is drawn around the boat: she stays at the middle and the sea moves past. X is how far she has come.
  // Her speed this second, the wind over her, and the wind felt at the masthead (surge.js, gusts.js). way.v runs on from frame to frame; null starts her at her average speed.
  // Three directions. boat.deg: the course she means to make through the water. track: the way she goes this second, swinging about it (yaw.js). head: the way her bow points, turned toward the wind by her leeway (slip).
  // She moves along track; the picture, the compass and the wind felt aboard use head. Her sails are set for the course.
  get slip() { return this.boat.on && !this.boat.motor && this.field ? crab(this.B, this.boat.deg, this.field.windFrom) : 0; }
  get track() { return this.boat.on ? (this.boat.deg + this.steering.yaw * 180 / Math.PI + 360) % 360 : this.boat.deg; }
  get head() { return (this.track + this.slip + 360) % 360; }
  go(dt) {
    const B = this.boat, F = this.field, base = F.steady ?? F.wind, plan = (w) => planOf(this.B, w * 1.94384); this.gust = gustAt(F, ...(B.on ? this.X : this.floatPos), this.t); if (!B.on) { this.way = null; this.wake.clear(); return; }
    if (!this.way) this.way = { v: B.speed, goal: B.speed, push: 0, water: 0 }; if (!dt) return;
    const h = heading(B.deg), kites = [!!B.kite && flies(F, this.B, B.deg), this.kite], run = (way, X, t0, secs, S = null) => { const n = Math.ceil(secs / .1 - 1e-6), q = secs / n; for (let i = 0; i < n; i++) { const t = t0 + (i + 1) * q, air = gustAt(F, ...X, t); way = surge(way, F, ...X, t, q, this.B, { deg: B.deg, speed: B.speed, mean: base, from: F.windFrom, air, plans: [plan(Math.max(base, F.brace ?? 0)), plan(this.sails)], kites }); if (S) S = steer(S, F, ...X, t, q, this.B, { deg: B.deg, v: way.v, from: F.windFrom, mean: F.wind, air }); const d = S ? heading(B.deg + S.yaw * 180 / Math.PI) : h; X = [X[0] + d[0] * way.v * q, X[1] + d[1] * way.v * q]; } return [way, X, S]; };
    // Sent to meet a wave at a set place and time (manyseas.js). Waves carry her along, so different starts can end together: try starts along her track, then close in on the one that gets there.
    if (this.meet) { const { t, at } = this.meet, t0 = this.t - dt, X0 = this.X, from = (s) => [X0[0] + h[0] * s, X0[1] + h[1] * s], miss = (s) => { const [, e] = run(this.way, from(s), t0, t - t0); return (e[0] - at[0]) * h[0] + (e[1] - at[1]) * h[1]; }; this.meet = null;
      if (t > t0) { let a = null, best = [0, 1e9]; for (let k = 0; k <= 40; k++) { const s = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 3, m = miss(s); if (Math.abs(m) < Math.abs(best[1])) best = [s, m]; } for (const d of [-3, 3]) { const m = miss(best[0] + d); if (m * best[1] < 0) { a = [best[0] + d, m]; break; } }
        if (a) for (let k = 0; k < 9; k++) { const s = (a[0] + best[0]) / 2, m = miss(s); if (m * a[1] > 0) a = [s, m]; else best = [s, m]; } this.X = from(best[0]); } }
    const was = this.X; [this.way, this.X, this.steering] = run(this.way, was, this.t - dt, dt, this.steering); this.step = [this.X[0] - was[0], this.X[1] - was[1]]; this.wake.step(this.X, B.deg, B.speed, dt);
  }
  // What an instrument at the masthead reads: the wind with her speed, the current carrying her (drift, [east, south] m/s; the wind is over the ground) and the swing of the mast taken in, evened out over about half a second.
  masthead(P, dt) {
    const h = heading(this.track), m = [0, 1, 2].map((i) => P.R[3 + i] * this.B.mast + P.T[i]), w = this.top, v = w && dt > 0 && dt < .5 ? [0, 2].map((i) => (m[i] - w.m[i]) / dt) : [0, 0], a = felt(this.gust, this.head, [h[0] * this.way.v + v[0] + this.drift[0], h[1] * this.way.v + v[1] + this.drift[1]]), r = a.off * Math.PI / 180, q = [a.wind * Math.cos(r), a.wind * Math.sin(r)], k = w && dt ? Math.min(1, dt / .5) : w ? 0 : 1, s = w ? w.s.map((x, i) => x + (q[i] - x) * k) : q; this.top = { m: dt || !w ? m : w.m, s };
    this.air = { ...this.gust, felt: Math.hypot(...s), off: Math.atan2(s[1], s[0]) * 180 / Math.PI, v: this.way.v, down: P.pitch < 0, heel: P.heel };
  }
  spot(t = this.t) { if (!this.boat.on) return this.floatPos; const [a, b] = heading(this.boat.deg), d = this.boat.speed * (t - this.t); return [this.X[0] + a * d, this.X[1] + b * d]; }      // the place whose height is plotted, at time t
  bearing() { return this.cam && this.gaze ? Math.atan2(this.gaze[0], -this.gaze[2]) * 180 / Math.PI : (this.view === "helm" && this.boat.on ? this.head : this.yaw * 180 / Math.PI) + (this.yawOff || 0) * 180 / Math.PI; }
  get orbits() { return this.boat.on && !!VIEWS[this.view].back; }           // the camera swings round the boat, rather than turning on the spot
  // Dragging by dx, dy (radians of picture): what you touch follows the finger. Swinging round the boat, that is her near side, so the camera goes the other way.
  // free: the free camera (freecam.js). A film's camera takes over from it for a while, then hands back.
  get roams() { return !!this.free && this.cam === this.free.shot; }
  roam(f) { if (this.roams) this.cam = null; this.free = f; this.eyeY = null; if (f) this.cam = f.shot; }
  drag(dx, dy) { if (this.roams) return this.free.turn(-dx, dy); this.yawOff = (this.yawOff || 0) + (this.orbits ? dx : -dx); this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + dy)); }
  face(deg) { if (this.roams) { this.free.yaw = deg * Math.PI / 180; this.free.pitch = 0; return; } this.yawOff = 0; this.yawOff = (deg - this.bearing()) * Math.PI / 180; this.pitch = 0; }
  // Look at a bearing and height, degrees (0 is the horizon), whatever the view: turning the phone with real directions.
  look(deg, up) { if (this.roams) { this.free.yaw = deg * Math.PI / 180; this.free.pitch = up * Math.PI / 180; return; } if (deg !== null) this.yawOff = (this.yawOff || 0) + (((deg - this.bearing()) % 360 + 540) % 360 - 180) * Math.PI / 180; this.pitch = (up - VIEWS[this.view].pitch) * Math.PI / 180; }
  setBoat(o) { if (o.deg !== undefined && o.deg !== this.boat.deg || o.on !== undefined && o.on !== this.boat.on || o.speed !== undefined && Math.abs(o.speed - this.boat.speed) > 1) this.way = this.top = null; Object.assign(this.boat, o); this.eyeY = null; }
  pose() {                                                                  // her place and lean now: turning matrix, position
    const B = this.boat, r = ride(this.field, ...this.X, this.head, this.t, this.B, B.speed, B.deg), [hx, hz] = heading(this.head), p = Math.atan(r.pitch), tip = lean(B.deg, this.field.windFrom, this.field.wind, this.gust || { wind: this.field.wind }) * (this.kite ? 1.4 : 1), q = Math.atan(r.roll) + tip * Math.PI / 180, cp = Math.cos(p), f = [hx * cp, Math.sin(p), hz * cp], s0 = [-hz, 0, hx], u0 = [-hx * f[1], cp, -hz * f[1]], c = Math.cos(q), s = Math.sin(q);
    const side = s0.map((v, i) => v * c - u0[i] * s), up = u0.map((v, i) => v * c + s0[i] * s); return { R: [...side, ...up, -f[0], -f[1], -f[2]], T: [r.dx, r.y, r.dz], heel: tip, ...r };
  }
  // guest: something else to draw in the scene (whale.js), with what it needs from here
  get glsl() { return { COMMON, SKY }; } floating(x, z) { return floatAt(this.field, x, z, this.t); }
  get limit() { return this.lim; } set limit(q) { this.lim = Math.min(q, BREAKS); }
  setField(F, keep = false, quick = false) {                                                             // face the buoy, up-sea; foam share from the wind
    this.field = F; this.way = this.top = null; if (!keep) this.steering = { ...STILL }; ready(F); { const b = (F.windFrom + 180) * Math.PI / 180, S = streakCover(F.wind); this.streak = [Math.sin(b), -Math.cos(b), ...streakShape(S)]; } this.mean = usual(F); this.lit = usual({ long: [], chop: F.chop }, FINE); const sd = crowd(F), [sl, few] = lifted(F), share = Math.min(whitecaps(F.wind) * .30, .12);
    this.limit = Math.max(sd * upperTail(share), .02); const a = F.windFrom * Math.PI / 180; if (!keep) { this.X = [0, 0]; this.wake.clear(); if (this.at) this.at.X = [0, 0]; this.yaw = a; this.floatPos = [26 * Math.sin(a), -26 * Math.cos(a)]; this.yawOff = 0; this.sunAz = F.windFrom + 38; this.envDirty = true; } this.eyeY = null;
    if (F.limit) { this.limit = F.limit; const more = above(F.limit / sd) / Math.max(this.part ?? share, 1e-6); this.small = few ? 9 : Math.min(BREAKS, Math.max(sl * upperTail(Math.min(.2, (this.bit ?? share) * Math.min(5, Math.max(1, more)))), .02)); return; }                       // on a current: crests turn white where they did in still water, so a steeper sea shows more. The small breakers increase with the big ones, up to 5 times (our choice): a current steepens short waves so far that the same rule would whiten nearly half the sea
    const gl = this.gl, goal = Math.min(whitecaps(F.wind), .25), now = this.t; let part = share, bit = share; const set = () => { this.limit = Math.max(sd * upperTail(part), .02); this.small = few ? 9 : Math.min(BREAKS, Math.max(sl * upperTail(bit), .02)); }, nearer = (p, want, got) => Math.min(.2, Math.max(1e-6, p * Math.min(4, Math.max(.25, want / Math.max(got, 1e-6))) ** .9)); set(); if (!quick) this.aim = [0, 0];      // run a few seconds, measure the foam, correct, repeat
    for (let r = 0; r < (quick ? 0 : 4); r++) { for (const f of this.foam) { gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } this.brew(now);
      this.part = part; this.bit = bit; if (r === 3 || F.wind < 4) break; const [all, lit] = this.cover(), to = few ? 0 : SMALL; part = nearer(part, goal * (1 - to), all - lit); bit = nearer(bit, goal * to, lit); set(); }
  }
  // The wind and the heights of these same waves have changed a little: bring foam and streaks up to date without starting again. part: how much of the crest turns white, from setField() at about this wind.
  tune(part = this.part, bit = this.bit) { const F = this.field, b = (F.windFrom + 180) * Math.PI / 180; this.streak = [Math.sin(b), -Math.cos(b), ...streakShape(streakCover(F.wind))]; this.mean = usual(F); const [sl, few] = lifted(F); this.lit = usual({ long: [], chop: F.chop }, FINE); this.limit = Math.max(crowd(F) * upperTail(part), .02); this.small = few ? 9 : Math.min(BREAKS, Math.max(sl * upperTail(bit), .02)); }
  // Time passes with nothing drawn (a dark screen, a hidden page): she sails on, so the sound can follow her.
  unseen(dt) { if (!this.field) return; this.t += dt; this.go(dt); if (this.boat.on) { this.masthead(this.poseNow = this.pose(), dt); this.lively.step(this, this.poseNow, dt); } }
  // After a jump in time: a few seconds of waves, so the foam on the water belongs to this moment.
  // Whitecaps are followed on a square of water round the camera. It moves over the water in whole dots: moving by parts of a dot smeared the foam away, and a sailing boat's sea lost 40% of it.
  // aim: the camera, from the boat; square: the square's middle on the water, in dots; mid: the same from the boat, in metres. After a leap the square is filled afresh.
  around(eye) { const d = FOAM / this.foamN; this.aim = [eye[0], eye[2]]; if (Math.hypot(...this.aim.map((v, i) => this.X[i] + v - this.square[i] * d)) > 50) { const e = this.eyeY; this.settle(); this.eyeY = e; } }
  brew(now) { this.t = now - 6; for (let i = 0; i < 50; i++) { const dt = i < 10 ? .25 : .0875; this.t += dt; this.waves(dt, false); } this.t = now; }      // six seconds of waves; the later ones in short steps, or small breakers are missed
  settle() { const gl = this.gl, now = this.t; for (const f of this.foam) { gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } this.brew(now); this.eyeY = null; }
  // The share of the sea that looks white, and the part of it that small breakers left. Foam fainter than half doesn't show from above (docs/RESEARCH_LOG.md, 27 Dec 2026).
  cover() { const gl = this.gl, f = this.foam[0], n = f.w, a = new Float32Array(n * n * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, n, n, gl.RGBA, gl.FLOAT, a); let s = 0, l = 0; for (let i = 0; i < a.length; i += 4) { if (a[i] > .5) s++; if (a[i + 3] > .5) l++; } return [s / (n * n), l / (n * n)]; }
  // Where on earth this sea is, so the land stands where it would from there (islands.js). null: open sea, no land. From then on the boat's own way through the water moves her past them.
  setPlace(p, region = HAWAII) { this.at = p && { lat: p.lat, lon: p.lon, X: [...this.X] }; if (p) this.landed ??= loadLand(region).then((got) => { this.P.land = this.prog(LAND_VS, landFS(COMMON, SKY)); this.land = new Land(this.gl, region, got); if (region === HAWAII) this.lamps = new ShoreLights(this); this.onland?.(); }).catch(() => { this.landed = null; }); }
  coast(VP, eye, Lt) { const gl = this.gl, L = this.land, A = this.at; if (!L || !A) return; const at = [A.lat, A.lon, this.X[0] - A.X[0], this.X[1] - A.X[1]]; for (const q of L.parts) { this.use(this.P.land, { ...Lt, uVP: VP, uCam: eye, uAt: at, uBox: q.box, uPhoto: q.tex }); gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, 0); } gl.clear(gl.DEPTH_BUFFER_BIT);
    this.lamps?.draw(L.H, A, at[2], at[3], eye, this.t, VP, Lt.uNight * (1 - .9 * (this.squall?.rain || 0)), [this.canvas.width, this.canvas.height], this.size ? this.canvas.height / 720 : this.canvas.height / Math.max(1, this.canvas.clientHeight)); }
  setLight(k) { this.light = k; this.envDirty = true; this.onLight?.(k); }
  // The real sky for the chosen light, if there is one: "clock" is this.sky's own moment, "night" the middle of that night. Null: made up.
  real() { const S = this.sky; if (this.light === "clock") return S; if (this.light !== "night" || !S?.t) return null; if (this.darkOf !== S) { this.darkOf = S; const t = nightOf(S.t, S.la, S.lo); this.dark = t && light(t, S.la, S.lo, LIGHT); this.envDirty = true; } return this.dark; }
  // The sky by the clock goes on turning while the sea runs. A page sets this.sky for its moment (skyclock.js); this follows it second by second.
  heaven(dt) {
    const S = this.real(); if (!S?.t) return this.high = null; if (this.skyOf !== S) { this.skyOf = S; this.skyRun = 0; this.skyAt = this.skyEnv = 0; this.skyNow = S; this.high = null; } this.skyRun += dt;
    if (!this.high || Math.abs(this.skyRun - this.skyAt) >= 1) { const t = S.t + this.skyRun * 1000; if (this.skyRun) this.skyNow = light(t, S.la, S.lo, LIGHT); this.high = heavens(t, S.la, S.lo); this.skyAt = this.skyRun; if (Math.abs(this.skyRun - this.skyEnv) >= 30) { this.skyEnv = this.skyRun; this.envDirty = true; } }
    this.stars ??= new Stars(this, COMMON, DOMED + SKY);
  }
  setView(k) { this.roam(null); this.view = k; this.yawOff = 0; this.pitch = 0; this.zoom = 1; this.eyeY = null; }
  pack(list, n, om) { const o = new Float32Array(n * 4); list.forEach((w, i) => { const ph = (w.ph - (om ? om(w) : w.om) * this.t + w.kx * this.X[0] + w.kz * this.X[1]) % (2 * Math.PI); o.set([w.kx, w.kz, w.a, ph], i * 4); }); return o; }
  waves(dt, fine = true) {
    const F = this.field, short = (w) => Math.sqrt(9.80665 * w.k + 7.3e-5 * w.k ** 3); this.LW = this.pack(F.long, this.NL);
    this.pass(this.P.t64, this.tiles.chop, { W: this.pack(F.chop, 64), uL: TILE.chop, uK: F.long[0]?.k ?? 0 });
    if (fine) for (const k of ["ripple", "glint"]) this.pass(this.P.t48, this.tiles[k], { W: this.pack(F[k], 48, short), uL: TILE[k] });
    const d = FOAM / this.foamN, was = this.square; this.square = this.aim.map((v, i) => Math.round((this.X[i] + v) / d)); this.mid = this.square.map((v, i) => v * d - this.X[i]);
    const [a, b] = this.foam; this.pass(this.P.foam, b, { LW: this.LW, uN: F.long.length, uPrev: a.tex[0], uChop: this.tiles.chop.tex[0], uMean: [...this.mean.slice(0, 3), this.limit], uLim: this.limit, uLit: [...this.lit.slice(0, 3), this.small], uDt: dt, uLchop: TILE.chop, uMove: [...this.square.map((v, i) => (v - was[i]) * d), ...this.mid], uHull: this.boat.on ? [...heading(this.head), Math.min(.5, this.boat.speed * .13), this.B.length / 11.3] : [1, 0, 0, 1] }); this.foam = [b, a];
  }
  // A squall going over: { near, over, rain, wind (m/s), from (bearing) } or null. Only the wind she feels changes; the waves stay.
  setSquall(q) { const F = this.field; if (F) { F.steady ??= F.wind; F.wind = q ? q.wind : F.steady; } if (q || this.squall) this.envDirty = true; this.squall = q; }
  // Is the spinnaker up? Asked for (boat.kite), and the wind and course allow it. It comes down for a squall, with the reef.
  get kite() { const B = this.boat; return !!B.kite && B.on && !B.motor && !!this.field && !noKite(this.B, this.sails * 1.94384, windAngle(B.deg, this.field.windFrom)); }
  get sails() { return Math.max(this.squall?.brace ?? 0, this.field.brace ?? 0, this.field.wind); }      // the wind she is reefed for, m/s. brace on the sea itself: sails chosen for its gusts, with a speed to match (crossing.js)
  rain(kind, inv) { const gl = this.gl, q = this.squall; if (!q?.rain) return; gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); this.use(this.P.rain, { ...this.lightNow, uInv: inv, uRain: [q.rain, kind, .22, this.t % 600], uPx: [this.canvas.width, this.canvas.height] }); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
  spray(VP, eye) { const gl = this.gl, F = this.field, much = Math.min(1, Math.max(0, (F.wind * 1.94384 - 25) / 20)); if (!much) return; const b = (F.windFrom + 180) * Math.PI / 180;
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); this.use(this.P.spray, { ...this.lightNow, LW: this.LW, uN: F.long.length, uVP: VP, uCam: eye, uFoam: this.foam[0].tex[0], uFc: this.mid, uDisp: this.tiles.chop.tex[1], uNoise: this.noise.tex[0], uLchop: TILE.chop, uTime: this.t % 3600, uPx: this.canvas.height * this.lens, uWind: [Math.sin(b), -Math.cos(b), F.wind, much ** .6], uOff: [this.X[0] % 6417, this.X[1] % 6417, 0, 0] });
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.POINTS, 0, SPRAY * SPRAY); gl.depthMask(true); gl.disable(gl.BLEND); }
  lightU(calm) { const S = this.real(), own = S && (this.high ? this.skyNow : S), H = own && this.high, L = own || LIGHT[this.light] || LIGHT.day, q = this.squall, sq = (q?.from ?? 0) * Math.PI / 180, shut = q ? 1 - .9 * q.over : 1, e = own ? own.el * Math.PI / 180 : (this.light === "day" && this.sunEl || L.el) * Math.PI / 180, a = (own ? own.az : this.sunAz) * Math.PI / 180, dull = q ? 1 - .45 * q.over : 1, fl = !calm && q?.flash, glow = [.7, .8, 1].map((v) => v * .22 * (fl?.v ?? 0)); return { ...(this.cine ? this.cine.uniforms() : { uCine: 0, uDomeA: this.noise.tex[0], uDomeB: this.noise.tex[0], uCS: this.noise.tex[0], uCSo: [0, 0], uDomeK: 0 }), uFl: [sq + (fl?.off ?? 0) * Math.PI / 180, fl?.v ?? 0, Math.min(.5, 700 / 1852 / (fl?.nm ?? 9)), (fl?.n ?? 0) * 5.3], uSq: [Math.sin(sq), -Math.cos(sq), q?.near ?? 0, q?.over ?? 0], uSun: norm([Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)]), uSunCol: L.col.map((c) => c * shut), uZen: L.zen.map((c, i) => c * dull + glow[i]), uHor: L.hor.map((c, i, a) => dull * (c + (.3 * a[0] + .6 * a[1] + .1 * a[2] - c) * (q ? .7 * q.over : 0)) + glow[i]), uCloud: L.cloud, uNight: L.night, uCover: L.cover, uTime: 0, uFall: L.fall || 3.6, uDeep: L.deep, uScat: L.scat, uTrue: H ? 1 : 0, uMoon: H ? [...H.moon, H.moon[1] > -.01 ? H.size : 0] : [0, 1, 0, 0], uSunD: H ? [...H.sun, H.sun[1] > -.01 ? .00465 : 0] : [0, 1, 0, 0], uMoonS: H ? H.sunTrue : [0, 1, 0], uMoonL: H ? [(.34 + 2.2 * L.night) * (.6 + .4 * H.lit), .022 * (1 - H.lit) * L.night ** 2] : [0, 0] }; }
  // The Cinematic switch, on or off (cine.js).
  // The first time, it is made ready a little each frame while the plain picture goes on, then takes over. now: all at once, for a caller that can't wait.
  setCine(on, now) { this.arming = null; if (on && !this.film) { this.arming = Cine.making(this); if (now) while (this.arming) this.arm(); return; } if (on) this.film.fresh = true; else this.film?.drop(); this.cine = on ? this.film : null; this.envDirty = true; }
  arm() { let q; try { q = this.arming.next(); } catch (e) { this.arming = null; if (!this.onNoCine) throw e; return this.onNoCine(e); } if (q.done) { this.film = q.value; this.setCine(true); } }
  frame(dt) { if (!this.field) return; if (this.arming) this.arm(); this.scene(dt); if (this.cine) this.cine.end(dt, this.lightNow, this.t); }
  scene(dt) {                                                               // advance by dt seconds and draw
    const gl = this.gl, c = this.canvas, F = this.field; if (!F) return; this.t += dt; const B = this.boat; this.step = [0, 0]; this.go(dt);
    // this.size is set while filming
    const px = Math.min(devicePixelRatio || 1, 2) * this.scale / 2, [w, h] = this.size || [Math.max(2, Math.round(c.clientWidth * px)), Math.max(2, Math.round(c.clientHeight * px))]; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.waves(dt); this.heaven(dt); if (this.cine) { const b = (F.windFrom + 180) * Math.PI / 180, r = F.wind * 1.2 * dt; if (this.cine.clouds(this.lightU(true), [this.step[0] - Math.sin(b) * r, this.step[1] + Math.cos(b) * r], dt)) this.envDirty = true; } const Lt = this.lightNow = this.lightU(); if (this.envDirty) { this.pass(this.P.env, this.env, Lt); this.envDirty = false; } this.step = [0, 0];
    const V = VIEWS[this.view], P = B.on ? this.pose() : null, helm = V.helm && P, ya = this.bearing() * Math.PI / 180, back = P && V.back || 0, ex = -Math.sin(ya) * back, ez = Math.cos(ya) * back; let eye; this.poseNow = P; if (P) { this.masthead(P, dt); this.lively.step(this, P, dt); } else this.air = null;
    const helmsman = () => { const [e0, e1, e2] = this.B.eye, q = [windAngle(B.deg, F.windFrom) >= 0 ? e0 : -e0, e1, e2], R = P.R; return [0, 1, 2].map((i) => R[i] * q[0] + R[3 + i] * q[1] + R[6 + i] * q[2] + P.T[i]); };      // at the helm, on the windward side
    const shot = this.cam?.({ seat: P && helmsman() });                      // a flight (flight.js): it says where the camera is, and is kept out of the water here
    if (shot) { eye = shot.eye; eye[1] = clear(eye[1], floatAt(F, this.X[0] + eye[0], this.X[1] + eye[2], this.t).y); this.eyeY = null; }
    else if (helm) eye = helmsman();
    else { const here = floatAt(F, this.X[0] + ex, this.X[1] + ez, this.t), want = (this.eyeUp ?? V.h) + V.ride * here.y; this.eyeY = this.eyeY === null || !V.ride ? want : this.eyeY + (want - this.eyeY) * Math.min(1, dt * 5); eye = [V.ride ? here.x - this.X[0] : ex, this.eyeY, V.ride ? here.z - this.X[1] : ez]; }
    const pi = Math.max(-1.45, Math.min(this.upto ?? 1.2, V.pitch * Math.PI / 180 + this.pitch)), f = shot ? norm(shot.look.map((v, i) => v - eye[i])) : [Math.sin(ya) * Math.cos(pi), Math.sin(pi), -Math.cos(ya) * Math.cos(pi)]; this.gaze = [...f]; Lt.uGlare = this.cine ? Math.max(0, f[0] * Lt.uSun[0] + f[1] * Lt.uSun[1] + f[2] * Lt.uSun[2]) ** 3 : 0; if (this.cine && !shot && !this.life && !this.steady) { const [a, b] = sway(this.t).map((v) => v * Math.PI / 180), n = norm([f[0] - f[2] * a, f[1] + b, f[2] + f[0] * a]); f.splice(0, 3, ...n); } this.around(eye);
    const asp = w / h, fov = (shot?.fov || !this.size && this.life || Math.min(100, V.fov * (asp < 1 ? 1.15 : 1) / this.zoom)) * Math.PI / 180, pr = persp(fov, asp, .25, 60000), lean = shot && !this.roams ? 0 : (this.lean || 0) + (this.cine && !shot && !this.life && !this.steady ? sway(this.t)[2] * Math.PI / 180 : 0), _ = this.lens = .5 / Math.tan(fov / 2), vm = look(eye, f, lean), VP = mul(pr, vm), VR = mul(pr, look([0, 0, 0], f, lean)); this.VP = VP; this.eye = eye; this.fov = fov * 180 / Math.PI;
    const S = this.yard, k = sailSet(B.deg, F.windFrom), [i0, n] = k < 0 ? S.bare : this.kite ? S.kites[kiteSet(B.deg, F.windFrom, this.B.kite)] : S.plans[planOf(this.B, this.sails * 1.94384)][k], m = windAngle(B.deg, F.windFrom) < 0 ? -1 : 1, RM = P && P.R.map((v, i) => i < 3 ? v * m : v); if (P) this.crew.step(P, m, this.steering.helm, dt, !helm && Math.hypot(...helmsman().map((v, i) => v - eye[i])) > 1); if (P || !this.shadow) this.shade(P || { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], T: [0, 0, 0] }, Lt.uSun, S, i0, n, RM || [1, 0, 0, 0, 1, 0, 0, 0, 1]);      // sails are mirrored for wind from port
    const paint = PAINT[this.kind], U = P && { ...Lt, uVP: VP, uT: P.T, uCam: eye, uPix: 1 / (h * this.lens), uFlap: this.lively.flap, uFlapJ: this.lively.flapJib, uPnt: [...paint.sides, ...paint.boot, ...paint.bottom, ...paint.cove], uLine: paint.line, uCove: paint.at, uCanvas: paint.canvas, uSVP: this.shadow.vp, uShade: this.shadow.t, uShOn: 1, uShPx: 1 / (this.low ? 1024 : 2048), uWet: this.cine ? this.lively.wet : 0 }; if (P) this.mirror(VP, eye, P.T[1], U, S, i0, n, P.R, RM);
    if (this.cine) this.cine.begin(w, h); else gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.depthMask(false); this.use(this.P.sky, { ...Lt, uInv: inv(VR), uPixA: fov / h }); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); if (this.high) this.stars.draw(this.high, Lt, VR, w, h, this.size ? h / 720 : h / Math.max(1, c.clientHeight)); gl.depthMask(true); this.coast(mul(persp(fov, asp, 60, 400000), vm), eye, Lt);
    this.use(this.P.sea, { ...Lt, ...this.wake.uniforms(this), ...this.lively.wash.uniforms(this), LW: this.LW, uN: F.long.length, uVP: VP, uCam: eye, uDisp: this.tiles.chop.tex[1], uLchop: TILE.chop, uFc: this.mid, uEnv: this.env.tex[0], uChopS: this.tiles.chop.tex[0], uRip: this.tiles.ripple.tex[0], uRipD: this.tiles.ripple.tex[1], uMss: [slope2(F.ripple) + slope2(F.glint), slope2(F.chop)], uGli: this.tiles.glint.tex[0], uFoam: this.foam[0].tex[0], uNoise: this.noise.tex[0], uL: [TILE.chop, TILE.ripple, TILE.glint, 0], uHs: Math.max(F.hs, .5), uLim: this.limit, uLit: [...this.lit.slice(0, 3), this.small], uOff: [this.X[0] % 6417, this.X[1] % 6417, Math.min(.8, Math.max(.25, .25 + .55 * (F.wind - 10) / 8)), 0], uStk: this.streak, uMean: [...this.mean.slice(0, 3), this.limit], uRoll: [this.X[0] % 6417, this.X[1] % 6417, this.t % 1300, 0], uBoat: P ? 1 : 0, uBR: P ? P.R : [1, 0, 0, 0, 1, 0, 0, 0, 1], uBT: P ? P.T : [0, 0, 0], uHT: this.HT.T, uHL: this.HT.L, uHX: this.HT.X, uSVP: this.shadow.vp, uShade: this.shadow.t, uMir: this.mir.tex[0], uMirH: [P ? P.T[1] : 0, 1.6 * this.mir.h * this.lens] });
    gl.bindVertexArray(this.vao); for (const [a, n] of seen(vm, Math.tan(fov / 2) * asp, Math.tan(fov / 2))) gl.drawElements(gl.TRIANGLES, n * this.slice + (a ? 0 : this.near), gl.UNSIGNED_INT, a ? 4 * (this.near + a * this.slice) : 0); const iv = this.squall && inv(VR); this.rain(0, iv);
    if (P) {
      gl.bindVertexArray(this.yvao); this.use(this.P.obj, { ...U, uR: P.R }); gl.drawArrays(gl.TRIANGLES, 0, S.hull); this.use(this.P.obj, { ...U, uR: RM }); gl.drawArrays(gl.TRIANGLES, i0, n); this.crew.draw(P, RM, (uR, uT) => this.use(this.P.obj, { ...U, uR, uT })); this.lively.draw(this, VP, eye); this.guest?.draw(this, VP, eye, dt); this.spray(VP, eye); this.rain(1, iv); return; }
    const b = floatAt(F, ...this.floatPos, this.t); const up = norm([-b.sx, 1, -b.sz]), x = norm([up[1], -up[0], 0]), z = [x[1] * up[2] - x[2] * up[1], x[2] * up[0] - x[0] * up[2], x[0] * up[1] - x[1] * up[0]];
    this.use(this.P.obj, { ...Lt, uVP: VP, uR: [...x, ...up, ...z], uT: [b.x - this.X[0], b.y, b.z - this.X[1]], uCam: eye, uShade: this.shadow.t, uShOn: 0 }); gl.bindVertexArray(this.bvao); gl.drawArrays(gl.TRIANGLES, 0, this.bn); this.guest?.draw(this, VP, eye, dt); this.spray(VP, eye); this.rain(1, iv);
  }
}
// Share of the sea covered by whitecaps against wind (m/s), from photographs: Callaghan and others 2008.
export const whitecaps = (u) => percent(u) / 100;
// Foam streaks cover this many times the whitecap area: Ross and Cardone 1972 (NASA), above 9 m/s, from aerial photographs at 10 to 25 m/s.
export const streakCover = (u) => u <= 9.05 ? 0 : (.22 * Math.min(u, 25) - 1.99) * whitecaps(u);
// How much of the sea has streaks and how wide they are, so the lines drawn cover that share. Fitted to the pattern itself, seen from above (docs/RESEARCH_LOG.md, 26 Dec 2026). Tops out near 5.6%, about 33 kt: wider lines looked unlike the photos.
export const streakShape = (share) => { if (share <= 0) return [0, .1]; const g = Math.min(1, .4 + 9 * share + .1 * Math.min(1, share / .005)); return [g, Math.min(.32, Math.max(.05, 100 * share / Math.max(1, 25.6 * g - 9)))]; };
// Past this a crest always breaks, whatever the wind: a steady wave can't be steeper than about 1 in 7 (a k = 0.44).
export const BREAKS = .44;
// The sea's usual breaker: direction (x, z) and wavenumber, weighted by how much each wave adds to the crowding.
export const usual = (F, blur) => { let x = 0, z = 0, k = 0, W = 0; for (const [L, chop] of [[F.long, 0], [F.chop, 1]]) for (const w of L) { const e = (w.a * w.k * (chop ? counts(w, blur) : 1)) ** 2; x += e * w.kx / w.k; z += e * w.kz / w.k; k += e * w.k; W += e; } const l = Math.hypot(x, z) || 1; return [x / l, z / l, W ? k / W : .1, 0]; };
// How crowded a crest must be to turn white, so that this share of the sea does.
export const foamLimit = (F, share) => Math.min(BREAKS, Math.max(crowd(F) * upperTail(share), .02));
const crowd = (F, blur) => Math.sqrt(F.long.reduce((s, w) => s + (w.a * w.k) ** 2 / 2, 0) + F.chop.reduce((s, w) => s + (w.a * w.k * counts(w, blur)) ** 2 / 2, 0));      // the usual size of the crowding that decides where crests break
// The same for the small breakers, and whether the sea has too few short waves to make any.
const lifted = (F) => { const s = crowd({ long: [], chop: F.chop }, FINE); return [Math.hypot(s, LIFT * crowd({ long: F.long, chop: [] })), s < .01]; };
// The share of a normal spread lying past z, and the other way about.
function above(z) { const t = 1 / (1 + .2316419 * Math.abs(z)), p = Math.exp(-z * z / 2) * .39894228 * t * (.31938153 + t * (-.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return z < 0 ? 1 - p : p; }
function upperTail(p) { p = Math.max(p, 1e-6); const t = Math.sqrt(-2 * Math.log(p)); return t - (2.515517 + .802853 * t + .010328 * t * t) / (1 + 1.432788 * t + .189269 * t * t + .001308 * t ** 3); }
const persp = (f, a, n, r) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]; };
// Which slices of the sea are in view, as runs of [first, how many]. The first run starts at 0 so that the close rings go with it. m: the camera (from look()); tx, ty: half its width and height, as tangents.
export function seen(m, tx, ty) {
  const r = [m[0], m[4], m[8]], u = [m[1], m[5], m[9]], f = [-m[2], -m[6], -m[10]], all = [[0, SLICES]]; if (Math.abs(r[1] / f[1]) < tx * 1.1 && Math.abs(u[1] / f[1]) < ty * 1.1) return all;      // straight up or down is in view, so every direction is
  const az = (x, y) => Math.atan2(f[2] + r[2] * x + u[2] * y, f[0] + r[0] * x + u[0] * y), a0 = az(0, 0), off = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, y]) => { const d = az(x * tx, y * ty) - a0; return Math.atan2(Math.sin(d), Math.cos(d)); }), w = 2 * Math.PI / SLICES, a = Math.floor((a0 + Math.min(...off) - .35) / w), b = Math.floor((a0 + Math.max(...off) + .35) / w), n = b - a + 1; if (n >= SLICES) return all;      // .35: waves move the water up to about 5 m sideways, and the slices start at 15 m
  const s = (a % SLICES + SLICES) % SLICES, over = s + n - SLICES; return over > 0 ? [[0, over], [s, SLICES - s]] : s ? [[0, 0], [s, n]] : [[0, n]];
}
function look(e, f, lean = 0) { const r0 = norm([-f[2], 0, f[0]]), u0 = [r0[1] * f[2] - r0[2] * f[1], r0[2] * f[0] - r0[0] * f[2], r0[0] * f[1] - r0[1] * f[0]], c = Math.cos(lean), s = Math.sin(lean), r = r0.map((v, i) => v * c - u0[i] * s), u = u0.map((v, i) => v * c + r0[i] * s), d = (a) => -(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]); return [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, d(r), d(u), -d(f), 1]; }
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
function inv(m) { const M = Array.from({ length: 4 }, (_, r) => [0, 1, 2, 3].map((c) => m[c * 4 + r]).concat([0, 1, 2, 3].map((c) => +(c === r)))); for (let i = 0; i < 4; i++) { let p = i; for (let r = i + 1; r < 4; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; const d = M[i][i]; M[i] = M[i].map((x) => x / d); for (let r = 0; r < 4; r++) if (r !== i) { const q = M[r][i]; M[r] = M[r].map((x, c) => x - q * M[i][c]); } } const o = []; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o.push(M[r][4 + c]); return o; }
