// Ekatva | WebGL 2. Source specialization keeps unrelated fields out of ANGLE.
const uniforms = `
uniform vec2 uSize;
uniform float uTime, uMorph, uDensity, uFlow, uResonance, uLight;
uniform vec4 uCam, uCam4DExtra, uK0, uK1, uAudio, uPulse, uPointer, uPointerVel, uRift, uRiftMeta, uNeural, uPanini;
uniform vec3 uColVoid, uColPrimary, uColSecondary, uColAccent;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float sat(float x){ return clamp(x,0.,1.); }
`;

const varying = direction => `
${direction} vec3 ray;
flat ${direction} vec3 eye;
flat ${direction} vec4 operators;
flat ${direction} vec4 shape;
flat ${direction} vec4 angles;
flat ${direction} vec4 section;
flat ${direction} vec4 optics;
flat ${direction} vec4 emission;
flat ${direction} vec4 lean;
flat ${direction} vec4 ptrW;
flat ${direction} vec4 riftW;
`;

// Move per-frame trigonometry and the unnormalised camera ray out of
// the fragment loop. Unconsumed varyings disappear for the post passes.
export const vertexShader = `#version 300 es
precision highp float;
out vec2 uv;
${uniforms}
${varying('out')}
void main(){
    vec2 v = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
    uv = .5*v+.5;
    gl_Position = vec4(v, 0., 1.);
    float phase=.47*uTime+uPanini.z+.48*uNeural.z;
    float density=sat(uDensity+.11*uNeural.w+.08*uAudio.x);
    float flow=sat(uFlow+.22*uAudio.y+.06*uPulse.x);
    float resonance=sat(uResonance+.20*uAudio.y+.24*uPulse.z);
    float pressure=uK1.z*(uAudio.x+.30*uPulse.x)+.14*uPulse.x;
    float order=clamp(uPanini.x+uK1.w*(uAudio.z*5.+2.*uNeural.z+1.4*uPulse.z),3.,20.);
    float couplingMag=.25*dot(abs(uK0)+abs(uK1),vec4(1.));
    float stride=.985/(1.+.11*couplingMag+.20*flow+.08*abs(uK1.y));
    // Silky laminar camera scale: audio breathes smoothly instead of jerking back and forth.
    float scale=1.+.03*uCam4DExtra.w+.022*uAudio.x+.016*uPulse.w;
    float fov=(.62-.16*smoothstep(2.,4.2,uCam.z))*max(.25,uCam4DExtra.z);
    float side=max(1.,min(uSize.x,uSize.y));
    operators=vec4(stride,2.*fov/side,pressure,order);
    shape=vec4(phase,density,flow,resonance);
    // Rock the section smoothly through 4-space (never inject twitchy beat spikes into spatial axes!).
    angles=vec4(rot(.56*sin(uCam.w+.045*uAudio.x))[0],rot(.51*sin(uCam4DExtra.x+.04*uAudio.z))[0]);
    section=vec4(rot(.54*sin(uCam4DExtra.y+.035*uAudio.y))[0],.095*sin(phase*.47)+.14*uNeural.x+.07*uCam4DExtra.w,.018+.042*density+.018*pressure);
    optics=vec4(.65+.54*uK0.y+.45*uPulse.z,.04*phase+.28*uAudio.z+.35*uPulse.y,.42*uK1.x+.28*uPulse.x,.51*uLight*uLight+.30*uPulse.w);
    emission=vec4((.33+.86*resonance+.12*uAudio.w+.44*uPulse.y+.46*uPulse.z+.42*uPulse.w)*max(.06,1.+.88*uK0.w),.0028+.005*resonance+.0020*uPulse.y,
                  .37+1.02*uLight+.18*uPulse.z,.29+1.16*uLight+.34*uPulse.y+.34*uPulse.w);
    // Generous framing distance so 4D worlds float as museum sculptures and never jam into the lens.
    float dolly=max(uCam.z+.24,1.95)+.96*smoothstep(2.,4.2,uCam.z)-.32*(1.-smoothstep(1.3,3.6,uCam.z));
    eye=vec3(0.,0.,dolly/scale);
    ray=vec3(v*uSize*(fov/side),-1.);
    mat2 pitch=rot(-uCam.y), yaw=rot(uCam.x);
    eye.yz=pitch*eye.yz; ray.yz=pitch*ray.yz;
    eye.xz=yaw*eye.xz; ray.xz=yaw*ray.xz;
    // Project cursor UV into a 3D world-space focus point on the central plane for tactile hover physics.
    vec2 pndc=uPointer.xy*2.-1.;
    vec3 pRay=vec3(pndc*uSize*(fov/side),-1.);
    pRay.yz=pitch*pRay.yz; pRay.xz=yaw*pRay.xz;
    vec3 pFocus=eye+normalize(pRay)*length(eye);
    ptrW=vec4(pFocus,uPointer.z*(.50+.75*uPointer.w));
    // Project active dimensional rift UV into 3D world space for direct 4D spatial fracture.
    vec2 rndc=uRift.xy*2.-1.;
    vec3 rRay=vec3(rndc*uSize*(fov/side),-1.);
    rRay.yz=pitch*rRay.yz; rRay.xz=yaw*rRay.xz;
    vec3 rFocus=eye+normalize(rRay)*length(eye);
    riftW=vec4(rFocus,uRift.w);
    // Heading of the eye, silky slow breath (zero jerky snap!) and vivid musical spark.
    lean=vec4(eye.xz/max(length(eye.xz),1.e-4),
              .42*sin(.61*phase)+.16*uAudio.x+.10*uPulse.w,
              .60*uPulse.y+.45*uPulse.z+.50*uPulse.w);
}`;

const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 color;
`;

const common = `
${uniforms}
${varying('in')}
uniform vec4 uInstA, uInstB, uInstPhase;
const float TAU = 6.28318530718;
#define phase shape.x
#define density shape.y
#define flow shape.z
#define resonance shape.w
#define order operators.w
#define iKick clamp(uInstA.x,0.,1.2)
#define iBass clamp(uInstA.y,0.,1.2)
#define iSnare clamp(uInstA.z,0.,1.2)
#define iMel clamp(uInstA.w,0.,1.2)
#define iHat clamp(uInstB.x,0.,1.2)
#define iChord clamp(uInstB.y,0.,1.2)
#define iPoly clamp(uInstB.w,0.,1.2)
float instGate(){
    return sat((dot(max(uInstA,0.),vec4(1.))+dot(max(uInstB.xyw,0.),vec3(1.)))*2.4);
}
float instPitchSigned(){
    return (clamp(uInstB.z,0.,1.)-.45)*instGate();
}
float instPitch(){
    return clamp(uInstB.z,0.,1.)*instGate();
}
vec4 instExcess(){
    return max(vec4(0.),uInstPhase);
}
vec3 unit(vec3 v){ return v*inversesqrt(max(dot(v,v),1.e-12)); }
float az(vec2 v){ return atan(v.y, abs(v.x)<1.e-7 ? 1.e-7 : v.x); }
// Blend periodic distances, not signed sawtooth angles. Both sides
// of the azimuth branch cut agree at every fractional order.
float flutes(float angle,float count){
    float n=floor(count);
    vec2 k=vec2(n,n+1.);
    vec2 d=abs(fract(angle*(k/TAU)+.5)-.5)*(TAU/k);
    return mix(d.x,d.y,smoothstep(0.,1.,fract(count)));
}
// Signed angle to the nearest of n evenly spaced rays (n is whole).
float sector(float angle,float n){
    return (fract(angle*n/TAU+.5)-.5)*TAU/n;
}
float slab(vec2 p,vec2 b){
    vec2 d=abs(p)-b;
    return length(max(d,0.))+min(max(d.x,d.y),0.);
}
float smin(float a,float b,float k){
    float h=max(k-abs(a-b),0.);
    return min(a,b)-.25*h*h/k;
}
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float tri(vec2 p){return max(-p.y,.8660254*abs(p.x)+.5*p.y);}
float bevel(float a,float b,float k){
    return max(max(a,b),.70710678*(a+b+k));
}
// Limit sets of a reflection group: fold into a cell, invert, repeat.
// Both return a distance in the units of their argument.
float lace2(vec2 z,float s){
    float m=1.;
    for(int i=0;i<5;i++){
        z=2.*fract(.5*z+.5)-1.;
        float k=s/max(dot(z,z),.05);
        z*=k; m*=k;
    }
    return .5*min(abs(z.x),abs(z.y))/m;
}
float lace3(vec3 z,float s){
    float m=1.;
    for(int i=0;i<5;i++){
        z=2.*fract(.5*z+.5)-1.;
        float k=s/max(dot(z,z),.05);
        z*=k; m*=k;
    }
    return .25*abs(z.y)/m;
}
// Tip the vertical axis toward the eye by a fixed angle (cos, sin). The
// azimuth stays in world space, so an orbit still turns the figure.
vec3 face(vec3 p,vec2 tilt){
    vec2 across=vec2(-lean.y,lean.x);
    float g=dot(p.xz,lean.xy);
    vec2 h=(tilt.x*g-tilt.y*p.y)*lean.xy+dot(p.xz,across)*across;
    return vec3(h.x,tilt.x*p.y+tilt.y*g,h.y);
}
vec3 riftState(vec3 p){
    if(uRift.w<=.001) return vec3(0.);
    float d=length(p-riftW.xyz);
    float shellR=uRiftMeta.z*2.35;
    float pwr=sat(uRift.w);
    float crest=exp(-12.*(d-shellR)*(d-shellR))*pwr;
    float zone=(1.-smoothstep(shellR-.55,shellR+.40,d))*pwr;
    float open=uRiftMeta.w*(.50+.50*uRiftMeta.y)*pwr;
    return vec3(open,crest,zone);
}
vec4 warp(vec3 p, out float wall){
    vec4 q=vec4(p,section.z);
    if(uRift.w>.001){
        vec3 rVec=p-riftW.xyz;
        float rDist=length(rVec);
        float pwr=sat(uRift.w);
        float shellR=uRiftMeta.z*2.35;
        float rCrest=exp(-14.*(rDist-shellR)*(rDist-shellR))*pwr;
        float rZone=(1.-smoothstep(shellR-.55,shellR+.35,rDist))*pwr;
        float rOpen=uRiftMeta.w*(.55+.45*uRiftMeta.y)*pwr;
        float rSign=mod(floor(uRiftMeta.x),2.)<.5?1.:-1.;
        float twistX=rSign*(.62*rOpen+.42*rCrest)*exp(-.55*rDist)+rSign*.24*rZone*sin(uRift.z*2.1-rDist*2.4);
        float twistY=-rSign*(.48*rOpen+.34*rCrest)*exp(-.60*rDist)+.16*rZone*cos(uRift.z*1.7+rDist*2.1);
        q.xw=rot(twistX)*q.xw;
        q.yw=rot(twistY)*q.yw;
        float partAmt=(.14*rOpen*exp(-1.15*rDist*rDist)+.095*rCrest)*exp(-.22*rDist);
        q.xyz-=unit(rVec)*partAmt;
        q.w+=rSign*(.34*rOpen*rZone+.18*rCrest);
    }
    q.xw=mat2(angles.xy,-angles.y,angles.x)*q.xw;
    q.yw=mat2(angles.zw,-angles.w,angles.z)*q.yw;
    q.zw=mat2(section.xy,-section.y,section.x)*q.zw;
    float flux=q.y/(.52+dot(q,q));
    float wave=sin(3.1*q.y+2.*q.w+phase);
    float twist=flow*(.21*q.y+.074*wave)+uK1.y*.52*flux;
    q.xz=rot(twist)*q.xz;
    q.y+=flow*.052*sin(3.2*q.x+phase+q.z);
    q.x+=q.y*(.062*uK0.z*flow*wave+.072*uNeural.y);
    // The local fold modulates the wall thickness before the anatomy cut.
    wall=section.w+.012*uK0.x*cos(5.*flux+q.w*3.);
    if(uRift.w>.001){
        float rD=length(p-riftW.xyz);
        wall+=.014*exp(-14.*(rD-uRiftMeta.z*2.35)*(rD-uRiftMeta.z*2.35))*sat(uRift.w);
    }
    return q;
}
`;

// Each component carries distance, distance to a seam, travel coordinate and
// material. Only the distance is live inside the march: the compiler drops the
// seam filigree there, so the finest tracery is paid for once per pixel.
const fields = [
`
// Sort absolute coordinates into a 16-cell Weyl chamber. The extra
// half-root reflection generates the 24-cell's F4 chamber.
vec4 chamber(vec4 a){
    a=abs(a);
    a=vec4(max(a.xy,a.zw),min(a.xy,a.zw));
    a=vec4(max(a.x,a.y),min(a.x,a.y),max(a.z,a.w),min(a.z,a.w));
    a.yz=vec2(max(a.y,a.z),min(a.y,a.z));
    vec4 root=.5*vec4(1.,-1.,-1.,-1.);
    return abs(a-2.*min(dot(a,root),0.)*root);
}
vec4 cathedral(vec4 q,float w){
    float d=1.e3, seam=1., tone=0., kind=0.;
    vec4 mPh=instExcess();
    float pitchS=instPitchSigned(), pitchP=instPitch();
    // Bassline vertical gravity resonance + nave buttress breathing (no cheap kick-pumping).
    vec4 qn=q;
    qn.y/=1.+.062*iBass*(.55+.45*sin(uInstPhase.x));
    float R=length(qn);
    // Local cursor aperture opening ("klepjes opengaan"): moving the mouse opens nearby rose-window shutters!
    float ptrOpen=ptrW.w*exp(-1.1*dot(q.xyz-ptrW.xyz,q.xyz-ptrW.xyz));
    vec3 rS=riftState(qn.xyz);
    // Three nested sculpted gothic-sacred lace vaults cleanly bounded well inside the camera orbit:
    // zero camera clipping ever! Every arch is curved, delicate, and alive with counter-rotating rose tracery.
    for(int i=0;i<3;i++){
        float k=float(i), way=i==1?-1.:1.;
        float size=i==0?.50:(i==1?.96:1.42);
        size*=1.+.045*sin(.68*phase-1.4*k)+.036*iBass*sin(uInstPhase.x-1.15*k)+.028*lean.z+.06*ptrOpen+.06*rS.x+.075*rS.y;
        vec4 z=qn/size;
        float spireTw=(1.-.34*k)*iMel*(.30+.44*pitchP)*z.y;
        z.xz=rot(way*((.22+.04*k)*phase+.16*mPh.x+.42*rS.z)+spireTw+.6*k)*z.xz;
        z.xy=rot(way*.32*sin(.27*phase+.22*mPh.z+k)+.5*k)*z.xy;
        z.zw=rot(way*(.24*mPh.z+.36*rS.z))*z.zw;
        vec3 t=abs(z.xyz);
        t.xy=vec2(max(t.x,t.y),min(t.x,t.y));
        t.xz=vec2(max(t.x,t.z),min(t.x,t.z));
        t.yz=vec2(max(t.y,t.z),min(t.y,t.z));
        float groin=.70710678*min(t.x-t.y,t.y-t.z);
        float rib=min(groin,t.z);
        float vault=(R/size)-1.-(.26+.072*iChord*(.6+.4*sin(uInstPhase.z-.8*k)))*groin;
        // F4 rose windows & filigree mullions open harmoniously on chords + hover
        vec4 b=chamber((vec4(t,z.w)-vec4(.60+.05*sin(.53*phase+k)+.04*iChord*sin(uInstPhase.z+k),.30,.11+.05*cos(.41*phase-k),0.))*2.5);
        float aperture=.64+.09*sin(.58*phase-k)+.11*iChord*(.65+.35*sin(uInstPhase.z+k))+.14*ptrOpen+.18*rS.x+.14*rS.y;
        float rose=min(abs(length(b.xyz)-aperture),.70710678*abs(b.y-b.z))/2.5;
        float buttress=.0095+.07*w+.0032*iBass*(.5+.5*cos(uInstPhase.x-k));
        float beam=bevel(abs(vault)-.038,rib-buttress,.008);
        float lace=bevel(abs(vault+.012)-.010,rose-.0065-.035*w-.0018*iHat,.005);
        float each=.78*size*min(beam,lace);
        if(each<d){
            d=each;
            bool stone=beam<lace;
            float leadFil=min(rose,.75*abs(fract((b.x+b.y)*5.5-.45*mPh.w)-.5)/13.75);
            seam=size*(stone?min(abs(rib-.005),abs(fract(vault*28.-.18*phase-.24*mPh.x)-.5)/28.):mix(rose,leadFil,sat(iHat*1.1)));
            tone=sat(.5+.42*z.y);
            kind=stone?0.:1.;
        }
    }
    // Central 4D crystal sanctuary spire jewel twisting & ascending on melody + melodyPitch.
    vec4 g=q*3.6;
    g.y/=1.+.24*iMel+.18*max(pitchS,0.);
    g.xz=rot(iMel*(.34+.46*pitchP)*q.y*1.6+.34*mPh.y)*g.xz;
    g.xw=rot(.27*phase+.34*mPh.y+.35*ptrOpen)*g.xw;
    g.yz=rot(-.31*phase-.32*pitchS)*g.yz;
    vec4 a=chamber(g);
    float cut=a.x-.94, slant=.5*(a.x+a.y+a.z+a.w-1.55);
    float jewel=.24*bevel(cut,slant,.05);
    if(jewel<d) return vec4(jewel,min(.15*abs(cut-slant),.2*abs(a.y-a.z)),sat(a.y+.3*a.z),2.);
    return vec4(d,seam,tone,kind);
}`,
`
// True 7-Chakra Instrument Mapping along Sushumna (-3=Muladhara .. +3=Sahasrara):
// Muladhara=kick, Svadhisthana=bassline, Manipura=snare, Anahata=chords,
// Vishuddha=melody, Ajna=melodyPitch, Sahasrara crown lotus halo=hihat.
float chakraVoice(float ci){
    return ci<-2.5 ? iKick :
          (ci<-1.5 ? iBass :
          (ci<-.5  ? iSnare :
          (ci<.5   ? iChord :
          (ci<1.5  ? iMel :
          (ci<2.5  ? instGate()*clamp(1.32*clamp(uInstB.z,0.,1.)-.14,0.,1.2) : iHat)))));
}
float chakraSpan(float y){
    float u=y/.492, i0=floor(u), f=u-i0;
    return mix(chakraVoice(clamp(i0,-3.,3.)),chakraVoice(clamp(i0+1.,-3.,3.)),f*f*(3.-2.*f));
}
vec4 energybody(vec4 q,float w){
    vec4 mPh=instExcess();
    // Frame the full Sacred Energybody cleanly inside 16:9 (crown halo to root chakra with dark space above & below).
    vec3 qe=q.xyz*1.15;
    float y=qe.y, ay=abs(y), r=length(qe.xz), a=az(qe.xz);
    // Cursor proximity awakens the nearest chakra tier & surrounding sacred geometry rings.
    float ptrTier=ptrW.w*exp(-2.2*(y-ptrW.y*1.15)*(y-ptrW.y*1.15));
    float ptrNear=ptrW.w*exp(-1.1*dot(q.xyz-ptrW.xyz,q.xyz-ptrW.xyz));
    vec3 rS=riftState(q.xyz);
    // Seven yantras seated on the same axial crystal, each driven by its own sacred instrument stem.
    float i=clamp(floor(y/.492+.5),-3.,3.);
    float cAct=chakraVoice(i);
    float cPh=i<-1.5?.42*mPh.x:(i<-.5?.38*mPh.w:(i<.5?.40*mPh.z:(i<2.5?.46*mPh.y:.52*mPh.w)));
    float v=y-.492*i, hue=(i+3.)/6., way=mod(i+4.,2.)*2.-1.;
    vec3 f=vec3(dot(qe.xz,vec2(-lean.y,lean.x)),v,dot(qe.xz,lean.xy));
    float rho=length(f.xy), th=az(f.xy), spin=way*(.31*phase+cPh+.45*ptrTier+.72*rS.z);
    // Traditional petal counts, root to crown (24 stands for the thousand).
    float petals=i<-2.5?4.:(i<-1.5?6.:(i<-.5?10.:(i<.5?12.:(i<1.5?16.:(i<2.5?2.:24.)))));
    float calm=min(1.,10./petals)*smoothstep(.02,.1,rho);
    float rimA=rho-.205-.020*calm*cos(petals*(th+spin))-.018*ptrTier-.030*cAct-.055*rS.x-.045*rS.y;
    float rimB=rho-.146-.014*calm*cos(petals*(th-1.4*spin))-.014*ptrTier-.021*cAct-.042*rS.x;
    // Nested Sri-Yantra interlocking Shatkona (six-pointed star) + sacred circumcircle per chakra
    vec2 star=rot(.7*spin)*f.xy;
    vec2 star2=rot(-.5*spin+.5236)*f.xy;
    float yantra=min(abs(tri(star)-.056-.010*cAct),abs(tri(-star)-.056-.010*cAct));
    float outerHex=min(abs(tri(star2)-.108-.016*cAct),abs(tri(-star2)-.108-.016*cAct));
    float spoke=rho*abs(sector(th+spin,2.*petals));
    float wheel=min(length(vec2(.72*rimA,f.z))-.0062-.0012*cAct,length(vec2(.72*rimB,f.z-.010))-.0046);
    wheel=min(wheel,length(vec2(min(yantra,outerHex),f.z+.008))-.0038-.0008*cAct);
    wheel=min(wheel,max(length(vec2(spoke,f.z))-.0026,abs(rho-.174-.014*cAct)-.024));
    float gem=length(f)-.028-.005*uPulse.y-.006*ptrTier-.013*cAct;
    float spine=length(vec2(r,max(0.,ay-1.74)))-.0080;
    // Gossamer Sushumna inner triad micro-filaments hugging the central spine
    vec2 su=rot(10.*y-.9*phase-.75*mPh.y)*qe.xz;
    float sushumna=max(.58*length(vec2(abs(su.x)-.038,su.y))-.0026,ay-1.70);
    float core=min(min(spine,sushumna),min(wheel,gem));

    // Ida and Pingala: fine silk-braided twin nadis ascending along the 7 centres.
    float belly=max(0.,1.-.29*y*y);
    vec2 h=rot(6.386*y-.42*phase-.48*mPh.x)*qe.xz;
    vec2 c=vec2(abs(h.x)-(.285+.04*ptrTier+.024*iBass+.11*rS.x+.08*rS.y)*belly,h.y);
    vec2 m=rot(36.*y+1.4*phase+.95*mPh.y)*c;
    float cord=min(length(vec2(abs(m.x)-.0155,m.y))-.0045,length(c)-.0052);
    cord=max(.52*cord,ay-1.78);

    // Sacred Energetic Aura: 36 ultra-fine pranic meridian nadis + rising harmonic wave rings
    // + outer counter-rotating razor-crisp sacred geometry star-polyhedra & circumcircles!
    float egg=(1.00+.04*sin(2.1*y-.85*phase)+.032*iChord*sin(2.3*y-uInstPhase.z)+.024*iBass*sin(1.7*y-uInstPhase.x)+.03*lean.z+.06*ptrNear+.09*rS.x+.11*rS.y)*(1.-.26*y*y);
    float bow=.76*(r-egg);
    float rib=r*abs(sector(a+.09*phase+.15*mPh.x,36.));
    float fineRib=r*abs(sector(a-.14*phase-.20*mPh.w+.55*y,24.));
    float tide=.492*abs(fract(y/.492-.16*phase-.22*mPh.z)-.5);
    float veil=min(length(vec2(bow,rib))-.0042-.032*w,length(vec2(bow,tide))-.0034);
    float outerR=egg+.32*belly+.05*ptrNear;
    float halo=length(vec2(.76*(r-outerR),fineRib))-.0036;
    // Crisp Shatkona (six-pointed star inscribed cleanly inside circ1!) + Ashtalakshmi octagram circumcircles!
    vec3 sg1=qe; sg1.xz=rot(.16*phase+.32*mPh.z+.4*ptrNear)*sg1.xz; sg1.xy=rot(.58+.10*sin(.28*phase+.30*mPh.y))*sg1.xy;
    float shatR=.67+.02*ptrNear+.024*iChord;
    float shat1=min(abs(tri(sg1.xz)-shatR),abs(tri(-sg1.xz)-shatR));
    float circ1=abs(length(sg1.xz)-2.*shatR);
    float ring1=length(vec2(min(shat1,circ1),sg1.y))-.0040;
    vec3 sg2=qe; sg2.xz=rot(-.19*phase-.34*mPh.x-.15*mPh.w)*sg2.xz; sg2.yz=rot(-.58-.10*cos(.26*phase+.28*mPh.z))*sg2.yz;
    vec2 sqA=abs(sg2.xz), sqB=abs(rot(.785398)*sg2.xz);
    float octR=.95+.03*ptrNear+.024*iMel;
    float oct2=min(abs(max(sqA.x,sqA.y)-octR),abs(max(sqB.x,sqB.y)-octR));
    float circ2=abs(length(sg2.xz)-1.34-.04*ptrNear-.034*iMel);
    float ring2=length(vec2(min(oct2,circ2),sg2.y))-.0040;
    // Radiant Sahasrara crown lotus-petal aureole driven by hi-hat + uInstPhase.w (global y, unit gradient!)
    vec2 haloP=vec2(f.x,y-1.48);
    float crownHaloR=length(haloP), cAng=az(haloP);
    float haloRing=abs(crownHaloR-.42-.034*iHat-(.030+.015*iHat)*cos(16.*(cAng+.12*phase+.30*mPh.w)));
    float lotusHalo=length(vec2(haloRing,f.z+.12))-.0038-.0014*iHat;
    float sacGeom=min(min(ring1,ring2),lotusHalo);
    float shell=min(max(min(veil,halo),ay-1.88),sacGeom);

    float peak=tri(vec2(f.x,1.80-y));
    float crown=length(vec2(min(abs(peak-.090-.010*iHat),abs(peak-.056)),f.z))-.0042-.0010*iHat;
    float d=min(min(core,cord),min(shell,crown));
    float seam=min(min(rib,min(tide,fineRib)),sacGeom), channel=0.;
    if(d==core){
        seam=min(min(abs(rimA),abs(rimB)),min(min(yantra,outerHex),min(spoke,abs(rho-.014))));
        channel=3.;
    } else if(d==cord){
        seam=min(abs(m.y),abs(abs(m.x)-.0155));
        channel=h.x<0.?1.:2.;
    } else if(d==crown || d==sacGeom){
        seam=min(min(abs(peak-.072),haloRing),min(min(shat1,circ1),min(oct2,circ2)));
        channel=4.;
    }
    return vec4(d/1.15,seam/1.15,d==core?hue:sat(.5+.26*y),channel);
}`,
`
// One strand in the metric of the base sphere: a fluted prism that turns
// twice per fibre with two threads winding three times the other way.
// The last bound stops a step from skipping over the neighbouring cell.
vec3 braid(vec2 c,float psi,float size,float cell,float spinOff){
    vec2 a=rot(2.*psi+.55*phase+spinOff)*c/size;
    float ribbon=slab(a,vec2(.200+.07*density,.032))-.018-.010*cos(52.*a.x);
    vec2 b=rot(-3.*psi-.9*phase-1.35*spinOff)*c/size;
    float thread=length(vec2(abs(b.x)-.335,b.y))-.021;
    float d=min(ribbon,thread)*size;
    float seam=size*(thread<ribbon?abs(b.y):min(abs(fract(a.x*8.2761)-.5)/8.2761,.7*abs(abs(a.x)-.21)));
    return vec3(min(d,max(cell-abs(c.x),0.)+.05*size),seam,thread<ribbon?2.:1.);
}
vec4 glass(vec4 q,float w){
    vec4 mPh=instExcess();
    float pitchS=instPitchSigned();
    vec3 p=q.xyz*.82;
    vec3 rS=riftState(q.xyz);
    // Liquid glass mouse-hover ripple wave directly across Hopf fibres!
    if(ptrW.w>.001){
        vec3 dp=q.xyz-ptrW.xyz;
        float pd=length(dp);
        float pEnv=exp(-1.2*pd*pd)*ptrW.w;
        p+=unit(dp)*(.085*pEnv*sin(7.5*pd-4.2*phase));
    }
    if(uRift.w>.001){
        vec3 dr=q.xyz-riftW.xyz;
        float rd=length(dr);
        p+=unit(dr)*(.085*rS.y*sin(7.5*rd-5.2*uRift.z)+.045*rS.x*rS.z);
    }
    p.yz=rot(.61+.23*resonance+.22*rS.z)*p.yz;
    p.xy=rot(.13*phase+.08*mPh.z+.28*rS.z)*p.xy;
    // Lift to the 3-sphere and rock it there: rings swell toward the eye
    // and shrink on the far side while every fibre stays a closed circle.
    float P=length(p), k=2./(1.+P*P);
    vec4 z=vec4(k*p,k-1.);
    z.xz=rot(.17*sin(.43*phase)+.05*lean.z+.055*iBass*sin(uInstPhase.x)+.28*rS.z)*z.xz;
    z.yw=rot(.14*sin(.37*phase+1.3)+.055*iChord*sin(uInstPhase.z)-.24*rS.x)*z.yw;
    vec3 h=vec3(2.*vec2(dot(z.xy,z.zw),z.y*z.z-z.x*z.w),
                2.*dot(z.xy,z.xy)-1.);
    float s=length(h.xy), a=az(h.xy)+.2*q.w, psi=az(z.xy);
    float colat=atan(s,h.z);
    float tide=.075*sin(2.*psi-.8*phase);
    // Separate Hopf torus rings driven independently by chords (z), melody (y), and bassline (x).
    float colChd=.988+tide+.052*iChord*sin(2.*psi-uInstPhase.z);
    vec3 best=braid(vec2(s*sector(a+.11*phase+.26*mPh.z,9.),colat-colChd),psi,.76*(1.+.045*iChord),s*.34906585,.52*mPh.z);
    float colMel=.516-.4*tide+.062*iMel*sin(3.*psi-uInstPhase.y)+.048*pitchS;
    vec3 inner=braid(vec2(s*sector(a-.17*phase-.34*mPh.y,6.),colat-colMel),1.-psi,.62*(1.+.055*iMel),s*.52359878,.68*mPh.y);
    if(inner.x<best.x) best=inner;
    // Wide outer Hopf fibres sweep behind the eye on bassline + uInstPhase.x.
    vec2 far=vec2(s*sector(a+.06*phase+.22*mPh.x,18.),colat-1.90-(.07+.058*iBass)*sin(3.*psi+phase+1.2*mPh.x));
    float veil=length(far)-.013-.08*w-.0048*iBass;
    if(veil<best.x) best=vec3(veil,abs(far.y),0.);
    // Half a base radian is one radian upstairs. The denominator accounts
    // for the conformal factor growing along a step toward the hub.
    float D=.43*best.x;
    return vec4(D/(.82*k*(1.+P*max(D,0.))),best.y/(1.6*k),
                .5+.5*cos(3.*psi+a),best.z);
}`,
`
vec4 lotus(vec4 q,float w){
    vec4 mPh=instExcess();
    float gate=instGate(), pitchP=instPitch();
    vec3 p=face(q.xyz,vec2(.7109,.7033));
    p.y+=.14+.10*q.w;
    float r=length(p.xz), a=az(p.xz);
    // Tactile hover petal response ("blaadjes bewegen!"): cursor opens, curls & ripples nearest lotus petals!
    vec3 pPtr=face(ptrW.xyz,vec2(.7109,.7033));
    float pSpot=ptrW.w*exp(-1.1*dot(p.xz-pPtr.xz,p.xz-pPtr.xz));
    float pFlutter=pSpot*sin(5.5*r-4.2*phase);
    vec3 rS=riftState(q.xyz);
    float d=1.e3, rim=1.;
    vec4 leaf=vec4(0.,0.,1.,0.);
    // Five whorls: inner crown petals dance on melody + uInstPhase.y, mid-lotus tiers
    // unfurl gracefully on chords, outer lotus calyx breathes on bassline.
    for(int i=0;i<5;i++){
        float k=float(i), way=(i&1)==0?1.:-1.;
        float wInner=i==0?1.:(i==1?.75:0.);
        float wMid=i==2?1.:(i==1?.32:(i==3?.72:0.));
        float wOuter=i==4?1.:(i==3?.42:0.);
        float turnPh=wInner*.30*mPh.y+wMid*.18*mPh.z+wOuter*.12*mPh.x;
        float b=sector(a+way*((.15+.02*k)*phase+turnPh+.32*rS.z)+2.3999632*k+.14*pSpot*way,8.);
        vec2 u=r*vec2(cos(b),sin(b));
        float span=(.40+.27*k)*(1.+.055*wOuter*iBass*(.55+.45*sin(uInstPhase.x-.6))+.08*rS.y);
        float beat=.86*phase-.95*k;
        float musTilt=-.15*wInner*iMel*(.55+.45*sin(1.35*uInstPhase.y-.8*k))
                      -.21*wMid*iChord*(.65+.35*sin(uInstPhase.z-.6*k))
                      -.15*wOuter*iBass*(.55+.45*sin(uInstPhase.x));
        float tilt=1.24-.30*k+.16*sin(beat)-.08*lean.z+.40*(.5-resonance)-.36*pSpot+.12*pFlutter+musTilt-.38*rS.x-.22*rS.y;
        vec2 o=vec2(cos(tilt),sin(tilt));
        vec2 m=vec2(u.x-.28-.03*k,p.y+.03*k);
        float s=dot(m,o)/span, sc=sat(s);
        // A cupped sheet over the chord: bow, side lift and a running ripple.
        float side=min(abs(u.y),.3*span);
        float curl=.17+.055*sin(beat-1.1)+.10*pSpot+.048*wMid*iChord+.035*wInner*iMel+.12*rS.x;
        float ripAmp=.018+.028*pSpot+.020*wInner*iMel+.032*rS.y;
        float sheet=span*sc*(-4.*curl*(1.-sc)+ripAmp*sin(11.*sc-1.7*phase-1.8*wInner*mPh.y+2.*k))+.95*side*side/span;
        float h=o.x*m.y-o.y*m.x-sheet;
        float breadth=min(1.08*span*sc*(1.-sc)*(.72+.5*sc),.37*max(u.x,0.));
        float edge=max(.62*(abs(u.y)-breadth),span*(abs(s-.5)-.5));
        float blade=smax(.62*abs(h)-.007-.010*(1.-sc)-.06*w,edge,.022);
        if(blade<d){ d=blade; rim=edge; leaf=vec4(sc,u.y,span,k); }
    }
    // Engrave the limit set of the group into the nearest petal.
    vec2 g=vec2(leaf.x*leaf.z,leaf.y);
    float knot=1.;
    if(d<.06){
        knot=lace2(g*4.6+vec2(-.21*phase-.24*mPh.w,0.),1.15+.10*sin(.47*phase+leaf.w)+.12*pSpot+.06*iHat)/4.6;
        d+=.0055*(1.-smoothstep(0.,.014,knot));
    }
    // The heart is open: an eightfold Kleinian lattice cut by a lobed dome,
    // crowned by a central sacred bindu spire rising & shimmering on melodyPitch.
    float b=sector(a-.27*phase-.22*mPh.y,8.);
    vec3 f=vec3(r*cos(b),p.y-.24,r*sin(b));
    float depth=length(f);
    float dome=depth-.285-.022*cos(8.*b)*min(1.,5.*r)-.018*lean.z-.025*pSpot;
    float heart=.82*dome;
    if(dome<.16) heart=max(heart,lace3(f*3.1+vec3(0.,.16*phase+.20*mPh.y,0.),1.13+.09*sin(.39*phase))/3.1-.0022);
    float heartSeam=abs(fract(depth*14.-.30*phase-.28*mPh.y)-.5)/14.;
    if(gate>.001){
        float spireTop=(.19+.40*pitchP)*gate;
        float fy=p.y-.24, sy=clamp(fy,0.,spireTop);
        float taper=1.-sy/max(spireTop,.05);
        float radSp=(.010+.054*taper*taper+.005*cos(8.*b)*taper)*gate;
        float binduSpire=length(vec2(r,fy-sy))-radSp;
        float binduPearl=length(vec3(p.xz,fy-spireTop-.052*gate))-(.017+.015*pitchP)*gate;
        float spire=min(binduSpire,binduPearl);
        if(spire<heart+.03) heartSeam=min(heartSeam,abs(fract(fy*22.-1.5*uInstPhase.y)-.5)/22.);
        heart=smin(heart,spire,max(.001,.042*gate));
    }
    if(heart<d) return vec4(heart,heartSeam,sat(3.2*depth),2.);
    float vein=min(abs(g.y),abs(fract((g.x-.8*abs(g.y))*14.)-.5)/17.9)+.0015-.0005*sat(iHat+iSnare);
    return vec4(d,min(min(vein,knot),abs(rim+.011)),leaf.x,.25*leaf.w);
}`,
`
// A loaded brush: c is the cross-section, x runs along the gesture. Impasto
// ridges flex on snare + melody; Pollock drip-webs shimmer on hihat + uInstPhase.w.
vec3 stroke(vec2 c,float x,float breadth,float turn,float seed){
    vec4 mPh=instExcess();
    c=rot(turn)*c;
    float hair=.6*cos(44.*c.x+2.2*sin(2.*x-1.1*phase-.45*mPh.y+seed))+.4*cos(97.*c.x-1.5*sin(3.*x+.8*phase+.35*mPh.w)+seed);
    float impasto=.0055+.0042*iSnare+.0028*iMel;
    float body=slab(c,vec2(breadth,.013+.0035*iSnare))-.014-impasto*hair;
    float fault=min(abs(c.x-.55*breadth*sin(3.*x-1.2*phase+seed)),
                    abs(c.x+.62*breadth*cos(2.*x+.9*phase-seed)));
    float strata=abs(fract(18.*c.x+.35*sin(2.*x-phase+seed))-.5)/18.;
    float seam=.8*min(fault,strata+.0025);
    if(iHat>.001){
        float d1=abs(c.x-.44*breadth*sin(5.7*x+1.6*sin(2.3*x+.45*uInstPhase.w)+seed));
        float d2=abs(c.x-.38*breadth*cos(8.1*x-1.3*cos(3.1*x-.52*uInstPhase.w)-1.4*seed));
        seam=min(seam,mix(1.,.62*min(d1,d2),sat(iHat*1.35)));
    }
    return vec3(body,seam,hair);
}
vec4 expressionism(vec4 q,float w){
    vec4 mPh=instExcess();
    vec3 p=q.xyz;
    float pSpot=ptrW.w*exp(-1.1*dot(p-ptrW.xyz,p-ptrW.xyz));
    vec3 rS=riftState(p);
    // Monumental obsidian color-field ring; strata breathe on chords + bassline.
    float th=az(p.xy), rad=length(p.xy);
    float press=.5+.5*cos(th-.27*phase-.18*mPh.x);
    float strataSw=.052*iBass*sin(2.*th-uInstPhase.x)+.044*iChord*(.6+.4*sin(th+uInstPhase.z))+.075*rS.y*sin(3.*th-2.*uRift.z);
    vec2 ring=vec2(rad-1.00-.09*sin(2.*th+.6*phase)-strataSw-.04*lean.z-.08*pSpot-.11*rS.x-.08*rS.y,
                   p.z-.22*sin(th-.5*phase-.20*mPh.z)+.3*q.w);
    vec3 e=stroke(ring,th,.035+(.13+.20*density+.055*iChord+.045*iBass)*press,th+.35*phase+.18*mPh.z+.45*pSpot+.48*rS.z,0.);
    float d=.64*e.x, seam=e.y, tone=.5+.5*e.z, kind=4.;
    // Four bold diagonal knife strokes slash & flex through space on snare + melody.
    for(int i=0;i<4;i++){
        float k=float(i), way=(i&1)==0?1.:-1.;
        vec3 s=p;
        s.xy=rot(.42+.83*k+.16*sin(.31*phase+1.7*k)+way*(.10*iSnare+.085*iMel*sin(uInstPhase.y+1.4*k)+.38*rS.z))*s.xy;
        s.yz=rot(1.9*k+.28*way*rS.x)*s.yz;
        float x=s.x;
        vec2 c=s.yz-vec2(.46*sin(1.25*x+way*(.66*phase+.40*mPh.y)+2.1*k)+(.09+.06*iSnare)*sin(3.1*x-.9*phase-.5*mPh.w),
                         .40*cos(1.05*x-way*(.52*phase+.32*mPh.y)+1.3*k)-.25+.17*k+way*.09*rS.x);
        float taper=max(1.-.155*x*x,-.5);
        float breadth=(.13+.20*density+.045*iChord+.035*iBass+.05*sin(1.9*x-.8*phase+k)+.5*w)*taper-.05;
        float knifeTurn=way*(.9*x+.30*phase+.26*mPh.y)+k+.35*pSpot+way*.65*rS.z+way*(.36*iSnare+.24*iMel)*sin(1.7*x+k);
        e=stroke(c,x,breadth,knifeTurn,1.7*k);
        if(.64*e.x<d){
            d=.64*e.x; seam=e.y; tone=.5+.5*e.z;
            kind=i==0?2.:(i==1?1.:(i==2?0.:4.));
        }
    }
    return vec4(d,seam,tone,kind);
}`,
`
vec4 flora(vec4 q,float w){
    vec4 mPh=instExcess();
    float pitchS=instPitchSigned(), pitchP=instPitch();
    vec3 p=q.xyz;
    float pSpot=ptrW.w*exp(-1.1*dot(p-ptrW.xyz,p-ptrW.xyz));
    vec3 rS=riftState(p);
    float R=length(p), r=length(p.xz), a=az(p.xz)+.06*phase;
    // Organic gyroid coral chambers expand gently on chords + bassline.
    float chExpand=.12*iChord*(.6+.4*sin(uInstPhase.z))+.09*iBass*(.6+.4*sin(uInstPhase.x));
    float freq=(2.7+1.5*density)/(1.+.16*chExpand+.12*rS.x);
    vec3 v=freq*p+vec3(.23,.36,-.19)*phase+vec3(.18*mPh.z,.20*mPh.x,-.15*mPh.z)+vec3(q.w,0.,-q.w);
    vec3 s=sin(v), c=cos(v);
    float gyroid=dot(s,c.yzx), schwarz=c.x+c.y+c.z;
    float web=mix(gyroid,.72*schwarz,.10+.58*resonance);
    float sheet=(abs(web)-.15-1.5*w)/(1.62*freq);
    vec3 n=22.*p-vec3(.50,-.72,.41)*phase-vec3(.30,-.42,.24)*mPh.w;
    vec3 sn=sin(n), cn=cos(n);
    float pore=(cn.x+cn.y+cn.z-.55-.20*iChord-.12*iBass-.32*pSpot-.38*rS.x-.24*rS.y)/38.;
    float coral=smax(sheet,pore,.016);
    // A lobed bulb in front, a reef that always lies well beyond the eye.
    float bloom=1.32+.08*sin(.6*phase)+.10*chExpand+(.14+.04*iChord)*cos(5.*a)*r/max(R,.2)+.04*lean.z+.08*pSpot+.11*rS.x+.09*rS.y;
    float beyond=max(4.4,length(eye)+1.65);
    float d=smax(coral,.85*min(R-bloom,beyond-R),.05);
    d=smax(d,.58-.04*chExpand-R,.05);
    // Bioluminescent tendril filaments curl smoothly on melody + melodyPitch + uInstPhase.y (Lipschitz-bounded!).
    float tendrilAng=a+(.22*iMel+.18*pitchP)*sin(1.8*p.y-1.25*uInstPhase.y)+.26*pitchS*p.y+.22*mPh.y+.65*rS.z*sin(2.4*p.y-2.6*uRift.z);
    float meridian=r*abs(sector(tendrilAng,10.));
    float ribLift=.02+.044*iMel*(.5+.5*sin(3.0*R-1.7*uInstPhase.y));
    float rib=.78*(length(vec2(.8*(R-bloom-ribLift),meridian))-.022-.16*w-.0055*iMel);
    float pearl=.8*(R-.25-.03*sin(.9*phase)-.020*iSnare-(.012+.012*iHat)*cn.x*cn.y*cn.z);
    float vein=abs(dot(sn,cn.yzx))/28.;
    float seam=min(vein,abs(pore+.004)), kind=0.;
    if(min(rib,pearl)<d){
        kind=1.;
        seam=rib<pearl?min(meridian,vein+.001):vein;
    }
    return vec4(min(smin(d,rib,.04),pearl),seam,sat(.5+.167*schwarz),kind);
}`,
`
vec4 synthesis(vec4 q,float w){
    vec4 mPh=instExcess();
    // Generous sculptural framing (scaled cleanly to sit with breathing room inside dark museum space, never jammed in your face!)
    vec3 p=face(q.xyz,vec2(.8139,.5810))*1.22;
    float pSpot=ptrW.w*exp(-1.0*dot(q.xyz-ptrW.xyz,q.xyz-ptrW.xyz));
    vec3 rS=riftState(q.xyz);
    float r=length(p.xz), R=max(length(p),.02), a=az(p.xz);
    float s=max(r/R,.02), c=abs(p.y)/R, polar=az(vec2(r,p.y));
    // Dipole shells with fine Sanskrit geometric lattice harmonics intensifying on polyphony + chords.
    float slope=R*s/sqrt(s*s+4.*c*c);
    float latHarm=sat(.60*iPoly+.60*iChord);
    float hum=(.03+.065*uPanini.y+.030*iChord+.026*iPoly)*sin(6.*polar-.85*phase-.55*mPh.z);
    float u=(log(R)-2.*log(s)+hum)/.44-.15*phase-.12*mPh.z;
    float j=floor(u+.5), way=mod(j,2.)*2.-1.;
    float size=.44*(j+.15*phase+.12*mPh.z);
    // Shells are born and dissolve cleanly within radius <= 1.38 so nothing ever clips the camera.
    float live=smoothstep(-1.05,-.60,size)*(1.-smoothstep(.24,.56,size));
    float gap=.44*(u-j)*slope;
    // Concentric harmonic mandala shells rotate independently across uInstPhase.x/y/z/w!
    float ringIdx=mod(abs(j),4.);
    float ringPh=ringIdx<.5?mPh.x:(ringIdx<1.5?mPh.y:(ringIdx<2.5?mPh.z:mPh.w));
    float turn=a+way*(.14*phase+.30*ringPh+.62*rS.z)+.55*size+.22*pSpot*way;
    float ordEff=clamp(order+2.4*iPoly+1.6*iChord,3.,24.);
    float fan=flutes(turn,ordEff);
    float edge=r*(fan-mix(-.12,(1.28-.68*uPanini.w)/ordEff,live)+.06*pSpot);
    float wing=.80*smax(abs(gap)-.0075-.08*w,edge,.012);
    wing=max(wing,.055+.26*uPanini.w-r);
    wing=min(wing,.44*(.5-abs(u-j))*slope+.03);
    wing=smax(wing,R-1.46,.08);
    // Three concentric astrolabe mandala hoops rotating independently across uInstPhase.x/y/z/w!
    float orb=1.e3, tick=1.;
    for(int i=0;i<3;i++){
        float k=float(i), reach=1.34-.28*k+.05*pSpot+.024*iChord+.075*rS.x+.085*rS.y;
        float hPhA=i==0?mPh.x:(i==1?mPh.y:mPh.w);
        float hPhB=i==0?mPh.z:(i==1?mPh.x:mPh.y);
        float beadPh=i==0?mPh.y:(i==1?mPh.w:mPh.z);
        float ang=(.42+.26*k)*phase+.48*beadPh;
        vec3 g=p;
        g.xy=rot(.5+.9*k+.21*(k-1.)*phase+.32*(k-1.)*hPhA+.28*(1.-abs(k-1.))*mPh.y+.28*pSpot+.55*(k-1.)*rS.z)*g.xy;
        g.yz=rot(.7*k+(.15+.05*k)*phase+.26*hPhB+.35*rS.z)*g.yz;
        float rr=length(g.xz);
        float hoop=slab(vec2(rr-reach,g.y),vec2(.0045,.018))-.0035;
        float bead=length(g-reach*vec3(cos(ang),0.,sin(ang)))-.040-.008*iSnare;
        float each=min(hoop,bead);
        if(each<orb){
            orb=each;
            tick=min(abs(abs(g.y)-.010),max(rr*abs(sector(az(g.xz),72.)),abs(g.y)-.010));
        }
    }
    float axis=length(vec2(r,max(abs(p.y)-1.08,0.)))-.0075;
    float hub=min(axis,.8*(R-.14-(.007+.006*iPoly)*cos(14.*polar-phase-.5*mPh.z)*cos(8.*a+phase+.5*mPh.w)*min(1.,6.*r)));
    float orrery=min(orb,hub);
    // Standing waves & fine Sanskrit geometric lattice harmonics over a geodesic mandala.
    float ring=R*abs(fract(abs(polar)*11.+.35*phase+.24*mPh.z)-.5)/11.;
    float rays=r*abs(fract(1.9*fan*ordEff)-.5)/(1.9*ordEff);
    float arcs=R*abs(fract(7.*polar+.8*fan*ordEff-.22*phase-.20*mPh.y)-.5)/10.;
    float seam=min(min(ring,arcs)+.0012,min(rays,abs(edge+.010)));
    if(latHarm>.001){
        float subRing=R*abs(fract(abs(polar)*22.+.70*phase+.48*mPh.z)-.5)/22.;
        float subRays=r*abs(fract(3.8*fan*ordEff)-.5)/(3.8*ordEff);
        seam=min(seam,mix(1.,min(subRing,subRays)+.0008,latHarm));
    }
    if(iSnare>.001){
        float suture=length(vec2(ring,rays));
        seam=min(seam,mix(1.,.55*suture,sat(iSnare*1.25)));
    }
    if(orrery<wing) return vec4(orrery/1.22,orb<hub?tick:ring,sat(.5+.3*p.y),1.);
    return vec4(wing/1.22,seam,sat(1.-.6366*abs(polar)),0.);
}`
];

// Material response is interpolated at the hit point of the unified field.
const names = ['cathedral','energybody','glass','lotus','expressionism','flora','synthesis'];
const materials = [
`float trim=min(m,1.), pane=step(1.5,m), stone=1.-max(trim,pane);
 vec3 gold=mix(vec3(1.,.50,.11),accent,.25);
 // The jewel is stained glass, the one cool source the gold answers.
 vec3 stained=mix(secondary,film,.30+.30*t+.22*iChord);
 vec3 leading=mix(gold,mix(secondary,film,.25),.62*trim);
 // Choir elevation glow glides smoothly up and down the gothic nave on melody + melodyPitch
 float choirY=1.35*instPitchSigned();
 float choirBand=exp2(-3.4*(p.y-choirY)*(p.y-choirY))*iMel;
 float clerestory=sat(.30+.78*p.y)*(.55+.45*cos(16.*p.y+11.*(p.x-p.z)));
 float lancetSnare=iSnare*(.65*stone+.85*clerestory);
 float leadShim=.5+.5*sin(28.*t+3.6*uInstPhase.w+10.*(p.x+p.z));
 leadShim*=leadShim;
 float hatFil=iHat*(trim*(1.-pane)+.55*pane)*(.35+.95*leadShim);
 vec3 baseCol=mix(.075*primary+gold*(.03+.06*trim),stained*(.10+.18*t),pane);
 baseCol+=mix(gold,stained,.42)*(.16*choirBand)+gold*(.11*lancetSnare)+mix(gold,film,.55)*(.08*hatFil);
 vec3 edgeCol=mix(leading,stained,pane);
 edgeCol=mix(edgeCol,mix(vec3(1.,.86,.48),gold,.45),sat(.55*lancetSnare+.45*hatFil));
 return coat(baseCol,edgeCol,
             min(1.,mix(.90,.86,pane)+.08*lancetSnare+.07*hatFil),
             sat(mix(.07+.22*trim,1.,pane)+.14*iChord*trim),
             mix(.72+.42*trim,1.35,pane)+.85*choirBand+.95*lancetSnare+1.05*hatFil);`,
`vec3 copper=vec3(1.,.31,.048), blue=vec3(.029,.31,1.);
 vec3 chakra=.53+.47*cos(TAU*(vec3(.0,.667,.333)+.776*t));
 chakra=chakra*chakra+.035;
 float py=p.y*1.15;
 float cStem=m>2.5&&m<3.5 ? chakraVoice(floor(t*6.+.5)-3.) : chakraSpan(py);
 float idaSig=(iBass+.55*iKick)*(.45+.55*sin(6.5*py-2.4*uInstPhase.x));
 float pingSig=(iMel+.55*iSnare)*(.45+.55*sin(6.5*py-2.6*uInstPhase.y));
 float ringSig=py>1.12 ? iHat*(.55+.45*sin(14.*p.x+3.2*uInstPhase.w))
                       : (.60*iChord*(.5+.5*sin(5.*py-1.8*uInstPhase.z))+.55*iMel*(.5+.5*cos(6.*p.x+2.*uInstPhase.y)));
 float chanBoost=m<.5 ? .55*cStem+.35*iChord :
                (m<1.5 ? idaSig :
                (m<2.5 ? pingSig :
                (m<3.5 ? 1.25*cStem : (.85*ringSig+.55*iHat*step(1.12,py)))));
 vec3 side=m<.5?mix(copper,blue,smoothstep(-.4,.4,p.x)):
           (m<1.5?copper:(m<2.5?blue:(m<3.5?chakra:accent)));
 vec3 liveCol=m>2.5&&m<3.5 ? mix(chakra,vec3(1.,.94,.80),.28*sat(cStem))
            : (m>3.5&&py>1.12 ? mix(accent,vec3(1.,.96,.92),.45*sat(iHat)) : mix(side,chakra,.32*sat(chanBoost)));
 float lit=step(.5,m);
 return coat(.05*primary+liveCol*(.03+.30*lit+.28*chanBoost),
             mix(liveCol,accent,.22*(1.-lit)),
             min(1.,.86+.09*sat(chanBoost)),
             .42+.14*sat(chanBoost),
             .50+1.05*lit+1.45*chanBoost);`,
`float rail=step(1.5,m);
 float pitchP=instPitch(), pitchS=instPitchSigned();
 float dichOrder=2.4*t+1.9*fresnel+.90*pitchS+.32*sin(16.*t-2.8*uInstPhase.w+5.*(p.x-p.y));
 vec3 dichroic=.5+.5*cos(TAU*(dichOrder+vec3(.0,.33,.67)));
 dichroic*=dichroic;
 float irid=sat(.72*iHat+.62*pitchP);
 vec3 fibre=mix(mix(accent,secondary,t),film,.50);
 fibre=mix(fibre,mix(film,dichroic,.65),irid*(.42+.58*sat(3.*fresnel)));
 // Snare triggers crisp internal crystal prism specular flashes; rail is polished metal.
 float facet=sat(cos(18.*t+9.*(p.x-p.z))*cos(14.*p.y+11.*p.z));
 float pf2=facet*facet;
 float prismFlash=iSnare*pf2*pf2;
 float snareRim=iSnare*(.28+1.10*fresnel);
 vec3 metal=mix(accent,vec3(1.,.95,.86),.25+.55*fresnel+.20*iSnare);
 vec3 baseCol=mix(mix(primary,secondary,t)*.13,accent*.07,rail);
 baseCol+=dichroic*(.11*irid*(1.-rail))+vec3(1.,.97,.90)*(.22*prismFlash*(1.-.5*rail));
 vec3 edgeCol=mix(fibre,metal,rail);
 edgeCol=mix(edgeCol,vec3(1.,.98,.94),sat(.55*prismFlash+.35*snareRim));
 return coat(baseCol,edgeCol,
             min(1.,mix(.93,1.,rail)+.06*(iSnare+iHat)),
             sat(mix(1.,.08,rail)+.18*irid*(1.-rail)),
             mix(.98,.62,rail)+.85*irid+1.35*prismFlash+.65*snareRim);`,
`float seed=step(1.5,m);
 float pitchP=instPitch();
 vec3 petal=mix(primary,secondary,sat(.08+.62*m+.22*t));
 vec3 nectar=mix(accent,vec3(1.,.54,.12),.51);
 float spireHigh=seed*sat(1.8*(p.y-.22))*pitchP;
 float binduShim=.5+.5*sin(18.*p.y-3.2*uInstPhase.y+9.*(p.x+p.z));
 vec3 binduCol=mix(nectar,vec3(1.,.93,.76),.48*spireHigh*(.5+.5*binduShim));
 float glitWave=.5+.5*sin(32.*t-3.8*uInstPhase.w+15.*(p.x-p.z));
 float glit2=glitWave*glitWave;
 float veinGlit=(1.-seed)*(iHat*glit2*glit2*(.45+.75*t)+iSnare*(.35+.65*t*t));
 vec3 baseCol=mix(petal*(.09+.20*t*t),binduCol*.16,seed);
 baseCol+=mix(nectar,film,.38)*(.09*veinGlit)+binduCol*(.22*spireHigh);
 vec3 edgeCol=mix(mix(petal,film,.24),mix(binduCol,film,.18+.22*pitchP),seed);
 edgeCol=mix(edgeCol,vec3(1.,.95,.82),sat(.50*veinGlit+.45*spireHigh));
 return coat(baseCol,edgeCol,
             min(1.,mix(.62,.88,seed)+.22*sat(veinGlit)+.10*spireHigh),
             mix(.55,.38,seed)+.10*iChord*(1.-seed),
             mix(.66,1.25,seed)+1.35*veinGlit+1.20*spireHigh);`,
`float strataShift=.12*iChord*sin(uInstPhase.z)-.09*iBass*cos(uInstPhase.x);
 vec3 pigment=mix(primary,secondary,smoothstep(-.45,.31,p.y+.1*sin(phase)+strataShift));
 pigment=mix(pigment,vec3(.84,.018,.006),.58*step(.5,m));
 pigment=mix(pigment,mix(accent,vec3(.99,.44,.036),.61),.83*step(1.5,m));
 // Obsidian carries no pigment, only a hard sheen and a burning fault.
 float black=step(3.5,m), molten=step(1.5,m)*(1.-black);
 vec3 ember=mix(vec3(1.,.16,.02),accent,.22);
 float knifeSlash=(.75*iSnare+.55*iMel)*(.35+.65*t);
 float fieldGlow=(.45*iChord+.35*iBass)*(1.-black);
 float w1=sin(17.*p.x+6.*sin(5.5*p.y+.38*uInstPhase.w)+10.*p.z);
 float w2=cos(21.*p.y-7.*cos(4.8*p.x-.44*uInstPhase.w)+8.5*p.z);
 float drip=sat(1.-6.8*abs(w1*w2));
 drip*=drip;
 float dripShim=iHat*drip*(.45+.55*sin(13.*(p.x-p.y)+3.6*uInstPhase.w));
 vec3 metalDrip=mix(vec3(1.,.88,.62),accent,.32);
 vec3 baseCol=mix(pigment*(.16+.24*t+.12*fieldGlow),vec3(.006,.0055,.007)*(.6+.8*t),black);
 baseCol+=mix(ember,pigment,.35)*(.16*knifeSlash*molten)+metalDrip*(.20*dripShim);
 vec3 edgeCol=mix(mix(pigment,accent,.25),ember,black);
 edgeCol=mix(edgeCol,metalDrip,sat(.65*dripShim+.35*iSnare*molten));
 return coat(baseCol,edgeCol,
             min(1.,mix(.52+.36*molten,.94,black)+.28*sat(dripShim)+.14*iSnare),
             .06+.08*sat(dripShim),
             mix(.58+.30*molten,.95,black)+.95*knifeSlash+1.25*dripShim+.35*fieldGlow);`,
`float pitchP=instPitch();
 float tendrilWave=m*(iMel+.65*pitchP)*(.45+.55*sin(8.5*p.y-2.6*uInstPhase.y));
 vec3 sp=sin(25.*p+vec3(1.6,-2.0,1.3)*uInstPhase.w);
 float twinkle=sat(sp.x*sp.y*sp.z);
 twinkle*=twinkle*twinkle;
 float sporeMist=(.5+.5*sin(6.5*p.x-5.2*p.y+5.8*p.z-1.8*uInstPhase.w))*(.5+.5*cos(9.*t+2.4*uInstPhase.w));
 float bioSpark=iHat*(.90*twinkle+.35*sporeMist)+iSnare*(.65*twinkle+.40*(.4+.6*m));
 vec3 bioCol=mix(accent,film,.48);
 vec3 baseCol=mix(secondary,primary,t)*(.10+.14*t+.09*(iChord+.7*iBass)*(1.-m));
 baseCol+=bioCol*(.18*tendrilWave+.15*bioSpark);
 vec3 edgeCol=mix(mix(accent,secondary,.45),film,.16+.26*sat(tendrilWave+bioSpark));
 return coat(baseCol,edgeCol,
             min(1.,.56+.24*sat(bioSpark+.5*tendrilWave)),
             .40+.14*sat(iChord+.6*iHat),
             .60+.45*m+1.15*tendrilWave+1.30*bioSpark);`,
`float pitchP=instPitch();
 float latHarm=sat(.55*iPoly+.55*iChord);
 vec3 giltCol=mix(vec3(1.,.75,.22),accent,.32);
 float giltWave=.5+.5*sin(20.*t-3.4*uInstPhase.w+9.*(p.x+p.z));
 float gilt=sat(.68*pitchP+.72*iHat)*(.42+.58*giltWave);
 float kGrid=sat(cos(15.*p.x+6.*p.y)*cos(15.*p.z-6.*p.y));
 float k2=kGrid*kGrid;
 float sutureFlash=iSnare*(k2*k2*(.65+.55*(1.-m))+.45*m);
 vec3 baseCol=mix(primary,secondary,m)*(.10+.10*t+.07*latHarm);
 baseCol+=giltCol*(.14*gilt+.22*sutureFlash);
 vec3 edgeCol=mix(mix(accent,primary,.40*t),film,.22*(1.-m)+.18*latHarm*(1.-m));
 edgeCol=mix(edgeCol,giltCol,sat(.62*gilt+.48*sutureFlash));
 return coat(baseCol,edgeCol,
             min(1.,.88+.09*sat(gilt+sutureFlash)),
             sat(.46*(1.-.75*m)+.12*latHarm*(1.-m)),
             .66+.24*t+.20*m+.75*latHarm+1.05*gilt+1.30*sutureFlash);`
];

const lighting = `
vec3 primary, secondary, accent, film;
float fresnel;
struct Coat { vec3 base; vec3 edge; float gloss; float glass; float glow; };
Coat coat(vec3 base,vec3 edge,float gloss,float glass,float glow){
    return Coat(base,edge,gloss,glass,glow);
}
SURFACES
float band(float x,float width){ return exp2(-x*x/(width*width)); }
// Soft knee on the brightest channel: colour ratios survive, the peak
// approaches 5 and the slope stays continuous at 2.5.
vec3 compress(vec3 c){
    float peak=max(c.r,max(c.g,c.b));
    float over=max(peak-2.5,0.);
    return c*((peak-over+over/(1.+.4*over))/max(peak,1.e-4));
}
float ggx(float nh,float a){
    float a2=a*a, k=nh*nh*(a2-1.)+1.;
    return .318*a2/max(k*k,1.e-5);
}
// A dark museum room: one louvred ceiling panel and two tall slits. The
// room itself stays near black, which is what gives polish its depth.
vec3 gallery(vec3 r,float rough){
    float wide=.035+.30*rough;
    float louvre=.55+.45*cos(31.*r.y+5.*r.x+.4*phase)*(1.-sat(2.2*rough));
    float ceiling=band(dot(r,vec3(.27,.85,.39))-.70,wide)*louvre;
    float tall=band(dot(r,vec3(.84,-.16,.52))+.37,.6*wide)*sat(.75+.9*r.y);
    float slit=band(dot(r,vec3(-.62,.10,.78))-.55,.35*wide);
    return uColVoid+.030*mix(primary,secondary,.5+.5*r.y)+vec3(1.,.93,.82)*ceiling+
           .75*mix(accent,vec3(1.),.35)*tall+.55*mix(secondary,vec3(.8,.9,1.),.3)*slit;
}
vec3 illuminate(vec3 p,vec3 rd,vec3 n,vec4 hit,float curve,float ao,float thin,float pixel,vec3 other){
    float t=mix(sat(hit.z),sat(other.y),other.x);
    float facing=sat(-dot(rd,n));
    float rim=(1.-facing)*(1.-facing);
    fresnel=rim*rim*(1.-facing);
    vec3 r=reflect(rd,n);
    float light=uLight, spark=lean.w;
    // Thin-film order drifts over the surface. Squaring and tinting keeps the
    // interference saturated and inside the palette instead of pastel.
    float ripple=sin(9.*t+2.3*p.y-1.9*phase)+sin(5.3*p.x-4.1*p.z+1.3*phase);
    float path=.92*(1.-facing)+t*optics.x+curve*optics.z+.12*p.y+optics.y+(.035+.02*spark)*ripple;
    primary=uColPrimary; secondary=uColSecondary; accent=uColAccent;
    film=.5+.5*cos(TAU*(path+vec3(.02,.35,.68)));
    film=film*film*(.30+1.05*mix(secondary,accent,film.g));
    MATERIAL
    float glass=sat(mat.glass*(.30+.95*light)+.20*optics.w*mat.glass);
    float gloss=mat.gloss*(.42+.62*light);
    gloss=min(gloss,1.);
    float ridge=sat(1.2*curve), crevice=sat(-1.2*curve);
    // A pulse of light that travels along each structure.
    float run=.5+.5*sin(11.*t-2.4*phase+.8*p.y);
    run*=run;
    // A seam widened to the pixel footprint keeps its integrated energy.
    float nativeWidth=emission.y*.58, filteredWidth=nativeWidth+pixel*.69;
    float seam=band(hit.y,filteredWidth)*nativeWidth/filteredWidth;
    float halo=.045*band(hit.y,.018+pixel);
    // Velvet body: wrapped key, a trace of sky, nothing else in the dark.
    vec3 key=vec3(-.511,.703,.495);
    float wrap=sat(.86*dot(n,key)+.14);
    vec3 velvet=mat.base*(.012+.78*wrap*wrap+.05*sat(.5+.5*n.y)+.10*uPulse.x)*emission.z;
    float grain=fract(52.982*fract(dot(floor(p*390.),vec3(.06711,.005837,.1181))));
    // Settle to the mean once a pixel spans several grain cells.
    grain=mix(grain,.5,smoothstep(1.,3.,pixel*780.));
    velvet*=.86+.28*grain;
    // Measured thinness lets light through petals, glass and lace. Thick
    // parts absorb twice and fall back to the deep version of the colour.
    float behind=sat(dot(rd,unit(key+.45*n)));
    vec3 blood=mix(mat.edge*mat.edge,mat.edge,thin);
    vec3 scatter=blood*thin*(.05+.55*behind*behind+.26*rim)*(.22+.72*light+.40*uPulse.x+.25*uPulse.w);
    // Two lamps with a real micro-facet lobe plus the room.
    float rough=mix(.46,.10,gloss)+.12*ridge;
    vec3 f0=mix(mat.edge*(.28+.45*gloss),vec3(.055),glass);
    vec3 F=f0+(1.-f0)*fresnel;
    vec3 lamp=unit(vec3(.8*sin(.23*phase),.30,-.8*cos(.23*phase)));
    float sun=.30*sat(dot(n,key))*ggx(sat(dot(n,unit(key-rd))),rough);
    float kick=.22*sat(dot(n,lamp))*ggx(sat(dot(n,unit(lamp-rd))),rough+.05);
    vec3 reflected=F*(gallery(r,rough)*emission.w+(vec3(1.,.93,.80)*sun+mix(secondary,vec3(1.),.4)*kick)*(.55+.9*light+.7*spark));
    reflected+=film*fresnel*(.12+.55*glass)*(.35+light+.5*uPulse.z);
    // Interference inside the body, read along the refracted ray.
    vec3 z=(p+.22*refract(rd,n,.72))*7.;
    vec3 c1=sin(z+1.9*sin(.61*z.yzx+.55*phase)-.4*phase);
    vec3 c2=sin(2.3*z.zxy-1.6*c1.yzx+.7*phase);
    float caustic=sat(1.-.6*abs(dot(c1,c2.yzx)));
    caustic*=caustic; caustic*=caustic; caustic*=caustic;
    caustic=mix(caustic,.12,smoothstep(.015,.05,pixel));
    vec3 refracted=film*glass*(.03+.42*caustic*(.3+.7*run))*(.22+.85*light+.55*uPulse.z)*(.35+.65*facing);
    // Filigree: veins carry the pulse, creases ignite on snare and drop.
    vec3 glow=mat.edge*mat.glow*(seam*(.28+1.20*run)+halo*(.5+run))*emission.x*(.35+.85*light+.75*spark);
    glow+=mat.edge*crevice*(.025+.30*spark)*(.3+.7*run)+mat.edge*ridge*(.03+.10*uPulse.x);
    if(uRift.w>.001){
        float rD=length(p-riftW.xyz);
        float shellR=uRiftMeta.z*2.35;
        float rPow=sat(uRift.w);
        float rCrest=exp(-18.*(rD-shellR)*(rD-shellR))*rPow;
        float rZone=(1.-smoothstep(shellR-.45,shellR+.30,rD))*rPow;
        vec3 rHue=.55+.45*cos(TAU*(uRiftMeta.x*.173+rD*1.35-uRift.z*.45+vec3(.0,.30,.66)));
        vec3 rCore=mix(vec3(1.,.78,.28),rHue,.58);
        float rSeam=band(hit.y,filteredWidth*1.45+pixel*.5);
        float rCrack=(.85*rSeam+.28*crevice)*rZone*(.45+.95*rCrest);
        float rWave=rCrest*(.32+1.25*rSeam+.35*fresnel);
        glow+=compress(rCore*(1.85*rCrack+1.65*rWave)*(.45+.55*ao));
    }
    return (velvet+scatter+compress(reflected)+refracted)*ao+compress(glow)*(.42+.58*ao);
}
`;

const march = `
void main(){
    float stride=operators.x;
    if(uRift.w>.001) stride/=(1.+.52*sat(uRift.w));
    vec3 ro=eye, rd=normalize(ray);
    float center=-dot(ro,rd);
    float radial2=max(dot(ro,ro)-center*center,0.);
    float travel=.002;
    float farT=length(ro)+9.;
    float footprint=operators.y;
    // Keep material, normal and occlusion registers out of the long search.
    // Only the accepted hit needs a seam, orbit trap and material.
    float eps=.001, aura=0., orientation=1.;
    float lastTravel=travel, lastGap=0.;
    bool refined=false;
    bool found=false;
    for(int i=0;i<64;i++){
        eps=max(.00034,travel*footprint*.68);
        vec3 blend;
        float d=scene(ro+travel*rd,blend).x;
        if(i==0 && d<0.) orientation=-1.;
        float gap=d*orientation;
        aura+=exp2(-32.*abs(gap))*min(.085,abs(gap)*stride);
        float tolerance=eps*(1.+3.2*smoothstep(46.,63.,float(i)));
        if(gap<-eps && !refined && i<63){
            refined=true;
            travel=mix(lastTravel,travel,clamp(lastGap/(lastGap-gap),.05,.95));
        } else if(gap<=tolerance){
            found=true;
            break;
        } else {
            lastTravel=travel; lastGap=gap;
            travel+=gap*stride;
        }
        if(travel>farT) break;
    }
    // Squared haze stays a coloured breath: it never lifts the blacks to grey.
    vec3 haze=mix(uColPrimary,uColSecondary,sat(.5+.64*(uv.y-.5)+.42*(uv.x-.5)));
    haze*=haze;
    vec3 rgb=uColVoid+haze*(.016*exp2(-1.85*radial2)+
        (.060*aura)*(.36+uLight+.42*uPulse.x+.38*uPulse.w));
    if(found){
        vec3 pos=ro+travel*rd, other, n=vec3(0.);
        vec4 hit=scene(pos,other);
        float curvature=0., ao=0., thin=0., slope=1.;
        float h=max(.00054,eps);
        // Four taps for the normal, two outward for occlusion and one inward
        // that measures how soon the ray of light would leave again. The slope
        // of the field turns its safe steps back into true lengths.
        for(int stage=1;stage<=7;stage++){
            float reach=stage==5?.045:(stage==6?.155:-.11);
            vec2 bits=vec2(ivec2(stage-1,(stage-1)>>1)&ivec2(1))*2.-1.;
            vec3 axis=vec3(bits.x*bits.y,bits.y,bits.x);
            vec3 off=stage<=4?axis*h:n*reach;
            vec3 blend;
            float d=scene(pos+off,blend).x;
            if(stage<=4){
                n+=axis*d;
                curvature+=d-hit.x;
                if(stage==4){
                    slope=clamp(.25*length(n)/h,.25,1.5);
                    n=unit(n)*orientation;
                }
            } else if(stage<=6){
                ao+=sat(1.-orientation*d/(reach*slope))*(stage==5?.45:.55);
            } else thin=sat(1.+orientation*d/(.11*slope));
        }
        curvature=clamp(curvature*.24*orientation/(h*slope),-1.,1.);
        ao=pow(max(.09,1.-.86*ao),1.38);
        // Aerial perspective: only what lies behind the centre recedes.
        float recede=exp2(-.20*max(travel-length(ro),0.));
        rgb+=recede*illuminate(pos,rd,n,hit,curvature,ao,thin,eps,other);
    }
    color=vec4(rgb,1.);
}`;

function build(a,b){
    const ids=a===b?[a]:[a,b];
    for(const id of ids) if(!Number.isInteger(id)||!fields[id]) throw new RangeError('Invalid anatomy '+id);
    const scene=`
// The result keeps the trap and material of A; other carries the blend
// weight plus the trap and material of B. Material ids are never mixed.
vec4 scene(vec3 p,out vec3 other){
    float w;
    vec4 q=warp(p,w);
    vec4 fieldA=${names[a]}(q,w);
    ${a===b?'other=vec3(0.); vec4 result=fieldA;':`
    vec4 fieldB=${names[b]}(q,w);
    float s = clamp(uMorph + 0.64 * uMorph * (1.0 - uMorph) * sin(length(p) * 2.0 - uMorph * 6.2831853), 0.0, 1.0);
    other=vec3(s,fieldB.zw);
    vec4 result=vec4(mix(fieldA.xy,fieldB.xy,s),fieldA.zw);
    // Preserve thin structures through the midpoint via bounded near-surface smooth union:
    // empty space stays obsidian void and never collapses solid when fields differ in extent.
    float dMix=mix(fieldA.x,fieldB.x,s);
    float dUnion=smin(fieldA.x,fieldB.x,.26);
    float nearSurf=1.-smoothstep(.15,.85,min(abs(fieldA.x),abs(fieldB.x)));
    result.x=mix(dMix,dUnion,4.*s*(1.-s)*.74*nearSurf);`}
    // Smooth spherical camera-clearance shield: geometry can NEVER slice into the lens!
    result.x=smax(result.x,.52-length(p-eye),.12);
    return result;
}`;
    const coats=ids.map(i=>`Coat surface${i}(vec3 p,float t,float m){${materials[i]}}`).join('\n');
    const material=`Coat mat=surface${a}(p,sat(hit.z),hit.w);`+(a===b?'':`
    Coat nextMat=surface${b}(p,sat(other.y),other.z);
    float s=other.x;
    mat=coat(mix(mat.base,nextMat.base,s),mix(mat.edge,nextMat.edge,s),
        mix(mat.gloss,nextMat.gloss,s),mix(mat.glass,nextMat.glass,s),mix(mat.glow,nextMat.glow,s));`);
    return fragment+common+ids.map(i=>fields[i]).join('\n')+scene+
        lighting.replace('SURFACES',coats).replace('MATERIAL',material)+
        march;
}

export function buildFamilyShader(familyA){ return build(familyA,familyA); }
export function buildPairShader(familyA,familyB){ return build(familyA,familyB); }

// Fuse the half-size bright pass into the horizontal Gaussian pass.
export function buildBloomShader(horizontal){
    return fragment+`
uniform highp sampler2D uSource;
vec3 sampleBloom(vec2 p){
    vec3 c=texture(uSource,p).rgb;
    ${horizontal?`float lum=dot(c,vec3(.2126,.7152,.0722));
    c*=max(0.,lum-.85)/max(lum,.001);`:''}
    return c;
}
void main(){
    vec2 stepUV=${horizontal?'vec2(2.,0.)':'vec2(0.,1.)'}/vec2(textureSize(uSource,0));
    vec3 b=sampleBloom(uv)*.227027;
    b+=.316216*(sampleBloom(uv+stepUV*1.384615)+sampleBloom(uv-stepUV*1.384615));
    b+=.070270*(sampleBloom(uv+stepUV*3.230769)+sampleBloom(uv-stepUV*3.230769));
    color=vec4(b,1.);
}`;
}

export const compositeShader=fragment+`
uniform highp sampler2D uSource,uBloom;
uniform float uLight,uTime;
uniform vec4 uAudio,uPulse,uPointer,uPointerVel,uRift,uRiftMeta;
vec3 aces(vec3 x){
    return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
float pluma(vec3 rgb){
    float y=max(0.,dot(rgb,vec3(.2126,.7152,.0722)));
    return sqrt(y/(1.+y));
}
mat2 rRot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float rHash21(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
}
vec2 rHash22(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.xx+p3.yz)*p3.zy);
}
vec3 riftDimension(vec2 rp,float rSeed,float riftTear,float riftCharge,float tNow){
    float pScale=1./max(.24,.20+.14*riftCharge+.22*riftTear);
    vec2 q=rp*pScale+vec2(sin(tNow*.23+rSeed*1.7),cos(tNow*.19+rSeed*2.3))*.09;
    float qR=length(q)+1.e-4;
    float qA=atan(q.y,abs(q.x)<1.e-6?1.e-6:q.x);
    float pt=tNow*(.65+.28*riftCharge)+rSeed*3.17;
    int dimId=int(mod(floor(abs(rSeed)),5.));
    if(dimId==0){
        // Golden-Cyan Hyper-Cathedral KIFS Tunnel
        vec3 col=vec3(.008,.014,.042);
        float zScroll=pt*.58;
        float glowAcc=0., goldAcc=0.;
        for(int i=0;i<6;i++){
            float fi=float(i);
            float z=fract(fi*.166667-zScroll*.28);
            float persp=1./max(z*1.65+.09,.09);
            float fade=smoothstep(0.,.18,z)*(1.-smoothstep(.72,1.,z));
            vec2 tp=rRot(fi*.26+pt*(.14-.02*fi)+rSeed*.31)*q*persp*.52;
            tp=abs(tp);
            if(tp.y>tp.x) tp=tp.yx;
            tp=abs(rRot(.392699)*tp);
            float arch=abs(length(tp-vec2(.42,.18))-.38);
            float rib=min(abs(tp.x-.28),abs(tp.y-.14));
            float lancet=exp(-min(arch,rib)*34.)*fade;
            float fine=exp(-abs(length(tp)-.55)*28.)*fade;
            glowAcc+=lancet*(.45+.55*z)+fine*.38;
            goldAcc+=exp(-rib*52.)*fade*(.5+.5*sin(fi*2.1+pt*1.8));
        }
        float spoke=abs(sin(qA*8.+log(qR)*2.2-pt*.55));
        float roseBeam=exp(-spoke*16.)*exp(-qR*.55);
        float g2=clamp(glowAcc*.24,0.,1.);
        col+=vec3(.06,.78,1.)*(glowAcc*.52+roseBeam*.36);
        col+=vec3(1.,.68,.16)*(goldAcc*.68+exp(-qR*3.6)*.34);
        col+=vec3(1.,.94,.82)*(exp(-qR*11.)*.52+g2*g2*.28);
        return col;
    } else if(dimId==1){
        // Obsidian Bismuth Crystal Abyss
        vec3 col=vec3(.009,.008,.018);
        vec3 sheenAcc=vec3(0.);
        float rimAcc=0.;
        for(int i=0;i<4;i++){
            float fi=float(i);
            float z=fract(fi*.25-pt*.15);
            float persp=1./max(z*1.85+.14,.14);
            float fade=smoothstep(0.,.16,z)*(1.-smoothstep(.76,1.,z));
            vec2 bp=rRot(fi*.48+rSeed*.73+sin(pt*.35+fi)*.12)*q*persp*.42;
            float sq=max(abs(bp.x),abs(bp.y));
            float sq2=max(abs(bp.x+bp.y)*.70710678,abs(bp.x-bp.y)*.70710678);
            float terr=mix(sq,sq2,step(.5,fract(fi*.5+.1)));
            float stepId=floor(terr*5.);
            float stepF=fract(terr*5.);
            float edge=(1.-smoothstep(0.,.085,min(stepF,1.-stepF)))*fade;
            float bevel=smoothstep(.08,.45,stepF)*(1.-smoothstep(.55,.92,stepF));
            float filmOrd=stepId*.34+fi*.29+pt*.18+.22*(bp.x-bp.y);
            vec3 bis=.52+.48*cos(6.2831853*(filmOrd+vec3(.0,.28,.64)));
            bis*=bis;
            sheenAcc+=bis*(edge*.85+bevel*fade*.22);
            rimAcc+=edge*(.45+.55*step(.65,fract(stepId*.37+fi*.2)));
        }
        col+=sheenAcc*.92+vec3(1.,.74,.24)*(rimAcc*.28+exp(-qR*6.5)*.65);
        return col;
    } else if(dimId==2){
        // Cosmic Sri-Yantra Nebula
        vec3 col=vec3(.012,.005,.044);
        vec2 np=rRot(pt*.07+rSeed)*q;
        float neb1=sin(np.x*2.8+sin(np.y*3.1+pt*.25))*cos(np.y*2.4-cos(np.x*2.7-pt*.18));
        float neb2=sin((np.x+np.y)*4.2-pt*.22)*cos((np.x-np.y)*3.6+neb1*1.4);
        float cloud=clamp(.5+.5*(.65*neb1+.35*neb2),0.,1.);
        col+=mix(vec3(.16,.04,.46),vec3(.76,.16,.54),cloud)*(cloud*cloud*.55*exp(-qR*.32));
        col+=vec3(.08,.42,.88)*(clamp(.5+.5*neb2,0.,1.)*.22*exp(-qR*.45));
        for(int i=0;i<2;i++){
            float fi=float(i);
            float sZoom=fract(fi*.5-pt*.065);
            vec2 sp=rRot(fi*1.1+rSeed*.4)*q*mix(10.,26.,1.-sZoom);
            vec2 sc=floor(sp), sf=fract(sp)-.5;
            vec2 sh=rHash22(sc+rSeed*3.7+fi*19.3)-.5;
            float sd=length(sf-sh*.62);
            float spark=step(.72,rHash21(sc+fi*7.1+rSeed))*exp(-sd*sd*210.);
            float sFade=smoothstep(0.,.2,sZoom)*(1.-smoothstep(.78,1.,sZoom));
            col+=mix(vec3(.75,.86,1.),vec3(1.,.78,.48),rHash21(sc+13.1))*(spark*sFade*1.65);
        }
        vec2 yp1=rRot(pt*.24)*q, yp2=rRot(-pt*.19+.5236)*q;
        float triUp1=abs(max(-yp1.y,.8660254*abs(yp1.x)+.5*yp1.y)-.34);
        float triDn1=abs(max( yp1.y,.8660254*abs(yp1.x)-.5*yp1.y)-.34);
        float triUp2=abs(max(-yp2.y,.8660254*abs(yp2.x)+.5*yp2.y)-.56);
        float triDn2=abs(max( yp2.y,.8660254*abs(yp2.x)-.5*yp2.y)-.56);
        float yLine=min(min(triUp1,triDn1),min(triUp2,triDn2));
        float lotusR=abs(qR-.66-.048*cos(12.*(qA-pt*.16)));
        col+=vec3(1.,.72,.22)*(exp(-yLine*62.)*.92+exp(-abs(qR-.46)*52.)*.48);
        col+=vec3(.92,.36,.92)*(exp(-lotusR*54.)*.72);
        col+=vec3(1.,.92,.70)*(exp(-qR*14.)*.62);
        return col;
    } else if(dimId==3){
        // Hyperbolic Liquid-Mercury Escher Vault
        vec3 col=vec3(.012,.016,.028);
        vec2 hz=q/(.85+.28*qR*qR);
        float mAcc=0., arcAcc=0.;
        for(int i=0;i<5;i++){
            float fi=float(i);
            hz=rRot(pt*.14+fi*.6283185+rSeed*.19)*hz;
            float d2=max(dot(hz,hz),.16);
            hz=clamp(abs(hz/d2)-vec2(.88+.08*sin(pt*.4+fi),.52),vec2(-4.),vec2(4.));
            float rib=abs(sin(hz.x*3.1+pt*.35)*cos(hz.y*3.1-pt*.28));
            arcAcc+=exp(-rib*11.)*.28;
            mAcc+=abs(length(hz)-.65);
        }
        vec3 mNorm=vec3(sin(hz.x*4.5+hz.y*2.2+pt*.8)*.45,cos(hz.y*4.8-hz.x*2.5-pt*.65)*.45,1.);
        mNorm*=inversesqrt(max(dot(mNorm,mNorm),1.e-6));
        float fres=1.-max(mNorm.z,0.);
        vec3 opal=.54+.46*cos(6.2831853*(mAcc*.22+fres*1.4+pt*.12+vec3(.02,.36,.72)));
        float spec=max(dot(mNorm,vec3(-.48,.66,.58)),0.);
        spec*=spec; spec*=spec; spec*=spec;
        col+=mix(vec3(.55,.62,.78),opal,.62)*(.18+.68*fres+arcAcc*.95);
        col+=vec3(.96,.98,1.)*(spec*1.15+exp(-qR*6.)*.55);
        return col;
    }
    // dimId == 4: Sapphire-Magenta Quantum Lattice
    vec3 col=vec3(.006,.012,.056);
    float pz=.72/max(qR+.04,.04);
    float twist=qA+.28*sin(pz*.42-pt*.6)+pt*.16;
    vec2 lUv=vec2(twist*(12./6.28318530718),pz-pt*1.35);
    vec2 lCell=abs(fract(lUv)-.5);
    float strut=min(lCell.x,lCell.y);
    float diag=abs(fract((lUv.x+lUv.y)*.5)-.5);
    float fog=exp(-qR*.22)*(1.-exp(-qR*7.5));
    float pLane=sin(lUv.y*1.6-pt*2.8+2.*sin(twist*3.));
    float syn=pLane*pLane; syn*=syn; syn*=syn;
    vec2 lUv2=vec2((qA-pt*.22)*(6./6.28318530718),pz*.55-pt*.85);
    vec2 lC2=abs(fract(lUv2)-.5);
    float spire=min(lC2.x,lC2.y);
    float node=exp(-length(lC2)*14.);
    col+=vec3(.08,.56,1.)*(exp(-strut*26.)*.78+exp(-diag*30.)*.36)*fog;
    col+=vec3(1.,.14,.72)*(exp(-strut*20.)*syn*.95+exp(-spire*34.)*.48)*fog;
    col+=vec3(.80,.92,1.)*(node*.72*fog+exp(-qR*12.)*.58);
    return col;
}
void main(){
    vec2 res=vec2(textureSize(uSource,0));
    vec2 invRes=1./res;
    float asp=res.x/max(res.y,1.);
    // Universal liquid-glass mouse-hover ripple wake across all 34 worlds (exactly zero when idle!).
    vec2 sampleUv=uv;
    vec2 ptrDir=vec2(0.);
    float ptrCrest=0.;
    if(uPointer.z>.001){
        vec2 dp=(uv-uPointer.xy)*vec2(asp,1.);
        float dist=length(dp)+1.e-4;
        vec2 dir=dp/dist;
        ptrDir=dir;
        float energy=uPointer.z*(.38+.75*uPointer.w);
        float ringR=.035+.40*uPointerVel.z;
        float ringFade=smoothstep(0.,.14,uPointerVel.z)*exp(-1.25*uPointerVel.z);
        float ringEnv=exp(-125.*(dist-ringR)*(dist-ringR))*ringFade;
        float localEnv=exp(-22.*dist*dist);
        float ripWave=sin(40.*dist-2.8*uPointer.w)*localEnv*.50+sin(54.*(dist-ringR))*ringEnv;
        vec2 velDrag=clamp(uPointerVel.xy,vec2(-3.),vec2(3.))*localEnv*.0055*uPointer.z;
        vec2 refrOff=(dir*ripWave*.0072*energy-velDrag)/vec2(asp,1.);
        sampleUv=clamp(uv+refrOff,invRes,1.-invRes);
        ptrCrest=clamp((abs(ripWave)*.7+localEnv*.35)*energy,0.,1.);
    }
    // Worldshattering Interdimensional Portal + Faceted Voronoi Crystal Reality Shatter (0 GPU cost when idle!).
    bool riftOn=uRift.w>.001;
    float tearMask=0., tearEdge=1., crackLine=0., crackHalo=0., blastEnv=0., shockBand=0., facetGlint=.5, rimOpen=0., origPaperGuard=1.;
    vec2 rDir=vec2(0.), shardPrism=vec2(0.), riftRp=vec2(0.);
    vec3 shardRnd=vec3(.5);
    float rDist=1., rAng=0.;
    if(riftOn){
        float bg0=dot(texture(uSource,vec2(.05,.05)).rgb,vec3(.2126,.7152,.0722));
        float bg1=dot(texture(uSource,vec2(.95,.05)).rgb,vec3(.2126,.7152,.0722));
        float bg2=dot(texture(uSource,vec2(.05,.95)).rgb,vec3(.2126,.7152,.0722));
        float bg3=dot(texture(uSource,vec2(.95,.95)).rgb,vec3(.2126,.7152,.0722));
        float bgLum=.25*(bg0+bg1+bg2+bg3);
        float bgMin=min(min(bg0,bg1),min(bg2,bg3));
        // Classify paper strictly from the 4 screen corners (never per-pixel rawOrig!) so bright cosmic centers never draw dark paper cracks.
        origPaperGuard=1.-smoothstep(.34,.56,mix(bgLum,bgMin,.35));
        float rSeed=uRiftMeta.x;
        float rCharge=clamp(uRiftMeta.y,0.,1.);
        // Convert NDC-height shock radius (0..2.8) into UV-height units (0..1.4) so composite & polyphonic-ensemble rings align 1:1.
        float rShockR=uRiftMeta.z*.5;
        float rTear=max(0.,uRiftMeta.w);
        float rPwr=clamp(uRift.w,0.,1.5);
        float rPwrN=min(rPwr,1.);
        rimOpen=smoothstep(0.,.08,rTear)*rPwrN;
        riftRp=(uv-uRift.xy)*vec2(asp,1.);
        rDist=length(riftRp)+1.e-4;
        rDir=riftRp/rDist;
        rAng=atan(riftRp.y,abs(riftRp.x)<1.e-6?1.e-6:riftRp.x);
        // Seamless 2D radial-power 3x3 Voronoi crystal shatter (zero atan branch cut anywhere!).
        float radScale=2.95*inversesqrt(rDist+.075);
        vec2 orgWarp=vec2(sin(riftRp.y*8.5+rSeed),cos(riftRp.x*8.5-rSeed*1.37))*.15;
        vec2 vCoord=riftRp*radScale+orgWarp;
        vec2 vCell=floor(vCoord), vFrac=fract(vCoord);
        float d1=9., d2=9.;
        vec2 mr1=vec2(0.), mr2=vec2(0.), bestId=vec2(0.);
        for(int j=-1;j<=1;j++){
            for(int i=-1;i<=1;i++){
                vec2 nb=vec2(float(i),float(j));
                vec2 cid=vCell+nb;
                vec2 seedCell=cid+rSeed*.713;
                vec2 site=nb+(.14+.72*rHash22(seedCell))-vFrac;
                float dSq=dot(site,site);
                if(dSq<d1){
                    d2=d1; mr2=mr1;
                    d1=dSq; mr1=site;
                    bestId=cid;
                } else if(dSq<d2){
                    d2=dSq; mr2=site;
                }
            }
        }
        vec2 bDiff=mr2-mr1;
        float edgeDist=dot(.5*(mr1+mr2),bDiff/max(length(bDiff),1.e-4));
        vec2 rnd=rHash22(bestId+rSeed*1.19);
        float rnd2=rHash21(bestId*2.31+rSeed*.43);
        shardRnd=vec3(rnd,rnd2);
        // Jagged Voronoi-faceted portal aperture opening around uRift.xy.
        float portalBaseR=rTear*(.20+.14*rCharge);
        float toothFreq=6.+mod(floor(rSeed),4.);
        float jagged=.032*sin(rAng*toothFreq+rSeed)+.018*sin(rAng*13.-rSeed*2.4);
        float shardBias=(rnd.x-.42)*.078;
        float portalR=portalBaseR+(shardBias*clamp(portalBaseR*3.5,0.,1.)+jagged*clamp(portalBaseR*2.8,0.,1.));
        tearEdge=rDist-portalR;
        tearMask=rTear>.002?(1.-smoothstep(-.003,.0035,tearEdge)):0.;
        // Hypersonic shockwave ring + blast zone affecting crystal shards.
        float ds=rDist-rShockR;
        shockBand=exp(-85.*ds*ds)*rPwrN*exp(-.55*max(uRiftMeta.z,0.));
        float shardHit=1.-smoothstep(-.04,.08,ds);
        blastEnv=rPwrN*shardHit*exp(-1.35*max(rDist-portalBaseR,0.))*(1.-tearMask);
        float tremble=sin(uRift.z*26.+rnd.x*40.)*.0035*shockBand;
        float shardPush=blastEnv*(.016+.064*rnd.x)*(1.+.35*rCharge)+tremble;
        vec2 shardOff=clamp(mr1/max(radScale,1.),vec2(-.13),vec2(.13));
        float shardRot=blastEnv*(rnd.y-.5)*.24;
        vec2 rotDelta=rRot(shardRot)*shardOff-shardOff;
        vec2 tilt=(rnd-.5)*blastEnv*.036;
        vec3 sNorm=vec3(tilt*20.,1.);
        sNorm*=inversesqrt(max(dot(sNorm,sNorm),1.e-6));
        facetGlint=clamp(dot(sNorm,vec3(-.44,.64,.63)),0.,1.);
        // Inward gravitational lensing around portal lip + hypersonic shockwave distortion.
        float gravEnv=exp(-12.5*max(tearEdge,0.))*clamp(rTear*1.15,0.,1.)*rPwrN;
        float shockWave=sin(ds*55.)*shockBand;
        vec2 riftDisp=(-rDir*shardPush+rotDelta+tilt+rDir*(.044*gravEnv+.028*shockWave))/vec2(asp,1.);
        sampleUv=clamp(sampleUv+riftDisp,invRes,1.-invRes);
        // Per-shard chromatic RGB prism split + razor crystal bevel fracture lines.
        shardPrism=((rnd-.5)*.013*blastEnv+rDir*(.0075*blastEnv+.018*shockBand))/vec2(asp,1.);
        shardPrism*=mix(.32,1.,origPaperGuard);
        float crackThick=clamp(.026/(rDist*4.5+1.)+.0045,.0065,.030);
        float crackReach=shardHit*exp(-1.1*max(rDist-portalBaseR,0.))*rPwrN*(1.-tearMask);
        crackLine=(1.-smoothstep(0.,crackThick,edgeDist))*crackReach;
        crackHalo=exp(-edgeDist/max(crackThick*4.5,.01))*crackReach;
    }
    vec2 r=sampleUv-.5;
    vec3 rawCenter=texture(uSource,sampleUv).rgb;
    float peakCenter=max(rawCenter.r,max(rawCenter.g,rawCenter.b));
    // Protect paper-white graphic grounds from bloom or chromatic washout while letting dark/HDR scenes blaze!
    float paperGuard=1.-smoothstep(.38,.62,peakCenter);
    // Cinema-lens range: refined harmonic prism split driven by snare & melody/air shimmer (no cheap bass flash!)
    float prismAmt=2.2*uLight+paperGuard*(3.8*uPulse.y+2.6*uPulse.z+2.2*uPulse.w);
    vec2 d=r*dot(r,r)*prismAmt*invRes;
    if(ptrCrest>.005){
        d+=ptrDir*ptrCrest*paperGuard*2.8*invRes;
    }
    if(riftOn){
        d+=shardPrism;
    }
    vec3 c=vec3(texture(uSource,clamp(sampleUv+d,invRes,1.-invRes)).r,rawCenter.g,texture(uSource,clamp(sampleUv-d,invRes,1.-invRes)).b);
    // Perceptual FXAA-style edge smoother in compressed luma space: detects both dark-on-dark
    // and bright HDR stair-steps cleanly without blurring fine metallic detail.
    float lC=pluma(rawCenter);
    float lNW=pluma(texture(uSource,sampleUv+vec2(-invRes.x, invRes.y)).rgb);
    float lNE=pluma(texture(uSource,sampleUv+vec2( invRes.x, invRes.y)).rgb);
    float lSW=pluma(texture(uSource,sampleUv+vec2(-invRes.x,-invRes.y)).rgb);
    float lSE=pluma(texture(uSource,sampleUv+vec2( invRes.x,-invRes.y)).rgb);
    float lMin=min(lC,min(min(lNW,lNE),min(lSW,lSE)));
    float lMax=max(lC,max(max(lNW,lNE),max(lSW,lSE)));
    float lRange=lMax-lMin;
    if(lRange>max(.024,.095*lMax)){
        vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),(lNW+lSW)-(lNE+lSE));
        float dirReduce=max((lNW+lNE+lSW+lSE)*.03125,.0078125);
        float rcpDir=1./(min(abs(dir.x),abs(dir.y))+dirReduce);
        dir=clamp(dir*rcpDir,vec2(-3.5),vec2(3.5))*invRes;
        vec3 rgbA=.5*(texture(uSource,sampleUv+dir*.1667).rgb+texture(uSource,sampleUv-dir*.1667).rgb);
        vec3 rgbB=.5*rgbA+.25*(texture(uSource,sampleUv+dir*.5).rgb+texture(uSource,sampleUv-dir*.5).rgb);
        float lB=pluma(rgbB);
        vec3 aa=(lB<lMin||lB>lMax) ? rgbA : rgbB;
        float aaMix=smoothstep(.024,.11,lRange);
        c=mix(c,vec3(aa.r+(c.r-rawCenter.r),aa.g,aa.b+(c.b-rawCenter.b)),aaMix*.88);
    }
    vec3 l=vec3(.2126,.7152,.0722);
    // Chic harmonic radiance driven by melody, chords & hi-hat shimmer (ZERO cheap kick-drum pumping!)
    float bloomGain=.120+.145*uLight+paperGuard*(.12*uPulse.y+.18*uPulse.z+.16*uPulse.w);
    c+=texture(uBloom,sampleUv).rgb*bloomGain;
    // Whisper-fine opalescent glint on the liquid-glass cursor wake crest (ONLY on real geometry, never empty void!).
    float hasScene=smoothstep(.018,.18,peakCenter);
    if(ptrCrest>.01 && paperGuard>.05 && hasScene>.01){
        vec3 sheen=.65+.35*cos(6.2831853*(vec3(.0,.33,.67)+2.2*length(uv-uPointer.xy)+.6*uPointerVel.z));
        c+=sheen*ptrCrest*ptrCrest*paperGuard*hasScene*.12;
    }
    if(riftOn){
        float rSeed=uRiftMeta.x;
        float isPaper=1.-origPaperGuard;
        float rimFlicker=.68+.32*sin(rAng*11.+uTime*4.2+rSeed*1.9)*cos(rAng*7.-uTime*3.1);
        vec3 dichroic=.56+.44*cos(6.2831853*(rSeed*.19+rAng*.3183+uTime*.22+vec3(.0,.31,.67)));
        vec3 crackDarkCol=mix(dichroic,vec3(1.,.82,.36),.45);
        // Subtle 3D glass facet sheen across displaced shards (strictly <= 1.0 on paper!).
        c*=mix(1.,mix(.86+.26*facetGlint,.82+.18*facetGlint,isPaper),blastEnv*(.45+.35*isPaper));
        // Crystal bevel fracture lines: blazing cyan/gold on dark worlds, crisp ink + kintsugi gold on paper!
        c+=crackDarkCol*(crackLine*1.65+crackHalo*.34)*origPaperGuard;
        vec3 crackPaperCol=mix(vec3(.032,.024,.068),vec3(.82,.52,.12),smoothstep(.45,.92,facetGlint)*.75);
        c=mix(c,crackPaperCol,clamp((crackLine*.82+crackHalo*.22)*isPaper,0.,1.));
        // Hypersonic shockwave ring crest dispersion glow.
        c+=dichroic*(shockBand*.62*origPaperGuard);
        c*=1.-shockBand*.16*isPaper;
        // Alternate 4D dimension pouring straight through the torn jagged portal opening!
        if(tearMask>.001){
            vec3 dimCol=riftDimension(riftRp,rSeed,max(0.,uRiftMeta.w),clamp(uRiftMeta.y,0.,1.),uTime);
            float innerLip=exp(-max(-tearEdge,0.)*48.)*rimOpen;
            float innerShadow=smoothstep(0.,.095,-tearEdge);
            dimCol*=.22+.78*innerShadow;
            vec3 dimPaper=dimCol/(1.+.52*dimCol);
            dimCol=mix(dimCol,dimPaper,isPaper);
            vec3 innerPlasma=mix(dichroic,vec3(1.,.84,.38),.38)*innerLip*(.72+.42*rimFlicker);
            dimCol+=innerPlasma*origPaperGuard;
            dimCol=mix(dimCol,vec3(.78,.50,.13),clamp(innerLip*isPaper*.78,0.,1.));
            c=mix(c,dimCol,tearMask);
        }
        // Event-horizon portal rim on outside glass teeth: scorched indigo + antique gold on archival paper!
        float outerEdge=max(tearEdge,0.);
        float rimOuter=exp(-outerEdge*44.)*rimOpen*(1.-tearMask);
        float rimTight=exp(-outerEdge*145.)*rimOpen*(1.-tearMask);
        c+=mix(dichroic,vec3(1.,.90,.55),.42)*rimOuter*(.95+.55*rimFlicker)*origPaperGuard;
        c+=vec3(1.,.96,.84)*(rimTight*1.45*origPaperGuard);
        // On paper sheets: charred obsidian bevel + molten kintsugi gold lip (zero glare blowout!).
        float scorch=exp(-outerEdge*52.)*rimOpen*(1.-tearMask)*isPaper;
        c*=1.-.80*scorch;
        c=mix(c,vec3(.028,.018,.075),clamp(exp(-outerEdge*95.)*rimOpen*(1.-tearMask)*isPaper*.90,0.,1.));
        c=mix(c,vec3(.82,.54,.14),clamp(rimTight*isPaper*.92,0.,1.));
    }
    // Refined harmonic color depth driven by melody & chords (no cheap brightness or vignette pumping!)
    float cy=dot(c,l);
    float satBoost=1.+paperGuard*(.14*uAudio.y+.18*uPulse.z+.14*uPulse.w);
    c=max(vec3(0.),mix(vec3(cy),c,satBoost));
    float vig=1.-.55*dot(r,r);
    c=pow(aces(c*vig),vec3(.454545));
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    color=vec4(c+(noise-.5)/255.,1.);
}`;
