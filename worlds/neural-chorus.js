import { distance } from './chorus-dna.js';

export const CHORUS_MODES = [
  { id:'siren-chimera', name:'SIREN Chimera', short:'Chimera' },
  { id:'relight-chimera', name:'Relight Chimera', short:'Relight' },
  { id:'spectral-dna', name:'Spectral DNA', short:'Spectral' },
  { id:'bio-turing', name:'Bio-Turing', short:'Ecology' },
];

const header = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 uv;
float Y(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
// Test the exponent directly. D3D fast math can fold isnan away.
bool invalid(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u;}
vec3 finite(vec3 c){
  return clamp(vec3(invalid(c.r)?0.:c.r,invalid(c.g)?0.:c.g,invalid(c.b)?0.:c.b),0.,64.);
}
float peak(vec3 c){return max(c.r,max(c.g,c.b));}
vec2 mirrorUV(vec2 p){return 1.-abs(mod(p,2.)-1.);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
`;

const structure = `
uniform sampler2D uSource;
out vec4 color;
float tone(vec2 p){
  float y=Y(finite(texture(uSource,p).rgb));
  return y/(1.+y);
}
void main(){
  vec2 d=2./vec2(textureSize(uSource,0));
  float l=tone(uv), a=tone(uv-vec2(d.x,0)), b=tone(uv+vec2(d.x,0));
  float c=tone(uv-vec2(0,d.y)), e=tone(uv+vec2(0,d.y));
  color=vec4(l,b-a,e-c,(a+b+c+e+4.*l)*.125);
}`;

// GLSL ES 3 requires constant sampler indices, even in a bounded loop.
function sources(k) {
  const cases = expr => Array.from({length:k},(_,i)=>
    `if(j==${i}) value=${expr(i)};`).join(' else ');
  return `
#define K ${k}
${Array.from({length:k},(_,i)=>`uniform sampler2D uSlot${i}, uField${i};`).join('\n')}
uniform float uP[K],uCurl[K],uPaper[K],uTension,uClock,uLive;
uniform vec4 uNeural,uNeuralExtra,uAudio,uLo[K],uHi[K];
uniform int uLead,uRunner,uLampA,uLampB,uRoles[K];
uniform float uMaxP;
uniform vec2 uSize;
uniform sampler2D uAux,uPop0,uPop1,uPop2;
vec4 sampleScene(int j,vec2 p,float level){
  vec4 value=vec4(0);
  ${cases(i=>`textureLod(uSlot${i},mirrorUV(p),level)`)}
  return value;
}
vec3 scene(int j,vec2 p){return finite(sampleScene(j,p,0.).rgb);}
vec2 extent(int j,int level){
  vec2 value=vec2(1);
  ${cases(i=>`vec2(textureSize(uSlot${i},level))`)}
  return value;
}
vec4 field(int j,vec2 p){
  vec4 value=vec4(0);
  ${cases(i=>`textureLod(uField${i},mirrorUV(p),0.)`)}
  return value;
}
vec2 pop(int j,vec2 p){
  vec4 v=j<2?textureLod(uPop0,p,0.):j<4?textureLod(uPop1,p,0.):textureLod(uPop2,p,0.);
  return (j%2)==0?v.xy:v.zw;
}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
`;
}

const common = `
out vec4 color;
vec3 seal(int j,vec3 base,vec3 lit){
  float l=field(j,uv).w;
  float paper=max(uPaper[j],smoothstep(.04,.35,l/max(.001,1.-l)));
  float cap=mix(1.5,.8398,paper);
  float room=max(0.,cap-peak(base));
  vec3 add=max(lit-base,vec3(0));
  vec3 c=max(vec3(0),min(base,lit)+add*room/max(room+peak(add),.00001));
  if(paper>.999) c*=min(1.,.8398/max(.0001,peak(c)));
  return c;
}
vec3 trade(vec3 a,vec3 b,float amount){
  vec3 c=mix(a,vec3(Y(a)),amount),d=amount*(b-Y(b));
  vec3 s=c/max(-d,vec3(.000001));
  return max(vec3(0),c+d*min(1.,min(s.x,min(s.y,s.z))));
}
float gumbel(float x){
  float u=clamp(.5+.5*tanh(1.2*x),.002,.998);
  return -log(-log(u));
}
vec3 fire(float x){return .55+.45*cos(x*3.+vec3(.3,2.1,4.2));}
void compete(float v,int j,inout vec2 score,inout ivec2 pair){
  if(v>score.x){score=vec2(v,score.x);pair=ivec2(j,pair.x);}
  else if(v>score.y){score.y=v;pair.y=j;}
}
`;

const siren = `
const mat4 W0=mat4(1.2,-.8,1.5,.7, .8,1.4,-.6,1.8, 1.1,.7,.5,-.4, .45,-.6,.8,-.4);
const mat4 W1=mat4(.8,.55,-.9,.4, -.7,.8,.3,1., .4,-.9,.8,-.6, 1.,.3,.5,.7);
const mat4 W2=mat4(-.6,.7,.5,-.9, .8,.5,.7,.4, -.9,.6,-.4,.8, .7,.3,-1.,-.6);
const mat4 W3=mat4(.4,-1.,.7,-.6, .9,.4,-.6,.8, -.5,.8,.9,-.4, .6,-.7,.3,.9);
vec3 facet(int j,vec3 own,vec3 other,vec2 slope,float jacobian,float wave,float gap){
  float ca=clamp(1./max(abs(jacobian),.4)-1.,0.,1.3);
  ca*=ca/(ca+.3);
  vec3 n=normalize(vec3(-slope*3.,1));
  float light=dot(n,normalize(vec3(-.6,.65,.7)));
  vec3 gild=fire(wave+.3*n.x)*ca*(.12+uTension*.3);
  vec3 material=trade(own,other,.42*uLive*exp(-gap*3.));
  return seal(j,own,material*(1.+uLive*.24*(light-.6))+gild*uLive);
}
void main(){
  vec2 q=(uv-.5)*uSize/uSize.y, bend=vec2(0), lens[K];
  vec4 embed=vec4(0);
  float l=0.;
  for(int j=0;j<K;j++){
    vec4 f=field(j,uv);
    // The softened luma steers the borders, so they follow forms and not single stars.
    l+=f.w*uP[j]; embed+=uLo[j]*f.w*uP[j];
    // Soft-saturate gradients so pinpoint star worlds never tear jagged edges into smooth neighbours.
    vec2 fGrad=f.yz/(1.+1.5*length(f.yz));
    lens[j]=uP[j]*rot(1.57*uCurl[j])*fGrad;
    bend+=lens[j];
  }
  vec4 h0=sin(3.2*(W0*vec4(q,.75*l,.11*uClock)+uNeural+.12*uAudio));
  vec4 h1=sin(1.85*(W1*h0)+1.3*embed+uNeuralExtra);
  vec4 hA=sin(1.44*(W2*h1)), hB=sin(1.44*(W3*h1)+1.1*h0.wzyx);
  ivec2 pair=ivec2(uLead,uRunner);
  vec2 score=vec2(-1e5),grad[K],shift[K];
  float wave[K],jac[K];
  for(int j=0;j<K;j++){
    wave[j]=dot(hA,uLo[j])+dot(hB,uHi[j]);
    float v=log(max(.00001,uP[j]))+gumbel(wave[j]);
    grad[j]=vec2(dFdx(v),dFdy(v));
    shift[j]=uLive*.022*(bend-lens[j]);
    // Differentiate every voice by itself. Across a border the chosen lens jumps.
    jac[j]=determinant(mat2(1.)+mat2(dFdx(shift[j])*uSize.x,dFdy(shift[j])*uSize.y));
    if(uP[j]>0.) compete(v,j,score,pair);
  }
  int a=pair.x,b=pair.y;
  vec2 slope=grad[a]-grad[b];
  float gap=score.x-score.y;
  // At least 2.5 pixels wide, and wider where two voices are nearly equal: those
  // places used to break into torn islands.
  float cov=.5+.5*smoothstep(0.,1.,gap/max(2.5*length(slope),.14));
  vec3 base=scene(a,uv+shift[a]), second=scene(b,uv+shift[b]);
  // Both voices get the same treatment, so nothing jumps where they trade places.
  color=vec4(mix(facet(b,second,base,-slope,jac[b],wave[b],gap),
                 facet(a,base,second,slope,jac[a],wave[a],gap),cov),1);
}`;

// One filtered lamp per scene. Keep centroid and radiant flux on the GPU.
const lamps = `
uniform float uBlend;
out vec4 color;
void main(){
  int j=int(gl_FragCoord.x);
  float flux=0.;
  vec2 center=vec2(0);
  vec3 rgb=vec3(0);
  for(int y=0;y<9;y++) for(int x=0;x<16;x++){
    vec2 p=(vec2(x,y)+.5)/vec2(16,9);
    vec3 c=scene(j,p);
    float power=Y(c)+.0001;
    center+=p*power; rgb+=c; flux+=power;
  }
  vec4 lamp=gl_FragCoord.y<1.?vec4(center/flux,flux/144.,1.):vec4(rgb/flux,1.);
  color=mix(texture(uAux,uv),lamp,uBlend);
}`;

// The voices' fields are half resolution, so their shared landscape and its two
// shadows are too. Once per four pixels, then the filter smooths the result.
const relief = `
out vec4 color;
float height(vec2 p){
  float h=-10.;
  for(int j=0;j<K;j++) if(uP[j]>0.)
    h=max(h,field(j,p).w+.25*log(uP[j]/uMaxP));
  return h;
}
float march(vec2 dst,float h){
  float visibility=1.;
  for(int i=1;i<=STEPS;i++){
    float t=float(i)/float(STEPS);
    visibility=min(visibility,1.-.75*smoothstep(.01,.17,height(mix(uv,dst,t))-h-.55*t));
  }
  return visibility;
}
void main(){
  float h=height(uv);
  vec2 d=4./uSize;
  vec2 g=vec2(height(uv+vec2(d.x,0))-height(uv-vec2(d.x,0)),
              height(uv+vec2(0,d.y))-height(uv-vec2(0,d.y)))*.03*uSize.y;
  vec2 visible=vec2(1);
  if(uLampA>=0) visible.x=march(texelFetch(uAux,ivec2(uLampA,0),0).xy,h);
  if(uLampB>=0) visible.y=march(texelFetch(uAux,ivec2(uLampB,0),0).xy,h);
  // Saturate softly: a hairline becomes a rounded thread, never a speckled cliff.
  color=vec4(g/(1.+.5*length(g)),visible);
}`;

// uPop0 carries the relief here. The populations only exist in Bio-Turing.
const relight = `
void main(){
  vec4 land=texture(uPop0,uv);
  vec3 n=normalize(vec3(-land.xy,1));
  vec3 base=scene(uLead,uv), lighting=vec3(.50), refl=vec3(0);
  for(int j=0;j<K;j++) if(j!=uLead && uP[j]>0.){
    vec3 lamp=texelFetch(uAux,ivec2(j,0),0).xyz;
    vec3 tint=texelFetch(uAux,ivec2(j,1),0).rgb;
    // A scene's average light is nearly grey. Give each lamp back its own colour.
    tint=max(vec3(0),mix(vec3(Y(tint)),tint,1.5));
    tint*=3./(2.+peak(tint));
    vec2 d=(lamp.xy-uv)*uSize/uSize.y;
    float lit=max(dot(n,normalize(vec3(d,.55))),0.)/(.32+dot(d,d));
    float shadow=j==uLampA?land.z:j==uLampB?land.w:1.;
    lighting+=tint*sqrt(lamp.z)*lit*shadow*uP[j]*(4.3+uAudio.w+uTension);
    refl+=scene(j,uv+.18*n.xy)*.42*pow(1.-n.z,2.)*uP[j];
  }
  color=vec4(seal(uLead,base,mix(base,base*lighting+refl,uLive)),1);
}`;

const spectral = `
uniform vec3 uBandGain;
// The two strongest singers of a band. share is what the second one contributes:
// half on their border, nothing once the first has clearly won.
ivec2 owner(int role,vec4 wave,vec4 overtone,out float share){
  ivec2 pair=ivec2(uLead);
  vec2 score=vec2(-1e5);
  for(int j=0;j<K;j++) if((uRoles[j]&role)!=0 && uP[j]>0.)
    compete(log(uP[j])+gumbel(dot(wave,uLo[j])+dot(overtone,uHi[j])),j,score,pair);
  share=.5-.5*smoothstep(0.,1.,score.x-score.y);
  return pair;
}
// Low pass in scene-relative units. A mip level on its own magnifies to visible
// squares; four bilinear taps form a cubic B-spline with smooth slopes.
vec3 blur(int j,vec2 p,float radius){
#ifndef ULTRA
  // Only the fine band spans a few pixels. Keep both coarse samples cubic.
  if(radius<.01) return finite(sampleScene(j,p,log2(max(radius*extent(j,0).y*1.55,1.))).rgb);
#endif
  int level=int(log2(max(radius*extent(j,0).y*1.55,1.))+.5);
  vec2 size=extent(j,level),x=p*size-.5,f=fract(x),r=1.-f;
  x-=f;
  vec2 w0=r*r*r/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.;
  vec2 s0=w0+w1,s1=1.-s0;
  vec2 t0=(x-.5+w1/s0)/size,t1=(x+1.5+w3/s1)/size;
  float l=float(level);
  return finite((s0.y*(s0.x*sampleScene(j,t0,l)+s1.x*sampleScene(j,vec2(t1.x,t0.y),l))
                +s1.y*(s0.x*sampleScene(j,vec2(t0.x,t1.y),l)+s1.x*sampleScene(j,t1,l))).rgb);
}
vec3 band(ivec2 id,float share,vec2 p,float radius){
  vec3 c=blur(id.x,p,radius);
  if(share>.002) c=mix(c,blur(id.y,p,radius),share);
  return c;
}
// The half-resolution field already holds the local average of every scene.
float grain(int j,vec2 p){
  float w=field(j,p).w;
  return clamp(log((Y(scene(j,p))+.01)/(w/max(1.-w,.02)+.01)),-2.,1.8);
}
void main(){
  vec2 q=uv*uSize/uSize.y;
  // Oblique, bent waves: axis-aligned ones cut the picture into rectangles.
  vec2 z=q+.11*sin(q.yx*vec2(3.7,4.3)+.09*uClock+uNeural.xy);
  vec4 wave=sin(z.x*vec4(5.3,-3.1,7.4,2.2)+z.y*vec4(2.7,6.1,-4.6,-8.3)+.13*uClock+uNeural);
  vec4 overtone=sin(wave*2.+uNeuralExtra);
  float sa,sb,sc;
  ivec2 a=owner(1,wave,overtone,sa),b=owner(2,wave,overtone,sb),c=owner(4,wave,overtone,sc);
  // Fade toward a neutral carrier for the detail bands. Above unity
  // scale from black so faint shadows retain their contrast.
  vec3 low=band(a,sa,uv,.03);
  low=mix(vec3(.18),low,min(1.,uBandGain.x))*max(1.,uBandGain.x);
  float yl=max(0.,Y(low));
  vec2 g=vec2(dFdx(yl),dFdy(yl))*uSize.y*.05;
  float gate=smoothstep(.02,.16,length(g));
  vec2 midUV=uv+uLive*.03*vec2(-g.y,g.x);
  vec3 mid=band(b,sb,midUV,.004);
  float midLog=log((Y(mid)+.01)/(Y(band(b,sb,midUV,.03))+.01));
  vec2 slope=uBandGain.y*mix(field(b.x,uv).yz,field(b.y,uv).yz,sb);
  float sMag=length(slope);
  // Falls to rest where the slope turns over, instead of flipping sign there.
  vec2 tangent=vec2(-slope.y,slope.x)/(sMag+.06);
  // Continuous slope-oriented micro-advection keeps high frequencies silky with zero block seams.
  vec2 fineUV=uv+uLive*(.010*tangent*sin(dot(q,vec2(14.,11.))+.35*uClock+uNeural.z)
                       +.005*slope/(1.+2.*sMag));
  float highLog=grain(c.x,fineUV);
  if(sc>.002) highLog=mix(highLog,grain(c.y,fineUV),sc);
  float y=log(yl+.01)+uBandGain.y*.9*mix(.6,1.,gate)*midLog
          +uBandGain.z*(.8+.2*uAudio.y)*highLog/(1.+yl);
  // The middle voice lends its hue everywhere. Averaging greys the low band, so
  // restore some chroma.
  vec3 dye=trade(low,mid,min(1.,uBandGain.y*(.26+.30*gate)));
  dye=max(vec3(0),mix(vec3(Y(dye)),dye,1.22));
  vec3 organism=(dye+.01)/(yl+.01)*max(exp(min(y,3.))-.01,0.);
  vec3 lit=mix(scene(uLead,uv),organism,uLive),sealed=seal(a.x,low,lit);
  if(sa>.002) sealed=mix(sealed,seal(a.y,low,lit),sa);
  color=vec4(sealed,1);
}`;

const census = `
out vec4 color;
void main(){
  int j=int(gl_FragCoord.x);
  float sum=0.,total=0.;
  for(int y=0;y<9;y++) for(int x=0;x<16;x++){
    vec2 p=(vec2(x,y)+.5)/vec2(16,9);
    for(int i=0;i<K;i++){
      // A dropped voice keeps its field, but it must not feed the living total.
      if(uP[i]<=0.) continue;
      float n=pop(i,p).x;
      total+=n;
      if(j==i) sum+=n;
    }
  }
  color=vec4(sum/max(total,.0001),0,0,1);
}`;

// One pair (population, fatigue) per species, two species per MRT attachment.
const evolve = `
layout(location=0) out vec4 o0;
layout(location=1) out vec4 o1;
layout(location=2) out vec4 o2;
uniform int uSeed;
uniform float uTick;
vec2 laplace(int j,float stride,vec2 center){
  vec2 d=stride/vec2(textureSize(uPop0,0));
  return pop(j,uv+vec2(d.x,0))+pop(j,uv-vec2(d.x,0))+
         pop(j,uv+vec2(0,d.y))+pop(j,uv-vec2(0,d.y))-4.*center;
}
void main(){
  float total=0.;
  vec2 curPop[6];
  for(int j=0;j<6;j++) curPop[j]=vec2(0.);
  for(int j=0;j<K;j++){
    vec2 nr=pop(j,uv);
    if(invalid(nr.x)||invalid(nr.y)) nr=vec2(uP[j]*.5,.1*uP[j]);
    curPop[j]=nr;
    if(uP[j]>0.) total+=nr.x;
  }
  // Absent niches keep the last finite field. A returning voice on the same
  // side wakes where it left, instead of the whole colony being reseeded.
  vec2 nextPop[6];
  for(int j=0;j<6;j++) nextPop[j]=curPop[j];
  for(int j=0;j<K;j++) if(uP[j]>0.){
    vec2 nr=curPop[j];
    float noise=hash(gl_FragCoord.xy+float(j)*13.+uTick*.71)-.5;
    float habitat=.35*(field(j,uv).x-.5);
    float share=texelFetch(uAux,ivec2(j,0),0).x;
    if(invalid(habitat)) habitat=0.;
    if(invalid(share)) share=uP[j];
    float balance=1.2*(uP[j]-share);
    float growth=1.+habitat+balance-total-.55*(total-nr.x)-1.1*nr.y;
    if(invalid(growth)) growth=0.;
    // One tick may not cross the whole range. An unclamped step hits the
    // ceiling, stores the floor, and the colony stays dark under leftover fatigue.
    float deltaN=.12*laplace(j,1.,nr).x+1.4*nr.x*growth;
    float n=nr.x+clamp(invalid(deltaN)?0.:deltaN,-.5,.5);
    float deltaR=.20*laplace(j,3.,nr).y+(nr.x-nr.y)/6.;
    float r=nr.y+(invalid(deltaR)?0.:deltaR);
    if(invalid(n)) n=nr.x;
    if(invalid(r)) r=nr.y;
    bool plant=(uSeed&(1<<j))!=0;
    nextPop[j]=plant ? vec2(uP[j]*(.5+.7*noise),.1*uP[j]) :
      vec2(clamp(n,.0015*uP[j],1.5),clamp(r+noise*.00049,0.,1.5));
  }
  o0=vec4(nextPop[0],nextPop[1]);
  o1=vec4(nextPop[2],nextPop[3]);
  o2=vec4(nextPop[4],nextPop[5]);
}`;

const ecology = `
uniform int uKin[K];
vec3 tissue(int j,vec3 own,vec3 other,float amount,vec3 rim,vec3 lead){
  vec3 lit=trade(own,other,amount)*(1.-.45*pop(j,uv).y)+rim;
  return seal(j,own,mix(lead,lit,uLive));
}
void main(){
  ivec2 pair=ivec2(uLead,uRunner);
  vec2 score=vec2(-1.);
  for(int j=0;j<K;j++) if(uP[j]>0.) compete(pop(j,uv).x,j,score,pair);
  int a=pair.x,b=pair.y;
  float gap=score.x-score.y;
  float frontier=exp(-gap*48.);
  bool kin=(uKin[a]&(1<<b))!=0;
  vec3 own=scene(a,uv),other=scene(b,uv),lead=scene(uLead,uv);
  float amount=kin?.5*exp(-gap*5.):.22*frontier;
  // The front burns on living tissue. In the void it stays an ember, not a web.
  float life=.10+.90*smoothstep(0.,.22,max(Y(own),Y(other)));
  vec3 rim=frontier*life*fire(score.x+uNeuralExtra.z)*(.07+.15*uAudio.w);
  // Both sides meet halfway, so a border grows like a membrane instead of a cut.
  float cov=.5+.5*smoothstep(0.,1.,gap/max(2.5*fwidth(gap),.03));
  color=vec4(mix(tissue(b,other,own,amount,rim,lead),tissue(a,own,other,amount,rim,lead),cov),1);
}`;

function relightLead(slots, genes, previousLead) {
  const leader = slots.findIndex(s=>s.id===previousLead);
  let best = -Infinity, strongest = 0;
  for (let i=0;i<slots.length;i++) {
    const s=slots[i], g=genes[s.id];
    const score=s.p*(1+.5*g[7]+.3*g[0]);
    if (score>best) { best=score; strongest=i; }
  }
  if (leader<0) return strongest;
  const s=slots[leader], g=genes[s.id];
  return best>1.15*s.p*(1+.5*g[7]+.3*g[0]) ? strongest : leader;
}

// Three exclusive roles share a fixed gain budget. Equal voices are unity.
// Duets share a role and larger ensembles already compete within each band.
export function spectralGains(slots, roles, out = new Float32Array(3)) {
  out.fill(1);
  if (slots.length !== 3) return out;
  const total = slots[0].p + slots[1].p + slots[2].p;
  if (!(total > 0)) return out;
  for (let i = 0; i < 3; i++) {
    const band = roles[i] === 1 ? 0 : roles[i] === 2 ? 1 : 2;
    out[band] = Math.sqrt(3 * slots[i].p / total);
  }
  return out;
}

function features(slots, genes, dt, scratch, mode) {
  const roles = scratch.roles;
  const basis = scratch.basis;
  const work = scratch.work;
  const aff = scratch.aff;
  roles.fill(0);
  scratch.lo.fill(0);
  scratch.hi.fill(0);
  const blend=-Math.expm1(-dt/.5);
  for (let i=0;i<slots.length;i++) {
    const s=slots[i], g=genes[s.id];
    for (let j=0;j<8;j++) work[j]=g[j];
    work[s.id%8]+=.25;
    for (let e=0;e<i;e++) {
      let dot=0;
      const b=e*8;
      for (let j=0;j<8;j++) dot+=work[j]*basis[b+j];
      for (let j=0;j<8;j++) work[j]-=dot*basis[b+j];
    }
    let length=0;
    for (let j=0;j<8;j++) length+=work[j]*work[j];
    length=Math.max(1e-8,Math.sqrt(length));
    const row=i*8;
    for (let j=0;j<8;j++) basis[row+j]=work[j]/length;
    if (!s.embed) {
      s.embed=new Float64Array(8);
      for (let j=0;j<8;j++) s.embed[j]=basis[row+j];
    } else {
      for (let j=0;j<8;j++) s.embed[j]+=(basis[row+j]-s.embed[j])*blend;
    }
    for (let j=0;j<4;j++) {
      scratch.lo[i*4+j]=s.embed[j];
      scratch.hi[i*4+j]=s.embed[j+4];
    }
    if (mode===2) {
      aff[i*3]=g[7]+g[0]-.5*g[2];
      aff[i*3+1]=g[1]+g[4];
      aff[i*3+2]=g[2]+.5*g[5];
    }
  }
  if (mode!==2) return;
  for (let r=0;r<Math.min(3,slots.length);r++) {
    let pick=-1;
    for(let i=0;i<slots.length;i++) if (!roles[i] && (pick<0 || aff[i*3+r]>aff[pick*3+r])) pick=i;
    roles[pick]=1<<r;
    if(slots.length===2 && r===1) roles[pick]|=4;
  }
  for (let i=0;i<slots.length;i++) {
    if (roles[i]) continue;
    let best=0;
    if (aff[i*3+1]>aff[i*3]) best=1;
    if (aff[i*3+2]>aff[i*3+best]) best=2;
    roles[i]=1<<best;
  }
}

export function createNeuralChorusEngine(gl, vertexShaderSource, tier = {maxChorusSlots:6,tier:'ultra'}) {
  const K = tier.maxChorusSlots;
  const steps = {ultra:14, high:10, lite:6}[tier.tier] ?? 10;
  const programs = new Map(), fields = [], buffers = new Set();
  const scratch = {
    p: new Float32Array(K), paper: new Float32Array(K), curl: new Float32Array(K),
    roles: new Int32Array(K), kin: new Int32Array(K), gains: new Float32Array(3),
    lo: new Float32Array(K*4), hi: new Float32Array(K*4),
    basis: new Float32Array(K*8), work: new Float32Array(8), aff: new Float32Array(K*3),
  };
  const order = [];
  const compIds = new Int32Array(8);
  const colonyIds = new Int32Array(Math.max(K, 1));
  colonyIds.fill(-1);
  let compLen = 0;
  let rankSlots = null;
  function byPresence(a, b) { return rankSlots[b].p - rankSlots[a].p; }
  let parallel=gl.getExtension('KHR_parallel_shader_compile'), vertex=null, vao=null;
  let width=0, height=0, black=null, previousLead=-1, mode=-1;
  let lightPair=null, reliefMap=null, colonies=null, counts=null, tick=0, clock=0, lightAge=0;
  let lost=false, destroyed=false;

  function shader(type, source) {
    const sh=gl.createShader(type);
    gl.shaderSource(sh,source);
    gl.compileShader(sh);
    return sh;
  }

  function link(key, source) {
    if (!programs.has(key)) {
      vertex ??= shader(gl.VERTEX_SHADER,vertexShaderSource);
      const frag=shader(gl.FRAGMENT_SHADER,header+source);
      const program=gl.createProgram();
      gl.attachShader(program,vertex);
      gl.attachShader(program,frag);
      gl.linkProgram(program);
      programs.set(key,{program,frag});
      gl.flush();
    }
    const e=programs.get(key);
    if(e.u) return true;
    if(parallel && !gl.getProgramParameter(e.program,parallel.COMPLETION_STATUS_KHR)) return false;
    if(!gl.getProgramParameter(e.program,gl.LINK_STATUS)) {
      throw new Error('Chorus '+key+' '+gl.getProgramInfoLog(e.program)+gl.getShaderInfoLog(e.frag)+gl.getShaderInfoLog(vertex));
    }
    gl.detachShader(e.program,e.frag);
    gl.deleteShader(e.frag);
    e.frag=null;
    e.u={};
    const n=gl.getProgramParameter(e.program,gl.ACTIVE_UNIFORMS);
    for(let i=0;i<n;i++) {
      const name=gl.getActiveUniform(e.program,i).name;
      e.u[name.replace('[0]','')]=gl.getUniformLocation(e.program,name);
    }
    return true;
  }

  let prelude;
  function isReady(m) {
    if(lost || destroyed || gl.isContextLost() || !CHORUS_MODES[m]) return false;
    if(programs.get(m)?.u) return true;
    prelude ??= sources(K)+'\n#define STEPS '+steps+'\n'+(tier.tier==='ultra'?'#define ULTRA\n':'');
    if(!link('field',structure)) return false;
    if(m===1 && (!link('lamps',prelude+lamps) || !link('relief',prelude+relief))) return false;
    if(m===3 && (!link('census',prelude+census) || !link('evolve',prelude+evolve))) return false;
    return link(m,prelude+common+[siren,relight,spectral,ecology][m]);
  }

  function target(w,h,n=1) {
    const t={width:w,height:h,fbo:gl.createFramebuffer(),textures:[]};
    buffers.add(t);
    gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);
    const outputs=[];
    for(let i=0;i<n;i++) {
      const tex=gl.createTexture();
      t.textures.push(tex);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,w,h);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      outputs.push(gl.COLOR_ATTACHMENT0+i);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,outputs[i],gl.TEXTURE_2D,tex,0);
    }
    gl.drawBuffers(outputs);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw new Error('Chorus framebuffer incomplete');
    return t;
  }

  function release(t) {
    if(!t) return;
    if(!lost) {
      gl.deleteFramebuffer(t.fbo);
      for(const tex of t.textures) gl.deleteTexture(tex);
    }
    buffers.delete(t);
  }

  function reset() {
    lightPair?.forEach(release);
    colonies?.forEach(release);
    release(counts);
    release(reliefMap);
    lightPair=reliefMap=colonies=counts=null;
    tick=clock=lightAge=0;
    previousLead=mode=-1;
    compLen=0;
    colonyIds.fill(-1);
  }

  function sameSlots(list) {
    if (list.length !== compLen) return false;
    for (let i=0;i<list.length;i++) if (list[i].id !== compIds[i]) return false;
    return true;
  }
  function rememberSlots(list) {
    compLen=list.length;
    for (let i=0;i<list.length;i++) compIds[i]=list[i].id;
  }
  // Bit j reseeds the niche on engine side j. A voice that returns to its side does not.
  function seedMask(list) {
    let mask=0;
    for (let i=0;i<list.length;i++) {
      const at=list[i].side;
      if (at<0 || at>=K) continue;
      if (colonyIds[at]!==list[i].id) {
        mask|=1<<at;
        colonyIds[at]=list[i].id;
      }
    }
    return mask;
  }

  function clearBuffers() {
    reset();
    buffers.forEach(release);
    fields.length=0;
    black=null;
  }

  function resize(w,h) {
    if(width===w && height===h) return;
    clearBuffers();
    width=w; height=h;
  }

  function begin(key,t) {
    const e=programs.get(key);
    gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);
    gl.viewport(0,0,t.width,t.height);
    gl.useProgram(e.program);
    return e.u;
  }
  function bind(location,unit,texture) {
    if(location==null) return;
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,texture ?? black.textures[0]);
    gl.uniform1i(location,unit);
  }
  function draw(){ gl.drawArrays(gl.TRIANGLES,0,3); }

  function render({slots,genes,neural,neuralExtra,audio,tension,time,mode:m,dt}, dst) {
    if(!slots.length || destroyed || lost || gl.isContextLost()) return false;
    resize(dst.width,dst.height);
    order.length=slots.length;
    for(let i=0;i<slots.length;i++) order[i]=i;
    rankSlots=slots;
    order.sort(byPresence);
    const first=order[0], foreign=1-slots[first].p;
    if(slots.length===1 || foreign<.002) {
      const src=slots[first].target;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,src.fbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,dst.fbo);
      gl.blitFramebuffer(0,0,src.width,src.height,0,0,width,height,gl.COLOR_BUFFER_BIT,gl.LINEAR);
      return true;
    }
    if(!isReady(m)) return false;
    // Bio-Turing keeps its fields across a voice budget change. Other modes
    // still rebuild, because their mixes are keyed to the arrival order.
    const membershipChanged=!sameSlots(slots);
    if(m!==mode || (membershipChanged && m!==3)) reset();
    while(fields.length>slots.length) release(fields.pop());
    rememberSlots(slots);
    mode=m;
    vao ??= gl.createVertexArray();
    gl.bindVertexArray(vao);
    black ??= target(1,1);
    // Ecology addresses a niche by the engine side, which survives a drop and a return.
    const loc=i=>m===3?slots[i].side:i;
    if(m===0 || m===2) features(slots,genes,dt,scratch,m);
    if(m===3) {
      scratch.kin.fill(0);
      for(let i=0;i<slots.length;i++) for(let j=i+1;j<slots.length;j++) {
        if(distance(genes[slots[i].id],genes[slots[j].id])<.9) {
          const a=loc(i), b=loc(j);
          scratch.kin[a]|=1<<b;
          scratch.kin[b]|=1<<a;
        }
      }
    }
    const lead=m===1?relightLead(slots,genes,previousLead):first;
    previousLead=slots[lead].id;
    let other0=-1, other1=-1;
    for(let n=0;n<order.length;n++) {
      const idx=order[n];
      if(idx===lead) continue;
      if(other0<0) other0=idx;
      else if(other1<0) other1=idx;
      else break;
    }
    scratch.p.fill(0);
    scratch.paper.fill(0);
    scratch.curl.fill(0);
    for(let i=0;i<slots.length;i++){
      const s=slots[i], k=loc(i);
      scratch.p[k]=s.p;
      scratch.paper[k]=Math.max(0,genes[s.id][6]);
      scratch.curl[k]=genes[s.id][1];
      fields[i] ??= target(Math.ceil(width/2),Math.ceil(height/2));
      if(s.target.version==null || fields[i].source!==s.target || fields[i].version!==s.target.version) {
        const u=begin('field',fields[i]);
        bind(u.uSource,0,s.target.texture);
        draw();
        fields[i].source=s.target;
        fields[i].version=s.target.version;
      }
    }

    function pass(name,t,aux) {
      const u=begin(name,t);
      for(let j=0;j<K;j++) {
        bind(u['uSlot'+j],j,null);
        bind(u['uField'+j],K+j,null);
      }
      for(let i=0;i<slots.length;i++) {
        const k=loc(i);
        bind(u['uSlot'+k],k,slots[i].target.texture);
        bind(u['uField'+k],K+k,fields[i].textures[0]);
      }
      bind(u.uAux,2*K,aux?.textures[0]);
      for(let j=0;j<3;j++) bind(u['uPop'+j],2*K+1+j,colonies?.[0].textures[j]);
      if(u.uP) gl.uniform1fv(u.uP,scratch.p);
      if(u.uLead) gl.uniform1i(u.uLead,loc(lead));
      return u;
    }

    if(m===1) {
      lightPair ??= [target(K,2),target(K,2)];
      const u=pass('lamps',lightPair[1],lightPair[0]);
      gl.uniform1f(u.uBlend,lightAge ? -Math.expm1(-dt/.4) : 1);
      draw();
      lightPair.reverse();
      lightAge++;
      reliefMap ??= target(Math.ceil(width/2),Math.ceil(height/2));
      const r=pass('relief',reliefMap,lightPair[0]);
      gl.uniform1f(r.uMaxP,scratch.p[loc(first)]);
      gl.uniform2f(r.uSize,width,height);
      gl.uniform1i(r.uLampA,other0<0?-1:loc(other0));
      gl.uniform1i(r.uLampB,other1<0?-1:loc(other1));
      draw();
    }
    if(m===3) {
      const divisor=tier.tier==='lite'?6:4;
      const colony=()=>target(Math.ceil(width/divisor),Math.ceil(height/divisor),3);
      const born=!colonies;
      colonies ??= [colony(),colony()];
      if(born) colonyIds.fill(-1);
      counts ??= target(K,1);
      // A slow frame may not order three simulation steps and become slower still.
      clock=Math.min(tier.tier==='ultra'?.1:1/15,clock+dt);
      // Commit the seed only on a step that actually runs. A skipped step must
      // not mark the niche as planted, or the return would find an empty field.
      let mask=-1;
      while(!tick || clock>=1/30) {
        if(tick) {
          clock-=1/30;
          pass('census',counts);
          draw();
        }
        if(mask<0) mask=seedMask(slots);
        const u=pass('evolve',colonies[1],counts);
        gl.uniform1i(u.uSeed,mask);
        gl.uniform1f(u.uTick,tick++);
        draw();
        colonies.reverse();
        mask=0;
      }
    }
    const u=pass(m,dst,lightPair?.[0]);
    if(m===1) bind(u.uPop0,2*K+1,reliefMap.textures[0]);
    const ramp=Math.min(1,(foreign-.002)/.118);
    gl.uniform1f(u.uLive,ramp*ramp*(3-2*ramp));
    gl.uniform1fv(u.uPaper,scratch.paper);
    if(u.uMaxP) gl.uniform1f(u.uMaxP,scratch.p[loc(first)]);
    if(u.uSize) gl.uniform2f(u.uSize,width,height);
    if(u.uClock) gl.uniform1f(u.uClock,time);
    if(u.uTension) gl.uniform1f(u.uTension,tension);
    if(u.uNeural) gl.uniform4fv(u.uNeural,neural);
    if(u.uNeuralExtra) gl.uniform4fv(u.uNeuralExtra,neuralExtra);
    if(u.uAudio) gl.uniform4fv(u.uAudio,audio);
    if(u.uLo) gl.uniform4fv(u.uLo,scratch.lo);
    if(u.uHi) gl.uniform4fv(u.uHi,scratch.hi);
    if(u.uCurl) gl.uniform1fv(u.uCurl,scratch.curl);
    if(u.uRunner) gl.uniform1i(u.uRunner,other0<0?0:loc(other0));
    if(u.uLampA) gl.uniform1i(u.uLampA,other0<0?0:loc(other0));
    if(u.uLampB) gl.uniform1i(u.uLampB,other1<0?-1:loc(other1));
    if(u.uRoles) gl.uniform1iv(u.uRoles,scratch.roles);
    if(u.uBandGain) gl.uniform3fv(u.uBandGain,spectralGains(slots,scratch.roles,scratch.gains));
    if(u.uKin) gl.uniform1iv(u.uKin,scratch.kin);
    draw();
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }

  function onLost(event) {
    event.preventDefault();
    lost=true;
    clearBuffers();
    programs.clear();
    vertex=vao=parallel=null;
  }
  function onRestored() {
    lost=false;
    parallel=gl.getExtension('KHR_parallel_shader_compile');
  }
  function destroy() {
    if(destroyed) return;
    destroyed=true;
    gl.canvas.removeEventListener('webglcontextlost',onLost);
    gl.canvas.removeEventListener('webglcontextrestored',onRestored);
    clearBuffers();
    const live=!lost && !gl.isContextLost();
    for(const e of programs.values()) {
      if(!live) break;
      const pending=parallel && e.program &&
        !gl.getProgramParameter(e.program, parallel.COMPLETION_STATUS_KHR);
      if(pending) continue;
      if(e.frag) gl.deleteShader(e.frag);
      if(e.program) gl.deleteProgram(e.program);
    }
    programs.clear();
    if(vertex) gl.deleteShader(vertex);
    if(vao) gl.deleteVertexArray(vao);
  }
  gl.canvas.addEventListener('webglcontextlost',onLost);
  gl.canvas.addEventListener('webglcontextrestored',onRestored);
  function baseSlot(slots,genes) {
    const same = mode===1 && sameSlots(slots);
    return slots[relightLead(slots,genes,same?previousLead:-1)];
  }
  return {render,isReady,resize,reset:clearBuffers,destroy,lead:()=>previousLead,baseSlot};
}
