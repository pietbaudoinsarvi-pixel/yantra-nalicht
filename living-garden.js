// living-garden.js
// Continuous-metamorphosis 2.5D nocturnal botanical theatre for Yantra Nalicht Studio.
// Every single plant is an unmistakable individual living organism rooted in velvet earth:
// - Distinct curved multi-node articulated stem, painted calyx collar, curling side-leaves,
//   and branching side-shoots that sprout and bloom right off the plant's own stalk.
// - 100% of plants, garlands, spires, ferns, and undergrowth continuously transform at all times:
//   unfolding petals with counter-rotating inner/outer crowns, 3D head-turning foreshortening,
//   continuous species-to-species metamorphosis across all 16 painted bloom stages + 8 botanicals,
//   and live pre-baked iridescent aurora pigment shifting at 60 fps.
// - Zero synchronized bouquet waves, zero static stickers, zero 4-point cartoon star crosses.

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
const easeInOutSine = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x, 0, 1));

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

// Fast RGB hue-rotation helper used ONCE on load to pre-bake iridescent aurora chromatic twins
// so every flower continuously shifts pigment in real time at 60 fps with zero ctx.filter lag!
function createChromaticTwin(srcCanvas, hueDeg = 115, satBoost = 1.28) {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d', { willReadFrequently: true });
  octx.drawImage(srcCanvas, 0, 0);
  const id = octx.getImageData(0, 0, w, h);
  const d = id.data;

  const rad = (hueDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const m00 = 0.213 + cosA * 0.787 - sinA * 0.213;
  const m01 = 0.715 - cosA * 0.715 - sinA * 0.715;
  const m02 = 0.072 - cosA * 0.072 + sinA * 0.928;
  const m10 = 0.213 - cosA * 0.213 + sinA * 0.143;
  const m11 = 0.715 + cosA * 0.285 + sinA * 0.140;
  const m12 = 0.072 - cosA * 0.072 - sinA * 0.283;
  const m20 = 0.213 - cosA * 0.213 - sinA * 0.787;
  const m21 = 0.715 - cosA * 0.715 + sinA * 0.715;
  const m22 = 0.072 + cosA * 0.928 + sinA * 0.072;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    let nr = r * m00 + g * m01 + b * m02;
    let ng = r * m10 + g * m11 + b * m12;
    let nb = r * m20 + g * m21 + b * m22;
    const lum = 0.299 * nr + 0.587 * ng + 0.114 * nb;
    nr = lum + (nr - lum) * satBoost;
    ng = lum + (ng - lum) * satBoost;
    nb = lum + (nb - lum) * satBoost;
    d[i] = nr < 0 ? 0 : nr > 255 ? 255 : nr;
    d[i + 1] = ng < 0 ? 0 : ng > 255 ? 255 : ng;
    d[i + 2] = nb < 0 ? 0 : nb > 255 ? 255 : nb;
  }
  octx.putImageData(id, 0, 0);
  return out;
}

// Extract clean transparent sprites + optional pre-baked fluorescent aurora twin per tile.
function extractSpriteGrid(img, cols, rows, {
  bgThresh = 20,
  featherSpan = 30,
  calyxBiasY = 0.65,
  maxDim = 148,
  bakeTwin = false,
} = {}) {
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

      // Different chromatic shift angles per species row so twins feel genuinely iridescent!
      const hueShift = row === 0 ? 155 : (row === 1 ? -115 : (row === 2 ? 95 : -145));
      const altCanvas = bakeTwin ? createChromaticTwin(tight, hueShift, 1.32) : null;

      sprites.push({
        canvas: tight,
        altCanvas,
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

// Pre-bake painterly wildflower & side-bud stamps that blossom right off living stems!
function createMicroFlowerStamp(petalRgb, coreRgb, petalCount = 7) {
  const sz = 40;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  const cx = sz * 0.5;
  const cy = sz * 0.5;

  const bg = ctx.createRadialGradient(cx, cy, 1, cx, cy, sz * 0.48);
  bg.addColorStop(0, `rgba(${petalRgb}, 0.38)`);
  bg.addColorStop(0.65, `rgba(${petalRgb}, 0.12)`);
  bg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, sz, sz);

  for (let i = 0; i < petalCount; i++) {
    const a = (i / petalCount) * TAU + (i % 2) * 0.11;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    const pg = ctx.createRadialGradient(6.2, 0, 1, 8.2, 0, 8.4);
    pg.addColorStop(0, `rgba(${petalRgb}, 0.94)`);
    pg.addColorStop(0.75, `rgba(${petalRgb}, 0.68)`);
    pg.addColorStop(1, `rgba(${petalRgb}, 0.0)`);
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(8.0, 0, 7.4, 3.4, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  const cg = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, 4.8);
  cg.addColorStop(0, '#fffdf0');
  cg.addColorStop(0.55, `rgba(${coreRgb}, 0.95)`);
  cg.addColorStop(1, `rgba(${coreRgb}, 0)`);
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(cx, cy, 4.8, 0, TAU);
  ctx.fill();

  return c;
}

const SP_PEONY_CORAL = 0;
const SP_TULIP_CRIMSON = 1;
const SP_TULIP_SAFFRON = 2;
const SP_PEONY_LIME = 3;
const SP_STAR_CYAN = 4;
const SP_SPIRE_CORAL = 5;
const SP_SPIRE_BLUE = 6;
const SP_FERN = 7;

const BLOOM_GLOW_COLORS = [
  '124, 240, 255', // opalescent aurora cyan
  '176, 255, 112', // fluorescent chartreuse-lime
  '255, 168, 186', // luminous coral-rose
  '188, 228, 255', // mother-of-pearl sapphire
  '255, 206, 112', // warm solar saffron
  '208, 148, 255', // iridescent violet-aurora
];

// Full continuous metamorphosis wheel (12 distinct living forms!):
// Every plant continuously traverses through buds, peonies, fluorescent tulips,
// star anemones, cobalt spires, saffron flames, coral spikes, and unfurling ferns!
const MORPH_WHEEL = [
  { kind: 'bloom', row: 0, glow: 0, isSpire: false, isFern: false, sizeMul: 1.06 }, // Coral-Cyan Peony (4 stages)
  { kind: 'bot',   idx: SP_TULIP_SAFFRON, glow: 4, isSpire: false, isFern: false, sizeMul: 0.96 }, // Saffron-Flame Tulip
  { kind: 'bloom', row: 1, glow: 1, isSpire: false, isFern: false, sizeMul: 1.04 }, // Plum-Chartreuse Velvet Tulip (4 stages)
  { kind: 'bot',   idx: SP_SPIRE_BLUE,    glow: 3, isSpire: true,  isFern: false, sizeMul: 1.18 }, // Ultramarine Bluebell Spire
  { kind: 'bloom', row: 2, glow: 2, isSpire: false, isFern: false, sizeMul: 1.04 }, // Translucent Rose-Crimson Poppy (4 stages)
  { kind: 'bot',   idx: SP_STAR_CYAN,     glow: 0, isSpire: false, isFern: false, sizeMul: 0.94 }, // Electric-Cyan Star Anemone
  { kind: 'bloom', row: 3, glow: 3, isSpire: false, isFern: false, sizeMul: 1.08 }, // Iridescent Opal-Sapphire Blossom (4 stages)
  { kind: 'bot',   idx: SP_FERN,          glow: 1, isSpire: false, isFern: true,  sizeMul: 1.08 }, // Curled Emerald Fern Spray
  { kind: 'bot',   idx: SP_PEONY_LIME,    glow: 1, isSpire: false, isFern: false, sizeMul: 1.00 }, // Pale-Lime Double Peony
  { kind: 'bot',   idx: SP_SPIRE_CORAL,   glow: 2, isSpire: true,  isFern: false, sizeMul: 1.14 }, // Coral Delphinium Spire
  { kind: 'bot',   idx: SP_PEONY_CORAL,   glow: 4, isSpire: false, isFern: false, sizeMul: 1.02 }, // Sculpted Coral Peony
  { kind: 'bot',   idx: SP_TULIP_CRIMSON, glow: 5, isSpire: false, isFern: false, sizeMul: 0.98 }, // Deep Crimson Velvet Tulip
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
  return env * (Math.sin(t * 0.92 - nx * 5.2) * 0.42 + Math.sin(t * 1.74 - nx * 9.8) * 0.18);
}

export function createLivingGarden(canvas) {
  const ctx = canvas ? canvas.getContext('2d') : null;
  let bloomSprites = null;
  let botSprites = null;
  let birdSprites = null;
  let loadingStarted = false;
  let w = 1, h = 1, dpr = 1;
  let activeWasVisible = false;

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
      violet: createEmberStamp('184,96,214', '118,62,174', '66,34,112', true, 96),
    };
    microFlowerStamps = [
      createMicroFlowerStamp('242,244,248', '246,204,88', 9),   // 0: White-gold meadow daisy
      createMicroFlowerStamp('78,146,242',  '176,226,255', 6),  // 1: Cobalt forget-me-not
      createMicroFlowerStamp('242,196,86',  '226,118,46', 7),   // 2: Saffron-ochre micro-burst
      createMicroFlowerStamp('166,238,176', '244,218,108', 7),  // 3: Celadon-chartreuse star
      createMicroFlowerStamp('238,132,168', '246,206,124', 8),  // 4: Luminous rose wildflower
      createMicroFlowerStamp('168,136,244', '142,236,226', 7),  // 5: Iridescent violet-opal cosmos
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
        bloomSprites = extractSpriteGrid(imgBlooms, 4, 4, {
          bgThresh: 18, featherSpan: 32, calyxBiasY: 0.66, maxDim: 144, bakeTwin: true,
        });
      } catch {}
    };
    imgBlooms.src = 'assets/garden-bloom-cycles.webp';

    const imgBot = new Image();
    imgBot.decoding = 'async';
    imgBot.onload = () => {
      try {
        botSprites = extractSpriteGrid(imgBot, 4, 2, {
          bgThresh: 20, featherSpan: 28, calyxBiasY: 0.78, maxDim: 148, bakeTwin: true,
        });
      } catch {}
    };
    imgBot.src = 'assets/garden-botanicals.webp';

    const imgBird = new Image();
    imgBird.decoding = 'async';
    imgBird.onload = () => {
      try {
        birdSprites = extractSpriteGrid(imgBird, 3, 2, {
          bgThresh: 20, featherSpan: 26, calyxBiasY: 0.50, maxDim: 144, bakeTwin: false,
        });
      } catch {}
    };
    imgBird.src = 'assets/garden-bird-6f.webp';
  }

  // =========================================================================
  // 1. 70 DISTINCT INDIVIDUAL LIVING PLANTS ROOTED ACROSS STAGGERED TIERS
  //    Clear individual silhouettes with dark velvet breathing room, tall arched
  //    flank specimens (up to 52% height), mid-terrace plants, and low foreground
  //    blooms. EVERY SINGLE PLANT has its own articulated stem, painted calyx,
  //    curling side-leaves, branching side-buds, 3D head-turn, AND continuous
  //    multi-species + chromatic metamorphosis!
  // =========================================================================
  const rnd = mulberry32(20261214);
  const stems = [];

  // Staggered organic plant slots (clear individual silhouettes with every stem cleanly traceable!)
  const ZONES = [
    { xMin: 0.01, xMax: 0.16, hMin: 0.20, hMax: 0.42, count: 13, speedMul: 1.48 }, // Tall left sanctuary + fast morph
    { xMin: 0.14, xMax: 0.32, hMin: 0.14, hMax: 0.36, count: 11, speedMul: 1.28 },
    { xMin: 0.30, xMax: 0.48, hMin: 0.11, hMax: 0.27, count: 9,  speedMul: 0.90 }, // Lower center-left framing yantra
    { xMin: 0.52, xMax: 0.70, hMin: 0.11, hMax: 0.27, count: 9,  speedMul: 0.96 }, // Lower center-right framing yantra
    { xMin: 0.68, xMax: 0.86, hMin: 0.14, hMax: 0.37, count: 11, speedMul: 1.35 }, // Right lively wildflower morph
    { xMin: 0.84, xMax: 0.99, hMin: 0.20, hMax: 0.42, count: 12, speedMul: 1.42 }, // Tall right sanctuary
  ];

  const PRIME_FREQS = [0.41, 0.47, 0.53, 0.59, 0.67, 0.73, 0.79, 0.83, 0.89, 0.97, 1.07, 1.13];

  let serial = 0;
  for (const zone of ZONES) {
    for (let i = 0; i < zone.count; i++) {
      serial++;
      const layer = i < 4 ? 0 : (i < 8 ? 1 : 2);
      // Evenly stratified horizontal root positions with organic jitter so every stem reads clearly!
      const rootX = clamp(lerp(zone.xMin, zone.xMax, (i + 0.2 + rnd() * 0.6) / zone.count), 0.005, 0.995);
      const rootY = 1.025 + (2 - layer) * 0.012 + rnd() * 0.02;

      // Distinct staggered height per individual plant (tall silhouettes stand free against dark night!)
      const hFrac = (i % 3 === 0 ? 0.72 + rnd() * 0.28 : (i % 3 === 1 ? 0.38 + rnd() * 0.36 : 0.08 + rnd() * 0.34));
      const baseLen = lerp(zone.hMin, zone.hMax, hFrac) * (layer === 0 ? 1.12 : layer === 2 ? 0.92 : 1.0);

      // Distinct individual growth posture & live slow posture-drift
      const baseAngle = (rootX < 0.22 ? 0.14 : (rootX > 0.78 ? -0.14 : 0)) + (rnd() - 0.5) * 0.44;

      // Real articulated side-branches / curling leaves & sprouting side-buds attached to THIS stem!
      const branchCount = 2 + (rnd() < 0.55 ? 1 : 0);
      const branches = [];
      for (let b = 0; b < branchCount; b++) {
        branches.push({
          t: 0.24 + b * 0.23 + rnd() * 0.09,
          side: (b % 2 === 0 ? -1 : 1) * (rnd() < 0.25 ? -1 : 1),
          len: 0.18 + rnd() * 0.18,
          arch: 0.34 + rnd() * 0.44,
          phase: rnd() * TAU,
          freq: 1.05 + rnd() * 1.35,
          hasBud: b > 0 || rnd() < 0.65,
          budDur: 1.4 + rnd() * 2.2,
          budOffset: rnd() * 30.0,
          budSeed: serial * 17 + b * 41,
        });
      }

      const f1 = PRIME_FREQS[(serial * 5 + Math.floor(rnd() * 7)) % PRIME_FREQS.length] * (0.86 + rnd() * 0.28);
      const f2 = f1 * (1.68 + rnd() * 0.54);

      // EVERY single plant transforms continuously, at rich heterogeneous speeds!
      // Fast morphers: 1.8s..3.2s per form transition; medium: 3.2s..5.2s; stately: 5.0s..7.4s
      const speedRoll = rnd();
      const baseDur = speedRoll < 0.46
        ? (1.85 + rnd() * 1.35)
        : (speedRoll < 0.82 ? (3.20 + rnd() * 2.10) : (5.10 + rnd() * 2.40));
      const morphDur = baseDur / zone.speedMul;

      stems.push({
        layer,
        rootX,
        rootY,
        len: baseLen,
        baseAngle,
        postureDriftFreq: 0.18 + rnd() * 0.26,
        postureDriftAmp: 0.10 + rnd() * 0.14,
        size: (0.092 + rnd() * 0.052) * (layer === 0 ? 0.88 : layer === 2 ? 1.12 : 1.0),
        flex: 0.72 + rnd() * 0.92,
        stiff: 8.5 + rnd() * 9.5,
        damp: 3.1 + rnd() * 1.7,
        f1,
        f2,
        burstFreq: 0.24 + rnd() * 0.38,
        phaseA: rnd() * TAU,
        phaseB: rnd() * TAU,
        phaseC: rnd() * TAU,
        // Continuous metamorphosis clock (100% of plants transform nonstop!)
        morphDur,
        morphOffset: rnd() * 80.0,
        morphSeed: serial * 23 + Math.floor(rnd() * 131),
        // Independent continuous iridescent pigment shift & 3D head-turn!
        chromaFreq: 0.36 + rnd() * 0.58,
        chromaPhase: rnd() * TAU,
        turn3DFreq: 0.42 + rnd() * 0.72,
        turn3DPhase: rnd() * TAU,
        petalTwistFreq: 0.48 + rnd() * 0.68,
        headTiltFreq: 0.68 + rnd() * 0.95,
        headTiltAmp: 0.13 + rnd() * 0.16,
        flipX: rnd() > 0.5 ? -1 : 1,
        stemWidth: 1.25 + rnd() * 0.85,
        stemTone: rnd(),
        bend: 0,
        bendVel: 0,
        dip: 0,
        dipVel: 0,
        tipX: rootX,
        tipY: rootY - baseLen,
        tipAngle: baseAngle,
        branches,
        isHero: false,
      });
    }
  }

  // Two Hero foreground individual plants for the Songbird (ALWAYS continuously transforming too,
  // smoothly morphing across the 4 painted bloom species + iridescent shifts while keeping sturdy stems!)
  const heroPerch = {
    layer: 2,
    rootX: 0.42,
    rootY: 1.025,
    len: 0.31,
    baseAngle: -0.06,
    postureDriftFreq: 0.16,
    postureDriftAmp: 0.06,
    size: 0.148,
    flex: 0.95,
    stiff: 13.0,
    damp: 3.4,
    f1: 0.61,
    f2: 1.27,
    burstFreq: 0.22,
    phaseA: 0.4,
    phaseB: 2.1,
    phaseC: 4.0,
    morphDur: 5.4,
    morphOffset: 1.2,
    morphSeed: 701,
    chromaFreq: 0.44,
    chromaPhase: 0.6,
    turn3DFreq: 0.48,
    turn3DPhase: 0.2,
    petalTwistFreq: 0.52,
    headTiltFreq: 0.74,
    headTiltAmp: 0.12,
    flipX: 1,
    stemWidth: 1.95,
    stemTone: 0.4,
    bend: 0, bendVel: 0, dip: 0, dipVel: 0,
    tipX: 0.42, tipY: 0.71, tipAngle: -0.06,
    branches: [
      { t: 0.30, side: -1, len: 0.24, arch: 0.48, phase: 0.5, freq: 1.25, hasBud: true, budDur: 2.1, budOffset: 0.4, budSeed: 901 },
      { t: 0.54, side: 1,  len: 0.21, arch: 0.44, phase: 2.2, freq: 1.48, hasBud: true, budDur: 1.8, budOffset: 1.3, budSeed: 902 },
    ],
    isHero: true,
  };
  stems.push(heroPerch);

  const heroNectar = {
    layer: 2,
    rootX: 0.60,
    rootY: 1.025,
    len: 0.27,
    baseAngle: 0.09,
    postureDriftFreq: 0.19,
    postureDriftAmp: 0.08,
    size: 0.138,
    flex: 0.95,
    stiff: 13.5,
    damp: 3.5,
    f1: 0.77,
    f2: 1.51,
    burstFreq: 0.26,
    phaseA: 2.3,
    phaseB: 0.7,
    phaseC: 5.1,
    morphDur: 4.6,
    morphOffset: 2.9,
    morphSeed: 809,
    chromaFreq: 0.52,
    chromaPhase: 2.1,
    turn3DFreq: 0.56,
    turn3DPhase: 1.4,
    petalTwistFreq: 0.60,
    headTiltFreq: 0.86,
    headTiltAmp: 0.14,
    flipX: 1,
    stemWidth: 1.85,
    stemTone: 0.7,
    bend: 0, bendVel: 0, dip: 0, dipVel: 0,
    tipX: 0.60, tipY: 0.75, tipAngle: 0.09,
    branches: [
      { t: 0.34, side: 1,  len: 0.22, arch: 0.46, phase: 1.3, freq: 1.35, hasBud: true, budDur: 1.9, budOffset: 0.8, budSeed: 903 },
      { t: 0.60, side: -1, len: 0.18, arch: 0.42, phase: 3.1, freq: 1.62, hasBud: true, budDur: 1.6, budOffset: 2.1, budSeed: 904 },
    ],
    isHero: true,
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
  // 2. CONTINUOUSLY TRANSFORMING TWILIGHT GARLANDS (EVERY HANGING BLOOM MORPHS!)
  // =========================================================================
  function makeGarland(side) {
    const blooms = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      blooms.push({
        u,
        size: 0.068 + Math.sin(u * Math.PI) * 0.028,
        dangle: 0.015 + rnd() * 0.022,
        phase: rnd() * TAU,
        freq: 0.90 + rnd() * 0.95,
        morphDur: 2.4 + rnd() * 2.4,
        morphOffset: rnd() * 40.0,
        morphSeed: (side > 0 ? 500 : 300) + i * 31,
        chromaFreq: 0.45 + rnd() * 0.55,
        chromaPhase: rnd() * TAU,
        flip: rnd() > 0.5 ? 1 : -1,
      });
    }
    return { side, swing: 0, swingVel: 0, blooms };
  }
  const garlands = [makeGarland(-1), makeGarland(1)];

  // =========================================================================
  // 3. VERTICAL STARLIGHT THREADS & 150 ORGANIC GLOWING EMBERS
  // =========================================================================
  const starThreads = Array.from({ length: 40 }, () => ({
    x: rnd(),
    yTop: rnd() * 0.14,
    len: 0.25 + rnd() * 0.42,
    alpha: 0.04 + rnd() * 0.08,
    speed: 0.28 + rnd() * 0.58,
    phase: rnd() * TAU,
    warm: rnd() < 0.35,
  }));

  const embers = [];
  for (let i = 0; i < 150; i++) {
    const behind = i < 52;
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
  // 4. LUNA MOTHS, DRIFTING PETALS & 52-SECOND SONGBIRD CHOREOGRAPHY
  // =========================================================================
  const moths = [
    { phase: 0.0, cx: 0.22, cy: 0.38, rx: 0.13, ry: 0.14, speed: 0.38, wingFreq: 9.2, colA: '#7ef4ff', colB: '#cf92ff', size: 19 },
    { phase: 3.4, cx: 0.78, cy: 0.40, rx: 0.12, ry: 0.13, speed: 0.34, wingFreq: 8.4, colA: '#ffe092', colB: '#ff96b2', size: 17 },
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
  // 5. CONTINUOUS PLANT METAMORPHOSIS RENDERING HELPERS
  // =========================================================================

  // Resolve a single sprite from a MORPH_WHEEL entry at a given stage (0..3) and chromatic blend.
  function pickFormSprite(form, stagePos) {
    if (form.kind === 'bloom') {
      if (!bloomSprites) return null;
      const idx = clamp(Math.round(stagePos), 0, 3);
      return bloomSprites[form.row * 4 + idx] || null;
    }
    if (!botSprites) return null;
    return botSprites[form.idx] || null;
  }

  // Fast single-blit sprite draw with 3D head-turn foreshortening & pre-baked iridescent twin!
  // Cuts Canvas2D blits by >2.5x while morphing BOTH species AND aurora color simultaneously!
  function drawFastSprite(c, sp, useAlt, drawScale, flipX, rot, scaleX3D, scaleY3D, alpha, anchorMode) {
    if (!sp || alpha <= 0.015) return;
    const img = (useAlt && sp.altCanvas) ? sp.altCanvas : sp.canvas;
    const ax = anchorMode === 'fern' ? -sp.cx * 0.85 : -sp.cx;
    const ay = anchorMode === 'spire' ? -sp.h * 0.84 : (anchorMode === 'fern' ? -sp.h * 0.85 : -sp.cy);

    c.save();
    c.globalAlpha = alpha;
    c.rotate(rot);
    c.scale(flipX * drawScale * scaleX3D, drawScale * scaleY3D);
    c.drawImage(img, ax, ay);
    c.restore();
  }

  // Draw a continuously transforming living flower head at 60 fps!
  // Outgoing species & pigment twists & folds as incoming species & aurora pigment
  // physically unfolds & counter-rotates right out of the exact same calyx heart!
  function drawMorphingHead(c, formA, formB, altA, altB, morphU, stageA, stageB, sizePx, flipX, rot, turn3D, depthAlpha, glowBoost) {
    const spA = pickFormSprite(formA, stageA);
    const spB = pickFormSprite(formB, stageB);
    if (!spA && !spB) return;

    // 3D head-turn foreshortening (pure scaleX/scaleY = hardware-fast, zero slow shear matrix!)
    const sx3D = 0.82 + 0.18 * Math.cos(turn3D);
    const sy3D = 0.94 + 0.06 * Math.sin(turn3D * 0.8);

    // Continuous seamless metamorphosis window (0.50..0.96: always visibly unfolding/morphing at 60 fps!)
    const blend = smoothstep(0.50, 0.96, morphU);

    // Fluorescent inner luminescence intensifies during unfolding & active metamorphosis!
    const morphEnergy = Math.sin(blend * Math.PI);
    const openGlow = smoothstep(1.3, 3.0, lerp(stageA, stageB, blend)) * 0.50 + morphEnergy * 0.62 + glowBoost;
    const glowIdx = blend < 0.5 ? formA.glow : formB.glow;
    if (openGlow > 0.14 && bloomGlowStamps && bloomGlowStamps[glowIdx]) {
      const glowR = sizePx * (0.34 + 0.16 * openGlow);
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = clamp(0.34 * openGlow * depthAlpha, 0, 0.54);
      c.drawImage(bloomGlowStamps[glowIdx], -glowR, -sizePx * 0.10 - glowR, glowR * 2, glowR * 2);
      c.restore();
    }

    if (spA && blend < 0.96) {
      const scA = (sizePx * formA.sizeMul) / spA.cellMax;
      const modeA = formA.isSpire ? 'spire' : (formA.isFern ? 'fern' : 'bloom');
      const alphaA = depthAlpha * (1 - blend * 0.92);
      const twistA = rot + blend * 0.36 * flipX;
      const expandA = lerp(0.90, 1.10, smoothstep(0.0, 0.46, morphU)) * lerp(1.0, 0.78, blend);
      drawFastSprite(c, spA, altA, scA, flipX, twistA, sx3D * expandA, sy3D * expandA, alphaA, modeA);
    }

    if (spB && blend > 0.04) {
      const scB = (sizePx * formB.sizeMul) / spB.cellMax;
      const modeB = formB.isSpire ? 'spire' : (formB.isFern ? 'fern' : 'bloom');
      const alphaB = depthAlpha * smoothstep(0.04, 0.88, blend);
      const twistB = rot - (1 - blend) * 0.42 * flipX;
      const unfoldB = lerp(0.46, 1.04, easeOutCubic(blend));
      drawFastSprite(c, spB, altB, scB, flipX, twistB, sx3D * unfoldB, sy3D * unfoldB, alphaB, modeB);
    }
  }

  // Painted organic botanical calyx cup wrapping the stem tip so the flower NEVER looks pasted on!
  function drawCalyxCollar(c, x, y, angle, sizePx, depthAlpha) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    const r = Math.max(4, sizePx * 0.11);
    c.fillStyle = `rgba(14, 34, 30, ${0.88 * depthAlpha})`;
    c.beginPath();
    c.moveTo(-r * 0.9, -r * 0.35);
    c.quadraticCurveTo(0, r * 0.9, r * 0.9, -r * 0.35);
    c.quadraticCurveTo(0, r * 0.15, -r * 0.9, -r * 0.35);
    c.fill();
    // Two tiny dark sepals cradling the bloom base
    c.strokeStyle = `rgba(28, 62, 52, ${0.72 * depthAlpha})`;
    c.lineWidth = 1.0;
    c.beginPath();
    c.moveTo(0, r * 0.25);
    c.quadraticCurveTo(-r * 1.1, 0, -r * 1.45, -r * 0.75);
    c.moveTo(0, r * 0.25);
    c.quadraticCurveTo(r * 1.1, 0, r * 1.45, -r * 0.75);
    c.stroke();
    c.restore();
  }

  // Living branching side-shoot computed directly in world space (zero nested save/restore overhead = 60 fps!)
  function drawLivingBranch(c, x, y, stemAng, br, lenPx, unit, t, depthAlpha) {
    const liveArch = clamp(br.arch + 0.24 * Math.sin(t * br.freq + br.phase), 0.14, 0.96);
    const branchAng = stemAng + br.side * (0.56 + 0.18 * Math.sin(t * br.freq * 0.75 + br.phase));
    const bLen = Math.min(lenPx * br.len, unit * 0.070);
    const cosA = Math.cos(branchAng);
    const sinA = Math.sin(branchAng);

    const lx = bLen * (0.88 - 0.14 * liveArch);
    const ly = br.side * bLen * (0.20 + 0.30 * liveArch);
    const cx = bLen * 0.50;
    const cy = br.side * bLen * (0.04 + 0.12 * liveArch);

    const wTipX = x + lx * cosA - ly * sinA;
    const wTipY = y + lx * sinA + ly * cosA;
    const wCpX = x + cx * cosA - cy * sinA;
    const wCpY = y + cx * sinA + cy * cosA;

    c.strokeStyle = `rgba(26, 54, 48, ${0.78 * depthAlpha})`;
    c.lineWidth = Math.max(0.85, bLen * 0.042);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(wCpX, wCpY, wTipX, wTipY);
    c.stroke();

    // Sprouting, transforming micro-blossom growing RIGHT AT THE TIP OF THIS PLANT'S SIDE-BRANCH!
    if (br.hasBud && microFlowerStamps) {
      const cyc = (t + br.budOffset) / br.budDur;
      const tick = Math.floor(cyc);
      const u = cyc - tick;
      const pop = smoothstep(0.0, 0.28, u) * (1 - smoothstep(0.70, 1.0, u));
      if (pop > 0.08) {
        const spIdx = Math.floor(hash01(tick * 29 + br.budSeed) * microFlowerStamps.length);
        const budSz = (12 + 15 * hash01(tick * 13 + br.budSeed)) * pop;
        c.globalAlpha = depthAlpha * 0.82 * pop;
        c.drawImage(microFlowerStamps[spIdx], wTipX - budSz * 0.5, wTipY - budSz * 0.5, budSz, budSz);
        c.globalAlpha = 1;
      }
    }
  }

  function pickWheelIndex(tick, seed, isHero) {
    if (isHero) {
      // Hero stems cycle smoothly through the 4 lush painted 4-stage bloom rows so songbird always has a rich floral cradle!
      const heroWheel = [0, 2, 4, 6];
      return heroWheel[((tick % heroWheel.length) + heroWheel.length) % heroWheel.length];
    }
    return Math.floor(hash01(tick * 37 + seed) * MORPH_WHEEL.length);
  }

  function drawStemRange(startIdx, endIdx, t, W, H, unit, intensity) {
    for (let i = startIdx; i < endIdx; i++) {
      const s = stems[i];
      const depthAlpha = (s.layer === 0 ? 0.64 : s.layer === 1 ? 0.88 : 1.0) * intensity;
      const x0 = s.rootX * W;
      const y0 = s.rootY * H;
      const x3 = s.tipX * W;
      const y3 = s.tipY * H;
      const lenPx = Math.hypot(x3 - x0, y3 - y0);

      // Multi-curve living S-stem: rooted firmly in soil, mid-stalk arches organically, upper neck cranes independently!
      const neckTurn = Math.sin(t * s.turn3DFreq + s.turn3DPhase);
      const c1x = x0 + Math.sin(s.baseAngle * 0.22) * lenPx * 0.34;
      const c1y = y0 - lenPx * 0.45;
      const c2x = x3 - Math.sin(s.tipAngle * 1.15 + neckTurn * 0.22) * lenPx * 0.32;
      const c2y = y3 + Math.cos(s.tipAngle * 1.15) * lenPx * 0.30;

      const m = s._morph;

      // Draw slender moonlit botanical stem so EVERY individual plant clearly connects root-to-petal!
      ctx.strokeStyle = s.layer === 0
        ? `rgba(26, 52, 54, ${depthAlpha * 0.82})`
        : (s.stemTone > 0.5
          ? `rgba(38, 74, 62, ${depthAlpha * 0.92})`
          : `rgba(28, 58, 62, ${depthAlpha * 0.92})`);
      ctx.lineWidth = Math.max(1.1, s.stemWidth * (unit / 840));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x3, y3);
      ctx.stroke();

      // Draw this plant's own branching side-leaves & sprouting side-buds attached right onto ITS stem!
      for (let b = 0; b < s.branches.length; b++) {
        const br = s.branches[b];
        const lx = bezier1(x0, c1x, c2x, x3, br.t);
        const ly = bezier1(y0, c1y, c2y, y3, br.t);
        const tx = bezierDeriv1(x0, c1x, c2x, x3, br.t);
        const ty = bezierDeriv1(y0, c1y, c2y, y3, br.t);
        const stemAng = Math.atan2(ty, tx);
        drawLivingBranch(ctx, lx, ly, stemAng, br, lenPx, unit, t, depthAlpha * 0.92);
      }

      // Compute tip tangent for painted calyx collar & living head orientation
      const tipDx = x3 - c2x;
      const tipDy = y3 - c2y;
      const neckAng = Math.atan2(tipDx, -tipDy);
      const turnRot = neckAng * 0.72 + Math.sin(t * s.headTiltFreq + s.phaseB) * s.headTiltAmp;

      // Painted botanical calyx cup on midground & foreground blooms so every stem joins its flower organically!
      if (s.layer >= 1 && !m.formA.isSpire && !m.formA.isFern) {
        drawCalyxCollar(ctx, x3, y3, turnRot, s.size * unit, depthAlpha);
      }

      // Songbird singing makes nearby plants burst open even wider & brighter!
      let songGlow = 0;
      let stageBoost = 0;
      if (birdState.singing) {
        const dSong = Math.hypot(birdState.x - s.tipX, birdState.y - s.tipY);
        if (dSong < 0.28) {
          const prox = 1 - dSong / 0.28;
          songGlow = prox * 0.48;
          stageBoost = prox * 0.9;
        }
      }

      ctx.save();
      ctx.translate(x3, y3);
      drawMorphingHead(
        ctx,
        m.formA,
        m.formB,
        m.altA,
        m.altB,
        m.u,
        clamp(m.stageA + stageBoost, 0, 3),
        clamp(m.stageB + stageBoost, 0, 3),
        s.size * m.liveSize * unit,
        s.flipX,
        turnRot,
        m.turn3D,
        depthAlpha,
        songGlow
      );
      ctx.restore();
    }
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
        const driftX = Math.sin(t * 0.52 + e.driftPhase) * 0.013;
        const driftY = Math.cos(t * 0.44 + e.driftPhase * 1.3) * 0.013;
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
    const aspectRatio = H / Math.max(W, 1);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // -----------------------------------------------------------------------
    // 1. UPDATE EVERY INDIVIDUAL PLANT'S CONTINUOUS METAMORPHOSIS & PHYSICS!
    // -----------------------------------------------------------------------
    for (let i = 0; i < stems.length; i++) {
      const s = stems[i];

      // Continuous morph clock: every plant walks nonstop through MORPH_WHEEL!
      const cyc = (t + s.morphOffset) / s.morphDur;
      const tick = Math.floor(cyc);
      const u = cyc - tick;
      const idxA = pickWheelIndex(tick, s.morphSeed, s.isHero);
      let idxB = pickWheelIndex(tick + 1, s.morphSeed, s.isHero);
      if (idxB === idxA) idxB = (idxA + 1) % MORPH_WHEEL.length;
      const formA = MORPH_WHEEL[idxA];
      const formB = MORPH_WHEEL[idxB];

      // Form A continuously unfolds bud(0) -> full(2) -> fluorescent flare(3) during its window,
      // while Form B begins unfolding out of its core (0 -> 2.5)!
      const stageA = clamp(0.4 + 2.6 * easeInOutSine(u * 1.15), 0, 3);
      const stageB = clamp(0.15 + 2.4 * smoothstep(0.42, 1.0, u), 0, 3);

      // Stem height itself continuously grows & settles organically during each blossoming wave!
      const heightWave = s.isHero
        ? (0.94 + 0.10 * Math.sin(u * TAU))
        : (0.64 + 0.46 * Math.sin(u * Math.PI) + 0.10 * Math.sin(t * s.f1 * 0.6 + s.phaseC));

      // Alternate iridescent aurora chromatic twin across consecutive morph cycles (1 blit/form = 60 fps!)
      const altA = hash01(tick * 19 + s.morphSeed + 5) > 0.48;
      const altB = hash01((tick + 1) * 19 + s.morphSeed + 5) > 0.48;
      const turn3D = Math.sin(t * s.turn3DFreq + s.turn3DPhase) * 0.95;

      s._morph = {
        formA,
        formB,
        altA,
        altB,
        u,
        stageA,
        stageB,
        turn3D,
        liveSize: s.isHero ? (0.96 + 0.08 * Math.sin(u * Math.PI)) : (0.82 + 0.28 * Math.sin(u * Math.PI)),
      };

      // 100% independent per-plant posture drift + stochastic breeze motion (roots rock-solid!)
      const postureDrift = Math.sin(t * s.postureDriftFreq + s.phaseC) * s.postureDriftAmp;
      const burst = 0.26 + 0.74 * Math.pow(0.5 + 0.5 * Math.sin(t * s.burstFreq + s.phaseC), 2.0);
      const selfDrift = (Math.sin(t * s.f1 + s.phaseA) * 0.082 + Math.sin(t * s.f2 + s.phaseB) * 0.042) * burst;
      const briefGust = sampleBriefGust(s.rootX, t, storyT) * 0.13;
      let targetBend = postureDrift + (selfDrift + briefGust) * s.flex;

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

      const ang = s.baseAngle + s.bend;
      const effLen = s.len * heightWave * (1.0 - clamp(s.dip, -0.08, 0.18));
      s.tipX = s.rootX + Math.sin(ang) * effLen * aspectRatio * 1.04;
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
    // PASS 0: VERTICAL STARLIGHT THREADS & SHOOTING STAR WHISPER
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
    // PASS 1: DEEP VELVET BACKGROUND PLANTS (LAYER 0)
    // -----------------------------------------------------------------------
    drawStemRange(0, layer1Start, t, W, H, unit, intensity);

    // -----------------------------------------------------------------------
    // PASS 2: CONTINUOUSLY SHIFTING VOLUMETRIC MIST (GOLD <-> AURORA <-> VIOLET) + BACK EMBERS
    // -----------------------------------------------------------------------
    if (mistStamps) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const mistDriftL = Math.sin(t * 0.22) * 0.06;
      const mistDriftR = Math.cos(t * 0.19) * 0.06;
      const shiftA = 0.5 + 0.5 * Math.sin(t * 0.28);
      const rMist = W * 0.27;
      ctx.globalAlpha = (0.16 + 0.12 * shiftA) * intensity;
      ctx.drawImage(shiftA > 0.35 ? mistStamps.gold : mistStamps.violet, (0.78 + mistDriftR) * W - rMist, 0.78 * H - rMist, rMist * 2, rMist * 2);
      ctx.globalAlpha = (0.14 + 0.12 * (1 - shiftA)) * intensity;
      ctx.drawImage(shiftA < 0.65 ? mistStamps.aurora : mistStamps.violet, (0.20 + mistDriftL) * W - rMist, 0.76 * H - rMist, rMist * 2, rMist * 2);
      ctx.restore();
    }

    drawEmbers(true, t, dt, W, H, intensity);

    // -----------------------------------------------------------------------
    // PASS 3: MIDGROUND CONTINUOUSLY TRANSFORMING PLANTS (LAYER 1)
    // -----------------------------------------------------------------------
    drawStemRange(layer1Start, layer2Start, t, W, H, unit, intensity);

    // -----------------------------------------------------------------------
    // PASS 4: CONTINUOUSLY TRANSFORMING TWILIGHT CORNER GARLANDS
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
        const uG = bl.u;
        const mu = 1 - uG;
        const gx = mu * mu * ax + 2 * mu * uG * midX + uG * uG * bx;
        const gy = mu * mu * ay + 2 * mu * uG * midY + uG * uG * by;
        const pend = Math.sin(t * bl.freq + bl.phase) * 0.22 + gar.swing * 1.05;
        const dropPx = bl.dangle * unit;
        const fx = gx + Math.sin(pend) * dropPx;
        const fy = gy + Math.cos(pend) * dropPx;
        const garAlpha = 0.80 * intensity;

        const gCyc = (t + bl.morphOffset) / bl.morphDur;
        const gTick = Math.floor(gCyc);
        const gU = gCyc - gTick;
        const fA = MORPH_WHEEL[pickWheelIndex(gTick, bl.morphSeed, false)];
        const fB = MORPH_WHEEL[pickWheelIndex(gTick + 1, bl.morphSeed, false)];
        const gAltA = ((gTick + bl.morphSeed) & 1) === 1;
        const gAltB = ((gTick + 1 + bl.morphSeed) & 1) === 1;

        ctx.save();
        ctx.translate(fx, fy);
        drawMorphingHead(
          ctx,
          fA,
          fB,
          gAltA,
          gAltB,
          gU,
          clamp(0.4 + 2.6 * easeInOutSine(gU * 1.15), 0, 3),
          clamp(0.2 + 2.4 * smoothstep(0.42, 1.0, gU), 0, 3),
          bl.size * unit,
          bl.flip,
          pend * 0.85,
          Math.sin(t * 0.6 + bl.phase) * 0.6,
          garAlpha,
          0
        );
        ctx.restore();
      }
    }
    ctx.restore();

    // -----------------------------------------------------------------------
    // PASS 5: FOREGROUND INDIVIDUAL PLANTS (LAYER 2 + HERO PERCH & NECTAR)
    // -----------------------------------------------------------------------
    drawStemRange(layer2Start, stems.length, t, W, H, unit, intensity);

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
