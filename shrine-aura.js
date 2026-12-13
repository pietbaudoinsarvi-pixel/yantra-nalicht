// Living sacred-geometry, sparkling-flowers, and morphing visual border aura
// framing the seamlessly feathered Dhyanalinga (left) and Linga Bhairavi (right)
// sanctuaries in the Main Menu. Pauses automatically whenever the menu is hidden.

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Shared iconic botanical sprites (both 4x4 painted sheets = 32 stages across 8 iconic species)
// matching living-garden.js so EVERY flower in the app shares the exact same iconic transforming style!
let iconicSprites = [];
let iconicLoading = false;
const bloomsListeners = new Set();

function extractBlackKeySprites(img, cols, rows, maxDim = 120) {
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  const cw = Math.floor(nw / cols);
  const ch = Math.floor(nh / rows);
  const scale = Math.min(1, maxDim / Math.max(cw, ch));
  const out = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, col * cw, row * ch, cw, ch, 0, 0, cw, ch);
      const id = ctx.getImageData(0, 0, cw, ch);
      const d = id.data;
      const n = cw * ch;
      const bg = new Uint8Array(n);
      const q = new Int32Array(n);
      let head = 0, tail = 0;
      const push = (idx) => {
        if (bg[idx]) return;
        const p = idx * 4;
        if (Math.max(d[p], d[p + 1], d[p + 2]) <= 18) { bg[idx] = 1; q[tail++] = idx; }
      };
      for (let x = 0; x < cw; x++) { push(x); push((ch - 1) * cw + x); }
      for (let y = 1; y < ch - 1; y++) { push(y * cw); push(y * cw + cw - 1); }
      while (head < tail) {
        const idx = q[head++];
        const x = idx % cw, y = (idx - x) / cw;
        if (x > 0) push(idx - 1);
        if (x + 1 < cw) push(idx + 1);
        if (y > 0) push(idx - cw);
        if (y + 1 < ch) push(idx + cw);
      }
      for (let i = 0; i < n; i++) {
        if (bg[i]) d[i * 4 + 3] = 0;
      }
      ctx.putImageData(id, 0, 0);
      const ow = Math.max(8, Math.round(cw * scale));
      const oh = Math.max(8, Math.round(ch * scale));
      const sm = document.createElement('canvas');
      sm.width = ow;
      sm.height = oh;
      sm.getContext('2d').drawImage(c, 0, 0, cw, ch, 0, 0, ow, oh);
      out.push(sm);
    }
  }
  return out;
}

function ensureBloomsAtlas(onReady) {
  if (iconicSprites.length >= 16) return iconicSprites;
  if (onReady) bloomsListeners.add(onReady);
  if (!iconicLoading && typeof Image !== 'undefined') {
    iconicLoading = true;
    const notify = () => {
      for (const fn of bloomsListeners) fn();
      bloomsListeners.clear();
    };
    const sheets = ['assets/garden-bloom-cycles.webp', 'assets/garden-iconic-blooms2.webp'];
    const loaded = [[], []];
    sheets.forEach((src, sIdx) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        try {
          loaded[sIdx] = extractBlackKeySprites(im, 4, 4, 118);
          iconicSprites = [...loaded[0], ...loaded[1]];
          notify();
        } catch {}
      };
      im.src = src;
    });
  }
  return iconicSprites;
}

// 7 matching iconic bouquet themes for the Main Menu shrine blossoms
const SHRINE_BOUQUETS = [
  [0, 1, 2, 6],   // Dutch Master Chiaroscuro
  [3, 5, 7, 1],   // Northern Lights Aurora
  [4, 6, 2, 0],   // Sacred Temple Lotus & Kumkum
  [7, 3, 5, 4],   // Moonlit Opal & Silver Indigo
  [1, 5, 6, 7],   // Ultraviolet Orchid Night
  [4, 0, 6, 2],   // Solar Saffron & Baroque Apricot
  [0, 1, 2, 3, 4, 5, 6, 7], // Full-Spectrum Quantum Wildflower
];

// Fast deterministic integer hash for organic twinkling embers & blossom transitions.
function qHash(a, b) {
  let x = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) | 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function drawShrineIconicBouquet(ctx, w, h, t, weight, isBhairavi) {
  if (iconicSprites.length < 16) return;
  const totalSpecies = Math.floor(iconicSprites.length / 4);
  const bIdx = (Math.floor(t / 12.0) + (isBhairavi ? 2 : 0)) % SHRINE_BOUQUETS.length;
  const pool = SHRINE_BOUQUETS[bIdx].filter((s) => s < totalSpecies);
  if (pool.length === 0) return;

  const count = 11;
  for (let i = 0; i < count; i++) {
    const uSlot = i / (count - 1);
    const seed = (isBhairavi ? 900 : 200) + i * 37;
    const dur = 1.45 + qHash(seed, 3) * 1.35;
    const cyc = (t + qHash(seed, 7) * 20.0) / dur;
    const tick = Math.floor(cyc);
    const frac = cyc - tick;
    const blend = clamp((frac - 0.14) / 0.72, 0, 1);
    const morphEnergy = Math.sin(blend * Math.PI);

    const spRowA = pool[Math.floor(qHash(tick * 29 + seed, 11) * pool.length)];
    const spRowB = pool[Math.floor(qHash((tick + 1) * 29 + seed, 11) * pool.length)];
    const stageA = clamp(Math.floor(frac * 3.8), 0, 3);
    const stageB = clamp(Math.floor(blend * 3.6), 0, 3);
    const imgA = iconicSprites[spRowA * 4 + stageA];
    const imgB = iconicSprites[spRowB * 4 + stageB];
    if (!imgA) continue;

    // Position shifts dynamically along the lower botanical cradle & sides of each Linga!
    const archSide = uSlot < 0.5 ? -1 : 1;
    const wanderX = (qHash(tick * 41 + seed, 19) - 0.5) * 0.08;
    const rootX = clamp(0.06 + uSlot * 0.88 + wanderX, 0.04, 0.96) * w;
    const rootY = h * 1.02;
    const hBase = (0.14 + Math.abs(uSlot - 0.5) * 0.42 + qHash(seed, 5) * 0.14) * h;
    const hWave = 0.62 + 0.52 * Math.sin(frac * Math.PI);
    const bend = archSide * 0.22 + Math.sin(t * (0.9 + (i % 4) * 0.28) + seed) * 0.34;
    const tipX = rootX + Math.sin(bend) * hBase * hWave * 0.72;
    const tipY = rootY - Math.cos(bend) * hBase * hWave;

    // Curved chiaroscuro stem + curling nocturnal leaves
    ctx.save();
    ctx.globalAlpha = clamp(weight * 0.88, 0, 1);
    ctx.strokeStyle = isBhairavi ? 'rgba(62, 34, 48, 0.85)' : 'rgba(26, 58, 56, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(rootX, rootY);
    ctx.quadraticCurveTo(rootX + Math.sin(bend * 0.5) * 18, (rootY + tipY) * 0.5, tipX, tipY);
    ctx.stroke();

    // Sculpted curling side-leaf whipping along the stem
    const lx = (rootX + tipX) * 0.52;
    const ly = (rootY + tipY) * 0.52;
    const lAng = -Math.PI * 0.5 + bend + archSide * (0.75 + 0.55 * Math.sin(t * 2.1 + seed));
    const lLen = Math.min(w, h) * (0.085 + 0.045 * Math.sin(frac * Math.PI));
    ctx.fillStyle = isBhairavi ? 'rgba(92, 34, 62, 0.72)' : 'rgba(24, 92, 82, 0.72)';
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(lAng);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(lLen * 0.55, -lLen * 0.36, lLen, -lLen * 0.08);
    ctx.quadraticCurveTo(lLen * 0.52, lLen * 0.24, 0, 0);
    ctx.fill();
    ctx.restore();

    // Continuously transforming iconic bloom with counter-rotating petal layers & aurora wash
    const sz = Math.min(w, h) * (0.16 + 0.08 * Math.sin(frac * Math.PI));
    ctx.translate(tipX, tipY);
    if (blend < 0.94) {
      ctx.save();
      ctx.globalAlpha = clamp(weight * (1 - blend * 0.88), 0, 1);
      ctx.rotate(bend * 0.7 + blend * 0.9 * archSide);
      ctx.drawImage(imgA, -sz * 0.5, -sz * 0.55, sz, sz);
      ctx.restore();
    }
    if (imgB && blend > 0.06) {
      const scB = 0.45 + 0.65 * blend;
      ctx.save();
      ctx.globalAlpha = clamp(weight * blend, 0, 1);
      ctx.rotate(bend * 0.7 - (1 - blend) * 0.95 * archSide);
      ctx.drawImage(imgB, -sz * 0.5 * scB, -sz * 0.55 * scB, sz * scB, sz * scB);
      ctx.restore();
    }
    // Layered fluorescent aurora glaze wash across transforming petals
    if (morphEnergy > 0.15) {
      ctx.globalCompositeOperation = 'lighter';
      const gr = sz * 0.62;
      const g = ctx.createRadialGradient(0, -sz * 0.05, 1, 0, -sz * 0.05, gr);
      const glowRgb = isBhairavi ? '255,134,172' : (i % 2 === 0 ? '96,238,255' : '172,255,124');
      g.addColorStop(0, `rgba(${glowRgb}, ${0.34 * morphEnergy * weight})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -sz * 0.05, gr, 0, TAU);
      ctx.fill();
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
    drawSparklingFloraBorder(ctx, w, h, cx, cy, rx, ry, t, floraW, data.sparkles, data.rain, isBhairavi, inst);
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
