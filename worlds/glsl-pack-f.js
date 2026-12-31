// worlds/glsl-pack-f.js
// Yantra Nalicht, GLSL Pack F (X-Visions Wave 2): three WebGL2 worlds, thirty curated editions.
//   35. archaic-citadel   after @lukas_trips    recursive cube-fold temple citadels with floating satellite shrines
//   36. celestial-draft   after @meditatecolor  Eugene Von Bruenchenhein ink star-spires & checkerboard fan weaves
//   37. glyph-melt        after @dlsputed       iconic halftone macros melting into ornamental micro-mandala stamps
//
// Shared laws:
//   * Single clock T = 0.47 * uTime + uPanini.z; audio/macros steer bounded smooth amplitudes only.
//   * Paper and daylight editions end in press() or paperCap(), so the linear peak stays <= 0.8398 (under the 0.85 bloom knee).
//   * Derivatives are taken at top-level uniform control flow only; every other edge width is analytic.
//   * Compile-time constant loop bounds, integer PCG hashes, guarded divisions, idle hover == 0.
//   * p0 selects one of ten layouts in every world, so each edition owns its architecture.

const V = (index, id, name, subtitle, params, v, p, s, a) => ({
  index, id, name, subtitle, params,
  colors: { void: v, primary: p, secondary: s, accent: a },
});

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

vec3 cV, cP, cS, cA;
void roles(){
  float k = clamp(uPaletteMix, 0.0, 1.0);
  cV = mix(uVarVoid, uColVoid, k);
  cP = mix(uVarPrimary, uColPrimary, k);
  cS = mix(uVarSecondary, uColSecondary, k);
  cA = mix(uVarAccent, uColAccent, k);
}

float sat(float x){ return clamp(x, 0.0, 1.0); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float maxc(vec3 c){ return max(c.r, max(c.g, c.b)); }
float ang(vec2 v){ return atan(v.y, abs(v.x) < 1e-6 ? 1e-6 : v.x); }
vec3 unit(vec3 v){ return v * inversesqrt(max(dot(v, v), 1e-10)); }
vec4 pulse(){ return clamp(uPulse, 0.0, 1.5); }
vec4 instA(){ return clamp(uInstA, 0.0, 1.2); }
vec4 instB(){ return clamp(uInstB, 0.0, 1.2); }

uvec3 pcg(uvec3 v){
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 h3(ivec3 i){ return vec3(pcg(uvec3(i)) >> 8u) / 16777216.0; }

float vnoise(vec2 x, int seed){
  vec2 i = floor(x), f = x - i;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 k = ivec2(i);
  float a = h3(ivec3(k, seed)).x;
  float b = h3(ivec3(k + ivec2(1, 0), seed)).x;
  float c = h3(ivec3(k + ivec2(0, 1), seed)).x;
  float d = h3(ivec3(k + ivec2(1, 1), seed)).x;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

vec3 gamut(vec3 c){
  c = max(c, vec3(0.0));
  float m = maxc(c);
  if (m <= 0.74) return c;
  return c * ((0.74 + 0.06 * (1.0 - exp(-(m - 0.74) / 0.06))) / m);
}
vec3 ink(vec3 y){
  y = clamp(y, 0.0, 0.80);
  vec3 a = 2.51 - 2.43 * y;
  vec3 b = 0.59 * y - 0.03;
  return (b + sqrt(max(b * b + 0.56 * a * y, vec3(0.0)))) / (2.0 * a);
}
vec3 press(vec3 y){
  vec3 c = ink(gamut(y));
  return c * min(1.0, 0.8398 / max(maxc(c), 1e-4));
}
vec3 paperCap(vec3 c){
  c = max(c, vec3(0.0));
  return c * min(1.0, 0.8398 / max(maxc(c), 1e-4));
}
float fillAA(float d, float px){ return sat(0.5 - d / max(px, 1e-6)); }
float lineAA(float d, float w, float px){
  float q = max(px, 1e-6);
  return sat(0.5 + (d + w) / q) - sat(0.5 + (d - w) / q);
}

// Tactile hover energy. Exactly 0.0 while the pointer is idle.
float hoverAmt(){
  return uPointer.z > 0.0
    ? uPointer.z * smoothstep(0.0, 0.08, uPointer.z) * (0.45 + 0.80 * clamp(uPointer.w, 0.0, 1.0)) : 0.0;
}
// Dimensional click-rift energy. Strictly 0.0 while idle (uRift.w <= 0.001).
float riftAmt(){
  return uRift.w > 0.001 ? clamp(uRift.w, 0.0, 1.5) * smoothstep(0.001, 0.015, uRift.w) : 0.0;
}
// Half extent of the picture: the short side always spans -1..1.
vec2 extent(){
  return vec2(uSize.x / max(uSize.y, 1.0), 1.0) * max(1.0, uSize.y / max(uSize.x, 1.0));
}

vec2 card(vec2 p, float h){
  float D = 3.2;
  vec3 o = vec3(0.0, 0.0, D * max(uCam.z, 0.5) / 2.65), r = vec3(p / D, -1.0);
  mat2 X = rot(-0.26 * clamp(uCam.y - 0.12, -1.0, 1.0)), Y = rot(0.32 * sin(uCam.x));
  o.yz = X * o.yz; r.yz = X * r.yz;
  o.xz = Y * o.xz; r.xz = Y * r.xz;
  return (o + r * ((h - o.z) / min(r.z, -0.08))).xy;
}
`;

// =========================================================================
// 35. ARCHAIC CITADEL (after @lukas_trips "Archaic Geometry")
// No outer clipping volume at all. The silhouette is the union of
//   * five nested terraces, stepping up into a ziggurat and down into a keel, and
//   * a recursive cube fold whose arms cantilever out of the terraces into the sky.
// Pointed niches, small coffers, stepped portals and a hollow heart chamber are carved out of that.
// Folds are isometries and all other operators are 1-Lipschitz, so the march needs few steps.
// p0 architecture (0 ziggurat, 1 fortress, 2 sun-step, 3 hanging sanctuary, 4 monolith,
//                  5 stepwell, 6 astrolabe, 7 pagoda, 8 cenote vault, 9 astral spire)
// p1 fractal scale  p2 arm reach  p3 twist morph  p4 heart glow
// p5 satellites  p6 daylight sky (0 night, 1 daylight)  p7 bevel
// =========================================================================
const CITADEL = `${PRELUDE}
int gShape;            // plan: 0 stepped square or cross, 1 octagon, 2 round
vec2 gW, gPl;          // terrace width and ratio, plan recess
vec3 gU, gL;           // terrace tops and undersides: start, step, step ratio
vec3 gKo;              // cube fold: core size, vertical squeeze, height
vec4 gPo;              // portal: half width, widening, start, start step
float gPoR, gYp, gCh;  // round portal flag, portal height, heart chamber radius
float gCy, gWin, gEave, gRing;
float gScale, gOff, gBevel, gHeart, gPtrAmt;
mat2 gKr, gTw, gRa, gRb;
vec3 gPtrDir;
float gRiftAmt, gRiftShock, gRiftTear, gRiftSeed, gRiftPart;
vec3 gRiftPos, gRiftAxis;
mat2 gRiftZx;
float gSolid, gKochD, gTierD, gHeartD, gRingD;   // material probes of the latest map() call

void setArch(int a){
  gShape = 0; gPl = vec2(0.70, 0.86); gPoR = 0.0; gYp = 0.0; gCh = 0.30;
  gWin = 0.17; gEave = 0.0; gRing = 0.0; gKr = mat2(1.0, 0.0, 0.0, 1.0);
  mat2 diagonal = mat2(0.70710678, 0.70710678, -0.70710678, 0.70710678);
  if (a == 0) {          // Mesoamerican ziggurat floating on its own inverted keel
    gW = vec2(1.02, 0.78); gU = vec3(-0.30, 0.24, 1.0); gL = vec3(0.46, 0.14, 1.0);
    gKo = vec3(0.24, 0.85, 0.40); gPo = vec4(0.11, 0.06, 0.22, 0.18); gCy = 0.115;
  } else if (a == 1) {   // fortress: thick cross plan with corner bastions
    gW = vec2(1.00, 0.90); gPl = vec2(0.52, 0.74); gU = vec3(0.10, 0.13, 1.0); gL = vec3(0.42, 0.12, 1.0);
    gKo = vec3(0.40, 1.0, 0.10); gKr = diagonal; gPo = vec4(0.12, 0.07, 0.30, 0.22); gCy = 0.10; gWin = 0.20;
  } else if (a == 2) {   // broad octagonal sun stair
    gShape = 1; gW = vec2(1.12, 0.80); gU = vec3(-0.42, 0.17, 1.0); gL = vec3(0.54, 0.06, 0.8);
    gKo = vec3(0.27, 1.0, 0.48); gPo = vec4(0.10, 0.055, 0.16, 0.14); gYp = -0.02; gCy = 0.28; gWin = 0.14;
  } else if (a == 3) {   // sanctuary hanging downward from a wide roof terrace
    gW = vec2(0.92, 0.74); gPl = vec2(0.50, 0.72); gU = vec3(0.30, 0.10, 0.9); gL = vec3(0.16, 0.24, 1.0);
    gKo = vec3(0.26, 0.9, -0.30); gKr = diagonal; gPo = vec4(0.10, 0.04, 0.28, 0.20); gYp = 0.07; gCy = -0.27; gWin = 0.15;
  } else if (a == 4) {   // tall pale monolith
    gW = vec2(0.62, 0.86); gPl = vec2(0.62, 0.84); gU = vec3(0.55, 0.16, 1.0); gL = vec3(0.62, 0.12, 1.0);
    gKo = vec3(0.30, 1.0, -0.25); gKr = diagonal; gPo = vec4(0.10, 0.045, 0.16, 0.13); gYp = 0.05; gCh = 0.26; gCy = 0.02;
  } else if (a == 5) {   // stepwell: every facade is a deep stepped funnel toward the water
    gW = vec2(0.88, 0.93); gPl = vec2(1.0, 1.0); gU = vec3(0.56, 0.05, 1.0); gL = vec3(0.56, 0.05, 1.0);
    gKo = vec3(0.15, 0.9, 0.84); gPo = vec4(0.12, 0.12, 0.24, 0.17); gCy = 0.29; gWin = 0.12;
  } else if (a == 6) {   // round observatory inside two orbiting stone rings
    gShape = 2; gW = vec2(0.86, 0.84); gU = vec3(0.16, 0.17, 0.95); gL = vec3(0.20, 0.17, 1.0);
    gKo = vec3(0.17, 1.0, 0.66); gPo = vec4(0.11, 0.045, 0.24, 0.16); gRing = 1.0; gCy = 0.14; gWin = 0.13;
  } else if (a == 7) {   // pagoda with upturned eaves
    gW = vec2(0.92, 0.80); gPl = vec2(0.80, 0.92); gU = vec3(-0.45, 0.30, 1.0); gL = vec3(0.58, 0.06, 0.8);
    gKo = vec3(0.13, 0.7, 0.80); gPo = vec4(0.10, 0.02, 0.26, 0.16); gYp = -0.32; gCh = 0.26; gEave = 1.0; gCy = 0.29; gWin = 0.15;
  } else if (a == 8) {   // octagonal basalt vault around a round shaft
    gShape = 1; gW = vec2(1.00, 0.88); gU = vec3(0.42, 0.10, 1.0); gL = vec3(0.16, 0.24, 1.0);
    gKo = vec3(0.34, 1.0, 0.0); gKr = diagonal; gPo = vec4(0.15, 0.10, 0.26, 0.20); gPoR = 1.0; gYp = 0.05; gCh = 0.36; gCy = -0.05; gWin = 0.21;
  } else {               // slender astral spire with diagonal buttresses
    gW = vec2(0.80, 0.62); gPl = vec2(0.56, 0.76); gU = vec3(-0.30, 0.42, 0.92); gL = vec3(0.42, 0.18, 0.95);
    gKo = vec3(0.27, 0.9, -0.20); gKr = diagonal; gPo = vec4(0.085, 0.04, 0.14, 0.10); gYp = -0.06; gCh = 0.22; gCy = 0.05; gWin = 0.13;
  }
}

float slab(vec2 e){ return length(max(e, vec2(0.0))) + min(max(e.x, e.y), 0.0); }

// Union of five nested boxes: narrower ones reach higher and lower, which makes the terraces.
float tiers(vec3 p, vec2 s){
  float W = gW.x, U = gU.x, L = gL.x, du = gU.y * (1.0 + 0.22 * gRiftPart), dl = gL.y * (1.0 + 0.18 * gRiftPart), d = 1e3;
  float round2 = length(p.xz);
  for (int i = 0; i < 5; i++) {
    float pd = gShape == 0 ? min(max(s.x - W, s.y - gPl.x * W), s.x - gPl.y * W)
             : gShape == 1 ? max(s.x, (s.x + s.y) * 0.70710678) - W
             : round2 - W;
    d = min(d, slab(vec2(pd, max(p.y - U, -L - p.y))));
    if (gEave > 0.5) {
      float c = min(s.y / (W + 0.10), 1.0);
      d = min(d, 0.85 * slab(vec2(s.x - W - 0.10, abs(p.y - U - 0.12 * c * c) - 0.020)));
    }
    W *= gW.y; U += du; du *= gU.z; L += dl; dl *= gL.z;
  }
  return d;
}

float map(vec3 pos){
  vec3 p = pos;
  p.y += gCy;
  // Hover: the blocks facing the cursor swell out of the wall.
  if (gPtrAmt > 0.0) {
    float al = sat(dot(p, gPtrDir) * inversesqrt(max(dot(p, p), 1e-4)));
    al *= al; al *= al;
    p *= 1.0 - 0.06 * al * gPtrAmt;
  }
  float rAnom = 1e3, shockBand = 0.0;
  if (gRiftAmt > 0.0) {
    vec3 dv = pos - gRiftPos;
    vec3 perp = dv - gRiftAxis * dot(dv, gRiftAxis);
    rAnom = sqrt(dot(perp, perp) + 1e-4);
    float drS = rAnom - gRiftShock;
    shockBand = exp(-6.5 * drS * drS) * sat(gRiftAmt);
    // Cantilevered masonry terraces part radially along the shockwave ring (Lipschitz-safe)
    p -= (perp / rAnom) * (0.068 * shockBand);
  }
  vec3 a = abs(p);
  vec2 s = a.x > a.z ? a.xz : a.zx;

  gTierD = tiers(p, s);

  // Recursive cube fold: each cube carries a smaller cube on every free face.
  vec3 z = vec3(p.x, (p.y - gKo.z) * gKo.y, p.z);
  z.xz = gKr * z.xz;
  float sc = 1.0, kd = 1e3;
  for (int i = 0; i < 5; i++) {
    z = abs(z);
    if (z.z > z.x) z.xz = z.zx;
    if (z.y > z.x) z.xy = z.yx;
    vec3 q = z - vec3(gKo.x);
    kd = min(kd, (length(max(q, vec3(0.0))) + min(max(q.x, max(q.y, q.z)), 0.0)) / sc);
    z.x -= gOff;
    z *= gScale;
    sc *= gScale;
    z.yz = gTw * z.yz;
    if (gRiftAmt > 0.0) z.xz = gRiftZx * z.xz;
  }
  gKochD = kd;
  gSolid = min(gTierD, kd) - 0.007 * gBevel;
  float d = gSolid;

  // Pointed niches, then small square coffers, both with a real back wall.
  vec2 w = vec2(s.y, p.y) / gWin;
  float fx = abs(fract(w.x + 0.5) - 0.5), fy = fract(w.y) - 0.5;
  float niche = max(fx - 0.25, max(-fy - 0.36, (fy + 0.9 * fx - 0.40) * 0.74)) * gWin;
  d = max(d, min(-niche, d + 0.065));
  vec2 g = abs(fract(w * 3.0 + vec2(0.5, 0.0)) - 0.5);
  float coffer = (max(g.x, g.y) - 0.30) * gWin / 3.0;
  d = max(d, min(-coffer, d + 0.016));

  // Four cardinal portals widen in steps and meet in the hollow heart chamber.
  vec2 pv = vec2(s.y, p.y - gYp);
  float pm = gPoR > 0.5 ? length(pv) : max(pv.x, abs(pv.y));
  float hole = pm - gPo.x;
  hole = min(hole, max(pm - gPo.x - gPo.y, gPo.z + gPo.w - s.x));
  hole = min(hole, max(pm - gPo.x - 2.0 * gPo.y, gPo.z + 2.0 * gPo.w - s.x));
  hole = min(hole, max(pm - gPo.x - 3.0 * gPo.y, gPo.z + 3.0 * gPo.w - s.x));
  hole = min(hole, length(vec3(p.x, pv.y, p.z)) - gCh);
  d = max(d, -hole);

  if (gRiftAmt > 0.0) {
    // Horizontal terrace strata split open along the shockwave ring
    float seam = abs(fract((p.y + 0.11 * gRiftSeed) / 0.21) - 0.5) * 0.21;
    d = max(d, -(shockBand * 0.026 - seam));
    // 4D gravitational anomaly breach torn through the masonry along the click axis
    if (gRiftTear > 0.01) {
      float stepFlute = 0.024 * cos(12.0 * (p.x + p.y + p.z) + gRiftSeed);
      d = max(d, -((0.23 * gRiftTear + stepFlute) - rAnom));
    }
  }

  gHeartD = (a.x + abs(pv.y) + a.z - gHeart) * 0.57735;
  d = min(d, gHeartD);

  gRingD = 1e3;
  if (gRing > 0.5) {
    vec3 r = p;
    r.xy = gRa * r.xy;
    gRingD = max(abs(length(r.xz) - 1.26) - 0.020, abs(r.y) - 0.048);
    r.yz = gRb * r.yz;
    gRingD = min(gRingD, max(abs(length(r.xz) - 1.38) - 0.016, abs(r.y) - 0.034));
    d = min(d, gRingD);
  }
  return d;
}

vec3 tetra(int i){
  return 2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0;
}

// Satellites share the terraces of their mother citadel, with one coarse row of niches.
float satMap(vec3 p){
  p.y += gCy;
  vec3 a = abs(p);
  vec2 s = a.x > a.z ? a.xz : a.zx;
  float d = tiers(p, s);
  vec2 g = abs(fract(vec2(s.y / 0.30 + 0.5, p.y / 0.30)) - 0.5);
  d = max(d, min(0.30 * (0.27 - max(g.x, g.y)), d + 0.07));
  return max(d, 0.17 - max(s.y, abs(p.y - gYp)));
}

// xy = place on screen, z = distance from the lens, w = radius
vec4 satellite(int i){
  return i == 0 ? vec4(-1.30,  0.50,  5.2, 0.44)
       : i == 1 ? vec4( 1.34,  0.42,  6.2, 0.46)
       : i == 2 ? vec4(-1.06, -0.60,  7.6, 0.40)
       : i == 3 ? vec4( 1.08, -0.62,  5.6, 0.30)
       : i == 4 ? vec4(-0.72,  0.82, 11.0, 0.46)
       : i == 5 ? vec4( 0.78,  0.82, 13.0, 0.60)
       : i == 6 ? vec4(-1.62, -0.08, 12.5, 0.56)
       :          vec4( 1.64, -0.14,  9.5, 0.46);
}

vec3 skyColor(vec2 sp, float day, float satAmt, float T, vec4 hit, vec4 iA, vec4 iB){
  float h = sat(0.5 + 0.5 * sp.y);
  vec3 col;
  if (day > 0.5) {
    col = mix(mix(cV, vec3(0.78, 0.75, 0.68), 0.44), cV * vec3(0.80, 0.86, 0.94), smoothstep(0.0, 0.92, h));
    vec2 c = sp * vec2(0.9, 2.6) + vec2(0.05 * T, 0.0);
    float cloud = 0.65 * vnoise(c, 81) + 0.35 * vnoise(c * 2.3 + 4.7, 83);
    col = mix(col, vec3(0.80, 0.79, 0.76), 0.34 * smoothstep(0.48, 0.86, cloud) * (1.0 - 0.45 * h));
    vec2 sunV = sp - vec2(0.98, 0.74);
    col += vec3(0.22, 0.16, 0.08) * exp(-2.6 * dot(sunV, sunV)) * (1.0 + 0.30 * iB.y + 0.18 * iA.z);
  } else {
    float low = (1.0 - h) * (1.0 - h);
    col = cV * (0.75 + 0.5 * h) + (0.055 * cP + 0.030 * cS) * low;
    col += cS * 0.030 * exp(-1.3 * dot(sp, sp)) * (1.0 + 0.55 * iB.y);
    vec2 st = sp * 21.0;
    vec2 id = floor(st), f = st - id - 0.5;
    vec3 r = h3(ivec3(int(id.x), int(id.y), 91));
    float star = step(0.80, r.z) * exp(-90.0 * dot(f - 0.6 * (r.xy - 0.5), f - 0.6 * (r.xy - 0.5)));
    float starSpark = (0.55 * iB.x + 0.45 * iA.z) * (0.5 + 0.5 * sin(uInstPhase.w * 2.8 + TAU * r.y));
    col += mix(vec3(0.70, 0.78, 0.90), cA, r.x) * star * (0.35 + 0.15 * sin(1.7 * T + TAU * r.y) + 0.20 * hit.z + 0.75 * starSpark);
  }
  // Farthest depth: a diagonal array of tiny soft shrines fading into the air.
  vec2 gp = (sp + vec2(0.030 * T, 0.018 * sin(0.2 * T))) / 0.34;
  vec2 id = floor(gp);
  vec2 q = abs(gp - id - 0.5);
  vec2 place = (id + 0.5) * 0.34 - vec2(0.030 * T, 0.0);
  if (mod(id.x + id.y, 2.0) < 0.5 && dot(place, place) > 0.42) {
    float g = 0.85 + 0.35 * h3(ivec3(int(id.x), int(id.y), 97)).x;
    q *= g;
    float d = min(min(max(q.x - 0.17, q.y - 0.045), max(q.x - 0.11, q.y - 0.10)), max(q.x - 0.045, q.y - 0.18));
    float cover = (1.0 - smoothstep(-0.012, 0.022, d)) * satAmt * smoothstep(0.42, 0.80, dot(place, place));
    vec3 stone = day > 0.5 ? cP * 0.62 : cP * 0.22 + cA * 0.10 * exp(-60.0 * dot(q, q));
    col = mix(col, mix(col, stone, day > 0.5 ? 0.36 : 0.52), cover);
  }
  return col;
}

void main(){
  roles();
  float T = 0.47 * uTime + uPanini.z;
  vec4 hit = pulse();
  vec4 iA = instA();
  vec4 iB = instB();
  float iKick = iA.x, iBass = iA.y, iSnare = iA.z, iMel = iA.w;
  float iHat = iB.x, iChord = iB.y, iPoly = iB.w;
  float iPitch = (clamp(uInstB.z, 0.0, 1.0) - 0.45) * sat((iMel + iChord + iPoly) * 1.35);
  vec2 ext = extent();
  vec2 sp = (uv - 0.5) * 2.0 * ext;

  setArch(clamp(int(floor(uVar0.x + 0.5)), 0, 9));
  gRiftAmt = riftAmt();
  gRiftSeed = uRiftMeta.x;
  gRiftShock = 0.0;
  gRiftTear = 0.0;
  gRiftPart = 0.0;
  gRiftPos = vec3(0.0);
  gRiftAxis = vec3(0.0, 0.0, 1.0);
  gRiftZx = mat2(1.0, 0.0, 0.0, 1.0);
  float rs1 = sin(gRiftSeed * 1.731), rs2 = cos(gRiftSeed * 2.399), rs3 = sin(gRiftSeed * 3.137);
  if (gRiftAmt > 0.0) {
    gRiftPart = sat(gRiftAmt) * smoothstep(0.0, 0.12, uRift.z);
    gKr = rot(gRiftPart * (0.785398 * (1.0 + floor(2.99 * abs(rs1))) * (rs1 >= 0.0 ? 1.0 : -1.0) + 0.30 * rs2)) * gKr;
    gRiftZx = rot(gRiftPart * (0.52 * rs3 + 0.14 * sin(1.8 * uRift.z)));
  }
  // Temple levitation breathes gently on bassline
  gCy += 0.045 * iBass * sin(uInstPhase.x * 0.72) + 0.016 * iKick * sin(uInstPhase.x * 1.40);
  gScale = clamp(uVar0.y + 0.18 * gRiftPart * rs2, 1.82, 2.46);
  float fold = clamp(uVar0.z + 0.05 * sin(0.24 * T) + 0.025 * uAudio.x + 0.032 * iChord * cos(uInstPhase.z * 0.45) + 0.16 * gRiftPart * rs3, 0.68, 1.26);
  gOff = gKo.x * (1.0 + 1.0 / gScale) * min(0.66 + 0.33 * fold, 0.995);
  float swing = 0.16 * sin(0.22 * T + 0.35 * uNeural.x) + 0.05 * sin(0.31 * T)
              + 0.075 * iMel * sin(uInstPhase.y * 0.55) + 0.045 * iChord * cos(uInstPhase.z * 0.42);
  float riftTwist = gRiftAmt > 0.0 ? gRiftPart * (0.58 * rs1 + 0.18 * cos(2.1 * uRift.z)) : 0.0;
  gTw = rot(clamp(uVar0.w, 0.0, 1.3) * swing * (0.75 + 0.45 * uFlow) + riftTwist);
  gRa = rot(0.40 + 0.10 * sin(0.20 * T) + 0.28 * iMel * sin(uInstPhase.y * 0.50) + 0.16 * iChord * cos(uInstPhase.z * 0.40) + 1.6 * gRiftPart * rs1);
  gRb = rot(1.15 + 0.14 * sin(0.17 * T) + 0.24 * iBass * sin(uInstPhase.x * 0.45) + 0.18 * iPitch - 1.9 * gRiftPart * rs2);
  float glow = sat(uVar1.x), satAmt = sat(uVar1.y), day = sat(uVar1.z);
  gBevel = sat(uVar1.w);
  gHeart = min(0.15 + 0.02 * sin(0.8 * T) + 0.015 * uAudio.x + 0.015 * hit.x + 0.030 * iChord + 0.024 * iMel + 0.014 * iKick + 0.055 * sat(gRiftAmt), gCh - 0.025);
  vec3 heartTint = mix(cA, mix(vec3(0.18, 0.92, 0.86), vec3(1.0, 0.78, 0.32), sat(0.5 + 0.8 * iPitch)), sat(0.42 * (iChord + iMel)));
  if (gRiftAmt > 0.0) {
    vec3 riftCyanGold = mix(vec3(0.08, 0.94, 1.0), vec3(1.0, 0.78, 0.24), 0.5 + 0.5 * sin(2.6 * uRift.z + gRiftSeed));
    heartTint = mix(heartTint, riftCyanGold, sat(gRiftAmt * 0.92));
  }

  // The whole citadel stays inside radius 1.62 (1.76 during rift parting), the lens never comes closer than 2.55.
  float camDist = clamp(3.45 + 0.95 * (uCam.z - 2.65), 2.55, 5.4);
  float yaw = 0.22 * sin(0.19 * T) + uCam.x;
  float pitch = clamp(0.15 + 0.12 * cos(0.15 * T) + (uCam.y - 0.12) * 0.85, -1.15, 1.15);
  mat2 mP = rot(-pitch), mY = rot(yaw);
  vec3 rv = unit(vec3(sp * 0.52, -1.0));
  vec3 ro = vec3(0.0, 0.0, camDist), rd = rv;
  ro.yz = mP * ro.yz; rd.yz = mP * rd.yz;
  ro.xz = mY * ro.xz; rd.xz = mY * rd.xz;
  float px = 1.04 * ext.y / max(uSize.y, 1.0);

  vec2 riftSp = (uRift.xy - 0.5) * 2.0 * ext;
  if (gRiftAmt > 0.0) {
    vec3 rrv = unit(vec3(riftSp * 0.52, -1.0));
    rrv.yz = mP * rrv.yz;
    rrv.xz = mY * rrv.xz;
    gRiftAxis = rrv;
    gRiftPos = ro + rrv * clamp(-dot(ro, rrv), 1.2, 5.4);
    gRiftShock = uRiftMeta.z * 0.50 * camDist;
    gRiftTear = clamp(uRiftMeta.w, 0.0, 1.25) * sat(gRiftAmt);
  }

  gPtrAmt = hoverAmt();
  gPtrDir = vec3(0.0, 0.0, 1.0);
  if (gPtrAmt > 0.0) {
    gPtrDir = unit(vec3((uPointer.xy - 0.5) * 2.0 * ext * 0.52 * camDist, 0.9));
    gPtrDir.yz = mP * gPtrDir.yz;
    gPtrDir.xz = mY * gPtrDir.xz;
  }

  vec3 key = unit(vec3(0.62, 0.66, 0.50));
  key.xz = mY * key.xz;
  vec3 sun = day > 0.5 ? vec3(0.84, 0.76, 0.62) : mix(cA, vec3(1.0, 0.86, 0.70), 0.55) * 1.35;
  vec3 sky = skyColor(sp, day, satAmt, T, hit, iA, iB);
  if (gRiftAmt > 0.0) {
    vec2 dSky = sp - riftSp;
    float rSky = sqrt(dot(dSky, dSky) + 1e-5);
    float sWave = exp(-22.0 * (rSky - uRiftMeta.z) * (rSky - uRiftMeta.z)) * sat(gRiftAmt);
    float pHalo = exp(-14.0 * max(rSky - 0.11 * gRiftTear, 0.0)) * gRiftTear;
    vec3 skyRift = mix(vec3(0.08, 0.92, 1.0), vec3(1.0, 0.78, 0.24), 0.5 + 0.5 * sin(7.0 * rSky - 4.0 * uRift.z));
    sky += skyRift * (0.55 * pHalo + 0.45 * sWave) * (day > 0.5 ? 0.26 : 0.72);
  }
  vec3 fill = day > 0.5 ? mix(cV, vec3(0.62, 0.70, 0.78), 0.45) * 0.42 : cV * 2.0 + cS * 0.10 + vec3(0.025, 0.030, 0.045);
  vec3 col = sky;
  float tHit = 1e5;

  float boundR = gRiftAmt > 0.0 ? 1.76 : 1.62;
  float b = dot(ro, rd), disc = b * b - dot(ro, ro) + boundR * boundR;
  if (disc > 0.0) {
    float root = sqrt(disc);
    float t = max(0.05, -b - root), tMax = -b + root, m = 1.0;
    for (int i = 0; i < 56; i++) {
      m = map(ro + rd * t);
      if (m < max(0.0008, 0.6 * px * t)) { tHit = t; break; }
      t += 0.92 * m;
      if (t > tMax) break;
    }
    // Grazing rays that ran out of steps still sit on a wall.
    if (tHit > 1e4 && t < tMax && m < 4.0 * px * t) tHit = t;
  }

  if (tHit < 1e4) {
    vec3 pos = ro + rd * tHit;
    float recess = -gSolid, kochD = gKochD, tierD = gTierD, heartD = gHeartD, ringD = gRingD;
    float eps = max(0.0010, 0.7 * px * tHit);
    vec3 n = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      vec3 e = tetra(i);
      n += e * map(pos + e * eps);
    }
    n = unit(n);

    // Four taps of ambient occlusion, from coffer size up to terrace size.
    float occ = 0.0, wt = 0.40;
    for (int i = 0; i < 4; i++) {
      float h = 0.018 + 0.030 * float(i * i) + 0.022 * float(i);
      occ += wt * sat(1.0 - map(pos + n * h) / h);
      wt *= 0.72;
    }
    float ao = 1.0 - sat(1.02 * occ);
    ao = 0.05 + 0.95 * ao * sqrt(ao);

    // Sun shadow, only for walls that face the sun.
    float diff = sat(dot(n, key)), sh = 1.0;
    if (diff > 0.0) {
      float ts = 0.018;
      for (int i = 0; i < 11; i++) {
        float h = map(pos + n * 0.006 + key * ts);
        sh = min(sh, 11.0 * h / ts);
        ts += clamp(h, 0.022, 0.20);
        if (sh < 0.02) break;
      }
      sh = sat(sh);
    }

    vec3 p = pos + vec3(0.0, gCy, 0.0);
    vec3 toHeart = vec3(0.0, gYp, 0.0) - p;
    float rh = length(toHeart);
    float inside = smoothstep(0.008, 0.070, recess);

    // Ashlar masonry: staggered blocks with their own tone, thin mortar, micro grain.
    vec3 an = abs(n);
    float hor = an.x > an.z ? p.z : p.x;
    float row = floor(p.y / 0.052);
    float bx = hor / 0.108 + 0.5 * mod(row, 2.0);
    vec3 block = h3(ivec3(int(row), int(floor(bx)), an.x > an.z ? 5 : 6));
    float dj = min((0.5 - abs(fract(p.y / 0.052) - 0.5)) * 0.052, (0.5 - abs(fract(bx) - 0.5)) * 0.108);
    float joint = (1.0 - smoothstep(0.0, 0.0022 + 0.9 * px * tHit, dj)) * (1.0 - smoothstep(0.35, 0.75, an.y));
    float grain = vnoise(vec2(p.x + 1.31 * p.z, p.y - 0.73 * p.z) * 58.0, 63) - 0.5;
    float stain = vnoise(vec2(hor * 3.0, p.y * 1.3) + 9.0, 67);

    float painted = step(4.5, mod(row, 6.0)) * (1.0 - smoothstep(0.35, 0.75, an.y));
    vec3 stone = mix(cP, cS, 0.55 * painted + 0.30 * step(kochD, tierD));
    stone = mix(stone, cS * 0.80, 0.62 * inside);
    stone *= (0.86 + 0.20 * block.x) * (1.0 - 0.38 * joint) * (1.0 + 0.16 * grain) * (0.84 + 0.24 * stain);
    if (ringD < 0.004) stone = mix(cS, cA, 0.35) * (1.0 + 0.10 * grain);

    float ndv = sat(-dot(n, rd));
    float spec = pow(sat(dot(n, unit(key - rd))), 36.0);
    float fres = pow(1.0 - ndv, 4.0);
    float skyVis = 0.55 + 0.45 * n.y;
    float glintWave = 0.5 + 0.5 * sin(uInstPhase.w * 2.6 + block.y * TAU * 2.0);

    vec3 lit = stone * (sun * diff * sh + fill * skyVis * ao + sun * 0.10 * sat(-n.y) * ao);
    // Carved KIFS masonry crevices & sun-glints shimmer on hihat + snare
    lit += (day > 0.5 ? 0.05 : 0.34) * sun * spec * sh * (1.0 + 0.85 * iSnare + 0.65 * iHat * glintWave);
    float creviceSpark = joint * (0.55 * iHat + 0.42 * iSnare) * glintWave * (0.4 + 0.6 * block.z);
    lit += mix(sun, heartTint, 0.5) * creviceSpark * (day > 0.5 ? 0.35 : 0.72);
    lit += (day > 0.5 ? 0.05 : 0.22) * mix(fill, heartTint, 0.35) * fres * ao * (1.0 + 0.42 * iChord);

    // The sanctuary heart lights only what can face it: portal walls, chamber and nearby niches.
    float beat = (0.70 + 0.45 * uResonance + 0.35 * hit.x + 0.24 * hit.w + 0.16 * uAudio.x + 0.95 * iChord + 0.82 * iMel + 0.28 * iPoly + 0.18 * iKick + (day > 0.5 ? 0.50 : 1.45) * gRiftAmt) * max(glow, 0.65 * sat(gRiftAmt));
    float facing = sat(0.42 + 0.62 * dot(n, toHeart / max(rh, 1e-3)));
    float spill = facing * exp(-2.9 * rh) * inside;
    lit += heartTint * mix(vec3(1.0), stone, 0.45) * spill * beat * (day > 0.5 ? 1.7 : 2.6);
    lit += heartTint * inside * (1.0 - ao) * exp(-1.5 * rh) * beat * (day > 0.5 ? 0.10 : 0.22);
    if (heartD < 0.003) {
      float facet = 0.70 + 0.30 * ndv + 0.14 * sin(5.0 * n.x + 3.0 * n.y + T);
      lit = mix(heartTint, vec3(0.92, 0.97, 0.94), 0.28) * facet * (day > 0.5 ? 0.86 : 1.05 + 0.45 * beat);
    }
    if (gRiftAmt > 0.0) {
      vec3 dvH = pos - gRiftPos;
      vec3 perpH = dvH - gRiftAxis * dot(dvH, gRiftAxis);
      float rH = sqrt(dot(perpH, perpH) + 1e-4);
      float rimGlow = exp(-16.0 * max(rH - 0.23 * gRiftTear, 0.0)) * gRiftTear;
      float waveGlow = exp(-14.0 * (rH - gRiftShock) * (rH - gRiftShock)) * sat(gRiftAmt);
      vec3 cyanGold = mix(vec3(0.08, 0.94, 1.0), vec3(1.0, 0.78, 0.22), 0.5 + 0.5 * sin(9.0 * rH - 5.0 * uRift.z));
      lit += cyanGold * (rimGlow * (0.65 + 0.55 * joint) + waveGlow * (0.45 + 0.80 * joint)) * (day > 0.5 ? 0.42 : 1.45);
    }
    if (gPtrAmt > 0.0) {
      float al = sat(dot(unit(p), gPtrDir));
      al *= al; al *= al;
      lit += mix(sun, cA, 0.5) * stone * al * al * gPtrAmt * 0.40 * ao;
    }
    float haze = 1.0 - exp(-0.10 * max(tHit - camDist + 0.9, 0.0));
    col = mix(lit, sky, haze);
  } else if (satAmt > 0.05) {
    // Nearest satellite whose bounding sphere this ray meets, then one short march.
    float best = 1e4, root = 0.0, along = 0.0, sr = 1.0, fi = 0.0;
    vec3 oc = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      vec4 S = satellite(i);
      float k = float(i);
      vec2 at = S.xy * ext / vec2(1.78, 1.0);
      float satOrb = 0.044 * iMel * sin(uInstPhase.y * 0.75 + 1.3 * k) + 0.036 * iChord * cos(uInstPhase.z * 0.55 + 0.9 * k);
      float satBob = 0.055 * iPitch + 0.040 * iMel * cos(uInstPhase.y * 0.90 + 1.7 * k) + 0.024 * iBass * sin(uInstPhase.x * 0.65 + k);
      at += vec2(-0.022 * S.z * sin(yaw) + satOrb, 0.022 * sin(0.45 * T + 1.7 * k) + satBob);
      if (gRiftAmt > 0.0) {
        vec2 dSat = at - riftSp;
        float rSat = sqrt(dot(dSat, dSat) + 0.025);
        float orbDir = (mod(k, 2.0) < 0.5 ? 1.0 : -1.0) * (rs1 >= 0.0 ? 1.0 : -1.0);
        float orbSweep = sat(gRiftAmt) * (0.55 + 0.85 * min(uRift.z, 3.2)) / (0.42 + 0.48 * rSat);
        float satShock = exp(-7.0 * (rSat - uRiftMeta.z) * (rSat - uRiftMeta.z)) * sat(gRiftAmt);
        dSat = rot(orbDir * orbSweep * (0.85 + 0.40 * fract(0.37 * k + 0.11 * gRiftSeed))) * dSat;
        dSat *= 1.0 + 0.24 * satShock - 0.10 * gRiftTear / (0.5 + rSat);
        at = riftSp + dSat;
      }
      vec3 o = vec3(-at * 0.52 * S.z, S.z);
      float q = dot(o, rv), dq = q * q - dot(o, o) + S.w * S.w;
      if (dq > 0.0 && S.z < best) { best = S.z; root = sqrt(dq); along = q; sr = S.w; oc = o; fi = k; }
    }
    if (best < 1e3) {
      float k = 1.50 / sr;
      float satSpin = (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0);
      mat2 mS = rot(0.9 * fi + 0.10 * T * satSpin + 0.30 * iMel * sin(uInstPhase.y * 0.42 + fi) + 2.4 * gRiftAmt * satSpin * min(uRift.z, 3.5));
      vec3 lo = oc * k, ld = rv;
      lo.yz = mP * lo.yz; ld.yz = mP * ld.yz;
      lo.xz = mS * (mY * lo.xz); ld.xz = mS * (mY * ld.xz);
      vec3 lk = key;
      lk.xz = mS * lk.xz;
      float t = (-along - root) * k, tMax = (-along + root) * k, m = 1.0;
      float pix = px * best * k;
      bool found = false;
      for (int i = 0; i < 26; i++) {
        m = satMap(lo + ld * t);
        if (m < 0.5 * pix) { found = true; break; }
        t += 0.95 * m;
        if (t > tMax) break;
      }
      if (found) {
        vec3 p = lo + ld * t, n = vec3(0.0);
        for (int i = 0; i < 5; i++) {
          // Taps 0 to 3 give the normal, tap 4 gives the occlusion along it.
          if (i < 4) { vec3 e = tetra(i); n += e * satMap(p + e * max(0.004, 0.6 * pix)); }
          else { n = unit(n); m = sat(satMap(p + n * 0.16) / 0.16); }
        }
        vec3 q = p + vec3(0.0, gCy - gYp, 0.0);
        float strata = 0.90 + 0.10 * step(0.5, fract(p.y / 0.11));
        vec3 stone = mix(cP, cS, 0.18 + 0.30 * fract(0.618 * fi)) * strata;
        vec3 lit = stone * (sun * sat(dot(n, lk)) * (0.35 + 0.65 * m) + fill * (0.55 + 0.45 * n.y) * (0.25 + 0.75 * m));
        lit += heartTint * exp(-7.0 * dot(q, q)) * max(glow, 0.65 * sat(gRiftAmt)) * (day > 0.5 ? 0.9 : 1.6) * (0.8 + 0.42 * hit.y + 0.62 * iChord + 0.52 * iMel + 1.15 * gRiftAmt);
        col = mix(lit, sky, 1.0 - satAmt * exp(-0.062 * max(best - 3.0, 0.0)));
      }
    }
  }

  // Soft air glow around the heart wherever the ray actually reaches the chamber.
  vec3 hc = vec3(0.0, gYp - gCy, 0.0) - ro;
  float th = dot(hc, rd);
  if (tHit > th - 0.16) {
    float d2 = max(dot(hc, hc) - th * th, 0.0);
    col += heartTint * exp(-34.0 * d2) * max(glow, 0.65 * sat(gRiftAmt)) * (0.16 + 0.10 * uResonance + 0.12 * hit.x + 0.34 * iChord + 0.28 * iMel + 0.45 * gRiftAmt) * (day > 0.5 ? 0.55 : 1.2);
  }

  if (day > 0.5) {
    col *= 0.92 + 0.12 * uLight;
    color = vec4(paperCap(col), 1.0);
  } else {
    col *= 0.85 + 0.40 * uLight + 0.08 * hit.w;
    color = vec4(clamp(col, vec3(0.0), vec3(2.2)), 1.0);
  }
}
`;

// =========================================================================
// 36. CELESTIAL DRAFT (after @meditatecolor / Eugene Von Bruenchenhein 1964-67)
// Every plate is a table of parts: woven fans, tapered ink legs, bead chains, dials,
// pen strings and calligraphic plumes. The fan weave carries its own analytic gradients,
// so each diamond has a one pixel edge at any distance from the apex.
// p0 plate (0 star-spire on legs, 1 dual fan checkerboard, 2 planetary bead crown,
//           3 curved fountain plumes, 4 inverted pendulum shrine, 5 twin compass lanterns,
//           6 cathedral loom grid, 7 solar sextant chart, 8 nocturnal blueprint spire, 9 ochre filigree pagoda)
// p1 ray count  p2 checkerboard rows  p3 beads  p4 plumes and pen hatching
// p5 paper grain  p6 night (0 archival paper, 1 dark sheet)  p7 symmetry (below 0.5 the plate leans)
// =========================================================================
const DRAFT = `${PRELUDE}
float gInk, gFill, gDot;   // ruled line, woven diamond and pearl coverage
vec4 gPig;                 // premultiplied pigment wash
float gRiftP, gRiftShock, gRiftTear, gRiftSeed, gRiftDist;
vec2 gRiftQ;

vec2 sdSeg(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return vec2(length(pa - ba * h), h);
}

float sdTri(vec2 p, vec2 a, vec2 b, vec2 c){
  vec2 e0 = b - a, e1 = c - b, e2 = a - c;
  vec2 v0 = p - a, v1 = p - b, v2 = p - c;
  vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / max(dot(e0, e0), 1e-6), 0.0, 1.0);
  vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / max(dot(e1, e1), 1e-6), 0.0, 1.0);
  vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / max(dot(e2, e2), 1e-6), 0.0, 1.0);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)),
                   vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))),
                   vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(max(d.x, 0.0)) * sign(d.y);
}

// Square wave of period 2 with an edge exactly g wide (g = change of u per pixel).
float square(float u, float g){
  return clamp((0.5 - abs(2.0 * fract(0.5 * u + 0.25) - 1.0)) / max(0.5 * g, 1e-4), -1.0, 1.0);
}

// Woven fan: apex A, base B..C. Rays converge on A, black diamonds alternate with pigment.
void fan(vec2 p, vec2 A, vec2 B, vec2 C, float rays, float rows, float px, float phase, int seed){
  vec2 v0 = B - A, v1 = C - A, vp = p - A;
  float det = v0.x * v1.y - v0.y * v1.x;
  if (abs(det) < 1e-4) return;
  float triD = sdTri(p, A, B, C);
  if (triD > 0.02) return;
  float pen = max(0.0024, 0.75 * px);
  gInk = max(gInk, lineAA(triD, pen, px));
  float cov = fillAA(triD, px);
  if (cov <= 0.0) return;

  vec2 g1 = vec2(v1.y, -v1.x) / det, g2 = vec2(-v0.y, v0.x) / det, gR = g1 + g2;
  float b1 = dot(vp, g1);
  float rad = clamp(b1 + dot(vp, g2), 1e-3, 1.0);
  float fu = sat(b1 / rad);
  vec2 gF = (g1 - fu * gR) / rad;

  float rc = fu * rays, cc = rad * rows - phase;
  float rayGrad = max(rays * length(gF), 1e-4);
  float rule = lineAA((0.5 - abs(fract(rc) - 0.5)) / rayGrad, 0.6 * pen, px);
  rule *= 1.0 - smoothstep(0.22, 0.55, rayGrad * px);

  float gu = length(rays * gF + rows * gR) * px, gv = length(rays * gF - rows * gR) * px;
  float u = rc + cc, v = rc - cc;
  float chk = 0.5 + 0.5 * square(u, gu) * square(v, gv);
  chk = mix(chk, 0.5, smoothstep(0.45, 0.95, max(gu, gv)));
  float invWave = 0.0;
  if (gRiftP > 0.0) {
    float sDel = gRiftDist - gRiftShock;
    float band = smoothstep(-0.62, -0.06, sDel) * (1.0 - smoothstep(-0.02, 0.07, sDel));
    float rip = 0.5 + 0.5 * cos(18.0 * sDel);
    float coreInv = exp(-7.0 * gRiftDist * gRiftDist) * sat(gRiftTear);
    invWave = sat((band * (0.45 + 0.55 * rip) + coreInv) * sat(gRiftP * 1.15));
    chk = mix(chk, 1.0 - chk, invWave);
  }
  float rg = max(length(gR) * px, 1e-5);
  float zone = cov * sat((rad - 0.20) / rg + 0.5) * sat((0.93 - rad) / rg + 0.5);

  vec3 h = h3(ivec3(int(floor(u)), int(floor(v)), seed));
  float hp = fract(h.x + invWave * fract(0.37 * gRiftSeed));
  vec3 tint = hp < 0.30 ? cA : hp < 0.56 ? cS : mix(cA, cS, 0.5) * 0.86;
  float hatShim = 0.55 * instB().x + 0.45 * instA().z;
  float cad = 0.5 + 0.5 * sin(uInstPhase.w * 2.4 + h.z * TAU * 2.0 + h.x * 4.0);
  float wash = zone * (1.0 - chk) * step(h.x, 0.78) * (0.80 + 0.18 * h.z) * (1.0 + hatShim * 0.38 * (cad - 0.30));
  wash = sat(wash);
  gPig = gPig * (1.0 - wash) + vec4(tint * wash, wash);
  gFill = max(gFill, zone * chk * (h.y > 0.86 ? 0.42 : 1.0) * (1.0 - 0.28 * sat(hatShim) * cad));
  gInk = max(gInk, cov * rule * 0.92);
  float bound = min(abs(rad - 0.20), abs(rad - 0.93)) / max(length(gR), 1e-4);
  gInk = max(gInk, cov * lineAA(bound, 0.7 * pen, px));
}

// Concentric pearl: black rim, paper ring, black core. Collapses to a clean dot when tiny.
float pearl(float l, float r, float px){
  float solid = fillAA(l - r, px);
  float ring = solid - fillAA(l - 0.70 * r, px) + fillAA(l - 0.40 * r, px);
  return mix(solid, ring, smoothstep(3.5, 6.0, r / max(px, 1e-6)));
}

// Beads threaded on a string and shrinking toward its end; only the nearest bead is evaluated.
void chain(vec2 p, vec2 a, vec2 b, float n, float r, float px, float T){
  if (n < 0.5) return;
  vec2 s = sdSeg(p, a, b);
  gInk = max(gInk, lineAA(s.x, max(0.0013, 0.55 * px), px));
  float k = clamp(floor(s.y * n), 0.0, n - 1.0);
  float t = (k + 0.5 + 0.10 * sin(0.8 * T + 1.3 * k) + 0.24 * clamp(uInstA.w, 0.0, 1.2) * sin(uInstPhase.y * 0.90 + 1.4 * k)) / n;
  gDot = max(gDot, pearl(length(p - mix(a, b, t)), r * (1.0 - 0.55 * k / n), px));
}

// Exact distance to a circular arc that starts at the origin going straight up and bends to +x.
float sdArc(vec2 v, float R, float phi, out float t){
  vec2 c = vec2(v.x - R, v.y);
  float th = ang(vec2(-c.x, c.y));
  t = th / phi;
  if (th >= 0.0 && th <= phi) return abs(length(c) - R);
  float ds = length(v), de = length(c - R * vec2(-cos(phi), sin(phi)));
  t = de < ds ? 1.0 : 0.0;
  return min(ds, de);
}

// One calligraphic plume: straight stem flowing into a true arc, tapered nib, pen feathers, ink berry.
void plume(vec2 p, vec2 base, float tilt, float H, float R, float phi, float hatch, float px, float berry){
  vec2 v = rot(tilt) * (p - base);
  float t;
  float da = sdArc(v - vec2(0.0, H), R, phi, t);
  vec2 st = sdSeg(v, vec2(0.0), vec2(0.0, H));
  gInk = max(gInk, fillAA(st.x - max(mix(0.0060, 0.0044, st.y), 0.6 * px), px));
  gInk = max(gInk, fillAA(da - max(mix(0.0044, 0.0014, t), 0.6 * px), px));
  vec2 c = v - vec2(R, H);
  float rr = length(c);
  if (hatch > 0.01 && t > 0.0 && t < 1.0 && rr > R && rr < R + 0.07) {
    float len = 0.058 * sin(PI * t) * hatch;
    float n = floor(9.0 + 46.0 * R);
    float d = abs(fract(t * n) - 0.5) * phi * rr / n;
    gInk = max(gInk, lineAA(d, max(0.0010, 0.5 * px), px) * fillAA(rr - R - len, px) * 0.85);
  }
  vec2 tip = vec2(R - R * cos(phi), H + R * sin(phi));
  gDot = max(gDot, pearl(length(v - tip), berry, px));
}

// Graduated instrument circle.
void dial(vec2 v, float R, float n, float px){
  if (R <= 0.0) return;
  float r = length(v), pen = max(0.0017, 0.6 * px);
  gInk = max(gInk, max(lineAA(r - R, pen, px), lineAA(r - R + 0.026, 0.7 * pen, px) * 0.8));
  float d = abs(fract(ang(v) / TAU * n) - 0.5) * TAU * r / max(n, 1.0);
  gInk = max(gInk, lineAA(d, 0.7 * pen, px) * fillAA(abs(r - R + 0.013) - 0.013, px));
}

#define TRI(ax, ay, bx, by, cx, cy) { A = vec2(ax, ay); B = vec2(bx, by); C = vec2(cx, cy); }
#define SEG(ax, ay, bx, by, wa, wb) { A = vec2(ax, ay); B = vec2(bx, by); W = vec2(wa, wb); }

// b breathes the towers, w sways the wings. A part that is not set stays degenerate and is skipped.
void fanDef(int plan, int i, float b, float w, out vec2 A, out vec2 B, out vec2 C){
  A = vec2(0.0); B = vec2(0.0); C = vec2(0.0);
  if (plan == 0) {
    if (i == 0) TRI(0.0, 0.62 + b, 0.0, 0.02, 0.20, 0.02)
    else if (i == 1) TRI(0.0, -0.34, 0.0, 0.02, 0.20, 0.02)
    else if (i == 2) TRI(0.44 + 0.3 * w, 0.52 + 0.6 * b, 0.20, 0.02, 0.50, 0.08)
    else if (i == 3) TRI(1.00 + 0.3 * b, 0.36 + w, 0.50, 0.08, 0.47, 0.28)
    else if (i == 4) TRI(1.14 + 0.3 * b, -0.04 + w, 0.50, 0.08, 0.46, -0.14)
    else if (i == 5) TRI(0.42, -0.36, 0.20, 0.02, 0.50, 0.08)
  } else if (plan == 1) {
    if (i == 0) TRI(0.10, -0.62, 0.20, 0.56 + 0.5 * b, 0.70, 0.44 + 0.4 * b)
    else if (i == 1) TRI(0.10, -0.62, 0.70, 0.44 + 0.4 * b, 1.08, 0.06)
    else if (i == 2) TRI(0.10, -0.62, 1.08, 0.06, 1.16, -0.46)
    else if (i == 3) TRI(0.0, 0.74 + b, 0.0, -0.10, 0.09, -0.10)
    else if (i == 4) TRI(0.0, -0.80, 0.0, -0.10, 0.09, -0.10)
  } else if (plan == 2) {
    if (i == 0) TRI(0.0, 0.10 + b, 0.0, -0.40, 0.17, -0.40)
    else if (i == 1) TRI(0.0, -0.80, 0.0, -0.40, 0.17, -0.40)
    else if (i == 2) TRI(0.98 + 0.3 * b, -0.50 + w, 0.17, -0.40, 0.13, -0.56)
    else if (i == 3) TRI(0.62, -0.78, 0.17, -0.48, 0.40, -0.48)
  } else if (plan == 3) {
    if (i == 0) TRI(0.0, -0.84, 0.0, -0.32, 0.26, -0.32)
    else if (i == 1) TRI(0.60 + 0.4 * w, -0.70, 0.26, -0.32, 0.12, -0.58)
    else if (i == 2) TRI(1.10 + 0.3 * b, -0.42 + w, 0.26, -0.32, 0.42, -0.52)
    else if (i == 3) TRI(0.0, 0.02 + 0.5 * b, 0.0, -0.32, 0.10, -0.32)
  } else if (plan == 4) {
    if (i == 0) TRI(0.0, -0.56 - 0.6 * b, 0.0, 0.16, 0.26, 0.16)
    else if (i == 1) TRI(0.0, 0.60, 0.0, 0.16, 0.26, 0.16)
    else if (i == 2) TRI(0.54, -0.30 - 0.4 * b, 0.40, 0.28, 0.68, 0.28)
    else if (i == 3) TRI(0.54, 0.60, 0.40, 0.28, 0.68, 0.28)
    else if (i == 4) TRI(0.98, 0.02 - 0.3 * b, 0.86, 0.42, 1.10, 0.42)
    else if (i == 5) TRI(0.98, 0.60, 0.86, 0.42, 1.10, 0.42)
  } else if (plan == 5) {
    if (i == 0) TRI(0.62, 0.70 + 0.5 * b, 0.40, 0.04, 0.84, 0.04)
    else if (i == 1) TRI(0.62, -0.62 - 0.5 * b, 0.40, 0.04, 0.84, 0.04)
    else if (i == 2) TRI(0.0, 0.52 + b, 0.0, 0.04, 0.11, 0.04)
    else if (i == 3) TRI(0.0, -0.44 - b, 0.0, 0.04, 0.11, 0.04)
    else if (i == 4) TRI(1.22 + 0.2 * b, 0.04 + w, 0.86, 0.17, 0.86, -0.09)
    else if (i == 5) TRI(0.13, 0.04, 0.38, 0.17, 0.38, -0.09)
  } else if (plan == 6) {
    if (i == 0) TRI(0.0, 0.72 + b, 0.0, -0.46, 0.22, -0.46)
    else if (i == 1) TRI(0.38, 0.50 + 0.8 * b, 0.25, -0.46, 0.51, -0.46)
    else if (i == 2) TRI(0.67, 0.28 + 0.6 * b, 0.54, -0.46, 0.80, -0.46)
    else if (i == 3) TRI(0.95, 0.06 + 0.4 * b, 0.83, -0.46, 1.07, -0.46)
    else if (i == 4) TRI(1.18, -0.16 + 0.2 * b, 1.10, -0.46, 1.27, -0.46)
  } else if (plan == 7) {
    if (i == 0) TRI(0.0, 0.84 + 0.3 * b, 0.0, 0.40, 0.17, 0.40)
    else if (i == 1) TRI(0.0, 0.15, 0.0, 0.40, 0.17, 0.40)
    else if (i == 2) TRI(0.34, 0.59 + 0.2 * b, 0.17, 0.40, 0.21, 0.36)
  } else if (plan == 8) {
    if (i == 0) TRI(0.0, 0.70 + b, 0.0, 0.06, 0.13, 0.06)
    else if (i == 1) TRI(0.0, -0.18, 0.0, 0.06, 0.13, 0.06)
    else if (i == 2) TRI(0.0, -0.18, 0.0, -0.56, 0.24, -0.56)
    else if (i == 3) TRI(0.32, 0.42 + 0.7 * b, 0.25, -0.08, 0.40, -0.08)
    else if (i == 4) TRI(0.32, -0.30, 0.25, -0.08, 0.40, -0.08)
    else if (i == 5) TRI(0.62, 0.16 + 0.5 * b, 0.55, -0.22, 0.70, -0.22)
  } else {
    if (i < 5) {
      float k = float(i), y = 0.46 - 0.255 * k + 0.4 * b * (1.0 - 0.2 * k);
      TRI(0.0, y + 0.23, 0.0, y, 0.22 + 0.15 * k, y)
    }
  }
}

// Bold tapered legs, stilts and crowning needles: W = half widths at A and at B.
void legDef(int plan, int i, float b, float w, out vec2 A, out vec2 B, out vec2 W){
  A = vec2(0.0); B = vec2(0.0); W = vec2(0.0);
  if (plan == 0) {
    if (i == 0) SEG(0.0, 0.61 + b, 0.0, 0.80 + 0.4 * b, 0.008, 0.001)
    else if (i == 1) SEG(0.20, 0.01, 0.30, -0.84, 0.021, 0.003)
    else if (i == 2) SEG(0.50, 0.07, 0.74, -0.84, 0.021, 0.003)
    else if (i == 3) SEG(0.0, -0.32, 0.0, -0.84, 0.014, 0.003)
    else if (i == 4) SEG(0.44 + 0.3 * w, 0.51 + 0.6 * b, 0.45 + 0.4 * w, 0.74 + 0.6 * b, 0.007, 0.001)
    else if (i == 5) SEG(0.42, -0.35, 0.46, -0.84, 0.011, 0.002)
  } else if (plan == 1) {
    if (i == 0) SEG(0.0, 0.73 + b, 0.0, 0.87, 0.007, 0.001)
    else if (i == 1) SEG(0.10, -0.60, 0.22, -0.86, 0.022, 0.003)
    else if (i == 2) SEG(1.16, -0.45, 1.20, -0.86, 0.013, 0.002)
    else if (i == 3) SEG(0.10, -0.62, 1.16, -0.46, 0.013, 0.004)
  } else if (plan == 2) {
    if (i == 0) SEG(0.17, -0.40, 0.30, -0.88, 0.020, 0.003)
    else if (i == 1) SEG(0.0, 0.09 + b, 0.0, 0.72, 0.010, 0.001)
    else if (i == 2) SEG(0.62, -0.77, 0.64, -0.90, 0.009, 0.002)
    else if (i == 3) SEG(0.98 + 0.3 * b, -0.50 + w, 1.24, -0.52 + w, 0.008, 0.001)
  } else if (plan == 3) {
    if (i == 0) SEG(0.0, -0.32, 1.20, -0.32, 0.013, 0.002)
    else if (i == 1) SEG(0.60 + 0.4 * w, -0.68, 0.66, -0.90, 0.011, 0.002)
    else if (i == 2) SEG(0.12, -0.58, 0.24, -0.90, 0.016, 0.003)
  } else if (plan == 4) {
    if (i == 0) SEG(0.0, 0.62, 1.26, 0.62, 0.017, 0.008)
    else if (i == 1) SEG(1.18, 0.62, 1.26, -0.88, 0.021, 0.003)
    else if (i == 2) SEG(0.0, -0.55 - 0.6 * b, 0.0, -0.68 - 0.6 * b, 0.008, 0.003)
    else if (i == 3) SEG(0.54, -0.29 - 0.4 * b, 0.54, -0.50 - 0.4 * b, 0.007, 0.001)
    else if (i == 4) SEG(0.98, 0.03 - 0.3 * b, 0.98, -0.20 - 0.3 * b, 0.007, 0.001)
    else if (i == 5) SEG(0.0, 0.62, 0.0, 0.86, 0.013, 0.001)
    else if (i == 6) SEG(0.54, 0.62, 0.54, 0.78, 0.010, 0.001)
  } else if (plan == 5) {
    if (i == 0) SEG(0.62, 0.69 + 0.5 * b, 0.62, 0.86, 0.007, 0.001)
    else if (i == 1) SEG(0.62, -0.60 - 0.5 * b, 0.62, -0.88, 0.016, 0.003)
    else if (i == 2) SEG(0.40, 0.04, 0.34, -0.88, 0.016, 0.003)
    else if (i == 3) SEG(0.84, 0.04, 0.92, -0.88, 0.016, 0.003)
    else if (i == 4) SEG(0.0, 0.51 + b, 0.0, 0.80, 0.007, 0.001)
  } else if (plan == 6) {
    if (i == 0) SEG(0.0, 0.71 + b, 0.0, 0.88, 0.007, 0.001)
    else if (i == 1) SEG(0.235, -0.46, 0.235, -0.86, 0.017, 0.006)
    else if (i == 2) SEG(0.525, -0.46, 0.525, -0.86, 0.017, 0.006)
    else if (i == 3) SEG(0.815, -0.46, 0.815, -0.86, 0.017, 0.006)
    else if (i == 4) SEG(1.085, -0.46, 1.085, -0.86, 0.017, 0.006)
    else if (i == 5) SEG(0.0, -0.475, 1.32, -0.475, 0.013, 0.007)
    else if (i == 6) SEG(0.38, 0.49 + 0.8 * b, 0.38, 0.64 + 0.8 * b, 0.007, 0.001)
  } else if (plan == 7) {
    if (i == 0) SEG(0.0, 0.83 + 0.3 * b, 0.0, 0.92, 0.007, 0.001)
    else if (i == 1) SEG(0.0, 0.0, 0.0, 0.15, 0.003, 0.009)
    else if (i == 2) SEG(0.17, 0.40, 0.46, 0.80, 0.010, 0.001)
  } else if (plan == 8) {
    if (i == 0) SEG(0.0, 0.69 + b, 0.0, 0.88, 0.007, 0.001)
    else if (i == 1) SEG(0.24, -0.56, 0.36, -0.88, 0.019, 0.003)
    else if (i == 2) SEG(0.0, -0.56, 0.0, -0.88, 0.013, 0.003)
    else if (i == 3) SEG(0.32, 0.41 + 0.7 * b, 0.32, 0.60 + 0.7 * b, 0.006, 0.001)
    else if (i == 4) SEG(0.62, 0.15 + 0.5 * b, 0.62, 0.34 + 0.5 * b, 0.006, 0.001)
    else if (i == 5) SEG(0.12, -0.10, 0.80, -0.24, 0.007, 0.002)
  } else {
    if (i == 0) SEG(0.0, 0.68 + 0.4 * b, 0.0, 0.88, 0.011, 0.001)
    else if (i == 1) SEG(0.14, -0.56, 0.20, -0.88, 0.017, 0.004)
    else if (i == 2) SEG(0.44, -0.56, 0.54, -0.88, 0.017, 0.004)
    else if (i == 3) SEG(0.72, -0.56, 0.86, -0.88, 0.017, 0.004)
  }
}

// Bead chains: W.x = number of beads, W.y = first bead radius.
void beadDef(int plan, int i, float b, float w, out vec2 A, out vec2 B, out vec2 W){
  A = vec2(0.0); B = vec2(0.0); W = vec2(0.0);
  if (plan == 0) {
    if (i == 0) SEG(0.24, -0.08, 0.52, -0.80, 7.0, 0.030)
    else if (i == 1) SEG(0.52, 0.08, 1.24, 0.16 + w, 8.0, 0.024)
    else if (i == 2) SEG(0.10, 0.36 + b, 0.40, 0.80, 5.0, 0.022)
    else if (i == 3) SEG(0.56, -0.10, 1.10, -0.66, 7.0, 0.026)
  } else if (plan == 1) {
    if (i == 0) SEG(0.16, -0.66, 1.10, -0.80, 11.0, 0.026)
    else if (i == 1) SEG(0.06, 0.60, 0.06, 0.0, 8.0, 0.012)
  } else if (plan == 2) {
    if (i == 0) SEG(0.24, -0.62, 1.10, -0.76, 9.0, 0.026)
  } else if (plan == 3) {
    if (i == 0) SEG(0.30, -0.37, 1.30, -0.66 + w, 10.0, 0.028)
    else if (i == 1) SEG(0.30, -0.62, 0.92, -0.86, 7.0, 0.023)
  } else if (plan == 4) {
    if (i == 0) SEG(0.27, 0.60, 0.27, -0.42, 11.0, 0.026)
    else if (i == 1) SEG(0.77, 0.60, 0.77, -0.16, 9.0, 0.023)
    else if (i == 2) SEG(0.06, 0.66, 1.10, 0.80, 10.0, 0.018)
  } else if (plan == 5) {
    if (i == 0) SEG(0.05, -0.50, 0.32, -0.80, 5.0, 0.026)
    else if (i == 1) SEG(0.98, -0.40, 1.26, -0.80, 5.0, 0.026)
    else if (i == 2) SEG(0.98, 0.46, 1.26, 0.78, 5.0, 0.022)
  } else if (plan == 6) {
    if (i == 0) SEG(0.02, -0.66, 1.30, -0.66, 18.0, 0.022)
    else if (i == 1) SEG(0.10, 0.80, 1.24, 0.02, 14.0, 0.018)
  } else if (plan == 7) {
    if (i == 0) SEG(0.20, 0.36, 0.40, 0.72, 5.0, 0.021)
  } else if (plan == 8) {
    if (i == 0) SEG(0.44, -0.30, 1.10, -0.70, 8.0, 0.022)
    else if (i == 1) SEG(0.80, -0.24, 0.80, 0.34, 7.0, 0.018)
  } else {
    if (i == 0) SEG(0.04, -0.72, 1.00, -0.72, 12.0, 0.024)
    else if (i == 1) SEG(0.92, -0.52, 0.92, 0.10, 8.0, 0.020)
  }
}

void main(){
  roles();
  float T = 0.47 * uTime + uPanini.z;
  vec4 hit = pulse();
  vec4 iA = instA();
  vec4 iB = instB();
  float iKick = iA.x, iBass = iA.y, iSnare = iA.z, iMel = iA.w;
  float iHat = iB.x, iChord = iB.y, iPoly = iB.w;
  float iPitch = (clamp(uInstB.z, 0.0, 1.0) - 0.45) * sat((iMel + iChord + iPoly) * 1.35);
  vec2 sp = (uv - 0.5) * 2.0 * extent();
  vec2 q = card(sp, 0.0);
  float px = max(0.5 * (length(dFdx(q)) + length(dFdy(q))), 1e-4);

  int plan = clamp(int(floor(uVar0.x + 0.5)), 0, 9);
  float rays = clamp(uVar0.y * (0.82 + 0.36 * uDensity), 5.0, 22.0);
  float rows = clamp(uVar0.z * (0.82 + 0.36 * uResonance), 4.0, 16.0);
  float beads = sat(uVar0.w), plumes = sat(uVar1.x), grainAmt = sat(uVar1.y);
  float night = sat(uVar1.z), mirrorFold = sat(uVar1.w);

  // The sheet dents softly toward the cursor. Exactly zero while idle.
  float ptr = hoverAmt();
  vec2 ptrQ = vec2(0.0);
  if (ptr > 0.0) {
    ptrQ = card((uPointer.xy - 0.5) * 2.0 * extent(), 0.0);
    vec2 dp = q - ptrQ;
    q -= dp * (0.10 * ptr * exp(-9.0 * dot(dp, dp)));
  }

  gRiftP = riftAmt();
  gRiftQ = vec2(0.0);
  gRiftShock = 0.0;
  gRiftTear = 0.0;
  gRiftSeed = uRiftMeta.x;
  gRiftDist = 1e3;
  if (gRiftP > 0.0) {
    gRiftQ = card((uRift.xy - 0.5) * 2.0 * extent(), 0.0);
    gRiftShock = uRiftMeta.z;
    gRiftTear = clamp(uRiftMeta.w, 0.0, 1.25);
    vec2 rq0 = q - gRiftQ;
    gRiftDist = sqrt(dot(rq0, rq0) + 1e-6);
    float sDel = gRiftDist - gRiftShock;
    float crest = exp(-26.0 * sDel * sDel) * sat(gRiftP);
    float portal = exp(-6.5 * gRiftDist * gRiftDist) * sat(gRiftTear);
    float sec8 = cos(8.0 * ang(rq0) + gRiftSeed) * smoothstep(0.0, 0.08, gRiftDist);
    float rSign = mod(floor(gRiftSeed), 2.0) < 0.5 ? 1.0 : -1.0;
    q += (rq0 / gRiftDist) * (0.045 * crest * (0.6 + 0.4 * sec8) - 0.065 * portal * gRiftDist);
    q = gRiftQ + rot(rSign * (0.18 * portal + 0.07 * crest * sec8)) * (q - gRiftQ);
  }

  float b = 0.045 * sin(0.52 * T) + 0.022 * hit.x + 0.016 * uAudio.x
          + 0.036 * iBass * sin(uInstPhase.x * 0.72) + 0.022 * iChord * cos(uInstPhase.z * 0.48)
          + 0.11 * sat(gRiftP) * sin(2.2 * uRift.z + 0.4);
  float w = 0.035 * sin(0.37 * T + 0.5 * uNeural.x)
          + 0.032 * iChord * sin(uInstPhase.z * 0.55) + 0.022 * iMel * sin(uInstPhase.y * 0.65)
          + 0.09 * sat(gRiftP) * cos(1.9 * uRift.z + gRiftSeed);

  // Unmeasurable wobble of a hand on a ruler.
  vec2 hand = q + 0.0032 * (vec2(vnoise(q * 4.3, 331), vnoise(q * 4.3 + 17.0, 337)) - 0.5);
  vec2 p = hand;
  if (mirrorFold < 0.5) p.x -= 0.14 * (p.y + 0.32);
  p.x = abs(p.x);
  if (plan == 7) {
    float sec = TAU / 6.0;
    float la = abs(mod(ang(hand) + 0.05 * T + 0.06 * iChord * sin(uInstPhase.z * 0.35) + 0.42 * sat(gRiftP) * sin(1.5 * uRift.z), sec) - 0.5 * sec);
    p = length(hand) * vec2(sin(la), cos(la));
  }

  gInk = 0.0; gFill = 0.0; gDot = 0.0; gPig = vec4(0.0);
  float pen = max(0.0016, 0.6 * px);
  float dialBreath = 0.024 * iChord * sin(uInstPhase.z * 0.58) + 0.018 * iBass * sin(uInstPhase.x * 0.50);

  // Construction dials lie under everything else.
  if (plan == 2) {
    // Planetary necklaces: four concentric strings of pearls crossed by radial spokes.
    vec2 v = p - vec2(0.0, -0.40);
    float r = length(v), th = ang(vec2(v.y, v.x));
    float upper = 1.0 - smoothstep(1.62, 1.64, th);
    float sd = (0.5 - abs(fract(th * 16.0 / PI) - 0.5)) * PI / 16.0 * r;
    gInk = max(gInk, lineAA(sd, 0.8 * pen, px) * upper * fillAA(abs(r - 0.72) - 0.41, px) * 0.85);
    for (int i = 0; i < 4; i++) {
      float k = float(i), R = 0.34 + 0.19 * k + 0.25 * b + 0.4 * dialBreath, da = 0.5 * PI / (4.0 + 2.0 * k);
      float glide = 0.38 * iMel * sin(uInstPhase.y * 0.85 + 1.1 * k) + 0.14 * iPitch;
      float j = clamp(floor(th / da - glide + 0.5), 0.0, 4.0 + 2.0 * k);
      float ab = clamp((j + glide) * da, 0.0, 0.5 * PI);
      float size = (0.026 + 0.008 * k) * (0.55 + 0.45 * beads) * (mod(j, 2.0) < 0.5 ? 1.0 : 0.60) * (1.0 + 0.14 * iMel);
      gInk = max(gInk, lineAA(r - R, pen, px) * upper);
      gDot = max(gDot, pearl(length(v - R * vec2(sin(ab), cos(ab))), size, px));
    }
  } else if (plan == 5) {
    dial(p - vec2(0.62, 0.04), 0.42 + dialBreath, 72.0, px);
    dial(p - vec2(0.62, 0.04), 0.50 + 0.7 * dialBreath, 24.0, px);
    dial(hand - vec2(0.0, 0.04), 0.17 + 0.5 * dialBreath, 36.0, px);
  } else if (plan == 7) {
    dial(hand, 0.88 + dialBreath, 180.0, px);
    dial(hand, 0.62 + 0.8 * dialBreath, 72.0, px);
    dial(hand, 0.28 + 0.5 * dialBreath, 48.0, px);
  } else if (plan == 8) {
    dial(hand - vec2(0.0, 0.06), 0.30 + 0.5 * dialBreath, 36.0, px);
    dial(hand - vec2(0.0, 0.06), 0.56 + 0.8 * dialBreath, 72.0, px);
    dial(hand - vec2(0.0, 0.06), 0.80 + dialBreath, 120.0, px);
  } else if (plan == 0) {
    dial(hand - vec2(0.0, 0.04), 0.66 + dialBreath, 90.0, px);
  }

  // Pen strings: antennae, guy wires, loom warp, root rays.
  if (plan == 1 || plan == 3 || plan == 6 || plan == 8) {
    for (int i = 0; i < 10; i++) {
      float k = float(i);
      vec2 a, c;
      float berry = 0.0;
      if (plan == 1) {
        a = mix(vec2(0.22, 0.56 + 0.5 * b), vec2(1.10, 0.02), (k + 0.5) / 10.0);
        vec2 dir = a - vec2(0.10, -0.62);
        a += 0.07 * sin(PI * (k + 0.5) / 10.0) * dir;
        c = a + dir * (0.13 + 0.035 * sin(0.6 * T + 1.9 * k)) / max(length(dir), 1e-3);
        berry = 0.014;
      } else if (plan == 3) {
        a = vec2(0.03, -0.33);
        c = vec2(0.10 + 0.115 * k, -0.86 + 0.030 * k + 0.012 * sin(0.7 * T + k));
        berry = 0.012;
      } else if (plan == 6) {
        a = vec2(0.0, 0.74 - 0.122 * k);
        c = vec2(0.16 + 0.118 * k, -0.46);
      } else {
        a = vec2(0.0, 0.68 + b);
        c = vec2(0.30 + 0.10 * k, -0.62);
      }
      gInk = max(gInk, lineAA(sdSeg(p, a, c).x, 0.75 * pen, px) * (plan == 1 ? 1.0 : 0.62));
      if (berry > 0.0) gDot = max(gDot, fillAA(length(p - c) - berry - 0.003 * hit.y, px));
    }
  }

  for (int i = 0; i < 6; i++) {
    vec2 A, B, C;
    fanDef(plan, i, b, w, A, B, C);
    float fDir = mod(float(i), 2.0) < 0.5 ? 1.0 : -1.0;
    float fanPh = 0.10 * T * fDir + 0.22 * iChord * sin(uInstPhase.z * 0.50 + float(i)) + 0.16 * iBass * sin(uInstPhase.x * 0.42);
    if (gRiftP > 0.0) {
      fanPh += 0.90 * sat(gRiftP) * sin(4.5 * gRiftDist - 3.8 * gRiftShock + float(i)) * exp(-2.2 * abs(gRiftDist - gRiftShock));
    }
    fan(p, A, B, C, rays * (i > 2 ? 0.78 : 1.0), rows * (i > 2 ? 0.85 : 1.0), px, fanPh, 401 + i);
  }

  for (int i = 0; i < 7; i++) {
    vec2 A, B, W;
    legDef(plan, i, b, w, A, B, W);
    if (W.x > 0.0) {
      vec2 s = sdSeg(p, A, B);
      gInk = max(gInk, fillAA(s.x - max(mix(W.x, W.y, s.y), 0.6 * px), px));
    }
  }

  if (beads > 0.05) {
    for (int i = 0; i < 4; i++) {
      vec2 A, B, W;
      beadDef(plan, i, b, w, A, B, W);
      chain(p, A, B, W.x, W.y * (0.50 + 0.50 * beads) * (1.0 + 0.10 * hit.y + 0.14 * iMel + 0.06 * iKick + 0.16 * sat(gRiftP)), px, T);
    }
  }

  // Fountains and filigree are true arcs, so they stay smooth at every size.
  float rFlare = sat(gRiftP * 1.15);
  if (plan == 3 || plan == 9 || plan == 2) {
    for (int i = 0; i < 7; i++) {
      float k = float(i), sway = 0.030 * sin(0.65 * T + 0.7 * k) + 0.025 * iMel * sin(uInstPhase.y * 0.65 + 0.8 * k);
      float plumeLift = 0.105 * iPitch + 0.030 * iMel * sin(uInstPhase.y * 0.80 + 0.7 * k);
      vec2 base = vec2(0.012 * k, -0.32);
      float tilt = 0.03 + 0.11 * k + sway + 0.14 * rFlare * sin(1.8 * uRift.z + 0.6 * k);
      float H = 0.93 - 0.118 * k + 0.5 * b + plumeLift + 0.22 * rFlare;
      float R = 0.06 + 0.054 * k + 0.018 * iPitch + 0.048 * rFlare, phi = 2.45 + 0.06 * k + 0.32 * rFlare;
      float berry = (0.017 + 0.002 * k) * (1.0 + 0.22 * rFlare);
      if (plan == 9) {
        if (i > 4) break;
        base = vec2(0.22 + 0.15 * k, 0.46 - 0.255 * k + 0.4 * b * (1.0 - 0.2 * k));
        tilt = 0.95 + sway - 0.16 * rFlare; H = 0.030 + 0.25 * plumeLift + 0.085 * rFlare; R = 0.034 + 0.005 * k + 0.024 * rFlare; phi = 2.9 + 0.20 * rFlare; berry = 0.010 * (1.0 + 0.28 * rFlare);
      } else if (plan == 2) {
        if (i > 2) break;
        base = vec2(0.17, -0.40);
        tilt = 1.20 + 0.22 * k + sway + 0.12 * rFlare; H = 0.46 + 0.13 * k + 0.8 * plumeLift + 0.18 * rFlare; R = 0.10 + 0.02 * k + 0.040 * rFlare; phi = 2.6 + 0.26 * rFlare; berry = 0.014 * (1.0 + 0.25 * rFlare);
      }
      plume(p, base, tilt, H, R, phi, max(plumes, 0.88 * rFlare) * (1.0 + 0.22 * iHat + 0.25 * rFlare), px, berry);
    }
  }
  // Click-rift dimensional fracture: concentric planetary bead rings, compass astrolabe & flaring fountain plumes!
  if (gRiftP > 0.0) {
    vec2 rq = hand - gRiftQ;
    float rr = sqrt(dot(rq, rq) + 1e-6);
    float ra = ang(rq);
    float shockEnv = sat(gRiftP * 1.15) * smoothstep(0.03, 0.12, gRiftShock) * (1.0 - smoothstep(2.10, 2.75, gRiftShock));
    if (shockEnv > 0.01) {
      gInk = max(gInk, lineAA(rr - gRiftShock, 0.85 * pen, px) * shockEnv);
      gInk = max(gInk, lineAA(rr - gRiftShock + 0.022, 0.60 * pen, px) * shockEnv * 0.75);
      float ticks = abs(fract(ra / TAU * 96.0) - 0.5) * TAU * rr / 96.0;
      gInk = max(gInk, lineAA(ticks, 0.60 * pen, px) * fillAA(abs(rr - gRiftShock + 0.011) - 0.011, px) * shockEnv);
      float nSpokes = 12.0 + 4.0 * floor(mod(gRiftSeed, 4.0));
      float spkD = abs(fract((ra + 0.12 * uRift.z) / TAU * nSpokes) - 0.5) * TAU * rr / nSpokes;
      float spkZone = smoothstep(0.05, 0.14, rr) * (1.0 - smoothstep(gRiftShock - 0.04, gRiftShock + 0.02, rr));
      gInk = max(gInk, lineAA(spkD, 0.55 * pen, px) * spkZone * sat(gRiftP) * 0.65);
    }
    // Three concentric planetary pearl-bead rings bursting outward along uRiftMeta.z (riftShockR)
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float Rb = gRiftShock - 0.135 * fi;
      float bFade = sat(gRiftP * 1.2) * smoothstep(0.04, 0.13, Rb) * (1.0 - smoothstep(2.05, 2.70, Rb));
      if (bFade > 0.01) {
        gInk = max(gInk, lineAA(rr - Rb, 0.65 * pen, px) * bFade * 0.80);
        float nb = 14.0 + 6.0 * fi + 2.0 * floor(mod(gRiftSeed, 3.0));
        float dirB = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
        float spinB = dirB * 0.42 * uRift.z + gRiftSeed * (0.61 + 0.17 * fi);
        float da = TAU / nb;
        float j = floor((ra - spinB) / da + 0.5);
        float ab = j * da + spinB;
        vec2 bp = Rb * vec2(cos(ab), sin(ab));
        float bRad = (0.025 - 0.004 * fi) * (0.65 + 0.35 * beads) * (mod(j, 2.0) < 0.5 ? 1.0 : 0.62) * bFade;
        gDot = max(gDot, pearl(length(rq - bp), bRad, px) * bFade);
      }
    }
    // Calligraphic fountain plumes flaring symmetrically from the dimensional compass fracture
    float inkBefore = gInk, dotBefore = gDot;
    vec2 plM = vec2(abs(rq.x), rq.y);
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float pTilt = 0.28 + 0.34 * fi + 0.08 * sin(1.9 * uRift.z + fi);
      float pH = (0.14 + 0.075 * fi) * rFlare;
      float pR = (0.062 + 0.030 * fi) * (0.55 + 0.55 * sat(gRiftTear + 0.35 * gRiftP)) * rFlare;
      plume(plM, vec2(0.015 * fi, -0.02), pTilt, pH, pR, 2.50 + 0.28 * rFlare, 0.92 * rFlare, px, (0.013 + 0.002 * fi) * rFlare);
    }
    float pFade = smoothstep(0.0, 0.16, rFlare);
    gInk = mix(inkBefore, gInk, pFade);
    gDot = mix(dotBefore, gDot, pFade);
  }
  if (plan == 9) {
    // Scalloped valance under every roof.
    for (int i = 0; i < 5; i++) {
      float k = float(i), y = 0.46 - 0.255 * k + 0.4 * b * (1.0 - 0.2 * k);
      float wide = 0.22 + 0.15 * k, cell = wide / (4.0 + 2.0 * k);
      vec2 v = vec2((fract(p.x / cell) - 0.5) * cell, y - p.y);
      if (v.y > -px && v.y < 0.06 && p.x < wide) {
        float l = length(v);
        gInk = max(gInk, lineAA(l - 0.47 * cell, pen, px));
        gDot = max(gDot, fillAA(l - 0.16 * cell, px));
      }
    }
  }

  // Double ruled sheet border and two weights of graph paper.
  vec2 edge = abs(hand) - vec2(1.42, 0.93);
  float frame = max(edge.x, edge.y);
  float inSheet = fillAA(frame, px);
  gInk = max(gInk * inSheet, max(lineAA(frame, max(0.0030, px), px), lineAA(frame + 0.018, pen, px) * inSheet));
  gFill *= inSheet; gDot *= inSheet; gPig *= inSheet;
  vec2 fine = (0.5 - abs(fract(q / 0.05) - 0.5)) * 0.05, bold = (0.5 - abs(fract(q / 0.25) - 0.5)) * 0.25;
  float graph = (0.13 + 0.05 * iChord + 0.03 * iBass) * max(lineAA(fine.x, 0.45 * px, px), lineAA(fine.y, 0.45 * px, px)) * (1.0 - smoothstep(0.004, 0.012, px));
  graph = max(graph, (0.26 + 0.08 * iChord) * max(lineAA(bold.x, 0.6 * px, px), lineAA(bold.y, 0.6 * px, px))) * inSheet;

  // Hover: a compass rose of fresh ink opens under the cursor.
  float rose = 0.0, roseLine = 0.0;
  if (ptr > 0.0) {
    vec2 v = rot(0.25 * T) * (q - ptrQ);
    float r = length(v), R = 0.20 * sat(ptr * 1.3);
    float sec = TAU / 8.0, a = ang(v);
    float cell = floor(a / sec + 0.5), side = a - cell * sec;
    float tipR = R * (mod(cell, 2.0) < 0.5 ? 1.0 : 0.62);
    vec2 f = r * vec2(cos(side), abs(sin(side)));
    vec2 notch = 0.24 * R * vec2(cos(0.5 * sec), sin(0.5 * sec));
    vec2 e = vec2(tipR, 0.0) - notch;
    float d = dot(f - notch, vec2(-e.y, e.x)) / max(length(e), 1e-4);
    float strength = sat(ptr * 1.6);
    rose = fillAA(d, px) * strength * (side > 0.0 ? 1.0 : 0.0);
    roseLine = max(lineAA(d, pen, px) * step(r, tipR + px), lineAA(r - 1.10 * R, pen, px)) * strength;
    roseLine = max(roseLine, lineAA(r - 1.22 * R, 0.7 * pen, px) * strength);
  }
  if (gRiftP > 0.0) {
    float rSpin = (mod(floor(gRiftSeed), 2.0) < 0.5 ? 1.0 : -1.0) * 0.48 * uRift.z + gRiftSeed;
    vec2 v = rot(rSpin) * (hand - gRiftQ);
    float r = length(v), R = (0.16 + 0.22 * gRiftTear) * sat(gRiftP * 1.2);
    float sec = TAU / 16.0, a = ang(v);
    float cell = floor(a / sec + 0.5), side = a - cell * sec;
    float tipR = R * (mod(cell, 2.0) < 0.5 ? 1.0 : 0.60);
    vec2 f = r * vec2(cos(side), abs(sin(side)));
    vec2 notch = 0.22 * R * vec2(cos(0.5 * sec), sin(0.5 * sec));
    vec2 e = vec2(tipR, 0.0) - notch;
    float d = dot(f - notch, vec2(-e.y, e.x)) / max(length(e), 1e-4);
    float strength = sat(gRiftP * 1.3) * inSheet;
    float rFill = fillAA(d, px) * strength;
    rose = max(rose, rFill * (side > 0.0 ? 1.0 : 0.0));
    float rWash = rFill * (side <= 0.0 ? 0.82 : 0.0);
    vec3 rTint = mod(cell, 2.0) < 0.5 ? cA : cS;
    gPig = gPig * (1.0 - rWash) + vec4(rTint * rWash, rWash);
    roseLine = max(roseLine, max(lineAA(d, pen, px) * step(r, tipR + px), lineAA(r - 1.08 * R, pen, px)) * strength);
    roseLine = max(roseLine, lineAA(r - 1.22 * R, 0.75 * pen, px) * strength);
    gDot = max(gDot, pearl(r, 0.14 * R, px) * strength);
  }

  float fibre = vnoise(q * vec2(19.0, 96.0), 301) + vnoise(q * vec2(86.0, 17.0), 307) - 1.0;
  float cloud = vnoise(q * 2.3 + vec2(3.1, -1.7), 311) - 0.5;
  float speck = h3(ivec3(ivec2(floor(uv * uSize)), 317)).x - 0.5;
  // Ink load varies a little along the stroke, as a dip pen does.
  float load = 1.0 - 0.13 * grainAmt * vnoise(q * 23.0, 341);

  if (night < 0.5) {
    vec3 sheet = cV * (1.0 + 0.030 * grainAmt * fibre + 0.075 * grainAmt * cloud + 0.016 * speck);
    float foxing = smoothstep(0.80, 0.93, vnoise(q * 6.1 + 41.0, 347)) * grainAmt;
    sheet = mix(sheet, sheet * vec3(0.92, 0.84, 0.70), 0.35 * foxing);
    sheet *= 1.0 - 0.10 * smoothstep(0.75, 1.75, length(q));
    vec3 col = mix(sheet, mix(cS, sheet, 0.25), graph);
    col = col * (1.0 - 0.90 * gPig.a) + 0.90 * gPig.rgb * (1.0 + 0.10 * fibre * grainAmt);
    col = mix(col, cP, max(gInk, gFill) * load);
    col = mix(col, mix(cP, cA, 0.16 + 0.30 * sat(hit.y)), gDot * load);
    col = mix(col, cP, max(rose, roseLine));
    col *= 0.94 + 0.10 * uLight;
    color = vec4(press(col), 1.0);
  } else {
    vec3 col = cV * (1.0 + 0.55 * cloud * grainAmt + 0.05 * fibre * grainAmt + 0.03 * speck);
    float lamp = 0.72 + 0.40 * uLight + 0.26 * hit.y + 0.18 * hit.w + 0.24 * iMel + 0.20 * iChord + 0.16 * iHat + 0.14 * iSnare;
    col += cS * graph * 0.42;
    col = mix(col, gPig.rgb * 0.34, 0.80 * gPig.a);
    col = mix(col, cP * 0.62 * lamp, gFill * load * 0.86);
    col = mix(col, cP * lamp, gInk * load);
    col = mix(col, cA * (lamp + 0.20 * hit.x + 0.22 * iMel), gDot);
    col = mix(col, cA * lamp, max(rose, roseLine));
    color = vec4(clamp(col, vec3(0.0), vec3(2.1)), 1.0);
  }
}
`;

// =========================================================================
// 37. GLYPH MELT (after @dlsputed "melting away")
// A large graphic emblem is drawn as crisp ink areas. A zooming grid of ornamental stamps runs
// across it and flips its inks inside every area, so the emblem reads from afar and the mandalas up close.
// The endless zoom never cross-fades two pictures: stamps grow and shrink as shapes, so edges stay sharp.
// p0 emblem (0 blinking eye, 1 spiral vortex, 2 wave crest, 3 crescent, 4 rose window,
//            5 azulejo star, 6 sun seal, 7 labyrinth, 8 lotus bloom, 9 twin loupes)
// p1 grid  p2 melt  p3 ink registration  p4 zoom wander  p5 ornament contrast
// p6 night (0 printed paper, 1 dark enamel)  p7 blink depth
// =========================================================================
const GLYPH_MELT = `${PRELUDE}
float star4(vec2 a, float tip){ return min(2.6 * a.x + a.y - tip, a.x + 2.6 * a.y - tip) * 0.35898; }

// Stamp library in a unit cell. Returns signed distances (outline, paper inlay, second-ink core).
vec3 stamp(vec2 f, int kind){
  vec2 a = abs(f);
  float r = length(f), th = ang(f);
  float sq = max(a.x, a.y), di = (a.x + a.y) * 0.70710678;
  if (kind == 0) {          // eight-petal rosette
    float w = cos(8.0 * th);
    return vec3((r - 0.40 - 0.055 * w) * 0.85, abs(r - 0.25 - 0.028 * w) - 0.024, r - 0.125);
  }
  if (kind == 1) {          // Tudor clover
    float l = length(a - vec2(0.195));
    return vec3(min(l - 0.185, di - 0.16), abs(l - 0.095) - 0.023, di - 0.082);
  }
  if (kind == 2) {          // stepped cross
    float arms = min(max(a.x - 0.14, a.y - 0.45), max(a.y - 0.14, a.x - 0.45));
    float vein = min(max(a.x - 0.052, a.y - 0.35), max(a.y - 0.052, a.x - 0.35));
    return vec3(min(arms, sq - 0.28), abs(vein) - 0.019, sq - 0.085);
  }
  if (kind == 3) {          // filigree star with a small diagonal star behind it
    vec2 d = abs(vec2(f.x + f.y, f.x - f.y)) * 0.70710678;
    return vec3(min(star4(a, 0.47), star4(d, 0.36)), abs(r - 0.125) - 0.021, r - 0.068);
  }
  if (kind == 4) {          // sacred knot of two interlaced squares
    float k1 = abs(sq - 0.275), k2 = abs(di - 0.275);
    return vec3(min(k1, k2) - 0.048, min(k1, k2) - 0.012, star4(a, 0.17));
  }
  if (kind == 5) {          // iris glyph
    float v = max(length(f - vec2(0.0, 0.30)), length(f + vec2(0.0, 0.30))) - 0.52;
    return vec3(v, max(v + 0.050, 0.150 - r), r - 0.092);
  }
  if (kind == 6) {          // lotus diamond with four seeds
    float seeds = length(a - vec2(0.27)) - 0.070;
    return vec3(min(di - 0.318, seeds), abs(di - 0.205) - 0.022, di - 0.115);
  }
  float spokes = 0.026 - r * abs(sin(6.0 * th)) / 6.0;   // scalloped wheel with twelve windows
  return vec3((r - 0.43 - 0.026 * cos(12.0 * th)) * 0.85, max(abs(r - 0.265) - 0.080, spokes), r - 0.105);
}

float vesica(vec2 p, float R, float h){ return max(length(p - vec2(0.0, h)), length(p + vec2(0.0, h))) - R; }

// Emblems. Signed distances: x dark figure, y first colour, z second colour, w calm zone.
vec4 emblem(int m, vec2 p, float T, float lid, float iPitch, float iChord, float iMel){
  float r = length(p), th = ang(p);
  vec2 a = abs(p);
  if (m == 0) {
    // Blinking eye: lid rim, lashes, brow, iris rings, pupil with a glint.
    float arch = 1.0 - min(p.x * p.x / 1.30, 1.0);
    float up = (0.52 * lid + 0.015) * arch, lo = -(0.40 * lid + 0.015) * arch;
    float e = max(max(p.y - up, lo - p.y) * 0.80, a.x - 1.12);
    float hy = p.y - up, sx = p.x * (1.0 - 0.60 * hy);
    float lash = max(abs(fract(6.5 * sx) - 0.5) / 6.5 - 0.030 * (1.0 - hy / 0.25), max(-hy, hy - 0.25));
    lash = max(lash, a.x - 0.98);
    float brow = max(abs(p.y - 0.86 + 0.24 * p.x * p.x) * 0.88 - 0.050 * (1.0 - 0.6 * min(a.x, 1.0)), a.x - 0.92);
    float irisR = clamp(0.385 + 0.042 * iPitch + 0.024 * iMel, 0.34, 0.44);
    float pupilR = clamp(0.170 + 0.024 * iChord, 0.14, 0.22);
    float pupil = max(max(r - pupilR, e), 0.050 - length(p - vec2(0.075, 0.080)));
    float limbus = max(abs(r - irisR) - 0.020, e);
    float dark = min(min(min(abs(e) - 0.034, lash), min(brow, pupil)), limbus);
    return vec4(dark, max(r - irisR, e), max(abs(r - (irisR - 0.115)) - 0.042, e), e);
  }
  if (m == 1) {
    // Two-armed logarithmic vortex.
    float ph = th / PI + 1.25 * log(r + 0.04) - 0.16 * T - 0.14 * iMel * sin(uInstPhase.y * 0.55);
    float k = (r + 0.02) / 1.42;
    float arm = (abs(fract(ph) - 0.5) - 0.20) * k;
    float second = (abs(fract(ph + 0.36) - 0.5) - 0.085) * k;
    return vec4(min(max(arm, 0.13 - r), r - 0.085), second, abs(r - 0.108) - 0.022, 1.0);
  }
  if (m == 2) {
    // Curling wave crest in front of a sun disc.
    float sea = -0.34 + (0.13 + 0.055 * iMel) * sin(1.7 * p.x + 0.55 * T + 0.45 * iPitch) + 0.05 * sin(3.9 * p.x - 0.4 * T);
    float body = (p.y - sea) * 0.88;
    vec2 c = p - vec2(-0.30, 0.04 + 0.06 * iPitch);
    float s = mod(ang(vec2(-c.x, c.y)) + 1.5, TAU) - 1.5;
    float t = clamp((s + 1.2) / 4.9, 0.0, 1.0), sc = mix(-1.2, 3.7, t);
    float R = 0.58 - 0.26 * t;
    vec2 at = R * vec2(-cos(sc), sin(sc));
    float curl = (s > -1.2 && s < 3.7 ? abs(length(c) - R) : length(c - at)) * 0.95 - mix(0.20, 0.018, t);
    float wave = min(body, curl);
    float bands = (abs(fract((p.y - sea) / 0.17) - 0.5) - 0.24) * 0.15;
    float sun = max(length(p - vec2(0.86, 0.46 + 0.05 * iChord)) - 0.29, -wave);
    return vec4(max(wave, -max(bands, body + 0.05)), max(bands, body + 0.05), sun, 1.0);
  }
  if (m == 3) {
    // Crescent with a halo and an evening star.
    float moon = max(r - 0.80, 0.665 - length(p - vec2(0.29, 0.10)));
    float star = star4(abs(rot(0.12 * sin(0.4 * T) + 0.18 * iMel * sin(uInstPhase.y * 0.7)) * (p - vec2(0.36, 0.12))), 0.42);
    return vec4(min(moon, star), abs(r - 0.91) - 0.026, length(p - vec2(0.36, 0.12)) - 0.31, 1.0);
  }
  if (m == 4) {
    // Rose window: twelve lancets, tracery rings and a central boss.
    float sec = TAU / 12.0, la = mod(th + 0.04 * T + 0.14 * iChord * sin(uInstPhase.z * 0.5) + 0.5 * sec, sec) - 0.5 * sec;
    vec2 v = r * vec2(sin(la), cos(la));
    float lancet = vesica(vec2(v.y - 0.60, v.x), 0.51, 0.40);
    float boss = r - 0.25 - 0.02 * iMel;
    float dark = min(min(abs(r - 0.93) - 0.030, abs(lancet) - 0.016), abs(boss) - 0.022);
    return vec4(dark, lancet, boss, 1.0);
  }
  if (m == 5) {
    // Azulejo: eight-point star, quarter circles meeting at the tile corners.
    float sq = max(a.x, a.y), di = (a.x + a.y) * 0.70710678;
    float star = min(sq, di) - 0.58 - 0.03 * iPitch;
    float inner = max(sq, di) - 0.27;
    float corner = abs(length(a - vec2(0.98, 0.98)) - 0.44) - 0.045;
    return vec4(min(min(abs(star) - 0.034, corner), inner), max(star, -inner), length(a - vec2(0.98, 0.98)) - 0.30, 1.0);
  }
  if (m == 6) {
    // Sun seal: sixteen flames, a double ring and a lotus core.
    float w = abs(fract(th * 16.0 / TAU + 0.06 * T + 0.08 * iChord * sin(uInstPhase.z * 0.5)) - 0.5);
    float flames = (r - 0.70 + 0.34 * w) * 0.72;
    float lotus = (r - 0.27 - 0.055 * cos(8.0 * th)) * 0.80;
    float dark = min(min(abs(r - 0.90) - 0.040, abs(r - 0.79) - 0.012), abs(r - 0.41) - 0.026);
    return vec4(dark, max(flames, 0.44 - r), lotus, 1.0);
  }
  if (m == 7) {
    // Walkable labyrinth: concentric walls, each with one slowly turning gate.
    float k = floor(r / 0.155);
    float wall = abs(r - (k + 0.5) * 0.155) - 0.036;
    float turn = 2.4 * k + (0.10 * T + 0.18 * iChord * sin(uInstPhase.z * 0.5)) * (mod(k, 2.0) < 0.5 ? 1.0 : -1.0);
    vec2 v = rot(turn) * p;
    wall = max(wall, 0.090 - length(vec2(v.x, min(v.y, 0.0))));
    wall = max(wall, max(r - 1.02, 0.155 - r));
    return vec4(wall, r - 0.96, r - 0.115, 1.0);
  }
  if (m == 8) {
    // Lotus bloom on two leaves.
    vec2 q = p - vec2(0.0, 0.10);
    float rq = length(q), tq = ang(q) + 0.03 * T + 0.08 * iMel * sin(uInstPhase.y * 0.6);
    float outer = (rq - 0.52 - 0.20 * abs(cos(4.0 * tq))) * 0.72;
    float inner = (rq - 0.30 - 0.12 * abs(sin(4.0 * tq))) * 0.72;
    float leaf = vesica(rot(0.42) * vec2(a.x - 0.82, p.y + 0.66), 0.62, 0.42);
    float dark = min(min(abs(outer) - 0.024, abs(inner) - 0.020), rq - 0.135);
    dark = min(dark, abs(leaf) - 0.020);
    return vec4(dark, min(max(outer, -inner), leaf), inner, 1.0);
  }
  // Twin loupes: two lenses linked into the sign of infinity.
  float l = length(vec2(a.x - 0.52, p.y));
  float ring = abs(l - 0.44) - 0.082;
  return vec4(min(ring, l - 0.115), max(l - 0.36, 0.115 - l), abs(l - 0.225) - 0.030, 1.0);
}

void main(){
  roles();
  float T = 0.47 * uTime + uPanini.z;
  vec4 hit = pulse();
  vec4 iA = instA();
  vec4 iB = instB();
  float iKick = iA.x, iBass = iA.y, iSnare = iA.z, iMel = iA.w;
  float iHat = iB.x, iChord = iB.y, iPoly = iB.w;
  float iPitch = (clamp(uInstB.z, 0.0, 1.0) - 0.45) * sat((iMel + iChord + iPoly) * 1.35);
  vec2 ext = extent();
  vec2 p0 = card((uv - 0.5) * 2.0 * ext, 0.0);
  vec2 p = p0;
  float px0 = max(0.5 * (length(dFdx(p0)) + length(dFdy(p0))), 1e-4);

  int kindOf = clamp(int(floor(uVar0.x + 0.5)), 0, 9);
  float grid = clamp(uVar0.y * (0.78 + 0.44 * uDensity), 3.0, 24.0);
  float cmyk = sat(uVar0.w), night = sat(uVar1.z);
  float ptr = hoverAmt();
  float rP = riftAmt();
  vec2 riftP = card((uRift.xy - 0.5) * 2.0 * ext, 0.0);
  float rShock = uRiftMeta.z;
  float rTear = clamp(uRiftMeta.w, 0.0, 1.25);
  float rSeed = uRiftMeta.x;

  // Jeweler's loupe: a smooth lens under the cursor. Its strength is exactly zero while idle.
  vec2 dp = p - card((uPointer.xy - 0.5) * 2.0 * ext, 0.0);
  float loupe = ptr * exp(-8.0 * dot(dp, dp));
  p -= dp * (0.42 * min(loupe, 1.2));

  // Click-rift swirling kaleidoscopic halftone vortex & multi-scale log-zoom shockwave ripples
  float rVortex = 0.0, rCrest = 0.0;
  if (rP > 0.0) {
    vec2 rp = p - riftP;
    float rDist = sqrt(dot(rp, rp) + 1e-5);
    float sDel = rDist - rShock;
    rVortex = sat(rP) * exp(-2.4 * rDist * rDist);
    rCrest = sat(rP) * exp(-16.0 * sDel * sDel);
    float kSym = 6.0 + 2.0 * floor(mod(rSeed, 3.0));
    float kPetal = cos(kSym * ang(rp) + rSeed + 1.5 * uRift.z) * smoothstep(0.0, 0.10, rDist);
    float swirlDir = mod(floor(rSeed), 2.0) < 0.5 ? 1.0 : -1.0;
    float swirlAng = swirlDir * (1.75 * rTear + 0.55 * sat(rP)) * exp(-2.2 * rDist * rDist)
                   + 0.30 * rCrest * kPetal;
    float logRip = 0.62 * sat(rTear) * exp(-3.6 * rDist * rDist)
                 + 0.42 * rCrest * (0.55 * cos(11.0 * sDel) + 0.45 * kPetal);
    p = riftP + (rot(swirlAng) * rp) * exp2(clamp(logRip, -0.75, 1.15));
    p.y += 0.20 * rVortex * (0.55 + 0.45 * sin(6.5 * rp.x + rSeed)) * smoothstep(0.02, 0.20, rDist);
  }

  // Viscous drips: columns of the picture slide down and stretch on bassline + uInstPhase.x.
  float meltCap = rP > 0.0 ? 1.24 : 1.08;
  float melt = clamp(sat(uVar0.z) * (0.70 + 0.35 * uResonance) + 0.06 * hit.x + 0.05 * uAudio.x + 0.16 * iBass + 0.08 * iKick + 0.22 * loupe + 0.46 * rVortex + 0.32 * rCrest, 0.0, meltCap);
  float colWave = 0.38 * iBass * sin(uInstPhase.x * 0.55);
  float column = vnoise(vec2(2.3 * p.x + 7.0, 0.11 * T + colWave), 601);
  float thread = vnoise(vec2(5.1 * p.x - 3.0, 0.07 * T + 5.0 - 0.28 * colWave), 607);
  float slide = 0.05 + 0.50 * column * column + 0.12 * thread * thread;
  p.y += melt * slide * (1.0 - smoothstep(-0.90, 0.55, p.y));
  p.x += 0.012 * melt * sin(4.0 * p.y - 0.8 * T) + 0.015 * iBass * sin(3.6 * p.y - uInstPhase.x * 0.90);

  // Edge width: mostly area preserving, so stretched drips keep their bite.
  vec2 gx = dFdx(p), gy = dFdy(p);
  float px = max(0.35 * 0.5 * (length(gx) + length(gy)) + 0.65 * sqrt(max(abs(gx.x * gy.y - gx.y * gy.x), 1e-10)), rP > 0.0 ? 0.42 * px0 : 1e-4);

  // Macro silhouette sways smoothly on melody + melodyPitch
  float emScl = 1.0 / (1.0 + 0.045 * iMel * sin(uInstPhase.y * 0.72) + 0.036 * iPitch);
  mat2 emRot = rot(0.052 * iMel * sin(uInstPhase.y * 0.48) + 0.030 * iPitch);
  vec2 pEm = emRot * (p * emScl);

  float lid = mix(1.0, 0.04 + 0.96 * smoothstep(-0.95, -0.62, sin(0.42 * T)), sat(uVar1.w));
  lid = clamp(lid * (1.0 + 0.05 * sin(0.9 * T) + 0.16 * iMel * sin(uInstPhase.y * 0.95) - 0.09 * iSnare * sat(uVar1.w)), 0.06, 1.28);
  vec4 E = emblem(kindOf, pEm, T, lid, iPitch, iChord, iMel);
  float wD = fillAA(E.x, px), w1 = fillAA(E.y, px), w2 = fillAA(E.z, px);

  float speck = h3(ivec3(ivec2(floor(uv * uSize)), 521)).x - 0.5;
  float riso = vnoise(p * 70.0, 523);
  vec3 paper = cV * (1.0 + 0.022 * speck + 0.030 * (vnoise(p * 11.0, 527) - 0.5));
  vec3 K = mix(vec3(0.030, 0.027, 0.038), cP * 0.16, 0.45);
  float lamp = 0.72 + 0.36 * uLight + 0.24 * hit.y + 0.18 * hit.w + 0.22 * iChord + 0.18 * iMel;

  // Ground: the emblem as flat areas of ink on paper, or as dim enamel on obsidian.
  vec3 ground;
  if (night < 0.5) {
    ground = mix(paper, cP, w1 * 0.96);
    ground = mix(ground, cS, w2 * 0.96);
    ground = mix(ground, K, wD);
    ground *= 1.0 + 0.09 * (riso - 0.5) * max(wD, max(w1, w2));
  } else {
    ground = cV * (1.0 + 0.10 * speck);
    ground = mix(ground, cV + cP * 0.115, w1);
    ground = mix(ground, cV + cS * 0.150, w2);
    ground = mix(ground, cV + cA * 0.085, wD);
  }
  vec3 col = ground;

  // Endless zoom at one fixed rate, breathing organically on chords.
  float zoom = 0.10 * T + 0.22 * clamp(uVar1.x, 0.0, 1.4) * sin(0.13 * T)
             + 0.20 * iChord * sin(uInstPhase.z * 0.55) + 0.09 * iPoly * cos(uInstPhase.z * 0.32);
  float octave = floor(zoom), z = zoom - octave;
  float crisp = sat(mix(0.80, 1.0, sat(uVar1.y)) + 0.18 * (iSnare + iHat));

  for (int layer = 0; layer < 2; layer++) {
    float fl = float(layer);
    float s = grid * exp2(fl - z);
    float grow = layer == 0 ? 1.0 - smoothstep(0.60, 0.97, z) : smoothstep(0.52, 0.95, z);
    if (grow < 0.02) continue;
    vec2 q = p * s, id = floor(q), f = q - id - 0.5;
    vec3 h = h3(ivec3(int(id.x), int(id.y), int(octave) + layer + 13));

    float cellWake = 0.0, cellCrest = 0.0, cellPortal = 0.0;
    vec2 cellDir = vec2(1.0, 0.0);
    if (rP > 0.0) {
      vec2 cellRp = (id + 0.5) / s - riftP;
      float cellD = sqrt(dot(cellRp, cellRp) + 1e-5);
      cellDir = cellRp / cellD;
      cellWake = sat(rP * 1.2) * (1.0 - smoothstep(rShock - 0.18, rShock + 0.12, cellD));
      cellCrest = sat(rP) * exp(-14.0 * (cellD - rShock) * (cellD - rShock));
      cellPortal = sat(rP) * exp(-2.4 * cellD * cellD);
    }

    // Halftone response at the cell centre: stamps swell toward the emblem and calm down inside the eye.
    vec4 e = emblem(kindOf, emRot * ((id + 0.5) / s * emScl), T, lid, iPitch, iChord, iMel);
    float stampWave = 0.5 + 0.5 * sin(uInstPhase.w * 2.4 + TAU * h.x + h.z * 5.0);
    float size = 0.90 - 0.42 * smoothstep(-0.03, 0.01, e.x) + 0.38 * smoothstep(0.03, 0.26, e.x);
    float inColour = 1.0 - smoothstep(-0.03, 0.01, min(e.y, e.z));
    size = mix(size, 0.88, inColour);
    size *= 1.0 - 0.42 * (1.0 - smoothstep(-0.05, 0.03, e.w)) * (1.0 - inColour);
    size = clamp(size + 0.035 * sin(1.1 * T + TAU * h.z) + 0.04 * hit.x + 0.08 * iSnare * stampWave + 0.05 * iMel + 0.10 * loupe + 0.12 * cellCrest, 0.22, 0.97) * grow;

    float riftSpin = rP * (2.5 * cellPortal + 1.7 * cellCrest) * (h.y > 0.5 ? 1.0 : -1.0) * (0.7 + 0.3 * sin(2.5 * uRift.z + h.x * TAU));
    mat2 spin = rot((h.y - 0.5) * 0.55 * T + 0.16 * hit.z + 0.28 * iSnare * sin(uInstPhase.w * 1.8 + h.z * TAU) + 0.18 * iHat * cos(uInstPhase.w * 2.7 + h.x * TAU) + riftSpin);
    vec2 g = f / size;
    g.y += 0.05 * melt * sin(5.0 * g.x + T + TAU * h.z);
    g = spin * g;
    int kind = int(floor(h.x * 8.0)) & 7;
    vec2 slip = spin * (vec2(0.060, -0.044) * cmyk * (1.0 + 0.35 * hit.z + 0.62 * iSnare + 0.26 * iHat)
              + cellDir * (0.095 * cellCrest + 0.065 * cellPortal) * (0.35 + 0.65 * cmyk));
    float k = size / s;
    vec3 D = stamp(g, kind);
    vec3 G = stamp(g + slip, kind);
    if (cellWake > 0.01) {
      int rKind = (kind + 1 + (int(floor(rSeed)) & 6)) & 7;
      float mK = smoothstep(0.12, 0.78, cellWake);
      D = mix(D, stamp(g, rKind), mK);
      G = mix(G, stamp(g + slip, rKind), mK);
    }
    D *= k;
    G *= k;
    float outer = fillAA(D.x, px), inlay = fillAA(D.y, px), core = fillAA(D.z, px);
    float pick = fract(h.z + 0.37 * cellWake * fract(0.29 * rSeed));
    float stampSpark = 1.0 + (0.45 * iHat + 0.36 * iSnare) * (0.4 + 0.6 * stampWave) + 0.55 * cellCrest + 0.40 * cellPortal;

    if (night < 0.5) {
      // Paper inks by default, reversed inks inside every emblem area.
      vec3 main1 = pick < 0.34 ? K : pick < 0.62 ? cP : pick < 0.86 ? cS : cA;
      vec3 core1 = pick < 0.34 ? cS : pick < 0.62 ? cA : pick < 0.86 ? K : cP;
      main1 = mix(main1, pick < 0.66 ? K : paper, w1); core1 = mix(core1, pick < 0.66 ? cA : cS, w1);
      main1 = mix(main1, pick < 0.66 ? paper : K, w2); core1 = mix(core1, pick < 0.66 ? K : cA, w2);
      main1 = mix(main1, pick < 0.45 ? paper : pick < 0.78 ? cA : cP, wD); core1 = mix(core1, pick < 0.45 ? cS : K, wD);
      // Second plate, slightly out of register, overprints as a true multiply.
      vec3 plate = pick < 0.5 ? cS : cA;
      col = mix(col, col * mix(vec3(1.0), plate, 0.88), fillAA(G.x, px) * (1.0 - 0.8 * wD) * sat(1.4 * cmyk));
      float load = clamp(0.98 - 0.08 * riso + 0.08 * iSnare * stampWave, 0.0, 1.0);
      col = mix(col, main1, outer * load);
      col = mix(col, ground, inlay * outer * crisp);
      col = mix(col, core1, core * load);
    } else {
      // Cloisonne: dark enamel bodies, bright wire outlines, one jewel in the middle.
      float figure = max(wD, max(w1, w2));
      vec3 jewel = pick < 0.42 ? cP : pick < 0.74 ? cS : cA;
      vec3 gem = pick < 0.42 ? cA : pick < 0.74 ? cP : cS;
      jewel = mix(jewel, cP, 0.75 * w1); jewel = mix(jewel, cS, 0.80 * w2); jewel = mix(jewel, cA, 0.85 * wD);
      float power = lamp * mix(0.40, 1.0, figure) * stampSpark;
      float wire = lineAA(D.x, max(0.024 * k, 0.75 * px), px);
      col = mix(col, cV + jewel * 0.10, outer * 0.90);
      col = mix(col, gem * 0.55 * power, lineAA(G.x, max(0.010 * k, 0.5 * px), px) * 0.70 * cmyk);
      col = mix(col, jewel * power, max(wire, inlay * 0.85 * crisp));
      col = mix(col, gem * power, core);
    }
  }

  // A clean contour keeps the emblem legible while the stamps cross it.
  float contour = lineAA(E.x, max(0.0045, 0.8 * px), px);
  float riftRing = 0.0;
  if (rP > 0.0) {
    vec2 dpR = p0 - riftP;
    float rRaw = sqrt(dot(dpR, dpR) + 1e-5);
    float scalR = 0.18 * rTear + 0.022 * cos(12.0 * ang(dpR) - 2.6 * uRift.z) * smoothstep(0.0, 0.08, rRaw);
    float pRing = lineAA(rRaw - scalR, max(0.0055, px0), px0) * sat(rTear * 1.4);
    float sRing = lineAA(rRaw - rShock, max(0.0045, 0.85 * px0), px0) * sat(rP) * (1.0 - smoothstep(2.1, 2.75, rShock));
    riftRing = sat(max(pRing, sRing));
  }
  if (night < 0.5) {
    col = mix(col, K, contour);
    if (riftRing > 0.0) col = mix(col, mix(K, cA, 0.55), riftRing * 0.90);
    if (ptr > 0.0) col = mix(col, K, lineAA(length(dp) - 0.34, max(0.006, px), px) * sat(1.5 * ptr));
    col *= 0.94 + 0.10 * uLight;
    color = vec4(press(col), 1.0);
  } else {
    col = mix(col, cA * (lamp + 0.18 * iSnare + 0.14 * iHat), contour * 0.92);
    if (riftRing > 0.0) col = mix(col, mix(cA, cP, 0.35) * (lamp * 1.30), riftRing * 0.92);
    if (ptr > 0.0) col = mix(col, cA * lamp, lineAA(length(dp) - 0.34, max(0.005, px), px) * sat(1.5 * ptr));
    color = vec4(clamp(col, vec3(0.0), vec3(1.9)), 1.0);
  }
}
`;

export const WORLDS = [
  {
    id: 'archaic-citadel',
    name: 'Archaic Citadel',
    short: 'Citadel',
    renderer: 'glsl',
    source: { handle: '@lukas_trips', url: 'https://x.com/lukas_trips/status/2135356208056057924' },
    defaultWarp: 10,
    macroBias: [0.60, 0.42, 0.58, 0.68],
    paletteAffinity: { 'abyssal-cyan': 0.9, 'obsidian-gold': 0.85, 'rothko-ochre': 0.7 },
    // p0 arch  p1 scale  p2 reach  p3 twist  p4 heartGlow  p5 satellites  p6 daylight  p7 bevel
    variations: [
      V(0, 'cerulean-ziggurat', 'Cerulean Ziggurat', 'Limestone and terracotta terraces over an inverted keel, adrift in blue air',
        [0, 2.08, 0.96, 0.72, 0.95, 1.0, 1.0, 0.65], [0.17, 0.46, 0.68], [0.80, 0.71, 0.56], [0.66, 0.30, 0.16], [0.10, 0.76, 0.86]),
      V(1, 'obsidian-fortress', 'Obsidian Fortress', 'Black volcanic bastions around a chamber of molten gold',
        [1, 2.00, 1.02, 0.60, 1.0, 0.80, 0.0, 0.40], [0.005, 0.006, 0.012], [0.15, 0.17, 0.23], [0.62, 0.36, 0.12], [1.0, 0.70, 0.24]),
      V(2, 'terracotta-sun-step', 'Terracotta Sun-Step', 'An eight-sided stair of fired clay raising a cross toward noon',
        [2, 2.04, 0.94, 0.50, 0.88, 0.95, 1.0, 0.55], [0.30, 0.54, 0.58], [0.72, 0.34, 0.17], [0.80, 0.60, 0.34], [0.98, 0.70, 0.20]),
      V(3, 'jade-hanging-sanctuary', 'Jade Hanging Sanctuary', 'Emerald galleries hanging downward from a roof terrace in the dark',
        [3, 2.12, 0.98, 0.64, 1.0, 0.75, 0.0, 0.60], [0.003, 0.014, 0.016], [0.10, 0.44, 0.34], [0.16, 0.28, 0.40], [0.26, 0.98, 0.78]),
      V(4, 'alabaster-monolith', 'Alabaster Monolith', 'One tall pale tower with slate galleries in quiet morning light',
        [4, 2.02, 0.90, 0.45, 0.70, 0.90, 1.0, 0.70], [0.44, 0.54, 0.64], [0.80, 0.78, 0.73], [0.42, 0.45, 0.52], [0.14, 0.58, 0.78]),
      V(5, 'amber-stepwell', 'Amber Stepwell', 'Square flights of stairs narrowing toward a turquoise well',
        [5, 2.00, 0.92, 0.40, 1.0, 0.85, 1.0, 0.35], [0.66, 0.47, 0.27], [0.78, 0.50, 0.20], [0.17, 0.26, 0.44], [0.08, 0.72, 0.74]),
      V(6, 'cobalt-astrolabe', 'Cobalt Astrolabe Temple', 'A round observatory turning inside two gilded stone rings',
        [6, 2.10, 1.00, 0.76, 0.95, 0.70, 0.0, 0.70], [0.004, 0.008, 0.028], [0.11, 0.25, 0.66], [0.80, 0.52, 0.18], [0.50, 0.90, 1.0]),
      V(7, 'vermilion-pagoda', 'Vermilion Pagoda-Citadel', 'Cinnabar storeys under upturned eaves, lit from the lowest gate',
        [7, 2.05, 0.94, 0.55, 0.92, 0.85, 0.0, 0.45], [0.020, 0.008, 0.012], [0.74, 0.14, 0.09], [0.80, 0.52, 0.16], [1.0, 0.78, 0.36]),
      V(8, 'basalt-cenote', 'Basalt Cenote Vault', 'A round shaft through eight-sided basalt, glowing with buried water',
        [8, 1.98, 0.98, 0.70, 1.0, 0.60, 0.0, 0.30], [0.003, 0.011, 0.018], [0.16, 0.18, 0.20], [0.10, 0.34, 0.38], [0.16, 0.86, 0.94]),
      V(9, 'ivory-astral-spire', 'Ivory Astral Spire', 'A needle of ivory with flying buttresses above a rose dawn',
        [9, 2.14, 0.96, 0.62, 0.85, 1.0, 1.0, 0.68], [0.56, 0.41, 0.50], [0.82, 0.77, 0.66], [0.70, 0.46, 0.30], [0.98, 0.72, 0.32]),
    ],
    fragmentSource: CITADEL,
  },
  {
    id: 'celestial-draft',
    name: 'Celestial Draft',
    short: 'Draft',
    renderer: 'glsl',
    source: { handle: '@meditatecolor', url: 'https://x.com/meditatecolor/status/2134988372422914409' },
    defaultWarp: 11,
    macroBias: [0.54, 0.32, 0.50, 0.60],
    paletteAffinity: { 'rothko-ochre': 0.9, 'obsidian-gold': 0.8, jalaseema: 0.5 },
    // p0 plate  p1 rays  p2 rows  p3 beads  p4 plumes  p5 grain  p6 night  p7 symmetry
    variations: [
      V(0, 'star-spire-on-legs', 'Star-Spire on Legs', 'A woven ink star standing on tall tapered needle legs',
        [0, 11, 9, 0.95, 0.60, 0.85, 0.0, 1.0], [0.76, 0.72, 0.62], [0.045, 0.042, 0.055], [0.14, 0.34, 0.36], [0.70, 0.42, 0.11]),
      V(1, 'dual-fan-checkerboard', 'Dual Fan Checkerboard', 'Two peacock fans of indigo and rust diamonds with berry antennae',
        [1, 13, 12, 0.90, 0.50, 0.80, 0.0, 1.0], [0.77, 0.73, 0.64], [0.075, 0.080, 0.27], [0.62, 0.21, 0.09], [0.74, 0.50, 0.17]),
      V(2, 'planetary-bead-crown', 'Planetary Bead Crown', 'Four necklaces of ringed pearls strung on radial spokes',
        [2, 10, 9, 1.0, 0.70, 0.82, 0.0, 1.0], [0.75, 0.71, 0.63], [0.055, 0.050, 0.075], [0.30, 0.34, 0.42], [0.58, 0.22, 0.12]),
      V(3, 'curved-fountain-plumes', 'Curved Fountain Plumes', 'Fourteen hatched pen arcs rising from a leaning woven urn',
        [3, 10, 8, 1.0, 1.0, 0.78, 0.0, 0.0], [0.78, 0.74, 0.66], [0.080, 0.070, 0.29], [0.16, 0.42, 0.44], [0.70, 0.40, 0.14]),
      V(4, 'inverted-pendulum-shrine', 'Inverted Pendulum Shrine', 'Diamond bobs hanging needle-down from a black ink beam',
        [4, 11, 10, 0.95, 0.50, 0.88, 0.0, 1.0], [0.74, 0.70, 0.60], [0.060, 0.052, 0.045], [0.20, 0.38, 0.30], [0.66, 0.26, 0.10]),
      V(5, 'twin-compass-lanterns', 'Twin Compass Lanterns', 'Two gilded lanterns inside graduated dials on obsidian vellum',
        [5, 13, 11, 1.0, 0.50, 0.50, 1.0, 1.0], [0.006, 0.006, 0.010], [0.94, 0.66, 0.24], [0.42, 0.26, 0.16], [1.0, 0.82, 0.44]),
      V(6, 'cathedral-loom-grid', 'Cathedral Loom Grid', 'A nave of sepia spires laced with straight warp threads',
        [6, 9, 13, 0.90, 0.45, 0.92, 0.0, 1.0], [0.75, 0.69, 0.57], [0.17, 0.080, 0.038], [0.42, 0.40, 0.34], [0.68, 0.34, 0.10]),
      V(7, 'solar-sextant-chart', 'Solar Sextant Chart', 'Six woven sunbeams turning inside three measured circles',
        [7, 10, 8, 1.0, 0.60, 0.74, 0.0, 1.0], [0.78, 0.74, 0.65], [0.070, 0.062, 0.072], [0.68, 0.17, 0.09], [0.78, 0.55, 0.14]),
      V(8, 'nocturnal-blueprint-spire', 'Nocturnal Blueprint Spire', 'A chalk-white mast with guy wires on deep Prussian cyanotype',
        [8, 9, 10, 0.95, 0.60, 0.55, 1.0, 1.0], [0.008, 0.028, 0.075], [0.70, 0.86, 0.95], [0.20, 0.46, 0.78], [0.96, 0.80, 0.46]),
      V(9, 'ochre-filigree-pagoda', 'Ochre Filigree Pagoda', 'Five woven roofs with curled eaves and scalloped pen lace',
        [9, 14, 7, 0.95, 0.85, 0.86, 0.0, 1.0], [0.77, 0.70, 0.56], [0.11, 0.055, 0.035], [0.56, 0.20, 0.09], [0.76, 0.48, 0.11]),
    ],
    fragmentSource: DRAFT,
  },
  {
    id: 'glyph-melt',
    name: 'Glyph Melt',
    short: 'Glyph',
    renderer: 'glsl',
    source: { handle: '@dlsputed', url: 'https://x.com/dlsputed/status/2135438798431608983' },
    defaultWarp: 2,
    macroBias: [0.64, 0.48, 0.58, 0.64],
    paletteAffinity: { 'dichroic-prism': 0.9, 'rothko-ochre': 0.7, 'obsidian-gold': 0.6 },
    // p0 emblem  p1 grid  p2 melt  p3 registration  p4 zoom wander  p5 ornament contrast  p6 night  p7 blink
    variations: [
      V(0, 'halftone-blink', 'Halftone Blink', 'A great eye blinks while its iris runs down into printed rosettes',
        [0, 10, 0.55, 0.90, 0.55, 0.85, 0.0, 1.0], [0.77, 0.74, 0.66], [0.03, 0.44, 0.68], [0.76, 0.07, 0.34], [0.82, 0.57, 0.05]),
      V(1, 'spiral-vortex', 'Spiral Vortex', 'Two ink arms wind inward through magenta, cyan and gold stamps',
        [1, 9, 0.62, 1.0, 0.95, 0.95, 0.0, 0.0], [0.78, 0.75, 0.68], [0.74, 0.06, 0.32], [0.03, 0.42, 0.62], [0.82, 0.55, 0.05]),
      V(2, 'risograph-crest', 'Risograph Crest', 'A curling teal wave dripping before a vermilion sun',
        [2, 10, 0.72, 0.80, 0.60, 0.80, 0.0, 0.0], [0.76, 0.73, 0.65], [0.04, 0.40, 0.44], [0.78, 0.13, 0.08], [0.82, 0.54, 0.10]),
      V(3, 'crescent-thaw', 'Crescent Thaw', 'A black moon thawing down warm rag paper, with one red star field',
        [3, 11, 0.85, 0.35, 0.48, 0.90, 0.0, 0.0], [0.76, 0.73, 0.66], [0.17, 0.17, 0.20], [0.66, 0.12, 0.08], [0.52, 0.47, 0.38]),
      V(4, 'obsidian-mosaic', 'Obsidian Mosaic', 'A rose window of jewel wire and dark enamel set in black glass',
        [4, 9, 0.50, 0.80, 0.70, 0.92, 1.0, 0.0], [0.005, 0.005, 0.013], [0.08, 0.62, 0.80], [0.84, 0.10, 0.44], [0.94, 0.62, 0.14]),
      V(5, 'cobalt-azulejo', 'Cobalt Azulejo', 'An eight-point cobalt star melting across ivory glaze',
        [5, 9, 0.48, 0.45, 0.42, 0.88, 0.0, 0.0], [0.77, 0.76, 0.72], [0.05, 0.17, 0.58], [0.13, 0.42, 0.68], [0.76, 0.52, 0.12]),
      V(6, 'gold-seal', 'Gold Seal', 'A cinnabar sun seal with sixteen flames and a molten gold rim',
        [6, 10, 0.55, 0.60, 0.65, 0.90, 1.0, 0.0], [0.010, 0.003, 0.004], [0.86, 0.13, 0.07], [0.92, 0.48, 0.10], [1.0, 0.72, 0.26]),
      V(7, 'neon-labyrinth', 'Neon Labyrinth', 'Violet and mint walls turning their gates in the dark',
        [7, 11, 0.58, 0.95, 0.85, 0.95, 1.0, 0.0], [0.004, 0.005, 0.015], [0.52, 0.12, 0.86], [0.90, 0.24, 0.46], [0.12, 0.86, 0.60]),
      V(8, 'botanical-lotus', 'Botanical Lotus', 'A rose and sage lotus pressed from woodblock stamps on linen',
        [8, 10, 0.52, 0.60, 0.45, 0.84, 0.0, 0.0], [0.76, 0.73, 0.65], [0.70, 0.19, 0.27], [0.80, 0.50, 0.10], [0.13, 0.40, 0.25]),
      V(9, 'infinite-loupe', 'Infinite Loupe', 'Two linked lenses staring back through an endless zoom of ornaments',
        [9, 8, 0.66, 1.0, 1.25, 1.0, 1.0, 0.0], [0.003, 0.006, 0.012], [0.10, 0.52, 0.88], [0.92, 0.24, 0.14], [0.96, 0.78, 0.34]),
    ],
    fragmentSource: GLYPH_MELT,
  },
];
