// Living sacred-geometry, sparkling-flowers, and morphing visual border aura
// framing the seamlessly feathered Dhyanalinga (left) and Linga Bhairavi (right)
// sanctuaries in the Main Menu. Pauses automatically whenever the menu is hidden.

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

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

function drawSparklingFloraBorder(ctx, w, h, cx, cy, rx, ry, t, weight, flowers, rain, isBhairavi) {
  if (weight <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Descending golden starlight rain threads along the outer veil
  for (let i = 0; i < rain.length; i++) {
    const r = rain[i];
    const x = r.x * w;
    const y = ((r.y + t * r.speed) % 1.15 - 0.08) * h;
    const dx = (x - cx) / (rx * 0.92);
    const dy = (y - cy) / (ry * 0.92);
    const edgeMask = clamp((Math.hypot(dx, dy) - 0.62) / 0.55, 0, 1);
    if (edgeMask <= 0.04) continue;
    const len = r.len * h;
    const grad = ctx.createLinearGradient(x, y - len, x, y);
    grad.addColorStop(0, 'rgba(255,222,155,0)');
    grad.addColorStop(1, `rgba(255,232,175,${0.52 * edgeMask * weight})`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = r.w;
    ctx.beginPath();
    ctx.moveTo(x, y - len);
    ctx.lineTo(x, y);
    ctx.stroke();
    if (r.spark > 0.55) {
      const tw = 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(t * r.twSpeed + r.phase), 3);
      drawSparkle(ctx, x, y, 2.4 + tw * 3.0, '#ffe8b8', tw * edgeMask * weight * 0.85);
    }
  }

  // Luminous jewel-toned nocturnal flowers blooming gracefully around the lower & flanking perimeter
  const scFl = clamp(Math.min(w, h) / 280, 0.9, 2.3);
  for (let i = 0; i < flowers.length; i++) {
    const fl = flowers[i];
    const sway = Math.sin(t * 0.85 + fl.phase) * 2.6 * scFl;
    const fx = fl.x * w + sway;
    const fy = fl.y * h;
    const bloom = (0.78 + 0.22 * Math.sin(t * 1.1 + fl.phase)) * fl.r * scFl;

    // Soft backlit botanical glow
    const halo = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, bloom * 3.1);
    halo.addColorStop(0, `rgba(${fl.col},${0.42 * weight})`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(fx, fy, bloom * 3.1, 0, TAU);
    ctx.fill();

    // 5 or 6 translucent glowing petals
    const nPetals = fl.petals;
    for (let p = 0; p < nPetals; p++) {
      const a = (p / nPetals) * TAU + fl.rot + sway * 0.02;
      const px = fx + Math.cos(a) * bloom * 0.68;
      const py = fy + Math.sin(a) * bloom * 0.68;
      ctx.fillStyle = `rgba(${fl.col},${0.56 * weight})`;
      ctx.beginPath();
      ctx.ellipse(px, py, bloom * 0.56, bloom * 0.28, a, 0, TAU);
      ctx.fill();
    }
    // Golden pollen heart + asynchronous prismatic twinkle
    const tw = Math.pow(0.5 + 0.5 * Math.sin(t * (2.6 + fl.tw) + fl.phase * 2.1), 4);
    drawSparkle(
      ctx, fx, fy,
      bloom * (0.55 + tw * 1.15),
      isBhairavi ? '#ffd878' : '#fff0c8',
      (0.35 + 0.65 * tw) * weight,
    );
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
  const jewelCols = isBhairavi
    ? ['255,96,120', '255,184,76', '236,64,118', '255,142,102', '196,110,255']
    : ['255,168,142', '104,148,255', '255,212,126', '214,122,235', '92,216,174'];

  // Place flowers gracefully along the bottom arc and flanking edges (outside the central Linga)
  const flowers = [];
  const fCount = 15;
  for (let i = 0; i < fCount; i++) {
    const edgeSlot = i / (fCount - 1);
    const angle = Math.PI * 0.08 + edgeSlot * Math.PI * 0.84; // bottom & flanks horseshoe
    const dist = 0.37 + rnd() * 0.11;
    const x = 0.5 + Math.cos(angle) * dist * 1.06 + (rnd() - 0.5) * 0.05;
    const y = 0.54 + Math.sin(angle) * dist * 0.92 + (rnd() - 0.5) * 0.04;
    flowers.push({
      x: clamp(x, 0.08, 0.92),
      y: clamp(y, 0.16, 0.92),
      r: 3.4 + rnd() * 4.4,
      petals: rnd() > 0.45 ? 5 : 6,
      rot: rnd() * TAU,
      col: jewelCols[i % jewelCols.length],
      phase: rnd() * TAU,
      tw: rnd() * 2.2,
    });
  }
  // Add a few delicate upper-arch star blossoms
  for (let i = 0; i < 6; i++) {
    const angle = -Math.PI * 0.14 - (i / 5) * Math.PI * 0.72;
    flowers.push({
      x: clamp(0.5 + Math.cos(angle) * (0.41 + rnd() * 0.06), 0.10, 0.90),
      y: clamp(0.46 + Math.sin(angle) * (0.40 + rnd() * 0.05), 0.08, 0.50),
      r: 2.5 + rnd() * 2.8,
      petals: 5,
      rot: rnd() * TAU,
      col: jewelCols[(i + 2) % jewelCols.length],
      phase: rnd() * TAU,
      tw: 1.0 + rnd() * 2.5,
    });
  }

  const rain = [];
  for (let i = 0; i < 24; i++) {
    rain.push({
      x: 0.05 + rnd() * 0.90,
      y: rnd(),
      len: 0.06 + rnd() * 0.12,
      speed: 0.04 + rnd() * 0.06,
      w: 0.5 + rnd() * 0.65,
      spark: rnd(),
      twSpeed: 2.2 + rnd() * 2.6,
      phase: rnd() * TAU,
    });
  }
  return { flowers, rain };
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
    const geoW = 0.58 + 0.42 * Math.sin(cycle);
    const floraW = 0.62 + 0.38 * Math.sin(cycle + 1.55);
    const hexW = Math.max(0, Math.sin(cycle + 3.10)) * 0.72;
    const chromaW = Math.max(0, Math.sin(cycle + 4.65)) * 0.78;

    drawSacredGeoBorder(ctx, cx, cy, rx, ry, t, geoW, isBhairavi);
    drawSparklingFloraBorder(ctx, w, h, cx, cy, rx, ry, t, floraW, data.flowers, data.rain, isBhairavi);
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
