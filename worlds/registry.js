// worlds/registry.js
// Canonical registry of all 40 Yantra Nalicht worlds (7 Sacred 4D Manifolds + 23 X-Visions
// + 10 Original Series worlds, each with 10 curated artistic editions = 400 visuals) and Neural Warp modes.

import { SACRED_EDITIONS } from './sacred-editions.js';
import { WORLDS as GLSL_A } from './glsl-pack-a.js';
import { WORLDS as GLSL_B } from './glsl-pack-b.js';
import { WORLDS as GLSL_C } from './glsl-pack-c.js';
import { WORLDS as THREE_A } from './three-pack-a.js';
import { WORLDS as THREE_B } from './three-pack-b.js';
import { WORLDS as GLSL_D } from './glsl-pack-d.js';
import { WORLDS as GLSL_E } from './glsl-pack-e.js';
import { WORLDS as THREE_C } from './three-pack-c.js';
import { WORLDS as THREE_D } from './three-pack-d.js';
import { WORLDS as GLSL_F } from './glsl-pack-f.js';
import { WORLDS as GLSL_G } from './glsl-pack-g.js';
import { WARP_MODES } from './neural-morph.js';

export { WARP_MODES };

const SACRED_BASE = [
  {
    id: 'cathedral',
    name: 'Cathedral Polychoron',
    short: 'Cathedral',
    renderer: 'sdf4d',
    group: 'sacred',
    defaultWarp: 0,
    macroBias: [0.62, 0.34, 0.50, 0.62],
    paletteAffinity: { 'obsidian-gold': 1.0, jalaseema: 0.6, 'rothko-ochre': 0.5, 'dichroic-prism': 0.35, 'abyssal-cyan': 0.3 },
    variations: [],
  },
  {
    id: 'energybody',
    name: 'Sacred Energybody',
    short: 'Energybody',
    renderer: 'sdf4d',
    group: 'sacred',
    defaultWarp: 0,
    macroBias: [0.50, 0.40, 0.46, 0.58],
    paletteAffinity: { jalaseema: 1.0, 'devi-crimson': 0.7, 'obsidian-gold': 0.6, 'abyssal-cyan': 0.4 },
    variations: [],
  },
  {
    id: 'glass',
    name: 'Hopf Dichroic Glass',
    short: 'Glass',
    renderer: 'sdf4d',
    group: 'sacred',
    defaultWarp: 0,
    macroBias: [0.44, 0.50, 0.56, 0.82],
    paletteAffinity: { 'dichroic-prism': 1.0, 'abyssal-cyan': 0.7, jalaseema: 0.5, 'obsidian-gold': 0.3 },
    variations: [],
  },
  {
    id: 'lotus',
    name: 'Kleinian Living Lotus',
    short: 'Lotus',
    renderer: 'sdf4d',
    group: 'sacred',
    defaultWarp: 0,
    macroBias: [0.70, 0.52, 0.60, 0.62],
    paletteAffinity: { 'nocturnal-flora': 0.9, 'devi-crimson': 0.8, 'dichroic-prism': 0.5, 'obsidian-gold': 0.4 },
    variations: [],
  },
  {
    id: 'expressionism',
    name: 'AbEx Monolith',
    short: 'AbEx',
    renderer: 'sdf4d',
    group: 'sacred',
    defaultWarp: 0,
    macroBias: [0.40, 0.36, 0.42, 0.50],
    paletteAffinity: { 'rothko-ochre': 1.0, 'devi-crimson': 0.6, 'obsidian-gold': 0.5, 'abyssal-cyan': 0.3 },
    variations: [],
  },
  {
    id: 'flora',
    name: 'Quantum Gyroid Flora',
    short: 'Flora',
    renderer: 'sdf4d',
    group: 'sacred',
    defaultWarp: 2,
    macroBias: [0.66, 0.58, 0.58, 0.60],
    paletteAffinity: { 'nocturnal-flora': 1.0, 'abyssal-cyan': 0.6, 'dichroic-prism': 0.5, jalaseema: 0.3 },
    variations: [],
  },
  {
    id: 'synthesis',
    name: 'Panini Synthesis',
    short: 'Synthesis',
    renderer: 'sdf4d',
    group: 'sacred',
    defaultWarp: 0,
    macroBias: [0.60, 0.56, 0.74, 0.68],
    paletteAffinity: { 'dichroic-prism': 0.7, 'abyssal-cyan': 0.7, 'obsidian-gold': 0.6, jalaseema: 0.5, 'devi-crimson': 0.4 },
    variations: [],
  },
];

// Curated warp affinities per X-Vision & Original Series world (0-5 Neural, 6-11 Creative)
const DEFAULT_WARP_BY_ID = {
  'glass-ribbons': 0,       // SIREN Neural Flow
  'chromatic-orb': 5,       // Spectral Phase-Vocoder
  'orbital-singularity': 3, // Conformal Mobius Warp
  'ascii-hypercube': 4,     // Neural Cellular Automata
  'conduit-weave': 4,       // Neural Cellular Automata
  'kinetic-tapestry': 4,    // Neural Cellular Automata
  'water-glint': 5,         // Spectral Phase-Vocoder
  'starburst-tunnel': 3,    // Conformal Mobius Warp
  'opart-strata': 5,        // Spectral Phase-Vocoder
  'spectral-salvo': 3,      // Conformal Mobius Warp
  'halftone-iris': 2,       // Turing Morphogenesis
  'toric-plasma': 1,        // Optimal Transport
  'signal-spires': 0,       // SIREN Neural Flow
  'murmuration': 1,         // Optimal Transport
  'catoptric': 0,           // SIREN Neural Flow
  'maurer-rose': 3,         // Conformal Mobius Warp
  'stardust-lotus': 1,      // Optimal Transport
  'ferrofluid-crown': 10,   // Carved Relief
  'caustic-cathedral': 8,   // Skyspace
  'kintsugi-plate': 6,      // Faced Mirrors
  'polariscope': 5,         // Spectral Phase-Vocoder
  'suminagashi': 1,         // Optimal Transport
  'chladni-sand': 2,        // Turing Morphogenesis
  'poincare-garden': 3,     // Conformal Mobius Warp
  'suspended-rain': 9,      // Loom
  'origami-vault': 11,      // Yantra Lock
  'glass-medusa': 0,        // SIREN Neural Flow
  'polyhedral-swarm': 1,    // Optimal Transport
  'archaic-citadel': 10,    // Carved Relief
  'celestial-draft': 11,    // Yantra Lock
  'glyph-melt': 2,          // Turing Morphogenesis
  'neon-unfold': 4,         // Neural Cellular Automata
  'veined-canopy': 0,       // SIREN Neural Flow
};

const RAW_X_WORLDS = [...GLSL_A, ...GLSL_B, ...GLSL_C, ...THREE_A, ...THREE_B];
const RAW_ORIGINAL_WORLDS = [...GLSL_D, ...GLSL_E, ...THREE_C];
const RAW_X_WORLDS_WAVE2 = [...THREE_D, ...GLSL_F, ...GLSL_G];

function normalizeWorld(w, index, group) {
  return Object.freeze({
    ...w,
    index,
    group,
    defaultWarp: Number.isInteger(DEFAULT_WARP_BY_ID[w.id]) ? DEFAULT_WARP_BY_ID[w.id] : (w.defaultWarp ?? 0),
    macroBias: Array.isArray(w.macroBias) && w.macroBias.length === 4 ? w.macroBias : [0.55, 0.48, 0.54, 0.64],
    paletteAffinity: w.paletteAffinity || { 'obsidian-gold': 0.6, 'dichroic-prism': 0.6, 'abyssal-cyan': 0.6, jalaseema: 0.5 },
  });
}

export const EKATVA_WORLDS = Object.freeze([
  ...SACRED_BASE.map((w, index) => Object.freeze({
    ...w,
    index,
    variations: Object.freeze(SACRED_EDITIONS[w.id] || []),
  })),
  ...RAW_X_WORLDS.map((w, i) => normalizeWorld(w, SACRED_BASE.length + i, 'x')),
  ...RAW_ORIGINAL_WORLDS.map((w, i) => normalizeWorld(w, SACRED_BASE.length + RAW_X_WORLDS.length + i, 'original')),
  ...RAW_X_WORLDS_WAVE2.map((w, i) => normalizeWorld(w, SACRED_BASE.length + RAW_X_WORLDS.length + RAW_ORIGINAL_WORLDS.length + i, 'x')),
]);

export const SACRED_WORLDS = Object.freeze(EKATVA_WORLDS.filter((w) => w.group === 'sacred'));
export const X_WORLDS = Object.freeze(EKATVA_WORLDS.filter((w) => w.group === 'x'));
export const ORIGINAL_WORLDS = Object.freeze(EKATVA_WORLDS.filter((w) => w.group === 'original'));
export const WORLD_COUNT = EKATVA_WORLDS.length;

const WORLD_BY_ID = new Map(EKATVA_WORLDS.map((w) => [w.id, w]));

export function getWorld(indexOrId) {
  if (typeof indexOrId === 'number') {
    const i = indexOrId | 0;
    return i >= 0 && i < EKATVA_WORLDS.length ? EKATVA_WORLDS[i] : null;
  }
  if (typeof indexOrId === 'string') {
    const k = indexOrId.trim().toLowerCase();
    if (WORLD_BY_ID.has(k)) return WORLD_BY_ID.get(k);
    const num = Number(k);
    if (k !== '' && Number.isInteger(num) && num >= 0 && num < EKATVA_WORLDS.length) return EKATVA_WORLDS[num];
  }
  return null;
}

export function resolveWorld(value) {
  if (value == null) return null;
  const key = String(value).trim().toLowerCase();
  if (!key) return null;
  if (key === 'auto' || key === 'all') return 'auto';
  if (key === 'sacred' || key === 'sacred4d') return 'sacred';
  if (key === 'x' || key === 'x-visions' || key === 'xvisions' || key === 'visions') return 'x';
  if (key === 'original' || key === 'originals') return 'original';
  const idx = Number(key);
  if (Number.isInteger(idx) && idx >= 0 && idx < EKATVA_WORLDS.length) return idx;
  if (key === 'abex') return 4;
  for (const w of EKATVA_WORLDS) {
    if (w.id === key || w.short.toLowerCase() === key || w.name.toLowerCase() === key) return w.index;
  }
  return null;
}

export function resolveWarpMode(value, availableModes = WARP_MODES) {
  if (value == null) return null;
  const key = String(value).trim().toLowerCase();
  if (!key) return null;
  if (key === 'auto') return 'auto';
  const idx = Number(key);
  if (Number.isInteger(idx) && idx >= 0 && idx < availableModes.length) return idx;
  const normalized = key.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  for (const m of availableModes) {
    const mid = m.id.toLowerCase();
    const mshort = m.short.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const mname = m.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (mid === normalized || mshort === normalized || mname === normalized) return m.index;
  }
  return null;
}

export function getVariation(worldIndex, varIndex) {
  const w = EKATVA_WORLDS[worldIndex];
  if (!w || !Array.isArray(w.variations) || !w.variations.length) return null;
  const i = Math.max(0, Math.min(w.variations.length - 1, varIndex | 0));
  return w.variations[i];
}

export function getRecommendedWarp(worldIndex) {
  const w = EKATVA_WORLDS[worldIndex];
  return w && Number.isInteger(w.defaultWarp) ? w.defaultWarp : 0;
}

// =========================================================================
// AUTHENTIC KINDRED PARALLELS (Opus 5.6 + Astra 6.3 mathematical & structural consensus)
// Strictly non-random: every entry shares an underlying geometric law, optical
// mechanism, or compositional architecture. Standalone worlds (signal-spires)
// are intentionally left unforced.
// Warp ids come from WARP_MODES (neural) or CREATIVE_MODES (creative-transitions.js).
// =========================================================================
export const KINDRED_PAIRS = Object.freeze([
  // Tier A: shared mathematical / topological construction laws
  { a: 'synthesis',  b: 'toric-plasma',    varB: 3, warp: 'transport', strength: 1.0,  relation: 'shared-dipole-sin2' },
  { a: 'glass',      b: 'toric-plasma',    varB: 1, warp: 'mobius',    strength: 1.0,  relation: 'linked-hopf-rings' },
  { a: 'lotus',      b: 'stardust-lotus',  varB: 1, warp: 'transport', strength: 1.0,  relation: 'twelvefold-rose-whorl' },
  { a: 'cathedral',  b: 'ascii-hypercube', varB: 1, warp: 'nca',       strength: 0.95, relation: 'four-d-polytope-slice' },
  { a: 'flora',      b: 'chromatic-orb',   varB: 4, warp: 'turing',    strength: 0.95, relation: 'cyclic-gyroid-field' },
  { a: 'flora',      b: 'conduit-weave',   varB: 0, warp: 'turing',    strength: 0.92, relation: 'quarter-arc-labyrinth' },
  { a: 'synthesis',  b: 'starburst-tunnel',varB: 4, warp: 'mobius',    strength: 0.90, relation: 'log-polar-spiral-fold' },
  // Tier B: deep structural / optical / calligraphic affinities
  { a: 'cathedral',  b: 'catoptric',       varB: 9, warp: 'skyspace',  strength: 0.88, relation: 'receding-ribbed-nave' },
  { a: 'glass',      b: 'glass-ribbons',   varB: 1, warp: 'siren',     strength: 0.88, relation: 'refractive-ribbon-shell' },
  { a: 'energybody', b: 'murmuration',     varB: 3, warp: 'transport', strength: 0.86, relation: 'opposed-double-helix' },
  { a: 'expressionism', b: 'opart-strata', varB: 3, warp: 'siren',     strength: 0.86, relation: 'directional-pigment-relief' },
  { a: 'lotus',      b: 'maurer-rose',     varB: 8, warp: 'yantra',    strength: 0.85, relation: 'twelve-lobe-harmonic-chord' },
  { a: 'starburst-tunnel', varA: 4, b: 'spectral-salvo', varB: 0, warp: 'mobius', strength: 0.92, relation: 'conformal-log-plane' },
  { a: 'maurer-rose', varA: 5, b: 'spectral-salvo', varB: 2, warp: 'spectral', strength: 0.88, relation: 'dual-frequency-lissajous' },
  { a: 'catoptric',  varA: 5, b: 'spectral-salvo', varB: 4, warp: 'skyspace', strength: 0.84, relation: 'recursive-arch-cloister' },
  // Tier C: gallery pairings, where the Creative Mode itself states the kinship
  { a: 'kinetic-tapestry', varA: 1, b: 'opart-strata', varB: 3, warp: 'loom', strength: 0.86, relation: 'warp-and-weft-stripes' },
  { a: 'catoptric',  varA: 8, b: 'halftone-iris', varB: 5, warp: 'mirrors', strength: 0.84, relation: 'mutual-gaze-reflection' },
  { a: 'expressionism', b: 'water-glint',  varB: 1, warp: 'diptych',   strength: 0.82, relation: 'luminous-color-field-panels' },
  { a: 'energybody', b: 'water-glint',     varB: 5, warp: 'relief',    strength: 0.80, relation: 'vertical-column-of-light' },
  // Tier D: Original Series mathematical & physical kinships
  { a: 'water-glint', varA: 8, b: 'caustic-cathedral', varB: 2, warp: 'spectral', strength: 0.94, relation: 'wave-slope-and-curvature' },
  { a: 'murmuration', varA: 6, b: 'ferrofluid-crown', varB: 0, warp: 'transport', strength: 0.94, relation: 'golden-angle-lattice' },
  { a: 'maurer-rose', varA: 8, b: 'chladni-sand', varB: 2, warp: 'spectral', strength: 0.93, relation: 'sixfold-cosine-mode' },
  { a: 'spectral-salvo', varA: 3, b: 'poincare-garden', varB: 0, warp: 'mobius', strength: 0.93, relation: 'conformal-tiling' },
  { a: 'orbital-singularity', varA: 4, b: 'suspended-rain', varB: 1, warp: 'loom', strength: 0.92, relation: 'whole-number-pendulums' },
  { a: 'glass', b: 'polariscope', varB: 4, warp: 'spectral', strength: 0.90, relation: 'phase-interference-colour' },
  { a: 'opart-strata', varA: 3, b: 'suminagashi', varB: 2, warp: 'siren', strength: 0.90, relation: 'raked-wet-pigment' },
  { a: 'starburst-tunnel', varA: 9, b: 'glass-medusa', varB: 5, warp: 'transport', strength: 0.86, relation: 'radial-bell-pulse' },
  { a: 'catoptric', varA: 9, b: 'origami-vault', varB: 0, warp: 'skyspace', strength: 0.85, relation: 'ribbed-vault-procession' },
  { a: 'opart-strata', varA: 8, b: 'kintsugi-plate', varB: 7, warp: 'mirrors', strength: 0.80, relation: 'shard-partition' },
  // Tier E: X-Visions Wave 2 structural & artistic kinships
  { a: 'polyhedral-swarm', varA: 0, b: 'murmuration', varB: 2, warp: 'transport', strength: 0.94, relation: 'volumetric-flocking-braid' },
  { a: 'polyhedral-swarm', varA: 1, b: 'toric-plasma', varB: 1, warp: 'transport', strength: 0.88, relation: 'helical-curl-stream' },
  { a: 'archaic-citadel', varA: 0, b: 'cathedral', varB: 0, warp: 'relief', strength: 0.95, relation: 'recursive-temple-polychoron' },
  { a: 'archaic-citadel', varA: 4, b: 'origami-vault', varB: 1, warp: 'skyspace', strength: 0.86, relation: 'stepped-architectural-relief' },
  { a: 'celestial-draft', varA: 0, b: 'energybody', varB: 0, warp: 'yantra', strength: 0.94, relation: 'symmetrical-sacred-axis' },
  { a: 'celestial-draft', varA: 1, b: 'maurer-rose', varB: 3, warp: 'yantra', strength: 0.90, relation: 'ruled-harmonic-chords' },
  { a: 'glyph-melt', varA: 0, b: 'halftone-iris', varB: 0, warp: 'turing', strength: 0.95, relation: 'halftone-ornament-dissolution' },
  { a: 'glyph-melt', varA: 1, b: 'opart-strata', varB: 0, warp: 'spectral', strength: 0.88, relation: 'multiscale-stamp-curtain' },
  { a: 'neon-unfold', varA: 0, b: 'conduit-weave', varB: 5, warp: 'nca', strength: 0.92, relation: 'luminous-cellular-circuitry' },
  { a: 'neon-unfold', varA: 8, b: 'kintsugi-plate', varB: 0, warp: 'mirrors', strength: 0.88, relation: 'voronoi-pod-partition' },
  { a: 'veined-canopy', varA: 0, b: 'lotus', varB: 0, warp: 'siren', strength: 0.94, relation: 'living-botanical-venation' },
  { a: 'veined-canopy', varA: 1, b: 'flora', varB: 0, warp: 'turing', strength: 0.91, relation: 'bioluminescent-cellular-flora' },
].map((entry) => Object.freeze(entry)));

export function getKindredPartners(worldIdOrIdx) {
  const w = getWorld(worldIdOrIdx);
  if (!w) return [];
  const out = [];
  for (const p of KINDRED_PAIRS) {
    if (p.a === w.id) {
      const other = getWorld(p.b);
      if (other) out.push({ partner: other, varIndex: p.varB ?? null, warpId: p.warp, strength: p.strength, relation: p.relation });
    } else if (p.b === w.id) {
      const other = getWorld(p.a);
      if (other) out.push({ partner: other, varIndex: p.varA ?? null, warpId: p.warp, strength: p.strength, relation: p.relation });
    }
  }
  return out;
}

export function findKindredPair(idOrIdxA, idOrIdxB) {
  const wa = getWorld(idOrIdxA);
  const wb = getWorld(idOrIdxB);
  if (!wa || !wb || wa.id === wb.id) return null;
  for (const p of KINDRED_PAIRS) {
    if ((p.a === wa.id && p.b === wb.id) || (p.a === wb.id && p.b === wa.id)) return p;
  }
  return null;
}
