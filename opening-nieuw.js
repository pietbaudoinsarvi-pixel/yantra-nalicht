// Yantra Nalicht · 3D Temples, ∞D Spaces, Vedantic Deities, Sefirot & Light Forge Engine
// Universal 4-layer architecture:
// - Layer 0 (Core):       Etz Chaim Sefirot (10 Sefirot + Da'at, 22 Paths, Lightning) or Bindu. Works in EVERY category.
// - Layer 1 (Main form):  all worlds (Source, Temples, ∞D Spaces, Deities, Tibet, Flowers, Ironwork, Light Forge) + free form mixer & 24×24 yantras
// - Layer 2 (Periphery):  legendary rings (I Ching Q6, Sri Yantra, Girih, Indra's Net, All 4) & 3D temple plans on their own channel
// - Layer 3 (Horizon):    Tibetan thangkas, Light Becomes Paint, Nakshatra (27 lunar mansions) & Temple Horizon. Works in EVERY category.

import { YANTRAS, maakBuffer, bouwYantra, bouwSynapsen, morphYantras } from './yantras-kern.js';
import { CATEGORIEEN, VERSIES, PALETTEN, KOSMOS_PAREN, kiesKosmosPaar, vindVersie } from './versies.js';
import { SEFIROT, BLIKSEM_VOLGORDE, vindSefira, bouwSefiraBoom } from './sefirot-data.js';
import { bouwITjingQ6, bouwSriYantra, bouwGirihKoepel, bouwIndrasNet } from './legendarisch.js';
import { FLUID_PRESETS } from './fluid-sim.js';
import { startAmbientBridge } from './ambient-bridge.js';
import {
  MATH_DEFAULTS, CAM_DEFAULTS, CAM_PRESETS,
  BEWEGINGSWETTEN, pasBewegingswetToe,
  SLOT_A, SLOT_B, SLOT_DUO, SLOT_TREE, SLOT_PERIF, SLOT_MIX_B, SLOT_MIX_OUT,
  laadRustWasmEngine,
} from './wasm-bridge.js';
import {
  CLAUDE_MODELS, PROMPT_VOORBEELDEN, parseHexRgb,
  buildCustomPalette, checkServerApiStatus, callClaudePrompt, summarizePatchChips,
} from './prompt-schema.js';
import { createNadaAudio, NADA_PRESETS, NADA_RAGAS } from './nada-audio.js';
import {
  LINE_STYLE_META, FLUID_MODE_META, METAL_MODE_META, METAL_TEX_META,
  HORIZON_META, PERIF_META, SOUND_META,
} from './preview-meta.js';
import { createSandhiField } from './sandhi-field.js';
import { observeFormThumb, clearFormThumbObserver } from './form-thumbs.js';
import {
  maakLingaBuf, clearLingaBuf,
  bouwDhyanalinga3D, bouwLingaBhairavi3D,
  bouwAvudaiyarPerif3D, bouwBhairaviYantraPerif3D,
} from './linga-geometrie.js';
import { resolveStutiForContext, getStutiCycleEntry, STUTI_CYCLE_LENGTH } from './bhairavi-stuti.js';
import { initShrineAuras } from './shrine-aura.js';
import {
  encodeCreationCode,
  decodeCreationCode,
  buildShareUrl,
  captureCreationThumb,
  loadSavedCreations,
  addSavedCreation,
  renameSavedCreation,
  updateSavedCreationShareCode,
  deleteSavedCreation,
  makeCreationId,
  copyTextToClipboard,
} from './creations-store.js';

const params = new URLSearchParams(location.search);
const ambientBridge = startAmbientBridge(params);
const isStudio = params.get('studio') === '1' || window.parent === window;
const reduced = params.get('beweging') === 'uit' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const skipStorage = params.get('opslag') === 'uit';

const PREF_KEY = 'identity:opening-versie';
const HOLO_KEY = 'identity:opening-hologram';
const ROT_KEY = 'identity:opening-rotatie';
const KOSMOS_ROT_KEY = 'identity:opening-kosmos-rot';

// Same-origin host-bridge voor Identity web/opening.js en Tauri
if (!window.__TAURI_INTERNALS__) {
  if (params.get('start') === '1' || isStudio || window.parent === window) {
    window.__identityOpeningStart = true;
  }
  window.__TAURI_INTERNALS__ = {
    invoke: async function (naam, payload) {
      if (!window.parent || window.parent === window) return;
      const type = {
        opening_beeld: 'identity-opening-beeld',
        opening_klaar: 'identity-opening-klaar',
        opening_fout: 'identity-opening-fout',
        opening_studio: 'identity-opening-studio',
      }[naam];
      if (!type) return;
      const doel = location.origin && location.origin !== 'null' ? location.origin : '*';
      window.parent.postMessage({ type, payload }, doel);
    },
  };
}

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
const easeOutCubic = v => 1 - Math.pow(1 - clamp(v), 3);
const easeInOutCubic = v => v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;

// =========================================================================
// STATE: Lagen (v2 recept+override), Camera 3D, Wiskunde, Menger & Smidse FX
// =========================================================================
const HOLO_DEFAULTS = {
  schemaVersion: 2,
  kern: 'preset',          // 'preset' | 'uit' | 'bindu' | sefira-id
  bliksem: false,
  periferie: 'preset',     // 'preset' | 'uit' | 'itjing' | 'sriyantra' | 'girih' | 'indrasnet' | 'alle4' | 'vastu-ring' | 'hoysala-ster'
  horizon: 'preset',       // 'preset' | 'uit' | 'naraka' | 'vajra' | 'schilderij' | 'nakshatra' | 'tempelhorizon'
  wSefirot: null,          // null = volg recept van wereld
  wYantra: null,
  wPerif: null,
  wHorizon: null,
  parallax: 0.65,
  tempo: 1.0,
  layerSpread: 0.0,        // 0 = unified center; 1 = panoramic gallery separation (ultrawide-friendly)
  ultrawideTrio: 'auto',   // 'auto' (3 simultaneous 3D geometries on ultrawide >=1.85) | 'on' | 'off'
  autoBalance: true,       // Automatically prevents overlapping layers/effects from turning into visual clutter
  toonLogo: false,         // In Studio standaard schoon op de geometrie; voor klassieke opening aan via versie/URL
};

const FX_DEFAULTS = {
  nalicht: 0,
  fosforP7: false,
  zwaarte: 0,
  dispersie: 0,
  iridescentie: 0,
  caustics: 0,
  klank: 0,
  toon: 5,
  inversie: 0,
  caleidoscoop: 0,
  torsie: 0,
  vortex: 0,
  echos: 0,
  echoSchaal: 0.618,
  gloed: 0.58,
  sterrenbloem: 0,         // Sparkling Flowers & Starlight Rain overlay (0..1), works on every world and style
  pantheon: 0,             // Living 56-Deity Tibetan & Hindu Sacred Pantheon overlay (0..1), works on every world
  hexTunnelAmt: 0,         // Neon × Hexeosis standalone kinetic op-art tunnel layer (0..1.15), works on every world
  hexTunnelKind: 0,        // 0=Hex Prism, 1=Spiral Shards, 2=Op-Art Quad, 3=Dot Cathedral, 4=Tri-Fold, 5=Iso Diamond
  dhyanaAmt: 0,            // Dhyanalinga pronunciation (0..1): black granite ellipsoid, 7 copper rings, terracotta stillness
  bhairaviAmt: 0,          // Linga Bhairavi pronunciation (0..1): flame-tip three-eyed Devi, trikona, crimson fire
  kwaliteit: 'helder',
};

// Sparkling Flowers defaults per world: lush in the Starlight Flora Garden, gentle across the Flowers category
const FLORA_SHOWCASE = 0.85;
const FLORA_FLOWERS = 0.48;

const METAL_PRESETS = {
  uit:      { tex: 'geborsteld', amt: 0.0,  rough: 0.28, contrast: 1.25, speed: 0.55, span: 0.75, geomLink: 0.85, scale: 1.0, phase: 0 },
  smederij: { tex: 'geborsteld', amt: 0.78, rough: 0.34, contrast: 1.38, speed: 0.45, span: 0.52, geomLink: 0.88, scale: 1.1, phase: 32 },
  bismut:   { tex: 'oxide',      amt: 0.86, rough: 0.20, contrast: 1.45, speed: 0.72, span: 1.00, geomLink: 0.94, scale: 1.2, phase: 110 },
  chroom:   { tex: 'kwik',       amt: 0.84, rough: 0.11, contrast: 1.55, speed: 0.60, span: 0.68, geomLink: 0.92, scale: 0.9, phase: 205 },
  damast:   { tex: 'damast',     amt: 0.82, rough: 0.30, contrast: 1.42, speed: 0.42, span: 0.58, geomLink: 0.86, scale: 1.35, phase: 48 },
  titanium: { tex: 'gehamerd',   amt: 0.84, rough: 0.24, contrast: 1.35, speed: 0.65, span: 0.88, geomLink: 0.90, scale: 1.15, phase: 245 },
  'chroma-sfeer': { tex: 'kwik', amt: 0.92, rough: 0.14, contrast: 1.55, speed: 0.52, span: 0.95, geomLink: 0.92, scale: 1.05, phase: 0 },
  dhyanalinga:    { tex: 'geborsteld', amt: 0.84, rough: 0.22, contrast: 1.48, speed: 0.28, span: 0.48, geomLink: 0.90, scale: 1.05, phase: 24 },
  'linga-bhairavi': { tex: 'gehamerd', amt: 0.86, rough: 0.26, contrast: 1.46, speed: 0.56, span: 0.72, geomLink: 0.92, scale: 1.15, phase: 14 },
};

const VALID_LINE_STYLES = new Set([
  'nalicht', 'sumi-inkt', 'blauwdruk', 'goudgravure', 'neon-laser', 'sterrenstof', 'kalligrafie',
  'sterrentuin', 'hexapool', 'chroma-sfeer', 'dhyanalinga', 'linga-bhairavi',
  'cobalt-trance', 'cathedral-glass', 'pxl-crt', 'dichroic-crystal', 'color-braid',
]);
// Line styles whose preset also sets "Energy Along Line"; leaving them returns that energy to 0
const FLOW_LINE_STYLES = new Set(['sterrentuin', 'hexapool', 'chroma-sfeer', 'cobalt-trance', 'cathedral-glass', 'pxl-crt', 'dichroic-crystal', 'color-braid']);

const STYLE_DEFAULTS = {
  lineStyle: 'nalicht',
  lineColorAlgo: 'uit',
  lineColorQuant: 'smooth',
  abexStyle: 'uit',        // 'uit' | 'auto' | 'kandinsky' | 'dekooning' | 'pollock' | 'rothko' | 'richter'
  abexAmt: 0.0,            // 0..1 neural cross-style fusion blend into every world
  lineWidth: 1.35,
  lineClarity: 1.28,
  lineFlex: 0.0,
  lineGrain: 0.0,
  lineFlow: 0.0,
  fluidMode: 'uit',
  fluidStrength: 0.56,
  fluidVorticity: 30,
  fluidDissipation: 0.968,
  fluidBuoyancy: 0.25,
  fluidRefract: 0.65,
  metaFlow: 0.0,
  metalMode: 'uit',
  metalTexture: 'geborsteld',
  metalAmt: 0.0,
  metalRough: 0.28,
  metalContrast: 1.25,
  metalSpeed: 0.55,
  metalSpan: 0.75,
  metalGeomLink: 0.85,
  metalScale: 1.0,
  metalPhase: 0,
};

const MIXER_DEFAULTS = {
  secondForm: 'geen',      // 'geen' | world-id | 'yantra-1'..'yantra-24'
  mixMode: 'superpositie', // 'superpositie' | 'morph' | 'duoprisma' | 'harmonie'
  mixWeight: 0.50,
  paletteSource: 'wereld', // 'wereld' | palet-key
  motionLaw: 'wereld',     // 'wereld' | bewegingswet-id
  fieldSource: 'wereld',   // 'wereld' | world-id
};

const DEEP_DEFAULTS = {
  exposureMul: 1.0,        // 0.45..1.85 HDR-belichtingsfactor
  sharpMix: null,          // null | 0..1 scherpte-override
  neuralSeed: null,        // null | 0..1 SIREN zaad-override
  eigenPalet: null,        // null | { achtergrond, hoofdA, hoofdB, kern, periferie, kruispunt, accent }
};

const PROMPT_KEY_STORAGE = 'yantra:claude-api-key';
const PROMPT_MODEL_STORAGE = 'yantra:claude-model';

function leesHoloInstellingen() {
  const cfg = { ...HOLO_DEFAULTS, toonLogo: !isStudio };
  if (!skipStorage) {
    try {
      const raw = localStorage.getItem(HOLO_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.schemaVersion >= 2) {
          Object.assign(cfg, parsed);
        } else if (parsed) {
          // Veilige v1-migratie: neem alleen algemene instellingen over zonder andere presets te vervuilen
          if (typeof parsed.parallax === 'number') cfg.parallax = parsed.parallax;
          if (typeof parsed.tempo === 'number') cfg.tempo = parsed.tempo;
          if (typeof parsed.toonLogo === 'boolean') cfg.toonLogo = parsed.toonLogo;
          if (typeof parsed.bliksem === 'boolean') cfg.bliksem = parsed.bliksem;
        }
      }
    } catch {}
  }
  if (params.get('sefira')) cfg.kern = params.get('sefira');
  if (params.get('periferie')) cfg.periferie = params.get('periferie');
  if (params.get('horizon')) cfg.horizon = params.get('horizon');
  if (params.get('bliksem') === '1') cfg.bliksem = true;
  if (params.get('logo') === '0') cfg.toonLogo = false;
  if (params.get('logo') === '1') cfg.toonLogo = true;
  return cfg;
}

function bewaarHoloInstellingen(cfg) {
  if (skipStorage) return;
  try {
    localStorage.setItem(HOLO_KEY, JSON.stringify({
      ...cfg,
      schemaVersion: 2,
      // Behoud platte v1-velden voor achterwaartse compatibiliteit
      sefira: cfg.kern === 'preset' ? 'tiferet' : cfg.kern,
    }));
  } catch {}
}

function leesVoorkeur() {
  if (skipStorage) return 'hologram';
  try { return localStorage.getItem(PREF_KEY) || 'hologram'; } catch { return 'hologram'; }
}
function bewaarVoorkeur(val) {
  if (skipStorage) return;
  try { localStorage.setItem(PREF_KEY, val); } catch {}
}
function volgendeRotatie(lengte, key = ROT_KEY) {
  try {
    const n = Number(localStorage.getItem(key) || '0');
    localStorage.setItem(key, String((n + 1) % 10000));
    return n % lengte;
  } catch {
    return Math.floor(Math.random() * lengte);
  }
}

let gekozenPref = params.get('versie') || leesVoorkeur();
if (gekozenPref === 'origineel' && !isStudio) {
  location.replace('origineel.html' + location.search);
}

function resolveStartVersie(pref) {
  if (pref === 'rouleer') {
    const lijst = VERSIES.map(v => v.id);
    return vindVersie(lijst[volgendeRotatie(lijst.length, ROT_KEY)]);
  }
  return vindVersie(pref);
}

let holo = leesHoloInstellingen();
let cam = { ...CAM_DEFAULTS };
let math = { ...MATH_DEFAULTS };
let fx = { ...FX_DEFAULTS };
let style = { ...STYLE_DEFAULTS };
let userMetalChoice = false;
// A line character or fluid the user picked themselves wins over a world's showcase default.
// The *FromWorld flags remember when the current look came from a world, so it is cleared again
// when you move on to a world without its own default.
let userLineChoice = false;
let userFluidChoice = false;
let userLineColorChoice = false;
let lineFromWorld = false;
let fluidFromWorld = false;
let lineColorFromWorld = false;
let userFlora = null;      // null = follow the world; a number = the user's own Sparkling Flowers amount
let userPantheon = null;   // null = follow the world; a number = the user's own Living Pantheon overlay amount
let userHexTunnel = null;  // null = follow the world; { amt, kind } = user's standalone Kinetic Tunnel element
let userDhyana = null;     // null = follow the world; a number = the user's own Dhyanalinga pronunciation (0..1)
let userBhairavi = null;   // null = follow the world; a number = the user's own Linga Bhairavi pronunciation (0..1)
let showStutiWhisper = true;
let manualStutiStep = -1;
let shrineAuras = null;
let lingaExhibition = null;
const bufLingaA = maakLingaBuf(14500, 1800);
const bufLingaB = maakLingaBuf(14500, 1800);
const bufLingaPerif = maakLingaBuf(4800, 600);
const bufTrioL = maakLingaBuf(7500, 900);
const bufTrioR = maakLingaBuf(7500, 900);
const lingaTriptychEl = document.getElementById('linga-triptych');
const camTrioL = {};
const camTrioR = {};
const drawOptsTrioL = { scaleMul: 0.34, revealR: 3.4, sharpMix: 0.78, centerXShift: -0.35, dofMul: 0.35 };
const drawOptsTrioR = { scaleMul: 0.34, revealR: 3.4, sharpMix: 0.78, centerXShift: 0.35, dofMul: 0.35 };
const TRIO_COMPANION_POOL = [
  'sriyantra', 'tempel-brihadeeswarar', 'tempel-hoysala', 'tempel-angkor', 'inf-hilbert', 'inf-hopf',
  'god-shiva', 'god-vishnu', 'god-krishna', 'dhyanalinga', 'linga-bhairavi',
  'master-anadol', 'master-horsthuis', 'master-buyukberber', 'master-ikeda', 'master-akten',
  'master-nervous', 'master-quilez', 'master-jaenam', 'master-degribeauval', 'master-joeryba',
  'master-mcwhae', 'abex-kandinsky', 'abex-dekooning', 'abex-richter',
];
function pickTrioCompanions(currV, simT) {
  const pool = TRIO_COMPANION_POOL.map(id => versieById.get(id)).filter(x => x && x.id !== currV.id);
  if (pool.length < 2) return [null, null];
  const baseIdx = (VERSIES.indexOf(currV) + Math.floor(simT / 22)) % pool.length;
  const leftV = pool[((baseIdx % pool.length) + pool.length) % pool.length];
  const rightV = pool[(((baseIdx + 7) % pool.length) + pool.length) % pool.length];
  return [leftV, rightV && rightV.id !== leftV.id ? rightV : pool[(baseIdx + 1) % pool.length]];
}
function buildTrioWing(wingV, targetBuf, targetSlot, wingCam, wingT, weightW, extraTorsionRad, hyperAngle, symOrder, neuralOut, musicOn, musicFrame) {
  clearLingaBuf(targetBuf);
  if (!wingV) return false;
  if (wingV.kind === 'master') {
    if (artistWorldsMod && typeof artistWorldsMod.bouwMasterWorld3D === 'function') {
      artistWorldsMod.bouwMasterWorld3D(wingV.geoId, wingT, targetBuf, targetBuf, wingCam, {
        scale: 0.92, weight: weightW, torsionRad: extraTorsionRad * 0.75, hyperAngle: hyperAngle * 0.75,
        curvature: math.curvature, symOrder: wingV.symOrder || symOrder,
        variantPhase: (neuralOut?.panini?.generation || 0) * 0.618 + wingT * 0.08,
        musicEnergy: musicOn ? musicFrame.energy : 0, musicKick: musicOn ? musicFrame.kickPulse : 0,
      });
      return true;
    }
    ensureArtistWorlds();
  }
  if (wingV.vorm === 'dhyanalinga') {
    bouwDhyanalinga3D(wingT, targetBuf, targetBuf, wingCam, { scale: 0.92, weight: weightW, torsionRad: extraTorsionRad * 0.6, hyperAngle: hyperAngle * 0.6, curvature: math.curvature, pronunciation: 0.90 });
    return true;
  }
  if (wingV.vorm === 'linga-bhairavi') {
    bouwLingaBhairavi3D(wingT, targetBuf, targetBuf, wingCam, { scale: 0.92, weight: weightW, torsionRad: extraTorsionRad * 0.6, hyperAngle: hyperAngle * 0.6, curvature: math.curvature, pronunciation: 0.92 });
    return true;
  }
  if (targetSlot !== null && wasm) {
    bouwVormInSlot(wingV.id, wingT, targetSlot, wingCam, 0.92, weightW, extraTorsionRad * 0.7, hyperAngle * 0.7);
    return false;
  }
  return false;
}
// Nada Shesha audio engine: created once, opens its AudioContext only on the first user gesture
let nada = null;
try { nada = createNadaAudio(); } catch (err) { console.warn('Nada Shesha audio unavailable:', err); nada = null; }
let mixer = { ...MIXER_DEFAULTS };
let deep = { ...DEEP_DEFAULTS };
// Continuous Geometry Warp: smoothly morphs every 3D form into the next via Rust WASM morph3D.
const autoWarp = {
  active: !reduced && !params.has('t'),
  speed: 1.0,
  scope: 'all',      // 'all' | 'category'
  phase: 0,
  holdSec: 7.0,
  morphSec: 2.8,
  nextVersie: null,
  lastTitle: '',
};
// Organic background metamorphosis tracker: ensures horizons NEVER snap or simple-fade
// on world switches, Auto-Warp, or horizon changes.
const HORIZON_MODE_MAP = {
  nakshatra: 1.0, tempelhorizon: 2.0, bardo: 3.0, himalaya: 4.0,
  sterrentuin: 5.0, hexapool: 6.0, dhyanalinga: 7.0, 'linga-bhairavi': 8.0,
  'cobalt-trance': 9.0, 'cathedral-glass': 10.0,
  'stained-tunnel': 11.0, 'plasma-vortex': 12.0, 'kaleido-wormhole': 13.0,
  'hex-prism': 14.0, 'spiral-shard': 15.0, 'op-art-quad': 16.0,
  'hex-dot-cathedral': 17.0, 'tri-vortex': 18.0, 'iso-diamond': 19.0,
  'pxl-strata': 20.0, 'pxl-fm-sculpt': 21.0, 'pxl-ferrofluid': 22.0,
  'pxl-optical-flow': 23.0, 'pxl-lost-lands': 24.0, 'pxl-twirl-veins': 25.0,
  'dichroic-cube': 26.0, 'dichroic-vault': 27.0,
  'color-braid-ring': 28.0, 'color-braid-yantra': 29.0,
  'neural-abyss': 30.0, 'neural-aurora': 31.0, 'neural-mandala': 32.0, 'neural-quantum': 33.0,
  'neural-kintsugi': 34.0, 'neural-nebula': 35.0, 'neural-cybergrid': 36.0, 'neural-lotus': 37.0,
  'panini-sutra': 38.0,
  'master-anadol': 39.0, 'master-horsthuis': 40.0, 'master-entangled': 41.0, 'master-lomas': 42.0, 'master-buyukberber': 43.0,
  'master-ikeda': 44.0, 'master-kurokawa': 45.0, 'master-quayola': 46.0, 'master-akten': 47.0, 'master-zhestkov': 48.0,
  'master-simonaa': 49.0, 'master-nervous': 50.0, 'master-barri': 51.0, 'master-kwok': 52.0, 'master-xordev': 53.0,
  'master-quilez': 54.0, 'master-maotik': 55.0, 'master-griggs': 56.0, 'master-kirklewski': 57.0, 'master-elekktronaut': 58.0,
  'master-jaenam': 59.0,
  'master-degribeauval': 60.0, 'master-esipunk': 61.0, 'master-aganvogh': 62.0, 'master-drugondragon': 63.0, 'master-opia': 64.0,
  'master-zerobcd': 65.0, 'master-joeryba': 66.0, 'master-mcwhae': 67.0, 'master-ralenarc': 68.0,
  'abex-kandinsky': 69.0, 'abex-dekooning': 70.0, 'abex-pollock': 71.0, 'abex-rothko': 72.0, 'abex-richter': 73.0,
  'ekatva-polychoron': 74.0, 'ekatva-gyroid-yantra': 75.0, 'ekatva-hopf-crystal': 76.0,
  'ekatva-kleinian-lotus': 77.0, 'ekatva-abex-monolith': 78.0, 'ekatva-energy-singularity': 79.0,
  'ekatva-neural-dna': 80.0,
};
const bgMorph = {
  initialized: false,
  prevMode: 0,
  prevGain: 0,
  currMode: 0,
  currGain: 0,
  progress: 1.0,
  dur: 2.6,
};
const warpColBase = new Float32Array(3);
const warpColA = new Float32Array(3);
const warpColB = new Float32Array(3);
const warpColS = new Float32Array(3);
const warpColP = new Float32Array(3);
const warpColCross = new Float32Array(3);
function lerpRgb3(out, a, b, f) {
  const ia = 1 - f;
  out[0] = a[0] * ia + b[0] * f;
  out[1] = a[1] * ia + b[1] * f;
  out[2] = a[2] * ia + b[2] * f;
  return out;
}
function pickNextWarpVersie(curr) {
  const pool = (autoWarp.scope === 'category'
    ? VERSIES.filter(x => x.cat === curr.cat && x.id !== 'origineel')
    : VERSIES.filter(x => x.id !== 'origineel'));
  if (pool.length <= 1) return curr;
  const idx = pool.findIndex(x => x.id === curr.id);
  return pool[(idx + 1 + pool.length) % pool.length];
}
const fluidPointer = { x: 0.5, y: 0.5, dx: 0, dy: 0, active: false };
let actieveVersie = resolveStartVersie(gekozenPref);
let actieveCat = actieveVersie.cat || 'bron';
let renderedCat = '';
let actieveTab = 'prompt';
let lockLayers = false;
let kosmosIdx = volgendeRotatie(KOSMOS_PAREN.length, KOSMOS_ROT_KEY);
let customA = null;
let customB = null;
let customNeural = null;

// Mengtafel mute/solo + 600ms aanlichten per laag
const layerMute = { kern: false, hoofd: false, perif: false, horizon: false };
let layerSolo = null; // null | 'kern' | 'hoofd' | 'perif' | 'horizon'
let highlightLayer = null;
let highlightUntil = 0;

function triggerLayerHighlight(layerName) {
  highlightLayer = layerName;
  highlightUntil = performance.now() + 620;
}

function layerEffGain(layerName) {
  if (layerMute[layerName]) return 0;
  if (layerSolo && layerSolo !== layerName) return 0;
  if (highlightLayer && performance.now() < highlightUntil && highlightLayer !== layerName) {
    return 0.34;
  }
  return 1.0;
}

// The sound follows mute and solo only. The 620 ms highlight dim is a visual cue: if it leaked
// into the audio mix, the lead and pad would stay at 34% after every layer choice.
function layerAudioGain(layerName) {
  if (layerMute[layerName]) return 0;
  if (layerSolo && layerSolo !== layerName) return 0;
  return 1.0;
}

// =========================================================================
// CAMERA TRANSITIE + 3D INTERACTIE (Slepen op #opstart, pinch/scroll zoom)
// =========================================================================
let camTween = null;
function startCamTween(target, durMs = 820) {
  if (reduced || durMs <= 0) {
    Object.assign(cam, target);
    camTween = null;
    updateSpaceUI();
    requestRender();
    return;
  }
  const base = camTween ? camTween.to : cam;
  const from = {
    yaw: cam.yaw, pitch: cam.pitch, roll: cam.roll,
    zoom: cam.zoom, persp: cam.persp,
    orbitSpeed: cam.orbitSpeed,
  };
  const to = {
    yaw: target.yaw ?? base.yaw,
    pitch: target.pitch ?? base.pitch,
    roll: target.roll ?? base.roll,
    zoom: target.zoom ?? base.zoom,
    persp: target.persp ?? base.persp,
    orbitSpeed: target.orbitSpeed ?? base.orbitSpeed,
  };
  camTween = { from, to, start: performance.now(), dur: durMs };
  requestRender();
}

function stepCamTween(now) {
  if (!camTween) return;
  const u = clamp((now - camTween.start) / camTween.dur);
  const s = easeInOutCubic(u);
  cam.yaw = camTween.from.yaw + (camTween.to.yaw - camTween.from.yaw) * s;
  cam.pitch = camTween.from.pitch + (camTween.to.pitch - camTween.from.pitch) * s;
  cam.roll = camTween.from.roll + (camTween.to.roll - camTween.from.roll) * s;
  cam.zoom = camTween.from.zoom + (camTween.to.zoom - camTween.from.zoom) * s;
  cam.persp = camTween.from.persp + (camTween.to.persp - camTween.from.persp) * s;
  cam.orbitSpeed = camTween.from.orbitSpeed + (camTween.to.orbitSpeed - camTween.from.orbitSpeed) * s;
  if (u >= 1) camTween = null;
  // Keep the Space sliders and the Nada sound in step with the gliding camera (throttled,
  // with a trailing update, so the final viewpoint always lands).
  scheduleSpaceUI();
}

// Muis-parallax + 3D orbit drag state
let pointerTargetX = 0, pointerTargetY = 0;
let parallaxX = 0, parallaxY = 0;
let dragActive = false;
let dragMoved = false;
let dragStartX = 0, dragStartY = 0;
let dragStartYaw = 0, dragStartPitch = 0;
let dragVelYaw = 0, dragVelPitch = 0;
let lastDragX = 0, lastDragY = 0;
let activePointers = new Map();
let pinchStartDist = 0, pinchStartZoom = 1;

// DOM-elementen
const stage = document.getElementById('opstart');
const canvas = document.getElementById('glcanvas');
const floraStageCanvas = document.getElementById('flora-stage-canvas');
let livingGarden = null;
let livingGardenPromise = null;
function ensureLivingGarden() {
  if (livingGarden) return Promise.resolve(livingGarden);
  if (!livingGardenPromise) {
    livingGardenPromise = import('./living-garden.js').then((mod) => {
      livingGarden = mod.createLivingGarden(floraStageCanvas);
      livingGarden.loadAssets();
      requestRender();
      return livingGarden;
    });
  }
  return livingGardenPromise;
}

let livingPantheon = null;
let livingPantheonPromise = null;
function ensureLivingPantheon(theme = 'pantheon', worldId = '') {
  if (livingPantheon) {
    livingPantheon.ensureLoaded();
    if (theme) livingPantheon.setTheme(theme, worldId);
    return Promise.resolve(livingPantheon);
  }
  if (!livingPantheonPromise) {
    livingPantheonPromise = import('./living-pantheon.js').then((mod) => {
      livingPantheon = mod.createLivingPantheon();
      livingPantheon.ensureLoaded();
      if (theme) livingPantheon.setTheme(theme, worldId || actieveVersie?.id || '');
      requestRender();
      return livingPantheon;
    });
  }
  return livingPantheonPromise;
}

let visualPreviewsPromise = null;
function lazyPopulatePreviewThumbs(root, opts) {
  if (!root) return Promise.resolve();
  if (!visualPreviewsPromise) {
    visualPreviewsPromise = import('./visual-previews.js');
  }
  return visualPreviewsPromise.then((m) => m.populatePreviewThumbs(root, opts)).catch(() => {});
}

const sandhiField = createSandhiField();
let lastSandhiState = sandhiField.getState();
let lastWhisperUiMs = 0;

let lingaExhibitionPromise = null;
let artistWorldsMod = null;
let artistWorldsPromise = null;
function ensureArtistWorlds() {
  if (artistWorldsMod) return Promise.resolve(artistWorldsMod);
  if (!artistWorldsPromise) {
    artistWorldsPromise = import('./artist-worlds.js').then((m) => {
      artistWorldsMod = m;
      requestRender();
      return m;
    }).catch((err) => {
      console.warn('artist-worlds.js failed to load:', err);
      artistWorldsPromise = null;
      return null;
    });
  }
  return artistWorldsPromise;
}
let musicReactor = null;
let musicReactorPromise = null;
let neuralBrain = null;
let neuralBrainPromise = null;
let autoDirector = null;
let autoDirectorPromise = null;
let lastMusicUiMs = 0;

function ensureNeuralBrain() {
  if (neuralBrain) return Promise.resolve(neuralBrain);
  if (!neuralBrainPromise) {
    neuralBrainPromise = import('./neural-music-brain.js').then((m) => {
      neuralBrain = m.createNeuralMusicBrain();
      return neuralBrain;
    });
  }
  return neuralBrainPromise;
}

function ensureMusicReactor() {
  ensureNeuralBrain();
  if (musicReactor) return Promise.resolve(musicReactor);
  if (!musicReactorPromise) {
    musicReactorPromise = import('./music-reactor.js').then((m) => {
      musicReactor = m.createMusicReactor();
      return musicReactor;
    });
  }
  return musicReactorPromise;
}

function ensureAutoDirector() {
  ensureNeuralBrain();
  if (autoDirector) return Promise.resolve(autoDirector);
  if (!autoDirectorPromise) {
    autoDirectorPromise = import('./auto-director.js').then((m) => {
      autoDirector = m.createAutoDirector();
      return autoDirector;
    });
  }
  return autoDirectorPromise;
}

function updateGpuBadges() {
  const info = renderer?.getGpuInfo?.();
  if (!info) return;
  // Extract clean readable GPU name from ANGLE string, e.g. "ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Laptop GPU ...)"
  const match = info.renderer.match(/ANGLE\s*\([^,]+,\s*([^,(]+)/i);
  const shortName = (match ? match[1] : info.renderer).replace(/\s*Direct3D.*$/i, '').trim();
  const homeBadge = document.getElementById('home-gpu-badge');
  const homeText = document.getElementById('home-gpu-text');
  const spInfo = document.getElementById('sp-gpu-info');
  if (homeBadge) homeBadge.classList.toggle('igpu', !info.isDiscrete);
  if (homeText) {
    homeText.textContent = info.isDiscrete
      ? `GPU: ${shortName}`
      : `GPU: ${shortName} (tip: assign High Performance GPU in Windows Graphics)`;
  }
  if (spInfo) {
    spInfo.textContent = info.isDiscrete
      ? `Active GPU: ${shortName} (Dedicated High-Performance · HDR ${info.floatHdr ? '16F' : '8-bit'})`
      : `Active GPU: ${shortName}. Tip: Windows Settings -> System -> Display -> Graphics -> set browser to High Performance.`;
  }
}

function ensureLingaExhibition() {
  if (lingaExhibition) return Promise.resolve(lingaExhibition);
  if (!lingaExhibitionPromise) {
    lingaExhibitionPromise = import('./linga-articles.js').then((mod) => {
      lingaExhibition = mod.initLingaExhibition({
        onViewGeometry: (worldId) => {
          const v = vindVersie(worldId);
          customA = null; customB = null; customNeural = null;
          configureerVersie(v, { reset: true, applyWorldDefaults: true });
          setHomeMenuOpen(false);
        },
        onStartSound: (presetId) => {
          applyNadaPreset(presetId);
        },
        onOpenChange: (isOpen) => {
          if (isOpen) {
            suspendForHidden();
          } else if (!homeMenuEl || homeMenuEl.classList.contains('hidden')) {
            ensureEngineReady().then(() => {
              resumeFromHidden();
              ensureLoopRunning();
            });
          }
        },
      });
      return lingaExhibition;
    });
  }
  return lingaExhibitionPromise;
}
const LIVING_PANTHEON_KEY = '__living_pantheon__';
let lastPantheonUiMs = 0;
const isPantheonHorizon = (h) => h === 'pantheon' || h === 'naraka' || h === 'vajra';
const brandEl = document.querySelector('.brand');
const eyeSvg = document.querySelector('.logo-eye');
const outerArc = eyeSvg.querySelector('.eye-outer');
const innerArc = eyeSvg.querySelector('.eye-inner');
const irisRing = eyeSvg.querySelector('.iris-ring');
const irisTicks = eyeSvg.querySelector('.iris-ticks');
const eyeI = eyeSvg.querySelector('.eye-i');
const eyeBindu = eyeSvg.querySelector('.eye-bindu');
const poles = eyeSvg.querySelectorAll('.eye-pole');
const wordEl = document.querySelector('.word');
const eSat = document.querySelector('.e-sat');
const eChit = document.querySelector('.e-chit');
const eAnanda = document.querySelector('.e-ananda');
const tagEl = document.getElementById('meta-tag');
const studioToggle = document.getElementById('studio-toggle');
const studioPanel = document.getElementById('studio-panel');
const studioClose = document.getElementById('studio-close');
const studioBackdrop = document.getElementById('studio-backdrop');
// Viewport size cached on resize: never read window.innerWidth/innerHeight in the render loop
// or on every pointermove (each read can force a synchronous layout).
let viewW = window.innerWidth || 1;
let viewH = window.innerHeight || 1;
window.addEventListener('resize', () => {
  viewW = window.innerWidth || 1;
  viewH = window.innerHeight || 1;
}, { passive: true });
const isCompactViewport = () => viewW <= 780;

const prepStroke = el => {
  if (!el || typeof el.getTotalLength !== 'function') return 0;
  const len = el.getTotalLength();
  el.style.strokeDasharray = `${len}`;
  el.style.strokeDashoffset = `${len}`;
  return len;
};
const lenOuter = prepStroke(outerArc);
const lenInner = prepStroke(innerArc);
const lenIris = prepStroke(irisRing);

// WebGL2 Renderer + Rust WebAssembly 3D/4D/∞D Engine (lazy-loaded on demand / idle warm-up)
let renderer = null;
let wasm = null;
let wasmPromise = null;
let neuralRendererMod = null;
let neuralRendererModPromise = null;
let engineBooted = false;

function ensureWasm() {
  if (wasm) return Promise.resolve(wasm);
  if (!wasmPromise) {
    wasmPromise = laadRustWasmEngine('nalicht_engine.wasm').then((w) => {
      wasm = w;
      return w;
    });
  }
  return wasmPromise;
}

function loadNeuralRendererMod() {
  if (neuralRendererMod) return Promise.resolve(neuralRendererMod);
  if (!neuralRendererModPromise) {
    neuralRendererModPromise = import('./neural-renderer.js').then((m) => {
      neuralRendererMod = m;
      return m;
    });
  }
  return neuralRendererModPromise;
}

let rendererPromise = null;
let driverReady = null;

// On hybrid Windows laptops the first high-performance WebGL context can spend
// over a second waking the discrete GPU. Pay that once outside the UI thread.
// Programs still belong to the viewer canvas. The worker never compiles shaders.
function wakeGraphicsDriver() {
  if (driverReady) return driverReady;
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return Promise.resolve(false);
  driverReady = new Promise(resolve => {
    let worker, url, timer;
    function finish(ok) {
      clearTimeout(timer);
      // Keep the device alive until the main context has acquired it.
      if (ok) setTimeout(() => worker.terminate(), 1000);
      else worker?.terminate();
      if (url) URL.revokeObjectURL(url);
      resolve(ok);
    }
    try {
      const probe = `
        const gl = new OffscreenCanvas(1, 1).getContext('webgl2', {
          antialias: false, alpha: false, depth: false, powerPreference: 'high-performance'
        });
        postMessage(Boolean(gl && gl.getExtension('KHR_parallel_shader_compile')));
      `;
      url = URL.createObjectURL(new Blob([probe], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = event => finish(event.data);
      worker.onerror = event => { event.preventDefault(); finish(false); };
      timer = setTimeout(() => finish(false), 4000);
    } catch {
      finish(false);
    }
  });
  return driverReady;
}

async function ensureEngineReady(contextReady = driverReady) {
  const wasmReady = ensureWasm();
  rendererPromise ??= Promise.all([loadNeuralRendererMod(), contextReady]).then(async ([mod]) => {
    try {
      await mod.prepareNeuralRenderer(canvas);
      await wasmReady;
      const singleFrame = Number.isFinite(parseFloat(params.get('t'))) || (reduced && !isStudio);
      renderer = mod.maakNeuralRenderer(canvas, { singleFrame });
      if (!renderer) { rendererPromise = null; return; }
      updateGpuBadges();
      if (actieveVersie && wasm) configureerVersie(actieveVersie, { reset: true, applyWorldDefaults: false });
    } catch (err) {
      rendererPromise = null;
      console.error('WebGL2 renderer init failed:', err);
    }
  });
  await Promise.all([rendererPromise, wasmReady]);
  metrics.mode = renderer && wasm ? 'rust-wasm+webgl2' : 'fallback';
  if (!engineBooted && actieveVersie) {
    engineBooted = true;
    configureerVersie(actieveVersie, { reset: true, applyWorldDefaults: true });
  }
  return { renderer, wasm };
}
const clear2DBuf = b => { b.segCount = 0; b.cirCount = 0; };
const bufC = maakBuffer();
const bufSyn = maakBuffer();
const bufMorph = maakBuffer();
const bufTmp2D = maakBuffer();

// =========================================================================
// ASSET LOADERS (Race-free met generatienummer & retry bij fout!)
// =========================================================================
let paintingLoaded = false;
let paintingPromise = null;
function laadSchilderij() {
  if (!renderer || paintingLoaded) return Promise.resolve(paintingLoaded);
  if (paintingPromise) return paintingPromise;
  paintingPromise = (async () => {
    try {
      const img = new Image();
      img.src = 'schilderij-1280.webp';
      const [mapRes] = await Promise.all([fetch('groeikaart.r16'), img.decode()]);
      if (!mapRes.ok) throw new Error('HTTP ' + mapRes.status);
      const raw = await mapRes.arrayBuffer();
      if (raw.byteLength !== 1672 * 941 * 2) throw new Error('Invalid growth map length');
      renderer.uploadPainting(img, new Uint16Array(raw), 1672, 941);
      paintingLoaded = true;
      requestRender();
      return true;
    } catch {
      paintingPromise = null; // Maak retry mogelijk!
      return false;
    }
  })();
  return paintingPromise;
}

function laadFloraGarden() {
  return ensureLivingGarden().then((g) => {
    g.loadAssets();
    return true;
  });
}

const thangkaCache = new Map();
const thangkaPending = new Map();
let gewensteThangka = null;
let thangkaGen = 0;

function laadThangka(bestand) {
  if (!renderer) return Promise.resolve(false);
  thangkaGen++;
  const myGen = thangkaGen;
  gewensteThangka = bestand || null;
  if (!bestand) return Promise.resolve(false);
  if (thangkaCache.has(bestand)) {
    renderer.uploadThangka(bestand, thangkaCache.get(bestand));
    requestRender();
    return Promise.resolve(true);
  }
  if (!thangkaPending.has(bestand)) {
    const p = (async () => {
      try {
        const img = new Image();
        img.src = bestand;
        await img.decode();
        thangkaCache.set(bestand, img);
        return img;
      } catch {
        return null;
      } finally {
        thangkaPending.delete(bestand);
      }
    })();
    thangkaPending.set(bestand, p);
  }
  return thangkaPending.get(bestand).then(img => {
    if (img && gewensteThangka === bestand && myGen === thangkaGen) {
      renderer.uploadThangka(bestand, img);
      requestRender();
      return true;
    }
    return false;
  });
}

// =========================================================================
// RECEPT + OVERRIDE RESOLVER (Kern, Periferie, Horizon werken OVERAL!)
// =========================================================================
const STANDAARD_RECEPT = Object.freeze({ kern: 'uit', periferie: 'uit', horizon: 'uit', wKern: 0.95, wHoofd: 1.0, wPerif: 0.85, wHorizon: 0.72 });
// The render loop passes its own scratch object as `out` (zero GC per frame); every other
// caller gets a fresh result it may keep.
function resolveEffectiveLayers(v, out = {}) {
  const rec = v.recept || STANDAARD_RECEPT;
  out.kern = holo.kern === 'preset' ? rec.kern : holo.kern;
  out.periferie = holo.periferie === 'preset' ? rec.periferie : holo.periferie;
  out.horizon = holo.horizon === 'preset' ? rec.horizon : holo.horizon;

  out.wKern = (holo.wSefirot !== null ? holo.wSefirot : (rec.wKern ?? 0.95)) * layerEffGain('kern');
  out.wHoofd = (holo.wYantra !== null ? holo.wYantra : (rec.wHoofd ?? 1.0)) * layerEffGain('hoofd');
  out.wPerif = (holo.wPerif !== null ? holo.wPerif : (rec.wPerif ?? 0.85)) * layerEffGain('perif');
  out.wHorizon = (holo.wHorizon !== null ? holo.wHorizon : (rec.wHorizon ?? 0.72)) * layerEffGain('horizon');
  out.rec = rec;
  return out;
}
const frameLayers = {};

function bepaalHorizonBestand(horizonVal) {
  if (isPantheonHorizon(horizonVal)) return LIVING_PANTHEON_KEY;
  return null;
}

function pasPaletToe(paletBron) {
  const pal = typeof paletBron === 'string'
    ? (PALETTEN[paletBron] || PALETTEN['goud-kobalt'])
    : paletBron;
  const accent = pal.logoAccent || pal.accent || '#f5d68f';
  const eCols = pal.eColors || ['#fffaf0', accent, '#78d4ff'];
  document.documentElement.style.setProperty('--accent', accent);
  document.documentElement.style.setProperty('--e-sat', eCols[0]);
  document.documentElement.style.setProperty('--e-chit', eCols[1]);
  document.documentElement.style.setProperty('--e-ananda', eCols[2]);
  return pal;
}

function resolvePalette(v, t) {
  // 0. Diep eigen hex-kleurenpalet uit het promptvenster heeft hoogste voorrang
  if (deep.eigenPalet) {
    const basePal = PALETTEN[v.palet] || PALETTEN['goud-kobalt'];
    const custom = buildCustomPalette(deep.eigenPalet, basePal);
    if (custom) return custom;
  }
  // 1. Eigenschappen-menger palet-override heeft altijd voorrang!
  if (mixer.paletteSource && mixer.paletteSource !== 'wereld') {
    if (mixer.paletteSource.startsWith('sefira:')) {
      const s = vindSefira(mixer.paletteSource.slice(7));
      return {
        ...s.palet,
        colP: s.palet.colB,
        logoAccent: s.palet.accent,
        eColors: ['#fffaf0', s.palet.accent, '#78d4ff'],
      };
    }
    return PALETTEN[mixer.paletteSource] || PALETTEN['goud-kobalt'];
  }
  // 2. Kosmos24 paar-palet
  if (v.id === 'kosmos24' && !customA && !customB) {
    return PALETTEN[kiesKosmosPaar(kosmosIdx).palet] || PALETTEN['goud-kobalt'];
  }
  // 3. Hologram / Sefirot palet volgt de actieve Sefira
  const eff = resolveEffectiveLayers(v);
  if ((v.id === 'hologram' || v.id === 'sefirot') && eff.kern !== 'uit' && eff.kern !== 'bindu') {
    const s = actieveSefiraOpTijd(eff.kern, t);
    return {
      ...s.palet,
      colS: v.id === 'hologram' ? [1.0, 0.89, 0.58] : s.palet.colS,
      colP: s.palet.colB,
      logoAccent: s.palet.accent,
      eColors: ['#fffaf0', s.palet.accent, '#78d4ff'],
    };
  }
  return PALETTEN[v.palet] || PALETTEN['goud-kobalt'];
}

let actiefPalet = pasPaletToe(actieveVersie.palet);
let studioOpen = false;
let hasOpenedForm = Boolean(params.get('versie') || params.has('t'));
let paused = false;
let elapsed = 0;
let lastNow = 0;
let lastDt = 0.016;
let doneSent = false;
let beeldSent = false;
let raf = 0;
let loopRunning = false;
let holdLoop = isStudio;
let singleFrameMode = false;

const metrics = (window.opstartMeting = {
  versie: actieveVersie.id,
  mode: renderer ? 'rust-wasm+webgl2' : 'fallback',
  useFloat: renderer?.useFloat ?? false,
  phase: 'loading',
  done: false,
  phases: [],
});

function setPhase(name) {
  if (metrics.phase === name) return;
  metrics.phase = name;
  stage.dataset.phase = name;
  metrics.phases.push({ name, at: Math.round(elapsed * 1000) });
}

function actieveSefiraOpTijd(kernId, t) {
  if (holo.bliksem) {
    const idx = Math.floor((t * 0.46) % BLIKSEM_VOLGORDE.length);
    return vindSefira(BLIKSEM_VOLGORDE[idx]);
  }
  return vindSefira(kernId || 'tiferet');
}

const PERIF_LABELS = {
  itjing: 'I CHING Q6',
  sriyantra: 'SRI YANTRA',
  girih: 'GIRIH DOME',
  indrasnet: "INDRA'S NET",
  alle4: 'ALL 4 LEGENDARY',
  'vastu-ring': 'VASTU 9×9',
  'hoysala-ster': 'HOYSALA STAR',
  'angkor-ring': 'ANGKOR WAT',
  uit: 'NO PERIPHERY',
};

const HORIZON_LABELS = {
  pantheon: 'LIVING PANTHEON · 56 DEITIES',
  naraka: 'NARAKA & WRATHFUL PANTHEON',
  vajra: 'VAJRA & COSMIC PANTHEON',
  schilderij: 'LIGHT BECOMES PAINT',
  nakshatra: 'NAKSHATRA 27',
  tempelhorizon: 'TEMPLE HORIZON',
  bardo: 'BARDO THÖDOL',
  himalaya: 'HIMALAYA · LUNGTA',
  sterrentuin: 'STARLIGHT FLORA GARDEN',
  hexapool: 'HEXAPOLE TELEMETRY',
  'cobalt-trance': 'COBALT TRANCE MANDALA',
  'cathedral-glass': 'BIOLUMINESCENT CATHEDRAL',
  'stained-tunnel': 'STAINED-GLASS SPIRAL TUNNEL',
  'plasma-vortex': 'PLASMA LIGHTNING VORTEX',
  'kaleido-wormhole': 'KALEIDO MORPHING WORMHOLE',
  'hex-prism': 'HEX PRISM CORRIDOR',
  'spiral-shard': 'SPIRAL SHARD VORTEX',
  'op-art-quad': 'OP-ART QUAD SHAFT',
  'hex-dot-cathedral': 'HEX DOT CATHEDRAL',
  'tri-vortex': 'TRI-FOLD RIBBON PORTAL',
  'iso-diamond': 'ISOMETRIC DIAMOND PULSE',
  'pxl-strata': 'PXLPSHR · STRATA CONTOURS',
  'pxl-fm-sculpt': 'PXLPSHR · FM SCANLINE SCULPTURE',
  'pxl-ferrofluid': 'PXLPSHR · OBSIDIAN FERROFLUID',
  'pxl-optical-flow': 'PXLPSHR · OPTICAL FLOW VEIL',
  'pxl-lost-lands': 'PXLPSHR · LOST LANDS STAGE',
  'pxl-twirl-veins': 'PXLPSHR · BIOLUMINESCENT TWIRL',
  'dichroic-cube': 'DICHROIC CRYSTAL CUBE',
  'dichroic-vault': 'STEPPED DICHROIC VAULT',
  'color-braid-ring': 'COLOR BRAID · SIMPLICITY → COMPLEXITY',
  'color-braid-yantra': 'CHROMATIC BRAID CATHEDRAL',
  'master-anadol': '01 REFIK ANADOL · DATA SCULPTURE',
  'master-horsthuis': '02 JULIUS HORSTHUIS · MANDELBOX',
  'master-entangled': '03 ENTANGLED OTHERS · NEURAL CORAL',
  'master-lomas': '04 ANDY LOMAS · MORPHOGENESIS',
  'master-buyukberber': '05 CAN BUYUKBERBER · MORPHOSPACE',
  'master-ikeda': '06 RYOJI IKEDA · DATAMATICS',
  'master-kurokawa': '07 RYOICHI KUROKAWA · SUBASSEMBLIES',
  'master-quayola': '08 QUAYOLA · FACETED SCULPTURE',
  'master-akten': '09 MEMO AKTEN · HARMONIC PENDULUM',
  'master-zhestkov': '10 MAXIM ZHESTKOV · PARTICLE WAVE',
  'master-simonaa': '11 SIMON ALEXANDER-ADAMS · POLYCHROME',
  'master-nervous': '12 NERVOUS SYSTEM · HYPHAE VENATION',
  'master-barri': '13 TARIK BARRI · VERSUM SPACE',
  'master-kwok': '14 RAVEN KWOK · RECURSIVE AUTOMATA',
  'master-xordev': '15 XORDEV · VOLUMETRIC ALCHEMY',
  'master-quilez': '16 INIGO QUILEZ · SDF CATHEDRAL',
  'master-maotik': '17 MAOTIK · WAVE LATTICE TUNNEL',
  'master-griggs': '18 LEE GRIGGS · XGEN TOPOGRAPHY',
  'master-kirklewski': '19 KSAWERY KIRKLEWSKI · LED MATRIX',
  'master-elekktronaut': '20 BILEAM TSCHEPE · CURL FEEDBACK',
  'master-jaenam': '21 JAE (@JAENAM97) · GLASS RIBBONS ORB',
  'master-degribeauval': '22 DEGRIBEAUVAL · TORIC MAGNETIC FIELD',
  'master-esipunk': '23 ESPUNK · HYPNOTIC EYE-CELL ORB',
  'master-aganvogh': '24 AGANVOGH · ORBITAL DISC SWEEP',
  'master-drugondragon': '25 DRUGONDRAGON · CYBER-SPIRE ANTENNAS',
  'master-opia': '26 OPIA · ASCII CRYSTAL MATRIX',
  'master-zerobcd': '27 0XBCD · MURMURATION ECLIPSE VORTEX',
  'master-joeryba': '28 JOE RYBA · CATOPTRIC SHADOW FRAMES',
  'master-mcwhae': '29 ANDREW MCWHAE · WOVEN TRUCHET LOOM',
  'master-ralenarc': '30 RALENARC · GEOMETRIC CHEVRON TAPESTRY',
  'abex-kandinsky': 'KANDINSKY · POINT-LINE-PLANE NEURAL',
  'abex-dekooning': 'DE KOONING · GESTURAL IMPASTO ACTION',
  'abex-pollock': 'POLLOCK · FRACTAL DRIP-WEB LATTICE',
  'abex-rothko': 'ROTHKO · LUMINOUS COLOR-FIELD VEIL',
  'abex-richter': 'RICHTER & AF KLINT · SQUEEGEE SPIRAL',
  'ekatva-polychoron': 'EKATVA 01 · 4D HYPER-CATHEDRAL POLYCHORON',
  'ekatva-gyroid-yantra': 'EKATVA 02 · CONTINUOUS GYROID-YANTRA MANIFOLD',
  'ekatva-hopf-crystal': 'EKATVA 03 · 4D HOPF GLASS & OBSIDIAN SCULPTURE',
  'ekatva-kleinian-lotus': 'EKATVA 04 · KLEINIAN FOLDED LIVING LOTUS',
  'ekatva-abex-monolith': 'EKATVA 05 · SCULPTED ABEX MONOLITH',
  'ekatva-energy-singularity': 'EKATVA 06 · HYPERDIMENSIONAL ENERGY SINGULARITY',
  'ekatva-neural-dna': 'EKATVA 00 · ALGORITHMIC STYLE-DNA COMPOSER',
  uit: 'NIGHT FIELD',
};

function bouwMetaTag(versie, t = 0) {
  const eff = resolveEffectiveLayers(versie);
  const extras = [];
  if (holo.kern !== 'preset' && eff.kern !== 'uit') {
    extras.push(eff.kern === 'bindu' ? 'BINDU' : actieveSefiraOpTijd(eff.kern, t).naam.toUpperCase());
  }
  if (holo.periferie !== 'preset' && eff.periferie !== 'uit') {
    extras.push(PERIF_LABELS[eff.periferie] || eff.periferie.toUpperCase());
  }
  if (holo.horizon !== 'preset' && eff.horizon !== 'uit') {
    extras.push(HORIZON_LABELS[eff.horizon] || eff.horizon.toUpperCase());
  }
  if (mixer.secondForm !== 'geen') {
    extras.push('× ' + labelVoorVorm(mixer.secondForm).toUpperCase());
  }
  let baseTag = versie.tag;
  if (customA && customB) {
    const ya = YANTRAS[customA - 1], yb = YANTRAS[customB - 1];
    baseTag = `FREE FUSION · ${ya.name.toUpperCase()} × ${yb.name.toUpperCase()}`;
  } else if (versie.id === 'hologram' || versie.id === 'sefirot') {
    const s = eff.kern !== 'uit' && eff.kern !== 'bindu' ? actieveSefiraOpTijd(eff.kern, t) : vindSefira('tiferet');
    baseTag = versie.id === 'hologram'
      ? `HOLOGRAM · ${s.nummer} ${s.naam.toUpperCase()} · ${PERIF_LABELS[eff.periferie] || 'PERIPHERY'} · ${HORIZON_LABELS[eff.horizon] || 'HORIZON'}`
      : `ETZ CHAIM · ${s.nummer} ${s.naam.toUpperCase()} (${s.hebreeuws}) · ${s.betekenis.toUpperCase()}`;
  } else if (versie.id === 'kosmos24') {
    const paar = kiesKosmosPaar(kosmosIdx);
    baseTag = `COSMOS 24 · ${paar.naam.toUpperCase()} · #${paar.a} × #${paar.b}`;
  }
  return extras.length ? `${baseTag} · ${extras.join(' · ')}` : baseTag;
}

function labelVoorVorm(vormId) {
  if (vormId.startsWith('yantra-')) {
    const id = Number(vormId.slice(7));
    return YANTRAS[id - 1]?.name || vormId;
  }
  const v = VERSIES.find(x => x.id === vormId);
  return v ? v.naam : vormId;
}

function syncHorizonAssets(v) {
  const eff = resolveEffectiveLayers(v);
  if (isPantheonHorizon(eff.horizon) || (fx.pantheon || 0) > 0.01) {
    const theme = (eff.horizon === 'naraka' || eff.horizon === 'vajra') ? eff.horizon : 'pantheon';
    ensureLivingPantheon(theme, v?.id || '');
    gewensteThangka = LIVING_PANTHEON_KEY;
  } else {
    const thangkaBestand = bepaalHorizonBestand(eff.horizon);
    if (thangkaBestand) laadThangka(thangkaBestand);
    else gewensteThangka = null;
  }
  if (eff.horizon === 'schilderij') laadSchilderij();
  if (eff.horizon === 'sterrentuin' || fx.sterrenbloem > 0.001 || style.lineStyle === 'sterrentuin') {
    laadFloraGarden();
  }
  if (v?.kind === 'master') {
    ensureArtistWorlds();
  }
}

function floraDefaultFor(versie) {
  if (versie.id === 'sterrentuin-hof') return FLORA_SHOWCASE;
  if (versie.cat === 'bloemen') return FLORA_FLOWERS;
  return 0;
}

// Line character, fluid and metal presets. fromUser marks a deliberate choice, which then wins
// over the showcase defaults of the worlds you visit next.
function applyLineStylePreset(styleId, { fromUser = false } = {}) {
  const prev = style.lineStyle;
  style.lineStyle = VALID_LINE_STYLES.has(styleId) ? styleId : 'nalicht';
  if (fromUser) {
    userLineChoice = style.lineStyle !== 'nalicht';
    lineFromWorld = false;
  }
  document.body.classList.toggle('light-paper', style.lineStyle === 'sumi-inkt');
  // Every drawing style gets a fitting starting character (the user can always adjust it freely afterwards)
  if (style.lineStyle === 'nalicht') { style.lineWidth = Math.max(style.lineWidth, 1.35); style.lineGrain = 0.0; }
  else if (style.lineStyle === 'sumi-inkt') { style.lineWidth = 1.35; style.lineGrain = 0.42; }
  else if (style.lineStyle === 'blauwdruk') { style.lineWidth = 0.92; style.lineGrain = 0.08; }
  else if (style.lineStyle === 'goudgravure') { style.lineWidth = 1.15; style.lineGrain = 0.36; }
  else if (style.lineStyle === 'neon-laser') { style.lineWidth = 1.10; style.lineGrain = 0.0; }
  else if (style.lineStyle === 'sterrenstof') { style.lineWidth = 1.25; style.lineGrain = 0.55; }
  else if (style.lineStyle === 'kalligrafie') { style.lineWidth = 1.55; style.lineGrain = 0.48; }
  else if (style.lineStyle === 'sterrentuin') { style.lineWidth = 1.05; style.lineGrain = 0.28; style.lineFlow = 0.35; laadFloraGarden(); }
  else if (style.lineStyle === 'hexapool') { style.lineWidth = 1.15; style.lineGrain = 0.45; style.lineFlow = 0.55; }
  else if (style.lineStyle === 'chroma-sfeer') { style.lineWidth = 1.10; style.lineGrain = 0.12; style.lineFlow = 0.35; }
  else if (style.lineStyle === 'cobalt-trance') { style.lineWidth = 1.25; style.lineGrain = 0.08; style.lineFlow = 0.58; }
  else if (style.lineStyle === 'cathedral-glass') { style.lineWidth = 1.45; style.lineGrain = 0.22; style.lineFlow = 0.42; }
  else if (style.lineStyle === 'pxl-crt') { style.lineWidth = 1.32; style.lineGrain = 0.24; style.lineFlow = 0.62; }
  else if (style.lineStyle === 'dichroic-crystal') { style.lineWidth = 1.48; style.lineGrain = 0.06; style.lineFlow = 0.36; }
  else if (style.lineStyle === 'color-braid') { style.lineWidth = 1.56; style.lineGrain = 0.0; style.lineFlow = 0.0; }
  if (FLOW_LINE_STYLES.has(prev) && !FLOW_LINE_STYLES.has(style.lineStyle)) style.lineFlow = 0.0;
  updateFxUI();
  requestRender();
}

function applyFluidPreset(modeId, { fromUser = false } = {}) {
  style.fluidMode = FLUID_PRESETS[modeId] ? modeId : 'uit';
  if (fromUser) {
    userFluidChoice = style.fluidMode !== 'uit';
    fluidFromWorld = false;
  }
  const pre = FLUID_PRESETS[style.fluidMode] || FLUID_PRESETS.uit;
  if (pre.enabled) {
    style.fluidStrength = pre.strength;
    style.fluidVorticity = pre.vorticity;
    style.fluidDissipation = pre.dissipation;
    style.fluidBuoyancy = pre.buoyancy;
    style.fluidRefract = pre.refract;
    style.metaFlow = 0.10;
  } else {
    style.metaFlow = 0.0;
  }
  renderer?.resetHistory();
  updateFxUI();
  ensureLoopRunning();
  requestRender();
}

function applyMetalPreset(modeId, fromUser = true) {
  style.metalMode = METAL_PRESETS[modeId] ? modeId : 'uit';
  if (fromUser) userMetalChoice = style.metalMode !== 'uit';
  const mp = METAL_PRESETS[style.metalMode] || METAL_PRESETS.uit;
  style.metalTexture = mp.tex;
  style.metalAmt = mp.amt;
  style.metalRough = mp.rough;
  style.metalContrast = mp.contrast;
  style.metalSpeed = mp.speed;
  style.metalSpan = mp.span;
  style.metalGeomLink = mp.geomLink;
  style.metalScale = mp.scale;
  style.metalPhase = mp.phase;
  updateFxUI();
  ensureLoopRunning();
  requestRender();
}

// Tell Nada Shesha about the full live Studio state so EVERY figure and EVERY setting
// audibly sculpts the evolving snake-charmer sitar, bass drone, and harmonic pad.
// Reuses one pre-allocated object (zero per-frame GC).
const nadaCtx = {
  worldId: '', cat: '', customA: null, customB: null,
  secondForm: 'geen', mixMode: 'superpositie', mixWeight: 0.5,
  symOrder: 6, phi: 1.618, curvature: 0, dimAlpha: 1, harmonicP: 3, harmonicQ: 5,
  recursion: 3, goldenAngle: 137.508, primeClock: 1, tempo: 1,
  yaw: 0, pitch: 0, zoom: 1, relief: 1, dof: 0.28, hyperW: 0,
  lineStyle: 'nalicht', lineWidth: 1, lineFlex: 0, lineGrain: 0, lineFlow: 0,
  fluidMode: 'uit', fluidStrength: 0, fluidVorticity: 26, fluidRefract: 0.18,
  metalMode: 'uit', metalAmt: 0, metalRough: 0.28,
  nalicht: 0, zwaarte: 0, dispersie: 0, iridescentie: 0, caustics: 0, klank: 0,
  inversie: 0, caleidoscoop: 0, torsie: 0, vortex: 0, echos: 0, gloed: 0.55, sterrenbloem: 0,
  dhyanaAmt: 0, bhairaviAmt: 0,
  wSefirot: 1, wYantra: 1, wPerif: 1, wHorizon: 0.7, neuralAmt: 0.85,
};
let lastNadaWorldId = '';
function syncNadaContext() {
  if (!nada) return;
  const v = actieveVersie;
  const fieldV = (mixer.fieldSource && mixer.fieldSource !== 'wereld') ? (versieById.get(mixer.fieldSource) || v) : v;
  const eff = resolveEffectiveLayers(v);
  const worldChanged = lastNadaWorldId !== '' && lastNadaWorldId !== v.id;
  lastNadaWorldId = v.id;

  nadaCtx.worldId = v.id;
  nadaCtx.cat = v.cat || '';
  nadaCtx.customA = customA;
  nadaCtx.customB = customB;
  nadaCtx.secondForm = mixer.secondForm || 'geen';
  nadaCtx.mixMode = mixer.mixMode || 'superpositie';
  nadaCtx.mixWeight = mixer.mixWeight;
  nadaCtx.symOrder = math.symOverride >= 3 ? math.symOverride : (fieldV.symOrder || 6);
  nadaCtx.phi = math.phi;
  nadaCtx.curvature = math.curvature;
  nadaCtx.dimAlpha = math.dimAlpha;
  nadaCtx.harmonicP = math.harmonicP;
  nadaCtx.harmonicQ = math.harmonicQ;
  nadaCtx.recursion = math.recursion;
  nadaCtx.goldenAngle = math.goldenAngle;
  nadaCtx.primeClock = math.primeClock;
  nadaCtx.tempo = holo.tempo;
  nadaCtx.yaw = cam.yaw;
  nadaCtx.pitch = cam.pitch;
  nadaCtx.zoom = cam.zoom;
  nadaCtx.relief = cam.relief;
  nadaCtx.dof = cam.dof;
  nadaCtx.hyperW = cam.hyperW;
  nadaCtx.lineStyle = style.lineStyle;
  nadaCtx.lineWidth = style.lineWidth;
  nadaCtx.lineFlex = style.lineFlex;
  nadaCtx.lineGrain = style.lineGrain;
  nadaCtx.lineFlow = style.lineFlow;
  nadaCtx.fluidMode = style.fluidMode;
  nadaCtx.fluidStrength = style.fluidMode === 'uit' ? 0 : style.fluidStrength;
  nadaCtx.fluidVorticity = style.fluidVorticity;
  nadaCtx.fluidRefract = style.fluidRefract;
  nadaCtx.metalMode = style.metalMode;
  nadaCtx.metalAmt = style.metalMode === 'uit' ? 0 : style.metalAmt;
  nadaCtx.metalRough = style.metalRough;
  nadaCtx.nalicht = fx.nalicht;
  nadaCtx.zwaarte = fx.zwaarte;
  nadaCtx.dispersie = fx.dispersie;
  nadaCtx.iridescentie = fx.iridescentie;
  nadaCtx.caustics = fx.caustics;
  nadaCtx.klank = fx.klank;
  nadaCtx.inversie = fx.inversie;
  nadaCtx.caleidoscoop = fx.caleidoscoop;
  nadaCtx.torsie = fx.torsie;
  nadaCtx.vortex = fx.vortex;
  nadaCtx.echos = fx.echos;
  nadaCtx.gloed = fx.gloed;
  nadaCtx.sterrenbloem = fx.sterrenbloem;
  nadaCtx.dhyanaAmt = fx.dhyanaAmt;
  nadaCtx.bhairaviAmt = fx.bhairaviAmt;
  const rec = eff.rec;
  nadaCtx.wSefirot = (holo.wSefirot !== null ? holo.wSefirot : (rec.wKern ?? 0.95)) * layerAudioGain('kern');
  nadaCtx.wYantra = (holo.wYantra !== null ? holo.wYantra : (rec.wHoofd ?? 1.0)) * layerAudioGain('hoofd');
  nadaCtx.wPerif = (holo.wPerif !== null ? holo.wPerif : (rec.wPerif ?? 0.85)) * layerAudioGain('perif');
  nadaCtx.wHorizon = (holo.wHorizon !== null ? holo.wHorizon : (rec.wHorizon ?? 0.72)) * layerAudioGain('horizon');
  nadaCtx.neuralAmt = customNeural !== null ? customNeural : (v.neuralAmt ?? 0.85);
  try {
    nada.updateContext(nadaCtx);
    if (worldChanged && typeof nada.nudge === 'function') nada.nudge('world', 1);
  } catch {}
}

function configureerVersie(versie, { reset = true, applyWorldDefaults = true } = {}) {
  // A hand-stepped Stuti name belongs to the world it was stepped in
  if (versie.id !== actieveVersie.id) manualStutiStep = -1;
  actieveVersie = versie;
  actieveCat = versie.cat || 'bron';
  autoWarp.phase = 0;
  autoWarp.nextVersie = null;
  autoWarp.lastTitle = versie.naam || '';
  metrics.versie = versie.id;
  stage.dataset.versie = versie.id;

  const catObj = CATEGORIEEN.find(c => c.id === actieveCat) || CATEGORIEEN[0];
  document.documentElement.style.setProperty('--cat-accent', catObj.accent);

  if (applyWorldDefaults) {
    // Pas wereld-eigen camera toe (Mandala voor klassiek 2D, Iso/Tempel voor 3D!)
    if (versie.camStart) {
      startCamTween(versie.camStart, reset ? 680 : 420);
    } else if (!versie.kind) {
      startCamTween({ yaw: 0.46, pitch: 0.28, roll: 0, zoom: 1.02, persp: 0.78, orbitSpeed: 0.15 }, reset ? 560 : 350);
    }
    // Pas wereld-eigen Lichtsmidse FX toe (of terug op 0 voor niet-Lichtsmidse werelden)
    if (versie.fx) {
      fx = { ...FX_DEFAULTS, ...versie.fx, kwaliteit: fx.kwaliteit };
    } else {
      fx = { ...FX_DEFAULTS, kwaliteit: fx.kwaliteit };
    }
    // Sparkling Flowers: the user's own choice sticks across worlds; otherwise the Flowers worlds bloom by themselves
    if (userFlora !== null) {
      fx.sterrenbloem = userFlora;
    } else if (typeof versie.fx?.sterrenbloem !== 'number') {
      fx.sterrenbloem = floraDefaultFor(versie);
    }
    // Living Sacred Pantheon overlay: user choice persists across worlds
    if (userPantheon !== null) {
      fx.pantheon = userPantheon;
    } else if (typeof versie.fx?.pantheon !== 'number') {
      fx.pantheon = 0;
    }
    // Standalone Neon × Hexeosis Kinetic Tunnel element: user choice persists over every main form!
    if (userHexTunnel !== null) {
      fx.hexTunnelAmt = userHexTunnel.amt;
      fx.hexTunnelKind = userHexTunnel.kind;
    } else if (typeof versie.fx?.hexTunnelAmt !== 'number') {
      fx.hexTunnelAmt = 0;
    }
    // Dhyanalinga & Linga Bhairavi pronunciation: user choice persists across worlds, else follow world default
    if (userDhyana !== null) {
      fx.dhyanaAmt = userDhyana;
    } else if (typeof versie.fx?.dhyanaAmt !== 'number') {
      fx.dhyanaAmt = typeof versie.defaultDhyana === 'number' ? versie.defaultDhyana : 0;
    }
    if (userBhairavi !== null) {
      fx.bhairaviAmt = userBhairavi;
    } else if (typeof versie.fx?.bhairaviAmt !== 'number') {
      fx.bhairaviAmt = typeof versie.defaultBhairavi === 'number' ? versie.defaultBhairavi : 0;
    }
    // Preserve any independent Color Palette chosen by the user when switching Core 3D Forms!
    const preservedPalette = (mixer.paletteSource && mixer.paletteSource !== 'wereld') ? mixer.paletteSource : null;
    if (versie.mixerStart) {
      mixer = { ...MIXER_DEFAULTS, ...versie.mixerStart };
    } else {
      mixer = { ...MIXER_DEFAULTS };
    }
    if (preservedPalette) mixer.paletteSource = preservedPalette;
    // Showcase worlds bring their own line character and fluid, unless the user already chose one (for example in the Main Menu).
    if (!userLineChoice) {
      const worldLine = VALID_LINE_STYLES.has(versie.defaultLineStyle) ? versie.defaultLineStyle : null;
      if (worldLine) {
        applyLineStylePreset(worldLine);
        lineFromWorld = true;
      } else if (lineFromWorld) {
        applyLineStylePreset('nalicht');
        lineFromWorld = false;
      }
    }
    if (!userLineColorChoice) {
      if (versie.defaultLineColorAlgo) {
        style.lineColorAlgo = versie.defaultLineColorAlgo;
        style.lineColorQuant = versie.defaultLineColorQuant || 'smooth';
        lineColorFromWorld = true;
        if (typeof syncHomeLineAlgoUI === 'function') syncHomeLineAlgoUI();
      } else if (lineColorFromWorld) {
        style.lineColorAlgo = 'uit';
        style.lineColorQuant = 'smooth';
        lineColorFromWorld = false;
        if (typeof syncHomeLineAlgoUI === 'function') syncHomeLineAlgoUI();
      }
    }
    if (!userFluidChoice) {
      const worldFluid = versie.defaultFluidMode && FLUID_PRESETS[versie.defaultFluidMode] ? versie.defaultFluidMode : null;
      if (worldFluid) {
        applyFluidPreset(worldFluid);
        fluidFromWorld = true;
      } else if (fluidFromWorld) {
        applyFluidPreset('uit');
        fluidFromWorld = false;
      }
    }
    // Pas optionele wereld-eigen metallic achtergrond toe (bijv. IJzerwerk-categorie), tenzij de gebruiker zelf een metaal koos!
    if (!userMetalChoice) {
      const metalStart = versie.metalStart || (versie.defaultMetalMode ? { mode: versie.defaultMetalMode } : null);
      if (metalStart && METAL_PRESETS[metalStart.mode]) {
        const mp = METAL_PRESETS[metalStart.mode];
        style.metalMode = metalStart.mode;
        style.metalTexture = metalStart.tex || mp.tex;
        style.metalAmt = metalStart.amt ?? mp.amt;
        style.metalRough = mp.rough;
        style.metalContrast = mp.contrast;
        style.metalSpeed = mp.speed;
        style.metalSpan = mp.span;
        style.metalGeomLink = mp.geomLink;
        style.metalScale = mp.scale;
        style.metalPhase = mp.phase;
      } else if (style.metalMode !== 'uit') {
        style.metalMode = 'uit';
        style.metalAmt = 0.0;
      }
    }
    // Reset diepe shader-overrides bij wereldwissel (prompt-patch legt nieuwe waarden er daarna weer bovenop)
    deep = { ...DEEP_DEFAULTS };
    // Reset individuele laag-gewichten naar recept van de wereld; tenzij Vergrendel aan staat volgen ook de keuzes de nieuwe wereld
    if (!lockLayers) {
      holo.kern = 'preset';
      holo.periferie = 'preset';
      holo.horizon = 'preset';
      holo.bliksem = false;
    }
    holo.wSefirot = null;
    holo.wYantra = null;
    holo.wPerif = null;
    holo.wHorizon = null;
  }

  actiefPalet = pasPaletToe(resolvePalette(versie, reset ? 0 : elapsed));
  tagEl.textContent = bouwMetaTag(versie, reset ? 0 : elapsed);
  syncHorizonAssets(versie);
  renderer?.resetHistory();

  if (reset) {
    elapsed = 0;
    doneSent = false;
    metrics.done = false;
    metrics.phases = [];
  }
  updateStudioUI();
  ensureLoopRunning();
  requestRender();
}

// =========================================================================
// UNIVERSELE RUST-WASM 3D GEOMETRIE-DISPATCHER (100% ECHTE 3D, GEEN PLATTE SCHIJVEN!)
// =========================================================================
const Z_UP_GODS = new Set(['shakti', 'kali', 'brahma', 'lakshmi', 'durga', 'vishnu', 'saraswati', 'surya']);
const Z_UP_BRON = new Set(['sriyantra', 'girih']);

function turntableForVersie(v) {
  if (!v) return 'y';
  if (v.kind === 'tempel' || v.kind === 'bloem' || v.kind === 'tibet') return 'z';
  if (v.kind === 'god' && Z_UP_GODS.has(v.geoId)) return 'z';
  if (Z_UP_BRON.has(v.id)) return 'z';
  return 'y';
}

function sculptModeForVersie(v) {
  if (!v) return 0;
  if (v.id === 'oogwording' || v.id === 'kosmos24' || v.id === 'hologram' || v.id === 'sefirot') return 1; // Riemann-sfeer
  if (v.id === 'hypertorus' || v.id === 'alchemie') return 2; // 3D Clifford-torus
  if (v.id === 'kathedraal' || v.id === 'naraka' || v.id === 'vajra') return 4; // Kathedraalgewelf
  return 0; // Dubbel 3D Meru-kristal met stutten
}

// Zero-GC camera scratch: wasm.setCamera reads every field synchronously and keeps no reference,
// so one reusable object replaces the per-call `{ ...cam, turntable }` spreads in the render loop.
const camScratch = {};
function camWithTurntable(baseCam, turntable) {
  Object.assign(camScratch, baseCam);
  camScratch.turntable = turntable;
  return camScratch;
}

// VERSIES lookup without a per-frame closure from Array.find
const versieById = new Map(VERSIES.map(x => [x.id, x]));

// Zero-GC option bags for the geometry builders in the render loop. Every builder reads its
// options synchronously and keeps no reference, so one object per kind is refilled before each
// call. Each helper writes every field, so nothing lingers from the previous call.
const yantraBag = { rot: 0, scale: 1, weight: 1, append: false };
function yOpts(rot, scale, weight, append = false) {
  yantraBag.rot = rot;
  yantraBag.scale = scale;
  yantraBag.weight = weight;
  yantraBag.append = append;
  return yantraBag;
}
const liftBag = { mode: 0, reliefAmp: 0, zPlane: 0, radialInnerMask: 0, torsionRad: 0, hyperAngle: 0 };
function liftOpts(mode, reliefAmp, torsionRad, hyperAngle) {
  liftBag.mode = mode;
  liftBag.reliefAmp = reliefAmp;
  liftBag.torsionRad = torsionRad;
  liftBag.hyperAngle = hyperAngle;
  return liftBag;
}
// Shared by every wasm.bouw* builder; each one only reads the fields it knows.
const geoBag = { peripheryMode: false, append: false, scale: 1, weight: 1, zOffset: 0, torsionRad: 0, hyperAngle: 0 };
function geoOpts(scale, weight, torsionRad = 0, hyperAngle = 0, zOffset = 0, peripheryMode = false, append = false) {
  geoBag.scale = scale;
  geoBag.weight = weight;
  geoBag.torsionRad = torsionRad;
  geoBag.hyperAngle = hyperAngle;
  geoBag.zOffset = zOffset;
  geoBag.peripheryMode = peripheryMode;
  geoBag.append = append;
  return geoBag;
}
const duoBag = { tau: 0.45, nA: 16, nB: 12, weight: 0.08, scale: 0.92 };
function duoOpts(tau, nA, nB, weight) {
  duoBag.tau = tau;
  duoBag.nA = nA;
  duoBag.nB = nB;
  duoBag.weight = weight;
  return duoBag;
}
const synBag = { maxBruggen: 260, minDist: 0.04, maxDist: 0.28, weight: 0.24, twist: 0 };
function synOpts(maxBruggen, maxDist, weight) {
  synBag.maxBruggen = maxBruggen;
  synBag.maxDist = maxDist;
  synBag.weight = weight;
  return synBag;
}
const echoBag = { count: 0, scaleStep: 0.618, twistRad: 0.24, fade: 0.68 };
function echoOpts(count, scaleStep, twistRad) {
  echoBag.count = count;
  echoBag.scaleStep = scaleStep;
  echoBag.twistRad = twistRad;
  return echoBag;
}

function bouwVormInSlot(vormId, simT, slot, baseCam, scale = 0.96, weight = 1.0, torsionRad = 0, hyperAngle = 0) {
  wasm.clearSlot(slot);

  // 1. One of the 24 yantras directly: sculpted in Rust into a true 3D Meru crystal
  if (vormId.startsWith('yantra-')) {
    const id = Number(vormId.slice(7));
    wasm.setCamera(camWithTurntable(baseCam, 'y'));
    clear2DBuf(bufTmp2D);
    bouwYantra(id, simT * 0.85, bufTmp2D, yOpts(simT * 0.04, scale, weight));
    wasm.lift2DToSlot(bufTmp2D, slot, liftOpts(0, 0.56, torsionRad, hyperAngle));
    return;
  }

  // 2. Look up in VERSIES and use this form's own 3D axis (so mixed forms never lie on their back)
  const v = versieById.get(vormId);
  if (!v) return;
  wasm.setCamera(camWithTurntable(baseCam, turntableForVersie(v)));

  if (v.kind === 'tempel') {
    wasm.bouwTempel(slot, v.geoId, simT, geoOpts(scale, weight, torsionRad, hyperAngle));
    return;
  }
  if (v.kind === 'dimensie') {
    wasm.bouwDimensie(slot, v.geoId, simT, geoOpts(scale, weight, torsionRad, hyperAngle));
    return;
  }
  if (v.kind === 'god') {
    wasm.bouwGod(slot, v.geoId, simT, geoOpts(scale, weight, torsionRad, hyperAngle));
    return;
  }
  if (v.kind === 'bloem') {
    wasm.bouwBloem(slot, v.geoId, simT, geoOpts(scale, weight, torsionRad, hyperAngle));
    return;
  }
  if (v.kind === 'ijzerwerk') {
    wasm.bouwIJzerwerk(slot, v.geoId, simT, geoOpts(scale, weight, torsionRad, hyperAngle));
    return;
  }
  if (v.kind === 'tibet' && wasm.heeftTibet) {
    const scratchSlot = slot === SLOT_MIX_B ? SLOT_MIX_OUT : SLOT_MIX_B;
    wasm.bouwTibet(slot, scratchSlot, v.geoId, simT, geoOpts(scale, weight, torsionRad, hyperAngle));
    return;
  }
  if (v.id === 'itjing' || v.id === 'sriyantra' || v.id === 'girih' || v.id === 'indrasnet') {
    wasm.bouwBron3D(slot, v.id, simT * 0.92, geoOpts(scale, weight, torsionRad, hyperAngle));
    return;
  }
  if (v.id === 'sefirot') {
    wasm.bouwSefirot3D(slot, 'tiferet', 0.0, simT * 0.9, geoOpts(scale, weight, torsionRad, hyperAngle));
    return;
  }

  // Overige Bron-werelden: echte 3D volumetrische sculptuur van Yantra A
  clear2DBuf(bufTmp2D);
  bouwYantra(v.yantraA || 1, simT * 0.85, bufTmp2D, yOpts(simT * 0.04, scale, weight));
  wasm.lift2DToSlot(bufTmp2D, slot, liftOpts(sculptModeForVersie(v), 0.56, torsionRad, hyperAngle));
}

function bouwLegendarischeLaag2D(soort, simT, outBuf, { peripheryMode = false, weight = 1.0 } = {}) {
  outBuf.segCount = 0;
  outBuf.cirCount = 0;
  if (soort === 'uit') return;
  if (soort === 'itjing') {
    bouwITjingQ6(simT, outBuf, { scale: peripheryMode ? 1.02 : 0.98, weight, ringOnly: peripheryMode, includeCube: !peripheryMode });
  } else if (soort === 'sriyantra') {
    bouwSriYantra(simT, outBuf, { scale: peripheryMode ? 1.00 : 0.96, weight, peripheryMode, includeBhupura: true });
  } else if (soort === 'girih') {
    bouwGirihKoepel(simT, outBuf, { scale: peripheryMode ? 1.02 : 0.98, weight, peripheryMode });
  } else if (soort === 'indrasnet') {
    bouwIndrasNet(simT, outBuf, { scale: peripheryMode ? 1.02 : 0.98, weight, peripheryMode });
  } else if (soort === 'alle4') {
    bouwITjingQ6(simT * 0.9, outBuf, { scale: 1.04, weight: weight * 0.44, ringOnly: true, includeCube: false, append: false });
    bouwSriYantra(simT * 0.85, outBuf, { scale: 0.94, weight: weight * 0.36, peripheryMode: true, includeBhupura: true, append: true });
    bouwGirihKoepel(simT * 0.78, outBuf, { scale: 1.00, weight: weight * 0.34, peripheryMode: true, append: true });
    bouwIndrasNet(simT * 0.82, outBuf, { scale: 0.98, weight: weight * 0.36, peripheryMode: true, append: true });
  }
}

// Last values written to the DOM: skip style writes when nothing changed (no style recalc per frame)
let lastBrandOpacity = '';
let lastTagOpacity = -1;
function setBrandOpacity(val) {
  if (val !== lastBrandOpacity) { lastBrandOpacity = val; brandEl.style.opacity = val; }
}
function setTagOpacity(num) {
  // Compare in thousandths first, so the string is only built when the value really changes.
  const milli = Math.round(num * 1000);
  if (milli !== lastTagOpacity) { lastTagOpacity = milli; tagEl.style.opacity = (milli / 1000).toFixed(3); }
}

function renderLogo(t, duur) {
  if (!holo.toonLogo) {
    // Logo off: after the fade-in has settled these writes are pure no-ops, so skip them
    setBrandOpacity('0');
    setTagOpacity(smooth((t - 0.35) / 0.75) * 0.84);
    return;
  }
  const eyeStart = duur * 0.44;
  const eyeProg = smooth((t - eyeStart) / 1.35);
  const irisProg = smooth((t - (eyeStart + 0.45)) / 0.95);
  const iProg = smooth((t - (eyeStart + 0.85)) / 0.72);
  const wordProg = smooth((t - (eyeStart + 1.25)) / 0.85);
  const satProg = smooth((t - (eyeStart + 1.35)) / 0.45);
  const chitProg = smooth((t - (eyeStart + 1.52)) / 0.45);
  const anandaProg = smooth((t - (eyeStart + 1.70)) / 0.48);
  const tagProg = smooth((t - (eyeStart + 1.95)) / 0.65);

  setBrandOpacity(eyeProg > 0.001 ? '1' : '0');
  outerArc.style.strokeDashoffset = String(lenOuter * (1 - easeOutCubic(eyeProg)));
  outerArc.style.opacity = String(clamp(eyeProg * 1.4));
  innerArc.style.strokeDashoffset = String(lenInner * (1 - easeOutCubic(clamp((eyeProg - 0.12) / 0.88))));
  innerArc.style.opacity = String(0.45 * clamp((eyeProg - 0.12) * 1.6));
  poles.forEach(p => { p.style.opacity = String(clamp((eyeProg - 0.55) / 0.45)); });
  irisRing.style.strokeDashoffset = String(lenIris * (1 - easeOutCubic(irisProg)));
  irisRing.style.opacity = String(0.82 * irisProg);
  irisTicks.style.opacity = String(0.55 * clamp((irisProg - 0.25) / 0.75));
  irisTicks.style.transform = `rotate(${(1 - irisProg) * -18}deg)`;
  eyeI.style.opacity = String(iProg);
  eyeI.style.transform = `scale(${0.86 + 0.14 * easeOutCubic(iProg)})`;
  eyeBindu.style.opacity = String(0.85 * iProg + 0.15 * Math.sin(t * 3.2) * iProg);

  const lift = (1 - easeOutCubic(eyeProg)) * 10;
  const plxShiftX = -parallaxX * holo.parallax * 7;
  const plxShiftY = -parallaxY * holo.parallax * 5;
  eyeSvg.style.transform = `translate(${plxShiftX.toFixed(2)}px, ${(lift + plxShiftY).toFixed(2)}px)`;
  wordEl.style.opacity = String(wordProg);
  wordEl.style.transform = `translate(${(plxShiftX * 0.7).toFixed(2)}px, ${(((1 - easeOutCubic(wordProg)) * 12) + plxShiftY * 0.7).toFixed(2)}px)`;
  eSat.style.opacity = String(satProg);
  eChit.style.opacity = String(chitProg);
  eAnanda.style.opacity = String(anandaProg);
  setTagOpacity(tagProg * 0.78);
}

// =========================================================================
// HOOFD-RENDERLUS (1 UNIVERSELE PIPELINE VOOR ALLE 5 CATEGORIEËN & 4 LAGEN!)
// =========================================================================
let laatsteSefiraId = '';

// Pre-allocated per-frame objects: the renderer and the WASM bridge read these synchronously
// and never keep a reference, so reusing them removes all per-frame object churn.
const HYPER_PLANES = ['xw', 'yw', 'zw'];
const activeCam = {};
const CHAN_PERIF = [0, 0, 0, 1];
const CHAN_A = [1, 0, 0, 0];
const CHAN_B = [0, 1, 0, 0];
const CHAN_DUO = [0.45, 0.35, 0.55, 0];
const CHAN_SYN = [0.25, 0.25, 0.72, 0];
const CHAN_TREE = [0, 0, 1, 0];
const accumOpts = { dof: 0, focusZ: 0, lineStyle: '', lineWidth: 1, lineFlex: 0, lineGrain: 0, lineFlow: 0, time: 0 };
const drawOptsPerif = { scaleMul: 0.48, revealR: 0, sharpMix: 0.14, dofMul: 0.9 };
const drawOptsA = { scaleMul: 0.48, revealR: 0, sharpMix: 0 };
const drawOptsB = { scaleMul: 0.48, revealR: 0, sharpMix: 0 };
const drawOptsDuo = { scaleMul: 0.48, revealR: 0, sharpMix: 0 };
const drawOptsSyn = { scaleMul: 0.48, revealR: 0, sharpMix: 0.24 };
const drawOptsTree = { scaleMul: 0.48, revealR: 0, sharpMix: 0.30, dofMul: 0.65 };
const parallaxArr = [0, 0];
const cam4DArr = new Float32Array(4);
const styleDNA0Fallback = new Float32Array(4);
const styleDNA1Fallback = new Float32Array(4);
const fluidPointerCopy = { x: 0.5, y: 0.5, dx: 0, dy: 0, active: false };
const fluidGeoState = { archetype: 5, morphRate: 0, breath: 0, spin: 0.4 };
const fluidGeoShape = { curvature: 0, torsion: 0, camDragX: 0, camDragY: 0 };
const compOpts = {};

function fluidArchetypeFor(v) {
  if (!v) return 5;
  if (v.vorm === 'dhyanalinga') return 0;
  if (v.vorm === 'linga-bhairavi') return 1;
  if (v.vorm === 'dhyana-bhairavi-sangam') return 0.5;
  if (v.cat === 'tempels' || v.kind === 'tempel' || v.kind === 'ijzerwerk') return 2;
  if (v.cat === 'hexeosis' || v.cat === 'pxlpshr' || v.cat === 'dimensies' || v.cat === 'oneindig' || v.cat === 'lichtsmidse' || v.kind === 'dimensie') return 3;
  if (v.kind === 'master') {
    if (v.geoId === 'entangled' || v.geoId === 'lomas' || v.geoId === 'nervous') return 4;
    if (v.geoId === 'horsthuis' || v.geoId === 'quayola' || v.geoId === 'griggs') return 2;
    return 3;
  }
  if (v.cat === 'bloemen' || v.kind === 'bloem') return 4;
  return 5;
}

function tekenFrame(t, dt = 0.016) {
  if (!wasm) return;
  const v = actieveVersie;
  const duur = v.duur;
  const u = clamp(t / duur);

  if (u < 0.22) setPhase('bindu');
  else if (u < 0.50) setPhase('fusie');
  else if (u < 0.74) setPhase('synthese');
  else if (u < 0.96) setPhase('hold');
  else setPhase('done');

  // Deep Algorithmic Music Reactor + Sovereign Sandhi Field (Para -> Pasyanti -> Madhyama -> Vaikhari) + Neural Brain
  const musicFrame = musicReactor ? musicReactor.sample(paused ? 0 : dt) : null;
  const musicOn = !!(musicFrame && musicFrame.active);
  const autoOn = !!(autoDirector && autoDirector.isActive());
  const sandhiState = sandhiField.step(paused ? 0 : dt, { music: musicFrame, autoActive: autoOn, paused });
  lastSandhiState = sandhiState;
  const paniniManualOn = holo.horizon === 'panini-sutra';
  const lineAlgoOn = !!(style.lineColorAlgo && style.lineColorAlgo !== 'uit');
  const ekatvaManualOn = !!(v.ekatvaSolo || (HORIZON_MODE_MAP[holo.horizon] >= 73.5));
  if (ekatvaManualOn && !neuralBrain) ensureNeuralBrain();
  const neuralOut = (neuralBrain && (musicOn || autoOn || paniniManualOn || lineAlgoOn || ekatvaManualOn))
    ? neuralBrain.step(paused ? 0 : dt, musicFrame, { autoActive: autoOn, lineAlgoActive: lineAlgoOn, ekatvaActive: ekatvaManualOn, vak: sandhiState.vak, callbacks: neuralBrainCallbacks })
    : null;
  if (autoOn && !paused) {
    autoDirector.step(dt, musicFrame, autoDirectorCallbacks);
  }
  const nowUi = performance.now();
  if (musicOn && nowUi - lastMusicUiMs > 50) {
    lastMusicUiMs = nowUi;
    syncMusicMetersUI(musicFrame, neuralOut);
  }
  if (nowUi - lastWhisperUiMs > 120) {
    lastWhisperUiMs = nowUi;
    syncPaniniWhisperUI(sandhiState, neuralOut);
  }

  // Zachte ademhaling + parallax (bevroren tijdens 3D-slepen)
  if (!dragActive) {
    const breathX = Math.sin(t * 0.34) * 0.20;
    const breathY = Math.cos(t * 0.26) * 0.16;
    parallaxX += ((pointerTargetX + breathX) - parallaxX) * 0.08;
    parallaxY += ((pointerTargetY + breathY) - parallaxY) * 0.08;
    // Traagheid na 3D-sleep uitdempen
    if (Math.abs(dragVelYaw) > 1e-4 || Math.abs(dragVelPitch) > 1e-4) {
      cam.yaw += dragVelYaw;
      cam.pitch = clamp(cam.pitch + dragVelPitch, -1.52, 1.52);
      dragVelYaw *= 0.90;
      dragVelPitch *= 0.90;
      scheduleSpaceUI();
    }
  }

  // Bewegingswet uit de eigenschappen-menger
  const eff = resolveEffectiveLayers(v, frameLayers);
  const baseSimT = t * 0.85 * holo.tempo * (math.primeClock || 1.0);
  const motion = pasBewegingswetToe(mixer.motionLaw, baseSimT);
  const simT = motion.tMod;

  // Effectieve 3D-camera voor dit frame met echte 3D muis-parallax (alle lagen draaien star mee!)
  const turntable = turntableForVersie(v);
  // Voor het levende Tibetaanse pantheon schommelt de baan heroïsch voor het gezicht langs
  // (zodat personages nooit 50 seconden met hun rug naar je toe staan; vrij 360° slepen blijft werken).
  const orbitYaw = (!reduced && cam.orbitSpeed > 0.001)
    ? (v.kind === 'tibet' ? 0.52 * Math.sin(t * cam.orbitSpeed * 0.65) : t * cam.orbitSpeed * 0.42)
    : 0;
  const pAmp = holo.parallax;
  // Reused per frame (zero GC): copy cam, then override the animated fields
  Object.assign(activeCam, cam);
  const phiRatio = (math.phi || 1.6180339887) / 1.6180339887;
  if (Math.abs(phiRatio - 1) > 0.002) {
    activeCam.relief = clamp(cam.relief * Math.pow(phiRatio, 1.45), 0.05, 3.2);
    activeCam.zoom = clamp(cam.zoom * (0.72 + 0.28 * phiRatio), 0.35, 3.2);
  }
  activeCam.turntable = turntable;
  activeCam.yaw = cam.yaw + orbitYaw + motion.extraYaw + parallaxX * 0.055 * pAmp
    + (musicOn ? Math.sin(musicFrame.barPhase * Math.PI * 2) * 0.14 * musicFrame.energy : 0);
  activeCam.pitch = clamp(cam.pitch + motion.extraPitch + parallaxY * 0.038 * pAmp
    + (musicOn ? (musicFrame.mid - 0.35) * 0.12 : 0), -1.55, 1.55);
  if (musicOn) {
    const breakdownZoom = musicFrame.section === 'breakdown' ? -0.08 : 0;
    activeCam.zoom = clamp(activeCam.zoom * (1.0 + musicFrame.sub * 0.10 + musicFrame.kickPulse * 0.07 + musicFrame.dropPulse * 0.12 + breakdownZoom), 0.35, 3.2);
    activeCam.relief = clamp(activeCam.relief * (1.0 + musicFrame.lowMid * 0.24 + musicFrame.dropPulse * 0.30), 0.05, 3.2);
  }
  activeCam.hyperPlane = cam.dimFlow ? HYPER_PLANES[Math.floor(t * 0.18) % 3] : cam.hyperPlane;
  const geomSandhi = (neuralOut && neuralOut.panini && neuralOut.panini.geomSandhi)
    ? neuralOut.panini.geomSandhi
    : (neuralBrain && holo.horizon === 'panini-sutra' ? neuralBrain.getOutput().panini.geomSandhi : null);
  const pranaBreath = (sandhiState.prana - 0.5) * 0.085;
  const ABEX_MODE_MAP = { kandinsky: 69.0, dekooning: 70.0, pollock: 71.0, rothko: 72.0, richter: 73.0 };
  const abexActiveAmt = (style.abexStyle && style.abexStyle !== 'uit') ? clamp(style.abexAmt || 0, 0, 1) : 0;
  let abexTorsion = 0, abexHyper = 0;
  if (abexActiveAmt > 0.01) {
    const k = style.abexStyle;
    if (k === 'kandinsky' || k === 'auto') {
      abexTorsion = Math.sin(simT * 0.92) * 0.22 * abexActiveAmt;
      abexHyper = Math.cos(simT * 0.64) * 0.28 * abexActiveAmt;
    } else if (k === 'dekooning') {
      abexTorsion = (Math.sin(simT * 1.65) + 0.5 * Math.cos(simT * 2.7)) * 0.34 * abexActiveAmt;
      abexHyper = Math.sin(simT * 1.12) * 0.36 * abexActiveAmt;
    } else if (k === 'pollock') {
      abexTorsion = (Math.sin(simT * 2.4) * Math.cos(simT * 1.7)) * 0.42 * abexActiveAmt;
      abexHyper = Math.sin(simT * 3.1) * 0.26 * abexActiveAmt;
    } else if (k === 'rothko') {
      abexTorsion = Math.sin(simT * 0.26) * 0.09 * abexActiveAmt;
      abexHyper = Math.sin(simT * 0.19) * 0.14 * abexActiveAmt;
    } else if (k === 'richter') {
      abexTorsion = Math.sin(simT * 0.58) * 0.20 * abexActiveAmt;
      abexHyper = Math.cos(simT * 0.41) * 0.32 * abexActiveAmt;
    }
  }
  const extraTorsionRad = (fx.torsie * Math.PI / 180) + motion.extraTorsion
    + pranaBreath + abexTorsion
    + (geomSandhi ? geomSandhi.torsionBias * (0.28 + 0.52 * sandhiState.vak) : 0)
    + (musicOn ? (musicFrame.bass * 0.42 + Math.sin(musicFrame.beatPhase * Math.PI * 2) * 0.16 * musicFrame.energy) : 0);
  const hyperAngle = (cam.hyperW > 0.001 ? t * cam.hyperW * 0.72 : 0) + motion.extraHyperW + abexHyper
    + (geomSandhi ? geomSandhi.curvatureBias * 0.55 : 0)
    + (musicOn ? (musicFrame.mid * 0.55 + musicFrame.harmonicChange * 0.48) : 0);

  // Upload camera, mathematical constants & Fluid Line Warp (Auto Mode keeps lines razor-sharp; manual slider keeps full range!)
  wasm.setCamera(activeCam);
  wasm.setMath(math);
  const effMetaFlow = style.fluidMode !== 'uit'
    ? (autoOn ? Math.min(style.metaFlow || 0, 0.02) : clamp(style.metaFlow || 0, 0, 1))
    : 0;
  wasm.setMetaFlow(style.fluidMode, effMetaFlow, simT);

  // Live Sefira + Palet + Veld-Resonantie
  const activeSefira = (eff.kern !== 'uit' && eff.kern !== 'bindu') ? actieveSefiraOpTijd(eff.kern, t) : null;
  if (activeSefira && activeSefira.id !== laatsteSefiraId) {
    laatsteSefiraId = activeSefira.id;
    actiefPalet = pasPaletToe(resolvePalette(v, t));
    tagEl.textContent = bouwMetaTag(v, t);
  }

  const fieldVersie = (mixer.fieldSource && mixer.fieldSource !== 'wereld')
    ? (versieById.get(mixer.fieldSource) || v)
    : v;

  let symOrder = math.symOverride >= 3 ? math.symOverride : fieldVersie.symOrder;
  let neuralSeed = deep.neuralSeed !== null ? deep.neuralSeed : fieldVersie.neuralSeed;
  let neuralAmt = customNeural !== null ? customNeural : v.neuralAmt;
  let sharpMix = deep.sharpMix !== null ? deep.sharpMix : v.sharpMix;

  if ((v.id === 'hologram' || v.id === 'sefirot') && activeSefira && mixer.fieldSource === 'wereld') {
    if (math.symOverride < 3) symOrder = activeSefira.symOrder;
    if (deep.neuralSeed === null) neuralSeed = activeSefira.neuralSeed;
    if (deep.sharpMix === null) sharpMix = activeSefira.sharpMix;
  }

  let idA = customA || v.yantraA || 1;
  let idB = customB || v.yantraB || 12;
  if (v.id === 'kosmos24' && !customA && !customB) {
    const paar = kiesKosmosPaar(kosmosIdx);
    idA = paar.a;
    idB = paar.b;
    if (math.symOverride < 3 && mixer.fieldSource === 'wereld') symOrder = paar.sym;
    neuralSeed = v.neuralSeed + kosmosIdx * 0.07;
  }

  // Ruime revealR zodat 3D-tempels, ingezoomde vormen en 16:9 breedbeeld NOOIT worden afgeknipt!
  const revealA = (isStudio && t > 1.8) ? 3.4 : (0.12 + 3.25 * easeOutCubic(clamp(t / 2.0)));
  const revealB = (isStudio && t > 2.2) ? 3.4 : (0.08 + 3.25 * easeOutCubic(clamp((t - 0.55) / 2.1)));
  const weightA = isStudio ? Math.max(0.65, smooth(t / 0.55)) : smooth(t / 0.70);
  const weightB = isStudio ? Math.max(0.55, smooth((t - 0.25) / 0.75)) : smooth((t - 0.55) / 1.0);

  wasm.clearSlot(SLOT_A);
  wasm.clearSlot(SLOT_B);
  wasm.clearSlot(SLOT_DUO);
  wasm.clearSlot(SLOT_TREE);
  wasm.clearSlot(SLOT_PERIF);
  wasm.clearSlot(SLOT_MIX_B);
  clear2DBuf(bufC);
  clear2DBuf(bufSyn);
  clearLingaBuf(bufLingaA);
  clearLingaBuf(bufLingaB);
  clearLingaBuf(bufLingaPerif);
  let warpFactor = 0;
  let warpNextPalet = null;

  // Resolve the active Linga Bhairavi Stuti resonance (drives chakra ring pulse & whispered invocation)
  const audioTelPre = nada !== null ? nada.getTelemetry() : null;
  let activeStutiChakra = 4;
  if (audioTelPre && audioTelPre.active && audioTelPre.preset === 'bhairavi-stuti' && Number.isFinite(audioTelPre.stutiChakra)) {
    activeStutiChakra = audioTelPre.stutiChakra;
  } else if (manualStutiStep >= 0) {
    activeStutiChakra = getStutiCycleEntry(manualStutiStep).chakra;
  } else {
    activeStutiChakra = resolveStutiForContext(nadaCtx).chakra;
  }

  let exposure = 0.92;
  const binduGlow = smooth(t / 0.55) * (1 - smooth((t - 1.2) / 1.4));

  // =========================================================================
  // LAAG 0 · KERN (Echte 3D Etz Chaim driepijler-levensboom / Bindu in Rust WASM!)
  // =========================================================================
  if (eff.wKern > 0.01 && eff.kern !== 'uit') {
    if (eff.kern === 'bindu') {
      wasm.setCamera(activeCam);
      wasm.bouwBindu(SLOT_TREE, simT, geoOpts(1, eff.wKern, extraTorsionRad, hyperAngle));
    } else if (activeSefira) {
      const bliksemVoortgang = holo.bliksem ? ((t * 0.46) % BLIKSEM_VOLGORDE.length) / (BLIKSEM_VOLGORDE.length - 1) : 0.0;
      // Sefirot 3D is Y-up (Keter boven, Malkuth onder); op Z-up werelden blijft hij rechtop in 3D staan!
      wasm.setCamera(camWithTurntable(activeCam, 'y'));
      wasm.bouwSefirot3D(SLOT_TREE, activeSefira.id, bliksemVoortgang, simT * 0.9,
        geoOpts(0.92, 0.96 * eff.wKern * weightA, extraTorsionRad * 0.5, hyperAngle * 0.5));
      wasm.setCamera(activeCam);
    }
  }

  // =========================================================================
  // LAAG 1 · HOOFDVORM (Alle 6 categorieën in echte volumetrische 3D Rust!)
  // =========================================================================
  const wH = eff.wHoofd;
  let tibetBuilt = false;
  let drawMixSlotB = false;
  if (wH > 0.01) {
    if (customA && customB) {
      wasm.setCamera(camWithTurntable(activeCam, 'y'));
      clear2DBuf(bufTmp2D);
      bouwYantra(customA, simT * 0.85, bufTmp2D, yOpts(simT * 0.045, 0.98, 0.78 * wH * weightA));
      wasm.lift2DToSlot(bufTmp2D, SLOT_A, liftOpts(0, 0.56, extraTorsionRad, hyperAngle));

      clear2DBuf(bufTmp2D);
      bouwYantra(customB, simT * 0.82, bufTmp2D, yOpts(-simT * 0.04, 0.94, 0.74 * wH * weightB));
      wasm.lift2DToSlot(bufTmp2D, SLOT_B, liftOpts(1, 0.54, extraTorsionRad, hyperAngle));

      wasm.duoprisma4D(SLOT_A, SLOT_B, SLOT_DUO, duoOpts(0.45 + simT * 0.17, 15, 12, 0.08 * wH * weightB));
      bouwSynapsen(wasm.view(SLOT_A), wasm.view(SLOT_B), bufSyn, synOpts(90, 0.22, 0.14 * wH * weightB));
    } else if (v.kind === 'tibet' && wasm.heeftTibet) {
      // Levend 3D Tibetaans-Boeddhistisch pantheon: Rust vult zowel Kanaal A (personage) als Kanaal B (rijdier/wapens/acties)!
      wasm.setCamera(camWithTurntable(activeCam, 'z'));
      wasm.bouwTibet(SLOT_A, SLOT_B, v.geoId, simT,
        geoOpts(0.98, 0.98 * wH * weightA, extraTorsionRad, hyperAngle));
      tibetBuilt = true;
      exposure = 1.02;
    } else if (v.vorm === 'dhyanalinga' || v.vorm === 'linga-bhairavi' || v.vorm === 'dhyana-bhairavi-sangam') {
      const lOpts = {
        scale: 0.98,
        weight: 0.98 * wH * weightA,
        torsionRad: extraTorsionRad,
        hyperAngle,
        curvature: math.curvature,
        stutiChakra: activeStutiChakra,
      };
      if (v.vorm === 'dhyanalinga') {
        bouwDhyanalinga3D(simT, bufLingaA, bufLingaB, activeCam, { ...lOpts, pronunciation: Math.max(0.75, fx.dhyanaAmt || 0.92) });
        if (fx.bhairaviAmt > 0.02) {
          bouwLingaBhairavi3D(simT, bufLingaA, bufLingaB, activeCam, { ...lOpts, pronunciation: fx.bhairaviAmt, weight: lOpts.weight * 0.85 });
        }
      } else if (v.vorm === 'linga-bhairavi') {
        bouwLingaBhairavi3D(simT, bufLingaA, bufLingaB, activeCam, { ...lOpts, pronunciation: Math.max(0.75, fx.bhairaviAmt || 0.95) });
        if (fx.dhyanaAmt > 0.02) {
          bouwDhyanalinga3D(simT, bufLingaA, bufLingaB, activeCam, { ...lOpts, pronunciation: fx.dhyanaAmt, weight: lOpts.weight * 0.82 });
        }
      } else {
        // Sacred Union (Sangam): Dhyanalinga stillness + Linga Bhairavi crimson fire interwoven in 3D
        bouwDhyanalinga3D(simT, bufLingaA, bufLingaB, activeCam, { ...lOpts, pronunciation: Math.max(0.45, fx.dhyanaAmt || 0.72), weight: lOpts.weight * 0.88 });
        bouwLingaBhairavi3D(simT, bufLingaA, bufLingaB, activeCam, { ...lOpts, pronunciation: Math.max(0.45, fx.bhairaviAmt || 0.72), weight: lOpts.weight * 0.90 });
      }
      exposure = 1.04;
    } else if (v.kind === 'master') {
      if (artistWorldsMod && typeof artistWorldsMod.bouwMasterWorld3D === 'function') {
        artistWorldsMod.bouwMasterWorld3D(v.geoId, simT, bufLingaA, bufLingaB, activeCam, {
          scale: 0.98,
          weight: 0.98 * wH * weightA,
          torsionRad: extraTorsionRad,
          hyperAngle,
          curvature: math.curvature,
          symOrder,
          variantPhase: (neuralOut?.panini?.generation || 0) * 0.618 + simT * 0.08,
          musicEnergy: musicOn ? musicFrame.energy : 0,
          musicKick: musicOn ? musicFrame.kickPulse : 0,
        });
      } else {
        ensureArtistWorlds();
        wasm.setCamera(camWithTurntable(activeCam, 'y'));
        clear2DBuf(bufTmp2D);
        bouwYantra(idA, simT * 0.84, bufTmp2D, yOpts(simT * 0.04, 0.96, 0.72 * wH * weightA));
        wasm.lift2DToSlot(bufTmp2D, SLOT_A, liftOpts(1, 0.54, extraTorsionRad, hyperAngle));
      }
      exposure = 1.02;
    } else if (v.kind === 'tempel' || v.kind === 'dimensie' || v.kind === 'god' || v.kind === 'bloem' || v.kind === 'ijzerwerk') {
      // True 3D temples, ∞D spaces, Vedantic deities, 4D+ flowers & 3D ironwork. No flat 2D disc behind them.
      bouwVormInSlot(v.id, simT, SLOT_A, activeCam, 0.98, 0.98 * wH * weightA, extraTorsionRad, hyperAngle);
      exposure = (v.kind === 'tempel' || v.kind === 'ijzerwerk') ? 1.04 : 0.98;
    } else if (v.id === 'hologram' || v.id === 'sefirot') {
      const s = activeSefira || vindSefira('tiferet');
      wasm.setCamera(camWithTurntable(activeCam, 'y'));
      clear2DBuf(bufTmp2D);
      bouwYantra(s.yantraA, simT * 0.78, bufTmp2D, yOpts(simT * 0.035, 0.96, 0.64 * wH * weightA));
      wasm.lift2DToSlot(bufTmp2D, SLOT_A, liftOpts(1, 0.56, extraTorsionRad, hyperAngle));

      clear2DBuf(bufTmp2D);
      bouwYantra(s.yantraB, simT * 0.72, bufTmp2D, yOpts(-simT * 0.03, 0.90, 0.54 * wH * weightB));
      wasm.lift2DToSlot(bufTmp2D, SLOT_B, liftOpts(0, 0.52, extraTorsionRad, hyperAngle));

      wasm.duoprisma4D(SLOT_A, SLOT_B, SLOT_DUO, duoOpts(0.40 + simT * 0.14, 14, 10, 0.065 * wH * weightB));
      exposure = 0.88;
    } else if (v.id === 'itjing' || v.id === 'sriyantra' || v.id === 'girih' || v.id === 'indrasnet') {
      // Pure 3D Rust Bron-werelden (6D Q6 hyperkubus, 3D Maha Meru, 3D Muqarnas-koepel, 3D Indra's Net bol)!
      wasm.setCamera(camWithTurntable(activeCam, turntableForVersie(v)));
      wasm.bouwBron3D(SLOT_A, v.id, simT * 0.95,
        geoOpts(0.98, 0.98 * wH * weightA, extraTorsionRad, hyperAngle));
      exposure = 0.95;
    } else if (v.id === 'hypertorus') {
      wasm.setCamera(camWithTurntable(activeCam, 'y'));
      const seq = v.morphSeq;
      const segLen = 2.05;
      const idxFloat = (simT * 0.82) / segLen;
      const i0 = Math.floor(idxFloat) % seq.length;
      const i1 = (i0 + 1) % seq.length;
      const frac = idxFloat - Math.floor(idxFloat);
      bouwYantra(seq[i0], simT, bufC, yOpts(simT * 0.06, 0.98, 0.56 * wH * weightA));
      bouwYantra(seq[i1], simT + 0.4, bufMorph, yOpts(-simT * 0.05, 0.98, 0.56 * wH * weightA));
      morphYantras(bufC, bufMorph, smooth(clamp((frac - 0.25) / 0.55)), bufTmp2D);
      wasm.lift2DToSlot(bufTmp2D, SLOT_A, liftOpts(2, 0.56, extraTorsionRad, hyperAngle));

      clear2DBuf(bufTmp2D);
      bouwYantra(idB, simT * 0.9, bufTmp2D, yOpts(-simT * 0.08, 0.92, 0.64 * wH * weightB));
      wasm.lift2DToSlot(bufTmp2D, SLOT_B, liftOpts(1, 0.52, extraTorsionRad, hyperAngle));
      wasm.duoprisma4D(SLOT_A, SLOT_B, SLOT_DUO, duoOpts(0.55 + simT * 0.22, 15, 12, 0.07 * wH * weightB));
      exposure = 0.84;
    } else {
      // Alle overige Bron-fusies: echte 3D volumetrische sculpturen (Riemann-sfeer, Meru-kristal, Torus of Kathedraalgewelf!)
      wasm.setCamera(camWithTurntable(activeCam, 'y'));
      const modeA = sculptModeForVersie(v);
      const modeB = modeA === 1 ? 0 : 1;
      clear2DBuf(bufTmp2D);
      bouwYantra(idA, simT * 0.84, bufTmp2D, yOpts(simT * 0.04, 1.00, 0.76 * wH * weightA));
      wasm.lift2DToSlot(bufTmp2D, SLOT_A, liftOpts(modeA, 0.58, extraTorsionRad, hyperAngle));

      clear2DBuf(bufTmp2D);
      const mixC = v.yantraC ? smooth((t - 2.3) / 1.5) : 0;
      bouwYantra(idB, simT * 0.76, bufTmp2D, yOpts(-simT * 0.035, 0.92, (1 - mixC * 0.42) * 0.66 * wH * weightB));
      if (v.yantraC && mixC > 0.02) {
        bouwYantra(v.yantraC, simT * 0.80, bufTmp2D, yOpts(simT * 0.03, 0.94, mixC * 0.58 * wH, true));
      }
      wasm.lift2DToSlot(bufTmp2D, SLOT_B, liftOpts(modeB, 0.52, extraTorsionRad, hyperAngle));

      if (v.id !== 'alchemie' && v.id !== 'architectuur') {
        wasm.duoprisma4D(SLOT_A, SLOT_B, SLOT_DUO, duoOpts(0.40 + simT * 0.16, 15, 12, 0.08 * wH * weightB));
      }
      bouwSynapsen(wasm.view(SLOT_A), wasm.view(SLOT_B), bufSyn, synOpts(92, 0.21, 0.14 * wH * weightB));
      exposure = v.id === 'alchemie' ? 0.94 : 0.90;
    }

    // -----------------------------------------------------------------
    // VRIJE GROOTHEDEN-MENGER (100% in Rust WASM!): Kruis A met Tweede Grootheid B!
    // -----------------------------------------------------------------
    if (mixer.secondForm && mixer.secondForm !== 'geen' && mixer.mixWeight > 0.01) {
      const mw = mixer.mixWeight;
      bouwVormInSlot(mixer.secondForm, simT * 0.94, SLOT_MIX_B, activeCam,
        0.96, 0.92 * wH * weightB, -extraTorsionRad * 0.7, hyperAngle);
      wasm.setCamera(activeCam);

      if (mixer.mixMode === 'superpositie') {
        if (tibetBuilt) {
          wasm.scaleSlotWeight(SLOT_MIX_B, mw);
          drawMixSlotB = true;
          bouwSynapsen(wasm.view(SLOT_A), wasm.view(SLOT_MIX_B), bufSyn, synOpts(75, 0.22, 0.14 * mw * wH));
        } else {
          wasm.copySlot(SLOT_MIX_B, SLOT_B);
          wasm.scaleSlotWeight(SLOT_B, mw);
          bouwSynapsen(wasm.view(SLOT_A), wasm.view(SLOT_B), bufSyn, synOpts(75, 0.22, 0.14 * mw * wH));
        }
      } else if (mixer.mixMode === 'morph') {
        wasm.morph3D(SLOT_A, SLOT_MIX_B, SLOT_MIX_OUT, mw);
        wasm.copySlot(SLOT_MIX_OUT, SLOT_A);
      } else if (mixer.mixMode === 'duoprisma') {
        wasm.duoprisma4D(SLOT_A, SLOT_MIX_B, SLOT_DUO, duoOpts(0.35 + simT * 0.18, 18, 14, 0.12 * mw * wH));
        if (tibetBuilt) {
          wasm.scaleSlotWeight(SLOT_MIX_B, mw * 0.55);
          drawMixSlotB = true;
        } else {
          wasm.copySlot(SLOT_MIX_B, SLOT_B);
          wasm.scaleSlotWeight(SLOT_B, mw * 0.55);
        }
      } else if (mixer.mixMode === 'harmonie') {
        wasm.harmonieMod(SLOT_A, SLOT_MIX_B, SLOT_MIX_OUT, mw, simT);
        wasm.copySlot(SLOT_MIX_OUT, SLOT_A);
      }
    }

    // -----------------------------------------------------------------
    // SIMPLICITY -> COMPLEXITY YANTRA WARP (Ramin Color Braid philosophy):
    // Smoothly unfolds every Yantra out of a single pure primordial ring into full
    // multi-harmonic geometric complexity and back into austere stillness!
    // -----------------------------------------------------------------
    if ((v.simplicityWarp || style.lineStyle === 'color-braid') && !tibetBuilt && v.kind !== 'master' && v.vorm !== 'dhyanalinga' && v.vorm !== 'linga-bhairavi' && v.vorm !== 'dhyana-bhairavi-sangam') {
      const compCycle = 0.5 - 0.5 * Math.cos(simT * 0.52);
      const compFactor = smooth(clamp(compCycle * 1.15 - 0.05, 0, 1));
      clear2DBuf(bufTmp2D);
      // Build a pure primordial minimalist circle (64 crisp ring segments, r = 0.66)
      const ringSegs = 64;
      const rPrim = 0.66;
      for (let i = 0; i < ringSegs; i++) {
        const a0 = (i / ringSegs) * Math.PI * 2;
        const a1 = ((i + 1) / ringSegs) * Math.PI * 2;
        const off = bufTmp2D.segCount * 5;
        bufTmp2D.segBuf[off] = Math.cos(a0) * rPrim;
        bufTmp2D.segBuf[off + 1] = Math.sin(a0) * rPrim;
        bufTmp2D.segBuf[off + 2] = Math.cos(a1) * rPrim;
        bufTmp2D.segBuf[off + 3] = Math.sin(a1) * rPrim;
        bufTmp2D.segBuf[off + 4] = 1.05 * wH * weightA;
        bufTmp2D.segCount++;
      }
      wasm.lift2DToSlot(bufTmp2D, SLOT_MIX_B, liftOpts(0, 0.02, 0, 0));
      wasm.morph3D(SLOT_MIX_B, SLOT_A, SLOT_MIX_OUT, compFactor);
      wasm.copySlot(SLOT_MIX_OUT, SLOT_A);
      wasm.scaleSlotWeight(SLOT_B, compFactor * 0.92);
    }

    // -----------------------------------------------------------------
    // CONTINUOUS GEOMETRY WARP: seamlessly morph current 3D form into the next!
    // -----------------------------------------------------------------
    const warpCanRun = autoWarp.active && !singleFrameMode && !paused
      && (!mixer.secondForm || mixer.secondForm === 'geen');
    if (warpCanRun) {
      if (!autoWarp.nextVersie || autoWarp.nextVersie.id === v.id) {
        autoWarp.nextVersie = pickNextWarpVersie(v);
      }
      const nextV = autoWarp.nextVersie;
      if (nextV && nextV.id !== v.id) {
        autoWarp.phase += dt * autoWarp.speed;
        const totalCycle = autoWarp.holdSec + autoWarp.morphSec;
        if (autoWarp.phase > autoWarp.holdSec) {
          const linF = clamp((autoWarp.phase - autoWarp.holdSec) / autoWarp.morphSec, 0, 1);
          warpFactor = 0.5 - 0.5 * Math.cos(Math.PI * linF);
          const isCurrLinga = v.vorm === 'dhyanalinga' || v.vorm === 'linga-bhairavi' || v.vorm === 'dhyana-bhairavi-sangam' || v.kind === 'master';
          const isNextLinga = nextV.vorm === 'dhyanalinga' || nextV.vorm === 'linga-bhairavi' || nextV.vorm === 'dhyana-bhairavi-sangam' || nextV.kind === 'master';
          if (nextV.ekatvaSolo) {
            // Smoothly fade out wireframe lines as we dissolve into a Unified 4D Manifold
            wasm.scaleSlotWeight(SLOT_A, Math.max(0.01, 1 - warpFactor));
            if (isCurrLinga) {
              for (let i = 4; i < bufLingaA.segCount * 5; i += 5) bufLingaA.segBuf[i] *= (1 - warpFactor);
              for (let i = 4; i < bufLingaB.segCount * 5; i += 5) bufLingaB.segBuf[i] *= (1 - warpFactor);
              for (let i = 3; i < bufLingaA.cirCount * 4; i += 4) bufLingaA.cirBuf[i] *= (1 - warpFactor);
              for (let i = 3; i < bufLingaB.cirCount * 4; i += 4) bufLingaB.cirBuf[i] *= (1 - warpFactor);
            }
          } else if (isNextLinga) {
            if (isCurrLinga) {
              for (let i = 4; i < bufLingaA.segCount * 5; i += 5) bufLingaA.segBuf[i] *= (1 - warpFactor);
              for (let i = 4; i < bufLingaB.segCount * 5; i += 5) bufLingaB.segBuf[i] *= (1 - warpFactor);
              for (let i = 3; i < bufLingaA.cirCount * 4; i += 4) bufLingaA.cirBuf[i] *= (1 - warpFactor);
              for (let i = 3; i < bufLingaB.cirCount * 4; i += 4) bufLingaB.cirBuf[i] *= (1 - warpFactor);
            }
            const lOptsN = {
              scale: 0.98, weight: 0.98 * wH * weightA * warpFactor,
              torsionRad: extraTorsionRad, hyperAngle, curvature: math.curvature, stutiChakra: activeStutiChakra,
            };
            if (nextV.kind === 'master') {
              if (artistWorldsMod && typeof artistWorldsMod.bouwMasterWorld3D === 'function') {
                artistWorldsMod.bouwMasterWorld3D(nextV.geoId, simT, bufLingaA, bufLingaB, activeCam, {
                  ...lOptsN,
                  symOrder: nextV.symOrder || symOrder,
                  variantPhase: (neuralOut?.panini?.generation || 0) * 0.618 + simT * 0.08,
                  musicEnergy: musicOn ? musicFrame.energy : 0,
                  musicKick: musicOn ? musicFrame.kickPulse : 0,
                });
              } else {
                ensureArtistWorlds();
              }
            } else if (nextV.vorm === 'dhyanalinga') bouwDhyanalinga3D(simT, bufLingaA, bufLingaB, activeCam, { ...lOptsN, pronunciation: 0.92 });
            else if (nextV.vorm === 'linga-bhairavi') bouwLingaBhairavi3D(simT, bufLingaA, bufLingaB, activeCam, { ...lOptsN, pronunciation: 0.95 });
            else {
              bouwDhyanalinga3D(simT, bufLingaA, bufLingaB, activeCam, { ...lOptsN, pronunciation: 0.72, weight: lOptsN.weight * 0.88 });
              bouwLingaBhairavi3D(simT, bufLingaA, bufLingaB, activeCam, { ...lOptsN, pronunciation: 0.72, weight: lOptsN.weight * 0.90 });
            }
            wasm.scaleSlotWeight(SLOT_A, Math.max(0.02, 1 - warpFactor));
          } else {
            bouwVormInSlot(nextV.id, simT * 0.96, SLOT_MIX_B, activeCam,
              0.98, 0.98 * wH * weightA, extraTorsionRad * 0.85, hyperAngle);
            wasm.setCamera(activeCam);
            if (isCurrLinga) {
              // Cross-dissolve smoothly from 3D Linga geometry into the incoming WASM 3D geometry.
              wasm.copySlot(SLOT_MIX_B, SLOT_A);
              wasm.scaleSlotWeight(SLOT_A, warpFactor);
              for (let i = 4; i < bufLingaA.segCount * 5; i += 5) bufLingaA.segBuf[i] *= (1 - warpFactor);
              for (let i = 4; i < bufLingaB.segCount * 5; i += 5) bufLingaB.segBuf[i] *= (1 - warpFactor);
              for (let i = 3; i < bufLingaA.cirCount * 4; i += 4) bufLingaA.cirBuf[i] *= (1 - warpFactor);
              for (let i = 3; i < bufLingaB.cirCount * 4; i += 4) bufLingaB.cirBuf[i] *= (1 - warpFactor);
            } else {
              wasm.morph3D(SLOT_A, SLOT_MIX_B, SLOT_MIX_OUT, warpFactor);
              wasm.copySlot(SLOT_MIX_OUT, SLOT_A);
            }
          }
          warpNextPalet = resolvePalette(nextV, t);
          if (math.symOverride < 3) {
            symOrder = symOrder * (1 - warpFactor) + nextV.symOrder * warpFactor;
          }
          const morphLabel = `${v.naam}  ⟶  ${nextV.naam}`;
          if (viewerTitle && autoWarp.lastTitle !== morphLabel) {
            autoWarp.lastTitle = morphLabel;
            viewerTitle.textContent = morphLabel;
          }
        } else if (viewerTitle && autoWarp.lastTitle !== v.naam) {
          autoWarp.lastTitle = v.naam;
          viewerTitle.textContent = v.naam;
        }
        if (autoWarp.phase >= totalCycle) {
          autoWarp.phase = 0;
          actieveVersie = nextV;
          actieveCat = nextV.cat || actieveCat;
          autoWarp.nextVersie = pickNextWarpVersie(nextV);
          actiefPalet = pasPaletToe(resolvePalette(nextV, t));
          if (!userLineColorChoice) {
            if (nextV.defaultLineColorAlgo) {
              style.lineColorAlgo = nextV.defaultLineColorAlgo;
              style.lineColorQuant = nextV.defaultLineColorQuant || 'smooth';
              lineColorFromWorld = true;
            } else if (lineColorFromWorld) {
              style.lineColorAlgo = 'uit';
              style.lineColorQuant = 'smooth';
              lineColorFromWorld = false;
            }
            if (typeof syncHomeLineAlgoUI === 'function') syncHomeLineAlgoUI();
          }
          syncHorizonAssets(nextV);
          if (viewerTitle) {
            autoWarp.lastTitle = nextV.naam;
            viewerTitle.textContent = nextV.naam;
          }
          if (spWorldTitle) spWorldTitle.textContent = nextV.naam;
          if (spWorldSummary) spWorldSummary.textContent = nextV.tekst;
          syncNadaContext();
        }
      }
    }

    // Universal Harmonic (p, q) + Cymatic Chladni 3D sculpting in Rust WASM!
    // When Music Sync is active, Chladni standing waves tune directly to the music's dominant pitch class!
    const harmonicActive = math.harmonicP !== 3 || math.harmonicQ !== 5;
    const musicChladni = musicOn ? clamp(musicFrame.energy * 0.52 + musicFrame.kickPulse * 0.36 + musicFrame.mid * 0.24, 0, 0.95) : 0;
    const effKlank = Math.max(fx.klank || 0, harmonicActive ? 0.52 : 0, musicChladni);
    const effToon = musicOn
      ? (musicFrame.dominantPitch + 1)
      : (harmonicActive ? ((math.harmonicP * 1.1 + math.harmonicQ * 0.7) % 12) + 1 : fx.toon);
    if (effKlank > 0.002) {
      wasm.chladni(SLOT_A, effKlank, effToon, simT);
      wasm.chladni(SLOT_B, effKlank * 0.7, effToon, simT);
      if (drawMixSlotB) wasm.chladni(SLOT_MIX_B, effKlank * 0.7, effToon, simT);
    }
    // Universal Fractal Recursion Depth (k = 1..6) + Light Forge Fractal Echoes in Rust WASM!
    const recLevels = Math.max(0, (math.recursion || 1) - 1);
    const musicEchoBoost = musicOn ? (musicFrame.dropPulse > 0.45 ? 1 : 0) : 0;
    const rawEchos = Math.max(fx.echos || 0, recLevels) + musicEchoBoost;
    const totalEchos = (musicOn || autoOn) ? Math.min(3, rawEchos) : Math.min(6, rawEchos);
    if (totalEchos > 0) {
      const phiScale = recLevels > (fx.echos || 0)
        ? clamp(1.0 / (math.phi || 1.618), 0.38, 0.86)
        : fx.echoSchaal;
      const gaTwist = ((math.goldenAngle || 137.5) * Math.PI / 180) * 0.22 + 0.08 * Math.sin(simT * 0.32);
      wasm.fractaleEchos(SLOT_A, echoOpts(totalEchos, phiScale, gaTwist));
      if (recLevels >= 3 && wasm.view(SLOT_B).segCount > 0) {
        wasm.fractaleEchos(SLOT_B, echoOpts(Math.min(3, recLevels - 1), phiScale, -gaTwist * 0.85));
      }
    }
    // Universal Linga geometry pronunciation: weave Dhyanalinga & Linga Bhairavi progressively into ANY world
    if (v.vorm !== 'dhyanalinga' && v.vorm !== 'linga-bhairavi' && v.vorm !== 'dhyana-bhairavi-sangam') {
      const lBase = {
        scale: 0.96,
        weight: 0.92 * wH * weightA,
        torsionRad: extraTorsionRad * 0.65,
        hyperAngle,
        curvature: math.curvature,
        stutiChakra: activeStutiChakra,
      };
      if (fx.dhyanaAmt > 0.02) {
        bouwDhyanalinga3D(simT, bufLingaA, bufLingaB, activeCam, { ...lBase, pronunciation: fx.dhyanaAmt });
      }
      if (fx.bhairaviAmt > 0.02) {
        bouwLingaBhairavi3D(simT, bufLingaA, bufLingaB, activeCam, { ...lBase, pronunciation: fx.bhairaviAmt });
      }
    }
  } else if (autoWarp.active && !singleFrameMode && !paused && (!mixer.secondForm || mixer.secondForm === 'geen')) {
    // Advance & commit Auto-Warp even on Unified 4D Manifolds (wHoofd === 0) so Auto Mode never stalls on Ekatva!
    if (!autoWarp.nextVersie || autoWarp.nextVersie.id === v.id) {
      autoWarp.nextVersie = pickNextWarpVersie(v);
    }
    const nextV = autoWarp.nextVersie;
    if (nextV && nextV.id !== v.id) {
      autoWarp.phase += dt * autoWarp.speed;
      const totalCycle = autoWarp.holdSec + autoWarp.morphSec;
      if (autoWarp.phase > autoWarp.holdSec) {
        const linF = clamp((autoWarp.phase - autoWarp.holdSec) / autoWarp.morphSec, 0, 1);
        warpFactor = 0.5 - 0.5 * Math.cos(Math.PI * linF);
        warpNextPalet = resolvePalette(nextV, t);
        if (math.symOverride < 3) {
          symOrder = symOrder * (1 - warpFactor) + nextV.symOrder * warpFactor;
        }
        const morphLabel = `${v.naam}  ⟶  ${nextV.naam}`;
        if (viewerTitle && autoWarp.lastTitle !== morphLabel) {
          autoWarp.lastTitle = morphLabel;
          viewerTitle.textContent = morphLabel;
        }
      } else if (viewerTitle && autoWarp.lastTitle !== v.naam) {
        autoWarp.lastTitle = v.naam;
        viewerTitle.textContent = v.naam;
      }
      if (autoWarp.phase >= totalCycle) {
        autoWarp.phase = 0;
        actieveVersie = nextV;
        actieveCat = nextV.cat || actieveCat;
        autoWarp.nextVersie = pickNextWarpVersie(nextV);
        actiefPalet = pasPaletToe(resolvePalette(nextV, t));
        if (!userLineColorChoice) {
          if (nextV.defaultLineColorAlgo) {
            style.lineColorAlgo = nextV.defaultLineColorAlgo;
            style.lineColorQuant = nextV.defaultLineColorQuant || 'smooth';
            lineColorFromWorld = true;
          } else if (lineColorFromWorld) {
            style.lineColorAlgo = 'uit';
            style.lineColorQuant = 'smooth';
            lineColorFromWorld = false;
          }
          if (typeof syncHomeLineAlgoUI === 'function') syncHomeLineAlgoUI();
        }
        syncHorizonAssets(nextV);
        if (viewerTitle) {
          autoWarp.lastTitle = nextV.naam;
          viewerTitle.textContent = nextV.naam;
        }
        if (spWorldTitle) spWorldTitle.textContent = nextV.naam;
        if (spWorldSummary) spWorldSummary.textContent = nextV.tekst;
        syncNadaContext();
      }
    }
  }

  // =========================================================================
  // LAAG 2 · PERIFERIE (Echte 3D-kronen, tempelmuren & geodetische schillen in Rust!)
  // =========================================================================
  if (eff.wPerif > 0.01 && eff.periferie !== 'uit') {
    const pWeight = 0.72 * eff.wPerif * weightB;
    if (eff.periferie === 'vastu-ring' || eff.periferie === 'hoysala-ster' || eff.periferie === 'angkor-ring') {
      wasm.setCamera(camWithTurntable(activeCam, 'z'));
      wasm.bouwTempelPeriferie(SLOT_PERIF, eff.periferie, simT * 0.85,
        geoOpts(1.02, pWeight, extraTorsionRad * 0.4, 0, -0.34));
    } else if (eff.periferie === 'itjing' || eff.periferie === 'sriyantra' || eff.periferie === 'girih' || eff.periferie === 'indrasnet') {
      const pTurntable = Z_UP_BRON.has(eff.periferie) ? 'z' : 'y';
      wasm.setCamera(camWithTurntable(activeCam, pTurntable));
      wasm.bouwBron3D(SLOT_PERIF, eff.periferie, simT * 0.85,
        geoOpts(1.02, pWeight, extraTorsionRad * 0.35, 0, 0, true));
    } else if (eff.periferie === 'avudaiyar') {
      bouwAvudaiyarPerif3D(simT * 0.85, bufLingaPerif, activeCam, { scale: 1.0, weight: pWeight, torsionRad: extraTorsionRad * 0.3, curvature: math.curvature });
    } else if (eff.periferie === 'bhairavi-yantra') {
      bouwBhairaviYantraPerif3D(simT * 0.85, bufLingaPerif, activeCam, { scale: 1.0, weight: pWeight, torsionRad: extraTorsionRad * 0.3, curvature: math.curvature });
    } else if (eff.periferie === 'alle4') {
      wasm.setCamera(camWithTurntable(activeCam, 'y'));
      wasm.bouwBron3D(SLOT_PERIF, 'itjing', simT * 0.85, geoOpts(1.04, pWeight * 0.42, 0, 0, 0, true, false));
      wasm.bouwBron3D(SLOT_PERIF, 'indrasnet', simT * 0.82, geoOpts(1.00, pWeight * 0.40, 0, 0, 0, true, true));
      wasm.setCamera(camWithTurntable(activeCam, 'z'));
      wasm.bouwBron3D(SLOT_PERIF, 'sriyantra', simT * 0.80, geoOpts(0.96, pWeight * 0.38, 0, 0, 0, true, true));
      wasm.bouwBron3D(SLOT_PERIF, 'girih', simT * 0.78, geoOpts(1.00, pWeight * 0.36, 0, 0, 0, true, true));
    }
    wasm.setCamera(activeCam);
  }

  // =========================================================================
  // LAAG 3 · BUITENSTE HORIZON (Werkt in ELKE categorie & versie!)
  // =========================================================================
  let paintReveal = 0, paintStrength = 0;
  let thangkaReveal = 0, thangkaStrength = 0, thangkaEdgeFire = 0;
  let horizonMode = 0, horizonGain = 0;
  const pantheonByHorizon = eff.wHorizon > 0.01 && isPantheonHorizon(eff.horizon);
  const pantheonByFx = (fx.pantheon || 0) > 0.01;
  const pantheonActive = pantheonByHorizon || pantheonByFx;
  const thangkaPeriphery = pantheonActive
    ? ((eff.kern !== 'uit' || v.id === 'hologram') ? 0.56 : 0.22)
    : ((eff.kern !== 'uit' || v.id === 'hologram' || holo.horizon !== 'preset') ? 0.82 : 0.0);
  let expectedThangkaKey = pantheonActive ? LIVING_PANTHEON_KEY : bepaalHorizonBestand(eff.horizon);
  const revFast = isStudio ? Math.max(0.88, smooth((t - 0.15) / 1.4)) : smooth((t - 0.8) / 2.6);

  if (pantheonActive) {
    const pTheme = (eff.horizon === 'naraka' || eff.horizon === 'vajra') ? eff.horizon : 'pantheon';
    if (!livingPantheon) {
      ensureLivingPantheon(pTheme, v.id);
    } else {
      livingPantheon.setTheme(pTheme, v.id);
      const pUpdated = livingPantheon.render(t * holo.tempo, paused ? 0 : dt, true, parallaxX, parallaxY);
      if (renderer && livingPantheon.ready && (pUpdated || renderer.thangkaKey !== LIVING_PANTHEON_KEY)) {
        renderer.uploadLiveThangka(LIVING_PANTHEON_KEY, livingPantheon.canvas);
      }
    }
    const pStrengthBase = pantheonByHorizon
      ? Math.max(eff.wHorizon, fx.pantheon || 0)
      : (fx.pantheon || 0);
    thangkaReveal = revFast;
    thangkaStrength = 0.96 * pStrengthBase * revFast;
    thangkaEdgeFire = 1.05 * pStrengthBase;
    exposure *= (1 - 0.10 * clamp(thangkaStrength, 0, 1));
    if (studioOpen && pantheonLiveNamesEl && livingPantheon) {
      const nowMs = performance.now();
      if (nowMs - lastPantheonUiMs > 1200) {
        lastPantheonUiMs = nowMs;
        const info = livingPantheon.getActiveSummary();
        if (pantheonLiveCountEl) pantheonLiveCountEl.textContent = `${info.loaded}/${info.total} artworks`;
        if (info.label) pantheonLiveNamesEl.textContent = info.label;
      }
    }
  }

  if (eff.wHorizon > 0.01 && eff.horizon !== 'uit') {
    if (isPantheonHorizon(eff.horizon)) {
      // Handled live by livingPantheon above
    } else if (eff.horizon === 'schilderij') {
      paintReveal = isStudio ? Math.max(0.92, smooth((t - 0.2) / 1.6)) : smooth((t - 1.2) / 2.6);
      paintStrength = 0.90 * eff.wHorizon * paintReveal;
      exposure *= (1 - 0.10 * clamp(paintStrength, 0, 1));
    } else if (eff.horizon === 'nakshatra') {
      horizonMode = 1.0;
      horizonGain = eff.wHorizon * revFast;
    } else if (eff.horizon === 'tempelhorizon') {
      horizonMode = 2.0;
      horizonGain = eff.wHorizon * revFast;
    } else if (eff.horizon === 'bardo') {
      horizonMode = 3.0;
      horizonGain = eff.wHorizon * revFast;
    } else if (eff.horizon === 'himalaya') {
      horizonMode = 4.0;
      horizonGain = eff.wHorizon * revFast;
    } else if (eff.horizon === 'sterrentuin') {
      horizonMode = 5.0;
      horizonGain = eff.wHorizon * revFast;
    } else if (eff.horizon === 'hexapool') {
      horizonMode = 6.0;
      horizonGain = eff.wHorizon * revFast;
    } else if (eff.horizon === 'dhyanalinga') {
      horizonMode = 7.0;
      horizonGain = eff.wHorizon * revFast;
    } else if (eff.horizon === 'linga-bhairavi') {
      horizonMode = 8.0;
      horizonGain = eff.wHorizon * revFast;
    } else if (eff.horizon === 'cobalt-trance') {
      horizonMode = 9.0;
      horizonGain = eff.wHorizon * revFast;
    } else if (eff.horizon === 'cathedral-glass') {
      horizonMode = 10.0;
      horizonGain = eff.wHorizon * revFast;
    } else if (eff.horizon === 'stained-tunnel') {
      horizonMode = 11.0;
      horizonGain = eff.wHorizon * revFast;
    } else if (eff.horizon === 'plasma-vortex') {
      horizonMode = 12.0;
      horizonGain = eff.wHorizon * revFast;
    } else if (eff.horizon === 'kaleido-wormhole') {
      horizonMode = 13.0;
      horizonGain = eff.wHorizon * revFast;
    } else if (HORIZON_MODE_MAP[eff.horizon] >= 14.0) {
      horizonMode = HORIZON_MODE_MAP[eff.horizon];
      horizonGain = eff.wHorizon * revFast;
    }
  }

  // Nada Shesha: read the live audio meter once per frame (a reused object, no allocation).
  // While sound plays it gently breathes through line thickness and lifts the central glow.
  const audioTel = nada !== null ? nada.getTelemetry() : null;
  const audioOn = audioTel !== null && audioTel.active && audioTel.coupling > 0.01;
  if (audioTel !== null) tickNadaMeter(audioTel, performance.now());

  const hasRichBg = pantheonActive || eff.horizon === 'schilderij';
  const restDisk = holo.toonLogo ? smooth((t - duur * 0.42) / 1.35) * (hasRichBg ? 0.62 : 0.52) : 0;
  const restRadiusCss = Math.min(viewW, viewH) < 620 ? 156 : 216;
  const holdDim = 1 - (holo.toonLogo ? 0.14 : 0.02) * smooth((t - duur * 0.56) / 1.4);

  // =========================================================================
  // WEBGL2 4-KANAALS ACCUMULATIE DIRECT UIT RUST-WASM (STARRE 3D-SCHAAL!)
  // =========================================================================
  if (renderer) {
    renderer.setQuality(fx.kwaliteit);
    // Razor-sharp focus in Auto Mode so 3D lines are NEVER blurred out by DOF
    accumOpts.dof = autoOn ? Math.min(cam.dof, 0.04) : cam.dof;
    accumOpts.focusZ = cam.focusZ;
    accumOpts.lineStyle = style.lineStyle;
    accumOpts.lineWidth = autoOn ? Math.max(style.lineWidth, 1.48) : style.lineWidth;
    accumOpts.lineFlex = audioOn
      ? Math.min(1, style.lineFlex + audioTel.rms * audioTel.coupling * 0.45)
      : style.lineFlex;
    accumOpts.lineGrain = autoOn ? Math.min(style.lineGrain, 0.18) : style.lineGrain;
    accumOpts.lineFlow = style.lineFlow;
    accumOpts.time = t * holo.tempo;
    renderer.beginAccum(accumOpts);

    // Ultrawide Trio (3 full distinct 3D geometries side-by-side on desktop ultrawide >=2.05 & >=1600px,
    // automatically pausing when the Linga Triptych article wings are visibly open!) + Layer Spread
    const viewAspect = viewW / Math.max(viewH, 1);
    const lingaPanelsOpen = !!(lingaTriptychEl && !lingaTriptychEl.hidden);
    const ekatvaSoloActive = !!(v.ekatvaSolo || horizonMode >= 73.5);
    const trioActive = !singleFrameMode && !ekatvaSoloActive && (
      (holo.ultrawideTrio === 'on' && viewAspect >= 1.40) ||
      (holo.ultrawideTrio !== 'off' && holo.ultrawideTrio !== 'on' && !lingaPanelsOpen && viewAspect >= 2.05 && viewW >= 1600)
    );
    const spread = clamp(holo.layerSpread || 0, 0, 1);
    const aspectBoost = clamp(viewAspect / 1.55, 0.78, 1.85);
    const vSlotA = wasm.view(SLOT_A);
    const vSlotB = wasm.view(SLOT_B);
    const vSlotTree = wasm.view(SLOT_TREE);
    const vSlotPerif = wasm.view(SLOT_PERIF);
    const hasTree = vSlotTree.segCount > 0 || vSlotTree.cirCount > 0;
    const hasB = vSlotB.segCount > 0 || vSlotB.cirCount > 0 || bufLingaB.segCount > 0 || bufLingaB.cirCount > 0 || drawMixSlotB;
    const hasPerif = vSlotPerif.segCount > 0 || vSlotPerif.cirCount > 0 || bufLingaPerif.segCount > 0 || bufLingaPerif.cirCount > 0;

    const baseScale = trioActive ? 0.41 : 0.48;
    drawOptsPerif.centerXShift = 0; drawOptsPerif.scaleMul = baseScale;
    drawOptsA.centerXShift = 0;     drawOptsA.scaleMul = baseScale;
    drawOptsB.centerXShift = 0;     drawOptsB.scaleMul = baseScale;
    drawOptsDuo.centerXShift = 0;   drawOptsDuo.scaleMul = baseScale;
    drawOptsSyn.centerXShift = 0;   drawOptsSyn.scaleMul = baseScale;
    drawOptsTree.centerXShift = 0;  drawOptsTree.scaleMul = baseScale;

    if (!trioActive && spread > 0.002) {
      const dx = 0.21 * spread * aspectBoost;
      const shrink = 1.0 - 0.17 * spread;
      if (hasTree && hasB) {
        drawOptsTree.centerXShift = -dx * 1.08;
        drawOptsTree.scaleMul = baseScale * shrink;
        drawOptsA.centerXShift = 0;
        drawOptsA.scaleMul = baseScale * (1.0 - 0.09 * spread);
        drawOptsB.centerXShift = dx * 1.08;
        drawOptsB.scaleMul = baseScale * shrink;
        drawOptsPerif.centerXShift = 0;
        drawOptsPerif.scaleMul = baseScale * (1.0 + 0.22 * spread);
      } else if (hasTree && hasPerif) {
        drawOptsTree.centerXShift = -dx * 1.05;
        drawOptsTree.scaleMul = baseScale * shrink;
        drawOptsA.centerXShift = 0;
        drawOptsA.scaleMul = baseScale * (1.0 - 0.09 * spread);
        drawOptsPerif.centerXShift = dx * 1.05;
        drawOptsPerif.scaleMul = baseScale * shrink;
      } else if (hasB && hasPerif) {
        drawOptsA.centerXShift = -dx * 0.94;
        drawOptsA.scaleMul = baseScale * shrink;
        drawOptsB.centerXShift = 0;
        drawOptsB.scaleMul = baseScale * shrink;
        drawOptsPerif.centerXShift = dx * 0.98;
        drawOptsPerif.scaleMul = baseScale * shrink;
      } else if (hasTree) {
        drawOptsTree.centerXShift = -dx * 0.88;
        drawOptsTree.scaleMul = baseScale * shrink;
        drawOptsA.centerXShift = dx * 0.82;
        drawOptsA.scaleMul = baseScale * shrink;
      } else if (hasB) {
        drawOptsA.centerXShift = -dx * 0.85;
        drawOptsA.scaleMul = baseScale * shrink;
        drawOptsB.centerXShift = dx * 0.85;
        drawOptsB.scaleMul = baseScale * shrink;
      } else if (hasPerif) {
        drawOptsA.centerXShift = -dx * 0.85;
        drawOptsA.scaleMul = baseScale * shrink;
        drawOptsPerif.centerXShift = dx * 0.85;
        drawOptsPerif.scaleMul = baseScale * shrink;
      } else {
        drawOptsA.scaleMul = baseScale * (1.0 - 0.14 * spread);
      }
    }

    // Smart Auto-Balance gently harmonizes overlapping background effects when layers are centered,
    // preventing whiteout clutter while restoring 100% presence as soon as layers spread apart.
    let crowd = 0;
    if (holo.autoBalance !== false) {
      const geoStack = (hasTree ? 0.62 : 0) + (hasB ? 0.56 : 0) + (hasPerif ? 0.52 : 0);
      const bgStack = (horizonGain > 0.05 || thangkaStrength > 0.05 || paintStrength > 0.05 ? 0.50 : 0)
        + (style.fluidMode !== 'uit' ? 0.48 * clamp(style.fluidStrength, 0, 1) : 0)
        + (style.metalMode !== 'uit' ? 0.44 * style.metalAmt : 0)
        + (fx.sterrenbloem > 0.05 ? 0.40 * fx.sterrenbloem : 0);
      crowd = clamp((geoStack + bgStack - 0.68) * 0.46, 0, 0.62) * (1.0 - spread * 0.85);
    }
    const effHorizonGain = horizonGain * (1.0 - 0.30 * crowd);
    const effThangkaStrength = thangkaStrength * (1.0 - 0.26 * crowd);
    const effFluidStrength = style.fluidStrength * (1.0 - 0.30 * crowd);
    const effMetalAmt = style.metalAmt * (1.0 - 0.26 * crowd);

    // Layer 2 · Periphery on its own 4th channel A ([0, 0, 0, 1])
    drawOptsPerif.revealR = revealB * 1.25;
    renderer.drawLayer(vSlotPerif, CHAN_PERIF, drawOptsPerif);
    if (bufLingaPerif.segCount > 0 || bufLingaPerif.cirCount > 0) {
      renderer.drawLayer(bufLingaPerif, CHAN_PERIF, drawOptsPerif);
    }

    // Layer 1 · Main form A on channel R ([1, 0, 0, 0])
    const effSharpMix = autoOn ? Math.max(sharpMix, 0.80) : sharpMix;
    drawOptsA.revealR = revealA;
    drawOptsA.sharpMix = effSharpMix;
    renderer.drawLayer(vSlotA, CHAN_A, drawOptsA);
    if (bufLingaA.segCount > 0 || bufLingaA.cirCount > 0) {
      renderer.drawLayer(bufLingaA, CHAN_A, drawOptsA);
    }

    // Layer 1 · Main form B / second form on channel G ([0, 1, 0, 0])
    drawOptsB.revealR = revealB;
    drawOptsB.sharpMix = effSharpMix;
    renderer.drawLayer(vSlotB, CHAN_B, drawOptsB);
    if (bufLingaB.segCount > 0 || bufLingaB.cirCount > 0) {
      renderer.drawLayer(bufLingaB, CHAN_B, drawOptsB);
    }
    if (drawMixSlotB) {
      renderer.drawLayer(wasm.view(SLOT_MIX_B), CHAN_B, drawOptsB);
    }

    // ULTRAWIDE TRIO: Render 2 full distinct companion 3D geometries on the left & right wings!
    if (trioActive) {
      const [leftV, rightV] = pickTrioCompanions(v, simT);
      // Smooth 1.5s fade-in / fade-out across each 22s companion slot so wings NEVER hard-pop!
      const slotPos = ((simT % 22) + 22) % 22;
      const wingFade = smooth(clamp(slotPos / 1.5, 0, 1)) * smooth(clamp((22 - slotPos) / 1.5, 0, 1));
      const wingShift = clamp(0.32 + (viewAspect - 2.05) * 0.06, 0.30, 0.38);
      const wingScale = clamp(0.32 + (viewAspect - 2.05) * 0.02, 0.29, 0.35);
      Object.assign(camTrioL, activeCam);
      camTrioL.zoom = Math.min(activeCam.zoom || 1.0, 1.05);
      camTrioL.yaw = activeCam.yaw - 0.58 - simT * 0.06;
      camTrioL.pitch = clamp(activeCam.pitch + 0.08, -1.4, 1.4);
      Object.assign(camTrioR, activeCam);
      camTrioR.zoom = Math.min(activeCam.zoom || 1.0, 1.05);
      camTrioR.yaw = activeCam.yaw + 0.58 + simT * 0.06;
      camTrioR.pitch = clamp(activeCam.pitch - 0.06, -1.4, 1.4);

      drawOptsTrioL.centerXShift = -wingShift;
      drawOptsTrioL.scaleMul = wingScale;
      drawOptsTrioL.sharpMix = Math.max(effSharpMix, 0.78);
      drawOptsTrioR.centerXShift = wingShift;
      drawOptsTrioR.scaleMul = wingScale;
      drawOptsTrioR.sharpMix = Math.max(effSharpMix, 0.78);

      const wingWeight = 0.90 * wH * weightA * Math.max(0.02, wingFade);
      const useBufL = buildTrioWing(leftV, bufTrioL, SLOT_MIX_OUT, camTrioL, simT * 0.94 + 3.1, wingWeight, extraTorsionRad, hyperAngle, symOrder, neuralOut, musicOn, musicFrame);
      if (useBufL) {
        if (bufTrioL.segCount > 0 || bufTrioL.cirCount > 0) renderer.drawLayer(bufTrioL, CHAN_B, drawOptsTrioL);
      } else {
        renderer.drawLayer(wasm.view(SLOT_MIX_OUT), CHAN_B, drawOptsTrioL);
      }

      const useBufR = buildTrioWing(rightV, bufTrioR, SLOT_MIX_OUT, camTrioR, simT * 0.90 + 7.4, wingWeight, -extraTorsionRad, hyperAngle, symOrder, neuralOut, musicOn, musicFrame);
      if (useBufR) {
        if (bufTrioR.segCount > 0 || bufTrioR.cirCount > 0) renderer.drawLayer(bufTrioR, CHAN_PERIF, drawOptsTrioR);
      } else {
        renderer.drawLayer(wasm.view(SLOT_MIX_OUT), CHAN_PERIF, drawOptsTrioR);
      }
      wasm.setCamera(activeCam);
    }

    // 4D duoprism & synapses (fade out cleanly as components separate across the stage)
    if (spread < 0.72) {
      const revealMin = Math.min(revealA, revealB) * (1.0 - spread * 0.9);
      drawOptsDuo.revealR = revealMin;
      drawOptsDuo.sharpMix = sharpMix + 0.12;
      renderer.drawLayer(wasm.view(SLOT_DUO), CHAN_DUO, drawOptsDuo);
      drawOptsSyn.revealR = revealMin;
      renderer.drawLayer(bufSyn, CHAN_SYN, drawOptsSyn);
    }

    // Layer 0 · Sefirot / Bindu core on channel B ([0, 0, 1, 0], sharpest foreground)
    drawOptsTree.revealR = revealA * 1.2;
    renderer.drawLayer(vSlotTree, CHAN_TREE, drawOptsTree);

    parallaxArr[0] = parallaxX * 0.022 * pAmp;
    parallaxArr[1] = parallaxY * 0.016 * pAmp;
    let pointerForFluid = null;
    if (fluidPointer.active) {
      fluidPointerCopy.x = fluidPointer.x;
      fluidPointerCopy.y = fluidPointer.y;
      fluidPointerCopy.dx = fluidPointer.dx;
      fluidPointerCopy.dy = fluidPointer.dy;
      fluidPointerCopy.active = true;
      pointerForFluid = fluidPointerCopy;
    } else if (musicOn && style.fluidMode !== 'uit' && (musicFrame.kickPulse > 0.22 || musicFrame.snarePulse > 0.25 || musicFrame.dropPulse > 0.2)) {
      // Deep algorithmic audio-to-fluid injection: kicks & snares launch orbital velocity & dye bursts around the Yantra
      const orbAng = musicFrame.barPhase * Math.PI * 2 + (musicFrame.snarePulse > musicFrame.kickPulse ? Math.PI : 0);
      const rad = 0.16 + 0.14 * musicFrame.centroid;
      const force = 0.85 + musicFrame.kickPulse * 1.65 + musicFrame.snarePulse * 1.25 + musicFrame.dropPulse * 1.8;
      fluidPointerCopy.x = clamp(0.5 + Math.cos(orbAng) * rad, 0.12, 0.88);
      fluidPointerCopy.y = clamp(0.5 + Math.sin(orbAng) * rad, 0.12, 0.88);
      fluidPointerCopy.dx = -Math.sin(orbAng) * force;
      fluidPointerCopy.dy = Math.cos(orbAng) * force;
      fluidPointerCopy.active = true;
      pointerForFluid = fluidPointerCopy;
    }

    const c = compOpts;
    c.dt = paused ? 0 : dt;
    const musicExpLift = musicOn ? (1.0 + musicFrame.kickPulse * 0.08 + musicFrame.dropPulse * 0.10) : 1.0;
    const effEchosForGuard = Math.min(3, Math.max(fx.echos || 0, (math.recursion || 1) - 1));
    const echoExposureGuard = effEchosForGuard > 1 ? (1.0 / (1.0 + 0.14 * (effEchosForGuard - 1))) : 1.0;
    // NEVER dim the 3D geometry lines by background crowd! Boost line clarity so geometry is ALWAYS the crisp hero.
    const clarityGain = autoOn ? Math.max(style.lineClarity || 1.28, 1.72) : (style.lineClarity || 1.28);
    c.exposure = clamp(exposure * holdDim * musicExpLift * echoExposureGuard * (deep.exposureMul || 1.0) * clarityGain, 0.55, 3.2);
    c.time = t * holo.tempo;
    c.symOrder = symOrder;
    c.neuralAmt = neuralAmt;
    c.neuralSeed = neuralSeed;
    c.paintReveal = paintReveal;
    c.paintStrength = paintStrength;
    c.thangkaReveal = thangkaReveal;
    c.thangkaStrength = effThangkaStrength;
    c.thangkaEdgeFire = thangkaEdgeFire;
    c.thangkaPeriphery = thangkaPeriphery;
    c.expectedThangkaKey = expectedThangkaKey;
    c.horizonMode = horizonMode;
    c.horizonGain = effHorizonGain;
    c.ekatvaSolo = ekatvaSoloActive;

    // Seamless non-linear metamorphic background transformation (Auto-Warp AND manual world/horizon switches!)
    if (warpFactor > 0.001 && autoWarp.nextVersie && autoWarp.nextVersie.id !== v.id) {
      const nextEffH = resolveEffectiveLayers(autoWarp.nextVersie);
      const nextMode = (nextEffH.wHorizon > 0.01 && nextEffH.horizon !== 'uit')
        ? (HORIZON_MODE_MAP[nextEffH.horizon] || 0) : 0;
      const nextGain = nextMode > 0.5 ? nextEffH.wHorizon : 0;
      if (nextMode !== horizonMode) {
        c.horizonModePrev = horizonMode;
        c.horizonGainPrev = effHorizonGain;
        c.horizonMode = nextMode;
        c.horizonGain = nextGain;
        c.horizonMorph = warpFactor;
        bgMorph.initialized = true;
        bgMorph.prevMode = horizonMode;
        bgMorph.prevGain = effHorizonGain;
        bgMorph.currMode = nextMode;
        bgMorph.currGain = nextGain;
        bgMorph.progress = warpFactor;
      } else {
        c.horizonModePrev = horizonMode;
        c.horizonGainPrev = effHorizonGain;
        c.horizonMorph = 1.0;
      }
      // Smooth organic thangka/painting arrival or withdrawal during Auto-Warp (using their 16-bit growth/heat waves!)
      if (isPantheonHorizon(eff.horizon) && !(fx.pantheon > 0.01)) {
        if (!isPantheonHorizon(nextEffH.horizon)) {
          c.thangkaReveal = thangkaReveal * (1 - warpFactor);
          c.thangkaStrength = effThangkaStrength * (1 - warpFactor * 0.85);
        }
      } else if (eff.horizon === 'schilderij' && nextEffH.horizon !== 'schilderij') {
        c.paintReveal = paintReveal * (1 - warpFactor);
        c.paintStrength = paintStrength * (1 - warpFactor * 0.85);
      }
    } else {
      if (!bgMorph.initialized || singleFrameMode) {
        bgMorph.initialized = true;
        bgMorph.prevMode = horizonMode;
        bgMorph.prevGain = effHorizonGain;
        bgMorph.currMode = horizonMode;
        bgMorph.currGain = effHorizonGain;
        bgMorph.progress = 1.0;
      } else if (horizonMode !== bgMorph.currMode) {
        // Trigger a smooth 2.6s fluid-vortex & fractal-wavefront transformation into the new background!
        bgMorph.prevMode = bgMorph.currMode;
        bgMorph.prevGain = bgMorph.currGain;
        bgMorph.currMode = horizonMode;
        bgMorph.currGain = effHorizonGain;
        bgMorph.progress = 0.0;
      } else {
        bgMorph.currGain = effHorizonGain;
        if (bgMorph.progress < 1.0 && !paused) {
          bgMorph.progress = Math.min(1.0, bgMorph.progress + (dt / bgMorph.dur));
        }
      }
      const easedBg = 0.5 - 0.5 * Math.cos(Math.PI * bgMorph.progress);
      c.horizonModePrev = bgMorph.prevMode;
      c.horizonGainPrev = bgMorph.prevGain;
      c.horizonMorph = easedBg;
    }
    c.parallax = parallaxArr;
    // Bounded smooth oscillation on yaw so Ekatva never stops orbiting when linear yaw passes the relief angle limit
    const rawYaw = activeCam.yaw || 0;
    cam4DArr[0] = ekatvaSoloActive ? (Math.sin(rawYaw * 0.65) * 0.72) : rawYaw;
    cam4DArr[1] = activeCam.pitch || 0;
    cam4DArr[2] = activeCam.zoom || 1;
    cam4DArr[3] = hyperAngle || 0;
    c.cam4D = cam4DArr;
    if (neuralOut && neuralOut.styleDNA0 && neuralOut.styleDNA1) {
      c.styleDNA0 = neuralOut.styleDNA0;
      c.styleDNA1 = neuralOut.styleDNA1;
    } else {
      const dc = simT * 0.14;
      styleDNA0Fallback[0] = 0.48 + 0.34 * Math.sin(dc * 1.13);
      styleDNA0Fallback[1] = 0.48 + 0.34 * Math.cos(dc * 0.89 + 1.1);
      styleDNA0Fallback[2] = 0.50 + 0.32 * Math.sin(dc * 0.71 + 2.3);
      styleDNA0Fallback[3] = 0.46 + 0.34 * Math.cos(dc * 1.27 - 0.8);
      styleDNA1Fallback[0] = 0.54 + 0.30 * Math.sin(dc * 0.97 + 0.7);
      styleDNA1Fallback[1] = 0.48 + 0.32 * Math.cos(dc * 0.63 + 1.9);
      styleDNA1Fallback[2] = 0.52 + 0.28 * Math.sin(dc * 0.53 - 1.2);
      styleDNA1Fallback[3] = 0.76 + 0.18 * Math.sin(dc * 0.41);
      c.styleDNA0 = styleDNA0Fallback;
      c.styleDNA1 = styleDNA1Fallback;
      if (v.kind === 'ekatva' && !neuralBrain) ensureNeuralBrain();
    }
    c.restDisk = restDisk;
    c.restRadiusCss = restRadiusCss;
    c.binduGlow = audioOn ? binduGlow + audioTel.pulse * audioTel.coupling * 0.35 : binduGlow;
    c.masterFade = 1.0;
    if (warpNextPalet && warpFactor > 0.001) {
      c.baseCol = lerpRgb3(warpColBase, actiefPalet.baseCol, warpNextPalet.baseCol, warpFactor);
      c.colA = lerpRgb3(warpColA, actiefPalet.colA, warpNextPalet.colA, warpFactor);
      c.colB = lerpRgb3(warpColB, actiefPalet.colB, warpNextPalet.colB, warpFactor);
      c.colS = lerpRgb3(warpColS, actiefPalet.colS, warpNextPalet.colS, warpFactor);
      c.colP = lerpRgb3(warpColP, actiefPalet.colP || actiefPalet.colB, warpNextPalet.colP || warpNextPalet.colB, warpFactor);
      c.colCross = lerpRgb3(warpColCross, actiefPalet.colCross, warpNextPalet.colCross, warpFactor);
    } else {
      c.baseCol = actiefPalet.baseCol;
      c.colA = actiefPalet.colA;
      c.colB = actiefPalet.colB;
      c.colS = actiefPalet.colS;
      c.colP = actiefPalet.colP || actiefPalet.colB;
      c.colCross = actiefPalet.colCross;
    }
    // Light Forge shader factors (restrained music modulation so 3D lines NEVER become shiny blur!)
    c.phosphorAmt = autoOn ? Math.min(fx.nalicht || 0, 0.06) : (reduced ? Math.min(0.3, fx.nalicht) : fx.nalicht);
    c.phosphorP7 = fx.fosforP7;
    c.bloomAmt = clamp(fx.gloed + (musicOn ? musicFrame.sub * 0.14 + musicFrame.kickPulse * 0.12 : 0), 0, autoOn ? 0.38 : 1.35);
    c.vortexAmt = clamp(fx.vortex + (musicOn ? musicFrame.bass * 0.08 + musicFrame.dropPulse * 0.10 : 0), 0, autoOn ? 0.10 : 1.2);
    c.inversionAmt = fx.inversie;
    c.kaleidoFold = math.symOverride >= 3 ? Math.max(fx.caleidoscoop, math.symOverride) : fx.caleidoscoop;
    c.gravityLens = clamp(fx.zwaarte + (musicOn ? musicFrame.sub * 0.10 + musicFrame.dropPulse * 0.12 : 0), 0, autoOn ? 0.08 : 1.2);
    c.dispersion = clamp(fx.dispersie + (musicOn ? musicFrame.snarePulse * 0.14 + musicFrame.flatness * 0.08 + musicFrame.dropPulse * 0.14 : 0), 0, autoOn ? 0.12 : 1.0);
    c.iridescence = clamp(fx.iridescentie + (musicOn ? musicFrame.centroid * 0.18 + musicFrame.harmonicChange * 0.18 : 0), 0, autoOn ? 0.24 : 1.1);
    const hActiveShader = math.harmonicP !== 3 || math.harmonicQ !== 5;
    c.cymaticAmt = clamp(Math.max(fx.klank || 0, hActiveShader ? 0.42 : 0, musicOn ? musicFrame.energy * 0.22 + musicFrame.kickPulse * 0.14 : 0), 0, autoOn ? 0.18 : 0.9);
    c.cymaticMode = musicOn ? (musicFrame.dominantPitch + 1) : (hActiveShader ? ((math.harmonicP * 1.1 + math.harmonicQ * 0.7) % 12) + 1 : fx.toon);
    c.causticsAmt = clamp(fx.caustics + (musicOn ? musicFrame.mid * 0.12 + musicFrame.air * 0.10 : 0), 0, autoOn ? 0.16 : 1.0);
    c.floraAmt = autoOn ? Math.min(fx.sterrenbloem || 0, 0.58) : (fx.sterrenbloem || 0);
    c.dhyanaAmt = fx.dhyanaAmt || 0;
    c.bhairaviAmt = fx.bhairaviAmt || 0;
    c.hexTunnelAmt = autoOn ? Math.min(fx.hexTunnelAmt || 0, 0.36) : (fx.hexTunnelAmt || 0);
    c.hexTunnelKind = fx.hexTunnelKind || 0;
    c.stutiChakra = activeStutiChakra;
    c.fieldWarp = motion.fieldWarp + (musicOn ? musicFrame.kickPulse * 0.12 : 0);
    // Line character & WebGL2 fluid dynamics (Navier-Stokes — restrained refract so lines stay surgical!)
    c.lineStyle = style.lineStyle;
    c.lineColorAlgo = style.lineColorAlgo || 'uit';
    c.lineColorQuant = style.lineColorQuant || 'smooth';
    c.lineWidth = (autoOn ? Math.max(style.lineWidth, 1.48) : style.lineWidth) * (musicOn ? (1.0 + musicFrame.beatPulse * 0.18 + musicFrame.sub * 0.10) : 1.0);
    c.lineGrain = autoOn ? Math.min(style.lineGrain, 0.18) : style.lineGrain;
    c.lineFlow = clamp(style.lineFlow + (musicOn ? musicFrame.presence * 0.24 + musicFrame.air * 0.16 : 0), 0, 1.3);
    c.fluidMode = style.fluidMode;
    c.fluidStrength = clamp(effFluidStrength + (musicOn && style.fluidMode !== 'uit' ? musicFrame.bass * 0.14 : 0), 0, autoOn ? 0.34 : 1.25);
    c.fluidVorticity = style.fluidVorticity * (musicOn ? (1.0 + musicFrame.flux * 0.55 + musicFrame.snarePulse * 0.38) : 1.0);
    c.fluidDissipation = style.fluidDissipation;
    c.fluidBuoyancy = style.fluidBuoyancy;
    c.fluidRefract = clamp(style.fluidRefract + (musicOn ? musicFrame.lowMid * 0.12 + musicFrame.dropPulse * 0.14 : 0), 0, autoOn ? 0.16 : 0.72);
    c.fluidPointer = pointerForFluid;
    // Deep geometry-to-fluid physics coupling (archetype, morph velocity, breath, spin, curvature, torsion, camera drag)
    const archCurr = fluidArchetypeFor(v);
    const archNext = (warpFactor > 0.001 && autoWarp.nextVersie) ? fluidArchetypeFor(autoWarp.nextVersie) : archCurr;
    fluidGeoState.archetype = archCurr * (1 - warpFactor) + archNext * warpFactor;
    fluidGeoState.morphRate = clamp(Math.sin(warpFactor * Math.PI) * 1.1 + (mixer.secondForm !== 'geen' ? mixer.mixWeight * 0.45 : 0) + (musicOn ? musicFrame.flux * 0.65 : 0), 0, 1.8);
    fluidGeoState.breath = musicOn
      ? (Math.sin(musicFrame.beatPhase * Math.PI * 2) * (0.45 + 0.55 * musicFrame.energy) + musicFrame.kickPulse * 0.55)
      : Math.sin(simT * 0.72) * (0.65 + 0.35 * Math.cos(simT * 0.31));
    const activePanini = (neuralOut && neuralOut.panini)
      ? neuralOut.panini
      : (c.horizonMode > 37.5 && neuralBrain ? neuralBrain.getOutput().panini : null);
    const karana = activePanini?.karaka?.karana || null;

    fluidGeoState.spin = clamp(
      ((cam.orbitSpeed || 0.35) + dragVelYaw * 14.0 + (fx.vortex || 0) * 1.2 + (musicOn ? musicFrame.energy * 1.15 : 0))
      * (karana ? karana.fluidVorticityMul : 1.0),
      -3, 3
    );
    fluidGeoShape.curvature = clamp(math.curvature || 0, -1.5, 1.5);
    fluidGeoShape.torsion = clamp(extraTorsionRad, -3, 3);
    fluidGeoShape.camDragX = clamp(dragVelYaw * 24.0, -2, 2);
    fluidGeoShape.camDragY = clamp(dragVelPitch * 24.0, -2, 2);
    c.fluidGeoState = fluidGeoState;
    c.fluidGeoShape = fluidGeoShape;
    // PBR anisotropic metallic background (restrained in Auto Mode so 3D geometry lines remain razor-sharp)
    c.metalMode = style.metalMode;
    c.metalTexture = style.metalTexture;
    c.metalAmt = autoOn ? Math.min(effMetalAmt, 0.28) : effMetalAmt;
    c.metalRough = style.metalRough;
    c.metalContrast = style.metalContrast;
    c.metalSpeed = style.metalSpeed * (musicOn ? (1.0 + musicFrame.energy * 0.85) : 1.0);
    c.metalSpan = style.metalSpan * (karana ? karana.metalSpanMul : 1.0);
    c.metalGeomLink = style.metalGeomLink;
    c.metalScale = style.metalScale * (karana ? karana.metalScaleMul : 1.0);
    c.metalPhase = (style.metalPhase * Math.PI / 180)
      + (karana ? karana.metalPhaseShift * 0.45 : 0)
      + (musicOn ? musicFrame.harmonicChange * 0.9 : 0);
    // Sovereign Sandhi Field (Para -> Pasyanti -> Madhyama -> Vaikhari) + Akasha Wave Equation
    c.vak = sandhiState.vak;
    c.prana = sandhiState.prana;
    c.akashaBeat = sandhiState.beatAmp;
    c.akashaImpX = sandhiState.impulse.x;
    c.akashaImpY = sandhiState.impulse.y;
    c.akashaImpAmp = sandhiState.impulse.amp;

    // Live GPU Neuro-Symbolic Panini Ashtadhyayi SIREN Hypernetwork + Lopa + Neural Multi-Background Fusion
    if (ekatvaSoloActive) {
      // Unified 4D Manifold stands as ONE indivisible hyperdimensional object (no separate 2D backdrop bleed, crisp obsidian contrast)
      c.horizonGain = clamp(effHorizonGain, 0.88, 1.08);
      c.exposure = Math.min(c.exposure, 1.05);
      c.bloomAmt = Math.min(c.bloomAmt, 0.24);
      c.neuralBgModeB = 0;
      c.neuralBgGainB = 0;
      c.neuralBgFuse = 0;
      c.neuralBgMix = 0.5;
      c.neuralZ0 = neuralOut ? neuralOut.z0 : null;
      c.neuralZ1 = neuralOut ? neuralOut.z1 : null;
    } else if (neuralOut && neuralOut.neuralBgFuse > 0.02) {
      const bgCap = autoOn ? 0.46 : 0.78;
      c.bloomAmt = Math.min(c.bloomAmt, autoOn ? 0.36 : 0.85);
      if (c.horizonMode < 0.5 || c.horizonGain < 0.05 || holo.horizon === 'preset') {
        c.horizonMode = neuralOut.bgModeA;
        c.horizonGain = bgCap;
      } else if (autoOn) {
        c.horizonGain = Math.min(c.horizonGain, bgCap);
      }
      c.neuralBgModeB = neuralOut.bgModeB;
      c.neuralBgGainB = bgCap;
      c.neuralBgFuse = neuralOut.neuralBgFuse;
      c.neuralBgMix = neuralOut.neuralBgMix;
      c.neuralZ0 = neuralOut.z0;
      c.neuralZ1 = neuralOut.z1;
    } else {
      c.neuralBgModeB = 0;
      c.neuralBgGainB = 0;
      c.neuralBgFuse = 0;
      c.neuralBgMix = 0.5;
      c.neuralZ0 = neuralOut ? neuralOut.z0 : null;
      c.neuralZ1 = neuralOut ? neuralOut.z1 : null;
      if (c.horizonMode > 37.5 && !neuralBrain) {
        ensureNeuralBrain();
      }
    }
    // Universal Abstract Expressionism Neural Style Cross-Morphing (fuses Kandinsky/De Kooning/Pollock/Rothko/Richter into ANY non-Ekatva world!)
    if (abexActiveAmt > 0.01 && !ekatvaSoloActive) {
      let abexMode = ABEX_MODE_MAP[style.abexStyle] || 69.0;
      if (style.abexStyle === 'auto') {
        const abexList = [69.0, 70.0, 71.0, 72.0, 73.0];
        const idx = Math.floor((simT * 0.08 + (neuralOut?.panini?.generation || 0) * 0.5) % abexList.length);
        abexMode = abexList[idx];
      }
      if (!neuralBrain) ensureNeuralBrain();
      const abexGainCap = autoOn ? 0.46 : 0.90;
      if (c.horizonMode < 0.5 || c.horizonGain < 0.04) {
        c.horizonMode = abexMode;
        c.horizonGain = Math.min(abexGainCap, 0.86 * abexActiveAmt);
      } else {
        c.neuralBgModeB = abexMode;
        c.neuralBgGainB = abexGainCap * abexActiveAmt;
        c.neuralBgFuse = clamp(Math.max(c.neuralBgFuse || 0, abexActiveAmt), 0, 1);
        c.neuralBgMix = clamp(abexActiveAmt * 0.85, 0, 0.90);
      }
      c.iridescence = clamp((c.iridescence || 0) + abexActiveAmt * 0.18, 0, autoOn ? 0.24 : 1.1);
      fluidGeoState.spin = clamp(fluidGeoState.spin + abexTorsion * 1.4, -3, 3);
    }
    if (activePanini) {
      c.paniniA = activePanini.pA;
      c.paniniB = activePanini.pB;
      c.paniniC = activePanini.pC;
      c.paniniD = activePanini.pD;
      c.paniniPrevA = activePanini.prevA;
      c.paniniPrevB = activePanini.prevB;
      c.paniniPrevC = activePanini.prevC;
      c.paniniPrevD = activePanini.prevD;
      c.paniniSutraMorph = activePanini.sutraMorph;
      c.paniniSirenW0 = activePanini.sirenW0;
      c.paniniSirenW1 = activePanini.sirenW1;
      c.paniniSirenW2 = activePanini.sirenW2;
      c.paniniSirenW3 = activePanini.sirenW3;
      c.paniniLopaVec = activePanini.lopaVec;
    } else {
      c.paniniSirenW0 = null;
      c.paniniSirenW1 = null;
      c.paniniSirenW2 = null;
      c.paniniSirenW3 = null;
      c.paniniLopaVec = null;
    }
    renderer.composite(c);
    const floraLiveAmt = clamp(
      Math.max(fx.sterrenbloem || 0, eff.horizon === 'sterrentuin' ? eff.wHorizon : 0, style.lineStyle === 'sterrentuin' ? 0.85 : 0),
      0, 1
    );
    if (floraLiveAmt > 0.005) {
      if (livingGarden) {
        livingGarden.render(t * holo.tempo, paused ? 0 : dt, floraLiveAmt, viewW, viewH, parallaxX, parallaxY, musicFrame, sandhiState);
      } else {
        ensureLivingGarden();
      }
    } else if (livingGarden) {
      livingGarden.render(t * holo.tempo, paused ? 0 : dt, 0, viewW, viewH, parallaxX, parallaxY, null, sandhiState);
    }
    fluidPointer.dx *= 0.65;
    fluidPointer.dy *= 0.65;
    if (Math.hypot(fluidPointer.dx, fluidPointer.dy) < 0.0005 && !dragActive) {
      fluidPointer.active = false;
    }
  }

  renderLogo(t, duur);
}

// =========================================================================
// STUDIO UI & BINDINGS (5 Categorieën · 5 Tabs · Mengtafel · Wiskunde · Menger)
// =========================================================================
const versionBtns = [];
const catBtns = [];
const spWorldTitle = document.getElementById('sp-world-title');
const spWorldSummary = document.getElementById('sp-world-summary');
const spCatKicker = document.getElementById('sp-cat-kicker');
const catChipsEl = document.getElementById('cat-chips');
const catSubEl = document.getElementById('cat-subtitle');
const versionListEl = document.getElementById('version-list');

// Lagen DOM
const chkLockLayers = document.getElementById('chk-lock-layers');
const selSefira = document.getElementById('sel-sefira');
const chkBliksem = document.getElementById('chk-bliksem');
const chkLogo = document.getElementById('chk-logo');
const selPerif = document.getElementById('sel-perif');
const selHorizon = document.getElementById('sel-horizon');
const slSefirot = document.getElementById('sl-sefirot');
const valSefirot = document.getElementById('val-sefirot');
const slYantra = document.getElementById('sl-yantra');
const valYantra = document.getElementById('val-yantra');
const slPerif = document.getElementById('sl-perif');
const valPerif = document.getElementById('val-perif');
const slHorizon = document.getElementById('sl-horizon');
const valHorizon = document.getElementById('val-horizon');
const slNeural = document.getElementById('sl-neural');
const valNeural = document.getElementById('val-neural');
const slTempo = document.getElementById('sl-tempo');
const valTempo = document.getElementById('val-tempo');
const slLayerSpread = document.getElementById('sl-layer-spread');
const valLayerSpread = document.getElementById('val-layer-spread');
const chkAutoBalance = document.getElementById('chk-auto-balance');
const selA = document.getElementById('sel-a');
const selB = document.getElementById('sel-b');

// Wiskunde & Menger DOM
const slSymN = document.getElementById('sl-sym-n'), valSymN = document.getElementById('val-sym-n');
const slPhi = document.getElementById('sl-phi'), valPhi = document.getElementById('val-phi');
const slCurv = document.getElementById('sl-curv'), valCurv = document.getElementById('val-curv');
const slHp = document.getElementById('sl-hp'), valHp = document.getElementById('val-hp');
const slHq = document.getElementById('sl-hq'), valHq = document.getElementById('val-hq');
const slRec = document.getElementById('sl-rec'), valRec = document.getElementById('val-rec');
const selMixForm = document.getElementById('sel-mix-form');
const selMixMode = document.getElementById('sel-mix-mode');
const slMixW = document.getElementById('sl-mix-w'), valMixW = document.getElementById('val-mix-w');
const selMixPalet = document.getElementById('sel-mix-palet');
const selMixMotion = document.getElementById('sel-mix-motion');
const selMixField = document.getElementById('sel-mix-field');

// Ruimte DOM
const slOrbit = document.getElementById('sl-orbit'), valOrbit = document.getElementById('val-orbit');
const slZoom = document.getElementById('sl-zoom'), valZoom = document.getElementById('val-zoom');
const slPersp = document.getElementById('sl-persp'), valPersp = document.getElementById('val-persp');
const slRelief = document.getElementById('sl-relief'), valRelief = document.getElementById('val-relief');
const slDof = document.getElementById('sl-dof'), valDof = document.getElementById('val-dof');
const slHyperW = document.getElementById('sl-hyperw'), valHyperW = document.getElementById('val-hyperw');
const selHplane = document.getElementById('sel-hplane');
const chkDimFlow = document.getElementById('chk-dimflow');

// Lijnkarakter & Fluid Dynamics DOM (Hoofdmenu + Sri Yantra Settings)
const homeLineChips = document.querySelectorAll('#home-line-chips .style-chip');
const homeFluidChips = document.querySelectorAll('#home-fluid-chips .fluid-chip');
const selLineStyle = document.getElementById('sel-line-style');
const slLineWidth = document.getElementById('sl-line-width'), valLineWidth = document.getElementById('val-line-width');
const slLineWidthQuick = document.getElementById('sl-line-width-quick'), valLineWidthQuick = document.getElementById('val-line-width-quick');
const slLineClarity = document.getElementById('sl-line-clarity'), valLineClarity = document.getElementById('val-line-clarity');
const slLineClarityQuick = document.getElementById('sl-line-clarity-quick'), valLineClarityQuick = document.getElementById('val-line-clarity-quick');
const btnWarpQuick = document.getElementById('btn-warp-quick');
const chkAutoWarp = document.getElementById('chk-auto-warp');
const slWarpSpeed = document.getElementById('sl-warp-speed'), valWarpSpeed = document.getElementById('val-warp-speed');
const selWarpScope = document.getElementById('sel-warp-scope');
const slLineFlex = document.getElementById('sl-line-flex'), valLineFlex = document.getElementById('val-line-flex');
const slLineGrain = document.getElementById('sl-line-grain'), valLineGrain = document.getElementById('val-line-grain');
const slLineFlow = document.getElementById('sl-line-flow'), valLineFlow = document.getElementById('val-line-flow');
const selFluidMode = document.getElementById('sel-fluid-mode');
const slFluidStr = document.getElementById('sl-fluid-str'), valFluidStr = document.getElementById('val-fluid-str');
const slFluidVort = document.getElementById('sl-fluid-vort'), valFluidVort = document.getElementById('val-fluid-vort');
const slFluidDiss = document.getElementById('sl-fluid-diss'), valFluidDiss = document.getElementById('val-fluid-diss');
const slFluidBuoy = document.getElementById('sl-fluid-buoy'), valFluidBuoy = document.getElementById('val-fluid-buoy');
const slFluidRefr = document.getElementById('sl-fluid-refr'), valFluidRefr = document.getElementById('val-fluid-refr');
const btnFluidClear = document.getElementById('btn-fluid-clear');

// Metallic Achtergrond DOM (Hoofdmenu + Sri Yantra Settings)
const homeMetalChips = document.querySelectorAll('#home-metal-chips .metal-chip');
const selMetalMode = document.getElementById('sel-metal-mode');
const selMetalTex = document.getElementById('sel-metal-tex');
const slMetalAmt = document.getElementById('sl-metal-amt'), valMetalAmt = document.getElementById('val-metal-amt');
const slMetalRough = document.getElementById('sl-metal-rough'), valMetalRough = document.getElementById('val-metal-rough');
const slMetalContrast = document.getElementById('sl-metal-contrast'), valMetalContrast = document.getElementById('val-metal-contrast');
const slMetalGeom = document.getElementById('sl-metal-geom'), valMetalGeom = document.getElementById('val-metal-geom');
const slMetalSpeed = document.getElementById('sl-metal-speed'), valMetalSpeed = document.getElementById('val-metal-speed');

// Smidse DOM
const fxRecipeChips = document.getElementById('fx-recipe-chips');
const slFxNalicht = document.getElementById('sl-fx-nalicht'), valFxNalicht = document.getElementById('val-fx-nalicht');
const chkFxP7 = document.getElementById('chk-fx-p7');
const slFxZwaarte = document.getElementById('sl-fx-zwaarte'), valFxZwaarte = document.getElementById('val-fx-zwaarte');
const slFxDisp = document.getElementById('sl-fx-disp'), valFxDisp = document.getElementById('val-fx-disp');
const slFxIrid = document.getElementById('sl-fx-irid'), valFxIrid = document.getElementById('val-fx-irid');
const slFxCaust = document.getElementById('sl-fx-caust'), valFxCaust = document.getElementById('val-fx-caust');
const slFxKlank = document.getElementById('sl-fx-klank'), valFxKlank = document.getElementById('val-fx-klank');
const slFxToon = document.getElementById('sl-fx-toon'), valFxToon = document.getElementById('val-fx-toon');
const slFxInv = document.getElementById('sl-fx-inv'), valFxInv = document.getElementById('val-fx-inv');
const slFxKal = document.getElementById('sl-fx-kal'), valFxKal = document.getElementById('val-fx-kal');
const slFxTorsie = document.getElementById('sl-fx-torsie'), valFxTorsie = document.getElementById('val-fx-torsie');
const slFxVortex = document.getElementById('sl-fx-vortex'), valFxVortex = document.getElementById('val-fx-vortex');
const slFxGloed = document.getElementById('sl-fx-gloed'), valFxGloed = document.getElementById('val-fx-gloed');
const slFxFlora = document.getElementById('sl-fx-flora'), valFxFlora = document.getElementById('val-fx-flora');
const slFxDhyana = document.getElementById('sl-fx-dhyana'), valFxDhyana = document.getElementById('val-fx-dhyana');
const slFxBhairavi = document.getElementById('sl-fx-bhairavi'), valFxBhairavi = document.getElementById('val-fx-bhairavi');
const slFxHexTunnel = document.getElementById('sl-fx-hextunnel'), valFxHexTunnel = document.getElementById('val-fx-hextunnel');
const selFxHexTunnelKind = document.getElementById('sel-fx-hextunnel-kind');
const selQuality = document.getElementById('sel-quality');

// Visual preview strips in the settings drawer (filled from the preview metadata, synced with the selects)
const perifVisualGrid = document.getElementById('perif-visual-grid');
const horizonVisualGrid = document.getElementById('horizon-visual-grid');
const spLineGrid = document.getElementById('sp-line-grid');
const spFluidGrid = document.getElementById('sp-fluid-grid');
const spMetalGrid = document.getElementById('sp-metal-grid');
const spMtexGrid = document.getElementById('sp-mtex-grid');
const spSoundGrid = document.getElementById('sp-sound-grid');

// Sparkling Flowers, Sacred Pantheon & Nada Shesha DOM (Main Menu, Layers, Nada tab, quiet sound pill)
const btnHomeFlora = document.getElementById('btn-home-flora');
const btnHomePantheon = document.getElementById('btn-home-pantheon');
const btnHomeHexTunnel = document.getElementById('btn-home-hextunnel');
const pantheonLiveBarEl = document.getElementById('pantheon-live-bar');
const pantheonLiveCountEl = document.getElementById('pantheon-live-count');
const pantheonLiveNamesEl = document.getElementById('pantheon-live-names');
const btnPantheonShift = document.getElementById('btn-pantheon-shift');
const btnHomeDhyana = document.getElementById('btn-home-dhyana');
const btnHomeBhairavi = document.getElementById('btn-home-bhairavi');
const btnShrineDhyana = document.getElementById('btn-shrine-dhyana');
const btnShrineBhairavi = document.getElementById('btn-shrine-bhairavi');
const stutiWhisperEl = document.getElementById('stuti-whisper');
const nadaStutiLineEl = document.getElementById('nada-stuti-line');
const nadaStutiMeaningEl = document.getElementById('nada-stuti-meaning');
const btnStutiNext = document.getElementById('btn-stuti-next');
const chkStutiWhisper = document.getElementById('chk-stuti-whisper');
const homeSoundChips = document.querySelectorAll('#home-sound-chips .sound-chip');
const selNadaPreset = document.getElementById('sel-nada-preset');
const selNadaRaga = document.getElementById('sel-nada-raga');
const slNadaVol = document.getElementById('sl-nada-vol'), valNadaVol = document.getElementById('val-nada-vol');
const slNadaJawari = document.getElementById('sl-nada-jawari'), valNadaJawari = document.getElementById('val-nada-jawari');
const slNadaReverb = document.getElementById('sl-nada-reverb'), valNadaReverb = document.getElementById('val-nada-reverb');
const slNadaCouple = document.getElementById('sl-nada-couple'), valNadaCouple = document.getElementById('val-nada-couple');
const nadaStatusEl = document.getElementById('nada-status');
const nadaMeterFill = document.getElementById('nada-meter-fill');
const btnNadaStrike = document.getElementById('btn-nada-strike');
const btnSoundQuick = document.getElementById('btn-sound-quick');

// Build a row of preview swatches: one button per option, the artwork is painted lazily by
// populatePreviewThumbs. The strip keeps its buttons for fast syncing.
function buildSwatchStrip(container, metaList, group, onPick, { className = '' } = {}) {
  if (!container) return;
  container.textContent = '';
  for (const m of metaList) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className ? `vp-swatch ${className}` : 'vp-swatch';
    b.dataset.value = m.id;
    b.dataset.previewGroup = group;
    b.dataset.previewId = m.id;
    b.title = `${m.label}: ${m.sub}`;
    b.setAttribute('aria-pressed', 'false');
    const img = document.createElement('img');
    img.className = 'vp-thumb';
    img.width = 160;
    img.height = 92;
    img.alt = '';
    img.draggable = false;
    img.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = m.label;
    b.append(img, label);
    b.onclick = () => onPick(m.id);
    container.appendChild(b);
  }
  container._swatches = Array.from(container.children);
  container._value = undefined;
}

// Mark the active swatch. Only when the value really changes do we scroll it into view inside
// its own strip (never the drawer itself), and only while the strip is visible.
function syncSwatchStrip(container, value) {
  const list = container?._swatches;
  if (!list) return;
  if (container._value === value) return;
  container._value = value;
  let activeBtn = null;
  for (const b of list) {
    const on = b.dataset.value === value;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
    if (on) activeBtn = b;
  }
  if (activeBtn) revealSwatch(container, activeBtn);
}

// .vp-strip is position: relative, so offsetLeft is measured inside the strip's own scroll content.
function revealSwatch(container, btn) {
  if (!btn || container.offsetParent === null) return;
  const left = btn.offsetLeft;
  const right = left + btn.offsetWidth;
  if (left < container.scrollLeft || right > container.scrollLeft + container.clientWidth) {
    container.scrollLeft = Math.max(0, left - 8);
  }
}

// When a pane becomes visible, bring every active swatch into view and paint its previews.
// Each pane is handed to the lazy painter once; its observer keeps watching swatches that are
// still scrolled out of sight, so a second call would only stack up observers.
const panesPopulated = new WeakSet();
function revealPane(paneEl) {
  if (!paneEl) return;
  if (!panesPopulated.has(paneEl)) {
    panesPopulated.add(paneEl);
    lazyPopulatePreviewThumbs(paneEl, { lazy: false, budgetMs: 14 });
  }
  requestAnimationFrame(() => {
    paneEl.querySelectorAll('.vp-strip').forEach(strip => {
      revealSwatch(strip, strip.querySelector('.active'));
    });
  });
}

function setCardGroup(nodes, attr, value) {
  nodes.forEach(btn => {
    const on = btn.getAttribute(attr) === value;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
}

// =========================================================================
// NADA SHESHA · sound controls, status line and live level meter
// =========================================================================
const NADA_NAMES = Object.fromEntries(NADA_PRESETS.map(p => [p.id, p.name]));
let nadaPending = null;   // soundscape that is starting up right now
let nadaError = '';       // last start problem, shown in the status line
let nadaRequestId = 0;

// Start or stop a soundscape. Call it straight from a click or tap: browsers only allow
// audio to start inside a user gesture.
async function applyNadaPreset(id, { quiet = false } = {}) {
  if (!nada) {
    nadaError = 'Web Audio is not available in this browser.';
    updateNadaUI();
    return false;
  }
  if (!NADA_NAMES[id]) return false;
  const req = ++nadaRequestId;
  nadaError = '';
  nadaPending = id === 'uit' ? null : id;
  syncNadaContext();
  updateNadaUI();
  let res;
  try {
    res = await nada.setPreset(id);
  } catch (err) {
    res = { ok: false, error: err?.message || 'Audio unavailable.' };
  }
  if (req !== nadaRequestId) return false; // a newer choice took over
  nadaPending = null;
  if (!res || !res.ok) {
    const msg = res?.error || 'Audio unavailable.';
    nadaError = /gesture/i.test(msg) ? 'Sound is ready. Tap a soundscape or the Sound button to start it.' : msg;
    if (!quiet) saveStatus.textContent = nadaError;
  } else if (!quiet) {
    saveStatus.textContent = id === 'uit' ? 'Nada Shesha sound off.' : `Nada Shesha: ${NADA_NAMES[id]}.`;
  }
  updateNadaUI();
  return Boolean(res?.ok);
}

function updateNadaUI() {
  const state = nada ? nada.getState() : null;
  const tel = nada ? nada.getTelemetry() : null;
  const preset = nadaPending || (state ? state.preset : 'uit');
  const playing = Boolean(tel && tel.active);

  setCardGroup(homeSoundChips, 'data-sound-preset', preset);
  homeSoundChips.forEach(b => b.classList.toggle('playing', playing && b.getAttribute('data-sound-preset') === preset));
  syncSwatchStrip(spSoundGrid, preset);
  spSoundGrid?._swatches?.forEach(b => b.classList.toggle('playing', playing && b.dataset.value === preset));
  if (selNadaPreset) selNadaPreset.value = preset;
  if (state) {
    if (selNadaRaga) selNadaRaga.value = state.raga;
    if (slNadaVol) { slNadaVol.value = String(state.volume); valNadaVol.textContent = Math.round(state.volume * 100) + '%'; }
    if (slNadaJawari) { slNadaJawari.value = String(state.jawari); valNadaJawari.textContent = Math.round(state.jawari * 100) + '%'; }
    if (slNadaReverb) { slNadaReverb.value = String(state.reverb); valNadaReverb.textContent = Math.round(state.reverb * 100) + '%'; }
    if (slNadaCouple) { slNadaCouple.value = String(state.coupling); valNadaCouple.textContent = Math.round(state.coupling * 100) + '%'; }
  }

  if (btnSoundQuick) {
    const on = preset !== 'uit';
    btnSoundQuick.classList.toggle('playing', on && playing);
    btnSoundQuick.classList.toggle('pending', Boolean(nadaPending));
    btnSoundQuick.setAttribute('aria-pressed', String(on));
    const tip = on ? `Nada Shesha: ${NADA_NAMES[preset]}. Click to turn the sound off.` : 'Play Nada Shesha sound';
    btnSoundQuick.title = tip;
    btnSoundQuick.setAttribute('aria-label', tip);
  }

  if (nadaStatusEl) {
    let txt = 'Silent. Choose a soundscape or strike a bowl.';
    let cls = '';
    if (!nada) { txt = 'Web Audio is not available in this browser.'; cls = 'err'; }
    else if (nadaPending) { txt = `Starting ${NADA_NAMES[nadaPending]}...`; }
    else if (tel && tel.micError) { txt = tel.micError; cls = 'err'; }
    else if (nadaError) { txt = nadaError; cls = 'err'; }
    else if (playing && preset === 'mic') { txt = 'Mic Cymatics · listening to your voice and the room'; cls = 'live'; }
    else if (playing) { txt = `${NADA_NAMES[preset]} · Raga ${tel.ragaName}${state.raga === 'auto' ? ' (follows this world)' : ''}`; cls = 'live'; }
    else if (preset !== 'uit') { txt = `${NADA_NAMES[preset]} is paused. Tap a soundscape to resume.`; }
    if (nadaStatusEl.textContent !== txt) nadaStatusEl.textContent = txt;
    if (nadaStatusEl.className !== cls) nadaStatusEl.className = cls;
  }
  document.querySelector('[data-tab="nada"]')?.classList.toggle('modified', preset !== 'uit');
  if (!playing && nadaMeterFill && nadaMeterIdx !== 0) {
    nadaMeterIdx = 0;
    nadaMeterFill.style.width = METER_WIDTHS[0];
  }
}

// Live level meter: at most ~15 updates per second, only while the Nada tab is open,
// with pre-built width strings so the render loop allocates nothing.
const METER_WIDTHS = Array.from({ length: 101 }, (_, i) => `${i}%`);
let nadaMeterAt = 0;
let nadaMeterIdx = -1;
let nadaWasActive = false;
let lastStutiLine = '';
let lastStutiCtxEntry = null;
let lastStutiCtxLine = '';
function syncStutiDisplay(tel) {
  let line = '';
  let meaning = '';
  const stutiPlaying = tel && tel.active && tel.preset === 'bhairavi-stuti' && tel.stutiLine;
  if (stutiPlaying) {
    line = tel.stutiLine;
    meaning = tel.stutiMeaning || '';
  } else if (manualStutiStep >= 0) {
    const e = getStutiCycleEntry(manualStutiStep);
    line = e.line;
    meaning = e.meaning;
  } else {
    const e = resolveStutiForContext(nadaCtx);
    // Runs every frame: only rebuild the line when the resonating name changes
    if (e !== lastStutiCtxEntry) {
      lastStutiCtxEntry = e;
      lastStutiCtxLine = `Jai Bhairavi Devi ${e.sanskrit}`;
    }
    line = lastStutiCtxLine;
    meaning = e.meaning;
  }
  if (line !== lastStutiLine) {
    lastStutiLine = line;
    if (nadaStutiLineEl) nadaStutiLineEl.textContent = line;
    if (nadaStutiMeaningEl) nadaStutiMeaningEl.textContent = meaning;
    if (stutiWhisperEl) {
      const sEl = stutiWhisperEl.querySelector('.sw-sanskrit');
      const mEl = stutiWhisperEl.querySelector('.sw-meaning');
      if (sEl) sEl.textContent = line;
      if (mEl) mEl.textContent = meaning;
    }
  }
  if (stutiWhisperEl) {
    const shouldShow = showStutiWhisper && (
      stutiPlaying ||
      fx.bhairaviAmt > 0.05 ||
      fx.dhyanaAmt > 0.05 ||
      actieveVersie.vorm === 'dhyanalinga' ||
      actieveVersie.vorm === 'linga-bhairavi' ||
      actieveVersie.vorm === 'dhyana-bhairavi-sangam' ||
      manualStutiStep >= 0
    );
    stutiWhisperEl.hidden = !shouldShow;
  }
}

function tickNadaMeter(tel, nowMs) {
  if (tel.active !== nadaWasActive) {
    // Sound started or stopped by itself (for example the microphone was unplugged)
    nadaWasActive = tel.active;
    updateNadaUI();
  }
  syncStutiDisplay(tel);
  if (!studioOpen || actieveTab !== 'nada' || !nadaMeterFill) return;
  if (nowMs - nadaMeterAt < 66) return;
  nadaMeterAt = nowMs;
  const level = tel.active ? Math.min(1, tel.rms * 2.6 + tel.pulse * 0.35) : 0;
  const idx = Math.round(level * 100);
  if (idx !== nadaMeterIdx) {
    nadaMeterIdx = idx;
    nadaMeterFill.style.width = METER_WIDTHS[idx];
  }
}

// The quiet sound pill sits right next to the Menu button, whatever that button's width is.
function positionSoundPill() {
  if (!btnSoundQuick || !btnOpenMenu) return;
  const r = btnOpenMenu.getBoundingClientRect();
  if (r.width > 0) btnSoundQuick.style.left = `${Math.round(r.right + 8)}px`;
}

const btnSave = document.getElementById('btn-save');
const btnSaveQuick = document.getElementById('btn-save-quick');
const btnMusicQuick = document.getElementById('btn-music-quick');
const btnAutoQuick = document.getElementById('btn-auto-quick');
const btnHomeMusic = document.getElementById('btn-home-music');
const btnHomeAuto = document.getElementById('btn-home-auto');
const btnMrSystem = document.getElementById('btn-mr-system');
const btnMrMic = document.getElementById('btn-mr-mic');
const btnMrStop = document.getElementById('btn-mr-stop');
const slMrSens = document.getElementById('sl-mr-sens');
const valMrSens = document.getElementById('val-mr-sens');
const mrStatusEl = document.getElementById('mr-status');
const mrBpmEl = document.getElementById('mr-bpm');
const mrMeterFills = [...document.querySelectorAll('#mr-meter-grid .mr-bar-fill')];
const mqMiniBars = [...document.querySelectorAll('#btn-music-quick .mq-bars i')];
const btnAutoToggle = document.getElementById('btn-auto-toggle');
const btnAutoNext = document.getElementById('btn-auto-next');
const selAutoPace = document.getElementById('sel-auto-pace');
const valAutoChapter = document.getElementById('val-auto-chapter');

const paniniWhisperEl = document.getElementById('panini-whisper');
const btnParaBindu = document.getElementById('btn-para-bindu');
const pwVakLabel = document.getElementById('pw-vak-label');
const btnPaniniNext = document.getElementById('btn-panini-next');

function syncPaniniWhisperUI(sState, nOut) {
  if (!paniniWhisperEl) return;
  if (pwVakLabel && sState) {
    pwVakLabel.textContent = sState.stage;
  }
  if (btnParaBindu && sState) {
    btnParaBindu.dataset.stage = sState.stage.toLowerCase();
  }
  const pState = (nOut && nOut.panini)
    ? nOut.panini
    : (neuralBrain ? neuralBrain.getOutput().panini : null);
  if (btnPaniniNext && pState && pState.sutra) {
    btnPaniniNext.textContent = pState.sutra;
    if (pState.prakriyaTrace) {
      btnPaniniNext.title = `Prakriya: ${pState.prakriyaTrace} | Shiva-Sutra: ${pState.shivaSutra || ''} | Click to invoke next unseen Sutra`;
    }
  }
}

function syncMusicMetersUI(f, neuralOut = null) {
  if (!f) return;
  for (let i = 0; i < 6; i++) {
    const v = clamp(f.bars[i] || 0, 0, 1);
    if (mqMiniBars[i]) mqMiniBars[i].style.height = `${Math.round(3 + v * 10)}px`;
    if (studioOpen && mrMeterFills[i]) mrMeterFills[i].style.height = `${Math.round(3 + v * 21)}px`;
  }
  if (mrBpmEl) {
    const moodPart = neuralOut ? ` · ${neuralOut.mood}` : '';
    mrBpmEl.textContent = f.active
      ? `${f.bpm} BPM · ${f.dominantNote}${moodPart}`
      : '-- BPM';
  }
  if (mrStatusEl && neuralOut && f.active) {
    mrStatusEl.textContent = neuralOut.panini
      ? `Panini Sutra: ${neuralOut.panini.sutra}`
      : `Neural Fusion: ${neuralOut.bgPairLabel}`;
  }
  const mqLabel = btnMusicQuick?.querySelector('.mq-label');
  if (mqLabel) {
    mqLabel.textContent = f.active ? `${f.bpm} BPM` : 'Music Sync';
  }
}

function syncMusicAndAutoUI() {
  const mState = musicReactor ? musicReactor.getState() : { active: false, status: 'Idle. Share system or tab audio to react to your music.' };
  const aState = autoDirector ? autoDirector.getState() : { active: false, pace: 'flowing', chapterName: 'Off' };

  if (btnMusicQuick) {
    btnMusicQuick.classList.toggle('listening', mState.active);
    btnMusicQuick.setAttribute('aria-pressed', String(mState.active));
  }
  if (btnHomeMusic) {
    btnHomeMusic.classList.toggle('active', mState.active);
    btnHomeMusic.textContent = mState.active ? `♫ Listening (${mState.bpm} BPM)` : '♫ Music Sync (System Audio)';
  }
  if (btnMrStop) btnMrStop.hidden = !mState.active;
  if (mrStatusEl) mrStatusEl.textContent = mState.status;
  if (!mState.active) {
    for (let i = 0; i < 6; i++) {
      if (mqMiniBars[i]) mqMiniBars[i].style.height = '3px';
      if (mrMeterFills[i]) mrMeterFills[i].style.height = '3px';
    }
    if (mrBpmEl) mrBpmEl.textContent = '-- BPM';
    const mqLabel = btnMusicQuick?.querySelector('.mq-label');
    if (mqLabel) mqLabel.textContent = 'Music Sync';
  }

  if (btnAutoQuick) {
    btnAutoQuick.classList.toggle('active', aState.active);
    btnAutoQuick.setAttribute('aria-pressed', String(aState.active));
  }
  if (btnHomeAuto) {
    btnHomeAuto.classList.toggle('auto-on', aState.active);
    btnHomeAuto.textContent = aState.active ? '✦ Auto Alchemy: On' : '✦ Auto Alchemy Mode';
  }
  if (btnAutoToggle) {
    btnAutoToggle.textContent = aState.active ? 'Auto Alchemy: On' : 'Auto Alchemy: Off';
    btnAutoToggle.setAttribute('aria-pressed', String(aState.active));
    btnAutoToggle.classList.toggle('prim', aState.active);
  }
  if (valAutoChapter) valAutoChapter.textContent = aState.active ? aState.chapterName : 'Off';
}

let autoToastTimer = 0;
function showAutoAlchemyWhisper(text) {
  const toast = document.getElementById('creations-toast');
  const toastMsg = document.getElementById('creations-toast-msg');
  const toastSave = document.getElementById('creations-toast-save');
  if (toast && toastMsg) {
    toastMsg.textContent = text;
    if (toastSave) toastSave.hidden = true;
    toast.hidden = false;
    clearTimeout(autoToastTimer);
    autoToastTimer = setTimeout(() => { toast.hidden = true; }, 2800);
  }
}

const neuralBrainCallbacks = {
  getLineStyle: () => style.lineStyle,
  getFluidMode: () => style.fluidMode,
  getWorldId: () => actieveVersie?.id || '',
  applyNeuralTypes: ({ lineStyle, fluidMode, metalMode, floraAmt, tunnelAmt, tunnelKind, pantheonAmt, moodLabel, bgPairLabel, isDrop }) => {
    const autoOwn = !!(autoDirector && autoDirector.isActive());
    if (!autoOwn) {
      if (lineStyle && VALID_LINE_STYLES.has(lineStyle)) applyLineStylePreset(lineStyle, { fromUser: false });
      if (fluidMode) applyFluidPreset(fluidMode, { fromUser: false });
      if (metalMode) applyMetalPreset(metalMode, { fromUser: false });
      if (typeof floraAmt === 'number') {
        fx.sterrenbloem = Math.min(floraAmt, 0.62);
        if (fx.sterrenbloem > 0.05) laadFloraGarden();
      }
      if (typeof tunnelAmt === 'number') {
        fx.hexTunnelAmt = Math.min(tunnelAmt, 0.42);
        fx.hexTunnelKind = tunnelKind || 0;
      }
      if (typeof pantheonAmt === 'number') {
        fx.pantheon = Math.min(pantheonAmt, 0.58);
        if (fx.pantheon > 0.05) ensureLivingPantheon('pantheon', actieveVersie?.id || '');
      }
    }
    if (isDrop && livingGarden && (fx.sterrenbloem || 0) > 0.15) {
      livingGarden.transformBouquet(0.5, 0.78, { force: true });
    }
    if (valAutoChapter && moodLabel) valAutoChapter.textContent = moodLabel;
    if (isDrop && bgPairLabel) showAutoAlchemyWhisper(`Neural Shift · ${moodLabel} (${bgPairLabel})`);
  },
  triggerNeuralWorld: (worldId) => {
    const nextV = VERSIES.find((x) => x.id === worldId);
    if (!nextV || nextV.id === actieveVersie?.id) return;
    autoWarp.active = true;
    autoWarp.nextVersie = nextV;
    autoWarp.phase = Math.max(autoWarp.phase, autoWarp.holdSec);
  },
};

const autoDirectorCallbacks = {
  getLineStyle: () => style.lineStyle,
  getFluidMode: () => style.fluidMode,
  getMetalMode: () => style.metalMode,
  getPerif: () => holo.periferie,
  getWorldId: () => actieveVersie?.id || '',
  applyVisualState: ({ lineStyle, fluidMode, metalMode, perif, tunnelKind, echos, chapterName, announce }) => {
    if (lineStyle && VALID_LINE_STYLES.has(lineStyle)) applyLineStylePreset(lineStyle, { fromUser: false });
    if (fluidMode) applyFluidPreset(fluidMode, { fromUser: false });
    if (metalMode) applyMetalPreset(metalMode, { fromUser: false });
    if (perif) {
      holo.periferie = perif;
    }
    if (typeof tunnelKind === 'number') fx.hexTunnelKind = tunnelKind;
    if (typeof echos === 'number') fx.echos = echos;
    syncMusicAndAutoUI();
    if (announce && chapterName) showAutoAlchemyWhisper(`Auto Alchemy · ${chapterName}`);
  },
  triggerWorldMorph: (worldId) => {
    const nextV = VERSIES.find((x) => x.id === worldId);
    if (!nextV || nextV.id === actieveVersie?.id) return;
    autoWarp.active = true;
    autoWarp.nextVersie = nextV;
    autoWarp.phase = Math.max(autoWarp.phase, autoWarp.holdSec);
  },
  transformFlowers: () => {
    if (livingGarden) livingGarden.transformBouquet(0.5, 0.78, { force: true });
  },
  blendContinuous: (t) => {
    const r = t.smoothRate || 0.03;
    fx.sterrenbloem = fx.sterrenbloem + (t.flora - fx.sterrenbloem) * r;
    if (fx.sterrenbloem > 0.04) laadFloraGarden();
    fx.hexTunnelAmt = (fx.hexTunnelAmt || 0) + (t.tunnelAmt - (fx.hexTunnelAmt || 0)) * r;
    fx.pantheon = (fx.pantheon || 0) + (t.pantheon - (fx.pantheon || 0)) * r;
    if (fx.pantheon > 0.04) ensureLivingPantheon('pantheon', actieveVersie?.id || '');
    fx.dispersie = fx.dispersie + (t.dispersie - fx.dispersie) * r;
    fx.iridescentie = fx.iridescentie + (t.iridescentie - fx.iridescentie) * r;
    fx.caustics = fx.caustics + (t.caustics - fx.caustics) * r;
    style.fluidStrength = style.fluidStrength + (t.fluidIntensity - style.fluidStrength) * r;
    style.metalAmt = style.metalAmt + (t.metalIntensity - style.metalAmt) * r;
    if (!dragActive) {
      cam.zoom = cam.zoom + (t.camZoom - cam.zoom) * (r * 0.45);
      cam.pitch = cam.pitch + (t.camPitch - cam.pitch) * (r * 0.40);
      cam.orbitSpeed = cam.orbitSpeed + (t.camOrbitSpeed - cam.orbitSpeed) * (r * 0.35);
      cam.hyperW = cam.hyperW + (t.camHyperW - cam.hyperW) * (r * 0.45);
    }
  },
};

async function startMusicSync(mode = 'system', { openViewer = false } = {}) {
  const mr = await ensureMusicReactor();
  let res;
  if (mode === 'mic') res = await mr.startMicAudio();
  else if (mode === 'demo') res = mr.startDemoPulse(124);
  else res = await mr.startSystemAudio();
  syncMusicAndAutoUI();
  if (res.ok) {
    if (openViewer && homeMenuEl && !homeMenuEl.classList.contains('hidden')) {
      setHomeMenuOpen(false);
    }
    ensureLoopRunning();
    showAutoAlchemyWhisper(`♫ ${res.message}`);
  } else if (res.message) {
    showAutoAlchemyWhisper(res.message);
  }
  return res;
}

async function stopMusicSync() {
  if (musicReactor) musicReactor.stop('Music Sync off.');
  syncMusicAndAutoUI();
}

async function setAutoAlchemyActive(enabled, { openViewer = false } = {}) {
  const ad = await ensureAutoDirector();
  if (enabled) {
    autoWarp.active = true;
    ad.start(autoDirectorCallbacks);
    if (openViewer && homeMenuEl && !homeMenuEl.classList.contains('hidden')) {
      setHomeMenuOpen(false);
    }
    ensureLoopRunning();
  } else {
    ad.stop();
  }
  syncMusicAndAutoUI();
  return ad.getState();
}

btnMusicQuick?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  if (musicReactor && musicReactor.getState().active) stopMusicSync();
  else startMusicSync('system');
});
btnHomeMusic?.addEventListener('click', () => {
  if (musicReactor && musicReactor.getState().active) stopMusicSync();
  else startMusicSync('system', { openViewer: true });
});
btnMrSystem?.addEventListener('click', () => startMusicSync('system'));
btnMrMic?.addEventListener('click', () => startMusicSync('mic'));
btnMrStop?.addEventListener('click', () => stopMusicSync());
slMrSens?.addEventListener('input', async () => {
  const v = parseFloat(slMrSens.value) || 0.82;
  if (valMrSens) valMrSens.textContent = `${Math.round(v * 100)}%`;
  const mr = await ensureMusicReactor();
  mr.setSensitivity(v);
});

btnAutoQuick?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  const isOn = !!(autoDirector && autoDirector.isActive());
  setAutoAlchemyActive(!isOn);
});
btnHomeAuto?.addEventListener('click', () => {
  const isOn = !!(autoDirector && autoDirector.isActive());
  setAutoAlchemyActive(!isOn, { openViewer: !isOn });
});
const btnStepMusicMic = document.getElementById('btn-step-music-mic');
const btnModeAuto = document.getElementById('btn-mode-auto');
const btnModeBuild = document.getElementById('btn-mode-build');
const hmModeAutoEl = document.getElementById('hm-mode-auto');
const hmModeBuildEl = document.getElementById('hm-mode-build');
const btnAutoLaunch = document.getElementById('btn-auto-launch');
const stepTabs = [...document.querySelectorAll('.hm-step-tab')];
const stepPanes = [...document.querySelectorAll('.hm-step-pane')];
const btnStepPrev = document.getElementById('btn-step-prev');
const btnStepNext = document.getElementById('btn-step-next');
const btnStepEnter = document.getElementById('btn-step-enter');
const hmRecipePill = document.getElementById('hm-recipe-pill');
const familyBtns = [...document.querySelectorAll('#hm-family-tabs .hm-family-btn')];

// 3 Major Form Families dividing the 13 categories cleanly in Step 1
const FORM_FAMILIES = {
  sacred:    ['bron', 'tempels', 'goden', 'tibet'],
  nature:    ['bloemen', 'ijzerwerk'],
  synthesis: ['ekatva', 'visuele-meesters', 'abstract-expr', 'oneindig', 'hexeosis', 'pxlpshr', 'lichtsmidse'],
};
let activeMainMode = 'build'; // 'auto' | 'build'
let activeBuildStep = 1;      // 1..5
let activeFormFamily = 'sacred';
let autoAudioPref = 'system'; // 'system' | 'mic' | 'nada' | 'silent'
let autoPacePref = 'flowing';
const autoInfPref = { worlds: true, fluidsAndMetal: true, flowers: true, tunnelsAndPantheon: true };

const STEP_NEXT_LABELS = {
  1: 'Next: Palette & Surface ›',
  2: 'Next: Motion ›',
  3: 'Next: Layers ›',
  4: 'Next: Sound ›',
  5: 'Launch Yantra ›',
};

const CURATED_HOME_PALETTES = [
  { id: 'wereld',            name: 'Form Default',       sub: 'Follow chosen 3D form' },
  { id: 'goud-kobalt',       name: 'Gold & Cobalt',      sub: 'Classic afterglow' },
  { id: 'sri-tempel',        name: 'Sri Temple Gold',    sub: 'Saffron & vermilion' },
  { id: 'dhyanalinga',       name: 'Dhyanalinga',        sub: 'Obsidian & copper' },
  { id: 'lingaBhairavi',     name: 'Linga Bhairavi',     sub: 'Kumkum fire & gold' },
  { id: 'isfahan-lapis',     name: 'Isfahan Lapis',      sub: 'Cobalt & warm gold' },
  { id: 'indra-kristal',     name: 'Indra Crystal',      sub: 'Cyan & ultraviolet' },
  { id: 'sterrentuin',       name: 'Starlight Garden',   sub: 'Nocturnal jewel tones' },
  { id: 'tibet-vuur',        name: 'Tibetan Fire',       sub: 'Cinnabar & gold leaf' },
  { id: 'tibet-tara',        name: 'Green Tara',         sub: 'Malachite & temple gold' },
  { id: 'tibet-kalachakra',  name: 'Kalachakra',         sub: 'Azurite, gold & ruby' },
  { id: 'inf-hilbert',       name: 'Hilbert Infinity',   sub: 'Sapphire & violet star' },
  { id: 'inf-hopf',          name: 'Hopf Prism',         sub: 'Amethyst & electric cyan' },
  { id: 'god-surya',         name: 'Solar Surya',        sub: 'Molten solar gold' },
  { id: 'god-kali',          name: 'Midnight Kali',      sub: 'Deep indigo & crimson' },
  { id: 'god-krishna',       name: 'Peacock Krishna',    sub: 'Teal, sapphire & gold' },
  { id: 'bloem-lotus4d',     name: '4D Lotus Rose',      sub: 'Rose quartz & pearl' },
  { id: 'ijzer-bismut',      name: 'Bismuth Spectrum',   sub: 'Iridescent crystal' },
  { id: 'zilver',            name: 'Moon Silver',        sub: 'Pure monochrome light' },
];

const CURATED_LINE_COLOR_ALGOS = [
  { id: 'uit',               name: 'Palette Classic',         sub: 'Pure chosen palette',          grad: 'linear-gradient(90deg, #c98632, #f5d68f, #5aa8e8)' },
  { id: 'siren-chroma',      name: 'Neural SIREN Chroma',     sub: '2-layer GPU neural waves',     grad: 'linear-gradient(90deg, #ff4fa3, #7c6bff, #28f0d8, #ffd966)' },
  { id: 'panini-sandhi',     name: 'Panini Sandhi Spectrum',  sub: 'Pratyahara & Lopa phase',      grad: 'linear-gradient(90deg, #ff7b3a, #f5d68f, #68b8ff, #b46cff)' },
  { id: 'quantum-newton',    name: 'Newton Phase Optics',     sub: 'Thin-film prism interference', grad: 'linear-gradient(90deg, #2b4c7e, #e8eef6, #e8c474, #a83c32)' },
  { id: 'hopf-prism',        name: '4D Hopf Chromatic Flow',  sub: 'S3 fiber spectral ribbon',     grad: 'linear-gradient(90deg, #3cf2ff, #8a64ff, #ff58a6, #ffcf56)' },
  { id: 'neural-biolum',     name: 'Neural Bioluminescence',  sub: 'Sapphire veins, gold sparks',  grad: 'linear-gradient(90deg, #1b52d6, #7a32d6, #28f0c2, #ffd662)' },
  { id: 'cellular-automata', name: 'Quantum Cellular XOR',    sub: 'Bitwise fractal parity cells', grad: 'repeating-linear-gradient(90deg, #14d8ff 0 18%, #ff3d9e 18% 36%, #ffea6b 36% 50%)' },
  { id: 'blackbody-forge',   name: 'Planck Blackbody Forge',  sub: '1800K ember to stellar cyan',  grad: 'linear-gradient(90deg, #b81408, #ff8f1a, #fff0c2, #9ee0ff)' },
  { id: 'voronoi-kintsugi',  name: 'Voronoi Kintsugi',        sub: 'Sapphire facets & 24k seams',  grad: 'linear-gradient(90deg, #1a3d9e, #ffda5c 48%, #612485)' },
  { id: 'fm-crt-glitch',     name: 'PXLPSHR FM / CRT',        sub: 'Scanline phase & RGB split',   grad: 'repeating-linear-gradient(90deg, #ff2e63 0 12%, #00f5d4 12% 24%, #6a4cff 24% 36%)' },
  { id: 'cymatic-chladni',   name: 'Chladni Wave Nodes',      sub: 'Crimson peaks & cyan nodes',   grad: 'linear-gradient(90deg, #fa5742, #d6faff 50%, #3870f5)' },
  { id: 'bismuth-terrace',   name: 'Bismuth Oxide Terraces',  sub: 'Stepped rainbow crystal',      grad: 'repeating-linear-gradient(90deg, #7f4dff 0 20%, #1ec9b8 20% 40%, #ff54a6 40% 60%, #ffd25c 60% 80%)' },
  { id: 'hyperbolic-escher', name: 'Hyperbolic Poincare',     sub: 'Mobius circle-inversion tiles',grad: 'linear-gradient(90deg, #1ab8a8, #f5bd47, #5c38e0)' },
  { id: 'dna-braid',         name: 'Double-Helix Braid',      sub: 'Twin chiral spectral strands', grad: 'linear-gradient(90deg, #ffa833, #f55cd6, #479eff)' },
  { id: 'hilbert-bitfield',  name: 'Morton Z-Order Bitfield', sub: 'Recursive digital bit mosaic', grad: 'repeating-linear-gradient(90deg, #4df2ff 0 15%, #9e5cff 15% 30%, #ffe65c 30% 45%)' },
  { id: 'akasha-sonar',      name: 'Akasha Wave Tomography',  sub: 'Live wave-equation sonar',     grad: 'linear-gradient(90deg, #1457ad, #2eebda, #ffe08f)' },
  { id: 'kandinsky-chord',   name: 'Kandinsky Synesthesia',   sub: 'Bauhaus discs & gold chords',  grad: 'linear-gradient(90deg, #d82c20, #2358c8, #f2be35, #12141c)' },
  { id: 'dekooning-impasto', name: 'De Kooning Impasto',      sub: 'Slashing oil brush ridges',    grad: 'linear-gradient(90deg, #183a8c, #cf2a1e, #f4c852, #f8f4e8)' },
  { id: 'pollock-drip',      name: 'Pollock Fractal Drip',    sub: 'Ballistic action-paint web',   grad: 'repeating-linear-gradient(90deg, #f5e6c8 0 10%, #d96b27 10% 20%, #2a6898 20% 30%, #ffd85c 30% 42%)' },
  { id: 'rothko-veil',       name: 'Rothko Color-Field',      sub: 'Breathing crimson & indigo',   grad: 'linear-gradient(90deg, #7a1218, #d4521e, #e89c30, #161c42)' },
  { id: 'richter-squeegee',  name: 'Richter Squeegee Strata', sub: 'Scraped oil & Af Klint spiral',grad: 'repeating-linear-gradient(90deg, #1f549c 0 18%, #e8aa30 18% 34%, #b82c38 34% 48%, #48c8b8 48% 64%)' },
];

const homePaletteChipsEl = document.getElementById('home-palette-chips');
const homeLineAlgoChipsEl = document.getElementById('home-line-algo-chips');
const selLineColorAlgo = document.getElementById('sel-line-color-algo');

function setLineColorAlgorithm(id, { fromUser = true } = {}) {
  style.lineColorAlgo = id || 'uit';
  if (fromUser) {
    userLineColorChoice = style.lineColorAlgo !== 'uit' || style.lineColorQuant !== 'smooth';
    lineColorFromWorld = false;
  }
  if (style.lineColorAlgo !== 'uit') {
    ensureNeuralBrain().catch(() => {});
  }
  syncHomeLineAlgoUI();
  updateBuildRecipeSummary();
  requestRender();
  return style.lineColorAlgo;
}

function setLineColorQuant(mode, { fromUser = true } = {}) {
  style.lineColorQuant = (mode === 'digital' || mode === 'hybrid') ? mode : 'smooth';
  if (fromUser) {
    userLineColorChoice = style.lineColorAlgo !== 'uit' || style.lineColorQuant !== 'smooth';
    lineColorFromWorld = false;
  }
  syncHomeLineAlgoUI();
  updateBuildRecipeSummary();
  requestRender();
  return style.lineColorQuant;
}

if (selLineColorAlgo) {
  selLineColorAlgo.onchange = () => setLineColorAlgorithm(selLineColorAlgo.value);
}
document.querySelectorAll('[data-line-quant]').forEach((btn) => {
  btn.addEventListener('click', () => setLineColorQuant(btn.dataset.lineQuant));
});

const selAbexStyle = document.getElementById('sel-abex-style');
const slAbexAmt = document.getElementById('sl-abex-amt');
const valAbexAmt = document.getElementById('val-abex-amt');
const slHomeAbexAmt = document.getElementById('sl-home-abex-amt');
const valHomeAbexAmt = document.getElementById('val-home-abex-amt');

function syncAbexUI() {
  const s = style.abexStyle || 'uit';
  const pct = Math.round(clamp(style.abexAmt || 0, 0, 1) * 100);
  if (selAbexStyle) selAbexStyle.value = s;
  if (slAbexAmt) slAbexAmt.value = String(clamp(style.abexAmt || 0, 0, 1));
  if (valAbexAmt) valAbexAmt.textContent = `${pct}%`;
  if (slHomeAbexAmt) slHomeAbexAmt.value = String(clamp(style.abexAmt || 0, 0, 1));
  if (valHomeAbexAmt) valHomeAbexAmt.textContent = `${pct}%`;
  document.querySelectorAll('[data-abex-style]').forEach((b) => {
    const on = b.dataset.abexStyle === s;
    b.classList.toggle('active', on);
    b.setAttribute('aria-checked', String(on));
  });
}

function setAbexFusion(painterId, amt) {
  style.abexStyle = painterId || 'uit';
  if (typeof amt === 'number' && Number.isFinite(amt)) {
    style.abexAmt = clamp(amt, 0, 1);
  } else if (style.abexStyle === 'uit') {
    style.abexAmt = 0;
  } else if ((style.abexAmt || 0) < 0.08) {
    style.abexAmt = 0.52;
  }
  if (style.abexStyle !== 'uit') ensureNeuralBrain().catch(() => {});
  syncAbexUI();
  updateBuildRecipeSummary();
  requestRender();
}

document.querySelectorAll('[data-abex-style]').forEach((btn) => {
  btn.addEventListener('click', () => setAbexFusion(btn.dataset.abexStyle));
});
if (selAbexStyle) selAbexStyle.onchange = () => setAbexFusion(selAbexStyle.value);
if (slAbexAmt) slAbexAmt.oninput = () => setAbexFusion(style.abexStyle === 'uit' ? 'auto' : style.abexStyle, parseFloat(slAbexAmt.value));
if (slHomeAbexAmt) slHomeAbexAmt.oninput = () => setAbexFusion(style.abexStyle === 'uit' ? 'auto' : style.abexStyle, parseFloat(slHomeAbexAmt.value));

// Ultrawide Trio (3 simultaneous 3D geometries) quick toggle & settings sync
const btnTrioQuick = document.getElementById('btn-trio-quick');
const selUltrawideTrio = document.getElementById('sel-ultrawide-trio');
function syncTrioUI() {
  const mode = holo.ultrawideTrio || 'auto';
  const ww = window.innerWidth || 1280;
  const viewAspect = ww / Math.max(window.innerHeight || 720, 1);
  const activeNow = (mode === 'on' && viewAspect >= 1.40) || (mode === 'auto' && viewAspect >= 2.05 && ww >= 1600);
  if (btnTrioQuick) {
    btnTrioQuick.classList.toggle('active', activeNow);
    btnTrioQuick.setAttribute('aria-pressed', String(activeNow));
    const lbl = btnTrioQuick.querySelector('.tq-label');
    if (lbl) lbl.textContent = mode === 'on' ? '3× Trio' : (mode === 'off' ? '1× Solo' : (activeNow ? '3× Auto' : '1× Auto'));
  }
  if (selUltrawideTrio) selUltrawideTrio.value = mode;
}
if (btnTrioQuick) {
  btnTrioQuick.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const cur = holo.ultrawideTrio || 'auto';
    holo.ultrawideTrio = cur === 'on' ? 'off' : (cur === 'off' ? 'auto' : 'on');
    bewaarHoloInstellingen(holo);
    syncTrioUI();
    requestRender();
  });
}
if (selUltrawideTrio) {
  selUltrawideTrio.onchange = () => {
    holo.ultrawideTrio = selUltrawideTrio.value || 'auto';
    bewaarHoloInstellingen(holo);
    syncTrioUI();
    requestRender();
  };
}
syncTrioUI();
window.addEventListener('resize', syncTrioUI);

function renderHomeLineAlgoChips() {
  if (!homeLineAlgoChipsEl) return;
  homeLineAlgoChipsEl.innerHTML = '';
  for (const item of CURATED_LINE_COLOR_ALGOS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pal-chip';
    btn.dataset.lineAlgoId = item.id;
    const active = (style.lineColorAlgo || 'uit') === item.id;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
    btn.innerHTML = `
      <span class="pal-bar" style="background:${item.grad}"></span>
      <span class="pal-name">${item.name}</span>
      <span class="pal-sub">${item.sub}</span>`;
    btn.onclick = () => setLineColorAlgorithm(item.id);
    homeLineAlgoChipsEl.appendChild(btn);
  }
}

function syncHomeLineAlgoUI() {
  const cur = style.lineColorAlgo || 'uit';
  const curQ = style.lineColorQuant || 'smooth';
  if (selLineColorAlgo) selLineColorAlgo.value = cur;
  document.querySelectorAll('[data-line-quant]').forEach((b) => {
    const on = b.dataset.lineQuant === curQ;
    b.classList.toggle('active', on);
    b.setAttribute('aria-checked', String(on));
  });
  if (!homeLineAlgoChipsEl) return;
  homeLineAlgoChipsEl.querySelectorAll('.pal-chip').forEach((b) => {
    const on = b.dataset.lineAlgoId === cur;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

function renderHomePaletteChips() {
  if (!homePaletteChipsEl) return;
  homePaletteChipsEl.innerHTML = '';
  for (const item of CURATED_HOME_PALETTES) {
    const pal = item.id === 'wereld'
      ? (PALETTEN[actieveVersie?.palet] || PALETTEN['goud-kobalt'])
      : (PALETTEN[item.id] || PALETTEN['goud-kobalt']);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pal-chip';
    btn.dataset.paletteId = item.id;
    const active = (mixer.paletteSource || 'wereld') === item.id;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
    const cA = rgbCss(pal.colA);
    const cB = rgbCss(pal.colB);
    const cX = pal.logoAccent || '#f5d68f';
    btn.innerHTML = `
      <span class="pal-bar" style="background:linear-gradient(90deg, ${cA} 0%, ${cX} 52%, ${cB} 100%)"></span>
      <span class="pal-name">${item.name}</span>
      <span class="pal-sub">${item.sub}</span>`;
    btn.onclick = () => {
      deep.eigenPalet = null;
      mixer.paletteSource = item.id;
      actiefPalet = pasPaletToe(resolvePalette(actieveVersie, elapsed));
      if (typeof selMixPalet !== 'undefined' && selMixPalet) selMixPalet.value = mixer.paletteSource;
      syncHomePaletteUI();
      updateBuildRecipeSummary();
      requestRender();
    };
    homePaletteChipsEl.appendChild(btn);
  }
}

function syncHomePaletteUI() {
  if (!homePaletteChipsEl) return;
  const cur = mixer.paletteSource || 'wereld';
  homePaletteChipsEl.querySelectorAll('.pal-chip').forEach((b) => {
    const on = b.dataset.paletteId === cur;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

function labelFromMeta(list, id, fallback = 'Off') {
  const m = list.find((x) => x.id === id);
  return m ? m.label : fallback;
}

function updateBuildRecipeSummary() {
  const formName = actieveVersie?.naam || 'Yantra';
  const curPal = mixer.paletteSource || 'wereld';
  const palEntry = CURATED_HOME_PALETTES.find((p) => p.id === curPal);
  const palName = palEntry ? palEntry.name : curPal;
  const algoEntry = CURATED_LINE_COLOR_ALGOS.find((a) => a.id === (style.lineColorAlgo || 'uit'));
  const algoTag = algoEntry && algoEntry.id !== 'uit' ? ` · ${algoEntry.name}` : '';
  const lineName = labelFromMeta(LINE_STYLE_META, style.lineStyle, 'Afterglow');
  const metalName = style.metalMode === 'uit' ? 'Void' : labelFromMeta(METAL_MODE_META, style.metalMode, 'Void');
  const fluidName = style.fluidMode === 'uit' ? 'Still' : labelFromMeta(FLUID_MODE_META, style.fluidMode, 'Still');
  const activeLayers = [];
  if ((fx.dhyanaAmt || 0) > 0.02) activeLayers.push('Dhyanalinga');
  if ((fx.bhairaviAmt || 0) > 0.02) activeLayers.push('Bhairavi');
  if ((fx.sterrenbloem || 0) > 0.02) activeLayers.push('Flowers');
  if ((fx.pantheon || 0) > 0.02) activeLayers.push('Pantheon');
  if ((fx.hexTunnelAmt || 0) > 0.02) activeLayers.push('Tunnel');
  const layersText = activeLayers.length ? activeLayers.join(' + ') : 'Clean';
  const mActive = !!(musicReactor && musicReactor.getState().active);
  const nadaPreset = nada ? nada.getState().preset : 'uit';
  const soundText = mActive
    ? `Music Sync (${musicReactor.getState().bpm} BPM)`
    : (nadaPreset !== 'uit' ? (NADA_NAMES[nadaPreset] || nadaPreset) : 'Silence');

  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT('rec-form', formName);
  setT('rec-surface', `${palName}${algoTag} · ${lineName} · ${metalName}`);
  setT('rec-motion', fluidName);
  setT('rec-layers', layersText);
  setT('rec-sound', soundText);
  if (hmRecipePill) {
    hmRecipePill.textContent = `${formName} · ${palName} · ${lineName}`;
  }
}

function setFormFamily(familyId) {
  if (!FORM_FAMILIES[familyId]) return;
  activeFormFamily = familyId;
  const allowed = new Set(FORM_FAMILIES[familyId]);
  familyBtns.forEach((b) => b.classList.toggle('active', b.dataset.family === familyId));
  catBtns.forEach((b) => {
    b.hidden = !allowed.has(b.dataset.cat);
  });
  if (!allowed.has(actieveCat)) {
    const firstCat = FORM_FAMILIES[familyId][0];
    actieveCat = firstCat;
    catBtns.forEach((x) => x.classList.toggle('active', x.dataset.cat === firstCat));
    renderVersionGrid(firstCat);
  }
}

function setBuildStep(step) {
  activeBuildStep = Math.max(1, Math.min(5, Math.round(step)));
  stepTabs.forEach((b) => {
    const s = Number(b.dataset.buildStep);
    const isAct = s === activeBuildStep;
    b.classList.toggle('active', isAct);
    b.setAttribute('aria-selected', String(isAct));
  });
  let activePane = null;
  stepPanes.forEach((p) => {
    const isAct = Number(p.dataset.stepPane) === activeBuildStep;
    p.hidden = !isAct;
    if (isAct) activePane = p;
  });
  if (btnStepPrev) btnStepPrev.disabled = activeBuildStep <= 1;
  if (btnStepNext) btnStepNext.textContent = STEP_NEXT_LABELS[activeBuildStep] || 'Next ›';
  updateBuildRecipeSummary();
  if (activePane && activeBuildStep >= 2) {
    lazyPopulatePreviewThumbs(activePane, { lazy: true, budgetMs: 7 });
  }
}

function setMainMenuMode(mode) {
  activeMainMode = mode === 'auto' ? 'auto' : 'build';
  const isAuto = activeMainMode === 'auto';
  btnModeAuto?.classList.toggle('active', isAuto);
  btnModeAuto?.setAttribute('aria-selected', String(isAuto));
  btnModeBuild?.classList.toggle('active', !isAuto);
  btnModeBuild?.setAttribute('aria-selected', String(!isAuto));
  if (hmModeAutoEl) hmModeAutoEl.hidden = !isAuto;
  if (hmModeBuildEl) hmModeBuildEl.hidden = isAuto;
  if (!isAuto) setBuildStep(activeBuildStep);
}

btnModeAuto?.addEventListener('click', () => setMainMenuMode('auto'));
btnModeBuild?.addEventListener('click', () => setMainMenuMode('build'));
familyBtns.forEach((b) => b.addEventListener('click', () => setFormFamily(b.dataset.family)));
stepTabs.forEach((b) => b.addEventListener('click', () => setBuildStep(Number(b.dataset.buildStep))));
btnStepPrev?.addEventListener('click', () => setBuildStep(activeBuildStep - 1));
btnStepEnter?.addEventListener('click', () => {
  paused = false;
  btnPause.textContent = 'Pause';
  setHomeMenuOpen(false);
});
btnStepNext?.addEventListener('click', () => {
  if (activeBuildStep < 5) {
    setBuildStep(activeBuildStep + 1);
  } else {
    paused = false;
    btnPause.textContent = 'Pause';
    setHomeMenuOpen(false);
  }
});
btnStepMusicMic?.addEventListener('click', () => {
  startMusicSync('mic').then(() => updateBuildRecipeSummary());
});

// Auto Mode Console Controls
document.querySelectorAll('#auto-audio-choices [data-auto-audio]').forEach((btn) => {
  btn.addEventListener('click', () => {
    autoAudioPref = btn.dataset.autoAudio || 'system';
    document.querySelectorAll('#auto-audio-choices [data-auto-audio]').forEach((x) => {
      const on = x === btn;
      x.classList.toggle('active', on);
      x.setAttribute('aria-checked', String(on));
    });
  });
});
document.querySelectorAll('#auto-pace-pills [data-auto-pace]').forEach((btn) => {
  btn.addEventListener('click', () => {
    autoPacePref = btn.dataset.autoPace || 'flowing';
    document.querySelectorAll('#auto-pace-pills [data-auto-pace]').forEach((x) => x.classList.toggle('active', x === btn));
    if (autoDirector) autoDirector.setPace(autoPacePref);
    if (selAutoPace) selAutoPace.value = autoPacePref;
  });
});
document.querySelectorAll('#auto-influence-pills [data-auto-inf]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const k = btn.dataset.autoInf;
    if (!(k in autoInfPref)) return;
    autoInfPref[k] = !autoInfPref[k];
    btn.classList.toggle('active', autoInfPref[k]);
    btn.setAttribute('aria-pressed', String(autoInfPref[k]));
    if (autoDirector) autoDirector.setInfluences(autoInfPref);
  });
});
btnAutoLaunch?.addEventListener('click', async () => {
  const ad = await ensureAutoDirector();
  ad.setPace(autoPacePref);
  ad.setInfluences(autoInfPref);
  await setAutoAlchemyActive(true, { openViewer: true });
  if (autoAudioPref === 'system') {
    await startMusicSync('system');
  } else if (autoAudioPref === 'mic') {
    await startMusicSync('mic');
  } else if (autoAudioPref === 'nada') {
    applyNadaPreset('full-nada');
  }
});

btnAutoToggle?.addEventListener('click', () => {
  const isOn = !!(autoDirector && autoDirector.isActive());
  setAutoAlchemyActive(!isOn);
});
btnAutoNext?.addEventListener('click', async () => {
  const ad = await ensureAutoDirector();
  if (!ad.isActive()) ad.start(autoDirectorCallbacks);
  else ad.triggerNextCombination(autoDirectorCallbacks);
  syncMusicAndAutoUI();
});
selAutoPace?.addEventListener('change', async () => {
  const ad = await ensureAutoDirector();
  ad.setPace(selAutoPace.value);
  syncMusicAndAutoUI();
});
const btnRotate = document.getElementById('btn-rotate');
const btnPause = document.getElementById('btn-pause');
const btnReplay = document.getElementById('btn-replay');
const btnReset = document.getElementById('btn-reset');
const btnOrig = document.getElementById('btn-orig');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnHudOrbit = document.getElementById('btn-hud-orbit');
const homeMenuEl = document.getElementById('home-menu');
const btnOpenMenu = document.getElementById('btn-open-menu');
const btnHomeResume = document.getElementById('btn-home-resume');
const btnSwitchWorld = document.getElementById('btn-switch-world');
const viewerPrev = document.getElementById('viewer-prev');
const viewerNext = document.getElementById('viewer-next');
const viewerTitle = document.getElementById('viewer-title');
const spGrab = document.getElementById('sp-grab');
const saveStatus = document.getElementById('save-status');

function setHomeMenuOpen(open) {
  if (!homeMenuEl) return;
  // Skip the half-second exit transition and its full-screen backdrop blur.
  homeMenuEl.style.transition = open ? '' : 'none';
  homeMenuEl.classList.toggle('hidden', !open);
  if (!open) {
    hasOpenedForm = true;
    if (btnHomeResume) btnHomeResume.hidden = false;
    if (renderer && wasm) {
      if (!engineBooted && actieveVersie) {
        engineBooted = true;
        configureerVersie(actieveVersie, { reset: true, applyWorldDefaults: true });
      }
      metrics.mode = 'rust-wasm+webgl2';
      resumeFromHidden();
      ensureLoopRunning();
      requestRender();
    } else {
      // Let the browser paint the hidden menu before a cold WebGL context is acquired.
      const afterPaint = driverReady ?? new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
      ensureEngineReady(afterPaint).then(() => {
        if (!homeMenuEl || homeMenuEl.classList.contains('hidden')) {
          resumeFromHidden();
          ensureLoopRunning();
          requestRender();
        }
      });
    }
  } else {
    if (btnHomeResume) btnHomeResume.hidden = !hasOpenedForm;
    suspendForHidden();
    paintHomePreviews();
  }
}

// The Main Menu preview cards paint progressively ONLY when the user enters Step 2..5
// so initial startup never loads the 200KB preview engine while on Auto Mode or Step 1.
function paintHomePreviews() {
  if (!homeMenuEl || homeMenuEl.classList.contains('hidden')) return;
  if (activeMainMode !== 'build' || activeBuildStep < 2) return;
  const activePane = homeMenuEl.querySelector(`.hm-step-pane[data-step-pane="${activeBuildStep}"]`);
  lazyPopulatePreviewThumbs(activePane || homeMenuEl, { lazy: true, budgetMs: 5 });
  requestAnimationFrame(() => {
    homeMenuEl.querySelectorAll('.hss-chips').forEach(row => {
      revealSwatch(row, row.querySelector('.vp-card.active'));
    });
  });
}

function rgbCss(arr) {
  if (!arr) return '#f5d68f';
  return `rgb(${Math.round(clamp(arr[0]) * 255)}, ${Math.round(clamp(arr[1]) * 255)}, ${Math.round(clamp(arr[2]) * 255)})`;
}

function renderVersionGrid(catId) {
  renderedCat = catId;
  clearFormThumbObserver();
  versionListEl.innerHTML = '';
  versionBtns.length = 0;
  const catObj = CATEGORIEEN.find(c => c.id === catId) || CATEGORIEEN[0];
  catSubEl.textContent = catObj.ondertitel;

  const items = VERSIES.filter(v => v.cat === catId);
  let huidigeGroep = '';
  for (const v of items) {
    if (v.groep && v.groep !== huidigeGroep) {
      huidigeGroep = v.groep;
      const g = document.createElement('div');
      g.className = 'v-group';
      g.textContent = huidigeGroep;
      versionListEl.appendChild(g);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'v-btn';
    b.dataset.id = v.id;
    b.title = v.kort;
    b.innerHTML = `
      <canvas class="v-thumb" width="160" height="92" aria-hidden="true"></canvas>
      <div class="v-btn-top">
        <strong>${v.naam}</strong>
      </div>
      <span>${v.kort}</span>`;
    observeFormThumb(b.querySelector('.v-thumb'), v);
    b.onclick = () => {
      customA = null; customB = null; customNeural = null;
      laatsteSefiraId = '';
      if (v.id === 'kosmos24') kosmosIdx = (kosmosIdx + 1) % KOSMOS_PAREN.length;
      configureerVersie(v, { reset: true, applyWorldDefaults: true });
      paused = false;
      btnPause.textContent = 'Pause';
      versionBtns.forEach(x => x.classList.toggle('active', x.dataset.id === v.id));
      renderHomePaletteChips();
      updateBuildRecipeSummary();
    };
    b.ondblclick = () => {
      customA = null; customB = null; customNeural = null;
      configureerVersie(v, { reset: true, applyWorldDefaults: true });
      paused = false;
      btnPause.textContent = 'Pause';
      setHomeMenuOpen(false);
    };
    versionListEl.appendChild(b);
    versionBtns.push(b);
  }
  versionBtns.forEach(b => b.classList.toggle('active', b.dataset.id === actieveVersie.id && !customA));
}

function switchTab(tabName) {
  actieveTab = tabName;
  document.querySelectorAll('.sp-tab').forEach(el => el.classList.toggle('active', el.dataset.tab === tabName));
  document.querySelectorAll('.sp-pane').forEach(el => el.classList.toggle('active', el.dataset.pane === tabName));
  if (studioOpen) revealPane(document.querySelector(`.sp-pane[data-pane="${tabName}"]`));
  if (tabName === 'nada') updateNadaUI();
  if (tabName === 'creations' && typeof onOpenCreationsTab === 'function') onOpenCreationsTab();
}
let onOpenCreationsTab = null;
let hydrateSharedCreationFromUrl = null;
let creationsApi = null;

function initStudioUI() {
  // 1. Categorie-chips bouwen
  for (const c of CATEGORIEEN) {
    const count = VERSIES.filter(v => v.cat === c.id).length;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-chip';
    btn.dataset.cat = c.id;
    btn.style.setProperty('--chip-accent', c.accent);
    btn.textContent = `${c.naam} (${count})`;
    btn.onclick = () => {
      actieveCat = c.id;
      catBtns.forEach(x => x.classList.toggle('active', x.dataset.cat === c.id));
      renderVersionGrid(c.id);
    };
    catChipsEl.appendChild(btn);
    catBtns.push(btn);
  }
  renderVersionGrid(actieveCat);

  // 2. Tabs bedienen
  document.querySelectorAll('.sp-tab').forEach(btn => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });

  // 3. Vul Sefirot Kern dropdown (met Volg wereld, Bindu en Uit!)
  const addOpt = (parent, val, txt) => {
    const o = document.createElement('option');
    o.value = val; o.textContent = txt;
    parent.appendChild(o);
  };
  addOpt(selSefira, 'preset', 'Follow world');
  const ogSef = document.createElement('optgroup');
  ogSef.label = 'Etz Chaim · 10 Sefirot & Da\'at';
  for (const s of SEFIROT) addOpt(ogSef, s.id, `${s.nummer} · ${s.naam} (${s.hebreeuws}) · ${s.betekenis}`);
  selSefira.appendChild(ogSef);
  addOpt(selSefira, 'bindu', 'Bindu only · Central point of light');
  addOpt(selSefira, 'uit', 'Off (no core layer)');

  // 4. Vul 24 Yantras dropdowns
  for (const y of YANTRAS) {
    addOpt(selA, String(y.id), `${String(y.id).padStart(2, '0')}. ${y.name} (${y.dim})`);
    addOpt(selB, String(y.id), `${String(y.id).padStart(2, '0')}. ${y.name} (${y.dim})`);
  }

  // 5. Vul Eigenschappen-Menger dropdowns (Tweede Grootheid, Palet, Bewegingswet, Veld)
  addOpt(selMixForm, 'geen', 'None (main form only)');
  const formGroups = [
    ['Indian Temples & Angkor Wat 3D', VERSIES.filter(v => v.cat === 'tempels')],
    ['Infinite Dimensions ∞D', VERSIES.filter(v => v.cat === 'oneindig')],
    ['Vedantic Deities 3D', VERSIES.filter(v => v.cat === 'goden')],
    ['Tibetan Buddhism · Living Pantheon', VERSIES.filter(v => v.cat === 'tibet')],
    ['Higher-Dimensional Flowers 4D+', VERSIES.filter(v => v.cat === 'bloemen')],
    ['Ironwork · 3D Rod Lattices', VERSIES.filter(v => v.cat === 'ijzerwerk')],
    ['Legendary Geometries', VERSIES.filter(v => ['itjing', 'sriyantra', 'girih', 'indrasnet'].includes(v.id))],
  ];
  for (const [label, arr] of formGroups) {
    const og = document.createElement('optgroup');
    og.label = label;
    for (const v of arr) addOpt(og, v.id, v.naam);
    selMixForm.appendChild(og);
  }
  const ogY = document.createElement('optgroup');
  ogY.label = '24 Higher-Dimensional Yantras';
  for (const y of YANTRAS) addOpt(ogY, `yantra-${y.id}`, `${String(y.id).padStart(2, '0')}. ${y.name} (${y.dim})`);
  selMixForm.appendChild(ogY);

  addOpt(selMixPalet, 'wereld', 'Follow world');
  const ogPalW = document.createElement('optgroup');
  ogPalW.label = 'Worlds, Deities, Temples & Forge';
  const seenPal = new Set();
  for (const v of VERSIES) {
    if (!seenPal.has(v.palet)) {
      seenPal.add(v.palet);
      // Show only the world name: palette keys are internal (and Dutch), never user-facing
      addOpt(ogPalW, v.palet, v.naam);
    }
  }
  // Palettes that no world uses can still be chosen by the prompt window and the randomizer.
  // Give them their own entry, so the select never shows a blank value.
  let extraPal = 0;
  for (const key of Object.keys(PALETTEN)) {
    if (seenPal.has(key)) continue;
    extraPal++;
    addOpt(ogPalW, key, key === 'goud-violet' ? 'Gold & Violet' : `Palette ${extraPal}`);
  }
  selMixPalet.appendChild(ogPalW);
  const ogPalS = document.createElement('optgroup');
  ogPalS.label = 'Sefirot Palettes';
  for (const s of SEFIROT) addOpt(ogPalS, `sefira:${s.id}`, `${s.naam} · ${s.betekenis}`);
  selMixPalet.appendChild(ogPalS);

  for (const m of BEWEGINGSWETTEN) addOpt(selMixMotion, m.id, `${m.naam}`);

  addOpt(selMixField, 'wereld', 'Follow world');
  for (const v of VERSIES) addOpt(selMixField, v.id, `${v.naam} (sym ${v.symOrder})`);

  // 6. Lichtsmidse recept-chips (laden ALLEEN de factoren op de huidige wereld!)
  for (const v of VERSIES.filter(x => x.cat === 'lichtsmidse')) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'vp-swatch recipe-swatch';
    chip.dataset.previewGroup = 'fxRecipe';
    chip.dataset.previewId = v.id;
    // The rich tooltip reads this as its fallback text, so a new recipe is never left unexplained.
    chip.title = `${v.naam}: ${v.kort}. Loads only these Light Forge effects onto the current world.`;
    const img = document.createElement('img');
    img.className = 'vp-thumb';
    img.width = 160;
    img.height = 92;
    img.alt = '';
    img.draggable = false;
    img.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = v.naam.split(' · ')[0];
    chip.append(img, label);
    chip.onclick = () => {
      const keepFlora = fx.sterrenbloem;
      const keepDhyana = fx.dhyanaAmt;
      const keepBhairavi = fx.bhairaviAmt;
      fx = { ...FX_DEFAULTS, ...(v.fx || {}), kwaliteit: fx.kwaliteit };
      // A recipe loads only its own factors: Sparkling Flowers and both Linga presences stay as they were unless the recipe sets them
      if (typeof v.fx?.sterrenbloem !== 'number') fx.sterrenbloem = keepFlora;
      if (typeof v.fx?.dhyanaAmt !== 'number') fx.dhyanaAmt = keepDhyana;
      if (typeof v.fx?.bhairaviAmt !== 'number') fx.bhairaviAmt = keepBhairavi;
      renderer?.resetHistory();
      updateStudioUI();
      requestRender();
      saveStatus.textContent = `Light Forge recipe applied: ${v.naam}`;
    };
    fxRecipeChips.appendChild(chip);
  }

  // 7. Lagen handlers (werken NU in ELKE categorie!)
  const onLayerEdit = (layerName, reconfigAssets = false) => {
    laatsteSefiraId = '';
    triggerLayerHighlight(layerName);
    if (reconfigAssets) syncHorizonAssets(actieveVersie);
    actiefPalet = pasPaletToe(resolvePalette(actieveVersie, elapsed));
    tagEl.textContent = bouwMetaTag(actieveVersie, elapsed);
    updateStudioUI();
    requestRender();
  };

  if (chkLockLayers) {
    chkLockLayers.onchange = () => { lockLayers = chkLockLayers.checked; };
  }
  selSefira.onchange = () => {
    holo.kern = selSefira.value;
    holo.bliksem = false;
    if (holo.kern !== 'uit' && holo.kern !== 'preset' && (holo.wSefirot !== null && holo.wSefirot < 0.05)) {
      holo.wSefirot = 1.05;
    }
    onLayerEdit('kern', false);
  };
  chkBliksem.onchange = () => {
    holo.bliksem = chkBliksem.checked;
    if (holo.bliksem && (holo.kern === 'uit' || (holo.kern === 'preset' && actieveVersie.recept?.kern === 'uit'))) {
      holo.kern = 'keter';
    }
    onLayerEdit('kern', false);
  };
  chkLogo.onchange = () => { holo.toonLogo = chkLogo.checked; requestRender(); };
  selPerif.onchange = () => {
    holo.periferie = selPerif.value;
    if (holo.periferie !== 'uit' && holo.periferie !== 'preset' && (holo.wPerif !== null && holo.wPerif < 0.05)) {
      holo.wPerif = 0.96;
    }
    onLayerEdit('perif', false);
  };
  selHorizon.onchange = () => {
    holo.horizon = selHorizon.value;
    if (holo.horizon !== 'uit' && holo.horizon !== 'preset' && (holo.wHorizon !== null && holo.wHorizon < 0.05)) {
      holo.wHorizon = 0.80;
    }
    onLayerEdit('horizon', true);
  };
  // Visual swatches for Periphery and Horizon drive the same selects (one code path, fully in sync)
  buildSwatchStrip(perifVisualGrid, PERIF_META, 'perif', id => { selPerif.value = id; selPerif.onchange(); });
  buildSwatchStrip(horizonVisualGrid, HORIZON_META, 'horizon', id => { selHorizon.value = id; selHorizon.onchange(); });

  slSefirot.oninput = () => {
    holo.wSefirot = parseFloat(slSefirot.value);
    valSefirot.textContent = Math.round(holo.wSefirot * 100) + '%';
    triggerLayerHighlight('kern');
    syncNadaContext();
    requestRender();
  };
  slYantra.oninput = () => {
    holo.wYantra = parseFloat(slYantra.value);
    valYantra.textContent = Math.round(holo.wYantra * 100) + '%';
    triggerLayerHighlight('hoofd');
    syncNadaContext();
    requestRender();
  };
  slPerif.oninput = () => {
    holo.wPerif = parseFloat(slPerif.value);
    valPerif.textContent = Math.round(holo.wPerif * 100) + '%';
    triggerLayerHighlight('perif');
    syncNadaContext();
    requestRender();
  };
  slHorizon.oninput = () => {
    holo.wHorizon = parseFloat(slHorizon.value);
    valHorizon.textContent = Math.round(holo.wHorizon * 100) + '%';
    triggerLayerHighlight('horizon');
    syncNadaContext();
    requestRender();
  };
  slNeural.oninput = () => {
    customNeural = parseFloat(slNeural.value);
    valNeural.textContent = Math.round(customNeural * 100) + '%';
    syncNadaContext();
    requestRender();
  };
  slTempo.oninput = () => {
    holo.tempo = parseFloat(slTempo.value);
    valTempo.textContent = holo.tempo.toFixed(2) + '×';
    syncNadaContext();
    requestRender();
  };
  if (slLayerSpread) {
    slLayerSpread.oninput = () => {
      holo.layerSpread = clamp(parseFloat(slLayerSpread.value), 0, 1);
      if (valLayerSpread) {
        const pct = Math.round(holo.layerSpread * 100);
        valLayerSpread.textContent = pct === 0 ? '0% (Unified)' : pct >= 85 ? `${pct}% (Panoramic)` : `${pct}% (Spread)`;
      }
      requestRender();
    };
  }
  if (chkAutoBalance) {
    chkAutoBalance.onchange = () => {
      holo.autoBalance = chkAutoBalance.checked;
      requestRender();
    };
  }

  // Mengtafel Mute / Solo / Reset per laag
  const wireMuteSolo = (key) => {
    const bm = document.getElementById(`btn-mute-${key}`);
    const bs = document.getElementById(`btn-solo-${key}`);
    const br = document.getElementById(`btn-rst-${key}`);
    if (bm) bm.onclick = () => { layerMute[key] = !layerMute[key]; updateStudioUI(); requestRender(); };
    if (bs) bs.onclick = () => { layerSolo = (layerSolo === key) ? null : key; updateStudioUI(); requestRender(); };
    if (br) br.onclick = () => {
      if (key === 'kern') { holo.kern = 'preset'; holo.wSefirot = null; holo.bliksem = false; }
      if (key === 'perif') { holo.periferie = 'preset'; holo.wPerif = null; }
      if (key === 'horizon') { holo.horizon = 'preset'; holo.wHorizon = null; syncHorizonAssets(actieveVersie); }
      updateStudioUI();
      requestRender();
    };
  };
  ['kern', 'hoofd', 'perif', 'horizon'].forEach(wireMuteSolo);

  const applyCustomAB = () => {
    customA = Number(selA.value);
    customB = Number(selB.value);
    tagEl.textContent = bouwMetaTag(actieveVersie, elapsed);
    updateStudioUI();
    requestRender();
  };
  selA.onchange = applyCustomAB;
  selB.onchange = applyCustomAB;

  // 8. Wiskundige Basiseenheden handlers
  slSymN.oninput = () => { math.symOverride = parseInt(slSymN.value, 10); updateMathUI(); requestRender(); };
  slPhi.oninput = () => { math.phi = parseFloat(slPhi.value); updateMathUI(); requestRender(); };
  slCurv.oninput = () => { math.curvature = parseFloat(slCurv.value); updateMathUI(); requestRender(); };
  slHp.oninput = () => { math.harmonicP = parseInt(slHp.value, 10); updateMathUI(); requestRender(); };
  slHq.oninput = () => { math.harmonicQ = parseInt(slHq.value, 10); updateMathUI(); requestRender(); };
  slRec.oninput = () => { math.recursion = parseInt(slRec.value, 10); updateMathUI(); requestRender(); };

  document.querySelectorAll('[data-phi]').forEach(btn => {
    btn.onclick = () => { math.phi = parseFloat(btn.dataset.phi); updateMathUI(); requestRender(); };
  });
  document.getElementById('btn-rst-math').onclick = () => {
    math = { ...MATH_DEFAULTS };
    updateMathUI();
    requestRender();
  };

  // 9. Eigenschappen-Menger handlers
  selMixForm.onchange = () => { mixer.secondForm = selMixForm.value; tagEl.textContent = bouwMetaTag(actieveVersie, elapsed); updateStudioUI(); requestRender(); };
  selMixMode.onchange = () => { mixer.mixMode = selMixMode.value; syncNadaContext(); requestRender(); };
  slMixW.oninput = () => { mixer.mixWeight = parseFloat(slMixW.value); valMixW.textContent = Math.round(mixer.mixWeight * 100) + '%'; syncNadaContext(); requestRender(); };
  selMixPalet.onchange = () => { deep.eigenPalet = null; mixer.paletteSource = selMixPalet.value; actiefPalet = pasPaletToe(resolvePalette(actieveVersie, elapsed)); updateStudioUI(); requestRender(); };
  selMixMotion.onchange = () => { mixer.motionLaw = selMixMotion.value; updateStudioUI(); requestRender(); };
  selMixField.onchange = () => { mixer.fieldSource = selMixField.value; updateStudioUI(); requestRender(); };

  document.getElementById('btn-rst-mix').onclick = () => {
    mixer = { ...MIXER_DEFAULTS };
    deep.eigenPalet = null;
    actiefPalet = pasPaletToe(resolvePalette(actieveVersie, elapsed));
    tagEl.textContent = bouwMetaTag(actieveVersie, elapsed);
    updateStudioUI();
    requestRender();
  };

  document.getElementById('btn-alchemy').onclick = () => {
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const pool = VERSIES.filter(v => v.id !== actieveVersie.id && v.cat !== 'lichtsmidse');
    const chosenB = pick(pool);
    const chosenPal = pick(Object.keys(PALETTEN));
    const chosenMot = pick(BEWEGINGSWETTEN.slice(1));
    deep.eigenPalet = null;
    mixer.secondForm = chosenB.id;
    mixer.mixMode = pick(['superpositie', 'morph', 'duoprisma', 'harmonie']);
    mixer.mixWeight = +(0.38 + Math.random() * 0.42).toFixed(2);
    mixer.paletteSource = chosenPal;
    mixer.motionLaw = chosenMot.id;
    math.curvature = +((Math.random() - 0.5) * 1.4).toFixed(2);
    math.phi = +(1.25 + Math.random() * 1.05).toFixed(3);
    actiefPalet = pasPaletToe(resolvePalette(actieveVersie, elapsed));
    tagEl.textContent = bouwMetaTag(actieveVersie, elapsed);
    updateStudioUI();
    requestRender();
    const MIX_MODE_LABELS = { superpositie: 'superposition', morph: 'morph', duoprisma: 'duoprism', harmonie: 'harmony' };
    saveStatus.textContent = `Alchemy Mix: ${actieveVersie.naam} × ${chosenB.naam} (${MIX_MODE_LABELS[mixer.mixMode] || mixer.mixMode})`;
  };

  // 10. Ruimte & Camera handlers (respecteert frontaal aanzicht van levende Tibetaanse personages)
  function resolveCamPreset(name) {
    const p = CAM_PRESETS[name];
    if (!p) return null;
    if (actieveVersie.kind !== 'tibet') return p;
    if (name === 'reset') {
      return actieveVersie.camStart
        ? { roll: 0, ...actieveVersie.camStart }
        : { yaw: Math.PI, pitch: 1.20, roll: 0, zoom: 1.02, persp: 0.78, orbitSpeed: 0.14 };
    }
    if (name === 'mandala') return { yaw: Math.PI, pitch: 0.12, roll: 0, zoom: 1.0, persp: 0.18 };
    if (name === 'kathedraal') return { yaw: Math.PI + 0.32, pitch: 1.44, roll: 0, zoom: 1.14, persp: 0.84 };
    return {
      ...p,
      yaw: (p.yaw ?? 0) + Math.PI,
      pitch: clamp(p.pitch ?? 1.20, 0.90, 1.42),
    };
  }
  document.querySelectorAll('[data-cam]').forEach(btn => {
    btn.onclick = () => {
      const p = resolveCamPreset(btn.dataset.cam);
      if (p) startCamTween(p, 780);
    };
  });
  if (btnHudOrbit) {
    btnHudOrbit.onclick = () => {
      cam.orbitSpeed = cam.orbitSpeed > 0.05 ? 0 : 0.24;
      updateSpaceUI();
      requestRender();
    };
  }
  slOrbit.oninput = () => { cam.orbitSpeed = parseFloat(slOrbit.value); updateSpaceUI(); requestRender(); };
  slZoom.oninput = () => { cam.zoom = parseFloat(slZoom.value); updateSpaceUI(); requestRender(); };
  slPersp.oninput = () => { cam.persp = parseFloat(slPersp.value); updateSpaceUI(); requestRender(); };
  slRelief.oninput = () => { cam.relief = parseFloat(slRelief.value); updateSpaceUI(); requestRender(); };
  slDof.oninput = () => { cam.dof = parseFloat(slDof.value); updateSpaceUI(); requestRender(); };
  slHyperW.oninput = () => { cam.hyperW = parseFloat(slHyperW.value); updateSpaceUI(); requestRender(); };
  selHplane.onchange = () => { cam.hyperPlane = selHplane.value; requestRender(); };
  chkDimFlow.onchange = () => { cam.dimFlow = chkDimFlow.checked; requestRender(); };

  // 11. Lichtsmidse FX handlers
  const bindFxSlider = (el, key, onChangeExtra) => {
    el.oninput = () => {
      fx[key] = parseFloat(el.value);
      if (onChangeExtra) onChangeExtra();
      updateFxUI();
      requestRender();
    };
  };
  bindFxSlider(slFxNalicht, 'nalicht', () => { if (fx.nalicht <= 0.002) renderer?.resetHistory(); });
  chkFxP7.onchange = () => { fx.fosforP7 = chkFxP7.checked; requestRender(); };
  bindFxSlider(slFxZwaarte, 'zwaarte');
  bindFxSlider(slFxDisp, 'dispersie');
  bindFxSlider(slFxIrid, 'iridescentie');
  bindFxSlider(slFxCaust, 'caustics');
  bindFxSlider(slFxKlank, 'klank');
  slFxToon.oninput = () => {
    fx.toon = parseFloat(slFxToon.value);
    if (fx.klank < 0.05) fx.klank = 0.65;
    updateFxUI();
    requestRender();
  };
  bindFxSlider(slFxInv, 'inversie');
  bindFxSlider(slFxKal, 'caleidoscoop');
  bindFxSlider(slFxTorsie, 'torsie');
  bindFxSlider(slFxVortex, 'vortex');
  bindFxSlider(slFxGloed, 'gloed');

  // Sparkling Flowers & Starlight Rain: works on every world and every style.
  // A value set here is the user's own choice and travels along to the next worlds.
  const setFlora = (amount, message = '') => {
    fx.sterrenbloem = clamp(amount, 0, 1);
    userFlora = fx.sterrenbloem;
    if (fx.sterrenbloem > 0.001) laadFloraGarden();
    updateFxUI();
    ensureLoopRunning();
    requestRender();
    if (message) saveStatus.textContent = message;
  };
  if (slFxFlora) slFxFlora.oninput = () => setFlora(parseFloat(slFxFlora.value));
  if (btnHomeFlora) {
    btnHomeFlora.onclick = () => {
      const turnOn = fx.sterrenbloem < 0.02;
      setFlora(turnOn ? FLORA_SHOWCASE : 0, turnOn
        ? 'Sparkling Flowers on: starlight flora now blooms over every world.'
        : 'Sparkling Flowers off.');
    };
  }
  const setPantheonOverlay = (amount, message = '') => {
    fx.pantheon = clamp(amount, 0, 1);
    userPantheon = fx.pantheon;
    if (fx.pantheon > 0.01) {
      ensureLivingPantheon('pantheon', actieveVersie?.id || '');
    }
    updateStudioUI();
    ensureLoopRunning();
    requestRender();
    if (message) saveStatus.textContent = message;
  };
  if (btnHomePantheon) {
    btnHomePantheon.onclick = () => {
      const turnOn = (fx.pantheon || 0) < 0.02;
      setPantheonOverlay(turnOn ? 0.94 : 0, turnOn
        ? 'Sacred Pantheon on: 56 Tibetan Buddhist & Hindu deities now flow over every world.'
        : 'Sacred Pantheon overlay off.');
    };
  }
  const HEX_TUNNEL_NAMES = ['Hex Prism', 'Spiral Shards', 'Op-Art Quad', 'Dot Cathedral', 'Tri-Fold Tubes', 'Iso Diamond'];
  const setHexTunnel = (amt, kind = fx.hexTunnelKind || 0, message = '') => {
    fx.hexTunnelAmt = clamp(amt, 0, 1.15);
    fx.hexTunnelKind = Math.max(0, Math.min(5, Math.round(kind)));
    userHexTunnel = { amt: fx.hexTunnelAmt, kind: fx.hexTunnelKind };
    updateFxUI();
    ensureLoopRunning();
    requestRender();
    if (message) saveStatus.textContent = message;
  };
  if (slFxHexTunnel) slFxHexTunnel.oninput = () => setHexTunnel(parseFloat(slFxHexTunnel.value), fx.hexTunnelKind || 0);
  if (selFxHexTunnelKind) selFxHexTunnelKind.onchange = () => {
    const k = parseInt(selFxHexTunnelKind.value, 10) || 0;
    const amt = (fx.hexTunnelAmt || 0) < 0.05 ? 0.85 : fx.hexTunnelAmt;
    setHexTunnel(amt, k, `Kinetic Tunnel: ${HEX_TUNNEL_NAMES[k]} active behind every main form.`);
  };
  if (btnHomeHexTunnel) {
    btnHomeHexTunnel.onclick = () => {
      if ((fx.hexTunnelAmt || 0) < 0.02) {
        setHexTunnel(0.86, 0, 'Kinetic Tunnel on: Hex Prism Corridor layered cleanly behind every world.');
      } else if ((fx.hexTunnelKind || 0) < 5) {
        const nextK = (fx.hexTunnelKind || 0) + 1;
        setHexTunnel(fx.hexTunnelAmt, nextK, `Kinetic Tunnel switched to ${HEX_TUNNEL_NAMES[nextK]}.`);
      } else {
        setHexTunnel(0, 0, 'Kinetic Tunnel element off.');
      }
    };
  }
  if (btnPantheonShift) {
    btnPantheonShift.onclick = () => {
      ensureLivingPantheon('pantheon', actieveVersie?.id || '').then((p) => {
        p.shiftNow();
        const info = p.getActiveSummary();
        if (pantheonLiveNamesEl && info.label) pantheonLiveNamesEl.textContent = info.label;
        ensureLoopRunning();
        requestRender();
      });
    };
  }

  // Dhyanalinga & Linga Bhairavi universal pronunciation controls (0..100%, works on every world)
  const LINGA_STEPS = [0, 0.34, 0.66, 0.95];
  const nextLingaStep = (cur) => {
    for (const s of LINGA_STEPS) if (cur < s - 0.06) return s;
    return 0;
  };
  const setDhyana = (amount, message = '') => {
    fx.dhyanaAmt = clamp(amount, 0, 1);
    userDhyana = fx.dhyanaAmt;
    updateFxUI();
    ensureLoopRunning();
    requestRender();
    if (message) saveStatus.textContent = message;
  };
  const setBhairavi = (amount, message = '') => {
    fx.bhairaviAmt = clamp(amount, 0, 1);
    userBhairavi = fx.bhairaviAmt;
    updateFxUI();
    ensureLoopRunning();
    requestRender();
    if (message) saveStatus.textContent = message;
  };
  if (slFxDhyana) slFxDhyana.oninput = () => setDhyana(parseFloat(slFxDhyana.value));
  if (slFxBhairavi) slFxBhairavi.oninput = () => setBhairavi(parseFloat(slFxBhairavi.value));
  if (btnHomeDhyana) {
    btnHomeDhyana.onclick = () => {
      const next = nextLingaStep(fx.dhyanaAmt);
      setDhyana(next, next > 0
        ? `Dhyanalinga presence ${Math.round(next * 100)}%: black granite stillness & seven copper rings woven into every form.`
        : 'Dhyanalinga overlay off.');
    };
  }
  if (btnHomeBhairavi) {
    btnHomeBhairavi.onclick = () => {
      const next = nextLingaStep(fx.bhairaviAmt);
      setBhairavi(next, next > 0
        ? `Linga Bhairavi presence ${Math.round(next * 100)}%: three-eyed Devi, Shakti trikona & crimson fire woven into every form.`
        : 'Linga Bhairavi overlay off.');
    };
  }

  // Side sanctuary portraits flanking the Main Menu open their sacred worlds directly
  const openSacredWorld = (id) => {
    const target = VERSIES.find(v => v.id === id);
    if (!target) return;
    // Same clean start as a world card in the menu
    customA = null;
    customB = null;
    customNeural = null;
    laatsteSefiraId = '';
    configureerVersie(target, { reset: true, applyWorldDefaults: true });
    paused = false;
    btnPause.textContent = 'Pause';
    setHomeMenuOpen(false);
  };
  if (btnShrineDhyana) btnShrineDhyana.onclick = () => openSacredWorld('dhyanalinga');
  if (btnShrineBhairavi) btnShrineBhairavi.onclick = () => openSacredWorld('linga-bhairavi');

  // Stuti whisper stepping & visibility toggle
  const stepStuti = () => {
    const tel = nada ? nada.getTelemetry() : null;
    if (tel && tel.active && tel.preset === 'bhairavi-stuti' && typeof nada.advanceStuti === 'function') {
      nada.advanceStuti();
    } else {
      manualStutiStep = (manualStutiStep + 1) % STUTI_CYCLE_LENGTH;
      if (nada && tel && tel.active) nada.nudge('stuti', 0.65);
    }
    syncStutiDisplay(nada ? nada.getTelemetry() : null);
    requestRender();
  };
  if (stutiWhisperEl) stutiWhisperEl.onclick = stepStuti;
  if (btnStutiNext) btnStutiNext.onclick = stepStuti;
  if (chkStutiWhisper) {
    chkStutiWhisper.onchange = () => {
      showStutiWhisper = chkStutiWhisper.checked;
      syncStutiDisplay(nada ? nada.getTelemetry() : null);
    };
  }

  homeLineChips.forEach(btn => {
    btn.onclick = () => applyLineStylePreset(btn.dataset.lineStyle, { fromUser: true });
  });
  homeFluidChips.forEach(btn => {
    btn.onclick = () => applyFluidPreset(btn.dataset.fluidMode, { fromUser: true });
  });
  if (selLineStyle) selLineStyle.onchange = () => applyLineStylePreset(selLineStyle.value, { fromUser: true });
  buildSwatchStrip(spLineGrid, LINE_STYLE_META, 'lineStyle', id => applyLineStylePreset(id, { fromUser: true }));
  if (slLineWidth) slLineWidth.oninput = () => { style.lineWidth = parseFloat(slLineWidth.value); updateFxUI(); requestRender(); };
  if (slLineWidthQuick) slLineWidthQuick.oninput = () => { style.lineWidth = parseFloat(slLineWidthQuick.value); updateFxUI(); requestRender(); };
  if (slLineClarity) slLineClarity.oninput = () => { style.lineClarity = parseFloat(slLineClarity.value); updateFxUI(); requestRender(); };
  if (slLineClarityQuick) slLineClarityQuick.oninput = () => { style.lineClarity = parseFloat(slLineClarityQuick.value); updateFxUI(); requestRender(); };
  const syncWarpUI = () => {
    if (btnWarpQuick) {
      btnWarpQuick.classList.toggle('warping', autoWarp.active);
      btnWarpQuick.setAttribute('aria-pressed', autoWarp.active ? 'true' : 'false');
    }
    if (chkAutoWarp) chkAutoWarp.checked = autoWarp.active;
    if (slWarpSpeed) { slWarpSpeed.value = String(autoWarp.speed); valWarpSpeed.textContent = autoWarp.speed.toFixed(2) + '×'; }
    if (selWarpScope) selWarpScope.value = autoWarp.scope;
  };
  if (btnWarpQuick) {
    btnWarpQuick.onclick = () => {
      autoWarp.active = !autoWarp.active;
      if (!autoWarp.active && viewerTitle) {
        autoWarp.phase = 0;
        autoWarp.lastTitle = actieveVersie.naam;
        viewerTitle.textContent = actieveVersie.naam;
      }
      syncWarpUI();
      requestRender();
    };
  }
  if (chkAutoWarp) {
    chkAutoWarp.onchange = () => {
      autoWarp.active = chkAutoWarp.checked;
      if (!autoWarp.active && viewerTitle) {
        autoWarp.phase = 0;
        autoWarp.lastTitle = actieveVersie.naam;
        viewerTitle.textContent = actieveVersie.naam;
      }
      syncWarpUI();
      requestRender();
    };
  }
  if (slWarpSpeed) slWarpSpeed.oninput = () => { autoWarp.speed = parseFloat(slWarpSpeed.value); syncWarpUI(); };
  if (selWarpScope) selWarpScope.onchange = () => { autoWarp.scope = selWarpScope.value; autoWarp.nextVersie = pickNextWarpVersie(actieveVersie); syncWarpUI(); };
  syncWarpUI();
  if (slLineFlex) slLineFlex.oninput = () => { style.lineFlex = parseFloat(slLineFlex.value); updateFxUI(); requestRender(); };
  document.querySelectorAll('.sp-pill[data-line-width]').forEach(btn => {
    btn.onclick = () => {
      const lw = parseFloat(btn.dataset.lineWidth);
      if (Number.isFinite(lw)) {
        style.lineWidth = lw;
        updateFxUI();
        requestRender();
      }
    };
  });
  if (slLineGrain) slLineGrain.oninput = () => { style.lineGrain = parseFloat(slLineGrain.value); updateFxUI(); requestRender(); };
  if (slLineFlow) slLineFlow.oninput = () => { style.lineFlow = parseFloat(slLineFlow.value); updateFxUI(); requestRender(); };

  if (selFluidMode) selFluidMode.onchange = () => applyFluidPreset(selFluidMode.value, { fromUser: true });
  buildSwatchStrip(spFluidGrid, FLUID_MODE_META, 'fluidMode', id => applyFluidPreset(id, { fromUser: true }));
  if (slFluidStr) slFluidStr.oninput = () => { style.fluidStrength = parseFloat(slFluidStr.value); updateFxUI(); requestRender(); };
  if (slFluidVort) slFluidVort.oninput = () => { style.fluidVorticity = parseFloat(slFluidVort.value); updateFxUI(); requestRender(); };
  if (slFluidDiss) slFluidDiss.oninput = () => { style.fluidDissipation = parseFloat(slFluidDiss.value); updateFxUI(); requestRender(); };
  if (slFluidBuoy) slFluidBuoy.oninput = () => { style.fluidBuoyancy = parseFloat(slFluidBuoy.value); updateFxUI(); requestRender(); };
  if (slFluidRefr) slFluidRefr.oninput = () => { style.fluidRefract = parseFloat(slFluidRefr.value); updateFxUI(); requestRender(); };
  if (btnFluidClear) btnFluidClear.onclick = () => { renderer?.resetHistory(); requestRender(); };

  homeMetalChips.forEach(btn => {
    btn.onclick = () => applyMetalPreset(btn.dataset.metalMode, true);
  });
  if (selMetalMode) selMetalMode.onchange = () => applyMetalPreset(selMetalMode.value, true);
  buildSwatchStrip(spMetalGrid, METAL_MODE_META, 'metalMode', id => applyMetalPreset(id, true));
  const applyMetalTexture = tex => {
    style.metalTexture = tex;
    if (style.metalMode === 'uit') { style.metalMode = 'smederij'; style.metalAmt = 0.78; userMetalChoice = true; }
    updateFxUI();
    ensureLoopRunning();
    requestRender();
  };
  if (selMetalTex) selMetalTex.onchange = () => applyMetalTexture(selMetalTex.value);
  buildSwatchStrip(spMtexGrid, METAL_TEX_META, 'metalTex', applyMetalTexture);
  if (slMetalAmt) slMetalAmt.oninput = () => { style.metalAmt = parseFloat(slMetalAmt.value); if (style.metalAmt > 0.01 && style.metalMode === 'uit') { style.metalMode = 'smederij'; userMetalChoice = true; } updateFxUI(); requestRender(); };
  if (slMetalRough) slMetalRough.oninput = () => { style.metalRough = parseFloat(slMetalRough.value); updateFxUI(); requestRender(); };
  if (slMetalContrast) slMetalContrast.oninput = () => { style.metalContrast = parseFloat(slMetalContrast.value); updateFxUI(); requestRender(); };
  if (slMetalGeom) slMetalGeom.oninput = () => { style.metalGeomLink = parseFloat(slMetalGeom.value); updateFxUI(); requestRender(); };
  if (slMetalSpeed) slMetalSpeed.oninput = () => { style.metalSpeed = parseFloat(slMetalSpeed.value); updateFxUI(); requestRender(); };

  selQuality.onchange = () => { fx.kwaliteit = selQuality.value; renderer?.setQuality(fx.kwaliteit); requestRender(); };

  // 11b. Nada Shesha sound (Main Menu cards, Nada tab, quiet pill in the viewer)
  if (selNadaPreset) {
    for (const p of NADA_PRESETS) addOpt(selNadaPreset, p.id, p.id === 'uit' ? 'Off (silence)' : `${p.name} · ${p.desc}`);
    selNadaPreset.onchange = () => applyNadaPreset(selNadaPreset.value);
  }
  if (selNadaRaga) {
    for (const r of NADA_RAGAS) addOpt(selNadaRaga, r.id, `${r.name} · ${r.mood}`);
    selNadaRaga.onchange = () => {
      syncNadaContext();
      nada?.setRaga(selNadaRaga.value);
      updateNadaUI();
    };
  }
  homeSoundChips.forEach(btn => {
    btn.onclick = () => applyNadaPreset(btn.dataset.soundPreset);
  });
  buildSwatchStrip(spSoundGrid, SOUND_META, 'sound', id => applyNadaPreset(id), { className: 'sound-swatch' });
  const bindNadaSlider = (el, valEl, apply) => {
    if (!el) return;
    el.oninput = () => {
      const v = parseFloat(el.value);
      if (nada) apply(v);
      valEl.textContent = Math.round(v * 100) + '%';
    };
  };
  bindNadaSlider(slNadaVol, valNadaVol, v => nada.setVolume(v));
  bindNadaSlider(slNadaJawari, valNadaJawari, v => nada.setJawari(v));
  bindNadaSlider(slNadaReverb, valNadaReverb, v => nada.setReverb(v));
  bindNadaSlider(slNadaCouple, valNadaCouple, v => nada.setCoupling(v));
  if (btnNadaStrike) {
    btnNadaStrike.onclick = async () => {
      if (!nada) return;
      let tel = nada.getTelemetry();
      // Silent or listening to the microphone: start the singing bowls first, then strike
      if (!tel.active || tel.preset === 'mic') {
        const ok = await applyNadaPreset('sacred-bowls');
        if (!ok) return;
        tel = nada.getTelemetry();
      }
      if (tel.active) nada.strike(0.18 + Math.random() * 0.64, 0.42 + Math.random() * 0.2, 0.78);
    };
  }
  if (btnSoundQuick) {
    btnSoundQuick.onclick = ev => {
      ev.stopPropagation();
      const current = nadaPending || (nada ? nada.getState().preset : 'uit');
      applyNadaPreset(current === 'uit' ? 'full-nada' : 'uit');
    };
    positionSoundPill();
    window.addEventListener('resize', positionSoundPill, { passive: true });
    document.fonts?.ready?.then(positionSoundPill).catch(() => {});
  }
  updateNadaUI();

  document.getElementById('btn-fx-zero').onclick = () => {
    fx = { ...FX_DEFAULTS, gloed: 0.55, kwaliteit: fx.kwaliteit };
    fx.sterrenbloem = 0;
    fx.pantheon = 0;
    fx.hexTunnelAmt = 0;
    fx.dhyanaAmt = 0;
    fx.bhairaviAmt = 0;
    userFlora = null; // the next world may bloom again by itself
    userPantheon = null;
    userHexTunnel = null;
    userDhyana = null;
    userBhairavi = null;
    renderer?.resetHistory();
    updateFxUI();
    requestRender();
    saveStatus.textContent = 'All Light Forge factors are set to zero.';
  };
  document.getElementById('btn-fx-surprise').onclick = () => {
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const w = pick(VERSIES);
    configureerVersie(w, { reset: false, applyWorldDefaults: true });
    const smidse = pick(VERSIES.filter(v => v.cat === 'lichtsmidse'));
    const keepFlora = fx.sterrenbloem;
    const keepDhyana = fx.dhyanaAmt;
    const keepBhairavi = fx.bhairaviAmt;
    fx = { ...FX_DEFAULTS, ...(smidse.fx || {}), kwaliteit: fx.kwaliteit };
    if (typeof smidse.fx?.sterrenbloem !== 'number') fx.sterrenbloem = keepFlora;
    if (typeof smidse.fx?.dhyanaAmt !== 'number') fx.dhyanaAmt = keepDhyana;
    if (typeof smidse.fx?.bhairaviAmt !== 'number') fx.bhairaviAmt = keepBhairavi;
    holo.periferie = pick(['itjing', 'sriyantra', 'girih', 'indrasnet', 'vastu-ring', 'hoysala-ster', 'uit']);
    holo.horizon = pick(['pantheon', 'nakshatra', 'tempelhorizon', 'bardo', 'himalaya', 'naraka', 'vajra', 'sterrentuin', 'hexapool', 'uit']);
    syncHorizonAssets(w);
    updateStudioUI();
    requestRender();
    saveStatus.textContent = `Surprise: ${w.naam} with ${smidse.naam}`;
  };

  // 12. Voetbalk knoppen
  btnPrev.onclick = () => {
    const idx = VERSIES.findIndex(v => v.id === actieveVersie.id);
    const next = VERSIES[(idx - 1 + VERSIES.length) % VERSIES.length];
    configureerVersie(next, { reset: true, applyWorldDefaults: true });
  };
  btnNext.onclick = () => {
    const idx = VERSIES.findIndex(v => v.id === actieveVersie.id);
    const next = VERSIES[(idx + 1) % VERSIES.length];
    configureerVersie(next, { reset: true, applyWorldDefaults: true });
  };
  btnPause.onclick = () => {
    paused = !paused;
    btnPause.textContent = paused ? 'Resume' : 'Pause';
    if (!paused) ensureLoopRunning();
  };
  btnReplay.onclick = () => {
    elapsed = 0;
    doneSent = false;
    paused = false;
    btnPause.textContent = 'Pause';
    renderer?.resetHistory();
    ensureLoopRunning();
  };
  btnReset.onclick = () => {
    holo = { ...HOLO_DEFAULTS, toonLogo: !isStudio };
    math = { ...MATH_DEFAULTS };
    mixer = { ...MIXER_DEFAULTS };
    fx = { ...FX_DEFAULTS, kwaliteit: fx.kwaliteit };
    style = { ...STYLE_DEFAULTS };
    deep = { ...DEEP_DEFAULTS };
    userMetalChoice = false;
    userLineChoice = false;
    userFluidChoice = false;
    lineFromWorld = false;
    fluidFromWorld = false;
    userFlora = null;
    userDhyana = null;
    userBhairavi = null;
    manualStutiStep = -1;
    document.body.classList.remove('light-paper');
    layerMute.kern = layerMute.hoofd = layerMute.perif = layerMute.horizon = false;
    layerSolo = null;
    customA = null; customB = null; customNeural = null;
    laatsteSefiraId = '';
    configureerVersie(actieveVersie, { reset: false, applyWorldDefaults: true });
    syncHomePaletteUI();
    syncHomeLineAlgoUI();
    updateBuildRecipeSummary();
    saveStatus.textContent = 'Everything is back to this world\'s defaults.';
  };
  btnSave.onclick = () => {
    bewaarVoorkeur(actieveVersie.id);
    bewaarHoloInstellingen(holo);
    if (creationsApi) {
      creationsApi.saveCurrent({ copyLink: true, openTab: false });
    } else {
      saveStatus.textContent = `Saved: ${actieveVersie.naam} with your layers.`;
    }
  };
  btnRotate.onclick = () => {
    bewaarVoorkeur('rouleer');
    bewaarHoloInstellingen(holo);
    saveStatus.textContent = `Rotation saved across all ${VERSIES.length} worlds.`;
  };
  btnOrig.onclick = () => {
    bewaarVoorkeur('origineel');
    location.href = 'origineel.html?start=1';
  };

  function triggerHamPulse() {
    studioToggle.classList.remove('pulsing');
    void studioToggle.offsetWidth;
    studioToggle.classList.add('pulsing');
  }

  let studioThumbsLoaded = false;
  function setStudioOpen(open, { pulse = false } = {}) {
    studioOpen = open;
    holdLoop = isStudio || studioOpen;
    studioPanel.style.transform = '';
    studioPanel.classList.remove('dragging-sheet');
    studioPanel.classList.toggle('open', studioOpen);
    studioPanel.setAttribute('aria-hidden', String(!studioOpen));
    studioToggle.setAttribute('aria-expanded', String(studioOpen));
    studioToggle.setAttribute('aria-label', studioOpen ? 'Close settings' : 'Open settings');
    studioBackdrop?.classList.toggle('open', studioOpen);
    document.body.classList.toggle('studio-open', studioOpen);
    if (pulse) triggerHamPulse();
    if (studioOpen) {
      if (!studioThumbsLoaded) {
        studioThumbsLoaded = true;
        lazyPopulatePreviewThumbs(studioPanel, { lazy: true, budgetMs: 5 });
      }
      ensureLoopRunning();
      revealPane(document.querySelector(`.sp-pane[data-pane="${actieveTab}"]`));
      if (actieveTab === 'nada') updateNadaUI();
    }
    window.__TAURI_INTERNALS__.invoke('opening_studio', { open: studioOpen }).catch(() => {});
  }

  studioToggle.onclick = ev => { ev.stopPropagation(); setStudioOpen(!studioOpen, { pulse: true }); };
  if (studioClose) studioClose.onclick = ev => { ev.stopPropagation(); setStudioOpen(false, { pulse: true }); };
  if (studioBackdrop) studioBackdrop.onclick = ev => { ev.stopPropagation(); setStudioOpen(false, { pulse: true }); };
  studioPanel.addEventListener('click', ev => ev.stopPropagation());

  // 1 Hoofdmenu + Viewer hoek-navigatie
  if (btnOpenMenu) btnOpenMenu.onclick = ev => { ev.stopPropagation(); setStudioOpen(false); setHomeMenuOpen(true); };
  if (btnSwitchWorld) btnSwitchWorld.onclick = ev => { ev.stopPropagation(); setStudioOpen(false); setHomeMenuOpen(true); };
  if (btnHomeResume) btnHomeResume.onclick = ev => { ev.stopPropagation(); setHomeMenuOpen(false); };
  if (viewerPrev) viewerPrev.onclick = ev => { ev.stopPropagation(); btnPrev.click(); };
  if (viewerNext) viewerNext.onclick = ev => { ev.stopPropagation(); btnNext.click(); };
  if (viewerTitle) viewerTitle.onclick = ev => { ev.stopPropagation(); setStudioOpen(false); setHomeMenuOpen(true); };
  if (btnHomeResume) btnHomeResume.hidden = !hasOpenedForm;

  // Zen / Cinema Mode (H hotkey + corner eye toggle + 5.5s idle chrome auto-fade)
  const btnZenQuick = document.getElementById('btn-zen-quick');
  let zenMode = false;
  let idleChromeTimer = 0;

  function setZenMode(on) {
    zenMode = Boolean(on);
    document.body.classList.toggle('zen-mode', zenMode);
    if (zenMode) document.body.classList.remove('idle-chrome');
    if (btnZenQuick) btnZenQuick.setAttribute('aria-pressed', String(zenMode));
    if (zenMode && studioOpen) setStudioOpen(false);
    return zenMode;
  }

  function bumpChromeActivity() {
    document.body.classList.remove('idle-chrome');
    clearTimeout(idleChromeTimer);
    if (zenMode || studioOpen || !homeMenuEl?.classList.contains('hidden')) return;
    idleChromeTimer = setTimeout(() => {
      if (!zenMode && !studioOpen && homeMenuEl?.classList.contains('hidden')) {
        document.body.classList.add('idle-chrome');
      }
    }, 5500);
  }

  if (btnZenQuick) {
    btnZenQuick.onclick = (ev) => {
      ev.stopPropagation();
      setZenMode(!zenMode);
    };
  }
  if (btnParaBindu) {
    btnParaBindu.onclick = (ev) => {
      ev.stopPropagation();
      sandhiField.triggerParaReturn();
      requestRender();
    };
  }
  if (btnPaniniNext) {
    btnPaniniNext.onclick = (ev) => {
      ev.stopPropagation();
      sandhiField.triggerImpulse(0.5, 0.5, 1.15);
      ensureNeuralBrain().then((nb) => {
        nb.recordFeedback(0.35, 'sutra-invoke');
        nb.composePaniniSutra();
        if (holo.horizon === 'uit' || holo.horizon === 'preset') {
          holo.horizon = 'panini-sutra';
          updateStudioUI();
        }
        syncPaniniWhisperUI(sandhiField.getState(), nb.getOutput());
        requestRender();
      });
    };
  }
  window.addEventListener('pointermove', bumpChromeActivity, { passive: true });
  window.addEventListener('pointerdown', bumpChromeActivity, { passive: true });

  if (spGrab) {
    let sheetDragY = null;
    let sheetDeltaY = 0;
    spGrab.addEventListener('pointerdown', ev => {
      sheetDragY = ev.clientY;
      sheetDeltaY = 0;
      studioPanel.classList.add('dragging-sheet');
      try { spGrab.setPointerCapture(ev.pointerId); } catch {}
    });
    spGrab.addEventListener('pointermove', ev => {
      if (sheetDragY === null) return;
      sheetDeltaY = Math.max(0, ev.clientY - sheetDragY);
      studioPanel.style.transform = `translateY(${sheetDeltaY}px)`;
    });
    const finishSheetDrag = () => {
      if (sheetDragY === null) return;
      const shouldClose = sheetDeltaY > 72;
      sheetDragY = null;
      sheetDeltaY = 0;
      studioPanel.classList.remove('dragging-sheet');
      studioPanel.style.transform = '';
      if (shouldClose) setStudioOpen(false, { pulse: true });
    };
    spGrab.addEventListener('pointerup', finishSheetDrag);
    spGrab.addEventListener('pointercancel', finishSheetDrag);
  }

  // 13. 3D Orbit, Pinch-Zoom & Scroll op #opstart (raakt nooit #studio-panel!)
  stage.addEventListener('pointerdown', ev => {
    if (!isStudio && !studioOpen) return;
    activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    try { stage.setPointerCapture(ev.pointerId); } catch {}
    if (activePointers.size === 1) {
      dragActive = true;
      dragMoved = false;
      camTween = null;
      dragStartX = lastDragX = ev.clientX;
      dragStartY = lastDragY = ev.clientY;
      dragStartYaw = cam.yaw;
      dragStartPitch = cam.pitch;
      dragVelYaw = 0; dragVelPitch = 0;
      stage.classList.add('dragging');
    } else if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartZoom = cam.zoom;
    }
  });

  stage.addEventListener('pointermove', ev => {
    const ux = clamp(ev.clientX / viewW, 0, 1);
    const uy = clamp(1 - ev.clientY / viewH, 0, 1);
    fluidPointer.dx = clamp((ux - fluidPointer.x) * 28, -2.5, 2.5);
    fluidPointer.dy = clamp((uy - fluidPointer.y) * 28, -2.5, 2.5);
    fluidPointer.x = ux;
    fluidPointer.y = uy;
    fluidPointer.active = Math.hypot(fluidPointer.dx, fluidPointer.dy) > 0.002 || dragActive;
    livingGarden?.setPointer(ux, 1 - uy, fluidPointer.dx * 0.12, -fluidPointer.dy * 0.12, fluidPointer.active);

    const tracked = activePointers.get(ev.pointerId);
    if (!tracked) {
      pointerTargetX = clamp((ev.clientX / viewW - 0.5) * 2, -1, 1);
      pointerTargetY = clamp((ev.clientY / viewH - 0.5) * 2, -1, 1);
      return;
    }
    // Update in place: no new object per pointermove
    tracked.x = ev.clientX;
    tracked.y = ev.clientY;
    if (activePointers.size === 2 && pinchStartDist > 10) {
      let ax = 0, ay = 0, bx = 0, by = 0, n = 0;
      for (const p of activePointers.values()) {
        if (n === 0) { ax = p.x; ay = p.y; } else { bx = p.x; by = p.y; }
        n++;
      }
      const dist = Math.hypot(ax - bx, ay - by);
      cam.zoom = clamp(pinchStartZoom * (dist / pinchStartDist), 0.45, 2.6);
      dragMoved = true;
      scheduleSpaceUI();
      requestRender();
      return;
    }
    if (dragActive) {
      const dx = ev.clientX - dragStartX;
      const dy = ev.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 6) dragMoved = true;
      const sens = 0.0072;
      cam.yaw = dragStartYaw + dx * sens;
      cam.pitch = clamp(dragStartPitch + dy * sens, -1.52, 1.52);
      dragVelYaw = (ev.clientX - lastDragX) * sens * 0.45;
      dragVelPitch = (ev.clientY - lastDragY) * sens * 0.45;
      lastDragX = ev.clientX;
      lastDragY = ev.clientY;
      scheduleSpaceUI();
      requestRender();
    }
  });

  const endPointer = ev => {
    activePointers.delete(ev.pointerId);
    if (activePointers.size === 0) {
      dragActive = false;
      stage.classList.remove('dragging');
    }
  };
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);
  stage.addEventListener('lostpointercapture', endPointer);

  // A short tap on the image (not a camera drag) strikes a singing bowl at that spot while
  // Nada Shesha plays: left to right walks up the raga, higher up rings brighter.
  let tapId = -1, tapT = 0, tapX = 0, tapY = 0;
  stage.addEventListener('pointerdown', ev => {
    if (!ev.isPrimary || activePointers.size > 1) { tapId = -1; return; }
    tapId = ev.pointerId;
    tapT = performance.now();
    tapX = ev.clientX;
    tapY = ev.clientY;
  });
  stage.addEventListener('pointercancel', () => { tapId = -1; });
  stage.addEventListener('pointerup', ev => {
    if (ev.pointerId !== tapId) return;
    tapId = -1;
    if (!nada || performance.now() - tapT > 220) return;
    if (Math.hypot(ev.clientX - tapX, ev.clientY - tapY) > 8) return;
    const tel = nada.getTelemetry();
    if (!tel.active || tel.preset === 'mic') return;
    nada.strike(clamp(ev.clientX / viewW), clamp(ev.clientY / viewH), 0.55);
  });

  stage.addEventListener('wheel', ev => {
    if (!isStudio && !studioOpen) return;
    ev.preventDefault();
    camTween = null;
    const factor = ev.deltaY > 0 ? 0.93 : 1.075;
    cam.zoom = clamp(cam.zoom * factor, 0.45, 2.6);
    scheduleSpaceUI();
    requestRender();
  }, { passive: false });

  stage.addEventListener('dblclick', () => {
    if (isStudio || studioOpen) {
      const target = actieveVersie.kind === 'tibet'
        ? resolveCamPreset('reset')
        : CAM_PRESETS.mandala;
      if (target) startCamTween(target, 720);
    }
  });

  let bouquetToastTimer = 0;
  function showBouquetWhisper(res) {
    if (!res || !res.changed) return;
    if (saveStatus) saveStatus.textContent = `Bouquet ${res.index + 1}/${res.total}: ${res.name}`;
    const toast = document.getElementById('creations-toast');
    const toastMsg = document.getElementById('creations-toast-msg');
    const toastSave = document.getElementById('creations-toast-save');
    if (toast && toastMsg) {
      toastMsg.textContent = `Bouquet ${res.index + 1}/${res.total} · ${res.name}`;
      if (toastSave) toastSave.hidden = true;
      toast.hidden = false;
      clearTimeout(bouquetToastTimer);
      bouquetToastTimer = setTimeout(() => { toast.hidden = true; }, 2600);
    }
  }

  stage.addEventListener('click', ev => {
    if (dragMoved) { dragMoved = false; return; }
    // Dispatch an Akasha wave-equation ripple at the click point across background, liquid metal, and flowers
    if (ev) {
      const impX = clamp(ev.clientX / Math.max(viewW, 1), 0.05, 0.95);
      const impY = clamp(1 - ev.clientY / Math.max(viewH, 1), 0.05, 0.95);
      sandhiField.triggerImpulse(impX, impY, 0.92);
      requestRender();
    }
    // Click on flowers to immediately transform them into another nocturnal bouquet design!
    const effNow = resolveEffectiveLayers(actieveVersie);
    const floraVisible = (fx.sterrenbloem || 0) > 0.02 || effNow.horizon === 'sterrentuin' || style.lineStyle === 'sterrentuin';
    if (floraVisible && ev) {
      const nx = clamp(ev.clientX / Math.max(viewW, 1), 0, 1);
      const ny = clamp(ev.clientY / Math.max(viewH, 1), 0, 1);
      if (livingGarden) {
        const res = livingGarden.transformBouquet(nx, ny);
        if (res.changed) {
          showBouquetWhisper(res);
          requestRender();
        }
      } else {
        ensureLivingGarden().then((g) => {
          const res = g.transformBouquet(nx, ny);
          if (res.changed) { showBouquetWhisper(res); requestRender(); }
        });
      }
    }
    if (!studioOpen && !isStudio && !doneSent) {
      doneSent = true;
      metrics.done = true;
      window.__TAURI_INTERNALS__.invoke('opening_klaar').catch(() => {});
    }
  });

  window.addEventListener('keydown', ev => {
    if (ev.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(ev.target.tagName)) return;
    if (ev.key === 'Escape' && studioOpen) {
      setStudioOpen(false, { pulse: true });
      return;
    }
    if ((ev.key === 'Escape' || ev.key === ' ' || ev.key === 'Enter') && !studioOpen && !isStudio && !doneSent) {
      ev.preventDefault();
      doneSent = true;
      metrics.done = true;
      window.__TAURI_INTERNALS__.invoke('opening_klaar').catch(() => {});
      return;
    }
    if (isStudio || studioOpen) {
      if (ev.key === 'ArrowRight') btnNext.click();
      else if (ev.key === 'ArrowLeft') btnPrev.click();
      else if (ev.key === ' ') { ev.preventDefault(); btnPause.click(); }
      else if (ev.key === 'h' || ev.key === 'H') { ev.preventDefault(); setZenMode(!zenMode); }
      else if (ev.key === 'b' || ev.key === 'B') { ev.preventDefault(); sandhiField.triggerParaReturn(); requestRender(); }
    }
  });

  // =========================================================================
  // 14. DIEP PROMPTVENSTER VIA CLAUDE API (alleen binnen #studio-panel)
  // =========================================================================
  const VALID_KERN = new Set(['preset', 'uit', 'bindu', ...SEFIROT.map(s => s.id)]);
  const VALID_PERIF = new Set(['preset', 'uit', 'itjing', 'sriyantra', 'girih', 'indrasnet', 'alle4', 'vastu-ring', 'hoysala-ster', 'angkor-ring', 'avudaiyar', 'bhairavi-yantra']);
  const VALID_HORIZON = new Set(['preset', 'uit', 'pantheon', 'naraka', 'vajra', 'schilderij', 'nakshatra', 'tempelhorizon', 'bardo', 'himalaya', 'sterrentuin', 'hexapool', 'dhyanalinga', 'linga-bhairavi', 'cobalt-trance', 'cathedral-glass', 'stained-tunnel', 'plasma-vortex', 'kaleido-wormhole', 'hex-prism', 'spiral-shard', 'op-art-quad', 'hex-dot-cathedral', 'tri-vortex', 'iso-diamond', 'pxl-strata', 'pxl-fm-sculpt', 'pxl-ferrofluid', 'pxl-optical-flow', 'pxl-lost-lands', 'pxl-twirl-veins', 'dichroic-cube', 'dichroic-vault', 'color-braid-ring', 'color-braid-yantra', 'neural-abyss', 'neural-aurora', 'neural-mandala', 'neural-quantum', 'neural-kintsugi', 'neural-nebula', 'neural-cybergrid', 'neural-lotus', 'panini-sutra', 'master-anadol', 'master-horsthuis', 'master-entangled', 'master-lomas', 'master-buyukberber', 'master-ikeda', 'master-kurokawa', 'master-quayola', 'master-akten', 'master-zhestkov', 'master-simonaa', 'master-nervous', 'master-barri', 'master-kwok', 'master-xordev', 'master-quilez', 'master-maotik', 'master-griggs', 'master-kirklewski', 'master-elekktronaut', 'master-jaenam', 'master-degribeauval', 'master-esipunk', 'master-aganvogh', 'master-drugondragon', 'master-opia', 'master-zerobcd', 'master-joeryba', 'master-mcwhae', 'master-ralenarc', 'abex-kandinsky', 'abex-dekooning', 'abex-pollock', 'abex-rothko', 'abex-richter', 'ekatva-polychoron', 'ekatva-gyroid-yantra', 'ekatva-hopf-crystal', 'ekatva-kleinian-lotus', 'ekatva-abex-monolith', 'ekatva-energy-singularity', 'ekatva-neural-dna']);
  const VALID_MIX_MODES = new Set(['superpositie', 'morph', 'duoprisma', 'harmonie']);
  const VALID_MOTION = new Set(BEWEGINGSWETTEN.map(b => b.id));
  // VALID_LINE_STYLES lives at module level (all 10 drawing styles), shared with the world defaults
  const VALID_NADA_PRESETS = new Set(NADA_PRESETS.map(p => p.id));
  const VALID_NADA_RAGAS = new Set(['auto', ...NADA_RAGAS.map(r => r.id)]);
  const VALID_FLUID_MODES = new Set(Object.keys(FLUID_PRESETS));
  const VALID_METAL_MODES = new Set(Object.keys(METAL_PRESETS));
  const VALID_METAL_TEX = new Set(['geborsteld', 'gehamerd', 'damast', 'kwik', 'oxide']);
  const VALID_QUALITY = new Set(['zuinig', 'helder', 'maximaal']);
  const VALID_HPLANES = new Set(['xw', 'yw', 'zw']);
  const VALID_LAYERS = new Set(['kern', 'hoofd', 'perif', 'horizon']);

  const numIn = (v, min, max) => (typeof v === 'number' && Number.isFinite(v)) ? clamp(v, min, max) : undefined;
  const intIn = (v, min, max) => (typeof v === 'number' && Number.isFinite(v)) ? Math.round(clamp(v, min, max)) : undefined;

  function captureDeepSnapshot() {
    return {
      versieId: actieveVersie.id,
      customA,
      customB,
      customNeural,
      holo: { ...holo },
      cam: { ...cam },
      math: { ...math },
      mixer: { ...mixer },
      fx: { ...fx },
      style: { ...style },
      deep: { ...deep, eigenPalet: deep.eigenPalet ? { ...deep.eigenPalet } : null },
      autoWarp: { active: Boolean(autoWarp.active), speed: autoWarp.speed, scope: autoWarp.scope },
      userMetalChoice,
      userLineChoice,
      userFluidChoice,
      lineFromWorld,
      fluidFromWorld,
      userFlora,
      userPantheon,
      userDhyana,
      userBhairavi,
      klank: nada ? nada.getState() : null,
      layerMute: { ...layerMute },
      layerSolo,
    };
  }

  // Apply Nada Shesha settings from a prompt patch or a snapshot. The soundscape itself only
  // starts when the browser allows it (a user gesture); otherwise the status line says so.
  function applyKlank(k, { quiet = true } = {}) {
    if (!k || typeof k !== 'object' || !nada) return;
    if (numIn(k.volume, 0, 1) !== undefined) nada.setVolume(numIn(k.volume, 0, 1));
    if (numIn(k.jawari, 0, 1) !== undefined) nada.setJawari(numIn(k.jawari, 0, 1));
    if (numIn(k.reverb, 0, 1) !== undefined) nada.setReverb(numIn(k.reverb, 0, 1));
    if (numIn(k.coupling, 0, 1) !== undefined) nada.setCoupling(numIn(k.coupling, 0, 1));
    if (typeof k.raga === 'string' && VALID_NADA_RAGAS.has(k.raga)) {
      syncNadaContext();
      nada.setRaga(k.raga);
    }
    const current = nadaPending || nada.getState().preset;
    if (typeof k.preset === 'string' && VALID_NADA_PRESETS.has(k.preset) && k.preset !== current) {
      applyNadaPreset(k.preset, { quiet });
    } else {
      updateNadaUI();
    }
  }

  function restoreDeepSnapshot(snap, { immediateCam = false } = {}) {
    if (!snap) return;
    const v = vindVersie(snap.versieId);
    actieveVersie = v;
    actieveCat = v.cat || 'bron';
    metrics.versie = v.id;
    stage.dataset.versie = v.id;
    const catObj = CATEGORIEEN.find(c => c.id === actieveCat) || CATEGORIEEN[0];
    document.documentElement.style.setProperty('--cat-accent', catObj.accent);

    customA = snap.customA ?? null;
    customB = snap.customB ?? null;
    customNeural = snap.customNeural ?? null;
    holo = { ...HOLO_DEFAULTS, ...(snap.holo || {}) };
    math = { ...MATH_DEFAULTS, ...(snap.math || {}) };
    mixer = { ...MIXER_DEFAULTS, ...(snap.mixer || {}) };
    fx = { ...FX_DEFAULTS, ...(snap.fx || {}) };
    style = { ...STYLE_DEFAULTS, ...(snap.style || {}) };
    deep = { ...DEEP_DEFAULTS, ...(snap.deep || {}), eigenPalet: snap.deep?.eigenPalet ? { ...snap.deep.eigenPalet } : null };
    if (snap.autoWarp && typeof snap.autoWarp === 'object') {
      autoWarp.active = Boolean(snap.autoWarp.active);
      if (typeof snap.autoWarp.speed === 'number' && Number.isFinite(snap.autoWarp.speed)) {
        autoWarp.speed = clamp(snap.autoWarp.speed, 0.2, 3.0);
      }
      if (snap.autoWarp.scope === 'all' || snap.autoWarp.scope === 'category') {
        autoWarp.scope = snap.autoWarp.scope;
      }
      autoWarp.phase = 0;
      autoWarp.nextVersie = pickNextWarpVersie(v);
      autoWarp.lastTitle = v.naam;
    }
    userMetalChoice = Boolean(snap.userMetalChoice);
    userLineChoice = Boolean(snap.userLineChoice);
    userFluidChoice = Boolean(snap.userFluidChoice);
    lineFromWorld = Boolean(snap.lineFromWorld);
    fluidFromWorld = Boolean(snap.fluidFromWorld);
    userFlora = typeof snap.userFlora === 'number' ? snap.userFlora : null;
    userPantheon = typeof snap.userPantheon === 'number' ? snap.userPantheon : null;
    userDhyana = typeof snap.userDhyana === 'number' ? snap.userDhyana : null;
    userBhairavi = typeof snap.userBhairavi === 'number' ? snap.userBhairavi : null;
    if (typeof fx.sterrenbloem !== 'number') fx.sterrenbloem = 0;
    if (typeof fx.dhyanaAmt !== 'number') fx.dhyanaAmt = 0;
    if (typeof fx.bhairaviAmt !== 'number') fx.bhairaviAmt = 0;
    if (snap.klank) applyKlank(snap.klank, { quiet: false });
    Object.assign(layerMute, snap.layerMute || { kern: false, hoofd: false, perif: false, horizon: false });
    layerSolo = snap.layerSolo ?? null;
    laatsteSefiraId = '';

    document.body.classList.toggle('light-paper', style.lineStyle === 'sumi-inkt');
    actiefPalet = pasPaletToe(resolvePalette(actieveVersie, elapsed));
    tagEl.textContent = bouwMetaTag(actieveVersie, elapsed);
    syncHorizonAssets(actieveVersie);
    if (fx.sterrenbloem > 0.001 || style.lineStyle === 'sterrentuin' || resolveEffectiveLayers(actieveVersie).horizon === 'sterrentuin') {
      laadFloraGarden();
    }
    renderer?.resetHistory();

    const sc = { ...CAM_DEFAULTS, ...(snap.cam || {}) };
    cam.relief = sc.relief;
    cam.dof = sc.dof;
    cam.focusZ = sc.focusZ;
    cam.hyperW = sc.hyperW;
    cam.hyperPlane = sc.hyperPlane;
    cam.dimFlow = sc.dimFlow;
    if (immediateCam) {
      camTween = null;
      cam.yaw = sc.yaw;
      cam.pitch = sc.pitch;
      cam.roll = sc.roll;
      cam.zoom = sc.zoom;
      cam.persp = sc.persp;
      cam.orbitSpeed = sc.orbitSpeed;
    } else {
      startCamTween({
        yaw: sc.yaw,
        pitch: sc.pitch,
        roll: sc.roll,
        zoom: sc.zoom,
        persp: sc.persp,
        orbitSpeed: sc.orbitSpeed,
      }, 620);
    }

    syncWarpUI();
    updateStudioUI();
    ensureLoopRunning();
    requestRender();
  }

  function getCompactDeepState() {
    const r2 = n => (typeof n === 'number' ? Math.round(n * 100) / 100 : n);
    return {
      versie: actieveVersie.id,
      versieNaam: actieveVersie.naam,
      customA,
      customB,
      lagen: {
        kern: holo.kern,
        bliksem: holo.bliksem,
        toonLogo: holo.toonLogo,
        periferie: holo.periferie,
        horizon: holo.horizon,
        wSefirot: holo.wSefirot !== null ? r2(holo.wSefirot) : null,
        wYantra: holo.wYantra !== null ? r2(holo.wYantra) : null,
        wPerif: holo.wPerif !== null ? r2(holo.wPerif) : null,
        wHorizon: holo.wHorizon !== null ? r2(holo.wHorizon) : null,
        neuralAmt: customNeural !== null ? r2(customNeural) : r2(actieveVersie.neuralAmt),
        tempo: r2(holo.tempo),
        parallax: r2(holo.parallax),
        mute: { ...layerMute },
        solo: layerSolo,
      },
      wiskunde: {
        symOverride: math.symOverride,
        phi: Math.round(math.phi * 1000) / 1000,
        curvature: r2(math.curvature),
        dimAlpha: r2(math.dimAlpha),
        harmonicP: math.harmonicP,
        harmonicQ: math.harmonicQ,
        recursion: math.recursion,
        goldenAngle: Math.round(math.goldenAngle * 10) / 10,
        primeClock: r2(math.primeClock),
      },
      menger: { ...mixer, mixWeight: r2(mixer.mixWeight) },
      ruimte: {
        yaw: r2(cam.yaw), pitch: r2(cam.pitch), roll: r2(cam.roll),
        zoom: r2(cam.zoom), persp: r2(cam.persp), relief: r2(cam.relief),
        dof: r2(cam.dof), focusZ: r2(cam.focusZ), orbitSpeed: r2(cam.orbitSpeed),
        hyperW: r2(cam.hyperW), hyperPlane: cam.hyperPlane, dimFlow: cam.dimFlow,
      },
      stijl: { ...style },
      smidse: { ...fx },
      klank: nada ? nada.getState() : { preset: 'uit', raga: 'auto', volume: 0.55, jawari: 0.58, reverb: 0.52, coupling: 0.65 },
      diep: {
        exposureMul: r2(deep.exposureMul),
        sharpMix: deep.sharpMix !== null ? r2(deep.sharpMix) : null,
        neuralSeed: deep.neuralSeed !== null ? r2(deep.neuralSeed) : null,
        eigenPalet: deep.eigenPalet ? { ...deep.eigenPalet } : null,
      },
    };
  }

  function applyDeepPatch(patch, { behoudVorm = false } = {}) {
    if (!patch || typeof patch !== 'object') return [];

    // 1. Optionele schone lei
    if (patch.resetEerst) {
      holo = { ...HOLO_DEFAULTS, toonLogo: holo.toonLogo };
      math = { ...MATH_DEFAULTS };
      mixer = { ...MIXER_DEFAULTS };
      fx = { ...FX_DEFAULTS, kwaliteit: fx.kwaliteit };
      style = { ...STYLE_DEFAULTS };
      deep = { ...DEEP_DEFAULTS };
      userMetalChoice = false;
      userLineChoice = false;
      userFluidChoice = false;
      lineFromWorld = false;
      fluidFromWorld = false;
      userFlora = null;
      userDhyana = null;
      userBhairavi = null;
      manualStutiStep = -1;
      layerMute.kern = layerMute.hoofd = layerMute.perif = layerMute.horizon = false;
      layerSolo = null;
      customA = null;
      customB = null;
      customNeural = null;
      document.body.classList.remove('light-paper');
    }

    // 2. Optionele wereldwissel
    if (!behoudVorm && typeof patch.versie === 'string' && patch.versie !== actieveVersie.id) {
      const targetV = VERSIES.find(v => v.id === patch.versie);
      if (targetV) {
        customA = null;
        customB = null;
        customNeural = null;
        laatsteSefiraId = '';
        configureerVersie(targetV, {
          reset: false,
          applyWorldDefaults: patch.applyWorldDefaults !== false,
        });
      }
    }

    // 3. Vrije 24 Yantras onderlaag
    if (!behoudVorm) {
      if (patch.customA === null) customA = null;
      else if (typeof patch.customA === 'number') customA = intIn(patch.customA, 1, 24);
      if (patch.customB === null) customB = null;
      else if (typeof patch.customB === 'number') customB = intIn(patch.customB, 1, 24);
    }

    // 4. Lagen (4-laags mengtafel)
    let assetsChanged = false;
    if (patch.lagen && typeof patch.lagen === 'object') {
      const l = patch.lagen;
      if (typeof l.kern === 'string' && VALID_KERN.has(l.kern)) holo.kern = l.kern;
      if (typeof l.bliksem === 'boolean') holo.bliksem = l.bliksem;
      if (typeof l.toonLogo === 'boolean') holo.toonLogo = l.toonLogo;
      if (typeof l.periferie === 'string' && VALID_PERIF.has(l.periferie)) holo.periferie = l.periferie;
      if (typeof l.horizon === 'string' && VALID_HORIZON.has(l.horizon)) {
        holo.horizon = l.horizon;
        assetsChanged = true;
      }
      if (l.wSefirot === null) holo.wSefirot = null;
      else if (numIn(l.wSefirot, 0, 1.6) !== undefined) holo.wSefirot = numIn(l.wSefirot, 0, 1.6);
      if (l.wYantra === null) holo.wYantra = null;
      else if (numIn(l.wYantra, 0, 1.6) !== undefined) holo.wYantra = numIn(l.wYantra, 0, 1.6);
      if (l.wPerif === null) holo.wPerif = null;
      else if (numIn(l.wPerif, 0, 1.6) !== undefined) holo.wPerif = numIn(l.wPerif, 0, 1.6);
      if (l.wHorizon === null) holo.wHorizon = null;
      else if (numIn(l.wHorizon, 0, 1.2) !== undefined) holo.wHorizon = numIn(l.wHorizon, 0, 1.2);
      if (l.neuralAmt === null) customNeural = null;
      else if (numIn(l.neuralAmt, 0, 1) !== undefined) customNeural = numIn(l.neuralAmt, 0, 1);
      if (numIn(l.tempo, 0.1, 2.5) !== undefined) holo.tempo = numIn(l.tempo, 0.1, 2.5);
      if (numIn(l.parallax, 0, 1) !== undefined) holo.parallax = numIn(l.parallax, 0, 1);
      if (l.mute && typeof l.mute === 'object') {
        for (const k of VALID_LAYERS) {
          if (typeof l.mute[k] === 'boolean') layerMute[k] = l.mute[k];
        }
      }
      if (l.solo === null) layerSolo = null;
      else if (typeof l.solo === 'string' && VALID_LAYERS.has(l.solo)) layerSolo = l.solo;
    }

    // 5. Wiskundige basiseenheden
    if (patch.wiskunde && typeof patch.wiskunde === 'object') {
      const w = patch.wiskunde;
      if (typeof w.symOverride === 'number' && Number.isFinite(w.symOverride)) {
        const sv = Math.round(w.symOverride);
        math.symOverride = sv < 3 ? 0 : clamp(sv, 3, 32);
      }
      if (numIn(w.phi, 1.05, 2.75) !== undefined) math.phi = numIn(w.phi, 1.05, 2.75);
      if (numIn(w.curvature, -1.5, 1.5) !== undefined) math.curvature = numIn(w.curvature, -1.5, 1.5);
      if (numIn(w.dimAlpha, 0.35, 2.4) !== undefined) math.dimAlpha = numIn(w.dimAlpha, 0.35, 2.4);
      if (intIn(w.harmonicP, 1, 13) !== undefined) math.harmonicP = intIn(w.harmonicP, 1, 13);
      if (intIn(w.harmonicQ, 1, 17) !== undefined) math.harmonicQ = intIn(w.harmonicQ, 1, 17);
      if (intIn(w.recursion, 1, 6) !== undefined) math.recursion = intIn(w.recursion, 1, 6);
      if (numIn(w.goldenAngle, 110, 160) !== undefined) math.goldenAngle = numIn(w.goldenAngle, 110, 160);
      if (numIn(w.primeClock, 0.2, 2.4) !== undefined) math.primeClock = numIn(w.primeClock, 0.2, 2.4);
    }

    // 6. Eigenschappen-menger
    if (patch.menger && typeof patch.menger === 'object') {
      const m = patch.menger;
      if (typeof m.secondForm === 'string') {
        const isYantra = /^yantra-([1-9]|1\d|2[0-4])$/.test(m.secondForm);
        const isWorld = VERSIES.some(v => v.id === m.secondForm);
        if (m.secondForm === 'geen' || isYantra || isWorld) mixer.secondForm = m.secondForm;
      }
      if (typeof m.mixMode === 'string' && VALID_MIX_MODES.has(m.mixMode)) mixer.mixMode = m.mixMode;
      if (numIn(m.mixWeight, 0, 1) !== undefined) mixer.mixWeight = numIn(m.mixWeight, 0, 1);
      if (typeof m.paletteSource === 'string') {
        const isSef = m.paletteSource.startsWith('sefira:') && SEFIROT.some(s => s.id === m.paletteSource.slice(7));
        if (m.paletteSource === 'wereld' || PALETTEN[m.paletteSource] || isSef) {
          mixer.paletteSource = m.paletteSource;
          if (!patch.diep?.eigenPalet) deep.eigenPalet = null;
        }
      }
      if (typeof m.motionLaw === 'string' && VALID_MOTION.has(m.motionLaw)) mixer.motionLaw = m.motionLaw;
      if (typeof m.fieldSource === 'string') {
        if (m.fieldSource === 'wereld' || VERSIES.some(v => v.id === m.fieldSource)) mixer.fieldSource = m.fieldSource;
      }
    }

    // 7. Ruimte & 3D/4D Camera (vloeiende tween voor hoeken/zoom/persp/baan)
    if (patch.ruimte && typeof patch.ruimte === 'object') {
      const r = patch.ruimte;
      const tweenTarget = {};
      if (typeof r.preset === 'string') {
        const pre = resolveCamPreset(r.preset);
        if (pre) Object.assign(tweenTarget, pre);
      }
      if (numIn(r.yaw, -6.28, 6.28) !== undefined) tweenTarget.yaw = numIn(r.yaw, -6.28, 6.28);
      if (numIn(r.pitch, -1.52, 1.52) !== undefined) {
        const rawPitch = numIn(r.pitch, -1.52, 1.52);
        tweenTarget.pitch = actieveVersie.kind === 'tibet' ? Math.max(0.80, rawPitch) : rawPitch;
      }
      if (numIn(r.roll, -3.14, 3.14) !== undefined) tweenTarget.roll = numIn(r.roll, -3.14, 3.14);
      if (numIn(r.zoom, 0.45, 2.6) !== undefined) tweenTarget.zoom = numIn(r.zoom, 0.45, 2.6);
      if (numIn(r.persp, 0, 1) !== undefined) tweenTarget.persp = numIn(r.persp, 0, 1);
      if (numIn(r.orbitSpeed, 0, 1) !== undefined) tweenTarget.orbitSpeed = numIn(r.orbitSpeed, 0, 1);

      if (numIn(r.relief, 0, 2) !== undefined) cam.relief = numIn(r.relief, 0, 2);
      if (numIn(r.dof, 0, 1) !== undefined) cam.dof = numIn(r.dof, 0, 1);
      if (numIn(r.focusZ, 0, 1) !== undefined) cam.focusZ = numIn(r.focusZ, 0, 1);
      if (numIn(r.hyperW, 0, 1) !== undefined) cam.hyperW = numIn(r.hyperW, 0, 1);
      if (typeof r.hyperPlane === 'string' && VALID_HPLANES.has(r.hyperPlane)) cam.hyperPlane = r.hyperPlane;
      if (typeof r.dimFlow === 'boolean') cam.dimFlow = r.dimFlow;

      if (Object.keys(tweenTarget).length > 0) {
        startCamTween(tweenTarget, 760);
      }
    }

    // 8. Lijnkarakter, WebGL2 Fluid Dynamics & PBR Metaal (preset eerst, daarna fijne parameters erbovenop)
    let resetHist = false;
    if (patch.stijl && typeof patch.stijl === 'object') {
      const s = patch.stijl;
      if (typeof s.lineStyle === 'string' && VALID_LINE_STYLES.has(s.lineStyle)) {
        applyLineStylePreset(s.lineStyle, { fromUser: true });
      }
      if (numIn(s.lineWidth, 0.15, 4.5) !== undefined) style.lineWidth = numIn(s.lineWidth, 0.15, 4.5);
      if (numIn(s.lineFlex, 0, 1) !== undefined) style.lineFlex = numIn(s.lineFlex, 0, 1);
      if (numIn(s.lineGrain, 0, 1) !== undefined) style.lineGrain = numIn(s.lineGrain, 0, 1);
      if (numIn(s.lineFlow, 0, 1) !== undefined) style.lineFlow = numIn(s.lineFlow, 0, 1);

      if (typeof s.fluidMode === 'string' && VALID_FLUID_MODES.has(s.fluidMode)) {
        applyFluidPreset(s.fluidMode, { fromUser: true });
        resetHist = true;
      }
      if (numIn(s.fluidStrength, 0, 1) !== undefined) style.fluidStrength = numIn(s.fluidStrength, 0, 1);
      if (numIn(s.fluidVorticity, 0, 50) !== undefined) style.fluidVorticity = numIn(s.fluidVorticity, 0, 50);
      if (numIn(s.fluidDissipation, 0.9, 0.996) !== undefined) style.fluidDissipation = numIn(s.fluidDissipation, 0.9, 0.996);
      if (numIn(s.fluidBuoyancy, -1, 1) !== undefined) style.fluidBuoyancy = numIn(s.fluidBuoyancy, -1, 1);
      if (numIn(s.fluidRefract, 0, 1) !== undefined) style.fluidRefract = numIn(s.fluidRefract, 0, 1);
      if (numIn(s.metaFlow, 0, 1) !== undefined) style.metaFlow = numIn(s.metaFlow, 0, 1);

      if (typeof s.metalMode === 'string' && VALID_METAL_MODES.has(s.metalMode)) {
        applyMetalPreset(s.metalMode, true);
      }
      if (typeof s.metalTexture === 'string' && VALID_METAL_TEX.has(s.metalTexture)) {
        style.metalTexture = s.metalTexture;
        if (style.metalMode === 'uit' && (s.metalAmt ?? style.metalAmt) > 0.01) {
          style.metalMode = 'smederij';
          userMetalChoice = true;
        }
      }
      if (numIn(s.metalAmt, 0, 1) !== undefined) {
        style.metalAmt = numIn(s.metalAmt, 0, 1);
        if (style.metalAmt > 0.01 && style.metalMode === 'uit') {
          style.metalMode = 'smederij';
          userMetalChoice = true;
        }
      }
      if (numIn(s.metalRough, 0.06, 0.95) !== undefined) style.metalRough = numIn(s.metalRough, 0.06, 0.95);
      if (numIn(s.metalContrast, 0.2, 2.4) !== undefined) style.metalContrast = numIn(s.metalContrast, 0.2, 2.4);
      if (numIn(s.metalSpeed, 0, 2) !== undefined) style.metalSpeed = numIn(s.metalSpeed, 0, 2);
      if (numIn(s.metalSpan, 0, 1) !== undefined) style.metalSpan = numIn(s.metalSpan, 0, 1);
      if (numIn(s.metalGeomLink, 0, 1) !== undefined) style.metalGeomLink = numIn(s.metalGeomLink, 0, 1);
      if (numIn(s.metalScale, 0.4, 3) !== undefined) style.metalScale = numIn(s.metalScale, 0.4, 3);
      if (numIn(s.metalPhase, 0, 360) !== undefined) style.metalPhase = numIn(s.metalPhase, 0, 360);
    }

    // 9. Lichtsmidse FX
    if (patch.smidse && typeof patch.smidse === 'object') {
      const f = patch.smidse;
      if (numIn(f.nalicht, 0, 1) !== undefined) {
        fx.nalicht = numIn(f.nalicht, 0, 1);
        if (fx.nalicht <= 0.002) resetHist = true;
      }
      if (typeof f.fosforP7 === 'boolean') fx.fosforP7 = f.fosforP7;
      if (numIn(f.zwaarte, 0, 1) !== undefined) fx.zwaarte = numIn(f.zwaarte, 0, 1);
      if (numIn(f.dispersie, 0, 1) !== undefined) fx.dispersie = numIn(f.dispersie, 0, 1);
      if (numIn(f.iridescentie, 0, 1) !== undefined) fx.iridescentie = numIn(f.iridescentie, 0, 1);
      if (numIn(f.caustics, 0, 1) !== undefined) fx.caustics = numIn(f.caustics, 0, 1);
      if (numIn(f.klank, 0, 1) !== undefined) fx.klank = numIn(f.klank, 0, 1);
      if (intIn(f.toon, 1, 12) !== undefined) fx.toon = intIn(f.toon, 1, 12);
      if (numIn(f.inversie, 0, 1) !== undefined) fx.inversie = numIn(f.inversie, 0, 1);
      if (typeof f.caleidoscoop === 'number' && Number.isFinite(f.caleidoscoop)) {
        const kv = Math.round(f.caleidoscoop);
        fx.caleidoscoop = kv < 2 ? 0 : clamp(kv, 2, 24);
      }
      if (numIn(f.torsie, 0, 720) !== undefined) fx.torsie = Math.round(numIn(f.torsie, 0, 720));
      if (numIn(f.vortex, 0, 1) !== undefined) fx.vortex = numIn(f.vortex, 0, 1);
      if (intIn(f.echos, 0, 6) !== undefined) fx.echos = intIn(f.echos, 0, 6);
      if (numIn(f.echoSchaal, 0.4, 0.9) !== undefined) fx.echoSchaal = numIn(f.echoSchaal, 0.4, 0.9);
      if (numIn(f.gloed, 0, 1.5) !== undefined) fx.gloed = numIn(f.gloed, 0, 1.5);
      if (numIn(f.sterrenbloem, 0, 1) !== undefined) {
        fx.sterrenbloem = numIn(f.sterrenbloem, 0, 1);
        userFlora = fx.sterrenbloem;
      }
      if (numIn(f.dhyanaAmt, 0, 1) !== undefined) {
        fx.dhyanaAmt = numIn(f.dhyanaAmt, 0, 1);
        userDhyana = fx.dhyanaAmt;
      }
      if (numIn(f.bhairaviAmt, 0, 1) !== undefined) {
        fx.bhairaviAmt = numIn(f.bhairaviAmt, 0, 1);
        userBhairavi = fx.bhairaviAmt;
      }
      if (typeof f.kwaliteit === 'string' && VALID_QUALITY.has(f.kwaliteit)) {
        fx.kwaliteit = f.kwaliteit;
        renderer?.setQuality(fx.kwaliteit);
      }
    }

    // 10. Diepe shader- & kleuralchemie
    if (patch.diep && typeof patch.diep === 'object') {
      const d = patch.diep;
      if (numIn(d.exposureMul, 0.45, 1.85) !== undefined) deep.exposureMul = numIn(d.exposureMul, 0.45, 1.85);
      if (d.sharpMix === null) deep.sharpMix = null;
      else if (numIn(d.sharpMix, 0, 1) !== undefined) deep.sharpMix = numIn(d.sharpMix, 0, 1);
      if (d.neuralSeed === null) deep.neuralSeed = null;
      else if (numIn(d.neuralSeed, 0, 1) !== undefined) deep.neuralSeed = numIn(d.neuralSeed, 0, 1);
      if (d.eigenPalet === null) {
        deep.eigenPalet = null;
      } else if (d.eigenPalet && typeof d.eigenPalet === 'object') {
        deep.eigenPalet = { ...(deep.eigenPalet || {}), ...d.eigenPalet };
      }
    }

    // 11. Nada Shesha sound
    if (patch.klank && typeof patch.klank === 'object') applyKlank(patch.klank, { quiet: false });

    laatsteSefiraId = '';
    if (assetsChanged) syncHorizonAssets(actieveVersie);
    if (resetHist) renderer?.resetHistory();
    document.body.classList.toggle('light-paper', style.lineStyle === 'sumi-inkt');
    actiefPalet = pasPaletToe(resolvePalette(actieveVersie, elapsed));
    tagEl.textContent = bouwMetaTag(actieveVersie, elapsed);
    updateStudioUI();
    ensureLoopRunning();
    requestRender();

    const effectivePatch = behoudVorm
      ? { ...patch, versie: undefined, customA: undefined, customB: undefined }
      : patch;
    return summarizePatchChips(effectivePatch);
  }

  // Promptvenster DOM & interactie
  const promptInput = document.getElementById('prompt-input');
  const btnPromptRun = document.getElementById('btn-prompt-run');
  const btnPromptUndo = document.getElementById('btn-prompt-undo');
  const btnPromptNew = document.getElementById('btn-prompt-new');
  const chkPromptKeep = document.getElementById('chk-prompt-keep');
  const promptExamplesEl = document.getElementById('prompt-examples');
  const promptResultEl = document.getElementById('prompt-result');
  const promptSummaryEl = document.getElementById('prompt-summary');
  const promptSwatchesEl = document.getElementById('prompt-swatches');
  const promptChipsEl = document.getElementById('prompt-chips');
  const promptErrorEl = document.getElementById('prompt-error');
  const promptHistoryEl = document.getElementById('prompt-history');
  const promptHistoryWrap = document.getElementById('prompt-history-wrap');
  const promptConnPill = document.getElementById('prompt-conn-pill');
  const promptApiDet = document.getElementById('prompt-api-det');
  const selPromptModel = document.getElementById('sel-prompt-model');
  const inpPromptKey = document.getElementById('inp-prompt-key');
  const btnPromptKeyClear = document.getElementById('btn-prompt-key-clear');
  const promptBox = document.getElementById('prompt-box');

  const promptUndoStack = [];
  const promptHistory = [];
  let promptAbort = null;
  let serverKeyReady = false;
  let serverReachable = false;

  const getSavedKey = () => {
    try { return localStorage.getItem(PROMPT_KEY_STORAGE) || ''; } catch { return ''; }
  };
  const saveKey = val => {
    try {
      if (val) localStorage.setItem(PROMPT_KEY_STORAGE, val);
      else localStorage.removeItem(PROMPT_KEY_STORAGE);
    } catch {}
  };
  const getSavedModel = () => {
    try { return localStorage.getItem(PROMPT_MODEL_STORAGE) || CLAUDE_MODELS[0].id; } catch { return CLAUDE_MODELS[0].id; }
  };

  function updatePromptConnUI() {
    if (!promptConnPill) return;
    const hasLocalKey = Boolean((inpPromptKey?.value || '').trim());
    promptConnPill.classList.remove('ok', 'warn');
    if (hasLocalKey) {
      promptConnPill.textContent = 'Claude API · Own key';
      promptConnPill.classList.add('ok');
    } else if (serverKeyReady) {
      promptConnPill.textContent = 'Claude API · Server active';
      promptConnPill.classList.add('ok');
    } else {
      promptConnPill.textContent = serverReachable ? 'Claude API key needed' : 'Local · Own API key needed';
      promptConnPill.classList.add('warn');
    }
  }

  function updatePromptUndoUI() {
    if (!btnPromptUndo) return;
    btnPromptUndo.disabled = promptUndoStack.length === 0;
    btnPromptUndo.textContent = promptUndoStack.length > 0
      ? `↺ Undo (${promptUndoStack.length})`
      : '↺ Undo';
  }

  function renderPromptHistory() {
    if (!promptHistoryEl || !promptHistoryWrap) return;
    promptHistoryWrap.hidden = promptHistory.length === 0;
    promptHistoryEl.innerHTML = '';
    for (let i = promptHistory.length - 1; i >= 0; i--) {
      const item = promptHistory[i];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pr-hist-item';
      b.title = 'Click to fill in this prompt again';
      b.innerHTML = `<strong>${item.prompt.replace(/</g, '&lt;')}</strong><span>${item.samenvatting.replace(/</g, '&lt;')}</span>`;
      b.onclick = () => {
        if (promptInput) {
          promptInput.value = item.prompt;
          promptInput.focus();
        }
      };
      promptHistoryEl.appendChild(b);
    }
  }

  function showPromptResult(samenvatting, chips, eigenPalet) {
    if (!promptResultEl) return;
    promptResultEl.hidden = false;
    if (promptErrorEl) promptErrorEl.hidden = true;
    if (promptSummaryEl) promptSummaryEl.textContent = samenvatting || 'Settings were updated at a deep level.';

    if (promptSwatchesEl) {
      promptSwatchesEl.innerHTML = '';
      if (eigenPalet && typeof eigenPalet === 'object') {
        const keys = ['achtergrond', 'hoofdA', 'hoofdB', 'kern', 'periferie', 'kruispunt'];
        const hexes = keys
          .map(k => eigenPalet[k])
          .filter(h => parseHexRgb(h) !== null)
          .map(h => '#' + h.trim().replace(/^#/, ''));
        if (hexes.length) {
          promptSwatchesEl.hidden = false;
          for (const hex of hexes) {
            const dot = document.createElement('i');
            dot.style.background = hex;
            dot.title = hex;
            promptSwatchesEl.appendChild(dot);
          }
        } else {
          promptSwatchesEl.hidden = true;
        }
      } else {
        promptSwatchesEl.hidden = true;
      }
    }

    if (promptChipsEl) {
      promptChipsEl.innerHTML = '';
      for (const ch of chips.slice(0, 14)) {
        const el = document.createElement('span');
        el.className = 'pr-diff-chip';
        el.innerHTML = `<em>${ch.cat}</em> ${String(ch.txt).replace(/</g, '&lt;')}`;
        promptChipsEl.appendChild(el);
      }
    }
  }

  function showPromptError(msg) {
    if (!promptErrorEl) return;
    promptErrorEl.hidden = false;
    promptErrorEl.textContent = msg;
  }

  function setPromptBusy(busy) {
    if (promptBox) promptBox.classList.toggle('busy', busy);
    if (btnPromptRun) {
      btnPromptRun.textContent = busy ? 'Cancel' : '✦ Apply';
      btnPromptRun.classList.toggle('busy', busy);
    }
  }

  async function runClaudePrompt(overrideText = null) {
    if (promptAbort) {
      promptAbort.abort();
      promptAbort = null;
      setPromptBusy(false);
      return;
    }

    const text = (overrideText !== null ? overrideText : (promptInput?.value || '')).trim();
    if (!text) {
      promptInput?.focus();
      return;
    }
    if (overrideText !== null && promptInput) promptInput.value = text;

    if (promptErrorEl) promptErrorEl.hidden = true;
    const behoudVorm = Boolean(chkPromptKeep?.checked);
    const model = selPromptModel?.value || CLAUDE_MODELS[0].id;
    const apiKey = (inpPromptKey?.value || '').trim();

    promptAbort = new AbortController();
    setPromptBusy(true);
    saveStatus.textContent = 'Claude is translating your prompt into deep settings...';

    try {
      const res = await callClaudePrompt({
        prompt: text,
        currentState: getCompactDeepState(),
        history: promptHistory,
        model,
        apiKey,
        behoudVorm,
        signal: promptAbort.signal,
      });

      const snap = captureDeepSnapshot();
      promptUndoStack.push(snap);
      if (promptUndoStack.length > 20) promptUndoStack.shift();
      updatePromptUndoUI();

      const chips = applyDeepPatch(res.patch, { behoudVorm });
      const samenvatting = res.patch?.samenvatting || 'Deep settings applied.';
      showPromptResult(samenvatting, chips, res.patch?.diep?.eigenPalet || null);

      promptHistory.push({ prompt: text, samenvatting });
      if (promptHistory.length > 10) promptHistory.shift();
      renderPromptHistory();
      saveStatus.textContent = `Prompt applied (${chips.length} deep ${chips.length === 1 ? 'change' : 'changes'}).`;
    } catch (err) {
      if (err?.name === 'AbortError') {
        saveStatus.textContent = 'Prompt cancelled.';
      } else {
        showPromptError(err?.message || 'Could not process the prompt through the Claude API.');
        if (err?.code === 'NO_API_KEY' && promptApiDet) {
          promptApiDet.open = true;
          inpPromptKey?.focus();
        }
        saveStatus.textContent = 'Claude prompt failed.';
      }
    } finally {
      promptAbort = null;
      setPromptBusy(false);
    }
  }

  if (selPromptModel) {
    for (const m of CLAUDE_MODELS) {
      const o = document.createElement('option');
      o.value = m.id;
      o.textContent = m.label;
      selPromptModel.appendChild(o);
    }
    selPromptModel.value = getSavedModel();
    selPromptModel.onchange = () => {
      try { localStorage.setItem(PROMPT_MODEL_STORAGE, selPromptModel.value); } catch {}
    };
  }
  if (inpPromptKey) {
    inpPromptKey.value = getSavedKey();
    inpPromptKey.oninput = () => {
      saveKey(inpPromptKey.value.trim());
      updatePromptConnUI();
    };
  }
  if (btnPromptKeyClear) {
    btnPromptKeyClear.onclick = () => {
      if (inpPromptKey) inpPromptKey.value = '';
      saveKey('');
      updatePromptConnUI();
      saveStatus.textContent = 'Saved Claude API key cleared.';
    };
  }
  if (promptConnPill && promptApiDet) {
    promptConnPill.onclick = () => {
      promptApiDet.open = !promptApiDet.open;
      if (promptApiDet.open) inpPromptKey?.focus();
    };
  }
  if (promptExamplesEl) {
    for (const ex of PROMPT_VOORBEELDEN) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'sp-pill';
      chip.textContent = ex.label;
      chip.title = ex.tekst;
      chip.onclick = ev => {
        if (promptInput) promptInput.value = ex.tekst;
        if (!ev.shiftKey) runClaudePrompt(ex.tekst);
      };
      promptExamplesEl.appendChild(chip);
    }
  }
  if (btnPromptRun) btnPromptRun.onclick = () => runClaudePrompt();
  if (btnPromptUndo) {
    btnPromptUndo.onclick = () => {
      const prev = promptUndoStack.pop();
      if (!prev) return;
      restoreDeepSnapshot(prev);
      updatePromptUndoUI();
      saveStatus.textContent = 'Previous settings restored.';
    };
  }
  if (btnPromptNew) {
    btnPromptNew.onclick = () => {
      promptHistory.length = 0;
      renderPromptHistory();
      if (promptInput) { promptInput.value = ''; promptInput.focus(); }
      if (promptResultEl) promptResultEl.hidden = true;
      if (promptErrorEl) promptErrorEl.hidden = true;
      saveStatus.textContent = 'Prompt conversation cleared. Your current image stays as it is.';
    };
  }
  if (promptInput) {
    promptInput.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' && (!ev.shiftKey || ev.ctrlKey || ev.metaKey)) {
        ev.preventDefault();
        runClaudePrompt();
      }
    });
  }

  updatePromptUndoUI();
  updatePromptConnUI();
  checkServerApiStatus().then(st => {
    serverReachable = st.reachable;
    serverKeyReady = st.serverKeyConfigured;
    updatePromptConnUI();
    if (!serverKeyReady && !getSavedKey() && promptApiDet) {
      promptApiDet.open = true;
    }
  });

  // =========================================================================
  // 15. SAVED CREATIONS VAULT & PERMANENT EXACT-SETTINGS SHARE LINKS
  // =========================================================================
  const CREATION_DEFAULTS = {
    holo: HOLO_DEFAULTS,
    cam: CAM_DEFAULTS,
    math: MATH_DEFAULTS,
    mixer: MIXER_DEFAULTS,
    fx: FX_DEFAULTS,
    style: STYLE_DEFAULTS,
    deep: DEEP_DEFAULTS,
    autoWarp: { active: true, speed: 1.0, scope: 'all' },
    klank: { preset: 'uit', raga: 'auto', volume: 0.55, jawari: 0.58, reverb: 0.52, coupling: 0.65 },
  };

  const inpCreationName = document.getElementById('inp-creation-name');
  const btnCreationSave = document.getElementById('btn-creation-save');
  const btnCreationShareNow = document.getElementById('btn-creation-share-now');
  const crShareWrap = document.getElementById('cr-share-wrap');
  const inpShareUrl = document.getElementById('inp-share-url');
  const btnShareUrlCopy = document.getElementById('btn-share-url-copy');
  const creationsListEl = document.getElementById('creations-list');
  const crCountBadge = document.getElementById('cr-count-badge');
  const homeCreationsSec = document.getElementById('home-creations-sec');
  const homeCreationsCount = document.getElementById('home-creations-count');
  const homeCreationsRow = document.getElementById('home-creations-row');
  const creationsToastEl = document.getElementById('creations-toast');
  const creationsToastText = document.getElementById('creations-toast-text');
  const creationsToastSave = document.getElementById('creations-toast-save');
  const creationsToastClose = document.getElementById('creations-toast-close');

  let toastTimer = 0;
  let pendingSharedCreation = null;

  function showCreationToast(message, { showSaveAction = false, durationMs = 4200 } = {}) {
    if (!creationsToastEl || !creationsToastText) return;
    clearTimeout(toastTimer);
    creationsToastText.textContent = message;
    if (creationsToastSave) creationsToastSave.hidden = !showSaveAction;
    creationsToastEl.hidden = false;
    if (durationMs > 0) {
      toastTimer = setTimeout(() => {
        if (creationsToastEl) creationsToastEl.hidden = true;
      }, durationMs);
    }
  }

  function suggestCreationName() {
    const parts = [actieveVersie.naam.split(' · ')[0]];
    if (fx.sterrenbloem >= 0.2) parts.push('Starlight Flora');
    else if (style.lineStyle && style.lineStyle !== 'nalicht') {
      const lm = LINE_STYLE_META.find(x => x.id === style.lineStyle);
      if (lm) parts.push(lm.label || lm.naam || style.lineStyle);
    } else if (style.fluidMode && style.fluidMode !== 'uit') {
      const fm = FLUID_MODE_META.find(x => x.id === style.fluidMode);
      if (fm) parts.push(fm.label || fm.naam || style.fluidMode);
    }
    return parts.join(' · ').slice(0, 72);
  }

  function buildCreationSummary(snap) {
    const tags = [];
    const v = vindVersie(snap.versieId);
    if (v) tags.push(v.naam.split(' · ')[0]);
    if (snap.style?.lineStyle && snap.style.lineStyle !== 'nalicht') {
      const lm = LINE_STYLE_META.find(x => x.id === snap.style.lineStyle);
      if (lm) tags.push(lm.label || lm.naam || snap.style.lineStyle);
    }
    if (snap.style?.fluidMode && snap.style.fluidMode !== 'uit') {
      const fm = FLUID_MODE_META.find(x => x.id === snap.style.fluidMode);
      if (fm) tags.push(fm.label || fm.naam || snap.style.fluidMode);
    }
    if ((snap.fx?.sterrenbloem || 0) >= 0.1) tags.push(`Flora ${Math.round(snap.fx.sterrenbloem * 100)}%`);
    if (snap.klank?.preset && snap.klank.preset !== 'uit') tags.push('Sound');
    return tags.slice(0, 3).join(' · ') || 'Custom Studio Creation';
  }

  function syncUrlToShareCode(code) {
    if (!code || typeof history === 'undefined' || !history.replaceState) return;
    try {
      const url = buildShareUrl(code);
      history.replaceState(null, '', url);
    } catch {}
  }

  async function refreshCurrentShareUrl({ copy = false, updateAddressBar = false } = {}) {
    const snap = captureDeepSnapshot();
    const name = (inpCreationName?.value || '').trim() || suggestCreationName();
    const code = await encodeCreationCode(snap, name, CREATION_DEFAULTS);
    const url = buildShareUrl(code);
    if (inpShareUrl) inpShareUrl.value = url;
    if (crShareWrap) crShareWrap.hidden = false;
    if (updateAddressBar) syncUrlToShareCode(code);
    if (copy) {
      const ok = await copyTextToClipboard(url);
      showCreationToast(ok ? 'Permanent share link copied to clipboard.' : 'Share link ready to copy below.');
      if (saveStatus) saveStatus.textContent = ok ? 'Exact share link copied.' : 'Share link generated.';
    }
    return { code, url, name, snapshot: snap };
  }

  async function saveCurrentCreation({ nameOverride = '', copyLink = true, openTab = false } = {}) {
    const snap = captureDeepSnapshot();
    const chosenName = (nameOverride || inpCreationName?.value || '').trim() || suggestCreationName();
    // Render one fresh frame synchronously so WebGL2 drawing buffer is populated for the thumbnail capture
    try { tekenFrame(elapsed, 0.001); } catch {}
    const thumb = captureCreationThumb(canvas, floraStageCanvas);
    const code = await encodeCreationCode(snap, chosenName, CREATION_DEFAULTS);
    const url = buildShareUrl(code);

    const entry = {
      id: makeCreationId(),
      name: chosenName,
      createdAt: Date.now(),
      versieId: snap.versieId,
      summary: buildCreationSummary(snap),
      thumb,
      snapshot: snap,
      shareCode: code,
    };
    addSavedCreation(entry);
    pendingSharedCreation = null;
    if (inpCreationName) inpCreationName.value = chosenName;
    if (inpShareUrl) inpShareUrl.value = url;
    if (crShareWrap) crShareWrap.hidden = false;
    syncUrlToShareCode(code);
    renderSavedCreationsUI();

    if (openTab) {
      setStudioOpen(true);
      switchTab('creations');
    }
    let copied = false;
    if (copyLink) copied = await copyTextToClipboard(url);
    const msg = copied
      ? `Saved "${chosenName}" and copied its exact share link.`
      : `Saved "${chosenName}" to My Creations.`;
    showCreationToast(msg);
    if (saveStatus) saveStatus.textContent = msg;
    return { entry, url, copied };
  }

  function loadCreationEntry(entry, { fromHome = false } = {}) {
    if (!entry || !entry.snapshot) return;
    if (fromHome) setHomeMenuOpen(false);
    restoreDeepSnapshot(entry.snapshot, { immediateCam: false });
    if (inpCreationName) inpCreationName.value = entry.name || suggestCreationName();
    if (entry.shareCode) {
      const url = buildShareUrl(entry.shareCode);
      if (inpShareUrl) inpShareUrl.value = url;
      if (crShareWrap) crShareWrap.hidden = false;
      syncUrlToShareCode(entry.shareCode);
    }
    showCreationToast(`Loaded "${entry.name}".`);
    if (saveStatus) saveStatus.textContent = `Loaded creation: ${entry.name}`;
  }

  function formatSavedDate(ts) {
    try {
      return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  }

  function renderSavedCreationsUI() {
    const items = loadSavedCreations();
    if (crCountBadge) crCountBadge.textContent = String(items.length);
    document.querySelector('[data-tab="creations"]')?.classList.toggle('modified', items.length > 0);

    // 1. Studio panel "Saved" tab list
    if (creationsListEl) {
      creationsListEl.innerHTML = '';
      if (items.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'cr-empty';
        empty.textContent = 'No saved creations yet. Tune any form, click Save Creation above, and get a permanent share link for those exact settings.';
        creationsListEl.appendChild(empty);
      } else {
        for (const item of items) {
          const card = document.createElement('div');
          card.className = 'cr-card';

          const img = document.createElement('img');
          img.className = 'cr-thumb';
          img.alt = item.name;
          img.width = 92;
          img.height = 58;
          if (item.thumb) img.src = item.thumb;
          img.title = `Load "${item.name}"`;
          img.onclick = () => loadCreationEntry(item);

          const info = document.createElement('div');
          info.className = 'cr-info';

          const titleEl = document.createElement('div');
          titleEl.className = 'cr-title';
          titleEl.textContent = item.name;
          titleEl.title = item.name;

          const metaEl = document.createElement('div');
          metaEl.className = 'cr-meta';
          const dtStr = formatSavedDate(item.createdAt);
          metaEl.textContent = dtStr ? `${item.summary || ''} · ${dtStr}` : (item.summary || '');

          const btns = document.createElement('div');
          btns.className = 'cr-btns';

          const bLoad = document.createElement('button');
          bLoad.type = 'button';
          bLoad.className = 'cr-load';
          bLoad.textContent = 'Load';
          bLoad.onclick = () => loadCreationEntry(item);

          const bLink = document.createElement('button');
          bLink.type = 'button';
          bLink.textContent = 'Copy Link';
          bLink.onclick = async () => {
            const code = item.shareCode || await encodeCreationCode(item.snapshot, item.name, CREATION_DEFAULTS);
            if (!item.shareCode) updateSavedCreationShareCode(item.id, code);
            const url = buildShareUrl(code);
            if (inpShareUrl) inpShareUrl.value = url;
            if (crShareWrap) crShareWrap.hidden = false;
            const ok = await copyTextToClipboard(url);
            bLink.textContent = ok ? 'Copied!' : 'Ready';
            setTimeout(() => { bLink.textContent = 'Copy Link'; }, 1600);
            showCreationToast(ok ? `Copied share link for "${item.name}".` : 'Share link placed in box above.');
          };

          const bRen = document.createElement('button');
          bRen.type = 'button';
          bRen.textContent = 'Rename';
          bRen.onclick = async () => {
            const nextName = window.prompt('Rename this creation:', item.name);
            if (!nextName || !nextName.trim()) return;
            const clean = nextName.trim().slice(0, 72);
            renameSavedCreation(item.id, clean);
            const nextCode = await encodeCreationCode(item.snapshot, clean, CREATION_DEFAULTS);
            updateSavedCreationShareCode(item.id, nextCode);
            renderSavedCreationsUI();
            showCreationToast(`Renamed to "${clean}".`);
          };

          const bDel = document.createElement('button');
          bDel.type = 'button';
          bDel.className = 'cr-del';
          bDel.textContent = 'Delete';
          bDel.onclick = () => {
            deleteSavedCreation(item.id);
            renderSavedCreationsUI();
            showCreationToast(`Removed "${item.name}".`);
          };

          btns.append(bLoad, bLink, bRen, bDel);
          info.append(titleEl, metaEl, btns);
          card.append(img, info);
          creationsListEl.appendChild(card);
        }
      }
    }

    // 2. Main Menu quick Saved Creations shelf (hidden cleanly when empty)
    if (homeCreationsSec && homeCreationsRow) {
      homeCreationsSec.hidden = items.length === 0;
      if (homeCreationsCount) homeCreationsCount.textContent = `${items.length} saved`;
      homeCreationsRow.innerHTML = '';
      for (const item of items.slice(0, 12)) {
        const tile = document.createElement('div');
        tile.className = 'hm-cr-tile';

        const img = document.createElement('img');
        img.alt = item.name;
        img.width = 174;
        img.height = 92;
        if (item.thumb) img.src = item.thumb;
        img.onclick = () => loadCreationEntry(item, { fromHome: true });

        const nm = document.createElement('div');
        nm.className = 'hm-cr-name';
        nm.textContent = item.name;

        const sb = document.createElement('div');
        sb.className = 'hm-cr-sub';
        sb.textContent = item.summary || '';

        const acts = document.createElement('div');
        acts.className = 'hm-cr-actions';

        const bOpen = document.createElement('button');
        bOpen.type = 'button';
        bOpen.className = 'open-btn';
        bOpen.textContent = 'Open';
        bOpen.onclick = () => loadCreationEntry(item, { fromHome: true });

        const bCopy = document.createElement('button');
        bCopy.type = 'button';
        bCopy.textContent = 'Share Link';
        bCopy.onclick = async () => {
          const code = item.shareCode || await encodeCreationCode(item.snapshot, item.name, CREATION_DEFAULTS);
          const ok = await copyTextToClipboard(buildShareUrl(code));
          bCopy.textContent = ok ? 'Copied!' : 'Ready';
          setTimeout(() => { bCopy.textContent = 'Share Link'; }, 1600);
        };

        acts.append(bOpen, bCopy);
        tile.append(img, nm, sb, acts);
        homeCreationsRow.appendChild(tile);
      }
    }
  }

  onOpenCreationsTab = () => {
    if (inpCreationName && !inpCreationName.value.trim()) {
      inpCreationName.value = suggestCreationName();
    }
    renderSavedCreationsUI();
    refreshCurrentShareUrl({ copy: false, updateAddressBar: false });
  };

  if (btnSaveQuick) {
    btnSaveQuick.onclick = () => {
      if (inpCreationName) inpCreationName.value = suggestCreationName();
      setStudioOpen(true);
      switchTab('creations');
    };
  }
  if (btnCreationSave) {
    btnCreationSave.onclick = () => saveCurrentCreation({ copyLink: true, openTab: false });
  }
  if (btnCreationShareNow) {
    btnCreationShareNow.onclick = () => refreshCurrentShareUrl({ copy: true, updateAddressBar: true });
  }
  if (btnShareUrlCopy) {
    btnShareUrlCopy.onclick = async () => {
      if (!inpShareUrl || !inpShareUrl.value) {
        await refreshCurrentShareUrl({ copy: true, updateAddressBar: true });
        return;
      }
      const ok = await copyTextToClipboard(inpShareUrl.value);
      btnShareUrlCopy.textContent = ok ? 'Copied!' : 'Copy';
      setTimeout(() => { btnShareUrlCopy.textContent = 'Copy'; }, 1500);
      showCreationToast(ok ? 'Share link copied to clipboard.' : 'Select and copy the link.');
    };
  }
  if (inpShareUrl) {
    inpShareUrl.addEventListener('focus', () => inpShareUrl.select());
  }
  if (creationsToastClose) {
    creationsToastClose.onclick = () => { if (creationsToastEl) creationsToastEl.hidden = true; };
  }
  if (creationsToastSave) {
    creationsToastSave.onclick = () => {
      const sharedName = pendingSharedCreation?.name || suggestCreationName();
      saveCurrentCreation({ nameOverride: sharedName, copyLink: false, openTab: false });
    };
  }

  hydrateSharedCreationFromUrl = async () => {
    const code = params.get('c');
    if (!code) return false;
    const decoded = await decodeCreationCode(code, CREATION_DEFAULTS);
    if (!decoded || !decoded.snapshot) return false;
    restoreDeepSnapshot(decoded.snapshot, { immediateCam: true });
    pendingSharedCreation = decoded;
    const displayName = decoded.name || actieveVersie.naam;
    if (inpCreationName) inpCreationName.value = displayName;
    if (inpShareUrl) inpShareUrl.value = buildShareUrl(code);
    if (crShareWrap) crShareWrap.hidden = false;
    showCreationToast(`Opened shared creation: "${displayName}"`, { showSaveAction: true, durationMs: 9000 });
    return true;
  };

  creationsApi = {
    saveCurrent: saveCurrentCreation,
    getShareUrl: () => refreshCurrentShareUrl({ copy: false, updateAddressBar: false }),
    decodeAndLoad: async (code) => {
      const decoded = await decodeCreationCode(code, CREATION_DEFAULTS);
      if (!decoded || !decoded.snapshot) return null;
      restoreDeepSnapshot(decoded.snapshot, { immediateCam: true });
      return decoded;
    },
    listSaved: loadSavedCreations,
  };

  renderSavedCreationsUI();

  setStudioOpen(studioOpen);

  // Sla helper op voor externe aansturing (zoals geautomatiseerde test-harness)
  window.__yantraStudio = {
    creations: creationsApi,
    selectVersion: (id) => {
      const v = vindVersie(id);
      customA = null; customB = null; customNeural = null;
      configureerVersie(v, { reset: false, applyWorldDefaults: true });
      setHomeMenuOpen(false);
    },
    setStudioOpen,
    setHomeMenuOpen,
    setMainMenuMode,
    setBuildStep,
    openLingaArticle: (id, lang) => ensureLingaExhibition().then((ex) => ex.open(id, lang)),
    closeLingaArticle: () => lingaExhibition?.close(),
    getLingaArticleState: () => lingaExhibition?.getState?.() || null,
    getGpuInfo: () => renderer?.getGpuInfo?.() || null,
    music: {
      startSystemAudio: () => startMusicSync('system'),
      startMicAudio: () => startMusicSync('mic'),
      startDemoPulse: (bpm = 124) => ensureMusicReactor().then((m) => { const r = m.startDemoPulse(bpm); syncMusicAndAutoUI(); ensureLoopRunning(); return r; }),
      stop: () => stopMusicSync(),
      getState: () => musicReactor ? musicReactor.getState() : { active: false },
      getFrame: () => musicReactor ? musicReactor.getFrame() : null,
    },
    auto: {
      start: (pace) => setAutoAlchemyActive(true).then((s) => { if (pace && autoDirector) autoDirector.setPace(pace); syncMusicAndAutoUI(); return autoDirector.getState(); }),
      stop: () => setAutoAlchemyActive(false),
      setPace: (pace) => ensureAutoDirector().then((ad) => { const s = ad.setPace(pace); syncMusicAndAutoUI(); return s; }),
      next: () => ensureAutoDirector().then((ad) => { const s = ad.triggerNextCombination(autoDirectorCallbacks); syncMusicAndAutoUI(); return s; }),
      getState: () => autoDirector ? autoDirector.getState() : { active: false },
    },
    neural: {
      getState: () => neuralBrain ? neuralBrain.getOutput() : null,
      nextBgPair: () => ensureNeuralBrain().then((nb) => { nb.pickNeuralBgPair(true); return nb.getOutput(); }),
      composeSutra: () => ensureNeuralBrain().then((nb) => { nb.composePaniniSutra(); return nb.getOutput(); }),
      recordFeedback: (r = 0.5, tag = 'api') => ensureNeuralBrain().then((nb) => nb.recordFeedback(r, tag)),
      setLineColorAlgo: (id) => setLineColorAlgorithm(id),
      setLineColorQuant: (mode) => setLineColorQuant(mode),
      setTypeSteer: (v) => ensureNeuralBrain().then((nb) => { nb.setTypeSteer(v); return nb.getOutput(); }),
    },
    sandhi: {
      getState: () => sandhiField.getState(),
      triggerParaReturn: () => { sandhiField.triggerParaReturn(); requestRender(); return sandhiField.getState(); },
      triggerImpulse: (x = 0.5, y = 0.5, amp = 1.0) => { sandhiField.triggerImpulse(x, y, amp); requestRender(); return sandhiField.getState(); },
      setZenMode: (on) => setZenMode(on),
      isZenMode: () => zenMode,
    },
    applyDeepPatch: (patch, opts) => {
      promptUndoStack.push(captureDeepSnapshot());
      updatePromptUndoUI();
      return applyDeepPatch(patch, opts);
    },
    undoPrompt: () => {
      const prev = promptUndoStack.pop();
      if (prev) { restoreDeepSnapshot(prev); updatePromptUndoUI(); }
      return Boolean(prev);
    },
    getDeepState: getCompactDeepState,
    getNada: () => {
      if (!nada) return null;
      const tel = nada.getTelemetry();
      return { ...nada.getState(), active: tel.active, resolvedRaga: tel.raga, ragaName: tel.ragaName, pending: nadaPending };
    },
    setNadaPreset: (id) => applyNadaPreset(id),
    setFlora: (amount) => {
      fx.sterrenbloem = clamp(Number(amount) || 0, 0, 1);
      userFlora = fx.sterrenbloem;
      if (fx.sterrenbloem > 0.001) laadFloraGarden();
      updateFxUI();
      tekenFrame(elapsed, 0.016);
    },
    transformFlowers: (nx = 0.5, ny = 0.84) => {
      if (!livingGarden) {
        ensureLivingGarden().then((g) => {
          const res = g.transformBouquet(nx, ny, { force: true });
          if (res.changed) showBouquetWhisper(res);
          tekenFrame(elapsed, 0.016);
        });
        return { changed: false, loading: true };
      }
      const res = livingGarden.transformBouquet(nx, ny, { force: true });
      if (res.changed) showBouquetWhisper(res);
      tekenFrame(elapsed, 0.016);
      return res;
    },
    setTime: (sec) => {
      elapsed = sec;
      tekenFrame(elapsed, 0.016);
    },
    setCamera: (c) => {
      camTween = null;
      Object.assign(cam, c);
      updateSpaceUI();
      tekenFrame(elapsed, 0.016);
    },
    setMath: (m) => {
      Object.assign(math, m);
      updateMathUI();
      tekenFrame(elapsed, 0.016);
    },
    setMixer: (mx) => {
      Object.assign(mixer, mx);
      actiefPalet = pasPaletToe(resolvePalette(actieveVersie, elapsed));
      updateStudioUI();
      tekenFrame(elapsed, 0.016);
    },
    setFx: (f) => {
      Object.assign(fx, f);
      // Linga presences set from outside count as the user's own choice, like the sliders
      if (f && typeof f.dhyanaAmt === 'number') userDhyana = fx.dhyanaAmt = clamp(f.dhyanaAmt, 0, 1);
      if (f && typeof f.bhairaviAmt === 'number') userBhairavi = fx.bhairaviAmt = clamp(f.bhairaviAmt, 0, 1);
      updateFxUI();
      tekenFrame(elapsed, 0.016);
    },
    setStyle: (s) => {
      if (s.lineStyle !== undefined) applyLineStylePreset(s.lineStyle, { fromUser: true });
      if (s.fluidMode !== undefined) applyFluidPreset(s.fluidMode, { fromUser: true });
      if (s.metalMode !== undefined) applyMetalPreset(s.metalMode, true);
      Object.assign(style, s);
      if (s.lineColorAlgo !== undefined && style.lineColorAlgo !== 'uit') ensureNeuralBrain().catch(() => {});
      syncHomeLineAlgoUI();
      updateBuildRecipeSummary();
      document.body.classList.toggle('light-paper', style.lineStyle === 'sumi-inkt');
      updateFxUI();
      tekenFrame(elapsed, 0.016);
    },
    setHolo: (h) => {
      Object.assign(holo, h);
      updateStudioUI();
      tekenFrame(elapsed, 0.016);
    },
    sampleFrame: () => {
      tekenFrame(elapsed, 0.016);
      const tmp = document.createElement('canvas');
      tmp.width = 64; tmp.height = 40;
      const ctx = tmp.getContext('2d');
      ctx.drawImage(canvas, 0, 0, 64, 40);
      const d = ctx.getImageData(0, 0, 64, 40).data;
      let sum = 0;
      const arr = [];
      for (let i = 0; i < d.length; i += 4) {
        sum += d[i] + d[i + 1] + d[i + 2];
        arr.push(d[i], d[i + 1], d[i + 2]);
      }
      return { lum: sum / (64 * 40 * 3), arr };
    },
    getState: () => {
      const vA = wasm ? wasm.view(SLOT_A) : { segCount: 0, cirCount: 0 };
      const vB = wasm ? wasm.view(SLOT_B) : { segCount: 0, cirCount: 0 };
      const vT = wasm ? wasm.view(SLOT_TREE) : { segCount: 0, cirCount: 0 };
      const vP = wasm ? wasm.view(SLOT_PERIF) : { segCount: 0, cirCount: 0 };
      return {
        versie: actieveVersie.id,
        mode: metrics.mode,
        wasmLoaded: Boolean(wasm),
        eff: resolveEffectiveLayers(actieveVersie),
        cam: { ...cam },
        math: { ...math },
        mixer: { ...mixer },
        fx: { ...fx },
        glError: renderer?.gl?.getError?.() ?? 0,
        segCounts: { A: vA.segCount, B: vB.segCount, Tree: vT.segCount, Perif: vP.segCount },
        cirCounts: { A: vA.cirCount, B: vB.cirCount, Tree: vT.cirCount, Perif: vP.cirCount },
      };
    },
  };
}

function updateMathUI() {
  slSymN.value = String(math.symOverride);
  valSymN.textContent = math.symOverride >= 3 ? `${math.symOverride}-fold` : 'World';
  slPhi.value = String(math.phi);
  const phiTag = Math.abs(math.phi - 1.618) < 0.01 ? ' (φ)'
               : Math.abs(math.phi - 1.414) < 0.01 ? ' (√2)'
               : Math.abs(math.phi - 1.732) < 0.01 ? ' (√3)'
               : Math.abs(math.phi - 2.718) < 0.015 ? ' (e)' : '';
  valPhi.textContent = math.phi.toFixed(3) + phiTag;
  slCurv.value = String(math.curvature);
  valCurv.textContent = math.curvature < -0.04 ? `${math.curvature.toFixed(2)} · Hyperbolic H³`
                      : math.curvature > 0.04 ? `+${math.curvature.toFixed(2)} · Spherical S³`
                      : '0.00 · Euclidean';
  slHp.value = String(math.harmonicP); valHp.textContent = String(math.harmonicP);
  slHq.value = String(math.harmonicQ); valHq.textContent = String(math.harmonicQ);
  slRec.value = String(math.recursion);
  valRec.textContent = math.recursion <= 1 ? '1 (Base)' : `${math.recursion} (${math.recursion - 1} nested)`;
  syncNadaContext();
}

function updateSpaceUI() {
  slOrbit.value = String(cam.orbitSpeed); valOrbit.textContent = Math.round(cam.orbitSpeed * 100) + '%';
  slZoom.value = String(cam.zoom); valZoom.textContent = cam.zoom.toFixed(2) + '×';
  slPersp.value = String(cam.persp); valPersp.textContent = Math.round(cam.persp * 100) + '%';
  slRelief.value = String(cam.relief); valRelief.textContent = Math.round(cam.relief * 100) + '%';
  slDof.value = String(cam.dof); valDof.textContent = Math.round(cam.dof * 100) + '%';
  slHyperW.value = String(cam.hyperW); valHyperW.textContent = Math.round(cam.hyperW * 100) + '%';
  selHplane.value = cam.hyperPlane;
  chkDimFlow.checked = cam.dimFlow;
  if (btnHudOrbit) btnHudOrbit.classList.toggle('active', cam.orbitSpeed > 0.05);
  syncNadaContext();
}

// Coalesce slider/label sync during 120 Hz pointermove/wheel: at most ~15 DOM syncs per second,
// with a guaranteed trailing update so the final value always lands in the UI.
const SPACE_UI_INTERVAL_MS = 66;
let spaceUITimer = 0;
let lastSpaceUIAt = 0;
function flushSpaceUI() {
  spaceUITimer = 0;
  lastSpaceUIAt = performance.now();
  updateSpaceUI();
}
function scheduleSpaceUI() {
  if (spaceUITimer) return;
  const wait = Math.max(0, SPACE_UI_INTERVAL_MS - (performance.now() - lastSpaceUIAt));
  spaceUITimer = setTimeout(flushSpaceUI, wait);
}

function updateFxUI() {
  slFxNalicht.value = String(fx.nalicht); valFxNalicht.textContent = Math.round(fx.nalicht * 100) + '%';
  chkFxP7.checked = fx.fosforP7;
  slFxZwaarte.value = String(fx.zwaarte); valFxZwaarte.textContent = Math.round(fx.zwaarte * 100) + '%';
  slFxDisp.value = String(fx.dispersie); valFxDisp.textContent = Math.round(fx.dispersie * 100) + '%';
  slFxIrid.value = String(fx.iridescentie); valFxIrid.textContent = Math.round(fx.iridescentie * 100) + '%';
  slFxCaust.value = String(fx.caustics); valFxCaust.textContent = Math.round(fx.caustics * 100) + '%';
  slFxKlank.value = String(fx.klank); valFxKlank.textContent = Math.round(fx.klank * 100) + '%';
  slFxToon.value = String(fx.toon); valFxToon.textContent = String(fx.toon);
  slFxInv.value = String(fx.inversie); valFxInv.textContent = Math.round(fx.inversie * 100) + '%';
  slFxKal.value = String(fx.caleidoscoop); valFxKal.textContent = fx.caleidoscoop >= 2 ? `${fx.caleidoscoop}×` : 'Off';
  slFxTorsie.value = String(fx.torsie); valFxTorsie.textContent = `${fx.torsie}°`;
  slFxVortex.value = String(fx.vortex); valFxVortex.textContent = Math.round(fx.vortex * 100) + '%';
  slFxGloed.value = String(fx.gloed); valFxGloed.textContent = Math.round(fx.gloed * 100) + '%';
  selQuality.value = fx.kwaliteit;

  // Sparkling Flowers & Linga pronunciations: Forge sliders and Main Menu cards
  const flora = fx.sterrenbloem || 0;
  if (slFxFlora) { slFxFlora.value = String(flora); valFxFlora.textContent = Math.round(flora * 100) + '%'; }
  if (btnHomeFlora) {
    const floraOn = flora >= 0.02;
    btnHomeFlora.setAttribute('aria-pressed', String(floraOn));
    btnHomeFlora.classList.toggle('active', floraOn);
  }
  const pantheonVal = fx.pantheon || 0;
  if (btnHomePantheon) {
    const pantheonOn = pantheonVal >= 0.02;
    btnHomePantheon.setAttribute('aria-pressed', String(pantheonOn));
    btnHomePantheon.classList.toggle('active', pantheonOn);
  }
  const hexAmt = fx.hexTunnelAmt || 0;
  const hexKind = Math.max(0, Math.min(5, Math.round(fx.hexTunnelKind || 0)));
  if (slFxHexTunnel) { slFxHexTunnel.value = String(hexAmt); valFxHexTunnel.textContent = Math.round(hexAmt * 100) + '%'; }
  if (selFxHexTunnelKind) selFxHexTunnelKind.value = String(hexKind);
  if (btnHomeHexTunnel) {
    const hexOn = hexAmt >= 0.02;
    btnHomeHexTunnel.setAttribute('aria-pressed', String(hexOn));
    btnHomeHexTunnel.classList.toggle('active', hexOn);
    const sub = btnHomeHexTunnel.querySelector('.vp-sub');
    if (sub) sub.textContent = hexOn ? `${['Hex Prism', 'Spiral Shards', 'Op-Art Quad', 'Dot Cathedral', 'Tri-Fold', 'Iso Diamond'][hexKind]} (${Math.round(hexAmt * 100)}%)` : 'Off · 6 Hexeosis modes';
  }
  if (pantheonLiveBarEl) {
    const effNow = resolveEffectiveLayers(actieveVersie);
    const showPantheonBar = isPantheonHorizon(effNow.horizon) || pantheonVal >= 0.02;
    pantheonLiveBarEl.hidden = !showPantheonBar;
    if (showPantheonBar && livingPantheon) {
      const info = livingPantheon.getActiveSummary();
      if (pantheonLiveCountEl) pantheonLiveCountEl.textContent = `${info.loaded}/${info.total} artworks`;
      if (pantheonLiveNamesEl && info.label) pantheonLiveNamesEl.textContent = info.label;
    }
  }
  const dhyana = fx.dhyanaAmt || 0;
  if (slFxDhyana) { slFxDhyana.value = String(dhyana); valFxDhyana.textContent = Math.round(dhyana * 100) + '%'; }
  if (btnHomeDhyana) {
    const on = dhyana >= 0.02;
    btnHomeDhyana.setAttribute('aria-pressed', String(on));
    btnHomeDhyana.classList.toggle('active', on);
    const sub = btnHomeDhyana.querySelector('.vp-sub');
    if (sub) sub.textContent = !on ? 'Off · Subtle · Full' : dhyana < 0.48 ? `Subtle (${Math.round(dhyana * 100)}%)` : dhyana < 0.80 ? `Balanced (${Math.round(dhyana * 100)}%)` : `Full (${Math.round(dhyana * 100)}%)`;
  }
  const bhairavi = fx.bhairaviAmt || 0;
  if (slFxBhairavi) { slFxBhairavi.value = String(bhairavi); valFxBhairavi.textContent = Math.round(bhairavi * 100) + '%'; }
  if (btnHomeBhairavi) {
    const on = bhairavi >= 0.02;
    btnHomeBhairavi.setAttribute('aria-pressed', String(on));
    btnHomeBhairavi.classList.toggle('active', on);
    const sub = btnHomeBhairavi.querySelector('.vp-sub');
    if (sub) sub.textContent = !on ? 'Off · Subtle · Full' : bhairavi < 0.48 ? `Subtle (${Math.round(bhairavi * 100)}%)` : bhairavi < 0.80 ? `Balanced (${Math.round(bhairavi * 100)}%)` : `Full (${Math.round(bhairavi * 100)}%)`;
  }
  const isLingaActive = actieveVersie.id === 'dhyanalinga' || actieveVersie.id === 'linga-bhairavi'
    || actieveVersie.id === 'dhyana-bhairavi-sangam' || dhyana > 0.15 || bhairavi > 0.15;
  if (lingaExhibition) {
    lingaExhibition.syncWorld(actieveVersie.id, dhyana, bhairavi);
  } else if (isLingaActive && (!homeMenuEl || homeMenuEl.classList.contains('hidden'))) {
    ensureLingaExhibition().then((ex) => ex.syncWorld(actieveVersie.id, dhyana, bhairavi));
  }
  syncStutiDisplay(nada ? nada.getTelemetry() : null);

  // Keep Main Menu sequential recipe summary always synchronized
  updateBuildRecipeSummary();
  // Line character, fluid & metal: Main Menu cards, drawer swatches and selects stay in sync
  setCardGroup(homeLineChips, 'data-line-style', style.lineStyle);
  setCardGroup(homeFluidChips, 'data-fluid-mode', style.fluidMode);
  syncSwatchStrip(spLineGrid, style.lineStyle);
  syncSwatchStrip(spFluidGrid, style.fluidMode);
  if (selLineStyle) selLineStyle.value = style.lineStyle;
  if (slLineWidth) { slLineWidth.value = String(style.lineWidth); valLineWidth.textContent = style.lineWidth.toFixed(2) + '×'; }
  if (slLineWidthQuick) { slLineWidthQuick.value = String(style.lineWidth); valLineWidthQuick.textContent = style.lineWidth.toFixed(2) + '×'; }
  if (slLineClarity) { slLineClarity.value = String(style.lineClarity); valLineClarity.textContent = style.lineClarity.toFixed(2) + '×'; }
  if (slLineClarityQuick) { slLineClarityQuick.value = String(style.lineClarity); valLineClarityQuick.textContent = style.lineClarity.toFixed(2) + '×'; }
  if (slLineFlex) { slLineFlex.value = String(style.lineFlex); valLineFlex.textContent = Math.round(style.lineFlex * 100) + '%'; }
  if (slLineGrain) { slLineGrain.value = String(style.lineGrain); valLineGrain.textContent = Math.round(style.lineGrain * 100) + '%'; }
  if (slLineFlow) { slLineFlow.value = String(style.lineFlow); valLineFlow.textContent = Math.round(style.lineFlow * 100) + '%'; }
  if (selFluidMode) selFluidMode.value = style.fluidMode;
  if (slFluidStr) { slFluidStr.value = String(style.fluidStrength); valFluidStr.textContent = Math.round(style.fluidStrength * 100) + '%'; }
  if (slFluidVort) { slFluidVort.value = String(style.fluidVorticity); valFluidVort.textContent = String(Math.round(style.fluidVorticity)); }
  if (slFluidDiss) { slFluidDiss.value = String(style.fluidDissipation); valFluidDiss.textContent = (style.fluidDissipation * 100).toFixed(1) + '%'; }
  if (slFluidBuoy) { slFluidBuoy.value = String(style.fluidBuoyancy); valFluidBuoy.textContent = (style.fluidBuoyancy >= 0 ? '+' : '') + style.fluidBuoyancy.toFixed(2); }
  if (slFluidRefr) { slFluidRefr.value = String(style.fluidRefract); valFluidRefr.textContent = Math.round(style.fluidRefract * 100) + '%'; }

  setCardGroup(homeMetalChips, 'data-metal-mode', style.metalMode);
  syncSwatchStrip(spMetalGrid, style.metalMode);
  syncSwatchStrip(spMtexGrid, style.metalTexture);
  if (selMetalMode) selMetalMode.value = style.metalMode;
  if (selMetalTex) selMetalTex.value = style.metalTexture;
  if (slMetalAmt) { slMetalAmt.value = String(style.metalAmt); valMetalAmt.textContent = Math.round(style.metalAmt * 100) + '%'; }
  if (slMetalRough) { slMetalRough.value = String(style.metalRough); valMetalRough.textContent = Math.round(style.metalRough * 100) + '%'; }
  if (slMetalContrast) { slMetalContrast.value = String(style.metalContrast); valMetalContrast.textContent = style.metalContrast.toFixed(2) + '×'; }
  if (slMetalGeom) { slMetalGeom.value = String(style.metalGeomLink); valMetalGeom.textContent = Math.round(style.metalGeomLink * 100) + '%'; }
  if (slMetalSpeed) { slMetalSpeed.value = String(style.metalSpeed); valMetalSpeed.textContent = style.metalSpeed.toFixed(2) + '×'; }

  const fxActive = fx.nalicht > 0 || fx.zwaarte > 0 || fx.dispersie > 0 || fx.iridescentie > 0 ||
                   fx.caustics > 0 || fx.klank > 0 || fx.inversie > 0 || fx.caleidoscoop >= 2 ||
                   fx.torsie > 0 || fx.vortex > 0 || fx.echos > 0 || flora > 0.01 ||
                   dhyana > 0.01 || bhairavi > 0.01 ||
                   style.lineStyle !== 'nalicht' || style.fluidMode !== 'uit' ||
                   (style.metalMode !== 'uit' && style.metalAmt > 0.01);
  document.querySelector('[data-tab="smidse"]')?.classList.toggle('modified', fxActive);
  syncNadaContext();
}

function updateStudioUI() {
  const eff = resolveEffectiveLayers(actieveVersie);
  const catObj = CATEGORIEEN.find(c => c.id === actieveVersie.cat) || CATEGORIEEN[0];
  spCatKicker.textContent = `${catObj.naam.toUpperCase()} · ${VERSIES.length} WORLDS`;
  spWorldTitle.textContent = actieveVersie.naam;
  if (viewerTitle) viewerTitle.textContent = actieveVersie.naam;
  const kernTxt = eff.kern === 'uit' ? 'No core' : eff.kern === 'bindu' ? 'Bindu' : vindSefira(eff.kern).naam;
  const perifTxt = PERIF_LABELS[eff.periferie] || eff.periferie;
  const horTxt = HORIZON_LABELS[eff.horizon] || eff.horizon;
  spWorldSummary.textContent = `${kernTxt} · ${perifTxt} · ${horTxt}`;

  catBtns.forEach(b => b.classList.toggle('active', b.dataset.cat === actieveCat));
  if (renderedCat !== actieveCat) {
    renderVersionGrid(actieveCat);
  } else {
    versionBtns.forEach(b => b.classList.toggle('active', b.dataset.id === actieveVersie.id && !customA));
  }
  if (chkLockLayers) chkLockLayers.checked = lockLayers;
  if (typeof syncAbexUI === 'function') syncAbexUI();
  if (typeof syncTrioUI === 'function') syncTrioUI();

  selSefira.value = holo.kern;
  chkBliksem.checked = holo.bliksem;
  chkLogo.checked = holo.toonLogo;
  selPerif.value = holo.periferie;
  selHorizon.value = holo.horizon;
  syncSwatchStrip(perifVisualGrid, holo.periferie);
  syncSwatchStrip(horizonVisualGrid, holo.horizon);
  syncHomePaletteUI();
  syncHomeLineAlgoUI();

  const wS = holo.wSefirot !== null ? holo.wSefirot : (eff.rec.wKern ?? 0.95);
  const wY = holo.wYantra !== null ? holo.wYantra : (eff.rec.wHoofd ?? 1.0);
  const wP = holo.wPerif !== null ? holo.wPerif : (eff.rec.wPerif ?? 0.85);
  const wH = holo.wHorizon !== null ? holo.wHorizon : (eff.rec.wHorizon ?? 0.72);
  slSefirot.value = String(wS); valSefirot.textContent = Math.round(wS * 100) + '%';
  slYantra.value = String(wY); valYantra.textContent = Math.round(wY * 100) + '%';
  slPerif.value = String(wP); valPerif.textContent = Math.round(wP * 100) + '%';
  slHorizon.value = String(wH); valHorizon.textContent = Math.round(wH * 100) + '%';

  const nVal = customNeural !== null ? customNeural : actieveVersie.neuralAmt;
  slNeural.value = String(nVal); valNeural.textContent = Math.round(nVal * 100) + '%';
  slTempo.value = String(holo.tempo); valTempo.textContent = holo.tempo.toFixed(2) + '×';
  if (slLayerSpread) {
    const sp = clamp(holo.layerSpread || 0, 0, 1);
    slLayerSpread.value = String(sp);
    if (valLayerSpread) {
      const pct = Math.round(sp * 100);
      valLayerSpread.textContent = pct === 0 ? '0% (Unified)' : pct >= 85 ? `${pct}% (Panoramic)` : `${pct}% (Spread)`;
    }
  }
  if (chkAutoBalance) chkAutoBalance.checked = holo.autoBalance !== false;

  // Mute/Solo/Override markers
  document.getElementById('card-kern')?.classList.toggle('overridden', holo.kern !== 'preset');
  document.getElementById('card-perif')?.classList.toggle('overridden', holo.periferie !== 'preset');
  document.getElementById('card-horizon')?.classList.toggle('overridden', holo.horizon !== 'preset');
  ['kern', 'hoofd', 'perif', 'horizon'].forEach(k => {
    document.getElementById(`btn-mute-${k}`)?.classList.toggle('muted', layerMute[k]);
    document.getElementById(`btn-solo-${k}`)?.classList.toggle('on', layerSolo === k);
  });

  const layersMod = holo.kern !== 'preset' || holo.periferie !== 'preset' || holo.horizon !== 'preset';
  document.querySelector('[data-tab="lagen"]')?.classList.toggle('modified', layersMod);

  selMixForm.value = mixer.secondForm;
  selMixMode.value = mixer.mixMode;
  slMixW.value = String(mixer.mixWeight); valMixW.textContent = Math.round(mixer.mixWeight * 100) + '%';
  selMixPalet.value = mixer.paletteSource;
  selMixMotion.value = mixer.motionLaw;
  selMixField.value = mixer.fieldSource;
  const mathMod = math.symOverride >= 3 || Math.abs(math.curvature) > 0.02 || Math.abs(math.phi - MATH_DEFAULTS.phi) > 0.01 || mixer.secondForm !== 'geen';
  document.querySelector('[data-tab="wiskunde"]')?.classList.toggle('modified', mathMod);

  if (!customA) {
    selA.value = String(actieveVersie.id === 'kosmos24' ? kiesKosmosPaar(kosmosIdx).a : (actieveVersie.yantraA || 1));
    selB.value = String(actieveVersie.id === 'kosmos24' ? kiesKosmosPaar(kosmosIdx).b : (actieveVersie.yantraB || 12));
  }

  const deepMod = Boolean(deep.eigenPalet) || Math.abs((deep.exposureMul ?? 1) - 1) > 0.02 || deep.sharpMix !== null || deep.neuralSeed !== null;
  document.querySelector('[data-tab="prompt"]')?.classList.toggle('modified', deepMod);

  updateMathUI();
  updateSpaceUI();
  updateFxUI();
  // The raga may follow the new world: refresh the Nada status line and sound cards
  updateNadaUI();
}

// =========================================================================
// RAF LOOP & DIRECTE INVALIDATIE (ook in pauze of ?t=!)
// =========================================================================
let renderPending = false;
function requestRender() {
  if (!renderer && !engineBooted) return;
  if (singleFrameMode || !loopRunning) {
    if (!renderPending) {
      renderPending = true;
      requestAnimationFrame(() => {
        renderPending = false;
        stepCamTween(performance.now());
        tekenFrame(elapsed, 0.016);
        // A camera tween started while the loop is stopped must still run to its end.
        if (camTween) requestRender();
      });
    }
  }
}

function ensureLoopRunning() {
  // A click can configure the world while its programs are still linking. Do not
  // advance the simulation or signal opening_beeld before the viewer is ready.
  if ((!renderer && !engineBooted) || singleFrameMode || loopRunning) return;
  loopRunning = true;
  lastNow = 0;
  raf = requestAnimationFrame(loop);
}

// Background tab: stop the RAF chain completely (zero CPU/GPU) and resume with a clean clock.
// loopRunning stays true while suspended, so requestRender() does not queue stray frames.
let suspendedByHidden = false;
function suspendForHidden() {
  if (!loopRunning || suspendedByHidden) return;
  suspendedByHidden = true;
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
}
function resumeFromHidden() {
  if (!suspendedByHidden) return;
  suspendedByHidden = false;
  if (!loopRunning) return;
  lastNow = 0; // first frame after resume gets dt = 0, so elapsed never jumps
  raf = requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspendForHidden();
  else resumeFromHidden();
});

function loop(now) {
  if (document.hidden || (homeMenuEl && !homeMenuEl.classList.contains('hidden')) || lingaExhibition?.isOpen()) {
    // Pause background WebGL2 while the fullscreen Main Menu, Exhibition reader, or another tab covers the canvas.
    suspendForHidden();
    return;
  }
  if (!lastNow) lastNow = now;
  const dt = Math.max(0, Math.min((now - lastNow) * 0.001, 0.25));
  lastNow = now;
  lastDt = dt;

  stepCamTween(now);

  if (!paused) {
    elapsed += dt * ambientBridge.tempoFactor();
  }

  tekenFrame(elapsed, dt);

  if (!beeldSent) {
    beeldSent = true;
    window.__TAURI_INTERNALS__.invoke('opening_beeld').catch(() => {});
  }

  if (!holdLoop && !doneSent && elapsed >= actieveVersie.duur) {
    doneSent = true;
    metrics.done = true;
    setPhase('done');
    loopRunning = false;
    window.__TAURI_INTERNALS__.invoke('opening_klaar').catch(() => {});
    return;
  }

  raf = requestAnimationFrame(loop);
}

async function start() {
  initStudioUI();
  setFormFamily('sacred');
  renderHomePaletteChips();
  renderHomeLineAlgoChips();
  setMainMenuMode('build');
  setBuildStep(1);
  shrineAuras = initShrineAuras(homeMenuEl);

  // Lazy-wire the Main Menu & Viewer Story buttons so linga-articles.js (1270 lines + Sanskrit fonts)
  // is ONLY downloaded & parsed when a user actually opens an article or enters a Linga sanctuary!
  const wireLazyStory = (id, articleId) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('click', (ev) => {
      if (lingaExhibition) return; // already wired by initLingaExhibition
      ev.stopPropagation();
      ensureLingaExhibition().then((ex) => ex.open(articleId));
    });
  };
  wireLazyStory('btn-story-dhyana', 'dhyanalinga');
  wireLazyStory('btn-story-bhairavi', 'linga-bhairavi');
  wireLazyStory('btn-linga-exhibit', 'dhyanalinga');

  // Visual previews: ONLY visible Main Menu cards paint in 4ms non-blocking idle slices;
  // Studio Drawer cards paint lazily only on first drawer open.
  paintHomePreviews();

  // Defer rich tooltips until after first paint on idle
  const loadTooltipsIdle = () => {
    import('./tooltips.js').then((m) => m.initRichTooltips()).catch(() => {});
  };
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(loadTooltipsIdle, { timeout: 1200 });
  } else {
    setTimeout(loadTooltipsIdle, 350);
  }

  const fixedT = params.has('t') ? parseFloat(params.get('t')) : NaN;
  const menuShowing = !!(homeMenuEl && !homeMenuEl.classList.contains('hidden'));

  // Start only after the menu has painted. Reuse this exact canvas and batch on entry.
  if (menuShowing && !Number.isFinite(fixedT) && !params.has('c') && !(reduced && !isStudio)) {
    const onMenu = () => !rendererPromise && !homeMenuEl.classList.contains('hidden');
    const warm = () => {
      if (!onMenu()) return;
      ensureWasm().catch(() => { wasmPromise = null; });
      Promise.all([loadNeuralRendererMod(), wakeGraphicsDriver()]).then(([mod, ready]) => {
        if (ready && onMenu()) mod.warmNeuralRenderer(canvas);
      }).catch(() => { neuralRendererModPromise = null; });
    };
    setTimeout(warm, 900);
    return;
  }

  await ensureEngineReady();
  if (params.has('c') && typeof hydrateSharedCreationFromUrl === 'function') {
    await hydrateSharedCreationFromUrl();
  }

  if (Number.isFinite(fixedT)) {
    try { await document.fonts.load('400 32px Bodoni'); } catch {}
    singleFrameMode = true;
    renderer?.setAdaptive(false);
    const eff = resolveEffectiveLayers(actieveVersie);
    const th = bepaalHorizonBestand(eff.horizon);
    await Promise.all([
      eff.horizon === 'schilderij' ? laadSchilderij() : Promise.resolve(),
      th ? laadThangka(th) : Promise.resolve(),
      (eff.horizon === 'sterrentuin' || fx.sterrenbloem > 0.001 || style.lineStyle === 'sterrentuin')
        ? laadFloraGarden() : Promise.resolve(),
    ]);
    elapsed = fixedT;
    tekenFrame(elapsed, 0.016);
    metrics.rendered = true;
    window.__TAURI_INTERNALS__.invoke('opening_beeld').catch(() => {});
    return;
  }

  if (reduced && !isStudio) {
    elapsed = actieveVersie.duur * 0.82;
    tekenFrame(elapsed, 0.016);
    window.__TAURI_INTERNALS__.invoke('opening_beeld').catch(() => {});
    setTimeout(() => {
      metrics.done = true;
      window.__TAURI_INTERNALS__.invoke('opening_klaar').catch(() => {});
    }, 1800);
    return;
  }

  if (!menuShowing) {
    ensureLoopRunning();
  }
}

// A restored WebGL context comes back empty: every program, texture and framebuffer is gone.
// A fresh load is the only clean way to rebuild the renderer, instead of a black canvas.
canvas?.addEventListener('webglcontextrestored', () => location.reload());

// pagehide, not beforeunload: beforeunload also fires for a navigation that never happens
// (a download, a cancelled leave), which would leave a dead canvas and silent engine behind.
window.addEventListener('pagehide', ev => {
  if (ev.persisted) return; // kept in the back/forward cache: the page may return alive
  cancelAnimationFrame(raf);
  shrineAuras?.destroy();
  ambientBridge.destroy();
  renderer?.destroy();
  try { nada?.destroy(); } catch {}
  try { musicReactor?.destroy(); } catch {}
});

start();
