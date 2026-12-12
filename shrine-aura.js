// Living sacred-geometry, sparkling-flowers, and morphing visual border aura
// framing the seamlessly feathered Dhyanalinga (left) and Linga Bhairavi (right)
// sanctuaries in the Main Menu. Pauses automatically whenever the menu is hidden.

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Shared hyper-real nocturnal wildflower emergence (natural asymmetrical bloomings, never a wreath).
let bloomsImg = null;
let bloomsReady = false;
const bloomsListeners = new Set();
function ensureBloomsImage(onReady) {
  if (bloomsReady) return bloomsImg;
  if (onReady) bloomsListeners.add(onReady);
  if (!bloomsImg && typeof Image !== 'undefined') {
    bloomsImg = new Image();
    bloomsImg.decoding = 'async';
    bloomsImg.onload = () => {
      bloomsReady = true;
      for (const fn of bloomsListeners) fn();
      bloomsListeners.clear();
    };
    bloomsImg.src = 'assets/flora-blooms.webp';
  }
  return bloomsImg;
}

function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawSparkle(ctx, x, y, r, color, alpha) {
  if (alpha <= 0.02 || r <= 0.3) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.7, r * 0.16);
  ctx.beginPath();
  ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
  ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
  ctx.stroke();
  const d = r * 0.42;
  ctx.beginPath();
  ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d);
  ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d);
  ctx.stroke();
  ctx.fillStyle = '#fff9eb';
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.6, r * 0.19), 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawSacredGeoBorder(ctx, cx, cy, rx, ry, t, weight, isBhairavi) {
  if (weight <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const mainCol = isBhairavi ? '255,140,95' : '240,185,112';
  const accentCol = isBhairavi ? '235,58,92' : '212,134,74';

  // Outer elliptical sacred double-filigree halo
  for (let k = 0; k < 2; k++) {
    const sc = 1.0 + k * 0.065;
    ctx.strokeStyle = `rgba(${k ? accentCol : mainCol},${(0.28 - k * 0.09) * weight})`;
    ctx.lineWidth = k ? 0.75 : 1.05;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * sc, ry * sc, 0, 0, TAU);
    ctx.stroke();
  }

  // Slowly revolving lotus-petal filigree crown & Girih star vertices along the ellipse
  const petals = isBhairavi ? 18 : 14;
  const rot = t * (isBhairavi ? -0.07 : 0.055);
  ctx.strokeStyle = `rgba(${mainCol},${0.34 * weight})`;
  ctx.lineWidth = 0.85;
  for (let i = 0; i < petals; i++) {
    const a0 = (i / petals) * TAU + rot;
    const a1 = ((i + 0.5) / petals) * TAU + rot;
    const a2 = ((i + 1) / petals) * TAU + rot;
    const x0 = cx + Math.cos(a0) * rx * 0.96;
    const y0 = cy + Math.sin(a0) * ry * 0.96;
    const x1 = cx + Math.cos(a1) * rx * 1.11;
    const y1 = cy + Math.sin(a1) * ry * 1.11;
    const x2 = cx + Math.cos(a2) * rx * 0.96;
    const y2 = cy + Math.sin(a2) * ry * 0.96;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x1, y1, x2, y2);
    ctx.stroke();
  }

  // Interlocking sacred triangles (Trikona / Sri Yantra) breathing gently at top and bottom poles
  const triScale = 1.05 + 0.03 * Math.sin(t * 0.7);
  ctx.strokeStyle = `rgba(${accentCol},${0.30 * weight})`;
  ctx.lineWidth = 0.9;
  for (let dir = -1; dir <= 1; dir += 2) {
    ctx.beginPath();
    for (let k = 0; k <= 3; k++) {
      const a = (k / 3) * TAU + (dir < 0 ? -Math.PI / 2 : Math.PI / 2) + rot * 0.4 * dir;
      const px = cx + Math.cos(a) * rx * triScale;
      const py = cy + Math.sin(a) * ry * triScale;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // 7-chakra harmonic gold beads flanking both sides
  const scBead = clamp(Math.min(rx, ry) / 115, 0.9, 2.2);
  for (let c = 0; c < 7; c++) {
    const f = (c / 6) * 2 - 1;
    const by = cy + f * ry * 0.78;
    const bxOff = rx * Math.sqrt(Math.max(0.08, 1 - f * f * 0.68)) * 1.05;
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.6 - c * 0.85);
    for (let side = -1; side <= 1; side += 2) {
      drawSparkle(ctx, cx + side * bxOff, by, (2.8 + pulse * 2.6) * scBead, `rgba(${mainCol},0.92)`, (0.40 + 0.48 * pulse) * weight);
    }
  }
  ctx.restore();
}

function drawSparklingFloraBorder(ctx, w, h, cx, cy, rx, ry, t, weight, sparkles, rain, isBhairavi) {
  if (weight <= 0.01) return;
  ctx.save();

  // Organic living quantum-field shimmer radiating softly from the wild botanical emergences.
  const qAnchorX = isBhairavi ? w * 0.80 : w * 0.20;
  const qAnchorY = h * 0.78;
  const qOffX = isBhairavi ? w * 0.14 : w * 0.86;
  const qOffY = h * 0.88;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const qHalo = ctx.createRadialGradient(qAnchorX, qAnchorY, 4, qAnchorX, qAnchorY, Math.max(w, h) * 0.44);
  const qHueA = isBhairavi ? '255,148,118' : '116,174,255';
  const qHueB = isBhairavi ? '255,204,116' : '242,196,128';
  qHalo.addColorStop(0, `rgba(${qHueB},${0.18 * weight})`);
  qHalo.addColorStop(0.42, `rgba(${qHueA},${0.11 * weight})`);
  qHalo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = qHalo;
  ctx.fillRect(0, 0, w, h);

  // Coherent quantum standing-wave interference ripples expanding gently around the blooming clusters.
  const waveCount = 5;
  for (let i = 0; i < waveCount; i++) {
    const phase = ((((t * 0.22 + i / waveCount + (isBhairavi ? 0.37 : 0)) % 1) + 1) % 1);
    const radX = Math.max(1, w * (0.14 + phase * 0.40));
    const radY = Math.max(1, h * (0.12 + phase * 0.36));
    const fade = Math.sin(phase * Math.PI) * (1 - phase * 0.45);
    ctx.strokeStyle = i % 2 === 0
      ? `rgba(${qHueA},${0.22 * fade * weight})`
      : `rgba(${qHueB},${0.20 * fade * weight})`;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    const segs = 40;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * TAU;
      const harmonic = 1 + 0.045 * Math.sin(a * 5 + t * 1.4 + i) + 0.025 * Math.cos(a * 8 - t * 1.1);
      const px = qAnchorX + Math.cos(a) * radX * harmonic;
      const py = qAnchorY + Math.sin(a) * radY * harmonic;
      if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // Delicate secondary quantum ripple around the smaller opposite corner offshoot.
  for (let i = 0; i < 2; i++) {
    const phase = ((((t * 0.19 + i * 0.5 + 0.2) % 1) + 1) % 1);
    const fade = Math.sin(phase * Math.PI);
    ctx.strokeStyle = `rgba(${qHueB},${0.16 * fade * weight})`;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.ellipse(qOffX, qOffY, Math.max(1, w * (0.08 + phase * 0.18)), Math.max(1, h * (0.06 + phase * 0.14)), 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  // Hyper-real natural nocturnal wildflower emergences rising organically from the shadows (never a wreath).
  if (bloomsReady && bloomsImg) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const breathe = 1.01 + 0.022 * Math.sin(t * 0.48 + (isBhairavi ? 2.1 : 0));
    const swayX = Math.sin(t * 0.58 + (isBhairavi ? 1.7 : 0)) * (w * 0.007);
    const swayY = Math.cos(t * 0.44 + (isBhairavi ? 0.9 : 0)) * (h * 0.004);
    const scaleBoost = isBhairavi ? 1.03 : 1.00;
    const drawW = w * 1.02 * scaleBoost * breathe;
    const drawH = h * 0.94 * scaleBoost * breathe;
    ctx.globalAlpha = clamp(0.90 * weight, 0, 0.96);
    ctx.translate(cx + swayX, cy - h * 0.015 + swayY);
    if (isBhairavi) ctx.scale(-1, 1);
    ctx.drawImage(bloomsImg, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();
  }

  ctx.globalCompositeOperation = 'lighter';

  // Ultra-fine vertical silk-silver and champagne-gold starlight rain threads along the outer cosmos.
  for (let i = 0; i < rain.length; i++) {
    const r = rain[i];
    const x = r.x * w;
    const y = ((r.y + t * r.speed) % 1.16 - 0.08) * h;
    const dx = (x - cx) / (rx * 0.90);
    const dy = (y - cy) / (ry * 0.90);
    const edgeMask = clamp((Math.hypot(dx, dy) - 0.54) / 0.48, 0, 1);
    if (edgeMask <= 0.04) continue;
    const len = r.len * h;
    const grad = ctx.createLinearGradient(x, y - len, x, y);
    grad.addColorStop(0, 'rgba(205,222,255,0)');
    grad.addColorStop(0.7, `rgba(218,228,255,${0.26 * edgeMask * weight})`);
    grad.addColorStop(1, `rgba(255,238,188,${0.64 * edgeMask * weight})`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = r.w;
    ctx.beginPath();
    ctx.moveTo(x, y - len);
    ctx.lineTo(x, y);
    ctx.stroke();
    if (r.spark > 0.52) {
      const tw = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * r.twSpeed + r.phase), 4);
      drawSparkle(ctx, x, y, 1.5 + tw * 2.4, '#fff2d2', tw * edgeMask * weight * 0.92);
    }
  }

  // Quantum probability cloud of microscopic biophoton & diamond dew sparkles hovering around the wild blooms.
  const scSp = clamp(Math.min(w, h) / 300, 0.85, 1.9);
  for (let i = 0; i < sparkles.length; i++) {
    const sp = sparkles[i];
    const sway = Math.sin(t * 0.58 + sp.phase * 0.35 + (isBhairavi ? 1.7 : 0)) * (w * 0.008);
    const driftY = Math.cos(t * 0.46 + sp.phase) * (h * 0.007);
    const sx = (isBhairavi ? 1 - sp.x : sp.x) * w + sway;
    const sy = sp.y * h + driftY;
    const tw = Math.pow(0.5 + 0.5 * Math.sin(t * sp.twSpeed + sp.phase), 5);
    const alpha = (0.14 + 0.86 * tw) * weight * sp.gain;
    if (alpha <= 0.04) continue;
    const radius = (sp.r * (0.55 + tw * 1.15)) * scSp;
    if (sp.isCross) {
      drawSparkle(ctx, sx, sy, radius, sp.col, alpha);
    } else {
      ctx.fillStyle = sp.col;
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.55, radius * 0.34), 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawMorphingVisualsBorder(ctx, cx, cy, rx, ry, t, hexW, chromaW, isBhairavi) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Hexapole Matrix: orbiting CMYK/gold quantized sparks and crisp telemetry ticks along the outer halo
  if (hexW > 0.01) {
    const cmyk = ['#22f0ff', '#ff2e98', '#ffd84a', '#9c6bff'];
    const count = 36;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + t * 0.14;
      const rad = 1.03 + 0.07 * Math.sin(a * 6 - t * 1.4);
      const px = Math.round((cx + Math.cos(a) * rx * rad) * 0.5) * 2;
      const py = Math.round((cy + Math.sin(a) * ry * rad) * 0.5) * 2;
      const pulse = 0.45 + 0.55 * Math.sin(t * 2.8 + i * 0.7);
      ctx.fillStyle = cmyk[i % cmyk.length];
      ctx.globalAlpha = 0.48 * pulse * hexW;
      ctx.fillRect(px - 1, py - 1, 2.2, 2.2);
    }
    // Fine 6-pole hexagonal perimeter ring
    ctx.globalAlpha = 0.30 * hexW;
    ctx.strokeStyle = isBhairavi ? '#ff6488' : '#7ae8ff';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * TAU + Math.PI / 6 + t * 0.05;
      const x = cx + Math.cos(a) * rx * 1.12;
      const y = cy + Math.sin(a) * ry * 1.12;
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Chromatic Op-Orb & Molten Gold Wave: undulating RGB-fringed harmonic ribbons around the ellipse
  if (chromaW > 0.01) {
    const bands = [
      { col: isBhairavi ? '255,68,84' : '64,132,255', dx: -1.8, phase: 0 },
      { col: '255,224,160', dx: 0, phase: 0.4 },
      { col: isBhairavi ? '255,184,64' : '240,68,110', dx: 1.8, phase: 0.8 },
    ];
    for (const b of bands) {
      ctx.strokeStyle = `rgba(${b.col},${0.34 * chromaW})`;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      const segs = 64;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * TAU;
        const ripple = 1.04 + 0.055 * Math.sin(a * 7 + t * 1.3 + b.phase) + 0.025 * Math.cos(a * 11 - t * 0.9);
        const x = cx + Math.cos(a) * rx * ripple + b.dx;
        const y = cy + Math.sin(a) * ry * ripple;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  ctx.restore();
}

function buildParticles(seed, isBhairavi) {
  const rnd = seeded(seed);
  const glintCols = isBhairavi
    ? ['#fff4d8', '#ffd278', '#ffe4b8', '#b8d6ff', '#ffb8d0', '#ffffff']
    : ['#fff6de', '#ffe0a2', '#b8dcff', '#d6c2ff', '#ffd6c2', '#ffffff'];

  // Distribute microscopic quantum-field biophotons organically around the natural wildflower emergences
  // matching assets/flora-blooms.webp: tall spire rising up the left flank, lush lower-left peony/tulip cluster,
  // and delicate natural offshoot low on the right corner.
  const sparkles = [];
  // 1) Tall delphinium spire & rising left-flank quantum aura (28 quanta)
  for (let i = 0; i < 28; i++) {
    const tRise = rnd();
    const x = 0.02 + rnd() * (0.28 + tRise * 0.12);
    const y = 0.24 + tRise * 0.72;
    const isCross = rnd() > 0.60;
    sparkles.push({
      x: clamp(x, 0.02, 0.48),
      y: clamp(y, 0.22, 0.97),
      r: isCross ? (1.8 + rnd() * 2.8) : (1.1 + rnd() * 2.0),
      col: glintCols[i % glintCols.length],
      phase: rnd() * TAU,
      twSpeed: 1.8 + rnd() * 3.5,
      gain: 0.65 + rnd() * 0.35,
      isCross,
    });
  }
  // 2) Lush lower-left peony, tulip & anemone blooming core + outer quantum halo (28 quanta)
  for (let i = 0; i < 28; i++) {
    const a = rnd() * TAU;
    const dist = Math.sqrt(rnd());
    const x = 0.22 + Math.cos(a) * dist * 0.28;
    const y = 0.80 + Math.sin(a) * dist * 0.20;
    const isCross = rnd() > 0.56;
    sparkles.push({
      x: clamp(x, 0.02, 0.58),
      y: clamp(y, 0.54, 0.98),
      r: isCross ? (2.0 + rnd() * 3.1) : (1.2 + rnd() * 2.2),
      col: glintCols[(i + 2) % glintCols.length],
      phase: rnd() * TAU,
      twSpeed: 2.0 + rnd() * 3.6,
      gain: 0.70 + rnd() * 0.30,
      isCross,
    });
  }
  // 3) Smaller natural lower-right offshoot emergence & its biophotonic aura (16 quanta)
  for (let i = 0; i < 16; i++) {
    const x = 0.66 + rnd() * 0.32;
    const y = 0.72 + rnd() * 0.26;
    const isCross = rnd() > 0.64;
    sparkles.push({
      x: clamp(x, 0.64, 0.98),
      y: clamp(y, 0.70, 0.98),
      r: isCross ? (1.7 + rnd() * 2.4) : (1.0 + rnd() * 1.9),
      col: glintCols[(i + 4) % glintCols.length],
      phase: rnd() * TAU,
      twSpeed: 1.9 + rnd() * 3.2,
      gain: 0.62 + rnd() * 0.38,
      isCross,
    });
  }

  // Delicate hairline vertical starlight rain filaments.
  const rain = [];
  for (let i = 0; i < 34; i++) {
    rain.push({
      x: 0.03 + rnd() * 0.94,
      y: rnd(),
      len: 0.07 + rnd() * 0.14,
      speed: 0.032 + rnd() * 0.055,
      w: 0.38 + rnd() * 0.38,
      spark: rnd(),
      twSpeed: 2.4 + rnd() * 3.2,
      phase: rnd() * TAU,
    });
  }
  return { sparkles, rain };
}

export function initShrineAuras(homeMenuEl) {
  if (typeof document === 'undefined' || !homeMenuEl) return { stop() {} };
  const canvases = [...homeMenuEl.querySelectorAll('canvas.shrine-aura-canvas')];
  if (!canvases.length) return { stop() {} };

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const instances = canvases.map((canvas, idx) => {
    const isBhairavi = canvas.dataset.shrine === 'linga-bhairavi';
    const ctx = canvas.getContext('2d');
    const data = buildParticles(isBhairavi ? 7741 : 3319, isBhairavi);
    return { canvas, ctx, isBhairavi, phaseOffset: idx * 3.14, data, w: 0, h: 0 };
  });

  function resizeOne(inst) {
    const rect = inst.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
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
    const { ctx, w, h, isBhairavi, phaseOffset, data } = inst;
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const rx = w * 0.435;
    const ry = h * 0.435;

    // Continuous smooth morphing across Sacred Geometry, Sparkling Flowers, Hexapole Sparks, and Chromatic Ribbons
    const cycle = t * 0.24 + phaseOffset;
    const geoW = 0.56 + 0.44 * Math.sin(cycle);
    const floraW = 0.72 + 0.28 * Math.sin(cycle + 1.55);
    const hexW = Math.max(0, Math.sin(cycle + 3.10)) * 0.72;
    const chromaW = Math.max(0, Math.sin(cycle + 4.65)) * 0.78;

    drawSacredGeoBorder(ctx, cx, cy, rx, ry, t, geoW, isBhairavi);
    drawSparklingFloraBorder(ctx, w, h, cx, cy, rx, ry, t, floraW, data.sparkles, data.rain, isBhairavi);
    drawMorphingVisualsBorder(ctx, cx, cy, rx, ry, t, hexW, chromaW, isBhairavi);
  }

  let rafId = 0;
  let lastPaint = 0;
  const startMs = performance.now();

  function tick(now) {
    rafId = 0;
    if (document.hidden || homeMenuEl.classList.contains('hidden')) return;
    // Smooth ~30fps cadence for decorative border aura keeps CPU ultra-low
    if (now - lastPaint >= 32) {
      lastPaint = now;
      const t = (now - startMs) * 0.001;
      for (const inst of instances) renderOne(inst, t);
    }
    if (!reduced) rafId = requestAnimationFrame(tick);
  }

  let destroyed = false;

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

  // With reduced motion there is no loop to pick up a new size, so the still frame is redrawn once per resize.
  let resizeRaf = 0;
  const onResize = () => {
    if (!reduced || resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      start();
    });
  };
  window.addEventListener('resize', onResize);

  const onBloomsReady = () => {
    if (!destroyed && !homeMenuEl.classList.contains('hidden')) {
      for (const inst of instances) renderOne(inst, (performance.now() - startMs) * 0.001);
    }
  };
  ensureBloomsImage(onBloomsReady);

  start();
  return {
    start,
    stop,
    destroy() {
      destroyed = true;
      bloomsListeners.delete(onBloomsReady);
      stop();
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = 0;
      mo.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    },
  };
}
