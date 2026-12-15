// living-garden.js
// Museum-grade Quantum Spirit x Dutch Master Composed Fluorescent Bouquets for Yantra Nalicht.
// - True sculpted, tightly gathered floral BOUQUETS radiating from deliberate stem tie-points
//   with generous pitch-black negative space (zero chaotic wildgrowth hedge).
// - Smaller, intricately detailed miniature flowers with silhouette-locked fluorescent petal-vein
//   transformations (electric UV cobalt, cyan, neon magenta-orchid, phosphor emerald, solar gold).
// - 7 genuinely distinct bouquet architectures that smoothly morph into each other on click
//   or over time, accompanied by delicate Sidera Pluere starlight rain and glowing pollen sparks.

import { HERO_BLOOM_DEFS, getHeroBloomSprites, getHeroBloomReadyCount, loadHeroBlooms } from './blooms-cache.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOutCubic = (x) => {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash01(n) {
  let h = Math.imul(n | 0, 374761393);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const MORPH_WHEEL = HERO_BLOOM_DEFS.map((d) => ({
  idx: d.id,
  isSpire: d.isSpire,
  isFern: d.isFern,
  sizeMul: d.sizeMul,
}));

// Total sculpted stems tightly nested inside each composed bouquet (zero sparse bare-stick gaps!)
const TOTAL_STEMS = 54;

// Helper to sculpt a tightly gathered, sumptuous Dutch Master x Quantum Spirit bouquet around (nx, ny)
function buildClusterSlots(count, {
  nx, ny,
  spreadAng = 0.95,
  tilt = 0,
  minR = 0.04,
  maxR = 0.21,
  aspectX = 0.78,
  sizeBase = 0.068,
  seed = 1,
}) {
  const rnd = mulberry32(seed);
  const slots = [];
  for (let i = 0; i < count; i++) {
    const frac = count > 1 ? i / (count - 1) : 0.5;
    // 3 tightly overlapping concentric tiers inside the bouquet:
    // tier 0 (graceful spires & crown), tier 1 (dense overlapping jewel heart), tier 2 (nested front collar)
    const tier = i < Math.round(count * 0.28) ? 0
      : i < Math.round(count * 0.68) ? 1 : 2;

    const uFan = ((i * 0.61803398875) % 1) * 2 - 1;
    const angSpan = tier === 0 ? spreadAng * 0.74 : (tier === 1 ? spreadAng * 0.94 : spreadAng * 1.05);
    const ang = tilt + uFan * angSpan + (rnd() - 0.5) * 0.07;

    const rTier = tier === 0
      ? lerp(maxR * 0.72, maxR, 0.30 + 0.70 * (1 - Math.abs(uFan)))
      : tier === 1
        ? lerp(minR + (maxR - minR) * 0.28, maxR * 0.74, rnd())
        : lerp(minR * 0.65, minR + (maxR - minR) * 0.38, rnd());

    // Compact dome silhouette so blooms nestle lovingly against one another without bare sticks
    const domeFactor = 0.76 + 0.28 * Math.cos(uFan * Math.PI * 0.5);
    const r = rTier * domeFactor;
    const tipX = clamp(nx + Math.sin(ang) * r * aspectX, 0.04, 0.96);
    const tipY = clamp(ny - Math.cos(ang) * r, 0.12, 0.96);

    const size = sizeBase * (tier === 0 ? 0.92 : tier === 1 ? 1.06 : 0.86) * (0.86 + rnd() * 0.28);
    slots.push({
      nx, ny,
      tipX, tipY,
      ang,
      tier,
      size,
      isSpireSlot: tier === 0 && Math.abs(uFan) < 0.65,
      isCollarFern: tier === 2 && Math.abs(uFan) > 0.72,
      flip: uFan < 0 ? -1 : 1,
      frac,
    });
  }
  return slots;
}

// 7 GENUINELY DISTINCT SCULPTED BOUQUET ARCHITECTURES + FLUORESCENT PALETTES!
const BOUQUET_DURATION = 16.0;
const BOUQUET_DESIGNS = [
  {
    name: 'Media Nocte · Twin Baroque Altar Bouquets',
    forms: [1, 13, 6, 3, 2, 0, 7, 12],
    spires: [1, 9, 7, 12, 13],
    vars: [1, 2, 1, 3, 0],
    stemCol: '20, 62, 76',
    veinCol: '0, 240, 255',
    sparkCol: '#6cf4ff',
    buildSlots: () => [
      ...buildClusterSlots(27, { nx: 0.16, ny: 0.955, spreadAng: 0.86, tilt: 0.14, minR: 0.045, maxR: 0.225, aspectX: 0.74, sizeBase: 0.068, seed: 101 }),
      ...buildClusterSlots(27, { nx: 0.84, ny: 0.955, spreadAng: 0.86, tilt: -0.14, minR: 0.045, maxR: 0.225, aspectX: 0.74, sizeBase: 0.068, seed: 102 }),
    ],
    collars: [{ nx: 0.16, ny: 0.965, tilt: 0.14, scale: 1.08 }, { nx: 0.84, ny: 0.965, tilt: -0.14, scale: 1.08 }],
  },
  {
    name: 'Sidera Pluere · Classical Oval Bouquet',
    forms: [12, 7, 4, 1, 13, 10, 3, 5],
    spires: [1, 7, 12, 9, 13],
    vars: [1, 3, 1, 4, 0],
    stemCol: '18, 68, 66',
    veinCol: '110, 255, 224',
    sparkCol: '#8cffea',
    buildSlots: () => buildClusterSlots(TOTAL_STEMS, {
      nx: 0.50, ny: 0.945, spreadAng: 1.04, tilt: 0, minR: 0.055, maxR: 0.275, aspectX: 0.82, sizeBase: 0.072, seed: 201,
    }),
    collars: [{ nx: 0.50, ny: 0.960, tilt: 0, scale: 1.28 }],
  },
  {
    name: 'Nox Fluorescens · Ikebana Crescent Bouquet',
    forms: [14, 11, 5, 9, 6, 13, 2, 4],
    spires: [9, 13, 1, 7, 12],
    vars: [2, 1, 2, 4, 0],
    stemCol: '62, 26, 72',
    veinCol: '255, 76, 204',
    sparkCol: '#ff7be0',
    buildSlots: () => [
      ...buildClusterSlots(36, { nx: 0.22, ny: 0.945, spreadAng: 0.78, tilt: 0.30, minR: 0.05, maxR: 0.285, aspectX: 0.84, sizeBase: 0.070, seed: 301 }),
      ...buildClusterSlots(18, { nx: 0.82, ny: 0.955, spreadAng: 0.82, tilt: -0.20, minR: 0.04, maxR: 0.175, aspectX: 0.76, sizeBase: 0.060, seed: 302 }),
    ],
    collars: [{ nx: 0.22, ny: 0.958, tilt: 0.30, scale: 1.22 }, { nx: 0.82, ny: 0.965, tilt: -0.20, scale: 0.88 }],
  },
  {
    name: 'Flores Turris · Cathedral Spire Trio',
    forms: [1, 9, 13, 7, 12, 6, 3, 14],
    spires: [1, 9, 7, 12, 13],
    vars: [1, 2, 3, 1, 0],
    stemCol: '20, 52, 82',
    veinCol: '96, 188, 255',
    sparkCol: '#82d4ff',
    buildSlots: () => [
      ...buildClusterSlots(18, { nx: 0.15, ny: 0.955, spreadAng: 0.56, tilt: 0.08, minR: 0.045, maxR: 0.26, aspectX: 0.60, sizeBase: 0.064, seed: 401 }),
      ...buildClusterSlots(18, { nx: 0.50, ny: 0.955, spreadAng: 0.54, tilt: 0.00, minR: 0.04, maxR: 0.21, aspectX: 0.62, sizeBase: 0.060, seed: 402 }),
      ...buildClusterSlots(18, { nx: 0.85, ny: 0.955, spreadAng: 0.56, tilt: -0.08, minR: 0.045, maxR: 0.26, aspectX: 0.60, sizeBase: 0.064, seed: 403 }),
    ],
    collars: [
      { nx: 0.15, ny: 0.965, tilt: 0.08, scale: 0.92 },
      { nx: 0.50, ny: 0.965, tilt: 0, scale: 0.88 },
      { nx: 0.85, ny: 0.965, tilt: -0.08, scale: 0.92 },
    ],
  },
  {
    name: 'Biolumina Viridis · Emerald & Orchid Dome',
    forms: [13, 12, 7, 4, 1, 8, 10, 14],
    spires: [13, 12, 7, 1, 9],
    vars: [3, 1, 3, 4, 0],
    stemCol: '14, 72, 54',
    veinCol: '74, 255, 168',
    sparkCol: '#6affbe',
    buildSlots: () => [
      ...buildClusterSlots(32, { nx: 0.50, ny: 0.955, spreadAng: 1.22, tilt: 0, minR: 0.045, maxR: 0.205, aspectX: 0.98, sizeBase: 0.066, seed: 501 }),
      ...buildClusterSlots(11, { nx: 0.14, ny: 0.960, spreadAng: 0.82, tilt: 0.16, minR: 0.038, maxR: 0.15, aspectX: 0.74, sizeBase: 0.056, seed: 502 }),
      ...buildClusterSlots(11, { nx: 0.86, ny: 0.960, spreadAng: 0.82, tilt: -0.16, minR: 0.038, maxR: 0.15, aspectX: 0.74, sizeBase: 0.056, seed: 503 }),
    ],
    collars: [
      { nx: 0.50, ny: 0.968, tilt: 0, scale: 1.20 },
      { nx: 0.14, ny: 0.968, tilt: 0.16, scale: 0.80 },
      { nx: 0.86, ny: 0.968, tilt: -0.16, scale: 0.80 },
    ],
  },
  {
    name: 'Ignis Noctis · Sacred Lotus & Coral Offering',
    forms: [14, 0, 5, 2, 8, 11, 10, 4],
    spires: [1, 8, 12, 13, 9],
    vars: [4, 2, 4, 0, 1],
    stemCol: '68, 34, 28',
    veinCol: '255, 186, 72',
    sparkCol: '#ffd06a',
    buildSlots: () => [
      ...buildClusterSlots(27, { nx: 0.20, ny: 0.955, spreadAng: 0.96, tilt: 0.12, minR: 0.045, maxR: 0.215, aspectX: 0.82, sizeBase: 0.068, seed: 601 }),
      ...buildClusterSlots(27, { nx: 0.80, ny: 0.955, spreadAng: 0.96, tilt: -0.12, minR: 0.045, maxR: 0.215, aspectX: 0.82, sizeBase: 0.068, seed: 602 }),
    ],
    collars: [{ nx: 0.20, ny: 0.965, tilt: 0.12, scale: 1.08 }, { nx: 0.80, ny: 0.965, tilt: -0.12, scale: 1.08 }],
  },
  {
    name: 'Seminibus Volantes · Starburst Nocturne Bouquet',
    forms: [7, 12, 13, 10, 4, 6, 3, 14],
    spires: [7, 12, 1, 9, 13],
    vars: [1, 3, 2, 4, 0],
    stemCol: '26, 58, 76',
    veinCol: '148, 244, 255',
    sparkCol: '#b6f6ff',
    buildSlots: () => buildClusterSlots(TOTAL_STEMS, {
      nx: 0.50, ny: 0.945, spreadAng: 1.26, tilt: 0, minR: 0.05, maxR: 0.255, aspectX: 0.94, sizeBase: 0.068, seed: 701,
    }),
    collars: [{ nx: 0.50, ny: 0.960, tilt: 0, scale: 1.26 }],
  },
];

// Precompute sculpted slot layouts for all 7 bouquet designs once
const DESIGN_SLOTS = BOUQUET_DESIGNS.map((d) => d.buildSlots());

function createSparkStamp(coreRgb, midRgb, outerRgb, r = 28) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = r * 2;
  c.height = r * 2;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(r, r, 0.5, r, r, r);
  g.addColorStop(0.0, `rgba(${coreRgb}, 1)`);
  g.addColorStop(0.28, `rgba(${midRgb}, 0.72)`);
  g.addColorStop(0.62, `rgba(${outerRgb}, 0.22)`);
  g.addColorStop(1.0, `rgba(${outerRgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(r, r, r, 0, TAU);
  ctx.fill();
  return c;
}

export function createLivingGarden(canvas) {
  const ctx = canvas ? canvas.getContext('2d') : null;
  const heroBlooms = getHeroBloomSprites();
  let loadingStarted = false;
  let w = 1, h = 1, dpr = 1;
  let activeWasVisible = false;
  let activeBouquetIdx = 0;
  let bouquetOffset = 0;
  let clickWave = {
    active: false,
    fromIdx: 0,
    toIdx: 0,
    originX: 0.5,
    originY: 0.85,
    progress: 1,
    dur: 1.25,
  };

  let sparkStamps = null;
  function ensureStamps() {
    if (sparkStamps || typeof document === 'undefined') return;
    sparkStamps = {
      cyan:    createSparkStamp('240,255,255', '66,242,255', '28,128,255', 24),
      magenta: createSparkStamp('255,244,255', '255,86,214', '186,28,162', 24),
      emerald: createSparkStamp('244,255,248', '88,255,192', '24,188,128', 24),
      gold:    createSparkStamp('255,254,236', '255,214,104', '224,126,38', 24),
    };
  }

  const pointer = { x: -2, y: -2, vx: 0, vy: 0, active: false };
  const rnd = mulberry32(20261215);

  // Per-stem subtle living choreography state (poised, composed breathing, zero erratic jumping)
  const stems = Array.from({ length: TOTAL_STEMS }, (_, i) => ({
    idx: i,
    seed: 137 + i * 43,
    phaseA: rnd() * TAU,
    phaseB: rnd() * TAU,
    swayFreq: 0.52 + rnd() * 0.42,
    morphDur: 3.4 + rnd() * 2.6,
    morphOffset: rnd() * 36.0,
    fluorFreq: 0.72 + rnd() * 0.65,
    fluorPhase: rnd() * TAU,
    bend: 0,
    bendVel: 0,
    liveTipX: 0.5,
    liveTipY: 0.85,
  }));

  // Delicate Quantum Spirit "Sidera Pluere" falling starlight rain threads
  const starThreads = Array.from({ length: 84 }, (_, i) => ({
    x: rnd(),
    y: rnd(),
    len: 0.07 + rnd() * 0.16,
    alpha: 0.10 + rnd() * 0.18,
    fallSpeed: 0.045 + rnd() * 0.085,
    twinkleFreq: 1.4 + rnd() * 2.6,
    phase: rnd() * TAU,
    warm: i % 3 === 0,
  }));

  // Floating luminous pollen sparks spawned on click transformation waves
  const sparks = [];
  function spawnSpark(x, y, vx, vy, tone, r, life) {
    if (sparks.length >= 90) sparks.shift();
    sparks.push({ x, y, vx, vy, tone, r, age: 0, life });
  }

  function loadAssets() {
    if (loadingStarted || typeof Image === 'undefined') return;
    loadingStarted = true;
    ensureStamps();
    loadHeroBlooms();
  }

  function resize(cssW, cssH) {
    if (!canvas) return;
    const nw = Math.max(1, Math.round(cssW || window.innerWidth || 1));
    const nh = Math.max(1, Math.round(cssH || window.innerHeight || 1));
    const ndpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pw = Math.round(nw * ndpr);
    const ph = Math.round(nh * ndpr);
    if (canvas.width !== pw || canvas.height !== ph || w !== nw || h !== nh) {
      w = nw;
      h = nh;
      dpr = ndpr;
      canvas.width = pw;
      canvas.height = ph;
    }
  }

  function setPointer(nx, ny, active) {
    if (active) {
      pointer.vx = pointer.active ? clamp((nx - pointer.x) * 45, -1.6, 1.6) : 0;
      pointer.vy = pointer.active ? clamp((ny - pointer.y) * 45, -1.6, 1.6) : 0;
      pointer.x = nx;
      pointer.y = ny;
      pointer.active = true;
    } else {
      pointer.active = false;
      pointer.vx *= 0.6;
      pointer.vy *= 0.6;
    }
  }

  function isPointNearFlowers(nx, ny) {
    if (ny > 0.60) return true;
    for (let i = 0; i < stems.length; i++) {
      if (Math.hypot(stems[i].liveTipX - nx, stems[i].liveTipY - ny) < 0.085) return true;
    }
    return false;
  }

  function transformBouquet(nx = 0.5, ny = 0.85, { force = false } = {}) {
    if (!force && !isPointNearFlowers(nx, ny)) {
      return { changed: false, name: BOUQUET_DESIGNS[activeBouquetIdx % BOUQUET_DESIGNS.length].name };
    }
    const fromIdx = activeBouquetIdx % BOUQUET_DESIGNS.length;
    bouquetOffset = (bouquetOffset + 1) % BOUQUET_DESIGNS.length;
    const toIdx = (fromIdx + 1) % BOUQUET_DESIGNS.length;
    activeBouquetIdx = toIdx;
    clickWave = {
      active: true,
      fromIdx,
      toIdx,
      originX: clamp(nx, 0.05, 0.95),
      originY: clamp(ny, 0.20, 0.96),
      progress: 0,
      dur: 1.25,
    };

    const tones = ['cyan', 'magenta', 'emerald', 'gold'];
    for (let k = 0; k < 28; k++) {
      const ang = (k / 28) * TAU + (rnd() - 0.5) * 0.2;
      const spd = 0.03 + rnd() * 0.075;
      spawnSpark(
        clickWave.originX + (rnd() - 0.5) * 0.05,
        clickWave.originY + (rnd() - 0.5) * 0.04,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd - 0.025,
        tones[k % tones.length],
        4.2 + rnd() * 5.2,
        1.1 + rnd() * 0.9,
      );
    }
    for (let i = 0; i < stems.length; i++) {
      const dx = stems[i].liveTipX - clickWave.originX;
      stems[i].bendVel += (dx >= 0 ? 1 : -1) * (0.28 + rnd() * 0.22);
    }
    return {
      changed: true,
      index: toIdx,
      total: BOUQUET_DESIGNS.length,
      name: BOUQUET_DESIGNS[toIdx].name,
    };
  }

  function getActiveBouquetName() {
    return BOUQUET_DESIGNS[activeBouquetIdx % BOUQUET_DESIGNS.length].name;
  }

  function pickSprite(idx) {
    if (heroBlooms[idx]) return heroBlooms[idx];
    if (getHeroBloomReadyCount() === 0) return null;
    for (let k = 0; k < heroBlooms.length; k++) {
      const sp = heroBlooms[(idx + k) % heroBlooms.length];
      if (sp) return sp;
    }
    return null;
  }

  function drawBloomSprite(sp, varIdx, scale, flipX, rot, alpha, isSpire, isFern, useGlow) {
    if (!sp || alpha <= 0.015) return;
    const pool = (useGlow && sp.glowVariants) ? sp.glowVariants : sp.variants;
    const img = (pool && pool[varIdx % pool.length]) || sp.canvas;
    const ax = isFern ? -sp.cx * 0.85 : -sp.cx;
    const ay = isSpire ? -sp.h * 0.84 : (isFern ? -sp.h * 0.86 : -sp.cy);
    ctx.save();
    if (useGlow) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.rotate(rot);
    ctx.scale(flipX * scale, scale);
    ctx.drawImage(img, ax, ay);
    ctx.restore();
  }

  // Draw the underlying Quantum Wave Function |psi(r, theta, t)|^2 shimmering beneath each bouquet
  function drawQuantumWaveField(design, t, W, H, unit, intensity, alphaMul) {
    if (!design.collars || alphaMul <= 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let c = 0; c < design.collars.length; c++) {
      const col = design.collars[c];
      const cx = col.nx * W;
      const cy = col.ny * H - unit * 0.075 * col.scale;
      const maxR = unit * 0.25 * col.scale;

      // 6 interfering probability-density contour rings (standing quantum wave beneath the bouquet)
      for (let ring = 0; ring < 6; ring++) {
        const phase = ((ring / 6) + (t * 0.14)) % 1.0;
        const r = maxR * (0.18 + phase * 0.96);
        const env = Math.sin(phase * Math.PI);
        const a = env * (0.16 + 0.12 * Math.sin(t * 2.1 + ring * 1.3 + c)) * intensity * alphaMul;
        if (a <= 0.012) continue;

        ctx.strokeStyle = ring % 2 === 0
          ? `rgba(${design.veinCol}, ${a.toFixed(3)})`
          : `rgba(255, 130, 224, ${(a * 0.78).toFixed(3)})`;
        ctx.lineWidth = ring % 2 === 0 ? 0.95 : 0.72;
        ctx.beginPath();
        const segs = 40;
        const mHarm = 5 + (ring % 3) * 2;
        for (let k = 0; k <= segs; k++) {
          const th = (k / segs) * TAU;
          const psi = 1.0 + 0.12 * Math.sin(mHarm * th - t * (1.4 + ring * 0.25) + c)
                          + 0.06 * Math.cos((mHarm + 2) * th + t * 1.9);
          const rx = cx + Math.cos(th) * r * psi * 1.04;
          const ry = cy + Math.sin(th) * r * psi * 0.78;
          if (k === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Draw a single flower as its Quantum Wave Function: 5 simultaneous superposed states
  // of the EXACT SAME flower species (bud -> emerging -> soul core -> radiant bloom -> light echo)
  function drawQuantumSuperpositionBloom(sp, baseVar, scale, flipX, rot, alpha, isSpire, isFern, t, phase, fluorAmt, clickPulse) {
    if (!sp || alpha <= 0.015) return;
    // 5 eigenstate offsets: past/bud (-2), opening (-1), present soul core (0), bloom (+1), transcendent (+2)
    const states = [
      { n: -2, sc: 0.73, dRot: -0.19, dPos: -1.00, vOff: 1, baseA: 0.34, glow: true },
      { n: -1, sc: 0.87, dRot: -0.09, dPos: -0.48, vOff: 3, baseA: 0.48, glow: true },
      { n:  2, sc: 1.24, dRot:  0.19, dPos:  1.05, vOff: 4, baseA: 0.26, glow: true },
      { n:  1, sc: 1.11, dRot:  0.09, dPos:  0.50, vOff: 2, baseA: 0.44, glow: true },
      { n:  0, sc: 1.00, dRot:  0.00, dPos:  0.00, vOff: 0, baseA: 0.94, glow: false },
    ];
    const dispMag = (3.4 + 3.2 * fluorAmt + 5.5 * clickPulse) * (isFern ? 0.55 : 1.0);
    const waveAng = rot + Math.sin(t * 0.85 + phase) * 0.55;
    const ux = Math.cos(waveAng);
    const uy = Math.sin(waveAng);

    for (let k = 0; k < states.length; k++) {
      const st = states[k];
      // Constructive / destructive quantum phase probability |c_n(t)|^2
      const prob = st.n === 0
        ? (0.86 + 0.14 * Math.sin(t * 1.8 + phase))
        : (0.42 + 0.58 * Math.pow(Math.cos(t * (0.95 + Math.abs(st.n) * 0.28) + phase + st.n * 0.92), 2));
      const stAlpha = alpha * st.baseA * prob * (st.glow ? (0.62 + 0.58 * fluorAmt) : 1.0);
      if (stAlpha <= 0.02) continue;

      const ox = ux * st.dPos * dispMag * flipX;
      const oy = uy * st.dPos * dispMag * 0.65 - st.n * 1.4;
      const stRot = rot + st.dRot * (0.85 + 0.35 * Math.sin(t * 1.1 + phase + st.n)) * flipX;
      const stScale = scale * (st.sc + 0.04 * Math.sin(t * 1.4 + phase + st.n));
      const vIdx = st.n === 0 ? baseVar : ((baseVar + st.vOff) % 5 || st.vOff);

      ctx.save();
      ctx.translate(ox, oy);
      drawBloomSprite(sp, vIdx, stScale, flipX, stRot, stAlpha, isSpire, isFern, st.glow);
      if (st.n === 0 && fluorAmt > 0.22) {
        // Luminous quantum heart resonance right inside the core eigenstate
        drawBloomSprite(sp, baseVar === 0 ? 1 : baseVar, stScale * 1.02, flipX, stRot, alpha * fluorAmt * 0.44, isSpire, isFern, true);
      }
      ctx.restore();
    }
  }

  function drawBouquetCollarFerns(design, t, W, H, unit, intensity, alphaMul) {
    const fern = heroBlooms[15];
    if (!fern || !design.collars) return;
    for (let c = 0; c < design.collars.length; c++) {
      const col = design.collars[c];
      const cx = col.nx * W;
      const cy = col.ny * H;
      const fronds = 5;
      for (let f = 0; f < fronds; f++) {
        const u = (f / (fronds - 1)) * 2 - 1; // -1 .. +1 neat collar fan
        const ang = col.tilt + u * 1.18 + Math.sin(t * 0.65 + f * 1.4 + c) * 0.04;
        const drawH = unit * 0.115 * col.scale * (0.86 + 0.16 * (1 - Math.abs(u) * 0.3));
        const sc = drawH / Math.max(fern.cellMax, 1);
        const varIdx = design.vars[(f + c) % design.vars.length];
        ctx.save();
        ctx.translate(cx, cy);
        drawBloomSprite(fern, varIdx, sc, u < 0 ? -1 : 1, ang, 0.78 * intensity * alphaMul, false, true, false);
        drawBloomSprite(fern, varIdx === 0 ? 3 : varIdx, sc * 1.01, u < 0 ? -1 : 1, ang, 0.24 * intensity * alphaMul, false, true, true);
        ctx.restore();
      }
    }
  }

  function render(t, dtRaw, intensity, cssW, cssH) {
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
    ensureStamps();
    resize(cssW, cssH);

    const dt = clamp(dtRaw || 0.016, 0.001, 0.05);
    const W = w;
    const H = h;
    const unit = Math.min(W, H);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // -----------------------------------------------------------------------
    // 1. BOUQUET ARCHITECTURE SELECTION & SMOOTH MORPH STATE
    // -----------------------------------------------------------------------
    const bClock = Math.max(0, t) / BOUQUET_DURATION;
    const bCurr = (Math.floor(bClock) + bouquetOffset) % BOUQUET_DESIGNS.length;
    const bNext = (bCurr + 1) % BOUQUET_DESIGNS.length;
    const bFrac = bClock - Math.floor(bClock);
    activeBouquetIdx = bCurr;

    let archFromIdx = bCurr;
    let archToIdx = bCurr;
    let archT = 0;

    if (clickWave.active) {
      clickWave.progress += dt / clickWave.dur;
      if (clickWave.progress >= 1.0) {
        clickWave.active = false;
        clickWave.progress = 1.0;
      }
      archFromIdx = clickWave.fromIdx;
      archToIdx = clickWave.toIdx;
      archT = easeInOutCubic(clickWave.progress);
    } else if (bFrac > 0.78) {
      archFromIdx = bCurr;
      archToIdx = bNext;
      archT = easeInOutCubic((bFrac - 0.78) / 0.22);
    }

    const designA = BOUQUET_DESIGNS[archFromIdx];
    const designB = BOUQUET_DESIGNS[archToIdx];
    const slotsA = DESIGN_SLOTS[archFromIdx];
    const slotsB = DESIGN_SLOTS[archToIdx];

    // -----------------------------------------------------------------------
    // 2. SIDERA PLUERE STARLIGHT RAIN (DELICATE BACKGROUND THREADS)
    // -----------------------------------------------------------------------
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rainSlant = -0.09;
    for (let i = 0; i < starThreads.length; i++) {
      const st = starThreads[i];
      const yFrac = (st.y + t * st.fallSpeed) % 1.2 - 0.1;
      const xFrac = ((st.x + yFrac * rainSlant) % 1 + 1) % 1;
      const sh = 0.42 + 0.58 * Math.sin(t * st.twinkleFreq + st.phase);
      const a = st.alpha * sh * Math.sin(clamp(yFrac, 0, 1) * Math.PI) * intensity;
      if (a <= 0.015) continue;
      const x0 = xFrac * W;
      const y0 = yFrac * H;
      const lenPx = st.len * H;
      const x1 = x0 + lenPx * rainSlant;
      const y1 = y0 + lenPx;
      ctx.strokeStyle = st.warm
        ? `rgba(255, 224, 152, ${(a * 0.85).toFixed(3)})`
        : `rgba(132, 224, 255, ${(a * 0.85).toFixed(3)})`;
      ctx.lineWidth = st.warm ? 0.78 : 0.65;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();

    if (getHeroBloomReadyCount() < 1) return;

    // -----------------------------------------------------------------------
    // 3. QUANTUM WAVE FUNCTION FIELD & TUCKED FERN COLLARS BENEATH EACH BOUQUET
    // -----------------------------------------------------------------------
    if (archT < 0.98) {
      drawQuantumWaveField(designA, t, W, H, unit, intensity, 1 - archT);
      drawBouquetCollarFerns(designA, t, W, H, unit, intensity, 1 - archT);
    }
    if (archT > 0.02) {
      drawQuantumWaveField(designB, t, W, H, unit, intensity, archT);
      drawBouquetCollarFerns(designB, t, W, H, unit, intensity, archT);
    }

    // -----------------------------------------------------------------------
    // 4. SCULPTED 3-TIER FLUORESCENT BOUQUET STEMS & FLOWERS
    // -----------------------------------------------------------------------
    const clickPulse = clickWave.active ? Math.sin(clickWave.progress * Math.PI) : 0;

    // Sort draw order by tier: 0 (back crown spires) -> 1 (mid heart) -> 2 (front collar)
    for (let passTier = 0; passTier < 3; passTier++) {
      for (let i = 0; i < TOTAL_STEMS; i++) {
        const s = stems[i];
        const slA = slotsA[i];
        const slB = slotsB[i];
        const tier = archT < 0.5 ? slA.tier : slB.tier;
        if (tier !== passTier) continue;

        // Smooth radial wave stagger when clicking to transform bouquets
        let localMorph = archT;
        if (clickWave.active) {
          const dist = Math.hypot(slA.tipX - clickWave.originX, slA.tipY - clickWave.originY);
          localMorph = easeInOutCubic(clamp(clickWave.progress * 1.42 - dist * 0.52, 0, 1));
        }

        // Gentle spring reaction to pointer hover
        if (pointer.active) {
          const dP = Math.hypot(s.liveTipX - pointer.x, s.liveTipY - pointer.y);
          if (dP < 0.13) {
            const push = (1 - dP / 0.13) * (s.liveTipX >= pointer.x ? 1 : -1) * 0.24;
            s.bendVel += push * 8.0 * dt;
          }
        }
        s.bendVel += (-s.bend * 12.0 - s.bendVel * 4.2) * dt;
        s.bend = clamp(s.bend + s.bendVel * dt, -0.35, 0.35);

        const sway = Math.sin(t * s.swayFreq + s.phaseA) * 0.042 + s.bend;
        const nx = lerp(slA.nx, slB.nx, localMorph);
        const ny = lerp(slA.ny, slB.ny, localMorph);
        const tipX = clamp(lerp(slA.tipX, slB.tipX, localMorph) + Math.sin(sway) * 0.018, 0.02, 0.98);
        const tipY = clamp(lerp(slA.tipY, slB.tipY, localMorph) + Math.abs(sway) * 0.008, 0.05, 0.97);
        s.liveTipX = tipX;
        s.liveTipY = tipY;

        const ang = lerp(slA.ang, slB.ang, localMorph) + sway;
        const sizePx = lerp(slA.size, slB.size, localMorph) * unit;
        const flipX = localMorph < 0.5 ? slA.flip : slB.flip;
        const tierAlpha = (passTier === 0 ? 0.80 : passTier === 1 ? 0.94 : 1.0) * intensity;

        const x0 = nx * W;
        const y0 = ny * H;
        const x3 = tipX * W;
        const y3 = tipY * H;
        // Graceful outward baroque stem curve from the gathered bouquet neck
        const midX = lerp(x0, x3, 0.52) + Math.sin(ang) * unit * 0.028;
        const midY = lerp(y0, y3, 0.44);

        // Delicate curved stem + 2 superposed quantum lightwave echo stems!
        const activeDesign = localMorph < 0.5 ? designA : designB;
        const fluorWave = 0.5 + 0.5 * Math.sin(t * s.fluorFreq + s.fluorPhase - i * 0.25);
        ctx.save();
        ctx.strokeStyle = `rgba(${activeDesign.stemCol}, ${(tierAlpha * 0.80).toFixed(3)})`;
        ctx.lineWidth = passTier === 2 ? 1.25 : 0.95;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(midX, midY, x3, y3);
        ctx.stroke();

        // Twin superposed quantum harmonic stem lightwaves (past/future phase echoes)
        const veinAlpha = clamp((0.18 + 0.34 * fluorWave + 0.42 * clickPulse) * tierAlpha, 0, 0.72);
        const phaseShift = Math.sin(t * 2.2 + s.phaseA) * 5.5;
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(${activeDesign.veinCol}, ${veinAlpha.toFixed(3)})`;
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(midX + phaseShift, midY - 2, x3 + phaseShift * 0.55, y3);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 118, 224, ${(veinAlpha * 0.62).toFixed(3)})`;
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(midX - phaseShift, midY + 2, x3 - phaseShift * 0.55, y3);
        ctx.stroke();
        ctx.restore();

        // Pick species & fluorescent color states for continuous metamorphosis
        const cyc = (t + s.morphOffset) / s.morphDur;
        const tick = Math.floor(cyc);
        const u = cyc - tick;
        const blend = smoothstep(0.16, 0.86, clickWave.active ? localMorph : u);
        const morphEnergy = Math.sin(blend * Math.PI);

        const poolA = slA.isCollarFern ? [15] : (slA.isSpireSlot ? designA.spires : designA.forms);
        const poolB = slB.isCollarFern ? [15] : (slB.isSpireSlot ? designB.spires : designB.forms);
        const fIdxA = poolA[Math.floor(hash01(tick * 29 + s.seed) * poolA.length)];
        let fIdxB = poolB[Math.floor(hash01((tick + 1) * 29 + s.seed) * poolB.length)];
        if (fIdxB === fIdxA && poolB.length > 1) fIdxB = poolB[(tick + i + 1) % poolB.length];

        const formA = MORPH_WHEEL[fIdxA];
        const formB = MORPH_WHEEL[fIdxB];
        const spA = pickSprite(formA.idx);
        const spB = pickSprite(formB.idx);
        const varA = designA.vars[(tick + i) % designA.vars.length];
        const varB = designB.vars[(tick + 1 + i) % designB.vars.length];

        // Quantum wave-function superposition amplitude!
        const fluorAmt = clamp(0.34 + fluorWave * 0.36 + morphEnergy * 0.44 + clickPulse * 0.55, 0.24, 0.98);

        ctx.save();
        ctx.translate(x3, y3);
        if (spA && blend < 0.95) {
          const scA = (sizePx * formA.sizeMul) / spA.cellMax;
          const aA = tierAlpha * (1 - blend * 0.94);
          const rotA = ang * 0.60 + blend * 0.08 * flipX;
          drawQuantumSuperpositionBloom(spA, varA, scA, flipX, rotA, aA, formA.isSpire, formA.isFern, t, s.phaseA, fluorAmt, clickPulse);
        }
        if (spB && blend > 0.05) {
          const scB = (sizePx * formB.sizeMul * lerp(0.84, 1.03, blend)) / spB.cellMax;
          const aB = tierAlpha * smoothstep(0.05, 0.84, blend);
          const rotB = ang * 0.60 - (1 - blend) * 0.08 * flipX;
          drawQuantumSuperpositionBloom(spB, varB, scB, flipX, rotB, aB, formB.isSpire, formB.isFern, t, s.phaseB, fluorAmt, clickPulse);
        }

        // Quantum-entangled superposed flickers & tripled chromatic sparkles (simultaneous states!)
        const flicker = Math.pow(0.5 + 0.5 * Math.sin(t * 3.8 + s.phaseB * 2.1 + i), 3.0);
        if (flicker > 0.45 || morphEnergy > 0.52 || clickPulse > 0.22) {
          const tw = clamp(flicker * 0.85 + morphEnergy * 0.45 + clickPulse * 0.75, 0, 1);
          const sr = 2.4 + 3.8 * tw;
          const ox = Math.sin(s.phaseB + t * 0.9) * sizePx * 0.26;
          const oy = -sizePx * 0.22;
          const sep = 4.5 + 4.0 * Math.sin(t * 2.6 + s.phaseA);
          ctx.globalCompositeOperation = 'lighter';

          // 3 superposed entangled sparkle eigenstates (cyan -1, white-gold 0, magenta +1)
          const echoes = [
            { dx: -sep, dy: -sep * 0.35, col: '#5af4ff', a: 0.62, s: 0.72 },
            { dx:  sep, dy:  sep * 0.35, col: '#ff6ae2', a: 0.58, s: 0.72 },
            { dx:  0,   dy:  0,          col: activeDesign.sparkCol, a: 0.96, s: 1.00 },
          ];
          for (let e = 0; e < echoes.length; e++) {
            const ec = echoes[e];
            const sx = ox + ec.dx;
            const sy = oy + ec.dy;
            const r = sr * ec.s;
            ctx.globalAlpha = clamp(tw * ec.a * tierAlpha, 0, 0.95);
            ctx.strokeStyle = ec.col;
            ctx.lineWidth = e === 2 ? 0.85 : 0.65;
            ctx.beginPath();
            ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy);
            ctx.moveTo(sx, sy - r * 1.28); ctx.lineTo(sx, sy + r * 1.28);
            ctx.stroke();
            ctx.fillStyle = e === 2 ? '#ffffff' : ec.col;
            ctx.beginPath();
            ctx.arc(sx, sy, e === 2 ? 1.15 : 0.85, 0, TAU);
            ctx.fill();
          }

          // Faint concentric quantum flicker wave ripple around peak sparkle
          if (tw > 0.68) {
            ctx.globalAlpha = clamp((tw - 0.60) * 0.75 * tierAlpha, 0, 0.38);
            ctx.strokeStyle = activeDesign.sparkCol;
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.arc(ox, oy, sr * 1.9, 0, TAU);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // 5. CLICK TRANSFORMATION POLLEN SPARKS
    // -----------------------------------------------------------------------
    if (sparks.length > 0 && sparkStamps) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.age += dt;
        if (sp.age >= sp.life) { sparks.splice(i, 1); continue; }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        const u = sp.age / sp.life;
        const al = (1 - u) * 0.88 * intensity;
        const r = sp.r * (1 - u * 0.35);
        const stamp = sparkStamps[sp.tone] || sparkStamps.cyan;
        ctx.globalAlpha = al;
        ctx.drawImage(stamp, sp.x * W - r, sp.y * H - r, r * 2, r * 2);
      }
      ctx.restore();
    }
  }

  return {
    loadAssets,
    setPointer,
    transformBouquet,
    getActiveBouquetName,
    render,
  };
}
