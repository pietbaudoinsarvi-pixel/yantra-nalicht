// Yantra Nalicht · 3D Tempels, ∞D Ruimtes, Vedantische Goden, Sefirot & Lichtsmidse Engine
// Universele 4-laags architectuur:
// - Laag 0 (Kern):       Etz Chaim Sefirot (10 Sefirot + Da'at, 22 Paden, Bliksem) of Bindu — werkt in ELKE categorie!
// - Laag 1 (Hoofdvorm):  45 werelden (Bron, 6 3D Tempels, 3 ∞D Ruimtes, 14 Goden, 8 Lichtsmidse) + Vrije Grootheden-Menger & 24×24 Yantras
// - Laag 2 (Periferie):  Legendarische ringen (I Tjing Q6, Sri Yantra, Girih, Indra's Net, Alle 4) & 3D Tempelplattegronden — eigen kanaal!
// - Laag 3 (Horizon):    Tibetaanse Thangka's, Licht-wordt-Verf, Nakshatra (27 maanhuizen) & Tempelhorizon — werkt in ELKE categorie!

import { YANTRAS, maakBuffer, bouwYantra, bouwSynapsen, morphYantras } from './yantras-kern.js';
import { CATEGORIEEN, VERSIES, PALETTEN, KOSMOS_PAREN, kiesKosmosPaar, vindVersie } from './versies.js';
import { SEFIROT, BLIKSEM_VOLGORDE, vindSefira, bouwSefiraBoom } from './sefirot-data.js';
import { bouwITjingQ6, bouwSriYantra, bouwGirihKoepel, bouwIndrasNet } from './legendarisch.js';
import { maakNeuralRenderer } from './neural-renderer.js';
import { FLUID_PRESETS } from './fluid-sim.js';
import { startAmbientBridge } from './ambient-bridge.js';
import {
  MATH_DEFAULTS, CAM_DEFAULTS, CAM_PRESETS,
  BEWEGINGSWETTEN, pasBewegingswetToe,
  SLOT_A, SLOT_B, SLOT_DUO, SLOT_TREE, SLOT_PERIF, SLOT_MIX_B, SLOT_MIX_OUT,
  laadRustWasmEngine,
} from './wasm-bridge.js';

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
  kwaliteit: 'helder',
};

const METAL_PRESETS = {
  uit:      { tex: 'geborsteld', amt: 0.0,  rough: 0.28, contrast: 1.25, speed: 0.55, span: 0.75, geomLink: 0.85, scale: 1.0, phase: 0 },
  smederij: { tex: 'geborsteld', amt: 0.78, rough: 0.34, contrast: 1.38, speed: 0.45, span: 0.52, geomLink: 0.88, scale: 1.1, phase: 32 },
  bismut:   { tex: 'oxide',      amt: 0.86, rough: 0.20, contrast: 1.45, speed: 0.72, span: 1.00, geomLink: 0.94, scale: 1.2, phase: 110 },
  chroom:   { tex: 'kwik',       amt: 0.84, rough: 0.11, contrast: 1.55, speed: 0.60, span: 0.68, geomLink: 0.92, scale: 0.9, phase: 205 },
  damast:   { tex: 'damast',     amt: 0.82, rough: 0.30, contrast: 1.42, speed: 0.42, span: 0.58, geomLink: 0.86, scale: 1.35, phase: 48 },
  titanium: { tex: 'gehamerd',   amt: 0.84, rough: 0.24, contrast: 1.35, speed: 0.65, span: 0.88, geomLink: 0.90, scale: 1.15, phase: 245 },
};

const STYLE_DEFAULTS = {
  lineStyle: 'nalicht',
  lineWidth: 1.0,
  lineGrain: 0.0,
  lineFlow: 0.0,
  fluidMode: 'uit',
  fluidStrength: 0.78,
  fluidVorticity: 26,
  fluidDissipation: 0.985,
  fluidBuoyancy: 0.25,
  fluidRefract: 0.18,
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
let mixer = { ...MIXER_DEFAULTS };
const fluidPointer = { x: 0.5, y: 0.5, dx: 0, dy: 0, active: false };
let actieveVersie = resolveStartVersie(gekozenPref);
let actieveCat = actieveVersie.cat || 'bron';
let renderedCat = '';
let actieveTab = 'lagen';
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
  const from = {
    yaw: cam.yaw, pitch: cam.pitch, roll: cam.roll,
    zoom: cam.zoom, persp: cam.persp,
    orbitSpeed: cam.orbitSpeed,
  };
  const to = {
    yaw: target.yaw ?? cam.yaw,
    pitch: target.pitch ?? cam.pitch,
    roll: target.roll ?? cam.roll,
    zoom: target.zoom ?? cam.zoom,
    persp: target.persp ?? cam.persp,
    orbitSpeed: target.orbitSpeed ?? cam.orbitSpeed,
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
const isCompactViewport = () => window.innerWidth <= 780;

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

// WebGL2 Renderer + Rust WebAssembly 3D/4D/∞D Engine + 2D hulpbuffers (zero GC per frame)
let renderer = null;
let wasm = null;
try {
  renderer = maakNeuralRenderer(canvas);
} catch (err) {
  console.error('WebGL2 renderer init mislukt:', err);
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
      if (raw.byteLength !== 1672 * 941 * 2) throw new Error('Onjuiste groeikaartlengte');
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
function resolveEffectiveLayers(v) {
  const rec = v.recept || { kern: 'uit', periferie: 'uit', horizon: 'uit', wKern: 0.95, wHoofd: 1.0, wPerif: 0.85, wHorizon: 0.72 };
  const kern = holo.kern === 'preset' ? rec.kern : holo.kern;
  const periferie = holo.periferie === 'preset' ? rec.periferie : holo.periferie;
  const horizon = holo.horizon === 'preset' ? rec.horizon : holo.horizon;

  const wKern = (holo.wSefirot !== null ? holo.wSefirot : (rec.wKern ?? 0.95)) * layerEffGain('kern');
  const wHoofd = (holo.wYantra !== null ? holo.wYantra : (rec.wHoofd ?? 1.0)) * layerEffGain('hoofd');
  const wPerif = (holo.wPerif !== null ? holo.wPerif : (rec.wPerif ?? 0.85)) * layerEffGain('perif');
  const wHorizon = (holo.wHorizon !== null ? holo.wHorizon : (rec.wHorizon ?? 0.72)) * layerEffGain('horizon');

  return { kern, periferie, horizon, wKern, wHoofd, wPerif, wHorizon, rec };
}

function bepaalHorizonBestand(horizonVal) {
  if (horizonVal === 'naraka') return 'tibet_naraka_tijger.webp';
  if (horizonVal === 'vajra') return 'tibet_mandala_vuur.webp';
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
  itjing: 'I TJING Q6',
  sriyantra: 'SRI YANTRA',
  girih: 'GIRIH-KOEPEL',
  indrasnet: "INDRA'S NET",
  alle4: 'ALLE 4 LEGENDARISCH',
  'vastu-ring': 'VASTU 9×9',
  'hoysala-ster': 'HOYSALA STER',
  'angkor-ring': 'ANGKOR WAT',
  uit: 'GEEN PERIFERIE',
};

const HORIZON_LABELS = {
  naraka: 'NARAKA & TIJGER',
  vajra: 'VAJRA MANDALA',
  schilderij: 'LICHT WORDT VERF',
  nakshatra: 'NAKSHATRA 27',
  tempelhorizon: 'TEMPELHORIZON',
  uit: 'NACHTVELD',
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
    baseTag = `VRIJE FUSIE · ${ya.name.toUpperCase()} × ${yb.name.toUpperCase()}`;
  } else if (versie.id === 'hologram' || versie.id === 'sefirot') {
    const s = eff.kern !== 'uit' && eff.kern !== 'bindu' ? actieveSefiraOpTijd(eff.kern, t) : vindSefira('tiferet');
    baseTag = versie.id === 'hologram'
      ? `HOLOGRAM · ${s.nummer} ${s.naam.toUpperCase()} · ${PERIF_LABELS[eff.periferie] || 'PERIFERIE'} · ${HORIZON_LABELS[eff.horizon] || 'HORIZON'}`
      : `ETZ CHAIM · ${s.nummer} ${s.naam.toUpperCase()} (${s.hebreeuws}) · ${s.betekenis.toUpperCase()}`;
  } else if (versie.id === 'kosmos24') {
    const paar = kiesKosmosPaar(kosmosIdx);
    baseTag = `KOSMOS 24 · ${paar.naam.toUpperCase()} · #${paar.a} × #${paar.b}`;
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
  const thangkaBestand = bepaalHorizonBestand(eff.horizon);
  if (thangkaBestand) laadThangka(thangkaBestand);
  else gewensteThangka = null;
  if (eff.horizon === 'schilderij') laadSchilderij();
}

function configureerVersie(versie, { reset = true, applyWorldDefaults = true } = {}) {
  actieveVersie = versie;
  actieveCat = versie.cat || 'bron';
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
    // Pas optionele wereld-eigen mixer toe (bijv. Pūrṇam totaalsynthese!)
    if (versie.mixerStart) {
      mixer = { ...MIXER_DEFAULTS, ...versie.mixerStart };
    } else {
      mixer = { ...MIXER_DEFAULTS };
    }
    // Pas optionele wereld-eigen metallic achtergrond toe (bijv. IJzerwerk-categorie), tenzij de gebruiker zelf een metaal koos!
    if (!userMetalChoice) {
      if (versie.metalStart && METAL_PRESETS[versie.metalStart.mode]) {
        const mp = METAL_PRESETS[versie.metalStart.mode];
        style.metalMode = versie.metalStart.mode;
        style.metalTexture = versie.metalStart.tex || mp.tex;
        style.metalAmt = versie.metalStart.amt ?? mp.amt;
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
  if (v.kind === 'tempel' || v.kind === 'bloem') return 'z';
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

function bouwVormInSlot(vormId, simT, slot, baseCam, opts = {}) {
  const { weight = 1.0, scale = 0.96, torsionRad = 0, hyperAngle = 0 } = opts;
  wasm.clearSlot(slot);

  // 1. Direct 24 Yantra's -> beeldhouw in Rust tot echt 3D Meru-kristal
  if (vormId.startsWith('yantra-')) {
    const id = Number(vormId.slice(7));
    wasm.setCamera({ ...baseCam, turntable: 'y' });
    clear2DBuf(bufTmp2D);
    bouwYantra(id, simT * 0.85, bufTmp2D, { rot: simT * 0.04, scale, weight });
    wasm.lift2DToSlot(bufTmp2D, slot, { mode: 0, reliefAmp: 0.56, zPlane: 0, torsionRad, hyperAngle });
    return;
  }

  // 2. Zoek in VERSIES en stel de eigen 3D-as van deze vorm in (zodat mengvormen nooit op hun rug liggen!)
  const v = VERSIES.find(x => x.id === vormId);
  if (!v) return;
  wasm.setCamera({ ...baseCam, turntable: turntableForVersie(v) });

  if (v.kind === 'tempel') {
    wasm.bouwTempel(slot, v.geoId, simT, { scale, weight, torsionRad, hyperAngle });
    return;
  }
  if (v.kind === 'dimensie') {
    wasm.bouwDimensie(slot, v.geoId, simT, { scale, weight, torsionRad, hyperAngle });
    return;
  }
  if (v.kind === 'god') {
    wasm.bouwGod(slot, v.geoId, simT, { scale, weight, torsionRad, hyperAngle });
    return;
  }
  if (v.kind === 'bloem') {
    wasm.bouwBloem(slot, v.geoId, simT, { scale, weight, torsionRad, hyperAngle });
    return;
  }
  if (v.kind === 'ijzerwerk') {
    wasm.bouwIJzerwerk(slot, v.geoId, simT, { scale, weight, torsionRad, hyperAngle });
    return;
  }
  if (v.id === 'itjing' || v.id === 'sriyantra' || v.id === 'girih' || v.id === 'indrasnet') {
    wasm.bouwBron3D(slot, v.id, simT * 0.92, { peripheryMode: false, scale, weight, torsionRad, hyperAngle });
    return;
  }
  if (v.id === 'sefirot') {
    wasm.bouwSefirot3D(slot, 'tiferet', 0.0, simT * 0.9, { scale, weight, torsionRad, hyperAngle });
    return;
  }

  // Overige Bron-werelden: echte 3D volumetrische sculptuur van Yantra A
  clear2DBuf(bufTmp2D);
  bouwYantra(v.yantraA || 1, simT * 0.85, bufTmp2D, { rot: simT * 0.04, scale, weight });
  wasm.lift2DToSlot(bufTmp2D, slot, { mode: sculptModeForVersie(v), reliefAmp: 0.56, zPlane: 0, torsionRad, hyperAngle });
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

function renderLogo(t, duur) {
  if (!holo.toonLogo) {
    brandEl.style.opacity = '0';
    tagEl.style.opacity = String(smooth((t - 0.35) / 0.75) * 0.84);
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

  brandEl.style.opacity = eyeProg > 0.001 ? '1' : '0';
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
  tagEl.style.opacity = String(tagProg * 0.78);
}

// =========================================================================
// HOOFD-RENDERLUS (1 UNIVERSELE PIPELINE VOOR ALLE 5 CATEGORIEËN & 4 LAGEN!)
// =========================================================================
let laatsteSefiraId = '';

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
    }
  }

  // Bewegingswet uit de eigenschappen-menger
  const eff = resolveEffectiveLayers(v);
  const baseSimT = t * 0.85 * holo.tempo * (math.primeClock || 1.0);
  const motion = pasBewegingswetToe(mixer.motionLaw, baseSimT, cam);
  const simT = motion.tMod;

  // Effectieve 3D-camera voor dit frame met echte 3D muis-parallax (alle lagen draaien star mee!)
  const turntable = turntableForVersie(v);
  const orbitYaw = (!reduced && cam.orbitSpeed > 0.001) ? t * cam.orbitSpeed * 0.42 : 0;
  const pAmp = holo.parallax;
  const activeCam = {
    ...cam,
    turntable,
    yaw: cam.yaw + orbitYaw + motion.extraYaw + parallaxX * 0.055 * pAmp,
    pitch: clamp(cam.pitch + motion.extraPitch + parallaxY * 0.038 * pAmp, -1.55, 1.55),
    hyperPlane: cam.dimFlow ? (['xw', 'yw', 'zw'][Math.floor(t * 0.18) % 3]) : cam.hyperPlane,
  };
  const extraTorsionRad = (fx.torsie * Math.PI / 180) + motion.extraTorsion;
  const hyperAngle = (cam.hyperW > 0.001 ? t * cam.hyperW * 0.72 : 0) + motion.extraHyperW;

  // Upload camera, wiskundige basiseenheden & 3D Meta-Geometrie stroming naar Rust WASM
  wasm.setCamera(activeCam);
  wasm.setMath(math);
  wasm.setMetaFlow(style.fluidMode, style.metaFlow, simT);

  // Live Sefira + Palet + Veld-Resonantie
  const activeSefira = (eff.kern !== 'uit' && eff.kern !== 'bindu') ? actieveSefiraOpTijd(eff.kern, t) : null;
  if (activeSefira && activeSefira.id !== laatsteSefiraId) {
    laatsteSefiraId = activeSefira.id;
    actiefPalet = pasPaletToe(resolvePalette(v, t));
    tagEl.textContent = bouwMetaTag(v, t);
  }

  const fieldVersie = (mixer.fieldSource && mixer.fieldSource !== 'wereld')
    ? (VERSIES.find(x => x.id === mixer.fieldSource) || v)
    : v;

  let symOrder = math.symOverride >= 3 ? math.symOverride : fieldVersie.symOrder;
  let neuralSeed = fieldVersie.neuralSeed;
  let neuralAmt = customNeural !== null ? customNeural : v.neuralAmt;
  let sharpMix = v.sharpMix;

  if ((v.id === 'hologram' || v.id === 'sefirot') && activeSefira && mixer.fieldSource === 'wereld') {
    if (math.symOverride < 3) symOrder = activeSefira.symOrder;
    neuralSeed = activeSefira.neuralSeed;
    sharpMix = activeSefira.sharpMix;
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

  let exposure = 0.92;
  const binduGlow = smooth(t / 0.55) * (1 - smooth((t - 1.2) / 1.4));

  // =========================================================================
  // LAAG 0 · KERN (Echte 3D Etz Chaim driepijler-levensboom / Bindu in Rust WASM!)
  // =========================================================================
  if (eff.wKern > 0.01 && eff.kern !== 'uit') {
    if (eff.kern === 'bindu') {
      wasm.setCamera(activeCam);
      wasm.bouwBindu(SLOT_TREE, simT, { weight: eff.wKern, torsionRad: extraTorsionRad, hyperAngle });
    } else if (activeSefira) {
      const bliksemVoortgang = holo.bliksem ? ((t * 0.46) % BLIKSEM_VOLGORDE.length) / (BLIKSEM_VOLGORDE.length - 1) : 0.0;
      // Sefirot 3D is Y-up (Keter boven, Malkuth onder); op Z-up werelden blijft hij rechtop in 3D staan!
      wasm.setCamera({ ...activeCam, turntable: 'y' });
      wasm.bouwSefirot3D(SLOT_TREE, activeSefira.id, bliksemVoortgang, simT * 0.9, {
        scale: 0.92,
        weight: 0.96 * eff.wKern * weightA,
        torsionRad: extraTorsionRad * 0.5,
        hyperAngle: hyperAngle * 0.5,
      });
      wasm.setCamera(activeCam);
    }
  }

  // =========================================================================
  // LAAG 1 · HOOFDVORM (Alle 6 categorieën in echte volumetrische 3D Rust!)
  // =========================================================================
  const wH = eff.wHoofd;
  if (wH > 0.01) {
    if (customA && customB) {
      wasm.setCamera({ ...activeCam, turntable: 'y' });
      clear2DBuf(bufTmp2D);
      bouwYantra(customA, simT * 0.85, bufTmp2D, { rot: simT * 0.045, scale: 0.98, weight: 0.78 * wH * weightA });
      wasm.lift2DToSlot(bufTmp2D, SLOT_A, { mode: 0, reliefAmp: 0.56, zPlane: 0, torsionRad: extraTorsionRad, hyperAngle });

      clear2DBuf(bufTmp2D);
      bouwYantra(customB, simT * 0.82, bufTmp2D, { rot: -simT * 0.04, scale: 0.94, weight: 0.74 * wH * weightB });
      wasm.lift2DToSlot(bufTmp2D, SLOT_B, { mode: 1, reliefAmp: 0.54, zPlane: 0, torsionRad: extraTorsionRad, hyperAngle });

      wasm.duoprisma4D(SLOT_A, SLOT_B, SLOT_DUO, { tau: 0.45 + simT * 0.17, nA: 15, nB: 12, weight: 0.08 * wH * weightB });
      bouwSynapsen(wasm.view(SLOT_A), wasm.view(SLOT_B), bufSyn, { maxBruggen: 90, maxDist: 0.22, weight: 0.14 * wH * weightB });
    } else if (v.kind === 'tempel' || v.kind === 'dimensie' || v.kind === 'god' || v.kind === 'bloem' || v.kind === 'ijzerwerk') {
      // Echte 3D Tempels, ∞D Ruimtes, Vedantische Goden, 4D+ Bloemen & 3D IJzerwerk — GEEN platte 2D-schijf erachter!
      bouwVormInSlot(v.id, simT, SLOT_A, activeCam, {
        scale: 0.98,
        weight: 0.98 * wH * weightA,
        torsionRad: extraTorsionRad,
        hyperAngle,
      });
      exposure = (v.kind === 'tempel' || v.kind === 'ijzerwerk') ? 1.04 : 0.98;
    } else if (v.id === 'hologram' || v.id === 'sefirot') {
      const s = activeSefira || vindSefira('tiferet');
      wasm.setCamera({ ...activeCam, turntable: 'y' });
      clear2DBuf(bufTmp2D);
      bouwYantra(s.yantraA, simT * 0.78, bufTmp2D, { rot: simT * 0.035, scale: 0.96, weight: 0.64 * wH * weightA });
      wasm.lift2DToSlot(bufTmp2D, SLOT_A, { mode: 1, reliefAmp: 0.56, zPlane: 0, torsionRad: extraTorsionRad, hyperAngle });

      clear2DBuf(bufTmp2D);
      bouwYantra(s.yantraB, simT * 0.72, bufTmp2D, { rot: -simT * 0.03, scale: 0.90, weight: 0.54 * wH * weightB });
      wasm.lift2DToSlot(bufTmp2D, SLOT_B, { mode: 0, reliefAmp: 0.52, zPlane: 0, torsionRad: extraTorsionRad, hyperAngle });

      wasm.duoprisma4D(SLOT_A, SLOT_B, SLOT_DUO, { tau: 0.40 + simT * 0.14, nA: 14, nB: 10, weight: 0.065 * wH * weightB });
      exposure = 0.88;
    } else if (v.id === 'itjing' || v.id === 'sriyantra' || v.id === 'girih' || v.id === 'indrasnet') {
      // Pure 3D Rust Bron-werelden (6D Q6 hyperkubus, 3D Maha Meru, 3D Muqarnas-koepel, 3D Indra's Net bol)!
      wasm.setCamera({ ...activeCam, turntable: turntableForVersie(v) });
      wasm.bouwBron3D(SLOT_A, v.id, simT * 0.95, {
        peripheryMode: false,
        scale: 0.98,
        weight: 0.98 * wH * weightA,
        torsionRad: extraTorsionRad,
        hyperAngle,
      });
      exposure = 0.95;
    } else if (v.id === 'hypertorus') {
      wasm.setCamera({ ...activeCam, turntable: 'y' });
      const seq = v.morphSeq;
      const segLen = 2.05;
      const idxFloat = (simT * 0.82) / segLen;
      const i0 = Math.floor(idxFloat) % seq.length;
      const i1 = (i0 + 1) % seq.length;
      const frac = idxFloat - Math.floor(idxFloat);
      bouwYantra(seq[i0], simT, bufC, { rot: simT * 0.06, scale: 0.98, weight: 0.56 * wH * weightA });
      bouwYantra(seq[i1], simT + 0.4, bufMorph, { rot: -simT * 0.05, scale: 0.98, weight: 0.56 * wH * weightA });
      morphYantras(bufC, bufMorph, smooth(clamp((frac - 0.25) / 0.55)), bufTmp2D);
      wasm.lift2DToSlot(bufTmp2D, SLOT_A, { mode: 2, reliefAmp: 0.56, zPlane: 0, torsionRad: extraTorsionRad, hyperAngle });

      clear2DBuf(bufTmp2D);
      bouwYantra(idB, simT * 0.9, bufTmp2D, { rot: -simT * 0.08, scale: 0.92, weight: 0.64 * wH * weightB });
      wasm.lift2DToSlot(bufTmp2D, SLOT_B, { mode: 1, reliefAmp: 0.52, zPlane: 0, torsionRad: extraTorsionRad, hyperAngle });
      wasm.duoprisma4D(SLOT_A, SLOT_B, SLOT_DUO, { tau: 0.55 + simT * 0.22, nA: 15, nB: 12, weight: 0.07 * wH * weightB });
      exposure = 0.84;
    } else {
      // Alle overige Bron-fusies: echte 3D volumetrische sculpturen (Riemann-sfeer, Meru-kristal, Torus of Kathedraalgewelf!)
      wasm.setCamera({ ...activeCam, turntable: 'y' });
      const modeA = sculptModeForVersie(v);
      const modeB = modeA === 1 ? 0 : 1;
      clear2DBuf(bufTmp2D);
      bouwYantra(idA, simT * 0.84, bufTmp2D, { rot: simT * 0.04, scale: 1.00, weight: 0.76 * wH * weightA });
      wasm.lift2DToSlot(bufTmp2D, SLOT_A, { mode: modeA, reliefAmp: 0.58, zPlane: 0, torsionRad: extraTorsionRad, hyperAngle });

      clear2DBuf(bufTmp2D);
      const mixC = v.yantraC ? smooth((t - 2.3) / 1.5) : 0;
      bouwYantra(idB, simT * 0.76, bufTmp2D, { rot: -simT * 0.035, scale: 0.92, weight: (1 - mixC * 0.42) * 0.66 * wH * weightB });
      if (v.yantraC && mixC > 0.02) {
        bouwYantra(v.yantraC, simT * 0.80, bufTmp2D, { rot: simT * 0.03, scale: 0.94, weight: mixC * 0.58 * wH, append: true });
      }
      wasm.lift2DToSlot(bufTmp2D, SLOT_B, { mode: modeB, reliefAmp: 0.52, zPlane: 0, torsionRad: extraTorsionRad, hyperAngle });

      if (v.id !== 'alchemie' && v.id !== 'architectuur') {
        wasm.duoprisma4D(SLOT_A, SLOT_B, SLOT_DUO, { tau: 0.40 + simT * 0.16, nA: 15, nB: 12, weight: 0.08 * wH * weightB });
      }
      bouwSynapsen(wasm.view(SLOT_A), wasm.view(SLOT_B), bufSyn, { maxBruggen: 92, maxDist: 0.21, weight: 0.14 * wH * weightB });
      exposure = v.id === 'alchemie' ? 0.94 : 0.90;
    }

    // -----------------------------------------------------------------
    // VRIJE GROOTHEDEN-MENGER (100% in Rust WASM!): Kruis A met Tweede Grootheid B!
    // -----------------------------------------------------------------
    if (mixer.secondForm && mixer.secondForm !== 'geen' && mixer.mixWeight > 0.01) {
      const mw = mixer.mixWeight;
      bouwVormInSlot(mixer.secondForm, simT * 0.94, SLOT_MIX_B, activeCam, {
        scale: 0.96,
        weight: 0.92 * wH * weightB,
        torsionRad: -extraTorsionRad * 0.7,
        hyperAngle,
      });
      wasm.setCamera(activeCam);

      if (mixer.mixMode === 'superpositie') {
        wasm.copySlot(SLOT_MIX_B, SLOT_B);
        wasm.scaleSlotWeight(SLOT_B, mw);
        bouwSynapsen(wasm.view(SLOT_A), wasm.view(SLOT_B), bufSyn, { maxBruggen: 75, maxDist: 0.22, weight: 0.14 * mw * wH });
      } else if (mixer.mixMode === 'morph') {
        wasm.morph3D(SLOT_A, SLOT_MIX_B, SLOT_MIX_OUT, mw);
        wasm.copySlot(SLOT_MIX_OUT, SLOT_A);
      } else if (mixer.mixMode === 'duoprisma') {
        wasm.duoprisma4D(SLOT_A, SLOT_MIX_B, SLOT_DUO, { tau: 0.35 + simT * 0.18, nA: 18, nB: 14, weight: 0.12 * mw * wH });
        wasm.copySlot(SLOT_MIX_B, SLOT_B);
        wasm.scaleSlotWeight(SLOT_B, mw * 0.55);
      } else if (mixer.mixMode === 'harmonie') {
        wasm.harmonieMod(SLOT_A, SLOT_MIX_B, SLOT_MIX_OUT, mw, simT);
        wasm.copySlot(SLOT_MIX_OUT, SLOT_A);
      }
    }

    // Geometrische Lichtsmidse-bewerkingen op Hoofdvorm (Klankkristal Chladni + Fractale Echo's in Rust!)
    if (fx.klank > 0.002) {
      wasm.chladni(SLOT_A, fx.klank, fx.toon, simT);
      wasm.chladni(SLOT_B, fx.klank * 0.7, fx.toon, simT);
    }
    if (fx.echos > 0) {
      wasm.fractaleEchos(SLOT_A, { count: fx.echos, scaleStep: fx.echoSchaal, twistRad: 0.24 + 0.06 * Math.sin(simT * 0.3) });
    }
  }

  // =========================================================================
  // LAAG 2 · PERIFERIE (Echte 3D-kronen, tempelmuren & geodetische schillen in Rust!)
  // =========================================================================
  if (eff.wPerif > 0.01 && eff.periferie !== 'uit') {
    const pWeight = 0.72 * eff.wPerif * weightB;
    if (eff.periferie === 'vastu-ring' || eff.periferie === 'hoysala-ster' || eff.periferie === 'angkor-ring') {
      wasm.setCamera({ ...activeCam, turntable: 'z' });
      wasm.bouwTempelPeriferie(SLOT_PERIF, eff.periferie, simT * 0.85, {
        scale: 1.02,
        weight: pWeight,
        zOffset: -0.34,
        torsionRad: extraTorsionRad * 0.4,
      });
    } else if (eff.periferie === 'itjing' || eff.periferie === 'sriyantra' || eff.periferie === 'girih' || eff.periferie === 'indrasnet') {
      const pTurntable = Z_UP_BRON.has(eff.periferie) ? 'z' : 'y';
      wasm.setCamera({ ...activeCam, turntable: pTurntable });
      wasm.bouwBron3D(SLOT_PERIF, eff.periferie, simT * 0.85, {
        peripheryMode: true,
        scale: 1.02,
        weight: pWeight,
        torsionRad: extraTorsionRad * 0.35,
      });
    } else if (eff.periferie === 'alle4') {
      wasm.setCamera({ ...activeCam, turntable: 'y' });
      wasm.bouwBron3D(SLOT_PERIF, 'itjing', simT * 0.85, { peripheryMode: true, append: false, scale: 1.04, weight: pWeight * 0.42 });
      wasm.bouwBron3D(SLOT_PERIF, 'indrasnet', simT * 0.82, { peripheryMode: true, append: true, scale: 1.00, weight: pWeight * 0.40 });
      wasm.setCamera({ ...activeCam, turntable: 'z' });
      wasm.bouwBron3D(SLOT_PERIF, 'sriyantra', simT * 0.80, { peripheryMode: true, append: true, scale: 0.96, weight: pWeight * 0.38 });
      wasm.bouwBron3D(SLOT_PERIF, 'girih', simT * 0.78, { peripheryMode: true, append: true, scale: 1.00, weight: pWeight * 0.36 });
    }
    wasm.setCamera(activeCam);
  }

  // =========================================================================
  // LAAG 3 · BUITENSTE HORIZON (Werkt in ELKE categorie & versie!)
  // =========================================================================
  let paintReveal = 0, paintStrength = 0;
  let thangkaReveal = 0, thangkaStrength = 0, thangkaEdgeFire = 0;
  let horizonMode = 0, horizonGain = 0;
  const thangkaPeriphery = (eff.kern !== 'uit' || v.id === 'hologram' || holo.horizon !== 'preset') ? 0.82 : 0.0;
  const expectedThangkaKey = bepaalHorizonBestand(eff.horizon);

  if (eff.wHorizon > 0.01 && eff.horizon !== 'uit') {
    const revFast = isStudio ? Math.max(0.88, smooth((t - 0.15) / 1.4)) : smooth((t - 0.8) / 2.6);
    if (eff.horizon === 'naraka' || eff.horizon === 'vajra') {
      thangkaReveal = revFast;
      thangkaStrength = 0.92 * eff.wHorizon * revFast;
      thangkaEdgeFire = 1.15 * eff.wHorizon;
      exposure *= (1 - 0.10 * clamp(thangkaStrength, 0, 1));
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
    }
  }

  const hasRichBg = eff.horizon === 'naraka' || eff.horizon === 'vajra' || eff.horizon === 'schilderij';
  const restDisk = holo.toonLogo ? smooth((t - duur * 0.42) / 1.35) * (hasRichBg ? 0.62 : 0.52) : 0;
  const restRadiusCss = Math.min(window.innerWidth, window.innerHeight) < 620 ? 156 : 216;
  const holdDim = 1 - (holo.toonLogo ? 0.14 : 0.02) * smooth((t - duur * 0.56) / 1.4);

  // =========================================================================
  // WEBGL2 4-KANAALS ACCUMULATIE DIRECT UIT RUST-WASM (STARRE 3D-SCHAAL!)
  // =========================================================================
  if (renderer) {
    renderer.setQuality(fx.kwaliteit);
    renderer.beginAccum({
      dof: cam.dof,
      focusZ: cam.focusZ,
      lineStyle: style.lineStyle,
      lineWidth: style.lineWidth,
      lineGrain: style.lineGrain,
      lineFlow: style.lineFlow,
      time: t * holo.tempo,
    });

    // Laag 2 · Periferie op eigen 4e kanaal A ([0, 0, 0, 1])
    renderer.drawLayer(wasm.view(SLOT_PERIF), [0, 0, 0, 1], {
      scaleMul: 0.48,
      revealR: revealB * 1.25,
      sharpMix: 0.14,
      dofMul: 0.9,
    });

    // Laag 1 · Hoofdvorm A op kanaal R ([1, 0, 0, 0])
    renderer.drawLayer(wasm.view(SLOT_A), [1, 0, 0, 0], {
      scaleMul: 0.48,
      revealR: revealA,
      sharpMix,
    });

    // Laag 1 · Hoofdvorm B / Tweede Grootheid op kanaal G ([0, 1, 0, 0])
    renderer.drawLayer(wasm.view(SLOT_B), [0, 1, 0, 0], {
      scaleMul: 0.48,
      revealR: revealB,
      sharpMix,
    });

    // 4D Duoprisma & Synapsen (subtiele koppeling in R/G/B)
    renderer.drawLayer(wasm.view(SLOT_DUO), [0.45, 0.35, 0.55, 0], {
      scaleMul: 0.48,
      revealR: Math.min(revealA, revealB),
      sharpMix: sharpMix + 0.12,
    });
    renderer.drawLayer(bufSyn, [0.25, 0.25, 0.72, 0], {
      scaleMul: 0.48,
      revealR: Math.min(revealA, revealB),
      sharpMix: 0.24,
    });

    // Laag 0 · Sefirot / Bindu Kern op kanaal B ([0, 0, 1, 0], scherpste voorgrond!)
    renderer.drawLayer(wasm.view(SLOT_TREE), [0, 0, 1, 0], {
      scaleMul: 0.48,
      revealR: revealA * 1.2,
      sharpMix: 0.30,
      dofMul: 0.65,
    });

    renderer.composite({
      dt: paused ? 0 : dt,
      exposure: exposure * holdDim,
      time: t * holo.tempo,
      symOrder,
      neuralAmt,
      neuralSeed,
      paintReveal,
      paintStrength,
      thangkaReveal,
      thangkaStrength,
      thangkaEdgeFire,
      thangkaPeriphery,
      expectedThangkaKey,
      horizonMode,
      horizonGain,
      parallax: [parallaxX * 0.022 * pAmp, parallaxY * 0.016 * pAmp],
      restDisk,
      restRadiusCss,
      binduGlow,
      masterFade: 1.0,
      baseCol: actiefPalet.baseCol,
      colA: actiefPalet.colA,
      colB: actiefPalet.colB,
      colS: actiefPalet.colS,
      colP: actiefPalet.colP || actiefPalet.colB,
      colCross: actiefPalet.colCross,
      // Lichtsmidse shader-factoren
      phosphorAmt: reduced ? Math.min(0.3, fx.nalicht) : fx.nalicht,
      phosphorP7: fx.fosforP7,
      bloomAmt: fx.gloed,
      vortexAmt: fx.vortex,
      inversionAmt: fx.inversie,
      kaleidoFold: fx.caleidoscoop,
      gravityLens: fx.zwaarte,
      dispersion: fx.dispersie,
      iridescence: fx.iridescentie,
      cymaticAmt: fx.klank,
      cymaticMode: fx.toon,
      causticsAmt: fx.caustics,
      fieldWarp: motion.fieldWarp,
      // Lijnkarakter & WebGL2 Fluid Dynamics (Navier-Stokes)
      lineStyle: style.lineStyle,
      lineWidth: style.lineWidth,
      lineGrain: style.lineGrain,
      lineFlow: style.lineFlow,
      fluidMode: style.fluidMode,
      fluidStrength: style.fluidStrength,
      fluidVorticity: style.fluidVorticity,
      fluidDissipation: style.fluidDissipation,
      fluidBuoyancy: style.fluidBuoyancy,
      fluidRefract: style.fluidRefract,
      fluidPointer: fluidPointer.active ? { ...fluidPointer } : null,
      // PBR Anisotrope Metallic Achtergrond (gekoppeld aan geometrie & volledig spectrum)
      metalMode: style.metalMode,
      metalTexture: style.metalTexture,
      metalAmt: style.metalAmt,
      metalRough: style.metalRough,
      metalContrast: style.metalContrast,
      metalSpeed: style.metalSpeed,
      metalSpan: style.metalSpan,
      metalGeomLink: style.metalGeomLink,
      metalScale: style.metalScale,
      metalPhase: style.metalPhase * Math.PI / 180,
    });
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
const selA = document.getElementById('sel-a');
const selB = document.getElementById('sel-b');

// Wiskunde & Menger DOM
const slSymN = document.getElementById('sl-sym-n'), valSymN = document.getElementById('val-sym-n');
const slPhi = document.getElementById('sl-phi'), valPhi = document.getElementById('val-phi');
const slCurv = document.getElementById('sl-curv'), valCurv = document.getElementById('val-curv');
const slAlpha = document.getElementById('sl-alpha'), valAlpha = document.getElementById('val-alpha');
const slHp = document.getElementById('sl-hp'), valHp = document.getElementById('val-hp');
const slHq = document.getElementById('sl-hq'), valHq = document.getElementById('val-hq');
const slRec = document.getElementById('sl-rec'), valRec = document.getElementById('val-rec');
const slGa = document.getElementById('sl-ga'), valGa = document.getElementById('val-ga');
const slPclock = document.getElementById('sl-pclock'), valPclock = document.getElementById('val-pclock');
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
const slFocus = document.getElementById('sl-focus'), valFocus = document.getElementById('val-focus');
const slHyperW = document.getElementById('sl-hyperw'), valHyperW = document.getElementById('val-hyperw');
const selHplane = document.getElementById('sel-hplane');
const chkDimFlow = document.getElementById('chk-dimflow');
const slParallax = document.getElementById('sl-parallax'), valParallax = document.getElementById('val-parallax');

// Lijnkarakter & Fluid Dynamics DOM (Hoofdmenu + Sri Yantra Settings)
const homeLineChips = document.querySelectorAll('#home-line-chips .style-chip');
const homeFluidChips = document.querySelectorAll('#home-fluid-chips .fluid-chip');
const selLineStyle = document.getElementById('sel-line-style');
const slLineWidth = document.getElementById('sl-line-width'), valLineWidth = document.getElementById('val-line-width');
const slLineGrain = document.getElementById('sl-line-grain'), valLineGrain = document.getElementById('val-line-grain');
const slLineFlow = document.getElementById('sl-line-flow'), valLineFlow = document.getElementById('val-line-flow');
const selFluidMode = document.getElementById('sel-fluid-mode');
const slFluidStr = document.getElementById('sl-fluid-str'), valFluidStr = document.getElementById('val-fluid-str');
const slFluidVort = document.getElementById('sl-fluid-vort'), valFluidVort = document.getElementById('val-fluid-vort');
const slFluidDiss = document.getElementById('sl-fluid-diss'), valFluidDiss = document.getElementById('val-fluid-diss');
const slFluidBuoy = document.getElementById('sl-fluid-buoy'), valFluidBuoy = document.getElementById('val-fluid-buoy');
const slFluidRefr = document.getElementById('sl-fluid-refr'), valFluidRefr = document.getElementById('val-fluid-refr');
const slMetaFlow = document.getElementById('sl-meta-flow'), valMetaFlow = document.getElementById('val-meta-flow');
const btnFluidClear = document.getElementById('btn-fluid-clear');

// Metallic Achtergrond DOM (Hoofdmenu + Sri Yantra Settings)
const homeMetalChips = document.querySelectorAll('#home-metal-chips .metal-chip');
const selMetalMode = document.getElementById('sel-metal-mode');
const selMetalTex = document.getElementById('sel-metal-tex');
const slMetalAmt = document.getElementById('sl-metal-amt'), valMetalAmt = document.getElementById('val-metal-amt');
const slMetalRough = document.getElementById('sl-metal-rough'), valMetalRough = document.getElementById('val-metal-rough');
const slMetalContrast = document.getElementById('sl-metal-contrast'), valMetalContrast = document.getElementById('val-metal-contrast');
const slMetalGeom = document.getElementById('sl-metal-geom'), valMetalGeom = document.getElementById('val-metal-geom');
const slMetalSpan = document.getElementById('sl-metal-span'), valMetalSpan = document.getElementById('val-metal-span');
const slMetalSpeed = document.getElementById('sl-metal-speed'), valMetalSpeed = document.getElementById('val-metal-speed');
const slMetalScale = document.getElementById('sl-metal-scale'), valMetalScale = document.getElementById('val-metal-scale');
const slMetalPhase = document.getElementById('sl-metal-phase'), valMetalPhase = document.getElementById('val-metal-phase');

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
const slFxEchos = document.getElementById('sl-fx-echos'), valFxEchos = document.getElementById('val-fx-echos');
const slFxEschaal = document.getElementById('sl-fx-eschaal'), valFxEschaal = document.getElementById('val-fx-eschaal');
const slFxGloed = document.getElementById('sl-fx-gloed'), valFxGloed = document.getElementById('val-fx-gloed');
const selQuality = document.getElementById('sel-quality');

const btnSave = document.getElementById('btn-save');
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
  homeMenuEl.classList.toggle('hidden', !open);
  if (!open) {
    hasOpenedForm = true;
    if (btnHomeResume) btnHomeResume.hidden = false;
  } else if (btnHomeResume) {
    btnHomeResume.hidden = !hasOpenedForm;
  }
}

function rgbCss(arr) {
  if (!arr) return '#f5d68f';
  return `rgb(${Math.round(clamp(arr[0]) * 255)}, ${Math.round(clamp(arr[1]) * 255)}, ${Math.round(clamp(arr[2]) * 255)})`;
}

function renderVersionGrid(catId) {
  renderedCat = catId;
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
    const pal = PALETTEN[v.palet] || PALETTEN['goud-kobalt'];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'v-btn';
    b.dataset.id = v.id;
    b.title = v.kort;
    b.innerHTML = `
      <div class="v-btn-top">
        <strong>${v.naam}</strong>
        <span class="v-dots">
          <i style="background:${rgbCss(pal.colA)}"></i>
          <i style="background:${rgbCss(pal.colB)}"></i>
          <i style="background:${pal.logoAccent || '#f5d68f'}"></i>
        </span>
      </div>
      <span>${v.kort}</span>`;
    b.onclick = () => {
      customA = null; customB = null; customNeural = null;
      laatsteSefiraId = '';
      if (v.id === 'kosmos24') kosmosIdx = (kosmosIdx + 1) % KOSMOS_PAREN.length;
      configureerVersie(v, { reset: true, applyWorldDefaults: true });
      paused = false;
      btnPause.textContent = 'Pauze';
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
}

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
  addOpt(selSefira, 'preset', 'Volg wereld');
  const ogSef = document.createElement('optgroup');
  ogSef.label = 'Etz Chaim · 10 Sefirot & Da\'at';
  for (const s of SEFIROT) addOpt(ogSef, s.id, `${s.nummer} · ${s.naam} (${s.hebreeuws}) · ${s.betekenis}`);
  selSefira.appendChild(ogSef);
  addOpt(selSefira, 'bindu', 'Alleen Bindu · Centraal Lichtpunt');
  addOpt(selSefira, 'uit', 'Uit (geen kernlaag)');

  // 4. Vul 24 Yantras dropdowns
  for (const y of YANTRAS) {
    addOpt(selA, String(y.id), `${String(y.id).padStart(2, '0')}. ${y.name} (${y.dim})`);
    addOpt(selB, String(y.id), `${String(y.id).padStart(2, '0')}. ${y.name} (${y.dim})`);
  }

  // 5. Vul Eigenschappen-Menger dropdowns (Tweede Grootheid, Palet, Bewegingswet, Veld)
  addOpt(selMixForm, 'geen', 'Geen (alleen hoofdvorm)');
  const formGroups = [
    ['Indiase Tempels & Angkor Wat 3D', VERSIES.filter(v => v.cat === 'tempels')],
    ['Oneindige Dimensies ∞D', VERSIES.filter(v => v.cat === 'oneindig')],
    ['Vedantische Goden 3D', VERSIES.filter(v => v.cat === 'goden')],
    ['Hogere-Dimensionale Bloemen 4D+', VERSIES.filter(v => v.cat === 'bloemen')],
    ['IJzerwerk · 3D Staafjes-Rasters', VERSIES.filter(v => v.cat === 'ijzerwerk')],
    ['Legendarische Geometrieën', VERSIES.filter(v => ['itjing', 'sriyantra', 'girih', 'indrasnet'].includes(v.id))],
  ];
  for (const [label, arr] of formGroups) {
    const og = document.createElement('optgroup');
    og.label = label;
    for (const v of arr) addOpt(og, v.id, v.naam);
    selMixForm.appendChild(og);
  }
  const ogY = document.createElement('optgroup');
  ogY.label = '24 Hoogdimensionale Yantras';
  for (const y of YANTRAS) addOpt(ogY, `yantra-${y.id}`, `${String(y.id).padStart(2, '0')}. ${y.name} (${y.dim})`);
  selMixForm.appendChild(ogY);

  addOpt(selMixPalet, 'wereld', 'Volg wereld');
  const ogPalW = document.createElement('optgroup');
  ogPalW.label = 'Werelden, Goden, Tempels & Smidse';
  const seenPal = new Set();
  for (const v of VERSIES) {
    if (!seenPal.has(v.palet)) {
      seenPal.add(v.palet);
      addOpt(ogPalW, v.palet, `${v.naam} (${v.palet})`);
    }
  }
  selMixPalet.appendChild(ogPalW);
  const ogPalS = document.createElement('optgroup');
  ogPalS.label = 'Sefirot Paletten';
  for (const s of SEFIROT) addOpt(ogPalS, `sefira:${s.id}`, `${s.naam} · ${s.betekenis}`);
  selMixPalet.appendChild(ogPalS);

  for (const m of BEWEGINGSWETTEN) addOpt(selMixMotion, m.id, `${m.naam}`);

  addOpt(selMixField, 'wereld', 'Volg wereld');
  for (const v of VERSIES) addOpt(selMixField, v.id, `${v.naam} (sym ${v.symOrder})`);

  // 6. Lichtsmidse recept-chips (laden ALLEEN de factoren op de huidige wereld!)
  for (const v of VERSIES.filter(x => x.cat === 'lichtsmidse')) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'sp-pill';
    chip.textContent = v.naam.split(' · ')[0];
    chip.title = `Leg recept '${v.naam}' op de huidige wereld`;
    chip.onclick = () => {
      fx = { ...FX_DEFAULTS, ...(v.fx || {}), kwaliteit: fx.kwaliteit };
      renderer?.resetHistory();
      updateStudioUI();
      requestRender();
      saveStatus.textContent = `Lichtsmidse-recept toegepast: ${v.naam}`;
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

  slSefirot.oninput = () => {
    holo.wSefirot = parseFloat(slSefirot.value);
    valSefirot.textContent = Math.round(holo.wSefirot * 100) + '%';
    triggerLayerHighlight('kern');
    requestRender();
  };
  slYantra.oninput = () => {
    holo.wYantra = parseFloat(slYantra.value);
    valYantra.textContent = Math.round(holo.wYantra * 100) + '%';
    triggerLayerHighlight('hoofd');
    requestRender();
  };
  slPerif.oninput = () => {
    holo.wPerif = parseFloat(slPerif.value);
    valPerif.textContent = Math.round(holo.wPerif * 100) + '%';
    triggerLayerHighlight('perif');
    requestRender();
  };
  slHorizon.oninput = () => {
    holo.wHorizon = parseFloat(slHorizon.value);
    valHorizon.textContent = Math.round(holo.wHorizon * 100) + '%';
    triggerLayerHighlight('horizon');
    requestRender();
  };
  slNeural.oninput = () => {
    customNeural = parseFloat(slNeural.value);
    valNeural.textContent = Math.round(customNeural * 100) + '%';
    requestRender();
  };
  slTempo.oninput = () => {
    holo.tempo = parseFloat(slTempo.value);
    valTempo.textContent = holo.tempo.toFixed(2) + '×';
    requestRender();
  };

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
  slAlpha.oninput = () => { math.dimAlpha = parseFloat(slAlpha.value); updateMathUI(); requestRender(); };
  slHp.oninput = () => { math.harmonicP = parseInt(slHp.value, 10); updateMathUI(); requestRender(); };
  slHq.oninput = () => { math.harmonicQ = parseInt(slHq.value, 10); updateMathUI(); requestRender(); };
  slRec.oninput = () => { math.recursion = parseInt(slRec.value, 10); updateMathUI(); requestRender(); };
  slGa.oninput = () => { math.goldenAngle = parseFloat(slGa.value); updateMathUI(); requestRender(); };
  slPclock.oninput = () => { math.primeClock = parseFloat(slPclock.value); updateMathUI(); requestRender(); };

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
  selMixMode.onchange = () => { mixer.mixMode = selMixMode.value; requestRender(); };
  slMixW.oninput = () => { mixer.mixWeight = parseFloat(slMixW.value); valMixW.textContent = Math.round(mixer.mixWeight * 100) + '%'; requestRender(); };
  selMixPalet.onchange = () => { mixer.paletteSource = selMixPalet.value; actiefPalet = pasPaletToe(resolvePalette(actieveVersie, elapsed)); updateStudioUI(); requestRender(); };
  selMixMotion.onchange = () => { mixer.motionLaw = selMixMotion.value; updateStudioUI(); requestRender(); };
  selMixField.onchange = () => { mixer.fieldSource = selMixField.value; updateStudioUI(); requestRender(); };

  document.getElementById('btn-rst-mix').onclick = () => {
    mixer = { ...MIXER_DEFAULTS };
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
    saveStatus.textContent = `Alchemie-Mix: ${actieveVersie.naam} × ${chosenB.naam} (${mixer.mixMode})`;
  };

  // 10. Ruimte & Camera handlers
  document.querySelectorAll('[data-cam]').forEach(btn => {
    btn.onclick = () => {
      const p = CAM_PRESETS[btn.dataset.cam];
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
  slFocus.oninput = () => { cam.focusZ = parseFloat(slFocus.value); updateSpaceUI(); requestRender(); };
  slHyperW.oninput = () => { cam.hyperW = parseFloat(slHyperW.value); updateSpaceUI(); requestRender(); };
  selHplane.onchange = () => { cam.hyperPlane = selHplane.value; requestRender(); };
  chkDimFlow.onchange = () => { cam.dimFlow = chkDimFlow.checked; requestRender(); };
  slParallax.oninput = () => { holo.parallax = parseFloat(slParallax.value); valParallax.textContent = Math.round(holo.parallax * 100) + '%'; requestRender(); };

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
  bindFxSlider(slFxToon, 'toon');
  bindFxSlider(slFxInv, 'inversie');
  bindFxSlider(slFxKal, 'caleidoscoop');
  bindFxSlider(slFxTorsie, 'torsie');
  bindFxSlider(slFxVortex, 'vortex');
  bindFxSlider(slFxEchos, 'echos');
  bindFxSlider(slFxEschaal, 'echoSchaal');
  bindFxSlider(slFxGloed, 'gloed');
  function applyLineStylePreset(styleId) {
    style.lineStyle = styleId || 'nalicht';
    document.body.classList.toggle('light-paper', style.lineStyle === 'sumi-inkt');
    // Geef elke tekenstijl een passend startkarakter (gebruiker kan daarna altijd vrij bijschuiven)
    if (style.lineStyle === 'nalicht') { style.lineWidth = 1.0; style.lineGrain = 0.0; }
    else if (style.lineStyle === 'sumi-inkt') { style.lineWidth = 1.35; style.lineGrain = 0.42; }
    else if (style.lineStyle === 'blauwdruk') { style.lineWidth = 0.92; style.lineGrain = 0.08; }
    else if (style.lineStyle === 'goudgravure') { style.lineWidth = 1.15; style.lineGrain = 0.36; }
    else if (style.lineStyle === 'neon-laser') { style.lineWidth = 1.10; style.lineGrain = 0.0; }
    else if (style.lineStyle === 'sterrenstof') { style.lineWidth = 1.25; style.lineGrain = 0.55; }
    else if (style.lineStyle === 'kalligrafie') { style.lineWidth = 1.55; style.lineGrain = 0.48; }
    updateFxUI();
    requestRender();
  }

  function applyFluidPreset(modeId) {
    style.fluidMode = modeId || 'uit';
    const pre = FLUID_PRESETS[style.fluidMode] || FLUID_PRESETS.uit;
    if (pre.enabled) {
      style.fluidStrength = pre.strength;
      style.fluidVorticity = pre.vorticity;
      style.fluidDissipation = pre.dissipation;
      style.fluidBuoyancy = pre.buoyancy;
      style.fluidRefract = pre.refract;
      style.metaFlow = 0.36;
    } else {
      style.metaFlow = 0.0;
    }
    renderer?.resetHistory();
    updateFxUI();
    ensureLoopRunning();
    requestRender();
  }

  homeLineChips.forEach(btn => {
    btn.onclick = () => applyLineStylePreset(btn.dataset.lineStyle);
  });
  homeFluidChips.forEach(btn => {
    btn.onclick = () => applyFluidPreset(btn.dataset.fluidMode);
  });
  if (selLineStyle) selLineStyle.onchange = () => applyLineStylePreset(selLineStyle.value);
  if (slLineWidth) slLineWidth.oninput = () => { style.lineWidth = parseFloat(slLineWidth.value); updateFxUI(); requestRender(); };
  if (slLineGrain) slLineGrain.oninput = () => { style.lineGrain = parseFloat(slLineGrain.value); updateFxUI(); requestRender(); };
  if (slLineFlow) slLineFlow.oninput = () => { style.lineFlow = parseFloat(slLineFlow.value); updateFxUI(); requestRender(); };

  if (selFluidMode) selFluidMode.onchange = () => applyFluidPreset(selFluidMode.value);
  if (slFluidStr) slFluidStr.oninput = () => { style.fluidStrength = parseFloat(slFluidStr.value); updateFxUI(); requestRender(); };
  if (slFluidVort) slFluidVort.oninput = () => { style.fluidVorticity = parseFloat(slFluidVort.value); updateFxUI(); requestRender(); };
  if (slFluidDiss) slFluidDiss.oninput = () => { style.fluidDissipation = parseFloat(slFluidDiss.value); updateFxUI(); requestRender(); };
  if (slFluidBuoy) slFluidBuoy.oninput = () => { style.fluidBuoyancy = parseFloat(slFluidBuoy.value); updateFxUI(); requestRender(); };
  if (slFluidRefr) slFluidRefr.oninput = () => { style.fluidRefract = parseFloat(slFluidRefr.value); updateFxUI(); requestRender(); };
  if (slMetaFlow) slMetaFlow.oninput = () => { style.metaFlow = parseFloat(slMetaFlow.value); updateFxUI(); requestRender(); };
  if (btnFluidClear) btnFluidClear.onclick = () => { renderer?.resetHistory(); requestRender(); };

  function applyMetalPreset(modeId, fromUser = true) {
    style.metalMode = modeId || 'uit';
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

  homeMetalChips.forEach(btn => {
    btn.onclick = () => applyMetalPreset(btn.dataset.metalMode, true);
  });
  if (selMetalMode) selMetalMode.onchange = () => applyMetalPreset(selMetalMode.value, true);
  if (selMetalTex) selMetalTex.onchange = () => { style.metalTexture = selMetalTex.value; if (style.metalMode === 'uit') { style.metalMode = 'smederij'; style.metalAmt = 0.78; userMetalChoice = true; } updateFxUI(); requestRender(); };
  if (slMetalAmt) slMetalAmt.oninput = () => { style.metalAmt = parseFloat(slMetalAmt.value); if (style.metalAmt > 0.01 && style.metalMode === 'uit') { style.metalMode = 'smederij'; userMetalChoice = true; } updateFxUI(); requestRender(); };
  if (slMetalRough) slMetalRough.oninput = () => { style.metalRough = parseFloat(slMetalRough.value); updateFxUI(); requestRender(); };
  if (slMetalContrast) slMetalContrast.oninput = () => { style.metalContrast = parseFloat(slMetalContrast.value); updateFxUI(); requestRender(); };
  if (slMetalGeom) slMetalGeom.oninput = () => { style.metalGeomLink = parseFloat(slMetalGeom.value); updateFxUI(); requestRender(); };
  if (slMetalSpan) slMetalSpan.oninput = () => { style.metalSpan = parseFloat(slMetalSpan.value); updateFxUI(); requestRender(); };
  if (slMetalSpeed) slMetalSpeed.oninput = () => { style.metalSpeed = parseFloat(slMetalSpeed.value); updateFxUI(); requestRender(); };
  if (slMetalScale) slMetalScale.oninput = () => { style.metalScale = parseFloat(slMetalScale.value); updateFxUI(); requestRender(); };
  if (slMetalPhase) slMetalPhase.oninput = () => { style.metalPhase = parseFloat(slMetalPhase.value); updateFxUI(); requestRender(); };

  selQuality.onchange = () => { fx.kwaliteit = selQuality.value; renderer?.setQuality(fx.kwaliteit); requestRender(); };

  document.getElementById('btn-fx-zero').onclick = () => {
    fx = { ...FX_DEFAULTS, gloed: 0.55, kwaliteit: fx.kwaliteit };
    renderer?.resetHistory();
    updateFxUI();
    requestRender();
    saveStatus.textContent = 'Alle Lichtsmidse-factoren staan op nul.';
  };
  document.getElementById('btn-fx-surprise').onclick = () => {
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const w = pick(VERSIES);
    configureerVersie(w, { reset: false, applyWorldDefaults: true });
    const smidse = pick(VERSIES.filter(v => v.cat === 'lichtsmidse'));
    fx = { ...FX_DEFAULTS, ...(smidse.fx || {}), kwaliteit: fx.kwaliteit };
    holo.periferie = pick(['itjing', 'sriyantra', 'girih', 'indrasnet', 'vastu-ring', 'hoysala-ster', 'uit']);
    holo.horizon = pick(['nakshatra', 'tempelhorizon', 'naraka', 'vajra', 'uit']);
    syncHorizonAssets(w);
    updateStudioUI();
    requestRender();
    saveStatus.textContent = `Verrassing: ${w.naam} met ${smidse.naam}`;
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
    btnPause.textContent = paused ? 'Hervat' : 'Pauze';
    if (!paused) ensureLoopRunning();
  };
  btnReplay.onclick = () => {
    elapsed = 0;
    doneSent = false;
    paused = false;
    btnPause.textContent = 'Pauze';
    renderer?.resetHistory();
    ensureLoopRunning();
  };
  btnReset.onclick = () => {
    holo = { ...HOLO_DEFAULTS, toonLogo: !isStudio };
    math = { ...MATH_DEFAULTS };
    mixer = { ...MIXER_DEFAULTS };
    fx = { ...FX_DEFAULTS, kwaliteit: fx.kwaliteit };
    style = { ...STYLE_DEFAULTS };
    userMetalChoice = false;
    document.body.classList.remove('light-paper');
    layerMute.kern = layerMute.hoofd = layerMute.perif = layerMute.horizon = false;
    layerSolo = null;
    customA = null; customB = null; customNeural = null;
    laatsteSefiraId = '';
    configureerVersie(actieveVersie, { reset: false, applyWorldDefaults: true });
    saveStatus.textContent = 'Alles staat weer op de standaard van deze wereld.';
  };
  btnSave.onclick = () => {
    bewaarVoorkeur(actieveVersie.id);
    bewaarHoloInstellingen(holo);
    saveStatus.textContent = `Bewaard: ${actieveVersie.naam} met jouw lagen.`;
  };
  btnRotate.onclick = () => {
    bewaarVoorkeur('rouleer');
    bewaarHoloInstellingen(holo);
    saveStatus.textContent = `Rouleer bewaard over alle ${VERSIES.length} werelden.`;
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

  function setStudioOpen(open, { pulse = false } = {}) {
    studioOpen = open;
    holdLoop = isStudio || studioOpen;
    studioPanel.style.transform = '';
    studioPanel.classList.remove('dragging-sheet');
    studioPanel.classList.toggle('open', studioOpen);
    studioPanel.setAttribute('aria-hidden', String(!studioOpen));
    studioToggle.setAttribute('aria-expanded', String(studioOpen));
    studioToggle.setAttribute('aria-label', studioOpen ? 'Sluit instellingen' : 'Open instellingen');
    studioBackdrop?.classList.toggle('open', studioOpen);
    document.body.classList.toggle('studio-open', studioOpen);
    if (pulse) triggerHamPulse();
    if (studioOpen) ensureLoopRunning();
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
    const ux = clamp(ev.clientX / Math.max(window.innerWidth, 1), 0, 1);
    const uy = clamp(1 - ev.clientY / Math.max(window.innerHeight, 1), 0, 1);
    fluidPointer.dx = clamp((ux - fluidPointer.x) * 28, -2.5, 2.5);
    fluidPointer.dy = clamp((uy - fluidPointer.y) * 28, -2.5, 2.5);
    fluidPointer.x = ux;
    fluidPointer.y = uy;
    fluidPointer.active = Math.hypot(fluidPointer.dx, fluidPointer.dy) > 0.002 || dragActive;

    if (!activePointers.has(ev.pointerId)) {
      pointerTargetX = clamp((ev.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2, -1, 1);
      pointerTargetY = clamp((ev.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2, -1, 1);
      return;
    }
    activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (activePointers.size === 2 && pinchStartDist > 10) {
      const pts = [...activePointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      cam.zoom = clamp(pinchStartZoom * (dist / pinchStartDist), 0.45, 2.6);
      dragMoved = true;
      updateSpaceUI();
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

  stage.addEventListener('wheel', ev => {
    if (!isStudio && !studioOpen) return;
    ev.preventDefault();
    camTween = null;
    const factor = ev.deltaY > 0 ? 0.93 : 1.075;
    cam.zoom = clamp(cam.zoom * factor, 0.45, 2.6);
    updateSpaceUI();
    requestRender();
  }, { passive: false });

  stage.addEventListener('dblclick', () => {
    if (isStudio || studioOpen) startCamTween(CAM_PRESETS.mandala, 720);
  });

  stage.addEventListener('click', () => {
    if (dragMoved) { dragMoved = false; return; }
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
    }
  });

  setStudioOpen(studioOpen);

  // Sla helper op voor externe aansturing (zoals geautomatiseerde test-harness)
  window.__yantraStudio = {
    selectVersion: (id) => {
      const v = vindVersie(id);
      customA = null; customB = null; customNeural = null;
      configureerVersie(v, { reset: false, applyWorldDefaults: true });
      setHomeMenuOpen(false);
    },
    setStudioOpen,
    setHomeMenuOpen,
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
      updateFxUI();
      tekenFrame(elapsed, 0.016);
    },
    setStyle: (s) => {
      if (s.lineStyle !== undefined) applyLineStylePreset(s.lineStyle);
      if (s.fluidMode !== undefined) applyFluidPreset(s.fluidMode);
      if (s.metalMode !== undefined) applyMetalPreset(s.metalMode, true);
      Object.assign(style, s);
      document.body.classList.toggle('light-paper', style.lineStyle === 'sumi-inkt');
      updateFxUI();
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
  valSymN.textContent = math.symOverride >= 3 ? `${math.symOverride}-voudig` : 'Wereld';
  slPhi.value = String(math.phi);
  const phiTag = Math.abs(math.phi - 1.618) < 0.01 ? ' (φ)'
               : Math.abs(math.phi - 1.414) < 0.01 ? ' (√2)'
               : Math.abs(math.phi - 1.732) < 0.01 ? ' (√3)'
               : Math.abs(math.phi - 2.718) < 0.015 ? ' (e)' : '';
  valPhi.textContent = math.phi.toFixed(3) + phiTag;
  slCurv.value = String(math.curvature);
  valCurv.textContent = math.curvature < -0.04 ? `${math.curvature.toFixed(2)} · Hyperbolisch H³`
                      : math.curvature > 0.04 ? `+${math.curvature.toFixed(2)} · Sferisch S³`
                      : '0.00 · Euclidisch';
  slAlpha.value = String(math.dimAlpha);
  valAlpha.textContent = math.dimAlpha.toFixed(2);
  slHp.value = String(math.harmonicP); valHp.textContent = String(math.harmonicP);
  slHq.value = String(math.harmonicQ); valHq.textContent = String(math.harmonicQ);
  slRec.value = String(math.recursion); valRec.textContent = String(math.recursion);
  slGa.value = String(math.goldenAngle); valGa.textContent = math.goldenAngle.toFixed(1) + '°';
  slPclock.value = String(math.primeClock); valPclock.textContent = math.primeClock.toFixed(2) + '×';
}

function updateSpaceUI() {
  slOrbit.value = String(cam.orbitSpeed); valOrbit.textContent = Math.round(cam.orbitSpeed * 100) + '%';
  slZoom.value = String(cam.zoom); valZoom.textContent = cam.zoom.toFixed(2) + '×';
  slPersp.value = String(cam.persp); valPersp.textContent = Math.round(cam.persp * 100) + '%';
  slRelief.value = String(cam.relief); valRelief.textContent = Math.round(cam.relief * 100) + '%';
  slDof.value = String(cam.dof); valDof.textContent = Math.round(cam.dof * 100) + '%';
  slFocus.value = String(cam.focusZ); valFocus.textContent = Math.round(cam.focusZ * 100) + '%';
  slHyperW.value = String(cam.hyperW); valHyperW.textContent = Math.round(cam.hyperW * 100) + '%';
  selHplane.value = cam.hyperPlane;
  chkDimFlow.checked = cam.dimFlow;
  slParallax.value = String(holo.parallax); valParallax.textContent = Math.round(holo.parallax * 100) + '%';
  if (btnHudOrbit) btnHudOrbit.classList.toggle('active', cam.orbitSpeed > 0.05);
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
  slFxKal.value = String(fx.caleidoscoop); valFxKal.textContent = fx.caleidoscoop >= 2 ? `${fx.caleidoscoop}×` : 'Uit';
  slFxTorsie.value = String(fx.torsie); valFxTorsie.textContent = `${fx.torsie}°`;
  slFxVortex.value = String(fx.vortex); valFxVortex.textContent = Math.round(fx.vortex * 100) + '%';
  slFxEchos.value = String(fx.echos); valFxEchos.textContent = String(fx.echos);
  slFxEschaal.value = String(fx.echoSchaal); valFxEschaal.textContent = fx.echoSchaal.toFixed(2) + '×';
  slFxGloed.value = String(fx.gloed); valFxGloed.textContent = Math.round(fx.gloed * 100) + '%';
  selQuality.value = fx.kwaliteit;

  // Lijnkarakter & Fluid Dynamics UI synchroniseren (Hoofdmenu + Sri Yantra Settings)
  homeLineChips.forEach(btn => {
    const on = btn.dataset.lineStyle === style.lineStyle;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  homeFluidChips.forEach(btn => {
    const on = btn.dataset.fluidMode === style.fluidMode;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  if (selLineStyle) selLineStyle.value = style.lineStyle;
  if (slLineWidth) { slLineWidth.value = String(style.lineWidth); valLineWidth.textContent = style.lineWidth.toFixed(2) + '×'; }
  if (slLineGrain) { slLineGrain.value = String(style.lineGrain); valLineGrain.textContent = Math.round(style.lineGrain * 100) + '%'; }
  if (slLineFlow) { slLineFlow.value = String(style.lineFlow); valLineFlow.textContent = Math.round(style.lineFlow * 100) + '%'; }
  if (selFluidMode) selFluidMode.value = style.fluidMode;
  if (slFluidStr) { slFluidStr.value = String(style.fluidStrength); valFluidStr.textContent = Math.round(style.fluidStrength * 100) + '%'; }
  if (slFluidVort) { slFluidVort.value = String(style.fluidVorticity); valFluidVort.textContent = String(Math.round(style.fluidVorticity)); }
  if (slFluidDiss) { slFluidDiss.value = String(style.fluidDissipation); valFluidDiss.textContent = (style.fluidDissipation * 100).toFixed(1) + '%'; }
  if (slFluidBuoy) { slFluidBuoy.value = String(style.fluidBuoyancy); valFluidBuoy.textContent = (style.fluidBuoyancy >= 0 ? '+' : '') + style.fluidBuoyancy.toFixed(2); }
  if (slFluidRefr) { slFluidRefr.value = String(style.fluidRefract); valFluidRefr.textContent = Math.round(style.fluidRefract * 100) + '%'; }
  if (slMetaFlow) { slMetaFlow.value = String(style.metaFlow); valMetaFlow.textContent = Math.round(style.metaFlow * 100) + '%'; }

  homeMetalChips.forEach(btn => {
    const on = btn.dataset.metalMode === style.metalMode;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  if (selMetalMode) selMetalMode.value = style.metalMode;
  if (selMetalTex) selMetalTex.value = style.metalTexture;
  if (slMetalAmt) { slMetalAmt.value = String(style.metalAmt); valMetalAmt.textContent = Math.round(style.metalAmt * 100) + '%'; }
  if (slMetalRough) { slMetalRough.value = String(style.metalRough); valMetalRough.textContent = Math.round(style.metalRough * 100) + '%'; }
  if (slMetalContrast) { slMetalContrast.value = String(style.metalContrast); valMetalContrast.textContent = style.metalContrast.toFixed(2) + '×'; }
  if (slMetalGeom) { slMetalGeom.value = String(style.metalGeomLink); valMetalGeom.textContent = Math.round(style.metalGeomLink * 100) + '%'; }
  if (slMetalSpan) { slMetalSpan.value = String(style.metalSpan); valMetalSpan.textContent = Math.round(style.metalSpan * 100) + '%'; }
  if (slMetalSpeed) { slMetalSpeed.value = String(style.metalSpeed); valMetalSpeed.textContent = style.metalSpeed.toFixed(2) + '×'; }
  if (slMetalScale) { slMetalScale.value = String(style.metalScale); valMetalScale.textContent = style.metalScale.toFixed(2) + '×'; }
  if (slMetalPhase) { slMetalPhase.value = String(style.metalPhase); valMetalPhase.textContent = Math.round(style.metalPhase) + '°'; }

  const fxActive = fx.nalicht > 0 || fx.zwaarte > 0 || fx.dispersie > 0 || fx.iridescentie > 0 ||
                   fx.caustics > 0 || fx.klank > 0 || fx.inversie > 0 || fx.caleidoscoop >= 2 ||
                   fx.torsie > 0 || fx.vortex > 0 || fx.echos > 0 ||
                   style.lineStyle !== 'nalicht' || style.fluidMode !== 'uit' ||
                   (style.metalMode !== 'uit' && style.metalAmt > 0.01);
  document.querySelector('[data-tab="smidse"]')?.classList.toggle('modified', fxActive);
}

function updateStudioUI() {
  const eff = resolveEffectiveLayers(actieveVersie);
  const catObj = CATEGORIEEN.find(c => c.id === actieveVersie.cat) || CATEGORIEEN[0];
  spCatKicker.textContent = `${catObj.naam.toUpperCase()} · ${VERSIES.length} WERELDEN`;
  spWorldTitle.textContent = actieveVersie.naam;
  if (viewerTitle) viewerTitle.textContent = actieveVersie.naam;
  const kernTxt = eff.kern === 'uit' ? 'Geen kern' : eff.kern === 'bindu' ? 'Bindu' : vindSefira(eff.kern).naam;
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

  selSefira.value = holo.kern;
  chkBliksem.checked = holo.bliksem;
  chkLogo.checked = holo.toonLogo;
  selPerif.value = holo.periferie;
  selHorizon.value = holo.horizon;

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

  updateMathUI();
  updateSpaceUI();
  updateFxUI();
}

// =========================================================================
// RAF LOOP & DIRECTE INVALIDATIE (ook in pauze of ?t=!)
// =========================================================================
let renderPending = false;
function requestRender() {
  if (singleFrameMode || !loopRunning) {
    if (!renderPending) {
      renderPending = true;
      requestAnimationFrame(() => {
        renderPending = false;
        stepCamTween(performance.now());
        tekenFrame(elapsed, 0.016);
      });
    }
  }
}

function ensureLoopRunning() {
  if (singleFrameMode || loopRunning) return;
  loopRunning = true;
  lastNow = 0;
  raf = requestAnimationFrame(loop);
}

function loop(now) {
  if (document.hidden) {
    lastNow = now;
    raf = requestAnimationFrame(loop);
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
  wasm = await laadRustWasmEngine('nalicht_engine.wasm');
  metrics.mode = renderer && wasm ? 'rust-wasm+webgl2' : 'fallback';
  configureerVersie(actieveVersie, { reset: true, applyWorldDefaults: true });
  try { await document.fonts.load('400 32px Bodoni'); } catch {}

  const fixedT = params.has('t') ? parseFloat(params.get('t')) : NaN;
  if (Number.isFinite(fixedT)) {
    singleFrameMode = true;
    const eff = resolveEffectiveLayers(actieveVersie);
    const th = bepaalHorizonBestand(eff.horizon);
    await Promise.all([
      eff.horizon === 'schilderij' ? laadSchilderij() : Promise.resolve(),
      th ? laadThangka(th) : Promise.resolve(),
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

  ensureLoopRunning();
}

window.addEventListener('beforeunload', () => {
  cancelAnimationFrame(raf);
  ambientBridge.destroy();
  renderer?.destroy();
});

start();
