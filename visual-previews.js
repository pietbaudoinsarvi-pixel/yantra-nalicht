// visual-previews.js
// Zero-dependency procedural thumbnail engine for Yantra Nalicht.
// Every visual and audio option in the Main Menu and the Settings drawer gets a
// small, recognizable artwork (160 x 92 logical pixels) so you can see what you add
// before you add it.
//
// Public API
//   PREVIEW_W, PREVIEW_H                     logical thumbnail size (160 x 92)
//   LINE_STYLE_META, FLUID_MODE_META, METAL_MODE_META, METAL_TEX_META,
//   HORIZON_META, PERIF_META, CAM_META, SOUND_META, FX_RECIPE_META
//                                            [{ id, label, sub }] in English
//   PREVIEW_META                             { group: META[] }
//   getPreviewMeta(group, id)                { id, label, sub } or null
//   hasPreview(group, id)                    true when a dedicated artwork exists
//   drawPreview(ctx, group, id, w, h)        paint onto any 2D context
//   drawRecipePreview(ctx, w, h, id)         paint a Light Forge FX recipe
//   renderPreviewToCanvas(canvas, group, id, { scale })
//   getPreviewDataUrl(group, id, { scale, type, quality })   cached data URL
//   populatePreviewThumbs(rootEl, { scale, lazy, force, sync, budgetMs })
//       finds [data-preview-group][data-preview-id] and fills in the artwork.
//       <img> gets a src, <canvas> is drawn directly, data-preview-mode="bg" sets a
//       background-image, any other element gets an <img class="vp-thumb"> child.
//   clearPreviewCache()
//
// All artwork is deterministic (seeded per group and id), so a thumbnail looks the
// same on every visit and can be cached safely.

export const PREVIEW_W = 160;
export const PREVIEW_H = 92;

const W = PREVIEW_W;
const H = PREVIEW_H;
const CX = W / 2;
const CY = H / 2;
const TAU = Math.PI * 2;

// ===========================================================================
// 1. METADATA (100% English, consistent labels for cards everywhere)
// ===========================================================================

export const LINE_STYLE_META = [
  { id: 'nalicht',      label: 'Afterglow',        sub: 'Golden light lines on obsidian night' },
  { id: 'sumi-inkt',    label: 'Sumi-e Ink',       sub: 'Tapered black ink on warm washi paper' },
  { id: 'blauwdruk',    label: 'Blueprint',        sub: 'Cyanotype blue with a measuring grid' },
  { id: 'goudgravure',  label: 'Gold Engraving',   sub: 'Etched gold lines and fine hatching' },
  { id: 'neon-laser',   label: 'Laser',            sub: 'Cyan and magenta beams with a white core' },
  { id: 'sterrenstof',  label: 'Stardust',         sub: 'Lines traced in twinkling star particles' },
  { id: 'kalligrafie',  label: 'Brush',            sub: 'Fiery amber strokes with bristle texture' },
  { id: 'sterrentuin',  label: 'Starlight Flora',  sub: 'Golden starlight rain over glowing blossoms' },
  { id: 'hexapool',     label: 'Hexapole Matrix',  sub: 'Pixel streamlines between six poles' },
  { id: 'chroma-sfeer', label: 'Chromatic Op-Orb', sub: 'Op-art contours with RGB edge fringes' },
  { id: 'dhyanalinga',     label: 'Obsidian & Copper', sub: 'Granite and 7 copper rings' },
  { id: 'linga-bhairavi',  label: 'Kumkum Fire',       sub: 'Vermilion and lamp gold' },
  { id: 'cobalt-trance',   label: 'Cobalt Trance',     sub: 'Electric cyan to royal violet' },
  { id: 'cathedral-glass', label: 'Cathedral Glass',   sub: 'Leaded bioluminescent jewel glass' },
  { id: 'pxl-crt',         label: 'PXLPSHR FM / CRT',  sub: 'GlitchNodes scanlines & RGB phosphor' },
  { id: 'dichroic-crystal',label: 'Dichroic Crystal',  sub: 'TatsuyaM glossy glass & prism luster' },
  { id: 'color-braid',     label: 'Color Braid Warp',  sub: 'Ramin simplicity to CMY complexity' },
];

export const FLUID_MODE_META = [
  { id: 'uit',            label: 'Off',              sub: 'A still yantra, no fluid' },
  { id: 'wierook',        label: 'Incense',          sub: 'Pale smoke curling gently upward' },
  { id: 'inkt-water',     label: 'Ink in Water',     sub: 'Marbled suminagashi rings fanning out' },
  { id: 'plasma',         label: 'Plasma',           sub: 'Violet, orange and cyan vortex arcs' },
  { id: 'nevel',          label: 'Nebula',           sub: 'A soft indigo and rose cosmic veil' },
  { id: 'vloeibaar-goud', label: 'Liquid Metal',     sub: 'Molten gold filigree flowing around' },
  { id: 'hexapool',       label: 'Hexapole Field',   sub: 'Pixel field arcs between six dark poles' },
  { id: 'chroma-sfeer',   label: 'Chromatic Moire',  sub: 'Swirling zebra bands with RGB fringes' },
  { id: 'dhyanalinga',    label: 'Jalaseema Mirror', sub: 'Obsidian water ripples' },
  { id: 'linga-bhairavi', label: 'Kumkum Ember',     sub: 'Rising vermilion flames' },
];

export const METAL_MODE_META = [
  { id: 'uit',          label: 'Off',              sub: 'Deep clean night void' },
  { id: 'smederij',     label: 'Forged Iron',      sub: 'Hammered charcoal steel, bronze sheen' },
  { id: 'bismut',       label: 'Bismuth Spectrum', sub: 'Stepped crystal in rainbow oxide' },
  { id: 'chroom',       label: 'Liquid Chrome',    sub: 'Mirror mercury ripples on graphite' },
  { id: 'damast',       label: 'Damascus Bronze',  sub: 'Folded steel bands in copper and bronze' },
  { id: 'titanium',     label: 'Anodic Titanium',  sub: 'Cobalt, royal purple and anodized gold' },
  { id: 'chroma-sfeer', label: 'Chromatic Op-Orb', sub: 'A 3D op-art globe with RGB fringes' },
  { id: 'dhyanalinga',    label: 'Oiled Granite',  sub: 'Black stone and copper' },
  { id: 'linga-bhairavi', label: 'Sanctum Brass',  sub: 'Hammered brass, kumkum' },
];

export const METAL_TEX_META = [
  { id: 'geborsteld', label: 'Brushed',  sub: 'Fine directional satin streaks' },
  { id: 'gehamerd',   label: 'Hammered', sub: 'Faceted dimples from the forge' },
  { id: 'damast',     label: 'Damascus', sub: 'Layered topographic wave folds' },
  { id: 'kwik',       label: 'Mercury',  sub: 'Glossy liquid mirror beads' },
  { id: 'oxide',      label: 'Oxide',    sub: 'Crystalline rainbow thin film' },
];

export const HORIZON_META = [
  { id: 'preset',        label: 'Follow World',        sub: 'Each world brings its own horizon' },
  { id: 'uit',           label: 'Off',                 sub: 'A pure, calm night sky' },
  { id: 'pantheon',      label: 'Living Pantheon',     sub: '56 morphing Tibet & Hindu deities' },
  { id: 'naraka',        label: 'Naraka & Wrathful',   sub: 'Living wrathful Tibet & Hindu fire' },
  { id: 'vajra',         label: 'Vajra & Cosmic',      sub: 'Living mandala & cosmic deities' },
  { id: 'schilderij',    label: 'Painting of Eyes',    sub: 'Light becomes paint, eyes open' },
  { id: 'nakshatra',     label: 'Nakshatra',           sub: 'The 27 lunar mansions in a ring' },
  { id: 'tempelhorizon', label: 'Temple Horizon',      sub: 'Mount Meru temple tiers at dusk' },
  { id: 'bardo',         label: 'Bardo Thodol',        sub: 'Luminous rainbow thigle orbs' },
  { id: 'himalaya',      label: 'Himalaya',            sub: 'Snow ridges under lungta prayer flags' },
  { id: 'sterrentuin',   label: 'Starlight Garden',    sub: 'Falling starlight over night flowers' },
  { id: 'hexapool',      label: 'Hexapole Telemetry',  sub: 'Ruler ticks, hex reticle, polar rings' },
  { id: 'dhyanalinga',     label: 'Brick Dome',        sub: '76-ft dome and water' },
  { id: 'linga-bhairavi',  label: 'Sanctum Lamps',     sub: 'Wall of brass deepams' },
  { id: 'cobalt-trance',    label: 'Cobalt Mandala',    sub: '12-fold kinetic cloisonne rings' },
  { id: 'cathedral-glass',  label: 'Rose Cathedral',    sub: 'Gothic stained glass rose vault' },
  { id: 'stained-tunnel',   label: 'Stained Tunnel',    sub: '3D spiral jewel mosaic wormhole' },
  { id: 'plasma-vortex',    label: 'Plasma Vortex',     sub: 'Crackling fractal lightning tunnel' },
  { id: 'kaleido-wormhole', label: 'Kaleido Wormhole',  sub: 'Morphing stained-glass & plasma' },
  { id: 'hex-prism',         label: 'Hex Prism',        sub: 'Neon × Hexeosis 6-fold tunnel' },
  { id: 'spiral-shard',      label: 'Spiral Shards',    sub: '12-arm logarithmic op-art burst' },
  { id: 'op-art-quad',       label: 'Op-Art Quad',      sub: '24-ray concentric square shaft' },
  { id: 'hex-dot-cathedral', label: 'Dot Cathedral',    sub: 'Phase-shifted glowing bead rings' },
  { id: 'tri-vortex',        label: 'Tri-Fold Tubes',   sub: 'Curved striped optical portal' },
  { id: 'iso-diamond',       label: 'Iso Diamond',      sub: '60° isometric crystal pulse' },
  { id: 'panini-sutra',      label: 'Panini Infinite',      sub: 'Ashtadhyayi living generative sutras' },
  { id: 'neural-abyss',      label: 'Bioluminescent Abyss', sub: 'Deep ocean volumetric caustics' },
  { id: 'neural-aurora',     label: 'Solar Aurora Veil',    sub: 'Pitch-reactive plasma curtains' },
  { id: 'neural-mandala',    label: 'Mandala Lattice',      sub: 'Recursive gold & cobalt web' },
  { id: 'neural-quantum',    label: 'Quantum Field',        sub: 'Wave-function interference rings' },
  { id: 'neural-kintsugi',   label: 'Obsidian Kintsugi',    sub: 'Molten gold veins on glass' },
  { id: 'neural-nebula',     label: 'Nebular Silk',         sub: 'Iridescent harmonic clouds' },
  { id: 'neural-cybergrid',  label: 'Cybernetic Grid',      sub: '3D bass-reactive synth horizon' },
  { id: 'neural-lotus',      label: 'Celestial Lotus',      sub: 'Blossoming concentric petals' },
];

export const PERIF_META = [
  { id: 'preset',       label: 'Follow World',     sub: 'Each world brings its own ring' },
  { id: 'uit',          label: 'Off',              sub: 'No periphery around the yantra' },
  { id: 'itjing',       label: 'I Ching',          sub: '64 hexagrams in a binary circle' },
  { id: 'sriyantra',    label: 'Sri Yantra',       sub: 'Nine triangles, lotus and four gates' },
  { id: 'girih',        label: 'Isfahan Girih',    sub: 'Tenfold Persian star mosaic' },
  { id: 'indrasnet',    label: "Indra's Net",      sub: 'A web of radiant jewel nodes' },
  { id: 'alle4',        label: 'All 4 Combined',   sub: 'The four legendary rings layered' },
  { id: 'vastu-ring',   label: 'Vastu 9 x 9',      sub: 'The Vastu Purusha grid as a ring' },
  { id: 'hoysala-ster', label: 'Hoysala Star',     sub: 'A stellate 16-point temple star' },
  { id: 'angkor-ring',  label: 'Angkor Wat',       sub: 'Moat, galleries and five towers' },
  { id: 'avudaiyar',       label: '7-Coiled Avudaiyar', sub: 'Seven kundalini rings' },
  { id: 'bhairavi-yantra', label: 'Bhairavi Yantra',    sub: 'Devi trikona and lotus' },
];

export const CAM_META = [
  { id: 'mandala',    label: 'Mandala',  sub: 'Straight from above' },
  { id: 'iso',        label: 'Iso 3D',   sub: 'Isometric temple angle' },
  { id: 'tempel',     label: 'Temple',   sub: 'Front elevation' },
  { id: 'kathedraal', label: 'Vault',    sub: 'Looking up from below' },
  { id: 'schuin',     label: 'Oblique',  sub: 'A dynamic tilted view' },
  { id: 'reset',      label: 'Reset',    sub: 'The default viewpoint' },
];

export const SOUND_META = [
  { id: 'uit',          label: 'Sound Off',         sub: 'Silence' },
  { id: 'tanpura',      label: 'Tanpura Drone',     sub: 'Four golden strings and their aura' },
  { id: 'sacred-bowls', label: 'Sacred Bowls',      sub: 'Bronze singing bowl ripples' },
  { id: 'chimera',      label: 'Chimera',           sub: 'A glowing harmonic Lissajous orbit' },
  { id: 'full-nada',    label: 'Yantra Sitar',      sub: 'Sitar, pungi, bass drone and pad' },
  { id: 'mic',          label: 'Mic Cymatics',      sub: 'Your voice becomes a Chladni mandala' },
  { id: 'dhyanalinga',    label: 'Dhyanalinga',     sub: 'Seven-chakra stillness' },
  { id: 'bhairavi-stuti', label: 'Bhairavi Stuti',  sub: '33 names, fire and bells' },
];

export const FX_RECIPE_META = [
  { id: 'fosfor',       label: 'Phosphor Trail',    sub: 'Blue flash, green afterglow' },
  { id: 'lens',         label: 'Gravity Lens',      sub: 'Light bends into an Einstein ring' },
  { id: 'prisma',       label: 'Thin Film Prism',   sub: 'Spectral dispersion and soap film' },
  { id: 'cymatica',     label: 'Sound Crystal',     sub: 'Chladni nodal lines' },
  { id: 'spiegel',      label: 'Hypermirror',       sub: 'Circle inversion kaleidoscope' },
  { id: 'echo',         label: 'Spinor Echo',       sub: 'Golden-ratio fractal echoes' },
  { id: 'vloeibaar',    label: 'Liquid Gold',       sub: 'Cosmic light caustics' },
  { id: 'sterrentuin',  label: 'Starlight Flora',   sub: 'Starlight rain and night blossoms' },
  { id: 'hexapool',     label: 'Hexapole Matrix',   sub: 'Six-pole complex potential' },
  { id: 'chroma-sfeer', label: 'Chromatic Op-Orb',  sub: 'Op-art orb with RGB fringes' },
  { id: 'flora',        label: 'Sparkling Flowers', sub: 'Night blossoms and star rain over any form' },
  { id: 'pantheon',     label: 'Sacred Pantheon',   sub: '56 morphing Tibet & Hindu deities everywhere' },
  { id: 'hex-prism',    label: 'Kinetic Tunnel',    sub: 'Neon × Hexeosis op-art layer over any form' },
  { id: 'dhyana-presence',   label: 'Dhyanalinga',     sub: 'Granite stillness over any form' },
  { id: 'bhairavi-presence', label: 'Linga Bhairavi',  sub: 'Three-eyed Devi fire over any form' },
  { id: 'cobalt-trance',     label: 'Cobalt Trance',   sub: 'Kinetic cyan-cobalt mandala pulse' },
  { id: 'biolum-cathedral',  label: 'Cathedral Glass', sub: 'Bioluminescent leaded rose glass' },
];

export const PREVIEW_META = {
  lineStyle: LINE_STYLE_META,
  fluidMode: FLUID_MODE_META,
  metalMode: METAL_MODE_META,
  metalTex: METAL_TEX_META,
  horizon: HORIZON_META,
  perif: PERIF_META,
  cam: CAM_META,
  sound: SOUND_META,
  fxRecipe: FX_RECIPE_META,
};

const GROUP_ALIASES = {
  linestyle: 'lineStyle', line: 'lineStyle', lijnstijl: 'lineStyle',
  fluid: 'fluidMode', fluidmode: 'fluidMode',
  metal: 'metalMode', metalmode: 'metalMode',
  metaltex: 'metalTex', metaltexture: 'metalTex', texture: 'metalTex',
  horizon: 'horizon',
  perif: 'perif', periferie: 'perif', periphery: 'perif',
  cam: 'cam', camera: 'cam',
  sound: 'sound', nada: 'sound', soundscape: 'sound',
  fxrecipe: 'fxRecipe', recipe: 'fxRecipe', fx: 'fxRecipe',
};

function normGroup(group) {
  if (!group) return '';
  if (PREVIEW_META[group]) return group;
  return GROUP_ALIASES[String(group).toLowerCase()] || group;
}

// Light Forge worlds in versies.js map onto recipe artworks.
const RECIPE_ALIASES = {
  'cat5-fosforspoor': 'fosfor',
  'cat5-zwaartekracht': 'lens',
  'cat5-prisma': 'prisma',
  'cat5-klankkristal': 'cymatica',
  'cat5-hyperspiegel': 'spiegel',
  'cat5-spinorvlecht': 'echo',
  'cat5-vloeibaargoud': 'vloeibaar',
  'cat5-totaalsynthese': 'default',
  'hexapool-veld': 'hexapool',
  'sterrentuin-hof': 'sterrentuin',
  'chroma-sfeer-oog': 'chroma-sfeer',
  dhyanalinga: 'dhyana-presence',
  'linga-bhairavi': 'bhairavi-presence',
  'dhyana-bhairavi-sangam': 'linga-sangam',
  'cobalt-trance': 'cobalt-trance',
  'biolum-cathedral': 'biolum-cathedral',
};

export function getPreviewMeta(group, id) {
  const list = PREVIEW_META[normGroup(group)];
  if (!list) return null;
  return list.find(m => m.id === id) || null;
}

// ===========================================================================
// 2. SMALL MATH & DRAWING TOOLKIT
// ===========================================================================

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rnd() {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y, oct = 4) {
  let s = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    s += amp * noise2(x * f + i * 17.3, y * f - i * 9.1);
    norm += amp;
    f *= 2.03;
    amp *= 0.5;
  }
  return s / norm;
}

// Voronoi: returns nearest distance, second distance, cell id and the offset to the nearest site.
const VOR = { d1: 0, d2: 0, id: 0, dx: 0, dy: 0 };
function voronoi(x, y, jitter = 0.9) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let d1 = 1e9, d2 = 1e9, id = 0, bdx = 0, bdy = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cy = yi + j;
      const px = cx + 0.5 + (hash2(cx, cy) - 0.5) * jitter;
      const py = cy + 0.5 + (hash2(cx + 71, cy - 37) - 0.5) * jitter;
      const dx = x - px, dy = y - py;
      const d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; id = hash2(cx * 3 + 1, cy * 5 + 2); bdx = dx; bdy = dy; }
      else if (d < d2) { d2 = d; }
    }
  }
  VOR.d1 = Math.sqrt(d1); VOR.d2 = Math.sqrt(d2); VOR.id = id; VOR.dx = bdx; VOR.dy = bdy;
  return VOR;
}

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const fract = (x) => x - Math.floor(x);

function rgba(r, g, b, a = 1) {
  return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hexA(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

// Cosine palette (Inigo Quilez style) for thin-film and oxide colors, returns 0..1 rgb.
function iridescent(t, out) {
  out[0] = 0.5 + 0.5 * Math.cos(TAU * (t + 0.00));
  out[1] = 0.5 + 0.5 * Math.cos(TAU * (t + 0.33));
  out[2] = 0.5 + 0.5 * Math.cos(TAU * (t + 0.67));
  return out;
}

function canvasScale(ctx) {
  if (!ctx.getTransform) return 1;
  const m = ctx.getTransform();
  return Math.hypot(m.a, m.b) || 1;
}

const scratchPool = new Map();
function makeCanvas(w, h) {
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return null;
}
function scratchCanvas(w, h) {
  const key = `${w}x${h}`;
  let c = scratchPool.get(key);
  if (!c) {
    c = makeCanvas(w, h);
    if (scratchPool.size > 24) scratchPool.clear();
    scratchPool.set(key, c);
  }
  return c;
}

// Per-pixel painter. fn(u, v, out) receives logical coordinates and writes rgba 0..1
// into out. The result is drawn through the current transform, so it composes with
// any scale and blend mode.
const PIX = [0, 0, 0, 1];
function paintPixels(ctx, x0, y0, w, h, fn) {
  const s = clamp(canvasScale(ctx), 1, 4);
  const pw = Math.max(1, Math.round(w * s));
  const ph = Math.max(1, Math.round(h * s));
  const off = scratchCanvas(pw, ph);
  if (!off) return;
  const octx = off.getContext('2d');
  const img = octx.createImageData(pw, ph);
  const d = img.data;
  let k = 0;
  for (let py = 0; py < ph; py++) {
    const v = y0 + (py + 0.5) / s;
    for (let px = 0; px < pw; px++) {
      const u = x0 + (px + 0.5) / s;
      PIX[0] = 0; PIX[1] = 0; PIX[2] = 0; PIX[3] = 1;
      fn(u, v, PIX);
      d[k] = clamp(PIX[0]) * 255;
      d[k + 1] = clamp(PIX[1]) * 255;
      d[k + 2] = clamp(PIX[2]) * 255;
      d[k + 3] = clamp(PIX[3]) * 255;
      k += 4;
    }
  }
  octx.putImageData(img, 0, 0);
  ctx.drawImage(off, x0, y0, w, h);
}

function fillBg(ctx, color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
}

function radialBg(ctx, inner, outer, cx = CX, cy = CY, r = 100) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function linearBg(ctx, stops, x0 = 0, y0 = 0, x1 = 0, y1 = H) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [t, c] of stops) g.addColorStop(t, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function vignette(ctx, a = 0.55, color = '0,0,0') {
  const g = ctx.createRadialGradient(CX, CY, 20, CX, CY, 96);
  g.addColorStop(0, `rgba(${color},0)`);
  g.addColorStop(1, `rgba(${color},${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function starField(ctx, rnd, n, color = '255,250,235', maxA = 0.8, maxR = 0.7) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * W, y = rnd() * H;
    const a = 0.15 + rnd() * maxA;
    const r = 0.2 + rnd() * maxR;
    ctx.fillStyle = `rgba(${color},${a})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}

function sparkle(ctx, x, y, r, color = 'rgba(255,255,255,0.9)', lw = 0.4) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
  ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, lw * 0.9, 0, TAU);
  ctx.fill();
}

function glowDot(ctx, x, y, r, inner, outer = 'rgba(0,0,0,0)') {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function setGlow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * canvasScale(ctx);
}
function noGlow(ctx) {
  ctx.shadowColor = 'rgba(0,0,0,0)';
  ctx.shadowBlur = 0;
}

function tracePoly(ctx, pts, closed) {
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  if (closed) ctx.closePath();
}

function strokeLines(ctx, lines) {
  ctx.beginPath();
  for (const ln of lines) tracePoly(ctx, ln.pts, ln.closed);
  ctx.stroke();
}

function circlePts(cx, cy, r, n = 64, ry = r, rot = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * ry);
  }
  return pts;
}

function polyPts(cx, cy, r, n, rot = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  return pts;
}

// Resample a polyline into evenly spaced points (for particles, brushes, dashes).
function resample(pts, closed, step) {
  const src = closed ? pts.concat([pts[0], pts[1]]) : pts;
  const out = [];
  let carry = 0;
  for (let i = 0; i + 3 < src.length; i += 2) {
    const x0 = src[i], y0 = src[i + 1], x1 = src[i + 2], y1 = src[i + 3];
    const len = Math.hypot(x1 - x0, y1 - y0);
    let t = carry;
    while (t <= len) {
      const f = len > 0 ? t / len : 0;
      out.push(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f);
      t += step;
    }
    carry = t - len;
  }
  return out;
}

// ===========================================================================
// 3. THE MINI YANTRA (shared by every line style and fluid preview)
// ===========================================================================
//   outer circle, 8 lotus petals, inner circle, the two interlocking triangles
//   (Shiva and Shakti) and the bindu.

function yantraGeometry(cx, cy, r, petals = 8) {
  const lines = [];
  lines.push({ pts: circlePts(cx, cy, r, 72), closed: true, kind: 'circle' });
  // Lotus petals between 0.70 r and 0.98 r with pointed tips.
  const rb = r * 0.70, rt = r * 0.98;
  for (let k = 0; k < petals; k++) {
    const a0 = (k / petals) * TAU - Math.PI / 2;
    const span = (TAU / petals) * 0.98;
    const pts = [];
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = a0 + (t - 0.5) * span;
      const bump = Math.pow(1 - Math.abs(2 * t - 1), 0.62);
      const rr = rb + (rt - rb) * bump;
      pts.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    lines.push({ pts, closed: false, kind: 'petal' });
  }
  lines.push({ pts: circlePts(cx, cy, rb, 64), closed: true, kind: 'circle' });
  lines.push({ pts: polyPts(cx, cy, r * 0.64, 3, -Math.PI / 2), closed: true, kind: 'tri' });
  lines.push({ pts: polyPts(cx, cy, r * 0.64, 3, Math.PI / 2), closed: true, kind: 'tri' });
  lines.push({ pts: polyPts(cx, cy, r * 0.30, 3, -Math.PI / 2), closed: true, kind: 'tri' });
  return { lines, cx, cy, r, bindu: r * 0.07 };
}

function rotateGeometry(geo, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return {
    ...geo,
    lines: geo.lines.map(ln => {
      const p = ln.pts.slice();
      for (let i = 0; i < p.length; i += 2) {
        const x = p[i] - geo.cx, y = p[i + 1] - geo.cy;
        p[i] = geo.cx + x * c - y * s;
        p[i + 1] = geo.cy + x * s + y * c;
      }
      return { ...ln, pts: p };
    }),
  };
}

// Plain glowing yantra used as the "subject" inside fluid, perif and horizon previews.
function glowYantra(ctx, cx, cy, r, core = '#fff0c8', glow = 'rgba(245,190,90,0.55)', lw = 0.8, blur = 5) {
  const geo = yantraGeometry(cx, cy, r);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  setGlow(ctx, glow, blur);
  ctx.strokeStyle = glow;
  ctx.lineWidth = lw * 2.2;
  strokeLines(ctx, geo.lines);
  noGlow(ctx);
  ctx.strokeStyle = core;
  ctx.lineWidth = lw;
  strokeLines(ctx, geo.lines);
  glowDot(ctx, cx, cy, r * 0.22, core, 'rgba(0,0,0,0)');
  ctx.restore();
}

// ===========================================================================
// 3b. CONSECRATED LINGAS (shared silhouettes for Dhyanalinga and Linga Bhairavi)
// ===========================================================================
//   Dhyanalinga: a tall black granite (Krishna Shila) ellipsoid banded by seven copper
//   rings, rising from the seven-coiled copper Avudaiyar serpent.
//   Linga Bhairavi: a glossy obsidian flame-tip Devi with two golden almond eyes, the
//   vertical flaming Trinetra, a kumkum bindu, a golden nath and crimson zari silk.

// An upward flame: a pointed tongue with a hot base and a cool, fading tip.
function flameTongue(ctx, x, y, h, w, hot = 'rgba(255,244,200,0.95)', cool = 'rgba(255,110,40,0)') {
  const g = ctx.createLinearGradient(x, y, x, y - h);
  g.addColorStop(0, hot);
  g.addColorStop(1, cool);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.bezierCurveTo(x + w * 0.4, y - h * 0.6, x + w * 1.1, y - h * 0.25, x, y);
  ctx.bezierCurveTo(x - w * 1.1, y - h * 0.25, x - w * 0.4, y - h * 0.6, x, y - h);
  ctx.fill();
}

// A brass ghee lamp (deepam): a burnished cup, a warm halo on the wall and a living flame.
function drawDeepam(ctx, x, y, s, flick = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowDot(ctx, x, y - s * 1.2, s * 4.4, `rgba(255,150,50,${0.20 * flick})`, 'rgba(255,120,40,0)');
  ctx.restore();
  ctx.save();
  const g = ctx.createLinearGradient(x - s, 0, x + s, 0);
  g.addColorStop(0, '#4a2e0c');
  g.addColorStop(0.42, '#f2c463');
  g.addColorStop(0.6, '#c8902e');
  g.addColorStop(1, '#4a2e0c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, s, s * 0.46, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,150,0.9)';
  ctx.lineWidth = Math.max(0.2, s * 0.14);
  ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s, y); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  flameTongue(ctx, x, y - s * 0.1, s * 1.7 * flick, s * 0.42, 'rgba(255,236,170,0.95)', 'rgba(255,90,30,0)');
  glowDot(ctx, x, y - s * 0.45, s * 0.42, 'rgba(255,255,240,1)', 'rgba(255,220,150,0)');
  ctx.restore();
}

// The seven copper rings of the Dhyanalinga, spaced along its height like the seven chakras.
function dhyanaRingLevels(cy, ry, n = 7) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const t = -0.78 + (k / (n - 1)) * 1.56;
    out.push({ t, y: cy + t * ry });
  }
  return out;
}

// One burnished copper band as a 3D tube seen slightly from above: front arc only by default.
function copperBand(ctx, cx, y, w, d, lw, a0 = 0.05, a1 = Math.PI - 0.05, glow = 1) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(70,30,10,0.95)';
  ctx.lineWidth = lw * 1.55;
  ctx.beginPath(); ctx.ellipse(cx, y, w, d, 0, a0, a1); ctx.stroke();
  if (glow > 0) setGlow(ctx, `rgba(255,150,70,${Math.min(1, 0.75 * glow)})`, 3 * glow);
  const cg = ctx.createLinearGradient(cx - w, 0, cx + w, 0);
  cg.addColorStop(0, '#5e2a0e');
  cg.addColorStop(0.28, '#f7bd7e');
  cg.addColorStop(0.5, '#d88c4a');
  cg.addColorStop(0.8, '#a85a26');
  cg.addColorStop(1, '#4a200a');
  ctx.strokeStyle = cg;
  ctx.lineWidth = lw;
  ctx.beginPath(); ctx.ellipse(cx, y, w, d, 0, a0, a1); ctx.stroke();
  noGlow(ctx);
  // Specular glint on the front arc only (the back half of a coil has none).
  const h0 = Math.max(a0, Math.PI * 0.22), h1 = Math.min(a1, Math.PI * 0.6);
  if (h1 > h0) {
    ctx.strokeStyle = 'rgba(255,238,206,0.85)';
    ctx.lineWidth = lw * 0.3;
    ctx.beginPath(); ctx.ellipse(cx, y - lw * 0.22, w, d, 0, h0, h1); ctx.stroke();
  }
  ctx.restore();
}

// Black granite ellipsoid with its seven copper rings. opts.body = false draws only the rings.
function drawDhyanalinga(ctx, cx, cy, rx, ry, opts = {}) {
  const { alpha = 1, rings = 7, ringGlow = 1, body = true } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (body) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    const g = ctx.createRadialGradient(cx - rx * 0.38, cy - ry * 0.5, ry * 0.04, cx, cy, ry * 1.05);
    g.addColorStop(0, '#55504c');
    g.addColorStop(0.16, '#1e1b1a');
    g.addColorStop(0.62, '#0a0908');
    g.addColorStop(1, '#020202');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Warm lamp bounce on the right flank, a cool oiled highlight streak on the left.
    const rim = ctx.createLinearGradient(cx + rx * 0.2, 0, cx + rx, 0);
    rim.addColorStop(0, 'rgba(216,140,74,0)');
    rim.addColorStop(1, 'rgba(216,140,74,0.38)');
    ctx.fillStyle = rim;
    ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
    const sx = cx - rx * 0.44;
    const sp = ctx.createLinearGradient(sx - rx * 0.14, 0, sx + rx * 0.14, 0);
    sp.addColorStop(0, 'rgba(230,238,250,0)');
    sp.addColorStop(0.5, 'rgba(230,238,250,0.30)');
    sp.addColorStop(1, 'rgba(230,238,250,0)');
    ctx.fillStyle = sp;
    ctx.fillRect(sx - rx * 0.14, cy - ry * 0.82, rx * 0.28, ry * 1.25);
    ctx.restore();
    ctx.strokeStyle = 'rgba(183,205,224,0.22)';
    ctx.lineWidth = Math.max(0.25, rx * 0.03);
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 0.9, Math.PI * 1.45); ctx.stroke();
  }
  if (rings > 0) {
    const lw = Math.max(0.5, ry * 0.05);
    for (const { t, y } of dhyanaRingLevels(cy, ry, rings)) {
      const w = rx * Math.sqrt(1 - t * t) * 1.03;
      copperBand(ctx, cx, y, w, w * 0.2, lw, 0.05, Math.PI - 0.05, ringGlow);
    }
  }
  ctx.restore();
}

// The seven-coiled Avudaiyar serpent pedestal. part: 'back', 'front' or 'all'.
function drawAvudaiyar(ctx, cx, topY, w, h, part = 'all', coils = 7) {
  const step = h / coils;
  for (let k = coils - 1; k >= 0; k--) {
    const y = topY + k * step + step * 0.5;
    const rx = w * (0.78 + 0.045 * k);
    const ry = rx * 0.2;
    const lw = step * 1.05;
    if (part !== 'front') copperBand(ctx, cx, y, rx, ry, lw, Math.PI, TAU, 0.5);
    if (part !== 'back') copperBand(ctx, cx, y, rx, ry, lw, 0, Math.PI, 0.6);
  }
}

// Avudaiyar, granite body and rings in the right overlap order.
function drawDhyanalingaShrine(ctx, cx, cy, rx, ry, opts = {}) {
  const coilW = rx * 1.75, coilH = ry * 0.42;
  const top = cy + ry * 0.86;
  drawAvudaiyar(ctx, cx, top, coilW, coilH, 'back');
  drawDhyanalinga(ctx, cx, cy, rx, ry, { ...opts, rings: 0 });
  drawAvudaiyar(ctx, cx, top, coilW, coilH, 'front');
  drawDhyanalinga(ctx, cx, cy, rx, ry, { ...opts, body: false });
}

// Arching terracotta brick courses of the columnless dome, as a halo above a form.
function brickDomeHalo(ctx, cx, cy, r0, n, alpha = 1) {
  const cols = ['#682b18', '#9a4827', '#c46d3d'];
  ctx.save();
  ctx.lineCap = 'butt';
  for (let i = 0; i < n; i++) {
    const r = r0 + i * 4.2;
    ctx.strokeStyle = hexA(cols[i % 3], (0.62 - i * 0.035) * alpha);
    ctx.lineWidth = 3.3;
    ctx.setLineDash([5.2 - i * 0.12, 0.7]);
    ctx.lineDashOffset = (i % 2) * 2.6;
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.35, r, 0, Math.PI * 1.04, Math.PI * 1.96); ctx.stroke();
  }
  ctx.restore();
}

// A triangular daylight vent of the Dhyanalinga ring wall.
function ventGlow(ctx, x, baseY, w, h, a = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowDot(ctx, x, baseY - h * 0.4, w * 1.8, `rgba(255,214,150,${0.28 * a})`, 'rgba(255,180,100,0)');
  const g = ctx.createLinearGradient(0, baseY - h, 0, baseY);
  g.addColorStop(0, `rgba(255,250,232,${0.95 * a})`);
  g.addColorStop(1, `rgba(255,206,130,${0.8 * a})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, baseY - h); ctx.lineTo(x + w / 2, baseY); ctx.lineTo(x - w / 2, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The flame-tip outline of the Linga Bhairavi (s is about half its height).
function bhairaviPath(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - 1.18 * s);
  ctx.bezierCurveTo(cx + 0.16 * s, cy - 0.86 * s, cx + 0.68 * s, cy - 0.42 * s, cx + 0.64 * s, cy + 0.2 * s);
  ctx.bezierCurveTo(cx + 0.62 * s, cy + 0.62 * s, cx + 0.42 * s, cy + 0.92 * s, cx, cy + 0.94 * s);
  ctx.bezierCurveTo(cx - 0.42 * s, cy + 0.92 * s, cx - 0.62 * s, cy + 0.62 * s, cx - 0.64 * s, cy + 0.2 * s);
  ctx.bezierCurveTo(cx - 0.68 * s, cy - 0.42 * s, cx - 0.16 * s, cy - 0.86 * s, cx, cy - 1.18 * s);
  ctx.closePath();
}

function drawBhairavi(ctx, cx, cy, s, opts = {}) {
  const { alpha = 1, aura = 1, drape = true, eyeGlow = 1 } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  // Fire aura: a crimson glow and a crown of flame tongues along the upper outline.
  if (aura > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowDot(ctx, cx, cy - 0.15 * s, 1.7 * s, `rgba(230,38,60,${0.30 * aura})`, 'rgba(0,0,0,0)');
    const n = 17;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const a = Math.PI * (1.04 + t * 0.92);
      const px = cx + Math.cos(a) * 0.72 * s, py = cy - 0.02 * s + Math.sin(a) * 1.1 * s;
      const len = (0.16 + 0.22 * Math.pow(Math.sin(t * Math.PI), 2)) * s * aura;
      flameTongue(ctx, px, py + 0.12 * s, len, 0.085 * s,
        i % 2 ? 'rgba(255,184,61,0.85)' : 'rgba(255,90,50,0.85)', 'rgba(230,38,60,0)');
    }
    ctx.restore();
  }
  // Glossy obsidian body.
  bhairaviPath(ctx, cx, cy, s);
  const body = ctx.createRadialGradient(cx - 0.24 * s, cy - 0.52 * s, 0.04 * s, cx, cy, 1.25 * s);
  body.addColorStop(0, '#5a4644');
  body.addColorStop(0.2, '#1c1214');
  body.addColorStop(0.6, '#0a0607');
  body.addColorStop(1, '#020101');
  setGlow(ctx, `rgba(230,38,60,${0.85 * Math.min(1, aura + 0.3)})`, 5);
  ctx.fillStyle = body;
  ctx.fill();
  noGlow(ctx);
  ctx.save();
  ctx.clip();
  const sx = cx - 0.36 * s;
  const sp = ctx.createLinearGradient(sx - 0.1 * s, 0, sx + 0.1 * s, 0);
  sp.addColorStop(0, 'rgba(255,230,220,0)');
  sp.addColorStop(0.5, 'rgba(255,230,220,0.22)');
  sp.addColorStop(1, 'rgba(255,230,220,0)');
  ctx.fillStyle = sp;
  ctx.fillRect(sx - 0.1 * s, cy - 0.8 * s, 0.2 * s, 1.0 * s);
  if (drape) {
    // Magenta-crimson silk with gold zari, crossed by a jasmine and rose garland.
    const dy = cy + 0.36 * s;
    ctx.beginPath();
    ctx.moveTo(cx - s, dy + 0.12 * s);
    ctx.quadraticCurveTo(cx, dy - 0.14 * s, cx + s, dy + 0.12 * s);
    ctx.lineTo(cx + s, cy + s); ctx.lineTo(cx - s, cy + s);
    ctx.closePath();
    const silk = ctx.createLinearGradient(0, dy - 0.1 * s, 0, cy + s);
    silk.addColorStop(0, '#e8306a');
    silk.addColorStop(0.45, '#c0143e');
    silk.addColorStop(1, '#5e0618');
    ctx.fillStyle = silk;
    ctx.fill();
    ctx.lineWidth = Math.max(0.2, 0.025 * s);
    for (let i = -5; i <= 5; i++) {
      const x = cx + i * 0.14 * s;
      ctx.strokeStyle = i % 2 ? 'rgba(60,0,12,0.35)' : 'rgba(255,140,170,0.18)';
      ctx.beginPath(); ctx.moveTo(x, dy); ctx.quadraticCurveTo(x + 0.05 * s, cy + 0.65 * s, x - 0.03 * s, cy + s); ctx.stroke();
    }
    const zari = (off, lw) => {
      ctx.strokeStyle = 'rgba(255,206,110,0.95)';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(cx - s, dy + 0.12 * s + off);
      ctx.quadraticCurveTo(cx, dy - 0.14 * s + off, cx + s, dy + 0.12 * s + off);
      ctx.stroke();
    };
    zari(0.02 * s, Math.max(0.3, 0.06 * s));
    zari(0.12 * s, Math.max(0.2, 0.022 * s));
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const x = mix(cx - 0.7 * s, cx + 0.7 * s, t);
      const y = (1 - t) * (1 - t) * (dy + 0.06 * s) + 2 * (1 - t) * t * (dy + 0.3 * s) + t * t * (dy + 0.06 * s);
      ctx.fillStyle = i % 3 === 1 ? '#ff3a4e' : '#fffaf0';
      ctx.beginPath(); ctx.arc(x, y + 0.08 * s, Math.max(0.35, 0.038 * s), 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
  // Two wide golden-rimmed almond eyes, slightly lifted at the outer corners.
  const ey = cy - 0.1 * s, ew = 0.2 * s, eh = 0.085 * s;
  for (const side of [-1, 1]) {
    const x = cx + side * 0.26 * s;
    const ox = x + side * ew, oy = ey - eh * 0.6;
    const ix = x - side * ew, iy = ey + eh * 0.2;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.quadraticCurveTo(x, ey - eh * 2.2, ox, oy);
    ctx.quadraticCurveTo(x, ey + eh * 1.7, ix, iy);
    ctx.closePath();
    setGlow(ctx, `rgba(255,200,90,${0.9 * eyeGlow})`, 4 * eyeGlow);
    ctx.fillStyle = '#fff3dc';
    ctx.fill();
    noGlow(ctx);
    ctx.clip();
    ctx.fillStyle = '#160807';
    ctx.beginPath(); ctx.arc(x - side * 0.015 * s, ey - eh * 0.15, eh * 0.95, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,236,190,0.95)';
    ctx.beginPath(); ctx.arc(x - side * 0.015 * s - eh * 0.3, ey - eh * 0.45, eh * 0.26, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = '#ffcf6a';
    ctx.lineWidth = Math.max(0.25, 0.03 * s);
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.quadraticCurveTo(x, ey - eh * 2.2, ox, oy);
    ctx.quadraticCurveTo(x, ey + eh * 1.7, ix, iy);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
  // Trinetra: the vertical flaming third eye, with the kumkum bindu below it.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const ty = cy - 0.43 * s, th = 0.13 * s, tw = 0.05 * s;
  flameTongue(ctx, cx, ty - th * 0.6, th * 1.3, tw * 1.2, 'rgba(255,184,61,0.9)', 'rgba(230,38,60,0)');
  setGlow(ctx, `rgba(255,200,90,${eyeGlow})`, 5 * eyeGlow);
  const tg = ctx.createLinearGradient(0, ty - th, 0, ty + th);
  tg.addColorStop(0, '#fff0c8');
  tg.addColorStop(0.5, '#ffb83d');
  tg.addColorStop(1, '#e6263c');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(cx, ty - th);
  ctx.quadraticCurveTo(cx + tw * 2, ty, cx, ty + th);
  ctx.quadraticCurveTo(cx - tw * 2, ty, cx, ty - th);
  ctx.fill();
  noGlow(ctx);
  ctx.restore();
  ctx.save();
  glowDot(ctx, cx, cy - 0.24 * s, 0.1 * s, 'rgba(255,80,80,0.8)', 'rgba(230,38,60,0)');
  ctx.fillStyle = '#e6263c';
  ctx.beginPath(); ctx.arc(cx, cy - 0.24 * s, Math.max(0.45, 0.042 * s), 0, TAU); ctx.fill();
  // Golden nath: a single circular nose ring with a small ruby.
  ctx.strokeStyle = '#ffcf6a';
  ctx.lineWidth = Math.max(0.25, 0.026 * s);
  setGlow(ctx, 'rgba(255,200,90,0.8)', 2);
  ctx.beginPath(); ctx.arc(cx + 0.07 * s, cy + 0.12 * s, 0.075 * s, -Math.PI * 0.35, Math.PI * 1.45); ctx.stroke();
  noGlow(ctx);
  ctx.fillStyle = '#ff3a4e';
  ctx.beginPath(); ctx.arc(cx + 0.07 * s, cy + 0.195 * s, Math.max(0.3, 0.022 * s), 0, TAU); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ===========================================================================
// 4. LINE STYLES (each one paints the same yantra in its own visual language)
// ===========================================================================

function lsNalicht(ctx, rnd) {
  radialBg(ctx, '#121220', '#020203', CX, CY, 96);
  starField(ctx, rnd, 26, '255,236,200', 0.35, 0.45);
  const base = yantraGeometry(CX, CY, 36);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Phosphor afterglow: two fading ghosts trailing the rotation.
  const ghosts = [[-0.16, 0.10], [-0.08, 0.20]];
  for (const [ang, a] of ghosts) {
    ctx.strokeStyle = `rgba(230,150,60,${a})`;
    ctx.lineWidth = 1.2;
    strokeLines(ctx, rotateGeometry(base, ang).lines);
  }
  setGlow(ctx, 'rgba(255,186,80,0.9)', 7);
  ctx.strokeStyle = 'rgba(245,180,80,0.55)';
  ctx.lineWidth = 2.4;
  strokeLines(ctx, base.lines);
  noGlow(ctx);
  ctx.strokeStyle = 'rgba(255,240,205,0.95)';
  ctx.lineWidth = 0.8;
  strokeLines(ctx, base.lines);
  glowDot(ctx, CX, CY, 9, 'rgba(255,246,220,1)', 'rgba(255,170,60,0)');
  ctx.restore();
}

function lsSumi(ctx, rnd) {
  // Washi paper with long fibers and a soft warm vignette.
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const n = fbm(u * 0.06, v * 0.06, 3);
    const fiber = Math.pow(noise2(u * 0.05 + 3, v * 0.9), 6) * 0.10;
    const grain = (hash2(u * 7 | 0, v * 7 | 0) - 0.5) * 0.025;
    const base = 0.93 + (n - 0.5) * 0.06 - fiber + grain;
    o[0] = base * 0.985; o[1] = base * 0.94; o[2] = base * 0.84;
  });
  vignette(ctx, 0.22, '120,90,50');
  const geo = yantraGeometry(CX, CY - 1, 35);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const ln of geo.lines) {
    const pts = resample(ln.pts, ln.closed, 1.1);
    const n = pts.length / 2;
    const wBase = ln.kind === 'tri' ? 1.9 : ln.kind === 'petal' ? 1.2 : 1.5;
    const phase = rnd() * TAU;
    for (let i = 0; i < n - 1; i++) {
      const t = i / (n - 1);
      const taper = Math.pow(Math.sin(Math.PI * clamp(t * 1.04 - 0.02)), 0.55);
      const wob = 0.75 + 0.35 * Math.sin(t * 9 + phase);
      const wdt = Math.max(0.18, wBase * taper * wob);
      const dry = noise2(i * 0.35 + phase, ln.pts.length) > 0.82 ? 0.45 : 0.92;
      ctx.strokeStyle = `rgba(16,12,10,${dry})`;
      ctx.lineWidth = wdt;
      ctx.beginPath();
      ctx.moveTo(pts[i * 2], pts[i * 2 + 1]);
      ctx.lineTo(pts[i * 2 + 2], pts[i * 2 + 3]);
      ctx.stroke();
    }
    // Ink bleed halo into the paper fibers.
    ctx.strokeStyle = 'rgba(30,24,20,0.07)';
    ctx.lineWidth = wBase * 2.6;
    ctx.beginPath();
    tracePoly(ctx, ln.pts, ln.closed);
    ctx.stroke();
  }
  // Bindu: a wet ink drop.
  glowDot(ctx, CX, CY - 1, 4.2, 'rgba(10,8,6,0.95)', 'rgba(10,8,6,0)');
  ctx.fillStyle = '#0c0907';
  ctx.beginPath(); ctx.arc(CX, CY - 1, 1.9, 0, TAU); ctx.fill();
  // Vermilion hanko seal.
  ctx.fillStyle = 'rgba(190,40,30,0.88)';
  ctx.fillRect(136, 68, 13, 13);
  ctx.strokeStyle = 'rgba(245,225,210,0.85)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(139, 71); ctx.lineTo(146, 71);
  ctx.moveTo(142.5, 71); ctx.lineTo(142.5, 78.5);
  ctx.moveTo(139, 75); ctx.lineTo(146, 75);
  ctx.moveTo(139, 78.5); ctx.lineTo(146, 78.5);
  ctx.stroke();
  ctx.restore();
}

function lsBlauwdruk(ctx) {
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const n = fbm(u * 0.05, v * 0.05, 3);
    const t = v / H;
    o[0] = 0.06 + n * 0.04;
    o[1] = mix(0.26, 0.18, t) + n * 0.05;
    o[2] = mix(0.52, 0.38, t) + n * 0.07;
  });
  ctx.save();
  ctx.lineWidth = 0.35;
  ctx.strokeStyle = 'rgba(200,228,255,0.12)';
  ctx.beginPath();
  for (let x = 0; x <= W; x += 5) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
  for (let y = 0; y <= H; y += 5) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(210,235,255,0.26)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 25) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
  for (let y = 0; y <= H; y += 25) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
  ctx.stroke();
  // Construction lines: dashed axes and a dashed circumscribed circle.
  ctx.setLineDash([2, 1.6]);
  ctx.strokeStyle = 'rgba(160,225,255,0.55)';
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  ctx.moveTo(CX, 2); ctx.lineTo(CX, H - 2);
  ctx.moveTo(30, CY); ctx.lineTo(W - 30, CY);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(CX, CY, 41, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  // Main drawing in crisp white ink.
  const geo = yantraGeometry(CX, CY, 35);
  ctx.strokeStyle = 'rgba(242,250,255,0.96)';
  ctx.lineWidth = 0.75;
  ctx.lineJoin = 'miter';
  setGlow(ctx, 'rgba(120,210,255,0.6)', 2);
  strokeLines(ctx, geo.lines);
  noGlow(ctx);
  ctx.beginPath(); ctx.arc(CX, CY, 1.6, 0, TAU); ctx.stroke();
  // Dimension line with arrowheads and label.
  const y = 86;
  ctx.strokeStyle = 'rgba(200,238,255,0.9)';
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  ctx.moveTo(CX - 35, y); ctx.lineTo(CX + 35, y);
  ctx.moveTo(CX - 35, y - 3); ctx.lineTo(CX - 35, y + 2);
  ctx.moveTo(CX + 35, y - 3); ctx.lineTo(CX + 35, y + 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(220,244,255,0.95)';
  ctx.beginPath();
  ctx.moveTo(CX - 35, y); ctx.lineTo(CX - 32, y - 1.1); ctx.lineTo(CX - 32, y + 1.1); ctx.closePath();
  ctx.moveTo(CX + 35, y); ctx.lineTo(CX + 32, y - 1.1); ctx.lineTo(CX + 32, y + 1.1); ctx.closePath();
  ctx.fill();
  ctx.font = '5px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('R 35', CX, y - 1.6);
  // Title block.
  ctx.strokeStyle = 'rgba(210,238,255,0.6)';
  ctx.lineWidth = 0.4;
  ctx.strokeRect(128, 74, 28, 14);
  ctx.beginPath(); ctx.moveTo(128, 81); ctx.lineTo(156, 81); ctx.moveTo(140, 81); ctx.lineTo(140, 88); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '4px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('YANTRA', 130, 79.5);
  ctx.fillText('1:1', 130, 86.4);
  ctx.fillText('A4', 143, 86.4);
  // Ruler ticks along the left edge.
  ctx.beginPath();
  for (let yy = 5; yy < H; yy += 5) {
    const len = yy % 25 === 0 ? 4 : 2;
    ctx.moveTo(0, yy + 0.5); ctx.lineTo(len, yy + 0.5);
  }
  ctx.stroke();
  ctx.restore();
}

function lsGoudgravure(ctx) {
  radialBg(ctx, '#3e2914', '#0f0904', CX, CY - 6, 100);
  ctx.save();
  // Plate hatching in two directions.
  ctx.lineWidth = 0.35;
  ctx.strokeStyle = 'rgba(220,170,90,0.07)';
  ctx.beginPath();
  for (let k = -H; k < W; k += 2.2) { ctx.moveTo(k, 0); ctx.lineTo(k + H, H); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  for (let k = 0; k < W + H; k += 3.1) { ctx.moveTo(k, 0); ctx.lineTo(k - H, H); }
  ctx.stroke();
  // Plate border with a bevel.
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(4.6, 4.6, W - 8.4, H - 8.4);
  ctx.strokeStyle = 'rgba(226,182,98,0.55)';
  ctx.lineWidth = 0.5;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.strokeRect(6.4, 6.4, W - 12.8, H - 12.8);

  const geo = yantraGeometry(CX, CY, 35);
  // Hatch-fill the two big triangles with fine engraved lines.
  for (const ln of geo.lines.filter(l => l.kind === 'tri').slice(0, 2)) {
    ctx.save();
    ctx.beginPath();
    tracePoly(ctx, ln.pts, true);
    ctx.clip();
    ctx.strokeStyle = 'rgba(230,186,100,0.38)';
    ctx.lineWidth = 0.32;
    ctx.beginPath();
    for (let k = -60; k < 60; k += 1.5) {
      ctx.moveTo(CX - 60, CY + k); ctx.lineTo(CX + 60, CY + k - 34);
    }
    ctx.stroke();
    ctx.restore();
  }
  // Petal stipple.
  ctx.fillStyle = 'rgba(240,200,120,0.5)';
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU - Math.PI / 2;
    for (let j = 0; j < 7; j++) {
      const rr = 35 * (0.76 + j * 0.028);
      const aa = a + (j % 2 ? 0.05 : -0.05);
      ctx.fillRect(CX + Math.cos(aa) * rr, CY + Math.sin(aa) * rr, 0.5, 0.5);
    }
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Engraved groove: dark offset, gold body, bright burr highlight.
  ctx.translate(0.55, 0.6);
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 1.5;
  strokeLines(ctx, geo.lines);
  ctx.translate(-0.55, -0.6);
  const grad = ctx.createLinearGradient(CX - 36, CY - 36, CX + 36, CY + 36);
  grad.addColorStop(0, '#fbe3a0');
  grad.addColorStop(0.45, '#d9a850');
  grad.addColorStop(1, '#8a5a22');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 1.05;
  strokeLines(ctx, geo.lines);
  ctx.translate(-0.3, -0.3);
  ctx.strokeStyle = 'rgba(255,244,205,0.55)';
  ctx.lineWidth = 0.3;
  strokeLines(ctx, geo.lines);
  ctx.translate(0.3, 0.3);
  glowDot(ctx, CX, CY, 3, 'rgba(255,232,170,1)', 'rgba(200,140,60,0)');
  ctx.restore();
}

function lsNeon(ctx, rnd) {
  fillBg(ctx, '#020206');
  ctx.save();
  // Faint perspective floor grid.
  ctx.strokeStyle = 'rgba(120,40,160,0.22)';
  ctx.lineWidth = 0.35;
  ctx.beginPath();
  for (let i = -8; i <= 8; i++) { ctx.moveTo(CX + i * 4, 70); ctx.lineTo(CX + i * 22, H); }
  for (let j = 0; j < 5; j++) { const y = 70 + j * j * 1.4; ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Two crossing laser beams.
  const beam = (x0, y0, x1, y1, col) => {
    ctx.strokeStyle = col; ctx.lineWidth = 2.4; setGlow(ctx, col, 6);
    ctx.globalAlpha = 0.28;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    noGlow(ctx); ctx.globalAlpha = 0.85;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.globalAlpha = 1;
  };
  beam(0, 12, W, 70, '#ff2df0');
  beam(0, 82, W, 18, '#22eaff');
  const geo = yantraGeometry(CX, CY, 34);
  const tris = geo.lines.filter(l => l.kind === 'tri');
  const rest = geo.lines.filter(l => l.kind !== 'tri');
  const neon = (lines, col) => {
    setGlow(ctx, col, 9);
    ctx.strokeStyle = hexA(col, 0.35); ctx.lineWidth = 3.6; strokeLines(ctx, lines);
    setGlow(ctx, col, 4);
    ctx.strokeStyle = hexA(col, 0.85); ctx.lineWidth = 1.4; strokeLines(ctx, lines);
    noGlow(ctx);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 0.45; strokeLines(ctx, lines);
  };
  neon(rest, '#ff2fe6');
  neon(tris, '#1fe8ff');
  glowDot(ctx, CX, CY, 7, 'rgba(255,255,255,1)', 'rgba(60,230,255,0)');
  // Hot spark points where the beams cross the circle.
  for (let i = 0; i < 5; i++) sparkle(ctx, 20 + rnd() * 120, 14 + rnd() * 64, 1.4 + rnd() * 1.4, 'rgba(220,255,255,0.7)', 0.3);
  ctx.restore();
}

function lsSterrenstof(ctx, rnd) {
  radialBg(ctx, '#14112c', '#020208', CX, CY, 100);
  // Milky haze.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowDot(ctx, CX - 30, CY + 10, 40, 'rgba(90,70,170,0.18)', 'rgba(0,0,0,0)');
  glowDot(ctx, CX + 36, CY - 12, 34, 'rgba(60,90,170,0.14)', 'rgba(0,0,0,0)');
  starField(ctx, rnd, 60, '220,220,255', 0.45, 0.4);
  const geo = yantraGeometry(CX, CY, 36);
  const tones = ['255,250,235', '255,226,160', '230,220,255', '255,255,255'];
  for (const ln of geo.lines) {
    const pts = resample(ln.pts, ln.closed, 1.15);
    for (let i = 0; i < pts.length; i += 2) {
      const x = pts[i] + (rnd() - 0.5) * 1.3;
      const y = pts[i + 1] + (rnd() - 0.5) * 1.3;
      const r = 0.18 + Math.pow(rnd(), 3) * 0.9;
      const tone = tones[(rnd() * tones.length) | 0];
      ctx.fillStyle = `rgba(${tone},${0.45 + rnd() * 0.55})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      if (rnd() < 0.035) sparkle(ctx, x, y, 1.6 + rnd() * 1.6, `rgba(${tone},0.85)`, 0.28);
    }
  }
  sparkle(ctx, CX, CY, 6, 'rgba(255,250,230,0.95)', 0.45);
  glowDot(ctx, CX, CY, 6, 'rgba(255,240,200,0.9)', 'rgba(255,200,120,0)');
  ctx.restore();
}

function lsKalligrafie(ctx, rnd) {
  radialBg(ctx, '#2a120a', '#070302', CX, CY, 100);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const geo = yantraGeometry(CX, CY, 35);
  const cols = [[255, 214, 120], [255, 150, 50], [226, 84, 28], [150, 36, 18]];
  const colAt = (t) => {
    const f = clamp(t) * (cols.length - 1);
    const i = Math.min(cols.length - 2, Math.floor(f));
    const k = f - i;
    return [mix(cols[i][0], cols[i + 1][0], k), mix(cols[i][1], cols[i + 1][1], k), mix(cols[i][2], cols[i + 1][2], k)];
  };
  ctx.lineCap = 'round';
  for (const ln of geo.lines) {
    const pts = resample(ln.pts, ln.closed, 1.0);
    const n = pts.length / 2;
    if (n < 3) continue;
    const wBase = ln.kind === 'tri' ? 2.8 : ln.kind === 'petal' ? 1.6 : 2.1;
    const bristles = 6;
    const seed = rnd() * 100;
    for (let b = 0; b < bristles; b++) {
      const off = (b / (bristles - 1) - 0.5);
      for (let i = 0; i < n - 1; i++) {
        const t = i / (n - 1);
        // Pressure: a heavy entry, a lifting tail.
        const press = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.03)), 0.7) * (1.15 - 0.55 * t);
        const x0 = pts[i * 2], y0 = pts[i * 2 + 1], x1 = pts[i * 2 + 2], y1 = pts[i * 2 + 3];
        const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
        const nx = -dy / l, ny = dx / l;
        const o = off * wBase * press;
        const dryGap = noise2(i * 0.28 + b * 3.1, seed) > 0.76 - 0.25 * t;
        if (dryGap && Math.abs(off) > 0.15) continue;
        const [r, g, bl] = colAt(t * 0.85 + Math.abs(off) * 0.4);
        ctx.strokeStyle = `rgba(${r | 0},${g | 0},${bl | 0},${0.22 + 0.2 * (1 - Math.abs(off))})`;
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(x0 + nx * o, y0 + ny * o);
        ctx.lineTo(x1 + nx * o, y1 + ny * o);
        ctx.stroke();
      }
    }
  }
  // Embers drifting off the strokes.
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU, rr = 20 + rnd() * 36;
    glowDot(ctx, CX + Math.cos(a) * rr * 1.5, CY + Math.sin(a) * rr, 0.6 + rnd() * 1.4, 'rgba(255,170,70,0.9)', 'rgba(255,80,20,0)');
  }
  glowDot(ctx, CX, CY, 6, 'rgba(255,230,160,1)', 'rgba(255,100,30,0)');
  ctx.restore();
}

// ---- Starlight Flora ------------------------------------------------------

function starlightSky(ctx, rnd, threads = 80) {
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const t = v / H;
    const n = fbm(u * 0.03, v * 0.05, 3);
    o[0] = mix(0.045, 0.016, t) + n * 0.03;
    o[1] = mix(0.060, 0.024, t) + n * 0.03;
    o[2] = mix(0.200, 0.065, t) + n * 0.08;
  });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  starField(ctx, rnd, 40, '255,240,210', 0.5, 0.35);
  ctx.restore();
  starlightRain(ctx, rnd, threads);
}

// Fine vertical threads of golden starlight rain, over whatever is already painted.
function starlightRain(ctx, rnd, threads = 80, maxY = H * 0.8) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < threads; i++) {
    const x = rnd() * W;
    const y0 = -10 + rnd() * maxY;
    const len = 8 + rnd() * 34;
    const g = ctx.createLinearGradient(x, y0, x, y0 + len);
    const a = 0.25 + rnd() * 0.55;
    g.addColorStop(0, 'rgba(255,214,140,0)');
    g.addColorStop(0.85, `rgba(255,222,150,${a})`);
    g.addColorStop(1, `rgba(255,248,220,${Math.min(1, a + 0.3)})`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 0.25 + rnd() * 0.35;
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 + len); ctx.stroke();
    if (rnd() < 0.35) glowDot(ctx, x, y0 + len, 1.1, 'rgba(255,246,215,0.9)', 'rgba(255,210,130,0)');
  }
  ctx.restore();
}

let floraPreviewImg = null;
let floraPreviewReady = false;
function ensureFloraPreviewImg() {
  if (floraPreviewReady || floraPreviewImg || typeof Image === 'undefined') return;
  floraPreviewImg = new Image();
  floraPreviewImg.decoding = 'async';
  floraPreviewImg.onload = () => {
    floraPreviewReady = true;
    for (const key of [...urlCache.keys()]) {
      if (key.includes('|sterrentuin|') || key.includes('|flora|') || key.includes('|sterrentuin-hof|')) {
        urlCache.delete(key);
      }
    }
    if (typeof document !== 'undefined') {
      const els = document.querySelectorAll(
        '[data-preview-id="sterrentuin"], [data-preview-id="flora"], [data-preview-id="sterrentuin-hof"]'
      );
      const sc = defaultScale();
      for (const el of els) {
        if (el.getAttribute('data-preview-applied')) {
          try { applyThumb(el, sc, true); } catch {}
        }
      }
    }
  };
  floraPreviewImg.src = 'assets/flora-crafted-12f.webp';
}

function nightFlora(ctx, rnd, groundY = H, count = 11, scale = 1) {
  ensureFloraPreviewImg();
  if (floraPreviewReady && floraPreviewImg) {
    ctx.save();
    const drawH = H * clamp(0.96 * scale, 0.85, 1.18);
    const drawY = groundY - drawH;
    // Soft midnight ground darkening so photorealistic petals pop with rich chiaroscuro.
    const shade = ctx.createLinearGradient(0, groundY - drawH * 0.52, 0, groundY);
    shade.addColorStop(0, 'rgba(2,4,10,0)');
    shade.addColorStop(1, 'rgba(2,4,10,0.62)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, groundY - drawH * 0.52, W, drawH * 0.52);
    ctx.globalCompositeOperation = 'screen';
    const tileW = (floraPreviewImg.naturalWidth || 2560) * 0.25;
    const tileH = (floraPreviewImg.naturalHeight || 1080) / 3;
    ctx.drawImage(floraPreviewImg, 0, 0, tileW, tileH, 0, drawY, W, drawH);
    // Crisp warm-amber, flame-gold & ivory @JenPanepinto quantum star-orbs on the real nocturnal petals.
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 42; i++) {
      const x = rnd() * W;
      const y = groundY - (0.04 + rnd() * 0.44) * drawH;
      const r = 0.45 + rnd() * 0.95;
      const halo = i % 3 === 0 ? 'rgba(255,152,28,0.92)' : 'rgba(255,228,145,0.95)';
      glowDot(ctx, x, y, r * 2.3, halo, 'rgba(255,140,20,0)');
    }
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const jewel = {
    plum: [150, 60, 170], cobalt: [70, 110, 255], emerald: [40, 210, 140], peach: [255, 160, 140], gold: [255, 214, 120],
  };
  const kinds = ['delph', 'bloom', 'bell', 'bloom', 'leaf', 'delph', 'bloom'];
  for (let i = 0; i < count; i++) {
    const x = (i + 0.3 + rnd() * 0.5) * (W / count);
    const hgt = (16 + rnd() * 24) * scale;
    const lean = (rnd() - 0.5) * 10 * scale;
    const kind = kinds[(rnd() * kinds.length) | 0];
    const tx = x + lean, ty = groundY - hgt;
    // Stem.
    ctx.strokeStyle = 'rgba(60,190,130,0.45)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.quadraticCurveTo(x + lean * 0.2, groundY - hgt * 0.6, tx, ty);
    ctx.stroke();
    // Leaves.
    ctx.fillStyle = 'rgba(30,170,110,0.35)';
    for (let l = 0; l < 2; l++) {
      const ly = groundY - hgt * (0.25 + l * 0.25);
      const lx = x + lean * (0.1 + l * 0.15);
      ctx.beginPath();
      ctx.ellipse(lx + (l ? 3 : -3) * scale, ly, 3.2 * scale, 1.1 * scale, l ? -0.5 : 0.5, 0, TAU);
      ctx.fill();
    }
    if (kind === 'delph') {
      // Cobalt delphinium spike: stacked glowing florets.
      for (let k = 0; k < 7; k++) {
        const fy = ty + k * 2.2 * scale;
        const fx = tx - lean * 0.06 * k;
        const r = (1.6 - k * 0.12) * scale;
        glowDot(ctx, fx, fy, r * 2.4, `rgba(${jewel.cobalt.join(',')},0.35)`, 'rgba(0,0,0,0)');
        ctx.fillStyle = `rgba(150,180,255,0.75)`;
        ctx.beginPath(); ctx.arc(fx, fy, r * 0.6, 0, TAU); ctx.fill();
      }
    } else if (kind === 'bell') {
      // Plum bell flowers hanging from an arched stem.
      for (let k = 0; k < 3; k++) {
        const bx = tx + (k - 1) * 3.5 * scale, by = ty + 2 + k % 2 * 2;
        glowDot(ctx, bx, by, 4 * scale, `rgba(${jewel.plum.join(',')},0.45)`, 'rgba(0,0,0,0)');
        ctx.fillStyle = 'rgba(220,140,240,0.7)';
        ctx.beginPath();
        ctx.moveTo(bx - 1.4 * scale, by - 1.2 * scale);
        ctx.quadraticCurveTo(bx, by - 2.6 * scale, bx + 1.4 * scale, by - 1.2 * scale);
        ctx.lineTo(bx + 1.8 * scale, by + 1.4 * scale);
        ctx.lineTo(bx - 1.8 * scale, by + 1.4 * scale);
        ctx.closePath();
        ctx.fill();
      }
    } else if (kind === 'leaf') {
      ctx.fillStyle = 'rgba(40,220,150,0.45)';
      ctx.beginPath();
      ctx.ellipse(tx, ty + 2, 2.2 * scale, 5 * scale, lean * 0.02, 0, TAU);
      ctx.fill();
    } else {
      // Iridescent peach-rose five-petal bloom with a golden heart.
      const pr = (3.2 + rnd() * 1.6) * scale;
      glowDot(ctx, tx, ty, pr * 3, 'rgba(255,150,140,0.35)', 'rgba(0,0,0,0)');
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * TAU + rnd() * 0.3;
        const hue = p % 2 ? 'rgba(255,170,150,0.75)' : 'rgba(255,200,215,0.7)';
        ctx.fillStyle = hue;
        ctx.beginPath();
        ctx.ellipse(tx + Math.cos(a) * pr * 0.7, ty + Math.sin(a) * pr * 0.7, pr * 0.62, pr * 0.32, a, 0, TAU);
        ctx.fill();
      }
      glowDot(ctx, tx, ty, pr * 0.7, 'rgba(255,236,160,1)', 'rgba(255,200,100,0)');
    }
  }
  // Golden pollen motes.
  for (let i = 0; i < 30; i++) {
    const x = rnd() * W, y = groundY - rnd() * 46 * scale;
    glowDot(ctx, x, y, 0.5 + rnd() * 1.2, 'rgba(255,226,140,0.95)', 'rgba(255,200,100,0)');
  }
  // Ground glow.
  const g = ctx.createLinearGradient(0, groundY - 16, 0, groundY);
  g.addColorStop(0, 'rgba(40,120,110,0)');
  g.addColorStop(1, 'rgba(60,140,120,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, groundY - 16, W, 16);
  ctx.restore();
}

function lsSterrentuin(ctx, rnd) {
  starlightSky(ctx, rnd, 70);
  // The lotus yantra floats above the garden in peach-rose and jade-gold.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const geo = yantraGeometry(CX, CY - 8, 27, 12);
  setGlow(ctx, 'rgba(255,160,150,0.9)', 6);
  ctx.strokeStyle = 'rgba(255,150,140,0.45)';
  ctx.lineWidth = 2;
  strokeLines(ctx, geo.lines.filter(l => l.kind === 'petal'));
  setGlow(ctx, 'rgba(150,240,170,0.9)', 5);
  ctx.strokeStyle = 'rgba(170,240,150,0.5)';
  strokeLines(ctx, geo.lines.filter(l => l.kind !== 'petal'));
  noGlow(ctx);
  ctx.strokeStyle = 'rgba(255,240,215,0.9)';
  ctx.lineWidth = 0.6;
  strokeLines(ctx, geo.lines);
  glowDot(ctx, CX, CY - 8, 6, 'rgba(255,246,220,1)', 'rgba(255,200,140,0)');
  ctx.restore();
  nightFlora(ctx, rnd, H, 12, 0.85);
}

// ---- Hexapole Matrix ------------------------------------------------------
// Complex potential W(z) = sum_k (-1)^k log(z - p_k) with six poles on a hexagon.
// The velocity field is conj(W'(z)) = sum_k s_k (z - p_k) / |z - p_k|^2, so the
// streamlines run from the three sources into the three sinks.

const HEX_COLS = ['#ffe600', '#00e5ff', '#ff1fcf', '#ff2440', '#2d5bff', '#ffffff'];

function hexPoints(cx, cy, R, rot = -Math.PI / 2) {
  return polyPts(cx, cy, R, 6, rot);
}

function insideHex(x, y, cx, cy, R) {
  // Pointy-top hexagon test.
  const dx = Math.abs(x - cx), dy = Math.abs(y - cy);
  const w = R * Math.sqrt(3) / 2;
  if (dx > w) return false;
  return dy <= R - dx / Math.sqrt(3);
}

function hexField(ctx, rnd, opts) {
  const { cx = CX, cy = CY, R = 42, poleR = 0.56, clipHex = true, seedsPer = 14, centerStar = true, pixel = 1.7 } = opts || {};
  const poles = [];
  for (let k = 0; k < 6; k++) {
    const a = -Math.PI / 2 + k * TAU / 6;
    poles.push({ x: cx + Math.cos(a) * R * poleR, y: cy + Math.sin(a) * R * poleR, s: k % 2 ? -1 : 1, k });
  }
  const vel = (x, y) => {
    let vx = 0, vy = 0;
    for (const p of poles) {
      const dx = x - p.x, dy = y - p.y;
      const d2 = dx * dx + dy * dy + 1e-3;
      vx += p.s * dx / d2; vy += p.s * dy / d2;
    }
    return [vx, vy];
  };
  const inside = (x, y) => clipHex ? insideHex(x, y, cx, cy, R - 1.2) : (x > 1 && x < W - 1 && y > 1 && y < H - 1);
  const cell = pixel;
  const seen = new Set();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const src of poles.filter(p => p.s > 0)) {
    for (let i = 0; i < seedsPer; i++) {
      const a = (i / seedsPer) * TAU + 0.11;
      let x = src.x + Math.cos(a) * 2.6, y = src.y + Math.sin(a) * 2.6;
      const col = HEX_COLS[(src.k / 2 * 2 + i) % HEX_COLS.length];
      const [cr, cg, cb] = hexToRgb(col);
      let travelled = 0;
      for (let step = 0; step < 420; step++) {
        // RK2 step with a normalized direction.
        let [vx, vy] = vel(x, y);
        let l = Math.hypot(vx, vy) || 1;
        const mx = x + (vx / l) * 0.45, my = y + (vy / l) * 0.45;
        [vx, vy] = vel(mx, my);
        l = Math.hypot(vx, vy) || 1;
        x += (vx / l) * 0.9; y += (vy / l) * 0.9;
        travelled += 0.9;
        if (!inside(x, y)) break;
        let hitSink = false;
        for (const p of poles) if (p.s < 0 && Math.hypot(x - p.x, y - p.y) < 2.4) hitSink = true;
        if (hitSink) break;
        // Quantize into pixel cells with a dash rhythm (3 on, 1 off).
        const gx = Math.round(x / cell), gy = Math.round(y / cell);
        const key = gx * 4096 + gy;
        if (seen.has(key)) continue;
        seen.add(key);
        if (Math.floor(travelled / cell) % 4 === 3) continue;
        const dc = Math.hypot(x - cx, y - cy) / R;
        const a2 = 0.55 + 0.45 * (1 - dc);
        ctx.fillStyle = `rgba(${cr},${cg},${cb},${a2})`;
        ctx.fillRect(gx * cell - cell * 0.42, gy * cell - cell * 0.42, cell * 0.84, cell * 0.84);
      }
    }
  }
  ctx.restore();
  // Dark circular poles with thin rings.
  ctx.save();
  for (const p of poles) {
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = p.s > 0 ? 'rgba(255,230,60,0.85)' : 'rgba(60,220,255,0.85)';
    ctx.lineWidth = 0.45;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, TAU); ctx.stroke();
  }
  if (centerStar) {
    ctx.globalCompositeOperation = 'lighter';
    glowDot(ctx, cx, cy, 12, 'rgba(255,240,120,0.95)', 'rgba(255,200,0,0)');
    glowDot(ctx, cx, cy, 4, 'rgba(255,255,255,1)', 'rgba(255,250,200,0)');
    ctx.strokeStyle = 'rgba(255,252,220,0.95)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + k * TAU / 6;
      const len = k % 2 ? 7 : 11;
      ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    }
    ctx.stroke();
  }
  ctx.restore();
  return poles;
}

function hexFrame(ctx, cx, cy, R, ticks = true) {
  const pts = hexPoints(cx, cy, R);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 0.6;
  ctx.beginPath(); tracePoly(ctx, pts, true); ctx.stroke();
  ctx.setLineDash([1, 1.4]);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 0.35;
  ctx.beginPath(); tracePoly(ctx, hexPoints(cx, cy, R * 0.82), true); ctx.stroke();
  ctx.setLineDash([]);
  if (ticks) {
    // Telemetry ticks along each edge, pointing outward.
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    for (let e = 0; e < 6; e++) {
      const x0 = pts[e * 2], y0 = pts[e * 2 + 1];
      const x1 = pts[((e + 1) % 6) * 2], y1 = pts[((e + 1) % 6) * 2 + 1];
      const mx = (x0 + x1) / 2 - cx, my = (y0 + y1) / 2 - cy;
      const ml = Math.hypot(mx, my);
      const nx = mx / ml, ny = my / ml;
      for (let i = 1; i < 12; i++) {
        const t = i / 12;
        const px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
        const len = i % 3 === 0 ? 2.6 : 1.2;
        ctx.moveTo(px, py); ctx.lineTo(px + nx * len, py + ny * len);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}

function lsHexapool(ctx, rnd) {
  fillBg(ctx, '#000');
  hexField(ctx, rnd, { R: 42, seedsPer: 15 });
  hexFrame(ctx, CX, CY, 42, true);
  cornerBrackets(ctx, 'rgba(255,255,255,0.55)');
}

function cornerBrackets(ctx, col) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  const m = 4, l = 7;
  ctx.moveTo(m, m + l); ctx.lineTo(m, m); ctx.lineTo(m + l, m);
  ctx.moveTo(W - m - l, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, m + l);
  ctx.moveTo(m, H - m - l); ctx.lineTo(m, H - m); ctx.lineTo(m + l, H - m);
  ctx.moveTo(W - m - l, H - m); ctx.lineTo(W - m, H - m); ctx.lineTo(W - m, H - m - l);
  ctx.stroke();
  ctx.restore();
}

// ---- Chromatic Op-Orb -----------------------------------------------------
// Black and white zebra ribbons on a sphere. Red and blue channels sample the
// stripe field at slightly shifted phases, which produces the crimson and cobalt
// chromatic fringes on every edge; cyan creeps in towards the rim.

function zebraBand(f, w) {
  // Smooth, sharp step on a sine: 1 = white ribbon, 0 = black.
  const s = Math.sin(f);
  return smooth(-w, w, s);
}

function chromaOrb(ctx, rnd, cx = CX, cy = CY, R = 40, opts = {}) {
  const tilt = opts.tilt ?? 0.42;
  const freq = opts.freq ?? 7.5;
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const eyes = [
    { lat: 0.30, lon: -0.55, a: 1.0, b: 2.1, w: 0.22 },
    { lat: -0.42, lon: 0.62, a: 1.0, b: 1.7, w: 0.17 },
  ];
  const field = (lat, lon) => {
    let f = freq * lat + 1.1 * Math.sin(3 * lon + 2.2 * lat) + 0.55 * Math.sin(5 * lon - 3 * lat);
    for (const e of eyes) {
      const dx = (lon - e.lon) * Math.cos(lat), dy = lat - e.lat;
      const d2 = dx * dx + dy * dy;
      const wgt = Math.exp(-d2 / e.w / e.w * 1.6);
      const ring = 14 * Math.sqrt(dx * dx / (e.a * e.a) + dy * dy * e.b * e.b);
      f = mix(f, ring + 2.0, wgt);
    }
    return f * 2.2;
  };
  const x0 = cx - R - 3, y0 = cy - R - 3, sz = 2 * R + 6;
  paintPixels(ctx, x0, y0, sz, sz, (u, v, o) => {
    const x = (u - cx) / R, y = (v - cy) / R;
    const r2 = x * x + y * y;
    if (r2 > 1) {
      // Thin chromatic halo just outside the rim.
      const d = (Math.sqrt(r2) - 1) * R;
      const hal = Math.exp(-d * 1.4);
      o[0] = hal * (x > 0 ? 0.9 : 0.15);
      o[1] = hal * 0.12;
      o[2] = hal * (x > 0 ? 0.2 : 1.0);
      o[3] = hal;
      return;
    }
    const z = Math.sqrt(1 - r2);
    // Tilt the sphere around the x axis.
    const yy = y * ct - z * st;
    const zz = y * st + z * ct;
    const lat = Math.asin(clamp(yy, -1, 1));
    const lon = Math.atan2(x, zz);
    const f = field(lat, lon);
    const shift = 0.55 + 1.3 * r2;
    const wEdge = 0.18 + 0.5 * r2;
    const R1 = zebraBand(f + shift, wEdge);
    const G1 = zebraBand(f, wEdge);
    const B1 = zebraBand(f - shift, wEdge);
    const white = Math.min(R1, G1, B1);
    const red = clamp(R1 - white);
    const blue = clamp(B1 - white);
    const rim = Math.pow(1 - z, 2.2);
    const shade = 0.62 + 0.38 * z;
    o[0] = (white + red * 1.0 + blue * 0.08) * shade;
    o[1] = (white + red * 0.10 + blue * mix(0.30, 0.85, rim)) * shade;
    o[2] = (white + red * 0.22 + blue * 1.0) * shade;
    // Glossy specular highlight.
    const spec = Math.pow(clamp(1 - Math.hypot(x + 0.35, y + 0.42) * 1.6), 3) * 0.35;
    o[0] += spec; o[1] += spec; o[2] += spec;
    o[3] = 1;
  });
  // Fine star sparkles inside the dark bands.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 18; i++) {
    const a = rnd() * TAU, rr = Math.sqrt(rnd()) * R * 0.92;
    const sx = cx + Math.cos(a) * rr, sy = cy + Math.sin(a) * rr;
    sparkle(ctx, sx, sy, 0.8 + rnd() * 1.2, 'rgba(255,255,255,0.75)', 0.22);
  }
  ctx.restore();
}

function lsChroma(ctx, rnd) {
  fillBg(ctx, '#000');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  starField(ctx, rnd, 30, '210,225,255', 0.4, 0.35);
  ctx.restore();
  chromaOrb(ctx, rnd, CX, CY, 40);
}

// Dark wet granite: near-black stone, faint feldspar mottling and pin-point mica glints.
function wetGranite(ctx, sheenY = 30) {
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const vr = voronoi(u / 2.6, v / 2.6, 0.95);
    const mott = fbm(u * 0.09, v * 0.09, 3);
    const d = Math.hypot((u - CX) / 1.5, v - CY);
    const g = 0.026 + vr.id * 0.022 + (mott - 0.5) * 0.02;
    const glint = vr.id > 0.965 ? smooth(0.35, 0.0, vr.d1) * 0.5 : 0;
    const wet = Math.exp(-Math.pow((v - sheenY - (u - CX) * 0.08) / 9, 2)) * 0.05;
    const fade = clamp(1.15 - d / 110);
    o[0] = (g + wet + glint * 0.9) * fade + 0.004;
    o[1] = (g * 0.96 + wet * 0.75 + glint * 0.8) * fade;
    o[2] = (g * 0.94 + wet * 0.6 + glint * 0.72) * fade;
  });
}

// Obsidian & Copper: crisp warm copper yantra lines over a translucent granite Dhyanalinga.
function lsDhyanalinga(ctx, rnd) {
  wetGranite(ctx, 30);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowDot(ctx, CX, CY, 50, 'rgba(216,140,74,0.12)', 'rgba(0,0,0,0)');
  ctx.restore();
  drawDhyanalinga(ctx, CX, CY, 12.5, 30, { alpha: 0.92, rings: 0 });
  const geo = yantraGeometry(CX, CY, 36, 7);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  setGlow(ctx, 'rgba(216,140,74,0.9)', 6);
  ctx.strokeStyle = 'rgba(216,140,74,0.5)';
  ctx.lineWidth = 2.2;
  strokeLines(ctx, geo.lines);
  noGlow(ctx);
  ctx.strokeStyle = 'rgba(255,214,168,0.95)';
  ctx.lineWidth = 0.7;
  strokeLines(ctx, geo.lines);
  ctx.restore();
  drawDhyanalinga(ctx, CX, CY, 12.5, 30, { body: false, ringGlow: 1.2 });
  // The seven chakra points glow where each ring crosses the front of the stone.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const { t, y } of dhyanaRingLevels(CY, 30)) {
    const w = 12.5 * Math.sqrt(1 - t * t);
    glowDot(ctx, CX, y + w * 0.2, 2.2, 'rgba(255,226,170,0.9)', 'rgba(244,199,120,0)');
  }
  starField(ctx, rnd, 10, '255,226,190', 0.3, 0.35);
  ctx.restore();
}

// Kumkum Fire: crimson-vermilion and molten turmeric-gold lines, with flame sparks rising off them.
function lsLingaBhairavi(ctx, rnd) {
  radialBg(ctx, '#2c0907', '#060102', CX, CY + 8, 100);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 8; i++) {
    const x = 8 + i * 20.6;
    glowDot(ctx, x, H - 5, 15, 'rgba(255,140,50,0.15)', 'rgba(0,0,0,0)');
    glowDot(ctx, x, H - 6, 1.3, 'rgba(255,232,170,0.95)', 'rgba(255,160,60,0)');
  }
  ctx.restore();
  const cy = CY - 2;
  const geo = yantraGeometry(CX, cy, 35, 9);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  setGlow(ctx, 'rgba(230,38,60,0.95)', 7);
  ctx.strokeStyle = 'rgba(230,38,60,0.62)';
  ctx.lineWidth = 2.6;
  strokeLines(ctx, geo.lines);
  setGlow(ctx, 'rgba(255,184,61,0.9)', 3);
  ctx.strokeStyle = 'rgba(255,184,61,0.85)';
  ctx.lineWidth = 1.05;
  strokeLines(ctx, geo.lines);
  noGlow(ctx);
  ctx.strokeStyle = 'rgba(255,244,214,0.95)';
  ctx.lineWidth = 0.38;
  strokeLines(ctx, geo.lines);
  // Warm flame sparks lifting off the lines.
  for (const ln of geo.lines) {
    const pts = resample(ln.pts, ln.closed, 6.5);
    for (let i = 0; i < pts.length; i += 2) {
      if (rnd() > 0.32) continue;
      const h = 2.2 + rnd() * 3.2;
      flameTongue(ctx, pts[i], pts[i + 1], h, 0.9 + rnd() * 0.5,
        rnd() < 0.5 ? 'rgba(255,214,120,0.85)' : 'rgba(255,100,60,0.8)', 'rgba(230,38,60,0)');
    }
  }
  glowDot(ctx, CX, cy, 8, 'rgba(255,200,120,0.85)', 'rgba(230,38,60,0)');
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#e6263c';
  ctx.beginPath(); ctx.arc(CX, cy, 1.9, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,120,0.95)';
  ctx.lineWidth = 0.4;
  ctx.stroke();
  ctx.restore();
}

// Cobalt Trance (@majimagart kinetic cloisonne mandala): pure obsidian black with concentric
// 12/24-fold scalloped jewel rings pulsing electric cyan -> royal cobalt -> ultraviolet magenta.
function lsCobaltTrance(ctx) {
  fillBg(ctx, '#000000');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rings = [
    { r: 38, folds: 24, col: '#9e28ff', lw: 1.05, amp: 2.8 },
    { r: 30, folds: 12, col: '#2856ff', lw: 1.15, amp: 3.2 },
    { r: 22, folds: 12, col: '#00d8ff', lw: 1.25, amp: 2.6 },
    { r: 13, folds: 12, col: '#58f4ff', lw: 1.10, amp: 1.8 },
  ];
  for (const rg of rings) {
    setGlow(ctx, rg.col, 5);
    ctx.strokeStyle = rg.col;
    ctx.lineWidth = rg.lw;
    ctx.beginPath();
    for (let i = 0; i <= 144; i++) {
      const a = (i / 144) * TAU;
      const rr = rg.r + Math.sin(a * rg.folds) * rg.amp;
      const x = CX + Math.cos(a) * rr * 1.12;
      const y = CY + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    // Parallel inner cloisonne contour
    noGlow(ctx);
    ctx.strokeStyle = 'rgba(220,248,255,0.62)';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    for (let i = 0; i <= 144; i++) {
      const a = (i / 144) * TAU;
      const rr = rg.r - 2.2 + Math.sin(a * rg.folds) * (rg.amp * 0.8);
      const x = CX + Math.cos(a) * rr * 1.12;
      const y = CY + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  // 12 lotus-bud jewels between rings
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const jx = CX + Math.cos(a) * 26 * 1.12;
    const jy = CY + Math.sin(a) * 26;
    glowDot(ctx, jx, jy, 3.2, k % 2 ? 'rgba(60,240,255,0.95)' : 'rgba(170,70,255,0.95)', 'rgba(20,60,255,0)');
  }
  glowDot(ctx, CX, CY, 8, 'rgba(160,250,255,0.95)', 'rgba(30,90,255,0)');
  ctx.restore();
}

// Bioluminescent Cathedral Glass: Gothic leaded rose window cells filled with jewel cyan, emerald, cobalt, and warm gold.
function lsCathedralGlass(ctx) {
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const dx = (u - CX) / 44, dy = (v - CY) / 44;
    const r = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx);
    const petal = Math.abs(Math.sin(a * 6.0));
    const ring = Math.abs(Math.sin(r * 9.5));
    const lead = smooth(0.06, 0.14, petal) * smooth(0.06, 0.14, ring);
    const sec = Math.floor(((a + Math.PI) / TAU) * 12) % 4;
    const glow = Math.exp(-r * 0.95) * (0.45 + 0.55 * (1 - Math.abs(r - 0.65)));
    const cols = [[0.08, 0.78, 0.94], [0.16, 0.86, 0.56], [0.95, 0.64, 0.18], [0.68, 0.24, 0.92]];
    const c = cols[sec];
    o[0] = c[0] * glow * lead + 0.015;
    o[1] = c[1] * glow * lead + 0.020;
    o[2] = c[2] * glow * lead + 0.050;
  });
  const geo = yantraGeometry(CX, CY, 35, 12);
  ctx.save();
  ctx.strokeStyle = 'rgba(14,16,24,0.92)';
  ctx.lineWidth = 2.1;
  strokeLines(ctx, geo.lines);
  ctx.globalCompositeOperation = 'lighter';
  setGlow(ctx, 'rgba(90,235,255,0.85)', 4);
  ctx.strokeStyle = 'rgba(215,250,255,0.92)';
  ctx.lineWidth = 0.75;
  strokeLines(ctx, geo.lines);
  glowDot(ctx, CX, CY, 9, 'rgba(255,236,180,0.95)', 'rgba(60,220,255,0)');
  ctx.restore();
}

function lsPxlCrt(ctx) {
  ctx.fillStyle = '#030308';
  ctx.fillRect(0, 0, W, H);
  // Curved FM CRT scanlines in hot magenta, phosphor emerald & electric cyan (pxlpshr.art og.jpg)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let y = 4; y < H; y += 3.5) {
    const ny = (y / H) * 2 - 1;
    ctx.strokeStyle = (Math.floor(y / 3.5) % 3 === 0)
      ? 'rgba(255, 36, 146, 0.56)'
      : (Math.floor(y / 3.5) % 3 === 1 ? 'rgba(24, 245, 178, 0.44)' : 'rgba(20, 232, 255, 0.48)');
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 6) {
      const nx = (x / W) * 2 - 1;
      const r = Math.hypot(nx * 1.3, ny);
      const lift = Math.max(0, 1 - r) * 9.5 * Math.sin(nx * 5.2 + ny * 3.0);
      if (x === 0) ctx.moveTo(x, y - lift);
      else ctx.lineTo(x, y - lift);
    }
    ctx.stroke();
  }
  const geo = sampleYantra(CX, CY, 26);
  ctx.strokeStyle = 'rgba(255, 244, 252, 0.92)';
  ctx.lineWidth = 1.1;
  strokeLines(ctx, geo.lines);
  ctx.restore();
}

function lsDichroicCrystal(ctx) {
  ctx.fillStyle = '#070709';
  ctx.fillRect(0, 0, W, H);
  // Isometric stepped hopper-crystal cube with ruby/cobalt/cyan/gold Fresnel facets
  ctx.save();
  ctx.translate(CX, CY);
  const cols = ['#e6193c', '#1c5cff', '#00f0ff', '#16e868', '#ffb418', '#ffffff'];
  for (let i = 0; i < 6; i++) {
    const r = 34 - i * 4.8;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = cols[i % cols.length];
    ctx.lineWidth = i === 0 ? 2.4 : 1.5;
    ctx.stroke();
  }
  // Crisp white specular Fresnel chamfer lines
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -34); ctx.lineTo(0, 0); ctx.lineTo(29.4, 17);
  ctx.moveTo(0, 0); ctx.lineTo(-29.4, 17);
  ctx.stroke();
  ctx.restore();
}

function lsColorBraid(ctx) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(CX, CY);
  const R = 30;
  // Pure warm cream-white minimalist ring
  ctx.strokeStyle = '#f2f0d8';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0.25, Math.PI * 2 - 0.85);
  ctx.stroke();
  // Woven CMY sinusoidal color braid along the top arc
  const strands = [
    { col: '#00f2ff', ph: 0.0 },
    { col: '#ff08e6', ph: 2.094 },
    { col: '#ffe808', ph: 4.188 },
  ];
  ctx.globalCompositeOperation = 'lighter';
  for (const s of strands) {
    ctx.strokeStyle = s.col;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 36; i++) {
      const u = i / 36;
      const ang = -Math.PI * 0.85 + u * 1.10;
      const env = Math.sin(u * Math.PI);
      const r = R + Math.sin(u * Math.PI * 6 + s.ph) * 6.5 * env;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

const LINE_STYLES = {
  nalicht: lsNalicht,
  'sumi-inkt': lsSumi,
  blauwdruk: lsBlauwdruk,
  goudgravure: lsGoudgravure,
  'neon-laser': lsNeon,
  sterrenstof: lsSterrenstof,
  kalligrafie: lsKalligrafie,
  sterrentuin: lsSterrentuin,
  hexapool: lsHexapool,
  'chroma-sfeer': lsChroma,
  dhyanalinga: lsDhyanalinga,
  'linga-bhairavi': lsLingaBhairavi,
  'cobalt-trance': lsCobaltTrance,
  'cathedral-glass': lsCathedralGlass,
  'pxl-crt': lsPxlCrt,
  'dichroic-crystal': lsDichroicCrystal,
  'color-braid': lsColorBraid,
};

// ===========================================================================
// 5. FLUID MODES (the same small yantra, wrapped in each fluid behaviour)
// ===========================================================================

function fluidUit(ctx, rnd) {
  radialBg(ctx, '#0d0d14', '#020203', CX, CY, 96);
  starField(ctx, rnd, 14, '255,240,210', 0.25, 0.3);
  glowYantra(ctx, CX, CY, 26);
}

function fluidWierook(ctx, rnd) {
  radialBg(ctx, '#17120d', '#040302', CX, CY + 10, 100);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  // Smoke tendrils rising from below and curling around the yantra.
  for (let i = 0; i < 9; i++) {
    const x0 = 18 + i * 16 + (rnd() - 0.5) * 8;
    const amp = 4 + rnd() * 9;
    const freq = 0.07 + rnd() * 0.06;
    const ph = rnd() * TAU;
    const top = 4 + rnd() * 22;
    const pts = [];
    for (let y = H + 2; y > top; y -= 1.2) {
      const k = (H - y) / H;
      // Tendrils bend away from the yantra center.
      const push = (x0 - CX) * 0.35 * Math.exp(-Math.pow((y - CY) / 26, 2));
      pts.push(x0 + Math.sin(y * freq + ph) * amp * (0.3 + k) + push, y);
    }
    // Curl at the top end.
    const ex = pts[pts.length - 2], ey = pts[pts.length - 1];
    const dir = rnd() < 0.5 ? -1 : 1;
    for (let t = 0; t < 1; t += 0.06) {
      const a = t * TAU * 0.9;
      const rr = 4 * (1 - t);
      pts.push(ex + dir * (Math.cos(a) * rr - rr), ey - Math.sin(a) * rr);
    }
    const passes = [[7, 0.035], [3.6, 0.07], [1.6, 0.14], [0.5, 0.32]];
    for (const [lw, a] of passes) {
      ctx.strokeStyle = `rgba(236,222,192,${a})`;
      ctx.lineWidth = lw;
      ctx.beginPath(); tracePoly(ctx, pts, false); ctx.stroke();
    }
  }
  ctx.restore();
  glowYantra(ctx, CX, CY, 24);
}

function fluidInktWater(ctx, rnd) {
  // Inverted suminagashi: pale silver-blue ink rings on deep night water.
  const c1 = { x: CX, y: CY }, c2 = { x: CX + 46, y: CY + 20 }, c3 = { x: CX - 52, y: CY - 18 };
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const warp = (fbm(u * 0.035, v * 0.035, 3) - 0.5) * 14;
    const d1 = Math.hypot(u - c1.x, v - c1.y);
    const d2 = Math.hypot(u - c2.x, v - c2.y);
    const d3 = Math.hypot(u - c3.x, v - c3.y);
    // Secondary drops push the main rings (marbling displacement).
    const d = d1 - 10 * Math.exp(-d2 / 18) - 9 * Math.exp(-d3 / 18) + warp + 3 * Math.sin(Math.atan2(v - CY, u - CX) * 3 + d1 * 0.05);
    const band = Math.sin(d * 0.62);
    const ink = smooth(0.55, 0.85, band);
    const fine = smooth(0.9, 0.98, Math.sin(d * 1.24 + 1.3)) * 0.4;
    const fade = clamp(1.25 - d1 / 120);
    const base = [0.03, 0.07, 0.13];
    o[0] = base[0] + (ink * 0.58 + fine * 0.3) * fade;
    o[1] = base[1] + (ink * 0.74 + fine * 0.4) * fade;
    o[2] = base[2] + (ink * 0.88 + fine * 0.5) * fade;
    if (d1 < 27) { const k = smooth(27, 22, d1); o[0] = mix(o[0], 0.02, k); o[1] = mix(o[1], 0.04, k); o[2] = mix(o[2], 0.09, k); }
  });
  glowYantra(ctx, CX, CY, 22, '#eaf4ff', 'rgba(140,200,255,0.55)');
}

function fluidPlasma(ctx, rnd) {
  fillBg(ctx, '#030108');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowDot(ctx, CX, CY, 60, 'rgba(110,40,200,0.35)', 'rgba(0,0,0,0)');
  glowDot(ctx, CX - 40, CY + 20, 34, 'rgba(255,90,30,0.18)', 'rgba(0,0,0,0)');
  glowDot(ctx, CX + 44, CY - 18, 34, 'rgba(30,200,255,0.18)', 'rgba(0,0,0,0)');
  // Spiral vortex arcs.
  const cols = ['#b44dff', '#ff8a2a', '#2fe0ff'];
  for (let i = 0; i < 9; i++) {
    const col = cols[i % 3];
    const a0 = (i / 9) * TAU + rnd() * 0.3;
    const pts = [];
    for (let t = 0; t <= 1; t += 0.03) {
      const a = a0 + t * 2.4;
      const r = 26 + t * 34;
      pts.push(CX + Math.cos(a) * r * 1.35, CY + Math.sin(a) * r * 0.8);
    }
    setGlow(ctx, col, 6);
    ctx.strokeStyle = hexA(col, 0.55);
    ctx.lineWidth = 1.1;
    ctx.beginPath(); tracePoly(ctx, pts, false); ctx.stroke();
  }
  // Crackling lightning off the yantra edge.
  for (let i = 0; i < 10; i++) {
    const col = cols[(i + 1) % 3];
    const a = rnd() * TAU;
    let x = CX + Math.cos(a) * 25, y = CY + Math.sin(a) * 25;
    const pts = [x, y];
    for (let s = 0; s < 9; s++) {
      const da = a + (rnd() - 0.5) * 1.2;
      x += Math.cos(da) * 3.4; y += Math.sin(da) * 3.4;
      pts.push(x, y);
    }
    setGlow(ctx, col, 5);
    ctx.strokeStyle = hexA(col, 0.9);
    ctx.lineWidth = 0.7;
    ctx.beginPath(); tracePoly(ctx, pts, false); ctx.stroke();
    noGlow(ctx);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 0.25;
    ctx.beginPath(); tracePoly(ctx, pts, false); ctx.stroke();
  }
  noGlow(ctx);
  ctx.restore();
  glowYantra(ctx, CX, CY, 23, '#ffffff', 'rgba(200,120,255,0.7)');
}

function fluidNevel(ctx, rnd) {
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const q = fbm(u * 0.025 + 4, v * 0.03, 4);
    const n = fbm(u * 0.03 + q * 2.2, v * 0.035 - q * 1.6, 5);
    const d = Math.hypot((u - CX) / 1.4, v - CY);
    const veil = smooth(0.38, 0.85, n) * (0.55 + 0.45 * Math.exp(-d / 70));
    const rose = smooth(0.5, 0.9, fbm(u * 0.05 - 3, v * 0.05 + 7, 3));
    o[0] = 0.02 + veil * mix(0.28, 0.95, rose) * 0.75;
    o[1] = 0.02 + veil * mix(0.22, 0.42, rose) * 0.55;
    o[2] = 0.06 + veil * mix(0.85, 0.72, rose) * 0.8;
  });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  starField(ctx, rnd, 50, '235,230,255', 0.6, 0.4);
  for (let i = 0; i < 4; i++) sparkle(ctx, rnd() * W, rnd() * H, 2 + rnd() * 2, 'rgba(255,240,255,0.7)', 0.3);
  ctx.restore();
  glowYantra(ctx, CX, CY, 24, '#fff2ff', 'rgba(220,160,255,0.55)');
}

function fluidVloeibaarGoud(ctx) {
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    // Domain-warped marble field gives flowing filigree contours.
    const qx = fbm(u * 0.03, v * 0.03, 3), qy = fbm(u * 0.03 + 5.2, v * 0.03 + 1.3, 3);
    const d = Math.hypot(u - CX, v - CY);
    const f = fbm(u * 0.022 + 3.0 * qx, v * 0.022 + 3.0 * qy, 4) + Math.atan2(v - CY, u - CX) * 0.05 + d * 0.004;
    const band = 0.5 + 0.5 * Math.sin(f * 38);
    const vein = Math.pow(band, 6);
    const h = 0.35 + 0.65 * band;
    o[0] = 0.10 + h * 0.62 + vein * 0.35;
    o[1] = 0.06 + h * 0.40 + vein * 0.30;
    o[2] = 0.02 + h * 0.12 + vein * 0.18;
    // A dark molten pool under the yantra.
    if (d < 30) { const k = smooth(30, 22, d) * 0.85; o[0] *= 1 - k; o[1] *= 1 - k; o[2] *= 1 - k; }
  });
  vignette(ctx, 0.45, '20,10,0');
  glowYantra(ctx, CX, CY, 23, '#fff4d0', 'rgba(255,190,80,0.7)');
}

function fluidHexapool(ctx, rnd) {
  fillBg(ctx, '#000');
  hexField(ctx, rnd, { R: 46, poleR: 0.86, clipHex: false, seedsPer: 12, centerStar: false });
  ctx.save();
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(CX, CY, 20, 0, TAU); ctx.fill();
  ctx.restore();
  glowYantra(ctx, CX, CY, 18, '#ffffff', 'rgba(255,230,60,0.7)', 0.7, 4);
}

function fluidChroma(ctx, rnd) {
  // Swirling zebra bands with chromatic fringes, the yantra on a black disk.
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const dx = u - CX, dy = v - CY;
    const r = Math.hypot(dx * 0.85, dy);
    const a = Math.atan2(dy, dx);
    const f = r * 0.42 + 2.6 * Math.sin(a * 3 + r * 0.07) + 6.0 * Math.exp(-r / 40) * Math.sin(a * 2);
    const sh = 0.6;
    const R1 = zebraBand(f + sh, 0.25), G1 = zebraBand(f, 0.25), B1 = zebraBand(f - sh, 0.25);
    const white = Math.min(R1, G1, B1);
    const red = clamp(R1 - white), blue = clamp(B1 - white);
    const fade = clamp(1.2 - r / 110);
    o[0] = (white + red) * fade;
    o[1] = (white + red * 0.1 + blue * 0.45) * fade;
    o[2] = (white + red * 0.2 + blue) * fade;
    if (r < 25) { const k = smooth(25, 21, r); o[0] *= 1 - k; o[1] *= 1 - k; o[2] *= 1 - k; }
  });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(0.7, 0);
  glowYantra(ctx, CX, CY, 19, 'rgba(255,40,60,0.9)', 'rgba(255,0,40,0.3)', 0.6, 2);
  ctx.translate(-1.4, 0);
  glowYantra(ctx, CX, CY, 19, 'rgba(40,110,255,0.9)', 'rgba(0,60,255,0.3)', 0.6, 2);
  ctx.translate(0.7, 0);
  ctx.restore();
  glowYantra(ctx, CX, CY, 19, '#ffffff', 'rgba(200,230,255,0.4)', 0.55, 2);
}

// A floating rose petal on still water: a soft shadow, a curled crimson blade and a light edge.
function rosePetal(ctx, x, y, s, ang, col = '#e0405a') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0.5, 0.7, s * 1.05, s * 0.6, 0, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(-s * 0.3, -s * 0.2, 0.1, 0, 0, s * 1.1);
  g.addColorStop(0, '#ff9aa8');
  g.addColorStop(0.45, col);
  g.addColorStop(1, '#7a0c22');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-s, 0);
  ctx.quadraticCurveTo(-s * 0.2, -s * 0.85, s, -s * 0.12);
  ctx.quadraticCurveTo(s * 0.1, s * 0.75, -s, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,220,0.55)';
  ctx.lineWidth = 0.22;
  ctx.beginPath(); ctx.moveTo(-s * 0.8, -s * 0.08); ctx.quadraticCurveTo(-s * 0.1, -s * 0.62, s * 0.85, -s * 0.14); ctx.stroke();
  ctx.restore();
}

// Jalaseema Mirror: calm concentric ripples on dark water, copper lamp reflections and rose petals.
function fluidDhyanalinga(ctx, rnd) {
  const refl = [[18, 0.30], [CX - 40, 0.20], [CX + 40, 0.20], [W - 18, 0.30]];
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const dx = u - CX, dy = (v - CY) * 1.7;
    const d = Math.hypot(dx, dy);
    const warp = (fbm(u * 0.04, v * 0.06, 2) - 0.5) * 3;
    const rip = Math.sin(d * 0.52 + warp) * Math.exp(-d / 95);
    const crest = Math.pow(Math.max(0, rip), 3);
    let r = 0;
    for (const [x0, a] of refl) r += Math.exp(-Math.pow((u - x0 + rip * 2.4) / 3.2, 2)) * a;
    r *= (0.35 + 0.65 * smooth(6, 80, v)) * (0.55 + 0.45 * Math.sin(v * 0.95 + rip * 3));
    const base = 0.018 + 0.028 * (v / H);
    o[0] = base + crest * 0.30 + r * 0.85 + rip * 0.012;
    o[1] = base * 1.06 + crest * 0.30 + r * 0.52 + rip * 0.012;
    o[2] = base * 1.3 + crest * 0.36 + r * 0.28 + rip * 0.016;
  });
  glowYantra(ctx, CX, CY, 22, '#fff0c8', 'rgba(244,199,120,0.6)', 0.8, 5);
  // Rose petals drifting on the ripple crests, with two jasmine buds among them.
  for (let i = 0; i < 12; i++) {
    const a = rnd() * TAU;
    const ring = 30 + Math.floor(rnd() * 4) * 12;
    const x = CX + Math.cos(a) * ring, y = CY + Math.sin(a) * ring / 1.7;
    if (x < 4 || x > W - 4 || y < 4 || y > H - 4) continue;
    rosePetal(ctx, x, y, 2.1 + rnd() * 1.1, rnd() * TAU, i % 4 === 0 ? '#c8283e' : '#e0405a');
  }
  for (const [x, y] of [[CX - 58, CY + 18], [CX + 52, CY - 22]]) {
    glowDot(ctx, x, y, 2.4, 'rgba(255,252,240,0.95)', 'rgba(255,250,235,0)');
  }
}

// Kumkum Ember: luminous vermilion, magenta-crimson and molten gold wisps rising around the yantra.
function fluidLingaBhairavi(ctx, rnd) {
  radialBg(ctx, '#1e0405', '#040001', CX, CY + 22, 100);
  const cols = [[255, 72, 40], [217, 30, 91], [255, 184, 61]];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < 15; i++) {
    const x0 = 5 + i * 10.7 + (rnd() - 0.5) * 6;
    const [cr, cg, cb] = cols[i % 3];
    const amp = 3 + rnd() * 7;
    const freq = 0.08 + rnd() * 0.07;
    const ph = rnd() * TAU;
    const top = 2 + rnd() * 34;
    const pts = [];
    for (let y = H + 2; y > top; y -= 1.2) {
      const k = (H - y) / H;
      const push = (x0 - CX) * 0.42 * Math.exp(-Math.pow((y - CY) / 24, 2));
      pts.push(x0 + Math.sin(y * freq + ph) * amp * (0.25 + k) + push, y);
    }
    const passes = [[6.5, 0.05], [3.4, 0.10], [1.6, 0.22], [0.55, 0.55]];
    for (const [lw, a] of passes) {
      const g = ctx.createLinearGradient(0, H, 0, top);
      g.addColorStop(0, `rgba(255,226,150,${a})`);
      g.addColorStop(0.4, `rgba(${cr},${cg},${cb},${a})`);
      g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.strokeStyle = g;
      ctx.lineWidth = lw;
      ctx.beginPath(); tracePoly(ctx, pts, false); ctx.stroke();
    }
  }
  // A bed of flame tongues along the bottom and embers drifting upward.
  for (let x = 2; x < W; x += 6 + rnd() * 4) {
    flameTongue(ctx, x, H + 1, 8 + rnd() * 12, 2.6 + rnd() * 1.6,
      rnd() < 0.5 ? 'rgba(255,200,90,0.75)' : 'rgba(255,80,60,0.7)', 'rgba(217,30,91,0)');
  }
  for (let i = 0; i < 26; i++) {
    const x = rnd() * W, y = rnd() * H * 0.9;
    if (Math.hypot(x - CX, (y - CY) * 1.4) < 28) continue;
    glowDot(ctx, x, y, 1.1 + rnd() * 1.2, 'rgba(255,214,130,0.9)', 'rgba(255,90,40,0)');
  }
  ctx.restore();
  glowYantra(ctx, CX, CY, 23, '#fff0c8', 'rgba(255,184,61,0.7)', 0.8, 5);
  ctx.save();
  ctx.fillStyle = '#e6263c';
  ctx.beginPath(); ctx.arc(CX, CY, 1.5, 0, TAU); ctx.fill();
  ctx.restore();
}

const FLUID_MODES = {
  uit: fluidUit,
  wierook: fluidWierook,
  'inkt-water': fluidInktWater,
  plasma: fluidPlasma,
  nevel: fluidNevel,
  'vloeibaar-goud': fluidVloeibaarGoud,
  hexapool: fluidHexapool,
  'chroma-sfeer': fluidChroma,
  dhyanalinga: fluidDhyanalinga,
  'linga-bhairavi': fluidLingaBhairavi,
};

// ===========================================================================
// 6. METAL MODES & MICRO TEXTURES
// ===========================================================================

function metalUit(ctx, rnd) {
  radialBg(ctx, '#0b0c14', '#010102', CX, CY, 100);
  starField(ctx, rnd, 18, '220,225,255', 0.3, 0.3);
  ctx.save();
  ctx.setLineDash([2, 2.4]);
  ctx.strokeStyle = 'rgba(160,160,170,0.35)';
  ctx.lineWidth = 0.6;
  ctx.strokeRect(CX - 22, CY - 16, 44, 32);
  ctx.beginPath(); ctx.moveTo(CX - 22, CY + 16); ctx.lineTo(CX + 22, CY - 16); ctx.stroke();
  ctx.restore();
}

// Shared lighting: a key light from the upper left.
const LIGHT = (() => { const l = [-0.5, -0.62, 0.6]; const n = Math.hypot(...l); return l.map(x => x / n); })();

function shadeMetal(nx, ny, nz, base, specCol, rough, o) {
  const nl = Math.hypot(nx, ny, nz) || 1;
  nx /= nl; ny /= nl; nz /= nl;
  const diff = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
  // Blinn half vector with the viewer along +z.
  let hx = LIGHT[0], hy = LIGHT[1], hz = LIGHT[2] + 1;
  const hl = Math.hypot(hx, hy, hz); hx /= hl; hy /= hl; hz /= hl;
  const spec = Math.pow(Math.max(0, nx * hx + ny * hy + nz * hz), 1 / Math.max(0.01, rough));
  o[0] = base[0] * (0.25 + 0.75 * diff) + specCol[0] * spec;
  o[1] = base[1] * (0.25 + 0.75 * diff) + specCol[1] * spec;
  o[2] = base[2] * (0.25 + 0.75 * diff) + specCol[2] * spec;
}

function metalSmederij(ctx) {
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const vr = voronoi(u / 9, v / 9, 0.95);
    // Each hammer dimple is a shallow bowl: the normal tilts away from its center.
    const k = 1.1;
    const nx = vr.dx * k + (fbm(u * 0.4, v * 0.4, 2) - 0.5) * 0.15;
    const ny = vr.dy * k + (fbm(u * 0.4 + 9, v * 0.4, 2) - 0.5) * 0.15;
    const edge = smooth(0.0, 0.08, vr.d2 - vr.d1);
    const g = 0.11 + vr.id * 0.05;
    shadeMetal(nx, ny, 1, [g, g * 1.0, g * 1.1], [1.0, 0.70, 0.34], 0.06, o);
    const grain = (hash2(u * 5 | 0, v * 5 | 0) - 0.5) * 0.04;
    o[0] = o[0] * mix(0.55, 1, edge) + grain;
    o[1] = o[1] * mix(0.55, 1, edge) + grain;
    o[2] = o[2] * mix(0.55, 1, edge) + grain;
  });
  // Warm forge sheen sweeping across.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0.2, 'rgba(255,160,70,0)');
  g.addColorStop(0.5, 'rgba(255,170,80,0.16)');
  g.addColorStop(0.8, 'rgba(255,160,70,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function metalBismut(ctx) {
  const centers = [[44, 40, 0.0, 15], [118, 58, 0.35, 19], [96, 14, 0.7, 12], [22, 84, 0.15, 11]];
  const col = [0, 0, 0];
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    // Nearest hopper crystal in a rotated Chebyshev metric gives stepped terraces.
    let best = 1e9, lvl = 0, cid = 0, frac = 0;
    for (let i = 0; i < centers.length; i++) {
      const [cx, cy, rot, step] = centers[i];
      const c = Math.cos(rot), s = Math.sin(rot);
      const x = (u - cx) * c - (v - cy) * s, y = (u - cx) * s + (v - cy) * c;
      const d = Math.max(Math.abs(x), Math.abs(y));
      const dd = d / step;
      if (dd < best) { best = dd; lvl = Math.floor(d / (step * 0.28)); frac = fract(d / (step * 0.28)); cid = i; }
    }
    const t = lvl * 0.13 + cid * 0.27 + fbm(u * 0.05, v * 0.05, 2) * 0.35;
    iridescent(t, col);
    // Terrace walls: a dark groove and a bright lip on every step.
    const wall = smooth(0.0, 0.18, frac);
    const lip = smooth(0.82, 1.0, frac) * 0.45;
    const sat = 0.85;
    o[0] = (col[0] * sat + 0.08) * (0.45 + 0.55 * wall) + lip;
    o[1] = (col[1] * sat + 0.06) * (0.45 + 0.55 * wall) + lip;
    o[2] = (col[2] * sat + 0.10) * (0.45 + 0.55 * wall) + lip;
  });
  vignette(ctx, 0.35);
}

function metalChroom(ctx) {
  const drops = [[52, 38], [116, 60]];
  const height = (u, v) => {
    let h = 0;
    for (const [x, y] of drops) {
      const d = Math.hypot(u - x, v - y);
      h += Math.sin(d * 0.55) * Math.exp(-d / 46);
    }
    return h + (fbm(u * 0.03, v * 0.03, 2) - 0.5) * 1.2;
  };
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const e = 0.6;
    const hx = (height(u + e, v) - height(u - e, v)) / (2 * e);
    const hy = (height(u, v + e) - height(u, v - e)) / (2 * e);
    const nx = -hx * 2.2, ny = -hy * 2.2, nz = 1;
    const nl = Math.hypot(nx, ny, nz);
    // Reflect a studio environment: bright sky band, dark horizon, graphite floor.
    const ry = ny / nl;
    const sky = smooth(-0.15, -0.55, ry);
    const floor = smooth(0.05, 0.6, ry);
    const env = 0.22 + sky * 0.78 - floor * 0.14 + Math.pow(Math.max(0, -ry), 6) * 0.4;
    const rx = nx / nl;
    o[0] = clamp(env * 0.92 + rx * 0.05);
    o[1] = clamp(env * 0.95 + rx * 0.03);
    o[2] = clamp(env * 1.02);
  });
  vignette(ctx, 0.5, '10,12,16');
}

function metalDamast(ctx) {
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const f = v * 0.22 + 5.5 * fbm(u * 0.025, v * 0.04, 4) + 1.6 * Math.sin(u * 0.045 + v * 0.02);
    const band = 0.5 + 0.5 * Math.sin(f * 2.6);
    const fine = 0.5 + 0.5 * Math.sin(f * 9.0);
    const copper = [0.78, 0.44, 0.24], steel = [0.30, 0.31, 0.35];
    const t = smooth(0.25, 0.75, band);
    const sheen = 0.85 + 0.15 * fine;
    const brushed = (noise2(u * 0.05, v * 2.5) - 0.5) * 0.06;
    o[0] = mix(steel[0], copper[0], t) * sheen + brushed;
    o[1] = mix(steel[1], copper[1], t) * sheen + brushed;
    o[2] = mix(steel[2], copper[2], t) * sheen + brushed;
  });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, H, W, 0);
  g.addColorStop(0.35, 'rgba(255,200,140,0)');
  g.addColorStop(0.55, 'rgba(255,200,140,0.14)');
  g.addColorStop(0.75, 'rgba(255,200,140,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function metalTitanium(ctx) {
  const stops = [[0.10, 0.18, 0.78], [0.42, 0.16, 0.70], [0.86, 0.66, 0.24], [0.10, 0.52, 0.72], [0.10, 0.18, 0.78]];
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const t = fract(u * 0.0035 + v * 0.006 + fbm(u * 0.02, v * 0.02, 3) * 0.55);
    const f = t * (stops.length - 1);
    const i = Math.floor(f), k = smooth(0, 1, f - i);
    const a = stops[i], b = stops[Math.min(stops.length - 1, i + 1)];
    const streak = 0.88 + 0.12 * noise2(u * 0.04, v * 3.2);
    const sheen = Math.pow(clamp(1 - Math.abs((u - v * 1.4) - 40) / 50), 3) * 0.35;
    o[0] = mix(a[0], b[0], k) * streak + sheen;
    o[1] = mix(a[1], b[1], k) * streak + sheen;
    o[2] = mix(a[2], b[2], k) * streak + sheen;
  });
  vignette(ctx, 0.35);
}

function metalChroma(ctx, rnd) {
  fillBg(ctx, '#000');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  starField(ctx, rnd, 24, '210,225,255', 0.35, 0.3);
  ctx.restore();
  chromaOrb(ctx, rnd, CX, CY, 42, { tilt: 0.55, freq: 8.2 });
}

// Oiled Granite: polished Krishna Shila with mineral speckle and raking copper-gold reflection
// bands that bow with the curvature of the stone.
function metalDhyanalinga(ctx) {
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const vr = voronoi(u / 3.2, v / 3.2, 0.95);
    const mott = fbm(u * 0.05, v * 0.05, 4);
    const g = 0.03 + vr.id * 0.03 + (mott - 0.5) * 0.03;
    const mica = vr.id > 0.955 ? smooth(0.4, 0.0, vr.d1) * 0.4 : 0;
    const yy = v - 0.0042 * (u - CX) * (u - CX);
    const oil = (fbm(u * 0.03 + 7, v * 0.12, 3) - 0.5) * 5;
    const b1 = Math.exp(-Math.pow((yy - 20 + oil) / 3.0, 2));
    const b2 = Math.exp(-Math.pow((yy - 44 + oil) / 6.5, 2)) * 0.5;
    const b3 = Math.exp(-Math.pow((yy - 68 + oil) / 2.2, 2)) * 0.8;
    const side = 0.5 + 0.5 * Math.cos(((u - CX) / W) * Math.PI * 1.3);
    const band = (b1 + b2 + b3) * side;
    const core = Math.pow(b1 * side, 3) * 0.5;
    o[0] = g + band * 0.86 + core + mica * 0.8;
    o[1] = g * 0.97 + band * 0.52 + core * 0.95 + mica * 0.76;
    o[2] = g * 0.95 + band * 0.25 + core * 0.8 + mica * 0.72;
  });
  // A faint cool Jalaseema glint across the oiled stone.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, H, W, 0);
  g.addColorStop(0.3, 'rgba(183,205,224,0)');
  g.addColorStop(0.55, 'rgba(183,205,224,0.07)');
  g.addColorStop(0.8, 'rgba(183,205,224,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  vignette(ctx, 0.45);
}

// Sanctum Brass: hammered temple brass, crimson kumkum pooled in the dents and streaked
// down the surface, lit by warm ghee-lamp highlights.
function metalLingaBhairavi(ctx) {
  const lamps = [[24, 18], [72, 10], [130, 22], [44, 72], [114, 76]];
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const vr = voronoi(u / 6.5, v / 6.5, 0.9);
    const a = vr.id * TAU;
    const tilt = 0.32 + hash2(vr.id * 997 | 0, 3) * 0.3;
    const nx = Math.cos(a) * tilt + vr.dx * 0.4, ny = Math.sin(a) * tilt + vr.dy * 0.4;
    shadeMetal(nx, ny, 1, [0.70, 0.50, 0.20], [1.0, 0.86, 0.52], 0.05, o);
    const edge = smooth(0.0, 0.06, vr.d2 - vr.d1);
    const k = mix(0.4, 1, edge);
    let r = o[0] * k, g = o[1] * k, b = o[2] * k;
    const smear = smooth(0.5, 0.78, fbm(u * 0.03, v * 0.012 + 3, 4));
    const kum = clamp(smear * 0.78 + (1 - edge) * 0.22);
    r = mix(r, r * 0.45 + 0.52 * (0.45 + 0.55 * k), kum);
    g = mix(g, g * 0.16, kum);
    b = mix(b, b * 0.22 + 0.04, kum);
    let L = 0;
    for (const [lx, ly] of lamps) { const dx = u - lx, dy = v - ly; L += Math.exp(-(dx * dx + dy * dy) / 260); }
    o[0] = r + L * 0.34;
    o[1] = g + L * 0.22;
    o[2] = b + L * 0.06;
  });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y] of lamps) {
    glowDot(ctx, x, y, 7, 'rgba(255,214,140,0.38)', 'rgba(255,150,60,0)');
    sparkle(ctx, x, y, 2.2, 'rgba(255,244,214,0.85)', 0.3);
  }
  ctx.restore();
  vignette(ctx, 0.4, '30,4,4');
}

const METAL_MODES = {
  uit: metalUit,
  smederij: metalSmederij,
  bismut: metalBismut,
  chroom: metalChroom,
  damast: metalDamast,
  titanium: metalTitanium,
  'chroma-sfeer': metalChroma,
  dhyanalinga: metalDhyanalinga,
  'linga-bhairavi': metalLingaBhairavi,
};

function texGeborsteld(ctx) {
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const streak = noise2(u * 0.025, v * 2.8) * 0.6 + noise2(u * 0.08, v * 6.5) * 0.4;
    const sheen = Math.exp(-Math.pow((v - (H * 0.42 + (u - CX) * 0.18)) / 14, 2)) * 0.32;
    const g = 0.38 + (streak - 0.5) * 0.22 + sheen;
    o[0] = g * 0.96; o[1] = g * 0.99; o[2] = g * 1.05;
  });
}

function texGehamerd(ctx) {
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const vr = voronoi(u / 7.5, v / 7.5, 0.9);
    // Flat facets: one tilted normal per cell.
    const a = vr.id * TAU;
    const tilt = 0.35 + hash2(vr.id * 991 | 0, 7) * 0.3;
    const nx = Math.cos(a) * tilt + vr.dx * 0.35, ny = Math.sin(a) * tilt + vr.dy * 0.35;
    shadeMetal(nx, ny, 1, [0.62, 0.42, 0.22], [1.0, 0.86, 0.6], 0.05, o);
    const edge = smooth(0.0, 0.06, vr.d2 - vr.d1);
    o[0] *= mix(0.35, 1, edge); o[1] *= mix(0.35, 1, edge); o[2] *= mix(0.35, 1, edge);
  });
}

function texDamast(ctx) {
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const f = v * 0.35 + 4.2 * fbm(u * 0.035, v * 0.05, 4) + 2.2 * Math.sin(u * 0.06);
    const s = Math.sin(f * 3.2);
    const line = smooth(0.75, 1.0, Math.abs(s));
    const g = 0.22 + 0.42 * (0.5 + 0.5 * s) + line * 0.18;
    o[0] = g * 0.95; o[1] = g * 0.97; o[2] = g * 1.04;
  });
}

function texKwik(ctx, rnd) {
  const beads = [];
  for (let i = 0; i < 9; i++) beads.push([12 + rnd() * 136, 10 + rnd() * 72, 4 + rnd() * 9]);
  const field = (u, v) => {
    let f = 0;
    for (const [x, y, r] of beads) { const d2 = (u - x) * (u - x) + (v - y) * (v - y); f += (r * r) / (d2 + 1); }
    return f;
  };
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const f = field(u, v);
    if (f < 1) {
      // Dark mirror floor with faint ripples.
      const rip = 0.5 + 0.5 * Math.sin(Math.hypot(u - CX, v - CY) * 0.5);
      const g = 0.05 + rip * 0.03 + f * 0.06;
      o[0] = g; o[1] = g * 1.02; o[2] = g * 1.1;
      return;
    }
    const e = 0.5;
    const gx = (field(u + e, v) - field(u - e, v)) / (2 * e);
    const gy = (field(u, v + e) - field(u, v - e)) / (2 * e);
    const nx = -gx * 0.5, ny = -gy * 0.5;
    const nl = Math.hypot(nx, ny, 1);
    const ry = ny / nl;
    const env = 0.25 + smooth(0.1, -0.7, ry) * 0.75 + Math.pow(clamp(-ry), 10) * 0.5;
    const rim = smooth(1.0, 1.25, f);
    o[0] = env * 0.94 * rim + 0.04; o[1] = env * 0.97 * rim + 0.04; o[2] = env * 1.04 * rim + 0.05;
  });
}

function texOxide(ctx) {
  const col = [0, 0, 0];
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const vr = voronoi(u / 16, v / 16, 0.85);
    const t = vr.id * 0.8 + vr.d1 * 0.55 + fbm(u * 0.06, v * 0.06, 2) * 0.25;
    iridescent(t, col);
    const edge = smooth(0.0, 0.07, vr.d2 - vr.d1);
    const shine = 0.75 + 0.25 * (1 - vr.d1);
    o[0] = (col[0] * 0.85 + 0.08) * shine * mix(0.25, 1, edge);
    o[1] = (col[1] * 0.85 + 0.06) * shine * mix(0.25, 1, edge);
    o[2] = (col[2] * 0.85 + 0.10) * shine * mix(0.25, 1, edge);
  });
}

const METAL_TEX = {
  geborsteld: texGeborsteld,
  gehamerd: texGehamerd,
  damast: texDamast,
  kwik: texKwik,
  oxide: texOxide,
};

// ===========================================================================
// 7. HORIZONS (the outer world around everything)
// ===========================================================================

function horPreset(ctx, rnd) {
  // Split prism: three world horizons side by side, joined by a refracting prism.
  const bands = [
    ['#2a0606', '#c2361a'],
    ['#0a0c2a', '#3b2a8a'],
    ['#1a0f22', '#e8955a'],
  ];
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.beginPath();
    const x0 = i * 53.3 - 14, x1 = (i + 1) * 53.3 + 14;
    ctx.moveTo(x0 + 14, 0); ctx.lineTo(x1 + 14, 0); ctx.lineTo(x1 - 14, H); ctx.lineTo(x0 - 14, H);
    ctx.closePath();
    ctx.clip();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, bands[i][0]);
    g.addColorStop(1, bands[i][1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  starField(ctx, rnd, 20, '255,240,220', 0.4, 0.4);
  // White beam in, spectrum out.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.1;
  setGlow(ctx, 'rgba(255,255,255,0.8)', 4);
  ctx.beginPath(); ctx.moveTo(0, 58); ctx.lineTo(CX - 6, CY + 2); ctx.stroke();
  noGlow(ctx);
  const spec = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#32ade6', '#5856d6', '#af52de'];
  spec.forEach((c, i) => {
    ctx.strokeStyle = hexA(c, 0.75);
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(CX + 6, CY + 1); ctx.lineTo(W, 24 + i * 7); ctx.stroke();
  });
  ctx.restore();
  ctx.save();
  ctx.fillStyle = 'rgba(220,235,255,0.16)';
  ctx.strokeStyle = 'rgba(240,248,255,0.9)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(CX, CY - 16); ctx.lineTo(CX + 14, CY + 10); ctx.lineTo(CX - 14, CY + 10); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function horUit(ctx, rnd) {
  linearBg(ctx, [[0, '#04050c'], [0.7, '#080a18'], [1, '#0c1024']]);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  starField(ctx, rnd, 50, '230,235,255', 0.55, 0.35);
  ctx.restore();
}

function horNaraka(ctx, rnd) {
  radialBg(ctx, '#3a0603', '#080100', CX, CY + 10, 100);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Flame aura: tongues around a dark halo, like a wrathful thangka.
  for (let layer = 0; layer < 3; layer++) {
    const rIn = 26 + layer * 5;
    const cols = ['rgba(255,70,20,0.55)', 'rgba(255,140,30,0.45)', 'rgba(255,220,90,0.35)'];
    ctx.fillStyle = cols[layer];
    const n = 22 - layer * 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + layer * 0.17;
      const len = 14 + rnd() * 16 - layer * 3;
      const cx = CX + Math.cos(a) * rIn * 1.35, cy = CY + Math.sin(a) * rIn;
      const tx = CX + Math.cos(a + 0.18) * (rIn + len) * 1.35, ty = CY + Math.sin(a + 0.18) * (rIn + len) - 4;
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(a - 0.14) * rIn * 1.35, CY + Math.sin(a - 0.14) * rIn);
      ctx.quadraticCurveTo(cx + Math.cos(a) * len * 0.8, cy + Math.sin(a) * len * 0.4, tx, ty);
      ctx.quadraticCurveTo(cx, cy, CX + Math.cos(a + 0.14) * rIn * 1.35, CY + Math.sin(a + 0.14) * rIn);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  // Dark halo and a tiger-stripe crescent at the base.
  ctx.save();
  ctx.fillStyle = '#0a0302';
  ctx.beginPath(); ctx.ellipse(CX, CY, 34, 24, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,80,0.8)';
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.ellipse(CX, CY, 34, 24, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(240,140,40,0.85)';
  ctx.beginPath(); ctx.ellipse(CX, H - 4, 46, 8, 0, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = '#140604';
  for (let i = 0; i < 9; i++) {
    const x = CX - 40 + i * 10;
    ctx.beginPath(); ctx.moveTo(x, H - 11); ctx.lineTo(x + 3, H - 4); ctx.lineTo(x + 1, H - 4); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  glowYantra(ctx, CX, CY, 14, '#ffe6b0', 'rgba(255,120,40,0.5)', 0.6, 3);
}

function horVajra(ctx, rnd) {
  radialBg(ctx, '#141a52', '#03040f', CX, CY, 100);
  ctx.save();
  // Ring of fire, ring of vajras, then the square palace with four T gates.
  ctx.globalCompositeOperation = 'lighter';
  const fire = ctx.createRadialGradient(CX, CY, 34, CX, CY, 44);
  fire.addColorStop(0, 'rgba(255,90,30,0)');
  fire.addColorStop(0.5, 'rgba(255,90,30,0.6)');
  fire.addColorStop(1, 'rgba(255,200,60,0)');
  ctx.fillStyle = fire;
  ctx.beginPath(); ctx.arc(CX, CY, 44, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = '#ff6a3a';
  ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.arc(CX, CY, 38, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,210,120,0.9)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const x = CX + Math.cos(a) * 34.5, y = CY + Math.sin(a) * 34.5;
    ctx.beginPath(); ctx.ellipse(x, y, 1.6, 0.8, a, 0, TAU); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(CX, CY, 31.5, 0, TAU); ctx.stroke();
  const s = 20;
  ctx.fillStyle = 'rgba(30,40,130,0.85)';
  ctx.fillRect(CX - s, CY - s, 2 * s, 2 * s);
  ctx.strokeStyle = '#ff4a2a';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  const g = 5, d = 3;
  ctx.moveTo(CX - s, CY - s);
  ctx.lineTo(CX - g, CY - s); ctx.lineTo(CX - g, CY - s - d); ctx.lineTo(CX + g, CY - s - d); ctx.lineTo(CX + g, CY - s);
  ctx.lineTo(CX + s, CY - s);
  ctx.lineTo(CX + s, CY - g); ctx.lineTo(CX + s + d, CY - g); ctx.lineTo(CX + s + d, CY + g); ctx.lineTo(CX + s, CY + g);
  ctx.lineTo(CX + s, CY + s);
  ctx.lineTo(CX + g, CY + s); ctx.lineTo(CX + g, CY + s + d); ctx.lineTo(CX - g, CY + s + d); ctx.lineTo(CX - g, CY + s);
  ctx.lineTo(CX - s, CY + s);
  ctx.lineTo(CX - s, CY + g); ctx.lineTo(CX - s - d, CY + g); ctx.lineTo(CX - s - d, CY - g); ctx.lineTo(CX - s, CY - g);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  // Eight-petal lotus in the heart.
  ctx.save();
  ctx.fillStyle = 'rgba(255,120,70,0.75)';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    ctx.beginPath();
    ctx.ellipse(CX + Math.cos(a) * 7, CY + Math.sin(a) * 7, 4.2, 1.8, a, 0, TAU);
    ctx.fill();
  }
  glowDot(ctx, CX, CY, 5, 'rgba(255,240,200,1)', 'rgba(255,200,120,0)');
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  starField(ctx, rnd, 30, '200,210,255', 0.4, 0.3);
  ctx.restore();
}

function horSchilderij(ctx, rnd) {
  // Painterly strokes in warm amber and cyan.
  linearBg(ctx, [[0, '#1b1206'], [1, '#08121a']], 0, 0, W, H);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 160; i++) {
    const x = rnd() * W, y = rnd() * H;
    const a = Math.sin(x * 0.04) + Math.cos(y * 0.05) + rnd() * 0.4;
    const len = 4 + rnd() * 8;
    const warm = x / W + (rnd() - 0.5) * 0.5 < 0.55;
    const col = warm ? `rgba(${200 + rnd() * 55 | 0},${120 + rnd() * 60 | 0},${30 + rnd() * 30 | 0},${0.25 + rnd() * 0.35})`
                     : `rgba(${30 + rnd() * 40 | 0},${150 + rnd() * 70 | 0},${170 + rnd() * 60 | 0},${0.25 + rnd() * 0.35})`;
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.2 + rnd() * 2.2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
  }
  ctx.restore();
  // Three luminous eyes.
  const eye = (x, y, s, irisCol) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, y);
    ctx.quadraticCurveTo(x, y - 9 * s, x + 12 * s, y);
    ctx.quadraticCurveTo(x, y + 9 * s, x - 12 * s, y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(250,240,220,0.92)';
    ctx.fill();
    ctx.clip();
    glowDot(ctx, x, y, 5.2 * s, irisCol, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = '#050505';
    ctx.beginPath(); ctx.arc(x, y, 2.1 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(x - 1.2 * s, y - 1.3 * s, 0.8 * s, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(40,20,10,0.9)';
    ctx.lineWidth = 0.9 * s;
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, y);
    ctx.quadraticCurveTo(x, y - 9 * s, x + 12 * s, y);
    ctx.stroke();
  };
  eye(CX - 34, CY + 2, 1, 'rgba(230,150,40,1)');
  eye(CX + 34, CY + 2, 1, 'rgba(40,190,210,1)');
  eye(CX, CY - 20, 0.75, 'rgba(240,200,80,1)');
}

function horNakshatra(ctx, rnd) {
  radialBg(ctx, '#0b0f2a', '#020309', CX, CY, 100);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  starField(ctx, rnd, 50, '220,225,255', 0.35, 0.3);
  // 27 lunar mansions on an elliptical ring, linked by faint arcs.
  const pts = [];
  for (let i = 0; i < 27; i++) {
    const a = (i / 27) * TAU - Math.PI / 2;
    const rx = 64, ry = 36;
    pts.push([CX + Math.cos(a) * rx, CY + Math.sin(a) * ry, i]);
  }
  ctx.strokeStyle = 'rgba(150,180,255,0.35)';
  ctx.lineWidth = 0.4;
  ctx.beginPath(); ctx.ellipse(CX, CY, 64, 36, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(190,210,255,0.55)';
  ctx.lineWidth = 0.35;
  for (const [x, y, i] of pts) {
    // Tiny constellation of 2 to 4 stars per mansion.
    const n = 2 + (i % 3);
    let px = x, py = y;
    ctx.beginPath(); ctx.moveTo(px, py);
    for (let k = 1; k < n; k++) {
      px += (rnd() - 0.5) * 5; py += (rnd() - 0.5) * 5;
      ctx.lineTo(px, py);
      glowDot(ctx, px, py, 0.9, 'rgba(220,230,255,0.9)', 'rgba(150,170,255,0)');
    }
    ctx.stroke();
    glowDot(ctx, x, y, 2.2, 'rgba(255,240,200,1)', 'rgba(255,200,120,0)');
  }
  // Crescent moon at the top of the ring.
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(255,246,220,0.95)';
  ctx.beginPath(); ctx.arc(CX, CY, 7, 0, TAU); ctx.fill();
  ctx.fillStyle = '#060818';
  ctx.beginPath(); ctx.arc(CX + 3, CY - 1.6, 6.4, 0, TAU); ctx.fill();
  ctx.restore();
}

function horTempel(ctx, rnd) {
  linearBg(ctx, [[0, '#1b1440'], [0.45, '#6a2f5a'], [0.75, '#e0864a'], [1, '#f5c06a']]);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  starField(ctx, rnd, 16, '255,240,230', 0.4, 0.3);
  glowDot(ctx, CX, H - 16, 28, 'rgba(255,200,110,0.55)', 'rgba(255,150,60,0)');
  ctx.restore();
  // Mount Meru: a tiered shikhara silhouette with flanking towers.
  ctx.save();
  ctx.fillStyle = '#1a0d14';
  const tower = (x, base, w, hgt, tiers) => {
    ctx.beginPath();
    ctx.moveTo(x - w / 2, base);
    for (let t = 0; t < tiers; t++) {
      const f0 = t / tiers, f1 = (t + 1) / tiers;
      const w0 = (w / 2) * (1 - f0 * 0.82), w1 = (w / 2) * (1 - f1 * 0.82);
      const y0 = base - hgt * f0, y1 = base - hgt * f1;
      ctx.lineTo(x - w0, y0 - 1.5);
      ctx.lineTo(x - w1 - 1, y0 - 1.5);
      ctx.lineTo(x - w1, y1);
    }
    ctx.lineTo(x, base - hgt - 4);
    for (let t = tiers - 1; t >= 0; t--) {
      const f0 = t / tiers, f1 = (t + 1) / tiers;
      const w0 = (w / 2) * (1 - f0 * 0.82), w1 = (w / 2) * (1 - f1 * 0.82);
      const y0 = base - hgt * f0, y1 = base - hgt * f1;
      ctx.lineTo(x + w1, y1);
      ctx.lineTo(x + w1 + 1, y0 - 1.5);
      ctx.lineTo(x + w0, y0 - 1.5);
    }
    ctx.lineTo(x + w / 2, base);
    ctx.closePath();
    ctx.fill();
  };
  ctx.fillRect(0, H - 8, W, 8);
  tower(CX, H - 8, 44, 56, 7);
  tower(CX - 34, H - 8, 22, 28, 4);
  tower(CX + 34, H - 8, 22, 28, 4);
  tower(CX - 58, H - 8, 14, 16, 3);
  tower(CX + 58, H - 8, 14, 16, 3);
  ctx.strokeStyle = 'rgba(255,210,130,0.8)';
  ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(CX, H - 68); ctx.lineTo(CX, H - 76); ctx.stroke();
  glowDot(ctx, CX, H - 77, 2.4, 'rgba(255,230,160,1)', 'rgba(255,200,100,0)');
  ctx.restore();
}

function horBardo(ctx, rnd) {
  radialBg(ctx, '#0a0716', '#010103', CX, CY, 100);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rainbow = ['#ff3b3b', '#ff9f1a', '#ffe14a', '#3fe07a', '#3aa8ff', '#7a5cff', '#ffffff'];
  const orbs = [[CX, CY, 30], [CX - 52, CY - 16, 13], [CX + 54, CY + 14, 15], [CX + 36, CY - 30, 8], [CX - 40, CY + 30, 9]];
  for (const [x, y, r] of orbs) {
    glowDot(ctx, x, y, r * 1.4, 'rgba(160,140,255,0.18)', 'rgba(0,0,0,0)');
    rainbow.forEach((c, i) => {
      const rr = r * (1 - i / rainbow.length);
      ctx.strokeStyle = hexA(c, 0.7);
      ctx.lineWidth = Math.max(0.5, r / 9);
      ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
    });
    glowDot(ctx, x, y, r * 0.18, 'rgba(255,255,255,1)', 'rgba(180,200,255,0)');
  }
  starField(ctx, rnd, 26, '255,255,255', 0.4, 0.3);
  ctx.restore();
}

function horHimalaya(ctx, rnd) {
  linearBg(ctx, [[0, '#0b1a3a'], [0.6, '#2b4c7e'], [1, '#9fc0e0']]);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  starField(ctx, rnd, 14, '255,255,255', 0.4, 0.3);
  ctx.restore();
  // Two ranges of snow ridges.
  const ridge = (baseY, amp, col, snow, seed) => {
    const r = mulberry32(seed);
    const pts = [0, H];
    let y = baseY;
    for (let x = 0; x <= W; x += 6) {
      y = baseY - amp * (0.3 + r() * 0.7) * (0.6 + 0.4 * Math.sin(x * 0.05 + seed));
      pts.push(x, y);
    }
    pts.push(W, H);
    ctx.fillStyle = col;
    ctx.beginPath(); tracePoly(ctx, pts, true); ctx.fill();
    // Snow caps on the upper part of each peak.
    ctx.strokeStyle = snow;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let i = 2; i + 3 < pts.length - 2; i += 2) {
      if (pts[i + 1] < baseY - amp * 0.55) { ctx.moveTo(pts[i] - 3, pts[i + 1] + 3); ctx.lineTo(pts[i], pts[i + 1]); ctx.lineTo(pts[i] + 3, pts[i + 1] + 3); }
    }
    ctx.stroke();
  };
  ridge(64, 34, '#3a5378', 'rgba(255,255,255,0.9)', 11);
  ridge(84, 26, '#1b2b46', 'rgba(240,248,255,0.85)', 29);
  // Lungta prayer flags on two sagging strings.
  const flagCols = ['#2f6dff', '#ffffff', '#ff3b30', '#2fd36b', '#ffd60a'];
  const string = (x0, y0, x1, y1, sag) => {
    ctx.strokeStyle = 'rgba(240,230,210,0.6)';
    ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1); ctx.stroke();
    const n = 15;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = mix(x0, x1, t);
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * ((y0 + y1) / 2 + sag) + t * t * y1;
      ctx.fillStyle = hexA(flagCols[i % 5], 0.92);
      ctx.beginPath();
      ctx.moveTo(x - 2, y); ctx.lineTo(x + 2, y); ctx.lineTo(x + 2.4, y + 4.4); ctx.lineTo(x - 1.6, y + 4.8);
      ctx.closePath(); ctx.fill();
    }
  };
  string(-4, 10, 164, 22, 14);
  string(-4, 30, 164, 18, 12);
}

function horSterrentuin(ctx, rnd) {
  starlightSky(ctx, rnd, 90);
  nightFlora(ctx, rnd, H, 14, 1.0);
}

function horHexapool(ctx, rnd) {
  fillBg(ctx, '#000');
  ctx.save();
  // Ruler tick frame on all four edges.
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 0.35;
  ctx.beginPath();
  for (let x = 4; x <= W - 4; x += 3) {
    const len = (x - 4) % 15 === 0 ? 4 : 1.8;
    ctx.moveTo(x, 2); ctx.lineTo(x, 2 + len);
    ctx.moveTo(x, H - 2); ctx.lineTo(x, H - 2 - len);
  }
  for (let y = 4; y <= H - 4; y += 3) {
    const len = (y - 4) % 15 === 0 ? 4 : 1.8;
    ctx.moveTo(2, y); ctx.lineTo(2 + len, y);
    ctx.moveTo(W - 2, y); ctx.lineTo(W - 2 - len, y);
  }
  ctx.stroke();
  ctx.font = '3.6px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('W=Σ(-1)^k log(z-p)', 9, 12);
  ctx.textAlign = 'right';
  ctx.fillText('k=0..5', W - 9, H - 8);
  ctx.restore();
  // Polar equipotential rings around the six poles.
  const R = 40;
  ctx.save();
  for (let k = 0; k < 6; k++) {
    const a = -Math.PI / 2 + k * TAU / 6;
    const px = CX + Math.cos(a) * R * 0.62, py = CY + Math.sin(a) * R * 0.62;
    const col = HEX_COLS[k];
    for (let i = 1; i <= 4; i++) {
      ctx.strokeStyle = hexA(col, 0.65 - i * 0.12);
      ctx.lineWidth = 0.4;
      ctx.beginPath(); ctx.arc(px, py, i * 2.4, 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(px, py, 1.6, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // Thin hexagonal reticle with crosshair.
  hexFrame(ctx, CX, CY, R, true);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 0.3;
  ctx.setLineDash([1, 1.5]);
  ctx.beginPath(); ctx.moveTo(CX - R - 8, CY); ctx.lineTo(CX + R + 8, CY); ctx.moveTo(CX, CY - R - 3); ctx.lineTo(CX, CY + R + 3); ctx.stroke();
  ctx.restore();
}

// Brick Dome: the columnless terracotta brick dome arching in rising courses, the grey stone
// ring wall with its glowing triangular vents, and the still Jalaseema pool mirroring it all.
function horDhyanalinga(ctx, rnd) {
  const WALL0 = 52, WALL1 = 64, POOL = 67;
  const BR = [[0x68, 0x2b, 0x18], [0x9a, 0x48, 0x27], [0xc4, 0x6d, 0x3d]].map(c => c.map(x => x / 255));
  const DOME_CY = WALL0 + 30;
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    let y = v, mirror = false;
    if (v > POOL) {
      y = POOL - (v - POOL) * 1.6 + Math.sin(v * 1.5 + u * 0.06) * 0.7;
      mirror = true;
    }
    let r, g, b;
    if (y < WALL0) {
      const ex = (u - CX) / 1.55, ey = DOME_CY - y;
      const rr = Math.hypot(ex, ey);
      const course = Math.floor(rr / 2.6);
      const fc = fract(rr / 2.6);
      const cell = (Math.atan2(ex, ey) * rr) / 5.2 + (course % 2) * 0.5;
      const fb = fract(cell);
      const mortar = Math.max(smooth(0.16, 0.0, fc), smooth(0.86, 1.0, fc), smooth(0.07, 0.0, fb), smooth(0.93, 1.0, fb));
      const pick = hash2(course, Math.floor(cell));
      const c = pick < 0.4 ? BR[0] : pick < 0.78 ? BR[1] : BR[2];
      const n = 0.82 + fbm(u * 0.3, y * 0.3, 2) * 0.32;
      const lit = 0.3 + 0.8 * smooth(0, WALL0, y);
      r = mix(c[0] * n * lit, 0.09 * lit, mortar * 0.75);
      g = mix(c[1] * n * lit, 0.055 * lit, mortar * 0.75);
      b = mix(c[2] * n * lit, 0.04 * lit, mortar * 0.75);
    } else if (y < WALL1) {
      const row = Math.floor((y - WALL0) / 6);
      const joint = Math.max(smooth(0.06, 0, fract(u / 10 + (row % 2) * 0.5)), smooth(0.1, 0, fract((y - WALL0) / 6)));
      const s = (0.2 + fbm(u * 0.25, y * 0.4, 3) * 0.12) * (1 - joint * 0.5);
      r = s * 0.96; g = s * 0.94; b = s * 0.9;
    } else {
      const s = 0.4 + fbm(u * 0.3, y * 0.8, 2) * 0.12;
      r = s * 0.95; g = s * 0.94; b = s * 0.92;
    }
    if (mirror) {
      const k = 0.36 * (1 - ((v - POOL) / (H - POOL)) * 0.35);
      const shimmer = Math.pow(0.5 + 0.5 * Math.sin(v * 2.1 + u * 0.15), 8) * 0.05;
      r = r * k + 0.008 + shimmer; g = g * k + 0.014 + shimmer; b = b * k + 0.03 + shimmer * 1.2;
    }
    o[0] = r; o[1] = g; o[2] = b;
  });
  // The same mirror as the pixel pass above: a point at height y reflects to POOL * 1.625 - 0.625 * y.
  const inPool = (fn) => {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, POOL + 0.6, W, H - POOL); ctx.clip();
    ctx.translate(0, POOL * 1.625);
    ctx.scale(1, -0.625);
    fn();
    ctx.restore();
  };
  // Triangular daylight vents in the ring wall, and their trembling reflections.
  for (let x = 8; x < W; x += 16) {
    if (Math.abs(x - CX) < 9) continue;
    ventGlow(ctx, x, WALL1 - 2.2, 6.4, 7.4, 1);
    inPool(() => ventGlow(ctx, x, WALL1 - 2.2, 6.4, 7.4, 0.3));
  }
  // The Dhyanalinga in the heart of the dome, reflected in the Jalaseema.
  inPool(() => {
    ctx.globalAlpha = 0.32;
    drawDhyanalingaShrine(ctx, CX, 40, 6.2, 14, { ringGlow: 0.5, alpha: 0.32 });
  });
  drawDhyanalingaShrine(ctx, CX, 40, 6.2, 14, { ringGlow: 0.8 });
  // Thin pale-granite rim of the pool.
  ctx.save();
  ctx.strokeStyle = 'rgba(215,212,205,0.55)';
  ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(0, POOL + 0.3); ctx.lineTo(W, POOL + 0.3); ctx.stroke();
  ctx.restore();
}

// Sanctum Lamps: a rough ochre sandstone wall studded with a constellation of brass ghee
// lamps, and a crimson silk drape with gold zari at the right.
function horLingaBhairavi(ctx, rnd) {
  const lamps = [];
  for (let row = 0; row < 5; row++) {
    const y = 15 + row * 16;
    for (let x = 8 + (row % 2) * 6.5; x < 116; x += 13) {
      if (rnd() < 0.12) continue;
      lamps.push([x + (rnd() - 0.5) * 2, y + (rnd() - 0.5) * 1.5, 0.75 + rnd() * 0.4]);
    }
  }
  paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
    const row = Math.floor(v / 11);
    const bx = u / 17 + (row % 2) * 0.5;
    const joint = Math.max(smooth(0.05, 0, fract(bx)), smooth(0.08, 0, fract(v / 11)));
    const blockTone = 0.85 + hash2(Math.floor(bx), row) * 0.3;
    const rough = fbm(u * 0.35, v * 0.35, 3);
    const pits = Math.pow(noise2(u * 1.3, v * 1.3), 6) * 0.4;
    const soot = 0.55 + 0.45 * smooth(0, 70, v);
    let L = 0;
    for (const [lx, ly] of lamps) { const dx = u - lx, dy = v - ly + 2; L += Math.exp(-(dx * dx + dy * dy) / 70); }
    const s = blockTone * (0.7 + rough * 0.5) * (1 - pits) * (1 - joint * 0.55) * soot;
    o[0] = 0.30 * s + L * 0.30;
    o[1] = 0.18 * s + L * 0.16;
    o[2] = 0.08 * s + L * 0.04;
  });
  for (const [x, y, f] of lamps) drawDeepam(ctx, x, y, 2.1, f);
  // Crimson-gold silk drape at the right.
  ctx.save();
  const x0 = 126;
  ctx.beginPath();
  ctx.moveTo(x0, 0);
  for (let y = 0; y <= H; y += 4) ctx.lineTo(x0 + Math.sin(y * 0.18) * 2.2 - (y / H) * 4, y);
  ctx.lineTo(W, H); ctx.lineTo(W, 0);
  ctx.closePath();
  const silk = ctx.createLinearGradient(x0, 0, W, 0);
  silk.addColorStop(0, '#9a0a2c');
  silk.addColorStop(0.35, '#e6263c');
  silk.addColorStop(0.7, '#d91e5b');
  silk.addColorStop(1, '#6a0620');
  ctx.fillStyle = silk;
  setGlow(ctx, 'rgba(0,0,0,0.7)', 5);
  ctx.fill();
  noGlow(ctx);
  ctx.clip();
  for (let i = 0; i < 7; i++) {
    const fx = x0 + 3 + i * 5;
    const g = ctx.createLinearGradient(fx - 2.5, 0, fx + 2.5, 0);
    g.addColorStop(0, 'rgba(60,0,14,0)');
    g.addColorStop(0.5, i % 2 ? 'rgba(60,0,14,0.4)' : 'rgba(255,150,180,0.22)');
    g.addColorStop(1, 'rgba(60,0,14,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - 2.5, 0, 5, H);
  }
  // Gold zari: a border band along the fold edge and two woven bands near the hem.
  ctx.strokeStyle = 'rgba(255,206,110,0.95)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let y = 0; y <= H; y += 2) {
    const x = x0 + 3 + Math.sin(y * 0.18) * 2.2 - (y / H) * 4;
    if (y === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  for (const by of [H - 16, H - 9]) {
    ctx.fillStyle = 'rgba(255,200,100,0.9)';
    ctx.fillRect(x0 - 6, by, W - x0 + 6, 1.4);
    ctx.fillStyle = 'rgba(255,236,170,0.95)';
    for (let x = x0 - 2; x < W; x += 3.2) {
      ctx.beginPath(); ctx.moveTo(x, by - 1.6); ctx.lineTo(x + 0.9, by - 0.4); ctx.lineTo(x, by + 0.8); ctx.lineTo(x - 0.9, by - 0.4); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  // A garland of jasmine and red flowers hanging along the drape edge.
  ctx.save();
  for (let y = 4; y < H - 4; y += 3.4) {
    const x = x0 - 1 + Math.sin(y * 0.18) * 2.2 - (y / H) * 4;
    const red = Math.floor(y / 3.4) % 4 === 0;
    ctx.fillStyle = red ? '#ff3a4e' : '#fffaf0';
    ctx.beginPath(); ctx.arc(x, y, red ? 1.25 : 0.95, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawFractalTunnelPreview(ctx, rnd, mode) {
  // Curved vanishing point inside deep glossy obsidian space.
  const vx = CX + (mode === 'plasma' ? -10 : (mode === 'stained' ? 11 : 6));
  const vy = CY + (mode === 'plasma' ? 4 : -5);
  radialBg(ctx, mode === 'plasma' ? '#1c0a34' : '#120828', '#020208', vx, vy, 98);

  // Sweeping logarithmic spiral ribs curving into the wormhole portal.
  const cols = mode === 'plasma'
    ? ['#ff26b8', '#ffb82e', '#1ce8ff', '#8e38ff']
    : (mode === 'stained'
      ? ['#ff229e', '#ffc22e', '#14e4ff', '#7834ff', '#16e892']
      : ['#ffb82e', '#ff249e', '#16e8ff', '#8638ff']);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const ribs = mode === 'plasma' ? 9 : 7;
  for (let i = 0; i < ribs; i++) {
    const baseA = (i / ribs) * TAU;
    ctx.beginPath();
    for (let s = 0; s <= 26; s++) {
      const u = s / 26;
      const rad = 4 + Math.pow(u, 1.55) * 96;
      const twist = baseA + u * (mode === 'plasma' ? 2.8 : 2.35);
      const jitter = mode === 'plasma' ? (rnd() - 0.5) * (2.5 + u * 5.0) : Math.sin(u * 9 + i) * 1.6;
      const x = vx + Math.cos(twist) * rad + jitter;
      const y = vy + Math.sin(twist) * rad * 0.78 + jitter * 0.5;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = cols[i % cols.length];
    ctx.lineWidth = mode === 'plasma' ? 1.5 : 2.8;
    ctx.globalAlpha = mode === 'plasma' ? 0.72 : 0.42;
    ctx.stroke();

    if (mode !== 'plasma') {
      // Stained-glass jewel mosaic facets inlaid along each curved spiral rib.
      for (let k = 2; k <= 12; k++) {
        const u = k / 13;
        const rad = 7 + Math.pow(u, 1.5) * 86;
        const twist = baseA + u * 2.35;
        const x = vx + Math.cos(twist) * rad;
        const y = vy + Math.sin(twist) * rad * 0.78;
        ctx.fillStyle = cols[(i + k) % cols.length];
        ctx.globalAlpha = 0.66;
        ctx.beginPath();
        ctx.arc(x, y, 1.2 + u * 3.4, 0, TAU);
        ctx.fill();
      }
    }
  }

  // Concentric glowing plasma warp rings for Plasma Vortex and Kaleido Wormhole.
  if (mode !== 'stained') {
    for (let r = 1; r <= 5; r++) {
      const rad = 8 + r * r * 3.1;
      ctx.beginPath();
      ctx.ellipse(vx + (r - 2) * 1.4, vy + (r - 2) * 0.6, rad, rad * 0.76, -0.18, 0, TAU);
      ctx.strokeStyle = cols[r % cols.length];
      ctx.lineWidth = 1.25;
      ctx.globalAlpha = 0.58 - r * 0.06;
      ctx.stroke();
    }
  }

  // Radiant singularity portal core at the curved vanishing point.
  const core = ctx.createRadialGradient(vx, vy, 0.5, vx, vy, 22);
  core.addColorStop(0, 'rgba(255,250,240,0.98)');
  core.addColorStop(0.28, mode === 'plasma' ? 'rgba(30,235,255,0.82)' : 'rgba(255,90,210,0.78)');
  core.addColorStop(0.65, 'rgba(115,36,255,0.34)');
  core.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(vx, vy, 22, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function horStainedTunnel(ctx, rnd) { drawFractalTunnelPreview(ctx, rnd, 'stained'); }
function horPlasmaVortex(ctx, rnd) { drawFractalTunnelPreview(ctx, rnd, 'plasma'); }
function horKaleidoWormhole(ctx, rnd) { drawFractalTunnelPreview(ctx, rnd, 'kaleido'); }

function horPantheon(ctx, rnd) {
  // Deep thangka lapis-and-cinnabar cosmos
  linearBg(ctx, [[0, '#2a0b09'], [0.35, '#120c22'], [0.68, '#0b182c'], [1, '#260b10']], 0, 0, W, 0);
  // Three luminous deity aureoles (left crimson-gold, center mandala gold, right sapphire-emerald)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const auras = [
    { x: W * 0.20, y: CY + 2, r: 30, c0: 'rgba(255,112,48,0.68)', c1: 'rgba(255,210,104,0.22)' },
    { x: W * 0.80, y: CY + 2, r: 30, c0: 'rgba(88,186,255,0.64)', c1: 'rgba(72,228,170,0.22)' },
    { x: CX,       y: CY,     r: 34, c0: 'rgba(255,198,92,0.52)', c1: 'rgba(220,90,120,0.18)' },
    { x: W * 0.36, y: 18,     r: 14, c0: 'rgba(92,235,168,0.52)', c1: 'rgba(255,220,130,0.12)' },
    { x: W * 0.64, y: 18,     r: 14, c0: 'rgba(255,140,112,0.52)', c1: 'rgba(255,220,130,0.12)' },
  ];
  for (const a of auras) {
    const g = ctx.createRadialGradient(a.x, a.y, 2, a.x, a.y, a.r);
    g.addColorStop(0, a.c0);
    g.addColorStop(0.55, a.c1);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, TAU); ctx.fill();
  }
  // Ornate deity flame halos left & right
  for (const side of [-1, 1]) {
    const hx = CX + side * 48;
    const hy = CY + 2;
    ctx.strokeStyle = side < 0 ? 'rgba(255,178,76,0.82)' : 'rgba(138,220,255,0.82)';
    ctx.lineWidth = 1.0;
    ctx.beginPath(); ctx.ellipse(hx, hy, 14, 21, 0, 0, TAU); ctx.stroke();
    // Stylized seated lotus silhouette + crown dot
    ctx.fillStyle = side < 0 ? 'rgba(255,224,148,0.85)' : 'rgba(218,246,255,0.85)';
    ctx.beginPath(); ctx.arc(hx, hy - 7, 4.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(hx, hy + 4, 9.5, 7.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = side < 0 ? 'rgba(255,112,56,0.75)' : 'rgba(84,220,168,0.75)';
    ctx.beginPath(); ctx.ellipse(hx, hy + 13, 13, 3.8, 0, 0, TAU); ctx.fill();
  }
  // Central golden mandala ring + radiant yantra
  ctx.strokeStyle = 'rgba(255,214,120,0.72)';
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.arc(CX, CY, 24, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(CX, CY, 19, 0, TAU); ctx.stroke();
  starField(ctx, rnd, 24, '255,224,148', 0.55, 0.35);
  ctx.restore();
  glowYantra(ctx, CX, CY, 18, '#fff2cc', 'rgba(255,180,72,0.58)', 0.72, 4);
}

function drawHexeosisPreview(ctx, rnd, mode) {
  ctx.fillStyle = '#030306';
  ctx.fillRect(0, 0, W, H);
  const cols = ['#00f5ff', '#ff1f8e', '#b8ff2c', '#ffd426', '#2e6bff', '#ff5c1a'];
  ctx.save();
  if (mode === 0) {
    for (let k = 8; k >= 1; k--) {
      const r = k * 7.8;
      ctx.strokeStyle = cols[k % cols.length];
      ctx.lineWidth = k % 2 === 0 ? 2.6 : 1.7;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6) * TAU + (k % 2 ? 0.08 : -0.08);
        const x = CX + Math.cos(a) * r * 1.15, y = CY + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (mode === 1) {
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * TAU;
      for (let s = 1; s <= 5; s++) {
        const r0 = s * 9, r1 = r0 + 7;
        const a = a0 + s * 0.24;
        ctx.fillStyle = cols[(i + s) % cols.length];
        ctx.beginPath();
        ctx.moveTo(CX + Math.cos(a) * r0, CY + Math.sin(a) * r0);
        ctx.lineTo(CX + Math.cos(a + 0.16) * r1, CY + Math.sin(a + 0.16) * r1);
        ctx.lineTo(CX + Math.cos(a - 0.12) * r1, CY + Math.sin(a - 0.12) * r1);
        ctx.closePath(); ctx.fill();
      }
    }
  } else if (mode === 2) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      ctx.strokeStyle = cols[i % cols.length];
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(a) * 6, CY + Math.sin(a) * 6);
      ctx.lineTo(CX + Math.cos(a) * 84, CY + Math.sin(a) * 52);
      ctx.stroke();
    }
    for (let k = 1; k <= 5; k++) {
      const rx = k * 14, ry = k * 8.2;
      ctx.strokeStyle = '#030306'; ctx.lineWidth = 2.6;
      ctx.strokeRect(CX - rx, CY - ry, rx * 2, ry * 2);
      ctx.strokeStyle = cols[(k + 2) % cols.length]; ctx.lineWidth = 1.0;
      ctx.strokeRect(CX - rx, CY - ry, rx * 2, ry * 2);
    }
  } else if (mode === 3) {
    for (let r = 1; r <= 6; r++) {
      const rad = r * 7.8;
      const n = 18;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + r * 0.16;
        ctx.fillStyle = cols[(r + Math.floor(i / 3)) % cols.length];
        ctx.beginPath();
        ctx.arc(CX + Math.cos(a) * rad * 1.25, CY + Math.sin(a) * rad, 1.3 + r * 0.25, 0, TAU);
        ctx.fill();
      }
    }
  } else if (mode === 4) {
    for (let arm = 0; arm < 3; arm++) {
      const a = (arm / 3) * TAU - Math.PI * 0.5;
      const bx = CX + Math.cos(a) * 32, by = CY + Math.sin(a) * 24;
      for (let k = 6; k >= 1; k--) {
        ctx.strokeStyle = cols[(k + arm * 2) % cols.length];
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(bx, by, k * 5.2, 0, TAU); ctx.stroke();
      }
    }
  } else {
    const step = 14;
    for (let gy = -4; gy <= 4; gy++) {
      for (let gx = -6; gx <= 6; gx++) {
        const x = CX + gx * step + (gy & 1) * (step * 0.5);
        const y = CY + gy * (step * 0.86);
        const idx = Math.abs(gx + gy * 2) % cols.length;
        ctx.fillStyle = cols[idx];
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.moveTo(x, y - 6); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 6, y);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  ctx.restore();
  glowDot(ctx, CX, CY, 6.5, '#fff6cf', 'rgba(255,212,38,0)');
  glowYantra(ctx, CX, CY, 14, '#ffffff', 'rgba(0,245,255,0.45)', 0.55, 3);
}

const HORIZONS = {
  preset: horPreset,
  uit: horUit,
  pantheon: horPantheon,
  naraka: horNaraka,
  vajra: horVajra,
  schilderij: horSchilderij,
  nakshatra: horNakshatra,
  tempelhorizon: horTempel,
  bardo: horBardo,
  himalaya: horHimalaya,
  sterrentuin: horSterrentuin,
  hexapool: horHexapool,
  dhyanalinga: horDhyanalinga,
  'linga-bhairavi': horLingaBhairavi,
  'cobalt-trance': lsCobaltTrance,
  'cathedral-glass': lsCathedralGlass,
  'stained-tunnel': horStainedTunnel,
  'plasma-vortex': horPlasmaVortex,
  'kaleido-wormhole': horKaleidoWormhole,
  'hex-prism': (ctx, rnd) => drawHexeosisPreview(ctx, rnd, 0),
  'spiral-shard': (ctx, rnd) => drawHexeosisPreview(ctx, rnd, 1),
  'op-art-quad': (ctx, rnd) => drawHexeosisPreview(ctx, rnd, 2),
  'hex-dot-cathedral': (ctx, rnd) => drawHexeosisPreview(ctx, rnd, 3),
  'tri-vortex': (ctx, rnd) => drawHexeosisPreview(ctx, rnd, 4),
  'iso-diamond': (ctx, rnd) => drawHexeosisPreview(ctx, rnd, 5),
  'pxl-strata': lsPxlCrt,
  'pxl-fm-sculpt': lsPxlCrt,
  'pxl-ferrofluid': lsPxlCrt,
  'pxl-optical-flow': lsPxlCrt,
  'pxl-lost-lands': lsPxlCrt,
  'pxl-twirl-veins': lsPxlCrt,
  'dichroic-cube': lsDichroicCrystal,
  'dichroic-vault': lsDichroicCrystal,
  'color-braid-ring': lsColorBraid,
  'color-braid-yantra': lsColorBraid,
};

// ===========================================================================
// 8. PERIPHERIES (the legendary ring around the small central yantra)
// ===========================================================================

function perifBase(ctx, rnd) {
  radialBg(ctx, '#11101c', '#020203', CX, CY, 96);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  starField(ctx, rnd, 16, '255,240,210', 0.25, 0.3);
  ctx.restore();
}

function centerYantra(ctx) {
  glowYantra(ctx, CX, CY, 12, '#fff0c8', 'rgba(245,190,90,0.55)', 0.55, 3);
}

function glowStrokePath(ctx, build, col, lw = 0.7, blur = 4) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  setGlow(ctx, col, blur);
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.beginPath(); build(); ctx.stroke();
  ctx.restore();
}

function drawItjingRing(ctx, r0 = 27, col = 'rgba(245,214,143,0.95)', count = 64) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 0.55;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU - Math.PI / 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const tx = -sa, ty = ca;
    for (let b = 0; b < 6; b++) {
      const rr = r0 + b * 2.15;
      const half = 1.25;
      const yang = (i >> b) & 1;
      const px = CX + ca * rr * 1.18, py = CY + sa * rr;
      if (yang) {
        ctx.moveTo(px - tx * half, py - ty * half); ctx.lineTo(px + tx * half, py + ty * half);
      } else {
        ctx.moveTo(px - tx * half, py - ty * half); ctx.lineTo(px - tx * 0.3, py - ty * 0.3);
        ctx.moveTo(px + tx * 0.3, py + ty * 0.3); ctx.lineTo(px + tx * half, py + ty * half);
      }
    }
  }
  ctx.stroke();
  ctx.restore();
}

function perifItjing(ctx, rnd) {
  perifBase(ctx, rnd);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  setGlow(ctx, 'rgba(255,200,100,0.7)', 3);
  drawItjingRing(ctx, 26);
  noGlow(ctx);
  ctx.strokeStyle = 'rgba(120,190,255,0.4)';
  ctx.lineWidth = 0.4;
  ctx.beginPath(); ctx.ellipse(CX, CY, 24 * 1.18, 24, 0, 0, TAU); ctx.stroke();
  ctx.restore();
  // Taiji at the heart.
  ctx.save();
  ctx.fillStyle = 'rgba(250,240,220,0.95)';
  ctx.beginPath(); ctx.arc(CX, CY, 9, 0, TAU); ctx.fill();
  ctx.fillStyle = '#0a0a10';
  ctx.beginPath();
  ctx.arc(CX, CY, 9, -Math.PI / 2, Math.PI / 2);
  ctx.arc(CX, CY + 4.5, 4.5, Math.PI / 2, -Math.PI / 2, true);
  ctx.arc(CX, CY - 4.5, 4.5, Math.PI / 2, -Math.PI / 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(250,240,220,0.95)';
  ctx.beginPath(); ctx.arc(CX, CY - 4.5, 1.3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#0a0a10';
  ctx.beginPath(); ctx.arc(CX, CY + 4.5, 1.3, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawSriTriangles(ctx, cx, cy, r, col) {
  // Four upward (Shiva) and five downward (Shakti) triangles at classic heights.
  const ups = [[-0.92, 0.62], [-0.70, 0.86], [-0.40, 0.92], [-0.18, 0.40]];
  const downs = [[0.92, -0.55], [0.74, -0.78], [0.52, -0.90], [0.30, -0.66], [0.10, -0.30]];
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  for (const [apex, base] of ups) {
    const by = cy + base * r;
    const half = Math.sqrt(Math.max(0, 1 - base * base)) * r;
    ctx.moveTo(cx, cy + apex * r); ctx.lineTo(cx + half, by); ctx.lineTo(cx - half, by); ctx.closePath();
  }
  for (const [apex, base] of downs) {
    const by = cy + base * r;
    const half = Math.sqrt(Math.max(0, 1 - base * base)) * r;
    ctx.moveTo(cx, cy + apex * r); ctx.lineTo(cx + half, by); ctx.lineTo(cx - half, by); ctx.closePath();
  }
  ctx.stroke();
  ctx.restore();
}

function drawBhupura(ctx, s, col, lw = 0.7) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  for (let k = 0; k < 3; k++) {
    const q = s - k * 2.2;
    const g = 6, d = 4;
    ctx.beginPath();
    ctx.moveTo(CX - q, CY - q);
    ctx.lineTo(CX - g, CY - q); ctx.lineTo(CX - g, CY - q - d); ctx.lineTo(CX + g, CY - q - d); ctx.lineTo(CX + g, CY - q);
    ctx.lineTo(CX + q, CY - q);
    ctx.lineTo(CX + q, CY - g); ctx.lineTo(CX + q + d, CY - g); ctx.lineTo(CX + q + d, CY + g); ctx.lineTo(CX + q, CY + g);
    ctx.lineTo(CX + q, CY + q);
    ctx.lineTo(CX + g, CY + q); ctx.lineTo(CX + g, CY + q + d); ctx.lineTo(CX - g, CY + q + d); ctx.lineTo(CX - g, CY + q);
    ctx.lineTo(CX - q, CY + q);
    ctx.lineTo(CX - q, CY + g); ctx.lineTo(CX - q - d, CY + g); ctx.lineTo(CX - q - d, CY - g); ctx.lineTo(CX - q, CY - g);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

function lotusRing(ctx, r0, r1, n, col, lw = 0.5) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.beginPath();
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * TAU;
    const span = TAU / n;
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const a = a0 + (t - 0.5) * span;
      const rr = r0 + (r1 - r0) * Math.pow(1 - Math.abs(2 * t - 1), 0.6);
      const x = CX + Math.cos(a) * rr, y = CY + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
  ctx.beginPath(); ctx.arc(CX, CY, r0, 0, TAU); ctx.stroke();
  ctx.restore();
}

function perifSri(ctx, rnd) {
  radialBg(ctx, '#241008', '#050202', CX, CY, 96);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  setGlow(ctx, 'rgba(255,120,60,0.7)', 3);
  drawBhupura(ctx, 38, 'rgba(255,110,70,0.9)', 0.6);
  lotusRing(ctx, 26, 32, 16, 'rgba(255,200,110,0.85)', 0.5);
  lotusRing(ctx, 20, 25.5, 8, 'rgba(255,170,90,0.85)', 0.5);
  drawSriTriangles(ctx, CX, CY, 18, 'rgba(255,226,150,0.95)');
  noGlow(ctx);
  glowDot(ctx, CX, CY + 1, 2.4, 'rgba(255,255,230,1)', 'rgba(255,200,120,0)');
  ctx.restore();
}

function starPolygon(cx, cy, r, n, k, rot = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const idx = (i * k) % n;
    const a = rot + (idx / n) * TAU;
    pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  return pts;
}

function perifGirih(ctx, rnd) {
  radialBg(ctx, '#071a2e', '#010409', CX, CY, 96);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  setGlow(ctx, 'rgba(80,200,255,0.7)', 3);
  ctx.lineJoin = 'miter';
  // Tenfold star {10/3} and {10/4} with small fivefold stars on the ring.
  ctx.strokeStyle = 'rgba(110,210,255,0.9)';
  ctx.lineWidth = 0.6;
  ctx.beginPath(); tracePoly(ctx, starPolygon(CX, CY, 40, 10, 3), true); ctx.stroke();
  ctx.strokeStyle = 'rgba(230,180,80,0.85)';
  ctx.beginPath(); tracePoly(ctx, starPolygon(CX, CY, 34, 10, 4), true); ctx.stroke();
  ctx.strokeStyle = 'rgba(110,210,255,0.6)';
  ctx.lineWidth = 0.45;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - Math.PI / 2 + TAU / 20;
    const x = CX + Math.cos(a) * 30, y = CY + Math.sin(a) * 30;
    ctx.beginPath(); tracePoly(ctx, starPolygon(x, y, 4.2, 5, 2, a), true); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(CX, CY, 40, 0, TAU); ctx.stroke();
  noGlow(ctx);
  ctx.restore();
  centerYantra(ctx);
}

function perifIndra(ctx, rnd) {
  radialBg(ctx, '#0c0b24', '#020208', CX, CY, 96);
  const rings = [[19, 12], [29, 18], [39, 24]];
  const nodes = rings.map(([r, n], ri) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + ri * 0.1;
    return [CX + Math.cos(a) * r * 1.3, CY + Math.sin(a) * r];
  }));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(150,200,255,0.35)';
  ctx.lineWidth = 0.35;
  ctx.beginPath();
  nodes.forEach((ring, ri) => {
    ring.forEach(([x, y], i) => {
      const [nx, ny] = ring[(i + 1) % ring.length];
      ctx.moveTo(x, y); ctx.lineTo(nx, ny);
      if (ri < nodes.length - 1) {
        const outer = nodes[ri + 1];
        const j = Math.round(i * outer.length / ring.length);
        ctx.moveTo(x, y); ctx.lineTo(outer[j][0], outer[j][1]);
        ctx.moveTo(x, y); ctx.lineTo(outer[(j + 1) % outer.length][0], outer[(j + 1) % outer.length][1]);
      }
    });
  });
  ctx.stroke();
  // Every jewel reflects all others: a bright core with a tinted halo.
  nodes.flat().forEach(([x, y], i) => {
    const hue = i % 3 === 0 ? 'rgba(200,170,255,0.8)' : i % 3 === 1 ? 'rgba(120,220,255,0.8)' : 'rgba(255,240,200,0.8)';
    glowDot(ctx, x, y, 2.6, hue, 'rgba(0,0,0,0)');
    glowDot(ctx, x, y, 0.8, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  });
  ctx.restore();
  centerYantra(ctx);
}

function perifAlle4(ctx, rnd) {
  perifBase(ctx, rnd);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawItjingRing(ctx, 33, 'rgba(245,214,143,0.75)', 64);
  ctx.strokeStyle = 'rgba(110,210,255,0.75)';
  ctx.lineWidth = 0.5;
  ctx.beginPath(); tracePoly(ctx, starPolygon(CX, CY, 30, 10, 3), true); ctx.stroke();
  drawSriTriangles(ctx, CX, CY, 17, 'rgba(255,170,90,0.85)');
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    glowDot(ctx, CX + Math.cos(a) * 24, CY + Math.sin(a) * 21, 1.6, 'rgba(200,180,255,0.9)', 'rgba(0,0,0,0)');
  }
  ctx.restore();
}

function perifVastu(ctx, rnd) {
  perifBase(ctx, rnd);
  const n = 9, cell = 8.6, half = (n * cell) / 2;
  ctx.save();
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = CX - half + i * cell, y = CY - half + j * cell;
      const ring = Math.max(Math.abs(i - 4), Math.abs(j - 4));
      let fill = null;
      if (ring === 4) fill = (i + j) % 2 ? 'rgba(230,170,90,0.42)' : 'rgba(120,160,220,0.32)';
      else if (ring <= 1) fill = 'rgba(255,220,140,0.14)';
      else if (ring === 3) fill = 'rgba(230,170,90,0.10)';
      if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, cell, cell); }
    }
  }
  ctx.strokeStyle = 'rgba(240,200,130,0.7)';
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    ctx.moveTo(CX - half + i * cell, CY - half); ctx.lineTo(CX - half + i * cell, CY + half);
    ctx.moveTo(CX - half, CY - half + i * cell); ctx.lineTo(CX + half, CY - half + i * cell);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,150,0.95)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(CX - half, CY - half, 2 * half, 2 * half);
  ctx.strokeRect(CX - 1.5 * cell, CY - 1.5 * cell, 3 * cell, 3 * cell);
  ctx.restore();
  centerYantra(ctx);
}

function perifHoysala(ctx, rnd) {
  radialBg(ctx, '#0e1a16', '#020404', CX, CY, 96);
  const star = (rOut, rIn, n, rot) => {
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const a = rot + (i / (n * 2)) * TAU;
      const r = i % 2 ? rIn : rOut;
      pts.push(CX + Math.cos(a) * r, CY + Math.sin(a) * r);
    }
    return pts;
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'miter';
  setGlow(ctx, 'rgba(190,230,200,0.6)', 3);
  const layers = [[42, 34, 'rgba(184,216,196,0.9)'], [37, 30, 'rgba(224,192,138,0.85)'], [32, 26, 'rgba(184,216,196,0.6)']];
  for (const [ro, ri, c] of layers) {
    ctx.strokeStyle = c;
    ctx.lineWidth = 0.6;
    ctx.beginPath(); tracePoly(ctx, star(ro, ri, 16, -Math.PI / 2), true); ctx.stroke();
  }
  noGlow(ctx);
  ctx.restore();
  centerYantra(ctx);
}

function perifAngkor(ctx, rnd) {
  radialBg(ctx, '#0b1716', '#020404', CX, CY, 96);
  ctx.save();
  // Moat.
  ctx.strokeStyle = 'rgba(70,200,190,0.55)';
  ctx.lineWidth = 3.4;
  ctx.strokeRect(CX - 66, CY - 40, 132, 80);
  ctx.strokeStyle = 'rgba(160,240,230,0.6)';
  ctx.lineWidth = 0.4;
  ctx.strokeRect(CX - 68, CY - 42, 136, 84);
  ctx.strokeRect(CX - 64, CY - 38, 128, 76);
  // Causeway.
  ctx.fillStyle = 'rgba(246,200,120,0.45)';
  ctx.fillRect(CX - 2, CY + 26, 4, 16);
  // Three concentric galleries with corner towers.
  const gal = [[50, 30], [36, 22], [22, 14]];
  ctx.strokeStyle = 'rgba(246,200,120,0.9)';
  ctx.lineWidth = 0.6;
  for (const [w, h] of gal) {
    ctx.strokeRect(CX - w, CY - h, 2 * w, 2 * h);
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      glowDot(ctx, CX + sx * w, CY + sy * h, 1.8, 'rgba(255,220,150,0.95)', 'rgba(255,200,120,0)');
    }
  }
  // Quincunx: five towers in the heart.
  for (const [dx, dy, r] of [[0, 0, 4.2], [-9, -7, 2.4], [9, -7, 2.4], [9, 7, 2.4], [-9, 7, 2.4]]) {
    glowDot(ctx, CX + dx, CY + dy, r * 1.8, 'rgba(255,214,140,0.6)', 'rgba(255,200,120,0)');
    ctx.fillStyle = 'rgba(255,236,190,0.95)';
    ctx.beginPath(); ctx.moveTo(CX + dx, CY + dy - r); ctx.lineTo(CX + dx + r * 0.7, CY + dy + r * 0.6); ctx.lineTo(CX + dx - r * 0.7, CY + dy + r * 0.6); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function perifPreset(ctx, rnd) {
  perifBase(ctx, rnd);
  // Four quadrants, each hinting at a different legendary ring.
  ctx.save();
  const q = (a0, a1, fn) => {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(CX, CY); ctx.arc(CX, CY, 60, a0, a1); ctx.closePath(); ctx.clip();
    fn();
    ctx.restore();
  };
  q(-Math.PI, -Math.PI / 2, () => drawItjingRing(ctx, 26, 'rgba(245,214,143,0.85)', 64));
  q(-Math.PI / 2, 0, () => {
    ctx.strokeStyle = 'rgba(110,210,255,0.85)'; ctx.lineWidth = 0.55;
    ctx.beginPath(); tracePoly(ctx, starPolygon(CX, CY, 38, 10, 3), true); ctx.stroke();
  });
  q(0, Math.PI / 2, () => lotusRing(ctx, 26, 34, 16, 'rgba(255,150,90,0.85)', 0.55));
  q(Math.PI / 2, Math.PI, () => {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      glowDot(ctx, CX + Math.cos(a) * 34, CY + Math.sin(a) * 30, 1.8, 'rgba(200,180,255,0.9)', 'rgba(0,0,0,0)');
    }
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 0.4;
  ctx.setLineDash([1.5, 1.5]);
  ctx.beginPath(); ctx.moveTo(CX - 60, CY); ctx.lineTo(CX + 60, CY); ctx.moveTo(CX, 0); ctx.lineTo(CX, H); ctx.stroke();
  ctx.restore();
  centerYantra(ctx);
}

function perifUit(ctx, rnd) {
  perifBase(ctx, rnd);
  ctx.save();
  ctx.setLineDash([1.5, 2.5]);
  ctx.strokeStyle = 'rgba(180,170,150,0.3)';
  ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.ellipse(CX, CY, 40, 34, 0, 0, TAU); ctx.stroke();
  ctx.restore();
  centerYantra(ctx);
}

// 7-Coiled Avudaiyar: seven concentric burnished copper-bronze serpent coils around the yantra.
function perifAvudaiyar(ctx, rnd) {
  radialBg(ctx, '#1a0f08', '#030202', CX, CY, 96);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  starField(ctx, rnd, 12, '255,226,190', 0.22, 0.3);
  glowDot(ctx, CX, CY, 44, 'rgba(216,140,74,0.10)', 'rgba(0,0,0,0)');
  ctx.restore();
  for (let k = 6; k >= 0; k--) {
    const r = 17 + k * 4;
    const rx = r * 1.42, ry = r * 0.96;
    ctx.save();
    ctx.strokeStyle = 'rgba(40,16,4,0.95)';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(CX, CY, rx, ry, 0, 0, TAU); ctx.stroke();
    const g = ctx.createLinearGradient(CX - rx, CY - ry, CX + rx, CY + ry);
    g.addColorStop(0, '#f2b77a');
    g.addColorStop(0.3, '#b8692e');
    g.addColorStop(0.55, '#d88c4a');
    g.addColorStop(0.8, '#7a3a14');
    g.addColorStop(1, '#4a200a');
    setGlow(ctx, 'rgba(255,150,70,0.45)', 2.5);
    ctx.strokeStyle = g;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    noGlow(ctx);
    // Serpent scales: fine dark ticks along each coil.
    ctx.setLineDash([0.5, 1.3]);
    ctx.lineDashOffset = k * 0.6;
    ctx.strokeStyle = 'rgba(50,20,6,0.45)';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,236,206,0.8)';
    ctx.lineWidth = 0.4;
    ctx.beginPath(); ctx.ellipse(CX, CY - 0.6, rx, ry, 0, Math.PI * 1.08, Math.PI * 1.5); ctx.stroke();
    ctx.restore();
  }
  centerYantra(ctx);
}

// Bhairavi Yantra: interlocking crimson-gold Shakti triangles, two lotus rings and the square sanctum gate.
function perifBhairaviYantra(ctx, rnd) {
  radialBg(ctx, '#2a0608', '#060102', CX, CY, 96);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  setGlow(ctx, 'rgba(255,184,61,0.7)', 3);
  drawBhupura(ctx, 40, 'rgba(255,184,61,0.9)', 0.6);
  setGlow(ctx, 'rgba(217,30,91,0.8)', 3);
  lotusRing(ctx, 27, 34, 16, 'rgba(217,30,91,0.95)', 0.55);
  setGlow(ctx, 'rgba(255,184,61,0.7)', 3);
  lotusRing(ctx, 20.5, 26.5, 8, 'rgba(255,200,110,0.9)', 0.55);
  ctx.lineJoin = 'miter';
  setGlow(ctx, 'rgba(230,38,60,0.9)', 4);
  ctx.strokeStyle = 'rgba(230,38,60,0.95)';
  ctx.lineWidth = 0.85;
  ctx.beginPath(); tracePoly(ctx, polyPts(CX, CY, 18, 3, Math.PI / 2), true); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,200,110,0.9)';
  ctx.lineWidth = 0.6;
  ctx.beginPath(); tracePoly(ctx, polyPts(CX, CY, 18, 3, -Math.PI / 2), true); ctx.stroke();
  noGlow(ctx);
  ctx.fillStyle = 'rgba(230,38,60,0.28)';
  ctx.strokeStyle = 'rgba(255,90,90,0.95)';
  ctx.lineWidth = 0.6;
  ctx.beginPath(); tracePoly(ctx, polyPts(CX, CY + 1, 9.5, 3, Math.PI / 2), true); ctx.fill(); ctx.stroke();
  glowDot(ctx, CX, CY, 6, 'rgba(255,200,120,0.8)', 'rgba(230,38,60,0)');
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#e6263c';
  ctx.beginPath(); ctx.arc(CX, CY, 1.7, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,120,0.95)';
  ctx.lineWidth = 0.4;
  ctx.stroke();
  ctx.restore();
}

const PERIFS = {
  preset: perifPreset,
  uit: perifUit,
  itjing: perifItjing,
  sriyantra: perifSri,
  girih: perifGirih,
  indrasnet: perifIndra,
  alle4: perifAlle4,
  'vastu-ring': perifVastu,
  'hoysala-ster': perifHoysala,
  'angkor-ring': perifAngkor,
  avudaiyar: perifAvudaiyar,
  'bhairavi-yantra': perifBhairaviYantra,
};

// ===========================================================================
// 9. CAMERA VIEWPOINTS (one small temple model, seen from six cameras)
// ===========================================================================

function templeModel() {
  const edges = [];
  const box = (s, z0, z1) => {
    const c = [[-s, -s], [s, -s], [s, s], [-s, s]];
    for (let i = 0; i < 4; i++) {
      const [x0, y0] = c[i], [x1, y1] = c[(i + 1) % 4];
      edges.push([[x0, y0, z0], [x1, y1, z0]]);
      edges.push([[x0, y0, z1], [x1, y1, z1]]);
      edges.push([[x0, y0, z0], [x0, y0, z1]]);
    }
  };
  box(1.0, 0.0, 0.34);
  box(0.74, 0.34, 0.66);
  box(0.50, 0.66, 0.96);
  const top = [0, 0, 1.55];
  for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) edges.push([[x, y, 0.96], top]);
  // Ground circle.
  const ring = [];
  for (let i = 0; i < 40; i++) {
    const a0 = (i / 40) * TAU, a1 = ((i + 1) / 40) * TAU;
    ring.push([[Math.cos(a0) * 1.55, Math.sin(a0) * 1.55, 0], [Math.cos(a1) * 1.55, Math.sin(a1) * 1.55, 0]]);
  }
  return { edges, ring, top };
}

function makeProjector(yaw, pitch, roll, dist, scale, cx = CX, cy = CY + 4, zShift = 0.55) {
  const cyw = Math.cos(yaw), syw = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  return ([x, y, z]) => {
    z -= zShift;
    // Yaw around the vertical axis.
    let x1 = x * cyw - y * syw, y1 = x * syw + y * cyw;
    // Pitch: 0 = front elevation, PI/2 = straight from above.
    const yv = y1 * sp + z * cp;     // screen up
    const zv = -y1 * cp + z * sp;    // depth (towards viewer)
    // Roll.
    const sx = x1 * cr - yv * sr, sy = x1 * sr + yv * cr;
    const persp = dist > 0 ? dist / (dist - zv) : 1;
    return [cx + sx * scale * persp, cy - sy * scale * persp, zv];
  };
}

function drawCamView(ctx, rnd, proj, opts = {}) {
  radialBg(ctx, '#121726', '#03040a', CX, CY, 100);
  const model = templeModel();
  ctx.save();
  // Floor grid in the same projection gives the perspective away.
  ctx.strokeStyle = 'rgba(120,180,255,0.16)';
  ctx.lineWidth = 0.35;
  ctx.beginPath();
  for (let i = -4; i <= 4; i++) {
    const a = proj([i * 0.5, -2, 0]), b = proj([i * 0.5, 2, 0]);
    const c = proj([-2, i * 0.5, 0]), d = proj([2, i * 0.5, 0]);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,210,255,0.6)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (const [p, q] of model.ring) { const a = proj(p), b = proj(q); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  setGlow(ctx, 'rgba(255,190,90,0.8)', 4);
  ctx.strokeStyle = 'rgba(255,214,140,0.95)';
  ctx.lineWidth = 0.75;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [p, q] of model.edges) { const a = proj(p), b = proj(q); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  ctx.stroke();
  noGlow(ctx);
  const t = proj(model.top);
  glowDot(ctx, t[0], t[1], 3, 'rgba(255,246,220,1)', 'rgba(255,200,120,0)');
  ctx.restore();
  if (opts.after) opts.after();
}

function camIcon(ctx, x, y) {
  // Small camera glyph in the corner, so the card reads as a viewpoint.
  ctx.save();
  ctx.strokeStyle = 'rgba(200,220,255,0.7)';
  ctx.lineWidth = 0.6;
  ctx.strokeRect(x, y, 9, 6);
  ctx.beginPath(); ctx.moveTo(x + 9, y + 2); ctx.lineTo(x + 12, y + 0.6); ctx.lineTo(x + 12, y + 5.4); ctx.lineTo(x + 9, y + 4); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + 4.5, y + 3, 1.5, 0, TAU); ctx.stroke();
  ctx.restore();
}

const CAMS = {
  mandala: (ctx, rnd) => drawCamView(ctx, rnd, makeProjector(0, Math.PI / 2, 0, 0, 25, CX, CY, 0), { after: () => camIcon(ctx, 6, 6) }),
  iso: (ctx, rnd) => drawCamView(ctx, rnd, makeProjector(Math.PI / 4, 0.6155, 0, 0, 25), { after: () => camIcon(ctx, 6, 6) }),
  tempel: (ctx, rnd) => drawCamView(ctx, rnd, makeProjector(0, 0.02, 0, 0, 30, CX, CY + 4, 0.7), { after: () => camIcon(ctx, 6, 6) }),
  kathedraal: (ctx, rnd) => drawCamView(ctx, rnd, makeProjector(0.5, -0.38, 0, 3.4, 26, CX, CY + 10, 0.55), {
    after: () => {
      // Converging vault ribs above.
      ctx.save();
      ctx.strokeStyle = 'rgba(150,200,255,0.3)';
      ctx.lineWidth = 0.4;
      ctx.beginPath();
      for (let i = -5; i <= 5; i++) { ctx.moveTo(CX + i * 18, H); ctx.quadraticCurveTo(CX + i * 8, 20, CX, 2); }
      ctx.stroke();
      ctx.restore();
      camIcon(ctx, 6, 6);
    },
  }),
  schuin: (ctx, rnd) => drawCamView(ctx, rnd, makeProjector(0.42, 0.9, 0.22, 5, 25), { after: () => camIcon(ctx, 6, 6) }),
  reset: (ctx, rnd) => drawCamView(ctx, rnd, makeProjector(0.46, 0.28 + 0.25, 0, 5, 25), {
    after: () => {
      // Circular reset arrow around the model.
      ctx.save();
      ctx.strokeStyle = 'rgba(160,220,255,0.75)';
      ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.ellipse(CX, CY + 4, 56, 36, 0, -Math.PI * 0.85, Math.PI * 0.55); ctx.stroke();
      const ex = CX + Math.cos(Math.PI * 0.55) * 56, ey = CY + 4 + Math.sin(Math.PI * 0.55) * 36;
      ctx.fillStyle = 'rgba(160,220,255,0.9)';
      ctx.beginPath(); ctx.moveTo(ex - 4, ey - 1.5); ctx.lineTo(ex + 1.5, ey + 2.2); ctx.lineTo(ex - 3.2, ey + 3.4); ctx.closePath(); ctx.fill();
      ctx.restore();
      camIcon(ctx, 6, 6);
    },
  }),
};

// ===========================================================================
// 10. SOUNDSCAPES (Nada Shesha)
// ===========================================================================

function soundBg(ctx, warm = true) {
  radialBg(ctx, warm ? '#1a1208' : '#0c1020', '#020203', CX, CY, 100);
}

function drawStrings(ctx, alpha = 1, yTop = 28, gap = 12) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const modes = [1, 2, 3, 1.5];
  for (let s = 0; s < 4; s++) {
    const y0 = yTop + s * gap;
    // Ghosted vibration envelope: several phases of the standing wave.
    for (let ph = 0; ph < 5; ph++) {
      const amp = (3.4 - s * 0.4) * Math.cos((ph / 4) * Math.PI);
      ctx.strokeStyle = `rgba(255,${200 - s * 12},${110 - s * 10},${(ph === 0 ? 0.95 : 0.22) * alpha})`;
      ctx.lineWidth = ph === 0 ? 0.7 : 0.45;
      if (ph === 0) setGlow(ctx, 'rgba(255,190,90,0.9)', 4); else noGlow(ctx);
      ctx.beginPath();
      for (let x = 10; x <= W - 10; x += 1.5) {
        const t = (x - 10) / (W - 20);
        const y = y0 + amp * Math.sin(Math.PI * t * modes[s]) * Math.sin(Math.PI * t) + 0.5 * Math.sin(t * 90 + s) * Math.sin(Math.PI * t);
        if (x === 10) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  noGlow(ctx);
  // Bridge and nut.
  ctx.fillStyle = `rgba(255,220,160,${0.7 * alpha})`;
  ctx.fillRect(8, yTop - 4, 1.6, gap * 3 + 8);
  ctx.fillRect(W - 10, yTop - 4, 1.6, gap * 3 + 8);
  ctx.restore();
}

function drawBowlRipples(ctx, cx, cy, alpha = 1, rings = 7) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 1; i <= rings; i++) {
    ctx.strokeStyle = `rgba(230,170,90,${(0.85 - i * 0.1) * alpha})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.ellipse(cx, cy, i * 10, i * 4.6, 0, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

function drawBowl(ctx, cx, cy) {
  ctx.save();
  const g = ctx.createLinearGradient(cx - 22, 0, cx + 22, 0);
  g.addColorStop(0, '#5a3412');
  g.addColorStop(0.4, '#d9a24e');
  g.addColorStop(0.6, '#f5d68f');
  g.addColorStop(1, '#5a3412');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 22, 4.5, 0, 0, Math.PI);
  ctx.lineTo(cx - 22, cy);
  ctx.ellipse(cx, cy, 22, 15, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#20140a';
  ctx.beginPath(); ctx.ellipse(cx, cy, 22, 4.5, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,170,0.9)';
  ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.ellipse(cx, cy, 22, 4.5, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}

function drawLissajous(ctx, cx, cy, ax, ay, a, b, phase, col, alpha = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  setGlow(ctx, col, 6);
  ctx.strokeStyle = col;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 0; i <= 400; i++) {
    const t = (i / 400) * TAU;
    const x = cx + ax * Math.sin(a * t + phase), y = cy + ay * Math.sin(b * t);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  noGlow(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 0.3;
  ctx.stroke();
  ctx.restore();
}

function drawSitar(ctx) {
  const sx = 40, sy = 58;              // where the neck leaves the gourd
  const ex = 148, ey = 14;             // top of the neck
  const dx = ex - sx, dy = ey - sy, len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;  // along the neck
  const nx = -uy, ny = ux;             // across the neck
  const w0 = 4.2, w1 = 3.0;            // half-width of the neck at both ends
  const gx = 27, gy = 66;              // main gourd (kaddu)
  const bx = sx - ux * 11, by = sy - uy * 11; // bridge, on the neck axis, on the gourd

  ctx.save();
  ctx.lineJoin = 'round';
  // Neck (dandi): a long, tapering wooden board.
  const neck = ctx.createLinearGradient(sx + nx * w0, sy + ny * w0, sx - nx * w0, sy - ny * w0);
  neck.addColorStop(0, '#2a1206');
  neck.addColorStop(0.5, '#86491a');
  neck.addColorStop(1, '#2a1206');
  ctx.fillStyle = neck;
  ctx.beginPath();
  ctx.moveTo(sx + nx * w0, sy + ny * w0);
  ctx.lineTo(ex + nx * w1, ey + ny * w1);
  ctx.lineTo(ex - nx * w1, ey - ny * w1);
  ctx.lineTo(sx - nx * w0, sy - ny * w0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,200,120,0.55)';
  ctx.lineWidth = 0.4;
  ctx.stroke();
  // Upper resonator (tumba) behind the top of the neck.
  const tx = ex - ux * 14 - nx * 6.5, ty = ey - uy * 14 - ny * 6.5;
  const tg = ctx.createRadialGradient(tx - 2, ty - 2, 0.5, tx, ty, 7);
  tg.addColorStop(0, '#e8a854');
  tg.addColorStop(1, '#4a220a');
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.arc(tx, ty, 6.2, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,140,0.6)';
  ctx.lineWidth = 0.4;
  ctx.stroke();
  // Tuning pegs at the head.
  ctx.strokeStyle = 'rgba(255,224,170,0.75)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let k = 0; k < 3; k++) {
    const px = ex - ux * (3 + k * 4.5), py = ey - uy * (3 + k * 4.5);
    ctx.moveTo(px + nx * w1, py + ny * w1); ctx.lineTo(px + nx * (w1 + 3.2), py + ny * (w1 + 3.2));
  }
  ctx.stroke();
  // Main gourd, drawn over the end of the neck.
  const gg = ctx.createRadialGradient(gx - 7, gy - 8, 2, gx, gy, 25);
  gg.addColorStop(0, '#f2bb62');
  gg.addColorStop(0.45, '#a8611e');
  gg.addColorStop(1, '#341606');
  ctx.fillStyle = gg;
  ctx.beginPath(); ctx.ellipse(gx, gy, 23, 19, -0.38, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,140,0.75)';
  ctx.lineWidth = 0.5;
  ctx.stroke();
  // Soundboard (tabli) inlay.
  ctx.strokeStyle = 'rgba(255,236,190,0.45)';
  ctx.lineWidth = 0.35;
  ctx.beginPath(); ctx.ellipse(gx + 1, gy - 1, 16, 12.5, -0.38, 0, TAU); ctx.stroke();
  ctx.restore();
  // A small glowing yantra on the soundboard: the instrument is the yantra.
  glowYantra(ctx, gx - 6, gy + 5, 7, '#fff0c8', 'rgba(255,190,90,0.6)', 0.45, 3);

  // Curved frets (pardas) across the neck.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,232,180,0.85)';
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const t = 0.12 + i * 0.048;
    const px = sx + dx * t, py = sy + dy * t;
    const hw = w0 + (w1 - w0) * t + 0.9;
    ctx.moveTo(px + nx * hw, py + ny * hw);
    ctx.quadraticCurveTo(px + ux * 1.6, py + uy * 1.6, px - nx * hw, py - ny * hw);
  }
  ctx.stroke();
  ctx.restore();

  // Glowing playing strings from the bridge to the head.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  setGlow(ctx, 'rgba(255,200,110,0.9)', 4);
  for (let s = -1.5; s <= 1.5; s += 1) {
    ctx.strokeStyle = `rgba(255,${(226 - Math.abs(s) * 14) | 0},150,0.92)`;
    ctx.lineWidth = 0.38;
    ctx.beginPath();
    ctx.moveTo(bx + nx * s * 1.3, by + ny * s * 1.3);
    ctx.lineTo(ex - ux * 2 + nx * s * 0.8, ey - uy * 2 + ny * s * 0.8);
    ctx.stroke();
  }
  noGlow(ctx);
  ctx.restore();
  // Bridge.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,238,200,0.95)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(bx + nx * 3.6, by + ny * 3.6); ctx.lineTo(bx - nx * 3.6, by - ny * 3.6); ctx.stroke();
  ctx.restore();
}

// The gliding meend melody of sitar and pungi: held notes joined by smooth pitch slides.
function drawMeend(ctx) {
  const notes = [[9, 31], [21, 23], [33, 26], [45, 15], [57, 19], [70, 9]];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  setGlow(ctx, 'rgba(120,210,255,0.9)', 4);
  ctx.strokeStyle = 'rgba(150,225,255,0.9)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(notes[0][0], notes[0][1]);
  for (let i = 1; i < notes.length; i++) {
    const [x0, y0] = notes[i - 1], [x1, y1] = notes[i];
    ctx.bezierCurveTo(x0 + (x1 - x0) * 0.55, y0, x0 + (x1 - x0) * 0.7, y1, x1, y1);
  }
  ctx.stroke();
  noGlow(ctx);
  for (const [x, y] of notes) glowDot(ctx, x, y, 2.6, 'rgba(230,248,255,1)', 'rgba(120,210,255,0)');
  ctx.restore();
}

// The deep sub-bass drone: a slow, heavy wave along the bottom with a soft octave above it.
function drawSubBass(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const wave = (amp, period, y0, col, lw, blur) => {
    setGlow(ctx, col, blur);
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let x = 52; x <= W - 4; x += 1) {
      const fade = Math.sin(Math.PI * (x - 52) / (W - 56));
      const y = y0 + amp * fade * Math.sin((x - 52) / period * TAU);
      if (x === 52) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  wave(4.2, 54, 82, 'rgba(255,130,80,0.85)', 1.4, 6);
  wave(2.2, 27, 82, 'rgba(190,120,255,0.55)', 0.6, 3);
  noGlow(ctx);
  ctx.restore();
}

const SOUNDS = {
  uit: (ctx, rnd) => {
    soundBg(ctx, false);
    ctx.save();
    ctx.strokeStyle = 'rgba(160,165,180,0.5)';
    ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(12, CY); ctx.lineTo(W - 12, CY); ctx.stroke();
    ctx.fillStyle = 'rgba(160,165,180,0.5)';
    for (let x = 12; x <= W - 12; x += 8) { ctx.beginPath(); ctx.arc(x, CY, 0.5, 0, TAU); ctx.fill(); }
    // Muted speaker glyph.
    ctx.strokeStyle = 'rgba(200,200,210,0.6)';
    ctx.beginPath();
    ctx.moveTo(CX - 8, CY - 18); ctx.lineTo(CX - 5, CY - 18); ctx.lineTo(CX - 1, CY - 22); ctx.lineTo(CX - 1, CY - 10); ctx.lineTo(CX - 5, CY - 14); ctx.lineTo(CX - 8, CY - 14); ctx.closePath();
    ctx.moveTo(CX + 2, CY - 19); ctx.lineTo(CX + 7, CY - 13); ctx.moveTo(CX + 7, CY - 19); ctx.lineTo(CX + 2, CY - 13);
    ctx.stroke();
    ctx.restore();
  },
  tanpura: (ctx, rnd) => {
    soundBg(ctx, true);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowDot(ctx, CX, CY, 60, 'rgba(255,170,70,0.22)', 'rgba(0,0,0,0)');
    ctx.restore();
    drawStrings(ctx, 1, 28, 12);
  },
  'sacred-bowls': (ctx, rnd) => {
    soundBg(ctx, true);
    drawBowlRipples(ctx, CX, CY + 18, 1, 8);
    drawBowl(ctx, CX, CY + 18);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowDot(ctx, CX, CY + 16, 24, 'rgba(255,200,110,0.25)', 'rgba(0,0,0,0)');
    ctx.restore();
  },
  chimera: (ctx, rnd) => {
    soundBg(ctx, false);
    // Four corner nodes and the orbit that binds them.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const corners = [[CX - 46, CY - 30], [CX + 46, CY - 30], [CX + 46, CY + 30], [CX - 46, CY + 30]];
    ctx.strokeStyle = 'rgba(120,200,255,0.2)';
    ctx.lineWidth = 0.4;
    ctx.beginPath(); tracePoly(ctx, corners.flat(), true); ctx.stroke();
    corners.forEach(([x, y], i) => glowDot(ctx, x, y, 4, i % 2 ? 'rgba(120,220,255,0.95)' : 'rgba(255,200,120,0.95)', 'rgba(0,0,0,0)'));
    ctx.restore();
    drawLissajous(ctx, CX, CY, 44, 28, 3, 4, Math.PI / 2, 'rgba(120,200,255,0.45)', 0.6);
    drawLissajous(ctx, CX, CY, 46, 30, 1, 2, 0, 'rgba(255,200,110,0.95)', 1);
  },
  // Yantra Sitar & Drone: a recognizable sitar (gourd, long fretted neck, glowing strings,
  // a small yantra on the soundboard), a gliding meend melody line above it and the deep
  // sub-bass drone wave along the bottom.
  'full-nada': (ctx, rnd) => {
    soundBg(ctx, true);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    starField(ctx, rnd, 18, '255,236,200', 0.3, 0.35);
    glowDot(ctx, 34, 62, 40, 'rgba(255,160,70,0.18)', 'rgba(0,0,0,0)');
    ctx.restore();
    drawSubBass(ctx);
    drawSitar(ctx);
    drawMeend(ctx);
  },
  mic: (ctx, rnd) => {
    soundBg(ctx, false);
    // Voice waveform on the left, flowing into a Chladni plate on the right.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    setGlow(ctx, 'rgba(80,220,255,0.9)', 4);
    ctx.strokeStyle = 'rgba(120,230,255,0.95)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let x = 8; x <= 82; x += 0.8) {
      const env = Math.pow(Math.sin(Math.PI * (x - 8) / 74), 0.7) * (0.5 + 0.5 * Math.sin(x * 0.21));
      const y = CY + env * 16 * Math.sin(x * 1.3) * (0.6 + 0.4 * Math.sin(x * 0.37));
      if (x === 8) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    noGlow(ctx);
    ctx.restore();
    // Microphone glyph.
    ctx.save();
    ctx.strokeStyle = 'rgba(200,230,255,0.8)';
    ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.ellipse(14, 14, 2.6, 4.2, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(14, 15, 4.6, 0.1 * Math.PI, 0.9 * Math.PI); ctx.moveTo(14, 19.6); ctx.lineTo(14, 22); ctx.stroke();
    ctx.restore();
    const px = 92, py = 10, ps = 60;
    const n = 3, m = 5;
    paintPixels(ctx, px, py, ps + 8, ps + 12, (u, v, o) => {
      const x = (u - px) / ps, y = (v - py - 6) / ps;
      const dx = x - 0.5, dy = y - 0.5;
      if (dx * dx + dy * dy > 0.25) { o[3] = 0; return; }
      const c = Math.cos(n * Math.PI * x) * Math.cos(m * Math.PI * y) - Math.cos(m * Math.PI * x) * Math.cos(n * Math.PI * y);
      const node = Math.exp(-Math.abs(c) * 9);
      const rim = smooth(0.25, 0.22, dx * dx + dy * dy);
      o[0] = 0.06 + node * 1.0; o[1] = 0.05 + node * 0.80; o[2] = 0.08 + node * 0.45;
      o[3] = rim;
    });
    ctx.save();
    ctx.strokeStyle = 'rgba(255,214,140,0.6)';
    ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.arc(px + ps / 2, py + 6 + ps / 2, ps / 2, 0, TAU); ctx.stroke();
    // A dotted transition arrow.
    ctx.setLineDash([1, 1.6]);
    ctx.strokeStyle = 'rgba(180,220,255,0.6)';
    ctx.beginPath(); ctx.moveTo(80, CY); ctx.lineTo(90, CY); ctx.stroke();
    ctx.restore();
  },
  // Dhyanalinga: the dark ellipsoid in stillness, its seven copper rings resonating outward
  // as calm wavelets, inside slow concentric sound rings.
  dhyanalinga: (ctx, rnd) => {
    radialBg(ctx, '#15100c', '#020203', CX, CY, 100);
    const cy = CY + 1, rx = 11, ry = 27;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= 9; i++) {
      const r = 16 + i * 8.5;
      ctx.strokeStyle = `rgba(216,140,74,${0.42 * (1 - i / 10)})`;
      ctx.lineWidth = 0.55;
      ctx.beginPath(); ctx.ellipse(CX, cy, r * 1.25, r * 0.62, 0, 0, TAU); ctx.stroke();
    }
    ctx.lineCap = 'round';
    for (const { t, y } of dhyanaRingLevels(cy, ry)) {
      const w = rx * Math.sqrt(1 - t * t) + 3;
      for (const side of [-1, 1]) {
        const g = ctx.createLinearGradient(CX + side * w, 0, CX + side * 76, 0);
        g.addColorStop(0, 'rgba(255,210,150,0.85)');
        g.addColorStop(0.5, 'rgba(216,140,74,0.4)');
        g.addColorStop(1, 'rgba(216,140,74,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        for (let dx = 0; dx <= 76 - w; dx += 0.8) {
          const x = CX + side * (w + dx);
          const yy = y + 1.3 * Math.sin(dx * 0.42 + t * 3) * Math.exp(-dx / 34);
          if (dx === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
    }
    glowDot(ctx, CX, cy, 40, 'rgba(244,199,120,0.12)', 'rgba(0,0,0,0)');
    ctx.restore();
    drawDhyanalinga(ctx, CX, cy, rx, ry, { ringGlow: 1.4 });
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const { t, y } of dhyanaRingLevels(cy, ry)) {
      const w = rx * Math.sqrt(1 - t * t);
      glowDot(ctx, CX, y + w * 0.2, 2.4, 'rgba(255,226,170,0.95)', 'rgba(244,199,120,0)');
    }
    ctx.restore();
  },
  // Bhairavi Stuti: the three-eyed Devi in her fire, a mala of 33 golden beads for the 33 names,
  // rhythmic vocal formant waves on both sides and two temple bells.
  'bhairavi-stuti': (ctx, rnd) => {
    radialBg(ctx, '#270609', '#050102', CX, CY, 100);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const formants = [
      [1.0, 0.55, 'rgba(255,200,90,0.95)', 0.8],
      [0.6, 1.1, 'rgba(255,130,60,0.7)', 0.55],
      [0.35, 1.9, 'rgba(230,38,60,0.65)', 0.45],
    ];
    for (const side of [-1, 1]) {
      for (const [amp, freq, col, lw] of formants) {
        setGlow(ctx, col, 3);
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (let d = 0; d <= 54; d += 0.5) {
          const x = CX + side * (24 + d);
          const syll = Math.pow(Math.abs(Math.sin(d * 0.2)), 2.4);
          const fade = Math.sin(Math.PI * Math.min(1, d / 54)) * 0.6 + 0.4 * (1 - d / 54);
          const y = CY + 4 + 9 * amp * syll * fade * Math.sin(d * freq * 2.2);
          if (d === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    noGlow(ctx);
    // The mala: 33 beads arching over the Devi, one for each sacred name.
    for (let i = 0; i < 33; i++) {
      const a = Math.PI * (1.12 + (i / 32) * 0.76);
      const x = CX + Math.cos(a) * 46, y = CY + 14 + Math.sin(a) * 40;
      glowDot(ctx, x, y, 1.5, i % 11 === 0 ? 'rgba(255,90,90,0.95)' : 'rgba(255,214,130,0.95)', 'rgba(255,170,60,0)');
    }
    ctx.restore();
    // Two hanging brass temple bells (ghanta).
    const bell = (x, y) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,214,150,0.55)';
      ctx.lineWidth = 0.35;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, y - 4.5); ctx.stroke();
      const g = ctx.createLinearGradient(x - 4, 0, x + 4, 0);
      g.addColorStop(0, '#5a3a12'); g.addColorStop(0.45, '#f4c86a'); g.addColorStop(1, '#5a3a12');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - 1.2, y - 4.6);
      ctx.quadraticCurveTo(x - 2.6, y - 3.6, x - 2.8, y);
      ctx.quadraticCurveTo(x - 3.2, y + 1.8, x - 4.2, y + 2.4);
      ctx.lineTo(x + 4.2, y + 2.4);
      ctx.quadraticCurveTo(x + 3.2, y + 1.8, x + 2.8, y);
      ctx.quadraticCurveTo(x + 2.6, y - 3.6, x + 1.2, y - 4.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f4c86a';
      ctx.beginPath(); ctx.arc(x, y + 3.4, 0.9, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 3; i++) {
        ctx.strokeStyle = `rgba(255,214,130,${0.5 - i * 0.13})`;
        ctx.lineWidth = 0.4;
        ctx.beginPath(); ctx.arc(x, y + 1, 4 + i * 2.6, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      }
      ctx.restore();
    };
    bell(14, 18);
    bell(W - 14, 18);
    drawBhairavi(ctx, CX, CY + 4, 22, { eyeGlow: 1.3 });
  },
};

// ===========================================================================
// 11. LIGHT FORGE FX RECIPES
// ===========================================================================

const RECIPES = {
  fosfor: (ctx, rnd) => {
    fillBg(ctx, '#020304');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // A spiral light stroke: blue-white flash at the head, P7 green-yellow afterglow behind.
    const pts = [];
    for (let t = 0; t <= 1; t += 0.004) {
      const a = t * TAU * 1.6;
      const r = 8 + t * 34;
      pts.push([CX + Math.cos(a) * r * 1.4, CY + Math.sin(a) * r * 0.95, t]);
    }
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1, t] = pts[i];
      const head = Math.pow(t, 14);
      const r = mix(150, 160, t) * (1 - head) + 190 * head;
      const g = mix(200, 255, t) * (1 - head) + 220 * head;
      const b = mix(40, 70, t) * (1 - head) + 255 * head;
      ctx.strokeStyle = `rgba(${r | 0},${g | 0},${b | 0},${0.12 + 0.88 * Math.pow(t, 1.6)})`;
      ctx.lineWidth = 0.6 + 1.6 * t;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    const [hx, hy] = pts[pts.length - 1];
    glowDot(ctx, hx, hy, 10, 'rgba(200,225,255,1)', 'rgba(90,140,255,0)');
    for (let i = 0; i < 30; i++) {
      const p = pts[(rnd() * pts.length) | 0];
      glowDot(ctx, p[0] + (rnd() - 0.5) * 4, p[1] + (rnd() - 0.5) * 4, 0.8, 'rgba(190,255,90,0.8)', 'rgba(0,0,0,0)');
    }
    ctx.restore();
  },
  lens: (ctx, rnd) => {
    fillBg(ctx, '#03030a');
    ctx.save();
    // A background star grid bent around the central mass.
    const bend = (x, y) => {
      const dx = x - CX, dy = y - CY, d2 = dx * dx + dy * dy + 1;
      const k = 320 / d2;
      return [x + dx * k, y + dy * k];
    };
    ctx.strokeStyle = 'rgba(140,170,255,0.35)';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    for (let gx = -10; gx <= W + 10; gx += 10) {
      for (let y = -4; y <= H + 4; y += 2) { const [x1, y1] = bend(gx, y); if (y === -4) ctx.moveTo(x1, y1); else ctx.lineTo(x1, y1); }
    }
    for (let gy = -6; gy <= H + 6; gy += 10) {
      for (let x = -4; x <= W + 4; x += 2) { const [x1, y1] = bend(x, gy); if (x === -4) ctx.moveTo(x1, y1); else ctx.lineTo(x1, y1); }
    }
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    // The Einstein ring.
    const ring = ctx.createRadialGradient(CX, CY, 12, CX, CY, 24);
    ring.addColorStop(0, 'rgba(255,200,140,0)');
    ring.addColorStop(0.5, 'rgba(255,220,170,0.95)');
    ring.addColorStop(1, 'rgba(255,140,80,0)');
    ctx.fillStyle = ring;
    ctx.beginPath(); ctx.arc(CX, CY, 24, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(CX, CY, 11, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(140,180,255,0.7)';
    ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.arc(CX, CY, 11, 0, TAU); ctx.stroke();
    ctx.restore();
  },
  prisma: (ctx, rnd) => {
    radialBg(ctx, '#0b0814', '#020204', CX, CY, 100);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // A soap bubble with thin-film interference.
    const col = [0, 0, 0];
    paintPixels(ctx, 92, 10, 60, 60, (u, v, o) => {
      const dx = (u - 122) / 28, dy = (v - 40) / 28;
      const r2 = dx * dx + dy * dy;
      if (r2 > 1) { o[3] = 0; return; }
      const z = Math.sqrt(1 - r2);
      iridescent(0.2 + (1 - z) * 1.6 + fbm(u * 0.05, v * 0.05, 2) * 0.4, col);
      const a = 0.18 + Math.pow(1 - z, 2) * 0.8;
      o[0] = col[0]; o[1] = col[1]; o[2] = col[2]; o[3] = a;
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 1;
    setGlow(ctx, 'rgba(255,255,255,0.9)', 4);
    ctx.beginPath(); ctx.moveTo(0, 62); ctx.lineTo(44, 50); ctx.stroke();
    noGlow(ctx);
    const spec = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#32ade6', '#5856d6'];
    spec.forEach((c, i) => {
      ctx.strokeStyle = hexA(c, 0.8);
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(54, 52); ctx.lineTo(98, 66 + i * 4.4); ctx.stroke();
    });
    ctx.restore();
    ctx.save();
    ctx.fillStyle = 'rgba(200,220,255,0.14)';
    ctx.strokeStyle = 'rgba(240,248,255,0.9)';
    ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(48, 34); ctx.lineTo(62, 62); ctx.lineTo(34, 62); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  },
  cymatica: (ctx) => {
    radialBg(ctx, '#15110a', '#030202', CX, CY, 100);
    const ps = 84, px = CX - ps / 2, py = CY - ps / 2;
    paintPixels(ctx, px, py, ps, ps, (u, v, o) => {
      const x = (u - px) / ps, y = (v - py) / ps;
      const dx = x - 0.5, dy = y - 0.5;
      const r2 = dx * dx + dy * dy;
      if (r2 > 0.25) { o[3] = 0; return; }
      const n = 4, m = 7;
      const c = Math.cos(n * Math.PI * x) * Math.cos(m * Math.PI * y) - Math.cos(m * Math.PI * x) * Math.cos(n * Math.PI * y);
      const node = Math.exp(-Math.abs(c) * 7);
      o[0] = 0.05 + node * 0.98; o[1] = 0.04 + node * 0.84; o[2] = 0.03 + node * 0.55;
      o[3] = smooth(0.25, 0.235, r2);
    });
    ctx.save();
    ctx.strokeStyle = 'rgba(255,214,140,0.7)';
    ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.arc(CX, CY, ps / 2, 0, TAU); ctx.stroke();
    ctx.restore();
  },
  spiegel: (ctx, rnd) => {
    radialBg(ctx, '#0d0c22', '#020206', CX, CY, 100);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // A sixfold kaleidoscope of a small motif, then its image under circle inversion.
    const motif = (s) => {
      ctx.beginPath();
      ctx.moveTo(6 * s, 0); ctx.quadraticCurveTo(14 * s, -6 * s, 22 * s, 0); ctx.quadraticCurveTo(14 * s, 4 * s, 6 * s, 0);
      ctx.moveTo(26 * s, -3 * s); ctx.lineTo(34 * s, 0); ctx.lineTo(26 * s, 3 * s);
      ctx.stroke();
    };
    for (let k = 0; k < 12; k++) {
      ctx.save();
      ctx.translate(CX, CY);
      ctx.rotate((k / 6) * Math.PI);
      if (k % 2) ctx.scale(1, -1);
      ctx.strokeStyle = 'rgba(220,220,255,0.85)';
      ctx.lineWidth = 0.6;
      motif(1);
      ctx.strokeStyle = 'rgba(170,140,255,0.7)';
      ctx.lineWidth = 0.4;
      motif(0.42);
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(200,200,255,0.8)';
    ctx.lineWidth = 0.7;
    setGlow(ctx, 'rgba(160,140,255,0.8)', 4);
    ctx.beginPath(); ctx.arc(CX, CY, 24, 0, TAU); ctx.stroke();
    noGlow(ctx);
    ctx.restore();
  },
  echo: (ctx, rnd) => {
    radialBg(ctx, '#0b1022', '#020206', CX, CY, 100);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Golden-ratio echoes, each turned a little further (the 720 degree spinor twist).
    const phi = 0.618;
    for (let e = 0; e < 4; e++) {
      const s = Math.pow(phi, e);
      const geo = rotateGeometry(yantraGeometry(CX, CY, 40 * s), e * 0.5);
      ctx.strokeStyle = e % 2 ? `rgba(255,140,110,${0.85 - e * 0.15})` : `rgba(140,184,255,${0.9 - e * 0.15})`;
      ctx.lineWidth = 0.8 - e * 0.12;
      setGlow(ctx, ctx.strokeStyle, 4);
      strokeLines(ctx, geo.lines);
    }
    noGlow(ctx);
    ctx.restore();
  },
  vloeibaar: (ctx) => {
    paintPixels(ctx, 0, 0, W, H, (u, v, o) => {
      // Caustic net: bright ridges where the warped Voronoi edges meet.
      const wx = u + (fbm(u * 0.04, v * 0.04, 2) - 0.5) * 12;
      const wy = v + (fbm(u * 0.04 + 7, v * 0.04, 2) - 0.5) * 12;
      const vr = voronoi(wx / 14, wy / 14, 0.9);
      const edge = Math.exp(-(vr.d2 - vr.d1) * 14);
      const deep = [0.02, 0.18, 0.20];
      o[0] = deep[0] + edge * 1.05;
      o[1] = deep[1] + edge * 0.78;
      o[2] = deep[2] + edge * 0.30;
    });
    glowYantra(ctx, CX, CY, 18, '#fff4d0', 'rgba(255,200,90,0.6)', 0.6, 3);
  },
  sterrentuin: lsSterrentuin,
  hexapool: lsHexapool,
  'chroma-sfeer': lsChroma,
  // Sparkling Flowers is an overlay for ANY form: the classic golden yantra stays visible,
  // and the blossoms, starlight rain and dew sparkles grow over it. This keeps it clearly
  // different from the Starlight Garden horizon and the Starlight Flora line style.
  flora: (ctx, rnd) => {
    lsNalicht(ctx, rnd);
    starlightRain(ctx, rnd, 44, H * 0.55);
    nightFlora(ctx, rnd, H, 12, 1.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) {
      const x = 8 + rnd() * (W - 16), y = 6 + rnd() * H * 0.6;
      sparkle(ctx, x, y, 1.6 + rnd() * 2.4, 'rgba(255,250,228,0.95)', 0.35);
      glowDot(ctx, x, y, 3.2, 'rgba(255,236,190,0.35)', 'rgba(255,200,120,0)');
    }
    ctx.restore();
  },
  pantheon: horPantheon,
  'hex-prism': (ctx, rnd) => drawHexeosisPreview(ctx, rnd, 0),
  // Dhyanalinga presence over any form: the golden yantra merged with a translucent black granite
  // Dhyanalinga, its seven copper rings, the coiled Avudaiyar and a terracotta brick dome halo.
  'dhyana-presence': (ctx, rnd) => {
    radialBg(ctx, '#1d0e08', '#030202', CX, CY + 6, 100);
    brickDomeHalo(ctx, CX, CY + 44, 46, 8, 1);
    for (const x of [14, 34, W - 34, W - 14]) ventGlow(ctx, x, H - 6, 5, 6, 0.8);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    starField(ctx, rnd, 10, '255,226,190', 0.25, 0.3);
    ctx.restore();
    glowYantra(ctx, CX, CY - 2, 36, '#fff0c8', 'rgba(244,199,120,0.6)', 0.8, 5);
    drawDhyanalingaShrine(ctx, CX, CY - 6, 11, 25, { alpha: 0.8, ringGlow: 1.2 });
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowDot(ctx, CX, CY - 2, 5, 'rgba(255,240,200,0.9)', 'rgba(244,199,120,0)');
    ctx.restore();
  },
  // Linga Bhairavi presence over any form: the golden yantra infused with the obsidian flame-tip
  // Devi, her three radiant eyes, kumkum bindu and golden nath, in a constellation of brass lamps.
  'bhairavi-presence': (ctx, rnd) => {
    radialBg(ctx, '#290709', '#040101', CX, CY, 100);
    for (const [x0, x1] of [[6, 42], [W - 42, W - 6]]) {
      for (let row = 0; row < 4; row++) {
        const y = 22 + row * 20;
        for (let x = x0 + (row % 2) * 5; x <= x1; x += 11) drawDeepam(ctx, x, y, 1.7, 0.8 + rnd() * 0.35);
      }
    }
    glowYantra(ctx, CX, CY, 36, '#fff0c8', 'rgba(255,184,61,0.6)', 0.8, 5);
    drawBhairavi(ctx, CX, CY + 6, 24, { alpha: 0.95, eyeGlow: 1.4 });
  },
  // Stillness & Fire (world card only): Dhyanalinga and Linga Bhairavi side by side in one yantra.
  'linga-sangam': (ctx, rnd) => {
    linearBg(ctx, [[0, '#1d0e08'], [0.5, '#120607'], [1, '#290709']], 0, 0, W, 0);
    brickDomeHalo(ctx, CX - 30, CY + 38, 32, 6, 0.8);
    for (let row = 0; row < 3; row++) {
      for (let x = W - 30 + (row % 2) * 5; x <= W - 6; x += 10) drawDeepam(ctx, x, 26 + row * 22, 1.5, 0.9);
    }
    glowYantra(ctx, CX, CY, 38, '#fff0c8', 'rgba(244,199,120,0.55)', 0.75, 5);
    drawDhyanalingaShrine(ctx, CX - 28, CY - 5, 8, 19, { alpha: 0.9 });
    drawBhairavi(ctx, CX + 28, CY + 6, 18, { aura: 0.8 });
  },
  'cobalt-trance': lsCobaltTrance,
  'biolum-cathedral': lsCathedralGlass,
  default: (ctx, rnd) => {
    radialBg(ctx, '#0a1a22', '#020406', CX, CY, 100);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    starField(ctx, rnd, 24, '200,240,255', 0.4, 0.35);
    ctx.restore();
    glowYantra(ctx, CX, CY, 30, '#e8fdff', 'rgba(122,240,255,0.6)', 0.8, 6);
  },
};

// ===========================================================================
// 12. REGISTRY & PUBLIC API
// ===========================================================================

export const PREVIEW_RENDERERS = {
  lineStyle: LINE_STYLES,
  fluidMode: FLUID_MODES,
  metalMode: METAL_MODES,
  metalTex: METAL_TEX,
  horizon: HORIZONS,
  perif: PERIFS,
  cam: CAMS,
  sound: SOUNDS,
  fxRecipe: RECIPES,
};

function resolveRenderer(group, id) {
  const g = normGroup(group);
  const table = PREVIEW_RENDERERS[g];
  if (!table) return null;
  let key = id;
  if (g === 'fxRecipe' && !table[key]) key = RECIPE_ALIASES[id] || 'default';
  return table[key] || null;
}

export function hasPreview(group, id) {
  const g = normGroup(group);
  const table = PREVIEW_RENDERERS[g];
  if (!table) return false;
  if (table[id]) return true;
  return g === 'fxRecipe' && !!RECIPE_ALIASES[id];
}

function fallbackArt(ctx, rnd) {
  radialBg(ctx, '#101018', '#030304', CX, CY, 96);
  glowYantra(ctx, CX, CY, 26, 'rgba(255,240,210,0.7)', 'rgba(200,170,120,0.35)', 0.7, 3);
}

// Paint into a 160 x 92 logical box. Any other w and h are letterboxed with a
// uniform scale so circles stay round.
export function drawPreview(ctx, group, id, w = W, h = H) {
  if (!ctx) return false;
  const fn = resolveRenderer(group, id);
  const rnd = mulberry32(hashStr(`${normGroup(group)}|${id}`));
  const s = Math.min(w / W, h / H);
  const ox = (w - W * s) / 2, oy = (h - H * s) / 2;
  ctx.save();
  if (ox > 0.01 || oy > 0.01) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.translate(ox, oy);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  try {
    (fn || fallbackArt)(ctx, rnd);
  } catch (err) {
    // A broken preview must never break the menu.
    ctx.restore();
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    fallbackArt(ctx, rnd);
    if (typeof console !== 'undefined') console.warn('[visual-previews]', group, id, err);
  }
  ctx.restore();
  return !!fn;
}

export function drawRecipePreview(ctx, w = W, h = H, id = 'default') {
  return drawPreview(ctx, 'fxRecipe', id, w, h);
}

function defaultScale() {
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  return clamp(Math.min(dpr, 1.5), 1, 1.5);
}

export function renderPreviewToCanvas(canvas, group, id, { scale = defaultScale(), keepSize = false } = {}) {
  if (!canvas || !canvas.getContext) return false;
  if (!keepSize) {
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  return drawPreview(ctx, group, id, canvas.width, canvas.height);
}

const urlCache = new Map();

export function getPreviewDataUrl(group, id, { scale = defaultScale(), type = 'image/webp', quality = 0.9 } = {}) {
  const key = `${normGroup(group)}|${id}|${scale}|${type}`;
  const hit = urlCache.get(key);
  if (hit) return hit;
  const c = makeCanvas(Math.round(W * scale), Math.round(H * scale));
  if (!c || !c.toDataURL) return '';
  renderPreviewToCanvas(c, group, id, { scale, keepSize: true });
  let url = '';
  try {
    url = c.toDataURL(type, quality);
    // Browsers without WebP encoding silently return PNG, which is fine.
  } catch (_) {
    url = c.toDataURL();
  }
  urlCache.set(key, url);
  return url;
}

export function clearPreviewCache() {
  urlCache.clear();
  scratchPool.clear();
}

function applyThumb(el, scale, force) {
  const group = el.getAttribute('data-preview-group');
  const id = el.getAttribute('data-preview-id');
  if (!group || !id) return false;
  const key = `${group}|${id}|${scale}`;
  if (!force && el.getAttribute('data-preview-applied') === key) return false;
  const mode = el.getAttribute('data-preview-mode');
  const meta = getPreviewMeta(group, id);
  const tag = el.tagName;
  if (tag === 'CANVAS') {
    renderPreviewToCanvas(el, group, id, { scale });
    if (meta && !el.getAttribute('aria-label')) el.setAttribute('aria-label', meta.label);
  } else if (tag === 'IMG') {
    el.src = getPreviewDataUrl(group, id, { scale });
    if (!el.hasAttribute('alt')) el.alt = meta ? `${meta.label} preview` : '';
    el.decoding = 'async';
  } else if (mode === 'bg') {
    el.style.backgroundImage = `url("${getPreviewDataUrl(group, id, { scale })}")`;
    if (!el.style.backgroundSize) el.style.backgroundSize = 'cover';
    if (!el.style.backgroundPosition) el.style.backgroundPosition = 'center';
  } else {
    let img = null;
    for (const child of el.children) {
      if (child.classList && child.classList.contains('vp-thumb')) { img = child; break; }
    }
    if (!img) {
      img = el.ownerDocument.createElement('img');
      img.className = 'vp-thumb';
      img.width = W;
      img.height = H;
      img.alt = '';
      img.setAttribute('aria-hidden', 'true');
      img.draggable = false;
      img.decoding = 'async';
      el.insertBefore(img, el.firstChild);
    }
    img.src = getPreviewDataUrl(group, id, { scale });
  }
  el.setAttribute('data-preview-applied', key);
  if (el.classList) el.classList.add('has-preview');
  return true;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const schedule = (fn) => setTimeout(fn, 0);

// Fill every [data-preview-group][data-preview-id] element under rootEl.
// Work is chunked into small time slices so opening a menu never stutters.
// With { lazy: true } thumbnails are painted only when they scroll into view.
// Resolves with the number of thumbnails painted (lazy: the number scheduled).
export function populatePreviewThumbs(rootEl = (typeof document !== 'undefined' ? document : null), opts = {}) {
  const { scale = defaultScale(), force = false, sync = false, budgetMs = 8, lazy = false } = opts;
  if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return Promise.resolve(0);
  const els = [];
  if (rootEl.matches && rootEl.matches('[data-preview-group][data-preview-id]')) els.push(rootEl);
  els.push(...rootEl.querySelectorAll('[data-preview-group][data-preview-id]'));
  if (!els.length) return Promise.resolve(0);

  if (lazy && typeof IntersectionObserver === 'function') {
    // Frame-budgeted queue so intersecting cards paint smoothly without main-thread spikes
    const queue = [];
    let draining = false;
    const drain = () => {
      draining = false;
      const t0 = now();
      let count = 0;
      while (queue.length > 0 && (count < 4 || now() - t0 < Math.min(budgetMs, 7))) {
        const target = queue.shift();
        try { applyThumb(target, scale, force); } catch (err) {
          if (typeof console !== 'undefined') console.warn('[visual-previews]', err);
        }
        count++;
      }
      if (queue.length > 0) {
        draining = true;
        if (typeof requestIdleCallback === 'function') {
          requestIdleCallback(drain, { timeout: 60 });
        } else {
          schedule(drain);
        }
      }
    };
    const io = new IntersectionObserver((entries) => {
      let added = false;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        queue.push(e.target);
        added = true;
      }
      if (added && !draining) {
        draining = true;
        if (typeof requestIdleCallback === 'function') {
          requestIdleCallback(drain, { timeout: 45 });
        } else {
          schedule(drain);
        }
      }
    }, { rootMargin: '140px' });
    els.forEach(el => io.observe(el));
    return Promise.resolve(els.length);
  }

  if (sync) {
    let n = 0;
    for (const el of els) if (applyThumb(el, scale, force)) n++;
    return Promise.resolve(n);
  }

  return new Promise((resolve) => {
    let i = 0, n = 0;
    const step = () => {
      const t0 = now();
      let batch = 0;
      while (i < els.length && (batch < 10 || now() - t0 < budgetMs)) {
        try { if (applyThumb(els[i], scale, force)) n++; } catch (err) {
          if (typeof console !== 'undefined') console.warn('[visual-previews]', err);
        }
        i++;
        batch++;
      }
      if (i < els.length) schedule(step); else resolve(n);
    };
    step();
  });
}
