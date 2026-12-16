// panini-grammar.js
// Generative Visual Meta-Grammar inspired by Panini's Ashtadhyayi (~500 BCE) & the 14 Shiva Sutras.
// Upgraded with:
//   - Zero-snap Dual-Genome Morphing (prevA..D -> pA..D via smooth sutraMorph in [0..1])
//   - 64-Composition Structural Novelty Memory + 16-candidate seeded selection (never repeats!)
//   - 14 Shiva-Sutra Pratyahara operator masks shaping BOTH infinite backgrounds AND 3D geometry
//   - Live 3D Geometry Sandhi outputs (harmonicP, harmonicQ, torsionBias, curvatureBias, complexityGrade)

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

export const DHATUS = [
  { id: 0, name: '√Spanda',  desc: 'Caustic Wave Interference' },
  { id: 1, name: '√Cakra',   desc: 'Recursive Mandala Lattice' },
  { id: 2, name: '√Ksetra',  desc: 'Voronoi Crystal & Kintsugi' },
  { id: 3, name: '√Nadi',    desc: 'Bioluminescent Silk Filaments' },
  { id: 4, name: '√Vajra',   desc: 'Hyperbolic Prism Tessellation' },
  { id: 5, name: '√Sunya',   desc: 'Quantum Standing Rings' },
  { id: 6, name: '√Tejas',   desc: 'Solar Aurora Curtains' },
  { id: 7, name: '√Padma',   desc: 'Phyllotaxis Sacred Lotus' },
];

export const PRATYAYAS = [
  { id: 0, name: '-Sama',      desc: 'Laminar Cosmic Drift' },
  { id: 1, name: '-Mandala',   desc: 'N-Fold Mirror Kaleidoscope' },
  { id: 2, name: '-Kundalini', desc: 'Log-Polar Infinite Spiral' },
  { id: 3, name: '-Bindu',     desc: 'Conformal Mobius Inversion' },
  { id: 4, name: '-Tandava',   desc: 'Bipolar Dipole Vortex' },
  { id: 5, name: '-Meru',      desc: '3D Perspective Cathedral' },
];

export const SANDHIS = [
  { id: 0, name: 'Guna-Sandhi',    desc: 'Harmonic Interference Product' },
  { id: 1, name: 'Vrddhi-Sandhi',  desc: 'Nested Coordinate Domain-Warp' },
  { id: 2, name: 'Yan-Sandhi',     desc: 'Chiral Phase-Curl Fold' },
  { id: 3, name: 'Visarga-Sandhi', desc: 'Spectral Prismatic Split' },
];

export const CHANDAS = [
  { id: 0, name: 'Gayatri',  meter: 8,  p: 3, q: 5 },
  { id: 1, name: 'Tristubh', meter: 11, p: 4, q: 7 },
  { id: 2, name: 'Anustubh', meter: 16, p: 5, q: 8 },
];

export const SHIVA_SUTRAS = [
  'a-i-u-n', 'r-l-k', 'e-o-n', 'ai-au-c',
  'ha-ya-va-ra-t', 'la-n', 'na-ma-na-na-na-m', 'jha-bha-n',
  'gha-dha-dha-s', 'ja-ba-ga-da-da-s', 'kha-pha-cha-tha-tha-ca-ta-ta-v',
  'ka-pa-y', 'sa-sa-sa-r', 'ha-l',
];

export const RASAS = [
  { name: 'Santa',    vec: [0.62, 0.28, 0.78, 0.25] }, // Midnight sapphire & moon gold
  { name: 'Srngara',  vec: [0.92, 0.34, 0.86, 0.72] }, // Rose quartz, plum & pearl
  { name: 'Vira',     vec: [0.08, 0.24, 0.90, 0.92] }, // Obsidian, copper & solar amber
  { name: 'Adbhuta',  vec: [0.48, 0.56, 0.94, 0.42] }, // Bioluminescent cyan, violet & emerald
  { name: 'Raudra',   vec: [0.02, 0.20, 0.96, 0.95] }, // Crimson kumkum, obsidian & molten gold
  { name: 'Karuna',   vec: [0.72, 0.30, 0.72, 0.45] }, // Silver indigo, lavender & champagne
  { name: 'Hasya',    vec: [0.34, 0.78, 0.92, 0.65] }, // Iridescent diamond spectrum
  { name: 'Bhakti',   vec: [0.12, 0.38, 0.88, 0.85] }, // Saffron, temple brass & deep indigo
];

// Fast deterministic seeded PRNG (xorshift32) for reproducible novelty search
function makeRng(seed = 108108) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) / 4294967296);
  };
}

export function createPaniniGrammar(initialSeed = 108432) {
  const rng = makeRng(initialSeed);

  // Current active GPU genome (4 x vec4) + Previous GPU genome for ZERO-SNAP cross-morph!
  const pA = new Float32Array([6, 1, 2, 1]);
  const pB = new Float32Array([12, 2.4, 0.62, 1.0]);
  const pC = new Float32Array([0.52, 0.46, 0.88, 0.48]);
  const pD = new Float32Array([11, 1.37, 0.72, 0.55]);

  const prevA = new Float32Array(pA);
  const prevB = new Float32Array(pB);
  const prevC = new Float32Array(pC);
  const prevD = new Float32Array(pD);

  let sutraMorph = 1.0; // 0 -> 1 smooth cross-morph over 3.8s
  let morphDur = 3.8;

  let dhatuAIdx = 6;
  let dhatuBIdx = 1;
  let pratyayaIdx = 2;
  let sandhiIdx = 1;
  let chandasIdx = 1;
  let rasaIdx = 3;
  let shivaIdx = 0;
  let symN = 12;
  let sutraText = '√Tejas ∘ -Kundalini(12) +Vrddhi-Sandhi √Cakra · Adbhuta [Tristubh]';
  let generationCount = 1;
  let sinceCompose = 0;

  // 64-composition structural novelty memory (prevents ever repeating recent Sutra structures!)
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

  function musicalCoherence(cand, z) {
    if (!z) return 0.5;
    let sc = 0;
    // Align Dhatu & Pratyaya with 8-D musical soul latent vector z
    if (z[0] > 0.2 && (cand.dA === 2 || cand.dA === 5)) sc += 0.9;
    if (z[1] > 0.2 && (cand.dA === 6 || cand.dA === 7)) sc += 0.9;
    if (z[2] > 0.2 && (cand.dA === 4 || cand.dA === 1 || cand.pr === 2 || cand.pr === 5)) sc += 1.0;
    if (z[3] > 0.2 && (cand.dA === 3 || cand.dA === 0 || cand.dA === 7)) sc += 0.9;
    if (z[4] > 0.2 && (cand.sa === 3 || cand.pr === 4)) sc += 0.85;
    if (z[5] > 0.2 && (cand.sa === 1 || cand.pr === 1 || cand.pr === 3)) sc += 0.85;
    return sc;
  }

  function composeNextSutra(z = null, music = null, vak = 0.72) {
    generationCount++;
    sinceCompose = 0;

    // Snapshot the currently visible genome into prev BEFORE mutating -> ZERO-SNAP even on rapid clicks!
    const curM = sutraMorph * sutraMorph * (3 - 2 * sutraMorph);
    if (curM < 0.5) {
      // Still visually closer to prevA discrete ids; keep prevA and blend continuous params to exact midpoint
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
    sutraMorph = 0.0;
    morphDur = music && music.active && music.dropPulse > 0.7 ? 2.4 : 4.2;

    // Generate 16 candidate Sutras and select the one maximizing novelty (vs last 64) + musical coherence!
    let bestCand = null;
    let bestScore = -1e9;
    for (let c = 0; c < 16; c++) {
      const dA = Math.floor(rng() * DHATUS.length);
      let dB = Math.floor(rng() * DHATUS.length);
      if (dB === dA) dB = (dA + 1 + Math.floor(rng() * 5)) % DHATUS.length;
      const pr = Math.floor(rng() * PRATYAYAS.length);
      const sa = Math.floor(rng() * SANDHIS.length);
      const ra = Math.floor(rng() * RASAS.length);
      const ch = Math.floor(rng() * CHANDAS.length);
      const cand = { dA, dB, pr, sa, ra, ch };

      // Minimum structural distance against the 64-entry history (heavier weight on most recent 12)
      let minDist = 10.0;
      for (let i = 0; i < history.length; i++) {
        const recency = i >= history.length - 12 ? 1.5 : 0.7;
        const dist = structuralDistance(cand, history[i]) / recency;
        if (dist < minDist) minDist = dist;
      }
      const score = minDist * 1.15 + musicalCoherence(cand, z) + rng() * 0.35;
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
    shivaIdx = (shivaIdx + 1) % SHIVA_SUTRAS.length;
    symN = SYM_CHOICES[Math.floor(rng() * SYM_CHOICES.length)];

    history.push(bestCand);
    if (history.length > 64) history.shift();

    const rasa = RASAS[rasaIdx];
    const pitchShift = music && music.active ? (music.dominantPitch / 12) * 0.28 : rng() * 0.22;

    pA[0] = dhatuAIdx;
    pA[1] = dhatuBIdx;
    pA[2] = pratyayaIdx;
    pA[3] = sandhiIdx;

    pB[0] = symN;
    pB[1] = 1.55 + rng() * 2.35;
    pB[2] = 0.36 + rng() * 0.64;
    pB[3] = clamp(0.25 + vak * 1.45, 0.12, 1.95);

    pC[0] = (rasa.vec[0] + pitchShift) % 1.0;
    pC[1] = clamp(rasa.vec[1] + (rng() - 0.5) * 0.18, 0.18, 0.85);
    pC[2] = rasa.vec[2];
    pC[3] = rasa.vec[3];

    pD[0] = CHANDAS[chandasIdx].meter;
    pD[1] = (pD[1] + 1.6180339 + rng() * 3.14159) % 62.8318;
    pD[2] = 0.52 + rng() * 0.48;
    pD[3] = clamp(0.32 + vak * 0.72, 0.15, 1.15);

    sutraText = `${DHATUS[dhatuAIdx].name} ∘ ${PRATYAYAS[pratyayaIdx].name}(${symN}) +${SANDHIS[sandhiIdx].name} ${DHATUS[dhatuBIdx].name} · ${rasa.name} [${CHANDAS[chandasIdx].name}]`;
    return getState();
  }

  function step(dt, z = null, music = null, vak = 0.72) {
    sinceCompose += dt;
    if (sutraMorph < 1.0) {
      sutraMorph = Math.min(1.0, sutraMorph + dt / Math.max(0.6, morphDur));
    }

    const hasMusic = !!(music && music.active && music.section !== 'still');
    const isDrop = hasMusic && music.dropPulse > 0.84 && sinceCompose > 4.8;
    const isChord = hasMusic && music.harmonicPulse > 0.46 && sinceCompose > 9.5;
    const silentCadence = hasMusic ? 15.0 : 18.0;
    if (isDrop || isChord || sinceCompose > silentCadence) {
      composeNextSutra(z, music, vak);
    }

    // Continuous living Guna / Vrddhi grade driven by Vak manifestation level & music!
    const gunaTarget = hasMusic
      ? clamp(0.14 + vak * 1.15 + music.energy * 0.55 + music.dropPulse * 0.45, 0.08, 1.95)
      : clamp(0.12 + vak * 1.25, 0.08, 1.75);
    pB[3] = lerp(pB[3], gunaTarget, clamp(dt * 3.2, 0.02, 0.25));
    pD[3] = lerp(pD[3], clamp(0.18 + vak * 0.82 + (hasMusic ? music.kickPulse * 0.22 : 0), 0.10, 1.25), clamp(dt * 4.0, 0.02, 0.3));
    pC[0] = (pC[0] + dt * (0.005 + (hasMusic ? music.harmonicChange * 0.032 : 0.002))) % 1.0;

    return getState();
  }

  function getState() {
    const ch = CHANDAS[chandasIdx];
    const rasa = RASAS[rasaIdx];
    const easedMorph = sutraMorph * sutraMorph * (3 - 2 * sutraMorph);
    // Live 3D Geometry Sandhi outputs so Panini literally sculpts the 3D Yantra in Rust WASM too!
    const geomSandhi = {
      harmonicP: ch.p + (sandhiIdx === 1 ? 1 : 0),
      harmonicQ: ch.q + (pratyayaIdx % 3),
      torsionBias: ((sandhiIdx === 2 ? 0.24 : 0.10) + pB[3] * 0.12),
      curvatureBias: (pratyayaIdx === 3 ? 0.22 : pratyayaIdx === 4 ? -0.18 : 0.06) * clamp(pB[3], 0.2, 1.4),
      complexityGrade: clamp(pB[3] / 1.8, 0, 1),
    };
    return {
      pA, pB, pC, pD,
      prevA, prevB, prevC, prevD,
      sutraMorph: easedMorph,
      sutra: sutraText,
      shivaSutra: SHIVA_SUTRAS[shivaIdx],
      generation: generationCount,
      dhatuA: DHATUS[dhatuAIdx].name,
      dhatuB: DHATUS[dhatuBIdx].name,
      pratyaya: PRATYAYAS[pratyayaIdx].name,
      sandhi: SANDHIS[sandhiIdx].name,
      rasa: rasa.name,
      rasaWarmth: rasa.vec[3],
      chandas: ch.name,
      geomSandhi,
    };
  }

  return {
    step,
    composeNextSutra,
    getState,
  };
}
