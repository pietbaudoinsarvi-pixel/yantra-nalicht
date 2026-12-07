// Etz Chaim — Live 60fps WebGL2 HDR Sefirot + 24 Yantras + SIREN Neurale Verweving

import { YANTRAS, maakBuffer, bouwYantra, bouwDuoprisma } from '../fusies/yantras-kern.js';
import { maakNeuralRenderer } from '../fusies/neural-renderer.js';
import { SEFIROT, SEFIROT_POS, PADEN_22, BLIKSEM_VOLGORDE, bouwSefiraBoom } from './sefirot-data.js';

const canvas = document.getElementById('glcanvas');
const renderer = maakNeuralRenderer(canvas);
const bufA = maakBuffer();
const bufB = maakBuffer();
const bufTree = maakBuffer();
const bufDuo = maakBuffer();

let currentIdx = 0;
let simTime = 0;
let lastNow = 0;
let playing = true;
let showTreeInCanvas = true;
let lightningJourney = false;
let journeyTimer = 0;

// DOM
const treeSvg = document.getElementById('tree-svg');
const listEl = document.getElementById('sefira-list');
const titleEl = document.getElementById('info-title');
const hebrewEl = document.getElementById('info-hebrew');
const badgesEl = document.getElementById('info-badges');
const kernEl = document.getElementById('info-kern');
const metaEl = document.getElementById('info-meta');
const designEl = document.getElementById('info-design');
const btnPlay = document.getElementById('btn-play');
const btnTree = document.getElementById('btn-tree');
const btnJourney = document.getElementById('btn-journey');
const hudRestore = document.getElementById('hud-restore');
const btnMobile = document.getElementById('btn-menu-mobile');
const btnCloseMobile = document.getElementById('btn-close-mobile');
const backdropEl = document.getElementById('mobile-backdrop');
const hudBottomEl = document.getElementById('hud-bottom');
const metaCardEl = document.getElementById('meta-card');
const btnMetaToggle = document.getElementById('btn-meta-toggle');

const nodeEls = new Map();
const pathEls = [];
const listBtns = [];

// Bouw de interactieve SVG Levensboom in de zijbalk
function buildSidebarTree() {
  const ns = 'http://www.w3.org/2000/svg';
  const toSvg = id => {
    const [x, y] = SEFIROT_POS[id];
    return [120 + x * 142, 168 - y * 158];
  };

  // De 3 zuilen (achtergrondlijnen)
  for (const px of [120 - 0.48 * 142, 120, 120 + 0.48 * 142]) {
    const l = document.createElementNS(ns, 'line');
    l.setAttribute('x1', px.toFixed(1));
    l.setAttribute('y1', '22');
    l.setAttribute('x2', px.toFixed(1));
    l.setAttribute('y2', '314');
    l.setAttribute('class', 'tree-pillar');
    treeSvg.appendChild(l);
  }

  // De 22 paden
  for (const [a, b, letter] of PADEN_22) {
    const [x1, y1] = toSvg(a);
    const [x2, y2] = toSvg(b);
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', x1.toFixed(1));
    line.setAttribute('y1', y1.toFixed(1));
    line.setAttribute('x2', x2.toFixed(1));
    line.setAttribute('y2', y2.toFixed(1));
    line.setAttribute('class', 'tree-path');
    const title = document.createElementNS(ns, 'title');
    title.textContent = `${a} - ${b} (${letter})`;
    line.appendChild(title);
    treeSvg.appendChild(line);
    pathEls.push({ a, b, el: line });
  }

  // De Bliksemschicht (subtiel goud pad)
  const pts = BLIKSEM_VOLGORDE.map(id => toSvg(id).map(n => n.toFixed(1)).join(',')).join(' ');
  const bolt = document.createElementNS(ns, 'polyline');
  bolt.setAttribute('points', pts);
  bolt.setAttribute('class', 'tree-bolt');
  treeSvg.appendChild(bolt);

  // De 11 bollen (10 Sefirot + Da'at)
  SEFIROT.forEach((s, idx) => {
    const [cx, cy] = toSvg(s.id);
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('class', `tree-node${s.id === 'daat' ? ' is-daat' : ''}`);
    g.setAttribute('tabindex', '0');
    g.setAttribute('role', 'button');
    g.setAttribute('aria-label', `${s.nummer}. ${s.naam} (${s.betekenis})`);
    g.onclick = () => {
      lightningJourney = false;
      updateJourneyBtn();
      selectSefira(idx);
      document.body.classList.remove('mobile-nav-open');
    };
    g.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); g.onclick(); } };

    const halo = document.createElementNS(ns, 'circle');
    halo.setAttribute('cx', cx.toFixed(1));
    halo.setAttribute('cy', cy.toFixed(1));
    halo.setAttribute('r', '17');
    halo.setAttribute('class', 'node-halo');

    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', cx.toFixed(1));
    c.setAttribute('cy', cy.toFixed(1));
    c.setAttribute('r', s.id === 'daat' ? '10.5' : '12.5');
    c.setAttribute('class', 'node-circle');
    c.style.setProperty('--node-accent', s.palet.accent);

    const lbl = document.createElementNS(ns, 'text');
    lbl.setAttribute('x', cx.toFixed(1));
    lbl.setAttribute('y', (cy + 3.5).toFixed(1));
    lbl.setAttribute('text-anchor', 'middle');
    lbl.setAttribute('class', 'node-num');
    lbl.textContent = s.nummer;

    g.append(halo, c, lbl);
    treeSvg.appendChild(g);
    nodeEls.set(s.id, g);
  });
}

function buildList() {
  SEFIROT.forEach((s, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 's-item';
    btn.innerHTML = `<span class="s-num">${s.nummer}</span><span class="s-name">${s.naam} <small>${s.betekenis}</small></span><span class="s-heb">${s.hebreeuws}</span>`;
    btn.onclick = () => {
      lightningJourney = false;
      updateJourneyBtn();
      selectSefira(idx);
      document.body.classList.remove('mobile-nav-open');
    };
    listEl.appendChild(btn);
    listBtns.push(btn);
  });
}

function selectSefira(idx) {
  currentIdx = ((idx % SEFIROT.length) + SEFIROT.length) % SEFIROT.length;
  const s = SEFIROT[currentIdx];
  document.documentElement.style.setProperty('--active-accent', s.palet.accent);

  nodeEls.forEach((g, id) => g.classList.toggle('active', id === s.id));
  pathEls.forEach(p => p.el.classList.toggle('lit', p.a === s.id || p.b === s.id));
  listBtns.forEach((b, i) => b.classList.toggle('active', i === currentIdx));
  listBtns[currentIdx]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

  const ya = YANTRAS[s.yantraA - 1];
  const yb = YANTRAS[s.yantraB - 1];
  titleEl.textContent = `${s.nummer}. ${s.naam} · ${s.betekenis}`;
  hebrewEl.textContent = s.hebreeuws;
  badgesEl.innerHTML = `
    <span class="badge">${s.zuil}</span>
    <span class="badge">${s.wereld}</span>
    <span class="badge">${s.ziel}</span>
    <span class="badge accent">${ya.name} × ${yb.name}</span>
  `;
  kernEl.textContent = s.kernzin;
  metaEl.textContent = s.metafysica;
  designEl.textContent = s.designVerweving;

  if (location.hash !== '#' + s.id) {
    history.replaceState(null, '', '#' + s.id);
  }
}

function updateJourneyBtn() {
  btnJourney.classList.toggle('primary', lightningJourney);
  btnJourney.textContent = lightningJourney ? 'Bliksemreis: Aan' : 'Bliksemreis';
}

function bindControls() {
  document.getElementById('btn-prev').onclick = () => { lightningJourney = false; updateJourneyBtn(); selectSefira(currentIdx - 1); };
  document.getElementById('btn-next').onclick = () => { lightningJourney = false; updateJourneyBtn(); selectSefira(currentIdx + 1); };
  btnPlay.onclick = () => {
    playing = !playing;
    btnPlay.textContent = playing ? 'Pauze' : 'Speel';
    btnPlay.classList.toggle('primary', playing);
  };
  btnTree.onclick = () => {
    showTreeInCanvas = !showTreeInCanvas;
    btnTree.classList.toggle('primary', showTreeInCanvas);
    btnTree.textContent = showTreeInCanvas ? 'Boom: Aan' : 'Boom: Uit';
  };
  btnJourney.onclick = () => {
    lightningJourney = !lightningJourney;
    journeyTimer = 0;
    if (lightningJourney) selectSefira(0);
    updateJourneyBtn();
  };
  function updateRestoreLabel() {
    const hidden = document.body.classList.contains('hud-hidden');
    const narrow = window.innerWidth <= 860;
    hudRestore.textContent = hidden ? (narrow ? 'Toon UI' : 'Toon UI (H)') : (narrow ? 'Verberg UI' : 'Verberg UI (H)');
  }
  hudRestore.onclick = () => {
    document.body.classList.toggle('hud-hidden');
    if (document.body.classList.contains('hud-hidden')) {
      document.body.classList.remove('mobile-nav-open');
    }
    updateRestoreLabel();
  };
  updateRestoreLabel();
  window.addEventListener('resize', updateRestoreLabel, { passive: true });

  btnMobile.onclick = () => document.body.classList.toggle('mobile-nav-open');
  if (btnCloseMobile) btnCloseMobile.onclick = () => document.body.classList.remove('mobile-nav-open');
  if (backdropEl) backdropEl.onclick = () => document.body.classList.remove('mobile-nav-open');
  if (btnMetaToggle && metaCardEl) {
    btnMetaToggle.onclick = () => {
      const open = metaCardEl.classList.toggle('expanded');
      btnMetaToggle.textContent = open ? 'Sluit' : 'Uitleg';
      btnMetaToggle.setAttribute('aria-expanded', String(open));
    };
  }

  const fsBtn = document.getElementById('btn-fs');
  if (!document.documentElement.requestFullscreen) {
    fsBtn.style.display = 'none';
  }
  fsBtn.onclick = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen().catch(() => {});
  };

  // Horizontale swipe op mobiel om naar vorige/volgende Sefira te gaan
  let swipeStart = null;
  canvas.addEventListener('pointerdown', e => {
    swipeStart = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  window.addEventListener('pointerup', e => {
    if (!swipeStart) return;
    const dx = e.clientX - swipeStart.x;
    const dy = e.clientY - swipeStart.y;
    const dtMs = performance.now() - swipeStart.t;
    swipeStart = null;
    if (dtMs < 600 && Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      lightningJourney = false;
      updateJourneyBtn();
      selectSefira(dx < 0 ? currentIdx + 1 : currentIdx - 1);
    }
  });
  window.addEventListener('pointercancel', () => { swipeStart = null; });

  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (e.code === 'ArrowRight' || e.code === 'ArrowDown') { e.preventDefault(); lightningJourney = false; updateJourneyBtn(); selectSefira(currentIdx + 1); }
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') { e.preventDefault(); lightningJourney = false; updateJourneyBtn(); selectSefira(currentIdx - 1); }
    else if (e.code === 'Space') { e.preventDefault(); btnPlay.click(); }
    else if (e.key === 'h' || e.key === 'H') hudRestore.click();
    else if (e.key === 'b' || e.key === 'B') btnJourney.click();
    else if (e.key === 't' || e.key === 'T') btnTree.click();
    else if (e.key === 'f' || e.key === 'F') document.getElementById('btn-fs').click();
  });
}

function frame(now) {
  if (document.hidden) {
    lastNow = now;
    requestAnimationFrame(frame);
    return;
  }
  if (!lastNow) lastNow = now;
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) * 0.001));
  lastNow = now;

  if (playing) {
    simTime += dt;
    if (lightningJourney) {
      journeyTimer += dt;
      if (journeyTimer >= 5.5) {
        journeyTimer = 0;
        selectSefira(currentIdx + 1);
      }
    }
  }

  const s = SEFIROT[currentIdx];
  const t = simTime * 0.78;
  bufA.segCount = 0; bufA.cirCount = 0;
  bufB.segCount = 0; bufB.cirCount = 0;
  bufTree.segCount = 0; bufTree.cirCount = 0;
  bufDuo.segCount = 0; bufDuo.cirCount = 0;

  bouwYantra(s.yantraA, t * 0.9, bufA, { rot: t * 0.04, scale: 0.96, weight: 0.76 });
  bouwYantra(s.yantraB, t * 0.85, bufB, { rot: -t * 0.035, scale: 0.92, weight: 0.72 });
  if (s.yantraC) {
    bouwYantra(s.yantraC, t * 0.75, bufB, { rot: t * 0.025, scale: 0.82, weight: 0.45, append: true });
  }
  bouwDuoprisma(bufA, bufB, bufDuo, { tau: 0.44 + t * 0.16, nA: 15, nB: 12, weight: 0.085, scale: 0.94 });

  if (showTreeInCanvas) {
    const boltProg = lightningJourney ? (currentIdx + 1) / SEFIROT.length : 1.0;
    bouwSefiraBoom(s.id, simTime, bufTree, { bliksemVoortgang: boltProg });
  }

  if (renderer) {
    const hudOpen = !document.body.classList.contains('hud-hidden');
    const cssW = canvas.clientWidth || window.innerWidth;
    const cssH = canvas.clientHeight || window.innerHeight;
    const wide = cssW > 860;
    const cxShift = hudOpen && wide ? 0.095 : 0;
    let cyShift = 0;
    let baseScale = 0.47;
    if (hudOpen && wide) {
      cyShift = 0.095;
      baseScale = 0.365;
    } else if (hudOpen) {
      const hudH = hudBottomEl ? hudBottomEl.getBoundingClientRect().height + 16 : 120;
      const topPad = 56;
      const freeH = Math.max(140, cssH - hudH - topPad);
      const targetCenterFromTop = topPad + freeH * 0.5;
      cyShift = (0.5 - targetCenterFromTop / Math.max(cssH, 1));
      const minDim = Math.min(cssW, cssH);
      baseScale = Math.min(0.45, (Math.min(cssW, freeH) * 0.44) / Math.max(minDim, 1));
    }
    const exp = s.id === 'tiferet' ? 0.74 : (s.id === 'malkuth' ? 0.80 : 0.88);

    renderer.beginAccum();
    renderer.drawLayer(bufA, [1, 0, 0], { scaleMul: baseScale, revealR: 2.5, sharpMix: s.sharpMix, centerXShift: cxShift, centerYShift: cyShift });
    renderer.drawLayer(bufB, [0, 1, 0], { scaleMul: baseScale * 0.96, revealR: 2.5, sharpMix: s.sharpMix, centerXShift: cxShift, centerYShift: cyShift });
    renderer.drawLayer(bufDuo, [0, 0, 1], { scaleMul: baseScale * 0.98, revealR: 2.5, sharpMix: 0.14, centerXShift: cxShift, centerYShift: cyShift });
    if (showTreeInCanvas) {
      renderer.drawLayer(bufTree, [0, 0, 1], { scaleMul: baseScale * 0.98, revealR: 2.5, sharpMix: 0.22, centerXShift: cxShift, centerYShift: cyShift });
    }

    renderer.composite({
      exposure: exp,
      time: simTime,
      symOrder: s.symOrder,
      neuralAmt: s.neuralAmt,
      neuralSeed: s.neuralSeed,
      paintReveal: 0,
      paintStrength: 0,
      thangkaReveal: 0,
      thangkaStrength: 0,
      thangkaEdgeFire: 0,
      restDisk: 0,
      restRadiusCss: 180,
      binduGlow: 0.22 + 0.08 * Math.sin(simTime * 1.8),
      masterFade: 1.0,
      baseCol: s.palet.baseCol,
      colA: s.palet.colA,
      colB: s.palet.colB,
      colS: s.palet.colS,
      colCross: s.palet.colCross,
    });
  }

  window.sefirotMeting = {
    actief: s.id,
    mode: renderer ? 'webgl2-neural-sefirot' : 'fallback',
    useFloat: renderer?.useFloat ?? false,
    boomAan: showTreeInCanvas,
  };

  requestAnimationFrame(frame);
}

buildSidebarTree();
buildList();
bindControls();

const hashId = location.hash.replace('#', '').toLowerCase();
const startIdx = Math.max(0, SEFIROT.findIndex(s => s.id === hashId));
selectSefira(startIdx);
requestAnimationFrame(frame);
