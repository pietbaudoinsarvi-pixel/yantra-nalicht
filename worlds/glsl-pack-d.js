// worlds/glsl-pack-d.js
// Yantra Nalicht · GLSL Pack D: Ferrofluid Crown, Caustic Cathedral, Kintsugi Plate, Polariscope.
//
// Every fragment shader outputs scene-linear HDR. Bloom, ACES and gamma belong to the composite.
// Shared laws:
//   clock       T = .47*uTime + uPanini.z. Flow and audio only steer bounded amplitudes.
//   pulse       uPulse scales bounded amplitudes, heights and light. It never enters a clock,
//               an angle that grows with time, a hash or a count.
//   paper       peak channel stays at or below .8398, under the .85 bloom threshold.
//   topology    p0 is a whole-number code. Codes and counts must never be modulated.
//   derivatives only at the top of main(), only on continuous coordinates.
//   Nyquist     detail finer than a pixel resolves to its mean, never to noise.

const V = (index, id, name, subtitle, params, v, p, s, a) => ({
  index, id, name, subtitle, params,
  colors: { void: v, primary: p, secondary: s, accent: a },
});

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

// Final guard for paper: runs after light, so nothing can lift the sheet into bloom.
vec3 paperCap(vec3 c){
    c=max(c,vec3(0.));
    return c*min(1.,.8398/max(max(c.r,c.g),max(c.b,1.e-4)));
}
float paperness(vec3 v){ return smoothstep(.10,.35,lum(v)); }

float fillAA(float d,float px){ return sat(.5-d/max(px,1.e-6)); }
// Difference of two edge ramps: a line thinner than a pixel grows fainter, never broken.
float lineAA(float d,float w,float px){
    px=max(px,1.e-6);
    return sat(.5+(d+w)/px)-sat(.5+(d-w)/px);
}

float clockT(){ return .47*uTime+uPanini.z; }
float kickAmp(){ return smoothstep(.12,.9,uAudio.w); }
// Musical envelopes: x bass, y snare, z air, w drop.
vec4 pulse(){ return clamp(uPulse,0.,1.5); }
vec4 instA(){ return clamp(uInstA,0.,1.2); }
vec4 instB(){ return vec4(clamp(uInstB.xy,0.,1.2),clamp(uInstB.z,0.,1.),clamp(uInstB.w,0.,1.2)); }

float portrait(){ return max(1.,uSize.y/max(uSize.x,1.)); }
vec2 screenP(){ return (uv-.5)*vec2(uSize.x/max(uSize.y,1.),1.)*2.; }
float cameraDistance(){ return 1.25+1.03*(clamp(uCam.z,1.05,5.2)-1.05); }

vec3 turn(vec3 v,float yaw,float pitch){
    v.yz=rot(-pitch)*v.yz;
    v.xz=rot(yaw)*v.xz;
    return v;
}
// Columns are the view axes in object space: M*v goes to the object, v*M comes back.
mat3 viewMatrix(float yaw,float pitch){
    return mat3(turn(vec3(1.,0.,0.),yaw,pitch),turn(vec3(0.,1.,0.),yaw,pitch),
                turn(vec3(0.,0.,1.),yaw,pitch));
}

// A sheet hung in space. h is the height of a layer above it, for parallax.
vec2 card(vec2 p,float h){
    const float D=3.2;
    vec3 o=vec3(0.,0.,D*max(uCam.z,.5)/2.65), r=vec3(p/D,-1.);
    mat2 X=rot(-.30*clamp(uCam.y-.12,-1.,1.)), Y=rot(.38*sin(uCam.x));
    o.yz=X*o.yz; r.yz=X*r.yz; o.xz=Y*o.xz; r.xz=Y*r.xz;
    return (o+r*(h-o.z)/min(r.z,-.08)).xy;
}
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

#define PALETTE float blend=sat(uPaletteMix); vec3 cVoid=mix(uVarVoid,uColVoid,blend), cPri=mix(uVarPrimary,uColPrimary,blend), cSec=mix(uVarSecondary,uColSecondary,blend), cAcc=mix(uVarAccent,uColAccent,blend);
`;

// A rectangular studio lamp, seen in a reflection.
const STUDIO = `
float lampBox(vec3 r,vec3 L,vec3 U,vec2 h,float s){
    float k=dot(r,L);
    vec2 q=abs(vec2(dot(r,cross(L,U)),dot(r,U)))/max(k,.03)-h;
    return (1.-smoothstep(-s,s,q.x))*(1.-smoothstep(-s,s,q.y))*smoothstep(.03,.2,k);
}
`;

// Two-pass Voronoi. The edge is the exact distance to the bisector, measured on the
// surface: J maps a surface step to a step in x, so an anisotropic warp keeps its line width.
const VORONOI = `
void voronoi(vec2 x,mat2 J,float jit,int seed,out ivec2 id,out vec2 site,out float edge,out float edge2,out vec2 dir){
    vec2 c=floor(x), f=x-c, near0=vec2(0.);
    ivec2 ic=ivec2(c), b=ivec2(0);
    float best=1.e3;
    for(int k=0;k<9;k++){
        ivec2 g=ivec2(k%3-1,k/3-1);
        vec2 r=vec2(g)+.5+jit*(h3(ivec3(ic+g,seed)).xy-.5)-f;
        float d=dot(r,r);
        if(d<best){ best=d; b=g; near0=r; }
    }
    id=ic+b; site=x+near0; edge=1.e3; edge2=1.e3; dir=vec2(1.,0.);
    for(int k=0;k<25;k++){
        ivec2 g=b+ivec2(k%5-2,k/5-2);
        vec2 r=vec2(g)+.5+jit*(h3(ivec3(ic+g,seed)).xy-.5)-f;
        vec2 e=r-near0;
        float l=dot(e,e);
        if(l>1.e-5){
            vec2 m=e*inversesqrt(l), w=m*J;
            float n=max(length(w),1.e-4), d=.5*dot(near0+r,m)/n;
            if(d<edge){ edge2=edge; edge=d; dir=w/n; }
            else if(d<edge2){ edge2=d; }
        }
    }
}
`;

// =========================================================================
// 1. FERROFLUID CROWN
// p0 body (0 sphere, 1 pool, 2 torus, 3 column, 4 two spheres)  p1 spikes  p2 height
// p3 sharpness  p4 pole concentration  p5 twist  p6 oil film  p7 wave order
// =========================================================================
const FERRO = PRELUDE + STUDIO + `
const float PHI = 1.61803398875;
int gBody;
float gN,gA,gK,gPole,gTwist,gOrder,gT,gWave;
float gR,gTube,gW,gBlend,gGap,gRows,gPitch,gEdge,gClimb;
float gRiftPow,gRiftShock,gRiftTear,gRiftErupt;
vec3 gRiftP3;
vec4 gIA,gIB;

float smin(float a,float b,float k){
    float h=max(k-abs(a-b),0.)/k;
    return min(a,b)-h*h*k*.25;
}

// One spike of height A/(1+(rho/w)^2)^k. Its flank is convex, so the surface lies below the
// chord between the vertical and the lateral hit. The distance to that chord is a safe step.
float spike(float rho,float z,float A){
    A=max(A,1.e-4);
    float q=rho/gW, v=z-A*pow(1.+q*q,-gK);
    float s=1.15*A/gW;
    float above=max(z-A,v*inversesqrt(1.+s*s));
    float ratio=A/max(min(z,A),A*.003);
    float side=rho-gW*sqrt(max(pow(ratio,1./gK)-1.,0.));
    float chord=abs(v*side)*inversesqrt(v*v+side*side+1.e-12);
    return z>A ? above : (v<0. ? -chord : chord);
}

// The field breathes. The wave only ever lowers a spike, so the shell stays valid.
float crest(float phase){ return 1.-gWave*(.5+.5*sin(phase-.70*gT)); }

float map(vec3 p){
    bool ball=gBody==0||gBody==4;
    float z=0., r=1., shear=0.;
    vec3 c3=vec3(0.,0.,1.);
    vec2 F=vec2(1.), c=vec2(0.), h=vec2(0.), metric=vec2(1.);
    if(ball){
        // Inverse spherical Fibonacci lattice: four candidates hold the nearest spike.
        if(gBody==4) c3=vec3(p.y,p.z,gGap-abs(p.x));
        else c3=vec3(p.x,p.z,p.y);
        c3.xy=rot(gTwist*c3.z)*c3.xy;
        r=max(length(c3),1.e-4); z=r-gR;
        vec3 m=c3/r;
        float ring2=max(1.-m.z*m.z,1.e-5);
        float k=max(2.,floor(log(gN*PI*2.2360680*ring2)/.9624237));
        float Fk=pow(PHI,k)/2.2360680;
        F=floor(vec2(Fk,Fk*PHI)+.5);
        vec2 ka=2.*F/gN, kb=TAU*(fract((F+1.)*PHI)-(PHI-1.));
        float det=ka.y*kb.x-ka.x*kb.y;
        det=abs(det)<1.e-8 ? 1.e-8 : det;
        float y=1.-1./gN-m.z, a=az(m.xy);
        c=floor(vec2(ka.y*a-kb.y*y,kb.x*y-ka.x*a)/det);
    } else if(gBody==1){
        z=p.y;
        metric=vec2(1.,.8660254)*gPitch;
        h=(rot(gTwist*exp(-1.2*dot(p.xz,p.xz)))*p.xz)/metric;
    } else if(gBody==2){
        float ring=length(p.xz);
        vec2 t=vec2(ring-gR,p.y);
        r=length(t); z=r-gTube;
        h=vec2(az(p.xz)*gN,(az(t)+gClimb)*gRows)/TAU;
        metric=TAU*vec2(ring/gN,r/gRows);
    } else {
        r=length(p-vec3(0.,clamp(p.y,-gEdge,gEdge),0.));
        z=r-gR;
        float ring=length(p.xz);
        h=vec2((az(p.xz)+gTwist*p.y)*gN/TAU,(p.y-gClimb)/gPitch);
        metric=vec2(TAU*ring/gN,gPitch);
        shear=gTwist*gPitch*ring;
    }
    if(!ball) c=floor(vec2(h.x-.5*h.y,h.y));

    float d=1.e3;
    for(int s=0;s<4;s++){
        vec2 o=c+vec2(float(s%2),float(s/2));
        float rho, A;
        if(ball){
            float i=clamp(dot(F,o),0.,gN-1.);
            float a=TAU*fract(i*PHI), cz=1.-(2.*i+1.)/gN, sz=sqrt(max(0.,1.-cz*cz));
            vec3 e=vec3(cos(a)*sz,sin(a)*sz,cz);
            float along=dot(c3,e);
            rho=along>0. ? length(c3-e*along) : r+1.;
            float g=.5+.5*cz;
            A=mix(1.,g*sqrt(max(g,0.)),gPole)*crest(2.2*gOrder*cz+2.*fract(i*.37));
            float secRole=fract(i*.61803399);
            float bassUnd=1.-.28*sat(gIA.y)*(.5+.5*sin(3.2*cz-1.35*uInstPhase.x+a));
            float pitchLat=-.35+1.15*gIB.z;
            float melBand=exp(-2.8*(cz-pitchLat)*(cz-pitchLat))*(.5+.5*sin(3.*a-1.4*uInstPhase.y+4.*secRole));
            float snareTip=step(.60,fract(i*.37+.13));
            A*=bassUnd*(1.-.24*sat(gIA.w)*(1.-melBand*step(.38,secRole)))*(1.-.20*sat(gIA.z)*(1.-snareTip));
        } else {
            // Staggered rows: a hexagonal lattice that closes without a seam.
            vec2 k=vec2(o.x+.5*o.y,o.y), u=(h-k)*metric;
            u.x-=shear*(h.y-k.y);
            rho=length(u);
            float sh=h3(ivec3(ivec2(o)+ivec2(512),19)).x, bassPh=0., melZone=0.;
            if(gBody==1){
                vec2 at=k*metric;
                float q=length(at)/gEdge;
                A=mix(1.,exp(-4.*q*q),gPole)*(1.-smoothstep(.62,1.,q))*crest(1.6*gOrder*at.x+.8*at.y);
                bassPh=3.4*q-1.35*uInstPhase.x+.8*az(at);
                float pRad=.15+.65*(1.-gIB.z);
                melZone=exp(-7.*(q-pRad)*(q-pRad))*(.5+.5*sin(3.*az(at)-1.4*uInstPhase.y));
            } else if(gBody==2){
                float b=k.y*TAU/gRows-gClimb, a0=k.x*TAU/gN;
                A=mix(1.,.5+.5*cos(b),gPole)*crest(gOrder*a0);
                bassPh=2.*a0+b-1.35*uInstPhase.x;
                float pAng=(gIB.z-.45)*PI;
                melZone=exp(-1.6*(b-pAng)*(b-pAng))*(.5+.5*sin(3.*a0-1.4*uInstPhase.y));
            } else {
                float y=k.y*gPitch+gClimb, a0=k.x*TAU/gN;
                A=(1.-smoothstep(.35,1.,abs(y)/(gEdge+.06)))*mix(1.,exp(-3.*y*y),gPole*.6)*crest(gOrder*3.*y);
                bassPh=3.2*y-1.35*uInstPhase.x+a0;
                float pY=(gIB.z-.5)*1.1*gEdge;
                melZone=exp(-4.5*(y-pY)*(y-pY))*(.5+.5*sin(2.*a0-1.4*uInstPhase.y));
            }
            float bassUnd=1.-.28*sat(gIA.y)*(.5+.5*sin(bassPh));
            A*=bassUnd*(1.-.24*sat(gIA.w)*(1.-melZone*step(.38,sh)))*(1.-.20*sat(gIA.z)*(1.-step(.60,sh)));
        }
        if(uPointer.z>.001){
            vec2 pm=vec2((uPointer.x-.5)*2.4,(uPointer.y-.5)*2.0);
            vec2 dp=p.xy-pm;
            float mag=exp(-2.4*dot(dp,dp))*uPointer.z*(.45+.55*min(uPointer.w,1.2));
            A*=1.+.58*mag;
        }
        // Explosive magnetic crown eruption & radial mercury shockwave spikes (strictly bounded).
        if(gRiftPow>.001){
            float rDF=length(p-gRiftP3);
            float rWave=exp(-14.*(rDF-gRiftShock*.85)*(rDF-gRiftShock*.85));
            float rCrown=exp(-3.2*rDF*rDF);
            A=min(A*(1.+gRiftErupt*(.58*rCrown+.82*rWave)),(1.+.72*max(uPointer.z,0.))*(1.+.82*gRiftErupt));
        }
        d=smin(d,spike(rho,z,gA*A),gBlend);
    }
    if(gBody==1){
        float e=length(p.xz)-gEdge;
        float slab=length(vec2(max(e+.05,0.),p.y+.05))-.05;
        d=min(slab,max(d,max(e,-p.y-.08)));
    }
    return d;
}

vec3 normalAt(vec3 p,float h){
    vec3 n=vec3(0.);
    for(int i=0;i<4;i++){
        vec3 e=2.*vec3(float((i+3)/2%2),float(i/2%2),float(i%2))-1.;
        n+=e*map(p+e*h);
    }
    return unit(n);
}

// Normal of the calm body in xyz, height above it in w.
vec4 calmBody(vec3 p){
    if(gBody==1) return vec4(0.,1.,0.,p.y);
    if(gBody==2){
        float ring=max(length(p.xz),1.e-4);
        vec3 v=p-vec3(p.x,0.,p.z)*(gR/ring);
        return vec4(unit(v),length(v)-gTube);
    }
    vec3 v=p;
    if(gBody==3) v.y-=clamp(p.y,-gEdge,gEdge);
    if(gBody==4) v.x-=p.x<0. ? -gGap : gGap;
    return vec4(unit(v),length(v)-gR);
}

void main(){
    PALETTE
    gBody=int(clamp(uVar0.x,0.,4.)+.5);
    gN=max(3.,floor(uVar0.y+.5));
    gT=clockT();
    gIA=instA(); gIB=instB();
    gK=clamp(uVar0.w*(1.+.18*gIA.z),.6,5.8);
    gPole=sat(uVar1.x); gTwist=uVar1.y; gOrder=floor(uVar1.w+.5);
    vec4 pu=pulse();
    float film=sat(uVar1.z+.18*pu.z+.28*gIB.y), kick=kickAmp();
    float tall=clamp(uVar0.z,.01,.80);
    gA=tall*(.94+.12*sat(uDensity));
    // Bass and polyphonic voices sculpt the needles while sizing every bounding sphere from gA.
    float surge=.42*pu.x*gA/(1.+gA)+(.24*gIA.y+.26*gIA.w+.22*gIA.z+.12*gIA.x)*gA/(1.+1.1*gA);
    gA+=surge;
    gRiftPow=clamp(uRift.w,0.,1.5);
    gRiftShock=max(uRiftMeta.z,0.);
    gRiftTear=clamp(uRiftMeta.w,0.,1.25);
    gRiftErupt=gRiftPow>.001?clamp(.85*gRiftPow*(.45+.55*gRiftTear),0.,1.25):0.;
    float rMaxH=gA*(1.+.82*gRiftErupt);
    gWave=(gBody==1 ? .30 : .13)*(.6+.8*sat(uFlow));
    gR=.60; gTube=.19; gGap=0.; gRows=4.; gPitch=.2; gEdge=1.06; gClimb=0.;

    float spacing=.2, Rb=1.2, tilt=.12, yaw=uCam.x+mod(.10*gT,TAU);
    if(gBody==0){
        gR=clamp(1.04-tall,.42,.80);
        spacing=3.64*gR/sqrt(gN);
        Rb=gR+rMaxH+.03;
    } else if(gBody==1){
        gPitch=spacing=2.12/gN;
        // Needles keep their full height out to .62 of the pool, so that corner counts too.
        Rb=max(gEdge,sqrt(rMaxH*rMaxH+.433))+.06; tilt=.52;
    } else if(gBody==2){
        gR=.66;
        gRows=max(4.,2.*floor(gN*gTube/(gR+gTube)/1.7320508+.5));
        spacing=.5*TAU*((gR+gTube)/gN+gTube/gRows);
        gClimb=mod(.25*gTwist*gT,2.*TAU/gRows);
        Rb=gR+gTube+rMaxH+.03; tilt=.66;
    } else if(gBody==3){
        gR=.30; gEdge=.72;
        spacing=TAU*gR*1.35/gN;
        gPitch=.8660254*spacing;
        gClimb=mod(.06*gT,2.*gPitch);
        Rb=max(1.07+.05*surge,sqrt((gR+rMaxH)*(gR+rMaxH)+.10)+.03); tilt=.05;
    } else {
        gR=.37; gA*=.72; rMaxH*=.72;
        gGap=.69+.025*sin(.31*gT);
        spacing=3.64*gR/sqrt(gN);
        Rb=max(1.17,1.12+rMaxH+.10*surge); tilt=.10;
        yaw=.55*sin(uCam.x+.05*gT);
    }
    Rb+=.72*rMaxH*uPointer.z;
    gW=spacing*(.22+.075*gK);
    gBlend=max(.12*spacing,1.e-3);

    float aspF=uSize.x/max(uSize.y,1.), portF=portrait(), zoomF=clamp(uCam4DExtra.z,.6,1.6);
    vec2 p=screenP()*portF*zoomF;
    float D=cameraDistance(), pa=portF/max(uSize.y,1.);
    mat3 M=viewMatrix(yaw,clamp(uCam.y+tilt,-1.40,1.45));
    vec2 rScrF=(uRift.xy-.5)*vec2(aspF,1.)*2.*portF*zoomF;
    gRiftP3=gRiftPow>.001?(M*vec3(rScrF*(.5*D),0.)):vec3(0.);
    vec3 ro=M*vec3(0.,0.,D), rd=M*unit(vec3(p*.5,-1.));

    // A dark room with one breath of colour behind the metal.
    float halo=exp(-.85*dot(p,p));
    vec3 col=cVoid*(.55+.45*halo)+cSec*.034*halo*(.6+.6*sat(uResonance)+.3*kick+1.1*pu.x+1.4*pu.w);

    float b=dot(ro,rd), disc=b*b-dot(ro,ro)+Rb*Rb;
    if(disc>0.){
        disc=sqrt(disc);
        float t0=max(0.,-b-disc), t1=-b+disc;
        if(gBody==1&&rd.y<-1.e-4) t0=max(t0,(rMaxH*(1.02+.72*max(uPointer.z,0.))-ro.y)/rd.y);
        float t=t0, outer=t0, inner=t0, at=t0, best=1.e3;
        int refine=0;
        bool solid=false;
        for(int i=0;i<68;i++){
            float s=map(ro+rd*t);
            if(refine>0){
                // Four bisections close the silhouette after an overshoot.
                if(s<0.) inner=t; else outer=t;
                t=.5*(outer+inner);
                refine++;
                if(refine>4) break;
            } else if(s<0.){
                solid=true; inner=t; t=.5*(outer+inner); refine=1;
            } else {
                float q=s/(pa*t+1.e-5);
                if(q<best){ best=q; at=t; }
                if(q<.35||t>t1) break;
                outer=t;
                t+=max(s*.82,pa*t*.3);
            }
        }
        if(solid){ at=t; best=0.; }
        float cov=1.-smoothstep(.5,1.8,best);
        if(cov>.004){
            vec3 pos=ro+rd*at, n=normalAt(pos,max(.0010,.6*pa*at));
            if(gIB.x>0.){
                float nyq=exp(-750.*pa*at*pa*at);
                vec3 rip=vec3(sin(36.*pos.x+2.5*uInstPhase.w)*cos(36.*pos.z-1.9*uInstPhase.w),
                              cos(32.*pos.y+2.1*uInstPhase.w),
                              sin(36.*pos.z+2.3*uInstPhase.w)*cos(36.*pos.x+1.7*uInstPhase.w));
                n=unit(n+.034*gIB.x*nyq*(rip-n*dot(n,rip)));
            }
            vec4 calm=calmBody(pos);
            float lift=sat(calm.w/max(gA,1.e-3)), ndv=sat(-dot(n,rd));
            vec3 r=reflect(rd,n), rv=r*M, nv=n*M;

            // Valleys between tall spikes see little of the room.
            float deep=sat(gA/gW*.25);
            float ao=1.-.82*deep*(1.-smoothstep(0.,.55,lift));
            float open=smoothstep(-.45,.35,dot(r,calm.xyz)+.5*lift);

            // Black liquid chrome under two softboxes and a faint coloured horizon.
            float key=lampBox(rv,unit(vec3(-.80,.50,.35)),unit(vec3(.50,.80,0.)),vec2(.36,.85),.07);
            float rim=lampBox(rv,unit(vec3(.92,.05,-.25)),vec3(0.,1.,0.),vec2(.17,1.35),.08);
            float dome=.5+.5*rv.y, power=.45+.95*sat(uLight);
            vec3 room=mix(vec3(1.),cAcc,.22)*key*5.2+mix(vec3(1.),cSec,.55)*rim*4.4
                +mix(vec3(.6),cPri,.75)*(.035+.20*dome*dome*dome)
                +mix(cPri,cSec,.5+.5*sin(uInstPhase.z))*.15*gIB.y*(.35+.65*dome)
                +cSec*.10*exp(-18.*rv.y*rv.y);
            vec3 metal=mix(vec3(.30),cPri*(.42/max(lum(cPri),.12)),.30);
            metal=min(metal,vec3(.75));
            float fres=pow(1.-ndv,5.);
            vec3 F=metal+(1.-metal)*fres;

            // Oil a few hundred nanometres thick. Its colour follows depth and viewing angle.
            float flowMark=vnoise(pos.xz*2.6+vec2(.05*gT,pos.y*2.),71);
            float inside=sqrt(max(1.-(1.-ndv*ndv)/2.1,0.));
            float path=(.85+film*(1.25*flowMark+.55*lift)+.10*uNeural.x+.17*pu.z+.10*pu.y+.18*gIB.y*sin(uInstPhase.z+1.8*lift))*inside;
            vec3 irid=.5+.5*cos(TAU*(path*vec3(1.,1.21,1.43)+fract(.02*gT)));
            irid=mix(irid,irid*mix(vec3(1.),cAcc*1.4,.5),.45);
            vec3 surf=room*F*mix(vec3(1.),1.75*irid,.85*film)*open*(1.+.45*pu.y+.35*pu.w+.28*gIB.y);
            surf+=irid*film*(.035+.20*pow(1.-ndv,2.))*(.5+.7*sat(uResonance))*(1.+1.5*pu.y+1.2*pu.z+.85*gIB.y);
            surf+=cPri*.020*(.4+.6*sat(nv.y*.5+.5));
            surf*=ao*power;
            // Needle tips catch the light first. Snare erupts liquid-mercury glints at the apexes.
            surf+=mix(cAcc,vec3(1.),.30*sat(pu.y+.8*gIA.z))*smoothstep(.64,1.,lift)*deep
                *(.05+.12*kick+.62*pu.y+.55*pu.w+.88*gIA.z+.32*gIA.w*sat(gIB.z))*power;
            if(gRiftPow>.001){
                float rDFs=length(pos-gRiftP3);
                float rWs=exp(-14.*(rDFs-gRiftShock*.85)*(rDFs-gRiftShock*.85));
                surf+=mix(irid,cAcc,.48)*(rWs*.95+smoothstep(.58,1.,lift)*rWs*.85)*gRiftPow*power;
            }
            col=mix(col,min(surf,vec3(2.2)),cov);
        }
    }
    if(gRiftPow>.001){
        float rDFp=length(p-rScrF);
        float rWp=exp(-18.*(rDFp-gRiftShock*portF)*(rDFp-gRiftShock*portF));
        col+=mix(cSec,cAcc,.55)*rWp*.42*gRiftPow;
    }
    color=vec4(clamp(col,0.,2.2),1.);
}
`;

// =========================================================================
// 2. CAUSTIC CATHEDRAL
// p0 receiver (0 pool floor, 1 stair, 2 columns, 3 ribbed vault, 4 sand, 5 carved stone)
// p1 waves  p2 depth  p3 swell direction  p4 dispersion  p5 sun size  p6 wavelength  p7 shafts
// =========================================================================
const CAUSTIC = PRELUDE + `
int gScene,gCount;
float gT,gTop,gShaft,gDisp,gSun,gCell,gLam,gAlign,gBasin,gFocus,gRef;
float gCRiftPow,gCRiftShock;
vec2 gCRiftXZ;
vec4 gW[6];

// Wave vector, phase and amplitude. The curvature of all waves together has a fixed rms,
// so the focal strength is a pure number and does not change with the wave count.
vec4 waveAt(float bend,float freq,float phase){
    float a=.35+bend*(1.-.93*gAlign), k=TAU/gLam*freq;
    return vec4(vec2(cos(a),sin(a))*k,mod(phase-1.05*sqrt(freq)*gT,TAU),inversesqrt(float(gCount))/(k*k));
}

// Slope g and Hessian h=(xx,xy,yy) of the water surface.
void water(vec2 x,out vec2 g,out vec3 h){
    g=vec2(0.); h=vec3(0.);
    for(int j=0;j<6;j++){
        if(j>=gCount) break;
        vec4 w=gW[j];
        float a=dot(w.xy,x)+w.z, c=cos(a)*w.w, s=sin(a)*w.w;
        g+=w.xy*c;
        h-=vec3(w.x*w.x,w.x*w.y,w.y*w.y)*s;
    }
    if(uPointer.z>.001){
        vec2 pc=vec2((uPointer.x-.5)*3.4,(.5-uPointer.y)*3.0);
        vec2 d=x-pc;
        float r2=dot(d,d), r=sqrt(r2+.015);
        float k=7.5, amp=.038*uPointer.z*(.45+.85*uPointer.w)*exp(-1.15*r2);
        float ph=k*r-4.2*gT;
        float c=cos(ph)*amp*k/r, s=-sin(ph)*amp*k*k/(r2+.015);
        g+=d*c;
        h+=vec3(d.x*d.x*s+c, d.x*d.y*s, d.y*d.y*s+c);
    }
    // Sweeping underwater shockwave crater ripples triggered by click-rift.
    if(gCRiftPow>.001){
        vec2 dR=x-gCRiftXZ;
        float r2R=dot(dR,dR)+.04, rR=sqrt(r2R);
        float drR=rR-gCRiftShock*1.15;
        float envR=exp(-4.2*drR*drR)*gCRiftPow;
        float kR=9.0, phR=kR*drR;
        float ampR=.085*envR;
        float cR=cos(phR)*ampR*kR/rR, sR=-sin(phR)*ampR*kR*kR/r2R;
        g+=dR*cR;
        h+=vec3(dR.x*dR.x*sR+cR, dR.x*dR.y*sR, dR.y*dR.y*sR+cR);
    }
}

// Each water cell refracts its own patch of sun to F = x - D*grad, stretched by J = I - D*H.
// The patch is a Gaussian with covariance s^2*J*Jt + sigma^2*I. Its determinant can never fall
// below sigma^4, so a perfect focus stays finite. Three depths give three colours.
vec3 caustic(vec2 x,float depth,float blur){
    vec3 D=depth*(1.+gDisp*vec3(-.13,0.,.13)), sum=vec3(0.);
    float s2=.3025*gCell*gCell, v=gSun*gSun+blur*blur;
    vec2 c0=floor(x/gCell+.5);
    for(int i=0;i<36;i++){
        vec2 o=c0+vec2(float(i%6),float(i/6))-2.5;
        vec2 q=abs(x/gCell-o);
        float fade=(1.-smoothstep(2.2,3.,q.x))*(1.-smoothstep(2.2,3.,q.y));
        vec2 c=o*gCell, g;
        vec3 h;
        water(c,g,h);
        vec3 dx=(x.x-c.x)+D*g.x, dy=(x.y-c.y)+D*g.y;
        vec3 a=1.-D*h.x, b=-D*h.y, e=1.-D*h.z;
        vec3 sxx=s2*(a*a+b*b)+v, sxy=s2*b*(a+e), syy=s2*(b*b+e*e)+v;
        vec3 det=max(sxx*syy-sxy*sxy,vec3(v*v));
        vec3 m=(syy*dx*dx-2.*sxy*dx*dy+sxx*dy*dy)/det;
        sum+=fade*exp(-.5*clamp(m,0.,60.))*inversesqrt(det);
    }
    return sum*gCell*gCell/TAU;
}

float depthOf(vec3 p){ return gScene==3 ? p.y-gTop : gTop-p.y; }

// Height of the carved stone: a twelvefold rose window, or an octagonal baptismal basin.
float relief(vec2 q){
    float r=length(q), a=az(q);
    if(gBasin>.5){
        vec2 u=abs(q);
        float o=max(max(u.x,u.y),(u.x+u.y)*.7071068);
        float h=-.20*(3.-smoothstep(1.20,1.26,o)-smoothstep(.90,.96,o)-smoothstep(.60,.66,o));
        float foil=.24+.05*cos(8.*a);
        return h+.26*(1.-smoothstep(foil-.05,foil,r));
    }
    const float w=TAU/12.;
    float la=abs(mod(a,w)-.5*w);
    vec2 u=r*vec2(cos(la),sin(la));
    float d=min(min(abs(r-.34),abs(r-.78)),abs(r-1.28));
    float spoke=max(r*sin(max(.5*w-la,0.)),max(.34-r,r-.78));
    d=min(d,spoke);
    d=min(d,abs(length(u-vec2(1.03,0.))-.20));
    d=min(d,max(r-.10,0.));
    return .30*(1.-smoothstep(.032,.058,d));
}

float map(vec3 p){
    if(gScene==0) return p.y;
    if(gScene==1){
        // Curved steps. Every tread and every next riser is an exact plane or edge.
        float s=length(p.xz-vec2(0.,1.4))-.9;
        float i=clamp(floor(s/.34),-1.,7.);
        float d=p.y-i*.17;
        if(i<6.5) d=min(d,length(max(vec2((i+1.)*.34-s,p.y-(i+1.)*.17),0.)));
        return d;
    }
    if(gScene==2){
        float sx=mix(1.,1.32,gShaft), R=mix(.25,.16,gShaft);
        vec2 q=vec2(abs(p.x)-sx,p.z-1.7*floor(p.z/1.7+.5));
        float a=az(q), r=length(q);
        R+=.10*(1.-smoothstep(.06,.24,p.y))+.20*smoothstep(1.45,1.95,p.y);
        float d=max(r-R+.016*abs(cos(8.*a)),p.y-2.0);
        vec2 u=vec2(.85-abs(q.y),p.y-1.95);
        float arch=max(max(abs(q.x)-.15,-u.y),.62-length(u));
        return min(p.y,min(d,arch));
    }
    if(gScene==3){
        // Two crossing barrel vaults with ribs on the groins, the bay arches and the ridge.
        vec2 q=abs(p.xz-2.*floor(p.xz*.5+.5));
        float y=max(p.y,0.);
        float v=max(1.-length(vec2(q.x,y)),1.-length(vec2(q.y,y)));
        float d=min(v,length(vec2(abs(q.x-q.y)*.7071068,v))-.050);
        d=min(d,length(vec2(min(1.-q.x,1.-q.y),v))-.062);
        d=min(d,length(vec2(min(q.x,q.y),v))-.022);
        return min(d,length(vec3(q.x,p.y-1.,q.y))-.11);
    }
    if(gScene==4){
        float a=9.*p.z+1.2*sin(1.3*p.x+.8*sin(.9*p.z));
        return (p.y-.045*sin(a+.45*sin(a))-.05*sin(.8*p.x+.6*p.z))*.85;
    }
    return p.y-relief(p.xz);
}

vec3 normalAt(vec3 p,float h){
    vec3 n=vec3(0.);
    for(int i=0;i<4;i++){
        vec3 e=2.*vec3(float((i+3)/2%2),float(i/2%2),float(i%2))-1.;
        n+=e*map(p+e*h);
    }
    return unit(n);
}

void main(){
    PALETTE
    gScene=int(clamp(uVar0.x,0.,5.)+.5);
    gCount=int(clamp(uVar0.y,1.,6.)+.5);
    gT=clockT();
    float deep=clamp(uVar0.z,.05,1.), kick=kickAmp(), pol=paperness(cVoid);
    vec4 pu=pulse(), ia=instA(), ib=instB();
    gAlign=sat(uVar0.w);
    gDisp=min(sat(uVar1.x)*(1.+.40*pu.x+.95*pu.z+.55*ib.x+.40*ia.z)+.22*pu.z+.16*ib.x,2.2);
    gSun=clamp(uVar1.y,.004,.12);
    gLam=.55*clamp(uVar1.z,.3,2.5); gShaft=sat(uVar1.w);
    gBasin=uVar0.y<4.5 ? 1. : 0.;
    gCell=gLam/6.;
    gW[0]=waveAt(0.,1.,.3);
    gW[1]=waveAt(2.15,1.15,2.1);
    gW[2]=waveAt(-2.05,.88,4.4);
    gW[3]=waveAt(1.05,1.28,1.2);
    gW[4]=waveAt(-1.10,.78,5.3);
    gW[5]=waveAt(3.,1.20,3.6);
    // Bassline rolls slow deep caustic groundswells; melody steers shimmering upper-nave cross-wave phases (zero distant whip!).
    gW[0].z+=.62*ia.y*sin(uInstPhase.x); gW[0].w*=1.+.34*ia.y+.16*ia.x;
    gW[2].z+=.54*ia.y*cos(uInstPhase.x); gW[2].w*=1.+.28*ia.y;
    float mp=ib.z-.45;
    gW[3].z+=.65*ia.w*sin(uInstPhase.y)+.55*ia.w*mp; gW[3].w*=1.+.32*ia.w;
    gW[5].z+=.58*ia.w*cos(uInstPhase.y)-.45*ia.w*mp; gW[5].w*=1.+.28*ia.w;
    gFocus=1.5*deep*(.94+.12*sat(uFlow))*(1.+.32*pu.x)*(1.+.24*ia.y*(.65+.35*sin(uInstPhase.x))+.12*ia.x);

    // Camera: every receiver has its own place to stand.
    float zoom=clamp(uCam.z,1.05,5.2)/2.65, sway=.38, dist=2.6, elev=.78;
    vec3 target=vec3(0.);
    gTop=1.; gRef=1.;
    if(gScene==0){
        elev=mix(1.10,.74,smoothstep(.5,.7,deep));
        elev=mix(1.45,elev,smoothstep(.2,.4,deep));
    } else if(gScene==1){
        target=vec3(0.,.55,-.6); elev=.42; gTop=1.45;
    } else if(gScene==2){
        target=vec3(0.,.95+.55*gShaft,-1.2); elev=-.06-.16*gShaft; sway=.17; gTop=2.9; gRef=2.4;
    } else if(gScene==3){
        target=vec3(0.,.55,-.3); elev=-.95; dist=1.5; gTop=-1.; gRef=1.5;
        zoom=min(zoom,1.25);
    } else if(gScene==4){
        elev=.40; target=vec3(0.,0.,-.3);
    } else {
        elev=mix(1.42,1.02,gBasin); gRef=mix(1.,1.6,gBasin);
    }
    float yaw=sway*sin(uCam.x);
    elev=clamp(elev+.30*clamp(uCam.y-.05,-.8,.8),gScene==2 ? -.30 : (gScene==3 ? -1.40 : .22),
               gScene==2 ? .32 : (gScene==3 ? -.55 : 1.50));
    vec3 ro=target+dist*zoom*vec3(sin(yaw)*cos(elev),sin(elev),cos(yaw)*cos(elev));
    if(gScene==2) ro.y=max(ro.y,.22);
    if(gScene==3) ro.y=max(ro.y,-.92);
    vec3 fwd=unit(target-ro), side=unit(cross(fwd,vec3(0.,1.,0.))), up=cross(side,fwd);
    float aspC=uSize.x/max(uSize.y,1.), portC=portrait(), zoomC=clamp(uCam4DExtra.z,.6,1.6);
    vec2 p=screenP()*portC*zoomC;
    vec3 rd=unit(fwd*1.55+side*p.x+up*p.y);
    float pa=2.*portC/(1.55*max(uSize.y,1.));
    gCRiftPow=clamp(uRift.w,0.,1.5);
    gCRiftShock=max(uRiftMeta.z,0.);
    gCRiftXZ=target.xz;
    vec2 rClickP=vec2(0.);
    float rDistP=9., rRingP=0., rCoreP=0.;
    if(gCRiftPow>.001){
        gDisp=min(gDisp+.85*gCRiftPow,2.2);
        rClickP=(uRift.xy-.5)*vec2(aspC,1.)*2.*portC*zoomC;
        vec3 rRd=unit(fwd*1.55+side*rClickP.x+up*rClickP.y);
        float yPlane=gScene==3?-.35:.35;
        if(abs(rRd.y)>.05){
            float tP=(yPlane-ro.y)/rRd.y;
            if(tP>0.&&tP<12.){
                vec2 hitXZ=(ro+rRd*tP).xz;
                float hl=length(hitXZ);
                gCRiftXZ=hl>3.8?hitXZ*(3.8/hl):hitXZ;
            }
        }
        rDistP=length(p-rClickP);
        rRingP=exp(-14.*(rDistP-gCRiftShock*portC)*(rDistP-gCRiftShock*portC));
        rCoreP=exp(-rDistP*rDistP/max(.06+.18*clamp(uRiftMeta.w,0.,1.25),.04));
    }

    vec2 lean=vec2(.30,.17);
    vec3 L=unit(vec3(lean.x,gScene==3 ? -1. : 1.,lean.y));
    vec3 sun=mix(vec3(1.),cAcc,.55), haze=cVoid+cSec*.085;
    float power=.45+.95*sat(uLight);

    const float FAR=13.;
    float t=gScene==3 ? .02 : .05, gain=gScene==5 ? .42 : .88;
    if((gScene==0||gScene>3)&&rd.y<-1.e-3) t=max(t,(.36-ro.y)/rd.y);
    for(int i=0;i<76;i++){
        float s=map(ro+rd*t);
        if(abs(s)<.0007*t+.0002||t>FAR) break;
        t+=s*gain;
    }
    // A grazing ray that ran out of steps is still beside its surface, so it counts as a hit.
    bool hit=t<=FAR;

    vec3 dark=haze, paper=cVoid;
    if(hit){
        vec3 pos=ro+rd*t, n=normalAt(pos,max(.0015,.6*pa*t));
        float ndv=clamp(-dot(n,rd),.15,1.), foot=pa*t/ndv;
        float depth=max(depthOf(pos),0.);
        vec2 sea=pos.xz+lean*depth;
        if(gCRiftPow>.001){
            vec2 dirP=(p-rClickP)/max(rDistP,1.e-4);
            sea+=dirP*(sin(22.*(rDistP-gCRiftShock*portC))*rRingP*.24*gCRiftPow);
        }

        // Focal strength grows with depth: each tread, rib and carved edge meets its own focus.
        float strength=min(gFocus*depth/gRef,1.4+.12*pu.x);
        vec3 C=caustic(sea,strength,min(.45*foot,.8*gCell));
        // Shallow water only gathers light. A touch of contrast lets those pools be seen.
        C=pow(max(C,vec3(1.e-4)),vec3(1.+1.3*(1.-smoothstep(.2,.4,deep))+.24*pu.x+.22*pu.w));

        float ndl=sat(dot(n,L)), sh=1.;
        if(gScene==1||gScene==2||gScene==3||gScene==5){
            float u=.03;
            for(int i=0;i<16;i++){
                float s=map(pos+n*.015+L*u);
                sh=min(sh,10.*s/u);
                u+=clamp(s,.035,.30);
                if(sh<.01||u>2.6) break;
            }
            sh=sat(sh);
        }

        float grain=vnoise(pos.xz*7.+pos.y*5.,31), broad=vnoise(pos.xz*1.7+pos.y,32);
        vec3 stone=mix(cPri,vec3(lum(cPri)),.22)*(.72+.22*grain+.26*broad);
        float tiled=gScene==0 ? smoothstep(.5,.7,deep) : 0.;
        vec2 g2=abs(fract(pos.xz/.30+.5)-.5)*.30;
        stone*=1.-.55*tiled*lineAA(min(g2.x,g2.y),.006,foot);
        if(gScene==2){
            vec2 slab=abs(fract(pos.xz/.85+.5)-.5)*.85;
            stone*=1.-.45*lineAA(min(slab.x,slab.y),.007,foot)*(1.-smoothstep(.01,.03,pos.y));
        }

        float sky=.5+.5*(gScene==3 ? -n.y : n.y);
        vec3 ambient=cSec*(.07+.13*sky)*(1.+.25*ib.y);
        vec3 glow=sun*C*ndl*sh*exp(-.28*depth)
            *(.42+.05*kick+.24*pu.x+.22*pu.y+.28*pu.w+.18*ia.y);
        dark=stone*(ambient+glow)*power*1.35;
        // Melody casts shimmering upper-nave focal rays tracking melodic pitch.
        float melElev=smoothstep(-.15,1.35,(gScene==3 ? -pos.y : pos.y)+.45+.55*mp);
        float melRay=(.5+.5*sin(3.2*sea.x-2.1*sea.y-1.35*uInstPhase.y+2.2*mp))*melElev*ia.w;
        dark+=mix(sun,cAcc,.40+.40*ib.z)*C*ndl*sh*(.28*melRay)*power;
        // Hihat and snare ignite sparkling refracted prism specks along sharp caustic cusps.
        float cPeak=max(C.r,max(C.g,C.b));
        float cusp=smoothstep(.75,1.95,cPeak)*exp(-14.*foot);
        float spPh=24.*sea.x+19.*sea.y+2.6*uInstPhase.w;
        float speck=cusp*(.5+.5*sin(spPh))*(.5+.5*cos(17.*sea.x-23.*sea.y-1.9*uInstPhase.w));
        vec3 prism=.5+.5*cos(TAU*(fract(.35*spPh/TAU)+vec3(0.,.333,.667)));
        dark+=mix(sun,prism,.68)*speck*(.55*ib.x+.72*ia.z)*sh*power;
        // Wet stone keeps a little of the sun as a bare sheen.
        float f1=1.-ndv;
        dark+=sun*C*sh*.018*(1.+2.*pu.y+1.5*pu.z+1.4*ia.z+1.2*ib.x)*(f1*f1)*power;
        float fog=1.-exp(-.20*max(t-1.4,0.));
        dark=mix(dark,haze,fog*(gScene==0||gScene==5 ? .5 : 1.));

        // White marble at noon: the net is drawn by leaving the sheet almost untouched.
        vec3 tone=1.-exp(-.85*C*(.35+.65*ndl*sh));
        float vein=abs(vnoise(pos.xz*2.3+1.6*vec2(broad,grain*.4),33)-.5);
        vein=(1.-smoothstep(0.,.035+foot,vein))*broad;
        // An accent presses more ink between the lines. The white itself never rises.
        paper=mix(mix(cPri,cVoid,.42-.26*sat(.6*pu.y+.5*pu.w+.25*pu.x+.35*ib.y+.25*ia.y)),cVoid*1.07,tone);
        paper=mix(paper,cSec,.20*vein)*(.94+.10*sat(uLight));
        if(gCRiftPow>.001){
            paper=mix(paper,mix(cPri,cSec,.45),.42*sat(rRingP*gCRiftPow));
        }
    }

    float shaftAmt=sat(gShaft+.52*ib.y*(1.-pol)+.85*gCRiftPow*(1.-pol));
    if(shaftAmt>.02){
        // Grand sunlit shafts: chords awaken cathedral beams while water bends their curtains.
        float acc=0., span=min(t,6.), jitter=h3(ivec3(ivec2(gl_FragCoord.xy),17)).x;
        for(int i=0;i<14;i++){
            float u=span*(float(i)+jitter)/14.;
            vec3 q=ro+rd*u;
            float depth=depthOf(q);
            vec2 g;
            vec3 h;
            water((q.xz+lean*max(depth,0.))*.62,g,h);
            float curtain=1.+.38*ib.y*(.5+.5*cos(1.6*q.x-uInstPhase.z))+.26*ia.w*(.5+.5*sin(2.4*q.y-1.3*uInstPhase.y+2.*mp));
            acc+=smoothstep(.10,1.35,h.x+h.z)*curtain*step(0.,depth)*exp(-.42*max(depth,0.)-.12*u);
        }
        vec3 shaftTint=mix(sun,mix(cSec,cAcc,.35*sat(ib.y+ia.w)),.35);
        dark+=shaftTint*acc/14.*span*shaftAmt*(.13+.03*kick+.17*pu.y+.19*pu.w+.22*ib.y+.14*ia.w)*power;
    }
    if(gCRiftPow>.001){
        float rayA=az(p-rClickP);
        float beam=.45+.55*cos(9.*rayA+max(uRift.z,0.)*2.6);
        dark+=mix(sun,cAcc,.42)*(rRingP*.85+rCoreP*beam*.72)*gCRiftPow*power*(1.-pol);
    }

    vec3 col=mix(min(max(dark,vec3(0.)),vec3(2.2)),paperCap(paper),pol);
    color=vec4(mix(col,paperCap(col),smoothstep(.05,.35,pol)),1.);
}
`;

// =========================================================================
// 3. KINTSUGI PLATE
// p0 form (0 plate, 1 bowl, 2 tile wall, 3 moon jar, 4 full frame)  p1 shards  p2 web to radial
// p3 seam width  p4 healing  p5 crazing  p6 shard tilt  p7 seam (0 single, 1 nested, 2 borrowed)
// =========================================================================
const KINTSUGI = PRELUDE + STUDIO + VORONOI + `
vec3 room(vec3 r,float soft,vec3 cool){
    float a=lampBox(r,unit(vec3(-.55,.62,.56)),unit(vec3(.75,.66,0.)),vec2(.30,.62),.06+soft);
    float b=lampBox(r,unit(vec3(.84,.10,.45)),vec3(0.,1.,0.),vec2(.10,1.10),.06+soft);
    float s=.5+.5*r.y;
    return vec3(1.)*a*5.5+mix(vec3(1.),cool,.4)*b*4.+mix(vec3(.7),cool,.5)*(.06+.26*s*s);
}

float ggx(float nh,float rough){
    float a=rough*rough, k=nh*nh*(a*a-1.)+1.;
    return a*a/(PI*max(k*k,1.e-5));
}

// Triangular lattice of brushed lines, the pattern on the shard from another service.
float lattice(vec2 q,float px){
    float k=0.;
    for(int i=0;i<3;i++){
        float a=float(i)*PI/3.+.26;
        float d=abs(fract(dot(q,vec2(cos(a),sin(a)))*8.)-.5)/8.;
        k=max(k,lineAA(d,.0065,px));
    }
    return k;
}

void main(){
    PALETTE
    int form=int(clamp(uVar0.x,0.,4.)+.5), seam=int(clamp(uVar1.w,0.,2.)+.5);
    float T=clockT(), kick=kickAmp(), pol=paperness(cVoid);
    vec4 pu=pulse(), ia=instA(), ib=instB();
    float shards=max(2.,uVar0.y),radial=sat(uVar0.z), wid=clamp(uVar0.w,.002,.08);
    float heal=sat(uVar1.x), craze=sat(uVar1.y), tilt=sat(uVar1.z);
    float aspK=uSize.x/max(uSize.y,1.), portK=portrait();
    vec2 p=screenP()*portK, sheet=card(p,0.);
    float rPowK=clamp(uRift.w,0.,1.5);
    float rShockK=max(uRiftMeta.z,0.)*portK;
    float rTearK=clamp(uRiftMeta.w,0.,1.25);
    float rSignK=mod(floor(uRiftMeta.x),2.)<.5?1.:-1.;
    vec2 rSheet=vec2(0.);
    float rDistK=9., rRingK=0., rCoreK=0., rCrackRay=0.;
    if(rPowK>.001){
        rSheet=card((uRift.xy-.5)*vec2(aspK,1.)*2.*portK,0.);
    }
    float foot=max(.5*(length(dFdx(sheet))+length(dFdy(sheet))),1.e-5);

    // Every form is analytic: a surface coordinate q, a frame, and the metric g = |dq/ds|.
    vec2 q=sheet;
    vec3 n=vec3(0.,0.,1.), e1=vec3(1.,0.,0.), e2=vec3(0.,1.,0.), rd=unit(vec3(sheet*.55,-1.7));
    mat3 M=mat3(1.);
    float g=1., cov=1., ao=1., lip=0., spx=foot, band=0.;
    if(form==0){
        float r=length(q);
        cov=fillAA(r-.98,spx);
        float rise=.50*smoothstep(.56,.68,r)*(1.-.75*smoothstep(.70,.80,r))-1.1*smoothstep(.93,.985,r);
        n=unit(vec3(-q/max(r,1.e-4)*rise,1.));
        ao=1.-.22*smoothstep(.50,.62,r)*(1.-smoothstep(.66,.78,r));
        band=lineAA(r-.86,.010,spx)+.6*lineAA(r-.895,.003,spx);
        lip=lineAA(r-.972,.008,spx);
    } else if(form==1||form==3){
        const float YR=.28;
        float D=cameraDistance()+.10;
        float base=form==1 ? (seam==1 ? 1.04 : .74) : .06;
        M=viewMatrix(.42*sin(uCam.x)+.10*sin(.17*T),clamp(.6*uCam.y+base,-.30,1.35));
        vec3 ro=M*vec3(0.,0.,D);
        rd=M*unit(vec3(p*.5,-1.));
        float b=dot(ro,rd), h2=max(dot(ro,ro)-b*b,0.), half0=sqrt(max(1.-h2,0.));
        spx=portrait()*D/max(uSize.y,1.);
        float rim=fillAA(sqrt(h2)-1.,spx), face=1.;
        vec3 pos=ro+rd*(-b-half0);
        if(form==1){
            float rr=1.e3;
            if(rd.y<-1.e-3) rr=length((ro+rd*((YR-ro.y)/rd.y)).xz);
            lip=lineAA(rr-.960,.017,1.5*spx);
            if(rr<.960){
                pos=ro+rd*(half0-b);
                face=-1.;
                ao=.36+.64*smoothstep(-1.,YR,pos.y);
            } else {
                cov=max(rim*fillAA(pos.y-YR,spx),lip);
                ao=.55+.45*smoothstep(-1.,.1,pos.y);
            }
        } else {
            cov=rim*fillAA(pos.y-.93,spx);
            lip=smoothstep(.885,.900,pos.y);
            ao=.62+.38*smoothstep(-1.,.2,pos.y);
        }
        // Stereographic chart. It is conformal, so a crack keeps its width round the sphere.
        vec3 s=unit(pos), l=form==1 ? s : vec3(s.x,-s.z,s.y);
        q=l.xz/max(1.-l.y,.02);
        float S=1.+dot(q,q);
        e1=vec3(S-2.*q.x*q.x,2.*q.x,-2.*q.x*q.y)/S;
        e2=vec3(-2.*q.x*q.y,2.*q.y,S-2.*q.y*q.y)/S;
        if(form==3){ e1=vec3(e1.x,e1.z,-e1.y); e2=vec3(e2.x,e2.z,-e2.y); }
        n=s*face; g=.5*S;
        spx/=max(abs(dot(n,rd)),.25);
    }

    // Tiles of the chapel wall: grout, a pillowed edge and one glaze per tile.
    vec2 cell=vec2(0.), tile=vec2(0.);
    float grout=0.;
    vec3 ht=vec3(.5);
    if(form==2){
        cell=floor(q/.46+.5); tile=q-cell*.46;
        ht=h3(ivec3(ivec2(cell),61));
        vec2 u=.23-abs(tile);
        grout=fillAA(min(u.x,u.y)-.006,spx);
        vec2 bend=sign(tile)*(1.-smoothstep(vec2(0.),vec2(.045),u));
        n=unit(vec3(bend*.42,1.));
    }
    if(form==4) n=unit(vec3((vec2(vnoise(q*1.3,41),vnoise(q*1.3,42))-.5)*.34,1.));

    // Impact warp: cells shrink towards the blow and stretch along its rays.
    vec2 blow=form==0 ? vec2(.20,.14) : (form==1 ? vec2(.15,-.25) : (form==3 ? vec2(-.18,.20) : vec2(.35,-.20)));
    float beta=.72*radial, F=sqrt(shards/PI)*(form==1||form==3 ? 1.5 : 1.);
    if(rPowK>.001){
        blow=mix(blow,rSheet,sat(.85*rPowK*(.45+.55*rTearK)));
        beta=min(beta+.42*rPowK,.92);
        vec2 dK=q-rSheet;
        rDistK=length(dK);
        rRingK=exp(-14.*(rDistK-rShockK)*(rDistK-rShockK));
        rCoreK=exp(-rDistK*rDistK/max(.04+.16*rTearK,.04));
        // Radiating molten-gold reality fracture rays expanding from click impact point.
        float angK=az(dK);
        float jag=.08*sin(17.*rDistK+uRiftMeta.x)+.04*cos(31.*rDistK-uRiftMeta.x*.7);
        float nRay=7.+2.*mod(floor(uRiftMeta.x),4.);
        float spoke=abs(sin(nRay*.5*(angK+jag*rSignK)));
        float reachK=1.-smoothstep(max(rShockK-.06,0.),rShockK+.28,rDistK);
        rCrackRay=lineAA(spoke*max(rDistK,.05),.010+.014*rTearK,spx)*reachK*smoothstep(.008,.045,rDistK);
    }
    vec2 v=q-blow;
    float r2=dot(v,v)+.0064, a0=F*pow(r2,-.5*beta);
    vec2 x0=v*a0+(vec2(vnoise(q*2.6,51),vnoise(q*2.6,52))-.5)*.16;
    mat2 J0=g*a0*(mat2(1.)-beta*mat2(v.x*v.x,v.x*v.y,v.x*v.y,v.y*v.y)/r2);

    float swell=.5+.5*sin(3.1*q.x+2.3*q.y-.55*T);
    float fill=sat(heal+.10*(swell-.5)*(.6+.8*sat(uFlow)));
    float joined=smoothstep(.15,.45,heal);
    // Bass and bassline let gap and gold breathe together, so the metal keeps filling its crack.
    float bassSeam=1.+.28*pu.x+.18*ia.y*(.65+.35*sin(uInstPhase.x))+.10*ia.x;
    float gap=wid*(1.+.6*(1.-heal))*bassSeam;
    float gold=wid*mix(.30,1.12,fill)*(1.+.20*(swell-.5))*bassSeam*(1.+.95*rRingK*rPowK+.45*rCoreK*rPowK);

    ivec2 id0=ivec2(0);
    vec2 dir0=vec2(1.,0.), dirG=vec2(1.,0.);
    float d0=1.e3, edge20=1.e3, G=0., rise=0., hair=0.;
    for(int lvl=0;lvl<3;lvl++){
        if(lvl==1&&seam!=1) continue;
        if(lvl==2&&craze<.01) continue;
        vec2 x=x0;
        mat2 J=J0;
        if(lvl==1){ x=x0*3.1+vec2(id0)*5.37; J=J0*3.1; }
        if(lvl==2){ float f=form==1||form==3 ? 15. : 11.; x=q*f; J=mat2(g*f); }
        ivec2 id;
        vec2 site, dir;
        float e, e2;
        voronoi(x,J,.86,11+13*lvl,id,site,e,e2,dir);
        if(lvl==0){
            id0=id; d0=e; edge20=e2; dir0=dir; dirG=dir;
            G=fillAA(e-gold,spx)*joined;
            rise=sat(e/max(gold,1.e-5));
        } else if(lvl==1){
            // Fractures inside a fracture. Some shards stayed whole.
            float w=gold*.42, k=fillAA(e-w,spx)*joined*step(h3(ivec3(id0,23)).x,.68);
            if(k>G){ G=k; dirG=dir; rise=sat(e/max(w,1.e-5)); edge20=min(edge20,e2); }
        } else hair=lineAA(e,.0010,spx)*craze;
    }

    // Each shard sits a little differently in the light.
    vec3 hs=h3(ivec3(id0,12));
    vec2 lean=(hs.xy-.5)*.72*tilt*(1.+.10*sin(.4*T+TAU*hs.z)+.40*pu.x+.22*ia.y*sin(uInstPhase.x+TAU*hs.z));
    vec3 ns=unit(n+e1*lean.x+e2*lean.y);
    float open=fillAA(d0-gap,spx)*(1.-G);

    // Glaze.
    float mottle=vnoise(q*3.1,43)*.6+vnoise(q*9.,44)*.4;
    vec3 alb=mix(cPri,cSec,.10+.24*mottle)*(.90+.22*hs.z);
    alb=mix(alb,cSec,sat(band)*.75);
    bool borrowed=seam==2&&(form==2 ? ht.x<.26 : (id0.x==-2&&id0.y==-1));
    if(form==2){
        alb=mix(cPri,cSec,smoothstep(.30,.75,ht.y))*(.80+.40*ht.z)*(.86+.24*mottle);
        vec2 u=abs(tile);
        float oct=max(max(u.x,u.y),(u.x+u.y)*.7071068), sq=(u.x+u.y)*.7071068;
        float mark=max(lineAA(oct-.165,.004,spx),lineAA(sq-.105,.003,spx));
        alb*=1.-.42*mark*(borrowed ? 0. : 1.);
    }
    if(borrowed){
        vec3 pale=mix(cSec,vec3(lum(cSec)),.35)*1.10+.05;
        alb=mix(pale,cPri*.55,lattice(rot(.4)*q,spx));
    }
    alb=mix(alb,mix(cVoid,cVoid*mix(vec3(1.),cSec/max(lum(cSec),.05),.25),hs.z*.5),pol*.92);
    alb*=1.-(.50+.24*pu.z)*hair;
    alb=mix(alb,cVoid*.6+cPri*.05,grout*(1.-pol));

    // Light in view space, brought to the object.
    vec3 Lv=unit(vec3(-.50+.22*sin(.21*T),.62,.64)), L=M*Lv, H=unit(L-rd);
    float power=.45+.95*sat(uLight), diff=sat(dot(ns,L)*.85+.15), ndv=sat(-dot(ns,rd));
    vec3 col=alb*mix(.15+.80*diff,.66+.38*diff,pol)*mix(ao,1.,.5*pol)*mix(power,1.,pol);
    vec3 rv=reflect(rd,ns)*M;
    float fres=.045+.955*pow(1.-ndv,5.);
    vec3 sheen=room(rv,.05,cSec)*fres*(1.-.35*hair)*ao*(1.+.85*pu.z+.30*pu.w+.48*ib.y);
    sheen+=vec3(1.)*ggx(sat(dot(ns,H)),.42)*.030*(1.+2.2*pu.z+1.2*pu.y+1.4*ib.x);
    col+=sheen*power*mix(1.,.10,pol);
    // The craquelure itself picks up the air, as if light ran through the glaze.
    col+=mix(cSec,cAcc,.35)*hair*ao*(.16*pu.z+.10*pu.w+.28*ib.x+.18*ib.y)*power*(1.-pol);

    // The broken edge: glaze thins beside the seam and shows a dark lip.
    float inner=max(gold*joined,gap);
    col*=1.-.55*exp(-max(d0-inner,0.)/(.55*wid+spx))*mix(1.,.45,pol);
    // Chords and bassline warm the deep urushi lacquer & ceramic sub-glaze depth beside the seam.
    float urushi=exp(-max(d0-inner,0.)/(4.2*wid+spx));
    col+=mix(cSec,cAcc,.38)*urushi*(.22*ib.y*(.65+.35*sin(uInstPhase.z))+.20*ia.y*(.65+.35*cos(uInstPhase.x)))*power*(1.-pol)*(1.-open);

    // Melody travels as molten gold from the impact blow; hihat sparkles fine gold-dust micro-fissures.
    float rBlow=length(v), aBlow=az(v);
    float melRiver=.5+.5*sin((5.2+3.4*(ib.z-.45))*rBlow-1.65*uInstPhase.y+2.*aBlow);
    melRiver*=melRiver;

    // An open crack lets the light of the room behind it through.
    float leak=1.-joined;
    vec3 behind=cVoid*.4+cAcc*leak*(.95+.35*sin(.5*T+2.*q.x)+.25*kick+.75*pu.x+.60*pu.w+.55*ia.y+.85*ia.w*melRiver)*power;
    col+=cAcc*leak*.20*exp(-d0/(2.6*wid))*power*(1.+1.6*pu.x+pu.w+.9*ia.y);
    col=mix(col,behind,open);

    // Molten metal: a convex meniscus that swells and settles along the fracture.
    vec3 metal=cAcc/max(max(cAcc.r,cAcc.g),max(cAcc.b,.05));
    vec3 melGold=mix(metal*vec3(1.15,.74,.36),mix(metal,vec3(1.,.96,.84),.52),sat(ib.z));
    // Hihat ignites fine maki-e gold-dust micro-fissure sparkle along craquelure and seam borders.
    float dustZone=sat(hair*1.4+exp(-max(d0-inner,0.)/(2.2*wid+2.*spx))*(1.-G));
    float dustN=vnoise(q*52.,48);
    float dustSpark=dustZone*smoothstep(.66,.90,dustN)*(.5+.5*sin(34.*q.x-29.*q.y+2.6*uInstPhase.w+6.*dustN))*exp(-16.*spx)*ib.x;
    col+=mix(metal,vec3(1.,.92,.70),.35)*dustSpark*1.15*power*(1.-.65*pol);
    // Snare flashes newly burnished gold leaf right at 3-way fracture junctions.
    float junc=exp(-max(d0,edge20)/(2.4*wid+1.5*spx));
    col+=metal*junc*.36*ia.z*power*(1.-pol)*(1.-open);
    // Heat spills onto the glaze beside a mended seam. On paper it only tints the sheet.
    float spill=exp(-max(d0-gold,0.)/(3.2*wid+spx))*joined*(.10*pu.x+.34*pu.y+.38*pu.w+.28*ia.w*melRiver);
    col+=metal*spill*.62*power*(1.-pol)*(1.-open);
    col*=mix(vec3(1.),metal,sat(1.1*spill)*pol);
    float bead=vnoise(q*26.,45)-.5;
    vec2 roll=dirG*rise*1.35+bead*.16*vec2(-dirG.y,dirG.x);
    vec3 ng=unit(n-e1*roll.x-e2*roll.y);
    vec3 rg=reflect(rd,ng)*M;
    float travel=.5+.5*sin(2.2*q.x-1.7*q.y+.62*T);
    vec3 lit=metal*(room(rg,.10,cAcc)*.62+.13+.30*sat(dot(ng,L)));
    lit+=metal*ggx(sat(dot(ng,H)),.40)*(.16+.30*travel*travel+.15*kick+.40*pu.y+.45*ia.z);
    // Incandescence sits in the heart of the seam and flows with melody; snare flashes crack junctions.
    lit*=1.+.45*pu.y+.40*pu.w+.24*ib.y;
    lit+=mix(metal,vec3(1.,.66,.34),.25)*(1.-.75*rise*rise)*(.40+.60*travel)*(.62*pu.y+.80*pu.w);
    lit+=melGold*(1.-.72*rise*rise)*melRiver*(.95*ia.w);
    lit+=mix(metal,vec3(1.),.48)*junc*(1.15*ia.z+.28*ib.x);
    if(rPowK>.001){
        lit+=mix(metal,vec3(1.,.88,.52),.42)*(1.35*rRingK+.72*rCoreK)*rPowK;
    }
    lit*=mix(power,1.,pol)*mix(1.,ao,.5);
    lit=mix(lit,lit*.62/(.35+lum(lit)),pol);
    col=mix(col,lit,G);
    if(rPowK>.001){
        vec3 rayGold=mix(metal,vec3(1.,.84,.48),.38*(1.-pol))*mix(1.35,.68,pol);
        col=mix(col,rayGold,sat((rCrackRay*.92+rRingK*.32)*rPowK));
        col+=metal*(rCrackRay*.65+rRingK*.48)*rPowK*power*(1.-pol);
    }

    // Rims: bare clay, or metal where the bowl was mended there too.
    float bare=form==1||form==3||form==0 ? sat(lip) : 0.;
    col=mix(col,mix(alb*.45,metal*(.16+.5*sat(dot(n,L))),.45)*power,bare*.75);

    float halo=exp(-1.1*dot(p,p));
    vec3 back=cVoid*(.60+.40*halo)+cSec*.022*halo;
    col=mix(back,min(max(col,vec3(0.)),vec3(2.2)),cov);
    color=vec4(mix(col,paperCap(col),smoothstep(.05,.35,pol)),1.);
}
`;

// =========================================================================
// 4. POLARISCOPE
// p0 specimen (0 grains, 1 spherulites, 2 loaded disc, 3 twins, 4 conoscope, 5 cellophane, 6 ferns)
// p1 count  p2 orders  p3 wedge  p4 crossed to parallel  p5 zoning  p6 grain border
// p7 lamellae, optic axes, strips or load points
// =========================================================================
const POLARIS = PRELUDE + VORONOI + `
// Six wavelengths in micrometres. Weights: CIE 1931 observer to linear sRGB, white to one.
const float LAM[6] = float[6](.43,.47,.51,.55,.60,.65);
const vec3 WGT[6] = vec3[6](
    vec3( .0904,-.0849, .5573), vec3(-.0636, .0151, .5103), vec3(-.3517, .4078, .0245),
    vec3(-.0553, .6270,-.0640), vec3(1.0575, .0670,-.0259), vec3( .3227,-.0321,-.0023));

// Mean of sin^2(PI*path/lambda) over the pixel and over the width of each wavelength band.
// Orders too fine to resolve settle on their average, exactly as they do under a real lamp.
vec3 retard(float path,float spread){
    vec3 s=vec3(0.);
    for(int i=0;i<6;i++){
        float k=TAU/LAM[i], u=k*spread*.35, w=path*.012*k/LAM[i];
        s+=WGT[i]*(.5-.5*cos(k*path)*exp(-min(.5*(u*u+w*w),30.)));
    }
    return s;
}
float brush(float theta,float phi){ float s=sin(2.*(theta-phi)); return s*s; }

// One retarder in a Jones product, for three wavelengths at once. t is half the phase delay,
// x is (cos 2a, sin 2a) of its axis. r and i are the real and imaginary field.
void retarder(vec3 t,vec2 x,inout vec3 rx,inout vec3 ry,inout vec3 ix,inout vec3 iy){
    vec3 c=cos(t), s=sin(t);
    vec3 ax=x.x*rx+x.y*ry, ay=x.y*rx-x.x*ry;
    vec3 bx=x.x*ix+x.y*iy, by=x.y*ix-x.x*iy;
    rx=c*rx-s*bx; ry=c*ry-s*by;
    ix=c*ix+s*ax; iy=c*iy+s*ay;
}

void main(){
    PALETTE
    int spec=int(clamp(uVar0.x,0.,6.)+.5);
    float T=clockT(), kick=kickAmp(), pol=paperness(cVoid);
    float count=max(1.,uVar0.y), orders=max(.1,uVar0.z)*(.94+.12*sat(uDensity)), wedge=uVar0.w;
    vec4 pu=pulse(), ia=instA(), ib=instB();
    // Bass and air squeeze the specimen. The gain in orders is capped at about half a turn of
    // colour, so a thick slice sweeps through its hues and never strobes.
    orders+=min(.24*orders,.42)*pu.x+min(.14*orders,.24)*pu.z;
    float parallelMix=sat(uVar1.x), zone=sat(uVar1.y), border=sat(uVar1.z);
    float extra=floor(uVar1.w+.5);
    float aspPol=uSize.x/max(uSize.y,1.), portPol=portrait();
    vec2 p=screenP()*portPol, q=card(p,0.);
    float px=max(.5*(length(dFdx(q))+length(dFdy(q))),1.e-5);
    float rPowPol=clamp(uRift.w,0.,1.5);
    float rShockPol=max(uRiftMeta.z,0.)*portPol;
    float rTearPol=clamp(uRiftMeta.w,0.,1.25);
    vec2 rQPol=vec2(0.), rVPol=vec2(1.,0.);
    float rStress=0., rRingPol=0.;
    if(rPowPol>.001){
        rQPol=card((uRift.xy-.5)*vec2(aspPol,1.)*2.*portPol,0.);
        rVPol=q-rQPol;
        float rRPol=sqrt(dot(rVPol,rVPol)+.004);
        rRingPol=exp(-11.*(rRPol-rShockPol)*(rRPol-rShockPol));
        float rCorePol=exp(-rRPol*rRPol/max(.05+.22*rTearPol,.04));
        rStress=rPowPol*(2.4*rRingPol+1.4*rCorePol+.42*sin(20.*(rRPol-rShockPol))*exp(-2.8*(rRPol-rShockPol)*(rRPol-rShockPol)));
    }

    // The analyser turns slowly; snare and chords twitch the crystal extinction axis cleanly.
    float phi=mod(.11*T,TAU)+.22*sin(uCam.w)+.05*uNeural.x+.15*ia.z+.08*ib.y*sin(uInstPhase.z);
    const float WAVE=.55;
    vec2 sb=vec2(cos(.5*uInstPhase.x),sin(.5*uInstPhase.x));
    float macroStress=WAVE*(.22*ia.y+.10*ia.x)*min(orders,3.5)*(.5+.5*sin(1.8*(q.x*sb.x+q.y*sb.y)-uInstPhase.x));
    float melIso=WAVE*ia.w*(.55*(ib.z-.45)+.34*sin(2.4*length(q)-1.35*uInstPhase.y+2.0*(ib.z-.45)));
    float chordHarm=WAVE*.20*ib.y*sin(2.8*q.x-2.4*q.y+uInstPhase.z);
    float axProj=q.x*cos(phi)+q.y*sin(phi);
    float axisShim=WAVE*exp(-16.*px)*(.085*ib.x*sin(26.*axProj+2.5*uInstPhase.w)+.095*ia.z*cos(18.*axProj));
    float path=0., spread=0., amp=0., shade=1., field=1., extraInk=0.;
    vec3 light=vec3(0.);
    bool jones=false, round0=false;

    if(spec==0||spec==1||spec==3||spec==6){
        float F=sqrt(count/PI);
        vec2 stretch=spec==3 ? vec2(.72,1.40) : vec2(1.);
        vec2 y=q;
        if(spec==3) y=rot(.5)*q;
        if(spec==6) y+=(vec2(vnoise(q*2.2,81),vnoise(q*2.2,82))-.5)*.13;
        ivec2 id;
        vec2 site, dir;
        float edge, edge2;
        voronoi(y*F*stretch,mat2(F*stretch.x,0.,0.,F*stretch.y),.90,5+spec,id,site,edge,edge2,dir);
        vec3 h=h3(ivec3(id,9+spec));
        vec2 lv=y-site/(F*stretch);
        float r=length(lv), ord=WAVE*orders;
        if(spec==0){
            // Grains: one axis and one thickness each, wedged, zoned, slightly strained.
            float th=h.x*PI+.45*wedge*(vnoise(q*1.8,83)-.5)*(.6+.8*sat(uFlow));
            float slope=1.6*wedge;
            path=ord*(.35+1.10*h.y)*(1.+slope*dot(lv,vec2(cos(TAU*h.z),sin(TAU*h.z))));
            path*=1.+.45*zone*sin(42.*edge);
            spread=ord*px*(1.45*slope+18.*zone);
            float thin=smoothstep(0.,.015+.09*border,edge);
            path*=mix(1.,thin,.85*border);
            spread+=ord*px*border*(1.-thin)*10.;
            amp=brush(th,phi);
            shade=1.-.85*border*lineAA(edge,.0022+.002*border,px);
            round0=pol<.5;
        } else if(spec==1){
            // Spherulites: fibres radiate from each nucleus, so every one carries a dark cross.
            vec2 ray=lv/max(r,1.e-4);
            float th=az(lv)+.22*(vnoise(ray*8.+r*F*2.,84)-.5)*(.6+.8*sat(uFlow));
            float rr=r*F;
            path=ord*(.50+wedge*1.9*rr+.10*sin(TAU*5.*rr))*(.85+.30*h.y);
            spread=ord*px*F*(1.9*wedge+3.2);
            amp=brush(th,phi)*smoothstep(0.,.012,r);
            shade=1.-(.45+.5*border)*lineAA(edge,.0030,px);
        } else if(spec==3){
            float th=h.x*PI;
            if(h.z<.62){
                // Plagioclase: grey first order colours, cut into polysynthetic twins.
                float cs=cos(PI*h.y*3.), sn=sin(PI*h.y*3.), rate=2.1*max(extra,1.);
                float u=dot(lv,vec2(cs,sn))*rate+7.*h.z;
                u+=.32*sin(1.7*u+9.*h.x);
                float duty=.17+.17*h.y;
                float m=sat(.5+(abs(fract(u)-.5)-duty)/max(px*rate*1.6,1.e-4));
                path=ord*(.42+.34*h.y);
                path*=1.+zone*.55*sin(24.*edge+4.*h.x);
                spread=ord*px*zone*6.;
                amp=mix(brush(th,phi),brush(th+.50,phi),m);
            } else {
                // Olivine and pyroxene: vivid second order, with a few cleavage cracks.
                path=ord*(1.25+1.35*h.y)*(1.+.30*wedge*dot(lv,vec2(1.,.6)));
                spread=ord*px*wedge*.6;
                amp=brush(th,phi);
                float u=dot(lv,vec2(cos(th),sin(th)))*7.+.8*vnoise(q*5.,85);
                shade*=1.-.55*lineAA((abs(fract(u)-.5))/7.,.0016,px);
            }
            float thin=smoothstep(0.,.05*border+.002,edge);
            path*=mix(1.,thin,.6*border);
            shade*=1.-.92*border*lineAA(edge,.0042,px);
        } else {
            // Fern crystals: arms from a nucleus, barbs that lean outwards on both sides.
            float arms=7., w=TAU/arms, off=TAU*h.x, a=az(lv)+off;
            float k=floor(a/w+.5), la=a-k*w, axis=k*w-off;
            float along=r*cos(la), across=r*sin(la), wide=abs(across);
            float freq=F*7.5*max(extra,1.)/3.*2.2;
            float b=(along-.85*wide)*freq+.35*vnoise(q*7.,86);
            float fade=exp(-pow(px*freq*2.,2.));
            float barb=.5+.5*cos(TAU*b)*fade;
            float ring=.5+.5*cos(TAU*(r*F*4.6+.25*vnoise(q*3.,87)));
            path=ord*(.30+.45*wedge*r*F)*mix(1.,.45+1.05*ring,zone)*(.72+.40*barb);
            spread=ord*px*(zone*F*9.+freq*.8*wedge);
            amp=brush(axis+.78*clamp(across/.018,-1.,1.),phi);
            shade=mix(1.,.16+.84*smoothstep(.12,.62,barb),smoothstep(0.,.07,wide));
            shade*=1.-(.4+.5*border)*lineAA(edge,.0035,px);
            extraInk=lineAA(across,.0022,px)*.20;
        }
        float grainShim=lineAA(edge,.0022,px)*(.28*ia.z+.24*ib.x*(.5+.5*sin(20.*axProj+2.5*uInstPhase.w)))
            +exp(-max(edge,edge2)/(.018+2.*px))*.42*ia.z;
        light+=mix(cSec,cAcc,.55)*grainShim*power;
    } else if(spec==2){
        // Photoelastic disc: one closed radial stress field per load point.
        const float R=.90;
        float n=clamp(extra,2.,4.), A=0., B=0., close0=1.e3;
        int points=int(n+.5), pairs=max(points/2,1);
        for(int i=0;i<4;i++){
            if(i>=points) break;
            float a=PI*.5+.16*sin(.23*T)+float(i)*TAU/n;
            float load=1.+.12*sin(.37*T+2.1*float(i%pairs))+.34*ia.y*sin(uInstPhase.x+2.1*float(i%pairs))+.16*ia.x;
            vec2 e=vec2(cos(a),sin(a)), v=q-e*R;
            float rr=max(dot(v,v),1.2e-3);
            float k=-load*dot(v,e)/(rr*rr);
            A+=k*(v.x*v.x-v.y*v.y); B+=k*2.*v.x*v.y;
            close0=min(close0,rr);
            // A small steel jaw shows where the force enters.
            float out0=dot(q,e)-R, wide=abs(dot(q,vec2(-e.y,e.x)));
            float jaw=max(wide-.05-.55*max(out0,0.),abs(out0-.066)-.060);
            extraInk=max(extraInk,fillAA(jaw,px));
        }
        path=min(WAVE*orders*.25*R*sqrt(A*A+B*B),14.);
        spread=min(path*2.*px*inversesqrt(close0),4.);
        path+=WAVE*wedge*(q.x+1.);
        amp=brush(.5*az(vec2(A,B)),phi);
        field=fillAA(length(q)-R,px);
        extraInk*=1.-field;
        shade=1.-.35*smoothstep(R-.03,R,length(q));
        light+=cSec*.30*lineAA(length(q)-R,.0030,px);
    } else if(spec==4){
        // Convergent light. Rings follow the product of the distances to both optic axes,
        // the dark brushes follow their mean angle. One axis is the case m = 0.
        float m=extra>1.5 ? .92*zone*(1.+.06*sin(.29*T)+.14*ia.y*sin(uInstPhase.x)) : 0.;
        vec2 u=q-vec2(m,0.), v=q+vec2(m,0.);
        float ru=length(u), rv=length(v);
        path=WAVE*(orders*ru*rv/.81+.9*wedge*sin(.23*T));
        spread=WAVE*orders*(ru+rv)/.81*px;
        amp=brush(.5*(az(u)+az(v)),phi);
        round0=true;
        shade=1.-.35*dot(q,q);
    } else {
        // Cellophane: colourless strips, stacked. Each is a retarder in a Jones product.
        jones=true;
        int strips=int(clamp(extra,1.,8.)+.5);
        vec3 k1=PI/vec3(.43,.47,.51), k2=PI/vec3(.55,.60,.65);
        vec3 rx1=vec3(1.), ry1=vec3(0.), ix1=vec3(0.), iy1=vec3(0.);
        vec3 rx2=vec3(1.), ry2=vec3(0.), ix2=vec3(0.), iy2=vec3(0.);
        for(int i=0;i<8;i++){
            if(i>=strips) break;
            vec3 h=h3(ivec3(i,77,3));
            float a=float(i)*2.399963+mod(.055*T*(h.x-.5),TAU);
            vec2 e=vec2(cos(a),sin(a));
            float across=dot(q,vec2(-e.y,e.x))-(h.y-.5)*1.05;
            float w=.13+.17*h.z;
            float on=fillAA(abs(across)-w,px);
            float crease=1.+.30*zone*sin(9.*dot(q,e)+6.*h.x)*sin(4.*across/w);
            float delay=on*(WAVE*orders*(.38+.50*h.x)*crease+.35*macroStress+.45*melIso+.45*chordHarm+.65*axisShim+.45*rStress);
            vec2 fast=vec2(cos(2.*(a-phi)),sin(2.*(a-phi)));
            retarder(k1*delay,fast,rx1,ry1,ix1,iy1);
            retarder(k2*delay,fast,rx2,ry2,ix2,iy2);
            extraInk+=on*lineAA(abs(across)-w+.002,.0012,px)*.10;
        }
        // What leaves the analyser is the component that was not there before the first strip.
        vec3 o1=ry1*ry1+iy1*iy1, o2=ry2*ry2+iy2*iy2;
        light=WGT[0]*o1.x+WGT[1]*o1.y+WGT[2]*o1.z+WGT[3]*o2.x+WGT[4]*o2.y+WGT[5]*o2.z;
    }

    if(!jones){
        path+=macroStress+melIso+chordHarm+axisShim+rStress;
        spread+=WAVE*.035*ib.y+.075*rPowPol;
        if(rPowPol>.001) amp=mix(amp,brush(az(rVPol),phi),sat(rRingPol*rPowPol*.85));
    }
    // I = sin^2(2(theta-phi)) * sin^2(PI*path/lambda) between crossed filters,
    // and its complement when the filters stand parallel.
    vec3 crossed=jones ? light : amp*retard(path,spread);
    vec3 I=max(mix(crossed,1.-crossed,parallelMix),vec3(0.))*shade;
    float power=(.42+1.02*sat(uLight))*(1.+.48*pu.y+.45*pu.w);

    // The colour is physical. The palette only grades it, more so when one is chosen.
    float l=sat(lum(I));
    vec3 ramp=mix(mix(cSec*.8,cPri,smoothstep(.04,.42,l)),cAcc,smoothstep(.45,.95,l));
    vec3 graded=mix(I,ramp*l*1.7,.14+.34*blend);
    float grey=lum(graded);
    graded=max(mix(vec3(grey),graded,1.02+.22*sat(uResonance)+.30*pu.z+.30*pu.w+.28*ib.y),vec3(0.));

    // Round specimens sit in a rotating stage whose marks carry the analyser angle.
    float ring=length(q), stage=0., bright=0.;
    if(round0){
        field=fillAA(ring-.95,px);
        float a=az(q)-phi, w=TAU/72.;
        float tick=abs(mod(a+.5*w,w)-.5*w)*ring;
        float quarter=abs(mod(a+.25*PI,.5*PI)-.25*PI)*ring;
        float zoneOut=fillAA(1.010-ring,px);
        stage=lineAA(ring-.985,.0025,px)+.55*lineAA(tick,.0014,px)*zoneOut*fillAA(ring-1.030,px);
        bright=lineAA(quarter,.0035,px)*zoneOut*fillAA(ring-1.055,px);
    }

    float halo=exp(-.9*dot(p,p));
    vec3 back=cVoid*(.55+.45*halo);
    vec3 dark=cVoid*.35+graded*power*(1.12+.08*kick);
    if(!jones) dark+=light;
    if(spec==5||spec==6) dark+=cAcc*extraInk*power*(1.+1.6*pu.y+1.4*ia.z+1.1*ib.x);
    dark=mix(back,dark,field);
    float tickShim=1.+2.*pu.y+pu.w+1.6*ia.z+1.3*ib.x*(.5+.5*sin(18.*az(q)+2.4*uInstPhase.w));
    dark+=cSec*stage*.42*tickShim+cAcc*bright*.85*(1.+1.1*pu.y+.7*pu.w+1.2*ia.z+.9*ib.x);
    if(spec==2) dark+=mix(cSec,cAcc,.45)*extraInk*.34*power;

    // Parallel filters on white: the sheet is the lamp, the crystal only takes light away.
    // An accent makes it take more, and air lets its colour show. The sheet itself stays put.
    vec3 taken=max(mix(vec3(.85),I,1.+.30*pu.y+.30*pu.w),vec3(0.));
    vec3 paper=cVoid*min(mix(taken,graded/max(cVoid,vec3(.2)),.12+.16*pu.z),vec3(1.05));
    vec3 col=mix(min(dark,vec3(2.2)),paperCap(paper),pol);
    color=vec4(mix(col,paperCap(col),smoothstep(.05,.35,pol)),1.);
}
`;

// =========================================================================
// WORLDS
// =========================================================================
export const WORLDS = [
  {
    id: 'ferrofluid-crown',
    name: 'Ferrofluid Crown',
    short: 'Ferro',
    renderer: 'glsl',
    defaultWarp: 10,
    macroBias: [0.58, 0.36, 0.66, 0.60],
    paletteAffinity: { 'obsidian-gold': 0.8, 'dichroic-prism': 0.8, 'abyssal-cyan': 0.5 },
    variations: [
      V(0, 'black-crown', 'Black Crown', 'Liquid iron stands up where the field is strongest', [0, 144, 0.34, 2.2, 0.55, 0, 0.35, 0], [0.004, 0.005, 0.008], [0.34, 0.40, 0.52], [0.16, 0.24, 0.46], [1, 0.80, 0.46]),
      V(1, 'tide-of-needles', 'Tide of Needles', 'A slow wave crosses a shallow pool of spikes', [1, 9, 0.30, 2.6, 0.20, 0, 0.20, 3], [0.002, 0.006, 0.009], [0.22, 0.46, 0.54], [0.04, 0.34, 0.46], [0.80, 0.96, 1]),
      V(2, 'ring-reactor', 'Ring Reactor', 'Spikes roll around a ring that never closes its circuit', [2, 16, 0.22, 2.0, 0.30, 0.5, 0.45, 4], [0.006, 0.003, 0.009], [0.44, 0.30, 0.66], [0.60, 0.10, 0.34], [0.52, 0.86, 1]),
      V(3, 'two-magnets', 'Two Magnets', 'Two bodies reach for each other and stop just short', [4, 110, 0.38, 2.4, 0.80, 0, 0.25, 0], [0.007, 0.004, 0.003], [0.52, 0.42, 0.36], [0.58, 0.16, 0.06], [1, 0.70, 0.34]),
      V(4, 'slow-urchin', 'Slow Urchin', 'Few spines, very long, breathing one after another', [0, 55, 0.62, 1.4, 0, 0, 0.10, 2], [0.002, 0.003, 0.006], [0.44, 0.48, 0.56], [0.10, 0.14, 0.26], [0.94, 0.97, 1]),
      V(5, 'velvet-field', 'Velvet Field', 'So many small peaks that metal turns to cloth', [0, 420, 0.10, 1.2, 0.10, 0.3, 0.60, 6], [0.007, 0.002, 0.008], [0.52, 0.18, 0.48], [0.30, 0.05, 0.42], [1, 0.62, 0.78]),
      V(6, 'rising-column', 'Rising Column', 'Rows of spikes climb a pillar without arriving', [3, 14, 0.26, 2.1, 0.65, 1.2, 0.30, 2], [0.002, 0.007, 0.006], [0.26, 0.50, 0.44], [0.04, 0.34, 0.30], [0.86, 1, 0.80]),
      V(7, 'oil-halo', 'Oil Halo', 'Low domes under a thick skin of colour', [1, 6, 0.16, 1.1, 0.50, 0.8, 1, 5], [0.005, 0.004, 0.009], [0.40, 0.42, 0.60], [0.14, 0.44, 0.52], [1, 0.66, 0.90]),
      V(8, 'the-calm-between', 'The Calm Between', 'The magnet is almost off and the surface remembers', [0, 90, 0.03, 1, 0, 0, 0.80, 1], [0.003, 0.005, 0.008], [0.36, 0.44, 0.54], [0.20, 0.26, 0.44], [0.78, 0.90, 1]),
      V(9, 'iron-chrysanthemum', 'Iron Chrysanthemum', 'A flower with a steep black heart', [1, 13, 0.55, 3.2, 0.90, 0.35, 0.15, 0], [0.008, 0.003, 0.002], [0.56, 0.34, 0.22], [0.52, 0.07, 0.04], [1, 0.84, 0.54]),
    ],
    fragmentSource: FERRO,
  },
  {
    id: 'caustic-cathedral',
    name: 'Caustic Cathedral',
    short: 'Caustic',
    renderer: 'glsl',
    defaultWarp: 8,
    macroBias: [0.52, 0.46, 0.56, 0.70],
    paletteAffinity: { 'abyssal-cyan': 1.0, jalaseema: 0.7, 'dichroic-prism': 0.6 },
    variations: [
      V(0, 'sunken-nave', 'Sunken Nave', 'Light climbs the columns of a church under water', [2, 5, 0.55, 0.20, 0.35, 0.018, 1.0, 0.35], [0.002, 0.012, 0.020], [0.42, 0.58, 0.56], [0.03, 0.30, 0.42], [1, 0.90, 0.66]),
      V(1, 'rose-of-water', 'Rose of Water', 'A carved window moves the focus from ridge to floor', [5, 5, 0.45, 0, 0.25, 0.014, 0.8, 0.10], [0.006, 0.008, 0.018], [0.56, 0.46, 0.50], [0.22, 0.16, 0.44], [1, 0.80, 0.70]),
      V(2, 'swimming-pool-proof', 'Swimming Pool Proof', 'The sharpest net the sun can draw on tiles', [0, 4, 0.70, 0, 0.15, 0.010, 1.1, 0], [0.002, 0.018, 0.028], [0.20, 0.62, 0.72], [0.02, 0.36, 0.52], [0.92, 1, 0.94]),
      V(3, 'long-swell', 'Long Swell', 'Parallel bands travel over rippled sand', [4, 3, 0.60, 0.90, 0.30, 0.016, 1.6, 0.15], [0.010, 0.012, 0.012], [0.66, 0.52, 0.32], [0.10, 0.30, 0.32], [1, 0.92, 0.68]),
      V(4, 'drowned-stair', 'Drowned Stair', 'Each step down finds another focus', [1, 5, 0.80, 0.35, 0.40, 0.020, 0.9, 0.25], [0.003, 0.010, 0.014], [0.46, 0.54, 0.46], [0.05, 0.28, 0.26], [0.96, 1, 0.76]),
      V(5, 'prism-baptistery', 'Prism Baptistery', 'Past the focus, where white comes apart', [5, 4, 0.95, 0.10, 1, 0.012, 1.2, 0.05], [0.005, 0.005, 0.014], [0.60, 0.60, 0.64], [0.16, 0.18, 0.44], [1, 1, 1]),
      V(6, 'vault-at-low-tide', 'Vault at Low Tide', 'The water sends its light back up to the ribs', [3, 5, 0.40, 0.15, 0.20, 0.022, 0.7, 0.20], [0.010, 0.009, 0.008], [0.64, 0.50, 0.36], [0.16, 0.26, 0.28], [1, 0.84, 0.58]),
      V(7, 'blue-hour-shafts', 'Blue Hour Shafts', 'A soft sun leans through tall dark water', [2, 3, 0.30, 0.50, 0.10, 0.060, 1.8, 1], [0.002, 0.006, 0.022], [0.24, 0.34, 0.56], [0.04, 0.16, 0.52], [0.62, 0.80, 1]),
      V(8, 'before-focus', 'Before Focus', 'Only pools of brightness, nothing folded yet', [0, 6, 0.16, 0, 0.05, 0.030, 0.6, 0], [0.004, 0.012, 0.010], [0.34, 0.52, 0.40], [0.06, 0.26, 0.20], [0.94, 1, 0.72]),
      V(9, 'white-marble-noon', 'White Marble Noon', 'A fine net resting on white stone', [0, 6, 0.50, 0.25, 0.10, 0.012, 0.5, 0], [0.780, 0.770, 0.740], [0.250, 0.360, 0.420], [0.300, 0.320, 0.340], [0.80, 0.74, 0.60]),
    ],
    fragmentSource: CAUSTIC,
  },
  {
    id: 'kintsugi-plate',
    name: 'Kintsugi Plate',
    short: 'Kintsugi',
    renderer: 'glsl',
    defaultWarp: 6,
    macroBias: [0.48, 0.28, 0.50, 0.58],
    paletteAffinity: { 'obsidian-gold': 1.0, 'rothko-ochre': 0.7, jalaseema: 0.5 },
    variations: [
      V(0, 'first-mending', 'First Mending', 'One plate, a few quiet seams of gold', [0, 14, 0.35, 0.012, 0.85, 0.10, 0.15, 0], [0.008, 0.006, 0.005], [0.10, 0.17, 0.20], [0.42, 0.46, 0.42], [1, 0.66, 0.20]),
      V(1, 'spider-impact', 'Spider Impact', 'Every ray remembers the same blow', [0, 38, 0.90, 0.006, 0.70, 0, 0.08, 0], [0.006, 0.004, 0.004], [0.46, 0.10, 0.05], [0.18, 0.03, 0.02], [1, 0.70, 0.24]),
      V(2, 'celadon-memory', 'Celadon Memory', 'A deep bowl crazed like still ice', [1, 9, 0.20, 0.010, 0.95, 0.85, 0.10, 0], [0.004, 0.007, 0.006], [0.34, 0.50, 0.40], [0.16, 0.32, 0.27], [1, 0.74, 0.32]),
      V(3, 'borrowed-shard', 'Borrowed Shard', 'One piece came from another table', [0, 11, 0.30, 0.016, 0.90, 0.20, 0.12, 2], [0.005, 0.005, 0.009], [0.06, 0.09, 0.28], [0.66, 0.62, 0.52], [1, 0.68, 0.24]),
      V(4, 'moon-jar', 'Moon Jar', 'Seams travel round a pale full moon', [3, 16, 0.15, 0.009, 0.92, 0.30, 0.06, 0], [0.006, 0.007, 0.011], [0.60, 0.58, 0.53], [0.42, 0.44, 0.46], [1, 0.72, 0.30]),
      V(5, 'raku-night', 'Raku Night', 'Smoke black clay with branching fire', [1, 20, 0.45, 0.022, 0.60, 0.55, 0.35, 1], [0.005, 0.003, 0.002], [0.050, 0.040, 0.038], [0.17, 0.060, 0.030], [1, 0.52, 0.12]),
      V(6, 'everything-open', 'Everything Open', 'Not healed yet, and the light comes through', [0, 26, 0.60, 0.040, 0.05, 0, 0.90, 0], [0.004, 0.003, 0.004], [0.20, 0.16, 0.16], [0.30, 0.20, 0.18], [1, 0.44, 0.13]),
      V(7, 'veins-in-veins', 'Veins in Veins', 'Fractures that broke again inside themselves', [4, 8, 0.10, 0.030, 0.80, 0, 0.05, 1], [0.003, 0.006, 0.007], [0.025, 0.12, 0.13], [0.02, 0.055, 0.09], [1, 0.72, 0.28]),
      V(8, 'tile-chapel', 'Tile Chapel', 'A wall repaired with whatever was left', [2, 24, 0.50, 0.008, 0.88, 0.40, 0.20, 2], [0.006, 0.006, 0.008], [0.05, 0.24, 0.32], [0.56, 0.42, 0.24], [1, 0.76, 0.36]),
      V(9, 'white-on-white', 'White on White', 'Platinum resting in porcelain', [4, 12, 0.25, 0.005, 1, 0.15, 0.04, 0], [0.790, 0.780, 0.755], [0.70, 0.69, 0.66], [0.52, 0.55, 0.58], [0.74, 0.75, 0.77]),
    ],
    fragmentSource: KINTSUGI,
  },
  {
    id: 'polariscope',
    name: 'Polariscope',
    short: 'Polaris',
    renderer: 'glsl',
    defaultWarp: 5,
    macroBias: [0.60, 0.32, 0.62, 0.66],
    paletteAffinity: { 'dichroic-prism': 1.0, 'abyssal-cyan': 0.6, 'nocturnal-flora': 0.5 },
    variations: [
      V(0, 'ice-core', 'Ice Core', 'Glacier ice goes dark one grain at a time', [0, 26, 1.6, 0.35, 0, 0.10, 0.30, 0], [0.003, 0.005, 0.010], [0.22, 0.62, 0.86], [0.14, 0.26, 0.56], [0.96, 0.92, 0.78]),
      V(1, 'maltese-bloom', 'Maltese Bloom', 'A dark cross turns in every round crystal', [1, 9, 2.2, 0.50, 0, 0, 0.15, 0], [0.006, 0.003, 0.009], [0.86, 0.34, 0.58], [0.26, 0.20, 0.62], [1, 0.86, 0.42]),
      V(2, 'disc-under-load', 'Disc Under Load', 'Pressure becomes visible between two jaws', [2, 1, 6, 0, 0, 0, 0, 2], [0.004, 0.004, 0.007], [0.90, 0.46, 0.16], [0.16, 0.42, 0.52], [1, 0.90, 0.62]),
      V(3, 'moon-gabbro', 'Moon Gabbro', 'Striped twins in a stone from far away', [3, 18, 1.1, 0.15, 0, 0.40, 0.55, 6], [0.005, 0.005, 0.006], [0.56, 0.58, 0.62], [0.34, 0.30, 0.42], [0.94, 0.80, 0.46]),
      V(4, 'conoscope', 'Conoscope', 'Rings gather around a single optic axis', [4, 1, 5, 0.60, 0, 0, 0, 1], [0.003, 0.004, 0.009], [0.20, 0.72, 0.78], [0.44, 0.20, 0.64], [1, 0.88, 0.56]),
      V(5, 'biaxial-gaze', 'Biaxial Gaze', 'Two axes look back, joined by a figure eight', [4, 1, 7, 0.45, 0, 0.55, 0, 2], [0.007, 0.004, 0.005], [0.88, 0.38, 0.30], [0.12, 0.40, 0.50], [1, 0.92, 0.66]),
      V(6, 'cellophane-fugue', 'Cellophane Fugue', 'Seven colourless strips make every colour', [5, 7, 1, 0, 0, 0.25, 0, 7], [0.004, 0.004, 0.008], [0.94, 0.62, 0.18], [0.18, 0.34, 0.70], [0.96, 0.94, 0.90]),
      V(7, 'vitamin-fern', 'Vitamin Fern', 'Banded fronds dry outwards from a drop', [6, 6, 2.8, 0.70, 0, 0.65, 0.10, 3], [0.003, 0.007, 0.006], [0.30, 0.78, 0.46], [0.10, 0.34, 0.44], [1, 0.76, 0.34]),
      V(8, 'parallel-polars', 'Parallel Polars', 'The same crystals, told in what is missing', [0, 40, 1.2, 0.25, 1, 0.10, 0.45, 0], [0.790, 0.785, 0.765], [0.30, 0.46, 0.60], [0.56, 0.36, 0.46], [0.80, 0.66, 0.36]),
      V(9, 'four-pressures', 'Four Pressures', 'Four forces meet and the centre rests', [2, 1, 10, 0.10, 0.15, 0, 0, 4], [0.006, 0.003, 0.008], [0.70, 0.30, 0.82], [0.14, 0.44, 0.56], [1, 0.84, 0.54]),
    ],
    fragmentSource: POLARIS,
  },
];

export default WORLDS;
