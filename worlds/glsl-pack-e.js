// worlds/glsl-pack-e.js
// Yantra Nalicht · GLSL Pack E (Original Series): three original WebGL2 worlds, thirty curated editions.
//   28. suminagashi      Exact invertible mathematical ink-on-water marbling with Jacobian anti-aliasing
//   29. chladni-sand     Vibrating acoustic eigenmode plates (square, Bessel circular, hexagonal) with sand grains
//   30. poincare-garden  True hyperbolic Coxeter {p,q} tessellations across Disk, Half-Plane, Band & Klein models
//
// Shared laws:
//   * Single clock T = 0.47 * uTime + uPanini.z; audio and macros steer bounded smooth amplitudes only.
//   * Graphic paper editions pass through press() with final linear peak <= 0.8398 (under 0.85 bloom knee).
//   * Derivatives taken strictly at top-level uniform control flow on continuous coordinates.
//   * Compile-time constant loop bounds, integer PCG hashes, zero NaN/div-by-zero risks.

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
float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float maxc(vec3 c){ return max(c.r, max(c.g, c.b)); }
float ang(vec2 v){ return abs(v.x) + abs(v.y) < 1e-6 ? 0.0 : atan(v.y, v.x); }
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

float fillAA(float d, float px){ return sat(0.5 - d / max(px, 1e-6)); }
float lineAA(float d, float w, float px){
  float q = max(px, 1e-6);
  return sat(0.5 + (d + w) / q) - sat(0.5 + (d - w) / q);
}

vec2 card(vec2 p, float h){
  float D = 3.2;
  vec3 o = vec3(0.0, 0.0, D * max(uCam.z, 0.5) / 2.65), r = vec3(p / D, -1.0);
  mat2 X = rot(-0.28 * clamp(uCam.y - 0.12, -1.0, 1.0)), Y = rot(0.34 * sin(uCam.x));
  o.yz = X * o.yz; r.yz = X * r.yz;
  o.xz = Y * o.xz; r.xz = Y * r.xz;
  return (o + r * ((h - o.z) / min(r.z, -0.08))).xy;
}
// Dimensional click-rift coordinate warp. Strictly identity when power <= 0.001.
vec2 riftWarp(vec2 p, vec2 riftP, float shockR, float tear, float power, float seed){
  if (power <= 0.001) return p;
  vec2 d = p - riftP;
  float r = length(d);
  vec2 dir = d / max(r, 1e-4);
  float sgn = mod(floor(seed), 2.0) < 0.5 ? 1.0 : -1.0;
  float ring = exp(-14.0 * (r - shockR) * (r - shockR));
  float core = exp(-r * r / max(0.06 + 0.18 * tear, 0.04));
  float swirl = sgn * power * (1.15 * tear * core + 0.52 * ring) * exp(-0.42 * r);
  float ripple = power * sin(18.0 * (r - shockR)) * (0.085 * ring + 0.035 * tear * core);
  float pull = -power * 0.16 * tear * core * (1.0 - smoothstep(0.0, 0.95, r));
  return riftP + rot(swirl) * d + dir * (ripple + pull);
}
`;

// =========================================================================
// 28. SUMINAGASHI
// Exact area-preserving invertible marbling: concentric ink drops, comb raking,
// and analytical vortex twists traced backward with Jacobian scale tracking.
// p0 composition (0 one heart, 1 two hearts, 2 garden, 3 combed, 4 bouquet)
// p1 ring count  p2 irregularity  p3 comb strength  p4 comb tines
// p5 vortex angle  p6 breeze draft  p7 ink share
// =========================================================================
const SUMINAGASHI = `${PRELUDE}
void main(){
  roles();
  float T = 0.47 * uTime + uPanini.z;
  float asp = uSize.x / max(uSize.y, 1.0);
  float fit = max(1.0, uSize.y / max(uSize.x, 1.0));
  vec2 p = (uv - 0.5) * vec2(asp, 1.0) * 2.0 * fit;

  int comp = clamp(int(floor(uVar0.x + 0.5)), 0, 4);
  int rings = clamp(int(floor(uVar0.y + 0.5)), 4, 30);
  float irreg = sat(uVar0.z);
  float combAmp = uVar0.w;
  float tines = max(1.0, floor(uVar1.x + 0.5));
  float swirl = uVar1.y;
  float draft = sat(uVar1.z);
  float inkShare = clamp(uVar1.w, 0.08, 0.85);

  float isPaper = smoothstep(0.14, 0.34, lum(uVarVoid));
  vec2 q = card(p, 0.0);
  float px = max(0.5 * (length(dFdx(q)) + length(dFdy(q))), 1e-5);
  float jScale = 1.0;

  // 1. Gentle water-surface breeze (6-instrument polyphonic water currents: bassline swell + melody curl + chords depth + hihat shimmer)
  vec4 ia = instA();
  vec4 ib = instB();
  float iBass = ia.y, iSnare = ia.z, iMel = ia.w, iHat = ib.x, iChord = ib.y, iPoly = ib.w;
  float melPitchD = (ib.z - 0.45) * sat((iMel + iChord + iPoly) * 1.4);
  float breeze = (draft + 0.24 * iBass + 0.14 * iChord) * (0.145 + 0.085 * uFlow + 0.18 * iBass + 0.16 * iMel);
  vec2 bPhase = vec2(0.24 * T + 0.5 * uCam.w + 0.38 * uInstPhase.x, -0.19 * T + 0.4 * uNeural.x + 0.42 * uInstPhase.y);
  q += breeze * vec2(sin(q.y * 1.65 + bPhase.x) + 0.42 * cos(q.x * 1.15 - bPhase.y),
                     cos(q.x * 1.55 + bPhase.y) + 0.42 * sin(q.y * 1.25 + bPhase.x));
  // Delicate hihat & snare bamboo-stylus micro-ripple waves across the water sheet
  if (iHat + iSnare > 0.02) {
    float rr = length(q) + 1e-4;
    float rip = (0.018 * iHat + 0.026 * iSnare) * sin(16.0 * rr - 2.4 * uInstPhase.w) * exp(-0.95 * rr * rr);
    q += (q / rr) * rip;
  }
  jScale *= 1.0 + breeze * 1.5 + 0.25 * (iHat + iSnare);

  // 1b. Tactile marbling stylus: sweeping your mouse physically combs & swirls floating ink on water!
  if (uPointer.z > 0.001) {
    vec2 ptrP = (uPointer.xy - 0.5) * vec2(asp, 1.0) * 2.0 * fit;
    vec2 ptrQ = card(ptrP, 0.0);
    vec2 dp = q - ptrQ;
    float r2p = dot(dp, dp);
    float fall = exp(-r2p * 2.8) * uPointer.z;
    // Directional stylus drag (inverse warp pulls floating ink smoothly along cursor motion)
    vec2 vel = clamp(uPointerVel.xy, vec2(-3.5), vec2(3.5));
    q -= vel * (0.14 * fall * (0.65 + 0.55 * uPointer.w));
    // Delicate counter-swirl eddy (silky through zero velocity!) + concentric ripple ring where stylus touches water
    float swirlDir = clamp((vel.x - vel.y) * 1.4, -1.0, 1.0);
    float twistP = (0.55 + 0.85 * uPointer.w) * fall * swirlDir;
    q = ptrQ + rot(-twistP * 0.45) * (q - ptrQ);
    float dP = sqrt(r2p + 1e-4);
    float ripR = 0.08 + 0.55 * uPointerVel.z;
    float ripFade = smoothstep(0.0, 0.14, uPointerVel.z) * exp(-1.2 * uPointerVel.z);
    float ripEnv = exp(-14.0 * (dP - ripR) * (dP - ripR)) * ripFade * uPointer.z;
    q -= (dp / dP) * (0.045 * sin(24.0 * (dP - ripR)) * ripEnv * (0.4 + uPointer.w));
    jScale *= 1.0 + 1.35 * fall * (0.4 + 0.5 * uPointer.w) + 0.6 * ripEnv;
  }

  // 1c. Click-rift ink-marbling cyclone & expanding comb-pulled ripple vortex right at click.
  float rPowS = clamp(uRift.w, 0.0, 1.5);
  float rShockS = max(uRiftMeta.z, 0.0) * fit;
  float rTearS = clamp(uRiftMeta.w, 0.0, 1.25);
  float rSignS = mod(floor(uRiftMeta.x), 2.0) < 0.5 ? 1.0 : -1.0;
  float rRingSumi = 0.0;
  if (rPowS > 0.001) {
    vec2 rQSumi = card((uRift.xy - 0.5) * vec2(asp, 1.0) * 2.0 * fit, 0.0);
    vec2 dRS = q - rQSumi;
    float rRS2 = dot(dRS, dRS);
    float rRS = sqrt(rRS2 + 1e-5);
    float shockE = exp(-10.0 * (rRS - rShockS) * (rRS - rShockS));
    float coreE = exp(-rRS2 * 2.1 / max(0.35 + rTearS, 0.35));
    rRingSumi = shockE;
    float cycAng = rSignS * rPowS * (2.65 * coreE + 1.35 * shockE);
    q = rQSumi + rot(-cycAng) * dRS;
    float combF = sin(ang(dRS) * (10.0 + 4.0 * mod(floor(uRiftMeta.x), 3.0)) + rSignS * 4.5 * rRS);
    q -= (dRS / rRS) * (rPowS * (0.24 * shockE * combF + 0.14 * sin(24.0 * (rRS - rShockS)) * shockE));
    jScale = min(jScale * (1.0 + 2.2 * rPowS * (coreE + shockE)), 48.0);
  }

  // 2. Inverse analytical vortex twist (melody & melodyPitch curl the marbled ink plumes smoothly!)
  if (abs(swirl) > 0.01 || iMel > 0.03 || iBass > 0.04) {
    float baseSwirl = abs(swirl) > 0.01 ? swirl : (0.36 * iMel + 0.22 * iBass) * (melPitchD >= 0.0 ? 1.0 : -1.0);
    float sAmp = baseSwirl * (0.88 + 0.34 * uFlow + 0.14 * sin(0.22 * T + 0.35 * uInstPhase.y) + 0.42 * iMel + 0.32 * iChord + 0.45 * melPitchD);
    if (comp == 2 && swirl < 0.0) {
      // Counter Current: twin opposed vortices
      for (int v = 0; v < 2; v++) {
        vec2 vc = v == 0 ? vec2(-0.62, 0.14) : vec2(0.62, -0.14);
        float dir = v == 0 ? 1.0 : -1.0;
        vec2 d = q - vc;
        float r2 = dot(d, d);
        float fall = exp(-r2 * 1.30);
        float a = dir * sAmp * fall;
        q = vc + rot(-a) * d;
        jScale *= 1.0 + abs(a) * 1.9 * sqrt(r2 + 1e-4);
      }
    } else {
      // Twin asymmetric eddies wind single-heart rings into dramatic spiral plumes
      float off = comp == 0 ? 0.34 : 0.22;
      vec2 vc1 = vec2(off * cos(0.15 * T), off * sin(0.13 * T));
      vec2 d1 = q - vc1;
      float r2a = dot(d1, d1);
      float a1 = sAmp * exp(-r2a * (comp == 4 ? 0.90 : 0.72));
      q = vc1 + rot(-a1) * d1;
      jScale *= 1.0 + abs(a1) * 1.55 * sqrt(r2a + 1e-4);

      if (abs(swirl) > 1.0) {
        vec2 vc2 = -vc1 * 1.15;
        vec2 d2 = q - vc2;
        float r2b = dot(d2, d2);
        float a2 = -0.62 * sAmp * exp(-r2b * 0.95);
        q = vc2 + rot(-a2) * d2;
        jScale *= 1.0 + abs(a2) * 1.35 * sqrt(r2b + 1e-4);
      }
    }
  }

  // 3. Inverse comb raking (chords & melody comb-rake layered bands smoothly across uInstPhase.z/y!)
  if (combAmp > 0.01) {
    float cStr = combAmp * (0.58 + 0.24 * sin(0.19 * T + uNeural.y + 0.40 * uInstPhase.z) + 0.14 * uFlow + 0.34 * iChord + 0.28 * iMel);
    float span = 2.20;
    float pitch = span / max(tines, 1.0);
    float wTine = max(0.085, 0.38 * pitch);
    float driftC = 0.09 * sin(0.15 * T + 0.32 * uInstPhase.y);
    // Pass A: horizontal alternating comb strokes
    float kBaseY = floor((q.y + driftC) / pitch + 0.5);
    float dispX = 0.0, slopeX = 0.0;
    for (int tk = -2; tk <= 2; tk++) {
      float idxT = kBaseY + float(tk);
      float dy = (q.y + driftC) - idxT * pitch;
      float dirT = mod(idxT, 2.0) == 0.0 ? 1.0 : -1.0;
      float sd = sqrt(dy * dy + 0.0014);
      float es = exp(-sd / wTine);
      dispX += dirT * cStr * es;
      slopeX += (abs(cStr) / wTine) * es;
    }
    q.x -= dispX;
    jScale *= 1.0 + slopeX * 0.65;

    // Pass B: vertical cross-comb for classic combed tide & bouquet
    if (comp == 3 || comp == 4) {
      float pitchX = pitch * (comp == 4 ? 1.25 : 1.10);
      float wX = max(0.09, 0.40 * pitchX);
      float strB = cStr * (comp == 4 ? 0.58 : 0.72);
      float kBaseX = floor((q.x - 0.07 * cos(0.14 * T)) / pitchX + 0.5);
      float dispY = 0.0, slopeY = 0.0;
      for (int tk = -2; tk <= 2; tk++) {
        float idxT = kBaseX + float(tk);
        float dx = (q.x - 0.07 * cos(0.14 * T)) - idxT * pitchX;
        float dirT = mod(idxT, 2.0) == 0.0 ? 1.0 : -1.0;
        float sd = sqrt(dx * dx + 0.0014);
        float es = exp(-sd / wX);
        dispY += dirT * strB * es;
        slopeY += (abs(strB) / wX) * es;
      }
      q.y -= dispY;
      jScale *= 1.0 + slopeY * 0.65;
    }
  }

  // 4. Inverse concentric area-preserving ink drops (newest -> oldest)
  // Continuous birth cycle: drop 0 grows smoothly from 0 to full size while the oldest ring settles out.
  float cycle = 0.34 * T + 0.26 * uInstPhase.x + 0.12 * uInstPhase.z;
  int epoch = int(floor(cycle));
  float frac = fract(cycle);
  float growFirst = smoothstep(0.0, 1.0, frac);
  float compScale = (comp == 3 || comp == 2) ? 1.32 : (comp == 1 ? 1.18 : 1.14);
  float baseR = mix(0.26, 0.16, float(rings - 4) / 26.0) * compScale * (0.85 + 0.30 * uDensity);

  vec3 waterCol = cV;
  vec3 accumCol = vec3(0.0);
  float remain = 1.0;
  float inkCover = 0.0;
  float edgeGlow = 0.0;

  for (int i = 0; i < 30; i++) {
    if (i >= rings) break;
    int dropId = epoch - i;
    vec3 h = h3(ivec3(dropId, comp * 17 + 5, 401));
    vec3 h2 = h3(ivec3(dropId, comp * 31 + 11, 409));

    vec2 C = vec2(0.0);
    if (comp == 0) {
      C = (h.xy - 0.5) * 0.28 * irreg + vec2(0.05 * sin(0.2 * T), 0.04 * cos(0.17 * T));
    } else if (comp == 1) {
      // Pair every ink+spacer couple on each side so both hearts radiate crisp concentric rings!
      float side = ((dropId >> 1) & 1) == 0 ? -1.0 : 1.0;
      C = vec2(side * 0.56, side * 0.12 * sin(0.18 * T)) + (h.xy - 0.5) * 0.28 * irreg;
    } else if (comp == 2) {
      C = vec2((h.x - 0.5) * 2.35 * min(asp, 1.5), (h.y - 0.5) * 1.48);
    } else if (comp == 3) {
      int q3 = dropId >> 1;
      int laneIdx = q3 - 3 * int(floor(float(q3) / 3.0));
      float lane = float(laneIdx - 1) * 0.78;
      C = vec2(lane, (h.y - 0.5) * 0.92) + (h.xy - 0.5) * 0.24 * irreg;
    } else {
      // Bouquet: cluster of blossoms around a central ring
      float aB = float(dropId >> 1) * 2.39996323;
      float rB = 0.18 + 0.58 * h.x;
      C = vec2(cos(aB), sin(aB)) * rB * vec2(1.22, 0.86) + (h2.xy - 0.5) * 0.22 * irreg;
    }

    float rMul = 0.78 + 0.44 * h.z;
    // Alternate ink drop and clear-water spacer drop to produce razor-fine rings!
    bool isInk = (dropId & 1) == 0;
    float shareScale = isInk ? mix(0.42, 1.35, inkShare) : mix(1.28, 0.58, inkShare);
    float R = baseR * rMul * shareScale;
    if (i == 0) R *= max(0.004, growFirst);
    if (i == rings - 1) R *= (1.0 - 0.75 * frac);

    vec2 d = q - C;
    float r2 = dot(d, d);
    float r = sqrt(r2);
    float R2 = R * R;
    float aa = px * jScale * 1.25;

    // Determine palette ink for this drop
    vec3 dropInk = waterCol;
    if (isInk) {
      float bandPick = fract(float(dropId >> 1) * 0.381966 + 0.15 * h2.z);
      if (bandPick < 0.54) dropInk = cP;
      else if (bandPick < 0.84) dropInk = cS;
      else dropInk = cA;
      // Subtle paper pigment variation per drop
      dropInk = mix(dropInk, mix(cP, cS, h2.x), 0.16);
    }

    // Exact two-sided front-to-back AA compositing across [R - 0.5*aa, R + 0.5*aa]:
    // inside R - 0.5*aa is opaque; across the 1px rim we blend smoothly over the exact underlying rings.
    float R_in = max(R - 0.5 * aa, 1e-4);
    if (r < R + 0.5 * aa) {
      float inside = sat((R + 0.5 * aa - r) / max(aa, 1e-6));
      float fadeOld = (i == rings - 1) ? (1.0 - frac) : 1.0;
      float alpha = inside * fadeOld;
      float rim = lineAA(abs(R - r), max(aa * 1.35, 0.004), aa) * (isInk ? 1.0 : 0.35);
      vec3 shade = isInk ? dropInk * (1.0 - 0.16 * rim * isPaper) : waterCol;
      accumCol += remain * alpha * shade;
      inkCover += remain * (isInk ? alpha : 0.0);
      edgeGlow += remain * rim * (isInk ? 1.0 : 0.2);
      remain *= (1.0 - alpha);
      if (remain < 0.01) break;
    }
    if (r > R_in) {
      float invArg = max(1.0 - (R_in * R_in) / max(r2, 1e-6), 1e-4);
      float s = sqrt(invArg);
      q = C + d * s;
      // Radial inverse stretch factor (bounded so far-past rings never blow up AA)
      jScale = min(jScale / max(s, 0.18), 48.0);
    }
  }
  vec3 finalCol = accumCol + remain * waterCol;

  // Subtle Nyquist haze only when extremely fine hairlines compress below 1px
  float fineFade = smoothstep(14.0, 44.0, jScale);
  vec3 meanInk = mix(waterCol, 0.58 * cP + 0.28 * cS + 0.14 * cA, inkShare * 0.72);
  finalCol = mix(finalCol, meanInk, fineFade * 0.55);

  // Tactile finish: washi paper fibre grain on light grounds, silky dark lacquer sheen on Night Water
  ivec2 g = ivec2(floor(uv * uSize));
  float fineGrain = h3(ivec3(g, 941)).x - 0.5;
  float fibre = vnoise(uv * uSize * vec2(0.025, 0.28), 947) - 0.5;
  if (isPaper > 0.5) {
    finalCol *= 0.94 + 0.11 * uLight;
    finalCol *= 1.0 + 0.024 * fineGrain + 0.018 * fibre;
    color = vec4(press(finalCol), 1.0);
  } else {
    // Night Water: luminous silver/cyan ink floating on deep black mirror water
    float sheen = 0.06 * pow(max(0.0, 1.0 - 0.55 * length(p)), 2.0) * (0.5 + 0.5 * uLight);
    vec3 outCol = finalCol * (0.85 + 0.55 * uLight) + cA * edgeGlow * (0.18 + 0.28 * uResonance) + cS * sheen;
    if (rPowS > 0.001) outCol += mix(cS, cA, 0.55) * rRingSumi * 0.72 * rPowS;
    outCol += 0.008 * fineGrain;
    color = vec4(clamp(outCol, vec3(0.0), vec3(2.2)), 1.0);
  }
}
`;

// =========================================================================
// 29. CHLADNI SAND
// Physical vibrating acoustic eigenmode plates (Square, Bessel Circular, Hexagonal)
// with continuous mode blending u = cos(theta)*uA + sin(theta)*uB and 3x3 shimmering sand grains.
// p0 plate (0 square, 1 circle, 2 hex)  p1,p2 mode A  p3,p4 mode B
// p5 grain px  p6 sand load  p7 parity (-1, +1, or 2 = antinode powder)
// =========================================================================
const CHLADNI = `${PRELUDE}
int gPlate;
float gA1, gA2, gB1, gB2, gPar, gTheta;

// Accurate 16-point symmetrical trapezoidal integral for Bessel J_n(x)
float besselJ(float n, float x){
  float sum = 0.0;
  for (int i = 0; i < 16; i++) {
    float t = (float(i) + 0.5) * (PI / 16.0);
    sum += cos(n * t - x * sin(t));
  }
  return sum / 16.0;
}

float modeEval(vec2 x, float p1, float p2){
  if (gPlate == 0) {
    float ax = PI * x.x, ay = PI * x.y;
    float s = gPar < 0.0 ? -1.0 : 1.0;
    return 0.5 * (cos(p1 * ax) * cos(p2 * ay) + s * cos(p2 * ax) * cos(p1 * ay));
  } else if (gPlate == 1) {
    float r = length(x);
    float a = ang(x);
    return besselJ(p1, p2 * r) * cos(p1 * a + 0.25 * gTheta);
  } else {
    // Hexagonal three-wave crystal eigenmode
    vec2 e0 = vec2(1.0, 0.0);
    vec2 e1 = vec2(-0.5, 0.8660254);
    vec2 e2 = vec2(-0.5, -0.8660254);
    float k = PI * p1;
    float ph = p2 * PI;
    float v = cos(k * dot(x, e0) + ph) + cos(k * dot(x, e1) + ph) + cos(k * dot(x, e2) + ph);
    if (gPar < 0.0) {
      v -= 0.45 * (cos(k * 1.73205 * dot(x, vec2(0.0, 1.0))) +
                   cos(k * 1.73205 * dot(x, vec2(0.8660254, 0.5))) +
                   cos(k * 1.73205 * dot(x, vec2(-0.8660254, 0.5))));
    }
    return v / 3.0;
  }
}

float fieldU(vec2 x){
  return cos(gTheta) * modeEval(x, gA1, gA2) + sin(gTheta) * modeEval(x, gB1, gB2);
}

float plateSDF(vec2 x){
  if (gPlate == 0) {
    vec2 d = abs(x) - vec2(0.94);
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.03;
  } else if (gPlate == 1) {
    return length(x) - 0.96;
  } else {
    vec2 a = abs(x);
    return max(a.y * 0.8660254 + a.x * 0.5, a.x) - 0.92;
  }
}

void main(){
  roles();
  float T = 0.47 * uTime + uPanini.z;
  float asp = uSize.x / max(uSize.y, 1.0);
  float fit = max(1.0, uSize.y / max(uSize.x, 1.0));
  vec2 p = (uv - 0.5) * vec2(asp, 1.0) * 2.0 * fit;

  gPlate = clamp(int(floor(uVar0.x + 0.5)), 0, 2);
  gA1 = uVar0.y; gA2 = uVar0.z;
  gB1 = uVar0.w; gB2 = uVar1.x;
  float grainPx = clamp(uVar1.y, 1.4, 7.0);
  float sandLoad = sat(uVar1.z * (0.72 + 0.55 * uDensity));
  gPar = uVar1.w;
  bool antinode = gPar > 1.5;

  // 6-instrument acoustic polyphony: kick, bassline, snare, melody, hihat, chords + melodyPitch
  vec4 iA = instA();
  vec4 iB = instB();
  float iKick = iA.x, iBass = iA.y, iSnare = iA.z, iMel = iA.w;
  float iHat = iB.x, iChord = iB.y, iPoly = iB.w;
  float iPitch = (clamp(uInstB.z, 0.0, 1.0) - 0.45) * sat((iMel + iChord + iPoly) * 1.35);

  // melodyPitch and chords smoothly blend nodal wave harmonics (m, n).
  // On the circular Bessel plate, keep integer azimuthal orders fixed to prevent angle seams.
  if (gPlate == 0) {
    gA1 += 0.35 * iPitch + 0.18 * iChord * sin(uInstPhase.z * 0.45);
    gA2 += 0.42 * iPitch;
    gB1 += 0.24 * iChord * cos(uInstPhase.z * 0.35);
    gB2 -= 0.32 * iPitch;
  } else if (gPlate == 1) {
    gA2 += 1.35 * iPitch + 0.55 * iChord * sin(uInstPhase.z * 0.45);
    gB2 += 1.15 * iPitch - 0.45 * iChord * cos(uInstPhase.z * 0.35);
  } else {
    gA1 += 0.52 * iPitch;
    gA2 += 0.28 * iChord * sin(uInstPhase.z * 0.40);
    gB1 -= 0.38 * iPitch;
    gB2 += 0.24 * iChord * cos(uInstPhase.z * 0.35);
  }

  // Continuous eigenmode rotation: nodal curves connect and split with zero jumps
  gTheta = 0.24 * T + 0.55 * sin(uCam.w) + 0.35 * uNeural.x + 0.45 * uAudio.z + 0.28 * uPulse.x
         + 0.55 * iMel * sin(uInstPhase.y * 0.65) + 0.32 * iChord * cos(uInstPhase.z * 0.40) + 0.26 * iBass * sin(uInstPhase.x * 0.35);

  vec2 q = card(p, 0.0);
  float rPowCh = clamp(uRift.w, 0.0, 1.5);
  float rShockCh = max(uRiftMeta.z, 0.0) * fit;
  float rTearCh = clamp(uRiftMeta.w, 0.0, 1.25);
  float rSignCh = mod(floor(uRiftMeta.x), 2.0) < 0.5 ? 1.0 : -1.0;
  vec2 rQCh = vec2(0.0);
  float rRingCh = 0.0;
  if (rPowCh > 0.001) {
    rQCh = card((uRift.xy - 0.5) * vec2(asp, 1.0) * 2.0 * fit, 0.0);
    float dCh = length(q - rQCh);
    rRingCh = exp(-16.0 * (dCh - rShockCh) * (dCh - rShockCh));
    float modeShift = (1.0 + mod(floor(uRiftMeta.x), 3.0)) * rSignCh * rPowCh * (0.65 * rTearCh + 0.35);
    if (gPlate == 1) {
      // Preserve integer azimuthal orders on the circular Bessel plate to prevent angle seams.
      gA2 += 2.8 * rSignCh * rPowCh * (0.65 * rTearCh + 0.35);
      gB2 -= 2.4 * rSignCh * rPowCh * (0.65 * rTearCh + 0.35);
    } else {
      gA1 += 0.85 * modeShift;
      gA2 -= 0.72 * modeShift;
      gB1 -= 0.65 * modeShift;
      gB2 += 0.88 * modeShift;
    }
    gTheta += rSignCh * rPowCh * 1.35 * (0.5 + 0.5 * rTearCh);
  }
  float px = max(0.5 * (length(dFdx(q)) + length(dFdy(q))), 1e-5);
  float isPaper = smoothstep(0.14, 0.34, lum(uVarVoid));

  float pd = plateSDF(q);
  float onPlate = fillAA(pd, px * 1.2);
  float rim = lineAA(abs(pd + 0.012), 0.008, px);

  // Subtle brushed metal / obsidian plate surface with raking studio key
  float brush = vnoise(vec2(q.x * 90.0, q.y * 6.0), 501) - 0.5;
  float spot = exp(-0.85 * dot(q - vec2(-0.24, 0.28), q - vec2(-0.24, 0.28)));
  vec3 plateCol = mix(cV * 0.72, cV * 1.15 + cS * (0.05 + 0.07 * spot), onPlate);
  plateCol *= 1.0 + 0.04 * brush * onPlate;
  plateCol = mix(plateCol, mix(cP, cA, 0.35) * (0.45 + 0.4 * uLight + 0.14 * iBass + 0.12 * iChord), rim * 0.65);

  if (onPlate > 0.001) {
    // Low-order acoustic plate resonance breathes on bassline + uInstPhase.x (rim stays fixed)
    float plateBreath = 1.0 + 0.048 * iBass * sin(uInstPhase.x * 0.78) + 0.022 * iKick * sin(uInstPhase.x * 1.45);
    vec2 qb = q * plateBreath;
    // Evaluate field and gradient ONCE per pixel, then linearize across 3x3 grains!
    float u0 = fieldU(qb);
    float eps = max(px * 0.75, 0.0025);
    vec2 gu = vec2(fieldU(qb + vec2(eps, 0.0)) - u0, fieldU(qb + vec2(0.0, eps)) - u0) * (plateBreath / eps);
    float gMag = sqrt(dot(gu, gu) + 0.14);

    // Fine nodal halo on the plate (faint dust residue along the standing wave valley)
    float distNode0 = abs(u0) / gMag;
    float valley0 = antinode
      ? smoothstep(0.08, 0.34, abs(u0))
      : exp(-distNode0 * distNode0 / (0.0014 + 0.0045 * sandLoad + 0.0024 * iChord));
    vec3 dustCol = mix(cP, cA, 0.28 + 0.18 * iChord);
    plateCol = mix(plateCol, dustCol * (0.42 + 0.35 * uLight + 0.16 * iPoly), valley0 * onPlate * 0.28 * sandLoad);

    // 3x3 crystalline sand grains linearized via u(c) = u0 + dot(gu, c - q)
    // Steady plate-space grain pitch derived from viewport + nominal zoom (no crawl on camera tilt)
    float pxSteady = 2.0 * fit / max(uSize.y, 1.0);
    float pitch = max(pxSteady * grainPx * 1.85, 0.0048);
    vec2 gPos = q / pitch;
    ivec2 cell0 = ivec2(floor(gPos));
    float audioBuzz = 0.18 * uAudio.y + 0.30 * uPulse.x + 0.42 * uPulse.y + 0.26 * uPulse.z
                    + 0.78 * iSnare + 0.46 * iHat + 0.30 * iBass + 0.18 * iKick;
    float grainSum = 0.0;
    float specSum = 0.0;
    vec3 grainTint = vec3(0.0);

    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        ivec2 cid = cell0 + ivec2(i, j);
        vec3 h = h3(ivec3(cid, 613 + gPlate * 7));
        vec3 h2 = h3(ivec3(cid, 709));
        // Subtle vibrational tremor in live antinodes
        vec2 cWorld = (vec2(cid) + 0.16 + 0.68 * h.xy) * pitch;
        if (plateSDF(cWorld) > -0.018) continue;
        float uC = u0 + dot(gu, cWorld - q);
        float dNode = abs(uC) / gMag;
        float settle = antinode
          ? smoothstep(0.06, 0.30, abs(uC))
          : exp(-dNode * dNode / (0.00055 + 0.0028 * sandLoad + 0.0018 * uPulse.x + 0.0018 * iBass + 0.0012 * iChord));
        // Acoustic jump-scatter: snare & hihat scatter & glitter grains near nodal lines
        float buzz = (1.0 - settle * 0.72) * audioBuzz * 0.62 * pitch;
        cWorld += buzz * vec2(sin(T * 5.0 + h.z * TAU), cos(T * 4.3 + h2.x * TAU));
        float fineScatter = (0.44 * iSnare + 0.30 * iHat) * (0.42 + 0.58 * (1.0 - settle)) * pitch;
        cWorld += fineScatter * vec2(sin(uInstPhase.w * 2.2 + h.z * TAU), cos(uInstPhase.w * 1.9 + h2.x * TAU));
        // Explosive acoustic shockwave grain scatter clamped safely inside the 3x3 cell window.
        float gShockGlow = 0.0;
        if (rPowCh > 0.001) {
          vec2 dgR = cWorld - rQCh;
          float dGR = length(dgR);
          float gRingR = exp(-16.0 * (dGR - rShockCh) * (dGR - rShockCh));
          vec2 blastDir = dGR > 1e-4 ? (dgR / dGR) : vec2(cos(h.z * TAU), sin(h.z * TAU));
          float blastAmt = min(gRingR * rPowCh * 0.40, 0.42) * pitch;
          cWorld += blastDir * blastAmt;
          gShockGlow = gRingR * rPowCh;
        }
        cWorld = clamp(cWorld, (vec2(cid) + 0.05) * pitch, (vec2(cid) + 0.95) * pitch);

        float presence = smoothstep(1.0 - sandLoad * 0.92, 1.02 - sandLoad * 0.92, settle * 0.86 + 0.26 * h.z + 0.45 * gShockGlow);
        if (presence < 0.02) continue;
        float rad = min(pitch * (0.16 + 0.27 * h2.y) * (0.55 + 0.55 * settle + 0.22 * gShockGlow) * (0.82 + 0.35 * uResonance + 0.16 * uPulse.x + 0.14 * iMel), 0.88 * pitch);
        vec2 dg = q - cWorld;
        float d = length(dg) - rad;
        float cov = fillAA(d, px * 0.95) * presence;
        if (cov > 0.005) {
          // Micro-facet normal glint per crystal grain
          vec3 gn = normalize(vec3(dg / max(rad, 1e-4), 0.72));
          vec3 ld = normalize(vec3(-0.45, 0.55, 0.70));
          float glintWave = 0.5 + 0.5 * sin(uInstPhase.w * 3.0 + h2.z * TAU * 3.0 + h.x * 5.0);
          float sparkle = 1.0 + (0.95 * iHat + 0.72 * iSnare) * (0.35 + 0.65 * glintWave) + 1.15 * gShockGlow;
          float glint = pow(max(dot(gn, ld), 0.0), 10.0) * (0.4 + 0.6 * h2.z) * sparkle;
          vec3 colG = mix(cP, cA, 0.22 + 0.55 * h2.z + 0.22 * settle + 0.20 * uPulse.z + 0.24 * iMel + 0.18 * iHat * glintWave);
          grainTint += colG * cov;
          grainSum += cov;
          specSum += glint * cov;
        }
      }
    }

    float gCov = sat(grainSum) * onPlate;
    vec3 sandCol = grainSum > 1e-4 ? (grainTint / grainSum) : cP;
    sandCol = sandCol * (0.76 + 0.65 * uLight + (0.20 * uPulse.x + 0.22 * iChord + 0.18 * iMel) * (1.0 - isPaper))
      + mix(cA, vec3(1.0), 0.55) * specSum * (1.0 - isPaper) * (0.45 + 0.85 * uLight + 0.65 * uPulse.y + 0.55 * uPulse.z + 0.55 * uPulse.w + 0.65 * iSnare + 0.75 * iHat);
    plateCol = mix(plateCol, sandCol, gCov);
  }

  // Ground vignette outside plate
  vec3 bg = cV * (0.72 + 0.28 * exp(-0.55 * dot(p, p)));
  vec3 outCol = mix(bg, plateCol, max(onPlate, rim * 0.8));
  if (rPowCh > 0.001) {
    if (isPaper > 0.5) outCol = mix(outCol, cP * 0.65, sat(rRingCh * 0.42 * rPowCh * onPlate));
    else outCol += mix(cP, cA, 0.65) * rRingCh * 0.58 * rPowCh * onPlate;
  }

  if (isPaper > 0.5) {
    ivec2 g = ivec2(floor(uv * uSize));
    outCol *= 1.0 + 0.022 * (h3(ivec3(g, 953)).x - 0.5);
    color = vec4(press(outCol), 1.0);
  } else {
    color = vec4(clamp(outCol, vec3(0.0), vec3(2.2)), 1.0);
  }
}
`;

// =========================================================================
// 30. POINCARE GARDEN
// True hyperbolic Coxeter {p, q} tessellation with exact Mobius flight,
// 48-step triangle reflection group, Wythoff truncation, and Nyquist boundary fade.
// p0 p  p1 q  p2 model (0 disk, 1 half-plane, 2 band, 3 Klein)
// p3 motif (0 parity, 1 geodesics, 2 kissing circles, 3 star, 4 scales)
// p4 line width  p5 flight radius  p6 rotation  p7 Wythoff truncation
// =========================================================================
const POINCARE = `${PRELUDE}
vec2 cmul(vec2 a, vec2 b){ return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 cdiv(vec2 a, vec2 b){ return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / max(dot(b, b), 1e-6); }
vec2 mobius(vec2 z, vec2 a){
  vec2 num = z + a;
  vec2 den = vec2(1.0 + a.x * z.x + a.y * z.y, a.x * z.y - a.y * z.x);
  return cdiv(num, den);
}
// Complex tanh for conformal band model (strip Im(w) in (-PI/2, PI/2) -> unit disk)
vec2 ctanh(vec2 w){
  vec2 e2 = vec2(clamp(2.0 * w.x, -18.0, 18.0), 2.0 * w.y);
  float ex = exp(e2.x);
  float c = cos(e2.y), s = sin(e2.y);
  vec2 ep = vec2(ex * c, ex * s);
  return cdiv(ep - vec2(1.0, 0.0), ep + vec2(1.0, 0.0));
}

void main(){
  roles();
  float T = 0.47 * uTime + uPanini.z;
  float asp = uSize.x / max(uSize.y, 1.0);
  float fit = max(1.0, uSize.y / max(uSize.x, 1.0)) * (uCam.z / 2.65);
  vec2 p = (uv - 0.5) * vec2(asp, 1.0) * 2.0 * fit;

  float pp = max(3.0, floor(uVar0.x + 0.5));
  float qq = max(3.0, floor(uVar0.y + 0.5));
  int model = clamp(int(floor(uVar0.z + 0.5)), 0, 3);
  int motif = clamp(int(floor(uVar0.w + 0.5)), 0, 4);
  float lineW = max(0.004, uVar1.x);

  // 6-instrument hyperbolic polyphony: kick, bassline, snare, melody, hihat, chords + melodyPitch
  vec4 iA = instA();
  vec4 iB = instB();
  float iKick = iA.x, iBass = iA.y, iSnare = iA.z, iMel = iA.w;
  float iHat = iB.x, iChord = iB.y, iPoly = iB.w;
  float iPitch = (clamp(uInstB.z, 0.0, 1.0) - 0.45) * sat((iMel + iChord + iPoly) * 1.35);

  float flightR = clamp(uVar1.y * (0.78 + 0.35 * uFlow + 0.18 * uPulse.x) + 0.042 * iBass * sin(uInstPhase.x * 0.68) + 0.018 * iKick, 0.05, 0.58);
  float spinRate = uVar1.z;
  float wythoff = sat(uVar1.w + 0.24 * iMel * (0.5 + 0.5 * sin(uInstPhase.y * 0.90)) + 0.22 * iPitch);
  float isPaper = smoothstep(0.14, 0.34, lum(uVarVoid));

  float px0 = 2.0 * fit / max(uSize.y, 1.0);

  // Map screen coordinate p -> Poincare disk coordinate z with local conformal scale jScale
  vec2 z = vec2(0.0);
  float jScale = 1.0;
  float mask = 1.0;
  float rimLine = 0.0;

  if (model == 0) {
    // Poincare Disk
    z = p / 0.92;
    jScale = 1.0 / 0.92;
    float r = length(z);
    mask = fillAA(r - 1.0, px0 * jScale * 1.4);
    rimLine = lineAA(abs(r - 1.0), 0.008, px0 * jScale * 1.2);
  } else if (model == 1) {
    // Upper Half-Plane -> Disk via Cayley transform (w - i) / (w + i)
    vec2 w = vec2(p.x * 1.15, p.y * 1.15 + 0.92);
    mask = fillAA(-w.y, px0 * 1.3);
    rimLine = lineAA(abs(w.y), 0.007, px0 * 1.2);
    w.y = max(w.y, 1e-3);
    vec2 den = vec2(w.x, w.y + 1.0);
    z = cdiv(vec2(w.x, w.y - 1.0), den);
    jScale = 2.30 / max(dot(den, den), 1e-4);
  } else if (model == 2) {
    // Conformal Infinite Band (built for widescreen / ultrawide flight; motion applied via periodic Mobius shift!)
    vec2 w = vec2(p.x * 1.18, p.y * (PI * 0.48));
    mask = fillAA(abs(p.y) - 0.96, px0 * 1.4);
    rimLine = lineAA(abs(abs(p.y) - 0.96), 0.007, px0 * 1.2);
    w.y = clamp(w.y, -1.52, 1.52);
    z = ctanh(w * 0.5);
    jScale = 0.75 * length(vec2(1.0, 0.0) - cmul(z, z));
  } else {
    // Beltrami-Klein Straight-Line Model
    vec2 k = p / 0.92;
    float k2 = dot(k, k);
    float r = sqrt(k2);
    mask = fillAA(r - 1.0, px0 * 1.5);
    rimLine = lineAA(abs(r - 1.0), 0.008, px0 * 1.3);
    float root = sqrt(max(1.0 - min(k2, 0.9992), 1e-4));
    z = k / (1.0 + root);
    jScale = 1.0 / max(root * (1.0 + root), 0.02);
  }

  vec3 col = cV;
  if (mask > 0.001 && dot(z, z) < 0.9995) {
    // Exact hyperbolic Coxeter triangle {p, q} mirror circle (orthogonal to unit disk)
    float ap = PI / pp, aq = PI / qq;
    float cp = cos(ap), sp = sin(ap), cq = cos(aq);
    float denom = max(cq * cq - sp * sp, 1e-4);
    float dC = cq / sqrt(denom);
    float rC = sp / sqrt(denom);
    float rC2 = rC * rC;
    vec2 C = vec2(dC, 0.0);
    vec2 nB = vec2(-sp, cp); // second straight mirror normal at angle PI/p

    // Hyperbolic Mobius portal inversion anchored directly at the click coordinate across all 4 models.
    float rPowP = clamp(uRift.w, 0.0, 1.5);
    float rRingP = 0.0;
    if (rPowP > 0.001) {
      float rShockP = max(uRiftMeta.z, 0.0) * 0.72;
      float rTearP = clamp(uRiftMeta.w, 0.0, 1.25);
      float rSignP = mod(floor(uRiftMeta.x), 2.0) < 0.5 ? 1.0 : -1.0;
      vec2 pR = (uRift.xy - 0.5) * vec2(asp, 1.0) * 2.0 * fit;
      vec2 aR;
      if (model == 0) {
        aR = pR / 0.92;
      } else if (model == 1) {
        vec2 wR = vec2(pR.x * 1.15, max(pR.y * 1.15 + 0.92, 0.05));
        aR = cdiv(vec2(wR.x, wR.y - 1.0), vec2(wR.x, wR.y + 1.0));
      } else if (model == 2) {
        vec2 wR = vec2(clamp(pR.x * 1.18, -2.0, 2.0), clamp(pR.y * (PI * 0.48), -1.35, 1.35));
        aR = ctanh(wR * 0.5);
      } else {
        vec2 kR = pR / 0.92;
        float k2R = min(dot(kR, kR), 0.92);
        if (dot(kR, kR) > 0.92) kR *= sqrt(0.92 / dot(kR, kR));
        aR = kR / (1.0 + sqrt(max(1.0 - k2R, 1e-4)));
      }
      float aLen = length(aR);
      if (aLen > 0.85) aR *= 0.85 / aLen;
      vec2 dTo = vec2(1.0 - aR.x * z.x - aR.y * z.y, -aR.x * z.y + aR.y * z.x);
      jScale *= (1.0 - dot(aR, aR)) / max(dot(dTo, dTo), 1e-4);
      vec2 zC = mobius(z, -aR);
      float rzC = length(zC);
      rRingP = exp(-14.0 * (rzC - rShockP) * (rzC - rShockP));
      float invMask = sat(0.72 * rPowP * (0.45 + 0.55 * rTearP)) * (1.0 - smoothstep(0.55, 0.92, rzC));
      float kInv = clamp(0.14 / max(rzC * rzC + 0.065, 0.065), 0.35, 2.25);
      float scaleR = mix(1.0, kInv, invMask);
      float twR = rSignP * rPowP * (1.75 * rTearP * exp(-1.8 * rzC) + 1.05 * rRingP);
      zC = rot(twR) * (zC * scaleR);
      jScale *= scaleR;
      vec2 dBack = vec2(1.0 + aR.x * zC.x + aR.y * zC.y, aR.x * zC.y - aR.y * zC.x);
      jScale *= (1.0 - dot(aR, aR)) / max(dot(dBack, dBack), 1e-4);
      z = mobius(zC, aR);
      float zLen = length(z);
      if (zLen > 0.998) z *= 0.998 / zLen;
    }

    if (model == 2) {
      // Exact periodic lattice translation along the real axis: endless seamless band glide forever!
      float hEdge = clamp(dC - rC, 0.05, 0.98);
      float L = max(2.0 * log((1.0 + hEdge) / (1.0 - hEdge)), 0.4);
      float tt = mod(0.24 * T + 0.35 * uCam.x, L) - 0.5 * L;
      float bandShift = 0.08 * iBass * sin(uInstPhase.x * 0.62) + 0.05 * iChord * cos(uInstPhase.z * 0.45);
      vec2 b = vec2(tanh(0.5 * tt + bandShift), 0.14 * sin(0.22 * T + uCam.y) + 0.09 * iMel * sin(uInstPhase.y * 0.78));
      b.y = clamp(b.y, -0.35, 0.35);
      vec2 dB = vec2(1.0 + b.x * z.x + b.y * z.y, b.x * z.y - b.y * z.x);
      jScale *= (1.0 - dot(b, b)) / max(dot(dB, dB), 1e-4);
      z = mobius(z, b);
    } else {
      // Smooth endless hyperbolic isometry (closed Mobius orbit, zero reset!)
      float angOrb = 0.26 * T + uCam.x * 0.45 + 0.15 * uNeural.x
                   + 0.22 * iBass * sin(uInstPhase.x * 0.42) + 0.20 * iChord * cos(uInstPhase.z * 0.36);
      vec2 a = flightR * vec2(cos(angOrb), sin(angOrb * 0.72 + 0.4));
      float spin = spinRate * T + 0.4 * uCam.w + 0.25 * uCam.y
                 + 0.30 * iMel * sin(uInstPhase.y * 0.45) + 0.22 * iChord * cos(uInstPhase.z * 0.32) + 0.14 * iBass * sin(uInstPhase.x * 0.38);
      z = rot(spin) * z;
      vec2 denM = vec2(1.0 + a.x * z.x + a.y * z.y, a.x * z.y - a.y * z.x);
      float mobScale = (1.0 - dot(a, a)) / max(dot(denM, denM), 1e-4);
      z = mobius(z, a);
      jScale *= mobScale;
    }

    // Tactile hover petal-bloom in Poincare Garden: cursor gently curves & opens hyperbolic petals!
    if (uPointer.z > 0.001) {
      vec2 ptrD = clamp((uPointer.xy - 0.5) * 2.0, vec2(-0.85), vec2(0.85));
      vec2 hp = ptrD * (0.28 * uPointer.z * (0.55 + 0.55 * uPointer.w));
      vec2 denP = vec2(1.0 + hp.x * z.x + hp.y * z.y, hp.x * z.y - hp.y * z.x);
      float pMob = (1.0 - dot(hp, hp)) / max(dot(denP, denP), 1e-4);
      z = mobius(z, hp);
      jScale *= pMob;
    }

    int flips = 0;
    float depthAcc = 0.0;
    for (int iter = 0; iter < 48; iter++) {
      bool moved = false;
      if (z.y < 0.0) {
        z.y = -z.y;
        flips++;
        moved = true;
      }
      float db = dot(z, nB);
      if (db > 0.0) {
        z -= 2.0 * db * nB;
        flips++;
        moved = true;
      }
      vec2 dz = z - C;
      float d2 = dot(dz, dz);
      if (d2 < rC2) {
        float invF = rC2 / max(d2, 1e-6);
        z = C + dz * invF;
        jScale *= invF;
        flips++;
        depthAcc += 1.0;
        moved = true;
      }
      if (!moved) break;
    }

    // Pixel footprint in fundamental triangle coordinates (exact Nyquist limit!)
    float pxT = px0 * jScale;
    float nyquist = smoothstep(0.06, 0.24, pxT);

    // Distances to the three fundamental triangle mirrors
    float d0 = abs(z.y);
    float d1 = abs(dot(z, nB));
    float d2 = abs(length(z - C) - rC);
    float dEdge = min(d0, min(d1, d2));

    // Wythoff generator point inside fundamental triangle: interpolates origin -> dual vertex -> edge midpoint
    float vEdge = dC - rC; // vertex on x-axis
    vec2 wy = mix(vec2(0.0), vec2(vEdge * 0.72, vEdge * 0.22), wythoff);
    float dWy = length(z - wy);
    float dOrigin = length(z);

    float par = float(flips & 1);
    float ringPhase = (model == 2 ? 0.0 : 0.45 * depthAcc) - 0.5 * T + 1.8 * uAudio.z + 1.4 * uPulse.z
                    + 1.10 * iChord * sin(uInstPhase.z * 0.60) + 0.72 * iPitch;
    float ringWave = 0.5 + 0.5 * cos(ringPhase);
    vec3 tileA = mix(cP, cS, 0.28 + 0.44 * ringWave) * (1.0 + 0.24 * iChord * ringWave);
    vec3 tileB = mix(cV * 1.35 + 0.08 * cS, cS, 0.35 + 0.25 * uResonance + 0.22 * uPulse.x + 0.22 * iPoly);
    if (isPaper > 0.5) {
      tileA = mix(cV, cP, 0.14 + 0.06 * uPulse.x + 0.10 * iChord);
      tileB = mix(cV, cS, 0.08 + 0.05 * uPulse.z + 0.08 * iPoly);
    }

    vec3 surf = mix(tileA, tileB, par);
    float wLine = lineW * (0.78 + 0.55 * uDensity + 0.24 * uPulse.x + 0.22 * iMel + 0.16 * iChord + 0.12 * iKick);
    float glowAmt = (0.45 * uPulse.y + 0.35 * uPulse.w) * (1.0 - isPaper);

    if (motif == 0) {
      // Parity stained-glass facets with delicate brass ribs
      float bevel = smoothstep(0.0, 0.08, dEdge);
      surf *= 0.74 + 0.34 * bevel;
      float rib = lineAA(dEdge, wLine, pxT);
      surf = mix(surf, cA, rib * 0.85);
      glowAmt = rib * 0.65;
    } else if (motif == 1) {
      // Pure hyperbolic geodesics & Wythoff dual lines
      float gMain = lineAA(d2, wLine * 1.1, pxT);
      float gDual = lineAA(min(d0, d1), wLine * 0.75, pxT);
      float gWy = lineAA(abs(dWy - vEdge * 0.36), wLine * 0.65, pxT) * wythoff;
      float net = max(gMain, max(gDual * 0.72, gWy * 0.85));
      surf = mix(cV + 0.08 * surf, mix(cP, cA, gMain), net);
      glowAmt = net * 0.9;
    } else if (motif == 2) {
      // Kissing hyperbolic circles packed to the boundary
      float rad = vEdge * (0.48 + 0.36 * wythoff);
      float dCirc = abs(dOrigin - rad);
      float ring = lineAA(dCirc, wLine * 1.25, pxT);
      float disc = fillAA(dOrigin - rad, pxT * 1.2);
      vec3 inner = mix(cP, cS, ringWave) * (0.35 + 0.55 * (1.0 - dOrigin / max(rad, 0.01)));
      surf = mix(cV + 0.06 * tileB, inner, disc * 0.85);
      surf = mix(surf, cA, ring * 0.92);
      glowAmt = ring * 0.95;
    } else if (motif == 3) {
      // Self-dual hyperbolic star rosettes
      float starD = min(dWy, dEdge * 1.35);
      float petals = lineAA(abs(dWy - 0.16 * (0.6 + wythoff)), wLine, pxT);
      float ribs = lineAA(dEdge, wLine * 0.85, pxT);
      float node = fillAA(dOrigin - 0.045, pxT * 1.2);
      surf = mix(surf * 0.45, cP, ribs * 0.85);
      surf = mix(surf, cA, max(petals, node) * 0.95);
      glowAmt = max(ribs * 0.5, max(petals, node));
    } else {
      // Overlapping iridescent hyperbolic scales
      float sc = smoothstep(0.0, vEdge * 0.85, dWy);
      vec3 irides = 0.5 + 0.5 * cos(TAU * (0.18 * depthAcc + 0.6 * sc + vec3(0.0, 0.33, 0.67)));
      surf = mix(cP, mix(cS, irides * cA, 0.55), sc) * (0.45 + 0.65 * (1.0 - 0.45 * par));
      float rimSc = lineAA(d2, wLine * 0.9, pxT);
      surf = mix(surf, cA, rimSc * 0.8);
      glowAmt = rimSc * 0.7;
    }

    // Fade sub-pixel tiles near the ideal boundary smoothly to their mean color (zero shimmer!)
    vec3 meanCol = 0.5 * (tileA + tileB);
    surf = mix(surf, meanCol, nyquist);
    if (isPaper < 0.5) {
      surf *= 0.72 + 0.62 * uLight;
      surf += cA * glowAmt * (0.18 + 0.48 * uResonance + 0.22 * uAudio.w + 0.44 * iMel + 0.30 * iChord) * (1.0 - nyquist);
      if (rPowP > 0.001) surf += mix(cP, cA, 0.58) * rRingP * 0.92 * rPowP;
    } else if (rPowP > 0.001) {
      surf = mix(surf, mix(cP, cS, 0.45) * 0.72, sat(rRingP * 0.48 * rPowP));
    }
    col = mix(cV, surf, mask);
  }

  // Crisp boundary horizon / astrolabe frame
  vec3 rimCol = isPaper > 0.5 ? cP * 0.65 : mix(cA, cP, 0.4) * (0.65 + 0.5 * uLight + 0.28 * iSnare + 0.22 * iHat);
  col = mix(col, rimCol, rimLine * 0.75);

  // Snare & hihat sparkle along boundary-horizon stars
  float starGate = sat(iSnare * 1.10 + iHat * 0.95);
  if (starGate > 0.001) {
    float bd = (model == 0 || model == 3) ? abs(length(p / 0.92) - 1.0)
             : (model == 1) ? abs(p.y * 1.15 + 0.92)
             : abs(abs(p.y) - 0.96);
    if (bd < 0.14) {
      float ba = (model == 0 || model == 3) ? ang(p) * 10.0 : p.x * 11.0;
      float bid = floor(ba);
      float bf = fract(ba) - 0.5;
      vec3 sh = h3(ivec3(int(bid), model * 19 + 3, 811));
      float twinkle = 0.5 + 0.5 * sin(uInstPhase.w * 2.8 + sh.x * TAU * 3.0 + sh.y * 5.0);
      float starD = length(vec2(bf, (bd - 0.032 * sh.y) * 9.0));
      float spark = exp(-starD * starD * 34.0) * twinkle * starGate * (0.45 + 0.55 * sh.z);
      if (isPaper > 0.5) {
        col = mix(col, cP, sat(spark * 0.48));
      } else {
        col += mix(cA, vec3(1.0, 0.96, 0.88), 0.45) * spark * 0.95;
      }
    }
  }

  if (isPaper > 0.5) {
    ivec2 g = ivec2(floor(uv * uSize));
    col *= 1.0 + 0.022 * (h3(ivec3(g, 967)).x - 0.5);
    color = vec4(press(col), 1.0);
  } else {
    color = vec4(clamp(col, vec3(0.0), vec3(2.2)), 1.0);
  }
}
`;

export const WORLDS = [
  {
    id: 'suminagashi',
    name: 'Suminagashi',
    short: 'Sumi',
    renderer: 'glsl',
    group: 'original',
    defaultWarp: 1,
    macroBias: [0.50, 0.56, 0.40, 0.54],
    paletteAffinity: { 'abyssal-cyan': 0.8, 'rothko-ochre': 0.6, 'devi-crimson': 0.5 },
    // p0 comp (0 one heart, 1 two hearts, 2 garden, 3 combed, 4 bouquet)  p1 rings  p2 irreg
    // p3 comb  p4 tines  p5 vortex angle  p6 breeze draft  p7 ink share
    variations: [
      V(0, 'one-breath', 'One Breath', 'Concentric sumi rings spreading from a single brush',
        [0, 24, .06, 0, 0, 0, .35, .50], [.76, .74, .68], [.04, .05, .07], [.16, .24, .34], [.68, .12, .08]),
      V(1, 'two-voices', 'Two Voices', 'Two ink hearts gently pushing each other aside',
        [1, 22, .10, 0, 0, 0, .25, .45], [.75, .72, .65], [.03, .12, .32], [.62, .16, .10], [.18, .38, .44]),
      V(2, 'combed-tide', 'Combed Tide', 'Seven fine comb tines pulling ink into feathered plumes',
        [3, 20, .15, .60, 7, 0, .10, .60], [.74, .71, .64], [.04, .18, .36], [.14, .44, .42], [.72, .46, .12]),
      V(3, 'ink-cyclone', 'Ink Cyclone', 'Quiet concentric drops wound into a slow dark spiral',
        [0, 26, .05, 0, 0, 2.4, .20, .35], [.76, .74, .69], [.05, .06, .09], [.38, .18, .22], [.72, .22, .12]),
      V(4, 'garden-of-drops', 'Garden of Drops', 'Many floating sources touching across still water',
        [2, 28, .50, 0, 0, .3, .15, .70], [.75, .72, .66], [.08, .30, .28], [.64, .32, .14], [.14, .18, .36]),
      V(5, 'bouquet', 'Bouquet', 'Clustered ink drops drawn outward into marbled blossoms',
        [4, 24, .20, .45, 5, .8, .10, .65], [.77, .73, .67], [.62, .12, .18], [.12, .34, .32], [.72, .48, .14]),
      V(6, 'hairline', 'Hairline', 'Whisper-thin filaments drifting across wide quiet paper',
        [0, 28, .03, .15, 1, .5, .50, .12], [.77, .75, .70], [.06, .08, .12], [.28, .32, .38], [.66, .18, .12]),
      V(7, 'night-water', 'Night Water', 'Silver and cyan ink floating across black lacquer water',
        [1, 24, .12, .25, 3, 1.2, .30, .40], [.005, .007, .014], [.68, .82, .94], [.14, .58, .78], [.98, .84, .52]),
      V(8, 'counter-current', 'Counter Current', 'Two opposed eddies raking pigment in opposite sweeps',
        [2, 18, .30, .70, 2, -1.6, .20, .55], [.74, .71, .64], [.06, .16, .34], [.68, .22, .12], [.62, .46, .16]),
      V(9, 'the-last-ring', 'The Last Ring', 'Six unhurried rings resting in generous silence',
        [0, 6, .20, .10, 1, .2, .60, .25], [.76, .74, .68], [.08, .09, .11], [.36, .32, .26], [.68, .16, .10]),
    ],
    fragmentSource: SUMINAGASHI,
  },
  {
    id: 'chladni-sand',
    name: 'Chladni Sand',
    short: 'Chladni',
    renderer: 'glsl',
    group: 'original',
    defaultWarp: 2,
    macroBias: [0.62, 0.34, 0.78, 0.56],
    paletteAffinity: { 'obsidian-gold': 1.0, 'rothko-ochre': 0.6, 'abyssal-cyan': 0.4 },
    // p0 plate (0 square, 1 circle, 2 hex)  p1,p2 mode A  p3,p4 mode B
    // p5 grain px  p6 sand load  p7 parity (-1, +1, or 2 = antinode powder)
    variations: [
      V(0, 'golden-silence', 'Golden Silence', 'Fine gold quartz settling into black glass nodal lines',
        [0, 3, 5, 2, 7, 3.0, .55, 1], [.005, .006, .010], [.96, .70, .24], [.28, .22, .14], [1.0, .92, .66]),
      V(1, 'brass-square', 'Brass Square', 'Wide harmonic arches traced across dark hammered brass',
        [0, 1, 4, 3, 6, 3.6, .65, -1], [.014, .009, .004], [.98, .66, .20], [.54, .32, .10], [1.0, .90, .56]),
      V(2, 'round-table', 'Round Table', 'Bessel sixfold symmetry unfolding into three petals',
        [1, 6, 9.9, 3, 13, 2.6, .60, 1], [.006, .008, .014], [.86, .88, .96], [.18, .38, .68], [1.0, .94, .82]),
      V(3, 'snow-frequency', 'Snow Frequency', 'Hexagonal plate vibrating into crystalline ice geometry',
        [2, 4, 0, 7, .5, 2.4, .50, 1], [.004, .010, .018], [.58, .92, 1.0], [.14, .44, .76], [.96, .99, 1.0]),
      V(4, 'high-voice', 'High Voice', 'Intricate lacework of high-order square overtones',
        [0, 9, 14, 11, 16, 1.8, .45, -1], [.008, .005, .012], [.98, .58, .34], [.52, .18, .38], [1.0, .88, .72]),
      V(5, 'low-drum', 'Low Drum', 'Coarse golden grains riding wide circular resonance rings',
        [1, 0, 5.5, 2, 7, 4.5, .80, 1], [.012, .006, .004], [.96, .52, .14], [.42, .18, .08], [1.0, .84, .46]),
      V(6, 'cross-plate', 'Cross Plate', 'Sparse silver diagonal nodal cross on slate obsidian',
        [0, 2, 6, 4, 10, 3.2, .30, -1], [.006, .007, .011], [.82, .86, .92], [.22, .28, .38], [.98, .96, .92]),
      V(7, 'coarse-quartz', 'Coarse Quartz', 'Large individual crystals gathering along low harmonics',
        [0, 1, 2, 2, 5, 6.0, .85, 1], [.009, .006, .005], [.98, .78, .42], [.46, .28, .16], [1.0, .96, .80]),
      V(8, 'blue-powder', 'Blue Powder', 'Weightless cyan powder dancing inside live antinodes',
        [1, 12, 17, 8, 19, 1.6, .50, 2], [.003, .008, .016], [.14, .84, .96], [.12, .32, .78], [.82, .98, 1.0]),
      V(9, 'graphite-plate', 'Graphite Plate', 'Fine dark graphite dust aligned on warm rag paper',
        [2, 5, .25, 9, 0, 2.0, .40, 1], [.76, .74, .69], [.06, .06, .08], [.34, .33, .31], [.16, .14, .12]),
    ],
    fragmentSource: CHLADNI,
  },
  {
    id: 'poincare-garden',
    name: 'Poincaré Garden',
    short: 'Poincaré',
    renderer: 'glsl',
    group: 'original',
    defaultWarp: 3,
    macroBias: [0.64, 0.38, 0.60, 0.60],
    paletteAffinity: { 'dichroic-prism': 0.8, jalaseema: 0.7, 'obsidian-gold': 0.6 },
    // p0 p  p1 q  p2 model (0 disk, 1 half-plane, 2 band, 3 Klein)
    // p3 motif (0 parity, 1 geodesics, 2 kissing circles, 3 star, 4 scales)
    // p4 line width  p5 flight radius  p6 spin  p7 Wythoff truncation
    variations: [
      V(0, 'seven-gates', 'Seven Gates', 'Heptagonal hyperbolic chambers meeting three at every corner',
        [7, 3, 0, 0, .012, .40, .20, 0], [.005, .007, .016], [.92, .62, .22], [.14, .38, .78], [1.0, .88, .58]),
      V(1, 'right-angles-only', 'Right Angles Only', 'Fivefold hyperbolic geodesics crossing strictly at right angles',
        [5, 4, 0, 1, .020, .35, -.15, .5], [.004, .008, .018], [.16, .84, .94], [.62, .26, .92], [.96, .94, .76]),
      V(2, 'half-plane-tide', 'Half Plane Tide', 'Hyperbolic triangles receding toward an infinite horizon',
        [3, 7, 1, 0, .010, .30, 0, 0], [.004, .010, .020], [.18, .66, .88], [.86, .48, .18], [.94, .92, .78]),
      V(3, 'infinite-corridor', 'Infinite Corridor', 'Conformal band of stars built for wide horizontal flight',
        [6, 4, 2, 3, .014, .50, 0, .3], [.006, .005, .014], [.88, .32, .72], [.14, .76, .82], [1.0, .86, .50]),
      V(4, 'straight-lines', 'Straight Lines', 'Beltrami-Klein disk where every hyperbolic arc becomes straight',
        [4, 5, 3, 1, .016, .30, .10, 1], [.010, .006, .006], [.96, .34, .18], [.86, .66, .22], [1.0, .92, .72]),
      V(5, 'kissing-circles', 'Kissing Circles', 'Tangent octagonal rings packed all the way to the rim',
        [8, 3, 0, 2, .018, .45, .25, .5], [.004, .009, .014], [.14, .82, .64], [.18, .44, .88], [.94, .96, .76]),
      V(6, 'scale-armour', 'Scale Armour', 'Iridescent overlapping scales across a four-six lattice',
        [4, 6, 0, 4, .008, .25, .30, .7], [.006, .005, .014], [.22, .78, .92], [.82, .28, .88], [1.0, .86, .48]),
      V(7, 'star-court', 'Star Court', 'Self-dual fivefold hyperbolic stars turning in deep gold',
        [5, 5, 0, 3, .022, .20, -.25, .6], [.012, .005, .005], [.96, .58, .16], [.72, .16, .24], [1.0, .92, .64]),
      V(8, 'paper-infinity', 'Paper Infinity', 'Hairline non-Euclidean copperplate etching on archival paper',
        [3, 8, 0, 1, .006, .35, .12, .2], [.76, .74, .68], [.08, .10, .14], [.44, .24, .18], [.06, .07, .10]),
      V(9, 'the-far-edge', 'The Far Edge', 'Monumental twelve-sided rings sweeping along an endless band',
        [12, 3, 2, 2, .012, .55, 0, .9], [.003, .007, .016], [.24, .64, .98], [.76, .32, .92], [.96, .92, .68]),
    ],
    fragmentSource: POINCARE,
  },
];
