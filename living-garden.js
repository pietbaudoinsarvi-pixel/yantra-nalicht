// living-garden.js
// Extreme continuous-metamorphosis 2.5D nocturnal botanical theatre for Yantra Nalicht Studio.
// - EVERY SINGLE flower, leaf, frond, stem, and overhead garland bloom transforms intensely
//   and continuously (0.85s to 2.15s transformation waves) with zero idle pauses.
// - EXTREME position & growth shifts: stems surge upward (0.30x -> 1.42x), sweep dramatically
//   across space (+-34 deg S-arches), and re-sprout at shifted horizontal positions so the
//   entire botanical skyline continuously reshapes itself.
// - WAY MORE INTENSE LEAVES: pre-baked oil-painted sculpted leaves, curling emerald/aurora
//   fern fronds, and lush multi-leaf fans attached to every plant + surging foliage carpet
//   that dramatically grow, curl, whip, flip in 3D, and transform color alongside every bloom.
// - Layered diagonal impasto aurora color-wash planes + pure circular glowing bokeh embers.

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (x) => {
  const t = clamp(x, 0, 1);
  const inv = 1 - t;
  return 1 - inv * inv * inv;
};
const easeOutBack = (x) => {
  const t = clamp(x, 0, 1);
  const c1 = 1.65;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const easeInOutSine = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x, 0, 1));

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash01(n) {
  let h = Math.imul(n | 0, 374761393);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Fast RGB hue-rotation helper used ONCE on load to pre-bake iridescent aurora chromatic twins.
function createChromaticTwin(srcCanvas, hueDeg = 115, satBoost = 1.32) {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d', { willReadFrequently: true });
  octx.drawImage(srcCanvas, 0, 0);
  const id = octx.getImageData(0, 0, w, h);
  const d = id.data;

  const rad = (hueDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const m00 = 0.213 + cosA * 0.787 - sinA * 0.213;
  const m01 = 0.715 - cosA * 0.715 - sinA * 0.715;
  const m02 = 0.072 - cosA * 0.072 + sinA * 0.928;
  const m10 = 0.213 - cosA * 0.213 + sinA * 0.143;
  const m11 = 0.715 + cosA * 0.285 + sinA * 0.140;
  const m12 = 0.072 - cosA * 0.072 - sinA * 0.283;
  const m20 = 0.213 - cosA * 0.213 - sinA * 0.787;
  const m21 = 0.715 - cosA * 0.715 + sinA * 0.715;
  const m22 = 0.072 + cosA * 0.928 + sinA * 0.072;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    let nr = r * m00 + g * m01 + b * m02;
    let ng = r * m10 + g * m11 + b * m12;
    let nb = r * m20 + g * m21 + b * m22;
    const lum = 0.299 * nr + 0.587 * ng + 0.114 * nb;
    nr = lum + (nr - lum) * satBoost;
    ng = lum + (ng - lum) * satBoost;
    nb = lum + (nb - lum) * satBoost;
    d[i] = nr < 0 ? 0 : nr > 255 ? 255 : nr;
    d[i + 1] = ng < 0 ? 0 : ng > 255 ? 255 : ng;
    d[i + 2] = nb < 0 ? 0 : nb > 255 ? 255 : nb;
  }
  octx.putImageData(id, 0, 0);
  return out;
}

// Extract clean transparent sprites + TWO pre-baked fluorescent aurora chromatic twins per tile.
function extractSpriteGrid(img, cols, rows, {
  bgThresh = 20,
  featherSpan = 30,
  calyxBiasY = 0.65,
  maxDim = 140,
  bakeTwins = false,
} = {}) {
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  const cw = Math.floor(nw / cols);
  const ch = Math.floor(nh / rows);
  const cellMax = Math.max(cw, ch);
  const downScale = cellMax > maxDim ? (maxDim / cellMax) : 1.0;
  const scaledCellMax = cellMax * downScale;
  const sprites = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, col * cw, row * ch, cw, ch, 0, 0, cw, ch);
      const id = ctx.getImageData(0, 0, cw, ch);
      const data = id.data;
      const n = cw * ch;

      const bg = new Uint8Array(n);
      const queue = new Int32Array(n);
      let head = 0, tail = 0;
      const pushIfDark = (idx) => {
        if (bg[idx]) return;
        const p = idx * 4;
        const peak = Math.max(data[p], data[p + 1], data[p + 2]);
        if (peak <= bgThresh) {
          bg[idx] = 1;
          queue[tail++] = idx;
        }
      };
      for (let x = 0; x < cw; x++) {
        pushIfDark(x);
        pushIfDark((ch - 1) * cw + x);
      }
      for (let y = 1; y < ch - 1; y++) {
        pushIfDark(y * cw);
        pushIfDark(y * cw + (cw - 1));
      }
      while (head < tail) {
        const idx = queue[head++];
        const x = idx % cw;
        const y = (idx - x) / cw;
        if (x > 0) pushIfDark(idx - 1);
        if (x + 1 < cw) pushIfDark(idx + 1);
        if (y > 0) pushIfDark(idx - cw);
        if (y + 1 < ch) pushIfDark(idx + cw);
      }

      const fringe = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        if (bg[i]) continue;
        const x = i % cw;
        const y = (i - x) / cw;
        if (
          (x > 0 && bg[i - 1]) || (x + 1 < cw && bg[i + 1]) ||
          (y > 0 && bg[i - cw]) || (y + 1 < ch && bg[i + cw])
        ) {
          fringe[i] = 1;
        }
      }

      for (let i = 0; i < n; i++) {
        const p = i * 4;
        if (bg[i]) {
          data[p + 3] = 0;
        } else if (fringe[i]) {
          const peak = Math.max(data[p], data[p + 1], data[p + 2]);
          const f = smoothstep(bgThresh * 0.45, bgThresh + featherSpan, peak);
          data[p + 3] = Math.round(f * 255);
        } else {
          const x = i % cw;
          const y = (i - x) / cw;
          if (
            (x > 0 && fringe[i - 1]) || (x + 1 < cw && fringe[i + 1]) ||
            (y > 0 && fringe[i - cw]) || (y + 1 < ch && fringe[i + cw])
          ) {
            const peak = Math.max(data[p], data[p + 1], data[p + 2]);
            if (peak < bgThresh + featherSpan) {
              const f = smoothstep(bgThresh * 0.25, bgThresh + featherSpan, peak);
              data[p + 3] = Math.round((0.35 + 0.65 * f) * 255);
            }
          }
        }
      }

      let minX = cw, minY = ch, maxX = 0, maxY = 0;
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          if (data[(y * cw + x) * 4 + 3] > 28) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      ctx.putImageData(id, 0, 0);

      const pad = 4;
      const bx = maxX > minX ? Math.max(0, minX - pad) : 0;
      const by = maxY > minY ? Math.max(0, minY - pad) : 0;
      const bw = maxX > minX ? Math.min(cw - bx, (maxX - minX + 1) + pad * 2) : cw;
      const bh = maxY > minY ? Math.min(ch - by, (maxY - minY + 1) + pad * 2) : ch;

      const outW = Math.max(8, Math.round(bw * downScale));
      const outH = Math.max(8, Math.round(bh * downScale));
      const tight = document.createElement('canvas');
      tight.width = outW;
      tight.height = outH;
      const tctx = tight.getContext('2d');
      tctx.imageSmoothingEnabled = true;
      tctx.imageSmoothingQuality = 'high';
      tctx.drawImage(c, bx, by, bw, bh, 0, 0, outW, outH);

      const variants = [tight];
      if (bakeTwins) {
        variants.push(createChromaticTwin(tight, row % 2 === 0 ? 128 : -118, 1.36));
        variants.push(createChromaticTwin(tight, row % 2 === 0 ? -105 : 148, 1.38));
      }

      sprites.push({
        canvas: tight,
        variants,
        w: outW,
        h: outH,
        cx: outW * 0.5,
        cy: outH * calyxBiasY,
        cellMax: scaledCellMax,
      });
    }
  }
  return sprites;
}

// Pre-bake sculpted oil-painted botanical leaves & curling fronds ONCE for blazing 60 fps blitting!
// Anchored at (6, 36) so every leaf rotates & whips directly out of its stem node!
function createPainterlyLeafStamp(baseRgb, midRgb, tipRgb, veinRgb, styleType = 0) {
  const W = 96, H = 72;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const ax = 6, ay = 38;

  ctx.save();
  ctx.translate(ax, ay);
  const g = ctx.createLinearGradient(0, 0, 82, -16);
  g.addColorStop(0.0, `rgba(${baseRgb}, 0.96)`);
  g.addColorStop(0.50, `rgba(${midRgb}, 0.94)`);
  g.addColorStop(1.0, `rgba(${tipRgb}, 0.90)`);

  if (styleType === 0) {
    // Broad curling baroque tulip leaf with dramatic hooked tip
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(22, -24, 58, -28, 84, -8);
    ctx.bezierCurveTo(64, -6, 48, 16, 0, 4);
    ctx.closePath();
    ctx.fill();
    // Velvet shadow fold along lower edge
    ctx.fillStyle = `rgba(4, 10, 14, 0.36)`;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.bezierCurveTo(28, 2, 54, -2, 82, -8);
    ctx.bezierCurveTo(58, 12, 34, 14, 0, 4);
    ctx.closePath();
    ctx.fill();
    // Luminous central vein & side ribs
    ctx.strokeStyle = `rgba(${veinRgb}, 0.58)`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.quadraticCurveTo(40, -14, 80, -8);
    ctx.stroke();
  } else if (styleType === 1) {
    // Deeply lobed jagged nocturnal acanthus / poppy leaf
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(18, -16, 26, -24);
    ctx.quadraticCurveTo(32, -12, 46, -26);
    ctx.quadraticCurveTo(54, -14, 68, -22);
    ctx.quadraticCurveTo(78, -10, 86, -4);
    ctx.quadraticCurveTo(72, 10, 56, 4);
    ctx.quadraticCurveTo(44, 16, 28, 6);
    ctx.quadraticCurveTo(16, 12, 0, 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(${veinRgb}, 0.62)`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.quadraticCurveTo(42, -6, 82, -4);
    ctx.moveTo(26, -4); ctx.lineTo(44, -20);
    ctx.moveTo(46, -4); ctx.lineTo(66, -18);
    ctx.stroke();
  } else if (styleType === 2) {
    // Feathered curling fern spray with 6 pairs of arched leaflets
    ctx.strokeStyle = `rgba(${midRgb}, 0.92)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(30, -18, 62, -24, 82, -2);
    ctx.stroke();
    ctx.fillStyle = g;
    for (let k = 0; k < 6; k++) {
      const u = 0.16 + k * 0.13;
      const px = u * 80;
      const py = -Math.sin(u * Math.PI) * 16;
      const sz = (13 - k * 1.4);
      for (const sd of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(px + 2, py + sd * sz * 0.68, sz * 0.72, sz * 0.28, sd * 0.65 - 0.2, 0, TAU);
        ctx.fill();
      }
    }
    ctx.strokeStyle = `rgba(${veinRgb}, 0.55)`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(30, -18, 62, -24, 82, -2);
    ctx.stroke();
  } else {
    // Long dramatic whip-curled spiral orchid tendril leaf
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(26, -26, 62, -22, 82, 6);
    ctx.bezierCurveTo(74, 22, 58, 16, 66, 4);
    ctx.bezierCurveTo(54, -10, 26, -12, 0, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(${veinRgb}, 0.65)`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.bezierCurveTo(28, -18, 62, -16, 76, 8);
    ctx.stroke();
  }
  ctx.restore();
  return { canvas: c, ax, ay, w: W, h: H };
}

// Pre-bake soft photographic radial bokeh ember stamps once.
function createEmberStamp(coreRgb, midRgb, outerRgb, softBokeh = false, sz = 44) {
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  const half = sz * 0.5;
  const g = ctx.createRadialGradient(half, half, 0.5, half, half, half);
  if (softBokeh) {
    g.addColorStop(0.00, `rgba(${coreRgb}, 0.74)`);
    g.addColorStop(0.32, `rgba(${midRgb}, 0.52)`);
    g.addColorStop(0.64, `rgba(${outerRgb}, 0.24)`);
    g.addColorStop(0.86, `rgba(${outerRgb}, 0.06)`);
    g.addColorStop(1.00, 'rgba(0,0,0,0)');
  } else {
    g.addColorStop(0.00, `rgba(${coreRgb}, 1.0)`);
    g.addColorStop(0.14, `rgba(${coreRgb}, 0.92)`);
    g.addColorStop(0.34, `rgba(${midRgb}, 0.56)`);
    g.addColorStop(0.66, `rgba(${outerRgb}, 0.16)`);
    g.addColorStop(1.00, 'rgba(0,0,0,0)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, sz, sz);
  return c;
}

// Pre-baked diagonal painterly wet-oil / Northern Lights brushstroke glaze planes ("verfachtige vlakken")!
function createPainterlyGlazePlane(palette, seed, baseAngle = -0.45) {
  const W = 112, H = 84;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const prnd = mulberry32(seed);

  for (let i = 0; i < 6; i++) {
    const rgb = palette[i % palette.length];
    const cx = W * (0.28 + prnd() * 0.44);
    const cy = H * (0.28 + prnd() * 0.44);
    const rx = W * (0.22 + prnd() * 0.22);
    const ry = H * (0.11 + prnd() * 0.18);
    const ang = baseAngle + (prnd() - 0.5) * 0.45;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.scale(1, ry / Math.max(rx, 1));
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0.0, `rgba(${rgb}, 0.60)`);
    g.addColorStop(0.45, `rgba(${rgb}, 0.36)`);
    g.addColorStop(0.80, `rgba(${rgb}, 0.10)`);
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const cosB = Math.cos(baseAngle);
  const sinB = Math.sin(baseAngle);
  for (let s = 0; s < 9; s++) {
    const rgb = palette[(s + 1) % palette.length];
    const len = W * (0.40 + prnd() * 0.34);
    const ox = W * (0.30 + prnd() * 0.40);
    const oy = H * (0.26 + prnd() * 0.48);
    const x0 = ox - cosB * len * 0.5;
    const y0 = oy - sinB * len * 0.5;
    const x1 = ox + cosB * len * 0.5;
    const y1 = oy + sinB * len * 0.5;
    const mx = ox + (prnd() - 0.5) * 14;
    const my = oy + (prnd() - 0.5) * 14;

    const sg = ctx.createLinearGradient(x0, y0, x1, y1);
    sg.addColorStop(0.0, 'rgba(0,0,0,0)');
    sg.addColorStop(0.32, `rgba(${rgb}, 0.36)`);
    sg.addColorStop(0.68, `rgba(${rgb}, 0.30)`);
    sg.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.strokeStyle = sg;
    ctx.lineWidth = 4 + prnd() * 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.10, W * 0.5, H * 0.5, W * 0.49);
  mask.addColorStop(0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.68, 'rgba(255,255,255,0.82)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  return c;
}

function createMicroFlowerStamp(petalRgb, coreRgb, petalCount = 7) {
  const sz = 40;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  const cx = sz * 0.5;
  const cy = sz * 0.5;

  const bg = ctx.createRadialGradient(cx, cy, 1, cx, cy, sz * 0.48);
  bg.addColorStop(0, `rgba(${petalRgb}, 0.42)`);
  bg.addColorStop(0.65, `rgba(${petalRgb}, 0.14)`);
  bg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, sz, sz);

  for (let i = 0; i < petalCount; i++) {
    const a = (i / petalCount) * TAU + (i % 2) * 0.11;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    const pg = ctx.createRadialGradient(6.2, 0, 1, 8.2, 0, 8.4);
    pg.addColorStop(0, `rgba(${petalRgb}, 0.94)`);
    pg.addColorStop(0.75, `rgba(${petalRgb}, 0.68)`);
    pg.addColorStop(1, `rgba(${petalRgb}, 0.0)`);
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(8.0, 0, 7.4, 3.4, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  const cg = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, 4.8);
  cg.addColorStop(0, '#fffdf0');
  cg.addColorStop(0.55, `rgba(${coreRgb}, 0.95)`);
  cg.addColorStop(1, `rgba(${coreRgb}, 0)`);
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(cx, cy, 4.8, 0, TAU);
  ctx.fill();

  return c;
}

const SP_PEONY_CORAL = 0;
const SP_TULIP_CRIMSON = 1;
const SP_TULIP_SAFFRON = 2;
const SP_PEONY_LIME = 3;
const SP_STAR_CYAN = 4;
const SP_SPIRE_CORAL = 5;
const SP_SPIRE_BLUE = 6;
const SP_FERN = 7;

const STEM_PALETTES = [
  { main: '34, 86, 68',   vein: '146, 255, 134', bract: '24, 72, 60'  },
  { main: '28, 70, 96',   vein: '96, 238, 255',  bract: '22, 60, 92'  },
  { main: '72, 36, 82',   vein: '255, 136, 212', bract: '68, 30, 72'  },
  { main: '78, 68, 32',   vein: '255, 212, 92',  bract: '62, 70, 36'  },
  { main: '32, 82, 84',   vein: '188, 152, 255', bract: '36, 62, 90'  },
];

// Iconic 20-form botanical repertoire combining BOTH 4x4 painted bloom sheets (32 stages across
// 8 iconic species: Peony, Plum-Lime Tulip, Crimson Poppy, Opal Lotus, Sacred Temple Lotus,
// Royal Blue Iris, Velvet Ruby Rose, Opal Magnolia/Orchid) + 8 sculpted botanicals!
const MORPH_WHEEL = [
  { kind: 'bloom1', row: 0, glaze: 0, isSpire: false, isFern: false, sizeMul: 1.12 }, // 0: Coral-Cyan Peony
  { kind: 'bloom1', row: 1, glaze: 3, isSpire: false, isFern: false, sizeMul: 1.10 }, // 1: Plum-Chartreuse Tulip
  { kind: 'bloom1', row: 2, glaze: 4, isSpire: false, isFern: false, sizeMul: 1.10 }, // 2: Rose-Crimson Poppy
  { kind: 'bloom1', row: 3, glaze: 5, isSpire: false, isFern: false, sizeMul: 1.14 }, // 3: Iridescent Opal Blossom
  { kind: 'bloom2', row: 0, glaze: 2, isSpire: false, isFern: false, sizeMul: 1.16 }, // 4: Sacred Temple Lotus
  { kind: 'bloom2', row: 1, glaze: 1, isSpire: false, isFern: false, sizeMul: 1.14 }, // 5: Midnight Royal Blue Iris
  { kind: 'bloom2', row: 2, glaze: 2, isSpire: false, isFern: false, sizeMul: 1.12 }, // 6: Black-Velvet & Ruby Rose
  { kind: 'bloom2', row: 3, glaze: 4, isSpire: false, isFern: false, sizeMul: 1.14 }, // 7: Opal Magnolia / Moth Orchid
  { kind: 'bot',    idx: SP_TULIP_SAFFRON, glaze: 2, isSpire: false, isFern: false, sizeMul: 1.04 }, // 8: Saffron Tulip
  { kind: 'bot',    idx: SP_SPIRE_BLUE,    glaze: 1, isSpire: true,  isFern: false, sizeMul: 1.24 }, // 9: Bluebell Spire
  { kind: 'bot',    idx: SP_STAR_CYAN,     glaze: 0, isSpire: false, isFern: false, sizeMul: 1.02 }, // 10: Cyan Star Anemone
  { kind: 'bot',    idx: SP_FERN,          glaze: 0, isSpire: false, isFern: true,  sizeMul: 1.20 }, // 11: Curled Fern
  { kind: 'bot',    idx: SP_PEONY_LIME,    glaze: 3, isSpire: false, isFern: false, sizeMul: 1.08 }, // 12: Pale-Lime Peony
  { kind: 'bot',    idx: SP_SPIRE_CORAL,   glaze: 2, isSpire: true,  isFern: false, sizeMul: 1.20 }, // 13: Coral Spire
  { kind: 'bot',    idx: SP_PEONY_CORAL,   glaze: 4, isSpire: false, isFern: false, sizeMul: 1.10 }, // 14: Sculpted Peony
  { kind: 'bot',    idx: SP_TULIP_CRIMSON, glaze: 1, isSpire: false, isFern: false, sizeMul: 1.06 }, // 15: Crimson Tulip
];

// 7 TOTALLY DIFFERENT ICONIC BOUQUET WORLDS that continuously rotate and transform into each other!
// Every 14 seconds the entire meadow smoothly morphs into a brand-new signature floral composition.
const BOUQUET_DURATION = 14.0;
const BOUQUET_THEMES = [
  {
    name: 'Dutch Master Chiaroscuro',
    forms: [6, 0, 1, 2, 14, 15, 4],       // Velvet Ruby Roses, Coral Peonies, Plum Tulips, Crimson Poppies
    vars:  [0, 0, 0, 2],                   // Natural rich oil pigments + subtle warm shift
    leaves: [0, 3, 6, 4],                  // Emerald, golden-olive & crimson baroque leaves
    glazes: [2, 4, 0],                     // Warm champagne-coral & chiaroscuro emerald glazes
    stems:  [0, 3, 2],
    emberTone: 'amber',
  },
  {
    name: 'Northern Lights Aurora',
    forms: [5, 7, 10, 9, 3, 11, 1],        // Royal Blue Irises, Opal Orchids, Cyan Stars, Bluebell Spires
    vars:  [0, 1, 1, 2],                   // Electric aurora cyan/chartreuse pigment shifts
    leaves: [1, 4, 7, 5],                  // Sapphire, aurora-teal & fluorescent chartreuse fronds
    glazes: [0, 1, 5],                     // Chartreuse-emerald & turquoise-sapphire aurora planes
    stems:  [1, 4, 0],
    emberTone: 'aqua',
  },
  {
    name: 'Sacred Temple Lotus & Kumkum',
    forms: [4, 6, 8, 13, 2, 15, 0],        // Sacred Temple Lotuses, Ruby Roses, Saffron Tulips, Coral Spires
    vars:  [0, 0, 2, 0],                   // Fiery vermilion, rose-gold & molten saffron
    leaves: [6, 3, 2, 0],                  // Crimson-coral, golden-olive & plum-velvet leaves
    glazes: [2, 3, 4],                     // Molten coral-gold & luminous magenta-rose glazes
    stems:  [2, 3, 0],
    emberTone: 'rose',
  },
  {
    name: 'Moonlit Opal & Silver Indigo',
    forms: [7, 3, 5, 12, 9, 4, 10],        // Opal Magnolias/Orchids, Mother-of-Pearl Blossoms, Royal Irises
    vars:  [0, 0, 1, 0],                   // Pearlescent moonlit ivory, sapphire & celadon
    leaves: [5, 1, 4, 0],                  // Indigo-violet & deep sapphire sculpted leaves
    glazes: [4, 1, 5],                     // Mother-of-pearl prism & moonlit cobalt planes
    stems:  [1, 4, 1],
    emberTone: 'ivory',
  },
  {
    name: 'Ultraviolet Orchid Night',
    forms: [1, 7, 5, 6, 4, 11, 10],        // Fluorescent Plum-Lime Tulips, UV Orchids, Electric Irises, Roses
    vars:  [1, 2, 1, 2],                   // Deep iridescent magenta, ultraviolet & neon emerald twins
    leaves: [2, 5, 7, 1],                  // Velvet plum-magenta & neon chartreuse whip-curls
    glazes: [3, 5, 0],                     // Blazing ultraviolet-magenta & chartreuse glazes
    stems:  [2, 4, 2],
    emberTone: 'rose',
  },
  {
    name: 'Solar Saffron & Baroque Citrine',
    forms: [8, 4, 0, 14, 12, 13, 6],       // Saffron Parrot Tulips, Sacred Lotuses, Coral Peonies, Gold Roses
    vars:  [0, 2, 0, 2],                   // Molten gold, apricot-coral & warm chartreuse
    leaves: [3, 7, 6, 0],                  // Golden-olive spiral orchids & sunlit coral-emerald
    glazes: [2, 4, 0],                     // Solar gold, coral-tangerine & warm prism glazes
    stems:  [3, 0, 3],
    emberTone: 'amber',
  },
  {
    name: 'Quantum Wildflower Kaleidoscope',
    forms: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], // ALL 16 iconic species colliding!
    vars:  [0, 1, 2],
    leaves: [0, 1, 2, 3, 4, 5, 6, 7],
    glazes: [0, 1, 2, 3, 4, 5],
    stems:  [0, 1, 2, 3, 4],
    emberTone: 'ivory',
  },
];

const STORY_CYCLE = 52.0;

function bezier1(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}
function bezierDeriv1(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return 3 * mt * mt * (p1 - p0) + 6 * mt * t * (p2 - p1) + 3 * t * t * (p3 - p2);
}

function sampleBriefGust(nx, t, storyT) {
  if (storyT < 33.5 || storyT > 44.5) return 0;
  const env = smoothstep(33.5, 37.8, storyT) * (1 - smoothstep(39.8, 44.5, storyT));
  return env * (Math.sin(t * 0.92 - nx * 5.2) * 0.48 + Math.sin(t * 1.74 - nx * 9.8) * 0.22);
}

export function createLivingGarden(canvas) {
  const ctx = canvas ? canvas.getContext('2d') : null;
  let bloomSprites = null;   // Sheet 1: Peony, Plum-Lime Tulip, Poppy, Opal Blossom
  let bloomSprites2 = null;  // Sheet 2: Sacred Lotus, Royal Blue Iris, Velvet Ruby Rose, Opal Magnolia/Orchid
  let botSprites = null;
  let birdSprites = null;
  let loadingStarted = false;
  let w = 1, h = 1, dpr = 1;
  let activeWasVisible = false;
  let activeBouquetIdx = 0;

  let emberStamps = null;
  let glazePlanes = null;
  let leafStamps = null;
  let microFlowerStamps = null;

  function ensureStamps() {
    if (emberStamps || typeof document === 'undefined') return;
    emberStamps = {
      ivory: createEmberStamp('255,254,244', '255,226,158', '255,168,78', false, 40),
      amber: createEmberStamp('255,248,218', '255,192,84', '224,108,34', false, 40),
      rose:  createEmberStamp('255,244,236', '255,176,178', '214,88,128', false, 40),
      aqua:  createEmberStamp('240,255,255', '142,238,255', '76,162,232', false, 40),
      bokehGold: createEmberStamp('255,242,202', '255,194,106', '214,124,62', true, 56),
      bokehRose: createEmberStamp('255,232,226', '246,156,168', '196,96,136', true, 56),
    };

    // 8 lush oil-painted sculpted leaves & curling fronds across nocturnal jewel palettes!
    leafStamps = [
      createPainterlyLeafStamp('12,48,38',  '28,118,86',  '96,226,154', '166,255,186', 0), // Emerald-chartreuse baroque tulip leaf
      createPainterlyLeafStamp('12,38,62',  '30,104,142', '104,228,252','174,246,255', 1), // Deep sapphire-cyan acanthus leaf
      createPainterlyLeafStamp('38,16,52',  '106,38,122', '214,98,196', '255,168,236', 2), // Velvet plum-magenta feathered frond
      createPainterlyLeafStamp('38,44,18',  '118,112,34', '238,196,74', '255,236,144', 3), // Golden-olive spiral orchid leaf
      createPainterlyLeafStamp('10,56,48',  '22,138,112', '118,248,212','192,255,234', 2), // Aurora teal curling fern spray
      createPainterlyLeafStamp('24,26,64',  '68,68,162',  '164,132,255','212,188,255', 0), // Indigo-violet curled leaf
      createPainterlyLeafStamp('46,20,30',  '138,46,72',  '246,126,134','255,194,174', 1), // Crimson-coral lobed poppy leaf
      createPainterlyLeafStamp('14,52,28',  '66,154,58',  '188,255,104','232,255,172', 3), // Fluorescent chartreuse whip-curl tendril
    ];

    glazePlanes = [
      createPainterlyGlazePlane(['146,255,88', '42,232,172', '96,244,255'], 101, -0.52),
      createPainterlyGlazePlane(['68,242,255', '74,132,255', '164,116,255'], 202, 0.44),
      createPainterlyGlazePlane(['255,148,68', '255,216,88', '255,104,148'], 303, -0.32),
      createPainterlyGlazePlane(['255,82,196', '174,84,255', '92,224,255'], 404, 0.58),
      createPainterlyGlazePlane(['118,248,238', '255,184,196', '255,234,136'], 505, -0.40),
      createPainterlyGlazePlane(['74,126,255', '132,248,188', '224,136,255'], 606, 0.28),
    ];

    microFlowerStamps = [
      createMicroFlowerStamp('242,244,248', '246,204,88', 9),
      createMicroFlowerStamp('78,146,242',  '176,226,255', 6),
      createMicroFlowerStamp('242,196,86',  '226,118,46', 7),
      createMicroFlowerStamp('166,238,176', '244,218,108', 7),
      createMicroFlowerStamp('238,132,168', '246,206,124', 8),
      createMicroFlowerStamp('168,136,244', '142,236,226', 7),
    ];
  }

  const pointer = { x: -2, y: -2, vx: 0, vy: 0, active: false };

  function loadAssets() {
    if (loadingStarted || typeof Image === 'undefined') return;
    loadingStarted = true;
    ensureStamps();

    const imgBlooms = new Image();
    imgBlooms.decoding = 'async';
    imgBlooms.onload = () => {
      try {
        bloomSprites = extractSpriteGrid(imgBlooms, 4, 4, {
          bgThresh: 18, featherSpan: 32, calyxBiasY: 0.66, maxDim: 138, bakeTwins: true,
        });
      } catch {}
    };
    imgBlooms.src = 'assets/garden-bloom-cycles.webp';

    const imgBlooms2 = new Image();
    imgBlooms2.decoding = 'async';
    imgBlooms2.onload = () => {
      try {
        bloomSprites2 = extractSpriteGrid(imgBlooms2, 4, 4, {
          bgThresh: 18, featherSpan: 32, calyxBiasY: 0.66, maxDim: 138, bakeTwins: true,
        });
      } catch {}
    };
    imgBlooms2.src = 'assets/garden-iconic-blooms2.webp';

    const imgBot = new Image();
    imgBot.decoding = 'async';
    imgBot.onload = () => {
      try {
        botSprites = extractSpriteGrid(imgBot, 4, 2, {
          bgThresh: 20, featherSpan: 28, calyxBiasY: 0.78, maxDim: 142, bakeTwins: true,
        });
      } catch {}
    };
    imgBot.src = 'assets/garden-botanicals.webp';

    const imgBird = new Image();
    imgBird.decoding = 'async';
    imgBird.onload = () => {
      try {
        birdSprites = extractSpriteGrid(imgBird, 3, 2, {
          bgThresh: 20, featherSpan: 26, calyxBiasY: 0.50, maxDim: 140, bakeTwins: false,
        });
      } catch {}
    };
    imgBird.src = 'assets/garden-bird-6f.webp';
  }

  // =========================================================================
  // 1. 60 HYPER-TRANSFORMING INDIVIDUAL PLANTS (EXTREME POSITION, BLOOM & LEAF MORPH!)
  // =========================================================================
  const rnd = mulberry32(20261216);
  const stems = [];

  const ZONES = [
    { xMin: 0.01, xMax: 0.17, hMin: 0.19, hMax: 0.44, count: 11, speedMul: 1.38 },
    { xMin: 0.14, xMax: 0.33, hMin: 0.14, hMax: 0.38, count: 10, speedMul: 1.25 },
    { xMin: 0.30, xMax: 0.48, hMin: 0.11, hMax: 0.28, count: 9,  speedMul: 1.12 },
    { xMin: 0.52, xMax: 0.70, hMin: 0.11, hMax: 0.28, count: 9,  speedMul: 1.15 },
    { xMin: 0.67, xMax: 0.86, hMin: 0.14, hMax: 0.38, count: 10, speedMul: 1.30 },
    { xMin: 0.83, xMax: 0.99, hMin: 0.19, hMax: 0.44, count: 9,  speedMul: 1.38 },
  ];

  const PRIME_FREQS = [0.57, 0.67, 0.79, 0.89, 1.01, 1.13, 1.27, 1.39, 1.51, 1.63];

  let serial = 0;
  for (const zone of ZONES) {
    for (let i = 0; i < zone.count; i++) {
      serial++;
      const layer = i < 3 ? 0 : (i < 6 ? 1 : 2);
      const anchorX = clamp(lerp(zone.xMin, zone.xMax, (i + 0.18 + rnd() * 0.64) / zone.count), 0.01, 0.99);
      const rootY = 1.025 + (2 - layer) * 0.012 + rnd() * 0.02;

      const hFrac = (i % 3 === 0 ? 0.70 + rnd() * 0.30 : (i % 3 === 1 ? 0.36 + rnd() * 0.38 : 0.08 + rnd() * 0.34));
      const baseLen = lerp(zone.hMin, zone.hMax, hFrac) * (layer === 0 ? 1.10 : layer === 2 ? 0.94 : 1.0);
      const baseAngle = (anchorX < 0.22 ? 0.16 : (anchorX > 0.78 ? -0.16 : 0)) + (rnd() - 0.5) * 0.52;

      // 3 to 4 expressive, intensely transforming sculpted leaves attached along THIS plant's stem!
      const leafCount = 3 + (rnd() < 0.45 ? 1 : 0);
      const leaves = [];
      for (let l = 0; l < leafCount; l++) {
        leaves.push({
          t: 0.16 + l * 0.21 + rnd() * 0.08,
          side: (l % 2 === 0 ? -1 : 1) * (rnd() < 0.2 ? -1 : 1),
          scale: 0.52 + rnd() * 0.52,
          whipFreq: 1.35 + rnd() * 1.85,
          whipAmp: 0.45 + rnd() * 0.58, // Dramatic curling/whipping leaf sweeps!
          growFreq: 0.75 + rnd() * 1.25,
          phase: rnd() * TAU,
          seed: serial * 31 + l * 47,
          hasBud: l >= 1 && rnd() < 0.65,
        });
      }

      const f1 = PRIME_FREQS[(serial * 5 + Math.floor(rnd() * 7)) % PRIME_FREQS.length] * (0.86 + rnd() * 0.28);
      const f2 = f1 * (1.64 + rnd() * 0.54);

      // Extreme vivid metamorphosis tempo: 0.95s .. 2.15s per complete botanical & position shift!
      const baseDur = 1.10 + rnd() * 1.25;
      const morphDur = baseDur / zone.speedMul;

      stems.push({
        layer,
        anchorX,
        rootX: anchorX,
        rootY,
        len: baseLen,
        baseAngle,
        // Wide independent sweep so EVERY plant dramatically changes its position & arch!
        postureSweepFreq: 0.48 + rnd() * 0.68,
        postureSweepAmp: 0.34 + rnd() * 0.34,
        // Horizontal re-sprout wander range so new stems physically emerge in fresh spots!
        wanderAmp: 0.048 + rnd() * 0.045,
        size: (0.095 + rnd() * 0.055) * (layer === 0 ? 0.90 : layer === 2 ? 1.14 : 1.0),
        flex: 0.85 + rnd() * 0.95,
        stiff: 10.0 + rnd() * 9.5,
        damp: 2.9 + rnd() * 1.5,
        f1,
        f2,
        burstFreq: 0.42 + rnd() * 0.64,
        phaseA: rnd() * TAU,
        phaseB: rnd() * TAU,
        phaseC: rnd() * TAU,
        morphDur,
        morphOffset: rnd() * 80.0,
        morphSeed: serial * 23 + Math.floor(rnd() * 131),
        glazeSpeed: 0.85 + rnd() * 1.15,
        glazePhase: rnd() * TAU,
        turn3DFreq: 0.88 + rnd() * 1.25,
        turn3DPhase: rnd() * TAU,
        headTiltFreq: 1.05 + rnd() * 1.35,
        headTiltAmp: 0.24 + rnd() * 0.24,
        flipX: rnd() > 0.5 ? -1 : 1,
        stemWidth: 1.45 + rnd() * 0.95,
        bend: 0,
        bendVel: 0,
        dip: 0,
        dipVel: 0,
        tipX: anchorX,
        tipY: rootY - baseLen,
        tipAngle: baseAngle,
        leaves,
        isHero: false,
      });
    }
  }

  // Two Hero foreground plants (also intensely transforming flower, leaves, height & arch!)
  const heroPerch = {
    layer: 2,
    anchorX: 0.42,
    rootX: 0.42,
    rootY: 1.025,
    len: 0.31,
    baseAngle: -0.06,
    postureSweepFreq: 0.44,
    postureSweepAmp: 0.22,
    wanderAmp: 0.015,
    size: 0.154,
    flex: 1.0,
    stiff: 13.0,
    damp: 3.2,
    f1: 0.72,
    f2: 1.44,
    burstFreq: 0.36,
    phaseA: 0.4,
    phaseB: 2.1,
    phaseC: 4.0,
    morphDur: 2.1,
    morphOffset: 1.2,
    morphSeed: 701,
    glazeSpeed: 1.05,
    glazePhase: 0.6,
    turn3DFreq: 0.92,
    turn3DPhase: 0.2,
    headTiltFreq: 1.10,
    headTiltAmp: 0.22,
    flipX: 1,
    stemWidth: 2.1,
    bend: 0, bendVel: 0, dip: 0, dipVel: 0,
    tipX: 0.42, tipY: 0.71, tipAngle: -0.06,
    leaves: [
      { t: 0.20, side: -1, scale: 0.95, whipFreq: 1.7, whipAmp: 0.68, growFreq: 1.05, phase: 0.5, seed: 901, hasBud: true },
      { t: 0.44, side: 1,  scale: 0.88, whipFreq: 2.0, whipAmp: 0.74, growFreq: 1.25, phase: 2.2, seed: 902, hasBud: true },
      { t: 0.68, side: -1, scale: 0.72, whipFreq: 2.3, whipAmp: 0.62, growFreq: 1.45, phase: 4.1, seed: 905, hasBud: false },
    ],
    isHero: true,
  };
  stems.push(heroPerch);

  const heroNectar = {
    layer: 2,
    anchorX: 0.60,
    rootX: 0.60,
    rootY: 1.025,
    len: 0.28,
    baseAngle: 0.09,
    postureSweepFreq: 0.52,
    postureSweepAmp: 0.28,
    wanderAmp: 0.024,
    size: 0.144,
    flex: 1.0,
    stiff: 13.5,
    damp: 3.3,
    f1: 0.86,
    f2: 1.66,
    burstFreq: 0.42,
    phaseA: 2.3,
    phaseB: 0.7,
    phaseC: 5.1,
    morphDur: 1.85,
    morphOffset: 2.6,
    morphSeed: 809,
    glazeSpeed: 1.15,
    glazePhase: 2.1,
    turn3DFreq: 1.05,
    turn3DPhase: 1.4,
    headTiltFreq: 1.22,
    headTiltAmp: 0.25,
    flipX: 1,
    stemWidth: 2.0,
    bend: 0, bendVel: 0, dip: 0, dipVel: 0,
    tipX: 0.60, tipY: 0.74, tipAngle: 0.09,
    leaves: [
      { t: 0.22, side: 1,  scale: 0.90, whipFreq: 1.8, whipAmp: 0.70, growFreq: 1.15, phase: 1.3, seed: 903, hasBud: true },
      { t: 0.52, side: -1, scale: 0.82, whipFreq: 2.1, whipAmp: 0.66, growFreq: 1.38, phase: 3.1, seed: 904, hasBud: true },
    ],
    isHero: true,
  };
  stems.push(heroNectar);

  stems.sort((a, b) => a.layer - b.layer);
  const heroPerchIdx = stems.indexOf(heroPerch);
  const heroNectarIdx = stems.indexOf(heroNectar);

  let layer1Start = stems.findIndex((s) => s.layer >= 1);
  let layer2Start = stems.findIndex((s) => s.layer >= 2);
  if (layer1Start < 0) layer1Start = stems.length;
  if (layer2Start < 0) layer2Start = stems.length;

  // =========================================================================
  // 2. SURGING UNDERGROWTH FOLIAGE & CURLING FERN FANS (24 HYPER-ALIVE LEAF CLUSTERS!)
  //    Constantly erupting, whipping, shifting positions, and morphing leaf species
  //    along the soil line so the leaves are WAY more intense and alive!
  // =========================================================================
  const foliageSurges = Array.from({ length: 24 }, (_, idx) => ({
    anchorX: 0.02 + (idx / 23) * 0.96,
    dur: 1.05 + rnd() * 1.35,
    offset: rnd() * 40.0,
    seed: idx * 53 + 17,
    scale: 0.95 + rnd() * 0.95,
    whipFreq: 1.5 + rnd() * 1.9,
    phase: rnd() * TAU,
    flip: idx % 2 === 0 ? 1 : -1,
  }));

  // =========================================================================
  // 3. MACRO SWEEPING LAYERED PAINTERLY COLOR-WASH VEILS (8 DIAGONAL PLANES!)
  // =========================================================================
  const sweepVeils = Array.from({ length: 8 }, (_, idx) => {
    const isTop = idx >= 6;
    return {
      isTop,
      glazeIdx: idx % 6,
      baseX: isTop ? (idx === 6 ? 0.16 : 0.84) : (0.06 + (idx / 5) * 0.88),
      baseY: isTop ? (0.07 + rnd() * 0.05) : (0.64 + rnd() * 0.26),
      driftAmpX: 0.08 + rnd() * 0.12,
      driftAmpY: 0.04 + rnd() * 0.07,
      speedX: 0.34 + rnd() * 0.48,
      speedY: 0.28 + rnd() * 0.42,
      scaleW: (isTop ? 0.18 : 0.20) + rnd() * 0.12,
      scaleH: (isTop ? 0.11 : 0.13) + rnd() * 0.10,
      pulseFreq: 0.55 + rnd() * 0.78,
      phase: rnd() * TAU,
      seed: idx * 43 + 7,
    };
  });

  // =========================================================================
  // 4. EXTREME CONTINUOUSLY TRANSFORMING TWILIGHT GARLANDS (BLOOMS + WHIPPING LEAVES!)
  // =========================================================================
  function makeGarland(side) {
    const blooms = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      blooms.push({
        u,
        size: 0.070 + Math.sin(u * Math.PI) * 0.030,
        dangle: 0.016 + rnd() * 0.026,
        phase: rnd() * TAU,
        freq: 1.35 + rnd() * 1.25,
        morphDur: 1.05 + rnd() * 1.15,
        morphOffset: rnd() * 40.0,
        morphSeed: (side > 0 ? 500 : 300) + i * 31,
        flip: rnd() > 0.5 ? 1 : -1,
      });
    }
    return { side, swing: 0, swingVel: 0, blooms };
  }
  const garlands = [makeGarland(-1), makeGarland(1)];

  // =========================================================================
  // 5. VERTICAL STARLIGHT THREADS & 145 ORGANIC GLOWING BOKEH EMBERS
  // =========================================================================
  const starThreads = Array.from({ length: 38 }, () => ({
    x: rnd(),
    yTop: rnd() * 0.14,
    len: 0.25 + rnd() * 0.42,
    alpha: 0.04 + rnd() * 0.08,
    speed: 0.32 + rnd() * 0.62,
    phase: rnd() * TAU,
    warm: rnd() < 0.35,
  }));

  const embers = [];
  for (let i = 0; i < 145; i++) {
    const behind = i < 48;
    const anchored = i % 3 !== 0;
    const tierRoll = rnd();
    const tier = tierRoll < 0.36 ? 0 : (tierRoll < 0.70 ? 1 : (tierRoll < 0.92 ? 2 : 3));
    const paletteRoll = rnd();
    const tone = tier === 3
      ? (paletteRoll < 0.68 ? 'bokehGold' : 'bokehRose')
      : (paletteRoll < 0.44 ? 'ivory' : (paletteRoll < 0.76 ? 'amber' : (paletteRoll < 0.92 ? 'rose' : 'aqua')));

    embers.push({
      behind,
      anchored,
      stemIdx: Math.floor(rnd() * stems.length),
      offX: (rnd() - 0.5) * 1.15,
      offY: (rnd() - 0.5) * 1.15,
      x: rnd(),
      y: behind ? (0.42 + rnd() * 0.56) : (0.04 + rnd() * 0.94),
      vx: (rnd() - 0.5) * 0.012,
      vy: -(0.006 + rnd() * 0.018),
      tier,
      tone,
      baseR: tier === 0 ? (1.8 + rnd() * 1.8)
           : tier === 1 ? (2.6 + rnd() * 2.6)
           : tier === 2 ? (4.6 + rnd() * 4.2)
           : (9.2 + rnd() * 8.8),
      cadence: tier === 3 ? (0.55 + rnd() * 0.85) : (tier === 2 ? (2.0 + rnd() * 2.8) : (4.0 + rnd() * 5.6)),
      phase: rnd() * 80.0,
      seed: i * 19 + 7,
      driftPhase: rnd() * TAU,
    });
  }

  // =========================================================================
  // 6. LUNA MOTHS, DRIFTING PETALS & 52-SECOND SONGBIRD CHOREOGRAPHY
  // =========================================================================
  const moths = [
    { phase: 0.0, cx: 0.22, cy: 0.38, rx: 0.13, ry: 0.14, speed: 0.38, wingFreq: 9.2, colA: '#7ef4ff', colB: '#cf92ff', size: 19 },
    { phase: 3.4, cx: 0.78, cy: 0.40, rx: 0.12, ry: 0.13, speed: 0.34, wingFreq: 8.4, colA: '#ffe092', colB: '#ff96b2', size: 17 },
  ];

  const petals = Array.from({ length: 20 }, () => ({
    x: rnd(),
    y: rnd(),
    vx: 0.008 + rnd() * 0.016,
    vy: 0.010 + rnd() * 0.020,
    rot: rnd() * TAU,
    vrot: (rnd() - 0.5) * 1.8,
    size: 3.0 + rnd() * 4.0,
    phase: rnd() * TAU,
    kind: rnd() < 0.46 ? 'seed' : 'petal',
    col: rnd() < 0.34 ? '255,176,164' : (rnd() < 0.68 ? '255,222,148' : '156,226,255'),
    alpha: 0.38 + rnd() * 0.38,
  }));

  const sparks = [];
  const songRings = [];
  let lastSparkT = 0;
  let lastSongT = 0;
  let garlandBrushed = false;

  function spawnSpark(x, y, vx, vy, tone, r = 4.2, life = 1.2) {
    if (sparks.length > 100) return;
    sparks.push({ x, y, vx, vy, tone, r, age: 0, life });
  }

  const birdState = {
    visible: false,
    x: -0.1,
    y: 0.25,
    facing: 1,
    rot: 0,
    frame: 0,
    perched: false,
    singing: false,
  };

  function updateBird(t, dt, storyT) {
    const perch = stems[heroPerchIdx];
    const nectar = stems[heroNectarIdx];
    const px = perch.tipX;
    const py = perch.tipY - perch.size * 0.32;
    const nx = nectar.tipX - 0.068;
    const ny = nectar.tipY - nectar.size * 0.20;

    birdState.visible = false;
    birdState.perched = false;
    birdState.singing = false;

    if (storyT < 2.0) garlandBrushed = false;
    if (storyT < 3.5 || storyT > 49.0) return;

    birdState.visible = true;
    const flapCycle = [0, 1, 2, 1];
    const flapIdx = flapCycle[Math.floor(t * 11.5) & 3];

    if (storyT < 10.5) {
      const u = smoothstep(3.5, 10.5, storyT);
      const bx = bezier1(-0.08, 0.14, 0.24, px - 0.015, u);
      const by = bezier1(0.22, 0.18, 0.44, py - 0.012, u);
      const dx = bezierDeriv1(-0.08, 0.14, 0.24, px - 0.015, u);
      const dy = bezierDeriv1(0.22, 0.18, 0.44, py - 0.012, u);
      birdState.x = bx;
      birdState.y = by;
      birdState.facing = dx >= -0.001 ? 1 : -1;
      birdState.rot = clamp(Math.atan2(dy, Math.abs(dx) + 0.08) * 0.55, -0.45, 0.45);
      birdState.frame = u > 0.84 ? 3 : flapIdx;
      if (u > 0.90) perch.dipVel += (u - 0.90) * 1.4 * dt;
      if (t - lastSparkT > 0.085) {
        lastSparkT = t;
        spawnSpark(bx - 0.015 * birdState.facing, by + 0.005, (rnd() - 0.5) * 0.015, 0.010 + rnd() * 0.012, 'ivory', 4.4 + rnd() * 3.2, 1.05);
      }
    } else if (storyT < 20.5) {
      birdState.perched = true;
      birdState.x = px + Math.sin(perch.tipAngle) * 0.005;
      birdState.y = py;
      birdState.facing = 1;
      birdState.rot = perch.tipAngle * 0.52 + Math.sin(t * 2.2) * 0.035;
      perch.dipVel += (0.052 - perch.dip) * 26.0 * dt;
      perch.bendVel += 0.045 * Math.sin(t * 2.4) * dt;

      const songPhase = storyT - 10.5;
      const isSingingBeat = (songPhase > 1.0 && songPhase < 4.5) || (songPhase > 5.6 && songPhase < 9.0);
      birdState.singing = isSingingBeat;
      if (songPhase > 9.2) {
        birdState.frame = 5;
      } else {
        birdState.frame = 4;
        if (isSingingBeat && t - lastSongT > 0.70) {
          lastSongT = t;
          songRings.push({ x: birdState.x + 0.026, y: birdState.y - 0.016, age: 0, life: 1.9 });
          for (let k = 0; k < 3; k++) {
            spawnSpark(
              birdState.x + 0.024,
              birdState.y - 0.015,
              0.012 + rnd() * 0.020,
              -(0.016 + rnd() * 0.022),
              k === 0 ? 'aqua' : 'ivory',
              4.2 + rnd() * 3.4,
              1.45
            );
          }
        }
      }
    } else if (storyT < 29.0) {
      const u = clamp((storyT - 20.5) / 8.5, 0, 1);
      if (u < 0.08) perch.dipVel += 0.35 * dt;
      if (u < 0.42) {
        const k = smoothstep(0.0, 0.42, u);
        birdState.x = bezier1(px, px + 0.08, nx - 0.06, nx, k);
        birdState.y = bezier1(py, py - 0.16, ny - 0.12, ny, k);
        birdState.facing = 1;
        birdState.rot = Math.sin(k * Math.PI) * -0.22;
        birdState.frame = k < 0.12 ? 5 : flapIdx;
      } else {
        const hov = (u - 0.42) / 0.58;
        birdState.x = nx + Math.sin(t * 4.5) * 0.008;
        birdState.y = ny + Math.sin(t * 6.2) * 0.010;
        birdState.facing = 1;
        birdState.rot = -0.10 + Math.sin(t * 4.0) * 0.06;
        birdState.frame = (Math.floor(t * 15.0) & 1) === 0 ? 3 : 0;
        nectar.bendVel += Math.sin(t * 7.5) * 0.22 * dt;
        if (t - lastSparkT > 0.12 && hov < 0.85) {
          lastSparkT = t;
          spawnSpark(nectar.tipX, nectar.tipY, (rnd() - 0.5) * 0.026, -(0.014 + rnd() * 0.020), 'rose', 4.4 + rnd() * 3.2, 1.2);
        }
      }
    } else if (storyT < 37.5) {
      const u = smoothstep(29.0, 37.5, storyT);
      const bx = bezier1(nx, 0.78, 0.86, 0.62, u);
      const by = bezier1(ny, 0.36, 0.15, 0.22, u);
      const dx = bezierDeriv1(nx, 0.78, 0.86, 0.62, u);
      const dy = bezierDeriv1(ny, 0.36, 0.15, 0.22, u);
      birdState.x = bx;
      birdState.y = by;
      birdState.facing = dx >= 0 ? 1 : -1;
      birdState.rot = clamp(Math.atan2(dy, Math.abs(dx) + 0.10) * 0.45, -0.42, 0.42);
      birdState.frame = flapIdx;
      if (u > 0.45 && !garlandBrushed) {
        garlandBrushed = true;
        garlands[1].swingVel += 1.35;
        for (let k = 0; k < 14; k++) {
          spawnSpark(0.80 + (rnd() - 0.5) * 0.12, 0.14 + rnd() * 0.08, (rnd() - 0.5) * 0.045, 0.014 + rnd() * 0.028, k % 2 ? 'amber' : 'bokehGold', 5.2 + rnd() * 4.5, 1.9);
        }
      }
      if (t - lastSparkT > 0.075) {
        lastSparkT = t;
        spawnSpark(bx, by, (rnd() - 0.5) * 0.016, 0.008 + rnd() * 0.014, 'aqua', 4.2 + rnd() * 2.8, 1.0);
      }
    } else {
      const u = smoothstep(37.5, 49.0, storyT);
      const bx = bezier1(0.62, 0.32, 0.52, 1.12, u);
      const by = bezier1(0.22, 0.28, 0.12, 0.24, u);
      const dx = bezierDeriv1(0.62, 0.32, 0.52, 1.12, u);
      const dy = bezierDeriv1(0.22, 0.28, 0.12, 0.24, u);
      birdState.x = bx;
      birdState.y = by;
      birdState.facing = dx >= 0 ? 1 : -1;
      birdState.rot = clamp(Math.atan2(dy, Math.abs(dx) + 0.12) * 0.42, -0.38, 0.38);
      birdState.frame = Math.sin(t * 2.2) > 0.42 ? 1 : flapIdx;
      if (t - lastSparkT > 0.09) {
        lastSparkT = t;
        spawnSpark(bx, by, (rnd() - 0.5) * 0.014, 0.010 + rnd() * 0.012, 'ivory', 3.8 + rnd() * 3.0, 1.1);
      }
    }
  }

  // =========================================================================
  // 7. EXTREME METAMORPHOSIS FLOWER + LEAF + STEM RENDERING HELPERS
  // =========================================================================
  function pickFormSprite(form, stagePos) {
    if (form.kind === 'bloom1') {
      if (!bloomSprites) return null;
      const idx = clamp(Math.round(stagePos), 0, 3);
      return bloomSprites[form.row * 4 + idx] || null;
    }
    if (form.kind === 'bloom2') {
      const sheet = bloomSprites2 || bloomSprites;
      if (!sheet) return null;
      const idx = clamp(Math.round(stagePos), 0, 3);
      return sheet[form.row * 4 + idx] || null;
    }
    if (!botSprites) return null;
    return botSprites[form.idx] || null;
  }

  function drawVariantSprite(c, sp, varIdx, drawScale, flipX, rot, scaleX3D, scaleY3D, alpha, anchorMode) {
    if (!sp || alpha <= 0.015) return;
    const img = (sp.variants && sp.variants[varIdx % sp.variants.length]) || sp.canvas;
    const ax = anchorMode === 'fern' ? -sp.cx * 0.85 : -sp.cx;
    const ay = anchorMode === 'spire' ? -sp.h * 0.84 : (anchorMode === 'fern' ? -sp.h * 0.85 : -sp.cy);

    c.save();
    c.globalAlpha = alpha;
    c.rotate(rot);
    c.scale(flipX * drawScale * scaleX3D, drawScale * scaleY3D);
    c.drawImage(img, ax, ay);
    c.restore();
  }

  // Draw an EXTREME continuously transforming flower:
  // - Dramatic spiral counter-rotation (+-1.25 rad!) & anisotropic petal unfurling!
  // - Full 3D perspective turn (+-65 deg!)
  // - Erupting inner-core petal burst right at transformation peak!
  // - Diagonal wet-oil aurora color-wash plane sweeping directly over the petals!
  function drawExtremeMorphHead(c, formA, formB, formBurst, varA, varB, morphU, stageA, stageB, sizePx, flipX, rot, turn3D, glazeShift, depthAlpha, glowBoost) {
    const spA = pickFormSprite(formA, stageA);
    const spB = pickFormSprite(formB, stageB);
    if (!spA && !spB) return;

    // Dramatic 3D face turn (+-65 deg foreshortening!) + living radial stretch
    const sx3D = 0.62 + 0.38 * Math.cos(turn3D);
    const sy3D = 0.86 + 0.18 * Math.sin(turn3D * 0.9);

    // Wide nonstop metamorphosis window (0.10..0.92): EVERY flower visibly transforms constantly!
    const blend = smoothstep(0.10, 0.92, morphU);
    const morphEnergy = Math.sin(blend * Math.PI);

    // 1. Outgoing species A: spiraling outward & peeling away dramatically
    if (spA && blend < 0.95) {
      const scA = (sizePx * formA.sizeMul) / spA.cellMax;
      const modeA = formA.isSpire ? 'spire' : (formA.isFern ? 'fern' : 'bloom');
      const alphaA = depthAlpha * (1 - blend * 0.92);
      const twistA = rot + blend * 1.18 * flipX;
      const expandA = lerp(0.76, 1.26, smoothstep(0.0, 0.46, morphU)) * lerp(1.0, 0.62, blend);
      drawVariantSprite(c, spA, varA, scA, flipX, twistA, sx3D * expandA, sy3D * expandA * (1 + 0.18 * morphEnergy), alphaA, modeA);
    }

    // 2. Erupting middle petal crown bursting from inside the heart at peak metamorphosis!
    if (morphEnergy > 0.38 && formBurst) {
      const spBurst = pickFormSprite(formBurst, 3);
      if (spBurst) {
        const scM = (sizePx * 0.78) / spBurst.cellMax;
        const burstAlpha = depthAlpha * (morphEnergy - 0.38) * 1.15;
        const burstScale = 0.45 + 0.85 * morphEnergy;
        drawVariantSprite(c, spBurst, (varA + 1) % 3, scM, -flipX, rot + morphEnergy * 1.45 * flipX, sx3D * burstScale, sy3D * burstScale, burstAlpha, 'bloom');
      }
    }

    // 3. Incoming species B: exploding & counter-spiralling open right out of the heart!
    if (spB && blend > 0.05) {
      const scB = (sizePx * formB.sizeMul) / spB.cellMax;
      const modeB = formB.isSpire ? 'spire' : (formB.isFern ? 'fern' : 'bloom');
      const alphaB = depthAlpha * smoothstep(0.05, 0.84, blend);
      const twistB = rot - (1 - blend) * 1.28 * flipX;
      const unfoldB = lerp(0.32, 1.18, easeOutBack(blend));
      drawVariantSprite(c, spB, varB, scB, flipX, twistB, sx3D * unfoldB, sy3D * unfoldB, alphaB, modeB);
    }

    // 4. Diagonal wet-oil brushstroke aurora glaze plane tuned to the active Bouquet theme!
    if (glazePlanes && depthAlpha > 0.70) {
      const theme = BOUQUET_THEMES[activeBouquetIdx % BOUQUET_THEMES.length];
      const themeGlaze = theme.glazes[(blend < 0.5 ? formA.glaze : formB.glaze) % theme.glazes.length];
      const gp = glazePlanes[themeGlaze % glazePlanes.length];
      const gw = sizePx * (1.22 + 0.36 * morphEnergy);
      const gh = gw * 0.75;
      const gx = Math.sin(glazeShift) * sizePx * 0.20 - gw * 0.5;
      const gy = -sizePx * 0.10 + Math.cos(glazeShift * 0.85) * sizePx * 0.12 - gh * 0.5;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = clamp((0.26 + 0.32 * morphEnergy + glowBoost * 0.28) * depthAlpha, 0, 0.62);
      c.drawImage(gp, gx, gy, gw, gh);
      c.restore();
    }
  }

  // Draw intensely transforming, whipping, curling, color-shifting sculpted painted leaves along every stem!
  function drawIntenseStemAndLeaves(c, s, x0, y0, c1x, c1y, c2x, c2y, x3, y3, lenPx, unit, t, depthAlpha) {
    const m = s._morph;
    const pal = STEM_PALETTES[m.stemPalIdx % STEM_PALETTES.length];
    const baseW = Math.max(1.25, s.stemWidth * (unit / 820));
    const sType = m.stemType;
    const archPulse = Math.sin(m.u * Math.PI);

    // 1. Transforming main curved living stem
    c.strokeStyle = `rgba(${pal.main}, ${depthAlpha * (s.layer === 0 ? 0.84 : 0.96)})`;
    c.lineWidth = sType === 2 ? baseW * (1.45 + 0.40 * archPulse) : baseW;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x0, y0);
    c.bezierCurveTo(c1x, c1y, c2x, c2y, x3, y3);
    c.stroke();

    // Secondary braided helix vine or bioluminescent sap vein
    if (sType === 1 || sType === 4) {
      const wave = 11 + 10 * archPulse;
      const b1x = c1x + Math.sin(t * 2.6 + s.phaseA) * wave;
      const b2x = c2x - Math.sin(t * 2.6 + s.phaseA) * wave;
      c.save();
      if (sType === 4) c.globalCompositeOperation = 'lighter';
      c.strokeStyle = `rgba(${pal.vein}, ${(0.42 + 0.38 * archPulse) * depthAlpha})`;
      c.lineWidth = Math.max(0.95, baseW * 0.78);
      c.beginPath();
      c.moveTo(x0 + (sType === 1 ? 4 : 0), y0);
      c.bezierCurveTo(b1x, c1y, b2x, c2y, x3, y3);
      c.stroke();
      c.restore();
    } else if (sType === 3) {
      // Forked curving daughter branch with a bursting micro-flower!
      const fx0 = bezier1(x0, c1x, c2x, x3, 0.42);
      const fy0 = bezier1(y0, c1y, c2y, y3, 0.42);
      const side = s.flipX;
      const forkLen = Math.min(lenPx * 0.48, unit * 0.13) * (0.55 + 0.75 * archPulse);
      const fx1 = fx0 + side * forkLen * 0.92;
      const fy1 = fy0 - forkLen * 0.85;
      c.strokeStyle = `rgba(${pal.main}, ${0.92 * depthAlpha})`;
      c.lineWidth = Math.max(1.0, baseW * 0.84);
      c.beginPath();
      c.moveTo(fx0, fy0);
      c.quadraticCurveTo(fx0 + side * forkLen * 0.72, fy0 - forkLen * 0.14, fx1, fy1);
      c.stroke();
      if (microFlowerStamps) {
        const bsz = 20 + 18 * archPulse;
        const spIdx = (m.tick + s.morphSeed) % microFlowerStamps.length;
        c.globalAlpha = depthAlpha * 0.92;
        c.drawImage(microFlowerStamps[spIdx], fx1 - bsz * 0.5, fy1 - bsz * 0.5, bsz, bsz);
        c.globalAlpha = 1;
      }
    }

    // 2. INTENSE TRANSFORMING SCULPTED LEAVES & CURLING FRONDS ON EVERY SINGLE PLANT!
    //    Each leaf dramatically grows/shrinks, whips/curls (+-0.9 rad!), flips in 3D,
    //    and continuously switches leaf species & nocturnal jewel palette!
    if (leafStamps) {
      for (let l = 0; l < s.leaves.length; l++) {
        const lf = s.leaves[l];
        // Live attachment node slides slightly upward as the plant grows!
        const liveT = clamp(lf.t + 0.08 * Math.sin(t * lf.growFreq + lf.phase), 0.12, 0.86);
        const lx = bezier1(x0, c1x, c2x, x3, liveT);
        const ly = bezier1(y0, c1y, c2y, y3, liveT);
        const tx = bezierDeriv1(x0, c1x, c2x, x3, liveT);
        const ty = bezierDeriv1(y0, c1y, c2y, y3, liveT);
        const stemAng = Math.atan2(ty, tx);

        // Leaf continuously transforms species & palette within the active Bouquet world!
        const leafCyc = (t * 0.72 + lf.phase);
        const leafTick = Math.floor(leafCyc);
        const leafU = leafCyc - leafTick;
        const themeLeaves = BOUQUET_THEMES[activeBouquetIdx % BOUQUET_THEMES.length].leaves;
        const stampIdx = themeLeaves[Math.floor(hash01(leafTick * 37 + lf.seed) * themeLeaves.length)];
        const st = leafStamps[stampIdx];

        const whip = Math.sin(t * lf.whipFreq + lf.phase) * lf.whipAmp
                   + Math.sin(t * lf.whipFreq * 1.8 + lf.phase * 1.7) * lf.whipAmp * 0.35;
        const grow = 0.42 + 0.92 * easeOutBack(Math.sin(leafU * Math.PI));
        const scX = lf.scale * grow * (unit / 920);
        const scY = scX * (0.55 + 0.55 * Math.cos(t * lf.growFreq * 1.3 + lf.phase));
        const leafAng = stemAng + lf.side * (0.72 + whip);

        c.save();
        c.globalAlpha = depthAlpha * (0.68 + 0.30 * Math.sin(leafU * Math.PI));
        c.translate(lx, ly);
        c.rotate(leafAng);
        c.scale(scX, lf.side * scY);
        c.drawImage(st.canvas, -st.ax, -st.ay);
        c.restore();

        // Occasional bursting wildflower bud right off the curling leaf tip!
        if (lf.hasBud && microFlowerStamps && Math.sin(leafU * Math.PI) > 0.45) {
          const tipDist = 72 * scX;
          const bx = lx + Math.cos(leafAng) * tipDist;
          const by = ly + Math.sin(leafAng) * tipDist;
          const bsz = (12 + 14 * Math.sin(leafU * Math.PI));
          const bIdx = (leafTick + lf.seed) % microFlowerStamps.length;
          c.globalAlpha = depthAlpha * 0.88;
          c.drawImage(microFlowerStamps[bIdx], bx - bsz * 0.5, by - bsz * 0.5, bsz, bsz);
          c.globalAlpha = 1;
        }
      }
    }
  }

  // Surging undergrowth leaf fans & curling painted fern sprays shifting position along the soil!
  function drawSurgingFoliageCarpet(t, W, H, unit, intensity) {
    if (!leafStamps) return;
    ctx.save();
    for (let i = 0; i < foliageSurges.length; i++) {
      const fg = foliageSurges[i];
      const cyc = (t + fg.offset) / fg.dur;
      const tick = Math.floor(cyc);
      const u = cyc - tick;
      const env = Math.sin(u * Math.PI);
      if (env <= 0.04) continue;

      // Foliage cluster shifts position horizontally & surges up dramatically every cycle!
      const shiftX = (hash01(tick * 29 + fg.seed) - 0.5) * 0.10;
      const rx = clamp(fg.anchorX + shiftX, 0.01, 0.99) * W;
      const ry = (1.02 - 0.05 * env) * H;
      const themeLeaves = BOUQUET_THEMES[activeBouquetIdx % BOUQUET_THEMES.length].leaves;
      const stampIdx = themeLeaves[Math.floor(hash01(tick * 41 + fg.seed + 3) * themeLeaves.length)];
      const st = leafStamps[stampIdx];

      const whip = Math.sin(t * fg.whipFreq + fg.phase) * 0.58;
      const sc = fg.scale * (0.48 + 0.95 * easeOutBack(env)) * (unit / 780);

      // Draw a twin fanning pair of dramatic curling leaves erupting from the soil!
      ctx.globalAlpha = env * 0.84 * intensity;
      for (const sd of [-1, 1]) {
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(-Math.PI * 0.5 + sd * (0.42 + 0.36 * env) + whip);
        ctx.scale(sc, sd * sc * (0.75 + 0.35 * Math.cos(t * 1.4 + fg.phase)));
        ctx.drawImage(st.canvas, -st.ax, -st.ay);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function pickWheelIndexForBouquet(bouquetIdx, tick, seed, isHero) {
    const theme = BOUQUET_THEMES[((bouquetIdx % BOUQUET_THEMES.length) + BOUQUET_THEMES.length) % BOUQUET_THEMES.length];
    const pool = theme.forms;
    if (isHero) {
      // Hero perches pick from the lush bloom-cycle species inside the current bouquet theme
      const bloomPool = pool.filter((idx) => MORPH_WHEEL[idx] && MORPH_WHEEL[idx].kind !== 'bot');
      const usePool = bloomPool.length > 0 ? bloomPool : pool;
      return usePool[((tick + seed) % usePool.length + usePool.length) % usePool.length];
    }
    return pool[Math.floor(hash01(tick * 37 + seed) * pool.length)];
  }

  function drawStemRange(startIdx, endIdx, t, W, H, unit, intensity) {
    for (let i = startIdx; i < endIdx; i++) {
      const s = stems[i];
      const depthAlpha = (s.layer === 0 ? 0.68 : s.layer === 1 ? 0.90 : 1.0) * intensity;
      const x0 = s.rootX * W;
      const y0 = s.rootY * H;
      const x3 = s.tipX * W;
      const y3 = s.tipY * H;
      const lenPx = Math.hypot(x3 - x0, y3 - y0);

      // Dramatic dynamic S-curve stem warping!
      const neckTurn = Math.sin(t * s.turn3DFreq + s.turn3DPhase);
      const curveMorph = Math.sin(t * s.postureSweepFreq * 1.5 + s.phaseA) * 0.55;
      const c1x = x0 + Math.sin(s.baseAngle * 0.3 + curveMorph) * lenPx * 0.42;
      const c1y = y0 - lenPx * 0.46;
      const c2x = x3 - Math.sin(s.tipAngle * 1.25 + neckTurn * 0.35) * lenPx * 0.34;
      const c2y = y3 + Math.cos(s.tipAngle * 1.25) * lenPx * 0.32;

      const m = s._morph;

      // 1. Draw intensely transforming stem + whipping sculpted leaves!
      drawIntenseStemAndLeaves(ctx, s, x0, y0, c1x, c1y, c2x, c2y, x3, y3, lenPx, unit, t, depthAlpha);

      const tipDx = x3 - c2x;
      const tipDy = y3 - c2y;
      const neckAng = Math.atan2(tipDx, -tipDy);
      const turnRot = neckAng * 0.78 + Math.sin(t * s.headTiltFreq + s.phaseB) * s.headTiltAmp;

      let songGlow = 0;
      let stageBoost = 0;
      if (birdState.singing) {
        const dSong = Math.hypot(birdState.x - s.tipX, birdState.y - s.tipY);
        if (dSong < 0.28) {
          const prox = 1 - dSong / 0.28;
          songGlow = prox * 0.52;
          stageBoost = prox * 0.9;
        }
      }

      // 2. Draw extreme continuously transforming flower head + erupting burst crown + aurora glaze!
      ctx.save();
      ctx.translate(x3, y3);
      drawExtremeMorphHead(
        ctx,
        m.formA,
        m.formB,
        m.formBurst,
        m.varA,
        m.varB,
        m.u,
        clamp(m.stageA + stageBoost, 0, 3),
        clamp(m.stageB + stageBoost, 0, 3),
        s.size * m.liveSize * unit,
        s.flipX,
        turnRot,
        m.turn3D,
        t * s.glazeSpeed + s.glazePhase,
        depthAlpha,
        songGlow
      );
      ctx.restore();
    }
  }

  function drawSweepingPainterlyVeils(t, W, H, intensity) {
    if (!glazePlanes) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < sweepVeils.length; i++) {
      const v = sweepVeils[i];
      const pulse = 0.42 + 0.58 * Math.sin(t * v.pulseFreq + v.phase);
      const cx = (v.baseX + Math.sin(t * v.speedX + v.phase) * v.driftAmpX) * W;
      const cy = (v.baseY + Math.cos(t * v.speedY + v.phase * 1.3) * v.driftAmpY) * H;
      const gw = v.scaleW * W * (0.86 + 0.30 * pulse);
      const gh = v.scaleH * H * (0.86 + 0.30 * pulse);
      const themeGlazes = BOUQUET_THEMES[activeBouquetIdx % BOUQUET_THEMES.length].glazes;
      const activeIdx = themeGlazes[(v.glazeIdx + Math.floor(t * 0.42 + v.seed * 0.1)) % themeGlazes.length];
      ctx.globalAlpha = clamp((v.isTop ? 0.26 : 0.32) * pulse * intensity, 0, 0.50);
      ctx.drawImage(glazePlanes[activeIdx], cx - gw * 0.5, cy - gh * 0.5, gw, gh);
    }
    ctx.restore();
  }

  function drawEmbers(behindPass, t, dt, W, H, intensity) {
    if (!emberStamps) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      if (e.behind !== behindPass) continue;

      let fx, fy;
      if (e.anchored) {
        const s = stems[e.stemIdx];
        if (!s) continue;
        const driftX = Math.sin(t * 0.65 + e.driftPhase) * 0.016;
        const driftY = Math.cos(t * 0.55 + e.driftPhase * 1.3) * 0.016;
        fx = (s.tipX + driftX) * W + e.offX * s.size * Math.min(W, H) * 0.55;
        fy = (s.tipY + driftY) * H + e.offY * s.size * Math.min(W, H) * 0.55;
      } else {
        e.x += (e.vx + Math.sin(t * 0.55 + e.driftPhase) * 0.006) * dt;
        e.y += e.vy * dt;
        if (e.y < -0.02) { e.y = 1.02; e.x = rnd(); }
        if (e.x < -0.02) e.x = 1.02;
        if (e.x > 1.02) e.x = -0.02;
        fx = e.x * W;
        fy = e.y * H;
      }

      const beat = t * e.cadence + e.phase;
      const bTick = Math.floor(beat);
      const bFrac = beat - bTick;
      const hA = hash01(bTick * 17 + e.seed);
      const hB = hash01((bTick + 1) * 17 + e.seed);
      const smoothH = lerp(hA, hB, smoothstep(0, 1, bFrac));

      let lum;
      if (e.tier === 3) {
        lum = (0.14 + 0.56 * Math.pow(smoothH, 1.5)) * (behindPass ? 0.65 : 0.82);
      } else if (e.tier === 2) {
        const burst = smoothstep(0.32, 0.96, smoothH);
        lum = 0.10 + 0.95 * burst * burst;
      } else if (e.tier === 1) {
        const spark = smoothstep(0.28, 0.95, smoothH);
        lum = 0.08 + 1.05 * Math.pow(spark, 1.8);
      } else {
        lum = 0.06 + 0.36 * smoothH;
      }

      const al = clamp(lum * intensity, 0, 1);
      if (al <= 0.02) continue;

      const rad = e.baseR * (0.72 + 0.52 * smoothH);
      const stamp = emberStamps[e.tone] || emberStamps.ivory;
      ctx.globalAlpha = al;
      ctx.drawImage(stamp, fx - rad, fy - rad, rad * 2, rad * 2);
    }

    ctx.restore();
  }

  function drawLunaMoth(c, m, t, W, H, intensity) {
    const mx = (m.cx + Math.sin(t * m.speed + m.phase) * m.rx) * W;
    const my = (m.cy + Math.sin(t * m.speed * 2.0 + m.phase) * m.ry * 0.65 + Math.cos(t * m.speed * 0.7) * 0.035 * H) * H;
    const vx = Math.cos(t * m.speed + m.phase) * m.rx * m.speed * W;
    const vy = Math.cos(t * m.speed * 2.0 + m.phase) * m.ry * 0.65 * m.speed * 2.0 * H;
    const heading = Math.atan2(vy, vx);
    const flap = Math.cos(t * m.wingFreq + m.phase);
    const wingScaleY = 0.24 + 0.76 * Math.abs(flap);
    const sz = m.size * clamp(Math.min(W, H) / 860, 0.72, 1.3);

    c.save();
    c.translate(mx, my);
    c.rotate(heading + Math.PI * 0.5);
    c.globalCompositeOperation = 'lighter';

    if (emberStamps) {
      c.globalAlpha = 0.22 * intensity;
      c.drawImage(emberStamps.aqua, -sz * 1.6, -sz * 1.6, sz * 3.2, sz * 3.2);
    }

    c.globalAlpha = 0.76 * intensity;
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side * wingScaleY, 1);
      c.fillStyle = m.colA;
      c.beginPath();
      c.moveTo(0, -sz * 0.18);
      c.bezierCurveTo(sz * 0.72, -sz * 0.86, sz * 1.18, -sz * 0.22, sz * 0.66, sz * 0.16);
      c.bezierCurveTo(sz * 0.38, sz * 0.22, sz * 0.14, sz * 0.10, 0, sz * 0.05);
      c.closePath();
      c.fill();
      c.fillStyle = m.colB;
      c.beginPath();
      c.moveTo(0, sz * 0.02);
      c.bezierCurveTo(sz * 0.58, sz * 0.10, sz * 0.62, sz * 0.58, sz * 0.22, sz * 0.96);
      c.bezierCurveTo(sz * 0.10, sz * 0.58, sz * 0.04, sz * 0.34, 0, sz * 0.22);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.fillStyle = '#fff5dc';
    c.beginPath();
    c.ellipse(0, 0, sz * 0.09, sz * 0.30, 0, 0, TAU);
    c.fill();
    c.restore();
  }

  function resize(cssW, cssH) {
    if (!canvas) return;
    const nextDpr = cssW >= 1200 ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.25);
    const pw = Math.max(1, Math.round(cssW * nextDpr));
    const ph = Math.max(1, Math.round(cssH * nextDpr));
    if (canvas.width !== pw || canvas.height !== ph || w !== cssW || h !== cssH || dpr !== nextDpr) {
      w = cssW;
      h = cssH;
      dpr = nextDpr;
      canvas.width = pw;
      canvas.height = ph;
    }
  }

  function setPointer(nx, ny, vx, vy, active) {
    pointer.x = nx;
    pointer.y = ny;
    pointer.vx = vx;
    pointer.vy = vy;
    pointer.active = active;
  }

  function render(t, dtRaw, intensity, cssW, cssH) {
    if (!ctx || !canvas) return;
    if (intensity <= 0.01) {
      if (activeWasVisible) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        activeWasVisible = false;
      }
      return;
    }
    activeWasVisible = true;
    loadAssets();
    ensureStamps();
    resize(cssW, cssH);

    const dt = clamp(dtRaw || 0.016, 0.001, 0.05);
    const storyT = ((t % STORY_CYCLE) + STORY_CYCLE) % STORY_CYCLE;
    const W = w;
    const H = h;
    const unit = Math.min(W, H);
    const aspectRatio = H / Math.max(W, 1);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // -----------------------------------------------------------------------
    // 1. 7 TOTALLY DIFFERENT ROTATING BOUQUET WORLDS + EXTREME PER-PLANT METAMORPHOSIS!
    //    Each bouquet world lasts 14s and transforms smoothly plant-by-plant into the next!
    // -----------------------------------------------------------------------
    const bClock = Math.max(0, t) / BOUQUET_DURATION;
    const bCurr = Math.floor(bClock) % BOUQUET_THEMES.length;
    const bNext = (bCurr + 1) % BOUQUET_THEMES.length;
    const bFrac = bClock - Math.floor(bClock);
    activeBouquetIdx = bCurr;

    for (let i = 0; i < stems.length; i++) {
      const s = stems[i];

      const cyc = (t + s.morphOffset) / s.morphDur;
      const tick = Math.floor(cyc);
      const u = cyc - tick;
      // During the last 32% of each 14s bouquet, stems staggered across the meadow begin
      // transforming directly into the next iconic bouquet world!
      const stemWave = smoothstep(0.64, 0.96, bFrac + (s.anchorX - 0.5) * 0.16);
      const bForA = stemWave > 0.65 ? bNext : bCurr;
      const bForB = stemWave > 0.25 ? bNext : bCurr;
      const themeA = BOUQUET_THEMES[bForA];
      const themeB = BOUQUET_THEMES[bForB];

      const idxA = pickWheelIndexForBouquet(bForA, tick, s.morphSeed, s.isHero);
      let idxB = pickWheelIndexForBouquet(bForB, tick + 1, s.morphSeed, s.isHero);
      if (idxB === idxA) idxB = themeB.forms[(tick + 2) % themeB.forms.length];
      const idxBurst = themeB.forms[(tick + 3 + (s.morphSeed % 5)) % themeB.forms.length];
      const formA = MORPH_WHEEL[idxA];
      const formB = MORPH_WHEEL[idxB];
      const formBurst = MORPH_WHEEL[idxBurst];

      const varA = themeA.vars[Math.floor(hash01(tick * 19 + s.morphSeed + 5) * themeA.vars.length)];
      const varB = themeB.vars[Math.floor(hash01((tick + 1) * 19 + s.morphSeed + 5) * themeB.vars.length)];

      const stemType = Math.floor(hash01(tick * 29 + s.morphSeed + 13) * 5);
      const stemPalIdx = themeA.stems[(tick + s.morphSeed) % themeA.stems.length];

      const stageA = clamp(0.1 + 2.9 * easeInOutSine(u * 1.15), 0, 3);
      const stageB = clamp(0.1 + 2.7 * smoothstep(0.08, 1.0, u), 0, 3);

      // EXTREME height & size surge: plants literally shoot way up (0.34x -> 1.42x) and shift spots!
      const hSeedA = 0.62 + 0.72 * hash01(tick * 43 + s.morphSeed);
      const hSeedB = 0.62 + 0.72 * hash01((tick + 1) * 43 + s.morphSeed);
      const heightWave = s.isHero
        ? (0.90 + 0.18 * Math.sin(u * TAU))
        : lerp(hSeedA, hSeedB, easeInOutSine(u)) * (0.58 + 0.64 * Math.sin(u * Math.PI) + 0.22);

      // Smooth organic horizontal position migration so new blossoms emerge in brand-new spots!
      const posShiftA = (hash01(tick * 59 + s.morphSeed) - 0.5) * 2.0 * s.wanderAmp;
      const posShiftB = (hash01((tick + 1) * 59 + s.morphSeed) - 0.5) * 2.0 * s.wanderAmp;
      s.rootX = clamp(s.anchorX + lerp(posShiftA, posShiftB, easeInOutSine(u)), 0.008, 0.992);

      const turn3D = Math.sin(t * s.turn3DFreq + s.turn3DPhase) * 1.15;

      s._morph = {
        tick,
        formA,
        formB,
        formBurst,
        varA,
        varB,
        stemType,
        stemPalIdx,
        u,
        stageA,
        stageB,
        turn3D,
        liveSize: s.isHero ? (0.92 + 0.20 * Math.sin(u * Math.PI)) : (0.64 + 0.68 * Math.sin(u * Math.PI)),
      };

      // Extreme independent wide sweeping posture + energetic stochastic sway!
      const postureSweep = Math.sin(t * s.postureSweepFreq + s.phaseC) * s.postureSweepAmp
                         + Math.cos(t * s.postureSweepFreq * 0.58 + s.phaseB) * s.postureSweepAmp * 0.45;
      const burst = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * s.burstFreq + s.phaseC), 1.8);
      const selfDrift = (Math.sin(t * s.f1 + s.phaseA) * 0.14 + Math.sin(t * s.f2 + s.phaseB) * 0.08) * burst;
      const briefGust = sampleBriefGust(s.rootX, t, storyT) * 0.16;
      let targetBend = postureSweep + (selfDrift + briefGust) * s.flex;

      if (birdState.singing) {
        const dxB = birdState.x - s.tipX;
        const dyB = birdState.y - s.tipY;
        const dB = Math.hypot(dxB, dyB);
        if (dB < 0.24 && dB > 0.01) {
          targetBend += clamp(dxB * 0.55, -0.14, 0.14) * (1 - dB / 0.24);
        }
      }

      if (pointer.active && pointer.y > 0.45) {
        const dxP = s.tipX - pointer.x;
        const dyP = s.tipY - pointer.y;
        const dP = Math.hypot(dxP, dyP);
        if (dP < 0.16) {
          const push = (1 - dP / 0.16) * (dxP >= 0 ? 1 : -1) * 0.42;
          s.bendVel += (push + pointer.vx * 0.09) * 14.0 * dt;
          if (Math.hypot(pointer.vx, pointer.vy) > 0.04 && rnd() < 0.09) {
            spawnSpark(s.tipX, s.tipY, (rnd() - 0.5) * 0.028, -(0.018 + rnd() * 0.022), 'ivory', 4.2 + rnd() * 3.0, 1.0);
          }
        }
      }

      const accB = (targetBend - s.bend) * s.stiff - s.bendVel * s.damp;
      s.bendVel += accB * dt;
      s.bend += s.bendVel * dt;

      const accD = -s.dip * 18.0 - s.dipVel * 3.8;
      s.dipVel += accD * dt;
      s.dip += s.dipVel * dt;

      const ang = clamp(s.baseAngle + s.bend, -0.85, 0.85);
      const effLen = s.len * heightWave * (1.0 - clamp(s.dip, -0.08, 0.18));
      s.tipX = s.rootX + Math.sin(ang) * effLen * aspectRatio * 1.12;
      s.tipY = s.rootY - Math.cos(ang) * effLen + s.dip * 0.26;
      s.tipAngle = ang;
    }

    updateBird(t, dt, storyT);

    for (let g = 0; g < garlands.length; g++) {
      const gar = garlands[g];
      const briefGust = sampleBriefGust(gar.side < 0 ? 0.15 : 0.85, t, storyT);
      const targetS = briefGust * 0.22 + Math.sin(t * (0.72 + g * 0.24) + g * 2.7) * 0.11;
      gar.swingVel += ((targetS - gar.swing) * 7.2 - gar.swingVel * 2.1) * dt;
      gar.swing += gar.swingVel * dt;
    }

    // -----------------------------------------------------------------------
    // PASS 0: VERTICAL STARLIGHT THREADS & SHOOTING STAR WHISPER
    // -----------------------------------------------------------------------
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 0.72;
    for (let i = 0; i < starThreads.length; i++) {
      const st = starThreads[i];
      const shimmer = 0.45 + 0.55 * Math.sin(t * st.speed + st.phase);
      const tx = st.x * W;
      const y0 = st.yTop * H;
      const y1 = (st.yTop + st.len) * H;
      const rgb = st.warm ? '255, 224, 168' : '116, 218, 242';
      ctx.strokeStyle = `rgba(${rgb}, ${st.alpha * shimmer * 0.72 * intensity})`;
      ctx.beginPath();
      ctx.moveTo(tx, y0);
      ctx.lineTo(tx, y1);
      ctx.stroke();
    }
    ctx.restore();

    if (storyT > 38.2 && storyT < 40.4) {
      const su = (storyT - 38.2) / 2.2;
      const sx = lerp(0.18, 0.86, su) * W;
      const sy = lerp(0.08, 0.24, su * su * 0.6 + su * 0.4) * H;
      const fade = Math.sin(su * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,248,228,${0.82 * fade * intensity})`;
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 98, sy - 22);
      ctx.stroke();
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // PASS 1: DEEP VELVET BACKGROUND PLANTS (LAYER 0) + BACK-PLANE EMBERS
    // -----------------------------------------------------------------------
    drawStemRange(0, layer1Start, t, W, H, unit, intensity);
    drawEmbers(true, t, dt, W, H, intensity);

    // -----------------------------------------------------------------------
    // PASS 2: MIDGROUND EXTREME TRANSFORMING PLANTS (LAYER 1)
    // -----------------------------------------------------------------------
    drawStemRange(layer1Start, layer2Start, t, W, H, unit, intensity);

    // -----------------------------------------------------------------------
    // PASS 3: EXTREME TRANSFORMING TWILIGHT GARLANDS (WHIPPING LEAVES + MORPH BLOOMS!)
    // -----------------------------------------------------------------------
    ctx.save();
    for (let g = 0; g < garlands.length; g++) {
      const gar = garlands[g];
      const leftSide = gar.side < 0;
      const ax = (leftSide ? -0.02 : 1.02) * W;
      const ay = 0.012 * H;
      const bx = (leftSide ? 0.32 : 0.68) * W;
      const by = -0.018 * H;
      const midX = (ax + bx) * 0.5 + gar.swing * unit * 0.11;
      const midY = 0.18 * H + Math.abs(gar.swing) * unit * 0.04;

      const gPal = STEM_PALETTES[Math.floor(t * 0.7 + g * 2) % STEM_PALETTES.length];
      ctx.strokeStyle = `rgba(${gPal.main}, ${0.86 * intensity})`;
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(midX, midY, bx, by);
      ctx.stroke();

      for (let i = 0; i < gar.blooms.length; i++) {
        const bl = gar.blooms[i];
        const uG = bl.u;
        const mu = 1 - uG;
        const gx = mu * mu * ax + 2 * mu * uG * midX + uG * uG * bx;
        const gy = mu * mu * ay + 2 * mu * uG * midY + uG * uG * by;
        const pend = Math.sin(t * bl.freq + bl.phase) * 0.42 + gar.swing * 1.25;
        const dropPx = bl.dangle * unit * (0.65 + 0.85 * (0.5 + 0.5 * Math.sin(t * 1.4 + bl.phase)));
        const fx = gx + Math.sin(pend) * dropPx;
        const fy = gy + Math.cos(pend) * dropPx;
        const garAlpha = 0.86 * intensity;

        const gCyc = (t + bl.morphOffset) / bl.morphDur;
        const gTick = Math.floor(gCyc);
        const gU = gCyc - gTick;
        const gTheme = BOUQUET_THEMES[activeBouquetIdx % BOUQUET_THEMES.length];
        const fA = MORPH_WHEEL[pickWheelIndexForBouquet(activeBouquetIdx, gTick, bl.morphSeed, false)];
        let idxB = pickWheelIndexForBouquet(activeBouquetIdx, gTick + 1, bl.morphSeed, false);
        if (MORPH_WHEEL[idxB] === fA) idxB = gTheme.forms[(gTick + 2) % gTheme.forms.length];
        const fB = MORPH_WHEEL[idxB];
        const fBurst = MORPH_WHEEL[gTheme.forms[(gTick + 4) % gTheme.forms.length]];
        const vA = gTheme.vars[(gTick + bl.morphSeed) % gTheme.vars.length];
        const vB = gTheme.vars[(gTick + 1 + bl.morphSeed) % gTheme.vars.length];

        // Intense curling sculpted leaves tuned to the active bouquet world!
        if (leafStamps) {
          const lst = leafStamps[gTheme.leaves[(gTick + i * 3) % gTheme.leaves.length]];
          const lsc = 0.62 * (unit / 900) * (0.65 + 0.55 * Math.sin(gU * Math.PI));
          ctx.save();
          ctx.globalAlpha = garAlpha * 0.88;
          ctx.translate(gx, gy);
          ctx.rotate(pend + Math.PI * 0.5 + bl.flip * (0.45 + 0.45 * Math.sin(t * 2.1 + bl.phase)));
          ctx.scale(lsc, bl.flip * lsc);
          ctx.drawImage(lst.canvas, -lst.ax, -lst.ay);
          ctx.restore();
        }

        ctx.save();
        ctx.translate(fx, fy);
        drawExtremeMorphHead(
          ctx,
          fA,
          fB,
          fBurst,
          vA,
          vB,
          gU,
          clamp(0.1 + 2.9 * easeInOutSine(gU * 1.15), 0, 3),
          clamp(0.1 + 2.7 * smoothstep(0.08, 1.0, gU), 0, 3),
          bl.size * unit * (0.78 + 0.42 * Math.sin(gU * Math.PI)),
          bl.flip,
          pend * 0.9,
          Math.sin(t * 1.1 + bl.phase) * 0.95,
          t * 1.2 + bl.phase,
          garAlpha,
          0
        );
        ctx.restore();
      }
    }
    ctx.restore();

    // -----------------------------------------------------------------------
    // PASS 4: FOREGROUND INDIVIDUAL PLANTS (LAYER 2) + SURGING FOLIAGE CARPET!
    // -----------------------------------------------------------------------
    drawStemRange(layer2Start, stems.length, t, W, H, unit, intensity);
    drawSurgingFoliageCarpet(t, W, H, unit, intensity);

    // -----------------------------------------------------------------------
    // PASS 5: INTENSE SWEEPING DIAGONAL OIL-PAINT AURORA GLAZE PLANES!
    // -----------------------------------------------------------------------
    drawSweepingPainterlyVeils(t, W, H, intensity);

    // -----------------------------------------------------------------------
    // PASS 6: CELESTIAL LUNA MOTHS, DRIFTING PETALS & JEWEL SONGBIRD
    // -----------------------------------------------------------------------
    for (let i = 0; i < moths.length; i++) {
      drawLunaMoth(ctx, moths[i], t, W, H, intensity);
    }

    ctx.save();
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      const briefGust = sampleBriefGust(p.x, t, storyT);
      p.x += (p.vx + briefGust * 0.035) * dt;
      p.y += (p.vy + Math.sin(t * 1.4 + p.phase) * 0.009) * dt;
      p.rot += (p.vrot + briefGust * 1.1) * dt;
      if (p.x > 1.06) p.x = -0.05;
      if (p.x < -0.06) p.x = 1.05;
      if (p.y > 1.05) { p.y = -0.04; p.x = rnd(); }
      const px = p.x * W;
      const py = p.y * H;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(p.rot);
      if (p.kind === 'seed') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(255,244,214,${0.42 * p.alpha * intensity})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(0, -p.size * 1.5);
        for (let k = -2; k <= 2; k++) {
          ctx.moveTo(0, -p.size * 1.5);
          ctx.lineTo(k * p.size * 0.34, -p.size * 2.1);
        }
        ctx.stroke();
        ctx.fillStyle = `rgba(255,235,178,${0.82 * p.alpha * intensity})`;
        ctx.beginPath();
        ctx.arc(0, 0, 1.2, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(${p.col},${0.56 * p.alpha * intensity})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.90, p.size * 0.42, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    if (birdState.visible && birdSprites && birdSprites[birdState.frame]) {
      const bsp = birdSprites[birdState.frame];
      const birdSizePx = clamp(unit * 0.122, 66, 134);
      const bScale = birdSizePx / Math.max(bsp.w, bsp.h);
      const bx = birdState.x * W;
      const by = birdState.y * H;

      if (emberStamps) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.28 * intensity;
        const hr = birdSizePx * 0.65;
        ctx.drawImage(emberStamps.bokehGold, bx - hr, by - hr, hr * 2, hr * 2);
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = clamp(intensity * 1.02, 0, 1);
      ctx.translate(bx, by);
      ctx.scale(birdState.facing, 1);
      ctx.rotate(birdState.rot);
      ctx.scale(bScale, bScale);
      ctx.drawImage(bsp.canvas, -bsp.cx, -bsp.cy);
      ctx.restore();
    }

    if (songRings.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = songRings.length - 1; i >= 0; i--) {
        const sr = songRings[i];
        sr.age += dt;
        if (sr.age >= sr.life) { songRings.splice(i, 1); continue; }
        const u = sr.age / sr.life;
        const rad = (0.014 + u * 0.088) * unit;
        const al = Math.sin(u * Math.PI) * (1 - u * 0.55) * 0.56 * intensity;
        ctx.strokeStyle = `rgba(255, 228, 152, ${al})`;
        ctx.lineWidth = 1.2 * (1 - u * 0.5);
        ctx.beginPath();
        ctx.arc(sr.x * W, sr.y * H, rad, -0.72, 0.72);
        ctx.stroke();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // PASS 7: FOREGROUND ORGANIC GLOWING BOKEH EMBERS + BIRD STARDUST
    // -----------------------------------------------------------------------
    drawEmbers(false, t, dt, W, H, intensity);

    if (sparks.length > 0 && emberStamps) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.age += dt;
        if (sp.age >= sp.life) { sparks.splice(i, 1); continue; }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        const u = sp.age / sp.life;
        const al = (1 - u) * 0.88 * intensity;
        const sx = sp.x * W;
        const sy = sp.y * H;
        const r = sp.r * (1 - u * 0.42);
        const stamp = emberStamps[sp.tone] || emberStamps.ivory;
        ctx.globalAlpha = al;
        ctx.drawImage(stamp, sx - r, sy - r, r * 2, r * 2);
      }
      ctx.restore();
    }
  }

  return {
    loadAssets,
    setPointer,
    render,
  };
}
