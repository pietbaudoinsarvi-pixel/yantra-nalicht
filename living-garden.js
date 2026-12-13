// living-garden.js
// Hyper-alive painterly 2.5D nocturnal botanical theatre for Yantra Nalicht Studio.
// Built for true "dynamisch en bloeiend" vitality:
// - 4 heterogeneous tempo zones: stately steady Anchor blooms, lively sprouting Bloomers
//   that visibly grow upward and unfold across 4 hand-painted fluorescent stages, and
//   rapid Wild-Morph vegetation patches (bottom-left, mid-right, flanks) that undergo
//   continuous whole-foliage metamorphosis (cobalt bluebell surges, opalescent peonies,
//   saffron tulips, electric-cyan anemones, emerald ferns, and erupting micro-daisy beds).
// - Every single stem stays rooted in velvet earth with 100% independent stochastic motion.
// - Pre-baked ember, bokeh, mist, glow, and wildflower stamps lock performance near 60 fps.

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (x) => {
  const t = clamp(x, 0, 1);
  const inv = 1 - t;
  return 1 - inv * inv * inv;
};
const easeOutBack = (x) => {
  const t = clamp(x, 0, 1);
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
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

// Extract clean transparent sprites from pitch-black (#000000) oil-painted sheets.
// Downscales extracted tight tiles to maxDim (default 156px) for blazing 60 fps Canvas2D
// blitting while preserving cellMax proportions so 4-stage buds unfold outward naturally.
function extractSpriteGrid(img, cols, rows, { bgThresh = 20, featherSpan = 30, calyxBiasY = 0.64, maxDim = 156 } = {}) {
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  const cw = Math.floor(nw / cols);
  const ch = Math.floor(nh / rows);
  const cellMax = Math.max(cw, ch);
  const downScale = cellMax > maxDim ? (maxDim / cellMax) : 1.0;
  const scaledCellMax = cellMax * downScale;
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
          const f = smoothstep(bgThresh * 0.45, bgThresh + featherSpan, peak);
          data[p + 3] = Math.round(f * 255);
        } else {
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

      const pad = 4;
      const bx = maxX > minX ? Math.max(0, minX - pad) : 0;
      const by = maxY > minY ? Math.max(0, minY - pad) : 0;
      const bw = maxX > minX ? Math.min(cw - bx, (maxX - minX + 1) + pad * 2) : cw;
      const bh = maxY > minY ? Math.min(ch - by, (maxY - minY + 1) + pad * 2) : ch;

      const outW = Math.max(8, Math.round(bw * downScale));
      const outH = Math.max(8, Math.round(bh * downScale));
      const tight = document.createElement('canvas');
      tight.width = outW;
      tight.height = outH;
      const tctx = tight.getContext('2d');
      tctx.imageSmoothingEnabled = true;
      tctx.imageSmoothingQuality = 'high';
      tctx.drawImage(c, bx, by, bw, bh, 0, 0, outW, outH);

      sprites.push({
        canvas: tight,
        w: outW,
        h: outH,
        cx: outW * 0.5,
        cy: outH * calyxBiasY,
        cellMax: scaledCellMax,
      });
    }
  }
  return sprites;
}

// Pre-bake soft photographic radial bokeh ember & atmospheric mist stamps once.
function createEmberStamp(coreRgb, midRgb, outerRgb, softBokeh = false, sz = 48) {
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  const half = sz * 0.5;
  const g = ctx.createRadialGradient(half, half, 0.5, half, half, half);
  if (softBokeh) {
    g.addColorStop(0.00, `rgba(${coreRgb}, 0.72)`);
    g.addColorStop(0.32, `rgba(${midRgb}, 0.50)`);
    g.addColorStop(0.64, `rgba(${outerRgb}, 0.22)`);
    g.addColorStop(0.86, `rgba(${outerRgb}, 0.06)`);
    g.addColorStop(1.00, 'rgba(0,0,0,0)');
  } else {
    g.addColorStop(0.00, `rgba(${coreRgb}, 1.0)`);
    g.addColorStop(0.14, `rgba(${coreRgb}, 0.92)`);
    g.addColorStop(0.34, `rgba(${midRgb}, 0.56)`);
    g.addColorStop(0.66, `rgba(${outerRgb}, 0.16)`);
    g.addColorStop(1.00, 'rgba(0,0,0,0)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, sz, sz);
  return c;
}

// Pre-bake tiny painterly wildflower & daisy micro-blossom stamps for rapid undergrowth eruptions!
// Matches the dense bursting carpets of white-gold daisies, cobalt forget-me-nots, saffron buds,
// and chartreuse-violet micro-blossoms seen in bottom-left & mid-right of JenPanepinto post 2.
function createMicroFlowerStamp(petalRgb, coreRgb, petalCount = 7) {
  const sz = 40;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  const cx = sz * 0.5;
  const cy = sz * 0.5;

  // Soft painterly glow cushion behind micro-petals
  const bg = ctx.createRadialGradient(cx, cy, 1, cx, cy, sz * 0.48);
  bg.addColorStop(0, `rgba(${petalRgb}, 0.42)`);
  bg.addColorStop(0.65, `rgba(${petalRgb}, 0.14)`);
  bg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, sz, sz);

  // Overlapping hand-painted petals
  for (let i = 0; i < petalCount; i++) {
    const a = (i / petalCount) * TAU + (i % 2) * 0.08;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    const pg = ctx.createRadialGradient(6.5, 0, 1, 8.5, 0, 8.5);
    pg.addColorStop(0, `rgba(${petalRgb}, 0.95)`);
    pg.addColorStop(0.75, `rgba(${petalRgb}, 0.72)`);
    pg.addColorStop(1, `rgba(${petalRgb}, 0.0)`);
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(8.2, 0, 7.6, 3.6, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // Luminous golden / fluorescent pollen heart
  const cg = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, 5.2);
  cg.addColorStop(0, '#fffdf0');
  cg.addColorStop(0.55, `rgba(${coreRgb}, 0.96)`);
  cg.addColorStop(1, `rgba(${coreRgb}, 0)`);
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(cx, cy, 5.2, 0, TAU);
  ctx.fill();

  return c;
}

// Botanical sprite indices inside assets/garden-botanicals.webp (4 x 2):
const SP_PEONY_CORAL = 0;
const SP_TULIP_CRIMSON = 1;
const SP_TULIP_SAFFRON = 2;
const SP_PEONY_LIME = 3;
const SP_STAR_CYAN = 4;
const SP_SPIRE_CORAL = 5;
const SP_SPIRE_BLUE = 6;
const SP_FERN = 7;

// 4 species rows inside assets/garden-bloom-cycles.webp (4 x 4 = 16 stages):
// Row 0: Opalescent Coral-Peach & Aurora-Cyan Peony-Tulip
// Row 1: Midnight-Plum & Fluorescent-Chartreuse Velvet Tulip
// Row 2: Translucent Rose-Pink & Crimson Poppy-Anemone
// Row 3: Iridescent Opal-White, Sapphire & Saffron Dream Blossom
const BLOOM_GLOW_COLORS = [
  '124, 240, 255', // Row 0: opalescent aurora cyan
  '176, 255, 112', // Row 1: blazing fluorescent chartreuse-lime
  '255, 168, 186', // Row 2: warm translucent rose-amber
  '188, 228, 255', // Row 3: mother-of-pearl sapphire
];

// 8 vivid morph forms cycled rapidly inside Wild-Morph vegetation patches ("hele begroeiingswijziging")!
const WILD_MORPH_FORMS = [
  { kind: 'bot', botIdx: SP_SPIRE_BLUE,    isSpire: true,  isFern: false, glowIdx: 3, sizeMul: 1.18 },
  { kind: 'bloom', bloomRow: 3,            isSpire: false, isFern: false, glowIdx: 3, sizeMul: 1.05 },
  { kind: 'bot', botIdx: SP_STAR_CYAN,     isSpire: false, isFern: false, glowIdx: 0, sizeMul: 0.92 },
  { kind: 'bot', botIdx: SP_TULIP_SAFFRON, isSpire: false, isFern: false, glowIdx: 2, sizeMul: 0.96 },
  { kind: 'bloom', bloomRow: 1,            isSpire: false, isFern: false, glowIdx: 1, sizeMul: 1.04 },
  { kind: 'bot', botIdx: SP_FERN,          isSpire: false, isFern: true,  glowIdx: 1, sizeMul: 1.10 },
  { kind: 'bot', botIdx: SP_SPIRE_CORAL,   isSpire: true,  isFern: false, glowIdx: 2, sizeMul: 1.12 },
  { kind: 'bot', botIdx: SP_PEONY_LIME,    isSpire: false, isFern: false, glowIdx: 1, sizeMul: 0.98 },
];

const STORY_CYCLE = 52.0;

function bezier1(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}
function bezierDeriv1(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return 3 * mt * mt * (p1 - p0) + 6 * mt * t * (p2 - p1) + 3 * t * t * (p3 - p2);
}

function sampleBriefGust(nx, t, storyT) {
  if (storyT < 33.5 || storyT > 44.5) return 0;
  const env = smoothstep(33.5, 37.8, storyT) * (1 - smoothstep(39.8, 44.5, storyT));
  return env * (Math.sin(t * 0.92 - nx * 5.2) * 0.45 + Math.sin(t * 1.74 - nx * 9.8) * 0.20);
}

export function createLivingGarden(canvas) {
  const ctx = canvas ? canvas.getContext('2d') : null;
  let bloomSprites = null;
  let botSprites = null;
  let birdSprites = null;
  let loadingStarted = false;
  let w = 1, h = 1, dpr = 1;
  let activeWasVisible = false;

  // All pre-baked stamps (ZERO per-frame gradient heap allocations!)
  let emberStamps = null;
  let bloomGlowStamps = null;
  let mistStamps = null;
  let microFlowerStamps = null;

  function ensureStamps() {
    if (emberStamps || typeof document === 'undefined') return;
    emberStamps = {
      ivory: createEmberStamp('255,254,244', '255,226,158', '255,168,78', false, 40),
      amber: createEmberStamp('255,248,218', '255,192,84', '224,108,34', false, 40),
      rose:  createEmberStamp('255,244,236', '255,176,178', '214,88,128', false, 40),
      aqua:  createEmberStamp('240,255,255', '142,238,255', '76,162,232', false, 40),
      bokehGold: createEmberStamp('255,242,202', '255,194,106', '214,124,62', true, 56),
      bokehRose: createEmberStamp('255,232,226', '246,156,168', '196,96,136', true, 56),
    };
    bloomGlowStamps = BLOOM_GLOW_COLORS.map((rgb) => createEmberStamp(rgb, rgb, rgb, true, 56));
    mistStamps = {
      gold: createEmberStamp('236,174,98', '186,116,66', '128,68,36', true, 96),
      aurora: createEmberStamp('78,204,218', '88,122,224', '54,68,148', true, 96),
    };
    microFlowerStamps = [
      createMicroFlowerStamp('242,244,248', '246,204,88', 9),   // 0: Painterly white-gold meadow daisy
      createMicroFlowerStamp('78,146,242',  '176,226,255', 6),  // 1: Nocturnal cobalt forget-me-not
      createMicroFlowerStamp('242,196,86',  '226,118,46', 7),   // 2: Warm saffron-ochre micro-burst
      createMicroFlowerStamp('208,226,162', '238,194,92', 7),   // 3: Moonlit celadon-gold wildflower
      createMicroFlowerStamp('236,132,166', '246,206,124', 8),  // 4: Dusty rose-poppy wildflower
      createMicroFlowerStamp('164,132,238', '142,226,216', 7),  // 5: Velvet violet-opal cosmos
    ];
  }

  const pointer = { x: -2, y: -2, vx: 0, vy: 0, active: false };

  function loadAssets() {
    if (loadingStarted || typeof Image === 'undefined') return;
    loadingStarted = true;
    ensureStamps();

    const imgBlooms = new Image();
    imgBlooms.decoding = 'async';
    imgBlooms.onload = () => {
      try {
        bloomSprites = extractSpriteGrid(imgBlooms, 4, 4, { bgThresh: 18, featherSpan: 32, calyxBiasY: 0.66, maxDim: 152 });
      } catch {}
    };
    imgBlooms.src = 'assets/garden-bloom-cycles.webp';

    const imgBot = new Image();
    imgBot.decoding = 'async';
    imgBot.onload = () => {
      try {
        botSprites = extractSpriteGrid(imgBot, 4, 2, { bgThresh: 20, featherSpan: 28, calyxBiasY: 0.78, maxDim: 156 });
      } catch {}
    };
    imgBot.src = 'assets/garden-botanicals.webp';

    const imgBird = new Image();
    imgBird.decoding = 'async';
    imgBird.onload = () => {
      try {
        birdSprites = extractSpriteGrid(imgBird, 3, 2, { bgThresh: 20, featherSpan: 26, calyxBiasY: 0.50, maxDim: 148 });
      } catch {}
    };
    imgBird.src = 'assets/garden-bird-6f.webp';
  }

  // =========================================================================
  // 1. 92 INDEPENDENTLY ROOTED STEMS ACROSS 3 HETEROGENEOUS LIFE-SPEED ZONES
  //    - 'anchor' (~20%): majestic slow-breathing focal blooms with rare neon core flares
  //    - 'bloomer' (~35%): genuine "opbloeien" stems that shoot upward, burst open, & reincarnate
  //    - 'wildMorph' (~45%): rapid whole-vegetation metamorphosis (especially dense bottom-left
  //      & mid-right, transforming cobalt spires -> daisies -> saffron tulips -> opal peonies -> ferns!)
  // =========================================================================
  const rnd = mulberry32(20261213);
  const stems = [];

  const BEDS = [
    { xMin: -0.02, xMax: 0.16, heightMul: 1.38, count: 19, morphBias: 0.62 }, // Bottom-left hyper-morph zone!
    { xMin: 0.13,  xMax: 0.31, heightMul: 1.08, count: 16, morphBias: 0.52 },
    { xMin: 0.29,  xMax: 0.48, heightMul: 0.86, count: 12, morphBias: 0.28 }, // Calmer hero sanctuary center-left
    { xMin: 0.52,  xMax: 0.71, heightMul: 0.86, count: 12, morphBias: 0.34 },
    { xMin: 0.69,  xMax: 0.87, heightMul: 1.10, count: 16, morphBias: 0.55 }, // Mid-right wildflower flurry!
    { xMin: 0.84,  xMax: 1.02, heightMul: 1.38, count: 17, morphBias: 0.58 },
  ];

  const PRIME_FREQS = [0.43, 0.49, 0.57, 0.63, 0.71, 0.79, 0.86, 0.93, 1.01, 1.09, 1.17];

  let stemSerial = 0;
  for (const bed of BEDS) {
    for (let i = 0; i < bed.count; i++) {
      stemSerial++;
      const layer = i < 5 ? 0 : (i < 11 ? 1 : 2);
      const rootX = clamp(lerp(bed.xMin, bed.xMax, (i + 0.12 + rnd() * 0.76) / bed.count), -0.02, 1.02);
      const rootY = 1.03 + (2 - layer) * 0.014 + rnd() * 0.026;

      // Assign heterogeneous dynamic tempo zone ("sommige delen extreem snel, andere rustiger")!
      const zRoll = rnd();
      const tempoZone = zRoll < bed.morphBias
        ? 'wildMorph'
        : (zRoll < bed.morphBias + (1 - bed.morphBias) * 0.64 ? 'bloomer' : 'anchor');

      let kind = 'bloom';
      let bloomRow = Math.floor(rnd() * 4);
      let botIdx = SP_SPIRE_BLUE;

      const rPick = rnd();
      if (layer === 0) {
        if (rPick < 0.36) { kind = 'bot'; botIdx = SP_SPIRE_BLUE; }
        else if (rPick < 0.56) { kind = 'bot'; botIdx = SP_SPIRE_CORAL; }
        else if (rPick < 0.72) { kind = 'bot'; botIdx = SP_FERN; }
        else { kind = 'bloom'; bloomRow = Math.floor(rnd() * 4); }
      } else if (layer === 1) {
        if (rPick < 0.14) { kind = 'bot'; botIdx = SP_FERN; }
        else if (rPick < 0.24) { kind = 'bot'; botIdx = SP_SPIRE_BLUE; }
        else { kind = 'bloom'; bloomRow = Math.floor(rnd() * 4); }
      } else {
        if (rPick < 0.10) { kind = 'bot'; botIdx = SP_FERN; }
        else { kind = 'bloom'; bloomRow = Math.floor(rnd() * 4); }
      }

      const isSpire = kind === 'bot' && (botIdx === SP_SPIRE_BLUE || botIdx === SP_SPIRE_CORAL);
      const isFern = kind === 'bot' && botIdx === SP_FERN;
      const baseLen = (isSpire ? 0.20 + rnd() * 0.12 : (isFern ? 0.16 + rnd() * 0.11 : 0.13 + rnd() * 0.19))
        * bed.heightMul * (layer === 0 ? 1.05 : layer === 1 ? 0.96 : 0.85);

      const baseAngle = (rnd() - 0.5) * 0.38;

      const bladeCount = isFern ? 0 : (rnd() < 0.58 ? 1 + (rnd() < 0.4 ? 1 : 0) : 0);
      const blades = [];
      for (let b = 0; b < bladeCount; b++) {
        blades.push({
          t: 0.22 + b * 0.28 + rnd() * 0.10,
          side: (b % 2 === 0 ? -1 : 1) * (rnd() < 0.5 ? 1 : -1),
          len: 0.15 + rnd() * 0.15,
          arch: 0.26 + rnd() * 0.44,
          phase: rnd() * TAU,
          freq: 1.0 + rnd() * 1.2,
        });
      }

      const f1 = PRIME_FREQS[(stemSerial * 5 + Math.floor(rnd() * 7)) % PRIME_FREQS.length] * (0.88 + rnd() * 0.24);
      const f2 = f1 * (1.71 + rnd() * 0.52);

      // Cycle duration per tempo zone:
      // - wildMorph: 1.5s .. 3.2s rapid full vegetation metamorphosis!
      // - bloomer:   3.6s .. 6.8s vivid growth & blossoming open!
      // - anchor:   10.0s .. 17.5s stately breathing with occasional fluorescent core flares!
      const cycleDur = tempoZone === 'wildMorph'
        ? (1.55 + rnd() * 1.65)
        : (tempoZone === 'bloomer' ? (3.6 + rnd() * 3.2) : (10.0 + rnd() * 7.5));

      stems.push({
        layer,
        tempoZone,
        kind,
        bloomRow,
        botIdx,
        isSpire,
        isFern,
        rootX,
        rootY,
        len: baseLen,
        baseAngle,
        size: (isSpire ? 0.150 : isFern ? 0.132 : 0.104 + rnd() * 0.052) * (layer === 0 ? 0.90 : layer === 2 ? 1.10 : 1.0),
        flex: 0.65 + rnd() * 0.88,
        stiff: 9.5 + rnd() * 9.0,
        damp: 3.3 + rnd() * 1.7,
        f1,
        f2,
        burstFreq: 0.22 + rnd() * 0.34,
        phaseA: rnd() * TAU,
        phaseB: rnd() * TAU,
        phaseC: rnd() * TAU,
        cycleDur,
        cycleOffset: rnd() * 60.0,
        morphSeed: stemSerial * 13 + Math.floor(rnd() * 97),
        flarePeriod: 4.5 + rnd() * 5.5,
        flareOffset: rnd() * 20.0,
        headTiltFreq: 0.62 + rnd() * 0.95,
        headTiltAmp: 0.10 + rnd() * 0.14,
        flipX: rnd() > 0.5 ? -1 : 1,
        stemWidth: (isSpire ? 1.6 : 1.0) + rnd() * 0.68,
        stemTone: rnd(),
        bend: 0,
        bendVel: 0,
        dip: 0,
        dipVel: 0,
        growthScale: 1.0,
        tipX: rootX,
        tipY: rootY - baseLen,
        tipAngle: baseAngle,
        blades,
        role: 'meadow',
      });
    }
  }

  // Two majestic foreground Anchor Hero blossoms for the Songbird
  const heroPerch = {
    layer: 2,
    tempoZone: 'anchor',
    kind: 'bloom',
    bloomRow: 0,
    botIdx: SP_SPIRE_CORAL,
    isSpire: false,
    isFern: false,
    rootX: 0.43,
    rootY: 1.03,
    len: 0.32,
    baseAngle: -0.05,
    size: 0.156,
    flex: 1.0,
    stiff: 13.0,
    damp: 3.4,
    f1: 0.63,
    f2: 1.29,
    burstFreq: 0.21,
    phaseA: 0.4,
    phaseB: 2.1,
    phaseC: 4.0,
    cycleDur: 11.5,
    cycleOffset: 2.4,
    morphSeed: 777,
    flarePeriod: 6.2,
    flareOffset: 1.1,
    headTiltFreq: 0.72,
    headTiltAmp: 0.11,
    flipX: 1,
    stemWidth: 1.80,
    stemTone: 0.4,
    bend: 0, bendVel: 0, dip: 0, dipVel: 0, growthScale: 1.0,
    tipX: 0.43, tipY: 0.71, tipAngle: -0.05,
    blades: [
      { t: 0.34, side: -1, len: 0.22, arch: 0.45, phase: 0.5, freq: 1.2 },
      { t: 0.58, side: 1, len: 0.19, arch: 0.42, phase: 2.4, freq: 1.5 },
    ],
    role: 'hero-perch',
  };
  stems.push(heroPerch);

  const heroNectar = {
    layer: 2,
    tempoZone: 'anchor',
    kind: 'bloom',
    bloomRow: 1,
    botIdx: SP_SPIRE_BLUE,
    isSpire: false,
    isFern: false,
    rootX: 0.61,
    rootY: 1.03,
    len: 0.28,
    baseAngle: 0.08,
    size: 0.144,
    flex: 0.95,
    stiff: 13.5,
    damp: 3.6,
    f1: 0.77,
    f2: 1.51,
    burstFreq: 0.24,
    phaseA: 2.3,
    phaseB: 0.7,
    phaseC: 5.1,
    cycleDur: 9.8,
    cycleOffset: 4.2,
    morphSeed: 888,
    flarePeriod: 5.4,
    flareOffset: 2.8,
    headTiltFreq: 0.85,
    headTiltAmp: 0.12,
    flipX: 1,
    stemWidth: 1.72,
    stemTone: 0.7,
    bend: 0, bendVel: 0, dip: 0, dipVel: 0, growthScale: 1.0,
    tipX: 0.61, tipY: 0.75, tipAngle: 0.08,
    blades: [
      { t: 0.38, side: 1, len: 0.20, arch: 0.44, phase: 1.3, freq: 1.3 },
    ],
    role: 'hero-nectar',
  };
  stems.push(heroNectar);

  stems.sort((a, b) => a.layer - b.layer);
  const heroPerchIdx = stems.indexOf(heroPerch);
  const heroNectarIdx = stems.indexOf(heroNectar);

  let layer1Start = stems.findIndex((s) => s.layer >= 1);
  let layer2Start = stems.findIndex((s) => s.layer >= 2);
  if (layer1Start < 0) layer1Start = stems.length;
  if (layer2Start < 0) layer2Start = stems.length;

  // =========================================================================
  // 2. RAPIDLY ERUPTING MICRO-WILDFLOWER & DAISY CARPET (68 LIVING CLUSTERS!)
  //    Concentrated richly in bottom-left, mid-right, and lower undergrowth:
  //    white-gold daisies, cobalt forget-me-nots, saffron bursts, and fluorescent
  //    buds pop open & morph rapidly (0.75s..2.3s) like an alive hyper-garden!
  // =========================================================================
  const microBlooms = [];
  for (let i = 0; i < 68; i++) {
    // Cluster 40% bottom-left, 35% bottom-right, 25% across lower center!
    const region = i < 28 ? 0 : (i < 52 ? 1 : 2);
    const x = region === 0
      ? (0.01 + rnd() * 0.34)
      : (region === 1 ? (0.65 + rnd() * 0.34) : (0.30 + rnd() * 0.40));
    const y = region === 2
      ? (0.82 + rnd() * 0.17)
      : (0.68 + rnd() * 0.31);
    microBlooms.push({
      x,
      y,
      dur: 0.85 + rnd() * 1.55, // Rapid hyper-alive blossoming!
      offset: rnd() * 40.0,
      seed: i * 29 + 11,
      size: 13 + rnd() * 21,
      rotSpeed: (rnd() - 0.5) * 1.1,
      driftPhase: rnd() * TAU,
      // Prefer cobalt & white-gold daisies bottom-left just like JenPanepinto post 2!
      region,
    });
  }

  // =========================================================================
  // 3. PAINTERLY TWILIGHT CORNER GARLANDS (ALIVE OPENING/CLOSING BLOOMS!)
  // =========================================================================
  function makeGarland(side) {
    const blooms = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const isFern = i === 0 || i === n - 1 || i === 4;
      blooms.push({
        u,
        isFern,
        bloomRow: (i + (side > 0 ? 1 : 0)) % 4,
        size: isFern ? 0.092 : 0.070 + Math.sin(u * Math.PI) * 0.026,
        dangle: 0.014 + rnd() * 0.020,
        phase: rnd() * TAU,
        freq: 0.85 + rnd() * 0.95,
        openSpeed: 0.42 + rnd() * 0.55,
        openPhase: rnd() * TAU,
        flip: rnd() > 0.5 ? 1 : -1,
      });
    }
    return { side, swing: 0, swingVel: 0, blooms };
  }
  const garlands = [makeGarland(-1), makeGarland(1)];

  // =========================================================================
  // 4. VERTICAL STARLIGHT RAIN THREADS & 155 LAYERED GLOWING BOKEH EMBERS
  // =========================================================================
  const starThreads = Array.from({ length: 42 }, () => ({
    x: rnd(),
    yTop: rnd() * 0.14,
    len: 0.25 + rnd() * 0.42,
    alpha: 0.04 + rnd() * 0.08,
    speed: 0.28 + rnd() * 0.58,
    phase: rnd() * TAU,
    warm: rnd() < 0.35,
  }));

  const embers = [];
  for (let i = 0; i < 155; i++) {
    const behind = i < 55;
    const anchored = i % 3 !== 0;
    const tierRoll = rnd();
    const tier = tierRoll < 0.36 ? 0 : (tierRoll < 0.70 ? 1 : (tierRoll < 0.92 ? 2 : 3));
    const paletteRoll = rnd();
    const tone = tier === 3
      ? (paletteRoll < 0.68 ? 'bokehGold' : 'bokehRose')
      : (paletteRoll < 0.44 ? 'ivory' : (paletteRoll < 0.76 ? 'amber' : (paletteRoll < 0.92 ? 'rose' : 'aqua')));

    embers.push({
      behind,
      anchored,
      stemIdx: Math.floor(rnd() * stems.length),
      offX: (rnd() - 0.5) * 1.15,
      offY: (rnd() - 0.5) * 1.15,
      x: rnd(),
      y: behind ? (0.42 + rnd() * 0.56) : (0.04 + rnd() * 0.94),
      vx: (rnd() - 0.5) * 0.011,
      vy: -(0.005 + rnd() * 0.016),
      tier,
      tone,
      baseR: tier === 0 ? (1.8 + rnd() * 1.8)
           : tier === 1 ? (2.6 + rnd() * 2.6)
           : tier === 2 ? (4.6 + rnd() * 4.2)
           : (9.2 + rnd() * 8.8),
      cadence: tier === 3 ? (0.45 + rnd() * 0.75) : (tier === 2 ? (1.8 + rnd() * 2.6) : (3.6 + rnd() * 5.4)),
      phase: rnd() * 80.0,
      seed: i * 19 + 7,
      driftPhase: rnd() * TAU,
    });
  }

  // =========================================================================
  // 5. CELESTIAL LUNA MOTHS, DRIFTING PETALS & SONGBIRD CHOREOGRAPHY
  // =========================================================================
  const moths = [
    { phase: 0.0, cx: 0.22, cy: 0.40, rx: 0.13, ry: 0.14, speed: 0.38, wingFreq: 9.2, colA: '#7ef4ff', colB: '#cf92ff', size: 19 },
    { phase: 3.4, cx: 0.78, cy: 0.42, rx: 0.12, ry: 0.13, speed: 0.34, wingFreq: 8.4, colA: '#ffe092', colB: '#ff96b2', size: 17 },
  ];

  const petals = Array.from({ length: 20 }, () => ({
    x: rnd(),
    y: rnd(),
    vx: 0.008 + rnd() * 0.016,
    vy: 0.010 + rnd() * 0.020,
    rot: rnd() * TAU,
    vrot: (rnd() - 0.5) * 1.8,
    size: 3.0 + rnd() * 4.0,
    phase: rnd() * TAU,
    kind: rnd() < 0.46 ? 'seed' : 'petal',
    col: rnd() < 0.34 ? '255,176,164' : (rnd() < 0.68 ? '255,222,148' : '156,226,255'),
    alpha: 0.38 + rnd() * 0.38,
  }));

  const sparks = [];
  const songRings = [];
  let lastSparkT = 0;
  let lastSongT = 0;
  let garlandBrushed = false;

  function spawnSpark(x, y, vx, vy, tone, r = 4.2, life = 1.2) {
    if (sparks.length > 100) return;
    sparks.push({ x, y, vx, vy, tone, r, age: 0, life });
  }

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
    const py = perch.tipY - perch.size * 0.32;
    const nx = nectar.tipX - 0.068;
    const ny = nectar.tipY - nectar.size * 0.20;

    birdState.visible = false;
    birdState.perched = false;
    birdState.singing = false;

    if (storyT < 2.0) garlandBrushed = false;
    if (storyT < 3.5 || storyT > 49.0) return;

    birdState.visible = true;
    const flapCycle = [0, 1, 2, 1];
    const flapIdx = flapCycle[Math.floor(t * 11.5) & 3];

    if (storyT < 10.5) {
      const u = smoothstep(3.5, 10.5, storyT);
      const bx = bezier1(-0.08, 0.14, 0.24, px - 0.015, u);
      const by = bezier1(0.22, 0.18, 0.44, py - 0.012, u);
      const dx = bezierDeriv1(-0.08, 0.14, 0.24, px - 0.015, u);
      const dy = bezierDeriv1(0.22, 0.18, 0.44, py - 0.012, u);
      birdState.x = bx;
      birdState.y = by;
      birdState.facing = dx >= -0.001 ? 1 : -1;
      birdState.rot = clamp(Math.atan2(dy, Math.abs(dx) + 0.08) * 0.55, -0.45, 0.45);
      birdState.frame = u > 0.84 ? 3 : flapIdx;
      if (u > 0.90) perch.dipVel += (u - 0.90) * 1.4 * dt;
      if (t - lastSparkT > 0.085) {
        lastSparkT = t;
        spawnSpark(bx - 0.015 * birdState.facing, by + 0.005, (rnd() - 0.5) * 0.015, 0.010 + rnd() * 0.012, 'ivory', 4.4 + rnd() * 3.2, 1.05);
      }
    } else if (storyT < 20.5) {
      birdState.perched = true;
      birdState.x = px + Math.sin(perch.tipAngle) * 0.005;
      birdState.y = py;
      birdState.facing = 1;
      birdState.rot = perch.tipAngle * 0.52 + Math.sin(t * 2.2) * 0.035;
      perch.dipVel += (0.052 - perch.dip) * 26.0 * dt;
      perch.bendVel += 0.045 * Math.sin(t * 2.4) * dt;

      const songPhase = storyT - 10.5;
      const isSingingBeat = (songPhase > 1.0 && songPhase < 4.5) || (songPhase > 5.6 && songPhase < 9.0);
      birdState.singing = isSingingBeat;
      if (songPhase > 9.2) {
        birdState.frame = 5;
      } else {
        birdState.frame = 4;
        if (isSingingBeat && t - lastSongT > 0.70) {
          lastSongT = t;
          songRings.push({ x: birdState.x + 0.026, y: birdState.y - 0.016, age: 0, life: 1.9 });
          for (let k = 0; k < 3; k++) {
            spawnSpark(
              birdState.x + 0.024,
              birdState.y - 0.015,
              0.012 + rnd() * 0.020,
              -(0.016 + rnd() * 0.022),
              k === 0 ? 'aqua' : 'ivory',
              4.2 + rnd() * 3.4,
              1.45
            );
          }
        }
      }
    } else if (storyT < 29.0) {
      const u = clamp((storyT - 20.5) / 8.5, 0, 1);
      if (u < 0.08) perch.dipVel += 0.35 * dt;
      if (u < 0.42) {
        const k = smoothstep(0.0, 0.42, u);
        birdState.x = bezier1(px, px + 0.08, nx - 0.06, nx, k);
        birdState.y = bezier1(py, py - 0.16, ny - 0.12, ny, k);
        birdState.facing = 1;
        birdState.rot = Math.sin(k * Math.PI) * -0.22;
        birdState.frame = k < 0.12 ? 5 : flapIdx;
      } else {
        const hov = (u - 0.42) / 0.58;
        birdState.x = nx + Math.sin(t * 4.5) * 0.008;
        birdState.y = ny + Math.sin(t * 6.2) * 0.010;
        birdState.facing = 1;
        birdState.rot = -0.10 + Math.sin(t * 4.0) * 0.06;
        birdState.frame = (Math.floor(t * 15.0) & 1) === 0 ? 3 : 0;
        nectar.bendVel += Math.sin(t * 7.5) * 0.22 * dt;
        if (t - lastSparkT > 0.12 && hov < 0.85) {
          lastSparkT = t;
          spawnSpark(nectar.tipX, nectar.tipY, (rnd() - 0.5) * 0.026, -(0.014 + rnd() * 0.020), 'rose', 4.4 + rnd() * 3.2, 1.2);
        }
      }
    } else if (storyT < 37.5) {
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
      if (u > 0.45 && !garlandBrushed) {
        garlandBrushed = true;
        garlands[1].swingVel += 1.35;
        for (let k = 0; k < 14; k++) {
          spawnSpark(0.80 + (rnd() - 0.5) * 0.12, 0.14 + rnd() * 0.08, (rnd() - 0.5) * 0.045, 0.014 + rnd() * 0.028, k % 2 ? 'amber' : 'bokehGold', 5.2 + rnd() * 4.5, 1.9);
        }
      }
      if (t - lastSparkT > 0.075) {
        lastSparkT = t;
        spawnSpark(bx, by, (rnd() - 0.5) * 0.016, 0.008 + rnd() * 0.014, 'aqua', 4.2 + rnd() * 2.8, 1.0);
      }
    } else {
      const u = smoothstep(37.5, 49.0, storyT);
      const bx = bezier1(0.62, 0.32, 0.52, 1.12, u);
      const by = bezier1(0.22, 0.28, 0.12, 0.24, u);
      const dx = bezierDeriv1(0.62, 0.32, 0.52, 1.12, u);
      const dy = bezierDeriv1(0.22, 0.28, 0.12, 0.24, u);
      birdState.x = bx;
      birdState.y = by;
      birdState.facing = dx >= 0 ? 1 : -1;
      birdState.rot = clamp(Math.atan2(dy, Math.abs(dx) + 0.12) * 0.42, -0.38, 0.38);
      birdState.frame = Math.sin(t * 2.2) > 0.42 ? 1 : flapIdx;
      if (t - lastSparkT > 0.09) {
        lastSparkT = t;
        spawnSpark(bx, by, (rnd() - 0.5) * 0.014, 0.010 + rnd() * 0.012, 'ivory', 3.8 + rnd() * 3.0, 1.1);
      }
    }
  }

  // =========================================================================
  // 6. PAINTERLY DRAWING HELPERS (OPTIMIZED FOR 60 FPS!)
  // =========================================================================
  function drawSlenderBlade(c, x, y, angle, lengthPx, archDir, archAmt, depthAlpha) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    const tipX = lengthPx * (0.90 - 0.14 * archAmt);
    const tipY = archDir * lengthPx * (0.18 + 0.28 * archAmt);
    const cpX = lengthPx * 0.52;
    const cpY = archDir * lengthPx * (0.04 + 0.12 * archAmt);
    c.strokeStyle = `rgba(22, 44, 42, ${0.74 * depthAlpha})`;
    c.lineWidth = Math.max(0.8, lengthPx * 0.045);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(cpX, cpY, tipX, tipY);
    c.stroke();
    c.restore();
  }

  // Smooth 4-stage painted unfolding blossom with fast single-draw outside transition bands!
  function drawBloomingFlower(c, row, stagePos, sizePx, flipX, rot, depthAlpha, glowBoost = 0) {
    if (!bloomSprites) return;
    const clampedPos = clamp(stagePos, 0, 3);
    const stageA = Math.min(3, Math.floor(clampedPos));
    const stageB = Math.min(3, stageA + 1);
    const frac = clampedPos - stageA;

    const spA = bloomSprites[row * 4 + stageA];
    const spB = bloomSprites[row * 4 + stageB];
    if (!spA) return;

    const sc = sizePx / spA.cellMax;

    // Fluorescent inner luminescence on open stages & sudden neon core flares
    const openGlow = smoothstep(1.35, 3.0, clampedPos) + glowBoost;
    if (openGlow > 0.08 && bloomGlowStamps && bloomGlowStamps[row]) {
      const glowR = sizePx * (0.34 + 0.16 * openGlow);
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = clamp(0.34 * openGlow * depthAlpha, 0, 0.55);
      c.drawImage(bloomGlowStamps[row], -glowR, -sizePx * 0.08 - glowR, glowR * 2, glowR * 2);
      c.restore();
    }

    c.save();
    c.rotate(rot);
    if (stageA === stageB || frac < 0.08 || !spB) {
      c.globalAlpha = depthAlpha;
      c.scale(flipX * sc, sc);
      c.drawImage(spA.canvas, -spA.cx, -spA.cy);
    } else if (frac > 0.92) {
      c.globalAlpha = depthAlpha;
      c.scale(flipX * sc, sc);
      c.drawImage(spB.canvas, -spB.cx, -spB.cy);
    } else {
      c.globalAlpha = depthAlpha * (1 - frac * 0.85);
      c.save();
      c.scale(flipX * sc, sc);
      c.drawImage(spA.canvas, -spA.cx, -spA.cy);
      c.restore();

      c.globalAlpha = depthAlpha * smoothstep(0.0, 1.0, frac);
      c.save();
      c.scale(flipX * sc, sc);
      c.drawImage(spB.canvas, -spB.cx, -spB.cy);
      c.restore();
    }
    c.restore();
  }

  // Evaluate a stem's live blossoming & metamorphosis state at time t.
  function evalStemVitality(s, t) {
    // Slow travelling vitality wave so different parts of the meadow flare at different times!
    const waveBoost = 0.85 + 0.35 * Math.sin(t * 0.26 - s.rootX * 4.5 + s.phaseC);
    const localTime = (t + s.cycleOffset) / s.cycleDur;
    const cycleIdx = Math.floor(localTime);
    const u = localTime - cycleIdx; // 0..1 within this blossoming lifecycle

    if (s.tempoZone === 'anchor') {
      // Stately breathing focal bloom with rare vivid fluorescent inner core flare (like post 2 frame 3!)
      const breath = 1.35 + 1.45 * Math.sin(u * TAU);
      const flareBeat = ((t + s.flareOffset) % s.flarePeriod) / s.flarePeriod;
      const flare = smoothstep(0.0, 0.08, flareBeat) * (1 - smoothstep(0.10, 0.24, flareBeat));
      return {
        growth: 0.96 + 0.06 * Math.sin(u * TAU),
        visAlpha: 1.0,
        stagePos: clamp(breath + flare * 1.4, 0, 3),
        glowBoost: flare * 0.62,
        kind: s.kind,
        bloomRow: s.bloomRow,
        botIdx: s.botIdx,
        isSpire: s.isSpire,
        isFern: s.isFern,
        sizeMul: 1.0,
      };
    }

    if (s.tempoZone === 'bloomer') {
      // True "OPBLOEIEN": shoots upward from earth -> bursts open bud->full->fluorescent -> folds & reincarnates!
      const rise = easeOutCubic(u / 0.26);
      const fadeOut = 1 - smoothstep(0.80, 1.0, u);
      const growth = lerp(0.36, 1.06, rise) * lerp(0.45, 1.0, fadeOut);
      const visAlpha = smoothstep(0.0, 0.10, u) * fadeOut;
      // Unfolds dynamically from closed bud (0) -> wide fluorescent bloom (3) right as it reaches peak height!
      const unfold = smoothstep(0.14, 0.54, u) * (1 - smoothstep(0.76, 0.98, u));
      const stagePos = unfold * 3.0;
      const peakFlash = smoothstep(0.36, 0.52, u) * (1 - smoothstep(0.54, 0.72, u));
      const activeRow = (s.bloomRow + cycleIdx) & 3;
      return {
        growth,
        visAlpha,
        stagePos,
        glowBoost: peakFlash * 0.45 * waveBoost,
        kind: s.kind,
        bloomRow: activeRow,
        botIdx: s.botIdx,
        isSpire: s.isSpire,
        isFern: s.isFern,
        sizeMul: lerp(0.72, 1.08, rise),
      };
    }

    // 'wildMorph': HYPER-ALIVE RAPID VEGETATION METAMORPHOSIS ("HELE BEGROEIINGSWIJZIGING")!
    // Every 1.5s..3.2s this living patch erupts into a completely different botanical form!
    const formIdx = Math.floor(hash01(cycleIdx * 31 + s.morphSeed) * WILD_MORPH_FORMS.length);
    const form = WILD_MORPH_FORMS[formIdx];
    const surge = easeOutBack(u / 0.28);
    const recede = 1 - smoothstep(0.74, 1.0, u);
    const growth = clamp(lerp(0.26, 1.08, surge) * lerp(0.35, 1.0, recede), 0.22, 1.18);
    const visAlpha = smoothstep(0.0, 0.12, u) * recede;
    const unfold = smoothstep(0.08, 0.46, u) * (1 - smoothstep(0.70, 0.96, u));
    const popFlash = smoothstep(0.24, 0.42, u) * (1 - smoothstep(0.46, 0.68, u));
    return {
      growth,
      visAlpha,
      stagePos: clamp(unfold * 3.0, 0, 3),
      glowBoost: popFlash * 0.55 * waveBoost,
      kind: form.kind,
      bloomRow: form.bloomRow || 0,
      botIdx: form.botIdx || SP_SPIRE_BLUE,
      isSpire: form.isSpire,
      isFern: form.isFern,
      sizeMul: form.sizeMul * lerp(0.62, 1.08, clamp(surge, 0, 1.12)),
    };
  }

  function drawStemRange(startIdx, endIdx, t, W, H, unit, intensity) {
    for (let i = startIdx; i < endIdx; i++) {
      const s = stems[i];
      const vit = s._vit;
      if (!vit || vit.visAlpha <= 0.02) continue;

      const depthAlpha = (s.layer === 0 ? 0.62 : s.layer === 1 ? 0.88 : 1.0) * vit.visAlpha * intensity;
      const x0 = s.rootX * W;
      const y0 = s.rootY * H;
      const x3 = s.tipX * W;
      const y3 = s.tipY * H;
      const lenPx = Math.hypot(x3 - x0, y3 - y0);

      const c1x = x0 + Math.sin(s.baseAngle * 0.18) * lenPx * 0.34;
      const c1y = y0 - lenPx * 0.46;
      const c2x = x3 - Math.sin(s.tipAngle * 1.12) * lenPx * 0.30;
      const c2y = y3 + Math.cos(s.tipAngle * 1.12) * lenPx * 0.30;

      if (!vit.isFern) {
        ctx.strokeStyle = s.layer === 0
          ? `rgba(14, 24, 28, ${depthAlpha * 0.86})`
          : (s.stemTone > 0.5
            ? `rgba(26, 44, 40, ${depthAlpha * 0.90})`
            : `rgba(18, 32, 34, ${depthAlpha * 0.90})`);
        ctx.lineWidth = Math.max(0.85, s.stemWidth * (unit / 880));
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x3, y3);
        ctx.stroke();

        for (let b = 0; b < s.blades.length; b++) {
          const bl = s.blades[b];
          const lx = bezier1(x0, c1x, c2x, x3, bl.t);
          const ly = bezier1(y0, c1y, c2y, y3, bl.t);
          const tx = bezierDeriv1(x0, c1x, c2x, x3, bl.t);
          const ty = bezierDeriv1(y0, c1y, c2y, y3, bl.t);
          const stemAng = Math.atan2(ty, tx);
          const liveArch = clamp(bl.arch + 0.18 * Math.sin(t * bl.freq + bl.phase) + s.bend * bl.side * 0.3, 0.12, 0.95);
          const bladeAng = stemAng + bl.side * (0.48 + 0.14 * Math.sin(t * bl.freq * 0.7 + bl.phase));
          const bladeLenPx = Math.min(lenPx * bl.len, unit * 0.062);
          drawSlenderBlade(ctx, lx, ly, bladeAng, bladeLenPx, bl.side, liveArch, depthAlpha * 0.85);
        }
      }

      const turnRot = s.tipAngle * (vit.isSpire ? 0.92 : 0.76)
        + Math.sin(t * s.headTiltFreq + s.phaseB) * s.headTiltAmp;

      if (vit.kind === 'bloom' && bloomSprites) {
        let stagePos = vit.stagePos;
        let songGlow = vit.glowBoost;
        if (birdState.singing) {
          const dSong = Math.hypot(birdState.x - s.tipX, birdState.y - s.tipY);
          if (dSong < 0.28) {
            const prox = 1 - dSong / 0.28;
            stagePos = clamp(stagePos + prox * 0.85, 0, 3);
            songGlow += prox * 0.38;
          }
        }
        ctx.save();
        ctx.translate(x3, y3);
        drawBloomingFlower(ctx, vit.bloomRow, stagePos, s.size * vit.sizeMul * unit, s.flipX, turnRot, depthAlpha, songGlow);
        ctx.restore();
      } else if (botSprites && botSprites[vit.botIdx]) {
        const sp = botSprites[vit.botIdx];
        const drawScale = (s.size * vit.sizeMul * unit) / sp.cellMax;
        ctx.save();
        ctx.translate(x3, y3);
        // Subtle fluorescent bloom surge behind morphing spires/stars/tulips
        if (vit.glowBoost > 0.10 && bloomGlowStamps) {
          const glowR = s.size * vit.sizeMul * unit * 0.42;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = clamp(vit.glowBoost * 0.38 * depthAlpha, 0, 0.45);
          ctx.drawImage(bloomGlowStamps[vit.botIdx & 3], -glowR, -glowR * 1.1, glowR * 2, glowR * 2);
          ctx.restore();
        }
        ctx.globalAlpha = depthAlpha * (vit.isFern ? 0.86 : 0.94);
        ctx.rotate(turnRot);
        if (vit.isSpire) {
          ctx.scale(s.flipX * drawScale, drawScale);
          ctx.drawImage(sp.canvas, -sp.cx, -sp.h * 0.84);
        } else if (vit.isFern) {
          ctx.scale(s.flipX * drawScale, drawScale);
          ctx.drawImage(sp.canvas, -sp.cx * 0.85, -sp.h * 0.85);
        } else {
          ctx.scale(s.flipX * drawScale, drawScale);
          ctx.drawImage(sp.canvas, -sp.cx, -sp.cy);
        }
        ctx.restore();
      }
    }
  }

  // Rapidly erupting carpet of tiny painted daisies, cobalt forget-me-nots & golden micro-buds!
  function drawMicroBlooms(t, W, H, intensity) {
    if (!microFlowerStamps) return;
    ctx.save();
    for (let i = 0; i < microBlooms.length; i++) {
      const mb = microBlooms[i];
      const cyc = (t + mb.offset) / mb.dur;
      const tick = Math.floor(cyc);
      const u = cyc - tick;
      // Snappy blossoming burst: rapid pop open -> luminous hold -> swift dissolve into new species!
      const pop = easeOutBack(u / 0.26) * (1 - smoothstep(0.72, 1.0, u));
      if (pop <= 0.04) continue;
      const al = smoothstep(0.0, 0.14, u) * (1 - smoothstep(0.74, 1.0, u)) * 0.86 * intensity;
      if (al <= 0.02) continue;

      // Each tick picks a fresh micro-species & slight organic offset inside its undergrowth patch!
      const h1 = hash01(tick * 23 + mb.seed);
      const h2 = hash01(tick * 41 + mb.seed + 7);
      const h3 = hash01(tick * 59 + mb.seed + 19);

      // Region 0 (bottom-left) favors electric cobalt, white-gold daisies & saffron bursts (just like post 2!)
      let spIdx;
      if (mb.region === 0) {
        spIdx = h1 < 0.36 ? 1 : (h1 < 0.68 ? 0 : (h1 < 0.84 ? 2 : 3));
      } else if (mb.region === 1) {
        spIdx = h1 < 0.34 ? 0 : (h1 < 0.62 ? 4 : (h1 < 0.82 ? 5 : 2));
      } else {
        spIdx = Math.floor(h1 * microFlowerStamps.length);
      }

      const px = (mb.x + (h2 - 0.5) * 0.055 + Math.sin(t * 1.1 + mb.driftPhase) * 0.004) * W;
      const py = (mb.y + (h3 - 0.5) * 0.050 - easeOutCubic(u / 0.45) * 0.022) * H;
      const drawSz = mb.size * clamp(pop, 0, 1.25);

      ctx.save();
      ctx.globalAlpha = al;
      ctx.translate(px, py);
      ctx.rotate(t * mb.rotSpeed + h2 * TAU);
      ctx.drawImage(microFlowerStamps[spIdx], -drawSz * 0.5, -drawSz * 0.5, drawSz, drawSz);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawEmbers(behindPass, t, dt, W, H, intensity) {
    if (!emberStamps) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      if (e.behind !== behindPass) continue;

      let fx, fy;
      if (e.anchored) {
        const s = stems[e.stemIdx];
        if (!s) continue;
        const driftX = Math.sin(t * 0.48 + e.driftPhase) * 0.012;
        const driftY = Math.cos(t * 0.40 + e.driftPhase * 1.3) * 0.012;
        fx = (s.tipX + driftX) * W + e.offX * s.size * Math.min(W, H) * 0.55;
        fy = (s.tipY + driftY) * H + e.offY * s.size * Math.min(W, H) * 0.55;
      } else {
        e.x += (e.vx + Math.sin(t * 0.55 + e.driftPhase) * 0.006) * dt;
        e.y += e.vy * dt;
        if (e.y < -0.02) { e.y = 1.02; e.x = rnd(); }
        if (e.x < -0.02) e.x = 1.02;
        if (e.x > 1.02) e.x = -0.02;
        fx = e.x * W;
        fy = e.y * H;
      }

      const beat = t * e.cadence + e.phase;
      const bTick = Math.floor(beat);
      const bFrac = beat - bTick;
      const hA = hash01(bTick * 17 + e.seed);
      const hB = hash01((bTick + 1) * 17 + e.seed);
      const smoothH = lerp(hA, hB, smoothstep(0, 1, bFrac));

      let lum;
      if (e.tier === 3) {
        lum = (0.14 + 0.56 * Math.pow(smoothH, 1.5)) * (behindPass ? 0.65 : 0.82);
      } else if (e.tier === 2) {
        const burst = smoothstep(0.32, 0.96, smoothH);
        lum = 0.10 + 0.95 * burst * burst;
      } else if (e.tier === 1) {
        const spark = smoothstep(0.28, 0.95, smoothH);
        lum = 0.08 + 1.05 * Math.pow(spark, 1.8);
      } else {
        lum = 0.06 + 0.36 * smoothH;
      }

      const al = clamp(lum * intensity, 0, 1);
      if (al <= 0.02) continue;

      const rad = e.baseR * (0.72 + 0.52 * smoothH);
      const stamp = emberStamps[e.tone] || emberStamps.ivory;
      ctx.globalAlpha = al;
      ctx.drawImage(stamp, fx - rad, fy - rad, rad * 2, rad * 2);
    }

    ctx.restore();
  }

  function drawLunaMoth(c, m, t, W, H, intensity) {
    const mx = (m.cx + Math.sin(t * m.speed + m.phase) * m.rx) * W;
    const my = (m.cy + Math.sin(t * m.speed * 2.0 + m.phase) * m.ry * 0.65 + Math.cos(t * m.speed * 0.7) * 0.035 * H) * H;
    const vx = Math.cos(t * m.speed + m.phase) * m.rx * m.speed * W;
    const vy = Math.cos(t * m.speed * 2.0 + m.phase) * m.ry * 0.65 * m.speed * 2.0 * H;
    const heading = Math.atan2(vy, vx);
    const flap = Math.cos(t * m.wingFreq + m.phase);
    const wingScaleY = 0.24 + 0.76 * Math.abs(flap);
    const sz = m.size * clamp(Math.min(W, H) / 860, 0.72, 1.3);

    c.save();
    c.translate(mx, my);
    c.rotate(heading + Math.PI * 0.5);
    c.globalCompositeOperation = 'lighter';

    if (emberStamps) {
      c.globalAlpha = 0.22 * intensity;
      c.drawImage(emberStamps.aqua, -sz * 1.6, -sz * 1.6, sz * 3.2, sz * 3.2);
    }

    c.globalAlpha = 0.76 * intensity;
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side * wingScaleY, 1);
      c.fillStyle = m.colA;
      c.beginPath();
      c.moveTo(0, -sz * 0.18);
      c.bezierCurveTo(sz * 0.72, -sz * 0.86, sz * 1.18, -sz * 0.22, sz * 0.66, sz * 0.16);
      c.bezierCurveTo(sz * 0.38, sz * 0.22, sz * 0.14, sz * 0.10, 0, sz * 0.05);
      c.closePath();
      c.fill();
      c.fillStyle = m.colB;
      c.beginPath();
      c.moveTo(0, sz * 0.02);
      c.bezierCurveTo(sz * 0.58, sz * 0.10, sz * 0.62, sz * 0.58, sz * 0.22, sz * 0.96);
      c.bezierCurveTo(sz * 0.10, sz * 0.58, sz * 0.04, sz * 0.34, 0, sz * 0.22);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.fillStyle = '#fff5dc';
    c.beginPath();
    c.ellipse(0, 0, sz * 0.09, sz * 0.30, 0, 0, TAU);
    c.fill();
    c.restore();
  }

  function resize(cssW, cssH) {
    if (!canvas) return;
    // Cap Canvas2D backing DPR cleanly at 1.05 on wide screens for locked 60 fps over WebGL!
    const nextDpr = cssW >= 1200 ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.25);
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
    const storyT = ((t % STORY_CYCLE) + STORY_CYCLE) % STORY_CYCLE;
    const W = w;
    const H = h;
    const unit = Math.min(W, H);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // -----------------------------------------------------------------------
    // 1. UPDATE EVERY STEM'S INDEPENDENT STOCHASTIC PHYSICS + BLOSSOM GROWTH!
    // -----------------------------------------------------------------------
    const aspectRatio = H / Math.max(W, 1);
    for (let i = 0; i < stems.length; i++) {
      const s = stems[i];
      const vit = evalStemVitality(s, t);
      s._vit = vit;

      const burst = 0.24 + 0.76 * Math.pow(0.5 + 0.5 * Math.sin(t * s.burstFreq + s.phaseC), 2.2);
      const selfDrift = (Math.sin(t * s.f1 + s.phaseA) * 0.076 + Math.sin(t * s.f2 + s.phaseB) * 0.038) * burst;
      const briefGust = sampleBriefGust(s.rootX, t, storyT) * 0.13;
      let targetBend = (selfDrift + briefGust) * s.flex;

      if (birdState.singing) {
        const dxB = birdState.x - s.tipX;
        const dyB = birdState.y - s.tipY;
        const dB = Math.hypot(dxB, dyB);
        if (dB < 0.24 && dB > 0.01) {
          targetBend += clamp(dxB * 0.55, -0.12, 0.12) * (1 - dB / 0.24);
        }
      }

      if (pointer.active && pointer.y > 0.45) {
        const dxP = s.tipX - pointer.x;
        const dyP = s.tipY - pointer.y;
        const dP = Math.hypot(dxP, dyP);
        if (dP < 0.14) {
          const push = (1 - dP / 0.14) * (dxP >= 0 ? 1 : -1) * 0.30;
          s.bendVel += (push + pointer.vx * 0.07) * 13.0 * dt;
          if (Math.hypot(pointer.vx, pointer.vy) > 0.04 && rnd() < 0.07) {
            spawnSpark(s.tipX, s.tipY, (rnd() - 0.5) * 0.025, -(0.016 + rnd() * 0.020), 'ivory', 4.0 + rnd() * 2.8, 1.0);
          }
        }
      }

      const accB = (targetBend - s.bend) * s.stiff - s.bendVel * s.damp;
      s.bendVel += accB * dt;
      s.bend += s.bendVel * dt;

      const accD = -s.dip * 18.0 - s.dipVel * 3.8;
      s.dipVel += accD * dt;
      s.dip += s.dipVel * dt;

      // Roots stay 100% locked in velvet soil while stem actively grows upward during "opbloeien"!
      const ang = s.baseAngle + s.bend;
      const effLen = s.len * vit.growth * (1.0 - clamp(s.dip, -0.08, 0.18));
      s.tipX = s.rootX + Math.sin(ang) * effLen * aspectRatio * 1.05;
      s.tipY = s.rootY - Math.cos(ang) * effLen + s.dip * 0.26;
      s.tipAngle = ang;
    }

    updateBird(t, dt, storyT);

    for (let g = 0; g < garlands.length; g++) {
      const gar = garlands[g];
      const briefGust = sampleBriefGust(gar.side < 0 ? 0.15 : 0.85, t, storyT);
      const targetS = briefGust * 0.18 + Math.sin(t * (0.48 + g * 0.19) + g * 2.7) * 0.055;
      gar.swingVel += ((targetS - gar.swing) * 6.8 - gar.swingVel * 2.3) * dt;
      gar.swing += gar.swingVel * dt;
    }

    // -----------------------------------------------------------------------
    // PASS 0: VERTICAL STARLIGHT RAIN THREADS & SHOOTING STAR WHISPER
    // -----------------------------------------------------------------------
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 0.72;
    for (let i = 0; i < starThreads.length; i++) {
      const st = starThreads[i];
      const shimmer = 0.45 + 0.55 * Math.sin(t * st.speed + st.phase);
      const tx = st.x * W;
      const y0 = st.yTop * H;
      const y1 = (st.yTop + st.len) * H;
      const rgb = st.warm ? '255, 224, 168' : '116, 218, 242';
      ctx.strokeStyle = `rgba(${rgb}, ${st.alpha * shimmer * 0.72 * intensity})`;
      ctx.beginPath();
      ctx.moveTo(tx, y0);
      ctx.lineTo(tx, y1);
      ctx.stroke();
    }
    ctx.restore();

    if (storyT > 38.2 && storyT < 40.4) {
      const su = (storyT - 38.2) / 2.2;
      const sx = lerp(0.18, 0.86, su) * W;
      const sy = lerp(0.08, 0.24, su * su * 0.6 + su * 0.4) * H;
      const fade = Math.sin(su * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,248,228,${0.82 * fade * intensity})`;
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 98, sy - 22);
      ctx.stroke();
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // PASS 1: DEEP VELVET UNDERGROWTH (LAYER 0)
    // -----------------------------------------------------------------------
    drawStemRange(0, layer1Start, t, W, H, unit, intensity);

    // -----------------------------------------------------------------------
    // PASS 2: COMPACT PRE-BAKED VOLUMETRIC MIST PLUMES + BACK-PLANE EMBERS
    // -----------------------------------------------------------------------
    if (mistStamps) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const mistDriftL = Math.sin(t * 0.19) * 0.04;
      const mistDriftR = Math.cos(t * 0.16) * 0.04;
      const rMist = W * 0.34;
      ctx.globalAlpha = 0.24 * intensity;
      ctx.drawImage(mistStamps.gold, (0.80 + mistDriftR) * W - rMist, 0.78 * H - rMist, rMist * 2, rMist * 2);
      ctx.globalAlpha = 0.20 * intensity;
      ctx.drawImage(mistStamps.aurora, (0.18 + mistDriftL) * W - rMist, 0.76 * H - rMist, rMist * 2, rMist * 2);
      ctx.restore();
    }

    drawEmbers(true, t, dt, W, H, intensity);

    // -----------------------------------------------------------------------
    // PASS 3: MIDGROUND BLOOMING & MORPHING FLOWERS (LAYER 1)
    // -----------------------------------------------------------------------
    drawStemRange(layer1Start, layer2Start, t, W, H, unit, intensity);

    // -----------------------------------------------------------------------
    // PASS 4: PAINTERLY TWILIGHT CORNER GARLANDS
    // -----------------------------------------------------------------------
    ctx.save();
    for (let g = 0; g < garlands.length; g++) {
      const gar = garlands[g];
      const leftSide = gar.side < 0;
      const ax = (leftSide ? -0.02 : 1.02) * W;
      const ay = 0.012 * H;
      const bx = (leftSide ? 0.31 : 0.69) * W;
      const by = -0.018 * H;
      const midX = (ax + bx) * 0.5 + gar.swing * unit * 0.085;
      const midY = 0.175 * H + Math.abs(gar.swing) * unit * 0.028;

      ctx.strokeStyle = `rgba(18, 38, 36, ${0.78 * intensity})`;
      ctx.lineWidth = 1.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(midX, midY, bx, by);
      ctx.stroke();

      for (let i = 0; i < gar.blooms.length; i++) {
        const bl = gar.blooms[i];
        const u = bl.u;
        const mu = 1 - u;
        const gx = mu * mu * ax + 2 * mu * u * midX + u * u * bx;
        const gy = mu * mu * ay + 2 * mu * u * midY + u * u * by;
        const pend = Math.sin(t * bl.freq + bl.phase) * 0.20 + gar.swing * 1.05;
        const dropPx = bl.dangle * unit;
        const fx = gx + Math.sin(pend) * dropPx;
        const fy = gy + Math.cos(pend) * dropPx;
        const garAlpha = 0.78 * intensity;

        drawSlenderBlade(ctx, gx, gy, pend + Math.PI * 0.5 + 0.50, unit * 0.026, 1, 0.45, garAlpha * 0.8);
        drawSlenderBlade(ctx, gx, gy, pend + Math.PI * 0.5 - 0.50, unit * 0.024, -1, 0.42, garAlpha * 0.75);

        if (bl.isFern && botSprites && botSprites[SP_FERN]) {
          const sp = botSprites[SP_FERN];
          const sc = (bl.size * unit) / sp.cellMax;
          ctx.save();
          ctx.globalAlpha = garAlpha * 0.86;
          ctx.translate(fx, fy);
          ctx.rotate(pend * 0.8 + Math.PI * 0.75 * gar.side);
          ctx.scale(bl.flip * sc, sc);
          ctx.drawImage(sp.canvas, -sp.cx, -sp.cy);
          ctx.restore();
        } else if (bloomSprites) {
          const stagePos = 1.5 + 1.5 * Math.sin(t * bl.openSpeed + bl.openPhase);
          ctx.save();
          ctx.translate(fx, fy);
          drawBloomingFlower(ctx, bl.bloomRow, stagePos, bl.size * unit, bl.flip, pend * 0.82, garAlpha, 0);
          ctx.restore();
        }
      }
    }
    ctx.restore();

    // -----------------------------------------------------------------------
    // PASS 5: FOREGROUND CHIAROSCURO BLOOMS (LAYER 2) + RAPID MICRO-WILDFLOWER CARPET!
    // -----------------------------------------------------------------------
    drawStemRange(layer2Start, stems.length, t, W, H, unit, intensity);
    drawMicroBlooms(t, W, H, intensity);

    // -----------------------------------------------------------------------
    // PASS 6: CELESTIAL LUNA MOTHS, DRIFTING PETALS & JEWEL SONGBIRD
    // -----------------------------------------------------------------------
    for (let i = 0; i < moths.length; i++) {
      drawLunaMoth(ctx, moths[i], t, W, H, intensity);
    }

    ctx.save();
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      const briefGust = sampleBriefGust(p.x, t, storyT);
      p.x += (p.vx + briefGust * 0.035) * dt;
      p.y += (p.vy + Math.sin(t * 1.4 + p.phase) * 0.009) * dt;
      p.rot += (p.vrot + briefGust * 1.1) * dt;
      if (p.x > 1.06) p.x = -0.05;
      if (p.x < -0.06) p.x = 1.05;
      if (p.y > 1.05) { p.y = -0.04; p.x = rnd(); }
      const px = p.x * W;
      const py = p.y * H;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(p.rot);
      if (p.kind === 'seed') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(255,244,214,${0.42 * p.alpha * intensity})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(0, -p.size * 1.5);
        for (let k = -2; k <= 2; k++) {
          ctx.moveTo(0, -p.size * 1.5);
          ctx.lineTo(k * p.size * 0.34, -p.size * 2.1);
        }
        ctx.stroke();
        ctx.fillStyle = `rgba(255,235,178,${0.82 * p.alpha * intensity})`;
        ctx.beginPath();
        ctx.arc(0, 0, 1.2, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(${p.col},${0.56 * p.alpha * intensity})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.90, p.size * 0.42, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    if (birdState.visible && birdSprites && birdSprites[birdState.frame]) {
      const bsp = birdSprites[birdState.frame];
      const birdSizePx = clamp(unit * 0.122, 66, 134);
      const bScale = birdSizePx / Math.max(bsp.w, bsp.h);
      const bx = birdState.x * W;
      const by = birdState.y * H;

      if (emberStamps) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.28 * intensity;
        const hr = birdSizePx * 0.65;
        ctx.drawImage(emberStamps.bokehGold, bx - hr, by - hr, hr * 2, hr * 2);
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = clamp(intensity * 1.02, 0, 1);
      ctx.translate(bx, by);
      ctx.scale(birdState.facing, 1);
      ctx.rotate(birdState.rot);
      ctx.scale(bScale, bScale);
      ctx.drawImage(bsp.canvas, -bsp.cx, -bsp.cy);
      ctx.restore();
    }

    if (songRings.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = songRings.length - 1; i >= 0; i--) {
        const sr = songRings[i];
        sr.age += dt;
        if (sr.age >= sr.life) { songRings.splice(i, 1); continue; }
        const u = sr.age / sr.life;
        const rad = (0.014 + u * 0.088) * unit;
        const al = Math.sin(u * Math.PI) * (1 - u * 0.55) * 0.56 * intensity;
        ctx.strokeStyle = `rgba(255, 228, 152, ${al})`;
        ctx.lineWidth = 1.2 * (1 - u * 0.5);
        ctx.beginPath();
        ctx.arc(sr.x * W, sr.y * H, rad, -0.72, 0.72);
        ctx.stroke();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // PASS 7: FOREGROUND ORGANIC GLOWING EMBERS ("GLOEIENDE FONKJES") + BIRD SPARKS
    // -----------------------------------------------------------------------
    drawEmbers(false, t, dt, W, H, intensity);

    if (sparks.length > 0 && emberStamps) {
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
        const sx = sp.x * W;
        const sy = sp.y * H;
        const r = sp.r * (1 - u * 0.42);
        const stamp = emberStamps[sp.tone] || emberStamps.ivory;
        ctx.globalAlpha = al;
        ctx.drawImage(stamp, sx - r, sy - r, r * 2, r * 2);
      }
      ctx.restore();
    }
  }

  return {
    loadAssets,
    setPointer,
    render,
  };
}
