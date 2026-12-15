// Living sacred-geometry, sparkling-flowers, and morphing visual border aura
// framing the seamlessly feathered Dhyanalinga (left) and Linga Bhairavi (right)
// sanctuaries in the Main Menu. Pauses automatically whenever the menu is hidden.

import { getHeroBloomSprites, getHeroBloomReadyCount, loadHeroBlooms } from './blooms-cache.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

const iconicSprites = getHeroBloomSprites();
const bloomsListeners = new Set();

function ensureBloomsAtlas(onReady) {
  if (onReady) bloomsListeners.add(onReady);
  loadHeroBlooms(() => {
    for (const fn of bloomsListeners) fn();
    if (getHeroBloomReadyCount() >= iconicSprites.length) bloomsListeners.clear();
  });
  return iconicSprites;
}

// 7 matching Quantum Spirit fluorescent nocturnal bouquet themes for the Main Menu shrine blossoms
const SHRINE_BOUQUETS = [
  { forms: [1, 13, 6, 3, 2, 0, 15, 7],   vars: [1, 2, 1, 3, 0] }, // Media Nocte Fluorescent Cobalt & Orchid
  { forms: [12, 7, 4, 1, 13, 10, 3, 15], vars: [1, 3, 1, 4, 0] }, // Sidera Pluere Bioluminescent Starlight
  { forms: [14, 11, 5, 9, 6, 13, 2, 15], vars: [2, 1, 2, 4, 0] }, // Nox Fluorescens Neon Magenta & Violet
  { forms: [15, 13, 12, 7, 4, 1, 8, 10], vars: [3, 1, 3, 4, 0] }, // Biolumina Viridis Phosphor Emerald
  { forms: [1, 9, 13, 7, 12, 6, 3, 14],  vars: [1, 2, 3, 1, 0] }, // Flores Turris Electric Midnight Spires
  { forms: [0, 14, 5, 2, 8, 11, 10, 15], vars: [4, 2, 4, 0, 1] }, // Ignis Noctis Incandescent Coral & Gold
  { forms: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], vars: [1, 2, 3, 4, 0] }, // Full Fluorescent Garden
];

// Fast deterministic integer hash for organic twinkling embers & blossom transitions.
function qHash(a, b) {
  let x = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) | 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function drawShrineIconicBouquet(ctx, w, h, t, weight, isBhairavi) {
  if (getHeroBloomReadyCount() < 1) return;
  const bIdx = (Math.floor(t / 13.0) + (isBhairavi ? 2 : 0)) % SHRINE_BOUQUETS.length;
  const theme = SHRINE_BOUQUETS[bIdx];
  const pool = theme.forms.filter((idx) => iconicSprites[idx]);
  if (pool.length === 0) return;

  // Delicate Quantum Spirit "Sidera Pluere" falling starlight rain behind the shrine blossoms
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rainCount = 30;
  for (let r = 0; r < rainCount; r++) {
    const rxBase = qHash(r * 19, isBhairavi ? 71 : 13);
    const ry = ((qHash(r * 31, 9) + t * (0.06 + qHash(r, 5) * 0.09)) % 1.15) - 0.1;
    const rx = ((rxBase - ry * 0.08) % 1 + 1) % 1;
    const sh = 0.45 + 0.55 * Math.sin(t * 2.4 + r * 1.7);
    const a = (0.14 + 0.20 * qHash(r, 2)) * sh * Math.sin(clamp(ry, 0, 1) * Math.PI) * weight;
    if (a <= 0.015) continue;
    const x0 = rx * w, y0 = ry * h;
    const len = (0.08 + qHash(r, 4) * 0.14) * h;
    const rgb = (isBhairavi && r % 2 === 0) ? '255,152,218' : (r % 3 === 0 ? '255,222,150' : '118,236,255');
    ctx.strokeStyle = `rgba(${rgb}, ${a.toFixed(3)})`;
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 - len * 0.08, y0 + len);
    ctx.stroke();
  }
  ctx.restore();

  // Sculpted, tightly gathered offering BOUQUET radiating from ONE focal stem tie-point (nexusX = 0.50)
  // seated gracefully above the shrine title text (zero wildgrowth edge-strip!).
  const nexusX = w * 0.50;
  const nexusY = h * 0.935;
  const baseUnit = Math.min(w, h);

  // 0. Standing Quantum Wave Function |psi|^2 shimmering beneath each gathered offering bouquet
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let ring = 0; ring < 4; ring++) {
    const phase = ((ring / 4) + t * 0.14) % 1.0;
    const rad = baseUnit * (0.10 + phase * 0.36);
    const a = Math.sin(phase * Math.PI) * 0.20 * weight;
    if (a <= 0.015) continue;
    ctx.strokeStyle = (ring % 2 === 0)
      ? (isBhairavi ? `rgba(255, 118, 212, ${a.toFixed(3)})` : `rgba(88, 236, 255, ${a.toFixed(3)})`)
      : `rgba(255, 224, 146, ${(a * 0.78).toFixed(3)})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    const mHarm = 5 + (ring % 2) * 2;
    for (let k = 0; k <= 32; k++) {
      const th = (k / 32) * TAU;
      const psi = 1.0 + 0.11 * Math.sin(mHarm * th - t * (1.5 + ring * 0.3));
      const rx = nexusX + Math.cos(th) * rad * psi * 1.06;
      const ry = (nexusY - baseUnit * 0.12) + Math.sin(th) * rad * psi * 0.72;
      if (k === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  // 1. Delicate fern collar fanned neatly from the single bouquet tie-point
  const fern = iconicSprites[15];
  if (fern) {
    const fernFronds = 5;
    for (let f = 0; f < fernFronds; f++) {
      const u = (f / (fernFronds - 1)) * 2 - 1;
      const ang = u * 1.08 + Math.sin(t * 0.65 + f * 1.3) * 0.035;
      const drawH = baseUnit * 0.24 * (0.88 + 0.14 * (1 - Math.abs(u) * 0.3));
      const asp = fern.w / Math.max(fern.h, 1);
      const dw = asp >= 1 ? drawH : drawH * asp;
      const dh = asp >= 1 ? drawH / asp : drawH;
      const fVar = theme.vars[f % theme.vars.length];
      const fImg = (fern.variants && fern.variants[fVar % fern.variants.length]) || fern.canvas;
      const fGlow = (fern.glowVariants && fern.glowVariants[(fVar || 3) % fern.glowVariants.length]) || fImg;
      ctx.save();
      ctx.translate(nexusX, nexusY);
      ctx.rotate(ang);
      ctx.globalAlpha = clamp(weight * 0.78, 0, 1);
      ctx.drawImage(fImg, -dw * 0.5, -dh * 0.88, dw, dh);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(weight * 0.26, 0, 1);
      ctx.drawImage(fGlow, -dw * 0.5, -dh * 0.88, dw, dh);
      ctx.restore();
    }
  }

  // 2. 18 smaller, finely detailed fluorescent miniature flowers arranged in a tight 3-tier oval bouquet
  const count = 18;
  for (let i = 0; i < count; i++) {
    const tier = i < 7 ? 0 : (i < 13 ? 1 : 2);
    const uFan = (((i * 0.61803398875) % 1) * 2 - 1);
    const seed = (isBhairavi ? 900 : 200) + i * 37;
    const dur = 3.2 + qHash(seed, 3) * 2.4;
    const cyc = (t + qHash(seed, 7) * 24.0) / dur;
    const tick = Math.floor(cyc);
    const frac = cyc - tick;
    const blend = clamp((frac - 0.14) / 0.74, 0, 1);
    const morphEnergy = Math.sin(blend * Math.PI);

    const idxA = pool[Math.floor(qHash(tick * 29 + seed, 11) * pool.length)];
    const idxB = pool[Math.floor(qHash((tick + 1) * 29 + seed, 11) * pool.length)];
    const spA = iconicSprites[idxA];
    const spB = iconicSprites[idxB];
    if (!spA) continue;

    const varA = theme.vars[(tick + i) % theme.vars.length];
    const varB = theme.vars[(tick + 1 + i) % theme.vars.length];
    const imgA = (spA.variants && spA.variants[varA % spA.variants.length]) || spA.canvas;
    const glowA = (spA.glowVariants && spA.glowVariants[(varA || 1) % spA.glowVariants.length]) || imgA;
    const imgB = spB ? ((spB.variants && spB.variants[varB % spB.variants.length]) || spB.canvas) : null;
    const glowB = spB ? ((spB.glowVariants && spB.glowVariants[(varB || 2) % spB.glowVariants.length]) || imgB) : null;
    if (!imgA) continue;

    const spread = tier === 0 ? 0.84 : (tier === 1 ? 0.98 : 1.08);
    const sway = Math.sin(t * (0.58 + (i % 4) * 0.14) + seed) * 0.04;
    const ang = uFan * spread + sway;
    const rMin = tier === 0 ? 0.28 : (tier === 1 ? 0.18 : 0.10);
    const rMax = tier === 0 ? 0.42 : (tier === 1 ? 0.30 : 0.20);
    const dome = 0.80 + 0.24 * Math.cos(uFan * Math.PI * 0.5);
    const rad = (rMin + (rMax - rMin) * qHash(seed, 5)) * dome * baseUnit;

    const tipX = nexusX + Math.sin(ang) * rad * 0.96;
    const tipY = nexusY - Math.cos(ang) * rad * 0.88;
    const tierAlpha = tier === 0 ? 0.78 : (tier === 1 ? 0.92 : 1.0);
    const archSide = uFan < 0 ? -1 : 1;

    // Graceful curved bouquet stem radiating from the single gathered tie-point
    ctx.save();
    ctx.globalAlpha = clamp(weight * tierAlpha * 0.84, 0, 1);
    ctx.strokeStyle = isBhairavi ? 'rgba(68, 30, 56, 0.86)' : 'rgba(20, 62, 74, 0.86)';
    ctx.lineWidth = tier === 2 ? 1.2 : 0.95;
    ctx.beginPath();
    ctx.moveTo(nexusX, nexusY);
    ctx.quadraticCurveTo(nexusX + Math.sin(ang) * rad * 0.38, (nexusY + tipY) * 0.54, tipX, tipY);
    ctx.stroke();

    // Smaller, jewel-like miniature flower rendered as a Quantum Superposition of 3 simultaneous
    // states of the SAME flower (emerging echo -1, soul core 0, expanded fluorescent ghost +1)
    const baseSz = tier === 0 ? 0.112 : (tier === 1 ? 0.128 : 0.104);
    const sz = baseUnit * (baseSz + 0.018 * Math.sin(frac * Math.PI));
    const fluorWave = 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(t * 1.25 + seed));
    const fluorAmt = clamp(morphEnergy * 0.68 + fluorWave * 0.38, 0.24, 0.94);

    const drawQuantumShrineFlower = (sp, baseVar, baseScale, rot0, alpha0, ph) => {
      const asp = sp.w / Math.max(sp.h, 1);
      const dw = asp >= 1 ? baseScale : baseScale * asp;
      const dh = asp >= 1 ? baseScale / asp : baseScale;
      const disp = 3.2 + 2.8 * fluorAmt;
      const echoes = [
        { n: -1, sc: 0.84, dRot: -0.14, dx: -disp * archSide, dy: -1.2, vOff: 1, aMul: 0.44, glow: true },
        { n:  1, sc: 1.18, dRot:  0.14, dx:  disp * archSide, dy:  1.2, vOff: 2, aMul: 0.38, glow: true },
        { n:  0, sc: 1.00, dRot:  0.00, dx:  0,               dy:  0,   vOff: 0, aMul: 0.94, glow: false },
      ];
      for (let e = 0; e < echoes.length; e++) {
        const ec = echoes[e];
        const prob = ec.n === 0 ? 1.0 : (0.45 + 0.55 * Math.pow(Math.cos(t * 1.1 + ph + ec.n), 2));
        const vIdx = ec.n === 0 ? baseVar : ((baseVar + ec.vOff) % 5 || ec.vOff);
        const src = ec.glow
          ? ((sp.glowVariants && sp.glowVariants[vIdx % sp.glowVariants.length]) || sp.canvas)
          : ((sp.variants && sp.variants[vIdx % sp.variants.length]) || sp.canvas);
        ctx.save();
        ctx.translate(ec.dx, ec.dy);
        ctx.rotate(rot0 + ec.dRot * archSide);
        if (ec.glow) ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(alpha0 * ec.aMul * prob, 0, 1);
        ctx.drawImage(src, -dw * ec.sc * 0.5, -dh * ec.sc * 0.65, dw * ec.sc, dh * ec.sc);
        ctx.restore();
      }
    };

    ctx.translate(tipX, tipY);
    if (blend < 0.95) {
      const aA = clamp(weight * tierAlpha * (1 - blend * 0.92), 0, 1);
      drawQuantumShrineFlower(spA, varA, sz, ang * 0.56 + blend * 0.08 * archSide, aA, seed);
    }
    if (spB && blend > 0.05) {
      const aB = clamp(weight * tierAlpha * blend, 0, 1);
      drawQuantumShrineFlower(spB, varB, sz * (0.84 + 0.18 * blend), ang * 0.56 - (1 - blend) * 0.08 * archSide, aB, seed + 1.7);
    }

    // Tripled quantum-entangled starlight flicker on petal tips
    if (morphEnergy > 0.26 || fluorWave > 0.72) {
      const sr = 2.2 + 3.0 * morphEnergy;
      const sep = 3.8 + 2.6 * Math.sin(t * 2.4 + seed);
      const col = varB === 2 ? '#ff8ae2' : (varB === 3 ? '#7bffd4' : (varB === 4 ? '#ffe28a' : '#80f4ff'));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pts = [
        { dx: -sep, col: '#5af4ff', a: 0.55, s: 0.72 },
        { dx:  sep, col: '#ff6ae2', a: 0.55, s: 0.72 },
        { dx:  0,   col,            a: 0.92, s: 1.00 },
      ];
      for (let p = 0; p < pts.length; p++) {
        const pt = pts[p];
        const r = sr * pt.s;
        ctx.globalAlpha = clamp((0.35 + 0.55 * morphEnergy) * pt.a * weight * tierAlpha, 0, 0.92);
        ctx.strokeStyle = pt.col;
        ctx.lineWidth = p === 2 ? 0.85 : 0.65;
        ctx.beginPath();
        ctx.moveTo(pt.dx - r, -sz * 0.18); ctx.lineTo(pt.dx + r, -sz * 0.18);
        ctx.moveTo(pt.dx, -sz * 0.18 - r * 1.2); ctx.lineTo(pt.dx, -sz * 0.18 + r * 1.2);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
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
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  const rad = r * 1.45;
  const g = ctx.createRadialGradient(x, y, 0.1, x, y, rad);
  g.addColorStop(0, '#fffaf0');
  g.addColorStop(0.36, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, TAU);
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

function drawSparklingFloraBorder(ctx, w, h, cx, cy, rx, ry, t, weight, sparkles, rain, isBhairavi, inst) {
  if (weight <= 0.01) return;
  // Exact @JenPanepinto ~13 fps staccato quantum-superposition cadence.
  const qTick = Math.max(0, Math.floor(t * 13.0));
  ctx.save();

  // Organic living quantum-field shimmer radiating softly from the wild botanical emergences.
  const qAnchorX = isBhairavi ? w * 0.80 : w * 0.20;
  const qAnchorY = h * 0.78;
  const qOffX = isBhairavi ? w * 0.14 : w * 0.86;
  const qOffY = h * 0.88;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const qHalo = ctx.createRadialGradient(qAnchorX, qAnchorY, 4, qAnchorX, qAnchorY, Math.max(w, h) * 0.42);
  const qHueA = isBhairavi ? '255,148,118' : '116,174,255';
  const qHueB = isBhairavi ? '255,204,116' : '242,196,128';
  qHalo.addColorStop(0, `rgba(${qHueB},${0.16 * weight})`);
  qHalo.addColorStop(0.42, `rgba(${qHueA},${0.09 * weight})`);
  qHalo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = qHalo;
  ctx.fillRect(0, 0, w, h);

  // Coherent quantum standing-wave interference ripples expanding gently around the blooming clusters.
  const waveCount = 4;
  for (let i = 0; i < waveCount; i++) {
    const phase = ((((t * 0.22 + i / waveCount + (isBhairavi ? 0.37 : 0)) % 1) + 1) % 1);
    const radX = Math.max(1, w * (0.14 + phase * 0.38));
    const radY = Math.max(1, h * (0.12 + phase * 0.34));
    const fade = Math.sin(phase * Math.PI) * (1 - phase * 0.45);
    ctx.strokeStyle = i % 2 === 0
      ? `rgba(${qHueA},${0.20 * fade * weight})`
      : `rgba(${qHueB},${0.18 * fade * weight})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    const segs = 36;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * TAU;
      const harmonic = 1 + 0.045 * Math.sin(a * 5 + t * 1.4 + i) + 0.025 * Math.cos(a * 8 - t * 1.1);
      const px = qAnchorX + Math.cos(a) * radX * harmonic;
      const py = qAnchorY + Math.sin(a) * radY * harmonic;
      if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Iconic continuously transforming shrine bouquet cycling across all 7 themes!
  drawShrineIconicBouquet(ctx, w, h, t, weight, isBhairavi);

  ctx.globalCompositeOperation = 'lighter';

  // Exact @JenPanepinto fine vertical midnight-teal & indigo rain-grain striations across the outer veil.
  for (let i = 0; i < rain.length; i++) {
    const r = rain[i];
    const x = r.x * w;
    const y = ((r.y + t * r.speed) % 1.16 - 0.08) * h;
    const dx = (x - cx) / (rx * 0.90);
    const dy = (y - cy) / (ry * 0.90);
    const edgeMask = clamp((Math.hypot(dx, dy) - 0.52) / 0.46, 0, 1);
    if (edgeMask <= 0.04) continue;
    const len = r.len * h;
    const flick = 0.45 + 0.55 * qHash(i * 13 + 7, qTick);
    const grad = ctx.createLinearGradient(x, y - len, x, y);
    grad.addColorStop(0, 'rgba(60,110,165,0)');
    grad.addColorStop(0.65, `rgba(110,155,215,${0.26 * edgeMask * weight * flick})`);
    grad.addColorStop(1, `rgba(255,204,116,${0.48 * edgeMask * weight * flick})`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = r.w;
    ctx.beginPath();
    ctx.moveTo(x, y - len);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  // High-dynamic-range @JenPanepinto star flashes: from faint whispers and crisp white pinpoints
  // to sudden intense large white-hot / golden supernova star bursts around the blooms and sky!
  const scSp = clamp(Math.min(w, h) / 300, 0.85, 1.8);
  const seedOff = isBhairavi ? 500 : 100;
  for (let i = 0; i < sparkles.length; i++) {
    const sp = sparkles[i];
    const alive = qHash(seedOff + i * 17, qTick);
    if (alive < 0.54) continue;
    const norm = (alive - 0.54) / 0.46;
    const burstRoll = qHash(seedOff + i * 41, qTick);
    const isSupernova = burstRoll > 0.90;
    const isWhisper = burstRoll < 0.34;
    const dynGain = isSupernova ? 1.85 : (isWhisper ? 0.32 : (0.55 + 0.85 * Math.pow(norm, 1.8)));
    const intensity = clamp(dynGain * weight * sp.gain, 0, 1.35);
    const jx = (qHash(seedOff + i * 23, qTick) - 0.5) * 0.055;
    const jy = (qHash(seedOff + i * 37, qTick) - 0.5) * 0.055;
    const sx = (isBhairavi ? 1 - (sp.x + jx) : (sp.x + jx)) * w;
    const sy = (sp.y + jy) * h;
    const rad = sp.r * (isSupernova ? 2.15 : (isWhisper ? 0.52 : (0.65 + 0.95 * norm))) * scSp;
    const haloR = rad * (isSupernova ? 4.4 : 2.6);
    const g = ctx.createRadialGradient(sx, sy, 0.1, sx, sy, haloR);
    g.addColorStop(0, `rgba(255,254,246,${clamp(intensity, 0, 1)})`);
    g.addColorStop(0.26, isSupernova
      ? `rgba(255,232,178,${clamp(intensity * 0.78, 0, 1)})`
      : `${sp.halo}${clamp(intensity * 0.68, 0, 1)})`);
    g.addColorStop(0.62, isSupernova
      ? `rgba(255,172,96,${clamp(intensity * 0.28, 0, 1)})`
      : 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, haloR, 0, TAU);
    ctx.fill();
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
  const halos = isBhairavi
    ? ['rgba(255,156,36,', 'rgba(255,212,102,', 'rgba(255,122,74,', 'rgba(182,216,255,']
    : ['rgba(255,168,48,', 'rgba(255,218,118,', 'rgba(154,206,255,', 'rgba(255,138,76,'];

  // Exact @JenPanepinto quantum star-orb cloud: warm amber, tangerine-gold, and ivory biophoton orbs
  // clustered naturally around the wildflower emergences and outer midnight sky.
  const sparkles = [];
  for (let i = 0; i < 36; i++) {
    const tRise = rnd();
    sparkles.push({
      x: clamp(0.02 + rnd() * (0.34 + tRise * 0.14), 0.02, 0.52),
      y: clamp(0.14 + tRise * 0.82, 0.06, 0.96),
      r: 0.95 + rnd() * 1.85,
      halo: halos[i % halos.length],
      gain: 0.68 + rnd() * 0.32,
    });
  }
  for (let i = 0; i < 34; i++) {
    const a = rnd() * TAU;
    const dist = Math.sqrt(rnd());
    sparkles.push({
      x: clamp(0.24 + Math.cos(a) * dist * 0.30, 0.02, 0.62),
      y: clamp(0.80 + Math.sin(a) * dist * 0.20, 0.50, 0.97),
      r: 1.0 + rnd() * 2.0,
      halo: halos[(i + 1) % halos.length],
      gain: 0.72 + rnd() * 0.28,
    });
  }
  for (let i = 0; i < 24; i++) {
    sparkles.push({
      x: clamp(0.62 + rnd() * 0.36, 0.60, 0.98),
      y: clamp(0.08 + rnd() * 0.88, 0.06, 0.96),
      r: 0.9 + rnd() * 1.7,
      halo: halos[(i + 2) % halos.length],
      gain: 0.62 + rnd() * 0.38,
    });
  }

  // Dense fine vertical rain-grain striations matching macro_strip_sky.png.
  const rain = [];
  for (let i = 0; i < 46; i++) {
    rain.push({
      x: 0.02 + rnd() * 0.96,
      y: rnd(),
      len: 0.09 + rnd() * 0.18,
      speed: 0.025 + rnd() * 0.048,
      w: 0.35 + rnd() * 0.42,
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
    return { canvas, ctx, isBhairavi, phaseOffset: idx * 3.14, data, w: 0, h: 0, qCanvas: null, qCtx: null, lastQTick: -1 };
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
    drawSparklingFloraBorder(ctx, w, h, cx, cy, rx, ry, t, floraW, data.sparkles, data.rain, isBhairavi, inst);
    drawMorphingVisualsBorder(ctx, cx, cy, rx, ry, t, hexW, chromaW, isBhairavi);
  }

  let rafId = 0;
  let lastPaint = 0;
  const startMs = performance.now();

  function tick(now) {
    rafId = 0;
    if (document.hidden || homeMenuEl.classList.contains('hidden')) return;
    // Smooth ~24fps cadence for decorative border aura keeps CPU ultra-low
    if (now - lastPaint >= 42) {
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
      for (const inst of instances) {
        inst.lastQTick = -1;
        renderOne(inst, (performance.now() - startMs) * 0.001);
      }
    }
  };
  ensureBloomsAtlas(onBloomsReady);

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
