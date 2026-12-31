// ekatva-brain.js
// Ekatva 3.0 · Autonomous Neural-Algorithmic Director for Yantra Nalicht.
//
// Composes all 24 living worlds (7 Sacred 4D Manifolds + 17 X-Visions with 10 curated
// artistic variations each = 170 editions) and orchestrates seamless Deep Neural Warps,
// creative gallery transitions, and living two-world Neural Fuse symbiosis.
//
// Pure logic (no DOM, no WebGL) so it can be simulated headless in Node.

import { createChorusState, updateDNA, projectView, distance } from './worlds/chorus-dna.js';
import { createPaniniGrammar } from './panini-grammar.js';
import { createSandhiField, vakStageName } from './sandhi-field.js';
import {
  EKATVA_WORLDS, SACRED_WORLDS, X_WORLDS, WARP_MODES, KINDRED_PAIRS,
  getWorld, resolveWorld, resolveWarpMode, getVariation, getRecommendedWarp,
  getKindredPartners, findKindredPair,
} from './worlds/registry.js';
export const ORIGINAL_WORLDS = Object.freeze(EKATVA_WORLDS.filter((w) => w.group === 'original'));

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const cosEase = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));

function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// =========================================================================
// 1. CURATED HIGH-CONTRAST CHROMATIC ATMOSPHERES
// =========================================================================
export const EKATVA_PALETTES = Object.freeze([
  {
    id: 'obsidian-gold', name: 'Obsidian Gold',
    void: [0.006, 0.008, 0.016], primary: [0.94, 0.66, 0.24],
    secondary: [0.16, 0.34, 0.72], accent: [1.0, 0.88, 0.62],
  },
  {
    id: 'jalaseema', name: 'Jalaseema',
    void: [0.005, 0.009, 0.022], primary: [0.92, 0.50, 0.16],
    secondary: [0.12, 0.54, 0.98], accent: [0.65, 0.90, 1.0],
  },
  {
    id: 'devi-crimson', name: 'Devi Crimson',
    void: [0.014, 0.005, 0.008], primary: [0.98, 0.14, 0.12],
    secondary: [0.96, 0.68, 0.14], accent: [1.0, 0.45, 0.52],
  },
  {
    id: 'dichroic-prism', name: 'Dichroic Prism',
    void: [0.005, 0.007, 0.015], primary: [0.18, 0.88, 0.96],
    secondary: [0.84, 0.26, 0.96], accent: [0.98, 0.82, 0.30],
  },
  {
    id: 'nocturnal-flora', name: 'Nocturnal Flora',
    void: [0.004, 0.010, 0.010], primary: [0.94, 0.34, 0.68],
    secondary: [0.16, 0.82, 0.58], accent: [0.96, 0.92, 0.80],
  },
  {
    id: 'rothko-ochre', name: 'Rothko Ochre',
    void: [0.016, 0.008, 0.006], primary: [0.96, 0.52, 0.12],
    secondary: [0.14, 0.22, 0.86], accent: [0.98, 0.86, 0.68],
  },
  {
    id: 'abyssal-cyan', name: 'Abyssal Cyan',
    void: [0.004, 0.010, 0.018], primary: [0.08, 0.86, 0.82],
    secondary: [0.22, 0.42, 0.92], accent: [0.86, 0.96, 1.0],
  },
].map((p) => Object.freeze(p)));

export const EKATVA_PALETTE_IDS = Object.freeze(EKATVA_PALETTES.map((p) => p.id));
const PALETTE_BY_ID = new Map(EKATVA_PALETTES.map((p) => [p.id, p]));

export function resolvePalette(value) {
  if (value == null) return null;
  const key = String(value).trim().toLowerCase();
  if (key === 'auto') return 'auto';
  if (PALETTE_BY_ID.has(key)) return key;
  const idx = Number(key);
  if (key !== '' && Number.isInteger(idx) && idx >= 0 && idx < EKATVA_PALETTES.length) return EKATVA_PALETTES[idx].id;
  return null;
}

// =========================================================================
// 2. ALL 24 WORLDS + EXTENSIBLE TRANSITION MODES
// =========================================================================
export const EKATVA_ANATOMIES = EKATVA_WORLDS;
export { SACRED_WORLDS, X_WORLDS, WARP_MODES, getWorld, getVariation };

const FAMILY_COUNT = EKATVA_WORLDS.length;

let activeWarpModes = [...WARP_MODES];
export function registerExtraWarpModes(extraModes) {
  if (!Array.isArray(extraModes)) return activeWarpModes;
  activeWarpModes = [
    ...WARP_MODES,
    ...extraModes.map((m, i) => Object.freeze({ ...m, index: WARP_MODES.length + i })),
  ];
  return activeWarpModes;
}
export function getWarpModes() { return activeWarpModes; }

export function resolveFamily(value) {
  return resolveWorld(value);
}

export function resolveWarp(value) {
  return resolveWarpMode(value, activeWarpModes);
}

// =========================================================================
// 3. THE EIGHT K-COUPLINGS (k0[0..3] then k1[0..3]) AND THEIR PANINI SOURCES
// =========================================================================
export const EKATVA_COUPLINGS = Object.freeze([
  { slot: 0, id: 'foldToThickness', label: 'Fold shapes Thickness' },
  { slot: 1, id: 'trapToOptics',    label: 'Orbit Trap bends Optics' },
  { slot: 2, id: 'flowToSymmetry',  label: 'Flow turns Symmetry' },
  { slot: 3, id: 'seamToEmission',  label: 'Seam ignites Emission' },
  { slot: 4, id: 'curvatureToFilm', label: 'Curvature tints Film' },
  { slot: 5, id: 'dipoleToFold',    label: 'Dipole drives Fold' },
  { slot: 6, id: 'bassToPressure',  label: 'Bass becomes Pressure' },
  { slot: 7, id: 'harmonicToOrder', label: 'Harmony sets Order' },
].map((c) => Object.freeze(c)));

const SANDHI_SLOT = [7, 1, 2, 4];
const PRATYAYA_SLOT = [4, 7, 0, 1, 5, 3];
const DHATU_SLOT = [6, 7, 3, 2, 0, 1, 4, 5];
const RULE_SLOT = {
  '1.1.60': { slot: 0, weight: 0.9, sign: -1 },
  '1.4.2': { slot: 3, weight: 1.0, sign: 1 },
  '6.1.101': { slot: 5, weight: 0.7, sign: 1 },
  '6.1.77': { slot: 2, weight: 0.4, sign: 0 },
  '6.1.88': { slot: 1, weight: 0.4, sign: 0 },
  '8.3.34': { slot: 4, weight: 0.4, sign: 0 },
  '6.1.87': { slot: 7, weight: 0.4, sign: 0 },
  '1.4.54': { slot: 2, weight: 0.15, sign: 0 },
};

const STRONG_K = 0.45;
const WEAK_K = 0.04;

// =========================================================================
// 4. SANCTUARY SCENES (fixed, serene, outside the scene history)
// =========================================================================
export const EKATVA_SANCTUARIES = Object.freeze({
  dhyanalinga: Object.freeze({
    id: 'dhyanalinga', family: 1, paletteId: 'jalaseema',
    title: 'Dhyanalinga · Sacred Energybody',
    sutraLine: 'Om Namah Shivaya · Sri Dhyanalingaya Namah',
    macro: [0.46, 0.16, 0.42, 0.56], symOrder: 7, lopaCut: 0.42,
    k: [0, 0, 0, 0.58, 0, 0, 0, 0.70],
    cam: { yawRate: 0.022, pitch: 0.10, zoomMul: 1.0, xwRate: 0.012, ywRate: 0.008, zwRate: 0.006, fov: 1.0 },
  }),
  'linga-bhairavi': Object.freeze({
    id: 'linga-bhairavi', family: 1, paletteId: 'devi-crimson',
    title: 'Linga Bhairavi · Devi Fire',
    sutraLine: 'Om Shrim Linga Bhairavyai Namah · Jaya Bhairavi Devi',
    macro: [0.58, 0.52, 0.60, 0.72], symOrder: 3, lopaCut: 0.20,
    k: [0, 0, 0, 0.90, 0, 0.60, 0.52, 0],
    cam: { yawRate: 0.040, pitch: 0.06, zoomMul: 0.96, xwRate: 0.026, ywRate: 0.018, zwRate: 0.012, fov: 1.04 },
  }),
});

// =========================================================================
// 5. THE BRAIN
// =========================================================================
const MAX_HISTORY = 24;
const PREWARM_LEAD = 6.5;
const MORPH_AUTO = 7.2;
const MORPH_VAR = 4.4;
const MORPH_USER = 5.2;
const MORPH_DROP = 4.6;
const MAX_AWAIT = 6.0;
const HURRY = 2.6;
const MACRO_NAMES = ['density', 'flow', 'resonance', 'light'];

export const EKATVA_DEFAULT_ZOOM = 2.65;
export const EKATVA_ZOOM_MIN = 1.05;
export const EKATVA_ZOOM_MAX = 4.8;
export const EKATVA_PITCH_LIMIT = 1.42;
const DEFAULT_ZOOM = EKATVA_DEFAULT_ZOOM;
const CAM_ZOOM_FAR = 5.2;
const ZOOM_EASE_SPAN = 0.85;

const CALM_ORBIT = 0.15;
const CALM_HOLD = 0.34;
const CALM_MORPH = 1.6;
const LATENT_TAU = [0.35, 0.6, 1.1, 2.0, 3.5, 6.0, 10.0, 16.0];

function copyVarData(worldIdx, varIdx, out0, out1, outColors) {
  const v = getVariation(worldIdx, varIdx);
  if (!v) {
    out0.fill(0);
    out1.fill(0);
    return;
  }
  const p = v.params || [];
  for (let i = 0; i < 4; i++) {
    out0[i] = num(p[i], 0);
    out1[i] = num(p[i + 4], 0);
  }
  const c = v.colors;
  if (c) {
    for (let i = 0; i < 3; i++) {
      outColors.void[i] = num(c.void?.[i], 0.005);
      outColors.primary[i] = num(c.primary?.[i], 0.8);
      outColors.secondary[i] = num(c.secondary?.[i], 0.4);
      outColors.accent[i] = num(c.accent?.[i], 1.0);
    }
  }
}

export function createEkatvaBrain(options = {}) {
  const baseSeed = (num(options.seed, 108432) >>> 0) || 108432;
  const isReadyFn = typeof options.isReady === 'function' ? options.isReady : null;
  const onPrewarm = typeof options.onPrewarm === 'function' ? options.onPrewarm : null;
  const onChapter = typeof options.onChapter === 'function' ? options.onChapter : null;
  const onSettle = typeof options.onSettle === 'function' ? options.onSettle : null;
  const onPlayed = typeof options.onPlayed === 'function' ? options.onPlayed : null;

  const rng = mulberry32(baseSeed);
  const grammar = createPaniniGrammar(((baseSeed ^ 0x9e3779b9) >>> 0) || 108432);
  const sandhi = createSandhiField();

  // ---- persistent play counts across all curated editions (pure in-memory; app persists) ----
  const editionOffsets = new Int32Array(FAMILY_COUNT);
  let totalEditions = 0;
  for (let i = 0; i < FAMILY_COUNT; i++) {
    editionOffsets[i] = totalEditions;
    const vc = EKATVA_WORLDS[i].variations?.length || 0;
    totalEditions += vc > 0 ? vc : 1;
  }
  const plays = new Uint16Array(totalEditions);
  let seenEditions = 0;
  if (options.plays && options.plays.length > 0) {
    const nCopy = Math.min(options.plays.length, totalEditions);
    for (let i = 0; i < nCopy; i++) {
      const v = Number(options.plays[i]);
      if (Number.isFinite(v) && v > 0) {
        plays[i] = Math.min(65535, Math.floor(v));
        seenEditions++;
      }
    }
  }
  function editionSlot(worldIdx, varIdx) {
    const vc = EKATVA_WORLDS[worldIdx]?.variations?.length || 0;
    const vi = vc > 0 ? clamp(varIdx | 0, 0, vc - 1) : 0;
    return editionOffsets[worldIdx] + vi;
  }
  function markPlayed(ch) {
    if (!ch || ch.sanctuary) return;
    const slot = editionSlot(ch.family, ch.varIndex || 0);
    if (plays[slot] === 0) seenEditions++;
    if (plays[slot] < 65535) plays[slot]++;
    if (onPlayed) {
      try { onPlayed(ch.family, ch.varIndex || 0, plays, seenEditions, totalEditions); } catch { /* UI */ }
    }
  }
  function worldMinPlays(worldIdx) {
    const vc = EKATVA_WORLDS[worldIdx]?.variations?.length || 1;
    const off = editionOffsets[worldIdx];
    let lo = plays[off];
    for (let i = 1; i < vc; i++) if (plays[off + i] < lo) lo = plays[off + i];
    return lo;
  }
  function pickLeastPlayedEdition(worldIdx, crng, avoidVar = -1) {
    const vc = EKATVA_WORLDS[worldIdx]?.variations?.length || 0;
    if (vc <= 1) return 0;
    const off = editionOffsets[worldIdx];
    let minVal = Infinity;
    for (let i = 0; i < vc; i++) {
      if (i === avoidVar) continue;
      if (plays[off + i] < minVal) minVal = plays[off + i];
    }
    const cands = [];
    for (let i = 0; i < vc; i++) {
      if (i !== avoidVar && plays[off + i] === minVal) cands.push(i);
    }
    if (!cands.length) return (avoidVar + 1) % vc;
    return cands[Math.floor(crng() * cands.length)] ?? cands[0];
  }

  // ---- user overrides -------------------------------------------------
  let universe = 'auto';          // 'auto' | 'sacred' | 'x' | 'original' | 0..FAMILY_COUNT-1
  let paletteOverride = 'auto';   // 'auto' | palette id
  let variationPin = 'auto';      // 'auto' | 0..9
  let warpPin = 'auto';           // 'auto' | 0..N-1
  let fuseMode = false;           // living breathing symbiosis between World A and World B
  let savedFuseState = null;      // preserved across Sanctuary visits, restored only after clean exit
  let locked = false;
  let reducedMotion = !!options.reducedMotion;
  const userMacro = { density: 0.5, flow: 0.5, resonance: 0.5, light: 0.5 };
  const userSmooth = { density: 0.5, flow: 0.5, resonance: 0.5, light: 0.5 };

  // ---- latent attractor ------------------------------------------------
  const z = new Float32Array(8);
  const zNext = new Float32Array(8);
  const W0 = new Float32Array(64);
  const Wc = new Float32Array(64);
  const U = new Float32Array(96);
  const bias = new Float32Array(8);
  const biasTarget = new Float32Array(8);
  const oscW = new Float32Array(8);
  const oscP = new Float32Array(8);
  const feat = new Float32Array(12);
  const live = new Float32Array(4);
  const pulseLive = new Float32Array(4);
  // 6-instrument separated polyphonic state + 4 strictly monotone integrated voice phases
  const instLiveA = new Float32Array(4); // [kick, bassline, snare, melody]
  const instLiveB = new Float32Array([0, 0, 0.45, 0]); // [hihat, chords, melodyPitch, polyphony]
  const instPhase = new Float32Array(4); // [bassPhase, melPhase, chordPhase, hatPhase]
  let harmAngleLive = 0;
  let melVelLive = 0;
  let chordPulseLive = 0;
  let hihatPulseLive = 0;
  let dominantPitchLive = 0;
  let ensembleGain = options.ensembleGain != null ? clamp(num(options.ensembleGain, 1.0), 0, 1.6) : 1.0;

  (function initLatent() {
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) W0[i * 8 + j] = (rng() - 0.5) * 0.8;
      W0[i * 8 + i] += 0.45;
      oscW[i] = (0.6 + rng() * 0.9) / Math.max(LATENT_TAU[i], 2.2);
      oscP[i] = rng() * Math.PI * 2;
      z[i] = (rng() - 0.5) * 0.8;
    }
    for (let p = 0; p < 4; p++) {
      W0[(2 * p) * 8 + (2 * p + 1)] += 1.0;
      W0[(2 * p + 1) * 8 + (2 * p)] -= 1.0;
    }
    for (let i = 0; i < 8; i++) {
      for (let k = 0; k < 12; k++) U[i * 12 + k] = rng() < 0.42 ? (rng() - 0.5) * 1.6 : 0;
    }
    U[0 * 12 + 10] += 1.4; U[0 * 12 + 0] += 0.8;
    U[1 * 12 + 6] += 1.2; U[1 * 12 + 4] += 0.6;
    U[2 * 12 + 7] += 1.0; U[3 * 12 + 8] += 1.1;
    U[4 * 12 + 11] += 1.3; U[5 * 12 + 3] += 0.7;
  })();

  // ---- chapters, bags, variation cursor, machine -----------------------
  const history = [];
  let cursor = 0;
  let cur = null;
  let target = null;
  let next = null;
  let sanctuary = null;
  let phase = 'hold';    // 'hold' | 'await' | 'morph' | 'fuse'
  let holdT = 0;
  let awaitT = 0;
  let rePrewarmT = 0;
  let morphP = 0;
  let morphDur = MORPH_AUTO;
  let fusePhase = 0;
  let fuseCenter = 0.5;
  let userNav = false;
  let dropNav = false;
  let varNav = false;
  let chapterCount = 0;
  let transitionSerial = 0;
  let activeTransitionKey = '';
  let activeWarpMode = 0;
  let chapterAge = 0;
  let varStepsThisVisit = 0;
  let autoMorphCount = 0;
  let warpBag = [];

  // Equal-play round bag across ALL worlds (each world appears once per round, Sacred spaced evenly
  // with one authentic Sacred -> Sacred native 4D pair per round) plus per-group bags when filtered.
  let roundBag = [];
  let sacredBag = SACRED_WORLDS.map((w) => w.index);
  let xBag = X_WORLDS.map((w) => w.index);
  let origBag = ORIGINAL_WORLDS.map((w) => w.index);
  const worldLastVar = new Int8Array(FAMILY_COUNT).fill(-1);
  const paletteLastUsed = new Map();
  let lastStrongSlots = [];
  let yawSign = rng() < 0.5 ? -1 : 1;
  let cachedChords = null;

  // ---- living signals ---------------------------------------------------
  let time = 0;
  let vak = 0.68;
  let prana = 0.5;
  let musicMix = 0;
  let paletteMix = 0;
  let lastMusic = null;
  let heart = 0, lensBreath = 0;
  let sutraPhase = 0;
  let yawAuto = 0, xwAuto = 0, ywAuto = 0, zwAuto = 0;
  const macroOut = { density: 0.5, flow: 0.45, resonance: 0.5, light: 0.6 };
  const macroGoal = new Float32Array(4);
  let coloursPrimed = false;

  const chorus = createChorusState(options.maxChorusSlots ?? 4);
  const chorusEditions = new Array(FAMILY_COUNT);
  const chorusPalettes = new Array(FAMILY_COUNT);
  const chorusFallback = { void: null, primary: null, secondary: null, accent: null };
  let macroBlend = 1;
  function projectChorusMacro(name, offset, previous) {
    const goal = userBias(clamp(macroGoal[MACRO_NAMES.indexOf(name)] + offset), userSmooth[name]);
    return previous[name] = lerp(previous[name] ?? state[name], goal, macroBlend);
  }
  let resumeChorus = false, chordCursor = 0, chorusInitialized = false;
  const state = {
    chorus,
    time: 0,
    familyA: 0,
    familyB: 0,
    variationA: 0,
    variationB: 0,
    var0A: new Float32Array(4),
    var1A: new Float32Array(4),
    var0B: new Float32Array(4),
    var1B: new Float32Array(4),
    varColorsA: {
      void: new Float32Array(3), primary: new Float32Array(3),
      secondary: new Float32Array(3), accent: new Float32Array(3),
    },
    varColorsB: {
      void: new Float32Array(3), primary: new Float32Array(3),
      secondary: new Float32Array(3), accent: new Float32Array(3),
    },
    morph: 0,
    warpMode: 0,
    warpPinned: false,
    fuseMode: false,
    transitionKey: '',
    paletteMix: 0,
    cam: new Float32Array([0, 0.12, DEFAULT_ZOOM, 0]),
    yawUser: 0,                  // the viewer's own share of cam[0]
    cam4DExtra: new Float32Array([0, 0, 1, 0.5]),
    density: 0.5,
    flow: 0.45,
    resonance: 0.5,
    light: 0.6,
    k0: new Float32Array(4),
    k1: new Float32Array(4),
    audio: new Float32Array(4),
    pulse: new Float32Array(4),
    instA: new Float32Array(4),
    instB: new Float32Array([0, 0, 0.45, 0]),
    instPhase: new Float32Array(4),
    musicMix: 0,
    ensembleGain: 1.0,
    harmonicAngle: 0,
    melodyVel: 0,
    chordPulse: 0,
    hihatPulse: 0,
    dominantPitch: 0,
    pointer: new Float32Array([0.5, 0.5, 0, 0]),
    pointerVel: new Float32Array([0, 0, 4, 0]),
    rift: new Float32Array([0.5, 0.5, 9, 0]),
    riftMeta: new Float32Array([1, 0, 0, 0]),
    neural: new Float32Array(4),
    neuralExtra: new Float32Array(4),
    panini: new Float32Array([8, 0.7, 0, 0.3]),
    colVoid: new Float32Array(3),
    colPrimary: new Float32Array(3),
    colSecondary: new Float32Array(3),
    colAccent: new Float32Array(3),
  };

  const info = {
    phase: 'hold', morph: 0,
    chapter: null, nextChapter: null, partnerChapter: null, preparing: '',
    familyIndex: 0, familyId: 'cathedral', familyName: '', familyGroup: 'sacred',
    variationIndex: 0, variationName: '', variationSubtitle: '', variationCount: 0,
    variationPin: 'auto',
    warpMode: 0, warpName: '', warpShort: '', warpPin: 'auto',
    fuseMode: false, partnerName: '',
    title: '', sutraLine: '', mood: '',
    paletteId: 'obsidian-gold', universe: 'auto', palette: 'auto', locked: false,
    sanctuaryId: null, canGoBack: false, canGoForward: false, historyLength: 1, cursor: 0,
    vak: 0.68, vakStage: 'Madhyama', prana: 0.5, musicMix: 0,
    camPitchBase: 0, reducedMotion: false,
    chapterAge: 0, seenEditions: 0, totalEditions,
  };

  const desired = () => sanctuary || savedFuseState?.returnTo || history[cursor] || cur;

  function shuffleInPlace(arr, crng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(crng() * (i + 1));
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  function refillRoundBag(crng) {
    // Space Sacred 4D evenly across all worlds, keeping one authentic Sacred -> Sacred pair per round.
    const sac = shuffleInPlace(SACRED_WORLDS.map((w) => w.index), crng);
    const nonSac = shuffleInPlace(EKATVA_WORLDS.filter((w) => w.group !== 'sacred').map((w) => w.index), crng);
    const out = [];
    if (sac.length >= 2 && nonSac.length > 0) {
      const pairIdx = Math.floor(crng() * (sac.length - 1));
      const slots = sac.length - 1;
      const chunk = nonSac.length / slots;
      let cursorNon = 0;
      for (let s = 0; s < sac.length; s++) {
        out.push(sac[s]);
        if (s === pairIdx) continue; // adjacent Sacred -> Sacred native 4D morph
        const targetEnd = s === sac.length - 1 ? nonSac.length : Math.round((s < pairIdx ? s + 1 : s) * chunk);
        while (cursorNon < targetEnd && cursorNon < nonSac.length) out.push(nonSac[cursorNon++]);
      }
      while (cursorNon < nonSac.length) out.push(nonSac[cursorNon++]);
    } else {
      out.push(...sac, ...nonSac);
    }
    roundBag = out;
  }

  function takeFromBag(family) {
    let took = false;
    const ri = roundBag.indexOf(family);
    if (ri >= 0) { roundBag.splice(ri, 1); took = true; }
    const w = EKATVA_WORLDS[family];
    const bag = w?.group === 'sacred' ? sacredBag : (w?.group === 'original' ? origBag : xBag);
    const i = bag.indexOf(family);
    if (i >= 0) { bag.splice(i, 1); took = true; }
    return took;
  }

  function returnToBag(ch) {
    if (!ch || ch.sanctuary || ch.visited || !ch.fromBag) return;
    ch.fromBag = false;
    if (!roundBag.includes(ch.family)) roundBag.push(ch.family);
    const w = EKATVA_WORLDS[ch.family];
    const bag = w?.group === 'sacred' ? sacredBag : (w?.group === 'original' ? origBag : xBag);
    if (!bag.includes(ch.family)) bag.push(ch.family);
  }

  function dropNext() {
    returnToBag(next);
    next = null;
  }

  function contrastBonus(prevFam, candFam) {
    if (prevFam < 0 || prevFam >= FAMILY_COUNT) return 1.0;
    const wp = EKATVA_WORLDS[prevFam], wc = EKATVA_WORLDS[candFam];
    let bonus = 1.0;
    if (wp && wc && wp.renderer !== wc.renderer) bonus += 0.25;
    const gp = wp?.variations?.[0]?.colors?.void;
    const gc = wc?.variations?.[0]?.colors?.void;
    if (gp && gc) {
      const lp = 0.2126 * gp[0] + 0.7152 * gp[1] + 0.0722 * gp[2];
      const lc = 0.2126 * gc[0] + 0.7152 * gc[1] + 0.0722 * gc[2];
      bonus += 0.35 * Math.abs(lp - lc);
    }
    return bonus;
  }

  function pickFromGroup(group, crng, avoid) {
    const src = group === 'sacred' ? SACRED_WORLDS : (group === 'original' ? ORIGINAL_WORLDS : X_WORLDS);
    if (!src.length) return 0;
    let bag = group === 'sacred' ? sacredBag : (group === 'original' ? origBag : xBag);
    let cand = bag.filter((f) => f !== avoid);
    if (!cand.length) {
      const freshIds = src.map((w) => w.index);
      if (group === 'sacred') sacredBag = freshIds;
      else if (group === 'original') origBag = freshIds;
      else xBag = freshIds;
      bag = group === 'sacred' ? sacredBag : (group === 'original' ? origBag : xBag);
      cand = bag.filter((f) => f !== avoid);
      if (!cand.length) cand = freshIds;
    }
    let minP = Infinity;
    for (let i = 0; i < cand.length; i++) {
      const mp = worldMinPlays(cand[i]);
      if (mp < minP) minP = mp;
    }
    let total = 0;
    const weights = cand.map((f) => {
      const freshness = worldMinPlays(f) === minP ? 1.5 : 0.75;
      const w = freshness * contrastBonus(avoid, f) * (0.6 + 0.35 * (0.5 + 0.5 * z[f % 8]) + crng() * 0.4);
      total += w;
      return w;
    });
    let r = crng() * total;
    for (let i = 0; i < cand.length; i++) {
      r -= weights[i];
      if (r <= 0) return cand[i];
    }
    return cand[cand.length - 1];
  }

  function pickFamily(crng, avoid) {
    if (typeof universe === 'number') return universe;
    if (universe === 'sacred') return pickFromGroup('sacred', crng, avoid);
    if (universe === 'x') return pickFromGroup('x', crng, avoid);
    if (universe === 'original') return pickFromGroup('original', crng, avoid);
    if (!roundBag.length) refillRoundBag(crng);
    // Walk the balanced 34-world round, nudging toward least-played / visual contrast among next few slots
    for (let i = 0; i < roundBag.length; i++) {
      if (roundBag[i] !== avoid) return roundBag[i];
    }
    refillRoundBag(crng);
    return roundBag.find((f) => f !== avoid) ?? roundBag[0] ?? 0;
  }

  function pickPartnerSpec(crng, mainFamily, avoidPartner = -1) {
    // Never pair Sanctuary worlds; 65% authentic Kindred partner, 35% free exploration across ALL 24 worlds!
    const kindred = getKindredPartners(mainFamily).filter((k) => k.partner.index !== avoidPartner);
    if (kindred.length && crng() < 0.65) {
      let total = 0;
      for (const k of kindred) total += k.strength;
      let r = crng() * total;
      for (const k of kindred) {
        r -= k.strength;
        if (r <= 0) return { family: k.partner.index, varIndex: k.varIndex, warpId: k.warpId };
      }
      const last = kindred[kindred.length - 1];
      return { family: last.partner.index, varIndex: last.varIndex, warpId: last.warpId };
    }
    // Free choice across all 23 other worlds (does NOT consume regular shuffle bags!)
    const pool = [];
    for (let i = 0; i < FAMILY_COUNT; i++) {
      if (i !== mainFamily && i !== avoidPartner) pool.push(i);
    }
    const pick = pool[Math.floor(crng() * pool.length)] ?? ((mainFamily + 1) % FAMILY_COUNT);
    return { family: pick, varIndex: null, warpId: null };
  }

  function clampWarp(idx) {
    const maxIdx = Math.max(0, activeWarpModes.length - 1);
    return clamp(idx | 0, 0, maxIdx);
  }

  function resolvePairWarpId(warpId, fallbackFamily) {
    if (warpId) {
      const idx = resolveWarpMode(warpId, activeWarpModes);
      if (typeof idx === 'number') return clampWarp(idx);
    }
    return clampWarp(getRecommendedWarp(fallbackFamily));
  }

  function drawShuffledWarp(fromFamily, toFamily, poeticSlow = false) {
    const total = activeWarpModes.length;
    if (total <= 1) return 0;
    const isEnergy = fromFamily === 1 || toFamily === 1;
    if (poeticSlow && total > 6) {
      // Poetic slow gallery transitions: Diptych (7), Skyspace (8), Loom (9), Relief (10), Yantra (11)
      const gallery = [7, 8, 9, 10, 11].filter((m) => m < total);
      if (gallery.length) return gallery[Math.floor(rng() * gallery.length)];
    }
    if (!warpBag.length) {
      warpBag = Array.from({ length: total }, (_, i) => i);
      shuffleInPlace(warpBag, rng);
    }
    for (let i = 0; i < warpBag.length; i++) {
      const m = warpBag[i];
      if (m >= total) continue;
      if (isEnergy && (m === 2 || m === 3 || m === 4)) continue;
      warpBag.splice(i, 1);
      return m;
    }
    return clampWarp(isEnergy ? 1 : getRecommendedWarp(toFamily));
  }

  // Pure warp selection (zero side effects; safe during readiness probes!)
  function peekWarpMode(fromCh, toCh) {
    if (warpPin !== 'auto') return clampWarp(warpPin);
    if (toCh && typeof toCh.plannedWarp === 'number') {
      return toCh.plannedWarp < 0 ? -1 : clampWarp(toCh.plannedWarp);
    }
    // Preserve Ekatva's true 4D spatial SDF morph between two Sacred 4D worlds (outside Fuse)
    if (!fuseMode && fromCh.family < 7 && toCh.family < 7 && fromCh.family !== toCh.family) {
      return -1;
    }
    const pair = findKindredPair(fromCh.family, toCh.family);
    if (pair && pair.warp) {
      const idx = resolveWarpMode(pair.warp, activeWarpModes);
      if (typeof idx === 'number') return clampWarp(idx);
    }
    let rec = clampWarp(getRecommendedWarp(toCh.family));
    if ((fromCh.family === 1 || toCh.family === 1) && (rec === 2 || rec === 3 || rec === 4)) {
      rec = clampWarp(1);
    }
    return rec;
  }

  function commitWarpMode(fromCh, toCh) {
    if (warpPin !== 'auto') return clampWarp(warpPin);
    if (toCh && typeof toCh.plannedWarp === 'number') {
      return toCh.plannedWarp < 0 ? -1 : clampWarp(toCh.plannedWarp);
    }
    if (!fuseMode && fromCh.family < 7 && toCh.family < 7 && fromCh.family !== toCh.family) {
      return -1;
    }
    const pair = findKindredPair(fromCh.family, toCh.family);
    if (pair && pair.warp) {
      const idx = resolveWarpMode(pair.warp, activeWarpModes);
      if (typeof idx === 'number') return clampWarp(idx);
    }
    return drawShuffledWarp(fromCh.family, toCh.family, false);
  }

  function pickPalette(family, crng, avoid) {
    const w = EKATVA_WORLDS[family];
    const aff = (w && w.paletteAffinity) || {};
    let total = 0;
    const weights = EKATVA_PALETTES.map((p) => {
      if (p.id === avoid) return 0;
      const age = chapterCount - (paletteLastUsed.has(p.id) ? paletteLastUsed.get(p.id) : -99);
      const wgt = (0.35 + 1.3 * (aff[p.id] || 0.3)) * clamp(age / 4, 0.08, 1);
      total += wgt;
      return wgt;
    });
    let r = crng() * total;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (weights[i] > 0 && r <= 0) return EKATVA_PALETTES[i].id;
    }
    return EKATVA_PALETTES[0].id;
  }

  function composeCouplings(gs, crng, musicActive) {
    const score = new Float32Array(8);
    const forced = new Int8Array(8);
    const sandhiIdx = gs.pA[3] | 0;
    const pratyayaIdx = gs.pA[2] | 0;
    const dhatuIdx = gs.pA[0] | 0;

    score[SANDHI_SLOT[sandhiIdx] ?? 7] += 1.0;
    score[PRATYAYA_SLOT[pratyayaIdx] ?? 0] += 0.55;
    score[DHATU_SLOT[dhatuIdx] ?? 0] += 0.45;
    const fired = Array.isArray(gs.firedRules) ? gs.firedRules : [];
    for (let i = 0; i < fired.length; i++) {
      const rule = RULE_SLOT[String(fired[i]).split(' ')[0]];
      if (!rule) continue;
      score[rule.slot] += rule.weight;
      if (rule.sign) forced[rule.slot] = rule.sign;
    }
    if (musicActive) score[6] += 0.5 + 0.4 * live[0];
    for (let i = 0; i < 8; i++) score[i] += 0.28 * z[i] + crng() * 0.35;
    for (let i = 0; i < lastStrongSlots.length; i++) score[lastStrongSlots[i]] -= 0.75;

    const order = [0, 1, 2, 3, 4, 5, 6, 7].sort((a, b) => score[b] - score[a]);
    const r = crng();
    const count = r < 0.18 ? 1 : r < 0.62 ? 2 : 3;
    const k = new Float32Array(8);
    for (let i = 0; i < 8; i++) k[i] = (crng() - 0.5) * 2 * WEAK_K * 0.75;
    const magLo = [0.78, 0.58, 0.50];
    const magHi = [1.0, 0.85, 0.70];
    const couplings = [];
    for (let n = 0; n < count; n++) {
      const slot = order[n];
      const sign = forced[slot] || (crng() < 0.74 ? 1 : -1);
      k[slot] = sign * lerp(magLo[n], magHi[n], crng());
      couplings.push({ slot, id: EKATVA_COUPLINGS[slot].id, label: EKATVA_COUPLINGS[slot].label, value: k[slot] });
    }
    return { k, couplings };
  }

  function composeChapter(opts = {}) {
    const spec = opts.sanctuary || null;
    const cseed = ((rng() * 4294967296) >>> 0) || 1;
    const crng = mulberry32(cseed);
    const prev = opts.after || desired() || null;

    let family;
    if (spec) family = spec.family;
    else if (opts.family != null) family = opts.family;
    else family = pickFamily(crng, prev ? prev.family : -1);
    family = clamp(family | 0, 0, FAMILY_COUNT - 1);

    const world = EKATVA_WORLDS[family];
    const varCount = (!spec && world.variations) ? world.variations.length : 0;
    let varIndex = 0;
    if (varCount > 0) {
      if (opts.varIndex != null) {
        varIndex = clamp(opts.varIndex | 0, 0, varCount - 1);
      } else if (variationPin !== 'auto') {
        varIndex = clamp(variationPin | 0, 0, varCount - 1);
      } else {
        const avoidV = prev && prev.family === family ? prev.varIndex : worldLastVar[family];
        varIndex = pickLeastPlayedEdition(family, crng, avoidV);
      }
      worldLastVar[family] = varIndex;
    }
    const variation = (!spec && varCount > 0) ? world.variations[varIndex] : null;
    const sacredEd = (!spec && family < 7 && variation) ? variation : null;

    let paletteId;
    if (spec) paletteId = spec.paletteId;
    else if (opts.paletteId && PALETTE_BY_ID.has(opts.paletteId)) paletteId = opts.paletteId;
    else if (paletteOverride !== 'auto') paletteId = paletteOverride;
    else paletteId = pickPalette(family, crng, prev ? prev.paletteId : '');

    const chapter = {
      id: 0, seed: cseed, family, familyId: world.id, paletteId,
      varIndex, variation,
      baseDensity: 0.5, baseFlow: 0.45, baseResonance: 0.5, baseLight: 0.6,
      k0: new Float32Array(4), k1: new Float32Array(4),
      symOrder: 8, lopaCut: 0.3,
      sectionCenter: sacredEd ? [sacredEd.params[4] || 0, sacredEd.params[5] || 0, sacredEd.params[6] || 0] : null,
      plannedWarp: null,
      poeticSlow: false,
      title: world.name,
      sutraLine: variation ? variation.name : '',
      mood: '', rasa: '',
      couplings: [], cam: null, holdDur: 16, visited: false, fromBag: false,
      sanctuary: spec ? spec.id : null,
    };

    if (spec) {
      chapter.baseDensity = spec.macro[0];
      chapter.baseFlow = spec.macro[1];
      chapter.baseResonance = spec.macro[2];
      chapter.baseLight = spec.macro[3];
      for (let i = 0; i < 4; i++) { chapter.k0[i] = spec.k[i]; chapter.k1[i] = spec.k[4 + i]; }
      chapter.symOrder = spec.symOrder;
      chapter.lopaCut = spec.lopaCut;
      chapter.title = spec.title;
      chapter.sutraLine = spec.sutraLine;
      chapter.mood = 'Sanctuary';
      chapter.cam = { ...spec.cam };
      return chapter;
    }

    chapterCount++;
    chapter.id = chapterCount;
    chapter.fromBag = opts.isVariationStep ? false : takeFromBag(family);
    paletteLastUsed.set(paletteId, chapterCount);

    const musicActive = !!(lastMusic && lastMusic.active);
    const curiosity = clamp(0.3 + 0.32 * Math.abs(z[6]) + (musicActive ? 0.12 : 0), 0.05, 1);
    const gs = grammar.composeNextSutra(z, musicActive ? lastMusic : null, vak, { curiosity });

    const { k, couplings } = composeCouplings(gs, crng, musicActive);
    for (let i = 0; i < 4; i++) {
      chapter.k0[i] = sacredEd?.k ? lerp(k[i], sacredEd.k[i], 0.72) : k[i];
      chapter.k1[i] = sacredEd?.k ? lerp(k[4 + i], sacredEd.k[4 + i], 0.72) : k[4 + i];
    }
    chapter.couplings = couplings;
    lastStrongSlots = couplings.map((c) => c.slot);

    let sym = sacredEd?.symOrder != null ? sacredEd.symOrder : num(gs.pB[0], 8);
    while (sym > 16) sym *= 0.5;
    chapter.symOrder = clamp(Math.round(sym), 3, 16);
    const firedNow = Array.isArray(gs.firedRules) ? gs.firedRules.map(String) : [];
    const lopaFired = firedNow.some((r) => r.startsWith('1.1.60'));
    const apavada = firedNow.some((r) => r.startsWith('1.4.2'));
    chapter.lopaCut = sacredEd?.lopaCut != null
      ? sacredEd.lopaCut
      : (lopaFired
        ? clamp(0.58 + (1 - vak) * 0.36, 0.45, 0.95)
        : clamp(0.16 + (apavada ? 0.34 : 0) + (1 - vak) * 0.22, 0.10, 0.68));

    if (sacredEd) {
      // Sacred 4D curated editions use their authored macro center with gentle ±0.03 breathing jitter
      chapter.baseDensity = clamp(sacredEd.params[0] + (crng() - 0.5) * 0.06, 0.12, 0.94);
      chapter.baseFlow = clamp(sacredEd.params[1] + (crng() - 0.5) * 0.06, 0.08, 0.94);
      chapter.baseResonance = clamp(sacredEd.params[2] + (crng() - 0.5) * 0.06, 0.12, 0.96);
      chapter.baseLight = clamp(sacredEd.params[3] + (crng() - 0.5) * 0.06, 0.18, 0.96);
    } else {
      const fm = world.macroBias || [0.55, 0.48, 0.54, 0.64];
      const guna = num(gs.gunaGrade, 0.6);
      const sandhiIdx = gs.pA[3] | 0;
      chapter.baseDensity = clamp(fm[0] + (crng() - 0.5) * 0.20 + z[4] * 0.06 + (guna - 0.5) * 0.10, 0.16, 0.90);
      chapter.baseFlow = clamp(fm[1] + (crng() - 0.5) * 0.20 + z[5] * 0.06 + (sandhiIdx === 2 ? 0.10 : 0), 0.12, 0.90);
      chapter.baseResonance = clamp(fm[2] + (crng() - 0.5) * 0.20 + z[6] * 0.06, 0.16, 0.92);
      chapter.baseLight = clamp(fm[3] + (crng() - 0.5) * 0.18 + z[7] * 0.05, 0.22, 0.92);
    }

    chapter.rasa = String(gs.rasa || '');
    if (!variation) chapter.sutraLine = String(gs.sutra || '');
    chapter.mood = variation ? variation.subtitle : (couplings.length ? `${chapter.rasa} · ${couplings[0].label}` : chapter.rasa);

    if (crng() < 0.26) yawSign = -yawSign;
    const sgn = () => (crng() < 0.5 ? -1 : 1);
    chapter.cam = {
      yawRate: yawSign * lerp(0.024, 0.062, crng()),
      pitch: sacredEd?.pitch != null ? sacredEd.pitch : lerp(-0.14, 0.24, crng()),
      zoomMul: sacredEd?.params?.[7] != null ? sacredEd.params[7] : lerp(0.92, 1.05, crng()),
      xwRate: sgn() * lerp(0.016, 0.050, crng()),
      ywRate: sgn() * lerp(0.012, 0.038, crng()),
      zwRate: sgn() * lerp(0.008, 0.028, crng()),
      fov: sacredEd?.fov != null ? sacredEd.fov : lerp(0.94, 1.08, crng()),
    };
    chapter.holdDur = family >= 7 ? lerp(14.0, 18.0, crng()) : lerp(16.0, 22.0, crng());
    return chapter;
  }

  function fitsNow(ch) {
    if (!ch) return false;
    if (typeof universe === 'number') return ch.family === universe;
    const g = EKATVA_WORLDS[ch.family]?.group;
    if (universe === 'sacred') return g === 'sacred';
    if (universe === 'x') return g === 'x';
    if (universe === 'original') return g === 'original';
    return true;
  }

  function insertChapter(ch, replaceCurrent = false) {
    if (paletteOverride !== 'auto') ch.paletteId = paletteOverride;
    const d = history[cursor];
    if (replaceCurrent || (d && d !== cur && !d.visited)) {
      if (d && d !== ch) returnToBag(d);
      history[cursor] = ch;
    } else {
      history.splice(cursor + 1, 0, ch);
      cursor++;
    }
    while (history.length > MAX_HISTORY) {
      if (cursor > 0) { history.shift(); cursor--; } else history.pop();
    }
  }

  function fresh(opts = {}) {
    let ch;
    if (next && opts.family == null && opts.varIndex == null && fitsNow(next)) {
      ch = next;
      next = null;
    } else {
      dropNext();
      ch = composeChapter(opts);
    }
    insertChapter(ch, !!opts.replaceHistory);
    return ch;
  }

  // The warp mode travels along, so the engine only builds a native pair shader when this
  // journey will really use one (warp -1). It builds in stages: calling again is the way forward.
  function effectiveWarpForEngine(a, b, wMode) {
    if (a && b && a.family === b.family && a.family < 7 && !a.sanctuary && !b.sanctuary) return null;
    return wMode;
  }

  function notifyPrewarm(a, b, wMode) {
    if (!onPrewarm) return;
    try { onPrewarm(a.family, b.family, effectiveWarpForEngine(a, b, wMode), a.varIndex, b.varIndex); } catch { /* engine may still be loading */ }
  }

  function pairReady(a, b, wMode) {
    if (!isReadyFn) return true;
    try { return !!isReadyFn(a.family, b.family, effectiveWarpForEngine(a, b, wMode), a.varIndex, b.varIndex); } catch { return false; }
  }

  function assignPlannedWarp(fromCh, toCh) {
    if (warpPin !== 'auto') {
      toCh.plannedWarp = clampWarp(warpPin);
      toCh.poeticSlow = false;
      return toCh.plannedWarp;
    }
    if (!fuseMode && fromCh.family < 7 && toCh.family < 7 && fromCh.family !== toCh.family) {
      toCh.plannedWarp = -1;
      toCh.poeticSlow = false;
      return -1;
    }
    const pair = findKindredPair(fromCh.family, toCh.family);
    const poeticSlow = !reducedMotion && fromCh.family !== toCh.family && ((autoMorphCount % 8) === 5);
    toCh.poeticSlow = poeticSlow;
    if (pair && pair.warp && !poeticSlow) {
      const idx = resolveWarpMode(pair.warp, activeWarpModes);
      if (typeof idx === 'number') {
        toCh.plannedWarp = clampWarp(idx);
        return toCh.plannedWarp;
      }
    }
    toCh.plannedWarp = drawShuffledWarp(fromCh.family, toCh.family, poeticSlow);
    return toCh.plannedWarp;
  }

  function planNext() {
    const curWorld = EKATVA_WORLDS[cur.family];
    const varCount = curWorld.variations ? curWorld.variations.length : 0;
    // In Auto across all worlds: usually 1 edition per visit (25% chance of a 2nd contrasting edition)
    if (varCount > 1 && variationPin === 'auto' && varStepsThisVisit === 0 && typeof universe !== 'number' && !reducedMotion && rng() < 0.25) {
      const nextVar = pickLeastPlayedEdition(cur.family, rng, cur.varIndex);
      next = composeChapter({ family: cur.family, varIndex: nextVar, isVariationStep: true, after: cur });
      notifyPrewarm(cur, next, assignPlannedWarp(cur, next));
      return;
    }
    if (typeof universe === 'number' && varCount > 1 && variationPin === 'auto') {
      const nextVar = pickLeastPlayedEdition(cur.family, rng, cur.varIndex);
      next = composeChapter({ family: cur.family, varIndex: nextVar, isVariationStep: true, after: cur });
      notifyPrewarm(cur, next, assignPlannedWarp(cur, next));
      return;
    }
    varStepsThisVisit = 0;
    // Roughly 1 in 4 autonomous world journeys follows a curated Kindred Parallel still unplayed this round!
    if (universe === 'auto' && rng() < 0.25) {
      const kindred = getKindredPartners(cur.family)
        .filter((k) => !roundBag.length || roundBag.includes(k.partner.index));
      if (kindred.length) {
        const pick = kindred[Math.floor(rng() * kindred.length)];
        const varIdx = variationPin !== 'auto'
          ? variationPin
          : (pick.varIndex != null ? pick.varIndex : pickLeastPlayedEdition(pick.partner.index, rng, -1));
        next = composeChapter({ family: pick.partner.index, varIndex: varIdx, after: cur });
        notifyPrewarm(cur, next, assignPlannedWarp(cur, next));
        return;
      }
    }
    next = composeChapter({ after: cur });
    notifyPrewarm(cur, next, assignPlannedWarp(cur, next));
  }

  function beginAwait(want) {
    target = want;
    phase = 'await';
    awaitT = 0;
    rePrewarmT = 0;
    activeWarpMode = commitWarpMode(cur, target);
    notifyPrewarm(cur, target, activeWarpMode);
  }

  function beginMorph() {
    phase = 'morph';
    morphP = 0;
    chapterAge = 0;
    const isSameWorldVar = cur.family === target.family && cur.varIndex !== target.varIndex;
    const isPoetic = !!target.poeticSlow && !dropNav && !userNav && !reducedMotion;
    morphDur = isSameWorldVar
      ? MORPH_VAR
      : dropNav ? MORPH_DROP : userNav ? MORPH_USER : (isPoetic ? lerp(9.2, 10.8, rng()) : MORPH_AUTO) * (reducedMotion ? CALM_MORPH : 1);
    if (varNav) morphDur = MORPH_VAR * 0.85;
    if (!userNav && !varNav && !target.sanctuary) autoMorphCount++;
    userNav = false;
    dropNav = false;
    varNav = false;
    target.visited = true;
    markPlayed(target);
    transitionSerial++;
    activeTransitionKey = `t${transitionSerial}:${cur.family}:${cur.varIndex}>${target.family}:${target.varIndex}:w${activeWarpMode}`;
    const crng = mulberry32(target.seed ^ 0x51ed270b);
    for (let i = 0; i < 64; i++) Wc[i] = (crng() - 0.5) * 0.8;
    for (let i = 0; i < 8; i++) biasTarget[i] = (crng() - 0.5) * 0.9;
    if (onChapter) { try { onChapter(target, { from: cur, reason: 'morph' }); } catch { /* UI */ } }
  }

  function settle() {
    const sameWorld = cur && target && cur.family === target.family;
    cur = target;
    target = null;
    phase = 'hold';
    morphP = 0;
    holdT = 0;
    if (sameWorld) varStepsThisVisit++;
    else varStepsThisVisit = 0;
    restoreFuse();
    if (onSettle) { try { onSettle(cur); } catch { /* UI */ } }
  }

  function suspendFuse() {
    savedFuseState = { target, warpMode: activeWarpMode, fuseCenter };
    fuseMode = false;
    if (phase === 'fuse') {
      phase = 'hold';
      target = null;
      morphP = 0;
    }
  }

  function restoreFuse() {
    if (sanctuary || !savedFuseState || cur !== desired()) return;
    const restored = savedFuseState;
    savedFuseState = null;
    fuseMode = true;
    target = restored.target;
    activeWarpMode = warpPin === 'auto' ? restored.warpMode : warpPin;
    fuseCenter = restored.fuseCenter;
    morphP = fuseCenter;
    phase = 'fuse';
    if (target?.family === cur.family && target.varIndex === cur.varIndex) target = null;
    if (activeWarpMode < 0 && target && (cur.family >= 7 || target.family >= 7 || cur.family === target.family)) {
      activeWarpMode = getRecommendedWarp(target.family);
    }
    if (target) identifyFuse();
    else ensureFusePartner();
  }

  function identifyFuse() {
    transitionSerial++;
    activeTransitionKey = `fuse${transitionSerial}:${cur.family}:${cur.varIndex}+${target.family}:${target.varIndex}:w${activeWarpMode}`;
    notifyPrewarm(cur, target, activeWarpMode);
  }

  function ensureFusePartner(avoidPartner = -1) {
    if (sanctuary || cur.sanctuary) return;
    if (target && target !== cur && !target.sanctuary && target.family !== avoidPartner) return;
    const spec = pickPartnerSpec(rng, cur.family, avoidPartner);
    const vIdx = variationPin !== 'auto' ? variationPin : spec.varIndex;
    target = composeChapter({ family: spec.family, varIndex: vIdx, isVariationStep: true, after: cur });
    target.visited = true;
    if (warpPin !== 'auto') {
      activeWarpMode = clampWarp(warpPin);
    } else if (spec.warpId) {
      activeWarpMode = resolvePairWarpId(spec.warpId, target.family);
    } else {
      activeWarpMode = drawShuffledWarp(cur.family, target.family, false);
    }
    if (activeWarpMode < 0) activeWarpMode = 0;
    identifyFuse();
  }

  function updateMachine(dt, m) {
    if (chorus.active) return;
    if (fuseMode && !sanctuary) {
      ensureFusePartner();
      if (phase !== 'fuse') {
        phase = 'fuse';
        fuseCenter = morphP > 0.18 && morphP < 0.82 ? morphP : 0.5;
        fusePhase = 0;
      }
      const energy = m ? clamp(num(m.energy)) : 0;
      const breathRate = reducedMotion ? 0.08 : (0.28 + 0.25 * energy);
      fusePhase += dt * breathRate;
      const goal = clamp(fuseCenter + 0.14 * Math.sin(fusePhase), 0.26, 0.74);
      morphP += (goal - morphP) * (1 - Math.exp(-dt * 2.2));
      return;
    }
    if (phase === 'fuse') {
      // Leaving Fuse: if another world is desired, head straight there; otherwise settle cleanly
      const wantNow = desired();
      if (wantNow && wantNow !== cur) {
        beginAwait(wantNow);
      } else {
        phase = target ? 'morph' : 'hold';
        morphDur = MORPH_USER * 0.7;
      }
    }

    const want = desired();
    if (phase === 'hold') {
      if (want !== cur) {
        beginAwait(want);
      } else if (!locked && !sanctuary && !resumeChorus) {
        const energy = m ? clamp(num(m.energy)) : 0;
        const quietScale = (m && energy < 0.14) ? 0.80 : 1.0;
        holdT += dt * quietScale * (1 + 0.85 * energy) * (reducedMotion ? CALM_HOLD : 1);
        if (next && !fitsNow(next)) dropNext();
        if (!next && holdT >= cur.holdDur - PREWARM_LEAD) planNext();
        if (next) {
          rePrewarmT += dt;
          if (rePrewarmT > 0.8) {
            rePrewarmT = 0;
            notifyPrewarm(cur, next, peekWarpMode(cur, next));
          }
          const drop = !reducedMotion && !!m && num(m.dropPulse) > 0.85
            && holdT >= 10.0
            && pairReady(cur, next, peekWarpMode(cur, next));
          if (holdT >= cur.holdDur || drop) {
            const ch = next;
            next = null;
            const sameW = ch.family === cur.family;
            insertChapter(ch, sameW);
            dropNav = drop;
            beginAwait(ch);
          }
        }
      }
    }
    if (phase === 'await') {
      const wantNow = desired();
      if (wantNow === cur) {
        target = null;
        phase = 'hold';
        userNav = dropNav = varNav = false;
        holdT = Math.min(holdT, cur.holdDur * 0.5);
      } else {
        if (wantNow !== target) beginAwait(wantNow);
        awaitT += dt;
        rePrewarmT += dt;
        if (rePrewarmT > 0.4) { rePrewarmT = 0; notifyPrewarm(cur, target, activeWarpMode); }
        const ready = pairReady(cur, target, activeWarpMode);
        if (ready) {
          beginMorph();
        } else if (awaitT > MAX_AWAIT && pairReady(cur, target, null)) {
          // Prefer switching to an already-linked multidimensional warp over a raw fallback cut.
          for (const fallbackWarp of [0, 3, 11, 1, 5]) {
            if (fallbackWarp < activeWarpModes.length && pairReady(cur, target, fallbackWarp)) {
              activeWarpMode = fallbackWarp;
              break;
            }
          }
          beginMorph();
        }
      }
    }
    if (phase === 'morph') {
      const hurry = desired() !== target ? HURRY : 1;
      morphP += (dt / Math.max(0.4, morphDur)) * hurry;
      if (morphP >= 1) settle();
    }
    if (phase === 'hold') restoreFuse();
  }

  function readMusic(m, dt) {
    musicMix += ((m ? 1 : 0) - musicMix) * (1 - Math.exp(-dt * 2.2));
    if (m) {
      feat[0] = clamp(num(m.sub)); feat[1] = clamp(num(m.bass)); feat[2] = clamp(num(m.lowMid));
      feat[3] = clamp(num(m.mid)); feat[4] = clamp(num(m.presence)); feat[5] = clamp(num(m.air));
      feat[6] = clamp(num(m.flux)); feat[7] = clamp(num(m.centroid, 0.4));
      feat[8] = clamp(num(m.harmonicChange));
      feat[9] = 0.5 + 0.5 * Math.cos(Math.PI * 2 * num(m.beatPhase));
      feat[10] = clamp(num(m.kickPulse)); feat[11] = clamp(num(m.dropPulse));
      // Smooth upstream of the camera and phase integrators as well as uAudio.
      // Keep onset flags and the detector's feature history intact.
      const rise = -Math.expm1(-dt / .10), fall = -Math.expm1(-dt / .32);
      for (let i = 0; i < 4; i++) {
        const target = i === 0 ? Math.max(feat[0], feat[1] * .85)
          : i === 1 ? clamp(num(m.energy))
          : i === 2 ? feat[7] : Math.max(feat[10], clamp(num(m.beatPulse)) * .5, feat[11]);
        live[i] += (target - live[i]) * (target > live[i] ? rise : fall);
      }
      // Fast-attack, silky exponential-decay separated musical voices (NO kick-leakage into melody/snare/chords!)
      const snare = clamp(num(m.snarePulse));
      const mel = clamp(num(m.melodicPulse));
      const mi = m.inst || null;
      const gKick = mi ? clamp(num(mi.kick)) : Math.max(feat[0] * 0.85, feat[10]);
      const gBass = mi ? clamp(num(mi.bassline)) : Math.max(feat[1], feat[2] * 0.75);
      const gSnare = mi ? clamp(num(mi.snare)) : Math.max(snare, feat[6] * 0.72);
      const gMel = mi ? clamp(num(mi.melody)) : Math.max(feat[3], mel * 0.85);
      const gHat = mi ? clamp(num(mi.hihat)) : Math.max(feat[5], feat[4] * 0.65);
      const gChords = mi ? clamp(num(mi.chords)) : Math.max(feat[2] * 0.55 + feat[3] * 0.55, feat[8] * 0.8);
      const gPitch = mi ? clamp(num(mi.melodyPitch, 0.45)) : feat[7];
      const gPoly = mi ? clamp(num(mi.polyphony)) : clamp((gKick + gBass + gSnare + gMel + gHat + gChords) / 3.8);

      const iGoalsA = [gKick, gBass, gSnare, gMel];
      const iRiseA = [0.022, 0.055, 0.014, 0.036];
      const iFallA = [0.145, 0.240, 0.125, 0.220];
      for (let i = 0; i < 4; i++) {
        const tau = iGoalsA[i] > instLiveA[i] ? iRiseA[i] : iFallA[i];
        instLiveA[i] += (iGoalsA[i] - instLiveA[i]) * -Math.expm1(-dt / tau);
      }
      const iGoalsB = [gHat, gChords, gPitch, gPoly];
      const iRiseB = [0.015, 0.075, 0.060, 0.140];
      const iFallB = [0.130, 0.300, 0.160, 0.340];
      for (let i = 0; i < 4; i++) {
        const tau = iGoalsB[i] > instLiveB[i] ? iRiseB[i] : iFallB[i];
        instLiveB[i] += (iGoalsB[i] - instLiveB[i]) * -Math.expm1(-dt / tau);
      }
      if (mi) {
        // Shortest-arc circular smoothing for Circle-of-Fifths harmonic orientation
        const rawAng = num(mi.harmonicAngle, harmAngleLive);
        const diffAng = ((((rawAng - harmAngleLive + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
        harmAngleLive = (harmAngleLive + diffAng * -Math.expm1(-dt / 0.22) + Math.PI * 2) % (Math.PI * 2);
        melVelLive += (clamp(num(mi.melodyVel, 0), -1, 1) - melVelLive) * -Math.expm1(-dt / 0.09);
        chordPulseLive = Math.max(clamp(num(mi.chordPulse, 0)), chordPulseLive * Math.exp(-dt * 2.2));
        hihatPulseLive = Math.max(clamp(num(mi.hihatPulse, 0)), hihatPulseLive * Math.exp(-dt * 4.8));
      } else {
        chordPulseLive = Math.max(feat[8], chordPulseLive * Math.exp(-dt * 2.2));
        hihatPulseLive = Math.max(gHat, hihatPulseLive * Math.exp(-dt * 4.8));
      }
      dominantPitchLive = Number.isFinite(m.dominantPitch) ? (m.dominantPitch | 0) : dominantPitchLive;

      // Balanced multi-instrument pulse goals (bassline+kick, snare/perc, melody+hihat, chords+harmony)
      // Zero kick-leakage into snare, melody, or chords!
      const pGoals = [
        Math.min(1.45, Math.max(gBass * 1.15, gKick * 1.15, feat[0] * 1.15, feat[1] * 1.15)),
        Math.min(1.45, Math.max(gSnare * 1.35, snare * 1.35)),
        Math.min(1.45, Math.max(gMel * 1.22, gHat * 1.22, feat[4] * 1.15, feat[5] * 1.22, mel * 1.22)),
        Math.min(1.45, Math.max(gChords * 1.20, chordPulseLive * 1.25, feat[11] * 1.42)),
      ];
      const pRise = [0.022, 0.012, 0.020, 0.028];
      const pFall = [0.165, 0.115, 0.175, 0.360];
      for (let i = 0; i < 4; i++) {
        const tau = pGoals[i] > pulseLive[i] ? pRise[i] : pFall[i];
        pulseLive[i] += (pGoals[i] - pulseLive[i]) * -Math.expm1(-dt / tau);
      }
    } else {
      const d = Math.exp(-dt * 3.0);
      const pd = Math.exp(-dt * 5.0);
      for (let k = 0; k < 12; k++) feat[k] *= d;
      live[0] *= d; live[1] *= d; live[3] *= d;
      for (let i = 0; i < 4; i++) {
        pulseLive[i] *= pd;
        instLiveA[i] *= pd;
      }
      instLiveB[0] *= pd;
      instLiveB[1] *= pd;
      instLiveB[2] += (0.45 - instLiveB[2]) * (1 - d);
      instLiveB[3] *= pd;
      melVelLive *= pd;
      chordPulseLive *= pd;
      hihatPulseLive *= pd;
    }
    // 4 strictly monotone integrated instrument phases (zero drift when silent; each voice moves at its own living tempo when music plays!)
    instPhase[0] += dt * musicMix * (0.42 + 1.55 * instLiveA[1] + 0.35 * instLiveA[0]);
    instPhase[1] += dt * musicMix * (0.62 + 2.15 * instLiveA[3] + 0.65 * Math.abs(melVelLive));
    instPhase[2] += dt * musicMix * (0.28 + 1.05 * instLiveB[1] + 0.55 * chordPulseLive);
    instPhase[3] += dt * musicMix * (0.90 + 3.10 * instLiveB[0] + 0.85 * instLiveA[2]);
  }

  function updateLatent(dt) {
    const oscAmp = lerp(0.5, 0.2, musicMix);
    const bk = 1 - Math.exp(-dt * 0.8);
    for (let i = 0; i < 8; i++) bias[i] += (biasTarget[i] - bias[i]) * bk;
    for (let i = 0; i < 8; i++) {
      let u = bias[i] + oscAmp * Math.sin(oscW[i] * time + oscP[i]);
      const row = i * 8;
      for (let j = 0; j < 8; j++) u += (W0[row + j] + 0.4 * Wc[row + j]) * z[j];
      if (musicMix > 0.001) {
        const urow = i * 12;
        let drive = 0;
        for (let k = 0; k < 9; k++) drive += U[urow + k] * (feat[k] - 0.35);
        drive += U[urow + 9] * (feat[9] - 0.5) + U[urow + 10] * feat[10] * 1.45 + U[urow + 11] * feat[11] * 1.6;
        u += 2.35 * drive * musicMix;
      }
      zNext[i] = z[i] + (Math.tanh(1.4 * u) - z[i]) * (1 - Math.exp(-dt / LATENT_TAU[i]));
    }
    z.set(zNext);
  }

  function userBias(v, u) {
    return u >= 0.5 ? lerp(v, 1, (u - 0.5) * 1.88) : lerp(v, 0, (0.5 - u) * 1.88);
  }

  function writeColour(out, a, b, e, override, k) {
    for (let i = 0; i < 3; i++) {
      const goal = override ? override[i] : lerp(a[i], b[i], e);
      out[i] = coloursPrimed ? out[i] + (goal - out[i]) * k : goal;
    }
  }

  function writeState(dt, g) {
    const morphing = phase === 'morph' || phase === 'fuse';
    const A = cur;
    const B = morphing && target ? target : cur;
    const e = phase === 'fuse' ? clamp(morphP, 0.05, 0.95) : (phase === 'morph' ? cosEase(morphP) : 0);

    state.time = time;
    state.familyA = A.family;
    state.familyB = B.family;
    state.variationA = A.varIndex || 0;
    state.variationB = B.varIndex || 0;
    copyVarData(A.family, A.varIndex, state.var0A, state.var1A, state.varColorsA);
    copyVarData(B.family, B.varIndex, state.var0B, state.var1B, state.varColorsB);

    const isDifferent = A.family !== B.family || A.varIndex !== B.varIndex;
    state.morph = isDifferent ? e : 0;
    state.warpMode = activeWarpMode;
    state.warpPinned = warpPin !== 'auto';
    state.fuseMode = fuseMode && !sanctuary;
    state.transitionKey = activeTransitionKey;

    const palGoal = (paletteOverride !== 'auto' && !A.sanctuary && !B.sanctuary) ? 1.0 : 0.0;
    paletteMix = coloursPrimed ? paletteMix + (palGoal - paletteMix) * (1 - Math.exp(-dt * 4.0)) : palGoal;
    state.paletteMix = paletteMix;

    const sk = 1 - Math.exp(-dt * 5);
    for (let i = 0; i < 4; i++) {
      const n = MACRO_NAMES[i];
      userSmooth[n] += (userMacro[n] - userSmooth[n]) * sk;
    }
    const mm = musicMix;
    // Deep multi-instrument macro choreography (polyphony, bassline+melody, harmony+air, pitch+chords)
    const dens = lerp(A.baseDensity, B.baseDensity, e) + 0.08 * z[4]
      + 0.24 * mm * (instLiveB[3] - 0.25) + 0.18 * mm * (instLiveB[1] - 0.22);
    const flow = lerp(A.baseFlow, B.baseFlow, e) + 0.09 * z[5]
      + 0.30 * mm * instLiveA[1] + 0.28 * mm * instLiveA[3] + 0.16 * mm * Math.abs(melVelLive) + 0.03 * (prana - 0.5);
    const reso = lerp(A.baseResonance, B.baseResonance, e) + 0.08 * z[6]
      + 0.30 * mm * instLiveA[3] + 0.24 * mm * instLiveB[0] + 0.22 * mm * chordPulseLive;
    const lite = lerp(A.baseLight, B.baseLight, e) + 0.07 * z[7]
      + 0.24 * mm * (instLiveB[2] - 0.42) + 0.22 * mm * instLiveB[1] + 0.20 * mm * instLiveA[2];
    const mk = 1 - Math.exp(-dt * (mm > 0.05 ? 16 : 8));
    macroGoal[0] = dens; macroGoal[1] = flow; macroGoal[2] = reso; macroGoal[3] = lite;
    for (let i = 0; i < 4; i++) {
      const n = MACRO_NAMES[i];
      const goal = userBias(clamp(macroGoal[i]), userSmooth[n]);
      macroOut[n] = coloursPrimed ? macroOut[n] + (goal - macroOut[n]) * mk : goal;
      state[n] = clamp(macroOut[n]);
    }

    const kGain = lerp(0.55, 1.25, userSmooth.resonance);
    // Map each 4D geometric coupling channel to a distinct instrument voice (NO kick-only lock!)
    const kAudio0 = mm * 0.42 * (instLiveA[1] - 0.22); // bassline contour
    const kAudio1 = mm * 0.44 * (instLiveA[2] - 0.18); // snare / percussive filigree
    const kAudio2 = mm * 0.46 * (instLiveA[3] - 0.22); // melody / vocal arc
    const kAudio3 = mm * 0.44 * (instLiveB[1] - 0.20); // chords / harmonic fullness
    const kMod0 = [kAudio0, kAudio1, kAudio2, kAudio3];
    const kMod1 = [mm * 0.42 * (instLiveB[0] - 0.18), mm * 0.40 * (instLiveB[2] - 0.45), kAudio2 * 0.85, mm * 0.38 * (instLiveB[3] - 0.25)];
    for (let i = 0; i < 4; i++) {
      state.k0[i] = clamp(lerp(A.k0[i], B.k0[i], e) * kGain + kMod0[i], -1, 1);
      state.k1[i] = clamp(lerp(A.k1[i], B.k1[i], e) * kGain + kMod1[i], -1, 1);
    }
    const uf = userSmooth.flow;
    const phaseRate = (uf < 0.5 ? (uf - 0.5) * 0.72 : (uf - 0.5) * 1.6)
      + 0.75 * mm * instLiveA[1] + 0.85 * mm * instLiveA[3] + 0.42 * mm * instLiveB[0];
    sutraPhase += dt * phaseRate;
    state.panini[0] = clamp(lerp(A.symOrder, B.symOrder, e) + (userSmooth.density - 0.5) * 5 + 2.4 * mm * (instLiveB[3] - 0.28), 3, 16);
    state.panini[1] = clamp(vak);
    state.panini[2] = sutraPhase;
    state.panini[3] = clamp(lerp(A.lopaCut, B.lopaCut, e) + 0.28 * mm * (instLiveA[3] * 0.6 + instLiveB[0] * 0.5));

    heart += dt * 0.92;
    const wave = .5 - .5 * Math.cos(heart * 2 * Math.PI);
    const beat = .10 * wave * wave * (.6 + .4 * prana);
    state.audio[0] = clamp(lerp(0.07 + 0.10 * prana, live[0], mm));
    state.audio[1] = clamp(lerp(0.12 + 0.10 * prana + 0.04 * z[5], live[1], mm));
    state.audio[2] = clamp(lerp(0.44 + 0.10 * Math.sin(time * 0.071 + 1.3), live[2], mm));
    state.audio[3] = clamp(lerp(beat, live[3], mm));
    for (let i = 0; i < 4; i++) {
      state.pulse[i] = clamp(pulseLive[i] * mm, 0, 1.4);
      state.instA[i] = clamp(instLiveA[i] * mm, 0, 1.2);
      state.instB[i] = i === 2 ? lerp(0.45, instLiveB[2], mm) : clamp(instLiveB[i] * mm, 0, 1.2);
      state.instPhase[i] = instPhase[i];
    }
    state.musicMix = mm;
    state.ensembleGain = ensembleGain;
    state.harmonicAngle = harmAngleLive;
    state.melodyVel = melVelLive * mm;
    state.chordPulse = chordPulseLive * mm;
    state.hihatPulse = hihatPulseLive * mm;
    state.dominantPitch = dominantPitchLive;
    if (g) {
      state.pointer[0] = clamp(num(g.px, 0.5), 0, 1);
      state.pointer[1] = clamp(num(g.py, 0.5), 0, 1);
      state.pointer[2] = clamp(num(g.pActive, 0), 0, 1);
      state.pointer[3] = clamp(num(g.pEnergy, 0), 0, 1.5);
      state.pointerVel[0] = clamp(num(g.pvx, 0), -5, 5);
      state.pointerVel[1] = clamp(num(g.pvy, 0), -5, 5);
      state.pointerVel[2] = clamp(num(g.pRipple, 4), 0, 8);
      state.pointerVel[3] = clamp(num(g.pPress, 0), 0, 1);
      state.rift[0] = clamp(num(g.rx, 0.5), 0, 1);
      state.rift[1] = clamp(num(g.ry, 0.5), 0, 1);
      state.rift[2] = clamp(num(g.rAge, 9), 0, 12);
      state.rift[3] = clamp(num(g.rPower, 0), 0, 1.5);
      state.riftMeta[0] = clamp(num(g.rSeed, 1), 0, 100);
      state.riftMeta[1] = clamp(num(g.rCharge, 0), 0, 1.2);
      state.riftMeta[2] = clamp(num(g.rShockR, 0), 0, 3);
      state.riftMeta[3] = clamp(num(g.rTear, 0), 0, 1.3);
    } else {
      state.pointer[2] = 0; state.pointer[3] = 0;
      state.pointerVel[0] = 0; state.pointerVel[1] = 0; state.pointerVel[3] = 0;
      state.rift[2] = 9; state.rift[3] = 0;
      state.riftMeta[1] = 0; state.riftMeta[2] = 0; state.riftMeta[3] = 0;
    }

    for (let i = 0; i < 4; i++) {
      state.neural[i] = clamp(z[i], -1, 1);
      state.neuralExtra[i] = clamp(z[i + 4], -1, 1);
    }

    const pa = (!A.sanctuary && A.family < 7 && A.variation?.colors)
      ? A.variation.colors
      : (PALETTE_BY_ID.get(A.paletteId) || EKATVA_PALETTES[0]);
    const pb = (!B.sanctuary && B.family < 7 && B.variation?.colors)
      ? B.variation.colors
      : (PALETTE_BY_ID.get(B.paletteId) || pa);
    const forced = !!(A.sanctuary || B.sanctuary);
    const ov = paletteOverride !== 'auto' && !forced ? PALETTE_BY_ID.get(paletteOverride) : null;
    const ck = 1 - Math.exp(-dt * 3.5);
    writeColour(state.colVoid, pa.void, pb.void, e, ov && ov.void, ck);
    writeColour(state.colPrimary, pa.primary, pb.primary, e, ov && ov.primary, ck);
    writeColour(state.colSecondary, pa.secondary, pb.secondary, e, ov && ov.secondary, ck);
    writeColour(state.colAccent, pa.accent, pb.accent, e, ov && ov.accent, ck);
    coloursPrimed = true;

    const ca = A.cam, cb = B.cam;
    const engaged = g ? clamp(num(g.engaged)) : 0;
    const calm = reducedMotion ? CALM_ORBIT : 1;
    // Each 4D orbital plane moves independently on its own musical stem (bassline, melody, chords, air)!
    const baseRate = lerp(0.3, 1.9, userSmooth.flow) * (1 - 0.85 * engaged) * calm;
    const rateYaw = baseRate * (1 + 0.65 * instLiveA[1] * mm + 0.55 * instLiveA[3] * mm);
    const rateXw  = baseRate * (1 + 0.80 * instLiveA[1] * mm + 0.45 * instLiveB[1] * mm);
    const rateYw  = baseRate * (1 + 0.85 * instLiveA[3] * mm + 0.45 * Math.abs(melVelLive) * mm);
    const rateZw  = baseRate * (1 + 0.75 * instLiveB[0] * mm + 0.50 * instLiveA[2] * mm);
    yawAuto += dt * lerp(ca.yawRate, cb.yawRate, e) * rateYaw;
    xwAuto += dt * lerp(ca.xwRate, cb.xwRate, e) * rateXw;
    ywAuto += dt * lerp(ca.ywRate, cb.ywRate, e) * rateYw;
    zwAuto += dt * lerp(ca.zwRate, cb.zwRate, e) * rateZw;
    const gYaw = g ? num(g.yaw) : 0;
    const gPitch = g ? num(g.pitch) : 0;
    const gZoom = g ? num(g.zoom, DEFAULT_ZOOM) : DEFAULT_ZOOM;
    state.cam[0] = gYaw + yawAuto;
    state.yawUser = gYaw;
    state.zoomUser = gZoom;
    // Subtle graceful melodic elevation drift (no cheap kick-drum bounce!)
    const pitchBase = lerp(ca.pitch, cb.pitch, e) + 0.05 * calm * Math.sin(time * 0.113 + 0.7)
      + 0.045 * mm * calm * (instLiveB[2] - 0.45);
    info.camPitchBase = pitchBase;
    state.cam[1] = clamp(gPitch + pitchBase, -EKATVA_PITCH_LIMIT, EKATVA_PITCH_LIMIT);
    const zt = clamp((gZoom - EKATVA_ZOOM_MIN) / ZOOM_EASE_SPAN);
    // Smooth harmonic phrase breath driven by chords & polyphony (NO cheap kick zoom pumping!)
    const harmonicBreath = 1 - 0.028 * mm * (instLiveB[1] * 0.6 + instLiveB[3] * 0.4) * calm;
    const zoomMul = lerp(ca.zoomMul, cb.zoomMul, e) * (1 + 0.022 * (prana - 0.5)) * harmonicBreath;
    state.cam[2] = clamp(gZoom * lerp(1, zoomMul, zt * zt * (3 - 2 * zt)), EKATVA_ZOOM_MIN, CAM_ZOOM_FAR);
    const secA = A.sectionCenter, secB = B.sectionCenter;
    const sw = lerp(secA ? 1 : 0, secB ? 1 : 0, e);
    if (sw > 1e-4) {
      const TAU = Math.PI * 2;
      const nearAngle = (base, targetAng) => base + ((((targetAng - base + Math.PI) % TAU) + TAU) % TAU - Math.PI);
      const cx = secA && secB ? lerp(secA[0], secB[0], e) : (secB ? secB[0] : secA[0]);
      const cy = secA && secB ? lerp(secA[1], secB[1], e) : (secB ? secB[1] : secA[1]);
      const cz = secA && secB ? lerp(secA[2], secB[2], e) : (secB ? secB[2] : secA[2]);
      const xwGoal = nearAngle(xwAuto, cx + 0.35 * Math.sin(xwAuto));
      const ywGoal = nearAngle(ywAuto, cy + 0.35 * Math.sin(ywAuto));
      const zwGoal = nearAngle(zwAuto, cz + 0.35 * Math.sin(zwAuto));
      state.cam[3] = (g ? num(g.xw) : 0) + lerp(xwAuto, xwGoal, sw);
      state.cam4DExtra[0] = (g ? num(g.yw) : 0) + lerp(ywAuto, ywGoal, sw);
      state.cam4DExtra[1] = lerp(zwAuto, zwGoal, sw);
    } else {
      state.cam[3] = (g ? num(g.xw) : 0) + xwAuto;
      state.cam4DExtra[0] = (g ? num(g.yw) : 0) + ywAuto;
      state.cam4DExtra[1] = zwAuto;
    }
    // Subtle harmonic lens depth driven by melody & chords (NO cheap kick pump!)
    const breathGoal = mm > 0.01 ? (0.45 * instLiveA[3] + 0.45 * instLiveB[1] + 0.30 * instLiveB[3]) : state.audio[3];
    lensBreath += (breathGoal - lensBreath) * -Math.expm1(-dt / (mm > 0.01 ? .24 : .55));
    state.cam4DExtra[2] = lerp(ca.fov, cb.fov, e) * (1 + (.005 + .035 * mm) * calm * lensBreath);
    state.cam4DExtra[3] = clamp(prana);

    if (resumeChorus && !sanctuary && phase === 'hold' && cur === desired()) {
      resumeChorus = false;
      chorus.active = true;
    }
    if (chorus.active) {
      chorusFallback.void = state.colVoid;
      chorusFallback.primary = state.colPrimary;
      chorusFallback.secondary = state.colSecondary;
      chorusFallback.accent = state.colAccent;
      for (let i = 0; i < FAMILY_COUNT; i++) {
        chorusEditions[i] = getChorusVariation(i);
        chorusPalettes[i] = getVariation(i, chorusEditions[i])?.colors ?? chorusFallback;
      }
      updateDNA(chorus, dt, chorusPalettes);
      macroBlend = mk;
      const views = chorus.slotViews;
      const slots = chorus.slots;
      views.length = slots.length;
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        views[i] = projectView(chorus, s, state, EKATVA_WORLDS[s.id], chorusEditions[s.id], chorusPalettes, projectChorusMacro);
      }
    }

    const shown = phase === 'morph' && target ? target : cur;
    const shownWorld = EKATVA_WORLDS[shown.family];
    const shownVar = shown.variation || null;
    const liveWarpIdx = activeWarpMode >= 0 ? activeWarpMode : getRecommendedWarp(shown.family);
    const liveWarp = activeWarpModes[liveWarpIdx] || activeWarpModes[0];

    info.phase = phase;
    info.morph = e;
    info.chapter = shown;
    info.nextChapter = phase === 'await' ? target : next;
    info.preparing = phase === 'await' && awaitT > 1.5
      ? (target.variation?.name || EKATVA_WORLDS[target.family].name) : '';
    info.partnerChapter = phase === 'fuse' ? target : null;
    info.familyIndex = shown.family;
    info.familyId = shownWorld.id;
    info.familyName = shownWorld.name;
    info.familyGroup = shownWorld.group;
    info.variationIndex = shown.varIndex || 0;
    info.variationName = shownVar ? shownVar.name : '';
    info.variationSubtitle = shownVar ? shownVar.subtitle : '';
    info.variationCount = shown.sanctuary ? 0 : (shownWorld.variations ? shownWorld.variations.length : 0);
    info.variationPin = variationPin;
    info.warpMode = liveWarpIdx;
    const nativeWarp = morphing && activeWarpMode < 0;
    info.warpName = nativeWarp ? 'Native 4D' : (liveWarp?.name ?? 'SIREN Neural Flow');
    info.warpShort = nativeWarp ? 'Native 4D' : (liveWarp?.short ?? 'SIREN');
    info.warpPin = warpPin;
    info.fuseMode = !sanctuary && (fuseMode || !!savedFuseState);
    info.partnerName = (phase === 'fuse' && target) ? EKATVA_WORLDS[target.family].name : '';
    info.title = shown.title;
    info.sutraLine = shown.sutraLine;
    info.mood = shown.mood;
    info.paletteId = ov ? ov.id : shown.paletteId;
    info.universe = universe;
    info.palette = paletteOverride;
    info.locked = locked;
    info.sanctuaryId = sanctuary ? sanctuary.sanctuary : null;
    info.canGoBack = !sanctuary && cursor > 0;
    info.canGoForward = !sanctuary && cursor < history.length - 1;
    info.historyLength = history.length;
    info.cursor = cursor;
    info.vak = vak;
    info.vakStage = vakStageName(vak);
    info.prana = prana;
    info.musicMix = musicMix;
    info.reducedMotion = reducedMotion;
    info.chapterAge = chapterAge;
    info.seenEditions = seenEditions;
    info.totalEditions = totalEditions;
  }

  function step(dt, music = null, gesture = null) {
    const d = clamp(num(dt, 0.016), 0, 0.1);
    time += d;
    chapterAge += d;
    const m = music && music.active ? music : null;
    lastMusic = m;
    const sf = sandhi.step(d, { music: m, autoActive: !locked, paused: false });
    vak = clamp(num(sf.vak, vak));
    prana = clamp(num(sf.prana, prana));
    readMusic(m, d);
    updateLatent(d);
    updateMachine(d, m);
    writeState(d, gesture);
    return state;
  }

  function syncOverrides() {
    info.universe = universe;
    info.palette = paletteOverride;
    info.variationPin = variationPin;
    info.warpPin = warpPin;
    info.fuseMode = !sanctuary && (fuseMode || !!savedFuseState);
    info.partnerChapter = phase === 'fuse' ? target : null;
    info.locked = locked;
    info.sanctuaryId = sanctuary ? sanctuary.sanctuary : null;
    info.canGoBack = !sanctuary && cursor > 0;
    info.canGoForward = !sanctuary && cursor < history.length - 1;
  }

  function shiftScene() {
    if (sanctuary) return false;
    setChorusActive(false);
    if (fuseMode) {
      // Shift picks a fresh partner (avoiding immediate repeat) while staying in Fuse symbiosis!
      const prevPartner = target ? target.family : -1;
      target = null;
      ensureFusePartner(prevPartner);
      syncOverrides();
      return true;
    }
    varStepsThisVisit = 0;
    fresh();
    userNav = true;
    syncOverrides();
    return true;
  }

  function previousScene() {
    if (sanctuary) return false;
    setChorusActive(false);
    const d = history[cursor];
    if (d && !d.visited) {
      const shown = history.indexOf(cur);
      if (shown >= 0 && shown !== cursor) {
        cursor = shown;
        syncOverrides();
        return true;
      }
    }
    if (cursor <= 0) return false;
    setFuseMode(false);
    cursor--;
    userNav = true;
    syncOverrides();
    return true;
  }

  function nextScene() {
    if (sanctuary) return false;
    setChorusActive(false);
    if (cursor < history.length - 1) {
      if (fuseMode) suspendFuse();
      cursor++;
      userNav = true;
      syncOverrides();
      return true;
    }
    return shiftScene();
  }

  function setUniverse(value) {
    const r = value === 'auto' || value == null ? 'auto' : resolveWorld(value);
    if (r == null) return false;
    if (!sanctuary) setChorusActive(false);
    universe = r;
    if (next && !fitsNow(next)) dropNext();
    if (!sanctuary) {
      if (savedFuseState) savedFuseState.returnTo = null;
      const d = fuseMode ? cur : desired();
      if (typeof universe === 'number') {
        if (!d || d.family !== universe) {
          if (fuseMode) suspendFuse();
          fresh({ family: universe });
          userNav = true;
        }
      } else if (universe === 'sacred' && d && EKATVA_WORLDS[d.family]?.group !== 'sacred') {
        if (fuseMode) suspendFuse();
        fresh();
        userNav = true;
      } else if (universe === 'x' && d && EKATVA_WORLDS[d.family]?.group !== 'x') {
        if (fuseMode) suspendFuse();
        fresh();
        userNav = true;
      } else if (universe === 'original' && d && EKATVA_WORLDS[d.family]?.group !== 'original') {
        if (fuseMode) suspendFuse();
        fresh();
        userNav = true;
      }
    }
    syncOverrides();
    return true;
  }

  function setVariation(value) {
    if (value === 'auto' || value == null) {
      variationPin = 'auto';
      syncOverrides();
      return true;
    }
    const idx = Number(value);
    if (!Number.isInteger(idx) || idx < 0 || idx > 9) return false;
    if (!sanctuary) setChorusActive(false);
    variationPin = idx;
    if (!sanctuary) {
      if (savedFuseState) savedFuseState.returnTo = null;
      const base = fuseMode ? cur : desired();
      const w = EKATVA_WORLDS[base.family];
      if (w && w.variations && w.variations.length > 0 && base.varIndex !== idx) {
        if (fuseMode) suspendFuse();
        worldLastVar[base.family] = idx;
        fresh({ family: base.family, varIndex: idx, isVariationStep: true, replaceHistory: true });
        varNav = true;
      }
    }
    syncOverrides();
    return true;
  }

  function stepVariation(delta = 1) {
    if (sanctuary) return null;
    if (chorus.active) {
      // Stepping variations with [ / ] while Neural Chorus is active turns the edition of the
      // lead voice only. The other voices and the global pin stay where they are.
      let leadId = -1, bestW = 0;
      for (let i = 0; i < FAMILY_COUNT; i++) {
        if (chorus.weights[i] > bestW && EKATVA_WORLDS[i].variations?.length) {
          bestW = chorus.weights[i];
          leadId = i;
        }
      }
      if (leadId < 0) return null;
      const w = EKATVA_WORLDS[leadId];
      const n = w.variations.length;
      const idx = (((getChorusVariation(leadId) + delta) % n) + n) % n;
      setChorusVariation(leadId, idx);
      return w.variations[idx];
    }
    const base = fuseMode ? cur : desired();
    const w = EKATVA_WORLDS[base.family];
    if (!w || !w.variations || !w.variations.length) return null;
    const n = w.variations.length;
    const nextIdx = (((base.varIndex || 0) + delta) % n + n) % n;
    setVariation(nextIdx);
    return w.variations[nextIdx];
  }

  function setWarp(value) {
    const r = resolveWarp(value);
    if (r == null) return false;
    warpPin = r;
    if (r !== 'auto') activeWarpMode = r;
    else activeWarpMode = getRecommendedWarp((target || cur).family);
    if (phase === 'fuse' && target) {
      identifyFuse();
    }
    syncOverrides();
    return true;
  }

  function cycleWarp() {
    if (warpPin === 'auto') setWarp(0);
    else if (warpPin + 1 < activeWarpModes.length) setWarp(warpPin + 1);
    else setWarp('auto');
    return warpPin === 'auto' ? null : activeWarpModes[warpPin];
  }

  function setChorusActive(value) {
    if (value && (sanctuary || cur.sanctuary || target?.sanctuary)) return false;
    resumeChorus = false;
    if (!!value === chorus.active) return chorus.active;
    if (value) {
      setFuseMode(false);
      if (phase === 'morph' && target) settle();
      if (phase === 'await') { phase = 'hold'; target = null; }
      if (!chorusInitialized) chorus.weights[cur.family] = 1;
      chorusInitialized = true;
    }
    chorus.active = !!value;
    chorus.slots.length = chorus.slotViews.length = 0;
    chorus.total = chorus.tension = 0;
    return chorus.active;
  }

  function setChorusWeight(i, weight) {
    if (!Number.isInteger(i) || i<0 || i>=FAMILY_COUNT || !Number.isFinite(weight)) return false;
    chorus.weights[i] = clamp(weight);
    chorusInitialized = true;
    return true;
  }

  // 'auto', null or a negative index hands the voice back to the inherited edition.
  function setChorusVariation(i, value) {
    if (!Number.isInteger(i) || i<0 || i>=FAMILY_COUNT) return false;
    const n = EKATVA_WORLDS[i].variations?.length || 0;
    if (!n) return false;
    if (value === 'auto' || value == null) { chorus.variations[i] = -1; return true; }
    const v = Number(value);
    if (!Number.isFinite(v)) return false;
    chorus.variations[i] = v < 0 ? -1 : Math.min(n - 1, Math.trunc(v));
    return true;
  }

  // The edition a voice sounds in right now: its own choice, then the edition the shown world
  // already wears, then the global pin, then the first edition.
  function getChorusVariation(i) {
    const n = EKATVA_WORLDS[i]?.variations?.length || 0;
    if (!n) return 0;
    const own = chorus.variations[i];
    if (own >= 0) return Math.min(n - 1, own);
    if (cur && i === cur.family) return cur.varIndex || 0;
    return variationPin !== 'auto' ? Math.min(n - 1, variationPin) : 0;
  }

  function setChorusMode(mode) {
    if (!Number.isInteger(mode) || mode<0 || mode>3) return false;
    chorus.mode = mode;
    return true;
  }

  function applyChorusPreset(preset) {
    if (!['clear','kindred','chord'].includes(preset)) return false;
    const lead = chorus.weights.reduce((a,w,i)=>w>chorus.weights[a]?i:a,cur.family);
    chorusInitialized = true;
    chorus.weights.fill(0);
    if (preset === 'clear') {
      chorus.variations.fill(-1);
      chorus.total = chorus.tension = 0;
      chorus.smooth.fill(0);
      chorus.slots.length = chorus.slotViews.length = 0;
      return true;
    }
    const ids = EKATVA_WORLDS.map(w=>w.index);
    const dist = (a,b)=>distance(chorus.genes[a],chorus.genes[b]);
    if (preset === 'kindred') {
      const partners = getKindredPartners(lead).sort((a,b)=>b.strength-a.strength).map(k=>k.partner.index);
      const order = new Set([lead,...partners,...ids.sort((a,b)=>dist(lead,a)-dist(lead,b))]);
      [...order].slice(0,3).forEach((id,i)=>chorus.weights[id]=[1,.7,.45][i]);
    } else {
      if (!cachedChords) {
        const chords = [];
        for (let a = 0; a < FAMILY_COUNT - 2; a++) {
          for (let b = a + 1; b < FAMILY_COUNT - 1; b++) {
            for (let d = b + 1; d < FAMILY_COUNT; d++) {
              const ra = EKATVA_WORLDS[a].renderer;
              if (EKATVA_WORLDS[b].renderer === ra && EKATVA_WORLDS[d].renderer === ra) continue;
              chords.push({ trio: [a, b, d], score: dist(a, b) + dist(b, d) + dist(a, d) });
            }
          }
        }
        chords.sort((a, b) => b.score - a.score);
        cachedChords = chords.slice(0, 36).map((x) => x.trio);
      }
      if (cachedChords.length) {
        cachedChords[chordCursor++ % cachedChords.length].forEach((id, i) => { chorus.weights[id] = [.9, .8, .7][i]; });
      }
    }
    return true;
  }

  function setFuseMode(value) {
    if (sanctuary) return false;
    if (value) setChorusActive(false);
    savedFuseState = null;
    fuseMode = !!value;
    if (fuseMode) {
      const easedNow = phase === 'morph' ? cosEase(morphP) : 0.5;
      fuseCenter = easedNow > 0.18 && easedNow < 0.82 ? easedNow : 0.5;
      morphP = fuseCenter;
      ensureFusePartner();
    } else if (phase === 'fuse') {
      phase = 'hold';
      target = null;
      morphP = 0;
    }
    syncOverrides();
    return fuseMode;
  }

  function setFusePartner(worldValue, varIdx = null, palette = null) {
    if (sanctuary) return false;
    const resolved = resolveWorld(worldValue);
    if (typeof resolved !== 'number') return false;
    setChorusActive(false);
    savedFuseState = null;
    // Another edition of the same partner keeps its palette, so only the form changes.
    const paletteId = palette ?? (phase === 'fuse' && target?.family === resolved ? target.paletteId : null);
    target = composeChapter({ family: resolved, varIndex: varIdx, paletteId, isVariationStep: true, after: cur });
    target.visited = true;
    fuseMode = true;
    fuseCenter = 0.5;
    morphP = 0.5;
    phase = 'fuse';
    if (activeWarpMode < 0) activeWarpMode = commitWarpMode(cur, target);
    if (activeWarpMode < 0) activeWarpMode = getRecommendedWarp(target.family);
    identifyFuse();
    syncOverrides();
    return true;
  }

  function setPalette(value) {
    const r = resolvePalette(value);
    if (r == null) return false;
    paletteOverride = r;
    syncOverrides();
    return true;
  }

  function setMacro(name, value) {
    if (!MACRO_NAMES.includes(name)) return false;
    userMacro[name] = clamp(num(value, 0.5));
    return true;
  }

  function setLocked(value) {
    locked = !!value;
    // Locking mid-morph automatically preserves that exact living two-world hybrid in Fuse mode with ZERO jump!
    if (locked && !chorus.active && !resumeChorus && phase === 'morph' && target && morphP > 0.15 && morphP < 0.85 && !sanctuary) {
      fuseMode = true;
      fuseCenter = cosEase(morphP);
      fusePhase = 0;
      morphP = fuseCenter;
      phase = 'fuse';
    }
    syncOverrides();
    return locked;
  }

  function setReducedMotion(value) {
    reducedMotion = !!value;
    info.reducedMotion = reducedMotion;
    return reducedMotion;
  }

  function resetAuto() {
    setChorusActive(false);
    applyChorusPreset('clear');
    chorusInitialized = false;
    universe = 'auto';
    paletteOverride = 'auto';
    variationPin = 'auto';
    warpPin = 'auto';
    if (sanctuary) savedFuseState = null;
    else setFuseMode(false);
    locked = false;
    for (const n of MACRO_NAMES) userMacro[n] = 0.5;
    syncOverrides();
  }

  function enterSanctuary(id) {
    const spec = EKATVA_SANCTUARIES[id];
    if (!spec) return false;
    if (sanctuary && sanctuary.sanctuary === id) return true;
    if (chorus.active) {
      setChorusActive(false);
      resumeChorus = true;
    }
    // Protect Sanctuary completely from Fuse (save Fuse state, suspend during Sanctuary & exit!)
    if (!sanctuary && fuseMode) {
      suspendFuse();
      savedFuseState.returnTo = cur;
    }
    sanctuary = composeChapter({ sanctuary: spec });
    if (phase === 'fuse') {
      phase = 'hold';
      target = null;
      morphP = 0;
    }
    dropNext();
    userNav = true;
    syncOverrides();
    return true;
  }

  function exitSanctuary() {
    if (!sanctuary) return false;
    sanctuary = null;
    userNav = true;
    syncOverrides();
    return true;
  }

  // ---- boot: start cleanly on requested world, or fresh least-played world on clean Auto ----
  (function boot() {
    const fam = resolveWorld(options.family);
    const pal = resolvePalette(options.paletteId);
    const initVar = Number.isInteger(options.varIndex) ? clamp(options.varIndex, 0, 9) : null;
    const initWarp = resolveWarp(options.warpMode);
    if (initWarp != null) warpPin = initWarp;
    if (initVar != null) variationPin = initVar;

    let startFamily = 7;
    let startVar = initVar != null ? initVar : 0;
    if (typeof fam === 'number') {
      startFamily = fam;
    } else if (fam === 'x') {
      universe = 'x';
      startFamily = 7;
    } else if (fam === 'sacred') {
      universe = 'sacred';
      startFamily = 0;
    } else if (fam === 'original') {
      universe = 'original';
      startFamily = ORIGINAL_WORLDS[0]?.index ?? 7;
    } else if (options.freshStart) {
      // Clean Auto visit: open on a fresh least-played fast-starting world so every session feels new!
      const openRng = mulberry32((baseSeed ^ 0x27d4eb2d) >>> 0);
      const slowIds = new Set(['opart-strata', 'spectral-salvo', 'ferrofluid-crown', 'caustic-cathedral']);
      const fastPool = EKATVA_WORLDS.filter((w) => !slowIds.has(w.id));
      let minP = Infinity;
      for (const w of fastPool) {
        const mp = worldMinPlays(w.index);
        if (mp < minP) minP = mp;
      }
      const least = fastPool.filter((w) => worldMinPlays(w.index) === minP);
      const pick = least[Math.floor(openRng() * least.length)] || fastPool[0] || EKATVA_WORLDS[7];
      startFamily = pick.index;
      startVar = initVar != null ? initVar : pickLeastPlayedEdition(startFamily, openRng, -1);
    }

    refillRoundBag(rng, startFamily);
    const first = composeChapter({
      family: startFamily,
      varIndex: startVar,
      paletteId: pal && pal !== 'auto' ? pal : null,
    });
    first.visited = true;
    markPlayed(first);
    history.push(first);
    cursor = 0;
    cur = first;
    activeWarpMode = warpPin !== 'auto' ? clampWarp(warpPin) : clampWarp(getRecommendedWarp(first.family));
    const crng = mulberry32(first.seed ^ 0x51ed270b);
    for (let i = 0; i < 8; i++) { biasTarget[i] = (crng() - 0.5) * 0.9; bias[i] = biasTarget[i]; }
    if (options.fuseMode) {
      fuseMode = true;
      ensureFusePartner();
      phase = 'fuse';
      morphP = 0.5;
    }
    writeState(0, null);
  })();

  function impulseRift(nx = 0.5, ny = 0.5, seed = 1, power = 1) {
    // Re-orient the neural latent manifold & 4D hyper-planes smoothly when a dimensional rift tears open!
    const p = clamp(num(power, 1), 0.2, 1.5);
    const sx = (clamp(num(nx, 0.5), 0, 1) - 0.5) * 2;
    const sy = (clamp(num(ny, 0.5), 0, 1) - 0.5) * 2;
    for (let i = 0; i < 8; i++) {
      const ang = seed * 1.618 + i * 2.39996;
      const kick = (0.45 * Math.sin(ang) + 0.28 * (i & 1 ? sy : sx)) * p;
      biasTarget[i] = clamp(biasTarget[i] * 0.45 + kick, -0.95, 0.95);
      z[i] = clamp(z[i] + kick * 0.42, -1, 1);
    }
    xwAuto += 0.34 * p * Math.cos(seed * 1.3);
    ywAuto += 0.30 * p * Math.sin(seed * 1.7);
    zwAuto += 0.24 * p * Math.sin(seed * 2.1 + sx);
    sutraPhase += 0.45 * p;
  }

  return {
    step,
    impulseRift,
    getState: () => state,
    getInfo: () => info,
    getLatent: () => z,
    getHistory: () => history.slice(),
    getMacros: () => ({ ...userMacro }),
    shiftScene,
    previousScene,
    nextScene,
    setUniverse,
    setVariation,
    stepVariation,
    setWarp,
    cycleWarp,
    setFuseMode,
    setFusePartner,
    setChorusActive,
    toggleChorus: () => setChorusActive(!chorus.active),
    setChorusWeight,
    setChorusVariation,
    getChorusVariation,
    setChorusMode,
    applyChorusPreset,
    toggleFuseMode: () => setFuseMode(!fuseMode && !savedFuseState),
    setPalette,
    setMacro,
    setEnsembleGain: (v) => { ensembleGain = clamp(num(v, 1.0), 0, 1.6); state.ensembleGain = ensembleGain; },
    getEnsembleGain: () => ensembleGain,
    setLocked,
    toggleLocked: () => setLocked(!locked),
    setReducedMotion,
    resetAuto,
    enterSanctuary,
    exitSanctuary,
    destroy() { next = null; },
  };
}
