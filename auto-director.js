// auto-director.js
// Autonomous Sacred Alchemy / Auto-DJ Director for Yantra Nalicht.
// Continuously & tastefully cross-combines worlds, line characters, fluid dynamics,
// reflective metals, Quantum Spirit nocturnal flowers, Kinetic Tunnels, periphery rings,
// Light Forge optics, and 3D/4D camera choreography — synced to musical phrases & drops
// when Music Sync is active, or flowing gracefully on its own as an ever-changing living artwork.

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

// Curated harmonic visual recipes so Auto Alchemy ALWAYS looks museum-grade and cohesive
// (never random garish clutter — enforces strict contrast & atmospheric budget).
const ALCHEMY_CHAPTERS = [
  {
    name: 'Celestial Obsidian & Liquid Gold',
    lineStyles: ['nalicht', 'goudgravure', 'sterrenstof'],
    fluids: ['vloeibaar-goud', 'wierook', 'dhyanalinga'],
    metals: ['smederij', 'damast', 'uit'],
    perifs: ['sriyantra', 'vastu-ring', 'uit'],
    floraChance: 0.35,
    tunnelChance: 0.25,
    pantheonChance: 0.20,
    optics: { dispersie: 0.22, iridescentie: 0.28, caustics: 0.36, echos: 2 },
  },
  {
    name: 'Quantum Spirit Nocturnal Garden',
    lineStyles: ['sterrentuin', 'nalicht', 'sterrenstof', 'cobalt-trance'],
    fluids: ['nevel', 'inkt-water', 'uit'],
    metals: ['uit', 'titanium'],
    perifs: ['sriyantra', 'indrasnet', 'uit'],
    floraChance: 0.92,
    tunnelChance: 0.15,
    pantheonChance: 0.0,
    optics: { dispersie: 0.26, iridescentie: 0.40, caustics: 0.30, echos: 2 },
  },
  {
    name: 'Dichroic Crystal & Prism Vault',
    lineStyles: ['dichroic-crystal', 'cathedral-glass', 'neon-laser'],
    fluids: ['plasma', 'chroma-sfeer', 'inkt-water'],
    metals: ['bismut', 'chroom', 'titanium'],
    perifs: ['girih', 'hoysala-ster', 'itjing'],
    floraChance: 0.18,
    tunnelChance: 0.65,
    pantheonChance: 0.0,
    optics: { dispersie: 0.56, iridescentie: 0.62, caustics: 0.54, echos: 3 },
  },
  {
    name: 'PXLPSHR Synthesis & Kinetic Portal',
    lineStyles: ['pxl-crt', 'cobalt-trance', 'chroma-sfeer', 'neon-laser'],
    fluids: ['plasma', 'hexapool', 'chroma-sfeer'],
    metals: ['chroom', 'bismut', 'uit'],
    perifs: ['itjing', 'indrasnet', 'uit'],
    floraChance: 0.10,
    tunnelChance: 0.85,
    pantheonChance: 0.0,
    optics: { dispersie: 0.64, iridescentie: 0.48, caustics: 0.32, echos: 4 },
  },
  {
    name: 'Color Braid Simplicity to Complexity',
    lineStyles: ['color-braid', 'dichroic-crystal', 'nalicht'],
    fluids: ['inkt-water', 'nevel', 'uit'],
    metals: ['chroom', 'titanium', 'uit'],
    perifs: ['sriyantra', 'girih', 'uit'],
    floraChance: 0.28,
    tunnelChance: 0.45,
    pantheonChance: 0.0,
    optics: { dispersie: 0.38, iridescentie: 0.52, caustics: 0.44, echos: 2 },
  },
  {
    name: 'Sacred Devi Fire & Living Pantheon',
    lineStyles: ['linga-bhairavi', 'kalligrafie', 'goudgravure', 'nalicht'],
    fluids: ['linga-bhairavi', 'vloeibaar-goud', 'wierook'],
    metals: ['linga-bhairavi', 'damast', 'uit'],
    perifs: ['hoysala-ster', 'sriyantra', 'vastu-ring'],
    floraChance: 0.45,
    tunnelChance: 0.20,
    pantheonChance: 0.72,
    optics: { dispersie: 0.30, iridescentie: 0.34, caustics: 0.48, echos: 3 },
  },
];

// High-impact curated worlds spanning every aesthetic family in Yantra Nalicht
const SHOWCASE_WORLD_POOL = [
  'hologram', 'sri-yantra-3d', 'metatron-kubus', 'merkabah-ster',
  'dhyanalinga', 'linga-bhairavi', 'dhyana-bhairavi-sangam',
  'brihadisvara-vimana', 'kailasa-ellora', 'hoysala-ster-tempel',
  'tesseract-4d', 'calabi-yau-6d', 'hopf-vezeling', 'e8-rooster',
  'nataraja-tandava', 'shri-chakra-devi', 'mahakala-vuur',
  'tibet-mandala', 'pantheon-levend', 'kalachakra-3d',
  'sterrentuin-hof', 'hexeosis-hex-prism', 'hexeosis-dot-cathedral',
  'pxl-strata', 'pxl-fm-sculpt', 'pxl-ferrofluid', 'pxl-twirl-veins',
  'dichroic-cube-yantra', 'dichroic-prism-vault',
  'color-braid-ring', 'color-braid-yantra',
];

const PACE_CONFIG = {
  meditative: { chapterSec: 26, styleSec: 15, worldSec: 20, camSpeed: 0.55 },
  flowing:    { chapterSec: 17, styleSec: 10, worldSec: 13, camSpeed: 1.00 },
  dynamic:    { chapterSec: 11, styleSec: 6.5, worldSec: 8.5, camSpeed: 1.48 },
};

function pickOther(arr, current) {
  if (!arr || arr.length === 0) return current;
  if (arr.length === 1) return arr[0];
  for (let tries = 0; tries < 6; tries++) {
    const c = arr[Math.floor(Math.random() * arr.length)];
    if (c !== current) return c;
  }
  return arr[(arr.indexOf(current) + 1) % arr.length];
}

export function createAutoDirector() {
  let active = false;
  let pace = 'flowing'; // 'meditative' | 'flowing' | 'dynamic'
  let influences = {
    worlds: true,
    fluidsAndMetal: true,
    flowers: true,
    tunnelsAndPantheon: true,
  };
  let chapterIdx = 0;
  let clock = 0;
  let sinceChapter = 0;
  let sinceStyle = 0;
  let sinceWorld = 0;
  let sinceFlowerMorph = 0;
  let mutationCount = 0;
  let lastLabel = 'Off';

  // Smooth target envelopes so overlays fade gracefully instead of snapping
  const target = {
    flora: 0,
    tunnelAmt: 0,
    tunnelKind: 0,
    pantheon: 0,
    dispersie: 0.25,
    iridescentie: 0.32,
    caustics: 0.34,
    echos: 2,
    fluidIntensity: 0.72,
    metalIntensity: 0.58,
    camZoom: 1.08,
    camPitch: 0.14,
    camHyperW: 0.22,
  };

  function getPaceCfg() {
    return PACE_CONFIG[pace] || PACE_CONFIG.flowing;
  }

  function start(callbacks = {}) {
    active = true;
    sinceChapter = 0;
    sinceStyle = 0;
    sinceWorld = 0;
    sinceFlowerMorph = 0;
    applyChapter(chapterIdx, callbacks, true);
    return getState();
  }

  function stop() {
    active = false;
    lastLabel = 'Off';
    return getState();
  }

  function setPace(nextPace) {
    if (PACE_CONFIG[nextPace]) pace = nextPace;
    return getState();
  }

  function setInfluences(patch = {}) {
    if (typeof patch.worlds === 'boolean') influences.worlds = patch.worlds;
    if (typeof patch.fluidsAndMetal === 'boolean') influences.fluidsAndMetal = patch.fluidsAndMetal;
    if (typeof patch.flowers === 'boolean') influences.flowers = patch.flowers;
    if (typeof patch.tunnelsAndPantheon === 'boolean') influences.tunnelsAndPantheon = patch.tunnelsAndPantheon;
    return getState();
  }

  function applyChapter(idx, cb, announce = false) {
    chapterIdx = ((idx % ALCHEMY_CHAPTERS.length) + ALCHEMY_CHAPTERS.length) % ALCHEMY_CHAPTERS.length;
    const ch = ALCHEMY_CHAPTERS[chapterIdx];
    mutationCount++;
    lastLabel = ch.name;

    const lineStyle = pickOther(ch.lineStyles, cb.getLineStyle?.());
    const fluidMode = influences.fluidsAndMetal ? pickOther(ch.fluids, cb.getFluidMode?.()) : 'uit';
    const metalMode = influences.fluidsAndMetal ? pickOther(ch.metals, cb.getMetalMode?.()) : 'uit';
    const perif = pickOther(ch.perifs, cb.getPerif?.());

    // Enforce strict visual clarity budget & respect user's enabled Influence Families
    const roll = Math.random();
    const useFlora = influences.flowers && roll < ch.floraChance;
    const useTunnel = influences.tunnelsAndPantheon && !useFlora && Math.random() < ch.tunnelChance;
    const usePantheon = influences.tunnelsAndPantheon && !useFlora && !useTunnel && Math.random() < ch.pantheonChance;

    target.flora = useFlora ? (0.72 + Math.random() * 0.24) : 0;
    target.tunnelAmt = useTunnel ? (0.68 + Math.random() * 0.28) : 0;
    target.tunnelKind = Math.floor(Math.random() * 6);
    target.pantheon = usePantheon ? (0.78 + Math.random() * 0.18) : 0;

    target.dispersie = ch.optics.dispersie;
    target.iridescentie = ch.optics.iridescentie;
    target.caustics = ch.optics.caustics;
    target.echos = ch.optics.echos;
    target.fluidIntensity = fluidMode === 'uit' ? 0 : (0.58 + Math.random() * 0.30);
    target.metalIntensity = metalMode === 'uit' ? 0 : (0.46 + Math.random() * 0.34);
    target.camZoom = 0.96 + Math.random() * 0.34;
    target.camPitch = -0.22 + Math.random() * 0.48;
    target.camHyperW = 0.16 + Math.random() * 0.42;

    cb.applyVisualState?.({
      lineStyle,
      fluidMode,
      metalMode,
      perif,
      tunnelKind: target.tunnelKind,
      echos: target.echos,
      chapterName: ch.name,
      announce,
    });
  }

  function triggerNextCombination(cb) {
    sinceChapter = 0;
    sinceStyle = 0;
    sinceWorld = 0;
    const nextCh = (chapterIdx + 1 + Math.floor(Math.random() * 2)) % ALCHEMY_CHAPTERS.length;
    applyChapter(nextCh, cb, true);
    const nextWorld = pickOther(SHOWCASE_WORLD_POOL, cb.getWorldId?.());
    cb.triggerWorldMorph?.(nextWorld);
    if (target.flora > 0.15) cb.transformFlowers?.();
    return getState();
  }

  function step(dt, music, cb) {
    if (!active) return;
    const cfg = getPaceCfg();
    const hasMusic = !!(music && music.active && music.section !== 'still');
    const energy = hasMusic ? music.energy : 0.42;
    const speedScale = hasMusic ? (0.65 + energy * 0.95) : 1.0;

    clock += dt;
    sinceChapter += dt * speedScale;
    sinceStyle += dt * speedScale;
    sinceWorld += dt * speedScale;
    sinceFlowerMorph += dt;

    // 1. Musical drop -> immediate dramatic chapter evolution + flower transformation + world morph!
    if (hasMusic && music.dropPulse > 0.86 && sinceChapter > 4.5) {
      triggerNextCombination(cb);
    } else if (sinceChapter >= cfg.chapterSec) {
      // Wait for bar boundary when music is locked so transitions feel musical
      const onBar = !hasMusic || music.barPhase < 0.14 || sinceChapter >= cfg.chapterSec + 4.0;
      if (onBar) {
        sinceChapter = 0;
        applyChapter(chapterIdx + 1, cb, true);
      }
    } else if (sinceStyle >= cfg.styleSec) {
      const onChord = !hasMusic || music.harmonicPulse > 0.35 || music.kickOnset || sinceStyle >= cfg.styleSec + 3.0;
      if (onChord) {
        sinceStyle = 0;
        const ch = ALCHEMY_CHAPTERS[chapterIdx];
        mutationCount++;
        cb.applyVisualState?.({
          lineStyle: pickOther(ch.lineStyles, cb.getLineStyle?.()),
          fluidMode: pickOther(ch.fluids, cb.getFluidMode?.()),
          chapterName: ch.name,
          announce: false,
        });
      }
    }

    // 2. Smooth 3D world morphing (prefer phrase boundaries / drops)
    if (influences.worlds && sinceWorld >= cfg.worldSec) {
      const ready = !hasMusic || music.barPhase < 0.18 || sinceWorld >= cfg.worldSec + 3.5;
      if (ready) {
        sinceWorld = 0;
        const nextWorld = pickOther(SHOWCASE_WORLD_POOL, cb.getWorldId?.());
        cb.triggerWorldMorph?.(nextWorld);
      }
    }

    // 3. Transform Quantum Spirit nocturnal wildflower paintings on strong musical phrases
    if (target.flora > 0.25 && sinceFlowerMorph > 12.0 && (!hasMusic || music.dropPulse > 0.5 || music.harmonicPulse > 0.45)) {
      sinceFlowerMorph = 0;
      cb.transformFlowers?.();
    }

    // 4. Continuous smooth interpolation of envelopes & cinematic camera choreography
    const smoothRate = clamp(dt * 1.45, 0.01, 0.16);
    const breakdownFactor = (hasMusic && music.section === 'breakdown') ? 1.0 : 0.0;
    const dropFactor = hasMusic ? music.dropPulse : 0.0;

    cb.blendContinuous?.({
      flora: target.flora,
      tunnelAmt: target.tunnelAmt,
      tunnelKind: target.tunnelKind,
      pantheon: target.pantheon,
      dispersie: clamp(target.dispersie + dropFactor * 0.32 - breakdownFactor * 0.12),
      iridescentie: clamp(target.iridescentie + (hasMusic ? music.centroid * 0.24 : 0.08 * Math.sin(clock * 0.35))),
      caustics: clamp(target.caustics + (hasMusic ? music.mid * 0.20 : 0.06 * Math.cos(clock * 0.28))),
      fluidIntensity: clamp(target.fluidIntensity + (hasMusic ? music.bass * 0.22 : 0)),
      metalIntensity: target.metalIntensity,
      camZoom: clamp(target.camZoom + Math.sin(clock * 0.22 * cfg.camSpeed) * 0.14 - breakdownFactor * 0.16 + dropFactor * 0.14, 0.72, 1.55),
      camPitch: clamp(target.camPitch + Math.sin(clock * 0.18 * cfg.camSpeed) * 0.24, -0.58, 0.58),
      camOrbitSpeed: clamp(0.26 * cfg.camSpeed + (hasMusic ? music.energy * 0.34 : 0.10), 0.12, 0.85),
      camHyperW: clamp(target.camHyperW + (hasMusic ? music.presence * 0.32 : 0.10 * Math.sin(clock * 0.31))),
      smoothRate,
    });
  }

  function getState() {
    return {
      active,
      pace,
      influences: { ...influences },
      chapterIndex: chapterIdx,
      chapterName: lastLabel,
      mutationCount,
    };
  }

  return {
    start,
    stop,
    setPace,
    setInfluences,
    triggerNextCombination,
    step,
    getState,
    isActive: () => active,
  };
}
