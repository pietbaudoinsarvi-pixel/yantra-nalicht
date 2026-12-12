// Semantic resonance map of the Linga Bhairavi Stuti (33 sacred names + 4 concluding anchors).
// Fragments the Stuti semantically across every dimension of Yantra Nalicht Studio so the chant
// reverberates through geometry, shaders, 22-shruti Sivasutra vocal formants, and hover tooltips.

// Six semantic pillars connecting the 33 names to visual, geometric, and acoustic realms:
// - source:   self-manifested stillness, void, core spine, Dhyanalinga equilibrium
// - womb:     cosmic creation, golden ratio, flowers, abundance, starlight dew
// - flow:     serpent kundalini, cool moon, pouring nectar, fluid dynamics
// - fire:     three-eyed gaze, obsidian beauty, trident, fierce Devi fire, metalwork
// - sanctum:  temples, sovereign architecture, protection, cosmic order, horizons
// - mukti:    dissolving suffering, supreme ecstasy, liberation, sacred sound

export const STUTI_NAMES = Object.freeze([
  {
    index: 1,
    sanskrit: 'Gurubhyo Namah Shri',
    short: 'Gurubhyo',
    meaning: 'Dispeller of darkness who opens the inner path',
    pillar: 'source',
    chakra: 7,
    dhyana: 0.75,
    bhairavi: 0.45,
    shruti: 0,
    vowels: ['u', 'u', 'o', 'a', 'i'],
    tags: ['hologram', 'kern', 'source', 'nalicht', 'dhyanalinga'],
  },
  {
    index: 2,
    sanskrit: 'Swayambho Namah Shri',
    short: 'Swayambho',
    meaning: 'The self-manifested one, born of nothing outside herself',
    pillar: 'source',
    chakra: 6,
    dhyana: 0.80,
    bhairavi: 0.55,
    shruti: 4,
    vowels: ['a', 'a', 'o', 'a', 'i'],
    tags: ['bron', 'source', 'bindu', 'dhyanalinga', 'linga-bhairavi'],
  },
  {
    index: 3,
    sanskrit: 'Swadharini Namah Shri',
    short: 'Swadharini',
    meaning: 'Steadily rooted in her own undivided stillness',
    pillar: 'source',
    chakra: 5,
    dhyana: 0.90,
    bhairavi: 0.35,
    shruti: 7,
    vowels: ['a', 'a', 'i', 'i', 'a'],
    tags: ['dhyanalinga', 'stillness', 'sumi-inkt', 'tanpura'],
  },
  {
    index: 4,
    sanskrit: 'Maha Kalyani Namah Shri',
    short: 'Maha Kalyani',
    meaning: 'Great bestower of auspicious beauty and grace',
    pillar: 'womb',
    chakra: 4,
    dhyana: 0.45,
    bhairavi: 0.70,
    shruti: 7,
    vowels: ['a', 'a', 'a', 'a', 'i'],
    tags: ['bloemen', 'flowers', 'bhoopali', 'sterrentuin'],
  },
  {
    index: 5,
    sanskrit: 'Maha Bhadrani Namah Shri',
    short: 'Maha Bhadrani',
    meaning: 'Great sanctuary of safety, shelter, and deep blessing',
    pillar: 'sanctum',
    chakra: 4,
    dhyana: 0.70,
    bhairavi: 0.55,
    shruti: 9,
    vowels: ['a', 'a', 'a', 'a', 'i'],
    tags: ['tempels', 'temples', 'horizon', 'dome'],
  },
  {
    index: 6,
    sanskrit: 'Maheshwari Namah Shri',
    short: 'Maheshwari',
    meaning: 'Supreme feminine sovereign of the cosmos',
    pillar: 'sanctum',
    chakra: 6,
    dhyana: 0.55,
    bhairavi: 0.85,
    shruti: 13,
    vowels: ['a', 'e', 'a', 'i', 'a'],
    tags: ['godheden', 'deities', 'sriyantra', 'bhairavi-yantra'],
  },
  {
    index: 7,
    sanskrit: 'Nageshwari Namah Shri',
    short: 'Nageshwari',
    meaning: 'Mistress of serpents and the seven-coiled kundalini',
    pillar: 'flow',
    chakra: 1,
    dhyana: 0.85,
    bhairavi: 0.75,
    shruti: 6,
    vowels: ['a', 'e', 'a', 'i', 'a'],
    tags: ['avudaiyar', 'full-nada', 'pungi', 'sitar', 'wierook', 'plasma'],
  },
  {
    index: 8,
    sanskrit: 'Vishweshwari Namah Shri',
    short: 'Vishweshwari',
    meaning: 'Queen of the entire woven universe',
    pillar: 'sanctum',
    chakra: 6,
    dhyana: 0.65,
    bhairavi: 0.65,
    shruti: 13,
    vowels: ['i', 'e', 'a', 'i', 'a'],
    tags: ['oneindig', 'indrasnet', 'kosmos', '4d'],
  },
  {
    index: 9,
    sanskrit: 'Someshwari Namah Shri',
    short: 'Someshwari',
    meaning: 'Lady of the cool luminous moon and quiet waters',
    pillar: 'flow',
    chakra: 6,
    dhyana: 0.82,
    bhairavi: 0.40,
    shruti: 15,
    vowels: ['o', 'e', 'a', 'i', 'a'],
    tags: ['nakshatra', 'nevel', 'inkt-water', 'sterrenstof', 'chroom'],
  },
  {
    index: 10,
    sanskrit: 'Dukha Samhari Namah Shri',
    short: 'Dukha Samhari',
    meaning: 'Dissolver of deep sorrow and hidden heaviness',
    pillar: 'mukti',
    chakra: 4,
    dhyana: 0.50,
    bhairavi: 0.85,
    shruti: 2,
    vowels: ['u', 'a', 'a', 'a', 'i'],
    tags: ['tibet', 'bhairav', 'marwa', 'zwaarte'],
  },
  {
    index: 11,
    sanskrit: 'Hiranya Garbhini Namah Shri',
    short: 'Hiranya Garbhini',
    meaning: 'Mother of the golden cosmic womb of creation',
    pillar: 'womb',
    chakra: 3,
    dhyana: 0.55,
    bhairavi: 0.78,
    shruti: 7,
    vowels: ['i', 'a', 'a', 'i', 'i'],
    tags: ['goudgravure', 'vloeibaar-goud', 'phi', 'goldenAngle', 'smederij'],
  },
  {
    index: 12,
    sanskrit: 'Amrita Varshini Namah Shri',
    short: 'Amrita Varshini',
    meaning: 'Showerer of luminous immortal nectar',
    pillar: 'flow',
    chakra: 7,
    dhyana: 0.55,
    bhairavi: 0.68,
    shruti: 17,
    vowels: ['a', 'i', 'a', 'i', 'i'],
    tags: ['sterrenbloem', 'sterrentuin', 'desh', 'caustics', 'fluid'],
  },
  {
    index: 13,
    sanskrit: 'Bhakta Rakshini Namah Shri',
    short: 'Bhakta Rakshini',
    meaning: 'Fierce unwavering protector of those who open to her',
    pillar: 'sanctum',
    chakra: 3,
    dhyana: 0.45,
    bhairavi: 0.90,
    shruti: 9,
    vowels: ['a', 'a', 'a', 'i', 'i'],
    tags: ['ijzerwerk', 'damast', 'titanium', 'periferie'],
  },
  {
    index: 14,
    sanskrit: 'Saubhagya Dayini Namah Shri',
    short: 'Saubhagya Dayini',
    meaning: 'Giver of radiant fortune and living grace',
    pillar: 'womb',
    chakra: 4,
    dhyana: 0.45,
    bhairavi: 0.75,
    shruti: 16,
    vowels: ['a', 'u', 'a', 'i', 'i'],
    tags: ['bismut', 'iridescentie', 'dispersie', 'gloed'],
  },
  {
    index: 15,
    sanskrit: 'Sarva Janani Namah Shri',
    short: 'Sarva Janani',
    meaning: 'Universal mother from whom all forms emerge',
    pillar: 'womb',
    chakra: 2,
    dhyana: 0.60,
    bhairavi: 0.75,
    shruti: 0,
    vowels: ['a', 'a', 'a', 'a', 'i'],
    tags: ['recursion', 'symOrder', 'menger', 'secondForm'],
  },
  {
    index: 16,
    sanskrit: 'Garbha Dayini Namah Shri',
    short: 'Garbha Dayini',
    meaning: 'Keeper of sacred womb-space and living manifestation',
    pillar: 'womb',
    chakra: 2,
    dhyana: 0.62,
    bhairavi: 0.72,
    shruti: 4,
    vowels: ['a', 'a', 'a', 'i', 'i'],
    tags: ['dhyanalinga-dome', 'tempelhorizon', 'vastu-ring', 'hoysala-ster'],
  },
  {
    index: 17,
    sanskrit: 'Shoonya Vasini Namah Shri',
    short: 'Shoonya Vasini',
    meaning: 'She who dwells in boundless emptiness, the womb of space',
    pillar: 'source',
    chakra: 7,
    dhyana: 0.96,
    bhairavi: 0.40,
    shruti: 18,
    vowels: ['u', 'a', 'a', 'i', 'i'],
    tags: ['oneindig', 'malkauns', 'hyperW', 'uit', 'dhyanalinga'],
  },
  {
    index: 18,
    sanskrit: 'Maha Nandini Namah Shri',
    short: 'Maha Nandini',
    meaning: 'Embodiment of overflowing bliss and ecstatic joy',
    pillar: 'mukti',
    chakra: 4,
    dhyana: 0.40,
    bhairavi: 0.88,
    shruti: 13,
    vowels: ['a', 'a', 'a', 'i', 'i'],
    tags: ['chimera', 'neon-laser', 'chroma-sfeer', 'caleidoscoop'],
  },
  {
    index: 19,
    sanskrit: 'Vameshwari Namah Shri',
    short: 'Vameshwari',
    meaning: 'Goddess of the untamed left-hand Tantric current',
    pillar: 'flow',
    chakra: 2,
    dhyana: 0.35,
    bhairavi: 0.92,
    shruti: 11,
    vowels: ['a', 'e', 'a', 'i', 'a'],
    tags: ['vortex', 'torsie', 'inversie', 'hexapool'],
  },
  {
    index: 20,
    sanskrit: 'Karma Palini Namah Shri',
    short: 'Karma Palini',
    meaning: 'Upholder of cosmic rhythm, pattern, and consequence',
    pillar: 'sanctum',
    chakra: 3,
    dhyana: 0.70,
    bhairavi: 0.60,
    shruti: 9,
    vowels: ['a', 'a', 'a', 'i', 'i'],
    tags: ['itjing', 'girih', 'blauwdruk', 'primeClock', 'harmonicP'],
  },
  {
    index: 21,
    sanskrit: 'Yonishwari Namah Shri',
    short: 'Yonishwari',
    meaning: 'Mistress of the sacred triangle and origin of life',
    pillar: 'womb',
    chakra: 1,
    dhyana: 0.48,
    bhairavi: 0.92,
    shruti: 6,
    vowels: ['o', 'i', 'a', 'i', 'a'],
    tags: ['bhairavi-yantra', 'sriyantra', 'trikona', 'linga-bhairavi'],
  },
  {
    index: 22,
    sanskrit: 'Linga Roopini Namah Shri',
    short: 'Linga Roopini',
    meaning: 'She who stands in the primordial ellipsoid form of the Linga',
    pillar: 'source',
    chakra: 5,
    dhyana: 0.92,
    bhairavi: 0.92,
    shruti: 0,
    vowels: ['i', 'a', 'u', 'i', 'i'],
    tags: ['dhyanalinga', 'linga-bhairavi', 'dhyana-bhairavi-sangam', 'dhyanaAmt', 'bhairaviAmt'],
  },
  {
    index: 23,
    sanskrit: 'Shyama Sundari Namah Shri',
    short: 'Shyama Sundari',
    meaning: 'Dark obsidian beauty glowing from the depth of night',
    pillar: 'fire',
    chakra: 5,
    dhyana: 0.85,
    bhairavi: 0.88,
    shruti: 15,
    vowels: ['a', 'a', 'u', 'a', 'i'],
    tags: ['dhyanalinga', 'metalMode', 'smederij', 'obsidian', 'lichtsmidse'],
  },
  {
    index: 24,
    sanskrit: 'Trinetrini Namah Shri',
    short: 'Trinetrini',
    meaning: 'The three-eyed one seeing beyond time and surface',
    pillar: 'fire',
    chakra: 6,
    dhyana: 0.55,
    bhairavi: 0.98,
    shruti: 20,
    vowels: ['i', 'e', 'i', 'i', 'a'],
    tags: ['linga-bhairavi', 'camera', 'dof', 'zoom', 'relief', 'chroma-sfeer'],
  },
  {
    index: 25,
    sanskrit: 'Sarva Mangali Namah Shri',
    short: 'Sarva Mangali',
    meaning: 'The all-auspicious radiance blessing every corner of space',
    pillar: 'sanctum',
    chakra: 4,
    dhyana: 0.62,
    bhairavi: 0.78,
    shruti: 7,
    vowels: ['a', 'a', 'a', 'a', 'i'],
    tags: ['schilderij', 'yaman', 'sacred-bowls', 'echos'],
  },
  {
    index: 26,
    sanskrit: 'Maha Yogini Namah Shri',
    short: 'Maha Yogini',
    meaning: 'Supreme master of union, stillness, and breath',
    pillar: 'source',
    chakra: 7,
    dhyana: 0.94,
    bhairavi: 0.65,
    shruti: 13,
    vowels: ['a', 'a', 'o', 'i', 'i'],
    tags: ['dhyanalinga', 'sefirot', 'lineFlex', 'jawari'],
  },
  {
    index: 27,
    sanskrit: 'Klesha Nashini Namah Shri',
    short: 'Klesha Nashini',
    meaning: 'Dissolver of mental friction and inner bondage',
    pillar: 'mukti',
    chakra: 5,
    dhyana: 0.65,
    bhairavi: 0.80,
    shruti: 2,
    vowels: ['e', 'a', 'a', 'i', 'i'],
    tags: ['naraka', 'vajra', 'nalicht', 'fosforP7', 'klank'],
  },
  {
    index: 28,
    sanskrit: 'Ugra Roopini Namah Shri',
    short: 'Ugra Roopini',
    meaning: 'Fierce, blazing, uncompromising fire of transformation',
    pillar: 'fire',
    chakra: 3,
    dhyana: 0.25,
    bhairavi: 1.00,
    shruti: 2,
    vowels: ['u', 'a', 'u', 'i', 'i'],
    tags: ['linga-bhairavi', 'kalligrafie', 'tibet-dorje-drolo', 'bhairav', 'lineWidth'],
  },
  {
    index: 29,
    sanskrit: 'Divya Kamini Namah Shri',
    short: 'Divya Kamini',
    meaning: 'Luminous enchantress drawing every gaze inward',
    pillar: 'mukti',
    chakra: 4,
    dhyana: 0.45,
    bhairavi: 0.86,
    shruti: 16,
    vowels: ['i', 'a', 'a', 'i', 'i'],
    tags: ['bhimpalasi', 'sterrentuin-hof', 'prompt', 'lineFlow'],
  },
  {
    index: 30,
    sanskrit: 'Kala Roopini Namah Shri',
    short: 'Kala Roopini',
    meaning: 'Embodiment of time itself, rhythmic and timeless',
    pillar: 'fire',
    chakra: 5,
    dhyana: 0.72,
    bhairavi: 0.84,
    shruti: 11,
    vowels: ['a', 'a', 'u', 'i', 'i'],
    tags: ['tempo', 'sacred-bowls', 'kalachakra', 'primeClock', 'dimAlpha'],
  },
  {
    index: 31,
    sanskrit: 'Trishoola Dharini Namah Shri',
    short: 'Trishoola Dharini',
    meaning: 'Wielder of the trident unifying will, action, and knowing',
    pillar: 'fire',
    chakra: 6,
    dhyana: 0.45,
    bhairavi: 0.96,
    shruti: 13,
    vowels: ['i', 'u', 'a', 'a', 'i'],
    tags: ['linga-bhairavi', 'trishula', 'curvature', 'harmonicQ', 'lineGrain'],
  },
  {
    index: 32,
    sanskrit: 'Yaksha Kamini Namah Shri',
    short: 'Yaksha Kamini',
    meaning: 'Beloved keeper of earth treasures and vibrant life force',
    pillar: 'womb',
    chakra: 1,
    dhyana: 0.42,
    bhairavi: 0.82,
    shruti: 4,
    vowels: ['a', 'a', 'a', 'i', 'i'],
    tags: ['bloemen', 'goudgravure', 'vloeibaar-goud', 'sterrenbloem'],
  },
  {
    index: 33,
    sanskrit: 'Mukti Dayini Namah Shri',
    short: 'Mukti Dayini',
    meaning: 'Ultimate giver of liberation beyond every boundary',
    pillar: 'mukti',
    chakra: 7,
    dhyana: 0.92,
    bhairavi: 0.92,
    shruti: 0,
    vowels: ['u', 'i', 'a', 'i', 'i'],
    tags: ['dhyana-bhairavi-sangam', 'bhairavi-stuti', 'reverb', 'mic'],
  },
].map(e => Object.freeze({ ...e, vowels: Object.freeze(e.vowels), tags: Object.freeze(e.tags) })));

export const STUTI_ANCHORS = Object.freeze([
  { sanskrit: 'Aum Maha Devi Linga Bhairavi Namah Shri', meaning: 'Salutations to the Great Goddess Linga Bhairavi', vowels: ['o', 'a', 'e', 'i', 'a', 'i'] },
  { sanskrit: 'Aum Shri Shambhavi Linga Bhairavi Namah Shri', meaning: 'Salutations to radiant Shambhavi Linga Bhairavi', vowels: ['o', 'i', 'a', 'a', 'i', 'i'] },
  { sanskrit: 'Aum Maha Shakti Linga Bhairavi Namah Shri', meaning: 'Salutations to Supreme Energy Linga Bhairavi', vowels: ['o', 'a', 'a', 'i', 'a', 'i'] },
  { sanskrit: 'Namah Shri Namah Shri Namah Shri Devi Namah Shri', meaning: 'Fourfold surrender to Devi', vowels: ['a', 'i', 'a', 'i', 'e', 'i'] },
].map(a => Object.freeze({ ...a, vowels: Object.freeze(a.vowels) })));

// Full 37-step cycle: 33 sacred names + 4 concluding mantras.
export const STUTI_CYCLE_LENGTH = STUTI_NAMES.length + STUTI_ANCHORS.length;

export function getStutiCycleEntry(stepIndex) {
  const idx = ((Math.floor(stepIndex) % STUTI_CYCLE_LENGTH) + STUTI_CYCLE_LENGTH) % STUTI_CYCLE_LENGTH;
  if (idx < STUTI_NAMES.length) {
    const n = STUTI_NAMES[idx];
    return {
      step: idx,
      total: STUTI_CYCLE_LENGTH,
      isAnchor: false,
      line: `Jai Bhairavi Devi ${n.sanskrit}`,
      short: n.short,
      meaning: n.meaning,
      pillar: n.pillar,
      chakra: n.chakra,
      shruti: n.shruti,
      vowels: n.vowels,
      dhyana: n.dhyana,
      bhairavi: n.bhairavi,
    };
  }
  const a = STUTI_ANCHORS[idx - STUTI_NAMES.length];
  return {
    step: idx,
    total: STUTI_CYCLE_LENGTH,
    isAnchor: true,
    line: a.sanskrit,
    short: 'Linga Bhairavi',
    meaning: a.meaning,
    pillar: 'mukti',
    chakra: 7,
    shruti: 0,
    vowels: a.vowels,
    dhyana: 0.78,
    bhairavi: 0.94,
  };
}

// Fast tag-to-fragment lookup for semantic whispers across controls, worlds, and tooltips.
const TAG_INDEX = new Map();
for (const entry of STUTI_NAMES) {
  for (const tag of entry.tags) {
    if (!TAG_INDEX.has(tag)) TAG_INDEX.set(tag, []);
    TAG_INDEX.get(tag).push(entry);
  }
}

function hashKey(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

// Return the most semantically resonant Stuti fragment for any world, option, or control key.
export function resolveStutiForKey(key, fallbackSeed = '') {
  if (key && TAG_INDEX.has(key)) {
    const list = TAG_INDEX.get(key);
    return list[hashKey(String(fallbackSeed || key)) % list.length];
  }
  const probe = String(key || fallbackSeed || '');
  if (/dhyana/i.test(probe)) return STUTI_NAMES[21]; // Linga Roopini
  if (/bhairavi|devi|shakti|kali|durga/i.test(probe)) return STUTI_NAMES[23]; // Trinetrini
  if (/tibet|vajra|drolo|mahakala|bardo|naraka/i.test(probe)) return STUTI_NAMES[9]; // Dukha Samhari
  if (/bloem|flower|lotus|sterrentuin|flora/i.test(probe)) return STUTI_NAMES[11]; // Amrita Varshini
  if (/temp|angkor|borobudur|hoysala|vastu/i.test(probe)) return STUTI_NAMES[4]; // Maha Bhadrani
  if (/inf|onei|kosm|4d|hyper|shoonya/i.test(probe)) return STUTI_NAMES[16]; // Shoonya Vasini
  if (/ijzer|iron|metal|smederij|damast|bismut|chroom|titan/i.test(probe)) return STUTI_NAMES[22]; // Shyama Sundari
  if (/fluid|water|inkt|wierook|plasma|nevel/i.test(probe)) return STUTI_NAMES[6]; // Nageshwari
  if (/sefirot|kern|bindu|hologram/i.test(probe)) return STUTI_NAMES[1]; // Swayambho
  if (/sound|nada|sitar|tanpura|bowl|chimera|stuti/i.test(probe)) return STUTI_NAMES[32]; // Mukti Dayini
  return STUTI_NAMES[hashKey(probe) % STUTI_NAMES.length];
}

// Resolve the active Stuti fragment for a live Studio state snapshot so the chant reverberates
// with whichever realm, fluid, metal, or Linga balance the user is sculpting right now.
export function resolveStutiForContext(ctx = {}) {
  const d = Number.isFinite(ctx.dhyanaAmt) ? ctx.dhyanaAmt : 0;
  const b = Number.isFinite(ctx.bhairaviAmt) ? ctx.bhairaviAmt : 0;
  if (d > 0.55 && b > 0.55) return STUTI_NAMES[21]; // Linga Roopini
  if (b > 0.65) {
    if (ctx.vortex > 0.35 || ctx.torsie > 120) return STUTI_NAMES[18]; // Vameshwari
    if (ctx.fluidMode === 'linga-bhairavi' || ctx.lineStyle === 'linga-bhairavi') return STUTI_NAMES[27]; // Ugra Roopini
    return STUTI_NAMES[23]; // Trinetrini
  }
  if (d > 0.65) {
    if (ctx.fluidMode === 'dhyanalinga') return STUTI_NAMES[6]; // Nageshwari
    if (ctx.hyperW > 0.3) return STUTI_NAMES[16]; // Shoonya Vasini
    return STUTI_NAMES[2]; // Swadharini
  }
  if (ctx.sterrenbloem > 0.4) return STUTI_NAMES[11]; // Amrita Varshini
  if (ctx.lineStyle && TAG_INDEX.has(ctx.lineStyle)) return resolveStutiForKey(ctx.lineStyle, ctx.worldId);
  if (ctx.fluidMode && ctx.fluidMode !== 'uit' && TAG_INDEX.has(ctx.fluidMode)) {
    return resolveStutiForKey(ctx.fluidMode, ctx.worldId);
  }
  if (ctx.metalMode && ctx.metalMode !== 'uit' && TAG_INDEX.has(ctx.metalMode)) {
    return resolveStutiForKey(ctx.metalMode, ctx.worldId);
  }
  if (ctx.worldId) return resolveStutiForKey(ctx.worldId, ctx.cat);
  return resolveStutiForKey(ctx.cat || 'bron');
}

// Compact whisper formatted for rich hover tooltips (zero em-dashes).
export function formatStutiWhisper(key, fallbackSeed = '') {
  const entry = resolveStutiForKey(key, fallbackSeed);
  return `Stuti · ${entry.short}: ${entry.meaning}`;
}
