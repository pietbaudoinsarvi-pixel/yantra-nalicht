// Linear HDR in and out. Bloom and display conversion belong to Ekatva.
export const WARP_MODES = [
  { index: 0, id: 'siren', name: 'SIREN Neural Flow', short: 'SIREN', desc: '3-layer sinusoidal implicit neural diffeomorphism & level-set frontier' },
  { index: 1, id: 'transport', name: 'Optimal Transport', short: 'Transport', desc: 'Luminance-mass advection along curl-potential optical flow geodesics' },
  { index: 2, id: 'turing', name: 'Turing Morphogenesis', short: 'Turing', desc: 'Live GPU Gray-Scott reaction-diffusion fronts seeded by scene edges' },
  { index: 3, id: 'mobius', name: 'Conformal Möbius Warp', short: 'Möbius', desc: 'Complex-analytic Riemann wormhole folding & chromatic lensing' },
  { index: 4, id: 'nca', name: 'Neural Cellular Automata', short: 'NCA', desc: 'Real-time Sobel-perception GPU neural cellular crystallization' },
  { index: 5, id: 'spectral', name: 'Spectral Phase-Vocoder', short: 'Spectral', desc: 'Multi-band Laplacian/Gabor frequency & phase swap interference' },
];

const header = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

const triangle = header + `
out vec2 uv;
void main(){
    vec2 p=vec2(gl_VertexID==1 ? 2.0 : 0.0, gl_VertexID==2 ? 2.0 : 0.0);
    uv=p;
    gl_Position=vec4(2.0*p-1.0,0.0,1.0);
}
`;

const common = `
uniform vec2 uSize;
uniform vec4 uNeural,uNeuralExtra,uAudio;
// Music envelopes, 0 to 1.5: x bass impact, y snare flash, z melodic air,
// w drop. They scale bounded warps and light only, never a clock or phase.
uniform vec4 uPulse;
uniform vec3 uColPrimary,uColSecondary,uColAccent;
uniform float uTime,uMorph,uFlow,uResonance,uLight,uDensity;
const float TAU=6.28318530718;
const float EPS=1.e-6;
const vec3 Y=vec3(.2126,.7152,.0722);
float sat(float x){return clamp(x,0.0,1.0);}
float pulse(float m){float t=4.0*m*(1.0-m);return t*t;}
vec2 perp(vec2 v){return vec2(-v.y,v.x);}
vec2 unit(vec2 v){return v*inversesqrt(max(dot(v,v),1.e-12));}
vec2 mirrorUV(vec2 p){return 1.0-abs(mod(p,2.0)-1.0);}
float angleOf(vec2 p){
    return dot(p,p)>1.e-12 ? atan(p.y,abs(p.x)<1.e-9 ? 1.e-9 : p.x) : 0.0;
}
vec2 aspect(){return uSize/max(1.0,min(uSize.x,uSize.y));}
vec2 position(vec2 p){return (2.0*p-1.0)*aspect();}
vec2 toUV(vec2 p){return .5+.5*p/aspect();}
float drive(){
    return dot(uNeural,vec4(.47,-.32,.26,.41))
          +dot(uNeuralExtra,vec4(-.29,.35,.43,-.23))
          +dot(uAudio.yz,vec2(.11,.08));
}
float clockPhase(){return .39*uTime+drive();}
vec3 fire(float x){
    float a=.5+.5*cos(TAU*x+drive());
    vec3 dye=mix(mix(uColPrimary,uColSecondary,a),uColAccent,.32+.24*sin(4.0*x+clockPhase()));
    // Pearl, not neon: the palette keeps its hue, the interference only tints.
    dye=mix(vec3(dot(dye,Y)),dye,.78);
    vec3 film=.70+.22*cos(TAU*(x+vec3(.0,.33333,.66667)));
    return (.76*dye+.24*film)*(.54+uLight)*(.64+.76*uResonance+.25*uAudio.w
        +dot(uPulse,vec4(.55,.95,.45,1.10)));
}
vec4 finite4(vec4 x){
    // Test the exponent directly. D3D fast math can fold isnan away.
    uvec4 mask=uvec4(0x7f800000u);
    return any(equal(floatBitsToUint(x)&mask,mask)) ? vec4(0.0) : x;
}
`;

const fragment = header + `
in vec2 uv;
layout(location=0) out vec4 color;
uniform sampler2D uTexA,uTexB,uStructureA,uStructureB,uState;
` + common + `
vec2 pixel(sampler2D t){return 1.0/max(vec2(textureSize(t,0)),vec2(1.0));}
vec3 hdr(sampler2D t,vec2 p){return clamp(finite4(textureLod(t,p,0.0)).rgb,vec3(-128.0),vec3(128.0));}
float cover(float field,float progress){
    float w=clamp(1.25*fwidth(field),.0005,.009);
    return smoothstep(-w,w,progress-clamp(field,.025,.975));
}
vec3 material(vec2 a,vec2 b,float field){
    return mix(hdr(uTexA,mirrorUV(a)),hdr(uTexB,mirrorUV(b)),cover(field,uMorph));
}
// Squash ownership into (.03,.97) without plateaus, so no region flips at once.
float level(float x){return .5+.47*tanh(2.05*(x-.5));}
// Added light saturates softly and yields on bright ground. Only the crest
// of a line may cross Ekatva's .85 bloom threshold, and on paper not even
// that: there a beat turns into color, never into a white flood.
vec3 gildRef(vec3 c,vec3 glow,float refY){
    float y=max(0.0,dot(glow,Y)),ground=max(0.0,dot(c,Y)),base=max(ground,refY);
    vec3 lit=c+.9*glow/((.9+y)*(1.0+1.3*ground));
    float roof=max(base,mix(4.0,.8394,smoothstep(.32,.56,base)));
    return lit*min(1.0,roof/max(.0001,dot(lit,Y)));
}
vec3 gild(vec3 c,vec3 glow){return gildRef(c,glow,max(0.0,dot(c,Y)));}
// A hairline of light with a contact shadow on the receding scene. Width is
// measured in pixels of a 720 line image and fades where the field is busy.
vec3 frontier(vec3 c,float field,float progress,float e,vec3 dye){
    float slope=fwidth(field),grain=.5/max(1.0,min(uSize.x,uSize.y));
    float s=1440.0*grain*(progress-field)/max(slope,grain),busy=slope/(24.0*grain);
    float amount=e/(1.0+busy*busy);
    float shade=(1.0-smoothstep(-1.0,1.0,s))*exp(.11*min(s,0.0));
    float halo=.05+dot(uPulse,vec4(.07,.14,.04,.16));
    float light=.62*exp(-.6*abs(s))+halo*exp(-.07*abs(s));
    return gildRef(c*(1.0-.32*amount*shade),amount*light*dye,max(0.0,dot(c,Y)));
}
void emitHDR(vec3 c){color=clamp(finite4(vec4(c,1.0)),vec4(0.0),vec4(65000.0));}
`;

const copy = header + `
uniform sampler2D uTexA;
out vec4 color;
void main(){color=texelFetch(uTexA,ivec2(gl_FragCoord.xy),0);}
`;

// Compressed luminance, signed Sobel derivatives and edge magnitude.
const sobel = `
float lightAt(sampler2D t,vec2 p){
    float y=max(0.0,dot(hdr(t,p),Y));
    return y/(1.0+y);
}
vec4 structureAt(sampler2D t,vec2 p,vec2 d){
    float nw=lightAt(t,p+vec2(-d.x,d.y)), ne=lightAt(t,p+d);
    float sw=lightAt(t,p-d), se=lightAt(t,p+vec2(d.x,-d.y));
    float x=lightAt(t,p+vec2(d.x,0.0))-lightAt(t,p-vec2(d.x,0.0));
    float y=lightAt(t,p+vec2(0.0,d.y))-lightAt(t,p-vec2(0.0,d.y));
    vec2 g=.25*vec2(ne+se-nw-sw+2.0*x,ne+nw-se-sw+2.0*y);
    return vec4(lightAt(t,p),g,length(g));
}
`;
const edges = fragment + sobel + `
layout(location=1) out vec4 other;
void main(){
    vec2 d=1.5*pixel(uTexA);
    color=structureAt(uTexA,uv,d);
    other=structureAt(uTexB,uv,d);
}
`;
// After seeding, only the destination edge magnitude feeds the live cells.
const guide = fragment + sobel + `
void main(){
    color=structureAt(uTexB,uv,1.5*pixel(uTexB));
}
`;

// Designed sinusoidal weights, column-major. Evaluate the 1D networks once
// per row/column so both inverse shears sample exactly the same profiles.
const network = `
const mat4 W0=mat4(
    1.42,-.73,1.11,.36, -.81,1.61,.52,-1.32,
    .64,.77,-1.48,1.04, 1.15,-1.23,.83,.69);
const mat4 W1=mat4(
    .88,.41,-.56,.29, -.32,.93,.48,-.73,
    .62,-.37,.84,.51, .46,.72,-.31,.91);
const mat4 W2=mat4(
    .72,-.52,.37,.84, .43,.76,-.91,.23,
    -.68,.44,.73,-.51, .55,-.39,.62,.79);
vec4 siren(vec4 x,vec4 g){
    vec4 n=uNeural,k=uNeuralExtra;
    vec4 h=sin(3.2*(W0*(x*(1.0+.12*n)))+.53*k+.35*g);
    h=sin(1.85*(W1*(h*(1.0+.11*k)))+.41*n+.23*g.wxyz);
    return sin(1.44*(W2*(h*(1.0+.10*n.wxyz)))+.32*k.wxyz);
}
`;
const profiles = fragment + network + `
uniform int uAxis;
void main(){
    float s=uv.x;
    vec4 g=vec4(0.0);
    for(int i=0;i<48;i++){
        vec2 p=vec2((float(i)+.5)/48.0,s);
        if(uAxis==1) p=p.yx;
        vec4 a=texture(uStructureA,p),b=texture(uStructureB,p);
        g+=vec4(a.r-b.r,a.gb-b.gb,a.a+b.a);
    }
    vec4 h=siren(vec4(2.0*s-1.0,sin(TAU*s),cos(TAU*s),sin(.19*uTime)),g*(3.0/48.0));
    color=vec4(.64*h.x+.36*h.w,.69*h.y-.31*h.z,h.zw);
}
`;
const siren = fragment + network + `
uniform sampler2D uRows,uColumns;
// Cubic B-spline in two bilinear fetches.
vec2 spline(sampler2D t,float s){
    float n=max(1.0,float(textureSize(t,0).x));
    float x=s*n-.5,f=fract(x),b=floor(x);
    float a=1.0-f;
    vec4 w=vec4(a*a*a,4.0-6.0*f*f+3.0*f*f*f,4.0-6.0*a*a+3.0*a*a*a,f*f*f)/6.0;
    vec2 v=w.xz+w.yw;
    vec2 p=(b+vec2(-.5,1.5)+w.yw/max(v,vec2(EPS)))/n;
    return v.x*texture(t,vec2(p.x,.5)).rg+v.y*texture(t,vec2(p.y,.5)).rg;
}
float deform(float x,float h){
    x=sat(x);
    float e=exp(clamp(h,-.75,.75));
    return sat(x*e/max(EPS,1.0+x*(e-1.0)));
}
vec2 shear(vec2 p,float s){
    p.x=deform(p.x,.5*s*spline(uRows,p.y).r);
    p.y=deform(p.y,s*spline(uColumns,p.x).g);
    p.x=deform(p.x,.5*s*spline(uRows,p.y).r);
    return p;
}
// Broad structure only. Pixel detail would crackle the silk frontier.
vec4 calm(sampler2D t){
    vec2 d=.008/aspect();
    return .25*(texture(t,uv+d)+texture(t,uv-d)
               +texture(t,uv+vec2(d.x,-d.y))+texture(t,uv+vec2(-d.x,d.y)));
}
void main(){
    float m=uMorph,e=pulse(m);
    // Both shears vanish with their own morph weight, so a kick may swing
    // them hard in the middle and still leave each end exactly in place.
    float s=.38+.26*uFlow+.025*uNeuralExtra.z+.40*uPulse.x+.24*uPulse.w;
    vec4 a=calm(uStructureA),b=calm(uStructureB);
    // The network wanders through its own domain, also when morph stands still.
    vec2 wander=.16*vec2(cos(.11*uTime),sin(.13*uTime));
    vec4 h=siren(vec4(position(uv)+wander,.6*a.r,.6*b.r),.6*vec4(a.gb,b.gb));
    float surge=e*(.09*uPulse.x+.05*uPulse.z+.06*uPulse.w);
    float field=level(.5+.245*h.z+.125*h.w+.085*(a.r-b.r)+.045*sin(TAU*uv.y+clockPhase())
                +surge*sin(4.0*h.x+3.0*h.w));
    // A neural current runs along the hidden activations of the same net.
    vec2 flow=e*(.006+.034*uPulse.x+.014*uPulse.z+.026*uPulse.w)*h.xy/aspect();
    vec3 c=material(shear(uv,-m*s)+flow,shear(uv,(1.0-m)*s)-flow,field);
    vec3 dye=fire(.05*uTime+.22*h.x+.41*h.y);
    c=frontier(c,field,m,e,1.15*dye);
    // Energy gathers around the frontier and along the synapses behind it.
    float corona=exp(-11.0*abs(field-m));
    float synapse=exp(-13.0*abs(sin(3.5*h.x+2.5*h.y)));
    emitHDR(gild(c,e*dye*(corona*dot(uPulse,vec4(.10,.15,.04,.17))
        +synapse*(.02+dot(uPulse,vec4(.04,.15,.10,.12))))));
}
`;

// Integer hash keeps asynchronous firing deterministic across frame rates.
const cells = `
uniform int uSeed,uTick;
float hashCell(ivec2 p,int t){
    uint h=uint(p.x)*1597334677u ^ uint(p.y)*3812015801u ^ uint(t)*2246822519u ^ uint(uSeed);
    h=(h^(h>>16u))*2246822519u;
    h=(h^(h>>13u))*3266489917u;
    return float((h^(h>>16u))&16777215u)/16777216.0;
}
vec4 bounded(vec4 v){return clamp(finite4(v),vec4(0.0,0.0,0.0,-1.0),vec4(1.0));}
`;
const seedCells = fragment + cells + `
uniform int uAutomaton;
// Smooth quasi-random swell in [-1,1]. No lattice, hence no tile to see.
float swell(vec2 q){
    return (sin(q.x+1.3*sin(.83*q.y+.4))+sin(1.21*q.y-1.1*sin(.71*q.x)+1.7)
           +sin(.73*q.x+.67*q.y+.9*sin(.59*q.x-.47*q.y)))/3.0;
}
vec2 curl(vec2 q){
    const vec2 h=vec2(.02,0.0);
    return perp(vec2(swell(q+h)-swell(q-h),swell(q+h.yx)-swell(q-h.yx)))/.04;
}
void main(){
    float a=smoothstep(.018,.19,texture(uStructureA,uv).a);
    float b=smoothstep(.018,.19,texture(uStructureB,uv).a);
    vec2 offset=40.0*vec2(hashCell(ivec2(3,7),1),hashCell(ivec2(5,11),2));
    vec2 q=8.0*position(uv)+offset;
    q+=1.1*curl(.55*q);
    q+=.45*curl(1.3*q+7.0);
    float first=swell(q),second=swell(1.13*perp(q)+vec2(5.3,2.9));
    // Edges are sown as fine grain, soft at the scale of one cell.
    float grain=smoothstep(-.12,.34,swell(.62*gl_FragCoord.xy+offset));
    float sown=max(a,.85*b)*grain;
    if(uAutomaton==1){
        // Thin firing arcs, cut open where a second swell has left the ground
        // recovering. Each open end is a nucleus that curls into a spiral.
        float arc=smoothstep(-.03,.06,first)*(1.0-smoothstep(.13,.27,first));
        float rested=smoothstep(-.17,.17,second);
        color=bounded(vec4(.82*max(arc,sown),.12*b+.46*rested,0.0,.10*second));
    }else{
        float nucleus=smoothstep(.40,.62,first)*smoothstep(.05,.35,second);
        float seed=max(nucleus,sown);
        color=bounded(vec4(1.0-.48*seed,.36*seed,0.0,0.0));
    }
}
`;
const stencil = fragment + cells + `
vec4 cell(ivec2 p){
    // Both writers clamp and sanitize their output before storage.
    return texelFetch(uState,clamp(p,ivec2(0),textureSize(uState,0)-ivec2(1)),0);
}
// A rare round spore at a random place in its plot, with a soft rim.
float sporeAt(vec2 p,float rarity,int t){
    ivec2 plot=ivec2(p)/14;
    vec2 core=vec2(plot*14)+4.5+5.0*vec2(hashCell(plot,t+101),hashCell(plot,t+202));
    return step(rarity,hashCell(plot,t))*(1.0-smoothstep(1.5,4.2,length(p-core)));
}
void main(){
    ivec2 p=ivec2(gl_FragCoord.xy);
    vec4 c=cell(p),n=cell(p+ivec2(0,1)),s=cell(p-ivec2(0,1));
    vec4 e=cell(p+ivec2(1,0)),w=cell(p-ivec2(1,0));
    vec4 ne=cell(p+ivec2(1,1)),sw=cell(p-ivec2(1,1));
    vec4 nw=cell(p+ivec2(-1,1)),se=cell(p+ivec2(1,-1));
    vec4 lap=.20*(n+s+e+w)+.05*(ne+sw+nw+se)-c;
    float edge=smoothstep(.018,.22,texture(uStructureB,uv).a);
    // Slow travelling seasons keep a parked morph growing here, resting there.
    vec2 q=position(uv);
    float season=sin(2.3*q.x+.17*uTime+drive())
                *cos(1.9*q.y-.13*uTime+1.7*sin(1.1*q.x+.07*uTime));
`;
const chemistry = stencil + `
    float f=clamp(.034+.005*uNeural.x+.002*uAudio.y+.003*(uDensity-.5)+.005*season
             +.0025*uPulse.x,.024,.046);
    // Kill follows the fold k=sqrt(f)/2-f of the Gray-Scott equations. A narrow
    // band beyond it makes patterns, on either side lies solid or empty.
    float k=.5*sqrt(f)-f+clamp(.0029+.0010*uNeuralExtra.y
             +.0006*(uResonance-.5)+.0007*season,.0018,.0042);
    float r=c.r*c.g*c.g,e0=pulse(uMorph);
    float u=sat(c.r+.82*(.16*lap.r-r+f*(1.0-c.r)));
    float v=sat(c.g+.82*(.08*lap.g+r-(f+k)*c.g));
    v+=.006*e0*edge*smoothstep(-.2,.9,season)*(1.0-v)*(1.0+1.4*uPulse.x+1.2*uPulse.w);
    // Rare spores resettle exhausted ground, so the tissue cannot die out.
    v=max(v,.32*step(.2,e0)*step(.9,c.r)*sporeAt(gl_FragCoord.xy,.992,uTick/40));
    // Ownership is a fading memory: quick to grow, two seconds to let go.
    float veil=smoothstep(.10,.29,v)*(.65+.35*uMorph);
    float colony=mix(c.b,veil,veil>c.b ? .16 : .003);
    color=clamp(finite4(vec4(u,v,colony,12.0*r)),0.0,1.0);
}
`;

// Two four-wide hidden blocks project the 16-channel perception vector.
// The signed fourth channel allows an oscillator without negative ownership.
const automaton = stencil + `
    const mat4 A0=mat4(.72,-.41,.20,.51, -.54,.62,.31,-.24,
                       .38,.17,.81,-.52, .29,-.73,.45,.66);
    const mat4 A1=mat4(.37,.82,-.29,.14, -.42,.26,.76,-.36,
                       .68,-.31,.19,.53, -.27,.49,-.61,.72);
    const mat4 A2=mat4(.61,-.23,.44,.35, .16,.72,-.48,.52,
                       -.53,.28,.65,.31, .42,-.51,.33,.73);
    const mat4 A3=mat4(.83,-.37,.21,.42, .26,.66,-.52,.14,
                       -.47,.32,.74,-.38, .35,.51,.18,.69);
    vec4 dx=.125*(ne+2.0*e+se-nw-2.0*w-sw);
    vec4 dy=.125*(nw+2.0*n+ne-sw-2.0*s-se);
    vec4 h=A0*c+A1*dx+A2*dy+A3*lap+.12*uNeural+.08*uAudio-.24;
    vec4 j=A2*c.wxyz-A3*dx+A0*dy+A1*lap+.13*uNeuralExtra+.07*uAudio.wxyz-.19;
    h/=1.0+exp(-clamp(h,-12.0,12.0));
    j/=1.0+exp(-clamp(j,-12.0,12.0));
    // The network only sculpts moving fronts. A bias on resting cells would
    // flood the whole tissue to one solid value.
    float front=smoothstep(.02,.30,length(vec4(dx.ra,dy.ra)));
    vec4 d=.022*front*tanh(.46*transpose(A1)*h-.41*transpose(A2)*j);
    // Excitable medium (Barkley): fire, recover, rest, fire again. It has no
    // steady filled state, so it keeps travelling at any parked morph.
    // Bass and drops make it more excitable. The floor keeps rest stable.
    float threshold=max(.014,(c.g+.050-.025*edge+.012*season
                   -.014*uPulse.x-.010*uPulse.w)/.75);
    // Six-fold surface tension: fronts run faster along crystal axes. This is
    // cos(6 theta) of the gradient through triple angles, without a branch cut.
    vec2 axis=unit(vec2(dx.r,dy.r));
    float triple=axis.x*(4.0*axis.x*axis.x-3.0);
    float facet=smoothstep(.01,.12,length(vec2(dx.r,dy.r)))*(2.0*triple*triple-1.0);
    d.r+=.80*(1.0+.30*facet)*lap.r+.35*c.r*(1.0-c.r)*(c.r-threshold);
    d.g+=.009*(c.r-c.g);
    float veil=smoothstep(.20,.70,c.r);
    d.b=(veil>c.b ? .10 : .013)*(veil-c.b);
    d.a+=.12*lap.a-.085*c.a+.025*(dx.r-dy.g);
    // Cells still fire unevenly, but none skips a beat. All-or-nothing firing
    // left single square texels standing in the front. The mean stays .44.
    vec4 next=c+mix(.32,.56,hashCell(p,uTick))*d;
    // Rested ground may nucleate a new crystal.
    float spore=sporeAt(gl_FragCoord.xy,.9983,uTick/24)*step(c.g,.12);
    next.r=max(next.r,spore);
    color=bounded(next);
}
`;

const tissue = fragment + cells + `
float noiseAt(vec2 p){
    ivec2 i=ivec2(floor(p));
    vec2 f=fract(p);
    f=f*f*f*(10.0+f*(6.0*f-15.0));
    return mix(mix(hashCell(i,7),hashCell(i+ivec2(1,0),7),f.x),
               mix(hashCell(i+ivec2(0,1),7),hashCell(i+ivec2(1),7),f.x),f.y)-.5;
}
// Bent and rotated octaves hide the square lattice of the value noise.
float driftAt(vec2 p){
    p+=.32*vec2(sin(1.7*p.y+.6),cos(1.5*p.x+1.9));
    return .68*noiseAt(p)+.42*noiseAt(mat2(1.28,.96,-.96,1.28)*p+vec2(11.3,4.7));
}
// Low relief under one gallery lamp. Flat tissue keeps its exact radiance.
vec3 relief(vec3 c,vec2 slope,float e,vec3 sheen){
    vec3 n=normalize(vec3(-slope,1.0));
    float lit=dot(n,vec3(-.451,.621,.641))-.641;
    // Paper may only be shaded. Raised slopes would lift it over the bloom.
    if(lit>0.0) lit*=1.0-smoothstep(.42,.78,dot(c,Y));
    float spec=pow(max(dot(n,vec3(-.249,.343,.906)),0.0),48.0);
    return gild(c*(1.0+.5*e*lit),e*max(spec-.01,0.0)*sheen);
}
void main(){
    vec2 d=pixel(uState),p=position(uv);
    // The cells live at half resolution. Four shared diagonal taps smooth the
    // value and give the slope over the same two texels as a central difference.
    vec4 ne=texture(uState,uv+.75*d),sw=texture(uState,uv-.75*d);
    vec4 se=texture(uState,uv+.75*vec2(d.x,-d.y)),nw=texture(uState,uv+.75*vec2(-d.x,d.y));
    vec4 c=.25*(ne+sw+se+nw);
    vec4 dx=.6667*(ne+se-nw-sw),dy=.6667*(ne+nw-se-sw);
    float e=pulse(uMorph),f=.66+.76*uFlow+1.15*uPulse.x+.85*uPulse.w;
    float drift=driftAt(2.4*p+.24*vec2(cos(clockPhase()),sin(clockPhase())));
    // Turbulence of the front: a finer drift that only swells with the beat.
    float storm=e*(.16*uPulse.x+.08*uPulse.z+.12*uPulse.w)
               *noiseAt(5.7*p.yx+.30*vec2(sin(.31*uTime),cos(.27*uTime)));
`;
const turing = tissue + `
    vec2 g=vec2(dx.g,dy.g)/aspect();
    float field=level(.64-.38*c.b-.19*c.g+.18*(uv.y-.5)+.30*drift+.07*sin(3.0*p.x+clockPhase())+storm);
    vec3 base=material(uv-.09*e*f*g,uv+.065*e*f*perp(g),field);
    vec3 dye=fire(.05*uTime+.30*c.b-.3*c.g+.12*drift);
    base=relief(base,(5.0+4.0*uPulse.x+3.0*uPulse.w)*vec2(dx.g,dy.g),e,(.30+.45*uPulse.y)*dye);
    base=frontier(base,field,uMorph,e,dye);
    // The wall is iridescent: its film slides with the depth of the cell.
    float wall=exp(-75.0*abs(c.g-.185));
    float breath=exp(-22.0*abs(c.g-.150));
    vec3 film=.5+.5*cos(TAU*(5.0*c.g+.05*uTime+vec3(.0,.33333,.66667)));
    float power=dot(uPulse,vec4(.10,.24,.20,.26));
    emitHDR(gild(base,e*dye*mix(vec3(1.0),1.6*film,sat(.25+.4*uPulse.z))
        *(wall*(.13+power)+.35*power*breath+c.a*(.16+.30*uPulse.z+.20*uPulse.y))));
}
`;
const nca = tissue + `
    vec2 v=vec2(dx.r,dy.r)+.6*perp(vec2(dx.a,dy.a));
    float theta=angleOf(v);
    float crystal=.5+.5*cos(6.0*theta+.6*drive());
    float field=level(.64-.41*c.b-.17*c.r+.12*c.g+.14*c.a+.36*drift+.10*p.x+storm);
    float ridge=smoothstep(.05,.40,length(v))*(.25+.75*crystal*crystal);
    // Growth lines inside the crystal: level sets of its two species.
    float vein=exp(-26.0*abs(c.r-1.6*c.g-.06))*smoothstep(.02,.20,length(v));
    vec2 bend=e*f*v/((1.0+2.0*length(v))*aspect());
    vec3 base=material(uv-.050*bend,uv+.035*perp(bend),field);
    vec3 dye=fire(.05*uTime+.16*crystal+.40*c.a-.30*c.g);
    base=relief(base,(1.1+.9*crystal)*(1.0+.8*uPulse.x+.6*uPulse.w)*v,e,(.34+.50*uPulse.y)*dye);
    base=frontier(base,field,uMorph,e,dye);
    // Prism sheen: the facet angle picks the color, whole turns only.
    vec3 film=.5+.5*cos(TAU*(vec3(.0,.33333,.66667)+.40*crystal+.9*c.g+.05*uTime));
    vec3 sheen=dye*mix(vec3(1.0),1.6*film,sat(.30+.4*uPulse.z));
    emitHDR(gild(base,e*sheen*(ridge*(.20+dot(uPulse,vec4(.22,.55,.28,.55)))
        +vein*(.08+dot(uPulse,vec4(.10,.34,.30,.30)))
        +c.r*(.03+.06*uPulse.x+.05*uPulse.w))));
}
`;

const mobius = fragment + `
vec2 mul(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
vec2 transform(vec2 z,vec2 a){
    vec2 b=vec2(1.0,0.0)-mul(vec2(a.x,-a.y),z);
    return mul(z-a,vec2(b.x,-b.y))/max(dot(b,b),1.e-8);
}
vec2 powerUV(vec2 l,vec2 exponent){
    vec2 z=mul(l,exponent);
    return toUV(exp(clamp(z.x,-9.0,9.0))*vec2(cos(z.y),sin(z.y)));
}
vec3 lens(sampler2D t,vec2 q,vec2 d){
    return vec3(hdr(t,mirrorUV(q+d)).r,hdr(t,mirrorUV(q)).g,hdr(t,mirrorUV(q-d)).b);
}
// Evaluate both continuations at the rotating cut. Blend radiance only in
// its pixel footprint, avoiding a long interpolation across texture space.
vec3 sheet(sampler2D t,vec2 z,vec2 exponent,float cut,vec2 d){
    vec2 local=mul(z,vec2(cos(cut),-sin(cut)));
    float a=angleOf(local);
    float seam=clamp(2.0*fwidth(unit(local).y),.002,.16);
    float weight=.5*(1.0-smoothstep(0.0,seam,.5*TAU-abs(a)));
    vec2 l=vec2(.5*log(max(dot(z,z),1.e-8)),a+cut);
    vec3 c=lens(t,powerUV(l,exponent),d);
    if(weight>0.0){
        l.y-=sign(a)*TAU;
        c=mix(c,lens(t,powerUV(l,exponent),d),weight);
    }
    return c;
}
void main(){
    float e=pulse(uMorph),angle=.17*uTime+drive();
    vec2 z=position(uv);
    // The map has a pole at distance 1/|a|. The cap keeps it past the corners
    // of a 16:9 image, whatever the music asks for.
    vec2 a=e*min(.47,.25+.18*uFlow+.012*sin(.37*uTime)+.105*uPulse.x+.080*uPulse.w)
          *vec2(cos(angle),sin(angle));
    vec2 w=transform(z,a);
    // The beat widens the lens itself. Monotonic in the radius, so no fold.
    w*=1.0-e*(.13*uPulse.x+.09*uPulse.w)*exp(-1.6*min(dot(w,w),40.0));
    float r=length(w),theta=angleOf(w),lr=log(max(.0001,r));
    float field=level(.50+.24*(lr+.46*sin(3.0*theta+angle-1.6*lr)));
    vec2 d=e*(.0015+.004*uResonance+dot(uPulse,vec4(.004,.010,.003,.007)))
          *unit(w)/(max(.28+r,.28)*aspect());
    // Keep both logs centered near zero. Shifting a log by a half turn
    // would shrink one sheet by exp(-.64*pi) at maximum curvature.
    float cut=.45*sin(angle);
    // The beat winds both spirals tighter. The sum stays near .8, so the
    // continuations at the cut keep a usable zoom and do not alias.
    float wind=.07*uPulse.x+.05*uPulse.w;
    vec3 ca=sheet(uTexA,w,vec2(1.0+.32*e,(.63+wind)*e),cut,d);
    vec3 cb=sheet(uTexB,transform(z,-a),vec2(1.0-.24*e,-(.56+wind)*e),-cut,d);
    float mouth=1.0+.26*uPulse.x+.22*uPulse.w;
    float throat=1.0-smoothstep(.02,.23*mouth,r);
    // Whole turns of theta only, otherwise the dye tears at the branch cut.
    vec3 dye=fire(.13*lr+.07*sin(theta)+.05*uTime);
    vec3 c=mix(ca,cb,cover(field,uMorph));
    float baseY=max(0.0,dot(c,Y));
    c=frontier(c,field,uMorph,e,dye*(.85+.25*cos(3.0*theta-.6*uTime)));
    c*=1.0-.94*e*throat;
    // The photon ring where the dark throat opens: quiet at rest, blazing on
    // the beat, with one fainter echo of light that circled twice.
    float ring=(r-.25*mouth)/(.022+.010*uPulse.w);
    float echo=(r-.335*mouth)/.011;
    float corona=exp(-7.0*abs(r-.25*mouth));
    emitHDR(gildRef(c,e*dye*(exp(-ring*ring)*(.16+dot(uPulse,vec4(.55,.75,.20,.90)))
        +exp(-echo*echo)*(.04+dot(uPulse,vec4(.16,.40,.24,.36)))
        +corona*dot(uPulse,vec4(.08,.07,.02,.12))),baseY));
}
`;

// Separable binomial [1,4,6,4,1]/16. Keep the two scenes in lockstep.
const gaussian = fragment + `
layout(location=1) out vec4 other;
uniform vec2 uAxis;
vec3 blur(sampler2D t){
    vec2 d=pixel(t)*uAxis;
    return (6.0*hdr(t,uv)+4.0*(hdr(t,uv-d)+hdr(t,uv+d))
           +hdr(t,uv-2.0*d)+hdr(t,uv+2.0*d))*.0625;
}
void main(){color=vec4(blur(uTexA),1.0);other=vec4(blur(uTexB),1.0);}
`;

// Reduce three frequency scales to luminous mass and mean radiance.
// The local structure tensor distinguishes coherent edges from isotropic noise.
const density = fragment + sobel + `
uniform sampler2D uMidA,uMidB,uLowA,uLowB;
uniform vec2 uGrid;
vec2 measure(sampler2D t){
    vec3 tensor=vec3(0.0);
    float rho=0.0,gradient=0.0,mean=0.0;
    for(int y=0;y<5;y++) for(int x=0;x<5;x++){
        vec2 p=uv+((vec2(float(x),float(y))+.5)*.2-.5)/max(uGrid,vec2(1.0));
        vec4 g=structureAt(t,p,pixel(t));
        tensor+=vec3(g.g*g.g,g.g*g.b,g.b*g.b);
        rho+=pow(max(g.r,0.0),1.35);
        gradient+=g.a;
        mean+=max(0.0,dot(hdr(t,p),Y));
    }
    float coherence=length(vec2(tensor.x-tensor.z,2.0*tensor.y))/(tensor.x+tensor.z+EPS);
    return .04*vec2(rho+(.24+.12*coherence)*gradient,mean);
}
void main(){
    vec2 a=.55*measure(uTexA)+.30*measure(uMidA)+.15*measure(uLowA);
    vec2 b=.55*measure(uTexB)+.30*measure(uMidB)+.15*measure(uLowB);
    color=finite4(vec4(.0005+vec2(a.x,b.x),a.y,b.y));
}
`;
const gridMath = `
uniform sampler2D uDensityGrid;
uniform int uCount;
ivec2 cellAt(int i){
    int w=max(1,textureSize(uDensityGrid,0).x);
    return ivec2(i%w,i/w);
}
vec2 gridUV(ivec2 i){
    return (vec2(i)+.5)/max(vec2(1.0),vec2(textureSize(uDensityGrid,0)));
}
float cost(vec2 a,vec2 b){
    vec2 d=(a-b)*uSize/max(1.0,max(uSize.x,uSize.y));
    return dot(d,d);
}
const float REG=.035;
`;
const normalizeMass = fragment + gridMath + `
void main(){
    vec4 sum=vec4(0.0);
    for(int i=0;i<256;i++){
        if(i>=uCount) break;
        sum+=texelFetch(uDensityGrid,cellAt(i),0);
    }
    vec2 ab=texelFetch(uDensityGrid,ivec2(gl_FragCoord.xy),0).rg;
    color=vec4(log(max(ab/max(sum.rg,vec2(EPS)),vec2(1.e-10))),sum.ba/max(1.0,float(uCount)));
}
`;
// Alternating log-domain Sinkhorn projections. Online log-sum-exp uses
// one pass over the opposite marginal, even for near-empty scenes.
const sinkhorn = fragment + gridMath + `
uniform int uAxis,uCold;
void main(){
    float peak=-1.e8,sum=0.0;
    for(int j=0;j<256;j++){
        if(j>=uCount) break;
        ivec2 ij=cellAt(j);
        vec2 fg=texelFetch(uState,ij,0).rg;
        float prev=uCold==1 ? 0.0 : (uAxis==0 ? fg.g : fg.r);
        float v=(prev-cost(uv,gridUV(ij)))/REG;
        float nextPeak=max(peak,v);
        sum=sum*exp(peak-nextPeak)+exp(v-nextPeak);
        peak=nextPeak;
    }
    ivec2 p=ivec2(gl_FragCoord.xy);
    vec2 mass=texelFetch(uDensityGrid,p,0).rg;
    vec2 fg=uCold==1 ? vec2(0.0) : texelFetch(uState,p,0).rg;
    float projection=REG*((uAxis==0 ? mass.r : mass.g)-peak-log(max(sum,EPS)));
    if(uAxis==0) fg.r=projection; else fg.g=projection;
    color=finite4(vec4(clamp(fg,-8.0,8.0),0.0,1.0));
}
`;
const splatVertex = header + common + gridMath + `
uniform sampler2D uState,uPrevious,uRaw;
uniform float uRefresh;
out vec2 vOffset;
flat out vec4 vCoords;
flat out vec3 vWeight;
vec2 potential(ivec2 i){
    return mix(texelFetch(uPrevious,i,0).rg,texelFetch(uState,i,0).rg,uRefresh);
}
void main(){
    int n=max(1,uCount);
    ivec2 i=cellAt(gl_InstanceID/n),j=cellAt(gl_InstanceID%n);
    vec2 a=gridUV(i),b=gridUV(j);
    float mass=float(n)*exp(clamp((potential(i).r+potential(j).g-cost(a,b))/REG,-40.0,0.0));
    if(mass<.00015){gl_Position=vec4(2.0,2.0,0.0,1.0);return;}
    vec2 p=mix(a,b,uMorph),stepUV=1.0/max(vec2(textureSize(uRaw,0)),vec2(1.0));
    vec2 phase=p*vec2(5.0,7.0)+vec2(clockPhase(),-clockPhase());
    vec2 curl=.025*vec2(-7.0*sin(phase.x)*cos(phase.y),5.0*cos(phase.x)*sin(phase.y));
    vec2 dx=vec2(stepUV.x,0.0),dy=dx.yx;
    vec2 gx=textureLod(uDensityGrid,p+dx,0.0).rg-textureLod(uDensityGrid,p-dx,0.0).rg;
    vec2 gy=textureLod(uDensityGrid,p+dy,0.0).rg-textureLod(uDensityGrid,p-dy,0.0).rg;
    vec2 slope=vec2(gx.y-gx.x,gy.y-gy.x);
    p+=pulse(uMorph)*((.16+.2*uFlow+.30*uPulse.x+.12*uPulse.z+.22*uPulse.w)*curl+.42*stepUV*slope/max(1.0,length(slope)));
    vec2 corner=vec2((gl_VertexID&1)==0 ? -1.0 : 1.0,gl_VertexID<2 ? -1.0 : 1.0);
    vec2 halfExtent=1.55*stepUV;
    vOffset=corner;
    vCoords=vec4(a-p,b-p);
    vWeight=vec3(mass,texelFetch(uRaw,i,0).b,texelFetch(uRaw,j,0).a);
    gl_Position=vec4(2.0*(p+corner*halfExtent)-1.0,0.0,1.0);
}
`;
const splat = header + `
in vec2 vOffset;
flat in vec4 vCoords;
flat in vec3 vWeight;
layout(location=0) out vec4 color;
layout(location=1) out vec4 other;
void main(){
    float w=.596*vWeight.x*exp(-4.5*dot(vOffset,vOffset));
    color=w*vec4(vCoords.xy,1.0,vWeight.y);
    other=w*vec4(vCoords.zw,1.0,vWeight.z);
}
`;
const transport = fragment + `
uniform sampler2D uMomA,uMomB,uDensityGrid;
void main(){
    vec4 a=texture(uMomA,uv),b=texture(uMomB,uv);
    float m=uMorph,e=pulse(m);
    float inv=smoothstep(.0001,.02,a.z)/max(EPS,a.z);
    vec2 da=a.xy*inv,db=b.xy*inv;
    vec2 p=position(uv),v=db-da;
    float stream=sin(4.0*p.x+clockPhase()+1.35*cos(3.0*p.y-clockPhase())+4.0*v.y);
    float field=level(.5+.14*stream+.10*sin(6.0*p.y+drive())+.14*tanh((a.w-b.w)*inv)
                +.18*tanh(4.0*(v.x-v.y)+1.4*(a.z-1.0))
                +e*(.07*uPulse.x+.05*uPulse.w)*sin(5.0*p.x-3.5*p.y+2.0*stream));
    vec2 off=e*(.022*(.6+uFlow)+.030*uPulse.x+.012*uPulse.z+.022*uPulse.w)*perp(unit(v))*stream;
    vec3 c=material(uv+da+off,uv+db-off,field);
    vec2 means=texelFetch(uDensityGrid,ivec2(0),0).ba;
    vec2 energy=log(means+EPS);
    float total=exp(mix(energy.x,energy.y,m));
    float carried=max(0.0,total*a.z);
    float ratio=clamp((.02+carried)/(.02+max(0.0,dot(c,Y))),.35,2.2);
    vec3 glow=fire(.05*uTime+.16*stream+.18*a.z);
    // Fine threads with beads of mass running from A to B. Threads dissolve
    // before a turning flow direction can push them into moire.
    float phase=54.0*dot(p,unit(perp(v)))+clockPhase();
    float thread=smoothstep(.70,1.0,cos(phase))*(1.0-smoothstep(.5,1.6,fwidth(phase)));
    float bead=.5+.5*cos(9.0*dot(p,unit(v))-1.3*uTime);
    float streak=smoothstep(.04,.55,length(v))*sat(carried)*thread*(.25+.75*bead*bead);
    float lift=mix(1.0,pow(ratio,.32),e*(ratio>1.0 ? 1.0-smoothstep(.38,.68,dot(c,Y)) : 1.0));
    c=frontier(c*lift,field,m,e*sat(a.z),glow);
    // Snares fire the threads, bass makes the whole carried mass glow.
    float current=exp(-9.0*abs(field-m))*sat(a.z);
    emitHDR(gild(c,e*glow*(sat(carried)*(.025+.07*uPulse.x+.06*uPulse.w)
        +streak*(.42+dot(uPulse,vec4(.45,1.30,.60,1.10)))
        +current*dot(uPulse,vec4(.10,.13,.04,.16)))));
}
`;

// Phase histories are sampled at half the resolution of their RGB band.
// Store the continuous displacement separately so bilinear interpolation
// never averages wrapped angles across the branch cut.
const wave = `
// Two standing waves at unrelated pitches. Melody swells only the amplitude
// of the finer one, so the interference changes shape without a phase jump.
float standing(vec2 p){
    float ground=sin(8.0*p.x+.31*uNeural.x+.9*sin(2.1*p.y))
                *cos(6.0*p.y-.27*uNeural.y+.8*sin(1.7*p.x))*cos(1.7*uTime+drive());
    float overtone=sin(15.0*p.x-6.0*p.y)*cos(11.0*p.y+5.0*p.x)*cos(2.3*uTime);
    return ground+(.12+.26*uPulse.z+.10*uPulse.w)*overtone;
}
float tune(float q,vec2 p){
    return sat(q+(.105+.045*uPulse.z+.030*uPulse.x+.035*uPulse.w)*pulse(q)*standing(p));
}
`;
const analyse = fragment + wave + `
uniform sampler2D uLowA,uLowB,uPrevious;
uniform float uQ;
uniform int uCold;
layout(location=1) out vec4 synthesis;
layout(location=2) out vec4 response;
vec2 wrapPhase(vec2 x){return mod(x+.5*TAU,TAU)-.5*TAU;}
vec4 gabor(vec2 d){
    vec4 z=vec4(0.0);
    for(int j=-3;j<=3;j++){
        float f=float(j);
        vec2 p=uv+d*f;
        float a=dot(hdr(uTexA,p)-hdr(uLowA,p),Y);
        float b=dot(hdr(uTexB,p)-hdr(uLowB,p),Y);
        vec2 k=exp(-f*f/3.645)*vec2(cos(.25*TAU*f),-sin(.25*TAU*f));
        z+=vec4(a*k,b*k);
    }
    return z;
}
void main(){
    float theta=.39269908+.18*uNeural.x+.08*uNeuralExtra.z;
    vec2 d=vec2(cos(theta),sin(theta));
    vec4 x=gabor(d*pixel(uTexA)),y=gabor(perp(d)*pixel(uTexA));
    vec2 a=vec2(angleOf(x.xy),angleOf(y.xy));
    vec2 b=vec2(angleOf(x.zw),angleOf(y.zw));
    vec2 ma=vec2(length(x.xy),length(y.xy)),mb=vec2(length(x.zw),length(y.zw));
    float q=tune(uQ,position(uv));
    vec2 delta=wrapPhase(b-a),target=a+q*delta;
    vec2 magnitude=sqrt(max(vec2(0.0),mix(ma*ma,mb*mb,q)));
    vec2 phi=target;
    if(uCold==0){
        // A resize can leave the preceding frame on a different grid.
        // Nearest preserves angles across the -pi/pi discontinuity.
        ivec2 ij=ivec2(uv*vec2(textureSize(uPrevious,0)));
        vec4 old=texelFetch(uPrevious,ij,0);
        vec2 last=texelFetch(uState,ij,0).rg;
        vec2 advance=mix(wrapPhase(a-old.xy),wrapPhase(b-old.zw),q);
        vec2 predicted=last+advance;
        phi=predicted+(.14+.66*q*q*q*q)*wrapPhase(target-predicted);
    }
    vec2 weight=smoothstep(vec2(.002),vec2(.085),magnitude);
    vec2 offset=weight*wrapPhase(phi-a)/(.25*TAU);
    float correction=dot(weight,magnitude*cos(phi)-mix(ma*cos(a),mb*cos(b),q));
    float beat=dot(weight,abs(sin(.5*delta)))*.5;
    color=finite4(vec4(a,b));
    synthesis=finite4(vec4(wrapPhase(phi),0.0,1.0));
    response=finite4(vec4(offset.x*d+offset.y*perp(d),clamp(correction,-.4,.4),beat));
}
`;
const spectral = fragment + wave + `
uniform sampler2D uHalfA,uHalfB,uMidA,uMidB,uLowA,uLowB;
uniform sampler2D uPhase0,uPhase1,uPhase2;
uniform vec4 uTuning;
vec3 band(sampler2D a,sampler2D b,sampler2D lowA,sampler2D lowB,sampler2D phaseMap,
          vec2 pos,float q,float frequency,inout vec3 shimmer){
    // At either endpoint pulse is zero and cover selects the exact band.
    q=sat(q);
    vec4 r=texture(phaseMap,pos);
    vec2 p=position(pos);
    float t=tune(q,p),e=pulse(t);
    vec2 v=e*r.xy*pixel(a)*(1.3+2.7*uFlow+dot(uPulse,vec4(2.2,2.0,4.2,2.8)));
    float field=.49+.23*sin(frequency*p.x+clockPhase()+r.x)
                    +.17*cos(.79*frequency*p.y+r.y)+.08*r.w;
    vec2 pa=mirrorUV(pos-v),pb=mirrorUV(pos+perp(v));
    vec3 ca=hdr(a,pa)-hdr(lowA,pa),cb=hdr(b,pb)-hdr(lowB,pb);
    // Light where the two phases disagree. It is collected, not added here,
    // so all bands together pass the paper guard once.
    shimmer+=e*r.w*(.05+dot(uPulse,vec4(.06,.20,.26,.20)))*fire(.17*frequency+.05*uTime+r.z);
    return mix(ca,cb,cover(field,t))+.20*e*r.z;
}
void main(){
    vec2 p=position(uv);
    float e=pulse(uMorph),osc=standing(p);
    vec2 waveUV=vec2(sin(6.0*p.y+clockPhase()),cos(8.0*p.x-clockPhase()));
    float sway=.008+.022*uFlow+.014*uPulse.x+.010*uPulse.z+.012*uPulse.w;
    vec2 pos=mirrorUV(uv+e*sway*waveUV*(.6+.4*osc)/aspect());
    vec3 shimmer=vec3(0.0);
    float field=level(.5+.24*sin(3.0*p.x+osc+drive())+.19*cos(4.0*p.y-clockPhase()));
    float q=tune(uTuning.w,p);
    vec3 c=mix(hdr(uLowA,pos),hdr(uLowB,pos),cover(field,q));
    c+=band(uMidA,uMidB,uLowA,uLowB,uPhase2,pos,uTuning.z,6.0,shimmer);
    c+=band(uHalfA,uHalfB,uMidA,uMidB,uPhase1,pos,uTuning.y,12.0,shimmer);
    c+=band(uTexA,uTexB,uHalfA,uHalfB,uPhase0,pos,uTuning.x,24.0,shimmer);
    float node=exp(-19.0*abs(waveUV.x*waveUV.y+.34*osc));
    vec3 dye=fire(.35*osc+.05*uTime);
    // The coarse bands meet out of focus, so their seam is only half lit.
    c=frontier(max(c,vec3(0.0)),field,q,.55*pulse(q),dye);
    // Nodes of the wave flash in the colors of a phase swap.
    vec3 film=.5+.5*cos(TAU*(.30*osc+.05*uTime+vec3(.0,.33333,.66667)));
    float flash=.035+dot(uPulse,vec4(.06,.18,.20,.20));
    emitHDR(gild(c,shimmer+e*node*flash*mix(dye,1.4*film*dye,sat(.2+.5*uPulse.z))));
}
`;

const sources = { copy, edges, guide, profiles, seedCells, chemistry, automaton,
  gaussian, density, normalizeMass, sinkhorn, splat, analyse,
  siren, transport, turing, mobius, nca, spectral };
const preparation = [
  ['edges', 'profiles'], ['gaussian', 'density', 'normalizeMass', 'sinkhorn', 'splat'],
  ['edges', 'guide', 'seedCells', 'chemistry'], [], ['edges', 'guide', 'seedCells', 'automaton'],
  ['gaussian', 'analyse'],
];
const defaults = {
  colPrimary: [.07, .27, .96], colSecondary: [.94, .08, .27], colAccent: [1, .52, .12],
};
const bound = (x, fallback = 0, lo = 0, hi = 1) =>
  Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback;
const endpoint = m => m <= .0005 || m >= .9995;
const half = n => Math.ceil(n / 2);
const STEP = 1 / 60;
const REWIND = .12;

function transition(state, key) {
  return JSON.stringify([key, state.worldA ?? state.familyA,
    state.variationA ?? state.varA, state.seedA, state.worldB ?? state.familyB,
    state.variationB ?? state.varB, state.seedB]);
}
function seedFor(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return h & 0x7fffffff;
}
function tuning(m, start, end) {
  const x = bound((m - start) / (end - start));
  return x * x * (3 - 2 * x);
}

/**
 * Inputs are matching, full-size, linear HDR textures. Call resize before
 * stepping if the drawing buffer is larger than Ekatva's scene targets.
 * dt is in seconds. renderMorph never advances the chemical or cell clock.
 * A new transitionKey can be supplied on state or as the trailing argument.
 */
export function createNeuralMorphEngine(gl, vertexShaderSource) {
  // Deliberately isolate these passes from the scene vertex shader's camera,
  // family-specific varyings and uniforms. Both use the same gl_VertexID UVs.
  const programs = new Map(), shaders = new Set(), pool = new Map();
  let parallel, vao, sampler, readFbo, fullscreen, destroyed = false, lost = false;
  let width = Math.max(1, gl.drawingBufferWidth), height = Math.max(1, gl.drawingBufferHeight);
  let mode = -1, key = null, lastTime, lastMorph, tick, accumulator, current, generation = 0;
  let solution, history, params, bindings, activeTransition, seeking;
  const vectors = {
    uAudio: new Float32Array(4), uPulse: new Float32Array(4), uNeural: new Float32Array(4), uNeuralExtra: new Float32Array(4),
    uColPrimary: new Float32Array(3), uColSecondary: new Float32Array(3), uColAccent: new Float32Array(3),
  };

  function compile(type, source) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('Cannot allocate neural morph shader');
    shaders.add(shader);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  function finish(name) {
    const entry = programs.get(name);
    if (!entry || entry.failed) return false;
    if (entry.uniforms) return true;
    const { program, vertex, fragment } = entry;
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (gl.isContextLost()) return false;
      const log = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex),
        gl.getShaderInfoLog(fragment)].filter(Boolean).join('\n');
      entry.failed = true;
      gl.deleteProgram(program);
      entry.program = null;
      gl.deleteShader(fragment);
      shaders.delete(fragment);
      console.error('Neural morph ' + name + ' failed to link\n' + log);
      return false;
    }
    gl.detachShader(program, vertex);
    gl.detachShader(program, fragment);
    gl.deleteShader(fragment);
    shaders.delete(fragment);
    const uniforms = [];
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; ++i) {
      const info = gl.getActiveUniform(program, i);
      if (!info) return false;
      uniforms.push({ name: info.name, type: info.type, loc: gl.getUniformLocation(program, info.name) });
    }
    entry.uniforms = uniforms;
    return true;
  }

  function available() { return !destroyed && !lost && !gl.isContextLost(); }

  function isReady(warpMode) {
    if (!available()) return false;
    if (warpMode !== undefined) {
      if (!Number.isInteger(warpMode) || !WARP_MODES[warpMode]) return false;
      const name = WARP_MODES[warpMode].id;
      if (!programs.has(name)) submit(['copy', ...preparation[warpMode], name]);
      return finish('copy') && finish(name) && preparation[warpMode].every(finish);
    }
    submit(Object.keys(sources));
    let complete = true;
    for (const name of programs.keys()) if (!finish(name)) complete = false;
    return complete;
  }

  function initialize() {
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) {
      throw new Error('Neural morph requires renderable RGBA16F');
    }
    parallel = gl.getExtension('KHR_parallel_shader_compile');
    vao = gl.createVertexArray();
    sampler = gl.createSampler();
    readFbo = gl.createFramebuffer();
    if (!vao || !sampler || !readFbo) throw new Error('Cannot initialize neural morph resources');
    gl.samplerParameteri(sampler, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.samplerParameteri(sampler, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    fullscreen = compile(gl.VERTEX_SHADER, triangle);
  }

  // Only link the requested warp and its dependencies. The first world can
  // appear without waiting behind the entire transition library on ANGLE.
  function submit(names) {
    let submitted = false;
    for (const name of names) {
      if (programs.has(name)) continue;
      submitted = true;
      const vertex = name === 'splat' ? compile(gl.VERTEX_SHADER, splatVertex) : fullscreen;
      const fragment = compile(gl.FRAGMENT_SHADER, sources[name]);
      const program = gl.createProgram();
      if (!program) throw new Error('Cannot allocate neural morph program ' + name);
      programs.set(name, { program, fragment, vertex });
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
    }
    if (submitted && parallel) gl.flush();
  }

  function release(target) {
    for (const tex of target.textures) gl.deleteTexture(tex);
    gl.deleteFramebuffer(target.fbo);
  }
  function releasePool() {
    for (const target of pool.values()) release(target);
    pool.clear();
  }

  // Every pooled attachment is private. Multiple render targets share one
  // completeness check and are always bound and released as a unit.
  function target(name, w, h, count = 1) {
    const old = pool.get(name);
    if (old) {
      if (old.width === w && old.height === h) return old;
      release(old);
      pool.delete(name);
    }
    const dst = { width: w, height: h, textures: [], fbo: gl.createFramebuffer() };
    if (!dst.fbo) throw new Error('Cannot allocate framebuffer ' + name);
    try {
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst.fbo);
      selectUnit(0);
      const buffers = [];
      for (let i = 0; i < count; i++) {
        const texture = gl.createTexture();
        if (!texture) throw new Error('Cannot allocate texture ' + name);
        dst.textures.push(texture);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        buffers.push(gl.COLOR_ATTACHMENT0 + i);
        gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, buffers[i], gl.TEXTURE_2D, texture, 0);
      }
      gl.drawBuffers(buffers);
      if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('Incomplete neural morph target ' + name + ' ' + w + 'x' + h);
      }
      dst.texture = dst.textures[0];
      pool.set(name, dst);
      return dst;
    } catch (error) {
      release(dst);
      throw error;
    }
  }

  function selectUnit(i) {
    gl.activeTexture(gl.TEXTURE0 + i);
    if (!bindings[i]) {
      bindings[i] = [gl.getParameter(gl.TEXTURE_BINDING_2D), gl.getParameter(gl.SAMPLER_BINDING)];
      gl.bindSampler(i, sampler);
    }
  }

  const flags = [gl.BLEND, gl.DEPTH_TEST, gl.STENCIL_TEST, gl.SCISSOR_TEST, gl.CULL_FACE,
    gl.RASTERIZER_DISCARD, gl.DITHER, gl.SAMPLE_COVERAGE, gl.SAMPLE_ALPHA_TO_COVERAGE];
  function isolated(draw, callerVao) {
    const active = gl.getParameter(gl.ACTIVE_TEXTURE);
    const previous = gl.getParameter(gl.CURRENT_PROGRAM);
    const array = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const framebuffer = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    const viewport = gl.getParameter(gl.VIEWPORT);
    const mask = gl.getParameter(gl.COLOR_WRITEMASK);
    const enabled = flags.filter(flag => gl.isEnabled(flag));
    bindings = [];
    try {
      for (const flag of enabled) gl.disable(flag);
      gl.colorMask(true, true, true, true);
      gl.bindVertexArray(callerVao || vao);
      draw();
      return !gl.isContextLost();
    } finally {
      bindings.forEach(([texture, oldSampler], i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.bindSampler(i, oldSampler);
      });
      bindings = null;
      gl.activeTexture(active);
      gl.useProgram(previous);
      gl.bindVertexArray(array);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, framebuffer);
      gl.viewport(...viewport);
      gl.colorMask(...mask);
      for (const flag of enabled) gl.enable(flag);
    }
  }

  function pass(name, dst, inputs, instances = 0) {
    const { program, uniforms } = programs.get(name);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst.fbo);
    gl.viewport(0, 0, dst.width, dst.height);
    gl.useProgram(program);
    let unit = 0;
    for (const { name: field, loc, type } of uniforms) {
      const v = inputs[field] ?? params[field];
      switch (type) {
        case gl.SAMPLER_2D:
          if (!v || dst.textures?.includes(v)) throw new Error(name + ' invalid input ' + field);
          selectUnit(unit);
          gl.bindTexture(gl.TEXTURE_2D, v);
          gl.uniform1i(loc, unit++);
          break;
        case gl.INT: gl.uniform1i(loc, v); break;
        case gl.FLOAT: gl.uniform1f(loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(loc, v); break;
      }
    }
    if (instances) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, instances);
    else gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // A cold parallel compiler must never delay an endpoint or force a poll
  // that blocks. Blit matching scene attachments until texelFetch is linked.
  function copyExact(dst, source) {
    if (!programs.has('copy')) submit(['copy']);
    if (finish('copy')) return pass('copy', dst, { uTexA: source });
    const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, readFbo);
    try {
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, source, 0);
      if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('Incomplete neural morph copy source');
      }
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst.fbo);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    } finally {
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read);
    }
  }

  function reset() {
    generation++;
    key = current = solution = null;
    activeTransition = undefined;
    seeking = false;
    history = [];
    tick = accumulator = 0;
    lastTime = lastMorph = undefined;
  }

  function resize(w, h) {
    if (destroyed) return;
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    if (!Number.isFinite(w) || !Number.isFinite(h)) throw new RangeError('Invalid neural morph size');
    if (w === width && h === height) return;
    // Keep only the last complete MRT per active band. The next analysis
    // reads it at normalized coordinates and writes the opposite slot.
    if (mode === 5 && history.length && available()) {
      for (const [name, t] of pool) {
        if (history.some(prev => prev?.target === t)) continue;
        release(t);
        pool.delete(name);
      }
      width = w;
      height = h;
      return;
    }
    // Preserve the live ping-pong field across DRS changes. The next step
    // completely overwrites the spare side. The clock and seed stay intact.
    const liveName = current === 0 ? 'ping' : 'pong';
    const live = current !== null && available() && pool.get(liveName);
    if (live) pool.delete(liveName);
    releasePool();
    width = w;
    height = h;
    if (!live) { reset(); return; }
    const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    try {
      isolated(() => {
        const dst = target(liveName, half(w), half(h));
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, live.fbo);
        gl.blitFramebuffer(0, 0, live.width, live.height, 0, 0, dst.width, dst.height,
          gl.COLOR_BUFFER_BIT, gl.LINEAR);
      });
    } finally {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read);
      release(live);
    }
  }

  function prepare(m, nextMode, state, transitionKey) {
    if (endpoint(m)) {
      if (key !== null) reset();
      return false;
    }
    // A caller can supply the trailing key once on the step and omit it
    // from the matching render. Never undo that step by re-seeding here.
    const external = transitionKey ?? state.transitionKey ?? (mode === nextMode ? activeTransition : undefined);
    const identity = transition(state, external);
    const time = bound(state.time, 0, -1e7, 1e7);
    if (mode !== nextMode) releasePool();
    // Fuse mode breathes, so a gently falling morph is the same organism.
    // Only a real jump backwards is a restarted transition.
    if (mode !== nextMode || identity !== key || time < lastTime || m < lastMorph - REWIND || (state.seek && !seeking)) {
      reset();
      mode = nextMode;
      key = identity;
    }
    activeTransition = external;
    seeking = Boolean(state.seek);
    lastTime = time;
    lastMorph = m;
    for (const [name, dst] of Object.entries(vectors)) {
      const field = name[1].toLowerCase() + name.slice(2);
      const src = state[field], fallback = defaults[field], punch = name === 'uPulse';
      // Colors are HDR, the pulse envelope overshoots to 1.5, the rest is signed.
      const lo = fallback || punch ? 0 : -1, hi = fallback ? 8 : punch ? 1.5 : 1;
      for (let i = 0; i < dst.length; ++i) {
        dst[i] = bound(src?.[i], fallback?.[i] ?? 0, lo, hi);
      }
    }
    params = { ...vectors, uSize: [width, height], uTime: time, uMorph: m,
      uDensity: bound(state.density, .5), uFlow: bound(state.flow, .25),
      uResonance: bound(state.resonance, .5), uLight: bound(state.light, .5), uSeed: seedFor(key) };
    return isReady(mode);
  }

  function structure(texA, texB) {
    const pair = target('structure', half(width), half(height), 2);
    pass('edges', pair, { uTexA: texA, uTexB: texB });
    return { uStructureA: pair.textures[0], uStructureB: pair.textures[1] };
  }

  function simulate(texA, texB, count) {
    const w = half(width), h = half(height);
    const pair = [target('ping', w, h), target('pong', w, h)];
    let guideTexture;
    if (current === null) {
      const features = structure(texA, texB);
      pass('seedCells', pair[0], { ...features, uAutomaton: mode === 4 ? 1 : 0 });
      guideTexture = features.uStructureB;
      current = 0;
    } else {
      const dst = target('guide', w, h);
      pass('guide', dst, { uTexB: texB });
      guideTexture = dst.texture;
    }
    for (let i = 0; i < count; ++i) {
      for (let j = 0; j < (mode === 2 ? 3 : 1); ++j) {
        pass(mode === 2 ? 'chemistry' : 'automaton', pair[current ^ 1],
          { uState: pair[current].texture, uStructureB: guideTexture, uTick: tick });
        current ^= 1;
      }
      tick++;
    }
  }

  function stepSimulation(texA, texB, morph, warpMode, state = {}, dt = STEP, transitionKey) {
    if (!available()) return false;
    if (state.snapshot) return true;
    const m = bound(morph);
    if (endpoint(m)) {
      if (key !== null) reset();
      return true;
    }
    if (warpMode !== 2 && warpMode !== 4) {
      if (mode !== warpMode && key !== null) reset();
      return true;
    }
    if (!prepare(m, warpMode, state, transitionKey)) return false;
    accumulator += bound(dt, 0, 0, 4 * STEP);
    const count = Math.min(4, Math.floor(accumulator / STEP + 1e-8));
    accumulator = Math.max(0, accumulator - count * STEP);
    if (count === 0 && current !== null) return true;
    return isolated(() => simulate(texA, texB, count));
  }

  function renderSiren(dst, scenes) {
    const features = structure(scenes.uTexA, scenes.uTexB);
    const rows = target('rows', half(height), 1);
    const columns = target('columns', half(width), 1);
    pass('profiles', rows, { ...features, uAxis: 0 });
    pass('profiles', columns, { ...features, uAxis: 1 });
    pass('siren', dst, { ...scenes, ...features, uRows: rows.texture, uColumns: columns.texture });
  }

  function pyramid(scenes) {
    const levels = [scenes];
    let w = width, h = height;
    for (let i = 1; i <= 3; i++) {
      w = half(w);
      const horizontal = target('horizontal' + i, w, h, 2);
      pass('gaussian', horizontal, { ...levels[i - 1], uAxis: [1, 0] });
      h = half(h);
      const vertical = target('vertical' + i, w, h, 2);
      pass('gaussian', vertical, { uTexA: horizontal.textures[0], uTexB: horizontal.textures[1],
        uAxis: [0, 1] });
      levels.push({ uTexA: vertical.textures[0], uTexB: vertical.textures[1] });
    }
    return levels;
  }

  function renderSpectral(dst, scenes, snapshot) {
    const levels = pyramid(scenes), [, a, b, c] = levels;
    const { uMorph: m, uTime: time } = params;
    // Coarse forms still lead, but the windows overlap over .36 to .64 so all
    // four bands stay in motion while Fuse breathes around the middle.
    const q = [tuning(m, .34, .98), tuning(m, .22, .86), tuning(m, .10, .76), tuning(m, .02, .66)];
    const phases = {};
    for (let i = 0; i < 3; ++i) {
      // Inactive bands have zero phase weight. Avoid analysing them.
      const name = 'uPhase' + i;
      if (q[i] === 0 || q[i] === 1) {
        phases[name] = levels[i + 1].uTexA;
        continue;
      }
      const prev = history[i];
      if (prev && (snapshot || (prev.time === time && prev.m === m))) {
        phases[name] = prev.target.textures[2];
        continue;
      }
      const slot = prev ? prev.slot ^ 1 : 0;
      const scale = 2 ** (i + 1);
      const next = target('band' + i + '/' + slot, Math.ceil(width / scale), Math.ceil(height / scale), 3);
      pass('analyse', next, { ...levels[i], uLowA: levels[i + 1].uTexA, uLowB: levels[i + 1].uTexB,
        uQ: q[i], uCold: prev ? 0 : 1, uPrevious: prev?.target.textures[0] ?? scenes.uTexA,
        uState: prev?.target.textures[1] ?? scenes.uTexB });
      phases[name] = next.textures[2];
      if (!snapshot) history[i] = { target: next, slot, time, m };
    }
    pass('spectral', dst, { ...scenes, ...phases, uTuning: q,
      uHalfA: a.uTexA, uHalfB: a.uTexB, uMidA: b.uTexA, uMidB: b.uTexB, uLowA: c.uTexA, uLowB: c.uTexB });
  }

  function solve(scenes, w, h, grid) {
    const [, a, b, c] = pyramid(scenes);
    const raw = target('raw', w, h), mass = target('mass', w, h);
    pass('density', raw, { ...a, uMidA: b.uTexA, uMidB: b.uTexB, uLowA: c.uTexA,
      uLowB: c.uTexB, uGrid: [w, h] });
    pass('normalizeMass', mass, { ...grid, uDensityGrid: raw.texture });
    // Preserve the last complete pair while the other two targets alternate.
    const slots = [0, 1, 2].map(i => target('potential' + i, w, h));
    const previous = solution?.result;
    const scratch = slots.filter(dst => dst !== previous);
    let src = previous ?? mass;
    for (let i = 0; i < (previous ? 8 : 24); i++) {
      const dst = scratch[i & 1];
      pass('sinkhorn', dst, { ...grid, uDensityGrid: mass.texture,
        uCold: !previous && i === 0 ? 1 : 0, uAxis: i & 1, uState: src.texture });
      src = dst;
    }
    solution = { result: src, previous: previous ?? src, raw, mass, time: params.uTime, generation };
  }

  function renderTransport(dst, scenes, snapshot) {
    const scale = 16 / Math.max(width, height);
    const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
    const grid = { uCount: w * h };
    if (!solution || solution.generation !== generation || (!snapshot && params.uTime - solution.time >= 1 / 15)) {
      solve(scenes, w, h, grid);
    }
    const { previous, result, raw, mass, time } = solution;
    const moments = target('moments', Math.ceil(width / 4), Math.ceil(height / 4), 2);
    const equation = [gl.getParameter(gl.BLEND_EQUATION_RGB), gl.getParameter(gl.BLEND_EQUATION_ALPHA)];
    const factors = [gl.BLEND_SRC_RGB, gl.BLEND_DST_RGB, gl.BLEND_SRC_ALPHA, gl.BLEND_DST_ALPHA]
      .map(p => gl.getParameter(p));
    try {
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, moments.fbo);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
      gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE);
      pass('splat', moments, { ...grid, uDensityGrid: mass.texture, uRaw: raw.texture,
        uState: result.texture, uPrevious: previous.texture, uRefresh: bound(15 * (params.uTime - time)) },
        grid.uCount * grid.uCount);
    } finally {
      gl.disable(gl.BLEND);
      gl.blendEquationSeparate(...equation);
      gl.blendFuncSeparate(...factors);
    }
    pass('transport', dst, { ...scenes, uDensityGrid: mass.texture,
      uMomA: moments.textures[0], uMomB: moments.textures[1] });
  }

  function renderMorph(outFbo, w, h, callerVao, texA, texB, morph, warpMode, state = {}, transitionKey) {
    if (!available()) return false;
    resize(w, h);
    const dst = { fbo: outFbo, width, height };
    const m = bound(morph);
    if (!endpoint(m) && (!Number.isInteger(warpMode) || !WARP_MODES[warpMode])) {
      throw new RangeError('Invalid neural morph mode ' + warpMode);
    }
    const ready = prepare(m, warpMode, state, transitionKey);
    return isolated(() => {
      if (!ready) return copyExact(dst, m >= .9995 ? texB : texA);
      const scenes = { uTexA: texA, uTexB: texB };
      switch (mode) {
        case 0: return renderSiren(dst, scenes);
        case 1: return renderTransport(dst, scenes, state.snapshot);
        case 2:
        case 4:
          if (current === null) simulate(texA, texB, 0);
          return pass(WARP_MODES[mode].id, dst, { ...scenes,
            uState: pool.get(current === 0 ? 'ping' : 'pong').texture });
        case 3: return pass('mobius', dst, scenes);
        case 5: return renderSpectral(dst, scenes, state.snapshot);
      }
    }, callerVao);
  }

  function onLost(event) {
    event.preventDefault();
    lost = true;
    programs.clear();
    shaders.clear();
    pool.clear();
    vao = sampler = readFbo = parallel = null;
    reset();
  }
  function onRestored() {
    if (destroyed) return;
    lost = false;
    try {
      initialize();
    } catch (error) {
      destroy();
      throw error;
    }
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    gl.canvas?.removeEventListener('webglcontextlost', onLost);
    gl.canvas?.removeEventListener('webglcontextrestored', onRestored);
    releasePool();
    for (const { program } of programs.values()) {
      if (program && (!parallel || gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR))) gl.deleteProgram(program);
    }
    for (const shader of shaders) gl.deleteShader(shader);
    if (vao) gl.deleteVertexArray(vao);
    if (sampler) gl.deleteSampler(sampler);
    if (readFbo) gl.deleteFramebuffer(readFbo);
    programs.clear();
    shaders.clear();
    vao = sampler = readFbo = parallel = params = null;
    reset();
  }

  reset();
  try {
    gl.canvas?.addEventListener('webglcontextlost', onLost);
    gl.canvas?.addEventListener('webglcontextrestored', onRestored);
    initialize();
  } catch (error) {
    destroy();
    throw error;
  }
  return { stepSimulation, renderMorph, reset, resize, destroy, isReady };
}
