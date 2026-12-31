// Yantra Nalicht · GLSL Pack C
// Three WebGL2 worlds, thirty editions:
//   opart-strata    after @eko3316    posters, corridors and dots that swallow each other
//   spectral-salvo  after @tuukzs     w = (a + ib) log z, fired in every colour
//   halftone-iris   after @dlsputed   an eye that dissolves into the signs it is printed with
//
// Shared laws
//   Clock     T = .47 * uTime + uPanini.z. Flow and audio only steer bounded amplitudes.
//   Graphic   strata and iris work in display-linear colour and pass through ink() once.
//   Light     salvo writes scene-linear light, capped at 2.2.
//   Paper     final luminance stays at or below .84, under the bloom threshold.
//   Nyquist   anything finer than a pixel fades to its mean colour.
//   Footprint derivatives are taken once, at the top of main(), on continuous coordinates.

const V = (index, id, name, subtitle, params, v, p, s, a) => ({
  index, id, name, subtitle, params,
  colors: { void: v, primary: p, secondary: s, accent: a },
});

// =========================================================================
// Shared GLSL
// =========================================================================
const HEAD = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 color;
uniform vec2 uSize;
uniform float uTime, uDensity, uFlow, uResonance, uLight, uPaletteMix;
uniform vec4 uCam, uCam4DExtra, uK0, uK1, uAudio, uPulse, uInstA, uInstB, uInstPhase, uPointer, uPointerVel, uRift, uRiftMeta, uNeural, uNeuralExtra, uPanini;
uniform vec4 uVar0, uVar1;
uniform vec3 uColVoid, uColPrimary, uColSecondary, uColAccent;
uniform vec3 uVarVoid, uVarPrimary, uVarSecondary, uVarAccent;
#define TAU 6.28318530718
#define PI 3.14159265359

float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
// Musical envelopes: x bass, y snare, z air, w drop. They scale bounded amplitudes only,
// never a clock, a phase that grows with time, a hash or a count. main fills gHit once.
vec4 pulse(){return clamp(uPulse,0.,1.5);}
vec4 instA(){return clamp(uInstA,0.,1.2);}
vec4 instB(){return vec4(clamp(uInstB.xy,0.,1.2),clamp(uInstB.z,0.,1.),clamp(uInstB.w,0.,1.2));}
vec4 gHit,gIA,gIB;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float maxc(vec3 c){return max(c.r,max(c.g,c.b));}
float minc(vec3 c){return min(c.r,min(c.g,c.b));}
vec2 cmul(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
// atan(0,0) is undefined, so the centre gets a definite direction.
float ang(vec2 v){return atan(v.y,abs(v.x)+abs(v.y)<1e-7?1e-7:v.x);}

uvec3 pcg(uvec3 v){
  v=v*1664525u+1013904223u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  return v;
}
// Upper 24 bits, so the result is always strictly below one.
vec3 h3(int a,int b,int c){return vec3(pcg(uvec3(ivec3(a,b,c)))>>8u)/16777216.;}

// Floored integer division and modulo, correct for negative values.
int floorDiv(int i,int n){
  int m=max(n,1);
  int q=int(floor(float(i)/float(m)));
  int r=i-m*q;
  if(r<0)q-=1;
  if(r>=m)q+=1;
  return q;
}
int wrapi(int i,int n){int m=max(n,1);return i-m*floorDiv(i,m);}

float vnoise(vec2 x,int s){
  vec2 i=floor(x),f=x-i;
  f=f*f*(3.-2.*f);
  ivec2 k=ivec2(i);
  float a=h3(k.x,k.y,s).x,b=h3(k.x+1,k.y,s).x;
  float c=h3(k.x,k.y+1,s).x,d=h3(k.x+1,k.y+1,s).x;
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}

float fillAA(float d,float px){return sat(.5-d/max(px,1e-6));}
// Difference of two edge ramps: a line thinner than a pixel gets fainter, never broken.
float lineAA(float d,float w,float px){
  float q=max(px,1e-6);
  return sat(.5+(d+w)/q)-sat(.5+(d-w)/q);
}
float foot(vec2 q){return max(.5*(length(dFdx(q))+length(dFdy(q))),1e-6);}
// Dimensional click-rift coordinate warp. Strictly identity when power <= 0.001.
vec2 riftWarp(vec2 p,vec2 riftP,float shockR,float tear,float power,float seed){
  if(power<=.001)return p;
  vec2 d=p-riftP;
  float r=length(d);
  vec2 dir=d/max(r,1e-4);
  float sgn=mod(floor(seed),2.)<.5?1.:-1.;
  float ring=exp(-14.*(r-shockR)*(r-shockR));
  float core=exp(-r*r/max(.06+.18*tear,.04));
  float swirl=sgn*power*(1.25*tear*core+.58*ring)*exp(-.40*r);
  float ripple=power*sin(18.*(r-shockR))*(.09*ring+.035*tear*core);
  float pull=-power*.15*tear*core*(1.-smoothstep(0.,.95,r));
  return riftP+rot(swirl)*d+dir*(ripple+pull);
}

// Exact inverse of the ACES curve in the composite. Input is display-linear.
vec3 ink(vec3 y){
  y=clamp(y,0.,.80);
  vec3 a=2.51-2.43*y,b=.59*y-.03;
  return (b+sqrt(max(b*b+.56*a*y,vec3(0.))))/(2.*a);
}
// Shoulder on the brightest channel: bright swatches keep their channel ratios.
vec3 gamut(vec3 c){
  c=max(c,vec3(0.));
  float m=maxc(c);
  if(m<=.74)return c;
  return c*((.74+.06*(1.-exp(-(m-.74)/.06)))/m);
}
vec3 swatch(vec3 a,vec3 b){return mix(gamut(a),gamut(b),sat(uPaletteMix));}
// Last step of a graphic world. The paper cap comes after grain and light.
vec3 press(vec3 y){
  vec3 c=ink(gamut(y));
  return c*min(1.,.8398/max(maxc(c),1e-4));
}
float paperGrain(){
  ivec2 g=ivec2(floor(uv*uSize));
  float fine=h3(g.x,g.y,901).x-.5;
  float fibre=vnoise(uv*uSize*vec2(.035,.35),902)-.5;
  return .026*fine+.016*fibre;
}

// The work as a panel in space. h is the height of a layer, k the amount of tilt.
vec2 card(vec2 p,float h,float k){
  float D=3.2;
  vec3 o=vec3(0.,0.,D*max(uCam.z,.5)/2.65),r=vec3(p/D,-1.);
  mat2 X=rot(-.30*k*clamp(uCam.y-.12,-1.,1.)),Y=rot(.38*k*sin(uCam.x));
  o.yz=X*o.yz;r.yz=X*r.yz;
  o.xz=Y*o.xz;r.xz=Y*r.xz;
  return (o+r*((h-o.z)/min(r.z,-.08))).xy;
}
`;

// =========================================================================
// 9. OPART STRATA
// =========================================================================
// p0 corridor centres, p1 stripe frequency, p2 dot scale, p3 curtain cover,
// p4 ring share, p5 wedge share, p6 handmade wobble,
// p7 interplay (0 cut, 1 squeegee, 2 checker tunnel, 3 isometric cubes, 4 wet street)
const OPART = HEAD + `
vec3 K[9];
vec3 gMean,gGround,gDotMean;
vec2 gTear;
float gKick,gRes,gBlack,gWhite,gHand,gMono,gChip,gSway;
// One gallery lamp, above and to the left: every sheet throws its shadow this way.
const vec2 CAST=vec2(.62,-.78);

vec3 stripeInk(int i,int per,int s){
  vec3 h=h3(wrapi(i,per),s,3);
  vec3 c=K[2+clamp(int(h.y*7.),0,6)];
  if(h.x<gBlack)c=K[0];
  else if(h.x<gWhite)c=K[1];
  return mix(c,K[4],gKick*step(.90,h.z));
}
float bound(int i,int io,int per,int s){
  return float(i)+.66*(h3(wrapi(i+io,per),s,11).x-.5);
}
// Irregular stripes, some of which carry thinner lines of their own.
// w is the pixel footprint in stripe units, io an integer offset for endless travel.
vec3 stripes(float v,float w,int io,int per,int s){
  w=max(w,1e-4);
  float haze=smoothstep(.45,1.3,w);
  if(haze>=1.)return gMean;
  int i=int(floor(v));
  float b0=bound(i,io,per,s),b1=bound(i+1,io,per,s);
  if(v<b0){i-=1;b1=b0;b0=bound(i,io,per,s);}
  else if(v>=b1){i+=1;b0=b1;b1=bound(i+1,io,per,s);}
  float lo=v-b0,hi=b1-v,wd=max(b1-b0,.05);
  int idx=i+io;
  bool oddRow=(idx&1)!=0;
  vec3 c=stripeInk(idx,per,s);
  vec3 h=h3(wrapi(idx,per),s,5);
  if(h.x<.46){
    float n=h.y<.55?1.:3.;
    float subShift=oddRow?.36*gIA.w*sin(uInstPhase.y+2.4*(gIB.z-.45)+h.y*TAU):.24*gIA.y*sin(uInstPhase.x+h.z*TAU);
    float subW=(.17+(oddRow?.045*gIA.w:.065*gIA.y*(.5+.5*cos(uInstPhase.x))))/n;
    float f=abs(fract(lo/wd*n+subShift)-.5)/n;
    vec3 thin=h.z<.45?K[0]:stripeInk(idx+7,per,s);
    if(oddRow)thin=mix(thin,gIB.z>.5?K[4]:K[3],.38*sat(gIA.w));
    c=mix(c,thin,lineAA(f,subW,w/wd));
  }
  float edgeD=min(lo,hi);
  vec3 nb=stripeInk(lo<hi?idx-1:idx+1,per,s);
  c=mix(nb,c,sat(.5+edgeD/w));
  float edgeVis=1.-smoothstep(.28,.85,w);
  float edgeShim=(.5+.5*sin(18.*v+2.3*uInstPhase.w))*gIB.x+.85*gIA.z;
  c=mix(c,mix(K[1],K[4],.42),sat(.52*edgeShim)*lineAA(edgeD,.032*wd+.45*w,w)*edgeVis);
  c=mix(gMean,c,gRes);
  return mix(c,gMean,haze);
}

// Square wave of period two with a filtered edge at every integer.
float sqw(float x,float w){
  float d=.5-abs(fract(x)-.5);
  float s=fract(x*.5)<.5?1.:-1.;
  return s*sat(2.*d/max(w,1e-4))*(1.-smoothstep(.6,1.4,w));
}

// The slow curtain that decides which dots exist.
float curtain(vec2 x,float T){
  vec2 y=x*1.15+gTear;
  y+=.52*vec2(sin(y.y*1.7+.21*T),sin(y.x*1.35-.17*T+1.9));
  float a=sin(y.x*1.55+.11*T+.6)*sin(y.y*1.35-.7);
  a+=.42*sin(y.x*2.7+y.y*2.1-.16*T);
  a+=.16*sin(y.x*5.3-y.y*4.1+.23*T);
  return a*gSway;
}
vec3 dotInk(float h){
  if(gMono>.5)return h<.74?K[2]:(h<.95?K[3]:K[4]);
  if(h<.07)return K[0];
  return K[2+clamp(int((h-.07)/.93*7.),0,6)];
}
// A pale stone chip: five half planes, each with its own reach.
float chipD(vec2 l,vec3 h,float R){
  float a=h.x*TAU,d=-1e3;
  for(int i=0;i<5;i++){
    float f=float(i);
    d=max(d,dot(l,vec2(cos(a),sin(a)))-R*(.62+.40*fract(h.y*7.3+f*.618)));
    a+=TAU/5.*(.86+.28*fract(h.z*5.1+f*.37));
  }
  return d;
}
// Dots on a log-polar lattice. The map is conformal, so dots stay round, grow toward
// the viewer and travel outward for ever without an octave reset.
// lift is the height of the curtain above the sheet it shades.
void dots(inout vec3 col,vec2 q,vec2 ctr,float px,float sp,float speed,float T,int s,float th,float swell,float lift,float voice){
  vec2 z=q-ctr;
  float r=max(length(z),.01);
  float n=floor(TAU/clamp(sp,.02,.60)+.5),k=n/TAU;
  // The lattice ends while its marks can still be told apart. Inside shut the stripes
  // carry on untouched. The infinity room closes on a black pupil instead.
  float shut=max(px*k/.26,mix(.055,.085,gMono)),wide=shut*mix(1.9,1.3,gMono);
  if(gMono>.5)col=gGround;
  float here=curtain(q,T)-th;
  if(here<-(.30+3.5*r/k))return;
  if(gMono<.5){
    vec2 off=lift*(1.+.65*gIB.y)*CAST;
    float thrown=smoothstep(-.06,.10,curtain(q-off,T)-th)*smoothstep(shut,wide,length(z-off));
    col*=1.-.32*thrown*smoothstep(-.30,-.12,here);
  }
  if(r<.85*shut)return;
  int per=int(n);
  float sh=speed*T*k/.866,ish=floor(sh),fsh=sh-ish;
  int ii=int(ish);
  // Subtle depth-tunnel helical flow: front layer rides melody, deep layer rides bassline.
  float zSpin=(.16*sin(.19*T+float(s))+(voice>.5?.20*gIA.w*sin(uInstPhase.y+2.2*(gIB.z-.45)):-.16*gIA.y*sin(uInstPhase.x)))*log(r);
  vec2 g=vec2(log(r)*k/.866-fsh,(ang(z)+zSpin)*k);
  float pg=px*k/r,far=smoothstep(.28,.70,pg);
  vec3 under=col,dc=vec3(0.);
  float back=0.,da=0.,rim=1e3;
  if(far<1.){
    // Cull before reconstructing the world centre and sampling the curtain.
    // Round marks fit inside the backing disc. Chips need extra corner room.
    float reach=gChip>.5?1.06+.70*pg:.76+.5*pg;
    int r0=int(floor(g.x));
    for(int j=-1;j<=1;j++){
      int row=r0+j,tr=row-ii;
      if(abs(g.x-float(row)-.5)*.866>reach+.104)continue;
      float off=.5*float(tr&1);
      int c0=int(floor(g.y+off));
      for(int i=-1;i<=1;i++){
        // ang spans half a turn either side of zero, so one wrap suffices.
        int cl=c0+i,cw=wrapi(cl,per);
        if(abs(g.y+off-float(cl)-.5)>reach+.12)continue;
        vec3 h=h3(cw,tr,s);
        vec2 c=vec2(float(row)+.5+(h.x-.5)*.24,float(cl)+.5-off+(h.y-.5)*.24);
        vec2 l=(g-c)*vec2(.866,1.);
        float l2=dot(l,l);
        if(l2>reach*reach)continue;
        float rr=exp((c.x+fsh)*.866/k),th0=c.y/k-zSpin;
        vec2 wc=ctr+rr*vec2(cos(th0),sin(th0));
        // The mask is read at the centre of the dot: it is there, or it is not.
        float grow=smoothstep(0.,.10,curtain(wc,T)-th)*smoothstep(shut,wide,rr);
        if(grow>0.){
          float len=sqrt(l2);
          rim=min(rim,len-.76*grow);
          back=max(back,fillAA(len-.76*grow,pg));
          float vSwell=voice>.5?1.+.13*gIA.w*sin(3.*th0-uInstPhase.y+2.2*(gIB.z-.45)):1.+.15*gIA.y*sin(2.4*log(max(rr,1e-3))-uInstPhase.x);
          vSwell=mix(1.,vSwell,1.-.75*gChip);
          float R=(.385+.085*h.z)*grow*min(swell*vSwell,1.25);
          // Bound the hand wobble and the furthest pentagon corner before chipD.
          float outer=R*(1.+.114*gHand);
          float edge=gChip>.5?1.43*outer*(.55+.75*h.z)+.70*pg:1.04*outer+.5*pg;
          if(len>edge)continue;
          vec3 e=h3(cw,tr,s+77);
          R*=mix(1.,.34+.70*abs(cos(4.*th0+.09*T)),gMono);
          l2=max(l2,1e-6);
          float two=(l.x*l.x-l.y*l.y)/l2,one=2.*l.x*l.y/l2;
          R*=1.+.16*gHand*((e.x-.5)*two+(e.y-.5)*one);
          float d=len-R;
          if(gChip>.5)d=chipD(l,e,R*(.55+.75*h.z));
          float cov=fillAA(d,pg);
          vec3 c1=dotInk(e.z)*(1.+(h.z-.5)*.16);
          if(voice>.5)c1=mix(c1,gIB.z>.5?K[4]:K[3],.24*sat(gIA.w));
          c1=max(mix(vec3(lum(c1)),c1,1.+.38*gHit.z+.20*gHit.w+.25*gIB.y),vec3(0.))*(1.+.42*gHit.y+.30*gHit.w);
          c1=mix(c1,K[0],.62*(1.-gMono)*lineAA(d+.02,.014+.016*gHand,pg));
          float dotShim=(.55*gIA.z+.65*gIB.x*(.5+.5*sin(12.*th0+2.4*uInstPhase.w)))*(1.-smoothstep(.16,.42,pg));
          c1=mix(c1,mix(K[1],K[4],.38),sat(.58*dotShim)*lineAA(d-.012,.012,pg));
          dc=mix(dc,c1,cov);
          da=da+cov*(1.-da);
        }
      }
    }
  }
  // dc is a running blend from black, so da carries its true weight.
  // The torn edge of the curtain warms where it lies on the stripes. rim is the distance
  // to the union of backing discs, so overlaps inside stay clean. It only takes light away.
  float warm=.70*smoothstep(-.09-pg,0.,rim)*(1.-smoothstep(.12,.30,pg));
  col=mix(col,gGround*mix(vec3(1.),vec3(1.,.935,.80),warm),back);
  col=col*(1.-da)+dc;
  vec3 tone=mix(under,mix(gGround,gDotMean,.58),smoothstep(0.,.10,here)*smoothstep(shut,wide,r));
  col=mix(col,tone,far);
}

// Isometric cubes. Two coordinates per rhombus, exact to the edge.
vec3 cubes(vec2 q,float px,float T,float n,int s){
  const vec2 R=vec2(1.,1.7320508);
  float S=.66;
  vec2 x=q/S+vec2(.030*T,.018*T);
  float w=px/S;
  vec2 a=mod(x,R)-.5*R,b=mod(x+.5*R,R)-.5*R;
  vec2 g=dot(a,a)<dot(b,b)?a:b;
  vec2 c=x-g;
  int ix=int(floor(c.x*2.+.5)),iy=int(floor(c.y/.8660254+.5));
  vec3 h=h3(ix,iy,s+300);
  if(h.x>.70)g=-g;
  vec2 d0=vec2(0.,1.),d1=vec2(-.8660254,-.5),d2=vec2(.8660254,-.5);
  float t0=dot(g,d0),t1=dot(g,d1),t2=dot(g,d2);
  int face=0;vec2 dd=d0;float t=t0;
  if(t1>t){face=1;dd=d1;t=t1;}
  if(t2>t){face=2;dd=d2;t=t2;}
  float o=dot(g,vec2(-dd.y,dd.x));
  float al=1.7320508*t+o,be=1.7320508*t-o;
  vec3 f=h3(ix*3+face,iy,s+310);
  float v,vw;
  if(f.x<.42){v=2.*max(abs(al-.5),abs(be-.5))*n-.22*T;vw=4.*w*n;}
  else {v=(f.x<.71?al:be)*n*2.;vw=4.*w*n;}
  v+=face==0?.34*gIA.w*sin(3.1*(al-be)-uInstPhase.y+2.2*(gIB.z-.45)):.28*gIA.y*sin(2.4*(al+be)-uInstPhase.x);
  float k=.5+.5*sqw(v,vw);
  vec3 lit=face==0?K[4]:(face==1?K[2]:K[3]);
  vec3 dim=face==2?K[0]:(f.y<.30?K[3]:K[0]);
  vec3 c0=mix(dim,lit,mix(k,1.,step(.86,f.z)));
  c0=mix(c0,K[4],gKick*step(.86,h.z)*.7);
  c0*=face==0?1.:(face==1?.94:.84);
  float edge=.5*min(min(al,1.-al),min(be,1.-be));
  float cubeShim=(.55*gIA.z+.55*gIB.x*(.5+.5*sin(16.*(al+be)+2.3*uInstPhase.w)))*(1.-smoothstep(.03,.10,w));
  vec3 edgeInk=mix(K[0],K[1],sat(.65*cubeShim));
  return mix(c0,edgeInk,lineAA(edge,.007+.004*sat(cubeShim),w));
}

// Wet paint dragged over dry: one striped ground, three films with skips.
vec3 squeegee(vec2 q,float px,float T,float freq,int s){
  q.x+=.07*sin(q.x*2.6+q.y*.7+.16*T)+.03*sin(q.y*1.9-.11*T)+.034*gIA.y*sin(q.y*1.6-uInstPhase.x);
  float drag=.9*gHand*(vnoise(vec2(q.x*2.4,q.y*.8-.05*T),s)-.5);
  float k=freq*.34;
  vec3 c=stripes(q.x*k+drag,k*px*1.25,0,1000003,s);
  float relief=0.;
  for(int j=0;j<3;j++){
    float f=float(j);
    float hair=vnoise(vec2(q.x*(34.+19.*f),q.y*(.8+.5*f)-(.08+.03*f)*T),s+20+j);
    float body=vnoise(vec2(q.x*1.7+f*9.1,q.y*1.1-.06*T+f*5.3),s+30+j);
    float m=.50*hair+.86*body;
    float on=smoothstep(.70,.78,m+.10*(uDensity-.5)+.05*f+.06*gIB.y);
    float k2=k*(.30+.22*f);
    float melWave=((j&1)==0)?.30*gIA.w*sin(q.y*(2.8+1.6*(gIB.z-.45))-uInstPhase.y+2.2*(gIB.z-.45)+f*2.1):.24*gIA.y*sin(q.y*1.8-uInstPhase.x+f);
    c=mix(c,stripes(q.x*k2+f*31.+.4*drag+melWave,k2*px*1.25,0,1000003,s+40+j),.94*on);
    relief+=(hair-.5)*on;
  }
  return c*(1.+.14*relief);
}

// The water line wanders. The street mirrors about the line itself and the ripple starts
// from zero there, so the picture runs on unbroken from dry to wet.
float shore(float x){
  return -.36+.030*sin(2.3*x+.4)+.014*sin(5.9*x-1.7)+.034*(vnoise(vec2(3.1*x,.5),57)-.5);
}
vec2 puddle(vec2 q,float T){
  float y0=shore(q.x),dep=y0-q.y;
  if(dep<=0.)return q;
  float rip=(vnoise(vec2(q.x*2.6,dep*20.-.8*T),51)-.5)*(.03+.11*dep)*smoothstep(0.,.16,dep)*(1.+1.1*gHit.x);
  rip+=.022*gIA.y*sin(q.x*2.1+dep*12.-1.25*uInstPhase.x)*smoothstep(0.,.14,dep);
  return vec2(q.x+rip,y0+dep+.6*rip);
}
// Three low patches of asphalt that the water never covered. Positive on dry ground.
float islands(vec2 q,float dep,float spread){
  float rough=.55*(vnoise(q*vec2(7.,19.),58)-.5)+.25*(vnoise(q*vec2(21.,47.),59)-.5);
  vec2 x=vec2(q.x/max(spread,.2),dep);
  float d=length((x-vec2(-.92,.25))/vec2(.30,.036));
  d=min(d,length((x-vec2(.46,.43))/vec2(.40,.046)));
  d=min(d,length((x-vec2(1.32,.19))/vec2(.21,.026)));
  return 1.-d+rough;
}
float neutral(vec3 c){return smoothstep(.42,.62,minc(c));}

void main(){
  float asp=uSize.x/max(uSize.y,1.);
  vec2 p=(uv-.5)*vec2(asp,1.)*2.;
  p*=max(1.,.72/max(asp,.1));
  float T=.47*uTime+uPanini.z;
  gHit=pulse();
  gIA=instA();
  gIB=instB();
  gKick=sat(.45*smoothstep(.12,.9,uAudio.w)+.85*gHit.y+.55*gIA.z);

  int count=clamp(int(floor(uVar0.x+.5)),1,4);
  int mode=int(floor(uVar1.w+.5));
  float freq=max(uVar0.y,1.),size=uVar0.z,cover=uVar0.w;
  float ringAmt=uVar1.x,wedgeAmt=uVar1.y;
  gHand=uVar1.z;
  int s=int(floor(freq*1.7+cover*97.+ringAmt*31.+.5))+mode*13;

  vec3 A=swatch(uVarPrimary,uColPrimary),B=swatch(uVarSecondary,uColSecondary);
  vec3 C=swatch(uVarAccent,uColAccent),Vd=swatch(uVarVoid,uColVoid);
  float pol=smoothstep(.10,.30,lum(Vd));
  vec3 ivory=vec3(.765,.735,.660);
  ivory=mix(ivory,A,neutral(A));
  ivory=mix(ivory,B,neutral(B));
  ivory=mix(ivory,C,neutral(C));
  ivory=mix(ivory,Vd,pol);
  vec3 black=mix(Vd,vec3(.014,.013,.016),pol);
  // Neighbouring hues may mix into an extra ink. Opposites would turn to mud.
  vec3 ca=A-lum(A),cb=B-lum(B);
  float kin=dot(ca,cb)/max(length(ca)*length(cb),1e-4);
  K[0]=black;K[1]=ivory;K[2]=A;K[3]=B;K[4]=C;
  K[5]=mix(A,ivory,.55);
  K[6]=mix(mix(B,ivory,.50),mix(A,B,.42),smoothstep(0.,.35,kin));
  K[7]=mix(C,ivory,.55);
  K[8]=C*vec3(.34,.40,.62);
  vec3 inks=(K[2]+K[3]+K[4]+K[5]+K[6]+K[7]+K[8])/7.;
  // Palette fades recolour the edition without reassigning stripes or moving dots.
  float stock=smoothstep(.10,.30,lum(gamut(uVarVoid)));
  gBlack=mix(.34,.24,stock);
  gWhite=gBlack+mix(.26,.42,stock);
  gMean=K[0]*gBlack+K[1]*(gWhite-gBlack)+inks*(1.-gWhite);
  gRes=sat(.66+.50*uResonance+.34*gHit.x);
  gMono=step(.95,cover);
  gChip=step(.5,stock)*step(.70,cover)*(1.-gMono);
  gGround=mix(ivory,black,gMono);
  gDotMean=mix(inks,A*.74+B*.21+C*.05,gMono);
  gTear=vec2(float(wrapi(s,17))*.61,float(wrapi(s,11))*.83)+.30*uNeural.xy;
  gSway=.72+.55*uFlow;

  float h1=.12+.055*gIB.y*(.72+.28*sin(uInstPhase.z));
  float h2=.27+.115*gIB.y*(.72+.28*cos(uInstPhase.z));
  vec2 q0=card(p,0.,1.),q1=card(p,h1,1.),q2=card(p,h2,1.);
  float rPowO=clamp(uRift.w,0.,1.5);
  float rShockO=max(uRiftMeta.z,0.);
  float rTearO=clamp(uRiftMeta.w,0.,1.25);
  float rSignO=mod(floor(uRiftMeta.x),2.)<.5?1.:-1.;
  vec2 rQO=vec2(0.);
  float rRingO=0.,rCoreO=0.;
  if(rPowO>.001){
    vec2 rScrO=(uRift.xy-.5)*vec2(asp,1.)*2.*max(1.,.72/max(asp,.1));
    rQO=card(rScrO,0.,1.);
    vec2 rQ1O=card(rScrO,h1,1.),rQ2O=card(rScrO,h2,1.);
    float rDO=length(q0-rQO);
    rRingO=exp(-15.*(rDO-rShockO)*(rDO-rShockO));
    rCoreO=exp(-rDO*rDO/max(.06+.18*rTearO,.04));
    gTear+=.55*rPowO*rSignO*vec2(cos(max(uRift.z,0.)),sin(max(uRift.z,0.)));
    q0=riftWarp(q0,rQO,rShockO,rTearO,rPowO*.95,uRiftMeta.x);
    q1=riftWarp(q1,rQ1O,rShockO,rTearO,rPowO*.82,uRiftMeta.x+1.);
    q2=riftWarp(q2,rQ2O,rShockO,rTearO,rPowO*.70,uRiftMeta.x+2.);
  }
  if(mode==2){
    // A Vasarely swelling: the wall leans in before you arrive.
    vec2 c=vec2(.34*sin(.09*T),.16*cos(.07*T)),d=q0-c;
    q0=c+d*(1.-.44*exp(-2.4*dot(d,d)));
  }
  // Bassline sends a wide slow swell across the wall; kick anchors a ring wave.
  q0+=.022*gIA.y*vec2(sin(2.0*q0.y-uInstPhase.x),.65*cos(1.7*q0.x-.8*uInstPhase.x));
  float wr=length(q0);
  q0*=1.+(.020*gHit.x+.014*gIA.x)*sin(7.5*wr-1.3*T)*smoothstep(0.,.25,wr);
  float px0=foot(q0),px1=foot(q1),px2=foot(q2);
  vec2 street=q0;
  if(mode==4){
    q0=puddle(q0,T);q1=puddle(q1,T);q2=puddle(q2,T);
  }
  float spread=clamp(asp,.72,1.9)/1.78;

  // ---- plane 1: corridors, or the pattern that replaces them ----
  vec3 col;
  if(mode==1){
    col=squeegee(q0,px0,T,freq,s);
  } else if(mode==3){
    col=cubes(q0,px0,T,max(2.,floor(freq*.2+.5)),s);
  } else {
    float round_=smoothstep(.75,1.,ringAmt);
    float best=1e4,second=1e4;
    vec2 bz=vec2(0.),ba=vec2(0.);
    int bk=0;
    for(int k=0;k<4;k++){
      if(k<count){
        float fk=float(k);
        vec3 h=h3(k,s,41);
        vec2 c=vec2(-.54,-.08);
        if(count==1)c=vec2(.12,-.05);
        if(k==1)c=vec2(.68,.12);
        if(k==2)c=vec2(.04,.80);
        if(k==3)c=vec2(-1.30,.66);
        c.x*=spread;
        c+=(h.xy-.5)*.24+vec2(.16*sin(uCam.w+2.1*fk),.07*sin(.13*T+h.z*TAU));
        vec2 z=q0-c,a=abs(z)*vec2(mix(.74,1.30,h.z),1.);
        float m=mix(max(a.x,a.y),length(z),round_)*(1.+.42*fk);
        if(m<best){second=best;best=m;bz=z;ba=a;bk=k;}
        else second=min(second,m);
      }
    }
    float fb=float(bk),wt=1.+.42*fb;
    best=max(best,1e-3);
    float lm=log(best);
    float dir=bk==1?-.7:1.;
    bool side=ba.x>ba.y;
    if(mode==2){
      float n=max(3.,floor(freq*.36+.5)+fb);
      float along=(side?ba.y*sign(bz.y):ba.x*sign(bz.x))*wt/best;
      float vWave=(bk&1)==0?.30*gIA.y*sin(1.8*lm-uInstPhase.x):.34*gIA.w*sin((2.6+1.8*(gIB.z-.45))*along-uInstPhase.y+2.2*(gIB.z-.45));
      float cv=lm*n-.32*dir*T+vWave,w=n*px0*wt/best;
      vec3 hr=h3(int(floor(cv)),bk,s);
      vec3 lit=hr.x<.13?K[4]:(hr.x<.32?K[3]:K[2]);
      lit=mix(lit,K[4],gKick*step(.75,hr.y));
      float chk=.5+.5*sqw(cv,w)*sqw(along*n,w);
      col=mix(K[0],lit,mix(.5,chk,gRes));
    } else {
      float fk=freq*(bk==0?.34:(bk==1?.58:(bk==2?.44:.66)));
      float sh=dir*.085*T*fk,ish=floor(sh);
      float along=(side?bz.y:bz.x)/best;
      float wob=.34*gHand*(vnoise(vec2(along*2.6+fb*9.,lm*4.),s)-.5);
      wob+=(bk&1)==0?.26*gIA.y*sin(2.0*lm-uInstPhase.x):.36*gIA.w*sin((3.0+2.0*(gIB.z-.45))*along-uInstPhase.y+2.2*(gIB.z-.45));
      col=stripes(lm*fk-(sh-ish)+wob,fk*px0*wt/best,-int(ish),1000003,s+bk*7);
    }
    // Four walls, four quiet values, so the frame reads as depth.
    float wall=side?(bz.x>0.?.90:.97):(bz.y>0.?1.:.84);
    col*=mix(wall,1.,round_);
    col*=mix(.45+.55*smoothstep(.01,.17,best),1.,pol);
    if(count>1){
      float seamShim=(.60*gIA.z+.55*gIB.x*(.5+.5*sin(18.*lm+2.4*uInstPhase.w)));
      col=mix(col,mix(K[0],K[1],sat(.62*seamShim)),lineAA(second-best,.007+.004*sat(seamShim),px0*1.6));
    }
  }

  // ---- plane 2: pasted posters, radial wedges and stencilled rings ----
  int pj=-1;
  vec2 pz=vec2(0.),ph=vec2(1.);
  // shade falls on the sheet in view, low on whatever that sheet covers.
  float pd=1.,shade=0.,low=0.;
  for(int j=0;j<6;j++){
    vec3 h=h3(j,s,21),k=h3(j,s,22);
    bool wedge=(j&1)==0;
    float amt=wedge?wedgeAmt:ringAmt;
    float on=smoothstep(-.10,.10,amt-(float(j>>1)+.45)*.30);
    if(on>.08){
      vec2 c=vec2((h.x-.5)*2.6*spread,(h.y-.5)*1.7);
      c+=vec2(.05*sin(.11*T+k.x*TAU),.04*cos(.09*T+k.y*TAU));
      vec2 hs=vec2(.20+.30*h.z,.24+.34*k.z)*(wedge?1.25:1.)*mix(.7,1.,on);
      hs.x*=mix(.55,1.,sat(spread));
      float open=smoothstep(-1.,-.62,sin(.085*T+k.x*TAU+float(j)));
      if(k.y<.5)hs.x*=open;else hs.y*=open;
      if(min(hs.x,hs.y)>.006){
        vec2 z=q1-c,e=abs(z)-hs;
        float d=max(e.x,e.y);
        // A soft offset shadow plus a tight contact line. Chords open the gallery lift.
        float thrown=.36*exp(-58.*length(max(abs(z-.024*(1.+.60*gIB.y)*CAST)-hs,0.)));
        thrown=max(thrown,.24*exp(-150.*length(max(e,0.))))*smoothstep(.006,.05,min(hs.x,hs.y));
        if(d<px1){pj=j;pz=z;ph=hs;pd=d;low=max(shade,thrown);shade=0.;}
        else shade=max(shade,thrown);
      }
    }
  }
  if(pj<0)col*=1.-shade;
  else {
    col*=1.-low;
    vec3 h=h3(pj,s,23),pc=K[1];
    if((pj&1)==0){
      vec2 z=pz-(h.xy-.5)*vec2(.55,.60);
      float r=max(length(z),1e-3),n=floor(freq*1.5+18.5);
      pc=stripes(ang(z)/TAU*n+.10*T,n*px1/(TAU*r),0,int(n),s+60+pj);
    } else {
      float sp=clamp(size*.95,.06,.13),w=px1/sp;
      vec2 g=pz/sp;
      ivec2 id=ivec2(floor(g));
      vec3 k=h3(id.x+pj*64,id.y,s+9);
      vec2 f=g-vec2(id)-.5+(k.xy-.5)*.11*gHand;
      float cov=lineAA(length(f)-.275,.085,w);
      cov*=1.-.55*gHand*smoothstep(.55,.85,vnoise(pz*58.,s+4));
      cov*=step(.04,k.z);
      cov=mix(cov,.28,smoothstep(.5,1.2,w));
      pc=mix(K[1],id.x<0?K[2]:K[0],cov);
    }
    pc=mix(pc,K[1],sat(.5+(pd+.011)/px1));
    col=mix(col,pc*(1.-shade),fillAA(pd,px1));
  }

  // ---- planes 3 and 4: curtains of dots ----
  float cv=cover>=.95?1.:sat(cover*(.55+.90*uDensity));
  float th=mix(1.02,-1.02,cv)*gSway;
  if(cv>=1.)th=-9.;
  // Chips nearly fill their search window already, so they swell a quarter as far.
  float swell=(1.015+.018*sin(.29*T))*(1.+.12*gHit.x*(1.-.75*gChip));
  // One call site keeps ANGLE from inlining five copies of the 3x3 search.
  int layers=gMono>.5?1:2;
  for(int layer=0;layer<layers;layer++){
    bool first=layer==0;
    vec2 c;
    float spacing,speed,threshold;
    int seed;
    if(gMono>.5){
      c=vec2(.16*sin(.05*T)+.10*sin(uCam.w),.06*cos(.06*T));
      spacing=size;speed=.19;threshold=th;seed=s+101;
    } else if(gChip>.5){
      c=first?vec2(-1.65,-1.05):vec2(1.85,1.25);
      spacing=size*(first?.24:.46);speed=first?.075:-.055;
      threshold=th+(first?.25:.62);seed=s+(first?103:107);
    } else {
      c=first?vec2(.22*spread,.08):vec2(-.88*spread,-.24);
      spacing=first?size*.62:size;speed=first?.22:-.15;
      threshold=first?th+.34:th;seed=s+(first?101:103);
    }
    if(uPointer.z>.001){
      vec2 ptrQ=card((uPointer.xy-.5)*vec2(asp,1.)*2.*max(1.,.72/max(asp,.1)),first?h1:h2,1.);
      c=mix(c,ptrQ,(first?.38:.24)*uPointer.z*(.5+.5*uPointer.w));
    }
    if(rPowO>.001){
      c=mix(c,rQO,(first?.48:.34)*sat(rPowO*(.45+.55*rTearO)));
    }
    dots(col,first?q1:q2,c,first?px1:px2,spacing,speed,T,seed,threshold,swell,first?.020:.036,first?1.:0.);
  }

  if(mode==4){
    float dep=shore(street.x)-street.y;
    // Water darkens with depth. A thin damp line marks where it begins.
    col*=1.-.42*smoothstep(0.,.16,dep)-.16*sat(1.6*dep);
    col*=1.-.30*exp(-sq(dep/.007));
    float dry=islands(street,dep,spread);
    vec3 tar=mix(K[0],gMean,.09)*(.70+.60*vnoise(street*vec2(90.,130.),60));
    col*=1.-.35*smoothstep(-.45,0.,dry);
    col=mix(col,min(tar,vec3(.10)),.90*smoothstep(-.02,.10,dry));
  }
  // Contrast and chroma open around the mean of the wall. press caps the paper afterwards.
  col=max(mix(vec3(lum(gMean)),col,1.+.20*gHit.x+.14*gHit.w),vec3(0.));
  col=max(mix(vec3(lum(col)),col,1.+.24*gHit.z+.20*gHit.w),vec3(0.));
  col*=.90+.17*uLight+.10*gHit.y;
  if(rPowO>.001){
    float invO=sat((rRingO*1.1+.55*rCoreO*rTearO)*rPowO);
    vec3 invColO=max(vec3(.02),K[1]-col*.86);
    col=mix(col,mix(invColO,K[4],.35*rRingO),invO*.72);
  }
  col*=1.+paperGrain();
  color=vec4(press(col),1.);
}
`;

// =========================================================================
// 10. SPECTRAL SALVO
// =========================================================================
// 5x7 bitmap font: seven rows of five, baked to uvec2 at load time.
const CHARSET = ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ=()+-.^/:';
const FONT_ROWS = [
  '00000 00000 00000 00000 00000 00000 00000', // space
  '01110 10001 10011 10101 11001 10001 01110', // 0
  '00100 01100 00100 00100 00100 00100 01110', // 1
  '01110 10001 00001 00110 01000 10000 11111', // 2
  '01110 10001 00001 00110 00001 10001 01110', // 3
  '00010 00110 01010 10010 11111 00010 00010', // 4
  '11111 10000 11110 00001 00001 10001 01110', // 5
  '00110 01000 10000 11110 10001 10001 01110', // 6
  '11111 00001 00010 00100 01000 01000 01000', // 7
  '01110 10001 10001 01110 10001 10001 01110', // 8
  '01110 10001 10001 01111 00001 00010 01100', // 9
  '01110 10001 10001 11111 10001 10001 10001', // A
  '11110 10001 10001 11110 10001 10001 11110', // B
  '01110 10001 10000 10000 10000 10001 01110', // C
  '11110 10001 10001 10001 10001 10001 11110', // D
  '11111 10000 10000 11110 10000 10000 11111', // E
  '11111 10000 10000 11110 10000 10000 10000', // F
  '01110 10001 10000 10111 10001 10001 01111', // G
  '10001 10001 10001 11111 10001 10001 10001', // H
  '01110 00100 00100 00100 00100 00100 01110', // I
  '00111 00010 00010 00010 00010 10010 01100', // J
  '10001 10010 10100 11000 10100 10010 10001', // K
  '10000 10000 10000 10000 10000 10000 11111', // L
  '10001 11011 10101 10101 10001 10001 10001', // M
  '10001 11001 10101 10011 10001 10001 10001', // N
  '01110 10001 10001 10001 10001 10001 01110', // O
  '11110 10001 10001 11110 10000 10000 10000', // P
  '01110 10001 10001 10001 10101 10010 01101', // Q
  '11110 10001 10001 11110 10100 10010 10001', // R
  '01111 10000 10000 01110 00001 00001 11110', // S
  '11111 00100 00100 00100 00100 00100 00100', // T
  '10001 10001 10001 10001 10001 10001 01110', // U
  '10001 10001 10001 10001 10001 01010 00100', // V
  '10001 10001 10001 10101 10101 11011 10001', // W
  '10001 10001 01010 00100 01010 10001 10001', // X
  '10001 10001 01010 00100 00100 00100 00100', // Y
  '11111 00001 00010 00100 01000 10000 11111', // Z
  '00000 00000 11111 00000 11111 00000 00000', // =
  '00010 00100 01000 01000 01000 00100 00010', // (
  '01000 00100 00010 00010 00010 00100 01000', // )
  '00000 00100 00100 11111 00100 00100 00000', // +
  '00000 00000 00000 11111 00000 00000 00000', // -
  '00000 00000 00000 00000 00000 01100 01100', // .
  '00100 01010 10001 00000 00000 00000 00000', // ^
  '00001 00001 00010 00100 01000 10000 10000', // /
  '00000 01100 01100 00000 01100 01100 00000', // :
];

// Upload once per link. Inlining the two lookup trees at every caption
// made even a cold skip pay for thousands of constant comparisons.
const fontWords = new Uint32Array(FONT_ROWS.length * 2);
const textWords = [];

function bakeFont() {
  FONT_ROWS.forEach((rows, index) => {
    const bits = rows.replaceAll(' ', '');
    let lo = 0;
    let hi = 0;
    for (let i = 0; i < 35; i++) {
      if (bits[i] !== '1') continue;
      if (i < 32) lo = (lo | (1 << i)) >>> 0;
      else hi |= 1 << (i - 32);
    }
    fontWords[index*2] = lo;
    fontWords[index*2+1] = hi;
  });
  return `uniform highp uvec2 uFont[${FONT_ROWS.length}];\n`;
}

// Every caption in one packed table, four characters per word.
function bakeText(table) {
  let all = '';
  let defs = '';
  for (const [key, text] of Object.entries(table)) {
    defs += `const int S_${key}=${all.length};\n`;
    all += text;
  }
  while (all.length % 4) all += ' ';
  for (let i = 0; i < all.length; i += 4) {
    let w = 0;
    for (let j = 0; j < 4; j++) w += Math.max(0, CHARSET.indexOf(all[i + j])) * 256 ** j;
    textWords.push(w);
  }
  return `${defs}uniform highp uint uText[${textWords.length}];\n`;
}

const ARC_LINES = [
  'HARMONIC SIEVE', 'LOGARITHMIC WELL', 'RHODONEA K=7/2', 'CONFORMAL MAP',
  'ZERO WINDING', 'ABYSSAL CHORD', 'PRISM ORDER 3', 'RETURN TO ORIGIN',
].map((line) => line.padEnd(16)).join('');

const SALVO_TEXT = bakeFont() + bakeText({
  TITLE: 'SPECTRAL SALVO',            // 14
  CREDIT: 'AFTER TUUKZS',             // 12
  FORMULA: 'W=(A+IB)LOG Z',           // 13
  A: 'A=',                            // 2
  B: 'B=',                            // 2
  ZOOM: 'ZOOM E^',                    // 7
  TURN: 'TURN',                       // 4
  FRAME: 'F',                         // 1
  OF: '/720',                         // 4
  NAMES: 'ROSELISSTESSDOORMANDRADRGLYFRINGSPOK', // 9 names of 4
  ARC: ARC_LINES,                     // 8 lines of 16
});

// p0 a, p1 b (integers, so the spiral has no seam), p2 twin distance,
// p3 figure set (0 mixed, 1 Lissajous, 2 tessellation, 3 doors, 4 mandala, 5 radar),
// p4 line weight, p5 aberration, p6 firing density, p7 telemetry
const SALVO = HEAD + SALVO_TEXT + `
vec3 gP,gS,gA,gCool;
float gKick,gRain,gTriple,gPix;

int chr(int k){
  return int((uText[k>>2]>>(uint(k&3)*8u))&255u);
}
// x runs left to right, y top to bottom.
float glyphBit(int ch,int x,int y){
  if(x<0||x>4||y<0||y>6)return 0.;
  int k=y*5+x;
  uvec2 w=uFont[ch];
  uint row=k<32?w.x:w.y;
  return float((row>>uint(k&31))&1u);
}
int slot(ivec2 d,int len){
  if(d.x<0||d.y<0||d.y>6||d.x>=len*6)return -1;
  return d.x/6;
}
float str(ivec2 d,int off,int len){
  int i=slot(d,len);
  if(i<0)return 0.;
  return glyphBit(chr(off+i),d.x-i*6,d.y);
}
// Signed number as +d.ddd, six characters.
float num(ivec2 d,float v){
  int i=slot(d,6);
  if(i<0)return 0.;
  int n=int(min(abs(v),9.999)*1000.+.5);
  int ch=v<0.?41:40;
  if(i==1)ch=1+(n/1000)%10;
  if(i==2)ch=42;
  if(i==3)ch=1+(n/100)%10;
  if(i==4)ch=1+(n/10)%10;
  if(i==5)ch=1+n%10;
  return glyphBit(ch,d.x-i*6,d.y);
}
// Three digits with leading zeros. Pass first=1 for the last two only.
float dec3(ivec2 d,int n,int first){
  int i=slot(d,3-first);
  if(i<0)return 0.;
  int j=i+first;
  int q=j==0?(n/100)%10:(j==1?(n/10)%10:n%10);
  return glyphBit(1+q,d.x-i*6,d.y);
}
float hex2(ivec2 d,int n){
  int i=slot(d,2);
  if(i<0)return 0.;
  int q=i==0?(n/16)%16:n%16;
  return glyphBit(1+q,d.x-i*6,d.y);
}

vec3 pal(float x){
  float y=fract(x)*3.;
  vec3 a=y<1.?gP:(y<2.?gS:gA),b=y<1.?gS:(y<2.?gA:gP);
  return mix(a,b,smoothstep(.15,.85,fract(y)));
}
vec3 spectrum(float x){
  vec3 r=.5+.5*cos(TAU*(x+vec3(0.,.333,.667)));
  return mix(pal(x),1.15*r*r+.03,gRain);
}

// d.x is the signed distance to the closest stroke, d.y the colour parameter.
void take(inout vec2 d,float e,float hue){if(abs(e)<abs(d.x))d=vec2(e,hue);}

// Implicit Lissajous curve x=cos(at), y=cos(bt+ph), exact for every a and b.
float lissajous(vec2 x,float a,float b,float ph){
  vec2 c=clamp(x,-.9995,.9995);
  float u=acos(c.x),v=acos(c.y),cp=cos(a*ph),sp=sin(a*ph);
  float A=cos(b*u),B=cos(a*v);
  float G=A*A+B*B-2.*A*B*cp-sp*sp;
  float dA=b*sin(b*u)/max(sin(u),.05),dB=a*sin(a*v)/max(sin(v),.05);
  vec2 g=vec2(2.*(A-B*cp)*dA,2.*(B-A*cp)*dB);
  float e=G/max(length(g),.35);
  float o=max(max(abs(x.x),abs(x.y))-1.,0.);
  return o>0.?abs(e)+o:e;
}
float arch(vec2 p,float w,float h){
  if(p.y>0.)return length(p)-w;
  return max(abs(p.x)-w,-p.y-h);
}
float foldA(float a,float n){float s=TAU/n;return mod(a+.5*s,s)-.5*s;}

vec2 figure(int type,vec2 f,vec3 h,float t){
  float r=max(length(f),1e-4),a=ang(f),hue=a/TAU;
  vec2 d=vec2(9.,0.);
  if(type==0){
    // Rhodonea, twice. Half-integer k is allowed because |cos| closes on it.
    float k=.5*float(5+int(h.x*7.)),dep=.72+.28*uResonance;
    float R=.445,ph=.25*t;
    for(int i=0;i<2;i++){
      float q=k*a+ph;
      float slope=R*dep*k*sin(q)/max(r,.03);
      take(d,(r-R*mix(1.,abs(cos(q)),dep))/sqrt(1.+slope*slope),hue+.3*float(i));
      R=.27;ph=PI*.5-.18*t;
    }
    take(d,r-.028,hue);
  } else if(type==1){
    float m=float(2+int(h.x*3.)),n=m+float(1+int(h.y*2.));
    take(d,.43*lissajous(f/.43,m,n,.22*t+h.z*TAU),hue+r);
  } else if(type==2){
    float n=float(5+int(h.x*4.)),R=.445,tw=.12*t;
    for(int i=0;i<4;i++){
      float b=foldA(a+tw,n);
      take(d,r*cos(b)-R*cos(PI/n),hue+.17*float(i));
      if(i==0&&r<.36&&r>.05)take(d,r*sin(foldA(a+tw+PI/n,n)),hue+.5);
      R*=.70;tw=-tw+PI/n;
    }
  } else if(type==3){
    vec2 p=vec2(f.y,f.x+.03);
    float s=1.;
    for(int i=0;i<4;i++){
      take(d,s*arch((p+vec2(0.,.10*(1.-s)))/s,.235,.27),.16*float(i)+h.y);
      s*=.66;
    }
  } else if(type==4){
    take(d,r-.445,hue);
    take(d,(r-(.375+.030*cos(12.*a+.4*t)))/1.25,hue+.2);
    float ap=.33*.38268343;
    for(int i=-1;i<=1;i++){
      float b=foldA(a+.10*t,8.)+float(i)*TAU/8.;
      if(r<.33)take(d,r*cos(b)-ap,hue+.45);
    }
    float q=3.*a-.3*t,sl=.20*3.*sin(q)/max(r,.03);
    take(d,(r-.20*abs(cos(q)))/sqrt(1.+sl*sl),hue+.7);
  } else if(type==5){
    take(d,r-.445,0.);take(d,r-.30,.1);take(d,r-.155,.2);
    float b=foldA(a,24.);
    if(r>.385&&r<.445)take(d,r*sin(b),.1);
    if(r<.445){take(d,f.x,.33);take(d,f.y,.33);}
    vec2 e=.26*vec2(cos(h.x*TAU),sin(h.x*TAU));
    take(d,length(f-e)-.022,.66);
  } else if(type==6){
    float ca=cos(PI/3.);
    take(d,r*cos(foldA(a+.2*t,3.))-.36*ca,.66);
    take(d,r*cos(foldA(a+.2*t+PI,3.))-.20*ca,.66);
    take(d,r-.36,.66);take(d,r-.045,.66);
  } else if(type==7){
    vec2 o=.07*vec2(cos(h.x*TAU+.2*t),sin(h.x*TAU+.2*t));
    take(d,length(f-o)-.36,.66);take(d,length(f+o*.6)-.31,.66);
  } else {
    float n=30.,i=floor(a/TAU*n+.5),b=a-i*TAU/n;
    float L=.20+.25*h3(wrapi(int(i),30),int(h.x*999.),5).x;
    vec2 q=r*vec2(cos(b),sin(b));
    if(r>.07&&r<L)take(d,q.y,hue);
    take(d,length(q-vec2(L,0.))-.011,hue);
    take(d,r-.055,hue);
  }
  return d;
}
int pick(int kind,float x){
  if(kind==1)return x<.84?1:7;
  if(kind==2)return x<.72?2:(x<.86?6:7);
  if(kind==3)return x<.70?3:(x<.85?6:2);
  if(kind==4)return x<.58?4:(x<.84?0:8);
  if(kind==5)return x<.52?5:(x<.74?8:7);
  if(x<.30)return 0;
  if(x<.42)return 1;
  if(x<.54)return 2;
  if(x<.70)return 8;
  if(x<.81)return 7;
  if(x<.89)return 6;
  return 4;
}

// One figure per cell of w=(a+ib)log z. ft is the footprint in turns per pixel.
// front is 1 for the salvo itself and 0 for the finer tessellation echoing behind it.
vec3 cells(vec2 lz,vec2 ab,float ft,float T,int kind,int s,float front){
  float pc=length(ab)*ft;
  float vis=1.-smoothstep(.07,.22,pc);
  if(vis<=0.)return vec3(0.);
  vec2 c=cmul(ab,lz);
  ivec2 id=ivec2(floor(c));
  vec2 f0=c-vec2(id)-.5;
  // One turn shifts the lattice by exactly (-b,a). Reduce the identity by that
  // vector, so both sides of the cut own the same figure.
  ivec2 iv=ivec2(floor(vec2(-ab.y,ab.x)+.5));
  id-=iv*floorDiv(id.x*iv.x+id.y*iv.y,iv.x*iv.x+iv.y*iv.y);
  vec3 h=h3(id.x,id.y,s),k=h3(id.x,id.y,s+5);
  int type=pick(kind,h.z);
  float turn=type==3?0.:.30*T*(h.y-.5)+uCam.w*(k.x-.5);
  vec2 d=figure(type,rot(turn)*f0,vec3(h.x,k.y,k.z),T+h.y*20.);

  // Air, melody and drop pull the three channels apart; bassline swells low sweeping plumes.
  float lowSweep=(1.-smoothstep(-.38,.68,lz.x))*(.5+.5*sin(TAU*(1.4*lz.x+lz.y)-1.25*uInstPhase.x));
  float apogee=-.12+.52*(gIB.z-.45);
  float highArc=exp(-sq((lz.x-apogee)/.32));
  float melSalvo=sq(.5+.5*cos(TAU*(.16*float(id.x)+.09*float(id.y))-uInstPhase.y+2.2*(gIB.z-.45)))*highArc;
  float hw=uVar1.x*(1.+.30*gHit.x+.34*gIA.y*lowSweep);
  float ca=uVar1.y*(.70+.60*uAudio.z)*(1.+.95*gHit.z+.75*gHit.w+.45*gIA.w*highArc);
  float w=clamp(.5*hw,.40*pc,max(60.*hw*gPix,.45)*pc);
  float dl=min(min(.5*ca,90.*ca*gPix*pc),.080);
  vec3 e=vec3(d.x-dl,d.x,d.x+dl);
  vec3 b=vec3(lineAA(e.x,w,pc),lineAA(e.y,w,pc),lineAA(e.z,w,pc));
  vec3 halo=exp(-abs(e)/(5.*pc+.010));

  // Scarcity is the light: about one cell in seven burns, the rest wait.
  float cyc=.055*T+h.x,fl=floor(cyc),fr=cyc-fl;
  float dice=h3(id.x*7+int(fl),id.y,s+9).x;
  float env=smoothstep(0.,.05,fr)*(1.-smoothstep(.32,.62,fr));
  float fire=env*step(dice,.72*sat(uVar1.z*(.5+uDensity)));
  fire=max(fire,gKick*step(.74,k.z));
  fire=max(fire,.88*sat(gIA.w)*melSalvo*front);
  float rest=.055+.13*k.y*k.y;

  float hue=d.y+h.y+.15*uAudio.z+.14*gHit.z+.26*gIA.w*(gIB.z-.45)*front;
  vec3 tint=(type==6||type==7)?gA:spectrum(hue);
  // Rank follows geometry. The figure an edition is named for leads (roses and knots
  // in a mixed set), its company follows, the echo layer only murmurs.
  float lead=front*((kind==0?type<2:type==kind)?1.:0.);
  float hot=lead*fire;
  vec3 body=b*(rest*mix(mix(.42,.80,front),1.12,lead)+fire*mix(mix(.24,.88,front),1.55,lead));
  vec3 air=halo*(mix(.005,.012,front)+fire*mix(mix(.020,.075,front),.17,lead)
    +.048*gIA.y*lowSweep+.032*gIB.y*(.6+.4*sin(uInstPhase.z+h.y*TAU))*mix(1.25,.75,front));
  vec3 rim=tint,pale=vec3(0.);
  // Snare ignites sharp starburst crackle glints along stroke cores and spoke tips.
  float crackle=sq(.5+.5*cos(14.*ang(f0)+9.*h.x))*step(.52,k.x)*gIA.z*front;
  if(hot>0.||crackle>0.){
    // Fluorescence: the heart of the stroke runs pale, the air answers one hue further on.
    vec3 core=vec3(lineAA(e.x,.45*w,pc),lineAA(e.y,.45*w,pc),lineAA(e.z,.45*w,pc));
    float starGain=(type==8||type==4)?1.35:.85;
    body+=(.60*hot+.95*crackle*starGain)*core;
    pale=(.40*hot+.75*crackle*starGain)*core;
    rim=mix(tint,spectrum(hue+.13),sat(hot+.6*crackle));
  }
  vec3 one=body*(tint+.05*gA)+air*(rim+.05*gA)+pale*gA;
  vec3 ray=body+air+.5*pale;
  vec3 three=ray.x*gP+ray.y*gS+ray.z*gA;
  vec3 o=mix(one,three,gTriple);
  if(kind==3){
    float m=.5-max(abs(f0.x),abs(f0.y));
    float fr2=lineAA(m-.022,.004,pc)+.55*lineAA(m-.050,.0025,pc);
    o+=fr2*mix(gP,gA,.35)*(.16+.35*fire)*mix(.30,1.,front);
  }
  return o*mix(gCool,vec3(1.),front)*vis;
}

// Dotted tracks. Rows climb by two per turn, so a track is part of the spiral.
vec3 orbits(vec2 lz,float ft,float T){
  const float ROWS=24.,BEADS=168.;
  float y=lz.x*ROWS+lz.y*2.,x=lz.y*BEADS+.7*T;
  vec2 f=vec2((fract(x)-.5)/BEADS,(fract(y)-.5)/ROWS);
  float apogee=-.14+.54*(gIB.z-.45);
  float soarBand=exp(-sq((lz.x-apogee-.10*sin(TAU*lz.y-uInstPhase.y))/.22));
  float melArc=sq(.5+.5*sin(TAU*(lz.y+1.8*lz.x)-1.45*uInstPhase.y+2.0*(gIB.z-.45)))*soarBand*gIA.w;
  ivec2 bid=ivec2(int(floor(x)),int(floor(y)));
  vec3 bh=h3(bid.x,bid.y,313);
  float ember=sq(.5+.5*sin(TAU*bh.x+2.8*uInstPhase.w+5.*bh.y))*step(.36,bh.z)*gIB.x;
  float rad=(.115+.042*sat(melArc)+.022*sat(ember))/BEADS;
  float d=length(f)-rad;
  float cov=fillAA(d,ft)*min(1.,3.*sq(rad/max(ft,1e-7)));
  float trail=sin(TAU*(lz.y+2.3*lz.x)+.31*T)+.5*sin(TAU*(3.*lz.y-1.1*lz.x)-.23*T);
  float on=smoothstep(.55-1.3*uFlow,1.15-1.0*uFlow,trail);
  float vis=1.-smoothstep(.0012,.0032,ft);
  vec3 orbCol=spectrum(lz.y+.7*lz.x+.32*gIA.w*(gIB.z-.45));
  orbCol=mix(orbCol,mix(orbCol,gA,.55),sat(.75*ember));
  return orbCol*cov*vis*(.06+.42*on+.95*melArc+.62*ember*(.35+.65*on));
}

// Captions that ride the circles, set in the same bitmap font.
float arcText(vec2 lz,float ft,float T){
  const float M=1250.,S=132.;
  float y=lz.x*M,row=floor(y/S);
  int yy=int(floor(y-row*S));
  if(yy>6)return 0.;
  vec3 h=h3(int(row),3,77);
  float x=fract(-2.*lz.y-h.x-.012*T*(h.y-.5))*(.5*M);
  int xi=int(floor(x)),ci=xi/6;
  if(ci>15)return 0.;
  int line=clamp(int(h.z*8.),0,7);
  float fp=1./max(M*ft,1e-6);
  return glyphBit(chr(S_ARC+line*16+ci),xi-ci*6,6-yy)*smoothstep(1.,1.9,fp);
}

void telemetry(inout vec3 col,float amt,float T,vec2 ab){
  // Fit the 150-column footer and leave the spiral visible on small panels.
  float s=min(uSize.x,uSize.y)<364.?1.:max(2.,floor(min(uSize.x,uSize.y)/420.));
  vec2 pix=vec2(uv.x,1.-uv.y)*uSize;
  ivec2 fp=ivec2(floor(pix/s));
  int W=int(floor(uSize.x/s)),H=int(floor(uSize.y/s));
  int mx=int(ceil(.07*uSize.x/s)),my=int(ceil(.07*uSize.y/s));
  ivec2 o=fp-ivec2(mx,my);
  float show=smoothstep(.03,.12,amt),foot_=step(.25,amt),bar=step(.50,amt),list=step(.65,amt);
  int width=W-2*mx,height=H-2*my;
  if(width<110||height<44)return;
  if(width<156||height<70){foot_=0.;bar=0.;}
  if(width<162||height<150)list=0.;
  int deep=list>.5?120:40;
  int base=H-my-7,lift=width<314?12:0;
  bool header=o.x>=-4&&o.x<110&&o.y>=-4&&o.y<deep;
  bool counter=list>.5&&o.x>=width-48&&o.x<width&&o.y>=0&&o.y<7;
  bool footer=foot_>.5&&fp.y>=base-3&&fp.y<base+10&&o.x>=width-154&&o.x<width+4;
  bool strip=bar>.5&&fp.y>=base-lift-3&&fp.y<base-lift+10&&o.x>=-4&&o.x<146;
  if(!header&&!counter&&!footer&&!strip)return;
  vec3 hot=gA/max(maxc(gA),.05)*.82;

  if(header)col*=mix(1.,.40,show);
  float a=str(o,S_TITLE,14);
  float b=str(o-ivec2(0,10),S_CREDIT,12)*.30+str(o-ivec2(0,20),S_FORMULA,13)*.42;
  ivec2 l=o-ivec2(0,30);
  b+=.30*(str(l,S_A,2)+num(l-ivec2(12,0),ab.x)+str(l-ivec2(54,0),S_B,2)+num(l-ivec2(66,0),ab.y));

  if(list>.5){
    int ly=o.y-46;
    if(ly>=0&&ly<72){
      int i=ly/9;
      ivec2 d=ivec2(o.x,ly-i*9);
      float beat=floor(.6*T), glow=sq(sin(PI*fract(.6*T)));
      int hotA=int(mod(beat,8.)),hotB=(hotA*3+5)%8;
      int n=int(mod(floor(beat/8.)*5.,90.))+i;
      vec3 h=h3(n,17,400);
      float g=dec3(d,n,1)+str(d-ivec2(18,0),S_NAMES+4*clamp(int(h.x*9.),0,8),4);
      g+=dec3(d-ivec2(48,0),18+int(h.y*160.),0);
      b+=g*(.17+((i==hotA||i==hotB)?.83*glow:0.));
    }
    ivec2 r=fp-ivec2(W-mx-48,my);
    int fr=int(mod(20.*T,720.));
    b+=.20*(str(r,S_FRAME,1)+dec3(r-ivec2(6,0),fr,0)+str(r-ivec2(24,0),S_OF,4));
  }
  if(footer){
    ivec2 r=fp-ivec2(W-mx-150,base);
    col*=mix(1.,.30,show);
    b+=.32*(str(r,S_ZOOM,7)+num(r-ivec2(42,0),log(2.65/max(uCam.z,.1))));
    b+=.32*(str(r-ivec2(84,0),S_TURN,4)+num(r-ivec2(114,0),sin(uCam.x)));
  }
  // Knock the field out under each lit bit, then lay the glyph in one colour.
  float bits=sat(a+b);
  col*=mix(1.,.08,show*smoothstep(.15,.55,bits));
  col+=show*hot*(a+min(b*1.55,.85));
  if(strip){
    // On a narrow screen the spectral bar moves up one line.
    ivec2 r=fp-ivec2(mx,base-lift);
    col*=mix(1.,.30,show);
    if(r.x>=0&&r.x<144){
      int i=r.x/18;
      int v=int(h3(i,int(floor(.8*T))-i,500).x*256.);
      col+=show*.85*spectrum(float(i)/8.+.04*T)*hex2(ivec2(r.x-i*18,r.y),v);
    }
  }
}

void main(){
  float asp=uSize.x/max(uSize.y,1.);
  vec2 p=(uv-.5)*vec2(asp,1.)*2.;
  p*=max(1.,.9/max(asp,.1));
  float T=.47*uTime+uPanini.z;
  gHit=pulse();
  gIA=instA();
  gIB=instB();
  gKick=sat(.45*smoothstep(.12,.9,uAudio.w)+.90*gHit.y);
  gPix=max(uSize.y,1.)/1080.;
  float mixP=sat(uPaletteMix);
  vec3 cVoid=mix(uVarVoid,uColVoid,mixP);
  gP=mix(uVarPrimary,uColPrimary,mixP);
  gS=mix(uVarSecondary,uColSecondary,mixP);
  gA=mix(uVarAccent,uColAccent,mixP);
  gRain=.80*smoothstep(.015,.044,uVar1.y)*(1.-.65*mixP);
  gTriple=smoothstep(.052,.072,uVar1.y);
  // Distance cools a coloured palette. A grey plate only loses light, never its neutrality.
  gCool=mix(vec3(.88),vec3(.68,.86,1.16),smoothstep(.05,.35,maxc(gP)-minc(gP)));

  vec2 ab=floor(uVar0.xy+.5);
  if(dot(ab,ab)<.5)ab=vec2(1.,0.);
  int kind=int(floor(uVar0.w+.5));

  vec2 z=p*max(uCam.z,.5)/2.65;
  z-=vec2(.32*sin(uCam.x),-.24*clamp(uCam.y-.12,-1.,1.))+.05*uNeural.xy;
  float rPowSV=clamp(uRift.w,0.,1.5);
  float rShockSV=max(uRiftMeta.z,0.);
  float rTearSV=clamp(uRiftMeta.w,0.,1.25);
  float rSignSV=mod(floor(uRiftMeta.x),2.)<.5?1.:-1.;
  vec2 rPSV=vec2(0.);
  float rRingSV=0.,rCoreSV=0.;
  if(rPowSV>.001){
    rPSV=(uRift.xy-.5)*vec2(asp,1.)*2.*max(1.,.9/max(asp,.1));
    vec2 rZSV=rPSV*max(uCam.z,.5)/2.65-vec2(.32*sin(uCam.x),-.24*clamp(uCam.y-.12,-1.,1.))-.05*uNeural.xy;
    float rDSV=length(p-rPSV);
    rRingSV=exp(-16.*(rDSV-rShockSV)*(rDSV-rShockSV));
    rCoreSV=exp(-rDSV*rDSV/max(.05+.16*rTearSV,.04));
    gRain=max(gRain,sat(.88*rPowSV));
    z=riftWarp(z,rZSV,rShockSV*max(uCam.z,.5)/2.65,rTearSV,rPowSV*.95,uRiftMeta.x);
  }
  float px=foot(z);
  float s=uVar0.z,rr,ft;
  vec2 lz;
  if(s>.01){
    // Twin well: log(z-s)-log(z+s). Still one whole turn around each pole.
    vec2 zp=z-vec2(s,0.),zm=z+vec2(s,0.);
    float rp=max(length(zp),1e-4),rm=max(length(zm),1e-4);
    lz=vec2(log(rp/rm),ang(zp)-ang(zm))/TAU;
    ft=px*2.*s/(TAU*rp*rm);
    rr=min(rp,rm);
  } else {
    float r=max(length(z),1e-4);
    lz=vec2(log(r),ang(z))/TAU;
    ft=px/(TAU*r);
    rr=r;
  }
  ft=max(ft,1e-7);
  lz+=vec2(-.022*T,.005*T+.04*uCam.x);
  if(rPowSV>.001) lz.y+=rSignSV*rPowSV*.24*rTearSV;

  float depth=mix(.26,1.,smoothstep(.015,.55,rr));
  vec3 fog=mix(gP,gS,.5+.5*sin(TAU*(lz.y+lz.x)+.2*T));
  vec3 chordGlow=spectrum(lz.y+.45*lz.x+.16*sin(uInstPhase.z));
  float bassSweep=(1.-smoothstep(-.35,.55,lz.x))*(.5+.5*sin(TAU*(lz.y+1.3*lz.x)-1.2*uInstPhase.x));
  vec3 col=cVoid+fog*(.010+.012*exp(-5.*rr))
    +mix(fog,chordGlow,.62)*(.020+.034*exp(-2.6*rr))*gIB.y
    +mix(gP,gS,.40)*(.026*gIA.y*bassSweep*exp(-2.2*rr));

  // Shock rings run outward on the clock at all times. The bass only decides how bright they are.
  float shock=.5+.5*cos(TAU*(2.4*lz.x-.25*T));
  shock*=shock;shock*=shock;
  float power=(.62+.75*uLight+.15*uAudio.x)
    *(1.+gHit.x*(.22+1.10*shock)+.28*gHit.y+.55*gHit.w+1.45*rRingSV*rPowSV+.55*rCoreSV*rTearSV*rPowSV);
  // The echo is drawn first. The salvo then cuts a skirt through it, so the silhouette stays one shape.
  vec3 echo=cells(lz+vec2(.021*T*.3,0.),vec2(2.*ab.x+1.,2.*ab.y),ft,T,kind,57,0.);
  vec3 lead=cells(lz,ab,ft,T,kind,19,1.);
  float leadW=max(lead.r,max(lead.g,lead.b));
  float skirt=smoothstep(.02,.40,leadW);
  vec3 art=echo*mix(1.,.58,skirt)+lead;
  art+=orbits(lz,ft,T)*(.6+.6*uResonance)*mix(1.,.45,skirt);
  float caption=arcText(lz,ft,T);
  art*=mix(1.,.28,caption);
  art+=mix(gA,vec3(maxc(gA)),.28)*caption*(.70+.38*uResonance+.40*gHit.z);
  // The coordinate spirals: a cool, steady middle voice. Each axis of w has its own
  // colour and weight, so the two families stay apart where they cross.
  vec2 g=.5-abs(fract(cmul(ab,lz))-.5);
  float pc=length(ab)*ft;
  vec2 wire=vec2(lineAA(g.x,.0018,pc),lineAA(g.y,.0018,pc)),mist=exp(-g/(4.*pc+.006));
  float kickLaunch=sq(sq(.5+.5*cos(TAU*2.4*lz.x-uInstPhase.x)))*gIA.x;
  vec3 web=(gP*(.115*wire.x+.022*mist.x)+gS*(.070*wire.y+.012*mist.y))*(1.+1.15*kickLaunch+.42*gIB.y);
  art+=gCool*web*(1.-smoothstep(.05,.2,pc))*mix(1.,.40,smoothstep(.02,.45,leadW));
  if(kind==5){
    float sweep=fract(lz.y-.055*T);
    art*=.55+1.25*exp(-4.5*(1.-sweep));
    art+=gP*.055*exp(-9.*(1.-sweep));
  }
  col+=art*depth*power;

  if(uVar1.w>.03)telemetry(col,uVar1.w,T,ab);
  if(rPowSV>.001){
    float salvoA=ang(p-rPSV);
    float rays=.55+.45*cos(12.*salvoA-rSignSV*8.*max(uRift.z,0.));
    vec3 burstTint=spectrum(salvoA/TAU+length(p-rPSV)*.75-.35*max(uRift.z,0.));
    col+=mix(burstTint,gA,.35)*(rRingSV*1.12+rCoreSV*.65*rTearSV*rays)*rPowSV;
  }
  // Cap on the brightest channel, so a burning line keeps its hue.
  col=max(col,vec3(0.));
  color=vec4(col*min(1.,2.2/max(maxc(col),1e-4)),1.);
}
`;

// =========================================================================
// 11. HALFTONE IRIS
// =========================================================================
// p0 composition (0 one eye, 1 two irises, 2 alphabet, 3 Bauhaus), p1 rows,
// p2 dot shape (0 circle, .5 square ring, 1 cross, above 1.2 engraved lines),
// p3 dive depth, p4 melt, p5 glyph complexity, p6 misregistration, p7 solarisation
// Two bits per ink. Pack up to 16 plate assignments into a GLSL uint to
// avoid indexed constant arrays spilling into scratch memory on D3D11.
function inkBits(...inks) {
  const bits = inks.reduce((word, ink, i) => word | (ink << (2 * i)), 0);
  return '0x' + (bits >>> 0).toString(16) + 'u';
}

const IRIS = HEAD + `
vec2 gC;
float gMelt,gBlink,gPup,gRad,gDrip,gOpen,gT,gKick;
// gSwirl turns a sign with its neighbours, gFine fades sub-pixel ticks,
// gIris tells the printer which halftone dots belong to the iris.
float gSwirl,gFine,gIris;

float runnel(float x){return .30+1.45*vnoise(vec2(x*5.5+3.,2.5),9);}

// Tone of the eye, 0 paper to 1 ink. Built from two lid curves, not from a photo.
float eyeTone(vec2 x){
  const float Ri=.385;
  float u=(x.x+.04)/1.16,arc=1.-u*u;
  float yL=-.05-.335*arc,yU=mix(-.05+.545*arc,yL+.015,gBlink);
  float h=x.y-yU,l=yL-x.y;
  float n1=vnoise(x*vec2(6.,8.),3),n2=vnoise(x*27.,4),t;
  if(h<0.&&l<0.){
    t=.035+.50*exp(h/.070)+.12*exp(l/.040);
    t+=.26*smoothstep(.60,1.02,abs(u));
    vec2 d=x-gC;
    d.y+=.55*gDrip*vnoise(vec2(x.x*5.5+3.,2.5),9);
    float th=ang(d),r=max(length(d),1e-4),a=abs(th)/PI,keep=1.-gMelt;
    float body=1.-smoothstep(Ri-.012,Ri+.012,r);
    float fibre=vnoise(vec2(a*46.,r*8.),5),web=vnoise(vec2(a*17.,r*15.),6);
    float it=.13+.27*fibre*fibre+.13*web;
    it+=.20*smoothstep(Ri*.62,Ri,r)+.24*exp(-max(r-gPup,0.)/.032);
    // Collarette: a scalloped ring that turns slowly around the pupil. Outside
    // it lie fourteen crypts. Whole harmonics of th leave no seam at the back.
    float tw=th+.035*gT,band=sat((r-gPup)/max(Ri-gPup,.05));
    float rc=.25+.050*sin(7.*tw)+.028*sin(12.*th-.09*gT)+.055*gIA.w*(gIB.z-.45);
    float melSpiral=.5+.5*sin(10.*th-(5.5+4.5*(gIB.z-.45))*band-1.35*uInstPhase.y);
    float melEnv=smoothstep(0.,.14,band)*(1.-smoothstep(.82,1.,band));
    it+=.26*sat(gIA.w)*melSpiral*melEnv;
    it+=.34*exp(-sq((band-rc)/.070));
    float crypt=smoothstep(.20,.85,cos(14.*tw+1.3*sin(3.*tw)));
    it+=.32*crypt*smoothstep(rc,rc+.12,band)*(1.-smoothstep(.50,.62,band));
    it+=.40*exp(h/.11);
    gIris=body*keep*smoothstep(gPup-.004,gPup+.012,r);
    t=mix(t,max(t,it),body*keep);
    float limb=1.-smoothstep(.019,.034,abs(r-Ri));
    limb*=1.-gOpen*smoothstep(.70,.90,-d.y/r);
    t=max(t,.97*limb*keep);
    t=max(t,.97*(1.-smoothstep(gPup-.008,gPup+.008,r))*keep);
    // Two reflections on the cornea. The larger one curls along the iris.
    vec2 glint=rot(.74)*(d+vec2(.48,-.50)*Ri);
    float w=length(glint*vec2(1.55,.76));
    float pearl=length(d-vec2(-.085,.254));
    t*=1.-(1.-smoothstep(.052,.073,min(w,2.4*pearl)))*keep;
  } else if(h>=0.){
    t=.30+.22*n1+.30*smoothstep(.35,1.25,x.y+.28*x.x);
    float strip=smoothstep(.055,.085,h)*(1.-smoothstep(.185,.265,h));
    float lash=smoothstep(.50,.78,vnoise(vec2(x.x*24.+h*5.*x.x,h*3.5),6));
    t=mix(t,.07+.52*lash,strip);
    t+=.66*exp(-sq((h-.315)/.058))+.22*exp(-sq((h-.44)/.13));
    float thick=.042+.030*smoothstep(-.4,1.,u);
    t=max(t,.97*(1.-smoothstep(thick,thick+.022,h)));
  } else {
    t=.09+.24*exp(-l/.26)+.16*(n1-.35);
    t=mix(.10,t,smoothstep(0.,.055,l));
    t+=.40*exp(-sq((l-.075)/.026));
    // Below the lid the plate turns botanical: tiers of scalloped sepals follow
    // the lid curve and thin out downward, with a fine vein between two sepals.
    float sepal=abs(cos(5.*u+.35)),rib=.5+.5*cos(TAU*(l-.055*sepal)/.19);
    t+=(.36*rib*rib+.12*(1.-sepal))*exp(-l/.36)*smoothstep(.05,.13,l);
  }
  return clamp(t+(n2-.5)*.10,0.,.95);
}

// The same look, taught with a compass: two arcs, one ring, one square.
float lessonTone(vec2 x){
  float lens=max(length(x-vec2(0.,-.55)),length(x-vec2(0.,.55)))-1.;
  vec2 d=x-gC;
  float r=length(d);
  if(lens>0.){
    if(lens<.055)return .90;
    return x.y>0.?(x.x>0.?.62:.34):(x.x>0.?.14:.34);
  }
  if(max(abs(d.x+.17),abs(d.y-.17))<.062)return 0.;
  if(r<gPup)return .90;
  if(r<.33)return .34;
  if(r<.41)return .90;
  return 0.;
}

// Coverage follows tone for all shapes: each one solves its own area.
float dotShape(vec2 f,float t,float k,float pg){
  t=clamp(t,0.,.88);
  if(t<.012)return 0.;
  vec2 a=abs(f);
  float r=length(f);
  float c=r-sqrt(t/PI);
  float s=max(a.x,a.y)-.5*sqrt(t);
  float L=.47,w=L-sqrt(max(L*L-.25*t,0.));
  float x=min(max(a.x-L,a.y-w),max(a.y-L,a.x-w));
  float d=k<.5?mix(c,s,k*2.):mix(s,x,sat(k*2.-1.));
  // Light tones print as small open rings, as in the reference.
  float hollow=smoothstep(.12,.42,k)*(1.-smoothstep(.26,.44,t));
  float ring=max(r-sqrt(t/PI+.0256),.16-r);
  d=mix(d,ring,hollow);
  return mix(fillAA(d,pg),t,smoothstep(.35,.80,pg));
}

// Screen the two paper polarities separately. Interpolating t and 1-t
// before screening would erase all anatomy at the midpoint.
// One dotShape call. A runtime pass count keeps ANGLE from inlining the
// shape twice, once for the key and once for the ghost drum.
vec2 screenTone(vec2 f,float t,float shape,float pg,float wob,float bite){
  float key=0.,ghost=0.;
  float duo=sat(smoothstep(.45,.95,uVar1.z)+.52*gIB.y);
  vec2 drumOff=uVar1.z*vec2(.34,-.22)+.22*gIB.y*vec2(cos(uInstPhase.z),sin(uInstPhase.z));
  bool engraved=shape>1.2;
  int n=1+(duo>0.?1:0);
  for(int i=0;i<n;i++){
    if(i==0 && engraved){
      float coverage=clamp(t*bite,0.,.86);
      key=mix(fillAA(abs(f.y+wob)-.5*coverage,pg),sat(t),smoothstep(.35,.8,pg))*step(.02,t);
      continue;
    }
    vec2 ff=f;
    float tt=t,kk=shape;
    if(i>0){
      ff=fract(f+.5+drumOff)-.5;
      tt=.62*sat(1.6*t)*(1.-smoothstep(.62,.92,t));
      kk=min(shape,1.)*.5;
    }
    float cover=dotShape(ff,tt,kk,pg);
    if(i==0) key=cover;
    else ghost=cover*duo;
  }
  return vec2(key,ghost);
}

// The alphabet. Every sign is built from three plates: an outer figure, an inner
// figure and a core. Fold counts are data, so each plate takes one angle only.
vec2 foldA(float r,float a,float n){
  float s=TAU/max(n,1.),w=mod(a+.5*s,s)-.5*s;
  return r*vec2(cos(w),sin(w));
}
float outerD(int t,vec2 f){
  float r=length(f),a=ang(f);
  vec2 b=abs(f);
  float hi=max(b.x,b.y),lo=min(b.x,b.y);
  float n=(t==2||t==3)?8.:(t==4?12.:(t==9?24.:(t==16?6.:4.)));
  vec2 q=foldA(r,a+(t==6?PI*.25:0.),n);
  float s=abs(q.y);
  float dist=1.;
  switch(t){
  case 0: dist=abs(r-.355)-.045; break;
  case 1: dist=max(abs(r-.355)-.056,.045-s); break;
  case 2: dist=max(abs(r-.355)-.050,.032-s); break;
  case 3: dist=length(q-vec2(.355,0.))-.066; break;
  case 4: dist=length(q-vec2(.370,0.))-.046; break;
  case 5: dist=abs(r-(.365+.036*cos(8.*a)))/1.2-.026; break;
  case 6: dist=min(max(s-.034,q.x-.36),length(q-vec2(.365,0.))-.074); break;
  case 7: dist=max(abs(hi-.270)-.052,.070-lo); break;
  // 8 Bhupura: a square wall with four gates, each with posts and a lintel.
  case 8: dist=min(max(abs(hi-.290)-.024,.078-lo),
    min(max(abs(lo-.102)-.024,abs(hi-.335)-.062),max(abs(hi-.388)-.020,lo-.126))); break;
  // 9 Vernier limb: two rings and twenty-four graduations.
  case 9: dist=min(min(abs(r-.388)-.017,abs(r-.292)-.012),
    max(s-.010,abs(q.x-.340)-.040)+.03*gFine); break;
  // 10 Double mandorla: two vesicas crossed at a right angle.
  case 10: dist=min(abs(length(vec2(b.x+.37,b.y))-.54),abs(length(vec2(b.x,b.y+.37))-.54))-.020; break;
  // 11 Eclipse: the crescent left over when one disc covers another.
  case 11: dist=max(r-.385,.300-length(f-vec2(.088,0.))); break;
  // 12 Folded infinity: two figures of eight, woven over and under.
  case 12: {
    float e=abs(length(vec2(b.x-.19,b.y))-.17)-.027,g=abs(length(vec2(b.x,b.y-.19))-.17)-.027;
    dist=b.x+b.y>.19?min(e,max(g,.022-e)):min(g,max(e,.022-g)); break;
  }
  // 13 Ouroboros: a scaled body that swells toward the head and bites its tail.
  case 13: {
    float body=abs(r-.33)-(.014+.040*(a+PI)/TAU)*(1.+.18*cos(26.*a));
    float head=length((f-vec2(-.33,-.030))*vec2(1.,.8))-.068;
    dist=max(min(body,head),.020-length(f-vec2(-.345,-.045))); break;
  }
  // 14 Twin orbit: two spiral arms that never meet.
  case 14: dist=max(abs(fract(r/.105-a/PI)-.5)*.105-.025,max(r-.400,.095-r)); break;
  // 15 Compass star: four long rays over four short ones, open at the heart.
  case 15: dist=max(min((s-(.41-q.x)*.274)*.964,
    ((q.x-s)*.70710678-(.29-(q.x+s)*.70710678)*.35)*.944),.075-r); break;
  // 16 Hexagram crown: two triangles as lines, a pearl in every notch.
  case 16: dist=min(min(abs(q.x-.185),abs(.5*q.x+.8660254*s-.185))-.017,
    length(vec2(q.x,s)-vec2(.300,.173))-.030); break;
  // 17 Labyrinth: three walls, their doors on opposite sides.
  case 17: {
    float east=.055-b.y,door=min(east,f.x),back=min(east,-f.x);
    float maze=min(max(abs(r-.380)-.022,door),max(abs(r-.280)-.022,back));
    maze=min(maze,max(abs(r-.180)-.022,door));
    dist=min(maze,min(max(b.x-.020,abs(f.y-.330)-.050),max(b.x-.020,abs(f.y+.230)-.050))); break;
  }
  }
  return dist;
}
float innerD(int t,vec2 f){
  float r=length(f),a=ang(f);
  vec2 b=abs(f);
  float hi=max(b.x,b.y),lo=min(b.x,b.y);
  float n=t==1?8.:(t==8?20.:(t==12?12.:((t==10||t==13)?3.:4.)));
  vec2 q=foldA(r,a+(t==7?PI*.25:(t==10?PI*.5:(t==13?-PI*.5:0.))),n);
  float s=abs(q.y);
  float dist=1.;
  switch(t){
  case 0: dist=max(s-.022,q.x-.31); break;
  case 1: dist=max(s-.018,max(q.x-.30,.05-q.x)); break;
  case 2: dist=abs(r-.185)-.030; break;
  case 3: dist=abs(b.x+b.y-.265)*.70710678-.026; break;
  case 4: dist=max(.300-length(b-vec2(.300)),hi-.29); break;
  case 5: dist=max(lo-.058,hi-.235); break;
  case 6: dist=(r-(.03+.23*abs(cos(2.*a))))/1.7; break;
  case 7: dist=length(q-vec2(.17,0.))-.052; break;
  // 8 Counter-vernier: twenty marks that beat against the twenty-four outside.
  case 8: dist=min(abs(r-.175)-.014,max(s-.011,abs(q.x-.225)-.036)+.03*gFine); break;
  // 9 Trishul: a trident on a barred staff.
  case 9: {
    float d=max(b.x-.022,b.y-.300);
    d=min(d,max(abs(length(f-vec2(0.,.11))-.145)-.022,f.y-.11));
    d=min(d,max(abs(b.x-.145)-.022*sat((.27-f.y)/.07),abs(f.y-.19)-.080));
    dist=min(d,max(abs(f.y+.14)-.020,b.x-.090)); break;
  }
  // 10 Micro-yantra: three nested triangles, up, down and up again.
  case 10: dist=min(min(abs(q.x-.128),abs(.5*q.x+.8660254*s-.096)),abs(q.x-.052))-.013; break;
  // 11 Resonance: a tuning fork and the two waves it sends out.
  case 11: {
    float d=max(abs(length(f-vec2(0.,-.02))-.085)-.020,f.y+.02);
    d=min(d,max(abs(b.x-.085)-.020,abs(f.y-.095)-.117));
    d=min(d,max(b.x-.020,abs(f.y+.195)-.092));
    dist=min(d,max(min(abs(r-.205),abs(r-.270))-.012,(b.y-.5*b.x)*.89)); break;
  }
  // 12 Corona: twelve rays around a covered sun.
  case 12: dist=min(abs(r-.125)-.020,max(s-(.285-q.x)*.22,.165-q.x)); break;
  // 13 Triple vesica: three open leaves on one stem.
  case 13: dist=abs(length(vec2(q.x-.15,s+.11))-.186)-.015; break;
  // 14 Twin moon: two crescents back to back, each holding a pearl.
  case 14: dist=min(max(length(vec2(b.x-.150,f.y))-.130,.112-length(vec2(b.x-.205,f.y))),
    length(vec2(b.x-.205,f.y))-.034); break;
  // 15 Stepped gate: a terraced cross around a square court.
  case 15: dist=max(min(max(lo-.060,hi-.260),max(lo-.130,hi-.190)),.085-hi); break;
  }
  return dist;
}
float coreD(int t,vec2 f){
  float r=length(f);
  vec2 b=abs(f);
  float dist=1.;
  switch(t){
  case 0: dist=r-.060; break;
  case 1: dist=(b.x+b.y-.100)*.70710678; break;
  case 2: dist=abs(r-.085)-.022; break;
  case 3: dist=max(b.x,b.y)-.050; break;
  // 4 watcher, 5 three seeds, 6 sight, 7 flame.
  case 4: dist=min(abs(length(vec2(f.x,b.y+.07))-.12)-.013,r-.022); break;
  case 5: dist=length(foldA(r,ang(f)-PI*.5,3.)-vec2(.070,0.))-.030; break;
  case 6: dist=min(max(min(b.x,b.y)-.013,max(b.x,b.y)-.105),abs(r-.060)-.012); break;
  case 7: dist=min(length(f+vec2(0.,.02))-.048,max((b.x+.45*(f.y-.110))*.91,-.02-f.y)); break;
  }
  return dist;
}
// Eighteen seals of our own, as outer, inner and core. 16 and 8 leave a plate out.
const ivec3 HOUSE[18]=ivec3[18](
  ivec3(8,10,0),   // Sri Bindu Micro-Yantra
  ivec3(9,8,6),    // Astrolabe Vernier
  ivec3(10,13,4),  // Double Vesica Mandorla
  ivec3(5,9,8),    // Trishul Cipher
  ivec3(12,16,5),  // Folded Infinity Knot
  ivec3(11,12,0),  // Harmonic Eclipse Seal
  ivec3(17,16,0),  // Labyrinth Gate
  ivec3(15,2,0),   // Octagonal Compass Star
  ivec3(14,16,0),  // Twin Orbit Spiral
  ivec3(16,16,6),  // Hexagram Crown
  ivec3(4,11,8),   // Resonance Fork
  ivec3(13,12,4),  // Serpent Sun
  ivec3(3,14,1),   // Twin Moon Rosary
  ivec3(8,15,7),   // Stepped Fire Temple
  ivec3(1,13,7),   // Triple Flame
  ivec3(15,7,2),   // Star Well
  ivec3(13,9,8),   // Serpent Staff
  ivec3(9,10,0));  // Measured Yantra
// Four families, read from the geometry: 0 cross, 1 ring, 2 star, 3 diamond.
const uint outerInk=${inkBits(1,0,2,2,2,1,0,3,3,1,2,1,0,0,1,2)};
const uint innerInk=${inkBits(0,2,1,3,2,0,2,1,1,0,2,0,2,3,1,3)};
const uint coreInk=${inkBits(1,3,1,3,0,2,0,2,0)};
int family(uint inks,int plate){return int((inks>>(2*(plate&15)))&3u);}
// Ink and weight per family. Crosses carry the full primary, rings hold a quieter
// secondary, stars spark in the accent, diamonds overprint two inks into a fourth.
vec3 drum(int k){
  return k==0?vec3(1.,0.,0.):(k==1?vec3(0.,.70,0.):(k==2?vec3(0.,0.,.94):vec3(.78,.60,0.)));
}
vec2 slip(int k){
  float m=.060*uVar1.z;
  float ca=uInstPhase.z+float(k)*2.0943951;
  return m*(k==1?vec2(-.7,.8):(k==2?vec2(.1,-1.):vec2(1.,.4)))+.024*gIB.y*vec2(cos(ca),sin(ca));
}

// One sign: three plates and a black key. xyz are ink coverages, w is the key.
// Inside the pupil the sign is cut out of the key and its family ink shines through.
// The outer plate alone has a second impression. Keep one distance call
// per geometry library so ANGLE can share it across the two impressions.
vec4 sigil(vec2 f,float pg,ivec2 id,int lv,bool black,bool seal){
  vec3 h=h3(id.x,id.y,31+lv),k=h3(id.x,id.y,57+lv),m=h3(id.x,id.y,83+lv);
  float rich=uVar1.y;
  gFine=smoothstep(.030,.055,pg);
  // Most signs are house seals, the rest are free marriages of the same plates.
  // The rings around the iris walk through all eighteen in order.
  bool house=seal||m.y<.72;
  int hs=seal?wrapi(id.x*7+id.y*5,18):clamp(int(h.x*18.),0,17);
  ivec3 trio=house?HOUSE[hs]:ivec3(hs,clamp(int(h.y*16.),0,15),clamp(int(h.z*8.),0,7));
  int ot=trio.x,it=trio.y,ct=trio.z;
  // One continuous turn, shared with the neighbours. Outer and inner plates
  // counter-rotate. The kick never reaches an angle.
  float a0=gSwirl+.30*(m.z-.5);
  float a1=-a0+.8*uCam.w*(m.x-.5);
  mat2 M0=rot(a0),M1=rot(a1);
  vec4 result=vec4(0.);
  if(lv<2){
    // Simplest marks use only a diamond, a ring, a cross or a dot.
    int q=clamp(int(h.x*4.),0,3);
    vec2 b=abs(f);
    float r=length(f);
    float d=q==0?(b.x+b.y-.100/.34)*.70710678:q==1?abs(r-.27)-.085:
            q==2?max(min(b.x,b.y)-.058/.62,max(b.x,b.y)-.235/.62):r-.20;
    float c=fillAA(d,pg);
    int kin=q==0?3:(q==1?1:(q==2?0:2));
    result=black?vec4(0.,0.,0.,c):vec4(drum(kin)*c,0.);
  } else {
    if(black){
      if(it>15)it=clamp(int(h.y*16.),0,15);
      if(it==1)it=3;
    }
    int ka=ot<16?family(outerInk,ot):ot-14;
    int kb=it<16?family(innerInk,it):2;
    int kc=family(coreInk,ct);
    vec2 base=M0*(f+(black?vec2(0.):slip(ka)));
    vec2 echo=house?base+M0*vec2(.013,-.010):rot(PI*.125)*(M0*(f+slip(kb)));
    float d0=1.,d3=1.;
    int pulls=black?1:2;
    for(int q=0;q<pulls;q++){
      float d=outerD(ot,q==0?base:echo);
      if(q==0)d0=d;else d3=d;
    }
    float d1=innerD(it,M1*(f+(black?vec2(0.):slip(kb))));
    if(black){
      float o=fillAA(min(d0,length(f)-.335),pg);
      float hole=fillAA(d1,pg);
      hole=max(hole*(1.-fillAA(length(f)-.052,pg)),0.)*step(k.x,.80);
      result=vec4(drum(kb)*hole,o*(1.-hole));
    } else {
      float d2=coreD(ct,f+slip(kc));
      float first=fillAA(d0,pg),second=fillAA(d3,pg),heart=0.;
      vec3 cov=drum(ka)*first;
      if(house||k.x<.40+.75*rich)
        cov=max(cov,drum(kb)*fillAA(d1,pg));
      if(house||k.y<.15+.85*rich)
        cov=max(cov,drum(kc)*fillAA(d2,pg));
      if(house){
        // The next drum lands a hair beside the first and shows only as a sliver
        // of colour. An obsidian grain closes the core.
        cov=max(cov,.85*drum(ka).zxy*max(second-first,0.));
        heart=.92*fillAA(d2+.030,pg);
      } else if(k.z<.62*rich){
        // A second pull of the same block, turned, on the next drum and with less pressure.
        cov=max(cov,.55*drum(ka).zxy*second*step(1.,float(ot)));
      }
      result=vec4(cov,heart);
    }
  }
  return result;
}

// Where signs live. Positive inside. Starts as the pupil, melts, then fills the frame.
float blob(vec2 c){
  vec2 d=c-gC;
  if(gMelt==0.)return gRad-length(d);
  if(d.y<0.)d.y/=1.+gDrip*runnel(c.x);
  float lump=vnoise(c*3.1+vec2(1.7,.15*gT),8)-.5;
  return gRad+gMelt*(.20+.42*lump)-length(d*vec2(mix(1.,.66,gMelt),1.));
}

void main(){
  float asp=uSize.x/max(uSize.y,1.);
  vec2 p=(uv-.5)*vec2(asp,1.)*2.;
  float fit=max(1.,.95/max(asp,.1));
  float T=.47*uTime+uPanini.z;
  gT=T;
  gKick=smoothstep(.12,.9,uAudio.w);
  gHit=pulse();
  gIA=instA();
  gIB=instB();
  // Concentric rings around the gaze, drifting on the clock. Snare and hihat sparkle the screen.
  float ringW=0.,dotSpark=0.;
  gSwirl=0.;gFine=0.;gIris=0.;
  int comp=int(floor(uVar0.x+.5));
  // Keep both pupils in view on square panels and short portrait screens.
  if(comp==1)fit=max(fit,asp>=.9?1.52/max(asp,.9):1.55);
  float rows=max(uVar0.y,4.),shape=uVar0.z,dep=uVar0.w,meltP=uVar1.x;

  vec3 P=swatch(uVarPrimary,uColPrimary),S=swatch(uVarSecondary,uColSecondary);
  vec3 A=swatch(uVarAccent,uColAccent),Vd=swatch(uVarVoid,uColVoid);
  float vivid=sat(.68+.55*uResonance);
  P=mix(vec3(lum(P)),P,vivid);S=mix(vec3(lum(S)),S,vivid);A=mix(vec3(lum(A)),A,vivid);
  float pol=smoothstep(.10,.30,lum(Vd));

  // ---- choreography: look, melt, dive, read, return ----
  float ph=fract(T/34.);
  float dive=smoothstep(.40,.60,ph)*(1.-smoothstep(.78,.96,ph));
  float full=smoothstep(.55,1.,dep);
  gMelt=smoothstep(.33,.50,ph)*(1.-smoothstep(.85,.985,ph))*sat(1.6*meltP);
  gMelt=max(gMelt,dive*full);
  gDrip=meltP*gMelt*(.55+.90*uFlow);
  gOpen=.5+.5*sin(.19*T+1.2);
  float bl=abs(fract(.047*T+.10)-.5);
  gBlink=(1.-smoothstep(.003,.020,bl))*(1.-gMelt);

  // Gaze: slow orbit from the camera, plus a wandering of its own. Two unrelated
  // sines per axis never repeat within a visit and never jump.
  vec2 roam=vec2(.31*sin(.21*T+.4)+.17*sin(.37*T+2.1),.29*sin(.17*T+1.7)+.19*sin(.31*T));
  gC=vec2(.20*sin(uCam.x),.03-.13*clamp(uCam.y-.12,-1.,1.))+vec2(.085,.035)*roam+.030*uNeural.xy;
  gPup=.160*(1.+.05*uAudio.y+.06*sin(.37*T)+.14*gIA.y*(.65+.35*sin(uInstPhase.x))-.045*gIA.x);
  if(comp==3){gPup=.19*(1.+.08*gIA.y*(.65+.35*sin(uInstPhase.x)));gC*=.35;}

  vec2 pz=card(p,0.,.42)*fit;
  float rPowI=clamp(uRift.w,0.,1.5);
  float rShockI=max(uRiftMeta.z,0.)*fit;
  float rTearI=clamp(uRiftMeta.w,0.,1.25);
  float rSignI=mod(floor(uRiftMeta.x),2.)<.5?1.:-1.;
  vec2 rPz=vec2(0.);
  float rRingI=0.,rCoreI=0.;
  if(rPowI>.001){
    rPz=card((uRift.xy-.5)*vec2(asp,1.)*2.,0.,.42)*fit;
    float rDI=length(pz-rPz);
    rRingI=exp(-14.*(rDI-rShockI)*(rDI-rShockI));
    rCoreI=exp(-rDI*rDI/max(.06+.18*rTearI,.04));
    gC=mix(gC,clamp(rPz*.65,vec2(-.85),vec2(.85)),sat(.45*rPowI*(.45+.55*rTearI)));
    gPup=clamp(gPup*(1.+.28*rRingI*rPowI),.08,.34);
    pz=riftWarp(pz,rPz,rShockI,rTearI,rPowI*.92,uRiftMeta.x);
  }
  float px0=foot(pz);
  float cam=max(uCam.z,.5)/2.65;
  vec3 paperC=Vd;
  vec4 cov=vec4(0.);
  vec2 lightPrint=vec2(0.),darkPrint=vec2(0.);
  bool red=false;
  // Both pictures call sigil once, after this branch, so the plate loop is not copied.
  bool useSigil=false;
  vec2 sigUV=vec2(0.);
  float sPg=1.,sGate=1.;
  ivec2 sId=ivec2(0);
  int sLv=0;
  bool sBlack=false,sSeal=false;
  float sMask=0.;

  if(comp==2){
    // ---- the alphabet alone ----
    float g=2.*fit/rows;
    float zoom=1.+.9*dep*sin(.13*T);
    vec2 drift=vec2(.030,.017)*T;
    vec2 x=pz*zoom+drift;
    float px=px0*zoom;
    vec2 eye=drift+vec2(.62*min(asp,1.8)*.55*sin(.11*T),.34*sin(.17*T+.8));
    ivec2 id2=ivec2(floor(x/(2.*g)));
    bool big=h3(id2.x,id2.y,71).x<.55*meltP+.02;
    float cs=big?2.*g:g;
    ivec2 id=big?id2:ivec2(floor(x/cs));
    vec2 c=(vec2(id)+.5)*cs;
    // A sign closes, changes ink and opens again as the dark pupil passes over it.
    float rim=length(c-eye)-(.36+.02*uAudio.y+.055*gHit.x+.06*gIA.y*(.65+.35*sin(uInstPhase.x)));
    ringW=.5+.5*cos(TAU*(2.6*length(x-eye)-.30*T));
    float grow=(.88+.10*uDensity+.06*gHit.x)*mix(.14,1.,smoothstep(0.,.085,abs(rim)));
    gSwirl=.11*T-1.5*length(c-eye)+.30*gIA.w*sin(uInstPhase.y+2.2*(gIB.z-.45)-1.8*length(c-eye))+rSignI*rPowI*(1.8*rRingI+.90*rTearI);
    useSigil=true;
    sigUV=(x-c)/(cs*grow);
    sPg=px/(cs*grow);
    sId=id;
    sLv=big?4:2;
    sBlack=rim<0.;
    sGate=step(.035,h3(id.x,id.y,73).x);
  } else {
    // ---- one grid for the eye and its signs ----
    float Z=exp(log(max(1.2,rows/40.))*dive*dep);
    float q=1.;
    vec2 x;
    if(comp==1){
      if(asp>=.9){
        q=1.28;
        x=pz/Z+vec2(.90+gC.x/q,gC.y/q)*dive;
        x=vec2((abs(x.x)-.90)*q,x.y*q);
      } else {
        q=1.10;
        x=pz/Z+vec2(gC.x/q,.95+gC.y/q)*dive;
        x=vec2(x.x*q,(abs(x.y)-.95)*q);
      }
    } else {
      x=pz/Z+gC*dive;
    }
    // Footprint from the map before the mirror, which has the same scale.
    float px=px0*q/Z;
    // Bass dilates the pupil. The space around the gaze is stretched instead of the radius,
    // so dots and signs swell along with it and no cell ever changes its size class on a beat.
    // The limbus at .385 stays put, and the stretch is monotone up to the full 1.5.
    vec2 gd=x-gC;
    float gr=length(gd);
    float bassPull=.28*gHit.x+.22*gIA.y*(.6+.4*sin(3.2*gr-uInstPhase.x))+.10*gIA.x;
    float pull=1./(1.+bassPull*(1.-.75*dive)*(1.-smoothstep(.16,.42,gr)));
    x=gC+gd*pull;
    px*=pull;
    ringW=.5+.5*cos(TAU*(5.2*gr-.30*T));
    float g=2.*fit*q/rows;
    gRad=gPup+dive*full*1.20*fit*q*cam*length(vec2(asp,1.))/Z;

    vec2 c4=(floor(x/(4.*g))+.5)*4.*g,c2=(floor(x/(2.*g))+.5)*2.*g,c1=(floor(x/g)+.5)*g;
    float b4=blob(c4),b2=blob(c2),b1=blob(c1);
    int lv=0;
    vec2 c=c1;
    float cs=g,bb=b1;
    if(b4>1.6*g){lv=4;c=c4;cs=4.*g;bb=b4;}
    else if(b2>.40*g){lv=2;c=c2;cs=2.*g;bb=b2;}
    else if(b1>0.&&gMelt>.04){lv=1;}
    float core=length((c-gC)*vec2(1.,1.+.35*gMelt));
    float rim=core-gPup*(1.+.10*gMelt);
    bool black=rim<0.||gMelt<.04;
    if(lv==1&&black&&gMelt<.5)lv=0;

    bool inside=true;
    if(comp==3)inside=max(abs(c1.x),abs(c1.y))<.86;
    if(lv>0){
      ivec2 id=ivec2(floor(c/cs));
      // A sign blossoms from the moment its cell is taken and folds up before a
      // larger one takes over, so no size ever switches at full scale.
      float bloom=smoothstep(0.,.9*g,bb-(lv==4?1.6*g:(lv==2?.40*g:0.)));
      if(lv==2)bloom*=smoothstep(0.,.9*g,1.6*g-b4);
      if(lv==1)bloom*=smoothstep(0.,.5*g,.40*g-b2);
      float grow=(.90+.10*uDensity+.055*gHit.x)*mix(black?.72:(lv==1?.62:.42),1.,bloom);
      float flip=mix(.35,1.,smoothstep(0.,.035,abs(rim)));
      grow*=mix(1.,flip,smoothstep(.04,.20,gMelt));
      gSwirl=.11*T-2.2*length(c-gC)+.32*gIA.w*sin(uInstPhase.y+2.2*(gIB.z-.45))+rSignI*rPowI*(1.8*rRingI+.90*rTearI);
      useSigil=true;
      sigUV=(x-c)/(cs*grow);
      sPg=px/(cs*grow);
      sId=id;
      sLv=lv;
      sBlack=black;
      sGate=black?1.:step(.05,h3(id.x,id.y,73).x);
      red=comp==3;
    } else if(inside){
      bool engraved=shape>1.2;
      vec2 f=(x-c1)/g;
      vec2 at=engraved?vec2(x.x,c1.y):c1;
      float t=comp==3?lessonTone(at):eyeTone(at);
      float pg=px/g,wob=0.,bite=1.;
      ivec2 dId=ivec2(floor(x/g));
      vec3 dh=h3(dId.x,dId.y,193);
      float hatTwinkle=sq(.5+.5*sin(TAU*dh.x+2.6*uInstPhase.w+4.*dh.y))*step(.58,dh.z)*gIB.x;
      dotSpark=(hatTwinkle+.70*ringW*ringW*gIA.z)*(1.-smoothstep(.35,.75,pg))+sat((rRingI*1.15+.55*rCoreI)*rPowI);
      // On dark paper light is what gets printed, so the tone turns over.
      float solar=sat(.72*t+.42*(1.-abs(2.*t-1.)));
      vec2 tones=mix(vec2(t,1.-t),vec2(solar),sat(uVar1.w))*(.80+.40*uDensity+.20*gHit.x+.18*dotSpark);
      if(engraved){
        wob=.10*(vnoise(vec2(x.x*7.,c1.y*31.),12)-.5);
        bite=.90+.20*vnoise(x*vec2(21.,60.),13);
      }
      // One screenTone call for both paper polarities.
      int passes=(pol>0.?1:0)+(pol<1.?1:0);
      int pass0=pol>0.?0:1;
      for(int i=0;i<passes;i++){
        int pass=pass0+i;
        vec2 screened=screenTone(f,pass==0?tones.x:tones.y,shape,pg,wob,bite);
        if(pass==0) lightPrint=screened; else darkPrint=screened;
      }

      // Two rings of seals orbit the pupil, one set into the iris and one
      // riding the limbus, in opposite directions. The lids cover them, the melt
      // dissolves them, and they borrow the one sigil call below.
      float leave=1.-smoothstep(0.,.22,gMelt);
      vec2 dq=x-gC;
      float dr=length(dq);
      bool inlay=dr<.340;
      float R=inlay?.295:.386,N=inlay?24.:34.;
      if(comp<2&&leave>.02&&abs(dr-R)<.042){
        float orbit=inlay?.050*T:.3-.034*T;
        int slot=wrapi(int(floor((ang(dq)-orbit)*N/TAU+.5)),int(N+.5));
        float turn=float(slot)*TAU/N,seat=turn+orbit;
        vec2 up=vec2(cos(seat),sin(seat)),cS=gC+R*up;
        float su=(cS.x+.04)/1.16,arc=1.-su*su,yL=-.05-.335*arc;
        float yU=mix(-.05+.545*arc,yL+.015,gBlink);
        float space=min(yU-cS.y,cS.y-yL);
        float grow=leave*smoothstep(.010,.085,space)*(.92+.08*uDensity);
        grow*=.93+.07*sin(.6*T+3.*turn);
        if(grow>.04){
          float size=(inlay?.075:.069)*grow;
          vec2 e=(x-cS)/size;
          sigUV=vec2(dot(e,vec2(up.y,-up.x)),dot(e,up));
          sPg=px/size;
          sMask=fillAA(length(sigUV)-.47,sPg);
          sId=ivec2(slot,inlay?401:402);
          sLv=4;
          sBlack=inlay&&wrapi(slot,3)==0;
          sSeal=true;
          useSigil=true;
          gSwirl=.45*sin(.23*T+2.*turn)+.30*gIA.w*sin(uInstPhase.y+2.2*(gIB.z-.45)+turn);
          sGate=sMask;
          lightPrint*=1.-sMask;
          darkPrint*=1.-sMask;
        }
      }
    }
  }
  if(useSigil) cov=sigil(sigUV,sPg,sId,sLv,sBlack,sSeal)*sGate;

  // ---- printing: transmission on light paper, emission on dark ----
  vec3 lightC=paperC;
  vec3 inv=1./max(paperC,vec3(.02));
  // The signs are jewels: their inks sit a little further from grey than the drums do.
  // Air drives the chroma further, on paper and on dark stock alike.
  float jewel=1.16+.42*gHit.z+.24*gHit.w;
  vec3 jP=max(mix(vec3(lum(P)),P,jewel),vec3(0.));
  vec3 jS=max(mix(vec3(lum(S)),S,jewel),vec3(0.));
  vec3 jA=max(mix(vec3(lum(A)),A,jewel),vec3(0.));
  vec3 tP=clamp(jP*inv,0.,1.),tS=clamp(jS*inv,0.,1.),tA=clamp(jA*inv,0.,1.);
  float own=smoothstep(.52,.60,uVar1.z);
  vec3 keyL=mix(vec3(.014,.013,.014),P*.92,own);
  vec3 keyD=mix(mix(vec3(.77,.73,.61),A,.70),P,own);
  // The halftone is the archive: warm soot on paper, hushed silver on dark.
  // Editions that print the eye in their own coloured ink keep that ink.
  vec3 sootL=mix(vec3(.030,.026,.022),P*.92,own);
  vec3 sootD=mix(keyD,lum(keyD)*vec3(1.03,1.,.93),.42*(1.-own));
  // The iris itself takes a jewel ink, so the eye has a colour before it melts.
  sootL=mix(sootL,.58*jP,.62*gIris);
  sootD=mix(sootD,1.10*jP,.62*gIris);
  // Snare, hihat and drop sparkle and ring outward through the halftone dots.
  float ringHit=ringW*ringW*sat(.62*gHit.y+.40*gHit.w+.55*gIA.z);
  if(rPowI>.001) ringHit=max(ringHit,sat((rRingI*1.2+.45*rCoreI)*rPowI));
  vec3 ringInk=mix(jP,jA,sat(.35+.45*gHit.z+.35*gIA.w*(gIB.z-.45)));
  if(!red){
    sootL=mix(sootL,.72*ringInk,.80*ringHit);
    sootD=mix(sootD,1.25*ringInk+.18*keyD,.70*ringHit);
    sootL=mix(sootL,.76*jA,sat(.72*dotSpark));
    sootD=mix(sootD,1.28*jA+.16*keyD,sat(.72*dotSpark));
  }
  sootD*=1.+.35*(gHit.y+.55*gIA.z)*ringW+.25*gHit.w+.28*dotSpark;
  // The square lesson has one red point and no other colour inside it.
  if(red){keyL=mix(keyL,A,smoothstep(0.,.02,maxc(A)));keyD=A;cov=vec4(0.,0.,0.,sBlack?cov.w:0.);}
  lightC*=mix(vec3(1.),tP,cov.x);
  lightC*=mix(vec3(1.),tS,cov.y);
  lightC*=mix(vec3(1.),tA,cov.z);
  lightC*=mix(vec3(1.),clamp(S*inv,0.,1.),lightPrint.y);
  lightC=mix(lightC,keyL,.97*cov.w);
  lightC=mix(lightC,sootL,.97*lightPrint.x);
  // On dark paper an accent lights the inks.
  vec3 darkC=Vd+(1.10+.10*gKick+.45*gHit.y+.35*gHit.w)*(jP*cov.x+jS*cov.y+jA*cov.z)+.75*S*darkPrint.y;
  darkC=mix(darkC,max(keyD,.45*darkC),.97*cov.w);
  darkC=mix(darkC,max(sootD,.45*darkC),.97*darkPrint.x);
  vec3 col=mix(darkC,lightC,pol);

  col*=mix(.88+.24*uLight,.92+.13*uLight,pol);
  if(rPowI>.001){
    float irBand=sat((rRingI*.9+.4*rCoreI*rTearI)*rPowI);
    col=mix(col,mix(jP,jA,.55)*mix(1.15,.92,pol),irBand*.52);
  }
  col*=1.+paperGrain()*mix(.7,1.,pol);
  col=ink(gamut(col));
  color=vec4(col*min(1.,.8398/max(maxc(col),1.e-4)),1.);
}
`;

// =========================================================================
// Worlds
// =========================================================================
export const WORLDS = [
  {
    id: 'opart-strata',
    name: 'Op Art Strata',
    short: 'Strata',
    renderer: 'glsl',
    source: { handle: '@eko3316', url: 'https://x.com/eko3316/status/2134313494723899397' },
    defaultWarp: 2,
    macroBias: [0.55, 0.50, 0.60, 0.60],
    variations: [
      V(0, 'poster-wall', 'Poster Wall', 'Dots and corridors, pasted over each other', [2, 26, .09, .52, .35, .40, .70, 0], [.012, .011, .014], [.72, .035, .035], [.79, .62, .03], [.02, .36, .40]),
      V(1, 'infinity-room', 'Infinity Room', 'One dot, repeated until it is a place', [1, 10, .14, 1, 0, 0, .15, 0], [.008, .007, .007], [.79, .54, .02], [.74, .08, .025], [.78, .72, .56]),
      V(2, 'checker-passage', 'Checker Passage', 'The floor bends before you arrive', [2, 16, .10, .10, 0, .15, 0, 2], [.010, .010, .012], [.76, .75, .72], [.04, .13, .52], [.70, .05, .07]),
      V(3, 'squeegee-choir', 'Squeegee Choir', 'Wet stripes dragged across a long afternoon', [1, 44, .07, .22, 0, .10, 1, 1], [.030, .028, .034], [.10, .24, .36], [.66, .20, .13], [.70, .66, .52]),
      V(4, 'neon-noir', 'Neon Noir', 'A wet street printed in two colours', [3, 30, .08, .38, .20, .55, .10, 4], [.006, .005, .012], [.01, .60, .74], [.78, .03, .40], [.70, .72, .76]),
      V(5, 'exhibition-1926', 'Exhibition 1926', 'Archival inks on heavy board', [1, 14, .16, .28, .50, .25, .45, 0], [.74, .69, .57], [.60, .07, .04], [.04, .12, .30], [.70, .46, .06]),
      V(6, 'target-practice', 'Target Practice', 'Rings falling through larger rings', [4, 18, .12, .30, 1, 0, .20, 0], [.014, .018, .034], [.74, .16, .06], [.76, .71, .60], [.06, .32, .46]),
      V(7, 'cube-street', 'Cube Street', 'Three stripes persuade you it is deep', [2, 20, .08, .12, .10, 0, .05, 3], [.012, .016, .022], [.76, .32, .08], [.06, .24, .40], [.78, .73, .60]),
      V(8, 'terrazzo-morning', 'Terrazzo Morning', 'Pale chips scattered on a cool floor', [1, 12, .11, .80, .25, .10, .60, 0], [.75, .735, .70], [.68, .42, .38], [.38, .56, .50], [.74, .60, .32]),
      V(9, 'ink-and-vermilion', 'Ink and Vermilion', 'Black does the work, red signs it', [2, 34, .10, .34, .40, .60, .55, 0], [.010, .010, .011], [.77, .75, .70], [.75, .075, .025], [.30, .29, .28]),
    ],
    fragmentSource: OPART,
  },
  {
    id: 'spectral-salvo',
    name: 'Spectral Salvo',
    short: 'Salvo',
    renderer: 'glsl',
    source: { handle: '@tuukzs', url: 'https://x.com/tuukzs/status/2134822048467665318' },
    defaultWarp: 3,
    macroBias: [0.52, 0.55, 0.62, 0.66],
    variations: [
      V(0, 'salvo', 'Salvo', 'A logarithm, fired in every colour', [4, 1, 0, 0, .022, .045, .45, 1], [.001, .001, .001], [.10, .50, .95], [.90, .12, .42], [.95, .93, .86]),
      V(1, 'twin-vortex', 'Twin Vortex', 'What one drain loses, the other keeps', [5, 2, .55, 0, .020, .026, .40, .45], [.001, .001, .004], [.12, .30, .95], [.70, .16, .80], [.90, .94, 1]),
      V(2, 'lissajous-choir', 'Lissajous Choir', 'Slow knots rising in a round', [6, 0, 0, 1, .018, .022, .55, .30], [.002, .001, .004], [.36, .22, .92], [.04, .62, .70], [1, .88, .64]),
      V(3, 'crystal-floor', 'Crystal Floor', 'Polar tiles, exact to the last ring', [8, 3, 0, 2, .014, .018, .30, .20], [.001, .003, .004], [.08, .58, .66], [.10, .22, .44], [.88, 1, .96]),
      V(4, 'the-same-door', 'The Same Door', 'You enter the picture you just left', [3, 1, 0, 3, .030, .014, .35, .15], [.004, .003, .001], [.70, .46, .18], [.28, .14, .06], [1, .90, .70]),
      V(5, 'ruby-oscilloscope', 'Ruby Oscilloscope', 'A red beam rehearsing one curve', [2, 1, 0, 1, .026, .008, .60, .70], [.004, 0, 0], [.95, .06, .03], [.90, .36, .04], [1, .78, .50]),
      V(6, 'night-radar', 'Night Radar', 'Patient circles over an empty sea', [7, 0, 0, 5, .016, .012, .25, 1], [0, .003, .003], [.02, .62, .40], [.01, .30, .36], [.72, 1, .84]),
      V(7, 'violet-storm', 'Violet Storm', 'Mandalas thrown from a single wrist', [5, -3, 0, 4, .020, .028, .70, .10], [.002, 0, .005], [.44, .08, .95], [.84, .10, .60], [.92, .84, 1]),
      V(8, 'plate-xii', 'Plate XII', 'An etching from an imaginary textbook', [6, 1, .30, 2, .010, 0, .20, .55], [.005, .005, .005], [.50, .49, .46], [.22, .22, .21], [.88, .87, .82]),
      V(9, 'prism-cascade', 'Prism Cascade', 'Every line arrives three times', [9, 4, 0, 0, .026, .080, .50, 0], [.001, .001, .002], [.05, .72, .86], [.95, .20, .24], [.98, .90, .36]),
    ],
    fragmentSource: SALVO,
    initUniforms(gl, u) {
      gl.uniform2uiv(u['uFont[0]'], fontWords);
      gl.uniform1uiv(u['uText[0]'], textWords);
    },
  },
  {
    id: 'halftone-iris',
    name: 'Halftone Iris',
    short: 'Iris',
    renderer: 'glsl',
    source: { handle: '@dlsputed', url: 'https://x.com/dlsputed/status/2135438798431608983' },
    defaultWarp: 4,
    macroBias: [0.52, 0.46, 0.64, 0.58],
    variations: [
      V(0, 'melting-away', 'Melting Gaze', 'The eye was always made of signs', [0, 112, .45, 1, .75, .70, .35, 0], [.766, .730, .586], [.03, .44, .62], [.72, .02, .24], [.79, .70, .03]),
      V(1, 'gilded-watcher', 'Gilded Watcher', 'Gold leaf opens in a black room', [0, 104, .10, .80, .40, .85, .10, 0], [.008, .007, .008], [.62, .40, .10], [.36, .17, .05], [.78, .66, .38]),
      V(2, 'full-alphabet', 'Full Alphabet', 'Eighteen house seals and no sentence', [2, 10, 0, .15, .10, 1, .50, 0], [.76, .74, .66], [.02, .40, .60], [.74, .03, .28], [.79, .64, .02]),
      V(3, 'sun-print', 'Sun Print', 'An iris left on paper in the garden', [0, 120, .60, .60, .55, .50, 0, 0], [.014, .070, .21], [.48, .64, .74], [.26, .46, .64], [.76, .77, .72]),
      V(4, 'woodblock-stare', 'Woodblock Stare', 'Carved once, inked in crimson', [0, 72, 1.5, .45, .30, .35, .60, 0], [.75, .70, .58], [.54, .025, .035], [.62, .10, .05], [.60, .50, .34]),
      V(5, 'two-irises', 'Two Irises', 'They look at each other through you', [1, 108, .20, .75, .60, .75, .25, 0], [.74, .735, .71], [.10, .24, .52], [.56, .13, .38], [.34, .62, .50]),
      V(6, 'phosphor-gaze', 'Phosphor Gaze', 'A screen that noticed you first', [0, 96, .80, .90, .50, .60, .70, 0], [.004, .010, .010], [.02, .66, .52], [.74, .05, .46], [.66, .78, .20]),
      V(7, 'teal-and-coral', 'Teal and Coral', 'Two drums of ink, slightly out of step', [0, 88, 0, .65, .85, .55, 1, 0], [.76, .725, .65], [.03, .38, .40], [.77, .25, .18], [.72, .52, .40]),
      V(8, 'eclipse-plate', 'Eclipse Plate', 'The negative of a look', [0, 116, .35, .85, .65, .80, .15, 1], [.016, .012, .022], [.52, .44, .70], [.74, .30, .12], [.78, .72, .60]),
      V(9, 'square-lesson', 'Square Lesson', 'Black, white, one red point, and a very strict grid', [3, 48, .55, .30, 0, .20, 0, 0], [.775, .765, .74], [.05, .05, .052], [.28, .28, .28], [.62, .045, .03]),
    ],
    fragmentSource: IRIS,
  },
];
