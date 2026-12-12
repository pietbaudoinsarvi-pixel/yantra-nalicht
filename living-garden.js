// living-garden.js
// Articulated 2.5D nocturnal botanical theatre for Yantra Nalicht Studio.
// Every single flower, bending Bezier stem, curling leaf, hanging garland bloom,
// jewel-painted nocturnal songbird, celestial Luna moth, drifting petal, and
// firefly moves as its own independent physical organism at 60 fps.

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Deterministic PRNG so bouquets and garlands always compose with museum balance.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Extract clean transparent sprites from a pitch-black (#000000) oil-painted sprite sheet.
// Uses an exterior flood-fill from cell edges so interior dark eyes and deep velvet petal
// shadows stay 100% solid opaque while the exterior background feathers seamlessly to alpha 0.
function extractSpriteGrid(img, cols, rows, { bgThresh = 22, featherSpan = 28 } = {}) {
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  const cw = Math.floor(nw / cols);
  const ch = Math.floor(nh / rows);
  const sprites = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, col * cw, row * ch, cw, ch, 0, 0, cw, ch);
      const id = ctx.getImageData(0, 0, cw, ch);
      const data = id.data;
      const n = cw * ch;

      // Exterior BFS flood-fill starting from the 4 border edges of the tile.
      const bg = new Uint8Array(n);
      const queue = new Int32Array(n);
      let head = 0, tail = 0;
      const pushIfDark = (idx) => {
        if (bg[idx]) return;
        const p = idx * 4;
        const peak = Math.max(data[p], data[p + 1], data[p + 2]);
        if (peak <= bgThresh) {
          bg[idx] = 1;
          queue[tail++] = idx;
        }
      };
      for (let x = 0; x < cw; x++) {
        pushIfDark(x);
        pushIfDark((ch - 1) * cw + x);
      }
      for (let y = 1; y < ch - 1; y++) {
        pushIfDark(y * cw);
        pushIfDark(y * cw + (cw - 1));
      }
      while (head < tail) {
        const idx = queue[head++];
        const x = idx % cw;
        const y = (idx - x) / cw;
        if (x > 0) pushIfDark(idx - 1);
        if (x + 1 < cw) pushIfDark(idx + 1);
        if (y > 0) pushIfDark(idx - cw);
        if (y + 1 < ch) pushIfDark(idx + cw);
      }

      // Apply transparent alpha to exterior pixels and a 2px smooth feather along the silhouette.
      const fringe = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        if (bg[i]) continue;
        const x = i % cw;
        const y = (i - x) / cw;
        if (
          (x > 0 && bg[i - 1]) || (x + 1 < cw && bg[i + 1]) ||
          (y > 0 && bg[i - cw]) || (y + 1 < ch && bg[i + cw])
        ) {
          fringe[i] = 1;
        }
      }
      for (let i = 0; i < n; i++) {
        const p = i * 4;
        if (bg[i]) {
          data[p + 3] = 0;
        } else if (fringe[i]) {
          const peak = Math.max(data[p], data[p + 1], data[p + 2]);
          const f = smoothstep(bgThresh * 0.5, bgThresh + featherSpan, peak);
          data[p + 3] = Math.round(f * 255);
        } else {
          // One more gentle step inward for anti-aliased dark fringe pixels.
          const x = i % cw;
          const y = (i - x) / cw;
          if (
            (x > 0 && fringe[i - 1]) || (x + 1 < cw && fringe[i + 1]) ||
            (y > 0 && fringe[i - cw]) || (y + 1 < ch && fringe[i + cw])
          ) {
            const peak = Math.max(data[p], data[p + 1], data[p + 2]);
            if (peak < bgThresh + featherSpan) {
              const f = smoothstep(bgThresh * 0.25, bgThresh + featherSpan, peak);
              data[p + 3] = Math.round((0.35 + 0.65 * f) * 255);
            }
          }
        }
      }

      // Compute tight non-transparent bounding box so every bloom centers cleanly on its stem tip.
      let minX = cw, minY = ch, maxX = 0, maxY = 0;
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          if (data[(y * cw + x) * 4 + 3] > 28) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      ctx.putImageData(id, 0, 0);
      if (maxX <= minX || maxY <= minY) {
        sprites.push({ canvas: c, w: cw, h: ch, cx: cw * 0.5, cy: ch * 0.5 });
      } else {
        const pad = 4;
        const bx = Math.max(0, minX - pad);
        const by = Math.max(0, minY - pad);
        const bw = Math.min(cw - bx, (maxX - minX + 1) + pad * 2);
        const bh = Math.min(ch - by, (maxY - minY + 1) + pad * 2);
        const tight = document.createElement('canvas');
        tight.width = bw;
        tight.height = bh;
        tight.getContext('2d').drawImage(c, bx, by, bw, bh, 0, 0, bw, bh);
        sprites.push({ canvas: tight, w: bw, h: bh, cx: bw * 0.5, cy: bh * 0.5 });
      }
    }
  }
  return sprites;
}

// Specimen indices inside assets/garden-botanicals.webp (4 x 2):
// 0: Opalescent Coral Peony-Tulip  1: Velvet Crimson Tulip      2: Saffron-Flame Parrot Tulip  3: Pale-Lime Double Peony
// 4: Electric-Cyan Star-Anemone    5: Coral Delphinium Spire    6: Ultramarine Bluebell Spire  7: Curled Emerald Fern Spray
const SP_PEONY_CORAL = 0;
const SP_TULIP_CRIMSON = 1;
const SP_TULIP_SAFFRON = 2;
const SP_PEONY_LIME = 3;
const SP_STAR_CYAN = 4;
const SP_SPIRE_CORAL = 5;
const SP_SPIRE_BLUE = 6;
const SP_FERN = 7;

// 52-second poetic living narrative cycle (seamless loop).
const STORY_CYCLE = 52.0;

// Cubic Bezier evaluation for articulated stems & bird flight curves.
function bezier1(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}
function bezierDeriv1(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return 3 * mt * mt * (p1 - p0) + 6 * mt * t * (p2 - p1) + 3 * t * t * (p3 - p2);
}

// Localized gusty night air: never rocks a whole bouquet together like a ship.
// Keeps the earth-rooted meadow calm while brief localized air eddies ripple across upper stems.
function sampleWind(nx, t, storyT, phaseSeed = 0) {
  // Brief localized gust envelope during Act V (34..43s), plus subtle irregular air eddies.
  const gustAct = Math.sin(smoothstep(34, 38.5, storyT) * Math.PI * 0.5) * (1 - smoothstep(40, 44.5, storyT));
  const eddy = Math.sin(t * 0.62 - nx * 7.5 + phaseSeed * 1.3) * 0.35
             + Math.sin(t * 1.48 + nx * 13.4 + phaseSeed * 2.7) * 0.22;
  const gust = Math.sin(t * 0.85 - nx * 4.6) * 0.55 * gustAct;
  return eddy * 0.45 + gust;
}

export function createLivingGarden(canvas) {
  const ctx = canvas ? canvas.getContext('2d') : null;
  let botSprites = null;
  let birdSprites = null;
  let loadingStarted = false;
  let w = 1, h = 1, dpr = 1;
  let activeWasVisible = false;

  // Pointer interaction state (normalized 0..1)
  const pointer = { x: -2, y: -2, vx: 0, vy: 0, active: false };

  function loadAssets() {
    if (loadingStarted || typeof Image === 'undefined') return;
    loadingStarted = true;

    const imgBot = new Image();
    imgBot.decoding = 'async';
    imgBot.onload = () => {
      try { botSprites = extractSpriteGrid(imgBot, 4, 2, { bgThresh: 20, featherSpan: 28 }); } catch {}
    };
    imgBot.src = 'assets/garden-botanicals.webp';

    const imgBird = new Image();
    imgBird.decoding = 'async';
    imgBird.onload = () => {
      try { birdSprites = extractSpriteGrid(imgBird, 3, 2, { bgThresh: 20, featherSpan: 26 }); } catch {}
    };
    imgBird.src = 'assets/garden-bird-6f.webp';
  }

  // =========================================================================
  // 1. PROCEDURALLY COMPOSED LUSH BOUQUETS (64 INDEPENDENT ARTICULATED FLOWERS)
  // =========================================================================
  const rnd = mulberry32(20261212);
  const stems = [];

  // 6 lush organic bouquet anchors along the bottom & tall flanks, framing a crystal-clear center sanctuary.
  const BOUQUETS = [
    { cx: 0.055, spread: 0.090, heightMul: 1.48, count: 16, role: 'left-flank' },
    { cx: 0.205, spread: 0.098, heightMul: 1.08, count: 15, role: 'left-mid' },
    { cx: 0.390, spread: 0.095, heightMul: 0.86, count: 13, role: 'center-left' },
    { cx: 0.610, spread: 0.095, heightMul: 0.86, count: 13, role: 'center-right' },
    { cx: 0.795, spread: 0.098, heightMul: 1.08, count: 15, role: 'right-mid' },
    { cx: 0.945, spread: 0.090, heightMul: 1.48, count: 16, role: 'right-flank' },
  ];

  let heroPerchIdx = -1;
  let heroNectarIdx = -1;

  for (const bq of BOUQUETS) {
    for (let i = 0; i < bq.count; i++) {
      const layer = i < 3 ? 0 : (i < 7 ? 1 : 2); // 0 = deep back, 1 = mid, 2 = crisp foreground
      const u = (i / Math.max(1, bq.count - 1)) - 0.5;
      const rootX = clamp(bq.cx + u * bq.spread * 1.4 + (rnd() - 0.5) * 0.032, -0.02, 1.02);
      const rootY = 1.02 + (2 - layer) * 0.015 + rnd() * 0.03;

      // Choose species naturally by bouquet layer: tall spires & ferns in back, lush peonies & tulips in mid/front.
      let species;
      const rPick = rnd();
      if (layer === 0) {
        species = rPick < 0.38 ? SP_SPIRE_CORAL : (rPick < 0.76 ? SP_SPIRE_BLUE : SP_FERN);
      } else if (layer === 1) {
        if (rPick < 0.24) species = SP_PEONY_CORAL;
        else if (rPick < 0.44) species = SP_TULIP_CRIMSON;
        else if (rPick < 0.64) species = SP_TULIP_SAFFRON;
        else if (rPick < 0.82) species = SP_PEONY_LIME;
        else species = SP_FERN;
      } else {
        if (rPick < 0.22) species = SP_PEONY_CORAL;
        else if (rPick < 0.42) species = SP_STAR_CYAN;
        else if (rPick < 0.60) species = SP_TULIP_CRIMSON;
        else if (rPick < 0.76) species = SP_PEONY_LIME;
        else if (rPick < 0.90) species = SP_TULIP_SAFFRON;
        else species = SP_FERN;
      }

      const isSpire = species === SP_SPIRE_CORAL || species === SP_SPIRE_BLUE;
      const isFern = species === SP_FERN;
      const baseLen = (isSpire ? 0.31 + rnd() * 0.16 : (isFern ? 0.22 + rnd() * 0.12 : 0.15 + rnd() * 0.17))
        * bq.heightMul * (layer === 0 ? 1.12 : layer === 1 ? 0.96 : 0.82);

      // Bouquet fan angle: stems radiate gracefully outward from each cluster's heart!
      const fanAngle = u * 0.42 + (rnd() - 0.5) * 0.18;

      const leafCount = isFern ? 0 : (2 + (rnd() > 0.42 ? 1 : 0));
      const leaves = [];
      for (let l = 0; l < leafCount; l++) {
        leaves.push({
          t: 0.26 + l * 0.22 + rnd() * 0.08,
          side: (l % 2 === 0 ? -1 : 1) * (rnd() > 0.2 ? 1 : -1),
          len: 0.24 + rnd() * 0.18,
          curl: 0.35 + rnd() * 0.55,
          phase: rnd() * TAU,
          freq: 1.5 + rnd() * 1.4,
          hueShift: rnd(),
        });
      }

      const stemObj = {
        layer,
        species,
        isSpire,
        isFern,
        rootX,
        rootY,
        len: baseLen,
        baseAngle: fanAngle,
        size: (isSpire ? 0.145 : isFern ? 0.135 : 0.082 + rnd() * 0.044) * (layer === 0 ? 0.92 : layer === 2 ? 1.08 : 1.0),
        flex: 0.75 + rnd() * 0.75,
        stiff: 10.5 + rnd() * 8.0,
        damp: 3.1 + rnd() * 1.4,
        freq: 1.15 + rnd() * 1.15,
        phase: rnd() * TAU,
        turnFreq: 1.25 + rnd() * 1.35,
        turnAmp: 0.16 + rnd() * 0.16,
        bloomFreq: 0.85 + rnd() * 0.95,
        flipX: rnd() > 0.5 ? -1 : 1,
        stemWidth: (isSpire ? 3.2 : 2.3) + rnd() * 1.4,
        // Live physics state
        bend: 0,
        bendVel: 0,
        dip: 0,
        dipVel: 0,
        tipX: rootX,
        tipY: rootY - baseLen,
        tipAngle: fanAngle,
        leaves,
        role: bq.role,
      };
      stems.push(stemObj);
    }
  }

  // Designate two unmistakable foreground hero blossoms for the Songbird to perch on & sip nectar from!
  const heroPerch = {
    layer: 2,
    species: SP_PEONY_CORAL,
    isSpire: false,
    isFern: false,
    rootX: 0.44,
    rootY: 1.02,
    len: 0.33,
    baseAngle: -0.06,
    size: 0.132,
    flex: 1.05,
    stiff: 13.5,
    damp: 3.2,
    freq: 1.32,
    phase: 0.4,
    turnFreq: 1.45,
    turnAmp: 0.18,
    bloomFreq: 1.05,
    flipX: 1,
    stemWidth: 3.4,
    bend: 0, bendVel: 0, dip: 0, dipVel: 0,
    tipX: 0.44, tipY: 0.69, tipAngle: -0.06,
    leaves: [
      { t: 0.30, side: -1, len: 0.34, curl: 0.65, phase: 0.3, freq: 1.9, hueShift: 0.2 },
      { t: 0.52, side: 1, len: 0.32, curl: 0.72, phase: 1.9, freq: 2.2, hueShift: 0.7 },
      { t: 0.72, side: -1, len: 0.24, curl: 0.58, phase: 3.5, freq: 2.5, hueShift: 0.5 },
    ],
    role: 'hero-perch',
  };
  heroPerchIdx = stems.length;
  stems.push(heroPerch);

  const heroNectar = {
    layer: 2,
    species: SP_TULIP_CRIMSON,
    isSpire: false,
    isFern: false,
    rootX: 0.62,
    rootY: 1.02,
    len: 0.29,
    baseAngle: 0.10,
    size: 0.118,
    flex: 1.0,
    stiff: 14.0,
    damp: 3.4,
    freq: 1.48,
    phase: 2.1,
    turnFreq: 1.6,
    turnAmp: 0.20,
    bloomFreq: 1.2,
    flipX: 1,
    stemWidth: 3.1,
    bend: 0, bendVel: 0, dip: 0, dipVel: 0,
    tipX: 0.62, tipY: 0.73, tipAngle: 0.10,
    leaves: [
      { t: 0.34, side: 1, len: 0.30, curl: 0.68, phase: 1.1, freq: 2.1, hueShift: 0.4 },
      { t: 0.60, side: -1, len: 0.28, curl: 0.62, phase: 2.7, freq: 2.4, hueShift: 0.8 },
    ],
    role: 'hero-nectar',
  };
  heroNectarIdx = stems.length;
  stems.push(heroNectar);

  // Sort back-to-front by layer (keeping heroPerchIdx / heroNectarIdx indices accurate!).
  stems.sort((a, b) => a.layer - b.layer);
  heroPerchIdx = stems.indexOf(heroPerch);
  heroNectarIdx = stems.indexOf(heroNectar);

  // =========================================================================
  // 2. TWO LIVING SWINGING FLORAL GARLANDS DRAPING FROM THE UPPER CORNERS
  // =========================================================================
  function makeGarland(side) {
    // side = -1 (upper-left arch) or +1 (upper-right arch)
    const blooms = [];
    const n = 10;
    const speciesList = [SP_FERN, SP_PEONY_CORAL, SP_STAR_CYAN, SP_TULIP_CRIMSON, SP_PEONY_LIME, SP_TULIP_SAFFRON, SP_STAR_CYAN, SP_PEONY_CORAL, SP_TULIP_CRIMSON, SP_FERN];
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      blooms.push({
        u,
        species: speciesList[i % speciesList.length],
        size: (i === 0 || i === n - 1 ? 0.072 : 0.058 + (Math.sin(u * Math.PI) * 0.024)),
        dangle: 0.018 + rnd() * 0.024,
        phase: rnd() * TAU,
        freq: 1.6 + rnd() * 1.1,
        flip: rnd() > 0.5 ? 1 : -1,
      });
    }
    return {
      side,
      swing: 0,
      swingVel: 0,
      blooms,
    };
  }
  const garlands = [makeGarland(-1), makeGarland(1)];

  // =========================================================================
  // 3. CREATIVE ENCHANTED CREATURES & ATMOSPHERE
  //    - 2 Iridescent Celestial Luna Moths
  //    - Drifting Luminous Petals & Dandelion Light-Seeds
  //    - Warm Amber & Moon-Cyan Firefly Lanterns
  //    - Songbird Sound-Wave Rings & Stardust Wake
  // =========================================================================
  const moths = [
    { phase: 0.0, cx: 0.23, cy: 0.42, rx: 0.14, ry: 0.15, speed: 0.42, wingFreq: 9.5, colA: '#78f2ff', colB: '#d89eff', size: 22 },
    { phase: 3.4, cx: 0.77, cy: 0.44, rx: 0.13, ry: 0.14, speed: 0.37, wingFreq: 8.6, colA: '#ffe188', colB: '#ff96b8', size: 19 },
  ];

  const petals = Array.from({ length: 26 }, () => ({
    x: rnd(),
    y: rnd(),
    vx: 0.012 + rnd() * 0.022,
    vy: 0.014 + rnd() * 0.026,
    rot: rnd() * TAU,
    vrot: (rnd() - 0.5) * 2.2,
    size: 3.5 + rnd() * 5.0,
    phase: rnd() * TAU,
    kind: rnd() < 0.42 ? 'seed' : 'petal',
    col: rnd() < 0.33 ? '255,172,158' : (rnd() < 0.66 ? '255,222,138' : '152,226,255'),
    alpha: 0.45 + rnd() * 0.45,
  }));

  const fireflies = Array.from({ length: 42 }, () => ({
    x: rnd(),
    y: 0.35 + rnd() * 0.64,
    phase: rnd() * TAU,
    speedX: (rnd() - 0.5) * 0.025,
    speedY: -(0.008 + rnd() * 0.020),
    r: 1.4 + rnd() * 2.4,
    pulseFreq: 1.4 + rnd() * 2.6,
    warm: rnd() < 0.72,
  }));

  // 4-Tier High-Dynamic-Range Quantum Flashes anchored right onto living blooms, leaves, and garlands!
  // Tiers: 0 = faint tiny whisper, 1 = crisp white needle pinpoint, 2 = vivid amber/gold orb, 3 = huge blazing white supernova!
  const petalFlashes = Array.from({ length: 84 }, (_, idx) => {
    const tierRoll = rnd();
    const tier = tierRoll < 0.34 ? 0 : (tierRoll < 0.66 ? 1 : (tierRoll < 0.90 ? 2 : 3));
    return {
      stemIdx: Math.floor(rnd() * stems.length),
      offX: (rnd() - 0.5) * 0.85,
      offY: (rnd() - 0.5) * 0.85,
      tier,
      seed: idx * 37.13 + rnd() * 100.0,
      cadence: tier === 3 ? (2.2 + rnd() * 3.4) : (tier === 2 ? (5.0 + rnd() * 6.5) : (8.5 + rnd() * 9.5)),
      phase: rnd() * 40.0,
      whiteBias: tier === 3 ? 0.82 : (tier === 1 ? 0.78 : rnd()),
    };
  });

  // Dynamic burst particles (bird stardust trail, song rings, garland petal burst, pointer pollen)
  const sparks = [];
  const songRings = [];
  let lastSparkT = 0;
  let lastSongT = 0;
  let garlandBrushed = false;

  function spawnSpark(x, y, vx, vy, col, r = 2.2, life = 1.1) {
    if (sparks.length > 140) return;
    sparks.push({ x, y, vx, vy, col, r, age: 0, life });
  }

  // =========================================================================
  // 4. 52-SECOND SONGBIRD CHOREOGRAPHY (FLIES IN -> PERCHES -> SINGS -> HOVERS -> GARLAND WEAVE -> SKY LOOP -> EXITS)
  // =========================================================================
  const birdState = {
    visible: false,
    x: -0.1,
    y: 0.25,
    facing: 1,
    rot: 0,
    frame: 0,
    perched: false,
    singing: false,
  };

  function updateBird(t, dt, storyT) {
    const perch = stems[heroPerchIdx];
    const nectar = stems[heroNectarIdx];
    const px = perch.tipX;
    const py = perch.tipY - perch.size * 0.36;
    const nx = nectar.tipX - 0.068;
    const ny = nectar.tipY - nectar.size * 0.22;

    birdState.visible = false;
    birdState.perched = false;
    birdState.singing = false;

    // Reset garland brush trigger at start of cycle
    if (storyT < 2.0) garlandBrushed = false;

    // ACT I (0..3.5s): Garden awakens quietly before the bird arrives.
    if (storyT < 3.5 || storyT > 49.0) {
      return;
    }

    birdState.visible = true;
    const flapCycle = [0, 1, 2, 1];
    const flapIdx = flapCycle[Math.floor(t * 11.5) & 3];

    if (storyT < 10.5) {
      // ACT II (3.5..10.5s): Graceful curved swoop in from upper-left down toward Hero Peony!
      const u = smoothstep(3.5, 10.5, storyT);
      const bx = bezier1(-0.08, 0.14, 0.24, px - 0.015, u);
      const by = bezier1(0.22, 0.18, 0.44, py - 0.012, u);
      const dx = bezierDeriv1(-0.08, 0.14, 0.24, px - 0.015, u);
      const dy = bezierDeriv1(0.22, 0.18, 0.44, py - 0.012, u);
      birdState.x = bx;
      birdState.y = by;
      birdState.facing = dx >= -0.001 ? 1 : -1;
      birdState.rot = clamp(Math.atan2(dy, Math.abs(dx) + 0.08) * 0.55, -0.45, 0.45);
      // Flare wings into landing pose (frame 3) during final 14% of approach!
      birdState.frame = u > 0.84 ? 3 : flapIdx;
      if (u > 0.90) {
        // Begin gently transferring tiny bird weight onto the peony stem!
        perch.dipVel += (u - 0.90) * 1.4 * dt;
      }
      if (t - lastSparkT > 0.075) {
        lastSparkT = t;
        spawnSpark(bx - 0.015 * birdState.facing, by + 0.005, (rnd() - 0.5) * 0.018, 0.012 + rnd() * 0.015, '255,222,135', 2.0 + rnd() * 1.5, 1.0);
      }
    } else if (storyT < 20.5) {
      // ACT III (10.5..20.5s): Perched right on the swaying Hero Peony stem, bouncing & singing!
      birdState.perched = true;
      birdState.x = px + Math.sin(perch.tipAngle) * 0.006;
      birdState.y = py;
      birdState.facing = 1;
      birdState.rot = perch.tipAngle * 0.55 + Math.sin(t * 2.4) * 0.04;
      // Apply real downward perch weight to Hero Peony stem so it visibly dips & sways!
      perch.dipVel += (0.052 - perch.dip) * 26.0 * dt;
      perch.bendVel += 0.05 * Math.sin(t * 2.6) * dt;

      const songPhase = storyT - 10.5;
      const isSingingBeat = (songPhase > 1.0 && songPhase < 4.5) || (songPhase > 5.6 && songPhase < 9.0);
      birdState.singing = isSingingBeat;
      if (songPhase > 9.2) {
        birdState.frame = 5; // Wings lift ready to take off!
      } else if (isSingingBeat) {
        birdState.frame = 4; // Perched singing pose!
        if (t - lastSongT > 0.65) {
          lastSongT = t;
          songRings.push({ x: birdState.x + 0.028, y: birdState.y - 0.018, age: 0, life: 1.85 });
          for (let k = 0; k < 3; k++) {
            spawnSpark(
              birdState.x + 0.026,
              birdState.y - 0.016,
              0.015 + rnd() * 0.024,
              -(0.020 + rnd() * 0.025),
              k === 0 ? '130,242,255' : '255,226,142',
              2.2 + rnd() * 1.4,
              1.4
            );
          }
        }
      } else {
        birdState.frame = 4;
      }
    } else if (storyT < 29.0) {
      // ACT IV-A (20.5..29.0s): Spring off peony (stem rebounds!) -> dart & hover to sip nectar at Crimson Tulip!
      const u = clamp((storyT - 20.5) / 8.5, 0, 1);
      if (u < 0.08) {
        // Kickoff impulse pushes peony stem softly downward then lets it spring back!
        perch.dipVel += 0.35 * dt;
      }
      if (u < 0.42) {
        const k = smoothstep(0.0, 0.42, u);
        birdState.x = bezier1(px, px + 0.08, nx - 0.06, nx, k);
        birdState.y = bezier1(py, py - 0.16, ny - 0.12, ny, k);
        birdState.facing = 1;
        birdState.rot = Math.sin(k * Math.PI) * -0.22;
        birdState.frame = k < 0.12 ? 5 : flapIdx;
      } else {
        // Hovering delicately right in front of the glowing crimson tulip!
        const hov = (u - 0.42) / 0.58;
        birdState.x = nx + Math.sin(t * 4.5) * 0.008;
        birdState.y = ny + Math.sin(t * 6.2) * 0.010;
        birdState.facing = 1;
        birdState.rot = -0.10 + Math.sin(t * 4.0) * 0.06;
        // Rapid hover wingbeat alternating landing flare (3) and upstroke (0)
        birdState.frame = (Math.floor(t * 15.0) & 1) === 0 ? 3 : 0;
        // Gently rustle the crimson tulip as bird hovers beside it
        nectar.bendVel += Math.sin(t * 8.0) * 0.25 * dt;
        if (t - lastSparkT > 0.11 && hov < 0.85) {
          lastSparkT = t;
          spawnSpark(nectar.tipX, nectar.tipY, (rnd() - 0.5) * 0.032, -(0.018 + rnd() * 0.025), '255,148,176', 2.0 + rnd() * 1.4, 1.15);
        }
      }
    } else if (storyT < 37.5) {
      // ACT IV-B (29.0..37.5s): Sweep upward through the right hanging garland, shaking loose golden petals!
      const u = smoothstep(29.0, 37.5, storyT);
      const bx = bezier1(nx, 0.78, 0.86, 0.62, u);
      const by = bezier1(ny, 0.36, 0.15, 0.22, u);
      const dx = bezierDeriv1(nx, 0.78, 0.86, 0.62, u);
      const dy = bezierDeriv1(ny, 0.36, 0.15, 0.22, u);
      birdState.x = bx;
      birdState.y = by;
      birdState.facing = dx >= 0 ? 1 : -1;
      birdState.rot = clamp(Math.atan2(dy, Math.abs(dx) + 0.10) * 0.45, -0.42, 0.42);
      birdState.frame = flapIdx;
      // Brush the right garland around u ≈ 0.52 -> garland swings physically + golden petal cascade!
      if (u > 0.45 && !garlandBrushed) {
        garlandBrushed = true;
        garlands[1].swingVel += 1.45;
        for (let k = 0; k < 14; k++) {
          spawnSpark(0.80 + (rnd() - 0.5) * 0.12, 0.14 + rnd() * 0.08, (rnd() - 0.5) * 0.055, 0.018 + rnd() * 0.035, k % 2 ? '255,190,152' : '255,232,145', 2.8 + rnd() * 1.8, 1.9);
        }
      }
      if (t - lastSparkT > 0.065) {
        lastSparkT = t;
        spawnSpark(bx, by, (rnd() - 0.5) * 0.02, 0.01 + rnd() * 0.015, '145,238,255', 2.0 + rnd() * 1.3, 1.0);
      }
    } else {
      // ACT V & VI (37.5..49.0s): Joyful soaring sky arc across the starlit canopy above the yantra -> exit right!
      const u = smoothstep(37.5, 49.0, storyT);
      const bx = bezier1(0.62, 0.32, 0.52, 1.12, u);
      const by = bezier1(0.22, 0.28, 0.12, 0.24, u);
      const dx = bezierDeriv1(0.62, 0.32, 0.52, 1.12, u);
      const dy = bezierDeriv1(0.22, 0.28, 0.12, 0.24, u);
      birdState.x = bx;
      birdState.y = by;
      birdState.facing = dx >= 0 ? 1 : -1;
      birdState.rot = clamp(Math.atan2(dy, Math.abs(dx) + 0.12) * 0.42, -0.38, 0.38);
      // Graceful mix of gliding (frame 1) and gentle beats
      birdState.frame = Math.sin(t * 2.2) > 0.42 ? 1 : flapIdx;
      if (t - lastSparkT > 0.08) {
        lastSparkT = t;
        spawnSpark(bx, by, (rnd() - 0.5) * 0.018, 0.012 + rnd() * 0.012, '255,228,150', 1.8 + rnd() * 1.4, 1.1);
      }
    }
  }

  // =========================================================================
  // 5. DRAWING HELPERS (STEMS, CURLING LEAVES, GARLANDS, MOTHS, BIRD, MAGIC)
  // =========================================================================
  function drawCurlingLeaf(c, x, y, angle, lengthPx, curlDir, curlAmt, hueShift, depthAlpha) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    const tipX = lengthPx * (0.86 - 0.18 * curlAmt);
    const tipY = curlDir * lengthPx * (0.28 + 0.34 * curlAmt);
    const wMid = lengthPx * 0.20;
    const cp1x = lengthPx * 0.38;
    const cp1y = curlDir * lengthPx * (0.04 + 0.12 * curlAmt);
    const cp2x = lengthPx * 0.76;
    const cp2y = curlDir * lengthPx * (0.02 + 0.22 * curlAmt);

    const g = c.createLinearGradient(0, 0, tipX, tipY);
    if (hueShift > 0.55) {
      g.addColorStop(0, `rgba(10, 44, 34, ${0.92 * depthAlpha})`);
      g.addColorStop(0.55, `rgba(22, 92, 74, ${0.95 * depthAlpha})`);
      g.addColorStop(1, `rgba(68, 168, 134, ${0.88 * depthAlpha})`);
    } else {
      g.addColorStop(0, `rgba(12, 38, 48, ${0.92 * depthAlpha})`);
      g.addColorStop(0.55, `rgba(24, 82, 94, ${0.95 * depthAlpha})`);
      g.addColorStop(1, `rgba(74, 152, 168, ${0.86 * depthAlpha})`);
    }
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(cp1x, cp1y - wMid, cp2x, cp2y - wMid * 0.55, tipX, tipY);
    c.bezierCurveTo(cp2x, cp2y + wMid * 0.55, cp1x, cp1y + wMid * 0.85, 0, 0);
    c.closePath();
    c.fill();

    // Subtle luminous moonlit midrib vein
    c.strokeStyle = `rgba(148, 224, 198, ${0.30 * depthAlpha})`;
    c.lineWidth = 0.85;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(cp1x * 1.15, cp1y, tipX * 0.90, tipY * 0.90);
    c.stroke();
    c.restore();
  }

  function drawLunaMoth(c, m, t, W, H, intensity) {
    const mx = (m.cx + Math.sin(t * m.speed + m.phase) * m.rx) * W;
    const my = (m.cy + Math.sin(t * m.speed * 2.0 + m.phase) * m.ry * 0.65 + Math.cos(t * m.speed * 0.7) * 0.04 * H) * H;
    const vx = Math.cos(t * m.speed + m.phase) * m.rx * m.speed * W;
    const vy = Math.cos(t * m.speed * 2.0 + m.phase) * m.ry * 0.65 * m.speed * 2.0 * H;
    const heading = Math.atan2(vy, vx);
    const flap = Math.cos(t * m.wingFreq + m.phase);
    const wingScaleY = 0.24 + 0.76 * Math.abs(flap);
    const sz = m.size * clamp(Math.min(W, H) / 860, 0.72, 1.35);

    c.save();
    c.translate(mx, my);
    c.rotate(heading + Math.PI * 0.5);
    c.globalAlpha = clamp(0.86 * intensity, 0, 0.95);

    // Soft bioluminescent aura around moth
    c.globalCompositeOperation = 'lighter';
    const aura = c.createRadialGradient(0, 0, 1, 0, 0, sz * 1.9);
    aura.addColorStop(0, m.colA);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = aura;
    c.globalAlpha = 0.26 * intensity;
    c.beginPath();
    c.arc(0, 0, sz * 1.9, 0, TAU);
    c.fill();

    // Painted iridescent left & right wings with 3D foreshortening
    c.globalAlpha = 0.88 * intensity;
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side * wingScaleY, 1);
      const wg = c.createRadialGradient(sz * 0.35, -sz * 0.1, 1, sz * 0.45, 0, sz * 1.1);
      wg.addColorStop(0, '#fff9e8');
      wg.addColorStop(0.42, m.colA);
      wg.addColorStop(0.88, m.colB);
      wg.addColorStop(1, 'rgba(20,16,40,0)');
      c.fillStyle = wg;
      // Forewing
      c.beginPath();
      c.moveTo(0, -sz * 0.18);
      c.bezierCurveTo(sz * 0.72, -sz * 0.86, sz * 1.18, -sz * 0.22, sz * 0.66, sz * 0.16);
      c.bezierCurveTo(sz * 0.38, sz * 0.22, sz * 0.14, sz * 0.10, 0, sz * 0.05);
      c.closePath();
      c.fill();
      // Trailing swallowtail hindwing
      c.beginPath();
      c.moveTo(0, sz * 0.02);
      c.bezierCurveTo(sz * 0.58, sz * 0.10, sz * 0.62, sz * 0.58, sz * 0.22, sz * 0.96);
      c.bezierCurveTo(sz * 0.10, sz * 0.58, sz * 0.04, sz * 0.34, 0, sz * 0.22);
      c.closePath();
      c.fill();
      c.restore();
    }
    // Delicate glowing body
    c.fillStyle = '#fff5dc';
    c.beginPath();
    c.ellipse(0, 0, sz * 0.10, sz * 0.32, 0, 0, TAU);
    c.fill();
    c.restore();
  }

  function resize(cssW, cssH) {
    if (!canvas) return;
    const nextDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pw = Math.max(1, Math.round(cssW * nextDpr));
    const ph = Math.max(1, Math.round(cssH * nextDpr));
    if (canvas.width !== pw || canvas.height !== ph || w !== cssW || h !== cssH || dpr !== nextDpr) {
      w = cssW;
      h = cssH;
      dpr = nextDpr;
      canvas.width = pw;
      canvas.height = ph;
    }
  }

  function setPointer(nx, ny, vx, vy, active) {
    pointer.x = nx;
    pointer.y = ny;
    pointer.vx = vx;
    pointer.vy = vy;
    pointer.active = active;
  }

  function render(t, dtRaw, intensity, cssW, cssH, parX = 0, parY = 0) {
    if (!ctx || !canvas) return;
    if (intensity <= 0.01) {
      if (activeWasVisible) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        activeWasVisible = false;
      }
      return;
    }
    activeWasVisible = true;
    loadAssets();
    resize(cssW, cssH);

    const dt = clamp(dtRaw || 0.016, 0.001, 0.05);
    const storyT = ((t % STORY_CYCLE) + STORY_CYCLE) % STORY_CYCLE;
    const W = w;
    const H = h;
    const unit = Math.min(W, H);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // -----------------------------------------------------------------------
    // 1. UPDATE EVERY INDEPENDENT STEM'S GROUNDED SPRING PHYSICS (ROOTS FIXED IN SOIL!)
    // -----------------------------------------------------------------------
    for (let i = 0; i < stems.length; i++) {
      const s = stems[i];
      // Each plant has its OWN independent rhythm & localized eddy so bouquets NEVER rock together like a ship!
      const localWind = sampleWind(s.rootX, t, storyT, s.phase);
      const selfWave = Math.sin(t * s.freq + s.phase) * 0.088
                     + Math.sin(t * s.freq * 1.93 + s.phase * 2.3) * 0.042
                     + Math.cos(t * s.freq * 0.47 + s.phase * 0.7) * 0.036;
      let targetBend = (localWind * 0.14 + selfWave) * s.flex;

      // Nearby flowers turn & lean softly toward the singing bird during Act III!
      if (birdState.singing) {
        const dxB = birdState.x - s.tipX;
        const dyB = birdState.y - s.tipY;
        const dB = Math.hypot(dxB, dyB);
        if (dB < 0.24 && dB > 0.01) {
          targetBend += clamp(dxB * 0.65, -0.14, 0.14) * (1 - dB / 0.24);
        }
      }

      // Interactive gentle parting when pointer sweeps through the flowers!
      if (pointer.active && pointer.y > 0.45) {
        const dxP = s.tipX - pointer.x;
        const dyP = s.tipY - pointer.y;
        const dP = Math.hypot(dxP, dyP);
        if (dP < 0.14) {
          const push = (1 - dP / 0.14) * (dxP >= 0 ? 1 : -1) * 0.34;
          s.bendVel += (push + pointer.vx * 0.08) * 14.0 * dt;
          if (Math.hypot(pointer.vx, pointer.vy) > 0.04 && rnd() < 0.08) {
            spawnSpark(s.tipX, s.tipY, (rnd() - 0.5) * 0.03, -(0.02 + rnd() * 0.025), '255,224,142', 1.8 + rnd() * 1.4, 1.0);
          }
        }
      }

      // Damped harmonic spring integration for bend & vertical dip (bird landing bounce!)
      const accB = (targetBend - s.bend) * s.stiff - s.bendVel * s.damp;
      s.bendVel += accB * dt;
      s.bend += s.bendVel * dt;

      const accD = -s.dip * 18.0 - s.dipVel * 3.8;
      s.dipVel += accD * dt;
      s.dip += s.dipVel * dt;

      // Roots stay 100% FIRMLY PLANTED IN THE EARTH (zero floating parallax boat-rocking!).
      const ang = s.baseAngle + s.bend;
      const effLen = s.len * (1.0 - clamp(s.dip, -0.08, 0.18));
      const aspectRatio = H / Math.max(W, 1);
      s.tipX = s.rootX + Math.sin(ang) * effLen * aspectRatio * 1.08;
      s.tipY = s.rootY - Math.cos(ang) * effLen + s.dip * 0.26;
      s.tipAngle = ang;
    }

    // Update bird AFTER stems so the perched bird rides 100% locked onto Hero Peony's moving tip!
    updateBird(t, dt, storyT);

    // Update swinging garlands pendulum physics
    for (let g = 0; g < garlands.length; g++) {
      const gar = garlands[g];
      const windG = sampleWind(gar.side < 0 ? 0.16 : 0.84, t, storyT);
      const targetS = windG * 0.22 + Math.sin(t * 0.78 + g * 2.3) * 0.08;
      gar.swingVel += ((targetS - gar.swing) * 7.5 - gar.swingVel * 2.1) * dt;
      gar.swing += gar.swingVel * dt;
    }

    // -----------------------------------------------------------------------
    // 2. OCCASIONAL SHOOTING STAR WHISPER IN THE UPPER NIGHT SKY (Act V, 38..41s)
    // -----------------------------------------------------------------------
    if (storyT > 38.2 && storyT < 40.4) {
      const su = (storyT - 38.2) / 2.2;
      const sx = lerp(0.18, 0.86, su) * W;
      const sy = lerp(0.08, 0.24, su * su * 0.6 + su * 0.4) * H;
      const fade = Math.sin(su * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const sg = ctx.createLinearGradient(sx, sy, sx - 110, sy - 26);
      sg.addColorStop(0, `rgba(255,250,230,${0.92 * fade * intensity})`);
      sg.addColorStop(0.35, `rgba(170,224,255,${0.50 * fade * intensity})`);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = sg;
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 110, sy - 26);
      ctx.stroke();
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // 3. DRAW THE TWO LIVING SWINGING GARLANDS IN THE UPPER CORNERS
    // -----------------------------------------------------------------------
    ctx.save();
    ctx.globalAlpha = clamp(intensity, 0, 1);
    for (let g = 0; g < garlands.length; g++) {
      const gar = garlands[g];
      const leftSide = gar.side < 0;
      const ax = (leftSide ? -0.02 : 1.02) * W;
      const ay = 0.015 * H;
      const bx = (leftSide ? 0.34 : 0.66) * W;
      const by = -0.015 * H;
      const midX = (ax + bx) * 0.5 + gar.swing * unit * 0.095;
      const midY = 0.20 * H + Math.abs(gar.swing) * unit * 0.032;

      // Braided midnight-emerald living vine
      ctx.save();
      const vg = ctx.createLinearGradient(ax, ay, bx, by);
      vg.addColorStop(0, 'rgba(14, 58, 44, 0.92)');
      vg.addColorStop(0.5, 'rgba(34, 118, 92, 0.95)');
      vg.addColorStop(1, 'rgba(14, 58, 44, 0.85)');
      ctx.strokeStyle = vg;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(midX, midY, bx, by);
      ctx.stroke();

      // Secondary delicate intertwined vine tendril + curling leaves along the garland
      ctx.strokeStyle = 'rgba(92, 184, 148, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ax, ay + 4);
      ctx.quadraticCurveTo(midX + Math.sin(t * 1.4 + g) * 8, midY + 9, bx, by + 3);
      ctx.stroke();
      ctx.restore();

      // Dangling painted blooms & curling leaves along the swinging garland
      for (let i = 0; i < gar.blooms.length; i++) {
        const bl = gar.blooms[i];
        const u = bl.u;
        const mu = 1 - u;
        const gx = mu * mu * ax + 2 * mu * u * midX + u * u * bx;
        const gy = mu * mu * ay + 2 * mu * u * midY + u * u * by;
        const pend = Math.sin(t * bl.freq + bl.phase) * 0.26 + gar.swing * 1.15;
        const dropPx = bl.dangle * unit;
        const fx = gx + Math.sin(pend) * dropPx;
        const fy = gy + Math.cos(pend) * dropPx;

        // Tiny curling vine stem & twin leaves at the garland knot
        drawCurlingLeaf(ctx, gx, gy, pend + Math.PI * 0.5 + 0.55, unit * 0.036, 1, 0.55 + 0.28 * Math.sin(t * 2.0 + bl.phase), u, 0.90);
        drawCurlingLeaf(ctx, gx, gy, pend + Math.PI * 0.5 - 0.55, unit * 0.032, -1, 0.50 + 0.28 * Math.cos(t * 1.8 + bl.phase), 1 - u, 0.85);

        if (botSprites && botSprites[bl.species]) {
          const sp = botSprites[bl.species];
          const sc = (bl.size * unit) / Math.max(sp.w, sp.h);
          const breathe = 1.0 + 0.055 * Math.sin(t * 1.5 + bl.phase);
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(pend * 0.85 + Math.sin(t * 1.3 + bl.phase) * 0.12);
          ctx.scale(bl.flip * sc * breathe, sc * (2 - breathe * 0.99));
          ctx.drawImage(sp.canvas, -sp.cx, -sp.cy);
          ctx.restore();
        }
      }
    }
    ctx.restore();

    // -----------------------------------------------------------------------
    // 4. DRAW ALL 66 INDEPENDENT ARTICULATED FLOWERS, STEMS & CURLING LEAVES
    // -----------------------------------------------------------------------
    for (let i = 0; i < stems.length; i++) {
      const s = stems[i];
      const depthAlpha = (s.layer === 0 ? 0.72 : s.layer === 1 ? 0.90 : 1.0) * intensity;
      // Roots stay firmly anchored in the earth (zero vertical/horizontal ship drift!).
      const x0 = s.rootX * W;
      const y0 = s.rootY * H;
      const x3 = s.tipX * W;
      const y3 = s.tipY * H;
      const lenPx = Math.hypot(x3 - x0, y3 - y0);

      // Grounded Bezier stem: rises straight and firmly planted out of the soil, flexing gracefully in its upper half!
      const c1x = x0 + Math.sin(s.baseAngle * 0.22) * lenPx * 0.34;
      const c1y = y0 - lenPx * 0.44;
      const c2x = x3 - Math.sin(s.tipAngle * 1.16) * lenPx * 0.32;
      const c2y = y3 + Math.cos(s.tipAngle * 1.16) * lenPx * 0.32;

      // Draw tapered painterly stem (unless it's a low fern spray anchored straight at the root)
      if (!s.isFern) {
        const sg = ctx.createLinearGradient(x0, y0, x3, y3);
        if (s.layer === 0) {
          sg.addColorStop(0, `rgba(6, 24, 24, ${depthAlpha})`);
          sg.addColorStop(1, `rgba(22, 74, 62, ${depthAlpha})`);
        } else {
          sg.addColorStop(0, `rgba(8, 36, 28, ${depthAlpha})`);
          sg.addColorStop(0.55, `rgba(24, 96, 70, ${depthAlpha})`);
          sg.addColorStop(1, `rgba(68, 152, 108, ${depthAlpha})`);
        }
        ctx.strokeStyle = sg;
        ctx.lineWidth = s.stemWidth * (unit / 850);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x3, y3);
        ctx.stroke();

        // Fine sunlit/moonlit highlight edge along the upper stem
        ctx.strokeStyle = `rgba(148, 224, 178, ${0.22 * depthAlpha})`;
        ctx.lineWidth = Math.max(0.7, s.stemWidth * 0.28 * (unit / 850));
        ctx.beginPath();
        ctx.moveTo(x0 + 1, y0);
        ctx.bezierCurveTo(c1x + 1, c1y, c2x + 0.8, c2y, x3, y3);
        ctx.stroke();

        // Draw each independent curling leaf attached cleanly to its point on the live Bezier stem!
        for (let l = 0; l < s.leaves.length; l++) {
          const lf = s.leaves[l];
          const lx = bezier1(x0, c1x, c2x, x3, lf.t);
          const ly = bezier1(y0, c1y, c2y, y3, lf.t);
          const tx = bezierDeriv1(x0, c1x, c2x, x3, lf.t);
          const ty = bezierDeriv1(y0, c1y, c2y, y3, lf.t);
          const stemAng = Math.atan2(ty, tx);
          const liveCurl = clamp(lf.curl + 0.34 * Math.sin(t * lf.freq + lf.phase) + s.bend * lf.side * 0.45, 0.12, 1.18);
          const leafAng = stemAng + lf.side * (0.68 + 0.22 * Math.sin(t * lf.freq * 0.8 + lf.phase));
          const leafLenPx = Math.min(lenPx * lf.len, unit * 0.082);
          drawCurlingLeaf(ctx, lx, ly, leafAng, leafLenPx, lf.side, liveCurl, lf.hueShift, depthAlpha);
        }
      }

      // Draw the museum-grade oil-painted flower head / spire / curling fern at the live stem tip!
      if (botSprites && botSprites[s.species]) {
        const sp = botSprites[s.species];
        const drawScale = (s.size * unit) / Math.max(sp.w, sp.h);
        const bloomPulse = 1.0 + 0.068 * Math.sin(t * s.bloomFreq + s.phase);
        // Flowers gently open wider when the songbird sings nearby!
        let songOpen = 0;
        if (birdState.singing) {
          const dSong = Math.hypot(birdState.x - s.tipX, birdState.y - s.tipY);
          songOpen = 0.09 * Math.max(0, 1 - dSong / 0.28);
        }
        const turnRot = s.tipAngle * (s.isSpire ? 0.95 : 0.78)
          + Math.sin(t * s.turnFreq + s.phase) * s.turnAmp;

        ctx.save();
        ctx.globalAlpha = depthAlpha;
        ctx.translate(x3, y3);
        ctx.rotate(turnRot);
        if (s.isSpire) {
          // Spires anchor near their bottom stem end so the entire vertical spike sways like a living wand!
          ctx.scale(s.flipX * drawScale * (1 + songOpen * 0.5), drawScale * (bloomPulse * 0.5 + 0.5 + songOpen));
          ctx.drawImage(sp.canvas, -sp.cx, -sp.h * 0.84);
        } else if (s.isFern) {
          // Curled fern fronds anchor near their base and arch/curl gracefully!
          const fernWave = 1.0 + 0.08 * Math.sin(t * s.turnFreq * 1.15 + s.phase);
          ctx.scale(s.flipX * drawScale * fernWave, drawScale * (2.0 - fernWave * 0.98));
          ctx.drawImage(sp.canvas, -sp.cx * 0.85, -sp.h * 0.85);
        } else {
          // Hero blossoms center cleanly on the moving stem tip, turning & breathing open/shut!
          const sx = drawScale * (bloomPulse + songOpen);
          const sy = drawScale * (1.0 / Math.sqrt(bloomPulse) + songOpen * 0.8);
          ctx.scale(s.flipX * sx, sy);
          ctx.drawImage(sp.canvas, -sp.cx, -sp.cy);
        }
        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // 5. IRIDESCENT CELESTIAL LUNA MOTHS (PAIR DANCING BETWEEN GARLANDS & BLOOMS)
    // -----------------------------------------------------------------------
    for (let i = 0; i < moths.length; i++) {
      drawLunaMoth(ctx, moths[i], t, W, H, intensity);
    }

    // -----------------------------------------------------------------------
    // 6. DRIFTING LUMINOUS PETALS & FLOATING DANDELION LIGHT-SEEDS
    // -----------------------------------------------------------------------
    ctx.save();
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      const windP = sampleWind(p.x, t, storyT);
      p.x += (p.vx + windP * 0.045) * dt;
      p.y += (p.vy + Math.sin(t * 1.6 + p.phase) * 0.012) * dt;
      p.rot += (p.vrot + windP * 1.4) * dt;
      if (p.x > 1.06) p.x = -0.05;
      if (p.x < -0.06) p.x = 1.05;
      if (p.y > 1.05) { p.y = -0.04; p.x = rnd(); }
      const px = p.x * W;
      const py = p.y * H;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(p.rot);
      if (p.kind === 'seed') {
        // Floating dandelion light-seed with gossamer star-crown
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(255,244,210,${0.48 * p.alpha * intensity})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(0, -p.size * 1.6);
        for (let k = -2; k <= 2; k++) {
          ctx.moveTo(0, -p.size * 1.6);
          ctx.lineTo(k * p.size * 0.36, -p.size * 2.3);
        }
        ctx.stroke();
        ctx.fillStyle = `rgba(255,235,175,${0.85 * p.alpha * intensity})`;
        ctx.beginPath();
        ctx.arc(0, 0, 1.4, 0, TAU);
        ctx.fill();
      } else {
        // Glowing detached painted flower petal tumbling softly on the breeze
        ctx.fillStyle = `rgba(${p.col},${0.68 * p.alpha * intensity})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.95, p.size * 0.45, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    // -----------------------------------------------------------------------
    // 7. THE JEWEL-PAINTED NOCTURNAL SONGBIRD + SONG HARMONIC RINGS!
    // -----------------------------------------------------------------------
    if (birdState.visible && birdSprites && birdSprites[birdState.frame]) {
      const bsp = birdSprites[birdState.frame];
      const birdSizePx = clamp(unit * 0.125, 68, 138);
      const bScale = birdSizePx / Math.max(bsp.w, bsp.h);
      const bx = birdState.x * W;
      const by = birdState.y * H;

      // Soft warm moon-gold backlight halo behind the bird so its sapphire/amber plumage always reads crisply
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const bh = ctx.createRadialGradient(bx, by, 2, bx, by, birdSizePx * 0.65);
      bh.addColorStop(0, `rgba(255, 224, 152, ${0.26 * intensity})`);
      bh.addColorStop(0.55, `rgba(98, 210, 255, ${0.12 * intensity})`);
      bh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bh;
      ctx.beginPath();
      ctx.arc(bx, by, birdSizePx * 0.65, 0, TAU);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = clamp(intensity * 1.05, 0, 1);
      ctx.translate(bx, by);
      ctx.scale(birdState.facing, 1);
      ctx.rotate(birdState.rot);
      ctx.scale(bScale, bScale);
      ctx.drawImage(bsp.canvas, -bsp.cx, -bsp.cy);
      ctx.restore();
    }

    // Concentric golden harmonic song rings radiating softly when the bird sings!
    if (songRings.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = songRings.length - 1; i >= 0; i--) {
        const sr = songRings[i];
        sr.age += dt;
        if (sr.age >= sr.life) { songRings.splice(i, 1); continue; }
        const u = sr.age / sr.life;
        const rad = (0.014 + u * 0.095) * unit;
        const al = Math.sin(u * Math.PI) * (1 - u * 0.55) * 0.68 * intensity;
        ctx.strokeStyle = `rgba(255, 228, 148, ${al})`;
        ctx.lineWidth = 1.4 * (1 - u * 0.5);
        ctx.beginPath();
        ctx.arc(sr.x * W, sr.y * H, rad, -0.75, 0.75);
        ctx.stroke();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // 8. HIGH-DYNAMIC-RANGE 4-TIER PETAL FLASHES + FIREFLIES + BIRD STARDUST
    //    Dramatic dynamic range: faint whispers, razor-white pinpoints, warm amber orbs,
    //    and sudden large blinding pure-white / solar-gold supernova star bursts!
    // -----------------------------------------------------------------------
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < petalFlashes.length; i++) {
      const fl = petalFlashes[i];
      const s = stems[fl.stemIdx];
      if (!s) continue;
      const beat = t * fl.cadence + fl.phase;
      const bTick = Math.floor(beat);
      const bFrac = beat - bTick;
      // Fast deterministic hash per flash beat so bursts appear & vanish unpredictably across the flowers
      let h = Math.imul((bTick * 374761393 + Math.floor(fl.seed) * 668265263) | 0, 1274126177);
      h = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
      const thresh = fl.tier === 3 ? 0.84 : (fl.tier === 2 ? 0.66 : (fl.tier === 1 ? 0.52 : 0.42));
      if (h < thresh) continue;

      const norm = (h - thresh) / (1 - thresh);
      // Fast attack, crisp natural shimmer decay (never flat steady dots!)
      const env = smoothstep(0.0, 0.14, bFrac) * (1.0 - smoothstep(0.24, 1.0, bFrac));
      const dyn = env * (0.20 + 0.80 * Math.pow(norm, 1.6)) * intensity;
      if (dyn <= 0.02) continue;

      // Ride right on the live moving blossom tip / curling petals!
      const jitterX = (Math.sin(bTick * 12.7 + fl.seed) * 0.5) * s.size * unit * 0.72;
      const jitterY = (Math.cos(bTick * 19.3 + fl.seed) * 0.5) * s.size * unit * 0.72;
      const fx = s.tipX * W + fl.offX * s.size * unit * 0.55 + jitterX;
      const fy = s.tipY * H + fl.offY * s.size * unit * 0.55 + jitterY;

      if (fl.tier === 0) {
        // Tier 0: Delicate faint whisper glint (small & soft)
        const r = 1.4 + norm * 1.4;
        const g = ctx.createRadialGradient(fx, fy, 0.1, fx, fy, r * 2.2);
        g.addColorStop(0, `rgba(255,246,220,${clamp(dyn * 0.42, 0, 1)})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, fy, r * 2.2, 0, TAU);
        ctx.fill();
      } else if (fl.tier === 1) {
        // Tier 1: Tiny razor-sharp pure diamond-white pinpoint
        const r = 1.0 + norm * 1.5;
        ctx.fillStyle = `rgba(255,255,255,${clamp(dyn * 1.05, 0, 1)})`;
        ctx.beginPath();
        ctx.arc(fx, fy, r, 0, TAU);
        ctx.fill();
        const g = ctx.createRadialGradient(fx, fy, 0.2, fx, fy, r * 3.8);
        g.addColorStop(0, `rgba(255,254,248,${clamp(dyn * 0.85, 0, 1)})`);
        g.addColorStop(0.45, `rgba(210,238,255,${clamp(dyn * 0.35, 0, 1)})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, fy, r * 3.8, 0, TAU);
        ctx.fill();
      } else if (fl.tier === 2) {
        // Tier 2: Vivid flickering tangerine-gold / amber orb
        const r = 2.2 + norm * 3.2;
        const g = ctx.createRadialGradient(fx, fy, 0.2, fx, fy, r * 4.2);
        g.addColorStop(0, `rgba(255,252,238,${clamp(dyn * 1.1, 0, 1)})`);
        g.addColorStop(0.28, `rgba(255,194,76,${clamp(dyn * 0.88, 0, 1)})`);
        g.addColorStop(0.62, `rgba(255,112,24,${clamp(dyn * 0.42, 0, 1)})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, fy, r * 4.2, 0, TAU);
        ctx.fill();
      } else {
        // Tier 3: HUGE BLAZING PURE-WHITE & SOLAR-GOLD SUPERNOVA BURST with crisp 4-point star flare!
        const r = 4.2 + norm * 5.2;
        const haloR = r * 5.2;
        const g = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, haloR);
        g.addColorStop(0, `rgba(255,255,255,${clamp(dyn * 1.25, 0, 1)})`);
        g.addColorStop(0.22, `rgba(255,250,232,${clamp(dyn * 0.95, 0, 1)})`);
        g.addColorStop(0.50, fl.whiteBias > 0.5
          ? `rgba(186,232,255,${clamp(dyn * 0.48, 0, 1)})`
          : `rgba(255,186,68,${clamp(dyn * 0.52, 0, 1)})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, fy, haloR, 0, TAU);
        ctx.fill();

        // Crisp 4-point diamond star cross on supernova peak
        const ray = r * (3.4 + norm * 2.4);
        ctx.strokeStyle = `rgba(255,255,255,${clamp(dyn * 0.92, 0, 1)})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(fx - ray, fy); ctx.lineTo(fx + ray, fy);
        ctx.moveTo(fx, fy - ray); ctx.lineTo(fx, fy + ray);
        ctx.stroke();
        const diag = ray * 0.46;
        ctx.strokeStyle = `rgba(255,244,210,${clamp(dyn * 0.58, 0, 1)})`;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(fx - diag, fy - diag); ctx.lineTo(fx + diag, fy + diag);
        ctx.moveTo(fx + diag, fy - diag); ctx.lineTo(fx - diag, fy + diag);
        ctx.stroke();
      }
    }

    for (let i = 0; i < fireflies.length; i++) {
      const ff = fireflies[i];
      ff.x += (ff.speedX + Math.sin(t * 0.9 + ff.phase) * 0.012) * dt;
      ff.y += (ff.speedY + Math.cos(t * 1.1 + ff.phase) * 0.008) * dt;
      if (ff.y < 0.04) { ff.y = 0.98; ff.x = rnd(); }
      if (ff.x < -0.02) ff.x = 1.02;
      if (ff.x > 1.02) ff.x = -0.02;
      const pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * ff.pulseFreq + ff.phase), 2.2);
      const fx = ff.x * W;
      const fy = ff.y * H;
      const rad = ff.r * (0.7 + 0.6 * pulse);
      const g = ctx.createRadialGradient(fx, fy, 0.2, fx, fy, rad * 3.4);
      g.addColorStop(0, `rgba(255, 250, 228, ${0.95 * pulse * intensity})`);
      g.addColorStop(0.35, ff.warm
        ? `rgba(255, 178, 62, ${0.65 * pulse * intensity})`
        : `rgba(116, 224, 255, ${0.58 * pulse * intensity})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx, fy, rad * 3.4, 0, TAU);
      ctx.fill();
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.age += dt;
      if (sp.age >= sp.life) { sparks.splice(i, 1); continue; }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      const u = sp.age / sp.life;
      const al = (1 - u) * 0.92 * intensity;
      const sx = sp.x * W;
      const sy = sp.y * H;
      const r = sp.r * (1 - u * 0.45);
      const g = ctx.createRadialGradient(sx, sy, 0.1, sx, sy, r * 2.8);
      g.addColorStop(0, `rgba(255,252,238,${al})`);
      g.addColorStop(0.42, `rgba(${sp.col},${al * 0.72})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 2.8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  return {
    loadAssets,
    setPointer,
    render,
  };
}
