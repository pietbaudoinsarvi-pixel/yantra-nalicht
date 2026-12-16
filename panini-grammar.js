// panini-grammar.js
// Generative Visual Meta-Grammar inspired by Panini's Ashtadhyayi (~500 BCE) & the 14 Shiva Sutras.
// Instead of picking from a finite list of static backgrounds, composes practically infinite
// living visual worlds in real time via:
//   - 8 Dhatu (Primordial Mathematical Root Fields)
//   - 6 Pratyaya (Topological Space-Warping Suffixes)
//   - 4 Sandhi (Euphonic Boundary-Alchemy Fusion Operators where Root A mutates Root B)
//   - 3 Guna / Vrddhi Harmonic Strengthening Grades (driven live by music & geometry energy)
//   - 3 Chandas (Vedic Poetic Meters: Gayatri 8, Tristubh 11, Anustubh 16)
//   - 8 Rasa Perceptual Cosine Color Alchemies (continuously interpolated from the 8-D neural music vector)
//
// Outputs 4 compact vec4 GPU genome uniforms (pA, pB, pC, pD) that interpolate continuously so
// you practically NEVER see the exact same background twice, while staying 100% harmonious.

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
  { id: 0, name: 'Gayatri',  meter: 8 },
  { id: 1, name: 'Tristubh', meter: 11 },
  { id: 2, name: 'Anustubh', meter: 16 },
];

// 8 Classical Rasas as continuous perceptual cosine-palette phase vectors (hueBase, hueSpan, satBoost, warmth)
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

export function createPaniniGrammar() {
  // Continuous 16-parameter GPU genome (4 x vec4) that smoothly glides toward target Sutras
  // pA = [dhatuA, dhatuB, pratyaya, sandhi]
  // pB = [symmetryN, scaleFreq, warpStrength, gunaGrade]
  // pC = [hueBase, hueSpan, satBoost, warmth]
  // pD = [chandasMeter, seedPhase, crossCoupling, energyLift]
  const pA = new Float32Array([6, 1, 2, 1]);
  const pB = new Float32Array([12, 2.4, 0.62, 1.0]);
  const pC = new Float32Array([0.52, 0.46, 0.88, 0.48]);
  const pD = new Float32Array([11, 1.37, 0.72, 0.5]);

  const tA = new Float32Array(pA);
  const tB = new Float32Array(pB);
  const tC = new Float32Array(pC);
  const tD = new Float32Array(pD);

  let dhatuAIdx = 6;
  let dhatuBIdx = 1;
  let pratyayaIdx = 2;
  let sandhiIdx = 1;
  let chandasIdx = 1;
  let rasaIdx = 3;
  let symN = 12;
  let sutraText = '√Tejas ∘ -Kundalini(12) +Vrddhi-Sandhi √Cakra · Adbhuta [Tristubh]';
  let generationCount = 1;
  let sinceCompose = 0;

  function pickDifferent(max, avoid1, avoid2 = -1) {
    for (let i = 0; i < 8; i++) {
      const v = Math.floor(Math.random() * max);
      if (v !== avoid1 && v !== avoid2) return v;
    }
    return (avoid1 + 1) % max;
  }

  function composeNextSutra(z = null, music = null) {
    generationCount++;
    sinceCompose = 0;

    // Steer Panini grammar choices intelligently from the live 8-D neural music embedding when available!
    if (z) {
      // Map neural latent dimensions onto preferred Dhatus, Pratyayas, Sandhis & Rasas with creative stochasticity
      const r = Math.random();
      if (z[0] > 0.35 && r < 0.65) dhatuAIdx = r < 0.32 ? 2 : 5;       // Depth -> Voronoi Kintsugi / Quantum Rings
      else if (z[1] > 0.35 && r < 0.65) dhatuAIdx = r < 0.32 ? 6 : 7;  // Radiance -> Solar Aurora / Sacred Lotus
      else if (z[2] > 0.35 && r < 0.65) dhatuAIdx = r < 0.32 ? 4 : 1;  // Kinetic -> Hyperbolic Vajra / Mandala
      else if (z[3] > 0.35 && r < 0.65) dhatuAIdx = r < 0.32 ? 3 : 0;  // Warmth -> Silk Nadi / Caustic Spanda
      else dhatuAIdx = pickDifferent(DHATUS.length, dhatuAIdx);

      dhatuBIdx = pickDifferent(DHATUS.length, dhatuAIdx, dhatuBIdx);

      if (z[2] > 0.38 && Math.random() < 0.6) pratyayaIdx = Math.random() < 0.5 ? 2 : 5;      // Spiral / Meru Cathedral
      else if (z[5] > 0.35 && Math.random() < 0.6) pratyayaIdx = Math.random() < 0.5 ? 1 : 3; // Mandala / Mobius
      else if (z[4] > 0.32 && Math.random() < 0.6) pratyayaIdx = 4;                           // Tandava Dipole
      else pratyayaIdx = pickDifferent(PRATYAYAS.length, pratyayaIdx);

      sandhiIdx = z[4] > 0.35 ? 3 : z[5] > 0.30 ? 1 : pickDifferent(SANDHIS.length, sandhiIdx);

      // Select Rasa from dominant emotional latent dimension
      const rasaMap = [4, 6, 3, 1, 3, 0, 7, 2]; // depth->Raudra, rad->Hasya, kin->Adbhuta, warm->Srngara...
      let domI = 0, domV = -1e9;
      for (let i = 0; i < 8; i++) if (z[i] > domV) { domV = z[i]; domI = i; }
      rasaIdx = Math.random() < 0.72 ? rasaMap[domI] : pickDifferent(RASAS.length, rasaIdx);
    } else {
      dhatuAIdx = pickDifferent(DHATUS.length, dhatuAIdx);
      dhatuBIdx = pickDifferent(DHATUS.length, dhatuAIdx, dhatuBIdx);
      pratyayaIdx = pickDifferent(PRATYAYAS.length, pratyayaIdx);
      sandhiIdx = pickDifferent(SANDHIS.length, sandhiIdx);
      rasaIdx = pickDifferent(RASAS.length, rasaIdx);
    }

    chandasIdx = (chandasIdx + 1 + (Math.random() > 0.5 ? 1 : 0)) % CHANDAS.length;
    const symChoices = [5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 24];
    symN = symChoices[Math.floor(Math.random() * symChoices.length)];

    const rasa = RASAS[rasaIdx];
    const pitchShift = music && music.active ? (music.dominantPitch / 12) * 0.28 : (Math.random() * 0.18);

    tA[0] = dhatuAIdx;
    tA[1] = dhatuBIdx;
    tA[2] = pratyayaIdx;
    tA[3] = sandhiIdx;

    tB[0] = symN;
    tB[1] = 1.6 + Math.random() * 2.4;
    tB[2] = 0.38 + Math.random() * 0.62;
    tB[3] = music && music.active ? clamp(0.6 + music.energy * 1.4, 0.2, 2.0) : (0.7 + Math.random() * 1.0);

    tC[0] = (rasa.vec[0] + pitchShift) % 1.0;
    tC[1] = clamp(rasa.vec[1] + (Math.random() - 0.5) * 0.18, 0.16, 0.85);
    tC[2] = rasa.vec[2];
    tC[3] = rasa.vec[3];

    tD[0] = CHANDAS[chandasIdx].meter;
    tD[1] = (tD[1] + 1.6180339 + Math.random() * 3.14159) % 62.8318;
    tD[2] = 0.55 + Math.random() * 0.45;
    tD[3] = 0.55;

    sutraText = `${DHATUS[dhatuAIdx].name} ∘ ${PRATYAYAS[pratyayaIdx].name}(${symN}) +${SANDHIS[sandhiIdx].name} ${DHATUS[dhatuBIdx].name} · ${rasa.name} [${CHANDAS[chandasIdx].name}]`;
    return getState();
  }

  function step(dt, z = null, music = null) {
    sinceCompose += dt;
    const hasMusic = !!(music && music.active);
    const isDrop = hasMusic && music.dropPulse > 0.82 && sinceCompose > 4.2;
    const isChord = hasMusic && music.harmonicPulse > 0.45 && sinceCompose > 8.5;
    if (isDrop || isChord || sinceCompose > 13.5) {
      composeNextSutra(z, music);
    }

    // Smooth continuous genome glide -> zero jarring jumps, eternally fresh visual mutations!
    const rateFast = clamp(dt * 1.6, 0.01, 0.18);
    const rateSlow = clamp(dt * 0.65, 0.005, 0.10);
    // Discrete indices snap smoothly once morph weight shifts, continuous params glide seamlessly
    pA[0] = tA[0]; pA[1] = tA[1]; pA[2] = tA[2]; pA[3] = tA[3];
    for (let i = 0; i < 4; i++) {
      pB[i] = lerp(pB[i], tB[i], rateSlow);
      pC[i] = lerp(pC[i], tC[i], rateSlow);
      pD[i] = lerp(pD[i], tD[i], rateFast);
    }

    // Live continuous Guna / Vrddhi strengthening grade + harmonic pitch drift from music!
    if (hasMusic) {
      const gunaLive = clamp(0.25 + music.energy * 1.15 + music.dropPulse * 0.75 + (z ? z[7] * 0.35 : 0), 0.1, 2.0);
      pB[3] = lerp(pB[3], gunaLive, clamp(dt * 4.5, 0.05, 0.4));
      pD[3] = clamp(0.35 + music.energy * 0.55 + music.kickPulse * 0.30, 0.2, 1.3);
      // Continuous slow hue drift following chord harmony so colors never stagnate
      pC[0] = (pC[0] + dt * (0.008 + music.harmonicChange * 0.04)) % 1.0;
    } else {
      pC[0] = (pC[0] + dt * 0.006) % 1.0;
      pD[3] = 0.58 + 0.18 * Math.sin(performance.now() * 0.0007);
    }
    return getState();
  }

  function getState() {
    return {
      pA, pB, pC, pD,
      sutra: sutraText,
      generation: generationCount,
      dhatuA: DHATUS[dhatuAIdx].name,
      dhatuB: DHATUS[dhatuBIdx].name,
      pratyaya: PRATYAYAS[pratyayaIdx].name,
      sandhi: SANDHIS[sandhiIdx].name,
      rasa: RASAS[rasaIdx].name,
    };
  }

  return {
    step,
    composeNextSutra,
    getState,
  };
}
