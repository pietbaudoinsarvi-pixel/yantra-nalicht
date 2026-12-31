// worlds/glsl-pack-a.js
// Yantra Nalicht · GLSL Pack A: Glass Ribbons, Chromatic Orb, Orbital Singularity, ASCII Hypercube.
//
// Every fragment shader outputs scene-linear HDR. Bloom, ACES and gamma belong to the composite.
// Shared laws:
//   clock       T = .47*uTime + uPanini.z. Flow and audio only steer bounded amplitudes.
//   paper       stays at or below luminance .84, under the .85 bloom threshold.
//   ink()       inverts the composite ACES curve, so a graphic swatch lands on screen as specified.
//   derivatives only at top level and only on continuous fields, never after floor, fract or a hash.
//   Nyquist     detail finer than a pixel resolves to its mean colour, never to noise.

const V = (index, id, name, subtitle, params, v, p, s, a) => ({
  index, id, name, subtitle, params,
  colors: { void: v, primary: p, secondary: s, accent: a },
});

const f = (x) => {
  const s = Number(x.toFixed(6)).toString();
  return /[.e]/.test(s) ? s : s + '.';
};

// =========================================================================
// SHARED PRELUDE
// =========================================================================
const PRELUDE = `#version 300 es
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

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float sat(float x){ return clamp(x,0.,1.); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
float az(vec2 v){ return abs(v.x)+abs(v.y)<1.e-6 ? 0. : atan(v.y,v.x); }
vec3 unit(vec3 v){ return v*inversesqrt(max(dot(v,v),1.e-12)); }

// PCG 3D. The upper 24 bits keep the float hash strictly below one.
uvec3 pcg(uvec3 v){
    v=v*1664525u+1013904223u;
    v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
    v^=v>>16u;
    v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
    return v;
}
vec3 h3(ivec3 i){ return vec3(pcg(uvec3(i))>>8u)/16777216.; }

float vnoise(vec2 p,int seed){
    vec2 c=floor(p), t=p-c; t=t*t*(3.-2.*t);
    ivec2 i=ivec2(c);
    float a=h3(ivec3(i,seed)).x, b=h3(ivec3(i+ivec2(1,0),seed)).x;
    float d=h3(ivec3(i+ivec2(0,1),seed)).x, e=h3(ivec3(i+ivec2(1,1),seed)).x;
    return mix(mix(a,b,t.x),mix(d,e,t.x),t.y);
}

// Hue-preserving shoulder first, then the exact inverse of the composite ACES curve.
vec3 ink(vec3 y){
    y=max(y,vec3(0.));
    float m=max(y.r,max(y.g,y.b));
    if(m>.72) y*=(.72+.08*(1.-exp(-(m-.72)/.08)))/m;
    y=min(y,vec3(.80));
    vec3 a=2.51-2.43*y, b=.59*y-.03;
    return (b+sqrt(b*b+.56*a*y))/(2.*a);
}
// Final guard for paper: runs after grain and light, so nothing can lift the sheet into bloom.
vec3 paperCap(vec3 c){ return c*min(1.,.8398/max(max(c.r,c.g),max(c.b,1.e-4))); }

float fillAA(float d,float px){ return sat(.5-d/max(px,1.e-6)); }
// Difference of two edge ramps: a line thinner than a pixel grows fainter, never broken.
float lineAA(float d,float w,float px){
    px=max(px,1.e-6);
    return sat(.5+(d+w)/px)-sat(.5+(d-w)/px);
}

float clockT(){ return .47*uTime+uPanini.z; }
float kickAmp(){ return smoothstep(.12,.9,uAudio.w); }
// Bass, snare, air, drop. The clamp is what every bounding volume below relies on.
// Pulses scale amplitudes only. They never enter the clock, a floor or a hash.
vec4 pulse(){ return clamp(uPulse,0.,1.5); }
// 6-instrument polyphony: uInstA=(kick,bass,snare,melody), uInstB=(hihat,chords,melPitch,poly).
// Strictly zero when uInstA==0 and uInstB.xyw==0 (whether uInstB.z rests at 0.45 or 0.0).
vec4 instA(){ return clamp(uInstA,0.,1.2); }
vec4 instB(){ return vec4(clamp(uInstB.xy,0.,1.2),clamp(uInstB.z,0.,1.),clamp(uInstB.w,0.,1.2)); }
float instPitch(vec4 ia,vec4 ib){ return (ib.z-.45)*smoothstep(0.,.08,ia.w+ib.w); }

// Dimensional click-rift coordinate warp. Strictly identity when power <= 0.001.
vec2 riftWarp(vec2 p,vec2 riftP,float shockR,float tear,float power,float seed){
    if(power<=.001) return p;
    vec2 d=p-riftP;
    float r=length(d);
    vec2 dir=d/max(r,1.e-4);
    float sgn=mod(floor(seed),2.)<.5?1.:-1.;
    float ring=exp(-14.*(r-shockR)*(r-shockR));
    float core=exp(-r*r/max(.06+.18*tear,.04));
    float swirl=sgn*power*(1.15*tear*core+.52*ring)*exp(-.42*r);
    float ripple=power*sin(18.*(r-shockR))*(.085*ring+.035*tear*core);
    float pull=-power*.16*tear*core*(1.-smoothstep(0.,.95,r));
    return riftP+rot(swirl)*d+dir*(ripple+pull);
}
// Safe Rodrigues-style tangent twist around unit axis ax, strictly identity when angle == 0.
vec3 riftSpin3(vec3 v,vec3 ax,float angle){
    float c=cos(angle), s=sin(angle);
    return v*c+cross(ax,v)*s+ax*dot(ax,v)*(1.-c);
}

// Orbit shared by the solid worlds: engine camera convention plus a fixed studio roll.
vec3 toObject(vec3 v,float spin,float roll){
    v.yz=rot(-uCam.y)*v.yz;
    v.xz=rot(uCam.x+spin)*v.xz;
    v.xy=rot(roll)*v.xy;
    return v;
}
mat3 orbitMatrix(float spin,float roll){
    return mat3(toObject(vec3(1.,0.,0.),spin,roll),toObject(vec3(0.,1.,0.),spin,roll),
                toObject(vec3(0.,0.,1.),spin,roll));
}
float portrait(){ return max(1.,uSize.y/max(uSize.x,1.)); }
vec2 screenP(){ return (uv-.5)*vec2(uSize.x/max(uSize.y,1.),1.)*2.; }
float cameraDistance(){ return 1.25+1.03*(clamp(uCam.z,1.05,5.2)-1.05); }

// A sheet hung in space. h is the height of a layer above the paper, for parallax.
vec2 card(vec2 p,float h){
    const float D=3.2;
    vec3 o=vec3(0.,0.,D*max(uCam.z,.5)/2.65), r=vec3(p/D,-1.);
    mat2 X=rot(-.30*clamp(uCam.y-.12,-1.,1.)), Y=rot(.38*sin(uCam.x));
    o.yz=X*o.yz; r.yz=X*r.yz; o.xz=Y*o.xz; r.xz=Y*r.xz;
    return (o+r*(h-o.z)/min(r.z,-.08)).xy;
}

#define PALETTE float blend=sat(uPaletteMix); vec3 cVoid=mix(uVarVoid,uColVoid,blend), cPri=mix(uVarPrimary,uColPrimary,blend), cSec=mix(uVarSecondary,uColSecondary,blend), cAcc=mix(uVarAccent,uColAccent,blend);
`;

// =========================================================================
// 1. GLASS RIBBONS
// p0 topology  p1 ribbons  p2 S-wave  p3 peel  p4 alphabet  p5 dispersion  p6 frost  p7 studio
// =========================================================================
const glassSource = crystalTriad => PRELUDE + `
int gTopo;
float gN,gS,gPh,gPk,gDel,gR,gTh,gGap,gHalo,gRow,gFill,gT;
float gPeel,gEdge,gVoiceId,gPitch;
float gRiftPow,gRiftShock,gRiftTear,gRiftSign;
vec4 gHit,gIA,gIB;
vec3 gAx,gPtrDir,gRiftDir;
mat3 gIn;

float smax(float a,float b,float k){
    float h=max(k-abs(a-b),0.)/k;
    return max(a,b)+h*h*k*.25;
}

// Distance along the unit sphere to the nearest cut between two ribbons. The tangential
// gradient keeps every bevel the same width, also where the cuts run together.
float cutField(vec3 n,float N,out float id){
    float s,g;
    float hWave=gIA.y*.032*sin(2.2*n.y-1.4*uInstPhase.x)
               +gIA.w*.028*sin(2.0*n.y-1.8*uInstPhase.y+3.5*gPitch)
               +gIB.y*.024*cos(1.6*n.y+1.1*uInstPhase.z);
    if(gTopo==1||gTopo==4){
        float rho=max(length(n.xz),1.e-3), k=.20*gS;
        s=N*(az(n.xz)/TAU+.5+k*sin(2.4*n.y+gPh)+hWave);
        float along=N*k*2.4*rho;
        g=sqrt(N*N/(TAU*TAU*rho*rho)+along*along);
        id=mod(floor(s),N);
    } else {
        float a=2.2*n.x+1.4*n.z+gPh;
        vec3 v=vec3(0.,1.,0.)+gS*cos(a)*vec3(2.2,0.,1.4);
        v-=n*dot(v,n);
        g=.5*N*max(length(v),.32);
        s=.5*N*(n.y+gS*sin(a)+1.+2.*hWave);
        id=floor(s);
    }
    return (.5-abs(fract(s)-.5))/max(g,1.e-3);
}

float facets(vec3 p){
    p=abs(p);
    return max(dot(p,vec3(0.,.525731,.850651)),
           max(dot(p,vec3(.850651,0.,.525731)),dot(p,vec3(.525731,.850651,0.))));
}

// Half-twisted band. The lane offset flips sign with the twist, so the seam is exact.
float mobius(vec3 p){
    float a=az(p.xz);
    vec2 u=rot(.5*a+.5*gPh)*vec2(length(p.xz)-.64,p.y);
    float W=.34, mid=.5*(gN-1.), step1=2.*W/gN;
    float id=clamp(floor(u.x/step1+.5*gN),0.,gN-1.);
    float side=id-mid;
    float lift=gDel*.40*side*(.55+.45*cos(a-gT*.15));
    float mSlot=mod(id+.1,3.);
    float mLift=mSlot<1.?gIA.y*.032*sin(2.*a-1.4*uInstPhase.x)
               :(mSlot<2.?gIA.w*.036*sin(3.*a-2.0*uInstPhase.y+4.*gPitch)
               :gIB.y*.030*cos(a-1.2*uInstPhase.z));
    float x=abs(u.x-side*step1)-.5*step1+.014;
    gPeel=min(1.,abs(side))*min(1.,gDel*4.); gEdge=max(-x,0.); gVoiceId=id;
    return smax(abs(u.y-lift-mLift)-.050,x,.045);
}

float shell(vec3 p){
    float r=max(length(p),1.e-4), id, R=gR, gap=gGap;
    vec3 n=p/r;
    if(gTopo==4){
        float open=smoothstep(-.35,.95,n.y);
        R+=.16*open*open; gap+=.13*open*open;
    }
    // Tactile liquid-glass ripple & ribbon parting under the mouse cursor!
    if(uPointer.z>.001){
        float align=dot(n,gPtrDir);
        float pSpot=smoothstep(.45,.98,align)*uPointer.z*(.45+.85*uPointer.w);
        float pWave=sin(12.*(1.-align)-5.0*gT);
        R+=.028*pSpot*pWave+.024*pSpot;
        gap+=.026*pSpot*(.6+.4*cos(10.*(1.-align)-4.2*gT));
    }
    // Prismatic radial shock-split & 4D twist of glass ribbons around click-rift.
    if(gRiftPow>.001){
        float rAlign=clamp(dot(n,gRiftDir),-1.,1.);
        float rAng=acos(rAlign);
        float rRing=exp(-18.*(rAng-gRiftShock*1.15)*(rAng-gRiftShock*1.15));
        float rSpot=exp(-2.6*rAng*rAng);
        n=unit(riftSpin3(n,gRiftDir,gRiftSign*gRiftPow*(.82*gRiftTear*rSpot+.44*rRing)));
        R+=.055*gRiftPow*rRing+.025*gRiftPow*gRiftTear*rSpot;
        gap+=.052*gRiftPow*(.55*rRing+.45*gRiftTear*rSpot);
    }
    float rad=gTopo==3?facets(p):r;
    // Each shell is never nearer than its uncut thickness. That bound costs no trigonometry,
    // so the cuts are solved only for the shell that can still win.
    float d=abs(rad-R)-gTh-.042;
    gPeel=0.; gEdge=.5; gVoiceId=0.;
    if(d<.10){
        float b=cutField(n,gN,id)*r;
        float vSlot=mod(id+.1,3.);
        float vLift=vSlot<1.?gIA.y*.024*(.5+.5*sin(2.6*n.y-1.7*uInstPhase.x+id*1.1))
                   :(vSlot<2.?gIA.w*.026*(.5+.5*sin(3.2*az(n.xz)-2.1*uInstPhase.y+4.*gPitch))
                   :gIB.y*.022*(.5+.5*sin(2.0*n.y+1.5*uInstPhase.z+id*.7)));
        if(gTopo!=4) R+=.014*(mod(id,2.)*2.-1.);
        R+=vLift;
        d=smax(abs(rad-R)-gTh,abs(id-gPk)<.5?gap+b:gap-b,.060);
        if(gTopo==4) d=smax(d,(n.y-.90)*r,.05);
        gEdge=b; gVoiceId=id;
    }
    if(gPk>-.5){
        vec3 q=p-gAx*gDel*.42;
        float rq=max(length(q),1.e-4), iq, rk=gTopo==3?facets(q):rq;
        if(max(rk-gR-gDel*.62,gR-rk)-gTh*.8<d){
            vec3 m=q/rq;
            float c=cutField(m,gN,iq)*rq;
            float lift=gDel*.62*smoothstep(-.45,1.,dot(m,gAx));
            float e=smax(abs(rk-gR-lift)-gTh*.8,abs(iq-gPk)<.5?gap-c:gap+c,.060);
            if(e<d){ d=e; gPeel=1.; gEdge=c; gVoiceId=iq; }
        }
    }
    if(gTopo==5){
        vec3 q=gIn*p;
        float rq=max(length(q),1.e-4), iq, slab=abs(rq-.70)-.040;
        if(slab<d){
            float c=cutField(q/rq,gN,iq)*rq;
            float e=smax(slab,.075-c,.050);
            if(e<d){ d=e; gPeel=0.; gEdge=c; gVoiceId=iq; }
        }
    }
    return d;
}

float map(vec3 p){
    float d;
    if(gTopo==2) d=mobius(p);
    else d=shell(p);
    return d;
}

// Leaves the mean bevel distance of the four taps in gEdge. Their offsets cancel, so this is the
// value at p itself and the shading needs no fifth evaluation of the field.
vec3 normalAt(vec3 p){
    vec3 n=vec3(0.);
    float edge=0.;
    for(int i=0;i<4;i++){
        vec3 e=2.*vec3(float((i+3)/2%2),float(i/2%2),float(i%2))-1.;
        n+=e*map(p+e*.0022);
        edge+=.25*gEdge;
    }
    gEdge=edge;
    return unit(n);
}

float march(vec3 o,vec3 d,float t,float far,float before,float pa,out float cov){
    float best=1.e3, at=t;
    cov=0.;
    for(int i=0;i<36;i++){
        float s=map(o+d*t), q=s/(pa*(t+before)+1.e-5);
        if(q<best){ best=q; at=t; }
        if(q<.7||t>far) break;
        t+=s*.92;
    }
    cov=1.-smoothstep(.7,2.2,best);
    return at;
}

float box(vec3 r,vec3 L,vec3 U,vec2 h,float s){
    float k=dot(r,L);
    vec2 q=abs(vec2(dot(r,cross(L,U)),dot(r,U)))/max(k,.03)-h;
    return (1.-smoothstep(-s,s,q.x))*(1.-smoothstep(-s,s,q.y))*smoothstep(.03,.2,k);
}
vec3 studio(vec3 r,float dome,float soft,vec3 cool,vec3 warm){
    float a=box(r,unit(vec3(-.93,.22,.28)),unit(vec3(.23,.97,0.)),vec2(.11,1.10),.03+soft);
    float b=box(r,unit(vec3(.90,.12,-.42)),unit(vec3(-.13,.99,0.)),vec2(.16,1.30),.05+soft);
    float c=box(r,unit(vec3(.12,.95,.30)),unit(vec3(1.,-.12,0.)),vec2(.07,.90),.03+soft);
    float s=.5+.5*r.y;
    return (vec3(1.)*a*11.+mix(vec3(1.),warm,.35)*b*9.+vec3(1.)*c*8.)*(1.-.45*dome)
        +mix(vec3(.75),cool,.6)*(.035+2.1*dome*s*s*s);
}

float stroke2(vec2 q,vec2 a,vec2 b){
    vec2 d=b-a, p=q-a;
    return length(p-d*sat(dot(p,d)/max(dot(d,d),1.e-6)));
}
float triangle(vec2 p,float r){
    const float k=1.7320508;
    p.x=abs(p.x)-r; p.y=p.y+r/k;
    if(p.x+k*p.y>0.) p=vec2(p.x-k*p.y,-k*p.x-p.y)*.5;
    p.x-=clamp(p.x,-2.*r,0.);
    return length(p);
}
float star(vec2 p,float r,float n,float m){
    float an=PI/n, en=PI/m;
    vec2 acs=vec2(cos(an),sin(an)), ecs=vec2(cos(en),sin(en));
    float bn=mod(az(p.yx)+TAU,2.*an)-an;
    p=length(p)*vec2(cos(bn),abs(sin(bn)))-r*acs;
    p+=ecs*clamp(-dot(p,ecs),0.,r*acs.y/max(ecs.y,1.e-3));
    return length(p);
}
// Distance to the centre line of one glyph in a unit cell.
float glyphLine(vec2 q,int set,int k){
    float d;
    if(set==0){
        if(k==0){ vec2 p=abs(rot(.785398)*q); d=min(stroke2(p,vec2(0.),vec2(1.05,0.)),stroke2(p,vec2(0.),vec2(0.,1.05))); }
        else if(k==1) d=triangle(q+vec2(0.,.12),.92);
        else d=abs(length(q)-.82);
    } else if(set==1){
        float up=triangle(q+vec2(0.,.10),.88), dn=triangle(vec2(q.x,-q.y)+vec2(0.,.10),.88);
        float dot0=max(length(q)-.05,0.);
        d=min(k==0?up:(k==1?dn:min(up,dn)),dot0);
    } else if(set==2){
        float arc=q.y>0.?abs(length(q)-.72):min(length(q-vec2(.72,0.)),length(q+vec2(.72,0.)));
        if(k==0) d=min(arc,stroke2(q,vec2(0.,-.95),vec2(0.,.72)));
        else if(k==1) d=min(arc,stroke2(q,vec2(-.72,-.55),vec2(.72,-.55)));
        else d=min(stroke2(q,vec2(-.45,-.95),vec2(-.45,.95)),stroke2(vec2(q.x,abs(q.y)),vec2(-.45,0.),vec2(.55,.62)));
    } else if(set==3){
        if(k==0) d=abs(length(q)-.84);
        else if(k==1) d=min(abs(length(q)-.84),max(length(q)-.14,0.));
        else d=min(stroke2(q,vec2(0.,-.84),vec2(0.,.84)),abs(length(q)-.40));
    } else d=star(q,1.,k==0?5.:(k==1?7.:8.),k==0?2.5:(k==1?2.8:2.7));
    return d;
}

// One coverage value on the inner sphere. Rows hold as many signs as their circle allows.
float glyphs(vec3 n,float sig,int set){
    const float ROWS=8.;
    float lat=asin(clamp(n.y,-1.,1.));
    float j=clamp(floor((lat/PI+.5)*ROWS),0.,ROWS-1.);
    float lc=((j+.5)/ROWS-.5)*PI, m=max(1.,floor(ROWS*1.75*cos(lc)+.5));
    float x=(az(n.zx)+j*1.7+gT*.05*(mod(j,2.)*2.-1.))/TAU*m;
    float i=mod(floor(x),m);
    vec3 h=h3(ivec3(int(i),int(j),41+set));
    if(h.x>gFill) return 0.;
    float H=PI/ROWS, size=.36*H;
    vec2 c=vec2((fract(x)-.5)*TAU*cos(lat)/m,lat-lc);
    vec2 q=(c-(h.yz-.5)*.10*H)/size;
    float d=glyphLine(q,set,int(h.y*2.999))*size;
    float w=set==4?.0085:.0125;
    float cov=(1.-smoothstep(w-sig,w+sig,d))*min(1.,1.7*w/max(sig,w));
    // The stroke carries a brighter spine. It dissolves to its mean once the blur fills the stroke.
    cov*=mix(1.,.84+.34*(1.-smoothstep(0.,w,d)),sat(1.-sig/w));
    float fade=(1.-smoothstep(.40,.50,abs(fract(x)-.5)))*(1.-smoothstep(.40,.5,abs(lat-lc)/H));
    // The lit row carries the snare; a drop sets every sign alight.
    float hot=1.+exp(-.7*abs(j-gRow))*(.9*kickAmp()+1.3*gHit.y)+.75*gHit.w;
    return (cov+gHalo*exp(-d*30.))*fade*hot;
}

vec3 rainbow(float x){ return .5+.5*cos(TAU*(x+vec3(0.,.33,.67))); }

void main(){
    PALETTE
    gTopo=${crystalTriad ? '0' : 'int(clamp(uVar0.x,0.,5.)+.5)'};
    gN=max(2.,floor(uVar0.y+.5));
    gT=clockT();
    float T=gT, frost=sat(uVar1.z), dome=sat(uVar1.w);
    // Dispersion never drops below .12, and the editions keep their order above that floor.
    // Snare, air and drop pull the spectrum apart. The ceiling keeps every index above one.
    gHit=pulse();
    gIA=instA(); gIB=instB(); gPitch=instPitch(gIA,gIB);
    gRiftPow=clamp(uRift.w,0.,1.5);
    gRiftShock=max(uRiftMeta.z,0.);
    gRiftTear=clamp(uRiftMeta.w,0.,1.25);
    gRiftSign=mod(floor(uRiftMeta.x),2.)<.5?1.:-1.;
    float disp=min(sqrt(.0144+uVar1.y*uVar1.y)*(1.+.40*gHit.y+.55*gHit.z+.40*gHit.w+.58*gIB.x+.24*gIB.w)+.32*gRiftPow,.85);
    // Body colour of the crystal: the secondary at full strength, softened by the primary.
    vec3 jewel=mix(cSec/max(max(cSec.r,max(cSec.g,cSec.b)),.04),
                   cPri/max(max(cPri.r,max(cPri.g,cPri.b)),.04),.25);
    int alphabet=${crystalTriad ? '0' : 'int(clamp(uVar1.x,0.,4.)+.5)'};
    gS=uVar0.z*(.75+.5*sat(uFlow));
    gPh=.35*T+uCam.w+.14*uInstPhase.x+gRiftSign*gRiftPow*(1.15*gRiftTear+.45*sin(max(uRift.z,0.)*2.4));
    gFill=mix(.50,.98,sat(uDensity));
    gHalo=.10+.28*sat(uResonance)+.16*gHit.w+.12*gIB.y+.09*gIB.w;
    gRow=clamp(3.5+3.5*sin(T*.28)+2.8*gPitch,0.,7.);
    gR=.90; gTh=.080; gGap=.016;
    float core=.735;
    if(gTopo==2) core=.40;
    if(gTopo==3){ gR=.785; gTh=.070; core=.64; }
    if(gTopo==4){ gR=.80; gTh=.055; core=.66; }
    if(gTopo==5){ gR=.93; gTh=.048; gGap=.085; core=.56; }
    gIn=mat3(1.);
    if(gTopo==5){ float inA=-.3*T-.16*uInstPhase.z; gIn[0]=vec3(cos(inA),0.,sin(inA)); gIn[2]=vec3(-gIn[0].z,0.,gIn[0].x);
        mat2 k=rot(1.15); gIn=mat3(1.,0.,0., 0.,k[0].x,k[0].y, 0.,k[1].x,k[1].y)*gIn; }
    // Bass fills the ribbons: they rise off the core and the cuts between them open.
    float flare=.036*gHit.x+.018*gIA.y;
    gR+=flare; gGap+=.35*flare+.014*gIB.y;

    // One ribbon at a time leaves the body. Its gate is closed whenever the index changes.
    float D=cameraDistance(), beat=T*.13, turn=floor(beat), u=fract(beat);
    float e=smoothstep(.06,.40,u)*(1.-smoothstep(.70,.98,u));
    float count=gTopo==2?1.:gN;
    gPk=gTopo==2||gTopo==5?-1.:mod(turn*3.+1.,count);
    gDel=e*min(uVar0.w*1.15*(1.+.45*gHit.x),max(D-1.18,0.));
    if(gRiftPow>.001&&gTopo!=2&&gTopo!=5){
        gDel=max(gDel,min((.34+.28*gRiftTear)*gRiftPow,max(D-1.22,0.)));
    }
    if(gTopo==1||gTopo==4){
        float a=(gPk+.5)/gN*TAU-PI;
        gAx=unit(vec3(cos(a),.35*uNeural.x,sin(a)));
    } else {
        float y=(2.*gPk+1.)/gN-1.;
        gAx=unit(vec3(.75*cos(turn*2.4+uNeural.x),1.5*y,.75*sin(turn*2.4+uNeural.x)));
    }
    if(e<=0.&&gRiftPow<=.001) gPk=-1.;

    float swell=1.+.007*sin(.31*T)*(1.+uK1.z)+.030*gHit.x;
    float portG=portrait();
    float aspG=uSize.x/max(uSize.y,1.);
    vec2 p=screenP()*portG;
    vec2 rPG=vec2(0.);
    float rScreenRing=0., rScreenCore=0.;
    if(gRiftPow>.001){
        rPG=(uRift.xy-.5)*vec2(aspG,1.)*2.*portG;
        vec2 rdG=p-rPG;
        float rDG=length(rdG);
        rScreenRing=exp(-18.*(rDG-gRiftShock*portG)*(rDG-gRiftShock*portG));
        rScreenCore=exp(-rDG*rDG/max(.05+.18*gRiftTear,.04));
        p=riftWarp(p,rPG,gRiftShock*portG,gRiftTear,gRiftPow*.68,uRiftMeta.x);
    }
    mat3 M=orbitMatrix(.10*T,gTopo==2?.55:.30);
    vec2 ptrP=(uPointer.xy-.5)*vec2(aspG,1.)*2.*portG;
    gPtrDir=unit(M*vec3(ptrP*.75,1.0));
    gRiftDir=gRiftPow>.001?unit(M*vec3(rPG*.75,1.0)):vec3(0.,0.,1.);
    vec3 ro=M*vec3(0.,0.,D)/swell, rd=M*normalize(vec3(p*.5,-1.));
    float pa=portG/max(uSize.y,1.);

    vec3 col=cVoid;
    float Rb=(gTopo==3||gTopo==4?1.14:1.02)+gDel*(gTopo==3?1.32:1.05)+(gTopo==3?1.65:1.3)*flare
            +.06*max(max(gIA.y,gIA.w),gIB.y)+.12*uPointer.z+.16*gRiftPow;
    float b=dot(ro,rd), disc=b*b-dot(ro,ro)+Rb*Rb;
    if(disc>0.){
        disc=sqrt(disc);
        float t0=max(0.,-b-disc), t1=-b+disc, cov;
        float hit=0.;
        float g2=b*b-dot(ro,ro)+core*core;
        float tCore=g2>0.?-b-sqrt(g2):1.e3;
        bool through=false;
        vec3 oc[3], dc[3];
        float transmission=1.;
        float attenuation[3]=float[3](1.,1.,1.);
        float soft=0., lens=0.;
        vec3 absorb=vec3(1.), lampDir=vec3(0.,1.,0.), weight=vec3(1.);
        for(int i=0;i<3;i++){ oc[i]=ro; dc[i]=rd; }

        vec3 o=ro, d=rd;
        float before=0., start=t0, far=t1;
        for(int layer=0;layer<2;layer++){
            if(layer==1){
                if(!through) break;
                o=oc[1]; d=dc[1]; before=hit; start=.035;
                // The second trace ends where the ray leaves the body, not somewhere behind it.
                float bo=dot(o,d);
                far=-bo+sqrt(max(bo*bo-dot(o,o)+Rb*Rb,0.));
            }
            // Share the trace between the two layers to keep ANGLE from
            // compiling another copy of the full distance field.
            hit=march(o,d,start,far,before,pa,cov);
            if(cov<.01) break;
            float hitVoice=gVoiceId;
            vec3 pos=o+d*hit, n=normalAt(pos);
            float loose=gPeel, edge=gEdge, ndv=sat(-dot(n,d));
            float vSlot=mod(hitVoice+.1,3.);
            float isBass=step(vSlot,1.), isMel=step(1.,vSlot)*step(vSlot,2.), isChd=step(2.,vSlot);
            float strandGain=isBass*gIA.y+isMel*gIA.w+isChd*gIB.y+.18*(gIA.y+gIA.w+gIB.y);
            float milk=frost*(.12+loose*e*.9);
            float F0=gTopo==4?.20:.045;
            float F=F0+(1.-F0)*pow(max(1.-ndv,1.e-5),5.);
            vec3 r=reflect(d,n)*M, nw=n*M;
            vec3 spec=studio(r,dome,.55*milk,cPri,cSec)*F*(.35+1.25*sat(uLight));
            // Dichroic coat: the angle and the bevel choose the hue of a reflection, and only the
            // hottest core of a lamp stays white.
            float filmShift=.22*gPitch*(.45+.55*isMel)+.08*strandGain;
            vec3 film=rainbow(.95*ndv+2.6*min(edge,.20)+.02*T+.16*gHit.z+filmShift);
            film=mix(film,jewel*(.35+.65*film.g),.42);
            film*=1.2/(.32+lum(film))*(1.+.55*gHit.y+.35*gHit.z+.38*strandGain+.22*gIB.w);
            spec*=mix(film,vec3(1.),smoothstep(.85,2.,lum(spec)));
            spec+=cPri*(.010+.17*pow(max(1.-ndv,1.e-5),3.))*(.5+sat(uLight))*(1.+.35*isChd*gIB.y);
            // Dispersion collects where the bevel turns away from the eye; hihat adds thin-film micro-sheen.
            float prism=(1.-smoothstep(.02,.10,edge))*pow(max(1.-ndv,1.e-5),1.4)*disp;
            spec+=rainbow(ndv*1.6+edge*7.+.1*uK1.x+.12*gHit.z+.22*gPitch)*prism*2.6*sat(.3+uLight)
                *(1.+1.5*gHit.y+.9*gHit.z+1.15*gIB.x+.35*gIB.w);
            float hatSheen=gIB.x*(.55+.45*sin(26.*edge+11.*ndv-3.2*uInstPhase.w))
                          *(1.-smoothstep(.01,.16,edge))*pow(max(1.-ndv,1.e-5),1.2);
            spec+=rainbow(ndv*2.2+edge*14.+.15*uInstPhase.w+.22*gPitch)*hatSheen*1.15*sat(.3+uLight);
            // Snare sends crisp specular glints rippling along ribbon spines.
            float spineArg=az(pos.xz)*2.+pos.y*3.-2.6*uInstPhase.w+hitVoice*1.7;
            float spineWave=.5+.5*sin(spineArg);
            float spinePulse=spineWave*spineWave*spineWave*spineWave*spineWave;
            float onSpine=smoothstep(.02,.11,edge);
            spec+=mix(vec3(1.),cAcc,.42)*gIA.z*spinePulse*onSpine*(.38+.62*pow(max(1.-ndv,1.e-5),.8))
                *(1.-.5*milk)*1.30*sat(.3+uLight);
            // The loose ribbon turns to mist with its spectrum gathered at the rim.
            float mist=sat((.35+frost)*loose*e+frost*.45);
            float wrap=sat(.55+.45*dot(nw,unit(vec3(-.4,.85,.45))));
            vec3 fog=mix(cPri,vec3(lum(cPri)),.35)*(.05+.30*wrap*wrap)
                +cSec*.16*(1.-wrap)+rainbow(1.25*ndv+edge*1.6+.18*gPitch)*pow(max(1.-ndv,1.e-5),1.5)*(.10+2.2*disp);
            fog*=smoothstep(0.,.50,ndv)*(.45+.9*sat(uLight));
            spec=mix(spec,fog+.35*spec,mist*.85);
            // Bevel crest: one hairline per wavelength, wide apart only where the dispersion is high.
            // It is brightest on the peeling ribbon, a fine jewel edge on the others, and leaves
            // the obsidian faces black. Red moves least, so it never slips into the gap.
            vec3 crest=vec3(edge-(gTopo==2?0.:gGap)-.024)-disp*vec3(-.08,0.,.24);
            float fine=.0065+.7*pa*(hit+before);
            vec3 split=exp(-crest*crest/(fine*fine))*(.0065/fine);
            split=max(split,vec3(split.g)); // a white core between a red and a blue flank
            spec+=split*(.26+.74*loose*e)*(.22+.78*pow(max(1.-ndv,1.e-5),2.))*(1.-.6*milk)*.62*sat(.3+uLight)
                *(1.+1.6*gHit.y+.7*gHit.w+1.1*gIA.z+.85*gIB.x+.45*isMel*gIA.w);
            col+=min(spec,vec3(2.2))*weight*cov;
            if(layer==0){
                weight=vec3((1.-F)*(1.-.45*mist)*.62);
                transmission=(1.-F)*(1.-.30*mist*cov);
                soft=.10*frost*(.15+loose*e*1.4);
                // A sliver of coverage or a mirror at grazing angle shows nothing of what is behind.
                through=cov>.08&&transmission>.12&&hit<tCore;
            }
            if(layer==0&&through){
                float eta=1.51;
                vec3 dg=refract(d,n,1./eta);
                float s=.012;
                for(int i=0;i<7;i++){
                    float q=-map(pos+dg*s);
                    if(q<.0015) break;
                    s+=max(q*1.05,.010);
                }
                // Beer and Lambert over the thickness just measured: thick glass is deep in colour.
                absorb=mix(vec3(1.),exp(-3.6*max(1.-jewel,vec3(0.))*s),cov);
                weight*=absorb;
                float deep=1.-exp(-3.*s);
                col+=jewel*.16*deep*deep*(1.-F)*(.3+.7*wrap)*(.45+.9*sat(uLight))*cov;
                // The lamp throws the signs onto the inside of the shell that faces away from it.
                vec3 lamp=M*unit(vec3(-.4,.85,.45));
                lampDir=unit(pos+.45*lamp);
                lens=cov*(1.-smoothstep(-.35,.75,dot(n,lamp)));
                // Away from every bevel the inner face is a plain sphere, so its normal is known.
                vec3 leave=pos+dg*s, ne=-unit(leave);
                if(gTopo>1||gPeel>.5||gEdge<gGap+.075||length(leave)>gR-.02) ne=normalAt(leave);
                for(int i=0;i<3;i++){
                    float ior=eta+disp*(i==0?-.5:(i==1?0.:.6));
                    vec3 di=refract(d,n,1./ior), dq=refract(di,-ne,ior);
                    // Total internal reflection: the bevel goes dark for this wavelength.
                    if(dot(dq,dq)<.25){ dq=di; attenuation[i]=.30; }
                    oc[i]=pos+di*s; dc[i]=unit(dq);
                }
            }
        }

        // Glyph field, analytically cut per wavelength: near side in full, far side as a ghost.
        // Steps 0 to 2 are the near side, 3 to 5 the far side, 6 the caustic. One loop, so the
        // glyph code is compiled once.
        vec3 near=vec3(0.), ghost=vec3(0.);
        float caustic=0.;
        for(int j=0;j<7;j++){
            int i=j%3;
            vec3 at=lampDir;
            float sig=.040, gain=lens;
            if(j<6){
                vec3 from=oc[i], dir=dc[i];
                float k=dot(from,dir), q=k*k-dot(from,from)+core*core;
                if(q<=0.) continue;
                q=sqrt(q);
                float t=j<3?-k-q:-k+q;
                if(t<=0.) continue;
                sig=(pa*D*.8+soft)/(core*max(q/core,.22));
                // Signs that face the eye lead; they recede toward the limb, and the far side recedes twice.
                float facing=smoothstep(.30,.96,q/core);
                gain=j<3?mix(.52,1.24,facing):mix(.42,.86,facing);
                if(j>2) sig=sig*1.5+.004;
                at=(from+dir*t)/core;
            }
            if(gain<=0.) continue;
            float mark=glyphs(at,sig,alphabet)*gain;
            vec3 band=vec3(i==0?1.:0.,i==1?1.:0.,i==2?1.:0.);
            if(j<3) near+=band*mark;
            else if(j<6) ghost+=band*mark;
            else caustic=mark;
        }
        vec3 pass=transmission*absorb*vec3(attenuation[0],attenuation[1],attenuation[2]);
        float glow=(.75+1.1*sat(uResonance))*(1.+.30*gHit.y+.45*gHit.w+.38*gIA.w+.26*gIB.y);
        col+=mix(cAcc,jewel,.5)*caustic*.14*(.4+sat(uResonance))*(1.+.35*gIA.z);
        col+=(near*cAcc*1.15+ghost*mix(cAcc,cPri,.55)*.17)*glow*pass;
        float m=length(cross(oc[1],dc[1]));
        col+=cSec*exp(-m*m*5.)*(.022+.11*frost+.05*gHit.x+.12*gHit.w+.08*gIB.y+.05*gIB.w+.04*gIA.x)*(.4+sat(uResonance))*pass;
    }
    if(gRiftPow>.001){
        vec3 prismRing=rainbow(length(p-rPG)*1.4-max(uRift.z,0.)*.55);
        col+=prismRing*(rScreenRing*.92+rScreenCore*.38*gRiftTear)*gRiftPow*(.55+.45*sat(uLight));
    }
    color=vec4(clamp(col,0.,2.2),1.);
}
`;

// =========================================================================
// 2. CHROMATIC ORB
// p0 topology  p1 m  p2 n  p3 enamel rings per eye  p4 hairline width  p5 warp  p6 relief  p7 palette walk
// =========================================================================
const ORB = PRELUDE + `
int gTopo;
float gM,gNn,gWarp,gXw,gT,gRim;
float gOrbRiftPow,gOrbRiftShock,gOrbRiftTear,gOrbRiftSign;
vec3 gOrbRiftDir;

const vec3 ICO[6]=vec3[6](vec3(0.,.525731,.850651),vec3(0.,-.525731,.850651),vec3(.850651,0.,.525731),
    vec3(.850651,0.,-.525731),vec3(.525731,.850651,0.),vec3(-.525731,.850651,0.));

// Continuous eye field in [-1,1]. ab: vanishes on the saddles. cell: eye lattice.
float field(vec3 n,out vec2 ab,out vec2 cell){
    float T=gT;
    if(gOrbRiftPow>.001){
        float rAlign=clamp(dot(n,gOrbRiftDir),-1.,1.);
        float rAng=acos(rAlign);
        float rRing=exp(-14.*(rAng-gOrbRiftShock*1.2)*(rAng-gOrbRiftShock*1.2));
        float rCore=exp(-2.2*rAng*rAng);
        n=unit(riftSpin3(n,gOrbRiftDir,gOrbRiftSign*gOrbRiftPow*(1.55*gOrbRiftTear*rCore+.72*rRing)));
    }
    float lat=asin(clamp(n.y,-.99999,.99999)), rho=length(n.xz), th=az(n.xz);
    float open=smoothstep(.04,.40,rho);
    float A=gM*th+gWarp*1.5*sin(2.6*n.y+.55*T)+.35*sin(2.*n.x+.4*T);
    float B=gNn*lat+gWarp*1.6*sin(2.1*n.x-1.3*n.z-.45*T)+.6*sin(.5*T);
    ab=vec2(1.);
    cell=vec2(0.);
    gRim=0.;
    if(gTopo==4){
        // Terrain: domain-warped harmonics directly on the solid, so there is no pole at all.
        vec3 q=n*gM*.46+vec3(.10*T,.07*T,-.08*T)+gXw*.6;
        q+=gWarp*1.15*sin(q.yzx*1.3+vec3(.21,.17,-.19)*T);
        q+=gWarp*.55*sin(q.zxy*2.3+vec3(1.7,.4,2.9));
        float v=sin(q.x)*cos(q.y*1.1)+sin(q.y*.9)*cos(q.z)+sin(q.z*1.07)*cos(q.x);
        v+=.32*sin(q.x*2.1+q.y*1.7)*sin(q.z*2.3)*(gNn*.12);
        return clamp(v*.52,-1.,1.);
    }
    if(gTopo==5){
        vec3 a1=unit(vec3(.72,.38+.12*sin(.3*T),.58)), a2=unit(vec3(-.74,-.30,.60));
        float d1=acos(clamp(dot(n,a1),-.99999,.99999)), d2=acos(clamp(dot(n,a2),-.99999,.99999));
        float w=gWarp*2.*sin(3.*n.y+.5*T);
        ab=vec2(cos(gM*2.*d1-1.1*T+w),cos(gNn*2.*d2-1.1*T-w+gXw));
        return .5*(ab.x+ab.y);
    }
    if(gTopo==7){
        float s=0.;
        for(int i=0;i<6;i++) s+=cos((gM*1.15+.25*gNn*gXw)*dot(n,ICO[i])+.35*sin(.5*T+gWarp*6.*n.y));
        return clamp(s/3.2-.10,-1.,1.);
    }
    if(gTopo==3){
        // Mercator coordinate: the spiral keeps its pitch all the way into the pole.
        float w=log(max((1.+n.y)/max(rho,.02),.02));
        float a=gM*th+gNn*w-1.2*T+gWarp*1.4*sin(2.*n.x+T*.5), c=2.*th-1.6*w+.5*T+gXw;
        return cos(a)*(.62+.38*cos(c));
    }
    A+=.8*gXw;
    if(gTopo==1) B+=.95*cos(A)*open;
    if(gTopo==2){
        float s=cos(2.*A)*open+2.*mix(1.,cos(A),open)*cos(1.7320508*B*.62);
        // The hexagonal sum spans -1.5 to 3; centre it so eyes and honeycomb both carry rings.
        return clamp(s/2.25-.3333,-1.,1.);
    }
    if(gTopo==6){
        // Hopper crystal: square terraces, stepped with the triangle wave of both phases.
        vec2 t=vec2(abs(fract(A/TAU)-.5),abs(fract(B/TAU)-.5))*4.-1.;
        t.x=mix(0.,t.x,open);
        float e=1.-max(abs(t.x),abs(t.y));
        cell=vec2(floor(A/PI),floor(B/PI));
        return clamp(e*2.-1.,-1.,1.);
    }
    // Unequal cosine sum: staggered ovals, with undulating bands flowing between the rows.
    float ca=cos(A), cb=cos(B), v=.45*mix(1.,ca,open)+.55*cb+.32*gXw*sin(A)*sin(B)*open;
    // Peaks sit on even lattice points, wells on odd ones. Inside gRim every contour is closed.
    if(v>0.){
        cell=2.*vec2(floor(A/TAU+.5),floor(B/TAU+.5));
        gRim=max(.10,1.-.90*open);
    } else {
        cell=2.*vec2(floor(A/TAU),floor(B/TAU))+1.;
        gRim=.10;
    }
    if(ca*cb<0.) ab=vec2(mix(1.,sin(A),open),sin(B));
    return clamp(v,-1.,1.);
}

// Five-jewel loop with wide plateaus. Neighbouring inks meet briefly, never as mud.
vec3 gem(float h,vec3 g[5]){
    h=fract(h)*5.;
    int i=min(int(h),4), k=i==4?0:i+1;
    vec3 c=mix(g[i],g[k],smoothstep(.36,.64,h-float(i)));
    return max(mix(vec3(lum(c)),c,1.18),vec3(0.));
}

void main(){
    PALETTE
    gTopo=int(clamp(uVar0.x,0.,7.)+.5);
    gM=max(1.,floor(uVar0.y+.5)); gNn=max(1.,uVar0.z);
    gT=clockT();
    float T=gT, kick=kickAmp();
    // Bass bends the harmonics, lifts the relief and fills the body, all by bounded amounts.
    vec4 hit=pulse();
    vec4 ia=instA(), ib=instB();
    float melPitch=instPitch(ia,ib);
    gWarp=uVar1.y*(.45+1.1*sat(uFlow+.06*uNeural.w)+.26*hit.x+.18*ia.y);
    gXw=sin(uCam.w);
    float K=max(1.,uVar0.w)*(1.+.07*ib.y+.03*ib.w), lineW=uVar1.x*(1.+.45*hit.y+.35*ia.z), relief=uVar1.z*(1.+.55*hit.x+.25*ib.y), wander=uVar1.w;

    float portO=portrait();
    float aspO=uSize.x/max(uSize.y,1.);
    vec2 p=screenP()*portO;
    float D=cameraDistance(), pa=portO/max(uSize.y,1.);
    mat3 M=orbitMatrix(.09*T,.245);
    gOrbRiftPow=clamp(uRift.w,0.,1.5);
    gOrbRiftShock=max(uRiftMeta.z,0.);
    gOrbRiftTear=clamp(uRiftMeta.w,0.,1.25);
    gOrbRiftSign=mod(floor(uRiftMeta.x),2.)<.5?1.:-1.;
    vec2 rPO=vec2(0.);
    float rOrbRing=0., rOrbCore=0., rOrbInv=0.;
    if(gOrbRiftPow>.001){
        rPO=(uRift.xy-.5)*vec2(aspO,1.)*2.*portO;
        vec2 rdO=p-rPO;
        float rDO=length(rdO);
        rOrbRing=exp(-18.*(rDO-gOrbRiftShock*portO)*(rDO-gOrbRiftShock*portO));
        rOrbCore=exp(-rDO*rDO/max(.05+.18*gOrbRiftTear,.04));
        rOrbInv=sat((rOrbRing*1.25+.75*rOrbCore*gOrbRiftTear)*sat(gOrbRiftPow));
        p=riftWarp(p,rPO,gOrbRiftShock*portO,gOrbRiftTear,gOrbRiftPow*.70,uRiftMeta.x);
    }
    gOrbRiftDir=gOrbRiftPow>.001?unit(M*vec3(rPO*.75,1.)):vec3(0.,0.,1.);
    vec3 ro=M*vec3(0.,0.,D), rd=M*normalize(vec3(p*.5,-1.));
    // Ray distance before rotation avoids cancellation on the optical axis.
    float p2=dot(p,p), near2=D*D*p2/(4.+p2), b=dot(ro,rd);
    float R=.93*(1.+.004*sin(.37*T)+.045*hit.x), px=pa*D;
    float inside=R*R-near2;
    vec3 pos=ro+rd*(-b-sqrt(max(inside,0.)));
    vec2 ab, cell;
    float height=0.;
    // Skip empty sky, leaving a guard band for the derivatives below.
    float top=R+relief*.62;
    if(relief>.001&&near2<(top+3.*px)*(top+3.*px)){
        // Thin displaced shell. Long strides cross the empty layer, shorter ones settle on the
        // relief. The exit residual lies far below a pixel, so the surface stays a smooth
        // function of the pixel and its screen slope stays clean.
        float q=top*top-near2, t=-b-sqrt(max(q,0.)), far=-b;
        float best=1.e3;
        for(int i=0;i<11;i++){
            vec3 x=ro+rd*t;
            float r=max(length(x),1.e-4);
            float s=r-R-relief*.60*abs(field(x/r,ab,cell));
            best=min(best,s);
            t=min(t+s*(i<4?.92:.72),far);
            if(abs(s)<.03*px) break;
        }
        pos=ro+rd*t;
        float r=max(length(pos),1.e-4);
        height=r-R;
        // A converged hit has zero residual. Fade misses over one pixel.
        inside=2.*R*(.5*px-best);
    }
    vec3 n=unit(pos);
    float fv=field(n,ab,cell);

    // The root undoes the parabola around each pupil, so rings are evenly spaced to the centre.
    float af=min(abs(fv),1.);
    float mag=gTopo==6?af:1.-sqrt(1.-af+1.e-5);
    float L=K*sign(fv)*mag*(1.+.012*sin(.48*T));
    float g=max(fwidth(L),1.e-4);
    float saddle=pow(abs(ab.x)+1.e-3,.62)+pow(abs(ab.y)+1.e-3,.62);
    float gs=max(fwidth(saddle),1.e-4);
    vec2 slope=vec2(dFdx(height),dFdy(height))/max(pa*D,1.e-5);

    // Eyes are relatives, not confetti: hue comes from a slow gradient over the whole orb.
    bool lattice=gTopo==0||gTopo==1||gTopo==6;
    // Outside gRim a band belongs to the orb, inside it to one eye, so no seam cuts a ring.
    float s=abs(L), j=floor(s), u=s-j, drift=min(wander,1.);
    vec3 axis=unit(vec3(.6,.5+.45*melPitch,.62));
    float base=wander*.30*dot(n,axis)+(.05*T+.07*hit.z)*drift+.24*melPitch+.12*melPitch*n.y, hue=base+(.085+.04*ib.y)*j*drift;
    vec3 e=fv>0.?vec3(.5,.6,.3):vec3(.5,.1,.8);
    if(!lattice||wander<.1) hue+=fv>0.?0.:.60;
    float rim=K*(gTopo==6?gRim:1.-sqrt(1.-min(gRim,1.)));
    if(lattice&&j>=rim){
        float lon=cell.x*PI/gM, la=clamp(cell.y*PI/gNn,-1.5,1.5);
        e=h3(ivec3(int(mod(cell.x,2.*gM)+.5),int(cell.y),17));
        vec3 c=vec3(cos(la)*cos(lon),sin(la),cos(la)*sin(lon));
        if(wander>=.1) hue=wander*.30*dot(c,axis)+(.05*T+.07*hit.z)*drift+.24*melPitch+.10*melPitch*c.y+((e.x-.5)*.62+(.13+.05*ib.y)*j)*drift;
    }
    if(gTopo==1) hue+=.12*j;

    // Rich palettes grow royal violet, cyan and acid gold out of their own channels.
    if(gOrbRiftPow>.001) hue+=.50*rOrbInv;
    float kin=smoothstep(1.5,2.,wander);
    vec3 jewels[5];
    jewels[0]=cPri;
    jewels[1]=mix(mix(cPri,cSec,.35),vec3(.55*cPri.b,cPri.g,max(cPri.r,cPri.b)),kin);
    jewels[2]=mix(mix(cSec,cAcc,.22),vec3(cSec.r,cSec.g,1.15*max(cSec.g,cSec.b)),kin);
    jewels[3]=cSec;
    jewels[4]=mix(mix(cPri,cAcc,.60),vec3(.80*max(cPri.r,cAcc.r),.40*(cSec.g+cAcc.g),.03),kin);
    vec3 white=mix(vec3(lum(cAcc)),cAcc,.75)*(.62+.62*sat(uLight));
    vec3 lit=gem(hue,jewels)*(1.10+.25*sat(uResonance)), obsidian=cVoid+.025*lit;

    // One unit of L: white hairline, obsidian, jewel enamel, obsidian. Ink only changes under black.
    vec3 rings=mix(obsidian,lit,lineAA(u-.54,.21,g));
    // The zero contour is the seam between two lenses: it stays black lacquer, never a white line.
    float contour=lineAA(abs(fract(L+.5)-.5),.5*lineW,g)*smoothstep(.25,.75,s);
    rings=mix(rings,white,contour*(.55+.45*exp(-s*.35)));
    // Pupil: obsidian moat, jewel iris, then a black well with one pinpoint of light at its bottom.
    // Terraces bottom out along their shared edge, not in a point, so only their summit gets one.
    float c0=K-s+(gTopo==6&&fv<0.?9.:0.);
    vec3 iris=gem(hue+.40*drift,jewels)*(1.10+.25*sat(uResonance));
    vec3 core=e.y<.72?.4*obsidian:mix(obsidian,lit,.16);
    float irisMask=fillAA(c0-.98,g)*(1.-fillAA(c0-.62,g));
    rings=mix(rings,.5*obsidian,fillAA(c0-1.30,g));
    // The iris brightens toward its inner rim, as light does at the bottom of cut glass.
    rings=mix(rings,iris*(1.30-.65*smoothstep(.55,1.,c0)),fillAA(c0-.98,g));
    rings=mix(rings,core,fillAA(c0-.62,g));
    float point=fillAA(c0-(e.y<.80?.13:.20),g);
    rings=mix(rings,mix(iris,white,.65)*1.45,point);
    // Unresolved rings settle on their own average: dark jewel, never pastel.
    float keep=1.-smoothstep(.38,.85,g*mix(1.25,.85,sat(uDensity)));
    vec3 mean0=mix(obsidian,gem(base,jewels),.46)+white*.55*lineW;
    vec3 col=mix(mean0,rings,keep);
    // Dimensional phase-inversion across the enamel shockwave band.
    if(gOrbRiftPow>.001){
        vec3 invCol=max(vec3(.025),(lit*1.25+white*.52)-col*.82);
        col=mix(col,invCol,rOrbInv*.78);
    }

    // Four-pointed stars where neighbouring eyes touch.
    if(lattice&&gTopo!=6){
        float size=.46+.32*sat(uResonance)+.10*ib.x+.08*ia.z;
        float star=fillAA(saddle-size,gs)*(1.-smoothstep(.45,1.1,gs));
        col=mix(col,white*(1.05+.55*ib.x+.45*ia.z),star);
    }
    // The ring travels under its own clock. Each beat gilds its current position.
    float front=abs(fv)-(.5+.46*sin(.74*T));
    col+=(lit+.15*white)*exp(-90.*front*front)*(kick*.55+.65*hit.y);
    // Concentric shell ripples spin independently by voice (bass/melody/chords) on the enamel rings.
    float orbAz=az(n.xz);
    float shellSlot=mod(j+.1,3.);
    float sBass=(.5+.5*sin(2.*orbAz-1.6*uInstPhase.x+j*.9))*ia.y*step(shellSlot,1.);
    float sMel=(.5+.5*sin(3.*orbAz+2.1*uInstPhase.y+3.5*melPitch))*ia.w*step(1.,shellSlot)*step(shellSlot,2.);
    float sChd=(.5+.5*sin(orbAz-1.2*uInstPhase.z+1.4*n.y))*ib.y*step(2.,shellSlot);
    col+=mix(lit,white,.32)*(sBass*sBass*.45+sMel*sMel*.62+sChd*sChd*.40)*keep;

    // Every eye is a ground lens. The eye field itself is the height map, so its screen
    // gradient gives the glass normal without a second evaluation of the field.
    vec3 sx=dFdx(pos), sy=dFdy(pos), r1=cross(sy,n), r2=cross(n,sx);
    float det=dot(sx,r1);
    vec3 climb=(dFdx(L)*r1+dFdy(L)*r2)*(det<0.?-1.:1.)*(fv<0.?-1.:1.)/max(abs(det),1.e-10);
    // Only the direction counts. The floor lets it vanish calmly on saddles.
    float calm=.14*K*gM;
    climb*=inversesqrt(dot(climb,climb)+calm*calm);
    // Dome: level over the pupil, steep at the seam. Bead: each enamel ring is slightly cushioned.
    float lens=1.-smoothstep(.22,.60,g/K);
    float tilt=1.15*(1.-mag)*lens-.34*sin(TAU*(u-.54))*keep*(1.-fillAA(c0-1.30,g));
    vec3 nw=n*M, N=unit(n-tilt*climb)*M, V=-(rd*M);
    float ndv=sat(dot(nw,V)), nv=sat(dot(N,V));

    // Twilight: one high window at the left, a thin cold sliver behind the right limb.
    const vec3 KEY=vec3(-.5495,.6194,.5607), SLIVER=vec3(.8628,-.2876,-.4157);
    float sun=dot(nw,KEY), day=smoothstep(-.42,.88,sun);
    float micro=sat(dot(N,KEY)), limb=smoothstep(0.,.66,ndv);
    // Lacquered crevices: the seam swallows light over the first enamel ring.
    float seam=mix(.90,mix(.05,1.,smoothstep(0.,1.05,s)),lens);
    vec3 raw=col;
    col*=(.045+1.02*day)*(.34+1.02*micro)*mix(.16,1.,limb)*seam;
    if(relief>.001) col*=clamp(1.+.40*dot(slope,vec2(-.6,.8)),.45,1.6);
    // A cabochon also glows on the side turned away from the lamp.
    float inner=sat(-1.5*dot(N-nw,KEY))*(1.-mag);
    col+=raw*inner*seam*limb*(.05+.42*day)*(1.+.9*hit.w);
    // Irises keep a coal alight on the night side.
    col+=raw*max(irisMask,point)*keep*limb*(.16+.30*(1.-day))*(1.+1.1*hit.y+.9*hit.w+.45*ia.x);
    // Plasma veins: the hairlines conduct every accent, also through the dark half.
    col+=mix(lit,white,.35)*contour*keep*limb*(.55*hit.y+.30*hit.z+.75*hit.w+.50*ia.z+.30*ib.y);
    // Snare ignites crisp meridian highlights across the orb.
    float merRho=length(n.xz);
    float merW=max(pa*D/max(merRho,.08),.016);
    float merS=sin(6.*orbAz-1.2*uInstPhase.y);
    float merGlow=exp(-merS*merS/max(merW*20.,.008))*smoothstep(.08,.32,merRho);
    col+=mix(white,lit,.38)*merGlow*ia.z*(.45+.55*day)*limb*.92;

    // Clearcoat. The film shifts hue with the grazing angle and mirrors only the two windows.
    vec3 bounce=reflect(-V,N);
    float fres=.035+.965*pow(max(1.-nv,1.e-5),5.);
    float window=smoothstep(.15,.92,dot(bounce,KEY)), sliver=smoothstep(.10,.90,dot(bounce,SLIVER));
    vec3 film=.55+.45*cos(TAU*(vec3(0.,.33,.67)*(1.+.25*hit.z+.22*ib.x)+1.35*nv+.35*hue+.15*hit.z+.24*melPitch));
    film=mix(film,lit/max(max(lit.r,lit.g),max(lit.b,.05)),.42);
    float coat=(.35+.75*sat(uLight))*mix(.45,1.,seam)*(1.+.70*hit.y+.35*hit.w+.38*ib.w);
    col+=film*fres*(1.05*window*smoothstep(-.5,.3,sun)+.80*sliver)*coat;
    // Chromatic rim: the film catches fire along the limb with air, snare and drop.
    col+=film*pow(max(1.-ndv,1.e-5),3.)*(.35+.65*day)*(.22*hit.y+.42*hit.z+.45*hit.w+.36*ib.x+.24*ib.y);
    // Hihat ignites prismatic caustic sparks on eye domes and grazing rims.
    float hatWave=.5+.5*sin(2.7*uInstPhase.w+e.x*19.+e.z*11.+8.*n.y);
    float hatSpark=hatWave*hatWave*hatWave*hatWave*hatWave*hatWave;
    col+=film*hatSpark*ib.x*(max(irisMask,point)*1.35+.55*pow(max(1.-nv,1.e-5),1.5))*limb*keep;
    // Pinpoint on every dome. Unresolved lenses widen and dim it instead of sparkling.
    float rough=sat(1.7*g/K*4.), nh=sat(dot(N,unit(KEY+V)));
    col+=mix(vec3(1.),white,.45)*pow(max(nh,1.e-5),mix(190.,26.,rough))*mix(1.55,.10,rough)
        *smoothstep(-.35,.15,sun)*coat*(1.+.25*kick+.45*ia.z);

    float cover=sat(.5+inside/(2.*R*px));
    // A breath of its own light hangs in the velvet behind the lit limb.
    float away=max(sqrt(near2)-R,0.);
    vec3 night=cVoid+mix(cPri,cSec,.4)*(.030+.030*hit.x+.075*hit.w+.045*ib.y)*exp(-8.*away)*sat(.5+.6*dot(p,KEY.xy)/max(length(p),.1));
    vec3 finalOrb=mix(night,col,cover);
    // Three concentric chromatic orbital shells spin analytically at distinct uInstPhase rates (0 when music off).
    float orbAct=ia.y+ia.w+ib.y+ib.w;
    if(orbAct>.002){
        float tHit=inside>0.?dot(pos-ro,rd):1.e5;
        vec3 shellCol=vec3(0.);
        for(int k=0;k<3;k++){
            float sk=float(k);
            float sGain=k==0?ia.y:(k==1?ia.w:ib.y);
            if(sGain<.003) continue;
            float tilt=k==0?.42:(k==1?.58+.52*melPitch:-.34+.18*sin(.35*uInstPhase.z));
            float yawS=k==0?.30*uInstPhase.x:(k==1?-.42*uInstPhase.y:.22*uInstPhase.z);
            vec3 nS=unit(vec3(sin(yawS)*sin(tilt),cos(tilt),cos(yawS)*sin(tilt)));
            float dn=dot(rd,nS);
            if(abs(dn)<1.e-4) continue;
            float tS=-dot(ro,nS)/dn;
            if(tS<=0.||(inside>0.&&tS>=tHit)) continue;
            vec3 hp=ro+rd*tS;
            float hr=length(hp);
            float rS=k==0?1.04+.06*ia.y:(k==1?1.11+.08*ia.w+.05*ib.y:1.18+.13*ib.y+.06*ib.w);
            float dr=abs(hr-rS);
            float rw=.0075+.008*sGain+.004*ib.w;
            float ring=exp(-dr*dr/max(rw*rw,1.e-6));
            float pAng=az(hp.xz)-(k==0?1.4*uInstPhase.x:(k==1?-2.0*uInstPhase.y:1.0*uInstPhase.z));
            float aC=.5+.5*cos((k==1?2.:1.)*pAng);
            float arc=.32+.68*aC*aC;
            vec3 hueS=.5+.5*cos(TAU*(vec3(0.,.33,.67)+.18*sk+.26*melPitch+.12*pAng));
            vec3 jBase=k==0?jewels[0]:(k==1?jewels[2]:jewels[4]);
            vec3 sTint=mix(jBase,hueS,.55);
            shellCol+=sTint*ring*arc*sGain*(k==1?1.05:.78)*(1.+.55*ia.z+.35*ib.x);
        }
        finalOrb+=shellCol;
    }
    if(gOrbRiftPow>.001){
        vec3 rHue=.5+.5*cos(TAU*(vec3(0.,.33,.67)+.85*length(p-rPO)-.45*max(uRift.z,0.)));
        finalOrb+=mix(rHue,white,.32)*(rOrbRing*.88+rOrbCore*.32*gOrbRiftTear)*gOrbRiftPow;
    }
    color=vec4(clamp(finalOrb,0.,2.2),1.);
}
`;

// =========================================================================
// 3. ORBITAL SINGULARITY
// p0 topology  p1 field strength  p2 axis  p3 eccentricity  p4 marks  p5 disc mass  p6 drafting  p7 transparency
//
// Every edition is one complex potential: up to four charges, a dipole and a uniform stream.
//   L(z) = sum q_i log(z-a_i) + kap/(z-b) + stream*z
// Its level lines and field lines cross at right angles everywhere, so a square lattice in
// potential space always lands on the sheet as round dots, tangent circles and true spirals.
// The charges are whole numbers. One turn around a pole is then a whole number of cells,
// and the lattice (gN marks, gM spiral arms) closes on itself without a seam.
// The discs are chains of kissing circles in the same space, carried by Moebius maps.
// Nothing on the sheet has a stored position.
// =========================================================================
const ORBITAL = PRELUDE + `
float gPol,gGlass,gFill,gVivid;
float gN,gM,gB,gOut,gAxis,gS;
vec4 gFan;
vec3 gPole[4],gMob;
vec2 gCtr,gSq,gOrg;
int gCopies;
bool gMoved,gBody;
vec3 kVoid,kPri,kSec,kAcc,kBlack,kCream,kPeri,kLine;

// Chroma lift at constant luminance, for paint only. Lines keep the plain ink.
// Air and drop drive the saturation, so the paint wakes up without getting lighter.
vec3 pigment(vec3 k,float s){ return max(mix(vec3(lum(k)),k,s*gVivid),vec3(0.)); }

vec3 swatch(float h){
    return h<.38?(h<.20?kPri:kSec):h<.70?(h<.56?kAcc:kBlack):(h<.85?kPeri:kCream);
}
void over(inout vec3 c,vec3 k,float a){ c=mix(c,k,sat(a)); }
// Painted gouache: part opaque, part multiplied on paper or added on a dark sheet.
void glaze(inout vec3 c,vec3 k,float a){
    k=pigment(k,1.20);
    vec3 day=k*c*1.28, night=c*.8+k*.55;
    c=mix(c,mix(k,mix(night,day,gPol),gGlass),sat(a));
}

vec2 cmul(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); }

// Where the painter opens the fan. Only whole multiples of the winding angle appear inside
// the cosine, so the opening closes without a seam. w returns (log radius, winding angle).
float veil(vec2 g,vec2 z,float off,out vec2 w){
    w=TAU*vec2(gN*g.x-gM*g.y,gM*g.x+gN*g.y)/(gN*gN+gM*gM);
    float v=smoothstep(gFan.w-.55,gFan.w+.55,cos(gFan.x*w.y+gFan.y*w.x+gFan.z+off));
    v*=1.-smoothstep(gOut-.34,gOut,length((z-gCtr)*gSq));
    // The stream that leaves a source stays inside its own body: a comet, not a wallpaper.
    if(gBody) v*=1.-smoothstep(2.30,3.05,abs(w.y));
    return v;
}

// A Moebius map x -> A+B/(x-P) sends every circle to a circle, so tangent chains stay tangent.
vec3 place(vec3 c,int j){
    if(gMoved){
        vec2 d=c.xy-vec2(gMob.z,0.);
        float q=dot(d,d)-c.z*c.z;
        q=abs(q)<1.e-3?1.e-3:q;
        c=vec3(vec2(gMob.x,0.)+gMob.y*vec2(d.x,-d.y)/q,abs(gMob.y*c.z/q));
    }
    c*=gS;
    vec2 o=gCopies>1?gPole[j].xy:gOrg;
    return vec3(rot(gAxis+TAU*float(j)/float(gCopies))*c.xy+o,c.z);
}
// The automorphism of the unit disc that pushes its centre off axis by a.
vec3 lean(float a){ return vec3(-1./a,-(1.-a*a)/(a*a),1./a); }

void main(){
    PALETTE
    int topo=int(clamp(uVar0.x,0.,9.)+.5);
    float tf=float(topo), T=clockT(), kick=kickAmp();
    float force=clamp(uVar0.y,.45,1.2), marks=max(6.,floor(uVar1.x+.5));
    float draft=sat(uVar1.z), mass=sat(uVar1.y);
    gPol=smoothstep(.10,.30,lum(cVoid));
    vec4 hit=pulse();
    vec4 ia=instA(), ib=instB();
    float melPitch=instPitch(ia,ib);
    gVivid=1.+.30*hit.z+.15*hit.w+.18*ib.y+.12*ib.w;
    gGlass=sat(uVar1.w); gFill=sat(uDensity);
    float slide=T*.26+.5*sin(T*.21)*uFlow+.16*uInstPhase.x;
    kVoid=cVoid; kPri=cPri; kSec=cSec; kAcc=cAcc;
    // Black ink on paper; on a dark sheet the same role becomes a quiet pigment.
    kBlack=mix(mix(cVoid,cPri,.20),vec3(.010,.011,.016),gPol);
    kCream=mix(mix(cVoid,cAcc,.30),mix(cVoid,cAcc,.42),gPol);
    kPeri=mix(mix(cVoid,cPri,.50),mix(cPri,cVoid,.52),gPol);
    // Construction ink: black on paper, a thin pale line on a dark sheet.
    kLine=mix(mix(cVoid,cPri,sat(.52+.26*hit.y+.16*hit.w)),kBlack,gPol);

    // Give the stream a full tail and the twin wells space to turn on a phone.
    float fit=topo==6?1.46:topo==1?1.42:topo==3?1.39:topo==8?1.32:
              topo==4?1.25:topo==9?1.:1.19;
    float portS=portrait();
    float aspS=uSize.x/max(uSize.y,1.);
    vec2 p=screenP()*fit*portS;
    vec2 rRawP=(uRift.xy-.5)*vec2(aspS,1.)*2.*fit*portS;
    if(uSize.x<uSize.y && (topo==1||topo==6)){ p=vec2(p.y,-p.x); rRawP=vec2(rRawP.y,-rRawP.x); }
    vec2 pinch=(topo==6?vec2(.32,-.17):vec2(.02,-.04))+.05*uNeural.xy;
    vec2 L0=card(p,0.)-pinch, L1=card(p,.06)-pinch, L3=card(p,.20)-pinch;
    float rPowS=clamp(uRift.w,0.,1.5);
    float rShockS=max(uRiftMeta.z,0.)*fit*portS;
    float rTearS=clamp(uRiftMeta.w,0.,1.25);
    float rSignS=mod(floor(uRiftMeta.x),2.)<.5?1.:-1.;
    vec2 rLS=vec2(0.);
    float rLensD=9., rLensRing=0., rLensCore=0., rPhoton=0., rHorizon=0.;
    if(rPowS>.001){
        rLS=card(rRawP,.06)-pinch;
        vec2 dL=L1-rLS;
        float rL=length(dL);
        rLensD=rL;
        float eR=(.16+.24*rTearS)*fit;
        float lensPull=rPowS*(eR*eR)/(rL*rL+.065)*(1.-smoothstep(0.,2.2*fit,rL));
        float swirlS=rSignS*rPowS*(1.35*rTearS*exp(-2.2*rL)+.48*exp(-12.*(rL-rShockS)*(rL-rShockS)));
        vec2 warpD=rot(swirlS)*dL*(1.+min(lensPull*.85,1.1));
        vec2 shiftL=warpD-dL;
        L0+=shiftL*.78; L1+=shiftL; L3+=shiftL*1.12;
        rLensRing=exp(-18.*(rL-rShockS)*(rL-rShockS));
        rLensCore=exp(-rL*rL/max(.04+.16*rTearS,.04));
        float rPD= (rL-eR*.56)/max(.032+.018*rTearS,.02);
        rPhoton=exp(-rPD*rPD)*sat(rTearS*1.4);
        rHorizon=(1.-smoothstep(eR*.32,eR*.50,rL))*sat(rTearS*1.4);
    }
    float px0=.5*(length(dFdx(L0))+length(dFdy(L0)));
    float px1=.5*(length(dFdx(L1))+length(dFdy(L1)));
    float px3=.5*(length(dFdx(L3))+length(dFdy(L3)));
    // A beat warms the accent ink. Bass opens the fan and fills the weights further down;
    // positions, winding and hands stay with the clock.
    kAcc=mix(kAcc,kSec,sat(.24*kick+.18*hit.y));
    // Free topologies turn forever. The four that have an up or a course only sway.
    bool still=topo==4||topo==6||topo==7||topo==9;
    gAxis=uVar0.z+.35*sin(uCam.w)+.03*sin(T*.4)+(still?.05*sin(T*.17):.022*T);
    vec2 ex=vec2(cos(gAxis),sin(gAxis)), ey=vec2(-ex.y,ex.x);
    float ecc=clamp(.10+.42*sat(uVar0.w)+.07*sin(T*.19)+.10*uNeural.x+.12*(sat(uPanini.y)-.5),.04,.56);
    float open=.8*(sat(uPanini.w)-.5)+.045*T;
    vec3 col=cVoid;

    // The ten topologies. Each sets its charges, its lattice, its opening and its chain law.
    for(int i=0;i<4;i++) gPole[i]=vec3(0.);
    vec2 kap=vec2(0.), stream=vec2(0.);
    float base=0., gap=.16, hole=0.;
    gN=2.*marks; gM=0.; gB=3.; gOut=1.22; gS=1.; gCopies=1;
    gFan=vec4(1.,0.,open,-.5);
    gCtr=vec2(0.); gSq=vec2(1.); gOrg=vec2(0.); gMob=vec3(0.);
    gMoved=false; gBody=false;
    // Chain law 0: kissing spiral. 1: ring of kissing circles. 2: pendulums. 3: resonant orbits. 4: one weight.
    int law=0, items=14, each=1;
    float ratio=.74, stride=.86, r0=.70, from=0., mid=0.;
    if(topo==0){
        // One pole turned inside out: tangent circles in the pinch, a galaxy outside it.
        gPole[0]=vec3(0.,0.,1.); kap=.10*force*ex;
        gM=24.; gB=4.; gFan=vec4(1.,1.2,open-gAxis,-.15);
    } else if(topo==1){
        // Two opposite weights. Every disc leaves one and is taken in by the other.
        float d=.54*(.80+.22*force)*(1.+.03*sin(T*.23));
        gPole[0]=vec3(-d*ex,1.); gPole[1]=vec3(d*ex,-1.);
        gM=12.; gB=4.; gOut=1.36; gSq=vec2(.72,1.); gFan=vec4(1.,.6,open,-.5);
        gMoved=true; gMob=vec3(1.,-2.,-1.); gS=d;
        items=16; ratio=.62; stride=.90; r0=1.; mid=8.; from=.45*sin(T*.11);
    } else if(topo==2){
        // Phyllotaxis: 34 and 55 arms, opened along the golden spiral.
        gPole[0]=vec3(0.,0.,1.);
        gN=55.; gM=34.; gB=2.; gFan=vec4(1.,3.2646,open-gAxis,.05);
        items=9; ratio=.618034; stride=.5*PI; r0=.62;
    } else if(topo==3){
        // A pole and its mirror image: every ring is an eccentric circle around the black sun.
        gS=.86;
        gPole[0]=vec3(-ecc*gS*ex,1.); gPole[1]=vec3(-gS/ecc*ex,-1.); base=-log(ecc);
        gFan=vec4(1.,0.,PI+open,-.55); gOut=1.30;
        gMoved=true; gMob=lean(ecc);
        law=1; each=8; items=9;
    } else if(topo==4){
        // Two like pivots: their arcs interfere under a row of pendulums.
        float d=.30+.10*ecc;
        gPole[0]=vec3(vec2(0.,.84)-d*ex,1.); gPole[1]=vec3(vec2(0.,.84)+d*ex,1.);
        gN=marks; gB=2.; gOut=1.42; gSq=vec2(.80,1.);
        gFan=vec4(1.,0.,PI+.18*sin(T*.13),0.); gOrg=vec2(0.,.84);
        law=2; items=11;
    } else if(topo==5){
        // Three equal poles: lemniscates open into a trefoil, each lobe with its own chain.
        for(int i=0;i<3;i++){ float a=gAxis+TAU*float(i)/3.; gPole[i]=vec3(.46*cos(a),.46*sin(a),1.); }
        gN=marks; gM=16.; gB=4.; gFan=vec4(1.,1.1,open,-.45);
        gCopies=3; gS=.27; gMoved=true; gMob=lean(max(.5*ecc,.04));
        law=1; each=5; items=15;
    } else if(topo==6){
        // A source in a steady stream. Its field lines bend back into a tail.
        float mu=2.+5.*force;
        gPole[0]=vec3(-.75*ex,1.); stream=mu*vec2(ex.x,-ex.y); base=.75*mu;
        gN=0.; gM=24.; gBody=true; gOut=1.74; gFan=vec4(0.,0.,0.,-2.);
        gOrg=ex; from=PI; ratio=.80; stride=.09; r0=1.75; items=13;
    } else if(topo==7){
        // Four alternating charges. The sheet divides itself along two zero lines.
        gPole[0]=vec3(.66*ex+.36*ey,1.);  gPole[1]=vec3(-.66*ex+.36*ey,-1.);
        gPole[2]=vec3(-.66*ex-.36*ey,1.); gPole[3]=vec3(.66*ex-.36*ey,-1.);
        gN=marks; gOut=1.24; gSq=vec2(.74,1.); gFan=vec4(1.,0.,open,-.7);
        gCopies=4; gS=.22; gMoved=true; gMob=lean(max(.5*ecc,.04));
        law=1; each=4; items=16;
    } else if(topo==8){
        // One still centre. The rings are concentric, the drawn ecliptic rides off axis.
        gPole[0]=vec3(0.,0.,1.); gFan=vec4(2.,0.,open-2.*gAxis,-.5);
        gS=.92; gMoved=true; gMob=lean(ecc);
        law=3; items=9;
    } else {
        // An even stream that has to part around one weight.
        hole=.25+.09*force; float mu=2.6;
        stream=mu*vec2(ex.x,-ex.y); kap=mu*hole*hole*ex;
        gN=0.; gM=48.; gap=.42; gOut=1.36; gSq=vec2(.66,1.); gFan=vec4(0.,0.,0.,-2.);
        gS=hole; law=4; items=2;
    }
    gFan.w-=.34*hit.x+.20*ia.y;

    // Compass work: circles of the same map, each drawn as far as the hand reached.
    float sn=sin(PI/float(max(each,2)));
    int strokes=min(9,int(ceil(draft*9.6+.4)));
    for(int i=0;i<strokes;i++){
        float on=sat(draft*9.6-float(i)+.4);
        int j=i-(i/gCopies)*gCopies, ring=i/gCopies;
        vec3 h=h3(ivec3(i,topo,41));
        float s=.16*pow(1.32,float(i));
        if(law==1) s=ring==0?(1.-sn)/(1.+sn):(ring==1?1.:(ring==2?1./(1.+sn):s));
        vec3 c=place(vec3(0.,0.,s),j);
        vec2 q=L0-c.xy;
        float d=length(q)-c.z, dir=mod(float(i),2.)*2.-1.;
        float angle=az(q);
        float a=abs(mod(angle-TAU*h.x-.05*T*dir+PI,TAU)-PI), span=mix(.55,2.7,h.y);
        // The pen is set down, pressed and lifted: the stroke swells between two fine ends.
        float press=smoothstep(0.,.9,span-a);
        bool pen=i==1||i==4;
        vec3 k=i==1?kAcc:(i==4?kPri:mix(kLine,kSec,mod(float(i),2.)*.55));
        float w=pen?mix(.0006,.0036,press)*(1.+.60*hit.y+.42*ia.z):.0007*(1.+.50*hit.y+.36*ia.z);
        over(col,k,lineAA(d,w,px0)*smoothstep(0.,.03,span-a)*on*(pen?.88:.44));
        if(i==2||i==5){
            // A graduated limb. Every sixth tick is long.
            float e=angle*72./TAU+.03*T*dir+.06*uInstPhase.z*dir, n=floor(e+.5);
            float len=mod(n,6.)<.5||mod(n,6.)>5.5?.030:.014;
            float tick=lineAA((e-n)*TAU*max(c.z,.02)/72.,.0006*(1.+.45*ia.z),px0)*fillAA(abs(d-.5*len)-.5*len,px0);
            over(col,kLine,tick*on*(.42+.24*ia.z)*smoothstep(3.,7.,TAU*c.z/(72.*px0)));
        }
    }
    if(topo==8) gMoved=false;

    // The potential at this pixel and its exact derivative.
    vec2 L=cmul(stream,L1)+vec2(base,0.), D=stream;
    float nearest=9.;
    for(int i=0;i<4;i++){
        vec3 o=gPole[i];
        if(abs(o.z)<.5) continue;
        vec2 d=L1-o.xy; float rr=max(dot(d,d),1.e-7);
        // The Rankine body opens downstream. Put its logarithm seam on the
        // upstream axis so the two sides fade symmetrically at +/- pi.
        float angle=az(gBody?vec2(dot(d,ex),dot(d,ey)):d);
        L+=o.z*vec2(.5*log(rr),angle);
        D+=o.z*vec2(d.x,-d.y)/rr;
        nearest=min(nearest,sqrt(rr));
    }
    float r1=max(dot(L1,L1),1.e-4);
    vec2 inv=vec2(L1.x,-L1.y)/r1;
    L+=cmul(kap,inv); D-=cmul(kap,cmul(inv,inv));

    // Lattice space: G.x crosses the bands, G.y runs along them, J is cells per unit of sheet.
    vec2 lat=vec2(gN,-gM)/TAU, G=cmul(L,lat), Dg=cmul(D,lat);
    float J=max(length(Dg),1.e-3);
    float b=floor(G.x/gB), u=G.x-b*gB, arms=gM>.5?floor(gM/gB+.5):0., bi=b;
    if(arms>.5){ bi=floor(mod(b,arms)+.5); if(bi>arms-.5) bi=0.; }
    vec3 h=h3(ivec3(int(bi),topo,11)), m=h3(ivec3(int(bi),topo,12));
    // Neighbouring bands never share a hand: dots, fine dots, lacquer, beads, hairlines.
    int kind=int(mod(bi*3.+tf*2.+1.,5.)+.5); if(kind>4) kind=0;
    float keep=smoothstep(gap-.10,gap+.10,h.z+.40*(gFill-.5));
    float off=(h.y-.5)*1.3, side=mod(abs(bi),2.)*2.-1.;
    if(hole>0.) keep*=smoothstep(hole-px1,hole+px1,length(L1));
    vec2 w,wc;
    float env=veil(G,L1,off,w)*keep, wide=smoothstep(1.,3.,gB/(J*px1));
    float grade=.5+.5*cos(w.y+1.5*w.x+off);

    float lace=min(u,gB-u);
    over(col,kLine,lineAA(lace/J,.0006,px1)*env*wide*.36);
    vec3 lacquer=h.x<.42?kPri:(h.x<.68?kSec:(h.x<.86?kAcc:kBlack));
    if(kind==2){
        // Solid lacquer that narrows to a point where the fan closes.
        float hw=.43*gB*sqrt(max(env,0.));
        over(col,pigment(lacquer,1.15),fillAA((abs(u-.5*gB)-hw)/J,px1)*smoothstep(.02,.10,env)*wide);
    }
    if(kind==4){
        float s=u*2., dl=abs(s-floor(s+.5))*.5;
        over(col,mix(kLine,kAcc,.45*m.x),lineAA(dl/J,.0006,px1)*env*.55*(1.-smoothstep(.20,.50,2.*px1*J)));
    } else {
        // One mark per pixel is enough: the lattice says which one.
        float mm=kind==1?(m.x<.5||gB<2.5?2.:3.):1., sl=slide*side*(.55+.7*m.y);
        vec2 id=floor(vec2(G.x*mm,G.y*mm+sl)), c=id+.5;
        if(kind==3) id.x=bi;
        // Carry the mark back to its first turn, so both sides of the branch cut agree.
        float lap=gN>.5?floor(id.y/(gN*mm)):0.;
        vec2 cid=id-lap*vec2(kind==3?0.:gM,gN)*mm;
        vec3 e=h3(ivec3(int(cid.x),int(cid.y),topo*8+kind)), e2=h3(ivec3(int(cid.x),int(cid.y),topo*8+kind+100));
        if(kind==3) c.x=(b+.5)*gB+(e.x-.5)*.5;
        vec2 Gc=(c-vec2(0.,sl))/mm, dG=Gc-G;
        // Everything that shapes a mark is read at its own centre, so it stays round.
        vec2 zc=L1+vec2(dot(Dg,dG),Dg.x*dG.y-Dg.y*dG.x)/(J*J);
        float ec=veil(Gc,zc,off,wc)*keep, foot=px1*J*mm;
        float R=kind==3?mix(.24,.46,e.z):(kind==2?.27:(kind==1?.38:.41));
        if(kind!=3) R*=mix(.62,1.,sin(PI*sat(Gc.x/gB-b)));
        if(kind==2) R*=smoothstep(0.,.5,.43*gB*sqrt(max(ec,0.))-abs(Gc.x-(b+.5)*gB));
        // Standing wave along the winding angle, and a coin-sized limit where the field goes slack.
        // Bassline drives smooth accretion stream swells along uInstPhase.x.
        float wave=sin(2.*wc.y+2.*wc.x-T*.8);
        float bassWave=sin(2.*wc.y+2.*wc.x-1.6*uInstPhase.x);
        R*=ec*mix(.82,1.10,gFill)*(1.+.12*sat(uResonance)*wave+hit.x*(.14+.12*wave)+ia.y*(.16+.14*bassWave));
        R=min(R*wide*(1.-smoothstep(.10,.18,1./(J*mm))),.47);
        if(R>.02){
            vec2 q=(G-Gc)*mm; float d=length(q);
            vec3 k=mix(kPeri,kPri,grade);
            if(kind==1) k=mix(kPri,kBlack,grade);
            if(kind==0&&h.y>.70) k=mix(kAcc,kPri,grade*.6);
            if(kind==2) k=lum(lacquer)>.25*lum(kCream)&&gPol>.5?kBlack:kCream;
            if(kind==3) k=swatch(e2.x);
            // Hihat sprinkles crisp relativistic shimmer across individual accretion marks.
            float hatSpark=smoothstep(.60,.98,.5+.5*sin(e.x*23.+e.y*17.-3.6*uInstPhase.w))*ib.x;
            k=mix(k,mix(kCream,kAcc,.45),hatSpark*(gPol>.5?.42:.72));
            // Unresolved marks become their exact area coverage: the pinch turns to ink.
            float far=smoothstep(.35,.85,foot);
            float cov=mix(fillAA(d-R,foot),PI*R*R/(kind==3?gB:1.),far);
            over(col,pigment(k,1.18),cov);
            if(kind==3){
                float seen=1.-smoothstep(.10,.30,foot);
                over(col,swatch(e2.y),fillAA(length(q-(e.xy-.5)*R*.4)-R*.58,foot)*seen*step(.30,e2.z));
                over(col,swatch(fract(e2.y+.37)),fillAA(d-R*.26,foot)*seen*step(.5,e.z));
            }
            over(col,kBlack,lineAA(d-R,.6*foot,foot)*(1.-smoothstep(.04,.12,foot))*.34);
        }
    }
    // The one red line: a level line of this field, pressed harder where the winding swells.
    float line=topo==8?-1.:0., red=9.;
    if(abs(bi-line)<.5) red=u;
    if(abs(bi-(line<.5&&arms>.5?arms-1.:line-1.))<.5) red=min(red,gB-u);
    float reach=1.-smoothstep(gOut-.22,gOut,length((L1-gCtr)*gSq));
    if(gBody) reach*=1.-smoothstep(2.3,3.05,abs(w.y));
    if(hole>0.) reach*=smoothstep(hole-.02,hole,length(L1));
    float melWave=.5+.5*sin(2.*w.y-2.2*uInstPhase.y+3.*melPitch);
    float pen=(.0016+.0060*(.5+.5*cos(w.y+w.x-.12*T)))*(1.+.55*hit.y+.45*hit.w+.65*ia.w*melWave);
    float ember=lineAA(red/J,pen,px1)*reach*wide;
    over(col,kSec,ember);
    // Gravitational photon-ring lensing arcs sing on melody + melodyPitch around the primary pole.
    vec2 relPole=L1-gPole[0].xy;
    float rSing=length(relPole), aSing=az(relPole);
    float photGate=smoothstep(0.,.10,ia.w+.35*ib.y);
    float rPhot=(.24+.10*melPitch+.045*ib.y)*(1.+.04*ia.w);
    float arc1=smoothstep(.16,.90,.5+.5*cos(2.*aSing-1.8*uInstPhase.y+2.2*melPitch));
    float arc2=smoothstep(.28,.94,.5+.5*cos(aSing+1.5*uInstPhase.y-1.6*melPitch));
    float photLine=lineAA(rSing-rPhot,.0012+.0028*ia.w,px1)*arc1*photGate
                  +lineAA(rSing-rPhot*.68,.0009+.0018*ia.w,px1)*arc2*photGate*.75;
    over(col,mix(kAcc,kSec,.35+.35*melPitch),photLine*.86);
    // Relativistic starlight jets along axis ex glint on snare + hihat.
    float jetAlong=dot(relPole,ex), jetPerp=abs(dot(relPole,ey));
    float jetEnv=exp(-1.9*abs(jetAlong))*smoothstep(.018,.09,abs(jetAlong))*(1.-smoothstep(.88,1.35,abs(jetAlong)));
    float jetDash=.42+.58*sin(28.*abs(jetAlong)-4.2*uInstPhase.w);
    float jetMask=lineAA(jetPerp,.0009+.0024*ia.z,px1)*jetEnv*jetDash*(ia.z+.45*ib.x);
    over(col,mix(kAcc,kCream,.38),jetMask*.85);
    ember=max(ember,photLine*.85+jetMask*.90);
    // Each pole is a compass prick with an ink collar.
    over(col,kBlack,fillAA(nearest-.011,px1));
    over(col,kAcc,fillAA(nearest-.0048,px1));

    // Painted weights, hung highest above the sheet. Outer discs breathe on chords.
    float grow=(.60+.40*mass)*(.90+.10*gFill)*(1.+.11*hit.x+.14*ib.y+.06*ib.w), solid=law==4?1.:mix(.30,1.,smoothstep(.06,.34,mass));
    float beat=T*.085, lapse=floor(beat), kiss=length(vec2(1.-ratio*cos(stride),ratio*sin(stride)))/(1.+ratio);
    // Outside their support, skip the entire chain. Disc automorphisms
    // preserve the unit circle. Leave the unbounded binary map unrestricted.
    float bound=law==1?gS+(gCopies>1?.76:0.):law==3?1.:
                law==0&&!gMoved?length(gOrg)+r0*(1.+1.02*kiss):1.e6;
    if(length(L3)>bound+.06+.12*hit.x+.18*ib.y+.06*ib.w+2.*px3) items=0;
    for(int i=0;i<18;i++){
        if(i>=items) break;
        float fi=float(i), age=fi, fade=1., key=fi;
        int j=0;
        vec3 c;
        if(law==0){
            // A chain of kissing discs winds inward without end. It enters and leaves at size zero.
            age=fi+beat-lapse; key=mod(fi-lapse,610.);
            float n=age-mid, s=r0*pow(ratio,n), a=from+stride*n;
            fade=smoothstep(0.,1.6,age)*(1.-smoothstep(float(items)-2.,float(items),age));
            c=vec3(s*cos(a),s*sin(a),s*kiss);
        } else if(law==1){
            // Steiner's porism: the ring stays closed and tangent however far it rolls.
            bool sun=topo==3&&i==0;
            int n=topo==3?i-1:i/gCopies;
            j=i-(i/gCopies)*gCopies;
            float a=TAU*float(n)/float(each)+T*.11*(mod(float(j),2.)*2.-1.);
            c=sun?vec3(0.,0.,(1.-sn)/(1.+sn)):vec3(vec2(cos(a),sin(a)),sn)/(1.+sn);
        } else if(law==2){
            // A pendulum wave. Neighbours differ by one small step in frequency.
            float a=.52*sin(T*(.46+.030*fi)), s=.46+.092*fi;
            c=vec3(s*sin(a),-s*cos(a),.030+.030*h3(ivec3(i,topo,51)).x+.004*fi);
        } else if(law==3){
            // Orbits in whole-number resonance, one to nine.
            float a=T*.028*(fi+1.)+2.39996*fi, s=.98*pow(.80,fi);
            c=vec3(s*cos(a),s*sin(a),s*.098);
        } else {
            c=i==0?vec3(0.,0.,1.):vec3(2.3+.5*sin(T*.16),0.,.13);
        }
        c=place(c,j);
        // Soften the largest mapped discs without affecting the fine chain.
        if(topo==1) c.z*=inversesqrt(1.+c.z*c.z/(.275*.275));
        vec2 x=L3-c.xy;
        float chBreathe=1.+.09*ib.y*sin(1.4*uInstPhase.z+key*1.15);
        float R=c.z*fade*(law==4?1.:grow*chBreathe)*(1.+.02*sin(T*.5+key*1.7)), d=length(x);
        if(law==2){
            vec2 v=c.xy-gOrg, q=L3-gOrg; float t=sat(dot(q,v)/max(dot(v,v),1.e-4));
            over(col,kLine,lineAA(length(q-v*t),.0007,px3)*.55);
        }
        if(R<.003||d>R+.03+2.*px3) continue;
        bool black=(topo==3||law==4)&&i==0;
        vec3 k=black?kBlack:(law==4?kSec:swatch(fract(key*.381966+.09*tf+.05)));
        vec3 k2=swatch(fract(key*.381966+.09*tf+.43));
        float body=fillAA(d-R,px3);
        glaze(col,k,body*.95*solid);
        ember*=1.-.75*body*solid;
        // Wet pigment dries a little darker along its rim.
        over(col,pigment(k,1.20)*.70,smoothstep(.80*R,R,d)*body*.26*solid);
        over(col,mix(kBlack,kLine,1.-solid),lineAA(d-R,.0008,px3)*mix(.85,.45,solid));
        if(!black){
            vec2 out2=(c.xy-gOrg)/max(length(c.xy-gOrg),.02);
            float third=mod(key,3.);
            if(third<.5) glaze(col,mix(k2,kCream,.35),fillAA(length(x)-R*.40,px3)*.85*solid);
            else if(third<1.5) over(col,k2,body*(1.-fillAA(length(x+out2*R*.30)-R*.80,px3))*.88*solid);
            else over(col,mix(kBlack,kCream,.25),(lineAA(d-R*.74,.0006,px3)+lineAA(d-R*.48,.0006,px3))*.40);
            // On a drafting sheet every weight shows the centre it was drawn from.
            float arm=max(min(abs(x.x),abs(x.y))-.0006,max(abs(x.x),abs(x.y))-R*.22);
            over(col,kLine,fillAA(arm,px3)*smoothstep(.70,1.,draft)*.6);
        }
    }

    // Gravitational black-hole lensing ring & swirling accretion burst at click-rift.
    // On paper editions this writes dark ink & pigment before ink()/paperCap().
    if(rPowS>.001){
        vec2 dAcc=L1-rLS;
        float aAcc=az(dAcc);
        float spiralArms=.5+.5*cos(3.*aAcc-rSignS*9.*rLensD-max(uRift.z,0.)*4.2);
        float accBand=(rPhoton*(.55+.45*spiralArms)+.65*rLensRing)*sat(rPowS);
        float holeMask=rHorizon*sat(rPowS*1.1);
        over(col,kBlack,holeMask*.92);
        over(col,mix(kAcc,kSec,spiralArms),sat(accBand*.82));
        ember=max(ember,accBand*.95);
    }

    // Sheet: fibre and grain at pixel scale, then light, then the hard cap below bloom.
    vec2 fp=uv*uSize;
    float fibre=vnoise(fp*vec2(.55,.09),5)+vnoise(fp*vec2(.08,.6),6)-1.;
    float grain=fibre*.6+(h3(ivec3(ivec2(fp),2)).x-.5);
    col+=grain*.014*(.25+col)*mix(.35,1.,gPol);
    col=max(col,0.)*mix(.92,1.03,sat(uLight));
    vec3 outc=ink(col);
    // Night editions let the gilded inks breathe a little light.
    float gilt=smoothstep(.25,.7,lum(col));
    outc*=mix(1.+(.55*sat(uResonance)+.20*kick)*gilt,1.,gPol);
    // Accents blaze above the cap on a dark sheet only. The first trace of paper shuts them off.
    vec3 blaze=(outc*gilt*(.30*hit.y+.50*hit.w+.22*ib.y)+kSec*ember*(.90*hit.y+1.10*hit.w+.65*ia.w+.75*ia.z+.45*ib.x))
        *(1.-smoothstep(0.,.25,gPol));
    // Tooth is only ever carved out of the capped sheet, so it survives on bright paper
    // and can never raise a pixel above .84.
    float tooth=smoothstep(-.35,.85,fibre+.35*grain);
    vec3 finalOrbital=paperCap(outc)*(1.-.034*tooth*gPol)+blaze;
    if(rPowS>.001){
        vec3 rGlow=(mix(kAcc,kSec,.42)*(rPhoton*1.25+rLensRing*.85)+kPri*rLensCore*.28*rTearS)*rPowS*(1.-smoothstep(0.,.25,gPol));
        finalOrbital+=rGlow;
    }
    color=vec4(min(finalOrbital,vec3(2.2)),1.);
}
`;

// =========================================================================
// 4. ASCII HYPERCUBE
// p0 body  p1 rows  p2 perspective  p3 nesting  p4 fill  p5 background  p6 spark  p7 terminal
// =========================================================================

// 5x7 bitmap font, drawn as strings and baked once into uvec2 constants (bit = row*5 + column).
const FONT_ROWS = {
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['01110', '10001', '00001', '00110', '00001', '10001', '01110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '/': ['00001', '00001', '00010', '00100', '01000', '10000', '10000'],
  '\\': ['10000', '10000', '01000', '00100', '00010', '00001', '00001'],
  '|': ['00100', '00100', '00100', '00100', '00100', '00100', '00100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '*': ['00100', '10101', '01110', '11111', '01110', '10101', '00100'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '~': ['00000', '01000', '10101', '00010', '01000', '10101', '00010'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
};
const CHARS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '/', '\\', '|', '-', '+', '*', '=', '~', '.', 'A', 'C', 'G', 'T'];
const G = Object.fromEntries(CHARS.map((c, i) => [c, i]));
const FONT_GLSL = CHARS.map((c) => {
  let lo = 0, hi = 0;
  FONT_ROWS[c].forEach((row, y) => {
    for (let x = 0; x < 5; x++) {
      if (row[x] !== '1') continue;
      const bit = y * 5 + x;
      if (bit < 32) lo = (lo | (1 << bit)) >>> 0; else hi |= 1 << (bit - 32);
    }
  });
  return `uvec2(${lo}u,${hi}u)`;
});

// Polytopes as data. The fourth component is the shell (0 outer, 1 inner), or W for the tesseract.
const PHI = (1 + Math.sqrt(5)) / 2;
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const signs = (n) => Array.from({ length: 2 ** n }, (_, i) => Array.from({ length: n }, (_, k) => ((i >> k) & 1 ? 1 : -1)));
const cyclic = (v) => [[v[0], v[1], v[2]], [v[2], v[0], v[1]], [v[1], v[2], v[0]]];
const SOLID = {
  cube: signs(3).map(norm),
  octa: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
  icosa: signs(2).flatMap(([a, b]) => cyclic([0, a, b * PHI])).map(norm),
  dodeca: [...signs(3), ...signs(2).flatMap(([a, b]) => cyclic([0, a * PHI, b / PHI]))].map(norm),
  pyramid: [[0, 1, 0], ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [x * 0.62, -0.48, z * 0.62])],
};
const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
function edgesOf(v) {
  if (v === SOLID.pyramid) return [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [2, 3], [3, 4], [4, 1]];
  let m = Infinity;
  v.forEach((a, i) => v.forEach((b, j) => { if (i < j) m = Math.min(m, dist(a, b)); }));
  const e = [];
  v.forEach((a, i) => v.forEach((b, j) => { if (i < j && dist(a, b) < m * 1.01) e.push([i, j]); }));
  return e;
}
const half = (axes, h) => axes.map((n) => [...norm(n), h]);
const pyramidSide = (() => {
  // Plane through the apex and one base edge: normal (0, a, b) with a*1 = h and -.48a + .62b = h.
  const b = 1.48 / 0.62, l = Math.hypot(1, b);
  return { y: 1 / l, r: b / l, h: 1 / l };
})();
const SLABS = {
  cube: half([[1, 0, 0], [0, 1, 0], [0, 0, 1]], 1 / Math.sqrt(3)),
  octa: half([[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]], 1 / Math.sqrt(3)),
  icosa: half([...[[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]], ...cyclic([0, PHI, 1 / PHI]), ...cyclic([0, PHI, -1 / PHI])], 0.794654),
  dodeca: half([...cyclic([0, 1, PHI]), ...cyclic([0, -1, PHI])], 0.794654),
  // One-sided planes carry their offset plus ten.
  pyramid: [
    [0, -1, 0, 10.48],
    ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => [x * pyramidSide.r, pyramidSide.y, z * pyramidSide.r, 10 + pyramidSide.h]),
  ],
};
const VERTS = [], EDGES = [], PLANES = [], BODY = [], SLAB = [];
function body(outer, inner, struts) {
  const v0 = VERTS.length, e0 = EDGES.length, s0 = PLANES.length;
  const A = SOLID[outer], B = SOLID[inner];
  A.forEach((v) => VERTS.push([...v, 0]));
  B.forEach((v) => VERTS.push([...v, 1]));
  edgesOf(A).forEach((e) => EDGES.push(e));
  edgesOf(B).forEach(([a, b]) => EDGES.push([a + A.length, b + A.length]));
  if (struts) A.forEach((_, i) => EDGES.push([i, i + A.length]));
  PLANES.push(...SLABS[outer], ...SLABS[inner]);
  BODY.push([v0, VERTS.length - v0, e0, EDGES.length - e0]);
  SLAB.push([s0, SLABS[outer].length, s0 + SLABS[outer].length, SLABS[inner].length]);
}
function tesseract() {
  const v = signs(4).map((x) => x.map((c) => c / 2)), v0 = VERTS.length, e0 = EDGES.length, s0 = PLANES.length;
  VERTS.push(...v);
  EDGES.push(...edgesOf(v));
  PLANES.push(...SLABS.cube);
  BODY.push([v0, 16, e0, EDGES.length - e0]);
  SLAB.push([s0, 0, s0, 3]);
}
const analytic = () => { BODY.push([0, 0, 0, 0]); SLAB.push([0, 0, 0, 0]); };
body('cube', 'cube', true);
tesseract();
body('cube', 'octa', false);
body('icosa', 'dodeca', false);
analytic();
analytic();
body('pyramid', 'pyramid', true);
body('dodeca', 'icosa', false);

// ANGLE/D3D11 can copy dynamically indexed constant arrays into per-pixel scratch
// storage. Balanced selects keep the same data in shader literals instead.
function lookup(type, name, values) {
  function select(lo, hi) {
    if (lo === hi) return values[lo];
    const mid = (lo + hi) >> 1;
    return `(i<=${mid}?${select(lo, mid)}:${select(mid + 1, hi)})`;
  }
  return `${type} ${name}(int i){return ${select(0, values.length - 1)};}\n`;
}
const table = (type, name, rows) => lookup(type, name,
  rows.map((r) => `${type}(${r.map(type[0] === 'i' ? String : f).join(',')})`));

// Loop bounds follow the data: the largest body (dodecahedron plus icosahedron) has 32 vertices.
const MAXV = Math.max(...BODY.map((b) => b[1]));
const MAXE = Math.max(...BODY.map((b) => b[3]));

const asciiSource = pass => PRELUDE + `
#define ${pass}
#ifdef DISPLAY_CELLS
uniform highp sampler2D uCells;
#endif
${lookup('uvec2', 'FONT', FONT_GLSL)}
${lookup('int', 'LADDER', [1,7,4,2,3,5,6,9,8,0])}
${table('vec4', 'VERT', VERTS)}${table('ivec2', 'EDGE', EDGES)}${table('vec4', 'PLANE', PLANES)}${table('ivec4', 'BODY', BODY)}${table('ivec4', 'SLAB', SLAB)}
bool lit(int ch,ivec2 g){
    if(g.x<0||g.x>4||g.y<0||g.y>6) return false;
    uvec2 b=FONT(ch);
    uint k=uint(g.y*5+g.x);
    return (((k<32u?b.x:b.y)>>(k&31u))&1u)==1u;
}
int slopeChar(vec2 d){
    float m=abs(d.y)/max(abs(d.x),1.e-3);
    if(m<.38) return ${G['-']};
    if(m>2.9) return ${G['|']};
    return d.x*d.y>0.?${G['/']}:${G['\\']};
}
// Entry depth, exit depth and front normal of a convex body along (q,0)+z*(-q*persp,1).
bool convex(int first,int count,mat3 M,float scale,vec2 q,float persp,out float front,out vec3 n,out int face){
    float lo=-9., hi=9.;
    vec3 ro=vec3(q,0.), rd=vec3(-q*persp,1.);
    n=vec3(0.,0.,1.); face=0; front=0.;
    for(int i=0;i<10;i++){
        if(i>=count) break;
        vec4 P=PLANE(first+i);
        bool single=P.w>5.;
        float h=(single?P.w-10.:P.w)*scale;
        vec3 m=M*P.xyz;
        float a=dot(m,ro), b=dot(m,rd);
        if(abs(b)<1.e-5) b=b<0.?-1.e-5:1.e-5;
        float up=(h-a)/b, dn=(-h-a)/b;
        if(b>0.){ if(up<hi){ hi=up; n=m; face=2*i; } if(!single) lo=max(lo,dn); }
        else { lo=max(lo,up); if(!single&&dn<hi){ hi=dn; n=-m; face=2*i+1; } }
    }
    front=hi;
    return hi>lo;
}
float terrain(vec2 p){
    return .62*vnoise(p,7)+.27*vnoise(p*2.1+4.7,8)+.11*vnoise(p*4.3+1.9,9);
}

// Reproject endpoints in registers instead of spilling a 32-vertex array per fragment.
vec3 projectVertex(vec4 v,int kind,mat2 xw,mat2 yw,float nest,float F,float persp,mat3 M,mat3 N){
    vec3 x;
    if(kind==1){
        v.xw=xw*v.xw; v.yw=yw*v.yw;
        float w4=min(nest*1.25,.92);
        x=M*(v.xyz*1.10*sqrt(1.-w4*w4)/max(1.-v.w*w4,.05));
    } else x=v.w>.5?N*(v.xyz*nest):M*v.xyz;
    return vec3(x.xy*F/max(1.-x.z*persp,.25),x.z);
}

void main(){
    PALETTE
    int kind=int(clamp(uVar0.x,0.,7.)+.5), ground=int(clamp(uVar1.y,0.,2.)+.5);
    float T=clockT(), kick=kickAmp();
    vec4 hit=pulse();
    vec4 ia=instA(), ib=instB();
    float melPitch=instPitch(ia,ib);
    // Bass pushes the inner cell outward through the fourth axis; chords gently expand nesting.
    float rowsWanted=clamp(uVar0.y,16.,120.), persp=.36*sat(uVar0.z), nest=clamp(uVar0.w*(1.+.16*hit.x+.10*ib.y),.1,.9);

    // Whole-pixel grid, centred on the real number of rows and columns.
    float side=max(min(uSize.x,uSize.y),1.);
    float s=max(1.,floor(side/(rowsWanted*9.)+.5));
    ivec2 grid=max(ivec2(floor(uSize/(s*vec2(6.,9.)))),ivec2(1));
    vec2 margin=floor((uSize-vec2(grid*ivec2(6,9))*s)*.5);
    // Every pass derives the same F, so the halo and the characters stay registered.
    float F=.5*side/s*.80*(2.65/clamp(uCam.z,1.05,5.2))*(1.+.035*hit.x);
#ifdef BUILD_CELLS
    // Include one partial character on each edge of the centred grid.
    ivec2 cell=ivec2(gl_FragCoord.xy)-1;
#else
    ivec2 fp=ivec2(floor((floor(uv*uSize)-margin)/s));
    ivec2 cell=ivec2(floor(vec2(fp)/vec2(6.,9.)));
    ivec2 g=fp-cell*ivec2(6,9);
    ivec2 glyph=ivec2(g.x,7-g.y);
#endif
#ifndef DISPLAY_CELLS
    float rPowA=clamp(uRift.w,0.,1.5);
    float rAgeA=max(uRift.z,0.);
    float rShockA=max(uRiftMeta.z,0.);
    float rTearA=clamp(uRiftMeta.w,0.,1.25);
    float rSignA=mod(floor(uRiftMeta.x),2.)<.5?1.:-1.;
    vec2 centre=(vec2(cell)+.5-.5*vec2(grid))*vec2(6.,9.);
    centre-=vec2(uNeural.y*3.,0.);
    vec2 rCentreA=vec2(0.);
    float rDistA=9., rRingA=0., rCoreA=0.;
    if(rPowA>.001){
        rCentreA=((uRift.xy*uSize-margin)/s)-.5*vec2(grid)*vec2(6.,9.);
        rCentreA-=vec2(uNeural.y*3.,0.);
        vec2 dCA=centre-rCentreA;
        rDistA=length(dCA)/max(F,1.e-4);
        float rShockQ=rShockA*1.08;
        rRingA=exp(-14.*(rDistA-rShockQ)*(rDistA-rShockQ));
        rCoreA=exp(-rDistA*rDistA/max(.05+.16*rTearA,.04));
        vec2 rDirA=dCA/max(length(dCA),1.e-4);
        centre+=rDirA*(F*(.12*rRingA*sin(18.*(rDistA-rShockQ))+.06*rCoreA*rTearA)*rPowA);
    }
    vec2 q=centre/F;

    // Attitude. Isometric bodies linger on the hexagon before they turn on.
    float yaw=uCam.x+.16*T+.16*uInstPhase.x+rSignA*rPowA*(.65*rTearA+.35*rRingA), pitch=.615+.8*(uCam.y-.12)+rPowA*.22*rCoreA;
    if(persp<.02) yaw-=.22*sin(4.*yaw);
    if(kind==6) pitch=.30+uCam.y*.8;
    mat3 M;
    {
        float a=yaw+.785398, c=cos(a), d=sin(a), e=cos(pitch), h=sin(pitch);
        M=mat3(1.,0.,0., 0.,e,h, 0.,-h,e)*mat3(c,0.,-d, 0.,1.,0., d,0.,c);
    }
    mat3 N=M;
    if(kind!=0&&kind!=1){
        float a=sin(uCam.w)*.9+.11*T+.20*uInstPhase.z, c=cos(a), d=sin(a);
        N=M*mat3(c,0.,-d, 0.,1.,0., d,0.,c);
    } else if(kind==0){
        float a=.785398*(.5-.5*cos(uCam.w+.12*T+.20*uInstPhase.z)), c=cos(a), d=sin(a);
        N=M*mat3(1.,0.,0., 0.,c,d, 0.,-d,c);
    }

    vec3 lamp=unit(vec3(-.55+.5*uNeural.x,.72,.62));
    int ch=-1;
    vec3 ink0=vec3(0.);
    // Saturated phosphor: the accent pushed a step toward white. Reserved for vertices and the spark.
    vec3 peak=mix(cAcc,vec3(max(cAcc.r,max(cAcc.g,cAcc.b))),.22);
    float power=0., aura=0.;
    vec3 noise=h3(ivec3(cell,3));
    float rowNorm=(float(cell.y)+.5)/max(float(grid.y),1.);
    float bandPos=clamp(.50+.56*melPitch+.08*sin(1.1*uInstPhase.y),.08,.92);
    float bandD=rowNorm-bandPos;
    float pitchBand=exp(-bandD*bandD*38.)*smoothstep(0.,.08,ia.w+.35*ib.w);
    float rung=(uAudio.z-.45)*2.4+2.2*ia.z+1.4*pitchBand;
    float fill=uVar1.x*mix(.70,1.30,sat(uDensity))*(1.+.36*ib.w+.18*ib.y);
    float hatGlyph=smoothstep(.10,.65,ib.x)*step(.70,h3(ivec3(cell,int(floor(uInstPhase.w*2.2))+19)).x);

    ivec4 B=BODY(kind), S=SLAB(kind);
    // Projected radius of a sphere of radius r is r/sqrt(1-(r*persp)^2).
    // Leave half a character diagonal for snapped vertices and lines.
    float radius=kind==1?1.10:1.;
    float extent=F*radius*inversesqrt(1.-radius*radius*persp*persp)+5.5;
    bool inBody=length(centre)<=extent;
    float zOuter=-9.;
    bool inOuter=false;

    // Filled faces: light becomes a digit on a ladder of rising ink weight.
    if(inBody&&S.y+S.w>0){
        vec3 n,m; int fa,fb; float zi;
        inOuter=S.y>0&&convex(S.x,S.y,M,1.,q,persp,zOuter,n,fa);
        bool inInner=convex(S.z,S.w,N,nest*(kind==1?.62:1.),q,persp,zi,m,fb);
        if(!inOuter) zOuter=-9.;
        if(inOuter||inInner){
            vec3 a=inInner?m:n;
            int face=inInner?fb+20:fa;
            // Brilliant cut: a flat table inside tilted flanks. It is cut in the body's own
            // coordinates, so every facet turns along with the solid and never swims.
            mat3 X=inInner?N:M;
            float zf=inInner?zi:zOuter;
            vec3 o=vec3(q*(1.-persp*zf),zf)*X, ao=a*X;
            o-=ao*dot(o,ao);
            vec3 mo=abs(o);
            vec3 dir=mo.x>max(mo.y,mo.z)?vec3(sign(o.x),0.,0.):(mo.y>mo.z?vec3(0.,sign(o.y),0.):vec3(0.,0.,sign(o.z)));
            float size=inInner?nest*(kind==1?.62:1.):1.;
            if(max(mo.x,max(mo.y,mo.z))<.27*size) dir=vec3(0.);
            float id=float(face)*2.399+dot(dir,vec3(1.,2.3,3.7));
            dir-=ao*dot(dir,ao);
            vec3 cut=unit(a+.62*(X*dir));
            // One facet at a time takes the light and hands it on, by degrees.
            float hand=.5+.5*cos(T*.55-id);
            float flare=smoothstep(.86,1.,hand)*smoothstep(-.10,.30,cut.z);
            float v=smoothstep(.06,.94,.02+.90*sat(dot(cut,lamp))+.10*sat(cut.z));
            v+=.12*(vnoise(q*2.6+id*3.1,11)-.5)+.42*flare;
            // The inner solid steps back in the shade and meets the shell where the lamp hits.
            v=sat(inInner?v*.90+.04:v);
            // Three strata with a real gap: pinpricks, a light weave, then solid type.
            float admit=fill*mix(inInner?.06:.09,inInner?1.15:1.40,smoothstep(.20,.70,v));
            if(noise.x<admit){
                int idx=int(clamp(v*9.6+rung+(noise.y-.5)*.9,0.,9.));
                ch=v<.20?${G['.']}:(v<.56?(noise.y<.55?${G['-']}:LADDER(idx)):LADDER(idx));
                if(hatGlyph>.5) ch=noise.y<.35?${G['*']}:(noise.y<.7?${G['8']}:${G['9']});
                vec3 faceInk=inInner?mix(cSec,cPri,.28):mix(cSec,cPri,smoothstep(.08,.62,v));
                faceInk=mix(faceInk,inInner?mix(cPri,cAcc,.55):cAcc,.58*smoothstep(.62,1.,v));
                float shade=v*v*(3.-2.*v);
                // Shadows recede per shell. The lit table keeps the accent, not a white wash.
                ink0=faceInk*mix(inInner?.34:.40,inInner?1.22:1.30,shade)*(.74+.48*sat(uLight))
                    *(1.+.72*pitchBand+.52*hatGlyph+.28*ib.y);
                power=1.; aura=inInner?.10+.85*v*v:.16+1.08*v*v;
                aura+=.48*pitchBand+.38*hatGlyph;
            }
        }
    }

    // Edges as character runs: one sign per column or per row, never doubled.
    vec2 aim=vec2(cos(.51*T),sin(.51*T));
    vec2 spark=vec2(0.); float totalWeight=0.;
    float fade=.5-.5*cos(TAU*T*.55);
    float reach=(3.+7.*uVar1.z)*(.62+.45*fade);
    bool inSpark=B.y==0||length(centre)<=extent+9.*max(reach,2.5);
    if(B.y>0&&inSpark){
        bool marker=false;
        float crown=-9.;
        float a=uCam.w+.21*T+.22*uInstPhase.x+rSignA*rPowA*(1.85*rTearA+.85*rRingA);
        float b=uCam4DExtra.x+.13*T+.26*uInstPhase.y-rSignA*rPowA*(1.35*rTearA+.65*rCoreA);
        mat2 xw=rot(a), yw=rot(b);
        for(int i=0;i<${MAXV};i++){
            if(i>=B.y) break;
            vec3 P=projectVertex(VERT(B.x+i),kind,xw,yw,nest,F,persp,M,N);
            vec2 d=abs(centre-P.xy);
            if(d.x<3.&&d.y<4.5&&(P.z>-.05||kind==1)){ marker=true; crown=max(crown,P.z); }
            // Blend competing vertices where the projected silhouette turns.
            float weight=exp(clamp(12.*dot(P.xy,aim)/max(F,1.),-24.,24.));
            totalWeight+=weight;
            spark+=weight*P.xy;
        }
        spark/=max(totalWeight,1.e-8);
        float zb=-9.;
        // Both duals list 30 outer edges followed by 30 inner ones, without struts.
        float innerExtent=F*nest*inversesqrt(1.-nest*nest*persp*persp)+5.5;
        int edgeCount=(kind==3||kind==7)&&length(centre)>innerExtent?B.w/2:B.w;
        if(inBody) for(int i=0;i<${MAXE};i++){
            if(i>=edgeCount) break;
            ivec2 e=EDGE(B.z+i);
            vec4 va=VERT(B.x+e.x), vb=VERT(B.x+e.y);
            vec3 a0=projectVertex(va,kind,xw,yw,nest,F,persp,M,N);
            vec3 b0=projectVertex(vb,kind,xw,yw,nest,F,persp,M,N);
            vec2 d=b0.xy-a0.xy, c=centre-a0.xy;
            bool wide=abs(d.x)*1.5>=abs(d.y);
            float u=wide?c.x/(abs(d.x)<1.?1.:d.x):c.y/(abs(d.y)<1.?1.:d.y);
            float off=wide?abs(c.y-u*d.y)/9.:abs(c.x-u*d.x)/6.;
            if(u<0.||u>1.||off>.5||abs(d.x)+abs(d.y)<4.) continue;
            float z=mix(a0.z,b0.z,u);
            bool innerEdge=kind!=1&&va.w+vb.w>1.5;
            bool hidden=kind!=1&&(innerEdge?z<-.02:(inOuter&&z<zOuter-.10));
            if(hidden&&(uVar1.x>.6||noise.z<.45)) continue;
            if(z<zb) continue;
            zb=z;
            ch=hidden?${G['.']}:slopeChar(d);
            float near=sat(.55+.5*z);
            // The silhouette is a wire above the type. Hidden runs stay a whisper of dots.
            float edgeScan=.5+.5*sin(8.*u+2.8*uInstPhase.w);
            vec3 wire=mix(cPri,peak,innerEdge?.18+.22*near:.62+.34*near);
            ink0=hidden?cSec*.42:wire*(innerEdge?.84+.20*near:1.08+.62*near)*(1.+.90*ia.z*edgeScan+.42*ib.x+.58*pitchBand);
            power=1.; aura=hidden?.22:1.22+.55*ia.z*edgeScan+.32*pitchBand;
        }
        if(marker){
            float hatStar=.5+.5*sin(3.1*uInstPhase.w+noise.x*12.);
            ch=${G['+']}; ink0=peak*(1.62+.52*sat(.5+.5*crown))*(1.+.72*ib.x*hatStar+.38*ia.z); power=1.; aura=1.35+.55*ib.x*hatStar;
        }
    }

    // Torus lattice: one short march per character cell, lines named by their projected tangent.
    if(kind==4){
        float ra=.20+.32*nest, z=1.3;
        vec3 ro=vec3(q,0.)*N, rd=vec3(-q*persp,1.)*N, x=ro+rd*z;
        float d=1.;
        for(int i=0;i<36;i++){
            x=ro+rd*z;
            d=length(vec2(length(x.xz)-.70,x.y))-ra;
            if(d<.008||z<-1.4) break;
            z-=d*.92/max(length(rd),1.);
        }
        if(d<.03){
            float a=az(x.xz), rr=length(x.xz)-.70, b=az(vec2(rr,x.y));
            vec3 ring=vec3(cos(a),0.,sin(a)), n=N*(ring*cos(b)+vec3(0.,sin(b),0.));
            float u=(a+.10*T+.20*uInstPhase.x)/TAU*20., v=(b+.35*T+.24*uInstPhase.z)/TAU*9.;
            float du=abs(fract(u)-.5), dv=abs(fract(v)-.5);
            vec2 tu=(N*vec3(-sin(a),0.,cos(a))).xy, tv=(N*(-ring*sin(b)+vec3(0.,cos(b),0.))).xy;
            float lu=(.5-du)*TAU/20.*max(length(x.xz),.1)*F, lv=(.5-dv)*TAU/9.*ra*F;
            float cu=length(tu*vec2(1.,1.)), cv=length(tv);
            float light=sat(dot(n,lamp))*.75+.18*sat(n.z);
            bool onU=lu*cu<3.4, onV=lv*cv<4.2;
            if(onU||onV){
                ch=onU&&onV?${G['+']}:(onU?slopeChar(tv):slopeChar(tu));
                ink0=onU&&onV?peak*(.80+1.05*light):mix(cPri,cAcc,.70*light)*(.52+.90*light); power=1.; aura=.9;
            } else if(noise.x<fill*mix(.22,2.1,smoothstep(.04,.46,light))){
                int idx=int(clamp(light*9.6+rung,0.,9.));
                ch=light<.10?${G['.']}:LADDER(idx);
                ink0=mix(cSec,cPri,smoothstep(0.,.5,light))*(.24+1.02*light); power=1.; aura=.10+.9*light*light;
            }
        }
        spark=F*(.70+ra)*aim*vec2(1.,.62);
    }

    // Double helix: two strands of digits, rungs of paired letters.
    if(kind==5){
        vec2 x=rot(-.42+.25*sin(uCam.w)-.4*(uCam.y-.12))*q;
        float R=.20+.36*nest, ph=x.y*4.6+uCam.x+.55*T+.28*uInstPhase.y, len=1.25;
        if(abs(x.y)<len){
            float swing=cos(ph), depth=sin(ph);
            float xa=R*swing, xb=-xa, wid=.070;
            float da=abs(x.x-xa)/(wid*(1.+.45*depth)), db=abs(x.x-xb)/(wid*(1.-.45*depth));
            float bars=x.y*9.+.0001, near=abs(fract(bars)-.5)*2.;
            int id=int(floor(bars));
            vec3 h=h3(ivec3(id,1,31));
            bool rungOn=near<.42&&abs(x.x)<abs(xa)&&h.z<fill+.55;
            if(rungOn){
                bool left=(x.x<0.)==(xa<0.);
                int pair=h.x<.5?(left?${G.A}:${G.T}):(left?${G.G}:${G.C});
                ch=pair; ink0=left?cPri*1.15:cSec*1.35; power=1.; aura=.6;
            }
            bool useA=depth>0.?(da<1.||db>=1.):(db>=1.&&da<1.);
            float dz=useA?depth:-depth, dd=useA?da:db;
            if(dd<1.){
                float v=.5+.42*dz-.25*dd*dd;
                int idx=int(clamp(v*8.+rung+noise.y*.8,0.,9.));
                ch=LADDER(idx);
                ink0=mix(mix(cSec,cPri,.7),cAcc,smoothstep(.35,.9,v))*(.45+1.05*v); power=1.; aura=1.;
            }
        }
        float y=.80*sin(.57*T)+.14*sin(1.09*T);
        float ps=y*4.6+uCam.x+.55*T+.28*uInstPhase.y;
        spark=(vec2(R*cos(ps),y)*rot(-.42+.25*sin(uCam.w)-.4*(uCam.y-.12)))*F;
    }

    // The crosshair follows the silhouette on the terminal grid.
    if(inSpark&&uVar1.z>.01){
        vec2 snap=vec2(floor((spark.x-centre.x)/6.+.5),floor((spark.y-centre.y)/9.+.5));
        float gain=fade*(.7+.9*uVar1.z+.38*kick+.55*hit.y);
        vec2 m=abs(snap);
        int arm=-1; float k=0.;
        if(m.y<.5&&m.x<reach*1.5){ arm=${G['-']}; k=1.-m.x/(reach*1.5); }
        if(m.x<.5&&m.y<reach){ arm=${G['|']}; k=1.-m.y/reach; }
        if(m.x==m.y&&m.x>.5&&m.x<2.5){ arm=snap.x*snap.y>0.?${G['/']}:${G['\\']}; k=.55; }
        if(m.x+m.y<.5){ arm=${G['*']}; k=1.25; }
        if(arm>=0&&gain*k>.12){
            // The star peaks and never dims the vertex it lands on.
            // Arms light a ridge. They do not replace its glyph, so the silhouette stays whole.
            bool heart=arm==${G['*']};
            bool ridge=ch==${G['+']}||ch==${G['/']}||ch==${G['\\']}||ch==${G['|']};
            if(heart||!ridge){
                vec3 rest=heart&&ch==${G['+']}?ink0:vec3(0.);
                ch=arm;
                ink0=heart?max(rest,peak*min(1.6*gain*(.25+k),2.)):cAcc*1.12*gain*(.22+k);
            } else ink0=max(ink0,cAcc*(.40+.55*gain*k));
            power=1.; aura=max(aura,1.+k);
        }
    }

    // Ground: contour lines or rain, always far below the body.
    if(power<.5){
        float r=length(q);
        if(ground==1){
            float n=terrain(vec2(cell)*vec2(.040,.060)+vec2(.05*T,.03*T*(.4+uFlow)));
            float band=abs(fract(n*4.2)-.5);
            if(band<.055+.02*uFlow&&r>1.04){ ch=band<.03?${G['=']}:${G['~']}; ink0=mix(cSec,cPri,.24)*(band<.03?.30:.20); power=1.; }
        }
        if(ground==2){
            vec3 h=h3(ivec3(cell.x,7,13));
            float len=22.+18.*h.y, speed=(3.+7.*h.x)*(.6+.4*h.z);
            float y=fract((float(cell.y)+T*speed)/len+h.z);
            vec3 k=h3(ivec3(cell,int(floor(T*1.5+h.x*3.))));
            if(y<.55&&h.x<mix(.35,.85,sat(uDensity))){
                float b=exp(-y*7.);
                ch=int(k.x*9.99); ink0=mix(cSec,cPri,b)*(.10+.42*b)*(r<1.?.45:1.); power=1.;
            }
        }
        if(power<.5&&noise.z<.010+.010*uDensity+.032*ib.w){
            ch=int(h3(ivec3(cell,int(floor(T*.4+uInstPhase.w*.5+noise.x*7.)))).x*9.99);
            ink0=cSec*(.42+.35*ib.x+.25*pitchBand); power=1.;
        }
    }

    // Matrix reality-scramble cascade along the expanding click-rift shockwave ring.
    if(rPowA>.001){
        float scram=sat((rRingA*1.35+.88*rCoreA*rTearA)*rPowA);
        float roll=h3(ivec3(cell,777)).x;
        if(scram>.18&&roll<scram*.96){
            int tick=int(floor(rAgeA*14.+uRiftMeta.x*3.))+901;
            int dropY=int(floor(rAgeA*18.*(.5+.5*noise.y)));
            ch=min(22,int(h3(ivec3(cell.x,cell.y+dropY,tick)).x*23.));
            vec3 scCol=mix(cPri,peak,sat(rRingA+.65*rCoreA));
            ink0=max(ink0*.55,scCol*(1.12+.72*rRingA+.42*rCoreA));
            power=1.; aura=max(aura,1.65*scram);
        }
    }

#ifdef BUILD_CELLS
    // Aura ranges from 0 to 3.85. Keep it strictly below the next glyph index (step 4.0).
    color=vec4(ink0,4.*float(ch+1)+clamp(aura,0.,3.85));
#endif
#else
    vec4 data=texelFetch(uCells,cell+1,0);
    vec3 ink0=data.rgb;
    int ch=int(data.a*.25)-1;
    float aura=mod(data.a,4.);
#endif
#ifndef BUILD_CELLS
    vec3 col=cVoid;
    float reso=sat(uResonance);
    bool on=ch>=0&&lit(ch,glyph);
    vec2 raw=((floor(uv*uSize)+.5)/s-.5*uSize/s)/F;
    float halo=max(length(raw)-.55,0.);
    col+=cPri*exp(-halo*halo*5.)*(.006+.016*reso)*(1.+1.2*hit.x+2.2*hit.w);
    // A whisper of scanline. A third of a stem used to drop out.
    int line3=(fp.y%3+3)%3;
    vec3 scan=vec3(1.-.16*sat(uVar1.w)*float(line3==0?1:0));
    // Air and hihat split the beam: each of three scanlines leans to its own gun, with the mean kept.
    vec3 gun=vec3(line3==0?1.:0.,line3==1?1.:0.,line3==2?1.:0.);
    scan*=1.+(1.5*gun-.5)*(.18+.22*sat(uVar1.w))*(.8*hit.z+.4*hit.w+.55*ib.x);
    float dispBandPos=clamp(.50+.56*melPitch+.08*sin(1.1*uInstPhase.y),.08,.92);
    float dispBD=uv.y-dispBandPos;
    float dispBand=exp(-dispBD*dispBD*42.)*smoothstep(0.,.08,ia.w+.35*ib.w);
    float scanSD=abs(uv.y-fract(uInstPhase.w*.35));
    float snareScan=exp(-scanSD*scanSD*900.)*ia.z;
    float blaze=1.+.60*hit.y+.25*hit.z+.70*hit.w+.45*dispBand+.58*snareScan+.28*ib.y;
    if(on){
        // The lit bit replaces the fog, so a stem stays a stem.
        col=max(col*.20,ink0*scan*blaze);
        col+=ink0*(.05*reso+.18*dispBand+.14*ib.x*snareScan);
    } else col+=ink0*aura*(.010+.026*reso)*(1.+1.3*hit.y+.8*hit.z+2.*hit.w+.9*dispBand+.8*snareScan);
    col+=mix(cPri,cAcc,.5)*(.018*dispBand+.028*snareScan);

    // Frame on the font grid, six percent inside the safe area. Terminals with a heavy frame
    // get a mitred metal bezel, lit from the upper left; the others keep a single hairline.
    ivec2 full=ivec2(floor(uSize/s)), at=ivec2(floor(uv*uSize/s));
    int inset=int(.060*side/s);
    ivec2 e=min(at,full-1-at);
    int edge=min(e.x,e.y)-inset, lip=uVar1.w>.5?6:0;
    if(uVar1.w>.05&&edge>=0&&edge<=lip){
        bool level=e.y<e.x;
        float slope=level?(at.y*2>full.y?1.:.20):(at.x*2<full.x?.66:.34);
        float sheen=.62+.38*cos(TAU*((level?uv.x:uv.y)*1.15-.22+.012*T+.03*uInstPhase.z));
        vec3 steel=mix(cSec,vec3(lum(cAcc)),.50)*slope*sheen*.17*(1.+.45*ib.y);
        vec3 line=mix(cSec,cAcc,.38)*(.10+.56*uVar1.w)*(lip==0?1.:.42+.58*slope)*(1.+.55*ia.z+.30*ib.x);
        col=edge==0||edge==lip?max(col,line):cVoid+steel;
    }
    if(uVar1.w>.05&&edge<0) col=cVoid;
    // Glowing scanline burst & chromatic shockwave ripple (runs in both STANDALONE & DISPLAY_CELLS).
    if(uRift.w>.001){
        float rPowD=clamp(uRift.w,0.,1.5);
        float rAgeD=max(uRift.z,0.);
        float rShockD=max(uRiftMeta.z,0.);
        float rTearD=clamp(uRiftMeta.w,0.,1.25);
        vec2 rPD=(uv-uRift.xy)*vec2(uSize.x/max(uSize.y,1.),1.)*2.;
        float rDD=length(rPD);
        float rRingD=exp(-22.*(rDD-rShockD)*(rDD-rShockD));
        float rCoreD=exp(-rDD*rDD/max(.05+.14*rTearD,.04));
        float scanLine=.55+.45*sin(uv.y*uSize.y*.85+rAgeD*38.);
        float rHY=(uv.y-uRift.y)*22.;
        float horizBurst=exp(-rHY*rHY)*exp(-rAgeD*1.9);
        vec3 burstCol=mix(cPri,cAcc,.62)*(rRingD*scanLine*.78+horizBurst*.52+rCoreD*.32*rTearD)*rPowD;
        col+=burstCol;
    }
    color=vec4(clamp(col,0.,2.2),1.);
#endif
}
`;

// =========================================================================
// WORLDS
// =========================================================================
export const WORLDS = [
  {
    id: 'glass-ribbons',
    name: 'Glass Ribbons',
    short: 'Ribbons',
    renderer: 'glsl',
    source: { handle: '@jaenam97', url: 'https://x.com/jaenam97/status/2133260666278416558' },
    defaultWarp: 0,
    macroBias: [0.55, 0.48, 0.54, 0.72],
    variations: [
      V(0, 'crystal-triad', 'Crystal Triad', 'Cross, triangle and circle behind black glass', [0, 5, 0.34, 0.30, 0, 0.045, 0.22, 0.30], [0.001, 0.001, 0.002], [0.60, 0.66, 0.72], [0.08, 0.26, 0.95], [1, 0.99, 0.97]),
      V(1, 'meridian-choir', 'Meridian Choir', 'Eight slices of clear glass, one breath apart', [1, 8, 0.16, 0.16, 1, 0.030, 0.05, 0.25], [0.002, 0.002, 0.004], [0.72, 0.70, 0.64], [0.85, 0.42, 0.10], [1, 0.80, 0.48]),
      V(2, 'mobius-vow', 'Möbius Vow', 'A single strip that has no other side', [2, 3, 0.20, 0.30, 4, 0.060, 0.10, 0.60], [0.001, 0.002, 0.005], [0.42, 0.60, 0.85], [0.40, 0.12, 0.90], [0.80, 0.92, 1]),
      V(3, 'cut-prism', 'Cut Prism', 'Flat facets, hard light, pure spectrum', [3, 6, 0, 0.18, 0, 0.115, 0, 0.10], [0, 0, 0], [0.52, 0.66, 0.80], [0.05, 0.55, 0.90], [1, 1, 1]),
      V(4, 'mercury-bloom', 'Mercury Bloom', 'Liquid petals open around a quiet script', [4, 6, 0.42, 0.36, 2, 0.020, 0.08, 0.80], [0.004, 0.004, 0.005], [0.74, 0.77, 0.82], [0.30, 0.34, 0.42], [1, 0.82, 0.56]),
      V(5, 'double-orbit', 'Double Orbit', 'Two shells turning against each other', [5, 4, 0.12, 0.22, 3, 0.050, 0.15, 0.45], [0.001, 0.003, 0.004], [0.35, 0.72, 0.70], [0.02, 0.60, 0.48], [0.78, 1, 0.95]),
      V(6, 'sea-frost', 'Sea Frost', 'Tumbled glass that remembers the tide', [0, 4, 0.52, 0.40, 2, 0.035, 0.85, 0.80], [0.002, 0.008, 0.010], [0.32, 0.66, 0.62], [0.10, 0.38, 0.58], [0.90, 1, 0.96]),
      V(7, 'ember-reliquary', 'Ember Reliquary', 'Smoked glass, a coal still burning inside', [1, 5, 0.38, 0.24, 1, 0.040, 0.30, 0.35], [0.005, 0.002, 0.001], [0.52, 0.34, 0.24], [0.90, 0.16, 0.03], [1, 0.58, 0.22]),
      V(8, 'rose-window', 'Rose Window', 'Star polygons seen through blush crystal', [4, 8, 0.18, 0.16, 4, 0.075, 0.12, 0.45], [0.004, 0.001, 0.004], [0.78, 0.52, 0.62], [0.70, 0.08, 0.38], [1, 0.82, 0.88]),
      V(9, 'last-ribbon', 'Last Ribbon', 'Almost everything has been unwrapped', [0, 3, 0.46, 0.50, 0, 0.090, 0.50, 0.15], [0, 0, 0.001], [0.48, 0.52, 0.60], [0.16, 0.10, 0.90], [1, 1, 1]),
    ],
    fragmentSource: glassSource(false),
    // Let ANGLE strip the other topologies from every map and normal sample.
    crystalSource: glassSource(true),
  },
  {
    id: 'chromatic-orb',
    name: 'Chromatic Orb',
    short: 'Orb',
    renderer: 'glsl',
    source: { handle: '@esipunk', url: 'https://x.com/esipunk/status/2133200486664671356' },
    defaultWarp: 5,
    macroBias: [0.60, 0.42, 0.52, 0.62],
    variations: [
      V(0, 'thousand-eyes', 'Thousand Eyes', 'Black lacquer lenses that never blink together', [0, 12, 19, 5, 0.12, 0.14, 0, 1.8], [0.001, 0.0006, 0.002], [0.86, 0.015, 0.24], [0.008, 0.40, 0.42], [1, 0.84, 0.58]),
      V(1, 'peacock-court', 'Peacock Court', 'Ocelli folded into a turning fan', [1, 11, 17, 5, 0.14, 0.25, 0.03, 1.5], [0.001, 0.004, 0.005], [0.01, 0.28, 0.42], [0.02, 0.46, 0.20], [0.95, 0.66, 0.14]),
      V(2, 'honey-lens', 'Honey Lens', 'Hexagonal glass above slow amber', [2, 7, 13, 6, 0.16, 0.06, 0.05, 1.0], [0.005, 0.002, 0.001], [0.86, 0.36, 0.03], [0.42, 0.09, 0.01], [1, 0.88, 0.56]),
      V(3, 'snail-tide', 'Snail Tide', 'Caustics wound around a single pole', [3, 6, 9, 6, 0.15, 0.35, 0.02, 1.5], [0.001, 0.003, 0.008], [0.02, 0.34, 0.78], [0.04, 0.72, 0.66], [0.90, 0.98, 1]),
      V(4, 'survey-of-a-moon', 'Survey of a Moon', 'Contour lines for a place without names', [4, 5, 4, 12, 0.14, 0.60, 0.08, 0.5], [0.004, 0.004, 0.005], [0.46, 0.44, 0.40], [0.16, 0.17, 0.20], [0.94, 0.90, 0.80]),
      V(5, 'two-poles', 'Two Poles', 'Waves from opposite ends, meeting midway', [5, 8, 8, 5, 0.17, 0.12, 0, 1.0], [0.001, 0.001, 0.004], [0.10, 0.08, 0.82], [0.86, 0.05, 0.16], [0.96, 0.94, 0.90]),
      V(6, 'bismuth-hour', 'Bismuth Hour', 'Stepped metal grown in the dark', [6, 5, 7, 5, 0.12, 0.18, 0.10, 2.5], [0.003, 0.002, 0.004], [0.70, 0.22, 0.46], [0.12, 0.44, 0.62], [0.92, 0.76, 0.34]),
      V(7, 'twenty-doors', 'Twenty Doors', 'Icosahedral kaleidoscope, every face an entrance', [7, 11, 11, 5, 0.14, 0.04, 0.03, 2.0], [0.002, 0.001, 0.005], [0.36, 0.06, 0.80], [0.02, 0.62, 0.72], [1, 0.84, 0.40]),
      V(8, 'solar-skin', 'Solar Skin', 'Granules rising through an iridescent crust', [4, 14, 12, 6, 0.10, 0.85, 0.12, 1.5], [0.007, 0.001, 0], [0.95, 0.24, 0.02], [0.62, 0.03, 0.06], [1, 0.80, 0.30]),
      V(9, 'silver-indigo', 'Silver Indigo', 'Op art at the edge of moonlight', [0, 16, 20, 4, 0.34, 0.04, 0, 0], [0.001, 0.001, 0.004], [0.07, 0.08, 0.30], [0.38, 0.42, 0.52], [0.92, 0.94, 0.98]),
    ],
    fragmentSource: ORB,
  },
  {
    id: 'orbital-singularity',
    name: 'Orbital Singularity',
    short: 'Orbital',
    renderer: 'glsl',
    source: { handle: '@aganvogh', url: 'https://x.com/aganvogh/status/2133333267289965052' },
    defaultWarp: 3,
    macroBias: [0.55, 0.40, 0.48, 0.62],
    variations: [
      V(0, 'find-yourself', 'The Turn', 'A galaxy of dots turned inside out through one point', [0, 1.00, 0.42, 0.62, 26, 0.85, 0.80, 0.25], [0.79, 0.765, 0.70], [0.075, 0.12, 0.56], [0.78, 0.075, 0.025], [0.80, 0.36, 0.035]),
      V(1, 'binary-wells', 'Binary Wells', 'Every disc leaves one weight and is taken in by the other', [1, 1.00, -0.24, 0.50, 22, 0.80, 0.60, 0.35], [0.77, 0.755, 0.71], [0.03, 0.17, 0.34], [0.70, 0.20, 0.10], [0.62, 0.52, 0.24]),
      V(2, 'golden-sweep', 'Golden Sweep', 'Fifty-five arms open along one golden spiral', [2, 0.62, 0.98, 0.78, 30, 0.40, 0.45, 0.20], [0.79, 0.75, 0.65], [0.42, 0.22, 0.045], [0.70, 0.40, 0.05], [0.12, 0.10, 0.09]),
      V(3, 'eclipsed-school', 'Eclipsed School', 'Eight kissing discs roll around a black sun', [3, 0.90, 0.62, 0.60, 18, 1.00, 0.50, 0.05], [0.78, 0.765, 0.72], [0.045, 0.13, 0.48], [0.74, 0.06, 0.03], [0.78, 0.55, 0.03]),
      V(4, 'pendulum-score', 'Pendulum Score', 'Eleven weights swing in and out of agreement', [4, 0.78, 0, 0.45, 22, 0.60, 1.00, 0.40], [0.77, 0.76, 0.73], [0.28, 0.22, 0.48], [0.72, 0.24, 0.22], [0.14, 0.42, 0.42]),
      V(5, 'obsidian-gold', 'Obsidian Gold', 'Three gilded lobes unfold after the lamps go out', [5, 1.00, 1.5708, 0.55, 26, 0.70, 0.75, 0.45], [0.007, 0.007, 0.010], [0.60, 0.38, 0.10], [0.24, 0.26, 0.34], [0.80, 0.62, 0.28]),
      V(6, 'comet-letter', 'Comet Letter', 'A source in a steady wind, signed in cobalt', [6, 0.52, 2.60, 0.92, 24, 0.75, 0.30, 0.15], [0.79, 0.77, 0.72], [0.04, 0.10, 0.54], [0.78, 0.10, 0.03], [0.60, 0.66, 0.78]),
      V(7, 'drafting-room', 'Drafting Room', 'Four charges divide a prussian sheet between them', [7, 1.00, 0.06, 0.50, 24, 0.14, 1.00, 0.70], [0.012, 0.055, 0.17], [0.50, 0.66, 0.78], [0.26, 0.46, 0.66], [0.78, 0.78, 0.74]),
      V(8, 'astrolabe', 'Astrolabe', 'Nine orbits in whole-number resonance', [8, 0.85, 0.75, 0.70, 28, 0.55, 0.90, 0.30], [0.74, 0.69, 0.57], [0.10, 0.20, 0.22], [0.52, 0.22, 0.07], [0.66, 0.46, 0.14]),
      V(9, 'one-red-line', 'One Red Line', 'An even stream parts around a single decision', [9, 1.12, 0.30, 0.70, 16, 0.10, 0.35, 0], [0.79, 0.775, 0.74], [0.035, 0.035, 0.04], [0.70, 0.03, 0.035], [0.40, 0.39, 0.37]),
    ],
    fragmentSource: ORBITAL,
  },
  {
    id: 'ascii-hypercube',
    name: 'ASCII Hypercube',
    short: 'ASCII',
    renderer: 'glsl',
    source: { handle: '@opia_aiqo', url: 'https://x.com/opia_aiqo/status/2133087228096356746' },
    defaultWarp: 4,
    macroBias: [0.62, 0.36, 0.55, 0.60],
    variations: [
      V(0, 'hexagonal-memory', 'Hexagonal Memory', 'A cube remembered entirely in numerals', [0, 60, 0, 0.62, 1, 1, 0.80, 0.70], [0, 0.002, 0.003], [0.01, 0.52, 0.50], [0.01, 0.16, 0.26], [0.86, 1, 0.93]),
      V(1, 'fourth-wall', 'Fourth Wall', 'A tesseract turns and nothing breaks', [1, 60, 0.55, 0.50, 0.10, 1, 0.60, 0.35], [0, 0.001, 0.004], [0.10, 0.42, 0.95], [0.04, 0.10, 0.36], [0.88, 0.95, 1]),
      V(2, 'dual-proof', 'Dual Proof', 'Octahedron and cube, each the other’s answer', [2, 60, 0.15, 0.72, 0.70, 0, 0.55, 0.20], [0.002, 0.001, 0.004], [0.48, 0.24, 0.90], [0.12, 0.07, 0.34], [1, 0.88, 0.62]),
      V(3, 'cold-crystal', 'Cold Crystal', 'Twenty faces counting toward zero', [3, 60, 0.30, 0.40, 1, 1, 0.70, 0.30], [0, 0.003, 0.005], [0.24, 0.68, 0.84], [0.05, 0.18, 0.28], [0.95, 1, 1]),
      V(4, 'ring-buffer', 'Ring Buffer', 'A lattice that ends where it began', [4, 60, 0.60, 0.36, 0.45, 2, 0.30, 0.55], [0, 0.003, 0.001], [0.05, 0.66, 0.26], [0.01, 0.20, 0.09], [0.78, 1, 0.70]),
      V(5, 'helix-listing', 'Helix Listing', 'Four letters, printed until they live', [5, 60, 0.40, 0.55, 0.35, 2, 0.45, 0.40], [0.001, 0.002, 0.003], [0.02, 0.56, 0.44], [0.62, 0.12, 0.30], [0.94, 1, 0.90]),
      V(6, 'amber-monolith', 'Amber Monolith', 'A pyramid on the night shift', [6, 40, 0.25, 0.50, 1, 1, 0.50, 1], [0.004, 0.002, 0], [0.92, 0.40, 0.03], [0.28, 0.09, 0.005], [1, 0.86, 0.50]),
      V(7, 'mainframe-garden', 'Mainframe Garden', 'Twelve pentagons in emerald rain', [7, 60, 0.20, 0.58, 0.85, 2, 0.40, 0.80], [0, 0.004, 0.001], [0.02, 0.72, 0.18], [0.01, 0.22, 0.07], [0.84, 1, 0.66]),
      V(8, 'white-oscilloscope', 'White Oscilloscope', 'Only the edges were worth keeping', [1, 60, 0.80, 0.70, 0, 0, 0.95, 0.10], [0.001, 0.001, 0.002], [0.70, 0.72, 0.80], [0.20, 0.20, 0.28], [1, 1, 1]),
      V(9, 'ultraviolet-core', 'Ultraviolet Core', 'The inner cube glows past the readable', [0, 40, 0.35, 0.38, 0.80, 1, 1, 0.45], [0.002, 0, 0.005], [0.42, 0.08, 0.95], [0.12, 0.02, 0.36], [0.96, 0.84, 1]),
    ],
    fragmentSource: asciiSource('STANDALONE'),
    displaySource: asciiSource('DISPLAY_CELLS'),
    cellSource: asciiSource('BUILD_CELLS'),
  },
];

export default WORLDS;
