// WebGL2 HDR renderer with depth, SIREN interference, multi-pass bloom, and P7 phosphor trails.
// Includes gravitational lensing, conformal inversion, kaleidoscope, thin-film dispersion,
// cymatic resonance, liquid-gold caustics, and AgX-inspired tone mapping.
// Supports the 2D buffers used by sefirot/sefirot-app.js.

import { MAX_SEGS, MAX_CIRS } from './yantras-kern.js';
import { maakFluidSim, FLUID_PRESETS, HEXAPOOL_GLSL } from './fluid-sim.js';
import { BG_VS, LOPA_GLSL, SANCTUM_GLSL, AKASHA_WAVE_FS, BG_FUSE_FS, HORIZON_FAMILY_SOURCES, horizonFamilyForMode, specializeMaster } from './horizon-shaders.js';

const LINE_STYLE_ID = new Map([
  ['nalicht', 0], ['sumi-inkt', 1], ['blauwdruk', 2], ['goudgravure', 3],
  ['neon-laser', 4], ['sterrenstof', 5], ['kalligrafie', 6],
  ['sterrentuin', 7], ['hexapool', 8], ['chroma-sfeer', 9],
  ['dhyanalinga', 10], ['linga-bhairavi', 11],
  ['cobalt-trance', 12], ['cathedral-glass', 13], ['pxl-crt', 14],
  ['dichroic-crystal', 15], ['color-braid', 16],
]);
const LINE_QUANT_MAP = { smooth: 0.0, hybrid: 0.5, digital: 1.0 };
const LINE_COLOR_ALGO_IDS = {
  uit: 0, 'siren-chroma': 1, 'panini-sandhi': 2, 'quantum-newton': 3, 'hopf-prism': 4,
  'neural-biolum': 5, 'cellular-automata': 6, 'blackbody-forge': 7, 'voronoi-kintsugi': 8,
  'fm-crt-glitch': 9, 'cymatic-chladni': 10, 'bismuth-terrace': 11, 'hyperbolic-escher': 12,
  'dna-braid': 13, 'hilbert-bitfield': 14, 'akasha-sonar': 15,
  'kandinsky-chord': 16, 'dekooning-impasto': 17, 'pollock-drip': 18,
  'rothko-veil': 19, 'richter-squeegee': 20,
};
const DEFAULT_LINES = { style: 0, width: 1, flex: 0, grain: 0, flow: 0, time: 0 };
const DEFAULT_BASE_COLOR = new Float32Array([0.00182, 0.00212, 0.00304]);
const DEFAULT_COLOR_A = new Float32Array([0.60, 0.28, 0.08]);
const DEFAULT_COLOR_B = new Float32Array([0.16, 0.44, 0.62]);
const DEFAULT_COLOR_S = new Float32Array([0.55, 0.46, 0.28]);
const DEFAULT_COLOR_CROSS = new Float32Array([0.95, 0.86, 0.62]);
const ZERO_PARALLAX = new Float32Array(2);
const BLOOM_GAINS = [1.0, 0.0, 0.20, 0.36, 1.75, 0.60, 0.42, 0.72, 0.28, 0.48, 0.34, 0.74, 0.64, 0.58, 0.78, 0.68, 0.24];
const FLUID_SCENE_MODES = [0, 1, 1, 1, 1, 2, 3, 4, 5, 6];
const COMPOSITE_TEXTURE_UNITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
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
  ['neural-abyss', 30], ['neural-aurora', 31], ['neural-mandala', 32], ['neural-quantum', 33],
  ['neural-kintsugi', 34], ['neural-nebula', 35], ['neural-cybergrid', 36], ['neural-lotus', 37],
  ['panini-sutra', 38],
  ['master-anadol', 39], ['master-horsthuis', 40], ['master-entangled', 41],
  ['master-lomas', 42], ['master-buyukberber', 43],
  ['master-ikeda', 44], ['master-kurokawa', 45], ['master-quayola', 46],
  ['master-akten', 47], ['master-zhestkov', 48],
  ['master-simonaa', 49], ['master-nervous', 50], ['master-barri', 51],
  ['master-kwok', 52], ['master-xordev', 53],
  ['master-quilez', 54], ['master-maotik', 55], ['master-griggs', 56],
  ['master-kirklewski', 57], ['master-elekktronaut', 58],
  ['master-jaenam', 59],
  ['master-degribeauval', 60], ['master-esipunk', 61], ['master-aganvogh', 62],
  ['master-drugondragon', 63], ['master-opia', 64], ['master-zerobcd', 65],
  ['master-joeryba', 66], ['master-mcwhae', 67], ['master-ralenarc', 68],
  ['abex-kandinsky', 69], ['abex-dekooning', 70], ['abex-pollock', 71],
  ['abex-rothko', 72], ['abex-richter', 73],
  ['ekatva-polychoron', 74], ['ekatva-gyroid-yantra', 75], ['ekatva-hopf-crystal', 76],
  ['ekatva-kleinian-lotus', 77], ['ekatva-abex-monolith', 78], ['ekatva-energy-singularity', 79],
  ['ekatva-neural-dna', 80],
]);
function resolveHorizonMode(value, fallback = 0) {
  return HORIZON_ID.get(value) ?? bounded(value, fallback, 0, 80);
}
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
  return s;
}

function linkProg(gl, vs, fs) {
  const p = gl.createProgram();
  const s1 = compile(gl, gl.VERTEX_SHADER, vs);
  const s2 = compile(gl, gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, s1);
  gl.attachShader(p, s2);
  gl.linkProgram(p);
  gl.deleteShader(s1);
  gl.deleteShader(s2);
  return p;
}

// Query only after submitting the whole batch. Shader logs are needed only on failure.
function checkLink(gl, p) {
  if (gl.getProgramParameter(p, gl.LINK_STATUS)) return;
  const logs = gl.getAttachedShaders(p)?.map(s => gl.getShaderInfoLog(s)).filter(Boolean);
  throw new Error(logs?.join('\n') || gl.getProgramInfoLog(p) || 'Program link error');
}

const METALS = 1, LINE_ALGOS = 2, FLUID_SCENE = 4, SPECIAL_STYLES = 8, RAIN = 16, OPTICS = 32;
function specialStyle(id) {
  return id !== 0 && id !== 10 && id !== 11;
}

function variantSource(source, key) {
  const flags = (key & METALS ? '#define ENABLE_METALS\n' : '')
    + (key & LINE_ALGOS ? '#define ENABLE_LINE_ALGOS\n' : '')
    + (key & FLUID_SCENE ? '#define ENABLE_FLUID_SCENE\n' : '')
    + (key & SPECIAL_STYLES ? '#define ENABLE_SPECIAL_STYLES\n' : '')
    + (key & OPTICS ? '#define ENABLE_OPTICS\n' : '')
    + (key & RAIN ? '#define ENABLE_RAIN\n' : '');
  return source.replace('#version 300 es\n', '#version 300 es\n' + flags);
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
#ifdef ENABLE_SPECIAL_STYLES
  if (uLineStyle == 1) return 0.58 + 0.94 * pow(max(sin(t * 3.14159265), 0.0), 0.8);
  if (uLineStyle == 6) return (0.55 + 0.85 * sin(t * 3.14159265)) * (0.91 + 0.09 * cos(phase));
  if (uLineStyle == 2) return 0.73;
  if (uLineStyle == 3) return 0.68;
  if (uLineStyle == 4) return 0.81;
#endif
  return 1.0;
}

vec2 strokePixelOffset() {
  float block = max(1.0, floor((1.0 + 2.5 * uLineGrain) * uPixelRatio + 0.5));
  return rasterPoint(gl_FragCoord.xy, block) - gl_FragCoord.xy;
}

float strokeCharacter(float k, float d, float core, float t, float lengthPx, float seed, bool closed,
                      vec2 offStroke, vec2 tangent) {
  float grainAmount = uLineGrain;
#ifdef ENABLE_SPECIAL_STYLES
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
#endif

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
#ifdef ENABLE_SPECIAL_STYLES
  if (uLineStyle == 8) rel += strokePixelOffset();
#endif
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
#ifdef ENABLE_SPECIAL_STYLES
    if (uLineStyle == 6) {
      vec2 normal = l2 > 1e-6 ? vec2(-ab.y, ab.x) * inversesqrt(l2) : vec2(0.0, 1.0);
      e -= normal * sin(phase) * sin(t * 3.14159265) * uS1 * 1.55;
      d2 = dot(e, e);
    }
#endif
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
#ifdef ENABLE_SPECIAL_STYLES
  if (uLineStyle == 8) radial += strokePixelOffset();
#endif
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
#ifdef ENABLE_SPECIAL_STYLES
    if (uLineStyle == 6) {
      d = radialOffset - sin(phase) * uS1 * 1.35;
      d2 = d * d;
      profile = 0.97 + 0.43 * cos(phase);
    } else if (uLineStyle == 1) {
      profile = 1.03 + 0.37 * cos(phase);
    } else {
      profile = strokeWidth(t, phase);
    }
#endif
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
flat out vec3 vCausticCos, vCausticSin;
`, `
  float metalTurn = uTime * uMetalSpeed + uMetalPhase;
  float metalB = metalTurn * 1.61803398875 + 2.13;
  float metalC = metalTurn * 1.41421356237 * max(3.0, uSymOrder) / 6.0 - 1.04;
  vec2 metalKeyDir = vec2(cos(metalTurn), sin(metalTurn));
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
// Inserted into the glowing-stroke path only when recolouring is requested.
const LINE_ALGO_FS = `
    // Selectable GPU Neural & Mathematical Color-Pattern Algorithms painted directly inside the 3D form's lines!
    // Supports Smooth (0.0), Hybrid Combi (0.5), and Digital Blocky (1.0) quantization!
    if (uLineColorAlgo > 0) {
      float lum = max(luma(geomLin), 1e-4);
      float chDiff = (EA - EB) / max(EA + EB + 0.08, 0.08);
      float quant = clamp(uLineColorQuant, 0.0, 1.0);
      // Coordinate sampling: smooth q vs digital voxelized qBlock (or hybrid blend!)
      float gridRes = mix(22.0, 14.0, quant);
      vec2 qBlock = (floor(q * gridRes) + 0.5) / gridRes;
      float rBlock = length(qBlock);
      float thBlock = atan(qBlock.y, qBlock.x + 1e-5);
      // Hybrid (0.5) uses a spatial alternating band mask so smooth silk and sharp digital blocks weave together!
      float hybMask = smoothstep(0.15, 0.85, quant);
      if (quant > 0.25 && quant < 0.75) {
        float checker = step(0.0, sin(q.x * 16.0 + uTime * 0.6) * cos(q.y * 16.0 - uTime * 0.45) + 0.15 * sin(r * 14.0));
        hybMask = mix(0.22, 0.96, checker);
      }
      vec2 qp = mix(q, qBlock, hybMask);
      float rp = mix(r, rBlock, hybMask);
      // The scene skips theta when neural lighting and iridescence are off.
      float thp = mix(uLineColorAlgo >= 16 ? hexAngle(q) : theta, thBlock, hybMask);
      float tp = quant > 0.75 ? floor(uTime * 7.0) / 7.0 : (quant > 0.25 ? mix(uTime, floor(uTime * 9.0) / 9.0, hybMask * 0.65) : uTime);

      vec3 algCol = vec3(1.0);
      if (uLineColorAlgo == 1) {
        // 1: Neural SIREN Chroma (2-layer GPU sinusoidal neural network on 3D lines + live 8-D latent z)
        vec2 w1 = vec2(2.8 + uLineZ0.x * 1.4, 3.1 + uLineZ0.y * 1.4);
        vec3 h1 = sin(vec3(dot(qp, w1), dot(qp.yx, w1 * 1.35) + rp * 3.4, thp * 3.0 - tp * 0.75) + tp * 0.45 + uLineZ0.xyz * 1.6);
        vec3 h2 = sin(vec3(h1.x * 2.1 - h1.y * 1.4 + uLineZ1.x, h1.y * 2.2 + h1.z * 1.3 + uLineZ1.y, h1.z * 2.0 - h1.x * 1.5 + uLineZ1.z) + vec3(0.0, 2.094, 4.188));
        algCol = clamp(0.56 + 0.48 * h2, 0.08, 1.15);
      } else if (uLineColorAlgo == 2) {
        // 2: Panini Sandhi Spectrum (live Pratyahara masks + Lopa symmetry phase)
        float fold = max(3.0, uLopaVec.z);
        float ph = rp * (4.2 + uSirenW2.y * 3.2) + sin(thp * fold + uLopaVec.x - tp * 0.55) * (1.2 + uSirenW2.z) + chDiff * 1.8;
        vec3 sandhiRgb = 0.54 + 0.46 * cos(ph * vec3(1.0, 1.16, 1.38) + vec3(0.2, 1.7 + uSirenW2.w, 3.4 + uSirenW2.x));
        algCol = mix(sandhiRgb, vec3(1.0, 0.88, 0.62), smoothstep(0.45, 1.5, crossFire + ES));
      } else if (uLineColorAlgo == 3) {
        // 3: Newton Phase Optics (first-order thin-film optical path length interference)
        float opd = clamp(rp * 2.6 + 0.45 * sin(thp * 4.0 + tp * 0.42) + chDiff * 0.75 + uLineZ0.w * 0.4, 0.15, 5.8);
        vec3 newton = 0.52 + 0.48 * cos(opd * vec3(1.0, 1.18, 1.44) - tp * 0.35);
        algCol = pow(max(newton, vec3(0.06)), vec3(0.85)) * 1.25;
      } else if (uLineColorAlgo == 4) {
        // 4: 4D Hopf Chromatic Flow (S^3 stereographic Hopf fiber phase ribbon)
        float invD = 1.0 / (1.0 + dot(qp, qp));
        vec4 s3 = vec4(2.0 * qp * invD, (1.0 - dot(qp, qp)) * invD, sin(tp * 0.38 + rp * 2.2) * 0.65);
        float xi = atan(s3.y, s3.x + 1e-5) + atan(s3.w, s3.z + 1e-5) + tp * 0.55 + uLineZ1.w * 1.4;
        algCol = 0.54 + 0.46 * cos(xi * 2.0 + vec3(0.0, 2.094, 4.188));
      } else if (uLineColorAlgo == 5) {
        // 5: Neural Bioluminescence (deep velvet sapphire veins igniting into emerald/gold at vertices)
        float spark = smoothstep(0.18, 1.35, crossFire * 1.3 + ES * 0.85 + abs(chDiff) * 0.45);
        vec3 deepBio = mix(vec3(0.10, 0.42, 0.96), vec3(0.54, 0.20, 0.92), 0.5 + 0.5 * sin(thp * 3.0 + rp * 3.8 - tp * 0.6 + uLineZ0.x));
        vec3 peakBio = mix(vec3(0.24, 0.96, 0.82), vec3(1.0, 0.84, 0.40), 0.5 + 0.5 * cos(rp * 5.0 - tp * 0.8 + uLineZ1.x));
        algCol = mix(deepBio, peakBio, spark);
      } else if (uLineColorAlgo == 6) {
        // 6: Quantum Cellular Automata (bitwise XOR / fractal parity cells dancing across the strokes)
        ivec2 ci = ivec2(floor((qp + 2.5) * 18.0));
        int tick = int(floor(tp * 4.5));
        int xCell = (ci.x + tick) ^ (ci.y - tick) ^ ((ci.x * 3) & (ci.y * 5));
        float p0 = float((xCell) & 7) / 7.0;
        float p1 = float(((xCell >> 2) ^ ci.x) & 3) / 3.0;
        algCol = mix(vec3(0.08, 0.85, 1.0), vec3(1.0, 0.24, 0.62), p0);
        algCol = mix(algCol, vec3(1.0, 0.92, 0.42), step(0.72, p1) * 0.85);
      } else if (uLineColorAlgo == 7) {
        // 7: Planck Blackbody Forge (1800K ember crimson -> 4500K molten gold -> 9000K stellar cyan-white)
        float heat = clamp(0.18 + (sumE + ES) * 0.42 + crossFire * 0.55 + 0.22 * sin(rp * 4.0 - tp * 1.1 + uLineZ0.x), 0.0, 1.0);
        vec3 c1 = vec3(0.72, 0.08, 0.03);
        vec3 c2 = vec3(1.00, 0.56, 0.10);
        vec3 c3 = vec3(1.00, 0.94, 0.76);
        vec3 c4 = vec3(0.62, 0.88, 1.00);
        algCol = heat < 0.35 ? mix(c1, c2, heat / 0.35) : (heat < 0.72 ? mix(c2, c3, (heat - 0.35) / 0.37) : mix(c3, c4, (heat - 0.72) / 0.28));
      } else if (uLineColorAlgo == 8) {
        // 8: Voronoi Kintsugi Cells (deep sapphire/lacquer crystal cells stitched by 24k molten gold seams)
        vec2 vg = qp * 5.2;
        vec2 vi = floor(vg), vf = fract(vg);
        float d1 = 8.0, d2 = 8.0, cid = 0.0;
        for (int ky = -1; ky <= 1; ky++) {
          for (int kx = -1; kx <= 1; kx++) {
            vec2 nb = vec2(float(kx), float(ky));
            vec2 rnd = fract(sin(vec2(dot(vi + nb, vec2(127.1, 311.7)), dot(vi + nb, vec2(269.5, 183.3)))) * 43758.5453);
            vec2 pt = nb + 0.5 + 0.38 * sin(tp * 0.55 + 6.283 * rnd) - vf;
            float dd = dot(pt, pt);
            if (dd < d1) { d2 = d1; d1 = dd; cid = rnd.x; }
            else if (dd < d2) { d2 = dd; }
          }
        }
        float seam = 1.0 - smoothstep(0.02, 0.14, sqrt(d2) - sqrt(d1));
        vec3 tile = mix(vec3(0.10, 0.24, 0.62), vec3(0.38, 0.14, 0.52), cid);
        algCol = mix(tile, vec3(1.0, 0.84, 0.36) * 1.35, seam);
      } else if (uLineColorAlgo == 9) {
        // 9: PXLPSHR FM / CRT Glitch (frequency-modulated scanline jitter & RGB phosphor subpixel split)
        float scan = floor((qp.y + 1.5) * 42.0);
        float fm = sin(qp.x * 9.0 + sin(scan * 0.7 + tp * 3.8) * 3.6 + uLineZ0.z * 2.0);
        float rCh = 0.55 + 0.45 * sin(fm * 2.4 + 0.0);
        float gCh = 0.55 + 0.45 * sin(fm * 2.4 + 2.1 + qp.x * 2.5);
        float bCh = 0.55 + 0.45 * sin(fm * 2.4 + 4.2 - qp.x * 2.5);
        float band = 0.78 + 0.22 * step(0.5, fract(scan * 0.5));
        algCol = vec3(rCh, gCh * 0.88, bCh * 1.12) * band;
      } else if (uLineColorAlgo == 10) {
        // 10: Chladni Nodal Harmonics (standing wave antinodes in crimson-gold vs icy cyan silence nodes)
        float nM = 3.0 + floor(clamp(uLineZ0.x * 2.0 + 3.0, 1.0, 6.0));
        float mM = 5.0 + floor(clamp(uLineZ0.y * 2.0 + 3.0, 2.0, 7.0));
        float chW = cos(nM * 3.14159 * qp.x + tp * 0.3) * cos(mM * 3.14159 * qp.y)
                  - cos(mM * 3.14159 * qp.x) * cos(nM * 3.14159 * qp.y - tp * 0.3);
        float node = 1.0 - smoothstep(0.0, 0.24, abs(chW));
        vec3 anti = chW > 0.0 ? vec3(0.98, 0.34, 0.26) : vec3(0.22, 0.44, 0.96);
        algCol = mix(anti, vec3(0.84, 0.98, 1.0) * 1.25, node);
      } else if (uLineColorAlgo == 11) {
        // 11: Bismuth Oxide Terraces (stepped crystal hopper height levels with rainbow oxide film)
        float h = max(abs(qp.x), abs(qp.y)) * 5.0 + rp * 2.2 - tp * 0.4;
        float stepH = floor(h * 2.4) / 2.4;
        algCol = 0.52 + 0.48 * cos(stepH * 3.8 + vec3(0.2, 2.2, 4.1));
        algCol = mix(algCol, vec3(1.0, 0.88, 0.54), smoothstep(0.82, 0.98, fract(h * 2.4)) * 0.65);
      } else if (uLineColorAlgo == 12) {
        // 12: Hyperbolic Poincare Geodesics (conformal Mobius circle inversion tiles)
        vec2 invQ = qp / max(dot(qp, qp), 0.08);
        vec2 tile = sin(invQ * 2.4 + vec2(tp * 0.45, -tp * 0.35));
        float pat = tile.x * tile.y;
        algCol = mix(vec3(0.10, 0.72, 0.66), vec3(0.96, 0.74, 0.28), smoothstep(-0.6, 0.6, pat));
        algCol = mix(algCol, vec3(0.36, 0.22, 0.88), smoothstep(0.55, 0.95, abs(tile.x - tile.y)) * 0.6);
      } else if (uLineColorAlgo == 13) {
        // 13: Double-Helix Phase Braid (twin chiral opposing spectral strands spiraling through lines)
        float sA = sin(rp * 7.5 + thp * 4.0 - tp * 1.1);
        float sB = sin(rp * 7.5 - thp * 4.0 + tp * 1.1);
        vec3 strandA = vec3(1.0, 0.66, 0.20) * smoothstep(-0.2, 0.85, sA);
        vec3 strandB = vec3(0.28, 0.62, 1.0) * smoothstep(-0.2, 0.85, sB);
        vec3 crossBraid = vec3(0.96, 0.36, 0.84) * smoothstep(0.45, 0.95, sA * sB);
        algCol = max(strandA + strandB + crossBraid, vec3(0.16, 0.14, 0.28));
      } else if (uLineColorAlgo == 14) {
        // 14: Morton Z-Order Bitfield (recursive space-filling digital bit-interleave mosaic)
        int mx = int(floor((qp.x + 2.0) * 16.0)) & 63;
        int my = int(floor((qp.y + 2.0) * 16.0)) & 63;
        int zBits = ((mx & 1) | ((my & 1) << 1) | ((mx & 2) << 1) | ((my & 2) << 2) | ((mx & 4) << 2) | ((my & 4) << 3)) ^ int(floor(tp * 3.0));
        float zh = float(zBits & 63) / 63.0;
        algCol = 0.54 + 0.46 * cos(zh * 6.283 + vec3(0.0, 1.9, 3.9));
      } else if (uLineColorAlgo == 15) {
        // 15: Akasha Wave Tomography (reads live uAkasha wave-equation ripples + concentric sonar rings)
        vec4 ak = akashaField(vUv);
        float wavePh = ak.r * 5.2 + length(ak.ba) * 6.0 + rp * 4.8 - tp * 0.9;
        vec3 deepSea = vec3(0.08, 0.34, 0.68);
        vec3 aqua = vec3(0.18, 0.92, 0.84);
        vec3 goldCrest = vec3(1.0, 0.88, 0.56);
        float wSin = 0.5 + 0.5 * sin(wavePh);
        algCol = wSin < 0.65 ? mix(deepSea, aqua, wSin / 0.65) : mix(aqua, goldCrest, (wSin - 0.65) / 0.35);
      } else if (uLineColorAlgo == 16) {
        float chord = cos(thp * uSymOrder + tp * .33 + uLineZ0.z);
        float band = fract(rp * (5. + uLineZ0.x) + .21 * chord - tp * .12);
        algCol = band < .33 ? vec3(1.,.055,.016) : band < .67 ? vec3(.034,.12,1.) : vec3(1.,.7,.04);
        algCol *= .055 + .945 * step(.13, abs(chord) + abs(band - .5));
      } else if (uLineColorAlgo == 17) {
        vec2 oil = qp * 6. + tp * vec2(.31,-.23);
        oil += vec2(1.,-1.) * sin(oil) * cos(oil.yx);
        float drag = oil.y + .61 * oil.x + .21 * sin(oil.x * 4.);
        float dye = .5 + .5 * sin(drag * 2.4);
        algCol = mix(vec3(.026,.06,.87), vec3(.98,.025,.11), smoothstep(.18,.48,dye));
        algCol = mix(algCol, vec3(1.,.63,.045), smoothstep(.63,.86,dye));
        algCol = mix(algCol, vec3(1.,.97,.91), smoothstep(.68,.99,cos(19. * drag)) * (.6 + .4 * cos(oil.x)));
      } else if (uLineColorAlgo == 18) {
        vec4 shock = akashaField(vUv);
        vec2 v = qp * 7. + shock.ba + shock.r * .66;
        float x = v.x + .38 * sin(v.y * 3. + tp);
        float drip = v.y + .23*x*x + sin(3.*x + tp) + .25*sin(11.*x) + .063*sin(43.*x);
        float dotInk = step(length(fract(v*5.)-.5), .24 * paperHash(floor(v*5.)));
        algCol = mix(vec3(.028,.12,.87), vec3(.86,.43,.045), step(0.,sin(drip)));
        algCol = mix(algCol, vec3(1.,.88,.65), 1.-smoothstep(.02,.23,abs(sin(drip*4.))));
        algCol = mix(algCol, vec3(1.,.59,.05), dotInk);
      } else if (uLineColorAlgo == 19) {
        float veil = sin(6.*qp.y + 3.*rp + .45*sin(.21*tp) + .15*paperNoise(qp*47.));
        algCol = mix(vec3(.051,.024,.32), vec3(.94,.025,.063), smoothstep(-.86,.05,veil));
        algCol = mix(algCol, vec3(1.,.39,.047), smoothstep(.37,.96,veil));
      } else {
        float spiral = thp - 3.264 * log(max(.002,rp)) + .19*tp;
        float scrape = paperNoise(qp*vec2(2.,164.) + vec2(tp*.21,0.));
        float layer = sin(qp.y*27. + .85*sin(spiral) + 2.*scrape);
        algCol = mix(vec3(.018,.28,.53), vec3(.99,.06,.21), smoothstep(-.08,.08,layer));
        algCol = mix(algCol, vec3(1.,.81,.32), smoothstep(.65,.76,scrape));
      }

      // Digital quantization / bit-crushed color stepping when quant > 0 (smooth=0, hybrid=0.5, blocky=1.0)
      if (quant > 0.05) {
        float levels = mix(10.0, 4.0, quant);
        vec3 poster = floor(clamp(algCol, 0.0, 1.2) * levels + 0.5) / levels;
        // Crisp digital edge glint on block boundaries
        vec2 cellUv = fract(q * gridRes);
        float blockEdge = step(0.88, max(cellUv.x, cellUv.y)) * quant * 0.16;
        algCol = mix(algCol, poster + vec3(blockEdge), hybMask);
      }
      vec3 recolored = algCol * (lum * 1.22) + algCol * (hotCore * 0.20 + spine * 0.85);
      geomLin = mix(geomLin, recolored, 0.88);
    }
`;

const SCENE_FS = key => `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
flat in vec4 vSirenPhaseA, vSirenPhaseB;
flat in float vSirenClock;
flat in vec4 vMetalKey, vMetalRim, vMetalFill;
flat in vec3 vCausticCos, vCausticSin;
uniform sampler2D uAccum;
uniform sampler2D uPaint;
uniform highp usampler2D uMap;
uniform sampler2D uThangka;
uniform sampler2D uThangkaEdge;   // Sobel edges of uThangka, baked once on upload
uniform bool uThangkaBaked;
uniform sampler2D uFloraTex;      // Hyper-real nocturnal macro botanicals
uniform bool uHasFloraTex;
uniform sampler2D uBgTex;         // Pre-rendered modular / neurally fused HDR background
uniform float uBgActive;
uniform highp sampler2D uAkasha;
uniform float uHasAkasha;
uniform float uVak;
#ifdef ENABLE_FLUID_SCENE
uniform highp sampler2D uFluidDye;
uniform highp sampler2D uFluidVel;
uniform int uFluidMode;        // Off, standard, liquid gold, hexapool, chroma, Jalaseema, Kumkum Ember
uniform bool uFluidPacked;
uniform float uFluidStrength;
uniform float uFluidRefract;
#else
const int uFluidMode = 0;
const float uFluidStrength = 0.0;
#endif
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
uniform vec4 uSirenW2, uLopaVec, uLineZ0, uLineZ1;
uniform int uLineColorAlgo;
uniform float uLineColorQuant; // 0.0 = smooth fluid, 0.5 = hybrid combi, 1.0 = digital blocky
${LOPA_GLSL}
#ifdef ENABLE_METALS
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
#else
const int uMetalMode = 0;
#endif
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
#ifdef ENABLE_METALS
layout(location = 1) out vec4 fragBare;
#endif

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

#ifdef ENABLE_RAIN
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
#endif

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

${SANCTUM_GLSL}
float lampFlicker(float seed) {
  float t = uTime + seed * 5.7;
  return 0.83 + 0.11 * sin(t * 5.3) + 0.06 * sin(t * 11.7 + seed);
}

#ifdef ENABLE_FLUID_SCENE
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

#endif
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
#ifdef ENABLE_SPECIAL_STYLES
  float tooth = 0.0;
  if (uLineStyle == 1 || uLineStyle == 3 || uLineStyle == 6) {
    tooth = paperNoise(px * vec2(0.25, 0.76)) - 0.5;
  }
#endif
  vec3 color = vec3(0.0);
#ifdef ENABLE_SPECIAL_STYLES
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
  } else
#endif
  if (uLineStyle == 10) {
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
  }
#ifdef ENABLE_SPECIAL_STYLES
  else if (uLineStyle == 12) {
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
#endif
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

#ifdef ENABLE_OPTICS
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
#endif
#ifdef ENABLE_METALS
// Height, slope, roughness variation, and brushing direction of the metal surface.
struct MetalSurface {
  float h;
  vec2 dN;
  float roughness;
  vec2 tangent;
};

MetalSurface metalMicrotexture(vec2 p, float r, float theta, float clock, float gField, int pattern) {
  vec2 q = p * uMetalScale;
  vec2 radial = vec2(1.0, 0.0);
  if ((pattern == 0 || pattern == 3) && r > 0.0001) radial = p / r;
  vec2 around = vec2(-radial.y, radial.x);
  MetalSurface surface;
  if (pattern == 0) {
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
  } else if (pattern == 1) {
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
    float tilt = 0.07 + 0.17 * paperHash(closest - 4.3);
    float h = dot(delta, facet) * tilt + lip * 0.10 + 0.30 * first - 0.31;
    surface = MetalSurface(h, tilt * facet + delta * (0.44 + lip * 0.16), 0.064 + lip * 0.104, facet);
  } else if (pattern == 2) {
    float fold = 9.0 * q.x + 2.5 * sin(q.y * 6.0) + 1.6 * sin((q.x + q.y) * 11.0);
    float layer = 46.0 * q.y + 6.0 * sin(fold) + 2.0 * sin(q.x * 17.0);
    vec2 foldGrad = vec2(9.0, 15.0 * cos(q.y * 6.0)) + 17.6 * cos((q.x + q.y) * 11.0);
    vec2 layerGrad = vec2(34.0 * cos(q.x * 17.0), 46.0) + 6.0 * cos(fold) * foldGrad;
    float detail = 1.0 - smoothstep(0.45, 2.3, fwidth(layer));
    float steel = sin(layer);
    float h = detail * (steel * 0.72 + sin(layer * 2.0) * 0.23);
    vec2 dN = (cos(layer) * 0.72 + cos(layer * 2.0) * 0.46) * layerGrad * (0.0025 * detail);
    surface = MetalSurface(h, dN, -0.084 * steel * detail, normalize(vec2(layerGrad.y, -layerGrad.x) + 0.0001));
  } else if (pattern == 3) {
    float wave = 6.0 * q.x + 2.3 * sin(3.2 * q.y - clock * 0.32) + clock * 0.46;
    float ripple = 8.0 * r * uMetalScale - clock * 0.74 + 1.7 * gField;
    float h = 0.54 * sin(wave) + 0.32 * sin(ripple);
    vec2 waveGrad = vec2(6.0, 7.36 * cos(3.2 * q.y - clock * 0.32));
    vec2 dN = 0.020 * cos(wave) * waveGrad + 0.078 * cos(ripple) * radial;
    surface = MetalSurface(h, dN, -0.12 + h * 0.025, around);
  } else {
    // Broad, slightly tilted growth planes with a recessed centre.
    vec2 grid = mat2(0.96, 0.28, -0.28, 0.96) * q * 1.62 + 0.5;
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
    axis = mat2(0.96, -0.28, 0.28, 0.96) * axis;
    surface = MetalSurface(h, tilt + axis * (0.06 + 0.36 * bevel), 0.08 + 0.12 * bevel, vec2(1.0, 0.0));
  }
  return surface;
}

float metalAccumEnergy(vec2 uv) {
  vec4 a = textureLod(uAccum, clamp(uv, 0.001, 0.999), 0.0);
  float energy = dot(max(a, 0.0), vec4(1.0, 1.0, 0.82, 0.75)) * uInvHdr * uExposure;
  return 1.0 - exp(-max(energy, 0.0) * 1.15);
}

// Optical constants in RGB order (650, 550, 450 nm). Iron and copper are the
// art-directed reference values. Other n,k pairs are linear interpolations of
// refractiveindex.info: Hagemann (Bi), Inagaki (Hg), Johnson (Ti), Querry (70/30 brass).
const vec3 RGB_NM = vec3(650.0, 550.0, 450.0);
const vec3 FE_N = vec3(2.9), FE_K = vec3(3.1);
const vec3 CU_N = vec3(0.27, 0.68, 1.24), CU_K = vec3(3.6, 2.6, 2.4);
const vec3 BI_N = vec3(2.334, 2.030, 1.693), BI_K = vec3(3.215, 2.858, 2.448);
const vec3 HG_N = vec3(2.073, 1.552, 1.061), HG_K = vec3(5.338, 4.651, 3.863);
const vec3 TI_N = vec3(2.741, 2.542, 2.267), TI_K = vec3(3.814, 3.435, 3.039);
const vec3 BRASS_N = vec3(0.444, 0.527, 1.094), BRASS_K = vec3(3.695, 2.765, 1.829);

// Forward complex normal wavevector sqrt((eta + i*kappa)^2 - sin^2(theta)).
void metalKz(vec3 eta, vec3 kappa, float sin2, out vec3 a, out vec3 b) {
  vec3 re = eta * eta - kappa * kappa - sin2;
  vec3 im = 2.0 * eta * kappa;
  vec3 mag = sqrt(re * re + im * im);
  a = sqrt(max(0.5 * (mag + re), vec3(0.0)));
  b = sqrt(max(0.5 * (mag - re), vec3(0.0)));
}

vec3 fresnelConductor(float cosTheta, vec3 eta, vec3 kappa) {
  float c = clamp(cosTheta, 0.0, 1.0);
  float s2 = 1.0 - c * c;
  vec3 a, b;
  metalKz(eta, kappa, s2, a, b);
  vec3 mag = a * a + b * b;
  vec3 t = mag + c * c;
  vec3 u = 2.0 * a * c;
  vec3 rs = (t - u) / (t + u);
  vec3 v = mag * c * c + s2 * s2;
  vec3 rp = rs * (v - u * s2) / (v + u * s2);
  return clamp(0.5 * (rs + rp), 0.0, 1.0);
}

// Airy sum |(r01 + r12 exp(i phase)) / (1 + r01 r12 exp(i phase))|^2.
// The complex reflection at the buried metal interface includes its phase shift.
vec3 airyPower(float y0, float y1, vec3 yr, vec3 yi, vec3 co, vec3 si) {
  float r01 = (y0 - y1) / (y0 + y1);
  vec3 denom = (y1 + yr) * (y1 + yr) + yi * yi;
  vec3 re = (y1 * y1 - yr * yr - yi * yi) / denom;
  vec3 im = -2.0 * y1 * yi / denom;
  vec3 power = re * re + im * im;
  vec3 beat = 2.0 * r01 * (re * co - im * si);
  float top = r01 * r01;
  return (top + power + beat) / max(vec3(0.00001), 1.0 + top * power + beat);
}

vec3 oxideFilm(float cosTheta, float n, float d, vec3 eta, vec3 kappa) {
  float c = clamp(cosTheta, 0.001, 1.0);
  float s2 = 1.0 - c * c;
  float cosFilm = sqrt(1.0 - s2 / (n * n));
  float delta = 2.0 * n * d * cosFilm;
  vec3 phase = TAU * delta / RGB_NM;
  vec3 co = cos(phase), si = sin(phase);
  vec3 a, b;
  metalKz(eta, kappa, s2, a, b);
  vec3 f = s2 / (a * a + b * b);
  vec3 rs = airyPower(c, n * cosFilm, a, b, co, si);
  vec3 rp = airyPower(1.0 / c, n / cosFilm, a * (1.0 + f), b * (1.0 - f), co, si);
  return clamp(0.5 * (rs + rp), 0.0, 1.0);
}

// Anisotropic GGX distribution and height-correlated Smith visibility.
// Fresnel is computed separately for the selected conductor or oxide stack.
float metalSpecular(vec3 N, vec3 T, vec3 B, vec3 V, vec3 L, vec2 alpha, vec2 viewTerm) {
  vec3 H = normalize(V + L);
  float nl = max(dot(N, L), 0.0);
  float nh = max(dot(N, H), 0.0);
  vec2 ht = vec2(dot(H, T), dot(H, B)) / alpha;
  float d = dot(ht, ht) + nh * nh;
  float ggx = 1.0 / max(PI * alpha.x * alpha.y * d * d, 0.00001);
  float lambdaV = nl * viewTerm.y;
  float lambdaL = viewTerm.x * length(vec3(alpha * vec2(dot(L, T), dot(L, B)), nl));
  return ggx * (0.5 * nl / max(lambdaV + lambdaL, 0.0001));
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
  n.xy += 0.28 * lopaLens(disk).xy;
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
  fringe *= 1.0 + 0.06 * uSirenW2.w;
  phase += 0.09 * uSirenW2.y * sin(phase * 2.0);
  vec3 bands = mix(spectralBands(phase, fringe, aa), vec3(0.37, 0.33, 0.43),
                   smoothstep(1.05, 2.6, pixelSpan));
  float troughs = 1.0 - max(bands.r, max(bands.g, bands.b));
  float stars = dewPoints(gl_FragCoord.xy / uPixelRatio, 7.4, 0.81, clock) * troughs;
  float limb = 1.0 - smoothstep(0.963, 1.0, rn);
  float gloss = pow(max(dot(n, vec3(-0.31, 0.44, 0.842)), 0.0), 16.0);
  float holdBack = 1.0 - uMetalGeomLink * smoothstep(0.02, 0.69, strokeEnergy) * 0.56;
  return limb * holdBack * (bands * (1.14 + gloss * 0.23) + vec3(0.65, 0.83, 1.0) * stars * 0.63);
}
#endif

vec4 akashaField(vec2 uv) {
  return uHasAkasha > 0.5 ? textureLod(uAkasha, uv, 0.0) : vec4(0.0);
}

vec3 yantraLight(vec4 acc) {
  return (acc.r * uColA + acc.g * uColB + acc.b * uColS + acc.a * uColP) * uInvHdr * uExposure;
}

#ifdef ENABLE_METALS
vec3 evalStudioMetalEnv(vec3 R, vec2 sampleUv, float rough) {
  rough *= 1.0 - 0.075 * uSirenW2.y;
  vec3 reflected = vec3(0.0);
  if (uBgActive > 0.5) {
    reflected += textureLod(uBgTex, clamp(sampleUv + R.xy * 0.22, 0.01, 0.99), 0.0).rgb;
  }
#ifdef ENABLE_FLUID_SCENE
  if (uFluidMode != 0) {
    vec4 ink = fluidDye(clamp(sampleUv + R.xy * 0.14, 0.01, 0.99));
    reflected += ink.rgb * min(uFluidStrength, 1.5);
  }
#endif
  if (uMetalGeomLink > 0.0) {
    vec2 uv = clamp(sampleUv + R.xy * 0.048, 0.01, 0.99);
    vec2 px = (0.65 + rough * 4.0) / uRes;
    vec4 acc = textureLod(uAccum, uv, 0.0) * 0.40;
    acc += 0.15 * (textureLod(uAccum, uv + px, 0.0) + textureLod(uAccum, uv - px, 0.0)
                 + textureLod(uAccum, uv + vec2(px.x, -px.y), 0.0)
                 + textureLod(uAccum, uv - vec2(px.x, -px.y), 0.0));
    reflected += yantraLight(acc) * uMetalGeomLink;
  }
  // An unlit obsidian wall to the right, a low lamp to the left and a skylight above.
  float fill = pow(1.0 - 0.94 * smoothstep(0.02, 0.86, R.x - R.y * 0.34), uMetalContrast);
  vec3 lamp = normalize(vec3(-0.67, -0.34, 0.71) + 0.12 * vMetalKey.xyz);
  vec3 moon = normalize(vec3(0.14, 0.85, 0.51) + 0.09 * vMetalRim.xyz);
  float key = pow(max(dot(R, lamp), 0.0), mix(55.0, 6.0, rough));
  float rim = pow(max(dot(R, moon), 0.0), mix(26.0, 4.0, rough));
  vec3 env = vec3(0.003, 0.004, 0.008) + fill * (0.085 + reflected * (1.0 - rough * 0.62));
  env += vec3(1.0, 0.54, 0.20) * (1.65 * key * lampFlicker(0.37));
  env += vec3(0.48, 0.70, 1.0) * (0.96 * rim);
  // Subtractive prism tint keeps specular energy bounded.
  vec3 fringe = 0.5 + 0.5 * cos(8.0 * R.z + vec3(-1.6, 0.0, 1.6));
  return env * (1.0 - 0.085 * uSirenW2.w * fringe);
}

// Planck radiance ratios, with a warm display grade at the two temperature limits.
vec3 thermalCrest(float crest, float strokeEnergy) {
  float heat = smoothstep(0.57, 1.48, uVak * 0.66 + min(1.0, uFluidStrength) * 0.50
                       + (1.0 - exp(-strokeEnergy)) * 0.72);
  float strength = heat * smoothstep(0.53, 1.0, crest);
  if (strength < 0.001) return vec3(0.0);
  float kelvin = mix(2200.0, 4200.0, heat);
  vec3 radiance = pow(vec3(650.0) / RGB_NM, vec3(5.0)) / (exp(1.438777e7 / (RGB_NM * kelvin)) - 1.0);
  vec3 rgb = clamp(radiance / radiance.r, vec3(1.0, 0.36, 0.05), vec3(1.0, 0.88, 0.55));
  return rgb * (0.14 * strength);
}

vec3 finishMetal(vec3 plate, float strokeEnergy) {
  float peak = max(plate.r, max(plate.g, plate.b));
  float headroom = mix(0.90, 0.20, uMetalGeomLink * smoothstep(0.018, 0.52, strokeEnergy));
  return plate / (1.0 + peak / headroom);
}

// The deepest cut of nine overlapping spherical punches defines the concave surface.
vec3 hammerDents(vec2 q) {
  vec2 cell = floor(q), local = fract(q);
  vec3 dent = vec3(0.0);
  for (int j = -1; j <= 1; ++j) {
    for (int i = -1; i <= 1; ++i) {
      vec2 k = vec2(float(i), float(j)), id = cell + k;
      vec2 d = local - k - 0.2 - 0.6 * vec2(paperHash(id + 7.3), paperHash(id - 2.8));
      float z = sqrt(max(1.44 - dot(d, d), 0.0));
      float depth = z - (0.89 + 0.12 * paperHash(id + 4.6));
      if (depth > dent.z) dent = vec3(-d / z, depth);
    }
  }
  return dent;
}

vec3 evalSanctumSurface(vec2 p, vec2 sampleUv, float strokeEnergy) {
  vec2 relief = clamp(vec2(dFdx(strokeEnergy), dFdy(strokeEnergy)), -1.0, 1.0) * uMetalGeomLink;
  vec2 surface = p * uMetalScale;
  vec3 V = normalize(vec3(-0.18 * p, 1.0));
  bool stone = uMetalMode == 7;
  vec2 bands = chakraBands((p.y + 0.82) / 1.64, clamp(4.27 * fwidth(p.y), 0.012, 0.16));
  vec3 dent = hammerDents(surface * (stone ? 39.0 : 17.0));
  float grain = paperNoise(surface * 131.0);
  vec2 mineral = vec2(dFdx(grain), dFdy(grain));
  vec2 slope = p * (stone ? vec2(0.42, 0.36) : vec2(0.31, 0.16)) - mineral * 0.13 - relief * 0.32;
  slope += dent.xy * (stone ? 0.55 * bands.x : 0.72);
  vec3 N = normalize(vec3(slope + 0.42 * lopaLens(p).xy, 1.0));
  float nv = clamp(dot(N, V), 0.001, 1.0);
  vec3 R = reflect(-V, N);
  vec3 env = evalStudioMetalEnv(R, sampleUv, 0.045 + 0.42 * uMetalRough);
  vec3 plate;
  if (stone) {
    // Dielectric oil, n = 1.47. Transmission through both interfaces attenuates the stone.
    float coat = fresnelConductor(nv, vec3(1.47), vec3(0.0)).r;
    vec3 granite = krishnaShila(surface * 167.0, grain * 0.42);
    vec3 oiled = env * coat + granite * ((1.0 - coat) * (1.0 - coat));
    vec3 copper = env * fresnelConductor(nv, CU_N, CU_K) * (0.68 + 0.46 * bands.y);
    plate = mix(oiled, copper, bands.x);
  } else {
    float cavity = smoothstep(0.065, 0.30, dent.z);
    float patina = cavity * smoothstep(0.27, 0.77, paperNoise(surface * 5.3) + grain * 0.16);
    vec3 brass = fresnelConductor(nv, BRASS_N, BRASS_K);
    vec3 oxidized = mix(brass, vec3(0.038, 0.12, 0.091), patina);
    vec3 fire = vec3(1.0, 0.39, 0.075) * lampFlicker(1.12)
              * pow(max(dot(R, normalize(vec3(0.46, -0.53, 0.70))), 0.0), 24.0);
    plate = (env + fire) * oxidized * (1.0 - cavity * 0.37);
  }
  float crest = (1.0 - smoothstep(0.0, 0.13, dent.z)) * (stone ? bands.x : 1.0);
  return finishMetal(plate + thermalCrest(crest, strokeEnergy), strokeEnergy);
}

vec3 evalMetallicBackground(vec2 p, float r, float theta, vec2 sampleUv, vec2 nn, float strokeEnergy) {
  if (uMetalMode >= 7) return evalSanctumSurface(p, sampleUv, strokeEnergy);
  float clock = uTime * uMetalSpeed;
  if (uMetalMode == 6) return evalChromaSphere(p, r, theta, clock + uMetalPhase, strokeEnergy);
  float link = uMetalGeomLink;
  theta = r > 0.0001 ? theta : 0.0;
  float gField = 0.0;
  vec2 gGrad = vec2(0.0);
  if (link > 0.0) {
    vec2 nearAxis = vec2(0.016, 0.0);
    vec2 farAxis = vec2(0.0, 0.048);
    float left = metalAccumEnergy(sampleUv - nearAxis);
    float right = metalAccumEnergy(sampleUv + nearAxis);
    float down = metalAccumEnergy(sampleUv - farAxis);
    float up = metalAccumEnergy(sampleUv + farAxis);
    gField = dot(vec4(left, right, down, up), vec4(0.25));
    gGrad = vec2((right - left) / 0.032, (up - down) / 0.096);
    gGrad /= 9.0 + length(gGrad);
  }

#ifdef ENABLE_FLUID_SCENE
  vec2 flow = uFluidMode != 0 ? clamp(fluidVelocity(sampleUv), -1.5, 1.5) : vec2(0.0);
#else
  vec2 flow = vec2(0.0);
#endif
  vec2 wave = clamp(akashaField(sampleUv).ba, -0.5, 0.5);
  vec2 domain = p;
  if (uMetalMode == 4) {
    domain -= 0.09 * flow + 0.05 * wave;
    domain += vec2(0.065 * sin(p.y * 3.6 + clock * 0.29), 0.046 * cos(p.x * 4.7 - clock * 0.34));
  }
  // The chosen finish overlays each material's own larger-scale relief.
  int pattern = uMetalMode == 1 ? 1 : uMetalMode == 2 ? 4 : uMetalMode == 3 ? 3
              : uMetalMode == 4 ? 2 : uMetalTex;
  MetalSurface surface = metalMicrotexture(domain, r, theta, clock, gField * link, pattern);
  if (uMetalTex != pattern) {
    MetalSurface finish = metalMicrotexture(p, r, theta, clock, gField * link, uMetalTex);
    surface.dN += finish.dN * (uMetalMode == 3 ? 0.035 : 0.18);
    surface.roughness += finish.roughness * 0.23;
  }
  float lobes = uSymOrder * theta - clock * 0.22;
  float symmetryFade = smoothstep(0.03, 0.36, r);
  float interference = 0.58 * cos(lobes + 0.42 * nn.x) * symmetryFade
                     + 0.42 * sin(4.3 * r - clock * 0.35 + 0.57 * nn.y);
  vec2 relief = gGrad * 1.38 + vec2(cos(theta), sin(theta)) * interference * 0.19 * symmetryFade;
  vec2 slope = p * (-0.38 / (1.0 + r * 0.32)) - relief * link - surface.dN;
  if (uMetalMode == 3) slope += wave * 1.75 + flow * 0.19;
  vec3 N = normalize(vec3(slope + 0.42 * lopaLens(p).xy, 1.0));
  vec3 V = normalize(vec3(-0.18 * p, 1.0));
  vec3 R = reflect(-V, N);
  float nv = clamp(dot(N, V), 0.001, 1.0);
  float rough = clamp(uMetalRough * 0.85 + surface.roughness, 0.04, 0.90);
  float crest = clamp(0.5 + 0.5 * surface.h + link * gField * 0.24, 0.0, 1.0);
  vec3 eta = FE_N, kappa = FE_K;
  vec3 attenuation = vec3(1.0);
  float nFilm = 1.0, thickness = 0.0;
  if (uMetalMode == 1) {
    float bronze = smoothstep(-0.34, 0.04, surface.h + 0.12 * gField * link);
    eta = mix(FE_N, CU_N, bronze * 0.84);
    kappa = mix(FE_K, CU_K, bronze * 0.84);
    attenuation = mix(vec3(0.18, 0.19, 0.21), vec3(0.89, 0.63, 0.32), bronze);
    crest = bronze;
  } else if (uMetalMode == 2) {
    eta = BI_N;
    kappa = BI_K;
    nFilm = 2.45;
    thickness = 42.0 + (94.0 + 196.0 * uMetalSpan) * surface.h
              + 16.0 * sin(clock * 0.25 + uMetalPhase) + 10.0 * gField * link;
  } else if (uMetalMode == 3) {
    eta = HG_N;
    kappa = HG_K;
    rough = 0.04;
  } else if (uMetalMode == 4) {
    float aa = clamp(fwidth(surface.h) * 0.55, 0.055, 0.48);
    float copper = smoothstep(-aa, aa, surface.h);
    eta = mix(FE_N, CU_N, copper);
    kappa = mix(FE_K, CU_K, copper);
    attenuation = vec3(mix(0.16, 1.0, copper));
    rough = mix(min(rough + 0.27, 0.9), 0.065, copper);
  } else if (uMetalMode == 5) {
    eta = TI_N;
    kappa = TI_K;
    nFilm = 2.40;
    float bath = sin(2.6 * p.y + 1.85 * p.x + clock * 0.31 + uMetalPhase + 0.42 * interference);
    float voltage = mix(15.0, 90.0, clamp(0.5 + uMetalSpan * (0.54 * bath + 0.08 * surface.h), 0.0, 1.0));
    thickness = 2.1 * voltage; // nominal anodic growth in nm/V
  }

  thickness *= 1.0 + 0.025 * uSirenW2.w * R.x;
  vec3 F = thickness > 0.0 ? oxideFilm(nv, nFilm, thickness, eta, kappa)
                           : fresnelConductor(nv, eta, kappa);
  vec3 env = evalStudioMetalEnv(R, sampleUv, rough);
  vec3 T = normalize(vec3(surface.tangent, -dot(N.xy, surface.tangent) / N.z));
  vec3 B = cross(N, T);
  float anisotropy = pattern == 0 ? 2.8 : pattern == 2 ? 2.1 : 1.0;
  // Finite angular size of the lights keeps the mercury highlights anti-aliased.
  vec2 alpha = (0.028 + rough * rough) * vec2(anisotropy, 1.0 / anisotropy);
  vec2 viewTerm = vec2(nv, length(vec3(alpha * vec2(dot(V, T), dot(V, B)), nv)));
  vec3 key = vMetalKey.xyz;
  float vh = clamp(dot(V, normalize(V + key)), 0.0, 1.0);
  vec3 keyF = thickness > 0.0 ? oxideFilm(vh, nFilm, thickness, eta, kappa)
                              : fresnelConductor(vh, eta, kappa);
  vec3 direct = vec3(1.0, 0.77, 0.54) * lampFlicker(0.21) * keyF
              * metalSpecular(N, T, B, V, key, alpha, viewTerm) * 0.23;
  direct += F * (vec3(0.52, 0.71, 1.0) * metalSpecular(N, T, B, V, vMetalRim.xyz, alpha, viewTerm) * 0.12
               + vec3(0.06) * metalSpecular(N, T, B, V, vMetalFill.xyz, alpha, viewTerm));
  vec3 plate = attenuation * (env * F + direct) + thermalCrest(crest, strokeEnergy);
  return finishMetal(plate, strokeEnergy);
}
#endif

// Six stratified steps towards the Bindu. The geometry is the occluded light source.
vec3 binduScatter(vec2 uv, float radius, float strokeEnergy) {
  vec2 ray = vec2(0.5) - uv;
  float jitter = paperHash(floor(gl_FragCoord.xy));
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 6; ++i) {
    float f = (float(i) + 0.5 + 0.56 * (jitter - 0.5)) / 6.0;
    sum += textureLod(uAccum, uv + ray * f, 0.0) * (1.0 - 0.55 * f);
  }
  vec3 light = max(yantraLight(sum / 4.35), vec3(0.0));
  float wave = 1.0 + 0.16 * clamp(akashaField(uv).r, -1.0, 1.0);
  float density = (0.035 + 0.12 * uVak) * (1.0 + 0.56 * clamp(uBinduGlow, 0.0, 1.0));
  float falloff = exp(-1.15 * radius) / (1.0 + 3.0 * strokeEnergy);
  return (light / (1.0 + light)) * (wave * density * falloff);
}

#ifdef ENABLE_OPTICS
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
#endif
float tibDot(vec2 q, float aa, float density) {
  vec2 id = floor(q);
  vec2 jitter = vec2(paperHash(id + 19.0), paperHash(id + 73.0)) - 0.5;
  float d = length(fract(q) - 0.5 - jitter * 0.32);
  float core = 1.0 - smoothstep(0.04, 0.04 + min(aa, 0.15), d);
  float halo = 1.0 - smoothstep(0.04, 0.23, d);
  return step(1.0 - density, paperHash(id + 41.0)) * (core + 0.22 * halo);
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

#ifdef ENABLE_FLUID_SCENE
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
#endif

void main() {
  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 p = (vUv - 0.5) * aspect * 2.0;
  float rOrig = length(p);

  vec2 refraction = vec2(0.0);
  vec2 backgroundUv = vUv;
  vec2 backgroundP = p;
  float backgroundR = rOrig;
#ifdef ENABLE_FLUID_SCENE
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
#endif

  // Keep sacred geometry razor-sharp and undistorted (only ultra-subtle 2% liquid breath),
  // while Fluid Dynamics refracts the background and flows vividly around & along the crisp lines!
  float lensRing = 0.0;
#ifdef ENABLE_FLUID_SCENE
  float geomWarpMix = uFluidMode != 0 ? clamp(0.03 * min(uFluidRefract, 1.0), 0.0, 0.04) : 0.0;
  vec2 geomP = mix(p, backgroundP, geomWarpMix);
#else
  vec2 geomP = p;
#endif
#ifdef ENABLE_OPTICS
  vec2 q = warpCoord(geomP, lensRing);
#else
  vec2 q = geomP;
#endif
  vec2 sampleUv = (q / (aspect * 2.0)) + 0.5;
  float inBounds = step(0.0, sampleUv.x) * step(sampleUv.x, 1.0) * step(0.0, sampleUv.y) * step(sampleUv.y, 1.0);

  // Optional prism dispersion with a radial Cauchy offset per color channel.
  vec4 acc;
#ifdef ENABLE_OPTICS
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
#else
  acc = texture(uAccum, clamp(sampleUv, 0.001, 0.999)) * uInvHdr * uExposure * inBounds;
#endif
  float EA = max(acc.r, 0.0);
  float EB = max(acc.g, 0.0);
  float ES = max(acc.b, 0.0);
  float EP = max(acc.a, 0.0); // Independent fourth channel for peripheral geometry.

  float r = length(q);
  bool neuralActive = uNeuralAmt > 0.002;
#ifdef ENABLE_OPTICS
  bool iridescenceActive = uIridescence > 0.001;
#else
  const bool iridescenceActive = false;
#endif
#ifdef ENABLE_METALS
  bool metalActive = uMetalMode != 0 && uMetalAmt > 0.002;
#else
  const bool metalActive = false;
#endif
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
#ifdef ENABLE_OPTICS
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
#endif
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

#ifdef ENABLE_LINE_ALGOS
${key & LINE_ALGOS ? LINE_ALGO_FS : ''}
#endif

#ifdef ENABLE_OPTICS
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
#endif
  }

#ifdef ENABLE_OPTICS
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
#endif
  // Soft pulse at the bindu.
  float bindu = exp(-rOrig * rOrig * 180.0) * uBinduGlow * 1.15 + exp(-rOrig * rOrig * 24.0) * uBinduGlow * 0.22;
  float strokeEnergy = sumE + ES;
  float metalAmt = 0.0;
  vec3 metalLin = vec3(0.0);
  bool horizonActive = uHorizonGain > 0.001 && uHorizonMode > 0.5;
  bool prevHorizonActive = uHorizonMorph < 0.995 && uHorizonGainPrev > 0.001 && uHorizonModePrev > 0.5;
  bool anyHorizonActive = horizonActive || prevHorizonActive;
#ifdef ENABLE_RAIN
  bool gardenHorizon = (horizonActive && uHorizonMode >= 4.5 && uHorizonMode < 5.5)
                    || (prevHorizonActive && uHorizonModePrev >= 4.5 && uHorizonModePrev < 5.5);
  bool nativeRain = gardenHorizon || uLineStyle == 7;
#endif
#ifdef ENABLE_METALS
  float backgroundTheta = (metalActive && uMetalMode < 7) || anyHorizonActive
    ? hexAngle(backgroundP) : 0.0;
  if (metalActive) {
    metalAmt = uMetalAmt;
    metalLin = evalMetallicBackground(backgroundP, backgroundR, backgroundTheta, sampleUv, nn, strokeEnergy);
  }
#endif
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
#ifdef ENABLE_FLUID_SCENE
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
#endif
#ifdef ENABLE_SPECIAL_STYLES
  vec4 raster = uLineStyle == 8 && inBounds > 0.0 ? max(readRasterAccum(sampleUv), 0.0) : vec4(0.0);
#else
  vec4 raster = vec4(0.0);
#endif
  float maskEnergy = max(strokeEnergy, dot(raster, vec4(1.0)));
  float fluidMask = mix(1.0, 0.03, smoothstep(0.015, 0.28, maskEnergy));
  if (uLineStyle != 0) {
    vec2 materialPx = backgroundUv * uRes / uPixelRatio;
#ifdef ENABLE_FLUID_SCENE
    vec3 inkOpticalDepth = uFluidMode >= 5 ? vec3(0.0) : min(
      vec3(1.24, 1.15, 1.05) * (dye.a * 0.48 + luma(dye.rgb) * 0.34 + fluidFiligree * 0.72) * uFluidStrength * fluidMask,
      vec3(0.92)
    );
    // Gold reflections let more washi show through.
    inkOpticalDepth *= 1.0 - clamp(metal * 0.52, 0.0, 0.65);
#else
    vec3 inkOpticalDepth = vec3(0.0);
#endif
    lin = drawMaterial(materialPx, sampleUv, backgroundR, acc, raster, inBounds, strokeEnergy, crossE,
                       bindu, geomLin, inkOpticalDepth, metalLin, metalAmt, metalDelta);
  }

#ifdef ENABLE_SPECIAL_STYLES
  bool paperStyle = uLineStyle == 1;
#else
  const bool paperStyle = false;
#endif
  // Uniform branches skip the sanctuary shading in worlds that leave these controls off.
  if (uDhyanaAmt > 0.001 || uBhairaviAmt > 0.001) {
    float dhyana = uDhyanaAmt > 0.001 ? uDhyanaAmt : 0.0;
    float bhairavi = uBhairaviAmt > 0.001 ? uBhairaviAmt : 0.0;
    dhyana *= 0.32 + 0.68 * dhyana;
    bhairavi *= 0.32 + 0.68 * bhairavi;
    vec3 atmosphere = vec3(0.0);
    if (dhyana > 0.0) atmosphere += dhyanaAtmosphere(backgroundUv, backgroundP) * dhyana;
    if (bhairavi > 0.0) atmosphere += bhairaviAtmosphere(backgroundUv, backgroundP, strokeEnergy) * bhairavi;
    if (paperStyle) {
      lin *= exp(-clamp(luma(atmosphere), 0.0, 0.33) * vec3(0.47, 0.87, 1.09) * fluidMask);
    } else {
      float weight = 1.0 - (1.0 - dhyana) * (1.0 - bhairavi);
      float transmission = 1.0 - 0.64 * weight * fluidMask;
      lin = lin * transmission + atmosphere * fluidMask * (weight / (dhyana + bhairavi));
      bareGain *= transmission;
    }
  }

#ifdef ENABLE_RAIN
  vec2 screenPx = gl_FragCoord.xy / uPixelRatio;
  vec3 rain = nativeRain ? starlightRain(screenPx, uTime) : vec3(0.0);
#endif
  // Sample the modular, lazy-compiled & GPU neurally fused HDR background texture (fluid-refracted!)
  if (uBgActive > 0.5) {
    vec2 bgSampleUv = mix(vUv, backgroundUv, 0.24);
    float vakBgScale = mix(0.20, 1.0, smoothstep(0.08, 0.68, uVak));
    vec3 rawBg = max(texture(uBgTex, bgSampleUv).rgb, vec3(0.0));
    vec3 bgCol = (rawBg / (1.0 + rawBg * 0.42)) * mix(0.32, 1.0, fluidMask) * vakBgScale;
    if (paperStyle) {
      lin *= exp(-min(bgCol, vec3(0.55)));
    } else {
      // The plate already reflects the sky. Account for the occluded background
      // in the metal delta so the phosphor attachment still receives the full sky.
      vec3 blocked = bgCol * (uMetalMode == 6 ? 0.0 : metalAmt * 0.92);
      lin += bgCol - blocked;
      metalDelta = metalDelta * bareGain - blocked;
      bareGain = vec3(1.0);
    }
  }
#ifdef ENABLE_RAIN
  if (uLineStyle == 7) lin += rain * (gardenHorizon ? 0.14 : 0.65) * fluidMask;
#endif

#ifdef ENABLE_FLUID_SCENE
  if ((uFluidMode == 1 || uFluidMode == 2) && !paperStyle) {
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
  } else if (!paperStyle && (uFluidMode == 3 || uFluidMode == 4)) {
    float shortEdge = min(uRes.x, uRes.y);
    vec2 fluidP = (rasterUv - 0.5) * uRes / shortEdge;
    vec3 wake = uFluidMode == 3 ? hexapoolWake(fluidP, dye) : chromaWake(vUv, fluidP, dye);
    float strength = clamp(uFluidStrength * 1.35, 0.0, 1.20);
    lin += wake * strength * fluidMask;
  } else if (uFluidMode >= 5) {
    vec2 fluidP = (backgroundUv - 0.5) * uRes / min(uRes.x, uRes.y);
    vec3 wake = sanctumWake(fluidP, dye) * min(uFluidStrength, 1.25) * fluidMask;
    if (paperStyle) {
      lin *= exp(-min(luma(wake), 0.32) * vec3(0.57, 0.91, 1.13));
    } else {
      lin += wake;
    }
  }
#endif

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

    if (paperStyle) {
      vec3 ink = 0.76 * (1.0 - pigment * breath);
      lin *= exp(-opacity * ink - 0.25 * ember.bgr);
    } else {
      lin += pigment * (0.68 * opacity * breath) + ember;
    }
  }

#ifdef ENABLE_RAIN
  if (uFloraAmt > 0.001) {
    float strokeQuiet = 1.0 - smoothstep(0.02, 0.42, maskEnergy);
    float amount = uFloraAmt * mix(0.22, 1.0, strokeQuiet);
    float frameRadius = length((vUv - 0.5) * uRes / min(uRes.x, uRes.y));
    float skyPeriphery = mix(0.22, 1.0, smoothstep(0.18, 0.46, frameRadius));
    vec3 showers = (nativeRain ? rain * 0.25 : starlightRain(screenPx, uTime) * 0.72) * skyPeriphery;
    vec4 glint = floraSpark(screenPx, uTime);
    glint *= skyPeriphery * 0.42;
    if (paperStyle) {
      float stain = amount * min(luma(showers) * 0.85, 0.20);
      float leaf = amount * min(max(glint.r, max(glint.g, glint.b)), 0.52);
      float glintCore = amount * glint.a * 0.72;
      lin = mix(lin, vec3(0.30, 0.22, 0.14), stain);
      lin = mix(lin, vec3(0.92, 0.76, 0.48), leaf);
      lin = mix(lin, vec3(1.0, 0.985, 0.92), glintCore);
      bareGain *= (1.0 - stain) * (1.0 - leaf) * (1.0 - glintCore);
    } else {
      lin += (showers + glint.rgb * 0.68) * amount;
    }
  }
#endif

  // Soft radial vignette.
  if (!paperStyle) {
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

    if (paperStyle) {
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

  if (!paperStyle) lin += binduScatter(vUv, rOrig, strokeEnergy);

  // Quiet area behind the logo.
  if (uRestDisk > 0.001) {
    vec2 dp = (vUv - vec2(0.5, 0.48)) * uRes;
    float rx = uRestRadius * 1.15;
    float ry = uRestRadius * 0.92;
    float dr = length(vec2(dp.x / max(rx, 1.0), dp.y / max(ry, 1.0)));
    float rest = (1.0 - smoothstep(0.42, 1.0, dr)) * uRestDisk;
    vec3 restCol = paperStyle ? materialLinear(vec3(239.0, 231.0, 214.0) / 255.0) : uBaseCol * 0.85;
    lin = mix(lin, restCol, rest);
    bareGain *= 1.0 - rest;
  }

  fragColor = vec4(max(lin, vec3(0.0)), 1.0);
#ifdef ENABLE_METALS
  fragBare = vec4(max(lin - metalDelta * bareGain, vec3(0.0)), 1.0);
#endif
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
  // True filmic asymptotic soft-knee tonemap: preserves vivid jewel color & line structure without flat-white clipping
  vec3 mapped = (x * (1.12 + 0.18 * x)) / (1.0 + 1.08 * x + 0.22 * x * x);
  vec3 outC = max(agxOut * mapped, vec3(0.0));
  float peak = max(outC.r, max(outC.g, outC.b));
  float roll = smoothstep(0.82, 1.30, peak);
  return mix(outC, vec3(dot(outC, vec3(0.28, 0.56, 0.16))), roll * 0.18);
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

const bootBatches = new WeakMap();

function startBatch(canvas, warmOnly) {
  if (bootBatches.has(canvas)) return bootBatches.get(canvas);
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  if (warmOnly && !parallel) return null;
  const sources = [
    [SEG_VS, SEG_FS], [CIR_VS, CIR_FS], [SCENE_VS, SCENE_FS(0)],
    [FULL_VS, HIST_FS], [FULL_VS, BRIGHT_FS], [FULL_VS, BLUR_FS],
    [FULL_VS, FINAL_FS], [BG_VS, AKASHA_WAVE_FS],
    [FULL_VS, THANGKA_EDGE_FS], [BG_VS, BG_FUSE_FS],
  ];
  const programs = sources.map(([vs, fs]) => linkProg(gl, vs, fs));
  gl.flush();
  const batch = { gl, parallel, programs };
  bootBatches.set(canvas, batch);
  return batch;
}

// Menu warm-up only submits work. The viewer owns validation and resource allocation.
export function warmNeuralRenderer(canvas) {
  startBatch(canvas, true);
}

export async function prepareNeuralRenderer(canvas) {
  const batch = startBatch(canvas, false);
  if (!batch?.parallel) return;
  const { gl, parallel, programs } = batch;
  while (!gl.isContextLost() && !programs.every(p => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) {
    await new Promise(requestAnimationFrame);
  }
}

// Keep the synchronous API for embedders such as Sefirot.
export function maakNeuralRenderer(canvas, { singleFrame = false } = {}) {
  const batch = startBatch(canvas, false);
  if (!batch) return null;
  bootBatches.delete(canvas);
  const { gl, parallel, programs } = batch;
  if (gl.isContextLost()) return null;
  try {
    programs.forEach(p => checkLink(gl, p));
  } catch (error) {
    programs.forEach(p => gl.deleteProgram(p));
    throw error;
  }
  const [baseSeg, baseCir, sceneBaseProg, histProg, brightProg, blurProg, finalProg,
    akashaProg, edgeProg, bgFuseProg] = programs;
  const ready = p => singleFrame || !parallel || gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR);
  const extFloat = gl.getExtension('EXT_color_buffer_float');
  const extHalf = gl.getExtension('EXT_color_buffer_half_float');
  const extLinear = gl.getExtension('OES_texture_float_linear') || gl.getExtension('OES_texture_half_float_linear');
  const extDbgGpu = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuRenderer = extDbgGpu ? (gl.getParameter(extDbgGpu.UNMASKED_RENDERER_WEBGL) || '') : (gl.getParameter(gl.RENDERER) || '');
  const gpuVendor = extDbgGpu ? (gl.getParameter(extDbgGpu.UNMASKED_VENDOR_WEBGL) || '') : (gl.getParameter(gl.VENDOR) || '');
  const gpuDiscrete = /NVIDIA|RTX|GTX|GeForce|Radeon RX|Radeon Pro|Apple M[1-9]/i.test(gpuRenderer)
    && !/SwiftShader|Microsoft Basic/i.test(gpuRenderer);
  const gpuInfo = Object.freeze({
    renderer: String(gpuRenderer || 'WebGL2 GPU'),
    vendor: String(gpuVendor || ''),
    isDiscrete: gpuDiscrete,
    powerPreference: 'high-performance',
    maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    floatHdr: Boolean(extFloat || extHalf),
  });
  const maxTextureSize = gpuInfo.maxTextureSize;
  let useFloat = Boolean(extFloat || extHalf);
  let fboInternal = useFloat ? gl.RGBA16F : gl.RGBA8;
  let fboType = useFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  let hdrScale = useFloat ? 1.0 : 0.06;
  const filterLinear = (!useFloat || extLinear || gl.RGBA16F) ? gl.LINEAR : gl.NEAREST;

  const bgFamilyCache = new Map();
  const specializeMasters = /D3D11|Direct3D11/i.test(gpuRenderer);
  function getBgFamilyProg(fam, mode) {
    if (!fam) return null;
    const key = specializeMasters && mode >= 38.5 ? Math.round(mode) : fam;
    const cached = bgFamilyCache.get(key);
    if (cached === null || cached?.u) return cached;
    try {
      let prog = cached?.prog;
      if (!prog) {
        const source = key === fam ? HORIZON_FAMILY_SOURCES[fam] : specializeMaster(fam, key);
        if (!source) return null;
        prog = linkProg(gl, BG_VS, source);
        bgFamilyCache.set(key, { prog });
      }
      if (!ready(prog)) return null;
      checkLink(gl, prog);
      const u = getU(prog, [
        'uRes', 'uPixelRatio', 'uTime', 'uMode', 'uGain', 'uSymOrder', 'uFluidMode',
        'uPaper', 'uStrokeEnergy', 'uColA', 'uColB', 'uColCross', 'uNeuralZ0', 'uNeuralZ1',
        'uPaniniA', 'uPaniniB', 'uPaniniC', 'uPaniniD',
        'uPaniniPrevA', 'uPaniniPrevB', 'uPaniniPrevC', 'uPaniniPrevD', 'uSutraMorph',
        'uSirenW0', 'uSirenW1', 'uSirenW2', 'uSirenW3', 'uLopaVec',
        'uAkasha', 'uGeomAccum', 'uHasAkasha', 'uVak', 'uStutiChakra',
      ]);
      if (mode >= 73.5) u.uCam4D = gl.getUniformLocation(prog, 'uCam4D');
      if (fam === 'ekatvaB') {
        u.uStyleDNA0 = gl.getUniformLocation(prog, 'uStyleDNA0');
        u.uStyleDNA1 = gl.getUniformLocation(prog, 'uStyleDNA1');
      }
      const entry = { prog, u };
      bgFamilyCache.set(key, entry);
      return entry;
    } catch (err) {
      console.warn('[horizon-shaders] failed to compile family:', fam, err);
      gl.deleteProgram(bgFamilyCache.get(key)?.prog ?? null);
      bgFamilyCache.set(key, null);
      return null;
    }
  }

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
  let akashaTgt = null, akashaIdx = 0, akashaReset = false, akashaDt = 0;
  let bgTgtA = null, bgTgtB = null, bgTgtT = null, bgTgtOut = null, bgW = 0, bgH = 0;
  let histTgt = [null, null], histIdx = 0, histClearPending = true;
  let bloomH1 = null, bloomH2 = null, bloomQ1 = null, bloomQ2 = null;
  let fboW = 0, fboH = 0;
  let fluid = null;
  let fluidUnavailable = false;
  let pendingFluid = null;
  const fluidOptions = { restoreState: false };

  // fluid-sim builds all passes synchronously and reflects uniforms immediately after
  // each link. Give just that constructor a local context adapter. It records sampler
  // assignments and defers reflection until the entire batch has actually linked.
  // Never patch the canvas context or use a pending program for a draw.
  function startFluidBatch() {
    const passes = [];
    const declared = new Map();
    const adapter = {
      shaderSource(shader, source) {
        gl.shaderSource(shader, source);
        // Fluid passes declare scalar, vector and sampler uniforms, sometimes in lists.
        const names = [];
        for (const match of source.matchAll(/uniform\s+(?:(?:lowp|mediump|highp)\s+)?\w+\s+([^;]+);/g)) {
          for (const name of match[1].split(',')) names.push(name.trim());
        }
        declared.set(shader, names);
      },
      attachShader(program, shader) {
        gl.attachShader(program, shader);
        if (!declared.has(program)) declared.set(program, []);
        declared.get(program).push(...declared.get(shader));
      },
      getShaderParameter(shader, param) {
        return param === gl.COMPILE_STATUS || gl.getShaderParameter(shader, param);
      },
      linkProgram(program) {
        gl.linkProgram(program);
        passes.push({ program, uniforms: [] });
      },
      getProgramParameter(program, param) {
        if (param === gl.LINK_STATUS) return true; // validated by checkLink below
        if (param === gl.ACTIVE_UNIFORMS) return declared.get(program).length;
        return gl.getProgramParameter(program, param);
      },
      useProgram() {},
      getActiveUniform: (program, i) => ({ name: declared.get(program)[i] }),
      getUniformLocation(program, name) {
        const ref = { name, location: null };
        passes[passes.length - 1].uniforms.push(ref);
        return ref;
      },
      uniform1i(ref, unit) { ref.unit = unit; },
    };
    const context = new Proxy(adapter, {
      get(target, name) {
        if (Object.hasOwn(target, name)) return target[name];
        const value = gl[name];
        if (typeof value !== 'function') return value;
        return target[name] = value.bind(gl);
      },
    });
    const sim = maakFluidSim(context, { useFloat, maxTextureSize, restoreState: false });
    function finish() {
      if (!passes.every(pass => ready(pass.program))) return false;
      for (const { program, uniforms } of passes) {
        checkLink(gl, program);
        gl.useProgram(program);
        for (const ref of uniforms) {
          ref.location = gl.getUniformLocation(program, ref.name);
          if (ref.unit !== undefined) gl.uniform1i(ref.location, ref.unit);
        }
      }
      for (const name of Object.keys(adapter)) delete adapter[name];
      adapter.uniform1i = (u, a) => gl.uniform1i(u?.location ?? null, a);
      adapter.uniform1f = (u, a) => gl.uniform1f(u?.location ?? null, a);
      adapter.uniform2f = (u, a, b) => gl.uniform2f(u?.location ?? null, a, b);
      adapter.uniform3f = (u, a, b, c) => gl.uniform3f(u?.location ?? null, a, b, c);
      adapter.uniform4f = (u, a, b, c, d) => gl.uniform4f(u?.location ?? null, a, b, c, d);
      return true;
    }
    return { sim, finish };
  }

  function disableFluid(error) {
    fluidUnavailable = true;
    console.warn('Fluid simulation disabled:', error);
    destroyFluid();
  }

  function destroyFluid() {
    try {
      pendingFluid?.sim.destroy();
      pendingFluid = null;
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
    akashaReset = true;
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
  const baseStrokes = { segProg: baseSeg, cirProg: baseCir,
    uSeg: getU(baseSeg, strokeUniforms), uCir: getU(baseCir, strokeUniforms) };
  let styledStrokes = null;
  function strokesFor(style) {
    if (!specialStyle(style)) return baseStrokes;
    if (!styledStrokes) {
      styledStrokes = {
        segProg: linkProg(gl, SEG_VS, variantSource(SEG_FS, SPECIAL_STYLES)),
        cirProg: linkProg(gl, CIR_VS, variantSource(CIR_FS, SPECIAL_STYLES)),
      };
    }
    const pair = styledStrokes;
    if (pair.failed) return baseStrokes;
    if (!pair.uSeg) {
      if (!ready(pair.segProg) || !ready(pair.cirProg)) return baseStrokes;
      try {
        checkLink(gl, pair.segProg);
        checkLink(gl, pair.cirProg);
      } catch (error) {
        pair.failed = true;
        console.error('Stroke variant failed', error);
        return baseStrokes;
      }
      pair.uSeg = getU(pair.segProg, strokeUniforms);
      pair.uCir = getU(pair.cirProg, strokeUniforms);
    }
    return pair;
  }

  const sceneUniforms = [
    'uAccum', 'uPaint', 'uMap', 'uThangka', 'uThangkaEdge', 'uThangkaBaked',
    'uFloraTex', 'uHasFloraTex', 'uBgTex', 'uBgActive', 'uAkasha', 'uHasAkasha', 'uVak',
    'uRes', 'uPaintCover', 'uThangkaCover', 'uExposure', 'uInvHdr', 'uTime',
    'uSymOrder', 'uNeuralAmt', 'uNeuralSeed', 'uPaintReveal', 'uPaintStrength',
    'uThangkaReveal', 'uThangkaStrength', 'uThangkaEdgeFire', 'uThangkaPeriphery',
    'uHorizonMode', 'uHorizonGain', 'uHorizonModePrev', 'uHorizonGainPrev', 'uHorizonMorph', 'uParallax', 'uRestDisk', 'uRestRadius', 'uBinduGlow',
    'uDhyanaAmt', 'uBhairaviAmt', 'uStutiChakra', 'uHexTunnelAmt', 'uHexTunnelKind',
    'uBaseCol', 'uColA', 'uColB', 'uColS', 'uColP', 'uColCross',
    'uMetalMode', 'uMetalTex', 'uMetalAmt', 'uMetalRough', 'uMetalContrast', 'uMetalSpeed',
    'uSirenW2', 'uLopaVec', 'uLineZ0', 'uLineZ1', 'uLineColorAlgo', 'uLineColorQuant', 'uMetalSpan', 'uMetalGeomLink', 'uMetalScale', 'uMetalPhase',
    'uVortexAmt', 'uInversionAmt', 'uKaleidoFold', 'uGravityLens', 'uDispersion', 'uIridescence',
    'uCymaticAmt', 'uCymaticMode', 'uCausticsAmt', 'uFloraAmt', 'uFieldWarp',
    'uFluidDye', 'uFluidVel', 'uFluidMode', 'uFluidPacked', 'uFluidStrength', 'uFluidRefract',
    'uLineStyle', 'uLineWidth', 'uLineGrain', 'uLineFlow', 'uPixelRatio',
  ];
  let activeScene = { key: 0, prog: sceneBaseProg, u: getU(sceneBaseProg, sceneUniforms) };
  const scenes = new Map([[0, activeScene]]);
  const failedScenes = new Set();

  function selectScene(key) {
    if (key === activeScene.key || failedScenes.has(key)) return activeScene;
    let entry = scenes.get(key);
    if (!entry) {
      // Keep the base and the currently displayed scene resident, even during rapid switching.
      if (scenes.size >= 8) {
        for (const [id, old] of scenes) {
          if (!id || old === activeScene) continue;
          gl.deleteProgram(old.prog);
          scenes.delete(id);
          break;
        }
      }
      entry = { key, prog: linkProg(gl, SCENE_VS, variantSource(SCENE_FS(key), key)) };
      scenes.set(key, entry);
    }
    if (!entry.u) {
      if (!ready(entry.prog)) return activeScene;
      try {
        checkLink(gl, entry.prog);
        entry.u = getU(entry.prog, sceneUniforms);
      } catch (error) {
        gl.deleteProgram(entry.prog);
        scenes.delete(key);
        failedScenes.add(key);
        console.error('Scene variant failed', key, error);
        return activeScene;
      }
    }
    scenes.delete(key);
    scenes.set(key, entry);
    activeScene = entry;
    return entry;
  }

  const uEdge = getU(edgeProg, ['uTex']);
  const uHist = getU(histProg, ['uPrevHist', 'uScene', 'uFluidVel', 'uFluidPacked', 'uFluidAdvect', 'uDecay', 'uPhosphorP7']);
  const uBright = getU(brightProg, ['uScene', 'uThreshold', 'uKnee']);
  const uBlur = getU(blurProg, ['uTex', 'uDir']);
  const uFinal = getU(finalProg, ['uScene', 'uHist', 'uBloomHalf', 'uBloomQuarter', 'uPhosphorAmt', 'uPhosphorP7', 'uBloomAmt', 'uMasterFade', 'uDisplayMode']);
  const uBgFuse = getU(bgFuseProg, ['uTexA', 'uTexB', 'uTexT', 'uHasA', 'uHasB', 'uHasT', 'uMorph', 'uNeuralFuse', 'uTime', 'uRes', 'uColCross', 'uNeuralZ0', 'uNeuralZ1', 'uAkasha', 'uHasAkasha', 'uVak']);

  const uWave = getU(akashaProg, [
    'uPrev', 'uTexel', 'uTime', 'uDt', 'uImpulsePos', 'uImpulseAmp', 'uBinduAmp', 'uBeatAmp', 'uDamping',
  ]);

  function stepAkasha(opts, dt, time, vak) {
    // RGBA8 cannot store signed potentials or gradients. Leave the field neutral there.
    if (!useFloat) return null;
    if (!akashaTgt) {
      akashaTgt = [createTarget(256, 256, true), createTarget(256, 256, true)];
      if (!useFloat) return null;
    }
    const prev = akashaTgt[akashaIdx];
    const next = akashaTgt[1 - akashaIdx];
    if (akashaReset) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, prev.fbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      akashaReset = false;
      akashaDt = 0;
    }
    // The opening also supplies individual components on its reusable options object.
    const impulse = opts.akashaImpulse;
    const x = bounded(impulse?.x ?? opts.akashaImpX, 0.5, 0, 1);
    const y = bounded(impulse?.y ?? opts.akashaImpY, 0.5, 0, 1);
    const amp = bounded(impulse?.amp ?? opts.akashaImpAmp, 0, -2, 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, next.fbo);
    gl.viewport(0, 0, next.w, next.h);
    gl.useProgram(akashaProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, prev.tex);
    gl.uniform1i(uWave.uPrev, 0);
    gl.uniform2f(uWave.uTexel, 1 / prev.w, 1 / prev.h);
    gl.uniform1f(uWave.uTime, time);
    // Abrupt timestep changes pump energy into short waves even below the CFL limit.
    // Follow sustained refresh-rate changes slowly and freeze exactly on paused frames.
    const ticks = dt > 0 ? Math.max(0.20, Math.min(dt * 60, 1.1)) : 0;
    if (ticks > 0) {
      if (!akashaDt) akashaDt = ticks;
      const limit = 0.004 * akashaDt;
      akashaDt += Math.max(-limit, Math.min(limit, (ticks - akashaDt) * 0.04));
    }
    gl.uniform1f(uWave.uDt, ticks > 0 ? akashaDt : 0);
    gl.uniform2f(uWave.uImpulsePos, x, y);
    gl.uniform1f(uWave.uImpulseAmp, 0.105 * amp);
    gl.uniform1f(uWave.uBinduAmp, 0.003 * vak + 0.006 * bounded(opts.binduGlow, 0, 0, 1));
    gl.uniform1f(uWave.uBeatAmp, 0.046 * bounded(opts.akashaBeat, 0, 0, 1));
    gl.uniform1f(uWave.uDamping, 0.987);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    akashaIdx = 1 - akashaIdx;
    return next.tex;
  }

  function bindAkasha(u, unit, tex, vak) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex || paintTex);
    gl.uniform1i(u.uAkasha, unit);
    gl.uniform1f(u.uHasAkasha, tex ? 1 : 0);
    gl.uniform1f(u.uVak, vak);
  }

  function ensureBgTargets(tw, th, hasB, hasT, isUnified = false) {
    const scale = isUnified ? Math.min(1.0, 1920 / Math.max(tw, th, 1)) : Math.min(0.68, 1024 / Math.max(tw, th, 1));
    const nw = Math.max(160, Math.round(tw * scale));
    const nh = Math.max(90, Math.round(th * scale));
    if (!bgTgtA || bgW !== nw || bgH !== nh) {
      destroyTarget(bgTgtA); destroyTarget(bgTgtB); destroyTarget(bgTgtT); destroyTarget(bgTgtOut);
      bgW = nw; bgH = nh;
      bgTgtA = createTarget(nw, nh, true);
      bgTgtB = bgTgtT = bgTgtOut = null;
    }
    if (hasB) bgTgtB ??= createTarget(nw, nh, true);
    if (hasT) bgTgtT ??= createTarget(nw, nh, true);
    if (hasB || hasT) bgTgtOut ??= createTarget(nw, nh, true);
  }

  function renderOneBg(target, mode, gain, ctx) {
    const fam = horizonFamilyForMode(mode);
    const entry = getBgFamilyProg(fam, mode);
    if (!entry) return false;
    const { prog, u } = entry;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.viewport(0, 0, target.w, target.h);
    gl.useProgram(prog);
    bindAkasha(u, 0, ctx.akashaTex, ctx.vak);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, accumTgt.tex);
    gl.uniform1i(u.uGeomAccum, 1);
    gl.uniform2f(u.uRes, target.w, target.h);
    gl.uniform1f(u.uPixelRatio, dpr * (target.w / Math.max(w, 1)));
    gl.uniform1f(u.uTime, ctx.time);
    gl.uniform1f(u.uMode, mode);
    if (u.uCam4D != null) gl.uniform4fv(u.uCam4D, ctx.cam4D || [0, 0, 1, 0]);
    if (u.uStyleDNA0 != null) gl.uniform4fv(u.uStyleDNA0, ctx.styleDNA0);
    if (u.uStyleDNA1 != null) gl.uniform4fv(u.uStyleDNA1, ctx.styleDNA1);
    gl.uniform1f(u.uStutiChakra, ctx.stutiChakra);
    gl.uniform1f(u.uGain, gain);
    gl.uniform1f(u.uSymOrder, ctx.symOrder);
    gl.uniform1f(u.uFluidMode, ctx.fluidMode);
    gl.uniform1f(u.uPaper, ctx.paper ? 1 : 0);
    gl.uniform1f(u.uStrokeEnergy, ctx.strokeEnergy);
    gl.uniform3f(u.uColA, ctx.colA[0], ctx.colA[1], ctx.colA[2]);
    gl.uniform3f(u.uColB, ctx.colB[0], ctx.colB[1], ctx.colB[2]);
    gl.uniform3f(u.uColCross, ctx.colCross[0], ctx.colCross[1], ctx.colCross[2]);
    gl.uniform4f(u.uNeuralZ0, ctx.z0[0], ctx.z0[1], ctx.z0[2], ctx.z0[3]);
    gl.uniform4f(u.uNeuralZ1, ctx.z1[0], ctx.z1[1], ctx.z1[2], ctx.z1[3]);
    if (fam === 'panini' || mode >= 38.5) {
      gl.uniform4fv(u.uPaniniB, ctx.pB);
      gl.uniform4fv(u.uPaniniC, ctx.pC);
    }
    if (fam === 'panini') {
      gl.uniform4fv(u.uPaniniA, ctx.pA);
      gl.uniform4fv(u.uPaniniD, ctx.pD);
      gl.uniform4fv(u.uPaniniPrevA, ctx.prevA);
      gl.uniform4fv(u.uPaniniPrevB, ctx.prevB);
      gl.uniform4fv(u.uPaniniPrevC, ctx.prevC);
      gl.uniform4fv(u.uPaniniPrevD, ctx.prevD);
      gl.uniform1f(u.uSutraMorph, ctx.sutraMorph);
      gl.uniform4fv(u.uSirenW0, ctx.sirenW0);
      gl.uniform4fv(u.uSirenW1, ctx.sirenW1);
      gl.uniform4fv(u.uSirenW2, ctx.sirenW2);
      gl.uniform4fv(u.uSirenW3, ctx.sirenW3);
      gl.uniform4fv(u.uLopaVec, ctx.lopaVec);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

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
    const { segProg, cirProg, uSeg, uCir } = strokesFor(lines.style);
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

  // Reuse upload buffers. Missing controls disable both the field and the lens.
  const sirenW0 = new Float32Array(4), sirenW1 = new Float32Array(4);
  const sirenW2 = new Float32Array(4), sirenW3 = new Float32Array(4);
  const lopaVec = new Float32Array(4);
  function readWeights(out, src, min, max) {
    for (let i = 0; i < 4; ++i) out[i] = bounded(src?.[i], 0, min, max);
  }

  function composite(opts = EMPTY_OPTIONS) {
    if (contextLost || !accumTgt || !sceneTgt) return;
    const lines = compositeLines;
    lineSettings(opts, frameLines, lines);
    const { fluidMode = 'uit', fluidPointer = null, qualityMode = qualityTier } = opts;
    const fluidPreset = Object.hasOwn(FLUID_PRESETS, fluidMode) ? FLUID_PRESETS[fluidMode] : FLUID_PRESETS.uit;
    const requestedFluidPass = FLUID_SCENE_MODES[fluidPreset.dyeMode] ?? 0;
    const opticalFluid = requestedFluidPass >= 3;
    const horizonMode = resolveHorizonMode(opts.horizonMode);
    const hexapool = requestedFluidPass === 3 || lines.style === 8 || horizonMode === 6;
    const dhyanaAmt = bounded(opts.dhyanaAmt, 0, 0, 1);
    const bhairaviAmt = bounded(opts.bhairaviAmt, 0, 0, 1);
    const symOrder = bounded(opts.symOrder, hexapool ? 6 : 7, 2, 32);
    const floraAmt = bounded(opts.floraAmt, 0, 0, 1);
    const fluidStrength = bounded(opts.fluidStrength, requestedFluidPass >= 5 ? fluidPreset.strength : 0.78, 0, 4);
    const dt = bounded(opts.dt, 0.016, 0, 0.25);
    readWeights(sirenW0, opts.paniniSirenW0, -64, 64);
    readWeights(sirenW1, opts.paniniSirenW1, -4, 4);
    readWeights(sirenW2, opts.paniniSirenW2, 0, 1);
    readWeights(sirenW3, opts.paniniSirenW3, 0, 1);
    const lopa = opts.paniniLopaVec;
    const mode = bounded(lopa?.[3], 0, 0, 2);
    // Only the discrete mode needs easing. The grammar already interpolates xyz.
    lopaVec[3] = lopaVec[1] > 0 ? mode + (lopaVec[3] - mode) * Math.exp(-10 * dt) : mode;
    lopaVec[0] = bounded(lopa?.[0], 0, -64, 64);
    lopaVec[1] = bounded(lopa?.[1], 0, 0, 1);
    lopaVec[2] = bounded(lopa?.[2], 3, 3, 12);
    const lineColorAlgoId = typeof opts.lineColorAlgo === 'number'
      ? Math.max(0, Math.min(20, Math.round(opts.lineColorAlgo)))
      : (LINE_COLOR_ALGO_IDS[opts.lineColorAlgo] ?? 0);
    const requestedMetal = METAL_MODE_ID.get(opts.metalMode) ?? 0;
    const wantsFluid = !fluidUnavailable && fluidMode !== 'uit' && fluidPreset.enabled && fluidStrength > 0.005;
    const optics = opts.vortexAmt > 0.001 || opts.inversionAmt > 0.001 || opts.kaleidoFold >= 1.5
      || opts.gravityLens > 0.001 || opts.dispersion > 0.001 || opts.iridescence > 0.001
      || opts.cymaticAmt > 0.001 || opts.causticsAmt > 0.001;
    const key = (optics ? OPTICS : 0) | (requestedMetal ? METALS : 0) | (lineColorAlgoId > 0 ? LINE_ALGOS : 0)
      | (wantsFluid ? FLUID_SCENE : 0) | (specialStyle(lines.style) ? SPECIAL_STYLES : 0)
      | (floraAmt > 0.001 || lines.style === 7 ? RAIN : 0);
    const { prog: sceneProg, u: uScene, key: available } = selectScene(key);
    // Unsupported controls stay neutral until this frame can use the matching program.
    if (!(available & SPECIAL_STYLES) && specialStyle(lines.style)) lines.style = 0;
    const metalMode = available & METALS ? requestedMetal : 0;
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
    // Allocate before submitting the scene draw. A framebuffer check immediately
    // after that draw would serialize the following frame with first-use GPU work.
    if (wantsFluid && !fluid && parallel && !singleFrame) {
      try {
        pendingFluid ??= startFluidBatch();
        if (pendingFluid.finish()) {
          fluid = pendingFluid.sim;
          pendingFluid = null;
        }
      } catch (error) {
        disableFluid(error);
      }
    }
    if (wantsFluid && !fluidUnavailable && !pendingFluid && (available & FLUID_SCENE)) {
      try {
        fluid ??= maakFluidSim(gl, { useFloat, maxTextureSize, restoreState: false });
        fluid.resize(w, h);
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
    const vak = bounded(opts.vak, 1, 0, 1);
    const akashaTex = stepAkasha(opts, dt, lines.time, vak);

    // -----------------------------------------------------------------
    // Pass 0.5. Modular lazy-compiled background + GPU Neural Multi-Background Fusion
    // -----------------------------------------------------------------
    const hGainCurr = Number.isFinite(opts.horizonGain) ? opts.horizonGain : horizonMode >= 7 ? 1 : 0;
    const hModePrev = resolveHorizonMode(opts.horizonModePrev, horizonMode);
    const hGainPrev = Number.isFinite(opts.horizonGainPrev) ? opts.horizonGainPrev : 0;
    const hMorphVal = bounded(opts.horizonMorph, 1, 0, 1);
    const nBgModeB = resolveHorizonMode(opts.neuralBgModeB);
    const nBgGainB = bounded(opts.neuralBgGainB, 0, 0, 1.25);
    const nBgFuse = bounded(opts.neuralBgFuse, 0, 0, 1);
    const nBgMix = bounded(opts.neuralBgMix, 0.5, 0, 1);
    const hexTAmt = bounded(opts.hexTunnelAmt, 0, 0, 1.2);
    const hexTKind = bounded(opts.hexTunnelKind, 0, 0, 5);
    const nz0 = opts.neuralZ0 || [0, 0, 0, 0];
    const nz1 = opts.neuralZ1 || [0, 0, 0, 0];
    const pA = opts.paniniA || [6, 1, 2, 1];
    const pB = opts.paniniB || [12, 2.4, 0.62, 1.0];
    const pC = opts.paniniC || [0.52, 0.46, 0.88, 0.48];
    const pD = opts.paniniD || [11, 1.37, 0.72, 0.58];

    const hasA = horizonMode > 0.5 && hGainCurr > 0.002;
    const isMorphBg = hMorphVal < 0.995 && hModePrev > 0.5 && hGainPrev > 0.002 && Math.abs(horizonMode - hModePrev) > 0.25;
    const isNeuralFuseBg = nBgFuse > 0.01 && nBgModeB > 0.5 && nBgGainB > 0.002;
    const hasB = isNeuralFuseBg || isMorphBg;
    const hasT = hexTAmt > 0.002;
    let bgTex = null;
    let okA = false, okB = false;

    if (hasA || hasB || hasT) {
      ensureBgTargets(w, h, hasB, hasT, horizonMode >= 73.5);
      const bgCtx = {
        cam4D: opts.cam4D,
        styleDNA0: opts.styleDNA0 ?? [0.55, 0.50, 0.55, 0.48],
        styleDNA1: opts.styleDNA1 ?? [0.58, 0.46, 0.54, 0.78],
        time: lines.time,
        symOrder,
        fluidMode: fluidPass,
        paper: lines.style === 1,
        strokeEnergy: 0.45,
        stutiChakra: Math.round(bounded(opts.stutiChakra, 1, 1, 7)),
        colA, colB, colCross: cx,
        z0: nz0, z1: nz1,
        pA, pB, pC, pD, akashaTex, vak,
        sirenW0, sirenW1, sirenW2, sirenW3, lopaVec,
        prevA: opts.paniniPrevA ?? pA, prevB: opts.paniniPrevB ?? pB,
        prevC: opts.paniniPrevC ?? pC, prevD: opts.paniniPrevD ?? pD,
        sutraMorph: bounded(opts.sutraMorph ?? opts.paniniSutraMorph, 1, 0, 1),
      };
      okA = hasA ? renderOneBg(bgTgtA, horizonMode, hGainCurr, bgCtx) : false;
      okB = isNeuralFuseBg
        ? renderOneBg(bgTgtB, nBgModeB, nBgGainB, bgCtx)
        : (isMorphBg ? renderOneBg(bgTgtB, hModePrev, hGainPrev, bgCtx) : false);
      const okT = hasT ? renderOneBg(bgTgtT, 14.0 + hexTKind, hexTAmt, bgCtx) : false;

      if (okA && !okB && !okT) {
        bgTex = bgTgtA.tex;
      } else if (okB || okT) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, bgTgtOut.fbo);
        gl.viewport(0, 0, bgTgtOut.w, bgTgtOut.h);
        gl.useProgram(bgFuseProg);
        bindAkasha(uBgFuse, 3, akashaTex, vak);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bgTgtA.tex); gl.uniform1i(uBgFuse.uTexA, 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, bgTgtB?.tex || bgTgtA.tex); gl.uniform1i(uBgFuse.uTexB, 1);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, bgTgtT?.tex || bgTgtA.tex); gl.uniform1i(uBgFuse.uTexT, 2);
        gl.uniform1f(uBgFuse.uHasA, okA ? 1 : 0);
        gl.uniform1f(uBgFuse.uHasB, okB ? 1 : 0);
        gl.uniform1f(uBgFuse.uHasT, okT ? 1 : 0);
        gl.uniform1f(uBgFuse.uMorph, isNeuralFuseBg ? nBgMix : hMorphVal);
        gl.uniform1f(uBgFuse.uNeuralFuse, isNeuralFuseBg ? nBgFuse : 0);
        gl.uniform1f(uBgFuse.uTime, lines.time);
        gl.uniform2f(uBgFuse.uRes, bgTgtOut.w, bgTgtOut.h);
        gl.uniform3f(uBgFuse.uColCross, cx[0], cx[1], cx[2]);
        gl.uniform4f(uBgFuse.uNeuralZ0, nz0[0], nz0[1], nz0[2], nz0[3]);
        gl.uniform4f(uBgFuse.uNeuralZ1, nz1[0], nz1[1], nz1[2], nz1[3]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        bgTex = bgTgtOut.tex;
      }
    }

    // -----------------------------------------------------------------
    // Ekatva embeds the accumulation in its field. Drawing the line pass again
    // would superimpose a detached skeleton. Keep the shared HDR post passes.
    // -----------------------------------------------------------------
    const unified = !!(bgTex && okA && horizonMode >= 73.5 && (opts.ekatvaSolo !== false));
    const sceneInput = unified ? bgTex : sceneTgt.tex;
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

    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D, bgTex || paintTex);
    gl.uniform1i(uScene.uBgTex, 8);
    gl.uniform1f(uScene.uBgActive, bgTex ? 1 : 0);
    bindAkasha(uScene, 9, akashaTex, vak);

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
    gl.uniform1f(uScene.uHorizonMode, horizonMode);
    gl.uniform1f(uScene.uHorizonGain, hGainCurr);
    gl.uniform1f(uScene.uHorizonModePrev, hModePrev);
    gl.uniform1f(uScene.uHorizonGainPrev, hGainPrev);
    gl.uniform1f(uScene.uHorizonMorph, hMorphVal);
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
    gl.uniform4fv(uScene.uSirenW2, sirenW2);
    gl.uniform4fv(uScene.uLopaVec, lopaVec);
    gl.uniform4f(uScene.uLineZ0, nz0[0], nz0[1], nz0[2], nz0[3]);
    gl.uniform4f(uScene.uLineZ1, nz1[0], nz1[1], nz1[2], nz1[3]);
    gl.uniform1i(uScene.uLineColorAlgo, lineColorAlgoId);
    const lineQuantVal = typeof opts.lineColorQuant === 'number'
      ? bounded(opts.lineColorQuant, 0, 0, 1)
      : (LINE_QUANT_MAP[opts.lineColorQuant] ?? 0.0);
    gl.uniform1f(uScene.uLineColorQuant, lineQuantVal);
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

    if (!unified) gl.drawArrays(gl.TRIANGLES, 0, 3);

    // -----------------------------------------------------------------
    // Pass 2. Update phosphor history at half resolution when enabled.
    // -----------------------------------------------------------------
    const historyStyle = unified ? -1 : lines.style;
    if (historyLineStyle !== historyStyle) {
      historyLineStyle = historyStyle;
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
        gl.bindTexture(gl.TEXTURE_2D, mrtFbo && !unified ? bareTex : sceneInput);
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

    if (renderMetalAfterHistory && !unified) {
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
      gl.bindTexture(gl.TEXTURE_2D, sceneInput);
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
    gl.bindTexture(gl.TEXTURE_2D, sceneInput);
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
    destroyTarget(bgTgtA); destroyTarget(bgTgtB); destroyTarget(bgTgtT); destroyTarget(bgTgtOut);
    gl.deleteProgram(bgFuseProg);
    for (const entry of bgFamilyCache.values()) { if (entry?.prog) gl.deleteProgram(entry.prog); }
    bgFamilyCache.clear();

    akashaTgt?.forEach(destroyTarget);
    gl.deleteProgram(akashaProg);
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
    gl.deleteProgram(baseSeg);
    gl.deleteProgram(baseCir);
    if (styledStrokes) {
      gl.deleteProgram(styledStrokes.segProg);
      gl.deleteProgram(styledStrokes.cirProg);
    }
    for (const entry of scenes.values()) gl.deleteProgram(entry.prog);
    scenes.clear();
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
    getGpuInfo: () => gpuInfo,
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
