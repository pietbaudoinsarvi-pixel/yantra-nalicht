// WebGL2 stable fluids. Pointer coordinates and deltas use texture UVs (+y up).
export const FLUID_PRESETS = {
  uit:              { enabled: false, strength: 0,    vorticity: 0,  dissipation: 0.96,  velDissipation: 0.97,  buoyancy: 0.0,   refract: 0.0,  injectVel: 0.0,  dyeMode: 0 },
  // Thin, short-lived dye on a lively flow: the yantra stays the subject.
  wierook:          { enabled: true,  strength: 0.56, vorticity: 34, dissipation: 0.974, velDissipation: 0.982, buoyancy: 0.55,  refract: 0.55, injectVel: 0.56, dyeMode: 1 },
  'inkt-water':     { enabled: true,  strength: 0.60, vorticity: 28, dissipation: 0.976, velDissipation: 0.986, buoyancy: -0.06, refract: 0.78, injectVel: 0.52, dyeMode: 2 },
  plasma:           { enabled: true,  strength: 0.52, vorticity: 46, dissipation: 0.958, velDissipation: 0.970, buoyancy: 0.10,  refract: 0.92, injectVel: 0.86, dyeMode: 3 },
  nevel:            { enabled: true,  strength: 0.48, vorticity: 22, dissipation: 0.978, velDissipation: 0.988, buoyancy: 0.04,  refract: 0.48, injectVel: 0.38, dyeMode: 4 },
  'vloeibaar-goud': { enabled: true,  strength: 0.64, vorticity: 30, dissipation: 0.970, velDissipation: 0.980, buoyancy: -0.10, refract: 0.85, injectVel: 0.60, dyeMode: 5 },
  hexapool:         { enabled: true,  strength: 0.78, vorticity: 16, dissipation: 0.943, velDissipation: 0.968, buoyancy: 0,     refract: 0.50, injectVel: 0.76, dyeMode: 6 },
  'chroma-sfeer':   { enabled: true,  strength: 0.75, vorticity: 25, dissipation: 0.970, velDissipation: 0.976, buoyancy: 0,     refract: 0.68, injectVel: 0.68, dyeMode: 7 },
  'dhyanalinga':    { enabled: true,  strength: 0.62, vorticity:  9, dissipation: 0.981, velDissipation: 0.980, buoyancy: 0,     refract: 0.58, injectVel: 0.34, dyeMode: 8 },
  'linga-bhairavi': { enabled: true,  strength: 0.76, vorticity: 35, dissipation: 0.960, velDissipation: 0.976, buoyancy: 0.94,  refract: 0.72, injectVel: 0.66, dyeMode: 9 },
};

// Shared by the injection and display passes. Positions are in short-edge units.
export const HEXAPOOL_GLSL = `
const float HEX_TAU = 6.28318530718;
const float HEX_RADIUS = 0.34;
const float HEX_CURL = 0.42;

int hexPoleCount(float order) {
  // Higher-order yantras use the six-pole pool. Lower orders can align with four or eight poles.
  if (order > 8.0) return 6;
  return 2 * int(clamp(floor(order * 0.5 + 0.5), 2.0, 4.0));
}

float hexAngle(vec2 p) {
  return atan(p.y, abs(p.x) < 1e-8 ? 1e-8 : p.x);
}

float hexPoleDistance(vec2 p, float order) {
  float sector = HEX_TAU / float(hexPoleCount(order));
  float angle = sector * floor(hexAngle(p) / sector + 0.5);
  return length(p - HEX_RADIUS * vec2(cos(angle), sin(angle)));
}

float hexBoundary(vec2 p) {
  vec2 q = abs(p);
  return max(q.y, dot(q, vec2(0.8660254, 0.5))) - 0.408;
}

vec3 hexPrimary(float band) {
  float i = mod(band, 6.0);
  if (i < 1.0) return vec3(1.0, 0.91, 0.0);
  if (i < 2.0) return vec3(0.0, 0.78, 1.0);
  if (i < 3.0) return vec3(1.0, 0.0, 0.66);
  if (i < 4.0) return vec3(1.0, 0.015, 0.055);
  if (i < 5.0) return vec3(0.045, 0.08, 1.0);
  return vec3(1.0);
}
`;

const FULL_VS = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

const COMMON = `
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 uv;
out vec4 result;
uniform sampler2D uField, uOther;
uniform vec2 uCell;
uniform float uDt;
uniform int uFrame;

// Velocity is in grid cells per 1/60 s. Byte fields keep the biased high
// bytes in RG and residuals in BA. The affine decode commutes with filtering.
vec4 packSigned(vec2 v, float span) {
  v = clamp(v, -span, span);
#ifdef BYTE_FIELDS
  vec2 n = floor(v * (32512.0 / span) + 32768.5);
  vec2 hi = floor(n / 256.0);
  return vec4(hi, n - hi * 256.0) / 255.0;
#else
  return vec4(v, 0.0, 0.0);
#endif
}
vec2 unpackSigned(vec4 s, float span) {
#ifdef BYTE_FIELDS
  return ((s.rg * 256.0 + s.ba) * 255.0 - 32768.0) * (span / 32512.0);
#else
  return s.rg;
#endif
}
const float VEL = 8.0, CURL = 32.0, DIV = 32.0, PRESSURE = 256.0;
#ifdef BYTE_FIELDS
const float DYE_RANGE = 4.0;
#else
const float DYE_RANGE = 1.0;
#endif
vec4 dyeOut(vec4 dye, int offset) {
  vec4 value = clamp(dye, 0.0, 4.0) / DYE_RANGE;
#ifdef BYTE_FIELDS
  // Time-distributed rounding preserves faint sources and sub-LSB decay.
  ivec2 p = ivec2(gl_FragCoord.xy);
  int phase = (p.x * 17 + p.y * 37 + uFrame * 73 + offset) & 255;
  return floor(value * 255.0 + (float(phase) + 0.5) / 256.0) / 255.0;
#else
  return value;
#endif
}
ivec2 cell() { return ivec2(gl_FragCoord.xy); }
vec4 fetchCell(sampler2D t, ivec2 p) {
  return texelFetch(t, clamp(p, ivec2(0), textureSize(t, 0) - 1), 0);
}
vec4 filtered(sampler2D t, vec2 pos) {
#ifdef MANUAL_LINEAR
  vec2 q = pos * vec2(textureSize(t, 0)) - 0.5;
  ivec2 p = ivec2(floor(q));
  vec2 f = fract(q);
  return mix(mix(fetchCell(t, p), fetchCell(t, p + ivec2(1,0)), f.x),
             mix(fetchCell(t, p + ivec2(0,1)), fetchCell(t, p + ivec2(1,1)), f.x), f.y);
#else
  return texture(t, pos);
#endif
}
vec2 vel(ivec2 p) { return unpackSigned(fetchCell(uField, p), VEL); }
float scalar(sampler2D t, ivec2 p, float span) {
  return unpackSigned(fetchCell(t, p), span).x;
}
// One texel stores its right and top face flux. The other two exterior
// faces are implicit zeros in the divergence stencil.
vec4 velocityOut(vec2 v) {
  ivec2 last = textureSize(uField, 0) - 1;
  if (cell().x == last.x) v.x = 0.0;
  if (cell().y == last.y) v.y = 0.0;
  return packSigned(v, VEL);
}
`;

const SOURCES = `
${HEXAPOOL_GLSL}
uniform sampler2D uAccum;
uniform bool uHasAccum;
uniform int uMode;
uniform vec4 uPointer;
uniform float uActive, uStrength, uTime, uSymOrder, uAspect;
// Deep geometry kinematics & physical archetype coupling:
// uGeoState = vec4(archetype 0..5, morphRate 0..1, breathPhase -1..1, spinVel -2..2)
// uGeoShape = vec4(curvature -1..1, torsion -2..2, camDragX, camDragY)
uniform vec4 uGeoState;
uniform vec4 uGeoShape;
vec4 geometry(vec2 pos) {
  // The host can supply an unclipped HDR accumulator or a dim UNORM one.
  vec4 g = texture(uAccum, clamp(pos, 0.0, 1.0));
  return mix(vec4(0), min(g, vec4(16)), greaterThan(g, vec4(0)));
}
float energy(vec4 g) {
  float sum = dot(g, vec4(1));
  return sum / (0.25 + sum);
}
// core is 1 on the centre of a stroke and 0 on its flanks and in open space.
// Also extracts channel polarity (A vs B vs Core S vs Periphery P) and crossing junctions.
void source(out vec4 g, out vec2 gradient, out float halo, out float core, out float junction) {
  g = vec4(0); gradient = vec2(0); halo = 0.0; core = 0.0; junction = 0.0;
  if (!uHasAccum) return;
  vec2 radius = uCell * (uMode == 4 ? 2.5 : 1.15);
  vec4 l = geometry(uv - vec2(radius.x, 0)), r = geometry(uv + vec2(radius.x, 0));
  vec4 b = geometry(uv - vec2(0, radius.y)), t = geometry(uv + vec2(0, radius.y));
  gradient = 0.5 * vec2(energy(r) - energy(l), energy(t) - energy(b));
  vec4 surround = (l + r + b + t) * 0.25;
  halo = energy(surround);
  vec4 c = geometry(uv);
  float lit = energy(c);
  // A ridge test (brighter than its ring) works for both the HDR and the
  // dim UNORM accumulator, where absolute thresholds would not.
  core = clamp((lit - halo) * 5.0, 0.0, 1.0) * smoothstep(0.06, 0.24, lit);
  // Crossing/junction detector: high multi-channel overlap or sharp peak intensity where strokes intersect!
  float crossAB = sqrt(c.r * c.g) + 0.65 * sqrt(c.r * c.a) + 0.55 * sqrt((c.r + c.g) * c.b);
  junction = clamp(crossAB * 1.45 + max(0.0, lit - 0.65) * 1.2, 0.0, 1.5);
  g = mix(c, surround, uMode == 4 ? 0.64 : 0.18);
}
float hash21(ivec2 p) {
  uvec2 q = uvec2(p) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  return float(n >> 8u) * (1.0 / 16777216.0);
}
float valueNoise(vec2 x) {
  vec2 f = fract(x);
  ivec2 i = ivec2(floor(x));
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + ivec2(1,0)), f.x),
             mix(hash21(i + ivec2(0,1)), hash21(i + ivec2(1,1)), f.x), f.y);
}
// Slowly drifting seed field. The orbit is periodic in the host's 40*pi time
// wrap, so the pattern never jumps.
float threads(vec2 gridPos, float scale) {
  vec2 drift = 5.0 * vec2(cos(uTime * 0.2), sin(uTime * 0.4));
  return valueNoise(gridPos * scale + drift);
}
float pointerWeight() {
  if (uActive <= 0.0) return 0.0;
  vec2 d = (uv - uPointer.xy) * max(uCell.x, uCell.y) / uCell;
  float radius = uMode == 4 ? 0.052 : 0.027;
  return uActive * exp(-0.5 * dot(d,d) / (radius * radius));
}

vec2 complexMul(vec2 a, vec2 b) {
  return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

// Let q = z / HEX_RADIUS and m = N/2. The alternating pole products are
// q^m - 1 and q^m + 1, so W = log((q^m - 1)/(q^m + 1)) modulo 2*pi*i.
// This evaluates the exact N-pole sum with one log and one angle per dye cell.
vec2 hexPotential(vec2 p, bool gradient) {
  int m = hexPoleCount(uSymOrder) / 2;
  vec2 q = p / HEX_RADIUS;
  vec2 squared = complexMul(q, q);
  vec2 lower = m == 2 ? q : m == 3 ? squared : complexMul(squared, q);
  vec2 power = complexMul(lower, q);
  float scale = float(m) / HEX_RADIUS;
  vec2 one = vec2(1.0, 0.0);
  float coreSq = 0.000025 * scale * scale;
  if (gradient) {
    // dW/dz = (2*m/HEX_RADIUS)*q^(m-1)/(q^(2*m)-1). For analytic W,
    // grad Re(W) is the conjugate of dW/dz in Cartesian coordinates.
    vec2 den = complexMul(power, power) - one;
    vec2 num = complexMul(lower, vec2(den.x, -den.y));
    return vec2(num.x, -num.y) * (2.0 * scale / max(dot(den, den), coreSq * 4.0));
  }
  vec2 source = power - one;
  vec2 sink = power + one;
  float logRadius = 0.5 * log(max(dot(source, source), coreSq) / max(dot(sink, sink), coreSq));
  float angle = hexAngle(vec2(dot(power, power) - 1.0, 2.0 * power.y));
  return vec2(logRadius, angle);
}

vec2 chromaCurrent(vec2 p) {
  float t = uTime * 0.6;
  float ridge = p.x * 23.0 + 1.8 * sin(p.y * 12.0 - t);
  vec2 current = vec2(-0.46 * cos(p.y * 12.0 - t), 1.0) * (0.65 + 0.5 * cos(ridge));
  for (int k = 0; k < 3; ++k) {
    float i = float(k) - 1.0;
    vec2 centre = vec2(i * 0.15 + 0.055 * sin(t + i * 2.4), i * 0.17);
    vec2 d = (p - centre) * vec2(13.0, 7.5);
    float spin = k == 1 ? -1.0 : 1.0;
    current += spin * vec2(-d.y * 0.60, d.x) * (2.6 * exp(-0.64 * dot(d, d)));
  }
  return current;
}

float jalaseemaPhase(float radius) {
  return radius * 106.0 - uTime * 0.65;
}

float kumkumPlume(vec2 p) {
  return p.x * 91.0 + 2.8 * sin(p.y * 16.0 - uTime * 1.15)
       + 1.3 * cos(p.y * 24.0 + p.x * 16.0 - uTime * 0.70);
}
`;

const INJECT_VEL_FS = SOURCES + `
uniform float uBuoyancy, uInjectVel;

// Deep archetype-specific physics vector field: each geometry family fundamentally alters
// how the Navier-Stokes fluid moves, shears, breathes, and organizes in space!
vec2 archetypeField(vec2 pc, float rad, float theta, vec2 radDir, vec2 angDir, float sym, float t, float arch, float curv, float spin) {
  // 0: Dhyanalinga / Sacred Stillness -> calm 7-chakra concentric horizontal standing waves & slow mirror drift
  if (arch < 0.5) {
    float chakra7 = sin((pc.y + 0.42) * 21.991 - t * 0.45);
    float mirror = cos(rad * 18.0 - t * 0.55) * exp(-rad * 1.4);
    return vec2(angDir.x * 0.32 + radDir.x * 0.24 * mirror, chakra7 * 0.16 + angDir.y * 0.22);
  }
  // 1: Linga Bhairavi / Fierce Shakti -> surging upward 3.5-chakra thermal updrafts & triangular shear plumes
  if (arch < 1.5) {
    float triAngle = cos(3.0 * theta + 1.5708);
    float plume = 0.55 + 0.55 * sin(pc.x * 16.0 + sin(pc.y * 9.0 - t * 1.4) * 1.8);
    float lower35 = smoothstep(0.28, -0.32, pc.y);
    vec2 lift = vec2(-sin(pc.y * 12.0 - t * 1.6) * 0.48 * (0.5 + 0.5 * triAngle), 0.72 + 0.55 * plume * lower35);
    return lift + angDir * (0.34 * triAngle);
  }
  // 2: Temples & Ironwork Architecture -> vertical cathedral drafting columns & vaulted arch circulation
  if (arch < 2.5) {
    float colFreq = max(4.0, floor(sym * 0.5) * 2.0);
    float colWave = cos(pc.x * colFreq * 4.2);
    float vault = sin(rad * 14.0 - t * 0.65);
    return vec2(sin(pc.y * 8.0 + t * 0.4) * 0.26 + radDir.x * vault * 0.22,
                (0.44 * colWave + 0.22) * (1.0 - smoothstep(0.35, 0.62, abs(pc.x))));
  }
  // 3: Infinite Dimensions & Hexeosis Tunnels -> shearing logarithmic N-fold counter-rotating tunnel vortices!
  if (arch < 3.5) {
    float ringBand = sin(log(rad + 0.04) * 9.5 - t * 1.85);
    float shearDir = ringBand >= 0.0 ? 1.0 : -1.0;
    float spoke = cos(sym * theta + log(rad + 0.05) * (2.5 + curv * 2.0) - t * 0.9);
    return angDir * (shearDir * (0.75 + 0.35 * abs(spin)) + 0.30 * spoke)
         + radDir * (0.52 * spoke + 0.28 * sin(t * 0.8 + rad * 12.0));
  }
  // 4: Sacred Flowers & Living Flora -> golden-angle (phyllotaxis) radial blooming curls!
  if (arch < 4.5) {
    float petalCurl = sin(sym * theta - rad * 10.0 + t * 0.55);
    float bloomBreath = 0.42 + 0.38 * sin(t * 0.75 - rad * 7.0);
    return radDir * (bloomBreath * (0.45 + 0.55 * petalCurl))
         + angDir * (0.48 * cos(sym * theta + rad * 8.0 - t * 0.45));
  }
  // 5: Tibetan & Vedantic Deities -> radiant Prabhavali halo circulation + protective center stillness
  float haloRing = exp(-pow((rad - 0.34) * 5.2, 2.0));
  float flameLobe = sin(sym * theta - t * 1.15);
  return angDir * (0.78 * haloRing + 0.24) + radDir * (0.42 * flameLobe * haloRing + 0.16 * sin(pc.y * 10.0 - t));
}

void main() {
  vec4 g; vec2 grad; float halo, core, junction;
  source(g, grad, halo, core, junction);
  float slope = length(grad);
  float edge = min(1.0, 2.8 * slope);
  // Energy rises towards a stroke, so -grad points out into open space.
  vec2 outward = -grad / max(slope, 0.0001);
  vec2 tangent = vec2(-outward.y, outward.x);
  vec2 gridPos = uv / uCell;
  vec2 pc = vec2((uv.x - 0.5) * uAspect, uv.y - 0.5);
  float rad = length(pc);
  float theta = hexAngle(pc);
  vec2 radDir = rad > 0.0001 ? pc / rad : vec2(1.0, 0.0);
  vec2 angDir = vec2(-radDir.y, radDir.x);

  float geoArch  = uGeoState.x;
  float geoMorph = uGeoState.y;
  float geoBreath = uGeoState.z;
  float geoSpin  = uGeoState.w;
  float geoCurv  = uGeoShape.x;
  float geoTors  = uGeoShape.y;
  vec2  camDrag  = uGeoShape.zw;

  // Channel polarity directly from the live 3D projected geometry:
  // Channel A (+1) vs Channel B (-1) create opposing shear jets along interlocking forms!
  float chanTotal = max(g.r + g.g + g.b + g.a, 0.001);
  float polarity = clamp((g.r - g.g) / chanTotal, -1.0, 1.0);
  float coreChannel = g.b / chanTotal;
  float perifChannel = g.a / chanTotal;

  // Symmetry-locked harmonic field matching the active world's N-fold order & torsion.
  float sym = max(uSymOrder, 3.0);
  float symWave = sin(sym * theta + geoTors * rad * 2.4 + uTime * (0.55 + 0.25 * abs(geoSpin)));
  float radWave = cos(rad * (15.0 + 0.75 * sym) - uTime * (0.95 + 0.4 * geoMorph));
  float harmonic = symWave * radWave;
  float spin = uMode == 3 ? 2.1 : uMode == 1 ? 1.5 : uMode == 4 ? 0.85 : 1.1;
  float peel = uMode == 3 ? 1.35 : uMode == 1 ? 1.1 : uMode == 2 ? 0.95 : uMode == 5 ? 0.75 : 0.55;

  // Existing flow reacts physically to geometry: deflects off strokes, slips along tangents,
  // and sheds live vortices whenever strokes intersect or morph!
  vec2 v = vel(cell());
  float density = (uMode < 6 || uBuoyancy != 0.0) ? filtered(uOther, uv).a * DYE_RANGE : 0.0;
  float wall = clamp(edge * 0.94 + halo * 0.64, 0.0, 1.0);
  if (wall > 0.02 && slope > 0.001) {
    float vn = dot(v, outward);
    float vt = dot(v, tangent);
    if (vn < 0.0) {
      v -= outward * vn * (1.60 * wall);
      float slipSign = vt >= 0.0 ? 1.0 : -1.0;
      v += tangent * slipSign * abs(vn) * (0.78 * wall);
    }
    // Live junction vortex eddies + Karman shedding right at geometry crossing nodes!
    float vortexDir = polarity >= 0.0 ? 1.0 : -1.0;
    v += tangent * (vortexDir * (0.36 + 0.65 * junction) * edge) * uDt * 60.0;
    v += outward * ((vt * symWave * 0.32 + geoBreath * 0.55 + geoMorph * 0.72) * edge) * uDt * 60.0;
  }

  // Geometry-coupled tangential jet streams: Channel A & B drive counter-flowing streams,
  // Core (S) breathes radially, Periphery (P) circulates around the outer sanctum!
  float tangSign = mix(1.0, polarity >= 0.0 ? 1.0 : -1.0, 0.72) * (geoSpin >= 0.0 ? 1.0 : -1.0);
  vec2 impulse = tangent * slope * (2.9 * tangSign + spin * 2.1 * harmonic + geoMorph * 2.8);
  if (edge > 0.0) {
    float filament = 0.62 * harmonic + 0.28 * (threads(gridPos, 0.085) - 0.46) + 0.35 * geoBreath;
    float pushMag = peel * (2.15 * filament + 1.45 * coreChannel * geoBreath + 1.25 * geoMorph);
    impulse += outward * edge * pushMag;
    impulse += angDir * (perifChannel * edge * 1.45 * (0.6 + 0.4 * sin(uTime * 0.5)));
  }

  // Archetype-specific deep flow field so EVERY geometry family moves fluid in its own physical essence!
  vec2 archVec = archetypeField(pc, rad, theta, radDir, angDir, sym, uTime, geoArch, geoCurv, geoSpin);
  vec2 coriolis = angDir * (geoSpin * 0.42 * smoothstep(0.04, 0.55, rad))
                + camDrag * (1.85 * (0.35 + 0.65 * wall));

  if (uMode >= 6) {
    vec2 shortP = pc * max(1.0, 1.0 / uAspect);
    vec2 current;
    if (uMode == 6) {
      float support = 1.0 - smoothstep(-0.050, 0.008, hexBoundary(shortP));
      current = vec2(0.0);
      if (support > 0.0) {
        vec2 gradReal = hexPotential(shortP, true);
        vec2 gradImag = vec2(-gradReal.y, gradReal.x);
        current = gradReal + (HEX_CURL + geoCurv * 0.25) * gradImag + archVec * 0.32;
        current *= 3.4 * support / (7.5 + length(current));
      }
    } else if (uMode == 7) {
      current = (chromaCurrent(shortP) + archVec * 0.42) * (1.0 - smoothstep(0.30, 0.54, length(shortP)));
    } else if (uMode == 8) {
      float radius = length(shortP);
      current = (0.18 * cos(jalaseemaPhase(radius)) * radDir + 0.16 * angDir + archVec * 0.28)
              * smoothstep(0.011, 0.12, radius) * (1.0 - smoothstep(0.34, 0.63, radius));
    } else {
      float wave = kumkumPlume(shortP);
      float curl = cos(shortP.y * 16.0 - uTime * 1.15);
      current = (vec2(-0.54 * curl, 0.62 + 0.45 * cos(wave)) + archVec * 0.42) * (0.29 + density * 0.52)
              * (1.0 - smoothstep(0.22, 0.52, abs(shortP.x)));
    }
    current.x *= uCell.y / (uCell.x * uAspect);
    current -= outward * min(dot(current, outward), 0.0) * wall;
    impulse = impulse * 0.56 + (current - v) * (0.58 * (1.0 - core)) + coriolis * 0.45;
  } else {
    float ringEnv = smoothstep(0.03, 0.15, rad) * (1.0 - smoothstep(0.52, 0.84, rad));
    vec2 chlaDir = radDir * (sin(sym * theta - uTime * 0.45) * sin(rad * 22.0 - uTime * 0.9))
                 + angDir * (cos(sym * theta + uTime * 0.45) * cos(rad * 16.0 - uTime * 0.65));
    vec2 coupledField = mix(chlaDir * 0.55, archVec * 1.15, 0.68);
    impulse += (coupledField * (0.34 + 0.56 * density + 0.45 * halo) + coriolis) * ringEnv * (1.0 - 0.65 * core);
  }
  impulse *= 1.0 - 0.72 * core;
  impulse += pointerWeight() * clamp(uPointer.zw / uCell, -8.0, 8.0);

  vec2 force = impulse * uInjectVel * uStrength;
  force.y += uBuoyancy * density * (geoArch > 0.5 && geoArch < 1.5 ? 0.82 : 0.52);
  v *= exp(-uDt * 7.2 * core);
  result = velocityOut(v + uDt * 60.0 * force);
}`;

const INJECT_DYE_FS = SOURCES + `
uniform vec3 uA, uB, uS, uP;
void main() {
  vec2 pc = vec2((uv.x - 0.5) * uAspect, uv.y - 0.5);
  vec2 shortP = pc * max(1.0, 1.0 / uAspect);
  float poolBoundary = 0.0;
  if (uMode == 6) {
    poolBoundary = hexBoundary(shortP);
    if (poolBoundary >= 0.001) {
      result = vec4(0.0);
      return;
    }
  }
  vec4 g; vec2 grad; float halo, core, junction;
  source(g, grad, halo, core, junction);
  float w = pointerWeight();
  float edge = min(1.0, 2.8 * length(grad));
  // Dye is born on the flanks of a stroke, never on its centre, so the flow
  // curls away from the lines into the dark space between them.
  float rim = edge * (1.0 - 0.9 * core);
  float rad = length(pc);

  vec4 dye = fetchCell(uField, cell()) * DYE_RANGE;
  if (uMode == 8 || uMode == 9) {
    float deposit;
    vec3 pigment;
    if (uMode == 8) {
      float radius = length(shortP);
      float ripple = smoothstep(0.52, 0.98, cos(jalaseemaPhase(radius)));
      float pool = smoothstep(0.035, 0.13, radius) * (1.0 - smoothstep(0.32, 0.60, radius));
      vec2 petalGrid = shortP * 19.0 + vec2(sin(uTime * 0.25), cos(uTime * 0.15)) * 0.19;
      float seed = hash21(ivec2(floor(petalGrid)));
      vec2 leaf = fract(petalGrid) - vec2(0.30 + seed * 0.42, 0.45);
      leaf.y += leaf.x * (seed - 0.5);
      float petal = (1.0 - smoothstep(0.48, 1.0, length(leaf * vec2(6.6, 14.0)))) * step(0.83, seed);
      pigment = mix(vec3(0.69, 0.38, 0.12), vec3(0.75, 0.009, 0.18), petal);
      deposit = pool * (ripple * 0.25 + 0.13 * petal) + rim * (0.30 + 0.43 * ripple) + w * 0.50;
    } else {
      float band = cos(kumkumPlume(shortP));
      float wisp = smoothstep(-0.22, 0.84, band);
      float base = exp(-14.0 * abs(shortP.y + 0.24)) * (1.0 - smoothstep(0.075, 0.43, abs(shortP.x)));
      float heat = smoothstep(0.14, 0.94, 0.55 * wisp + 0.91 * rim + 0.45 * w);
      pigment = mix(vec3(0.71, 0.009, 0.048), vec3(1.0, 0.53, 0.045), heat);
      deposit = (base * 0.40 + rim * 1.16) * (0.23 + 0.77 * wisp) + w;
    }
    float openSpace = 1.0 - 0.88 * core;
    dye *= exp(-uDt * 7.0 * core);
    float headroom = max(0.0, 1.0 - dye.a * 0.68);
    result = dyeOut(dye + uDt * 3.2 * uStrength * headroom * deposit * openSpace * vec4(pigment, 1.0), 127);
    return;
  }
  if (uMode == 6 || uMode == 7) {
    float radius = length(shortP);
    float deposit;
    vec3 pigment;
    if (uMode == 6) {
      vec2 potential = hexPotential(shortP, false);
      // Im(W) - HEX_CURL*Re(W) is constant along the imposed current.
      // Whole turns in Im(W) leave the 24 lanes, six colors and packet phase continuous.
      float lane = (potential.y - HEX_CURL * potential.x) * (24.0 / HEX_TAU);
      float ridge = 1.0 - smoothstep(0.045, 0.19, abs(fract(lane + 0.5) - 0.5));
      float band = floor(lane + 0.5);
      float pixel = hash21(cell());
      float packet = fract(2.7 * potential.x + potential.y / HEX_TAU - uTime * 1.27323954
                           + band / 6.0 + pixel * 0.12);
      float dash = 1.0 - smoothstep(0.38, 0.61, packet);
      float poleEye = smoothstep(0.011, 0.023, hexPoleDistance(shortP, uSymOrder));
      float inside = 1.0 - smoothstep(-0.016, 0.001, poolBoundary);
      float saddle = cos(hexAngle(shortP) * (0.5 * float(hexPoleCount(uSymOrder))) + radius * 9.0);
      float centre = 1.0 - smoothstep(0.020, 0.086, radius);
      ridge *= mix(1.0, smoothstep(0.13, 0.71, abs(saddle)), centre);
      pigment = mix(hexPrimary(band), vec3(1.0, 0.92, 0.02), centre);
      pigment = mix(pigment, vec3(1.0), centre * smoothstep(0.32, 0.82, saddle));
      deposit = inside * poleEye * (ridge * mix(dash, 0.90, centre) * (0.52 + 0.28 * pixel) + rim * 0.28 + w);
      dye *= poleEye * inside;
    } else {
      float wave = shortP.x * 103.0 + 2.6 * sin(shortP.y * 16.0 - uTime * 0.8)
                 + 0.9 * cos(shortP.y * 32.0 + shortP.x * 15.0 + uTime * 0.4);
      float reed = smoothstep(0.19, 0.82, cos(wave));
      float wake = (1.0 - smoothstep(0.26, 0.48, radius)) * smoothstep(0.03, 0.17, radius);
      deposit = (0.31 * reed * wake + 0.82 * rim * (0.27 + 0.73 * reed) + w) * (1.0 - 0.75 * core);
      pigment = vec3(0.65 + reed * 0.35);
    }
    dye *= exp(-uDt * 8.0 * core);
    float headroom = max(0.0, 1.0 - dye.a * 0.68);
    result = dyeOut(dye + uDt * 3.2 * uStrength * headroom * deposit * vec4(pigment, 1.0), 127);
    return;
  }
  float theta = hexAngle(pc);
  float sym = max(uSymOrder, 3.0);
  float symHarm = 0.5 + 0.5 * cos(sym * theta - uTime * 0.4);
  vec2 vLocal = unpackSigned(filtered(uOther, uv), VEL);
  float speed = length(vLocal);

  // Geometric analog echoes: where fluid wakes flow outward from the center, imprint two
  // fluid-warped, concentric harmonic echoes of the actual central geometry (uAccum).
  vec4 echoG = vec4(0.0);
  float echoAmt = 0.0;
  float wake = smoothstep(0.012, 0.20, dye.a + speed * 0.30) * smoothstep(0.06, 0.20, rad) * (1.0 - core);
  if (uHasAccum && wake > 0.01) {
    vec2 rel = uv - 0.5;
    vec2 flowBend = vLocal * uCell * 5.2;
    float s1 = 0.78 + 0.04 * sin(uTime * 0.4);
    float s2 = 0.58 + 0.03 * cos(uTime * 0.4);
    vec2 uv1 = 0.5 + rel * s1 - flowBend;
    vec2 uv2 = 0.5 + rel * s2 - flowBend * 1.45;
    float e1 = 0.0;
    float e2 = 0.0;
    if (uv1.x > 0.02 && uv1.x < 0.98 && uv1.y > 0.02 && uv1.y < 0.98) {
      vec4 g1 = geometry(uv1);
      e1 = smoothstep(0.10, 0.48, energy(g1));
      echoG += g1 * e1;
    }
    if (uv2.x > 0.02 && uv2.x < 0.98 && uv2.y > 0.02 && uv2.y < 0.98) {
      vec4 g2 = geometry(uv2);
      e2 = smoothstep(0.12, 0.52, energy(g2)) * 0.72;
      echoG += g2 * e2;
    }
    float nodal = 0.42 + 0.58 * pow(0.5 + 0.5 * cos(rad * 26.0 - uTime * 1.2 + sym * theta * 0.5), 2.0);
    echoAmt = clamp(e1 + e2, 0.0, 1.15) * wake * nodal * 0.62;
  }

  float deposit = 0.0;
  vec3 pigment = vec3(0.0);
  if (rim > 0.0 || echoAmt > 0.0 || w > 0.0 || (uMode == 4 && halo > 0.0)) {
    vec4 srcG = g + echoG * 1.35;
    pigment = (srcG.r*uA + srcG.g*uB + srcG.b*uS + srcG.a*uP + w*uP)
            / max(dot(srcG, vec4(1)) + w, 0.0001);
    vec2 gridPos = uv / uCell;
    // Blend geometric N-fold angular ribs with fine organic threads so trails look analog & structured.
    float seed = mix(threads(gridPos, 0.13), symHarm, 0.46);
    deposit = rim * 0.62;
    if (uMode == 1) {
      float wisp = smoothstep(0.44, 0.80, seed);
      pigment = mix(pigment, mix(vec3(0.62,0.55,0.46), vec3(0.95,0.90,0.82), wisp), 0.56);
      deposit = rim * (0.12 + 0.88 * wisp) * 0.78;
    } else if (uMode == 2) {
      float fine = threads(gridPos * 2.2 + 17.0, 0.13);
      float thread = smoothstep(0.50, 0.76, seed) * (0.55 + 0.45 * fine);
      pigment = pigment * (0.58 + 0.55 * edge) + 0.05;
      deposit = rim * rim * (0.10 + 0.90 * thread) * 1.28;
    } else if (uMode == 3) {
      float fine = threads(gridPos * 2.2 + 17.0, 0.13);
      float arc = smoothstep(0.54, 0.78, seed) * smoothstep(0.32, 0.74, fine);
      pigment = mix(pigment, vec3(1.0,0.38,0.16), 0.34) + arc * vec3(0.20,0.16,0.42);
      deposit = rim * (0.08 + 0.92 * arc) * 1.12;
    } else if (uMode == 4) {
      pigment = 0.62 * pigment + 0.38 * sqrt(pigment);
      deposit = (0.20 * halo * (1.0 - core) + 0.32 * rim) * (0.55 + 0.45 * seed);
    } else if (uMode == 5) {
      float vein = smoothstep(0.46, 0.74, seed);
      pigment = mix(pigment, vec3(1.0,0.68,0.24), 0.58) * (0.72 + 0.58 * edge);
      deposit = rim * (0.12 + 0.88 * vein);
    }
    deposit += echoAmt + w;
  }
  float clearCore = uMode == 4 ? 0.5 : 1.0;
  // A stroke centre sheds the dye that drifts across it: the lines stay readable through the flow.
  dye *= exp(-uDt * 3.8 * clearCore * core);
  float headroom = clamp(1.0 - dye.a * 0.68, 0.0, 1.0);
  dye += uDt * 2.25 * uStrength * headroom * deposit * vec4(pigment, 1.0);
  result = dyeOut(dye, 127);
}`;

const DIRECTIONS = 'const ivec2 X = ivec2(1,0), Y = ivec2(0,1);\n';
const CURL_FS = DIRECTIONS + `
void main() {
  ivec2 p = cell();
  vec2 c = vel(p);
  float omega = (vel(p+X).y - c.y) - (vel(p+Y).x - c.x);
  result = packSigned(vec2(omega, 0), CURL);
}`;
const VORTICITY_FS = DIRECTIONS + `
uniform float uVorticity;
void main() {
  ivec2 p = cell();
  vec2 n = vec2(abs(scalar(uOther,p+X,CURL)) - abs(scalar(uOther,p-X,CURL)),
                abs(scalar(uOther,p+Y,CURL)) - abs(scalar(uOther,p-Y,CURL)));
  n /= max(length(n), 0.0001);
  vec2 force = vec2(n.y, -n.x) * scalar(uOther,p,CURL);
  result = velocityOut(vel(p) + uDt * uVorticity * force);
}`;
const DIV_FS = DIRECTIONS + `
void main() {
  ivec2 p = cell();
  vec2 c = vel(p);
  float div = c.x - (p.x > 0 ? vel(p-X).x : 0.0)
            + c.y - (p.y > 0 ? vel(p-Y).y : 0.0);
  result = packSigned(vec2(div, 0), DIV);
}`;
const PRESSURE_FS = DIRECTIONS + `
// uCarry scales the previous pressure. The first sweep of a frame uses 0.8 to damp the
// warm start, a cold start reads no pressure, and later sweeps use 1.
uniform float uCarry;
void main() {
  // NEAREST and CLAMP_TO_EDGE impose zero normal pressure gradient at walls.
  float sum = 0.0;
  if (uCarry > 0.0) {
    sum = unpackSigned(textureOffset(uField,uv,-X),PRESSURE).x
        + unpackSigned(textureOffset(uField,uv, X),PRESSURE).x
        + unpackSigned(textureOffset(uField,uv,-Y),PRESSURE).x
        + unpackSigned(textureOffset(uField,uv, Y),PRESSURE).x;
  }
  float divergence = unpackSigned(texelFetch(uOther,cell(),0),DIV).x;
  result = packSigned(vec2(0.25 * (uCarry * sum - divergence), 0), PRESSURE);
}`;
const GRAD_SUB_FS = DIRECTIONS + `
void main() {
  ivec2 p = cell();
  float c = scalar(uOther,p,PRESSURE);
  vec2 grad = vec2(scalar(uOther,p+X,PRESSURE), scalar(uOther,p+Y,PRESSURE)) - c;
  result = velocityOut(vel(p) - grad);
}`;
const ADVECT_FS = HEXAPOOL_GLSL + `
uniform float uRetention;
uniform bool uVelocity;
uniform float uSymOrder, uAspect, uTime;
vec2 flow(vec2 pos) { return unpackSigned(filtered(uOther, pos), VEL); }
// left and right are the two middle texels of the row, fetched by the caller.
vec4 dyeRow(ivec4 x, int y, vec4 w, vec4 left, vec4 right) {
  vec4 sum = w.x * texelFetch(uField, ivec2(x.x, y), 0);
  sum += w.y * left;
  sum += w.z * right;
  sum += w.w * texelFetch(uField, ivec2(x.w, y), 0);
  return sum;
}
vec4 dyeRowOuter(ivec4 x, int y, vec4 w) {
  return dyeRow(x, y, w, texelFetch(uField, ivec2(x.y, y), 0), texelFetch(uField, ivec2(x.z, y), 0));
}
// Catmull-Rom resampling keeps filaments thin where bilinear tracing would
// blur them a little every frame. Clamping to the four nearest texels stops
// ringing and negative dye. Works on raw texels, so byte fields need no decode.
vec4 sharpDye(vec2 pos) {
  ivec2 size = textureSize(uField, 0);
  vec2 q = pos * vec2(size) - 0.5;
  vec2 base = floor(q);
  ivec2 p = ivec2(base);
  vec2 f = q - base, f2 = f * f, f3 = f2 * f;
  vec2 w0 = -0.5*f3 + f2 - 0.5*f;
  vec2 w1 = 1.5*f3 - 2.5*f2 + 1.0;
  vec2 w2 = -1.5*f3 + 2.0*f2 + 0.5*f;
  vec2 w3 = 0.5*f3 - 0.5*f2;
  vec4 wx = vec4(w0.x, w1.x, w2.x, w3.x), wy = vec4(w0.y, w1.y, w2.y, w3.y);
  // Clamp each axis once and reuse the exact central samples for the limiter.
  const ivec4 offsets = ivec4(-1, 0, 1, 2);
  ivec4 x = clamp(p.x + offsets, 0, size.x - 1);
  ivec4 y = clamp(p.y + offsets, 0, size.y - 1);
  vec4 a = texelFetch(uField, ivec2(x.y, y.y), 0);
  vec4 b = texelFetch(uField, ivec2(x.z, y.y), 0);
  vec4 c = texelFetch(uField, ivec2(x.y, y.z), 0);
  vec4 d = texelFetch(uField, ivec2(x.z, y.z), 0);
  vec4 lo = min(min(a, b), min(c, d));
  vec4 hi = max(max(a, b), max(c, d));
  // Dye is never negative, so an empty central cell clamps the result to zero whatever
  // the outer twelve texels hold: skip them.
  if (max(max(hi.r, hi.g), max(hi.b, hi.a)) <= 0.0) return vec4(0.0);
  vec4 sum = wy.x * dyeRowOuter(x, y.x, wx);
  sum += wy.y * dyeRow(x, y.y, wx, a, b);
  sum += wy.z * dyeRow(x, y.z, wx, c, d);
  sum += wy.w * dyeRowOuter(x, y.w, wx);
  return clamp(sum, lo, hi);
}
void main() {
  vec2 back = uDt * 60.0 * uCell;
  vec2 hx = vec2(0.5*uCell.x, 0), hy = vec2(0, 0.5*uCell.y);
  if (uVelocity) {
    vec2 v = vel(cell());
    // Trace each component from its own face with collocated cross velocity.
    vec2 vx = vec2(v.x, flow(uv + hx - hy).y);
    vec2 vy = vec2(flow(uv + hy - hx).x, v.y);
    vec2 adv = vec2(flow(uv - back*vx).x, flow(uv - back*vy).y);
    result = velocityOut(adv * uRetention);
  } else {
    vec2 v = vec2(flow(uv-hx).x, flow(uv-hy).y);
    vec4 dye = sharpDye(uv - back*v) * DYE_RANGE;
    if (max(max(dye.r, dye.g), max(dye.b, dye.a)) <= 0.0) {
      result = vec4(0.0);
      return;
    }
    vec2 wall = min(uv, 1.0 - uv) / uCell;
    float edgeLoss = exp(-uDt * 4.0 * (1.0 - smoothstep(0.0, 4.0, min(wall.x,wall.y))));
    // Subtle Faraday/Chladni nodal retention lets drifting dye crystallize into
    // lingering geometric analog rings matching the central yantra's symmetry.
    vec2 pc = vec2((uv.x - 0.5) * uAspect, uv.y - 0.5);
    float rad = length(pc);
    float theta = hexAngle(pc);
    float sym = max(uSymOrder, 3.0);
    float nodal = cos(sym * theta + rad * 18.0 - uTime * 0.8) * cos(rad * 15.0 + uTime * 0.4);
    float nodalRet = clamp(uRetention * (1.0 + nodal * 0.0085 * uDt * 60.0), 0.0, 1.0);
    result = dyeOut(dye * (edgeLoss * nodalRet), 0);
  }
}`;

const bounded = (x, fallback, low, high) =>
  Math.min(high, Math.max(low, Number.isFinite(x) ? x : fallback));
const EMPTY_STEP_OPTIONS = {};

function shader(gl, type, source, name) {
  const obj = gl.createShader(type);
  if (!obj) throw new Error('Fluid shader allocation failed: ' + name);
  gl.shaderSource(obj, source);
  gl.compileShader(obj);
  if (!gl.getShaderParameter(obj, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(obj);
    gl.deleteShader(obj);
    throw new Error(name + ': ' + log);
  }
  return obj;
}

function program(gl, vertex, source, name) {
  const frag = shader(gl, gl.FRAGMENT_SHADER, source, name);
  const obj = gl.createProgram();
  try {
    if (!obj) throw new Error('Fluid program allocation failed');
    gl.attachShader(obj, vertex);
    gl.attachShader(obj, frag);
    gl.linkProgram(obj);
    if (!gl.getProgramParameter(obj, gl.LINK_STATUS)) {
      throw new Error(name + ': ' + gl.getProgramInfoLog(obj));
    }
    gl.useProgram(obj);
    const uniforms = Object.create(null);
    const count = gl.getProgramParameter(obj, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const { name: key } = gl.getActiveUniform(obj, i);
      uniforms[key] = gl.getUniformLocation(obj, key);
    }
    for (const [key, unit] of [['uField', 0], ['uOther', 1], ['uAccum', 2]]) {
      if (uniforms[key]) gl.uniform1i(uniforms[key], unit);
    }
    return { obj, uniforms };
  } catch (error) {
    gl.deleteProgram(obj);
    throw error;
  } finally {
    gl.deleteShader(frag);
  }
}

// RGB is dye radiance, A is density. With RGBA8, multiply the sample by 4.
// In RGBA16F velocity.rg is signed. For RGBA8 the exact velocity decoder
// is unpackSigned(sample, 8.0) above. Both getters return borrowed textures.
export function maakFluidSim(gl, { useFloat = true, maxTextureSize, restoreState = true } = {}) {
  const extFloat = gl.getExtension('EXT_color_buffer_float');
  let floatFields = Boolean(useFloat && extFloat);
  const limit = maxTextureSize ?? gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const vao = gl.createVertexArray();
  if (!vao) throw new Error('Fluid VAO allocation failed');
  const passes = {};
  const retired = new WeakSet();
  const black = new Float32Array(4);
  const biasedZero = new Float32Array([128/255, 128/255, 0, 0]);
  const caps = [gl.BLEND, gl.DEPTH_TEST, gl.STENCIL_TEST, gl.SCISSOR_TEST,
    gl.CULL_FACE, gl.RASTERIZER_DISCARD, gl.DITHER, gl.SAMPLE_COVERAGE,
    gl.SAMPLE_ALPHA_TO_COVERAGE];
  let width = gl.drawingBufferWidth || 1, height = gl.drawingBufferHeight || 1;
  let scale = 1, fields = null, frame = 0, live = false, destroyed = false;
  let previousDyeMode = 0;

  // Only draw FBO bindings change. Read FBO bindings stay with the caller.
  function isolated(action, endOnCanvas = false) {
    const fbo = endOnCanvas ? null : gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM);
    const previousVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const viewport = gl.getParameter(gl.VIEWPORT);
    const mask = gl.getParameter(gl.COLOR_WRITEMASK);
    const active = gl.getParameter(gl.ACTIVE_TEXTURE);
    const enabled = caps.filter(cap => gl.isEnabled(cap));
    const textures = [], samplers = [];
    for (let i = 0; i < 3; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      textures.push(gl.getParameter(gl.TEXTURE_BINDING_2D));
      samplers.push(gl.getParameter(gl.SAMPLER_BINDING));
      gl.bindSampler(i, null);
    }
    try {
      for (const cap of enabled) gl.disable(cap);
      gl.colorMask(true, true, true, true);
      gl.bindVertexArray(vao);
      return action();
    } finally {
      for (let i = 0; i < 3; i++) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, retired.has(textures[i]) ? null : textures[i]);
        gl.bindSampler(i, samplers[i]);
      }
      gl.activeTexture(active);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo);
      gl.viewport(...viewport);
      gl.colorMask(...mask);
      for (const cap of enabled) gl.enable(cap);
      gl.bindVertexArray(previousVao);
      gl.useProgram(previousProgram);
    }
  }

  function prepareStep() {
    for (let i = 0; i < caps.length; i++) gl.disable(caps[i]);
    for (let i = 0; i < 3; i++) gl.bindSampler(i, null);
    gl.colorMask(true, true, true, true);
    gl.bindVertexArray(vao);
  }

  function target(w, h, canFilter) {
    const tex = gl.createTexture(), fbo = gl.createFramebuffer();
    try {
      if (!tex || !fbo) throw new Error('Fluid field allocation failed');
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      // Only dye and velocity need filtered vector fields. Pressure, curl and
      // divergence use one half-float channel, or the existing RGBA8 packing.
      const format = floatFields ? (canFilter ? gl.RGBA16F : gl.R16F) : gl.RGBA8;
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
      // WebGL2 supports linear filtering on RGBA16F.
      const filter = canFilter ? gl.LINEAR : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('Incomplete fluid framebuffer (' + w + ' x ' + h + ')');
      }
      return { w, h, tex, fbo };
    } catch (error) {
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fbo);
      throw error;
    }
  }

  function dispose(list) {
    for (const t of list) {
      retired.add(t.tex);
      gl.deleteFramebuffer(t.fbo);
      gl.deleteTexture(t.tex);
    }
  }

  function clearFields(f) {
    for (const t of f.all) {
      const signed = t !== f.dye.read && t !== f.dye.write;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fbo);
      gl.clearBufferfv(gl.COLOR, 0, signed && !floatFields ? biasedZero : black);
    }
    frame = 0;
    live = false;
  }

  function rebuild(w, h, s, restoreState = false) {
    // Fit both grids to the display aspect and bound total GPU fill-rate on HiDPI/ultrawide screens.
    const short = Math.min(w, h), long = Math.max(w, h);
    const simRatio = Math.min(bounded(208*s, 208, 144, 288)/short, Math.min(448,limit)/long, 0.45);
    const dyeRatio = Math.min(2*simRatio, Math.min(576,limit)/long);
    const size = (n, ratio) => Math.max(1, Math.round(n*ratio));
    const sw = size(w,simRatio), sh = size(h,simRatio);
    const dw = size(w,dyeRatio), dh = size(h,dyeRatio);
    if (fields && fields.velocity.read.w === sw && fields.velocity.read.h === sh &&
        fields.dye.read.w === dw && fields.dye.read.h === dh) return;
    if (restoreState) isolated(() => allocateFields(sw, sh, dw, dh));
    else {
      prepareStep();
      allocateFields(sw, sh, dw, dh);
    }
  }

  function allocateFields(sw, sh, dw, dh) {
    const all = [];
    function make(tw, th, filter) {
      const t = target(tw, th, filter);
      all.push(t);
      return t;
    }
    function pair(tw, th, filter) {
      return { read: make(tw, th, filter), write: make(tw, th, filter) };
    }
    try {
      const next = {
        velocity: pair(sw,sh,true), dye: pair(dw,dh,true), pressure: pair(sw,sh,false),
        curl: make(sw,sh,false), div: make(sw,sh,false), all,
      };
      clearFields(next);
      if (fields) dispose(fields.all);
      fields = next;
    } catch (error) {
      dispose(all);
      throw error;
    }
  }

  function destroy() {
    if (destroyed) return;
    if (fields) dispose(fields.all);
    fields = null;
    for (const pass of Object.values(passes)) gl.deleteProgram(pass.obj);
    gl.deleteVertexArray(vao);
    destroyed = true;
  }

  function initialize() {
    try {
      rebuild(width, height, scale);
    } catch (error) {
      if (!floatFields || gl.isContextLost()) throw error;
      floatFields = false;
      rebuild(width, height, scale);
    }
    let header = '#version 300 es\n';
    if (!floatFields) header += '#define BYTE_FIELDS\n';
    const vertex = shader(gl, gl.VERTEX_SHADER, FULL_VS, 'Fluid triangle');
    try {
      const fragments = {
        injectVelocity: INJECT_VEL_FS, injectDye: INJECT_DYE_FS, curl: CURL_FS,
        confine: VORTICITY_FS, div: DIV_FS, pressure: PRESSURE_FS,
        project: GRAD_SUB_FS, advect: ADVECT_FS,
      };
      for (const [name, fragment] of Object.entries(fragments)) {
        passes[name] = program(gl, vertex, header + COMMON + fragment, name);
      }
    } finally {
      gl.deleteShader(vertex);
    }
  }

  try {
    if (restoreState) isolated(initialize);
    else initialize();
  } catch (error) {
    destroy();
    throw error;
  }

  function resize(canvasW, canvasH) {
    if (destroyed || gl.isContextLost()) return;
    const w = Math.round(bounded(canvasW, width, 1, 1e7));
    const h = Math.round(bounded(canvasH, height, 1, 1e7));
    if (w === width && h === height) return;
    rebuild(w, h, scale, restoreState);
    width = w;
    height = h;
  }

  function reset() {
    if (live && !destroyed && !gl.isContextLost()) isolated(() => clearFields(fields));
  }

  function select(pass) {
    gl.useProgram(pass.obj);
    return pass.uniforms;
  }
  let boundUnit, viewportW, viewportH;
  function bind(unit, texture) {
    if (unit !== boundUnit) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      boundUnit = unit;
    }
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }
  function draw(dst) {
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst.fbo);
    if (dst.w !== viewportW || dst.h !== viewportH) {
      gl.viewport(0, 0, dst.w, dst.h);
      viewportW = dst.w;
      viewportH = dst.h;
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function update(pair) {
    bind(0, pair.read.tex);
    draw(pair.write);
    const old = pair.read;
    pair.read = pair.write;
    pair.write = old;
  }
  function color(loc, value, fallback) {
    gl.uniform3f(loc, bounded(value?.[0], fallback[0], 0, 4),
      bounded(value?.[1], fallback[1], 0, 4), bounded(value?.[2], fallback[2], 0, 4));
  }
  const amber = [0.60, 0.28, 0.08], blue = [0.16, 0.44, 0.62], gold = [0.55, 0.46, 0.28];

  function step(options = EMPTY_STEP_OPTIONS) {
    if (destroyed || gl.isContextLost()) return;
    const preset = Object.hasOwn(FLUID_PRESETS, options.presetId)
      ? FLUID_PRESETS[options.presetId] : FLUID_PRESETS.uit;
    // The caller owns the context on this path and rebinds its next draw state.
    if (options.restoreState === false) {
      if (preset.enabled || live) prepareStep();
      if (preset.enabled) advance(options, preset);
      else if (live) clearFields(fields);
      return;
    }
    if (preset.enabled) isolated(() => advance(options, preset), true);
    else if (live) isolated(() => clearFields(fields), true);
    else gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  }

  function inject(pass, options, mode, time, symOrder, aspect, cx, cy, dt, strength) {
    const u = select(pass);
    const pointer = options.pointer;
    const active = pointer?.active && Number.isFinite(pointer.x) && Number.isFinite(pointer.y);
    gl.uniform1f(u.uTime ?? null, time);
    gl.uniform1f(u.uSymOrder ?? null, symOrder);
    gl.uniform1f(u.uAspect ?? null, aspect);
    gl.uniform1i(u.uHasAccum, options.accumTex ? 1 : 0);
    gl.uniform2f(u.uCell, cx, cy);
    gl.uniform1i(u.uMode, mode);
    gl.uniform1f(u.uDt, dt);
    gl.uniform1f(u.uStrength, strength);
    gl.uniform1f(u.uActive, active ? 1 : 0);
    gl.uniform4f(u.uPointer, bounded(pointer?.x, 0, 0, 1), bounded(pointer?.y, 0, 0, 1),
      bounded(pointer?.dx, 0, -1, 1), bounded(pointer?.dy, 0, -1, 1));
    if (u.uGeoState) {
      const gs = options.geoState;
      gl.uniform4f(u.uGeoState,
        bounded(gs?.archetype, 0, 0, 5),
        bounded(gs?.morphRate, 0, 0, 1.5),
        bounded(gs?.breath, 0, -1.5, 1.5),
        bounded(gs?.spin, 0.4, -3, 3));
    }
    if (u.uGeoShape) {
      const sh = options.geoShape;
      gl.uniform4f(u.uGeoShape,
        bounded(sh?.curvature, 0, -1.5, 1.5),
        bounded(sh?.torsion, 0, -3, 3),
        bounded(sh?.camDragX, 0, -2, 2),
        bounded(sh?.camDragY, 0, -2, 2));
    }
    return u;
  }

  function advance(options, preset) {
    const nextScale = bounded(options.simScale, scale, 0.75, 1.5);
    if (nextScale !== scale) {
      rebuild(width, height, nextScale);
      scale = nextScale;
    }
    if (live && preset.dyeMode !== previousDyeMode && Math.max(preset.dyeMode, previousDyeMode) >= 6) {
      clearFields(fields);
    }
    previousDyeMode = preset.dyeMode;
    boundUnit = viewportW = viewportH = -1;
    const { velocity, dye, curl, div, pressure } = fields;
    const warmPressure = live;
    live = true;
    const cx = 1/velocity.read.w, cy = 1/velocity.read.h;
    const dt = bounded(options.dt, 1/60, 0.001, 0.033);
    const strength = bounded(options.strength, preset.strength, 0, 4);
    const accum = options.accumTex;
    // Keep every active sampler complete even in the pointer-only path.
    bind(2, accum || div.tex);
    // Every harmonic and the hex packet phase repeat across this wrap.
    const time = bounded(options.time, 0, -1e8, 1e8) % (40*Math.PI);
    const symOrder = bounded(options.symOrder, 8, 2, 32);
    const aspect = bounded(options.aspect, width / Math.max(height, 1), 1e-7, 1e7);
    let u = inject(passes.injectVelocity, options, preset.dyeMode, time, symOrder, aspect, cx, cy, dt, strength);
    gl.uniform1f(u.uBuoyancy, bounded(options.buoyancy, preset.buoyancy, -4, 4));
    gl.uniform1f(u.uInjectVel, bounded(options.injectVel, preset.injectVel, 0, 4));
    bind(1, dye.read.tex);
    update(velocity);
    u = inject(passes.injectDye, options, preset.dyeMode, time, symOrder, aspect, cx, cy, dt, strength);
    gl.uniform1i(u.uFrame ?? null, frame);
    color(u.uA, options.colA, amber);
    color(u.uB, options.colB, blue);
    color(u.uS, options.colS, gold);
    color(u.uP, options.colP ?? options.colB, blue);
    bind(1, velocity.read.tex);
    update(dye);

    select(passes.curl);
    bind(0, velocity.read.tex);
    draw(curl);
    u = select(passes.confine);
    gl.uniform1f(u.uDt, dt);
    gl.uniform1f(u.uVorticity, bounded(options.vorticity, preset.vorticity, 0, 100));
    bind(1, curl.tex);
    update(velocity);
    select(passes.div);
    bind(0, velocity.read.tex);
    draw(div);

    // Both pressure textures are already zero on the first step after a clear, so only a
    // warm start needs the 0.8 damping, folded into the first sweep.
    u = select(passes.pressure);
    bind(1, div.tex);
    const iterations = Math.round(bounded(options.pressureIterations, 16, 4, 32));
    gl.uniform1f(u.uCarry, warmPressure ? 0.8 : 0);
    for (let i = 0; i < iterations; i++) {
      if (i === 1) gl.uniform1f(u.uCarry, 1);
      update(pressure);
    }
    select(passes.project);
    bind(1, pressure.read.tex);
    update(velocity);

    u = select(passes.advect);
    gl.uniform1f(u.uDt, dt);
    gl.uniform2f(u.uCell, cx, cy);
    gl.uniform1f(u.uSymOrder ?? null, symOrder);
    gl.uniform1f(u.uAspect ?? null, aspect);
    gl.uniform1f(u.uTime ?? null, time);
    gl.uniform1i(u.uFrame ?? null, frame);
    gl.uniform1i(u.uVelocity, 1);
    gl.uniform1f(u.uRetention, Math.pow(bounded(options.velDissipation, preset.velDissipation, 0, 1), dt*60));
    bind(1, velocity.read.tex);
    update(velocity);
    gl.uniform1i(u.uVelocity, 0);
    gl.uniform1f(u.uRetention, Math.pow(bounded(options.dissipation, preset.dissipation, 0, 1), dt*60));
    bind(1, velocity.read.tex);
    update(dye);
    frame = (frame + 1) & 255;
  }

  return {
    step,
    get packed() { return !floatFields; },
    getDyeTexture: () => fields?.dye.read.tex ?? null,
    getVelocityTexture: () => fields?.velocity.read.tex ?? null,
    reset, resize, destroy,
  };
}
