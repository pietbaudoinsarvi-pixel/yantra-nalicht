// Etz Chaim: the 10 Sefirot plus the hidden gate Da'at,
// each woven metaphysically and mathematically into the 24 higher-dimensional yantras,
// the 3 Pillars, the 4 Worlds (Atzilut, Beriah, Yetzirah, Assiah) and the 22 Paths.

export const SEFIROT_POS = {
  keter:    [ 0.00,  0.86],
  chokmah:  [ 0.48,  0.62],
  binah:    [-0.48,  0.62],
  daat:     [ 0.00,  0.42],
  chesed:   [ 0.48,  0.18],
  gevurah:  [-0.48,  0.18],
  tiferet:  [ 0.00, -0.04],
  netzach:  [ 0.48, -0.34],
  hod:      [-0.48, -0.34],
  yesod:    [ 0.00, -0.58],
  malkuth:  [ 0.00, -0.88],
};

// The 22 classic paths of the Tree of Life (Sefer Yetzirah)
export const PADEN_22 = [
  ['keter', 'chokmah', 'א Alef'],
  ['keter', 'binah', 'ב Bet'],
  ['keter', 'tiferet', 'ג Gimel'],
  ['chokmah', 'binah', 'ד Dalet'],
  ['chokmah', 'tiferet', 'ה He'],
  ['chokmah', 'chesed', 'ו Vav'],
  ['binah', 'tiferet', 'ז Zayin'],
  ['binah', 'gevurah', 'ח Chet'],
  ['chesed', 'gevurah', 'ט Tet'],
  ['chesed', 'tiferet', 'י Yod'],
  ['chesed', 'netzach', 'כ Kaf'],
  ['gevurah', 'tiferet', 'ל Lamed'],
  ['gevurah', 'hod', 'מ Mem'],
  ['tiferet', 'netzach', 'נ Nun'],
  ['tiferet', 'yesod', 'ס Samech'],
  ['tiferet', 'hod', 'ע Ayin'],
  ['netzach', 'hod', 'פ Pe'],
  ['netzach', 'yesod', 'צ Tzadi'],
  ['netzach', 'malkuth', 'ק Qof'],
  ['hod', 'yesod', 'ר Resh'],
  ['hod', 'malkuth', 'ש Shin'],
  ['yesod', 'malkuth', 'ת Tav'],
];

// The Lightning Flash of Creation (from Keter down to Malkuth)
export const BLIKSEM_VOLGORDE = [
  'keter', 'chokmah', 'binah', 'daat', 'chesed', 'gevurah', 'tiferet', 'netzach', 'hod', 'yesod', 'malkuth',
];

export const SEFIROT = [
  {
    id: 'keter',
    nummer: 'I',
    naam: 'Keter',
    hebreeuws: 'כתר',
    betekenis: 'The Crown',
    zuil: 'Middle Pillar · Balance',
    wereld: 'Atzilut · Emanation',
    ziel: 'Yechidah · Oneness',
    yantraA: 15, // Thirty Crown (8D E8)
    yantraB: 2,  // Nearing (∞D becoming a circle)
    symOrder: 15,
    neuralSeed: 0.11,
    neuralAmt: 0.88,
    sharpMix: 0.16,
    palet: {
      baseCol: [0.0016, 0.0018, 0.0024],
      colA: [0.76, 0.78, 0.86],
      colB: [0.82, 0.66, 0.36],
      colS: [0.92, 0.90, 0.82],
      colCross: [1.0, 0.98, 0.92],
      accent: '#f7f1de',
    },
    kernzin: 'The still zero point where the Infinite (Ein Sof) first touches the will to be.',
    metafysica: 'Keter stands above thought and form: she is the threshold between Ayin (the unnameable Nothing) and Yesh (that which exists). That is why she is called the Crown and not the head, for a crown rests above thinking. In the 8D E8 Thirty Crown and the endless polygon growth of Nearing you see exactly this secret: the highest order arising without force, purely by drawing ever nearer to the perfect circle.',
    designVerweving: 'The 30-fold E8 crown forms the diamond crown field while Nearing keeps unfolding new sides from the center. The SIREN field mirrors 15-fold symmetry without ever filling the empty core.',
  },
  {
    id: 'chokmah',
    nummer: 'II',
    naam: 'Chokmah',
    hebreeuws: 'חכמה',
    betekenis: 'Wisdom',
    zuil: 'Right Pillar · Mercy',
    wereld: 'Atzilut · Emanation',
    ziel: 'Chayah · Living Light',
    yantraA: 11, // Curlfall (∞D Gauss-sum lightning)
    yantraB: 5,  // Fiber Wreath (4D Hopf S3)
    symOrder: 8,
    neuralSeed: 0.23,
    neuralAmt: 0.92,
    sharpMix: 0.08,
    palet: {
      baseCol: [0.0014, 0.0020, 0.0038],
      colA: [0.34, 0.62, 0.92],
      colB: [0.68, 0.76, 0.88],
      colS: [0.56, 0.78, 0.96],
      colCross: [0.92, 0.98, 1.0],
      accent: '#9bd8ff',
    },
    kernzin: 'The indivisible lightning flash of original insight, before language or analysis begins.',
    metafysica: 'Chokmah is the first point (the letter Yod) in which the whole future edifice is already present as a seed. She is not stored knowledge but the sudden clarity that strikes through the dark. The infinite-dimensional Gauss spiral of Curlfall and the endlessly interflowing 4D Hopf circles of Fiber Wreath picture that single, indivisible insight unfolding itself without a break.',
    designVerweving: 'Curlfall draws the quadratic lightning line straight through the 4D Hopf fibers. At every crossing the neural field ignites starlight that links the whole constellation in a fraction of a second.',
  },
  {
    id: 'binah',
    nummer: 'III',
    naam: 'Binah',
    hebreeuws: 'בינה',
    betekenis: 'Understanding',
    zuil: 'Left Pillar · Severity',
    wereld: 'Beriah · Creation',
    ziel: 'Neshamah · Deep Breath',
    yantraA: 16, // Inner Vault (4D 600-cell cathedral)
    yantraB: 9,  // Fiveroot (C2 Calabi-Yau, 25 glass leaves)
    symOrder: 10,
    neuralSeed: 0.37,
    neuralAmt: 0.90,
    sharpMix: 0.14,
    palet: {
      baseCol: [0.0024, 0.0013, 0.0026],
      colA: [0.58, 0.20, 0.34],
      colB: [0.32, 0.30, 0.66],
      colS: [0.74, 0.42, 0.32],
      colCross: [0.98, 0.80, 0.72],
      accent: '#e8a4b4',
    },
    kernzin: 'The great receiving vault that slows the lightning of wisdom and brings it to birth.',
    metafysica: 'Without Binah the insight of Chokmah would vanish at once. Binah is the Great Mother (Ima) who enfolds the point, creates time and measure, and builds a habitable world from it. That is why we pair the 4D 600-cell cathedral of Inner Vault with the 25 holomorphic Calabi-Yau leaves of Fiveroot: deep, enfolding architecture in which light is given space and permanence.',
    designVerweving: 'The 600-cell vault carries the sliding Calabi-Yau glass leaves in deep Saturn indigo and carmine. The 4D duoprism weaves ribs around the center like a Gothic dome.',
  },
  {
    id: 'daat',
    nummer: 'Ø',
    naam: "Da'at",
    hebreeuws: 'דעת',
    betekenis: 'Knowledge, the Hidden Gate',
    zuil: 'Middle Pillar · The Abyss',
    wereld: 'Bridge between Atzilut & Beriah',
    ziel: 'Direct Presence',
    yantraA: 4,  // Allmirror (H3 circle mirrors)
    yantraB: 8,  // Pearlslice (Soddy 3D sphere packing)
    symOrder: 6,
    neuralSeed: 0.51,
    neuralAmt: 0.96,
    sharpMix: 0.08,
    palet: {
      baseCol: [0.0015, 0.0016, 0.0034],
      colA: [0.46, 0.28, 0.78],
      colB: [0.16, 0.56, 0.76],
      colS: [0.72, 0.62, 0.94],
      colCross: [0.92, 0.96, 1.0],
      accent: '#b8a6ff',
    },
    kernzin: 'Not an eleventh possession, but the transparent abyss in which knower and known become one.',
    metafysica: "Da'at appears on the Tree of Life as a dotted circle above the Abyss: she becomes visible once the ego stops trying to grasp. Where Chokmah (flash) and Binah (form) recognize each other in silence, direct knowing opens. Allmirror turns inner and outer world inside out without a single crossing; Pearlslice lets new worlds rise out of nothing as points of light.",
    designVerweving: 'The hyperbolic mirrors of Allmirror and the Soddy spheres of Pearlslice meet only at pure points of tangency, where the neural network ignites strings of pearls made of light.',
  },
  {
    id: 'chesed',
    nummer: 'IV',
    naam: 'Chesed',
    hebreeuws: 'חסד',
    betekenis: 'Loving-kindness & Expansion',
    zuil: 'Right Pillar · Mercy',
    wereld: 'Yetzirah · Formation',
    ziel: 'Ruach · Outward Breath',
    yantraA: 13, // Golden Drift (H2 golden-ratio expansion)
    yantraB: 7,  // Fraction Spring (Ford circles)
    symOrder: 5,
    neuralSeed: 0.64,
    neuralAmt: 0.88,
    sharpMix: 0.06,
    palet: {
      baseCol: [0.0012, 0.0020, 0.0040],
      colA: [0.16, 0.46, 0.86],
      colB: [0.46, 0.68, 0.92],
      colS: [0.68, 0.82, 0.96],
      colCross: [0.94, 0.98, 1.0],
      accent: '#78bfff',
    },
    kernzin: 'The unconditional current that always grants more space, light and possibility.',
    metafysica: 'Chesed is the first force in the emotional and creative world: pure generosity, expansion and trust. In the hyperbolic space of Golden Drift, pentagons swell endlessly outward at exact golden-ratio measure, while from a single source point in Fraction Spring ever finer kissing circles well up. Without measure she would flood everything; that is exactly why she breathes together with Gevurah.',
    designVerweving: 'Both yantras live in the same hyperbolic disk and condense toward the horizon in deep lapis blue and liquid silver, without ever crowding each other out.',
  },
  {
    id: 'gevurah',
    nummer: 'V',
    naam: 'Gevurah',
    hebreeuws: 'גבורה',
    betekenis: 'Severity & Discernment',
    zuil: 'Left Pillar · Severity',
    wereld: 'Yetzirah · Formation',
    ziel: 'Ruach · Holy Fire',
    yantraA: 20, // Skewlock (Poncelet light chains)
    yantraB: 18, // Foldwing (6D D6 golden planes)
    symOrder: 7,
    neuralSeed: 0.77,
    neuralAmt: 0.90,
    sharpMix: 0.24,
    palet: {
      baseCol: [0.0028, 0.0012, 0.0014],
      colA: [0.84, 0.22, 0.09],
      colB: [0.76, 0.44, 0.12],
      colS: [0.92, 0.38, 0.14],
      colCross: [1.0, 0.88, 0.58],
      accent: '#ff7e56',
    },
    kernzin: 'The courageous boundary that burns away the superfluous so that the essential remains standing.',
    metafysica: 'Gevurah is the holy no that gives every yes its meaning. She is tzimtzum (contraction), justice, firmness of form and the fire of the smith. The razor-sharp Poncelet light chains of Skewlock and the 15 rotating golden planes of Foldwing in 6D cut through the darkness with surgical clarity: nothing survives that does not bear weight.',
    designVerweving: 'Taut carmine and vermilion rays cut through forged gold with heightened line contrast (sharpMix), so that every intersection leaps like a spark from the fire.',
  },
  {
    id: 'tiferet',
    nummer: 'VI',
    naam: 'Tiferet',
    hebreeuws: 'תפארת',
    betekenis: 'Beauty & Heart',
    zuil: 'Middle Pillar · Balance',
    wereld: 'Yetzirah · The Solar Heart',
    ziel: 'Ruach · Truth (Emet)',
    yantraA: 1,  // Turnwater (T4 nine-pointed sun star)
    yantraB: 12, // Twelvebreath (8D C4 dodecagons)
    symOrder: 9,
    neuralSeed: 0.44,
    neuralAmt: 0.92,
    sharpMix: 0.08,
    palet: {
      baseCol: [0.0022, 0.0018, 0.0012],
      colA: [0.78, 0.44, 0.10],
      colB: [0.68, 0.56, 0.20],
      colS: [0.88, 0.66, 0.26],
      colCross: [1.0, 0.95, 0.76],
      accent: '#f7d57e',
    },
    kernzin: 'The radiant heart of the Tree of Life, where mercy and severity meet in truth.',
    metafysica: 'Tiferet is connected to eight other Sefirot: she is the sun at the center of the whole system. In Kabbalah, beauty never means outward adornment, but the pure harmony in which opposing forces resolve into clarity. The 180 rigid golden threads of Turnwater, weaving a living nine-pointed star of light and fused with the 8D strings of Twelvebreath, reveal that breathing balance.',
    designVerweving: 'Warm Nalicht solar gold radiates from the exact heart of the Tree of Life; all paths to Chesed, Gevurah, Keter, Netzach, Hod and Yesod converge here as one living center.',
  },
  {
    id: 'netzach',
    nummer: 'VII',
    naam: 'Netzach',
    hebreeuws: 'נצח',
    betekenis: 'Victory & Eternal Cadence',
    zuil: 'Right Pillar · Mercy',
    wereld: 'Yetzirah · Rhythm of Life',
    ziel: 'Ruach · Inspired Longing',
    yantraA: 22, // Sixbreath (T6 Fibonacci geodesic)
    yantraB: 14, // Dragon Rose (9D -> ∞D spiral rose)
    symOrder: 6,
    neuralSeed: 0.59,
    neuralAmt: 0.92,
    sharpMix: 0.07,
    palet: {
      baseCol: [0.0012, 0.0024, 0.0018],
      colA: [0.16, 0.64, 0.42],
      colB: [0.68, 0.50, 0.16],
      colS: [0.42, 0.76, 0.54],
      colCross: [0.90, 1.0, 0.84],
      accent: '#7ce8b0',
    },
    kernzin: 'The tireless current of life that overcomes time through rhythm, repetition and devotion.',
    metafysica: 'Netzach stands for music, natural law, instinctive resilience and the long breath of creation. Where a single moment fades, rhythm makes something last. The closed 12D Fibonacci geodesic (1, 2, 3, 5, 8, 13) of Sixbreath and the organically unfolding 9D Dragon Rose carry exactly that endless, never-resting growth of all that lives.',
    designVerweving: 'Emerald Fibonacci geodesics braid through honey-gold 9D rose lobes; the neural field follows sixfold harmonics like a visible pulse.',
  },
  {
    id: 'hod',
    nummer: 'VIII',
    naam: 'Hod',
    hebreeuws: 'הוד',
    betekenis: 'Splendor & Resonance',
    zuil: 'Left Pillar · Severity',
    wereld: 'Yetzirah · Language & Measure',
    ziel: 'Ruach · Clarity',
    yantraA: 10, // Horizon Turn (RP2, 31 great circles)
    yantraB: 24, // Chasmsong (10D spectral eigenvalues)
    symOrder: 10,
    neuralSeed: 0.83,
    neuralAmt: 0.86,
    sharpMix: 0.22,
    palet: {
      baseCol: [0.0022, 0.0016, 0.0013],
      colA: [0.80, 0.46, 0.14],
      colB: [0.58, 0.62, 0.70],
      colS: [0.88, 0.64, 0.34],
      colCross: [1.0, 0.92, 0.76],
      accent: '#f5b878',
    },
    kernzin: 'The reflection of light in sign, language, mathematics and humble precision.',
    metafysica: 'Hod is the twin of Netzach: where Netzach is the upwelling and the music, Hod is the score, the language and the echo that gives the light back. In Hebrew, Hod means both splendor and grateful acknowledgment. The projective great circles of Horizon Turn and the mutually avoiding 10D spectral tones of Chasmsong show how pure structure makes resonance possible.',
    designVerweving: 'Great circles cut like clear measure lines through the 10D spectral waves of Chasmsong, in warm quicksilver and amber orange.',
  },
  {
    id: 'yesod',
    nummer: 'IX',
    naam: 'Yesod',
    hebreeuws: 'יסוד',
    betekenis: 'The Foundation',
    zuil: 'Middle Pillar · Balance',
    wereld: 'Yetzirah · The Mirror',
    ziel: 'Nefesh · Dream & Connection',
    yantraA: 21, // Cleft Eye (chord caustic)
    yantraB: 23, // Ghostweave (4D S3 Clifford tori)
    symOrder: 7,
    neuralSeed: 0.31,
    neuralAmt: 0.94,
    sharpMix: 0.08,
    palet: {
      baseCol: [0.0018, 0.0014, 0.0034],
      colA: [0.48, 0.32, 0.82],
      colB: [0.24, 0.56, 0.82],
      colS: [0.68, 0.52, 0.92],
      colCross: [0.94, 0.90, 1.0],
      accent: '#c5b0ff',
    },
    kernzin: 'The hidden burning mirror that focuses all nine higher forces toward the world.',
    metafysica: 'Yesod is the channel just above visible reality: imagination, subconscious patterns, memory and connectedness. Everything that appears in Malkuth is first gathered and mirrored in Yesod. Cleft Eye focuses hundreds of straight chords into one flowing caustic of light; Ghostweave lets two 4D Clifford tori glide through each other without ever touching in four dimensions.',
    designVerweving: 'Moonlight violet and deep indigo gather into a bright focal point on the lower axis of the Tree, like the invisible foundation beneath the visible work.',
  },
  {
    id: 'malkuth',
    nummer: 'X',
    naam: 'Malkuth',
    hebreeuws: 'מלכות',
    betekenis: 'Kingdom · Earth',
    zuil: 'Middle Pillar · Embodiment',
    wereld: 'Assiah · Action & Matter',
    ziel: 'Nefesh · Embodied Soul',
    yantraA: 3,  // Seventide (5D in Z7 crystal lattice)
    yantraB: 6,  // Elevenfold (11D phason rhombus tiling)
    yantraC: 17, // Changeheart (4D self-dual 24-cell)
    symOrder: 7,
    neuralSeed: 0.91,
    neuralAmt: 0.86,
    sharpMix: 0.14,
    palet: {
      baseCol: [0.0020, 0.0016, 0.0014],
      colA: [0.68, 0.44, 0.16],
      colB: [0.44, 0.52, 0.24],
      colS: [0.76, 0.28, 0.20],
      colCross: [0.98, 0.88, 0.64],
      accent: '#e2be78',
    },
    kernzin: 'Completion in stone, body and deed: Keter is in Malkuth, and Malkuth is in Keter.',
    metafysica: 'Malkuth is the great secret of the whole Tree of Life. She has no light of her own, but receives and embodies all nine above her in the tangible world. Precisely in concrete work, in the body and in this present hour, the Crown returns to itself. The 7D and 11D crystal lattices of Seventide and Elevenfold provide that earthly tiling in which every phason shift mirrors the entire cosmos.',
    designVerweving: 'Earth ochre, olive gold and deep ruby form a 77-fold moiré crystal floor with the self-dual 24-cell as its cornerstone: the highest light, landed in tangible form.',
  },
];

export function vindSefira(id) {
  return SEFIROT.find(s => s.id === id) || SEFIROT[6]; // Tiferet as the golden middle
}

// Builds the geometric Tree of Life (Etz Chaim) directly as an HDR layer in world coordinates [-1, 1],
// with the active Sefira as a radiant core, its 22 paths and a synaptic halo of rays.
export function bouwSefiraBoom(actieveId, t, outBuf, { bliksemVoortgang = 1.0, scale = 0.88, weight = 1.0 } = {}) {
  outBuf.segCount = 0;
  outBuf.cirCount = 0;
  const seg = outBuf.segBuf;
  const cir = outBuf.cirBuf;
  let sc = 0, cc = 0;

  const pushSeg = (x1, y1, x2, y2, w) => {
    if (sc >= 12000) return;
    const o = sc * 5;
    seg[o] = x1; seg[o + 1] = y1; seg[o + 2] = x2; seg[o + 3] = y2; seg[o + 4] = w * weight;
    sc++;
  };
  const pushCir = (cx, cy, r, w) => {
    if (cc >= 8000) return;
    const o = cc * 4;
    cir[o] = cx; cir[o + 1] = cy; cir[o + 2] = r; cir[o + 3] = w * weight;
    cc++;
  };

  const ademen = 1 + 0.015 * Math.sin(t * 0.9);
  const pos = id => {
    const p = SEFIROT_POS[id];
    return [p[0] * scale * ademen, p[1] * scale * ademen];
  };

  // 1. The 22 paths of the Tree of Life: paths touching the active Sefira glow brightly.
  for (const [aId, bId] of PADEN_22) {
    const [x1, y1] = pos(aId);
    const [x2, y2] = pos(bId);
    const raaktActief = aId === actieveId || bId === actieveId;
    const w = raaktActief ? 0.62 + 0.16 * Math.sin(t * 2.4) : 0.15;
    pushSeg(x1, y1, x2, y2, w);
  }

  // 2. The three vertical Pillars as subtle cosmic guide lines
  const zW = 0.08;
  pushSeg(-0.48 * scale * ademen, -0.50 * scale, -0.48 * scale * ademen, 0.72 * scale, zW);
  pushSeg( 0.48 * scale * ademen, -0.50 * scale,  0.48 * scale * ademen, 0.72 * scale, zW);
  pushSeg( 0.00, -0.96 * scale, 0.00, 0.96 * scale, 0.12);

  // 3. The Lightning Flash of Creation (a subtle vein of light along the order of emanation)
  const maxStep = Math.floor(bliksemVoortgang * (BLIKSEM_VOLGORDE.length - 1));
  for (let i = 0; i < maxStep; i++) {
    const [x1, y1] = pos(BLIKSEM_VOLGORDE[i]);
    const [x2, y2] = pos(BLIKSEM_VOLGORDE[i + 1]);
    pushSeg(x1, y1, x2, y2, 0.25);
  }

  // 4. All 10 Sefirot plus Da'at as sacred rings of light
  for (const s of SEFIROT) {
    const [cx, cy] = pos(s.id);
    const isActief = s.id === actieveId;
    const baseR = (isActief ? 0.105 : (s.id === 'daat' ? 0.056 : 0.062)) * (scale / 0.88);
    pushCir(cx, cy, baseR, isActief ? 1.05 : (s.id === 'daat' ? 0.24 : 0.40));
    if (isActief) {
      // Double crown ring, breathing aura and 12 fine rays of light around the active Sefira
      pushCir(cx, cy, baseR * 0.62, 0.74);
      pushCir(cx, cy, baseR * (1.38 + 0.08 * Math.sin(t * 2.2)), 0.44);
      for (let k = 0; k < 12; k++) {
        const ang = (k / 12) * Math.PI * 2 + t * 0.18;
        const r1 = baseR * 1.05;
        const r2 = baseR * (k % 3 === 0 ? 1.85 : 1.45);
        pushSeg(
          cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1,
          cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2,
          0.38
        );
      }
    } else {
      pushCir(cx, cy, baseR * 0.24, 0.30);
    }
  }

  outBuf.segCount = sc;
  outBuf.cirCount = cc;
}
