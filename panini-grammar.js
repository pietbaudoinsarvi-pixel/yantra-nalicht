// panini-grammar.js
// True Neuro-Symbolic Ashtadhyayi Visual Compiler for Yantra Nalicht.
// Implements real formal principles from Panini's Ashtadhyayi (~500 BCE):
//   1. Authentic 14 Shiva-Sutras (Mahesvara Sutrani) with real algebraic expandPratyahara(start, marker)
//      selecting operator classes (aC=harmonic waves, iK=vortex cores, eC=prismatic diphthongs,
//      yaN=fluid glides, haL=crystalline/metallic ridges, jhaL=high-energy folds, saL=radiant aurora).
//   2. Multi-step Prakriya rule derivation with Adhikara (domain), Anuvrtti (grammatical carry-over),
//      Utsarga vs Apavada (specific exceptions overriding general rules), context-sensitive Sandhi
//      boundary rewriting (6.1.77 iko yan aci, 6.1.87 ad gunah, 6.1.88 vrddhir eci, 6.1.101 akah
//      savarne dirghah, 8.3.34 visarjaniyasya sah), and Lopa (1.1.60 adarsanam lopah: meaningful zero).
//   3. Scaled dot-product Neural Attention (Q*K^T / sqrt(8)) over formal Sutras driven by the online-
//      learning 8-D neural audio-visual latent state z + curiosity + learned user preference bias.
//   4. Live Hypernetwork Compiler emitting 16 continuous GPU SIREN weights (sirenW0..W3) + Lopa axis +
//      Karaka Universal Scene Tensor (Kartr, Karman, Karana, Adhikarana) for 3D Rust geometry, metals,
//      fluid dynamics, and nocturnal garden in grammatical unity, with ZERO-SNAP dual-genome morphing.

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
function lerpAngle(a, b, t) {
  let d = ((b - a) % TAU + TAU + Math.PI) % TAU - Math.PI;
  return ((a + d * t) % TAU + TAU) % TAU;
}
const INV_SQRT8 = 1 / Math.sqrt(8);

// =========================================================================
// 1. AUTHENTIC 14 SHIVA-SUTRAS (Mahesvara Sutrani) & PRATYAHARA ALGEBRA
// =========================================================================
// Each sutra ends with an `it` (anubandha) halant marker used to form compact Pratyahara sets.
export const SHIVA_SUTRAS_STRUCT = [
  { id: 1,  text: 'a-i-u-N',                 varnas: ['a', 'i', 'u'],                         it: 'N' },
  { id: 2,  text: 'r-l-K',                   varnas: ['r', 'l'],                              it: 'K' },
  { id: 3,  text: 'e-o-Ng',                  varnas: ['e', 'o'],                              it: 'Ng' },
  { id: 4,  text: 'ai-au-C',                 varnas: ['ai', 'au'],                            it: 'C' },
  { id: 5,  text: 'ha-ya-va-ra-T',           varnas: ['ha', 'ya', 'va', 'ra'],                it: 'T' },
  { id: 6,  text: 'la-N2',                   varnas: ['la'],                                  it: 'N2' },
  { id: 7,  text: 'nya-ma-nga-na-na-M',      varnas: ['nya', 'ma', 'nga', 'na', 'na2'],       it: 'M' },
  { id: 8,  text: 'jha-bha-Ny',              varnas: ['jha', 'bha'],                          it: 'Ny' },
  { id: 9,  text: 'gha-dha-dha-S',           varnas: ['gha', 'dha', 'dha2'],                  it: 'S' },
  { id: 10, text: 'ja-ba-ga-da-da-Sh',       varnas: ['ja', 'ba', 'ga', 'da', 'da2'],         it: 'Sh' },
  { id: 11, text: 'kha-pha-cha-tha-ca-ta-V', varnas: ['kha', 'pha', 'cha', 'tha', 'ca', 'ta'],it: 'V' },
  { id: 12, text: 'ka-pa-Y',                 varnas: ['ka', 'pa'],                            it: 'Y' },
  { id: 13, text: 'sa-sa-sa-R',              varnas: ['sha', 'ssa', 'sa'],                    it: 'R' },
  { id: 14, text: 'ha-L',                    varnas: ['ha2'],                                 it: 'L' },
];

export const SHIVA_SUTRAS = SHIVA_SUTRAS_STRUCT.map((s) => s.text);

// Sutra 1.1.71 (adir antyena saheta): expand any compact Pratyahara (startVarna, itMarker)
// into the exact algebraic Set of visual phonemes contained between them!
const PRATYAHARA_CACHE = new Map();
export function expandPratyahara(startVarna, itMarker) {
  const key = `${startVarna}+${itMarker}`;
  if (PRATYAHARA_CACHE.has(key)) return PRATYAHARA_CACHE.get(key);
  const out = new Set();
  let collecting = false;
  for (let i = 0; i < SHIVA_SUTRAS_STRUCT.length; i++) {
    const s = SHIVA_SUTRAS_STRUCT[i];
    for (let j = 0; j < s.varnas.length; j++) {
      const v = s.varnas[j];
      if (!collecting && v === startVarna) collecting = true;
      if (collecting) out.add(v);
    }
    if (collecting && s.it === itMarker) break;
  }
  PRATYAHARA_CACHE.set(key, out);
  return out;
}

// Canonical Pratyahara operator sets derived directly via 1.1.71
export const PRATYAHARAS = {
  aC:   expandPratyahara('a', 'C'),   // All vowels -> continuous wave & harmonic fields
  aK:   expandPratyahara('a', 'K'),   // Simple vowels -> resonant standing cores
  iK:   expandPratyahara('i', 'K'),   // High/liquid vowels -> spiral & vortex kernels
  eC:   expandPratyahara('e', 'C'),   // Diphthongs -> prismatic dispersion & caustics
  yaN:  expandPratyahara('ya', 'N2'), // Semivowels -> fluid glide & conformal flow
  haL:  expandPratyahara('ha', 'L'),  // All consonants -> crystalline, metallic & sacred lattices
  jhaL: expandPratyahara('jha', 'L'), // Obstruents + sibilants -> kinetic/chiral lightning folds
  saL:  expandPratyahara('sha', 'L'), // Sibilants + breath -> radiant aurora & stardust shimmer
};

// =========================================================================
// 2. DHATU-PATHA (ROOTS), PRATYAYAS (SUFFIXES), CHANDAS (METERS), RASAS
//    Each morpheme carries authentic terminal/initial phonemes for true Sandhi,
//    plus an 8-D semantic key vector for Neural Prakriya Attention!
// =========================================================================
export const DHATUS = [
  { id: 0, name: '√Spanda', desc: 'Caustic Wave Interference',     initV: 'sa', endV: 'a',  key: [ 0.35,  0.55,  0.30,  0.50,  0.10,  0.75,  0.60,  0.35] },
  { id: 1, name: '√Cakra',  desc: 'Recursive Mandala Lattice',     initV: 'ca', endV: 'a',  key: [ 0.30,  0.65,  0.55,  0.45,  0.15,  0.92,  0.50,  0.30] },
  { id: 2, name: '√Ksetra', desc: 'Voronoi Crystal & Kintsugi',    initV: 'ka', endV: 'i',  key: [ 0.85,  0.25,  0.20,  0.60,  0.25,  0.65,  0.35,  0.40] },
  { id: 3, name: '√Nadi',   desc: 'Bioluminescent Silk Filaments', initV: 'na', endV: 'i',  key: [ 0.15,  0.70,  0.15,  0.85, -0.35,  0.60,  0.65, -0.10] },
  { id: 4, name: '√Vajra',  desc: 'Hyperbolic Prism Tessellation', initV: 'va', endV: 'ai', key: [ 0.45,  0.60,  0.88, -0.15,  0.82,  0.80,  0.72,  0.85] },
  { id: 5, name: '√Sunya',  desc: 'Quantum Standing Rings',        initV: 'sha',endV: 'u',  key: [ 0.88,  0.15, -0.25,  0.55, -0.45,  0.45,  0.40, -0.25] },
  { id: 6, name: '√Tejas',  desc: 'Solar Aurora Curtains',         initV: 'ta', endV: 'e',  key: [-0.10,  0.95,  0.42,  0.72,  0.10,  0.58,  0.88,  0.55] },
  { id: 7, name: '√Padma',  desc: 'Phyllotaxis Sacred Lotus',      initV: 'pa', endV: 'o',  key: [ 0.10,  0.75, -0.05,  0.92, -0.40,  0.72,  0.55, -0.15] },
];

export const PRATYAYAS = [
  { id: 0, name: '-Sama',      desc: 'Laminar Cosmic Drift',        initV: 'sa', key: [ 0.40,  0.30, -0.35,  0.70, -0.50,  0.30,  0.45, -0.35] },
  { id: 1, name: '-Mandala',   desc: 'N-Fold Mirror Kaleidoscope',  initV: 'ma', key: [ 0.25,  0.65,  0.40,  0.55,  0.05,  0.95,  0.55,  0.25] },
  { id: 2, name: '-Kundalini', desc: 'Log-Polar Infinite Spiral',   initV: 'i',  key: [ 0.35,  0.60,  0.82,  0.35,  0.40,  0.80,  0.78,  0.72] },
  { id: 3, name: '-Bindu',     desc: 'Conformal Mobius Inversion',  initV: 'u',  key: [ 0.72,  0.45,  0.30,  0.40,  0.25,  0.88,  0.42,  0.35] },
  { id: 4, name: '-Tandava',   desc: 'Bipolar Dipole Vortex',       initV: 'ai', key: [ 0.55,  0.50,  0.92,  0.10,  0.78,  0.72,  0.70,  0.90] },
  { id: 5, name: '-Meru',      desc: '3D Perspective Cathedral',    initV: 'e',  key: [ 0.60,  0.72,  0.50,  0.62,  0.20,  0.78,  0.85,  0.48] },
];

export const SANDHIS = [
  { id: 0, name: 'Guna-Sandhi',    sutra: '6.1.87 ad gunah',           desc: 'Harmonic Interference Product' },
  { id: 1, name: 'Vrddhi-Sandhi',  sutra: '6.1.88 vrddhir eci',        desc: 'Nested Coordinate Domain-Warp' },
  { id: 2, name: 'Yan-Sandhi',     sutra: '6.1.77 iko yan aci',        desc: 'Chiral Fluid Glide-Curl Fold' },
  { id: 3, name: 'Visarga-Sandhi', sutra: '8.3.34 visarjaniyasya sah', desc: 'Spectral Prismatic Caustic Split' },
];

export const CHANDAS = [
  { id: 0, name: 'Gayatri',  meter: 8,  p: 3, q: 5, key: [ 0.50,  0.40, -0.20,  0.80, -0.40,  0.50,  0.40, -0.20] },
  { id: 1, name: 'Tristubh', meter: 11, p: 4, q: 7, key: [ 0.35,  0.65,  0.55,  0.45,  0.20,  0.85,  0.65,  0.45] },
  { id: 2, name: 'Anustubh', meter: 16, p: 5, q: 8, key: [ 0.20,  0.75,  0.85,  0.15,  0.65,  0.75,  0.80,  0.75] },
];

export const RASAS = [
  { id: 0, name: 'Santa',   vec: [0.62, 0.28, 0.78, 0.25], key: [ 0.85,  0.20, -0.55,  0.70, -0.65,  0.35,  0.45, -0.60] },
  { id: 1, name: 'Srngara', vec: [0.92, 0.34, 0.86, 0.72], key: [ 0.15,  0.65,  0.10,  0.92, -0.35,  0.58,  0.55,  0.05] },
  { id: 2, name: 'Vira',    vec: [0.08, 0.24, 0.90, 0.92], key: [ 0.65,  0.55,  0.75,  0.60,  0.20,  0.62,  0.72,  0.78] },
  { id: 3, name: 'Adbhuta', vec: [0.48, 0.56, 0.94, 0.42], key: [ 0.20,  0.88,  0.48,  0.25,  0.45,  0.90,  0.85,  0.38] },
  { id: 4, name: 'Raudra',  vec: [0.02, 0.20, 0.96, 0.95], key: [ 0.72,  0.35,  0.92,  0.20,  0.75,  0.55,  0.60,  0.95] },
  { id: 5, name: 'Karuna',  vec: [0.72, 0.30, 0.72, 0.45], key: [ 0.55,  0.35, -0.25,  0.78, -0.45,  0.48,  0.52, -0.30] },
  { id: 6, name: 'Hasya',   vec: [0.34, 0.78, 0.92, 0.65], key: [-0.15,  0.92,  0.62,  0.45,  0.38,  0.76,  0.75,  0.28] },
  { id: 7, name: 'Bhakti',  vec: [0.12, 0.38, 0.88, 0.85], key: [ 0.45,  0.62,  0.15,  0.90, -0.30,  0.68,  0.58,  0.15] },
];

// =========================================================================
// 3. FORMAL ASHTADHYAYI RULEBOOK (Utsarga, Apavada, Sandhi, Lopa, Karaka)
// =========================================================================
// Priority ordering enforces Panini's Apavada-shastra (specific exceptions override general rules)
// and 1.4.2 (vipratisedhe param karyam: later/higher-priority rule wins on conflict).
export const ASHTADHYAYI_RULES = [
  {
    ref: '1.1.60', name: 'adarsanam lopah', kind: 'lopa', priority: 95,
    desc: 'Meaningful zero: elides surface clutter into obsidian chiaroscuro while preserving hidden symmetry gravity',
    key: [ 0.88, -0.20, -0.45,  0.40, -0.50,  0.55,  0.30, -0.45],
    match: (ctx) => ctx.vak < 0.38 || (ctx.rasaIdx === 0 && ctx.z[0] > 0.32),
  },
  {
    ref: '6.1.77', name: 'iko yan aci', kind: 'sandhi', priority: 88,
    desc: 'Context-sensitive Sandhi: when an iK core meets an aC wave, the boundary rewrites into liquid yaN glide curl',
    key: [ 0.35,  0.55,  0.65,  0.45,  0.35,  0.82,  0.60,  0.45],
    match: (ctx) => PRATYAHARAS.iK.has(ctx.endV) && (PRATYAHARAS.aC.has(ctx.nextV) || PRATYAHARAS.yaN.has(ctx.nextV)),
  },
  {
    ref: '6.1.88', name: 'vrddhir eci', kind: 'apavada', priority: 92,
    desc: 'Apavada strengthening: prismatic eC diphthong + Vaikhari energy elevates lattice into crystalline Vrddhi warp',
    key: [ 0.25,  0.82,  0.78,  0.20,  0.68,  0.85,  0.82,  0.80],
    match: (ctx) => PRATYAHARAS.eC.has(ctx.endV) || PRATYAHARAS.eC.has(ctx.nextV) || ctx.vak > 0.78,
  },
  {
    ref: '6.1.87', name: 'ad gunah', kind: 'sandhi', priority: 70,
    desc: 'Utsarga harmonic Sandhi: fuses root and suffix into resonant golden-mean interference',
    key: [ 0.30,  0.60,  0.25,  0.75, -0.15,  0.72,  0.55,  0.20],
    match: (ctx) => ctx.endV === 'a' || PRATYAHARAS.aK.has(ctx.endV),
  },
  {
    ref: '6.1.101', name: 'akah savarne dirghah', kind: 'utsarga', priority: 74,
    desc: 'Coalescence of kindred waves into deep long standing harmonics and cathedral stillness',
    key: [ 0.70,  0.45, -0.15,  0.80, -0.45,  0.62,  0.75, -0.15],
    match: (ctx) => PRATYAHARAS.aK.has(ctx.endV) && PRATYAHARAS.aK.has(ctx.nextV),
  },
  {
    ref: '8.3.34', name: 'visarjaniyasya sah', kind: 'sandhi', priority: 84,
    desc: 'Visarga-sibilant dispersion: splits boundary light into spectral rainbow caustics & thin-film fringes',
    key: [-0.05,  0.90,  0.52,  0.30,  0.58,  0.78,  0.75,  0.48],
    match: (ctx) => PRATYAHARAS.saL.has(ctx.initV) || PRATYAHARAS.saL.has(ctx.nextV),
  },
  {
    ref: '1.4.2', name: 'vipratisedhe param karyam', kind: 'apavada', priority: 96,
    desc: 'Conflict-resolution Apavada: when a loud drop collides with Santa stillness, channels obsidian-gold lightning instead of whiteout',
    key: [ 0.65,  0.15,  0.85,  0.35,  0.60,  0.70,  0.55,  0.92],
    match: (ctx) => (ctx.isDrop && (ctx.rasaIdx === 0 || ctx.rasaIdx === 5)) || (ctx.z[7] > 0.62 && ctx.z[0] > 0.42),
  },
  {
    ref: '1.4.54', name: 'svatantrah karta', kind: 'karaka', priority: 68,
    desc: 'Kartr governance: binds 3D Rust Yantra torsion, symmetry order, and Chladni harmonics to the active Sutra',
    key: [ 0.40,  0.58,  0.55,  0.50,  0.25,  0.88,  0.65,  0.45],
    match: () => true,
  },
];

function dot8(a, b) {
  let s = 0;
  for (let i = 0; i < 8; i++) s += (a[i] || 0) * (b[i] || 0);
  return s;
}

function makeRng(seed = 108432) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) / 4294967296);
  };
}

// Compute a 4-channel Pratyahara operator balance [aC_wave, haL_crystal, yaN_glide, eC_prism]
function computePratyaharaMask(dA, dB, pr, sandhiIdx) {
  const phonemes = [dA.initV, dA.endV, dB.initV, dB.endV, pr.initV];
  let ac = 0.22, hal = 0.22, yan = 0.18, ec = 0.18;
  for (let i = 0; i < phonemes.length; i++) {
    const v = phonemes[i];
    if (PRATYAHARAS.aC.has(v)) ac += 0.22;
    if (PRATYAHARAS.haL.has(v)) hal += 0.22;
    if (PRATYAHARAS.yaN.has(v)) yan += 0.26;
    if (PRATYAHARAS.eC.has(v)) ec += 0.28;
    if (PRATYAHARAS.jhaL.has(v)) hal += 0.12;
    if (PRATYAHARAS.saL.has(v)) ec += 0.14;
  }
  if (sandhiIdx === 2) yan += 0.35;
  if (sandhiIdx === 3) ec += 0.35;
  if (sandhiIdx === 1) hal += 0.28;
  if (sandhiIdx === 0) ac += 0.28;
  return [clamp(ac, 0.1, 1.0), clamp(hal, 0.1, 1.0), clamp(yan, 0.1, 1.0), clamp(ec, 0.1, 1.0)];
}

export function createPaniniGrammar(initialSeed = 108432) {
  const rng = makeRng(initialSeed);

  // Current active GPU genome (4 x vec4) + Previous GPU genome for ZERO-SNAP cross-morph
  const pA = new Float32Array([6, 1, 2, 1]);
  const pB = new Float32Array([12, 2.4, 0.62, 1.0]);
  const pC = new Float32Array([0.52, 0.46, 0.88, 0.48]);
  const pD = new Float32Array([11, 1.37, 0.72, 0.55]);

  const prevA = new Float32Array(pA);
  const prevB = new Float32Array(pB);
  const prevC = new Float32Array(pC);
  const prevD = new Float32Array(pD);

  // Live 16-Parameter GPU SIREN Hypernetwork Weights (4 x vec4) + previous for ZERO-SNAP morphing!
  // sirenW0: [freqX, freqY, phaseCurl, radialHarmonic]
  // sirenW1: [layer1MixA, layer1MixB, crossFeedback, foldGain]
  // sirenW2: [pratyaharaAC, pratyaharaHaL, pratyaharaYaN, pratyaharaEC]
  // sirenW3: [sirenBlend, spectralSplit, chiaroscuroDepth, curiositySpark]
  const sirenW0 = new Float32Array([3.2, 2.7, 0.85, 1.45]);
  const sirenW1 = new Float32Array([0.62, -0.48, 0.54, 0.78]);
  const sirenW2 = new Float32Array([0.66, 0.58, 0.44, 0.52]);
  const sirenW3 = new Float32Array([0.48, 0.42, 0.55, 0.25]);

  const prevSirenW0 = new Float32Array(sirenW0);
  const prevSirenW1 = new Float32Array(sirenW1);
  const prevSirenW2 = new Float32Array(sirenW2);
  const prevSirenW3 = new Float32Array(sirenW3);

  // Lopa (1.1.60 adarsanam lopah: Meaningful Zero):
  // [axisAngleRad, lopaStrength(0..1), symmetryFold(3..12), mode(0=binduVoid, 1=meridianLens, 2=obsidianArc)]
  const lopaVec = new Float32Array([0.0, 0.28, 6.0, 0.0]);
  const prevLopaVec = new Float32Array(lopaVec);

  // Anuvrtti (grammatical carry-over memory across Sutras so compositions evolve narratively!)
  const anuvrtti = {
    prevDhatuA: 6,
    prevRasa: 3,
    prevChandas: 1,
    activeDomain: 'Vaikhari-Adhikara',
    carryStrength: 0.42,
    streak: 0,
  };

  let sutraMorph = 1.0;
  let morphDur = 3.8;

  let dhatuAIdx = 6;
  let dhatuBIdx = 1;
  let pratyayaIdx = 2;
  let sandhiIdx = 1;
  let chandasIdx = 1;
  let rasaIdx = 3;
  let shivaIdx = 0;
  let symN = 12;
  let gunaGrade = 0.65; // 0=Lopa(Zero), 0.33=Mula, 0.66=Guna, 1.0=Vrddhi
  let sutraText = '√Tejas ∘ -Kundalini(12) +Vrddhi-Sandhi √Cakra · Adbhuta [Tristubh]';
  let prakriyaTrace = '6.1.88 vrddhir eci -> 1.4.54 svatantrah karta';
  let firedRules = ['6.1.88 vrddhir eci', '1.4.54 svatantrah karta'];
  let generationCount = 1;
  let sinceCompose = 0;

  // 64-composition structural novelty memory
  const history = [];
  const SYM_CHOICES = [5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 24];

  function structuralDistance(cand, old) {
    let d = 0;
    if (cand.dA !== old.dA) d += 2.2;
    if (cand.dB !== old.dB) d += 1.6;
    if (cand.pr !== old.pr) d += 2.0;
    if (cand.sa !== old.sa) d += 1.4;
    if (cand.ra !== old.ra) d += 1.2;
    if (cand.ch !== old.ch) d += 0.6;
    return d;
  }

  // Scaled dot-product Neural Attention over a list of morphemes with Anuvrtti continuity + novelty penalty
  function attentionPick(items, zVec, { excludeIdx = -1, anuvrttiIdx = -1, anuvrttiBonus = 0, temp = 0.42, prefBias = null, biasOffset = 0 } = {}) {
    const scores = new Float32Array(items.length);
    let maxS = -1e9;
    for (let i = 0; i < items.length; i++) {
      if (i === excludeIdx) { scores[i] = -1e9; continue; }
      let sc = zVec ? dot8(zVec, items[i].key) * INV_SQRT8 : 0.2;
      if (i === anuvrttiIdx) sc += anuvrttiBonus;
      if (prefBias) sc += clamp(prefBias[(biasOffset + i) % prefBias.length] || 0, -0.8, 0.8) * 0.55;
      // Mild curiosity jitter so attention never gets trapped in a single local minimum
      sc += (rng() - 0.5) * 0.34;
      scores[i] = sc;
      if (sc > maxS) maxS = sc;
    }
    let sumExp = 0;
    const probs = new Float32Array(items.length);
    for (let i = 0; i < items.length; i++) {
      if (scores[i] < -1e8) { probs[i] = 0; continue; }
      const e = Math.exp((scores[i] - maxS) / Math.max(0.12, temp));
      probs[i] = e;
      sumExp += e;
    }
    let r = rng() * sumExp;
    for (let i = 0; i < items.length; i++) {
      r -= probs[i];
      if (r <= 0) return i;
    }
    return 0;
  }

  function snapshotForZeroSnap() {
    const curM = sutraMorph * sutraMorph * (3 - 2 * sutraMorph);
    if (curM < 0.5) {
      for (let i = 0; i < 4; i++) {
        prevB[i] = lerp(prevB[i], pB[i], curM);
        prevC[i] = lerp(prevC[i], pC[i], curM);
        prevD[i] = lerp(prevD[i], pD[i], curM);
      }
    } else {
      prevA.set(pA);
      for (let i = 0; i < 4; i++) {
        prevB[i] = lerp(prevB[i], pB[i], curM);
        prevC[i] = lerp(prevC[i], pC[i], curM);
        prevD[i] = lerp(prevD[i], pD[i], curM);
      }
    }
    // Always interpolate continuous SIREN weights & Lopa vector (shortest circular arc for angle!)
    prevLopaVec[0] = lerpAngle(prevLopaVec[0], lopaVec[0], curM);
    for (let i = 0; i < 4; i++) {
      prevSirenW0[i] = lerp(prevSirenW0[i], sirenW0[i], curM);
      prevSirenW1[i] = lerp(prevSirenW1[i], sirenW1[i], curM);
      prevSirenW2[i] = lerp(prevSirenW2[i], sirenW2[i], curM);
      prevSirenW3[i] = lerp(prevSirenW3[i], sirenW3[i], curM);
      if (i > 0) prevLopaVec[i] = lerp(prevLopaVec[i], lopaVec[i], curM);
    }
    sutraMorph = 0.0;
  }

  function composeNextSutra(z = null, music = null, vak = 0.72, neuralMeta = null) {
    generationCount++;
    sinceCompose = 0;
    snapshotForZeroSnap();

    const zVec = z || [0.35, 0.55, 0.35, 0.55, 0.15, 0.70, 0.55, 0.30];
    const curiosity = clamp(neuralMeta?.curiosity ?? 0.32, 0.05, 1.0);
    const prefBias = neuralMeta?.prefBias || null;
    const isDrop = !!(music && music.active && music.dropPulse > 0.65);
    morphDur = isDrop ? 2.3 : lerp(4.4, 3.0, curiosity);

    // -----------------------------------------------------------------
    // PRAKRIYA STEP 1: Neural Attention + 64-History Novelty Selection
    // -----------------------------------------------------------------
    // Anuvrtti carries over Rasa or Dhātu ~35% of the time for narrative continuity,
    // unless curiosity is high or streak >= 2.
    const carryAnuvrtti = anuvrtti.streak < 2 && curiosity < 0.72;
    const temp = lerp(0.28, 0.58, curiosity);

    let bestCand = null;
    let bestScore = -1e9;
    for (let c = 0; c < 12; c++) {
      const dA = attentionPick(DHATUS, zVec, {
        anuvrttiIdx: carryAnuvrtti ? anuvrtti.prevDhatuA : -1,
        anuvrttiBonus: 0.14,
        temp, prefBias, biasOffset: 0,
      });
      const dB = attentionPick(DHATUS, zVec, {
        excludeIdx: dA,
        temp: temp * 1.15, prefBias, biasOffset: 8,
      });
      const pr = attentionPick(PRATYAYAS, zVec, { temp, prefBias, biasOffset: 16 });
      const ra = attentionPick(RASAS, zVec, {
        anuvrttiIdx: carryAnuvrtti ? anuvrtti.prevRasa : -1,
        anuvrttiBonus: 0.22,
        temp, prefBias, biasOffset: 22,
      });
      const ch = attentionPick(CHANDAS, zVec, { temp: temp * 1.1 });

      // Preliminary phoneme-boundary Sandhi (will be formally rewritten in Prakriya Step 2!)
      const endV = DHATUS[dA].endV;
      const nextV = PRATYAYAS[pr].initV;
      let sa = 0;
      if (PRATYAHARAS.iK.has(endV) && (PRATYAHARAS.aC.has(nextV) || PRATYAHARAS.yaN.has(nextV))) sa = 2; // iko yan aci
      else if (PRATYAHARAS.eC.has(endV) || PRATYAHARAS.eC.has(nextV)) sa = 1; // vrddhir eci
      else if (PRATYAHARAS.saL.has(DHATUS[dA].initV) || PRATYAHARAS.saL.has(nextV)) sa = 3; // visarjaniyasya sah
      else sa = 0; // ad gunah

      const cand = { dA, dB, pr, sa, ra, ch };
      let minDist = 10.0;
      for (let i = 0; i < history.length; i++) {
        const recency = i >= history.length - 12 ? 1.55 : 0.72;
        const dist = structuralDistance(cand, history[i]) / recency;
        if (dist < minDist) minDist = dist;
      }
      const attnFit = (dot8(zVec, DHATUS[dA].key) + dot8(zVec, PRATYAYAS[pr].key) + dot8(zVec, RASAS[ra].key)) * INV_SQRT8;
      const score = minDist * (0.95 + curiosity * 0.55) + attnFit * 0.72 + rng() * 0.25;
      if (score > bestScore) {
        bestScore = score;
        bestCand = cand;
      }
    }

    dhatuAIdx = bestCand.dA;
    dhatuBIdx = bestCand.dB;
    pratyayaIdx = bestCand.pr;
    sandhiIdx = bestCand.sa;
    rasaIdx = bestCand.ra;
    chandasIdx = bestCand.ch;

    // -----------------------------------------------------------------
    // PRAKRIYA STEP 2: Authentic Ashtadhyayi Rule Chain & Apavada Overrides
    // -----------------------------------------------------------------
    const dAObj = DHATUS[dhatuAIdx];
    const dBObj = DHATUS[dhatuBIdx];
    const prObj = PRATYAYAS[pratyayaIdx];
    const ctx = {
      z: zVec, vak, isDrop,
      dhatuAIdx, dhatuBIdx, pratyayaIdx, sandhiIdx, rasaIdx, chandasIdx,
      initV: dAObj.initV, endV: dAObj.endV, nextV: prObj.initV,
    };

    // Score & sort applicable rules by Panini priority (Apavada > Utsarga) + Neural Attention
    const matched = [];
    for (let i = 0; i < ASHTADHYAYI_RULES.length; i++) {
      const rule = ASHTADHYAYI_RULES[i];
      if (!rule.match(ctx)) continue;
      const attn = dot8(zVec, rule.key) * INV_SQRT8;
      matched.push({ rule, score: rule.priority + attn * 14.0 });
    }
    matched.sort((a, b) => b.score - a.score);

    const trace = [];
    let apavadaObsidianLightning = false;
    let lopaTriggered = false;
    let dirghaStanding = false;
    let sandhiLocked = false;

    for (let i = 0; i < Math.min(4, matched.length); i++) {
      const r = matched[i].rule;
      trace.push(`${r.ref} ${r.name}`);
      if (r.ref === '1.4.2') {
        // Highest-priority Apavada: locks Vrddhi obsidian-gold lightning so lower rules cannot overwrite it
        apavadaObsidianLightning = true;
        if (!sandhiLocked) { sandhiIdx = 1; sandhiLocked = true; }
      } else if (r.ref === '1.1.60') {
        lopaTriggered = true;
      } else if (r.ref === '6.1.77') {
        if (!sandhiLocked) { sandhiIdx = 2; sandhiLocked = true; } // iko yan aci -> liquid glide curl
      } else if (r.ref === '6.1.88') {
        if (!sandhiLocked) { sandhiIdx = 1; sandhiLocked = true; } // vrddhir eci -> crystalline dispersion warp
      } else if (r.ref === '8.3.34') {
        if (!sandhiLocked) { sandhiIdx = 3; sandhiLocked = true; } // visarjaniyasya sah -> spectral split
      } else if (r.ref === '6.1.87') {
        if (!sandhiLocked) { sandhiIdx = 0; sandhiLocked = true; } // ad gunah -> harmonic interference
      } else if (r.ref === '6.1.101') {
        dirghaStanding = true;
      }
    }
    firedRules = trace;
    prakriyaTrace = trace.join(' -> ');

    // Update Anuvrtti memory
    if (dhatuAIdx === anuvrtti.prevDhatuA || rasaIdx === anuvrtti.prevRasa) {
      anuvrtti.streak++;
    } else {
      anuvrtti.streak = 0;
    }
    anuvrtti.prevDhatuA = dhatuAIdx;
    anuvrtti.prevRasa = rasaIdx;
    anuvrtti.prevChandas = chandasIdx;
    anuvrtti.activeDomain = vak < 0.25 ? 'Para-Adhikara' : vak < 0.52 ? 'Pasyanti-Adhikara' : vak < 0.78 ? 'Madhyama-Adhikara' : 'Vaikhari-Adhikara';

    // Select Shiva-Sutra index aligned to the active phoneme class (not blind +1!)
    shivaIdx = (dhatuAIdx + sandhiIdx * 3 + (lopaTriggered ? 13 : 0)) % SHIVA_SUTRAS.length;
    // Symmetry count guided by Chandas meter & neural complexity
    const symBaseIdx = Math.floor(clamp((zVec[5] * 0.5 + 0.5) * SYM_CHOICES.length + (rng() - 0.5) * 3, 0, SYM_CHOICES.length - 1));
    symN = SYM_CHOICES[symBaseIdx];

    history.push({ dA: dhatuAIdx, dB: dhatuBIdx, pr: pratyayaIdx, sa: sandhiIdx, ra: rasaIdx, ch: chandasIdx });
    if (history.length > 64) history.shift();

    // -----------------------------------------------------------------
    // PRAKRIYA STEP 3: Compile Symbolic Genome + 16-Param GPU SIREN Weights + Lopa
    // -----------------------------------------------------------------
    const rasa = RASAS[rasaIdx];
    const pitchShift = music && music.active ? (music.dominantPitch / 12) * 0.28 : rng() * 0.22;
    gunaGrade = clamp(0.14 + vak * 0.86 + (apavadaObsidianLightning ? 0.22 : 0) - (lopaTriggered ? 0.22 : 0), 0.06, 1.0);

    pA[0] = dhatuAIdx;
    pA[1] = dhatuBIdx;
    pA[2] = pratyayaIdx;
    pA[3] = sandhiIdx;

    pB[0] = symN;
    pB[1] = (dirghaStanding ? 1.35 : 1.75) + clamp(zVec[5] * 0.5 + 0.5, 0, 1) * 1.95 + rng() * 0.45;
    pB[2] = clamp(0.38 + (zVec[2] * 0.25 + 0.25) + rng() * 0.28, 0.25, 1.0);
    pB[3] = clamp(0.22 + gunaGrade * 1.55, 0.10, 1.95);

    pC[0] = apavadaObsidianLightning ? 0.11 : ((rasa.vec[0] + pitchShift) % 1.0);
    pC[1] = apavadaObsidianLightning ? 0.24 : clamp(rasa.vec[1] + (rng() - 0.5) * 0.16, 0.18, 0.85);
    pC[2] = rasa.vec[2];
    pC[3] = apavadaObsidianLightning ? 0.94 : rasa.vec[3];

    pD[0] = CHANDAS[chandasIdx].meter;
    pD[1] = (pD[1] + 1.6180339 + rng() * 3.14159) % 62.8318;
    pD[2] = 0.52 + rng() * 0.48;
    pD[3] = clamp(0.28 + gunaGrade * 0.80, 0.12, 1.18);

    // Real Pratyahara operator mask from the active phonemes
    const pMask = computePratyaharaMask(dAObj, dBObj, prObj, sandhiIdx);

    // Compile live 2-layer GPU SIREN Hypernetwork weights directly from Prakriya + z!
    sirenW0[0] = 2.2 + CHANDAS[chandasIdx].p * 0.55 + clamp(zVec[5], -1, 1) * 0.85; // freqX
    sirenW0[1] = 2.0 + CHANDAS[chandasIdx].q * 0.42 + clamp(zVec[6], -1, 1) * 0.75; // freqY
    sirenW0[2] = (sandhiIdx === 2 ? 1.65 : 0.65) + clamp(zVec[2], -1, 1) * 0.70;     // phaseCurl (yaN glide boosts curl!)
    sirenW0[3] = (dirghaStanding ? 0.95 : 1.65) + (symN / 24.0) * 1.80;              // radialHarmonic

    sirenW1[0] = clamp(zVec[0] * 0.65 + (pMask[0] - 0.5) * 0.9, -1.2, 1.2);          // neuron mix A
    sirenW1[1] = clamp(zVec[1] * 0.65 - (pMask[1] - 0.5) * 0.9, -1.2, 1.2);          // neuron mix B
    sirenW1[2] = clamp(0.35 + pMask[2] * 0.55 + curiosity * 0.35, 0.15, 1.25);       // recurrent feedback warp
    sirenW1[3] = clamp(0.45 + gunaGrade * 0.85 + (apavadaObsidianLightning ? 0.4 : 0), 0.25, 1.65); // fold gain

    sirenW2[0] = pMask[0]; // aC wave weight
    sirenW2[1] = pMask[1]; // haL crystal/metal ridge weight
    sirenW2[2] = pMask[2]; // yaN fluid glide weight
    sirenW2[3] = pMask[3]; // eC prismatic dispersion weight

    sirenW3[0] = clamp(0.36 + curiosity * 0.34 + (zVec[5] * 0.14), 0.24, 0.82);      // live SIREN hypernet blend
    sirenW3[1] = clamp(0.24 + pMask[3] * 0.65 + (sandhiIdx === 3 ? 0.28 : 0), 0.12, 1.0); // spectral caustic split
    sirenW3[2] = clamp(0.38 + (apavadaObsidianLightning ? 0.42 : 0) + (lopaTriggered ? 0.32 : 0) + (1.0 - vak) * 0.35, 0.25, 1.0); // chiaroscuro depth
    sirenW3[3] = curiosity;

    // Lopa (1.1.60 meaningful zero): invisible symmetry axis / obsidian negative-fill gravity lens
    lopaVec[0] = (pD[1] * 0.5) % (Math.PI * 2);
    lopaVec[1] = lopaTriggered
      ? clamp(0.58 + (1.0 - vak) * 0.36, 0.45, 0.95)
      : clamp(0.16 + (apavadaObsidianLightning ? 0.34 : 0) + (1.0 - vak) * 0.22, 0.10, 0.68);
    lopaVec[2] = Math.max(3, Math.min(12, Math.round(symN * 0.5)));
    lopaVec[3] = lopaTriggered ? 1.0 : (apavadaObsidianLightning ? 2.0 : 0.0);

    const lopaTag = lopaTriggered ? ' · Lopa' : (apavadaObsidianLightning ? ' · Apavada' : '');
    sutraText = `${dAObj.name} ∘ ${prObj.name}(${symN}) +${SANDHIS[sandhiIdx].name} ${dBObj.name} · ${rasa.name} [${CHANDAS[chandasIdx].name}${lopaTag}]`;
    return getState();
  }

  function step(dt, z = null, music = null, vak = 0.72, neuralMeta = null) {
    if (!dt || dt <= 0) return getState();
    sinceCompose += dt;
    if (sutraMorph < 1.0) {
      sutraMorph = Math.min(1.0, sutraMorph + dt / Math.max(0.6, morphDur));
    }

    const hasMusic = !!(music && music.active && music.section !== 'still');
    const isDrop = hasMusic && music.dropPulse > 0.84 && sinceCompose > 4.6;
    const isChord = hasMusic && music.harmonicPulse > 0.46 && sinceCompose > 9.0;
    const curiosity = clamp(neuralMeta?.curiosity ?? 0.3, 0, 1);
    const cadence = hasMusic ? lerp(15.5, 11.5, curiosity) : lerp(19.0, 14.0, curiosity);
    if (isDrop || isChord || sinceCompose > cadence) {
      composeNextSutra(z, music, vak, neuralMeta);
    }

    // Continuous living Guna / Vrddhi ladder driven by Vak manifestation level & music
    const targetGuna = hasMusic
      ? clamp(0.12 + vak * 0.74 + music.energy * 0.24 + music.dropPulse * 0.18, 0.06, 1.0)
      : clamp(0.10 + vak * 0.85, 0.06, 0.98);
    gunaGrade = lerp(gunaGrade, targetGuna, clamp(dt * 3.0, 0.02, 0.25));

    const pB3Target = clamp(0.16 + gunaGrade * 1.62, 0.08, 1.95);
    pB[3] = lerp(pB[3], pB3Target, clamp(dt * 3.2, 0.02, 0.25));
    pD[3] = lerp(pD[3], clamp(0.18 + gunaGrade * 0.85 + (hasMusic ? music.kickPulse * 0.20 : 0), 0.10, 1.25), clamp(dt * 4.0, 0.02, 0.3));
    pC[0] = (pC[0] + dt * (0.004 + (hasMusic ? music.harmonicChange * 0.030 : 0.002))) % 1.0;

    // Live breathing of SIREN phase curl & Lopa gravitational axis
    if (z) {
      sirenW0[2] = lerp(sirenW0[2], clamp(0.55 + z[2] * 0.65 + (sandhiIdx === 2 ? 0.55 : 0), -1.4, 2.2), clamp(dt * 2.0, 0.01, 0.15));
      sirenW3[2] = lerp(sirenW3[2], clamp(0.32 + (1.0 - vak) * 0.48 + (z[0] * 0.18), 0.22, 0.98), clamp(dt * 2.2, 0.01, 0.15));
      lopaVec[0] = (lopaVec[0] + dt * (0.04 + clamp(z[2] * 0.08, -0.02, 0.14))) % (Math.PI * 2);
    }

    return getState();
  }

  function getState() {
    const ch = CHANDAS[chandasIdx];
    const rasa = RASAS[rasaIdx];
    const easedMorph = sutraMorph * sutraMorph * (3 - 2 * sutraMorph);

    // Interpolated continuous SIREN & Lopa outputs for smooth zero-snap streaming
    const curSirenW0 = [
      lerp(prevSirenW0[0], sirenW0[0], easedMorph),
      lerp(prevSirenW0[1], sirenW0[1], easedMorph),
      lerp(prevSirenW0[2], sirenW0[2], easedMorph),
      lerp(prevSirenW0[3], sirenW0[3], easedMorph),
    ];
    const curSirenW1 = [
      lerp(prevSirenW1[0], sirenW1[0], easedMorph),
      lerp(prevSirenW1[1], sirenW1[1], easedMorph),
      lerp(prevSirenW1[2], sirenW1[2], easedMorph),
      lerp(prevSirenW1[3], sirenW1[3], easedMorph),
    ];
    const curSirenW2 = [
      lerp(prevSirenW2[0], sirenW2[0], easedMorph),
      lerp(prevSirenW2[1], sirenW2[1], easedMorph),
      lerp(prevSirenW2[2], sirenW2[2], easedMorph),
      lerp(prevSirenW2[3], sirenW2[3], easedMorph),
    ];
    const curSirenW3 = [
      lerp(prevSirenW3[0], sirenW3[0], easedMorph),
      lerp(prevSirenW3[1], sirenW3[1], easedMorph),
      lerp(prevSirenW3[2], sirenW3[2], easedMorph),
      lerp(prevSirenW3[3], sirenW3[3], easedMorph),
    ];
    const curLopaVec = [
      lerpAngle(prevLopaVec[0], lopaVec[0], easedMorph),
      lerp(prevLopaVec[1], lopaVec[1], easedMorph),
      lerp(prevLopaVec[2], lopaVec[2], easedMorph),
      lopaVec[3],
    ];

    // Karaka Universal Scene Tensor: one unified Panini derivation sculpts 3D Geometry, Metals, Fluid & Garden!
    const karaka = {
      // Kartr (Agent): primary 3D Rust Yantra harmonics & torsion
      kartr: {
        harmonicP: ch.p + (sandhiIdx === 1 ? 1 : 0),
        harmonicQ: ch.q + (pratyayaIdx % 3),
        torsionBias: (sandhiIdx === 2 ? 0.26 : 0.11) + gunaGrade * 0.18,
        symN,
      },
      // Karman (Object): 4D hyperW curvature & relief breath
      karman: {
        curvatureBias: (pratyayaIdx === 3 ? 0.24 : pratyayaIdx === 4 ? -0.20 : 0.08) * clamp(gunaGrade * 1.35, 0.2, 1.35),
        reliefScale: 0.92 + gunaGrade * 0.18,
      },
      // Karana (Instrument): physical metallurgy & fluid dynamics alchemy
      karana: {
        metalPhaseShift: (curSirenW2[3] - 0.4) * 0.85 + (gunaGrade - 0.5) * 0.65,
        metalScaleMul: 0.86 + curSirenW2[1] * 0.34,
        metalSpanMul: 0.85 + gunaGrade * 0.35,
        fluidVorticityMul: 0.85 + curSirenW2[2] * 0.45,
      },
      // Adhikarana (Locus): chiaroscuro container & Lopa negative-space restraint
      adhikarana: {
        chiaroscuroDepth: curSirenW3[2],
        lopaStrength: curLopaVec[1],
        domain: anuvrtti.activeDomain,
      },
    };

    return {
      pA, pB, pC, pD,
      prevA, prevB, prevC, prevD,
      sirenW0: curSirenW0,
      sirenW1: curSirenW1,
      sirenW2: curSirenW2,
      sirenW3: curSirenW3,
      lopaVec: curLopaVec,
      sutraMorph: easedMorph,
      gunaGrade,
      sutra: sutraText,
      prakriyaTrace,
      firedRules,
      shivaSutra: SHIVA_SUTRAS[shivaIdx],
      anuvrttiDomain: anuvrtti.activeDomain,
      generation: generationCount,
      dhatuA: DHATUS[dhatuAIdx].name,
      dhatuB: DHATUS[dhatuBIdx].name,
      pratyaya: PRATYAYAS[pratyayaIdx].name,
      sandhi: SANDHIS[sandhiIdx].name,
      rasa: rasa.name,
      rasaWarmth: rasa.vec[3],
      chandas: ch.name,
      karaka,
      // Backward-compatible alias for existing callers
      geomSandhi: {
        harmonicP: karaka.kartr.harmonicP,
        harmonicQ: karaka.kartr.harmonicQ,
        torsionBias: karaka.kartr.torsionBias,
        curvatureBias: karaka.karman.curvatureBias,
        complexityGrade: gunaGrade,
      },
    };
  }

  // Initial authentic derivation so Prakriya & SIREN weights start fully populated on frame 1!
  composeNextSutra(null, null, 0.72, null);
  sutraMorph = 1.0;

  return {
    step,
    composeNextSutra,
    getState,
    expandPratyahara,
  };
}
