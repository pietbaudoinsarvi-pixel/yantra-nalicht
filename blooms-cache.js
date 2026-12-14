// Shared zero-CPU loader for the 16 pre-baked transparent RGBA nocturnal bloom sprites.
// Eliminates all runtime getImageData / flood-fill loops and shares decoded Image objects
// across living-garden.js and shrine-aura.js so flowers appear instantaneously.

export const HERO_BLOOM_DEFS = [
  { id: 0,  src: 'assets/blooms/01-rembrandt-tulip.webp',    calyx: 0.78, isSpire: false, isFern: false, glaze: 2, sizeMul: 1.34 },
  { id: 1,  src: 'assets/blooms/02-cobalt-delphinium.webp',  calyx: 0.88, isSpire: true,  isFern: false, glaze: 1, sizeMul: 1.56 },
  { id: 2,  src: 'assets/blooms/03-nocturne-poppy.webp',     calyx: 0.74, isSpire: false, isFern: false, glaze: 2, sizeMul: 1.36 },
  { id: 3,  src: 'assets/blooms/04-sapphire-hydrangea.webp', calyx: 0.78, isSpire: false, isFern: false, glaze: 1, sizeMul: 1.40 },
  { id: 4,  src: 'assets/blooms/05-stargazer-lily.webp',     calyx: 0.64, isSpire: false, isFern: false, glaze: 4, sizeMul: 1.38 },
  { id: 5,  src: 'assets/blooms/06-coral-peony.webp',        calyx: 0.76, isSpire: false, isFern: false, glaze: 4, sizeMul: 1.38 },
  { id: 6,  src: 'assets/blooms/07-indigo-iris.webp',        calyx: 0.78, isSpire: false, isFern: false, glaze: 5, sizeMul: 1.38 },
  { id: 7,  src: 'assets/blooms/08-dandelion-stars.webp',    calyx: 0.86, isSpire: true,  isFern: false, glaze: 4, sizeMul: 1.48 },
  { id: 8,  src: 'assets/blooms/09-anthurium-calla.webp',    calyx: 0.82, isSpire: false, isFern: false, glaze: 2, sizeMul: 1.42 },
  { id: 9,  src: 'assets/blooms/10-violet-lupine.webp',      calyx: 0.88, isSpire: true,  isFern: false, glaze: 5, sizeMul: 1.54 },
  { id: 10, src: 'assets/blooms/11-golden-narcissus.webp',   calyx: 0.84, isSpire: false, isFern: false, glaze: 2, sizeMul: 1.36 },
  { id: 11, src: 'assets/blooms/12-velvet-dahlia.webp',      calyx: 0.64, isSpire: false, isFern: false, glaze: 2, sizeMul: 1.32 },
  { id: 12, src: 'assets/blooms/13-white-cosmos-daisy.webp', calyx: 0.86, isSpire: true,  isFern: false, glaze: 4, sizeMul: 1.46 },
  { id: 13, src: 'assets/blooms/14-nocturnal-orchids.webp',  calyx: 0.84, isSpire: false, isFern: false, glaze: 1, sizeMul: 1.44 },
  { id: 14, src: 'assets/blooms/15-sacred-lotus.webp',       calyx: 0.72, isSpire: false, isFern: false, glaze: 4, sizeMul: 1.38 },
  { id: 15, src: 'assets/blooms/16-woodland-fern.webp',      calyx: 0.88, isSpire: false, isFern: true,  glaze: 0, sizeMul: 1.48 },
];

const sprites = new Array(HERO_BLOOM_DEFS.length).fill(null);
let readyCount = 0;
let loadingStarted = false;
const listeners = new Set();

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
      const w = img.naturalWidth || img.width || 256;
      const h = img.naturalHeight || img.height || 256;
      sprites[def.id] = {
        canvas: img,
        variants: [img],
        w,
        h,
        cx: w * 0.5,
        cy: h * def.calyx,
        cellMax: Math.max(w, h),
      };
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
