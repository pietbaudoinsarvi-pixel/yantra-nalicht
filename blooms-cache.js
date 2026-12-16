// On-demand lazy loader for the 6 cohesive Quantum Spirit x Dutch Master nocturnal
// wildflower garden paintings (full-stage 1280px WebPs + lightweight 480px shrine WebPs).
// Zero upfront decoding burst and zero offscreen Canvas filter bakes.

export const GARDEN_ARTWORKS = [
  {
    id: 'media-nocte',
    name: 'Media Nocte · Delphinium & Rembrandt Tulips',
    src: 'assets/gardens/01-media-nocte.webp',
    shrineSrc: 'assets/gardens/shrine-01-media-nocte.webp',
    rainRgb: ['164,210,255', '255,224,158', '214,226,255'],
    sparkPalette: ['#ffe3a0', '#b8deff', '#ffffff', '#f7c2d4', '#8fb8ff'],
    waveRgb: '112, 168, 255',
    waveRgb2: '255, 210, 138',
    echoTint: 'rgba(130, 185, 255, 0.14)',
  },
  {
    id: 'sidera-pluere',
    name: 'Sidera Pluere · Lupine Spires & Ivory Cosmos',
    src: 'assets/gardens/02-sidera-pluere.webp',
    shrineSrc: 'assets/gardens/shrine-02-sidera-pluere.webp',
    rainRgb: ['228,236,255', '255,232,174', '172,196,255'],
    sparkPalette: ['#ffffff', '#ffe6b0', '#c8d8ff', '#d4b8ff', '#9ec8ff'],
    waveRgb: '176, 198, 255',
    waveRgb2: '255, 232, 178',
    echoTint: 'rgba(196, 206, 255, 0.14)',
  },
  {
    id: 'seminibus-volantes',
    name: 'Seminibus Volantes · Starlit Dandelion Meadow',
    src: 'assets/gardens/03-seminibus-volantes.webp',
    shrineSrc: 'assets/gardens/shrine-03-seminibus-volantes.webp',
    rainRgb: ['255,230,168', '186,216,255', '255,245,214'],
    sparkPalette: ['#ffe8a8', '#fff7dc', '#ffcf86', '#b8dcff', '#ffffff'],
    waveRgb: '255, 218, 146',
    waveRgb2: '148, 192, 255',
    echoTint: 'rgba(255, 224, 152, 0.14)',
  },
  {
    id: 'tulipa-noctis',
    name: 'Tulipa Noctis · Nocturnal Rembrandt Tulip Field',
    src: 'assets/gardens/04-tulipa-noctis.webp',
    shrineSrc: 'assets/gardens/shrine-04-tulipa-noctis.webp',
    rainRgb: ['255,216,154', '255,176,148', '210,224,255'],
    sparkPalette: ['#ffda94', '#ffb48c', '#fff4da', '#f79cb4', '#c2d8ff'],
    waveRgb: '255, 178, 118',
    waveRgb2: '255, 222, 152',
    echoTint: 'rgba(255, 188, 132, 0.14)',
  },
  {
    id: 'nox-caerula',
    name: 'Nox Caerula · Indigo Orchid & Sapphire Iris Bed',
    src: 'assets/gardens/05-nox-caerula.webp',
    shrineSrc: 'assets/gardens/shrine-05-nox-caerula.webp',
    rainRgb: ['150,202,255', '196,178,255', '255,232,174'],
    sparkPalette: ['#b0dcff', '#d4c4ff', '#ffffff', '#ffe5a8', '#86c4ff'],
    waveRgb: '116, 162, 255',
    waveRgb2: '186, 158, 255',
    echoTint: 'rgba(138, 174, 255, 0.14)',
  },
  {
    id: 'hortus-noctis',
    name: 'Hortus Noctis · Baroque Nocturnal Rose & Poppy Meadow',
    src: 'assets/gardens/06-hortus-noctis.webp',
    shrineSrc: 'assets/gardens/shrine-06-hortus-noctis.webp',
    rainRgb: ['255,228,176', '246,196,214', '190,214,255'],
    sparkPalette: ['#ffe4a8', '#ffd0de', '#ffffff', '#ffc498', '#c6daff'],
    waveRgb: '245, 188, 172',
    waveRgb2: '255, 224, 156',
    echoTint: 'rgba(246, 198, 186, 0.13)',
  },
];

const fullImages = new Array(GARDEN_ARTWORKS.length).fill(null);
const fullPending = new Map();
const shrineImages = new Array(GARDEN_ARTWORKS.length).fill(null);
const shrinePending = new Map();

function loadOne(list, pendingMap, idx, useShrine, onReady) {
  const safeIdx = ((idx % GARDEN_ARTWORKS.length) + GARDEN_ARTWORKS.length) % GARDEN_ARTWORKS.length;
  if (list[safeIdx]) {
    if (onReady) onReady(list[safeIdx], safeIdx);
    return Promise.resolve(list[safeIdx]);
  }
  if (typeof Image === 'undefined') return Promise.resolve(null);

  let p = pendingMap.get(safeIdx);
  if (!p) {
    const def = GARDEN_ARTWORKS[safeIdx];
    const src = useShrine ? def.shrineSrc : def.src;
    p = new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        list[safeIdx] = img;
        pendingMap.delete(safeIdx);
        resolve(img);
      };
      img.onerror = () => {
        pendingMap.delete(safeIdx);
        resolve(null);
      };
      img.src = src;
    });
    pendingMap.set(safeIdx, p);
  }
  if (onReady) {
    p.then((img) => { if (img) onReady(img, safeIdx); });
  }
  return p;
}

export function getFullGardenImage(idx) {
  const safeIdx = ((idx % GARDEN_ARTWORKS.length) + GARDEN_ARTWORKS.length) % GARDEN_ARTWORKS.length;
  return fullImages[safeIdx];
}

export function getShrineGardenImage(idx) {
  const safeIdx = ((idx % GARDEN_ARTWORKS.length) + GARDEN_ARTWORKS.length) % GARDEN_ARTWORKS.length;
  return shrineImages[safeIdx];
}

export function loadFullGarden(idx, onReady) {
  return loadOne(fullImages, fullPending, idx, false, onReady);
}

export function loadShrineGarden(idx, onReady) {
  return loadOne(shrineImages, shrinePending, idx, true, onReady);
}

export function preloadNextFullGarden(currentIdx) {
  const nextIdx = (currentIdx + 1) % GARDEN_ARTWORKS.length;
  if (fullImages[nextIdx] || fullPending.has(nextIdx)) return;
  const run = () => { loadFullGarden(nextIdx); };
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(run, { timeout: 1500 });
  } else {
    setTimeout(run, 450);
  }
}

// Lightweight compatibility stubs (no heavy sprite baking)
export const HERO_BLOOM_DEFS = GARDEN_ARTWORKS;
export function getHeroBloomSprites() { return fullImages; }
export function getHeroBloomReadyCount() { return fullImages.filter(Boolean).length; }
export function loadHeroBlooms(onProgress) {
  return loadFullGarden(0, () => {
    if (onProgress) onProgress(getHeroBloomReadyCount());
  });
}
