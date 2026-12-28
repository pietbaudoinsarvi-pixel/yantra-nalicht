// Linear RGBA16F in and out. Each mode is a single fullscreen triangle.
export const CREATIVE_MODES = [
  { id: 'mirrors',  name: 'Turning Mirrors', short: 'Mirrors',  desc: 'Beveled mirror shards turn in a slow wind, carrying the next world on their backs' },
  { id: 'diptych',  name: 'Gallery Diptych', short: 'Diptych',  desc: 'Two worlds hang side by side, held by a single line of light at the golden section' },
  { id: 'skyspace', name: 'Skyspace Window', short: 'Skyspace', desc: 'A knife edged window opens in one world while the light of the other floods the room' },
  { id: 'loom',     name: 'Sacred Loom',     short: 'Loom',     desc: 'One world is the warp, the other the weft, woven thread over thread into one cloth' },
  { id: 'relief',   name: 'Bas-Relief',      short: 'Relief',   desc: 'One world becomes carved stone, the other becomes the lamp that reveals it' },
  { id: 'yantra',   name: 'Yantra Fold',     short: 'Yantra',   desc: 'Concentric mirrors sweep through both worlds until they interlock as one living yantra' },
];

const header = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
layout(location=0) out vec4 color;
uniform sampler2D uTexA,uTexB;
uniform vec2 uSize,uAudio;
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
float edge(float d){return sat(.5+d/px());}
// Exact half-plane integral over a square pixel. Use symmetry on the
// positive side to avoid cancellation near axis-aligned edges.
float coverage(float d,vec2 normal){
  vec2 g=abs(normal);
  float a=max(g.x,g.y),b=min(g.x,g.y);
  float x=max(.5*(a+b)-abs(d)/px(),0.);
  float tail=x<b ? x*x/max(2.*a*b,1.e-12) : (x-.5*b)/max(a,1.e-6);
  return d<0. ? tail : 1.-tail;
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
const float K=.86602540378, PITCH=.34, EYE=1.65;
// The triangular lattice is the union of two rectangular grids. The
// closer of their two nearest points owns this pixel, including for y<0.
vec2 cell(vec2 p){
  vec2 period=PITCH*vec2(1.,2.*K);
  vec2 a=period*floor(p/period+.5),b=period*(floor(p/period)+.5);
  return dot(p-a,p-a)<dot(p-b,p-b)?a:b;
}
// In hinge coordinates the projected point is EYE*(u,c*v)/(D-s*v).
// The hexagon is symmetric across every allowed hinge. Thus (u,c*v)
// lies on the segment from (u,v) to (u,-v), inside by convexity.
// D=EYE+R*abs(s), |v|<=R, so perspective only contracts toward the
// center. The back is registered by reversing v after the half-turn.
// Substitute the inverse into n.q<=h and multiply by the positive
// denominator. Each silhouette edge is now affine in screen space.
vec3 side(vec2 n,vec2 xy,float h,float c,float s,float D){
  vec2 g=vec2(n.x*c*D,n.y*D-h*s);
  float inv=inversesqrt(max(dot(g,g),1.e-14));
  return vec3(g*inv,(h*c*EYE-dot(g,xy))*inv);
}
vec3 compose(vec2 p,float m,float e){
  vec2 o=cell(p);
  float row=round(o.y/(PITCH*K)),col=round(o.x/PITCH-.5*row);
  float group=mod(3.*col+7.*row+float(uSeed%17),17.);
  float wind=.083*sin(.24*uTime)+.014*sin(.37*uTime-dot(o,vec2(1.7,.9)));
  // Long overlapping turns: about five groups are in motion at once.
  float center=.17+.66*group/16.;
  float breeze=ramp(.12,.32,m)*(1.-ramp(.68,.88,m));
  float phase=ramp(center-.11,center+.11,m+breeze*wind);
  bool back=phase>.5;
  float angle=PI*(back?phase-1.:phase);
  float s=sin(angle),c=max(0.,cos(angle)),moving=abs(s);
  mat2 basis=turn((PI/3.)*mod(col+3.*row+float(uSeed%3),3.));
  vec2 xy=(p-o)*basis;
  // Half a pixel diagonal of clearance also contains the AA footprint.
  float h=max(.01,.5*PITCH-.74*px()-.006*moving);
  float D=EYE+(h/K)*moving;
  float sx=xy.x<0.?-1.:1.;
  vec3 a=side(vec2(sx,0.),xy,h,c,s,D);
  vec3 b=side(vec2(.5*sx,K),xy,h,c,s,D);
  vec3 d=side(vec2(.5*sx,-K),xy,h,c,s,D);
  vec3 nearSide=a.z<b.z?a:b;
  nearSide=nearSide.z<d.z?nearSide:d;
  float den=c*EYE+xy.y*s;
  float cover=coverage(nearSide.z,basis*nearSide.xy);
  // Integrate both sides when the whole face is narrower than one pixel.
  if(c*PITCH<3.*px()) cover*=coverage(max(b.z,d.z),basis*(b.z>d.z?b.xy:d.xy));
  cover*=smoothstep(0.,.35*px(),c*PITCH)*step(1.e-6,den);
  float reveal=ramp(.0005,.065,m)*(1.-ramp(.935,.9995,m));
  cover=mix(1.,cover,reveal);
  vec3 receiver=.072*(at(uTexA,p)+at(uTexB,p));
  if(cover<=0.) return receiver;
  vec3 face;
  vec3 N=vec3(-s*basis[1],c);
  vec3 V=normalize(vec3(o-p,EYE));
  if(moving<.00001){
    face=back?at(uTexB,p):at(uTexA,p);
  }else{
    vec2 q=xy*vec2(c,1.)*D/max(den,.00001);
    vec2 src=o+basis*q;
    face=back?at(uTexB,src):at(uTexA,src);
    if(c<.80){
      vec2 f=.34*px()*D*c/max(den*den,.000001)*(basis*vec2(-xy.x*s,EYE));
      f*=min(1.,.055/max(length(f),.00001));
      vec3 pair=back?at(uTexB,src+f)+at(uTexB,src-f):at(uTexA,src+f)+at(uTexA,src-f);
      face=mix(face,.5*pair,.667*(1.-smoothstep(.42,.80,c)));
    }
    vec3 R=reflect(-V,N);
    vec2 env=p+1.35*R.xy/(.55+abs(R.z));
    vec3 reflection=back?at(uTexA,env):at(uTexB,env);
    float ci=sat(dot(V,N)),ct=sqrt(1.-(1.-ci*ci)/(1.52*1.52));
    vec2 F=(vec2(ci,ct)-1.52*vec2(ct,ci))/(vec2(ci,ct)+1.52*vec2(ct,ci));
    face=mix(face,reflection,moving*(.32+.34*dot(F,F)))*(1.-.32*s*s);
  }
  float bevel=reveal*(1.-smoothstep(0.,max(.011,1.8*px()),nearSide.z));
  // Hand ground bevels differ by a hair from shard to shard.
  float grind=.56+.05*sin(dot(o,vec2(23.1,41.7)));
  vec3 Nb=normalize(N+grind*bevel*vec3(basis*nearSide.xy,0.));
  vec3 H=normalize(V+vec3(-.44+.16*sin(.31*uTime),.55+.10*uAudio.x,.76));
  // The flash lives on the ground edge only. It wakes with the turn and
  // rests before the shard becomes a sliver, so no face ever sparkles.
  float flash=bevel*smoothstep(.03,.42,moving)*smoothstep(0.,9.*px(),c*PITCH);
  float facing=sat(dot(Nb,H));
  float shine=flash*(.66*pow(facing,110.)+.13*pow(facing,26.));
  vec3 silver=mix(vec3(.91,.94,.96),metal(),.38);
  return mix(receiver,gild(face*(1.-.14*bevel),silver*(shine+.032*bevel)),cover);
}
`;

// In panel coordinates x follows the long axis. Pure translations keep
// both pictures at native scale and keep each subject centered.
const diptych = `
vec3 compose(vec2 p,float m,float e){
  vec2 as=extent();
  bool tall=as.y>as.x;
  float span=max(as.x,as.y);
  bool altar=!tall&&(span>1.9||(span>1.3&&(uSeed&1)==1));
  vec2 along=tall?vec2(0.,1.):vec2(1.,0.);
  if((uSeed&4)!=0) along=-along;
  float x=dot(p,along);
  float balance=altar||(uSeed&2)==0?.61803399:.38196601;
  balance+=.016*sin(.17*uTime)+.062*(m-.5);
  float w=mix(balance*ramp(.0005,.35,m),1.,ramp(.65,.9995,m));
  float sg=x<0.?-1.:1.;
  float d=altar?span*w-abs(x):x-span*(1.-2.*w);
  vec2 pa=p+along*(span*w*(altar?-sg:1.));
  vec2 pb=p-along*(altar?0.:span*(1.-w));
  vec3 c=mix(at(uTexA,pa),at(uTexB,pb),edge(d));
  vec2 seam=p-along*(altar?-sg*d:d);
  vec3 a=at(uTexA,seam+pa-p),b=at(uTexB,seam+pb-p);
  float contact=e*exp(-abs(d)*47.);
  float line=e*exp(-abs(d)/(1.08*px()));
  float ink=smoothstep(.22,.65,dot(c,Y));
  c*=1.-.26*contact-.52*ink*line;
  // Each room lends the other its light, warmed a little on the way.
  // The altar samples two seams, so its light rests on the center axis.
  const vec3 warm=vec3(1.07,.985,.86);
  float meet=altar?smoothstep(0.,.10,abs(x)):1.;
  vec3 bridge=mix(b,a,edge(d));
  bridge=mix(bridge,dot(bridge,Y)*warm,.28);
  float reach=.072*exp(-abs(d)*9.)+.050*exp(-abs(d)*30.);
  vec3 thread=.46*(a+b)*warm+.26*metal();
  return gild(c,e*meet*reach*bridge+meet*line*(1.-ink)*thread);
}
`;

const skyspace = `
// Signed distance and outward normal of the same rounded opening on
// two parallel planes. The visible difference is the depth of the jamb.
vec3 windowEdge(vec2 p,vec2 box,float r){
  vec2 w=abs(p)-box+r;
  vec2 v=max(w,0.);
  float l=length(v);
  vec2 n=l>1.e-6?v/l:(w.x>w.y?vec2(1.,0.):vec2(0.,1.));
  return vec3(n*sign(p),l+min(max(w.x,w.y),0.)-r);
}
vec3 compose(vec2 p,float m,float e){
  float open=ramp(.0005,.36,m),leave=ramp(.64,.9995,m);
  float rho=.54+.46*sin(.046*uTime+float(uSeed%7));
  float radius=.65+.23*(m-.5)+.018*sin(.18*uTime);
  vec2 box=mix(vec2(-.02),vec2(radius)+vec2(.085,-.04)*(1.-rho),
               vec2(open*open,1.-(1.-open)*(1.-open)));
  box=mix(box,vec2(length(extent())+.10),leave);
  float r=rho*max(0.,min(box.x,box.y));
  vec2 eye=vec2(sin(.121*uTime),.68*cos(.087*uTime));
  vec2 ctr=.077*e*eye;
  vec2 offset=e*(.040*eye+vec2(.009,-.017));
  vec3 front=windowEdge(p-ctr,box,r);
  vec3 rear=windowEdge(p-ctr+offset,box,r);
  float hole=coverage(-front.z,front.xy);
  float through=min(hole,coverage(-rear.z,rear.xy));
  float rim=sat(1.+rear.z/.055);
  vec2 bend=.074*e*rim*rim*rear.xy;
  vec2 q=p*(1.+.17*e)-1.4*ctr;
  vec3 glass=vec3(at(uTexB,q-.93*bend).r,at(uTexB,q-bend).g,at(uTexB,q-1.07*bend).b);
  vec2 k=.44*min(max(box,vec2(0.)),extent());
  vec2 l=vec2(k.x,-k.y);
  vec3 ambient=.2*(at(uTexB,ctr)+at(uTexB,ctr+k)+at(uTexB,ctr-k)
                    +at(uTexB,ctr+l)+at(uTexB,ctr-l));
  vec3 a=at(uTexA,p);
  // A close wash hugs the opening, a long one crosses the wall and
  // warms slightly as it goes, like daylight over lime plaster.
  float away=max(front.z,0.);
  float wash=.66*exp(-1.30*away)+.34*exp(-4.4*away);
  vec3 plaster=mix(vec3(1.05,1.,.92),vec3(1.),exp(-2.6*away));
  vec3 spill=ambient*plaster*(.045+.86*a/(1.+dot(a,Y)))*wash;
  vec3 wall=gild(a*(1.-e*(.40-.06*wash)),spill*e*(1.+.28*uAudio.y));
  float depth=sat(-front.z/max(rear.z-front.z,1.e-5));
  vec3 jamb=(.13*a+.31*ambient+.09*glass)*(.48+.52*depth);
  vec3 c=(1.-hole)*wall+(hole-through)*jamb+through*glass;
  float line=exp(-abs(front.z)/(1.25*px()));
  return gild(c,e*line*(.44*ambient+.13*metal()));
}
`;

const loom = `
float shuttle(float i,float salt){
  return fract(52.982*fract(i*.06711+float(uSeed%71)*.00584+salt));
}
// Integrate the periodic band over the whole pixel, including a subpixel gap.
float cloth(float x,float width){
  float cell=floor(x);
  return cell*width+min(fract(x),width);
}
float band(float x,float width,float aa){
  float start=x+.5*(width-aa);
  return sat((cloth(start+aa,width)-cloth(start,width))/aa);
}
vec3 compose(vec2 p,float m,float e){
  float pitch=max(2./17.,6.*px());
  vec2 g=p/pitch,id=floor(g+.5),q=g-id;
  vec2 sg=1.-2.*mod(id,2.);
  float ha=shuttle(id.x,.73),hb=shuttle(id.y,.23);
  vec2 span=extent()+pitch;
  float enter=ramp(.015+.14*hb,.215+.14*hb,m);
  float leave=ramp(.645+.14*ha,.845+.14*ha,m);
  float tension=.027*sin(.28*uTime)+.20*(m-.5)+.009*sin(.41*uTime);
  vec2 w=clamp(1.-e*(.11+vec2(tension,-tension)),.70,1.);
  float a=band(g.x,w.x,px()/pitch)*edge(sg.x*p.y-span.y*(2.*leave-1.));
  float b=band(g.y,w.y,px()/pitch)*edge(span.x*(2.*enter-1.)-sg.y*p.x);
  float z=cos(PI*g.x)*cos(PI*g.y);
  float over=edge((z-1.55*tension)*pitch/PI);
  vec2 crown=sqrt(max(vec2(0.),1.-pow(abs(2.*q/w),vec2(2.))));
  vec2 shadow=abs(fract(g+.5+.17*abs(z)*vec2(-.55,.76))-.5);
  vec2 shade=1.-smoothstep(.5*w-.07,.5*w+.07,shadow);
  vec2 slope=.60*sg*sin(PI*g.yx);
  vec2 h=(vec2(.343,-.249)+.906*vec2(-slope.x,slope.y))*inversesqrt(1.+slope*slope);
  // Kajiya-Kay in two lobes: a tight one off the surface, and a broad
  // shifted one that has passed through the dyed fiber.
  vec2 silk=pow(max(vec2(0.),1.-h*h),vec2(38.));
  vec2 inner=h+.17;
  vec2 dyed=pow(max(vec2(0.),1.-inner*inner),vec2(9.));
  vec3 A=at(uTexA,p+vec2(0.,.016*e*sin(.23*uTime+TAU*ha)));
  vec3 B=at(uTexB,p+vec2(.016*e*sin(.19*uTime+TAU*hb),0.));
  vec3 ground=.043*(A+B);
  float za=.36*(1.-crown.x)+.075*(1.-z)+.29*b*(1.-over)*shade.y;
  float zb=.36*(1.-crown.y)+.075*(1.+z)+.29*a*over*shade.x;
  vec3 warpLight=metal(),weftLight=mix(warpLight,warpLight.bgr,.70);
  A=gild(A*(1.-e*za),e*crown.x*(.092*silk.x*warpLight+.075*dyed.x*A/(1.+dot(A,Y))));
  B=gild(B*(1.-e*zb),e*crown.y*(.092*silk.y*weftLight+.075*dyed.y*B/(1.+dot(B,Y))));
  return A*a*(1.-b*(1.-over))+B*b*(1.-a*over)+ground*(1.-a)*(1.-b);
}
`;

const relief = `
// Five bilinear samples per axis cover nine consecutive texels. Pair
// weights approximate a Gaussian (sigma ~2 px). Accumulate both odd
// derivative kernels from the same footprint, before any lighting.
const float offset[5]=float[5](-3.30,-1.41,0.,1.41,3.30);
const float weight[5]=float[5](.094,.304,.204,.304,.094);
float heightOf(vec3 c){
  float y=max(0.,dot(c,Y));
  return y/(.54+y);
}
vec3 stone(vec2 uv,out vec3 albedo){
  albedo=vec3(0.);
  vec3 sum=vec3(0.);
  for(int j=0;j<5;++j){
    for(int i=0;i<5;++i){
      vec2 d=vec2(offset[i],offset[j]);
      vec3 ink=textureLod(uTexA,uv+d/uSize,0.).rgb;
      float w=weight[i]*weight[j];
      albedo+=w*ink;
      sum+=w*heightOf(ink)*vec3(d,1.);
    }
  }
  return sum;
}
float ridge(vec2 uv){
  vec2 k=.72/uSize;
  return heightOf(.25*(textureLod(uTexA,uv+k,0.).rgb+textureLod(uTexA,uv-k,0.).rgb
    +textureLod(uTexA,uv+vec2(k.x,-k.y),0.).rgb+textureLod(uTexA,uv+vec2(-k.x,k.y),0.).rgb));
}
vec3 compose(vec2 p,float m,float e){
  vec2 uv=gl_FragCoord.xy/uSize;
  vec3 albedo;
  vec3 carved=stone(uv,albedo);
  float h=carved.z;
  float lift=ramp(.015,.33,m)*(1.-ramp(.67,.985,m));
  float height=lift*min(.115,44.*px());
  vec2 dir=axis(.071*uTime+.44*float(uSeed%13));
  float rise=.58+.28*uAudio.y+.10*sin(.103*uTime)+.38*(m-.5);
  vec3 L=normalize(vec3(dir,rise));
  vec3 N=normalize(vec3(-height*carved.xy/(3.26*px()),1.));
  float occ=0.;
  for(int i=1;i<=3;++i){
    float t=.013*float(i*(i+1));
    float obstacle=ridge(uv+dir*t/(px()*uSize));
    // Crisp at the contact, softer the further the shadow has fallen.
    occ=max(occ,smoothstep(.005,.024+.16*t,height*(obstacle-h)-.46*t*rise));
  }
  vec3 a=at(uTexA,p),b=at(uTexB,p-.33*height*(h-.32)*dir);
  float y=max(0.,dot(b,Y));
  float lamp=y/(.28+y);
  // Smooth shoulders approach .29 and 1.43 without flat clipped planes.
  // Cast shadow keeps a little red, so the stone rests in umber.
  float tilt=1.06*(dot(N,L)/L.z-1.);
  float shoulder=tilt<0.?2.:5.4;
  vec3 f=(1.+tilt*inversesqrt(1.+shoulder*tilt*tilt))*(1.-lift*occ*vec3(.44,.48,.53));
  float field=.55-.31*lamp+.12*(h-.35)-.09*dot(dir,p)/length(extent());
  float x=smoothstep(field-.32,field+.32,mix(-.23,1.23,dwell(m)));
  vec3 pigment=mix(a,b,x);
  // Bounce preserves the engraved silhouette even under a dark lamp.
  vec3 mineral=mix(mix(albedo,a,.24),vec3(h),.32);
  vec3 stoneColor=mineral*(.48+.38*lamp-.23*x)+b*(.30+.40*h+.44*x);
  vec3 c=mix(pigment,stoneColor*f,lift);
  float glint=pow(sat(dot(N,normalize(L+vec3(0.,0.,1.)))),28.);
  c+=lift*(.014+.105*glint)*metal()*(1.-occ);
  // No material tag is passed by the engine. Cap the entire carved
  // surface after specular and shadow, releasing native HDR at the ends.
  return limitLight(c,.8394+(1.-e)*max(0.,dot(pigment,Y)-.841));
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
vec3 avarana(float depth){
  vec3 hue=mix(vec3(1.,.86,.62),vec3(.94,.50,.25),smoothstep(0.,.30,depth));
  hue=mix(hue,vec3(.25,.43,.92),smoothstep(.30,.58,depth));
  hue=mix(hue,vec3(.66,.61,.54),smoothstep(.62,1.,depth));
  hue=mix(hue,uAccent,.45*depth*(1.-depth));
  // One slow breath travels outward, too shallow to reorder the rings.
  float breath=1.+.08*sin(.38*uTime-2.2*depth)+.06*uAudio.x;
  return hue*(1.35*breath*exp(-2.6*depth)/max(dot(hue,Y),.05));
}
vec3 petals(vec2 p,float layer,float m,int n){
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
  vec2 a=turn(lay+k*roam)*wedge(q,n,offset);
  vec2 b=turn(lay+al-k*roam)*wedge(turn(-al)*q,n,offset);
  // The A and B centers are one half-sector apart. Signed perpendicular
  // distance to their moving divider stays continuous at both creases.
  float share=dwell(x);
  float split=mix(al+.042,-.042,share);
  float d=dot(sector,vec2(sin(split),-cos(split)));
  float center=smoothstep(0.,max(.038,5.*px()),length(p));
  float own=mix(1.-share,edge(d),center);
  own=mix(1.-share,own,ramp(0.,.08,x)*(1.-ramp(.92,1.,x)));
  vec3 c=mix(at(uTexB,b),at(uTexA,a),own);
  float groove=k*center*exp(-36.*abs(d));
  float seam=k*center*exp(-abs(d)/(mix(1.30,1.02,depth)*px()));
  return gild(c*(1.-mix(.27,.19,depth)*groove),seam*avarana(depth));
}
vec3 compose(vec2 p,float m,float e){
  int pick=uSeed%3,n=pick==0?6:(pick==1?8:12);
  float r=length(p);
  float stepR=.077+.006*sin(.088*uTime);
  float t=sqrt(r/stepR);
  float layer=min(4.,floor(t));
  float joint=clamp(floor(t+.5),1.,4.);
  float d=r-stepR*joint*joint;
  vec3 c=petals(p,layer,m,n);
  if(abs(d)<px()){
    float other=d<0.?joint:joint-1.;
    c=mix(c,petals(p,other,m,n),.5*(1.-abs(d)/px()));
  }
  float depth=(joint-1.)/3.;
  float ring=e*exp(-abs(d)/(mix(1.34,.98,depth)*px()));
  // A narrow contact shadow keeps the rings legible on paper. Its width
  // is capped so it has vanished before the nearest joint changes.
  float bed=e*exp(-abs(d)/min(4.*px(),.012));
  // Only the bindu ring fluoresces. Its distance never switches joint.
  float glow=e*exp(-42.*abs(r-stepR));
  return gild(c*(1.-mix(.24,.15,depth)*bed),
              .62*ring*avarana(depth)+.12*glow*avarana(0.));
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
    for (const name of ['uTexA', 'uTexB', 'uMorph', 'uSize', 'uTime', 'uSeed', 'uAudio', 'uAccent']) {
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
      const audio = state?.audio, accent = state?.colAccent;
      gl.uniform2f(u.uAudio, audio?.[0] ?? 0, audio?.[1] ?? 0);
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
