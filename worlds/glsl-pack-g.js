// worlds/glsl-pack-g.js
// Yantra Nalicht, GLSL Pack G (X-Visions Wave 2): two WebGL2 worlds, twenty curated editions.
//   38. neon-unfold    after @lammetje_nl / @mknol  Deep-void hand-sketched unfolding neon Voronoi pods
//   39. veined-canopy  after @thepropgallery / @Maryannead  Illustrated ink-veined botanical leaves & jewel beads
//
// Shared laws:
//   * Single clock T = 0.47 * uTime + uPanini.z; audio and macros steer bounded amplitudes and light only.
//     T is never multiplied by a varying uniform, so no macro or beat can make the picture jump.
//   * Graphic paper editions pass through press() so final linear peak stays <= 0.8398 (under 0.85 bloom knee).
//   * Derivatives taken strictly at top-level uniform control flow on continuous coordinates.
//   * Compile-time constant loop bounds, integer PCG hashes, guarded divisions, idle hover == 0.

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
float ang(vec2 v){ return atan(v.y, abs(v.x) < 1e-6 ? 1e-6 : v.x); }
vec4 pulse(){ return clamp(uPulse, 0.0, 1.5); }
vec4 audio(){ return clamp(uAudio, 0.0, 1.5); }
vec4 instA(){ return clamp(uInstA, 0.0, 1.2); }
vec4 instB(){ return clamp(uInstB, 0.0, 1.2); }

float smin(float a, float b, float k){
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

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
// Dark editions: hue-preserving shoulder. Only true highlights cross the bloom knee, so nothing turns milky.
vec3 velvet(vec3 c){
  c = max(c, vec3(0.0));
  float m = maxc(c);
  if (m <= 0.80) return c;
  return c * ((0.80 + 0.65 * (1.0 - exp(-(m - 0.80) / 0.65))) / m);
}
// Pushes a colour away from its own grey, which keeps blended hues jewel-like.
vec3 jewel(vec3 c, float k){ return max(mix(vec3(lum(c)), c, k), vec3(0.0)); }

float fillAA(float d, float px){ return sat(0.5 - d / max(px, 1e-6)); }
float lineAA(float d, float w, float px){
  float q = max(px, 1e-6);
  return sat(0.5 + (d + w) / q) - sat(0.5 + (d - w) / q);
}

vec2 card(vec2 p, float h){
  float D = 3.2;
  vec3 o = vec3(0.0, 0.0, D * max(uCam.z, 0.5) / 2.65), r = vec3(p / D, -1.0);
  mat2 X = rot(-0.26 * clamp(uCam.y - 0.12, -1.0, 1.0)), Y = rot(0.32 * sin(uCam.x));
  o.yz = X * o.yz; r.yz = X * r.yz;
  o.xz = Y * o.xz; r.xz = Y * r.xz;
  return (o + r * ((h - o.z) / min(r.z, -0.08))).xy;
}

vec2 screenPlane(vec2 u){
  float asp = uSize.x / max(uSize.y, 1.0);
  return (u - 0.5) * vec2(asp, 1.0) * 2.0 * max(1.0, uSize.y / max(uSize.x, 1.0));
}
// Exactly zero whenever the pointer is away.
float hoverAmount(){
  return smoothstep(0.0, 0.08, uPointer.z) * clamp(uPointer.z, 0.0, 1.0) * (0.45 + 0.85 * clamp(uPointer.w, 0.0, 1.0));
}
// Dimensional click-rift energy. Strictly 0.0 while idle (uRift.w <= 0.001).
float riftAmount(){
  return uRift.w > 0.001 ? clamp(uRift.w, 0.0, 1.5) * smoothstep(0.001, 0.015, uRift.w) : 0.0;
}
`;

// =========================================================================
// 38. NEON UNFOLD (after @lammetje_nl / @mknol "unfold.neon.02")
// Ten different clusters of rounded Voronoi pods in a velvet void. Whole pods belong to a
// silhouette, so every cluster keeps a clean organic contour and a breathing margin.
// p0 silhouette and choreography: 0 blossom bud, 1 crescent of lanterns, 2 diagonal comet,
//    3 honeycomb spire, 4 ribbon fan, 5 diamond cathedral, 6 supernova, 7 nautilus,
//    8 mitosing twins, 9 trefoil lotus
// p1 cell density  p2 hatch frequency  p3 hand-sketch tremor  p4 unfold breath
// p5 concentric windows  p6 paper (0 neon void, 1 daylight fine-liner)  p7 prism edge
// =========================================================================
const NEON_UNFOLD = `${PRELUDE}
// Log-polar lattices close on themselves: a full turn equals N cells along and S rows across.
ivec2 wrapCell(ivec2 id, ivec2 w){
  if (w.y <= 0) return id;
  int m = int(floor((float(id.y) + 0.5) / float(w.y)));
  return ivec2(id.x + m * w.x, id.y - m * w.y);
}

vec2 podSite(ivec2 id, ivec2 w, float jitter, float hexO, float T, float breathe, out vec3 h){
  ivec2 k = wrapCell(id, w);
  h = h3(ivec3(k, 409));
  vec2 s = 0.5 + jitter * (h.xy - 0.5) + breathe * vec2(sin(0.55 * T + h.x * TAU), cos(0.47 * T + h.y * TAU));
  s.x += hexO * ((k.y & 1) == 0 ? -0.25 : 0.25);
  return vec2(id) + s;
}

// Nearest pod, then a smooth minimum over the walls around that same pod: rounded corners without seams.
void pods(vec2 x, ivec2 w, float jitter, float hexO, float T, float breathe,
          out ivec2 cid, out vec2 site, out vec3 ch, out float ed){
  ivec2 n = ivec2(floor(x));
  float best = 1e4;
  ivec2 bid = n;
  site = x;
  ch = vec3(0.5);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec3 h;
      ivec2 id = n + ivec2(i, j);
      vec2 s = podSite(id, w, jitter, hexO, T, breathe, h);
      vec2 r = s - x;
      float d = dot(r, r);
      if (d < best) { best = d; bid = id; site = s; ch = h; }
    }
  }
  vec2 br = site - x;
  ed = 1e3;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      if (i == 0 && j == 0) continue;
      vec3 h;
      vec2 r = podSite(bid + ivec2(i, j), w, jitter, hexO, T, breathe, h) - x;
      vec2 dir = r - br;
      ed = smin(ed, dot(0.5 * (br + r), dir / max(length(dir), 1e-4)), 0.085);
    }
  }
  cid = wrapCell(bid, w);
}

// x: signed distance to the cluster contour in its own frame, y: position along the unfolding, 0 to 1.
vec2 silhouette(vec2 s, int topo, float T){
  float r = length(s), a = ang(s);
  float d = r - 0.8, o = r / 0.84;
  if (topo == 0) {
    // Blossom bud with a soft pointed crown
    float tip = exp(-16.0 * s.x * s.x) * smoothstep(0.30, 0.90, s.y);
    d = r - (0.745 + 0.085 * tip + 0.018 * cos(6.0 * a + 0.3 * T));
  } else if (topo == 1) {
    // Crescent moon
    vec2 b = s - vec2(0.38, 0.05 + 0.03 * sin(0.4 * T));
    d = max(r - 0.82, 0.62 - length(b));
    o = 0.5 + 0.5 * s.y / 0.84;
  } else if (topo == 2) {
    // Comet: a round head and a long, waving, crumbling tail
    float u = sat((s.x + 1.25) / 1.87);
    float w = 0.04 + 0.37 * u * sqrt(u);
    float tail = max(abs(s.y - 0.07 * sin(3.2 * s.x - 0.5 * T) * (1.0 - u)) - w, max(-(s.x + 1.25), s.x - 0.62));
    d = min(length(s - vec2(0.62, 0.0)) - 0.43, tail);
    o = sat((1.05 - s.x) / 2.3);
  } else if (topo == 3) {
    // Honeycomb spire, rising in tiers
    float u = sat((s.y + 0.82) / 1.64);
    float tier = abs(fract(u * 3.5) - 0.5) * 2.0;
    d = max(abs(s.x) - (0.64 * (1.0 - u) + 0.07 + 0.11 * tier * (1.0 - u)), abs(s.y) - 0.82);
    o = u;
  } else if (topo == 4) {
    // Ribbon fan, opening from a pivot at the bottom
    d = max(r - (1.55 + 0.07 * cos(9.0 * a + 0.4 * T)), (abs(a) - 0.92) * r);
    d = max(d, 0.17 - r);
    o = sat(r / 1.62);
  } else if (topo == 5) {
    // Crystal cathedral: one tall diamond between two chapels
    float nave = (abs(s.x) / 0.60 + abs(s.y) / 0.83 - 1.0) * 0.48;
    float side = (abs(abs(s.x) - 0.70) / 0.32 + abs(s.y + 0.16) / 0.52 - 1.0) * 0.27;
    d = min(nave, side);
    o = sat(0.5 * (abs(s.x) + abs(s.y)));
  } else if (topo == 6) {
    // Supernova: eleven rays around an open heart
    float c = 0.5 + 0.5 * cos(11.0 * a);
    float reach = 0.50 + (0.27 + 0.05 * sin(3.0 * a + 0.4 * T)) * c;
    d = max(r - reach, 0.13 - r);
  } else if (topo == 7) {
    // Nautilus: the outer whorl ends in an open mouth
    float t = a < 0.0 ? a + TAU : a;
    d = max(r - 0.84 * exp(0.125 * (t - TAU)), 0.065 - r);
    o = sat(t / TAU);
  } else if (topo == 8) {
    // Two cells pulling apart
    float gap = 0.60 + 0.10 * sin(0.33 * T);
    float a1 = length(s - vec2(gap, 0.0)), a2 = length(s + vec2(gap, 0.0));
    d = smin(a1, a2, 0.34) - 0.60;
    o = min(a1, a2) / 0.62;
  } else {
    // Trefoil lotus
    float l0 = length(s - vec2(0.0, 0.44));
    float l1 = length(s - vec2(-0.40, -0.22));
    float l2 = length(s - vec2(0.40, -0.22));
    d = smin(l0, smin(l1, l2, 0.10), 0.10) - 0.41;
  }
  return vec2(d, sat(o));
}

void main(){
  roles();
  float T = 0.47 * uTime + uPanini.z;
  vec4 hit = pulse();
  vec4 au = audio();
  vec4 iA = instA();
  vec4 iB = instB();
  float iKick = iA.x, iBass = iA.y, iSnare = iA.z, iMel = iA.w;
  float iHat = iB.x, iChord = iB.y, iPoly = iB.w;
  float iPitch = (clamp(uInstB.z, 0.0, 1.0) - 0.45) * sat((iMel + iChord + iPoly) * 1.35);
  float asp = uSize.x / max(uSize.y, 1.0);

  int topo = clamp(int(floor(uVar0.x + 0.5)), 0, 9);
  float ft = float(topo);
  float density = clamp(uVar0.y * (0.84 + 0.32 * uDensity), 2.5, 9.0);
  float hatchFreq = clamp(uVar0.z * (0.85 + 0.35 * uResonance), 4.0, 18.0);
  float tremor = sat(uVar0.w);
  float unfold = clamp(uVar1.x * (0.75 + 0.45 * uFlow), 0.0, 1.2);
  float windows = sat(uVar1.y);
  float isPaper = sat(uVar1.z);
  float prismAmt = sat(uVar1.w);

  // Wide clusters step back a little on narrow screens, so no silhouette is ever cut off.
  float wide = topo == 2 ? 1.16 : topo == 4 ? 1.34 : topo == 5 ? 1.04 : topo == 8 ? 1.32 : 0.86;
  float fit = max(1.0, wide / (0.94 * max(asp, 1.0)));
  vec2 p = card(screenPlane(uv), 0.0) * fit;
  float px = max(0.5 * (length(dFdx(p)) + length(dFdy(p))), 1e-4);

  // Hover: the plane swells under the cursor and nearby pods open like night petals.
  float ptrAmt = hoverAmount();
  vec2 ptrP = vec2(0.0);
  vec2 pw = p;
  if (ptrAmt > 0.0) {
    ptrP = card(screenPlane(uPointer.xy), 0.0) * fit;
    vec2 dp = p - ptrP;
    pw -= dp * 0.17 * ptrAmt * exp(-7.0 * dot(dp, dp));
  }

  // Click-rift radial shatter outward from uRift.xy via continuous domain warp (3x3 Voronoi neighbor search stays 100% safe!)
  float rP = riftAmount();
  vec2 riftP = vec2(0.0);
  float rShock = 0.0, rTear = 0.0, rSeed = uRiftMeta.x;
  if (rP > 0.0) {
    riftP = card(screenPlane(uRift.xy), 0.0) * fit;
    rShock = uRiftMeta.z * fit;
    rTear = clamp(uRiftMeta.w, 0.0, 1.25);
    vec2 dr = p - riftP;
    float rDist = sqrt(dot(dr, dr) + 1e-5);
    float sDel = rDist - rShock;
    float shockRing = exp(-12.0 * sDel * sDel) * sat(rP);
    float coreBlast = sat(rTear) * exp(-2.6 * rDist * rDist);
    float nFrac = 5.0 + floor(mod(rSeed, 5.0));
    float fracRay = (0.65 + 0.35 * cos(nFrac * ang(dr) + rSeed)) * smoothstep(0.0, 0.12, rDist);
    pw -= (dr / rDist) * (0.27 * coreBlast + 0.18 * shockRing * fracRay) * min(rP, 1.35);
    float twDir = mod(floor(rSeed), 2.0) < 0.5 ? 1.0 : -1.0;
    pw = riftP + rot(twDir * 0.30 * coreBlast) * (pw - riftP);
  }

  // Lattice per silhouette. Logarithmic maps are conformal: pods grow outward and stay well shaped.
  ivec2 wrapN = ivec2(0);
  vec2 piv = vec2(0.0), shift = vec2(0.0);
  float jitter = 0.72, hexO = 0.0, frame = 0.0, lattice = 0.0, twist = 0.0, k = density, marg = 0.32;
  bool logMap = false;
  if (topo == 0)      { frame = 0.05 * sin(0.27 * T); }
  else if (topo == 1) { frame = 0.24 + 0.05 * sin(0.21 * T); piv = vec2(0.24, 0.0); }
  else if (topo == 2) { frame = 0.48; }
  else if (topo == 3) { jitter = 0.14; hexO = 1.0; marg = 0.22; }
  else if (topo == 4) { logMap = true; piv = vec2(0.0, -0.84); frame = 0.5 * PI + 0.03 * sin(0.3 * T); k = density * 1.15; jitter = 0.56; }
  else if (topo == 5) { jitter = 0.36; lattice = 0.25 * PI; }
  else if (topo == 6) { logMap = true; wrapN = ivec2(0, 22); k = 22.0 / TAU; shift.x = 0.16 * T; frame = 0.045 * T; jitter = 0.52; }
  else if (topo == 7) { logMap = true; wrapN = ivec2(3, 24); k = 24.0 / TAU; twist = 0.125; frame = 0.35 + 0.08 * sin(0.23 * T);
                        shift = vec2(k * (log(0.84) - twist * TAU), 0.30 * T); jitter = 0.46; marg = 0.12; }
  else if (topo == 8) { frame = 0.24 + 0.06 * sin(0.25 * T); }
  else                { piv = vec2(0.0, -0.05); frame = 0.10 * sin(0.3 * T); }

  vec2 z = rot(-frame) * (pw - piv);
  vec2 x;
  float scl = k, orient = frame - lattice;
  if (logMap) {
    float r = max(length(z), 0.02), L = log(r), A = ang(z);
    x = k * vec2(L - twist * A, A + twist * L) - shift;
    scl = k * sqrt(1.0 + twist * twist) / r;
    orient = frame + A - atan(twist);
  } else {
    // Gentle dome: larger pods at the heart, denser towards the rim, unchanged at the contour
    float dome = topo == 0 ? 0.30 : topo == 1 || topo == 9 ? 0.10 : 0.0;
    float r2 = min(dot(z, z), 3.0);
    x = (rot(lattice) * z) * (1.0 + dome * (r2 - 0.60)) * k;
    scl = k * (1.0 + dome * (2.0 * r2 - 0.60));
  }
  scl = max(scl, 0.5);

  // Hand tremor in every contour. Sampled on the plane, so it is continuous across the angular seam.
  vec2 wob = vec2(vnoise(p * 8.5 + 0.10 * T, 419), vnoise(p * 8.5 - 0.10 * T + 7.1, 421)) - 0.5;
  x += 0.13 * tremor * wob;
  float cpx = px * scl;

  ivec2 cid;
  vec2 site;
  vec3 ch;
  float ed;
  float podBreath = min(max(0.02, 0.46 - 0.5 * jitter), (logMap ? 0.05 : 0.10) * unfold * (1.0 + 0.15 * au.x + 0.48 * iChord + 0.36 * iPoly + 0.18 * iBass));
  pods(x, wrapN, jitter, hexO, T, podBreath, cid, site, ch, ed);

  // Continuous partitions: the spiral wall of the nautilus and the ribs between the fan ribbons
  if (topo == 7) ed = min(ed, abs(fract(x.x / 3.0 + 0.5) - 0.5) * 3.0);
  if (topo == 4) ed = min(ed, abs(fract((x.y + 0.22 * sin(1.3 * x.x - 0.5 * T)) / 2.0 + 0.5) - 0.5) * 2.0);

  // Back from lattice to cluster space: a pod is in or out as a whole
  vec2 zs;
  float sclS = k;
  if (logMap) {
    vec2 w = (site + shift) / (k * (1.0 + twist * twist));
    float As = w.y - twist * w.x;
    float rs = exp(clamp(w.x + twist * w.y, -6.0, 1.5));
    zs = rs * vec2(cos(As), sin(As));
    sclS = k / max(rs, 0.02);
  } else {
    zs = rot(-lattice) * site / k;
  }
  vec2 ps = piv + rot(frame) * zs;
  float podShock = 0.0, podPortal = 0.0, podWake = 0.0, cellRift = 0.0;
  vec2 podRadDir = vec2(0.0, 1.0), podTanDir = vec2(-1.0, 0.0);
  float podDist = 1.0;
  if (rP > 0.0) {
    vec2 podDr = ps - riftP;
    podDist = sqrt(dot(podDr, podDr) + 1e-5);
    podRadDir = podDr / podDist;
    podTanDir = vec2(-podRadDir.y, podRadDir.x);
    float pDel = podDist - rShock;
    podShock = exp(-10.0 * pDel * pDel) * sat(rP * 1.2);
    podPortal = exp(-2.2 * podDist * podDist) * sat(rTear);
    podWake = (1.0 - smoothstep(rShock - 0.10, rShock + 0.14, podDist))
            * smoothstep(rShock - 1.15, rShock - 0.22, podDist) * sat(rP);
    cellRift = sat(podShock + 0.88 * podPortal + 0.60 * podWake);
  }
  vec2 sil = silhouette(zs, topo, T);
  float ds = sil.x + marg / sclS - (0.20 * podShock + 0.15 * podPortal) * (0.35 + 0.65 * ch.z);
  if (topo == 2) ds += 0.16 * sil.y * (ch.z - 0.35);
  float vis = 1.0 - smoothstep(-0.02, 0.05, ds);
  float inFrame = 1.0 - smoothstep(0.80, 0.92, abs(ps.y));
  float ghostReach = rP > 0.0 ? 0.20 + 0.24 * sat(rP) : 0.20;
  float ghostGain = 0.26 + 0.62 * podShock + 0.38 * podPortal;
  float ghost = (1.0 - smoothstep(0.02, ghostReach, ds)) * (1.0 - vis) * ghostGain * inFrame;
  // Log-polar pods shrink to nothing at the pole, so the open heart stays clean
  if (logMap) ghost *= smoothstep(0.12, 0.24, length(zs));
  float shown = max(vis, ghost);

  float cellHover = 0.0;
  if (ptrAmt > 0.0) {
    vec2 dp = ps - ptrP;
    cellHover = exp(-6.5 * dot(dp, dp)) * ptrAmt;
  }

  // Unfolding travels through each cluster along its own path, at its own wavelength
  float rate = 0.50 + 0.05 * mod(ft * 3.0, 5.0);
  float waves = 3.0 + 1.1 * mod(ft * 2.0, 5.0);
  float swell = 0.5 + 0.5 * sin(rate * T - waves * sil.y + 1.4 * ch.x
              + 0.72 * iChord * sin(uInstPhase.z * 0.55) + 0.45 * iPoly * cos(uInstPhase.z * 0.35));
  float budWave = 0.5 + 0.5 * sin(uInstPhase.z * 0.65 - 3.0 * sil.y + ch.x * 2.0);
  float open = sat(mix(1.0, swell, 0.62 * min(unfold, 1.0)) + 0.8 * cellHover + 0.22 * iChord * budWave + 0.14 * iPoly + 1.15 * cellRift);

  // Pod body
  float inset = max(0.042 + 0.070 * (1.0 - open) * (1.0 - open) + 0.10 * (1.0 - vis) - 0.016 * min(cellHover, 1.0) - 0.016 * podShock, 0.022);
  float pd = ed - inset;
  float inside = fillAA(-pd, cpx * 1.1);
  vec2 lp = x - site;
  vec2 ls = rot(orient) * lp;

  // Cushion: rim occlusion, a lit shoulder and a luminous core
  float h = sat(pd / 0.30);
  float domeH = sqrt(max(1.0 - (1.0 - h) * (1.0 - h), 0.0));
  vec3 N = normalize(vec3(ls * 2.1 * (1.0 - 0.75 * domeH), 0.42 + domeH));
  float diff = 0.38 + 0.62 * sat(dot(N, vec3(-0.424, 0.566, 0.707)));
  float sheen = pow(sat(dot(N, vec3(-0.262, 0.350, 0.899))), 26.0) * domeH;
  float rimShade = smoothstep(0.0, 0.17, pd);

  // Hand-inked double contour with varying pressure
  float press01 = 0.72 + 0.56 * vnoise(p * 5.0 + 3.7, 433);
  float w1 = max(0.0125 * press01, 0.80 * cpx);
  float outline1 = lineAA(pd, w1, cpx);
  float outline2 = lineAA(pd - 0.036 - 0.009 * sin(5.0 * lp.x + ch.y * TAU), max(0.0055, 0.50 * cpx), cpx)
                 * smoothstep(0.20, 0.55, press01 - 0.25 + 0.3 * ch.x);

  // Nested windows: the outer frames follow the pod, the inner ones settle into a small square
  float winCadence = 0.5 + 0.5 * sin(uInstPhase.w * 2.5 + ch.x * TAU * 3.0 + ch.y * 5.0);
  float ringCascade = 0.0;
  if (cellRift > 0.001) {
    float cOsc = smoothstep(0.28, 0.72, 0.5 + 0.5 * cos(15.0 * (podDist - rShock) + rSeed + ch.y * 2.0));
    ringCascade = sat((podShock + 0.80 * podPortal + 0.75 * podWake) * cOsc);
  }
  float win = smoothstep(-0.05, 0.05, ch.z - (1.0 - 0.40 * windows - 0.30 * cellHover - 0.14 * (iSnare + iHat) - 0.82 * ringCascade));
  vec2 lq = abs(rot(0.35 * (ch.x - 0.5) + 0.65 * cellRift * sin(1.8 * uRift.z + ch.y * TAU)) * lp);
  float wd = smin(pd, 0.25 - max(lq.x, lq.y) + 0.06 * ch.y, 0.06);
  float rf = 7.5 + 3.0 * ch.y;
  float rc = wd * rf - 0.20 * T * (ch.x > 0.5 ? 1.0 : -1.0) + 0.34 * iPitch - 1.65 * cellRift * uRift.z;
  float ringFade = 1.0 - smoothstep(0.20, 0.45, cpx * rf);
  float rings = lineAA(abs(fract(rc) - 0.5) / rf, max(0.0095, 0.62 * cpx), cpx) * smoothstep(0.035, 0.085, wd) * ringFade;
  float lantern = smoothstep(0.02, 0.27, wd);
  float beat = 0.62 + 0.38 * sin(1.7 * T - 8.0 * wd + ch.x * TAU) + (0.68 * iSnare + 0.58 * iHat) * winCadence + 1.25 * ringCascade;

  // Parallel arched hatching, flowing smoothly on bassline + melody (uInstPhase.x/y),
  // and spinning into concentric swirling vortex arcs around uRift.xy on click!
  float hAng = floor(ch.x * 4.0) * (PI * 0.25) + 0.14 * sin(0.42 * T + ch.y * TAU)
             + 0.22 * iMel * sin(uInstPhase.y * 0.55 + ch.z * TAU);
  vec2 hl = rot(hAng) * lp;
  float bend = (0.34 + 0.45 * cellHover + 0.32 * iBass * sin(uInstPhase.x * 0.75 + ch.x * TAU)) * (ch.y > 0.5 ? 1.0 : -1.0);
  if (cellRift > 0.001) {
    float a0 = hAng - orient;
    vec2 baseTan = vec2(cos(a0), -sin(a0));
    float vDir = mod(floor(rSeed), 2.0) < 0.5 ? 1.0 : -1.0;
    vec2 vortTan = rot(vDir * (0.30 + 0.12 * sin(2.2 * uRift.z))) * podTanDir;
    float radSign = dot(baseTan, vortTan) < 0.0 ? -1.0 : 1.0;
    vortTan *= radSign;
    float wV = sat(cellRift * 1.25);
    vec2 bTan = mix(baseTan, vortTan, wV);
    bTan *= inversesqrt(max(dot(bTan, bTan), 1e-4));
    vec2 bRad = vec2(-bTan.y, bTan.x);
    hl = vec2(dot(ls, bTan), dot(ls, bRad));
    float vortBend = -radSign * 0.55 / max(podDist * scl, 0.45);
    bend = mix(bend, vortBend, wV);
  }
  float freq = hatchFreq * (0.62 + 0.55 * ch.y);
  float hc = (hl.y + bend * hl.x * hl.x) * freq + 0.22 * sin(0.5 * T + ch.z * TAU)
           + 0.65 * iBass * sin(uInstPhase.x * 0.80 + ch.x * TAU)
           + 0.52 * iMel * cos(uInstPhase.y * 0.95 + ch.y * TAU)
           + 0.55 * cellHover * sin(7.0 * hl.x - 2.6 * T)
           + 2.40 * cellRift * (1.5 * uRift.z - 2.2 * podDist);
  float hi = floor(hc);
  float seg = h3(ivec3(cid, int(hi) + 55)).x;
  float dash = smoothstep(0.03, 0.12, abs(fract(hl.x * 1.35 + seg + 0.06 * T) - 0.5));
  float hatchFade = 1.0 - smoothstep(0.18, 0.42, cpx * freq);
  float rib = lineAA(abs(fract(hc) - 0.5) / freq, max(0.0068 * press01, 0.52 * cpx), cpx)
            * mix(0.22, 1.0, dash) * smoothstep(0.050, 0.095, pd) * hatchFade;
  float spine = lineAA(hl.x + 0.05 * sin(5.0 * hl.y + ch.z * TAU), max(0.0060, 0.50 * cpx), cpx)
              * smoothstep(0.050, 0.095, pd) * 0.55 * step(0.45, ch.y);
  float hatch = max(rib, spine);
  float ripple = pow(sat(0.5 + 0.5 * sin(1.5 * T + hi * 0.8 + ch.x * TAU)), 3.0)
               + 0.58 * iMel * pow(sat(0.5 + 0.5 * sin(uInstPhase.y * 1.9 + hi * 0.7 + ch.z * TAU)), 3.0)
               + 0.36 * iBass * pow(sat(0.5 + 0.5 * sin(uInstPhase.x * 1.4 - hi * 0.5)), 2.0);

  // Colour: a clear sweep across the cluster, broken by single pods, with a few amber ones
  float grad = smoothstep(0.12, 0.88, sat(0.5 + 0.46 * ps.x + 0.30 * ps.y + 0.62 * (ch.x - 0.5)));
  float grain = (h3(ivec3(ivec2(floor(uv * uSize)), 431)).x - 0.5);
  float amber = smoothstep(0.84, 0.88, ch.y);

  float hatchMask = max(1.0 - win, 0.48 * cellRift);
  if (isPaper < 0.5) {
    vec3 warm = mix(cA, vec3(1.0, 0.52, 0.14), 0.62);
    vec3 hue = jewel(mix(cP, cS, grad), 1.30);
    float effPrism = max(prismAmt, 0.68 * cellRift);
    if (effPrism > 0.05) {
      vec3 prism = 0.52 + 0.48 * cos(TAU * (vec3(0.0, 0.33, 0.67) + 0.75 * grad + 0.35 * sil.y + 0.05 * T + 0.45 * cellRift));
      hue = mix(hue, prism * max(maxc(hue), 0.75), effPrism * 0.58);
    }
    hue = mix(hue, warm, 0.68 * amber);

    // Velvet void: darker towards the corners, with a breath of colour close to the cluster
    float dp = silhouette(rot(-frame) * (p - piv), topo, T).x;
    vec3 col = cV * (0.42 + 0.58 * exp(-0.75 * dot(p, p)));
    col += mix(cP, cS, sat(0.5 + 0.4 * p.x)) * 0.016 * exp(-5.0 * max(dp, 0.0)) * (1.0 + 0.7 * au.x + 0.90 * iChord + 0.52 * iBass);
    if (rP > 0.0) {
      float vr = sqrt(dot(p - riftP, p - riftP) + 1e-5);
      float vWave = exp(-18.0 * (vr - rShock) * (vr - rShock)) * sat(rP);
      float vCore = exp(-9.0 * vr * vr) * sat(rTear);
      col += mix(hue, warm, 0.45) * (0.14 * vWave + 0.18 * vCore);
    }
    if (topo == 6) col += mix(cA, warm, 0.6) * exp(-75.0 * dot(z, z)) * (0.16 + 0.10 * hit.x + 0.24 * iChord + 0.14 * iKick);
    col *= 1.0 + 0.05 * grain;
    col *= 1.0 - 0.55 * vis * (1.0 - inside);

    // Deep jewel body. Squared hue keeps the fill dark and saturated under the bright lines.
    vec3 deep = hue * hue;
    vec3 winHue = mix(warm, hue, sat(0.30 - 0.36 * iPitch + 0.25 * ringCascade));
    vec3 body = deep * (0.006 + 0.060 * domeH * diff) * (0.45 + 0.55 * rimShade);
    body += deep * 0.030 * open * h * (0.6 + 0.8 * uLight + 0.5 * au.x + 0.65 * iChord + 0.40 * iPoly);
    body += hue * sheen * 0.045;
    body = mix(body, body * 0.55 + winHue * lantern * lantern * beat * (0.13 + 0.10 * open + 0.08 * hit.y + 0.16 * iSnare + 0.12 * iHat + 0.14 * ringCascade), win);
    body *= 1.0 + 0.9 * cellHover + 0.85 * cellRift;
    body *= 1.0 + 0.09 * grain;
    col = mix(col, body, inside * shown);

    // Neon tube: tight glow, coloured line, and a small white-hot core only where the current passes
    float power = (0.60 + 0.42 * uLight) * (0.62 + 0.38 * open) * (1.0 + 0.16 * hit.y + 0.14 * au.w + 0.18 * iChord + 0.75 * cellHover + 0.85 * podShock + 0.65 * podPortal);
    float current = pow(sat(0.5 + 0.5 * sin(1.3 * T - 7.0 * sil.y + 3.0 * ls.x + ch.x * 2.0)), 6.0);
    float core = lineAA(pd, 0.42 * w1, cpx) * (0.10 + 0.55 * current + 0.24 * hit.z + 0.42 * iSnare * winCadence + 0.28 * iHat * winCadence + 0.45 * cellRift);
    vec3 lines = hue * (0.80 * outline1 + 0.26 * outline2 + 0.10 * exp(-26.0 * abs(pd)));
    lines += mix(hue, cA, 0.55) * core * 0.45;
    lines += hue * hatch * hatchMask * (0.24 + 0.22 * ripple + 0.14 * hit.z + 0.32 * cellRift);
    lines += winHue * rings * win * (0.42 + 0.32 * beat + 0.20 * hit.w + 0.42 * iSnare * winCadence + 0.36 * iHat * winCadence + 0.55 * ringCascade);
    col += lines * shown * power;
    color = vec4(velvet(col), 1.0);
  } else {
    // Rag paper, thin watercolour in each pod and three pens
    vec3 pen = mix(cP, cS, grad);
    vec3 ochre = vec3(0.66, 0.40, 0.13);
    float tooth = vnoise(p * vec2(60.0, 18.0), 443) + vnoise(p * vec2(17.0, 64.0), 449) - 1.0;
    float stain = vnoise(p * 1.7 + 4.0, 457);
    vec3 col = cV * (0.955 + 0.05 * stain + 0.022 * tooth + 0.020 * grain);
    col *= 1.0 - 0.085 * smoothstep(0.5, 1.9, length(p));
    float drop = vis * (1.0 - inside);
    col *= 1.0 - 0.16 * drop;
    vec3 washC = mix(mix(pen, ochre, 0.70 * amber), ochre, max(win * 0.55 * lantern, 0.50 * ringCascade));
    float washA = (0.13 + 0.20 * (1.0 - domeH) + 0.10 * open + 0.16 * win * lantern * beat) * (0.75 + 0.50 * stain);
    vec3 body = mix(cV, washC, sat(washA + 0.16 * cellHover + 0.22 * cellRift));
    body *= 0.90 + 0.13 * diff;
    col = mix(col, body, inside * shown);
    float lineAll = sat(max(max(outline1, 0.55 * outline2), max(hatch * hatchMask * 0.78, rings * win * 0.88)));
    col = mix(col, mix(pen, ochre, 0.45 * cellRift), lineAll * shown * 0.92);
    col *= 0.95 + 0.07 * uLight;
    color = vec4(press(col), 1.0);
  }
}
`;

// =========================================================================
// 39. VEINED CANOPY (after @thepropgallery / @Maryannead)
// Watercolour leaves with real forking ink veins in stacked layers that cast shadows,
// arterial vines with curling tendrils between them, and glossy pearls along every stem.
// p0 leading species and habit: 0 nasturtium shield, 1 ruffled begonia, 2 ginkgo fan, 3 cyclamen
//    heart, 4 cleft monstera, 5 fern frond, 6 maple palm, 7 kelp ribbon, 8 notched lily pad,
//    9 banyan blade
// p1 leaf scale  p2 vein branching  p3 bead density  p4 vine flow
// p5 ink weight  p6 nocturnal mode (0 illustrated daylight, 1 nocturnal)  p7 watercolour wash
// =========================================================================
const VEINED_CANOPY = `${PRELUDE}
// Leaf outlines in polar form; a = 0 is the tip, a = +-PI the petiole.
float leafRadius(int sp, float a, float seed){
  float b = abs(a);
  float base = PI - b;
  float R = 0.94 + 0.010 * cos(13.0 * a + seed * TAU);
  if (sp == 0) {
    R = 0.90 + 0.032 * cos(9.0 * a) + 0.014 * cos(18.0 * a + seed * TAU) + 0.03 * cos(a + seed * TAU);
  } else if (sp == 1) {
    R = 0.78 + 0.115 * cos(7.0 * a) + 0.040 * cos(21.0 * a + seed * TAU) + 0.014 * cos(49.0 * a) + 0.07 * sin(a);
    R *= 1.0 - 0.58 * exp(-9.0 * base * base);
  } else if (sp == 3) {
    float lobe = b - 2.30;
    R = 0.76 + 0.20 * exp(-6.0 * a * a) + 0.15 * exp(-4.5 * lobe * lobe) + 0.012 * cos(24.0 * a);
    R -= 0.50 * exp(-8.0 * base * base);
  } else if (sp == 4) {
    float lobe = b - 2.25;
    R = 0.78 + 0.19 * exp(-5.0 * a * a) + 0.13 * exp(-4.0 * lobe * lobe);
    R -= 0.46 * exp(-8.0 * base * base);
  } else if (sp == 6) {
    float c = sat(0.5 + 0.5 * cos(a * TAU / 0.95));
    float lobes = 0.37 + 0.60 * c * sqrt(c) * (1.0 - 0.17 * b) + 0.028 * cos(a * TAU / 0.95 * 5.0) * c;
    R = mix(lobes, 0.32, smoothstep(2.15, 2.55, b));
  }
  return R;
}

// Signed distance in leaf units, plus the coordinates of the vein tree:
// s in [-0.5, 0.5] across one sector (0 = main rib), cw the width of that sector, rho the way to the margin.
float leafForm(vec2 d, int sp, float seed, float T, out float s, out float cw, out float rho){
  float r = length(d);
  float a = atan(d.x, abs(d.y) < 1e-6 ? 1e-6 : d.y);
  float ax = abs(d.x);
  float sd = 1.0;
  s = 0.0; cw = 1.0; rho = 0.0;

  if (sp == 2) {
    // Ginkgo: a fan from the petiole, wavy edge, one cleft
    vec2 f = d + vec2(0.0, 0.72);
    float fr = length(f), fa = atan(f.x, abs(f.y) < 1e-6 ? 1e-6 : f.y);
    float R = 1.30 + 0.035 * cos(13.0 * fa + seed * TAU) + 0.016 * cos(31.0 * fa) - 0.42 * exp(-150.0 * fa * fa) - 0.10 * fa * fa;
    sd = max((fr - R) * 0.82, (abs(fa) - 0.98) * fr);
    float t = fa / 0.28 + 0.5;
    s = fract(t) - 0.5;
    cw = 0.28 * fr;
    rho = sat(fr / max(R, 0.3));
  } else if (sp == 5) {
    // Fern: a slender midrib with free leaflets
    float y = clamp(d.y, -1.0, 1.0);
    float w = 0.50 * (1.0 - y * y) * (0.80 - 0.34 * y) + 0.015;
    float t = (d.y - 0.42 * ax * (1.0 - 0.3 * ax)) * 7.5 + (d.x < 0.0 ? 0.0 : 0.5);
    s = fract(t) - 0.5;
    cw = 0.92 / 7.5;
    rho = sat(ax / max(w, 0.04));
    float slot = (0.006 + 0.034 * rho * rho * rho) - (0.5 - abs(s)) * cw;
    sd = max(max((ax - w) * 0.8, abs(d.y) - 1.0), slot);
    sd = min(sd, max(ax - 0.016, abs(d.y) - 1.0));
  } else if (sp == 7) {
    // Kelp: a long ribbon that keeps swaying
    float bx = d.x - 0.13 * sin(2.8 * d.y + 0.8 * T + seed * TAU);
    float q = clamp(d.y / 1.22, -1.0, 1.0);
    float w = 0.27 * (1.0 - q * q) * (1.0 - 0.25 * q) + 0.022 * sin(15.0 * d.y + (bx < 0.0 ? 0.0 : 2.0) + 0.9 * T) * (1.0 - q * q);
    float bb = abs(bx);
    sd = max((bb - w) * 0.88, abs(d.y) - 1.22);
    s = fract((d.y - 0.95 * bb) * 5.5 + (bx < 0.0 ? 0.0 : 0.5)) - 0.5;
    cw = 0.72 / 5.5;
    rho = sat(bb / max(w, 0.04));
  } else if (sp == 9) {
    // Banyan: a smooth blade with a drawn-out tip
    float y = clamp(d.y, -1.0, 1.0);
    float w = 0.62 * (1.0 - y * y) * (1.0 - 0.52 * y + 0.10 * y * y);
    sd = max((ax - w) / (1.0 + 0.55 * y * y), abs(d.y) - 1.0);
    s = fract((d.y - 0.52 * ax * (1.0 - 0.35 * ax)) * 5.0 + (d.x < 0.0 ? 0.0 : 0.5)) - 0.5;
    cw = 0.88 / 5.0;
    rho = sat(ax / max(w, 0.05));
  } else {
    float R = leafRadius(sp, a, seed);
    float g = (leafRadius(sp, a + 0.02, seed) - R) / (0.02 * max(r, 0.25));
    sd = (r - R) / sqrt(1.0 + g * g);
    rho = sat(r / max(R, 0.05));
    if (sp == 4) {
      // Monstera: ribs from a midrib, deep splits between them
      s = fract((d.y - 0.48 * ax * (1.0 - 0.3 * ax)) * 3.6 + (d.x < 0.0 ? 0.0 : 0.5)) - 0.5;
      cw = 0.88 / 3.6;
      float way = sat(ax / 0.78);
      sd = max(sd, -0.13 + 0.175 * smoothstep(0.30, 0.80, way) - (0.5 - abs(s)) * cw);
      rho = max(way, 0.55 * rho * way);
    } else if (sp == 6) {
      s = fract(a / 0.95 + 0.5) - 0.5;
      cw = 0.95 * r;
    } else {
      float n = sp == 0 ? 9.0 : sp == 1 ? 7.0 : sp == 3 ? 9.0 : 13.0;
      s = fract(a * n / TAU + 0.5) - 0.5;
      cw = TAU * r / n;
      if (sp == 8) sd = max(sd, (0.24 - (PI - abs(a))) * r);
    }
  }
  return sd;
}

bool pinnate(int sp){ return sp == 4 || sp == 5 || sp == 7 || sp == 9; }

// One illustrated leaf. pxl is the pixel size in leaf units, lit the light falling along the leaf plane.
vec3 paintLeaf(vec2 d, int sp, float sd, float s, float cw, float rho, float seed, float pxl, float lit,
               float veinDens, float inkW, float wash, float night, vec4 hit, vec4 au,
               float layerF, vec4 iA, vec4 iB, float iPitch, float rSap, float rAge){
  // Dichotomous tree: each level splits every branch of the previous one.
  float fork = 0.55 + 0.45 * veinDens;
  float g1 = smoothstep(0.16, 0.62, rho), g2 = smoothstep(0.42, 0.84, rho), g3 = smoothstep(0.64, 1.02, rho) * fork;
  float s1 = abs(s) - 0.25 * g1;
  float s2 = abs(s1) - 0.125 * g2;
  float s3 = abs(s2) - 0.0625 * g3;
  float wu = 0.0060 * inkW;
  float taper = 1.25 - 0.80 * rho;
  float v0 = lineAA(s * cw, max(wu * 1.45 * taper, 0.55 * pxl), pxl) * (sp == 2 ? 1.0 - g1 : 1.0);
  float v1 = lineAA(s1 * cw, max(wu * 0.95 * taper, 0.48 * pxl), pxl) * smoothstep(0.14, 0.24, rho);
  float v2 = lineAA(s2 * cw, max(wu * 0.62 * taper, 0.42 * pxl), pxl) * smoothstep(0.40, 0.50, rho);
  float v3 = lineAA(s3 * cw, max(wu * 0.42, 0.38 * pxl), pxl) * smoothstep(0.62, 0.72, rho);
  if (pinnate(sp)) {
    float mid = sp == 7 ? 0.0 : lineAA(d.x, max(wu * (1.9 - 0.9 * d.y), 0.7 * pxl), pxl);
    if (sp == 7) mid = lineAA(rho, 0.05, 0.05) * 0.8;
    v0 = max(v0 * 0.85, mid);
  }

  // Anastomosing lace: short bowed links that run exactly from one branch to the next
  float cell8 = s * 8.0 + 0.5, idx = floor(cell8), bow = cell8 - idx - 0.5;
  float lc = rho * 8.0 + 0.618 * abs(idx) + 0.9 * bow * bow;
  float laceFade = 1.0 - smoothstep(0.10, 0.34, 8.0 * pxl / max(cw, 1e-3));
  float lace = lineAA(abs(fract(lc) - 0.5) / 8.0, max(wu * 0.34, 0.36 * pxl), pxl)
             * smoothstep(0.50, 0.74, rho) * laceFade * veinDens;
  float veins = sat(max(max(v0, 0.86 * v1), max(max(0.68 * v2, 0.50 * v3), 0.36 * lace)));
  float rim = lineAA(sd, max(wu * 1.55, 0.95 * pxl), pxl);

  // Pigment: two washes that bleed into each other, granulation, and darker pools along the margin
  float f = fract(seed * 7.37);
  vec3 c1 = f < 0.40 ? cP : f < 0.74 ? cS : mix(cA, cP, 0.30);
  vec3 c2 = f < 0.40 ? mix(cP, cA, 0.58) : f < 0.74 ? mix(cS, cP, 0.55) : mix(cA, cS, 0.55);
  float bleed = vnoise(d * 2.8 + seed * 31.0, 601);
  float gran = vnoise(d * 12.0 + seed * 17.0, 607);
  vec3 pig = mix(c2, c1, smoothstep(0.08, 0.92, rho + 0.75 * wash * (bleed - 0.5)));
  float pool = exp(15.0 * min(sd, 0.0));
  float puff = smoothstep(0.02, 0.20, abs(s1)) * smoothstep(0.10, 0.45, rho);
  float light = (0.88 + 0.16 * puff) * (1.0 + 0.16 * lit * smoothstep(0.1, 0.9, rho));
  float heart = exp(-7.0 * rho * rho);
  pig *= light * (1.0 + 0.24 * wash * (gran - 0.5) + 0.20 * wash * (bleed - 0.5));

  float iBass = iA.y, iMel = iA.w, iChord = iB.y;
  float veinWave = 0.5 + 0.5 * sin(uInstPhase.y * 2.1 - rho * (5.5 + 3.0 * iPitch) + seed * TAU);
  float layerWeight = layerF > 2.5 ? 1.0 : layerF > 1.5 ? 0.42 : 0.18;
  float veinShimmer = (0.85 * iMel * layerWeight + 0.32 * iChord * (1.0 - step(2.5, layerF)) + 0.18 * iBass * step(layerF, 1.5)) * (0.35 + 0.65 * veinWave);
  float sapPulse = rSap > 0.0 ? rSap * (0.45 + 0.55 * sin(8.5 * rho - 5.2 * rAge + seed * TAU)) : 0.0;

  if (night < 0.5) {
    pig = mix(pig, vec3(0.80, 0.74, 0.60), 0.26 * heart + 0.10 * puff * bleed + 0.14 * iChord * (1.0 - abs(layerF - 2.0) * 0.5));
    if (rSap > 0.0) {
      pig = mix(pig, mix(cA, vec3(0.84, 0.72, 0.38), 0.45), 0.26 * rSap * heart);
    }
    pig *= mix(vec3(1.0), vec3(0.60, 0.56, 0.62), pool * (0.35 + 0.50 * wash));
    vec3 dark = mix(vec3(0.050, 0.038, 0.055), c1 * 0.16, 0.45);
    vec3 veinInk = mix(dark, mix(cA, cP, 0.35), sat(0.42 * veinShimmer));
    if (sapPulse > 0.0) {
      vec3 sapInk = jewel(mix(cA, cS, 0.35 + 0.35 * sin(5.0 * rho - 3.5 * rAge + seed * TAU)), 1.30) * 0.78;
      veinInk = mix(veinInk, sapInk, sat(1.15 * sapPulse));
    }
    pig = mix(pig, veinInk, sat(veins * (0.80 + 0.16 * rSap)));
    pig = mix(pig, dark * 0.8, rim * 0.92);
  } else {
    vec3 gem = jewel(pig, 1.25);
    vec3 body = gem * gem * (0.13 + 0.07 * uLight + 0.06 * iChord * step(1.5, layerF)) + gem * 0.012;
    body *= mix(1.0, 0.40, pool);
    vec3 glow = mix(cA, gem, sat(0.52 - 0.28 * iPitch));
    if (rSap > 0.0) {
      vec3 sapHue = mix(vec3(0.14, 0.96, 0.82), vec3(1.0, 0.80, 0.26), 0.5 + 0.5 * sin(4.2 * rho - 3.0 * rAge + seed * TAU));
      glow = mix(glow, sapHue, sat(0.72 * rSap));
    }
    body += mix(cA, glow, 0.5) * heart * (0.045 + 0.05 * au.x + 0.08 * iMel * layerWeight + 0.16 * rSap);
    float reach = 0.24 + 0.14 * uLight + 0.08 * hit.y + 0.06 * hit.z + 0.06 * au.w + 0.46 * veinShimmer + 0.98 * sapPulse;
    pig = mix(body, glow * reach * (1.15 - 0.45 * rho), sat(veins * (0.88 + 0.10 * rSap)));
    pig = mix(pig, gem * 0.012, rim * 0.80);
    // A hairline of light just inside the margin separates one leaf from the next
    pig += glow * (0.085 + 0.14 * veinShimmer + 0.24 * sapPulse) * lineAA(sd + wu * 3.2, max(wu * 0.6, 0.5 * pxl), pxl);
  }
  return pig;
}

// Centre line of vine fi. ptr.z is the hover amount; zero leaves the stem at rest.
float vineX(float y, float fi, float T, float sway, vec3 ptr, float vel, vec4 riftV, float rTear){
  float m = mod(fi, 3.0);
  float x = (m - 1.0) * 1.08 + (fi > 2.5 ? 0.46 : -0.08) + 0.12 * sin(0.28 * T + fi * 1.9)
          + (0.17 + 0.12 * sway) * sin(y * (1.75 + 0.42 * m) - 0.34 * T + fi * 2.1)
          + 0.065 * cos(y * 4.2 + 0.5 * T + fi * 1.7);
  if (ptr.z > 0.0) {
    float dx = x - ptr.x, dy = y - ptr.y;
    float near = exp(-5.0 * dy * dy) * ptr.z;
    x += near * (0.040 * dx / (dx * dx + 0.06) + 0.05 * vel * exp(-3.0 * dx * dx)
               + 0.012 * sin(4.0 * T + 6.0 * dy) * exp(-3.0 * dx * dx));
  }
  if (riftV.z > 0.0) {
    float dx = x - riftV.x, dy = y - riftV.y;
    float dR = sqrt(dx * dx + dy * dy + 0.015);
    float sDel = dR - riftV.w;
    float bowWave = exp(-10.0 * sDel * sDel) * sat(riftV.z * 1.15);
    float bowCore = exp(-2.8 * dR * dR) * sat(rTear);
    // Arterial vines bow gracefully outward along the botanical cyclone portal & shockwave crest
    x += (dx / dR) * (0.18 * bowCore + 0.13 * bowWave) * min(riftV.z, 1.35);
  }
  return x;
}

void vines(vec2 p, float first, float T, float sway, float beadDens, float px, float inkW, float night,
           vec3 ptr, float vel, vec4 riftV, float rTear, vec4 hit, vec4 au, inout vec3 col){
  vec4 iA = instA();
  vec4 iB = instB();
  float iBass = iA.y, iSnare = iA.z, iMel = iA.w;
  float iHat = iB.x, iChord = iB.y;
  for (int i = 0; i < 3; i++) {
    float fi = float(i) + first;
    float swayDyn = sway + 0.34 * iBass * (0.5 + 0.5 * sin(uInstPhase.x * 0.55 + fi))
                  + 0.22 * iChord * (0.5 + 0.5 * cos(uInstPhase.z * 0.48 + fi));
    float cx = vineX(p.y, fi, T, swayDyn, ptr, vel, riftV, rTear);
    float slope = (vineX(p.y + 0.01, fi, T, swayDyn, ptr, vel, riftV, rTear) - cx) / 0.01;
    float inv = inversesqrt(1.0 + slope * slope);
    float dx = (p.x - cx) * inv;
    if (abs(dx) > (riftV.z > 0.0 ? 0.26 : 0.22)) continue;
    float vineRift = 0.0, vineDirX = 0.0;
    if (riftV.z > 0.0) {
      vec2 dvR = vec2(cx, p.y) - riftV.xy;
      float vrD = sqrt(dot(dvR, dvR) + 0.01);
      vineDirX = dvR.x / vrD;
      float vDel = vrD - riftV.w;
      vineRift = sat((exp(-10.0 * vDel * vDel) + 0.80 * exp(-2.5 * vrD * vrD) * sat(rTear)) * sat(riftV.z * 1.2));
    }
    float w = 0.0185 + 0.0045 * sin(p.y * 3.0 + fi) + 0.0015 * hit.x + 0.0035 * vineRift;

    // Cast shadow, falling down and to the right
    float shade = 1.0 - smoothstep(-0.012, 0.050, abs(dx - 0.030) - w);
    col *= 1.0 - (night > 0.5 ? 0.62 : 0.34) * shade;

    // Curling tendril that winds around the stem
    float turn = p.y * 7.0 + fi * 2.7 + 0.25 * T + 0.42 * iMel * sin(uInstPhase.y * 0.80 + fi)
               + 0.28 * iHat * sin(uInstPhase.w * 1.40 + fi) + 1.8 * vineRift * sin(2.6 * uRift.z + fi);
    float tx = dx - (0.052 + 0.020 * vineRift) * sin(turn) * (0.75 + 0.25 * sin(p.y * 1.7 + fi));
    float tw = 0.0052 + 0.0015 * cos(turn);
    float tpx = px * 1.07;
    float tMask = fillAA(abs(tx) - tw, tpx);
    vec3 stem = mix(mix(cA, cP, 0.22), vec3(0.62, 0.10, 0.12), 0.35);
    vec3 stemInk = night > 0.5 ? stem * 0.015 : vec3(0.050, 0.030, 0.045);
    vec3 tCol = mix(stem * (night > 0.5 ? 0.20 : 0.78), stemInk, lineAA(abs(tx) - tw, 0.0014 * inkW, tpx) * 0.8);
    col = mix(col, tCol, tMask * 0.95);

    float dV = abs(dx) - w;
    float mask = fillAA(dV, px);
    if (mask > 0.0) {
      float q = clamp(dx / max(w, 1e-3), -1.0, 1.0);
      float round3 = sqrt(max(1.0 - q * q, 0.0));
      float dif = 0.42 + 0.58 * sat(0.80 * round3 - 0.55 * q);
      float grainL = 0.90 + 0.16 * vnoise(vec2(q * 2.2, p.y * 9.0) + fi * 7.0, 619);
      vec3 vc = stem * dif * grainL;
      vc = night > 0.5 ? vc * vc * 0.42 + stem * 0.012 : vc;
      float glint = exp(-22.0 * (q + 0.38) * (q + 0.38));
      vc += mix(stem, vec3(1.0, 0.92, 0.82), 0.5) * glint * (night > 0.5 ? 0.075 + 0.04 * au.y + 0.08 * iHat + 0.16 * vineRift : 0.10 + 0.10 * vineRift);
      vc = mix(vc, stemInk, lineAA(dV, max(0.0026 * inkW, 0.85 * px), px) * 0.92);
      col = mix(col, vc, mask);
    }
    col = mix(col, tCol, tMask * 0.95 * smoothstep(0.0, 0.3, cos(turn)));

    // Pearls: constant pitch and speed per vine; clamped cleanly within cell headroom!
    float pitch = 0.145 + 0.018 * mod(fi, 3.0);
    float run = (0.052 + 0.014 * mod(fi, 3.0)) * T;
    float bi = floor((p.y - run) / pitch);
    vec3 bh = h3(ivec3(int(bi), int(fi) * 17 + 3, 613));
    float grow = smoothstep(0.0, 0.18, min(1.0, beadDens + 0.45 * vineRift) - 0.78 * bh.z);
    if (grow > 0.0) {
      float beadSpark = 0.5 + 0.5 * sin(uInstPhase.w * 2.8 + bh.z * TAU * 3.0 + bh.x * 7.0);
      float instGlint = (0.85 * iHat + 0.95 * iSnare) * beadSpark * beadSpark + 0.85 * vineRift;
      float brRaw = (0.0145 + 0.0270 * bh.y * bh.y) * grow * (1.0 + 0.06 * hit.y + 0.10 * iSnare * beadSpark + 0.07 * iHat * beadSpark + 0.22 * vineRift);
      float br = clamp(brRaw, 1e-3, 0.34 * pitch);
      float maxGlideY = max(0.5 * pitch - br - 0.021, 0.004);
      float cellY = (bi + 0.5) * pitch + run;
      float surgeDirY = cellY >= riftV.y ? 1.0 : -1.0;
      float glideY = clamp((0.16 * iHat + 0.12 * iSnare) * pitch * sin(uInstPhase.w * 1.35 + bh.x * TAU + fi * 1.3) + 0.020 * vineRift * surgeDirY, -maxGlideY, maxGlideY);
      vec2 bc;
      bc.y = (bi + 0.5) * pitch + run + glideY;
      float offX = clamp((bh.x - 0.5) * 0.050 + 0.016 * (iHat + 0.6 * iSnare) * sin(uInstPhase.w * 1.7 + bh.z * TAU) + 0.042 * vineRift * vineDirX, -0.12, 0.12);
      bc.x = vineX(bc.y, fi, T, swayDyn, ptr, vel, riftV, rTear) + offX;
      vec2 b = p - bc;
      float bd = length(b) - br;
      col *= 1.0 - (night > 0.5 ? 0.55 : 0.36) * (1.0 - smoothstep(-0.006, 0.020, length(b - vec2(0.012, -0.016)) - br));
      float bm = fillAA(bd, px);
      if (bm > 0.0) {
        vec2 n = b / br;
        float rr = min(dot(n, n), 1.0);
        float nz = sqrt(1.0 - rr);
        float pick = fract(bh.z * 5.0 + bh.x * 3.0);
        vec3 tint = pick < 0.34 ? mix(cA, vec3(0.96, 0.46, 0.12), 0.45)
                  : pick < 0.67 ? mix(cS, vec3(0.10, 0.62, 0.66), 0.55)
                  : mix(cP, vec3(0.86, 0.16, 0.34), 0.50);
        // Nacre shifts hue towards the edge, light gathers opposite the highlight
        vec3 nacre = 0.5 + 0.5 * cos(TAU * (vec3(0.02, 0.35, 0.68) + 0.55 * nz + 0.18 * n.y + bh.x));
        tint = mix(tint, nacre * maxc(tint), 0.30 * (1.0 - nz) + 0.08 + 0.18 * sat(instGlint));
        float through = exp(-2.6 * dot(n - vec2(0.30, -0.38), n - vec2(0.30, -0.38)));
        float body = 0.34 + 0.40 * nz + 0.52 * through;
        float shimmer = 0.85 * vineRift;
        if (ptr.z > 0.0) {
          float far = length(bc - ptr.xy);
          shimmer += ptr.z * exp(-2.2 * far * far) * (0.5 + 0.5 * sin(15.0 * far - 5.0 * T));
        }
        vec3 bcCol = night > 0.5
          ? tint * tint * body * 0.34 + tint * through * (0.10 + 0.08 * hit.z + 0.44 * instGlint)
          : tint * body + mix(tint, vec3(0.95, 0.92, 0.84), 0.5) * 0.16 * sat(instGlint);
        bcCol *= 1.0 + 0.7 * sat(shimmer);
        float npx = px / br;
        float spec = fillAA(length((n - vec2(-0.34, 0.38)) * vec2(1.0, 1.25)) - 0.17, max(npx, 0.10));
        float bounce = exp(-30.0 * (length(n) - 0.78) * (length(n) - 0.78)) * sat(0.7 * n.x - 0.7 * n.y);
        vec3 white = night > 0.5 ? vec3(0.95, 0.92, 0.86) : vec3(0.80, 0.79, 0.75);
        bcCol += tint * bounce * (night > 0.5 ? 0.16 + 0.36 * instGlint : 0.18 + 0.12 * sat(instGlint));
        bcCol = mix(bcCol, white, spec * (0.88 + 0.12 * sat(shimmer + instGlint)));
        bcCol = mix(bcCol, stemInk, lineAA(bd, max(0.0022 * inkW, 0.80 * px), px) * 0.92);
        col = mix(col, bcCol, bm);
      }
    }
  }
}

// Counter-rotating concentric rings of glossy 3D jewel-pearl spores surging outward with the botanical cyclone!
void riftSpores(vec2 p, vec2 riftP, float rP, float rShock, float rSeed, float px, float inkW, float night, inout vec3 col){
  vec2 dv = p - riftP;
  float r = sqrt(dot(dv, dv) + 1e-6);
  float a = ang(dv);
  vec3 stem = mix(mix(cA, cP, 0.22), vec3(0.62, 0.10, 0.12), 0.35);
  vec3 stemInk = night > 0.5 ? stem * 0.015 : vec3(0.050, 0.030, 0.045);
  for (int ring = 0; ring < 2; ring++) {
    float fr = float(ring);
    float Rk = rShock * (ring == 0 ? 0.92 : 0.60);
    float fade = sat(rP * 1.2) * smoothstep(0.05, 0.16, Rk) * (1.0 - smoothstep(1.95, 2.65, Rk));
    if (fade <= 0.01 || abs(r - Rk) > 0.09) continue;
    float nb = ring == 0 ? 14.0 : 10.0;
    float dirS = (ring == 0 ? 1.0 : -1.0) * (mod(floor(rSeed), 2.0) < 0.5 ? 1.0 : -1.0);
    float spin = dirS * (0.65 + 0.25 * fr) * uRift.z + rSeed * (0.53 + 0.31 * fr);
    float da = TAU / nb;
    float j = floor((a - spin) / da + 0.5);
    int ni = int(nb);
    int jWrap = ((int(j) % ni) + ni) % ni;
    vec3 bh = h3(ivec3(jWrap + 128, ring + int(floor(rSeed)), 631));
    float ab = j * da + spin;
    vec2 bc = riftP + (Rk + (bh.x - 0.5) * 0.028) * vec2(cos(ab), sin(ab));
    float br = max((0.018 + 0.018 * bh.y) * fade, 1e-3);
    vec2 b = p - bc;
    float bd = length(b) - br;
    col *= 1.0 - (night > 0.5 ? 0.55 : 0.36) * fade * (1.0 - smoothstep(-0.006, 0.020, length(b - vec2(0.012, -0.016)) - br));
    float bm = fillAA(bd, px);
    if (bm > 0.0) {
      vec2 n = b / br;
      float rr = min(dot(n, n), 1.0);
      float nz = sqrt(1.0 - rr);
      float pick = fract(bh.z * 5.0 + bh.x * 3.0);
      vec3 tint = pick < 0.34 ? mix(cA, vec3(0.96, 0.46, 0.12), 0.45)
                : pick < 0.67 ? mix(cS, vec3(0.10, 0.62, 0.66), 0.55)
                : mix(cP, vec3(0.86, 0.16, 0.34), 0.50);
      vec3 nacre = 0.5 + 0.5 * cos(TAU * (vec3(0.02, 0.35, 0.68) + 0.55 * nz + 0.18 * n.y + bh.x));
      tint = mix(tint, nacre * maxc(tint), 0.32 * (1.0 - nz) + 0.22);
      float through = exp(-2.6 * dot(n - vec2(0.30, -0.38), n - vec2(0.30, -0.38)));
      float body = 0.34 + 0.40 * nz + 0.52 * through;
      vec3 bcCol = night > 0.5
        ? tint * tint * body * 0.42 + tint * through * 0.48
        : tint * body + mix(tint, vec3(0.90, 0.86, 0.76), 0.45) * 0.18;
      float npx = px / br;
      float spec = fillAA(length((n - vec2(-0.34, 0.38)) * vec2(1.0, 1.25)) - 0.17, max(npx, 0.10));
      float bounce = exp(-30.0 * (length(n) - 0.78) * (length(n) - 0.78)) * sat(0.7 * n.x - 0.7 * n.y);
      vec3 white = night > 0.5 ? vec3(0.95, 0.92, 0.86) : vec3(0.80, 0.79, 0.75);
      bcCol += tint * bounce * (night > 0.5 ? 0.42 : 0.24);
      bcCol = mix(bcCol, white, spec * 0.94);
      bcCol = mix(bcCol, stemInk, lineAA(bd, max(0.0022 * inkW, 0.80 * px), px) * 0.92);
      col = mix(col, bcCol, bm);
    }
  }
}

void main(){
  roles();
  float T = 0.47 * uTime + uPanini.z;
  vec4 hit = pulse();
  vec4 au = audio();
  vec4 iA = instA();
  vec4 iB = instB();
  float iKick = iA.x, iBass = iA.y, iMel = iA.w;
  float iChord = iB.y, iPoly = iB.w;
  float iPitch = (clamp(uInstB.z, 0.0, 1.0) - 0.45) * sat((iMel + iChord + iPoly) * 1.35);
  vec2 p = card(screenPlane(uv), 0.0);
  float px = max(0.5 * (length(dFdx(p)) + length(dFdy(p))), 1e-4);

  int lead = clamp(int(floor(uVar0.x + 0.5)), 0, 9);
  float fs = float(lead);
  float leafScale = clamp(uVar0.y * (0.85 + 0.35 * uDensity), 0.55, 1.55);
  float veinDens = sat(uVar0.z);
  float beadDens = sat(uVar0.w);
  float sway = clamp(uVar1.x * (0.5 + 0.8 * uFlow), 0.0, 1.4);
  float inkW = clamp(uVar1.y, 0.55, 1.65);
  float night = sat(uVar1.z);
  float wash = sat(uVar1.w);

  float ptrAmt = hoverAmount();
  vec2 ptrP = vec2(0.0), ptrV = vec2(0.0);
  if (ptrAmt > 0.0) {
    ptrP = card(screenPlane(uPointer.xy), 0.0);
    ptrV = clamp(uPointerVel.xy, -1.0, 1.0);
  }

  float rP = riftAmount();
  vec2 riftP = vec2(0.0);
  float rShock = 0.0, rTear = 0.0, rSeed = uRiftMeta.x;
  float rDistPx = 1e3, rSapSurge = 0.0;
  if (rP > 0.0) {
    riftP = card(screenPlane(uRift.xy), 0.0);
    rShock = uRiftMeta.z;
    rTear = clamp(uRiftMeta.w, 0.0, 1.25);
    vec2 drP = p - riftP;
    rDistPx = sqrt(dot(drP, drP) + 1e-5);
    float sDel = rDistPx - rShock;
    float sapRing = exp(-12.0 * sDel * sDel);
    float sapCore = exp(-2.2 * rDistPx * rDistPx) * sat(rTear);
    float sapWake = (1.0 - smoothstep(rShock - 0.08, rShock + 0.14, rDistPx))
                  * smoothstep(rShock - 0.95, rShock - 0.15, rDistPx);
    rSapSurge = sat((sapRing + 0.85 * sapCore + 0.55 * sapWake) * sat(rP * 1.2));
  }

  // Habit: 0 drifting tapestry, 1 rising growth, 2 pond turning around its centre
  int habit = (lead == 2 || lead == 3 || lead == 5 || lead == 7) ? 1 : (lead == 4 || lead == 8) ? 2 : 0;
  int guest = lead == 0 ? 8 : lead == 1 ? 5 : lead == 2 ? 9 : lead == 3 ? 0 : lead == 4 ? 5
            : lead == 5 ? 2 : lead == 6 ? 9 : lead == 7 ? 5 : lead == 8 ? 0 : 4;
  float spread = lead == 7 ? 0.40 : habit == 1 ? 0.95 : PI;

  // Ground: a mottled wash on aged cotton, or deep velvet with a trace of colour
  float m1 = vnoise(p * 1.5 + fs * 3.1 + vec2(0.0, 0.03 * T), 641);
  float m2 = vnoise(p * 4.1 - fs * 1.7, 643);
  float m3 = vnoise(p * 13.0 + 5.0, 647);
  float mott = 0.55 * m1 + 0.30 * m2 + 0.15 * m3;
  float corner = smoothstep(0.55, 2.05, length(p));
  float grain = h3(ivec3(ivec2(floor(uv * uSize)), 691)).x - 0.5;
  vec3 col;
  if (night < 0.5) {
    vec3 tideA = mix(cV, cS, 0.30), tideB = mix(cV, mix(cP, cA, 0.35), 0.26);
    col = mix(cV, tideA, smoothstep(0.42, 0.72, mott));
    col = mix(col, tideB, smoothstep(0.52, 0.80, 1.0 - m1) * 0.85);
    if (rSapSurge > 0.0) col = mix(col, mix(cV, cA, 0.32), 0.34 * rSapSurge);
    // Drying edge where one wash stopped
    col *= 1.0 - 0.10 * wash * (1.0 - smoothstep(0.0, 0.035, abs(mott - 0.52)));
    float linen = vnoise(p * vec2(95.0, 20.0), 653) + vnoise(p * vec2(19.0, 97.0), 659) - 1.0;
    col *= 1.0 + 0.050 * linen + 0.05 * (m3 - 0.5);
    col *= mix(vec3(1.0), vec3(0.80, 0.74, 0.66), corner);
  } else {
    vec3 haze = mix(cP, cS, smoothstep(0.30, 0.70, m1));
    col = cV * (0.55 + 0.75 * mott);
    col += haze * haze * 0.055 * smoothstep(0.34, 0.80, mott) * (1.0 - 0.75 * corner) * (1.0 + 0.45 * au.x + 0.52 * iBass + 0.34 * iChord);
    if (rSapSurge > 0.0) col += jewel(mix(cA, cS, 0.45), 1.25) * (0.12 * rSapSurge);
    col *= (1.0 - 0.55 * corner) * (1.0 + 0.10 * (m3 - 0.5));
  }

  vec2 L = vec2(-0.55, 0.835);
  float tilt = lead == 7 ? 0.10 : 0.80 * sin(2.4 * fs + 0.6);
  mat2 tiltM = rot(tilt);
  float rPolarity = mod(floor(rSeed), 2.0) < 0.5 ? 1.0 : -1.0;

  // Layer 0 is a misty silhouette in the ground, 1 to 3 are painted leaves from far to near
  for (int layer = 0; layer < 4; layer++) {
    float fl = float(layer);
    float dir = (layer & 1) == 0 ? 1.0 : -1.0;
    float depth = (layer == 0 ? 0.92 : layer == 1 ? 1.62 : layer == 2 ? 1.16 : 0.84) / leafScale;

    if (layer == 3) {
      vec2 q = tiltM * p;
      vec3 qPtr = vec3(tiltM * ptrP, ptrAmt);
      vec4 qRift = vec4(tiltM * riftP, rP, rShock);
      vines(q, 0.0, T, sway, beadDens, px, inkW, night, qPtr, (tiltM * ptrV).x, qRift, rTear, hit, au, col);
    }

    vec2 pLayer = p;
    float cycSign = dir * rPolarity;
    if (rP > 0.0) {
      float sDelL = rDistPx - rShock;
      float ringW = exp(-9.0 * sDelL * sDelL);
      float eyeW = exp(-2.0 * rDistPx * rDistPx);
      float cycAng = cycSign * sat(rP * 1.15) * ((0.58 + 0.18 * fl) * sat(rTear) * eyeW + (0.46 + 0.12 * fl) * ringW);
      pLayer = riftP + rot(cycAng) * (p - riftP);
    }

    vec2 scroll = habit == 1 ? vec2(0.05 * sin(0.2 * T + fl), -(0.035 + 0.018 * fl) * T)
                : habit == 2 ? vec2(0.37 * fl, 0.21 * fl)
                : vec2(0.030 * T * dir, -(0.022 + 0.012 * fl) * T);
    scroll += vec2(3.7, 1.9) * fl;
    float turn = habit == 2 ? 0.045 * T * dir : 0.0;
    mat2 turnM = rot(turn);
    vec2 lp = turnM * pLayer * depth + scroll;
    vec2 lit2 = turnM * L;
    vec2 pCell = turnM * ptrP * depth + scroll;
    vec2 rCell = turnM * riftP * depth + scroll;
    vec2 vCell = turnM * ptrV;
    ivec2 cell = ivec2(floor(lp));

    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        ivec2 id = cell + ivec2(i, j);
        vec3 h = h3(ivec3(id, 677 + layer * 37));
        if (h.x < (layer == 3 ? 0.36 : layer == 0 ? 0.30 : 0.13)) continue;
        vec2 c = vec2(id) + 0.22 + 0.56 * vec2(fract(h.x * 13.0), h.y);
        c += (0.05 + 0.035 * sway) * vec2(sin(0.55 * T + h.z * TAU), cos(0.47 * T + h.x * TAU));
        // Per-depth-plane musical choreography: back = bassline, mid = chords, front = melody
        if (layer <= 1) {
          c += 0.072 * iBass * vec2(sin(uInstPhase.x * 0.65 + h.z * TAU), cos(uInstPhase.x * 0.52 + h.x * TAU));
        } else if (layer == 2) {
          c += 0.062 * iChord * vec2(sin(uInstPhase.z * 0.58 + h.z * TAU), cos(uInstPhase.z * 0.48 + h.x * TAU));
        } else {
          c += 0.056 * iMel * vec2(sin(uInstPhase.y * 0.78 + h.z * TAU), cos(uInstPhase.y * 0.62 + h.x * TAU));
        }

        // Leaves part around the cursor, lean along with its movement and rustle
        float lean = 0.0;
        if (ptrAmt > 0.0) {
          vec2 dp = c - pCell;
          float d2 = dot(dp, dp);
          float push = exp(-1.7 * d2) * ptrAmt;
          c += dp / sqrt(d2 + 0.05) * (0.15 * push) + vCell * (0.05 * push);
          lean = push * (0.34 * dp.x / sqrt(d2 + 0.05) + 0.07 * sin(5.0 * T + h.z * TAU));
        }

        float riftScaleLeaf = 1.0;
        if (rP > 0.0) {
          vec2 dpR = c - rCell;
          vec2 drC = dpR / depth;
          float dC = sqrt(dot(drC, drC) + 0.02);
          float sDelC = dC - rShock;
          float ringPush = exp(-8.5 * sDelC * sDelC) * sat(rP * 1.15);
          float eyePush = exp(-2.6 * dC * dC) * sat(rTear);
          vec2 pushDir = dpR * inversesqrt(dot(dpR, dpR) + 0.04);
          vec2 tanC = vec2(-pushDir.y, pushDir.x) * cycSign;
          c += (pushDir * (0.20 * eyePush + 0.14 * ringPush) + tanC * (0.10 * ringPush)) * min(depth, 1.35);
          // Clamp strictly within 3x3 cell search headroom so no leaf ever clips at cell boundaries!
          c = clamp(c, vec2(id) + vec2(0.05), vec2(id) + vec2(0.95));
          lean += cycSign * (0.65 * eyePush + 0.55 * ringPush) + 0.14 * sat(rP) * sin(6.0 * uRift.z + h.z * TAU) * (eyePush + ringPush);
          if (layer >= 2) {
            riftScaleLeaf = 1.0 - (layer == 3 ? 0.30 : 0.16) * eyePush * sat(rP);
          }
        }

        float pick = fract(h.z * 7.3 + h.y * 3.1);
        int sp = (layer < 3 && pick > 0.70) ? guest : lead;
        float layerBreath = layer <= 1 ? (0.055 * iBass * sin(uInstPhase.x * 0.72 + h.y * TAU) + 0.020 * iKick)
                          : layer == 2 ? (0.065 * iChord * sin(uInstPhase.z * 0.65 + h.y * TAU) + 0.030 * iPoly)
                          : (0.048 * iMel * sin(uInstPhase.y * 0.85 + h.z * TAU) + 0.036 * iPitch);
        float rad = (0.42 + 0.20 * fract(h.z * 5.7)) * (1.0 + 0.020 * au.x + layerBreath) * riftScaleLeaf;
        if (sp == 5 || sp == 7 || sp == 9) rad *= 1.10;
        vec2 off = lp - c;
        if (dot(off, off) > 2.1 * rad * rad) continue;

        float layerAng = layer <= 1 ? 0.14 * iBass * sin(uInstPhase.x * 0.58 + h.x * TAU)
                       : layer == 2 ? 0.12 * iChord * sin(uInstPhase.z * 0.52 + h.x * TAU)
                       : 0.15 * iMel * sin(uInstPhase.y * 0.68 + h.x * TAU) + 0.08 * iPitch;
        float angle = (h.y * 2.0 - 1.0) * spread + (0.07 + 0.07 * sway) * sin(0.42 * T + h.x * TAU) + lean + layerAng;
        vec2 d = rot(-angle) * off / rad;
        d.x += 0.045 * sin(2.6 * d.y + 0.8 * T + h.z * TAU);
        float seed = fract(h.z + 0.31 * fl);
        float s, cw, rho;
        float sd = leafForm(d, sp, seed, T, s, cw, rho);
        float pxl = px * depth / rad;

        if (layer == 0) {
          float g = 1.0 - smoothstep(-0.10, 0.12, sd);
          vec3 mist = night < 0.5 ? mix(cV, mix(cS, cP, h.y), 0.42) * 0.86 : mix(cP * cP, cS * cS, h.y) * 0.022 + cV * 0.5;
          col = mix(col, mist, g * (night < 0.5 ? 0.42 : 0.60));
          continue;
        }

        // Soft shadow on everything underneath, displaced away from the light
        float along = dot(off / max(length(off), 1e-3), lit2);
        float cast01 = 1.0 - smoothstep(-0.03, 0.17, sd + 0.085 * along);
        float shadow = cast01 * (night < 0.5 ? 0.52 : 0.72);
        col *= mix(vec3(1.0), night < 0.5 ? vec3(0.42, 0.40, 0.50) : vec3(0.10), shadow);

        float mask = fillAA(sd, pxl);
        if (mask > 0.0) {
          vec3 leaf = paintLeaf(d, sp, sd, s, cw, rho, seed, pxl, along, veinDens, inkW, wash, night, hit, au, fl, iA, iB, iPitch, rSapSurge, uRift.z);
          if (night < 0.5) leaf = mix(leaf, cV * 0.92, layer == 1 ? 0.36 : layer == 2 ? 0.12 : 0.0);
          else leaf *= layer == 1 ? 0.42 : layer == 2 ? 0.74 : 1.0;
          col = mix(col, leaf, mask);
        }
      }
    }
  }

  // A second set of vines in front of the canopy, crossing the first
  mat2 frontM = rot(tilt * -0.55 + (lead == 7 ? 0.0 : 0.18));
  vines(frontM * p, 3.0, T, sway, beadDens * 0.92, px, inkW, night, vec3(frontM * ptrP, ptrAmt), (frontM * ptrV).x, vec4(frontM * riftP, rP, rShock), rTear, hit, au, col);
  if (rP > 0.0) {
    riftSpores(p, riftP, rP, rShock, rSeed, px, inkW, night, col);
  }

  if (night < 0.5) {
    col *= (1.0 + 0.030 * grain) * (0.95 + 0.08 * uLight) * (1.0 - 0.10 * corner);
    color = vec4(press(col), 1.0);
  } else {
    col *= (1.0 + 0.050 * grain) * (0.88 + 0.36 * uLight + 0.10 * hit.w) * (1.0 - 0.38 * corner);
    color = vec4(velvet(col), 1.0);
  }
}
`;

export const WORLDS = [
  {
    id: 'neon-unfold',
    name: 'Neon Unfold',
    short: 'Unfold',
    renderer: 'glsl',
    source: { handle: '@lammetje_nl', url: 'https://x.com/lammetje_nl/status/2135453045982953910' },
    defaultWarp: 4,
    macroBias: [0.58, 0.46, 0.62, 0.68],
    paletteAffinity: { 'dichroic-prism': 0.95, 'abyssal-cyan': 0.85, 'obsidian-gold': 0.55 },
    // p0 silhouette  p1 density  p2 hatchFreq  p3 tremor  p4 unfold  p5 windows  p6 paperInvert  p7 prism
    variations: [
      V(0, 'ultraviolet-cluster', 'Ultraviolet Cluster', 'A round blossom bud of magenta, violet and electric cyan pods in plum void',
        [0, 4.8, 9.0, 0.72, 0.72, 0.70, 0.0, 0.18], [0.016, 0.004, 0.024], [0.84, 0.16, 0.92], [0.08, 0.72, 0.94], [0.98, 0.86, 0.96]),
      V(1, 'cobalt-lanterns', 'Cobalt Lanterns', 'A crescent moon of nested ice-blue lanterns over deep midnight',
        [1, 5.6, 10.0, 0.55, 0.70, 0.95, 0.0, 0.08], [0.004, 0.008, 0.024], [0.10, 0.36, 0.98], [0.30, 0.80, 0.98], [0.94, 0.92, 0.86]),
      V(2, 'amber-circuit', 'Amber Circuit', 'A comet of copper and vermilion cells unfolding along its burning tail',
        [2, 5.4, 10.0, 0.62, 0.84, 0.65, 0.0, 0.05], [0.014, 0.005, 0.005], [0.90, 0.12, 0.20], [0.98, 0.46, 0.08], [1.0, 0.84, 0.50]),
      V(3, 'emerald-hive', 'Emerald Hive', 'A honeycomb spire of jade and mint, lighting up tier by tier',
        [3, 5.8, 8.5, 0.60, 0.88, 0.80, 0.0, 0.10], [0.003, 0.014, 0.011], [0.04, 0.72, 0.52], [0.44, 0.92, 0.28], [0.90, 1.0, 0.78]),
      V(4, 'coral-reef-pods', 'Coral Reef Pods', 'A sea fan of rose and turquoise ribbons opening through indigo water',
        [4, 4.4, 9.5, 0.80, 0.86, 0.60, 0.0, 0.14], [0.006, 0.006, 0.024], [0.98, 0.26, 0.38], [0.06, 0.78, 0.74], [1.0, 0.82, 0.68]),
      V(5, 'cathedral-lattice', 'Cathedral Lattice', 'A crystal cathedral of sapphire diamonds between two gilded chapels',
        [5, 6.0, 11.0, 0.42, 0.66, 0.85, 0.0, 0.06], [0.005, 0.006, 0.018], [0.16, 0.32, 0.96], [0.96, 0.58, 0.14], [1.0, 0.92, 0.74]),
      V(6, 'solaris-bloom', 'Solaris Bloom', 'A supernova with eleven rays of gilded cells streaming from an open heart',
        [6, 4.8, 8.0, 0.60, 0.94, 0.75, 0.0, 0.20], [0.014, 0.004, 0.012], [0.86, 0.14, 0.58], [0.98, 0.56, 0.10], [1.0, 0.92, 0.66]),
      V(7, 'nautilus-wire', 'Nautilus Wire', 'A spiralling nautilus whose hatched chambers stream along one endless wall',
        [7, 5.0, 10.5, 0.52, 0.76, 0.72, 0.0, 0.14], [0.004, 0.011, 0.021], [0.42, 0.26, 0.96], [0.06, 0.82, 0.86], [0.92, 0.96, 0.98]),
      V(8, 'prism-drift', 'Prism Drift', 'Two living cells pulling apart in full spectral colour',
        [8, 5.0, 9.0, 0.70, 0.90, 0.82, 0.0, 0.92], [0.007, 0.005, 0.016], [0.12, 0.78, 0.96], [0.94, 0.16, 0.68], [1.0, 0.88, 0.52]),
      V(9, 'ink-on-cream', 'Ink on Cream', 'A trefoil lotus drawn with fine-liner and thin watercolour on warm rag paper',
        [9, 5.2, 10.0, 0.76, 0.70, 0.65, 1.0, 0.0], [0.76, 0.72, 0.63], [0.10, 0.15, 0.40], [0.54, 0.13, 0.22], [0.06, 0.05, 0.08]),
    ],
    fragmentSource: NEON_UNFOLD,
  },
  {
    id: 'veined-canopy',
    name: 'Veined Canopy',
    short: 'Canopy',
    renderer: 'glsl',
    source: { handle: '@thepropgallery', url: 'https://x.com/thepropgallery/status/2135425023058084232' },
    defaultWarp: 0,
    macroBias: [0.64, 0.48, 0.60, 0.64],
    paletteAffinity: { 'nocturnal-flora': 0.95, 'rothko-ochre': 0.7, 'dichroic-prism': 0.65 },
    // p0 species  p1 leafScale  p2 veinDens  p3 beadDens  p4 vineFlow  p5 inkW  p6 night  p7 wash
    variations: [
      V(0, 'nasturtium-bloom', 'Nasturtium Bloom', 'Sage, peach and violet nasturtium shields on aged cotton, woven with crimson vines',
        [0, 1.05, 0.82, 0.85, 0.82, 1.05, 0.0, 0.85], [0.68, 0.62, 0.50], [0.42, 0.54, 0.30], [0.50, 0.32, 0.56], [0.84, 0.36, 0.22]),
      V(1, 'nocturnal-conservatory', 'Nocturnal Conservatory', 'Ruffled begonia palms at midnight with cyan and gold venation',
        [1, 1.02, 0.92, 0.90, 0.78, 0.95, 1.0, 0.90], [0.007, 0.008, 0.020], [0.08, 0.66, 0.62], [0.50, 0.16, 0.80], [0.98, 0.70, 0.22]),
      V(2, 'emerald-ginkgo', 'Emerald Ginkgo', 'Ribbed jade and chartreuse ginkgo fans rising through morning mist',
        [2, 1.10, 0.78, 0.70, 0.92, 1.00, 0.0, 0.80], [0.66, 0.69, 0.55], [0.14, 0.46, 0.28], [0.56, 0.60, 0.16], [0.80, 0.42, 0.12]),
      V(3, 'crimson-arteria', 'Crimson Arteria', 'Heart-shaped cyclamen in ruby and violet along vermilion stems',
        [3, 0.98, 0.88, 0.95, 0.95, 1.15, 0.0, 0.92], [0.64, 0.53, 0.47], [0.68, 0.16, 0.20], [0.36, 0.20, 0.54], [0.84, 0.46, 0.16]),
      V(4, 'stained-tiffany', 'Stained Tiffany', 'Cleft monstera in leaded glass, glowing emerald, sapphire and amber',
        [4, 1.06, 0.95, 0.80, 0.68, 1.35, 1.0, 0.85], [0.004, 0.007, 0.015], [0.10, 0.46, 0.88], [0.08, 0.70, 0.36], [0.98, 0.56, 0.12]),
      V(5, 'porcelain-herbarium', 'Porcelain Herbarium', 'Pressed fern fronds and ginkgo in fine ink on pale museum rag',
        [5, 1.15, 0.90, 0.55, 0.58, 0.88, 0.0, 0.60], [0.76, 0.73, 0.65], [0.26, 0.42, 0.32], [0.50, 0.44, 0.24], [0.66, 0.27, 0.20]),
      V(6, 'autumn-maple', 'Autumn Maple', 'Burnt ochre, ruby and antique gold maple leaves with amber pearls',
        [6, 1.06, 0.84, 0.88, 0.86, 1.08, 0.0, 0.88], [0.70, 0.60, 0.44], [0.74, 0.26, 0.09], [0.76, 0.51, 0.10], [0.58, 0.09, 0.13]),
      V(7, 'abyssal-kelp', 'Abyssal Kelp', 'Long sapphire kelp ribbons swaying among drifting luminous pearls',
        [7, 0.98, 0.86, 1.0, 0.88, 0.90, 1.0, 0.85], [0.003, 0.010, 0.024], [0.06, 0.36, 0.82], [0.08, 0.72, 0.62], [0.76, 0.92, 0.96]),
      V(8, 'orchid-glass', 'Orchid Glass', 'Notched lily pads in rose, magenta and turquoise turning over dark water',
        [8, 1.04, 0.88, 0.82, 0.72, 1.00, 1.0, 0.92], [0.012, 0.004, 0.020], [0.90, 0.18, 0.48], [0.10, 0.74, 0.72], [0.98, 0.78, 0.36]),
      V(9, 'golden-banyan', 'Golden Banyan', 'Obsidian banyan blades etched with gilt venation and scarlet pearls',
        [9, 1.02, 0.96, 0.92, 0.75, 1.12, 1.0, 0.88], [0.009, 0.006, 0.005], [0.86, 0.56, 0.14], [0.24, 0.42, 0.24], [0.98, 0.34, 0.14]),
    ],
    fragmentSource: VEINED_CANOPY,
  },
];
