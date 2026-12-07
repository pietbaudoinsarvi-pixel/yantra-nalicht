// Etz Chaim · Afwisselend Sefirot & Legendarisch Live Bureaublad (60fps WebGL2 + Lively Wallpaper)
import { maakBuffer, bouwYantra, bouwDuoprisma } from './yantras-kern.js';
import { BLIKSEM_VOLGORDE, vindSefira, bouwSefiraBoom } from './sefirot-data.js';
import { bouwITjingQ6, bouwSriYantra, bouwGirihKoepel, bouwIndrasNet } from './legendarisch.js';
import { maakNeuralRenderer } from './neural-renderer.js';

const SEFIRA_IDS = ['bliksem', ...BLIKSEM_VOLGORDE];
const PERIF_IDS = ['afwisselend', 'itjing', 'sriyantra', 'girih', 'indrasnet', 'alle4', 'uit'];
const PERIF_ROTATIE = ['itjing', 'sriyantra', 'girih', 'indrasnet', 'alle4'];
const PERIF_NAMEN = {
  itjing: 'I Tjing · Q6',
  sriyantra: 'Sri Yantra',
  girih: 'Isfahan Girih',
  indrasnet: "Indra's Net",
  alle4: 'Alle 4 Legendarisch',
  uit: 'Pure Sefirot',
};
const HORIZON_IDS = ['afwisselend', 'uit', 'naraka', 'vajra'];
const HORIZON_ROTATIE = ['uit', 'naraka', 'uit', 'vajra'];

const cfg = {
  sefira: 'bliksem',
  periferie: 'afwisselend',
  horizon: 'afwisselend',
  wisselSec: 16,
  helderheid: 0.85,
  snelheid: 0.65,
  parallax: 0.60,
  toonNaam: true,
};

const canvas = document.getElementById('glcanvas');
const whisper = document.getElementById('whisper');
const wHeb = document.getElementById('w-heb');
const wNaam = document.getElementById('w-naam');
const wSub = document.getElementById('w-sub');

const renderer = maakNeuralRenderer(canvas);
const bufA = maakBuffer();
const bufB = maakBuffer();
const bufDuo = maakBuffer();
const bufTree = maakBuffer();
const bufPerif = maakBuffer();

const thangkaCache = new Map();
let geladenThangkaKey = '';
async function laadThangka(bestand) {
  if (!renderer || !bestand) return;
  if (thangkaCache.has(bestand)) {
    if (geladenThangkaKey !== bestand) {
      renderer.uploadThangka(bestand, thangkaCache.get(bestand));
      geladenThangkaKey = bestand;
    }
    return;
  }
  try {
    const img = new Image();
    img.src = bestand;
    await img.decode();
    thangkaCache.set(bestand, img);
    renderer.uploadThangka(bestand, img);
    geladenThangkaKey = bestand;
  } catch {}
}

// Preload beide Tibetaanse thangkas op de achtergrond voor naadloze wissels
laadThangka('tibet_naraka_tijger.webp');
setTimeout(() => {
  const img2 = new Image();
  img2.src = 'tibet_mandala_vuur.webp';
  img2.decode().then(() => thangkaCache.set('tibet_mandala_vuur.webp', img2)).catch(() => {});
}, 1500);

// Muis-parallax (werkt live op het bureaublad via Lively!)
let targetPx = 0, targetPy = 0, px = 0, py = 0;
window.addEventListener('pointermove', ev => {
  targetPx = Math.max(-1, Math.min(1, (ev.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2));
  targetPy = Math.max(-1, Math.min(1, (ev.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2));
}, { passive: true });

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
const lerp = (a, b, f) => a + (b - a) * f;
const lerpVec3 = (cur, dst, f) => {
  cur[0] = lerp(cur[0], dst[0], f);
  cur[1] = lerp(cur[1], dst[1], f);
  cur[2] = lerp(cur[2], dst[2], f);
};
const curPal = {
  baseCol: [0.0016, 0.0018, 0.0024],
  colA: [0.76, 0.78, 0.86],
  colB: [0.82, 0.66, 0.36],
  colS: [0.98, 0.88, 0.58],
  colCross: [1.0, 0.96, 0.84],
};

// Lively Wallpaper live property hook
window.livelyPropertyListener = function (name, val) {
  if (name === 'sefira') {
    cfg.sefira = SEFIRA_IDS[Number(val)] || 'bliksem';
  } else if (name === 'periferie') {
    cfg.periferie = PERIF_IDS[Number(val)] || 'afwisselend';
  } else if (name === 'horizon') {
    cfg.horizon = HORIZON_IDS[Number(val)] || 'afwisselend';
  } else if (name === 'wisselSec') {
    cfg.wisselSec = Math.max(6, Math.min(120, Number(val)));
  } else if (name === 'helderheid') {
    cfg.helderheid = Math.max(0.3, Math.min(1.4, Number(val) / 100));
  } else if (name === 'snelheid') {
    cfg.snelheid = Math.max(0.15, Math.min(2.0, Number(val) / 100));
  } else if (name === 'parallax') {
    cfg.parallax = Math.max(0, Math.min(1, Number(val) / 100));
  } else if (name === 'toonNaam') {
    cfg.toonNaam = Boolean(val);
    whisper.classList.toggle('uit', !cfg.toonNaam);
  }
};

const params = new URLSearchParams(location.search);
if (params.get('sefira')) cfg.sefira = params.get('sefira');
if (params.get('periferie')) cfg.periferie = params.get('periferie');
if (params.get('horizon')) cfg.horizon = params.get('horizon');

function bouwPerif(soort, simT, fadeMul) {
  bufPerif.segCount = 0;
  bufPerif.cirCount = 0;
  if (soort === 'uit' || fadeMul <= 0.01) return;
  if (soort === 'itjing') {
    bouwITjingQ6(simT * 0.85, bufPerif, { scale: 1.03, weight: 0.58 * fadeMul, ringOnly: true, includeCube: false });
  } else if (soort === 'sriyantra') {
    bouwSriYantra(simT * 0.82, bufPerif, { scale: 1.00, weight: 0.58 * fadeMul, peripheryMode: true, includeBhupura: true });
  } else if (soort === 'girih') {
    bouwGirihKoepel(simT * 0.78, bufPerif, { scale: 1.02, weight: 0.56 * fadeMul, peripheryMode: true });
  } else if (soort === 'indrasnet') {
    bouwIndrasNet(simT * 0.82, bufPerif, { scale: 1.02, weight: 0.60 * fadeMul, peripheryMode: true });
  } else if (soort === 'alle4') {
    bouwITjingQ6(simT * 0.82, bufPerif, { scale: 1.05, weight: 0.36 * fadeMul, ringOnly: true, includeCube: false, append: false });
    bouwSriYantra(simT * 0.78, bufPerif, { scale: 0.94, weight: 0.30 * fadeMul, peripheryMode: true, includeBhupura: true, append: true });
    bouwGirihKoepel(simT * 0.72, bufPerif, { scale: 1.00, weight: 0.28 * fadeMul, peripheryMode: true, append: true });
    bouwIndrasNet(simT * 0.76, bufPerif, { scale: 0.98, weight: 0.30 * fadeMul, peripheryMode: true, append: true });
  }
}

let simT = 0;
let wallT = 0;
let lastNow = 0;
let lastWhisperKey = '';
let thangkaBlend = 0;

function frame(now) {
  if (!lastNow) lastNow = now;
  const dt = Math.min(0.1, Math.max(0, (now - lastNow) * 0.001));
  lastNow = now;
  wallT += dt;
  simT += dt * cfg.snelheid;

  // 1. Actieve Sefira (afwisselend elke wisselSec seconden langs de hele Bliksemreis!)
  const stepSec = cfg.wisselSec;
  const bliksemMode = cfg.sefira === 'bliksem';
  const stepPos = wallT / stepSec;
  const stepIdx = Math.floor(stepPos);
  const stepFrac = stepPos - stepIdx;
  const bliksemIdx = stepIdx % BLIKSEM_VOLGORDE.length;
  const s = bliksemMode ? vindSefira(BLIKSEM_VOLGORDE[bliksemIdx]) : vindSefira(cfg.sefira);

  // Vloeiende in/uit-ademing rondom elke overgang (geen harde sprong!)
  const edgeFade = bliksemMode
    ? smooth(stepFrac / 0.10) * (1 - smooth((stepFrac - 0.90) / 0.10))
    : 1.0;

  // 2. Actieve Legendarische Periferie (wisselt elke 2 Sefirot zodat elk paar een unieke combinatie vormt!)
  const perifPos = wallT / (stepSec * 2.0);
  const perifIdx = Math.floor(perifPos);
  const perifFrac = perifPos - perifIdx;
  const actPerif = cfg.periferie === 'afwisselend'
    ? PERIF_ROTATIE[perifIdx % PERIF_ROTATIE.length]
    : cfg.periferie;
  const perifFade = cfg.periferie === 'afwisselend'
    ? smooth(perifFrac / 0.12) * (1 - smooth((perifFrac - 0.88) / 0.12))
    : 1.0;

  // 3. Actieve Horizon (wisselt rustig elke 3 Sefirot: Kosmos -> Naraka & Tijger -> Kosmos -> Vajra Mandala)
  const horPos = wallT / (stepSec * 3.0);
  const horIdx = Math.floor(horPos);
  const actHorizon = cfg.horizon === 'afwisselend'
    ? HORIZON_ROTATIE[horIdx % HORIZON_ROTATIE.length]
    : cfg.horizon;

  const targetThangka = actHorizon === 'naraka'
    ? 'tibet_naraka_tijger.webp'
    : (actHorizon === 'vajra' ? 'tibet_mandala_vuur.webp' : '');
  const wantThangka = Boolean(targetThangka);
  if (targetThangka && thangkaBlend < 0.05) {
    laadThangka(targetThangka);
  } else if (targetThangka && geladenThangkaKey !== targetThangka && thangkaCache.has(targetThangka) && thangkaBlend < 0.08) {
    laadThangka(targetThangka);
  }
  // Eerst zacht uitfaden als we van thangka willen wisselen, anders in- of uitfaden
  const needSwap = wantThangka && geladenThangkaKey && geladenThangkaKey !== targetThangka;
  const targetBlend = (wantThangka && !needSwap) ? 1.0 : 0.0;
  thangkaBlend += (targetBlend - thangkaBlend) * Math.min(1, dt * 0.9);
  if (needSwap && thangkaBlend < 0.04) laadThangka(targetThangka);

  const wKey = `${s.id}|${actPerif}`;
  if (wKey !== lastWhisperKey) {
    lastWhisperKey = wKey;
    wHeb.textContent = s.hebreeuws;
    wNaam.textContent = `${s.nummer} · ${s.naam} · ${s.betekenis}`;
    wSub.textContent = `${s.wereld} · ${PERIF_NAMEN[actPerif] || ''}`;
  }

  // Zachte kleur-interpolatie tussen Sefirot
  const fCol = Math.min(1, dt * 1.1);
  lerpVec3(curPal.baseCol, s.palet.baseCol, fCol);
  lerpVec3(curPal.colA, s.palet.colA, fCol);
  lerpVec3(curPal.colB, s.palet.colB, fCol);
  lerpVec3(curPal.colS, [0.98, 0.89, 0.62], fCol);
  lerpVec3(curPal.colCross, s.palet.colCross, fCol);

  // Vloeiende ademhaling + muis-parallax
  const bx = Math.sin(simT * 0.28) * 0.22;
  const by = Math.cos(simT * 0.21) * 0.18;
  px += ((targetPx + bx) - px) * 0.06;
  py += ((targetPy + by) - py) * 0.06;
  const pAmp = cfg.parallax;

  // Laag 0: Etz Chaim Sefirot Levensboom (kern blijft altijd zichtbaar, licht op rond de actieve Sefira!)
  const bliksemVoortgang = bliksemMode ? (bliksemIdx + 1) / BLIKSEM_VOLGORDE.length : 1.0;
  bouwSefiraBoom(s.id, simT * 0.78, bufTree, { bliksemVoortgang, scale: 0.90, weight: 1.02 });

  // Laag 1: Gekoppelde 24-Yantra's van de actieve Sefira + 4D Clifford Duoprisma
  const yMul = 0.25 + 0.75 * edgeFade;
  bouwYantra(s.yantraA, simT * 0.65, bufA, { rot: simT * 0.025, scale: 0.92, weight: 0.56 * yMul });
  bouwYantra(s.yantraB, simT * 0.60, bufB, { rot: -simT * 0.022, scale: 0.88, weight: 0.48 * yMul });
  bouwDuoprisma(bufA, bufB, bufDuo, { tau: 0.38 + simT * 0.11, nA: 14, nB: 10, weight: 0.06 * yMul });

  // Laag 2: Legendarische Periferie
  bouwPerif(actPerif, simT * 0.72, perifFade);

  if (renderer) {
    renderer.beginAccum();
    if (bufPerif.segCount > 0 || bufPerif.cirCount > 0) {
      renderer.drawLayer(bufPerif, [0, 1, 0], {
        scaleMul: 0.47,
        revealR: 2.5,
        sharpMix: 0.10,
        centerXShift: px * 0.024 * pAmp,
        centerYShift: -py * 0.020 * pAmp,
      });
    } else {
      renderer.drawLayer(bufB, [0, 1, 0], {
        scaleMul: 0.44,
        revealR: 2.5,
        sharpMix: s.sharpMix,
        centerXShift: px * 0.016 * pAmp,
        centerYShift: -py * 0.014 * pAmp,
      });
    }
    renderer.drawLayer(bufA, [1, 0, 0], {
      scaleMul: 0.43,
      revealR: 2.5,
      sharpMix: s.sharpMix,
      centerXShift: px * 0.011 * pAmp,
      centerYShift: -py * 0.009 * pAmp,
    });
    renderer.drawLayer(bufDuo, [0.65, 0.35, 0], {
      scaleMul: 0.42,
      revealR: 2.5,
      sharpMix: s.sharpMix + 0.12,
      centerXShift: px * 0.011 * pAmp,
      centerYShift: -py * 0.009 * pAmp,
    });
    renderer.drawLayer(bufTree, [0, 0, 1], {
      scaleMul: 0.40,
      revealR: 2.5,
      sharpMix: 0.28,
      centerXShift: -px * 0.014 * pAmp,
      centerYShift: py * 0.012 * pAmp,
    });

    renderer.composite({
      exposure: (0.88 - 0.10 * thangkaBlend) * cfg.helderheid,
      time: simT,
      symOrder: s.symOrder,
      neuralAmt: s.neuralAmt,
      neuralSeed: s.neuralSeed,
      paintReveal: 0,
      paintStrength: 0,
      thangkaReveal: thangkaBlend > 0.01 ? 1.0 : 0,
      thangkaStrength: thangkaBlend * 0.68,
      thangkaEdgeFire: thangkaBlend * 1.05,
      thangkaPeriphery: 1.0,
      parallax: [px * 0.020 * pAmp, py * 0.015 * pAmp],
      restDisk: 0,
      restRadiusCss: 180,
      binduGlow: 0.12,
      masterFade: 1.0,
      baseCol: curPal.baseCol,
      colA: curPal.colA,
      colB: curPal.colB,
      colS: curPal.colS,
      colCross: curPal.colCross,
    });
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
