// WebGL2 3D-Diepte HDR Nalicht + SIREN Neurale Interferentie + Multi-Pass Bloom + P7 Fosfor-Spoor
// + Lichtsmidse Creatieve Shader-Engine (Zwaartekrachtlens, Conforme Inversie, Caleidoscoop,
// Dunfilm-Prisma, Cymatische Resonantie, Vloeibaar Goud Caustics, AgX Filmic Tonemapping).
// 100% achterwaarts compatibel met sefirot/sefirot-app.js en klassieke 2D-buffers.

import { MAX_SEGS, MAX_CIRS } from './yantras-kern.js';
import { maakFluidSim, FLUID_PRESETS } from './fluid-sim.js';

const LINE_STYLES = new Map([
  ['nalicht', 0], ['sumi-inkt', 1], ['blauwdruk', 2], ['goudgravure', 3],
  ['neon-laser', 4], ['sterrenstof', 5], ['kalligrafie', 6],
]);
const DEFAULT_LINES = { style: 0, width: 1, flex: 0, grain: 0, flow: 0, time: 0 };
const DEFAULT_BASE_COLOR = new Float32Array([0.00182, 0.00212, 0.00304]);
const DEFAULT_COLOR_A = new Float32Array([0.60, 0.28, 0.08]);
const DEFAULT_COLOR_B = new Float32Array([0.16, 0.44, 0.62]);
const DEFAULT_COLOR_S = new Float32Array([0.55, 0.46, 0.28]);
const DEFAULT_COLOR_CROSS = new Float32Array([0.95, 0.86, 0.62]);
const ZERO_PARALLAX = new Float32Array(2);
const BLOOM_GAINS = [1.0, 0.0, 0.20, 0.36, 1.75, 0.60, 0.42];
const COMPOSITE_TEXTURE_UNITS = [0, 1, 2, 3, 5, 6, 7];
// Render-scale steps of the frame-time governor (tier 'helder' only, never below 1 CSS pixel).
const GOVERNOR_SCALES = [1, 0.85, 0.72, 0.61];
const EMPTY_OPTIONS = {};
const METAL_MODES = new Map([
  ['uit', 0], ['smederij', 1], ['bismut', 2], ['chroom', 3], ['damast', 4], ['titanium', 5],
]);
const METAL_TEXTURES = new Map([
  ['geborsteld', 0], ['gehamerd', 1], ['damast', 2], ['kwik', 3], ['oxide', 4],
]);

function bounded(value, fallback, min, max) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function lineSettings(opts, defaults, lines) {
  lines.style = opts.lineStyle == null ? defaults.style : (LINE_STYLES.get(opts.lineStyle) ?? 0);
  lines.width = bounded(opts.lineWidth, defaults.width, 0.15, 4.5);
  lines.flex = bounded(opts.lineFlex, defaults.flex, 0, 1);
  lines.grain = bounded(opts.lineGrain, defaults.grain, 0, 1);
  lines.flow = bounded(opts.lineFlow, defaults.flow, 0, 1);
  lines.time = Number.isFinite(opts.time) ? opts.time : defaults.time;
}

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s) || 'Shader compile error';
    gl.deleteShader(s);
    throw new Error(log);
  }
  return s;
}

function makeProg(gl, vs, fs) {
  const p = gl.createProgram();
  const s1 = compile(gl, gl.VERTEX_SHADER, vs);
  const s2 = compile(gl, gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, s1);
  gl.attachShader(p, s2);
  gl.linkProgram(p);
  gl.deleteShader(s1);
  gl.deleteShader(s2);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p) || 'Program link error';
    gl.deleteProgram(p);
    throw new Error(log);
  }
  return p;
}

// =========================================================================
// 1. PRIMITIVE SHADERS (3D Diepte + Energie-behoudende Optische DoF)
// =========================================================================
const STROKE_GLSL = `
uniform int uLineStyle;
uniform float uLineFlex;
uniform float uLineGrain;
uniform float uLineFlow;
uniform float uTime;
uniform float uPixelRatio;
const float STROKE_TAU = 6.28318530718;

float strokeHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float strokeBell(float distancePx, float sigma) {
  float x = distancePx / sigma;
  return exp(-0.5 * x * x);
}

float strokeWidth(float t, float phase) {
  if (uLineStyle == 1) return 0.58 + 0.94 * pow(max(sin(t * 3.14159265), 0.0), 0.8);
  if (uLineStyle == 6) return (0.55 + 0.85 * sin(t * 3.14159265)) * (0.91 + 0.09 * cos(phase));
  if (uLineStyle == 2) return 0.73;
  if (uLineStyle == 3) return 0.68;
  if (uLineStyle == 4) return 0.81;
  return 1.0;
}

float strokeCharacter(float k, float d, float core, float t, float lengthPx, float seed, bool closed) {
  float grainAmount = uLineGrain;
  if (uLineStyle == 1) {
    float wash = strokeBell(d, core * 2.7 + 0.33 * uPixelRatio);
    k = k * 1.14 + wash * 0.20;
    grainAmount = 0.31 + 0.69 * grainAmount;
  } else if (uLineStyle == 2) {
    float ticks = max(1.0, floor(lengthPx / (13.0 * uPixelRatio) + 0.5));
    float tick = 1.0 - smoothstep(0.055, 0.17, abs(fract(t * ticks + 0.5) - 0.5));
    float rail = strokeBell(abs(d) - core * 2.9 - 0.65 * uPixelRatio, core * 0.47 + 0.17 * uPixelRatio);
    k = k * 0.88 + rail * (0.13 + 0.24 * tick);
  } else if (uLineStyle == 3) {
    float burr = strokeBell(d - 0.63 * core, core * 0.57 + 0.14 * uPixelRatio);
    k = k * 0.88 + burr * 0.27;
    grainAmount = 0.14 + 0.86 * grainAmount;
  } else if (uLineStyle == 4) {
    float cycles = max(1.0, floor(lengthPx / (8.5 * uPixelRatio) + 0.5));
    float charge = 0.77 + 0.23 * cos(STROKE_TAU * cycles * t - uTime * 9.0 + seed);
    float corona = strokeBell(d, core * 3.6 + 1.25 * uPixelRatio);
    k = k * (1.13 + charge * 0.45) + corona * charge * 0.23;
  } else if (uLineStyle == 5) {
    float count = max(1.0, floor(lengthPx / (5.5 * uPixelRatio) + 0.5));
    float cells = t * count + 0.5;
    float cell = floor(cells);
    float starSeed = strokeHash(vec2(closed ? mod(cell, count) : cell, seed));
    float pointOffset = closed ? 0.0 : (starSeed - 0.5) * 0.42;
    float along = (fract(cells) - 0.5 - pointOffset) * lengthPx / count;
    float twinkle = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * (2.1 + starSeed * 3.4) + starSeed * 49.0), 3.0);
    float starRadius = (0.68 + 0.48 * starSeed) * max(core, 0.59 * uPixelRatio);
    float star = strokeBell(length(vec2(along, d)), starRadius);
    float fog = strokeBell(length(vec2(along, d)), starRadius * 2.4);
    k = k * 0.12 + (star * 2.5 + fog * 0.20) * twinkle;
    grainAmount = 0.19 + 0.81 * grainAmount;
  } else if (uLineStyle == 6) {
    float bristle = 0.53 + 0.47 * cos(d / uPixelRatio * 6.1 + seed + sin(t * STROKE_TAU) * 1.6);
    k = k * (0.44 + 0.56 * bristle) + 0.13 * strokeBell(d, core * 2.3 + 0.25 * uPixelRatio);
    grainAmount = 0.61 + 0.39 * grainAmount;
  }

  if (grainAmount > 0.0) {
    vec2 pixel = gl_FragCoord.xy / uPixelRatio;
    float tooth = strokeHash(floor(pixel * vec2(0.61, 1.13) + seed));
    float fibers = strokeHash(floor(pixel * vec2(0.23, 1.65)));
    float edge = smoothstep(0.35, 2.55, abs(d) / core);
    k *= mix(1.0, 0.30 + 0.81 * mix(tooth, fibers, edge * 0.6), grainAmount * (0.50 + 0.50 * edge));
  }
  if (uLineFlow > 0.0) {
    float wave = STROKE_TAU * t - uTime * 4.1 + seed;
    float pulse = 0.83 + 0.39 * cos(wave) + 0.22 * cos(wave * 3.0 + t * STROKE_TAU);
    k *= mix(1.0, pulse, uLineFlow);
  }
  return k;
}
`;

const SEG_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aQuad;
layout(location = 1) in vec4 aSeg;
layout(location = 2) in float aW;
layout(location = 3) in vec2 aDepth;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uScale;
uniform float uPad;
uniform float uPadMin;
uniform float uDofPad;
uniform float uFocusZ;
out vec2 vP;
out vec2 vA;
out vec2 vB;
out float vW;
out vec2 vDepth;
out vec2 vWorld;
flat out int vStrokeId;
void main() {
  vec2 A = vec2(uCenter.x + aSeg.x * uScale, uCenter.y + aSeg.y * uScale);
  vec2 B = vec2(uCenter.x + aSeg.z * uScale, uCenter.y + aSeg.w * uScale);
  vec2 d = B - A;
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(1.0, 0.0);
  vec2 perp = vec2(-dir.y, dir.x);
  // The quad only needs to cover this segment's own blur: in-focus lines get a tight quad,
  // defocused ones grow towards the frame-wide maximum uPad (at least four sigma either way).
  vec2 dz = abs(clamp(aDepth, 0.0, 1.0) - uFocusZ);
  float pad = min(uPad, uPadMin + uDofPad * max(dz.x, dz.y));
  vec2 pos = mix(A, B, aQuad.x) + dir * ((aQuad.x * 2.0 - 1.0) * pad) + perp * (aQuad.y * pad);
  vP = pos; vA = A; vB = B; vW = aW; vDepth = aDepth;
  vWorld = (pos - uCenter) / max(uScale, 1.0);
  vStrokeId = gl_InstanceID;
  vec2 ndc = (pos / uRes) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;

const SEG_FS = `#version 300 es
precision highp float;
in vec2 vP;
in vec2 vA;
in vec2 vB;
in float vW;
in vec2 vDepth;
in vec2 vWorld;
flat in int vStrokeId;
uniform float uS1;
uniform float uS2;
uniform float uDofPx;
uniform float uFocusZ;
uniform float uPad2;
uniform float uHdrScale;
uniform vec4 uChannel;
uniform float uRevealR;
uniform float uSharpMix;
out vec4 fragColor;
${STROKE_GLSL}
void main() {
  vec2 ab = vB - vA;
  float l2 = dot(ab, ab);
  float t = l2 > 1e-6 ? clamp(dot(vP - vA, ab) / l2, 0.0, 1.0) : 0.0;
  vec2 e = (vP - vA) - t * ab;
  float d2 = dot(e, e);
  if (d2 > uPad2) discard;
  float r = length(vWorld);
  float mask = 1.0 - smoothstep(uRevealR - 0.16, uRevealR + 0.04, r);
  if (mask <= 0.001) discard;
  bool styled = uLineStyle != 0 || uLineGrain > 0.0 || uLineFlow > 0.0 || uLineFlex > 0.0;
  float seed = 0.0;
  float profile = 1.0;
  if (styled) {
    // Anchor stroke variation to geometry so there is no per-frame noise.
    seed = strokeHash(vec2(float(vStrokeId), 17.0)) * STROKE_TAU;
    float phase = t * 9.0 + seed;
    profile = strokeWidth(t, phase);
    if (uLineFlex > 0.0) {
      float taper = 0.42 + 1.05 * sin(t * 3.14159265);
      float breath = 1.0 + 0.36 * sin(t * STROKE_TAU - uTime * 2.2 + seed);
      profile *= mix(1.0, max(0.22, taper * breath), uLineFlex);
    }
    if (uLineStyle == 6) {
      vec2 normal = l2 > 1e-6 ? vec2(-ab.y, ab.x) * inversesqrt(l2) : vec2(0.0, 1.0);
      e -= normal * sin(phase) * sin(t * 3.14159265) * uS1 * 1.55;
      d2 = dot(e, e);
    }
  }

  // Per-fragment interpolated 3D depth + energy-preserving optical DoF + 1/12 subpixel integration
  float vz = mix(vDepth.x, vDepth.y, t);
  float vzCl = clamp(vz, 0.0, 1.0);
  float depthScale = mix(mix(1.16, 1.52, uLineFlex), mix(0.84, 0.46, uLineFlex), vzCl);
  float s1z = uS1 * depthScale * profile;
  float defocus = uDofPx * abs(vzCl - uFocusZ);
  float s1Sq = s1z * s1z + defocus * defocus + 0.083333;
  float s2Sq = uS2 * uS2 + defocus * defocus * 1.55 + 0.083333;
  float core = sqrt(s1Sq);
  float peak1 = s1z / core;
  float peak2 = uS2 / sqrt(s2Sq);

  float k = mix(0.93, 0.985, uSharpMix) * peak1 * exp(-d2 / (2.0 * s1Sq))
          + mix(0.07, 0.015, uSharpMix) * peak2 * exp(-d2 / (2.0 * s2Sq));
  if (styled) {
    float lengthPx = uLineStyle == 2 || uLineStyle == 4 || uLineStyle == 5 ? sqrt(l2) : 0.0;
    k = strokeCharacter(k, sqrt(d2), core, t, lengthPx, seed, false);
  }
  // Diepte-sfeerperspectief (~5:1 voorgrond vs. diepe achtergrond voor sterk 3D-reliëf!)
  float depthAtten = mix(1.30, 0.42, smoothstep(0.10, 0.88, vzCl));
  float val = vW * k * uHdrScale * mask * depthAtten;
  fragColor = uChannel * val;
}`;

const CIR_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aQuad;
layout(location = 1) in vec4 aCir;
layout(location = 2) in float aDepth;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uScale;
uniform float uPad;
uniform float uPadMin;
uniform float uDofPad;
uniform float uFocusZ;
out vec2 vP;
out vec2 vC;
out float vR;
out float vW;
out float vDepth;
out vec2 vWorld;
flat out int vStrokeId;
void main() {
  vec2 C = vec2(uCenter.x + aCir.x * uScale, uCenter.y + aCir.y * uScale);
  float R = aCir.z * uScale;
  float pad = min(uPad, uPadMin + uDofPad * abs(aDepth - uFocusZ));
  vec2 pos = C + aQuad * (R + pad);
  vP = pos; vC = C; vR = R; vW = aCir.w; vDepth = aDepth;
  vWorld = (pos - uCenter) / max(uScale, 1.0);
  vStrokeId = gl_InstanceID;
  vec2 ndc = (pos / uRes) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;

const CIR_FS = `#version 300 es
precision highp float;
in vec2 vP;
in vec2 vC;
in float vR;
in float vW;
in float vDepth;
in vec2 vWorld;
flat in int vStrokeId;
uniform float uS1;
uniform float uS2;
uniform float uDofPx;
uniform float uFocusZ;
uniform float uPad2;
uniform float uHdrScale;
uniform vec4 uChannel;
uniform float uRevealR;
uniform float uSharpMix;
out vec4 fragColor;
${STROKE_GLSL}
void main() {
  vec2 radial = vP - vC;
  float radialOffset = length(radial) - vR;
  float d = abs(radialOffset);
  float d2 = d * d;
  if (d2 > uPad2) discard;
  float r = length(vWorld);
  float mask = 1.0 - smoothstep(uRevealR - 0.16, uRevealR + 0.04, r);
  if (mask <= 0.001) discard;
  bool styled = uLineStyle != 0 || uLineGrain > 0.0 || uLineFlow > 0.0 || uLineFlex > 0.0;
  float t = 0.0;
  float seed = 0.0;
  float profile = 1.0;
  if (styled) {
    t = fract(atan(radial.y, radial.x) / STROKE_TAU + 1.0);
    seed = strokeHash(vec2(float(vStrokeId), 31.0)) * STROKE_TAU;
    float phase = STROKE_TAU * t * 3.0 + seed;
    if (uLineStyle == 6) {
      d = radialOffset - sin(phase) * uS1 * 1.35;
      d2 = d * d;
      profile = 0.97 + 0.43 * cos(phase);
    } else if (uLineStyle == 1) {
      profile = 1.03 + 0.37 * cos(phase);
    } else {
      profile = strokeWidth(t, phase);
    }
    if (uLineFlex > 0.0) {
      float swell = 0.62 + 0.62 * cos(phase - uTime * 1.9);
      profile *= mix(1.0, max(0.24, swell), uLineFlex);
    }
  }
  float defocus = uDofPx * abs(vDepth - uFocusZ);
  float vzCir = clamp(vDepth, 0.0, 1.0);
  float depthScaleCir = mix(mix(1.0, 1.44, uLineFlex), mix(1.0, 0.52, uLineFlex), vzCir);
  float s1 = uS1 * depthScaleCir * profile;
  float s1Sq = s1 * s1 + defocus * defocus + 0.083333;
  float s2Sq = uS2 * uS2 + defocus * defocus * 1.55 + 0.083333;
  float core = sqrt(s1Sq);
  float peak1 = s1 / core;
  float peak2 = uS2 / sqrt(s2Sq);

  float k = mix(0.93, 0.985, uSharpMix) * peak1 * exp(-d2 / (2.0 * s1Sq))
          + mix(0.07, 0.015, uSharpMix) * peak2 * exp(-d2 / (2.0 * s2Sq));
  if (styled) {
    k = strokeCharacter(k, d, core, t, vR * STROKE_TAU, seed, true);
  }
  float depthAtten = mix(1.30, 0.42, smoothstep(0.10, 0.88, clamp(vDepth, 0.0, 1.0)));
  float val = vW * k * uHdrScale * mask * depthAtten;
  fragColor = uChannel * val;
}`;

const fullscreenVertex = (declarations = '', setup = '') => `#version 300 es
precision highp float;
out vec2 vUv;
${declarations}
void main() {
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
  ${setup}
}`;
const FULL_VS = fullscreenVertex();
// SIREN phases depend only on frame uniforms and are shared by every pixel.
// The same holds for the three metal lights and the caustic rotations.
const SCENE_VS = fullscreenVertex(`
uniform float uTime, uNeuralAmt, uNeuralSeed, uFieldWarp;
uniform float uMetalSpeed, uMetalPhase, uSymOrder;
flat out vec4 vSirenPhaseA, vSirenPhaseB;
flat out float vSirenClock;
flat out vec4 vMetalKey, vMetalRim, vMetalFill;
flat out vec2 vMetalKeyDir;
flat out vec3 vCausticCos, vCausticSin;
`, `
  float metalTurn = uTime * uMetalSpeed + uMetalPhase;
  float metalB = metalTurn * 1.61803398875 + 2.13;
  float metalC = metalTurn * 1.41421356237 * max(3.0, uSymOrder) / 6.0 - 1.04;
  vec2 metalKeyDir = vec2(cos(metalTurn), sin(metalTurn));
  vMetalKeyDir = metalKeyDir;
  vMetalKey = vec4(normalize(vec3(metalKeyDir * (0.62 + 0.20 * sin(metalB)), 1.0)), metalTurn);
  vMetalRim = vec4(normalize(vec3(vec2(cos(metalB), sin(metalB)) * 1.35, 0.82)), metalB);
  vMetalFill = vec4(normalize(vec3(vec2(cos(metalC), sin(metalC)) * 0.52, 1.0)), metalC);
  vec3 causticAngle = vec3(0.0, 2.0943951, 4.1887902) + uTime * 0.08;
  vCausticCos = cos(causticAngle);
  vCausticSin = sin(causticAngle);
  if (uNeuralAmt > 0.002) {
    float s = uNeuralSeed * 6.28318530718;
    vSirenPhaseA = vec4(0.3, 1.1, 2.2, 3.4) + s + vec4(0.18, -0.14, 0.22, -0.19) * uTime;
    vSirenPhaseB = vec4(0.8, 1.9, 2.9, 4.1) - s * 0.7 + vec4(-0.15, 0.21, -0.17, 0.13) * uTime;
    vSirenClock = cos(uTime * 0.45 + uFieldWarp);
  } else {
    vSirenPhaseA = vSirenPhaseB = vec4(0.0);
    vSirenClock = 0.0;
  }
`);

// =========================================================================
// 2. HDR SCÈNE-SHADER (SIREN + 4 Kanalen + Lichtsmidse + Horizon)
// =========================================================================
const SCENE_FS = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
flat in vec4 vSirenPhaseA, vSirenPhaseB;
flat in float vSirenClock;
flat in vec4 vMetalKey, vMetalRim, vMetalFill;
flat in vec2 vMetalKeyDir;
flat in vec3 vCausticCos, vCausticSin;
uniform sampler2D uAccum;
uniform sampler2D uPaint;
uniform highp usampler2D uMap;
uniform sampler2D uThangka;
uniform sampler2D uThangkaEdge;   // Sobel edges of uThangka, baked once on upload
uniform bool uThangkaBaked;
uniform highp sampler2D uFluidDye;
uniform highp sampler2D uFluidVel;
uniform int uFluidMode;        // 0=uit, 1=atmosfeer/inkt, 2=vloeibaar goud
uniform bool uFluidPacked;
uniform float uFluidStrength;
uniform float uFluidRefract;
uniform int uLineStyle;
uniform float uLineWidth;
uniform float uLineGrain;
uniform float uLineFlow;
uniform float uPixelRatio;
uniform vec2 uRes;
uniform vec2 uPaintCover;
uniform vec2 uThangkaCover;
uniform float uExposure;
uniform float uInvHdr;
uniform float uTime;
uniform float uSymOrder;
uniform float uNeuralAmt;
uniform float uPaintReveal;
uniform float uPaintStrength;
uniform float uThangkaReveal;
uniform float uThangkaStrength;
uniform float uThangkaEdgeFire;
uniform float uThangkaPeriphery;
uniform float uHorizonMode;     // 0=normaal, 1=nakshatra (27 maanhuizen), 2=tempelhorizon, 3=bardo, 4=himalaya
uniform float uHorizonGain;
uniform vec2 uParallax;
uniform float uRestDisk;
uniform float uRestRadius;
uniform float uBinduGlow;
uniform vec3 uBaseCol;
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uColS;
uniform vec3 uColP;
uniform vec3 uColCross;
uniform int uMetalMode;
uniform int uMetalTex;
uniform float uMetalAmt;
uniform float uMetalRough;
uniform float uMetalContrast;
uniform float uMetalSpeed;
uniform float uMetalSpan;
uniform float uMetalGeomLink;
uniform float uMetalScale;
uniform float uMetalPhase;
// Lichtsmidse creatieve shader-factoren (0 = exacte identiteit!)
uniform float uVortexAmt;
uniform float uInversionAmt;
uniform float uKaleidoFold;
uniform float uGravityLens;
uniform float uDispersion;
uniform float uIridescence;
uniform float uCymaticAmt;
uniform float uCymaticMode;
uniform float uCausticsAmt;
// fragBare is the same image without the metal plate. The phosphor history reads it, so the
// plate never leaves a trail and the scene is shaded once instead of twice.
layout(location = 0) out vec4 fragColor;
layout(location = 1) out vec4 fragBare;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float sigmoid(float x) { return 1.0 / (1.0 + exp(-clamp(x, -12.0, 12.0))); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

float paperHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float paperNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(paperHash(i), paperHash(i + vec2(1.0, 0.0)), f.x),
             mix(paperHash(i + vec2(0.0, 1.0)), paperHash(i + vec2(1.0)), f.x), f.y);
}

vec3 materialLinear(vec3 rgb) {
  return pow((rgb + 0.055) / 1.055, vec3(2.4));
}

float ruledLine(float coord, float halfWidth) {
  float phase = abs(fract(coord + 0.5) - 0.5);
  float aa = max(fwidth(coord), 0.0001);
  return (1.0 - smoothstep(max(0.0, halfWidth - aa * 0.45), halfWidth + aa * 0.55, phase))
         * (1.0 - smoothstep(0.25, 0.75, aa));
}

// The fluid textures have a single level, so an explicit LOD reads the same texel and keeps
// these lookups legal inside per-pixel branches.
vec4 fluidDye(vec2 uv) {
  return max(textureLod(uFluidDye, uv, 0.0), vec4(0.0)) * (uFluidPacked ? 4.0 : 1.0);
}

vec2 fluidVelocity(vec2 uv) {
  vec4 encoded = textureLod(uFluidVel, uv, 0.0);
  // In RGBA8 staan de hoge bytes in RG en de restbytes in BA.
  return uFluidPacked ? ((encoded.rg * 256.0 + encoded.ba) * 255.0 - 32768.0) * (8.0 / 32512.0)
                      : encoded.rg;
}

vec3 goldReflection(vec2 uv, float density) {
  vec2 dyePx = 1.0 / vec2(textureSize(uFluidDye, 0));
  vec2 velPx = 1.0 / vec2(textureSize(uFluidVel, 0));
  vec2 dx = vec2(dyePx.x, 0.0), dy = vec2(0.0, dyePx.y);
  vec2 gradient = vec2(fluidDye(uv + dx).a - fluidDye(uv - dx).a,
                       fluidDye(uv + dy).a - fluidDye(uv - dy).a);
  vec2 vx = vec2(velPx.x, 0.0), vy = vec2(0.0, velPx.y);
  vec2 dVx = fluidVelocity(uv + vx) - fluidVelocity(uv - vx);
  vec2 dVy = fluidVelocity(uv + vy) - fluidVelocity(uv - vy);
  vec3 normal = normalize(vec3(-gradient * 5.5 + vec2(dVy.x, -dVx.y) * 0.33, 1.0));
  float key = pow(max(dot(normal, normalize(vec3(-0.49, 0.62, 1.0))), 0.0), 28.0);
  float rim = pow(max(dot(normal, normalize(vec3(0.72, -0.37, 1.0))), 0.0), 12.0);
  float body = 1.0 - exp(-density * 1.45);
  return body * (vec3(0.48, 0.15, 0.024) + vec3(1.0, 0.67, 0.22) * rim * 0.73
               + vec3(1.6, 1.31, 0.70) * key);
}

// 'added' is exactly what the metal plate contributes on top of the bare background.
vec3 blendMetalBackground(vec3 base, vec3 metalLin, float amount, out vec3 added) {
  added = amount > 0.0 ? (metalLin - base) * amount : vec3(0.0);
  return base + added;
}

vec3 drawMaterial(vec2 px, vec2 uv, float r, vec4 acc, float energy, float crossE,
                  float bindu, vec3 geomLin, vec3 inkOpticalDepth, vec3 metalLin, float metalAmt,
                  out vec3 metalDelta) {
  // Washi (style 1) never feeds the phosphor history, so its gold leaf needs no tracking.
  metalDelta = vec3(0.0);
  float core = 1.0 - exp(-energy * 1.3);
  float tooth = 0.0;
  if (uLineStyle == 1 || uLineStyle == 3 || uLineStyle == 6) {
    tooth = paperNoise(px * vec2(0.25, 0.76)) - 0.5;
  }
  vec3 color;
  if (uLineStyle == 1) {
    float warp = paperNoise(px * vec2(0.071, 0.19)) - 0.5;
    float weft = paperNoise(px * vec2(0.50, 0.087)) - 0.5;
    float mottling = paperNoise(px * 0.026) - 0.5;
    float fibers = (warp + weft) * 0.036 + tooth * (0.017 + uLineGrain * 0.038) + mottling * 0.027;
    vec3 paper = materialLinear(vec3(239.0, 231.0, 214.0) / 255.0);
    if (metalAmt > 0.0) {
      vec3 leaf = clamp(vec3(0.43, 0.41, 0.37) + metalLin * 0.90 + luma(metalLin) * 0.42, 0.0, 1.0);
      paper = mix(paper, leaf, metalAmt * 0.32);
    }
    paper *= (1.0 + fibers) * (1.0 - smoothstep(0.28, 1.72, r) * 0.13);
    paper *= exp(-inkOpticalDepth);
    float wash = 1.0 - exp(-energy * (2.1 + tooth * 0.5));
    vec3 ink = mix(vec3(0.22, 0.188, 0.163), vec3(0.005, 0.007, 0.013), core);
    float seals = smoothstep(0.47, 1.6, crossE + acc.b * 0.39) * 0.78;
    seals = max(seals, min(0.85, bindu * 0.65));
    color = mix(mix(paper, ink, wash), vec3(0.38, 0.018, 0.008), seals);
  } else if (uLineStyle == 2) {
    vec2 grid = px - uRes / (2.0 * uPixelRatio);
    float fine = max(ruledLine(grid.x / 12.0, 0.026), ruledLine(grid.y / 12.0, 0.026));
    float majorX = ruledLine(grid.x / 60.0, 0.009);
    float majorY = ruledLine(grid.y / 60.0, 0.009);
    float axes = 1.0 - smoothstep(0.35, 1.25, min(abs(grid.x), abs(grid.y)));
    vec3 base = mix(materialLinear(vec3(7.0, 24.0, 52.0) / 255.0),
                    materialLinear(vec3(13.0, 41.0, 82.0) / 255.0), exp(-r * r * 0.85));
    base += vec3(0.028, 0.097, 0.19) * (fine * 0.20 + max(majorX, majorY) * 0.43
                                         + majorX * majorY * 0.65 + axes * 0.30);
    base = blendMetalBackground(base, metalLin, metalAmt, metalDelta);
    float drafting = smoothstep(0.08, 0.61, core);
    vec3 stroke = mix(vec3(0.049, 0.49, 0.88), vec3(0.88, 0.98, 1.0), drafting);
    color = base + stroke * (core * 1.21 + bindu * 0.31);
  } else if (uLineStyle == 3) {
    float hatchA = ruledLine((px.x + px.y * 1.28) / 7.0, 0.09);
    float hatchB = ruledLine((px.x - px.y * 0.78) / 9.0, 0.075);
    vec2 reliefOffset = vec2(-0.8, 0.8) * uPixelRatio / uRes * sqrt(uLineWidth);
    vec4 plateNW = texture(uAccum, clamp(uv + reliefOffset, 0.001, 0.999));
    vec4 plateSE = texture(uAccum, clamp(uv - reliefOffset, 0.001, 0.999));
    float relief = dot(plateSE - plateNW, vec4(uInvHdr * uExposure));
    float ridge = clamp(relief, 0.0, 1.0);
    float cut = clamp(-relief, 0.0, 1.0);
    float hatch = hatchA * (0.25 + 0.55 * core) + hatchB * (0.17 + 0.26 * core);
    vec3 plate = materialLinear(vec3(20.0, 16.0, 11.0) / 255.0);
    plate *= (1.0 + tooth * (0.19 + uLineGrain * 0.31)) * (1.0 - 0.55 * hatch);
    plate = blendMetalBackground(plate, metalLin, metalAmt, metalDelta);
    metalDelta *= 1.0 - cut * 0.63;
    vec3 leaf = mix(vec3(0.36, 0.18, 0.054), vec3(0.97, 0.69, 0.32), core);
    color = (plate + leaf * core * (0.72 - hatch * 0.26)) * (1.0 - cut * 0.63)
          + vec3(1.0, 0.73, 0.33) * (ridge * 0.48 + bindu * 0.30);
  } else if (uLineStyle == 4) {
    float fringeSample = uPixelRatio * (0.75 + 0.55 * uLineWidth) / uRes.x;
    vec4 shifted = texture(uAccum, clamp(uv + vec2(fringeSample, 0.0), 0.001, 0.999));
    float fringe = clamp(dot(shifted, vec4(uInvHdr * uExposure)) - energy, 0.0, 1.25);
    float sheen = 0.91 + 0.09 * sin(uTime * 5.2 - r * 21.0) * uLineFlow;
    vec3 plasma = vec3(0.025, 0.78, 1.45) * (1.0 - exp(-acc.r * 2.1))
                + vec3(1.19, 0.04, 0.71) * (1.0 - exp(-acc.g * 2.3))
                + vec3(1.15, 0.44, 0.027) * (1.0 - exp(-(acc.b + acc.a) * 1.75));
    float white = smoothstep(0.67, 1.83, energy);
    vec3 base = blendMetalBackground(vec3(0.003, 0.001, 0.012), metalLin, metalAmt, metalDelta);
    color = base + plasma * sheen * 0.57 + geomLin * 0.10
          + vec3(1.71, 1.60, 1.80) * white + vec3(0.46, 0.06, 0.74) * fringe * 0.54 + bindu * plasma;
  } else if (uLineStyle == 5) {
    float haze = exp(-1.3 * r * r) * (0.42 + 0.58 * paperNoise(px * 0.013));
    vec3 night = vec3(0.0014, 0.0021, 0.0091) + vec3(0.014, 0.009, 0.039) * haze;
    night = blendMetalBackground(night, metalLin, metalAmt, metalDelta);
    vec3 stars = mix(vec3(0.18, 0.32, 0.86), vec3(1.05, 0.72, 0.34), clamp(acc.r + acc.b, 0.0, 1.0));
    float sparkle = smoothstep(0.36, 1.75, energy);
    color = night + stars * (core * 0.69 + bindu * 0.22) + geomLin * 0.38
          + vec3(0.80, 0.91, 1.2) * sparkle;
  } else {
    float paper = paperNoise(px * 0.043) * 0.32 + tooth * (0.67 + uLineGrain * 0.4);
    vec3 charcoal = vec3(0.018, 0.010, 0.009) * (0.92 + paper);
    charcoal = blendMetalBackground(charcoal, metalLin, metalAmt, metalDelta);
    vec3 pigment = mix(vec3(0.30, 0.009, 0.011), vec3(0.98, 0.26, 0.058), core);
    float ember = smoothstep(0.66, 1.77, crossE + acc.b * 0.34);
    color = charcoal + pigment * core * (0.86 + paper * 0.45)
          + vec3(1.46, 0.68, 0.13) * (ember * 0.48 + bindu * 0.31);
  }
  return color;
}

// Fallback only: uThangkaEdge normally holds this filter, baked once per image (THANGKA_EDGE_FS).
float thangkaEdge(vec2 uv, vec2 px) {
  float tl = luma(texture(uThangka, uv + vec2(-px.x, -px.y)).rgb);
  float tc = luma(texture(uThangka, uv + vec2(  0.0, -px.y)).rgb);
  float tr = luma(texture(uThangka, uv + vec2( px.x, -px.y)).rgb);
  float ml = luma(texture(uThangka, uv + vec2(-px.x,   0.0)).rgb);
  float mr = luma(texture(uThangka, uv + vec2( px.x,   0.0)).rgb);
  float bl = luma(texture(uThangka, uv + vec2(-px.x,  px.y)).rgb);
  float bc = luma(texture(uThangka, uv + vec2(  0.0,  px.y)).rgb);
  float br = luma(texture(uThangka, uv + vec2( px.x,  px.y)).rgb);
  float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
  float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
  return clamp(length(vec2(gx, gy)) * 1.35, 0.0, 1.0);
}

// 3-laags SIREN neuraal netwerk (8 -> 8 -> 2)
vec2 evalSiren(vec4 x0, vec4 x1) {
  const mat4 W1a = mat4(
     0.82, -0.45,  0.64,  0.28,
    -0.38,  0.79,  0.52, -0.41,
     0.61,  0.57, -0.74,  0.33,
     0.29, -0.63,  0.48,  0.71
  );
  const mat4 W1b = mat4(
     0.54,  0.37, -0.62,  0.44,
    -0.49,  0.68,  0.31, -0.55,
     0.41, -0.52,  0.73,  0.26,
    -0.66,  0.24,  0.47,  0.58
  );
  const mat4 W1c = mat4(
    -0.57,  0.64,  0.39, -0.48,
     0.72, -0.31,  0.56,  0.29,
     0.35,  0.59, -0.61,  0.47,
    -0.44, -0.53,  0.68,  0.36
  );
  const mat4 W1d = mat4(
     0.63, -0.41,  0.49, -0.35,
     0.34,  0.67, -0.52,  0.42,
    -0.58,  0.46,  0.38,  0.61,
     0.47,  0.33, -0.64,  0.51
  );
  vec4 h1a = sin(3.1 * (W1a * x0 + W1b * x1) + vSirenPhaseA);
  vec4 h1b = sin(3.1 * (W1c * x0 + W1d * x1) + vSirenPhaseB);

  const mat4 W2a = mat4(
     0.62, -0.48,  0.37,  0.51,
     0.44,  0.59, -0.53, -0.32,
    -0.55,  0.36,  0.64,  0.29,
     0.31, -0.61,  0.42,  0.57
  );
  const mat4 W2b = mat4(
    -0.41,  0.56,  0.49, -0.38,
     0.58, -0.34,  0.46,  0.52,
     0.47,  0.51, -0.59,  0.33,
    -0.52, -0.44,  0.39,  0.61
  );
  vec4 h2a = sin(1.45 * (W2a * h1a + W2b * h1b) + vec4(0.2, -0.4, 0.6, -0.2));
  vec4 h2b = sin(1.45 * (W2b * h1a - W2a * h1b) + vec4(-0.3, 0.5, -0.5, 0.4));

  float m = dot(h2a, vec4(0.45, -0.35, 0.52, 0.28)) + dot(h2b, vec4(0.31, 0.44, -0.29, 0.37));
  float phi = dot(h2a, vec4(-0.38, 0.54, 0.27, -0.49)) + dot(h2b, vec4(0.51, -0.33, 0.46, 0.29));
  return vec2(m, phi);
}

// Vaste UV-keten voor Lichtsmidse: vortex -> conforme inversie -> caleidoscoop -> zwaartekrachtlens
vec2 warpCoord(vec2 p, out float lensRing) {
  lensRing = 0.0;
  vec2 q = p;

  // 1. Vortex / Kwantum-torsie UV-werveling
  if (uVortexAmt > 0.001) {
    float r2 = dot(q, q);
    float ang = uVortexAmt * 1.15 * exp(-r2 * 0.95) * (0.65 + 0.35 * sin(uTime * 0.55));
    float c = cos(ang), s = sin(ang);
    q = mat2(c, -s, s, c) * q;
  }

  // 2. Conforme cirkel-inversie (binnen wordt buiten: z -> r_inv^2 / conj(z))
  if (uInversionAmt > 0.001) {
    float r2 = dot(q, q);
    float invR2 = 0.46;
    vec2 qInv = vec2(q.x, -q.y) * (invR2 / max(r2, 0.045));
    // Zachte grens zodat de buitenrand vloeiend blijft
    float lim = length(qInv);
    if (lim > 1.85) qInv *= 1.85 / lim;
    q = mix(q, qInv, uInversionAmt);
  }

  // 3. Caleidoscoop / Dihedrale spiegeling (N spiegelsectoren)
  if (uKaleidoFold >= 1.5) {
    float n = floor(uKaleidoFold + 0.5);
    float sector = TAU / n;
    float a = atan(q.y, q.x) + PI;
    float m = mod(a, sector);
    if (m > sector * 0.5) m = sector - m;
    float r = length(q);
    q = vec2(cos(m), sin(m)) * r;
  }

  // 4. Relativistische Zwaartekrachtlens / Einstein-Ring (beta = theta - theta_E^2 / theta)
  if (uGravityLens > 0.001) {
    float r2 = dot(q, q);
    float r = sqrt(r2);
    float rE = 0.36 + 0.24 * uGravityLens;
    float eps2 = 0.0045;
    float deflect = (uGravityLens * rE * rE) / (r2 + eps2);
    // Zachte uitloop naar de buitenrand
    float falloff = 1.0 - smoothstep(0.15, 1.9, r);
    q = q * (1.0 - min(deflect * falloff, 1.85));
    // Gloeiring precies op de Einstein-straal
    float dE = abs(r - rE * sqrt(max(uGravityLens, 0.05)));
    lensRing = exp(-dE * dE * 320.0) * uGravityLens;
  }

  return q;
}

// Dunnefilm-interferentiekleur (zeepbel / olie op water: 2 n d cos(theta) = m lambda)
vec3 thinFilmSpectrum(float thickness, float energy) {
  vec3 phase = thickness * vec3(1.0, 1.12, 1.34) + energy * 1.4;
  vec3 spec = 0.5 + 0.5 * cos(TAU * phase + vec3(0.0, 2.094, 4.188));
  return mix(vec3(1.0), spec * 1.35 + 0.15, 0.82);
}

// Hoogte, helling, ruwheidsverschil en borstelrichting van het metaaloppervlak.
struct MetalSurface {
  float h;
  vec2 dN;
  float roughness;
  vec2 tangent;
};

MetalSurface metalMicrotexture(vec2 p, float r, float theta, float clock, float gField) {
  vec2 q = p * uMetalScale;
  vec2 radial = vec2(1.0, 0.0);
  if ((uMetalTex == 0 || uMetalTex == 3) && r > 0.0001) radial = p / r;
  vec2 around = vec2(-radial.y, radial.x);
  MetalSurface surface;
  if (uMetalTex == 0) {
    float scaledR = r * uMetalScale;
    float folds = max(1.0, floor(uSymOrder + 0.5));
    float ring = scaledR * 184.0 + 1.2 * sin(folds * theta)
               + 0.8 * sin(scaledR * 71.0);
    float hair = folds * max(1.0, floor(148.0 * uMetalScale / folds)) * theta
               + 2.4 * sin(scaledR * 19.0);
    float ringDetail = 1.0 - smoothstep(0.7, 2.7, fwidth(ring));
    float hairDetail = (1.0 - smoothstep(0.7, 2.7, fwidth(hair))) * smoothstep(0.02, 0.30, r);
    float h = 0.62 * sin(ring) * ringDetail + 0.38 * sin(hair) * hairDetail;
    vec2 dN = radial * cos(ring) * ringDetail * 0.105 + around * cos(hair) * hairDetail * 0.051;
    surface = MetalSurface(h, dN, h * 0.064, around);
  } else if (uMetalTex == 1) {
    vec2 grid = q * 11.0;
    vec2 cell = floor(grid);
    vec2 local = fract(grid);
    vec2 delta = vec2(0.0), closest = vec2(0.0);
    float first = 5.0, second = 5.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 i = vec2(float(x), float(y));
        vec2 id = cell + i;
        vec2 jitter = vec2(paperHash(id + 19.1), paperHash(id - 31.7));
        vec2 d = local - (i + 0.22 + 0.56 * jitter);
        float distance2 = dot(d, d);
        if (distance2 < first) {
          second = first;
          first = distance2;
          closest = id;
          delta = d;
        } else {
          second = min(second, distance2);
        }
      }
    }
    float facetAngle = TAU * paperHash(closest + 47.6);
    vec2 facet = vec2(cos(facetAngle), sin(facetAngle));
    float lip = 1.0 - smoothstep(0.0, 0.16, second - first);
    float tilt = 0.14 + 0.30 * paperHash(closest - 4.3);
    float h = dot(delta, facet) * tilt + lip * 0.16 - 0.28;
    surface = MetalSurface(h, tilt * facet + delta * lip * 0.36, 0.064 + lip * 0.104, facet);
  } else if (uMetalTex == 2) {
    float fold = 9.0 * q.x + 2.5 * sin(q.y * 6.0) + 1.6 * sin((q.x + q.y) * 11.0);
    float layer = 46.0 * q.y + 6.0 * sin(fold) + 2.0 * sin(q.x * 17.0);
    vec2 foldGrad = vec2(9.0, 15.0 * cos(q.y * 6.0)) + 17.6 * cos((q.x + q.y) * 11.0);
    vec2 layerGrad = vec2(34.0 * cos(q.x * 17.0), 46.0) + 6.0 * cos(fold) * foldGrad;
    float detail = 1.0 - smoothstep(0.45, 2.3, fwidth(layer));
    float steel = sin(layer);
    float h = detail * (steel * 0.72 + sin(layer * 2.0) * 0.23);
    vec2 dN = (cos(layer) * 0.72 + cos(layer * 2.0) * 0.46) * layerGrad * (0.0025 * detail);
    surface = MetalSurface(h, dN, -0.084 * steel * detail, normalize(vec2(layerGrad.y, -layerGrad.x) + 0.0001));
  } else if (uMetalTex == 3) {
    float wave = 6.0 * q.x + 2.3 * sin(3.2 * q.y - clock * 0.32) + clock * 0.46;
    float ripple = 8.0 * r * uMetalScale - clock * 0.74 + 1.7 * gField;
    float h = 0.54 * sin(wave) + 0.32 * sin(ripple);
    vec2 waveGrad = vec2(6.0, 7.36 * cos(3.2 * q.y - clock * 0.32));
    vec2 dN = 0.020 * cos(wave) * waveGrad + 0.078 * cos(ripple) * radial;
    surface = MetalSurface(h, dN, -0.12 + h * 0.025, around);
  } else {
    vec2 grid = q * 4.6;
    vec2 cell = floor(grid);
    vec2 local = fract(grid) - 0.5;
    float square = max(abs(local.x), abs(local.y));
    float level = (0.5 - square) * 12.0;
    float edge = fract(level);
    float aa = clamp(12.0 * max(fwidth(grid.x), fwidth(grid.y)), 0.04, 0.42);
    float rise = smoothstep(1.0 - aa * 2.0, 1.0, edge);
    float h = (floor(level) + rise) / 6.0 + 0.19 * paperHash(cell + 23.8);
    vec2 axis = abs(local.x) > abs(local.y) ? vec2(sign(local.x), 0.0) : vec2(0.0, sign(local.y));
    float bevel = smoothstep(1.0 - aa * 2.0, 1.0 - aa, edge) * (1.0 - smoothstep(1.0 - aa, 1.0, edge));
    vec2 tilt = (vec2(paperHash(cell + 5.1), paperHash(cell - 8.4)) - 0.5) * 0.38;
    surface = MetalSurface(h, tilt + axis * (0.06 + 0.36 * bevel), 0.08 + 0.12 * bevel, vec2(1.0, 0.0));
  }
  return surface;
}

float metalAccumEnergy(vec2 uv) {
  vec4 a = textureLod(uAccum, clamp(uv, 0.001, 0.999), 0.0);
  float energy = dot(max(a, 0.0), vec4(1.0, 1.0, 0.82, 0.75)) * uInvHdr * uExposure;
  return 1.0 - exp(-max(energy, 0.0) * 1.15);
}

vec3 metalSpectrum(float angle) {
  vec3 srgb = clamp(abs(fract(angle / TAU + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  srgb = srgb * srgb * (3.0 - 2.0 * srgb);
  // Cubic fit of the sRGB decode (error below 0.002): this runs four times per metal pixel.
  return srgb * (srgb * (srgb * 0.305306011 + 0.682171111) + 0.012522878);
}

// Anisotrope GGX-verdeling en Smith-maskering met Schlick-Fresnel.
// viewTerm = (N.V, view half of the Smith term); both are shared by the three lights.
vec3 metalSpecular(vec3 N, vec3 T, vec3 B, vec3 V, vec3 L, vec2 alpha, vec3 F0, vec2 viewTerm) {
  vec3 H = normalize(V + L);
  float nl = max(dot(N, L), 0.0);
  float nh = max(dot(N, H), 0.0);
  vec2 ht = vec2(dot(H, T), dot(H, B)) / alpha;
  float d = dot(ht, ht) + nh * nh;
  float ggx = 1.0 / max(PI * alpha.x * alpha.y * d * d, 0.00001);
  float lambdaV = nl * viewTerm.y;
  float lambdaL = viewTerm.x * length(vec3(alpha * vec2(dot(L, T), dot(L, B)), nl));
  float f = 1.0 - clamp(dot(V, H), 0.0, 1.0);
  float f2 = f * f;
  vec3 fresnel = F0 + (1.0 - F0) * (f2 * f2 * f);
  return ggx * (0.5 * nl / max(lambdaV + lambdaL, 0.0001)) * fresnel;
}

vec3 evalMetallicBackground(vec2 p, float r, float theta, vec2 sampleUv, vec2 nn, float strokeEnergy) {
  float clock = uTime * uMetalSpeed;
  float link = uMetalGeomLink;
  theta = r > 0.0001 ? theta : 0.0;
  float gField = 0.0;
  vec2 gGrad = vec2(0.0);
  if (link > 0.0) {
    vec2 nearAxis = vec2(0.018, 0.0);
    vec2 farAxis = vec2(0.0, 0.055);
    float left = metalAccumEnergy(sampleUv - nearAxis);
    float right = metalAccumEnergy(sampleUv + nearAxis);
    float down = metalAccumEnergy(sampleUv - farAxis);
    float up = metalAccumEnergy(sampleUv + farAxis);
    gField = dot(vec4(left, right, down, up), vec4(0.25));
    gGrad = vec2((right - left) / 0.036, (up - down) / 0.110);
    gGrad /= 12.0 + length(gGrad);
  }

  MetalSurface surface = metalMicrotexture(p, r, theta, clock, gField * link);
  float lobes = uSymOrder * theta - clock * 0.22;
  float radial = 4.3 * r - clock * 0.35;
  float symmetryFade = smoothstep(0.03, 0.36, r);
  float interference = 0.58 * cos(lobes + 0.42 * nn.x) * symmetryFade
                     + 0.42 * sin(radial + 0.57 * nn.y);
  // Light directions and their phase angles are per-frame constants from the vertex shader.
  float a = vMetalKey.w;
  float b = vMetalRim.w;
  float c = vMetalFill.w;
  vec2 keyDir = vMetalKeyDir;
  vec3 key = vMetalKey.xyz;
  vec3 rim = vMetalRim.xyz;
  vec3 fill = vMetalFill.xyz;

  vec2 curved = p * (-0.42 / (1.0 + r * 0.32));
  vec2 roll = vec2(sin(p.y * 3.1 + c), cos(p.x * 2.8 - b)) * 0.18;
  vec2 relief = gGrad * (uMetalTex == 3 ? 1.64 : 1.12)
              + vec2(cos(theta), sin(theta)) * interference * 0.17 * symmetryFade;
  vec3 N = normalize(vec3(curved + roll - surface.dN - relief * link, 1.0));
  vec3 V = normalize(vec3(-0.15 * p, 1.0));
  vec3 T = normalize(vec3(surface.tangent, -dot(N.xy, surface.tangent) / N.z));
  vec3 B = cross(N, T);
  float rough = clamp(uMetalRough + surface.roughness, 0.06, 0.95);
  float anisotropy = uMetalTex == 0 ? 2.9 : uMetalTex == 2 ? 1.85 : 1.15;
  float width = 0.052 + rough * rough;
  vec2 alpha = width * vec2(anisotropy, 1.0 / anisotropy);

  vec3 alloy = vec3(0.68, 0.43, 0.24);
  if (uMetalMode == 2) alloy = vec3(0.64, 0.54, 0.70);
  if (uMetalMode == 3) alloy = vec3(0.82, 0.85, 0.88);
  if (uMetalMode == 4) alloy = vec3(0.57, 0.61, 0.66);
  if (uMetalMode == 5) alloy = vec3(0.52, 0.65, 0.77);
  vec3 palette = max(mix(uColA, uColB, 0.40), 0.0);
  vec3 baseMetalCol = clamp(mix(alloy, palette / (0.18 + max(palette.r, max(palette.g, palette.b))), 0.24), 0.08, 0.95);

  float specPhase = uMetalPhase + clock * 0.28
                  + link * (gField * 0.65 + 0.24 * cos(lobes) * symmetryFade + 0.35 * r + 0.25 * nn.y);
  float filmStrength = uMetalTex == 4 ? 0.88 : uMetalMode == 2 ? 0.65 : uMetalMode == 5 ? 0.26 : 0.06;
  float incidence = clamp(dot(N, V), 0.0, 1.0);
  float thickness = (0.15 + max(surface.h, 0.0) * 1.42) * incidence;
  vec3 chroma = metalSpectrum(specPhase + filmStrength * thickness * 1.25);
  vec3 film = thinFilmSpectrum(thickness, specPhase / TAU);
  chroma *= mix(vec3(1.0), film, filmStrength * 0.84);
  vec3 F0 = mix(baseMetalCol, clamp(0.09 + 0.83 * chroma, 0.0, 0.98), uMetalSpan * 0.88);
  vec3 shadow = mix(baseMetalCol, 0.08 + 0.77 * metalSpectrum(specPhase + PI), uMetalSpan * 0.90);
  vec3 rimF0 = mix(F0, 0.12 + 0.77 * metalSpectrum(specPhase + 0.74), uMetalSpan * 0.46);
  vec3 fillF0 = mix(F0, 0.13 + 0.76 * metalSpectrum(specPhase - 0.57), uMetalSpan * 0.38);

  float edgeLight = dot(gGrad, keyDir);
  float pool = clamp(0.46 + 0.22 * sin(dot(p, keyDir) * 5.2 + a)
                    + 0.12 * cos(dot(p, vec2(-keyDir.y, keyDir.x)) * 3.6 - b)
                    + link * (0.25 * interference + 0.44 * edgeLight + 0.19 * gField), 0.0, 1.0);
  float chiaroscuro = pow(0.035 + 0.965 * pool, uMetalContrast);
  float etched = uMetalTex == 2 ? mix(0.38, 1.18, smoothstep(-0.54, 0.52, surface.h))
                               : 0.91 + 0.17 * surface.h;
  float nv = max(dot(N, V), 0.001);
  vec2 viewTerm = vec2(nv, length(vec3(alpha * vec2(dot(V, T), dot(V, B)), nv)));
  vec3 lit = metalSpecular(N, T, B, V, key, alpha, F0, viewTerm) * 0.28
           + metalSpecular(N, T, B, V, rim, alpha, rimF0, viewTerm) * 0.14
           + metalSpecular(N, T, B, V, fill, alpha, fillF0, viewTerm) * 0.083;
  vec3 plate = etched * (mix(shadow, F0, pool) * (0.010 + 0.28 * chiaroscuro)
               + lit * (0.07 + 0.93 * chiaroscuro) * (1.0 + link * (gField * 0.72 + max(edgeLight, 0.0))));
  // Rol felle reflecties af en geef zwakke lijnen lokaal ruimte boven de metaalplaat.
  float peak = max(plate.r, max(plate.g, plate.b));
  float headroom = mix(0.49, 0.13, link * smoothstep(0.018, 0.52, strokeEnergy));
  return plate / (1.0 + peak / headroom);
}

// Analytische Vloeibaar Goud Caustics (drie overlappende golfvelden)
float evalCaustics(vec2 p, float t) {
  vec2 q = p * 3.2;
  float c = 0.0;
  for (int i = 0; i < 3; i++) {
    // Same rotation as mat2(cos, -sin, sin, cos) * q, with the trig taken from the vertex shader.
    float cs = vCausticCos[i], sn = vCausticSin[i];
    vec2 g = vec2(cs * q.x + sn * q.y, cs * q.y - sn * q.x);
    float w = sin(g.x + sin(g.y * 1.18 + t * 0.65) + t * 0.42)
            + cos(g.y + cos(g.x * 1.12 - t * 0.55) - t * 0.36);
    c += 1.0 / (0.14 + w * w * 2.4);
  }
  return clamp((c - 1.2) * 0.26, 0.0, 2.2);
}

// Nakshatra · 27 Maanhuizen: vlijmscherp fwidth-astrolabium + fonkelende puntsterren met 4-punts diffractie
vec3 evalNakshatraHorizon(vec2 p, float r, float theta, float t) {
  float periph = smoothstep(0.45, 0.82, r);
  float aNorm = mod((theta + PI) / TAU, 1.0);
  float sectorF = aNorm * 27.0;
  float sector = floor(sectorF);
  float fracA = fract(sectorF);

  // Vlijmscherpe 1px astrolabium-ringen
  float fwR = max(fwidth(r), 0.0018);
  float ring1 = 1.0 - smoothstep(0.0, fwR * 1.45, abs(r - 0.88));
  float ring2 = 1.0 - smoothstep(0.0, fwR * 1.45, abs(r - 1.06));
  float ring3 = 1.0 - smoothstep(0.0, fwR * 1.35, abs(r - 1.24));

  // Fijne 27-delige graadstreepjes tussen de ringen
  float tickDist = abs(fracA - 0.5) * (TAU * r / 27.0);
  float fwT = max(fwidth(tickDist), 0.0018);
  float tickLine = (1.0 - smoothstep(0.0, fwT * 1.35, tickDist)) * step(0.88, r) * step(r, 1.06);

  // 27 fonkelende maanhuis-sterren met haarscherpe puntkern & delicate kruis-diffractie
  float h1 = fract(sin(sector * 127.1 + 31.7) * 43758.5453);
  float h2 = fract(sin(sector * 269.5 + 18.3) * 43758.5453);
  float starA = (sector + 0.22 + 0.56 * h1) / 27.0 * TAU - PI;
  float starR = 0.78 + 0.40 * h2;
  vec2 dS = p - vec2(cos(starA), sin(starA)) * starR;
  float d2 = dot(dS, dS);
  float twinkle = 0.72 + 0.28 * sin(t * 1.6 + sector * 2.1);
  float starCore = exp(-d2 * 36000.0) * 1.25 + exp(-d2 * 3800.0) * 0.22;
  float starCross = (exp(-abs(dS.x) * 260.0) * exp(-abs(dS.y) * 32.0) + exp(-abs(dS.y) * 260.0) * exp(-abs(dS.x) * 32.0)) * 0.35;

  // Subtiele diepe kosmische nachtnevel
  float neb = exp(-pow((r - 0.96) * 2.4, 2.0)) * 0.032;
  vec3 brass = vec3(0.46, 0.62, 0.92);
  vec3 starCol = mix(vec3(0.98, 0.90, 0.72), vec3(0.76, 0.88, 1.0), h1);
  vec3 col = brass * (ring1 * 0.16 + ring2 * 0.12 + ring3 * 0.06 + tickLine * 0.14 + neb)
           + starCol * (starCore + starCross) * twinkle;
  return col * periph;
}

// Tempelhorizon · subtiele schemergloed + vlijmscherpe 8-richtingen Ashtadikpala kompasringen
vec3 evalTempelHorizon(vec2 p, float r, float theta, float t) {
  float periph = smoothstep(0.48, 0.88, r);
  float fwR = max(fwidth(r), 0.0018);

  // Twee verfijnde architectonische horizon-kompasringen
  float ring1 = 1.0 - smoothstep(0.0, fwR * 1.45, abs(r - 0.92));
  float ring2 = 1.0 - smoothstep(0.0, fwR * 1.40, abs(r - 1.12));

  // 8 Ashtadikpala richtingsstreepjes + fijne 32-voudige verdeling
  float a8 = fract(((theta + PI) / TAU) * 8.0);
  float d8 = abs(a8 - 0.5) * (TAU * r / 8.0);
  float fw8 = max(fwidth(d8), 0.0018);
  float tick8 = (1.0 - smoothstep(0.0, fw8 * 1.35, d8)) * step(0.86, r) * step(r, 1.18);

  float a32 = fract(((theta + PI) / TAU) * 32.0);
  float d32 = abs(a32 - 0.5) * (TAU * r / 32.0);
  float tick32 = (1.0 - smoothstep(0.0, max(fwidth(d32), 0.0018) * 1.35, d32)) * step(0.92, r) * step(r, 1.02);

  // Zeer zachte, rijke avondschemering aan de horizon (geen dikke vage band)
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

void main() {
  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 p = (vUv - 0.5) * aspect * 2.0;
  float rOrig = length(p);

  vec2 refraction = vec2(0.0);
  vec2 backgroundUv = vUv;
  vec2 backgroundP = p;
  float backgroundR = rOrig;
  vec4 dye = vec4(0.0);
  if (uFluidMode != 0) {
    refraction = clamp(fluidVelocity(vUv) * uFluidRefract * 0.045, vec2(-0.14), vec2(0.14));
    backgroundUv = clamp(vUv + refraction, 0.0, 1.0);
    backgroundP = (backgroundUv - 0.5) * aspect * 2.0;
    backgroundR = length(backgroundP);
    dye = fluidDye(vUv);
  }

  // Houd de yantra-geometrie loepzuiver: de vloeistof verrijkt de ruimte, gloed en achtergrond
  // met slechts een subtiele ademhaling op de kernlijnen zelf.
  float lensRing = 0.0;
  vec2 geomP = uFluidMode != 0 ? mix(p, backgroundP, 0.14) : p;
  vec2 q = warpCoord(geomP, lensRing);
  vec2 sampleUv = (q / (aspect * 2.0)) + 0.5;
  float inBounds = step(0.0, sampleUv.x) * step(sampleUv.x, 1.0) * step(0.0, sampleUv.y) * step(sampleUv.y, 1.0);

  // Optionele spectrale prisma-dispersie (Cauchy radiale R/G/B offset)
  vec4 acc;
  vec3 dispBoost = vec3(1.0);
  if (uDispersion > 0.001) {
    vec2 radDir = (rOrig > 1e-4 ? p / rOrig : vec2(1.0, 0.0)) / aspect;
    float dOff = uDispersion * 0.0085 * (0.35 + 0.65 * clamp(rOrig, 0.0, 1.4));
    vec4 accR = texture(uAccum, clamp(sampleUv + radDir * dOff, 0.001, 0.999));
    vec4 accG = texture(uAccum, clamp(sampleUv, 0.001, 0.999));
    vec4 accB = texture(uAccum, clamp(sampleUv - radDir * dOff, 0.001, 0.999));
    acc = (accR + accG + accB) * (1.0 / 3.0) * uInvHdr * uExposure * inBounds;
    // Bereken spectrale kleursplitsing per kanaal
    float eR = (accR.r + accR.g + accR.b + accR.a) * uInvHdr * uExposure;
    float eG = (accG.r + accG.g + accG.b + accG.a) * uInvHdr * uExposure;
    float eB = (accB.r + accB.g + accB.b + accB.a) * uInvHdr * uExposure;
    dispBoost = vec3(0.75 + 0.55 * (eR / max(eG + 0.08, 0.08)), 1.0, 0.75 + 0.55 * (eB / max(eG + 0.08, 0.08)));
  } else {
    acc = texture(uAccum, clamp(sampleUv, 0.001, 0.999)) * uInvHdr * uExposure * inBounds;
  }

  float EA = max(acc.r, 0.0);
  float EB = max(acc.g, 0.0);
  float ES = max(acc.b, 0.0);
  float EP = max(acc.a, 0.0); // 4e onafhankelijke kanaal (Periferie / Secundaire laag!)

  float r = length(q);
  bool neuralActive = uNeuralAmt > 0.002;
  bool iridescenceActive = uIridescence > 0.001;
  bool metalActive = uMetalMode != 0 && uMetalAmt > 0.002;
  bool thangkaActive = uThangkaReveal > 0.001 && uThangkaStrength > 0.001;
  // Most of the frame holds no line light at all. There the neural field only matters when the
  // metal plate or the thangka reads it, and every channel colour below is exactly zero.
  bool lit = EA + EB + ES + EP > 0.0;
  bool fieldActive = neuralActive && (lit || metalActive || thangkaActive);
  float theta = fieldActive || iridescenceActive ? atan(q.y, q.x) : 0.0;

  // Coincidentie-energie tussen hoofdkanalen A en B (plus kruising met Periferie als B leeg is)
  float crossE = sqrt(EA * EB) + 0.45 * sqrt(EA * EP);
  float sumE = EA + EB + EP * 0.75;

  vec2 nn = vec2(0.0);
  if (fieldActive) {
    float aLog = log(1.0 + EA * 1.6);
    float bLog = log(1.0 + (EB + EP * 0.6) * 1.6);
    float bal = (EA - (EB + EP * 0.6)) / (sumE + 0.06);
    vec4 x0 = vec4(aLog, bLog, sqrt(aLog * bLog), bal);
    vec4 x1 = vec4(cos(uSymOrder * theta), sin(uSymOrder * theta), log(0.16 + r), vSirenClock);
    nn = evalSiren(x0, x1);
  }

  // Haarscherpe fwidth-geantialiasde SIREN isolijnen
  float isoEnergy = 0.0;
  if (neuralActive) {
    float isoField = 8.5 * r + 0.48 * nn.y;
    float isoWave = abs(sin(isoField));
    float fw = max(fwidth(isoField), 0.002);
    float isoLine = 1.0 - smoothstep(0.0, fw * 1.55, isoWave);
    float isoMask = smoothstep(0.04, 0.34, crossE * 1.6 + ES * 0.85 + sumE * 0.16) * uNeuralAmt;
    isoEnergy = isoLine * isoMask * 0.92;
  }

  // Cymatische Staande-Golf Resonantie (Chladni knooplijnen: cos(m*pi*x)cos(n*pi*y) - cos(n*pi*x)cos(m*pi*y) = 0)
  float cymaticEnergy = 0.0;
  if (uCymaticAmt > 0.001) {
    float m = floor(uCymaticMode + 0.5);
    float n = m + 2.0 + mod(m, 3.0);
    vec2 cp = q * 0.92;
    float ch = cos(m * PI * cp.x) * cos(n * PI * cp.y) - cos(n * PI * cp.x) * cos(m * PI * cp.y);
    float ch2 = cos(n * PI * cp.x * 0.707 - m * PI * cp.y * 0.707);
    float field = mix(ch, ch * 0.7 + ch2 * 0.3, 0.35 + 0.25 * sin(uTime * 0.4));
    float fwC = max(fwidth(field), 0.004);
    float nodal = 1.0 - smoothstep(0.0, fwC * 2.0, abs(field));
    float env = (1.0 - smoothstep(0.18, 1.45, r)) * (0.28 + 0.95 * smoothstep(0.02, 0.42, sumE + ES));
    cymaticEnergy = nodal * env * uCymaticAmt * 1.25;
  }

  // Nalicht-fysica per kanaal (4 kanalen + kruisvuur + cymatica)
  float crossFire = 0.0;
  vec3 geomLin = vec3(0.0);
  bool glowing = lit || cymaticEnergy > 0.0;
  if (glowing) {
    float modGain = mix(1.0, 0.64 + 0.54 * sigmoid(nn.x), uNeuralAmt);
    crossFire = crossE * (1.35 + 1.85 * sigmoid(nn.x + 0.35)) * (0.42 + 0.58 * uNeuralAmt);
    vec3 cA = 1.0 - exp(-uColA * (EA * modGain));
    vec3 cB = 1.0 - exp(-uColB * (EB * modGain));
    vec3 cS = 1.0 - exp(-uColS * (ES * 1.18));
    vec3 cP = 1.0 - exp(-uColP * (EP * (0.85 + 0.35 * modGain)));
    vec3 cX = 1.0 - exp(-uColCross * (crossFire + isoEnergy + cymaticEnergy));

    // Combineer lineaire kanaal-radiantie (rijke verzadigde juweelkleuren + subtiele HDR-overshoot voor bloom)
    vec3 screenMix = 1.0 - (1.0 - cA) * (1.0 - cB) * (1.0 - cS) * (1.0 - cP) * (1.0 - cX);
    float hotCore = max(0.0, (crossFire + ES * 0.50 + EA * 0.14 + EB * 0.14 + cymaticEnergy) - 1.25);
    geomLin = screenMix + uColCross * hotCore * 0.24;

    // Prisma / Dunfilm-iridescentie & spectrale dispersie
    if (uDispersion > 0.001) {
      geomLin *= mix(vec3(1.0), dispBoost, clamp(uDispersion * 0.85, 0.0, 0.95));
    }
    if (iridescenceActive) {
      float thick = r * 1.35 + 0.18 * sin(uTime * 0.35 + theta * 2.0);
      vec3 film = thinFilmSpectrum(thick, sumE + ES);
      geomLin = mix(geomLin, geomLin * film, uIridescence * 0.82);
    }
  }

  // Einstein-ring accretiegloed bij zwaartekrachtlens
  if (lensRing > 0.001) {
    float ringEnergy = 0.28 + 0.85 * clamp(sumE + ES, 0.0, 1.5);
    geomLin += mix(uColCross, vec3(0.68, 0.86, 1.0), 0.32) * lensRing * ringEnergy * 1.35;
  }

  // Vloeibaar Goud Caustics
  if (uCausticsAmt > 0.001) {
    float cMask = (1.0 - smoothstep(0.15, 1.6, r)) * (0.24 + 0.76 * clamp(sumE + ES + 0.15, 0.0, 1.2));
    if (cMask > 0.0) {
      vec3 caustCol = mix(uColA * 1.15, vec3(1.0, 0.82, 0.36), 0.65);
      geomLin += caustCol * evalCaustics(q, uTime) * cMask * uCausticsAmt * 0.58;
    }
  }

  // Subtiele Bindu-kern lichtpuls
  float bindu = exp(-rOrig * rOrig * 180.0) * uBinduGlow * 1.15 + exp(-rOrig * rOrig * 24.0) * uBinduGlow * 0.22;
  float strokeEnergy = sumE + ES;
  float metalAmt = 0.0;
  vec3 metalLin = vec3(0.0);
  bool horizonActive = uHorizonGain > 0.001 && uHorizonMode > 0.5;
  float backgroundTheta = metalActive || (horizonActive && uHorizonMode < 2.5)
    ? atan(backgroundP.y, backgroundP.x) : 0.0;
  if (metalActive) {
    metalAmt = uMetalAmt;
    metalLin = evalMetallicBackground(backgroundP, backgroundR, backgroundTheta, sampleUv, nn, strokeEnergy);
  }
  // metalDelta is the plate's share of lin and bareGain every later multiplication of lin, so
  // lin - metalDelta * bareGain is the frame as it would look with the metal switched off.
  vec3 metalDelta;
  vec3 bareGain = vec3(1.0);
  vec3 baseBg = blendMetalBackground(uBaseCol, metalLin, metalAmt, metalDelta);
  vec3 lin = baseBg + (1.0 - baseBg) * geomLin + uColCross * bindu;
  metalDelta *= 1.0 - geomLin;
  vec3 metal = vec3(0.0);
  if (uFluidMode == 2 && dye.a > 0.002) metal = goldReflection(vUv, dye.a * 1.85);
  // Extract analog marbled/Suminagashi iso-contour ridges from the fluid wake so trails
  // read as crisp geometric filigree echoing the center rather than amorphous fog.
  float fluidFiligree = 0.0;
  if (uFluidMode != 0 && dye.a > 0.008) {
    vec2 dPx = 1.0 / vec2(textureSize(uFluidDye, 0));
    float dL = fluidDye(vUv - vec2(dPx.x, 0.0)).a;
    float dR = fluidDye(vUv + vec2(dPx.x, 0.0)).a;
    float dB = fluidDye(vUv - vec2(0.0, dPx.y)).a;
    float dT = fluidDye(vUv + vec2(0.0, dPx.y)).a;
    float dGrad = length(vec2(dR - dL, dT - dB));
    // Two harmonic Suminagashi iso-contour frequencies trace crisp analog lines inside the fluid.
    float iso1 = pow(0.5 + 0.5 * cos(dye.a * 28.0 - uTime * 0.65), 7.0);
    float iso2 = pow(0.5 + 0.5 * cos(dye.a * 56.0 + uTime * 0.45), 9.0) * 0.55;
    float isoMask = smoothstep(0.03, 0.18, dye.a);
    fluidFiligree = clamp(dGrad * 3.6 + (iso1 + iso2) * isoMask * 0.85, 0.0, 1.55);
  }
  float fluidMask = mix(1.0, 0.03, smoothstep(0.015, 0.28, strokeEnergy));
  if (uLineStyle != 0) {
    vec2 materialPx = backgroundUv * uRes / uPixelRatio;
    vec3 inkOpticalDepth = min(
      vec3(1.24, 1.15, 1.05) * (dye.a * 0.48 + luma(dye.rgb) * 0.34 + fluidFiligree * 0.72) * uFluidStrength * fluidMask,
      vec3(0.92)
    );
    // Op washi laten goudreflecties plaatselijk meer papierkleur door.
    inkOpticalDepth *= 1.0 - clamp(metal * 0.52, 0.0, 0.65);
    lin = drawMaterial(materialPx, sampleUv, backgroundR, acc, strokeEnergy, crossE,
                       bindu, geomLin, inkOpticalDepth, metalLin, metalAmt, metalDelta);
  }

  // Laag 3 · Procedurele horizons
  if (horizonActive) {
    bool paper = uLineStyle == 1;
    vec3 horizon;
    if (uHorizonMode < 1.5) {
      horizon = evalNakshatraHorizon(backgroundP, backgroundR, backgroundTheta, uTime);
    } else if (uHorizonMode < 2.5) {
      horizon = evalTempelHorizon(backgroundP, backgroundR, backgroundTheta, uTime);
    } else {
      vec2 horizonP = mix(p, backgroundP, 0.12);
      horizon = uHorizonMode < 3.5
        ? evalBardoHorizon(horizonP, uTime, paper)
        : evalHimalayaHorizon(horizonP, uTime, paper);
      float periph = smoothstep(0.32, 0.68, rOrig);
      float behind = mix(1.0, 0.22, smoothstep(0.08, 0.9, strokeEnergy));
      horizon *= periph * behind * min(uHorizonGain, 1.25);
    }
    if (uHorizonMode < 2.5) horizon *= uHorizonGain * (paper ? 0.45 : 1.0);
    if (paper) {
      lin *= exp(-horizon);
    } else {
      lin += horizon;
    }
  }

  if (uFluidMode != 0 && uLineStyle != 1) {
    // Keep the yantra crisp on top while geometric analog filigree & Suminagashi ripples echo around it.
    vec3 atmosphere = (1.0 - exp(-max(dye.rgb, vec3(0.0)) * 1.10)) * 0.16;
    vec3 filigreeTint = mix(dye.rgb * 1.65 + uColB * 0.20, uColCross, 0.38);
    atmosphere += filigreeTint * fluidFiligree * 0.54;
    if (uFluidMode == 2 && dye.a > 0.002) {
      atmosphere = atmosphere * 0.55 + metal * (0.18 + 0.48 * fluidFiligree);
    }
    vec2 glowUv = clamp(sampleUv + refraction * 0.28 * sqrt(uLineWidth), 0.001, 0.999);
    vec4 bentLight = texture(uAccum, glowUv) * uInvHdr * uExposure * inBounds;
    vec3 glow = bentLight.r * uColA + bentLight.g * uColB + bentLight.b * uColS + bentLight.a * uColP;
    float refracted = smoothstep(0.0, 0.020, length(refraction));
    float strengthBoost = clamp(uFluidStrength * 1.25, 0.0, 1.15);
    lin += (atmosphere + glow * refracted * 0.24) * strengthBoost * fluidMask;
    // Subtle luminous edge kiss where fluid wakes deflect along geometry contours.
    float kiss = smoothstep(0.03, 0.38, dye.a + fluidFiligree * 0.25) * smoothstep(0.05, 0.55, strokeEnergy) * uFluidStrength;
    lin += geomLin * kiss * 0.16;
  }

  // Laag 3 · Licht-wordt-Verf (Piet's schilderij + 16-bit groeikaart)
  if (uPaintReveal > 0.001 && uPaintStrength > 0.001) {
    vec2 pq = (vec2(backgroundUv.x, 1.0 - backgroundUv.y) - 0.5 + uParallax * vec2(1.0, -1.0)) * uPaintCover + 0.5;
    pq = clamp(pq, vec2(0.001), vec2(0.999));
    float arrival = float(texture(uMap, pq).r) / 65535.0;
    float grain = fract(sin(dot(floor(pq * vec2(textureSize(uMap, 0))), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    float lightBias = clamp((sumE + crossFire + ES) * 0.16, 0.0, 0.24);
    float edge = arrival - lightBias + grain * 0.003;
    float reveal = smoothstep(edge - 0.018, edge + 0.018, uPaintReveal);
    if (uPaintReveal >= 0.995) reveal = 1.0;
    float wet = 4.0 * reveal * (1.0 - reveal);
    vec3 paintCol = texture(uPaint, pq).rgb;
    vec3 paintLin = pow(max(paintCol, 0.0), vec3(2.2)) * (1.0 - 0.22 * wet);
    vec3 rimGlow = uColCross * wet * 0.42;
    float pPeriph = mix(1.0, smoothstep(0.24, 0.96, rOrig), uThangkaPeriphery);
    float pMix = reveal * uPaintStrength * pPeriph;
    lin = mix(lin, paintLin * 0.88 + lin * 0.42, pMix) + rimGlow * uPaintStrength * pPeriph;
    bareGain *= 1.0 - 0.58 * pMix;
  }

  // Laag 3 · Levende Thangka, met stabiele Sobel-contouren
  if (thangkaActive) {
    vec2 texPx = 1.0 / max(vec2(textureSize(uThangka, 0)), vec2(1.0));
    vec2 pad = min(2.0 * texPx, vec2(0.24));
    vec2 cover = uThangkaCover * vec2(1.0, -1.0);
    vec2 tq = clamp(0.5 + (vUv - 0.5 + uParallax) * cover, pad, 1.0 - pad);
    // One lookup in the baked edge map replaces the eight-tap Sobel; the live filter remains
    // as fallback for the rare case that the bake target could not be created.
    float edge;
    if (uThangkaBaked) {
      edge = texture(uThangkaEdge, tq).r;
    } else {
      edge = thangkaEdge(tq, texPx);
    }
    float yEnergy = clamp(sumE * 0.65 + crossFire * 1.1 + ES * 0.75
                          + isoEnergy * 0.9, 0.0, 2.2);
    float rim = smoothstep(0.53, 0.98, rOrig);
    float fire = clamp(uThangkaEdgeFire, 0.0, 1.25);
    float phase = 27.0 * vUv.y - 0.95 * uTime + 1.8 * sin(11.0 * vUv.x);
    vec2 heatPx = vec2(1.65 * sin(phase), 0.60 * sin(phase * 0.71));
    heatPx *= rim * smoothstep(0.14, 0.62, edge) * fire;
    heatPx += rim * 0.30 * clamp(refraction * uRes, vec2(-2.0), vec2(2.0));
    vec3 srgb = texture(uThangka, clamp(tq + heatPx * cover / uRes,
                                       pad, 1.0 - pad)).rgb;
    vec3 pigment = pow(max(srgb, vec3(0.0)), vec3(2.2));

    float wave = min(rOrig, 1.65) * 0.58 - edge * 0.22
               - yEnergy * 0.16 - nn.y * 0.04;
    float reveal = smoothstep(wave - 0.24, wave + 0.22, uThangkaReveal * 1.38 - 0.16);
    float goldReveal = smoothstep(wave - 0.35, wave + 0.18, uThangkaReveal * 1.55);
    float periph = mix(1.0, smoothstep(0.24, 0.96, rOrig), uThangkaPeriphery);
    float behind = mix(1.0, 0.22, smoothstep(0.08, 0.9, strokeEnergy));
    float opacity = clamp(reveal * uThangkaStrength * periph, 0.0, 0.85) * behind;

    float gilt = smoothstep(0.04, 0.23, srgb.r - srgb.b)
               * smoothstep(0.26, 0.63, srgb.g);
    float pulse = 0.72 + 0.28 * sin(1.6 * phase + 12.0 * vUv.x);
    float veins = edge * gilt * pulse * pulse * (0.10 + 0.23 * yEnergy) * goldReveal;
    float ash = tibDot(p * 8.0 + vec2(0.10 * sin(p.y * 5.0 - uTime * 0.48),
                                      -0.22 * uTime), 16.0 / uRes.y, 0.11);
    vec3 ember = vec3(1.0, 0.62, 0.22) * fire * periph * behind
               * (veins * mix(0.14, 1.0, rim) + 0.17 * ash * rim * reveal);
    float breath = 1.0 + 0.022 * (1.0 - rim) * sin(0.55 * uTime);

    if (uLineStyle == 1) {
      vec3 ink = 0.76 * (1.0 - pigment * breath);
      lin *= exp(-opacity * ink - 0.25 * ember.bgr);
    } else {
      lin += pigment * (0.68 * opacity * breath) + ember;
    }
  }

  // Zacht radiaal museumvignet
  if (uLineStyle != 1) {
    float vig = 1.0 - smoothstep(0.74, 1.66, backgroundR) * 0.40;
    lin *= vig;
    bareGain *= vig;
  }

  // Fluwelen rustzone achter het logo
  if (uRestDisk > 0.001) {
    vec2 dp = (vUv - vec2(0.5, 0.48)) * uRes;
    float rx = uRestRadius * 1.15;
    float ry = uRestRadius * 0.92;
    float dr = length(vec2(dp.x / max(rx, 1.0), dp.y / max(ry, 1.0)));
    float rest = (1.0 - smoothstep(0.42, 1.0, dr)) * uRestDisk;
    vec3 restCol = uLineStyle == 1 ? materialLinear(vec3(239.0, 231.0, 214.0) / 255.0) : uBaseCol * 0.85;
    lin = mix(lin, restCol, rest);
    bareGain *= 1.0 - rest;
  }

  fragColor = vec4(max(lin, vec3(0.0)), 1.0);
  fragBare = vec4(max(lin - metalDelta * bareGain, vec3(0.0)), 1.0);
}`;

// Sobel edge strength of the thangka, rendered once per uploaded image into an R8 texture.
// Per texel it matches thangkaEdge() above, so the scene shader needs one lookup instead of eight.
const THANGKA_EDGE_FS = `#version 300 es
precision highp float;
uniform highp sampler2D uTex;
out vec4 fragColor;
float lumaAt(ivec2 c, ivec2 hi) {
  return dot(texelFetch(uTex, clamp(c, ivec2(0), hi), 0).rgb, vec3(0.2126, 0.7152, 0.0722));
}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  ivec2 hi = textureSize(uTex, 0) - 1;
  float tl = lumaAt(c + ivec2(-1, -1), hi);
  float tc = lumaAt(c + ivec2( 0, -1), hi);
  float tr = lumaAt(c + ivec2( 1, -1), hi);
  float ml = lumaAt(c + ivec2(-1,  0), hi);
  float mr = lumaAt(c + ivec2( 1,  0), hi);
  float bl = lumaAt(c + ivec2(-1,  1), hi);
  float bc = lumaAt(c + ivec2( 0,  1), hi);
  float br = lumaAt(c + ivec2( 1,  1), hi);
  float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
  float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
  fragColor = vec4(clamp(length(vec2(gx, gy)) * 1.35, 0.0, 1.0), 0.0, 0.0, 1.0);
}`;

// =========================================================================
// 3. P7 FOSFOR-NALICHT PING-PONG SHADER (Temporeel lichtspoor)
// =========================================================================
const HIST_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uPrevHist;
uniform sampler2D uScene;
uniform sampler2D uFluidVel;
uniform bool uFluidPacked;
uniform float uFluidAdvect;
uniform float uDecay;
uniform float uPhosphorP7;
out vec4 fragColor;
void main() {
  vec2 histUv = vUv;
  if (uFluidAdvect > 0.0001) {
    vec4 enc = texture(uFluidVel, vUv);
    vec2 vel = uFluidPacked ? ((enc.rg * 256.0 + enc.ba) * 255.0 - 32768.0) * (8.0 / 32512.0) : enc.xy;
    histUv = clamp(vUv - vel * uFluidAdvect, 0.001, 0.999);
  }
  vec3 prev = texture(uPrevHist, histUv).rgb * uDecay;
  // P7 dual-decay fosfor: koel-blauw verdwijnt sneller dan warm geelgroen nalicht
  if (uPhosphorP7 > 0.5) {
    prev *= vec3(0.985, 1.0, 0.84);
    float lum = dot(prev, vec3(0.2126, 0.7152, 0.0722));
    prev = mix(prev, vec3(0.62, 0.96, 0.24) * lum, 0.06);
  }
  vec3 cur = texture(uScene, vUv).rgb;
  // max() zorgt ervoor dat stilstaande lijnen niet opstapelen, terwijl draaiende lijnen zijdezachte sporen tekenen!
  vec3 nextH = min(max(prev, cur), vec3(4.0));
  fragColor = vec4(nextH, 1.0);
}`;

// =========================================================================
// 4. MULTI-PASS HDR BLOOM SHADERS (Bright-pass + Separabele 9-tap Gauss)
// =========================================================================
const BRIGHT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform float uThreshold;
uniform float uKnee;
out vec4 fragColor;
void main() {
  vec3 c = texture(uScene, vUv).rgb;
  float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float soft = clamp(y - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  float contrib = max(y - uThreshold, (soft * soft) / max(4.0 * uKnee, 1e-4));
  vec3 outC = c * (contrib / max(y, 1e-4));
  fragColor = vec4(min(outC, vec3(6.0)), 1.0);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 fragColor;
void main() {
  vec3 sum = texture(uTex, vUv).rgb * 0.227027;
  sum += texture(uTex, vUv + uDir * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv - uDir * 1.384615).rgb * 0.316216;
  sum += texture(uTex, vUv + uDir * 3.230769).rgb * 0.070270;
  sum += texture(uTex, vUv - uDir * 3.230769).rgb * 0.070270;
  fragColor = vec4(sum, 1.0);
}`;

// =========================================================================
// 5. FINALE COMPOSITOR (Scène + Fosforspoor + Dual-Scale Bloom + AgX + sRGB + IGN Dither)
// =========================================================================
const FINAL_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uHist;
uniform sampler2D uBloomHalf;
uniform sampler2D uBloomQuarter;
uniform float uPhosphorAmt;
uniform float uPhosphorP7;
uniform float uBloomAmt;
uniform float uMasterFade;
uniform int uLineStyle;
out vec4 fragColor;

// AgX-geïnspireerde filmische tonemapper: behoudt rijke juweelkleuren en rolt felle kernen vloeiend naar witgoud
vec3 agxTonemap(vec3 col) {
  // Inset-matrix (verzacht primaire tintverschuiving in hoge luminantie)
  const mat3 agxIn = mat3(
    0.84247906, 0.04232824, 0.04237565,
    0.07843360, 0.87846864, 0.07843360,
    0.07922375, 0.07916613, 0.87914297
  );
  const mat3 agxOut = mat3(
     1.19687900, -0.05289685, -0.05297163,
    -0.09802088,  1.15190313, -0.09804345,
    -0.09902975, -0.09896118,  1.15107367
  );
  vec3 x = max(agxIn * col, vec3(0.0));
  // Vloeiende filmische S-curve zonder harde clip
  vec3 mapped = x / (1.0 + x * 0.34);
  vec3 outC = max(agxOut * mapped, vec3(0.0));
  // Subtiele lichte desaturatie bij extreme HDR-pieken voor gloeiend witgoud
  float peak = max(outC.r, max(outC.g, outC.b));
  float roll = smoothstep(1.15, 2.4, peak);
  return mix(outC, vec3(dot(outC, vec3(0.28, 0.56, 0.16))), roll * 0.16);
}

void main() {
  vec3 scene = texture(uScene, vUv).rgb;
  vec3 lin = scene;

  // Fosfor-nalicht spoor (alleen de nagloeiende staart bovenop het directe beeld)
  if (uPhosphorAmt > 0.001) {
    vec3 hist = texture(uHist, vUv).rgb;
    vec3 trail = max(hist - scene, vec3(0.0));
    if (uPhosphorP7 > 0.5) {
      float lum = dot(trail, vec3(0.2126, 0.7152, 0.0722));
      trail = mix(trail, vec3(0.68, 0.98, 0.28) * lum * 1.15, 0.55);
    }
    lin += trail * uPhosphorAmt * 1.12;
  }

  // Optische multi-scale HDR Bloom (half + kwart resolutie)
  if (uBloomAmt > 0.001) {
    vec3 bH = texture(uBloomHalf, vUv).rgb;
    vec3 bQ = texture(uBloomQuarter, vUv).rgb;
    lin += (bH * 0.24 + bQ * 0.16) * uBloomAmt;
  }

  lin = (uLineStyle == 1 ? lin : agxTonemap(lin)) * uMasterFade;

  // Exacte sRGB transfer + Interleaved Gradient Noise dithering tegen 8-bit kleurbanding
  vec3 srgb = mix(12.92 * lin, 1.055 * pow(max(lin, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, lin));
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  srgb += (ign - 0.5) / 255.0;
  fragColor = vec4(clamp(srgb, 0.0, 1.0), 1.0);
}`;

export function maakNeuralRenderer(canvas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  const extFloat = gl.getExtension('EXT_color_buffer_float');
  const extHalf = gl.getExtension('EXT_color_buffer_half_float');
  const extLinear = gl.getExtension('OES_texture_float_linear') || gl.getExtension('OES_texture_half_float_linear');
  let useFloat = Boolean(extFloat || extHalf);
  let fboInternal = useFloat ? gl.RGBA16F : gl.RGBA8;
  let fboType = useFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  let hdrScale = useFloat ? 1.0 : 0.06;
  const filterLinear = (!useFloat || extLinear || gl.RGBA16F) ? gl.LINEAR : gl.NEAREST;

  const segProg = makeProg(gl, SEG_VS, SEG_FS);
  const cirProg = makeProg(gl, CIR_VS, CIR_FS);
  const sceneProg = makeProg(gl, SCENE_VS, SCENE_FS);
  const edgeProg = makeProg(gl, FULL_VS, THANGKA_EDGE_FS);
  const histProg = makeProg(gl, FULL_VS, HIST_FS);
  const brightProg = makeProg(gl, FULL_VS, BRIGHT_FS);
  const blurProg = makeProg(gl, FULL_VS, BLUR_FS);
  const finalProg = makeProg(gl, FULL_VS, FINAL_FS);

  // Quad & Instance buffers (inclusief optionele 3D-diepte VBO's!)
  const segQuadVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, segQuadVBO);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);

  const cirQuadVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, cirQuadVBO);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const segInstVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, segInstVBO);
  gl.bufferData(gl.ARRAY_BUFFER, MAX_SEGS * 5 * 4, gl.DYNAMIC_DRAW);

  const segDepthVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, segDepthVBO);
  const flatSegDepth = new Float32Array(MAX_SEGS * 2);
  flatSegDepth.fill(0.45);
  gl.bufferData(gl.ARRAY_BUFFER, flatSegDepth, gl.DYNAMIC_DRAW);

  const cirInstVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, cirInstVBO);
  gl.bufferData(gl.ARRAY_BUFFER, MAX_CIRS * 4 * 4, gl.DYNAMIC_DRAW);

  const cirDepthVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, cirDepthVBO);
  const flatCirDepth = new Float32Array(MAX_CIRS);
  flatCirDepth.fill(0.45);
  gl.bufferData(gl.ARRAY_BUFFER, flatCirDepth, gl.DYNAMIC_DRAW);

  const segVAO = gl.createVertexArray();
  gl.bindVertexArray(segVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, segQuadVBO);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, segInstVBO);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 20, 0);
  gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);
  gl.vertexAttribDivisor(2, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, segDepthVBO);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 8, 0);
  gl.vertexAttribDivisor(3, 1);

  const cirVAO = gl.createVertexArray();
  gl.bindVertexArray(cirVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, cirQuadVBO);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, cirInstVBO);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, 0);
  gl.vertexAttribDivisor(1, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, cirDepthVBO);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 4, 0);
  gl.vertexAttribDivisor(2, 1);

  const emptyVAO = gl.createVertexArray();

  // Standaard 1x1 dummy textures
  function makeDummyTex(isInt = false) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, isInt ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, isInt ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (isInt) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16UI, 1, 1, 0, gl.RED_INTEGER, gl.UNSIGNED_SHORT, new Uint16Array([65535]));
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    }
    return t;
  }

  const paintTex = makeDummyTex(false);
  const mapTex = makeDummyTex(true);
  const thangkaTex = makeDummyTex(false);
  const thangkaEdgeTex = makeDummyTex(false);
  const thangkaEdgeFbo = gl.createFramebuffer();

  let paintAspect = 16 / 9;
  let paintReady = false;
  let thangkaAspect = 16 / 9;
  let thangkaReady = false;
  let thangkaKey = '';
  let thangkaW = 0, thangkaH = 0;
  let thangkaEdgeDirty = false;
  let thangkaBaked = false;

  function uploadPainting(img, mapData, mapW, mapH) {
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, paintTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, mapTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16UI, mapW, mapH, 0, gl.RED_INTEGER, gl.UNSIGNED_SHORT, mapData);
    paintAspect = (img.naturalWidth || 1280) / (img.naturalHeight || 720);
    paintReady = true;
  }

  function uploadThangka(key, img) {
    if (thangkaKey === key && thangkaReady) return;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, thangkaTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    thangkaAspect = (img.naturalWidth || 1600) / (img.naturalHeight || 900);
    thangkaKey = key;
    thangkaReady = true;
    // The edge map is baked at the start of the next composite, where GL state is reset anyway.
    thangkaW = img.naturalWidth || img.width || 0;
    thangkaH = img.naturalHeight || img.height || 0;
    thangkaEdgeDirty = true;
    thangkaBaked = false;
  }

  // Expects blending off and emptyVAO bound; leaves framebuffer, viewport and program to the caller.
  function bakeThangkaEdges() {
    thangkaEdgeDirty = false;
    thangkaBaked = false;
    const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (thangkaW < 3 || thangkaH < 3 || thangkaW > maxSize || thangkaH > maxSize) return;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, thangkaEdgeTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, thangkaW, thangkaH, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, thangkaEdgeFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, thangkaEdgeTex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
      gl.viewport(0, 0, thangkaW, thangkaH);
      gl.useProgram(edgeProg);
      gl.bindTexture(gl.TEXTURE_2D, thangkaTex);
      gl.uniform1i(uEdge.uTex, 0);
      gl.disable(gl.DITHER);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DITHER);
      thangkaBaked = true;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  // FBO-fabriek met strikte cleanup & RGBA8-terugval
  function createTarget(tw, th, linear = true) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, fboInternal, tw, th, 0, gl.RGBA, fboType, null);
    const f = linear ? filterLinear : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (useFloat && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      useFloat = false;
      fboInternal = gl.RGBA8;
      fboType = gl.UNSIGNED_BYTE;
      hdrScale = 0.06;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, fboInternal, tw, th, 0, gl.RGBA, fboType, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return { fbo, tex, w: tw, h: th };
  }

  function destroyTarget(t) {
    if (!t) return;
    gl.deleteTexture(t.tex);
    gl.deleteFramebuffer(t.fbo);
  }

  let accumTgt = null, sceneTgt = null;
  let histTgt = [null, null], histIdx = 0, histClearPending = true;
  let bloomH1 = null, bloomH2 = null, bloomQ1 = null, bloomQ2 = null;
  let fboW = 0, fboH = 0;
  let fluid = null;
  let fluidUnavailable = false;
  const fluidOptions = { restoreState: false };

  function disableFluid(error) {
    fluidUnavailable = true;
    console.warn('Fluid simulation disabled:', error);
    destroyFluid();
  }

  function destroyFluid() {
    try {
      fluid?.destroy();
    } catch (error) {
      console.warn('Fluid simulation could not be cleaned up:', error);
    } finally {
      fluid = null;
    }
  }

  // Second colour attachment next to sceneTgt for the metal-free copy of the scene. It only
  // exists while phosphor and metal are on together, so it is created on first use.
  let bareTex = null, sceneMrtFbo = null, mrtUnavailable = false;

  function destroySceneMrt() {
    if (bareTex) gl.deleteTexture(bareTex);
    if (sceneMrtFbo) gl.deleteFramebuffer(sceneMrtFbo);
    bareTex = null;
    sceneMrtFbo = null;
  }

  function ensureSceneMrt() {
    if (sceneMrtFbo) return sceneMrtFbo;
    if (mrtUnavailable || !useFloat || !sceneTgt) return null;
    bareTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, bareTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, fboInternal, fboW, fboH, 0, gl.RGBA, fboType, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filterLinear);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filterLinear);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    sceneMrtFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneMrtFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTgt.tex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, bareTex, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    if (!complete) {
      // Keep the old two-pass route for drivers that refuse the double attachment.
      destroySceneMrt();
      mrtUnavailable = true;
      return null;
    }
    return sceneMrtFbo;
  }

  function ensureFBOs(tw, th) {
    if (accumTgt && fboW === tw && fboH === th) return;
    destroySceneMrt();
    destroyTarget(accumTgt);
    destroyTarget(sceneTgt);
    destroyTarget(histTgt[0]);
    destroyTarget(histTgt[1]);
    destroyTarget(bloomH1);
    destroyTarget(bloomH2);
    destroyTarget(bloomQ1);
    destroyTarget(bloomQ2);

    fboW = tw; fboH = th;
    const hw = Math.max(1, tw >> 1), hh = Math.max(1, th >> 1);
    const qw = Math.max(1, tw >> 2), qh = Math.max(1, th >> 2);

    accumTgt = createTarget(tw, th, true);
    sceneTgt = createTarget(tw, th, true);
    histTgt = [createTarget(hw, hh, true), createTarget(hw, hh, true)];
    bloomH1 = createTarget(hw, hh, true);
    bloomH2 = createTarget(hw, hh, true);
    bloomQ1 = createTarget(qw, qh, true);
    bloomQ2 = createTarget(qw, qh, true);
    histClearPending = true;
  }

  function clearHistoryNow() {
    if (!histTgt[0] || !histTgt[1]) return;
    gl.disable(gl.BLEND);
    for (const h of histTgt) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, h.fbo);
      gl.viewport(0, 0, h.w, h.h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    histClearPending = false;
  }

  function resetHistory() {
    histClearPending = true;
    try {
      fluid?.reset();
    } catch (error) {
      disableFluid(error);
    }
  }

  const getU = (prog, names) => Object.fromEntries(names.map(n => [n, gl.getUniformLocation(prog, n)]));
  const strokeUniforms = [
    'uRes', 'uCenter', 'uScale', 'uPad', 'uPadMin', 'uDofPad', 'uS1', 'uS2', 'uDofPx', 'uFocusZ', 'uPad2',
    'uHdrScale', 'uChannel', 'uRevealR', 'uSharpMix', 'uLineStyle', 'uLineFlex', 'uLineGrain',
    'uLineFlow', 'uTime', 'uPixelRatio',
  ];
  const uSeg = getU(segProg, strokeUniforms);
  const uCir = getU(cirProg, strokeUniforms);
  const uScene = getU(sceneProg, [
    'uAccum', 'uPaint', 'uMap', 'uThangka', 'uThangkaEdge', 'uThangkaBaked',
    'uRes', 'uPaintCover', 'uThangkaCover', 'uExposure', 'uInvHdr', 'uTime',
    'uSymOrder', 'uNeuralAmt', 'uNeuralSeed', 'uPaintReveal', 'uPaintStrength',
    'uThangkaReveal', 'uThangkaStrength', 'uThangkaEdgeFire', 'uThangkaPeriphery',
    'uHorizonMode', 'uHorizonGain', 'uParallax', 'uRestDisk', 'uRestRadius', 'uBinduGlow',
    'uBaseCol', 'uColA', 'uColB', 'uColS', 'uColP', 'uColCross',
    'uMetalMode', 'uMetalTex', 'uMetalAmt', 'uMetalRough', 'uMetalContrast', 'uMetalSpeed',
    'uMetalSpan', 'uMetalGeomLink', 'uMetalScale', 'uMetalPhase',
    'uVortexAmt', 'uInversionAmt', 'uKaleidoFold', 'uGravityLens', 'uDispersion', 'uIridescence',
    'uCymaticAmt', 'uCymaticMode', 'uCausticsAmt', 'uFieldWarp',
    'uFluidDye', 'uFluidVel', 'uFluidMode', 'uFluidPacked', 'uFluidStrength', 'uFluidRefract',
    'uLineStyle', 'uLineWidth', 'uLineGrain', 'uLineFlow', 'uPixelRatio',
  ]);
  const uEdge = getU(edgeProg, ['uTex']);
  const uHist = getU(histProg, ['uPrevHist', 'uScene', 'uFluidVel', 'uFluidPacked', 'uFluidAdvect', 'uDecay', 'uPhosphorP7']);
  const uBright = getU(brightProg, ['uScene', 'uThreshold', 'uKnee']);
  const uBlur = getU(blurProg, ['uTex', 'uDir']);
  const uFinal = getU(finalProg, ['uScene', 'uHist', 'uBloomHalf', 'uBloomQuarter', 'uPhosphorAmt', 'uPhosphorP7', 'uBloomAmt', 'uMasterFade', 'uLineStyle']);

  let dpr = 1, w = 1, h = 1;
  let qualityTier = 'helder'; // 'zuinig' | 'helder' | 'maximaal'
  let activeDof = 0.28;
  let activeFocusZ = 0.45;
  const frameLines = { ...DEFAULT_LINES };
  const layerLines = {};
  const compositeLines = {};
  let layerSetsFrameStyle = false;
  let historyLineStyle = 0;
  let contextLost = false;

  canvas.addEventListener('webglcontextlost', ev => {
    ev.preventDefault();
    contextLost = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    histClearPending = true;
  });

  // Frame-time governor. Tier 'helder' renders above one CSS pixel on HiDPI screens; when the GPU
  // cannot hold roughly 48 fps there, the render scale steps down towards 1x and never below it,
  // so a 1x screen is never touched. It does not step back up by itself (no pumping); it starts
  // over when the tier, the canvas size or the set of heavy effects changes. If even the floor
  // buys no frame rate (CPU-bound, or a display throttled to 30 Hz), full sharpness is restored.
  let adaptive = true;
  let govLevel = 0, govLocked = false, govJudged = false;
  let govEma = 16.7, govStartEma = 16.7, govSlow = 0, govGrace = 120, govLast = 0;
  let govHeavy = 0, govCssW = 0, govCssH = 0;

  function resetGovernor() {
    govLevel = 0;
    govLocked = false;
    govJudged = false;
    govEma = 16.7;
    govSlow = 0;
    govGrace = 120;
  }

  function governorTick(heavy) {
    const now = performance.now();
    const interval = now - govLast;
    govLast = now;
    // An effect that was switched off frees GPU time: give the resolution back and measure again.
    if ((govHeavy & ~heavy) !== 0 && (govLevel > 0 || govLocked)) resetGovernor();
    govHeavy = heavy;
    if (!adaptive || govLocked || qualityTier !== 'helder') return;
    // Skip pauses, hidden tabs and on-demand redraws: only a running animation is measured.
    if (!(interval > 2 && interval < 120)) return;
    govEma += (interval - govEma) * 0.08;
    if (govGrace > 0) {
      govGrace--;
      return;
    }
    govSlow = govEma > 21 ? govSlow + 1 : Math.max(0, govSlow - 2);
    if (govSlow < 90) return;
    govSlow = 0;
    if (govLevel < GOVERNOR_SCALES.length - 1 && dpr > 1.001) {
      if (govLevel === 0) govStartEma = govEma;
      govLevel++;
      govGrace = 150;
    } else if (govLevel > 0 && !govJudged) {
      govJudged = true;
      if (govEma > govStartEma * 0.9) {
        govLevel = 0;
        govLocked = true;
      }
    }
  }

  function setAdaptive(on) {
    adaptive = Boolean(on);
    if (!adaptive) resetGovernor();
  }

  function setQuality(tier) {
    const next = tier || 'helder';
    if (next !== qualityTier) resetGovernor();
    qualityTier = next;
  }

  function resize() {
    if (contextLost) return;
    const cssW = Math.max(1, canvas.clientWidth || window.innerWidth);
    const cssH = Math.max(1, canvas.clientHeight || window.innerHeight);
    const isMobile = cssW <= 780;
    const tierCap = qualityTier === 'maximaal' ? (isMobile ? 1.75 : 2.0)
                  : qualityTier === 'zuinig' ? 1.0
                  : (isMobile ? 1.35 : 1.65);
    const pixelBudget = qualityTier === 'maximaal' ? 4_600_000 : qualityTier === 'zuinig' ? 1_400_000 : 2_900_000;
    const budgetDpr = Math.sqrt(pixelBudget / Math.max(cssW * cssH, 1));
    if (cssW !== govCssW || cssH !== govCssH) {
      govCssW = cssW;
      govCssH = cssH;
      resetGovernor();
    }
    dpr = Math.max(0.75, Math.min(window.devicePixelRatio || 1, tierCap, budgetDpr));
    if (govLevel > 0 && qualityTier === 'helder') {
      dpr = Math.max(Math.min(1, dpr), dpr * GOVERNOR_SCALES[govLevel]);
    }
    // Absorb rounding noise at integer boundaries before comparing target sizes.
    w = Math.max(1, Math.floor(cssW * dpr + 1e-6));
    h = Math.max(1, Math.floor(cssH * dpr + 1e-6));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (accumTgt && fboW === w && fboH === h) return;
    ensureFBOs(w, h);
    if (!fluidUnavailable) {
      try {
        fluid ??= maakFluidSim(gl, { useFloat });
        fluid?.resize(w, h);
      } catch (error) {
        disableFluid(error);
      }
    }
  }

  function beginAccum(opts = EMPTY_OPTIONS) {
    if (contextLost) return;
    resize();
    activeDof = opts.dof ?? 0.28;
    activeFocusZ = opts.focusZ ?? 0.45;
    lineSettings(opts, DEFAULT_LINES, frameLines);
    layerSetsFrameStyle = opts.lineStyle == null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, accumTgt.fbo);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
  }

  function setStrokeUniforms(uniforms, lines) {
    gl.uniform1i(uniforms.uLineStyle, lines.style);
    gl.uniform1f(uniforms.uLineFlex, lines.flex);
    gl.uniform1f(uniforms.uLineGrain, lines.grain);
    gl.uniform1f(uniforms.uLineFlow, lines.flow);
    gl.uniform1f(uniforms.uTime, lines.time);
    gl.uniform1f(uniforms.uPixelRatio, dpr);
  }

  function drawLayer(buf, channel, opts = EMPTY_OPTIONS) {
    if (contextLost || !buf) return;
    const sc = buf.segCount, cc = buf.cirCount;
    if (sc === 0 && cc === 0) return;
    const {
      scaleMul = 0.48, revealR = 2.5, sharpMix = 0.0, centerXShift = 0, centerYShift = 0, dofMul = 1.0,
    } = opts;
    const lines = layerLines;
    lineSettings(opts, frameLines, lines);
    // Het eerste expliciete laagkarakter kan het materiaal voor het frame kiezen.
    if (layerSetsFrameStyle && opts.lineStyle != null) {
      frameLines.style = lines.style;
      layerSetsFrameStyle = false;
    }
    const cx = w * (0.5 + centerXShift);
    const cy = h * (0.5 + centerYShift);
    const scale = Math.min(w, h) * scaleMul;
    const haloWidth = lines.width > 1.2 ? Math.pow(lines.width, 0.78) * Math.pow(1.2, 0.22) : lines.width;
    const s1 = (0.56 - 0.11 * sharpMix) * dpr * lines.width;
    const s2 = (1.85 - 0.55 * sharpMix) * dpr * haloWidth;
    const dofPx = activeDof * dofMul * 7.8 * dpr;
    const stylePad = (lines.style === 4 ? 1.45 : lines.style === 1 || lines.style === 6 ? 1.15 : 1.0) * (1.0 + 0.45 * lines.flex);
    const padCap = 36 * dpr * Math.max(1, lines.width * stylePad);
    const padBase = (7.4 - 2.0 * sharpMix) * dpr * Math.max(lines.width, haloWidth) * stylePad;
    const pad = Math.min(padCap, padBase + dofPx * 2.2);
    // Per-instance quad size: a line in focus only needs padBase, and the extra room grows with
    // its own defocus (5x keeps every blurred line beyond four sigma). Washi, neon and calligraphy
    // carry wide washes and coronas, so they keep the full frame-wide pad.
    const padMin = stylePad === 1.0 ? Math.min(pad, padBase) : pad;
    const dofPad = dofPx * 5.0;
    const chA = channel.length >= 4 ? channel[3] : 0.0;

    if (sc > 0) {
      gl.useProgram(segProg);
      gl.bindVertexArray(segVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, segInstVBO);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.segBuf, 0, sc * 5);
      gl.bindBuffer(gl.ARRAY_BUFFER, segDepthVBO);
      const depth = (buf.hasDepth && buf.segDepth) || flatSegDepth;
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, depth, 0, sc * 2);
      gl.uniform2f(uSeg.uRes, w, h);
      gl.uniform2f(uSeg.uCenter, cx, cy);
      gl.uniform1f(uSeg.uScale, scale);
      gl.uniform1f(uSeg.uPad, pad);
      gl.uniform1f(uSeg.uPadMin, padMin);
      gl.uniform1f(uSeg.uDofPad, dofPad);
      gl.uniform1f(uSeg.uS1, s1);
      gl.uniform1f(uSeg.uS2, s2);
      gl.uniform1f(uSeg.uDofPx, dofPx);
      gl.uniform1f(uSeg.uFocusZ, activeFocusZ);
      gl.uniform1f(uSeg.uPad2, pad * pad);
      gl.uniform1f(uSeg.uHdrScale, hdrScale);
      gl.uniform4f(uSeg.uChannel, channel[0], channel[1], channel[2], chA);
      gl.uniform1f(uSeg.uRevealR, revealR);
      gl.uniform1f(uSeg.uSharpMix, sharpMix);
      setStrokeUniforms(uSeg, lines);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sc);
    }

    if (cc > 0) {
      gl.useProgram(cirProg);
      gl.bindVertexArray(cirVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, cirInstVBO);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.cirBuf, 0, cc * 4);
      gl.bindBuffer(gl.ARRAY_BUFFER, cirDepthVBO);
      const depth = (buf.hasDepth && buf.cirDepth) || flatCirDepth;
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, depth, 0, cc);
      gl.uniform2f(uCir.uRes, w, h);
      gl.uniform2f(uCir.uCenter, cx, cy);
      gl.uniform1f(uCir.uScale, scale);
      gl.uniform1f(uCir.uPad, pad);
      gl.uniform1f(uCir.uPadMin, padMin);
      gl.uniform1f(uCir.uDofPad, dofPad);
      gl.uniform1f(uCir.uS1, s1);
      gl.uniform1f(uCir.uS2, s2);
      gl.uniform1f(uCir.uDofPx, dofPx);
      gl.uniform1f(uCir.uFocusZ, activeFocusZ);
      gl.uniform1f(uCir.uPad2, pad * pad);
      gl.uniform1f(uCir.uHdrScale, hdrScale);
      gl.uniform4f(uCir.uChannel, channel[0], channel[1], channel[2], chA);
      gl.uniform1f(uCir.uRevealR, revealR);
      gl.uniform1f(uCir.uSharpMix, sharpMix);
      setStrokeUniforms(uCir, lines);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cc);
    }
  }

  function composite(opts = EMPTY_OPTIONS) {
    if (contextLost || !accumTgt || !sceneTgt) return;
    const lines = compositeLines;
    lineSettings(opts, frameLines, lines);
    const { fluidMode = 'uit', fluidPointer = null, qualityMode = qualityTier } = opts;
    const fluidStrength = bounded(opts.fluidStrength, 0.78, 0, 4);
    const dt = bounded(opts.dt, 0.016, 0, 0.25);
    const metalMode = METAL_MODES.get(opts.metalMode) ?? 0;
    const metalTex = METAL_TEXTURES.get(opts.metalTexture) ?? 0;
    const metalAmt = bounded(opts.metalAmt, metalMode === 0 ? 0 : 0.78, 0, 1);
    const phosphorAmt = useFloat && lines.style !== 1 ? (opts.phosphorAmt ?? 0) : 0;
    const phosphorActive = phosphorAmt > 0.001;
    const phosphorP7 = opts.phosphorP7 ? 1.0 : 0.0;
    // Leg het lichtspoor vast zonder metaalplaat, zodat die ook na uitschakelen uit het beeld verdwijnt.
    // The scene shader writes that metal-free copy to a second attachment in the same pass; only
    // when the driver refuses it do we fall back to shading the scene twice.
    const metalOn = metalMode !== 0 && metalAmt > 0.002;
    const needBare = metalOn && phosphorActive && dt > 1e-5;
    const mrtFbo = needBare ? ensureSceneMrt() : null;
    const renderMetalAfterHistory = needBare && !mrtFbo;
    const bc = opts.baseCol || DEFAULT_BASE_COLOR;
    const colA = opts.colA || DEFAULT_COLOR_A;
    const colB = opts.colB || DEFAULT_COLOR_B;
    const colS = opts.colS || DEFAULT_COLOR_S;
    const colP = opts.colP || colB;
    const cx = opts.colCross || DEFAULT_COLOR_CROSS;
    let dyeTex = null;
    let velTex = null;
    let fluidPass = 0;
    let fluidPacked = false;
    if (fluid && fluidMode && fluidMode !== 'uit' && fluidStrength > 0.005) {
      try {
        fluidOptions.dt = dt;
        fluidOptions.time = lines.time;
        fluidOptions.symOrder = opts.symOrder ?? 8;
        fluidOptions.aspect = w / Math.max(h, 1);
        fluidOptions.accumTex = accumTgt.tex;
        fluidOptions.colA = colA;
        fluidOptions.colB = colB;
        fluidOptions.colS = colS;
        fluidOptions.colP = colP;
        fluidOptions.presetId = fluidMode;
        fluidOptions.strength = fluidStrength;
        fluidOptions.vorticity = opts.fluidVorticity ?? 24;
        fluidOptions.dissipation = opts.fluidDissipation ?? 0.985;
        fluidOptions.buoyancy = opts.fluidBuoyancy ?? 0.25;
        fluidOptions.injectVel = FLUID_PRESETS[fluidMode]?.injectVel ?? 0.45;
        fluidOptions.pointer = fluidPointer;
        fluidOptions.simScale = qualityMode === 'zuinig' ? 0.75 : 1.0;
        // The smaller grid converges in proportionally fewer Jacobi sweeps.
        fluidOptions.pressureIterations = qualityMode === 'zuinig' || govLevel > 0 ? 12 : 16;
        fluid.step(fluidOptions);
        dyeTex = fluid.getDyeTexture();
        velTex = fluid.getVelocityTexture();
        if (dyeTex && velTex) {
          fluidPacked = fluid.packed;
          fluidPass = fluidMode === 'vloeibaar-goud' ? 2 : 1;
        }
      } catch (error) {
        disableFluid(error);
      } finally {
        // Fluid passes disable dithering, while the compositor uses WebGL's default.
        gl.enable(gl.DITHER);
      }
    }

    gl.disable(gl.BLEND);
    gl.bindVertexArray(emptyVAO);
    if (thangkaEdgeDirty) bakeThangkaEdges();

    // -----------------------------------------------------------------
    // PASS 1: HDR Scène-samenstelling (SIREN + 4 kanalen + Lichtsmidse + Horizon) -> sceneTgt
    // -----------------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, mrtFbo || sceneTgt.fbo);
    gl.viewport(0, 0, w, h);
    gl.useProgram(sceneProg);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, accumTgt.tex);
    gl.uniform1i(uScene.uAccum, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, paintTex);
    gl.uniform1i(uScene.uPaint, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, mapTex);
    gl.uniform1i(uScene.uMap, 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, thangkaTex);
    gl.uniform1i(uScene.uThangka, 3);

    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, thangkaEdgeTex);
    gl.uniform1i(uScene.uThangkaEdge, 7);
    gl.uniform1i(uScene.uThangkaBaked, thangkaBaked ? 1 : 0);

    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, fluidPass ? dyeTex : thangkaTex);
    gl.uniform1i(uScene.uFluidDye, 5);
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, fluidPass ? velTex : thangkaTex);
    gl.uniform1i(uScene.uFluidVel, 6);
    gl.uniform1i(uScene.uFluidMode, fluidPass);
    gl.uniform1i(uScene.uFluidPacked, fluidPass && fluidPacked ? 1 : 0);
    gl.uniform1f(uScene.uFluidStrength, fluidPass ? fluidStrength : 0);
    gl.uniform1f(uScene.uFluidRefract, bounded(opts.fluidRefract, 0.20, 0, 4));
    gl.uniform1i(uScene.uLineStyle, lines.style);
    gl.uniform1f(uScene.uLineWidth, lines.width);
    gl.uniform1f(uScene.uLineGrain, lines.grain);
    gl.uniform1f(uScene.uLineFlow, lines.flow);
    gl.uniform1f(uScene.uPixelRatio, dpr);

    const ratio = w / Math.max(h, 1);
    const activeThangka = thangkaReady && (!opts.expectedThangkaKey || thangkaKey === opts.expectedThangkaKey);
    gl.uniform2f(uScene.uRes, w, h);
    gl.uniform2f(uScene.uPaintCover, Math.min(1, ratio / paintAspect), Math.min(1, paintAspect / ratio));
    gl.uniform2f(uScene.uThangkaCover, Math.min(1, ratio / thangkaAspect), Math.min(1, thangkaAspect / ratio));
    gl.uniform1f(uScene.uExposure, opts.exposure ?? 1.0);
    gl.uniform1f(uScene.uInvHdr, 1.0 / hdrScale);
    gl.uniform1f(uScene.uTime, lines.time);
    gl.uniform1f(uScene.uSymOrder, opts.symOrder ?? 7);
    gl.uniform1f(uScene.uNeuralAmt, opts.neuralAmt ?? 0.85);
    gl.uniform1f(uScene.uNeuralSeed, opts.neuralSeed ?? 0.37);
    gl.uniform1f(uScene.uPaintReveal, paintReady ? (opts.paintReveal ?? 0) : 0);
    gl.uniform1f(uScene.uPaintStrength, paintReady ? (opts.paintStrength ?? 0) : 0);
    gl.uniform1f(uScene.uThangkaReveal, activeThangka ? (opts.thangkaReveal ?? 0) : 0);
    gl.uniform1f(uScene.uThangkaStrength, activeThangka ? (opts.thangkaStrength ?? 0) : 0);
    gl.uniform1f(uScene.uThangkaEdgeFire, activeThangka ? (opts.thangkaEdgeFire ?? 0) : 0);
    gl.uniform1f(uScene.uThangkaPeriphery, opts.thangkaPeriphery ?? 0);
    gl.uniform1f(uScene.uHorizonMode, opts.horizonMode ?? 0);
    gl.uniform1f(uScene.uHorizonGain, opts.horizonGain ?? 0);
    const plx = opts.parallax || ZERO_PARALLAX;
    gl.uniform2f(uScene.uParallax, plx[0], plx[1]);
    gl.uniform1f(uScene.uRestDisk, opts.restDisk ?? 0);
    gl.uniform1f(uScene.uRestRadius, (opts.restRadiusCss ?? 200) * dpr);
    gl.uniform1f(uScene.uBinduGlow, opts.binduGlow ?? 0);

    gl.uniform3f(uScene.uBaseCol, bc[0], bc[1], bc[2]);
    gl.uniform3f(uScene.uColA, colA[0], colA[1], colA[2]);
    gl.uniform3f(uScene.uColB, colB[0], colB[1], colB[2]);
    gl.uniform3f(uScene.uColS, colS[0], colS[1], colS[2]);
    gl.uniform3f(uScene.uColP, colP[0], colP[1], colP[2]);
    gl.uniform3f(uScene.uColCross, cx[0], cx[1], cx[2]);
    gl.uniform1i(uScene.uMetalMode, renderMetalAfterHistory ? 0 : metalMode);
    gl.uniform1i(uScene.uMetalTex, metalTex);
    gl.uniform1f(uScene.uMetalAmt, metalAmt);
    gl.uniform1f(uScene.uMetalRough, bounded(opts.metalRough, 0.28, 0.06, 0.95));
    gl.uniform1f(uScene.uMetalContrast, bounded(opts.metalContrast, 1.25, 0.2, 2.4));
    gl.uniform1f(uScene.uMetalSpeed, bounded(opts.metalSpeed, 0.55, 0, 2));
    gl.uniform1f(uScene.uMetalSpan, bounded(opts.metalSpan, 0.75, 0, 1));
    gl.uniform1f(uScene.uMetalGeomLink, bounded(opts.metalGeomLink, 0.85, 0, 1));
    gl.uniform1f(uScene.uMetalScale, bounded(opts.metalScale, 1, 0.4, 3));
    gl.uniform1f(uScene.uMetalPhase, bounded(opts.metalPhase, 0, 0, 6.283));

    gl.uniform1f(uScene.uVortexAmt, opts.vortexAmt ?? 0);
    gl.uniform1f(uScene.uInversionAmt, opts.inversionAmt ?? 0);
    gl.uniform1f(uScene.uKaleidoFold, opts.kaleidoFold ?? 0);
    gl.uniform1f(uScene.uGravityLens, opts.gravityLens ?? 0);
    gl.uniform1f(uScene.uDispersion, opts.dispersion ?? 0);
    gl.uniform1f(uScene.uIridescence, opts.iridescence ?? 0);
    gl.uniform1f(uScene.uCymaticAmt, opts.cymaticAmt ?? 0);
    gl.uniform1f(uScene.uCymaticMode, opts.cymaticMode ?? 5);
    gl.uniform1f(uScene.uCausticsAmt, opts.causticsAmt ?? 0);
    gl.uniform1f(uScene.uFieldWarp, opts.fieldWarp ?? 0);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // -----------------------------------------------------------------
    // PASS 2: P7 Fosfor-Nalicht Historie (ping-pong op ½ resolutie, alleen als actief)
    // -----------------------------------------------------------------
    if (historyLineStyle !== lines.style) {
      historyLineStyle = lines.style;
      histClearPending = true;
    }
    if (phosphorActive) {
      if (histClearPending) clearHistoryNow();
      if (dt > 1e-5) {
        const prev = histTgt[histIdx];
        const next = histTgt[1 - histIdx];
        const halfLife = 0.28 + phosphorAmt * 1.95;
        const decay = Math.pow(0.5, dt / halfLife);
        gl.bindFramebuffer(gl.FRAMEBUFFER, next.fbo);
        gl.viewport(0, 0, next.w, next.h);
        gl.useProgram(histProg);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, prev.tex);
        gl.uniform1i(uHist.uPrevHist, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, mrtFbo ? bareTex : sceneTgt.tex);
        gl.uniform1i(uHist.uScene, 1);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, fluidPass ? velTex : thangkaTex);
        gl.uniform1i(uHist.uFluidVel, 2);
        gl.uniform1i(uHist.uFluidPacked, fluidPass && fluidPacked ? 1 : 0);
        gl.uniform1f(uHist.uFluidAdvect, fluidPass ? bounded(dt * 0.14 * (0.25 + fluidStrength), 0, 0, 0.04) : 0.0);
        gl.uniform1f(uHist.uDecay, decay);
        gl.uniform1f(uHist.uPhosphorP7, phosphorP7);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        histIdx = 1 - histIdx;
      }
    } else if (!histClearPending) {
      histClearPending = true;
    }

    if (renderMetalAfterHistory) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneTgt.fbo);
      gl.viewport(0, 0, w, h);
      gl.useProgram(sceneProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, accumTgt.tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, paintTex);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, mapTex);
      gl.uniform1i(uScene.uMetalMode, metalMode);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // -----------------------------------------------------------------
    // PASS 3: Multi-Scale HDR Bloom (Half + Quarter Separabele Gauss)
    // -----------------------------------------------------------------
    const requestedBloom = opts.bloomAmt ?? 0.52;
    const bloomAmt = useFloat && qualityTier !== 'zuinig' && requestedBloom > 0.001
      ? requestedBloom * BLOOM_GAINS[lines.style] : 0;
    const bloomActive = bloomAmt > 0.001;
    if (bloomActive) {
      // 3a. Soft-knee bright pass -> bloomH1
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomH1.fbo);
      gl.viewport(0, 0, bloomH1.w, bloomH1.h);
      gl.useProgram(brightProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTgt.tex);
      gl.uniform1i(uBright.uScene, 0);
      gl.uniform1f(uBright.uThreshold, lines.style === 2 ? 0.85 : lines.style === 4 ? 0.48 : 0.62);
      gl.uniform1f(uBright.uKnee, lines.style === 2 ? 0.19 : 0.38);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 3b. Half-res Blur H -> bloomH2, Blur V -> bloomH1
      gl.useProgram(blurProg);
      gl.uniform1i(uBlur.uTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomH2.fbo);
      gl.viewport(0, 0, bloomH2.w, bloomH2.h);
      gl.bindTexture(gl.TEXTURE_2D, bloomH1.tex);
      gl.uniform2f(uBlur.uDir, 1.35 / bloomH1.w, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomH1.fbo);
      gl.viewport(0, 0, bloomH1.w, bloomH1.h);
      gl.bindTexture(gl.TEXTURE_2D, bloomH2.tex);
      gl.uniform2f(uBlur.uDir, 0, 1.35 / bloomH1.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 3c. Quarter-res Blur H -> bloomQ2, Blur V -> bloomQ1
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomQ2.fbo);
      gl.viewport(0, 0, bloomQ2.w, bloomQ2.h);
      gl.bindTexture(gl.TEXTURE_2D, bloomH1.tex);
      gl.uniform2f(uBlur.uDir, 1.85 / bloomQ2.w, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomQ1.fbo);
      gl.viewport(0, 0, bloomQ1.w, bloomQ1.h);
      gl.bindTexture(gl.TEXTURE_2D, bloomQ2.tex);
      gl.uniform2f(uBlur.uDir, 0, 1.85 / bloomQ1.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // -----------------------------------------------------------------
    // PASS 4: Finale Compositor -> Scherm (AgX + sRGB + IGN Dither)
    // -----------------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(finalProg);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTgt.tex);
    gl.uniform1i(uFinal.uScene, 0);

    // Inactive samplers alias the complete scene texture at unit 0.
    gl.uniform1i(uFinal.uHist, phosphorActive ? 1 : 0);
    if (phosphorActive) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, histTgt[histIdx].tex);
    }

    gl.uniform1i(uFinal.uBloomHalf, bloomActive ? 2 : 0);
    gl.uniform1i(uFinal.uBloomQuarter, bloomActive ? 3 : 0);
    if (bloomActive) {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, bloomH1.tex);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, bloomQ1.tex);
    }

    gl.uniform1f(uFinal.uPhosphorAmt, phosphorActive ? phosphorAmt : 0);
    gl.uniform1f(uFinal.uPhosphorP7, phosphorP7);
    gl.uniform1f(uFinal.uBloomAmt, bloomActive ? bloomAmt : 0);
    gl.uniform1f(uFinal.uMasterFade, opts.masterFade ?? 1.0);
    gl.uniform1i(uFinal.uLineStyle, lines.style);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Ontbind na finale pas
    for (const u of COMPOSITE_TEXTURE_UNITS) {
      gl.activeTexture(gl.TEXTURE0 + u);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }

    // The thangka fades in and out by itself, so it is left out of the set of user-chosen effects.
    governorTick((fluidPass ? 1 : 0) | (metalOn ? 2 : 0) | (phosphorActive ? 4 : 0) | (bloomActive ? 8 : 0)
      | ((opts.causticsAmt ?? 0) > 0.001 ? 16 : 0) | ((opts.neuralAmt ?? 0.85) > 0.002 ? 32 : 0));
  }

  function destroy() {
    destroyFluid();
    destroySceneMrt();
    destroyTarget(accumTgt);
    destroyTarget(sceneTgt);
    destroyTarget(histTgt[0]);
    destroyTarget(histTgt[1]);
    destroyTarget(bloomH1);
    destroyTarget(bloomH2);
    destroyTarget(bloomQ1);
    destroyTarget(bloomQ2);
    gl.deleteTexture(paintTex);
    gl.deleteTexture(mapTex);
    gl.deleteTexture(thangkaTex);
    gl.deleteTexture(thangkaEdgeTex);
    gl.deleteFramebuffer(thangkaEdgeFbo);
    gl.deleteBuffer(segQuadVBO);
    gl.deleteBuffer(cirQuadVBO);
    gl.deleteBuffer(segInstVBO);
    gl.deleteBuffer(segDepthVBO);
    gl.deleteBuffer(cirInstVBO);
    gl.deleteBuffer(cirDepthVBO);
    gl.deleteVertexArray(segVAO);
    gl.deleteVertexArray(cirVAO);
    gl.deleteVertexArray(emptyVAO);
    gl.deleteProgram(segProg);
    gl.deleteProgram(cirProg);
    gl.deleteProgram(sceneProg);
    gl.deleteProgram(edgeProg);
    gl.deleteProgram(histProg);
    gl.deleteProgram(brightProg);
    gl.deleteProgram(blurProg);
    gl.deleteProgram(finalProg);
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
  }

  return {
    gl,
    get useFloat() { return useFloat; },
    get thangkaKey() { return thangkaKey; },
    get thangkaReady() { return thangkaReady; },
    get paintReady() { return paintReady; },
    setQuality,
    setAdaptive,
    resetHistory,
    resize,
    beginAccum,
    drawLayer,
    composite,
    uploadPainting,
    uploadThangka,
    destroy,
  };
}
