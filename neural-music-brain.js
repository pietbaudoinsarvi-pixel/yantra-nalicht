// neural-music-brain.js
// Real 3-Layer Recurrent Neural Audio-Visual Embedding Network (24 -> 16 -> 8) + Softmax Type Selector
// + Dual-Background GPU SIREN Neural Fusion Conductor for Yantra Nalicht.
//
// Maps live 24-D psychoacoustic & harmonic MIR features from music-reactor.js into an 8-D latent
// Musical Soul Embedding z = [depth, radiance, kinetic, warmth, glitch, complexity, expansion, tension],
// which continuously drives EVERY shader parameter AND intelligently selects TYPES across:
//   - 3D Worlds (all 10 categories)
//   - Line Characters (17 styles)
//   - Fluid Dynamics (10 modes)
//   - Metal & Surface Materials (9 metals)
//   - Living Layers (Quantum Spirit Flowers, Kinetic Tunnels, Sacred Pantheon, Lingas)
//   - Dual Neural Background Fusions (any 2 of 37 backgrounds interwoven via GPU SIREN gating!)

import { createPaniniGrammar } from './panini-grammar.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

// Panini Infinite Generative Grammar (mode 38) + 8 Neural Backgrounds (30..37) + iconic worlds
export const NEURAL_BG_CATALOG = [
  { mode: 38, id: 'panini-sutra',     name: 'Panini Infinite Sutra',    proto: [ 0.35,  0.65,  0.45,  0.55,  0.25,  0.90,  0.65,  0.45] },
  { mode: 30, id: 'neural-abyss',     name: 'Bioluminescent Abyss',     proto: [ 0.85,  0.25,  0.10,  0.40, -0.30,  0.30,  0.50, -0.10] },
  { mode: 31, id: 'neural-aurora',    name: 'Solar Aurora Veil',        proto: [-0.20,  0.92,  0.25,  0.55, -0.35,  0.65,  0.70,  0.20] },
  { mode: 32, id: 'neural-mandala',   name: 'Sacred Mandala Lattice',   proto: [ 0.30,  0.60,  0.35,  0.65, -0.15,  0.88,  0.40,  0.10] },
  { mode: 33, id: 'neural-quantum',   name: 'Quantum Interference',     proto: [ 0.25,  0.55,  0.65, -0.10,  0.55,  0.85,  0.60,  0.50] },
  { mode: 34, id: 'neural-kintsugi',  name: 'Obsidian Kintsugi Gold',   proto: [ 0.90,  0.30,  0.15,  0.75, -0.20,  0.35,  0.20,  0.30] },
  { mode: 35, id: 'neural-nebula',    name: 'Prismatic Nebular Silk',   proto: [-0.15,  0.88,  0.20,  0.70, -0.25,  0.78,  0.85,  0.05] },
  { mode: 36, id: 'neural-cybergrid', name: 'Cybernetic Grid',          proto: [ 0.65,  0.20,  0.90, -0.45,  0.85,  0.40,  0.65,  0.75] },
  { mode: 37, id: 'neural-lotus',     name: 'Celestial Lotus Sanctum',  proto: [ 0.10,  0.75, -0.15,  0.92, -0.55,  0.55,  0.45, -0.20] },
  { mode: 26, id: 'dichroic-cube',    name: 'Dichroic Crystal Cube',    proto: [ 0.20,  0.80,  0.55,  0.10,  0.45,  0.75,  0.55,  0.55] },
  { mode: 28, id: 'color-braid-ring', name: 'Color Braid Warp',         proto: [-0.10,  0.78,  0.45,  0.30,  0.25,  0.95,  0.65,  0.35] },
  { mode: 20, id: 'pxl-strata',       name: 'PXLPSHR Strata',           proto: [ 0.45,  0.15,  0.78, -0.35,  0.92,  0.60,  0.40,  0.68] },
  { mode: 22, id: 'pxl-ferrofluid',   name: 'Obsidian Ferrofluid',      proto: [ 0.88,  0.05,  0.70, -0.20,  0.68,  0.50,  0.35,  0.72] },
  { mode: 14, id: 'hex-prism',        name: 'Hexeosis Hex Prism',       proto: [ 0.35,  0.40,  0.94, -0.30,  0.65,  0.60,  0.80,  0.82] },
  { mode: 17, id: 'hex-dot-cathedral',name: 'Dot Cathedral Tunnel',     proto: [ 0.15,  0.70,  0.86,  0.10,  0.40,  0.72,  0.85,  0.60] },
  { mode: 10, id: 'cathedral-glass',  name: 'Rose Cathedral Glass',     proto: [ 0.25,  0.68,  0.30,  0.72, -0.10,  0.80,  0.50,  0.20] },
  { mode: 9,  id: 'cobalt-trance',    name: 'Cobalt Trance Mandala',    proto: [ 0.45,  0.48,  0.82,  0.05,  0.45,  0.70,  0.60,  0.65] },
  // 20 Computer-Generated Visual Masters (modes 39..58, lazy-compiled across 4 families)
  { mode: 39, id: 'master-anadol',       name: 'Refik Anadol · Data Pigment',     proto: [ 0.55,  0.78,  0.42,  0.62, -0.10,  0.86,  0.74,  0.35] },
  { mode: 40, id: 'master-horsthuis',    name: 'Julius Horsthuis · Mandelbox',    proto: [ 0.82,  0.36,  0.18,  0.76, -0.35,  0.90,  0.48,  0.15] },
  { mode: 41, id: 'master-entangled',    name: 'Entangled Others · Neural Coral', proto: [ 0.25,  0.82,  0.24,  0.84, -0.30,  0.72,  0.78,  0.10] },
  { mode: 42, id: 'master-lomas',        name: 'Andy Lomas · Morphogenesis',      proto: [ 0.40,  0.68,  0.15,  0.88, -0.42,  0.76,  0.54,  0.05] },
  { mode: 43, id: 'master-buyukberber',  name: 'Can Buyukberber · Morphospace',   proto: [ 0.48,  0.74,  0.68,  0.28,  0.34,  0.92,  0.76,  0.54] },
  { mode: 44, id: 'master-ikeda',        name: 'Ryoji Ikeda · Datamatics',        proto: [ 0.52,  0.10,  0.92, -0.68,  0.98,  0.54,  0.44,  0.86] },
  { mode: 45, id: 'master-kurokawa',     name: 'Ryoichi Kurokawa · Subassemblies',proto: [ 0.78,  0.22,  0.80, -0.38,  0.88,  0.64,  0.46,  0.78] },
  { mode: 46, id: 'master-quayola',      name: 'Quayola · Faceted Sculpture',     proto: [ 0.62,  0.52,  0.28,  0.70,  0.12,  0.84,  0.52,  0.24] },
  { mode: 47, id: 'master-akten',        name: 'Memo Akten · Harmonic Pendulum',  proto: [ 0.28,  0.76,  0.54,  0.58,  0.08,  0.94,  0.72,  0.42] },
  { mode: 48, id: 'master-zhestkov',     name: 'Maxim Zhestkov · Sphere Wave',    proto: [ 0.84,  0.48,  0.58,  0.34,  0.32,  0.78,  0.62,  0.58] },
  { mode: 49, id: 'master-simonaa',      name: 'Simon Alexander-Adams · PolyChrome',proto: [ 0.30,  0.88,  0.64,  0.40,  0.38,  0.88,  0.84,  0.52] },
  { mode: 50, id: 'master-nervous',      name: 'Nervous System · Hyphae Coral',   proto: [ 0.36,  0.64,  0.20,  0.86, -0.24,  0.80,  0.58,  0.12] },
  { mode: 51, id: 'master-barri',        name: 'Tarik Barri · Versum Space',      proto: [ 0.22,  0.86,  0.62,  0.46,  0.26,  0.82,  0.90,  0.48] },
  { mode: 52, id: 'master-kwok',         name: 'Raven Kwok · Quadtree Automata',  proto: [ 0.44,  0.24,  0.84, -0.44,  0.92,  0.74,  0.50,  0.74] },
  { mode: 53, id: 'master-xordev',       name: 'XorDev · Volumetric Alchemy',     proto: [ 0.64,  0.72,  0.76,  0.16,  0.56,  0.90,  0.82,  0.72] },
  { mode: 54, id: 'master-quilez',       name: 'Inigo Quilez · SDF Raymarch',     proto: [ 0.56,  0.66,  0.38,  0.68,  0.06,  0.92,  0.68,  0.32] },
  { mode: 55, id: 'master-maotik',       name: 'Maotik · Wave Lattice Tunnel',    proto: [ 0.58,  0.56,  0.82,  0.08,  0.54,  0.78,  0.76,  0.68] },
  { mode: 56, id: 'master-griggs',       name: 'Lee Griggs · XGen Topography',    proto: [ 0.72,  0.54,  0.46,  0.44,  0.48,  0.86,  0.56,  0.40] },
  { mode: 57, id: 'master-kirklewski',   name: 'Ksawery Kirklewski · LED Matrix', proto: [ 0.46,  0.62,  0.90, -0.18,  0.78,  0.72,  0.80,  0.82] },
  { mode: 58, id: 'master-elekktronaut', name: 'Bileam Tschepe · Curl Feedback',  proto: [ 0.34,  0.84,  0.72,  0.32,  0.42,  0.86,  0.88,  0.62] },
  { mode: 59, id: 'master-jaenam',       name: 'Jae · Glass Ribbons Dispersion',  proto: [ 0.24,  0.90,  0.56,  0.42,  0.36,  0.92,  0.78,  0.48] },
  // Wave 2 · 9 Curated X Visual Pioneers (modes 60..68) + 5 Abstract Expressionism Neural Fields (modes 69..73)
  { mode: 60, id: 'master-degribeauval', name: 'Degribeauval · Toric Magnetic',   proto: [ 0.74,  0.66,  0.54,  0.56,  0.14,  0.94,  0.70,  0.48] },
  { mode: 61, id: 'master-esipunk',      name: 'ESpunk · Eye-Cell Op-Art Orb',    proto: [ 0.36,  0.64,  0.92, -0.24,  0.76,  0.80,  0.84,  0.78] },
  { mode: 62, id: 'master-aganvogh',     name: 'aGANVogh · Orbital Disc Sweep',   proto: [ 0.28,  0.84,  0.44,  0.68, -0.06,  0.92,  0.74,  0.34] },
  { mode: 63, id: 'master-drugondragon', name: 'DrugonDragon · Cyber Spires',     proto: [ 0.80,  0.34,  0.72, -0.16,  0.68,  0.66,  0.52,  0.66] },
  { mode: 64, id: 'master-opia',         name: 'OPIA · ASCII Crystal Matrix',     proto: [ 0.48,  0.28,  0.88, -0.52,  0.96,  0.68,  0.56,  0.80] },
  { mode: 65, id: 'master-zerobcd',      name: '0xbcd · Murmuration Eclipse',     proto: [ 0.60,  0.62,  0.48,  0.66, -0.18,  0.90,  0.76,  0.38] },
  { mode: 66, id: 'master-joeryba',      name: 'Joe Ryba · Catoptric Frames',     proto: [ 0.78,  0.38,  0.32,  0.44,  0.36,  0.86,  0.40,  0.28] },
  { mode: 67, id: 'master-mcwhae',       name: 'Andrew McWhae · Truchet Loom',    proto: [ 0.30,  0.78,  0.66,  0.30,  0.52,  0.88,  0.72,  0.52] },
  { mode: 68, id: 'master-ralenarc',     name: 'RalenArc · Chevron Tapestry',     proto: [ 0.56,  0.60,  0.42,  0.58,  0.28,  0.84,  0.54,  0.36] },
  { mode: 69, id: 'abex-kandinsky',      name: 'Kandinsky · Point-Line-Plane',    proto: [ 0.26,  0.88,  0.58,  0.64,  0.12,  0.96,  0.82,  0.46] },
  { mode: 70, id: 'abex-dekooning',      name: 'De Kooning · Gestural Impasto',   proto: [ 0.70,  0.54,  0.84,  0.22,  0.62,  0.74,  0.78,  0.80] },
  { mode: 71, id: 'abex-pollock',        name: 'Pollock · Fractal Drip-Web',      proto: [ 0.58,  0.66,  0.90,  0.04,  0.74,  0.78,  0.86,  0.86] },
  { mode: 72, id: 'abex-rothko',         name: 'Rothko · Color-Field Veil',       proto: [ 0.88,  0.42, -0.32,  0.92, -0.58,  0.48,  0.42, -0.28] },
  { mode: 73, id: 'abex-richter',        name: 'Richter & Af Klint · Squeegee',   proto: [ 0.54,  0.72,  0.52,  0.54,  0.34,  0.86,  0.68,  0.44] },
  // Ekatva · 6 Unified Screen-Filling 4D Raymarched Space-Objects (modes 74..79)
  { mode: 74, id: 'ekatva-polychoron',         name: 'Ekatva · 4D Polychoron',        proto: [ 0.76,  0.56,  0.48,  0.64,  0.18,  0.96,  0.68,  0.44] },
  { mode: 75, id: 'ekatva-gyroid-yantra',      name: 'Ekatva · Gyroid-Yantra',        proto: [ 0.58,  0.74,  0.44,  0.76,  0.04,  0.96,  0.74,  0.38] },
  { mode: 76, id: 'ekatva-hopf-crystal',       name: 'Ekatva · 4D Hopf Crystal',      proto: [ 0.34,  0.88,  0.58,  0.46,  0.32,  0.94,  0.84,  0.50] },
  { mode: 77, id: 'ekatva-kleinian-lotus',     name: 'Ekatva · Kleinian Lotus',       proto: [ 0.68,  0.66,  0.26,  0.84, -0.22,  0.92,  0.64,  0.24] },
  { mode: 78, id: 'ekatva-abex-monolith',      name: 'Ekatva · AbEx Monolith',        proto: [ 0.72,  0.52,  0.70,  0.36,  0.48,  0.86,  0.66,  0.64] },
  { mode: 79, id: 'ekatva-energy-singularity', name: 'Ekatva · Energy Singularity',   proto: [ 0.84,  0.48,  0.12,  0.88, -0.34,  0.92,  0.58,  0.16] },
  { mode: 80, id: 'ekatva-neural-dna',         name: 'Ekatva · Algorithmic Style DNA',proto: [ 0.62,  0.78,  0.56,  0.64,  0.22,  0.98,  0.86,  0.54] },
];

// Non-Ekatva backdrops for neural background pairing (keeps wireframe intact on non-Ekatva worlds)
const NEURAL_BG_BACKDROPS = NEURAL_BG_CATALOG.filter(e => e.mode < 73.5);

// Aesthetic 8-D Prototypes for Line Characters, Fluid Modes, Metal Surfaces & Worlds
const LINE_PROTOS = [
  { id: 'nalicht',          proto: [ 0.40,  0.50,  0.10,  0.80, -0.40,  0.40,  0.30,  0.00] },
  { id: 'goudgravure',      proto: [ 0.55,  0.45, -0.10,  0.85, -0.50,  0.55,  0.20, -0.10] },
  { id: 'sterrenstof',      proto: [-0.20,  0.88,  0.20,  0.55, -0.25,  0.65,  0.75,  0.05] },
  { id: 'sterrentuin',      proto: [ 0.10,  0.65, -0.05,  0.90, -0.45,  0.55,  0.50, -0.10] },
  { id: 'neon-laser',       proto: [ 0.30,  0.45,  0.92, -0.40,  0.72,  0.45,  0.78,  0.82] },
  { id: 'cobalt-trance',    proto: [ 0.50,  0.40,  0.84,  0.00,  0.45,  0.68,  0.65,  0.62] },
  { id: 'cathedral-glass',  proto: [ 0.25,  0.72,  0.25,  0.70, -0.10,  0.82,  0.50,  0.25] },
  { id: 'pxl-crt',          proto: [ 0.45,  0.15,  0.82, -0.45,  0.95,  0.55,  0.45,  0.75] },
  { id: 'dichroic-crystal', proto: [ 0.15,  0.90,  0.55,  0.15,  0.40,  0.78,  0.65,  0.55] },
  { id: 'color-braid',      proto: [-0.15,  0.82,  0.48,  0.30,  0.28,  0.96,  0.70,  0.38] },
  { id: 'chroma-sfeer',     proto: [ 0.20,  0.58,  0.75, -0.10,  0.65,  0.70,  0.62,  0.60] },
  { id: 'linga-bhairavi',   proto: [ 0.78,  0.35,  0.42,  0.75,  0.10,  0.45,  0.45,  0.65] },
  { id: 'dhyanalinga',      proto: [ 0.88,  0.15, -0.35,  0.72, -0.60,  0.35,  0.25, -0.30] },
];

const FLUID_PROTOS = [
  { id: 'inkt-water',     proto: [ 0.25,  0.45,  0.10,  0.80, -0.35,  0.50,  0.45, -0.10] },
  { id: 'plasma',         proto: [ 0.45,  0.55,  0.90, -0.20,  0.68,  0.65,  0.82,  0.80] },
  { id: 'nevel',          proto: [-0.15,  0.82, -0.05,  0.75, -0.40,  0.62,  0.78, -0.15] },
  { id: 'vloeibaar-goud', proto: [ 0.65,  0.55,  0.28,  0.82, -0.20,  0.50,  0.48,  0.25] },
  { id: 'chroma-sfeer',   proto: [ 0.25,  0.62,  0.78, -0.25,  0.82,  0.78,  0.65,  0.65] },
  { id: 'hexapool',       proto: [ 0.45,  0.25,  0.72, -0.40,  0.88,  0.60,  0.40,  0.58] },
  { id: 'wierook',        proto: [ 0.35,  0.35, -0.35,  0.78, -0.60,  0.35,  0.35, -0.35] },
  { id: 'dhyanalinga',    proto: [ 0.88,  0.20, -0.25,  0.68, -0.55,  0.35,  0.25, -0.25] },
  { id: 'linga-bhairavi', proto: [ 0.82,  0.35,  0.55,  0.65,  0.20,  0.48,  0.55,  0.72] },
];

const METAL_PROTOS = [
  { id: 'uit',            proto: [ 0.00,  0.40,  0.20,  0.60, -0.10,  0.30,  0.50,  0.00] },
  { id: 'bismut',         proto: [ 0.25,  0.82,  0.55,  0.15,  0.52,  0.86,  0.65,  0.48] },
  { id: 'chroom',         proto: [ 0.45,  0.55,  0.75, -0.30,  0.76,  0.55,  0.58,  0.65] },
  { id: 'damast',         proto: [ 0.72,  0.35,  0.15,  0.82, -0.30,  0.50,  0.30,  0.15] },
  { id: 'titanium',       proto: [ 0.35,  0.68,  0.65,  0.10,  0.38,  0.72,  0.62,  0.45] },
  { id: 'smederij',       proto: [ 0.86,  0.10,  0.20,  0.45,  0.15,  0.30,  0.20,  0.30] },
  { id: 'dhyanalinga',    proto: [ 0.90,  0.15, -0.30,  0.65, -0.55,  0.30,  0.20, -0.25] },
  { id: 'linga-bhairavi', proto: [ 0.78,  0.35,  0.45,  0.72,  0.15,  0.45,  0.45,  0.62] },
];

const WORLD_PROTOS = [
  { id: 'sriyantra',             proto: [ 0.40,  0.72,  0.25,  0.85, -0.35,  0.82,  0.55,  0.15] },
  { id: 'dhyanalinga',           proto: [ 0.90,  0.20, -0.40,  0.78, -0.65,  0.35,  0.25, -0.35] },
  { id: 'linga-bhairavi',        proto: [ 0.82,  0.38,  0.50,  0.72,  0.15,  0.52,  0.55,  0.72] },
  { id: 'sterrentuin-hof',       proto: [ 0.05,  0.70, -0.10,  0.94, -0.50,  0.60,  0.55, -0.15] },
  { id: 'dichroic-cube-yantra',  proto: [ 0.25,  0.88,  0.55,  0.15,  0.45,  0.80,  0.62,  0.55] },
  { id: 'dichroic-prism-vault',  proto: [ 0.30,  0.84,  0.62,  0.20,  0.38,  0.86,  0.72,  0.58] },
  { id: 'color-braid-yantra',    proto: [-0.15,  0.85,  0.48,  0.32,  0.28,  0.96,  0.72,  0.38] },
  { id: 'pxl-strata',            proto: [ 0.50,  0.20,  0.82, -0.40,  0.94,  0.62,  0.48,  0.75] },
  { id: 'pxl-ferrofluid',        proto: [ 0.88,  0.12,  0.74, -0.25,  0.72,  0.55,  0.40,  0.74] },
  { id: 'pxl-twirl-veins',       proto: [ 0.35,  0.42,  0.86, -0.20,  0.86,  0.74,  0.65,  0.72] },
  { id: 'hexeosis-hex-prism',    proto: [ 0.40,  0.45,  0.95, -0.35,  0.68,  0.62,  0.82,  0.84] },
  { id: 'hexeosis-dot-cathedral',proto: [ 0.20,  0.74,  0.88,  0.10,  0.42,  0.76,  0.86,  0.62] },
  { id: 'tesseract-4d',          proto: [ 0.35,  0.62,  0.70, -0.10,  0.55,  0.90,  0.78,  0.50] },
  { id: 'calabi-yau-6d',         proto: [ 0.10,  0.78,  0.42,  0.40,  0.20,  0.94,  0.80,  0.28] },
  { id: 'nataraja-tandava',      proto: [ 0.65,  0.55,  0.76,  0.68,  0.15,  0.72,  0.70,  0.70] },
  { id: 'tibet-mandala',         proto: [ 0.45,  0.60,  0.22,  0.80, -0.25,  0.85,  0.52,  0.15] },
  { id: 'pantheon-levend',       proto: [ 0.50,  0.52,  0.18,  0.86, -0.30,  0.78,  0.55,  0.12] },
  { id: 'brihadisvara-vimana',   proto: [ 0.72,  0.42,  0.05,  0.84, -0.45,  0.68,  0.38,  0.05] },
  { id: 'master-anadol',         proto: [ 0.55,  0.78,  0.42,  0.62, -0.10,  0.86,  0.74,  0.35] },
  { id: 'master-horsthuis',      proto: [ 0.82,  0.36,  0.18,  0.76, -0.35,  0.90,  0.48,  0.15] },
  { id: 'master-entangled',      proto: [ 0.25,  0.82,  0.24,  0.84, -0.30,  0.72,  0.78,  0.10] },
  { id: 'master-lomas',          proto: [ 0.40,  0.68,  0.15,  0.88, -0.42,  0.76,  0.54,  0.05] },
  { id: 'master-buyukberber',    proto: [ 0.48,  0.74,  0.68,  0.28,  0.34,  0.92,  0.76,  0.54] },
  { id: 'master-ikeda',          proto: [ 0.52,  0.10,  0.92, -0.68,  0.98,  0.54,  0.44,  0.86] },
  { id: 'master-kurokawa',       proto: [ 0.78,  0.22,  0.80, -0.38,  0.88,  0.64,  0.46,  0.78] },
  { id: 'master-quayola',        proto: [ 0.62,  0.52,  0.28,  0.70,  0.12,  0.84,  0.52,  0.24] },
  { id: 'master-akten',          proto: [ 0.28,  0.76,  0.54,  0.58,  0.08,  0.94,  0.72,  0.42] },
  { id: 'master-zhestkov',       proto: [ 0.84,  0.48,  0.58,  0.34,  0.32,  0.78,  0.62,  0.58] },
  { id: 'master-simonaa',        proto: [ 0.30,  0.88,  0.64,  0.40,  0.38,  0.88,  0.84,  0.52] },
  { id: 'master-nervous',        proto: [ 0.36,  0.64,  0.20,  0.86, -0.24,  0.80,  0.58,  0.12] },
  { id: 'master-barri',          proto: [ 0.22,  0.86,  0.62,  0.46,  0.26,  0.82,  0.90,  0.48] },
  { id: 'master-kwok',           proto: [ 0.44,  0.24,  0.84, -0.44,  0.92,  0.74,  0.50,  0.74] },
  { id: 'master-xordev',         proto: [ 0.64,  0.72,  0.76,  0.16,  0.56,  0.90,  0.82,  0.72] },
  { id: 'master-quilez',         proto: [ 0.56,  0.66,  0.38,  0.68,  0.06,  0.92,  0.68,  0.32] },
  { id: 'master-maotik',         proto: [ 0.58,  0.56,  0.82,  0.08,  0.54,  0.78,  0.76,  0.68] },
  { id: 'master-griggs',         proto: [ 0.72,  0.54,  0.46,  0.44,  0.48,  0.86,  0.56,  0.40] },
  { id: 'master-kirklewski',     proto: [ 0.46,  0.62,  0.90, -0.18,  0.78,  0.72,  0.80,  0.82] },
  { id: 'master-elekktronaut',   proto: [ 0.34,  0.84,  0.72,  0.32,  0.42,  0.86,  0.88,  0.62] },
  { id: 'master-jaenam',         proto: [ 0.24,  0.90,  0.56,  0.42,  0.36,  0.92,  0.78,  0.48] },
  { id: 'master-degribeauval',   proto: [ 0.74,  0.66,  0.54,  0.56,  0.14,  0.94,  0.70,  0.48] },
  { id: 'master-esipunk',        proto: [ 0.36,  0.64,  0.92, -0.24,  0.76,  0.80,  0.84,  0.78] },
  { id: 'master-aganvogh',       proto: [ 0.28,  0.84,  0.44,  0.68, -0.06,  0.92,  0.74,  0.34] },
  { id: 'master-drugondragon',   proto: [ 0.80,  0.34,  0.72, -0.16,  0.68,  0.66,  0.52,  0.66] },
  { id: 'master-opia',           proto: [ 0.48,  0.28,  0.88, -0.52,  0.96,  0.68,  0.56,  0.80] },
  { id: 'master-zerobcd',        proto: [ 0.60,  0.62,  0.48,  0.66, -0.18,  0.90,  0.76,  0.38] },
  { id: 'master-joeryba',        proto: [ 0.78,  0.38,  0.32,  0.44,  0.36,  0.86,  0.40,  0.28] },
  { id: 'master-mcwhae',         proto: [ 0.30,  0.78,  0.66,  0.30,  0.52,  0.88,  0.72,  0.52] },
  { id: 'master-ralenarc',       proto: [ 0.56,  0.60,  0.42,  0.58,  0.28,  0.84,  0.54,  0.36] },
  { id: 'abex-kandinsky',        proto: [ 0.26,  0.88,  0.58,  0.64,  0.12,  0.96,  0.82,  0.46] },
  { id: 'abex-dekooning',        proto: [ 0.70,  0.54,  0.84,  0.22,  0.62,  0.74,  0.78,  0.80] },
  { id: 'abex-pollock',          proto: [ 0.58,  0.66,  0.90,  0.04,  0.74,  0.78,  0.86,  0.86] },
  { id: 'abex-rothko',           proto: [ 0.88,  0.42, -0.32,  0.92, -0.58,  0.48,  0.42, -0.28] },
  { id: 'abex-richter',          proto: [ 0.54,  0.72,  0.52,  0.54,  0.34,  0.86,  0.68,  0.44] },
  { id: 'ekatva-polychoron',         proto: [ 0.76,  0.56,  0.48,  0.64,  0.18,  0.96,  0.68,  0.44] },
  { id: 'ekatva-gyroid-yantra',      proto: [ 0.58,  0.74,  0.44,  0.76,  0.04,  0.96,  0.74,  0.38] },
  { id: 'ekatva-hopf-crystal',       proto: [ 0.34,  0.88,  0.58,  0.46,  0.32,  0.94,  0.84,  0.50] },
  { id: 'ekatva-kleinian-lotus',     proto: [ 0.68,  0.66,  0.26,  0.84, -0.22,  0.92,  0.64,  0.24] },
  { id: 'ekatva-abex-monolith',      proto: [ 0.72,  0.52,  0.70,  0.36,  0.48,  0.86,  0.66,  0.64] },
  { id: 'ekatva-energy-singularity', proto: [ 0.84,  0.48,  0.12,  0.88, -0.34,  0.92,  0.58,  0.16] },
  { id: 'ekatva-neural-dna',         proto: [ 0.62,  0.78,  0.56,  0.64,  0.22,  0.98,  0.86,  0.54] },
];

// Deterministic orthogonal-like psychoacoustic projection weights for our 24 -> 16 -> 8 recurrent MLP
function buildNetworkWeights() {
  // 16 hidden neurons x 24 inputs: structured semantic receptive fields + harmonic cross-coupling
  const Win = new Float32Array(16 * 24);
  const Wrec = new Float32Array(16 * 16);
  const Wout = new Float32Array(8 * 16);

  // Hand-crafted semantic receptive field scaffolding blended with deterministic harmonic mixing
  // Input layout: 0=sub, 1=bass, 2=lowMid, 3=mid, 4=pres, 5=air, 6..17=chroma, 18=centroid, 19=flatness, 20=flux, 21=hcdf, 22=energy, 23=bpmNorm
  const setIn = (h, i, w) => { Win[h * 24 + i] = w; };
  // Hidden 0..1: Depth / Sub-bass gravitas
  setIn(0, 0, 1.35); setIn(0, 1, 0.95); setIn(0, 18, -0.75); setIn(0, 22, 0.40);
  setIn(1, 0, 0.90); setIn(1, 2, 0.65); setIn(1, 19, -0.55); setIn(1, 23, -0.45);
  // Hidden 2..3: Euphoria / Radiance
  setIn(2, 5, 1.15); setIn(2, 4, 0.75); setIn(2, 18, 1.25); setIn(2, 19, -0.45);
  setIn(3, 3, 0.80); setIn(3, 5, 0.85); setIn(3, 21, 0.70); setIn(3, 22, 0.55);
  // Hidden 4..5: Kinetic Drive
  setIn(4, 20, 1.25); setIn(4, 23, 1.15); setIn(4, 1, 0.75); setIn(4, 22, 0.65);
  setIn(5, 4, 0.75); setIn(5, 20, 0.95); setIn(5, 0, 0.65); setIn(5, 23, 0.85);
  // Hidden 6..7: Organic / Mystical Warmth
  setIn(6, 2, 1.15); setIn(6, 3, 0.95); setIn(6, 19, -1.10); setIn(6, 23, -0.50);
  setIn(7, 2, 0.80); setIn(7, 5, 0.45); setIn(7, 19, -0.85); setIn(7, 21, 0.45);
  // Hidden 8..9: Digital / Glitch Edge
  setIn(8, 19, 1.35); setIn(8, 20, 1.05); setIn(8, 4, 0.85); setIn(8, 2, -0.45);
  setIn(9, 5, 0.90); setIn(9, 19, 1.10); setIn(9, 23, 0.65); setIn(9, 3, -0.35);
  // Hidden 10..11: Harmonic Complexity (reads 12-bin chromagram harmonics!)
  for (let p = 0; p < 12; p++) {
    setIn(10, 6 + p, Math.cos(p * 1.0472) * 0.65);
    setIn(11, 6 + p, Math.sin(p * 1.5708) * 0.65);
  }
  setIn(10, 21, 1.20); setIn(11, 21, 0.95); setIn(11, 18, 0.45);
  // Hidden 12..13: Spatial Expansion
  setIn(12, 22, 1.15); setIn(12, 5, 0.75); setIn(12, 0, 0.65); setIn(12, 18, 0.55);
  setIn(13, 3, 0.70); setIn(13, 21, 0.65); setIn(13, 22, 0.85);
  // Hidden 14..15: Tension / Climax
  setIn(14, 20, 1.30); setIn(14, 22, 0.95); setIn(14, 4, 0.85); setIn(14, 18, 0.60);
  setIn(15, 0, 0.95); setIn(15, 20, 0.90); setIn(15, 19, 0.60);

  // Mild damped recurrent cross-coupling so hidden state forms smooth multi-bar musical memory
  for (let r = 0; r < 16; r++) {
    Wrec[r * 16 + r] = 0.28;
    Wrec[r * 16 + ((r + 1) % 16)] = 0.14;
    Wrec[r * 16 + ((r + 15) % 16)] = -0.10;
  }

  // Output layer 8 x 16 maps each hidden pair + mild cross-resonance into the 8 semantic latent dims
  for (let o = 0; o < 8; o++) {
    Wout[o * 16 + o * 2] = 0.72;
    Wout[o * 16 + o * 2 + 1] = 0.58;
    Wout[o * 16 + ((o * 2 + 5) % 16)] = 0.18;
    Wout[o * 16 + ((o * 2 + 11) % 16)] = -0.14;
  }
  return { Win, Wrec, Wout };
}

function cosineSim8(z, proto) {
  let dot = 0, nz = 1e-5, np = 1e-5;
  for (let i = 0; i < 8; i++) {
    dot += z[i] * proto[i];
    nz += z[i] * z[i];
    np += proto[i] * proto[i];
  }
  return dot / Math.sqrt(nz * np);
}

function softmaxPick(z, items, temp = 0.32, excludeId = null) {
  const pool = excludeId ? items.filter((it) => it.id !== excludeId && it.mode !== excludeId) : items;
  const list = pool.length ? pool : items;
  let bestScore = -1e9;
  const scores = new Float32Array(list.length);
  for (let i = 0; i < list.length; i++) {
    const sc = cosineSim8(z, list[i].proto);
    scores[i] = sc;
    if (sc > bestScore) bestScore = sc;
  }
  let sumExp = 0;
  const probs = new Float32Array(list.length);
  for (let i = 0; i < list.length; i++) {
    const e = Math.exp((scores[i] - bestScore) / Math.max(0.08, temp));
    probs[i] = e;
    sumExp += e;
  }
  let r = Math.random() * sumExp;
  for (let i = 0; i < list.length; i++) {
    r -= probs[i];
    if (r <= 0) return list[i];
  }
  return list[0];
}

export function createNeuralMusicBrain() {
  const { Win, Wrec, Wout } = buildNetworkWeights();
  const panini = createPaniniGrammar();
  const x = new Float32Array(24);
  const h = new Float32Array(16);
  const hNext = new Float32Array(16);
  const z = new Float32Array(8);
  const zPred = new Float32Array(8);
  const z0 = new Float32Array(4);
  const z1 = new Float32Array(4);
  const styleDNA0 = new Float32Array([0.55, 0.50, 0.55, 0.48]);
  const styleDNA1 = new Float32Array([0.58, 0.46, 0.54, 0.78]);

  // Online Hebbian / Oja Fast-Weights (8 x 16) + Eligibility Traces + Morpheme Preference Bias
  // Lets the neural brain genuinely adapt during your session to your music, clicks & saved creations!
  const Wfast = new Float32Array(8 * 16);
  const Etrace = new Float32Array(8 * 16);
  const prefBias = new Float32Array(30);
  let curiosity = 0.34;
  let noveltyEnergy = 0.0;
  let plasticitySteps = 0;
  let dwellSec = 0;

  function getNeuralMeta() {
    return { curiosity, prefBias };
  }

  function recordFeedback(reward = 0.5, _tag = 'interact') {
    const r = clamp(Number(reward) || 0, -1, 1);
    const lr = 0.055 * r;
    for (let i = 0; i < Wfast.length; i++) {
      Wfast[i] = clamp(Wfast[i] + lr * Etrace[i], -0.35, 0.35);
    }
    // Reinforce active Panini morpheme affinities gently
    const ps = panini.getState();
    const dA = Math.round(ps.pA[0]) & 7;
    const dB = Math.round(ps.pA[1]) & 7;
    const pr = Math.round(ps.pA[2]) % 6;
    prefBias[dA] = clamp(prefBias[dA] + r * 0.14, -0.75, 0.75);
    prefBias[8 + dB] = clamp(prefBias[8 + dB] + r * 0.10, -0.75, 0.75);
    prefBias[16 + pr] = clamp(prefBias[16 + pr] + r * 0.12, -0.75, 0.75);
    plasticitySteps++;
    return { plasticitySteps, curiosity };
  }

  // Live Neural Dual-Background Fusion state: ALWAYS pairs Panini's Infinite Generative Grammar (mode 38)
  // with a complementary distinct curated neural background so the canvas is practically infinite!
  let bgA = NEURAL_BG_CATALOG[0]; // Panini Infinite Sutra (mode 38)
  let bgB = NEURAL_BG_CATALOG[2]; // Solar Aurora Veil
  let neuralBgMix = 0.46;
  let neuralBgFuse = 0.0;
  let sinceBgSwitch = 0;
  let sinceTypeSwitch = 0;
  let sinceWorldSwitch = 0;
  let neuralTypeSteer = true;
  let moodLabel = 'Harmonic Stillness';

  function classifyMood() {
    const names = [
      'Abyssal Gravitas', 'Celestial Radiance', 'Kinetic Hyperdrive', 'Mystical Warmth',
      'Cybernetic Glitch', 'Harmonic Labyrinth', 'Cosmic Expansion', 'Solar Climax',
    ];
    let bestI = 0, bestV = -1e9;
    for (let i = 0; i < 8; i++) {
      if (z[i] > bestV) { bestV = z[i]; bestI = i; }
    }
    moodLabel = names[bestI];
  }

  function pickNeuralBgPair(forceNew = false) {
    // Compose a brand-new Neuro-Symbolic Panini Sutra AND pair it with a complementary background
    // Strictly select from non-Ekatva backdrops (<73.5) so standard 3D wireframe worlds never switch into unified-solo mode
    panini.composeNextSutra(z, null, 0.72, getNeuralMeta());
    const keepPanini = Math.random() < 0.78;
    const pickA = keepPanini ? NEURAL_BG_BACKDROPS[0] : softmaxPick(z, NEURAL_BG_BACKDROPS, 0.30, forceNew ? bgA.id : null);
    const zComp = new Float32Array(z);
    zComp[1] = clamp(zComp[1] + 0.35, -1, 1);
    zComp[5] = clamp(zComp[5] + 0.45, -1, 1);
    const pickB = softmaxPick(zComp, NEURAL_BG_BACKDROPS, 0.36, pickA.id);
    bgA = pickA;
    bgB = pickB;
  }

  function step(dt, music, { autoActive = false, lineAlgoActive = false, ekatvaActive = false, callbacks = null, vak = 0.72 } = {}) {
    if (!dt || dt <= 0) return getOutput();
    const musicActive = !!(music && music.active);
    if (!musicActive && !autoActive && !lineAlgoActive && !ekatvaActive) {
      // Keep Panini alive slowly even in manual Panini mode, while letting fusion recede gracefully
      panini.step(dt, z, null, vak, getNeuralMeta());
      neuralBgFuse = lerp(neuralBgFuse, 0, clamp(dt * 1.6, 0, 1));
      return getOutput();
    }

    // 1. Build 24-D input vector (either from live music-reactor MIR OR gentle autonomous neural breath)
    if (musicActive) {
      x[0] = (music.sub || 0) * 2 - 0.5;
      x[1] = (music.bass || 0) * 2 - 0.5;
      x[2] = (music.lowMid || 0) * 2 - 0.5;
      x[3] = (music.mid || 0) * 2 - 0.5;
      x[4] = (music.presence || 0) * 2 - 0.5;
      x[5] = (music.air || 0) * 2 - 0.5;
      const ch = music.chroma;
      for (let p = 0; p < 12; p++) x[6 + p] = ch ? (ch[p] * 2 - 0.3) : 0;
      x[18] = (music.centroid || 0.4) * 2 - 0.8;
      x[19] = (music.flatness || 0.2) * 2 - 0.5;
      x[20] = (music.flux || 0) * 2 - 0.4;
      x[21] = (music.harmonicChange || 0) * 2 - 0.3;
      x[22] = (music.energy || 0) * 2 - 0.5;
      x[23] = clamp(((music.bpm || 118) - 70) / 100, 0, 1) * 2 - 0.8;
    } else {
      // Autonomous sacred neural wave when Auto Mode runs without external music
      const t = performance.now() * 0.00028;
      for (let i = 0; i < 24; i++) {
        x[i] = Math.sin(t * (0.7 + (i % 5) * 0.23) + i * 1.17) * 0.55;
      }
    }

    // 2. Recurrent Leaky-Integrator MLP Forward Pass (24 -> 16 -> 8)
    const alpha = clamp(dt * (musicActive ? 3.4 : 1.1), 0.015, 0.32);
    for (let j = 0; j < 16; j++) {
      let sum = 0;
      const inOff = j * 24;
      for (let i = 0; i < 24; i++) sum += Win[inOff + i] * x[i];
      const recOff = j * 16;
      for (let k = 0; k < 16; k++) sum += Wrec[recOff + k] * h[k];
      hNext[j] = lerp(h[j], Math.tanh(sum * 0.52), alpha);
    }
    h.set(hNext);

    for (let o = 0; o < 8; o++) {
      let sum = 0;
      const oOff = o * 16;
      for (let j = 0; j < 16; j++) sum += (Wout[oOff + j] + Wfast[oOff + j]) * h[j];
      z[o] = Math.tanh(sum * 1.15);
    }

    // 2b. Predictive-Coding Curiosity + Unsupervised Oja-Hebbian Plasticity
    let errSq = 0;
    const predAlpha = clamp(dt * 1.8, 0.01, 0.25);
    for (let o = 0; o < 8; o++) {
      const diff = z[o] - zPred[o];
      errSq += diff * diff;
      zPred[o] = lerp(zPred[o], z[o], predAlpha);
    }
    const predErr = Math.sqrt(errSq * 0.125);
    noveltyEnergy = lerp(noveltyEnergy, clamp(predErr * 2.6, 0, 1), clamp(dt * 2.5, 0.02, 0.25));
    // Stagnation gently raises curiosity so Panini explores fresh Prakriya derivations
    const stagBoost = predErr < 0.05 ? dt * 0.045 : -dt * 0.03;
    curiosity = clamp(lerp(curiosity, 0.24 + noveltyEnergy * 0.62, clamp(dt * 0.9, 0.01, 0.15)) + stagBoost, 0.12, 0.95);

    const traceDecay = Math.exp(-dt * 0.45);
    const ojaLr = clamp(dt * 0.018 * (0.4 + noveltyEnergy), 0, 0.008);
    const homeoDecay = Math.exp(-dt * 0.015);
    for (let o = 0; o < 8; o++) {
      const zo = z[o];
      const zo2 = zo * zo;
      const oOff = o * 16;
      for (let j = 0; j < 16; j++) {
        const idx = oOff + j;
        const ojaDelta = zo * (h[j] - zo * Wfast[idx]);
        Etrace[idx] = Etrace[idx] * traceDecay + (1.0 - traceDecay) * ojaDelta;
        Wfast[idx] = clamp(Wfast[idx] * homeoDecay + ojaLr * (h[j] * zo - zo2 * Wfast[idx]), -0.35, 0.35);
      }
    }
    dwellSec += dt;
    if (dwellSec > 9.0) {
      dwellSec = 0;
      // Contemplative dwell gently consolidates current harmonic mapping
      recordFeedback(0.22, 'dwell');
    }

    z0[0] = z[0]; z0[1] = z[1]; z0[2] = z[2]; z0[3] = z[3];
    z1[0] = z[4]; z1[1] = z[5]; z1[2] = z[6]; z1[3] = z[7];
    classifyMood();
    // Advance Neuro-Symbolic Panini Ashtadhyayi Compiler in lockstep with Vak, z & online curiosity!
    panini.step(dt, z, music, vak, getNeuralMeta());

    // Live 8-D Algorithmic Style-DNA Genome (distills ALL learned visual styles into 8 mutually-modulating operators!)
    // styleDNA0: [fold(Horsthuis/Hexeosis), flow(Anadol/DeKooning/Degribeauval), surface(Gyroid/Lomas/Flora), arch(Ryba/McWhae/Kandinsky/Ikeda)]
    // styleDNA1: [optics(Jae/TatsuyaM/XorDev), veil(Rothko/Richter/Ramin), sacred(Dhyanalinga/SriYantra), crossCoupling]
    const dnaClock = performance.now() * 0.00018;
    const pGen = (panini.getState()?.generation || 0) * 0.618034;
    const mE = musicActive ? clamp(music.energy || 0, 0, 1) : 0.42;
    const mB = musicActive ? clamp(music.bass || 0, 0, 1) : 0.35;
    const mC = musicActive ? clamp(music.centroid || 0.45, 0, 1) : 0.50;
    const mH = musicActive ? clamp(music.harmonicChange || 0, 0, 1) : 0.30;
    styleDNA0[0] = lerp(styleDNA0[0], clamp(0.42 + 0.32 * Math.sin(dnaClock * 1.13 + pGen) + 0.24 * z[0] + 0.14 * mB, 0.08, 0.98), clamp(dt * 1.2, 0.01, 0.2));
    styleDNA0[1] = lerp(styleDNA0[1], clamp(0.45 + 0.34 * Math.cos(dnaClock * 0.89 + pGen * 1.7) + 0.26 * z[2] + 0.20 * mE, 0.08, 0.98), clamp(dt * 1.2, 0.01, 0.2));
    styleDNA0[2] = lerp(styleDNA0[2], clamp(0.48 + 0.30 * Math.sin(dnaClock * 0.71 - pGen * 1.3) + 0.24 * z[3] + 0.15 * vak, 0.08, 0.98), clamp(dt * 1.2, 0.01, 0.2));
    styleDNA0[3] = lerp(styleDNA0[3], clamp(0.44 + 0.34 * Math.cos(dnaClock * 1.27 + pGen * 2.1) + 0.26 * z[4] + 0.16 * mH, 0.08, 0.98), clamp(dt * 1.2, 0.01, 0.2));
    styleDNA1[0] = lerp(styleDNA1[0], clamp(0.52 + 0.28 * Math.sin(dnaClock * 0.97 + pGen * 0.9) + 0.24 * z[1] + 0.18 * mC, 0.12, 0.98), clamp(dt * 1.2, 0.01, 0.2));
    styleDNA1[1] = lerp(styleDNA1[1], clamp(0.46 + 0.32 * Math.cos(dnaClock * 0.63 - pGen * 1.4) + 0.24 * z[6] + 0.16 * mH, 0.08, 0.98), clamp(dt * 1.2, 0.01, 0.2));
    styleDNA1[2] = lerp(styleDNA1[2], clamp(0.50 + 0.28 * Math.sin(dnaClock * 0.53 + pGen * 2.3) + 0.26 * z[5] + 0.16 * vak, 0.12, 0.98), clamp(dt * 1.2, 0.01, 0.2));
    styleDNA1[3] = lerp(styleDNA1[3], clamp(0.66 + 0.20 * Math.sin(dnaClock * 0.41) + 0.16 * noveltyEnergy + 0.12 * mE, 0.35, 1.0), clamp(dt * 1.2, 0.01, 0.2));

    // 3. Smoothly engage GPU Neural Multi-Background Fusion ONLY when Music Sync or Auto Alchemy is active
    const vakFuseScale = clamp((vak - 0.14) / 0.56, 0, 1);
    const targetFuse = (musicActive || autoActive)
      ? (musicActive ? clamp(0.62 + (music.energy || 0) * 0.32, 0.45, 0.94) : 0.76) * vakFuseScale
      : 0.0;
    neuralBgFuse = lerp(neuralBgFuse, targetFuse, clamp(dt * 1.4, 0, 1));
    neuralBgMix = clamp(0.5 + 0.34 * Math.sin(z[5] * 2.2 + (musicActive ? music.barPhase * 6.283 : performance.now() * 0.0004)), 0.14, 0.86);

    // 4. Musical Phrase / Drop / Chord-Driven Neural Type Steering (zero dueling timers with Auto Director!)
    sinceBgSwitch += dt;
    sinceTypeSwitch += dt;
    sinceWorldSwitch += dt;

    const isDrop = musicActive && music.dropPulse > 0.84;
    const isChordShift = musicActive && music.harmonicPulse > 0.42;
    const onBar = !musicActive || music.barPhase < 0.16;

    // Evolve the Dual Neural Background Pair on drops or every ~14s at musical phrase boundaries
    if ((isDrop && sinceBgSwitch > 5.0) || (sinceBgSwitch > 14.5 && (onBar || isChordShift))) {
      sinceBgSwitch = 0;
      pickNeuralBgPair(true);
    }

    // Only steer discrete types directly from Neural Brain when Music Sync is solo (if Auto Director is on,
    // Auto Director coordinates discrete chapter switches while Neural Brain drives continuous latent & Panini!)
    if (neuralTypeSteer && callbacks && musicActive && !autoActive) {
      if ((isDrop && sinceTypeSwitch > 4.5) || (sinceTypeSwitch > 10.5 && (isChordShift || onBar))) {
        sinceTypeSwitch = 0;
        const linePick = softmaxPick(z, LINE_PROTOS, 0.28, callbacks.getLineStyle?.());
        const fluidPick = softmaxPick(z, FLUID_PROTOS, 0.30, callbacks.getFluidMode?.());
        const metalPick = softmaxPick(z, METAL_PROTOS, 0.34);

        // Neural layer budget: organic warmth -> Flowers; kinetic/glitch -> Kinetic Tunnel; mystic -> Pantheon
        const useFlora = z[3] > 0.18 && z[4] < 0.35;
        const useTunnel = !useFlora && (z[2] > 0.22 || z[4] > 0.25);
        const usePantheon = !useFlora && !useTunnel && z[0] > 0.25 && z[3] > 0.10;

        callbacks.applyNeuralTypes?.({
          lineStyle: linePick.id,
          fluidMode: fluidPick.id,
          metalMode: metalPick.id,
          floraAmt: useFlora ? clamp(0.68 + z[3] * 0.30, 0.55, 0.96) : 0,
          tunnelAmt: useTunnel ? clamp(0.62 + z[2] * 0.32, 0.50, 0.92) : 0,
          tunnelKind: Math.abs(Math.round((z[5] + 1) * 3)) % 6,
          pantheonAmt: usePantheon ? clamp(0.72 + z[0] * 0.22, 0.55, 0.92) : 0,
          moodLabel,
          bgPairLabel: `${bgA.name} × ${bgB.name}`,
          isDrop,
        });
      }

      if ((isDrop && sinceWorldSwitch > 6.5) || (sinceWorldSwitch > 15.0 && onBar)) {
        sinceWorldSwitch = 0;
        const worldPick = softmaxPick(z, WORLD_PROTOS, 0.30, callbacks.getWorldId?.());
        callbacks.triggerNeuralWorld?.(worldPick.id);
      }
    }

    return getOutput();
  }

  function getOutput() {
    const pState = panini.getState();
    return {
      z,
      z0,
      z1,
      styleDNA0,
      styleDNA1,
      mood: moodLabel,
      bgModeA: bgA.mode,
      bgModeB: bgB.mode,
      bgNameA: bgA.mode === 38 ? pState.dhatuA + pState.pratyaya : bgA.name,
      bgNameB: bgB.name,
      bgPairLabel: `${bgA.mode === 38 ? pState.dhatuA + pState.pratyaya : bgA.name} × ${bgB.name}`,
      panini: pState,
      neuralBgFuse,
      neuralBgMix,
      neuralTypeSteer,
      curiosity,
      noveltyEnergy,
      plasticitySteps,
    };
  }

  return {
    step,
    pickNeuralBgPair,
    composePaniniSutra: () => panini.composeNextSutra(z, null, 0.72, getNeuralMeta()),
    recordFeedback,
    setTypeSteer: (v) => { neuralTypeSteer = !!v; },
    getOutput,
  };
}
