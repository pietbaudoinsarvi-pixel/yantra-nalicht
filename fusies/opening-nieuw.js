// Identity Opening Studio & Hiërarchisch Hologram Engine
// Combineert:
// - Laag 0 (Kern): Etz Chaim (10 Sefirot + Da'at, 22 Paden, Bliksemschicht) + Vesica I-oog
// - Laag 1 (Binnenring): 24 levende hoogdimensionale yantras + 4D Clifford-duoprisma
// - Laag 2 (Periferie): 4 legendarische geometrieën (I Tjing Q6, Sri Yantra, Isfahan Girih, Indra's Net)
// - Laag 3 (Horizon): Tibetaanse Thangka meesterwerken (Sobel bladgoud) of Licht-wordt-Verf

import { YANTRAS, maakBuffer, bouwYantra, bouwSynapsen, bouwDuoprisma, morphYantras } from './yantras-kern.js';
import { VERSIES, PALETTEN, KOSMOS_PAREN, kiesKosmosPaar, vindVersie } from './versies.js';
import { SEFIROT, BLIKSEM_VOLGORDE, vindSefira, bouwSefiraBoom } from './sefirot-data.js';
import { bouwITjingQ6, bouwSriYantra, bouwGirihKoepel, bouwIndrasNet } from './legendarisch.js';
import { maakNeuralRenderer } from './neural-renderer.js';

const params = new URLSearchParams(location.search);
const isStudio = params.get('studio') === '1' || window.parent === window;
const reduced = params.get('beweging') === 'uit' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const PREF_KEY = 'identity:opening-versie';
const HOLO_KEY = 'identity:opening-hologram';
const ROT_KEY = 'identity:opening-rotatie';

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

// Standaard Hologram-instellingen (volledig bij te stellen en op te slaan)
const HOLO_DEFAULTS = {
  sefira: 'tiferet',
  bliksem: false,
  periferie: 'itjing',      // 'itjing' | 'sriyantra' | 'girih' | 'indrasnet' | 'alle4' | 'uit'
  horizon: 'naraka',        // 'naraka' | 'vajra' | 'schilderij' | 'uit'
  wSefirot: 1.08,
  wYantra: 0.86,
  wPerif: 0.96,
  wHorizon: 0.74,
  parallax: 0.65,
  tempo: 1.0,
  toonLogo: true,
};

function leesHoloInstellingen() {
  const cfg = { ...HOLO_DEFAULTS };
  try {
    const raw = localStorage.getItem(HOLO_KEY);
    if (raw) Object.assign(cfg, JSON.parse(raw));
  } catch {}
  if (params.get('sefira')) cfg.sefira = params.get('sefira');
  if (params.get('periferie')) cfg.periferie = params.get('periferie');
  if (params.get('horizon')) cfg.horizon = params.get('horizon');
  if (params.get('bliksem') === '1') cfg.bliksem = true;
  if (params.get('logo') === '0') cfg.toonLogo = false;
  return cfg;
}
function bewaarHoloInstellingen(cfg) {
  try { localStorage.setItem(HOLO_KEY, JSON.stringify(cfg)); } catch {}
}

function leesVoorkeur() {
  try { return localStorage.getItem(PREF_KEY) || 'hologram'; } catch { return 'hologram'; }
}
function bewaarVoorkeur(val) {
  try { localStorage.setItem(PREF_KEY, val); } catch {}
}
function volgendeRotatie(lengte) {
  try {
    const n = Number(localStorage.getItem(ROT_KEY) || '0');
    localStorage.setItem(ROT_KEY, String((n + 1) % 10000));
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
    return vindVersie(lijst[volgendeRotatie(lijst.length)]);
  }
  return vindVersie(pref);
}

let holo = leesHoloInstellingen();
let actieveVersie = resolveStartVersie(gekozenPref);
let kosmosIdx = volgendeRotatie(KOSMOS_PAREN.length);
let customA = null;
let customB = null;
let customNeural = null;

// Zachte muis / touch + kosmische ademhaling parallax voor het 4-laags hologram
let pointerTargetX = 0;
let pointerTargetY = 0;
let parallaxX = 0;
let parallaxY = 0;
function updatePointerTarget(ev) {
  pointerTargetX = clamp((ev.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2, -1, 1);
  pointerTargetY = clamp((ev.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2, -1, 1);
}
window.addEventListener('pointermove', updatePointerTarget, { passive: true });
window.addEventListener('pointerdown', ev => {
  if (ev.pointerType === 'touch' && !studioOpen) updatePointerTarget(ev);
}, { passive: true });
window.addEventListener('pointerup', ev => {
  if (ev.pointerType === 'touch') {
    pointerTargetX = 0;
    pointerTargetY = 0;
  }
}, { passive: true });
window.addEventListener('pointercancel', () => {
  pointerTargetX = 0;
  pointerTargetY = 0;
}, { passive: true });
window.addEventListener('pointerleave', () => {
  pointerTargetX = 0;
  pointerTargetY = 0;
});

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

// Meet SVG-padlengtes voor exacte stroke-dashoffset lichttekening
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

// WebGL2 Renderer + buffers
const renderer = maakNeuralRenderer(canvas);
const bufA = maakBuffer();
const bufB = maakBuffer();
const bufC = maakBuffer();
const bufSyn = maakBuffer();
const bufDuo = maakBuffer();
const bufMorph = maakBuffer();
const bufTree = maakBuffer();
const bufPerif = maakBuffer();

// Preload Piet's eigen schilderij en 16-bit groeikaart alleen wanneer nodig (met promise-deduplicatie)
let paintingLoaded = false;
let paintingPromise = null;
function laadSchilderij() {
  if (!renderer || paintingLoaded) return Promise.resolve();
  if (paintingPromise) return paintingPromise;
  paintingPromise = (async () => {
    try {
      const img = new Image();
      img.src = 'schilderij-1280.webp';
      const [mapRes] = await Promise.all([
        fetch('groeikaart.r16'),
        img.decode(),
      ]);
      if (!mapRes.ok) return;
      const raw = await mapRes.arrayBuffer();
      if (raw.byteLength === 1672 * 941 * 2) {
        renderer.uploadPainting(img, new Uint16Array(raw), 1672, 941);
        paintingLoaded = true;
      }
    } catch {}
  })();
  return paintingPromise;
}

const thangkaCache = new Map();
let gewensteThangka = null;
async function laadThangka(bestand) {
  if (!renderer || !bestand) return;
  gewensteThangka = bestand;
  if (thangkaCache.has(bestand)) {
    renderer.uploadThangka(bestand, thangkaCache.get(bestand));
    return;
  }
  try {
    const img = new Image();
    img.src = bestand;
    await img.decode();
    thangkaCache.set(bestand, img);
    if (gewensteThangka === bestand) renderer.uploadThangka(bestand, img);
  } catch {}
}

function bepaalHorizonBestand(v) {
  if (v.id === 'hologram') {
    if (holo.horizon === 'naraka') return 'tibet_naraka_tijger.webp';
    if (holo.horizon === 'vajra') return 'tibet_mandala_vuur.webp';
    return null;
  }
  return v.thangka || null;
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

let actiefPalet = pasPaletToe(actieveVersie.palet);
let studioOpen = isStudio && !isCompactViewport();
let paused = false;
let elapsed = 0;
let lastNow = 0;
let doneSent = false;
let beeldSent = false;
let raf = 0;
let holdLoop = isStudio;

const metrics = (window.opstartMeting = {
  versie: actieveVersie.id,
  mode: renderer ? 'webgl2-neural' : 'fallback',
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

function actieveSefiraOpTijd(t) {
  if (holo.bliksem) {
    const idx = Math.floor((t * 0.46) % BLIKSEM_VOLGORDE.length);
    return vindSefira(BLIKSEM_VOLGORDE[idx]);
  }
  return vindSefira(holo.sefira);
}

const PERIF_LABELS = {
  itjing: 'I TJING Q6',
  sriyantra: 'SRI YANTRA',
  girih: 'GIRIH-KOEPEL',
  indrasnet: "INDRA'S NET",
  alle4: 'ALLE 4 LEGENDARISCH',
  uit: 'GEEN PERIFERIE',
};

const HORIZON_LABELS = {
  naraka: 'NARAKA & TIJGER',
  vajra: 'VAJRA MANDALA',
  schilderij: 'LICHT WORDT VERF',
  uit: 'PURE KOSMOS',
};

function bouwMetaTag(versie, t = 0) {
  if (customA && customB) {
    const ya = YANTRAS[customA - 1], yb = YANTRAS[customB - 1];
    return `VRIJE FUSIE · ${ya.name.toUpperCase()} (${ya.dim}) × ${yb.name.toUpperCase()} (${yb.dim})`;
  }
  if (versie.id === 'hologram') {
    const s = actieveSefiraOpTijd(t);
    return `HOLOGRAM · ${s.nummer} ${s.naam.toUpperCase()} (${s.hebreeuws}) · ${PERIF_LABELS[holo.periferie] || 'I TJING'} · ${HORIZON_LABELS[holo.horizon] || 'HORIZON'}`;
  }
  if (versie.id === 'sefirot') {
    const s = actieveSefiraOpTijd(t);
    return `ETZ CHAIM · ${s.nummer} ${s.naam.toUpperCase()} (${s.hebreeuws}) · ${s.betekenis.toUpperCase()} · ${s.wereld.toUpperCase()}`;
  }
  if (versie.id === 'kosmos24') {
    const paar = kiesKosmosPaar(kosmosIdx);
    return `KOSMOS 24 · ${paar.naam.toUpperCase()} · #${paar.a} × #${paar.b}`;
  }
  return versie.tag;
}

function configureerVersie(versie, { reset = true } = {}) {
  actieveVersie = versie;
  metrics.versie = versie.id;
  stage.dataset.versie = versie.id;
  let palBron = versie.palet;
  if (versie.id === 'kosmos24') {
    palBron = kiesKosmosPaar(kosmosIdx).palet;
  } else if (versie.id === 'sefirot' || versie.id === 'hologram') {
    const s = actieveSefiraOpTijd(reset ? 0 : elapsed);
    palBron = {
      ...s.palet,
      colS: versie.id === 'hologram' ? [0.98, 0.88, 0.56] : s.palet.colS,
      logoAccent: s.palet.accent,
      eColors: ['#fffaf0', s.palet.accent, '#78d4ff'],
    };
  }
  actiefPalet = pasPaletToe(palBron);
  tagEl.textContent = bouwMetaTag(versie, reset ? 0 : elapsed);
  const thangkaBestand = bepaalHorizonBestand(versie);
  if (thangkaBestand) laadThangka(thangkaBestand);
  if (versie.usesPainting || (versie.id === 'hologram' && holo.horizon === 'schilderij')) laadSchilderij();
  if (reset) {
    elapsed = 0;
    doneSent = false;
    metrics.done = false;
    metrics.phases = [];
  }
  updateStudioUI();
}

function bouwLegendarischeLaag(soort, simT, outBuf, { peripheryMode = false, weight = 1.0 } = {}) {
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
  if (!holo.toonLogo && (actieveVersie.id === 'hologram' || actieveVersie.id === 'sefirot' || isStudio)) {
    brandEl.style.opacity = '0';
    tagEl.style.opacity = String(smooth((t - 0.5) / 0.8) * 0.78);
    return;
  }

  // Logo-choreografie: tekent zichzelf strak en sacraal in de laatste 3.8s
  const eyeStart = duur * 0.44;
  const eyeProg = smooth((t - eyeStart) / 1.35);
  const irisProg = smooth((t - (eyeStart + 0.45)) / 0.95);
  const iProg = smooth((t - (eyeStart + 0.85)) / 0.72);
  const wordProg = smooth((t - (eyeStart + 1.25)) / 0.85);
  const satProg = smooth((t - (eyeStart + 1.35)) / 0.45);
  const chitProg = smooth((t - (eyeStart + 1.52)) / 0.45);
  const anandaProg = smooth((t - (eyeStart + 1.70)) / 0.48);
  const tagProg = smooth((t - (eyeStart + 1.95)) / 0.65);

  const logoVisible = eyeProg > 0.001;
  brandEl.style.opacity = logoVisible ? '1' : '0';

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

  tagEl.style.opacity = String(tagProg * 0.72);
}

let laatsteSefiraId = '';

function tekenFrame(t) {
  const v = actieveVersie;
  const duur = v.duur;
  const u = clamp(t / duur);

  if (u < 0.22) setPhase('bindu');
  else if (u < 0.50) setPhase('fusie');
  else if (u < 0.74) setPhase('synthese');
  else if (u < 0.96) setPhase('hold');
  else setPhase('done');

  // Kosmische ademhaling + vloeiende muis-parallax
  const breathX = Math.sin(t * 0.34) * 0.24;
  const breathY = Math.cos(t * 0.26) * 0.20;
  parallaxX += ((pointerTargetX + breathX) - parallaxX) * 0.08;
  parallaxY += ((pointerTargetY + breathY) - parallaxY) * 0.08;
  const pAmp = holo.parallax;

  let idA = customA || v.yantraA;
  let idB = customB || v.yantraB;
  let symOrder = v.symOrder;
  let neuralSeed = v.neuralSeed;
  let neuralAmt = customNeural !== null ? customNeural : v.neuralAmt;
  let sharpMix = v.sharpMix;
  let paintReveal = 0;
  let paintStrength = 0;
  let thangkaReveal = 0;
  let thangkaStrength = 0;
  let thangkaEdgeFire = 0;
  let thangkaPeriphery = 0;
  let hasRichBg = Boolean(v.usesPainting || v.thangka);
  let restDisk = smooth((t - duur * 0.40) / 1.35) * (hasRichBg ? 0.86 : 0.70);
  if (!holo.toonLogo && (v.id === 'hologram' || v.id === 'sefirot' || isStudio)) restDisk = 0;
  const restRadiusCss = Math.min(window.innerWidth, window.innerHeight) < 620
    ? (hasRichBg ? 164 : 148)
    : (hasRichBg ? 236 : 208);
  let exposure = 1.0;
  let binduGlow = smooth(t / 0.55) * (1 - smooth((t - 1.2) / 1.4));

  if (v.id === 'kosmos24' && !customA && !customB) {
    const paar = kiesKosmosPaar(kosmosIdx);
    idA = paar.a;
    idB = paar.b;
    symOrder = paar.sym;
    neuralSeed = v.neuralSeed + kosmosIdx * 0.07;
  }

  const simT = t * 0.85 * holo.tempo;
  const revealA = 0.08 + 1.55 * easeOutCubic(clamp(t / 2.2));
  const revealB = 0.05 + 1.55 * easeOutCubic(clamp((t - 0.85) / 2.3));
  const weightA = smooth(t / 0.75);
  const weightB = smooth((t - 0.70) / 1.15);

  bufA.segCount = 0; bufA.cirCount = 0;
  bufB.segCount = 0; bufB.cirCount = 0;
  bufSyn.segCount = 0; bufSyn.cirCount = 0;
  bufDuo.segCount = 0; bufDuo.cirCount = 0;
  bufTree.segCount = 0; bufTree.cirCount = 0;
  bufPerif.segCount = 0; bufPerif.cirCount = 0;

  // Hiërarchische render-configuratie per laag (parallax + schaal)
  let useHierarchy = false;

  if (v.id === 'hologram' && !customA && !customB) {
    // =====================================================================
    // TOTAAL HIËRARCHISCH HOLOGRAM (4 dieptelagen met live parallax!)
    // Laag 0 (Kern):       Etz Chaim Sefirot Tree of Life (scherpst, midden)
    // Laag 1 (Binnenring): Actieve Sefira's Yantra A + 4D Clifford Duoprisma
    // Laag 2 (Periferie):  Legendarische geometrie (I Tjing / Sri Yantra / Girih / Indra / Alle 4)
    // Laag 3 (Horizon):    Tibetaanse Thangka of Schilderij, radiaal naar de rand!
    // =====================================================================
    useHierarchy = true;
    const s = actieveSefiraOpTijd(t);
    if (s.id !== laatsteSefiraId) {
      laatsteSefiraId = s.id;
      actiefPalet = pasPaletToe({
        ...s.palet,
        colS: [1.0, 0.89, 0.58],
        logoAccent: s.palet.accent,
        eColors: ['#fffaf0', s.palet.accent, '#78d4ff'],
      });
      tagEl.textContent = bouwMetaTag(v, t);
    }
    symOrder = s.symOrder;
    neuralSeed = s.neuralSeed;
    sharpMix = s.sharpMix;

    // Laag 0: Sefirot Kern (Etz Chaim)
    if (holo.wSefirot > 0.01) {
      const bliksemVoortgang = holo.bliksem ? ((t * 0.46) % BLIKSEM_VOLGORDE.length) / (BLIKSEM_VOLGORDE.length - 1) : 1.0;
      bouwSefiraBoom(s.id, simT * 0.9, bufTree, {
        bliksemVoortgang,
        scale: 0.91,
        weight: 1.08 * holo.wSefirot * weightA,
      });
    }

    // Laag 1: Actieve Sefira's Yantras + 4D Clifford Duoprisma
    if (holo.wYantra > 0.01) {
      bouwYantra(s.yantraA, simT * 0.78, bufA, { rot: simT * 0.035, scale: 0.92, weight: 0.58 * holo.wYantra * weightA });
      bouwYantra(s.yantraB, simT * 0.72, bufC, { rot: -simT * 0.03, scale: 0.88, weight: 0.52 * holo.wYantra * weightB });
      bouwDuoprisma(bufA, bufC, bufDuo, { tau: 0.40 + simT * 0.14, nA: 14, nB: 10, weight: 0.065 * holo.wYantra * weightB });
    }

    // Laag 2: Legendarische Periferie (open kern zodat Sefirot altijd domineren!)
    if (holo.wPerif > 0.01 && holo.periferie !== 'uit') {
      bouwLegendarischeLaag(holo.periferie, simT * 0.85, bufPerif, {
        peripheryMode: true,
        weight: 0.64 * holo.wPerif * weightB,
      });
    }

    // Laag 3: Buitenste Horizon (Tibetaans Thangka of Piet's schilderij, radiaal vervaagd in kern!)
    thangkaPeriphery = 1.0;
    if (holo.horizon === 'naraka' || holo.horizon === 'vajra') {
      thangkaReveal = smooth((t - 0.9) / 3.0);
      thangkaStrength = 0.95 * holo.wHorizon * smooth((t - 1.1) / 2.4);
      thangkaEdgeFire = 1.15 * holo.wHorizon;
    } else if (holo.horizon === 'schilderij') {
      paintReveal = smooth((t - 1.2) / 2.6);
      paintStrength = 0.92 * holo.wHorizon * smooth((t - 1.2) / 2.0);
    }

    // Zachte fluwelen rustzone alleen wanneer het logo zichtbaar is (zodat Sefirot er prachtig achter gloeit!)
    restDisk = holo.toonLogo ? smooth((t - duur * 0.42) / 1.35) * 0.56 : 0;
    exposure = 0.88 - 0.10 * thangkaStrength;
  } else if (v.id === 'sefirot' && !customA && !customB) {
    // Pure Etz Chaim · Sefirot animatie in Identity
    const s = actieveSefiraOpTijd(t);
    if (s.id !== laatsteSefiraId) {
      laatsteSefiraId = s.id;
      actiefPalet = pasPaletToe({
        ...s.palet,
        logoAccent: s.palet.accent,
        eColors: ['#fffaf0', s.palet.accent, '#78d4ff'],
      });
      tagEl.textContent = bouwMetaTag(v, t);
    }
    symOrder = s.symOrder;
    neuralSeed = s.neuralSeed;
    sharpMix = s.sharpMix;
    const bliksemVoortgang = holo.bliksem ? ((t * 0.46) % BLIKSEM_VOLGORDE.length) / (BLIKSEM_VOLGORDE.length - 1) : 1.0;
    bouwYantra(s.yantraA, simT * 0.78, bufA, { rot: simT * 0.035, scale: 0.98, weight: 0.66 * holo.wYantra * weightA });
    bouwYantra(s.yantraB, simT * 0.72, bufB, { rot: -simT * 0.03, scale: 0.92, weight: 0.62 * holo.wYantra * weightB });
    bouwDuoprisma(bufA, bufB, bufDuo, { tau: 0.40 + simT * 0.14, nA: 14, nB: 10, weight: 0.07 * weightB });
    bouwSefiraBoom(s.id, simT * 0.9, bufTree, { bliksemVoortgang, scale: 0.88, weight: 0.95 * holo.wSefirot * weightA });
    restDisk = holo.toonLogo ? smooth((t - duur * 0.42) / 1.35) * 0.58 : 0;
    exposure = 0.88;
  } else if (v.id === 'itjing' && !customA && !customB) {
    // Standalone 1: I Tjing · 64 Hexagrammen + 6D Hyperkubus Q6
    bouwITjingQ6(simT * 0.95, bufA, { scale: 0.98, weight: 0.92 * weightA, includeCube: true, ringOnly: false });
    bouwYantra(15, simT * 0.55, bufB, { rot: -simT * 0.025, scale: 0.82, weight: 0.44 * weightB });
    bouwSynapsen(bufA, bufB, bufSyn, { maxBruggen: 80, maxDist: 0.18, weight: 0.13 * weightB });
    exposure = 0.90;
  } else if (v.id === 'sriyantra' && !customA && !customB) {
    // Standalone 2: Exacte Sri Yantra / Meru Chakra
    bouwSriYantra(simT * 0.95, bufA, { scale: 0.97, weight: 0.95 * weightA, includeBhupura: true, peripheryMode: false });
    bouwYantra(1, simT * 0.68, bufB, { rot: simT * 0.025, scale: 0.86, weight: 0.46 * weightB });
    bouwSynapsen(bufA, bufB, bufSyn, { maxBruggen: 75, maxDist: 0.18, weight: 0.12 * weightB });
    exposure = 0.92;
  } else if (v.id === 'girih' && !customA && !customB) {
    // Standalone 3: Isfahan · Perzische Shamsa & Girih Quasi-Kristalkoepel
    bouwGirihKoepel(simT * 0.92, bufA, { scale: 0.99, weight: 0.86 * weightA, peripheryMode: false });
    bouwYantra(13, simT * 0.62, bufB, { rot: -simT * 0.02, scale: 0.90, weight: 0.44 * weightB });
    bouwSynapsen(bufA, bufB, bufSyn, { maxBruggen: 85, maxDist: 0.18, weight: 0.12 * weightB });
    exposure = 0.86;
  } else if (v.id === 'indrasnet' && !customA && !customB) {
    // Standalone 4: Indra's Net (Avatamsaka Sutra juwelen-hologram)
    bouwIndrasNet(simT * 0.95, bufA, { scale: 0.98, weight: 0.94 * weightA, peripheryMode: false });
    bouwYantra(4, simT * 0.66, bufB, { rot: -simT * 0.03, scale: 0.92, weight: 0.56 * weightB });
    bouwSynapsen(bufA, bufB, bufSyn, { maxBruggen: 95, maxDist: 0.20, weight: 0.14 * weightB });
    exposure = 0.92;
  } else if (v.id === 'naraka' && !customA && !customB) {
    const ringMix = smooth((t - 2.4) / 1.6);
    bouwYantra(1, simT * 0.88, bufA, { rot: simT * 0.04, scale: 1.02, weight: 0.76 * weightA });
    bouwYantra(15, simT * 0.62, bufB, { rot: -simT * 0.03, scale: 0.94, weight: (1 - ringMix * 0.42) * 0.64 * weightB });
    if (ringMix > 0.02) {
      bouwYantra(4, simT * 0.75, bufB, { rot: simT * 0.035, scale: 0.96, weight: ringMix * 0.56, append: true });
    }
    bouwDuoprisma(bufA, bufB, bufDuo, { tau: 0.40 + simT * 0.16, nA: 16, nB: 12, weight: 0.09 * weightB });
    bouwSynapsen(bufA, bufB, bufSyn, { maxBruggen: 100, maxDist: 0.22, weight: 0.16 * weightB });
    thangkaReveal = smooth((t - 1.1) / 3.4);
    thangkaStrength = 0.90 * smooth((t - 1.4) / 2.6);
    thangkaEdgeFire = 1.18;
    exposure = 0.94 - 0.14 * thangkaStrength;
  } else if (v.id === 'vajra' && !customA && !customB) {
    const hypMix = smooth((t - 2.5) / 1.6);
    bouwYantra(16, simT * 0.72, bufA, { rot: simT * 0.035, scale: 1.02, weight: 0.68 * weightA });
    bouwYantra(19, simT * 0.80, bufB, { rot: -simT * 0.04, scale: 0.92, weight: (1 - hypMix * 0.35) * 0.68 * weightB });
    if (hypMix > 0.02) {
      bouwYantra(13, simT * 0.70, bufB, { rot: simT * 0.025, scale: 0.95, weight: hypMix * 0.45, append: true });
    }
    bouwDuoprisma(bufA, bufB, bufDuo, { tau: 0.35 + simT * 0.15, nA: 16, nB: 12, weight: 0.09 * weightB });
    bouwSynapsen(bufA, bufB, bufSyn, { maxBruggen: 100, maxDist: 0.22, weight: 0.16 * weightB });
    thangkaReveal = smooth((t - 1.1) / 3.4);
    thangkaStrength = 0.88 * smooth((t - 1.4) / 2.6);
    thangkaEdgeFire = 1.15;
    exposure = 0.92 - 0.14 * thangkaStrength;
  } else if (v.id === 'hypertorus' && !customA && !customB) {
    const seq = v.morphSeq;
    const segLen = 2.05;
    const idxFloat = (simT * 0.82) / segLen;
    const i0 = Math.floor(idxFloat) % seq.length;
    const i1 = (i0 + 1) % seq.length;
    const frac = idxFloat - Math.floor(idxFloat);
    bouwYantra(seq[i0], simT, bufC, { rot: simT * 0.06, scale: 0.98, weight: 0.56 * weightA });
    bouwYantra(seq[i1], simT + 0.4, bufMorph, { rot: -simT * 0.05, scale: 0.98, weight: 0.56 * weightA });
    morphYantras(bufC, bufMorph, smooth(clamp((frac - 0.25) / 0.55)), bufA);
    bouwYantra(idB, simT * 0.9, bufB, { rot: -simT * 0.08, scale: 0.92, weight: 0.64 * weightB });
    bouwDuoprisma(bufA, bufB, bufDuo, { tau: 0.55 + simT * 0.22, nA: 15, nB: 12, weight: 0.07 * weightB });
    exposure = 0.78;
  } else if (v.id === 'oogwording' && !customA && !customB) {
    const splitMix = smooth((t - 2.3) / 1.4);
    bouwYantra(20, simT * 0.95, bufA, { rot: simT * 0.04, scale: 1.04, weight: 0.76 * weightA });
    if (splitMix < 0.98) {
      bouwYantra(3, simT * 0.85, bufB, { rot: -simT * 0.05, scale: 0.94, weight: (1 - splitMix * 0.55) * 0.64 * weightB });
    }
    if (splitMix > 0.02) {
      bouwYantra(21, simT * 0.9, bufB, { rot: simT * 0.03, scale: 0.98, weight: splitMix * 0.68, append: splitMix < 0.98 });
    }
    bouwDuoprisma(bufA, bufB, bufDuo, { tau: 0.42 + simT * 0.18, nA: 14, nB: 12, weight: 0.08 * weightB });
    bouwSynapsen(bufA, bufB, bufSyn, { maxBruggen: 110, maxDist: 0.22, weight: 0.16 * weightB });
    paintReveal = smooth((t - 2.9) / 2.5);
    paintStrength = 0.88 * smooth((t - 2.9) / 1.7);
    exposure = 0.92 - 0.16 * paintStrength;
  } else if (v.id === 'kathedraal' && !customA && !customB) {
    bouwYantra(16, simT * 0.72, bufA, { rot: simT * 0.04, scale: 1.03, weight: 0.66 * weightA });
    bouwYantra(15, simT * 0.65, bufB, { rot: -simT * 0.03, scale: 0.95, weight: 0.70 * weightB });
    bouwDuoprisma(bufA, bufB, bufDuo, { tau: 0.35 + simT * 0.14, nA: 16, nB: 12, weight: 0.08 * weightB, scale: 0.96 });
    bouwSynapsen(bufA, bufB, bufSyn, { maxBruggen: 95, maxDist: 0.20, weight: 0.14 * weightB });
    exposure = 0.84;
  } else if (v.id === 'alchemie' && !customA && !customB) {
    const fordMix = smooth((t - 2.6) / 1.5);
    bouwYantra(4, simT * 0.85, bufA, { rot: simT * 0.05, scale: 0.96, weight: 0.90 * weightA });
    bouwYantra(8, simT * 0.8, bufB, { rot: -simT * 0.04, scale: 0.98, weight: (1 - fordMix * 0.45) * 0.82 * weightB });
    if (fordMix > 0.02) {
      bouwYantra(7, simT * 0.85, bufB, { rot: simT * 0.03, scale: 0.94, weight: fordMix * 0.58, append: true });
    }
    bouwSynapsen(bufA, bufB, bufSyn, { maxBruggen: 70, maxDist: 0.18, weight: 0.13 * weightB });
    exposure = 0.96;
  } else if (v.id === 'architectuur' && !customA && !customB) {
    const vouwMix = smooth((t - 2.4) / 1.4);
    bouwYantra(10, simT * 0.65, bufA, { rot: simT * 0.03, scale: 1.05, weight: 0.66 * weightA });
    bouwYantra(17, simT * 0.7, bufB, { rot: -simT * 0.04, scale: 0.88, weight: 0.76 * weightB });
    if (vouwMix > 0.02) {
      bouwYantra(18, simT * 0.65, bufB, { rot: simT * 0.04, scale: 0.96, weight: vouwMix * 0.58, append: true });
    }
    bouwSynapsen(bufA, bufB, bufSyn, { maxBruggen: 85, maxDist: 0.18, weight: 0.14 * weightB });
    exposure = 0.86;
  } else {
    bouwYantra(idA, simT * 0.85, bufA, { rot: simT * 0.045, scale: 0.98, weight: 0.78 * weightA });
    bouwYantra(idB, simT * 0.82, bufB, { rot: -simT * 0.04, scale: 0.94, weight: 0.74 * weightB });
    bouwDuoprisma(bufA, bufB, bufDuo, { tau: 0.45 + simT * 0.17, nA: 15, nB: 12, weight: 0.08 * weightB });
    bouwSynapsen(bufA, bufB, bufSyn, { maxBruggen: 95, maxDist: 0.22, weight: 0.15 * weightB });
    exposure = 0.90;
  }

  const holdDim = 1 - (holo.toonLogo ? 0.16 : 0.04) * smooth((t - duur * 0.56) / 1.4);

  if (renderer) {
    renderer.beginAccum();
    if (useHierarchy) {
      // Diepte 2 (Mid-Periferie): Legendarische geometrie (G-kanaal, grootste geometrie-parallax)
      renderer.drawLayer(bufPerif, [0, 1, 0], {
        scaleMul: 0.52,
        revealR: revealB * 1.15,
        sharpMix: 0.10,
        centerXShift: parallaxX * 0.024 * pAmp,
        centerYShift: -parallaxY * 0.020 * pAmp,
      });
      // Diepte 1 (Binnenring): Actieve Sefira's Yantra + 4D Duoprisma (R-kanaal, midden-parallax)
      renderer.drawLayer(bufA, [1, 0, 0], {
        scaleMul: 0.46,
        revealR: revealA,
        sharpMix: sharpMix,
        centerXShift: parallaxX * 0.011 * pAmp,
        centerYShift: -parallaxY * 0.009 * pAmp,
      });
      renderer.drawLayer(bufDuo, [0.65, 0.35, 0], {
        scaleMul: 0.45,
        revealR: Math.min(revealA, revealB),
        sharpMix: sharpMix + 0.12,
        centerXShift: parallaxX * 0.011 * pAmp,
        centerYShift: -parallaxY * 0.009 * pAmp,
      });
      // Diepte 0 (Voorgrond Kern): Etz Chaim Sefirot Levensboom (B-kanaal, scherpste voorgrond + tegen-parallax!)
      renderer.drawLayer(bufTree, [0, 0, 1], {
        scaleMul: 0.43,
        revealR: revealA * 1.15,
        sharpMix: 0.28,
        centerXShift: -parallaxX * 0.014 * pAmp,
        centerYShift: parallaxY * 0.012 * pAmp,
      });
    } else {
      renderer.drawLayer(bufA, [1, 0, 0], {
        scaleMul: 0.49,
        revealR: revealA,
        sharpMix,
        centerXShift: parallaxX * 0.010 * pAmp,
        centerYShift: -parallaxY * 0.008 * pAmp,
      });
      renderer.drawLayer(bufB, [0, 1, 0], {
        scaleMul: 0.47,
        revealR: revealB,
        sharpMix,
        centerXShift: parallaxX * 0.016 * pAmp,
        centerYShift: -parallaxY * 0.012 * pAmp,
      });
      renderer.drawLayer(bufDuo, [0, 0, 1], { scaleMul: 0.48, revealR: Math.min(revealA, revealB), sharpMix: sharpMix + 0.15 });
      renderer.drawLayer(bufSyn, [0, 0, 1], { scaleMul: 0.48, revealR: Math.min(revealA, revealB), sharpMix: 0.25 });
      if (bufTree.segCount > 0 || bufTree.cirCount > 0) {
        renderer.drawLayer(bufTree, [0, 0, 1], {
          scaleMul: 0.44,
          revealR: revealA * 1.1,
          sharpMix: 0.26,
          centerXShift: -parallaxX * 0.012 * pAmp,
          centerYShift: parallaxY * 0.010 * pAmp,
        });
      }
    }

    renderer.composite({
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
      parallax: [parallaxX * 0.022 * pAmp, parallaxY * 0.016 * pAmp],
      restDisk,
      restRadiusCss,
      binduGlow,
      masterFade: 1.0,
      baseCol: actiefPalet.baseCol,
      colA: actiefPalet.colA,
      colB: actiefPalet.colB,
      colS: actiefPalet.colS,
      colCross: actiefPalet.colCross,
    });
  }

  renderLogo(t, duur);
}

// =========================================================================
// STUDIO UI (14 versies + Hiërarchisch Hologram Regiepaneel + 24x24 Yantras)
// =========================================================================
const versionBtns = [];
const selSefira = document.getElementById('sel-sefira');
const chkBliksem = document.getElementById('chk-bliksem');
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
const slParallax = document.getElementById('sl-parallax');
const valParallax = document.getElementById('val-parallax');
const slTempo = document.getElementById('sl-tempo');
const valTempo = document.getElementById('val-tempo');
const chkLogo = document.getElementById('chk-logo');
const selA = document.getElementById('sel-a');
const selB = document.getElementById('sel-b');
const btnSave = document.getElementById('btn-save');
const btnRotate = document.getElementById('btn-rotate');
const btnPause = document.getElementById('btn-pause');
const btnReplay = document.getElementById('btn-replay');
const btnReset = document.getElementById('btn-reset');
const btnOrig = document.getElementById('btn-orig');
const saveStatus = document.getElementById('save-status');

function initStudioUI() {
  const list = document.getElementById('version-list');
  let huidigeGroep = '';
  for (const v of VERSIES) {
    if (v.groep && v.groep !== huidigeGroep) {
      huidigeGroep = v.groep;
      const g = document.createElement('div');
      g.className = 'v-group';
      g.textContent = huidigeGroep;
      list.appendChild(g);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'v-btn';
    b.dataset.id = v.id;
    b.title = v.kort;
    b.innerHTML = `<strong>${v.naam}</strong><span>${v.kort}</span>`;
    b.onclick = () => {
      customA = null; customB = null; customNeural = null;
      laatsteSefiraId = '';
      if (v.id === 'kosmos24') kosmosIdx = (kosmosIdx + 1) % KOSMOS_PAREN.length;
      configureerVersie(v, { reset: true });
      paused = false;
      btnPause.textContent = 'Pauze';
      if (isCompactViewport()) setStudioOpen(false);
    };
    list.appendChild(b);
    versionBtns.push(b);
  }

  // Vul Sefirot dropdown
  for (const s of SEFIROT) {
    const o = document.createElement('option');
    o.value = s.id;
    o.textContent = `${s.nummer} · ${s.naam} (${s.hebreeuws}) · ${s.betekenis}`;
    selSefira.appendChild(o);
  }

  // Vul 24 Yantras dropdowns
  for (const y of YANTRAS) {
    const o1 = document.createElement('option');
    o1.value = String(y.id);
    o1.textContent = `${String(y.id).padStart(2, '0')}. ${y.name} (${y.dim})`;
    selA.appendChild(o1);
    selB.appendChild(o1.cloneNode(true));
  }

  const syncHoloChange = (reconfig = false) => {
    laatsteSefiraId = '';
    if (reconfig) {
      const th = bepaalHorizonBestand(actieveVersie);
      if (th) laadThangka(th);
      if (holo.horizon === 'schilderij') laadSchilderij();
    }
    if (actieveVersie.id === 'hologram' || actieveVersie.id === 'sefirot') {
      tagEl.textContent = bouwMetaTag(actieveVersie, elapsed);
    }
    updateStudioUI();
  };

  selSefira.onchange = () => {
    holo.sefira = selSefira.value;
    holo.bliksem = false;
    syncHoloChange(false);
  };
  chkBliksem.onchange = () => {
    holo.bliksem = chkBliksem.checked;
    syncHoloChange(false);
  };
  selPerif.onchange = () => {
    holo.periferie = selPerif.value;
    syncHoloChange(false);
  };
  selHorizon.onchange = () => {
    holo.horizon = selHorizon.value;
    syncHoloChange(true);
  };

  slSefirot.oninput = () => {
    holo.wSefirot = parseFloat(slSefirot.value);
    valSefirot.textContent = Math.round(holo.wSefirot * 100) + '%';
  };
  slYantra.oninput = () => {
    holo.wYantra = parseFloat(slYantra.value);
    valYantra.textContent = Math.round(holo.wYantra * 100) + '%';
  };
  slPerif.oninput = () => {
    holo.wPerif = parseFloat(slPerif.value);
    valPerif.textContent = Math.round(holo.wPerif * 100) + '%';
  };
  slHorizon.oninput = () => {
    holo.wHorizon = parseFloat(slHorizon.value);
    valHorizon.textContent = Math.round(holo.wHorizon * 100) + '%';
  };
  slNeural.oninput = () => {
    customNeural = parseFloat(slNeural.value);
    valNeural.textContent = Math.round(customNeural * 100) + '%';
  };
  slParallax.oninput = () => {
    holo.parallax = parseFloat(slParallax.value);
    valParallax.textContent = Math.round(holo.parallax * 100) + '%';
  };
  slTempo.oninput = () => {
    holo.tempo = parseFloat(slTempo.value);
    valTempo.textContent = holo.tempo.toFixed(1) + '×';
  };
  chkLogo.onchange = () => {
    holo.toonLogo = chkLogo.checked;
  };

  const applyCustom = () => {
    customA = Number(selA.value);
    customB = Number(selB.value);
    configureerVersie(actieveVersie, { reset: true });
    paused = false;
  };
  selA.onchange = applyCustom;
  selB.onchange = applyCustom;

  btnPause.onclick = () => {
    paused = !paused;
    btnPause.textContent = paused ? 'Hervat' : 'Pauze';
  };
  btnReplay.onclick = () => {
    elapsed = 0;
    doneSent = false;
    paused = false;
    btnPause.textContent = 'Pauze';
  };
  btnReset.onclick = () => {
    holo = { ...HOLO_DEFAULTS };
    customA = null;
    customB = null;
    customNeural = null;
    laatsteSefiraId = '';
    configureerVersie(actieveVersie, { reset: false });
    saveStatus.textContent = 'Hologram-lagen hersteld naar standaardbalans';
  };
  btnSave.onclick = () => {
    bewaarVoorkeur(actieveVersie.id);
    bewaarHoloInstellingen(holo);
    saveStatus.textContent = `Opgeslagen: ${actieveVersie.naam} + huidige hologram-instellingen`;
  };
  btnRotate.onclick = () => {
    bewaarVoorkeur('rouleer');
    bewaarHoloInstellingen(holo);
    saveStatus.textContent = 'Standaard opgeslagen: rouleer alle 14 versies';
  };
  btnOrig.onclick = () => {
    bewaarVoorkeur('origineel');
    location.href = 'origineel.html?start=1';
  };

  function setStudioOpen(open) {
    studioOpen = open;
    holdLoop = isStudio || studioOpen;
    studioPanel.hidden = !studioOpen;
    studioToggle.setAttribute('aria-expanded', String(studioOpen));
    studioBackdrop?.classList.toggle('open', studioOpen);
    window.__TAURI_INTERNALS__.invoke('opening_studio', { open: studioOpen }).catch(() => {});
  }

  studioToggle.onclick = ev => {
    ev.stopPropagation();
    setStudioOpen(!studioOpen);
  };
  if (studioClose) {
    studioClose.onclick = ev => {
      ev.stopPropagation();
      setStudioOpen(false);
    };
  }
  if (studioBackdrop) {
    studioBackdrop.onclick = ev => {
      ev.stopPropagation();
      setStudioOpen(false);
    };
  }
  studioPanel.addEventListener('click', ev => ev.stopPropagation());
  stage.addEventListener('click', () => {
    if (!studioOpen && !isStudio && !doneSent) {
      doneSent = true;
      metrics.done = true;
      window.__TAURI_INTERNALS__.invoke('opening_klaar').catch(() => {});
    }
  });
  window.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && studioOpen && isCompactViewport()) {
      setStudioOpen(false);
      return;
    }
    if ((ev.key === 'Escape' || ev.key === ' ' || ev.key === 'Enter') && !studioOpen && !isStudio && !doneSent) {
      ev.preventDefault();
      doneSent = true;
      metrics.done = true;
      window.__TAURI_INTERNALS__.invoke('opening_klaar').catch(() => {});
    }
  });
  setStudioOpen(studioOpen);
}

function updateStudioUI() {
  versionBtns.forEach(b => b.classList.toggle('active', b.dataset.id === actieveVersie.id && !customA));
  selSefira.value = holo.sefira;
  chkBliksem.checked = holo.bliksem;
  selPerif.value = holo.periferie;
  selHorizon.value = holo.horizon;
  slSefirot.value = String(holo.wSefirot);
  valSefirot.textContent = Math.round(holo.wSefirot * 100) + '%';
  slYantra.value = String(holo.wYantra);
  valYantra.textContent = Math.round(holo.wYantra * 100) + '%';
  slPerif.value = String(holo.wPerif);
  valPerif.textContent = Math.round(holo.wPerif * 100) + '%';
  slHorizon.value = String(holo.wHorizon);
  valHorizon.textContent = Math.round(holo.wHorizon * 100) + '%';
  const nVal = customNeural !== null ? customNeural : actieveVersie.neuralAmt;
  slNeural.value = String(nVal);
  valNeural.textContent = Math.round(nVal * 100) + '%';
  slParallax.value = String(holo.parallax);
  valParallax.textContent = Math.round(holo.parallax * 100) + '%';
  slTempo.value = String(holo.tempo);
  valTempo.textContent = holo.tempo.toFixed(1) + '×';
  chkLogo.checked = holo.toonLogo;

  if (!customA) {
    selA.value = String(actieveVersie.id === 'kosmos24' ? kiesKosmosPaar(kosmosIdx).a : actieveVersie.yantraA);
    selB.value = String(actieveVersie.id === 'kosmos24' ? kiesKosmosPaar(kosmosIdx).b : actieveVersie.yantraB);
  }
}

function loop(now) {
  if (document.hidden) {
    lastNow = now;
    raf = requestAnimationFrame(loop);
    return;
  }
  if (!lastNow) lastNow = now;
  const dt = Math.max(0, (now - lastNow) * 0.001);
  lastNow = now;

  if (!paused) {
    elapsed += Math.min(dt, 4.0);
  }

  tekenFrame(elapsed);

  if (!beeldSent) {
    beeldSent = true;
    window.__TAURI_INTERNALS__.invoke('opening_beeld').catch(() => {});
  }

  if (!holdLoop && !doneSent && elapsed >= actieveVersie.duur) {
    doneSent = true;
    metrics.done = true;
    setPhase('done');
    window.__TAURI_INTERNALS__.invoke('opening_klaar').catch(() => {});
    return;
  }

  raf = requestAnimationFrame(loop);
}

async function start() {
  initStudioUI();
  configureerVersie(actieveVersie, { reset: true });
  const needsPaint = actieveVersie.usesPainting || (actieveVersie.id === 'hologram' && holo.horizon === 'schilderij');
  if (needsPaint) laadSchilderij();
  try {
    await document.fonts.load('400 32px Bodoni');
  } catch {}
  const fixedT = params.has('t') ? parseFloat(params.get('t')) : NaN;
  if (Number.isFinite(fixedT)) {
    const th = bepaalHorizonBestand(actieveVersie);
    await Promise.all([
      needsPaint ? laadSchilderij() : Promise.resolve(),
      th ? laadThangka(th) : Promise.resolve(),
    ]);
    elapsed = fixedT;
    tekenFrame(elapsed);
    metrics.rendered = true;
    window.__TAURI_INTERNALS__.invoke('opening_beeld').catch(() => {});
    return;
  }
  if (reduced && !isStudio) {
    elapsed = actieveVersie.duur * 0.82;
    tekenFrame(elapsed);
    window.__TAURI_INTERNALS__.invoke('opening_beeld').catch(() => {});
    setTimeout(() => {
      metrics.done = true;
      window.__TAURI_INTERNALS__.invoke('opening_klaar').catch(() => {});
    }, 1800);
    return;
  }
  raf = requestAnimationFrame(loop);
}

window.addEventListener('beforeunload', () => {
  cancelAnimationFrame(raf);
  renderer?.destroy();
});

start();
