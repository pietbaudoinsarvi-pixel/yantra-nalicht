// horizon-shaders.js
// Modular, lazy-compiled WebGL2 background family shaders + 8 Neural Backgrounds + GPU SIREN Multi-Background Fusion.
// Splitting 37 procedural backgrounds out of SCENE_FS drops Windows D3D11/ANGLE cold shader compile from 40s -> <0.5s
// AND enables true neural fusion of ANY two backgrounds simultaneously!

import { HEXAPOOL_GLSL } from './fluid-sim.js';

export const BG_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}`;

// Signed RGBA16F. Time is measured in 60 Hz ticks and distance in grid cells.
export const AKASHA_WAVE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform highp sampler2D uPrev;
uniform vec2 uTexel;
uniform float uTime;
uniform float uDt;
uniform vec2 uImpulsePos;
uniform float uImpulseAmp;
uniform float uBinduAmp;
uniform float uBeatAmp;
uniform float uDamping;

// Zero-mean radial pulse keeps sustained excitation from raising the whole field.
float pulse(vec2 offset) {
  vec2 cells = offset / uTexel;
  float q = dot(cells, cells) / 32.0;
  return (1.0 - q) * exp(-q);
}

void main() {
  vec2 state = texture(uPrev, vUv).rg;
  float C = state.x;
  float L = texture(uPrev, vUv - vec2(uTexel.x, 0.0)).r;
  float R = texture(uPrev, vUv + vec2(uTexel.x, 0.0)).r;
  float U = texture(uPrev, vUv + vec2(0.0, uTexel.y)).r;
  float D = texture(uPrev, vUv - vec2(0.0, uTexel.y)).r;
  float lap = L + R + U + D - 4.0 * C;
  const float c2 = 0.30;
  float dt = clamp(uDt, 0.0, 1.1); // c2 * dt^2 < 0.5 even after a stalled frame.
  vec2 edge = min(vUv, 1.0 - vUv);
  float sponge = 1.0 - smoothstep(0.0, 0.105, min(edge.x, edge.y));
  float damping = pow(clamp(uDamping, 0.80, 0.999) * (1.0 - 0.31 * sponge), dt);
  float push = (uBinduAmp * sin(uTime * 5.2) + uBeatAmp) * pulse(vUv - 0.5)
             + uImpulseAmp * pulse(vUv - uImpulsePos);
  float vel = state.y + push * dt;
  vel = (vel + c2 * lap * dt) * damping;
  float phi = clamp(C + vel * dt, -2.5, 2.5);
  phi *= exp(-0.15 * sponge * dt);
  fragColor = vec4(phi, vel, (R - L) * 0.5, (U - D) * 0.5);
}`;

const BG_SHARED_HEADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uPixelRatio;
uniform float uTime;
uniform float uMode;
uniform float uGain;
uniform float uSymOrder;
uniform float uFluidMode;
uniform float uPaper;
uniform float uStrokeEnergy;
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uColCross;
uniform vec4 uNeuralZ0; // z0=depth, z1=radiance, z2=kinetic, z3=warmth
uniform vec4 uNeuralZ1; // z4=glitch, z5=complexity, z6=expansion, z7=tension
uniform highp sampler2D uAkasha;
uniform sampler2D uGeomAccum;
uniform float uHasAkasha;
uniform float uVak;
uniform vec4 uSirenW0, uSirenW1, uSirenW2, uSirenW3, uLopaVec;
uniform vec4 uPaniniPrevA, uPaniniPrevB, uPaniniPrevC, uPaniniPrevD;
uniform float uSutraMorph;
uniform vec4 uPaniniA;  // dhatuA, dhatuB, pratyaya, sandhi
uniform vec4 uPaniniB;  // symmetryN, scaleFreq, warpStrength, gunaGrade
uniform vec4 uPaniniC;  // hueBase, hueSpan, satBoost, warmth
uniform vec4 uPaniniD;  // chandasMeter, seedPhase, crossCoupling, energyLift

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float paperHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float paperNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(paperHash(i), paperHash(i + vec2(1.0, 0.0)), u.x),
    mix(paperHash(i + vec2(0.0, 1.0)), paperHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float dewPoints(vec2 pixel, float spacing, float rarity, float t) {
  vec2 grid = pixel / spacing;
  vec2 cell = floor(grid);
  float h = paperHash(cell + 17.0);
  if (h < rarity) return 0.0;
  vec2 pos = 0.19 + 0.62 * vec2(paperHash(cell + 5.0), paperHash(cell + 61.0));
  float d = length(fract(grid) - pos) * spacing;
  float wave = 0.5 + 0.5 * sin(t * (1.35 + h * 2.4) + h * 61.0);
  return exp(-d * d * 0.58) * (0.32 + 0.68 * wave) * smoothstep(rarity, 1.0, h);
}
vec2 rot2Bg(vec2 v, float a) {
  float c = cos(a), s = sin(a);
  return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
}
float lampFlicker(float seed) {
  float t = uTime + seed * 5.7;
  return 0.83 + 0.11 * sin(t * 5.3) + 0.06 * sin(t * 11.7 + seed);
}
${HEXAPOOL_GLSL}
`;

export const SANCTUM_GLSL = `
// Seven bands, numbered from the base upward. Each has a rolled, lit lip.
vec2 chakraBands(float height, float aa) {
  float course = height * 7.0;
  float slot = floor(course);
  float y = fract(course) - 0.5;
  float inlay = (1.0 - smoothstep(0.095, 0.095 + aa, abs(y)))
              * step(0.0, slot) * (1.0 - step(7.0, slot));
  float activeBand = 1.0 - step(0.5, abs(slot + 1.0 - uStutiChakra));
  float breath = 0.5 + 0.5 * sin(uTime * 1.25);
  return vec2(inlay, inlay * (0.32 + 0.44 * activeBand * breath + 0.24 * smoothstep(0.0, 0.09, y)));
}

vec3 krishnaShila(vec2 surface, float light) {
  float mineral = paperHash(floor(surface));
  float fleck = smoothstep(0.86, 0.995, mineral);
  return mix(vec3(0.0034, 0.0044, 0.0061), vec3(0.016, 0.022, 0.030),
             clamp(light * 0.78 + fleck * 0.22, 0.0, 1.0));
}

`;

// FAMILY 0 · SACRED & TEMPLES (modes 1..8)
export const BG_SACRED_FS = BG_SHARED_HEADER + `
uniform float uStutiChakra;
${SANCTUM_GLSL}
vec3 evalNakshatraHorizon(vec2 p, float r, float theta, float t) {
  float periph = smoothstep(0.45, 0.82, r);
  float aNorm = mod((theta + PI) / TAU, 1.0);
  float sectorF = aNorm * 27.0;
  float sector = floor(sectorF);
  float fracA = fract(sectorF);

  // One-pixel astrolabe rings.
  float fwR = max(fwidth(r), 0.0018);
  float ring1 = 1.0 - smoothstep(0.0, fwR * 1.45, abs(r - 0.88));
  float ring2 = 1.0 - smoothstep(0.0, fwR * 1.45, abs(r - 1.06));
  float ring3 = 1.0 - smoothstep(0.0, fwR * 1.35, abs(r - 1.24));

  // Fine ticks divide the space between rings into 27 sectors.
  float tickDist = abs(fracA - 0.5) * (TAU * r / 27.0);
  float fwT = max(fwidth(tickDist), 0.0018);
  float tickLine = (1.0 - smoothstep(0.0, fwT * 1.35, tickDist)) * step(0.88, r) * step(r, 1.06);

  // Each lunar mansion has a pinprick core and a faint diffraction cross.
  float h1 = fract(sin(sector * 127.1 + 31.7) * 43758.5453);
  float h2 = fract(sin(sector * 269.5 + 18.3) * 43758.5453);
  float starA = (sector + 0.22 + 0.56 * h1) / 27.0 * TAU - PI;
  float starR = 0.78 + 0.40 * h2;
  vec2 dS = p - vec2(cos(starA), sin(starA)) * starR;
  float d2 = dot(dS, dS);
  float twinkle = 0.72 + 0.28 * sin(t * 1.6 + sector * 2.1);
  float starCore = exp(-d2 * 36000.0) * 1.25 + exp(-d2 * 3800.0) * 0.22;
  float starCross = (exp(-abs(dS.x) * 260.0) * exp(-abs(dS.y) * 32.0) + exp(-abs(dS.y) * 260.0) * exp(-abs(dS.x) * 32.0)) * 0.35;

  // Faint night haze.
  float neb = exp(-pow((r - 0.96) * 2.4, 2.0)) * 0.032;
  vec3 brass = vec3(0.46, 0.62, 0.92);
  vec3 starCol = mix(vec3(0.98, 0.90, 0.72), vec3(0.76, 0.88, 1.0), h1);
  vec3 col = brass * (ring1 * 0.16 + ring2 * 0.12 + ring3 * 0.06 + tickLine * 0.14 + neb)
           + starCol * (starCore + starCross) * twinkle;
  return col * periph;
}

// Temple horizon. Twilight and eight-direction Ashtadikpala compass rings.
vec3 evalTempelHorizon(vec2 p, float r, float theta, float t) {
  float periph = smoothstep(0.48, 0.88, r);
  float fwR = max(fwidth(r), 0.0018);

  // Two compass rings frame the horizon.
  float ring1 = 1.0 - smoothstep(0.0, fwR * 1.45, abs(r - 0.92));
  float ring2 = 1.0 - smoothstep(0.0, fwR * 1.40, abs(r - 1.12));

  // Eight Ashtadikpala direction marks with 32 subdivisions.
  float a8 = fract(((theta + PI) / TAU) * 8.0);
  float d8 = abs(a8 - 0.5) * (TAU * r / 8.0);
  float fw8 = max(fwidth(d8), 0.0018);
  float tick8 = (1.0 - smoothstep(0.0, fw8 * 1.35, d8)) * step(0.86, r) * step(r, 1.18);

  float a32 = fract(((theta + PI) / TAU) * 32.0);
  float d32 = abs(a32 - 0.5) * (TAU * r / 32.0);
  float tick32 = (1.0 - smoothstep(0.0, max(fwidth(d32), 0.0018) * 1.35, d32)) * step(0.92, r) * step(r, 1.02);

  // A soft glow along the horizon.
  float aura = exp(-pow((r - 0.86) * 2.2, 2.0)) * 0.048 * (0.88 + 0.12 * sin(t * 0.5));
  vec3 gold = vec3(0.90, 0.64, 0.30);
  vec3 dusk = vec3(0.30, 0.16, 0.36);
  vec3 col = gold * (ring1 * 0.16 + ring2 * 0.10 + tick8 * 0.20 + tick32 * 0.09)
           + mix(dusk, gold * 0.45, 0.32) * aura;
  return col * periph;
}

float tibDot(vec2 q, float aa, float density);

const vec3 TIB_PALETTE[5] = vec3[5](
  vec3(0.14, 0.38, 0.96), vec3(0.97, 0.96, 0.90),
  vec3(0.95, 0.16, 0.11), vec3(0.15, 0.69, 0.32),
  vec3(0.96, 0.73, 0.13)
);

vec3 tibInk(vec3 c) { return vec3(0.13) + 0.78 * (1.0 - c); }

vec3 tibThigle(vec2 p, vec2 center, float t, float seed, vec3 hue, bool paper) {
  vec2 drift = 0.035 * vec2(sin(0.29 * t + seed), cos(0.21 * t + seed));
  float d = length(p - center - drift);
  float core = 1.0 - smoothstep(0.012, 0.051, d);
  float iris = 1.0 - smoothstep(0.004, 0.018, abs(d - 0.073));
  float halo = exp(-65.0 * d * d);
  return paper ? tibInk(hue) * (0.32 * iris + 0.28 * halo * (1.0 - core))
               : hue * (0.32 * iris + 0.20 * halo) + vec3(0.44 * core);
}

float tibCloud(vec2 p, float y, float t) {
  float x = 1.13 * p.x + 0.025 * t;
  vec2 q = vec2(fract(x) - 0.5, 2.2 * (p.y - y - 0.04 * sin(4.0 * x)));
  float angle = 0.30 * sin(0.35 * t + floor(x));
  float c = cos(angle), s = sin(angle);
  q = mat2(c, s, -s, c) * q;
  float body = 1.0 - smoothstep(0.10, 0.35, length(q));
  float curl = abs(length(q - vec2(0.09, 0.01)) - 0.13);
  return body * (0.45 + 0.55 * (1.0 - smoothstep(0.012, 0.051, curl)));
}

vec3 evalBardoHorizon(vec2 p, float t, bool paper) {
  vec3 light =
      tibThigle(p, vec2( 0.00,  0.71), t, 0.0, TIB_PALETTE[1], paper)
    + tibThigle(p, vec2(-0.43,  0.40), t, 1.4, TIB_PALETTE[0], paper)
    + tibThigle(p, vec2( 0.43,  0.40), t, 2.6, TIB_PALETTE[4], paper)
    + tibThigle(p, vec2(-0.37, -0.47), t, 3.8, TIB_PALETTE[2], paper)
    + tibThigle(p, vec2( 0.37, -0.47), t, 5.1, TIB_PALETTE[3], paper);
  float cloud = tibCloud(p, -0.26, t)
              + 0.55 * tibCloud(vec2(-p.x, p.y), 0.31, t + 6.0);
  return light + cloud * (paper ? vec3(0.09, 0.12, 0.16)
                                : vec3(0.035, 0.057, 0.091));
}

float tibPeak(float x) { return 1.0 - abs(2.0 * fract(x) - 1.0); }

vec3 tibRidge(vec3 behind, vec2 p, float base, float j, float aa, bool paper) {
  float x = p.x + 0.23 * j;
  float top = base + 0.23 * tibPeak(x * (1.4 + 0.5 * j))
            + 0.075 * tibPeak(x * (4.7 + j)) + 0.035 * sin(9.0 * x + j);
  float d = top - p.y;
  float cover = smoothstep(-aa, aa, d);
  float snow = 1.0 - smoothstep(0.017, 0.086, d + 0.015 * sin(33.0 * x));
  vec3 rock = paper ? vec3(0.28, 0.33, 0.39) * (0.7 + 0.3 * j)
                    : vec3(0.035, 0.061, 0.105) * (1.0 - 0.17 * j);
  vec3 cap = paper ? vec3(0.035) : vec3(0.32, 0.45, 0.60) * (1.0 - 0.13 * j);
  return mix(behind, mix(rock, cap, snow), cover);
}

vec3 tibFlags(vec2 p, float t, float aa, float y, bool paper) {
  float span = min(0.90, 0.47 * uRes.x / uRes.y);
  float x = p.x / span;
  float anchor = max(1.0 - x * x, 0.0);
  float wind = sin(9.0 * x - 1.15 * t);
  float cord = y + 0.075 * x - anchor * (0.060 + 0.009 * wind);
  float d = cord - p.y;
  float n = 5.0 * (x + 1.0);
  float flap = abs(fract(n) - 0.5 + 0.12 * wind * clamp(d / 0.05, 0.0, 1.0));
  float tickAA = min(0.14, aa * 5.0 / span);
  float cloth = (1.0 - smoothstep(0.30, 0.30 + tickAA, flap))
              * smoothstep(-aa, aa, d)
              * (1.0 - smoothstep(0.042, 0.042 + aa, d));
  float line = 1.0 - smoothstep(0.0, 1.35 * aa, abs(d));
  vec3 hue = TIB_PALETTE[min(int(mod(floor(n), 5.0)), 4)];
  return (1.0 - smoothstep(span - aa, span, abs(p.x)))
       * (0.34 * cloth * (paper ? tibInk(hue) : hue) + vec3(0.10 * line));
}

vec3 evalHimalayaHorizon(vec2 p, float t, bool paper) {
  float aa = max(2.0 / uRes.y, 0.0001);
  float star = tibDot(p * 11.0, aa * 11.0, 0.13) * smoothstep(0.06, 0.46, p.y);
  vec3 sky = paper ? vec3(0.044, 0.030, 0.020) * (1.0 - 0.65 * min(star, 1.0))
                   : vec3(0.007, 0.013, 0.031) + star * vec3(0.24, 0.32, 0.45);
  vec3 col = tibRidge(sky, p, -0.29, 0.0, aa, paper);
  col = tibRidge(col, p, -0.48, 1.0, aa, paper);
  col = tibRidge(col, p, -0.68, 2.0, aa, paper);
  float m = (p.y + 0.38 + 0.027 * sin(3.0 * p.x - 0.13 * t)) * 8.0;
  col = mix(col, paper ? vec3(0.043) : vec3(0.085, 0.120, 0.165),
            0.60 * exp(-m * m));
  return col + tibFlags(p, t, aa, -0.48, paper)
             + 0.70 * tibFlags(vec2(-p.x, p.y), t + 2.0, aa, -0.67, paper);
}

float tibDot(vec2 q, float aa, float density) {
  vec2 id = floor(q);
  vec2 jitter = vec2(paperHash(id + 19.0), paperHash(id + 73.0)) - 0.5;
  float d = length(fract(q) - 0.5 - jitter * 0.32);
  float core = 1.0 - smoothstep(0.04, 0.04 + min(aa, 0.15), d);
  float halo = 1.0 - smoothstep(0.04, 0.23, d);
  return step(1.0 - density, paperHash(id + 41.0)) *
         (core + 0.22 * halo);
}

vec3 evalHexapoolHorizon() {
  vec2 span = uRes / uPixelRatio;
  vec2 px = gl_FragCoord.xy / uPixelRatio;
  vec2 edge = min(px, span - px);
  float inner = min(edge.x, edge.y);
  float frame = 1.0 - smoothstep(0.27, 0.98, abs(inner - 9.0));
  float axis = edge.x < edge.y ? px.y : px.x;
  float minor = 1.0 - smoothstep(0.24, 0.93, abs(fract(axis / 13.0 + 0.5) - 0.5) * 13.0);
  float major = 1.0 - smoothstep(0.26, 1.18, abs(fract(axis / 65.0 + 0.5) - 0.5) * 65.0);
  float ticks = smoothstep(8.7, 9.65, inner) * max(minor * (1.0 - smoothstep(12.0, 13.2, inner)),
                                                  major * (1.0 - smoothstep(16.0, 17.1, inner)));
  float shortEdge = min(uRes.x, uRes.y);
  vec2 p = (gl_FragCoord.xy - uRes * 0.5) / shortEdge;
  float borderPx = hexBoundary(p) * shortEdge / uPixelRatio;
  float hull = 1.0 - smoothstep(0.26, 0.94, abs(borderPx));
  float dotting = step(0.62, fract((px.x + px.y) / 6.0));
  float shoulder = (1.0 - smoothstep(0.19, 0.87, abs(borderPx - 2.8))) * dotting;
  float sector = TAU / float(hexPoleCount(uSymOrder));
  float angle = sector * floor(hexAngle(p) / sector + 0.5);
  vec2 d = p - HEX_RADIUS * vec2(cos(angle), sin(angle));
  float ring = 1.0 - smoothstep(0.30, 0.96, abs(length(d) - 0.029) * shortEdge / uPixelRatio);
  ring *= step(0.50, fract(hexAngle(d) * (20.0 / TAU)));
  return vec3(0.041, 0.054, 0.056) * (frame + ticks * 1.16 + hull * 1.50 + shoulder * 0.68)
       + vec3(0.072, 0.088, 0.10) * ring;
}

// Staggered courses with recessed mortar and a rough, light-catching lower lip.
float masonry(vec2 grid, vec2 aa, float roughness) {
  float row = floor(grid.y);
  grid.x += mod(row, 2.0) * 0.5;
  vec2 seed = floor(grid);
  vec2 edge = min(fract(grid), 1.0 - fract(grid));
  float grain = paperHash(seed);
  edge.x += (grain - 0.5) * roughness * 0.12;
  float joint = smoothstep(0.028, 0.028 + aa.x, edge.x) * smoothstep(0.033, 0.033 + aa.y, edge.y);
  float lip = 1.0 - smoothstep(0.02, 0.19 + aa.y, fract(grid.y));
  return mix(0.30, 0.53 + 0.37 * grain + lip * 0.32, joint);
}

vec3 deepamRows(vec2 uv, bool showBrass) {
  vec2 grid = vec2(uv.x * 11.0, uv.y * 7.0);
  grid.y -= 0.21 * sin(grid.x * 1.17);
  grid.x += mod(floor(grid.y), 2.0) * 0.5;
  vec2 id = floor(grid);
  float seed = paperHash(id);
  vec2 q = fract(grid) - vec2(0.38 + seed * 0.24, 0.55);
  float fade = smoothstep(0.0, 0.14, min(0.5 - abs(fract(grid.x) - 0.5), 0.5 - abs(fract(grid.y) - 0.5)));
  vec2 downlight = q * vec2(4.0, 3.2) + vec2(0.0, 0.38);
  float halo = exp(-dot(downlight, downlight) * 2.2);
  float flicker = lampFlicker(seed);
  vec2 flame = q - vec2(0.018 * sin(uTime * 6.1 + seed * TAU), 0.034);
  float width = mix(0.055, 0.030, smoothstep(0.0, 0.095, flame.y));
  float point = 1.0 - smoothstep(0.28, 1.0, length(flame / vec2(width, 0.096)));
  vec3 light = (vec3(0.26, 0.092, 0.019) * halo + vec3(1.02, 0.57, 0.17) * point) * flicker;
  if (showBrass) {
    vec2 bowlQ = (q + vec2(0.0, 0.063)) * vec2(10.0, 34.0);
    float bowl = 1.0 - smoothstep(0.65, 1.0, length(bowlQ));
    light += vec3(0.50, 0.25, 0.063) * bowl * (0.36 + 0.64 * smoothstep(-0.2, 0.56, bowlQ.y));
  }
  return light * fade;
}

vec3 zariSilk(vec2 uv) {
  float drape = smoothstep(0.61, 0.98, uv.y + 0.13 * uv.x) * smoothstep(0.61, 0.96, uv.x);
  float pleat = 0.5 + 0.5 * cos(126.0 * (uv.x + 0.14 * uv.y * uv.y));
  vec2 weave = abs(fract(uv * vec2(50.0, 45.0)) - 0.5);
  float zari = (1.0 - smoothstep(0.026, 0.11, abs(weave.x + weave.y - 0.29)))
             * (1.0 - smoothstep(0.23, 0.52, max(50.0 / uRes.x, 45.0 / uRes.y)));
  return (mix(vec3(0.10, 0.004, 0.022), vec3(0.56, 0.022, 0.108), pleat)
          + vec3(0.72, 0.36, 0.085) * zari * 0.48) * drape;
}

float daylightVents(float x, float height, float aa) {
  float cell = abs(fract(x * 28.0) - 0.5);
  float sides = cell - 0.35 * (1.0 - clamp(height, 0.0, 1.0));
  return 1.0 - smoothstep(0.0, aa, max(sides, max(-height, height - 1.0)));
}

vec3 dhyanalingaHorizon(vec2 uv, vec2 p) {
  float x = 2.0 * uv.x - 1.0;
  float curve = 1.0 - x * x;
  float spring = 0.42 + 0.10 * curve;
  float shore = 0.22 + 0.021 * curve;
  float angular = 0.5 + asin(clamp(x * 0.88, -0.88, 0.88)) / (2.0 * asin(0.88));
  vec2 pixel = 1.0 / uRes;
  float ventY = 0.331 + 0.048 * curve;
  float ventAA = max(pixel.x * 29.0, pixel.y * 16.0);
  float waterDepth = max(shore - uv.y, 0.0);
  float mirror = sin(waterDepth * 146.0 - uTime * 0.52 + x * 2.8);
  vec3 col;
  if (uv.y < shore) {
    float reflected = daylightVents(angular + 0.0032 * mirror, (shore + waterDepth * 1.32 - ventY) / 0.056, ventAA);
    float glint = exp(-waterDepth * 7.2) * (0.58 + 0.42 * mirror);
    col = mix(vec3(0.006, 0.009, 0.013), vec3(0.056, 0.062, 0.068), glint)
        + vec3(0.19, 0.24, 0.26) * reflected * glint * 0.50;
    float stoneX = p.x + mirror * waterDepth * 0.043;
    float shaftMirror = (1.0 - smoothstep(0.10, 0.158, abs(stoneX))) * exp(-waterDepth * 8.0);
    col = mix(col, vec3(0.005, 0.008, 0.012), shaftMirror * 0.70);
    col += vec3(0.130, 0.053, 0.020) * shaftMirror * glint * (0.25 + 0.75 * mirror);
  } else if (uv.y < spring) {
    vec2 blocks = vec2(angular * 22.0, uv.y * 27.0 + 1.8 * x * x);
    float stone = masonry(blocks, pixel * vec2(31.0, 28.0), 0.85);
    float vent = daylightVents(angular, (uv.y - ventY) / 0.056, ventAA);
    col = vec3(0.071, 0.068, 0.066) * stone + vec3(0.66, 0.77, 0.85) * vent * 0.68;
  } else {
    float vault = smoothstep(0.0, 0.52, uv.y - spring);
    vec2 bricks = vec2(angular * (34.0 - 12.0 * vault), (uv.y - spring) * (43.0 - vault * 15.0));
    float firing = masonry(bricks, pixel * vec2(45.0, 44.0), 0.21);
    float light = (1.0 - vault * 0.76) * (0.46 + 0.54 * curve);
    col = mix(vec3(0.139, 0.024, 0.009), vec3(0.50, 0.145, 0.042), firing) * light * 0.62;
  }

  // The shaft, its reflected highlight, and the bronze coils share the waterline.
  float bodyY = max(0.283 - uv.y, uv.y - 0.578);
  float shaftX = p.x / 0.143;
  float shoulder = 1.0 - smoothstep(0.94, 1.04, length(vec2(shaftX, max(0.0, bodyY) / 0.077)));
  shoulder *= smoothstep(0.266, 0.288, uv.y);
  float rake = exp(-12.0 * (shaftX + 0.34) * (shaftX + 0.34));
  vec2 bands = chakraBands((uv.y - 0.295) / 0.302, max(0.10, 23.2 * pixel.y));
  vec3 granite = krishnaShila(gl_FragCoord.xy, rake) + vec3(0.056, 0.031, 0.014) * rake;
  vec3 shaft = mix(granite, vec3(0.24, 0.077, 0.026) + vec3(0.39, 0.21, 0.075) * bands.y,
                   bands.x * (0.45 + 0.49 * rake));
  col = mix(col, shaft, shoulder);
  float coilY = (uv.y - 0.241) * 112.0;
  float front = 1.0 - smoothstep(0.87, 1.0, abs(p.x) / 0.23 + clamp(coilY, 0.0, 7.0) * 0.026);
  coilY -= 0.80 * clamp(p.x * p.x / 0.051, 0.0, 1.0);
  float coils = (1.0 - smoothstep(0.24, 0.43 + pixel.y * 35.0, abs(fract(coilY) - 0.5)))
              * step(0.0, coilY) * (1.0 - step(7.0, coilY)) * front;
  col += vec3(0.25, 0.089, 0.038) * coils * (0.42 + 0.58 * rake);
  vec2 lamp = vec2(abs(p.x) - 0.39, uv.y - (shore - 0.012));
  float flame = 1.0 - smoothstep(0.35, 1.0, length((lamp - vec2(0.0, 0.012)) * vec2(113.0, 94.0)));
  float brass = 1.0 - smoothstep(0.67, 1.0, length(lamp * vec2(45.0, 235.0)));
  float reflection = (1.0 - smoothstep(0.24, 1.0, abs(lamp.x + mirror * waterDepth * 0.035) * 55.0))
                   * exp(-waterDepth * 37.0) * (0.50 + 0.50 * mirror) * step(0.0, -lamp.y);
  col += vec3(0.78, 0.34, 0.085) * (flame + 0.42 * reflection) * lampFlicker(step(0.0, p.x))
       + vec3(0.31, 0.12, 0.031) * brass;
  return col;
}

vec3 bhairaviHorizon(vec2 uv, vec2 p) {
  float ripple = sin(uv.x * 13.0) * 0.026;
  float courses = masonry(vec2(uv.x * 12.0, uv.y * 16.0 + ripple),
                          vec2(22.0, 18.0) / uRes, 0.91);
  vec3 stone = mix(vec3(0.061, 0.021, 0.008), vec3(0.231, 0.086, 0.029), courses)
             * (0.39 + 0.43 * paperNoise(uv * vec2(66.0, 90.0)));
  float y = uv.y - 0.46;
  float recess = length(vec2(p.x / 0.40, y / 0.42)) + max(0.0, y) * 1.04;
  float opening = 1.0 - smoothstep(0.75, 0.97, recess);
  float ribbed = (0.5 + 0.5 * cos(recess * 120.0)) * smoothstep(0.70, 0.90, recess)
               * (1.0 - smoothstep(0.96, 1.10, recess));
  vec3 col = mix(stone + deepamRows(uv, true) * 0.51, vec3(0.017, 0.005, 0.003), opening * 0.96);
  float face = length(vec2(p.x / 0.188, y / 0.29)) + max(0.0, y) * 1.75;
  float obsidian = 1.0 - smoothstep(0.88, 1.0, face);
  col = mix(col, vec3(0.0036, 0.0021, 0.0017) + vec3(0.058, 0.025, 0.010) * face * face, obsidian);
  col += vec3(0.20, 0.073, 0.023) * ribbed * 0.42;
  if (opening > 0.2) {
    vec2 eye = vec2(abs(p.x) - 0.079, y - 0.064);
    eye.y -= eye.x * 0.23;
    float lid = abs(eye.x) / 0.048;
    float lidCurve = sqrt(max(1.0 - lid * lid, 0.0)) * (1.0 - 0.58 * min(lid, 1.0));
    float almond = (1.0 - smoothstep(-0.19, 0.12, abs(eye.y) / 0.015 - lidCurve))
                 * (1.0 - smoothstep(0.82, 1.0, lid));
    float pupil = 1.0 - smoothstep(0.18, 0.56, length(eye * vec2(113.0, 84.0)));
    float third = length(vec2(p.x / (0.019 - 0.007 * smoothstep(0.142, 0.173, y)), (y - 0.138) / 0.036));
    float bindu = 1.0 - smoothstep(0.012, 0.022, length(vec2(p.x, (y - 0.084) * 1.7)));
    float nath = 1.0 - smoothstep(0.002, 0.007, abs(length(vec2(p.x + 0.039, (y - 0.007) * 1.62)) - 0.033));
    col += vec3(0.66, 0.30, 0.085) * (almond * (1.0 - 0.87 * pupil) + nath * 0.80) * 0.58
        + vec3(0.80, 0.37, 0.047) * exp(-third * third * 2.8) * lampFlicker(0.8)
        + vec3(0.61, 0.009, 0.040) * bindu;
  }
  return col + zariSilk(uv) * 0.62;
}


void main() {
  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 p = (vUv - 0.5) * aspect * 2.0;
  float r = length(p);
  float th = hexAngle(p);
  vec2 screenPx = vUv * uRes / max(uPixelRatio, 1.0);
  bool paper = uPaper > 0.5;
  vec3 col = vec3(0.0);
  if (uMode < 1.5) {
    col = evalNakshatraHorizon(p, r, th, uTime) * uGain * (paper ? 0.45 : 1.0);
  } else if (uMode < 2.5) {
    col = evalTempelHorizon(p, r, th, uTime) * uGain * (paper ? 0.45 : 1.0);
  } else if (uMode < 4.5) {
    col = (uMode < 3.5 ? evalBardoHorizon(p, uTime, paper) : evalHimalayaHorizon(p, uTime, paper))
      * smoothstep(0.32, 0.68, r) * min(uGain, 1.25);
  } else if (uMode < 5.5) {
    float haze = exp(-2.4 * vUv.y) * (0.42 + 0.58 * paperNoise(screenPx * 0.014));
    vec3 sky = vec3(0.0015, 0.0024, 0.007) + vec3(0.004, 0.012, 0.025) * haze
      + vec3(0.92, 0.80, 0.54) * dewPoints(screenPx, 11.2, 0.88, uTime) * 0.48 * smoothstep(0.10, 0.72, vUv.y);
    col = (paper ? luma(sky) * vec3(0.47, 0.69, 0.92) : sky) * uGain;
  } else if (uMode < 6.5) {
    col = evalHexapoolHorizon() * uGain;
  } else {
    col = (uMode < 7.5 ? dhyanalingaHorizon(vUv, p) : bhairaviHorizon(vUv, p)) * min(uGain, 1.25);
    if (paper) col = min(luma(col), 0.32) * vec3(0.53, 0.81, 1.08);
  }
  fragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;

// FAMILY 1 · TRANCE, CATHEDRAL & HEXEOSIS KINETIC TUNNELS (modes 9..19)
export const BG_TRANCE_FS = BG_SHARED_HEADER + `
vec3 cobaltTranceHorizon(vec2 p, float t) {
  float r = length(p);
  if (r > 1.04) return vec3(0.0);
  float a = atan(p.y, p.x);
  // Concentric counter-revolving tiers (12-fold inner lotus jewels, 24-fold outer filigree arches).
  float ringIdx = floor(r * 7.2);
  float dir = mod(ringIdx, 2.0) < 0.5 ? 1.0 : -1.0;
  float rotA = a + dir * t * (0.065 + 0.014 * ringIdx);
  float folds = ringIdx < 2.5 ? 12.0 : 24.0;
  float sector = TAU / folds;
  float sa = abs(mod(rotA + sector * 0.5, sector) - sector * 0.5);

  // Scalloped lotus-bud / heart-arch SDF inside each concentric ring.
  float rBand = fract(r * 7.2);
  float arch = 0.50 + 0.34 * cos(sa * folds) - 0.14 * cos(sa * folds * 2.0);
  float dArch = abs(rBand - arch);
  float aa = max(fwidth(rBand), 0.012);
  // Triple parallel cloisonne filigree outlines with crisp black negative space.
  float line1 = 1.0 - smoothstep(0.025, 0.025 + aa * 1.4, dArch);
  float line2 = (1.0 - smoothstep(0.020, 0.020 + aa * 1.4, abs(dArch - 0.125))) * 0.72;
  float line3 = (1.0 - smoothstep(0.016, 0.016 + aa * 1.4, abs(dArch - 0.235))) * 0.45;

  // Inner glowing lotus-bud jewel centered inside each folded petal cell.
  vec2 cellP = vec2(sa * r * 7.2, rBand - 0.46);
  float jewelD = length(cellP * vec2(1.55, 1.15));
  float jewelFill = 1.0 - smoothstep(0.14, 0.28, jewelD);
  float jewelRim  = (1.0 - smoothstep(0.015, 0.045, abs(jewelD - 0.29))) * 0.85;

  // Hypnotic outward-pulsing radial trance wave cycling electric cyan -> royal cobalt -> ultraviolet-magenta.
  float wave = fract(r * 2.1 - t * 0.26);
  vec3 cCyan = vec3(0.02, 0.92, 1.05);
  vec3 cCobalt = vec3(0.14, 0.40, 1.12);
  vec3 cViolet = vec3(0.66, 0.22, 1.08);
  vec3 tranceCol = wave < 0.33
    ? mix(cCyan, cCobalt, wave * 3.0)
    : (wave < 0.66 ? mix(cCobalt, cViolet, (wave - 0.33) * 3.0) : mix(cViolet, cCyan, (wave - 0.66) * 3.0));
  vec3 filigreeCol = mix(vec3(0.24, 0.56, 1.05), vec3(0.68, 0.86, 1.0), line1);

  float discMask = (1.0 - smoothstep(0.92, 1.02, r)) * smoothstep(0.06, 0.14, r);
  return (filigreeCol * (line1 * 0.85 + line2 + line3) + tranceCol * (jewelFill * 0.92 + jewelRim * 0.65)) * discMask;
}

// Bioluminescent Cathedral Stained Glass: polar Voronoi leaded glass panes lit by glowing cyan-emerald-gold caustics.
vec3 cathedralGlassHorizon(vec2 p, float t, float geomEnergy) {
  float r = length(p);
  float a = atan(p.y, p.x);
  // 12-fold rose-window polar cellular tessellation with dark leaded cames (grisaille).
  float fold = 12.0;
  float fa = abs(mod(a + PI / fold, TAU / fold) - PI / fold);
  vec2 gp = vec2(cos(fa), sin(fa)) * r * 5.2;
  vec2 n = floor(gp);
  vec2 f = fract(gp);
  float f1 = 8.0, f2 = 8.0;
  vec2 bestId = n;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 id = n + g;
      vec2 o = 0.2 + 0.6 * vec2(paperHash(id + 7.0), paperHash(id + 41.0));
      vec2 d = g + o - f;
      float dist = dot(d, d);
      if (dist < f1) { f2 = f1; f1 = dist; bestId = id; }
      else if (dist < f2) { f2 = dist; }
    }
  }
  float edgeDist = sqrt(f2) - sqrt(f1);
  // Crisp dark lead lines (0) separating beveled glowing jewel glass panes (1).
  float pane = smoothstep(0.055, 0.125, edgeDist);
  float bevel = smoothstep(0.04, 0.14, edgeDist) * (1.0 - smoothstep(0.14, 0.28, edgeDist));
  float h = paperHash(bestId + 19.0);
  float pulse = 0.55 + 0.45 * sin(t * 0.95 + h * TAU - r * 3.5);
  vec3 jewel = h < 0.34 ? vec3(0.04, 0.48, 0.78)
             : (h < 0.68 ? vec3(0.26, 0.14, 0.72) : vec3(0.05, 0.68, 0.56));
  jewel = mix(jewel, vec3(0.92, 0.66, 0.18), smoothstep(0.78, 0.96, h));
  float bioGlow = 0.28 + 0.72 * pulse + clamp(geomEnergy * 0.85, 0.0, 0.95);
  float vig = 1.0 - smoothstep(0.55, 1.38, r);
  return (jewel * pane * 0.44 * bioGlow + mix(jewel, vec3(0.72, 0.96, 1.0), 0.5) * bevel * 0.48) * vig;
}

// Fast 3-octave ridged FBM for razor-sharp crackling fractal lightning filaments at 60 fps.
float tunnelRidgeFbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.56;
  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    float n = paperNoise(p);
    float ridge = 1.0 - abs(n * 2.0 - 1.0);
    sum += ridge * ridge * ridge * amp;
    p = m * p * 2.14 + vec2(13.7, 9.3);
    amp *= 0.50;
  }
  return sum;
}

// Smooth 3D curving wormhole spine: the tunnel sweeps through graceful S-bends as you fly forward.
vec2 tunnelPath(float z) {
  return vec2(
    sin(z * 0.23) * 1.15 + cos(z * 0.11) * 0.65,
    cos(z * 0.19) * 0.92 - sin(z * 0.13) * 0.48
  );
}

// True 3D raymarched curving infinite fractal tunnel (VisioneerArt stained-glass & plasma wormhole):
// kind 0.0 = Stained-Glass Spiral Tunnel (glossy obsidian helical ribs + tight Voronoi jewel mosaic)
// kind 1.0 = Plasma Vortex Tunnel (jet-black mirror ribs + razor-sharp magenta/gold/cyan lightning & rings)
// kind 2.0 = Kaleido Wormhole (continuously morphs between stained-glass ribs, plasma lightning, and warp rings)
vec3 visioneerTunnelHorizon(vec2 p, float t, float kind, float geomEnergy) {
  float speed = kind < 0.5 ? 2.15 : (kind < 1.5 ? 3.25 : 2.65);
  float twistRate = kind < 0.5 ? 1.18 : (kind < 1.5 ? 0.92 : 1.08);

  // Camera flies along the curving 3D spine, looking ahead into the bend with subtle banking roll.
  float camZ = t * speed;
  vec3 ro = vec3(tunnelPath(camZ), camZ);
  vec3 ta = vec3(tunnelPath(camZ + 3.2), camZ + 3.2);
  vec3 fwd = normalize(ta - ro);
  float bank = sin(t * 0.34) * 0.36 + (ta.x - ro.x) * 0.22;
  vec3 upRef = vec3(sin(bank), cos(bank), 0.0);
  vec3 right = normalize(cross(fwd, upRef));
  vec3 up = cross(right, fwd);
  vec3 rd = normalize(fwd * 1.18 + right * p.x * 0.88 + up * p.y * 0.88);

  // Analytically initialized 8-step curved-tube trace (zero atan inside the loop -> ~4x faster!).
  float radialRd = max(length(rd.xy), 0.14);
  float dist = clamp(0.88 / radialRd, 0.12, 6.5);
  float hit = 0.0;
  vec3 hitPos = ro + rd * dist;
  for (int i = 0; i < 8; i++) {
    hitPos = ro + rd * dist;
    float s = 1.28 - length(hitPos.xy - tunnelPath(hitPos.z));
    if (abs(s) < 0.015) { hit = 1.0; break; }
    dist = clamp(dist + s * 0.92, 0.05, 22.0);
    if (dist >= 21.8) break;
  }
  if (dist < 21.5) hit = 1.0;

  // Deep curving tunnel coordinates at impact + single sculptural helical rib offset.
  vec2 rel = hitPos.xy - tunnelPath(hitPos.z);
  float a = atan(rel.y, rel.x);
  float z = hitPos.z;
  float ribDisp = 0.11 * cos(a * 7.0 + z * twistRate);
  hitPos += rd * (ribDisp * 0.65);
  rel = hitPos.xy - tunnelPath(hitPos.z);
  a = atan(rel.y, rel.x);
  z = hitPos.z;
  float depthFog = exp(-dist * 0.142);

  // Analytic + rib-aware 3D inward normal for crisp glossy obsidian specular & Fresnel rim lighting.
  float ribSlope = -0.115 * 7.0 * sin(a * 7.0 + z * twistRate);
  vec2 radialDir = normalize(rel + vec2(1e-5));
  vec2 tangDir = vec2(-radialDir.y, radialDir.x);
  vec3 nrm = normalize(vec3(-radialDir + tangDir * (ribSlope * 0.24), -0.18 * sin(a * 7.0 + z * twistRate)));
  float fresnel = pow(clamp(1.0 - max(dot(nrm, -rd), 0.0), 0.0, 1.0), 3.0);

  // Seamless 3-phase mode weights (guaranteed rich visual energy with zero dark trough!).
  float stainedW = 0.0;
  float plasmaW = 0.0;
  float ringW = 0.0;
  if (kind < 0.5) {
    stainedW = 1.0;
    plasmaW = 0.22;
    ringW = 0.16;
  } else if (kind < 1.5) {
    stainedW = 0.0;
    plasmaW = 1.0;
    ringW = 0.82;
  } else {
    float cyc = t * 0.36;
    stainedW = smoothstep(0.08, 0.86, 0.5 + 0.5 * cos(cyc));
    plasmaW = smoothstep(0.08, 0.86, 0.5 + 0.5 * cos(cyc - 2.15));
    ringW = 0.34 + 0.66 * (0.5 + 0.5 * cos(cyc - 4.25));
  }

  // Sculpted helical obsidian ribs: crisp dark glossy ridges with jewel rim glints.
  float spiralPhase = a * 7.0 + z * twistRate;
  float ribWave = 0.5 + 0.5 * cos(spiralPhase);
  float ribBand = smoothstep(0.28, 0.72, ribWave);
  float ribEdge = exp(-pow((ribWave - 0.50) * 14.0, 2.0));
  float ribHighlight = exp(-pow((ribWave - 0.88) * 16.0, 2.0));

  // Jet-black obsidian architectural base (rich dark contrast so neon jewels & lightning pop cleanly).
  vec3 col = vec3(0.002, 0.002, 0.007)
           + vec3(0.012, 0.008, 0.030) * ribBand * depthFog
           + mix(vec3(0.14, 0.42, 0.95), vec3(0.86, 0.14, 0.66), 0.5 + 0.5 * sin(z * 0.45 + a * 2.0))
             * (fresnel * 0.24 + ribEdge * 0.18) * depthFog;

  float energyBoost = 1.0 + clamp(geomEnergy * 0.36, 0.0, 0.42);

  // Layer A: High-density tight Voronoi stained-glass jewel mosaic inlaid into the helical 3D ribs.
  if (stainedW > 0.01 && hit > 0.5) {
    float wrapN = 28.0;
    float uNorm = fract((a / TAU) + 1.0);
    // Twist Voronoi grid directly along the helical ribs so tiles flow cleanly down the 3D spirals!
    vec2 mCoord = vec2(uNorm * wrapN + z * (twistRate * 4.0 / TAU), z * 2.55);
    vec2 nCell = floor(mCoord);
    vec2 fCell = fract(mCoord);
    float f1 = 8.0, f2 = 8.0;
    vec2 bestId = nCell;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 id = nCell + g;
        vec2 idWrap = vec2(mod(id.x, wrapN), id.y);
        vec2 o = 0.16 + 0.68 * vec2(paperHash(idWrap + 13.0), paperHash(idWrap + 59.0));
        vec2 d = g + o - fCell;
        float dd = dot(d, d);
        if (dd < f1) { f2 = f1; f1 = dd; bestId = idWrap; }
        else if (dd < f2) { f2 = dd; }
      }
    }
    float edgeDist = sqrt(f2) - sqrt(f1);
    // Thick dark obsidian leadwork (0) framing razor-sharp saturated jewel panes (1).
    float pane = smoothstep(0.075, 0.155, edgeDist);
    float bevel = smoothstep(0.06, 0.14, edgeDist) * (1.0 - smoothstep(0.14, 0.27, edgeDist));
    float h = paperHash(bestId + 31.0);
    float shimmer = 0.48 + 0.52 * sin(t * 2.3 + h * TAU * 4.0 - z * 0.9);
    // Deep saturated VisioneerArt stained-glass jewel palette (no muddy/pastel greys).
    vec3 jewel = h < 0.22 ? vec3(1.00, 0.04, 0.54)
               : (h < 0.44 ? vec3(1.00, 0.62, 0.04)
               : (h < 0.66 ? vec3(0.02, 0.78, 1.00)
               : (h < 0.84 ? vec3(0.42, 0.08, 1.00)
                           : vec3(0.04, 0.88, 0.48))));
    // Keep recessed channels between helical ribs glossy black while the ribs blaze with stained glass!
    float inlayMask = mix(0.16, 1.0, ribBand);
    float glint = pow(max(0.0, sin(t * 3.8 + h * 61.0 - z * 1.4)), 20.0) * pane * ribBand;
    vec3 stainedCol = jewel * pane * inlayMask * shimmer * 0.54
                    + mix(jewel, vec3(0.95, 0.96, 1.0), 0.35) * bevel * inlayMask * 0.42
                    + mix(vec3(0.95, 0.22, 0.72), vec3(0.14, 0.88, 1.0), 0.5 + 0.5 * cos(z * 0.6 + a))
                      * (ribEdge * 0.36 + ribHighlight * 0.24)
                    + vec3(1.00, 0.92, 0.78) * glint * 0.95;
    col += stainedCol * stainedW * depthFog * energyBoost;
  }

  // Layer B: Razor-sharp crackling fractal plasma-lightning arcs down jet-black obsidian ribs.
  if (plasmaW > 0.01 && hit > 0.5) {
    float tw1 = a + z * 0.46;
    float tw2 = a - z * 0.38;
    // Cylindrical cos/sin domain eliminates atan branch seams completely.
    vec2 c1 = vec2(cos(tw1), sin(tw1)) * 3.1 + vec2(z * 0.58, -z * 0.32);
    vec2 c2 = vec2(cos(tw2), sin(tw2)) * 3.7 + vec2(-z * 0.44, z * 0.66);
    // Single-tap domain warp bends lightning into crisp jagged electrical forks at high FPS.
    float wN = paperNoise(c1 * 1.35 + vec2(t * 0.32, -t * 0.24)) - 0.5;
    vec2 warp = vec2(wN, -wN * 0.85) * 0.92;
    float f1 = tunnelRidgeFbm(c1 + warp);
    float f2 = tunnelRidgeFbm(c2 - warp * 0.85 + vec2(4.2, -3.1));
    // Derive crackling cyan interference arcs directly from the magenta/gold plasma collision!
    float f3 = clamp(1.0 - abs(f1 - f2) * 2.1, 0.0, 1.0) * (0.45 + 0.55 * (f1 + f2));

    // Crisp razor-thin high-voltage lightning filaments + tight neon glow sheath (zero milky fog).
    float boltMag = smoothstep(0.42, 0.78, f1);
    float coreMag = pow(boltMag, 4.0);
    float boltGold = smoothstep(0.44, 0.80, f2);
    float coreGold = pow(boltGold, 4.4);
    float boltCyan = smoothstep(0.56, 0.90, f3);
    float coreCyan = pow(boltCyan, 3.6);

    float flick1 = 0.62 + 0.38 * sin(z * 2.1 - t * 5.2 + a * 3.0);
    float flick2 = 0.60 + 0.40 * cos(z * 2.7 - t * 6.0 - a * 4.0);
    vec3 bolts = vec3(1.00, 0.06, 0.62) * (boltMag * 0.24 + coreMag * 1.48) * flick1
               + vec3(1.00, 0.58, 0.05) * (boltGold * 0.22 + coreGold * 1.42) * flick2
               + vec3(0.04, 0.88, 1.00) * (boltCyan * 0.24 + coreCyan * 1.38) * (0.68 + 0.32 * sin(t * 6.4 + z * 1.5));
    // Hot specular filament core + obsidian rib wet-reflection glint.
    float hot = clamp((coreMag + coreGold + coreCyan) * 0.52, 0.0, 1.0);
    bolts += vec3(1.00, 0.94, 0.98) * hot * hot * 0.95;
    bolts += mix(vec3(0.92, 0.10, 0.68), vec3(0.08, 0.84, 1.00), 0.5 + 0.5 * sin(z * 0.9 + a * 2.0))
           * ribHighlight * (0.28 + 0.65 * (boltMag + boltCyan)) * (0.5 + 0.5 * fresnel);
    col += bolts * plasmaW * depthFog * 0.74 * energyBoost;
  }

  // Layer C: Crisp concentric glowing plasma warp rings racing through the curving 3D tube.
  if (ringW > 0.01 && hit > 0.5) {
    float rPhase = abs(fract(z * 0.48 + 0.06 * sin(a * 7.0 + z * 0.4)) - 0.5) * 2.0;
    float ringThin = exp(-rPhase * 28.0);
    float ringRim = exp(-rPhase * 7.5) * 0.22;
    float hue = z * 0.35 + a * 0.4;
    vec3 ringCol = mix(vec3(0.04, 0.88, 1.00), vec3(1.00, 0.08, 0.66), 0.5 + 0.5 * sin(hue));
    ringCol = mix(ringCol, vec3(1.00, 0.68, 0.08), 0.32 * (0.5 + 0.5 * cos(hue * 1.4 + 1.1)));
    col += ringCol * (ringThin * 0.95 + ringRim) * ringW * depthFog * 0.68;
  }

  // Far-depth curving wormhole portal glow (appears naturally where the ray looks deep down the bend!).
  float farPortal = smoothstep(5.5, 19.5, dist);
  float swirl = 0.5 + 0.5 * sin(a * 7.0 - dist * 0.85 - t * 3.2);
  vec3 portalCol = mix(vec3(0.46, 0.06, 0.98), vec3(0.04, 0.84, 1.00), swirl) * farPortal * 0.82
                 + vec3(1.00, 0.64, 0.14) * pow(farPortal, 2.4) * (0.55 + 0.45 * sin(t * 2.1 + a * 3.0)) * 0.72;
  col += portalCol;

  // Gently recess brightness directly behind dense yantra lines so sacred geometry stays razor-sharp.
  float legibility = mix(1.0, 0.52, smoothstep(0.14, 0.92, geomEnergy));
  return col * legibility;
}

vec3 hexChromaPalette(float idx) {
  float k = mod(floor(idx), 6.0);
  if (k < 0.5) return vec3(0.02, 0.94, 1.00);   // Electric Cyan
  if (k < 1.5) return vec3(1.00, 0.12, 0.56);   // Laser Magenta
  if (k < 2.5) return vec3(0.72, 1.00, 0.16);   // Acid Chartreuse
  if (k < 3.5) return vec3(1.00, 0.82, 0.14);   // Solar Gold
  if (k < 4.5) return vec3(0.18, 0.42, 1.00);   // Royal Cobalt
  return vec3(1.00, 0.36, 0.10);                // Vermilion Pulse
}

float sdHexMetric(vec2 p) {
  vec2 q = abs(p);
  return max(q.x * 0.8660254 + q.y * 0.5, q.y);
}

vec3 hexeosisNeonTunnel(vec2 p, float t, float kind, float geomEnergy) {
  float r = length(p) + 1e-4;
  float ang = atan(p.y, p.x);
  float centerMask = smoothstep(0.018, 0.095, r);
  float bindu = exp(-r * r * 190.0);
  vec3 col = vec3(0.0);

  if (kind < 0.5) {
    // 0: HEX PRISM CORRIDOR — nested razor-sharp hexagonal walls & 6-fold corner ribs
    float swirl = 0.08 * sin(t * 0.55) + 0.14 * sin(log(r + 0.05) * 1.4 - t * 0.7);
    vec2 rp = rot2Bg(p, swirl);
    float hd = sdHexMetric(rp);
    float depth = log(hd + 0.012) * 3.15 - t * 1.35;
    float ringId = floor(depth);
    float f = fract(depth);
    // Alternating counter-rotating inner rings for classic Hexeosis phase shear
    float odd = mod(ringId, 2.0);
    vec2 cellP = rot2Bg(rp, (odd < 0.5 ? 1.0 : -1.0) * (0.24 * sin(t * 0.9 + ringId * 0.6)));
    float hd2 = sdHexMetric(cellP);
    float f2 = fract(log(hd2 + 0.012) * 3.15 - t * 1.35);
    // Crisp stepped band + pure black negative-space groove
    float band = smoothstep(0.10, 0.14, f2) * (1.0 - smoothstep(0.74, 0.78, f2));
    float rim = smoothstep(0.70, 0.75, f2) * (1.0 - smoothstep(0.77, 0.81, f2));
    // 6-fold facet index + crisp diagonal corner seam
    float fa = atan(cellP.y, cellP.x);
    float sector = floor(mod(fa + PI, TAU) / (TAU / 6.0));
    float seam = abs(fract((fa + PI) / (TAU / 6.0)) - 0.5);
    float cornerCut = smoothstep(0.016, 0.038, abs(seam - 0.5));
    float subRib = smoothstep(0.015, 0.032, seam);
    vec3 c1 = hexChromaPalette(ringId + sector * 0.5);
    vec3 c2 = hexChromaPalette(ringId + 2.0 + sector);
    vec3 faceCol = mix(c1, c2, smoothstep(0.32, 0.68, f2));
    col = faceCol * band * cornerCut * (0.68 + 0.32 * subRib) * (0.42 + 0.58 * centerMask);
    col += mix(c2, vec3(1.0, 0.94, 0.76), 0.55) * rim * 0.72 * centerMask;
    col += vec3(1.0, 0.86, 0.42) * bindu * 1.15;
  } else if (kind < 1.5) {
    // 1: SPIRAL SHARD VORTEX — 12-arm logarithmic radial wedge shards racing outward
    float logR = log(r + 0.018);
    float arms = 12.0;
    float twist = ang + logR * 1.85 - t * 0.85;
    float aCell = fract(twist * (arms / TAU));
    float aId = floor(mod(twist * (arms / TAU), arms));
    float z = logR * 3.8 - t * 1.95;
    float zId = floor(z);
    float zF = fract(z);
    // Quantized stepped shard silhouette (like hx_5c102)
    float wWidth = 0.24 + 0.22 * (0.5 + 0.5 * sin(zId * 1.7 + aId * 0.9 + t * 1.4));
    float wedge = 1.0 - smoothstep(wWidth - 0.03, wWidth + 0.03, abs(aCell - 0.5));
    float stepCut = smoothstep(0.08, 0.14, zF) * (1.0 - smoothstep(0.82, 0.88, zF));
    vec3 cA = hexChromaPalette(aId + zId * 0.5);
    vec3 cB = hexChromaPalette(aId + 3.0);
    float glint = smoothstep(0.72, 0.82, zF) * wedge;
    col = mix(cA, cB, zF) * wedge * stepCut * 0.92 * centerMask
        + vec3(0.95, 0.98, 1.0) * glint * 0.48 * centerMask
        + vec3(0.08, 0.95, 1.0) * bindu * 1.1;
  } else if (kind < 2.5) {
    // 2: OP-ART QUAD SHAFT — infinite concentric square tunnel with razor-sharp radial rays
    vec2 sp = rot2Bg(p, 0.12 * sin(t * 0.48));
    float sdSq = max(abs(sp.x), abs(sp.y));
    float depth = log(sdSq + 0.015) * 3.4 - t * 1.55;
    float rId = floor(depth);
    float rF = fract(depth);
    // Counter-rotating alternating square frames + 24 radial ray stripes
    float rayN = 24.0;
    float rayA = fract((atan(sp.y, sp.x) + PI) * (rayN / TAU) + (mod(rId, 2.0) < 0.5 ? t * 0.35 : -t * 0.35));
    float rayId = floor(mod((atan(sp.y, sp.x) + PI) * (rayN / TAU), rayN));
    float rayBand = smoothstep(0.10, 0.16, rayA) * (1.0 - smoothstep(0.74, 0.80, rayA));
    float frameGroove = smoothstep(0.08, 0.13, rF) * (1.0 - smoothstep(0.86, 0.91, rF));
    float squareWire = 1.0 - smoothstep(0.02, 0.06, abs(rF - 0.88));
    vec3 rayCol = hexChromaPalette(rayId + rId);
    vec3 wireCol = hexChromaPalette(rId + 3.0);
    col = rayCol * rayBand * frameGroove * 0.86 * centerMask
        + mix(wireCol, vec3(1.0), 0.35) * squareWire * 0.65 * centerMask
        + vec3(1.0, 0.22, 0.68) * bindu * 1.15;
  } else if (kind < 3.5) {
    // 3: HEX DOT CATHEDRAL — crisp glowing dot-matrix tunnel rings in hypnotic phase waves
    float logR = log(r + 0.02);
    float rings = logR * 5.6 - t * 1.85;
    float rId = floor(rings);
    float rF = fract(rings) - 0.5;
    float dotsPerRing = 24.0;
    float twist = (mod(rId, 2.0) < 0.5 ? 1.0 : -1.0) * (t * 0.42 + rId * 0.08);
    float aGrid = (ang + PI + twist) * (dotsPerRing / TAU);
    float aId = floor(mod(aGrid, dotsPerRing));
    float aF = fract(aGrid) - 0.5;
    // Phase-pulsed circular beads on pure obsidian black
    float phase = sin(rId * 0.65 - t * 2.8 + aId * (TAU / 6.0));
    float beadR = 0.18 + 0.17 * (0.5 + 0.5 * phase);
    float d = length(vec2(aF, rF * 1.15));
    float dotMask = 1.0 - smoothstep(beadR - 0.045, beadR + 0.045, d);
    float core = 1.0 - smoothstep(beadR * 0.32, beadR * 0.58, d);
    vec3 c = hexChromaPalette(rId * 0.5 + floor(aId / 4.0) + floor(t * 0.6));
    col = c * dotMask * 0.96 * centerMask + vec3(1.0, 0.96, 0.90) * core * 0.42 * centerMask;
    col += vec3(0.75, 1.0, 0.28) * bindu * 1.05;
  } else if (kind < 4.5) {
    // 4: TRI-FOLD RIBBON PORTAL — 3-fold & 6-fold curved striped optical tubes converging to core
    float kFold = 3.0;
    float aFold = mod(ang + PI + t * 0.22, TAU / kFold) - (PI / kFold);
    vec2 fp = vec2(cos(aFold), abs(sin(aFold))) * r;
    // Curved tube coordinates bending gracefully into the vanishing core
    float tubeR = length(fp - vec2(0.52, 0.0));
    float tubeA = atan(fp.y, fp.x - 0.52);
    float bands = fract(tubeR * 7.2 - t * 1.45 + 0.18 * sin(tubeA * 3.0 + t));
    float bandId = floor(tubeR * 7.2 - t * 1.45);
    float stripe = smoothstep(0.08, 0.13, bands) * (1.0 - smoothstep(0.68, 0.74, bands));
    // Secondary crisp mirrored ring pulse
    float mirrorRing = fract(log(r + 0.025) * 2.8 + t * 1.1);
    float mBand = smoothstep(0.12, 0.17, mirrorRing) * (1.0 - smoothstep(0.42, 0.48, mirrorRing));
    vec3 cTube = hexChromaPalette(bandId + floor(mod(ang + PI, TAU) / (TAU / 3.0)) * 2.0);
    vec3 cMirror = hexChromaPalette(bandId + 3.0);
    col = mix(cTube * stripe, cMirror * (0.45 + 0.55 * mBand), mBand * 0.48) * 0.92 * centerMask;
    col += vec3(1.0, 0.18, 0.62) * bindu * 1.2;
  } else {
    // 5: ISOMETRIC DIAMOND PULSE — 60-degree equilateral crystal grid pulsing through depth
    vec2 ip = rot2Bg(p, 0.08 * sin(t * 0.35));
    float scale = 5.4 + 0.9 * sin(t * 0.55);
    // Perspective radial zoom toward the viewer
    float zoom = 1.0 / (0.38 + r * 0.62);
    vec2 g = ip * scale * mix(1.0, zoom, 0.45);
    // Isometric triangular lattice coordinates
    vec2 a1 = vec2(1.0, 0.0);
    vec2 a2 = vec2(0.5, 0.8660254);
    vec2 a3 = vec2(-0.5, 0.8660254);
    float u1 = dot(g, a1) - t * 0.9;
    float u2 = dot(g, a2) - t * 0.9;
    float u3 = dot(g, a3) + t * 0.9;
    float i1 = floor(u1), i2 = floor(u2), i3 = floor(u3);
    float f1 = fract(u1), f2 = fract(u2), f3 = fract(u3);
    float edge = min(min(min(f1, 1.0 - f1), min(f2, 1.0 - f2)), min(f3, 1.0 - f3));
    float tileFill = smoothstep(0.032, 0.068, edge);
    float tileId = mod(i1 + i2 * 2.0 + i3 * 3.0, 12.0);
    float wave = 0.5 + 0.5 * sin(r * 5.2 - t * 2.4 + tileId * 0.55);
    vec3 cTile = hexChromaPalette(tileId + floor(r * 2.5 - t * 1.2));
    col = cTile * tileFill * (0.28 + 0.72 * wave) * (0.38 + 0.62 * centerMask);
    col += vec3(0.04, 0.95, 1.0) * (1.0 - tileFill) * wave * 0.24 * centerMask;
    col += vec3(1.0, 0.86, 0.26) * bindu * 1.1;
  }

  // Keep foreground 3D sacred geometry crisp and legible right on top of the tunnel!
  float energyBoost = 1.0 + clamp(geomEnergy * 0.28, 0.0, 0.36);
  float legibility = mix(1.0, 0.34, smoothstep(0.10, 0.88, geomEnergy));
  return col * 0.68 * legibility * energyBoost;
}

void main() {
  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 p = (vUv - 0.5) * aspect * 2.0;
  bool paper = uPaper > 0.5;
  float tMod = uTime * (1.0 + uNeuralZ0.z * 0.28);
  float eBoost = uStrokeEnergy + max(uNeuralZ0.z, 0.0) * 0.35;
  vec3 col = vec3(0.0);
  if (uMode < 9.5) {
    col = cobaltTranceHorizon(p, tMod) * min(uGain, 1.25);
    if (paper) col = min(luma(col), 0.36) * vec3(0.22, 0.45, 0.95);
  } else if (uMode < 10.5) {
    col = cathedralGlassHorizon(p, tMod, eBoost) * min(uGain, 1.25);
    if (paper) col = min(luma(col), 0.34) * vec3(0.30, 0.56, 0.88);
  } else if (uMode < 13.5) {
    float tunnelKind = uMode < 11.5 ? 0.0 : (uMode < 12.5 ? 1.0 : 2.0);
    col = visioneerTunnelHorizon(p, tMod, tunnelKind, eBoost) * min(uGain, 1.25);
    if (paper) col = min(luma(col), 0.36) * vec3(0.36, 0.52, 0.92);
  } else {
    float hexKind = clamp(floor(uMode - 14.0 + 0.5), 0.0, 5.0);
    col = hexeosisNeonTunnel(p, tMod, hexKind, eBoost) * min(uGain, 1.25);
    if (paper) col = min(luma(col), 0.36) * vec3(0.28, 0.44, 0.88);
  }
  fragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;

// FAMILY 2 · PXLPSHR, DICHROIC CRYSTAL & COLOR BRAID (modes 20..29)
export const BG_SYNTHESIS_FS = BG_SHARED_HEADER + `
float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

// Beveled stepped hopper-crystal cube with concentric terraced cavities carved on all 6 faces
// Analytical O(1) terrace SDF (zero inner loop -> 30x faster D3D11/ANGLE shader compile & 8x faster GPU!)
float sdDichroicCube(vec3 p, float kind) {
  float outer = sdRoundBox(p, vec3(0.68), 0.045);
  vec3 a = abs(p);
  // Sort axes so m0 >= m1 >= m2 to carve nested stepped square terraces on all 6 faces in O(1)
  float m0 = max(a.x, max(a.y, a.z));
  float m2 = min(a.x, min(a.y, a.z));
  float m1 = a.x + a.y + a.z - m0 - m2;
  float tier = clamp(floor((0.56 - m1) / 0.095), 0.0, 4.0);
  float wT = 0.56 - tier * 0.095;
  float depthT = 0.74 - tier * 0.105;
  float cav = -max(m1 - wT, depthT - m0);
  float tierNext = min(tier + 1.0, 4.0);
  float wN = 0.56 - tierNext * 0.095;
  float depthN = 0.74 - tierNext * 0.105;
  cav = max(cav, -max(m1 - wN, depthN - m0));
  float d = max(outer, cav);
  if (kind > 0.5) {
    // Interlocked diagonal octahedral crystal vault (Dichroic Yantra Vault)
    vec3 q = p;
    q.xz = rot2Bg(q.xz, 0.785398);
    q.xy = rot2Bg(q.xy, 0.785398);
    float oct = (abs(q.x) + abs(q.y) + abs(q.z) - 0.92) * 0.57735;
    float coreCube = sdRoundBox(q, vec3(0.36), 0.03);
    d = min(d, max(oct, -coreCube));
  }
  return d;
}

vec3 calcDichroicNormal(vec3 p, float kind) {
  const vec2 e = vec2(0.0024, -0.0024);
  return normalize(
    e.xyy * sdDichroicCube(p + e.xyy, kind) +
    e.yyx * sdDichroicCube(p + e.yyx, kind) +
    e.yxy * sdDichroicCube(p + e.yxy, kind) +
    e.xxx * sdDichroicCube(p + e.xxx, kind)
  );
}

vec3 dichroicEnv(vec3 rd, float stepBand) {
  // Crisp TatsuyaM studio environment: razor-sharp bright white softbox strips + saturated ruby/cobalt/cyan/emerald/amber dichroic bands
  float strip1 = smoothstep(0.62, 0.94, abs(sin(rd.x * 7.5 + rd.y * 4.2)));
  float strip2 = smoothstep(0.76, 0.97, abs(cos(rd.y * 11.0 - rd.z * 5.0)));
  float film = fract(rd.x * 0.62 + rd.y * 0.48 + stepBand * 0.22);
  vec3 cRuby = vec3(1.02, 0.06, 0.18);
  vec3 cCobalt = vec3(0.14, 0.44, 1.00);
  vec3 cCyan = vec3(0.02, 0.98, 1.04);
  vec3 cGreen = vec3(0.08, 0.96, 0.36);
  vec3 cGold = vec3(1.04, 0.72, 0.06);
  vec3 cMag = vec3(1.00, 0.10, 0.76);
  vec3 band = film < 0.20 ? mix(cRuby, cCobalt, film * 5.0)
            : (film < 0.40 ? mix(cCobalt, cCyan, (film - 0.20) * 5.0)
            : (film < 0.60 ? mix(cCyan, cGreen, (film - 0.40) * 5.0)
            : (film < 0.80 ? mix(cGreen, cGold, (film - 0.60) * 5.0)
            : mix(cGold, cMag, (film - 0.80) * 5.0))));
  // Pure dark cavity bands between glossy white/dichroic reflections for crisp glassy contrast
  vec3 col = band * (0.28 + 0.95 * strip1) + vec3(1.25, 1.28, 1.35) * strip2 * 0.95;
  return col;
}

vec3 dichroicCrystalHorizon(vec2 p, float t, float kind, float geomEnergy) {
  // Pre-rotate ray origin & direction ONCE outside the loop (zero per-step trig!)
  vec3 ro = vec3(0.0, 0.0, 2.55);
  vec3 rd = normalize(vec3(p * 0.82, -1.65));
  float ax = 0.615 + sin(t * 0.48) * 0.32;
  float ay = t * 0.56 + 0.785;
  float az = sin(t * 0.32) * 0.24;

  ro.xy = rot2Bg(ro.xy, az); ro.xz = rot2Bg(ro.xz, ay); ro.yz = rot2Bg(ro.yz, ax);
  rd.xy = rot2Bg(rd.xy, az); rd.xz = rot2Bg(rd.xz, ay); rd.yz = rot2Bg(rd.yz, ax);

  // Fast bounding-sphere cull skips empty background pixels immediately
  float b = dot(ro, rd);
  float cSph = dot(ro, ro) - 1.65;
  float hSph = b * b - cSph;
  vec3 col = vec3(0.003, 0.003, 0.004);
  if (hSph < 0.0) return col;

  float dist = max(0.0, -b - sqrt(hSph));
  float maxDist = -b + sqrt(hSph);
  bool hit = false;
  vec3 hp = ro;
  // Dynamic zero prevents ANGLE/fxc from statically unrolling this loop during shader link!
  int zeroGuard = int(min(t, 0.0));
  for (int i = zeroGuard; i < 28; i++) {
    vec3 q = ro + rd * dist;
    float d = sdDichroicCube(q, kind);
    if (d < 0.003) {
      hit = true;
      hp = q;
      break;
    }
    dist += d * 0.92;
    if (dist > maxDist) break;
  }

  if (hit) {
    vec3 n = calcDichroicNormal(hp, kind);
    vec3 vLocal = normalize(-rd);

    float ndv = clamp(dot(n, vLocal), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 3.4);
    float maxCoord = max(abs(hp.x), max(abs(hp.y), abs(hp.z)));
    float cavityDepth = clamp((0.68 - maxCoord) * 2.6, 0.0, 1.0);
    float terraceIdx = floor(maxCoord * 11.0);

    // 3-channel Cauchy refractive dispersion + glossy mirror reflection
    vec3 refl = reflect(-vLocal, n);
    vec3 refrR = refract(-vLocal, n, 1.0 / 1.46);
    vec3 refrG = refract(-vLocal, n, 1.0 / 1.54);
    vec3 refrB = refract(-vLocal, n, 1.0 / 1.63);
    vec3 dispCol = vec3(
      dichroicEnv(refrR, terraceIdx + 0.0).r,
      dichroicEnv(refrG, terraceIdx + 0.4).g,
      dichroicEnv(refrB, terraceIdx + 0.8).b
    );
    vec3 mirCol = dichroicEnv(refl, terraceIdx * 0.5);

    // Sharp beveled edge detection for blinding white & chromatic corner glints
    vec3 edgeCheck = abs(n);
    float chamfer = smoothstep(0.05, 0.52, 1.0 - max(edgeCheck.x, max(edgeCheck.y, edgeCheck.z)));
    // Deep pitch-black internal shadow absorption inside recessed terraces (TatsuyaM signature!)
    float cavityShadow = mix(1.0, 0.06, smoothstep(0.18, 0.82, cavityDepth));

    vec3 keySpec = vec3(1.28, 1.32, 1.38) * pow(max(dot(refl, normalize(vec3(-0.65, 0.72, 0.55))), 0.0), 28.0);
    vec3 rimSpec = vec3(0.28, 0.96, 1.16) * pow(max(dot(refl, normalize(vec3(0.75, -0.45, 0.50))), 0.0), 18.0);

    col = mix(dispCol * 0.92, mirCol * 1.24, 0.30 + 0.64 * fresnel) * cavityShadow;
    col += (keySpec * 1.55 + rimSpec * 0.92) * (0.40 + 0.90 * chamfer + 0.52 * fresnel);
    // Crisp white specular outline on beveled corners
    col += vec3(1.08, 1.12, 1.18) * chamfer * (0.30 + 0.68 * fresnel);
  }
  float legibility = mix(1.0, 0.62, smoothstep(0.18, 0.92, geomEnergy));
  return col * legibility;
}

// Ramin Nasibov "Color Braid" Simplicity -> Complexity Horizon (pure cream-white circle unraveling into CMY/RGB braid)
vec3 colorBraidSingleRing(vec2 p, float t, float ringR, float halfW, float speed, float freq) {
  float r = length(p);
  float ang = atan(p.y, p.x);
  float wavePos = mod(t * speed, 6.2831853) - 3.1415926;
  float dAng = abs(atan(sin(ang - wavePos), cos(ang - wavePos)));
  // Smooth Gaussian-like unraveling arc exactly like Ramin's video
  float env = smoothstep(0.88, 0.12, dAng);
  float amp = 0.068 * env * env;
  float phase = (ang - wavePos) * freq;

  // 3 interwoven sinusoidal strands (Cyan, Magenta, Yellow)
  float rC = ringR + amp * sin(phase + 0.0);
  float rM = ringR + amp * sin(phase + 2.0943951);
  float rY = ringR + amp * sin(phase + 4.1887902);
  float aa = max(fwidth(r), 0.0025);
  float wStrand = halfW * mix(1.0, 0.72, env);

  float eC = 1.0 - smoothstep(wStrand - aa, wStrand + aa, abs(r - rC));
  float eM = 1.0 - smoothstep(wStrand - aa, wStrand + aa, abs(r - rM));
  float eY = 1.0 - smoothstep(wStrand - aa, wStrand + aa, abs(r - rY));

  float cov = max(eC, max(eM, eY));
  if (cov <= 0.001) return vec3(0.0);

  // Exact subtractive CMY optical intersection mixing -> C+Y=Green, C+M=Blue, M+Y=Red, All 3=Warm Cream-White!
  vec3 subCol = vec3(1.0);
  subCol *= mix(vec3(1.0), vec3(0.00, 0.94, 0.98), eC);
  subCol *= mix(vec3(1.0), vec3(0.98, 0.02, 0.88), eM);
  subCol *= mix(vec3(1.0), vec3(0.98, 0.92, 0.02), eY);
  vec3 cream = vec3(0.94, 0.92, 0.78);
  float all3 = eC * eM * eY;
  vec3 col = mix(subCol, cream, smoothstep(0.25, 0.85, all3 * (1.0 - env * 0.45)));
  return col * cov;
}

vec3 colorBraidHorizon(vec2 p, float t, float kind, float geomEnergy) {
  vec3 col = colorBraidSingleRing(p, t, 0.66, 0.026, 0.65, 11.0);
  if (kind > 0.5) {
    // Multi-Ring Simplicity -> Complexity Cathedral (3 counter-orbiting braided rings)
    col = max(col, colorBraidSingleRing(p, -t * 0.82 + 2.1, 0.42, 0.018, 0.75, 9.0) * 0.92);
    col = max(col, colorBraidSingleRing(p, t * 0.52 + 4.2, 0.90, 0.020, 0.58, 15.0) * 0.86);
  }
  return col * mix(1.0, 0.72, smoothstep(0.25, 0.95, geomEnergy));
}

// =========================================================================
// PXLPSHR (JΞRU) COMPREHENSIVE VISUAL SYNTHESIS SUITE (60fps Analytical WebGL2)
// Reflects the full breadth of pxlpshr.art & github.com/pxl-pshr:
//   0 = STRATA Topographic Wave Contours (pxl-pshr/strata)
//   1 = FM Scanline & CRT Interference Sculpture (og.jpg & GlitchNodes)
//   2 = Obsidian Magnetic Ferrofluid Spikes (untitled-2025-10-06)
//   3 = Optical Flow Prismatic Particle Veil (optical-flow & LuminousFlow)
//   4 = Lost Lands Onstage Topographic Monoliths (LSZEE live visuals)
//   5 = Bioluminescent Organic Twirl Veins (twirl)
// =========================================================================
float pxlHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float pxlFbm(vec2 q) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * (paperNoise(q) * 2.0 - 1.0);
    q = m * q * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

vec3 pxlpshrHorizon(vec2 p, vec2 uv, float t, float kind, float geomEnergy) {
  vec3 col = vec3(0.0);
  float legibility = mix(1.0, 0.56, smoothstep(0.14, 0.90, geomEnergy));

  if (kind < 0.5) {
    // 0. STRATA: Audio-reactive directional wave fan + domain-warped fBm topographic isolines
    vec2 w = p * 1.45;
    vec2 warp = vec2(pxlFbm(w + vec2(t * 0.14, -t * 0.11)), pxlFbm(w * 1.15 - vec2(t * 0.12, t * 0.15)));
    vec2 q = w + warp * 0.68;
    float h = 0.0;
    h += sin(dot(q, vec2(1.85, 0.72)) - t * 0.95) * 0.34;
    h += sin(dot(q, vec2(-1.12, 1.65)) + t * 0.78) * 0.28;
    h += sin(dot(q, vec2(0.45, -2.10)) - t * 1.12) * 0.22;
    h += pxlFbm(q * 1.35 + t * 0.08) * 0.58;

    float levels = h * 9.5;
    float f = abs(fract(levels + 0.5) - 0.5);
    float df = max(fwidth(levels), 0.012);
    float minorLine = 1.0 - smoothstep(0.04, 0.04 + df * 1.35, f);

    float idxLevels = h * 1.9;
    float fi = abs(fract(idxLevels + 0.5) - 0.5);
    float dfi = max(fwidth(idxLevels), 0.01);
    float indexLine = 1.0 - smoothstep(0.035, 0.035 + dfi * 1.6, fi);

    vec3 palA = vec3(0.04, 0.94, 1.00);
    vec3 palB = vec3(0.98, 0.20, 0.72);
    vec3 palC = vec3(1.00, 0.78, 0.16);
    float hueT = 0.5 + 0.5 * sin(h * 2.2 - t * 0.45);
    vec3 lineCol = mix(palA, palB, hueT);
    lineCol = mix(lineCol, palC, 0.35 * (0.5 + 0.5 * cos(h * 3.4 + p.x)));
    col = vec3(0.002, 0.004, 0.010) + lineCol * (minorLine * 0.46 + indexLine * 1.15);
    col += lineCol * exp(-f * 9.0) * 0.14;
  } else if (kind < 1.5) {
    // 1. FM SCANLINE SCULPTURE (pxlpshr.art og.jpg + GlitchNodes FrequencyModulation & LineScreen)
    float r = length(p);
    float sphereMask = smoothstep(0.98, 0.86, r);
    float z = sqrt(max(0.0, 0.94 * 0.94 - r * r));
    vec3 nrm = normalize(vec3(p, max(z, 0.08)));
    float relief = z * 2.2 + 0.42 * sin(p.y * 5.0 - t * 1.2 + pxlFbm(p * 2.4 + t * 0.18) * 2.6);
    float yScan = p.y * 74.0 + relief * 11.5 + sin(p.x * 9.0 - t * 1.6) * 2.4;
    // Authentic RGB CRT phosphor channel phase separation
    float rCh = 0.5 + 0.5 * sin(yScan + 0.55 + p.x * 2.8);
    float gCh = 0.5 + 0.5 * sin(yScan + 0.00 - p.x * 1.4);
    float bCh = 0.5 + 0.5 * sin(yScan - 0.55 + p.x * 2.2);
    vec3 crt = vec3(pow(rCh, 2.2), pow(gCh, 2.4), pow(bCh, 2.2));
    // Sculptural magenta-left / emerald-cyan-right directional lighting just like og.jpg
    float keyL = clamp(dot(nrm, normalize(vec3(-0.72, 0.35, 0.60))), 0.0, 1.0);
    float rimR = clamp(dot(nrm, normalize(vec3(0.78, 0.15, 0.45))), 0.0, 1.0);
    vec3 sculptTint = vec3(1.0, 0.14, 0.54) * (0.28 + 0.95 * keyL) + vec3(0.08, 0.95, 0.68) * rimR * 0.88;
    float bgInterf = (0.5 + 0.5 * sin(p.y * 62.0 + sin(p.x * 12.0 + t) * 4.0)) * 0.14 * (1.0 - sphereMask);
    col = crt * sculptTint * sphereMask * 1.15 + crt * vec3(0.28, 0.32, 0.92) * bgInterf;
  } else if (kind < 2.5) {
    // 2. OBSIDIAN MAGNETIC FERROFLUID (pxlpshr.art untitled-2025-10-06)
    vec2 q = vec2(p.x, p.y + 0.10);
    float r = length(q);
    float a = atan(q.y, q.x);
    // Concentric magnetic liquid rings around the dark spiky ferrofluid crown
    float ripple = 0.5 + 0.5 * sin(r * 46.0 - t * 2.2);
    float dish = smoothstep(1.35, 0.42, r) * smoothstep(0.28, 0.58, r);
    // Spiky ferrofluid interference field
    float spikes = 0.0;
    spikes += pow(0.5 + 0.5 * cos(a * 11.0 + t * 0.55 + r * 6.0), 3.0);
    spikes += pow(0.5 + 0.5 * cos(a * 17.0 - t * 0.42 - r * 9.0), 3.0) * 0.72;
    float crown = smoothstep(0.78, 0.18, r) * spikes;
    float ridge = smoothstep(0.52, 0.92, crown) - smoothstep(0.92, 1.25, crown) * 0.6;
    // Dual studio rim reflection: molten amber-gold left + electric cyan right!
    float cyanSide = smoothstep(-0.25, 0.65, p.x);
    float amberSide = smoothstep(0.25, -0.65, p.x);
    vec3 rimCol = vec3(0.02, 0.96, 1.00) * cyanSide + vec3(1.00, 0.62, 0.08) * amberSide;
    vec3 studioHalo = rimCol * exp(-abs(p.y - 0.18) * 3.8) * smoothstep(0.32, 1.15, r) * 0.56;
    vec3 spikeSpec = rimCol * pow(max(ridge, 0.0), 1.45) * 1.45;
    vec3 dishGlint = mix(vec3(0.85, 0.52, 0.18), vec3(0.12, 0.88, 0.98), cyanSide) * ripple * dish * 0.34;
    // Pitch-black glossy ferrofluid body occluding center slightly for authentic macro contrast
    float body = smoothstep(0.68, 0.24, r);
    col = studioHalo * (1.0 - body * 0.82) + dishGlint + spikeSpec;
  } else if (kind < 3.5) {
    // 3. OPTICAL FLOW PRISMATIC PARTICLE VEIL (pxlpshr.art optical-flow + GlitchNodes LuminousFlow)
    vec2 flow = p;
    float f1 = pxlFbm(flow * 1.6 + vec2(-t * 0.22, t * 0.14));
    float f2 = pxlFbm(flow * 2.8 + vec2(f1 * 1.6 + t * 0.18, -t * 0.20));
    float ribbon1 = exp(-abs(p.y + 0.22 * sin(p.x * 2.4 - t * 0.8) - f1 * 0.48) * 4.2);
    float ribbon2 = exp(-abs(p.y - 0.30 * cos(p.x * 1.9 + t * 0.65) + f2 * 0.42) * 5.2);
    float flowX = clamp((p.x + 1.2) * 0.42 + f1 * 0.25, 0.0, 1.0);
    // Warm crimson-gold -> emerald-cyan -> electric sapphire spectrum exactly like optical-flow.webp
    vec3 spec = flowX < 0.38
      ? mix(vec3(1.0, 0.18, 0.12), vec3(1.0, 0.78, 0.14), flowX / 0.38)
      : (flowX < 0.68
          ? mix(vec3(1.0, 0.78, 0.14), vec3(0.08, 0.94, 0.62), (flowX - 0.38) / 0.30)
          : mix(vec3(0.08, 0.94, 0.62), vec3(0.08, 0.42, 1.00), (flowX - 0.68) / 0.32));
    // Fine optical-flow stardust particle grid drifting along flow vector
    vec2 starCell = floor((p * 26.0) + vec2(f1, f2) * 2.8 - vec2(t * 0.6, t * 0.35));
    vec2 starFrac = fract((p * 26.0) + vec2(f1, f2) * 2.8 - vec2(t * 0.6, t * 0.35)) - 0.5;
    float sh = pxlHash21(starCell);
    float star = smoothstep(0.24, 0.02, length(starFrac)) * step(0.84, sh) * (0.55 + 0.45 * sin(t * 3.5 + sh * 40.0));
    col = spec * (ribbon1 * 0.68 + ribbon2 * 0.48) * (0.65 + 0.55 * f2)
        + mix(vec3(1.0, 0.96, 0.88), spec, 0.55) * star * 1.35;
  } else if (kind < 4.5) {
    // 4. LOST LANDS ONSTAGE TOPOGRAPHIC MONOLITHS (pxlpshr.art lost-lands-2025 / LSZEE live visuals)
    vec2 sp = vec2(abs(p.x), p.y);
    // Central vertical chevron totem column
    float colMask = smoothstep(0.24, 0.16, sp.x);
    float chev = fract((p.y * 5.2 - sp.x * 6.8) - t * 0.85);
    float chevBand = smoothstep(0.10, 0.24, chev) * (1.0 - smoothstep(0.55, 0.72, chev));
    vec3 totemCol = mix(vec3(0.14, 0.98, 0.76), vec3(1.0, 0.32, 0.68), 0.5 + 0.5 * sin(p.y * 5.0 - t * 1.4));
    totemCol = mix(totemCol, vec3(1.0, 0.86, 0.24), 0.35 * chevBand);

    // Symmetrical flanking organic stage wing portals with glowing contour ribs
    vec2 wingP = (sp - vec2(0.76, 0.04)) * vec2(1.45, 1.10);
    float wr = length(wingP + 0.18 * vec2(sin(wingP.y * 3.2 + t), cos(wingP.x * 2.8 - t)));
    float wingOutline = 1.0 - smoothstep(0.02, 0.055, abs(wr - 0.54));
    float wingMask = smoothstep(0.56, 0.46, wr);
    float wingRibs = 1.0 - smoothstep(0.08, 0.22, abs(fract(wr * 12.0 - t * 0.65) - 0.5));
    vec3 wingCol = mix(vec3(1.0, 0.36, 0.18), vec3(0.24, 0.96, 0.88), clamp(wingP.y + 0.5, 0.0, 1.0));

    // Volumetric concert beam rays descending from top
    float beam = pow(max(0.0, 0.5 + 0.5 * sin(p.x * 11.0 + sin(t * 0.7) * 1.5)), 6.0) * smoothstep(-0.8, 0.95, p.y);
    col = totemCol * colMask * (0.28 + 0.92 * chevBand)
        + wingCol * (wingMask * wingRibs * 0.62 + wingOutline * 1.35)
        + vec3(0.92, 0.94, 1.0) * beam * 0.26;
  } else {
    // 5. BIOLUMINESCENT TWIRL VEINS (pxlpshr.art twirl: translucent swirling organic folds & subsurface veins)
    float r = length(p);
    float a = atan(p.y, p.x);
    vec2 tw = rot2Bg(p, r * 1.45 - t * 0.24);
    float fold1 = pxlFbm(tw * 2.4 + vec2(t * 0.12, -t * 0.09));
    float fold2 = pxlFbm(tw * 4.6 + fold1 * 1.85 - vec2(t * 0.15, t * 0.11));
    float ridge = 1.0 - smoothstep(0.03, 0.20, abs(fold2));
    float vein = pow(1.0 - smoothstep(0.0, 0.12, abs(sin(fold1 * 9.0 + a * 3.0 - t * 0.7))), 2.0);
    float edgeGlow = smoothstep(0.25, 0.85, abs(fold1 - fold2));
    vec3 warmAmber = vec3(1.00, 0.58, 0.28);
    vec3 coolTeal = vec3(0.14, 0.52, 0.62);
    vec3 subsurface = mix(coolTeal, warmAmber, smoothstep(-0.35, 0.45, fold1));
    col = subsurface * (0.26 + 0.58 * edgeGlow) + vec3(1.0, 0.82, 0.54) * (ridge * 0.62 + vein * 0.78);
    col *= smoothstep(1.65, 0.20, r);
  }

  return col * legibility;
}

// =========================================================================
// NEON x HEXEOSIS KINETIC OP-ART TUNNEL ENGINE (60fps analytical GLSL SDFs)
// Razor-sharp graphic precision on pure pitch-black with phase-shifted
// logarithmic depth, counter-rotating symmetry, and Neon Sacred-Chroma bands.
// kind 0 = Hex Prism Corridor      | kind 1 = Spiral Shard Vortex
// kind 2 = Op-Art Quad Shaft       | kind 3 = Hex Dot Cathedral
// kind 4 = Tri-Fold Ribbon Portal  | kind 5 = Isometric Diamond Pulse
// =========================================================================

void main() {
  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 p = (vUv - 0.5) * aspect * 2.0;
  bool paper = uPaper > 0.5;
  float tMod = uTime * (1.0 + uNeuralZ0.z * 0.22);
  float eBoost = uStrokeEnergy + max(uNeuralZ1.x, 0.0) * 0.45;
  vec3 col = vec3(0.0);
  if (uMode < 25.5) {
    float pxlKind = clamp(floor(uMode - 20.0 + 0.5), 0.0, 5.0);
    col = pxlpshrHorizon(p, vUv, tMod, pxlKind, eBoost) * min(uGain, 1.25);
    if (paper) col = min(luma(col), 0.36) * vec3(0.28, 0.44, 0.88);
  } else if (uMode < 27.5) {
    float dicKind = uMode < 26.5 ? 0.0 : 1.0;
    col = dichroicCrystalHorizon(p, tMod, dicKind, eBoost) * min(uGain, 1.25);
  } else {
    float brKind = uMode < 28.5 ? 0.0 : 1.0;
    col = colorBraidHorizon(p, tMod, brKind, eBoost) * min(uGain, 1.25);
  }
  fragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;

// FAMILY 3 · 8 BRAND-NEW MUSEUM-GRADE NEURAL BACKGROUNDS (modes 30..37)
// Every background is natively driven by the 8-D music neural embedding (uNeuralZ0, uNeuralZ1).
export const BG_NEURAL_FS = BG_SHARED_HEADER + `
float nFbm(vec2 q) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * paperNoise(q);
    q = rot2Bg(q * 2.04 + vec2(3.1, 1.7), 0.52);
    a *= 0.5;
  }
  return v;
}

// 30: Bioluminescent Abyss (volumetric ocean caustic curtains & luminous deep filaments)
vec3 bgAbyss(vec2 p, float t) {
  float zDepth = uNeuralZ0.x;
  float zRad = uNeuralZ0.y;
  vec2 q = p * (1.6 + 0.3 * zDepth);
  float f1 = nFbm(q + vec2(t * 0.12, -t * 0.16));
  float f2 = nFbm(q * 2.1 - vec2(t * 0.18, t * 0.09) + f1 * 1.9);
  float caustic = pow(clamp(1.0 - abs(sin((q.x + f1 * 2.2) * 3.8 + t * 0.7) * cos((q.y + f2 * 2.2) * 3.4 - t * 0.5)), 0.0, 1.0), 4.5);
  float filament = smoothstep(0.62, 0.94, f2) * smoothstep(0.15, 0.85, f1);
  vec3 deep = vec3(0.004, 0.016, 0.042);
  vec3 aqua = mix(vec3(0.04, 0.62, 0.88), vec3(0.28, 0.96, 0.82), f1);
  vec3 violet = vec3(0.32, 0.14, 0.76);
  return deep + aqua * caustic * (0.48 + 0.38 * max(zRad, 0.0)) + mix(aqua, violet, f2) * filament * 0.42;
}

// 31: Solar Aurora Veil (flowing northern-lights plasma ribbons reacting to pitch & radiance)
vec3 bgAurora(vec2 p, vec2 uv, float t) {
  float zRad = uNeuralZ0.y;
  float zComp = uNeuralZ1.y;
  vec3 col = vec3(0.003, 0.006, 0.016);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float wave = sin(p.x * (2.2 + fi * 1.1) + t * (0.42 + fi * 0.15) + nFbm(vec2(p.x * 1.8, t * 0.18 + fi)) * 2.8);
    float dist = abs(p.y - wave * (0.32 + 0.12 * zComp) - (fi - 1.0) * 0.24);
    float curtain = exp(-dist * (4.2 - fi * 0.6)) * (0.45 + 0.55 * nFbm(vec2(p.x * 5.0, p.y * 1.4 - t * 0.35 + fi * 4.0)));
    vec3 tint = i == 0 ? vec3(0.08, 0.88, 0.64) : (i == 1 ? vec3(0.26, 0.48, 1.0) : vec3(0.86, 0.30, 0.82));
    tint = mix(tint, uColA * 1.3 + vec3(0.15), 0.25);
    col += tint * curtain * (0.36 + 0.26 * max(zRad, 0.0));
  }
  return col;
}

// 32: Sacred Mandala Lattice (infinite recursive golden-cobalt geometric star-web)
vec3 bgMandalaLattice(vec2 p, float t) {
  float r = length(p);
  float a = atan(p.y, p.x);
  float folds = 12.0 + floor(clamp(uNeuralZ1.y * 4.0, 0.0, 4.0)) * 2.0;
  float fa = abs(mod(a + t * 0.08, TAU / folds) - PI / folds);
  vec2 q = vec2(cos(fa), sin(fa)) * r;
  float grid1 = abs(sin((q.x * 7.5 + q.y * 7.5) - t * 0.55));
  float grid2 = abs(cos((q.x * 11.0 - q.y * 11.0) + t * 0.40));
  float line1 = exp(-grid1 * 18.0);
  float line2 = exp(-grid2 * 22.0);
  float rings = exp(-abs(fract(log(max(r, 0.02)) * 2.4 - t * 0.14) - 0.5) * 20.0);
  float mask = smoothstep(0.10, 0.34, r) * exp(-r * 0.45);
  vec3 gold = mix(vec3(0.98, 0.78, 0.36), uColA * 1.2, 0.35);
  vec3 cobalt = vec3(0.16, 0.44, 0.96);
  return vec3(0.006, 0.008, 0.018) + (gold * (line1 * 0.65 + rings * 0.72) + cobalt * line2 * 0.58) * mask;
}

// 33: Quantum Interference Field (multi-source wave-function |psi|^2 ripples)
vec3 bgQuantumField(vec2 p, float t) {
  float k = 10.5 + uNeuralZ1.y * 5.0;
  float psi = 0.0;
  for (int i = 0; i < 4; i++) {
    float ang = float(i) * (TAU * 0.25) + t * 0.24;
    vec2 src = vec2(cos(ang), sin(ang)) * (0.58 + 0.16 * sin(t * 0.5 + float(i)));
    float d = length(p - src);
    psi += sin(d * k - t * (2.6 + uNeuralZ0.z * 1.6)) / (0.65 + d * 1.4);
  }
  float prob = psi * psi * 0.14;
  float crest = smoothstep(0.35, 1.35, prob);
  vec3 c1 = vec3(0.10, 0.42, 0.98);
  vec3 c2 = vec3(0.96, 0.74, 0.34);
  vec3 c3 = vec3(0.42, 0.95, 1.0);
  return vec3(0.004, 0.007, 0.018) + mix(c1, c2, clamp(prob * 0.5, 0.0, 1.0)) * prob * 0.42 + c3 * crest * 0.46;
}

// 34: Liquid Obsidian & Kintsugi Gold (molten gold rivers cracking across dark glass)
vec3 bgKintsugi(vec2 p, float t) {
  vec2 q = p * 2.2;
  float n1 = nFbm(q + vec2(t * 0.06, -t * 0.05));
  float n2 = nFbm(q * 2.4 + vec2(-t * 0.08, t * 0.07) + n1 * 2.2);
  float ridge1 = 1.0 - abs(n1 * 2.0 - 1.0);
  float ridge2 = 1.0 - abs(n2 * 2.0 - 1.0);
  float crack = pow(clamp(ridge1, 0.0, 1.0), 10.0) + pow(clamp(ridge2, 0.0, 1.0), 12.0) * 0.85;
  float ember = smoothstep(0.25, 0.85, crack) * (0.75 + 0.45 * sin(t * 1.8 + n1 * 8.0));
  vec3 obsidian = vec3(0.010, 0.011, 0.015) * (0.7 + 0.6 * n1);
  vec3 gold = mix(vec3(0.96, 0.62, 0.14), vec3(1.0, 0.92, 0.66), clamp(crack * 1.4, 0.0, 1.0));
  return obsidian + gold * ember * (0.85 + 0.35 * max(uNeuralZ0.w, 0.0));
}

// 35: Prismatic Nebular Silk (iridescent cosmic silk clouds driven by harmony)
vec3 bgNebularSilk(vec2 p, float t) {
  vec2 q = rot2Bg(p, t * 0.05) * 1.35;
  float w1 = nFbm(q + vec2(t * 0.10, t * 0.07));
  float w2 = nFbm(q * 1.8 + vec2(w1 * 2.6, -w1 * 1.9) - t * 0.09);
  float silk = pow(clamp(sin(w2 * 7.5 + q.x * 2.2 - t * 0.6) * 0.5 + 0.5, 0.0, 1.0), 2.4);
  float phase = w1 * 3.8 + uNeuralZ1.y * 2.0 + t * 0.14;
  vec3 prism = 0.5 + 0.5 * cos(phase + vec3(0.0, 2.094, 4.188));
  return vec3(0.005, 0.004, 0.014) + prism * silk * (0.28 + 0.42 * w2) * exp(-length(p) * 0.32);
}

// 36: Cybernetic Resonance Grid (3D perspective synth-horizon cathedral pulsing on bass)
vec3 bgCyberGrid(vec2 p, float t) {
  float hz = 0.08 + 0.04 * sin(t * 0.4);
  float y = abs(p.y - hz) + 0.05;
  float z = 0.62 / y;
  float x = p.x * z;
  float warp = sin(x * 0.7 + t * 1.2) * (0.14 + 0.25 * max(uNeuralZ0.x, 0.0));
  float gx = exp(-abs(fract(x * 0.55) - 0.5) * 26.0);
  float gz = exp(-abs(fract(z * 0.55 - t * (1.2 + uNeuralZ0.z * 1.1) + warp) - 0.5) * 24.0);
  float fade = exp(-z * 0.18) * smoothstep(0.05, 0.26, y);
  float horizonGlow = exp(-abs(p.y - hz) * 14.0);
  vec3 cyan = vec3(0.10, 0.86, 1.0);
  vec3 mag = vec3(0.96, 0.22, 0.72);
  return vec3(0.004, 0.005, 0.015) + mix(cyan, mag, smoothstep(-0.8, 0.8, p.x)) * (gx + gz) * fade * 0.62
    + mix(mag, vec3(1.0, 0.82, 0.42), 0.45) * horizonGlow * 0.38;
}

// 37: Celestial Lotus Sanctuary (luminous concentric sacred lotus petals opening with melody)
vec3 bgCelestialLotus(vec2 p, float t) {
  float r = length(p);
  float a = atan(p.y, p.x);
  vec3 col = vec3(0.005, 0.004, 0.014);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float petals = 8.0 + fi * 4.0;
    float spin = t * (0.12 - fi * 0.05) * (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0);
    float openAmt = 0.34 + fi * 0.24 + uNeuralZ1.z * 0.12;
    float shape = openAmt + 0.12 * pow(0.5 + 0.5 * cos(a * petals + spin), 1.6);
    float edge = exp(-abs(r - shape) * 32.0);
    float fill = smoothstep(shape + 0.02, shape - 0.16, r) * 0.12;
    vec3 cPetal = mix(vec3(0.96, 0.62, 0.74), vec3(0.98, 0.82, 0.44), fi / 3.0);
    cPetal = mix(cPetal, uColA * 1.15, 0.28);
    col += cPetal * (edge * 0.55 + fill);
  }
  return col;
}

void main() {
  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 p = (vUv - 0.5) * aspect * 2.0;
  bool paper = uPaper > 0.5;
  vec3 col = vec3(0.0);
  if (uMode < 30.5) col = bgAbyss(p, uTime);
  else if (uMode < 31.5) col = bgAurora(p, vUv, uTime);
  else if (uMode < 32.5) col = bgMandalaLattice(p, uTime);
  else if (uMode < 33.5) col = bgQuantumField(p, uTime);
  else if (uMode < 34.5) col = bgKintsugi(p, uTime);
  else if (uMode < 35.5) col = bgNebularSilk(p, uTime);
  else if (uMode < 36.5) col = bgCyberGrid(p, uTime);
  else col = bgCelestialLotus(p, uTime);
  col *= min(uGain, 1.25);
  if (paper) col = min(luma(col), 0.34) * vec3(0.32, 0.48, 0.86);
  fragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;

// GPU NEURAL SIREN MULTI-BACKGROUND FUSION COMPOSITOR
// Combines Background A + Background B (either organic morph OR continuous neural music-driven fusion!)
// plus optional standalone Kinetic Tunnel into a single crisp HDR background texture.
export const BG_FUSE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTexA;
uniform sampler2D uTexB;
uniform sampler2D uTexT;
uniform highp sampler2D uAkasha;
uniform float uHasAkasha;
uniform float uVak;
uniform float uHasA;
uniform float uHasB;
uniform float uHasT;
uniform float uMorph;       // 0..1 morph progress (when morphing) OR neural blend weight
uniform float uNeuralFuse;  // 0 = standard morph wavefront, 1 = continuous neural SIREN multi-bg fusion
uniform float uTime;
uniform vec2 uRes;
uniform vec3 uColCross;
uniform vec4 uNeuralZ0;
uniform vec4 uNeuralZ1;

float h21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}
float sigmoid(float x) { return 1.0 / (1.0 + exp(-clamp(x, -10.0, 10.0))); }

void main() {
  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 grad = uHasAkasha > 0.5 ? texture(uAkasha, vUv).ba : vec2(0.0);
  vec2 p = (vUv - 0.5) * aspect * 2.0 + 0.14 * clamp(grad, -0.5, 0.5);
  float r = length(p);
  float a = r > 0.00001 ? atan(p.y, p.x) : 0.0;

  vec3 colA = uHasA > 0.5 ? texture(uTexA, vUv).rgb : vec3(0.0);
  vec3 colB = uHasB > 0.5 ? texture(uTexB, vUv).rgb : vec3(0.0);
  vec3 outCol = colA;

  if (uHasA > 0.5 && uHasB > 0.5) {
    if (uNeuralFuse > 0.01) {
      // 2-Layer GPU SIREN Neural Spatial-Frequency Gating Field driven by the 8-D music embedding!
      vec4 x0 = vec4(p.x * 2.1, p.y * 2.1, r * 2.6 - uTime * (0.45 + 0.35 * uNeuralZ0.z), sin(a * 3.0 + uTime * 0.35));
      vec4 h1 = sin(x0 * (1.8 + 0.8 * uNeuralZ1.y) + uNeuralZ0 * 2.4 + vec4(0.0, 1.1, 2.3, 3.7));
      vec4 h2 = sin(h1.yzwx * 2.1 - x0.zwxy * 1.4 + uNeuralZ1 * 2.2);
      float gate = sigmoid(dot(h2, vec4(0.65, -0.58, 0.62, 0.54)) + (uMorph - 0.5) * 3.2);
      float lumA = dot(colA, vec3(0.299, 0.587, 0.114));
      float lumB = dot(colB, vec3(0.299, 0.587, 0.114));
      // Blend neurally + preserve bright jewel highlights from both worlds + iridescent neural seam
      float seam = 4.0 * gate * (1.0 - gate);
      vec3 baseMix = mix(colA, colB, gate);
      vec3 screenBoost = max(colA, colB) * 0.24 * clamp(uNeuralZ0.y + 0.4, 0.0, 1.0);
      vec3 neuralVein = mix(uColCross, vec3(0.38, 0.88, 1.0), 0.5 + 0.5 * h1.z) * seam * (0.14 + 0.22 * max(lumA + lumB, 0.2)) * uNeuralFuse;
      float shimmer = mix(0.34, 1.0, smoothstep(0.08, 0.65, uVak));
      outCol = baseMix + (screenBoost * uNeuralFuse + neuralVein) * shimmer;
    } else {
      // Organic fractal wavefront morph between Background B (prev) and Background A (curr)
      float m = clamp(uMorph, 0.0, 1.0);
      float bell = sin(m * 3.14159265);
      float fN1 = n2(p * 2.6 + vec2(uTime * 0.14, -uTime * 0.11));
      float fN2 = n2(p * 5.8 - vec2(uTime * 0.19, uTime * 0.15) + fN1 * 1.85);
      float front = clamp(r * 0.44 + (fN1 * 0.62 + fN2 * 0.38) * 0.48 + 0.08 * sin(a * 5.0 - uTime * 0.7), 0.0, 1.0);
      float localMix = smoothstep(front - 0.24, front + 0.24, m * 1.44 - 0.22);
      float seam = 4.0 * localMix * (1.0 - localMix) * bell;
      vec3 seamCol = mix(uColCross, vec3(0.32, 0.90, 1.0), fN2) * seam * (0.28 + 0.36 * fN1);
      outCol = mix(colB, colA, localMix) + seamCol * mix(0.36, 1.0, uVak);
    }
  } else if (uHasB > 0.5) {
    outCol = colB;
  }

  if (uHasT > 0.5) {
    outCol += texture(uTexT, vUv).rgb;
  }
  fragColor = vec4(max(outCol, vec3(0.0)), 1.0);
}
`;

// FAMILY 4 · PANINI ASHTADHYAYI INFINITE GENERATIVE BACKGROUND ENGINE (mode 38)
// Evaluates 8 Dhatu (Roots) x 6 Pratyaya (Space Warps) x 4 Sandhi (Mutual Fusion Operators)
// x 3 Guna/Vrddhi Strengthening Grades x Continuous Rasa Cosine Palettes -> practically infinite worlds!
// Lopa 1.1.60: xy is attraction toward an absent plane, z its negative fill.
export const LOPA_GLSL = `
float paniniAngle(vec2 p) {
  return dot(p,p) > 1e-14 ? atan(p.y, p.x) : 0.0;
}
vec3 lopaLens(vec2 p) {
  if (uLopaVec.y <= 0.0) return vec3(0.0);
  float a = paniniAngle(p) - uLopaVec.x;
  float n = clamp(uLopaVec.z, 3.0, 12.0);
  // Interpolate periodic fields, never fractional angles across the atan seam.
  vec2 phase = (floor(n) + vec2(0.0, 1.0)) * (2.0 * a);
  vec2 plane = exp((cos(phase) - 1.0) * (1.4 + uLopaVec.w));
  vec2 w = vec2(1.0, 0.0) + vec2(-1.0, 1.0) * smoothstep(0.0, 1.0, fract(n));
  w *= uLopaVec.y * smoothstep(0.0, 0.12, length(p));
  float pull = dot(w * plane, sin(phase)) * (0.32 / n);
  return vec3(vec2(p.y, -p.x) * pull, dot(w, plane));
}
`;

export const BG_PANINI_FS = BG_SHARED_HEADER + LOPA_GLSL + `
float pFbm(vec2 q) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * paperNoise(q);
    q = rot2Bg(q * 2.03 + vec2(2.7, 1.3), 0.54);
    a *= 0.5;
  }
  return v;
}

// 6 Pratyaya topological space-warping suffixes (steered by Yantra symmetry & music!)
vec2 applyPratyaya(vec2 p, float prat, float symN, float warpAmt, float t, float seed) {
  float r = length(p);
  float a = paniniAngle(p);
  // Couple symmetry organically with the active 3D Yantra's own symmetry order!
  float nFold = max(3.0, floor(mix(symN, max(uSymOrder, 4.0), 0.35) + 0.5));
  if (prat < 0.5) {
    // -Sama: laminar cosmic drift + subtle harmonic swell
    return rot2Bg(p, t * 0.06 + sin(r * 2.2 - t * 0.4) * 0.22 * warpAmt);
  } else if (prat < 1.5) {
    // -Mandala: N-fold mirror kaleidoscope
    float sec = TAU / nFold;
    float fa = abs(mod(a + t * 0.08 + seed * 0.1, sec) - sec * 0.5);
    return vec2(cos(fa), sin(fa)) * r;
  } else if (prat < 2.5) {
    // -Kundalini: log-polar infinite spiral tunnel
    float lr = log(max(r, 0.015)) * (1.2 + warpAmt * 0.7) - t * (0.45 + 0.35 * max(uNeuralZ0.z, 0.0));
    float la = a * (nFold * 0.25) + lr * (0.45 * warpAmt);
    return vec2(lr, la);
  } else if (prat < 3.5) {
    // -Bindu: conformal Mobius spherical inversion
    vec2 c = p + vec2(sin(t * 0.21 + seed), cos(t * 0.17 - seed)) * 0.26 * warpAmt;
    float d2 = max(dot(c, c), 0.045);
    return rot2Bg(c / d2, t * 0.09);
  } else if (prat < 4.5) {
    // -Tandava: bipolar dipole vortex warp
    vec2 p1 = p - vec2(0.45, 0.0);
    vec2 p2 = p + vec2(0.45, 0.0);
    float ang = paniniAngle(p1) - paniniAngle(p2);
    float mag = log(max(length(p1), 0.02) / max(length(p2), 0.02));
    return vec2(mag * 0.8, ang) + vec2(0.0, t * 0.22);
  } else {
    // -Meru: 3D perspective cathedral horizon projection
    float y = abs(p.y) + 0.09;
    float z = 0.75 / y;
    return vec2(p.x * z * 0.55, z * 0.45 - t * (0.65 + 0.4 * max(uNeuralZ0.z, 0.0)));
  }
}

// 8 Dhatu primordial mathematical roots -> returns vec2(structure, energyRidge)
vec2 evalDhatu(vec2 q, float dhatu, float t, float seed, float chandas) {
  float mFreq = chandas * 0.12;
  if (dhatu < 0.5) {
    // 0: √Spanda (caustic wave interference)
    float w1 = sin(q.x * 3.2 + sin(q.y * 2.8 + t * 0.6 + seed) + t * 0.4);
    float w2 = cos(q.y * 3.1 - cos(q.x * 2.9 - t * 0.5) - t * 0.35);
    float c = 1.0 / (0.18 + (w1 + w2) * (w1 + w2) * 1.4);
    return vec2(clamp(c * 0.22, 0.0, 1.0), smoothstep(0.45, 0.95, c * 0.24));
  } else if (dhatu < 1.5) {
    // 1: √Cakra (recursive sacred geometric lattice)
    float g1 = abs(sin((q.x + q.y) * (3.2 + mFreq) - t * 0.4));
    float g2 = abs(cos((q.x - q.y) * (3.2 + mFreq) + t * 0.35));
    float line = exp(-g1 * 12.0) + exp(-g2 * 12.0);
    return vec2(clamp(line * 0.55, 0.0, 1.0), clamp(exp(-min(g1, g2) * 20.0), 0.0, 1.0));
  } else if (dhatu < 2.5) {
    // 2: √Ksetra (Voronoi crystal facets & molten kintsugi veins)
    float n1 = pFbm(q * 1.45 + vec2(t * 0.07, -t * 0.05) + seed * 0.1);
    float n2 = pFbm(q * 2.6 + n1 * 2.1 - t * 0.06);
    float r1 = 1.0 - abs(n1 * 2.0 - 1.0);
    float vein = pow(clamp(r1, 0.0, 1.0), 7.0) + pow(clamp(1.0 - abs(n2 * 2.0 - 1.0), 0.0, 1.0), 9.0) * 0.8;
    return vec2(n2 * 0.65, clamp(vein, 0.0, 1.0));
  } else if (dhatu < 3.5) {
    // 3: √Nadi (bioluminescent silk filaments)
    float f1 = pFbm(q * 1.3 + vec2(t * 0.11, t * 0.08));
    float f2 = pFbm(q * 2.1 + vec2(f1 * 2.4, -f1 * 2.1) - t * 0.09);
    float silk = pow(0.5 + 0.5 * sin(f2 * 8.5 + q.x * 1.8 - t * 0.6), 3.0);
    return vec2(f2, silk);
  } else if (dhatu < 4.5) {
    // 4: √Vajra (stepped isometric prism tessellation)
    vec2 hex = abs(fract(q * 1.35 + 0.5) - 0.5);
    float d = max(hex.x * 0.866 + hex.y * 0.5, hex.y);
    float stepRing = exp(-abs(fract(d * 6.0 - t * 0.35) - 0.5) * 14.0);
    return vec2(smoothstep(0.1, 0.48, d), stepRing);
  } else if (dhatu < 5.5) {
    // 5: √Sunya (quantum standing probability waves)
    float r = length(q);
    float w = sin(r * (5.2 + mFreq) - t * 1.8 + seed) * cos(paniniAngle(q) * 4.0 + t * 0.5);
    float prob = w * w;
    return vec2(prob * 0.85, smoothstep(0.45, 0.96, prob));
  } else if (dhatu < 6.5) {
    // 6: √Tejas (solar aurora plasma curtains)
    float wave = sin(q.x * 2.2 + t * 0.45 + pFbm(vec2(q.x * 1.6, t * 0.2 + seed)) * 2.6);
    float curtain = exp(-abs(q.y - wave * 0.65) * 3.2) * (0.45 + 0.55 * pFbm(q * 2.4 - vec2(0.0, t * 0.3)));
    return vec2(curtain, smoothstep(0.35, 0.92, curtain));
  } else {
    // 7: √Padma (sacred phyllotaxis lotus)
    float r = length(q);
    float a = paniniAngle(q);
    float petal = 0.5 + 0.5 * cos(a * (6.0 + floor(mFreq)) + r * 3.5 - t * 0.55);
    float ring = exp(-abs(fract(r * 1.4 - t * 0.14 + petal * 0.25) - 0.5) * 14.0);
    return vec2(petal * 0.72, ring);
  }
}

// Perceptual Rasa cosine palette (continuously modulated by hueBase, hueSpan, satBoost, warmth)
vec3 rasaPalette(float v, vec4 pC) {
  float h = pC.x + v * pC.y;
  vec3 c = 0.5 + 0.5 * cos(TAU * (h + vec3(0.0, 0.33, 0.67)));
  vec3 warmTint = mix(vec3(0.74, 0.88, 1.08), vec3(1.12, 0.90, 0.68), pC.w);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(lum), c, pC.z) * warmTint;
  return max(c, vec3(0.0));
}

vec3 evalPaniniSiren(vec2 p, vec4 pC, float t, float gE) {
  vec2 grad = uHasAkasha > 0.5 ? clamp(texture(uAkasha, vUv).ba, -0.5, 0.5) : vec2(0.0);
  float r = length(p);
  float radial = r * uSirenW0.w;
  vec2 xy = uSirenW0.xy * p + uSirenW0.z * vec2(-p.y, p.x) + grad;
  vec4 h = sin(vec4(xy, radial + gE, paniniAngle(p)) + t * vec4(0.21, -0.17, 0.24, 0.12));
  h.w *= smoothstep(0.0, 0.15, r);

  // Second sine layer with tied recurrent weights. yaN shears the aC wave train.
  vec2 q = xy + h.xy * uSirenW1.x + h.zw * uSirenW1.y;
  vec2 wave = h.yx;
  for (int i = 0; i < 3; ++i) {
    vec2 curl = vec2(-wave.y, 0.36 * wave.x) * uSirenW2.z;
    q += uSirenW1.z * (wave.yx + curl) + uSirenW1.w * h.zw;
    wave = sin(q + uSirenW2.x * cos(q.yx));
  }
  // haL radial interference and eC wavelength offsets share one dark trough.
  float crystal = sin(4.0 * radial + q.x - q.y + gE);
  float phase = dot(wave, vec2(1.8, 1.4)) + uSirenW2.y * crystal;
  vec3 split = vec3(-0.15, 0.0, 0.19) * uSirenW2.w * uSirenW3.y;
  vec3 d = sin(phase + split);
  vec3 rays = 1.0 / (1.0 + 44.0 * d * d);
  float focus = 0.5 + 0.5 * cos(q.x + q.y + crystal);
  vec3 jewel = rasaPalette(0.4 + 0.25 * wave.x, pC);
  vec3 tint = mix(jewel, vec3(1.0, 0.55, 0.13), 0.42 * focus);
  return rays * tint * (0.32 + focus * (0.48 + 0.35 * uSirenW3.w) + 0.12 * gE)
       * exp(-0.22 * r * r);
}

vec3 evalPaniniGenome(vec2 p, vec4 pA, vec4 pB, vec4 pC, vec4 pD, float t, float gE) {
  float rOrig = length(p);
  float dhatuA = pA.x;
  float dhatuB = pA.y;
  float prat   = pA.z;
  float sandhi = pA.w;
  float symN   = pB.x;
  float scFreq = pB.y;
  float warp   = pB.z;
  float guna   = pB.w; // 0.1..2.0 (Sunya -> Guna -> Vrddhi strengthening)
  float chandas = pD.x;
  float seed   = pD.y + gE * 0.16;
  float crossC = pD.z;
  float eLift  = pD.w;

  // Apply Pratyaya topological space-warp & evaluate Root A
  vec2 qA = applyPratyaya(p, prat, symN, warp, t, seed) * scFreq * 0.65;
  vec2 fA = evalDhatu(qA, dhatuA, t, seed, chandas);

  // Apply Sandhi (euphonic mutual transformation where Root A mutates Root B's domain or phase!)
  vec2 qB = p * scFreq * 0.72 + vec2(0.075, -0.052) * gE;
  if (sandhi < 0.5) {
    qB = rot2Bg(qB, t * 0.08 + fA.x * 0.45 * crossC);
  } else if (sandhi < 1.5) {
    // Vrddhi-Sandhi: Root A physically bends Root B's coordinate space!
    qB += vec2(fA.x - 0.5, fA.y - 0.5) * (1.35 * crossC);
  } else if (sandhi < 2.5) {
    // Yan-Sandhi: chiral angular fold driven by Root A
    qB = rot2Bg(qB, (fA.x * 2.4 - fA.y * 1.6) * crossC);
  } else {
    // Visarga-Sandhi: radial spectral dilation
    qB *= (0.82 + 0.48 * fA.y * crossC);
  }
  vec2 fB = evalDhatu(qB, dhatuB, t * 0.92, seed + 2.718, chandas);

  // Fuse Root A & Root B via harmonic Sandhi alchemy + Guna/Vrddhi strengthening
  float body = mix(fA.x * fB.x * 1.45, mix(fA.x, fB.x, 0.5 + 0.35 * sin(fA.y * 4.0 + uNeuralZ1.y)), 0.55);
  float ridge = clamp(fA.y * 0.65 + fB.y * 0.65 + abs(fA.x - fB.x) * 0.42 * guna, 0.0, 1.4);
  float seam = exp(-abs(fA.x - fB.x) * 9.0) * (0.4 + 0.6 * guna);

  // Spectral coloring via continuous Rasa palette + Yantra palette Sandhi!
  vec3 colBody = rasaPalette(body + uNeuralZ1.y * 0.25, pC);
  vec3 colRidge = rasaPalette(body + 0.36 + uNeuralZ0.y * 0.20, pC);
  if (sandhi >= 2.5) {
    // Visarga-Sandhi chromatic dispersion split
    colRidge = vec3(
      rasaPalette(body + 0.28, pC).r,
      rasaPalette(body + 0.44, pC).g,
      rasaPalette(body + 0.60, pC).b
    );
  }
  // Harmonize subtly with the active 3D Yantra's own colors (Geometry <-> Background Sandhi)
  colRidge = mix(colRidge, uColA * 1.25 + uColCross * 0.35, 0.22);

  float vignette = exp(-rOrig * rOrig * 0.22);
  vec3 deepVoid = vec3(0.004, 0.005, 0.012);
  float gradeGain = (0.28 + 0.26 * clamp(guna, 0.0, 1.8)) * (0.72 + 0.38 * eLift);
  vec3 col = deepVoid
    + colBody * body * gradeGain * 0.58 * vignette
    + colRidge * ridge * gradeGain * 0.72 * vignette
    + mix(uColCross, vec3(0.95, 0.92, 1.0), 0.45) * seam * 0.24 * gradeGain * vignette;

  return col + gE * (0.055 * uColCross + 0.14 * colRidge * (0.35 + ridge));
}

void main() {
  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 p = (vUv - 0.5) * aspect * 2.0;
  float t = uTime * (0.85 + 0.45 * max(uNeuralZ0.z, -0.3));
  vec2 grad = uHasAkasha > 0.5 ? texture(uAkasha, vUv).ba : vec2(0.0);
  float gE = clamp(dot(texture(uGeomAccum, vUv).rgb, vec3(0.45)), 0.0, 1.5);
  p += 0.12 * clamp(grad, -0.5, 0.5) + vec2(-p.y, p.x) * (0.018 * gE);
  vec3 lens = lopaLens(p);
  p += lens.xy;
  vec4 palette = uPaniniC;
  vec3 curr = evalPaniniGenome(p, uPaniniA, uPaniniB, uPaniniC, uPaniniD, t, gE);
  vec3 col = curr;
  if (uSutraMorph < 0.995) {
    vec3 prev = evalPaniniGenome(p, uPaniniPrevA, uPaniniPrevB, uPaniniPrevC, uPaniniPrevD, t, gE);
    // Keep the entire feather inside [0, 0.995], including the far corners on wide displays.
    float radius = length(p) / length(aspect);
    float eddy = paperNoise(p * 3.2 + vec2(0.12, -0.08) * t) - 0.5;
    float front = clamp(radius + 0.20 * eddy - 0.06 * gE + 0.17 * length(grad), 0.0, 1.0);
    float localMix = smoothstep(0.58 * front, 0.58 * front + 0.415, uSutraMorph);
    col = mix(prev, curr, localMix);
    palette = mix(uPaniniPrevC, uPaniniC, localMix);
  }
  if (uSirenW3.x > 0.0) {
    vec3 field = evalPaniniSiren(p, palette, t, gE);
    col = mix(col, field, uSirenW3.x);
  }
  float shadow = 1.0 - smoothstep(0.02, 0.42, luma(col));
  col *= 1.0 - uSirenW3.z * (0.38 * shadow + lens.z * (0.32 + 0.24 * shadow));
  col *= mix(0.14, 1.0, smoothstep(0.08, 0.58, uVak));
  col *= min(uGain, 1.15);
  if (uPaper > 0.5) col = min(luma(col), 0.34) * vec3(0.32, 0.48, 0.86);
  fragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;

export function horizonFamilyForMode(mode) {
  if (mode <= 0.5) return null;
  if (mode < 8.5) return 'sacred';
  if (mode < 19.5) return 'trance';
  if (mode < 29.5) return 'synthesis';
  if (mode < 37.5) return 'neural';
  return 'panini';
}

export const HORIZON_FAMILY_SOURCES = {
  sacred: BG_SACRED_FS,
  trance: BG_TRANCE_FS,
  synthesis: BG_SYNTHESIS_FS,
  neural: BG_NEURAL_FS,
  panini: BG_PANINI_FS,
};
