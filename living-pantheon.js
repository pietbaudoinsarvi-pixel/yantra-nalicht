// living-pantheon.js
// Living, continuously morphing Tibetan Buddhist & Hindu Sacred Pantheon compositor
// for Yantra Nalicht Studio.
//
// Draws from a curated 56-artwork library (12 custom 2x2 museum-grade mineral-pigment
// atlases of 48 Tibetan Buddhist & Hindu deities + 6 panels from the classic Tibetan
// thangkas + Dhyanalinga & Linga Bhairavi portraits), softly vignetted into borderless
// floating fresco layers that continuously breathe, drift, and transform on their own.

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOutSine = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x, 0, 1));

// ---------------------------------------------------------------------------
// ATLAS SOURCES (priority 0 loads immediately; priority 1..3 stream quietly)
// ---------------------------------------------------------------------------
const ATLAS_SOURCES = [
  // Priority 0: Loaded atomically in parallel (~150ms) so Frame 1 already shows a balanced
  // 24-artwork Tibetan Buddhist + Hindu Deity + Sacred Mandala cosmos with zero duplicates!
  { id: 'tibet-wrathful-1',      src: 'assets/pantheon/tibet-wrathful-1.webp',      priority: 0 },
  { id: 'hindu-shiva-1',         src: 'assets/pantheon/hindu-shiva-1.webp',         priority: 0 },
  { id: 'tibet-bodhisattvas-1',  src: 'assets/pantheon/tibet-bodhisattvas-1.webp',  priority: 0 },
  { id: 'hindu-shakti-1',        src: 'assets/pantheon/hindu-shakti-1.webp',        priority: 0 },
  { id: 'tibet-mandalas-cosmic', src: 'assets/pantheon/tibet-mandalas-cosmic.webp', priority: 0 },
  { id: 'hindu-devas-1',         src: 'assets/pantheon/hindu-devas-1.webp',         priority: 0 },

  // Priority 1: Core expansion (Vishnu, Wrathful 2, Graceful Shakti, Classic Thangkas)
  { id: 'hindu-vishnu-1',        src: 'assets/pantheon/hindu-vishnu-1.webp',        priority: 1 },
  { id: 'tibet-wrathful-2',      src: 'assets/pantheon/tibet-wrathful-2.webp',      priority: 1 },
  { id: 'hindu-shakti-2',        src: 'assets/pantheon/hindu-shakti-2.webp',        priority: 1 },
  { id: 'classic-vajra',         src: 'tibet_mandala_vuur.webp',                    priority: 1 },
  { id: 'classic-naraka',        src: 'tibet_naraka_tijger.webp',                   priority: 1 },

  // Priority 2: Full 56-artwork depth (Buddhas, Dakinis & Yogis, Hindu Cosmic, Lingas)
  { id: 'tibet-buddhas-1',       src: 'assets/pantheon/tibet-buddhas-1.webp',       priority: 2 },
  { id: 'tibet-dakinis-yogis',   src: 'assets/pantheon/tibet-dakinis-yogis.webp',   priority: 2 },
  { id: 'hindu-cosmic-1',        src: 'assets/pantheon/hindu-cosmic-1.webp',        priority: 2 },
  { id: 'linga-bhairavi',        src: 'assets/linga-bhairavi-portrait.webp',        priority: 2 },
  { id: 'dhyanalinga',           src: 'assets/dhyanalinga-portrait.webp',           priority: 2 },
];

// ---------------------------------------------------------------------------
// 56-ARTWORK SACRED PANTHEON LIBRARY (Tibetan Buddhism + Hindu Deities)
// Each entry references a clean cropped region of its atlas.
// ---------------------------------------------------------------------------
function q2(atlas, col, row, inset = 0.052) {
  return { atlas, x: col * 0.5 + inset * 0.5, y: row * 0.5 + inset * 0.5, w: 0.5 - inset, h: 0.5 - inset };
}

export const PANTHEON_CATALOG = [
  // ---- Tibetan Wrathful I ----
  { id: 'mahakala-six',      name: 'Six-Armed Mahakala',       tradition: 'tibet', mood: 'wrathful', glow: [255, 110, 42],  hints: ['tibet-mahakala', 'vajra'],    ...q2('tibet-wrathful-1', 0, 0, 0.036) },
  { id: 'dorje-drolo',       name: 'Dorje Drolo',              tradition: 'tibet', mood: 'wrathful', glow: [255, 128, 38],  hints: ['tibet-dorje-drolo', 'naraka'], ...q2('tibet-wrathful-1', 1, 0, 0.036) },
  { id: 'palden-lhamo',      name: 'Palden Lhamo',             tradition: 'tibet', mood: 'wrathful', glow: [235, 86, 62],   hints: ['naraka'],                     ...q2('tibet-wrathful-1', 0, 1, 0.036) },
  { id: 'hayagriva',         name: 'Hayagriva',                tradition: 'tibet', mood: 'wrathful', glow: [255, 92, 42],   hints: ['naraka', 'tibet-dorje-drolo'], ...q2('tibet-wrathful-1', 1, 1, 0.036) },

  // ---- Tibetan Wrathful II ----
  { id: 'yamantaka',         name: 'Vajrabhairava Yamantaka',  tradition: 'tibet', mood: 'wrathful', glow: [255, 118, 48],  hints: ['vajra'],                      ...q2('tibet-wrathful-2', 0, 0, 0.036) },
  { id: 'citipati',          name: 'Citipati Charnel Lords',   tradition: 'tibet', mood: 'wrathful', glow: [255, 148, 66],  hints: ['tibet-citipati', 'naraka'],   ...q2('tibet-wrathful-2', 1, 0, 0.036) },
  { id: 'garuda-khyung',     name: 'Garuda Khyung',            tradition: 'tibet', mood: 'wrathful', glow: [255, 165, 62],  hints: ['tibet-garuda'],               ...q2('tibet-wrathful-2', 0, 1, 0.036) },
  { id: 'vajrapani',         name: 'Vajrapani',                tradition: 'tibet', mood: 'wrathful', glow: [110, 165, 255], hints: ['vajra'],                      ...q2('tibet-wrathful-2', 1, 1, 0.036) },

  // ---- Tibetan Peaceful Bodhisattvas ----
  { id: 'green-tara',        name: 'Green Tara',               tradition: 'tibet', mood: 'peaceful', glow: [78, 224, 152],  hints: ['tibet-groene-tara'],          ...q2('tibet-bodhisattvas-1', 0, 0, 0.036) },
  { id: 'white-tara',        name: 'White Tara',               tradition: 'tibet', mood: 'peaceful', glow: [224, 232, 255], hints: ['tibet-groene-tara'],          ...q2('tibet-bodhisattvas-1', 1, 0, 0.036) },
  { id: 'manjushri',         name: 'Manjushri',                tradition: 'tibet', mood: 'peaceful', glow: [255, 198, 74],  hints: ['tibet-manjushri'],            ...q2('tibet-bodhisattvas-1', 0, 1, 0.036) },
  { id: 'chenrezig-1000',    name: 'Thousand-Armed Chenrezig', tradition: 'tibet', mood: 'cosmic',   glow: [245, 220, 160], hints: ['tibet-chenrezig'],            ...q2('tibet-bodhisattvas-1', 1, 1, 0.036) },

  // ---- Tibetan Buddhas ----
  { id: 'medicine-buddha',   name: 'Medicine Buddha',          tradition: 'tibet', mood: 'peaceful', glow: [92, 185, 255],  hints: ['tibet-chenrezig'],            ...q2('tibet-buddhas-1', 0, 0, 0.036) },
  { id: 'amitabha',          name: 'Amitabha Buddha',          tradition: 'tibet', mood: 'peaceful', glow: [255, 108, 78],  hints: ['tibet-manjushri'],            ...q2('tibet-buddhas-1', 1, 0, 0.036) },
  { id: 'vajrasattva',       name: 'Vajrasattva',              tradition: 'tibet', mood: 'peaceful', glow: [232, 226, 255], hints: ['vajra'],                      ...q2('tibet-buddhas-1', 0, 1, 0.036) },
  { id: 'shakyamuni',        name: 'Shakyamuni Buddha',        tradition: 'tibet', mood: 'peaceful', glow: [255, 206, 94],  hints: ['tibet-milarepa'],             ...q2('tibet-buddhas-1', 1, 1, 0.036) },

  // ---- Tibetan Dakinis & Masters ----
  { id: 'vajrayogini',       name: 'Vajrayogini',              tradition: 'tibet', mood: 'wrathful', glow: [255, 92, 86],   hints: ['tibet-vajrayogini'],          ...q2('tibet-dakinis-yogis', 0, 0, 0.044) },
  { id: 'kurukulla',         name: 'Kurukulla Dakini',         tradition: 'tibet', mood: 'wrathful', glow: [255, 98, 138],  hints: ['tibet-vajrayogini'],          ...q2('tibet-dakinis-yogis', 1, 0, 0.044) },
  { id: 'padmasambhava',     name: 'Guru Padmasambhava',       tradition: 'tibet', mood: 'cosmic',   glow: [255, 182, 92],  hints: ['tibet-dorje-drolo'],          ...q2('tibet-dakinis-yogis', 0, 1, 0.044) },
  { id: 'milarepa',          name: 'Yogi Milarepa',            tradition: 'tibet', mood: 'peaceful', glow: [168, 214, 232], hints: ['tibet-milarepa'],             ...q2('tibet-dakinis-yogis', 1, 1, 0.044) },

  // ---- Tibetan Yidams & Mandalas ----
  { id: 'kalachakra',        name: 'Kalachakra & Vishvamata',  tradition: 'tibet', mood: 'cosmic',   glow: [110, 178, 255], hints: ['tibet-kalachakra'],           ...q2('tibet-mandalas-cosmic', 0, 0, 0.044) },
  { id: 'chakrasamvara',     name: 'Chakrasamvara',            tradition: 'tibet', mood: 'wrathful', glow: [120, 165, 255], hints: ['tibet-kalachakra', 'vajra'],  ...q2('tibet-mandalas-cosmic', 1, 0, 0.044) },
  { id: 'bhavachakra-new',   name: 'Bhavachakra Wheel of Life', tradition: 'tibet', mood: 'mandala', glow: [255, 162, 72],  hints: ['naraka'],                     ...q2('tibet-mandalas-cosmic', 0, 1, 0.036) },
  { id: 'sand-mandala',      name: 'Vajrayana Sand Mandala',   tradition: 'tibet', mood: 'mandala',  glow: [255, 206, 102], hints: ['tibet-kalachakra', 'vajra'],  ...q2('tibet-mandalas-cosmic', 1, 1, 0.036) },

  // ---- Hindu Shiva Pantheon ----
  { id: 'shiva-nataraja',    name: 'Shiva Nataraja',           tradition: 'hindu', mood: 'cosmic',   glow: [255, 146, 56],  hints: ['god-shiva', 'pantheon'],      ...q2('hindu-shiva-1', 0, 0, 0.072) },
  { id: 'shiva-adiyogi',     name: 'Mahadeva Adiyogi Shiva',   tradition: 'hindu', mood: 'peaceful', glow: [128, 186, 255], hints: ['god-shiva', 'dhyanalinga'],   ...q2('hindu-shiva-1', 1, 0, 0.072) },
  { id: 'kalabhairava',      name: 'Kalabhairava',             tradition: 'hindu', mood: 'wrathful', glow: [255, 102, 54],  hints: ['naraka', 'tibet-mahakala'],   ...q2('hindu-shiva-1', 0, 1, 0.072) },
  { id: 'ardhanarishvara',   name: 'Ardhanarishvara',          tradition: 'hindu', mood: 'cosmic',   glow: [255, 184, 112], hints: ['dhyana-bhairavi-sangam'],     ...q2('hindu-shiva-1', 1, 1, 0.072) },

  // ---- Hindu Fierce & Sovereign Shakti ----
  { id: 'mahakali',          name: 'Mahakali',                 tradition: 'hindu', mood: 'wrathful', glow: [255, 86, 52],   hints: ['god-kali', 'naraka'],         ...q2('hindu-shakti-1', 0, 0, 0.036) },
  { id: 'durga-lion',        name: 'Durga Mahishasuramardini', tradition: 'hindu', mood: 'wrathful', glow: [255, 142, 58],  hints: ['god-durga', 'tibet-dorje-drolo'], ...q2('hindu-shakti-1', 1, 0, 0.036) },
  { id: 'tripura-sundari',   name: 'Tripura Sundari',          tradition: 'hindu', mood: 'cosmic',   glow: [255, 166, 98],  hints: ['sriyantra', 'linga-bhairavi'], ...q2('hindu-shakti-1', 0, 1, 0.036) },
  { id: 'chamunda-bhairavi', name: 'Fierce Tantric Bhairavi',  tradition: 'hindu', mood: 'wrathful', glow: [255, 76, 56],   hints: ['linga-bhairavi', 'tibet-vajrayogini'], ...q2('hindu-shakti-1', 1, 1, 0.036) },

  // ---- Hindu Graceful Goddesses ----
  { id: 'saraswati',         name: 'Devi Saraswati',           tradition: 'hindu', mood: 'peaceful', glow: [245, 224, 168], hints: ['god-saraswati', 'tibet-manjushri'], ...q2('hindu-shakti-2', 0, 0, 0.076) },
  { id: 'mahalakshmi',       name: 'Mahalakshmi',              tradition: 'hindu', mood: 'peaceful', glow: [255, 192, 88],  hints: ['god-lakshmi'],                ...q2('hindu-shakti-2', 1, 0, 0.076) },
  { id: 'parvati-gauri',     name: 'Devi Parvati',             tradition: 'hindu', mood: 'peaceful', glow: [108, 220, 154], hints: ['tibet-groene-tara'],          ...q2('hindu-shakti-2', 0, 1, 0.076) },
  { id: 'bhuvaneshvari',     name: 'Bhuvaneshvari',            tradition: 'hindu', mood: 'cosmic',   glow: [255, 134, 108], hints: ['god-devi'],                   ...q2('hindu-shakti-2', 1, 1, 0.068) },

  // ---- Hindu Vishnu & Cosmic Avatars ----
  { id: 'maha-vishnu',       name: 'Maha Vishnu Narayana',     tradition: 'hindu', mood: 'cosmic',   glow: [118, 178, 255], hints: ['god-vishnu', 'vajra'],        ...q2('hindu-vishnu-1', 0, 0, 0.036) },
  { id: 'sri-krishna',       name: 'Sri Krishna Venugopala',   tradition: 'hindu', mood: 'peaceful', glow: [132, 198, 255], hints: ['god-krishna'],                ...q2('hindu-vishnu-1', 1, 0, 0.036) },
  { id: 'narasimha',         name: 'Ugra Narasimha',           tradition: 'hindu', mood: 'wrathful', glow: [255, 146, 52],  hints: ['naraka', 'tibet-garuda'],     ...q2('hindu-vishnu-1', 0, 1, 0.036) },
  { id: 'sri-rama',          name: 'Sri Rama Kodanda',         tradition: 'hindu', mood: 'peaceful', glow: [122, 224, 186], hints: ['god-rama'],                   ...q2('hindu-vishnu-1', 1, 1, 0.036) },

  // ---- Hindu Beloved Guardians & Solar Deities ----
  { id: 'sri-ganesha',       name: 'Sri Ganesha',              tradition: 'hindu', mood: 'peaceful', glow: [255, 168, 86],  hints: ['god-ganesha'],                ...q2('hindu-devas-1', 0, 0, 0.072) },
  { id: 'veer-hanuman',      name: 'Veer Hanuman',             tradition: 'hindu', mood: 'wrathful', glow: [255, 138, 62],  hints: ['god-hanuman'],                ...q2('hindu-devas-1', 1, 0, 0.036) },
  { id: 'kartikeya-murugan', name: 'Kartikeya Murugan',        tradition: 'hindu', mood: 'cosmic',   glow: [108, 224, 192], hints: ['god-kartikeya'],              ...q2('hindu-devas-1', 0, 1, 0.036) },
  { id: 'surya-chariot',     name: 'Surya Solar Chariot',      tradition: 'hindu', mood: 'cosmic',   glow: [255, 204, 82],  hints: ['god-surya'],                  ...q2('hindu-devas-1', 1, 1, 0.036) },

  // ---- Hindu Mystic & Cosmic Pairs ----
  { id: 'radha-krishna',     name: 'Radha & Krishna',          tradition: 'hindu', mood: 'peaceful', glow: [255, 196, 128], hints: ['god-krishna'],                ...q2('hindu-cosmic-1', 0, 0, 0.072) },
  { id: 'dattatreya',        name: 'Sri Dattatreya',           tradition: 'hindu', mood: 'cosmic',   glow: [255, 194, 98],  hints: ['tibet-kalachakra'],           ...q2('hindu-cosmic-1', 1, 0, 0.036) },
  { id: 'vishnu-garuda',     name: 'Vishnu on Garuda',         tradition: 'hindu', mood: 'cosmic',   glow: [255, 178, 88],  hints: ['tibet-garuda', 'god-vishnu'], ...q2('hindu-cosmic-1', 0, 1, 0.036) },
  { id: 'sri-yantra-sanctum', name: 'Sri Yantra Sanctum',      tradition: 'hindu', mood: 'mandala',  glow: [255, 196, 86],  hints: ['sriyantra', 'vajra'],         ...q2('hindu-cosmic-1', 1, 1, 0.036) },

  // ---- Classic Triptych Panels (Original Yantra Nalicht Thangkas) ----
  { id: 'classic-yama-black',    name: 'Black Ground Yama',       tradition: 'tibet', mood: 'wrathful', glow: [220, 72, 118],  hints: ['naraka'],               atlas: 'classic-naraka', x: 0.00, y: 0.03, w: 0.36, h: 0.94 },
  { id: 'classic-bhavachakra',   name: 'Wheel of Life Classic',   tradition: 'tibet', mood: 'mandala',  glow: [255, 176, 86],  hints: ['naraka'],               atlas: 'classic-naraka', x: 0.30, y: 0.08, w: 0.39, h: 0.84 },
  { id: 'classic-drolo-tigress', name: 'Dorje Drolo Tigress',     tradition: 'tibet', mood: 'wrathful', glow: [255, 134, 54],  hints: ['naraka', 'tibet-dorje-drolo'], atlas: 'classic-naraka', x: 0.62, y: 0.03, w: 0.38, h: 0.94 },
  { id: 'classic-mahakala-red',  name: 'Crimson Ground Mahakala', tradition: 'tibet', mood: 'wrathful', glow: [242, 92, 54],   hints: ['vajra', 'tibet-mahakala'], atlas: 'classic-vajra',  x: 0.02, y: 0.03, w: 0.36, h: 0.94 },
  { id: 'classic-vajra-mandala', name: 'Golden Vajra Mandala',    tradition: 'tibet', mood: 'mandala',  glow: [255, 202, 102], hints: ['vajra'],                atlas: 'classic-vajra',  x: 0.29, y: 0.06, w: 0.42, h: 0.88 },
  { id: 'classic-yamantaka-blue', name: 'Blue Yamantaka Fire',    tradition: 'tibet', mood: 'wrathful', glow: [96, 156, 255],  hints: ['vajra'],                atlas: 'classic-vajra',  x: 0.61, y: 0.03, w: 0.39, h: 0.94 },

  // ---- Consecrated Sacred Lingas ----
  { id: 'linga-bhairavi-art',    name: 'Linga Bhairavi Devi',     tradition: 'hindu', mood: 'wrathful', glow: [255, 86, 56],   hints: ['linga-bhairavi'],       atlas: 'linga-bhairavi', x: 0.04, y: 0.04, w: 0.92, h: 0.92 },
  { id: 'dhyanalinga-art',       name: 'Dhyanalinga Sanctum',     tradition: 'hindu', mood: 'cosmic',   glow: [232, 168, 92],  hints: ['dhyanalinga'],          atlas: 'dhyanalinga',    x: 0.04, y: 0.04, w: 0.92, h: 0.92 },
];

const ENTRY_BY_ID = new Map(PANTHEON_CATALOG.map((e) => [e.id, e]));

// ---------------------------------------------------------------------------
// SOFT BORDERLESS FRESCO TILE EXTRACTOR
// Crops each deity cleanly and applies an organic radial/elliptical feather +
// subtle dark-edge luminance keying so artworks melt seamlessly into one fresco.
// ---------------------------------------------------------------------------
function buildSoftTile(img, entry, maxDim = 440) {
  const nw = img.naturalWidth || img.width || 1024;
  const nh = img.naturalHeight || img.height || 1024;
  const sx = Math.round(entry.x * nw);
  const sy = Math.round(entry.y * nh);
  const sw = Math.max(16, Math.round(entry.w * nw));
  const sh = Math.max(16, Math.round(entry.h * nh));

  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const dw = Math.max(16, Math.round(sw * scale));
  const dh = Math.max(16, Math.round(sh * scale));

  const c = document.createElement('canvas');
  c.width = dw;
  c.height = dh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);

  const id = ctx.getImageData(0, 0, dw, dh);
  const d = id.data;
  const invRx = 2 / dw;
  const invRy = 2 / dh;
  const isMandala = entry.mood === 'mandala';
  const innerR = isMandala ? 0.68 : 0.56;
  const outerR = isMandala ? 0.99 : 0.97;

  for (let py = 0; py < dh; py++) {
    const ny = py * invRy - 1.0;
    const ny2 = ny * ny;
    for (let px = 0; px < dw; px++) {
      const nx = px * invRx - 1.0;
      // Blend circle + squircle distance so full figures stay lush while corners melt away
      const rCirc = Math.sqrt(nx * nx + ny2);
      const rSq = Math.pow(Math.pow(Math.abs(nx), 2.6) + Math.pow(Math.abs(ny), 2.6), 1 / 2.6);
      const r = isMandala ? rCirc : (rCirc * 0.65 + rSq * 0.35);

      const idx = (py * dw + px) * 4;
      if (r >= outerR) {
        d[idx + 3] = 0;
        continue;
      }

      const red = d[idx];
      const grn = d[idx + 1];
      const blu = d[idx + 2];
      const lum = (0.299 * red + 0.587 * grn + 0.114 * blu) / 255;

      // Smooth radial feather
      let alpha = 1.0 - smoothstep(innerR, outerR, r);

      // On the outer skirt, dissolve dark obsidian backgrounds earlier while keeping flames/halos bright
      if (r > 0.42) {
        const edgeZone = smoothstep(0.42, 0.90, r);
        const darkDissolve = smoothstep(0.04, 0.24, lum);
        alpha *= lerp(1.0, darkDissolve, edgeZone * 0.78);
      }

      // Subtle warm pigment vibrancy boost so deities glow vividly through WebGL2 tone mapping
      const sat = 1.12;
      const gray = 0.299 * red + 0.587 * grn + 0.114 * blu;
      d[idx]     = clamp(Math.round(gray + (red - gray) * sat), 0, 255);
      d[idx + 1] = clamp(Math.round(gray + (grn - gray) * sat), 0, 255);
      d[idx + 2] = clamp(Math.round(gray + (blu - gray) * sat), 0, 255);
      d[idx + 3] = Math.round(clamp(alpha, 0, 1) * 255);
    }
  }
  ctx.putImageData(id, 0, 0);
  return { canvas: c, w: dw, h: dh, aspect: dw / dh };
}

// ---------------------------------------------------------------------------
// 7-SLOT LIVING PANORAMIC FRESCO ARCHITECTURE
// Non-harmonic staggered lifecycles ensure continuous, hypnotic transformation
// across the whole screen without ever going static or changing all at once.
// ---------------------------------------------------------------------------
const SLOT_BLUEPRINTS = [
  // 0. Central Rotating Cosmic Mandala Heart (background heart behind the Yantra)
  {
    role: 'mandala',
    x: 0.50, y: 0.50, sizeH: 0.88, baseAlpha: 0.58,
    holdSec: 12.8, morphSec: 3.6, phaseOffset: 3.2,
    parallax: 0.35, floatAmp: 0.008, floatFreq: 0.22,
    breathAmp: 0.036, breathFreq: 0.26, spinSpeed: 0.036,
    prefMoods: ['mandala'],
    prefTradition: null,
  },
  // 1. Hero Left Monumental Deity (opens Tibetan, alternates continuously across both traditions)
  {
    role: 'hero-left',
    x: 0.215, y: 0.535, sizeH: 0.84, baseAlpha: 0.94,
    holdSec: 7.8, morphSec: 3.2, phaseOffset: 1.4,
    parallax: 0.92, floatAmp: 0.018, floatFreq: 0.34,
    breathAmp: 0.032, breathFreq: 0.42, spinSpeed: 0,
    prefMoods: ['wrathful', 'cosmic', 'peaceful'],
    prefTradition: 'tibet',
  },
  // 2. Hero Right Monumental Deity (opens Hindu, alternates continuously across both traditions)
  {
    role: 'hero-right',
    x: 0.785, y: 0.535, sizeH: 0.84, baseAlpha: 0.94,
    holdSec: 8.9, morphSec: 3.3, phaseOffset: 4.9,
    parallax: 0.92, floatAmp: 0.018, floatFreq: 0.31,
    breathAmp: 0.032, breathFreq: 0.38, spinSpeed: 0,
    prefMoods: ['wrathful', 'cosmic', 'peaceful'],
    prefTradition: 'hindu',
  },
  // 3. Upper-Left Celestial Choir Presence (opens Hindu)
  {
    role: 'upper-left',
    x: 0.365, y: 0.215, sizeH: 0.46, baseAlpha: 0.78,
    holdSec: 6.8, morphSec: 3.0, phaseOffset: 2.6,
    parallax: 0.62, floatAmp: 0.022, floatFreq: 0.44,
    breathAmp: 0.042, breathFreq: 0.52, spinSpeed: 0,
    prefMoods: ['peaceful', 'cosmic', 'wrathful'],
    prefTradition: 'hindu',
  },
  // 4. Upper-Right Celestial Choir Presence (opens Tibetan)
  {
    role: 'upper-right',
    x: 0.635, y: 0.215, sizeH: 0.46, baseAlpha: 0.78,
    holdSec: 7.4, morphSec: 3.0, phaseOffset: 5.8,
    parallax: 0.62, floatAmp: 0.022, floatFreq: 0.41,
    breathAmp: 0.042, breathFreq: 0.48, spinSpeed: 0,
    prefMoods: ['peaceful', 'cosmic', 'wrathful'],
    prefTradition: 'tibet',
  },
  // 5. Outer Far-Left Sanctuary Flank (opens Hindu)
  {
    role: 'flank-left',
    x: 0.068, y: 0.245, sizeH: 0.48, baseAlpha: 0.70,
    holdSec: 9.6, morphSec: 3.4, phaseOffset: 6.4,
    parallax: 0.50, floatAmp: 0.020, floatFreq: 0.29,
    breathAmp: 0.035, breathFreq: 0.35, spinSpeed: 0,
    prefMoods: ['peaceful', 'wrathful', 'cosmic'],
    prefTradition: 'hindu',
  },
  // 6. Outer Far-Right Sanctuary Flank (opens Tibetan)
  {
    role: 'flank-right',
    x: 0.932, y: 0.245, sizeH: 0.48, baseAlpha: 0.70,
    holdSec: 10.4, morphSec: 3.4, phaseOffset: 8.1,
    parallax: 0.50, floatAmp: 0.020, floatFreq: 0.27,
    breathAmp: 0.035, breathFreq: 0.33, spinSpeed: 0,
    prefMoods: ['peaceful', 'wrathful', 'cosmic'],
    prefTradition: 'tibet',
  },
];

// Floating golden embers & incense motes
function makeEmbers(count = 46) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const s = (i + 1) * 1.61803398875;
    out.push({
      x: (s * 73.13) % 1,
      y: (s * 41.79) % 1,
      r: 1.0 + ((s * 19.3) % 2.8),
      vy: 0.012 + ((s * 29.7) % 0.030),
      swayAmp: 0.008 + ((s * 13.1) % 0.024),
      swayFreq: 0.4 + ((s * 7.3) % 1.1),
      phase: (s * 97.1) % TAU,
      hueMix: (s * 11.7) % 1,
    });
  }
  return out;
}

export function createLivingPantheon() {
  const W = 1152;
  const H = 648;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });

  // Softly extracted tiles keyed by PANTHEON_CATALOG entry.id
  const tiles = new Map();
  const loadedAtlases = new Set();
  let loadStarted = false;
  let loadedCount = 0;

  let currentTheme = 'pantheon'; // 'pantheon' | 'naraka' | 'vajra'
  let currentWorldHint = '';
  let lastRenderTime = -1;
  let clockT = 0;
  let dirty = true;

  // Anti-repeat history ring so the engine truly cycles through all 56 deities
  const recentIds = [];
  const MAX_RECENT = 26;

  // Live slot state
  const slots = SLOT_BLUEPRINTS.map((bp, idx) => ({
    bp,
    idx,
    currId: null,
    nextId: null,
    timer: bp.phaseOffset,
    morphing: false,
    morphT: 0,
    morphDur: bp.morphSec,
    traditionBias: bp.prefTradition,
    swapCount: 0,
  }));

  const embers = makeEmbers(48);

  function rememberId(id) {
    if (!id) return;
    recentIds.push(id);
    if (recentIds.length > MAX_RECENT) recentIds.shift();
  }

  function activeIdSet(excludeSlotIdx = -1) {
    const s = new Set();
    for (let i = 0; i < slots.length; i++) {
      if (i === excludeSlotIdx) continue;
      if (slots[i].currId) s.add(slots[i].currId);
      if (slots[i].nextId) s.add(slots[i].nextId);
    }
    return s;
  }

  // Pick the richest next deity for a slot: balances Tibetan & Hindu traditions,
  // respects mood preferences & world hints, and explores the entire 56-artwork library.
  function pickNextDeity(slot, allowHint = false) {
    const readyEntries = PANTHEON_CATALOG.filter((e) => tiles.has(e.id));
    if (readyEntries.length === 0) return null;

    const busy = activeIdSet(slot.idx);
    const bp = slot.bp;

    // Alternate Tibetan & Hindu traditions over time on hero & choir slots so both shine continuously!
    let desiredTradition = null;
    if (bp.role !== 'mandala') {
      if (slot.swapCount === 0 && bp.prefTradition) {
        desiredTradition = bp.prefTradition;
      } else {
        // Count currently visible traditions and lean toward the underrepresented one + alternate per slot
        let tibetVis = 0;
        let hinduVis = 0;
        for (const s of slots) {
          const e = s.currId ? ENTRY_BY_ID.get(s.currId) : null;
          if (e?.tradition === 'tibet') tibetVis++;
          else if (e?.tradition === 'hindu') hinduVis++;
        }
        if (tibetVis > hinduVis + 1) desiredTradition = 'hindu';
        else if (hinduVis > tibetVis + 1) desiredTradition = 'tibet';
        else desiredTradition = ((slot.swapCount + slot.idx) % 2 === 0) ? 'tibet' : 'hindu';
      }
    }

    let best = null;
    let bestScore = -1e9;
    const allowDuplicate = readyEntries.length <= slots.length;

    for (let i = 0; i < readyEntries.length; i++) {
      const e = readyEntries[i];
      if (e.id === slot.currId) continue;
      if (!allowDuplicate && busy.has(e.id)) continue;

      let score = Math.random() * 2.2;

      if (busy.has(e.id)) score -= 40;

      // Strongly reward deities that haven't appeared recently (explores all 56!)
      const recIdx = recentIds.lastIndexOf(e.id);
      if (recIdx === -1) score += 8.5;
      else score -= (1 - (recentIds.length - recIdx) / MAX_RECENT) * 8.5;

      // Role-specific mood affinity
      if (bp.role === 'mandala') {
        if (e.mood === 'mandala') score += 16.0;
        else if (e.mood === 'cosmic') score += 3.0;
        else score -= 8.0;
      } else {
        if (e.mood === 'mandala') score -= 9.0;
        if (bp.prefMoods.includes(e.mood)) score += 2.2;
      }

      // Theme flavor (soft bias, never excludes the rest of the 56 library!)
      if (currentTheme === 'naraka') {
        if (e.mood === 'wrathful') score += 2.6;
      } else if (currentTheme === 'vajra') {
        if (e.mood === 'cosmic' || e.mood === 'mandala') score += 2.2;
      }

      // Balanced Tibetan Buddhist <-> Hindu Deity weave (strongly enforced!)
      if (desiredTradition) {
        if (e.tradition === desiredTradition) score += 9.0;
        else score -= 4.0;
      }

      // Opening world-specific signature affinity on the first wave
      if (allowHint && currentWorldHint && e.hints && e.hints.includes(currentWorldHint)) {
        score += 11.5;
      }
      if (allowHint && currentTheme !== 'pantheon' && e.hints && e.hints.includes(currentTheme)) {
        score += 5.5;
      }

      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }

    return best ? best.id : readyEntries[0].id;
  }

  function hydrateEmptySlots() {
    let filledAny = false;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (!slot.currId) {
        const picked = pickNextDeity(slot, i <= 2);
        if (picked) {
          slot.currId = picked;
          rememberId(picked);
          filledAny = true;
        }
      }
    }
    if (filledAny) dirty = true;
  }

  async function loadAtlas(atlasDef, { deferHydrate = false } = {}) {
    if (loadedAtlases.has(atlasDef.id)) return;
    loadedAtlases.add(atlasDef.id);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = atlasDef.src;
      await img.decode();
      const entries = PANTHEON_CATALOG.filter((e) => e.atlas === atlasDef.id);
      for (const entry of entries) {
        const maxDim = entry.mood === 'mandala' ? 480 : 420;
        tiles.set(entry.id, buildSoftTile(img, entry, maxDim));
        loadedCount++;
      }
      if (!deferHydrate) hydrateEmptySlots();
      dirty = true;
    } catch {
      // Missing or blocked asset fails silently; remaining library continues smoothly.
    }
  }

  function ensureLoaded() {
    if (loadStarted) return;
    loadStarted = true;
    const p0 = ATLAS_SOURCES.filter((a) => a.priority === 0);
    const p1 = ATLAS_SOURCES.filter((a) => a.priority === 1);
    const p2 = ATLAS_SOURCES.filter((a) => a.priority === 2);

    // Load Priority 0 atomically in parallel so Frame 1 bursts open with BOTH Tibetan & Hindu
    // deities + rotating Mandala with zero duplicates.
    const fallbackTimer = setTimeout(() => hydrateEmptySlots(), 750);
    Promise.all(p0.map((a) => loadAtlas(a, { deferHydrate: true }))).then(async () => {
      clearTimeout(fallbackTimer);
      hydrateEmptySlots();
      dirty = true;
      // Stream Priority 1 & 2 gently in the background without blocking 60fps animation
      for (const a of [...p1, ...p2]) {
        await new Promise((r) => setTimeout(r, 85));
        await loadAtlas(a);
      }
    });
  }

  function setTheme(themeId = 'pantheon', worldHint = '') {
    const nextTheme = themeId || 'pantheon';
    const nextHint = worldHint || '';
    const changed = nextTheme !== currentTheme || nextHint !== currentWorldHint;
    currentTheme = nextTheme;
    currentWorldHint = nextHint;
    if (!changed) return;

    // Gently cue the hero slots to transition toward the new world's opening resonance
    if (tiles.size > 0) {
      for (let i = 0; i <= 2; i++) {
        const slot = slots[i];
        const picked = pickNextDeity(slot, true);
        if (picked && picked !== slot.currId) {
          if (!slot.currId) {
            slot.currId = picked;
            rememberId(picked);
          } else {
            slot.nextId = picked;
            slot.morphing = true;
            slot.morphT = 0;
            rememberId(picked);
          }
        }
      }
      dirty = true;
    }
  }

  function shiftNow() {
    ensureLoaded();
    if (tiles.size === 0) return;
    // Trigger an immediate majestic cascading metamorphosis across all visible slots
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const picked = pickNextDeity(slot, false);
      if (picked && picked !== slot.currId) {
        slot.nextId = picked;
        slot.morphing = true;
        slot.morphT = 0.01;
        slot.morphDur = 2.2 + i * 0.14;
        slot.swapCount++;
        rememberId(picked);
      }
    }
    dirty = true;
  }

  function getActiveSummary() {
    const names = [];
    for (const idx of [1, 2, 0, 3, 4]) {
      const slot = slots[idx];
      const id = (slot?.morphing && slot.morphT > 0.45 && slot.nextId) ? slot.nextId : slot?.currId;
      const e = id ? ENTRY_BY_ID.get(id) : null;
      if (e) names.push(e.name);
    }
    return {
      loaded: loadedCount,
      total: PANTHEON_CATALOG.length,
      names,
      label: names.slice(0, 4).join(' · '),
    };
  }

  function drawDeitySprite(entryId, cx, cy, targetSize, alpha, scale, rot, glowBoost = 0) {
    const tile = tiles.get(entryId);
    const entry = ENTRY_BY_ID.get(entryId);
    if (!tile || !entry || alpha <= 0.004) return;

    const dw = targetSize * Math.min(1.18, Math.max(0.84, tile.aspect)) * scale;
    const dh = targetSize * scale;

    ctx.save();
    ctx.translate(cx, cy);
    if (rot !== 0) ctx.rotate(rot);

    // Subtle colored sacred aureole behind the figure (amplifies gracefully during metamorphosis)
    const [gr, gg, gb] = entry.glow;
    const auraR = Math.max(dw, dh) * (0.64 + 0.16 * glowBoost);
    const auraA = clamp(alpha * (0.20 + 0.34 * glowBoost), 0, 0.62);
    if (auraA > 0.01) {
      const grad = ctx.createRadialGradient(0, 0, auraR * 0.06, 0, 0, auraR);
      grad.addColorStop(0, `rgba(${gr},${gg},${gb},${(auraA * 0.85).toFixed(3)})`);
      grad.addColorStop(0.52, `rgba(${gr},${gg},${gb},${(auraA * 0.32).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${gr},${gg},${gb},0)`);
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, TAU);
      ctx.fill();
    }

    // Draw the softly feathered deity painting
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.drawImage(tile.canvas, -dw * 0.5, -dh * 0.5, dw, dh);

    // Luminous gold-leaf pulse bloom during metamorphosis seam
    if (glowBoost > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(alpha * glowBoost * 0.28, 0, 0.38);
      ctx.drawImage(tile.canvas, -dw * 0.515, -dh * 0.515, dw * 1.03, dh * 1.03);
    }

    ctx.restore();
  }

  function renderFrame(t, dt, active, parallaxX = 0, parallaxY = 0) {
    if (!active) return false;
    ensureLoaded();

    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.40);
    clockT += safeDt;

    // Advance every slot's independent metamorphosis clock
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const bp = slot.bp;
      if (!slot.currId) continue;

      if (slot.morphing) {
        slot.morphT += safeDt / (slot.morphDur || bp.morphSec);
        if (slot.morphT >= 1.0) {
          slot.currId = slot.nextId || slot.currId;
          slot.nextId = null;
          slot.morphing = false;
          slot.morphT = 0;
          slot.morphDur = bp.morphSec;
          slot.timer = 0;
        }
      } else {
        slot.timer += safeDt;
        if (slot.timer >= bp.holdSec && tiles.size > slots.length) {
          const picked = pickNextDeity(slot, false);
          if (picked && picked !== slot.currId) {
            slot.nextId = picked;
            slot.morphing = true;
            slot.morphT = 0;
            slot.morphDur = bp.morphSec;
            slot.swapCount++;
            rememberId(picked);
          } else {
            slot.timer = 0;
          }
        }
      }
    }

    // Throttle 2D fresco redraw + WebGL texSubImage2D to ~24fps (buttery smooth for drifting sacred art, ultra-light GPU load)
    const now = performance.now();
    if (!dirty && lastRenderTime >= 0 && (now - lastRenderTime) < 40) {
      return false;
    }
    lastRenderTime = now;
    dirty = false;

    // 1. Rich obsidian-indigo / cinnabar-gold atmospheric temple sky
    const heroL = slots[1].currId ? ENTRY_BY_ID.get(slots[1].currId) : null;
    const heroR = slots[2].currId ? ENTRY_BY_ID.get(slots[2].currId) : null;
    const cL = heroL ? heroL.glow : [240, 118, 52];
    const cR = heroR ? heroR.glow : [104, 162, 248];

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#05040a';
    ctx.fillRect(0, 0, W, H);

    // Dual atmospheric pigment washes harmonizing the left and right guardians
    const washL = ctx.createRadialGradient(W * 0.22, H * 0.52, 20, W * 0.22, H * 0.52, W * 0.44);
    washL.addColorStop(0, `rgba(${cL[0]},${cL[1]},${cL[2]},0.22)`);
    washL.addColorStop(0.55, `rgba(${cL[0]},${cL[1]},${cL[2]},0.07)`);
    washL.addColorStop(1, 'rgba(5,4,10,0)');
    ctx.fillStyle = washL;
    ctx.fillRect(0, 0, W, H);

    const washR = ctx.createRadialGradient(W * 0.78, H * 0.52, 20, W * 0.78, H * 0.52, W * 0.44);
    washR.addColorStop(0, `rgba(${cR[0]},${cR[1]},${cR[2]},0.22)`);
    washR.addColorStop(0.55, `rgba(${cR[0]},${cR[1]},${cR[2]},0.07)`);
    washR.addColorStop(1, 'rgba(5,4,10,0)');
    ctx.fillStyle = washR;
    ctx.fillRect(0, 0, W, H);

    // Subtle sacred golden lotus-ray nebula in the deep background
    const centerGlow = ctx.createRadialGradient(W * 0.5, H * 0.5, 16, W * 0.5, H * 0.5, H * 0.62);
    centerGlow.addColorStop(0, 'rgba(255,192,98,0.14)');
    centerGlow.addColorStop(0.5, 'rgba(130,52,72,0.08)');
    centerGlow.addColorStop(1, 'rgba(5,4,10,0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, W, H);

    // 2. Render slots back-to-front: Mandala heart (0) -> Flanks (5,6) -> Celestial choir (3,4) -> Hero guardians (1,2)
    const drawOrder = [0, 5, 6, 3, 4, 1, 2];
    const pxOff = clamp(parallaxX, -1, 1) * 26;
    const pyOff = clamp(parallaxY, -1, 1) * 16;

    for (let k = 0; k < drawOrder.length; k++) {
      const slot = slots[drawOrder[k]];
      if (!slot.currId) continue;
      const bp = slot.bp;

      const floatY = Math.sin(clockT * bp.floatFreq + bp.phaseOffset) * (H * bp.floatAmp);
      const floatX = Math.cos(clockT * bp.floatFreq * 0.67 + bp.phaseOffset) * (W * bp.floatAmp * 0.45);
      const breath = 1.0 + Math.sin(clockT * bp.breathFreq + bp.phaseOffset * 1.3) * bp.breathAmp;

      const cx = bp.x * W + floatX + pxOff * bp.parallax;
      const cy = bp.y * H + floatY + pyOff * bp.parallax;
      const size = bp.sizeH * H;
      const rot = bp.spinSpeed ? (clockT * bp.spinSpeed) : Math.sin(clockT * 0.18 + bp.phaseOffset) * 0.014;

      if (slot.morphing && slot.nextId && slot.morphT > 0) {
        const m = easeInOutSine(slot.morphT);
        // Alchemical bell curve: golden radiance peaks right as the two deities fuse
        const seam = Math.sin(m * Math.PI);
        const outAlpha = bp.baseAlpha * (1.0 - smoothstep(0.08, 0.92, m));
        const inAlpha = bp.baseAlpha * smoothstep(0.08, 0.92, m);
        const outScale = breath * (1.0 + 0.08 * m);
        const inScale = breath * (0.90 + 0.10 * m);
        const outRise = -14 * m;
        const inRise = 14 * (1 - m);

        drawDeitySprite(slot.currId, cx, cy + outRise, size, outAlpha, outScale, rot + 0.025 * m, seam * 0.85);
        drawDeitySprite(slot.nextId, cx, cy + inRise, size, inAlpha, inScale, rot - 0.025 * (1 - m), seam * 1.05);
      } else {
        drawDeitySprite(slot.currId, cx, cy, size, bp.baseAlpha, breath, rot, 0.08 + 0.06 * Math.sin(clockT * 0.6 + bp.phaseOffset));
      }
    }

    // 3. Soft incense-gold & ember motes rising across the living fresco
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < embers.length; i++) {
      const p = embers[i];
      const yNorm = 1.0 - ((p.y + clockT * p.vy) % 1.0);
      const xNorm = p.x + Math.sin(clockT * p.swayFreq + p.phase) * p.swayAmp;
      const ex = xNorm * W;
      const ey = yNorm * H;
      const lifeFade = Math.sin(yNorm * Math.PI);
      const twinkle = 0.55 + 0.45 * Math.sin(clockT * 2.4 + p.phase * 2.1);
      const a = lifeFade * twinkle * 0.44;
      if (a <= 0.015) continue;

      const r = p.r * (0.85 + 0.35 * twinkle);
      const col = p.hueMix > 0.65
        ? `rgba(255,226,148,${a.toFixed(3)})`
        : p.hueMix > 0.30
          ? `rgba(255,148,74,${a.toFixed(3)})`
          : `rgba(148,196,255,${(a * 0.85).toFixed(3)})`;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ex, ey, r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // 4. Subtle vignette frame so outer edges merge silkily into the cosmic void
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.36, W * 0.5, H * 0.5, W * 0.60);
    vig.addColorStop(0, 'rgba(5,4,10,0)');
    vig.addColorStop(0.76, 'rgba(5,4,10,0.08)');
    vig.addColorStop(1, 'rgba(5,4,10,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    return true;
  }

  return {
    canvas,
    ensureLoaded,
    setTheme,
    shiftNow,
    getActiveSummary,
    render: renderFrame,
    get ready() { return tiles.size > 0; },
    get loadedCount() { return loadedCount; },
    get totalCount() { return PANTHEON_CATALOG.length; },
  };
}
