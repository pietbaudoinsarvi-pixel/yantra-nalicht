import { GARDEN_ARTWORKS, getFullGardenImage, loadFullGarden, preloadNextFullGarden } from './blooms-cache.js';

const GARDEN_GL = {
  alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
  powerPreference: 'high-performance', preserveDrawingBuffer: true,
};

const QUANTUM_FLORA_VS = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FIELD = `#version 300 es
precision highp float;
precision highp int;      // the detector hashes need all 32 bits
precision highp sampler2D;

uniform sampler2D uTexCurr, uTexPrev;
uniform vec2 uResolution, uParallax;
uniform vec4 uFrame;      // top-left and size of the painting in viewport units
uniform vec4 uWave;       // origin, progress, manual impulse
uniform vec3 uPointer;    // top-left origin, focus
uniform vec4 uLife;       // time, vak, prana, intensity
uniform vec4 uRhythm;     // bass, kick, drop, air
uniform vec2 uHarmony;    // energy, harmonic change

const float TAU = 6.28318530718;
const vec3 LUMA = vec3(.25, .625, .125);
// Wavenumbers of 650, 550 and 450 nm light relative to red. No light in the
// garden has a palette: its colour is an optical path seen through this vector.
const vec3 K = vec3(1.0, 1.18, 1.44);
// Red-phase path at which the first Newton order ends in burnt crimson. A
// longer path would enter the second order and repeat in purple and green.
const float ORDER = 4.75;

float sq(float x) { return x*x; }
float peak(vec3 c) { return max(c.r, max(c.g, c.b)); }
float sat(float x) { return clamp(x, 0.0, 1.0); }
vec2 cis(float a) { return vec2(cos(a), sin(a)); }
vec2 perp(vec2 p) { return vec2(-p.y, p.x); }
float bell(float x) { return exp2(-x*x); }

vec3 hash3(vec2 id) {
  vec3 q = fract(id.xyx * vec3(.1031, .1030, .0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xxy + q.yzz)*q.zyx);
}

// Two reflections half a wave apart whose paths differ by a fraction of the
// first order: obsidian at zero, then slate blue, pearl, straw gold, crimson.
vec3 newton(float path) {
  vec3 s = sin(.5*ORDER*sat(path)*K);
  return s*s;
}

// The yantra is the core of a vortex. The amplitude is zero on the Bindu
// disc, leaves it as rho squared and levels off without a seam.
float stillness(vec2 q) {
  float rho = sat((length(q*vec2(1.0, 1.09)) - .115)/.317);
  rho *= rho;
  return rho*(2.0 - rho);
}

// Normalise against the farthest corner so off-axis clicks reach every pixel.
float wavefront(vec2 delta, vec2 metric, float t) {
  if (uWave.z >= 1.0) return .1;
  float farthest = length(max(uWave.xy, 1.0-uWave.xy)*metric);
  float dist = asinh(1.8*length(delta))/asinh(1.8*farthest);
  dist += .026*sin(14.0*delta.x + .4*t)*sin(11.0*delta.y)*sin(3.141593*dist);
  return 1.16*uWave.z - .08 - dist;
}

vec2 sway(float t) {
  return vec2(.0045*sin(.42*t), .003*cos(.36*t)) - .005*uParallax;
}

// All projections at a fragment see the same advancing boundary. Explicit LOD
// keeps texture reads well defined even where only one side needs sampling.
float transition;
float grain = 0.0;        // mip level at which one texel covers one pixel

// The paintings are stored premultiplied so every mip level is a true
// average of the pigment. Return straight colour.
vec4 texel(vec2 uv, float lod) {
  vec4 c;
  if (transition >= 1.0) c = textureLod(uTexCurr, uv, lod);
  else if (transition <= 0.0) c = textureLod(uTexPrev, uv, lod);
  else c = mix(textureLod(uTexPrev, uv, lod), textureLod(uTexCurr, uv, lod), transition);
  return vec4(min(c.rgb/max(.0001, c.a), 1.0), c.a);
}

vec4 paint(vec2 p, float lod) {
  vec2 uv = (p - uFrame.xy) / uFrame.zw;
  vec2 d = min(uv, 1.0 - uv);
  vec4 c = texel(uv, lod);
  c.a *= smoothstep(0.0, .009, min(d.x, d.y)) * smoothstep(.042, .235, peak(c.rgb));
  return c;
}

vec4 paint(vec2 p) { return paint(p, grain); }

float pigment(vec4 c) {
  return c.a * mix(dot(c.rgb, LUMA), peak(c.rgb), .42);
}
`;

const QUANTUM_FLORA_FS = `${FIELD}
out vec4 fragColor;

uint pcg(uint v) {
  v = v*747796405u + 2891336453u;
  v = ((v >> ((v >> 28u) + 4u)) ^ v)*277803737u;
  return (v >> 22u) ^ v;
}
float unit(uint h) { return float(h >> 8u)*(1.0/16777216.0); }

// atan is undefined at the origin, which is exactly where a vortex sits.
float arg(vec2 v) { return dot(v, v) > 1e-12 ? atan(v.y, v.x) : 0.0; }

// Phase advance per pixel. A phase that winds by whole turns has branch cuts
// where the raw derivative jumps by TAU. Fold those away.
float winding(float x) {
  vec2 g = vec2(dFdx(x), dFdy(x));
  g -= TAU*round(g/TAU);
  return abs(g.x) + abs(g.y);
}

// What is left of a wave after averaging it over one pixel. Every fringe
// passes through here, so none can alias into moire.
float resolve(float rate) { return exp2(-.35*rate*rate); }
float bcos(float x) { return cos(x)*resolve(fwidth(x)); }
float wcos(float x) { return cos(x)*resolve(winding(x)); }

// Inverse stereographic lift to S3, opposite isoclinic rotations in the
// xy and zw planes of a Hopf fibre, then projection back to the painting.
vec2 chiral(vec4 s, float angle) {
  vec2 r = cis(angle);
  return (s.xy*r.x + perp(s.xy)*r.y) / max(.08, 1.0 - dot(s.zw, r.yx));
}

// Complex amplitude per wavelength, with the diagonal probabilities apart.
// Each lifted layer is a film of light: two reflections half a wave apart.
// 'path' is its optical thickness as a fraction of the first Newton order.
// It scales with the wavenumber and so decides the colour, and because it
// never exceeds one order, no two films drift more than a turn apart.
// 'turn' is geometric (Berry phase, vortex winding, carrier) and, as in a
// real beam, the same for every wavelength.
vec3 sumRe = vec3(0.0), sumIm = vec3(0.0), sumDensity = vec3(0.0);
void film(float amplitude, float path, float turn) {
  path = ORDER*sat(path);
  amplitude *= resolve(winding(turn) + fwidth(path));
  vec3 lag = .5*path*K;
  vec3 a = amplitude*sin(lag);
  sumRe += a*cos(lag + turn);
  sumIm += a*sin(lag + turn);
  sumDensity += a*a;
}

// Thin nodal contours on lifted petals. Limit the bandwidth of the fringes
// as they recede below a pixel, retaining the silhouette at small sizes.
float shell(vec4 flower, float phase, float weight) {
  float v = pigment(flower);
  float edge = min(1.0, 4.8*fwidth(v));
  float path = phase + 21.0*v;
  float ribs = mix(.375, sq(sq(cos(path))), resolve(fwidth(path)));
  return weight*(v*(.24 + .86*ribs) + edge*(.12 + .45*v));
}

// Coarse light of a flower heart. It follows the global morph clock, so an
// anchor glides between two paintings instead of tearing along the wavefront.
float heart(vec2 uv, float lod) {
  vec2 d = min(uv, 1.0 - uv);
  float e = peak(textureLod(uTexCurr, uv, lod).rgb);
  if (uWave.z < 1.0) {
    e = mix(peak(textureLod(uTexPrev, uv, lod).rgb), e, smoothstep(0.0, 1.0, uWave.z));
  }
  return e*smoothstep(0.0, .04, min(d.x, d.y));
}

// Optical vortices in pairs of charge +1 and -1. Each pair is drawn to the
// brightest quarter of its cell, opens with the energy it finds there and
// annihilates where there is none. The paired phase is the angle subtended
// by the two cores, so its only cut is the short line between them and the
// field far from a pair is undisturbed. 'dark' is the amplitude at the cores.
const float HEARTS = 11.0;
float vortices(vec2 p, vec2 metric, float t, out float dark) {
  vec2 scale = metric*HEARTS/(uFrame.z*metric.x);
  vec2 toUV = 1.0/(scale*uFrame.zw);
  float lod = max(0.0, log2(float(textureSize(uTexCurr, 0).x)/HEARTS) - 2.0);
  vec2 g = (p - uFrame.xy)*scale;
  vec2 base = floor(g - .5);
  float phase = 0.0;
  dark = 1.0;
  for (int i = 0; i < 4; i++) {
    vec2 id = base + vec2(float(i & 1), float(i >> 1));
    vec3 r = hash3(id + 19.7);
    vec2 centre = id + .5, lean = vec2(0.0);
    float mass = 0.0, energy = 0.0;
    for (int j = 0; j < 4; j++) {
      vec2 o = .5*vec2(float(j & 1), float(j >> 1)) - .25;
      float e = heart((centre + o)*toUV, lod);
      float w = sq(sq(e));
      lean += w*o;
      mass += w;
      energy += w*e;
    }
    centre += lean/(mass + 1e-6);
    float gate = smoothstep(.2, .5, energy/(mass + 1e-6));
    float charge = fract(7.0*r.z) < .5 ? -1.0 : 1.0;
    // Half a flower apart, so the cores stand at the rim of the petals and
    // not under the pigment of the heart.
    vec2 arm = cis(TAU*r.x + charge*(.09 + .08*r.y)*t)*(gate*(.15 + .12*r.z));
    vec2 d1 = g - centre - arm, d2 = g - centre + arm;
    float reach = 1.0 - smoothstep(.42, .74, length(g - centre));
    phase += charge*reach*arg(vec2(dot(d1, d2), d2.x*d1.y - d2.y*d1.x));
    float r0 = sq(gate*(.045 + .045*r.y)) + 1e-10;
    float hole = sqrt(dot(d1, d1)*dot(d2, d2)/((dot(d1, d1) + r0)*(dot(d2, d2) + r0)));
    dark *= mix(1.0, hole, reach*sat(8.0*gate));
  }
  return phase;
}

// Two families of lifted rays. The sideways curvature of each bundle is
// integrated from its root, so a strand tracks the same pigment as it rises.
// The optical path grows with the height climbed above the root, so a strand
// runs from slate at the meadow through pearl and straw to crimson at its tip.
float ascent(vec2 p, vec2 metric, float hand, float t, float breath, float lift,
             out float silk, out float path, out float carrier) {
  // Portrait crops lose the tall flanks. Follow the lower central blooms
  // further down the painting without changing the framing of the core.
  float portrait = 1.0-smoothstep(.55,1.58,metric.x);
  float root = .747 - hand*.097 - .175*sq(2.0*p.x - 1.0)
             + portrait*(.073 + .127*sq(2.0*p.x - 1.0));
  float h = root - p.y;
  float z = max(0.0, h);
  float a = 7.3*z + hand*(1.9 + .32*sin(t*.31)) + 1.5*p.x;
  float spread = 1.0 + z*(.37 + .15*hand + .16*breath);
  float x = (p.x - .5)*metric.x / spread;
  x += lift*z*(.17*sin(a) + .092*hand*sin(13.0*p.x - 4.7*z + .28*t));
  float fold = sin(17.0*x + hand*5.0*z + .21*t);
  float strand = x + .012*fold + .006*sin(33.0*x - a);
  vec2 seed = vec2(.5 + strand/metric.x, root - (.17-.095*portrait)*h + .046*fold);
  vec4 flower = paint(mix(p, seed, lift));
  float v = pigment(flower);
  float env = smoothstep(-.025, .16, h) * (1.0 - .41*sat(z));
  carrier = 32.0*z - 1.1*t + hand*(53.0*x + 3.8*fold);
  float phase = carrier + 10.0*v;
  path = .2 + .58*sat(1.45*z) + .22*v;
  float thread = strand * (hand > 0.0 ? 105.0 : 73.0) + .22*sin(phase*.35);
  float px = max(.001, fwidth(thread));
  float filament = bell((fract(thread+.5)-.5) / (.018 + .43*px));
  float packet = .19 + .81*sq(.5 + .5*bcos(31.0*z - t*1.35 + 22.0*x + hand));
  silk = filament * packet * env * smoothstep(.06, .62, v)
       * (1.0 - smoothstep(.28, .75, px));
  return env * shell(flower, phase*.46, .52);
}

// Born rule. A detector cell fires in a time slot with a probability equal to
// the density it is handed, so a node of the field stays empty however long
// one waits. A detection is a point smaller than a pixel. It cools along the
// Newton scale over the three slots that follow: pearl, straw, crimson.
vec3 detect(vec2 frag, float density, float t) {
  float size = max(2.0, floor(uResolution.y/400.0 + .5));
  ivec2 cell = ivec2(floor(frag/size));
  vec2 f = frag - size*vec2(cell);
  float clock = 12.0*t;
  int slot = int(mod(floor(clock), 4194304.0));
  vec3 light = vec3(0.0);
  for (int j = 0; j < 4; j++) {
    uint h = pcg(uint(cell.x) + pcg(uint(cell.y) + pcg(uint(slot - j))));
    uint hx = pcg(h + 1u), hy = pcg(hx);
    vec2 d = f - size*(.3 + .4*vec2(unit(hx), unit(hy)));
    float age = float(j) + fract(clock);
    float ember = exp2(-1.5*age)*smoothstep(0.0, .12, age)*(1.0 - smoothstep(3.0, 4.0, age));
    light += (unit(h) < density ? 1.0 : 0.0)*ember*exp2(-3.4*dot(d, d))*newton(.56 + .1*age);
  }
  return light;
}

void main() {
  // Browser image rows, input coordinates and the optical axis all use y down.
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) / uResolution;
  vec2 metric = vec2(uResolution.x / uResolution.y, 1.0);
  vec2 q = (uv - .5)*metric;
  float t = uLife.x, prana = uLife.z;
  float voice = smoothstep(.16, .91, uLife.y);
  float beat = dot(uRhythm.xyz, vec3(.21, .34, .45));
  float breath = .5*prana + .25 + .25*sin(.55*t);
  float open = .48 + .41*voice + .17*breath + .13*beat;
  float still = stillness(q);
  vec2 texSize = vec2(textureSize(uTexCurr, 0));
  grain = max(0.0, log2(texSize.x/(uFrame.z*uResolution.x)) - .35);

  vec2 delta = (uv - uWave.xy)*metric;
  float front = wavefront(delta, metric, t);
  transition = smoothstep(-.078, .078, front);
  float crest = bell(48.0*front)*(.645 + .355*bcos(274.0*front))
              * smoothstep(.0,.1,uWave.z)*(1.0-smoothstep(.88,1.0,uWave.z));

  float gaze = length((uv-uPointer.xy)*metric);
  float focus = uPointer.z*bell(8.7*gaze);
  float ripple = uPointer.z*bell(4.5*gaze)*bcos(125.0*gaze - 4.2*t);
  float lift = open*(1.0 - .89*focus) + .06*crest;
  vec2 pivot = uFrame.xy + vec2(.5,.72)*uFrame.zw;
  vec2 p = pivot + (uv - pivot - sway(t))/(1.0 + .006*sin(.55*t) + .003*(prana-.5));
  p += .002*vec2(sin(9.0*q.y + t*.6), cos(6.0*q.x - .47*t))*(1.0-uv.y);
  p += delta*(.009*crest) + (uv-uPointer.xy)*(.017*ripple);

  // n=0, grounded slice. Four diagonal Sobel taps include shifts in chroma
  // on petals whose red and blue pigments have nearly equal luminance.
  vec4 core = paint(p);
  vec2 stepUV = max(uFrame.zw/texSize, .76/uResolution);
  float nw = pigment(paint(p-stepUV)), se = pigment(paint(p+stepUV));
  float ne = pigment(paint(p+vec2(stepUV.x,-stepUV.y)));
  float sw = pigment(paint(p+vec2(-stepUV.x,stepUV.y)));
  vec2 grad = .5*vec2(ne+se-nw-sw, sw+se-nw-ne);
  float slope = length(grad);
  vec2 normal = grad / max(.018, slope);
  float v = pigment(core);
  float rim = smoothstep(.018,.235,slope);
  float vein = v - .25*(nw+ne+sw+se);

  vec3 space = vec3(1.37*q, .32*sin(.29*t + q.y*4.0) + .18*prana);
  float k = 2.0/(1.0 + dot(space,space));
  vec4 sphere = vec4(k*space, 1.0-k);
  vec3 hopf = vec3(2.0*vec2(dot(sphere.xy,sphere.zw),dot(perp(sphere.xy),sphere.zw)),
                   dot(sphere.xy,sphere.xy)-dot(sphere.zw,sphere.zw));
  float phi = 7.0*hopf.x + 5.0*hopf.z + .55*t + 1.6*uHarmony.y;
  float lock = 1.0 - .93*focus;
  vec2 split = stepUV*(normal + .42*cis(phi))*(.63 + .57*uRhythm.w);
  // n=0, the oil paint. It is the ground the light stands on and takes no
  // part in the interference, so a blossom keeps the colour it was painted.
  vec3 oil = core.rgb;
  oil.rb = mix(oil.rb, vec2(paint(p+split).r, paint(p-split).b), .39*rim*open);
  oil *= 1.0 + .16*focus + .1*ripple;

  // Berry phase of the Hopf fibre through this point. It winds once around
  // the Bindu axis and once around the fibre s.zw = 0. Add the vortex pairs
  // of the flower hearts, and take the light away at every singularity.
  float xi = arg(sphere.xy) + arg(sphere.zw);
  float dark;
  float twist = xi + vortices(p, metric, t, dark);
  float fibre = dot(sphere.zw, sphere.zw);
  dark *= sqrt(fibre/(fibre + .004));

  // Hyperbolic radius of the stage. Fringes ruled along it spiral inward to
  // the Bindu and crowd without end toward the rim of the disc.
  float hyper = atanh(clamp(2.0*length(q)/length(metric), 0.0, .96));
  float spiral = 15.0*hyper + .21*t;

  // n=1,2. Opposite helicities on S3 carry opposite geometric phase.
  float turn = (.058 + .026*sin(phi*.61) + .012*uHarmony.x)*lift;
  vec2 axis = p - q/metric;
  vec4 left = paint(axis + chiral(sphere,turn)/(1.37*metric));
  vec4 right = paint(axis + chiral(sphere,-turn)/(1.37*metric));
  float bodyL = pigment(left), bodyR = pigment(right);
  film(.6*lift*dark*bodyL, .16 + .5*bodyL + lock*(.17 + .17*wcos(spiral + xi)), twist);
  film(.6*lift*dark*bodyR, .16 + .5*bodyR + lock*(.17 + .17*wcos(spiral - xi)), -twist);

  // Diffraction along the rim of each grounded petal.
  float fringe = 6.5*vein/max(.055,slope) + 19.0*v + phi - 1.52*t;
  film(.34*dark*rim, .3 + .45*v + .25*lock*bcos(fringe), phi);

  // Shepard ladder. Five rungs a golden ratio apart in depth climb from the
  // meadow toward the eye. A bell over log depth fades each one in at the
  // ground and out at the eye, and the five bells sum to a constant, so the
  // ascent has no first and no last rung. A rung is only the detail finer
  // than a fixed size on screen: the nearer it comes, the finer the band of
  // the painting it carries, and it never arrives as a blur. Its broad body
  // stays below sight and is known only by the detections it draws.
  vec2 root = vec2(.5, 1.04);
  float ascentClock = .045*t;
  float climb = fract(ascentClock);
  float depth = lift*(.27 + .04*sin(phi*.47) + .04*uRhythm.z);
  vec2 bend = vec2(.064*sin(8.0*q.y + phi*.37), .045*cos(11.0*q.x - t*.43));
  for (int n = 0; n < 5; n++) {
    float level = float(n) + climb;
    // A rung keeps its handedness for the whole climb, across the wrap.
    float hand = mod(float(n) - floor(ascentClock), 2.0) < .5 ? 1.0 : -1.0;
    float z = depth*pow(1.6180339, level - 2.5);
    float m = 1.0 + z;
    vec2 site = root + (p - root)/m - hand*bend*z/(m*metric);
    vec4 fine = paint(site, grain);
    float veil = pigment(paint(site, grain + 2.0 - log2(m)));
    float line = pigment(fine) - veil;
    float rise = .06 + .12*level + .2*pigment(fine)
               + .07*lock*(1.0 + wcos(spiral + hand*xi + 1.9*level));
    film(sq(sin(.628318531*level))*lift*dark*(3.0*line + .1*veil), rise,
         hand*twist + 1.3*level);
  }

  // n=5,6. Fold the last pair back along their worldlines to the roots.
  float silkA, silkB, pathA, pathB, waveA, waveB;
  float highA = ascent(p, metric, 1.0, t, breath, lift, silkA, pathA, waveA);
  float highB = ascent(p, metric,-1.0, t, breath, lift, silkB, pathB, waveB);
  film(lift*dark*(highA + .8*silkA), pathA, twist + .5*lock*waveA);
  film(lift*dark*(highB + .8*silkB), pathB, -twist - .5*lock*waveB);

  // The front of a changing painting runs through the whole order once.
  film(crest*(.4 + .4*v), .5 + 4.5*front, 0.0);

  // |psi|^2 per wavelength. Show it at the brightness of the amplitude but in
  // the colour of the intensity, with a toe that keeps the faintest field
  // unseen. The detector is handed the full density, toe or no toe.
  vec3 intensity = sumRe*sumRe + sumIm*sumIm;
  vec3 seen = mix(sumDensity, intensity, .86);
  float power = peak(seen);
  vec3 glow = seen*inversesqrt(max(power, 1e-6))*smoothstep(.0015, .03, power);

  // Composite light in associated colour. Only pigment covers the stage,
  // and the field stays off the pigment so no petal turns milky.
  float clear = 1.0 - .85*core.a;
  float presence = (.18 + .82*voice)*(.91 + .14*breath + .16*beat + .09*uHarmony.x);
  float shine = sq(still)*clear*presence;
  float chance = shine*peak(intensity)*(.34 + .7*uRhythm.w + 1.2*crest + .5*uWave.w);
  float body = core.a*still;
  vec3 light = oil*body + shine*glow + still*detect(gl_FragCoord.xy, chance, t);
  float alpha = max(body, sat(1.13*peak(light)));
  vec3 col = light/max(.0001,alpha);
  float value = peak(col);
  // A shared shoulder preserves the ratios of the pigments at coherent peaks.
  float shoulder = max(0.0,value-.78);
  col *= (min(.78,value) + .21*shoulder/(.21+shoulder))/max(.0001,value);
  // A quiet voice shortens every path to the slate of the lowest order.
  col = mix(newton(.26)/.603*(.65*dot(col,LUMA)+.35*peak(col)), col, .12+.88*voice);
  alpha = sat(alpha*uLife.w);

  // Triangular dither of one step, from two uniform halves, so slow falls
  // into the dark do not band. None is added where there is no light.
  uint grainSeed = pcg(uint(gl_FragCoord.x) + pcg(uint(gl_FragCoord.y)
                 + pcg(uint(mod(floor(60.0*t), 4096.0)))));
  float dither = (unit(grainSeed) + unit(pcg(grainSeed + 1u)) - 1.0)/255.0;
  fragColor = max(vec4(col*alpha, alpha) + dither*min(1.0, 255.0*alpha), 0.0);
}`;

// The far field can be traced backwards per pixel. Close to a bloom a single
// orbit crosses itself many times, so project those paths forwards as ribbons.
const SEGMENTS = 176;
const ORBIT_VS = `${FIELD}
out vec4 vLight;
out float vAcross;

vec2 orbit(vec2 root, float s, vec3 seed, float angle, float scale, out float z) {
  float height = s*s*(.37+.66*seed.x);
  vec2 circle = cis(angle);
  float lobe = .79 + .21*cos(3.0*angle + seed.x*TAU);
  float radius = scale*(.018 + .084*s)*smoothstep(0.0,.13,s)*lobe;
  float lean = .34*sin(4.0*height + TAU*seed.z + .17*uLife.x);
  vec3 point = vec3(root + vec2(lean,-1.0)*height, .28*height);
  point += radius * vec3(circle.x, (.33+.44*seed.y)*circle.y, 1.65*circle.y);
  z = circle.y;
  return point.xy / max(1.0 - point.z, 1e-3);
}

void main() {
  vec2 metric = vec2(uResolution.x/uResolution.y, 1.0);
  vec2 grid = vec2(float(gl_InstanceID % 36), float(gl_InstanceID / 36));
  vec3 seed = hash3(grid+7.13);
  vec2 uv = (grid+.13+.74*seed.xy)/vec2(36.0,12.0);
  uv.y = .32 + .62*uv.y;
  float t = uLife.x;
  float front = wavefront((uv-uWave.xy)*metric,metric,t);
  transition = smoothstep(-.078,.078,front);
  vec4 source = paint(uv);
  float flux = smoothstep(.19,.74,pigment(source));
  if (flux <= 0.0) {
    gl_Position = vec4(2.0,2.0,0.0,1.0);
    vLight = vec4(0.0);
    vAcross = 0.0;
    return;
  }
  vec2 root = (uv + sway(t) - .5)*metric;
  float s = float(gl_VertexID / 2)/float(${SEGMENTS});
  float hand = seed.z > .5 ? 1.0 : -1.0;
  float speed = hand*TAU*(3.25 + 2.0*seed.y);
  float angle = speed*s + seed.z*TAU - hand*t*(.24+.19*seed.x);
  float scale = .74 + .51*seed.z + .19*uLife.z + .12*uRhythm.x;
  float z, unusedZ;
  vec2 point = orbit(root,s,seed,angle,scale,z);
  vec2 tangent = orbit(root,s+.0005,seed,angle+.0005*speed,scale,unusedZ)-point;
  vAcross = float(gl_VertexID % 2)*2.0-1.0;
  vec2 offset = perp(tangent)/max(length(tangent),.000001)*vAcross*1.35/uResolution.y;
  gl_Position = vec4((point+offset)*vec2(2.0,-2.0)/metric,0.0,1.0);
  float packet = .5+.5*cos(s*51.0 - t*1.4 + TAU*seed.z);
  float strand = (.16 + .58*sq(packet) + .25*sq(sq(packet)))*(.69+.31*z);
  float env = smoothstep(0.0,.09,s)*(1.0-smoothstep(.57,1.0,s));
  float voice = smoothstep(.16,.91,uLife.y);
  float opacity = flux*env*strand*sq(stillness(point))*voice*uLife.w;
  // The path climbed along the orbit is its colour. A ribbon is light only,
  // so the dark start of the order thins it instead of shading what is behind.
  vec3 tint = newton(.22 + .5*s + .16*seed.y + .12*z);
  float glow = max(.001, peak(tint));
  vLight = vec4(.97*tint/glow,opacity*glow*(.65+.25*uRhythm.w+.25*uHarmony.x));
}`;

const ORBIT_FS = `#version 300 es
precision highp float;
in vec4 vLight;
in float vAcross;
out vec4 fragColor;
void main() {
  float alpha = min(.86,vLight.a*exp2(-9.0*vAcross*vAcross));
  fragColor = vec4(vLight.rgb*alpha,alpha);
}`;

function createPass(gl, vertex, fragment) {
  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, vertex);
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const logs = gl.getAttachedShaders(program).map(s => gl.getShaderInfoLog(s));
    logs.push(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    throw new Error('Living garden shader failed to link\n' + logs.join('\n'));
  }
  gl.useProgram(program);
  const u = {};
  for (const name of ['uResolution', 'uFrame', 'uParallax', 'uPointer', 'uWave', 'uLife', 'uRhythm', 'uHarmony']) {
    u[name] = gl.getUniformLocation(program, name);
  }
  gl.uniform1i(gl.getUniformLocation(program, 'uTexCurr'), 0);
  gl.uniform1i(gl.getUniformLocation(program, 'uTexPrev'), 1);
  return { program, u };
}

function createPipeline(gl) {
  let field = null;
  let orbits = null;
  try {
    field = createPass(gl, QUANTUM_FLORA_VS, QUANTUM_FLORA_FS);
    orbits = createPass(gl, ORBIT_VS, ORBIT_FS);
  } catch (err) {
    if (field?.program) gl.deleteProgram(field.program);
    if (orbits?.program) gl.deleteProgram(orbits.program);
    if (typeof console !== 'undefined') console.warn('[living-garden] WebGL2 fallback:', err?.message || err);
    return null;
  }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  // Premultiplied texels make every mip level a true average of the pigment:
  // the hidden colour of a transparent texel cannot bleed into a coarse level.
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.hint(gl.GENERATE_MIPMAP_HINT, gl.NICEST);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DITHER);

  // Reuse two allocations. Keep the outgoing painting resident while the
  // next one decodes, even if several clicks arrive before an upload.
  const slots = [{}, {}];
  function bind(unit, img, keep) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    let slot = slots.find(s => s.image === img);
    if (!slot) slot = slots.find(s => !s.texture) || slots.find(s => s.image !== keep);
    if (!slot.texture) {
      slot.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, slot.texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    } else {
      gl.bindTexture(gl.TEXTURE_2D, slot.texture);
    }
    if (slot.image !== img) {
      // A mipmapped texture is only complete with its whole chain, so rebuild
      // the chain with every upload. WebGL2 does this for any size.
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      slot.image = img;
    }
  }

  return {
    draw(current, previous, uniforms) {
      bind(0, current, previous);
      bind(1, previous, current);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.disable(gl.BLEND);
      gl.useProgram(field.program);
      uniforms(field.u);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      gl.useProgram(orbits.program);
      uniforms(orbits.u);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (SEGMENTS + 1), 36 * 12);
    },
    destroy() {
      for (const slot of slots) if (slot.texture) gl.deleteTexture(slot.texture);
      gl.useProgram(null);
      gl.deleteProgram(field.program);
      gl.deleteProgram(orbits.program);
    },
  };
}

const finite = (x, fallback = 0) => Number.isFinite(x) ? x : fallback;
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, finite(x)));
const count = GARDEN_ARTWORKS.length;
const cycle = index => ((index % count) + count) % count;

export function createLivingGarden(canvas) {
  let gl;
  try {
    gl = canvas?.getContext('webgl2', GARDEN_GL);
  } catch {
    // A browser can refuse a context when GPU resources are exhausted.
  }
  const fallback = gl ? null : canvas?.getContext('2d', { alpha: true });
  let pipeline = gl ? createPipeline(gl) : null;
  let destroyed = false;
  function onLost(event) {
    event.preventDefault();
    pipeline = null;
  }
  function onRestored() {
    if (!destroyed) pipeline = createPipeline(gl);
  }
  if (gl) {
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
  }

  let currentIdx = 0, prevIdx = 0, lastAutoIdx = 0, manualOffset = 0;
  let morphT = 1, morphDur = 2.2, waveOriginX = .5, waveOriginY = .78, clickPulse = 0;
  let ptrX = .5, ptrY = .65, focusTime = 0, focus = 0;
  let assetsRequested = false;
  const sound = new Float32Array(6);
  const bands = ['bass', 'kickPulse', 'dropPulse', 'air', 'energy', 'harmonicChange'];

  function loadAssets() {
    if (destroyed) return Promise.resolve(false);
    assetsRequested = true;
    const index = currentIdx;
    return loadFullGarden(index).then(img => {
      if (img && !destroyed && currentIdx === index) preloadNextFullGarden(index);
      return !!img;
    });
  }

  function setPointer(nx, ny, dxOrActive = 0, dy = 0, activeFlag = undefined) {
    ptrX = clamp(nx);
    ptrY = clamp(ny);
    const active = typeof activeFlag === 'boolean' ? activeFlag : !!dxOrActive;
    focusTime = active ? .85 : 0;
  }

  function beginMorph(index, x, y, manual) {
    if (getFullGardenImage(currentIdx) && (morphT >= .5 || !getFullGardenImage(prevIdx))) {
      prevIdx = currentIdx;
    }
    currentIdx = index;
    morphT = prevIdx === currentIdx ? 1 : 0;
    morphDur = manual ? 2.2 : 3.2;
    waveOriginX = clamp(x);
    waveOriginY = clamp(y);
    clickPulse = manual ? 1 : 0;
    loadAssets();
  }

  function getActiveBouquetName() {
    return GARDEN_ARTWORKS[currentIdx].name;
  }

  function transformBouquet(nx = .5, ny = .78, opts = {}) {
    const edgeLift = Math.pow(Math.abs(clamp(nx) - .5) * 2, 1.4) * .25;
    const changed = !destroyed && (!!opts?.force || ny >= .34 - edgeLift);
    if (changed) {
      manualOffset = cycle(manualOffset + 1);
      beginMorph(cycle(currentIdx + 1), nx, ny, true);
    }
    return { changed, index: currentIdx, total: count, name: getActiveBouquetName() };
  }

  function clear() {
    if (pipeline) gl.clear(gl.COLOR_BUFFER_BIT);
    else fallback?.clearRect(0, 0, canvas.width, canvas.height);
  }

  function render(tOrOpts, dtArg = 0.016, intensityArg = 0, wArg = 0, hArg = 0, parallaxX = 0, parallaxY = 0, music = null, sandhi = null) {
    if (destroyed || !canvas || (!gl && !fallback)) return;
    let t = tOrOpts, dt = dtArg, intensity = intensityArg, w = wArg, h = hArg;
    if (typeof tOrOpts === 'object' && tOrOpts !== null) {
      ({ t = 0, dt = .016, intensity = 0, w = 0, h = 0, parallaxX = 0, parallaxY = 0,
         music = null, sandhi = null } = tOrOpts);
    }
    intensity = clamp(intensity);
    if (intensity <= .005) {
      if (canvas.style.opacity !== '0') {
        clear();
        canvas.style.opacity = '0';
      }
      return;
    }
    if (gl && !pipeline) return;
    t = finite(t);
    dt = Math.max(0, finite(dt));
    w = Math.max(1, finite(w) || globalThis.innerWidth || 1280);
    h = Math.max(1, finite(h) || globalThis.innerHeight || 720);
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 1.5);
    const width = Math.max(1, Math.round(w * dpr)), height = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;

    const autoIdx = cycle(Math.floor(t / 28));
    if (autoIdx !== lastAutoIdx) {
      lastAutoIdx = autoIdx;
      const target = cycle(autoIdx + manualOffset);
      if (target !== currentIdx) beginMorph(target, .5, .78, false);
    }
    if (!assetsRequested) loadAssets();
    const next = getFullGardenImage(currentIdx);
    if (next) {
      morphT = Math.min(1, morphT + dt / morphDur);
      clickPulse = Math.max(0, clickPulse - dt * .85);
      if (morphT === 1) prevIdx = currentIdx;
    }
    const previous = getFullGardenImage(prevIdx);
    const img = next || previous;
    if (!img) {
      clear();
      return;
    }
    const progress = next && previous ? morphT : 1;
    const vak = clamp(finite(sandhi?.vak, .78));
    const prana = clamp(finite(sandhi?.prana, .5));
    canvas.style.opacity = String(clamp(intensity * (.32 + .68 * clamp((vak - .08) / .65))));

    // The full-size paintings share an aspect ratio. Keep the original bottom
    // anchor and flank crop in CSS pixels, independent of resolution and DPR.
    const aspect = img.naturalWidth / img.naturalHeight;
    const drawW = Math.max(w * 1.03, h * .96 * aspect);
    const drawH = drawW / aspect;
    const x = (w - drawW) * .5, y = h - drawH * .965;
    if (fallback) {
      fallback.clearRect(0, 0, width, height);
      fallback.save();
      fallback.scale(width / w, height / h);
      if (progress < 1) {
        fallback.globalAlpha = intensity * (1 - progress);
        fallback.drawImage(previous, x, y, drawW, drawH);
        fallback.globalCompositeOperation = 'lighter';
      }
      fallback.globalAlpha = intensity * progress;
      fallback.drawImage(img, x, y, drawW, drawH);
      fallback.restore();
      return;
    }

    const smoothing = 1 - Math.exp(-dt * 12);
    focus += (clamp(focusTime / .55) - focus) * smoothing;
    focusTime = Math.max(0, focusTime - dt);
    for (let i = 0; i < bands.length; i++) {
      const target = music?.active ? clamp(music[bands[i]]) : 0;
      sound[i] += (target - sound[i]) * smoothing;
    }
    pipeline.draw(img, previous || img, u => {
      gl.uniform2f(u.uResolution, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform4f(u.uFrame, x / w, y / h, drawW / w, drawH / h);
      gl.uniform2f(u.uParallax, clamp(parallaxX, -1, 1), clamp(parallaxY, -1, 1));
      gl.uniform3f(u.uPointer, ptrX, ptrY, focus);
      gl.uniform4f(u.uWave, waveOriginX, waveOriginY, progress, clickPulse);
      gl.uniform4f(u.uLife, t, vak, prana, intensity);
      gl.uniform4f(u.uRhythm, sound[0], sound[1], sound[2], sound[3]);
      gl.uniform2f(u.uHarmony, sound[4], sound[5]);
    });
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    clear();
    if (canvas) canvas.style.opacity = '0';
    if (gl) {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      pipeline?.destroy();
      pipeline = null;
    }
  }

  return { loadAssets, setPointer, transformBouquet, getActiveBouquetName, render, destroy };
}
