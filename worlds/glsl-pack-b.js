// worlds/glsl-pack-b.js
// Yantra Nalicht, GLSL Pack B: four WebGL2 worlds, ten curated editions each.
//
//   conduit-weave      after @andrewmcwhae    graphic (inks through the inverse ACES curve)
//   kinetic-tapestry   after @ralenarc        graphic
//   water-glint        after @matialonsor     light (scene linear HDR)
//   starburst-tunnel   after @doortodivinity  light
//
// Shared laws:
//   * One clock, T = .47*uTime + uPanini.z. Live macros and audio never multiply time.
//   * Graphic worlds compose in display-linear swatches and pass once through ink(). The base
//     picture stays at or below luminance .84, so paper never crosses the bloom threshold (.85).
//   * Patterns are box filtered to their own average below Nyquist. Derivatives are taken only
//     on continuous coordinates, in uniform control flow, at the top of main().
//   * Hashes are integer PCG. Loop bounds are compile-time constants.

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

#define TAU 6.28318530718
#define PI 3.14159265359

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
float cross2(vec2 a, vec2 b){ return a.x * b.y - a.y * b.x; }
// Bass, snare, air, drop. Bounded amplitudes only: never in the clock, a floor or a hash.
vec4 pulse(){ return clamp(uPulse, 0.0, 1.5); }
// 6-instrument polyphony: uInstA=(kick,bass,snare,melody), uInstB=(hihat,chords,melPitch,poly).
// Strictly zero when uInstA==0 and uInstB.xyw==0 (whether uInstB.z rests at 0.45 or 0.0).
vec4 instA(){ return clamp(uInstA, 0.0, 1.2); }
vec4 instB(){ return vec4(clamp(uInstB.xy, 0.0, 1.2), clamp(uInstB.z, 0.0, 1.0), clamp(uInstB.w, 0.0, 1.2)); }
float instPitch(vec4 ia, vec4 ib){ return (ib.z - 0.45) * smoothstep(0.0, 0.08, ia.w + ib.w); }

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

uvec3 pcg(uvec3 v){
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
// Upper 24 bits only, so the result stays strictly below 1.0.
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

// Inverse of the composite ACES curve. Input is the wanted display-linear value.
// A hue-preserving shoulder keeps bright swatches inside the invertible range.
vec3 ink(vec3 y){
  y = max(y, vec3(0.0));
  float m = maxc(y);
  if (m > 0.70) y *= (0.70 + 0.10 * (1.0 - exp(-(m - 0.70) / 0.10))) / m;
  y = min(y, vec3(0.80));
  vec3 a = 2.51 - 2.43 * y;
  vec3 b = 0.59 * y - 0.03;
  return (b + sqrt(b * b + 0.56 * a * y)) / (2.0 * a);
}
vec3 capLum(vec3 c){ return c * min(1.0, 0.8398 / max(lum(c), 1e-4)); }
vec3 paperCap(vec3 c){ return c * min(1.0, 0.8398 / max(maxc(c), 1e-4)); }

float fillAA(float d, float px){ return sat(0.5 - d / max(px, 1e-6)); }
// Exact box filtered hairline: the difference of two edge ramps.
float bandAA(float d, float w, float px){
  float q = max(px, 1e-6);
  return sat((w - d) / q + 0.5) - sat((-w - d) / q + 0.5);
}

// The artwork as a panel in space. h is the height of a layer above the panel.
vec2 card(vec2 p, float h){
  float D = 3.2;
  vec3 o = vec3(0.0, 0.0, D * uCam.z / 2.65), r = vec3(p / D, -1.0);
  mat2 X = rot(-0.30 * clamp(uCam.y - 0.12, -1.0, 1.0)), Y = rot(0.38 * sin(uCam.x));
  o.yz = X * o.yz; r.yz = X * r.yz;
  o.xz = Y * o.xz; r.xz = Y * r.xz;
  return (o + r * ((h - o.z) / min(r.z, -0.08))).xy;
}
`;

// =====================================================================================
// 5. CONDUIT WEAVE
// Every lattice vertex carries one bit. A ribbon crosses a cell edge only where the two
// vertex bits differ, so each cell has an even number of openings and no path can end.
// =====================================================================================
const CONDUIT = `${PRELUDE}
struct Strand { float d; float s; vec2 g; ivec2 a; ivec2 b; int ia; int ib; };

int gMode, gSeed, gCross;
ivec2 gN;
vec2 gFrame;
float gFlip, gLanes, gDuty, gTube, gHead, gTail, gBreak, gPaper, gPitch, gS;
float gRiftPow, gRiftShock, gRiftTear;
vec2 gRiftG;
vec3 cL, gSun, gHalf;
vec4 gHit, gIA, gIB;

vec3 ramp(float t){
  t = fract(t) * 4.0;
  float f = smoothstep(0.15, 0.85, fract(t));
  if (t < 1.0) return mix(cP, cS, f);
  if (t < 2.0) return mix(cS, cA, f);
  if (t < 3.0) return mix(cA, cL, f);
  return mix(cL, cP, f);
}

// Vertex bit. sweep runs from zero to one while a living vertex hands over to its new state.
// Living vertices are spaced so that every cell touches exactly one of them.
int spinAt(ivec2 v, out float sweep){
  sweep = 1.0;
  if (gMode == 1) {
    if (any(greaterThan(abs(vec2(v)) * vec2(0.8660254, 0.5), gFrame - 0.2))) return 0;
  } else {
    if (any(greaterThanEqual(abs(v), gN))) return 0;
  }
  // Quadtree editions keep wide quiet districts that the fine lattice can move into.
  if (gMode == 2 && vnoise(vec2(v) * 0.43 + 9.0, gSeed + 2) > 0.50) return 0;
  vec3 r = h3(ivec3(v, gSeed + 7));
  int a = h3(ivec3(v.x, 0, gSeed)).x > 0.5 ? 1 : 0;
  int b = h3(ivec3(0, v.y, gSeed + 3)).x > 0.5 ? 1 : 0;
  int c = r.x < gBreak ? 1 : 0;
  int s = (a ^ b) ^ c;
  // The offset keeps both operands of the integer remainder positive.
  bool living = gMode == 1
    ? (v.y + 3000) % 3 == 2 && (v.x + 3000) % 3 == 0
    : ((v.x | v.y) & 1) == 0;
  if (living && r.y < (gMode == 1 ? 0.66 : 0.44)) {
    // One hand-over takes 0.020 of the flip clock, about two seconds.
    float e = gFlip + r.z * 8.0, turns = floor(e);
    sweep = min((e - turns) / 0.020, 1.0);
    s = s ^ (int(turns) & 1);
  }
  // Click-rift Truchet circuit reroute: traveling band flips sparse living vertices smoothly with zero corner pop.
  if (living && gRiftPow > 0.001) {
    vec2 gv = gMode == 1 ? vec2(v) * vec2(0.8660254, 0.5) : vec2(v);
    float rv = length(gv - gRiftG);
    float shockG = gRiftShock * gS;
    float bandR = 2.6 + 1.8 * gRiftTear;
    float dFront = shockG - rv;
    if (dFront > 0.0 && dFront < bandR) {
      s = s ^ 1;
      float lead = sat(dFront / 0.55);
      float trail = sat((bandR - dFront) / 0.65);
      float env = min(lead, trail) * sat(gRiftPow * 2.0);
      if (env < 1.0) sweep = min(sweep, env);
    }
  }
  return s;
}

// Share of the new state at distance d from the vertex that turned. R is the farthest point
// of the cell. Both ends are exact, so a settled cell never pays for a second pass.
float renewed(float d, float R, float sweep){
  if (sweep >= 1.0) return 1.0;
  float front = mix(-0.16, R + 0.16, smoothstep(0.0, 1.0, sweep));
  return 1.0 - smoothstep(front - 0.16, front + 0.16, d);
}

// Fine vertices are forced to zero on the border of their coarse cell: closed districts.
int fineAt(ivec2 id, ivec2 j){
  if (j.x <= 0 || j.y <= 0 || j.x >= 4 || j.y >= 4) return 0;
  return h3(ivec3(id * 4 + j, gSeed + 71)).x > 0.5 ? 1 : 0;
}

// Colour coordinate and signal phase, shared by both cells that meet at an edge.
// The colour drifts over the lattice on three crossed waves. This runs twice per strand, and the
// waves cost one line where value noise cost four integer hashes.
vec2 edgeVal(ivec2 key){
  vec3 r = h3(ivec3(key, gSeed + 21));
  vec2 k = vec2(key);
  vec3 w = sin(vec3(dot(k, vec2(0.121, 0.052)), dot(k, vec2(-0.047, 0.137)), dot(k, vec2(0.083, -0.094)))
             + float(gSeed) * vec3(1.31, 2.17, 0.73) + 0.05 * gFlip);
  return vec2(0.85 + 0.34 * (w.x + w.y + 0.7 * w.z) + 0.34 * r.x, r.y);
}

// Integral of a centred stripe train, for an exact box filter at any scale.
float stripeI(float y, float L, float duty){
  y = clamp(y, 0.0, L);
  float n = floor(y);
  return n * duty + clamp(y - n - 0.5 * (1.0 - duty), 0.0, duty);
}

// Monotone signal phase along a strand. Unequal ends run from entry to exit. Equal ends only
// occur at crossings, where the signal relays through the shared centre phase pc.
float runPhase(float s, float pa, float pb, float pc, int ia, int ib){
  if (ia != ib) {
    if (ia == 1) return pa + fract(pb - pa) * s;
    return pb + fract(pa - pb) * (1.0 - s);
  }
  float m = abs(2.0 * s - 1.0);
  float q = s < 0.5 ? pa : pb;
  if (ia == 1) return q + fract(pc - q) * (1.0 - m);
  return pc + fract(q - pc) * m;
}

// Role of a lane: 0 on the spine (the middle pair when the count is even), 1 on the border.
// Three and four lane ribbons have no flank, so their border keeps part of that colour.
// The rank is symmetric, so it agrees across every cell edge whichever way a strand turns.
float laneRank(float n){
  float mid = 0.5 * (gLanes - 1.0), off = 0.5 * mod(gLanes + 1.0, 2.0);
  float rank = sat((abs(clamp(n, 0.0, gLanes - 1.0) - mid) - off) / max(mid - off, 0.5));
  return rank * (gLanes < 4.5 ? 0.80 : 1.0);
}

// Warm focal spine, cooler saturated flanks, velvet borders. On paper the order is told by
// ink strength instead of light: the spine prints solid and the borders sink into the ground.
vec3 laneTone(vec3 c, float spine, float flank, float edge){
  float l = lum(c);
  vec3 warm = c * vec3(1.30, 1.15, 0.94);
  vec3 cool = max(mix(vec3(l), c, 1.16), vec3(0.0)) * vec3(0.80, 0.92, 1.05);
  vec3 matte = mix(mix(vec3(l), c, 0.72) * 0.50, cV, 0.10);
  vec3 glow = warm * spine + cool * flank + matte * edge;
  return mix(glow, mix(c, cV, 0.12 * flank + 0.32 * edge), gPaper);
}

void lay(Strand k, float pc, float px, float alpha, float gate, inout vec3 col, inout vec3 fire){
  vec2 ea = edgeVal(k.a), eb = edgeVal(k.b);
  float q = max(px * gLanes / 0.84, 1e-3);
  float y = (k.d / 0.84 + 0.5) * gLanes;
  float duty = clamp(gDuty, 0.0, 0.97);
  float cov = sat((stripeI(y + 0.5 * q, gLanes, duty) - stripeI(y - 0.5 * q, gLanes, duty)) / q);
  float x = clamp((fract(y) - 0.5) / max(0.5 * duty, 0.02), -1.0, 1.0);
  float tube = gTube * (1.0 - smoothstep(0.30, 0.85, q));
  vec3 n = vec3(k.g * x, sqrt(max(1.0 - x * x, 0.0)));
  float dif = max(dot(n, gSun), 0.0);
  float spe = pow(max(dot(n, gHalf), 0.0), 42.0) * (1.0 + 0.9 * gHit.y + 1.4 * gHit.w);
  // The step between two lanes is box filtered. Unresolved lanes melt into one smooth profile.
  float gap = floor(y + 0.5);
  float rank = mix(laneRank(gap - 1.0), laneRank(gap), sat((y - gap) / q + 0.5));
  rank = mix(rank, sat(abs(k.d) / 0.42), smoothstep(0.60, 1.60, q));
  float spine = 1.0 - smoothstep(0.0, 0.45, rank);
  float edge = smoothstep(0.55, 1.0, rank);
  float flank = 1.0 - spine - edge;
  float hue = mix(ea.x, eb.x, smoothstep(0.0, 1.0, k.s));
  float t = hue + 0.17 * tube * n.x * (1.0 + 0.8 * gHit.w) + 0.07 * flank * (1.0 + gHit.z);
  vec3 c = laneTone(ramp(t) * mix(1.0, 0.26 + 0.92 * dif, tube), spine, flank, edge);
  // Iridescent sheen: a band of light that follows the colour field. Its place belongs to the
  // clock, only its strength to the drop, so it never jumps.
  float band = 0.5 + 0.5 * sin(TAU * (1.6 * hue + 0.10 * rank) - 2.0 * gHead);
  c *= 1.0 + band * band * (0.75 * gHit.w + 0.22 * gHit.z + 0.30 * gIB.y + 0.16 * gIB.w) * mix(1.0, 0.30, gPaper);
  // Only the spine has a bright filament along its own axis.
  c *= 1.0 + 0.16 * spine * (1.0 - gPaper) * (1.0 - x * x) * (1.0 - smoothstep(0.25, 0.70, q));
  c += tube * spe * (0.12 + 0.34 * uLight) * (1.0 - 0.70 * edge) * (1.0 + 0.55 * gIA.z);
  col = mix(col, c, cov * alpha);
  // The spine carries the signal. The flanks answer half a period later, the borders stay dark.
  float rPh = runPhase(k.s, ea.y, eb.y, pc, k.ia, k.ib);
  float head = gHead - rPh;
  float u = fract(head - 0.12 * abs(k.d)), echo = fract(head + 0.5 - 0.10 * rank);
  float signal = 1.45 * spine * smoothstep(0.0, 0.05, u) * exp(-u / gTail)
              + 0.42 * flank * smoothstep(0.0, 0.04, echo) * exp(-echo / (0.55 * gTail));
  // A small hot core rides directly behind the head, on the crown of the spine only.
  float crown = mix(1.0 - x * x, 0.6, smoothstep(0.25, 0.70, q));
  float hot = 1.5 * spine * crown * smoothstep(0.0, 0.015, u) * exp(-u / 0.035);
  vec3 spark = c * signal + mix(c, vec3(maxc(c)), 0.60) * hot;
  // Independent 6-instrument conduit currents:
  // Bassline thick bus currents across all lanes on uInstPhase.x.
  float bassPh = fract(0.28 * uInstPhase.x - rPh);
  float busWeight = 0.48 + 0.52 * (1.0 - edge);
  float bassBus = gIA.y * busWeight * smoothstep(0.0, 0.07, bassPh) * exp(-bassPh / (0.26 + 0.12 * uFlow));
  // Melody singing lead trails on spine crown with pitch tint via uInstPhase.y.
  float melTrail = gIA.w * spine * crown * smoothstep(0.0, 0.022, u) * exp(-u / (0.14 + 0.08 * gIA.w));
  vec3 melCol = mix(c, cL, sat(0.35 + 0.55 * gPitch));
  // Snare rapid node-junction flashes at cell entries/exits and crossings.
  float nodeEnd = max(exp(-k.s * k.s * 38.0), exp(-(1.0 - k.s) * (1.0 - k.s) * 38.0));
  float nodeMid = (k.ia == k.ib ? 1.0 : 0.35) * exp(-(k.s - 0.5) * (k.s - 0.5) * 32.0);
  float nodeStrobe = 0.45 + 0.55 * sin(2.6 * uInstPhase.w + pc * 19.0 + ea.y * 11.0);
  float nodeFlash = gIA.z * max(nodeEnd, nodeMid) * nodeStrobe;
  // Hihat fine micro-circuit glitter along individual lanes (Nyquist guarded by q).
  float laneSeed = h3(ivec3(int(floor(y)), int(pc * 23.0), gSeed + 109)).x;
  float hatTick = fract(0.72 * uInstPhase.w + k.s * 3.0 + laneSeed * 7.0);
  float hatDot = gIB.x * smoothstep(0.0, 0.06, hatTick) * exp(-hatTick / 0.14) * (1.0 - smoothstep(0.28, 0.75, q));
  // Ambient chord weave glow.
  float chordGlow = (0.20 * gIB.y + 0.10 * gIB.w) * (0.45 + 0.55 * flank + 0.35 * spine);
  vec3 instSpark = c * (0.95 * bassBus + chordGlow)
                 + melCol * (1.35 * melTrail)
                 + mix(c, vec3(maxc(c)), 0.72) * (1.25 * nodeFlash + 0.95 * hatDot);
  fire = mix(fire, spark * gate + instSpark * mix(gate, 1.0, 0.55), cov * alpha);
}

// Lay a strand over what is already there: soft contact shadow, clean casing, then lanes.
void paintStrand(Strand k, bool over, float pc, float px, float gate, inout vec3 col, inout vec3 fire){
  float ad = abs(k.d);
  if (over && gCross != 0) {
    col = mix(col, cV, 0.70 * (1.0 - smoothstep(0.42, 0.50, ad)));
    float casing = fillAA(ad - 0.455, px);
    col = mix(col, cV, casing);
    fire *= 1.0 - casing;
  }
  // Contact shadow just outside the outer lane, deepest on the side turned away from the lamp.
  // It is gone at half a cell, where the next cell begins, so it never shows a border.
  float rim = smoothstep(0.35, 0.42, ad) * (1.0 - smoothstep(0.42, 0.50, ad));
  float toLamp = dot(k.g, gSun.xy) * (k.d < 0.0 ? -1.0 : 1.0);
  col *= 1.0 - rim * sat(0.62 - 0.45 * toLamp) * mix(0.80, 0.42, gPaper);
  // Beyond the outer lane plus half a pixel the coverage below is exactly zero.
  if (ad > 0.421 + 0.5 * px) return;
  lay(k, pc, px, over && gCross == 0 ? 0.60 : 1.0, gate, col, fire);
}

// Rounded square matrix in the closed cells: 2x2, 4x4 or 8x8.
float dots(vec2 f, float n, float px, float k){
  vec2 u = (f - 0.045) / 0.91;
  if (u.x <= 0.0 || u.y <= 0.0 || u.x >= 1.0 || u.y >= 1.0) return 0.0;
  vec2 h = fract(u * n) - 0.5;
  float hw = 0.415 * k;
  float rr = min(mix(0.10, 0.415, sat((n - 2.0) / 5.0)), hw);
  vec2 e = abs(h) - (hw - rr);
  float d = length(max(e, vec2(0.0))) + min(max(e.x, e.y), 0.0) - rr;
  float q = px * n / 0.91;
  return mix(fillAA(d, q), 0.62 * k * k, smoothstep(0.45, 0.90, q)) * smoothstep(0.0, 0.15, k);
}

void block(vec2 f, ivec2 id, float px, inout vec3 col, inout vec3 fire){
  vec3 r = h3(ivec3(id, gSeed + 50));
  float on = smoothstep(0.0, 0.12, uVar1.z * mix(0.55, 1.40, uDensity) - r.x);
  float n = r.y < 0.34 ? 2.0 : (r.y < 0.67 ? 4.0 : 8.0);
  float size = on * (0.98 + 0.02 * uNeural.z) * (1.0 + 0.09 * gHit.z);
  if (size > 0.01) {
    float ink0 = dots(f, n, px, size);
    col = mix(col, cA, ink0);
    // The motifs answer the air band, hihat glitter and snare flashes. Each has its own reach.
    float bFlick = 0.5 + 0.5 * sin(2.2 * uInstPhase.w + r.z * 21.0 + float(id.x) * 1.7 + float(id.y) * 2.3);
    fire += cA * ink0 * (0.75 * gHit.z + 0.30 * gHit.w + 0.68 * gIB.x * bFlick + 0.42 * gIA.z * step(0.55, r.y) + 0.22 * gIB.y) * (0.35 + 0.65 * r.z);
  }
}

ivec2 cornerI(int k){
  if (k == 0) return ivec2(0, 0);
  if (k == 1) return ivec2(1, 0);
  if (k == 2) return ivec2(1, 1);
  return ivec2(0, 1);
}

Strand bend(vec2 f, ivec2 id, int k, int bit){
  int kn = (k + 1) & 3, kp = (k + 3) & 3;
  vec2 c = vec2(cornerI(k)), un = vec2(cornerI(kn)) - c, up = vec2(cornerI(kp)) - c, r = f - c;
  float l = length(r);
  Strand o;
  o.d = l - 0.5;
  o.s = sat(atan(dot(r, up) + 1e-5, dot(r, un) + 1e-5) / (0.5 * PI));
  o.g = r / max(l, 1e-4);
  o.a = 2 * id + cornerI(k) + cornerI(kn);
  o.b = 2 * id + cornerI(k) + cornerI(kp);
  // The turning corner is the only vertex whose bit differs from the other three.
  o.ia = bit;
  o.ib = 1 - bit;
  return o;
}

// One complete square cell for one set of corner bits.
void squareCell(int bits, vec2 f, ivec2 id, float px, float gate, inout vec3 col, inout vec3 fire){
  if (gMode == 2 && (bits == 0 || bits == 15)) {
    vec2 h = f * 4.0;
    ivec2 j = ivec2(clamp(floor(h), vec2(0.0), vec2(3.0)));
    bits = 0;
    for (int k = 0; k < 4; k++) bits |= fineAt(id, j + cornerI(k)) << k;
    f = h - vec2(j);
    id = id * 4 + j + ivec2(911, -407);
    px *= 4.0;
  }
  if (bits == 0 || bits == 15) { block(f, id, px, col, fire); return; }

  int s0 = bits & 1, s1 = (bits >> 1) & 1, s2 = (bits >> 2) & 1, s3 = (bits >> 3) & 1;
  vec3 hc = h3(ivec3(id, gSeed + 33));
  bool cross4 = s0 == s2 && s1 == s3;
  bool vertical = s0 == s3 && s1 == s2;
  bool horizontal = s0 == s1 && s2 == s3;
  // Choose geometry first. ANGLE inlines every copy of the lane lighting
  // and noise functions, so keep them out of the topology branches.
  Strand bottom, top;
  if (cross4 || vertical || horizontal) {
    Strand v, h;
    v.d = f.x - 0.5; v.s = f.y; v.g = vec2(1.0, 0.0);
    v.a = 2 * id + ivec2(1, 0); v.b = 2 * id + ivec2(1, 2); v.ia = s0; v.ib = s2;
    h.d = f.y - 0.5; h.s = f.x; h.g = vec2(0.0, 1.0);
    h.a = 2 * id + ivec2(0, 1); h.b = 2 * id + ivec2(2, 1); h.ia = s3; h.ib = s1;
    bool vOver = gCross == 2 ? s0 == 0 : hc.y > 0.5;
    if (cross4 ? vOver : horizontal) bottom = h;
    else bottom = v;
    if (vOver) top = v;
    else top = h;
  } else {
    int k = 3;
    if (s1 == s2 && s2 == s3) k = 0;
    else if (s0 == s2 && s2 == s3) k = 1;
    else if (s0 == s1 && s1 == s3) k = 2;
    bottom = bend(f, id, k, k == 0 ? s0 : 1 - s0);
    top = bottom;
  }
  // Where the casing of the upper strand is solid, the lower one cannot be seen: start at the top.
  bool buried = cross4 && gCross != 0 && abs(top.d) < 0.455 - 0.5 * px;
  for (int i = 0; i < 2; i++) {
    if (i == 0 && buried) continue;
    if (i == 1) {
      if (!cross4) break;
      bottom = top;
    }
    paintStrand(bottom, i == 1, hc.x, px, gate, col, fire);
  }
}

void drawSquare(vec2 g, float px, float gate, inout vec3 col, inout vec3 fire){
  ivec2 id = ivec2(floor(g));
  if (any(lessThan(id, -gN)) || any(greaterThanEqual(id, gN))) return;
  vec2 f = g - vec2(id);
  int bits = 0, turn = 0;
  float sweep = 1.0;
  for (int k = 0; k < 4; k++) {
    float w;
    bits |= spinAt(id + cornerI(k), w) << k;
    if (w < 1.0) { sweep = w; turn = k; }
  }
  // Old and new are both whole cells. They agree on every edge that does not touch the turning
  // vertex, and on the other edges both neighbours share one radius, so nothing can tear.
  float fresh = renewed(length(f - vec2(cornerI(turn))), 1.4142136, sweep);
  vec3 ground = col, sumC = vec3(0.0), sumF = vec3(0.0);
  for (int pass = 0; pass < 2; pass++) {
    float share = pass == 0 ? fresh : 1.0 - fresh;
    if (share <= 0.0) continue;
    vec3 c = ground, e = vec3(0.0);
    squareCell(pass == 0 ? bits : bits ^ (1 << turn), f, id, px, gate, c, e);
    sumC += c * share;
    sumF += e * share;
  }
  col = sumC;
  fire = sumF;
}

// Hexagon vertices in exact integers: x in units of sqrt(3)/2, y in units of 1/2.
ivec2 hv(int k){
  if (k == 0) return ivec2(1, 1);
  if (k == 1) return ivec2(0, 2);
  if (k == 2) return ivec2(-1, 1);
  if (k == 3) return ivec2(-1, -1);
  if (k == 4) return ivec2(0, -2);
  return ivec2(1, -1);
}
vec2 hn(int k){ float a = TAU / 6.0 * float(k + 1); return vec2(cos(a), sin(a)); }

Strand hexStrand(vec2 q, ivec2 c, int i, int j, int si, int sj){
  int sep = j - i;
  vec2 ni = hn(i), nj = hn(j);
  Strand o;
  o.a = 2 * c + hv(i) + hv(i == 5 ? 0 : i + 1);
  o.b = 2 * c + hv(j) + hv(j == 5 ? 0 : j + 1);
  o.ia = si;
  o.ib = sj;
  if (sep == 3) {
    o.g = vec2(-ni.y, ni.x);
    o.d = dot(q, o.g);
    o.s = sat(0.5 - 0.5 * dot(q, ni) / 0.8660254);
    return o;
  }
  vec2 C;
  float R;
  if (sep == 1 || sep == 5) {
    C = vec2(hv(sep == 1 ? j : 0)) * vec2(0.8660254, 0.5);
    R = 0.5;
  } else {
    int mid = sep == 2 ? i + 1 : j + 1;
    if (mid > 5) mid -= 6;
    C = 1.7320508 * hn(mid);
    R = 1.5;
  }
  vec2 r = q - C, ua = 0.8660254 * ni - C, ub = 0.8660254 * nj - C;
  float l = length(r);
  o.d = l - R;
  o.g = r / max(l, 1e-4);
  float full = atan(cross2(ua, ub), dot(ua, ub));
  if (abs(full) < 1e-3) full = 1e-3;
  o.s = sat(atan(cross2(ua, r), dot(ua, r) + 1e-6) / full);
  return o;
}

// One complete hexagon for one set of corner bits.
void hexCell(int bits, vec2 q, ivec2 c, float px, float gate, inout vec3 col, inout vec3 fire){
  ivec4 o = ivec4(0);
  int n = 0;
  for (int k = 0; k < 6; k++) {
    int next = k == 5 ? 0 : k + 1;
    if ((((bits >> k) ^ (bits >> next)) & 1) != 0) {
      if (n == 0) o.x = k;
      else if (n == 1) o.y = k;
      else if (n == 2) o.z = k;
      else if (n == 3) o.w = k;
      n++;
    }
  }
  vec3 hc = h3(ivec3(c, gSeed + 33));
  if (n == 0) { block(q / 1.22 + 0.5, c, px / 1.22, col, fire); return; }
  // Pair opposite open edges in the original stacking order.
  for (int i = 0; i < 3; i++) {
    if (2 * i >= n) break;
    int a, b;
    if (n == 6) {
      a = (i + int(hc.y * 3.0)) % 3;
      b = a + 3;
    } else {
      int j = n == 4 && hc.y <= 0.5 ? 1 - i : i;
      a = j == 0 ? o.x : o.y;
      b = n == 2 ? o.y : (j == 0 ? o.z : o.w);
    }
    Strand k = hexStrand(q, c, a, b, (bits >> a) & 1, (bits >> b) & 1);
    paintStrand(k, i > 0, hc.x, px, gate, col, fire);
  }
}

void drawHex(vec2 g, float px, float gate, inout vec3 col, inout vec3 fire){
  vec2 R2 = vec2(1.7320508, 3.0);
  vec2 ca = floor(g / R2 + 0.5), cb = floor(g / R2);
  vec2 qa = g - ca * R2, qb = g - (cb + 0.5) * R2;
  bool first = dot(qa, qa) < dot(qb, qb);
  vec2 q = first ? qa : qb;
  ivec2 c = first ? ivec2(ca) * ivec2(2, 6) : ivec2(cb) * ivec2(2, 6) + ivec2(1, 3);
  int bits = 0, turn = 0;
  float sweep = 1.0;
  for (int k = 0; k < 6; k++) {
    float w;
    bits |= spinAt(c + hv(k), w) << k;
    if (w < 1.0) { sweep = w; turn = k; }
  }
  float fresh = renewed(length(q - vec2(hv(turn)) * vec2(0.8660254, 0.5)), 2.0, sweep);
  vec3 ground = col, sumC = vec3(0.0), sumF = vec3(0.0);
  for (int pass = 0; pass < 2; pass++) {
    float share = pass == 0 ? fresh : 1.0 - fresh;
    if (share <= 0.0) continue;
    vec3 k = ground, e = vec3(0.0);
    hexCell(pass == 0 ? bits : bits ^ (1 << turn), q, c, px, gate, k, e);
    sumC += k * share;
    sumF += e * share;
  }
  col = sumC;
  fire = sumF;
}

void main(){
  roles();
  float T = 0.47 * uTime + uPanini.z;
  float kick = smoothstep(0.12, 0.9, uAudio.w);
  float asp = uSize.x / max(uSize.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(asp, 1.0) * 2.0;

  gMode = int(uVar0.x + 0.5);
  gLanes = clamp(floor(uVar0.y + 0.5), 3.0, 7.0);
  gHit = pulse();
  gIA = instA(); gIB = instB(); gPitch = instPitch(gIA, gIB);
  gDuty = uVar0.z * (1.01 + 0.012 * sin(0.39 * T) + 0.07 * gHit.x + 0.05 * gIA.y);
  gCross = int(uVar0.w + 0.5);
  gBreak = uVar1.y;
  gTube = uVar1.w;
  gSeed = int(uVar1.x * 7.0 + uVar0.y * 13.0 + uVar0.x * 31.0 + uVar1.y * 100.0 + 0.5);
  gFlip = 0.021 * T + 0.10 * sin(uCam.w) + 0.012 * uInstPhase.z;
  gHead = 0.36 * T + 0.18 * uInstPhase.y;
  // The heads keep their own clock. Bass stretches the tail behind them, so the signal seems to race.
  gTail = (0.05 + 0.17 * uFlow) * (1.0 + 0.70 * gHit.x);
  gSun = normalize(vec3(-0.45 + 0.75 * sin(uCam.x), 0.62, 0.72));
  gHalf = normalize(gSun + vec3(0.0, 0.0, 1.0));

  // Lilac is derived from the accent and the hue of the ground, darkened on pale grounds.
  float pol = smoothstep(0.10, 0.30, lum(cV));
  gPaper = pol;
  cL = mix(0.5 * cA + 0.42 * cV / max(maxc(cV), 0.02) + 0.12, 0.55 * mix(cP, cA, 0.5), pol);

  float S = gMode == 1 ? 0.75 * uVar1.x : (gMode == 2 ? 0.25 * uVar1.x : 0.5 * uVar1.x);
  gS = S;
  float raised = 0.05 * gTube;
  vec2 P = card(p, raised);
  gRiftPow = clamp(uRift.w, 0.0, 1.5);
  gRiftShock = max(uRiftMeta.z, 0.0);
  gRiftTear = clamp(uRiftMeta.w, 0.0, 1.25);
  float rBusRing = 0.0, rBusCore = 0.0;
  vec2 rPC = vec2(0.0);
  if (gRiftPow > 0.001) {
    rPC = card((uRift.xy - 0.5) * vec2(asp, 1.0) * 2.0, raised);
    gRiftG = rPC * S;
    float rDC = length(P - rPC);
    rBusRing = exp(-16.0 * (rDC - gRiftShock) * (rDC - gRiftShock));
    rBusCore = exp(-rDC * rDC / max(0.05 + 0.16 * gRiftTear, 0.04));
    P = riftWarp(P, rPC, gRiftShock, gRiftTear, gRiftPow * 0.42, uRiftMeta.x);
  }
  float bendAmt = gMode == 1 ? 0.11 * gTube * (0.5 + uFlow) : 0.0;
  P += bendAmt * vec2(sin(2.1 * P.y + 0.23 * T), sin(1.7 * P.x - 0.19 * T + 1.3));
  vec2 g = P * S;
  float px = max(max(length(dFdx(g)), length(dFdy(g))), 1e-4);

  // The maze always runs past the screen. The tilted card maps the screen to a convex
  // quadrilateral, so its four corners bound every visible cell. The margin is two cells:
  // a hexagon is up to two units wide, a square exactly one.
  // card() written out once: the camera is the same for all four, only the ray differs.
  mat2 X = rot(-0.30 * clamp(uCam.y - 0.12, -1.0, 1.0)), Y = rot(0.38 * sin(uCam.x));
  vec3 eye = vec3(0.0, 0.0, 3.2 * uCam.z / 2.65);
  eye.yz = X * eye.yz; eye.xz = Y * eye.xz;
  vec2 span = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec3 r = vec3(vec2((i & 1) == 0 ? -asp : asp, i < 2 ? -1.0 : 1.0) / 3.2, -1.0);
    r.yz = X * r.yz; r.xz = Y * r.xz;
    span = max(span, abs((eye + r * ((raised - eye.z) / min(r.z, -0.08))).xy));
  }
  gFrame = (span + bendAmt) * S + (gMode == 1 ? 4.0 : 2.0);
  gN = ivec2(floor(gFrame));

  float gate = smoothstep(0.50, 0.78,
    vnoise(P * 1.7 + vec2(0.09 * T, -0.05 * T) + 0.3 * uNeural.xy, gSeed + 90) + 0.10 * kick + 0.14 * gHit.x + 0.10 * gHit.y);

  vec3 col = cV, fire = vec3(0.0);
  if (gMode == 1) drawHex(g, px, gate, col, fire);
  else drawSquare(g, px, gate, col, fire);

  if (gRiftPow > 0.001) {
    vec3 busPulse = mix(cA, cL, 0.55) * (rBusRing * 1.45 + rBusCore * 0.48 * gRiftTear) * gRiftPow;
    col = mix(col, mix(col * 1.32 + 0.18 * cA, 1.0 - col, rBusRing * 0.22 * (1.0 - pol)), sat(rBusRing * 0.75 * gRiftPow));
    fire += busPulse;
  }

  vec3 outc = capLum(ink(col * mix(0.88, 1.06, uLight)));
  outc = min(outc + fire * (0.35 + 1.5 * uResonance) * (1.0 + 0.8 * kick + 0.8 * gHit.x + 1.0 * gHit.y)
    * mix(1.0, 0.45, pol), vec3(2.2));
  // Light may bloom on a dark ground. On paper the signal stays strictly under the bloom ceiling per channel.
  color = vec4(mix(outc, paperCap(outc), pol), 1.0);
}
`;

// =====================================================================================
// 6. KINETIC TAPESTRY
// Columns fold like a screen along one continuous projected seam. Everything inside them
// slides parallel to that seam, so the weave can move without ever opening a gap.
// =====================================================================================
const TAPESTRY = `${PRELUDE}
vec3 cN, cO, cC, cK;      // navy seam, ochre, cream, slate
float gDense, gHatch;

vec3 pick(float h){
  if (h < 0.36) return cP;
  if (h < 0.56) return cO;
  if (h < 0.76) return cK;
  if (h < 0.91) return cC;
  return cN;
}
vec3 meanTone(){ return 0.36 * cP + 0.20 * cO + 0.20 * cK + 0.15 * cC + 0.09 * cN; }

// Always positive, so no column can collapse.
float columnWeight(int i){ return 1.0 + 0.34 * sin(float(i) * 2.3 + 0.6); }

// Irregular barcode on a ground colour. Bars never touch their cell border.
vec3 bars(float a, float pitch, vec3 ground, int id, float px){
  float k = a / pitch, n = floor(k);
  vec3 r = h3(ivec3(int(n), id, 5));
  vec3 c = r.y < 0.45 ? cP : (r.y < 0.70 ? cN : (r.y < 0.86 ? cO : cC));
  float cov = r.z < 0.18 ? 0.0 : bandAA((k - n - 0.5) * pitch, (0.14 + 0.25 * r.x) * pitch, px);
  float far = smoothstep(0.35, 0.90, px / pitch);
  return mix(mix(ground, c, cov), mix(ground, 0.6 * cP + 0.4 * cO, 0.42), far);
}

// Diamond track. count > 0 wraps the colour sequence around a closed ring.
vec3 diamonds(float a, float y, float th, float wd, float count, vec3 ground, int id, vec2 m){
  float k = a / wd, n = floor(k);
  vec2 f = vec2((k - n - 0.5) * wd, y);
  vec2 hs = vec2(0.46 * wd, 0.44 * th);
  float d = (abs(f.x) / hs.x + abs(f.y) / hs.y - 1.0) * hs.x * hs.y / max(length(hs), 1e-5);
  float px = max(m.x, m.y);
  if (count > 0.5) n = mod(n, count);
  vec3 r = h3(ivec3(int(n), id, 13));
  vec3 c = r.x < 0.42 ? cC : (r.x < 0.72 ? cK : (r.x < 0.90 ? cO : cP));
  float cov = mix(fillAA(d, px), 0.40, smoothstep(0.25, 0.70, px / wd));
  return mix(ground, c, cov * mix(0.62, 1.0, uResonance));
}

// The travelling band, from its cream upper lip to its plain ochre hem.
vec3 friezes(float t, float a, float th, int id, float hop, vec2 m){
  vec3 c;
  float lo = 0.0, hi = 0.10;
  if (t < 0.10) { c = cC; }
  else if (t < 0.19) { lo = 0.10; hi = 0.19; c = bars(a, 0.030, cC, id, m.x); }
  else if (t < 0.24) { lo = 0.19; hi = 0.24; c = cO; }
  else if (t < 0.35) { lo = 0.24; hi = 0.35; c = bars(-a, 0.021, cK, id + 1, m.x); }
  else if (t < 0.60) {
    lo = 0.35; hi = 0.60;
    c = diamonds(a + hop, (t - 0.475) * th, 0.25 * th, 0.16 * th, 0.0, cN, id + 2, m);
  }
  else if (t < 0.65) { lo = 0.60; hi = 0.65; c = cC; }
  else if (t < 0.80) {
    lo = 0.65; hi = 0.80;
    c = diamonds(-0.6 * a, (t - 0.725) * th, 0.15 * th, 0.11 * th, 0.0, cP, id + 3, m);
  }
  else { lo = 0.80; hi = 1.0; c = cO; }
  return mix(c, cN, fillAA(min(t - lo, hi - t) * th - 0.0020, m.y));
}

// Proportional blocks. u runs across the column, y along it. wrap > 0 closes a ring.
vec3 mosaic(float u, float y, float wc, int cid, int zone, float sh, float H, float wrap, vec2 m){
  vec3 r = h3(ivec3(cid, zone, 11));
  float ns = 3.0 + floor(r.x * 2.999);
  if (wc < 0.12) ns -= 1.0;
  float k = clamp(floor(u * ns), 0.0, ns - 1.0);
  float fu = u * ns - k;
  float du = min(fu, 1.0 - fu) * wc / ns;
  int strip = cid * 8 + int(k);
  vec3 q = h3(ivec3(strip, zone, 23));
  float yy = (y + sh * (u - 0.5) * wc) / H + q.x;
  float b = floor(yy), t = yy - b;
  if (wrap > 0.5) b = mod(b, wrap);
  vec3 z = h3(ivec3(strip, int(b), zone * 16 + 31));
  vec3 z2 = h3(ivec3(strip, int(b), zone * 16 + 39));
  float cut = 0.36 + 0.28 * z.x;
  bool low = t < cut;
  float lo = low ? 0.0 : cut, hi = low ? cut : 1.0;
  float hue = low ? z.y : z.z;
  // Density grows the second split out of the seam instead of popping it into place.
  float part = 0.5 * smoothstep(0.0, 0.15, gDense - (low ? z2.x : z2.y));
  float mid = lo + (hi - lo) * part;
  if (t < mid) { hi = mid; hue = fract(z2.z + (low ? 0.0 : 0.43)); }
  else lo = mid;
  float dy = min(t - lo, hi - t) * H / sqrt(1.0 + sh * sh);
  vec3 c = pick(hue);
  // Woven courses for the orthogonal looms.
  if (gHatch > 0.0 && fract(hue * 7.31) > 0.62) {
    float pitch = 0.020;
    float s = (t - lo) * H / pitch, n = floor(s);
    float cov = bandAA((s - n - 0.5) * pitch, 0.25 * pitch, m.y);
    cov = mix(cov, 0.5, smoothstep(0.4, 0.9, m.y / pitch));
    c = mix(c, pick(fract(hue + 0.37)), cov * gHatch);
  }
  float seam = max(fillAA(du - 0.0012, m.x), fillAA(dy - 0.0012, m.y));
  c = mix(c, cN, 0.85 * seam);
  float far = max(smoothstep(0.15, 0.50, m.y / (0.25 * H)), smoothstep(0.30, 0.80, m.x * ns / wc));
  return mix(c, meanTone(), far);
}

// A shaft of pointed arches, one above the other. Five nested frames step inward to a lit
// window, each on a plinth of coloured picks. The whole shaft slides against its neighbours.
vec3 arcade(float u, float y, float wc, int id, vec2 m){
  float px = max(m.x, m.y), H = 1.92 * wc, k = floor(y / H), t = y - k * H;
  float x = abs(u - 0.5) * wc, w = 0.42 * wc, base = 0.20 * wc, s = t - 1.06 * wc;
  vec3 r = h3(ivec3(id, int(k), 67));
  // Straight jambs below the springing, two arcs struck from beyond the centre above it.
  float d = s < 0.0 ? x - w : length(vec2(x + 0.6 * w, s)) - 1.6 * w;
  d = max(d, base - t);
  vec3 c;
  float seam;
  if (d > 0.0) {
    c = t < base ? bars(u * wc, 0.024, cO, id, m.x) : (r.x < 0.5 ? cP : cK);
    seam = min(d, t < base ? min(t, base - t) : H - t);
  } else {
    float q = -5.0 * d / w, n = floor(q);
    c = n < 1.0 ? cO : (n < 2.0 ? cN : (n < 3.0 ? (r.y < 0.5 ? cC : cK) : (n < 4.0 ? cP : (r.z < 0.55 ? cC : cO))));
    seam = min(q - n, n + 1.0 - q) * 0.2 * w;
  }
  c = mix(c, cN, fillAA(seam - 0.0021, px));
  return mix(c, meanTone(), smoothstep(0.05, 0.16, px / wc));
}

// Distance to the nearest ridge of the folded frieze: one gable per repeat of the wall.
float gable(float x){ return abs(x - 1.6 * floor(x / 1.6 + 0.5)); }

// Real cloth. Warp and weft pass over and under each other, every float is a small round
// bundle, and a low gallery lamp rakes across them. Silk lies in long satin floats, wool in
// plain weave, gold is flat metal strip that flashes. sheen returns the added mirror light.
vec3 cloth(vec3 c, vec2 P, float px, float amt, float T, vec4 hit, vec4 ia, vec4 ib, vec4 iph, out vec3 sheen){
  const float SETT = 92.0;
  float gone = 1.0 - smoothstep(0.30, 0.62, px * SETT);
  sheen = vec3(0.0);
  if (gone <= 0.0) return c;
  vec2 g = P * SETT, i = floor(g), f = g - i - 0.5;
  float gold = 1.0 - smoothstep(0.03, 0.16, distance(c, cO) / max(maxc(cO), 0.1));
  float silk = (1.0 - gold) * (1.0 - smoothstep(0.05, 0.30, distance(c, cP) / max(maxc(cP), 0.1)));
  ivec2 k = ivec2(i);
  bool satin = silk > 0.5;
  bool over = satin ? ((k.x + 2 * k.y) % 5) != 0 : ((k.x + k.y) & 1) == 0;
  // Across a thread it is round, along the thread it only dips under its neighbour.
  float run = satin ? 0.18 : 0.62;
  vec2 bulge = over ? vec2(f.x, run * f.y) : vec2(run * f.x, f.y);
  // Bassline pulls horizontal weft tension independently along uInstPhase.x.
  float weftWave = 0.5 + 0.5 * sin(P.y * 18.0 - 2.1 * iph.x);
  float tension = 1.0 + 0.55 * hit.x + (over ? 0.22 * ia.y : 0.78 * ia.y * (0.4 + 0.6 * weftWave));
  vec3 n = normalize(vec3(bulge * mix(1.75, 1.25, gold) * tension, 1.0));
  float az = 2.55 + 0.22 * sin(0.13 * T);
  vec3 lamp = vec3(0.84 * cos(az), 0.84 * sin(az), 0.5426);
  float rake = dot(n, lamp) / lamp.z - 1.0;
  float pit = smoothstep(0.30, 0.50, max(abs(f.x), abs(f.y)));
  float yarn = h3(ivec3(over ? k.x : k.y, over ? 1 : 2, 83)).x - 0.5;
  float power = gone * amt;
  vec3 y = c * (1.0 + power * (mix(0.30, 0.20, silk) * clamp(rake, -1.0, 1.2) * (1.0 + 0.5 * hit.x + (over ? 0.15 : 0.50) * ia.y) - 0.26 * pit + 0.15 * yarn));
  float nh = sat(dot(n, normalize(lamp + vec3(0.0, 0.0, 1.0))));
  float flash = pow(max(nh, 1e-5), mix(14.0, 46.0, gold));
  sheen = power * flash * (gold * 0.62 * mix(cO, cC, 0.35) + silk * 0.20 * mix(cP, cC, 0.25) + 0.02 * c);
  // Snare flashes the gold metal strips & crossings; hihat sparkles metallic brocade threads.
  float brocadeSel = step(0.68, h3(ivec3(k, 97)).x);
  float brocadeFlick = 0.5 + 0.5 * sin(2.9 * iph.w + yarn * 18.0 + 11.0 * P.x - 7.0 * P.y);
  float brocade = brocadeSel * brocadeFlick * brocadeFlick * ib.x;
  float snareCross = (1.0 - smoothstep(0.08, 0.36, max(abs(f.x), abs(f.y)))) * (0.45 + 0.55 * gold) * ia.z;
  vec3 prism = 1.0 + cos(TAU * (vec3(0.0, 0.33, 0.67) + 1.7 * P.x - 1.1 * P.y + yarn + 0.12 * iph.w));
  sheen *= 1.0 + 1.7 * hit.y + 0.8 * hit.w + 1.45 * snareCross
         + (0.55 * hit.z + 0.30 * hit.w + 0.65 * ib.x) * prism;
  sheen += power * brocade * mix(cO, cC, 0.45) * 0.42 * prism;
  return max(y, vec3(0.0));
}

// Gilded foyer fans: overlapping scales, the lowest row in front.
vec3 scales(vec2 q, float R, float T, float px){
  float st = 0.5 * R;
  int k0 = int(floor(q.y / st));
  vec2 d = vec2(0.0, R);
  float l = R;
  int kk = 0, ii = 0;
  bool got = false;
  for (int j = -2; j <= 1; j++) {
    int k = k0 + j;
    float off = (k & 1) == 1 ? R : 0.0;
    float n = floor((q.x - off) / (2.0 * R) + 0.5);
    vec2 e = q - vec2(n * 2.0 * R + off, float(k) * st);
    float le = length(e);
    if (!got && le < R) { got = true; d = e; l = le; kk = k; ii = int(n); }
  }
  vec3 r = h3(ivec3(ii, kk, 61));
  float rr = l / R;
  float open = 1.0 + 0.10 * sin(0.45 * T + r.x * TAU);
  float w = (atan(d.x, max(d.y, 1e-4)) * open / PI + 0.5) * 11.0, n = floor(w), f = w - n;
  float seam = min(min(abs(l - 0.88 * R), abs(l - 0.80 * R)), min(abs(l - 0.25 * R), R - l));
  vec3 c;
  if (rr > 0.88) c = cO;
  else if (rr > 0.80) c = cC;
  else if (rr < 0.25) c = r.y < 0.5 ? cO : cC;
  else {
    c = (int(n) & 1) == 0 ? cP : (r.z < 0.5 ? cO : cK);
    if (rr > 0.52 && rr < 0.58) c = cC;
    seam = min(seam, min(f, 1.0 - f) * PI / 11.0 * l);
    seam = min(seam, min(abs(l - 0.52 * R), abs(l - 0.58 * R)));
  }
  return mix(c, cN, fillAA(seam - 0.0022, px));
}

float wedge(vec2 p, vec2 a, vec2 b, vec2 c){
  vec2 e0 = b - a, e1 = c - b, e2 = a - c;
  float d = dot(p - a, vec2(e0.y, -e0.x)) / max(length(e0), 1e-4);
  d = max(d, dot(p - b, vec2(e1.y, -e1.x)) / max(length(e1), 1e-4));
  return max(d, dot(p - c, vec2(e2.y, -e2.x)) / max(length(e2), 1e-4));
}

void main(){
  roles();
  float T = 0.47 * uTime + uPanini.z;
  float kick = smoothstep(0.12, 0.9, uAudio.w);
  vec4 hit = pulse();
  vec4 ia = instA(), ib = instB();
  float melPitch = instPitch(ia, ib);
  vec2 p = (uv - 0.5) * vec2(uSize.x / max(uSize.y, 1.0), 1.0) * 2.0;

  cN = cV; cO = cS; cC = cA;
  // Slate leans to sea green only when the primary really is blue.
  cK = mix(cP, cA, 0.36) * mix(vec3(1.0), vec3(0.62, 1.15, 1.0), sat(4.0 * (cP.b - cP.r)));

  int plan = int(uVar0.x + 0.5);
  int n = clamp(int(uVar0.y + 0.5), 3, 12);
  float shear = uVar0.z, slope = uVar0.w + 0.14 * ia.w * melPitch, thick = 2.0 * uVar1.x;
  float grainAmt = uVar1.z, glide = uVar1.w;
  gDense = mix(0.15, 0.90, uDensity);
  gHatch = plan == 2 ? 1.0 : 0.0;

  // Keep the twelve lobes in view on portrait screens. The looms stay full bleed.
  bool rose = plan == 3;
  float portT = max(1.0, uSize.y / max(uSize.x, 1.0));
  float aspT = uSize.x / max(uSize.y, 1.0);
  if (rose) p *= portT;
  vec2 P = card(p, 0.0);
  float rPowT = clamp(uRift.w, 0.0, 1.5);
  float rShockT = max(uRiftMeta.z, 0.0) * (rose ? portT : 1.0);
  float rTearT = clamp(uRiftMeta.w, 0.0, 1.25);
  float rAgeT = max(uRift.z, 0.0);
  vec2 rPT = vec2(0.0);
  float rRingT = 0.0, rCoreT = 0.0;
  if (rPowT > 0.001) {
    vec2 rSp = (uRift.xy - 0.5) * vec2(aspT, 1.0) * 2.0 * (rose ? portT : 1.0);
    rPT = card(rSp, 0.0);
    vec2 dT = P - rPT;
    float rDT = length(dT);
    rRingT = exp(-14.0 * (rDT - rShockT) * (rDT - rShockT));
    rCoreT = exp(-rDT * rDT / max(0.06 + 0.16 * rTearT, 0.04));
    // Woven loom warp and weft shift into displaced chevron waves along the click shockwave.
    float chevX = abs(fract((dT.x + dT.y * 0.55) * 3.1 + rAgeT * 0.65) - 0.5) * 4.0 - 1.0;
    float chevY = abs(fract((dT.x * 2.8 - dT.y * 0.35) - rAgeT * 0.55) - 0.5) * 4.0 - 1.0;
    P += vec2(chevX * 0.15 * rRingT, chevY * 0.22 * rRingT) * rPowT;
    P = riftWarp(P, rPT, rShockT, rTearT, rPowT * 0.45, uRiftMeta.x);
  }
  float px = max(max(length(dFdx(P)), length(dFdy(P))), 1e-5);
  float X = P.x, Y = P.y;
  vec2 m = vec2(px);
  float rad = max(length(P), 1e-3);
  if (rose) {
    X = rad;
    Y = 0.8 * atan(P.y, abs(P.x) < 1e-6 ? 1e-6 : P.x);
    m.y = px * 0.8 / rad;
  }

  // Columns of uneven width.
  const float Wp = 1.6;
  float total = 0.0;
  for (int i = 0; i < 12; i++) if (i < n) total += columnWeight(i);
  float qx = X / Wp + (rose ? 0.0 : 0.5);
  float per = floor(qx), ux = (qx - per) * total;
  float acc = 0.0, wi = 1.0, x0 = 0.0;
  int ci = 0;
  bool found = false;
  for (int i = 0; i < 12; i++) {
    if (i < n && !found) {
      float w = columnWeight(i);
      if (ux < acc + w || i == n - 1) { found = true; ci = i; wi = w; x0 = acc; }
      acc += w;
    }
  }
  float wc = wi / total * Wp;
  float u = sat((ux - x0) / wi);
  int gi = int(per) * n + ci;
  float side = (gi & 1) == 0 ? 1.0 : -1.0;
  float du = min(u, 1.0 - u) * wc;
  float tri = side * (u - 0.5);
  vec3 cr = h3(ivec3(gi, 3, 17));

  // Neighbouring folds share the same projected height at their seam. Bassline tensions weft smoothly.
  float weftRipple = 0.022 * ia.y * sin(P.y * 3.8 - 1.4 * uInstPhase.x);
  float yy = rose ? Y : Y * (1.0 + (0.05 + 0.13 * sin(uCam.x)) * tri) + weftRipple;

  // Diagonal, level or zigzag band. Melody pitch lifts the chevron shuttle band smoothly.
  float y0 = 0.10 + 0.12 * sin(uCam.w) + 0.02 * sin(0.3 * T) + 0.03 * uNeural.x + 0.075 * melPitch;
  float rX = rose ? length(rPT) : rPT.x;
  if (rPowT > 0.001) {
    y0 += 0.20 * rPowT * rRingT * sin(6.0 * (X - rX));
  }
  float cx = slope * X, cm = slope * (X - (u - 0.5) * wc), grad = slope;
  if (plan == 0) {
    cx = 1.9 * slope * gable(X);
    cm = 1.9 * slope * gable(X - (u - 0.5) * wc);
    grad = 1.9 * slope;
  }
  if (plan == 4) { cx = 0.9 * slope * tri; cm = 0.0; grad = 0.9 * slope / wc; }
  float period = plan == 4 ? 1.25 : (plan == 2 ? 0.92 : 2.6);
  bool banded = thick > 0.001 && !rose;
  float v = yy - y0 - cx;
  float kb = banded ? floor(v / period + 0.5) : 0.0;
  v -= kb * period;
  float vm = yy - y0 - cm - kb * period;
  float bd = (abs(v) - 0.5 * thick) / sqrt(1.0 + grad * grad);
  bool upper = v > 0.0;
  float sg = upper ? 1.0 : -1.0;
  int zone = banded ? int(kb) * 4 + (upper ? 1 : 0) : 0;

  // Glide along the seam. Bass tugs neighbouring shafts apart and lets them settle back.
  float wide = smoothstep(0.14, 0.24, wc);
  float slide = glide * (0.08 + 0.11 * uFlow) * (1.0 + 1.6 * glide * glide) * sin(0.5 * T + cr.x * TAU);
  slide += 0.024 * side * sin(0.29 * T + cr.y * TAU) + 0.032 * hit.x * side * (0.5 + 0.5 * cr.z)
         + 0.040 * ia.y * side * sin(1.5 * uInstPhase.x + cr.z * TAU);
  if (rPowT > 0.001) {
    slide += side * rPowT * (0.48 * rRingT + 0.26 * rTearT * exp(-1.6 * abs(X - rX))) * sin(rAgeT * 3.8 + cr.x * TAU * 0.5);
  }

  float H = mix(0.46, 0.15, uVar1.y);
  float sh = shear * side;
  float drift = 0.035 * T + 0.09 * uInstPhase.y;
  vec3 c;
  float seam = rose || !(plan == 1 && upper) ? fillAA(du - 0.0062, m.x) : 0.0;

  if (rose) {
    float turn = Y + slide + 0.022 * T * side;
    float ring = TAU * 0.8;
    if (gi % 3 == 1) {
      float count = max(floor(ring / (0.46 * wc) + 0.5), 6.0), wd = ring / count;
      float t = u;
      if (t < 0.15 || t > 0.85) c = cO;
      else if (t < 0.24 || t > 0.76) c = cC;
      else c = diamonds(turn, (t - 0.5) * wc, 0.52 * wc, wd, count, cN, gi, m.yx);
      float tracks = min(min(abs(t - 0.15), abs(t - 0.85)), min(abs(t - 0.24), abs(t - 0.76))) * wc;
      c = mix(c, cN, fillAA(tracks - 0.0022, m.x));
    } else {
      float count = max(floor(ring / H + 0.5), 6.0);
      c = mosaic(u, turn, wc, gi, 0, sh, ring / count, count, m);
    }
    // Lead tracery: twelve lobes, and a calm eye.
    float th = Y / 0.8;
    float lobe = 0.66 + 0.09 * cos(12.0 * th + 0.05 * T);
    float dl = 0.09 * 12.0 * sin(12.0 * th + 0.05 * T) / rad;
    seam = max(seam, fillAA(abs(rad - lobe) / sqrt(1.0 + dl * dl) - 0.0055, px));
    float eye = 0.188 + 0.004 * sin(0.42 * T);
    if (rad < eye) {
      float pet = 0.120 + 0.034 * cos(8.0 * th - 0.09 * T);
      c = mix(cP, cO, fillAA(rad - pet, px));
      c = mix(c, cC, fillAA(rad - 0.052, px));
      seam = max(fillAA(abs(rad - pet) - 0.0035, px), fillAA(abs(rad - 0.052) - 0.0028, px));
    }
    seam = max(seam, fillAA(abs(rad - eye) - 0.0060, px));
  } else if (banded && bd < 0.0) {
    float shutD = fract((X - Y * 0.8) * 0.65 - 0.30 * uInstPhase.y) - 0.5;
    float shuttle = exp(-shutD * shutD * 28.0) * ia.w;
    c = friezes(sat(0.5 - v / thick), X + drift, thick, int(kb) * 7 + 101, drift, m);
    c *= 1.0 + 0.08 * kick + 0.22 * hit.y + 0.18 * hit.w + 0.36 * shuttle + 0.14 * ib.y;
  } else if (plan == 1 && upper) {
    c = scales(vec2(X, vm - 0.5 * thick), 0.27, T, px);
  } else {
    float shz = sh, yo = plan == 1 ? 0.11 * float(gi) : 0.0;
    // Every third shaft is an arcade. Above the frieze it climbs, below it sinks.
    bool shaft = plan == 0 && ((gi + (upper ? 0 : 1)) % 3 + 3) % 3 == 1;
    if (shaft) {
      c = arcade(u, yy + 1.5 * slide + 0.030 * T * side * sg, wc, gi * 5 + zone, m);
    } else {
      // A second seam folds some columns back on themselves.
      vec3 r = h3(ivec3(gi, zone, 41));
      if ((plan == 0 || plan == 4) && r.z < 0.72) {
        float sd = side * (0.35 + 0.6 * r.y);
        float dd = (vm * sg - (0.5 * thick + 0.28 + 0.44 * r.x) - sd * (u - 0.5) * wc) / sqrt(1.0 + sd * sd);
        if (dd > 0.0) { zone += 2; shz = -sh; }
        seam = max(seam, fillAA(abs(dd) - 0.0048, px));
      }
      c = mosaic(u, yy + slide + yo, wc, gi, zone, shz, H, 0.0, m);
    }
  }
  if (banded) {
    seam = max(seam, fillAA(abs(bd) - 0.0062, px));
    // Halfway between two repeated bands the pattern changes hands, so it gets a real seam.
    float handover = (0.5 * period - abs(v)) / sqrt(1.0 + grad * grad);
    seam = max(seam, fillAA(handover - 0.0048, px));
  }
  // Letterpress: the seam is a deeper ink than the navy cloth, and the sheet lifts beside it.
  // One lip catches the light, the opposite one falls into shade.
  // Wide shafts answer the bass, narrow ones the snare, so the wall plays in parts.
  c *= 1.0 + (0.10 * mix(uAudio.y, uAudio.x, wide) + 0.30 * mix(hit.y, hit.x, wide)) * (1.0 - seam);
  c = mix(c, 0.72 * cN, seam);
  float lift = 0.0;
  if (!(plan == 1 && upper) && !(rose && rad < 0.21))
    lift = bandAA(du - 0.0095, 0.0016, m.x) * (u < 0.5 ? 1.0 : -1.0);
  if (banded) lift += bandAA(bd - 0.0095, 0.0016, px) * sg;
  c *= 1.0 + mix(0.05, 0.11, grainAmt) * clamp(lift, -1.0, 1.0) * (1.0 - seam);

  // The constructivist edition answers one wedge with a disc whose two halves slide apart.
  float argue = smoothstep(0.80, 0.88, shear);
  if (argue > 0.0) {
    vec2 tip = vec2(0.40 + 0.04 * sin(0.4 * T), -0.10);
    float split = P.y + 0.16, halfShift = (split > 0.0 ? 1.0 : -1.0) * (0.11 + 0.06 * sin(0.31 * T));
    float disc = length(vec2(P.x - 0.86 - halfShift, split)) - 0.50;
    vec3 half0 = split > 0.0 ? cC : mix(cC, cK, 0.55);
    c = mix(c, half0, 0.94 * argue * fillAA(disc, px));
    c = mix(c, cN, argue * fillAA(abs(disc) - 0.0055, px));
    c = mix(c, cN, argue * fillAA(max(abs(split) - 0.0040, disc), px));
    float w = wedge(P, tip, vec2(-1.20, 0.90), vec2(-0.98, -0.60));
    c = mix(c, cO, 0.95 * argue * fillAA(w, px));
    c = mix(c, cN, argue * fillAA(abs(w) - 0.0055, px));
  }

  // Fold light, a slow window of sun, then paper tooth, thread and flecks.
  if (!rose) c *= 1.0 + side * (0.035 + 0.09 * sin(uCam.x));
  float sun = 0.8 * P.x + 0.5 * P.y - 1.5 * sin(0.11 * T);
  c *= 1.0 + 0.16 * uLight * exp(-1.7 * sun * sun);
  float tooth = (vnoise(P * 150.0, 3) - 0.5) * (1.0 - smoothstep(0.45, 1.0, px * 150.0));
  // Long rag fibres lie across the tooth. Solid ink shows both a little more than bare cream,
  // and only the cream ages toward ivory.
  float fibre = (vnoise(rot(0.46) * P * vec2(54.0, 290.0), 8) - 0.5) * (1.0 - smoothstep(0.45, 1.0, px * 290.0));
  float bare = smoothstep(0.06, 0.55, lum(c));
  c *= 1.0 + grainAmt * mix(1.25, 0.80, bare) * (0.085 * tooth + 0.075 * fibre);
  c *= mix(vec3(1.0), vec3(1.028, 1.0, 0.952), grainAmt * bare);
  // Chords enrich color-band harmonic richness across adjacent shafts and zones.
  float bandHarm = 0.5 + 0.5 * sin(float(gi) * 0.85 + 0.9 * uInstPhase.z + float(zone) * 1.1);
  c = max(mix(vec3(lum(c)), c, 1.12 + 0.26 * hit.z + 0.20 * hit.w + (0.34 * ib.y + 0.20 * ib.w) * bandHarm), vec3(0.0));
  c *= 1.0 + (0.14 * ib.y + 0.08 * ib.w) * (0.4 + 0.6 * bandHarm) * (1.0 - seam);
  c *= mix(0.80, 1.09, smoothstep(-1.7, 1.5, dot(P, vec2(-0.83, 0.56))));
  vec3 sheen;
  c = cloth(c, P, px, mix(0.62, 1.0, grainAmt), T, hit, ia, ib, uInstPhase, sheen);
  c += sheen * mix(0.6, 1.3, uLight) * (1.0 - 0.7 * seam);
  vec2 fk = P * 62.0, fi = floor(fk);
  vec3 fr = h3(ivec3(ivec2(fi), 77));
  if (fr.x < 0.075) {
    float d = length(fk - fi - 0.5 - 0.5 * (fr.yz - 0.5)) - (0.07 + 0.13 * fr.z);
    vec3 fleck = fr.y < 0.6 ? cC : cN;
    c = mix(c, fleck, 0.28 * grainAmt * fillAA(d, px * 62.0));
  }

  c *= mix(0.86, 1.06, uLight);
  if (rPowT > 0.001) {
    c = mix(c, mix(cO, cC, 0.55) * 1.18, sat((rRingT * 0.52 + rCoreT * 0.26 * rTearT) * rPowT));
  }
  color = vec4(paperCap(ink(c)), 1.0);
}
`;

// =====================================================================================
// 7. WATER GLINT
// Optical liquid-caustic and prismatic water surfaces: multi-scale Gerstner swells,
// acoustic interference ripples, refracted dual-layer chromatic underwater caustics,
// backlit subsurface crest translucency, thin-film iridescence, and spectral diffraction stars.
// =====================================================================================
const WATER = `${PRELUDE}
float gH, gDep, gFov, gChop, gWind, gClk, gPhase, gSwell, gFine, gK;
float gBass, gMel, gPitch, gChords, gSnare, gHat, gPoly;
vec4 gIPh;
vec2 gOff, gW;
vec3 gSun;

vec3 viewRay(vec2 q){
  float c = cos(gDep), s = sin(gDep);
  vec3 rd = vec3(0.0, -s, -c) + gFov * (q.x * vec3(1.0, 0.0, 0.0) + q.y * vec3(0.0, c, -s));
  rd *= inversesqrt(max(dot(rd, rd), 1e-8));
  rd.y = min(rd.y, -0.045);
  return rd * inversesqrt(max(dot(rd, rd), 1e-8));
}

// Directional waves with sharpened crests, drag, and dual-scale capillary filigree.
// Unresolved sub-pixel slope energy is transferred into roughness (lost) for zero-alias optics.
vec2 waves(vec2 x, vec2 foot, int count, out float lost, out float crest, out float lace){
  vec2 S = vec2(0.0);
  lost = 0.0;
  crest = 0.0;
  lace = 0.0;
  float k = gK;
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    float s = gChop * exp(-0.055 * fi);
    if (i == 0) s *= gSwell;
    if (i > 4) s *= gFine;
    float iScale = i < 3 ? (1.0 + 0.42 * gBass) : (i <= 5 ? (1.0 + 0.36 * gMel) : (1.0 + 0.38 * gHat));
    float iPhase = i < 3 ? 0.22 * gIPh.x : (i <= 5 ? 0.28 * gIPh.y + 1.8 * gPitch : 0.34 * gIPh.w);
    s *= iScale;
    if (i < count) {
      float spreadAng = i < 2 ? 0.28 * sin(fi * 3.1 + 0.7) : (0.78 + 0.14 * fi) * sin(fi * 2.39996 + 1.1);
      float a = gWind + spreadAng;
      vec2 D = vec2(cos(a), sin(a));
      float ph = dot(D, x) * k + sqrt(9.81 * k) * gClk + iPhase + fi * 2.39996 + gPhase;
      float fp = k * (abs(D.x) * foot.x + abs(D.y) * foot.y);
      float lod = exp(-0.17 * fp * fp);
      float e = exp(sin(ph) - 1.0);
      float c = cos(ph) * e;
      S += D * (1.85 * s * c * lod);
      lost += 0.5 * s * s * (1.0 - lod * lod);
      x -= D * (0.72 * s * c * lod / k);
      if (i < 3) crest += e * lod / 3.0;
      if (i >= 4 && i <= 7) lace += e * e * lod * 0.25;
    } else {
      lost += 0.5 * s * s;
    }
    k *= 1.46;
  }
  // Continuous boundary-free acoustic interference ripples driven by melody + melodyPitch.
  if (count >= 9) {
    float rLod = exp(-0.18 * dot(foot, foot) * 110.0);
    for (int m = 0; m < 2; m++) {
      float fm = float(m);
      vec2 rc = vec2(2.4 * sin(0.21 * gClk + 0.32 * gIPh.y + 2.7 * fm), 1.9 * cos(0.17 * gClk + 0.26 * gIPh.y - 3.1 * fm));
      vec2 ro = x - rc;
      float rr = length(ro) + 1e-4;
      float rFreq = 16.0 + 6.5 * gPitch;
      float rWave = sin(rFreq * rr - 5.2 * gClk - 1.4 * gIPh.y + 2.0 * fm) * exp(-0.42 * rr) * smoothstep(0.0, 0.25, rr) * rLod * gChop * (0.42 + 0.55 * gMel);
      S += (ro / rr) * rWave;
      lace += abs(rWave) * 1.1;
    }
  }
  return S;
}

// Organic swirling refracted caustic web: 3 non-orthogonal golden-angle wave trains with
// fluid domain warping (zero square/checkerboard grid artifacts!).
float causticLayer(vec2 p, float t){
  float v = 0.0;
  mat2 m = mat2(0.766, -0.643, 0.643, 0.766); // 40-deg non-orthogonal rotation
  vec2 q = p;
  float amp = 0.56;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    // Separate caustic spatial octaves by instrument: swell (bass), mid (melody), filigree (hihat).
    float octPh = i == 0 ? 0.26 * gIPh.x : (i == 1 ? 0.34 * gIPh.y + 1.5 * gPitch : 0.40 * gIPh.w);
    float octGain = i == 0 ? (1.0 + 0.48 * gBass) : (i == 1 ? (1.0 + 0.50 * gMel) : (1.0 + 0.45 * gHat + 0.28 * gSnare));
    float ph = t * (0.72 + 0.19 * fi) + octPh + 1.9 * fi;
    vec2 w = q + 0.55 * vec2(sin(dot(q, vec2(0.86, 0.51)) + ph),
                             cos(dot(q, vec2(-0.51, 0.86)) - 0.85 * ph));
    float s0 = sin(dot(w, vec2(1.000,  0.000)) + ph);
    float s1 = sin(dot(w, vec2(-0.500,  0.866)) - 0.8 * ph);
    float s2 = sin(dot(w, vec2(-0.500, -0.866)) + 0.6 * ph);
    float ridge = abs(s0 + s1 + s2) * 0.58;
    v += amp * octGain * exp(-4.4 * ridge);
    q = m * (q * 1.48) + vec2(1.37, -1.91) + (0.18 * t + 0.08 * gIPh.y) * vec2(0.55, -0.75);
    amp *= 0.60;
  }
  return v;
}

// Cox and Munk lobe plus crisp GGX micro-ridge highlight for silky ribbons and razor sparks.
float glitter(vec2 q, float pq, int count, out vec2 S, out float crest, out float lace, out vec3 rd, out float xDist, out vec2 wx, out float sharp){
  rd = viewRay(q);
  float t = gH / max(-rd.y, 0.04);
  xDist = t;
  wx = rd.xz * t + gOff;
  float fa = t * gFov * pq;
  float lost;
  S = waves(wx, vec2(fa, fa / max(-rd.y, 0.04)), count, lost, crest, lace);
  vec3 h = normalize(gSun - rd);
  vec2 d = S + h.xz / max(h.y, 0.08);
  float v2 = 0.0020 + lost;
  float e = (d.x * d.x * gW.x + d.y * d.y * gW.y) / v2;
  float broad = 0.036 * exp(-0.5 * min(e, 60.0)) * sqrt(sqrt(gW.x * gW.y)) / (TAU * v2);
  // Second sharper specular core tuned for silky horizontal liquid-mercury ribbons (no blocky waffle facets).
  float vSharp = 0.0013 + 0.85 * lost;
  float eS = (d.x * d.x * (gW.x * 1.15 + 0.10) + d.y * d.y * (gW.y * 0.85)) / vSharp;
  sharp = 0.015 * exp(-0.5 * min(eS, 60.0)) / (TAU * vSharp);
  return broad;
}

void main(){
  roles();
  float T = 0.47 * uTime + uPanini.z;
  float kick = smoothstep(0.12, 0.9, uAudio.w);
  vec4 hit = pulse();
  vec4 ia = instA(), ib = instB();
  gBass = ia.y; gMel = ia.w; gPitch = instPitch(ia, ib);
  gChords = ib.y; gSnare = ia.z; gHat = ib.x; gPoly = ib.w;
  gIPh = uInstPhase;
  float asp = uSize.x / max(uSize.y, 1.0);

  // The quilt. A tall screen turns a wide layout on its side.
  vec2 gd = max(floor(uVar0.xy + 0.5), vec2(1.0));
  if ((asp < 1.0 && gd.x > gd.y) || (asp > 1.0 && gd.y >= 2.0 * gd.x)) gd = gd.yx;
  vec2 tp = uSize / gd;
  vec2 cell = uv * gd;
  vec2 tid = clamp(floor(cell), vec2(0.0), gd - 1.0);
  vec2 ft = cell - tid;
  int col = int(tid.x), row = int(gd.y - 1.0 - tid.y);
  float narrow = uVar0.z, chop = uVar0.w, stars = uVar1.x;
  int points = int(uVar1.y + 0.5);
  float spread = sat(uVar1.z), bond = sat(uVar1.w);
  int seed = int(narrow * 40.0 + chop * 70.0 + gd.x * 11.0 + gd.y * 5.0 + 0.5);
  vec3 r = h3(ivec3(col, row, seed));
  vec3 r2 = h3(ivec3(col, row, seed + 1));
  vec3 r3 = h3(ivec3(col, row, seed + 2));

  // Macro travelling light-and-swell wave uniting the whole canvas across all panes.
  vec2 qg = (uv - 0.5) * 2.0 * vec2(asp, 1.0);
  float macroWave = 0.5 + 0.5 * sin(1.35 * qg.x - 0.95 * qg.y - 0.85 * T + 0.6 * sin(0.31 * T));
  float macroBand = smoothstep(0.35, 0.95, macroWave);

  // One film plate: a single colour wheel turns along the diagonal of the grid, so neighbours
  // are always related. Depth alternates like a chessboard, which keeps light beside dark.
  float hour = TAU * (0.58 * (float(col) + 0.5) / gd.x + 0.47 * (float(row) + 0.5) / gd.y)
             + 0.9 * (r3.z - 0.5) + float(seed) + 0.14 * sin(0.19 * T + 1.5 * r.x);
  vec3 wheel = 0.5 + 0.5 * cos(hour - vec3(0.0, 2.0944, 4.1888));
  wheel *= wheel * wheel;
  wheel /= max(wheel.x + wheel.y + wheel.z, 0.05);
  float deep = mix(0.32, 0.88, sat(0.62 * float((col + row) & 1) + 0.50 * r3.x - 0.06));
  vec4 A = mix(vec4(0.78, 0.16, 0.00, 0.80), vec4(wheel * vec3(0.92, 0.70, 0.58), deep), spread);
  vec4 B = mix(vec4(narrow, 1.0, 0.0, 1.0),
               vec4(r3.y * r3.y, 0.24 + 0.76 * r3.z, 0.90 - 0.78 * wheel.y, mix(1.48, 0.82, deep)), spread);
  B.x = mix(B.x, narrow, 0.30);
  float own = 1.0 - bond;

  // Each tile has its own hour. Coupled editions share one camera and one sea.
  gFov = 0.36;
  gDep = clamp(mix(0.64, 0.41, B.x) + 0.10 * (r.x - 0.5) * own + 0.22 * (uCam.y - 0.12), 0.36, 0.95);
  gH = 1.32 * uCam.z / 2.65 * mix(1.0, 0.75 + 0.6 * r.y, own);
  float az = 0.38 * sin(uCam.x + 0.18 * T * (0.2 + 0.3 * bond)) + 0.32 * (r.z - 0.5) * own;
  float el = clamp(gDep * 0.82 + 0.10 * sin(uCam.w) + 0.12 * (r2.x - 0.5) * own, 0.17, 1.08);
  gSun = normalize(vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)));
  gW = vec2(mix(0.05, 1.08, B.x * B.x), 0.48);
  // Bass raises the swells and chop; macroWave sweeps breathing wind gusts across the quilt.
  gChop = (0.052 + 0.135 * chop) * (0.72 + 0.58 * uFlow) * mix(1.0, 0.76 + 0.52 * r2.y, own)
        * (1.0 + 0.16 * macroBand + 0.38 * hit.x);
  gWind = 0.5 * PI + 0.52 * (r2.z - 0.5) * own + 0.12 * uNeural.x + 0.08 * sin(0.23 * T);
  gClk = 1.18 * T;
  gPhase = TAU * r.y * own;
  gSwell = 0.86 + 0.82 * bond + 0.16 * sin(0.39 * T + gPhase) + 0.44 * hit.x;
  gFine = 1.24 + 0.12 * uNeural.z + 0.30 * hit.z + 0.14 * macroBand;
  gK = 3.2 * mix(1.0, 0.82 + 0.46 * r.x, own);
  gOff = 37.0 * r2.xy * own;

  vec2 ql = (ft - 0.5) * 2.0 * vec2(tp.x / max(tp.y, 1.0), 1.0);
  vec2 q = mix(ql, qg, bond);
  float pq = mix(2.0 / max(tp.y, 1.0), 2.0 / max(uSize.y, 1.0), bond);

  vec2 S, wx;
  float crest, lace, xDist, sharp;
  vec3 rd;
  float g = glitter(q, pq, 9, S, crest, lace, rd, xDist, wx, sharp);

  // Tactile mouse-hover wake: gliding across the water physically parts ripples,
  // sends expanding capillary rings outward, and ignites prismatic glints along the brush stroke.
  float ptrWake = 0.0;
  if (uPointer.z > 0.001) {
    vec2 pqUv = (uPointer.xy - 0.5) * 2.0 * vec2(asp, 1.0);
    vec2 pDiff = qg - pqUv;
    float pDist = length(pDiff) + 1e-4;
    vec2 pDir = pDiff / pDist;
    float pPresence = uPointer.z * (0.45 + 0.85 * uPointer.w);
    float ringR = 0.06 + 0.42 * uPointerVel.z;
    float ringFade = smoothstep(0.0, 0.14, uPointerVel.z) * exp(-1.25 * uPointerVel.z);
    float ringEnv = exp(-16.0 * (pDist - ringR) * (pDist - ringR)) * ringFade;
    float localEnv = exp(-5.5 * pDist * pDist);
    float wakeWave = sin(34.0 * pDist - 11.0 * T) * localEnv * pPresence
                   + 1.35 * sin(44.0 * (pDist - ringR)) * ringEnv * (0.35 + uPointer.w);
    vec2 velPush = clamp(uPointerVel.xy, vec2(-3.0), vec2(3.0)) * localEnv * 0.08 * uPointer.z;
    S += (pDir * wakeWave * 0.16 + velPush);
    crest = clamp(crest + (0.28 * localEnv + 0.32 * ringEnv) * pPresence, 0.0, 1.35);
    lace += (abs(wakeWave) * 0.65 + ringEnv * 0.45) * pPresence;
    ptrWake = (localEnv * (0.38 + 0.75 * uPointer.w) + ringEnv * 0.85) * uPointer.z;
    // Recompute sharp glint highlight with the disturbed cursor normals so liquid gold flashes under the hand!
    vec3 hp = normalize(gSun - rd);
    vec2 dp = S + hp.xz / max(hp.y, 0.08);
    float vp = 0.00048;
    sharp += 0.014 * exp(-0.5 * min((dp.x * dp.x * 1.1 + dp.y * dp.y * 0.75) / vp, 50.0)) / (TAU * vp) * ptrWake;
  }

  // Monumental concentric tsunami caustic crater & glittering splash waves from click-rift.
  float rPowW = clamp(uRift.w, 0.0, 1.5);
  float rTsunamiCrest = 0.0, rTsunamiEcho = 0.0, rTsunamiCrater = 0.0;
  vec2 rSplashDir = vec2(1.0, 0.0);
  float rDistW = 9.0;
  if (rPowW > 0.001) {
    float rShockW = max(uRiftMeta.z, 0.0);
    float rTearW = clamp(uRiftMeta.w, 0.0, 1.25);
    vec2 rUvW = (uRift.xy - 0.5) * 2.0 * vec2(asp, 1.0);
    vec2 dW = qg - rUvW;
    rDistW = length(dW) + 1e-4;
    rSplashDir = dW / rDistW;
    float rEchoR = max(rShockW - 0.28, 0.0);
    rTsunamiCrest = exp(-18.0 * (rDistW - rShockW) * (rDistW - rShockW));
    rTsunamiEcho = exp(-22.0 * (rDistW - rEchoR) * (rDistW - rEchoR));
    rTsunamiCrater = exp(-rDistW * rDistW / max(0.06 + 0.20 * rTearW, 0.04));
    float tsunami = (sin(32.0 * (rDistW - rShockW)) * rTsunamiCrest * 1.18
                   + 0.68 * sin(26.0 * (rDistW - rEchoR)) * rTsunamiEcho
                   - 0.58 * rTsunamiCrater) * rPowW;
    S += rSplashDir * tsunami * 0.72;
    crest = clamp(crest + (0.95 * rTsunamiCrest + 0.58 * rTsunamiEcho) * rPowW, 0.0, 1.8);
    lace += (1.15 * rTsunamiCrest + 0.72 * rTsunamiEcho) * rPowW;
    vec3 hW = normalize(gSun - rd);
    vec2 dSW = S + hW.xz / max(hW.y, 0.08);
    float vSW = 0.00055;
    sharp += 0.022 * exp(-0.5 * min((dSW.x * dSW.x + dSW.y * dSW.y) / vSW, 50.0)) / (TAU * vSW)
           * (rTsunamiCrest + 0.65 * rTsunamiEcho) * rPowW;
  }

  // Colour of this hour: deep velvety ocean body + luminous jewel highlights.
  vec3 body = cV + A.w * (A.x * cP + A.y * cS + A.z * cA);
  vec3 white = vec3(1.0, 0.975, 0.94);
  vec3 priN = cP / max(maxc(cP), 0.05);
  vec3 secN = cS / max(maxc(cS), 0.05);
  vec3 accN = cA / max(maxc(cA), 0.05);
  vec3 moodGlint = mix(mix(white, secN, B.z), accN, sat(1.6 * A.z) * 0.58);
  vec3 gc = mix(mix(white, accN, 0.72), moodGlint, spread);

  vec3 n = normalize(vec3(-S.x, 1.0, -S.y));
  float nv = clamp(dot(n, -rd), 0.02, 1.0);
  float F = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
  vec3 R = reflect(rd, n);
  float up = abs(R.y);
  // Multi-tone atmospheric horizon glow reflected in the liquid surface.
  float sunAlign = pow(sat(dot(normalize(R), gSun)), 6.0);
  vec3 horizonGlow = mix(1.35 * body + 0.22 * gc, 0.14 * body + cV, pow(sat(up), 0.65));
  vec3 sky = horizonGlow + gc * sunAlign * (0.28 + 0.35 * hit.y);

  // Deep obsidian troughs versus sunlit faces, sculpting genuine 3D liquid relief.
  float face = smoothstep(0.08, 0.92, 0.46 - 1.85 * S.y);
  vec3 abyss = cV * 0.62 + 0.032 * body * vec3(0.68, 0.74, 1.22) + 0.008 * cP;
  vec3 c = mix(abyss, 1.52 * body, face * (0.30 + 0.70 * face)) * mix(0.74, 1.16, sat(0.5 + 0.5 * q.y));

  // Refracted underwater caustic cathedral with subtle RGB chromatic dispersion.
  vec3 refr = refract(rd, n, 0.75);
  float bedDepth = 1.75 + 0.85 * (1.0 - crest);
  vec2 bed = wx + refr.xz * (bedDepth / max(-refr.y, 0.18));
  float cDistFade = exp(-0.075 * xDist);
  float cLod = exp(-0.20 * xDist * gFov * pq * 12.0);
  float cVis = cDistFade * cLod * (1.0 - F) * mix(0.62, 1.32, uResonance);
  if (cVis > 0.015) {
    vec2 disp = normalize(S + vec2(0.001, 0.002)) * (0.045 + 0.035 * hit.z);
    float cR = causticLayer(bed * 0.54 + disp, T * 0.58 + gPhase);
    float cG = causticLayer(bed * 0.54, T * 0.58 + gPhase);
    float cB = causticLayer(bed * 0.54 - disp, T * 0.58 + gPhase);
    vec3 caustRGB = pow(max(vec3(cR, cG, cB), vec3(1e-5)), vec3(2.35));
    vec3 jewelTint = mix(mix(priN, secN, 0.55), accN, 0.42);
    vec3 chordHue = 0.5 + 0.5 * cos(TAU * (0.18 * gIPh.z + 0.25 * gPitch + vec3(0.0, 0.33, 0.67)));
    jewelTint = mix(jewelTint, mix(jewelTint, chordHue, 0.55), sat(0.62 * gChords + 0.24 * gPoly));
    vec3 subCol = mix(jewelTint, white, 0.30) * caustRGB;
    c += subCol * cVis * (0.42 + 0.42 * crest + 0.38 * hit.x + 0.30 * macroBand + 0.55 * gChords + 0.28 * gPoly + 0.40 * gBass + 0.36 * gMel);
  }

  // Backlit subsurface scattering through translucent curled wave crests.
  float sssView = pow(max(sat(dot(rd, gSun) * 0.5 + 0.5), 1e-5), 2.6);
  float sssCrest = pow(max(sat(crest), 1e-5), 2.1) * (1.0 - 0.55 * nv);
  vec3 sssTint = mix(mix(secN, accN, 0.48), gc, 0.35);
  c += sssTint * sssView * sssCrest * (0.42 + 0.45 * uResonance + 0.45 * hit.x + 0.50 * gChords + 0.25 * gBass) * (1.0 - F * 0.6);

  // Fresnel sky reflection + delicate thin-film liquid iridescence on grazing ripples.
  vec3 irid = 0.5 + 0.5 * cos(TAU * (1.45 * (1.0 - nv) + 0.40 * crest + 0.15 * T + vec3(0.0, 0.33, 0.67)));
  c = mix(c, sky + irid * gc * (0.08 + 0.14 * hit.z) * (1.0 - nv), F);

  // Painted houses in the canal: layered Venetian/canal facades & arched windows rippling cleanly.
  float houses = (1.0 - smoothstep(0.10, 0.14, narrow)) * smoothstep(0.5, 0.8, spread);
  if (houses > 0.0) {
    float facadeX = 3.6 * R.x + 2.4 * tid.x;
    float facadeY = 2.8 * up + 1.5 * tid.y;
    float bay = floor(facadeX);
    float bayF = fract(facadeX);
    vec3 bh = h3(ivec3(int(bay) + col * 13, row * 7, seed + 19));
    vec3 wall = mix(mix(cS, cA, smoothstep(0.25, 0.55, bh.x)), cP, smoothstep(0.65, 0.85, bh.x));
    float story = sin(facadeY * PI * 2.5);
    float archWin = smoothstep(0.22, 0.32, bayF) * (1.0 - smoothstep(0.68, 0.78, bayF)) * smoothstep(0.20, 0.55, story);
    vec3 winGlow = mix(cV * 0.3, gc * 1.15, step(0.42, bh.y));
    vec3 canalRefl = mix(wall * (0.55 + 0.45 * bh.z), winGlow, 0.58 * archWin);
    c = mix(c, canalRefl, 0.66 * houses * (0.55 + 0.45 * F));
  }
  // Scattered dark editions carry deep bioluminescent light inside wave crests and capillary lace.
  float inner = (1.0 - smoothstep(0.15, 0.24, narrow)) * (1.0 - spread);
  c += inner * mix(cA, secN, 0.35) * (0.14 + 0.60 * uResonance + 0.45 * hit.x) * (crest * crest * crest * 1.6 + 0.35 * lace);

  // One tile at a time catches the beat, plus the macro diagonal light sweep.
  float ep = 0.45 * T, fe = fract(ep);
  float chosen = h3(ivec3(col, row, int(floor(ep)) + 300)).x;
  float spark = kick * smoothstep(0.70, 0.80, chosen) * 4.0 * fe * (1.0 - fe);
  float lit = mix(0.58, 1.38, uLight) * (1.0 + 0.85 * spark + 0.22 * uAudio.x + 0.18 * macroBand)
            * (1.0 + 0.72 * hit.y + 0.55 * hit.w);

  // How dark this tile is as a whole. Constant inside a tile so no star is clipped.
  float night = 1.0 - smoothstep(0.06, 0.24, lum(body));

  // Broad glitter ribbon + razor-sharp liquid-mercury facet glints along steep wave crests.
  float E = g * B.w * lit;
  E = E / (1.0 + 0.42 * E);
  E *= mix(0.40, 0.20, night) + 0.74 * smoothstep(0.03, 0.40, E) + 0.52 * smoothstep(0.50, 1.15, E);
  float Es = sharp * B.w * lit * (0.85 + 0.90 * hit.y + 0.65 * hit.w + 0.95 * gSnare + 0.45 * gHat);
  Es = Es / (1.0 + 0.55 * Es);
  vec3 prism = 1.0 + min(0.52 * hit.z + 0.32 * hit.w + 0.18 * macroBand + 0.42 * gHat, 0.98)
             * cos(TAU * (vec3(0.0, 0.33, 0.67) + 0.85 * qg.x + 0.55 * qg.y + 0.12 * T + 0.10 * gIPh.w));
  c += mix(gc, white, 0.52 * sat(E - 0.50)) * E;
  c += mix(gc, white, 0.72) * prism * Es * mix(0.85, 1.35, night);

  // Caustic crest filigree & gossamer capillary lace riding high sunlit ridges.
  float focus = smoothstep(0.56, 0.86, crest);
  float laceMask = smoothstep(0.32, 0.78, lace) * smoothstep(0.28, 0.72, crest);
  c += mix(gc, priN, 0.38) * (focus * focus * 0.28 + laceMask * 0.22 + ptrWake * 0.22) * (0.25 + 0.75 * B.w)
     * (1.0 + 0.75 * hit.x + 0.45 * hit.z + 0.48 * gMel + 0.35 * gHat) * lit * (0.45 + 0.55 * face);

  // Capillary micro-glints: elongated liquid-silver dashes shaped by the local wave slope.
  vec2 gp = ft * tp / (vec2(6.8, 2.1) * max(1.0, uSize.y / 900.0));
  ivec2 gi = ivec2(floor(gp));
  vec3 fa = h3(ivec3(gi, seed + 40 + col * 31 + row * 17));
  float beat = T * (0.48 + 0.72 * fa.x) + 0.45 * gIPh.w + 7.0 * fa.y;
  vec3 fb = h3(ivec3(gi + 4096, int(floor(beat)) + col * 31 + row * 17));
  vec2 gd2 = (fract(gp) - 0.5 - 0.30 * (fb.xy - 0.5)) * vec2(1.45, 2.45);
  float alive = fract(beat);
  alive = 4.0 * alive * (1.0 - alive);
  float chance = sat((0.68 * E + 0.55 * Es) * mix(0.72, 1.28, uDensity) + 0.20 * gHat);
  float micro = smoothstep(1.0 - chance, 1.09 - chance, fb.z) * alive * alive * exp(-3.4 * dot(gd2, gd2));
  c += mix(gc, white, 0.65) * prism * micro * lit * mix(0.78, 1.52, night) * (1.0 + 0.90 * hit.z + 0.95 * gHat + 0.55 * gSnare);

  // Prismatic diffraction diamonds & out-of-focus bokeh rings.
  float amount = sat(stars * B.y * mix(0.58, 1.38, uDensity) * (1.0 + 0.42 * hit.y + 0.48 * hit.w + 0.18 * macroBand + 0.52 * gHat + 0.38 * gSnare));
  if (amount > 0.01) {
    float pitch = clamp(uSize.y * 0.022, 13.0, 27.0);
    vec2 fp = ft * tp;
    ivec2 c0 = ivec2(floor(fp / pitch));
    int tileSeed = col * 31 + row * 17 + seed;
    int axes = clamp(points / 2, 2, 4);
    float hot = 0.0, hush = 0.0;
    vec3 armsRGB = vec3(0.0);
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        ivec2 k = c0 + ivec2(i, j);
        vec3 a = h3(ivec3(k, tileSeed));
        float on = smoothstep(0.0, 0.10, 0.86 * amount - a.x);
        if (on <= 0.0) continue;
        float age = T * (0.42 + 0.56 * a.y) + 0.36 * gIPh.w + 9.0 * a.z;
        float life = fract(age);
        vec3 b = h3(ivec3(k * 64 + ivec2(tileSeed), int(floor(age))));
        vec2 sp = (vec2(k) + 0.15 + 0.70 * b.xy) * pitch;
        if (sp.x < 0.0 || sp.y < 0.0 || sp.x > tp.x || sp.y > tp.y) continue;
        float rad = min(pitch * mix(0.38, 1.12, b.z * b.z) * (0.64 + 0.62 * uResonance)
                        * (1.0 + 0.42 * hit.y + 0.38 * hit.w + 0.32 * gSnare + 0.22 * gHat), 1.15 * pitch);
        rad *= mix(0.76, 1.04, night);
        vec2 d = fp - sp;
        float dd = dot(d, d);
        if (dd > rad * rad) continue;
        float dist = sqrt(dd), fall = 1.0 - dist / rad;
        float heart = 0.0;
        vec3 armCol = vec3(0.0);
        if (fract(7.0 * a.z) < 0.24 * night) {
          // Out-of-focus optical lens bokeh ring with delicate chromatic rim.
          float rb = max(0.46 * rad, 1.6);
          float uR = dist / rb;
          float disc = sat(rb - dist + 0.5) * (0.14 + 0.42 * smoothstep(0.55, 0.98, uR));
          vec3 rimTint = 0.75 + 0.45 * cos(TAU * (uR * 0.7 + a.y + vec3(0.0, 0.33, 0.67)));
          armCol = rimTint * disc;
        } else {
          // Spectral diffraction blades that separate into subtle prism colours toward their tips.
          heart = 1.32 * exp(-dd / (0.85 + 0.0075 * rad * rad));
          float blade = mix(2.10, 0.88, fall);
          float rotOff = 0.12 + 0.16 * sin(0.4 * T + 6.28 * a.z);
          for (int e = 0; e < 4; e++) {
            if (e >= axes) break;
            float an = PI * float(e) / float(axes) + rotOff;
            vec2 ax = vec2(cos(an), sin(an));
            float off = cross2(ax, d);
            float along = abs(dot(ax, d)) / max(rad, 1.0);
            float bVal = exp(-blade * off * off) * fall * fall * (axes > 2 ? 0.62 : 0.85);
            vec3 spec = mix(vec3(1.0), 0.68 + 0.52 * cos(TAU * (along * 1.15 + 0.22 * float(e) + vec3(0.0, 0.33, 0.67))), smoothstep(0.10, 0.75, along));
            armCol += spec * bVal;
          }
          // Subtle anamorphic horizontal lens streak on peak sparkles.
          if (b.z > 0.72) {
            float ana = exp(-3.2 * d.y * d.y) * exp(-0.14 * abs(d.x) / max(rad * 0.18, 1.0)) * fall;
            armCol += mix(vec3(0.75, 0.90, 1.15), gc, 0.5) * ana * (0.35 + 0.45 * hit.y + 0.80 * gSnare);
          }
        }
        float veil = sat(1.5 * fall - 0.5);
        veil *= night * veil;
        if (heart + maxc(armCol) + veil < 0.01) continue;
        vec2 fs = sp / tp;
        vec2 qs = mix((fs - 0.5) * 2.0 * vec2(tp.x / max(tp.y, 1.0), 1.0),
                      ((tid + fs) / gd - 0.5) * 2.0 * vec2(asp, 1.0), bond);
        vec2 S2, wx2;
        float cr2, lc2, xd2, sh2;
        vec3 rd2;
        float gs = glitter(qs, pq, 5, S2, cr2, lc2, rd2, xd2, wx2, sh2);
        float env = 4.0 * life * (1.0 - life);
        float seen = on * env * env * smoothstep(0.012, 0.24, gs + 0.55 * sh2);
        hot += seen * heart;
        armsRGB += seen * armCol;
        hush += seen * veil;
      }
    }
    c *= 1.0 - 0.32 * sat(hush);
    vec3 flare = mix(white, gc, 0.10) * hot + mix(white, gc, mix(0.22, 0.48, night)) * prism * armsRGB;
    flare = min(flare * lit * mix(0.84, 1.50, night), vec3(2.1));
    c += flare * (1.0 - 0.72 * (1.0 - night) * clamp(c, vec3(0.0), vec3(1.0)));
  }

  // Sculpted optical bevel on multi-pane quilts: subtle dark vignette + hairline inner glass rim.
  vec2 rim = min(ft, 1.0 - ft) * tp;
  float minRim = min(rim.x, rim.y);
  vec2 corner = 2.0 * ft - 1.0;
  c *= 1.0 - own * 0.24 * smoothstep(0.58, 1.92, dot(corner, corner));
  float glassRim = own * (1.0 - smoothstep(1.4, 3.2, minRim)) * smoothstep(0.5, 1.4, minRim);
  c += mix(gc, white, 0.35) * glassRim * (0.09 + 0.08 * macroBand) * mix(0.45, 1.0, night);
  c *= mix(1.0, smoothstep(0.4, 1.5, minRim), own);
  if (rPowW > 0.001) {
    float splashA = atan(rSplashDir.y, abs(rSplashDir.x) < 1e-5 ? 1e-5 : rSplashDir.x);
    float spray = 0.55 + 0.45 * sin(24.0 * splashA + 16.0 * rDistW - max(uRift.z, 0.0) * 8.0);
    vec3 rPrism = 0.5 + 0.5 * cos(TAU * (vec3(0.0, 0.33, 0.67) + 1.2 * rDistW - 0.55 * max(uRift.z, 0.0)));
    c += mix(white, rPrism, 0.68) * (rTsunamiCrest * 0.78 + rTsunamiEcho * 0.45 + rTsunamiCrater * 0.28) * spray * rPowW;
  }
  color = vec4(clamp(c, vec3(0.0), vec3(2.2)), 1.0);
}
`;

// =====================================================================================
// 8. STARBURST TUNNEL
// A slanted lattice in log-polar space, folded by a mirror. The chevrons of the post are not
// drawn: they are what the fold does to the slant.
// =====================================================================================
const STARBURST = `${PRELUDE}
vec3 ramp3(float t){
  t = fract(t) * 3.0;
  float f = smoothstep(0.20, 0.80, fract(t));
  if (t < 1.0) return mix(cP, cS, f);
  if (t < 2.0) return mix(cS, cA, f);
  return mix(cA, cP, f);
}

void main(){
  roles();
  float T = 0.47 * uTime + uPanini.z;
  float kick = smoothstep(0.12, 0.9, uAudio.w);
  vec4 hit = pulse();
  vec4 ia = instA(), ib = instB();
  float melPitch = instPitch(ia, ib);
  // Distance between the colour channels of a streak, in cells. Air, hihat and drop pull them apart.
  float split = min(0.06 * (1.0 + 0.36 * hit.z + 0.34 * hit.w + 0.42 * ib.x), 0.14);
  float asp = uSize.x / max(uSize.y, 1.0);
  float fit = max(1.0, uSize.y / max(uSize.x, 1.0)) * uCam.z / 2.65;
  vec2 q = (uv - 0.5) * vec2(asp, 1.0) * 2.0 * fit;
  float px = 2.0 * fit / max(uSize.y, 1.0);
  float rPowSB = clamp(uRift.w, 0.0, 1.5);
  float rShockSB = max(uRiftMeta.z, 0.0) * fit;
  float rTearSB = clamp(uRiftMeta.w, 0.0, 1.25);
  float rSignSB = mod(floor(uRiftMeta.x), 2.0) < 0.5 ? 1.0 : -1.0;
  vec2 rPSB = vec2(0.0);
  float rRingSB = 0.0, rCoreSB = 0.0;
  if (rPowSB > 0.001) {
    split = min(split + 0.065 * rPowSB, 0.14);
    rPSB = (uRift.xy - 0.5) * vec2(asp, 1.0) * 2.0 * fit;
    float rDSB = length(q - rPSB);
    rRingSB = exp(-16.0 * (rDSB - rShockSB) * (rDSB - rShockSB));
    rCoreSB = exp(-rDSB * rDSB / max(0.05 + 0.18 * rTearSB, 0.04));
    q = riftWarp(q, rPSB, rShockSB, rTearSB, rPowSB * 0.96, uRiftMeta.x);
  }

  float N = max(floor(uVar0.x + 0.5), 3.0), slant = uVar0.y, dens = uVar0.z;
  float lotus = sat(uVar1.x * mix(0.70, 1.25, uResonance) + 0.22 * ib.y);
  float occ = uVar1.y * mix(0.65, 1.40, uDensity);
  float spiral = uVar1.z, counter = uVar1.w;
  float spiralDyn = spiral + 0.12 * ia.w * sin(0.8 * uInstPhase.y) + 0.11 * melPitch;
  float sector = TAU / N;
  float reach = mix(0.22, 0.45, sat(uVar0.w)) * mix(0.85, 1.10, sat(uFlow));
  // A straight, unslanted edition becomes a strict lattice. All others scatter a little.
  float strict = 1.0 - smoothstep(0.02, 0.12, slant + abs(spiral));
  float ordered = max(smoothstep(0.15, 0.70, uVar1.x), strict);
  float whites = 0.50 - 0.34 * smoothstep(0.55, 0.78, uVar1.y);
  vec3 pearl = mix(vec3(1.0, 1.0, 0.97), cA, 0.28);
  vec2 van = vec2(0.34 * sin(uCam.x), 0.26 * clamp(uCam.y - 0.12, -1.0, 1.0)) + 0.03 * uNeural.xy;
  if (rPowSB > 0.001) {
    van = mix(van, rPSB, sat(0.85 * rPowSB * (0.45 + 0.55 * rTearSB)));
  }
  float rim = 0.56 + 0.10 * sin(0.70 * T) + 0.02 * sin(0.29 * T);
  float ringAt = mod(0.55 * T + 0.42 * uInstPhase.z, 3.4) - 2.5;

  vec3 sum = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i), depth = fi / 7.0;
    float odd = (i & 1) == 0 ? 1.0 : -1.0;
    // Every stratum has its own vanishing point, close enough together to share one heart.
    vec2 z = q - van * (0.62 + 0.36 * depth);
    float r = max(length(z), 2e-3);
    // Pixel size in cells, equal in both physical directions. A stratum leaves before its
    // Nyquist radius. Averaging eight of them there used to mix the heart to grey.
    float R = dens * (1.75 + 0.42 * fi), pg = R * px / r;
    float clear = 1.0 - smoothstep(0.20, 0.48, pg);
    if (clear <= 0.0) continue;
    float lr = log(r) + 0.038 * sin(0.41 * T) * exp(-3.0 * r);
    float th = atan(z.y, abs(z.x) < 1e-6 ? 1e-6 : z.x) - 0.5 * PI;
    float turned = th + spiralDyn * lr + 0.35 * sin(uCam.w) + 0.10 * odd * counter * T + 0.14 * odd * uInstPhase.y + 0.06 * uInstPhase.z + rSignSB * rPowSB * (1.20 * rTearSB + 0.72 * rRingSB);
    float un = mod(turned + 0.5 * sector, sector) - 0.5 * sector;
    float sgn = un < 0.0 ? -1.0 : 1.0;
    float a = abs(un);

    // Lattice coordinate. The scroll rides bassPhase + melPhase monotonically, split into whole
    // cells and remainder so coordinates stay small and exact after hours.
    float depthFlow = (0.27 + 0.055 * fi) * T + (0.20 + 0.035 * fi) * uInstPhase.x + (0.12 + 0.025 * fi) * uInstPhase.y;
    float scroll = depthFlow * R, scrollY = slant * scroll;
    vec2 g = vec2(lr * R - fract(scroll), 0.9 * R * a + slant * lr * R - fract(scrollY));
    vec2 cell = floor(g), f = g - cell - 0.5;
    ivec2 id = ivec2(cell) - ivec2(int(floor(scroll)), int(floor(scrollY)));

    // Lotus mask, and clusters of full chevrons that ride outward with the flow.
    float lobe = cos(N * a);
    float petal = mix(1.0, smoothstep(0.0, 0.5, lobe - 0.9 * (r - rim)), lotus);
    float along = lr - depthFlow;
    float win = smoothstep(-0.10, 0.55, sin(4.3 * along + 2.1 * fi));
    float thr = i % 3 == 0
      ? mix(0.13 * occ * petal, 0.80, petal * win * ordered * sat(1.6 * occ))
      : 0.27 * occ * petal;

    // Three zones of light. Petal axes near the eye are crystal, the corridor is jewel
    // coloured, and the periphery lets go. The very heart stays dark.
    float inner = 1.0 - smoothstep(0.24, 0.66, r), outer = smoothstep(0.80, 1.75, r);
    float corridor = (1.0 - inner) * (1.0 - outer);
    float crystal = smoothstep(0.30, 0.96, lobe) * inner * smoothstep(0.035, 0.12, r);
    thr += (i % 3 == 0 ? 0.20 : 0.12) * occ * crystal;
    // Counter wheels: even strata inside, odd strata outside, a still ring between.
    float wheel = i % 2 == 0 ? 1.0 - smoothstep(0.54, 0.60, r) : smoothstep(0.70, 0.76, r);
    thr *= mix(1.0, wheel, smoothstep(0.6, 1.0, counter));

    // Comet needle, measured in the true metric: slant, fold sign and twist are removed.
    // Its half width is wr (1 - u^2)(.72 + .28 u), which integrates to 1.92 hl wr. The caps
    // keep the needle and its two shifted colour channels inside one cell.
    float lean = slant + 0.9 * sgn * spiralDyn;
    float hl = max(min(reach, min(0.49 - split, 0.38 / max(abs(lean), 0.5) + 0.06 - split)), 0.02);
    float wr = mix(0.060, 0.034, depth) * (1.0 + 0.20 * hit.y + 0.18 * ia.z);
    float area = 1.92 * hl * wr * 0.9;
    float blur = smoothstep(0.26, 0.46, pg);
    float chordRings = 0.5 + 0.5 * cos(7.5 * (lr - 0.16 * uInstPhase.z) + 1.2 * depth);
    float ringBreath = chordRings * chordRings * chordRings * (0.65 * ib.y + 0.40 * ib.w);
    float tint = 0.22 * lr + 0.035 * T + 0.30 * uAudio.z + 0.26 * melPitch + 0.12 * chordRings * ib.y + 0.12 * depth * (1.0 + 0.9 * hit.z);
    // Resolved dashes need no area average. Empty cells contribute exactly zero.
    vec3 mean = vec3(0.0);
    if (blur > 0.0) mean = mix(ramp3(tint + 0.17), pearl, sat(0.6 * whites + 0.35 * crystal));
    vec3 c = mean;
    vec3 val = vec3(thr * area);
    if (blur < 1.0) {
      vec3 h = h3(ivec3(id, i + 11));
      if (blur == 0.0 && h.x >= thr) continue;
      vec3 hc = h3(ivec3(id, i + 47));
      vec2 room = vec2(max(0.48 - split - hl, 0.0), max(0.48 - (hl + split - 0.06) * abs(lean) - 0.9 * wr, 0.0));
      vec2 dg = f - room * (h.yz * 2.0 - 1.0) * (1.0 - strict) * (i % 3 == 0 ? 0.35 : 1.0);
      vec2 v = vec2(dg.x, (dg.y - slant * dg.x) / 0.9 - sgn * spiralDyn * dg.x);
      // One box filtered width per channel: blue runs ahead, red trails behind. The filter is
      // exact, so a tip thinner than a pixel grows fainter and never breaks into beads.
      vec3 u3 = clamp((v.x + vec3(split, 0.0, -split)) / hl, vec3(-1.0), vec3(1.0));
      vec3 w3 = wr * (1.0 - u3 * u3) * (0.72 + 0.28 * u3);
      float off = abs(v.y), pq = max(pg, 1e-6);
      vec3 cov = clamp((w3 - off) / pq + 0.5, vec3(0.0), vec3(1.0))
               - clamp((-w3 - off) / pq + 0.5, vec3(0.0), vec3(1.0));
      // The light gathers at the head and averages to one along the needle.
      cov *= mix(0.62, 1.25, smoothstep(-1.0, 0.65, u3.y));
      float on = smoothstep(0.0, 0.05, thr - h.x);
      // Pearl gathers on the crystal axes and makes room for colour in the corridor. The
      // threshold is soft, so a dash changes its mind gradually while it travels.
      float cut = whites * (1.0 - 0.40 * corridor - 0.20 * outer) + 0.40 * crystal + 0.12 * (uLight - 0.5);
      vec3 gem = ramp3(tint + 0.36 * hc.y);
      gem = 1.15 * max(mix(vec3(lum(gem)), gem, 1.0 + 0.22 * corridor), vec3(0.0));
      vec3 dash = mix(gem, pearl * mix(0.75, 1.30, uLight), smoothstep(-0.05, 0.05, cut - hc.x));
      float hatSpark = 1.0 + 1.15 * ib.x * (0.35 + 0.65 * smoothstep(0.45, 0.98, 0.5 + 0.5 * sin(3.6 * uInstPhase.w + hc.y * 19.0 + h.z * 23.0)));
      dash *= hatSpark;
      c = mix(dash, mean, blur);
      // Outer streaks burn at the head and thin out toward the tail.
      cov *= mix(1.0, 0.40 + 0.60 * smoothstep(-1.1, 0.7, u3.y), 0.85 * outer);
      val = mix(cov * on, val, blur);
    }
    // Needles cover a third of what the old capsules did, so each one burns brighter.
    float amp = mix(0.95, 1.62, smoothstep(0.06, 0.50, r)) * mix(1.0, 0.46, outer);
    amp *= i % 3 == 0 ? 1.0 : mix(0.74, 1.0, crystal);
    amp = (amp + 1.10 * crystal) * clear;
    float dr = 4.5 * (lr - ringAt);
    float petalAxis = smoothstep(0.45, 0.98, lobe);
    float melWave = 0.5 + 0.5 * sin(5.5 * along - 1.9 * uInstPhase.y + 3.0 * melPitch);
    float petalFlare = petalAxis * (0.85 * ia.z * (0.65 + 0.35 * sin(0.5 * N * th + 2.4 * uInstPhase.w)) + 0.72 * ia.w * melWave);
    amp *= 1.0 + exp(-dr * dr) * (0.30 * uResonance + 1.0 * kick + 1.0 * hit.y + 0.45 * ib.y) + ringBreath + petalFlare;
    // The whole stream shimmers with air, hihat and drop; the eye responds subtly to bass.
    float hatOuter = 0.28 * ib.x * (0.5 + 0.5 * sin(2.8 * uInstPhase.w + 14.0 * lr + 1.5 * fi));
    amp *= 1.0 + 0.38 * hit.z + 0.65 * hit.w + hatOuter + 0.45 * hit.x * inner + 1.85 * rRingSB * rPowSB + 0.62 * rTearSB * rPowSB * crystal;
    sum += c * val * amp;
  }

  // The jewel at the heart: a dark table inside a star of N points, one flat tone per facet.
  // Everything is folded into half a sector: m.x runs along the axis of a point, m.y away from it.
  const float TIP = 0.118, TABLE = 0.046;
  // Bass swells the stone. Its space is scaled as a whole, pixel size included, so every rib,
  // facet and point keeps its proportions and its edge filter.
  float beatS = 1.0 + 0.15 * hit.x;
  px /= beatS;
  vec2 zc = (q - 0.8 * van) / beatS;
  float r0 = max(length(zc), 2e-3);
  float th0 = atan(zc.y, abs(zc.x) < 1e-6 ? 1e-6 : zc.x) - 0.5 * PI + 0.35 * sin(uCam.w);
  // The stone is rigid. The needles twist with spiralDyn and meet its points exactly.
  float tc = th0 + spiralDyn * log(TIP);
  float ks = floor(tc / sector + 0.5), sc = tc - ks * sector, hs = 0.5 * sector;
  vec2 m = r0 * vec2(cos(sc), abs(sin(sc)));
  vec2 notch = vec2(cos(hs), sin(hs));
  vec2 kink = TABLE * vec2(1.0, notch.y / notch.x);
  vec2 valley = max(0.074, 1.2 * TABLE / notch.x) * notch;
  vec2 side = normalize(valley - vec2(TIP, 0.0));
  float dOut = dot(m - vec2(TIP, 0.0), vec2(side.y, -side.x));
  // A narrow band of night sets the stone apart from the stream around it.
  sum *= mix(0.15, 1.0, smoothstep(0.0, 0.045, dOut));

  // One crystalline needle leaves every point, whole at first, then cut into departures.
  float env = 1.0 - smoothstep(0.24, 0.56, r0);
  if (env > 0.0) {
    float t0 = th0 + spiralDyn * log(r0);
    float s0 = mod(t0 + 0.5 * sector, sector) - 0.5 * sector;
    float away = abs(s0) * r0 / sqrt(1.0 + spiralDyn * spiralDyn);
    float needle = bandAA(away, mix(0.0042, 0.0007, smoothstep(TIP, 0.50, r0)), px);
    float beat = 0.5 * dens, pb = max(beat * px / r0, 1e-4);
    float cutAt = abs(fract(beat * log(r0) - fract(0.27 * beat * T + 0.18 * beat * uInstPhase.y)) - 0.5);
    float lit = mix(sat((0.31 - cutAt) / pb + 0.5), 0.62, smoothstep(0.30, 0.70, pb));
    lit = mix(1.0, lit, smoothstep(TIP, TIP + 0.11, r0));
    vec3 ice = mix(ramp3(0.035 * T + 0.22 * log(r0) + 0.10 + 0.24 * melPitch), pearl, 0.60);
    float rayPulse = 1.15 * ia.z + 0.90 * ia.w * (0.5 + 0.5 * sin(6.0 * log(r0) - 2.2 * uInstPhase.y)) + 0.45 * ib.x;
    sum += ice * needle * lit * env * mix(0.70, 1.15, lotus) * (0.95 + 0.50 * uResonance + 0.40 * kick
         + 0.70 * hit.y + 0.60 * hit.w + rayPulse);
  }
  // A corona stands off the stone on every beat.
  sum += mix(cA, pearl, 0.45) * exp(-22.0 * max(dOut, 0.0)) * (0.10 * hit.x + 0.22 * hit.y + 0.26 * hit.w + 0.18 * ib.y + 0.14 * ia.z);

  float stone = fillAA(dOut, px);
  if (stone > 0.0) {
    float hand = sc < 0.0 ? -1.0 : 1.0, lamp = 0.21 * T + 0.22 * uInstPhase.z + 0.5 * uNeural.x;
    vec2 crease = normalize(vec2(TIP, 0.0) - kink);
    // Ribs of the cut: table edge, crown crease, valley and outline.
    float dTable = m.x - TABLE, dCrease = cross2(m - kink, crease), dValley = cross2(m, notch);
    bool table = dTable < 0.0, bezel = dCrease > 0.0;
    // A facet has one azimuth, so it holds one tone and turns to the lamp as a whole.
    float face = ks * sector + (table ? 0.50 : (bezel ? 0.0 : 0.62)) * hand * hs;
    float glint = 0.5 + 0.5 * cos(face - lamp), second = 0.5 + 0.5 * cos(2.0 * face + 1.7 * lamp + 1.1);
    glint *= glint * glint;
    float tone = bezel ? 0.10 + 0.95 * glint + 0.22 * second : 0.05 + 0.50 * glint + 0.30 * second * second;
    vec3 body = ramp3(ks / N + (bezel ? 0.0 : 0.16) + 0.035 * T);
    vec3 cut = mix(body, pearl, 0.70 * glint) * tone;
    // The table shows the pavilion below it, almost black. Its facets melt before they alias.
    float seen = smoothstep(1.0, 4.0, r0 / (px * N));
    if (table) cut = body * mix(0.045, 0.02 + 0.10 * glint, seen);
    float rib = max(bandAA(dTable, 0.0011, px), bandAA(dOut, 0.0013, px));
    if (!table) rib = max(rib, max(bandAA(dCrease, 0.0009, px), bandAA(dValley, 0.0009, px)));
    cut = mix(cut, mix(body, pearl, 0.75) * (0.55 + 0.55 * glint), rib);
    sum = mix(sum, cut * mix(0.80, 1.35, uLight)
      * (1.0 + 0.25 * kick + 0.60 * hit.x + 0.75 * hit.y + 0.60 * hit.w + 0.72 * ia.z + 0.48 * ib.x), stone);
  }

  if (rPowSB > 0.001) {
    vec3 portalTint = mix(ramp3(length(q - rPSB) * 1.1 - max(uRift.z, 0.0) * 0.6), pearl, 0.42);
    sum += portalTint * (rRingSB * 1.18 + rCoreSB * 0.48 * rTearSB) * rPowSB;
  }
  color = vec4(clamp(cV + sum, vec3(0.0), vec3(2.2)), 1.0);
}
`;

export const WORLDS = [
  {
    id: 'conduit-weave',
    name: 'Conduit Weave',
    short: 'Conduit',
    renderer: 'glsl',
    source: { handle: '@andrewmcwhae', url: 'https://x.com/andrewmcwhae/status/2132998830077706629' },
    defaultWarp: 4,
    macroBias: [0.52, 0.42, 0.50, 0.60],
    // p0 lattice (0 square, 1 hexagon, 2 quadtree)   p1 lanes            p2 lane fill
    // p3 crossing (0 translucent, 1 cased, 2 alternating)                p4 rows of cells
    // p5 chance of a local break                     p6 dot blocks       p7 round tube profile
    variations: [
      V(0, 'aubergine-labyrinth', 'Aubergine Labyrinth', 'Five lanes, no dead ends', [0, 5, .52, 0, 26, .42, .85, 0], [.043, .010, .104], [.076, .59, .53], [.44, .79, .145], [.79, .16, .25]),
      V(1, 'three-way-accord', 'Three Way Accord', 'Hexagons agree on every direction', [1, 4, .55, 1, 16, .45, .30, .15], [.010, .030, .060], [.10, .48, .66], [.76, .50, .14], [.76, .24, .20]),
      V(2, 'nested-districts', 'Nested Districts', 'Small streets inside large ones', [2, 5, .48, 1, 18, .38, .60, 0], [.060, .018, .030], [.78, .34, .12], [.70, .62, .44], [.32, .60, .56]),
      V(3, 'emerald-board', 'Emerald Board', 'Gold traces on a living circuit', [0, 3, .40, 0, 36, .24, 1, .10], [.004, .050, .030], [.70, .46, .12], [.40, .62, .34], [.78, .70, .46]),
      V(4, 'underground-school', 'Underground School', 'A subway map with nowhere urgent', [0, 3, .86, 1, 16, .20, .25, 0], [.76, .74, .67], [.03, .13, .50], [.74, .06, .035], [.78, .54, .03]),
      V(5, 'hologram-pipes', 'Hologram Pipes', 'Soft tubes that change with your angle', [0, 5, .74, 1, 18, .40, .20, 1], [.012, .010, .026], [.30, .54, .78], [.70, .34, .70], [.46, .76, .66]),
      V(6, 'tokyo-relay', 'Tokyo Relay', 'Signals crossing after the last train', [0, 6, .38, 0, 30, .32, .70, .30], [.006, .006, .020], [.02, .62, .76], [.78, .05, .42], [.78, .60, .12]),
      V(7, 'ivory-ink', 'Ivory Ink', 'One colour, every possible path', [0, 7, .50, 0, 24, .50, .15, 0], [.010, .010, .011], [.74, .71, .63], [.30, .285, .25], [.56, .54, .48]),
      V(8, 'celtic-oath', 'Celtic Oath', 'Over, under, and never untied', [0, 3, .70, 2, 14, .50, .10, .55], [.014, .034, .026], [.56, .42, .17], [.20, .46, .32], [.68, .24, .10]),
      V(9, 'river-delta', 'River Delta', 'The grid forgets its corners', [1, 6, .60, 1, 12, .48, .05, .70], [.030, .080, .110], [.36, .62, .64], [.74, .66, .48], [.76, .40, .28]),
    ],
    fragmentSource: CONDUIT,
  },
  {
    id: 'kinetic-tapestry',
    name: 'Kinetic Tapestry',
    short: 'Tapestry',
    renderer: 'glsl',
    source: { handle: '@ralenarc', url: 'https://x.com/ralenarc/status/2133192120160727539' },
    defaultWarp: 1,
    macroBias: [0.55, 0.45, 0.60, 0.62],
    // p0 plan (0 gabled arcades, 1 fans, 2 orthogonal, 3 rose window, 4 zigzag)   p1 columns
    // p2 shear     p3 band slope     p4 band thickness (0 is no band)       p5 block grain
    // p6 paper     p7 glide
    variations: [
      V(0, 'cobalt-cathedral', 'Cobalt Cathedral', 'Arcades of cobalt silk slide under a folded gold frieze', [0, 9, .32, -.38, .20, .50, .80, .60], [.006, .009, .034], [.016, .058, .36], [.70, .40, .055], [.79, .735, .59]),
      V(1, 'terracotta-loom', 'Terracotta Loom', 'Warp, weft, and a patient hand', [2, 10, .00, .00, .10, .65, 1, .35], [.030, .014, .020], [.09, .08, .24], [.56, .17, .07], [.74, .62, .45]),
      V(2, 'grand-foyer', 'Grand Foyer', 'Gilded fans open above the stairs', [1, 6, .30, .00, .14, .35, .30, .30], [.008, .010, .012], [.02, .14, .14], [.66, .45, .16], [.77, .72, .60]),
      V(3, 'elevator-music', 'Elevator Music', 'Towers sliding past each other all night', [2, 12, .00, .00, .00, .40, .25, 1], [.012, .012, .014], [.03, .11, .50], [.72, .055, .035], [.79, .76, .68]),
      V(4, 'rose-bands', 'Rose Bands', 'Stained light turning around a centre', [3, 8, .40, .20, .18, .55, .45, .45], [.012, .006, .016], [.26, .04, .22], [.72, .20, .16], [.76, .60, .36]),
      V(5, 'kyoto-sleeve', 'Kyoto Sleeve', 'Indigo silk with one gold river', [0, 5, .18, .28, .16, .72, .60, .25], [.006, .010, .028], [.022, .050, .17], [.62, .44, .15], [.72, .70, .64]),
      V(6, 'adobe-noon', 'Adobe Noon', 'Sienna walls, a turquoise door', [4, 7, .62, -.22, .24, .30, .90, .40], [.050, .020, .012], [.05, .40, .40], [.62, .23, .08], [.78, .67, .50]),
      V(7, 'red-wedge', 'Red Wedge', 'Black, crimson, and an argument', [0, 6, .90, -.62, .30, .20, .50, .70], [.009, .008, .009], [.05, .05, .056], [.66, .022, .026], [.77, .74, .66]),
      V(8, 'glacier-screen', 'Glacier Screen', 'Folded ice in seven quiet tones', [4, 9, .75, .40, .12, .58, .15, .38], [.020, .050, .080], [.12, .36, .50], [.44, .56, .62], [.75, .78, .78]),
      V(9, 'byzantine-hour', 'Byzantine Hour', 'Small gold tiles, long shadows', [3, 12, .12, .10, .20, .92, .55, .20], [.020, .012, .008], [.03, .09, .20], [.70, .47, .10], [.76, .65, .38]),
    ],
    fragmentSource: TAPESTRY,
  },
  {
    id: 'water-glint',
    name: 'Water Glint',
    short: 'Glint',
    renderer: 'glsl',
    source: { handle: '@matialonsor', url: 'https://x.com/matialonsor/status/2133289017617604612' },
    defaultWarp: 0,
    macroBias: [0.55, 0.45, 0.55, 0.62],
    // p0 columns   p1 rows   p2 column of light (0 scattered, 1 narrow)   p3 chop
    // p4 diamonds  p5 star points (4, 6, 8)   p6 spread of moods   p7 one shared sea
    variations: [
      V(0, 'collection-of-glints', 'Collection of Glints', 'Sixteen afternoons, kept side by side', [4, 4, .50, .58, .72, 4, 1, 0], [.002, .005, .013], [.012, .13, .46], [.78, .22, .030], [.30, .16, .38]),
      V(1, 'golden-triptych', 'Golden Triptych', 'Nine windows in the last warm hour', [3, 3, .75, .40, .45, 4, .45, .20], [.010, .004, .002], [.36, .13, .04], [.86, .34, .05], [.98, .70, .36]),
      V(2, 'jewel-box', 'Jewel Box', 'Twenty five seas, each cut differently', [5, 5, .25, .60, .95, 6, 1, 0], [.003, .004, .010], [.01, .36, .34], [.24, .05, .44], [.70, .10, .16]),
      V(3, 'living-dark', 'Living Dark', 'Four slow bays that make their own light', [2, 2, .15, .35, .80, 8, .35, .60], [.001, .005, .010], [.005, .26, .38], [.02, .10, .32], [.20, .90, .74]),
      V(4, 'long-horizons', 'Long Horizons', 'The same coast from very far away', [3, 6, .60, .30, .40, 4, .70, .35], [.006, .009, .016], [.09, .20, .34], [.52, .24, .20], [.88, .66, .50]),
      V(5, 'silver-midnight', 'Silver Midnight', 'One ocean, one moon, no edges', [1, 1, .80, .45, .55, 4, 0, 1], [.001, .002, .005], [.03, .055, .10], [.20, .26, .34], [.90, .95, 1]),
      V(6, 'copper-furnace', 'Copper Furnace', 'Water that believes it is metal', [4, 3, .40, .90, .25, 4, .30, .50], [.006, .001, 0], [.34, .05, .008], [.92, .24, .025], [1, .62, .22]),
      V(7, 'canal-morning', 'Canal Morning', 'Painted houses, dissolved and rippling', [3, 4, .10, .25, .30, 4, .85, .15], [.016, .026, .030], [.16, .36, .36], [.60, .30, .24], [.72, .60, .44]),
      V(8, 'polar-noon', 'Polar Noon', 'Hard light on water close to ice', [6, 3, .20, .70, 1, 6, .25, .40], [.004, .018, .028], [.06, .36, .52], [.20, .52, .62], [.94, 1, 1]),
      V(9, 'pearl-eclipse', 'Pearl Eclipse', 'The moon goes, the shimmer stays', [4, 4, .90, .20, .20, 8, .15, 1], [.002, .001, .002], [.05, .035, .045], [.26, .08, .06], [.84, .78, .76]),
    ],
    fragmentSource: WATER,
  },
  {
    id: 'starburst-tunnel',
    name: 'Starburst Tunnel',
    short: 'Starburst',
    renderer: 'glsl',
    source: { handle: '@doortodivinity', url: 'https://x.com/doortodivinity/status/2134457798906073598' },
    defaultWarp: 3,
    macroBias: [0.55, 0.52, 0.58, 0.66],
    // p0 mirror folds   p1 slant   p2 radial density   p3 dash length
    // p4 lotus mask     p5 occupancy   p6 spiral       p7 counter rotation
    variations: [
      V(0, 'six-petal-warp', 'Six Petal Warp', 'A flower made only of departures', [6, .55, 9, .55, .70, .55, 0, .10], [0, 0, 0], [.02, .62, .56], [.62, .04, .58], [.94, .92, .30]),
      V(1, 'diamond-nave', 'Diamond Nave', 'Eight aisles of falling light', [8, .90, 11, .35, .45, .60, 0, 0], [.001, .001, .003], [.30, .44, .90], [.08, .50, .72], [1, .90, .70]),
      V(2, 'snow-engine', 'Snow Engine', 'Twelve arms, assembled at speed', [12, .35, 12, .25, .80, .50, 0, .05], [0, .002, .004], [.36, .72, .92], [.12, .26, .62], [.98, 1, 1]),
      V(3, 'golden-pulsar', 'Golden Pulsar', 'Five beams sweep an empty room', [5, .70, 8, .80, .90, .45, 0, 0], [.003, .001, 0], [.94, .52, .06], [.52, .13, .02], [1, .92, .66]),
      V(4, 'dash-galaxy', 'Dash Galaxy', 'Every star leans the same way', [5, .20, 10, .60, .10, .70, .85, .10], [.001, .001, .004], [.18, .22, .86], [.78, .24, .62], [.96, .90, .82]),
      V(5, 'counter-mandala', 'Counter Mandala', 'Two wheels, one stillness between them', [10, .45, 8, .30, .35, .60, 0, 1], [.002, .001, .002], [.80, .14, .18], [.04, .52, .60], [.98, .86, .56]),
      V(6, 'phoenix-shaft', 'Phoenix Shaft', 'Embers climbing faster than smoke', [7, 1.10, 9, .95, .60, .65, .25, .20], [.005, .001, 0], [.92, .10, .025], [.95, .42, .04], [1, .84, .44]),
      V(7, 'lattice-jump', 'Lattice Jump', 'The grid before the stars smear', [8, 0, 7, 1, 0, .40, 0, 0], [0, .001, .003], [.05, .60, .86], [.30, .42, .58], [.94, .99, 1]),
      V(8, 'shattered-window', 'Shattered Window', 'Coloured glass, thrown outward gently', [9, .80, 6, .45, .55, .75, .15, .35], [.002, .001, .003], [.06, .24, .86], [.86, .07, .12], [.10, .76, .32]),
      V(9, 'abyssal-bell', 'Abyssal Bell', 'A violet animal opening in deep water', [11, .28, 10, .70, 1, .38, -.30, .15], [.001, .001, .005], [.30, .10, .88], [.04, .36, .70], [.76, .90, 1]),
    ],
    fragmentSource: STARBURST,
  },
];
