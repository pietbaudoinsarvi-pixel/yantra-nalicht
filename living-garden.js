// living-garden.js
// Museum-grade Quantum Spirit x 17th-Century Dutch Master Nocturnal Wildflower Gardens
// for Yantra Nalicht.
// - 6 cohesive, finely painted nocturnal wildflower wildgrowth compositions (never stickers
//   on cartoon stems, never radioactive neon hue-rotate tints).
// - Soulful Quantum Wave-Function rendering: phase-shifted luminous probability echoes of the
//   same flowers breathing simultaneously over standing |psi|^2 interference lightwaves.
// - Quantum Spirit's iconic "Sidera Pluere" falling starlight rain & hundreds of crisp pinprick
//   gold, pearl-white, and moonlit-sapphire petal sparkles flickering in entangled wave packets.
// - Clicking anywhere on the flowers triggers a luminous starlight-wave cross-morph into the
//   next nocturnal wildflower painting.

import {
  GARDEN_ARTWORKS,
  getFullGardenImage,
  loadFullGarden,
  preloadNextFullGarden,
} from './blooms-cache.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = (x) => {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pre-render 4 tiny soft glowing starlight/pollen stamps for zero-GC click & drift motes
let sparkStamps = null;
function ensureSparkStamps() {
  if (sparkStamps || typeof document === 'undefined') return sparkStamps;
  const make = (inner, mid, outer) => {
    const c = document.createElement('canvas');
    c.width = 40;
    c.height = 40;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(20, 20, 0.5, 20, 20, 20);
    g.addColorStop(0.0, inner);
    g.addColorStop(0.32, mid);
    g.addColorStop(0.70, outer);
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 40, 40);
    return c;
  };
  sparkStamps = {
    gold:   make('rgba(255,252,232,1)', 'rgba(255,222,148,0.68)', 'rgba(220,160,72,0.12)'),
    blue:   make('rgba(242,250,255,1)', 'rgba(156,208,255,0.65)', 'rgba(92,148,255,0.12)'),
    rose:   make('rgba(255,244,248,1)', 'rgba(245,186,210,0.62)', 'rgba(196,118,162,0.12)'),
    pearl:  make('rgba(255,255,255,1)', 'rgba(222,234,255,0.62)', 'rgba(150,178,235,0.10)'),
  };
  return sparkStamps;
}

export function createLivingGarden(canvas) {
  const ctx = canvas ? canvas.getContext('2d', { alpha: true }) : null;
  let W = 0, H = 0, dpr = 1;
  let ptrX = 0.5, ptrY = 0.65, ptrActive = false;

  // Active garden artwork + smooth click-driven & slow ambient metamorphosis
  const GARDEN_COUNT = GARDEN_ARTWORKS.length;
  const AUTO_CYCLE_SEC = 28.0;
  let currentIdx = 0;
  let prevIdx = 0;
  let morphT = 1.0;          // 0 -> 1 cross-dissolve progress
  let morphDur = 2.4;
  let lastAutoIdx = 0;
  let manualOffset = 0;
  let clickPulse = 0.0;
  let waveOriginX = 0.5;
  let waveOriginY = 0.78;
  let assetsRequested = false;

  // Deterministic Sidera Pluere falling starlight rain streaks (like Quantum Spirit's originals)
  const rndRain = mulberry32(41911);
  const RAIN_COUNT = 96;
  const rain = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    rain.push({
      x: rndRain(),
      y: rndRain(),
      len: 0.055 + rndRain() * 0.145,
      speed: 0.055 + rndRain() * 0.115,
      slant: -0.025 - rndRain() * 0.045,
      phase: rndRain() * TAU,
      colIdx: i % 3,
      width: 0.50 + rndRain() * 0.55,
      alpha: 0.18 + rndRain() * 0.34,
      headGlow: rndRain() > 0.42,
    });
  }

  // Deterministic pinprick micro-glitter sparkles resting across the wildflower meadow & dark sky
  const rndGlitter = mulberry32(88317);
  const GLITTER_COUNT = 210;
  const glitter = [];
  for (let i = 0; i < GLITTER_COUNT; i++) {
    const x = rndGlitter();
    // Follow the U-shaped floral cradle profile (higher on flanks, lush across bottom 52%)
    const edgeLift = Math.pow(Math.abs(x - 0.5) * 2.0, 1.55) * 0.24;
    const inSky = i < 42;
    const y = inSky
      ? 0.08 + rndGlitter() * (0.58 - edgeLift * 0.4)
      : clamp(0.46 - edgeLift + rndGlitter() * (0.53 + edgeLift), 0.18, 0.99);
    glitter.push({
      x,
      y,
      r: inSky ? (0.65 + rndGlitter() * 1.15) : (0.75 + rndGlitter() * 1.45),
      freq: 1.4 + rndGlitter() * 3.4,
      phase: rndGlitter() * TAU,
      colIdx: Math.floor(rndGlitter() * 5),
      hasCross: rndGlitter() > 0.70,
      entangled: rndGlitter() > 0.64,
      inSky,
    });
  }

  // Gentle drifting dandelion/starlight pollen motes rising slowly from the meadow
  const rndMote = mulberry32(55201);
  const MOTES_COUNT = 28;
  const motes = [];
  const moteTones = ['gold', 'blue', 'pearl', 'rose'];
  for (let i = 0; i < MOTES_COUNT; i++) {
    motes.push({
      x: rndMote(),
      y: 0.38 + rndMote() * 0.60,
      vx: (rndMote() - 0.5) * 0.012,
      vy: -0.008 - rndMote() * 0.016,
      r: 3.5 + rndMote() * 6.5,
      phase: rndMote() * TAU,
      tone: moteTones[i % moteTones.length],
    });
  }

  // Interactive click transformation sparks
  const sparks = [];

  function loadAssets() {
    if (!assetsRequested) {
      assetsRequested = true;
      loadFullGarden(currentIdx, () => {
        preloadNextFullGarden(currentIdx);
      });
    } else {
      loadFullGarden(currentIdx);
      preloadNextFullGarden(currentIdx);
    }
    return Promise.resolve(true);
  }

  function setPointer(nx, ny, dxOrActive = 0, dy = 0, activeFlag = undefined) {
    ptrX = clamp(nx, 0, 1);
    ptrY = clamp(ny, 0, 1);
    ptrActive = typeof activeFlag === 'boolean' ? activeFlag : !!dxOrActive;
  }

  function transformBouquet(nx = 0.5, ny = 0.78, opts = {}) {
    const force = !!(opts && opts.force);
    // Allow clicking anywhere on the flowers (bottom 72% or left/right flanks) or forced via API
    const edgeLift = Math.pow(Math.abs(clamp(nx, 0, 1) - 0.5) * 2, 1.4) * 0.25;
    const hitFlora = force || ny >= (0.34 - edgeLift);
    if (!hitFlora) {
      return { changed: false, index: currentIdx, total: GARDEN_COUNT, name: GARDEN_ARTWORKS[currentIdx].name };
    }
    prevIdx = currentIdx;
    manualOffset = (manualOffset + 1) % GARDEN_COUNT;
    currentIdx = (currentIdx + 1) % GARDEN_COUNT;
    morphT = 0.0;
    morphDur = 2.2;
    clickPulse = 1.0;
    waveOriginX = clamp(nx, 0.08, 0.92);
    waveOriginY = clamp(ny, 0.28, 0.94);

    // Ensure the new garden and the one after it are loaded
    loadFullGarden(currentIdx, () => preloadNextFullGarden(currentIdx));

    // Burst delicate starlight & pollen sparks at the click point
    const tones = ['gold', 'blue', 'pearl', 'rose'];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU + (Math.random() - 0.5) * 0.25;
      const spd = 0.045 + Math.random() * 0.14;
      sparks.push({
        x: waveOriginX + (Math.random() - 0.5) * 0.05,
        y: waveOriginY + (Math.random() - 0.5) * 0.04,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 0.05,
        r: 4 + Math.random() * 8,
        age: 0,
        life: 0.9 + Math.random() * 1.1,
        tone: tones[i % tones.length],
      });
    }
    if (sparks.length > 96) sparks.splice(0, sparks.length - 96);
    return {
      changed: true,
      index: currentIdx,
      total: GARDEN_COUNT,
      name: GARDEN_ARTWORKS[currentIdx].name,
    };
  }

  function getActiveBouquetName() {
    return GARDEN_ARTWORKS[currentIdx].name;
  }

  function ensureSize(w, h) {
    if (!canvas) return;
    const ndpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pw = Math.max(1, Math.round(w * ndpr));
    const ph = Math.max(1, Math.round(h * ndpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    W = w;
    H = h;
    dpr = ndpr;
  }

  // Draws ONE cohesive Quantum Spirit nocturnal wildflower painting with subtle, soulful
  // quantum wave-function superposition echoes (all living states breathing softly together,
  // preserving 100% authentic oil-painting jewel tones — ZERO neon distortion!).
  function drawGardenPainting(img, def, alpha, t, phaseSeed, spreadBoost) {
    if (!img || alpha <= 0.004) return;
    const iw = img.naturalWidth || img.width || 1280;
    const ih = img.naturalHeight || img.height || 720;
    const imgAsp = iw / Math.max(ih, 1);

    // Fit cleanly along the full bottom & flanking edges, adapting smoothly to ultrawide & portrait
    const drawW = Math.max(W * 1.03, H * 0.96 * imgAsp);
    const drawH = drawW / imgAsp;
    const baseX = (W - drawW) * 0.5;
    // Anchor gently to the bottom edge so the lush meadow blooms up from below & flanks the central Yantra
    const baseY = H - drawH * 0.965;

    const breathe = Math.sin(t * 0.55 + phaseSeed);
    const swayX = Math.sin(t * 0.42 + phaseSeed * 1.3) * W * 0.0045
      + (ptrActive ? (ptrX - 0.5) * -W * 0.012 : 0);
    const swayY = Math.cos(t * 0.36 + phaseSeed) * H * 0.003;

    // 1. Primary museum-grade Dutch Master nocturnal wildflower painting (crisp, natural, rich!)
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = clamp(alpha, 0, 1);
    const sc0 = 1.0 + breathe * 0.006;
    const cx = baseX + drawW * 0.5 + swayX;
    const cy = baseY + drawH * 0.72 + swayY;
    ctx.translate(cx, cy);
    ctx.scale(sc0, sc0);
    ctx.drawImage(img, -drawW * 0.5, -drawH * 0.72, drawW, drawH);
    ctx.restore();

    // 2. Two whisper-soft Quantum Wave-Function superposition echoes of the SAME blossoms
    //    (subtle luminous breathing eigenstates radiating the flowers' soul — never garish neon!)
    const echoSpread = (1.0 + spreadBoost * 1.65) * (0.75 + 0.25 * Math.sin(t * 1.05 + phaseSeed));
    const echoes = [
      {
        dx: Math.sin(t * 0.72 + phaseSeed) * 5.5 * echoSpread,
        dy: -2.5 * echoSpread + Math.cos(t * 0.64 + phaseSeed) * 2.8 * echoSpread,
        sc: 1.012 + 0.008 * Math.sin(t * 0.85 + phaseSeed) + spreadBoost * 0.014,
        rot: 0.0035 * Math.sin(t * 0.52 + phaseSeed),
        a: clamp(alpha * (0.20 + spreadBoost * 0.16), 0, 0.42),
      },
      {
        dx: -Math.sin(t * 0.66 + phaseSeed + 1.9) * 4.8 * echoSpread,
        dy: -1.8 * echoSpread - Math.cos(t * 0.58 + phaseSeed) * 2.2 * echoSpread,
        sc: 0.990 - 0.006 * Math.sin(t * 0.78 + phaseSeed) - spreadBoost * 0.010,
        rot: -0.0030 * Math.sin(t * 0.48 + phaseSeed + 1.1),
        a: clamp(alpha * (0.15 + spreadBoost * 0.14), 0, 0.34),
      },
    ];

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let e = 0; e < echoes.length; e++) {
      const ec = echoes[e];
      if (ec.a <= 0.01) continue;
      ctx.save();
      ctx.globalAlpha = ec.a;
      ctx.translate(cx + ec.dx, cy + ec.dy);
      ctx.rotate(ec.rot);
      ctx.scale(ec.sc, ec.sc);
      ctx.drawImage(img, -drawW * 0.5, -drawH * 0.72, drawW, drawH);
      ctx.restore();
    }
    ctx.restore();
  }

  function render(tOrOpts, dtArg = 0.016, intensityArg = 0, wArg = 0, hArg = 0, parallaxX = 0, parallaxY = 0, music = null, sandhi = null) {
    if (!ctx || !canvas) return;
    let t, dt, intensity, w, h;
    if (typeof tOrOpts === 'object' && tOrOpts !== null) {
      ({ t = 0, dt = 0.016, intensity = 0, w = 0, h = 0, music = null, sandhi = null } = tOrOpts);
    } else {
      t = tOrOpts || 0;
      dt = dtArg || 0;
      intensity = intensityArg || 0;
      w = wArg || window.innerWidth || 1280;
      h = hArg || window.innerHeight || 720;
    }
    if (intensity <= 0.005) {
      if (canvas.style.opacity !== '0') {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        canvas.style.opacity = '0';
      }
      return;
    }

    ensureSize(w, h);
    if (!assetsRequested) loadAssets();
    ensureSparkStamps();
    if (parallaxX || parallaxY) {
      ptrX = clamp(0.5 + parallaxX * 0.22, 0, 1);
      ptrY = clamp(0.65 + parallaxY * 0.18, 0, 1);
    }

    // Gentle automatic seasonal progression across the 6 Quantum Spirit paintings
    const autoIdx = Math.floor(t / AUTO_CYCLE_SEC) % GARDEN_COUNT;
    if (autoIdx !== lastAutoIdx) {
      lastAutoIdx = autoIdx;
      const targetIdx = (autoIdx + manualOffset) % GARDEN_COUNT;
      if (targetIdx !== currentIdx) {
        prevIdx = currentIdx;
        currentIdx = targetIdx;
        morphT = 0.0;
        morphDur = 3.2;
        loadFullGarden(currentIdx, () => preloadNextFullGarden(currentIdx));
      }
    }

    if (morphT < 1.0) {
      morphT = Math.min(1.0, morphT + dt / Math.max(0.5, morphDur));
    }
    if (clickPulse > 0.001) {
      clickPulse = Math.max(0, clickPulse - dt * 0.85);
    }

    canvas.style.opacity = String(clamp(intensity, 0, 1));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const activeDef = GARDEN_ARTWORKS[currentIdx];
    const prevDef = GARDEN_ARTWORKS[prevIdx];
    const blend = easeInOutCubic(morphT);
    const morphEnergy = Math.sin(blend * Math.PI);
    const mActive = !!(music && music.active);
    const mKick = mActive ? (music.kickPulse || 0) : 0;
    const mDrop = mActive ? (music.dropPulse || 0) : 0;
    const mAir = mActive ? (music.air || 0) : 0;
    const mBass = mActive ? (music.bass || 0) : 0;
    // Couple the Quantum Spirit garden deeply to Vak (Para stillness -> Vaikhari radiance) & Prana breath!
    const vakVal = sandhi && Number.isFinite(sandhi.vak) ? clamp(sandhi.vak, 0, 1) : 0.78;
    const pranaVal = sandhi && Number.isFinite(sandhi.prana) ? clamp(sandhi.prana, 0, 1) : 0.5;
    const vakFloralScale = lerp(0.32, 1.0, clamp((vakVal - 0.08) / 0.65, 0, 1));
    const effIntensity = clamp(intensity * vakFloralScale, 0, 1);
    const spreadBoost = clamp(morphEnergy * 0.75 + clickPulse * 0.9 + mKick * 0.55 + mDrop * 0.85 + pranaVal * 0.18 * vakVal, 0, 1.5);
    canvas.style.opacity = String(effIntensity);

    // -----------------------------------------------------------------------
    // 1. STANDING QUANTUM WAVE-FUNCTION |psi(x,t)|^2 LIGHTWAVES BENEATH MEADOW
    // -----------------------------------------------------------------------
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      const yBase = H * (0.76 + k * 0.055);
      const a = (0.075 + 0.045 * Math.sin(t * 0.9 + k * 1.4) + clickPulse * 0.08 + mBass * 0.12 + mDrop * 0.14) * intensity;
      ctx.strokeStyle = `rgba(${k % 2 === 0 ? activeDef.waveRgb : activeDef.waveRgb2}, ${a.toFixed(3)})`;
      ctx.lineWidth = k === 0 ? (1.15 + mKick * 0.8) : (0.8 + mKick * 0.4);
      ctx.beginPath();
      const steps = 48;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const x = u * W;
        const env = Math.sin(u * Math.PI);
        const psi = Math.sin(u * TAU * (2.5 + k * 0.9) - t * (0.9 + k * 0.25 + mBass * 0.4))
          * Math.cos(u * TAU * (1.2 + k * 0.4) + t * 0.55);
        const y = yBase + psi * (14 + k * 4 + clickPulse * 14 + mBass * 16 + mKick * 12) * env
          - Math.pow(Math.abs(u - 0.5) * 2, 1.6) * H * 0.09;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Expanding luminous wave-function ripple on click-to-transform
    if (clickPulse > 0.02) {
      const p = 1.0 - clickPulse;
      const rad = Math.hypot(W, H) * (0.04 + p * 0.55);
      const al = Math.sin(p * Math.PI) * 0.28 * intensity;
      ctx.strokeStyle = `rgba(${activeDef.waveRgb2}, ${al.toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(waveOriginX * W, waveOriginY * H, rad, rad * 0.58, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();

    // -----------------------------------------------------------------------
    // 2. SIDERA PLUERE: FALLING STARLIGHT RAIN (BACK LAYER BEHIND PETALS)
    // -----------------------------------------------------------------------
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < RAIN_COUNT; i++) {
      const r = rain[i];
      const ry = ((r.y + t * r.speed) % 1.18) - 0.12;
      const rx = ((r.x + ry * r.slant) % 1 + 1) % 1;
      const shimmer = 0.45 + 0.55 * Math.sin(t * 2.4 + r.phase);
      const envY = Math.sin(clamp(ry, 0, 1) * Math.PI);
      const a = r.alpha * shimmer * envY * intensity * (1.0 + morphEnergy * 0.35);
      if (a <= 0.014) continue;

      const x0 = rx * W;
      const y0 = ry * H;
      const lenPx = r.len * H;
      const x1 = x0 + lenPx * r.slant;
      const y1 = y0 + lenPx;
      const rgb = activeDef.rainRgb[r.colIdx];

      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0.0, `rgba(${rgb}, 0)`);
      grad.addColorStop(0.65, `rgba(${rgb}, ${(a * 0.55).toFixed(3)})`);
      grad.addColorStop(1.0, `rgba(${rgb}, ${a.toFixed(3)})`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = r.width;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      if (r.headGlow) {
        ctx.fillStyle = `rgba(255, 250, 236, ${(a * 0.95).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x1, y1, r.width * 1.15, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();

    // -----------------------------------------------------------------------
    // 3. COHESIVE QUANTUM SPIRIT NOCTURNAL WILDFLOWER PAINTING(S)
    // -----------------------------------------------------------------------
    const imgCurr = getFullGardenImage(currentIdx);
    const imgPrev = getFullGardenImage(prevIdx);

    if (imgPrev && prevIdx !== currentIdx && blend < 0.995) {
      drawGardenPainting(imgPrev, prevDef, intensity * (1.0 - blend), t, prevIdx * 1.7, spreadBoost);
    }
    if (imgCurr) {
      const aCurr = prevIdx === currentIdx ? intensity : intensity * blend;
      drawGardenPainting(imgCurr, activeDef, aCurr, t, currentIdx * 1.7, spreadBoost);
    } else if (imgPrev) {
      // Hold previous painting seamlessly until the new one finishes decoding (zero blink!)
      drawGardenPainting(imgPrev, prevDef, intensity, t, prevIdx * 1.7, spreadBoost);
    }

    // -----------------------------------------------------------------------
    // 4. HUNDREDS OF PINPRICK MICRO-GLITTER SPARKLES & QUANTUM FLICKERS
    // -----------------------------------------------------------------------
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < GLITTER_COUNT; i++) {
      const g = glitter[i];
      // Phased quantum wave packet sweeps across the garden triggering shimmering clusters
      const wavePacket = 0.5 + 0.5 * Math.sin(g.x * 7.2 - t * 1.35 + g.y * 2.8);
      const twinkle = Math.pow(0.5 + 0.5 * Math.sin(t * g.freq + g.phase), 3.4);
      const boost = clickPulse * 0.65 + morphEnergy * 0.35 + mAir * 0.55 + mKick * 0.28 + mDrop * 0.45;
      const al = clamp((twinkle * (0.42 + 0.58 * wavePacket) + boost * 0.32) * intensity, 0, 0.96);
      if (al <= 0.08) continue;

      const sx = g.x * W + Math.sin(t * 0.6 + g.phase) * 2.2;
      const sy = g.y * H + Math.cos(t * 0.5 + g.phase) * 1.6;
      const col = activeDef.sparkPalette[g.colIdx % activeDef.sparkPalette.length];

      ctx.globalAlpha = al;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(sx, sy, g.r * (0.7 + 0.45 * twinkle), 0, TAU);
      ctx.fill();

      // Delicate 4-point starlight cross-glint on the brightest dewdrop sparkles
      if (g.hasCross && twinkle > 0.56) {
        const cr = (2.2 + g.r * 2.8) * twinkle;
        ctx.strokeStyle = col;
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(sx - cr, sy); ctx.lineTo(sx + cr, sy);
        ctx.moveTo(sx, sy - cr * 1.2); ctx.lineTo(sx, sy + cr * 1.2);
        ctx.stroke();
      }

      // Whisper-soft entangled quantum twin sparkle offset by a few pixels
      if (g.entangled && twinkle > 0.62) {
        const sep = 3.5 + 2.5 * Math.sin(t * 2.2 + g.phase);
        ctx.globalAlpha = al * 0.45;
        ctx.fillStyle = activeDef.sparkPalette[(g.colIdx + 1) % activeDef.sparkPalette.length];
        ctx.beginPath();
        ctx.arc(sx + sep, sy - sep * 0.4, g.r * 0.72, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();

    // -----------------------------------------------------------------------
    // 5. FLOATING LUMINOUS STARLIGHT POLLEN MOTES & CLICK SPARKS
    // -----------------------------------------------------------------------
    if (sparkStamps) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < MOTES_COUNT; i++) {
        const m = motes[i];
        m.x = (m.x + (m.vx + Math.sin(t * 0.7 + m.phase) * 0.008) * dt + 1) % 1;
        m.y += m.vy * dt;
        if (m.y < 0.14) {
          m.y = 0.96;
          m.x = (m.x + 0.37) % 1;
        }
        const env = Math.sin(clamp((m.y - 0.14) / 0.82, 0, 1) * Math.PI);
        const a = env * (0.28 + 0.24 * Math.sin(t * 2.1 + m.phase)) * intensity;
        if (a <= 0.02) continue;
        const stamp = sparkStamps[m.tone] || sparkStamps.gold;
        ctx.globalAlpha = a;
        ctx.drawImage(stamp, m.x * W - m.r, m.y * H - m.r, m.r * 2, m.r * 2);
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.age += dt;
        if (sp.age >= sp.life) { sparks.splice(i, 1); continue; }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 0.025 * dt;
        const u = sp.age / sp.life;
        const al = (1 - u) * 0.85 * intensity;
        const r = sp.r * (1 - u * 0.3);
        const stamp = sparkStamps[sp.tone] || sparkStamps.gold;
        ctx.globalAlpha = al;
        ctx.drawImage(stamp, sp.x * W - r, sp.y * H - r, r * 2, r * 2);
      }
      ctx.restore();
    }
  }

  return {
    loadAssets,
    setPointer,
    transformBouquet,
    getActiveBouquetName,
    render,
  };
}
