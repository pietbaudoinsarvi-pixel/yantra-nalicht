// Ekatva | WebGL 2. Source specialization keeps unrelated fields out of ANGLE.
const uniforms = `
uniform vec2 uSize;
uniform float uTime, uMorph, uDensity, uFlow, uResonance, uLight;
uniform vec4 uCam, uCam4DExtra, uK0, uK1, uAudio, uPulse, uNeural, uPanini;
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
    float density=sat(uDensity+.11*uNeural.w+.14*uPulse.x);
    float flow=sat(uFlow+.28*uAudio.y+.22*uPulse.x);
    float resonance=sat(uResonance+.20*uAudio.y+.26*uPulse.z);
    float pressure=uK1.z*(uAudio.x+.55*uPulse.x)+.32*uPulse.x;
    float order=clamp(uPanini.x+uK1.w*(uAudio.z*5.+2.*uNeural.z+2.2*uPulse.z),3.,20.);
    float couplingMag=.25*dot(abs(uK0)+abs(uK1),vec4(1.));
    float stride=.985/(1.+.11*couplingMag+.20*flow+.08*abs(uK1.y));
    float scale=1.+.04*uCam4DExtra.w+.085*uPulse.x+.05*uPulse.w;
    float fov=(.62-.16*smoothstep(2.,4.2,uCam.z))*max(.25,uCam4DExtra.z);
    float side=max(1.,min(uSize.x,uSize.y));
    operators=vec4(stride,2.*fov/side,pressure,order);
    shape=vec4(phase,density,flow,resonance);
    // Rock the section through 4-space without ever projecting a whole
    // spatial axis to zero (an infinite extrusion at a quarter turn).
    angles=vec4(rot(.56*sin(uCam.w+.18*uPulse.x))[0],rot(.51*sin(uCam4DExtra.x+.16*uPulse.z))[0]);
    section=vec4(rot(.54*sin(uCam4DExtra.y+.14*uPulse.w))[0],.095*sin(phase*.47)+.14*uNeural.x+.08*uCam4DExtra.w+.09*uPulse.x,.018+.044*density+.024*pressure);
    optics=vec4(.65+.54*uK0.y+.45*uPulse.z,.04*phase+.28*uAudio.z+.35*uPulse.y,.42*uK1.x+.28*uPulse.x,.51*uLight*uLight+.30*uPulse.w);
    emission=vec4((.33+.89*resonance+.45*uAudio.w+.75*uPulse.y+.65*uPulse.w)*max(.06,1.+.88*uK0.w),.0028+.005*resonance+.0025*uPulse.y,
                  .37+1.1*uLight+.38*uPulse.x,.29+1.27*uLight+.55*uPulse.y+.45*uPulse.w);
    // Ease the last part of the dolly through the outer shell.
    float dolly=uCam.z+1.08*smoothstep(2.,4.2,uCam.z)-.62*(1.-smoothstep(1.3,3.8,uCam.z));
    eye=vec3(0.,0.,dolly/scale);
    ray=vec3(v*uSize*(fov/side),-1.);
    mat2 pitch=rot(-uCam.y), yaw=rot(uCam.x);
    eye.yz=pitch*eye.yz; ray.yz=pitch*ray.yz;
    eye.xz=yaw*eye.xz; ray.xz=yaw*ray.xz;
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
#define pressure operators.z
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
vec2 mirror(vec2 p,vec2 normal){
    return p-2.*max(dot(p,normal),0.)*normal;
}
float box(vec3 p, vec3 b){
    vec3 d=abs(p)-b;
    return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.);
}
float smin(float a,float b,float k){
    float h=max(k-abs(a-b),0.);
    return min(a,b)-.25*h*h/k;
}
float hex(vec2 p){p=abs(p); return max(p.x,dot(p,vec2(.5,.8660254)));}
float tri(vec2 p){return max(-p.y,.8660254*abs(p.x)+.5*p.y);}

float bevel(float a,float b,float k){
    return max(max(a,b),.70710678*(a+b+k));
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

// Emit constant mirror normals for regular polygons. Each reflection
// reduces the angular interval without atan, mod or a radial singularity.
function fold(name, point, angles) {
    return angles.map((deg, i) => {
        const a = deg * Math.PI / 180;
        const normal = `vec2(${(-Math.sin(a)).toFixed(9)},${Math.cos(a).toFixed(9)})`;
        return `${i ? '' : 'vec2 '}${name}=mirror(${i ? name : point},${normal});`;
    }).join('\n    ');
}

// Each component carries distance, distance to a seam, orbit trap and material.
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
    vec4 a=chamber(q);
    float span=.89+.23*resonance;
    float plane=max(a.x-span,(dot(a,vec4(1))-1.61*span)*.5);
    float cut=.54+.21*density-a.y-a.z-.55*a.w;
    float frame=bevel(abs(plane)-w*1.7,cut*.68,.032);
    vec4 b=chamber((a-vec4(.59,.29,.12,0.))*1.92);
    float jewel=bevel((abs(b.x+b.y-.72)+.65*b.z-.085-1.6*w)*.32,a.x-1.13,.027);
    // Six flared naves. Sorting the axes welds the vaults at each corner.
    vec3 t=abs(q.xyz);
    t.xy=vec2(max(t.x,t.y),min(t.x,t.y));
    t.xz=vec2(max(t.x,t.z),min(t.x,t.z));
    float x=t.x, depth=abs(x-1.91)-1.47;
    vec2 h=t.yz;
    float radius=.33+x*(.19+.106*x);
    float wall=(hex(h)-radius)*.72;
    float stepZ=.53-.17*density;
    float arch=abs(x-.77-stepZ*clamp(floor((x-.77)/stepZ+.5),0.,7.));
    float rib=min(h.x,abs(.5*h.x-.8660254*h.y));
    float pilaster=min(rib,arch);
    float lining=bevel(abs(wall)-.076-w,pilaster-.063-.7*w,.048);
    float recess=bevel(abs(wall-.12)-.045,min(abs(.179-rib)-.019,abs(.129-arch)-.018),.024);
    float vault=bevel(min(lining,recess),depth,.036);
    float d=min(frame,min(jewel,vault));
    float seam=min(abs(pilaster-.034),abs(wall+.083));
    return vec4(d,d==vault?seam:abs(plane+w),d==vault?arch*3.:b.z,
                d==jewel?2.:(d==vault?1.:0.));
}`,
`
vec4 energybody(vec4 q,float w){
    float y=q.y, r=length(q.xz), ay=abs(y);
    // Seven engraved wheels seated on the same axial crystal.
    float i=clamp(floor(y/.492+.5),-3.,3.);
    float v=y-.492*i, hue=(i+3.)/6.;
    vec2 face=vec2(q.x,v);
    float rho=length(face);
    // Traditional petal counts, root to crown (24 stands for the thousand).
    // The amplitude cap bounds the angular slope; the radial window
    // removes the pinch at the hub and is fully open at gem and bezel.
    float petals=i<-2.5?4.:(i<-1.5?6.:(i<-.5?10.:(i<.5?12.:(i<1.5?16.:(i<2.5?2.:24.)))));
    float lobe=cos(petals*az(face)+phase*.29)*min(1.,10./petals)*smoothstep(.02,.1,rho);
    float bezel=rho-.181-.017*lobe;
    float wheel=length(vec2(bezel,q.z))-.023-.22*w;
    float gem=length(vec3(face,1.3*q.z))-.112-.01*lobe;
    float spine=length(vec2(r,max(0.,ay-1.78)))-.033;
    float core=min(spine,min(wheel,gem));
    // Opposed helical meridians, tapering into the crown and root.
    float belly=1.-.19*y*y;
    vec2 h=rot((2.44+.5*resonance)*y+.22*sin(phase))*q.xz;
    float cord=length(vec2(abs(h.x)-.73*belly,h.y))-.042-.57*w;
    cord=max(.65*cord,ay-1.92);
    float oval=length(vec2(r,.57*y))-1.06;
    ${fold('leaf','abs(rot(.392699)*q.xz)',[45,22.5])}
    float aperture=abs(leaf.y)-.052-.084*belly;
    float husk=bevel(abs(oval)-.053-.52*w,aperture,.04);
    // Radial buttresses sweep from the two tips to the equator.
    float meridian=dot(leaf,vec2(-.19509032,.98078528));
    float bow=r-.24-3.85*(1.-.254*y*y);
    float arch=length(vec2(.46*bow,meridian))-.068-.72*w;
    float halo=length(vec2(.46*bow+.36*belly,meridian))-.032;
    float fan=max(min(arch,halo),ay-1.955);
    float crown=bevel(abs(tri(vec2(q.x,1.75-y))-.223)-.029,abs(abs(q.z)-.56)-.065,.018);
    float body=min(max(husk,y-1.75),fan), d=min(min(core,cord),min(body,crown));
    float seam=d==core?abs(rho-.082):
               (d==husk?abs(aperture+.054):abs(meridian));
    float channel=d==core?3.:(d==cord?(h.x<0.?1.:2.):(d==crown?4.:0.));
    return vec4(d,seam,d==core?hue:abs(oval),channel);
}`,
`
vec4 glass(vec4 q,float w){
    // A compact band of Hopf fibres. Infinity maps to h.z=-1, well
    // outside both belts, so the ribbons close without a trimming solid.
    vec3 p=q.xyz*.59;
    p.yz=rot(.61+.23*resonance)*p.yz;
    p.xy=rot(.37+.08*phase)*p.xy;
    float k=2./(1.+dot(p,p));
    vec4 z=vec4(k*p,k-1.);
    vec3 h=vec3(2.*vec2(dot(z.xy,z.zw),z.y*z.z-z.x*z.w),
                2.*dot(z.xy,z.xy)-1.);
    float a=az(h.xy)+.31*z.x+.09*q.w;
    float arc=flutes(a,4.+3.*density);
    float belt=h.z-.045-.12*sin(phase+z.x*3.);
    float roll=.28+.17*z.y+.12*z.w;
    float edge=arc-roll+.12*belt;
    float fiber=-smin(-.76*edge,-abs(belt+.33*arc)+.064+w,.083);
    float rail=length(vec2(edge-.064,belt+.33*arc))-.035;
    float under=length(vec2(.76*(arc-.095),h.z-.53))-.076-.48*w;
    float dist=min(fiber,min(rail,under));
    return vec4(dist*(.66/max(k,.18)),min(abs(edge+.045),abs(arc-.055)),
                .5+.5*cos(a),dist==rail?2.:(dist==under?0.:1.));
}`,
`
// A petal is a cupped, pointed lens. Its two sides meet along the
// rolled lip, even on the outermost whorl.
float petal(vec2 leaf,float y,float span,float lift,float width,float w){
    float u=leaf.x/span;
    float height=y-u*(lift*u-.62)+.48*abs(leaf.y);
    float taper=width*(.96-(2.*u-1.)*(2.*u-1.));
    float edge=abs(leaf.y)-taper;
    float slope=1.+1.45*u*lift/span;
    return bevel(edge,(abs(height)-.087-w-.13*taper)/slope,.045)*.71;
}
vec4 lotus(vec4 q,float w){
    float r=length(q.xz), y=q.y+.83-.096*q.w;
    ${fold('outer','abs(rot(.261799)*q.xz)',[45,30,15])}
    ${fold('middle','abs(q.xz)',[45,22.5])}
    vec2 inner=rot(-.392699)*middle;
    float lift=.84+.94*resonance;
    float a=petal(outer,y,4.35,lift,.92,w);
    float high=y+.24-outer.x*((lift+2.18)*outer.x*.063-.156)+.48*outer.y;
    float arch=max(.31*abs(high)-.061,abs(outer.y)+.12*(outer.x-2.)*(outer.x-2.)-.46);
    a=min(a,arch);
    float b=petal(middle,y-.14,2.98,lift+.66,.74,w);
    float c=petal(inner,y-.22,1.64,lift+.95,.42,w);
    // Invert the folded throat twice. The trap is confined to the
    // calyx so it cannot leave isolated contours above the petals.
    vec3 f=vec3(inner.x-.49,inner.y,y-.64);
    float trap=1.;
    for(int j=0;j<2;j++){
        f=2.*clamp(f,-.35,.35)-f;
        float inv=.39/clamp(dot(f,f),.10,.39);
        f=f*inv-vec3(.51,.08,.28);
        trap=min(trap,length(f.xy));
    }
    float calyx=length(vec2(r,.72*(y-1.32)))-.65;
    // Slope stays below .85 and eases further as the camera recedes.
    float carving=.03*cos(28.*inner.y+3.*y)/(1.+.02*dot(eye,eye));
    float nectar=calyx+.092+carving+.045*trap;
    float d=min(min(a,b),min(c,nectar));
    vec2 l=d==a?outer:(d==b?middle:inner);
    float vein=min(abs(l.y),abs(abs(l.y)-.13*l.x));
    return vec4(d,d==nectar?trap*.12:vein,sat(.22*r+.19*trap),
                d==nectar?2.:(d==a?0.:1.));
}`,
`
vec4 expressionism(vec4 q,float w){
    vec3 p=q.xyz;
    p.x+=.24*p.y+.11*q.w;
    p.xy+=(.095+.18*flow)*vec2(sin(1.62*p.y+phase),-cos(1.44*p.x-phase));
    // Bend two broad impasto strokes around perpendicular axes.
    vec3 b=p;
    b.z-=.21*b.x*b.x+.38*sin(2.*b.y+phase);
    b.y-=.46*sin(1.63*b.x+.3*phase);
    float wave=box(b,vec3(3.42,.84+.5*density,.32))-.091;
    vec3 j=p.zxy;
    j.y+=.19*j.x*j.x-.42*cos(2.1*j.z);
    j.z+=.44*j.x;
    float stroke=box(j,vec3(3.56,.46,.71))-.075;
    vec2 orbit=p.xy-vec2(.79,.42);
    float portal=length(orbit)-.68-.24*resonance;
    float disc=bevel(abs(portal-.23)-.23,abs(p.z-.12)-.63,.084);
    vec3 s=p;
    s.xy=rot(-.61)*s.xy;
    float slash=box(s-vec3(-.32,.11,.11),vec3(3.67,.127+w,.71))-.038;
    float knife=box(s+vec3(.47,.49,.0),vec3(3.9,.05,.79))-.023;
    float bore=min(portal,length(p.xy+vec2(1.08,.61))-.46);
    float paint=min(min(wave,stroke),min(slash,knife));
    float channel=abs(sin(3.5*b.x+2.9*sin(2.*b.y+q.w))+sin(3.*b.z-2.5*b.y))*.12;
    float drip=max(length(vec2(channel,b.z-.42))-.052,abs(b.x)-3.36);
    drip=max(drip,abs(b.y)-1.77);
    float body=min(disc,min(drip,paint));
    float d=bevel(body,-bore,.051);
    // Paint and bristles both follow the primitive that truly wins.
    // brush holds the coordinate across the hairs, then the one along them.
    vec2 brush=body==wave||body==drip?b.yx:
               (body==stroke?vec2(j.z+.37*j.y,j.x):
               (body==disc?vec2(portal,p.z):vec2(s.y+.5*s.z,s.x)));
    float pigment=sin(64.*brush.x+2.*sin(3.*brush.y)+phase);
    return vec4(.53*d,min(channel,abs(bore-.074)),.5+.5*pigment,
                body==slash?4.:(body==drip?3.:(body==knife?2.:(body==disc?1.:0.))));
}`,
`
vec4 flora(vec4 q,float w){
    ${fold('a','vec2(q.x,abs(q.z))',[100,60,40,20])}
    float freq=2.62+1.72*density;
    vec3 v=freq*q.xyz+vec3(q.w,phase*.34,-q.w);
    vec3 s=sin(v),c=cos(v);
    float gyroid=dot(s,c.yzx), schwarz=c.x+c.y+c.z;
    float lace=mix(gyroid,schwarz,.15+.56*resonance);
    float sheet=abs(lace)/freq*.55-w*.78-.026;
    // Nine curved lobes with triangular windows and a common root.
    vec2 t=vec2(a.y,q.y*.76+.035);
    float arch=length(vec2(.73*(a.x-2.09),q.y+.31-.44*s.x))-.97;
    float vine=length(vec2(.78*a.y,arch))-.51;
    float root=length(vec3(a.x*.72,a.y,q.y*1.16))-.96;
    float branch=smin(vine,root,.62);
    float star=min(tri(t)-.38,tri(-t)-.31);
    float window=smin(-star,.64-a.x,.21);
    float skin=-smin(-sheet,-branch,.27);
    float coral=-smin(-skin,-window,.13);
    float tracery=max(abs(star)-.035,branch+.056);
    float d=smin(coral,tracery,.092);
    vec2 cell=fract(v.xy*.31)-.5;
    float arc=abs(length(cell-(cell.x+cell.y<0.?-.5:.5))-.5);
    float inlay=(arc-.066)/freq;
    d=smin(d,max(d-.024,inlay),.008);
    return vec4(d,min(abs(inlay)*2.,abs(star)),.5+.167*schwarz,arc<.1?1.:0.);
}`,
`
vec4 synthesis(vec4 q,float w){
    float r=length(q.xz), y=q.y, R=length(q.xyz);
    float polar=az(vec2(r,y));
    float equator=r/max(.001,R);
    float turn=.76*log(max(.08,R))+.19*phase;
    float angle=az(q.xz)+turn;
    float rib=r*flutes(angle,order);
    // Nested dipole lines obey R = L sin^2(theta).
    float L=equator*equator*(3.46+.76*resonance);
    float harmonic=sin(7.*polar+phase)*(.047+.17*uPanini.y);
    float flux=R-L+harmonic;
    float field=bevel(.38*abs(flux)-.096-w,rib-.116-w,.044);
    float pole=length(vec3(q.x,abs(y)-1.,q.z))-.41;
    float core=abs(pole)-.82*w;
    float spiral=turn+abs(polar)+.31*sin(3.*angle);
    float wing=abs(sin(spiral*6.))*R*.089-w*.73;
    float shell=abs(R-2.61-.49*cos(4.*polar+.28*sin(3.*angle))-harmonic)-w-.034;
    float fin=max(.64*shell,max(min(wing,rib-.061),.41+uPanini.w*.41-r));
    float inner=max(.46*abs(R-.57*L)-.066,rib-.21);
    // Dipole lines are scaled copies of each other, so a groove at constant
    // polar angle meets every shell alike. 57/PI leaves the poles uncut;
    // the depth fades where the spacing closes up near the origin.
    float groove=abs(fract(polar*18.143664+.5)-.5)*R/18.143664;
    float d=min(core,min(inner,min(field,fin)));
    d+=.76*max(.013*smoothstep(.3,1.2,R)-groove,0.);
    return vec4(d,min(abs(rib-.056),groove+.26*abs(shell)),sat(abs(flux)),fin<field?1.:0.);
}`
];

// Material response is interpolated at the hit point of the unified field.
const names = ['cathedral','energybody','glass','lotus','expressionism','flora','synthesis'];
const materials = [
`float trim=.5*min(m,1.), pane=step(1.5,m);
 vec3 gold=mix(vec3(1.,.51,.115),accent,.22);
 // The jewel is stained glass, the one cool source the gold answers.
 vec3 stained=mix(secondary,film,.28+.34*t);
 return coat(mix(.047*primary+gold*(.012+.14*trim),stained*(.26+.3*t),pane),
             mix(gold,stained,pane),mix(.93,.71,pane),mix(.079,1.,pane),mix(1.51,2.35,pane));`,
`vec3 copper=vec3(1.,.31,.048), blue=vec3(.029,.31,1.);
 vec3 chakra=.53+.47*cos(TAU*(vec3(.0,.667,.333)+.776*t));
 chakra=chakra*chakra+.035;
 vec3 side=m<.5?mix(copper,blue,smoothstep(-.4,.4,p.x)):
           (m<1.5?copper:(m<2.5?blue:(m<3.5?chakra:accent)));
 float lit=step(.5,m);
 return coat(.054*primary+side*(.017+.62*lit),side,.83,.49,.62+1.85*lit);`,
`float rail=step(1.5,m);
 vec3 fibre=mix(mix(accent,secondary,t),film,.62);
 // The rail is polished metal: little transmission, a crisp Fresnel rim.
 vec3 metal=mix(accent,vec3(1.,.95,.86),.35+.65*fresnel)*(1.+2.2*fresnel);
 return coat(mix(mix(primary,secondary,t)*.35,accent*.06,rail),mix(fibre,metal,rail),
             mix(.91,1.,rail),mix(1.,.12,rail),mix(1.26,.8,rail));`,
`vec3 petal=mix(primary,secondary,.14+.65*m);
 vec3 nectar=mix(accent,vec3(1.,.54,.12),.51);
 return coat(m>1.5?nectar:petal*(.14+.26*t),m>1.5?nectar:mix(secondary,film,.4),.46,.57,m>1.5?3.2:.81);`,
`vec3 pigment=mix(primary,secondary,smoothstep(-.45,.31,p.y+.1*sin(phase)));
 pigment=mix(pigment,vec3(.84,.018,.006),.58*step(.5,m));
 pigment=mix(pigment,mix(accent,vec3(.99,.44,.036),.61),.83*step(1.5,m));
 // The slash is obsidian: no pigment, no glow, only a hard dark sheen.
 float black=step(3.5,m);
 return coat(mix(pigment*(.48+.38*t),vec3(.006,.0055,.007)*(.6+.8*t),black),
             mix(mix(pigment,accent,.33),vec3(.055,.06,.075),black),
             mix(.23,.46,black),mix(.14,.04,black),mix(.57+.31*m,.05,black));`,
`return coat(mix(secondary,primary,t)*.56,mix(accent,secondary,.28),.53,.51,.46+.43*m);`,
`return coat(mix(primary,secondary,m)*.44,mix(accent,primary,.34*t),.83,.47,.68+.31*t);`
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
vec3 illuminate(vec3 p,vec3 rd,vec3 n,vec4 hit,float curve,float ao,float pixel,vec3 other){
    float t=mix(sat(hit.z),sat(other.y),other.x);
    float facing=sat(-dot(rd,n));
    float rim=(1.-facing)*(1.-facing);
    fresnel=rim*rim*(1.-facing);
    vec3 r=reflect(rd,n);
    float optical=t*optics.x+curve*optics.z;
    float path=.63*(1.-facing)+optical+.16*p.y+optics.y;
    film=.51+.49*cos(TAU*(path+vec3(.03,.37,.69)));
    primary=uColPrimary; secondary=uColSecondary; accent=uColAccent;
    MATERIAL
    float light=uLight;
    float glass=sat(mat.glass*(.14+1.19*light)+.34*optics.w);
    float gloss=mat.gloss*(.29+.79*light);
    float thickness=sat(.26+.51*t+.28*curve);
    // A seam widened to the pixel footprint keeps its integrated energy.
    float nativeWidth=emission.y*.81, filteredWidth=nativeWidth+pixel*.69;
    float seam=band(hit.y,filteredWidth)*nativeWidth/filteredWidth;
    float bevel=sat(abs(curve)*1.14);
    vec3 key=vec3(-.511,.703,.495);
    float diffuse=sat(dot(n,key));
    float back=sat(dot(n,vec3(.56,.66,-.5)));
    float panel=dot(r,vec3(.27,.85,.39))-.65;
    float softbox=band(panel,.025+.069*(1.-gloss))+.13*band(panel,.19);
    softbox+=.68*band(dot(r,vec3(.84,-.16,.52))+.37,.021+.025*glass);
    float sun=pow(sat(dot(r,key)),22.+112.*gloss);
    // Analytic internal caustics from the refracted ray and local thickness.
    vec3 through=refract(rd,n,.74-.12*thickness);
    vec3 z=(p+through*(.29+.48*thickness))*10.;
    vec3 caustic=sin(z+cos(z.zxy+phase*.31));
    float focus=band(dot(caustic,vec3(.7,.57,.83)),.068+.08*(1.-glass));
    vec3 dichroic=mix(mat.edge,film,.042+.81*glass*glass);
    float grain=fract(52.982*fract(dot(floor(p*390.),vec3(.06711,.005837,.1181))));
    // Settle to the mean once a pixel spans several grain cells.
    grain=mix(grain,.5,smoothstep(1.,3.,pixel*780.));
    vec3 pigment=mat.base*(.032+.83*diffuse*diffuse)*emission.z;
    pigment+=vec3(.039,.034,.038)*grain*(1.-light)*(.18+diffuse);
    pigment+=mat.base*mat.base*(.018+.18*uAudio.y+.24*uPulse.x+.16*uPulse.w);
    vec3 spec=mix(dichroic,vec3(1.,.91,.73),.31+.25*gloss);
    float specular=(.76*softbox+sun*3.1)*(.07+.91*gloss)*(1.+.55*uPulse.y+.40*uPulse.w);
    specular*=emission.w+.76*bevel;
    vec3 glow=compress(mat.edge*mat.glow*(seam+.073*band(hit.y,.032))*emission.x*(.21+1.54*light+.65*uPulse.y+.50*uPulse.w));
    vec3 rimLight=dichroic*(rim*(.032+light*.63+.42*uPulse.z+.35*uPulse.y)+back*back*(.053+.26*light)+bevel*(.21+.28*uPulse.x));
    vec3 refracted=glass*glass*(light+.45*uPulse.z)*film*(focus*(.22+1.27*light+.60*uPulse.y)*glass*glass+.026*thickness);
    vec3 reflected=mix(spec,film,.53*glass)*specular;
    return (pigment+rimLight+reflected+refracted)*ao+glow*(.38+.62*ao);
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
    vec3 haze=mix(uColPrimary,uColSecondary,sat(.5+.64*(uv.y-.5)+.42*(uv.x-.5)));
    vec3 rgb=uColVoid+haze*(.008*exp2(-1.85*radial2)+
        (.15*aura)*(.36+uLight+.42*uPulse.x+.38*uPulse.w));
    if(found){
        vec3 pos=ro+travel*rd, other, n=vec3(0.);
        vec4 hit=scene(pos,other);
        float curvature=0., ao=0.;
        for(int stage=1;stage<=6;stage++){
            float reach=stage==5?.045:.155;
            vec2 bits=vec2(ivec2(stage-1,(stage-1)>>1)&ivec2(1))*2.-1.;
            vec3 axis=vec3(bits.x*bits.y,bits.y,bits.x);
            vec3 off=stage<=4?axis*max(.00054,eps):n*reach;
            vec3 blend;
            float d=scene(pos+off,blend).x;
            if(stage<=4){
                n+=axis*d;
                curvature+=d-hit.x;
                if(stage==4) n=unit(n)*orientation;
            } else ao+=sat(1.-orientation*d/reach)*(stage==5?.45:.55);
        }
        curvature=clamp(curvature*.24*orientation/max(.00054,eps),-1.,1.);
        ao=pow(max(.09,1.-.86*ao),1.38);
        // Aerial perspective: only what lies behind the centre recedes.
        float recede=exp2(-.14*max(travel-length(ro),0.));
        rgb+=recede*illuminate(pos,rd,n,hit,curvature,ao,eps,other);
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
    // Preserve thin structures through the midpoint by bringing the
    // distance toward the union. Keep weights nonnegative at both ends.
    float bridge=min(1.55*s*(1.-s),.93*min(s,1.-s));
    result.x-=.31*s*(1.-s)+bridge*abs(fieldA.x-fieldB.x);`}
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
uniform vec4 uAudio,uPulse;
vec3 aces(vec3 x){
    return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
float pluma(vec3 rgb){
    float y=max(0.,dot(rgb,vec3(.2126,.7152,.0722)));
    return sqrt(y/(1.+y));
}
void main(){
    vec2 r=uv-.5;
    vec2 invRes=1./vec2(textureSize(uSource,0));
    vec3 rawCenter=texture(uSource,uv).rgb;
    float peakCenter=max(rawCenter.r,max(rawCenter.g,rawCenter.b));
    // Protect paper-white graphic grounds from bloom or chromatic washout while letting dark/HDR scenes blaze!
    float paperGuard=1.-smoothstep(.38,.62,peakCenter);
    float prismAmt=6.8*uLight+paperGuard*(26.*uPulse.y+18.*uPulse.x+22.*uPulse.w);
    vec2 d=r*dot(r,r)*prismAmt*invRes;
    vec3 c=vec3(texture(uSource,uv+d).r,rawCenter.g,texture(uSource,uv-d).b);
    // Perceptual FXAA-style edge smoother in compressed luma space: detects both dark-on-dark
    // and bright HDR stair-steps cleanly without blurring fine metallic detail.
    float lC=pluma(rawCenter);
    float lNW=pluma(texture(uSource,uv+vec2(-invRes.x, invRes.y)).rgb);
    float lNE=pluma(texture(uSource,uv+vec2( invRes.x, invRes.y)).rgb);
    float lSW=pluma(texture(uSource,uv+vec2(-invRes.x,-invRes.y)).rgb);
    float lSE=pluma(texture(uSource,uv+vec2( invRes.x,-invRes.y)).rgb);
    float lMin=min(lC,min(min(lNW,lNE),min(lSW,lSE)));
    float lMax=max(lC,max(max(lNW,lNE),max(lSW,lSE)));
    float lRange=lMax-lMin;
    if(lRange>max(.024,.095*lMax)){
        vec2 dir=vec2(-((lNW+lNE)-(lSW+lSE)),(lNW+lSW)-(lNE+lSE));
        float dirReduce=max((lNW+lNE+lSW+lSE)*.03125,.0078125);
        float rcpDir=1./(min(abs(dir.x),abs(dir.y))+dirReduce);
        dir=clamp(dir*rcpDir,vec2(-3.5),vec2(3.5))*invRes;
        vec3 rgbA=.5*(texture(uSource,uv+dir*.1667).rgb+texture(uSource,uv-dir*.1667).rgb);
        vec3 rgbB=.5*rgbA+.25*(texture(uSource,uv+dir*.5).rgb+texture(uSource,uv-dir*.5).rgb);
        float lB=pluma(rgbB);
        vec3 aa=(lB<lMin||lB>lMax) ? rgbA : rgbB;
        float aaMix=smoothstep(.024,.11,lRange);
        c=mix(c,vec3(aa.r+(c.r-rawCenter.r),aa.g,aa.b+(c.b-rawCenter.b)),aaMix*.88);
    }
    vec3 l=vec3(.2126,.7152,.0722);
    float bloomGain=.125+.165*uLight+paperGuard*(.26*uPulse.x+.36*uPulse.y+.20*uPulse.z+.42*uPulse.w);
    c+=texture(uBloom,uv).rgb*bloomGain;
    // Vivid musical chroma & dynamic micro-punch on dark/luminous scenes
    float cy=dot(c,l);
    float satBoost=1.+paperGuard*(.16*uAudio.y+.24*uPulse.z+.22*uPulse.w);
    c=max(vec3(0.),mix(vec3(cy),c,satBoost));
    c*=1.+paperGuard*(.14*uPulse.x+.18*uPulse.y+.22*uPulse.w);
    float vig=1.-(.57-.12*paperGuard*uPulse.x)*dot(r,r);
    c=pow(aces(c*vig),vec3(.454545));
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    color=vec4(c+(noise-.5)/255.,1.);
}`;

