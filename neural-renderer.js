// WebGL2 HDR renderer with depth, SIREN interference, multi-pass bloom, and P7 phosphor trails.
// Includes gravitational lensing, conformal inversion, kaleidoscope, thin-film dispersion,
// cymatic resonance, liquid-gold caustics, and AgX-inspired tone mapping.
// Supports the 2D buffers used by sefirot/sefirot-app.js.

import { MAX_SEGS, MAX_CIRS } from './yantras-kern.js';
import { maakFluidSim, FLUID_PRESETS, HEXAPOOL_GLSL } from './fluid-sim.js';

const LINE_STYLE_ID = new Map([
  ['nalicht', 0], ['sumi-inkt', 1], ['blauwdruk', 2], ['goudgravure', 3],
  ['neon-laser', 4], ['sterrenstof', 5], ['kalligrafie', 6],
  ['sterrentuin', 7], ['hexapool', 8], ['chroma-sfeer', 9],
  ['dhyanalinga', 10], ['linga-bhairavi', 11],
  ['cobalt-trance', 12], ['cathedral-glass', 13], ['pxl-crt', 14],
  ['dichroic-crystal', 15], ['color-braid', 16],
]);
const DEFAULT_LINES = { style: 0, width: 1, flex: 0, grain: 0, flow: 0, time: 0 };
const DEFAULT_BASE_COLOR = new Float32Array([0.00182, 0.00212, 0.00304]);
const DEFAULT_COLOR_A = new Float32Array([0.60, 0.28, 0.08]);
const DEFAULT_COLOR_B = new Float32Array([0.16, 0.44, 0.62]);
const DEFAULT_COLOR_S = new Float32Array([0.55, 0.46, 0.28]);
const DEFAULT_COLOR_CROSS = new Float32Array([0.95, 0.86, 0.62]);
const ZERO_PARALLAX = new Float32Array(2);
const BLOOM_GAINS = [1.0, 0.0, 0.20, 0.36, 1.75, 0.60, 0.42, 0.72, 0.28, 0.48, 0.34, 0.74, 0.64, 0.58, 0.78, 0.68, 0.24];
const FLUID_SCENE_MODES = [0, 1, 1, 1, 1, 2, 3, 4, 5, 6];
const COMPOSITE_TEXTURE_UNITS = [0, 1, 2, 3, 4, 5, 6, 7];
// Render-scale steps of the frame-time governor (tier 'helder' only, never below 1 CSS pixel).
const GOVERNOR_SCALES = [1, 0.85, 0.72, 0.61];
const EMPTY_OPTIONS = {};
const METAL_MODE_ID = new Map([
  ['uit', 0], ['smederij', 1], ['bismut', 2], ['chroom', 3], ['damast', 4], ['titanium', 5],
  ['chroma-sfeer', 6],
  ['dhyanalinga', 7], ['linga-bhairavi', 8],
]);
const HORIZON_ID = new Map([
  ['normaal', 0], ['nakshatra', 1], ['tempelhorizon', 2], ['bardo', 3],
  ['himalaya', 4], ['sterrentuin', 5], ['hexapool', 6],
  ['dhyanalinga', 7], ['linga-bhairavi', 8],
  ['cobalt-trance', 9], ['cathedral-glass', 10],
  ['stained-tunnel', 11], ['plasma-vortex', 12], ['kaleido-wormhole', 13],
  ['hex-prism', 14], ['spiral-shard', 15], ['op-art-quad', 16],
  ['hex-dot-cathedral', 17], ['tri-vortex', 18], ['iso-diamond', 19],
  ['pxl-strata', 20], ['pxl-fm-sculpt', 21], ['pxl-ferrofluid', 22],
  ['pxl-optical-flow', 23], ['pxl-lost-lands', 24], ['pxl-twirl-veins', 25],
  ['dichroic-cube', 26], ['dichroic-vault', 27],
  ['color-braid-ring', 28], ['color-braid-yantra', 29],
]);
const METAL_TEXTURES = new Map([
  ['geborsteld', 0], ['gehamerd', 1], ['damast', 2], ['kwik', 3], ['oxide', 4],
]);

function bounded(value, fallback, min, max) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function lineSettings(opts, defaults, lines) {
  lines.style = opts.lineStyle == null ? defaults.style : (LINE_STYLE_ID.get(opts.lineStyle) ?? 0);
  lines.width = bounded(opts.lineWidth, defaults.width, 0.15, 7.5);
  lines.flex = bounded(opts.lineFlex, defaults.flex, 0, 1);
  lines.grain = bounded(opts.lineGrain, defaults.grain, 0, 1);
  lines.flow = bounded(opts.lineFlow, defaults.flow, 0, 1);
  lines.time = bounded(opts.time, defaults.time, -1e8, 1e8);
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
// 1. Primitive shaders with 3D depth and energy-preserving optical depth of field.
// =========================================================================
const RASTER_GLSL = `
vec2 rasterPoint(vec2 pixels, float block) {
  return floor((floor(pixels / block) + 0.5) * block) + 0.5;
}
`;

const STROKE_GLSL = `
${RASTER_GLSL}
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

vec2 strokePixelOffset() {
  float block = max(1.0, floor((1.0 + 2.5 * uLineGrain) * uPixelRatio + 0.5));
  return rasterPoint(gl_FragCoord.xy, block) - gl_FragCoord.xy;
}

float strokeCharacter(float k, float d, float core, float t, float lengthPx, float seed, bool closed,
                      vec2 offStroke, vec2 tangent) {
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
  } else if (uLineStyle == 7) {
    float spacing = mix(5.2, 3.2, uLineGrain) * uPixelRatio;
    float count = max(1.0, floor(lengthPx / spacing + 0.5));
    float cell = floor(t * count + 0.5);
    float h = strokeHash(vec2(closed ? mod(cell, count) : cell, seed));
    float along = (t * count - cell - (h - 0.5) * 0.33) * lengthPx / count;
    vec2 speck = (offStroke + tangent * along) / uPixelRatio;
    float twinkle = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * (1.7 + h) + h * 42.0), 3.0);
    float pollen = strokeBell(length(speck), 0.38 + h * 0.42 + 0.27 * core / uPixelRatio);
    float petal = strokeBell(d, core * 2.6 + 0.49 * uPixelRatio);
    float age = fract(uTime * 0.39 + h * 1.21);
    float drop = strokeBell(length(speck + vec2(0.0, age * 5.2)), 0.46 + 0.21 * h);
    float filament = strokeBell(speck.x, 0.36) * smoothstep(0.0, 0.7, -speck.y)
                   * (1.0 - smoothstep(0.0, 1.5, abs(speck.y + age * 5.2 - 0.45)));
    // Energy Along Line: the same travelling pulse as the other styles, on the stem light only.
    float streamWave = STROKE_TAU * t - uTime * 4.1 + seed;
    float stream = mix(1.0, 0.83 + 0.39 * cos(streamWave) + 0.22 * cos(streamWave * 3.0 + t * STROKE_TAU), uLineFlow);
    return (k * (0.62 + 0.23 * twinkle) + petal * 0.15) * stream
         + twinkle * (pollen * 1.18 + (drop * 0.64 + filament * 0.23) * (1.0 - age) * step(0.49, h));
  } else if (uLineStyle == 8) {
    float packets = max(1.0, floor(lengthPx / (mix(9.0, 15.0, uLineGrain) * uPixelRatio) + 0.5));
    float phase = fract(t * packets - uTime * mix(1.5, 6.0, uLineFlow) + seed);
    float packet = 1.0 - step(0.55, phase);
    float bit = step(0.76, phase) * (1.0 - step(0.86, phase));
    float trace = 1.0 - smoothstep(core * 0.72, core * 1.35 + 0.18 * uPixelRatio, abs(d));
    return trace * (mix(0.25, 0.12, uLineFlow) + packet * mix(0.84, 1.22, uLineFlow) + bit * 0.40);
  } else if (uLineStyle == 9) {
    float radius = abs(d) / core;
    float aa = clamp(0.36 * uPixelRatio / core, 0.06, 0.64);
    float rib = 1.0 - smoothstep(max(0.0, 0.79 - aa), 0.79 + aa, radius);
    rib += (1.0 - smoothstep(0.12, 0.12 + aa, abs(radius - 1.92))) * 0.48;
    rib += (1.0 - smoothstep(0.09, 0.09 + aa, abs(radius - 3.06))) * 0.26;
    return rib * (1.07 + 0.18 * uLineFlow * sin(t * STROKE_TAU - uTime * 3.0 + seed));
  } else if (uLineStyle == 12) {
    // @majimagart Cobalt Trance: razor-sharp triple parallel cloisonne filigree contours with dark negative space.
    float radius = abs(d) / core;
    float aa = clamp(0.32 * uPixelRatio / core, 0.05, 0.55);
    float inner = 1.0 - smoothstep(max(0.0, 0.68 - aa), 0.68 + aa, radius);
    float twin  = 1.0 - smoothstep(0.14, 0.14 + aa, abs(radius - 2.05));
    float outer = 1.0 - smoothstep(0.11, 0.11 + aa, abs(radius - 3.25));
    float wave = 0.85 + 0.35 * sin(t * STROKE_TAU * 2.0 - uTime * 3.6 + seed);
    return (inner * 1.12 + twin * 0.68 + outer * 0.36) * mix(1.0, wave, 0.35 + 0.65 * uLineFlow);
  } else if (uLineStyle == 13) {
    // Bioluminescent Cathedral Glass: bold leaded outline with luminous inner crystal bevel.
    float radius = abs(d) / core;
    float aa = clamp(0.34 * uPixelRatio / core, 0.05, 0.58);
    float lead = 1.0 - smoothstep(max(0.0, 0.85 - aa), 0.85 + aa, radius);
    float bevel = (1.0 - smoothstep(0.18, 0.18 + aa, abs(radius - 1.75))) * 0.72;
    return lead * 1.05 + bevel;
  } else if (uLineStyle == 14) {
    // PXLPSHR FM / CRT GlitchNodes: crisp scanline-chopped signal core + phase-modulated echo ribbons.
    float radius = abs(d) / core;
    float aa = clamp(0.32 * uPixelRatio / core, 0.05, 0.54);
    float fmMod = 0.78 + 0.32 * sin(gl_FragCoord.y * 1.65 + t * STROKE_TAU * 3.0 - uTime * 6.0);
    float coreRib = 1.0 - smoothstep(max(0.0, 0.76 - aa), 0.76 + aa, radius);
    float echoRib = (1.0 - smoothstep(0.12, 0.12 + aa, abs(radius - 2.15))) * 0.52;
    return (coreRib * 1.15 + echoRib) * fmMod;
  } else if (uLineStyle == 15) {
    // TatsuyaM Dichroic Crystal: glossy beveled double-chamfer glass rib with crisp specular spine.
    float radius = abs(d) / core;
    float aa = clamp(0.30 * uPixelRatio / core, 0.04, 0.50);
    float bevelCore = 1.0 - smoothstep(max(0.0, 0.88 - aa), 0.88 + aa, radius);
    float chamfer = (1.0 - smoothstep(0.10, 0.10 + aa, abs(radius - 1.62))) * 0.82;
    return bevelCore * 1.18 + chamfer;
  } else if (uLineStyle == 16) {
    // Ramin Nasibov Color Braid: pure, crisp uniform minimalist vector ribbon (unraveled in composite!).
    float radius = abs(d) / (core * 1.18);
    float aa = clamp(0.32 * uPixelRatio / core, 0.04, 0.48);
    return (1.0 - smoothstep(max(0.0, 0.92 - aa), 0.92 + aa, radius)) * 1.15;
  }

  if (grainAmount > 0.0) {
    vec2 pixel = gl_FragCoord.xy / uPixelRatio;
    float tooth = strokeHash(floor(pixel * vec2(0.55, 1.05) + seed));
    float fibers = strokeHash(floor(pixel * vec2(0.20, 1.55)));
    float edge = smoothstep(0.22, 2.20, abs(d) / core);
    float grit = mix(tooth, fibers, edge * 0.65);
    k *= mix(1.0, 0.08 + 1.48 * grit * grit, grainAmount * (0.68 + 0.32 * edge));
  }
  if (uLineFlow > 0.0) {
    float wave = STROKE_TAU * t - uTime * 4.4 + seed;
    float bead = pow(0.5 + 0.5 * cos(wave), 2.2);
    float pulse = 0.16 + 1.85 * bead + 0.35 * (0.5 + 0.5 * cos(wave * 3.0 + t * STROKE_TAU));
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
  vec2 rel = vP - vA;
  if (uLineStyle == 8) rel += strokePixelOffset();
  float l2 = dot(ab, ab);
  float t = l2 > 1e-6 ? clamp(dot(rel, ab) / l2, 0.0, 1.0) : 0.0;
  vec2 e = rel - t * ab;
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
      float taper = 0.14 + 1.95 * sin(t * 3.14159265);
      float breath = 1.0 + 0.52 * sin(t * STROKE_TAU - uTime * 2.5 + seed);
      profile *= mix(1.0, max(0.12, taper * breath), uLineFlex);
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
    float lengthPx = (uLineStyle >= 2 && uLineStyle <= 5 && uLineStyle != 3)
                  || uLineStyle == 7 || uLineStyle == 8 ? sqrt(l2) : 0.0;
    vec2 tangent = uLineStyle == 7 ? ab / max(lengthPx, 0.0001) : vec2(0.0);
    k = strokeCharacter(k, sqrt(d2), core, t, lengthPx, seed, false, e, tangent);
  }
  // Atmospheric perspective gives the foreground about five times the light of the deepest layer.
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
  if (uLineStyle == 8) radial += strokePixelOffset();
  float radialLength = length(radial);
  float radialOffset = radialLength - vR;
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
    t = fract(atan(radial.y, radial.x == 0.0 ? 1e-8 : radial.x) / STROKE_TAU + 1.0);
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
    vec2 normal = uLineStyle == 7 ? radial / max(radialLength, 0.0001) : vec2(0.0);
    k = strokeCharacter(k, d, core, t, vR * STROKE_TAU, seed, true,
                        normal * radialOffset, vec2(-normal.y, normal.x));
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
// 2. HDR scene shader with SIREN, four channels, optical effects, and horizons.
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
uniform sampler2D uFloraTex;      // Hyper-real nocturnal macro botanicals
uniform bool uHasFloraTex;
uniform highp sampler2D uFluidDye;
uniform highp sampler2D uFluidVel;
uniform int uFluidMode;        // Off, standard, liquid gold, hexapool, chroma, Jalaseema, Kumkum Ember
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
uniform float uHorizonMode;
uniform float uHorizonGain;
uniform float uHorizonModePrev;
uniform float uHorizonGainPrev;
uniform float uHorizonMorph;
uniform float uDhyanaAmt;
uniform float uBhairaviAmt;
uniform float uStutiChakra;
uniform float uHexTunnelAmt;
uniform float uHexTunnelKind;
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
// Optical effects have no influence at zero.
uniform float uVortexAmt;
uniform float uInversionAmt;
uniform float uKaleidoFold;
uniform float uGravityLens;
uniform float uDispersion;
uniform float uIridescence;
uniform float uCymaticAmt;
uniform float uCymaticMode;
uniform float uCausticsAmt;
uniform float uFloraAmt;
// fragBare is the same image without the metal plate. The phosphor history reads it, so the
// plate never leaves a trail and the scene is shaded once instead of twice.
layout(location = 0) out vec4 fragColor;
layout(location = 1) out vec4 fragBare;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;
${RASTER_GLSL}
${HEXAPOOL_GLSL}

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

float dewPoints(vec2 pixel, float spacing, float rarity, float t) {
  vec2 grid = pixel / spacing;
  vec2 cell = floor(grid);
  float h = paperHash(cell + 17.0);
  if (h < rarity) return 0.0;
  vec2 pos = 0.19 + 0.62 * vec2(paperHash(cell + 5.0), paperHash(cell + 61.0));
  float d = length(fract(grid) - pos) * spacing;
  float wave = 0.5 + 0.5 * sin(t * (1.35 + h * 2.4) + h * 61.0);
  return (0.31 + 0.69 * wave * wave) * (1.0 - smoothstep(0.24, 0.94 + h * 0.43, d));
}

vec3 starlightRain(vec2 px, float t) {
  // True @JenPanepinto nocturnal sky (studied from 2131807069359796499 & 2131540915932025210):
  // 1) Layered vertical Aurora Borealis light curtains (deep teal, sapphire, violet & warm golden mist),
  // 2) Fine vertical falling rain threads catching soft moonlight,
  // 3) Organic glowing bokeh embers ("gloeiende fonkjes") with HUGE dynamic range in size, softness,
  //    warmth, and pure-white intensity -- ZERO cartoonish 4-point star crosses!
  float qTick = floor(t * 14.28);
  vec2 uv = px / max(uRes / uPixelRatio, vec2(1.0));
  vec3 acc = vec3(0.0);

  // Layer 0: Dreamy organic layered Aurora Borealis curtains & warm golden volumetric horizon mist.
  {
    float nBroad = paperNoise(vec2(uv.x * 2.8 + t * 0.03, uv.y * 0.6 - t * 0.02));
    float nSilk = paperNoise(vec2(uv.x * 8.5 - t * 0.04, uv.y * 1.1 + nBroad * 1.8));
    float curtain = smoothstep(0.18, 0.88, nBroad * 0.62 + nSilk * 0.38);
    float fineVeil = pow(smoothstep(0.22, 0.92, paperNoise(vec2(uv.x * 19.0 + nBroad * 2.4, uv.y * 0.45 - t * 0.05))), 1.7);
    float skyBand = smoothstep(0.04, 0.38, uv.y) * (1.0 - smoothstep(0.64, 0.99, uv.y));
    vec3 auroraCol = mix(vec3(0.010, 0.068, 0.098), vec3(0.042, 0.024, 0.105), nSilk);
    auroraCol = mix(auroraCol, vec3(0.020, 0.115, 0.092), curtain * 0.65);
    acc += auroraCol * (0.24 + 0.76 * fineVeil) * skyBand * 0.50;

    // Warm golden volumetric mist haze rising softly from behind the flower canopy (like post 2131807069359796499)
    float mistX = exp(-pow((uv.x - 0.66 - 0.08 * sin(t * 0.15)) * 2.6, 2.0))
                + 0.55 * exp(-pow((uv.x - 0.30 + 0.06 * cos(t * 0.13)) * 2.8, 2.0));
    float mistY = smoothstep(0.0, 0.24, uv.y) * exp(-max(uv.y - 0.18, 0.0) * 3.8);
    float mistRays = 0.65 + 0.35 * paperNoise(vec2(uv.x * 14.0, uv.y * 1.8 - t * 0.08));
    acc += vec3(0.16, 0.10, 0.042) * mistX * mistY * mistRays * 0.44;
  }

  // Layer 1: Ultra-fine vertical midnight-teal & indigo falling rain threads (100% faithful to 2131540915932025210).
  {
    const float sp = 3.2;
    float col = floor(px.x / sp);
    float h = paperHash(vec2(col, 8.0));
    float x = abs(fract(px.x / sp) - (0.20 + 0.60 * h)) * sp;
    if (x < 0.76) {
      float pitch = 46.0 + 120.0 * h;
      float lane = (px.y + t * (8.0 + 16.0 * h)) / pitch + paperHash(vec2(col, 60.0));
      float y = (fract(lane) - 0.10) * pitch;
      float len = 22.0 + h * 68.0;
      if (y > -1.0 && y < len) {
        float seed = paperHash(vec2(col, floor(lane)));
        float flick = paperHash(vec2(col + seed * 31.0, qTick * 0.73));
        float ignite = pow(flick, 3.6);
        float trail = smoothstep(0.0, 3.0, y) * (1.0 - smoothstep(5.0, len, y));
        float hair = trail * (1.0 - smoothstep(0.04, 0.52, x));
        vec3 curtainCol = mix(vec3(0.032, 0.085, 0.145), vec3(0.11, 0.22, 0.26), h);
        curtainCol = mix(curtainCol, vec3(0.88, 0.84, 0.72), smoothstep(0.72, 0.98, ignite) * 0.78);
        acc += smoothstep(0.24, 0.86, seed) * (0.20 + 1.15 * ignite) * curtainCol * hair * 0.54;
      }
    }
  }

  // Layer 2: Abundant tiny organic glowing dust embers (faint whispers to razor-crisp pure-white/champagne specks).
  {
    const float sp = 9.0;
    vec2 grid = px / sp;
    vec2 cell = floor(grid);
    float life = paperHash(cell + vec2(qTick * 0.67, 131.0));
    if (life > 0.77) {
      float norm = (life - 0.77) / 0.23;
      float power = 0.08 + 1.55 * pow(norm, 2.8);
      vec2 pos = 0.14 + 0.72 * vec2(paperHash(cell + vec2(qTick * 0.13, 17.0)), paperHash(cell + vec2(53.0, qTick * 0.29)));
      float d = length(fract(grid) - pos) * sp;
      float rad = 0.35 + 0.88 * pow(paperHash(cell + 19.0), 1.9);
      float ember = exp(-d * d / max(rad * rad * 1.15, 0.12));
      float tintPick = paperHash(cell + vec2(qTick * 0.31, 7.0));
      vec3 c = tintPick < 0.44
        ? vec3(1.0, 0.98, 0.94)     // incandescent warm-white speck
        : (tintPick < 0.80 ? vec3(1.0, 0.80, 0.38) : vec3(1.0, 0.66, 0.54)); // champagne-gold & soft rose ember
      acc += power * c * ember * 0.95;
    }
  }

  // Layer 3: Organic medium glowing bokeh embers ("gloeiende fonkjes") with wide size, warmth & brightness swing.
  {
    const float sp = 28.0;
    vec2 grid = px / sp;
    vec2 cell = floor(grid);
    float life = paperHash(cell + vec2(qTick * 0.41, qTick * 0.83));
    if (life > 0.74) {
      float norm = (life - 0.74) / 0.26;
      float sizeSeed = paperHash(cell + vec2(qTick * 0.17, 91.0));
      float rad = 0.60 + 2.05 * pow(sizeSeed, 2.2);
      float power = 0.14 + 1.80 * pow(norm, 2.1);
      vec2 pos = 0.28 + 0.44 * vec2(
        paperHash(cell + vec2(qTick * 0.29, 13.0)),
        paperHash(cell + vec2(47.0, qTick * 0.53))
      );
      float d = length(fract(grid) - pos) * sp;
      // Smooth circular cell window guarantees zero square boundary clipping!
      float cellWin = 1.0 - smoothstep(0.18 * sp, 0.27 * sp, d);
      float hotCore = exp(-d * d / max(rad * rad * 0.42, 0.18));
      float softHalo = exp(-d * d / max(rad * rad * 3.2, 0.8)) * cellWin;
      float huePick = paperHash(cell + vec2(qTick * 0.19, 71.0));
      vec3 haloCol = huePick < 0.38
        ? vec3(1.0, 0.52, 0.12)
        : (huePick < 0.70 ? vec3(1.0, 0.82, 0.38)
        : (huePick < 0.88 ? vec3(1.0, 0.72, 0.62) : vec3(0.84, 0.94, 1.0)));
      acc += power * (vec3(1.0, 0.99, 0.94) * hotCore * 1.15 + haloCol * softHalo * 0.76);
    }
  }

  // Layer 4: Rare dreamy large out-of-focus bokeh ember flares (pure circular optical lens glow, ZERO square clipping!).
  {
    const float sp = 96.0;
    vec2 grid = px / sp;
    vec2 cell = floor(grid);
    float burstTick = floor(t * 7.2);
    float burstFrac = fract(t * 7.2);
    float life = paperHash(cell + vec2(burstTick * 0.59, burstTick * 1.13));
    if (life > 0.90) {
      float norm = (life - 0.90) / 0.10;
      float env = smoothstep(0.0, 0.16, burstFrac) * (1.0 - smoothstep(0.32, 1.0, burstFrac));
      vec2 pos = 0.30 + 0.40 * vec2(
        paperHash(cell + vec2(burstTick * 0.37, 29.0)),
        paperHash(cell + vec2(83.0, burstTick * 0.43))
      );
      float d = length((fract(grid) - pos) * sp);
      float rad = 2.0 + 3.1 * paperHash(cell + vec2(burstTick * 0.23, 199.0));
      float cellWin = 1.0 - smoothstep(0.18 * sp, 0.29 * sp, d);
      float bokehDisc = (1.0 - smoothstep(rad * 0.45, rad * 1.40, d)) * 0.46;
      float hotCenter = exp(-d * d / (rad * rad * 0.52));
      float wideGlow = exp(-d * d / (rad * rad * 5.2)) * cellWin;
      float isWhite = step(0.46, paperHash(cell + vec2(burstTick * 0.71, 311.0)));
      vec3 glowCol = mix(vec3(1.0, 0.68, 0.28), vec3(1.0, 0.94, 0.86), isWhite);
      float amp = (0.70 + 1.55 * norm) * (0.28 + 0.82 * env);
      acc += amp * (vec3(1.0, 0.995, 0.97) * (hotCenter * 1.38 + bokehDisc * 0.62) + glowCol * wideGlow * 0.88) * cellWin;
    }
  }
  return acc;
}

vec4 floraSpark(vec2 px, float t) {
  // 13.5-fps crisp quantum firefly glints & micro amber-diamond star points.
  float qTick = floor(t * 13.5);
  const float spacing = 22.0;
  vec2 grid = px / spacing;
  vec2 cell = floor(grid);
  float life = paperHash(cell + vec2(qTick * 0.37, 129.0));
  if (life < 0.74) return vec4(0.0);
  float pulse = smoothstep(0.74, 0.99, life);
  vec2 center = 0.20 + 0.60 * vec2(
    paperHash(cell + vec2(31.0, qTick * 0.17)),
    paperHash(cell + vec2(qTick * 0.23, 49.0))
  );
  vec2 d = (fract(grid) - center) * spacing;
  float dist = length(d);
  float rad = 1.05 + 1.55 * paperHash(cell + 19.0);
  if (dist >= rad * 2.6) return vec4(0.0);
  float core = 1.0 - smoothstep(rad * 0.16, rad * 0.88, dist);
  float halo = exp(-dist * dist / (rad * rad * 2.4));
  float huePick = paperHash(cell + vec2(qTick * 0.13, 61.0));
  vec3 tint = huePick < 0.55
    ? vec3(1.0, 0.62, 0.14)
    : mix(vec3(1.0, 0.86, 0.44), vec3(0.74, 0.90, 1.0), (huePick - 0.55) * 2.2);
  return pulse * vec4(vec3(1.0, 0.96, 0.84) * core * 0.98 + tint * halo * 0.64, core);
}

float rasterBlock() {
  return max(1.0, floor((1.0 + 2.5 * uLineGrain) * uPixelRatio + 0.5));
}

vec4 readRasterAccum(vec2 uv) {
  ivec2 size = textureSize(uAccum, 0);
  ivec2 at = clamp(ivec2(rasterPoint(uv * vec2(size), rasterBlock())), ivec2(0), size - 1);
  return texelFetch(uAccum, at, 0) * (uInvHdr * uExposure);
}

float opticalBand(float phase, float aa) {
  return smoothstep(-aa, aa, cos(phase) - 0.06);
}

vec3 spectralBands(float phase, float fringe, float aa) {
  float red = opticalBand(phase - fringe, aa);
  float green = opticalBand(phase, aa);
  float blue = opticalBand(phase + fringe, aa);
  float white = min(red, min(green, blue));
  return vec3(white) + (red - white) * vec3(1.0, 0.012, 0.075)
       + (green - white) * vec3(0.02, 0.94, 0.86)
       + (blue - white) * vec3(0.052, 0.12, 1.0);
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

float lampFlicker(float seed) {
  float t = uTime + seed * 5.7;
  return 0.83 + 0.11 * sin(t * 5.3) + 0.06 * sin(t * 11.7 + seed);
}

// The fluid textures have a single level, so an explicit LOD reads the same texel and keeps
// these lookups legal inside per-pixel branches.
vec4 fluidDye(vec2 uv) {
  return max(textureLod(uFluidDye, uv, 0.0), vec4(0.0)) * (uFluidPacked ? 4.0 : 1.0);
}

vec2 fluidVelocity(vec2 uv) {
  vec4 encoded = textureLod(uFluidVel, uv, 0.0);
  // In RGBA8, RG holds the high bytes and BA holds the residuals.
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

vec3 drawMaterial(vec2 px, vec2 uv, float r, vec4 acc, vec4 raster, float sampleCoverage, float energy, float crossE,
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
  } else if (uLineStyle == 7) {
    float velvet = paperNoise(px * vec2(0.012, 0.021));
    vec3 night = mix(vec3(0.0019, 0.0012, 0.0084), vec3(0.0014, 0.012, 0.013), velvet * exp(-r * r * 0.84));
    night = blendMetalBackground(night, metalLin, metalAmt, metalDelta);
    float petalPhase = 0.5 + 0.5 * cos(r * 16.0 - uTime * 0.42 + velvet * 3.0);
    vec3 rose = mix(vec3(0.50, 0.016, 0.17), vec3(1.15, 0.36, 0.26), petalPhase);
    vec4 pigment = 1.0 - exp(-acc * vec4(1.8, 1.85, 1.60, 1.70));
    vec3 petals = (rose * pigment.r + vec3(0.060, 0.20, 1.0) * pigment.g
                 + vec3(0.38, 0.036, 0.58) * pigment.b + vec3(0.01, 0.62, 0.26) * pigment.a)
                 / max(1.0, dot(pigment, vec4(0.74)));
    float dew = dewPoints(px, 6.7, 0.64, uTime);
    float pollen = max(core * dew, smoothstep(0.46, 1.55, energy + crossE * 0.5) * 0.32);
    color = night + petals * 0.77 + vec3(1.0, 0.69, 0.27) * (pollen + bindu * 0.35)
          + vec3(0.48, 0.68, 0.77) * dew * (0.048 + 0.22 * core);
  } else if (uLineStyle == 8) {
    float rasterEnergy = dot(raster, vec4(1.0));
    vec2 pixel = rasterPoint(gl_FragCoord.xy, rasterBlock());
    vec2 p = (pixel - uRes * 0.5) / min(uRes.x, uRes.y);
    float angle = hexAngle(p);
    float radius = length(p);
    float band = floor(angle * (18.0 / TAU) + radius * 32.0
               + (raster.g - raster.b + raster.a) / max(rasterEnergy, 0.001) * 3.0);
    float centre = 1.0 - smoothstep(0.019, 0.068, radius);
    float saddle = cos(angle * (0.5 * float(hexPoleCount(uSymOrder))) + radius * 9.0);
    float charge = 1.0 - exp(-rasterEnergy * 1.24);
    float dense = smoothstep(1.3, 5.3, rasterEnergy);
    float pixelSeed = paperHash(floor(pixel / rasterBlock()));
    charge *= mix(1.0, mix(0.18, 1.0, step(0.43, pixelSeed)), dense * (1.0 - centre));
    charge *= mix(1.0, mix(0.14, 1.0, smoothstep(0.13, 0.71, abs(saddle))), centre);
    vec3 star = mix(hexPrimary(0.0), vec3(1.0), smoothstep(0.29, 0.70, saddle));
    vec3 trace = mix(hexPrimary(band), star, centre);
    float eye = smoothstep(0.009, 0.020, hexPoleDistance(p, uSymOrder));
    vec3 base = blendMetalBackground(vec3(0.0), metalLin, metalAmt, metalDelta);
    color = base + trace * charge * eye * 1.21 + vec3(1.0, 0.92, 0.16) * bindu * 0.40;
  } else if (uLineStyle == 9) {
    vec2 fringe = vec2(uPixelRatio * (0.92 + 0.62 * sqrt(uLineWidth)) / uRes.x, 0.0);
    vec4 left = textureLod(uAccum, clamp(uv + fringe, 0.001, 0.999), 0.0);
    vec4 right = textureLod(uAccum, clamp(uv - fringe, 0.001, 0.999), 0.0);
    vec3 samples = max(vec3(dot(left, vec4(uInvHdr * uExposure)), energy,
                            dot(right, vec4(uInvHdr * uExposure))), 0.0) * sampleCoverage;
    float floorE = min(samples.r, min(samples.g, samples.b));
    // Keep individual ribs legible where many strokes coincide in the accumulator.
    vec3 ribs = max(samples - floorE * smoothstep(0.36, 1.75, floorE) * 0.99, 0.0) / (1.0 + floorE * 0.42);
    float red = smoothstep(0.044, 0.48, ribs.r);
    float blue = smoothstep(0.044, 0.48, ribs.b);
    float white = smoothstep(0.12, 0.65, ribs.g);
    float trough = (1.0 - white) * max(red, blue);
    float glint = dewPoints(gl_FragCoord.xy / uPixelRatio, 5.6, 0.78, uTime) * trough * 0.40;
    vec3 base = blendMetalBackground(vec3(0.0), metalLin, metalAmt, metalDelta);
    float behind = 1.0 - max(white * 0.87, trough * 0.80);
    metalDelta *= behind;
    color = base * behind + vec3(1.15) * (white + glint + bindu * 0.18)
          + max(0.0, red - white) * vec3(1.08, 0.005, 0.085)
          + max(0.0, blue - white) * vec3(0.049, 0.32, 1.17);
  } else if (uLineStyle == 10) {
    float grainScale = 0.55 + 0.40 * uLineGrain;
    float slope = uv.x - 0.29 - 0.17 * uv.y;
    float rake = exp(-11.0 * slope * slope);
    vec3 stone = blendMetalBackground(krishnaShila(px * grainScale, rake), metalLin, metalAmt, metalDelta);
    vec2 offset = vec2(-0.74, 0.86) * uPixelRatio / uRes * sqrt(uLineWidth);
    vec4 shifted = textureLod(uAccum, clamp(uv + offset, 0.001, 0.999), 0.0);
    float relief = max(energy - dot(shifted, vec4(uInvHdr * uExposure)) * sampleCoverage, 0.0);
    vec2 bands = chakraBands((uv.y - 0.09) / 0.82, 0.19);
    float harmonic = 0.94 + 0.06 * cos(TAU * uv.y * 7.0 - uTime * 0.65);
    vec3 copper = mix(vec3(0.26, 0.078, 0.024), vec3(0.86, 0.48, 0.15), core);
    color = stone + copper * core * (harmonic + bands.y * 0.24)
          + vec3(0.96, 0.62, 0.31) * (min(relief, 1.0) * 0.30 + bindu * 0.25);
  } else if (uLineStyle == 11) {
    vec3 stone = blendMetalBackground(vec3(0.006, 0.0026, 0.0018) * (1.58 - smoothstep(0.12, 1.35, r)),
                                     metalLin, metalAmt, metalDelta);
    vec2 lift = vec2(0.0, 2.8) * uPixelRatio / uRes * sqrt(uLineWidth);
    vec4 below = textureLod(uAccum, clamp(uv - lift, 0.001, 0.999), 0.0);
    float flank = 1.0 - exp(-dot(below, vec4(uInvHdr * uExposure)) * sampleCoverage * 1.1);
    float fire = (max(0.0, flank - core) * 0.45 + core * 0.66) * lampFlicker(uv.x * 2.0);
    float gold = smoothstep(0.22, 0.88, core);
    float spark = 0.0;
    if (flank > 0.03) {
      spark = dewPoints(px - vec2(0.0, uTime * 11.0), 6.4, 0.72, uTime) * flank * (1.0 - gold);
    }
    color = stone + vec3(0.92, 0.018, 0.046) * fire
          + vec3(1.48, 0.67, 0.061) * (gold * 0.88 + spark * 0.72 + bindu * 0.31);
  } else if (uLineStyle == 12) {
    // Cobalt Trance (@majimagart): pure obsidian ground + outward-pulsing cyan -> royal cobalt -> ultraviolet-magenta trance wave.
    vec3 bg = blendMetalBackground(vec3(0.0012, 0.0018, 0.006), metalLin, metalAmt, metalDelta);
    float wave = fract(r * 1.65 - uTime * 0.24);
    vec3 cCyan = vec3(0.02, 0.94, 1.08);
    vec3 cCobalt = vec3(0.12, 0.42, 1.18);
    vec3 cViolet = vec3(0.68, 0.24, 1.12);
    vec3 tranceCol = wave < 0.33
      ? mix(cCyan, cCobalt, wave * 3.0)
      : (wave < 0.66 ? mix(cCobalt, cViolet, (wave - 0.33) * 3.0) : mix(cViolet, cCyan, (wave - 0.66) * 3.0));
    float crisp = smoothstep(0.06, 0.78, core);
    float jewel = smoothstep(0.45, 1.35, crossE + acc.b * 0.45);
    color = bg + tranceCol * crisp * 1.18 + mix(cCyan, vec3(0.95, 0.98, 1.0), 0.55) * (jewel * 0.85 + bindu * 0.35);
  } else if (uLineStyle == 13) {
    // Bioluminescent Cathedral Glass: deep sapphire leaded glass panes lit from within by bioluminescent cyan-gold refractions.
    vec3 bg = blendMetalBackground(vec3(0.003, 0.006, 0.015), metalLin, metalAmt, metalDelta);
    float phase = r * 5.2 + sin(uTime * 0.45 + uv.x * 8.0) * 0.45;
    vec3 glassCol = mix(vec3(0.04, 0.76, 0.88), vec3(0.95, 0.68, 0.22), 0.5 + 0.5 * cos(phase));
    glassCol = mix(glassCol, vec3(0.56, 0.22, 0.96), 0.32 * (0.5 + 0.5 * sin(phase * 1.7)));
    float leadEdge = smoothstep(0.05, 0.55, core);
    float brightSpine = smoothstep(0.52, 1.25, core);
    color = bg + glassCol * leadEdge * 1.10 + vec3(0.85, 0.98, 1.0) * (brightSpine * 0.58 + bindu * 0.30);
  } else if (uLineStyle == 14) {
    // PXLPSHR FM / CRT GlitchNodes: pure obsidian CRT + RGB phosphor scanlines + FM frequency interference.
    vec3 bg = blendMetalBackground(vec3(0.001, 0.001, 0.003), metalLin, metalAmt, metalDelta);
    float scan = 0.72 + 0.28 * sin(px.y * 2.4 + uTime * 3.5);
    float fm = sin(uv.y * 42.0 - uTime * 2.8 + sin(uv.x * 16.0 + uTime) * 1.4);
    vec3 pxlCol = vec3(
      0.55 + 0.45 * sin(fm + 0.0),
      0.55 + 0.45 * sin(fm + 2.094),
      0.55 + 0.45 * sin(fm + 4.188)
    );
    pxlCol = mix(vec3(1.0, 0.14, 0.58), vec3(0.04, 0.96, 1.0), 0.5 + 0.5 * cos(r * 4.5 - uTime * 0.8)) * 0.68 + pxlCol * 0.55;
    float crisp = smoothstep(0.05, 0.72, core);
    float spark = smoothstep(0.48, 1.35, crossE + acc.b * 0.45);
    color = bg + pxlCol * crisp * scan * 1.22 + vec3(0.95, 1.0, 0.92) * (spark * 0.68 + bindu * 0.34);
  } else if (uLineStyle == 15) {
    // TatsuyaM Dichroic Crystal: glossy beveled glass luster, thin-film ruby/cobalt/cyan/emerald/gold facets & blinding white Fresnel spec.
    vec3 bg = blendMetalBackground(vec3(0.0022, 0.0024, 0.0032), metalLin, metalAmt, metalDelta);
    float ang = atan(uv.y - 0.5, uv.x - 0.5);
    float fresnel = pow(clamp(1.0 - abs(sin(ang * 3.0 + r * 4.2 - uTime * 0.75)), 0.0, 1.0), 2.4);
    float film = fract(r * 1.45 + ang * 0.48 - uTime * 0.14);
    vec3 cRuby = vec3(0.98, 0.08, 0.22);
    vec3 cCobalt = vec3(0.12, 0.42, 0.98);
    vec3 cCyan = vec3(0.02, 0.96, 1.02);
    vec3 cEmerald = vec3(0.08, 0.92, 0.42);
    vec3 cAmber = vec3(1.02, 0.68, 0.08);
    vec3 dichroic = film < 0.25
      ? mix(cRuby, cCobalt, film * 4.0)
      : (film < 0.50
          ? mix(cCobalt, cCyan, (film - 0.25) * 4.0)
          : (film < 0.75 ? mix(cCyan, cEmerald, (film - 0.50) * 4.0) : mix(cEmerald, cAmber, (film - 0.75) * 4.0)));
    float facet = smoothstep(0.08, 0.78, core);
    float specWhite = smoothstep(0.68, 1.48, core + fresnel * 0.52 + crossE * 0.35);
    color = bg + dichroic * facet * (0.96 + 0.58 * fresnel)
          + vec3(1.04, 1.08, 1.16) * (specWhite * 0.72 + bindu * 0.32);
  } else if (uLineStyle == 16) {
    // Ramin Nasibov Color Braid: pure minimalist cream-white yantra unraveling along an orbiting complexity wave
    // into 3 sinusoidally braided CMY strands whose intersections flash Red, Emerald Green, and Electric Blue!
    vec3 bg = blendMetalBackground(vec3(0.0004, 0.0004, 0.0005), metalLin, metalAmt, metalDelta);
    vec2 aspectB = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
    vec2 bp = (uv - 0.5) * aspectB * 2.0;
    float br = max(length(bp), 1e-4);
    float bAng = atan(bp.y, bp.x);
    // Orbiting wave window smoothly sweeps Simplicity -> Complexity -> Simplicity around the Yantra
    float waveCenter = mod(uTime * 0.68, 6.2831853) - 3.1415926;
    float dAng = abs(atan(sin(bAng - waveCenter), cos(bAng - waveCenter)));
    float breatheSpan = 0.78 + 0.42 * sin(uTime * 0.42);
    float env = smoothstep(breatheSpan, 0.06, dAng);
    // Perpendicular radial wave vector for physical 3-strand sinusoidal braiding
    vec2 radUv = (bp / br) / aspectB;
    float braidPhase = bAng * 10.0 + br * 14.0 - uTime * 3.8;
    float amp = 0.022 * env * (0.65 + 0.35 * clamp(br, 0.25, 1.2));
    vec2 offC = radUv * (amp * sin(braidPhase + 0.0));
    vec2 offM = radUv * (amp * sin(braidPhase + 2.0943951));
    vec2 offY = radUv * (amp * sin(braidPhase + 4.1887902));

    vec4 sC = texture(uAccum, clamp(uv + offC, 0.001, 0.999)) * uInvHdr * uExposure;
    vec4 sM = texture(uAccum, clamp(uv + offM, 0.001, 0.999)) * uInvHdr * uExposure;
    vec4 sY = texture(uAccum, clamp(uv + offY, 0.001, 0.999)) * uInvHdr * uExposure;
    float eC = smoothstep(0.08, 0.52, sC.r + sC.g + sC.b + sC.a);
    float eM = smoothstep(0.08, 0.52, sM.r + sM.g + sM.b + sM.a);
    float eY = smoothstep(0.08, 0.52, sY.r + sY.g + sY.b + sY.a);

    // Exact Ramin optical CMY -> RGB braid overlap color mixing:
    // Single strands: Cyan, Magenta, Yellow; Overlaps: C+Y=Green, C+M=Blue, M+Y=Red; All 3 = Warm White!
    float cov = clamp(max(eC, max(eM, eY)), 0.0, 1.0);
    vec3 creamWhite = vec3(0.95, 0.93, 0.80);
    // Start with white where any strand exists, then subtractively filter by each strand's CMY ink!
    vec3 braidInk = vec3(
      (1.0 - eC * 0.98) * (1.0 - (eC * eM) * 0.02) + eM * 0.96 + eY * 0.96,
      (1.0 - eM * 0.98) + eC * 0.94 + eY * 0.92,
      (1.0 - eY * 0.98) + eC * 0.96 + eM * 0.94
    );
    // Clean exact subtractive CMY mixing inside the active ribbon mask:
    vec3 subCol = vec3(1.0);
    subCol *= mix(vec3(1.0), vec3(0.02, 0.96, 1.00), eC);
    subCol *= mix(vec3(1.0), vec3(1.00, 0.04, 0.92), eM);
    subCol *= mix(vec3(1.0), vec3(1.00, 0.94, 0.04), eY);
    // When all 3 overlap completely (outside wave where offC=offM=offY=0), restore pure warm cream-white!
    float allThree = eC * eM * eY;
    vec3 finalBraid = mix(subCol, creamWhite, smoothstep(0.35, 0.85, allThree * (1.0 - env * 0.55)));
    float simpleMask = smoothstep(0.14, 0.68, energy * 0.78);
    vec3 crispCol = mix(creamWhite * simpleMask, finalBraid * cov * 1.15, smoothstep(0.02, 0.25, env));
    color = bg + crispCol;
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

// Three-layer SIREN network (8 -> 8 -> 2).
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

// Fixed UV transform order: vortex, conformal inversion, kaleidoscope, gravitational lens.
vec2 warpCoord(vec2 p, out float lensRing) {
  lensRing = 0.0;
  vec2 q = p;

  // 1. Vortex.
  if (uVortexAmt > 0.001) {
    float r2 = dot(q, q);
    float ang = uVortexAmt * 1.15 * exp(-r2 * 0.95) * (0.65 + 0.35 * sin(uTime * 0.55));
    float c = cos(ang), s = sin(ang);
    q = mat2(c, -s, s, c) * q;
  }

  // 2. Conformal circle inversion (z -> r_inv^2 / conj(z)).
  if (uInversionAmt > 0.001) {
    float r2 = dot(q, q);
    float invR2 = 0.46;
    vec2 qInv = vec2(q.x, -q.y) * (invR2 / max(r2, 0.045));
    // Soften the outer boundary.
    float lim = length(qInv);
    if (lim > 1.85) qInv *= 1.85 / lim;
    q = mix(q, qInv, uInversionAmt);
  }

  // 3. Kaleidoscope with dihedral symmetry and N mirrored sectors.
  if (uKaleidoFold >= 1.5) {
    float n = floor(uKaleidoFold + 0.5);
    float sector = TAU / n;
    float a = atan(q.y, q.x) + PI;
    float m = mod(a, sector);
    if (m > sector * 0.5) m = sector - m;
    float r = length(q);
    q = vec2(cos(m), sin(m)) * r;
  }

  // 4. Gravitational lens and Einstein ring (beta = theta - theta_E^2 / theta).
  if (uGravityLens > 0.001) {
    float r2 = dot(q, q);
    float r = sqrt(r2);
    float rE = 0.36 + 0.24 * uGravityLens;
    float eps2 = 0.0045;
    float deflect = (uGravityLens * rE * rE) / (r2 + eps2);
    // Fade towards the outer edge.
    float falloff = 1.0 - smoothstep(0.15, 1.9, r);
    q = q * (1.0 - min(deflect * falloff, 1.85));
    // Place the glow at the Einstein radius.
    float dE = abs(r - rE * sqrt(max(uGravityLens, 0.05)));
    lensRing = exp(-dE * dE * 320.0) * uGravityLens;
  }

  return q;
}

// Thin-film interference color (2 n d cos(theta) = m lambda).
vec3 thinFilmSpectrum(float thickness, float energy) {
  vec3 phase = thickness * vec3(1.0, 1.12, 1.34) + energy * 1.4;
  vec3 spec = 0.5 + 0.5 * cos(TAU * phase + vec3(0.0, 2.094, 4.188));
  return mix(vec3(1.0), spec * 1.35 + 0.15, 0.82);
}

// Height, slope, roughness variation, and brushing direction of the metal surface.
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

// Anisotropic GGX distribution and Smith masking with Schlick Fresnel.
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

vec3 evalChromaSphere(vec2 p, float r, float theta, float clock, float strokeEnergy) {
  float sphereR = min(1.0, uRes.x / uRes.y) * 0.71;
  // Measure the refracted pixel footprint before taking the per-pixel limb branch.
  vec2 footprint = fwidth(p) / sphereR;
  if (r >= sphereR) return vec3(0.0);
  vec2 disk = p / sphereR;
  float rn = r / sphereR;
  float rn2 = rn * rn;
  vec3 n = vec3(disk, sqrt(max(0.0, 1.0 - rn2)));
  float z = max(n.z, 0.05);
  float longitude = atan(n.x, z);
  float phase = longitude * 39.0 + 1.7 * sin(n.y * 5.7 - clock * 0.48)
              + 0.85 * cos(n.y * 12.0 + n.z * 4.1 + clock * 0.60);
  vec2 meridian = abs((vec2(z, 0.0) + n.x * disk / z) / (n.x * n.x + z * z));
  float pixelSpan = dot(39.0 * meridian + vec2(4.0, 16.0), footprint);
  // An elliptical dipole folds the meridians into closed contour eyes and saddles.
  for (int k = 0; k < 4; ++k) {
    float i = float(k);
    float signK = mod(i, 2.0) * 2.0 - 1.0;
    vec2 origin = vec2(signK * (0.12 + 0.10 * i) + 0.08 * sin(clock * 0.46 + i * 2.1),
                       -0.75 + i * 0.48);
    vec2 d = n.xy - origin;
    d.x += signK * d.y * 0.24;
    d *= vec2(7.5, 3.30);
    float d2 = dot(d, d);
    float falloff = exp(-d2);
    phase += (signK * 12.1 - d.x * 3.3) * falloff + signK * 2.2 * exp(-4.0 * d2);
    pixelSpan += falloff * dot(vec2(73.0, 36.0), footprint);
  }
  phase += uMetalGeomLink * (0.35 * sin(theta * uSymOrder + clock * 0.44) * smoothstep(0.0, 0.22, rn)
                           + 0.36 * (1.0 - exp(-strokeEnergy * 1.5)));
  float aa = clamp(pixelSpan * 0.42, 0.035, 0.54);
  float fringe = 0.22 + min(39.0 * meridian.x * footprint.x * uPixelRatio * 1.35, 0.74);
  vec3 bands = mix(spectralBands(phase, fringe, aa), vec3(0.37, 0.33, 0.43),
                   smoothstep(1.05, 2.6, pixelSpan));
  float troughs = 1.0 - max(bands.r, max(bands.g, bands.b));
  float stars = dewPoints(gl_FragCoord.xy / uPixelRatio, 7.4, 0.81, clock) * troughs;
  float limb = 1.0 - smoothstep(0.963, 1.0, rn);
  float gloss = pow(max(dot(n, vec3(-0.31, 0.44, 0.842)), 0.0), 16.0);
  float holdBack = 1.0 - uMetalGeomLink * smoothstep(0.02, 0.69, strokeEnergy) * 0.56;
  return limb * holdBack * (bands * (1.14 + gloss * 0.23) + vec3(0.65, 0.83, 1.0) * stars * 0.63);
}

vec3 evalSanctumSurface(vec2 p, float strokeEnergy) {
  float link = uMetalGeomLink * (1.0 - exp(-strokeEnergy * 1.5));
  vec2 relief = clamp(vec2(dFdx(strokeEnergy), dFdy(strokeEnergy)), -1.0, 1.0) * uMetalGeomLink;
  float t = uTime * uMetalSpeed + uMetalPhase;
  vec2 surface = p * uMetalScale;
  vec2 lamp = vec2(-0.49 + 0.16 * sin(t), 0.38 + 0.07 * cos(t * 0.7));
  vec3 light = normalize(vec3(lamp - p * 0.29, 0.57));
  if (uMetalMode == 7) {
    float flecks = paperNoise(surface * 131.0);
    vec2 mineral = vec2(dFdx(flecks), dFdy(flecks));
    vec3 n = normalize(vec3(p * vec2(0.35, 0.11) - mineral * 0.18 - relief * 0.31, 1.0));
    float rake = pow(max(dot(n, light), 0.0), mix(29.0, 7.0, uMetalRough));
    vec2 rings = chakraBands((surface.y + 0.82) / 1.64, 0.13);
    vec3 granite = krishnaShila(surface * 167.0, rake) + vec3(0.19, 0.091, 0.042) * rake * (0.25 + 0.75 * link);
    vec3 copper = mix(vec3(0.15, 0.054, 0.020), vec3(0.74, 0.38, 0.13), rings.y + rake * 0.20);
    return mix(granite, copper * (0.75 + 0.25 * flecks), rings.x * 0.66) * uMetalContrast;
  }
  vec2 cell = surface * 34.0;
  float hammer = paperNoise(cell);
  float patina = smoothstep(0.31, 0.74, paperNoise(surface * 4.7) + hammer * 0.18);
  vec2 dent = (fract(cell) - 0.5) * (0.13 + 0.26 * hammer);
  vec3 n = normalize(vec3(p * 0.27 - dent - relief * 0.36, 1.0));
  float glint = pow(max(dot(n, light), 0.0), mix(35.0, 9.0, uMetalRough));
  vec3 plate = mix(vec3(0.20, 0.091, 0.023), vec3(0.20, 0.012, 0.028), patina);
  return (plate * (0.23 + 0.46 * hammer) + vec3(0.84, 0.39, 0.071) * glint
        * (0.28 + link * 0.72) * lampFlicker(0.37)) * uMetalContrast;
}

vec3 evalMetallicBackground(vec2 p, float r, float theta, vec2 sampleUv, vec2 nn, float strokeEnergy) {
  if (uMetalMode >= 7) return evalSanctumSurface(p, strokeEnergy);
  float clock = uTime * uMetalSpeed;
  if (uMetalMode == 6) return evalChromaSphere(p, r, theta, clock + uMetalPhase, strokeEnergy);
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
  // Roll off bright reflections and leave room for faint strokes over the plate.
  float peak = max(plate.r, max(plate.g, plate.b));
  float headroom = mix(0.49, 0.13, link * smoothstep(0.018, 0.52, strokeEnergy));
  return plate / (1.0 + peak / headroom);
}

// Analytic liquid-gold caustics from three overlapping wave fields.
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

// Nakshatra. The 27 lunar mansions form an antialiased astrolabe with four-point diffraction stars.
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

vec3 gardenLayer(vec2 screen, float height, float layer, float t) {
  float width = 0.073 + 0.037 * layer;
  float x = screen.x / width + layer * 0.41;
  float cell = floor(x);
  float h = paperHash(vec2(cell, layer + 14.0));
  float kind = paperHash(vec2(cell + 73.0, layer));
  float top = height * (0.32 - layer * 0.067 + (h - 0.5) * 0.143);
  float stalk = fract(x) - 0.5 - (kind - 0.5) * 0.20;
  float sway = sin(t * 0.48 + h * 13.0 + screen.y * 8.0) * 0.065 * smoothstep(0.0, top, screen.y);
  float dx = stalk - sway;
  float y = (screen.y - top) / width;
  float aa = max(0.013, 1.0 / (min(uRes.x, uRes.y) * width));
  if (y > 0.37 + aa || abs(dx) > 0.43 + aa) return vec3(0.0);
  float stem = (1.0 - smoothstep(0.014, 0.025 + aa, abs(dx))) * (1.0 - smoothstep(-0.15, 0.02, y));
  float leafLane = screen.y / top * 3.9 + kind * 0.56;
  float side = mod(floor(leafLane), 2.0) * 2.0 - 1.0;
  vec2 leafP = vec2(side * dx, fract(leafLane) - 0.5);
  float leafD = length(vec2((leafP.x - 0.16) * 4.1, (leafP.y - leafP.x * 0.84) * 3.7));
  float leaf = (1.0 - smoothstep(0.70, 0.81 + aa, leafD)) * (1.0 - smoothstep(-0.26, 0.02, y));
  float vein = (1.0 - smoothstep(0.025, 0.07 + aa, abs(leafP.y - leafP.x * 0.84))) * leaf;
  vec3 foliage = vec3(0.002, 0.036, 0.018) * stem
               + mix(vec3(0.003, 0.020, 0.017), vec3(0.004, 0.084, 0.039), h) * leaf
               + vec3(0.009, 0.096, 0.055) * (vein * 0.47);

  // Only the blossom and its immediate fringe need the petal shading.
  if (y < -1.14 - aa) return foliage;
  vec2 petal = vec2(dx, y);
  float outline;
  float interior;
  float heart;
  vec3 pigment;
  vec3 rimTint;
  if (kind < 0.31) {
    float row = clamp(floor(-y * 5.2 + 0.5), 0.0, 5.0);
    float taper = row / 5.0;
    float shift = (mod(row, 2.0) - 0.5) * 0.13;
    vec2 lobe = vec2((dx - shift) / (0.081 + taper * 0.12), (y + row / 5.2) / 0.13);
    float bell = length(lobe);
    outline = bell - (0.91 + 0.14 * cos(hexAngle(lobe) * 5.0 + row));
    interior = 0.5 + 0.5 * cos(lobe.x * 6.0 + row * 2.0 + lobe.y * 1.2);
    heart = exp(-bell * bell * 8.0);
    pigment = vec3(0.014, 0.041, 0.29);
    rimTint = vec3(0.18, 0.40, 0.88);
  } else if (kind < 0.62) {
    vec2 cup = vec2(dx, y + 0.065);
    float cusp = cos(cup.x * 30.0 + 0.8) * (0.027 + 0.048 * smoothstep(-0.06, 0.1, cup.y));
    float bell = length(vec2(cup.x * mix(5.4, 3.3, smoothstep(-0.26, 0.14, cup.y)), (cup.y - cusp) * 3.55));
    outline = (bell - 1.0) * 0.24;
    interior = smoothstep(-0.18, 0.24, cup.y) * (0.55 + 0.45 * cos(cup.x * 29.0 - cup.y * 4.0));
    heart = exp(-dot(cup * vec2(9.0, 17.0), cup * vec2(9.0, 17.0)));
    pigment = mix(vec3(0.14, 0.005, 0.071), vec3(0.47, 0.011, 0.10), h);
    rimTint = vec3(0.74, 0.13, 0.26);
  } else {
    float rad = length(petal);
    float angle = hexAngle(petal);
    float lobe = 0.254 + 0.047 * cos(7.0 * angle + h * 6.0) + 0.023 * cos(11.0 * angle - h * 7.0);
    outline = rad - lobe;
    interior = 0.5 + 0.5 * cos(rad * 39.0 + 2.1 * cos(6.0 * angle - rad * 11.0));
    heart = exp(-rad * rad * 175.0);
    pigment = mix(vec3(0.19, 0.024, 0.14), vec3(0.56, 0.15, 0.072), h);
    rimTint = mix(vec3(0.69, 0.15, 0.41), vec3(0.97, 0.47, 0.24), h);
  }
  float flower = 1.0 - smoothstep(-aa, aa, outline);
  float lace = smoothstep(-0.095, -0.003, outline) * flower;
  float dew = dewPoints(gl_FragCoord.xy / uPixelRatio + layer * 18.0, 4.9, 0.51, t);
  vec3 petals = pigment * flower * (0.30 + 0.71 * interior)
              + rimTint * (lace * 0.28 + 0.17 * dew * flower)
              + vec3(1.0, 0.67, 0.25) * (0.26 * heart * flower + dew * (heart + foliage.g) * 0.72);
  return petals + foliage * (1.0 - flower * 0.73);
}

vec3 gardenBlossoms(vec2 px, float t) {
  if (vUv.y >= 0.45) return vec3(0.0);
  float shortEdge = min(uRes.x, uRes.y);
  vec2 ground = gl_FragCoord.xy / shortEdge;
  float height = uRes.y / shortEdge;
  vec3 garden = gardenLayer(ground, height, 0.0, t) * 0.47
              + gardenLayer(ground, height, 1.0, t) * 0.75
              + gardenLayer(ground, height, 2.0, t) * 0.94;
  // Low clusters fill the gaps beneath the taller silhouettes.
  if (vUv.y < 0.24) {
    vec2 grid = vec2(ground.x + ground.y * 0.22, ground.y) * vec2(34.0, 29.0);
    float h = paperHash(floor(grid));
    vec2 clump = fract(grid) - vec2(0.26 + h * 0.43, 0.48);
    float shape = length(clump * vec2(1.4, 0.86));
    float cover = (1.0 - smoothstep(0.15, 0.38 + h * 0.10, shape)) * (1.0 - smoothstep(0.03, 0.24, vUv.y));
    vec3 understory = mix(vec3(0.002, 0.035, 0.019), vec3(0.018, 0.026, 0.12), h);
    garden += cover * (understory + vec3(0.42, 0.29, 0.10) * dewPoints(px, 4.1, 0.62, t) * h);
  }
  return garden;
}

// Seamless mirrored UV wrap for extending the 16:9 quantum meadow across 21:9 / 32:9 ultrawide displays.
float floraMirrorU(float u) {
  float m = mod(abs(u), 2.0);
  return m > 1.0 ? 2.0 - m : m;
}

// Map normalized local UV [0..1] into one of the 12 hand-crafted frames in our 4x3 atlas (flora-crafted-12f.webp).
vec2 floraAtlasUv(vec2 localUv, int frameIdx) {
  int f = frameIdx - 12 * (frameIdx / 12);
  if (f < 0) f += 12;
  vec2 c = clamp(localUv, vec2(0.006), vec2(0.994));
  vec2 tile = vec2(float(f & 3), float(f >> 2));
  return (tile + c) * vec2(0.25, 0.33333333);
}

// Living articulated flowers, bending stems, curling leaves, garlands, and songbird are rendered
// as true independent organisms in living-garden.js; WebGL2 keeps the pure starlit night sky,
// vertical rain striations, and sacred geometry completely crisp with zero static meadow ghosting.
vec4 hyperFlora(vec2 uv, vec2 px, float t, vec3 lightCol) {
  return vec4(0.0);
}

// @majimagart-inspired Cobalt Trance Kinetic Mandala: concentric 12/24-fold cloisonne jewel rings,
// triple parallel filigree contours on pure obsidian black, and an outward-pulsing cyan -> cobalt -> violet wave.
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

vec3 dhyanaAtmosphere(vec2 uv, vec2 p) {
  float ellipse = length(vec2(p.x * 0.53, (uv.y - 0.42) * 1.85));
  float dome = smoothstep(0.40, 0.92, ellipse) * smoothstep(0.42, 0.86, uv.y);
  float pool = 1.0 - smoothstep(0.035, 0.26, uv.y);
  vec2 inlay = chakraBands((uv.y - 0.11) / 0.78, 0.14);
  float lap = 0.50 + 0.50 * cos(uv.y * 154.0 + p.x * p.x * 1.9 - uTime * 0.49);
  vec3 granite = krishnaShila(gl_FragCoord.xy * 0.74, 0.38 * (1.0 - smoothstep(0.19, 1.34, ellipse)));
  return granite + vec3(0.21, 0.049, 0.019) * dome
       + vec3(0.26, 0.105, 0.033) * inlay.y * (0.34 + 0.66 * (1.0 - smoothstep(0.28, 1.52, abs(p.x))))
       + mix(vec3(0.024, 0.036, 0.046), vec3(0.088, 0.052, 0.029), lap) * pool;
}

vec3 bhairaviAtmosphere(vec2 uv, vec2 p, float energy) {
  float periphery = smoothstep(0.56, 1.05, length(vec2(uv.x - 0.5, uv.y - 0.5) * 2.0));
  float silk = smoothstep(0.51, 0.88, abs(uv.x * 2.0 - 1.0)) * smoothstep(0.63, 0.99, uv.y);
  float fold = 0.61 + 0.39 * cos(uv.x * 131.0 + uv.y * 14.0);
  float ember = exp(-dot(p, p) * 2.8) * (0.30 + 0.70 * smoothstep(0.005, 0.23, energy));
  return vec3(0.008, 0.003, 0.002) + vec3(0.078, 0.028, 0.011) * periphery
       + deepamRows(uv, false) * periphery * 0.45
       + (vec3(0.27, 0.014, 0.053) * fold + vec3(0.15, 0.067, 0.012) * smoothstep(0.87, 0.99, fold)) * silk
       + vec3(0.091, 0.019, 0.0038) * ember * lampFlicker(0.57);
}

vec3 hexapoolWake(vec2 p, vec4 dye) {
  float density = dye.a;
  float boundary = hexBoundary(p);
  if (density < 0.030 || boundary >= 0.0) return vec3(0.0);
  float pole = hexPoleDistance(p, uSymOrder);
  float eye = smoothstep(0.011, 0.019, pole);
  float hull = 1.0 - smoothstep(-0.003, 0.0, boundary);
  float bit = paperHash(floor(gl_FragCoord.xy / max(2.0, rasterBlock())));
  float raster = smoothstep(0.030 + 0.059 * bit, 0.13 + 0.058 * bit, density);
  float peak = max(dye.r, max(dye.g, dye.b));
  vec3 rgb = dye.rgb / max(peak, 0.0001);
  float band = rgb.r > 0.70 ? (rgb.g > 0.59 ? (rgb.b > 0.57 ? 5.0 : 0.0) : (rgb.b > 0.38 ? 2.0 : 3.0))
                            : (rgb.g > 0.40 ? 1.0 : 4.0);
  vec3 color = hexPrimary(band);
  float pulse = step(0.40, bit) * smoothstep(0.083, 0.28, density);
  return color * raster * eye * hull * (1.23 + pulse * 0.25);
}

vec3 chromaWake(vec2 uv, vec2 p, vec4 dye) {
  vec2 edge = vec2(uPixelRatio * 1.55 / uRes.x, 0.0);
  float aLeft = fluidDye(uv + edge).a;
  float aRight = fluidDye(uv - edge).a;
  float phase = dye.a * 71.0 + p.x * 23.0 + 0.86 * sin(p.y * 20.0 - uTime * 0.91);
  float pixelSpan = fwidth(phase);
  float occupied = smoothstep(0.032, 0.19, max(dye.a, max(aLeft, aRight)));
  if (occupied <= 0.0) return vec3(0.0);
  float aa = clamp(pixelSpan * 0.42, 0.045, 0.57);
  float red = opticalBand(phase + (aLeft - dye.a) * 71.0 + 0.39, aa);
  float green = opticalBand(phase, aa);
  float blue = opticalBand(phase + (aRight - dye.a) * 71.0 - 0.39, aa);
  float white = min(red, min(green, blue));
  vec3 bands = vec3(white) + (red - white) * vec3(1.0, 0.01, 0.10)
             + (green - white) * vec3(0.0, 0.90, 0.94) + (blue - white) * vec3(0.067, 0.13, 1.0);
  float trough = 1.0 - max(red, max(green, blue));
  float stars = dewPoints(gl_FragCoord.xy / uPixelRatio, 7.2, 0.79, uTime) * trough * 0.36;
  float detail = 1.0 - smoothstep(1.05, 2.6, pixelSpan);
  return mix(vec3(0.30, 0.27, 0.40), bands * 1.05 + vec3(0.54, 0.74, 1.0) * stars,
             detail) * occupied;
}

vec3 sanctumWake(vec2 p, vec4 dye) {
  float density = clamp(dye.a, 0.0, 4.0);
  if (uFluidMode == 5) {
    float phase = length(p) * 106.0 - uTime * 0.65 + density * 3.2;
    float span = fwidth(phase);
    float ripple = smoothstep(0.66 - min(span * 0.35, 0.46), 0.93, cos(phase))
                 * (1.0 - smoothstep(1.0, 2.8, span));
    float wet = (1.0 - smoothstep(0.26, 0.71, length(p))) * (0.14 + 0.86 * smoothstep(0.005, 0.18, density));
    float rose = clamp(dye.b * 3.0 - dye.g * 0.68, 0.0, 1.0);
    return vec3(0.013, 0.024, 0.033) * wet
         + vec3(0.29, 0.13, 0.042) * ripple * wet
         + vec3(0.26, 0.104, 0.021) * dye.g + vec3(0.69, 0.009, 0.075) * rose;
  }
  float phase = density * 46.0 + 1.1 * sin(p.x * 23.0 + p.y * 16.0 - uTime * 1.3);
  float span = fwidth(phase);
  float contour = smoothstep(0.73 - min(span * 0.35, 0.48), 0.98, cos(phase))
                * (1.0 - smoothstep(0.9, 2.4, span));
  float haze = smoothstep(0.018, 0.45, density);
  float heat = clamp(dye.g / max(density, 0.001), 0.0, 1.0);
  vec3 core = mix(vec3(0.86, 0.11, 0.025), vec3(1.18, 0.56, 0.065), heat);
  return dye.rgb * vec3(0.45, 0.20, 0.24) + core * haze * (0.15 + 0.60 * contour);
}

vec2 rot2Bg(vec2 v, float a) {
  float c = cos(a), s = sin(a);
  return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
}

// =========================================================================
// TATSUYAM DICHROIC HOPPER-CRYSTAL CUBE & RAMIN COLOR BRAID ENGINE (60fps WebGL2)
//   26 = Dichroic Hopper-Crystal Cube (3D raymarched beveled stepped glass cube)
//   27 = Dichroic Stepped Prism Yantra Vault (interlocked crystal terraces)
//   28 = Color Braid Simplicity -> Complexity Ring (pure cream-white -> CMY/RGB braid)
//   29 = Color Braid Multi-Ring Warp Cathedral
// =========================================================================
float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

// Beveled stepped hopper-crystal cube with concentric terraced cavities carved on all 6 faces
float sdDichroicCube(vec3 p, float kind) {
  float outer = sdRoundBox(p, vec3(0.68), 0.045);
  vec3 a = abs(p);
  // Carve 5 nested stepped square terraces into all 3 cardinal axis pairs (6 faces)
  float cav = -1e5;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float w = 0.56 - fi * 0.095;
    float depth = 0.74 - fi * 0.105;
    float cx = max(max(a.y, a.z) - w, depth - a.x);
    float cy = max(max(a.x, a.z) - w, depth - a.y);
    float cz = max(max(a.x, a.y) - w, depth - a.z);
    cav = max(cav, -min(cx, min(cy, cz)));
  }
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
  const vec2 e = vec2(0.0022, -0.0022);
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
  // Gentle 3D isometric tumbling rotation just like TatsuyaM's glossy crystal block
  vec3 ro = vec3(0.0, 0.0, 2.55);
  vec3 rd = normalize(vec3(p * 0.82, -1.65));
  float ax = 0.615 + sin(t * 0.48) * 0.32;
  float ay = t * 0.56 + 0.785;
  float az = sin(t * 0.32) * 0.24;

  float dist = 0.0;
  bool hit = false;
  vec3 hp = ro;
  for (int i = 0; i < 52; i++) {
    vec3 q = ro + rd * dist;
    q.xy = rot2Bg(q.xy, az);
    q.xz = rot2Bg(q.xz, ay);
    q.yz = rot2Bg(q.yz, ax);
    float d = sdDichroicCube(q, kind);
    if (d < 0.0025) {
      hit = true;
      hp = q;
      break;
    }
    dist += d * 0.88;
    if (dist > 5.2) break;
  }

  vec3 col = vec3(0.003, 0.003, 0.004);
  if (hit) {
    vec3 n = calcDichroicNormal(hp, kind);
    // Transform view ray into cube local space for crisp lighting
    vec3 vLocal = -rd;
    vLocal.xy = rot2Bg(vLocal.xy, az);
    vLocal.xz = rot2Bg(vLocal.xz, ay);
    vLocal.yz = rot2Bg(vLocal.yz, ax);
    vLocal = normalize(vLocal);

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

vec3 evalSingleHorizon(
  float mode, float gain, vec2 p, vec2 bgP, float bgR, float bgTh,
  vec2 uv, vec2 bgUv, vec2 screenPx, vec3 rain, float rOrig,
  float strokeEnergy, float fluidMask, bool paper
) {
  if (gain <= 0.001 || mode <= 0.5) return vec3(0.0);
  vec3 horizon = vec3(0.0);
  if (mode < 1.5) {
    horizon = evalNakshatraHorizon(bgP, bgR, bgTh, uTime) * gain * (paper ? 0.45 : 1.0);
  } else if (mode < 2.5) {
    horizon = evalTempelHorizon(bgP, bgR, bgTh, uTime) * gain * (paper ? 0.45 : 1.0);
  } else if (mode < 4.5) {
    vec2 hp = mix(p, bgP, 0.12);
    horizon = mode < 3.5 ? evalBardoHorizon(hp, uTime, paper) : evalHimalayaHorizon(hp, uTime, paper);
    float periph = smoothstep(0.32, 0.68, rOrig);
    float behind = mix(1.0, 0.22, smoothstep(0.08, 0.9, strokeEnergy));
    horizon *= periph * behind * min(gain, 1.25);
  } else if (mode < 5.5) {
    float haze = exp(-2.4 * uv.y) * (0.42 + 0.58 * paperNoise(screenPx * 0.014));
    vec3 nightSky = vec3(0.0012, 0.0018, 0.0055) + vec3(0.003, 0.010, 0.020) * haze
                  + rain * (0.66 + 0.34 * uv.y)
                  + vec3(0.92, 0.80, 0.54) * dewPoints(screenPx, 11.2, 0.88, uTime) * 0.42 * smoothstep(0.12, 0.65, uv.y);
    float gMul = gain * mix(0.36, 1.0, fluidMask);
    horizon = paper ? luma(nightSky) * vec3(0.47, 0.69, 0.92) * gMul : nightSky * gMul;
  } else if (mode < 6.5) {
    horizon = evalHexapoolHorizon() * gain * fluidMask;
  } else if (mode < 8.5) {
    vec2 hUv = mix(uv, bgUv, 0.24);
    vec2 hp = mix(p, bgP, 0.24);
    horizon = mode < 7.5 ? dhyanalingaHorizon(hUv, hp) : bhairaviHorizon(hUv, hp);
    horizon *= min(gain, 1.25) * fluidMask;
    if (paper) horizon = min(luma(horizon), 0.32) * vec3(0.53, 0.81, 1.08);
  } else if (mode < 9.5) {
    vec2 hp = mix(p, bgP, 0.18);
    horizon = cobaltTranceHorizon(hp, uTime) * min(gain, 1.25) * mix(0.28, 1.0, fluidMask);
    if (paper) horizon = min(luma(horizon), 0.36) * vec3(0.22, 0.45, 0.95);
  } else if (mode < 10.5) {
    vec2 hp = mix(p, bgP, 0.22);
    horizon = cathedralGlassHorizon(hp, uTime, strokeEnergy) * min(gain, 1.25) * mix(0.32, 1.0, fluidMask);
    if (paper) horizon = min(luma(horizon), 0.34) * vec3(0.30, 0.56, 0.88);
  } else if (mode < 13.5) {
    vec2 hp = mix(p, bgP, 0.24);
    float tunnelKind = mode < 11.5 ? 0.0 : (mode < 12.5 ? 1.0 : 2.0);
    horizon = visioneerTunnelHorizon(hp, uTime, tunnelKind, strokeEnergy) * min(gain, 1.25) * mix(0.36, 1.0, fluidMask);
    if (paper) horizon = min(luma(horizon), 0.36) * vec3(0.36, 0.52, 0.92);
  } else if (mode < 19.5) {
    vec2 hp = mix(p, bgP, 0.20);
    float hexKind = clamp(floor(mode - 14.0 + 0.5), 0.0, 5.0);
    horizon = hexeosisNeonTunnel(hp, uTime, hexKind, strokeEnergy) * min(gain, 1.25) * mix(0.42, 1.0, fluidMask);
    if (paper) horizon = min(luma(horizon), 0.36) * vec3(0.28, 0.44, 0.88);
  } else if (mode < 25.5) {
    vec2 hp = mix(p, bgP, 0.22);
    float pxlKind = clamp(floor(mode - 20.0 + 0.5), 0.0, 5.0);
    horizon = pxlpshrHorizon(hp, uv, uTime, pxlKind, strokeEnergy) * min(gain, 1.25) * mix(0.44, 1.0, fluidMask);
    if (paper) horizon = min(luma(horizon), 0.36) * vec3(0.28, 0.44, 0.88);
  } else if (mode < 27.5) {
    vec2 hp = mix(p, bgP, 0.16);
    float dicKind = mode < 26.5 ? 0.0 : 1.0;
    horizon = dichroicCrystalHorizon(hp, uTime, dicKind, strokeEnergy) * min(gain, 1.25) * mix(0.48, 1.0, fluidMask);
  } else {
    vec2 hp = mix(p, bgP, 0.12);
    float brKind = mode < 28.5 ? 0.0 : 1.0;
    horizon = colorBraidHorizon(hp, uTime, brKind, strokeEnergy) * min(gain, 1.25) * mix(0.55, 1.0, fluidMask);
  }
  return horizon;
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
  vec2 rasterUv = vUv;
  if (uFluidMode != 0) {
    if (uFluidRefract > 0.0) {
      vec2 uvPerShortEdge = min(uRes.x, uRes.y) / uRes;
      // Smooth 5-tap laminar fluid velocity kernel so fluid currents gracefully bend & ripple
      // the geometry lines into coherent liquid-light curves instead of shattering them into static.
      vec2 dUv = vec2(0.011, 0.011) * uvPerShortEdge;
      vec2 vel = fluidVelocity(vUv) * 0.36
               + (fluidVelocity(clamp(vUv + vec2(dUv.x, 0.0), 0.001, 0.999))
                + fluidVelocity(clamp(vUv - vec2(dUv.x, 0.0), 0.001, 0.999))
                + fluidVelocity(clamp(vUv + vec2(0.0, dUv.y), 0.001, 0.999))
                + fluidVelocity(clamp(vUv - vec2(0.0, dUv.y), 0.001, 0.999))) * 0.16;
      refraction = clamp(vel * uFluidRefract * 0.048, -0.12, 0.12) * uvPerShortEdge;
      backgroundUv = clamp(vUv + refraction, 0.0, 1.0);
      backgroundP = (backgroundUv - 0.5) * aspect * 2.0;
      backgroundR = length(backgroundP);
    }
    if (uFluidMode == 3) {
      // Start with at least two device pixels per dye sample, even at zero line grain.
      rasterUv = clamp(rasterPoint(gl_FragCoord.xy, max(2.0, rasterBlock())) / uRes, 0.0, 1.0);
    }
    dye = fluidDye(rasterUv);
  }

  // Keep sacred geometry razor-sharp and undistorted (only ultra-subtle 2% liquid breath),
  // while Fluid Dynamics refracts the background and flows vividly around & along the crisp lines!
  float lensRing = 0.0;
  float geomWarpMix = uFluidMode != 0 ? clamp(0.03 * min(uFluidRefract, 1.0), 0.0, 0.04) : 0.0;
  vec2 geomP = mix(p, backgroundP, geomWarpMix);
  vec2 q = warpCoord(geomP, lensRing);
  vec2 sampleUv = (q / (aspect * 2.0)) + 0.5;
  float inBounds = step(0.0, sampleUv.x) * step(sampleUv.x, 1.0) * step(0.0, sampleUv.y) * step(sampleUv.y, 1.0);

  // Optional prism dispersion with a radial Cauchy offset per color channel.
  vec4 acc;
  vec3 dispBoost = vec3(1.0);
  if (uDispersion > 0.001) {
    vec2 radDir = (rOrig > 1e-4 ? p / rOrig : vec2(1.0, 0.0)) / aspect;
    float dOff = uDispersion * 0.024 * (0.35 + 0.65 * clamp(rOrig, 0.0, 1.4));
    vec4 accR = texture(uAccum, clamp(sampleUv + radDir * dOff, 0.001, 0.999));
    vec4 accG = texture(uAccum, clamp(sampleUv, 0.001, 0.999));
    vec4 accB = texture(uAccum, clamp(sampleUv - radDir * dOff, 0.001, 0.999));
    acc = (accR + accG + accB) * (1.0 / 3.0) * uInvHdr * uExposure * inBounds;
    // Dramatic full-spectrum prismatic RGB separation on every displaced edge.
    float eR = (accR.r + accR.g + accR.b + accR.a) * uInvHdr * uExposure;
    float eG = (accG.r + accG.g + accG.b + accG.a) * uInvHdr * uExposure;
    float eB = (accB.r + accB.g + accB.b + accB.a) * uInvHdr * uExposure;
    float denom = max((eR + eG + eB) * 0.33 + 0.04, 0.04);
    dispBoost = clamp(vec3(eR / denom * 1.45, eG / denom * 1.05, eB / denom * 1.55), vec3(0.18), vec3(2.8));
  } else {
    acc = texture(uAccum, clamp(sampleUv, 0.001, 0.999)) * uInvHdr * uExposure * inBounds;
  }

  float EA = max(acc.r, 0.0);
  float EB = max(acc.g, 0.0);
  float ES = max(acc.b, 0.0);
  float EP = max(acc.a, 0.0); // Independent fourth channel for peripheral geometry.

  float r = length(q);
  bool neuralActive = uNeuralAmt > 0.002;
  bool iridescenceActive = uIridescence > 0.001;
  bool metalActive = uMetalMode != 0 && uMetalAmt > 0.002;
  bool thangkaActive = uThangkaReveal > 0.001 && uThangkaStrength > 0.001;
  // Most of the frame holds no line light at all. There the neural field only matters when the
  // metal plate or the thangka reads it, and every channel colour below is exactly zero.
  bool lit = EA + EB + ES + EP > 0.0;
  bool fieldActive = neuralActive && (lit || (metalActive && uMetalMode < 6) || thangkaActive);
  float theta = fieldActive || iridescenceActive ? hexAngle(q) : 0.0;

  // Intersection energy between A and B, or between A and the periphery when B is empty.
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

  // SIREN contours with derivative-based antialiasing.
  float isoEnergy = 0.0;
  if (neuralActive) {
    float isoField = 9.5 * r + 0.75 * nn.y + 0.18 * cos(uSymOrder * theta);
    float isoWave = abs(sin(isoField));
    float fw = max(fwidth(isoField), 0.002);
    float isoLine = 1.0 - smoothstep(0.0, fw * 1.85, isoWave);
    float isoMask = smoothstep(0.015, 0.24, crossE * 1.8 + ES * 0.95 + sumE * 0.34) * uNeuralAmt;
    isoEnergy = isoLine * isoMask * 1.65;
  }

  // Cymatic standing-wave resonance (Chladni nodal lines).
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

  // Radiance per channel, including intersections and cymatics.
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

    // Combine linear radiance with crisp incandescent line clarity & HDR headroom for bloom.
    vec3 screenMix = 1.0 - (1.0 - cA) * (1.0 - cB) * (1.0 - cS) * (1.0 - cP) * (1.0 - cX);
    float hotCore = max(0.0, (crossFire + ES * 0.50 + EA * 0.14 + EB * 0.14 + cymaticEnergy) - 1.25);
    float clarityGain = 1.0 + clamp((uLineWidth - 1.0) * 0.08, 0.0, 0.36);
    float spine = smoothstep(0.32, 1.65, sumE + ES) * 0.18 * clamp(uExposure, 0.8, 2.2);
    geomLin = (screenMix + uColCross * (hotCore * 0.22 + spine)) * clarityGain;

    // Thin-film iridescence and prism dispersion.
    if (uDispersion > 0.001) {
      geomLin *= mix(vec3(1.0), dispBoost, clamp(uDispersion, 0.0, 1.0));
    }
    if (iridescenceActive) {
      float thick = r * 1.65 + 0.28 * sin(uTime * 0.45 + theta * 2.0);
      vec3 film = thinFilmSpectrum(thick, sumE + ES);
      vec3 vividFilm = pow(max(film, vec3(0.02)), vec3(0.85)) * 1.85;
      geomLin = mix(geomLin, geomLin * vividFilm + film * luma(geomLin) * 0.55, uIridescence * 0.96);
    }
  }

  // Accretion glow around the Einstein ring.
  if (lensRing > 0.001) {
    float ringEnergy = 0.28 + 0.85 * clamp(sumE + ES, 0.0, 1.5);
    geomLin += mix(uColCross, vec3(0.68, 0.86, 1.0), 0.32) * lensRing * ringEnergy * 1.35;
  }

  // Liquid-gold caustics.
  if (uCausticsAmt > 0.001) {
    float cMask = (1.0 - smoothstep(0.15, 1.6, r)) * (0.24 + 0.76 * clamp(sumE + ES + 0.15, 0.0, 1.2));
    if (cMask > 0.0) {
      vec3 caustCol = mix(uColA * 1.15, vec3(1.0, 0.82, 0.36), 0.65);
      geomLin += caustCol * evalCaustics(q, uTime) * cMask * uCausticsAmt * 0.58;
    }
  }

  // Soft pulse at the bindu.
  float bindu = exp(-rOrig * rOrig * 180.0) * uBinduGlow * 1.15 + exp(-rOrig * rOrig * 24.0) * uBinduGlow * 0.22;
  float strokeEnergy = sumE + ES;
  float metalAmt = 0.0;
  vec3 metalLin = vec3(0.0);
  bool horizonActive = uHorizonGain > 0.001 && uHorizonMode > 0.5;
  bool prevHorizonActive = uHorizonMorph < 0.995 && uHorizonGainPrev > 0.001 && uHorizonModePrev > 0.5;
  bool anyHorizonActive = horizonActive || prevHorizonActive;
  bool gardenHorizon = (horizonActive && uHorizonMode >= 4.5 && uHorizonMode < 5.5)
                    || (prevHorizonActive && uHorizonModePrev >= 4.5 && uHorizonModePrev < 5.5);
  bool nativeRain = gardenHorizon || uLineStyle == 7;
  float backgroundTheta = (metalActive && uMetalMode < 7) || anyHorizonActive
    ? hexAngle(backgroundP) : 0.0;
  if (metalActive) {
    metalAmt = uMetalAmt;
    metalLin = evalMetallicBackground(backgroundP, backgroundR, backgroundTheta, sampleUv, nn, strokeEnergy);
  }
  // metalDelta is the plate's share of lin and bareGain every later multiplication of lin, so
  // lin - metalDelta * bareGain is the frame as it would look with the metal switched off.
  vec3 metalDelta;
  vec3 bareGain = vec3(1.0);
  vec3 baseBg = blendMetalBackground(uBaseCol, metalLin, metalAmt, metalDelta);
  if (uMetalMode == 6 && metalActive) {
    baseBg = metalLin * metalAmt;
    metalDelta = baseBg;
  } else if ((uFluidMode == 3 || uFluidMode == 4) && !metalActive) {
    baseBg = vec3(0.0);
  }
  vec3 lin = baseBg + (1.0 - baseBg) * geomLin + uColCross * bindu;
  metalDelta *= 1.0 - geomLin;
  vec3 metal = vec3(0.0);
  if (uFluidMode == 2 && dye.a > 0.002) metal = goldReflection(vUv, dye.a * 1.85);
  // Extract analog marbled/Suminagashi iso-contour ridges from the fluid wake so trails
  // read as crisp geometric filigree echoing the center rather than amorphous fog.
  float fluidFiligree = 0.0;
  if ((uFluidMode == 1 || uFluidMode == 2) && dye.a > 0.008) {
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
  vec4 raster = uLineStyle == 8 && inBounds > 0.0 ? max(readRasterAccum(sampleUv), 0.0) : vec4(0.0);
  float maskEnergy = max(strokeEnergy, dot(raster, vec4(1.0)));
  float fluidMask = mix(1.0, 0.03, smoothstep(0.015, 0.28, maskEnergy));
  if (uLineStyle != 0) {
    vec2 materialPx = backgroundUv * uRes / uPixelRatio;
    vec3 inkOpticalDepth = uFluidMode >= 5 ? vec3(0.0) : min(
      vec3(1.24, 1.15, 1.05) * (dye.a * 0.48 + luma(dye.rgb) * 0.34 + fluidFiligree * 0.72) * uFluidStrength * fluidMask,
      vec3(0.92)
    );
    // Gold reflections let more washi show through.
    inkOpticalDepth *= 1.0 - clamp(metal * 0.52, 0.0, 0.65);
    lin = drawMaterial(materialPx, sampleUv, backgroundR, acc, raster, inBounds, strokeEnergy, crossE,
                       bindu, geomLin, inkOpticalDepth, metalLin, metalAmt, metalDelta);
  }

  // Uniform branches skip the sanctuary shading in worlds that leave these controls off.
  if (uDhyanaAmt > 0.001 || uBhairaviAmt > 0.001) {
    float dhyana = uDhyanaAmt > 0.001 ? uDhyanaAmt : 0.0;
    float bhairavi = uBhairaviAmt > 0.001 ? uBhairaviAmt : 0.0;
    dhyana *= 0.32 + 0.68 * dhyana;
    bhairavi *= 0.32 + 0.68 * bhairavi;
    vec3 atmosphere = vec3(0.0);
    if (dhyana > 0.0) atmosphere += dhyanaAtmosphere(backgroundUv, backgroundP) * dhyana;
    if (bhairavi > 0.0) atmosphere += bhairaviAtmosphere(backgroundUv, backgroundP, strokeEnergy) * bhairavi;
    if (uLineStyle == 1) {
      lin *= exp(-clamp(luma(atmosphere), 0.0, 0.33) * vec3(0.47, 0.87, 1.09) * fluidMask);
    } else {
      float weight = 1.0 - (1.0 - dhyana) * (1.0 - bhairavi);
      float transmission = 1.0 - 0.64 * weight * fluidMask;
      lin = lin * transmission + atmosphere * fluidMask * (weight / (dhyana + bhairavi));
      bareGain *= transmission;
    }
  }

  vec2 screenPx = gl_FragCoord.xy / uPixelRatio;
  vec3 rain = nativeRain ? starlightRain(screenPx, uTime) : vec3(0.0);
  vec4 garden = vec4(0.0);
  vec3 floraLight = mix(uColA * 0.72 + uColB * 0.42 + uColCross * 0.22,
                        vec3(1.0, 0.52, 0.28), clamp(uBhairaviAmt * 0.65, 0.0, 0.65));
  floraLight = mix(floraLight, vec3(0.96, 0.78, 0.48), clamp(uDhyanaAmt * 0.55, 0.0, 0.55));
  // Procedural horizons with true non-linear fluid-vortex & fractal-wavefront metamorphosis!
  if (anyHorizonActive) {
    bool paper = uLineStyle == 1;
    vec3 horizon;
    if (uHorizonMorph < 0.995 && (prevHorizonActive || (horizonActive && abs(uHorizonMode - uHorizonModePrev) > 0.25))) {
      float m = clamp(uHorizonMorph, 0.0, 1.0);
      float bell = sin(m * 3.14159265);
      // Domain-warped organic fractal flow & spiral vortex so worlds physically melt into each other
      float fN1 = paperNoise(p * 2.6 + vec2(uTime * 0.14, -uTime * 0.11));
      float fN2 = paperNoise(p * 5.8 - vec2(uTime * 0.19, uTime * 0.15) + fN1 * 1.85);
      vec2 curl = vec2(fN2 - 0.5, fN1 - 0.5) * 0.30 * bell;
      float swirlPrev = (0.78 * m + 0.38 * bell) * (0.45 + 0.55 * fN1);
      float swirlCurr = -(0.78 * (1.0 - m) + 0.38 * bell) * (0.45 + 0.55 * fN2);

      vec2 pPrev = rot2Bg(p, swirlPrev) + curl * m;
      vec2 bgPPrev = rot2Bg(backgroundP, swirlPrev) + curl * m;
      vec2 uvPrev = clamp(vUv + curl * 0.35 * m, vec2(0.001), vec2(0.999));
      vec2 bgUvPrev = clamp(backgroundUv + curl * 0.35 * m, vec2(0.001), vec2(0.999));

      vec2 pCurr = rot2Bg(p, swirlCurr) - curl * (1.0 - m);
      vec2 bgPCurr = rot2Bg(backgroundP, swirlCurr) - curl * (1.0 - m);
      vec2 uvCurr = clamp(vUv - curl * 0.35 * (1.0 - m), vec2(0.001), vec2(0.999));
      vec2 bgUvCurr = clamp(backgroundUv - curl * 0.35 * (1.0 - m), vec2(0.001), vec2(0.999));

      vec3 hPrev = evalSingleHorizon(
        uHorizonModePrev, uHorizonGainPrev, pPrev, bgPPrev, length(bgPPrev), backgroundTheta + swirlPrev,
        uvPrev, bgUvPrev, screenPx, rain, rOrig, strokeEnergy, fluidMask, paper
      );
      vec3 hCurr = evalSingleHorizon(
        uHorizonMode, uHorizonGain, pCurr, bgPCurr, length(bgPCurr), backgroundTheta + swirlCurr,
        uvCurr, bgUvCurr, screenPx, rain, rOrig, strokeEnergy, fluidMask, paper
      );

      // Organic radial + fractal metamorphosis wavefront (NEVER a flat uniform crossfade!)
      float front = clamp(
        rOrig * 0.44 + (fN1 * 0.62 + fN2 * 0.38) * 0.48 + 0.08 * sin(backgroundTheta * 5.0 - uTime * 0.7),
        0.0, 1.0
      );
      float localMix = smoothstep(front - 0.24, front + 0.24, m * 1.44 - 0.22);
      float seam = 4.0 * localMix * (1.0 - localMix) * bell;
      vec3 seamCol = mix(uColCross, vec3(0.32, 0.90, 1.0), fN2) * seam * (0.28 + 0.36 * fN1) * fluidMask;
      horizon = mix(hPrev, hCurr, localMix) + (paper ? vec3(0.0) : seamCol);
    } else {
      horizon = evalSingleHorizon(
        uHorizonMode, uHorizonGain, p, backgroundP, backgroundR, backgroundTheta,
        vUv, backgroundUv, screenPx, rain, rOrig, strokeEnergy, fluidMask, paper
      );
    }
    if (paper) {
      lin *= exp(-horizon);
    } else {
      lin += horizon;
    }
  }
  // Universal standalone Neon x Hexeosis Kinetic Tunnel element (works on EVERY main form!)
  if (uHexTunnelAmt > 0.001) {
    vec2 hp = mix(p, backgroundP, 0.20);
    vec3 ht = hexeosisNeonTunnel(hp, uTime, uHexTunnelKind, strokeEnergy) * uHexTunnelAmt * mix(0.46, 1.0, fluidMask);
    if (uLineStyle == 1) {
      lin *= exp(-min(luma(ht), 0.40) * vec3(0.32, 0.46, 0.86));
    } else {
      lin += ht;
    }
  }
  if (uLineStyle == 7) lin += rain * (gardenHorizon ? 0.14 : 0.65) * fluidMask;

  if ((uFluidMode == 1 || uFluidMode == 2) && uLineStyle != 1) {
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
  } else if (uLineStyle != 1 && (uFluidMode == 3 || uFluidMode == 4)) {
    float shortEdge = min(uRes.x, uRes.y);
    vec2 fluidP = (rasterUv - 0.5) * uRes / shortEdge;
    vec3 wake = uFluidMode == 3 ? hexapoolWake(fluidP, dye) : chromaWake(vUv, fluidP, dye);
    float strength = clamp(uFluidStrength * 1.35, 0.0, 1.20);
    lin += wake * strength * fluidMask;
  } else if (uFluidMode >= 5) {
    vec2 fluidP = (backgroundUv - 0.5) * uRes / min(uRes.x, uRes.y);
    vec3 wake = sanctumWake(fluidP, dye) * min(uFluidStrength, 1.25) * fluidMask;
    if (uLineStyle == 1) {
      lin *= exp(-min(luma(wake), 0.32) * vec3(0.57, 0.91, 1.13));
    } else {
      lin += wake;
    }
  }

  // Piet's painting and its 16-bit growth map.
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

  // Animated thangka with stable Sobel contours.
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

  if (uFloraAmt > 0.001) {
    float strokeQuiet = 1.0 - smoothstep(0.02, 0.42, maskEnergy);
    float amount = uFloraAmt * mix(0.22, 1.0, strokeQuiet);
    vec4 floraSample = gardenHorizon ? garden : hyperFlora(vUv, screenPx, uTime, floraLight);
    float horizonRemain = gardenHorizon ? (1.0 - clamp(uHorizonGain, 0.0, 1.0)) : 1.0;
    vec3 flowers = floraSample.rgb * horizonRemain;
    float flowerAlpha = floraSample.a * horizonRemain;
    float frameRadius = length((vUv - 0.5) * uRes / min(uRes.x, uRes.y));
    float skyPeriphery = mix(0.22, 1.0, smoothstep(0.18, 0.46, frameRadius));
    vec3 showers = (nativeRain ? rain * 0.25 : starlightRain(screenPx, uTime) * 0.72) * skyPeriphery;
    vec4 glint = floraSpark(screenPx, uTime);
    // Concentrate optical diamond diffraction crosses right on the real botanicals & upper starlight sky.
    float glintMask = max(floraSample.a * 1.15, skyPeriphery * 0.42);
    glint *= glintMask;
    if (uLineStyle == 1) {
      float flowerMix = clamp(flowerAlpha * amount * 0.58, 0.0, 0.65);
      vec3 botanicalPigment = mix(vec3(0.18, 0.14, 0.13), pow(max(flowers, vec3(0.0)), vec3(0.55)), 0.72);
      lin = mix(lin, botanicalPigment, flowerMix);
      float stain = amount * min(luma(showers) * 0.85, 0.20);
      float leaf = amount * min(max(glint.r, max(glint.g, glint.b)), 0.52);
      float glintCore = amount * glint.a * 0.72;
      lin = mix(lin, vec3(0.30, 0.22, 0.14), stain);
      lin = mix(lin, vec3(0.92, 0.76, 0.48), leaf);
      lin = mix(lin, vec3(1.0, 0.985, 0.92), glintCore);
      bareGain *= (1.0 - flowerMix) * (1.0 - stain) * (1.0 - leaf) * (1.0 - glintCore);
    } else {
      // Physical chiaroscuro occlusion preserves deep emerald leaves & velvet petals over bright horizons,
      // while central bright yantra lines stay luminous and crisp.
      float occ = clamp(flowerAlpha * uFloraAmt * mix(0.20, 0.86, strokeQuiet), 0.0, 0.86);
      lin = lin * (1.0 - occ * 0.82) + flowers * clamp(uFloraAmt * mix(0.45, 1.0, strokeQuiet), 0.0, 1.25)
          + (showers + glint.rgb * 0.68) * amount;
      bareGain *= 1.0 - occ * 0.58;
    }
  }

  // Soft radial vignette.
  if (uLineStyle != 1) {
    float vig = 1.0 - smoothstep(0.74, 1.66, backgroundR) * 0.40;
    lin *= vig;
    bareGain *= vig;
  }

  // Crisp contrasting centerpiece halo + fine hairline contrasting rim around every geometry stroke!
  // Uses tight 1.3px dilation on high-energy stroke cores only (never catching outer Gaussian haze),
  // giving every sacred geometry line a razor-sharp dark obsidian contrast border + subtle jewel rim
  // so geometries ALWAYS stand out as the unmistakable centerpiece even over intense Fluid Dynamics.
  if (inBounds > 0.5) {
    vec2 rimStep = vec2(1.35 * uPixelRatio) / max(uRes, vec2(1.0));
    float d1 = dot(max(texture(uAccum, clamp(sampleUv + vec2( rimStep.x,  rimStep.y), 0.001, 0.999)), 0.0), vec4(1.0));
    float d2 = dot(max(texture(uAccum, clamp(sampleUv + vec2(-rimStep.x,  rimStep.y), 0.001, 0.999)), 0.0), vec4(1.0));
    float d3 = dot(max(texture(uAccum, clamp(sampleUv + vec2( rimStep.x, -rimStep.y), 0.001, 0.999)), 0.0), vec4(1.0));
    float d4 = dot(max(texture(uAccum, clamp(sampleUv + vec2(-rimStep.x, -rimStep.y), 0.001, 0.999)), 0.0), vec4(1.0));
    float dilatedE = max(max(d1, d2), max(d3, d4)) * uInvHdr * uExposure;
    // Tight core-hugging border mask: high threshold eliminates foggy halos around strokes!
    float outerEdge = smoothstep(0.26, 0.68, dilatedE);
    float innerCore = smoothstep(0.32, 0.78, maskEnergy);
    float rimBorder = clamp(outerEdge * (1.0 - innerCore), 0.0, 1.0);

    // Stronger centerpiece protection whenever Fluid Dynamics, Tunnels, Horizons, or Thangkas compete
    float bgCompete = clamp(
      (uFluidMode != 0 ? 0.62 * clamp(uFluidStrength, 0.25, 1.2) : 0.0)
      + (uHexTunnelAmt > 0.01 ? 0.48 * uHexTunnelAmt : 0.0)
      + (anyHorizonActive ? 0.36 : 0.0)
      + (thangkaActive ? 0.34 : 0.0),
      0.24, 1.0
    );

    if (uLineStyle == 1) {
      // Crisp warm-washi highlight moat around black ink lines
      vec3 paperRim = materialLinear(vec3(246.0, 238.0, 222.0) / 255.0);
      lin = mix(lin, paperRim, rimBorder * 0.56 * bgCompete);
    } else {
      // 1. Razor-sharp obsidian ink moat directly hugging the stroke flank separates geometry from fluid/bg
      float moat = rimBorder * (0.70 + 0.24 * bgCompete);
      lin *= (1.0 - moat);
      bareGain *= (1.0 - moat);

      // 2. Refined hairline complementary contrasting rim (cloisonne edge glint, never muddy!)
      vec3 avgLine = max(uColA * 0.65 + uColB * 0.35, vec3(0.02));
      float warmLine = avgLine.r - avgLine.b;
      vec3 contrastTint = warmLine > 0.06
        ? vec3(0.08, 0.58, 0.96)   // crisp electric cyan-sapphire hairline against warm gold/crimson lines
        : vec3(1.00, 0.66, 0.18);  // crisp solar gold hairline against cool cyan/cobalt lines
      float hairline = smoothstep(0.38, 0.78, rimBorder) * (1.0 - smoothstep(0.18, 0.52, maskEnergy));
      lin += contrastTint * hairline * (0.18 + 0.22 * bgCompete);

      // 3. Re-assert pure luminous geometry centerpiece on top so lines pop like jewelry over fluid!
      float coreBoost = innerCore * (0.22 + 0.30 * bgCompete);
      lin += geomLin * coreBoost;
    }
  }

  // Quiet area behind the logo.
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
// 3. P7 phosphor ping-pong shader for temporal light trails.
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
    vec2 size = vec2(textureSize(uScene, 0));
    histUv = clamp(vUv - vel * uFluidAdvect * (min(size.x, size.y) / size), 0.001, 0.999);
  }
  vec3 prev = texture(uPrevHist, histUv).rgb * uDecay;
  // P7 phosphor decays faster in cool blue than in warm yellow-green.
  if (uPhosphorP7 > 0.5) {
    prev *= vec3(0.985, 1.0, 0.84);
    float lum = dot(prev, vec3(0.2126, 0.7152, 0.0722));
    prev = mix(prev, vec3(0.62, 0.96, 0.24) * lum, 0.06);
  }
  vec3 cur = texture(uScene, vUv).rgb;
  // Use max() to preserve moving trails without building up static strokes.
  vec3 nextH = min(max(prev, cur), vec3(4.0));
  fragColor = vec4(nextH, 1.0);
}`;

// =========================================================================
// 4. Multi-pass HDR bloom with bright extraction and a separable nine-tap Gaussian.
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
// 5. Final scene, phosphor, bloom, tone mapping, and dithering.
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
uniform int uDisplayMode;
out vec4 fragColor;

// AgX-inspired tone mapping preserves saturated hues and rolls bright cores towards white gold.
vec3 agxTonemap(vec3 col) {
  // The inset matrix limits primary hue shifts at high luminance.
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
  // Smooth filmic curve with soft clipping.
  vec3 mapped = x / (1.0 + x * 0.34);
  vec3 outC = max(agxOut * mapped, vec3(0.0));
  // Extreme highlights desaturate towards white gold.
  float peak = max(outC.r, max(outC.g, outC.b));
  float roll = smoothstep(1.15, 2.4, peak);
  return mix(outC, vec3(dot(outC, vec3(0.28, 0.56, 0.16))), roll * 0.16);
}

void main() {
  vec3 scene = texture(uScene, vUv).rgb;
  vec3 lin = scene;

  // Add only the afterglow tail to the current frame.
  if (uPhosphorAmt > 0.001) {
    vec3 hist = texture(uHist, vUv).rgb;
    vec3 trail = max(hist - scene, vec3(0.0));
    if (uPhosphorP7 > 0.5) {
      float lum = dot(trail, vec3(0.2126, 0.7152, 0.0722));
      trail = mix(trail, vec3(0.68, 0.98, 0.28) * lum * 1.15, 0.55);
    }
    lin += trail * uPhosphorAmt * 1.12;
  }

  // HDR bloom at half and quarter resolution.
  if (uBloomAmt > 0.001) {
    vec3 bH = texture(uBloomHalf, vUv).rgb;
    vec3 bQ = texture(uBloomQuarter, vUv).rgb;
    float edgeLight = uDisplayMode != 0 ? smoothstep(0.0, 0.09, max(scene.r, max(scene.g, scene.b))) : 1.0;
    lin += (bH * 0.48 + bQ * 0.36) * uBloomAmt * edgeLight;
  }

  if (uDisplayMode == 0) {
    lin = agxTonemap(lin);
  } else if (uDisplayMode == 2) {
    float peak = max(lin.r, max(lin.g, lin.b));
    if (peak > 0.84) {
      float excess = peak - 0.84;
      lin *= (0.84 + 0.16 * excess / (0.16 + excess)) / peak;
    }
  }
  lin *= uMasterFade;

  // sRGB conversion and interleaved gradient noise to reduce 8-bit banding.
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
  const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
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

  // Quad and instance buffers with optional 3D depth.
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

  // Default 1x1 placeholder textures.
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
  const floraTex = makeDummyTex(false);
  gl.bindTexture(gl.TEXTURE_2D, floraTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const thangkaEdgeFbo = gl.createFramebuffer();

  let paintAspect = 16 / 9;
  let paintReady = false;
  let thangkaAspect = 16 / 9;
  let thangkaReady = false;
  let floraReady = false;
  let thangkaKey = '';
  let thangkaW = 0, thangkaH = 0;
  let thangkaEdgeW = 0, thangkaEdgeH = 0;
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

  // Fast streaming upload for the continuously morphing Living Pantheon canvas.
  // Allocates once per size change, then uses zero-allocation texSubImage2D.
  function uploadLiveThangka(key, srcCanvas) {
    if (!srcCanvas || contextLost) return;
    const cw = srcCanvas.width || 0;
    const ch = srcCanvas.height || 0;
    if (cw < 4 || ch < 4) return;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, thangkaTex);
    if (thangkaKey === key && thangkaReady && thangkaW === cw && thangkaH === ch) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
      thangkaW = cw;
      thangkaH = ch;
      thangkaAspect = cw / ch;
      thangkaKey = key;
      thangkaReady = true;
    }
    thangkaEdgeDirty = true;
  }

  function uploadFlora(img) {
    if (!img || floraReady) return;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, floraTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    floraReady = true;
  }

  // Expects blending off and emptyVAO bound; leaves framebuffer, viewport and program to the caller.
  function bakeThangkaEdges() {
    thangkaEdgeDirty = false;
    thangkaBaked = false;
    const maxSize = maxTextureSize;
    if (thangkaW < 3 || thangkaH < 3 || thangkaW > maxSize || thangkaH > maxSize) return;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, thangkaEdgeTex);
    if (thangkaEdgeW !== thangkaW || thangkaEdgeH !== thangkaH) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, thangkaW, thangkaH, 0, gl.RED, gl.UNSIGNED_BYTE, null);
      thangkaEdgeW = thangkaW;
      thangkaEdgeH = thangkaH;
    }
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

  // Framebuffer allocation with cleanup and an RGBA8 fallback.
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
    'uFloraTex', 'uHasFloraTex',
    'uRes', 'uPaintCover', 'uThangkaCover', 'uExposure', 'uInvHdr', 'uTime',
    'uSymOrder', 'uNeuralAmt', 'uNeuralSeed', 'uPaintReveal', 'uPaintStrength',
    'uThangkaReveal', 'uThangkaStrength', 'uThangkaEdgeFire', 'uThangkaPeriphery',
    'uHorizonMode', 'uHorizonGain', 'uHorizonModePrev', 'uHorizonGainPrev', 'uHorizonMorph', 'uParallax', 'uRestDisk', 'uRestRadius', 'uBinduGlow',
    'uDhyanaAmt', 'uBhairaviAmt', 'uStutiChakra', 'uHexTunnelAmt', 'uHexTunnelKind',
    'uBaseCol', 'uColA', 'uColB', 'uColS', 'uColP', 'uColCross',
    'uMetalMode', 'uMetalTex', 'uMetalAmt', 'uMetalRough', 'uMetalContrast', 'uMetalSpeed',
    'uMetalSpan', 'uMetalGeomLink', 'uMetalScale', 'uMetalPhase',
    'uVortexAmt', 'uInversionAmt', 'uKaleidoFold', 'uGravityLens', 'uDispersion', 'uIridescence',
    'uCymaticAmt', 'uCymaticMode', 'uCausticsAmt', 'uFloraAmt', 'uFieldWarp',
    'uFluidDye', 'uFluidVel', 'uFluidMode', 'uFluidPacked', 'uFluidStrength', 'uFluidRefract',
    'uLineStyle', 'uLineWidth', 'uLineGrain', 'uLineFlow', 'uPixelRatio',
  ]);
  const uEdge = getU(edgeProg, ['uTex']);
  const uHist = getU(histProg, ['uPrevHist', 'uScene', 'uFluidVel', 'uFluidPacked', 'uFluidAdvect', 'uDecay', 'uPhosphorP7']);
  const uBright = getU(brightProg, ['uScene', 'uThreshold', 'uKnee']);
  const uBlur = getU(blurProg, ['uTex', 'uDir']);
  const uFinal = getU(finalProg, ['uScene', 'uHist', 'uBloomHalf', 'uBloomQuarter', 'uPhosphorAmt', 'uPhosphorP7', 'uBloomAmt', 'uMasterFade', 'uDisplayMode']);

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
    const tierCap = qualityTier === 'maximaal' ? (isMobile ? 1.60 : 1.75)
                  : qualityTier === 'zuinig' ? 1.0
                  : (isMobile ? 1.20 : 1.35);
    const pixelBudget = qualityTier === 'maximaal' ? 3_600_000 : qualityTier === 'zuinig' ? 1_200_000 : 2_073_600;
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
        fluid ??= maakFluidSim(gl, { useFloat, maxTextureSize, restoreState: false });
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
    // The first explicit layer style can select the material for the frame.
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
    const dofPx = activeDof * dofMul * 16.5 * dpr;
    const stylePad = (lines.style === 4 ? 1.45 : lines.style === 1 || lines.style === 6 ? 1.15 : 1.0) * (1.0 + 0.45 * lines.flex);
    const padCap = 36 * dpr * Math.max(1, lines.width * stylePad);
    const rasterPad = lines.style === 8 ? Math.ceil((1 + 2.5 * lines.grain) * dpr) : 0;
    const padBase = Math.max(lines.style === 7 ? 7 * dpr : 0,
      (7.4 - 2.0 * sharpMix) * dpr * Math.max(lines.width, haloWidth) * stylePad + rasterPad);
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
    const fluidPreset = Object.hasOwn(FLUID_PRESETS, fluidMode) ? FLUID_PRESETS[fluidMode] : FLUID_PRESETS.uit;
    const requestedFluidPass = FLUID_SCENE_MODES[fluidPreset.dyeMode] ?? 0;
    const opticalFluid = requestedFluidPass >= 3;
    const horizonMode = HORIZON_ID.get(opts.horizonMode) ?? bounded(opts.horizonMode, 0, 0, 29);
    const hexapool = requestedFluidPass === 3 || lines.style === 8 || horizonMode === 6;
    const dhyanaAmt = bounded(opts.dhyanaAmt, 0, 0, 1);
    const bhairaviAmt = bounded(opts.bhairaviAmt, 0, 0, 1);
    const symOrder = bounded(opts.symOrder, hexapool ? 6 : 7, 2, 32);
    const floraAmt = bounded(opts.floraAmt, 0, 0, 1);
    const fluidStrength = bounded(opts.fluidStrength, requestedFluidPass >= 5 ? fluidPreset.strength : 0.78, 0, 4);
    const dt = bounded(opts.dt, 0.016, 0, 0.25);
    const metalMode = METAL_MODE_ID.get(opts.metalMode) ?? 0;
    const metalTex = METAL_TEXTURES.get(opts.metalTexture) ?? 0;
    const metalAmt = bounded(opts.metalAmt, metalMode === 0 ? 0 : 0.78, 0, 1);
    const phosphorAmt = useFloat && lines.style !== 1 ? (opts.phosphorAmt ?? 0) : 0;
    const phosphorActive = phosphorAmt > 0.001;
    const phosphorP7 = opts.phosphorP7 ? 1.0 : 0.0;
    // Record the light trail without the metal plate so the plate leaves no afterimage.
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
    if (fluid && fluidPreset.enabled && fluidStrength > 0.005) {
      try {
        fluidOptions.dt = dt;
        fluidOptions.time = lines.time;
        fluidOptions.symOrder = opticalFluid ? symOrder : (opts.symOrder ?? 8);
        fluidOptions.aspect = w / Math.max(h, 1);
        fluidOptions.accumTex = accumTgt.tex;
        fluidOptions.colA = colA;
        fluidOptions.colB = colB;
        fluidOptions.colS = colS;
        fluidOptions.colP = colP;
        fluidOptions.presetId = fluidMode;
        fluidOptions.strength = fluidStrength;
        fluidOptions.vorticity = opts.fluidVorticity ?? (opticalFluid ? fluidPreset.vorticity : 24);
        fluidOptions.dissipation = opts.fluidDissipation ?? (opticalFluid ? fluidPreset.dissipation : 0.985);
        fluidOptions.buoyancy = opts.fluidBuoyancy ?? (opticalFluid ? fluidPreset.buoyancy : 0.25);
        fluidOptions.injectVel = fluidPreset.injectVel;
        fluidOptions.pointer = fluidPointer;
        fluidOptions.geoState = opts.fluidGeoState || null;
        fluidOptions.geoShape = opts.fluidGeoShape || null;
        fluidOptions.simScale = qualityMode === 'zuinig' ? 0.75 : 0.92;
        // Lean Jacobi iteration budget keeps fluid silky smooth with ~45% less GPU pressure.
        fluidOptions.pressureIterations = qualityMode === 'zuinig' || govLevel > 0 ? 9 : 12;
        fluid.step(fluidOptions);
        dyeTex = fluid.getDyeTexture();
        velTex = fluid.getVelocityTexture();
        if (dyeTex && velTex) {
          fluidPacked = fluid.packed;
          fluidPass = requestedFluidPass;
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
    // Pass 1. Render the HDR scene to sceneTgt.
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

    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, floraTex);
    gl.uniform1i(uScene.uFloraTex, 4);
    gl.uniform1i(uScene.uHasFloraTex, floraReady ? 1 : 0);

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
    gl.uniform1f(uScene.uFluidRefract, bounded(opts.fluidRefract, opticalFluid ? fluidPreset.refract : 0.20, 0, 4));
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
    gl.uniform1f(uScene.uSymOrder, symOrder);
    gl.uniform1f(uScene.uNeuralAmt, opts.neuralAmt ?? 0.85);
    gl.uniform1f(uScene.uNeuralSeed, opts.neuralSeed ?? 0.37);
    gl.uniform1f(uScene.uPaintReveal, paintReady ? (opts.paintReveal ?? 0) : 0);
    gl.uniform1f(uScene.uPaintStrength, paintReady ? (opts.paintStrength ?? 0) : 0);
    gl.uniform1f(uScene.uThangkaReveal, activeThangka ? (opts.thangkaReveal ?? 0) : 0);
    gl.uniform1f(uScene.uThangkaStrength, activeThangka ? (opts.thangkaStrength ?? 0) : 0);
    gl.uniform1f(uScene.uThangkaEdgeFire, activeThangka ? (opts.thangkaEdgeFire ?? 0) : 0);
    gl.uniform1f(uScene.uThangkaPeriphery, opts.thangkaPeriphery ?? 0);
    const horizonModePrev = bounded(opts.horizonModePrev, horizonMode, 0, 29);
    const horizonGainPrev = Number.isFinite(opts.horizonGainPrev) ? opts.horizonGainPrev : 0;
    const horizonMorph = bounded(opts.horizonMorph, 1, 0, 1);
    gl.uniform1f(uScene.uHorizonMode, horizonMode);
    gl.uniform1f(uScene.uHorizonGain, Number.isFinite(opts.horizonGain) ? opts.horizonGain : horizonMode >= 7 ? 1 : 0);
    gl.uniform1f(uScene.uHorizonModePrev, horizonModePrev);
    gl.uniform1f(uScene.uHorizonGainPrev, horizonGainPrev);
    gl.uniform1f(uScene.uHorizonMorph, horizonMorph);
    gl.uniform1f(uScene.uDhyanaAmt, dhyanaAmt);
    gl.uniform1f(uScene.uBhairaviAmt, bhairaviAmt);
    gl.uniform1f(uScene.uStutiChakra, Math.round(bounded(opts.stutiChakra, 1, 1, 7)));
    gl.uniform1f(uScene.uHexTunnelAmt, bounded(opts.hexTunnelAmt, 0, 0, 1.2));
    gl.uniform1f(uScene.uHexTunnelKind, bounded(opts.hexTunnelKind, 0, 0, 5));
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
    gl.uniform1f(uScene.uFloraAmt, floraAmt);
    gl.uniform1f(uScene.uFieldWarp, opts.fieldWarp ?? 0);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // -----------------------------------------------------------------
    // Pass 2. Update phosphor history at half resolution when enabled.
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
    // Pass 3. Apply separable HDR bloom at half and quarter resolution.
    // -----------------------------------------------------------------
    const requestedBloom = opts.bloomAmt ?? 0.52;
    const bloomAmt = useFloat && qualityTier !== 'zuinig' && requestedBloom > 0.001
      ? requestedBloom * (BLOOM_GAINS[lines.style] ?? BLOOM_GAINS[0]) : 0;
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
    // Pass 4. Apply tone mapping, sRGB conversion, and dithering for display.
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
    const opticalDisplay = lines.style === 8 || lines.style === 9 || fluidPass === 3 || fluidPass === 4
      || (metalOn && metalMode === 6);
    gl.uniform1i(uFinal.uDisplayMode, lines.style === 1 ? 1 : opticalDisplay ? 2 : 0);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Unbind textures after the final pass.
    for (let i = 0; i < COMPOSITE_TEXTURE_UNITS.length; i++) {
      gl.activeTexture(gl.TEXTURE0 + COMPOSITE_TEXTURE_UNITS[i]);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }

    // The thangka fades in and out by itself, so it is left out of the set of user-chosen effects.
    governorTick((fluidPass ? 1 : 0) | (metalOn ? 2 : 0) | (phosphorActive ? 4 : 0) | (bloomActive ? 8 : 0)
      | ((opts.causticsAmt ?? 0) > 0.001 ? 16 : 0) | ((opts.neuralAmt ?? 0.85) > 0.002 ? 32 : 0)
      | (floraAmt > 0.001 ? 64 : 0)
      | (dhyanaAmt > 0.001 || bhairaviAmt > 0.001 || horizonMode >= 7 || lines.style >= 10 ? 128 : 0));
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
    gl.deleteTexture(floraTex);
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
    get floraReady() { return floraReady; },
    get paintReady() { return paintReady; },
    setQuality,
    setAdaptive,
    resetHistory,
    resize,
    beginAccum,
    drawLayer,
    composite,
    render: composite,
    uploadPainting,
    uploadThangka,
    uploadLiveThangka,
    uploadFlora,
    destroy,
  };
}
