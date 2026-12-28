// Linear RGBA16F in and out. Each mode is a single fullscreen triangle.
export const CREATIVE_MODES = [
  { id: 'mirrors',  name: 'Turning Mirrors', short: 'Mirrors',  desc: 'Crystal shards turn in curved waves, splitting both worlds into prism light' },
  { id: 'diptych',  name: 'Gallery Diptych', short: 'Diptych',  desc: 'A living rift near the golden section bends space while the next world unfolds from its light' },
  { id: 'skyspace', name: 'Skyspace Window', short: 'Skyspace', desc: 'Four nested lens rings turn against each other and draw the next world up from the deep' },
  { id: 'loom',     name: 'Sacred Loom',     short: 'Loom',     desc: 'Curved silk waves of both worlds braid through each other in iridescent interference' },
  { id: 'relief',   name: 'Bas-Relief',      short: 'Relief',   desc: 'One world swells into liquid metal and the other erupts through its glowing fault lines' },
  { id: 'yantra',   name: 'Yantra Fold',     short: 'Yantra',   desc: 'Concentric mirrors sweep through both worlds until they interlock as one living yantra' },
];

// Music law for every mode: uPulse and uAudio only scale bounded amplitudes
// and light. They never multiply uTime, so a beat can never tear a phase.
const header = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
layout(location=0) out vec4 color;
uniform sampler2D uTexA,uTexB;
uniform vec2 uSize;
uniform vec4 uAudio,uPulse;
uniform vec3 uAccent;
uniform float uTime,uMorph;
uniform int uSeed;
const float PI=3.14159265359, TAU=6.28318530718;
const vec3 Y=vec3(.2126,.7152,.0722);
float sat(float x){return clamp(x,0.,1.);}
float ramp(float a,float b,float v){
  float t=sat((v-a)/(b-a));
  return t*t*t*(10.+t*(6.*t-15.));
}
float dwell(float m){
  float x=2.*m-1.;
  return .5+.5*x*(.40+.60*x*x);
}
vec2 perp(vec2 v){return vec2(-v.y,v.x);}
vec2 axis(float a){return vec2(cos(a),sin(a));}
mat2 turn(float a){vec2 v=axis(a);return mat2(v,perp(v));}
float px(){return 2./min(uSize.x,uSize.y);}
vec2 extent(){return uSize*(.5*px());}
vec3 at(sampler2D tex,vec2 p){
  vec2 uv=.5+.5*p/extent();
  return textureLod(tex,1.-abs(mod(uv,2.)-1.),0.).rgb;
}
// One world through a prism: red and blue leave on opposite sides.
vec3 prism(sampler2D tex,vec2 p,vec2 d){
  return vec3(at(tex,p+d).r,at(tex,p).g,at(tex,p-d).b);
}
vec3 iris(float x){return .5+.5*cos(TAU*(x+vec3(0.,.33333,.66667)));}
float edge(float d){return sat(.5+d/px());}
// x bass impact, y snare flash, z melodic air, w drop. The slow bands keep
// a little life in the picture between the beats.
vec4 beat(){
  return clamp(uPulse+vec4(.22,.16,.22,0.)*clamp(uAudio,0.,1.),0.,1.5);
}
// Integer hash: identical on every driver, without sine banding.
vec2 rnd(ivec2 p,int salt){
  uvec2 v=uvec2(p+ivec2(8192))+uvec2(uint(uSeed)&1023u,uint(salt)*977u);
  v=v*1664525u+1013904223u;
  v.x+=v.y*1664525u;
  v.y+=v.x*1664525u;
  v^=v>>16u;
  v.x+=v.y*1664525u;
  v.y+=v.x*1664525u;
  v^=v>>16u;
  return vec2(v&65535u)/65535.;
}
// Reserve one half-float rounding step at the paper ceiling. Keep native
// HDR radiance, but do not turn a bright sheet into a bloom emitter.
vec3 limitLight(vec3 c,float ceiling){
  return c*min(1.,ceiling/max(.0001,dot(c,Y)));
}
vec3 gild(vec3 c,vec3 light){
  float y=dot(c,Y);
  return limitLight(c+light/(1.+dot(light,Y)+1.4*max(y,0.)),max(.8394,y));
}
vec3 metal(){return mix(vec3(.94,.88,.76),uAccent,.32);}
`;

// The envelope e is zero at both ends. Every warp and every light carries
// it, so each mode starts as exactly world A and lands as exactly world B.
const main = `
void main(){
  ivec2 pixel=ivec2(gl_FragCoord.xy);
  if(uMorph<=.0005){color=texelFetch(uTexA,pixel,0);return;}
  if(uMorph>=.9995){color=texelFetch(uTexB,pixel,0);return;}
  vec2 p=(gl_FragCoord.xy-.5*uSize)*px();
  float e=ramp(.0005,.20,uMorph)*(1.-ramp(.80,.9995,uMorph));
  vec3 c=compose(p,uMorph,e);
  color=vec4(clamp(c,vec3(0.),vec3(65504.)),1.);
}
`;

const mirrors = `
const float PITCH=.46;
// Seats stay within .28 of their cell center. That bound makes a 3x3 search
// exact for the nearest seat and sufficient for its Voronoi border.
vec2 seat(ivec2 k){
  vec2 h=rnd(k,1);
  return vec2(k)+.5+.28*sin(TAU*h+uTime*(.11+.13*h.yx));
}
vec2 nearest(vec2 g,out ivec2 id){
  ivec2 b=ivec2(floor(g));
  vec2 best=vec2(0.);
  float least=1.e6;
  id=b;
  for(int j=-1;j<=1;++j) for(int i=-1;i<=1;++i){
    ivec2 k=b+ivec2(i,j);
    vec2 d=seat(k)-g;
    float l=dot(d,d);
    if(l<least){least=l;best=d;id=k;}
  }
  return best;
}
// Outward normal and distance of the closest facet border.
vec3 facet(vec2 g,ivec2 id,vec2 best){
  vec3 side=vec3(1.,0.,8.);
  for(int j=-1;j<=1;++j) for(int i=-1;i<=1;++i){
    if(i==0&&j==0) continue;
    vec2 d=seat(id+ivec2(i,j))-g,n=d-best;
    n*=inversesqrt(max(dot(n,n),1.e-8));
    float t=dot(.5*(best+d),n);
    if(t<side.z) side=vec3(n,t);
  }
  return side;
}
vec3 compose(vec2 p,float m,float e){
  vec4 z=beat();
  // The lattice itself is bent, so no shard keeps a ruler straight border.
  vec2 w=p+.060*e*vec2(sin(2.1*p.y+.23*uTime),cos(1.8*p.x-.19*uTime));
  ivec2 id;
  vec2 g=w/PITCH,best=nearest(g,id);
  vec3 side=facet(g,id,best);
  vec2 h=rnd(id,2),k=rnd(id,3);
  vec2 o=(g+best)*PITCH,l=w-o;

  // A curved wave of depth decides when each shard turns. Its window lies
  // inside (.03,.97), so both ends are at rest whatever the music does.
  float lean=TAU*fract(float(uSeed%97)*.618034),far=length(o);
  vec2 course=axis(lean);
  float bow=1.9*dot(o,course)+1.1*sin(1.5*dot(o,perp(course))+lean);
  float delay=.22+.56*mix(.5+.5*sin(bow),h.x,.30);
  float breeze=ramp(.12,.32,m)*(1.-ramp(.68,.88,m));
  float sweep=.026*sin(.31*uTime-3.*far)+.040*z.x*sin(4.6*far-1.1*uTime);
  float phase=ramp(delay-.19,delay+.19,m+breeze*sweep);
  float c=abs(cos(PI*phase));
  float lift=sat(sin(PI*phase)+e*(.06+.22*z.x+.16*z.w)*(.35+.65*h.y));

  // Each shard foreshortens around its own hinge and folds what it carries
  // into a small kaleidoscope while it is in flight.
  mat2 R=turn(TAU*h.y+.35*sin(.21*uTime+TAU*k.x));
  vec2 n=R[0],u=l*R;
  vec2 q=vec2(u.x/max(c,.36),u.y),f=abs(q);
  const vec2 crease=vec2(-.5,.866025404);
  f-=2.*crease*max(0.,dot(f,crease));
  q=mix(q,f,.85*smoothstep(.30,.95,lift));

  float d=max(0.,side.z)*PITCH;
  float inset=lift*(.014+.028*k.x+.020*z.x);
  float bevel=lift*(1.-smoothstep(0.,.050,d-inset));
  vec2 depth=(h-.5)*lift*(.22+.10*z.w);
  vec2 spread=lift*(.006+.012*k.y+.016*z.y+.010*z.x)*(n+1.4*bevel*side.xy);
  vec2 src=p-w+o+R*q-.060*bevel*side.xy;
  vec3 a=prism(uTexA,src+depth,spread),b=prism(uTexB,src-depth,-spread);

  // The next world crosses the facet behind a blade of light.
  float blade=mix(-.70,.70,phase)-.5*tanh(2.2*dot(l,n)/PITCH);
  float own=smoothstep(-.14,.14,blade);
  vec3 face=mix(a,b,own);
  vec2 env=p+n*(.55+.25*h.x)*lift-.35*l;
  vec3 mirrored=mix(at(uTexB,env),at(uTexA,env),own);
  float fresnel=.10+.62*(1.-c)*(1.-c);
  face=mix(face,mirrored,lift*fresnel)*(1.-.16*bevel);

  vec3 N=normalize(vec3(.90*lift*n+.80*bevel*side.xy,.30+c));
  vec3 H=normalize(vec3(-.42+.16*sin(.31*uTime),.54,.80));
  float facing=sat(dot(N,H));
  vec3 rainbow=iris(.8*facing+h.x+2.2*d);
  vec3 silver=mix(metal(),rainbow,.42);
  float shine=lift*(.50*pow(facing,64.)+.16*pow(facing,12.))*(1.+1.5*z.y);
  float lip=lift*exp(-70.*max(0.,d-inset));
  float blaze=lift*exp(-9.*abs(blade));
  float crest=e*pow(.5+.5*sin(5.2*length(p)-1.1*uTime),8.);
  vec3 light=silver*(shine+lip*(.10+.35*z.x+.95*z.y+.60*z.w))
    +rainbow*(blaze*(.16+.50*z.y+.45*z.w)+crest*(.16*z.x+.12*z.w));
  vec3 crystal=gild(face,light);
  float cover=mix(1.,edge(d-inset),smoothstep(0.,.05,lift));
  if(cover>=.999) return crystal;

  // Between lifted shards a second, larger lattice shows far below.
  ivec2 deepId;
  nearest(w/.78+vec2(3.7,1.9),deepId);
  vec2 v=rnd(deepId,4)-.5,well=p*(1.-.14*lift)+.24*lift*v;
  float under=smoothstep(-.12,.12,m-.5-.5*v.x);
  vec3 deep=.36*mix(at(uTexA,well),at(uTexB,well),under);
  deep=gild(deep,lift*(.04+.24*z.y+.22*z.w)*rainbow);
  return mix(deep,crystal,cover);
}
`;

const diptych = `
// Height and exact slope of the rift, as a function of its length. A
// hyperbola carries the long bend, slow waves keep it alive.
vec2 fissure(float y,vec4 z,float salt){
  float a0=1.7*y+.23*uTime+salt,a1=3.9*y-.31*uTime+2.1*salt;
  float a2=8.3*y+.47*uTime+.7*salt,a3=2.6*y-.60*uTime;
  float arm=sqrt(.09+y*y);
  float ripple=.020+.014*z.y,surge=.075*z.x+.055*z.w;
  return vec2(
    .130*sin(a0)+.060*sin(a1)+ripple*sin(a2)+surge*sin(a3)+.22*(arm-.55)+.16*y,
    .221*cos(a0)+.234*cos(a1)+8.3*ripple*cos(a2)+2.6*surge*cos(a3)+.22*y/arm+.16);
}
vec3 compose(vec2 p,float m,float e){
  vec4 z=beat();
  vec2 as=extent();
  float span=max(as.x,as.y);
  vec2 along=as.y>as.x?vec2(0.,1.):vec2(1.,0.);
  if((uSeed&4)!=0) along=-along;
  vec2 across=perp(along);
  float y=dot(p,across);
  float balance=(uSeed&2)==0?.61803399:.38196601;
  balance+=.016*sin(.17*uTime)+.16*(m-.5);
  float w=mix(balance*ramp(.0005,.35,m),1.,ramp(.65,.9995,m));
  vec2 curve=e*fissure(y,z,TAU*fract(float(uSeed%89)*.618034));
  float inv=inversesqrt(1.+curve.y*curve.y);
  // Signed distance to the rift, positive inside the arriving world.
  float d=(dot(p,along)-span*(1.-2.*w)-curve.x)*inv,ad=abs(d);
  vec2 N=(along-curve.y*across)*inv,T=perp(N);

  // Softened gravitational lens. It is odd in d, so both skies bend toward
  // the rift and close to it the picture folds over, as around a real mass.
  float mass=e*(.0075+.0090*z.x+.0080*z.w);
  float wake=exp(-5.5*ad),wave=24.*d+2.*y-1.4*uTime;
  float pull=mass*d/(d*d+.011);
  float pleat=e*wake*(.012+.020*z.x+.010*z.w)*sin(wave);
  float slip=e*wake*(.050+.050*z.z)*sin(2.3*y-.37*uTime);
  vec2 q=p-N*(pull+pleat);
  float outward=max(d,0.);
  vec2 pa=q+T*slip+N*(.10*e*w);
  vec2 pb=turn(e*(1.-w)*(.16+.08*sin(.19*uTime)))*(q-T*slip)
    +N*(.55*e*outward*exp(-2.5*outward));
  vec2 spread=N*(e*(.0025+wake*(.010+.008*z.x+.022*z.y+.012*z.w)));
  float own=edge(d);
  vec3 c=vec3(0.);
  if(own<1.) c+=(1.-own)*prism(uTexA,pa,spread);
  if(own>0.) c+=own*prism(uTexB,pb,-spread);
  c*=1.-.20*e*wake*(.5+.5*z.x)*(.5+.5*cos(wave));

  // The throat of the rift. Both worlds hang inside it, small and inverted.
  float gap=e*(.010+.020*z.x+.014*z.y+.034*z.w)*(.62+.38*sin(3.1*y+.41*uTime));
  float inside=e*(1.-smoothstep(.55*gap,gap+2.5*px(),ad));
  float t=clamp(d/(gap+2.*px()),-1.,1.);
  vec3 film=iris(.42*t+.55*y+.06*uTime);
  vec2 well=.72*p+.30*t*N;
  vec3 ga=at(uTexA,well),gb=at(uTexB,-well);
  vec3 throatCol=limitLight((ga+gb)*(.26+.40*film),max(.8394,max(dot(ga,Y),dot(gb,Y))));
  c=mix(c,throatCol,.80*inside);

  float rim=abs(ad-gap);
  c*=1.-.32*e*exp(-38.*rim);
  vec3 seam=mix(metal(),film,.48);
  vec3 light=exp(-rim/(1.4*px()))*(.55+.90*z.y+.50*z.w)*seam
    +exp(-13.*ad)*(.07+.34*z.x+.30*z.y+.45*z.w)*seam
    +exp(-4.2*ad)*(.05+.06*z.x+.10*z.w)*(ga+gb)
    +inside*(.20+.40*z.y+.50*z.w)*film;
  return gild(c,e*light);
}
`;

const skyspace = `
// A circle leaning toward an octagon. Homogeneous, so gauge(v)=R is the rim.
float gauge(vec2 v){
  vec2 q=abs(v);
  return mix(length(v),max(max(q.x,q.y),.70710678*(q.x+q.y)),.42);
}
// Rings open from the outside in and leave from the inside out: the visitor
// travels through them. At the end every rim lies beyond the corners.
float rimOf(float n,float m,float e,vec4 z){
  float open=ramp(.0005+.045*n,.33+.045*n,m),leave=ramp(.76-.045*n,.9995,m);
  float R=(.94-.18*n)*open-.02;
  R+=e*open*(.018*sin(.33*uTime+1.7*n)+(.040+.012*n)*z.x+(.045+.010*n)*z.w
    +.016*z.z*sin(1.1*uTime+2.4*n));
  return mix(R,1.12*length(extent())+.10,leave);
}
vec3 compose(vec2 p,float m,float e){
  vec4 z=beat();
  vec2 foot=.045*e*vec2(sin(.121*uTime),.68*cos(.087*uTime));
  vec2 k=.42*extent(),l=vec2(k.x,-k.y);
  vec3 ambient=.25*(at(uTexB,k)+at(uTexB,-k)+at(uTexB,l)+at(uTexB,-l));

  // The room bends toward the opening and catches its light.
  vec2 v0=p-foot,out0=v0/max(length(v0),1.e-4);
  float near0=exp(-4.6*max(0.,gauge(turn(.07*uTime)*v0)-rimOf(0.,m,e,z)));
  vec3 a=prism(uTexA,p+out0*(e*near0*(.055+.060*z.x+.050*z.w)),
               out0*(e*near0*(.006+.016*z.y+.006*z.w)));
  vec3 spill=ambient*(.05+.85*a/(1.+max(0.,dot(a,Y))))*near0;
  vec3 c=gild(a*(1.-e*(.34-.10*near0)),e*(1.+1.1*z.x+.8*z.w)*spill);

  for(int i=0;i<4;++i){
    float n=float(i),way=(i&1)==0?1.:-1.;
    vec2 v=p-foot*(1.+.9*n),dir=v/max(length(v),1.e-4);
    float R=rimOf(n,m,e,z);
    float d=R-gauge(turn(way*.07*uTime+.39*n)*v),hole=edge(d);
    vec3 film=iris(.21*n+.9*d+.05*uTime);
    if(hole>0.){
      // Every ring holds a lens at its own depth, turned against the last.
      float lens=exp(-max(d,0.)/.085);
      float spin=way*e*(.10+.05*n)*(sin(.16*uTime+n)+.9*z.z);
      float zoom=1.+e*(.10+.13*(3.-n)-.05*z.x);
      vec2 q=turn(spin)*v*zoom-dir*(e*lens*(.10+.07*z.x+.06*z.w));
      vec3 glass=prism(uTexB,q,dir*(e*(.004+lens*(.014+.030*z.y+.012*z.w))));
      float veil=e*.16*(3.-n);
      if(veil>0.) glass=mix(glass,at(uTexA,.82*q+.10*dir),veil);
      // A lit jamb, and the shadow it throws on the lens behind it.
      float jamb=e*(.018+.012*z.x);
      glass*=1.-.46*e*exp(-11.*max(d-jamb,0.));
      float lamp=.35+.9*(.5+.5*dot(dir,vec2(-.6,.8)));
      vec3 wall=(.12*a+.36*ambient+.10*glass)*lamp;
      c=mix(c,mix(glass,wall,e*edge(jamb-d)),hole);
    }
    float line=exp(-abs(d)/(1.35*px())),glow=exp(-24.*abs(d));
    vec3 light=line*(.34*ambient+(.22+.80*z.y+.50*z.w)*mix(metal(),film,.45))
      +glow*(.035+.20*z.x+.16*z.y+.30*z.w)*film;
    c=gild(c,e*smoothstep(0.,.06,R)*light);
  }
  return c;
}
`;

const loom = `
// Phase and exact gradient of one family of curved silk. The bends run along
// the ribbon, so no thread is ever straight.
vec3 silk(vec2 p,vec2 a,float freq,float salt,vec4 z){
  vec2 b=perp(a);
  float t=dot(p,b);
  float k0=1.7*t+salt+.23*uTime,k1=3.9*t-1.3*salt-.31*uTime,k2=2.7*t+.6*salt-.52*uTime;
  float swell=.065*z.x+.040*z.w;
  float s=dot(p,a)+.19*sin(k0)+.072*sin(k1)+swell*sin(k2);
  float ds=.323*cos(k0)+.2808*cos(k1)+2.7*swell*cos(k2);
  return vec3(freq*s,freq*(a+ds*b));
}
// Kajiya-Kay: a fiber shines across its tangent, never along a normal.
float strand(vec2 n,float twist,float power){
  vec3 T=normalize(vec3(perp(n),.62*twist));
  float h=dot(T,vec3(-.339,.499,.798));
  return pow(max(0.,1.-h*h),power);
}
vec3 compose(vec2 p,float m,float e){
  vec4 z=beat();
  float tilt=.35+TAU*fract(float(uSeed%83)*.618034);
  vec3 U=silk(p,axis(tilt),8.6,1.3,z),V=silk(p,axis(tilt+.62),12.4,4.1,z);
  // Close angles and unequal pitch give long moving interference lenses. The
  // second family is phase modulated by the first, which braids them.
  float u=U.x-.26*uTime,v=V.x+.21*uTime+.65*sin(u);
  vec2 gv=V.yz+.65*cos(u)*U.yz;
  vec2 na=U.yz*inversesqrt(max(dot(U.yz,U.yz),1.e-6));
  vec2 nb=gv*inversesqrt(max(dot(gv,gv),1.e-6));
  float ha=cos(u)*(1.+e*(.10+.24*z.x)),hb=cos(v)*(1.+e*(.10+.24*z.z));
  // The higher crest is on top. The gate lifts the weft from fully below to
  // fully above; without e the crests span only 2, inside its 2.6.
  float current=sin(1.4*dot(p,axis(tilt+1.1))+.17*uTime);
  float weave=mix(-2.6,2.6,dwell(m))+.55*e*current+hb-ha;
  float own=smoothstep(-.09,.09,weave);

  vec3 A=prism(uTexA,p+na*(e*(.022+.030*z.x+.014*z.w)*sin(u)),
               na*(e*(.003+.010*z.y+.007*z.z)));
  vec3 B=prism(uTexB,p+nb*(e*(.020+.022*z.x+.020*z.z)*sin(v)),
               nb*(-e*(.003+.010*z.y+.007*z.z)));
  float ta=.5+.5*cos(15.*u),tb=.5+.5*cos(11.*v);
  A*=1.-e*(.15*(1.-cos(u))+.11*(1.-ta));
  B*=1.-e*(.15*(1.-cos(v))+.11*(1.-tb));
  vec3 c=mix(A,B,own)*(1.-.34*e*exp(-6.*abs(weave)));

  float moire=.5+.5*cos(3.*u-2.*v);
  vec3 filmA=iris(.16*u+.22*moire),filmB=iris(.5+.13*v-.22*moire);
  float power=mix(30.,14.,sat(.6*z.z));
  float sa=strand(na,1.1*sin(u)+.30*sin(15.*u),power)*(.45+.55*ta);
  float sb=strand(nb,1.1*sin(v)+.30*sin(11.*v),power)*(.45+.55*tb);
  float gain=.17+.24*z.y+.55*z.z+.25*z.w;
  vec3 film=mix(filmA,filmB,own);
  vec3 light=gain*mix(sa*mix(metal(),filmA,.50),sb*mix(metal().bgr,filmB,.50),own)
    +exp(-10.*abs(weave))*(.12+.25*z.x+.55*z.y+.45*z.w)*mix(metal(),film,.45)
    +pow(moire,6.)*(.02+.20*z.z+.10*z.w)*film;
  return gild(c,e*light);
}
`;

const relief = `
float heightOf(vec3 c){
  float y=max(0.,dot(c,Y));
  return y/(.54+y);
}
// Rounded ridge crest, so the metal has a highlight instead of a crease.
float vein(float x){float s=sin(x);return 1.-sqrt(s*s+.010);}
// The sculpted ore, in [0,.81]. Domain warping makes its faults branch.
float ore(vec2 p){
  vec2 q=p+.30*sin(1.9*p.yx+vec2(.17,-.13)*uTime+float(uSeed%13));
  q+=.15*sin(4.3*q.yx+vec2(-.21,.19)*uTime);
  float a=vein(2.3*q.x+1.2*sin(1.6*q.y)),b=vein(2.7*q.y-1.3*q.x+.8);
  return .58*a*a+.42*b*b;
}
vec3 compose(vec2 p,float m,float e){
  vec4 z=beat();
  float lift=ramp(.015,.30,m)*(1.-ramp(.70,.985,m));
  vec2 dir=axis(.071*uTime+.44*float(uSeed%13));
  // Two fixed point steps of parallax. The surface leans over as it rises.
  vec2 view=dir*(lift*(.16+.12*z.x+.10*z.w));
  vec2 q=p+view*(ore(p)-.4);
  q=p+view*(ore(q)-.4);
  const float D=.012;
  float h=ore(q);
  vec2 rise=vec2(ore(q+vec2(D,0.)),ore(q+vec2(0.,D)))-h;

  // Both pictures engrave the metal with their own light.
  float s=5.*px();
  vec2 sx=vec2(s,0.),sy=vec2(0.,s);
  vec4 la=vec4(heightOf(at(uTexA,q+sx)),heightOf(at(uTexA,q-sx)),
               heightOf(at(uTexA,q+sy)),heightOf(at(uTexA,q-sy)));
  vec4 lb=vec4(heightOf(at(uTexB,q+sx)),heightOf(at(uTexB,q-sx)),
               heightOf(at(uTexB,q+sy)),heightOf(at(uTexB,q-sy)));
  float ha=dot(la,vec4(.25)),hb=dot(lb,vec4(.25));
  vec4 both=.5*(la+lb);
  vec2 engraved=(both.xz-both.yw)/(2.*s);
  vec2 slope=lift*((.11+.10*z.x+.08*z.w)*rise/D+.018*engraved);
  slope/=1.+.25*length(slope);
  vec3 N=normalize(vec3(-slope,1.));

  // The highest ore breaks first. The bounds keep both ends pure.
  float field=.62*h+.22*ha+.22*hb;
  float g=mix(-.14,1.12,dwell(m))-1.+field+lift*.05*(z.x+z.w)*(h-.3);
  float width=.05+.05*lift;
  float own=smoothstep(-width,width,g);
  float fault=lift*exp(-20.*abs(g)),core=lift*exp(-85.*abs(g));

  vec2 spread=lift*(.003+.014*fault+.012*z.y+.006*z.w)*(N.xy+.3*dir);
  vec3 a=prism(uTexA,q+.10*lift*N.xy,spread);
  vec3 b=prism(uTexB,q-.13*lift*N.xy+.5*view*clamp(g,-1.,1.),-spread);
  vec3 pigment=mix(a,b,own);

  // Mercury: each world is mirrored in the skin of the other.
  vec3 R=2.*N.z*N-vec3(0.,0.,1.);
  vec2 env=q+.9*R.xy;
  vec3 mirrored=mix(at(uTexB,env),at(uTexA,env),own);
  vec3 mercury=mix(vec3(dot(mirrored,Y)),mirrored,.45)*vec3(.90,.94,1.)+.035;
  float metallic=.85*lift*sat(.16+.9*(1.-N.z)+.62*fault);
  vec3 L=normalize(vec3(dir,.62));
  float tilt=dot(N,L)/L.z-1.;
  float shade=1.+.9*tilt*inversesqrt(1.+3.*tilt*tilt);
  float occ=smoothstep(.02,.40,ore(q+.07*dir)-h);
  vec3 c=mix(pigment,mercury,metallic)*mix(1.,shade,lift)*(1.-.45*lift*occ);

  float glint=pow(sat(dot(N,normalize(L+vec3(0.,0.,1.)))),40.);
  float caustic=pow(sat(1.15*ore(1.9*q+.30*N.xy+3.1)),5.);
  vec3 film=iris(1.3*h+.5*N.x+.05*uTime);
  vec3 light=glint*(1.-.7*occ)*(.24+.90*z.y+.50*z.w)*mix(metal(),film,.25)
    +core*(.55+1.10*z.y+.90*z.w)*mix(metal(),film,.50)
    +fault*(.06+.30*z.x+.35*z.w)*film
    +caustic*(.05+.30*z.y+.34*z.w)*film;
  // No material tag is passed by the engine. Cap the entire sculpted
  // surface after its lights, releasing native HDR at the ends.
  return limitLight(gild(c,lift*light),
    .8394+(1.-e)*max(0.,dot(pigment,Y)-.841));
}
`;

const yantra = `
// Translated half-plane reflections are continuous on their crease.
// Each Jacobian is I or I-2nn^T, hence orthogonal even during the sweep.
// No polar coordinates, sector indices or angular branch cut.
vec2 fold(vec2 q,vec2 n,float offset){
  return q-2.*n*max(0.,dot(q,n)-offset);
}
vec2 wedge(vec2 q,int n,float offset){
  q=abs(q+offset)-offset;
  if(n==8){
    q=fold(q,vec2(-.707106781,.707106781),offset);
    return fold(q,vec2(-.382683432,.923879533),offset);
  }
  q=fold(q,vec2(-.866025404,.5),offset);
  q=fold(q,vec2(-.5,.866025404),offset);
  if(n==12) q=fold(q,vec2(-.258819045,.965925826),offset);
  return q;
}
// Line light follows depth: 0 is the bindu, 1 the outer sanctuary.
// Hues are normalized to equal luminance, so the exponential alone sets
// the hierarchy: gold pearl, warm copper, sapphire, silver bronze.
vec3 avarana(float depth,vec4 z){
  vec3 hue=mix(vec3(1.,.86,.62),vec3(.94,.50,.25),smoothstep(0.,.30,depth));
  hue=mix(hue,vec3(.25,.43,.92),smoothstep(.30,.58,depth));
  hue=mix(hue,vec3(.66,.61,.54),smoothstep(.62,1.,depth));
  hue=mix(hue,uAccent,.45*depth*(1.-depth));
  hue=mix(hue,iris(.8*depth+.05*uTime),sat(.12+.24*z.z+.14*z.y));
  // One slow breath travels outward. The kick lights the heart, the snare
  // the outer courts, and a drop ignites the whole sanctuary.
  float breath=1.+.08*sin(.38*uTime-2.2*depth)
    +1.10*z.x*(1.-.6*depth)+1.30*z.y*(.35+depth)+1.40*z.w;
  return hue*(1.35*breath*exp(-2.6*depth)/max(dot(hue,Y),.05));
}
vec3 petals(vec2 p,float layer,float m,int n,vec4 z){
  float depth=.25*layer;
  float order=.25*(4.-layer);
  float x=sat(1.18*m-.18*order);
  float k=ramp(0.,.26,x)*(1.-ramp(.74,1.,x));
  float al=PI/float(n);
  float lay=(1.-2.*mod(layer,2.))*.045*uTime+.31*layer+.026*sin(.21*uTime);
  vec2 q=turn(-lay)*p;
  vec2 sector=wedge(q,n,0.);
  float offset=(1.-k)*length(extent());
  float roam=.85*sin(.043*uTime+.67*layer);
  // Every court hangs at its own depth. The two worlds shift in opposite
  // directions, and a kick pulls the courts further apart.
  float stage=k*(.055+.050*z.x+.030*z.w)*(layer-2.);
  vec2 a=turn(lay+k*roam)*wedge(q,n,offset)*(1.+stage);
  vec2 b=turn(lay+al-k*roam)*wedge(turn(-al)*q,n,offset)*(1.-stage);
  // Lateral color grows with the radius, as in real glass. It is a scale of
  // the sample point, so it stays continuous over every crease.
  float glass=k*(.010+.022*z.y+.012*z.z+.014*z.w);
  // The A and B centers are one half-sector apart. Signed perpendicular
  // distance to their moving divider stays continuous at both creases.
  float share=dwell(x);
  float split=mix(al+.042,-.042,share);
  float d=dot(sector,vec2(sin(split),-cos(split)));
  float center=smoothstep(0.,max(.038,5.*px()),length(p));
  float own=mix(1.-share,edge(d),center);
  own=mix(1.-share,own,ramp(0.,.08,x)*(1.-ramp(.92,1.,x)));
  vec3 c=mix(prism(uTexB,b,-glass*b),prism(uTexA,a,glass*a),own);
  float groove=k*center*exp(-36.*abs(d));
  float seam=k*center*exp(-abs(d)/(mix(1.30,1.02,depth)*px()));
  // Jewel veins: a soft glow beside the seam that only the music wakes.
  float jewel=k*center*exp(-30.*abs(d))*(.10*z.x+.26*z.y+.30*z.w);
  return gild(c*(1.-mix(.27,.19,depth)*groove),(seam+jewel)*avarana(depth,z));
}
vec3 compose(vec2 p,float m,float e){
  vec4 z=beat();
  int pick=uSeed%3,n=pick==0?6:(pick==1?8:12);
  // The kick pushes the rings outward from the bindu, strongest at the
  // heart. The scale stays monotonic in the radius, so no ring can fold.
  float r0=length(p);
  p/=1.+e*((.085*z.x+.070*z.w)*exp(-.9*r0)
    +.012*(.3+z.x)*sin(7.*r0-1.3*uTime));
  float r=length(p);
  float stepR=.077+.006*sin(.088*uTime);
  float t=sqrt(r/stepR);
  float layer=min(4.,floor(t));
  float joint=clamp(floor(t+.5),1.,4.);
  float d=r-stepR*joint*joint;
  vec3 c=petals(p,layer,m,n,z);
  if(abs(d)<px()){
    float other=d<0.?joint:joint-1.;
    c=mix(c,petals(p,other,m,n,z),.5*(1.-abs(d)/px()));
  }
  float depth=(joint-1.)/3.;
  float ring=e*exp(-abs(d)/(mix(1.34,.98,depth)*px()));
  // A narrow contact shadow keeps the rings legible on paper. Its width
  // is capped so it has vanished before the nearest joint changes.
  float bed=e*exp(-abs(d)/min(4.*px(),.012));
  // Beads sit where a sector axis meets a ring and spark on the snare.
  vec2 spoke=wedge(turn(.045*uTime)*p,n,0.);
  float gem=smoothstep(.994,.9995,spoke.x/max(r,1.e-4));
  float bead=e*gem*exp(-abs(d)/.007)*(.12+.80*z.y+.60*z.w);
  // Only the bindu ring fluoresces. Its distance never switches joint.
  float glow=e*exp(-42.*abs(r-stepR));
  return gild(c*(1.-mix(.24,.15,depth)*bed),
              (.62*ring+bead)*avarana(depth,z)
              +glow*(.12+.20*z.x+.18*z.w)*avarana(0.,z));
}
`;

const bodies = [mirrors, diptych, skyspace, loom, relief, yantra];

function seedFor(key) {
  let hash = 2166136261;
  for (let i = 0; i < key.length; ++i) {
    hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  }
  return hash & 0x7fffffff;
}

export function createCreativeTransitions(gl, vertexShaderSource) {
  const canvas = gl.canvas;
  const entries = [];
  const caps = [gl.BLEND, gl.CULL_FACE, gl.DEPTH_TEST, gl.STENCIL_TEST, gl.SCISSOR_TEST,
    gl.DITHER, gl.RASTERIZER_DISCARD, gl.SAMPLE_ALPHA_TO_COVERAGE, gl.SAMPLE_COVERAGE];
  const enabled = new Uint8Array(caps.length);
  let parallel, sampler, vertex, lastKey, seed;
  let lost = gl.isContextLost(), destroyed = false;
  let renderW = 0, renderH = 0;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  function finish(index, wait) {
    const entry = entries[index];
    if (!entry || !entry.program || destroyed || lost || gl.isContextLost()) return false;
    if (entry.u) return true;
    const { program, fragment } = entry;
    if (!wait && parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
      return false;
    }
    const ok = gl.getProgramParameter(program, gl.LINK_STATUS);
    if (!ok) {
      const log = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(fragment),
        gl.getShaderInfoLog(vertex)].filter(Boolean).join('\n');
      console.error('Creative transition ' + CREATIVE_MODES[index].id + ' failed to link\n' + log);
    }
    gl.detachShader(program, vertex);
    gl.detachShader(program, fragment);
    gl.deleteShader(fragment);
    entry.fragment = null;
    if (!ok) {
      gl.deleteProgram(program);
      entry.program = null;
      return false;
    }
    const u = Object.create(null);
    for (const name of ['uTexA', 'uTexB', 'uMorph', 'uSize', 'uTime', 'uSeed', 'uAudio', 'uPulse', 'uAccent']) {
      u[name] = gl.getUniformLocation(program, name);
    }
    entry.u = u;
    return true;
  }

  function initialize() {
    parallel = gl.getExtension('KHR_parallel_shader_compile');
    sampler = gl.createSampler();
    gl.samplerParameteri(sampler, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.samplerParameteri(sampler, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    vertex = compile(gl.VERTEX_SHADER, vertexShaderSource);
  }

  function isReady(modeIdx) {
    if (destroyed || lost || !Number.isInteger(modeIdx) || !bodies[modeIdx]) return false;
    if (!entries[modeIdx]) {
      const fragment = compile(gl.FRAGMENT_SHADER, header + bodies[modeIdx] + main);
      const program = gl.createProgram();
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      entries[modeIdx] = { program, fragment, u: null };
      if (parallel) gl.flush();
    }
    return finish(modeIdx, false);
  }

  function resize(width, height) {
    renderW = width;
    renderH = height;
  }

  function renderTransition(outFbo, width, height, callerVao, texA, texB, morph, modeIdx, state, transitionKey) {
    // The engine presents the output unconditionally, even for a cold
    // snapshot. Poll in isReady, but complete the requested link here.
    if (!isReady(modeIdx) && !finish(modeIdx, true)) return false;
    if (width && height && (width !== renderW || height !== renderH)) resize(width, height);
    if (!(renderW > 0 && renderH > 0)) return false;
    const { program, u } = entries[modeIdx];
    const key = String(transitionKey ?? state?.transitionKey ?? '');
    if (key !== lastKey) {
      seed = seedFor(key);
      lastKey = key;
    }

    const prevProgram = gl.getParameter(gl.CURRENT_PROGRAM);
    const prevVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const prevFbo = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    const viewport = gl.getParameter(gl.VIEWPORT);
    const mask = gl.getParameter(gl.COLOR_WRITEMASK);
    const unit = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0);
    const t0 = gl.getParameter(gl.TEXTURE_BINDING_2D);
    const s0 = gl.getParameter(gl.SAMPLER_BINDING);
    gl.activeTexture(gl.TEXTURE1);
    const t1 = gl.getParameter(gl.TEXTURE_BINDING_2D);
    const s1 = gl.getParameter(gl.SAMPLER_BINDING);
    for (let i = 0; i < caps.length; ++i) enabled[i] = gl.isEnabled(caps[i]);
    try {
      for (let i = 0; i < caps.length; ++i) if (enabled[i]) gl.disable(caps[i]);
      gl.colorMask(true, true, true, true);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, outFbo);
      gl.viewport(0, 0, renderW, renderH);
      gl.bindVertexArray(callerVao);
      gl.useProgram(program);
      gl.bindTexture(gl.TEXTURE_2D, texB);
      gl.bindSampler(1, sampler);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texA);
      gl.bindSampler(0, sampler);
      gl.uniform1i(u.uTexA, 0);
      gl.uniform1i(u.uTexB, 1);
      gl.uniform2f(u.uSize, renderW, renderH);
      gl.uniform1f(u.uMorph, morph);
      gl.uniform1f(u.uTime, state?.time ?? 0);
      gl.uniform1i(u.uSeed, seed);
      const audio = state?.audio, pulse = state?.pulse, accent = state?.colAccent;
      gl.uniform4f(u.uAudio, audio?.[0] ?? 0, audio?.[1] ?? 0, audio?.[2] ?? 0, audio?.[3] ?? 0);
      gl.uniform4f(u.uPulse, pulse?.[0] ?? 0, pulse?.[1] ?? 0, pulse?.[2] ?? 0, pulse?.[3] ?? 0);
      gl.uniform3f(u.uAccent, accent?.[0] ?? 1, accent?.[1] ?? .52, accent?.[2] ?? .12);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } finally {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t0);
      gl.bindSampler(0, s0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, t1);
      gl.bindSampler(1, s1);
      gl.activeTexture(unit);
      gl.useProgram(prevProgram);
      gl.bindVertexArray(prevVao);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, prevFbo);
      gl.viewport(viewport[0], viewport[1], viewport[2], viewport[3]);
      gl.colorMask(mask[0], mask[1], mask[2], mask[3]);
      for (let i = 0; i < caps.length; ++i) if (enabled[i]) gl.enable(caps[i]);
    }
    return true;
  }

  function onLost(event) {
    event.preventDefault();
    lost = true;
    entries.length = 0;
    vertex = sampler = parallel = null;
  }

  function onRestored() {
    if (destroyed || !lost) return;
    lost = false;
    initialize();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    if (!lost && !gl.isContextLost()) {
      for (const { program, fragment } of entries.filter(Boolean)) {
        if (parallel && program && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) continue;
        if (program) gl.deleteProgram(program);
        if (fragment) gl.deleteShader(fragment);
      }
      gl.deleteShader(vertex);
      gl.deleteSampler(sampler);
    }
    entries.length = 0;
    vertex = sampler = parallel = null;
  }

  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  if (!lost) initialize();
  return { renderTransition, isReady, resize, destroy };
}
