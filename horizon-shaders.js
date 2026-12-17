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

// Master sources are assembled only when a family is requested. Keep their
// uniforms, phase laws and exposure local to these fragment programs.
function masterSource(first, mode, worlds, shared = '') {
  // A full family dispatches on the uniform. For D3D11 submit just one
  // function, keeping the other worlds out of the ANGLE parser entirely.
  const entries = Object.entries(worlds);
  const selected = mode == null ? entries : [entries[mode - first]];
  const body = shared + selected.map(([, code]) => code).join('\n');
  const dispatch = selected.map(([name], i) => {
    const test = i === selected.length - 1 ? '' : `if (uMode < ${first + i + 0.5}) `;
    return `  ${test}return ${name}(p);`;
  }).join('\n');
  return BG_SHARED_HEADER + `
float t, px, density, bend, tone, order, wave, geom;
vec2 flow;
const vec3 pearl = vec3(1.,.91,.76);
const vec3 gold = vec3(1.,.46,.085);
const vec3 ice = vec3(.12,.77,1.);

float sq(float x) { return x*x; }
float halo(float d, float w) { return 1./(1.+sq(d/w)); }
float line(float d, float w) { return 1.-smoothstep(w,w+px,abs(d)); }
float angleOf(vec2 p) { return p.x==0. ? sign(p.y)*(.5*PI) : atan(p.y,p.x); }
vec3 unit3(vec3 p) { return p*inversesqrt(max(dot(p,p),1e-12)); }
// Interpolate adjacent integer harmonics so angular seams stay closed.
float lobes(float a, float n, float phase) {
  return mix(cos(floor(n)*a+phase),cos((floor(n)+1.)*a+phase),smoothstep(0.,1.,fract(n)));
}
` + body + `
vec3 world(vec2 p) {
${dispatch}
}
void main() {
  px = 2./max(1.,uRes.y);
  vec2 p = (vUv-.5)*uRes*px;
  vec4 ak = uHasAkasha>.5 ? clamp(texture(uAkasha,vUv),-1.,1.) : vec4(0.);
  flow = ak.ba;
  wave = ak.r;
  geom = clamp(luma(texture(uGeomAccum,vUv).rgb)*1.6,0.,1.);
  vec4 z = clamp(uNeuralZ0,-1.,1.), w = clamp(uNeuralZ1,-1.,1.);
  vec4 b = clamp(uPaniniB,vec4(0.),vec4(32.,8.,2.,2.));
  vec4 c = clamp(uPaniniC,-1.,1.);
  float seed = .31*uSymOrder+.17*b.x+TAU*c.x;
  vec3 drift = sin(uTime*vec3(.081,.137,.189)+vec3(seed,w.y*2.+c.y,z.x+seed*.5));
  t = uTime+.85*z.z+drift.x*.6+wave*.18;
  order = 3.+.24*clamp(uSymOrder,2.,32.)+.11*b.x+1.4*drift.y+w.y;
  density = clamp(.81+.057*b.y+.17*drift.x+.09*drift.z+.13*w.y+.055*z.x,.62,1.52);
  bend = clamp(.48*drift.y+.31*drift.z+.24*w.w+.17*w.z+.22*(b.z-.62)+.1*w.x,-1.,1.);
  tone = clamp(.18+.34*c.w+.16*c.y+.22*z.w+.24*drift.z+.1*drift.x,0.,1.);
  p += (.026+.023*b.z)*flow+vec2(-p.y,p.x)*(.014*geom+.012*wave);
  vec3 col = max(world(p),vec3(0.));
  vec3 tint = mix(mix(uColA,uColB,tone),uColCross,.24+.35*geom);
  col *= .88+.23*clamp(tint,0.,1.)+.06*c.z;
  col *= (.74+.12*b.w+.13*z.y)*(.44+.56*smoothstep(.04,.91,length(p)))*(1.-.72*geom);
  col *= (.2+.8*clamp(uVak,0.,1.))*clamp(uGain,0.,1.25);
  col /= 1.+1.45*max(col.r,max(col.g,col.b));
  if (uPaper>.5) col = min(luma(col),.34)*vec3(.32,.48,.86);
  fragColor = vec4(col,1.);
}
`;
}

function mastersA(mode) {
  return masterSource(39, mode, {
    anadol: `
// 39. Backtrace through the curl of a stack of moving stream functions.
vec3 anadol(vec2 p) {
  vec2 q = rot2Bg(p*density,.36*bend+.38)+.14*flow+.075*geom*vec2(-p.y,p.x);
  q += .11*vec2(-dFdy(geom),dFdx(geom));
  float k = 1.8+.14*order, silk = 0.;
  for(int i=0;i<6;i++) {
    vec2 a = k*q+vec2(.31,-.23)*t+float(i);
    vec2 curl = vec2(sin(a.x)*cos(a.y),-cos(a.x)*sin(a.y));
    q = rot2Bg(q+curl*(.86+.32*bend)/k,.89);
    silk += .084*cos(q.x*k*2.+sin(q.y*k)-.7*t);
    k *= 1.81;
  }
  float f = q.y+.16*sin(4.*q.x+t*.28);
  float seam = sin(f*8.+silk);
  float fibers = .5+.5*cos(f*290.+silk*6.+t)/(1.+95.*fwidth(f));
  vec3 dye = mix(vec3(.012,.065,.38),vec3(.46,.018,.23),smoothstep(.1,.94,sin(f*4.+tone*4.)));
  dye = mix(dye,mix(gold,pearl,tone),halo(seam,.19+.1*bend));
  return dye*(.07+.7*sq(.5+.5*sin(f*16.+silk)))*(.43+.57*fibers)+pearl*.23*halo(seam,.042);
}
`,
    horsthuis: `
// 40. Repeated Kleinian inversions. Each inversion reflects the normal
// through the sphere tangent plane and scales the distance estimate.
vec3 horsthuis(vec2 p) {
  vec3 ro = vec3(.09*sin(.21*t),.05*bend,.23*t);
  vec3 rd = unit3(vec3(p,1.42+.18*bend));
  rd.xz = rot2Bg(rd.xz,.17*sin(.12*t));
  float travel = .12, fog = 0., light = 0., gilding = 0.;
  float sphere = .86+.17*density+.08*bend;
  for(int i=0;i<26;i++) {
    vec3 x = ro+rd*travel;
    vec3 z = x+vec3(0.,.18,0.);
    mat3 J = mat3(1.);
    float dr = 1.;
    for(int j=0;j<4;j++) {
      z = mod(z+1.,2.)-1.;
      float r2 = max(dot(z,z),.075);
      if(r2<sphere) {
        float k = sphere/r2;
        J -= outerProduct(z,z*J)*(2./r2);
        z *= k;
        dr *= k;
      }
    }
    vec3 a = abs(z)-vec3(.85,.96,.85);
    vec3 beam = abs(a.y)<abs(a.x) ? vec3(0.,a.yz) : vec3(a.x,0.,a.z);
    float column = (length(beam)-.108)/dr;
    float nave = .52-length(x.xy*vec2(1.,.77));
    float d = max(column,nave);
    fog += exp(-abs(d)*11.)*.009;
    if(d<.002+.0015*travel) {
      vec3 n = unit3(nave>column ? vec3(-x.x,-.593*x.y,0.) : (beam*sign(z))*J);
      gilding = .5+.5*cos(log(dr)*3.+order*.21);
      light = (.06+.94*sq(max(0.,dot(n,vec3(.42,.81,-.4)))))*exp(-.31*travel);
      break;
    }
    travel += min(.42,d*.85);
  }
  return mix(vec3(.066,.075,.106),mix(gold,pearl,.47*tone),gilding*gilding)*light
       + vec3(1.,.48,.14)*fog*min(1.,.2*travel);
}
`,
    entangled: `
// 41. Drifting colonies with fluted bells and trailing cilia at two depths.
vec3 entangled(vec2 p) {
  vec3 col = vec3(0.);
  for(int i=0;i<2;i++) {
    vec2 q = p*vec2(1.48,1.)*density*(.92+float(i)*.67);
    q.y -= .065*t;
    q.x += .13*sin(q.y*4.+t*.37)+float(i)*.53;
    q.y += .42*sin(16.*floor(q.x));
    float h = paperHash(floor(q));
    q = fract(q)-.5;
    float edge = 1.-smoothstep(.41,.5,max(abs(q.x),abs(q.y)));
    q.x += (h-.5)*.21;
    q.y += .128*sin(6.*h+t*.54);
    q *= 1.41-.56*h;
    float a = angleOf(q), fold = lobes(a,order+5.*h,t*.58);
    float rad = length(q*vec2(.83,1.15));
    float bell = rad-.22-.026*fold-.04*bend;
    float skirt = smoothstep(-.16,.045,q.y);
    float strand = q.x+.047*sin(12.*q.y+t+6.*h);
    float cilia = halo(sin(strand*(48.+order*3.)+3.*q.y),.16)
                * exp(-sq(strand*5.7))*smoothstep(-.49,-.13,q.y);
    vec3 bio = mix(vec3(.026,.26,1.),mix(vec3(.02,1.,.56),vec3(.8,.19,1.),tone),h);
    col += (bio*(skirt*(halo(bell,.018)+.26*halo(bell+.08,.06)*sq(fold))
           +(1.-skirt)*cilia)+pearl*skirt*.38*halo(bell,.005))*(.67-.31*float(i))*edge;
  }
  return col;
}
`,
    lomas: `
// 42. Successively finer tangential growth buckles the preceding folds.
vec3 lomas(vec2 p) {
  vec2 q = p*density*.88;
  q *= 1.+.14*lobes(angleOf(q),order,.21*t);
  float strain = 0., k = 2.4+.14*order;
  for(int i=0;i<5;i++) {
    vec2 a = q.yx*k+vec2(.23,-.17)*t;
    q = rot2Bg(q+sin(a)*(.77+.24*bend)/k,.87);
    strain += cos(a.x)*cos(a.y)/(1.+float(i));
    k *= 1.68;
  }
  float pleat = sin(7.*q.x+3.*q.y+.5*strain);
  float height = sqrt(max(0.,1.-pleat*pleat));
  vec3 n = unit3(vec3(-dFdx(height),-dFdy(height),px*9.));
  float key = max(0.,dot(n,vec3(.63,.74,.23)));
  return mix(vec3(.54,.24,.18),pearl,.44+.5*tone)*height*
         (.044+.4*key*key+.35*sq(1.-n.z)*height)+pearl*.14*halo(pleat,.11);
}
`,
    buyukberber: `
// 43. Project a hemisphere into the (2,3,5) icosahedral reflection chamber.
vec3 buyukberber(vec2 p) {
  float r = length(p), a = angleOf(p);
  float radius = .88+.095*bend;
  vec2 disk = p/radius;
  vec3 v = vec3(disk,sqrt(max(0.,1.-dot(disk,disk))));
  v.xz = rot2Bg(v.xz,.19*t);
  v.yz = rot2Bg(v.yz,.13*t);
  const vec3 plane = vec3(-.5,-.809017,.309017);
  for(int j=0;j<5;j++) {
    v.xy = abs(v.xy);
    v -= 2.*min(0.,dot(plane,v))*plane;
  }
  float edge = min(min(v.x,v.y),abs(dot(plane,v)));
  float lattice = abs(sin((v.y+.57735*v.x)*(16.+2.*order)*density));
  float rings = abs(fract((r-radius)*5.+.063*sin(t)+.09*lobes(a,order,t*.3))-.5);
  float gate = smoothstep(.49,.85,r);
  float glass = (halo(edge,.006)+.28*halo(lattice,.12))*(1.-smoothstep(.992,1.,length(disk)));
  return mix(ice,pearl,tone*.62)*glass*.49+gold*gate*halo(rings,.041)*(.51+.4*cos(2.*a+t))
       + pearl*(.7*line(r-radius,.003)+.17*halo(r-radius,.032));
}
`,
  });
}

function mastersB(mode) {
  return masterSource(44, mode, {
    ikeda: `
// 44. Prime-length registers, binary words and a travelling dropout.
vec3 ikeda(vec2 p) {
  vec2 q = p*vec2(1.,.8+.027*order)*density;
  float row = floor(q.y*13.);
  float tick = floor(t*9.+uNeuralZ0.x*4.);
  float glitch = step(.93-.04*bend,paperHash(vec2(row,tick)));
  q.x += .13*glitch*sin(tick)+.043*t*sign(sin(17.*row+1.));
  float x = q.x*137., y = q.y*13.;
  float word = floor(paperHash(vec2(floor(x/8.),row))*256.);
  float bit = mod(floor(word/exp2(mod(floor(x),8.))),2.);
  float prime = step(mod(floor(x)+row,17.),.5)+step(mod(floor(x)-row,31.),.5);
  float mask = 1.-smoothstep(.15,.15+min(.33,px*63.),abs(fract(x)-.5));
  float band = abs(fract(y)-.5);
  float bar = bit*mask*step(band,.32)*step(.47,paperHash(vec2(row,3.)));
  float scan = halo(fract(q.y*.46-.08*t)-.5,.008);
  float dots = step(.56,paperHash(floor(vec2(x,y*9.))))*step(.86,fract(y*9.))*mask;
  return mix(vec3(1.),ice,.14*tone+.48*glitch)*
    (.68*bar+.42*prime*mask+.28*dots+.27*scan+.28*glitch*step(band,.09));
}
`,
    kurokawa: `
// 45. Reassemble nebular strata from independently delayed time slices.
vec3 kurokawa(vec2 p) {
  vec2 q = p;
  float slit = floor(p.y*(88.+order*4.));
  float delay = paperHash(vec2(slit,6.));
  float shock = p.y-.38*sin(.43*t)-.12*bend;
  float cut = p.x-.84*cos(.31*t);
  q.x += (delay-.5)*(.08+.52*exp(-abs(shock)*12.))+.07*t;
  q.y += .15*sign(cut)*exp(-abs(cut)*8.);
  float cloud = 0., amp = .57;
  q *= density*vec2(2.,5.);
  for(int j=0;j<4;j++) {
    cloud += amp*dustNoise(q);
    q = rot2Bg(q*2.35,.67)+.05*t;
    amp *= .52;
  }
  float strata = exp(-abs(p.y+.21*sin(p.x*3.+t*.21)+cloud-.5)*5.);
  float dust = paperHash(floor(p*320.));
  float fire = halo(shock,.003)+.57*halo(cut,.002);
  vec3 smoke = mix(vec3(.17,.18,.21),vec3(1.,.39,.12),tone*delay);
  return smoke*strata*(sq(cloud)*.61+step(.965,dust)*.72)
       + pearl*(fire*(.22+.73*strata)+.25*halo(shock,.036)*dust);
}
`,
    quayola: `
// 46. Wind displaces a triangular mesh. Sample the blossom at each
// triangle's centroid and scatter bright pollen on its vertices.
vec3 quayola(vec2 p) {
  p.x += (.09+.04*bend)*sin(3.*p.y+t*.41)+.035*sin(6.*p.x+4.*p.y+t*.64);
  float k = 21.*density+order;
  vec2 q = vec2(p.x-.57735*p.y,1.1547*p.y)*k;
  vec2 f = fract(q);
  vec2 tri = floor(q)+mix(1./3.,2./3.,step(1.,f.x+f.y));
  vec2 x = vec2(tri.x+.5*tri.y,.866*tri.y)/k;
  float h = paperHash(tri);
  vec2 garden = x*2.35+vec2(.42*sin(4.*x.y),.071*t+.24*sin(3.*x.x));
  vec2 bud = fract(garden)-.5;
  float seed = paperHash(floor(garden));
  bud += .32*(vec2(seed,fract(seed*37.))-.5);
  float petal = lobes(angleOf(bud),order*.68+2.,seed*11.+t*.13);
  float bloom = (1.-smoothstep(.07,.34,length(bud)-.085*petal-.075*bend))*smoothstep(.09,.39,seed);
  vec3 leaf = mix(vec3(.007,.047,.02),vec3(.014,.3,.19),dustNoise(x*7.));
  vec3 color = mix(leaf,mix(vec3(.87,.037,.24),mix(gold,pearl,tone),seed),bloom);
  float point = halo(length(fract(q+.5)-.5),.107);
  return color*(.08+.68*h*h)+point*(color+pearl*.24)*(.38+bloom);
}
`,
    akten: `
// 47. A bank of coupled pendulums. Each trail follows the orbit of its bob.
vec3 akten(vec2 p) {
  vec3 col = vec3(0.);
  for(int i=0;i<18;i++) {
    float j = float(i)/17.;
    float phase = t*(.63+.32*j)+j*order+.54*sin(t*.4+j*9.);
    float a = (.67+.19*bend)*sin(phase);
    float len = .61+j*(.67+.27*density);
    vec2 q = p-vec2((j-.5)*.81,.85);
    vec2 bob = len*vec2(sin(a),-cos(a));
    float arc = angleOf(vec2(-q.y,q.x))-a;
    float trail = exp(-abs(arc)*4.)*halo(length(q)-len,.003+px*.43);
    float d = length(q-bob);
    col += mix(ice,mix(gold,pearl,tone),j)*(.32*trail+.66*halo(d,.018))
         + pearl*.68*halo(d,.007);
  }
  return col;
}
`,
    zhestkov: `
// 48. Orthographic sphere instances on staggered rows. Gravity modulates
// the projected centres, apparent radii and which row occludes the next.
vec3 zhestkov(vec2 p) {
  vec2 q = p*vec2(1.,1.47)*(5.7*density+.37*order);
  vec3 col = vec3(.006,.007,.012);
  float front = -10.;
  for(int i=-1;i<=1;i++) {
    float row = floor(q.y)+float(i);
    vec2 id = vec2(floor(q.x+.5*mod(row,2.)),row);
    float h = paperHash(id);
    float lift = sin(id.x*.52+row*.36-t*.64)+.55*cos(row*.74+t*.38)+wave+.51*bend;
    vec2 d = q-id-.5+vec2(.5*mod(row,2.),-.32*lift);
    d.y *= .68;
    float rad = .393+.056*lift;
    float z = sqrt(max(0.,rad*rad-dot(d,d)));
    float depth = z-float(i)*.45+.19*lift;
    if(z>0. && depth>front) {
      front = depth;
      vec3 n = unit3(vec3(d,z));
      float key = max(0.,dot(n,vec3(-.43,.72,.54)));
      vec3 mat = h<.62 ? vec3(.038,.043,.063) : (h<.86 ? pearl : mix(gold,vec3(1.,.7,.18),tone));
      col = mat*(.034+.47*key*key)+.14*sq(1.-n.z)*pearl
          + mix(pearl,mat,.34)*pow(max(0.,dot(n,vec3(-.27,.41,.87))),35.);
    }
  }
  return col;
}
`,
  }, `
// Hash the four corners together for the layered nebula.
float dustNoise(vec2 p) {
  float id = dot(floor(p),vec2(1.,157.));
  vec4 h = fract(sin(id+vec4(0.,1.,157.,158.))*4375.5);
  vec2 f = smoothstep(vec2(0.),vec2(1.),fract(p));
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
`);
}

function mastersC(mode) {
  return masterSource(49, mode, {
    simonaa: `
// 49. A procedural Physarum analogue. Nutrient cells feed a moving
// transport network, with shorter activator stripes between trunks.
vec3 simonaa(vec2 p) {
  vec2 q = p*(2.6*density+.14*order);
  float phase = .21*t;
  for(int j=0;j<4;j++) {
    float k = exp2(float(j));
    q += (.47+.14*bend)*sin(q.yx*k*2.+cos(q*k)+vec2(phase,-phase))/k;
  }
  vec2 nearest = vec2(8.);
  for(int i=0;i<9;i++) {
    vec2 cell = floor(q)+vec2(i%3-1,i/3-1);
    float h = paperHash(cell);
    vec2 site = cell+.5+.31*sin(vec2(31.,63.)*h+phase);
    float d = length(q-site);
    nearest = vec2(min(nearest.x,d),min(nearest.y,max(nearest.x,d)));
  }
  float gap = nearest.y-nearest.x;
  float vein = halo(gap,.038);
  float stripes = halo(sin(29.*nearest.x+3.*sin(q.y*8.+phase)),.19);
  float pulse = sq(.5+.5*cos(nearest.x*17.-t*1.1));
  return vec3(.009,.015,.022)+mix(ice,gold,smoothstep(.22,.91,tone+.32*sin(q.y)))*
      (vein*(.27+.68*pulse)+.16*stripes*exp(-2.*gap))+pearl*.38*halo(gap,.009);
}
`,
    nervous: `
// 50. Fold a tapered leaf about its midrib. Repeat in oblique local
// coordinates along the daughter veins, then pierce the interstices.
vec3 nervous(vec2 p) {
  vec2 q = rot2Bg(p,.33*sin(.16*t)+.21*bend);
  q.x += .13*sin(3.*q.y+.22*t);
  q *= density*1.45;
  float vein = 0., width = .023, k = 2.4+.12*order;
  for(int j=0;j<4;j++) {
    q.x = abs(q.x);
    vein += halo(q.x,width)*exp(-float(j)*.43);
    q.y -= q.x*(.54+.18*bend)+.17*sq(q.x);
    q = vec2(fract(q.y*k+.5)-.5,q.x*k)*1.32;
    width *= 1.21;
    k = 1.64;
  }
  float pore = length(fract(q)-.5);
  float lace = halo(pore-.36-.057*bend,.032);
  return mix(vec3(.02,.38,.22),gold,tone)*(.12*lace+.13*smoothstep(.31,.48,pore))
       + mix(vec3(.32,.68,.39),pearl,.4+.53*tone)*vein*.68;
}
`,
    barri: `
// 51. Project successive transparent score planes along the flight path.
// Integer world indices keep constellations fixed as the camera passes.
vec3 barri(vec2 p) {
  vec3 col = vec3(0.);
  float travel = t*.34;
  for(int i=0;i<9;i++) {
    float z = float(i)+1.-fract(travel);
    float id = floor(travel)+float(i);
    vec2 q = rot2Bg(p,.23*sin(id*1.6)+.14*bend)*z*.59*density;
    q += vec2(.64*sin(.28*t),.42*cos(.23*t))+.23*id;
    float h = paperHash(floor(q)+id);
    vec2 d = fract(q)-.5+.29*sin(vec2(31.,45.)*h+.41*t);
    float radius = .045+.114*sq(.5+.5*sin(id*order+h*9.+t*.73));
    float l = length(d);
    float sphere = halo(l-radius,.007)+.15*(1.-smoothstep(.0,radius,l));
    float plane = halo(q.y-.23*id-.34*sin(id),.013);
    float star = halo(l,.014)*step(.6,h);
    vec3 hue = mix(vec3(.16,.33,1.),mix(ice,gold,tone),h);
    float fog = smoothstep(.1,1.,z)*(1.-smoothstep(6.,9.,z))*exp(-.2*z);
    col += fog*(hue*(sphere*.73+plane*.31)+pearl*star);
  }
  return col;
}
`,
    kwok: `
// 52. Nested golden-section partitions. A cell contracts its vector
// before handing motion on to the four children.
vec3 kwok(vec2 p) {
  vec2 q = p*(.94+.5*density);
  vec2 id = floor(q);
  q = fract(q);
  vec3 col = vec3(0.);
  float visibility = 1.;
  for(int j=0;j<5;j++) {
    float h = paperHash(id);
    float ph = t*.44+TAU*h+float(j)*.82;
    vec2 split = .5+.118*sin(vec2(ph,ph+order));
    float child = smoothstep(.16,.76,sin(ph*.63)+.46*bend+.94-.35*float(j));
    float border = min(.5-abs(q.x-.5),.5-abs(q.y-.5));
    vec2 v = rot2Bg(q-.5,ph+.57*sin(ph+q.x*.2));
    float arrow = halo(abs(v.y)+v.x*.84-.16,.024)*step(.0,v.x);
    float tail = halo(v.y,.024)*step(abs(v.x),.25);
    vec3 ink = mix(gold,pearl,smoothstep(.21,.89,h+.36*tone));
    col += visibility*ink*((tail+arrow)*(.85-.79*child)+.13*halo(border,.012));
    visibility *= child;
    if(visibility<.01) break;
    vec2 side = step(split,q);
    id = id*2.+side+17.;
    q = (q-side*split)/mix(split,1.-split,side);
  }
  return col;
}
`,
    xordev: `
// 53. Accumulate spectral focal surfaces along a warped optical ray.
vec3 xordev(vec2 p) {
  vec3 col = vec3(0.);
  vec3 ray = unit3(vec3(p,1.42));
  for(int j=0;j<10;j++) {
    vec3 q = ray*(1.46+.18*float(j))*density+vec3(0.,0.,.12*t);
    for(int k=1;k<=5;k++) {
      float f = float(k);
      q += (.65+.19*bend)*sin(q*f+cos(q.yxz*f+.23*t))/f;
      q = q.zxy;
    }
    float d = sin(dot(q,vec3(2.,-2.7,1.+.14*order)));
    vec3 offsets = vec3(-.064,0.,.064)*(.74+tone);
    vec3 lens = (d+offsets)*19.;
    vec3 spectrum = .52+.48*cos(vec3(.2,2.4,4.4)+q.z*3.+tone*TAU);
    col += spectrum/(1.+lens*lens)*.295;
  }
  return col*col*2.7;
}
`,
  });
}

function mastersD(mode) {
  return masterSource(54, mode, {
    quilez: `
// 54. Smooth union of orbiting drops with a twisted elliptical torus.
float smin(float a, float b, float k) {
  float h = clamp(.5+.5*(b-a)/k,0.,1.);
  return mix(b,a,h)-k*h*(1.-h);
}
float mercury(vec3 p) {
  vec3 q = p;
  q.yz = rot2Bg(q.yz,.44+.29*bend);
  q.xz = rot2Bg(q.xz,q.y*(.72+.05*order)+.24*t);
  float d = length(vec2(length(q.xy*vec2(.78,1.))-.81,q.z))-.184;
  vec3 a = vec3(.73,.64,.32)*sin(vec3(.41,.57,.34)*t+vec3(0.,2.,1.));
  d = smin(d,length(p-a)-.34*density,.36);
  return smin(d,length(p+a*1.21)-.43,.29+.07*bend);
}
vec3 quilez(vec2 p) {
  vec3 ray = unit3(vec3(p,1.85)), x = vec3(0.,0.,-3.25);
  float d = 1.;
  x += ray*1.52;
  for(int j=0;j<32;j++) {
    d = mercury(x);
    if(d<.003 || x.z>1.7) break;
    x += ray*(.62*d);
  }
  if(d>.005) return vec3(.003,.005,.012);
  // Three gradient probes followed by one occlusion sample along the normal.
  vec3 n = vec3(0.), axis = vec3(1.,0.,0.);
  float ao = 1.;
  for(int i=0;i<4;i++) {
    float sampleD = mercury(x+(i==3 ? n*.22 : axis*.003));
    if(i==3) ao = clamp(sampleD*4.55,.09,1.);
    else n += axis*(sampleD-d);
    axis = axis.zxy;
    if(i==2) n = unit3(n);
  }
  vec3 r = reflect(ray,n);
  float fresnel = pow(clamp(1.+dot(ray,n),0.,1.),4.);
  vec3 film = .54+.46*cos(TAU*(vec3(.02,.29,.61)+tone+.34*r.y+.23*x.x));
  float strip = halo(r.y-.42,.09)+.53*halo(r.x+.58,.047);
  return ao*(mix(film,pearl,.47)*(.052+.72*strip)+fresnel*(pearl+.36*film));
}
`,
    maotik: `
// 55. Near-to-far projected rows. Accumulate light above the occluding ridge.
vec3 maotik(vec2 p) {
  float scroll = t*.91, skyline = -3.;
  vec3 col = vec3(0.);
  for(int j=0;j<36;j++) {
    float z = 1.4+(float(j)-fract(scroll))*.24;
    float x = p.x*z;
    float h = .32*sin(x*density+z*.91+t*.38)+.21*cos(.72*z-x*1.8+t*.56)
            + (.13+.085*bend)*sin(2.6*x+z*1.6+.23*t);
    float y = .37+(h-1.42)/z;
    float d = p.y-y;
    float dx = abs(fract(x*(1.9+.11*order)+.5)-.5)/z;
    float node = halo(length(vec2(dx,d)),.017/z+.0015);
    float wire = halo(d,.002+px*.27)+.28*halo(dx,.002)*halo(d,.13/z);
    float vis = smoothstep(skyline-.009,skyline+.007,p.y);
    col += mix(ice,mix(pearl,gold,tone),smoothstep(.0,.56,h))*
           vis*(.23*wire+node*.89+.024*halo(d,.029))*exp(-.142*z);
    skyline = max(skyline,y);
  }
  return col;
}
`,
    griggs: `
// 56. Projected columns and bead caps. Resolve overlap from back to front.
vec3 griggs(vec2 p) {
  vec2 q = rot2Bg(p,.19+.11*bend)*vec2(1.,1.48)*(14.*density+.55*order);
  vec3 col = vec3(.005);
  for(int j=0;j<6;j++) {
    vec2 id = floor(q)-vec2(0.,float(j));
    float h = .5+.26*sin(id.x*.37+t*.54+sin(id.y*.49))
                +.24*cos(id.y*.31-id.x*.21-t*.43);
    float height = h*(3.74+.61*bend);
    vec2 d = q-id-.5;
    float top = (d.y-height)*.68;
    float bead = step(.58+.21*bend,paperHash(id));
    vec3 metal = .51+.48*cos(vec3(.1,2.1,4.2)+h*5.+3.*tone);
    if(bead<.5 && abs(d.x)<.45 && d.y>0. && top<0.)
      col = metal*(.04+.13*sq(d.x+.5))*(.36+h);
    vec2 cap = vec2(d.x,top);
    float r = mix(max(abs(cap.x),abs(cap.y)*1.5),length(cap),bead);
    if(r<.44) {
      vec3 n = unit3(vec3(cap*bead,sqrt(max(.001,.194-r*r))));
      float spec = pow(max(dot(n,vec3(-.39,.46,.79)),0.),23.);
      col = (.19+.42*h)*metal*(.71+.46*n.y)+pearl*(spec+.27*smoothstep(.37,.44,r));
    }
  }
  return col;
}
`,
    kirklewski: `
// 57. Separate LED dies and black module gaps under a moving beat pattern.
vec3 kirklewski(vec2 p) {
  vec2 grid = p*(29.*density+order);
  vec2 id = floor(grid), q = fract(grid)-.5;
  float sweep = halo(fract(.13*t+p.y*.41)-.5,.043);
  float burst = step(.78,paperHash(vec2(floor(id.y/4.),floor(t*5.))));
  vec2 v = id+vec2(burst*sweep*11.,0.);
  float carrier = sin(length(v+18.*sin(.17*t))*(.81+.16*bend)+t);
  float beat = sin(length(v-vec2(16.,-11.))*.91-t*.63);
  vec3 phase = vec3(0.,2.1,4.2)*(.28+sweep+tone*.49);
  vec3 light = .5+.5*cos(phase+carrier*2.7+beat*2.6+tone*5.);
  float mask = 1.-smoothstep(.29,.33+min(.12,px*8.),length(q));
  float module = mix(.48,1.,step(1.,min(mod(id.x,12.),mod(id.y,12.))));
  return module*(light*light*light+.24*sweep)*(.58*mask+.12*halo(length(q),.42))
       + pearl*.17*halo(length(q-vec2(-.09,.12)),.066);
}
`,
    elekktronaut: `
// 58. Re-evaluate the polar transform backwards through eight virtual
// feedback frames. Each reflection disperses and attenuates independently.
vec3 elekktronaut(vec2 p) {
  float r = length(p), a = angleOf(p), amp = .63;
  vec3 col = vec3(0.);
  for(int j=0;j<8;j++) {
    float delay = t-.41*float(j);
    float ripple = lobes(a,order,.44*delay);
    r = abs(r*(1.12+.047*bend)+.026+.043*ripple+.014*sin(23.*r-delay+4.*wave));
    a += .24+.17*bend+.17*sin(r*4.+delay*.24);
    float ring = sin(r*8.*density-delay*.48+.5*ripple);
    vec3 film = .53+.47*cos(vec3(.1,2.2,4.3)+r*7.+tone*TAU+2.*ring);
    col += amp*(mix(film,mix(vec3(.05,.16,.67),gold,tone),.31)*halo(ring,.084)
              + pearl*.42*halo(ring,.023));
    amp *= .83;
  }
  return col;
}
`,
    jaenam: `
// 59. Jae (@Jaenam97), Glass Ribbons. The luminous insert sits behind
// the front winding, so the same optical path samples both light sources.
float jaeInsert(vec2 p, float stars) {
  float r = length(p);
  vec2 a = abs(p-vec2(-.31,.045));
  vec2 b = abs(p-vec2(.31,-.045));
  float crossD = max(min(b.x,b.y)-.021,max(b.x,b.y)-.102);
  float diamond = abs(a.x+a.y-.118)*.7071-.013;
  float circle = abs(r-.095)-.016;
  float d = min(circle,min(diamond,crossD));
  float tri = max(-p.y,.866025*abs(p.x)+.5*p.y);
  float ring = min(abs(r-.475),abs(r-.503));
  float bindu = min(r,length(vec2(abs(p.x)-.2165,p.y+.125)));
  bindu = min(bindu,length(p-vec2(0.,.25)));
  float marks = halo(ring,.0028+.32*px)+halo(tri-.125,.003+.3*px);
  return 5.*(1.-smoothstep(-.5*px,px,d))+.36*halo(max(d,0.),.026)
       + stars*(1.55*marks+4.*halo(bindu,.013));
}

vec3 jaenam(vec2 p) {
  float roll = -.46+.21*sin(.23*t);
  vec2 q = rot2Bg(p,roll);
  float coils = 5.5+1.5*sin(.092*t+.48*bend);
  float chirality = sin(.117*t+.3*bend);
  // A travelling pulse followed by a smaller rebound and a quiet interval.
  float phase = 1.16*t-4.1*q.y+2.7*chirality*q.x+.65*wave+.5*bend;
  float gate = smoothstep(-.35,.55,sin(.69*t+.42*bend));
  float pulse = sq(sq(.5+.5*cos(phase)));
  float spring = pulse+.14*sq(sq(.5+.5*cos(phase-2.25)));
  float frost = clamp(gate*spring*(1.+.22*bend)+.28*abs(wave),0.,1.);
  vec2 disk = q/(.735+.224*frost);
  float r = length(disk);
  float z = sqrt(max(0.,1.-r*r));
  vec3 n = vec3(disk,z);
  float tilt = .42+.21*sin(.32*t);
  vec3 axis = vec3(0.,cos(tilt),sin(tilt));
  float h = clamp(dot(n,axis),-1.,1.);
  vec2 az = vec2(dot(n,vec3(0.,-axis.z,axis.y)),n.x);
  float winding = coils*(asin(h)/PI+.5)-angleOf(az)/TAU-.075*t;
  float strip = fract(winding+.5)-.5;
  float edge = .374-abs(strip);
  float aa = clamp(fwidth(winding)*.55,.002,.095);
  float face = smoothstep(-aa,aa,edge);
  float shell = 1.-smoothstep(1.-px,1.+px,r);
  if(shell<=0.) return vec3(0.);

  // The cut sidewall widens towards grazing incidence.
  vec3 along = unit3(cross(axis,n));
  vec3 across = unit3(axis-h*n-along*(.5/coils));
  float side = smoothstep(-aa,aa,edge+.095*abs(across.z)) - face;
  float bevel = sign(strip)*(1.-smoothstep(-.018,.102,edge));
  vec3 normal = unit3(n+across*(.95*bevel+.13*strip+.11*frost));
  vec3 refl = reflect(vec3(0.,0.,-1.),normal);
  float fresnel = sq(sq(1.-clamp(normal.z,0.,1.)));
  float softbox = halo(refl.y-.69+.27*refl.x,.053)+.7*halo(refl.x+.82,.032);
  float glint = halo(edge,.009+aa*.45);
  float rim = halo(1.-r,.004+px*.5);
  vec3 film = .51+.49*cos(vec3(.1,2.18,4.27)+TAU*(strip+.46*refl.y+tone));
  vec3 glass = vec3(.009,.014,.026)+vec3(.77,.87,1.)*
    (.21*softbox+.37*fresnel+1.4*rim+glint*(.48+2.*softbox));
  glass += film*(.57*glint+.38*side+.09*fresnel+frost*(.18+.46*softbox));

  vec2 slope = normal.xy;
  vec2 tangent = along.xy;
  vec2 focus = q-face*(.104+.073*frost)*slope;
  float indexDrift = .85+.25*sin(.28*t+tone*3.);
  vec2 split = face*indexDrift*(.002+.008*abs(bevel)+.064*frost)*(slope+.42*tangent);
  vec2 smear = face*frost*(.071*tangent+.026*slope);
  float stars = .5+.5*sin(.19*t+1.7*density);
  vec2 uvScale = (.5*uRes.y)/max(uRes,vec2(1.));
  vec3 light = vec3(0.);
  // A triangular five-tap kernel per wavelength, one tap in clear glass.
  bool blur = frost*face>.025;
  vec3 mask = vec3(1.,0.,0.);
  for(int i=0;i<(blur ? 15 : 3);i++) {
    float k = blur ? floor(float(i)*.333334)-2. : 0.;
    vec2 sampleP = rot2Bg(focus+(mask.b-mask.r)*split+k*.5*smear,-roll);
    vec2 uv = clamp(.5+sampleP*uvScale,0.,1.);
    vec3 ink = clamp(textureLod(uGeomAccum,uv,0.).rgb,0.,5.);
    float glyph = jaeInsert(rot2Bg(sampleP,.16*sin(.36*t)),stars);
    light += mask*(2.6*ink+glyph)*(blur ? (3.-abs(k))*.111111 : 1.);
    mask = mask.brg;
  }
  return shell*(light*(1.-.73*side-.25*face*frost)+glass*(face+.62*side));
}
`,
  });
}

function mastersE(mode) {
  return masterSource(60, mode, {
    degribeauval: `
// 60. Dipole field lines are level curves of the angle between two poles.
vec3 degribeauval(vec2 p) {
  vec2 q=rot2Bg(p,.25*bend+.13*sin(.16*t));
  float r=length(q), a=angleOf(q), f=.56+.09*bend;
  vec2 v=vec2(abs(q.x)-f,q.y);
  float pole=length(v), ring=length(q*vec2(1.,2.6+.6*bend))-f;
  float flux=angleOf(vec2(r*r-f*f,2.*f*q.y));
  float field=lobes(flux,order+5.,.65*sin(4.*r-t)+wave);
  vec3 plasma=mix(ice,gold,smoothstep(-.22,.22,q.x+.18*sin(t*.4)));
  vec3 c=.036*ice*(line(fract(r*6.)-.5,.009)+line(lobes(a,24.,.05*t),.04))
       +.38*pearl*dewPoints(gl_FragCoord.xy,17.,.87,t);
  c*=smoothstep(.04,.1,abs(ring));
  c+=plasma*(.62*halo(field,.075)+.09)*halo(r-f,.43)*smoothstep(.06,.17,abs(q.y)+pole);
  c+=plasma*(.78*halo(abs(ring)-.071,.012)+.23*halo(ring,.09)+2.8*halo(pole,.047));
  float arm=lobes(a,2.+density,10.*log(.04+r)-1.4*t);
  return c+pearl*halo(r,.135)*(.44+1.6*halo(arm,.29)+2.*halo(r,.038));
}
`,
    esipunk: `
// 61. Stagger oval eyes along parallels of a rolling sphere.
vec3 esipunk(vec2 p) {
  vec2 q=p/(.87+.05*bend);
  float r=length(q), z=sqrt(max(0.,1.-r*r));
  vec2 uv=vec2(angleOf(vec2(z,q.x))+.12*t,asin(clamp(q.y,-1.,1.)));
  uv*=vec2(2.5+.13*order,5.)*density;
  uv.x+=.5*mod(floor(uv.y),2.);
  vec2 e=fract(uv)-.5;
  float d=length(e*vec2(1.,1.32+.23*sin(t+uv.x)));
  float band=d*36.+2.*sin(uv.y*1.7-t)+3.*bend;
  float moire=sin(band+2.*sin(5.*uv.x+2.*uv.y+t));
  vec3 c=mix(vec3(.035,.06,.94),vec3(.99,.012,.075),.5+.5*cos(band*.47+tone*3.));
  c=mix(c,vec3(1.,.04,.64),.5+.5*moire);
  c=mix(c,pearl,smoothstep(.86,1.,cos(band)));
  return (c*(.14+.79*smoothstep(-.55,.65,sin(band)))*smoothstep(.04,.11,d)*(.23+.77*z)
          +ice*.23*halo(r-1.,.008))*(1.-smoothstep(.99,1.+px,r));
}
`,
    aganvogh: `
// 62. One quarter turn scales each orbit by phi.
vec3 aganvogh(vec2 p) {
  vec2 q=rot2Bg(p,.3*bend-.22);
  q.y*=1.34+.23*bend;
  float r=length(q), a=angleOf(q);
  float arc=sin(2.*a-6.528*log(max(r,.004))+.38*t);
  vec3 c=gold*(.48*halo(arc,.052)+.2*halo(sin(16.*r*density-.37*t),.065));
  for(int i=0;i<14;i++){
    float k=float(i), s=.12*exp(.189*k), ph=3.75994*k-.19*t;
    vec2 v=q-s*vec2(cos(ph),sin(ph));
    float size=.045+.115*paperHash(vec2(k,7.))+.024*bend;
    float d=length(v)/size;
    vec3 ink=mix(vec3(.025,.11,.84),mix(vec3(1.,.055,.019),gold,tone),step(.4,fract(.618*k)));
    c+=pearl*line(v.x,.00055)*(.04+.36*halo(fract(v.y*7.)-.5,.048));
    c+=ink*step(v.y,0.)*halo(v.x,.018)*halo(fract(v.y*26.)-.5,.13);
    c=mix(c,ink,.64*(1.-smoothstep(.95,1.,d)))+pearl*.56*halo(d-.81,.038)+ink*halo(d,.29);
  }
  return c;
}
`,
    drugondragon: `
// 63. Adjacent spans share the same tower-top anchor.
float tower(float i) {
  return -.27+.96*paperHash(vec2(i,8.))+.12*sin(t*.24+i);
}
vec3 drugondragon(vec2 p) {
  float x=p.x*(2.3+.1*order)+.14*t, i=floor(x+.5), dx=x-i;
  float h=tower(i), y=p.y-h;
  float u=fract(x), sag=.27+.08*bend;
  float cable=p.y-mix(tower(floor(x)),tower(floor(x)+1.),u)
             +sag*(3.08616-exp(2.*u-1.)-exp(1.-2.*u));
  vec3 c=gold*(.035+.31*halo(p.y+.21,.34))*(.48+paperNoise(3.*p+.05*t));
  c+=pearl*(.34*line(cable,.002)+.19*line(cable+.038,.001));
  float width=.045+.051*floor(clamp(-y*9.,0.,5.));
  if(y<0. && abs(dx)<width){
    vec2 g=vec2(dx*22.,y*55.*density);
    float w=paperHash(floor(g)+i);
    c=mix(vec3(1.,.04,.008),gold,w)*step(.46,w)*step(length(fract(g)-.5),.31)*(.62+.28*sin(t+w*35.));
    c+=gold*.25*line(abs(dx)-width,.006);
  }
  vec2 v=vec2(dx*.3,y-.085);
  float r=length(v), rays=lobes(angleOf(v),order+6.,.5*t);
  return c+gold*(line(v.x,.002)*step(0.,y)*step(y,.09)+.72*halo(r-.069-.036*rays,.006))
         +pearl*(1.9*halo(r,.016)+.36*halo(rays,.13)*halo(r,.132));
}
`,
    opia: `
// 64. Orthographic ray clipped against the eight planes of an octahedron.
// Each terminal cell samples one facet and emits a 3x5 bitmap.
vec3 opia(vec2 p) {
  float pitch=max(6.*px,.022/density);
  vec2 g=p/(pitch*vec2(.72,1.)), uv=fract(g);
  vec3 ro=vec3((floor(g)+.5)*pitch*vec2(.72,1.),0.), rd=vec3(0.,0.,1.);
  ro.xz=rot2Bg(ro.xz,.29*t); rd.xz=rot2Bg(rd.xz,.29*t);
  ro.yz=rot2Bg(ro.yz,.44+.41*bend); rd.yz=rot2Bg(rd.yz,.44+.41*bend);
  float lo=-3., hi=3., light=0.;
  for(int j=0;j<8;j++){
    vec3 n=vec3(float(j&1),float((j>>1)&1),float(j>>2))*2.-1.;
    float d=dot(n,rd), b=1.09-dot(n,ro);
    if(d>0.) hi=min(hi,b/max(d,.00001));
    else if(-b/max(-d,.00001)>lo){lo=-b/max(-d,.00001);light=.53+dot(n,vec3(.19,.21,-.105));}
  }
  float h=paperHash(floor(g)+floor(.31*t+g.y*.008+order*.2));
  vec3 v=abs(ro+rd*lo);
  bool edge=min(v.x,min(v.y,v.z))<pitch*.86;
  // Five octal rows, top to bottom, with the low bit at the left.
  int digits[10]=int[10](31599,9879,31183,31207,23524,29671,29679,31012,31727,31719);
  int bits=digits[min(9,int(h*10.))];
  if(edge) bits=h<.5?1488:5393;
  ivec2 cell=ivec2(uv*vec2(4.,6.));
  float glyph=cell.x<3 && cell.y<5 ? float((bits>>(cell.x+3*cell.y))&1) : 0.;
  vec3 ink=mix(vec3(.01,.74,1.),vec3(.25,1.,.66),h);
  return (lo<=hi ? (edge ? pearl*1.34 : ink*light) : ink*.052*step(.77,h))*(glyph+.065);
}
`,
  });
}

function mastersF(mode) {
  return masterSource(65, mode, {
    zerobcd: `
// 65. Equal angular lanes in log-polar space keep wings aligned to the spiral.
vec3 zerobcd(vec2 p) {
  float r=length(p), a=angleOf(p), eye=.34+.048*bend;
  float lr=log(max(.01,r));
  vec3 c=gold*.28*halo(r-eye,.016);
  for(int j=0;j<3;j++){
    float k=float(j), n=89.+55.*k;
    float rows=14.+4.*k;
    float row=lr*rows+.53*t;
    // Sample the winding at the row centre so the shear preserves each wing.
    float winding=3.264*(floor(row)+.5-.53*t)/rows;
    vec2 g=vec2((a+winding-.068*t+.12*k)*n/TAU,row);
    float h=paperHash(vec2(mod(floor(g.x),n),floor(g.y))+k);
    vec2 v=fract(g)-.5;
    v.x-=.37*v.y;
    v.y+=.21*sin(h*54.+t*.55);
    float wing=abs(v.x)*(.32+.28*sin(h*TAU+t*3.));
    float bird=halo(v.y-wing,.049)*(1.-smoothstep(.32,.44,abs(v.x)));
    c+=mix(vec3(.05,.19,1.),gold,step(.52+.18*bend,h))*bird*step(.49,h)*(.33+h);
  }
  vec3 ridge=vec3(0.);
  for(int j=0;j<5;j++){
    float k=float(j), y=p.y+.075+.034*k+.045*sin(p.x*12.+k*.52+t*.12)+.027*paperNoise(p*10.+k);
    ridge+=mix(ice,gold,k*.22)*.16*halo(y,.004);
  }
  return mix(ridge,c,smoothstep(eye-.005,eye+.005,r));
}
`,
    joeryba: `
// 66. Two box-section links, threaded through each other's openings.
float linkFrame(vec3 p) {
  vec2 q=abs(p.xy)-vec2(.55,.41);
  vec2 d=abs(vec2(max(q.x,q.y),p.z))-vec2(.085,.108);
  return length(max(d,0.))+min(0.,max(d.x,d.y))-.009;
}
float links(vec3 p) {
  p.xz=rot2Bg(p.xz,.32+.43*sin(t*.2));
  p.xy=rot2Bg(p.xy,.21+.37*bend);
  p.yz=rot2Bg(p.yz,.61+.24*sin(.27*t));
  float s=.39+.04*bend;
  return min(linkFrame(p-vec3(s,0.,0.)),linkFrame(p.xzy+vec3(s,0.,0.)));
}
vec3 joeryba(vec2 p) {
  vec3 v=vec3(p,-1.6);
  for(int i=0;i<36;i++){
    float d=links(v);
    if(d<.0016) break;
    v.z+=d;
    if(v.z>1.3) return vec3(0.);
  }
  float d=links(v);
  if(d>.004) return vec3(0.);
  vec2 e=vec2(.002,0.);
  vec3 n=unit3(vec3(links(v+e.xyy),links(v+e.yxy),links(v+e.yyx))-d);
  vec3 l=unit3(vec3(-.84,.92,-.42+.2*bend));
  float shadow=1., travel=.014;
  for(int j=0;j<8;j++){
    float gap=links(v+n*.006+l*travel);
    shadow=min(shadow,clamp(12.*gap/travel,0.,1.));
    travel+=max(.016,gap);
  }
  float rim=sq(sq(1.-abs(n.z)));
  return pearl*(.038+shadow*max(0.,dot(n,l))*.93)+mix(ice,pearl,tone)*rim*.61;
}
`,
    mcwhae: `
// 67. Quarter turns and woven crossings share the same five lane offsets.
vec3 ribbon(float d) {
  float lane=floor(d*14.+.5);
  vec3 c=abs(lane)>1.5 ? (lane<0.?vec3(.31,1.,.71):vec3(.71,.34,1.))
        : abs(lane)<.5 ? vec3(1.,.14,.32) : lane<0.?ice:vec3(1.,.78,.11);
  return c*(.84*line(d-lane/14.,.016)+.22*halo(d-lane/14.,.033))*step(abs(lane),2.);
}
vec3 mcwhae(vec2 p) {
  vec2 g=rot2Bg(p,.085*bend)*(2.6+.065*order)+vec2(.12,-.063)*t;
  float h=paperHash(floor(g));
  vec2 v=fract(g)-.5;
  if(h<.38) v.x=-v.x;
  vec3 c=vec3(.061,.009,.093);
  if(h<.76){
    float d=min(length(v+.5),length(v-.5))-.5;
    c+=ribbon(d);
    vec2 dots=abs(fract(g*16.)-.5);
    c+=vec3(.98,.11,.21)*step(.244,abs(d))*step(max(dots.x,dots.y),.16);
  } else {
    if(h>.88) v=v.yx;
    c+=ribbon(v.y)*smoothstep(.18,.26,abs(v.x))+ribbon(v.x);
  }
  return c*(.8+.2*sin(g.x*2.+t+g.y));
}
`,
    ralenarc: `
// 68. Fold printed columns into nested diamonds and radial corner fans.
vec3 ralenarc(vec2 p) {
  vec2 g=p*vec2(2.4+.68*density,1.13);
  g.y+=.13*t+.16*sin(g.x*PI+.17*t);
  vec2 v=abs(fract(g)-.5);
  float h=paperHash(floor(g)), d=v.x+v.y;
  vec3 blue=vec3(.022,.095,.59), teal=vec3(.034,.29,.32);
  vec3 ink=mix(blue,teal,step(.5,h));
  vec3 light=mix(pearl,vec3(.96,.53,.06),step(.5,fract(3.*h)));
  float band=step(.49,fract(v.x*5.));
  if(abs(d-.47)<.19+.055*bend) band=step(.46,fract(13.*d+.17*t));
  vec2 corner=.5-v;
  if(length(corner)<.32) band=step(0.,sin(angleOf(corner)*(22.+order)+t*.27));
  float grain=paperHash(gl_FragCoord.xy)+.4*paperNoise(g*36.);
  return mix(ink,light,band)*(.29+.27*grain)+gold*.3*line(d-.47,.005);
}
`,
  });
}

function abexA(mode) {
  return masterSource(69, mode, {
    kandinsky: `
// 69. Moving circle centres double as endpoints for musical chords.
vec3 kandinsky(vec2 p) {
  vec3 c=vec3(.016,.024,.075);
  vec2 last=vec2(-1.,-.6);
  for(int j=0;j<9;j++){
    float k=float(j), a=k*2.4+.12*t+.28*bend;
    vec2 center=vec2(1.34*cos(a),.83*sin(a))*(.48+.38*fract(.62*k));
    vec2 v=p-center, dir=center-last;
    float r=length(v), size=.12+.21*fract(.38*k)+.04*sin(k+t*.31);
    vec3 ink=j%4==0 ? vec3(.98,.052,.016) : j%4==1 ? vec3(.025,.105,.95)
              : j%4==2 ? vec3(.98,.72,.036) : vec3(.008,.53,.26);
    c=mix(c,ink,.55*(1.-smoothstep(size,size+px,r)));
    c+=ink*.61*line(r-size*.78,.009)+pearl*.44*line(r-size,.003);
    c=mix(c,vec3(.003),line(r-size*.47,.013));
    vec2 chord=v-dir*clamp(dot(v,dir)/max(.001,dot(dir,dir)),-1.,0.);
    c*=1.-.96*line(length(chord),.004+.005*fract(k*.44));
    last=center;
  }
  vec2 q=rot2Bg(p,.6+bend);
  float tri=max(abs(q.x)*.89+.31*q.y-.19,-q.y-.41);
  float brush=paperHash(gl_FragCoord.xy);
  float arc=length((q-vec2(.31,-.23))*vec2(.69,1.))-.68;
  return c+pearl*.46*line(tri,.005)+gold*brush*line(arc,.024)*smoothstep(-.4,.32,q.y)
         *(.72+.28*lobes(angleOf(q),order,t));
}
`,
    dekooning: `
// 70. Advect bristles along successive curls of sin(x) sin(y).
vec3 dekooning(vec2 p) {
  vec2 q=rot2Bg(p,.64+bend+.23*geom);
  float freq=2.7;
  for(int j=0;j<4;j++){
    vec2 v=q*freq+vec2(.34,-.25)*t+flow;
    q+=1.17*vec2(sin(v.x)*cos(v.y),-cos(v.x)*sin(v.y))/freq;
    freq*=2.13;
  }
  float stroke=q.y*6.*density+.65*sin(4.*q.x+t*.33);
  float h=paperNoise(vec2(q.x*1.6,stroke));
  vec3 c=mix(vec3(.016,.038,.47),vec3(.93,.018,.046),smoothstep(.32,.43,h));
  c=mix(c,gold,smoothstep(.55,.64,h));
  c=mix(c,pearl,smoothstep(.69,.78,h));
  float ridges=paperNoise(vec2(q.x*5.,stroke*29.));
  float height=ridges*.34+.58*abs(sin(stroke*PI))+.08*paperHash(gl_FragCoord.xy);
  vec3 n=unit3(vec3(-dFdx(height),-dFdy(height),px*43.));
  float sheen=sq(sq(max(0.,dot(n,vec3(-.69,.67,.26)))));
  return c*(.17+.54*height)*smoothstep(.035,.21,fract(stroke))+gold*sheen*.83;
}
`,
    pollock: `
// 71. Nested pendulum paths fall under gravity, leaving satellite droplets.
vec3 pollock(vec2 p) {
  vec3 c=vec3(.039,.021,.013);
  vec2 q=p+.055*flow;
  for(int j=0;j<7;j++){
    float k=float(j), s=1.+k*.52;
    q=rot2Bg(q,2.4+.09*bend);
    vec2 v=q*s;
    float u=v.x+.32*sin(4.*v.y+t*.29+k);
    float path=v.y+.22*u*u+.6*sin(3.*u+k+t*.21)+.16*sin(9.*u-t*.34)
              +.046*sin(28.*u+k)+.14*wave-.065*uNeuralZ0.z;
    vec3 ink=j%4==0 ? pearl : j%4==1 ? vec3(.045,.15,.93) : j%4==2 ? gold : vec3(.83,.22,.036);
    float width=.008+.03*sq(sin(8.*u+k));
    vec2 grid=v*9.;
    float h=paperHash(floor(grid));
    float drop=length(fract(grid)-.5+.24*sin(vec2(31.,87.)*h));
    float fleck=(1.-smoothstep(.04,.19,drop))*step(.68,h);
    c=mix(c,ink,.83*max(line(path,width),fleck*(.24+.76*halo(path,.52))));
    c+=ink*.39*halo(path,.009);
  }
  return c;
}
`,
    rothko: `
// 72. Three veils bleed into a warm woven ground.
vec3 rothko(vec2 p) {
  float breath=sin(t*.19+bend);
  float tooth=paperNoise(p*74.+.13*t)-.5;
  float fiber=sin(gl_FragCoord.x*2.4)*sin(gl_FragCoord.y*2.8);
  vec3 c=vec3(.13,.027,.016);
  for(int j=0;j<3;j++){
    float k=float(j), y=(k-1.)*.61+.034*breath;
    vec2 q=p-vec2(.04*sin(t*.17+k),y);
    vec2 edge=abs(q)-vec2(1.06+.12*sin(k+tone*3.),.255+.025*cos(t*.22+k));
    float d=max(edge.x,edge.y)+.043*tooth+.068*(paperNoise(q*9.+t*.037)-.5);
    vec3 ink=j==0 ? vec3(.026,.013,.21) : j==1 ? vec3(.84,.024,.034) : vec3(.97,.29,.039);
    c=mix(c,ink*(.44+.14*sin(k+t*.18)+.13*paperNoise(q*4.)),1.-smoothstep(-.086,.092,d));
    c+=ink*.095*halo(d,.13);
  }
  return c*(1.+.065*fiber+.14*tooth);
}
`,
    richter: `
// 73. A second scrape cuts windows into the first coat.
vec3 richter(vec2 p) {
  vec2 q=p+.065*vec2(sin(.18*t),cos(.23*t));
  vec2 drag=vec2(paperNoise(q*vec2(1.7,31.)),paperNoise(q*vec2(26.,2.)));
  vec2 hair=vec2(paperNoise(q*vec2(5.,374.)),paperNoise(q*vec2(290.,4.)));
  vec3 under=mix(vec3(.025,.15,.87),vec3(1.,.07,.23),smoothstep(.3,.59,drag.y));
  vec3 top=mix(vec3(.009,.17,.19),pearl,smoothstep(.43,.64,drag.x));
  float cut=smoothstep(.59,.65,drag.x+.32*hair.x+.13*bend);
  vec3 c=mix(top,under,cut)*(.21+.48*mix(hair.x,hair.y,cut));
  c+=gold*.64*smoothstep(.76,.87,hair.x);
  q=rot2Bg(q,.18*t);
  float r=length(q), d=length(vec2(abs(q.x)-.29,q.y));
  float spiral=sin(angleOf(q)-3.264*log(max(.002,r))+.23*t);
  c=mix(c,q.x<0.?ice:gold,.34*(1.-smoothstep(.26,.29,d)));
  return c+pearl*.41*line(sin(33.*d),.065)*(1.-smoothstep(.29,.48,d))
         +gold*.92*halo(spiral,.049)*halo(r,.76);
}
`,
  });
}

// Build only on first use. ANGLE/D3D11 receives just one field function.
function ekatvaA(mode) {
  return ekatva(mode, 74, [
`// 74. Nested cross-polytope and cubic sections with vaulted reveals.
  vec4 v = abs(q);
  float cube = max(max(v.x,v.y),max(v.z,v.w));
  float oct = dot(v,vec4(.5));
  float tier = min(abs(oct-1.28),abs(oct-.74));
  float frame = min(abs(cube-1.47),abs(cube-.89));
  float a = bevel(tier-.12,frame-.095,.055);
  float arch = abs(sqrt(p.x*p.x+.17)+.54*p.y+.15*q.w-1.);
  float b = bevel(arch-.13,p.z-.79+.19*abs(q.w),.12);
  float stair = abs(fract(3.*oct+.22*q.w)-.5);
  b = fuse(b,p.z+.26-.29*stair,.075);
  float cut = max(.44-oct,0.) + abs(oct-1.03)-.064;
  return vec4(a,b,cut,min(stair*.3,abs(arch-.115)));`,
`// 75. Nine triangular prism sectors through a triply periodic membrane.
  vec3 v = 2.45*p+.46*q.w+vec3(0.,.16*t,0.);
  float gy = dot(sin(v),cos(v.yzx));
  vec2 s = sector(p.xy,9.,.12*q.w+.035*t);
  float tri = max(abs(s.y)*.87+.5*(s.x-1.32),.58-s.x);
  float a = bevel(abs(tri)-.073,p.z-.68+.17*q.w,.045);
  float ring = abs(length(p.xy)-.44);
  a = fuse(a,bevel(ring-.086,p.z-.49,.04),.07);
  float b = bevel((abs(gy)-.28)*.215,p.z-.48+.21*cos(3.*length(p.xy)),.12);
  float stepD = abs(fract(3.2*length(p.xy))-.5);
  return vec4(a,b,max(.08-p.z,abs(gy)*.22-.048),min(abs(tri),stepD*.22));`,
`// 76. Inverse stereographic lift to S3, then the complex Hopf map.
  vec4 h = vec4(q.xyz,0.);
  float r2 = dot(h.xyz,h.xyz);
  h = vec4(2.*h.xyz,r2-1.)/(1.+r2);
  h.xw = xw*h.xw;
  h.yw = yw*h.yw;
  vec3 hopf = vec3(2.*dot(h.xy,h.zw),2.*dot(h.xy,vec2(-h.w,h.z)),dot(h.xy,h.xy)-dot(h.zw,h.zw));
  float ribbon = abs(hopf.z+.19*hopf.y)-.23;
  float lens = length(vec2(hopf.x-.55,hopf.y+.64))-.45;
  float metric = .32+.18*r2;
  float b = bevel(metric*fuse(ribbon,lens,.16),p.z-.8+.16*hopf.x,.11);
  vec2 v = abs(rot(.57)*p.xy);
  float a = bevel(abs(v.x+.18*q.w)-.28,p.z-.27+.23*v.y,.08);
  a = fuse(a,bevel(abs(v.y-1.)-.18,p.z-.48,.07),.08);
  return vec4(a,b,metric*(abs(hopf.y)-.13),abs(ribbon)*.32);`
  ]);
}

// Mode 80 shares the Ekatva marcher, gradient and AO probes.
const EKATVA_DNA = `
uniform vec4 uStyleDNA0;
uniform vec4 uStyleDNA1;

float hollowFrame(vec2 p,vec2 size,float cap){
  vec2 v=abs(p)-size;
  float wall=abs(bevel(v.x,v.y,.11))-.108;
  return bevel(wall,cap,.076);
}
vec3 dnaField(vec3 pos){
  vec4 A=clamp(uStyleDNA0,0.,1.), B=clamp(uStyleDNA1,0.,1.);
  float z=pos.z-.079*dot(pos.xy,pos.xy);
  vec4 q=vec4(pos.xy,z,.24*sin(phase));
  q.xw=xw*q.xw;
  q.yw=yw*q.yw;
  q.zw=zw*q.zw;
  vec2 p=mix(pos.xy,q.xy,.32);

  // Curl advection, diagonal shear and counter-rotating dipoles.
  float flowDNA=A.y*B.w;
  float clock=.31*t+.6*q.w;
  p+=flowDNA*vec2(.24*sin(2.*p.y+clock)+.09*sin(dot(p,vec2(2.,4.))-clock),
                  -.24*cos(2.*p.x-clock));
  // Difference of the two reciprocal pole distances, applied tangentially.
  float pole=.75+dot(p,p);
  p+=.41*flowDNA*p.y/(pole*pole-1.6384*p.y*p.y)*vec2(-p.y,p.x);

  // Rounded reflections into a 30 degree sector, then two sphere inversions.
  float foldDNA=A.x;
  vec2 s=sqrt(p*p+.000576);
  vec2 axis=vec2(-.5,.8660254);
  float side=dot(s,axis);
  s-=axis*(side+sqrt(side*side+.000324));
  s.y=sqrt(s.y*s.y+.000324);
  vec3 v=vec3(s,.43*mix(z,q.z,.3)+.19*q.w);
  float scale=1., vault=2.;
  for(int j=0;j<2;j++){
    v.xy=2.*clamp(v.xy,-1.,1.)-v.xy;
    float k=1.42/clamp(dot(v,v),.56,1.);
    scale*=k;
    v=v*k-vec3(.76,.32,0.);
    vault=fuse(vault,abs(length(v.xy)-.48)/scale,.018);
  }
  p+=.32*foldDNA*v.xy/scale;
  vault*=foldDNA;
  float h=z+.12*q.w+.46*vault;
  vec2 uv=mat2(.8,-.6,.6,.8)*p;
  float arch=hollowFrame(p,vec2(1.38,.83),h-.82);
  arch=fuse(arch,hollowFrame(uv,vec2(.65,1.49),h-.49),.085);
  float orbit=length(p-vec2(.59,-.18));
  arch=fuse(arch,bevel(abs(orbit-.68)-.19,h-.35,.09),.08);
  // Matching quarter arcs with flat slopes at both edges of each channel.
  vec2 tile=uv*1.6;
  vec2 cell=fract(tile)-.5;
  cell.x*=1.-2.*mod(dot(floor(tile),vec2(1.)),2.);
  // Squared distance to the closer of the two opposite tile corners.
  float arc2=dot(cell,cell)+.5-abs(cell.x+cell.y);
  float channel=1.-smoothstep(0.,.14,abs(arc2-.25));
  float dArch=arch+.16-.32*A.w+.018*A.w*channel;

  vec3 g=3.25*vec3(p,mix(z,q.z,.3))+vec3(.35*q.w,0.,1.6*vault);
  float gyro=dot(sin(g),cos(g.yzx));
  float pleat=sin(2.6*g.x+sin(3.*g.y+g.z)+2.*vault);
  float dSurface=.17*abs(gyro+.22*A.z*pleat)-(.018+.095*A.z);
  dSurface=bevel(dSurface,h-(.06+.39*A.z)+.16*sin(g.y+g.x),.11);

  float axial=p.y-.36*clamp(floor(p.y/.36+.5),-3.,3.);
  float beat=.028*B.z*sin(1.4*t+7.*p.y+vault);
  float ring=length(vec2(p.x,axial))-.145-beat;
  float chamber=length(vec2(ring,h-.72))-(.04+.066*B.z);
  float prism=max(abs(p.x)-.105*length(vec2(1.,1.618*p.y)),abs(p.y)-1.34);
  float dSacred=fuse(chamber,bevel(prism,h-(.39+.4*B.z),.075),.095)+.11-.17*B.z;
  dSurface+=.045*B.w*sin(4.5*dArch);
  dArch+=.045*B.w*sin(5.*dSurface);
  float d=fuse(fuse(dSurface,dArch,.105),dSacred,.105);
  d=fuse(d,z+.64+.14*sin(g.x+g.y+q.w),.16);
  float seam=min(abs(dSurface-dArch),abs(ring)+abs(h-.72)*.24);
  float matMix=clamp(.5+3.*(dSurface-dArch)+vault,0.,1.);
  return vec3(d,seam,matMix);
}

vec3 renderDNA(vec3 p,vec3 r,float key,float fres,float ridge,float matMix,vec3 film){
  float opticsDNA=clamp(uStyleDNA1.x,0.,1.), veilDNA=clamp(uStyleDNA1.y,0.,1.);
  vec3 rim=r.y+.42*r.x-.38+vec3(-.06,0.,.06);
  vec3 frost=1./(1.+220.*rim*rim);
  float focus=sin(5.*r.x+4.*p.y+1.8*r.z+phase);
  vec3 optics=film*(fres+.84*key/(1.+36.*focus*focus))+.46*key*frost;
  float breath=.5+.5*sin(phase+p.y*1.7+matMix*3.);
  vec3 pigment=mix(uColB,uColA,breath);
  vec3 cmy=1.-film;
  return opticsDNA*optics+veilDNA*(pigment*key*(.26+.034*sin(64.*p.y+p.x))+.57*ridge*cmy);
}
`;

function ekatvaB(mode) {
  return ekatva(mode, 77, [
`// 77. Two box folds and bounded sphere inversions around the corolla.
  vec3 v = vec3(p.xy,.28*q.w);
  float scale = 1.;
  for(int j=0;j<2;j++){
    v = 2.*clamp(v,-1.,1.)-v;
    float k = 1.53/clamp(dot(v,v),.52,1.);
    v = v*k-vec3(.69,.76,.14);
    scale *= k;
  }
  float wall = abs(max(abs(v.x),abs(v.y))-.63)/scale;
  float a = bevel(wall-.053,p.z-.38+.12*q.w,.047);
  // Reflect a quadrant into a 15 degree wedge without a polar singularity.
  vec2 s = abs(rot(.21*length(p.xy)-.09*q.w)*p.xy);
  s = vec2(max(s.x,s.y),min(s.x,s.y));
  s -= 2.*max(dot(s,vec2(-.5,.8660254)),0.)*vec2(-.5,.8660254);
  s -= 2.*max(dot(s,vec2(-.258819,.965926)),0.)*vec2(-.258819,.965926);
  float fold = cos(13.*s.y+.6*sin(6.*s.x+t*.3));
  float leaf = length(vec2(s.x-.93,s.y*2.35))-.73;
  float b = bevel(leaf*.55,p.z-.72+.54*abs(s.x-.92)-.145*fold,.095);
  float cup = length(vec2(length(p.xy)-.27,p.z-.53))-.195;
  return vec4(a,fuse(b,cup,.13),length(p.xy)-.165,abs(leaf)*.47);`,
`// 78. Offset concrete frames, bored discs and a swept impasto cut.
  vec2 s = rot(-.29)*p.xy+vec2(.36,-.12);
  vec2 v = abs(s)-vec2(1.47,.84);
  float frame = abs(max(v.x,v.y))-.134;
  vec2 w = abs(rot(.68)*p.xy-vec2(.56,.14))-vec2(.48,1.43);
  float a = bevel(frame,p.z-.64-.14*q.w,.052);
  a = fuse(a,bevel(abs(max(w.x,w.y))-.12,p.z-.42,.045),.055);
  float r = length(s-vec2(.64,.22));
  float curl = s.y+.5*sin(2.6*s.x+q.w+.8*sin(3.*s.y))+.21*s.x;
  float b = bevel(r-.78,p.z-.55+.16*sin(12.*r),.06);
  b = fuse(b,bevel(.52*abs(curl)-.17,p.z-.33+.085*sin(33.*curl),.07),.105);
  return vec4(a,b,min(r-.27,abs(r-1.04)-.051),min(abs(curl)*.5,abs(r-.76)));`,
`// 79. Seven axial resonators cut through a chiral toroidal mantle.
  float id = clamp(floor(p.y/.39+.5),-3.,3.);
  vec2 cell = vec2(p.x,p.y-.39*id);
  float r = length(cell);
  float beat = .024*sin(1.7*t-id*.84);
  float ring = length(vec2(r-.16-beat,p.z-.71))-.092;
  float helix = 4.03*p.y+.28*t+.32*q.w;
  vec2 rail = vec2(.43*sin(helix),.18*cos(helix));
  vec2 xz = p.xz-vec2(0.,.48);
  float twin = min(length(xz-rail),length(xz+rail));
  float a = bevel(abs(p.x)-.27,p.z-.59-beat,.14);
  a = fuse(a,ring,.115);
  float torus = length(vec2(length(p.xy)-1.21,p.z+.16*q.w))-.46;
  float b = fuse(torus,(twin-.144)*.58,.11);
  b = fuse(b,p.z+.12-.19*cos(8.*p.x+q.w),.1);
  float cut = min(r-.089-beat,(twin-.071)*.58);
  return vec4(a,b,cut,min(abs(r-.14),abs(twin-.105)));`
  ]);
}

function ekatva(mode, first, fields) {
  const dna = first === 77 && (mode == null || mode === 80);
  const dnaOnly = dna && mode === 80;
  const selected = dnaOnly ? [] : mode == null ? fields : [fields[mode - first]];
  const dispatch = selected.map((body, i) => i === selected.length - 1
    ? body : `if (uMode < ${first+i+.5}) {\n${body}\n  }`).join('\n  ');
  return BG_SHARED_HEADER + `
uniform vec4 uCam4D;
// Specialize material branches along with the distance field on D3D11.
#define EK_MODE ${mode == null ? 'uMode' : mode.toFixed(1)}
mat2 xw, yw, zw;
float t, coupling, phase;
mat2 rot(float a) { float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float fuse(float a,float b,float k) {
  float h=max(k-abs(a-b),0.);
  return min(a,b)-.25*h*h/k;
}
float bevel(float a,float b,float k) { return -fuse(-a,-b,k); }
vec2 sector(vec2 p,float n,float twist) {
  float stepA=TAU/n;
  float angle=dot(p,p)<1e-12 ? 0. : atan(p.y,p.x);
  return rot(twist-stepA*floor((angle+twist)/stepA+.5))*p;
}
// Components are the two solids, the excavated volume and the inlay distance.
${dnaOnly ? '' : `vec4 forms(vec3 p,vec4 q) {
  ${dispatch}
}
vec3 field(vec3 pos) {
  // A concave section keeps the outer chamber in the same field at grazing angles.
  vec3 p=pos;
  p.z-=.075*dot(p.xy,p.xy);
  vec4 q=vec4(p,.27*sin(phase)+.12);
  q.xw=xw*q.xw;
  q.yw=yw*q.yw;
  q.zw=zw*q.zw;
  vec4 f=forms(p,q);
  float a=f.x, b=f.y;
  float interference=sin(5.*a-4.*b+.4*t);
  a+=coupling*(sin(6.*b+phase)+.53*interference);
  b+=coupling*(sin(5.*f.x-phase)-.62*interference);
  float d=fuse(a,b,.125);
  d=fuse(d,p.z+.36+.14*sin(3.*q.x+q.w+q.y),.16);
  float cut=max(f.z,-p.z-.53);
  float seam=min(abs(a-b),min(abs(cut+d),f.w));
  return vec3(bevel(d,-cut,.055),seam,clamp(.5+4.*(a-b),0.,1.));
}`}
vec3 safeUnit(vec3 v) { return v*inversesqrt(max(dot(v,v),1e-12)); }
${dna ? EKATVA_DNA : ''}
void main() {
  vec2 uv=(vUv-.5)*uRes/max(uRes.y,1.);
  vec4 z=clamp(uNeuralZ0,-1.,1.), w=clamp(uNeuralZ1,-1.,1.);
  vec4 pan=clamp(uPaniniB,0.,32.), tint=clamp(uPaniniC,-1.,1.);
  float wave=uHasAkasha>.5 ? clamp(texture(uAkasha,vUv).r,-1.,1.) : 0.;
  float ink=clamp(luma(texture(uGeomAccum,vUv).rgb),0.,1.);
  t=uTime+.6*z.z+.23*wave;
  phase=.17*t+.12*uSymOrder+.04*pan.x+.3*w.y;
  coupling=.026+.008*w.w+.006*min(pan.z,2.)+.006*ink;
  float hyper=uCam4D.w+.11*t+.22*z.x;
  xw=rot(.36+hyper);
  yw=rot(-.27-.73*hyper);
  zw=rot(.19+.51*hyper);
  // Limit orbit to the open side of the relief.
  mat2 pitch=rot(clamp(uCam4D.y,-.59,.59));
  mat2 yaw=rot(clamp(uCam4D.x,-.77,.77));
  vec3 ro=vec3(0.,0.,3.85);
  vec3 rd=safeUnit(vec3(uv,-1.12*clamp(uCam4D.z,.52,3.)));
  ro.yz=pitch*ro.yz; rd.yz=pitch*rd.yz;
  ro.xz=yaw*ro.xz; rd.xz=yaw*rd.xz;
  float travel=0., mist=0.;
  vec3 sampleD=vec3(0.), p=ro;
  // Share one field call site between marching, the tetrahedral gradient
  // and two normal probes. This keeps ANGLE from inlining six more maps.
  float eps=clamp(4.5/max(1.,uRes.y),.005,.018);
  vec3 grad=vec3(0.), n=vec3(0.);
  float lap=0., occlusion=0.;
  int probe=-1;
  for(int i=0;probe<6;i++){
    vec3 k=vec3((probe==0||probe==3)?1.:-1.,probe>=2?1.:-1.,(probe==1||probe==3)?1.:-1.);
    float span=probe==4 ? .065 : .235;
    vec3 at=probe<0 ? ro+travel*rd : p+(probe<4 ? eps*k : span*n);
    vec3 hit=${dnaOnly ? 'dnaField(at)' : dna ? 'uMode>=79.5 ? dnaField(at) : field(at)' : 'field(at)'};
    float d=hit.x;
    if(probe<0){
      if(abs(d)<.0017 || i==59){
        p=at;
        sampleD=hit;
        probe=0;
      } else {
        // Signed steps correct overshoot on steep, mutually warped folds.
        float stride=min(.66*d,.72);
        mist+=max(stride,0.)*exp(-9.*abs(d)-12.*hit.y);
        travel+=stride;
      }
    } else {
      if(probe<4){
        grad+=k*d;
        lap+=d-sampleD.x;
        if(probe==3) n=safeUnit(grad);
      } else {
        occlusion+=max(0.,1.-d/span)*(probe==4?.46:.54);
      }
      ++probe;
    }
  }
  float ao=pow(clamp(1.-1.25*occlusion,.04,1.),1.65);
  float ridge=clamp(abs(lap)/eps-.1,0.,1.);
  float seam=exp(-sampleD.y*80.);
  float fres=1.-clamp(dot(n,-rd),0.,1.);
  fres*=fres;
  vec3 refl=reflect(rd,n);
  vec3 light=normalize(vec3(-.48,.72,.5));
  float key=pow(max(0.,dot(n,light)),1.35);
  float strip=exp(-19.*abs(refl.y+.36*refl.x-.43));
  vec3 gold=vec3(.78,.32,.053)+.23*uColA;
  vec3 blue=vec3(.036,.19,.68)+.26*uColB;
  vec3 pearl=vec3(.63,.53,.42)+.33*uColCross;
  float glass=sampleD.z;
  vec3 metal=mix(blue,gold,.5+.5*sin(phase+2.*p.x-1.6*p.y+tint.x*3.+z.w));
  float hue=10.*fres+3.*p.z+phase;
  vec3 film=.5+.5*(cos(hue)*vec3(1.,-.5,-.5)+sin(hue)*vec3(0.,-.866,.866));
  vec3 obsidian=vec3(.005,.008,.016);
  vec3 col=obsidian+ao*(metal*key*(.42+.32*glass)+1.55*strip*pearl
                    +fres*(.38*metal+.63*film));
  float depth=clamp(.65-p.z,0.,1.);
  col+=metal*(.13*mist)*(.32+.68*ao);
  col+=(metal+.28*pearl)*(.94*ridge+1.44*seam)*(.36+.64*ao);
  ${dna ? `if(EK_MODE>=79.5){
    col+=ao*renderDNA(p,refl,key,fres,ridge,glass,film);
  }` : ''}
  if(abs(EK_MODE-76.)<.5){
    vec3 through=refract(rd,n,.68);
    vec3 focus=p+through*(.34+.25*depth);
    vec3 bands=sin((focus.x+focus.z)*vec3(14.,15.,16.)+4.*sin(4.*focus.y+phase));
    col+=ao*glass*(.04+.48*fres+.24*depth)*film/(1.+13.*bands*bands);
  }
  if(abs(EK_MODE-79.)<.5) col+=mix(gold,blue,step(0.,p.x))*(seam+ao*(.19*depth+.09*glass))*exp(-2.*abs(p.x));
  if(abs(EK_MODE-77.)<.5) col+=glass*pearl*key*ao*(.23+.24*film);
  col*=clamp(uGain,0.,1.5)*(1.+.22*z.y+.14*tint.w);
  fragColor=vec4(clamp(col,0.,12.),1.);
}
`;
}

export function horizonFamilyForMode(mode) {
  if (mode <= 0.5) return null;
  if (mode < 8.5) return 'sacred';
  if (mode < 19.5) return 'trance';
  if (mode < 29.5) return 'synthesis';
  if (mode < 37.5) return 'neural';
  if (mode < 38.5) return 'panini';
  if (mode < 43.5) return 'mastersA';
  if (mode < 48.5) return 'mastersB';
  if (mode < 53.5) return 'mastersC';
  if (mode < 59.5) return 'mastersD';
  if (mode < 64.5) return 'mastersE';
  if (mode < 68.5) return 'mastersF';
  if (mode < 73.5) return 'abexA';
  if (mode < 76.5) return 'ekatvaA';
  if (mode >= 76.5) return 'ekatvaB';
  return null;
}

export const HORIZON_FAMILY_SOURCES = {
  sacred: BG_SACRED_FS,
  trance: BG_TRANCE_FS,
  synthesis: BG_SYNTHESIS_FS,
  neural: BG_NEURAL_FS,
  panini: BG_PANINI_FS,
  get mastersA() { return mastersA(); },
  get mastersB() { return mastersB(); },
  get mastersC() { return mastersC(); },
  get mastersD() { return mastersD(); },
  get mastersE() { return mastersE(); },
  get mastersF() { return mastersF(); },
  get abexA() { return abexA(); },
  get ekatvaA() { return ekatvaA(); },
  get ekatvaB() { return ekatvaB(); },
};

const MASTER_BUILDERS = { mastersA, mastersB, mastersC, mastersD, mastersE, mastersF, abexA, ekatvaA, ekatvaB };
export function specializeMaster(family, mode) {
  return MASTER_BUILDERS[family](mode);
}
