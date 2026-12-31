// Ekatva | WebGL 2. Source specialization keeps unrelated fields out of ANGLE.
const uniforms = `
uniform vec2 uSize;
uniform float uTime, uMorph, uDensity, uFlow, uResonance, uLight;
uniform vec4 uCam, uCam4DExtra, uK0, uK1, uAudio, uPulse, uPointer, uPointerVel, uNeural, uPanini;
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
    emission=vec4((.33+.86*resonance+.40*uAudio.w+.48*uPulse.y+.44*uPulse.w)*max(.06,1.+.88*uK0.w),.0028+.005*resonance+.0020*uPulse.y,
                  .37+1.02*uLight+.26*uPulse.x,.29+1.16*uLight+.36*uPulse.y+.32*uPulse.w);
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
const float TAU = 6.28318530718;
#define phase shape.x
#define density shape.y
#define flow shape.z
#define resonance shape.w
#define order operators.w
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
vec4 warp(vec3 p, out float wall){
    vec4 q=vec4(p,section.z);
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
    float R=length(q);
    // Local cursor aperture opening ("klepjes opengaan"): moving the mouse opens nearby rose-window shutters!
    float ptrOpen=ptrW.w*exp(-1.1*dot(q.xyz-ptrW.xyz,q.xyz-ptrW.xyz));
    // Three nested sculpted gothic-sacred lace vaults cleanly bounded well inside the camera orbit:
    // zero camera clipping ever! Every arch is curved, delicate, and alive with counter-rotating rose tracery.
    for(int i=0;i<3;i++){
        float k=float(i), way=i==1?-1.:1.;
        float size=i==0?.50:(i==1?.96:1.42);
        size*=1.+.045*sin(.68*phase-1.4*k)+.028*lean.z+.06*ptrOpen;
        vec4 z=q/size;
        z.xz=rot(way*(.22+.04*k)*phase+.6*k)*z.xz;
        z.xy=rot(way*.32*sin(.27*phase+k)+.5*k)*z.xy;
        vec3 t=abs(z.xyz);
        t.xy=vec2(max(t.x,t.y),min(t.x,t.y));
        t.xz=vec2(max(t.x,t.z),min(t.x,t.z));
        t.yz=vec2(max(t.y,t.z),min(t.y,t.z));
        float groin=.70710678*min(t.x-t.y,t.y-t.z);
        float rib=min(groin,t.z);
        float vault=R/size-1.-.26*groin;
        // F4 rose windows & filigree mullions whose shutters breathe open on hover
        vec4 b=chamber((vec4(t,z.w)-vec4(.60+.05*sin(.53*phase+k),.30,.11+.05*cos(.41*phase-k),0.))*2.5);
        float aperture=.64+.09*sin(.58*phase-k)+.14*ptrOpen;
        float rose=min(abs(length(b.xyz)-aperture),.70710678*abs(b.y-b.z))/2.5;
        float beam=bevel(abs(vault)-.038,rib-.0095-.07*w,.008);
        float lace=bevel(abs(vault+.012)-.010,rose-.0065-.035*w,.005);
        float each=.78*size*min(beam,lace);
        if(each<d){
            d=each;
            bool stone=beam<lace;
            seam=size*(stone?min(abs(rib-.005),abs(fract(vault*28.-.18*phase)-.5)/28.):rose);
            tone=sat(.5+.42*z.y);
            kind=stone?0.:1.;
        }
    }
    // Central 4D crystal sanctuary jewel spinning in polychoron symmetry.
    vec4 g=q*3.6;
    g.xw=rot(.27*phase+.35*ptrOpen)*g.xw;
    g.yz=rot(-.31*phase)*g.yz;
    vec4 a=chamber(g);
    float cut=a.x-.94, slant=.5*(a.x+a.y+a.z+a.w-1.55);
    float jewel=.24*bevel(cut,slant,.05);
    if(jewel<d) return vec4(jewel,min(.15*abs(cut-slant),.2*abs(a.y-a.z)),sat(a.y+.3*a.z),2.);
    return vec4(d,seam,tone,kind);
}`,
`
vec4 energybody(vec4 q,float w){
    // Frame the full Sacred Energybody cleanly inside 16:9 (crown halo to root chakra with dark space above & below).
    vec3 qe=q.xyz*1.15;
    float y=qe.y, ay=abs(y), r=length(qe.xz), a=az(qe.xz);
    // Cursor proximity awakens the nearest chakra tier & surrounding sacred geometry rings.
    float ptrTier=ptrW.w*exp(-2.2*(y-ptrW.y*1.15)*(y-ptrW.y*1.15));
    float ptrNear=ptrW.w*exp(-1.1*dot(q.xyz-ptrW.xyz,q.xyz-ptrW.xyz));
    // Seven yantras seated on the same axial crystal, turned to the eye.
    float i=clamp(floor(y/.492+.5),-3.,3.);
    float v=y-.492*i, hue=(i+3.)/6., way=mod(i+4.,2.)*2.-1.;
    vec3 f=vec3(dot(qe.xz,vec2(-lean.y,lean.x)),v,dot(qe.xz,lean.xy));
    float rho=length(f.xy), th=az(f.xy), spin=way*(.31*phase+.45*ptrTier);
    // Traditional petal counts, root to crown (24 stands for the thousand).
    float petals=i<-2.5?4.:(i<-1.5?6.:(i<-.5?10.:(i<.5?12.:(i<1.5?16.:(i<2.5?2.:24.)))));
    float calm=min(1.,10./petals)*smoothstep(.02,.1,rho);
    float rimA=rho-.205-.020*calm*cos(petals*(th+spin))-.018*ptrTier;
    float rimB=rho-.146-.014*calm*cos(petals*(th-1.4*spin))-.014*ptrTier;
    // Nested Sri-Yantra interlocking Shatkona (six-pointed star) + sacred circumcircle per chakra
    vec2 star=rot(.7*spin)*f.xy;
    vec2 star2=rot(-.5*spin+.5236)*f.xy;
    float yantra=min(abs(tri(star)-.056),abs(tri(-star)-.056));
    float outerHex=min(abs(tri(star2)-.108),abs(tri(-star2)-.108));
    float spoke=rho*abs(sector(th+spin,2.*petals));
    float wheel=min(length(vec2(.72*rimA,f.z))-.0062,length(vec2(.72*rimB,f.z-.010))-.0046);
    wheel=min(wheel,length(vec2(min(yantra,outerHex),f.z+.008))-.0038);
    wheel=min(wheel,max(length(vec2(spoke,f.z))-.0026,abs(rho-.174)-.024));
    float gem=length(f)-.028-.005*uPulse.y-.006*ptrTier;
    float spine=length(vec2(r,max(0.,ay-1.74)))-.0080;
    // Gossamer Sushumna inner triad micro-filaments hugging the central spine
    vec2 su=rot(10.*y-.9*phase)*qe.xz;
    float sushumna=max(.58*length(vec2(abs(su.x)-.038,su.y))-.0026,ay-1.70);
    float core=min(min(spine,sushumna),min(wheel,gem));

    // Ida and Pingala: fine silk-braided twin nadis ascending along the 7 centres.
    float belly=max(0.,1.-.29*y*y);
    vec2 h=rot(6.386*y-.42*phase)*qe.xz;
    vec2 c=vec2(abs(h.x)-(.285+.04*ptrTier)*belly,h.y);
    vec2 m=rot(36.*y+1.4*phase)*c;
    float cord=min(length(vec2(abs(m.x)-.0155,m.y))-.0045,length(c)-.0052);
    cord=max(.52*cord,ay-1.78);

    // Sacred Energetic Aura: 36 ultra-fine pranic meridian nadis + rising harmonic wave rings
    // + outer counter-rotating razor-crisp sacred geometry star-polyhedra & circumcircles!
    float egg=(1.00+.04*sin(2.1*y-.85*phase)+.03*lean.z+.06*ptrNear)*(1.-.26*y*y);
    float bow=.76*(r-egg);
    float rib=r*abs(sector(a+.09*phase,36.));
    float fineRib=r*abs(sector(a-.14*phase+.55*y,24.));
    float tide=.492*abs(fract(y/.492-.16*phase)-.5);
    float veil=min(length(vec2(bow,rib))-.0042-.032*w,length(vec2(bow,tide))-.0034);
    float outerR=egg+.32*belly+.05*ptrNear;
    float halo=length(vec2(.76*(r-outerR),fineRib))-.0036;
    // Crisp Shatkona (six-pointed star inscribed cleanly inside circ1!) + Ashtalakshmi octagram circumcircles!
    vec3 sg1=qe; sg1.xz=rot(.16*phase+.4*ptrNear)*sg1.xz; sg1.xy=rot(.58+.10*sin(.28*phase))*sg1.xy;
    float shat1=min(abs(tri(sg1.xz)-.67-.02*ptrNear),abs(tri(-sg1.xz)-.67-.02*ptrNear));
    float circ1=abs(length(sg1.xz)-1.34-.04*ptrNear);
    float ring1=length(vec2(min(shat1,circ1),sg1.y))-.0040;
    vec3 sg2=qe; sg2.xz=rot(-.19*phase)*sg2.xz; sg2.yz=rot(-.58-.10*cos(.26*phase))*sg2.yz;
    vec2 sqA=abs(sg2.xz), sqB=abs(rot(.785398)*sg2.xz);
    float oct2=min(abs(max(sqA.x,sqA.y)-.95-.03*ptrNear),abs(max(sqB.x,sqB.y)-.95-.03*ptrNear));
    float circ2=abs(length(sg2.xz)-1.34-.04*ptrNear);
    float ring2=length(vec2(min(oct2,circ2),sg2.y))-.0040;
    // Radiant lotus-petal aureole cleanly centered behind the Sahasrara crown (global y, unit gradient!)
    vec2 haloP=vec2(f.x,y-1.48);
    float crownHaloR=length(haloP), cAng=az(haloP);
    float haloRing=abs(crownHaloR-.42-.030*cos(16.*(cAng+.12*phase)));
    float lotusHalo=length(vec2(haloRing,f.z+.12))-.0038;
    float sacGeom=min(min(ring1,ring2),lotusHalo);
    float shell=min(max(min(veil,halo),ay-1.88),sacGeom);

    float peak=tri(vec2(f.x,1.80-y));
    float crown=length(vec2(min(abs(peak-.090),abs(peak-.056)),f.z))-.0042;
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
vec3 braid(vec2 c,float psi,float size,float cell){
    vec2 a=rot(2.*psi+.55*phase)*c/size;
    float ribbon=slab(a,vec2(.200+.07*density,.032))-.018-.010*cos(52.*a.x);
    vec2 b=rot(-3.*psi-.9*phase)*c/size;
    float thread=length(vec2(abs(b.x)-.335,b.y))-.021;
    float d=min(ribbon,thread)*size;
    float seam=size*(thread<ribbon?abs(b.y):min(abs(fract(a.x*8.2761)-.5)/8.2761,.7*abs(abs(a.x)-.21)));
    return vec3(min(d,max(cell-abs(c.x),0.)+.05*size),seam,thread<ribbon?2.:1.);
}
vec4 glass(vec4 q,float w){
    vec3 p=q.xyz*.82;
    // Liquid glass mouse-hover ripple wave directly across Hopf fibres!
    if(ptrW.w>.001){
        vec3 dp=q.xyz-ptrW.xyz;
        float pd=length(dp);
        float pEnv=exp(-1.2*pd*pd)*ptrW.w;
        p+=unit(dp)*(.085*pEnv*sin(7.5*pd-4.2*phase));
    }
    p.yz=rot(.61+.23*resonance)*p.yz;
    p.xy=rot(.13*phase)*p.xy;
    // Lift to the 3-sphere and rock it there: rings swell toward the eye
    // and shrink on the far side while every fibre stays a closed circle.
    float P=length(p), k=2./(1.+P*P);
    vec4 z=vec4(k*p,k-1.);
    z.xz=rot(.17*sin(.43*phase)+.05*lean.z)*z.xz;
    z.yw=rot(.14*sin(.37*phase+1.3))*z.yw;
    vec3 h=vec3(2.*vec2(dot(z.xy,z.zw),z.y*z.z-z.x*z.w),
                2.*dot(z.xy,z.xy)-1.);
    float s=length(h.xy), a=az(h.xy)+.2*q.w, psi=az(z.xy);
    float colat=atan(s,h.z);
    float tide=.075*sin(2.*psi-.8*phase);
    vec3 best=braid(vec2(s*sector(a+.11*phase,9.),colat-.988-tide),psi,.76,s*.34906585);
    vec3 inner=braid(vec2(s*sector(a-.17*phase,6.),colat-.516+.4*tide),1.-psi,.62,s*.52359878);
    if(inner.x<best.x) best=inner;
    // Wide outer fibres sweep behind the eye and return through the hub.
    vec2 far=vec2(s*sector(a+.06*phase,18.),colat-1.90-.07*sin(3.*psi+phase));
    float veil=length(far)-.013-.08*w;
    if(veil<best.x) best=vec3(veil,abs(far.y),0.);
    // Half a base radian is one radian upstairs. The denominator accounts
    // for the conformal factor growing along a step toward the hub.
    float D=.43*best.x;
    return vec4(D/(.82*k*(1.+P*max(D,0.))),best.y/(1.6*k),
                .5+.5*cos(3.*psi+a),best.z);
}`,
`
vec4 lotus(vec4 q,float w){
    vec3 p=face(q.xyz,vec2(.7109,.7033));
    p.y+=.14+.10*q.w;
    float r=length(p.xz), a=az(p.xz);
    // Tactile hover petal response ("blaadjes bewegen!"): cursor opens, curls & ripples nearest lotus petals!
    vec3 pPtr=face(ptrW.xyz,vec2(.7109,.7033));
    float pSpot=ptrW.w*exp(-1.1*dot(p.xz-pPtr.xz,p.xz-pPtr.xz));
    float pFlutter=pSpot*sin(5.5*r-4.2*phase);
    float d=1.e3, rim=1.;
    vec4 leaf=vec4(0.,0.,1.,0.);
    // Five whorls, each a golden angle further round and turning against its
    // neighbour. The bloom wave leaves the heart and reaches the rim last.
    for(int i=0;i<5;i++){
        float k=float(i), way=(i&1)==0?1.:-1.;
        float b=sector(a+way*(.15+.02*k)*phase+2.3999632*k+.14*pSpot*way,8.);
        vec2 u=r*vec2(cos(b),sin(b));
        float span=.40+.27*k, beat=.86*phase-.95*k;
        float tilt=1.24-.30*k+.16*sin(beat)-.08*lean.z+.40*(.5-resonance)-.36*pSpot+.12*pFlutter;
        vec2 o=vec2(cos(tilt),sin(tilt));
        vec2 m=vec2(u.x-.28-.03*k,p.y+.03*k);
        float s=dot(m,o)/span, sc=sat(s);
        // A cupped sheet over the chord: bow, side lift and a running ripple.
        float side=min(abs(u.y),.3*span);
        float curl=.17+.055*sin(beat-1.1)+.10*pSpot;
        float sheet=span*sc*(-4.*curl*(1.-sc)+(.018+.028*pSpot)*sin(11.*sc-1.7*phase+2.*k))+.95*side*side/span;
        float h=o.x*m.y-o.y*m.x-sheet;
        float breadth=min(1.08*span*sc*(1.-sc)*(.72+.5*sc),.37*max(u.x,0.));
        float edge=max(.62*(abs(u.y)-breadth),span*(abs(s-.5)-.5));
        float blade=smax(.62*abs(h)-.007-.010*(1.-sc)-.06*w,edge,.022);
        if(blade<d){ d=blade; rim=edge; leaf=vec4(sc,u.y,span,k); }
    }
    // Engrave the limit set of the group into the nearest petal. It streams
    // from base to tip while its generator slowly changes.
    vec2 g=vec2(leaf.x*leaf.z,leaf.y);
    float knot=1.;
    if(d<.06){
        knot=lace2(g*4.6+vec2(-.21*phase,0.),1.15+.10*sin(.47*phase+leaf.w)+.12*pSpot)/4.6;
        d+=.0055*(1.-smoothstep(0.,.014,knot));
    }
    // The heart is open: an eightfold Kleinian lattice cut by a lobed dome.
    float b=sector(a-.27*phase,8.);
    vec3 f=vec3(r*cos(b),p.y-.24,r*sin(b));
    float depth=length(f);
    float dome=depth-.285-.022*cos(8.*b)*min(1.,5.*r)-.018*lean.z-.025*pSpot;
    float heart=.82*dome;
    if(dome<.16) heart=max(heart,lace3(f*3.1+vec3(0.,.16*phase,0.),1.13+.09*sin(.39*phase))/3.1-.0022);
    if(heart<d) return vec4(heart,abs(fract(depth*14.-.30*phase)-.5)/14.,sat(3.2*depth),2.);
    float vein=min(abs(g.y),abs(fract((g.x-.8*abs(g.y))*14.)-.5)/17.9)+.0015;
    return vec4(d,min(min(vein,knot),abs(rim+.011)),leaf.x,.25*leaf.w);
}`,
`
// A loaded brush: c is the cross-section, x runs along the gesture. Bristle
// ridges are carved; two fault lines wander across the breadth.
vec3 stroke(vec2 c,float x,float breadth,float turn,float seed){
    c=rot(turn)*c;
    float hair=.6*cos(44.*c.x+2.2*sin(2.*x-1.1*phase+seed))+.4*cos(97.*c.x-1.5*sin(3.*x+.8*phase)+seed);
    float body=slab(c,vec2(breadth,.013))-.014-.0055*hair;
    float fault=min(abs(c.x-.55*breadth*sin(3.*x-1.2*phase+seed)),
                    abs(c.x+.62*breadth*cos(2.*x+.9*phase-seed)));
    float strata=abs(fract(18.*c.x+.35*sin(2.*x-phase+seed))-.5)/18.;
    return vec3(body,.8*min(fault,strata+.0025),hair);
}
vec4 expressionism(vec4 q,float w){
    vec3 p=q.xyz;
    float pSpot=ptrW.w*exp(-1.1*dot(p-ptrW.xyz,p-ptrW.xyz));
    // One closed obsidian gesture; its pressure point travels the circle.
    float th=az(p.xy), rad=length(p.xy);
    float press=.5+.5*cos(th-.27*phase);
    vec2 ring=vec2(rad-1.00-.09*sin(2.*th+.6*phase)-.04*lean.z-.08*pSpot,p.z-.22*sin(th-.5*phase)+.3*q.w);
    vec3 e=stroke(ring,th,.035+(.13+.20*density)*press,th+.35*phase+.45*pSpot,0.);
    float d=.64*e.x, seam=e.y, tone=.5+.5*e.z, kind=4.;
    // Four strokes arch through it. Breadth goes negative beyond the tips,
    // so a stroke ends in a point instead of a cut.
    for(int i=0;i<4;i++){
        float k=float(i), way=(i&1)==0?1.:-1.;
        vec3 s=p;
        s.xy=rot(.42+.83*k+.16*sin(.31*phase+1.7*k))*s.xy;
        s.yz=rot(1.9*k)*s.yz;
        float x=s.x;
        vec2 c=s.yz-vec2(.46*sin(1.25*x+way*.66*phase+2.1*k)+.09*sin(3.1*x-.9*phase),
                         .40*cos(1.05*x-way*.52*phase+1.3*k)-.25+.17*k);
        float taper=max(1.-.155*x*x,-.5);
        float breadth=(.13+.20*density+.05*sin(1.9*x-.8*phase+k)+.5*w)*taper-.05;
        e=stroke(c,x,breadth,way*(.9*x+.30*phase)+k+.35*pSpot,1.7*k);
        if(.64*e.x<d){
            d=.64*e.x; seam=e.y; tone=.5+.5*e.z;
            kind=i==0?2.:(i==1?1.:(i==2?0.:4.));
        }
    }
    return vec4(d,seam,tone,kind);
}`,
`
vec4 flora(vec4 q,float w){
    vec3 p=q.xyz;
    float pSpot=ptrW.w*exp(-1.1*dot(p-ptrW.xyz,p-ptrW.xyz));
    float R=length(p), r=length(p.xz), a=az(p.xz)+.06*phase;
    // Large octave: a gyroid that drifts through the body, so chambers open
    // and close. Small octave: Schwarz-P pores streaming the other way.
    float freq=2.7+1.5*density;
    vec3 v=freq*p+vec3(.23,.36,-.19)*phase+vec3(q.w,0.,-q.w);
    vec3 s=sin(v), c=cos(v);
    float gyroid=dot(s,c.yzx), schwarz=c.x+c.y+c.z;
    float web=mix(gyroid,.72*schwarz,.10+.58*resonance);
    float sheet=(abs(web)-.15-1.5*w)/(1.62*freq);
    vec3 n=22.*p-vec3(.50,-.72,.41)*phase;
    vec3 sn=sin(n), cn=cos(n);
    float pore=(cn.x+cn.y+cn.z-.55-.32*pSpot)/38.;
    float coral=smax(sheet,pore,.016);
    // A lobed bulb in front, a reef that always lies well beyond the eye.
    float bloom=1.32+.08*sin(.6*phase)+.14*cos(5.*a)*r/max(R,.2)+.04*lean.z+.08*pSpot;
    float beyond=max(4.4,length(eye)+1.65);
    float d=smax(coral,.85*min(R-bloom,beyond-R),.05);
    d=smax(d,.58-R,.05);
    float meridian=r*abs(sector(a,10.));
    float rib=length(vec2(.8*(R-bloom-.02),meridian))-.022-.16*w;
    float pearl=.8*(R-.25-.03*sin(.9*phase)-.012*cn.x*cn.y*cn.z);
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
    // Generous sculptural framing (scaled cleanly to sit with breathing room inside dark museum space, never jammed in your face!)
    vec3 p=face(q.xyz,vec2(.8139,.5810))*1.22;
    float pSpot=ptrW.w*exp(-1.0*dot(q.xyz-ptrW.xyz,q.xyz-ptrW.xyz));
    float r=length(p.xz), R=max(length(p),.02), a=az(p.xz);
    float s=max(r/R,.02), c=abs(p.y)/R, polar=az(vec2(r,p.y));
    // Dipole lines obey R = L sin^2(theta). In log L the shells are evenly
    // spaced, so one drifting index gives an endless silky outward recursion.
    float slope=R*s/sqrt(s*s+4.*c*c);
    float hum=(.03+.065*uPanini.y)*sin(6.*polar-.85*phase);
    float u=(log(R)-2.*log(s)+hum)/.44-.15*phase;
    float j=floor(u+.5), way=mod(j,2.)*2.-1.;
    float size=.44*(j+.15*phase);
    // Shells are born and dissolve cleanly within radius <= 1.38 so nothing ever clips the camera.
    float live=smoothstep(-1.05,-.60,size)*(1.-smoothstep(.24,.56,size));
    float gap=.44*(u-j)*slope;
    float turn=a+way*.14*phase+.55*size+.22*pSpot*way;
    float fan=flutes(turn,order);
    float edge=r*(fan-mix(-.12,(1.28-.68*uPanini.w)/order,live)+.06*pSpot);
    float wing=.80*smax(abs(gap)-.0075-.08*w,edge,.012);
    wing=max(wing,.055+.26*uPanini.w-r);
    wing=min(wing,.44*(.5-abs(u-j))*slope+.03);
    wing=smax(wing,R-1.46,.08);
    // Three refined astrolabe hoops on silky gimbals, comfortably framed inside radius <= 1.35.
    float orb=1.e3, tick=1.;
    for(int i=0;i<3;i++){
        float k=float(i), reach=1.34-.28*k+.05*pSpot, ang=(.42+.26*k)*phase;
        vec3 g=p;
        g.xy=rot(.5+.9*k+.21*(k-1.)*phase+.28*pSpot)*g.xy;
        g.yz=rot(.7*k+(.15+.05*k)*phase)*g.yz;
        float rr=length(g.xz);
        float hoop=slab(vec2(rr-reach,g.y),vec2(.0045,.018))-.0035;
        float bead=length(g-reach*vec3(cos(ang),0.,sin(ang)))-.040;
        float each=min(hoop,bead);
        if(each<orb){
            orb=each;
            tick=min(abs(abs(g.y)-.010),max(rr*abs(sector(az(g.xz),72.)),abs(g.y)-.010));
        }
    }
    float axis=length(vec2(r,max(abs(p.y)-1.08,0.)))-.0075;
    float hub=min(axis,.8*(R-.14-.007*cos(14.*polar-phase)*cos(8.*a+phase)*min(1.,6.*r)));
    float orrery=min(orb,hub);
    // Standing waves run from pole to equator over a geodesic lattice.
    float ring=R*abs(fract(abs(polar)*11.+.35*phase)-.5)/11.;
    float rays=r*abs(fract(1.9*fan*order)-.5)/(1.9*order);
    float arcs=R*abs(fract(7.*polar+.8*fan*order-.22*phase)-.5)/10.;
    float seam=min(min(ring,arcs)+.0012,min(rays,abs(edge+.010)));
    if(orrery<wing) return vec4(orrery/1.22,orb<hub?tick:ring,sat(.5+.3*p.y),1.);
    return vec4(wing/1.22,seam,sat(1.-.6366*abs(polar)),0.);
}`
];

// Material response is interpolated at the hit point of the unified field.
const names = ['cathedral','energybody','glass','lotus','expressionism','flora','synthesis'];
const materials = [
`float trim=min(m,1.), pane=step(1.5,m);
 vec3 gold=mix(vec3(1.,.50,.11),accent,.25);
 // The jewel is stained glass, the one cool source the gold answers.
 vec3 stained=mix(secondary,film,.30+.30*t);
 vec3 leading=mix(gold,mix(secondary,film,.25),.62*trim);
 return coat(mix(.075*primary+gold*(.03+.06*trim),stained*(.10+.18*t),pane),
             mix(leading,stained,pane),mix(.90,.86,pane),mix(.07+.22*trim,1.,pane),mix(.72+.42*trim,1.35,pane));`,
`vec3 copper=vec3(1.,.31,.048), blue=vec3(.029,.31,1.);
 vec3 chakra=.53+.47*cos(TAU*(vec3(.0,.667,.333)+.776*t));
 chakra=chakra*chakra+.035;
 vec3 side=m<.5?mix(copper,blue,smoothstep(-.4,.4,p.x)):
           (m<1.5?copper:(m<2.5?blue:(m<3.5?chakra:accent)));
 float lit=step(.5,m);
 return coat(.05*primary+side*(.03+.30*lit),mix(side,accent,.22*(1.-lit)),.86,.42,.50+1.05*lit);`,
`float rail=step(1.5,m);
 vec3 fibre=mix(mix(accent,secondary,t),film,.50);
 // The rail is polished metal: little transmission, a crisp Fresnel rim.
 vec3 metal=mix(accent,vec3(1.,.95,.86),.25+.55*fresnel);
 return coat(mix(mix(primary,secondary,t)*.13,accent*.07,rail),mix(fibre,metal,rail),
             mix(.93,1.,rail),mix(1.,.08,rail),mix(.98,.62,rail));`,
`float seed=step(1.5,m);
 vec3 petal=mix(primary,secondary,sat(.08+.62*m+.22*t));
 vec3 nectar=mix(accent,vec3(1.,.54,.12),.51);
 return coat(mix(petal*(.09+.20*t*t),nectar*.16,seed),mix(mix(petal,film,.24),mix(nectar,film,.18),seed),
             mix(.62,.88,seed),mix(.55,.38,seed),mix(.66,1.25,seed));`,
`vec3 pigment=mix(primary,secondary,smoothstep(-.45,.31,p.y+.1*sin(phase)));
 pigment=mix(pigment,vec3(.84,.018,.006),.58*step(.5,m));
 pigment=mix(pigment,mix(accent,vec3(.99,.44,.036),.61),.83*step(1.5,m));
 // Obsidian carries no pigment, only a hard sheen and a burning fault.
 float black=step(3.5,m), molten=step(1.5,m)*(1.-black);
 vec3 ember=mix(vec3(1.,.16,.02),accent,.22);
 return coat(mix(pigment*(.16+.24*t),vec3(.006,.0055,.007)*(.6+.8*t),black),
             mix(mix(pigment,accent,.25),ember,black),
             mix(.52+.36*molten,.94,black),.06,mix(.58+.30*molten,.95,black));`,
`return coat(mix(secondary,primary,t)*(.10+.14*t),mix(mix(accent,secondary,.45),film,.16),.56,.40,.60+.45*m);`,
`return coat(mix(primary,secondary,m)*(.10+.10*t),mix(mix(accent,primary,.40*t),film,.22*(1.-m)),.88,.46*(1.-.75*m),.66+.24*t+.20*m);`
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
    return (velvet+scatter+compress(reflected)+refracted)*ao+compress(glow)*(.42+.58*ao);
}
`;

const march = `
void main(){
    float stride=operators.x;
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
uniform float uLight;
uniform vec4 uAudio,uPulse,uPointer,uPointerVel;
vec3 aces(vec3 x){
    return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
float pluma(vec3 rgb){
    float y=max(0.,dot(rgb,vec3(.2126,.7152,.0722)));
    return sqrt(y/(1.+y));
}
void main(){
    vec2 res=vec2(textureSize(uSource,0));
    vec2 invRes=1./res;
    // Universal liquid-glass mouse-hover ripple wake across all 34 worlds (exactly zero when idle!).
    vec2 sampleUv=uv;
    vec2 ptrDir=vec2(0.);
    float ptrCrest=0.;
    if(uPointer.z>.001){
        float asp=res.x/max(res.y,1.);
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
    vec3 c=vec3(texture(uSource,sampleUv+d).r,rawCenter.g,texture(uSource,sampleUv-d).b);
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
    // Refined harmonic color depth driven by melody & chords (no cheap brightness or vignette pumping!)
    float cy=dot(c,l);
    float satBoost=1.+paperGuard*(.14*uAudio.y+.18*uPulse.z+.14*uPulse.w);
    c=max(vec3(0.),mix(vec3(cy),c,satBoost));
    float vig=1.-.55*dot(r,r);
    c=pow(aces(c*vig),vec3(.454545));
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    color=vec4(c+(noise-.5)/255.,1.);
}`;
