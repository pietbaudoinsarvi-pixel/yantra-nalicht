// Shared zero-stall loader for the 16 pre-baked transparent RGBA nocturnal bloom sprites
// PLUS fast native-filter fluorescent bioluminescent transformation variants (Quantum Spirit style).
// Zero getImageData loops: every fluorescent variant is baked lazily in ~1ms via GPU-backed Canvas filter.

export const HERO_BLOOM_DEFS = [
  { id: 0,  src: 'assets/blooms/01-rembrandt-tulip.webp',    calyx: 0.78, isSpire: false, isFern: false, glaze: 2, sizeMul: 0.80 },
  { id: 1,  src: 'assets/blooms/02-cobalt-delphinium.webp',  calyx: 0.88, isSpire: true,  isFern: false, glaze: 1, sizeMul: 0.96 },
  { id: 2,  src: 'assets/blooms/03-nocturne-poppy.webp',     calyx: 0.74, isSpire: false, isFern: false, glaze: 2, sizeMul: 0.82 },
  { id: 3,  src: 'assets/blooms/04-sapphire-hydrangea.webp', calyx: 0.78, isSpire: false, isFern: false, glaze: 1, sizeMul: 0.84 },
  { id: 4,  src: 'assets/blooms/05-stargazer-lily.webp',     calyx: 0.64, isSpire: false, isFern: false, glaze: 4, sizeMul: 0.84 },
  { id: 5,  src: 'assets/blooms/06-coral-peony.webp',        calyx: 0.76, isSpire: false, isFern: false, glaze: 4, sizeMul: 0.82 },
  { id: 6,  src: 'assets/blooms/07-indigo-iris.webp',        calyx: 0.78, isSpire: false, isFern: false, glaze: 5, sizeMul: 0.86 },
  { id: 7,  src: 'assets/blooms/08-dandelion-stars.webp',    calyx: 0.86, isSpire: true,  isFern: false, glaze: 4, sizeMul: 0.92 },
  { id: 8,  src: 'assets/blooms/09-anthurium-calla.webp',    calyx: 0.82, isSpire: false, isFern: false, glaze: 2, sizeMul: 0.86 },
  { id: 9,  src: 'assets/blooms/10-violet-lupine.webp',      calyx: 0.88, isSpire: true,  isFern: false, glaze: 5, sizeMul: 0.96 },
  { id: 10, src: 'assets/blooms/11-golden-narcissus.webp',   calyx: 0.84, isSpire: false, isFern: false, glaze: 2, sizeMul: 0.80 },
  { id: 11, src: 'assets/blooms/12-velvet-dahlia.webp',      calyx: 0.64, isSpire: false, isFern: false, glaze: 2, sizeMul: 0.78 },
  { id: 12, src: 'assets/blooms/13-white-cosmos-daisy.webp', calyx: 0.86, isSpire: true,  isFern: false, glaze: 4, sizeMul: 0.90 },
  { id: 13, src: 'assets/blooms/14-nocturnal-orchids.webp',  calyx: 0.84, isSpire: false, isFern: false, glaze: 1, sizeMul: 0.88 },
  { id: 14, src: 'assets/blooms/15-sacred-lotus.webp',       calyx: 0.72, isSpire: false, isFern: false, glaze: 4, sizeMul: 0.84 },
  { id: 15, src: 'assets/blooms/16-woodland-fern.webp',      calyx: 0.88, isSpire: false, isFern: true,  glaze: 0, sizeMul: 0.90 },
];

// 5 Quantum Spirit bioluminescent fluorescent chromatic states per flower:
// 0: Crisp vivid velvet nocturnal original
// 1: Fluorescent Ultraviolet Cobalt & Electric Cyan
// 2: Fluorescent Neon Magenta & Orchid Plasma
// 3: Fluorescent Bioluminescent Aqua-Emerald & Chartreuse
// 4: Fluorescent Incandescent Solar-Gold & Coral Fire
const FLUOR_PRESETS = [
  { filter: 'saturate(1.36) contrast(1.12) brightness(1.06)', tint: null, alpha: 0 },
  { filter: 'hue-rotate(165deg) saturate(2.35) contrast(1.22) brightness(1.18)', tint: '#00f0ff', alpha: 0.34 },
  { filter: 'hue-rotate(-58deg) saturate(2.45) contrast(1.22) brightness(1.18)', tint: '#ff24b8', alpha: 0.34 },
  { filter: 'hue-rotate(92deg) saturate(2.30) contrast(1.20) brightness(1.18)',  tint: '#3dffb2', alpha: 0.32 },
  { filter: 'hue-rotate(-18deg) saturate(2.25) contrast(1.18) brightness(1.20)', tint: '#ffb82e', alpha: 0.30 },
];

const sprites = new Array(HERO_BLOOM_DEFS.length).fill(null);
let readyCount = 0;
let loadingStarted = false;
const listeners = new Set();
const bakeQueue = [];
let bakeScheduled = false;

function makeVariantCanvas(img, tw, th, preset, isGlowPass = false) {
  if (typeof document === 'undefined') return img;
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const ctx = c.getContext('2d');
  if (!ctx) return img;

  ctx.save();
  if ('filter' in ctx) {
    ctx.filter = isGlowPass
      ? `${preset.filter} brightness(1.42) contrast(1.38)`
      : preset.filter;
  }
  ctx.drawImage(img, 0, 0, tw, th);
  ctx.restore();

  // Source-atop fluorescent inner petal tint (stays 100% locked inside the crisp flower silhouette!)
  if (preset.tint && preset.alpha > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = preset.tint;
    ctx.globalAlpha = isGlowPass ? Math.min(0.62, preset.alpha * 1.65) : preset.alpha;
    ctx.fillRect(0, 0, tw, th);
    ctx.restore();

    // Subtle specular electric rim lift inside the exact petals
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = isGlowPass ? 0.34 : 0.16;
    ctx.drawImage(c, 0, 0);
    ctx.restore();
  }
  return c;
}

function pumpBakeQueue() {
  bakeScheduled = false;
  const start = performance.now();
  // Spend at most 4ms per frame baking fluorescent variants so startup stays 100% lag-free
  while (bakeQueue.length > 0 && performance.now() - start < 4.0) {
    const job = bakeQueue.shift();
    const sp = sprites[job.id];
    if (!sp) continue;
    const preset = FLUOR_PRESETS[job.varIdx];
    const c = makeVariantCanvas(job.img, job.tw, job.th, preset, job.isGlow);
    if (job.isGlow) {
      sp.glowVariants[job.varIdx] = c;
    } else {
      sp.variants[job.varIdx] = c;
    }
  }
  if (bakeQueue.length > 0) {
    scheduleBake();
  }
}

function scheduleBake() {
  if (bakeScheduled) return;
  bakeScheduled = true;
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => pumpBakeQueue(), { timeout: 60 });
  } else {
    setTimeout(pumpBakeQueue, 16);
  }
}

export function getHeroBloomSprites() {
  return sprites;
}

export function getHeroBloomReadyCount() {
  return readyCount;
}

export function loadHeroBlooms(onProgress) {
  if (onProgress) {
    if (readyCount >= HERO_BLOOM_DEFS.length) {
      onProgress(readyCount);
    } else {
      listeners.add(onProgress);
    }
  }
  if (loadingStarted || typeof Image === 'undefined') return sprites;
  loadingStarted = true;

  for (let i = 0; i < HERO_BLOOM_DEFS.length; i++) {
    const def = HERO_BLOOM_DEFS[i];
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const nw = img.naturalWidth || img.width || 256;
      const nh = img.naturalHeight || img.height || 256;
      // Crisp 224px sprite footprint: ultra-sharp detail at smaller bouquet sizes + tiny RAM footprint
      const maxDim = 224;
      const sc = Math.min(1, maxDim / Math.max(nw, nh));
      const tw = Math.max(32, Math.round(nw * sc));
      const th = Math.max(32, Math.round(nh * sc));

      const baseCanvas = makeVariantCanvas(img, tw, th, FLUOR_PRESETS[0], false);
      sprites[def.id] = {
        canvas: baseCanvas,
        variants: [baseCanvas, baseCanvas, baseCanvas, baseCanvas, baseCanvas],
        glowVariants: [baseCanvas, baseCanvas, baseCanvas, baseCanvas, baseCanvas],
        w: tw,
        h: th,
        cx: tw * 0.5,
        cy: th * def.calyx,
        cellMax: Math.max(tw, th),
      };

      // Queue the 4 fluorescent transformation states + their silhouette glow passes in 4ms idle chunks
      for (let v = 1; v < FLUOR_PRESETS.length; v++) {
        bakeQueue.push({ id: def.id, img, tw, th, varIdx: v, isGlow: false });
        bakeQueue.push({ id: def.id, img, tw, th, varIdx: v, isGlow: true });
      }
      scheduleBake();

      readyCount++;
      for (const fn of listeners) {
        try { fn(readyCount); } catch {}
      }
      if (readyCount >= HERO_BLOOM_DEFS.length) listeners.clear();
    };
    img.src = def.src;
  }
  return sprites;
}
