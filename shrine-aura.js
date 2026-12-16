// Living sacred-geometry, Quantum Spirit nocturnal wildflower cradle, and morphing visual
// border aura framing the Dhyanalinga (left) and Linga Bhairavi (right) sanctuaries in the
// Main Menu. Uses ultra-lightweight ~55KB shrine WebPs and pauses automatically when hidden.

import {
  GARDEN_ARTWORKS,
  getShrineGardenImage,
  loadShrineGarden,
} from './blooms-cache.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Curated shrine floral pairings:
// Dhyanalinga (left): deep midnight cobalt & starlight stillness (Media Nocte, Nox Caerula, Sidera Pluere)
// Linga Bhairavi (right): warm flamed crimson-gold & baroque devotion (Tulipa Noctis, Hortus Noctis, Seminibus Volantes)
const DHYANA_GARDENS = [0, 4, 1];
const BHAIRAVI_GARDENS = [3, 5, 2];

function qHash(a, b) {
  let x = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) | 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function drawShrineNocturnalGarden(ctx, w, h, t, weight, isBhairavi) {
  const list = isBhairavi ? BHAIRAVI_GARDENS : DHYANA_GARDENS;
  const cycleSec = 18.0;
  const raw = Math.max(0, t / cycleSec);
  const step = Math.floor(raw);
  const frac = raw - step;
  const n = list.length;
  const idxA = list[((step % n) + n) % n];
  const idxB = list[(((step + 1) % n) + n) % n];
  const blend = frac > 0.84 ? (frac - 0.84) / 0.16 : 0;

  // Lazy-load the next shrine painting right before transition starts
  if (frac > 0.65 && !getShrineGardenImage(idxB)) {
    loadShrineGarden(idxB);
  }

  const imgA = getShrineGardenImage(idxA);
  const imgB = getShrineGardenImage(idxB);
  const def = GARDEN_ARTWORKS[idxA] || GARDEN_ARTWORKS[0];

  // 1. Delicate Sidera Pluere falling starlight rain behind the shrine flowers
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rainCount = 26;
  for (let r = 0; r < rainCount; r++) {
    const rxBase = qHash(r * 19, isBhairavi ? 71 : 13);
    const ry = ((qHash(r * 31, 9) + t * (0.05 + qHash(r, 5) * 0.08)) % 1.15) - 0.1;
    const rx = ((rxBase - ry * 0.05) % 1 + 1) % 1;
    const sh = 0.45 + 0.55 * Math.sin(t * 2.2 + r * 1.7);
    const a = (0.12 + 0.18 * qHash(r, 2)) * sh * Math.sin(clamp(ry, 0, 1) * Math.PI) * weight;
    if (a <= 0.015) continue;
    const x0 = rx * w, y0 = ry * h;
    const len = (0.07 + qHash(r, 4) * 0.13) * h;
    const rgb = def.rainRgb[r % def.rainRgb.length];
    ctx.strokeStyle = `rgba(${rgb}, ${a.toFixed(3)})`;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 - len * 0.04, y0 + len);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Cohesive Quantum Spirit nocturnal wildflower cradle wrapping the lower base of the shrine
  const drawOne = (img, al, seed) => {
    if (!img || al <= 0.01) return;
    const iw = img.naturalWidth || img.width || 480;
    const ih = img.naturalHeight || img.height || 270;
    const asp = iw / Math.max(ih, 1);
    const drawW = w * 1.04;
    const drawH = drawW / asp;
    const x = (w - drawW) * 0.5 + Math.sin(t * 0.45 + seed) * 2.2;
    const y = h - drawH * 0.90;

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = clamp(al, 0, 1);
    ctx.drawImage(img, x, y, drawW, drawH);

    // Subtle breathing quantum light-echo
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = clamp(al * 0.22, 0, 0.28);
    const ex = x + Math.sin(t * 0.8 + seed) * 3.0;
    const ey = y - 2.0 + Math.cos(t * 0.7 + seed) * 1.5;
    ctx.drawImage(img, ex, ey, drawW * 1.012, drawH * 1.012);
    ctx.restore();
  };

  const baseAlpha = clamp(weight * 0.96, 0, 1);
  if (imgA && blend < 0.99) drawOne(imgA, baseAlpha * (1 - blend), idxA);
  if (imgB && blend > 0.01) drawOne(imgB, baseAlpha * blend, idxB);
  else if (!imgB && imgA && blend > 0.01) drawOne(imgA, baseAlpha, idxA);

  // 3. Pinprick glittering dewdrops twinkling across the shrine petals
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const spCount = 34;
  for (let i = 0; i < spCount; i++) {
    const sx = qHash(i * 17, isBhairavi ? 91 : 23) * w;
    const edgeLift = Math.pow(Math.abs((sx / Math.max(w, 1)) - 0.5) * 2, 1.5) * 0.14;
    const sy = (0.64 - edgeLift + qHash(i * 29, 41) * (0.35 + edgeLift)) * h;
    const tw = Math.pow(0.5 + 0.5 * Math.sin(t * (1.8 + qHash(i, 7) * 2.8) + i * 2.1), 3.4);
    const al = tw * 0.86 * weight;
    if (al <= 0.08) continue;
    const col = def.sparkPalette[i % def.sparkPalette.length];
    ctx.globalAlpha = al;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(sx, sy, 0.7 + tw * 1.1, 0, TAU);
    ctx.fill();
    if (tw > 0.65 && i % 3 === 0) {
      const cr = 2.4 + tw * 2.6;
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(sx - cr, sy); ctx.lineTo(sx + cr, sy);
      ctx.moveTo(sx, sy - cr * 1.15); ctx.lineTo(sx, sy + cr * 1.15);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSacredGeoBorder(ctx, cx, cy, rx, ry, t, weight, isBhairavi) {
  if (weight <= 0.02) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalCompositeOperation = 'lighter';

  const colGold = isBhairavi ? '255, 198, 128' : '245, 214, 143';
  const colAccent = isBhairavi ? '255, 92, 68' : '118, 206, 255';

  const rings = [0.88, 0.96];
  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const s = rings[rIdx];
    ctx.strokeStyle = `rgba(${rIdx === 0 ? colGold : colAccent}, ${(weight * (rIdx === 0 ? 0.19 : 0.12)).toFixed(3)})`;
    ctx.lineWidth = rIdx === 0 ? 0.9 : 0.65;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * s, ry * s, 0, 0, TAU);
    ctx.stroke();
  }

  // Slowly rotating subtle sacred petals (12 for Dhyanalinga, 11 for Bhairavi)
  const nPetals = isBhairavi ? 11 : 12;
  const rot = t * (isBhairavi ? -0.09 : 0.08);
  ctx.strokeStyle = `rgba(${colGold}, ${(weight * 0.15).toFixed(3)})`;
  ctx.lineWidth = 0.7;
  for (let i = 0; i < nPetals; i++) {
    const a = rot + (i / nPetals) * TAU;
    const x1 = Math.cos(a) * rx * 0.87;
    const y1 = Math.sin(a) * ry * 0.87;
    const x2 = Math.cos(a) * rx * 0.96;
    const y2 = Math.sin(a) * ry * 0.96;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  ctx.restore();
}

export function initShrineAuras(homeMenuEl) {
  if (typeof document === 'undefined' || !homeMenuEl) return { stop() {}, destroy() {} };
  const canvases = [...homeMenuEl.querySelectorAll('canvas.shrine-aura-canvas')];
  if (!canvases.length) return { stop() {}, destroy() {} };

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const instances = canvases.map((canvas, idx) => {
    const isBhairavi = canvas.dataset.shrine === 'linga-bhairavi';
    const ctx = canvas.getContext('2d');
    return { canvas, ctx, isBhairavi, phaseOffset: idx * 2.1, w: 0, h: 0 };
  });

  function resizeOne(inst) {
    const rect = inst.canvas.getBoundingClientRect();
    const dpr = Math.min(1.25, window.devicePixelRatio || 1);
    const w = Math.max(120, Math.round(rect.width));
    const h = Math.max(180, Math.round(rect.height));
    if (w !== inst.w || h !== inst.h || inst.canvas.width !== Math.round(w * dpr)) {
      inst.w = w;
      inst.h = h;
      inst.canvas.width = Math.round(w * dpr);
      inst.canvas.height = Math.round(h * dpr);
      inst.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function renderOne(inst, t) {
    if (!inst.ctx) return;
    resizeOne(inst);
    const { ctx, w, h, isBhairavi, phaseOffset } = inst;
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const rx = w * 0.435;
    const ry = h * 0.435;

    const cycle = t * 0.20 + phaseOffset;
    const geoW = 0.62 + 0.38 * Math.sin(cycle);
    const floraW = 0.88 + 0.12 * Math.sin(cycle + 1.2);

    drawSacredGeoBorder(ctx, cx, cy, rx, ry, t, geoW, isBhairavi);
    drawShrineNocturnalGarden(ctx, w, h, t, floraW, isBhairavi);
  }

  let rafId = 0;
  let lastPaint = 0;
  const startMs = performance.now();
  let destroyed = false;

  function tick(now) {
    rafId = 0;
    if (destroyed || document.hidden || homeMenuEl.classList.contains('hidden')) return;
    // Serene ~24fps cadence keeps Main Menu CPU nearly idle
    if (now - lastPaint >= 42) {
      lastPaint = now;
      const t = (now - startMs) * 0.001;
      for (const inst of instances) renderOne(inst, t);
    }
    if (!reduced) rafId = requestAnimationFrame(tick);
  }

  function start() {
    if (destroyed || homeMenuEl.classList.contains('hidden')) return;
    if (reduced) {
      for (const inst of instances) renderOne(inst, 1.8);
      return;
    }
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  const mo = new MutationObserver(() => {
    if (homeMenuEl.classList.contains('hidden')) stop();
    else start();
  });
  mo.observe(homeMenuEl, { attributes: true, attributeFilter: ['class'] });

  const onVisibility = () => {
    if (document.hidden) stop();
    else start();
  };
  document.addEventListener('visibilitychange', onVisibility);

  let resizeRaf = 0;
  const onResize = () => {
    if (!reduced || resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      start();
    });
  };
  window.addEventListener('resize', onResize);

  // Lazy-load ONLY the 2 initial compact ~55KB shrine WebPs (Dhyanalinga + Linga Bhairavi)
  const triggerRedraw = () => {
    if (!destroyed && !homeMenuEl.classList.contains('hidden')) {
      const t = (performance.now() - startMs) * 0.001;
      for (const inst of instances) renderOne(inst, t);
    }
  };
  loadShrineGarden(DHYANA_GARDENS[0], triggerRedraw);
  loadShrineGarden(BHAIRAVI_GARDENS[0], triggerRedraw);

  start();
  return {
    start,
    stop,
    destroy() {
      destroyed = true;
      stop();
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = 0;
      mo.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    },
  };
}
