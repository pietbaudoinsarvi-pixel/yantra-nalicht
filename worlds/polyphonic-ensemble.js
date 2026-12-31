// worlds/polyphonic-ensemble.js
// Real-time WebGL2 HDR polyphony: every one of the 40 worlds sings in its OWN visual language.
//
// Renders directly into Ekatva's scene-linear HDR composite target BEFORE bloom, hover refraction
// and ACES tone mapping, so every hairline breathes inside the world itself (dark cosmic HDR and
// light archival paper alike), with every scratch array allocated once up front.
//
// The same six instruments are heard everywhere, but no two worlds draw them alike:
//   1. Melody   : 10 trajectory grammars, 40 native constructions. The real pitch history of the
//                 last seconds is engraved along each curve (lancet apexes, drips, geodesics...)
//   2. Chords   : 22 passing figure archetypes, every world owns a bespoke 2-to-3 figure signature
//   3. Bassline : 7 structural choreographies, 40 native constructions
//   4. Snare    : 6 percussion kinetics + a native grace-note style, 8 launch choreographies
//   5. Hi-hat   : 5 microstructures over 10 spatial layouts
//   6. Kick     : 9 restrained anchor shapes (no cheap flashing)
// WORLD_PROFILES[0..39] holds the score per world; the 10 editions retune tilt, phase, scale,
// curvature and symmetry. Morph and Fuse hand strands over one by one, so both languages coexist.
//
// A click tears a dimensional rift, also when the music is off: fractures and a shockwave, 160
// shards that rearrange themselves into one of 5 constellations, four native figure-sets bursting
// out of the tear, and a vortex that bends every musical line around it.

const TAU = Math.PI * 2;
const PI = Math.PI;
const PHI = 1.6180339887;
const GOLD = 0.6180339887;
const GOLDEN_ANGLE = 2.3999632297;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const frac = (v) => v - Math.floor(v);
// Triangle wave, period 1, range -1..1
const tri = (v) => 1 - 4 * Math.abs(frac(v) - 0.5);
// Quantise to a grid with a quick but continuous hop between cells (crisp, never flickering)
const softq = (v, g) => { const x = v / g, f = Math.floor(x); return (f + smoothstep(0.32, 0.68, x - f)) * g; };
// Stateless integer hash -> 0..1
function hash(n) {
  n = Math.imul((n | 0) + 0x3c6ef372, 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 15), 0x297a2d39);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}

const VERT_SRC = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;     // clip-space position (-1..1)
layout(location = 1) in vec2 aUV;      // u: 0..1 along length (0.5 = joined end), v: -1..1 across width
layout(location = 2) in vec2 aMetric;  // x: coreHalfW/(coreHalfW+aaPad), y: alpha
layout(location = 3) in vec3 aColor;   // scene-linear HDR or archival ink RGB

out vec2 vUV;
out vec2 vMetric;
out vec3 vColor;

void main() {
  vUV = aUV;
  vMetric = aMetric;
  vColor = aColor;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUV;
in vec2 vMetric;
in vec3 vColor;
out vec4 color;

void main() {
  float av = abs(vUV.y);
  // Analytic sub-pixel anti-aliased hairline profile + subtle tapered caps
  float edge = 1.0 - smoothstep(vMetric.x * 0.52, 1.0, av);
  float core = exp(-6.5 * av * av);
  float endCap = smoothstep(0.0, 0.06, vUV.x) * (1.0 - smoothstep(0.94, 1.0, vUV.x));
  float mask = (edge * 0.72 + core * 0.48) * (0.28 + 0.72 * endCap);
  float a = clamp(vMetric.y * mask, 0.0, 0.96);
  if (a < 0.002) discard;
  vec3 col = vColor * (0.92 + 0.32 * core);
  color = vec4(col, a);
}
`;

// Max anti-aliased calligraphic quads per frame (6,400 quads = 38,400 vertices)
const MAX_QUADS = 6400;
const FLOATS_PER_VERT = 9; // x, y, u, v, coreFrac, alpha, r, g, b
const VERTS_PER_QUAD = 6;
const MAX_VERTS = MAX_QUADS * VERTS_PER_QUAD;
const BUF_FLOATS = MAX_VERTS * FLOATS_PER_VERT;

// Dimensional rift: every pool is fixed, so its worst case is known up front.
// Fractures 552 + shockwave 212 + shards 500 + streaks 160 + links 380 = 1,804 quads.
const RIFT_LIFE = 4.65;     // seconds, same clock as the click envelope in the app
const RIFT_SHARDS = 160;
const RIFT_RAYS = 24;       // main fractures
const RIFT_NODES = 8;       // nodes per main fracture
const RIFT_TWIGS = 2;       // side branches per main fracture
const RIFT_TWIG_NODES = 4;
const RIFT_WEBS = 3;        // spiderweb rings between neighbouring fractures
const RIFT_LINKS = 300;     // woven struts of the constellation
const RIFT_PARTNERS = 80;   // extra threads between shards that happen to pass each other
const RIFT_RINGS = 8;       // independently turning parts of a constellation
const RIFT_HUES = 12;
const RIFT_FIGS = 4;        // native figure-sets erupting per click
const RIFT_RESERVE = 1900 * VERTS_PER_QUAD; // kept free of musical voices while a rift is open
const RING_SPIN = Float32Array.of(0.42, -0.54, 0.38, -0.33, 0.28, -0.24, 0.20, -0.46);
// Formation 0 (star-mandala): shards per ring, ring radius and star-polygon step
const MANDALA_N = Uint8Array.of(4, 12, 24, 24, 24, 36, 36);
const MANDALA_R = Float32Array.of(0.28, 0.40, 0.52, 0.64, 0.76, 0.88, 1.0);
const MANDALA_STAR = Uint8Array.of(0, 5, 0, 8, 0, 12, 0);
// Cube corners of the two interlocking tetrahedra that make a Merkaba
const TETRA = Uint8Array.of(0, 3, 5, 6, 1, 2, 4, 7);
const INK_OBSIDIAN = Float32Array.of(0.030, 0.022, 0.105);
const INK_GOLD = Float32Array.of(0.250, 0.128, 0.016);

const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

// =============================================================================
// THE 40 NATIVE SCORES
// mel   : [style, sub, strands, amp, curve, spread, sym, speed, lagSeconds, weight, twin, orient, tilt, rungEvery, colorSeq]
// bass  : [style, sub, staves, amp, freq, speed, weight, orient, tilt, colorSeq]
// bank  : [primary, second, third] figure archetypes (-1 = two-figure signature)
// fig   : [sub, symmetry, scale, path, density]
// snare : [style, graceStyle, launch, size, count]
// hat   : [style, layout, density, size, reach, spokes]
// kick  : [shape, order]
// =============================================================================
function world(mel, bass, bank, fig, snare, hat, kick) {
  return Object.freeze({
    mStyle: mel[0], mSub: mel[1], mN: mel[2], mAmp: mel[3], mCurve: mel[4], mSpr: mel[5], mSym: mel[6],
    mSpd: mel[7], mLag: mel[8], mW: mel[9], mTwin: mel[10], mOri: mel[11], mTilt: mel[12], mRung: mel[13], mCol: mel[14],
    bStyle: bass[0], bSub: bass[1], bN: bass[2], bAmp: bass[3], bFreq: bass[4], bSpd: bass[5],
    bW: bass[6], bOri: bass[7], bTilt: bass[8], bCol: bass[9],
    f0: bank[0], f1: bank[1], f2: bank[2],
    fSub: fig[0], fSym: fig[1], fScale: fig[2], fPath: fig[3], fDen: fig[4],
    sStyle: snare[0], sAlt: snare[1], sLay: snare[2], sSize: snare[3], sN: snare[4],
    hStyle: hat[0], hLay: hat[1], hDen: hat[2], hSize: hat[3], hReach: hat[4], hSpokes: hat[5],
    kShape: kick[0], kN: kick[1],
  });
}

export const WORLD_PROFILES = Object.freeze([
  /*  0 cathedral */
  world([1, 0, 7, 0.10, 1.00, 0.20, 3, 0.60, 1.2, 1.15, 0.011, 0, 0, 0, 0], [1, 0, 9, 0.17, 1.0, 0.80, 1.15, 0, 0, 0],
    [0, 9, 1], [0, 8, 1.30, 8, 0.80], [5, 0, 5, 0.95, 5], [0, 6, 0.95, 1.00, 0.75, 2], [1, 3]),
  /*  1 energybody */
  world([2, 0, 5, 0.12, 3.00, 0.17, 6, 1.00, 1.7, 1.10, 0, 0, 0.10, 6, 1], [6, 9, 7, 0.05, 1.0, 0.80, 1.00, 0, 0, 1],
    [1, 18, 2], [0, 8, 1.10, 1, 0.75], [5, 3, 2, 0.90, 3], [0, 8, 1.00, 0.90, 0.70, 3], [6, 8]),
  /*  2 glass */
  world([9, 10, 7, 0.26, 1.00, 0.30, 3, 0.70, 1.4, 0.95, 0.008, 0, 1.00, 0, 2], [6, 10, 6, 0.16, 1.0, 0.60, 0.90, 0, 0.50, 2],
    [2, 16, -1], [0, 3, 1.25, 3, 0.85], [5, 0, 6, 0.80, 4], [0, 4, 1.00, 0.90, 0.95, 3], [8, 2]),
  /*  3 lotus */
  world([0, 1, 8, 0.22, 1.10, 0.95, 8, 0.70, 1.3, 1.10, 0, 0, 0.15, 0, 0], [6, 11, 5, 0.12, 7.0, 0.60, 1.05, 0, 0, 1],
    [1, 21, 4], [0, 8, 1.15, 6, 0.80], [3, 5, 1, 1.00, 8], [0, 7, 0.90, 0.95, 0.60, 4], [6, 12]),
  /*  4 expressionism */
  world([5, 1, 4, 0.42, 1.00, 0.34, 4, 0.40, 1.9, 2.30, 0, -0.22, 1.00, 0, 3], [6, 7, 5, 0.10, 1.0, 0.45, 3.10, 0.16, 1.00, 3],
    [3, 14, -1], [0, 4, 1.50, 0, 0.60], [1, 0, 7, 1.50, 4], [4, 0, 0.65, 1.60, 0, 3], [7, 5]),
  /*  5 flora */
  world([8, 1, 8, 0.32, 1.50, 0.80, 8, 0.80, 1.5, 1.05, 0, 0, 1.00, 0, 1], [5, 2, 7, 0.10, 6.0, 0.65, 0.95, 0, 0.15, 1],
    [4, 21, 20], [0, 6, 1.10, 6, 0.95], [3, 4, 0, 0.90, 6], [4, 7, 1.00, 0.90, 0, 2], [6, 6]),
  /*  6 synthesis */
  world([9, 11, 8, 0.30, 1.00, 1.00, 5, 0.60, 1.4, 0.90, 0, 0, 0.35, 0, 4], [6, 12, 6, 0.14, 1.0, 0.55, 1.00, 0, 0.20, 2],
    [1, 5, 2], [0, 7, 1.10, 4, 0.80], [5, 2, 6, 0.90, 6], [0, 1, 0.85, 0.85, 0.80, 2], [8, 3]),
  /*  7 glass-ribbons */
  world([0, 0, 6, 0.24, 2.20, 0.22, 4, 1.00, 1.6, 1.35, 0.016, 0, 0.60, 0, 0], [0, 0, 7, 0.17, 1.7, 1.00, 1.25, 0, 0.40, 0],
    [16, 2, 8], [0, 5, 1.05, 0, 0.75], [5, 0, 0, 0.95, 3], [0, 0, 1.00, 0.95, 1.00, 2], [8, 2]),
  /*  8 chromatic-orb */
  world([6, 1, 6, 0.42, 1.00, 0.62, 4, 0.80, 1.2, 1.00, 0.012, 0, 1.00, 0, 2], [2, 4, 7, 0.10, 1.0, 0.60, 0.95, 0.20, 1.00, 2],
    [2, 11, 8], [0, 3, 1.00, 3, 0.85], [5, 3, 6, 0.85, 7], [0, 4, 1.00, 0.85, 0.65, 4], [0, 2]),
  /*  9 orbital-singularity */
  world([6, 0, 6, 0.30, 1.00, 0.46, 3, 1.00, 1.8, 1.05, 0, -0.18, 1.00, 0, 1], [2, 0, 6, 0.10, 1.0, 0.70, 1.15, -0.18, 1.00, 0],
    [2, 10, 13], [0, 3, 1.15, 3, 0.80], [5, 0, 6, 1.05, 4], [0, 3, 1.00, 0.80, 0.50, 2], [8, 4]),
  /* 10 ascii-hypercube */
  world([3, 0, 6, 0.22, 1.00, 0.52, 4, 0.90, 1.8, 1.10, 0, 0, 0, 0, 4], [6, 3, 6, 0.09, 0.7, 0.90, 1.05, 0, 0, 2],
    [5, 6, -1], [0, 4, 1.35, 7, 0.75], [2, 5, 3, 1.05, 2], [2, 1, 1.00, 1.00, 0, 4], [2, 4]),
  /* 11 conduit-weave */
  world([3, 1, 7, 0.18, 1.00, 0.70, 4, 0.75, 1.4, 1.20, 0.022, 0.7854, 0, 0, 5], [6, 4, 7, 0.08, 1.6, 0.70, 1.20, -0.7854, 0, 3],
    [6, 20, -1], [0, 4, 1.20, 7, 0.95], [2, 1, 3, 0.90, 2], [2, 1, 0.90, 0.85, 0, 2], [3, 4]),
  /* 12 kinetic-tapestry */
  world([9, 12, 8, 0.12, 3.00, 0.68, 4, 0.60, 1.5, 1.25, 0, 0, 0, 0, 3], [3, 0, 8, 0.08, 1.0, 0.60, 1.25, 0, 0, 3],
    [7, 6, -1], [0, 4, 1.15, 7, 0.95], [4, 5, 3, 1.00, 4], [0, 1, 0.90, 0.80, 0.55, 2], [3, 4]),
  /* 13 water-glint */
  world([9, 3, 8, 0.07, 3.20, 0.62, 3, 1.10, 1.4, 1.30, 0, 0, 0.12, 0, 2], [2, 1, 9, 0.10, 1.0, 0.80, 0.95, 0, 0, 2],
    [8, 16, -1], [1, 3, 1.20, 6, 0.90], [3, 5, 4, 0.95, 7], [1, 9, 1.00, 0.90, 0, 3], [8, 5]),
  /* 14 starburst-tunnel */
  world([7, 0, 8, 0.50, 1.30, 0.80, 8, 1.00, 1.1, 1.35, 0, 0, 1.00, 0, 0], [4, 0, 7, 0.18, 0.5, 1.00, 1.20, 0, 1.00, 1],
    [9, 10, -1], [0, 8, 1.20, 4, 1.00], [5, 0, 1, 1.20, 3], [3, 3, 1.00, 1.05, 0, 3], [3, 8]),
  /* 15 opart-strata */
  world([9, 0, 8, 0.13, 3.60, 0.80, 2, 0.90, 1.3, 1.80, 0, 0.32, 1.00, 0, 5], [3, 2, 9, 0.10, 5.0, 0.80, 1.60, 0, 0.40, 3],
    [7, 11, 9], [1, 6, 1.10, 0, 0.75], [5, 4, 7, 1.00, 7], [2, 1, 0.95, 0.90, 0, 2], [3, 6]),
  /* 16 spectral-salvo */
  world([7, 2, 8, 0.40, 1.00, 0.55, 8, 1.00, 1.2, 1.20, 0, 0, 0.20, 0, 0], [6, 14, 7, 0.12, 1.0, 0.90, 1.10, 0, 0.20, 1],
    [10, 13, -1], [3, 14, 1.35, 1, 1.00], [3, 0, 5, 1.20, 9], [3, 3, 1.00, 0.95, 0, 3], [5, 14]),
  /* 17 halftone-iris */
  world([9, 5, 8, 0.24, 2.30, 0.85, 8, 0.70, 1.1, 1.70, 0, 0, 1.00, 0, 1], [2, 3, 7, 0.09, 1.0, 0.60, 1.90, 0, 1.00, 3],
    [11, 19, -1], [0, 6, 1.20, 6, 0.85], [5, 2, 6, 0.90, 9], [2, 7, 1.00, 1.00, 0, 3], [5, 24]),
  /* 18 toric-plasma */
  world([6, 2, 8, 0.36, 1.00, 0.50, 4, 1.10, 1.2, 1.15, 0, 0.12, 1.00, 0, 0], [6, 13, 5, 0.12, 6.0, 1.10, 1.05, 0, 0.60, 1],
    [16, 2, 10], [1, 6, 1.05, 3, 0.80], [1, 3, 1, 1.05, 4], [0, 4, 1.00, 0.90, 1.10, 3], [0, 3]),
  /* 19 signal-spires */
  world([4, 1, 8, 0.10, 1.00, 1.00, 4, 0.60, 1.8, 1.05, 0, 0, 0, 0, 4], [1, 1, 9, 0.18, 1.0, 0.90, 1.20, 0, 0, 2],
    [9, 17, 5], [0, 4, 1.15, 8, 0.80], [2, 0, 5, 0.95, 3], [2, 2, 0.95, 0.85, 0, 3], [4, 3]),
  /* 20 murmuration */
  world([2, 1, 8, 0.14, 2.10, 0.13, 7, 1.15, 2.0, 0.85, 0, -0.16, 1.00, 0, 5], [6, 15, 7, 0.12, 2.0, 0.90, 0.90, 0.10, 1.00, 3],
    [12, 15, -1], [0, 7, 1.25, 5, 1.10], [4, 5, 0, 0.90, 5], [3, 5, 1.00, 1.00, 0, 2], [8, 3]),
  /* 21 catoptric */
  world([7, 1, 6, 0.30, 1.00, 0.70, 4, 0.80, 1.5, 1.05, 0.009, 0, 0, 0, 2], [4, 1, 7, 0.12, 0.2, 0.75, 1.05, 0, 0, 2],
    [5, 9, -1], [1, 4, 1.30, 4, 0.80], [2, 0, 1, 1.15, 3], [0, 1, 0.80, 0.85, 1.05, 4], [2, 4]),
  /* 22 maurer-rose */
  world([6, 3, 8, 0.30, 1.00, 0.88, 6, 0.50, 0.9, 0.72, 0, 0, 0.60, 0, 2], [2, 6, 6, 0.12, 1.0, 0.60, 0.95, 0, 1.00, 2],
    [13, 19, 1], [0, 6, 1.35, 6, 0.70], [5, 3, 6, 0.95, 6], [0, 7, 0.95, 0.80, 0.55, 3], [6, 6]),
  /* 23 stardust-lotus */
  world([0, 2, 8, 0.20, 1.60, 1.00, 12, 0.80, 1.7, 1.25, 0, 0.20, 1.00, 0, 1], [6, 16, 6, 0.10, 2.6, 0.70, 0.90, 0, 1.00, 1],
    [13, 1, 10], [3, 12, 1.15, 3, 0.80], [5, 3, 1, 0.80, 5], [0, 3, 1.00, 0.70, 0.45, 4], [6, 12]),
  /* 24 ferrofluid-crown */
  world([9, 6, 6, 0.34, 1.00, 0.42, 8, 0.90, 1.1, 1.25, 0, 0, 0.80, 0, 0], [5, 4, 6, 0.20, 9.0, 0.90, 1.20, 0, 0.10, 3],
    [10, 4, 8], [0, 12, 1.15, 6, 0.80], [1, 3, 6, 0.95, 5], [0, 4, 0.90, 0.90, 0.60, 2], [5, 16]),
  /* 25 caustic-cathedral */
  world([9, 7, 8, 0.26, 1.70, 0.62, 3, 0.80, 1.4, 1.05, 0, 0, 0.25, 0, 2], [6, 17, 6, 0.18, 1.5, 0.60, 1.10, 0, 0, 0],
    [0, 8, -1], [1, 6, 1.20, 8, 0.85], [5, 3, 4, 0.95, 4], [0, 6, 1.00, 0.85, 0.95, 4], [1, 5]),
  /* 26 kintsugi-plate */
  world([5, 0, 8, 0.26, 1.00, 1.00, 5, 0.35, 1.3, 1.60, 0, 0, 1.00, 0, 0], [6, 5, 5, 0.09, 1.0, 0.50, 1.40, 0.10, 0.80, 1],
    [14, 19, -1], [0, 6, 1.35, 6, 0.70], [1, 5, 7, 1.10, 5], [4, 0, 0.75, 0.90, 0, 3], [7, 7]),
  /* 27 polariscope */
  world([9, 1, 8, 0.28, 1.00, 0.62, 2, 0.70, 1.2, 1.10, 0, 0, 0.55, 0, 2], [6, 1, 8, 0.12, 1.0, 0.60, 1.00, 0, 0.60, 2],
    [11, 13, -1], [2, 5, 1.10, 3, 0.80], [5, 2, 2, 0.95, 5], [0, 7, 0.90, 0.80, 0.85, 2], [0, 4]),
  /* 28 suminagashi */
  world([8, 2, 8, 0.30, 2.60, 0.90, 3, 0.55, 1.2, 1.00, 0, 0, 1.00, 0, 5], [2, 2, 8, 0.12, 1.0, 0.50, 1.15, 0, 0.70, 3],
    [8, 21, -1], [2, 3, 1.30, 6, 0.80], [5, 3, 0, 0.75, 3], [1, 4, 0.80, 1.00, 0, 2], [8, 3]),
  /* 29 chladni-sand */
  world([9, 4, 8, 0.24, 1.00, 0.34, 4, 0.60, 1.1, 1.05, 0, 0, 0.30, 0, 4], [6, 2, 7, 0.12, 2.0, 0.90, 1.10, 0, 0, 1],
    [13, 7, -1], [2, 4, 1.30, 7, 0.75], [5, 2, 3, 0.80, 8], [4, 1, 1.00, 0.70, 0, 1], [3, 4]),
  /* 30 poincare-garden */
  world([6, 4, 8, 0.30, 1.00, 0.94, 7, 0.50, 1.2, 1.05, 0, 0, 1.00, 0, 1], [2, 5, 7, 0.10, 1.0, 0.50, 0.95, 0, 1.00, 1],
    [13, 2, -1], [1, 7, 1.30, 3, 0.75], [5, 3, 6, 0.90, 4], [0, 7, 1.00, 0.75, 0.40, 3], [0, 2]),
  /* 31 suspended-rain */
  world([4, 0, 8, 0.12, 1.40, 1.00, 4, 0.70, 1.8, 0.85, 0, 0, 0, 0, 2], [1, 2, 9, 0.10, 2.4, 0.80, 0.80, 0, 0, 2],
    [8, 18, -1], [3, 3, 1.05, 2, 0.95], [3, 0, 4, 0.80, 5], [0, 2, 1.00, 0.70, 0.35, 2], [8, 5]),
  /* 32 origami-vault */
  world([5, 2, 7, 0.16, 1.00, 0.52, 4, 0.60, 1.2, 1.15, 0, 0, 0, 4, 3], [3, 1, 8, 0.15, 1.0, 0.60, 1.05, 0, 0, 1],
    [15, 12, -1], [0, 5, 1.30, 0, 0.85], [4, 2, 5, 1.05, 4], [3, 6, 0.90, 1.10, 0, 3], [3, 3]),
  /* 33 glass-medusa */
  world([8, 3, 8, 0.30, 2.00, 0.62, 5, 1.20, 1.6, 1.20, 0, 0, 0.25, 0, 1], [5, 0, 7, 0.16, 1.4, 0.80, 1.15, 0, 0.15, 2],
    [16, 4, -1], [0, 8, 1.25, 1, 0.80], [3, 5, 6, 1.00, 5], [1, 0, 1.00, 1.00, 0, 4], [6, 10]),
  /* 34 polyhedral-swarm */
  world([9, 9, 8, 0.20, 1.20, 0.40, 5, 1.00, 1.7, 0.95, 0, 0.12, 1.00, 4, 4], [6, 8, 7, 0.09, 1.0, 0.80, 0.95, -0.08, 1.00, 2],
    [5, 12, -1], [2, 5, 1.05, 5, 1.15], [4, 0, 0, 0.90, 3], [3, 0, 1.00, 1.05, 0, 3], [3, 5]),
  /* 35 archaic-citadel */
  world([3, 2, 6, 0.20, 1.00, 0.36, 4, 0.50, 1.6, 1.40, 0, 0, 0, 0, 3], [4, 2, 9, 0.10, 1.0, 0.60, 1.35, 0, 0, 3],
    [17, 7, -1], [0, 4, 1.45, 8, 0.65], [2, 1, 5, 1.10, 2], [2, 9, 0.85, 1.15, 0, 2], [4, 4]),
  /* 36 celestial-draft */
  world([9, 8, 8, 0.24, 1.00, 0.70, 5, 0.50, 1.3, 0.85, 0, 0, 0, 0, 1], [6, 0, 8, 0.06, 1.0, 0.60, 0.80, 0, 0, 1],
    [18, 13, 1], [0, 8, 1.30, 8, 0.75], [5, 0, 2, 0.85, 8], [1, 8, 0.95, 0.80, 0, 3], [5, 12]),
  /* 37 glyph-melt */
  world([9, 2, 6, 0.36, 2.40, 0.50, 3, 0.50, 1.8, 1.55, 0, 0, 0, 0, 0], [6, 6, 6, 0.14, 1.0, 0.45, 1.25, 0, 0, 3],
    [19, 8, 11], [0, 8, 1.15, 2, 0.85], [5, 3, 4, 1.00, 6], [4, 1, 0.90, 1.00, 0, 2], [6, 8]),
  /* 38 neon-unfold */
  world([8, 4, 8, 0.20, 1.00, 0.36, 4, 0.70, 1.2, 1.35, 0, 0, 0.35, 0, 0], [5, 3, 6, 0.14, 1.8, 0.70, 1.20, 0, 0.25, 0],
    [20, 4, -1], [0, 5, 1.20, 6, 0.95], [5, 1, 3, 0.95, 4], [4, 4, 1.00, 1.10, 0, 3], [3, 5]),
  /* 39 veined-canopy */
  world([8, 0, 8, 0.34, 1.80, 0.85, 5, 0.70, 1.4, 1.45, 0, 0, 0.12, 0, 1], [5, 1, 7, 0.14, 1.2, 0.60, 1.30, 0, 0.12, 1],
    [21, 1, 4], [0, 5, 1.35, 2, 0.80], [3, 4, 4, 0.90, 5], [1, 6, 1.00, 0.95, 0, 3], [6, 5]),
]);

// The 10 editions inside each world retune the same native score (edition 0 = neutral tuning)
const EDITIONS = 10;
const ED_TILT = Float32Array.of(0, 0.14, -0.17, 0.30, -0.26, 0.09, -0.36, 0.22, -0.08, 0.41);
const ED_PHASE = Float32Array.of(0, 1.13, 2.39, 3.71, 0.62, 4.47, 5.26, 1.87, 2.95, 5.81);
const ED_SCALE = Float32Array.of(1, 1.10, 0.88, 1.17, 0.94, 1.22, 1.04, 0.82, 1.14, 0.97);
const ED_CURVE = Float32Array.of(1, 1.22, 0.82, 1.38, 1.10, 0.72, 1.48, 0.92, 1.30, 1.58);
const ED_SYM = Int8Array.of(0, 1, -1, 2, 0, 3, 1, -1, 2, 4);
const ED_FLIP = Int8Array.of(1, -1, 1, -1, -1, 1, -1, 1, 1, -1);
const MAURER_DEG = Int16Array.of(29, 31, 37, 41, 43, 47, 53, 59, 61, 71);

// 1 = stands upright (gravity matters), 2 = banks along its flight, 0 = spins freely
const FIG_UPRIGHT = Uint8Array.of(1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 2, 0, 0, 0, 1, 1, 1, 0, 1, 1);
// Palette voice order per strand (0 melody, 1 chord, 2 hat, 3 bass, 4 snare, 5 kick)
const COLOR_SEQ = Uint8Array.of(0, 1, 2, 0, 0, 1, 1, 2, 0, 0, 3, 1, 2, 0, 3, 3, 0, 1);
const BASS_SEQ = Uint8Array.of(3, 1, 3, 1, 3, 3, 3, 1, 2, 3, 3, 0);
// Strands hand over between World A and World B in this interleaved order
const STAGGER = Float32Array.of(0, 0.5, 0.25, 0.75, 0.125, 0.625, 0.375, 0.875, 1);

const CUBE_EDGES = new Uint8Array(24);
const ICO_V = new Float32Array(36);
const ICO_E = new Uint8Array(60);
{
  let o = 0;
  for (let i = 0; i < 8; i++) {
    for (let b = 0; b < 3; b++) {
      if (!(i & (1 << b))) { CUBE_EDGES[o++] = i; CUBE_EDGES[o++] = i | (1 << b); }
    }
  }
  const inv = 1 / Math.hypot(1, PHI);
  o = 0;
  for (let axis = 0; axis < 3; axis++) {
    for (let k = 0; k < 4; k++) {
      ICO_V[o + axis] = 0;
      ICO_V[o + (axis + 1) % 3] = (k & 1 ? -1 : 1) * inv;
      ICO_V[o + (axis + 2) % 3] = (k & 2 ? -1 : 1) * PHI * inv;
      o += 3;
    }
  }
  o = 0;
  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < 12; j++) {
      const d = Math.hypot(ICO_V[i * 3] - ICO_V[j * 3], ICO_V[i * 3 + 1] - ICO_V[j * 3 + 1], ICO_V[i * 3 + 2] - ICO_V[j * 3 + 2]);
      if (d < 1.2 && o < 60) { ICO_E[o++] = i; ICO_E[o++] = j; }
    }
  }
}
// Dodecahedron as the dual of that icosahedron: one vertex per face, one edge per shared side
const DOD_V = new Float32Array(60);
const DOD_E = new Uint8Array(60);
{
  const near = (i, j) => Math.hypot(ICO_V[i * 3] - ICO_V[j * 3], ICO_V[i * 3 + 1] - ICO_V[j * 3 + 1], ICO_V[i * 3 + 2] - ICO_V[j * 3 + 2]) < 1.2;
  const face = new Uint8Array(60);
  let n = 0;
  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < 12; j++) {
      for (let k = j + 1; k < 12; k++) {
        if (n >= 20 || !near(i, j) || !near(j, k) || !near(i, k)) continue;
        face[n * 3] = i; face[n * 3 + 1] = j; face[n * 3 + 2] = k;
        const x = ICO_V[i * 3] + ICO_V[j * 3] + ICO_V[k * 3];
        const y = ICO_V[i * 3 + 1] + ICO_V[j * 3 + 1] + ICO_V[k * 3 + 1];
        const z = ICO_V[i * 3 + 2] + ICO_V[j * 3 + 2] + ICO_V[k * 3 + 2];
        const l = 1 / Math.hypot(x, y, z);
        DOD_V[n * 3] = x * l; DOD_V[n * 3 + 1] = y * l; DOD_V[n * 3 + 2] = z * l;
        n++;
      }
    }
  }
  let o = 0;
  for (let a = 0; a < 20; a++) {
    for (let b = a + 1; b < 20; b++) {
      let shared = 0;
      for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) if (face[a * 3 + p] === face[b * 3 + q]) shared++;
      if (shared === 2 && o < 60) { DOD_E[o++] = a; DOD_E[o++] = b; }
    }
  }
}

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error('Polyphonic ensemble shader error: ' + info);
  }
  return s;
}

// Deterministic fast PRNG for clean musical geometry variations
function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const worldIndex = (v, fallback = 0) => (Number.isInteger(v) && v >= 0 && v < WORLD_PROFILES.length ? v : fallback);
const editionIndex = (v) => (Number.isFinite(v) ? (((v | 0) % EDITIONS) + EDITIONS) % EDITIONS : 0);

export function createPolyphonicEnsemble(gl) {
  let program = null;
  let vao = null;
  let vbo = null;
  let destroyed = false;

  const verts = new Float32Array(BUF_FLOATS);
  let vertCount = 0;

  // Deterministic RNG & continuous clocks
  const rng = mulberry32(108733);
  let tClock = 0;
  let bassPhase = 0;
  let melPhase = 0;
  let chordPhase = 0;
  let hatPhase = 0;
  let kickWaveAge = 4.0;
  let prevSnare = 0;
  let prevChord = 0;
  let prevKick = 0;
  let intensitySmooth = 0;

  // Live stems for this frame, shared by all grammars
  let asp = 16 / 9;
  let vMel = 0, vBass = 0, vChord = 0, vPoly = 0, vPitch = 0.45, vVel = 0;
  // harmonicAngle arrives wrapped to 0..2PI; the unwrapped copy never snaps the geometry
  let harmU = 0, harmPrev = 0, harmPrimed = false;

  // Pre-allocated color palette voices (scene-linear RGB)
  const palMel = new Float32Array(3);
  const palBass = new Float32Array(3);
  const palChord = new Float32Array(3);
  const palSnare = new Float32Array(3);
  const palHat = new Float32Array(3);
  const palKick = new Float32Array(3);
  const PALS = [palMel, palChord, palHat, palBass, palSnare, palKick];
  const voidMix = new Float32Array(3);
  const priMix = new Float32Array(3);
  const secMix = new Float32Array(3);
  const accMix = new Float32Array(3);

  // Real melodic contour of the last 3.2 seconds, engraved along every melody curve
  const HN = 128;
  const HSTEP = 0.025;
  const histPitch = new Float32Array(HN);
  let histHead = 0;
  let histAcc = 0;
  let pitchSmooth = 0;

  // Strand scratch: A-side and B-side curves, blended point by point during morph
  const MEL_N = 48;
  const MEL_STRANDS = 8;
  const BASS_N = 36;
  const BASS_STAVES = 9;
  const makeBuf = () => ({
    x: new Float32Array(MEL_N + 1), y: new Float32Array(MEL_N + 1),
    a: new Float32Array(MEL_N + 1), w: new Float32Array(MEL_N + 1),
  });
  const bufA = makeBuf();
  const bufB = makeBuf();
  const twinX = new Float32Array(MEL_N + 1);
  const twinY = new Float32Array(MEL_N + 1);
  const rungX = new Float32Array(MEL_N + 1);
  const rungY = new Float32Array(MEL_N + 1);

  // Passing figure-sets: 12 for the music, plus two bursts reserved for the dimensional rift
  const FIG_COUNT = 12;
  const FIG_TOTAL = FIG_COUNT + RIFT_FIGS * 2;
  const TRAIL = 12;
  const figures = [];
  for (let i = 0; i < FIG_TOTAL; i++) {
    figures.push({
      active: false, rift: false, type: 0, world: 0, sub: 0, sym: 6, path: 0, seed: 0,
      x: 0, y: 0, vx: 0, vy: 0, ang: 0, rad: 0, angVel: 0, grow: 1,
      curveFreq: 1, curveAmp: 0.1, age: 0, life: 8, scale: 0.15,
      rot: 0, rotVel: 0.2, tilt: 0, colorSlot: 0, strength: 0.85,
      trailX: new Float32Array(TRAIL), trailY: new Float32Array(TRAIL),
      trailHead: 0, trailFill: 0, trailAcc: 0,
    });
  }
  let figSpawnCd = 0;
  let figSerial = 0;
  let figFresh = 0; // the first figures after a world switch always use the primary native archetype
  let lastWorldId = -1;
  let pickWorld = 0, pickEdition = 0;

  // Percussion darts
  const DART_COUNT = 28;
  const darts = [];
  for (let i = 0; i < DART_COUNT; i++) {
    darts.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0.9, len: 0.16, style: 0, n: 3, size: 1, seed: 0, strength: 1 });
  }
  let dartCursor = 0;

  // Hi-hat nodes
  const AIR_COUNT = 48;
  const airX = new Float32Array(AIR_COUNT);
  const airY = new Float32Array(AIR_COUNT);
  const airA = new Float32Array(AIR_COUNT);
  const airOrbitR = new Float32Array(AIR_COUNT);
  const airOrbitW = new Float32Array(AIR_COUNT);
  const airPhase = new Float32Array(AIR_COUNT);
  const airEcc = new Float32Array(AIR_COUNT);
  const airTilt = new Float32Array(AIR_COUNT);
  const airSpark = new Float32Array(AIR_COUNT);
  for (let i = 0; i < AIR_COUNT; i++) {
    airOrbitR[i] = 0.22 + 0.72 * Math.sqrt((i + 0.5) / AIR_COUNT);
    airOrbitW[i] = (i % 2 === 0 ? 1 : -1) * (0.22 + 0.45 * rng());
    airPhase[i] = (i / AIR_COUNT) * TAU + rng() * 0.4;
    airEcc[i] = 0.58 + 0.42 * rng();
    airTilt[i] = rng() * PI;
  }

  const projX = new Float32Array(16);
  const projY = new Float32Array(16);
  const projZ = new Float32Array(16);

  // One tracker per instrument: which native language is it speaking, and how far is it on its
  // way to the next one. In Chorus every instrument can be sung by a different world.
  const makeVoice = () => ({ a: 0, va: 0, b: 0, vb: 0, m: 0, lastA: -1, lastVA: 0, prevB: 0, prevVB: 0, prevM: 0, from: 0, fromV: 0, jump: 1 });
  const voiceMel = makeVoice();
  const voiceBass = makeVoice();
  const voiceSnare = makeVoice();
  const voiceHat = makeVoice();
  const voices = [voiceMel, voiceBass, voiceSnare, voiceHat];

  // Compile GPU pipeline once
  try {
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      program = null;
      throw new Error('Polyphonic ensemble link failed: ' + log);
    }
    vao = gl.createVertexArray();
    vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts.byteLength, gl.DYNAMIC_DRAW);
    const stride = FLOATS_PER_VERT * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 16);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, stride, 24);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  } catch (err) {
    console.error('[ekatva] polyphonic ensemble init failed:', err);
  }

  // Aspect-normalized coordinates: y in [-1, 1], x in [-aspect, aspect]
  let curH = 1080;
  let invAspect = 9 / 16;
  let pxToNdcY = 2 / 1080;

  // Pointer magnetic deflection in aspect-normalized space (strictly 0 when idle!)
  let ptrActive = 0;
  let ptrX = 0;
  let ptrY = 0;
  let ptrEnergy = 0;
  let ptrVx = 0;
  let ptrVy = 0;
  let defX = 0, defY = 0;

  // Dimensional rift, in the same space (every amplitude strictly 0 when idle!)
  let riftVisual = 0;        // smoothed riftPower: what is really visible
  let riftAge = 9;
  let riftStep = 0;          // rift time that passed this frame (slower while the click is held)
  let riftSeed = -1, riftSeedInt = 0;
  let riftBorn = false;      // this frame still owes the native figure burst
  let riftLit = false;       // something of a rift is left to clean up
  let riftSerial = 0;
  let rfX = 0, rfY = 0, rfCharge = 0, rfShock = 0, rfTear = 0, rfSign = 1;
  let bendOn = false, bendTwist = 0, bendCrest = 0, bendPart = 0;
  let vertCap = MAX_VERTS;

  function deflectPoint(x, y) {
    defX = x; defY = y;
    if (ptrActive > 0.001) {
      const dx = x - ptrX;
      const dy = y - ptrY;
      const d2 = dx * dx + dy * dy;
      const env = Math.exp(-d2 * 5.2) * ptrActive;
      const dist = Math.sqrt(d2 + 1e-4);
      // Swirl + gentle magnetic parting around pointer
      const push = 0.095 * (0.45 + 0.65 * ptrEnergy) * env;
      const swirl = 0.075 * ptrEnergy * env;
      const nx = dx / dist;
      const ny = dy / dist;
      defX = x + nx * push - ny * swirl + ptrVx * 0.022 * env;
      defY = y + ny * push + nx * swirl + ptrVy * 0.022 * env;
    }
    if (bendOn) {
      // Reality shockwave: lines wind around the portal, and bow and ripple where the crest passes
      const dx = defX - rfX;
      const dy = defY - rfY;
      const d2 = dx * dx + dy * dy;
      const dist = Math.sqrt(d2 + 1e-4);
      const k = (dist - rfShock) * 5.5;
      const crest = bendCrest * Math.exp(-k * k);
      const turn = rfSign * (bendTwist * Math.exp(-d2 * 1.7) + 0.34 * crest * Math.cos(k * 2.6));
      const push = bendPart * Math.exp(-d2 * 7) + crest * (0.14 + 0.045 * Math.sin(dist * 26 - riftAge * 9));
      const c = Math.cos(turn), s = Math.sin(turn), g = 1 + push / dist;
      defX = rfX + (dx * c - dy * s) * g;
      defY = rfY + (dx * s + dy * c) * g;
    }
  }

  // Push one screen-space anti-aliased calligraphic quad into the dynamic vertex buffer.
  // u0/u1 = 0.5 marks a joined end (no taper), so polylines read as one unbroken stroke.
  function pushQuad(x0, y0, x1, y1, widthPx, alpha0, alpha1, col, u0, u1, extMul) {
    if (vertCount + VERTS_PER_QUAD > vertCap || (alpha0 < 0.004 && alpha1 < 0.004)) return;
    const limX = asp + 0.12;
    if ((x0 > limX && x1 > limX) || (x0 < -limX && x1 < -limX) || (y0 > 1.12 && y1 > 1.12) || (y0 < -1.12 && y1 < -1.12)) return;
    if (ptrActive > 0.001 || bendOn) {
      deflectPoint(x0, y0); x0 = defX; y0 = defY;
      deflectPoint(x1, y1); x1 = defX; y1 = defY;
    }
    // Direction in pixel-isotropic space
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (!(len > 1e-5)) return;
    const nx = -dy / len;
    const ny = dx / len;

    // Anti-aliasing padding: guarantees ultra-fine sub-pixel hairlines never flicker or break!
    const coreHalf = Math.max(0.32, widthPx * 0.5);
    const totalHalfPx = coreHalf + 1.35;
    const coreFrac = coreHalf / totalHalfPx;
    const off = totalHalfPx * pxToNdcY;
    const ox = nx * off * invAspect;
    const oy = ny * off;
    // Slight length extension for smooth endcaps
    const ext = Math.min(len * 0.45, off * 0.65) * extMul;
    const ex = (dx / len) * ext * invAspect;
    const ey = (dy / len) * ext;

    const p0x = x0 * invAspect - ex, p0y = y0 - ey;
    const p1x = x1 * invAspect + ex, p1y = y1 + ey;

    const r = col[0], g = col[1], b = col[2];
    const a0 = clamp(alpha0, 0, 0.96);
    const a1 = clamp(alpha1, 0, 0.96);
    let o = vertCount * FLOATS_PER_VERT;

    // Tri 1: (p0 - off), (p0 + off), (p1 + off)
    verts[o++] = p0x - ox; verts[o++] = p0y - oy; verts[o++] = u0; verts[o++] = -1; verts[o++] = coreFrac; verts[o++] = a0; verts[o++] = r; verts[o++] = g; verts[o++] = b;
    verts[o++] = p0x + ox; verts[o++] = p0y + oy; verts[o++] = u0; verts[o++] =  1; verts[o++] = coreFrac; verts[o++] = a0; verts[o++] = r; verts[o++] = g; verts[o++] = b;
    verts[o++] = p1x + ox; verts[o++] = p1y + oy; verts[o++] = u1; verts[o++] =  1; verts[o++] = coreFrac; verts[o++] = a1; verts[o++] = r; verts[o++] = g; verts[o++] = b;
    // Tri 2: (p0 - off), (p1 + off), (p1 - off)
    verts[o++] = p0x - ox; verts[o++] = p0y - oy; verts[o++] = u0; verts[o++] = -1; verts[o++] = coreFrac; verts[o++] = a0; verts[o++] = r; verts[o++] = g; verts[o++] = b;
    verts[o++] = p1x + ox; verts[o++] = p1y + oy; verts[o++] = u1; verts[o++] =  1; verts[o++] = coreFrac; verts[o++] = a1; verts[o++] = r; verts[o++] = g; verts[o++] = b;
    verts[o++] = p1x - ox; verts[o++] = p1y - oy; verts[o++] = u1; verts[o++] = -1; verts[o++] = coreFrac; verts[o++] = a1; verts[o++] = r; verts[o++] = g; verts[o++] = b;

    vertCount += VERTS_PER_QUAD;
  }

  // ---------------------------------------------------------------------------
  // Pen in a local frame (position, scale, rotation): shared by figures, darts, nodes and anchors
  // ---------------------------------------------------------------------------
  let fX = 0, fY = 0, fS = 1, fC = 1, fN = 0;
  let penX = 0, penY = 0, penU = 0;

  function frame(x, y, scale, rot) {
    fX = x; fY = y; fS = scale; fC = Math.cos(rot); fN = Math.sin(rot);
  }
  function mv(x, y) {
    penX = fX + (x * fC - y * fN) * fS;
    penY = fY + (x * fN + y * fC) * fS;
    penU = 0;
  }
  function ln(x, y, w, a, col) {
    const nx = fX + (x * fC - y * fN) * fS;
    const ny = fY + (x * fN + y * fC) * fS;
    pushQuad(penX, penY, nx, ny, w, a, a, col, penU, 0.5, 0.2);
    penX = nx; penY = ny; penU = 0.5;
  }
  function seg(x0, y0, x1, y1, w, a, col) {
    pushQuad(
      fX + (x0 * fC - y0 * fN) * fS, fY + (x0 * fN + y0 * fC) * fS,
      fX + (x1 * fC - y1 * fN) * fS, fY + (x1 * fN + y1 * fC) * fS,
      w, a, a, col, 0, 1, 1
    );
  }
  // A crisp tiny round jewel-pearl bead (preserves local scale r, zero chunky bar or square blowup!)
  function dot(x, y, r, a, col) {
    poly(x, y, Math.max(r * 0.52, 0.022), 6, 0, 0.88, a, col);
  }
  function oval(x, y, rx, ry, rot, n, w, a, col, a0 = 0, span = TAU) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const closed = span > 6.28;
    for (let i = 0; i <= n; i++) {
      const t = a0 + (i / n) * span;
      const lx = Math.cos(t) * rx, ly = Math.sin(t) * ry;
      const qx = x + lx * c - ly * s, qy = y + lx * s + ly * c;
      if (i === 0) { mv(qx, qy); if (closed) penU = 0.5; } else ln(qx, qy, w, a, col);
    }
  }
  function circ(x, y, r, n, w, a, col, a0 = 0, span = TAU) { oval(x, y, r, r, 0, n, w, a, col, a0, span); }
  function poly(x, y, r, n, rot, w, a, col) { oval(x, y, r, r, 0, n, w, a, col, rot, TAU); }

  // Pitch (centred, about -0.5..0.5) as it sounded `lag` seconds ago, continuous in time
  function pitchAt(lag) {
    const j = (lag - histAcc) / HSTEP;
    if (j <= 0) return histAcc > 1e-5 ? lerp(pitchSmooth, histPitch[histHead], clamp(lag / histAcc)) : pitchSmooth;
    const k = j | 0;
    if (k >= HN - 2) return histPitch[(histHead + 2) & (HN - 1)];
    return lerp(histPitch[(histHead - k + HN) & (HN - 1)], histPitch[(histHead - k - 1 + HN) & (HN - 1)], j - k);
  }

  // Edition tuning shared by both curve writers: mirror + tilt around the screen centre
  function orientCurve(B, n, ang, flip) {
    const c = Math.cos(ang), s = Math.sin(ang);
    for (let i = 0; i <= n; i++) {
      const x = B.x[i] * flip, y = B.y[i];
      B.x[i] = x * c - y * s;
      B.y[i] = x * s + y * c;
    }
  }

  // Lacquer fracture walk used by kintsugi: node offsets are hashed, segments stay razor straight
  let crX = 0, crY = 0;
  function crackPoint(s, u, ox, oy, th, jit, seed) {
    const k = Math.floor(u * 12), f = u * 12 - k;
    const o0 = k === 0 ? 0 : hash(seed + s * 57 + k) - 0.5;
    const o1 = hash(seed + s * 57 + k + 1) - 0.5;
    const lat = lerp(o0, o1, f) * jit * (0.4 + u);
    const r = u * 1.9;
    crX = ox + Math.cos(th) * r - Math.sin(th) * lat;
    crY = oy + Math.sin(th) * r + Math.cos(th) * lat;
  }

  // ===========================================================================
  // VOICE 1: MELODY. Ten trajectory grammars, one native construction per world.
  // Writes strand s of world profile p (edition v) into buffer B: position, alpha and width.
  // ===========================================================================
  function fillMelody(p, v, s, B) {
    const X = B.x, Y = B.y, A = B.a, W = B.w;
    const N = MEL_N;
    const S = p.mN;
    const amp = p.mAmp * (0.42 + 0.78 * vMel + 0.18 * Math.abs(vVel));
    const ph = melPhase * p.mSpd + ED_PHASE[v];
    const q = (s - (S - 1) * 0.5) / Math.max(1, (S - 1) * 0.5);
    const sg = s & 1 ? -1 : 1;
    const cv = p.mCurve * ED_CURVE[v];
    const spr = p.mSpr * ED_SCALE[v];
    const span = p.mLag;
    const sub = p.mSub;

    switch (p.mStyle) {
      case 0: // calligraphic
        for (let i = 0; i <= N; i++) {
          const u = i / N, t = u * 2 - 1;
          const h = pitchAt(u * span + s * 0.03);
          if (sub === 0) {
            // glass-ribbons: golden-ratio silk braid sweeping across the full width
            const env = Math.sin(PI * u);
            X[i] = t * asp * 1.04 + amp * 0.45 * Math.cos(t * cv * PHI * 2 + ph + s * GOLDEN_ANGLE);
            Y[i] = h * (0.55 + 0.75 * env) + q * spr * Math.cos(t * cv + ph * 0.5 + s * 1.2) + amp * Math.sin(t * cv * PHI + ph + s * GOLDEN_ANGLE);
            A[i] = 0.22 + 0.78 * env;
            W[i] = 0.5 + 1.2 * (0.5 + 0.5 * Math.sin(t * cv * 2 + ph * 1.3 + s));
          } else if (sub === 1) {
            // lotus: petal pairs opening from the root of the flower, tips lifted by pitch
            const pair = ((s >> 1) - 1.5) / 1.5;
            const r = u * (1.45 + 0.35 * h);
            const th = PI * 0.5 + pair * spr * (0.55 + 0.45 * u) + sg * Math.sin(PI * u) * (0.20 + amp * 0.55) + 0.05 * Math.sin(ph * 0.6 + pair * 2);
            X[i] = Math.cos(th) * r * 1.15;
            Y[i] = -0.86 + Math.sin(th) * r + h * 0.35 * u;
            A[i] = 0.35 + 0.65 * Math.sin(PI * Math.min(1, u * 1.05));
            W[i] = 0.5 + 1.3 * Math.sin(PI * u);
          } else {
            // stardust-lotus: stippled logarithmic star arms
            const r = 0.06 + 1.12 * spr * Math.pow(u, 0.85) * (1 + h * 0.4);
            const th = (s / S) * TAU + ph * 0.30 + u * cv * GOLDEN_ANGLE + amp * 0.5 * Math.sin(u * 7 - ph);
            X[i] = Math.cos(th) * r * 1.32;
            Y[i] = Math.sin(th) * r * 0.90;
            A[i] = (1 - u * 0.75) * (i % 3 === 0 ? 0.12 : 1);
            W[i] = 0.55 + 1.2 * (1 - u) + (i % 6 === 1 ? 0.9 : 0);
          }
        }
        break;

      case 1: { // gothic-rib (cathedral): nave of nested lancets, aisles left and right
        const nave = s < 3;
        const cx = nave ? 0 : (s & 1 ? -1 : 1) * asp * (s < 5 ? 0.56 : 0.86);
        const w = nave ? asp * (0.13 + 0.10 * s) * ED_SCALE[v] : asp * 0.13;
        const y0 = nave ? -0.18 - 0.10 * s : -0.42;
        const h0 = pitchAt(s * 0.14) + 0.5;
        const H = (nave ? 0.62 + 0.10 * s : 0.46) * (0.62 + 0.72 * h0);
        for (let i = 0; i <= N; i++) {
          const u = i / N;
          const side = u < 0.5 ? -1 : 1;
          const uu = (u < 0.5 ? u : 1 - u) * 2;
          let x, y;
          if (uu < 0.5) { x = -w; y = lerp(-1.06, y0, uu * 2); }
          else {
            const th = PI - (uu - 0.5) * 2 * (PI / 3); // equilateral pointed arch
            x = w + 2 * w * Math.cos(th);
            y = y0 + (Math.sin(th) / 0.8660254) * H;
          }
          if (i === N / 2) y += 0.05 + 0.24 * vMel; // the soaring spire
          X[i] = cx + side * x + amp * 0.05 * Math.sin(y * 5 * cv + ph + s);
          Y[i] = y;
          A[i] = 0.30 + 0.70 * uu;
          W[i] = 0.75 + 0.65 * uu;
        }
        break;
      }

      case 2: { // double-helix
        const pair = s >> 1;
        const dir = pair & 1 ? -1 : 1;
        for (let i = 0; i <= N; i++) {
          const u = i / N, t = u * 2 - 1;
          const h = pitchAt(u * span);
          if (sub === 0) {
            // energybody: Ida and Pingala around a central Sushumna
            const psi = t * cv * 2 * dir + ph * 0.7 * dir + (s & 1) * PI;
            const spine = s === S - 1;
            const R = spine ? 0 : spr * (1 + 0.75 * pair) * (0.45 + 0.55 * Math.cos(t * 1.35)) * (0.75 + amp * 2);
            const z = Math.cos(psi);
            X[i] = Math.sin(psi) * R + h * 0.45 * Math.cos(t * 1.4);
            Y[i] = t * 0.98;
            A[i] = (spine ? 0.75 : 0.42 + 0.45 * (0.5 + 0.5 * z)) * smoothstep(0, 0.08, 1 - Math.abs(t));
            W[i] = spine ? 1.35 : 0.65 + 0.75 * (0.5 + 0.5 * z);
          } else {
            // murmuration: loose flocks braiding along a banking flight path
            const psi = t * cv * 2 * dir + ph + (s & 1) * PI;
            const swell = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.7 + pair * 1.3 + ph * 0.21));
            X[i] = t * asp * 1.08 + Math.cos(psi) * spr * 0.7 * swell;
            Y[i] = (pair - 1.5) * 0.30 + 0.26 * Math.sin(t * 1.5 + ph * 0.32 + pair * 1.1) + h * 0.80 + Math.sin(psi) * spr * (1 + amp * 4) * swell;
            A[i] = (0.30 + 0.70 * (0.5 + 0.5 * Math.cos(psi))) * Math.sin(PI * u);
            W[i] = 0.6 + 0.8 * swell;
          }
        }
        break;
      }

      case 3: { // orthogonal: every other point turns an exact right angle
        const cols = N >> 1;
        for (let i = 0; i <= N; i++) {
          const col = (i + 1) >> 1, row = i >> 1;
          const packet = 0.5 + 0.5 * Math.cos(TAU * ((row / cols) * 2 - ph * 0.22 + s * 0.37));
          if (sub === 0) {
            // ascii-hypercube: Manhattan data traces carrying the melody as stair levels
            const h = pitchAt((row / cols) * span);
            X[i] = (col / cols * 2 - 1) * asp * 1.05;
            Y[i] = softq(h * 1.25 + q * spr + amp * Math.sin(row * 0.55 * cv + s * 1.7 + ph * 0.4), 0.09);
            A[i] = 0.24 + 0.76 * packet * packet * packet;
            W[i] = 0.9 + 0.7 * packet;
          } else if (sub === 1) {
            // conduit-weave: diagonal pipe serpentine, teeth widen with the lead voice
            const h = pitchAt((row / cols) * span);
            const tooth = (row + s) & 1 ? 1 : -1;
            X[i] = (col / cols * 2 - 1) * 2.05;
            Y[i] = q * spr * 1.25 + tooth * (0.03 + amp * 0.42) + softq(h * 0.7 + 0.08 * Math.sin(row * 0.8 + s + ph * 0.3), 0.12);
            A[i] = 0.34 + 0.66 * packet * packet;
            W[i] = 1;
          } else {
            // archaic-citadel: mirrored terraces, the pitch climbs outward from the summit
            const m = Math.min(1, Math.abs(row + 0.5 - cols * 0.5) / (cols * 0.5));
            const h = pitchAt(m * span * 0.6) + 0.5;
            X[i] = (col / cols * 2 - 1) * asp * (0.92 - s * 0.05);
            Y[i] = -0.78 + s * 0.055 + softq((1 - m) * (0.55 + spr * 1.4 * h + amp) * (0.55 + s * 0.13), 0.10);
            A[i] = 0.35 + 0.65 * (1 - m) * (0.6 + 0.4 * packet);
            W[i] = 1.25 - 0.5 * m;
          }
        }
        break;
      }

      case 4: { // vertical-rain
        const x0 = ((s + 0.5) / S * 2 - 1) * asp * 0.93;
        if (sub === 0) {
          // suspended-rain: hanging crystal threads, glints falling, pitch plucks each string
          const L = 1.30 + 0.80 * frac(s * GOLD + 0.3 + v * 0.17);
          for (let i = 0; i <= N; i++) {
            const u = i / N;
            const glint = 0.5 + 0.5 * Math.cos(TAU * (u * 1.5 - ph * 0.20 + s * GOLD));
            const g4 = glint * glint * glint * glint;
            X[i] = x0 + Math.sin(u * cv * 3 + ph * 0.6 + s * 1.9) * amp * u + pitchAt(u * span + s * 0.06) * 0.34 * Math.sin(PI * u);
            Y[i] = 1.06 - L * u;
            A[i] = (0.20 + 0.80 * g4) * (1 - u * u * 0.55);
            W[i] = 0.6 + 1.5 * g4;
          }
        } else {
          // signal-spires: tapering masts, every tower stands as tall as its own past pitch
          const h = pitchAt(s * 0.20) + 0.5;
          const H = (0.45 + 1.05 * h) * (0.62 + 0.48 * frac(s * GOLD + v * 0.31)) * ED_SCALE[v] + amp;
          for (let i = 0; i <= N; i++) {
            const u = i / N;
            const uu = u < 0.5 ? u * 2 : 2 - u * 2;
            const wid = uu > 0.80 ? 0.0035 : 0.062 * (1 - softq(uu, 0.27) * 0.95);
            const pulse = 0.5 + 0.5 * Math.cos(TAU * (uu * 1.5 - ph * 0.22 + s * 0.29));
            X[i] = x0 + (u < 0.5 ? -1 : 1) * wid;
            Y[i] = -1.04 + uu * H;
            A[i] = 0.35 + 0.65 * pulse * pulse;
            W[i] = 1.15 - 0.45 * uu;
          }
        }
        break;
      }

      case 5: // kintsugi-crack
        if (sub === 0) {
          // kintsugi-plate: lacquer seams running from one impact point, branches forking off
          const seed = 977 + v * 131;
          const ox = 0.42 * Math.cos(ED_PHASE[v] + 0.6), oy = 0.24 * Math.sin(ED_PHASE[v] * 1.7 + 0.9);
          const par = s < 5 ? s : s - 5;
          const th = par * (TAU / 5) + (hash(seed + par) - 0.5) * 0.7;
          const reach = 0.42 + 0.75 * vMel;
          crackPoint(par, 0.35, ox, oy, th, amp * 1.5 + 0.14, seed);
          const bx = crX, by = crY;
          for (let i = 0; i <= N; i++) {
            const u = i / N;
            const h = pitchAt(u * span) * 0.30 * u;
            if (s < 5) crackPoint(par, u, ox, oy, th, amp * 1.5 + 0.14, seed);
            else crackPoint(s, u * 0.6, bx, by, th + (s & 1 ? 0.75 : -0.75), amp + 0.10, seed);
            X[i] = crX - Math.sin(th) * h;
            Y[i] = crY + Math.cos(th) * h;
            A[i] = 1 - 0.88 * smoothstep(reach, reach + 0.28, u);
            W[i] = (1.35 - 0.85 * u) * (i % 4 === 0 ? 1.75 : 1);
          }
        } else if (sub === 1) {
          // expressionism: a few enormous gestural slashes, dry-brush breaks in the pigment
          const seed = 311 + v * 71 + s * 19;
          for (let i = 0; i <= N; i++) {
            const u = i / N, t = u * 2 - 1;
            const k = i >> 3, f = (i & 7) / 8;
            const z0 = (k & 1 ? 1 : -1) * (0.30 + 0.70 * hash(seed + k));
            const z1 = (k & 1 ? -1 : 1) * (0.30 + 0.70 * hash(seed + k + 1));
            const dry = hash(seed * 7 + i);
            X[i] = t * asp * (0.62 + 0.34 * hash(seed + 90)) * sg + 0.18 * Math.sin(ph * 0.3 + s * 2.1);
            Y[i] = q * spr * 1.5 + lerp(z0, z1, f) * amp * 1.15 + pitchAt(u * span) * 0.95 + t * 0.30 * sg;
            A[i] = (dry < 0.16 ? 0.22 : 0.55 + 0.45 * dry) * Math.sin(PI * clamp(u * 1.04 + 0.01));
            W[i] = 0.55 + 1.7 * Math.sin(PI * u) * (0.6 + 0.4 * dry);
          }
        } else {
          // origami-vault: mirrored accordion creases, mountain and valley folds alternate
          for (let i = 0; i <= N; i++) {
            const u = i / N, t = u * 2 - 1, at = Math.abs(t);
            const k = i >> 2, f = (i & 3) / 4;
            const z = k & 1 ? 1 - 2 * f : -1 + 2 * f;
            X[i] = t * asp * 1.04;
            Y[i] = q * spr * (0.55 + 0.75 * at) + z * (0.05 + amp) * (0.45 + 0.75 * at) * (s & 1 ? 0.8 : 1) + pitchAt(at * span) * 0.85 + 0.08 * Math.sin(ph * 0.4) * (1 - at);
            A[i] = (0.55 + 0.45 * (i % 4 === 0 ? 1 : 0.6)) * (1 - 0.45 * at);
            W[i] = k & 1 ? 1.25 : 0.70;
          }
        }
        break;

      case 6: // orbital-polar
        for (let i = 0; i <= N; i++) {
          const u = i / N, th = u * TAU;
          const h = pitchAt(span * (1 - Math.abs(2 * u - 1))); // mirrored in time so loops close
          if (sub === 0) {
            // orbital-singularity: precessing Kepler ellipses, a bright body sweeps each orbit
            const e = 0.28 + 0.09 * (s % 4);
            const a = spr * (0.62 + 0.24 * s);
            const r = a * (1 - e * e) / (1 + e * Math.cos(th)) * (1 + h * 0.35);
            const an = th + s * 0.62 + ph * 0.10 * sg;
            const body = 0.5 + 0.5 * Math.cos(th - ph * (1.7 / (1 + s * 0.4)) - s);
            const b2 = body * body, b8 = b2 * b2 * b2 * b2;
            X[i] = Math.cos(an) * r * 1.35;
            Y[i] = Math.sin(an) * r * (0.42 + 0.05 * s);
            A[i] = 0.24 + 0.76 * b8;
            W[i] = 0.75 + 1.6 * b8;
          } else if (sub === 1) {
            // chromatic-orb: hypotrochoid looplets drawn on the skin of the sphere
            const k = 3 + (Math.max(0, p.mSym + ED_SYM[v] + s) % 3);
            const g = spr * (0.80 + 0.07 * s) * (1 + h * 0.45);
            X[i] = g * (Math.cos(th + ph * 0.10) + amp * 1.05 * Math.cos(k * th - ph * 0.45 + s));
            Y[i] = g * (Math.sin(th + ph * 0.10) - amp * 1.05 * Math.sin(k * th - ph * 0.45 + s));
            A[i] = 0.45 + 0.55 * Math.sin(th * 2 + ph + s);
            W[i] = 0.7 + 0.6 * (0.5 + 0.5 * Math.cos(th * k));
          } else if (sub === 2) {
            // toric-plasma: magnetic dipole shells, plasma packets racing pole to pole
            const phi = u * PI;
            const L = spr * (0.80 + 0.42 * (s >> 1)) * (1 + h * 0.60 + amp * 0.4);
            const sn = Math.sin(phi);
            const r = L * sn * sn;
            const flow = 0.5 + 0.5 * Math.cos(TAU * (u * 2 - ph * 0.30 * sg + s * 0.21));
            X[i] = sg * r * sn * 1.35;
            Y[i] = r * Math.cos(phi) * 1.75;
            A[i] = 0.30 + 0.70 * flow * flow;
            W[i] = 0.7 + 1.0 * flow * flow;
          } else if (sub === 3) {
            // maurer-rose: the strands are consecutive arcs of ONE true Maurer walk (d degrees)
            const n = Math.max(2, p.mSym + ED_SYM[v]);
            const step = s * N + i;
            const wt = step * MAURER_DEG[v] * (PI / 180);
            const r = spr * Math.sin(n * wt) * (0.90 + 0.42 * pitchAt((step % 97) * 0.012) + amp * 0.35);
            X[i] = Math.cos(wt + ph * 0.08) * r;
            Y[i] = Math.sin(wt + ph * 0.08) * r;
            A[i] = 0.40 + 0.35 * Math.sin(step * 0.13 - ph * 1.6);
            W[i] = 0.9;
          } else {
            // poincare-garden: hyperbolic geodesics, pitch widens or tightens each arc
            const al = (s / S) * TAU + ph * 0.10;
            const del = clamp(0.42 + 0.55 * (pitchAt(s * 0.13) + 0.5) + amp * 0.35 + 0.10 * Math.sin(ph * 0.5 + s), 0.20, 1.35);
            const R = spr * 1.0;
            const D = R / Math.cos(del), rho = R * Math.tan(del);
            const be = al + PI + (u * 2 - 1) * (PI * 0.5 - del);
            X[i] = Math.cos(al) * D + Math.cos(be) * rho;
            Y[i] = Math.sin(al) * D + Math.sin(be) * rho;
            A[i] = 0.45 + 0.55 * Math.sin(PI * u);
            W[i] = 0.55 + 1.0 * Math.sin(PI * u);
          }
        }
        break;

      case 7: // radial-tunnel
        for (let i = 0; i <= N; i++) {
          const u = i / N;
          if (sub === 0) {
            // starburst-tunnel: spiral rays from the vanishing point, pitch waves fly outward
            const r = 0.05 + 2.0 * u * u;
            const th = (s / S) * TAU + ph * 0.10 + cv * (1 - u) * 1.1 + pitchAt(u * span) * 0.75 * (1 - u * 0.45) + amp * 0.12 * Math.sin(u * 9 - ph * 1.4);
            const flow = 0.5 + 0.5 * Math.cos(TAU * (u * 2.2 - ph * 0.45 + (s & 1) * 0.5));
            X[i] = Math.cos(th) * r;
            Y[i] = Math.sin(th) * r;
            A[i] = (0.20 + 0.80 * u) * (0.45 + 0.55 * flow);
            W[i] = 0.35 + 1.75 * u;
          } else if (sub === 1) {
            // catoptric: one beam bouncing between facing mirrors into receding depth
            const k = i / 6, k0 = Math.floor(k), f = k - k0;
            const z0 = 1 / (1 + k0 * 0.62), z1 = 1 / (1 + (k0 + 1) * 0.62);
            const s0 = ((k0 + s) & 1 ? 1 : -1), s1 = -s0;
            const ya = q * spr + pitchAt(k0 * 0.17) * 0.9 + amp * Math.sin(ph * 0.5 + s + k0);
            const yb = q * spr + pitchAt((k0 + 1) * 0.17) * 0.9 + amp * Math.sin(ph * 0.5 + s + k0 + 1);
            X[i] = lerp(s0 * z0, s1 * z1, f) * asp * 1.02;
            Y[i] = lerp(ya * z0, yb * z1, f);
            A[i] = (1 - u * 0.70) * (i % 6 === 0 ? 1 : 0.72);
            W[i] = 0.45 + 1.3 * (1 - u);
          } else {
            // spectral-salvo: ballistic arcs, a shell climbs to an apogee set by the pitch
            const lane = q * spr;
            const apex = 0.75 + 0.95 * (pitchAt(s * 0.15) + 0.5) + amp * 0.25;
            const uu = u * 0.74;
            const head = frac(ph * 0.17 + s * GOLD);
            const behind = head - u;
            X[i] = lane * asp * 0.55 + (lane * 0.8 + 0.35 * Math.sin(s * 2.1 + ED_PHASE[v])) * uu * 1.3;
            Y[i] = -1.04 + 4 * apex * uu * (1 - uu);
            A[i] = 0.10 + (behind > 0 ? Math.exp(-behind * 4.5) : Math.exp(behind * 40)) * Math.sin(PI * head) * 0.95;
            W[i] = 0.55 + (behind > 0 ? 1.7 * Math.exp(-behind * 7) : 0);
          }
        }
        break;

      case 8: { // botanical-tendril: grown by turning a heading, never by plotting a wave
        const ds = 1 / N;
        if (sub === 2) {
          // suminagashi: ink rings on water, stirred by one vortex and combed once
          const r0 = (0.16 + 0.115 * s) * spr;
          const vx = 0.42 * Math.cos(ED_PHASE[v] + 1), vy = 0.22 * Math.sin(ED_PHASE[v] + 2);
          for (let i = 0; i <= N; i++) {
            const u = i / N, th = u * TAU;
            const h = pitchAt(span * (1 - Math.abs(2 * u - 1)));
            const r = r0 * (1 + h * 0.55) + amp * 0.10 * Math.sin(3 * th + ph * 0.4 + s * 0.5);
            let x = Math.cos(th) * r * 1.35, y = Math.sin(th) * r;
            const dx = x - vx, dy = y - vy;
            const tw = cv * Math.exp(-(dx * dx + dy * dy) * 3.2) * Math.sin(ph * 0.22);
            const c = Math.cos(tw), sn = Math.sin(tw);
            x = vx + dx * c - dy * sn; y = vy + dx * sn + dy * c;
            X[i] = x;
            Y[i] = y + (0.07 + amp * 0.22) * Math.sin(x * 4.6 + 0.6 + ph * 0.15);
            A[i] = 0.55 + 0.35 * Math.sin(th + s + ph * 0.3);
            W[i] = 0.5 + 1.2 * (0.5 + 0.5 * Math.sin(th * 2 + s * 1.3));
          }
          break;
        }
        if (sub === 4) {
          // neon-unfold: hand-sketched pods, each outline nested around a smaller twin
          const pod = s >> 1, inner = s & 1;
          const cx = (pod - 1.5) * asp * 0.46, cy = 0.30 * Math.sin(pod * 2.4 + ED_PHASE[v]) + pitchAt(pod * 0.16) * 0.6;
          const R = spr * (inner ? 0.62 : 1) * (0.80 + 0.35 * hash(pod + v * 9)) * (0.9 + amp * 0.6);
          for (let i = 0; i <= N; i++) {
            const th = (i / N) * TAU, c = Math.cos(th), sn = Math.sin(th);
            const box = Math.pow(Math.pow(Math.abs(c), 3.2) + Math.pow(Math.abs(sn), 3.2), -1 / 3.2);
            const wob = 1 + 0.045 * Math.sin(3 * th + ph * 0.5 + pod) + 0.03 * Math.sin(7 * th - ph * 0.3 + s);
            const tw = 0.25 * Math.sin(ph * 0.25 + pod);
            const x = c * box * R * wob, y = sn * box * R * wob * 0.92;
            X[i] = cx + x * Math.cos(tw) - y * Math.sin(tw);
            Y[i] = cy + x * Math.sin(tw) + y * Math.cos(tw);
            A[i] = inner ? 0.95 : 0.62 + 0.30 * Math.sin(th * 2 - ph);
            W[i] = inner ? 1.35 : 0.85;
          }
          break;
        }
        let x, y, L;
        if (sub === 0) { x = q * asp * 0.74; y = -1.05; L = 1.75 + 0.25 * sg; }        // veined-canopy
        else if (sub === 1) { const a0 = (s / S) * TAU; x = Math.cos(a0) * 0.10; y = Math.sin(a0) * 0.10; L = 1.45 * spr + 0.2; } // flora
        else { x = q * 0.42 * spr * 1.6; y = 0.80 - 0.10 * q * q; L = 1.75; }          // glass-medusa
        for (let i = 0; i <= N; i++) {
          const u = i / N;
          const h = pitchAt(u * span);
          X[i] = x; Y[i] = y;
          let th;
          if (sub === 0) {
            // stems rise from the soil and curl into fiddleheads
            th = PI * 0.5 - q * 0.30 + amp * 1.1 * Math.sin(u * cv * 2.4 + ph * 0.45 + s) + h * 0.9 + (q < 0 ? -1 : 1) * 7.0 * Math.pow(u, 5);
            A[i] = 0.35 + 0.65 * Math.sin(PI * Math.min(1, u + 0.12));
            W[i] = 1.55 - 1.10 * u;
          } else if (sub === 1) {
            // coral tendrils coil outward from the seed
            th = (s / S) * TAU + ph * 0.06 + sg * (0.55 * u * cv + 5.2 * u * u * u * u) + h * 0.9 + amp * 0.9 * Math.sin(u * 10 + ph + s);
            A[i] = 0.90 - 0.45 * u;
            W[i] = 1.45 - 0.95 * u;
          } else {
            // tentacles trail below the bell, one travelling wave per breath
            th = -PI * 0.5 + q * 0.16 + (0.16 + u) * (0.35 + amp) * Math.sin(u * cv * 3.1 - ph * 1.05 + s * 0.8) + h * 0.7 * u;
            A[i] = (1 - u * 0.75) * smoothstep(0, 0.06, u + 0.02);
            W[i] = 1.35 - 1.0 * u;
          }
          x += Math.cos(th) * L * ds;
          y += Math.sin(th) * L * ds;
        }
        break;
      }

      default: // optical-wave: thirteen optical laws, one per world
        fillOpticalWave(p, v, s, B, amp, ph, q, sg, cv, spr, span);
    }
    orientCurve(B, N, p.mOri + p.mTilt * ED_TILT[v], ED_FLIP[v]);
  }

  function fillOpticalWave(p, v, s, B, amp, ph, q, sg, cv, spr, span) {
    const X = B.x, Y = B.y, A = B.a, W = B.w;
    const N = MEL_N, S = p.mN, sub = p.mSub;
    const pair = s >> 1;
    for (let i = 0; i <= N; i++) {
      const u = i / N, t = u * 2 - 1;
      const h = sub === 5 || sub === 6 || sub === 8 || sub === 10 || sub === 4
        ? pitchAt(span * (1 - Math.abs(2 * u - 1)))
        : pitchAt(u * span);
      switch (sub) {
        case 0: { // opart-strata: two phase-shifted zebra gratings beating into moire
          const f = cv * (s & 1 ? 1.09 : 1);
          const swell = 0.5 + 0.5 * Math.cos(t * cv * 1.3 + q * 2 - ph * 0.7);
          X[i] = t * asp * 1.25;
          Y[i] = q * spr + amp * Math.sin(t * f + q * 2.2 + ph * 0.8) + h * 0.55 * Math.exp(-q * q * 1.2);
          A[i] = 0.55 + 0.45 * swell;
          W[i] = 0.30 + 1.70 * swell;
          break;
        }
        case 1: { // polariscope: each ray enters the crystal, splits in two, leaves in parallel
          const y0 = (pair - 1.5) * spr * 0.62;
          const slope = 0.10 * (pair - 1.5) + 0.10 * Math.sin(ph * 0.25 + pair);
          const inside = clamp((u - 0.30) / 0.36);
          const fringe = 0.5 + 0.5 * Math.cos(u * 26 * cv - ph * 1.6 + sg * 1.5);
          X[i] = t * asp * 1.05;
          Y[i] = y0 + slope * t + h * 0.62 + sg * inside * (0.045 + amp * 0.42);
          A[i] = u > 0.30 && u < 0.66 ? 0.35 + 0.65 * fringe : 0.62;
          W[i] = u > 0.30 && u < 0.66 ? 0.6 + 0.9 * fringe : 0.95;
          break;
        }
        case 2: { // glyph-melt: ruled lines of type sagging into viscous drips
          const y0 = 0.86 - s * 0.29 * (spr * 2);
          const c = 0.5 + 0.5 * Math.sin(t * cv * PI + s * 2.0 + ED_PHASE[v]);
          const c2 = c * c, drip = c2 * c2 * c2 * c;
          const len = (0.10 + amp * 1.5) * (0.55 + 0.45 * Math.sin(ph * 0.45 + s * 1.3)) * (1 + h);
          X[i] = t * asp * 1.04;
          Y[i] = y0 + h * 0.16 - drip * len;
          A[i] = 0.50 + 0.50 * drip;
          W[i] = 0.65 + 1.35 * drip;
          break;
        }
        case 3: { // water-glint: broken sun glitter, rows compress toward the horizon
          const d = (s + 0.6) / S;
          const row = 0.34 - 1.24 * d * d;
          const near = 0.30 + 0.90 * d;
          const g = 0.5 + 0.5 * Math.sin(t * asp * cv * 2.6 / near + ph * 1.2 * sg + s * 2.4);
          X[i] = t * asp * 1.05;
          Y[i] = row * (spr + 0.38) + h * 0.42 * near + amp * near * Math.sin(t * asp * cv * 1.5 / near - ph + s * 1.7);
          A[i] = g * g * g * (0.5 + 0.5 * Math.sin(PI * u));
          W[i] = 0.4 + 1.6 * g * near;
          break;
        }
        case 4: { // chladni-sand: closed nodal cells of cos x + cos y = c, solved per direction
          const th = u * TAU, c = Math.cos(th), sn = Math.sin(th);
          const level = clamp(1.55 - (s >> 1) * 0.42 - h * 1.1 - amp * 0.8, 0.06, 1.92);
          let r = 1.2;
          for (let k = 0; k < 4; k++) {
            const f = Math.cos(r * c) + Math.cos(r * sn) - level;
            const g = -c * Math.sin(r * c) - sn * Math.sin(r * sn);
            r = clamp(r - f / (g < -0.12 ? g : -0.12), 0.12, 3.1);
          }
          const cell = s === 0 || s === 1 ? 0 : 1;
          const ax = cell ? ((s & 1) ? 1 : -1) : 0, ay = cell ? (s & 2 ? 1 : -1) * (s < 6 ? 1 : -1) : 0;
          X[i] = ax * 0.92 + c * r * spr;
          Y[i] = ay * 0.48 + sn * r * spr * (cell ? 0.72 : 1);
          A[i] = 0.40 + 0.60 * hash(i * 13 + s * 91);
          W[i] = 0.6 + 0.8 * hash(i * 7 + s * 37);
          break;
        }
        case 5: { // halftone-iris: Ben-Day dots riding a logarithmic iris spiral
          const r = (0.12 + 0.92 * u) * spr * (1 + h * 0.35);
          const th = (s / S) * TAU + u * cv + ph * 0.18;
          const size = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(u * 7 - ph * 1.2));
          X[i] = Math.cos(th) * r * 1.12;
          Y[i] = Math.sin(th) * r;
          A[i] = i & 1 ? 0 : 1;
          W[i] = (0.5 + 1.9 * size) * (0.6 + 0.6 * u + amp);
          break;
        }
        case 6: { // ferrofluid-crown: Rosensweig spikes standing on breathing rings
          const spikes = (p.mSym + ED_SYM[v]) > 9 ? 12 : (p.mSym + ED_SYM[v]) < 8 ? 6 : 8;
          const th = u * TAU;
          const c = Math.abs(Math.cos(th * spikes * 0.5));
          const c2 = c * c, spike = c2 * c2 * c;
          const r = spr * (0.72 + 0.20 * s) + spike * (0.07 + amp * 0.75) * (1 + 1.2 * h);
          const an = th + ph * 0.09 * sg + s * 0.26;
          X[i] = Math.cos(an) * r * 1.15;
          Y[i] = Math.sin(an) * r * 0.86;
          A[i] = 0.45 + 0.55 * spike;
          W[i] = 1.45 - 0.95 * spike;
          break;
        }
        case 7: { // caustic-cathedral: refracted light folding into cusps on the vault
          const w = Math.abs(Math.sin(t * cv * 1.6 + ph * 0.32 * sg + s * 0.9));
          const focus = 1 - w;
          X[i] = t * asp * 1.08 + 0.10 * Math.cos(t * cv * 3.2 + ph * 0.64 * sg + s * 1.8);
          Y[i] = q * spr + 0.10 + (0.06 + amp) * (1 - 2 * w) + h * 0.70;
          A[i] = 0.25 + 0.75 * focus * focus;
          W[i] = 0.50 + 1.60 * focus * focus * focus;
          break;
        }
        case 8: { // celestial-draft: a drafting pendulum mirrored on the sacred vertical axis
          const th = u * TAU;
          const k = 2 + (pair + Math.max(0, ED_SYM[v])) % 3;
          const g = spr * (0.62 + 0.13 * pair);
          X[i] = sg * (0.04 + g * (0.55 - 0.45 * Math.cos(th * k + ph * 0.16 + pair)) * (1 + h * 0.5));
          Y[i] = g * 1.22 * Math.sin(th) + amp * 0.45 * Math.sin(th * (k + 1) + ph * 0.3);
          A[i] = 0.50 + 0.40 * Math.cos(th * 2 + ph * 0.5);
          W[i] = 0.8;
          break;
        }
        case 9: { // polyhedral-swarm: a faceted helix, straight struts between lattice vertices
          const k = i >> 2, f = (i & 3) / 4;
          const a0 = k * 2.094 * cv + ph * 0.6 + s * 0.785, a1 = a0 + 2.094 * cv;
          const R = spr * (0.55 + 0.10 * s) * (0.75 + amp * 1.6);
          const y0 = Math.sin(a0) * R + pitchAt((k / 12) * span) * 0.95;
          const y1 = Math.sin(a1) * R + pitchAt(((k + 1) / 12) * span) * 0.95;
          const z = lerp(Math.cos(a0), Math.cos(a1), f) * 0.5 + 0.5;
          X[i] = t * asp * 1.06 + 0.10 * lerp(Math.cos(a0), Math.cos(a1), f);
          Y[i] = lerp(y0, y1, f);
          A[i] = 0.22 + 0.78 * z;
          W[i] = 0.55 + 0.95 * z;
          break;
        }
        case 10: { // glass: Hopf fibres, every strand links every other exactly once
          const th = u * TAU, fi = (s / S) * TAU + ph * 0.28;
          const r = spr * (0.75 + amp * 0.9) * (1 + h * 0.8);
          const rad = 0.56 + r * Math.cos(th + fi);
          const z = r * Math.sin(th + fi);
          const x = rad * Math.cos(th), y = rad * Math.sin(th);
          const depth = clamp(0.5 + (y * 0.72 + z * 0.8) * 0.75);
          X[i] = x * 1.42;
          Y[i] = y * 0.62 - z * 0.82;
          A[i] = 0.25 + 0.75 * depth;
          W[i] = 0.55 + 0.95 * depth;
          break;
        }
        case 11: { // synthesis: Panini projection grid, meridians cross bent latitudes
          const lam = (s & 1 ? t * 1.35 : ((pair - 1.5) / 1.5) * 1.15) + h * 0.40 * (s & 1 ? 0 : Math.cos(t * 1.2));
          const fi = s & 1 ? ((pair - 1.5) / 1.5) * 0.72 + h * 0.55 : t * 0.86;
          const d = 1 + 0.4 * Math.sin(ph * 0.3);
          const k = (d + 1) / (d + Math.cos(lam));
          X[i] = k * Math.sin(lam) * asp * 0.62 * spr;
          Y[i] = k * Math.tan(fi) * 0.60 * spr + amp * 0.22 * Math.sin(t * 5 + ph + s);
          A[i] = 0.40 + 0.60 * Math.cos(t * 1.4);
          W[i] = 0.6 + 0.7 * Math.cos(t * 1.4);
          break;
        }
        default: { // kinetic-tapestry: triangle-wave yarns passing over and under each other
          const over = smoothstep(-0.25, 0.25, Math.sin((t * cv * 0.5 + s * 0.5) * TAU));
          X[i] = t * asp * 1.05;
          Y[i] = q * spr + (0.03 + amp) * tri(t * cv * 0.5 + (s & 1) * 0.5 + ph * 0.05) + softq(h * 0.75, 0.05);
          A[i] = 0.22 + 0.78 * over;
          W[i] = 0.70 + 0.90 * over;
        }
      }
    }
  }

  // ===========================================================================
  // VOICE 3: BASSLINE. Seven structural choreographies, one native construction per world.
  // ===========================================================================
  function fillBass(p, v, s, B) {
    const X = B.x, Y = B.y, A = B.a, W = B.w;
    const N = BASS_N;
    const S = p.bN;
    const amp = p.bAmp * (0.35 + 0.85 * vBass);
    const ph = bassPhase * p.bSpd + ED_PHASE[v];
    const q = (s - (S - 1) * 0.5) / Math.max(1, (S - 1) * 0.5);
    const sg = s & 1 ? -1 : 1;
    const fr = p.bFreq * ED_CURVE[v];
    const sc = ED_SCALE[v];
    const sub = p.bSub;

    switch (p.bStyle) {
      case 0: // horizontal-staves (glass-ribbons): counter-current silk swells
        for (let i = 0; i <= N; i++) {
          const u = i / N, x = (u * 2 - 1) * asp * 1.08;
          const env = Math.sin(PI * u);
          const f = fr + s * 0.28, dp = ph * (0.85 + s * 0.12) * sg + s * 1.15;
          X[i] = x;
          Y[i] = -0.34 + q * 0.32 * sc + 0.08 * Math.sin(ph * 0.32 + s * 0.9)
            + (Math.sin(x * f + dp) + 0.48 * Math.cos(x * f * 0.52 - dp * 0.7)) * amp * (0.35 + 0.65 * env);
          A[i] = 0.25 + 0.75 * env;
          W[i] = 0.55 + 0.65 * env;
        }
        break;

      case 1: { // vertical-pillars
        const x0 = q * asp * 0.92;
        if (sub === 0) {
          // cathedral: organ pipes, the air column swells along each pipe
          const H = (0.62 + 0.42 * Math.abs(q)) * sc + amp * (0.8 + Math.sin(ph + s * 0.9));
          for (let i = 0; i <= N; i++) {
            const u = i / N, side = u < 0.5 ? -1 : 1;
            const uu = (u < 0.5 ? u : 1 - u) * 2;
            const mouth = clamp((uu - 0.86) / 0.14);
            const hw = 0.040 * (1 - mouth * mouth) * (1 + 1.6 * amp * Math.sin(uu * 9 * fr - ph * 2.2 + s));
            X[i] = x0 + side * hw;
            Y[i] = -1.05 + uu * H;
            A[i] = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(uu * 7 - ph * 1.6 + s));
            W[i] = 0.8 + 0.5 * uu;
          }
        } else if (sub === 1) {
          // signal-spires: stepped skyscraper blocks jumping floor by floor like a level meter
          const H = 0.16 + softq(0.55 * hash(s * 7 + v * 31) * sc + amp * (1.1 + Math.sin(ph * 1.1 + s * 1.9)), 0.075);
          for (let i = 0; i <= N; i++) {
            const u = i / N, side = u < 0.5 ? -1 : 1;
            const uu = (u < 0.5 ? u : 1 - u) * 2;
            const step = Math.floor(uu * 3.999) / 3;
            const hw = asp * 0.088 * (1 - 0.55 * step);
            X[i] = x0 + side * hw;
            Y[i] = -1.05 + (uu < 1 ? uu : 1) * H;
            A[i] = i & 1 ? 0.95 : 0.55;
            W[i] = 1;
          }
        } else {
          // suspended-rain: soft curtains swaying, water weight sliding down
          for (let i = 0; i <= N; i++) {
            const u = i / N;
            const drop = 0.5 + 0.5 * Math.cos(TAU * (u * 1.5 - ph * 0.16 + s * GOLD));
            X[i] = x0 + amp * (0.4 + u) * Math.sin(u * fr * 2.4 - ph * 0.8 + s * 0.55);
            Y[i] = 1.06 - 2.12 * u;
            A[i] = (0.15 + 0.85 * drop * drop) * Math.sin(PI * u);
            W[i] = 0.5 + 1.2 * drop * drop;
          }
        }
        break;
      }

      case 2: // concentric-rings
        for (let i = 0; i <= N; i++) {
          const u = i / N, th = u * TAU;
          const c = Math.cos(th), sn = Math.sin(th);
          if (sub === 0) {
            // orbital-singularity: photon ring plus accretion disc, its far side lensed over the hole
            if (s === 0) {
              const r = 0.29 * sc + amp * 0.35;
              X[i] = c * r; Y[i] = sn * r;
              A[i] = 0.75 + 0.25 * c; W[i] = 1.35;
            } else {
              const rx = (0.40 + 0.18 * s) * sc + amp * 0.35 * Math.sin(ph - s * 0.8);
              const x = c * rx;
              const lens = sn > 0 ? 0.40 * Math.exp(-x * x * 5.5) * Math.sqrt(sn) / (1 + s * 0.22) : 0;
              X[i] = x; Y[i] = sn * rx * 0.17 + lens;
              A[i] = 0.30 + 0.70 * (0.5 - 0.5 * c); // doppler-brightened approaching side
              W[i] = 0.65 + 0.9 * (0.5 - 0.5 * c);
            }
          } else if (sub === 1) {
            // water-glint: ripples born at three points, flattened by perspective
            const k = s % 3, age = frac(ph * 0.09 + ((s / 3) | 0) / 3 + k * 0.21);
            const r = 0.06 + age * 1.15 * sc;
            X[i] = (k - 1) * asp * 0.52 + 0.16 * Math.sin(ED_PHASE[v] + k * 2.1) + c * r;
            Y[i] = -0.48 + 0.18 * Math.cos(ED_PHASE[v] * 1.3 + k * 2.6) + sn * r * 0.30 + amp * 0.28 * Math.sin(th * 5 + ph);
            A[i] = Math.sin(PI * age) * (0.60 - 0.40 * sn);
            W[i] = 0.6 + 0.8 * (0.5 - 0.5 * sn);
          } else if (sub === 2) {
            // suminagashi: heavy ink bands displaced by later drops
            const r = (0.20 + 0.145 * s) * sc;
            const wob = amp * (Math.sin(2 * th + ph * 0.32 + s * 0.35) + 0.6 * Math.sin(5 * th - ph * 0.21 + s * 0.6));
            const x = c * (r + wob) * 1.45;
            X[i] = x;
            Y[i] = sn * (r + wob) - 0.05 + 0.10 * Math.sin(x * 2.4 + ph * 0.12);
            A[i] = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(th + s * 0.9));
            W[i] = 0.4 + 1.8 * (0.5 + 0.5 * Math.sin(th * 2 + s));
          } else if (sub === 3) {
            // halftone-iris: fat broken collars turning against each other
            const r = (0.28 + 0.125 * s) * sc + amp * 0.35 * Math.sin(ph * 1.2 - s * 0.7);
            const an = th + ph * 0.16 * sg;
            const gate = smoothstep(-0.25, 0.25, Math.cos(th * 6));
            X[i] = Math.cos(an) * r; Y[i] = Math.sin(an) * r;
            A[i] = gate; W[i] = 0.7 + 0.8 * gate;
          } else if (sub === 4) {
            // chromatic-orb: latitude circles of a glass sphere, a swell running pole to pole
            const lat = q * 1.22 + amp * 0.9 * Math.sin(ph * 0.8 - q * 2.6);
            const R = 0.70 * sc + amp * 0.35;
            const rx = R * Math.cos(lat);
            X[i] = c * rx; Y[i] = R * Math.sin(lat) * 0.96 + sn * rx * 0.27;
            A[i] = 0.62 - 0.38 * sn; W[i] = 0.9 - 0.35 * sn;
          } else if (sub === 5) {
            // poincare-garden: horocycles kissing the boundary of the disc from within
            const al = (s / S) * TAU + ph * 0.09;
            const R = 0.94 * sc;
            const rho = clamp(0.20 + amp * 1.4 + 0.10 * Math.sin(ph * 0.7 + s * 1.7), 0.08, 0.46) * R;
            X[i] = Math.cos(al) * (R - rho) + Math.cos(al + th) * rho;
            Y[i] = Math.sin(al) * (R - rho) + Math.sin(al + th) * rho;
            A[i] = 0.40 + 0.60 * (0.5 + 0.5 * c); W[i] = 0.55 + 0.85 * (0.5 + 0.5 * c);
          } else {
            // maurer-rose: petalled rings, 3 / 4 / 6 / 9 lobes so 36 samples stay exact
            const lobes = 3 + ((p.fSym + v) % 4);
            const n = lobes === 5 ? 6 : lobes === 6 ? 9 : lobes;
            const r = (0.24 + 0.13 * s) * sc * (1 + amp * 1.9 * Math.cos(n * th));
            const an = th + ph * 0.10 * sg;
            X[i] = Math.cos(an) * r; Y[i] = Math.sin(an) * r;
            A[i] = 0.65 + 0.35 * Math.cos(n * th); W[i] = 0.8 + 0.4 * Math.cos(n * th);
          }
        }
        break;

      case 3: // chevron-pleats
        for (let i = 0; i <= N; i++) {
          const u = i / N, t = u * 2 - 1;
          if (sub === 0) {
            // kinetic-tapestry: herringbone rows, the twill breathes like a loom
            const z = ((i + (s & 1) * 2) & 3);
            const saw = z === 0 ? -1 : z === 2 ? 1 : 0;
            X[i] = t * asp * 1.05;
            Y[i] = -0.40 + q * 0.46 * sc + saw * (0.022 + amp * 0.8 * (0.6 + 0.4 * Math.sin(t * 4 + ph + s * 0.4)));
            A[i] = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 5 * sg - ph * 1.2));
            W[i] = saw === 0 ? 1.15 : 0.75;
          } else if (sub === 1) {
            // origami-vault: accordion floor folding toward the viewer
            const d = frac((s + ph * 0.55) / S);
            const z = (i & 3) === 0 ? -1 : (i & 3) === 2 ? 1 : 0;
            X[i] = t * asp * (0.42 + 1.05 * d);
            Y[i] = -0.24 - 0.88 * d * d * sc + z * (0.03 + amp) * (0.20 + 0.95 * d);
            A[i] = Math.sin(PI * d) * (1 - 0.35 * Math.abs(t));
            W[i] = 0.5 + 1.0 * d;
          } else {
            // opart-strata: hard-edged diagonal chevrons, bar weight flows through the stack
            const f = 0.5 * Math.round(clamp(fr * 0.4, 1, 3));
            const beat = 0.5 + 0.5 * Math.sin(q * 3 + t * 2 - ph);
            X[i] = t * asp * 1.10;
            Y[i] = q * 0.92 * sc + 0.20 * tri(t * f + 0.25) + amp * Math.sin(t * 3 + ph + q * 2);
            A[i] = 0.55 + 0.45 * beat;
            W[i] = 0.35 + 1.45 * beat;
          }
        }
        break;

      case 4: // radial-depth
        for (let i = 0; i <= N; i++) {
          const u = i / N;
          if (sub === 0) {
            // starburst-tunnel: star rings rushing past on every bass step
            const d = frac((s + ph * 0.95) / S);
            const n = v & 1 ? 6 : 9;
            const r = 0.07 * Math.exp(3.1 * d) * (1 + (0.10 + amp) * tri(u * n));
            const th = u * TAU + d * fr * 1.6;
            X[i] = Math.cos(th) * r; Y[i] = Math.sin(th) * r;
            A[i] = Math.sin(PI * d); W[i] = 0.45 + 1.3 * d;
          } else if (sub === 1) {
            // catoptric: mirror frames receding, each reflection tilts the other way
            const d = frac((s + ph * 0.40) / S);
            const r = 0.12 * Math.exp(2.35 * d) * sc;
            const e = u * 4, k = Math.min(3, e | 0), f = (e - k) * 2 - 1;
            const rx = k === 0 ? f : k === 1 ? 1 : k === 2 ? -f : -1;
            const ry = k === 0 ? -1 : k === 1 ? f : k === 2 ? 1 : -f;
            const tw = (fr + amp) * 0.55 * Math.sin(ph * 0.35 + d * 5.0);
            const x = rx * r * 1.45, y = ry * r * 0.82;
            X[i] = x * Math.cos(tw) - y * Math.sin(tw); Y[i] = x * Math.sin(tw) + y * Math.cos(tw);
            A[i] = Math.sin(PI * d) * 0.95; W[i] = 0.5 + 1.0 * d;
          } else if (s < 4) {
            // archaic-citadel: processional avenue, four rails to one vanishing point ...
            const k = (s - 1.5) / 1.5;
            X[i] = k * asp * (0.05 + 0.98 * u * u) * sc;
            Y[i] = -0.12 - 0.94 * u * u + amp * 0.35 * u * Math.sin(u * 9 - ph * 1.8);
            A[i] = 0.25 + 0.75 * u; W[i] = 0.45 + 1.1 * u;
          } else {
            // ... and heavy threshold stones marching up it
            const d = frac((s - 4) / 5 + ph * 0.10);
            const z = d * d;
            X[i] = (u * 2 - 1) * asp * (0.05 + 0.98 * z) * sc;
            Y[i] = -0.12 - 0.94 * z + softq(amp * z * (1 + Math.cos((u * 2 - 1) * PI)), 0.02);
            A[i] = Math.sin(PI * d); W[i] = 0.5 + 1.5 * z;
          }
        }
        break;

      case 5: { // organic-currents
        if (sub === 0) {
          // glass-medusa: abyssal tentacles growing from the sea floor
          let x = q * asp * 0.88, y = -1.06;
          const ds = (0.95 + 0.30 * hash(s + v * 13)) / N * sc;
          for (let i = 0; i <= N; i++) {
            const u = i / N;
            X[i] = x; Y[i] = y;
            A[i] = 1 - u * u; W[i] = 1.6 - 1.25 * u;
            const th = PI * 0.5 - q * 0.22 + (0.25 + u * 1.5) * (0.35 + amp * 3.2) * Math.sin(u * fr * 3.4 - ph * 1.1 + s * 1.3);
            x += Math.cos(th) * ds; y += Math.sin(th) * ds;
          }
          break;
        }
        for (let i = 0; i <= N; i++) {
          const u = i / N, t = u * 2 - 1;
          if (sub === 1) {
            // veined-canopy: midribs arching over the whole clearing
            const h = (0.30 + 0.17 * s) * sc;
            X[i] = t * asp * (1.06 - 0.02 * s);
            Y[i] = -1.02 + Math.pow(Math.sin(PI * u), 0.72) * h + amp * Math.sin(u * fr * 6 + ph * sg + s) * Math.sin(PI * u);
            A[i] = 0.35 + 0.65 * Math.sin(PI * u); W[i] = 1.5 - 0.9 * Math.sin(PI * u);
          } else if (sub === 2) {
            // flora: rows of cell membranes, alternately bulging up and down, walls left open
            const cell = u * 9, w = frac(cell), up = ((cell | 0) + s) & 1 ? -1 : 1;
            X[i] = t * asp * 1.06;
            Y[i] = -0.36 + q * 0.48 * sc + up * Math.sin(PI * w) * (0.03 + amp * (0.65 + 0.35 * Math.sin(ph + t * fr * 0.5 + s)));
            A[i] = (i & 3) === 0 ? 0.15 : 0.85; W[i] = 0.5 + 0.9 * Math.sin(PI * w);
          } else if (sub === 3) {
            // neon-unfold: amoeboid bodies pushing pseudopods
            const th = u * TAU;
            const r = (0.20 + 0.07 * hash(s * 3 + v)) * sc
              * (1 + (0.18 + amp * 1.5) * Math.sin(th * 3 + ph * 0.7 + s * 2) + 0.12 * Math.sin(th * 2 - ph * 0.5 + s));
            X[i] = q * asp * 0.76 + 0.06 * Math.sin(ph * 0.3 + s) + Math.cos(th) * r * 1.15;
            Y[i] = -0.46 + 0.20 * Math.sin(s * 2.3 + ph * 0.22 + ED_PHASE[v]) + Math.sin(th) * r;
            A[i] = 0.70 + 0.30 * Math.sin(th - ph); W[i] = 1.0 + 0.4 * Math.sin(th * 2 + ph);
          } else {
            // ferrofluid-crown: a field of Rosensweig spikes standing up out of the black pool
            const z = i & 3;
            const spike = z === 2 ? 1 : z === 0 ? 0 : 0.20;
            const field = 0.45 + 0.55 * Math.sin(t * fr * 0.45 + ph * 0.9 + s * 0.7);
            const shift = (s & 1) * asp * 0.055;
            X[i] = t * asp * 1.08 + shift;
            Y[i] = -0.96 + s * 0.085 + spike * (0.05 + amp * 1.7 * Math.abs(field)) * sc;
            A[i] = 0.30 + 0.70 * spike; W[i] = 1.25 - 0.75 * spike;
          }
        }
        break;
      }

      default: // drafted-rules: eighteen ways to rule a line
        fillDraftedRules(p, v, s, B, amp, ph, q, sg, fr, sc);
    }
    orientCurve(B, N, p.bOri + p.bTilt * ED_TILT[v], ED_FLIP[v]);
  }

  function fillDraftedRules(p, v, s, B, amp, ph, q, sg, fr, sc) {
    const X = B.x, Y = B.y, A = B.a, W = B.w;
    const N = BASS_N, S = p.bN;
    for (let i = 0; i <= N; i++) {
      const u = i / N, t = u * 2 - 1, at = Math.abs(t);
      const env = Math.sin(PI * u);
      switch (p.bSub) {
        case 0: { // celestial-draft: two engraved ledgers parted by the sacred axis
          const top = s < 4;
          const row = top ? s : s - 4;
          X[i] = (t < 0 ? -1 : 1) * (0.16 + at * (asp * 0.90 - 0.16));
          Y[i] = (top ? 0.80 : -0.62) - row * 0.052 * sc + amp * Math.sin(at * 9 * fr - ph * 1.4 + row * 0.5) * at * (1 - at) * 3;
          A[i] = i === N / 2 ? 0 : 0.80 * (1 - 0.65 * at);
          W[i] = row === 0 ? 1.4 : 0.7;
          break;
        }
        case 1: { // polariscope: isochromatic stress contours (Cassini ovals around two load points)
          const th = u * TAU, c = 0.52 * sc;
          const b = c * (1.03 + 0.105 * s + amp * 0.9 * (0.5 + 0.5 * Math.sin(ph - s * 0.6)));
          const c2 = Math.cos(2 * th), s2 = Math.sin(2 * th);
          const r = Math.sqrt(c * c * c2 + Math.sqrt(Math.max(0, b * b * b * b - c * c * c * c * s2 * s2)));
          X[i] = Math.cos(th) * r * 1.15; Y[i] = Math.sin(th) * r * 1.10;
          A[i] = 0.55 + 0.45 * Math.sin(s * 1.6 - ph * 0.8 + th); W[i] = 0.85;
          break;
        }
        case 2: { // chladni-sand: the bowed plate edge, standing wave bellies between fixed nodes
          const n = 2 + ((v + 1) % 4);
          const belly = Math.sin(n * PI * u);
          X[i] = t * asp * 0.98;
          Y[i] = -0.62 + q * 0.30 * sc + belly * Math.cos(ph * 1.3) * amp * (1 - 0.4 * Math.abs(q)) * sg;
          A[i] = 0.30 + 0.70 * (1 - Math.abs(belly)); W[i] = 0.6 + 1.0 * (1 - Math.abs(belly));
          break;
        }
        case 3: { // ascii-hypercube: square-wave data ledger, bits clocked by the bassline
          const col = (i + 1) >> 1, row = i >> 1;
          const bit = smoothstep(-0.2, 0.2, Math.sin(row * fr * 1.9 - ph * 1.1 + s * 2.2));
          X[i] = (col / (N >> 1) * 2 - 1) * asp * 1.05;
          Y[i] = -0.92 + s * 0.135 * sc + bit * (0.02 + amp * 0.75);
          A[i] = 0.35 + 0.60 * bit; W[i] = 0.8 + 0.4 * bit;
          break;
        }
        case 4: { // conduit-weave: a pipe bus taking 45 degree jogs around invisible junctions
          const x = t * 2.05;
          let y = q * 0.62 * sc;
          for (let k = 0; k < 3; k++) {
            const xk = -1.2 + k * 1.15 + 0.35 * Math.sin(ph * 0.20 + k * 2.1 + ED_PHASE[v]);
            y += clamp((x - xk) / 0.18, 0, 1) * (0.06 + amp * 1.2) * fr * (k & 1 ? -1 : 1);
          }
          const flow = 0.5 + 0.5 * Math.cos(TAU * (u * 2 - ph * 0.3 * sg + s * 0.17));
          X[i] = x; Y[i] = y;
          A[i] = 0.45 + 0.55 * flow; W[i] = 0.75 + 0.5 * flow;
          break;
        }
        case 5: { // kintsugi-plate: ledgers snapped by faults, every block slips on its own
          const k = Math.floor(u * 4.999);
          const slip = (hash(k * 17 + v * 101) - 0.5) * 2;
          const tilt = (hash(k * 29 + v * 53 + 7) - 0.5) * 0.30;
          X[i] = t * asp * 1.05;
          Y[i] = q * 0.60 * sc + slip * (0.06 + amp * (1.1 + 0.4 * Math.sin(ph * 0.8 + k))) + tilt * (u * 5 - k - 0.5) * 0.4;
          A[i] = 0.75 - 0.35 * Math.abs(q); W[i] = 0.7 + 0.7 * hash(i * 5 + s * 11);
          break;
        }
        case 6: { // glyph-melt: baseline rules sagging between pins like warm lead
          const span = u * 3, w = frac(span) * 2 - 1, k = Math.min(2, span | 0);
          const sag = (0.05 + amp * (0.8 + 0.5 * Math.sin(ph * 0.7 + k * 2 + s))) * (1 + 0.8 * hash(k + s * 5 + v * 3));
          X[i] = t * asp * 1.04;
          Y[i] = -0.12 + q * 0.62 * sc - (i === N ? 0 : 1 - w * w) * sag;
          A[i] = 0.70; W[i] = 0.6 + 1.1 * (i === N ? 0 : 1 - w * w);
          break;
        }
        case 7: { // expressionism: massive slanted bars shoved across the canvas
          const len = (0.45 + 0.45 * hash(s * 3 + v * 7)) * (0.7 + 0.5 * vBass);
          const cx = (hash(s * 11 + v * 5) - 0.5) * asp * 0.9 + 0.22 * Math.sin(ph * 0.5 * sg + s * 1.7);
          const rough = hash(i + s * 77 + v * 311);
          X[i] = cx + t * asp * len;
          Y[i] = -0.15 + q * 0.66 * sc + amp * Math.sin(ph * 0.8 + s * 2.2);
          A[i] = (0.50 + 0.50 * rough) * smoothstep(0, 0.14, 1 - at); W[i] = 0.7 + 0.8 * rough;
          break;
        }
        case 8: { // polyhedral-swarm: a triangulated truss flexing under load
          const bend = amp * 1.4 * Math.sin(t * 2.2 + ph * 0.7) * (1 - 0.4 * at) + 0.05 * t * t;
          const y0 = -0.44 - (s - (S - 1) * 0.5) * 0.085 * sc;
          const web = s & 1 ? ((i >> 1) & 1 ? -1 : 1) * (i & 1 ? 0 : 1) * 0.085 * sc : 0;
          X[i] = t * asp * 1.04;
          Y[i] = y0 + web + bend;
          A[i] = s & 1 ? 0.55 : 0.90; W[i] = s & 1 ? 0.65 : 1.15;
          break;
        }
        case 9: { // energybody: seven chakra lenses, the pulse climbs the spine
          const y0 = lerp(-0.84, 0.84, s / Math.max(1, S - 1));
          const pulse = 0.5 + 0.5 * Math.sin(ph * 1.2 - s * 0.85);
          const th = u * TAU, c = Math.cos(th);
          const hw = (0.24 + 0.16 * Math.cos(y0 * 1.3)) * sc + amp * 3.2 * pulse;
          X[i] = c * hw;
          Y[i] = y0 + (u < 0.5 ? 1 : -1) * (1 - c * c) * (0.045 + amp * pulse);
          A[i] = 0.35 + 0.65 * pulse; W[i] = 0.7 + 0.7 * (1 - Math.abs(c));
          break;
        }
        case 10: { // glass: a chain of tilted ellipses, each link threads the next
          const th = u * TAU;
          const tl = sg * (0.55 + 0.20 * Math.sin(ph * 0.5 + s * 0.6));
          const x = Math.cos(th) * 0.40 * sc, y = Math.sin(th) * (0.10 + amp * 0.8);
          X[i] = q * asp * 0.74 + x * Math.cos(tl) - y * Math.sin(tl);
          Y[i] = -0.34 + 0.10 * Math.sin(ph * 0.4 + s) + x * Math.sin(tl) + y * Math.cos(tl);
          const near = 0.5 + 0.5 * Math.sin(th * sg);
          A[i] = 0.18 + 0.82 * near; W[i] = 0.5 + 1.0 * near;
          break;
        }
        case 11: { // lotus: rows of throne petals opening one above the other
          const w = frac(u * 6 + (s & 1) * 0.5);
          const pet = Math.sin(PI * w);
          X[i] = t * asp * (1.04 - s * 0.10);
          Y[i] = -1.00 + s * 0.115 * sc + Math.sqrt(pet) * (0.05 + amp * (0.8 + 0.3 * Math.sin(ph - s * 0.8 + at * fr * 0.4)));
          A[i] = 0.40 + 0.60 * pet; W[i] = 0.55 + 0.8 * pet;
          break;
        }
        case 12: { // synthesis: Panini latitudes, wide-angle lines kept straight and bent at will
          const lam = t * 1.32, fi = q * 0.78, d = 0.55 + 0.45 * Math.sin(ph * 0.35);
          const k = (d + 1) / (d + Math.cos(lam));
          X[i] = k * Math.sin(lam) * asp * 0.55 * sc;
          Y[i] = k * Math.tan(fi) * 0.62 * sc + amp * Math.cos(lam * 2.5 - ph + q);
          A[i] = 0.35 + 0.65 * Math.cos(lam); W[i] = 0.55 + 0.7 * Math.cos(lam);
          break;
        }
        case 13: { // toric-plasma: one long solenoid winding wrapped around the torus
          const g = (s + u) / S, th = g * TAU, wd = u * 3 * TAU + ph * 1.1;
          const r = 0.13 + amp * 0.9, rad = 0.72 * sc + r * Math.cos(wd), z = r * Math.sin(wd);
          X[i] = Math.cos(th) * rad * 1.35;
          Y[i] = Math.sin(th) * rad * 0.46 + z * 0.85;
          const near = 0.5 - 0.5 * Math.cos(wd + th);
          A[i] = 0.25 + 0.75 * near; W[i] = 0.5 + 0.9 * near;
          break;
        }
        case 14: { // spectral-salvo: launch rails fanned from the battery, recoiling on the beat
          const th = PI * 0.5 - q * 0.85 * sc;
          const kick0 = amp * 0.8 * Math.sin(ph * 1.6 + s * 1.1);
          const r = 0.12 + kick0 + u * (0.62 + 0.25 * vBass);
          const lat = 0.010 * ((i & 3) === 2 ? 1 : 0);
          X[i] = q * 0.55 + Math.cos(th) * r - Math.sin(th) * lat;
          Y[i] = -1.06 + Math.sin(th) * r + Math.cos(th) * lat;
          A[i] = (1 - u) * (0.55 + 0.45 * Math.cos(TAU * (u * 3 - ph * 0.5))); W[i] = 1.3 - 0.8 * u;
          break;
        }
        case 15: { // murmuration: rows of gull wings beating out of phase
          const g = u * fr * 0.8 + s * 0.5, w = frac(g) * 2 - 1, aw = Math.abs(w);
          const flap = Math.sin(ph * 1.5 + s * 0.9 + (g | 0) * 1.3);
          X[i] = t * asp * 1.06;
          Y[i] = -0.30 + q * 0.42 * sc + (0.05 + amp) * (Math.sqrt(aw) * 1.6 - aw * aw * 1.6) * (0.55 + 0.75 * flap) + 0.06 * Math.sin(t * 2 + ph * 0.3);
          A[i] = env * (0.35 + 0.65 * smoothstep(0, 0.25, 1 - aw)); W[i] = 1.25 - 0.8 * aw;
          break;
        }
        case 16: { // stardust-lotus: slow logarithmic gravity spirals
          const r = 0.055 * Math.exp(2.95 * u) * sc;
          const th = (s / S) * TAU + u * fr * 1.35 + ph * 0.16 + amp * Math.sin(u * 8 - ph);
          X[i] = Math.cos(th) * r * 1.3; Y[i] = Math.sin(th) * r * 0.86;
          A[i] = env * (0.6 + 0.4 * Math.cos(u * 14 - ph * 1.2)); W[i] = 0.4 + 1.2 * u;
          break;
        }
        default: { // caustic-cathedral: interlaced cusped arcade, every second row threads behind
          const g = u * 4 + (s & 1) * 0.5, w = frac(g) * 2 - 1, aw = Math.abs(w);
          const foil = 0.10 * Math.abs(Math.sin(1.5 * PI * w));
          const rise = 1 - Math.pow(aw, 1.7);
          X[i] = t * asp * 1.05;
          Y[i] = -1.02 + (s >> 1) * 0.24 * sc + (0.13 + amp) * (rise - foil) * (fr * 0.6 + 0.35);
          A[i] = (s & 1 ? 0.45 : 0.85) * (0.55 + 0.45 * Math.sin(ph * 0.9 + (g | 0) * 1.6 + s)); W[i] = 0.7 + 0.7 * rise;
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Strokes: ink a finished buffer, blending World A into World B strand by strand
  // ---------------------------------------------------------------------------
  const inkMain = new Float32Array(3);
  const inkTwin = new Float32Array(3);
  function mixInk(out, a, b, t) {
    out[0] = lerp(a[0], b[0], t); out[1] = lerp(a[1], b[1], t); out[2] = lerp(a[2], b[2], t);
  }
  // Strand s changes language inside its own window of the morph; both languages overlap on stage
  function handover(m, s) {
    return m <= 0 ? 0 : m >= 1 ? 1 : smoothstep(0, 1, clamp(m * 1.8 - 0.8 * STAGGER[s]));
  }
  function gateBuffer(B, n, g) {
    if (g < 1) for (let i = 0; i <= n; i++) B.a[i] *= g;
  }
  function mergeBuffers(n, t, gA, gB) {
    for (let i = 0; i <= n; i++) {
      bufA.x[i] = lerp(bufA.x[i], bufB.x[i], t);
      bufA.y[i] = lerp(bufA.y[i], bufB.y[i], t);
      bufA.a[i] = lerp(bufA.a[i] * gA, bufB.a[i] * gB, t);
      bufA.w[i] = lerp(bufA.w[i], bufB.w[i], t);
    }
  }
  function strokeCurve(X, Y, A, W, n, width, alpha, col) {
    const closed = Math.abs(X[0] - X[n]) + Math.abs(Y[0] - Y[n]) < 0.012;
    for (let i = 0; i < n; i++) {
      pushQuad(
        X[i], Y[i], X[i + 1], Y[i + 1], width * 0.5 * (W[i] + W[i + 1]), alpha * A[i], alpha * A[i + 1], col,
        i === 0 && !closed ? 0 : 0.5, i === n - 1 && !closed ? 1 : 0.5, 0.2
      );
    }
  }

  function drawMelody(t, alpha) {
    if (alpha < 0.012) return;
    const pA = WORLD_PROFILES[t.a], pB = WORLD_PROFILES[t.b];
    const act = 3 + 5 * clamp(vMel * 0.72 + vPoly * 0.48);
    const N = MEL_N;
    for (let s = 0; s < MEL_STRANDS; s++) {
      const gate = clamp(act - s);
      if (gate < 0.01) break;
      const m = handover(t.m, s);
      const gA = s < pA.mN ? 1 : 0, gB = s < pB.mN ? 1 : 0;
      if (m >= 1) { fillMelody(pB, t.vb, s, bufA); gateBuffer(bufA, N, gB); }
      else {
        fillMelody(pA, t.va, s, bufA);
        if (m > 0) { fillMelody(pB, t.vb, s, bufB); mergeBuffers(N, m, gA, gB); }
        else gateBuffer(bufA, N, gA);
      }
      const X = bufA.x, Y = bufA.y, A = bufA.a, W = bufA.w;
      const cA = pA.mCol * 3, cB = pB.mCol * 3;
      mixInk(inkMain, PALS[COLOR_SEQ[cA + s % 3]], PALS[COLOR_SEQ[cB + s % 3]], m);
      const lead = s < 2;
      const sa = alpha * gate * (lead ? 0.88 : 0.64);
      const wd = lerp(pA.mW, pB.mW, m) * (0.70 + 0.95 * vMel) * (lead ? 1.15 : 0.88);
      strokeCurve(X, Y, A, W, N, wd, sa, inkMain);

      // Twin line: glass edges, pipe walls, traceried stone
      const tw = lerp(pA.mTwin, pB.mTwin, m);
      if (tw > 0.002 && s < 6) {
        for (let i = 0; i <= N; i++) {
          const i0 = i > 0 ? i - 1 : 0, i1 = i < N ? i + 1 : N;
          const dx = X[i1] - X[i0], dy = Y[i1] - Y[i0];
          const k = tw / (Math.sqrt(dx * dx + dy * dy) + 1e-4);
          twinX[i] = X[i] - dy * k;
          twinY[i] = Y[i] + dx * k;
        }
        mixInk(inkTwin, PALS[COLOR_SEQ[cA + (s + 1) % 3]], PALS[COLOR_SEQ[cB + (s + 1) % 3]], m);
        strokeCurve(twinX, twinY, A, W, N, wd * 0.62, sa * 0.55 * smoothstep(0.002, 0.008, tw), inkTwin);
      }

      // Rungs: base pairs, struts and pleats between the two strands of a pair
      const pairM = handover(t.m, s & ~1);
      const rung = pairM < 0.5 ? pA.mRung : pB.mRung;
      if (rung > 0) {
        if (!(s & 1)) {
          for (let i = 0; i <= N; i++) { rungX[i] = X[i]; rungY[i] = Y[i]; }
        } else {
          const ra = sa * 0.55 * Math.abs(1 - 2 * pairM);
          for (let i = rung >> 1; i <= N; i += rung) {
            pushQuad(rungX[i], rungY[i], X[i], Y[i], 0.8, ra * A[i], ra * A[i], inkMain, 0, 1, 1);
          }
        }
      }

      // The sounding note itself travels along the two lead curves
      if (lead && vMel > 0.12) {
        const pos = frac(melPhase * 0.055 + s * 0.5);
        const j = Math.min(N - 1, (pos * N) | 0), f = pos * N - j;
        const na = sa * Math.sin(PI * pos) * smoothstep(0.12, 0.35, vMel);
        const sides = clamp(m < 0.5 ? pA.mSym : pB.mSym, 3, 8) | 0;
        frame(lerp(X[j], X[j + 1], f), lerp(Y[j], Y[j + 1], f), 0.012 + 0.020 * vMel, melPhase * 0.6 + s);
        poly(0, 0, 1, sides, 0, 1.1, na, inkMain);
        dot(0, 0, 0.30, na, inkMain);
      }
    }
  }

  function drawBass(t, alpha) {
    if (alpha < 0.012) return;
    const pA = WORLD_PROFILES[t.a], pB = WORLD_PROFILES[t.b];
    const N = BASS_N;
    for (let s = 0; s < BASS_STAVES; s++) {
      const gA = s < pA.bN ? 1 : 0, gB = s < pB.bN ? 1 : 0;
      const m = handover(t.m, s);
      if ((m <= 0 && !gA) || (m >= 1 && !gB) || (!gA && !gB)) continue;
      if (m >= 1) fillBass(pB, t.vb, s, bufA);
      else {
        fillBass(pA, t.va, s, bufA);
        if (m > 0) { fillBass(pB, t.vb, s, bufB); mergeBuffers(N, m, gA, gB); }
      }
      mixInk(inkMain, PALS[BASS_SEQ[pA.bCol * 3 + s % 3]], PALS[BASS_SEQ[pB.bCol * 3 + s % 3]], m);
      strokeCurve(bufA.x, bufA.y, bufA.a, bufA.w, N, lerp(pA.bW, pB.bW, m) * (0.95 + 0.75 * vBass), alpha * 0.80, inkMain);
    }
  }

  // ===========================================================================
  // VOICE 2: CHORDS. Travelling figure-sets; every figure keeps the language of the world it was
  // born in, so during morph and Fuse both vocabularies share the stage.
  // ===========================================================================
  // A rift burst passes its own reserved slot and walks the signature by hand: first, second, first, third
  function spawnFigure(worldId, edition, dominantPitch, strength, usePrimary, slot = null, burst = -1) {
    const p = WORLD_PROFILES[worldId];
    let f = slot;
    if (!f) for (let i = 0; i < FIG_COUNT; i++) if (!figures[i].active) { f = figures[i]; break; }
    if (!f) return;
    const serial = figSerial++;
    const pc = (((dominantPitch | 0) % 12) + 12) % 12; // pitch class, safe for negative input
    let type = p.f0;
    if (burst >= 0) {
      if (burst === 1) type = p.f1;
      else if (burst === 3 && p.f2 >= 0) type = p.f2;
    } else if (!usePrimary) {
      const r = rng();
      if (r > 0.52) type = p.f2 >= 0 && r > 0.78 ? p.f2 : p.f1;
    }
    f.active = true;
    f.rift = burst >= 0;
    f.type = type;
    f.world = worldId;
    // Sub-variants only mean something for polytopes, ripples and rose discs
    f.sub = type === 5 ? Math.min(2, p.fSub) : type === 8 || type === 13 ? p.fSub : 0;
    f.sym = Math.max(3, Math.min(14, p.fSym + ED_SYM[edition] + (pc % 3 === 2 ? 1 : 0)));
    f.path = p.fPath;
    f.seed = (serial * 37 + edition * 101 + worldId * 1009 + pc * 13) | 0;
    f.age = 0;
    f.life = 7.0 + 3.5 * rng();
    f.grow = 1;
    f.scale = (0.105 + 0.075 * rng()) * p.fScale * ED_SCALE[edition] * (0.92 + 0.22 * strength);
    f.strength = 0.66 + 0.34 * clamp(strength);
    f.colorSlot = (pc + serial) % 3;
    f.curveFreq = 0.5 + 0.7 * rng();
    f.curveAmp = 0.03 + 0.07 * rng();
    f.trailHead = 0; f.trailFill = 0; f.trailAcc = 0;
    f.ang = 0; f.rad = 0; f.angVel = 0;
    f.vx = 0; f.vy = 0;
    const dir = serial & 1 ? -1 : 1;
    const g1 = frac(serial * 0.7548777 + pc / 12), g2 = frac(serial * 0.5698403 + edition * 0.137);
    f.tilt = ED_TILT[edition] * 0.6;
    f.rot = rng() * TAU;
    f.rotVel = dir * (0.10 + 0.22 * rng());

    switch (f.path) {
      case 0: // drift across the picture on a curved course
        f.x = -dir * asp * (0.72 + 0.22 * g1); f.y = (g2 * 2 - 1) * 0.66;
        f.vx = dir * (0.16 + 0.10 * rng()); f.vy = (rng() - 0.5) * 0.10 - f.y * 0.05;
        break;
      case 1: // rise
        f.x = (g1 * 2 - 1) * asp * 0.78; f.y = -0.80 + 0.25 * g2;
        f.vx = (rng() - 0.5) * 0.05; f.vy = 0.12 + 0.07 * rng();
        break;
      case 2: // sink
        f.x = (g1 * 2 - 1) * asp * 0.82; f.y = 0.86 - 0.25 * g2;
        f.vx = (rng() - 0.5) * 0.06; f.vy = -(0.11 + 0.07 * rng());
        break;
      case 3: // orbit the centre
        f.ang = serial * GOLDEN_ANGLE + pc * (TAU / 12); f.rad = 0.40 + 0.42 * g2;
        f.angVel = dir * (0.12 + 0.12 * rng());
        break;
      case 4: // emerge from the vanishing point and grow toward the viewer
        f.ang = serial * GOLDEN_ANGLE + pc * (TAU / 12); f.rad = 0.10;
        f.angVel = dir * 0.05; f.grow = 0.2; f.life *= 0.85;
        break;
      case 5: { // the whole flock shares one slowly turning heading
        const hd = 0.35 * Math.sin(tClock * 0.13) + ED_TILT[edition];
        const way = Math.sin(tClock * 0.05 + edition) >= 0 ? 1 : -1;
        f.x = -way * asp * (0.35 + 0.55 * g1); f.y = (g2 * 2 - 1) * 0.62;
        f.vx = way * Math.cos(hd) * 0.20; f.vy = Math.sin(hd) * 0.12;
        break;
      }
      case 6: { // bloom in place on a golden-angle garden
        const a = serial * GOLDEN_ANGLE + pc * (TAU / 12), r = 0.22 + 0.62 * Math.sqrt(g2);
        f.x = Math.cos(a) * r * asp * 0.88; f.y = Math.sin(a) * r * 0.86;
        f.vx = Math.cos(a) * 0.012; f.vy = Math.sin(a) * 0.012;
        break;
      }
      case 7: { // travel along the lanes of the grid, squarely
        const lane = (Math.floor(g2 * 5) - 2) * 0.33;
        if (serial % 3 === 0) { f.x = lane * asp * 1.05; f.y = -dir * 0.72; f.vy = dir * 0.15; }
        else { f.x = -dir * asp * (0.55 + 0.35 * g1); f.y = lane; f.vx = dir * 0.18; }
        f.curveAmp = 0;
        break;
      }
      default: { // stand on the ground line, one figure per bay
        const bay = ((serial * 2) % 5) - 2;
        f.x = bay * asp * 0.37; f.y = -0.42 + (bay & 1 ? 0.10 : 0) + 0.06 * g2;
        f.vy = 0.010; f.curveAmp = 0; f.scale *= 1.18;
      }
    }
    if (FIG_UPRIGHT[type] === 1) { f.rot = f.tilt; f.rotVel = 0; }
    else if (f.path === 7) { f.rot = type === 7 || type === 6 ? 0 : f.tilt; f.rotVel = type === 5 ? f.rotVel : 0; }
  }

  function moveFigure(f, dts) {
    const drive = 0.78 + 0.55 * vChord + 0.25 * vPoly;
    if (f.path === 3) {
      f.ang += f.angVel * drive * dts;
      f.x = Math.cos(f.ang) * f.rad * asp * 0.92;
      f.y = Math.sin(f.ang) * f.rad * 0.92;
    } else if (f.path === 4) {
      f.ang += f.angVel * dts;
      f.rad += (0.05 + 0.24 * f.rad) * drive * dts;
      f.grow = 0.25 + f.rad * 1.15;
      f.x = Math.cos(f.ang) * f.rad * asp * 0.80;
      f.y = Math.sin(f.ang) * f.rad;
    } else if (f.path === 9) {
      // Erupts from the rift, spirals to a halt, then is carried outward with the constellation
      const drag = Math.exp(-dts * 1.7), turn = rfSign * 0.55 * dts;
      const vx = (f.vx - f.vy * turn) * drag, vy = (f.vy + f.vx * turn) * drag;
      const drift = 0.10 * dts * smoothstep(1.2, 3.0, f.age);
      f.vx = vx; f.vy = vy;
      f.x += vx * dts + (f.x - rfX) * drift;
      f.y += vy * dts + (f.y - rfY) * drift;
      f.grow = 0.30 + 0.80 * smoothstep(0, 0.7, f.age) + 0.18 * smoothstep(2.4, 4.4, f.age);
    } else {
      const sway = Math.cos(f.age * f.curveFreq + harmU) * f.curveAmp * drive;
      const vl = Math.sqrt(f.vx * f.vx + f.vy * f.vy) + 1e-4;
      f.x += (f.vx * drive - (f.vy / vl) * sway) * dts;
      f.y += (f.vy * drive + (f.vx / vl) * sway) * dts;
    }
    f.rot += f.rotVel * (0.75 + 0.85 * vChord) * dts;
    if (f.path === 0 || f.path === 5 || f.path === 9) {
      f.trailAcc += dts;
      if (f.trailAcc >= 0.10) {
        f.trailAcc = 0;
        f.trailX[f.trailHead] = f.x; f.trailY[f.trailHead] = f.y;
        f.trailHead = (f.trailHead + 1) % TRAIL;
        if (f.trailFill < TRAIL) f.trailFill++;
      }
    }
  }

  // Equilateral pointed arch with jambs, in the local frame
  function arch(cx, y0, hw, h, yb, n, w, a, col) {
    mv(cx - hw, yb); ln(cx - hw, y0, w, a, col);
    for (let k = 1; k <= n; k++) {
      const th = PI - (k / n) * (PI / 3);
      ln(cx + hw + 2 * hw * Math.cos(th), y0 + (Math.sin(th) / 0.8660254) * h, w, a, col);
    }
    for (let k = n - 1; k >= 0; k--) {
      const th = PI - (k / n) * (PI / 3);
      ln(cx - hw - 2 * hw * Math.cos(th), y0 + (Math.sin(th) / 0.8660254) * h, w, a, col);
    }
    ln(cx + hw, yb, w, a, col);
  }
  // One petal around the local origin, pointing along angle `rot`
  function petal(ox, oy, rot, r0, r1, wd, k, w, a, col) {
    const c = Math.cos(rot), s = Math.sin(rot);
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i <= k; i++) {
        const t = i / k, r = lerp(r0, r1, t), l = side * wd * Math.sin(PI * Math.pow(t, 0.85));
        const px = ox + r * c - l * s, py = oy + r * s + l * c;
        if (i === 0) mv(px, py); else ln(px, py, w, a, col);
      }
    }
  }

  function drawFigure(f, alphaMul) {
    const u = f.age / f.life;
    const fade = smoothstep(0, f.rift ? 0.035 : 0.14, u) * (1 - smoothstep(0.74, 1, u));
    const a = alphaMul * fade * f.strength * (0.42 + 0.58 * vChord);
    if (a < 0.012) return;
    const c1 = f.colorSlot === 0 ? palChord : f.colorSlot === 1 ? palMel : palHat;
    const c2 = f.colorSlot === 0 ? palMel : f.colorSlot === 1 ? palHat : palChord;
    const lw = 0.95 + 0.65 * vChord;
    const fine = lw * 0.70;
    const n = f.sym, t = f.age, seed = f.seed;
    const breathe = 1 + 0.07 * vChord * Math.sin(chordPhase * 1.6 + seed);
    const bloom = f.path === 6 ? 0.45 + 0.55 * smoothstep(0, 0.30, u) : 1;
    const size = f.scale * f.grow * breathe * bloom;

    // Contrail of the figures that really travel
    if (f.trailFill > 2) {
      for (let k = 0; k < f.trailFill - 1; k++) {
        const i0 = (f.trailHead - 1 - k + TRAIL * 2) % TRAIL, i1 = (f.trailHead - 2 - k + TRAIL * 2) % TRAIL;
        const q0 = 1 - k / f.trailFill, q1 = 1 - (k + 1) / f.trailFill;
        pushQuad(f.trailX[i0], f.trailY[i0], f.trailX[i1], f.trailY[i1], 0.8, a * 0.30 * q0, a * 0.30 * q1, c2, 0.5, 0.5, 0.2);
      }
    }
    let rot = f.rot;
    if (FIG_UPRIGHT[f.type] === 2) rot = Math.atan2(f.vy, f.vx) + 0.12 * Math.sin(t * 0.9 + seed);
    else if (FIG_UPRIGHT[f.type] === 1) rot = f.tilt + 0.05 * Math.sin(t * 0.7 + seed);
    frame(f.x, f.y, size, rot);

    switch (f.type) {
      case 0: { // gothic lancet window with rose
        arch(0, 0, 0.62, 1.05, -1.0, 6, lw, a, c1);
        arch(0, 0, 0.52, 0.90, -1.0, 5, fine, a * 0.6, c2);
        arch(-0.26, -0.30, 0.22, 0.38, -1.0, 3, fine, a * 0.8, c1);
        arch(0.26, -0.30, 0.22, 0.38, -1.0, 3, fine, a * 0.8, c1);
        circ(0, 0.40, 0.27, 16, fine, a * 0.9, c2);
        const k = Math.min(n, 10);
        for (let i = 0; i < k; i++) {
          const th = (i / k) * TAU + t * 0.12;
          seg(Math.cos(th) * 0.07, 0.40 + Math.sin(th) * 0.07, Math.cos(th) * 0.26, 0.40 + Math.sin(th) * 0.26, fine, a * 0.75, c2);
        }
        break;
      }
      case 1: { // lotus seal
        const k = Math.min(n, 12);
        for (let i = 0; i < k; i++) petal(0, 0, (i / k) * TAU, 0.30, 1.0, 1.05 / k + 0.06, 3, lw, a, c1);
        if (k <= 9) for (let i = 0; i < k; i++) petal(0, 0, ((i + 0.5) / k) * TAU, 0.18, 0.66, 0.70 / k + 0.04, 2, fine, a * 0.7, c2);
        circ(0, 0, 0.22, 12, fine, a * 0.85, c2);
        dot(0, 0, 0.06, a, c1);
        break;
      }
      case 2: { // linked Hopf rings turning in depth
        const tl = 0.9 + 0.35 * Math.sin(t * 0.35 + seed), ct = Math.cos(tl), st = Math.sin(tl);
        for (let k = 0; k < 5; k++) {
          const fi = (k / 5) * TAU + t * 0.45;
          for (let i = 0; i <= 18; i++) {
            const th = (i / 18) * TAU;
            const r = 0.66 + 0.36 * Math.cos(th + fi), z = 0.36 * Math.sin(th + fi);
            const y = r * Math.sin(th);
            const d = clamp(0.5 + (y * st + z * ct) * 0.6);
            if (i === 0) { mv(r * Math.cos(th), y * ct - z * st); penU = 0.5; }
            else ln(r * Math.cos(th), y * ct - z * st, lw * (0.5 + 0.8 * d), a * (0.25 + 0.75 * d), k & 1 ? c2 : c1);
          }
        }
        break;
      }
      case 3: { // constructivist slash: heavy bar, counter-bars, wedge and quarter disc
        seg(-1.15, -0.42, 1.15, 0.42, lw * 4.2, a * 0.9, c1);
        for (let k = 0; k < 4; k++) seg(-0.55 + k * 0.17, 0.78 - k * 0.06, 0.05 + k * 0.17, -0.82 + k * 0.10, lw * (k === 0 ? 2.2 : 0.9), a * 0.8, c2);
        mv(0.30, -0.10); ln(1.12, -0.52, lw * 1.4, a, c1); ln(0.44, -0.80, lw * 1.4, a, c1); ln(0.30, -0.10, lw * 1.4, a, c1);
        circ(-0.55, 0.32, 0.42, 9, lw * 1.8, a * 0.85, c2, PI * 0.5, PI * 0.9);
        circ(-0.55, 0.32, 0.26, 7, fine, a * 0.7, c1, PI * 0.5, PI * 0.9);
        break;
      }
      case 4: { // radiolarian: porous silica shell with radiating spines
        const k = Math.min(n, 9);
        circ(0, 0, 0.70, 20, lw, a, c1);
        poly(0, 0, 0.24, 6, -f.rot * 0.5, fine, a * 0.8, c2);
        for (let i = 0; i < k; i++) {
          const th = (i / k) * TAU, c = Math.cos(th), s = Math.sin(th);
          poly(c * 0.47, s * 0.47, 0.17, 5, th, fine, a * 0.75, c2);
          const L = 1.02 + 0.16 * Math.sin(t * 1.5 + i * 2.1);
          seg(c * 0.70, s * 0.70, c * L, s * L, lw, a, c1);
          dot(c * L, s * L, 0.035, a, c1);
        }
        break;
      }
      case 5: { // polytope in rotation: tesseract, nested cubes or icosahedron
        const a1 = t * 0.42 + seed, a2 = t * 0.31, a3 = t * 0.24 + seed * 0.7;
        const s1 = Math.sin(a1), k1 = Math.cos(a1), s2 = Math.sin(a2), k2 = Math.cos(a2);
        if (f.sub === 2) {
          for (let i = 0; i < 12; i++) {
            const x = ICO_V[i * 3], y = ICO_V[i * 3 + 1], z = ICO_V[i * 3 + 2];
            const x1 = x * k1 + z * s1, z1 = -x * s1 + z * k1;
            const y1 = y * k2 - z1 * s2, z2 = y * s2 + z1 * k2;
            const w = 1 / (1.45 - z2 * 0.42);
            projX[i] = x1 * w * 1.42; projY[i] = y1 * w * 1.42; projZ[i] = z2;
          }
          for (let i = 0; i < 60; i += 2) {
            const p0 = ICO_E[i], p1 = ICO_E[i + 1], d = clamp(0.5 + (projZ[p0] + projZ[p1]) * 0.27);
            seg(projX[p0], projY[p0], projX[p1], projY[p1], lw * (0.55 + 0.7 * d), a * (0.22 + 0.78 * d), d > 0.5 ? c1 : c2);
          }
          break;
        }
        const layers = f.sub === 1 ? 3 : 2;
        const s3 = Math.sin(a3), k3 = Math.cos(a3);
        for (let L = 0; L < layers; L++) {
          for (let i = 0; i < 8; i++) {
            let x = i & 1 ? 0.56 : -0.56, y = i & 2 ? 0.56 : -0.56, z = i & 4 ? 0.56 : -0.56, w4 = L ? 0.56 : -0.56;
            if (f.sub === 1) { const g = 1 - L * 0.31; x *= g; y *= g; z *= g; w4 = 0; }
            else { const zz = z * k3 - w4 * s3; w4 = z * s3 + w4 * k3; z = zz; }
            const spin = f.sub === 1 && (L & 1) ? -1 : 1;
            const x1 = x * k1 + z * s1 * spin, z1 = -x * s1 * spin + z * k1;
            const y1 = y * k2 - z1 * s2, z2 = y * s2 + z1 * k2;
            const w = 1.45 / ((1.75 - w4) * (1 - z2 * 0.18));
            const o = L === 2 ? 0 : L * 8;
            projX[o + i] = x1 * w; projY[o + i] = y1 * w; projZ[o + i] = z2;
          }
          // Cube cells (the innermost nested cube reuses the scratch once the first has been inked)
          const o = L === 2 ? 0 : L * 8;
          const col = L & 1 ? c2 : c1;
          for (let e = 0; e < 24; e += 2) {
            const p0 = o + CUBE_EDGES[e], p1 = o + CUBE_EDGES[e + 1];
            seg(projX[p0], projY[p0], projX[p1], projY[p1], L ? fine : lw, a * (0.60 + 0.35 * (projZ[p0] + projZ[p1])), col);
          }
        }
        if (f.sub === 0) for (let i = 0; i < 8; i++) seg(projX[i], projY[i], projX[i + 8], projY[i + 8], fine, a * 0.45, c2);
        break;
      }
      case 6: { // Truchet pipework: every tile keeps clicking a quarter turn
        for (let gy = 0; gy < 3; gy++) {
          for (let gx = 0; gx < 3; gx++) {
            const id = gy * 3 + gx;
            const turn = softq(t * 0.35 + hash(seed + id) * 4, 1) * (PI * 0.5);
            const c = Math.cos(turn), s = Math.sin(turn);
            const ox = (gx - 1) * 0.62, oy = (gy - 1) * 0.62;
            for (let e = -1; e <= 1; e += 2) {
              for (let i = 0; i <= 3; i++) {
                const th = (e < 0 ? 0 : PI) + (i / 3) * PI * 0.5;
                const lx = e * 0.31 + Math.cos(th) * 0.31, ly = e * 0.31 + Math.sin(th) * 0.31;
                const px = ox + lx * c - ly * s, py = oy + lx * s + ly * c;
                if (i === 0) mv(px, py); else ln(px, py, lw * 1.25, a, id & 1 ? c2 : c1);
              }
            }
          }
        }
        poly(0, 0, 1.36, 4, PI * 0.25, fine, a * 0.5, c2);
        break;
      }
      case 7: { // stepped kilim lozenge
        for (let L = 0; L < 2; L++) {
          const g = L ? 0.56 : 1, steps = L ? 2 : 3;
          for (let qd = 0; qd < 4; qd++) {
            const sx = qd === 0 || qd === 3 ? 1 : -1, sy = qd < 2 ? 1 : -1;
            mv(0, sy * g);
            for (let i = 0; i < steps; i++) {
              const x1 = ((i + 1) / steps) * g * 0.74, y0 = (1 - i / steps) * g, y1 = (1 - (i + 1) / steps) * g;
              ln(sx * x1, sy * y0, L ? fine : lw, a * (L ? 0.75 : 1), L ? c2 : c1);
              ln(sx * x1, sy * y1, L ? fine : lw, a * (L ? 0.75 : 1), L ? c2 : c1);
            }
          }
        }
        const eye = 0.16 + 0.12 * vChord;
        poly(0, 0, eye, 4, 0, lw * 1.3, a, c1);
        for (let s = -1; s <= 1; s += 2) { // ram's horns
          mv(s * 0.84, -0.14); ln(s * 1.04, -0.14, lw, a, c2); ln(s * 1.04, 0.14, lw, a, c2); ln(s * 0.92, 0.14, lw, a, c2);
        }
        break;
      }
      case 8: { // ripples: open, flattened, marbled or as a splash crown
        const sq = f.sub === 1 || f.sub === 3 ? 0.32 : 1;
        const rings = f.sub === 3 ? 2 : 4;
        for (let k = 0; k < rings; k++) {
          const e = frac(t * 0.20 + k / rings);
          const r = 0.12 + 1.0 * e, ra = a * Math.sin(PI * e);
          for (let i = 0; i <= 18; i++) {
            const th = (i / 18) * TAU;
            const wob = f.sub === 2 ? 1 + 0.17 * Math.sin(th * 3 + t * 0.6 + k) + 0.08 * Math.sin(th * 5 - t * 0.4) : 1;
            const px = Math.cos(th) * r * wob, py = Math.sin(th) * r * wob * sq;
            if (i === 0) { mv(px, py); penU = 0.5; } else ln(px, py, lw * (1.25 - 0.6 * e), ra, k & 1 ? c2 : c1);
          }
        }
        if (f.sub === 3) {
          const jump = Math.abs(Math.sin(t * 1.5)), k = Math.min(n + 4, 11);
          for (let i = 0; i < k; i++) {
            const th = (i / k) * TAU, c = Math.cos(th), s = Math.sin(th);
            const h = (0.35 + 0.30 * hash(seed + i)) * jump;
            seg(c * 0.40, s * 0.13, c * 0.56, s * 0.18 + h, fine, a * 0.9, c1);
            dot(c * 0.60, s * 0.19 + h + 0.10, 0.030, a, c2);
          }
        } else dot(0, 0, 0.045, a, c1);
        break;
      }
      case 9: { // portal: gates within gates sliding toward the viewer
        const k = n >= 6 ? Math.min(n, 10) : 4;
        for (let L = 0; L < 5; L++) {
          const e = frac(L / 5 + t * 0.11);
          poly(0, 0, 0.16 * Math.exp(2.0 * e), k, PI / k + e * 0.5 * (n >= 6 ? 1 : 0), lw * (0.55 + 0.7 * e), a * Math.sin(PI * e), L & 1 ? c2 : c1);
        }
        for (let i = 0; i < k; i++) {
          const th = PI / k + (i / k) * TAU;
          seg(Math.cos(th) * 0.18, Math.sin(th) * 0.18, Math.cos(th) * 1.05, Math.sin(th) * 1.05, fine, a * 0.40, c2);
        }
        break;
      }
      case 10: { // chrysanthemum shell bursting and drooping
        const cyc = frac(t * 0.36), e = 1 - Math.exp(-3.4 * cyc), k = Math.min(14, n + 4);
        const ba = a * (1 - smoothstep(0.55, 1, cyc));
        for (let i = 0; i < k; i++) {
          const th = (i / k) * TAU + hash(seed + i) * 0.25, L = 0.75 + 0.40 * hash(seed + i * 5);
          for (let j = 0; j <= 4; j++) {
            const r = e * L * (0.30 + 0.70 * (j / 4));
            const px = Math.cos(th) * r, py = Math.sin(th) * r - 0.55 * cyc * cyc * r;
            if (j === 0) mv(px, py); else ln(px, py, lw * (0.4 + 0.25 * j), ba * (0.15 + 0.21 * j), i & 1 ? c2 : c1);
          }
          dot(Math.cos(th) * e * L, Math.sin(th) * e * L * (1 - 0.55 * cyc * cyc), 0.035, ba, c1);
        }
        break;
      }
      case 11: { // aperture iris stopping down and opening on the chord
        const k = Math.min(n + 2, 11), open = 0.22 + 0.34 * vChord + 0.06 * Math.sin(t * 0.8);
        circ(0, 0, 1.0, 24, lw, a, c1);
        for (let i = 0; i < k; i++) {
          const th = (i / k) * TAU;
          for (let j = 0; j <= 3; j++) {
            const g = j / 3, r = lerp(1, open, g), an = th + g * (1.25 - open * 0.6);
            if (j === 0) mv(Math.cos(an) * r, Math.sin(an) * r); else ln(Math.cos(an) * r, Math.sin(an) * r, lw, a * 0.85, c2);
          }
        }
        poly(0, 0, open, k, 1.25 - open * 0.6, fine, a, c1);
        break;
      }
      case 12: { // V-formation, wings beating down the line
        for (let i = 0; i < 7; i++) {
          const rank = (i + 1) >> 1, side = i & 1 ? -1 : 1;
          const bx = 0.75 - rank * 0.46, by = side * rank * 0.38;
          const flap = Math.sin(t * 5.2 - rank * 0.8), sz = 0.30 - rank * 0.025;
          for (let w = -1; w <= 1; w += 2) {
            mv(bx, by);
            ln(bx - sz * 0.25, by + w * sz * (0.45 + 0.10 * flap), lw * 1.2, a, i ? c1 : c2);
            ln(bx - sz * (0.75 + 0.25 * flap), by + w * sz * (0.95 + 0.25 * flap), lw * 0.7, a * 0.9, i ? c1 : c2);
          }
          seg(bx + sz * 0.22, by, bx - sz * 0.35, by, fine, a * 0.8, c2);
        }
        break;
      }
      case 13: { // rose discs: Maurer walk, hyperbolic disc, sand plate or star-dust head
        if (f.sub === 1) {
          circ(0, 0, 1, 24, lw, a, c1);
          const k = Math.min(n, 8);
          for (let i = 0; i < k; i++) {
            const al = (i / k) * TAU, del = 0.62 + 0.16 * Math.sin(t * 0.7 + i * 1.3);
            const D = 1 / Math.cos(del), rho = Math.tan(del);
            circ(Math.cos(al) * D, Math.sin(al) * D, rho, 7, fine * 1.1, a * 0.85, i & 1 ? c2 : c1, al + PI - (PI * 0.5 - del), PI - 2 * del);
          }
        } else if (f.sub === 2) {
          poly(0, 0, 1.30, 4, PI * 0.25, lw, a, c1);
          for (let L = 0; L < 3; L++) {
            const level = 0.35 + L * 0.5 + 0.25 * Math.sin(t * 0.6 + seed);
            for (let i = 0; i <= 16; i++) {
              const th = (i / 16) * TAU, c = Math.cos(th), s = Math.sin(th);
              const r = Math.pow(Math.pow(Math.abs(c), 1.3 + level) + Math.pow(Math.abs(s), 1.3 + level), -1 / (1.3 + level)) * (0.28 + 0.25 * L);
              if (i === 0) { mv(c * r, s * r); penU = 0.5; } else ln(c * r, s * r, fine, a * 0.8, L & 1 ? c1 : c2);
            }
          }
          for (let i = 0; i < 14; i++) dot((hash(seed + i) - 0.5) * 1.6, (hash(seed + i * 3 + 9) - 0.5) * 1.6, 0.026, a * 0.8, c1);
        } else if (f.sub === 3) {
          for (let i = 0; i < 62; i++) {
            const r = Math.sqrt((i + 0.5) / 62), th = i * GOLDEN_ANGLE + t * 0.10;
            const tw = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 0.9);
            dot(Math.cos(th) * r, Math.sin(th) * r, 0.018 + 0.030 * r * tw, a * (0.35 + 0.65 * tw), i % 3 ? c1 : c2);
          }
        } else {
          const d = (MAURER_DEG[((seed % 10) + 10) % 10] * 4 * PI) / 180; // closes after exactly 90 chords
          const k = 2 + (n % 6);
          for (let i = 0; i <= 90; i++) {
            const th = i * d, r = Math.sin(k * th + 0.12 * Math.sin(t * 0.4));
            if (i === 0) mv(Math.cos(th) * r, Math.sin(th) * r); else ln(Math.cos(th) * r, Math.sin(th) * r, fine, a * 0.62, i & 1 ? c1 : c2);
          }
        }
        break;
      }
      case 14: { // broken shard, its seams mended in gold
        const k = 7, ix = (hash(seed) - 0.5) * 0.35, iy = (hash(seed + 1) - 0.5) * 0.35;
        for (let i = 0; i <= k; i++) {
          const j = i % k, th = (j / k) * TAU + (hash(seed + j * 3) - 0.5) * 0.5, r = 0.72 + 0.34 * hash(seed + j * 7 + 2);
          if (i === 0) { mv(Math.cos(th) * r, Math.sin(th) * r); penU = 0.5; } else ln(Math.cos(th) * r, Math.sin(th) * r, lw, a * 0.8, c2);
        }
        const heal = smoothstep(0.05, 0.45, u);
        for (let j = 0; j < 5; j++) {
          const id = (j * 3) % k, th = (id / k) * TAU + (hash(seed + id * 3) - 0.5) * 0.5, r = (0.72 + 0.34 * hash(seed + id * 7 + 2)) * heal;
          mv(ix, iy);
          for (let i = 1; i <= 4; i++) {
            const g = i / 4, jag = i < 4 ? (hash(seed + j * 11 + i) - 0.5) * 0.24 : 0;
            ln(lerp(ix, Math.cos(th) * r, g) - Math.sin(th) * jag, lerp(iy, Math.sin(th) * r, g) + Math.cos(th) * jag, lw * (2.2 - 1.2 * g), a, c1);
          }
        }
        dot(ix, iy, 0.07, a, c1);
        break;
      }
      case 15: { // folded paper crane, wings creasing through the beat
        const fl = Math.sin(t * 2.4 + seed), wy = 0.55 + 0.40 * fl;
        mv(-1.05, 0.52); ln(-0.30, -0.06, lw, a, c1); ln(0, -0.34, lw, a, c1); ln(0.34, -0.04, lw, a, c1);
        ln(0.86, 0.50, lw, a, c1); ln(1.10, 0.34, lw, a, c1); ln(0.80, 0.40, fine, a, c1); // neck, folded beak
        mv(-1.05, 0.52); ln(-0.16, 0.10, fine, a * 0.8, c2); ln(0.34, -0.04, fine, a * 0.8, c2);
        for (let w = 0; w < 2; w++) {
          const tx = w ? 0.30 : -0.42, ty = w ? wy * 0.86 : wy;
          mv(-0.26, -0.04); ln(tx, ty, lw, a * (w ? 0.7 : 1), w ? c2 : c1); ln(0.30, -0.02, lw, a * (w ? 0.7 : 1), w ? c2 : c1);
          seg(0.02, -0.02, tx, ty, fine, a * 0.55, c2);
          seg(-0.12, 0.02, lerp(tx, 0.30, 0.35), lerp(ty, -0.02, 0.35), fine, a * 0.45, c2);
        }
        seg(-0.30, -0.06, 0.34, -0.04, fine, a * 0.7, c2);
        break;
      }
      case 16: { // medusa bell, pulsing with trailing filaments
        const pul = Math.sin(t * 2.0 + seed), bw = 0.78 + 0.12 * pul, bh = 0.78 - 0.10 * pul;
        for (let i = 0; i <= 12; i++) {
          const th = PI - (i / 12) * PI;
          if (i === 0) mv(Math.cos(th) * bw, Math.sin(th) * bh); else ln(Math.cos(th) * bw, Math.sin(th) * bh, lw * 1.2, a, c1);
        }
        for (let i = 0; i <= 12; i++) {
          const g = i / 12;
          const y = -0.10 * Math.abs(Math.sin(g * PI * 6));
          if (i === 0) mv(-bw, 0); else ln(lerp(-bw, bw, g), y, fine, a * 0.9, c2);
        }
        oval(0, 0.10, bw * 0.55, bh * 0.52, 0, 8, fine, a * 0.6, c2, 0, PI);
        for (let j = 0; j < 7; j++) {
          const x0 = ((j - 3) / 3) * bw * 0.80;
          for (let i = 0; i <= 6; i++) {
            const g = i / 6, L = 1.0 + 0.35 * hash(seed + j);
            const px = x0 * (1 - 0.25 * g) + 0.13 * g * Math.sin(g * 5 - t * 2.0 + j * 0.9);
            if (i === 0) mv(px, 0); else ln(px, -g * L, lw * (1.1 - 0.7 * g), a * (1 - 0.75 * g), j & 1 ? c2 : c1);
          }
        }
        break;
      }
      case 17: { // ziggurat with sun disc
        for (let side = -1; side <= 1; side += 2) {
          mv(side * 1.10, -0.70);
          for (let i = 0; i < 5; i++) {
            const y1 = -0.70 + (i + 1) * 0.24;
            ln(side * (1.10 - i * 0.21), y1, lw * 1.2, a, c1);
            ln(side * (1.10 - (i + 1) * 0.21), y1, lw * 1.2, a, c1);
          }
          seg(side * 0.13, -0.70, side * 0.06, 0.50, fine, a * 0.8, c2);
        }
        seg(-1.10, -0.70, 1.10, -0.70, lw * 1.4, a, c1);
        for (let i = 0; i < 9; i++) seg(-0.12 + i * 0.007, -0.64 + i * 0.125, 0.12 - i * 0.007, -0.64 + i * 0.125, fine, a * (0.35 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2.4 - i))), c2);
        circ(0, 0.80, 0.17 + 0.05 * vChord, 14, lw, a, c2);
        break;
      }
      case 18: { // filigree tower crown: bulbs, finials and pierced balconies
        for (let side = -1; side <= 1; side += 2) {
          for (let i = 0; i <= 22; i++) {
            const g = i / 22;
            const r = (0.46 * (1 - g) + 0.03) * (0.52 + 0.48 * Math.abs(Math.sin(g * PI * 4.0)));
            if (i === 0) mv(side * r, -1.05); else ln(side * r, -1.05 + g * 2.0, lw, a, c1);
          }
        }
        seg(0, 0.92, 0, 1.30, fine, a, c2);
        for (let k = 0; k < 4; k++) {
          const y = -0.55 + k * 0.5, r = 0.52 * (1 - (k + 1) * 0.18);
          for (let side = -1; side <= 1; side += 2) circ(side * r * 0.95, y, 0.12 - k * 0.018, 6, fine, a * 0.85, c2, side > 0 ? -PI * 0.5 : PI * 0.5, PI);
          circ(0, y, 0.10 - k * 0.015, 7, fine, a * 0.7, c2);
        }
        break;
      }
      case 19: { // printer's rosette: four screens at 15, 75, 0 and 45 degrees
        for (let k = 0; k < 4; k++) {
          const an = (k === 0 ? 15 : k === 1 ? 75 : k === 2 ? 0 : 45) * PI / 180 + t * 0.03 * (k & 1 ? -1 : 1);
          const c = Math.cos(an), s = Math.sin(an);
          const col = k === 0 ? c1 : k === 1 ? palSnare : k === 2 ? c2 : palBass;
          for (let i = 0; i < 20; i++) {
            const gx = (i % 5) - 2, gy = ((i / 5) | 0) - 2;
            const x = (gx + (k & 1) * 0.5) * 0.40, y = (gy + (k >> 1) * 0.5 + 0.25) * 0.40;
            const r2 = x * x + y * y;
            if (r2 > 1.05) continue;
            dot(x * c - y * s, x * s + y * c, 0.035 + 0.065 * (1 - r2) * (0.6 + 0.4 * Math.sin(t * 1.3 + k)), a * 0.75, col);
          }
        }
        break;
      }
      case 20: { // neon seed pod: squircles within squircles, sketched by hand
        for (let L = 0; L < 3; L++) {
          const g = 1 - L * 0.29;
          for (let i = 0; i <= 18; i++) {
            const th = (i / 18) * TAU, c = Math.cos(th), s = Math.sin(th);
            const r = Math.pow(c * c * c * c + s * s * s * s, -0.25) * g * (0.80 + 0.05 * Math.sin(th * 3 + t * 0.8 + L * 2 + seed));
            if (i === 0) { mv(c * r, s * r * 0.84); penU = 0.5; } else ln(c * r, s * r * 0.84, lw * (L === 1 ? 1.5 : 1), a * (L === 1 ? 1 : 0.75), L === 1 ? c2 : c1);
          }
        }
        for (let i = 0; i < 4; i++) dot(-0.24 + i * 0.16, 0.05 * Math.sin(t * 2 + i), 0.055, a, c2);
        mv(0, -0.72); ln(0.06, -0.98, lw, a, c1); ln(-0.05, -1.22, lw, a * 0.7, c1);
        break;
      }
      default: { // botanical leaf with a pulse of sap in its veins
        const curl = 0.20 * Math.sin(t * 0.8 + seed);
        for (let side = -1; side <= 1; side += 2) {
          for (let i = 0; i <= 9; i++) {
            const g = i / 9, wd = 0.52 * Math.pow(Math.sin(PI * Math.pow(g, 0.78)), 0.9);
            const px = side * wd + curl * g * g, py = -0.85 + g * 1.9;
            if (i === 0) mv(px, py); else ln(px, py, lw, a, c1);
          }
          for (let i = 1; i <= 6; i++) {
            const g = i / 8, wd = 0.45 * Math.sin(PI * Math.pow(Math.min(1, g + 0.10), 0.78));
            const sap = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.6 - i * 0.9));
            const x0 = curl * g * g, y0 = -0.85 + g * 1.9;
            mv(x0, y0); ln(x0 + side * wd * 0.55, y0 + 0.13, fine, a * sap, c2); ln(x0 + side * wd * 0.95, y0 + 0.24, fine * 0.8, a * sap * 0.7, c2);
          }
        }
        mv(0, -1.15);
        for (let i = 0; i <= 5; i++) { const g = i / 5; ln(curl * g * g, -0.85 + g * 1.9, lw * (1.5 - 0.8 * g), a, c2); }
      }
    }
  }

  // ===========================================================================
  // VOICE 4: SNARE. Eight launch choreographies, six percussion kinetics.
  // ===========================================================================
  function spawnDarts(worldId, edition, amt) {
    const p = WORLD_PROFILES[worldId];
    const count = Math.max(2, Math.min(9, Math.round(p.sN * (0.45 + 0.35 * amt + 0.25 * vPoly))));
    const base = harmU + ED_PHASE[edition] + (vPitch - 0.5) * 1.4;
    const j0 = rng();
    for (let k = 0; k < count; k++) {
      const d = darts[dartCursor];
      dartCursor = (dartCursor + 1) % DART_COUNT;
      const g = (k + 0.5) / count, side = k & 1 ? -1 : 1;
      const spd = 0.55 + 0.65 * amt + 0.25 * rng();
      let x, y, th;
      switch (p.sLay) {
        case 0: // scattered over the field
          x = (rng() * 2 - 1) * asp * 0.80; y = (rng() * 2 - 1) * 0.72; th = base + k * GOLDEN_ANGLE;
          break;
        case 1: // radial burst
          th = base + (k / count) * TAU; x = Math.cos(th) * 0.24; y = Math.sin(th) * 0.24;
          break;
        case 2: // mirrored pairs leaving the central axis
          y = lerp(-0.72, 0.72, frac(((k >> 1) + 0.5) / Math.max(1, (count + 1) >> 1) + j0 * 0.3));
          x = side * 0.07; th = (side > 0 ? 0 : PI) + side * 0.30 * (vPitch - 0.5);
          break;
        case 3: // snapped to the grid, leaving squarely
          x = (Math.round((rng() * 2 - 1) * 6) / 6) * asp * 0.84; y = Math.round((rng() * 2 - 1) * 4) / 4 * 0.78;
          th = ((rng() * 4) | 0) * PI * 0.5;
          break;
        case 4: // falling
          x = (frac(g + j0) * 2 - 1) * asp * 0.88; y = 0.55 + 0.40 * rng(); th = -PI * 0.5 + (rng() - 0.5) * 0.22;
          break;
        case 5: // shooting up from the floor
          x = (g * 2 - 1) * asp * 0.80 + (j0 - 0.5) * 0.3; y = -0.92; th = PI * 0.5 - (g * 2 - 1) * 0.28;
          break;
        case 6: { // tangential, skimming a ring
          const an = base + (k / count) * TAU, r = 0.50 + 0.24 * j0;
          x = Math.cos(an) * r * 1.2; y = Math.sin(an) * r; th = an + PI * 0.5;
          break;
        }
        default: { // struck along one long diagonal
          const sl = 0.42 * ED_FLIP[edition] + ED_TILT[edition] * 0.5;
          x = (g * 2 - 1) * asp * 0.82; y = x * sl + (j0 - 0.5) * 0.5; th = Math.atan(sl) + side * PI * 0.5;
        }
      }
      d.active = true;
      d.x = x; d.y = y;
      d.vx = Math.cos(th) * spd; d.vy = Math.sin(th) * spd;
      d.age = 0;
      d.life = 0.55 + 0.45 * rng();
      d.style = k % 3 === 2 ? p.sAlt : p.sStyle;
      d.size = p.sSize * ED_SCALE[edition] * (0.80 + 0.40 * amt);
      d.len = 0.13 + 0.11 * amt;
      d.n = Math.max(4, Math.min(7, p.fSym + ED_SYM[edition]));
      d.seed = (rng() * 65536) | 0;
      d.strength = 0.70 + 0.30 * amt;
    }
  }

  function drawDarts(dts, alpha) {
    const drag = Math.exp(-dts * 2.4);
    for (let i = 0; i < DART_COUNT; i++) {
      const d = darts[i];
      if (!d.active) continue;
      d.age += dts;
      if (d.age >= d.life) { d.active = false; continue; }
      d.vx *= drag; d.vy *= drag;
      d.x += d.vx * dts; d.y += d.vy * dts;
      const u = d.age / d.life, left = 1 - u;
      const a = alpha * smoothstep(0, 0.08, u) * left * left * d.strength * 0.92;
      if (a < 0.01) continue;
      const upright = d.style === 2;
      frame(d.x, d.y, d.size, upright ? 0 : Math.atan2(d.vy, d.vx));
      const L = d.len * (0.45 + 0.75 * left);
      switch (d.style) {
        case 0: // filigree needle with chevron wings and a curled tail
          seg(0, 0, -L, 0, 1.45, a, palSnare);
          seg(0, 0, -0.034, 0.024, 1.0, a * 0.8, palMel);
          seg(0, 0, -0.034, -0.024, 1.0, a * 0.8, palMel);
          circ(-L, 0.018, 0.018, 5, 0.85, a * 0.7, palSnare, -PI * 0.5, -PI * 1.2);
          break;
        case 1: { // electric zigzag: the bolt re-strikes a few times in its short life
          const strike = d.seed + Math.floor(d.age * 13) * 31;
          mv(0.02, 0);
          for (let k = 1; k <= 6; k++) ln(-L * 1.35 * (k / 6), (hash(strike + k) - 0.5) * 0.085, 1.7 - 0.18 * k, a, palSnare);
          mv(-L * 0.45, (hash(strike + 2) - 0.5) * 0.085);
          ln(-L * 0.72, 0.050, 0.9, a * 0.7, palMel); ln(-L * 0.92, 0.036, 0.8, a * 0.5, palMel);
          break;
        }
        case 2: { // bracket crosshair locking on
          const r = 0.038 + 0.060 * u, c = r * 0.45;
          for (let sx = -1; sx <= 1; sx += 2) {
            for (let sy = -1; sy <= 1; sy += 2) {
              mv(sx * (r - c), sy * r); ln(sx * r, sy * r, 1.2, a, palSnare); ln(sx * r, sy * (r - c), 1.2, a, palSnare);
            }
            seg(sx * r * 1.15, 0, sx * r * 1.75, 0, 0.9, a * 0.7, palMel);
            seg(0, sx * r * 1.15, 0, sx * r * 1.75, 0.9, a * 0.7, palMel);
          }
          dot(0, 0, 0.007, a, palMel);
          break;
        }
        case 3: { // splash that opens as petals
          const r = 0.030 + 0.095 * (1 - left * left);
          for (let k = 0; k < d.n; k++) {
            const th = (k / d.n) * TAU, c = Math.cos(th), s = Math.sin(th), w = 0.30 * r;
            mv(c * r * 0.35, s * r * 0.35);
            ln(c * r * 0.75 - s * w, s * r * 0.75 + c * w, 1.0, a * 0.85, palSnare);
            ln(c * r * 1.25, s * r * 1.25, 1.0, a * 0.85, palSnare);
            dot(c * r * 1.55, s * r * 1.55, 0.007, a, palMel);
          }
          break;
        }
        case 4: { // folded wing flicking open and shut
          const f = 0.030 + 0.055 * Math.abs(Math.cos(d.age * 9));
          mv(0.05, 0); ln(-0.06, f, 1.25, a, palSnare); ln(-0.025, 0, 1.0, a, palSnare); ln(-0.06, -f, 1.0, a, palSnare); ln(0.05, 0, 1.25, a, palSnare);
          seg(0.05, 0, -L, 0, 0.8, a * 0.6, palMel);
          break;
        }
        default: // drafted nib tick: twin hatch, crossing tick, compass dot
          seg(0, 0.014, -L, 0.014, 0.95, a * 0.82, palSnare);
          seg(0, -0.014, -L, -0.014, 0.95, a * 0.82, palHat);
          seg(-L * 0.5, -0.030, -L * 0.5, 0.030, 0.85, a * 0.72, palMel);
          dot(0.018, 0, 0.007, a, palSnare);
      }
    }
  }

  // ===========================================================================
  // VOICE 5: HI-HAT / AIR. Ten spatial layouts, five microstructures.
  // ===========================================================================
  let apX = 0, apY = 0, apA = 1;
  function airNode(p, v, i) {
    const ph = hatPhase, tl = ED_TILT[v];
    apA = 1;
    switch (p.hLay) {
      case 0: { // tilted, crossing orbits
        const an = airPhase[i] + ph * airOrbitW[i] * 0.55, r = airOrbitR[i];
        const lx = Math.cos(an) * r, ly = Math.sin(an) * r * airEcc[i];
        const w = airTilt[i] + harmU * 0.25 + tl;
        apX = (lx * Math.cos(w) - ly * Math.sin(w)) * asp * 0.92;
        apY = (lx * Math.sin(w) + ly * Math.cos(w)) * 0.94;
        break;
      }
      case 1: { // lattice: 8 x 6 intersections, cells light up in marching diagonals
        const gx = i % 8, gy = (i / 8) | 0;
        apX = ((gx + 0.5) / 4 - 1) * asp * 0.90 + (gy & 1 ? 0.06 : -0.06);
        apY = ((gy + 0.5) / 3 - 1) * 0.86;
        const run = 0.5 + 0.5 * Math.cos((gx * ED_FLIP[v] + gy) * 0.9 - ph * 0.9);
        apA = 0.20 + 0.80 * run * run;
        break;
      }
      case 2: { // rain field
        const fall = frac(i * 0.5698403 + ph * (0.030 + 0.030 * airEcc[i]));
        apX = (frac(i * 0.7548777 + v * 0.13) * 2 - 1) * asp * 0.96 + tl * 0.5 * (0.5 - fall);
        apY = 1.06 - 2.12 * fall;
        apA = Math.sin(PI * fall);
        break;
      }
      case 3: { // radial stream
        const g = frac(i * GOLD + ph * 0.050), r = 0.08 + 1.55 * Math.pow(g, 1.5);
        const an = i * GOLDEN_ANGLE + tl * 2 + g * p.mCurve * 0.35;
        apX = Math.cos(an) * r * 1.25; apY = Math.sin(an) * r;
        apA = Math.sin(PI * g);
        break;
      }
      case 4: { // counter-turning ring bands
        const band = i % 3, k = (i / 3) | 0;
        const an = (k / 16) * TAU + ph * 0.09 * (band & 1 ? -1 : 1) + band * 0.2;
        const r = 0.44 + band * 0.22;
        apX = Math.cos(an) * r * 1.22; apY = Math.sin(an) * r * (1 - Math.abs(tl) * 0.4);
        break;
      }
      case 5: { // two murmurating clouds folding through each other
        const cl = i & 1 ? -1 : 1, w = ph * 0.13;
        const an = airPhase[i] + ph * 0.16 * cl, r = airOrbitR[i] * (0.42 + 0.16 * Math.sin(ph * 0.21 + i * 0.4));
        apX = cl * asp * 0.42 * Math.cos(w + tl) + Math.cos(an) * r * 1.35;
        apY = cl * 0.34 * Math.sin(w * 1.3 + tl) + Math.sin(an * 1.0 + cl) * r * 0.85;
        break;
      }
      case 6: { // beads sliding over pointed vault ribs
        const rib = i % 4, g = frac(((i >> 2) + 0.5) / 12 + ph * 0.012 * (rib & 1 ? -1 : 1));
        const x = g * 2 - 1, ax = Math.abs(x), hw = asp * (0.26 + rib * 0.215);
        apX = x * hw;
        apY = -0.72 + (0.62 + rib * 0.30) * Math.sqrt(Math.max(0, 1 - 0.62 * ax - 0.38 * ax * ax));
        apA = smoothstep(0, 0.12, 1 - ax);
        break;
      }
      case 7: { // phyllotaxis seed head
        const r = 0.96 * Math.sqrt((i + 0.5) / AIR_COUNT), an = i * GOLDEN_ANGLE + ph * 0.045 * ED_FLIP[v];
        apX = Math.cos(an) * r * 1.30; apY = Math.sin(an) * r * 0.94;
        apA = 0.55 + 0.45 * Math.sin(ph * 0.8 - r * 7);
        break;
      }
      case 8: { // ascending beads along mirrored spine columns
        const colm = i % 4, g = frac(((i >> 2) + 0.5) / 12 + ph * 0.016 * (colm < 2 ? 1 : -1));
        const cx = colm < 2 ? 0.16 : 0.58 * asp;
        apY = g * 2.04 - 1.02;
        apX = (colm & 1 ? -1 : 1) * (cx + 0.05 * Math.sin(apY * 5 + ph * 0.3));
        apA = Math.sin(PI * g);
        break;
      }
      default: { // glitter gathered along the horizon
        const d = frac(i * GOLD), g = frac(i * 0.7548777 + ph * 0.008 * (i & 1 ? 1 : -1));
        apX = (g * 2 - 1) * asp * 1.0;
        apY = 0.16 - 0.95 * d * d + tl * 0.10;
        apA = Math.sin(PI * g) * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(ph * 1.4 + i * 2.3)));
      }
    }
  }

  function drawAir(t, dts, alpha, vis, pulse) {
    if (alpha < 0.015) return;
    const pA = WORLD_PROFILES[t.a], pB = WORLD_PROFILES[t.b];
    const act = (18 + 30 * clamp(vis * 0.72 + vPoly * 0.45)) * lerp(pA.hDen, pB.hDen, t.m);
    const live = Math.min(AIR_COUNT, Math.ceil(act));
    const sparkDecay = Math.exp(-dts * 6.5);
    const sparkP = pulse > 0.45 ? 1 - Math.exp(-dts * 10.5) : 0;
    for (let i = 0; i < live; i++) {
      // Nodes change language one by one, travelling to their new place while they do
      const m = t.m <= 0 ? 0 : t.m >= 1 ? 1 : smoothstep(0, 1, clamp(t.m * 1.8 - 0.8 * hash(i * 5 + 3)));
      let x, y, na;
      if (m < 1) { airNode(pA, t.va, i); x = apX; y = apY; na = apA; }
      if (m >= 1) { airNode(pB, t.vb, i); x = apX; y = apY; na = apA; }
      else if (m > 0) { airNode(pB, t.vb, i); x = lerp(x, apX, m); y = lerp(y, apY, m); na = lerp(na, apA, m); }
      const p = m < 0.5 ? pA : pB;
      const swap = m > 0 && m < 1 ? Math.abs(1 - 2 * m) : 1;
      na *= clamp(act - i);
      airX[i] = x; airY[i] = y;
      airA[i] = na * (p.hStyle === 0 ? swap : 0);
      if (sparkP > 0 && rng() < sparkP) airSpark[i] = 1;
      airSpark[i] *= sparkDecay;
      const sp = airSpark[i];
      const a = alpha * na * swap * (0.38 + 0.62 * sp);
      if (a < 0.006) continue;
      const r = (0.012 + 0.022 * sp) * (0.75 + 0.5 * vis) * p.hSize;
      switch (p.hStyle) {
        case 0: // star tick at every knot of the web
          frame(x, y, r, airPhase[i]);
          for (let k = 0; k < p.hSpokes; k++) {
            const th = (k / p.hSpokes) * PI, c = Math.cos(th), s = Math.sin(th);
            seg(-c, -s, c, s, 0.85, a, palHat);
          }
          break;
        case 1: // bead with a sliver of its own orbit
          frame(x, y, r * 1.35, hatPhase * 0.4 + i);
          dot(0, 0, 0.42, a, palHat);
          circ(0, 0, 1.25, p.hSpokes + 1, 0.75, a * 0.65, palHat, 0, 2.6);
          break;
        case 2: { // matrix ticks: squared-off code marks
          frame(x, y, r * 1.2, 0);
          const code = (hash(i * 17 + Math.floor(hatPhase * 0.7 + i * 0.37) * 5) * 4) | 0;
          seg(-1, 0, 1, 0, 0.95, a, palHat);
          if (code !== 1) seg(0, -1, 0, 1, 0.95, a, palHat);
          if (code > 1 && p.hSpokes > 2) seg(-1, 1, -1, 0, 0.85, a * 0.8, palHat);
          if (code === 3 && p.hSpokes > 3) seg(1, -1, 1, 0, 0.85, a * 0.8, palHat);
          break;
        }
        case 3: { // wing sparks beating in the direction of the stream
          const fl = 0.55 + 0.45 * Math.sin(hatPhase * 2.2 + i * 0.7);
          frame(x, y, r * 1.5, p.hLay === 5 ? hatPhase * 0.13 + (i & 1 ? PI : 0) : p.hLay === 6 ? PI * 0.5 : Math.atan2(y, x));
          mv(-0.8, 0.9 * fl); ln(0.35, 0, 0.9, a, palHat); ln(-0.8, -0.9 * fl, 0.9, a, palHat);
          if (p.hSpokes > 2) seg(0.35, 0, 0.95, 0, 0.8, a * 0.7, palHat);
          break;
        }
        default: { // hatch spores: short parallel pen strokes
          frame(x, y, r * 1.3, 0.785 + ED_TILT[m < 0.5 ? t.va : t.vb] * 2 + (hash(i * 3) - 0.5) * 0.4);
          for (let k = 0; k < p.hSpokes; k++) {
            const o = (k - (p.hSpokes - 1) * 0.5) * 0.62;
            seg(-0.9 + 0.2 * k, o, 0.9 - 0.15 * k, o, 0.85, a, palHat);
          }
          if (p.hSpokes < 2) dot(0, 0, 0.35, a, palHat);
        }
      }
    }
    // Gossamer threads, only in worlds whose air speaks the constellation language
    const reach = lerp(pA.hStyle === 0 ? pA.hReach : 0, pB.hStyle === 0 ? pB.hReach : 0, t.m);
    if (reach < 0.05) return;
    const maxDist = (0.32 + 0.18 * vis + 0.10 * vPoly) * reach;
    const max2 = maxDist * maxDist;
    let links = 0;
    for (let i = 0; i < live && links < 130; i++) {
      if (airA[i] < 0.02) continue;
      for (let j = i + 1; j < live && links < 130; j++) {
        const dx = airX[i] - airX[j], dy = airY[i] - airY[j], d2 = dx * dx + dy * dy;
        if (d2 >= max2 || d2 < 0.0004) continue;
        const prox = 1 - Math.sqrt(d2) / maxDist;
        const la = alpha * prox * prox * (0.45 + 0.275 * (airSpark[i] + airSpark[j])) * Math.min(airA[i], airA[j]);
        if (la > 0.012) { pushQuad(airX[i], airY[i], airX[j], airY[j], 0.74, la, la, palHat, 0, 1, 1); links++; }
      }
    }
  }

  // ===========================================================================
  // VOICE 6: KICK. A restrained anchor in the shape of the world, plus one hairline pressure wave.
  // ===========================================================================
  function kickShape(shape, n, r, w, a, wave) {
    if (a < 0.006) return;
    frame(0, 0, 1, 0);
    const spin = harmU + chordPhase * 0.05;
    switch (shape) {
      case 0: // split meridian arcs
        if (wave) circ(0, 0, r, 40, w, a, palKick);
        else for (let k = 0; k < n; k++) circ(0, 0, r, 12, w, a, palKick, spin + (k / n) * TAU, (TAU / n) * 0.55);
        break;
      case 1: // pointed arch
        arch(0, -0.30 * r, 0.72 * r, 1.18 * r, -1.25 * r, 8, w, a, palKick);
        if (!wave) for (let k = 0; k < n; k++) circ((k - (n - 1) * 0.5) * 0.15, -0.30 * r, 0.05, 6, w * 0.8, a, palKick);
        break;
      case 2: // corner brackets
        for (let sx = -1; sx <= 1; sx += 2) for (let sy = -1; sy <= 1; sy += 2) {
          mv(sx * r * 1.05, sy * r * 0.88); ln(sx * r * 1.35, sy * r * 0.88, w, a, palKick); ln(sx * r * 1.35, sy * r * 0.58, w, a, palKick);
        }
        break;
      case 3: // regular polygon
        poly(0, 0, r, n, spin * 0.5 + PI / n, w, a, palKick);
        if (!wave) poly(0, 0, r * 0.94, n, spin * 0.5 + PI / n, w * 0.8, a * 0.6, palKick);
        break;
      case 4: // horizon lines
        for (let k = 0; k < n; k++) {
          const y = r * (0.34 + 0.17 * k), hw = asp * (0.92 - 0.14 * k);
          seg(-hw, -y, hw, -y, w, a, palKick); seg(-hw, y, hw, y, w, a * 0.6, palKick);
        }
        break;
      case 5: // graduated notch ring
        for (let k = 0; k < n; k++) {
          const th = spin * 0.5 + (k / n) * TAU, c = Math.cos(th), s = Math.sin(th), l = k % 4 === 0 ? 0.09 : 0.045;
          seg(c * r, s * r, c * (r + l), s * (r + l), w * 1.1, a, palKick);
        }
        break;
      case 6: // petal ring
        for (let k = 0; k < n; k++) {
          const mid = spin * 0.4 + ((k + 0.5) / n) * TAU, h = PI / n;
          circ(Math.cos(mid) * r, Math.sin(mid) * r, r * Math.sin(h), 4, w, a, palKick, mid - PI * 0.5, PI);
        }
        break;
      case 7: // star cracks
        for (let k = 0; k < n; k++) {
          const th = (k / n) * TAU + hash(k * 9) * 0.5;
          for (let i = 0; i <= 3; i++) {
            const rr = r * (0.72 + 0.20 * i), an = th + (i ? (hash(k * 13 + i) - 0.5) * 0.24 : 0);
            if (i === 0) mv(Math.cos(an) * rr, Math.sin(an) * rr); else ln(Math.cos(an) * rr, Math.sin(an) * rr, w * (1.7 - 0.35 * i), a, palKick);
          }
        }
        break;
      default: // flattened ellipses
        for (let k = 0; k < n && k < (wave ? 2 : 3); k++) oval(0, 0, r * (1.35 + k * 0.10), r * (0.40 + k * 0.06), 0.12 * Math.sin(harmU), 24, w, a * (1 - k * 0.25), palKick);
    }
  }
  function drawKick(t, kick, alpha) {
    if (kick <= 0.06 && kickWaveAge >= 2.2) return;
    const rad = 0.54 + 0.10 * Math.sin(chordPhase * 0.35);
    const still = alpha * (0.14 + 0.22 * kick) * 0.52;
    const kr = 0.18 + kickWaveAge * 0.68;
    const wa = kickWaveAge < 2 ? alpha * 0.32 * smoothstep(0, 0.12, kickWaveAge) * Math.exp(-kickWaveAge * 1.45) * smoothstep(0, 0.35, 2 - kickWaveAge) : 0;
    const pA = WORLD_PROFILES[t.a], pB = WORLD_PROFILES[t.b];
    if (t.m < 1) {
      kickShape(pA.kShape, pA.kN, rad, 0.95, still * (1 - t.m), false);
      kickShape(pA.kShape, pA.kN, kr, 1.05, wa * (1 - t.m), true);
    }
    if (t.m > 0) {
      kickShape(pB.kShape, pB.kN, rad, 0.95, still * t.m, false);
      kickShape(pB.kShape, pB.kN, kr, 1.05, wa * t.m, true);
    }
  }

  // ===========================================================================
  // World tracking: which language does each instrument speak right now?
  // ===========================================================================
  function trackVoice(t, a, va, b, vb, m, dts) {
    if (t.lastA < 0 || dts <= 0) {
      t.jump = 1; // first frame, or a still frame: speak the requested world at once
    } else {
      const aChanged = a !== t.lastA || va !== t.lastVA;
      const bChanged = b !== t.prevB || vb !== t.prevVB;
      const landed = a === t.prevB && va === t.prevVB && (t.prevM > 0.9 || (b === t.lastA && vb === t.lastVA));
      if ((aChanged && !landed) || (!aChanged && bChanged && t.prevM > 0.5)) {
        // A hard cut elsewhere: cross over internally from whichever language was dominant
        const useB = t.prevM > 0.5;
        const from = useB ? t.prevB : t.lastA, fromV = useB ? t.prevVB : t.lastVA;
        const to = m > 0.5 ? b : a, toV = m > 0.5 ? vb : va;
        if (from !== to || fromV !== toV) { t.from = from; t.fromV = fromV; t.jump = 0; }
      }
    }
    t.lastA = a; t.lastVA = va; t.prevB = b; t.prevVB = vb; t.prevM = m;
    if (t.jump < 1) {
      t.jump = Math.min(1, t.jump + dts / 1.1);
      t.a = t.from; t.va = t.fromV;
      if (m > 0.5) { t.b = b; t.vb = vb; } else { t.b = a; t.vb = va; }
      t.m = t.jump;
    } else {
      t.a = a; t.va = va; t.b = b; t.vb = vb; t.m = m;
    }
  }

  function chorusSlot(chorus, k) {
    const slots = chorus.slots;
    let live = 0;
    for (let i = 0; i < slots.length; i++) if ((slots[i].p ?? slots[i].alpha ?? 0) > 0.04) live++;
    if (!live) return -1;
    let want = k % live;
    for (let i = 0; i < slots.length; i++) {
      if ((slots[i].p ?? slots[i].alpha ?? 0) > 0.04 && want-- === 0) return i;
    }
    return -1;
  }

  function trackWorlds(state, morph, dts) {
    const a = worldIndex(state.familyA), va = editionIndex(state.variationA);
    const b = worldIndex(state.familyB, a), vb = editionIndex(state.variationB ?? state.variationA);
    const chorus = state.chorus;
    const singing = !!(chorus && chorus.active && chorus.slots && chorus.slots.length);
    for (let k = 0; k < voices.length; k++) {
      const i = singing ? chorusSlot(chorus, k) : -1;
      if (i >= 0) {
        const w = worldIndex(chorus.slots[i].id, a);
        const view = chorus.slotViews ? chorus.slotViews[i] : null;
        const v = editionIndex(view ? view.variationA : va);
        trackVoice(voices[k], w, v, w, v, 0, dts);
      } else trackVoice(voices[k], a, va, b, vb, morph, dts);
    }
    // The dominant world decides the vocabulary of everything born from now on
    const dominant = singing ? voiceMel.b : morph > 0.5 ? b : a;
    if (dominant !== lastWorldId) {
      if (lastWorldId >= 0) { figFresh = 3; figSpawnCd = Math.min(figSpawnCd, 0.12); }
      lastWorldId = dominant;
    }
    return singing;
  }

  // Choose the world for the next newborn figure (serial alternates A and B, or walks the Chorus)
  function pickNative(state, morph, singing, k) {
    const a = worldIndex(state.familyA), b = worldIndex(state.familyB, a);
    if (singing) {
      const i = chorusSlot(state.chorus, k);
      if (i >= 0) {
        const view = state.chorus.slotViews ? state.chorus.slotViews[i] : null;
        pickWorld = worldIndex(state.chorus.slots[i].id, a);
        pickEdition = editionIndex(view ? view.variationA : state.variationA);
        return;
      }
    }
    const both = state.fuseMode || (morph > 0.15 && morph < 0.85);
    const useB = both ? (k & 1) === 1 : morph >= 0.5;
    pickWorld = useB ? b : a;
    pickEdition = editionIndex(useB ? state.variationB ?? state.variationA : state.variationA);
  }

  function isNative(state, morph, singing, id) {
    if (singing) {
      const slots = state.chorus.slots;
      for (let i = 0; i < slots.length; i++) if (slots[i].id === id) return true;
      return false;
    }
    if (id === state.familyA) return morph < 0.85 || !!state.fuseMode;
    return id === state.familyB && (morph > 0.15 || !!state.fuseMode);
  }

  // ===========================================================================
  // Paper protection and palettes
  // ===========================================================================
  const tmpInk = new Float32Array(3);
  const tmpHdr = new Float32Array(3);

  function buildVoice(out, src, inkTargetLum, hdrLift, hdrGain, paperWeight) {
    // Crisp dark archival technical-pen ink normalized to target dark luminance
    const y = luma(src);
    for (let i = 0; i < 3; i++) tmpInk[i] = clamp(y + (src[i] - y) * 1.45, 0.01, 1.0);
    const inkScale = Math.min(1.0, inkTargetLum / Math.max(0.03, luma(tmpInk)));
    for (let i = 0; i < 3; i++) tmpInk[i] = clamp(tmpInk[i] * inkScale * 0.84 + 0.012, 0.010, 0.26);
    // Luminous HDR silk filament for dark cosmic scenes
    const norm = 1 / Math.max(0.22, Math.max(src[0], src[1], src[2]));
    for (let i = 0; i < 3; i++) {
      const vivid = clamp(src[i] * norm, 0.08, 1.0);
      const chroma = clamp(y + (vivid - y) * 1.18, 0.05, 1.0);
      tmpHdr[i] = (chroma * (1 - hdrLift) + hdrLift) * hdrGain;
    }
    // Smoothly cap HDR during any paper transition (zero cliff jump, strictly <= 0.8398 over paper!)
    const hdrCap = lerp(2.2, 0.62, smoothstep(0.04, 0.45, paperWeight));
    for (let i = 0; i < 3; i++) {
      const blended = lerp(tmpHdr[i], tmpInk[i], paperWeight);
      out[i] = Math.min(blended, hdrCap);
    }
  }

  function computePaperAndPalettes(state) {
    const pm = clamp(state.paletteMix ?? 0);
    const morph = clamp(state.morph ?? 0);
    let maxPaperLum = 0;

    // Resolve live A/B/Chorus blended palette & worst-case paper luminance (zero HDR leak onto paper!)
    const chorus = state.chorus;
    if (chorus?.active && chorus.slots?.length) {
      voidMix.fill(0); priMix.fill(0); secMix.fill(0); accMix.fill(0);
      let wSum = 0;
      for (let sIdx = 0; sIdx < chorus.slots.length; sIdx++) {
        const sl = chorus.slots[sIdx];
        const vw = chorus.slotViews?.[sIdx];
        const w = Math.max(0, (sl.p ?? sl.alpha ?? 0));
        if (!vw || w <= 1e-4) continue;
        const sac = (sl.id ?? 0) < 7;
        const m = sac ? 1 : pm;
        const vv = vw.varColorsA?.void ?? vw.colVoid ?? state.colVoid;
        const vp = vw.varColorsA?.primary ?? vw.colPrimary ?? state.colPrimary;
        const vs = vw.varColorsA?.secondary ?? vw.colSecondary ?? state.colSecondary;
        const va = vw.varColorsA?.accent ?? vw.colAccent ?? state.colAccent;
        const cv = vw.colVoid ?? state.colVoid;
        const cp = vw.colPrimary ?? state.colPrimary;
        const cs = vw.colSecondary ?? state.colSecondary;
        const ca = vw.colAccent ?? state.colAccent;
        const slVoidLum = lerp(luma(vv), luma(cv), m);
        if (slVoidLum > maxPaperLum) maxPaperLum = slVoidLum;
        for (let i = 0; i < 3; i++) {
          voidMix[i] += lerp(vv[i], cv[i], m) * w;
          priMix[i] += lerp(vp[i], cp[i], m) * w;
          secMix[i] += lerp(vs[i], cs[i], m) * w;
          accMix[i] += lerp(va[i], ca[i], m) * w;
        }
        wSum += w;
      }
      if (wSum > 1e-4) {
        const inv = 1 / wSum;
        for (let i = 0; i < 3; i++) { voidMix[i] *= inv; priMix[i] *= inv; secMix[i] *= inv; accMix[i] *= inv; }
      } else {
        voidMix.set(state.colVoid); priMix.set(state.colPrimary); secMix.set(state.colSecondary); accMix.set(state.colAccent);
        maxPaperLum = luma(voidMix);
      }
    } else {
      const mA = (state.familyA ?? 0) < 7 ? 1 : pm;
      const mB = (state.familyB ?? state.familyA ?? 0) < 7 ? 1 : pm;
      const vA = state.varColorsA, vB = state.varColorsB || vA;
      const vvA = vA?.void ?? state.colVoid, vvB = vB?.void ?? state.colVoid;
      const vpA = vA?.primary ?? state.colPrimary, vpB = vB?.primary ?? state.colPrimary;
      const vsA = vA?.secondary ?? state.colSecondary, vsB = vB?.secondary ?? state.colSecondary;
      const vaA = vA?.accent ?? state.colAccent, vaB = vB?.accent ?? state.colAccent;
      const lumA = lerp(luma(vvA), luma(state.colVoid), mA);
      const lumB = lerp(luma(vvB), luma(state.colVoid), mB);
      for (let i = 0; i < 3; i++) {
        voidMix[i] = lerp(lerp(vvA[i], state.colVoid[i], mA), lerp(vvB[i], state.colVoid[i], mB), morph);
        priMix[i] = lerp(lerp(vpA[i], state.colPrimary[i], mA), lerp(vpB[i], state.colPrimary[i], mB), morph);
        secMix[i] = lerp(lerp(vsA[i], state.colSecondary[i], mA), lerp(vsB[i], state.colSecondary[i], mB), morph);
        accMix[i] = lerp(lerp(vaA[i], state.colAccent[i], mA), lerp(vaB[i], state.colAccent[i], mB), morph);
      }
      // Smooth paper protection throughout the entire morph/Fuse (zero snap at morph = 0.95!)
      const wA = 1 - morph, wB = morph;
      maxPaperLum = Math.max(luma(voidMix), lumA * smoothstep(0.0, 0.22, wA), lumB * smoothstep(0.0, 0.22, wB));
    }

    // Continuous paper weight (0 = pure dark HDR, 1 = crisp dark archival ink, strictly <= 0.26 linear)
    const paperWeight = smoothstep(0.14, 0.28, maxPaperLum);
    buildVoice(palMel, accMix, 0.16, 0.24, 1.55, paperWeight);
    buildVoice(palChord, priMix, 0.14, 0.18, 1.32, paperWeight);
    buildVoice(palBass, secMix, 0.13, 0.12, 1.08, paperWeight);
    buildVoice(palSnare, accMix, 0.18, 0.38, 1.75, paperWeight);
    buildVoice(palHat, priMix, 0.15, 0.44, 1.52, paperWeight);
    buildVoice(palKick, secMix, 0.12, 0.20, 0.96, paperWeight);
    return paperWeight;
  }

  const num = (v, d) => (Number.isFinite(v) ? v : d);

  // ===========================================================================
  // THE DIMENSIONAL RIFT. A click forges all geometry once from its seed; every frame after that
  // only evaluates it at the rift's own age, so holding the click slows everything down together.
  // ===========================================================================
  const rayC = new Float32Array(RIFT_RAYS), rayS = new Float32Array(RIFT_RAYS);
  const crackX = new Float32Array(RIFT_RAYS * RIFT_NODES), crackY = new Float32Array(RIFT_RAYS * RIFT_NODES);
  const twigX = new Float32Array(RIFT_RAYS * RIFT_TWIGS * RIFT_TWIG_NODES);
  const twigY = new Float32Array(RIFT_RAYS * RIFT_TWIGS * RIFT_TWIG_NODES);
  const twigFrom = new Uint8Array(RIFT_RAYS * RIFT_TWIGS);
  const webOn = new Uint8Array(RIFT_RAYS * RIFT_WEBS);
  // Portal rim: even corners sit on a fracture, odd corners halfway to the next one
  const RIM_N = RIFT_RAYS * 2;
  const rimC = new Float32Array(RIM_N), rimS = new Float32Array(RIM_N);
  const rimJag = new Float32Array(RIM_N), rimTooth = new Float32Array(RIM_N), rimR = new Float32Array(RIM_N);

  const shSX = new Float32Array(RIFT_SHARDS), shSY = new Float32Array(RIFT_SHARDS); // on screen now
  const shPX = new Float32Array(RIFT_SHARDS), shPY = new Float32Array(RIFT_SHARDS); // a moment ago
  const shVX = new Float32Array(RIFT_SHARDS), shVY = new Float32Array(RIFT_SHARDS); // launch vector
  const shCX = new Float32Array(RIFT_SHARDS), shCY = new Float32Array(RIFT_SHARDS); // inherited offset
  const shTX = new Float32Array(RIFT_SHARDS), shTY = new Float32Array(RIFT_SHARDS), shTZ = new Float32Array(RIFT_SHARDS); // place in the formation
  const shRot = new Float32Array(RIFT_SHARDS), shRotV = new Float32Array(RIFT_SHARDS);
  const shSize = new Float32Array(RIFT_SHARDS), shPhase = new Float32Array(RIFT_SHARDS);
  const shLock = new Float32Array(RIFT_SHARDS), shVis = new Float32Array(RIFT_SHARDS), shVis0 = new Float32Array(RIFT_SHARDS);
  const shKind = new Uint8Array(RIFT_SHARDS), shRing = new Uint8Array(RIFT_SHARDS);
  const linkA = new Uint8Array(RIFT_LINKS), linkB = new Uint8Array(RIFT_LINKS);
  let linkN = 0;
  let riftForm = 0;

  const riftInk = [];
  for (let h = 0; h < RIFT_HUES; h++) riftInk.push(new Float32Array(3));

  const riftRnd = (n) => hash(riftSeedInt + n * 7919);

  function forgeCracks(seed) {
    for (let k = 0; k < RIFT_RAYS; k++) {
      const th = ((k + 0.5 + (riftRnd(k) - 0.5) * 0.62) / RIFT_RAYS) * TAU;
      const c = Math.cos(th), s = Math.sin(th);
      const reach = (k % 3 === 0 ? 1.35 : 0.70) + 0.75 * riftRnd(40 + k);
      rayC[k] = c; rayS[k] = s;
      let side = riftRnd(80 + k) < 0.5 ? -1 : 1, lat = 0;
      for (let j = 0; j < RIFT_NODES; j++) {
        const i = k * RIFT_NODES + j;
        if (j > 0) {
          lat += side * (0.018 + 0.060 * riftRnd(200 + i)) * reach;
          if (riftRnd(500 + i) > 0.22) side = -side;
        }
        const r = reach * Math.pow(j / (RIFT_NODES - 1), 1.12);
        crackX[i] = c * r - s * lat;
        crackY[i] = s * r + c * lat;
      }
      for (let b = 0; b < RIFT_TWIGS; b++) {
        const t = k * RIFT_TWIGS + b, from = b === 0 ? 1 + ((riftRnd(800 + t) * 2) | 0) : 3 + ((riftRnd(800 + t) * 2) | 0);
        const root = k * RIFT_NODES + from, o = t * RIFT_TWIG_NODES;
        const bias = ((k + b) & 1 ? 1 : -1) * (0.42 + 0.50 * riftRnd(900 + t));
        twigFrom[t] = from;
        twigX[o] = crackX[root]; twigY[o] = crackY[root];
        for (let m = 1; m < RIFT_TWIG_NODES; m++) {
          const an = th + bias + (riftRnd(1000 + o + m) - 0.5) * 0.9;
          const l = reach * (0.06 + 0.08 * riftRnd(1300 + o + m));
          twigX[o + m] = twigX[o + m - 1] + Math.cos(an) * l;
          twigY[o + m] = twigY[o + m - 1] + Math.sin(an) * l;
        }
      }
      for (let w = 0; w < RIFT_WEBS; w++) webOn[k * RIFT_WEBS + w] = riftRnd(1600 + k * RIFT_WEBS + w) > 0.22 ? 1 : 0;
    }
    // Same teeth as the torn aperture in the composite shader, so the engraved rim hugs the opening
    const tooth = 6 + ((Math.floor(seed) % 4) + 4) % 4;
    for (let i = 0; i < RIM_N; i++) {
      const k = i >> 1, n = (k + 1) % RIFT_RAYS;
      let th = Math.atan2(rayS[k], rayC[k]);
      if (i & 1) th = Math.atan2(rayS[k] + rayS[n], rayC[k] + rayC[n]);
      rimC[i] = Math.cos(th); rimS[i] = Math.sin(th);
      rimJag[i] = 0.064 * Math.sin(th * tooth + seed) + 0.036 * Math.sin(th * 13 - seed * 2.4);
      rimTooth[i] = (i & 1 ? 0.010 : 0.030) + 0.040 * riftRnd(1800 + i);
    }
  }

  function put(i, x, y, z, ring) { shTX[i] = x; shTY[i] = y; shTZ[i] = z; shRing[i] = ring; }
  function link(a, b) { if (linkN < RIFT_LINKS) { linkA[linkN] = a; linkB[linkN] = b; linkN++; } }
  // Closed loop of n shards starting at index i
  function linkLoop(i, n, step) { for (let k = 0; k < n; k++) link(i + k, i + (k + step) % n); }
  // Shards on every vertex plus `mid` evenly spread along every edge, strutted edge by edge
  function forgeCage(i, V, nv, E, ne, R, mid, ring) {
    const base = i;
    for (let k = 0; k < nv; k++) put(i++, V[k * 3] * R, V[k * 3 + 1] * R, V[k * 3 + 2] * R, ring);
    for (let e = 0; e < ne; e++) {
      const a = base + E[e * 2], b = base + E[e * 2 + 1];
      let prev = a;
      for (let m = 1; m <= mid; m++) {
        const t = m / (mid + 1);
        put(i, lerp(shTX[a], shTX[b], t), lerp(shTY[a], shTY[b], t), lerp(shTZ[a], shTZ[b], t), ring);
        link(prev, i);
        prev = i++;
      }
      link(prev, b);
    }
    return i;
  }

  // Five sacred architectures of exactly 160 shards (unit radius, 3D) and the struts that hold them
  function forgeFormation(form) {
    linkN = 0;
    let i = 0;
    switch (form) {
      case 0: // star-mandala: seven counter-turning rings, three of them carrying star polygons
        for (let g = 0; g < 7; g++) {
          const n = MANDALA_N[g], R = MANDALA_R[g];
          linkLoop(i, n, 1);
          if (MANDALA_STAR[g]) linkLoop(i, n, MANDALA_STAR[g]);
          for (let k = 0; k < n; k++) {
            const a = ((k + (g & 1) * 0.5) / n) * TAU;
            put(i++, Math.cos(a) * R, Math.sin(a) * R, g & 1 ? -0.07 : 0.07, g);
          }
        }
        break;
      case 1: { // Keplerian cages: dodecahedron turning inside an icosahedron, a cube at the heart
        i = forgeCage(i, ICO_V, 12, ICO_E, 30, 1.0, 2, 0);
        i = forgeCage(i, DOD_V, 20, DOD_E, 30, 0.74, 2, 1);
        const h = 0.44 * 0.57735;
        for (let e = 0; e < 12; e++) link(i + CUBE_EDGES[e * 2], i + CUBE_EDGES[e * 2 + 1]);
        for (let c = 0; c < 8; c++) put(i++, c & 1 ? h : -h, c & 2 ? h : -h, c & 4 ? h : -h, 2);
        break;
      }
      case 2: // golden-ratio phyllotaxis, strutted along its 13 and 21 armed Fibonacci spirals
        for (; i < RIFT_SHARDS; i++) {
          const r = Math.sqrt((i + 2) / (RIFT_SHARDS + 2)), a = i * GOLDEN_ANGLE;
          put(i, Math.cos(a) * r, Math.sin(a) * r, 0.30 * (1 - r) * (1 - r), 0);
          if (i >= 10 && i + 13 < RIFT_SHARDS) link(i, i + 13);
          if (i >= 10 && i + 21 < RIFT_SHARDS) link(i, i + 21);
        }
        break;
      case 3: { // honeycomb vault with a Merkaba of two counter-turning tetrahedra inside
        const d = 1 / 7;
        for (let q = -7; q <= 7; q++) {
          for (let r = Math.max(-7, -q - 7); r <= Math.min(7, 7 - q); r++) {
            if ((q - r) % 3 === 0 || i >= 114) continue; // open cell centres
            const x = (q + r * 0.5) * d, y = r * 0.8660254 * d;
            put(i++, x, y, 0.24 - 0.34 * (x * x + y * y), 0);
          }
        }
        const comb = i, max2 = d * d * 1.2;
        for (let a = 0; a < comb; a++) {
          for (let b = a + 1; b < comb; b++) {
            const dx = shTX[a] - shTX[b], dy = shTY[a] - shTY[b];
            if (dx * dx + dy * dy < max2) link(a, b);
          }
        }
        for (let t = 0; t < 2; t++) {
          const base = i, h = 0.80 * 0.57735;
          for (let v = 0; v < 4; v++) {
            const c = TETRA[t * 4 + v];
            put(i++, c & 1 ? h : -h, c & 2 ? h : -h, c & 4 ? h : -h, 1 + t);
          }
          for (let a = 0; a < 4; a++) {
            for (let b = a + 1; b < 4; b++) {
              let prev = base + a;
              for (let m = 1; m <= 3; m++) {
                const u = m / 4, p = base + a, w = base + b;
                put(i, lerp(shTX[p], shTX[w], u), lerp(shTY[p], shTY[w], u), lerp(shTZ[p], shTZ[w], u), 1 + t);
                link(prev, i);
                prev = i++;
              }
              link(prev, base + b);
            }
          }
        }
        break;
      }
      default: { // astrolabe: six meridians, three parallels, a tilted ecliptic and satellite triads
        const R = 0.92;
        for (let g = 0; g < 6; g++) {
          const ca = Math.cos((g / 6) * PI), sa = Math.sin((g / 6) * PI);
          linkLoop(i, 16, 1);
          for (let k = 0; k < 16; k++) {
            const a = ((k + 0.5) / 16) * TAU;
            put(i++, ca * Math.cos(a) * R, Math.sin(a) * R, sa * Math.cos(a) * R, 0);
          }
        }
        for (let g = -1; g <= 1; g++) {
          const y = Math.sin(g * 0.45) * R, r = Math.cos(g * 0.45) * R;
          linkLoop(i, 12, 1);
          for (let k = 0; k < 12; k++) {
            const a = ((k + 0.5) / 12) * TAU;
            put(i++, Math.cos(a) * r, y, Math.sin(a) * r, 0);
          }
        }
        linkLoop(i, 16, 1);
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * TAU;
          put(i++, Math.cos(a) * 1.04, Math.sin(a) * 0.40, Math.sin(a) * 0.96, 1);
        }
        for (let g = 0; g < 4; g++) {
          const a = (g / 4) * TAU, ca = Math.cos(a), sa = Math.sin(a), y = g & 1 ? 0.18 : -0.18;
          linkLoop(i, 3, 1);
          for (let k = 0; k < 3; k++) {
            const t = Math.cos((k / 3) * TAU) * 0.10, u = Math.sin((k / 3) * TAU) * 0.10;
            put(i++, ca * 1.16 - sa * t, y + u, sa * 1.16 + ca * t, 2);
          }
        }
      }
    }
    // Whatever a formation leaves over becomes a jewel on the axis (the Merkaba keeps two of them)
    for (let k = 0; i < RIFT_SHARDS; i++, k++) put(i, 0, k & 1 ? -0.50 : 0.50, 0, 3);
  }

  function forgeShards(inherit) {
    for (let i = 0; i < RIFT_SHARDS; i++) {
      const th = i * GOLDEN_ANGLE + (riftRnd(2000 + i) - 0.5) * 0.5;
      const reach = 0.42 + 1.05 * riftRnd(2200 + i);
      shVX[i] = Math.cos(th) * reach;
      shVY[i] = Math.sin(th) * reach;
      // Shards still on stage from the previous click are caught in mid-air instead of vanishing
      shCX[i] = inherit ? shSX[i] - (rfX + shVX[i] * 0.06) : 0;
      shCY[i] = inherit ? shSY[i] - (rfY + shVY[i] * 0.06) : 0;
      shVis0[i] = inherit ? shVis[i] : 0;
      shPhase[i] = riftRnd(2400 + i);
      const pick = frac(i * GOLD);
      const kind = pick < 0.25 ? 0 : pick < 0.44 ? 1 : pick < 0.75 ? 2 : pick < 0.83 ? 3 : 4;
      shKind[i] = kind;
      shSize[i] = 0.010 + 0.013 * riftRnd(2600 + i);
      shRotV[i] = (riftRnd(2800 + i) - 0.5) * 14;
      // Once at rest every shard points along its own radius, needles stand across it
      shRot[i] = Math.atan2(shTY[i], shTX[i]) + (kind === 2 ? PI * 0.5 : 0);
    }
  }

  // Read the click state; returns true while anything of the rift is visible
  function trackRift(state, dts) {
    const rf = state.rift, rm = state.riftMeta;
    const power = rf ? clamp(num(rf[3], 0), 0, 1.5) : 0;
    riftStep = dts;
    riftBorn = false;
    if (power > 0.001) {
      const seed = rm ? num(rm[0], 1) : 1;
      const age = clamp(num(rf[2], 0), 0, 12);
      const fresh = seed !== riftSeed;
      rfX = (clamp(num(rf[0], 0.5)) * 2 - 1) * asp;
      rfY = clamp(num(rf[1], 0.5)) * 2 - 1;
      rfCharge = rm ? clamp(num(rm[1], 0)) : 0;
      rfShock = rm ? clamp(num(rm[2], 0), 0, 3) : 0;
      rfTear = rm ? clamp(num(rm[3], 0), 0, 1.3) : 0;
      if (fresh) {
        riftSeed = seed;
        riftSeedInt = (Math.floor(seed * 1000) * 31) | 0;
        rfSign = Math.floor(seed) & 1 ? -1 : 1;
        riftForm = ((Math.floor(seed) % 5) + 5) % 5;
        forgeCracks(seed);
        forgeFormation(riftForm);
        forgeShards(riftVisual > 0.05);
        riftBorn = age < 0.9;
      } else riftStep = clamp(age - riftAge, 0, dts);
      riftAge = age;
    } else {
      if (riftVisual < 0.002) { riftVisual = 0; return false; }
      riftAge += dts;
      rfCharge = 0;
    }
    // Quick attack, soft release; a still frame (dt = 0) shows the requested power at once
    if (dts > 0) riftVisual += (power - riftVisual) * (1 - Math.exp(-dts * (power > riftVisual ? 26 : 9)));
    else riftVisual = Math.max(riftVisual, power);
    if (power <= 0.001 && riftVisual < 0.002) { riftVisual = 0; return false; }

    const v = Math.min(1.25, riftVisual);
    bendTwist = 1.15 * v * smoothstep(0.02, 0.55, riftAge) * (1 - smoothstep(1.7, 4.1, riftAge));
    bendCrest = v * Math.exp(-rfShock * 0.42) * (1 - smoothstep(2.0, 2.75, rfShock));
    bendPart = 0.16 * v * Math.min(1, rfTear);
    return true;
  }

  // Alternate-dimension plasma on dark worlds; obsidian indigo and molten gold on paper
  function mixRiftInk(paperWeight) {
    const ink = smoothstep(0.02, 0.35, paperWeight);
    const cap = lerp(2.0, 0.255, ink); // 0.255 * 1.24 core gain stays below 0.32 on paper
    for (let h = 0; h < RIFT_HUES; h++) {
      const out = riftInk[h], own = PALS[h % 6], archival = h & 1 ? INK_GOLD : INK_OBSIDIAN;
      const t = h / RIFT_HUES + riftAge * 0.07 + riftSeed * 0.137;
      for (let i = 0; i < 3; i++) {
        const w = 0.5 + 0.5 * Math.cos(TAU * (t - i / 3));
        const plasma = lerp(0.22 + 1.40 * w * w, own[i], 0.26);
        out[i] = Math.min(lerp(plasma, archival[i], ink), cap);
      }
    }
  }

  // Four figure-sets of the active world(s) break out of the tear, two of them toward open space
  function burstFigures(state, morph, singing) {
    const base = Math.atan2(-rfY, -rfX) + PI * 0.25 + (riftRnd(3000) - 0.5) * 0.5;
    const bank = FIG_COUNT + (riftSerial++ & 1) * RIFT_FIGS;
    for (let k = 0; k < RIFT_FIGS; k++) {
      const f = figures[bank + k];
      pickNative(state, morph, singing, k);
      spawnFigure(pickWorld, pickEdition, num(state.dominantPitch, 0) + k, 1, true, f, k);
      const th = base + (k / RIFT_FIGS) * TAU, c = Math.cos(th), s = Math.sin(th);
      f.path = 9;
      f.life = RIFT_LIFE * 0.96;
      f.x = rfX + c * 0.10; f.y = rfY + s * 0.10;
      f.vx = c * 1.18; f.vy = s * 1.18;
      f.grow = 0.30;
      f.scale *= 1.15;
      if (FIG_UPRIGHT[f.type] !== 1) f.rotVel = (k & 1 ? -1 : 1) * 0.55;
    }
  }

  let cnX = 0, cnY = 0;
  function crackNode(k, j) {
    const i = k * RIFT_NODES + j, r = rimR[k * 2];
    const vib = rfCharge > 0 ? rfCharge * 0.0055 * Math.sin(tClock * 43 + i * 2.1) : 0;
    cnX = rfX + rayC[k] * r + crackX[i] - rayS[k] * vib;
    cnY = rfY + rayS[k] * r + crackY[i] + rayC[k] * vib;
  }

  // Layer A: fractures shoot out ahead of the shockwave and heal from their tips inward
  function drawFractures(A, lw) {
    const open = rfTear * (0.40 + 0.28 * rfCharge); // aperture radius of the composite shader
    const jag = clamp(open * 1.4), teeth = clamp(open * 4);
    for (let i = 0; i < RIM_N; i++) rimR[i] = Math.max(0, open + jag * rimJag[i]);

    const left = 1 - clamp(riftAge / 0.34);
    const tip = (RIFT_NODES - 1) * (1 - left * left * left) * (1 - smoothstep(2.2, 4.5, riftAge));
    const calm = 1 - 0.50 * smoothstep(0.5, 2.2, riftAge);
    if (tip > 0.01) {
      for (let k = 0; k < RIFT_RAYS; k++) {
        const col = riftInk[(k * 5) % RIFT_HUES], col2 = riftInk[(k * 5 + 3) % RIFT_HUES];
        crackNode(k, 0);
        let px = cnX, py = cnY;
        for (let j = 0; j < RIFT_NODES - 1 && tip > j; j++) {
          const f = Math.min(1, tip - j);
          crackNode(k, j + 1);
          const x = lerp(px, cnX, f), y = lerp(py, cnY, f);
          const t0 = 1 - j / 7.6, t1 = 1 - (j + f) / 7.6;
          const a = A * calm * (0.82 + 0.18 * Math.sin(tClock * 6.5 - j * 1.25 + k * 2.1));
          const a0 = a * (0.28 + 0.66 * t0), a1 = a * (0.28 + 0.66 * t1);
          if (j < 3) pushQuad(px, py, x, y, lw * (5 + 3 * t0), a0 * 0.15, a1 * 0.15, col2, 0.5, 0.5, 0.2);
          pushQuad(px, py, x, y, lw * (0.8 + 1.9 * t0), a0, a1, col, 0.5, f < 1 || j === RIFT_NODES - 2 ? 1 : 0.5, 0.2);
          px = x; py = y;
        }
        const bx = rfX + rayC[k] * rimR[k * 2], by = rfY + rayS[k] * rimR[k * 2];
        for (let b = 0; b < RIFT_TWIGS; b++) {
          const t = k * RIFT_TWIGS + b, o = t * RIFT_TWIG_NODES, run = tip - twigFrom[t];
          for (let m = 0; m < RIFT_TWIG_NODES - 1 && run > m; m++) {
            const f = Math.min(1, run - m), i = o + m, ta = A * calm * (0.62 - 0.15 * m);
            pushQuad(
              bx + twigX[i], by + twigY[i], bx + lerp(twigX[i], twigX[i + 1], f), by + lerp(twigY[i], twigY[i + 1], f),
              lw * (1.25 - 0.22 * m), ta, ta * 0.85, col2, 0.5, f < 1 || m === RIFT_TWIG_NODES - 2 ? 1 : 0.5, 0.2
            );
          }
        }
        for (let w = 0; w < RIFT_WEBS; w++) {
          const j = w + 1, gate = clamp(tip - j);
          if (!webOn[k * RIFT_WEBS + w] || gate <= 0) continue;
          crackNode(k, j);
          const x = cnX, y = cnY;
          crackNode((k + 1) % RIFT_RAYS, j);
          const wa = A * calm * gate * (0.50 - 0.09 * w);
          pushQuad(x, y, cnX, cnY, lw * 0.9, wa, wa, col, 0, 1, 1);
        }
      }
    }
    // Jagged portal rim: a broken outer lip and a fine gilded line right on the opening
    const ra = A * smoothstep(0, 0.08, rfTear);
    if (ra < 0.01) return;
    for (let i = 0; i < RIM_N; i++) {
      const n = (i + 1) % RIM_N;
      const o0 = rimR[i] + teeth * rimTooth[i], o1 = rimR[n] + teeth * rimTooth[n];
      const s0 = rimR[i] + 0.006, s1 = rimR[n] + 0.006;
      pushQuad(rfX + rimC[i] * o0, rfY + rimS[i] * o0, rfX + rimC[n] * o1, rfY + rimS[n] * o1, lw * 1.9, ra * 0.88, ra * 0.88, riftInk[(i >> 2) % RIFT_HUES], 0.5, 0.5, 0.2);
      pushQuad(rfX + rimC[i] * s0, rfY + rimS[i] * s0, rfX + rimC[n] * s1, rfY + rimS[n] * s1, lw * 1.0, ra * 0.70, ra * 0.70, riftInk[1], 0.5, 0.5, 0.2);
    }
  }

  // Layer A: razor-sharp double shockwave with compass ticks and trailing diffraction arcs
  function drawShockwave(A, lw) {
    const R = rfShock;
    const a = A * smoothstep(0.01, 0.10, R) * (1 - smoothstep(1.9, 2.75, R)) * Math.exp(-R * 0.45);
    if (a < 0.01) return;
    frame(rfX, rfY, 1, 0);
    circ(0, 0, R, 64, lw * 2.0, a, riftInk[4]);
    circ(0, 0, R * 0.965, 64, lw * 0.95, a * 0.70, riftInk[7]);
    for (let i = 0; i < 36; i++) {
      const th = (i / 36) * TAU + rfSign * riftAge * 0.12, c = Math.cos(th), s = Math.sin(th);
      const r0 = R + 0.012, r1 = r0 + (i % 3 === 0 ? 0.060 : 0.028);
      seg(c * r0, s * r0, c * r1, s * r1, 0.95, a * 0.80, riftInk[i % 3 === 0 ? 1 : 4]);
    }
    for (let h = 0; h < 2; h++) {
      const spin = rfSign * riftAge * (h ? -0.9 : 0.5);
      for (let k = 0; k < 6; k++) circ(0, 0, R * (0.80 - 0.15 * h), 4, 0.9, (a * 0.50) / (h + 1), riftInk[(h * 6 + k * 2) % RIFT_HUES], spin + (k / 6) * TAU, 0.62);
    }
  }

  // Every part of a constellation turns at its own pace: planar parts spin in the picture plane,
  // solids turn around their vertical axis, both under a slowly nodding tilt
  const ringM = new Float32Array(RIFT_RINGS * 9);
  const ringAng = new Float32Array(RIFT_RINGS);
  function turnRings() {
    for (let g = 0; g < RIFT_RINGS; g++) {
      const planar = riftForm === 0 || riftForm === 2 || (riftForm === 3 && g === 0);
      const tilt = planar ? 0.18 + 0.30 * Math.sin(riftAge * 0.8 + riftSeed) : 0.44 + 0.16 * Math.sin(riftAge * 0.6 + riftSeed);
      const ang = rfSign * RING_SPIN[g] * riftAge * (planar ? 1 : 1.5);
      const c = Math.cos(ang), s = Math.sin(ang), ct = Math.cos(tilt), st = Math.sin(tilt);
      const o = g * 9;
      ringAng[g] = planar ? ang : 0;
      ringM[o] = c;
      if (planar) {
        ringM[o + 1] = -s; ringM[o + 2] = 0;
        ringM[o + 3] = s * ct; ringM[o + 4] = c * ct; ringM[o + 5] = -st;
        ringM[o + 6] = s * st; ringM[o + 7] = c * st; ringM[o + 8] = ct;
      } else {
        ringM[o + 1] = 0; ringM[o + 2] = s;
        ringM[o + 3] = s * st; ringM[o + 4] = ct; ringM[o + 5] = -c * st;
        ringM[o + 6] = -s * ct; ringM[o + 7] = st; ringM[o + 8] = c * ct;
      }
    }
  }

  let flOut = 0, flC = 1, flS = 0, flCarry = 0, flLock = 0, flScale = 1, flAge = 0;
  function setFlight(age) {
    flAge = age;
    flOut = 1 - Math.exp(-age * 3.6);
    const swirl = rfSign * (1.25 * flOut + 0.12 * age);
    flC = Math.cos(swirl); flS = Math.sin(swirl);
    flCarry = Math.exp(-age * 8);
    flLock = clamp((age - 0.48) / 0.87);
    flScale = 0.86 * (1 + 0.06 * rfCharge + 0.028 * Math.sin(age * 2.1) + 0.05 * vBass) * (1 + 0.80 * smoothstep(2.4, RIFT_LIFE, age));
  }
  // Where shard i is at the age given to setFlight: a 4D spiral out of the tear that bends along
  // an arc into its place in the formation
  let outX = 0, outY = 0, outZ = 0, outM = 0;
  function shardAt(i) {
    const go = 0.06 + flOut * (1 + 0.16 * Math.sin(shPhase[i] * TAU + flAge * 3.1));
    const ex = rfX + (shVX[i] * flC - shVY[i] * flS) * go;
    const ey = rfY + (shVX[i] * flS + shVY[i] * flC) * go;
    const m = smoothstep(0, 1, clamp(flLock * 1.4 - 0.4 * shPhase[i]));
    outX = ex; outY = ey; outZ = 0; outM = m;
    if (m > 0) {
      const o = shRing[i] * 9, x = shTX[i], y = shTY[i], z = shTZ[i];
      const rz = ringM[o + 6] * x + ringM[o + 7] * y + ringM[o + 8] * z;
      const p = flScale / (1 - 0.24 * rz);
      const dx = rfX + (ringM[o] * x + ringM[o + 1] * y + ringM[o + 2] * z) * p - ex;
      const dy = rfY + (ringM[o + 3] * x + ringM[o + 4] * y + ringM[o + 5] * z) * p - ey;
      const bow = m < 1 ? rfSign * (i & 1 ? 0.36 : 0.20) * Math.sin(PI * m) : 0;
      outX += dx * m - dy * bow;
      outY += dy * m + dx * bow;
      outZ = rz * m;
    }
    outX += shCX[i] * flCarry;
    outY += shCY[i] * flCarry;
  }

  // Layer B: eruption, self-rearrangement and dissolve of the 160 shards and their web
  function drawConstellation(A, lw) {
    turnRings();
    const flying = 1 - smoothstep(1.15, 1.55, riftAge);
    if (flying > 0) {
      setFlight(Math.max(0, riftAge - 0.055));
      for (let i = 0; i < RIFT_SHARDS; i++) { shardAt(i); shPX[i] = outX; shPY[i] = outY; }
    }
    setFlight(riftAge);
    const born = smoothstep(0, 0.07, riftAge);
    for (let i = 0; i < RIFT_SHARDS; i++) {
      shardAt(i);
      shSX[i] = outX; shSY[i] = outY; shLock[i] = outM;
      const gone = smoothstep(0, 1, clamp((riftAge - 2.85 - 0.65 * shPhase[i]) / 1.05));
      shVis[i] = lerp(shVis0[i], 1, born) * (1 - gone) * (0.78 + 0.22 * clamp(outZ, -1, 1));
    }

    // Spider-silk struts grow from shard to shard as soon as both ends come to rest
    if (flLock > 0.02) {
      for (let l = 0; l < linkN; l++) {
        const a = linkA[l], b = linkB[l];
        const grow = smoothstep(0, 1, clamp(flLock * 1.7 - 0.7 * frac(l * GOLD)));
        const lock = Math.min(shLock[a], shLock[b]);
        let la = A * lock * lock * Math.min(shVis[a], shVis[b]) * 0.50;
        if (grow < 0.02 || la < 0.006) continue;
        const dx = shSX[b] - shSX[a], dy = shSY[b] - shSY[a];
        if (dx * dx + dy * dy > 0.25) la *= 0.62; // the long star chords stay in the background
        const run = riftAge * 4.2 - l * 0.35;
        pushQuad(
          shSX[a], shSY[a], shSX[a] + dx * grow, shSY[a] + dy * grow, lw * 0.85,
          la * (0.66 + 0.34 * Math.sin(run)), la * (0.66 + 0.34 * Math.sin(run - 0.9)), riftInk[(l + riftForm) % RIFT_HUES], 0, 1, 1
        );
      }
      // Harmonic partners: threads flicker on between shards that glide past each other
      const gate = A * 0.42 * smoothstep(0.45, 1, flLock);
      const reach = 0.105;
      let n = 0;
      for (let i = 0; i < RIFT_SHARDS && n < RIFT_PARTNERS && gate > 0.01; i++) {
        for (let j = i + 1; j < RIFT_SHARDS && n < RIFT_PARTNERS; j++) {
          const dx = shSX[i] - shSX[j], dy = shSY[i] - shSY[j], d2 = dx * dx + dy * dy;
          if (d2 >= reach * reach || d2 < 0.0004) continue;
          const prox = 1 - Math.sqrt(d2) / reach;
          const pa = gate * prox * prox * Math.min(shVis[i], shVis[j]);
          if (pa > 0.01) { pushQuad(shSX[i], shSY[i], shSX[j], shSY[j], 0.76, pa, pa, riftInk[(i + j) % RIFT_HUES], 0, 1, 1); n++; }
        }
      }
    }

    const tumble = Math.exp(-riftAge * 2.4);
    for (let i = 0; i < RIFT_SHARDS; i++) {
      const a = A * shVis[i];
      if (a < 0.01) continue;
      const x = shSX[i], y = shSY[i], g = shRing[i];
      const col = riftInk[(i * 7 + g * 3) % RIFT_HUES];
      if (flying > 0) {
        const dx = x - shPX[i], dy = y - shPY[i], len = Math.sqrt(dx * dx + dy * dy);
        if (len > 0.006) pushQuad(shPX[i], shPY[i], x, y, lw * 0.9, 0, a * flying * clamp(len * 9) * 0.75, col, 0.5, 0.5, 0.2);
      }
      frame(x, y, shSize[i] * (1.9 - 0.8 * shLock[i]), shRot[i] + ringAng[g] + shRotV[i] * tumble);
      switch (shKind[i]) {
        case 0: // crisp triangle
          mv(1.1, 0); ln(-0.55, 0.95, lw * 1.05, a, col); ln(-0.55, -0.95, lw * 1.05, a, col); ln(1.1, 0, lw * 1.05, a, col);
          break;
        case 1: // diamond
          mv(1.3, 0); ln(0, 0.65, lw * 1.05, a, col); ln(-1.3, 0, lw * 1.05, a, col); ln(0, -0.65, lw * 1.05, a, col); ln(1.3, 0, lw * 1.05, a, col);
          break;
        case 2: // filigree needle with a cross-guard
          seg(-1.9, 0, 1.9, 0, lw * 1.15, a, col);
          seg(-0.2, -0.45, -0.2, 0.45, lw * 0.85, a * 0.8, col);
          break;
        case 3: // micro-hexagon
          poly(0, 0, 0.9, 6, 0, lw, a, col);
          break;
        default: // calligraphic dash
          mv(-1.5, -0.25); ln(-0.45, 0.28, lw * 0.9, a * 0.8, col); ln(0.45, -0.10, lw * 1.5, a, col); ln(1.5, 0.30, lw * 0.8, a * 0.8, col);
      }
    }
  }

  // ===========================================================================
  // Frame
  // ===========================================================================

  function render(state, target, dt = 0.016) {
    if (destroyed || !program || !target) return false;
    const goalIntensity = clamp(num(state.musicMix, 0)) * clamp(num(state.ensembleGain, 1), 0, 1.6);
    const dts = clamp(num(dt, 0.016), 0, 0.05);
    const width = Math.max(1, target.width);
    curH = Math.max(1, target.height);
    asp = width / curH;
    invAspect = 1 / asp;
    pxToNdcY = 2 / curH;

    // The music and the rift each decide for themselves whether they are on stage
    const riftLive = trackRift(state, dts);
    let musical = intensitySmooth >= 0.004 || goalIntensity >= 0.004;
    if (musical) {
      intensitySmooth += (goalIntensity - intensitySmooth) * (1 - Math.exp(-dts * 4.5));
      if (intensitySmooth < 0.004 && goalIntensity < 0.004) { quietMusic(); musical = false; }
    }
    if (!musical && !riftLive) {
      if (riftLit) reset(); // the rift has healed in silence: leave nothing behind
      return false;
    }
    riftLit = riftLive;

    // Continuous dark-HDR <-> archival-ink palette resolution across A, B, morph & Chorus
    const paperWeight = computePaperAndPalettes(state);

    // Read live separated 6-instrument stems from brain state
    const iA = state.instA; // [kick, bassline, snare, melody]
    const iB = state.instB; // [hihat, chords, melodyPitch, polyphony]
    const iP = state.instPhase; // [bassPhase, melPhase, chordPhase, hatPhase]
    const kick = iA ? clamp(num(iA[0], 0)) : 0;
    vBass = iA ? clamp(num(iA[1], 0)) : 0;
    const snare = iA ? clamp(num(iA[2], 0)) : 0;
    vMel = iA ? clamp(num(iA[3], 0)) : 0;
    const hihat = iB ? clamp(num(iB[0], 0)) : 0;
    vChord = iB ? clamp(num(iB[1], 0)) : 0;
    vPitch = iB ? clamp(num(iB[2], 0.45)) : 0.45;
    vPoly = iB ? clamp(num(iB[3], 0.3)) : 0.3;
    vVel = clamp(num(state.melodyVel, 0), -1, 1);
    const chordPulse = num(state.chordPulse, 0);
    const hihatPulse = num(state.hihatPulse, 0);
    const harmAngle = num(state.harmonicAngle, 0);
    if (!harmPrimed) { harmU = harmAngle; harmPrimed = true; }
    else { const d = harmAngle - harmPrev; harmU += d - TAU * Math.round(d / TAU); }
    harmPrev = harmAngle;

    // Hover state in aspect-normalized coordinates (strictly 0 when uPointer.z <= 0)
    const ptr = state.pointer;
    const pvel = state.pointerVel;
    if (ptr && ptr[2] > 0.001) {
      ptrActive = smoothstep(0.0, 0.08, ptr[2]);
      ptrX = (ptr[0] * 2 - 1) * asp;
      ptrY = ptr[1] * 2 - 1;
      ptrEnergy = clamp(num(ptr[3], 0), 0, 1.5);
      ptrVx = pvel ? clamp(num(pvel[0], 0), -4, 4) : 0;
      ptrVy = pvel ? clamp(num(pvel[1], 0), -4, 4) : 0;
    } else {
      ptrActive = 0;
    }

    // Advance monotone voice clocks smoothly
    tClock += dts;
    bassPhase = iP ? num(iP[0], bassPhase) : bassPhase + dts * (0.45 + 1.35 * vBass);
    melPhase = iP ? num(iP[1], melPhase) : melPhase + dts * (0.65 + 1.95 * vMel);
    chordPhase = iP ? num(iP[2], chordPhase) : chordPhase + dts * (0.28 + 0.95 * vChord);
    hatPhase = iP ? num(iP[3], hatPhase) : hatPhase + dts * (0.95 + 2.85 * hihat);

    // Engrave the sung pitch into the contour history at a fixed 40 Hz
    pitchSmooth += (vPitch - 0.5 - pitchSmooth) * (1 - Math.exp(-dts * 14));
    histAcc += dts;
    while (histAcc >= HSTEP) {
      histAcc -= HSTEP;
      histHead = (histHead + 1) & (HN - 1);
      histPitch[histHead] = pitchSmooth;
    }

    const morph = clamp(num(state.morph, 0));
    const singing = trackWorlds(state, morph, dts);

    // Spawn triggers from distinct musical instruments
    if (musical) {
      if (kick > 0.42 && prevKick <= 0.42 && kickWaveAge > 0.45) kickWaveAge = 0;
      kickWaveAge = Math.min(8, kickWaveAge + dts * (0.85 + 0.45 * kick));
      prevKick = kick;

      if ((snare > 0.36 && snare - prevSnare > 0.07) || (snare > 0.62 && rng() < dts * 3.5)) {
        const tS = voiceSnare;
        const useB = tS.m > 0.15 && tS.m < 0.85 ? rng() < tS.m : tS.m >= 0.5;
        spawnDarts(useB ? tS.b : tS.a, useB ? tS.vb : tS.va, snare);
      }
      prevSnare = snare;

      figSpawnCd -= dts;
      let liveFigs = 0;
      for (let i = 0; i < FIG_COUNT; i++) if (figures[i].active) liveFigs++;
      pickNative(state, morph, singing, figSerial);
      const targetFigs = Math.max(2, Math.min(FIG_COUNT, Math.round((2.5 + 6.5 * clamp(vChord * 0.60 + vPoly * 0.55)) * WORLD_PROFILES[pickWorld].fDen)));
      if (figSpawnCd <= 0 && ((chordPulse > 0.42 && prevChord <= 0.42)
        || ((liveFigs < targetFigs || figFresh > 0) && (vChord > 0.10 || vPoly > 0.14)))) {
        spawnFigure(pickWorld, pickEdition, num(state.dominantPitch, 0), Math.max(vChord, clamp(chordPulse)), figFresh > 0);
        if (figFresh > 0) figFresh--;
        figSpawnCd = lerp(1.15, 0.36, vPoly);
      }
      prevChord = chordPulse;
    }
    if (riftLive && riftBorn) burstFigures(state, morph, singing);

    const masterAlpha = musical ? intensitySmooth * lerp(0.90, 0.84, paperWeight) : 0;
    const chaosHarm = 0.52 + 0.78 * vPoly;
    const riftAlpha = riftLive ? Math.min(1, riftVisual) * lerp(0.92, 0.86, paperWeight) : 0;
    vertCount = 0;

    // While a rift is open its fixed share of the buffer stays free, and it bends every line below
    vertCap = riftLive ? MAX_VERTS - RIFT_RESERVE : MAX_VERTS;
    bendOn = riftLive && riftVisual > 0.001;

    // Back to front: kick anchor, bass architecture, chord figures, melody, snare, air
    if (musical) {
      drawKick(voiceBass, kick, masterAlpha);
      drawBass(voiceBass, masterAlpha * (0.16 + 0.66 * vBass) * (0.78 + 0.22 * chaosHarm));
    }
    for (let i = 0; i < FIG_TOTAL; i++) {
      const f = figures[i];
      if (!f.active) continue;
      if (f.rift) {
        // Lives on rift time and rift light, so it also erupts at full strength in silence
        f.age += riftStep;
        if (!riftLive || f.age >= f.life) { f.active = false; continue; }
        moveFigure(f, riftStep);
        drawFigure(f, riftAlpha / (0.42 + 0.58 * vChord));
        continue;
      }
      // Figures from a world that has left the stage bow out quickly but never vanish at once
      f.age += dts * (isNative(state, morph, singing, f.world) ? 1 : 2.6);
      if (f.age >= f.life) { f.active = false; continue; }
      moveFigure(f, dts);
      drawFigure(f, masterAlpha * (0.68 + 0.42 * chaosHarm));
    }
    if (musical) {
      drawMelody(voiceMel, masterAlpha * (0.24 + 0.76 * vMel));
      drawDarts(dts, masterAlpha);
      const hatVis = clamp(hihat * 0.85 + hihatPulse * 0.55);
      drawAir(voiceHat, dts, masterAlpha * (0.10 + 0.72 * hatVis), hatVis, hihatPulse);
    }

    // The rift itself lies on top and is never bent by its own vortex
    bendOn = false;
    vertCap = MAX_VERTS;
    if (riftLive) {
      const lw = 1 + 0.5 * clamp(riftVisual - 1, 0, 0.5);
      mixRiftInk(paperWeight);
      drawFractures(riftAlpha, lw);
      drawShockwave(riftAlpha, lw);
      drawConstellation(riftAlpha, lw);
    }

    if (vertCount === 0) return false;

    // Upload active quads & draw directly into HDR scene FBO (targets[2]) with zero per-frame GL queries/allocs!
    try {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.viewport(0, 0, target.width, target.height);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE); // quads wind both ways
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.STENCIL_TEST);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts, 0, vertCount * FLOATS_PER_VERT);

      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      if (paperWeight < 0.05) {
        // Pure dark cosmic scene: luminous crossing filaments add light like real silk/optical glass
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      } else {
        // Paper / daylight / hybrid scene: crisp archival ink alpha-blend
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
      gl.drawArrays(gl.TRIANGLES, 0, vertCount);
    } finally {
      gl.disable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      gl.useProgram(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    }
    return true;
  }

  // Settle the musical voices only; an open rift plays on undisturbed
  function quietMusic() {
    for (let i = 0; i < FIG_COUNT; i++) figures[i].active = false;
    for (let i = 0; i < DART_COUNT; i++) darts[i].active = false;
    for (let i = 0; i < voices.length; i++) { voices[i].lastA = -1; voices[i].jump = 1; voices[i].prevM = 0; }
    airSpark.fill(0);
    histPitch.fill(0);
    histAcc = 0;
    pitchSmooth = 0;
    harmPrimed = false;
    lastWorldId = -1;
    figFresh = 0;
    figSpawnCd = 0;
    prevKick = prevSnare = prevChord = 0;
    kickWaveAge = 4.0;
    intensitySmooth = 0;
  }

  function reset() {
    quietMusic();
    for (let i = FIG_COUNT; i < FIG_TOTAL; i++) figures[i].active = false;
    riftVisual = 0;
    riftAge = 9;
    riftLit = false;
    bendOn = false;
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (vbo) gl.deleteBuffer(vbo);
    if (vao) gl.deleteVertexArray(vao);
    if (program) gl.deleteProgram(program);
    vbo = vao = program = null;
  }

  return { render, reset, destroy };
}
