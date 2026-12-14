// Intricate, sacred-mathematical 3D volumetric geometry for Dhyanalinga and Linga Bhairavi.
//
// Grounded in their authentic spiritual, energetic, and architectural geometry:
// 1. DHYANALINGA ("Meditation Form", consecrated by Sadhguru, Isha Yoga Center, 1999):
//    - Embodying ALL SEVEN CHAKRAS locked at peak intensity in balanced stillness:
//      Muladhara (4 petals + earth square), Swadhisthana (6 petals + crescent),
//      Manipuraka (10 petals + solar trikona), Anahata (12 petals + balanced Shatkona),
//      Vishuddhi (16 petals + ether circle-in-triangle), Ajna (2 luminous wings + bindu),
//      Sahasrara (24-fold / 1000-ray lotus crown).
//    - Central solidified-mercury Lingadhanda spine wrapped by spiraling Ida & Pingala nadis.
//    - 13 ft 9 in prolate black-granite ellipsoid sculpted with helical geodesic latticework
//      and 7 double-beveled concentric copper stabilizer rings.
//    - 7-coiled Kundalini Avudaiyar pedestal (Sarpa Sutra) with diamond serpent ribwork
//      and an ornate 7-hooded Shesha/Kundalini cobra crest.
//    - Jalaseema mirror water sanctum + 76-ft pillarless compression terracotta brick dome
//      with 28 triangular daylight vents and the 9-ft open apex breath oculus.
//
// 2. LINGA BHAIRAVI (Consecrated Divine Feminine, Isha Foundation, 2010):
//    - Specifically embodies THREE AND A HALF (3.5) CHAKRAS:
//      Muladhara (4-petal earth square), Swadhisthana (6-petal surging water crescent),
//      Manipuraka (10-petal fierce blazing downward fire trikona), and HALF OF ANAHATA
//      (specifically the single downward-pointing pure feminine Shakti heart triangle +
//      6 radiant half-lotus petals, embodying exuberant, fierce, nurturing creative energy).
//    - Flame-tipped obsidian Devi ellipsoid with helical rasamani core, sculpted Trinetrini
//      (piercing golden almond eyes, lashes, sweeping brows, vertical diamond-flame Third Eye
//      transcending chakra sequence, crimson kumkum bindu, golden Nath nose-ring + pearl chain).
//    - Deep nested 9-triangle Bhairavi / Shri Yantra with double 16-petal crimson lotus,
//      four-gated Bhupura temple frame, ornate serrated Prabhavali flame torana arch,
//      Trishula + crescent moon crest (Trishoola Dharini), braided floral garland, and
//      a radiant constellation of 24 brass ghee lamps (deepams).

const TAU = Math.PI * 2;
const PI = Math.PI;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export function maakLingaBuf(maxSegs = 11000, maxCirs = 1800) {
  return {
    segBuf: new Float32Array(maxSegs * 5),
    segDepth: new Float32Array(maxSegs * 2),
    cirBuf: new Float32Array(maxCirs * 4),
    cirDepth: new Float32Array(maxCirs),
    segCount: 0,
    cirCount: 0,
    maxSegs,
    maxCirs,
    hasDepth: true,
  };
}

export function clearLingaBuf(buf) {
  if (!buf) return;
  buf.segCount = 0;
  buf.cirCount = 0;
}

// Reusable 3D projector matching wasm-bridge camera conventions (Y-up upright forms).
function makeProjector(cam, opts = {}) {
  const yaw = (cam?.yaw || 0) + (opts.extraYaw || 0);
  const pitch = (cam?.pitch || 0) + (opts.extraPitch || 0);
  const roll = cam?.roll || 0;
  const zoom = cam?.zoom || 1;
  const persp = cam?.persp ?? 0.55;
  const relief = cam?.relief ?? 1.0;
  const scale = (opts.scale ?? 1.0) * zoom;
  const torsion = opts.torsionRad || 0;
  const hyper = opts.hyperAngle || 0;
  const curv = opts.curvature || 0;

  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const ch = Math.cos(hyper), sh = Math.sin(hyper);
  const camDist = 3.2 - persp * 1.15;

  const out = { x: 0, y: 0, z: 0, s: 1 };

  function project(px, py, pz) {
    let x = px;
    let y = py;
    let z = pz * (0.45 + 0.55 * relief);

    if (Math.abs(curv) > 0.002) {
      const r2 = x * x + z * z;
      const warp = 1 + curv * 0.16 * r2;
      x *= warp;
      z *= warp;
    }
    if (Math.abs(torsion) > 0.002) {
      const a = torsion * y * 0.55;
      const ca = Math.cos(a), sa = Math.sin(a);
      const tx = x * ca - z * sa;
      const tz = x * sa + z * ca;
      x = tx;
      z = tz;
    }
    if (Math.abs(hyper) > 0.002) {
      const w = Math.sin(y * 2.2) * 0.18;
      const nx = x * ch - w * sh;
      const nz = z + (x * sh + w * ch) * 0.25;
      x = nx;
      z = nz;
    }

    const x1 = x * cy + z * sy;
    const z1 = -x * sy + z * cy;
    const y2 = y * cp - z1 * sp;
    const z2 = y * sp + z1 * cp;
    const x3 = x1 * cr - y2 * sr;
    const y3 = x1 * sr + y2 * cr;

    const denom = Math.max(0.55, camDist - z2 * (0.45 + persp * 0.55));
    const pScale = (camDist / denom) * scale;

    out.x = x3 * pScale;
    out.y = y3 * pScale;
    out.z = clamp(z2 * 0.5 + 0.5, -1.5, 2.0);
    out.s = pScale;
    return out;
  }

  return project;
}

function pushSeg3D(buf, project, x1, y1, z1, x2, y2, z2, w) {
  if (!buf || buf.segCount >= buf.maxSegs || w <= 0.004) return;
  const p1 = project(x1, y1, z1);
  const ax = p1.x, ay = p1.y, az = p1.z;
  const p2 = project(x2, y2, z2);
  const bx = p2.x, by = p2.y, bz = p2.z;
  if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(bx) || !Number.isFinite(by)) return;
  const i = buf.segCount;
  const o = i * 5;
  buf.segBuf[o] = ax;
  buf.segBuf[o + 1] = ay;
  buf.segBuf[o + 2] = bx;
  buf.segBuf[o + 3] = by;
  buf.segBuf[o + 4] = w;
  const d = i * 2;
  buf.segDepth[d] = az;
  buf.segDepth[d + 1] = bz;
  buf.segCount = i + 1;
}

function pushCir3D(buf, project, cx, cy, cz, r, w) {
  if (!buf || buf.cirCount >= buf.maxCirs || r <= 0.0008 || w <= 0.004) return;
  const p = project(cx, cy, cz);
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
  const i = buf.cirCount;
  const o = i * 4;
  buf.cirBuf[o] = p.x;
  buf.cirBuf[o + 1] = p.y;
  buf.cirBuf[o + 2] = r * p.s;
  buf.cirBuf[o + 3] = w;
  buf.cirDepth[i] = p.z;
  buf.cirCount = i + 1;
}

function pushRingXZ(buf, project, y, rx, rz, segs, w, phase = 0, wobbleAmp = 0, wobbleFreq = 7) {
  let px = 0, pz = 0;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * TAU + phase;
    const radMul = wobbleAmp ? (1 + wobbleAmp * Math.sin(a * wobbleFreq)) : 1;
    const x = Math.cos(a) * rx * radMul;
    const z = Math.sin(a) * rz * radMul;
    if (i > 0) pushSeg3D(buf, project, px, y, pz, x, y, z, w);
    px = x;
    pz = z;
  }
}

// Sculpted 3D Lotus Petal Ring in horizontal XZ plane (curving gracefully upward or outward!)
function pushLotusRingXZ(buf, project, y, rIn, rOut, petals, w, phase = 0, liftY = 0.025, subDivs = 4) {
  for (let p = 0; p < petals; p++) {
    const a0 = (p / petals) * TAU + phase;
    const aMid = ((p + 0.5) / petals) * TAU + phase;
    const a1 = ((p + 1) / petals) * TAU + phase;
    // Left half of petal curve (base -> tip)
    let lx = Math.cos(a0) * rIn, ly = y, lz = Math.sin(a0) * rIn;
    for (let s = 1; s <= subDivs; s++) {
      const f = s / subDivs;
      const ang = a0 + (aMid - a0) * Math.pow(f, 0.85);
      const rad = rIn + (rOut - rIn) * Math.sin(f * PI * 0.5);
      const py = y + liftY * Math.pow(f, 1.35);
      const nx = Math.cos(ang) * rad, nz = Math.sin(ang) * rad;
      pushSeg3D(buf, project, lx, ly, lz, nx, py, nz, w);
      lx = nx; ly = py; lz = nz;
    }
    // Right half of petal curve (base -> tip)
    let rx = Math.cos(a1) * rIn, ry = y, rz = Math.sin(a1) * rIn;
    for (let s = 1; s <= subDivs; s++) {
      const f = s / subDivs;
      const ang = a1 + (aMid - a1) * Math.pow(f, 0.85);
      const rad = rIn + (rOut - rIn) * Math.sin(f * PI * 0.5);
      const py = y + liftY * Math.pow(f, 1.35);
      const nx = Math.cos(ang) * rad, nz = Math.sin(ang) * rad;
      pushSeg3D(buf, project, rx, ry, rz, nx, py, nz, w);
      rx = nx; ry = py; rz = nz;
    }
    // Central luminous petal vein
    pushSeg3D(buf, project,
      Math.cos(aMid) * rIn, y, Math.sin(aMid) * rIn,
      Math.cos(aMid) * rOut * 0.96, y + liftY * 0.92, Math.sin(aMid) * rOut * 0.96,
      w * 0.55);
  }
}

// Sculpted 3D Lotus Petal Ring in vertical XY sanctum plane (facing viewer at depth z!)
function pushLotusRingXY(buf, project, cy, z, rIn, rOut, petals, w, phase = 0, zCup = 0.025, arcStart = 0, arcSpan = TAU) {
  for (let p = 0; p < petals; p++) {
    const a0 = arcStart + (p / petals) * arcSpan + phase;
    const aMid = arcStart + ((p + 0.5) / petals) * arcSpan + phase;
    const a1 = arcStart + ((p + 1) / petals) * arcSpan + phase;
    const steps = 4;
    for (const side of [a0, a1]) {
      let px = Math.cos(side) * rIn;
      let py = cy + Math.sin(side) * rIn;
      let pz = z;
      for (let s = 1; s <= steps; s++) {
        const f = s / steps;
        const ang = side + (aMid - side) * Math.pow(f, 0.82);
        const rad = rIn + (rOut - rIn) * Math.sin(f * PI * 0.5);
        const nx = Math.cos(ang) * rad;
        const ny = cy + Math.sin(ang) * rad;
        const nz = z + zCup * Math.sin(f * PI);
        pushSeg3D(buf, project, px, py, pz, nx, ny, nz, w);
        px = nx; py = ny; pz = nz;
      }
    }
    // Delicate inner petal rib
    pushSeg3D(buf, project,
      Math.cos(aMid) * (rIn + (rOut - rIn) * 0.12), cy + Math.sin(aMid) * (rIn + (rOut - rIn) * 0.12), z,
      Math.cos(aMid) * (rOut * 0.94), cy + Math.sin(aMid) * (rOut * 0.94), z + zCup * 0.45,
      w * 0.48);
  }
}

function pushPolyXZ(buf, project, y, r, sides, w, phase = 0) {
  let px = 0, pz = 0;
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * TAU + phase;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (i > 0) pushSeg3D(buf, project, px, y, pz, x, y, z, w);
    px = x; pz = z;
  }
}

function pushPolyXY(buf, project, cy, z, r, sides, w, phase = 0) {
  let px = 0, py = 0;
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * TAU + phase;
    const x = Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i > 0) pushSeg3D(buf, project, px, py, z, x, y, z, w);
    px = x; py = y;
  }
}

// =========================================================================
// 1. DHYANALINGA · All 7 Chakras, Solidified Mercury Lingadhanda,
//    Ida & Pingala Helices, Helical Granite Ellipsoid, 7 Copper Rings,
//    7-Hooded Kundalini Avudaiyar, Jalaseema Mirror & 76-ft Brick Dome
// =========================================================================
export function bouwDhyanalinga3D(t, bufA, bufB, cam, opts = {}) {
  const amt = clamp(opts.pronunciation ?? 1.0, 0, 1);
  if (amt <= 0.01) return;
  const weight = (opts.weight ?? 1.0) * (0.34 + 0.66 * Math.pow(amt, 0.72));
  const activeChakra = Math.max(1, Math.min(7, Math.round(opts.stutiChakra || 4)));
  const project = makeProjector(cam, opts);

  const breath = 1 + 0.007 * Math.sin(t * 0.46);
  const yBase = -0.24;
  const yTop = 0.62;
  const shaftR = (u) => {
    if (u >= 0.70) {
      const k = (u - 0.70) / 0.30;
      return 0.178 * Math.sqrt(Math.max(0.0001, 1 - k * k)) * breath;
    }
    return (0.194 - 0.016 * u + 0.008 * Math.sin(u * PI)) * breath;
  };

  // --- A1. Sculpted Prolate Granite Ellipsoid: Meridians + Counter-Helical Sacred Lattice ---
  const meridians = amt > 0.50 ? 18 : 10;
  const vSteps = 20;
  const merW = weight * (0.32 + 0.28 * amt);
  for (let m = 0; m < meridians; m++) {
    const theta = (m / meridians) * TAU + t * 0.018;
    const ct = Math.cos(theta), st = Math.sin(theta);
    let px = 0, py = 0, pz = 0;
    for (let s = 0; s <= vSteps; s++) {
      const u = s / vSteps;
      const y = yBase + u * (yTop - yBase);
      const r = shaftR(u);
      const x = ct * r, z = st * r;
      if (s > 0) {
        const crownBoost = u > 0.70 ? 1.25 : 1.0;
        pushSeg3D(bufA, project, px, py, pz, x, y, z, merW * crownBoost);
      }
      px = x; py = y; pz = z;
    }
  }

  // Interwoven counter-rotating geodesic energy helices hugging the black granite skin
  const helixArms = amt > 0.45 ? 10 : 6;
  const hSteps = 28;
  const hW = weight * (0.28 + 0.26 * amt);
  for (let dir = -1; dir <= 1; dir += 2) {
    for (let a = 0; a < helixArms; a++) {
      const baseAng = (a / helixArms) * TAU + t * 0.024 * dir;
      let px = 0, py = 0, pz = 0;
      for (let s = 0; s <= hSteps; s++) {
        const u = s / hSteps;
        const y = yBase + u * (yTop - yBase);
        const r = shaftR(u) * 1.012;
        const ang = baseAng + dir * u * PI * 1.35;
        const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
        if (s > 0) pushSeg3D(bufA, project, px, py, pz, x, y, z, hW * (0.7 + 0.4 * Math.sin(u * PI)));
        px = x; py = y; pz = z;
      }
    }
  }

  // --- A2. Central Solidified Mercury Lingadhanda + Spiraling Ida & Pingala Nadis ---
  // Central Sushumna mercury column with glowing chakra nodes
  pushSeg3D(bufA, project, 0, yBase - 0.24, 0, 0, yTop + 0.04, 0, weight * 0.62 * amt);
  for (let dir = -1; dir <= 1; dir += 2) {
    const nadiSteps = 44;
    let px = 0, py = 0, pz = 0;
    for (let s = 0; s <= nadiSteps; s++) {
      const u = s / nadiSteps;
      const y = yBase + u * (yTop - yBase);
      // Crosses cleanly at all 7 chakra centers (6 half-wavelengths from Muladhara to Sahasrara!)
      const env = Math.sin(u * 6.0 * PI) * (1.0 - 0.32 * u);
      const ang = u * 3.0 * TAU + (dir > 0 ? 0 : PI) + t * 0.14;
      const rad = 0.058 * Math.abs(env) + 0.012;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      if (s > 0) pushSeg3D(bufA, project, px, py, pz, x, y, z, weight * 0.56 * amt);
      px = x; py = y; pz = z;
    }
  }

  // --- A3. ALL SEVEN ENERGIZED CHAKRAS + 7 DOUBLE-BEVELED COPPER STABILIZER RINGS ---
  // Each chakra has its authentic petal count & sacred geometric yantra suspended in 3D!
  const CHAKRA_SPECS = [
    { name: 'Muladhara',    u: 0.05, petals: 4,  rMul: 1.48, kind: 'square'   },
    { name: 'Swadhisthana', u: 0.16, petals: 6,  rMul: 1.44, kind: 'crescent' },
    { name: 'Manipuraka',   u: 0.28, petals: 10, rMul: 1.42, kind: 'triDown'  },
    { name: 'Anahata',      u: 0.42, petals: 12, rMul: 1.48, kind: 'shatkona' },
    { name: 'Vishuddhi',    u: 0.55, petals: 16, rMul: 1.38, kind: 'ether'    },
    { name: 'Ajna',         u: 0.68, petals: 2,  rMul: 1.50, kind: 'wings'    },
    { name: 'Sahasrara',    u: 0.99, petals: 24, rMul: 1.65, kind: 'crown'    },
  ];

  for (let c = 0; c < 7; c++) {
    const spec = CHAKRA_SPECS[c];
    const u = spec.u;
    const y = yBase + u * (yTop - yBase);
    const rShaft = Math.max(0.065, shaftR(Math.min(u, 0.78)));
    const isStuti = (c + 1) === activeChakra;
    const pulse = isStuti ? (1.32 + 0.24 * Math.sin(t * 2.2)) : (0.94 + 0.08 * Math.sin(t * 0.9 - c * 0.7));
    const spin = t * (0.045 + c * 0.008) * (c % 2 ? 1 : -1);

    // Gleaming triple-beveled copper band embracing the granite shaft (7 copper rings)
    if (c < 7) {
      const uRing = 0.06 + (c / 6) * 0.63;
      const yRing = yBase + uRing * (yTop - yBase);
      const rRing = shaftR(uRing) * 1.045;
      const ringW = weight * (0.64 + 0.34 * amt) * pulse;
      pushRingXZ(bufA, project, yRing, rRing, rRing, 36, ringW, spin);
      pushRingXZ(bufA, project, yRing + 0.011, rRing * 1.018, rRing * 1.018, 28, ringW * 0.54, -spin);
      pushRingXZ(bufA, project, yRing - 0.011, rRing * 1.018, rRing * 1.018, 28, ringW * 0.48, spin);
    }

    // Glowing Sushumna chakra bindu core node
    pushCir3D(bufA, project, 0, y, 0, isStuti ? 0.022 : 0.014, weight * 0.95 * pulse);

    // Intricate 3D Chakra Lotus Mandala & Yantra radiating around the shaft (into bufB for copper/gold dual-tone!)
    if (bufB && amt > 0.20) {
      const cW = weight * clamp((amt - 0.16) / 0.45) * (isStuti ? 0.74 : 0.44) * pulse;
      const rIn = c === 6 ? 0.045 : rShaft * 1.06;
      const rOut = c === 6 ? 0.285 : rShaft * spec.rMul;
      const lift = c === 6 ? 0.055 : (c === 3 ? 0.028 : 0.018);

      if (spec.kind === 'wings') {
        // Ajna: Two sweeping luminous infinite-perception lotus wings + central brow bindu ring
        pushLotusRingXZ(bufB, project, y, rIn, rOut * 1.12, 2, cW * 1.15, spin * 0.4, 0.032, 6);
        pushPolyXZ(bufB, project, y + 0.01, rOut * 0.86, 3, cW * 0.92, -PI * 0.5 + spin * 0.5);
        pushRingXZ(bufB, project, y, rOut * 0.92, rOut * 0.92, 28, cW * 0.72);
      } else if (spec.kind === 'crown') {
        // Sahasrara: 24-petal double-tiered 1000-ray crown halo floating right at the ellipsoid apex!
        const yCrown = yTop + 0.025;
        pushLotusRingXZ(bufB, project, yCrown, 0.038, 0.22, 12, cW * 1.18, spin, 0.062, 4);
        pushLotusRingXZ(bufB, project, yCrown - 0.018, 0.075, 0.30, 24, cW * 0.84, -spin * 0.7, 0.035, 3);
        pushRingXZ(bufB, project, yCrown + 0.05, 0.13, 0.13, 32, cW * 0.75);
        pushCir3D(bufA, project, 0, yCrown + 0.065, 0, 0.024, weight * 1.15);
      } else {
        // Authentic petal mandala for Muladhara(4), Swadhisthana(6), Manipuraka(10), Anahata(12), Vishuddhi(16)
        pushLotusRingXZ(bufB, project, y, rIn, rOut, spec.petals, cW, spin, lift, spec.petals > 12 ? 3 : 4);
        if (spec.kind === 'square') {
          // Muladhara: Grounded Prithvi Earth Square + inner inverted triangle
          pushPolyXZ(bufB, project, y, rOut * 0.96, 4, cW * 0.95, PI * 0.25 + spin * 0.3);
          pushPolyXZ(bufB, project, y, rOut * 0.72, 3, cW * 0.72, -PI * 0.5 + spin);
        } else if (spec.kind === 'crescent') {
          // Swadhisthana: Double lunar water rings
          pushRingXZ(bufB, project, y, rOut * 0.88, rOut * 0.88, 28, cW * 0.82);
          pushRingXZ(bufB, project, y + 0.008, rOut * 0.68, rOut * 0.68, 24, cW * 0.65);
        } else if (spec.kind === 'triDown') {
          // Manipuraka: Blazing solar downward fire trikona
          pushPolyXZ(bufB, project, y, rOut * 0.94, 3, cW * 1.05, -PI * 0.5 + spin);
          pushPolyXZ(bufB, project, y + 0.01, rOut * 0.76, 3, cW * 0.72, -PI * 0.5 + spin);
        } else if (spec.kind === 'shatkona') {
          // Anahata: Complete 6-pointed Shatkona star (balanced Shiva + Shakti union!)
          pushPolyXZ(bufB, project, y, rOut * 0.96, 3, cW * 1.12, PI * 0.5 + spin);
          pushPolyXZ(bufB, project, y, rOut * 0.96, 3, cW * 1.12, -PI * 0.5 + spin);
        } else if (spec.kind === 'ether') {
          // Vishuddhi: Ether circle inscribed inside Akasha triangle
          pushPolyXZ(bufB, project, y, rOut * 0.90, 3, cW * 0.92, -PI * 0.5 - spin);
          pushRingXZ(bufB, project, y, rOut * 0.62, rOut * 0.62, 24, cW * 0.78);
        }
      }
    }
  }

  // --- A4. Ornate 7-Coiled Kundalini Avudaiyar (Sarpa Sutra) + 7-Hooded Shesha Crown ---
  if (amt > 0.18) {
    const coilAmt = clamp((amt - 0.18) / 0.42);
    const coilCount = 7;
    // Continuous 7-turn 3D helical serpent coil + volumetric cross-ribs
    const totalSteps = 168;
    let px = 0, py = 0, pz = 0;
    for (let s = 0; s <= totalSteps; s++) {
      const f = s / totalSteps;
      const ang = f * coilCount * TAU;
      const cy = -0.23 - f * 0.255;
      const rad = (0.31 + f * 0.125 + Math.sin(f * PI) * 0.032) * breath;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad * 0.97;
      const wCoil = weight * coilAmt * (0.58 + 0.26 * (1 - f * 0.28));
      if (s > 0) pushSeg3D(bufA, project, px, py, pz, x, cy, z, wCoil);
      // Diagonal diamond serpent-scale cross-ribs every 4 steps
      if (s > 0 && s % 4 === 0 && amt > 0.35) {
        const xIn = Math.cos(ang + 0.12) * (rad * 0.91);
        const zIn = Math.sin(ang + 0.12) * (rad * 0.91 * 0.97);
        pushSeg3D(bufA, project, x, cy, z, xIn, cy + 0.016, zIn, wCoil * 0.52);
      }
      px = x; py = cy; pz = z;
    }
    // Lotus-petal collar cradling the granite shaft where it emerges from the Avudaiyar
    if (bufB) {
      pushLotusRingXZ(bufB, project, -0.225, 0.20, 0.33, 14, weight * coilAmt * 0.62, t * 0.015, 0.028, 3);
    }

    // Ornate 7-Hooded Kundalini / Shesha Serpent Crown rising at the front (+Z) of the Avudaiyar
    const hBaseY = -0.225;
    const hBaseZ = 0.335;
    const hw = weight * coilAmt * 0.72;
    for (let h = -3; h <= 3; h++) {
      const fanAng = h * 0.19;
      const distOut = 0.088 + (3 - Math.abs(h)) * 0.018;
      const hx = Math.sin(fanAng) * distOut;
      const hy = hBaseY + 0.072 + (3 - Math.abs(h)) * 0.014;
      const hz = hBaseZ + Math.cos(fanAng) * 0.048;
      const hoodW = 0.024;
      // Sculpted cobra hood arch + glowing jewel crest
      pushSeg3D(bufA, project, hx * 0.45, hBaseY - 0.01, hBaseZ - 0.01, hx - hoodW, hy - 0.02, hz, hw * 0.85);
      pushSeg3D(bufA, project, hx - hoodW, hy - 0.02, hz, hx, hy + 0.026, hz + 0.012, hw);
      pushSeg3D(bufA, project, hx, hy + 0.026, hz + 0.012, hx + hoodW, hy - 0.02, hz, hw);
      pushSeg3D(bufA, project, hx + hoodW, hy - 0.02, hz, hx * 0.45, hBaseY - 0.01, hBaseZ - 0.01, hw * 0.85);
      pushCir3D(bufA, project, hx, hy + 0.004, hz + 0.010, 0.006, hw * 1.15);
    }
  }

  // --- B1. Jalaseema Mirror Water Sanctum (Square + Octagonal Granite Rim & Living Ripples) ---
  if (bufB && amt > 0.28) {
    const poolAmt = clamp((amt - 0.28) / 0.42);
    const yPool = -0.50;
    const wPool = weight * poolAmt * 0.48;
    // Double-bordered granite basin + inscribed octagonal sacred yantra floor
    pushPolyXZ(bufB, project, yPool, 0.84, 4, wPool, PI * 0.25);
    pushPolyXZ(bufB, project, yPool, 0.90, 4, wPool * 0.65, PI * 0.25);
    pushPolyXZ(bufB, project, yPool + 0.006, 0.64, 8, wPool * 0.72, PI / 8);
    // Concentric mirror-water ripples expanding serenely from the 7-coiled Avudaiyar
    for (let r = 0; r < 4; r++) {
      const phase = ((t * 0.12 + r / 4) % 1);
      const rad = 0.44 + phase * 0.36;
      const fade = Math.sin(phase * PI);
      pushRingXZ(bufB, project, yPool - 0.006, rad, rad, 36, wPool * 0.58 * fade);
    }
  }

  // --- B2. 76-ft Pillarless Compression Brick Dome, 28 Triangular Vents & 9-ft Apex Oculus ---
  if (bufB && amt > 0.46) {
    const domeAmt = clamp((amt - 0.46) / 0.40);
    const wDome = weight * domeAmt * 0.36;
    const domeRx = 1.06;
    const domeY0 = -0.36;
    const domeH = 1.18;
    const oculusPhi = PI * 0.44; // True 9-foot open aperture at the apex!

    // 16 compression dome meridian ribs + counter-spiraling masonry compression arches
    const archCount = 16;
    for (let a = 0; a < archCount; a++) {
      const ang = (a / archCount) * TAU + t * 0.009;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      let px = 0, py = 0, pz = 0;
      for (let s = 0; s <= 12; s++) {
        const phi = (s / 12) * oculusPhi;
        const r = Math.cos(phi) * domeRx;
        const y = domeY0 + Math.sin(phi) * domeH;
        const x = ca * r, z = sa * r;
        if (s > 0) pushSeg3D(bufB, project, px, py, pz, x, y, z, wDome * (a % 2 === 0 ? 1.05 : 0.62));
        px = x; py = y; pz = z;
      }
    }
    // 5 horizontal brick-course latitude compression rings
    for (let k = 1; k <= 5; k++) {
      const phi = (k / 5.4) * oculusPhi;
      const r = Math.cos(phi) * domeRx;
      const y = domeY0 + Math.sin(phi) * domeH;
      pushRingXZ(bufB, project, y, r, r, 48, wDome * (k === 5 ? 1.15 : 0.72));
    }
    // 28 authentic triangular stone daylight ventilators ringing the dome spring-wall!
    const ventCount = 28;
    for (let v = 0; v < ventCount; v++) {
      const ang = (v / ventCount) * TAU + t * 0.009;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const tx = -sa, tz = ca;
      const vx = ca * domeRx, vz = sa * domeRx;
      const vy = domeY0 + 0.015;
      const vw = 0.032, vh = 0.068;
      pushSeg3D(bufB, project, vx - tx * vw, vy, vz - tz * vw, vx, vy + vh, vz, wDome * 1.12);
      pushSeg3D(bufB, project, vx + tx * vw, vy, vz + tz * vw, vx, vy + vh, vz, wDome * 1.12);
      pushSeg3D(bufB, project, vx - tx * vw, vy, vz - tz * vw, vx + tx * vw, vy, vz + tz * vw, wDome * 0.85);
    }
    // 9-ft open breath oculus ring + suspended gold water-drip dome above the Linga apex
    const oculusR = Math.cos(oculusPhi) * domeRx;
    const oculusY = domeY0 + Math.sin(oculusPhi) * domeH;
    pushRingXZ(bufB, project, oculusY, oculusR, oculusR, 32, wDome * 1.32);
    pushRingXZ(bufB, project, oculusY + 0.025, oculusR * 0.86, oculusR * 0.86, 24, wDome * 0.92);
    pushCir3D(bufB, project, 0, oculusY - 0.04, 0, 0.036, wDome * 1.40);
  }
}

// =========================================================================
// 2. LINGA BHAIRAVI · 3.5-Chakra Fierce Feminine Devi, Trinetrini Three Eyes,
//    Golden Nath + Pearl Chain, 9-Triangle Bhairavi Yantra, Double 16-Petal
//    Lotus, Four-Gated Bhupura, Serrated Flame Prabhavali & Trishula Crest
// =========================================================================
export function bouwLingaBhairavi3D(t, bufA, bufB, cam, opts = {}) {
  const amt = clamp(opts.pronunciation ?? 1.0, 0, 1);
  if (amt <= 0.01) return;
  const weight = (opts.weight ?? 1.0) * (0.34 + 0.66 * Math.pow(amt, 0.72));
  const project = makeProjector(cam, opts);
  const pulse = 1 + 0.014 * Math.sin(t * 1.85);

  // Flame-tipped obsidian Devi ellipsoid silhouette
  const yBot = -0.54;
  const yPeak = 0.64;
  const deviR = (u) => {
    const sinShape = Math.sin(Math.pow(clamp(u, 0.001, 0.999), 0.76) * PI);
    const taper = 1.0 - 0.30 * u;
    return 0.258 * Math.pow(Math.max(0.0001, sinShape), 0.70) * taper * pulse;
  };

  // --- A1. Sculpted Flame-Tipped Devi Ellipsoid + Rising Shakti Flame Helices ---
  const meridians = amt > 0.45 ? 16 : 10;
  const vSteps = 20;
  const bodyW = weight * (0.34 + 0.30 * amt);
  for (let m = 0; m < meridians; m++) {
    const theta = (m / meridians) * TAU + Math.sin(t * 0.24) * 0.05;
    const ct = Math.cos(theta), st = Math.sin(theta);
    let px = 0, py = 0, pz = 0;
    for (let s = 0; s <= vSteps; s++) {
      const u = s / vSteps;
      const y = yBot + u * (yPeak - yBot);
      const r = deviR(u);
      const x = ct * r, z = st * r * 0.86;
      if (s > 0) pushSeg3D(bufA, project, px, py, pz, x, y, z, bodyW);
      px = x; py = y; pz = z;
    }
  }
  // 8 rising Shakti flame-spirals winding gracefully upward around her obsidian form
  for (let dir = -1; dir <= 1; dir += 2) {
    for (let a = 0; a < 4; a++) {
      const baseA = (a / 4) * TAU + t * 0.04 * dir;
      let px = 0, py = 0, pz = 0;
      for (let s = 0; s <= 22; s++) {
        const u = s / 22;
        const y = yBot + u * (yPeak - yBot);
        const r = deviR(u) * 1.015;
        const ang = baseA + dir * u * PI * 1.15;
        const x = Math.cos(ang) * r, z = Math.sin(ang) * r * 0.86;
        if (s > 0) pushSeg3D(bufA, project, px, py, pz, x, y, z, bodyW * 0.68);
        px = x; py = y; pz = z;
      }
    }
  }

  // --- A2. THE AUTHENTIC THREE AND A HALF (3.5) CHAKRAS OF LINGA BHAIRAVI ---
  // Anchored in physical creation, health, stability, exuberance & pure feminine warmth:
  //   1. Muladhara (Root)       — 4-petal earth square
  //   2. Swadhisthana (Sacral)  — 6-petal crescent water lotus
  //   3. Manipuraka (Navel)     — 10-petal blazing downward fire trikona
  //   3.5 Half of Anahata       — SINGLE downward pure-Shakti heart triangle + 6 radiant half-lotus petals!
  const DEVI_CHAKRAS = [
    { u: 0.14, petals: 4,  kind: 'muladhara'    },
    { u: 0.29, petals: 6,  kind: 'swadhisthana' },
    { u: 0.45, petals: 10, kind: 'manipuraka'   },
    { u: 0.61, petals: 6,  kind: 'half-anahata' }, // Half of the 12-petal heart lotus -> 6 petals + single downward Shakti trikona!
  ];
  // Solidified mercury (rasamani) energetic core spine rising through her 3.5 chakras
  pushSeg3D(bufA, project, 0, yBot, 0, 0, yBot + 0.66 * (yPeak - yBot), 0, weight * 0.54 * amt);
  for (let c = 0; c < DEVI_CHAKRAS.length; c++) {
    const ck = DEVI_CHAKRAS[c];
    const y = yBot + ck.u * (yPeak - yBot);
    const r = deviR(ck.u);
    const spin = t * (0.065 + c * 0.015) * (c % 2 ? -1 : 1);
    const ckPulse = 0.92 + 0.16 * Math.sin(t * 2.1 - c * 1.1);
    const ckW = weight * (0.58 + 0.34 * amt) * ckPulse;

    // Fiery copper-gold chakra belt on the Devi body
    pushRingXZ(bufA, project, y, r * 1.03, r * 0.89, 32, ckW, spin);
    pushCir3D(bufA, project, 0, y, 0, 0.016, ckW * 1.15);

    if (bufB && amt > 0.22) {
      const mW = ckW * 0.72;
      const rIn = r * 1.06;
      const rOut = r * (ck.kind === 'manipuraka' ? 1.62 : 1.48);
      if (ck.kind === 'muladhara') {
        pushLotusRingXZ(bufB, project, y, rIn, rOut, 4, mW, spin, 0.018, 4);
        pushPolyXZ(bufB, project, y, rOut * 0.98, 4, mW * 1.05, PI * 0.25 + spin * 0.4);
      } else if (ck.kind === 'swadhisthana') {
        pushLotusRingXZ(bufB, project, y, rIn, rOut, 6, mW, spin, 0.022, 4);
        pushRingXZ(bufB, project, y, rOut * 0.85, rOut * 0.85, 28, mW * 0.88);
      } else if (ck.kind === 'manipuraka') {
        pushLotusRingXZ(bufB, project, y, rIn, rOut, 10, mW * 1.1, spin, 0.026, 4);
        pushPolyXZ(bufB, project, y, rOut * 0.96, 3, mW * 1.25, -PI * 0.5 + spin);
      } else {
        // HALF-ANAHATA (the signature 0.5 chakra!):
        // Single pure feminine downward Shakti triangle + luminous front-arc 6-petal half-lotus!
        pushPolyXZ(bufB, project, y, rOut * 0.98, 3, mW * 1.28, -PI * 0.5 + Math.sin(t * 0.5) * 0.08);
        for (let p = 0; p < 6; p++) {
          const a0 = -PI * 0.08 + (p / 6) * (PI * 1.16);
          const aMid = -PI * 0.08 + ((p + 0.5) / 6) * (PI * 1.16);
          const a1 = -PI * 0.08 + ((p + 1) / 6) * (PI * 1.16);
          pushSeg3D(bufB, project, Math.cos(a0) * rIn, y, Math.sin(a0) * rIn, Math.cos(aMid) * rOut, y + 0.036, Math.sin(aMid) * rOut, mW * 1.05);
          pushSeg3D(bufB, project, Math.cos(aMid) * rOut, y + 0.036, Math.sin(aMid) * rOut, Math.cos(a1) * rIn, y, Math.sin(a1) * rIn, mW * 1.05);
        }
      }
    }
  }

  // --- A3. Sculpted Trinetrini (Three Golden Eyes Beyond Chakra Sequence) + Kumkum Bindu + Golden Nath ---
  const faceZ = 0.214 * pulse;
  const eyeW = weight * (0.78 + 0.42 * amt);

  // Third Eye (Trinetra): ornate double-rimmed vertical golden flame diamond at forehead + radiating rays
  const teY = 0.335;
  const teH = 0.095;
  const teW = 0.034;
  const teZ = deviR(0.75) * 0.88 + 0.014;
  for (let layer = 0; layer < 2; layer++) {
    const sc = layer === 0 ? 1.0 : 0.62;
    const lw = eyeW * (layer === 0 ? 1.22 : 0.85);
    pushSeg3D(bufA, project, 0, teY + teH * sc, teZ, teW * sc, teY, teZ + 0.012, lw);
    pushSeg3D(bufA, project, teW * sc, teY, teZ + 0.012, 0, teY - teH * sc, teZ, lw);
    pushSeg3D(bufA, project, 0, teY - teH * sc, teZ, -teW * sc, teY, teZ + 0.012, lw);
    pushSeg3D(bufA, project, -teW * sc, teY, teZ + 0.012, 0, teY + teH * sc, teZ, lw);
  }
  pushCir3D(bufA, project, 0, teY, teZ + 0.016, 0.014, eyeW * 1.38);
  // Subtle crescent tilak cradling the Third Eye
  for (let s = 0; s < 6; s++) {
    const a0 = PI * 1.15 + (s / 6) * PI * 0.70;
    const a1 = PI * 1.15 + ((s + 1) / 6) * PI * 0.70;
    pushSeg3D(bufA, project,
      Math.cos(a0) * 0.054, teY + 0.01 + Math.sin(a0) * 0.042, teZ + 0.008,
      Math.cos(a1) * 0.054, teY + 0.01 + Math.sin(a1) * 0.042, teZ + 0.008,
      eyeW * 0.72);
  }
  // Crimson Kumkum Bindu teardrop directly between brows
  pushCir3D(bufA, project, 0, 0.205, faceZ + 0.014, 0.019, eyeW * 1.42);
  pushCir3D(bufA, project, 0, 0.205, faceZ + 0.016, 0.008, eyeW * 1.50);

  if (amt > 0.20) {
    const faceAmt = clamp((amt - 0.20) / 0.35);
    const fw = eyeW * faceAmt;
    const eyeY = 0.140;
    for (let side = -1; side <= 1; side += 2) {
      const cx = side * 0.090;
      const inX = side * 0.022;
      const outX = side * 0.168;
      const eZ = faceZ + 0.008;
      // Double-rimmed sweeping golden almond eyelids
      for (let rim = 0; rim < 2; rim++) {
        const offY = rim * 0.008;
        const rw = fw * (rim === 0 ? 1.12 : 0.62);
        pushSeg3D(bufA, project, inX, eyeY - 0.006, eZ + 0.01, cx - side * 0.022, eyeY + 0.038 + offY, eZ + 0.005, rw);
        pushSeg3D(bufA, project, cx - side * 0.022, eyeY + 0.038 + offY, eZ + 0.005, cx + side * 0.030, eyeY + 0.034 + offY, eZ - 0.005, rw);
        pushSeg3D(bufA, project, cx + side * 0.030, eyeY + 0.034 + offY, eZ - 0.005, outX, eyeY + 0.006 + offY * 0.5, eZ - 0.024, rw);
        pushSeg3D(bufA, project, inX, eyeY - 0.006, eZ + 0.01, cx, eyeY - 0.032 - offY * 0.7, eZ + 0.004, rw * 0.92);
        pushSeg3D(bufA, project, cx, eyeY - 0.032 - offY * 0.7, eZ + 0.004, outX, eyeY + 0.006, eZ - 0.024, rw * 0.92);
      }
      // Fierce luminous double iris & radiant pupil
      pushCir3D(bufA, project, cx, eyeY + 0.002, eZ + 0.008, 0.024, fw * 1.18);
      pushCir3D(bufA, project, cx, eyeY + 0.002, eZ + 0.011, 0.013, fw * 1.25);
      pushCir3D(bufA, project, cx, eyeY + 0.002, eZ + 0.014, 0.005, fw * 1.45);
      // Graceful winged kohl flick + sweeping golden brow arch
      pushSeg3D(bufA, project, outX, eyeY + 0.006, eZ - 0.024, outX + side * 0.026, eyeY + 0.022, eZ - 0.034, fw * 0.85);
      pushSeg3D(bufA, project, side * 0.016, eyeY + 0.056, eZ + 0.012, cx, eyeY + 0.088, eZ, fw * 0.84);
      pushSeg3D(bufA, project, cx, eyeY + 0.088, eZ, outX * 1.08, eyeY + 0.052, eZ - 0.028, fw * 0.84);
    }

    // Iconic golden Nath (nose ring) with ornate inner filigree & delicate pearl chain curving to ear!
    const nx = 0.054, ny = -0.044, nz = faceZ + 0.015;
    pushCir3D(bufA, project, nx, ny, nz, 0.039, fw * 1.32);
    pushCir3D(bufA, project, nx, ny, nz, 0.027, fw * 0.75);
    pushCir3D(bufA, project, nx + 0.026, ny - 0.026, nz + 0.004, 0.007, fw * 1.25);
    let px = nx + 0.036, py = ny, pz = nz;
    for (let s = 1; s <= 7; s++) {
      const f = s / 7;
      const cx2 = nx + 0.036 + f * 0.165;
      const cy2 = ny - Math.sin(f * PI) * 0.036 + f * 0.085;
      const cz2 = nz - f * 0.125;
      pushSeg3D(bufA, project, px, py, pz, cx2, cy2, cz2, fw * 0.56);
      if (s % 2 === 1) pushCir3D(bufA, project, cx2, cy2, cz2, 0.005, fw * 0.82);
      px = cx2; py = cy2; pz = cz2;
    }

    // Braided crimson & jasmine garland cascading down both flanks in a lush twin-strand U-arc
    for (let strand = 0; strand < 2; strand++) {
      const spread = strand === 0 ? 1.0 : 1.09;
      let gx0 = 0, gy0 = 0, gz0 = 0;
      for (let s = 0; s <= 24; s++) {
        const f = (s / 24) * 2 - 1;
        const gx = f * 0.258 * spread + Math.sin(s * 1.3 + strand * PI) * 0.008;
        const gy = -0.39 - strand * 0.032 + f * f * 0.88;
        const gz = (1 - f * f) * 0.245 - 0.02;
        if (s > 0) pushSeg3D(bufA, project, gx0, gy0, gz0, gx, gy, gz, fw * (strand === 0 ? 0.68 : 0.48));
        if (strand === 0 && s % 3 === 1) pushCir3D(bufA, project, gx, gy, gz + 0.008, 0.008, fw * 0.72);
        gx0 = gx; gy0 = gy; gz0 = gz;
      }
    }
  }

  // --- B1. DEEP MULTI-LAYERED BHAIRAVI / SHRI YANTRA + 16-PETAL DOUBLE LOTUS + BHUPURA ---
  if (bufB) {
    const triW = weight * (0.48 + 0.44 * amt);
    const zY = -0.15;
    const rotSlow = Math.sin(t * 0.18) * 0.04;

    // 9 Nested Sacred Interlocking Trikonas (5 Downward Shakti + 4 Upward Shiva around her fiery axis!)
    const downScales = [0.76, 0.62, 0.48, 0.35, 0.23];
    for (let i = 0; i < downScales.length; i++) {
      const r = downScales[i] * pulse;
      const cy = 0.04 - i * 0.022;
      const w = triW * (1.08 - i * 0.12);
      pushPolyXY(bufB, project, cy, zY - i * 0.012, r, 3, w, -PI * 0.5 + rotSlow * (i % 2 ? 1 : -1));
    }
    const upScales = [0.68, 0.54, 0.41, 0.28];
    for (let i = 0; i < upScales.length; i++) {
      const r = upScales[i] * pulse;
      const cy = -0.02 + i * 0.025;
      const w = triW * (0.86 - i * 0.10);
      pushPolyXY(bufB, project, cy, zY - 0.03 - i * 0.012, r, 3, w, PI * 0.5 - rotSlow);
    }

    // Double-Layered 8-Petal Inner + 16-Petal Outer Crimson Lotus Mandala framing the Yantra!
    if (amt > 0.28) {
      const lotAmt = clamp((amt - 0.28) / 0.40);
      const lw = weight * lotAmt * 0.54;
      pushLotusRingXY(bufB, project, 0.02, zY - 0.05, 0.62, 0.77, 8, lw * 0.92, t * 0.022, 0.03);
      pushLotusRingXY(bufB, project, 0.02, zY - 0.07, 0.76, 0.93, 16, lw * 0.85, -t * 0.016, 0.025);
      // Concentric Mekhala (three sacred boundary rings separating lotus from Bhupura)
      pushPolyXY(bufB, project, 0.02, zY - 0.08, 0.94, 48, lw * 0.65);
      pushPolyXY(bufB, project, 0.02, zY - 0.08, 0.97, 48, lw * 0.45);
    }

    // Ornate Sculpted Prabhavali Flame Torana Arch curving cleanly around the obsidian Devi!
    if (amt > 0.38) {
      const archAmt = clamp((amt - 0.38) / 0.38);
      const aw = weight * archAmt * 0.62;
      const archSteps = 32;
      let ax0 = 0, ay0 = 0;
      for (let s = 0; s <= archSteps; s++) {
        const u = s / archSteps;
        const ang = PI * 1.12 - u * PI * 1.24;
        const rx = 0.42 * pulse;
        const ry = 0.66 * pulse;
        const ax = Math.cos(ang) * rx;
        const ay = 0.06 + Math.sin(ang) * ry;
        if (s > 0) {
          pushSeg3D(bufA, project, ax0, ay0, -0.05, ax, ay, -0.05, aw);
          pushSeg3D(bufA, project, ax0 * 1.07, ay0 * 1.04, -0.07, ax * 1.07, ay * 1.04, -0.07, aw * 0.58);
        }
        // Flickering serrated golden flame tongues radiating outward along the Prabhavali arch!
        if (s > 1 && s < archSteps && s % 2 === 0) {
          const fl = 0.082 + 0.028 * Math.sin(s * 1.7 + t * 3.1);
          const nx = Math.cos(ang), ny = Math.sin(ang);
          const tx = -ny * 0.028, ty = nx * 0.028;
          const tipX = ax * 1.07 + nx * fl;
          const tipY = ay * 1.04 + ny * fl + 0.018;
          pushSeg3D(bufA, project, ax * 1.07 - tx, ay * 1.04 - ty, -0.07, tipX, tipY, -0.08, aw * 0.92);
          pushSeg3D(bufA, project, tipX, tipY, -0.08, ax * 1.07 + tx, ay * 1.04 + ty, -0.07, aw * 0.84);
        }
        ax0 = ax; ay0 = ay;
      }
    }

    // Regal Trishula (Trident) + Crescent Moon Crest crowning the Prabhavali (Trishoola Dharini)
    if (amt > 0.44) {
      const trAmt = clamp((amt - 0.44) / 0.36);
      const tw = weight * trAmt * 0.72;
      const zTr = -0.08;
      // Central spear & ornate leaf-blade point
      pushSeg3D(bufB, project, 0, 0.58, zTr, 0, 1.02, zTr, tw * 1.1);
      pushSeg3D(bufB, project, -0.036, 0.86, zTr, 0, 1.04, zTr, tw * 1.15);
      pushSeg3D(bufB, project, 0.036, 0.86, zTr, 0, 1.04, zTr, tw * 1.15);
      pushSeg3D(bufB, project, -0.036, 0.86, zTr, 0, 0.79, zTr, tw * 0.9);
      pushSeg3D(bufB, project, 0.036, 0.86, zTr, 0, 0.79, zTr, tw * 0.9);
      // Graceful curved side prongs + crescent moon cradle
      for (let side = -1; side <= 1; side += 2) {
        pushSeg3D(bufB, project, 0, 0.70, zTr, side * 0.13, 0.74, zTr, tw);
        pushSeg3D(bufB, project, side * 0.13, 0.74, zTr, side * 0.19, 0.86, zTr, tw);
        pushSeg3D(bufB, project, side * 0.19, 0.86, zTr, side * 0.14, 0.97, zTr, tw * 1.08);
        pushSeg3D(bufB, project, side * 0.14, 0.97, zTr, side * 0.10, 0.92, zTr, tw * 0.85);
      }
      // Damaru / crescent jewel at the Trishula collar
      pushCir3D(bufB, project, 0, 0.70, zTr + 0.01, 0.024, tw * 1.1);
    }

    // Constellation of 24 Sanctum Brass Ghee Lamps (Deepams) with living dancing flames
    if (amt > 0.52) {
      const lampAmt = clamp((amt - 0.52) / 0.36);
      const lw = weight * lampAmt * 0.56;
      const lamps = 24;
      for (let i = 0; i < lamps; i++) {
        const ang = (i / lamps) * TAU + t * 0.025;
        const rad = i % 2 === 0 ? 1.02 : 0.92;
        const lx = Math.cos(ang) * rad;
        const ly = 0.02 + Math.sin(ang) * rad * 0.92;
        const lz = -0.22;
        const flicker = 0.74 + 0.32 * Math.sin(t * 5.8 + i * 2.3);
        pushCir3D(bufB, project, lx, ly, lz, 0.013 * flicker, lw * flicker);
        // Sculpted flame teardrop
        const fh = 0.044 * flicker;
        const sway = Math.sin(t * 6.5 + i * 1.7) * 0.008;
        pushSeg3D(bufB, project, lx - 0.010, ly + 0.008, lz, lx + sway, ly + fh, lz, lw * 0.85 * flicker);
        pushSeg3D(bufB, project, lx + 0.010, ly + 0.008, lz, lx + sway, ly + fh, lz, lw * 0.85 * flicker);
      }
    }
  }
}

// =========================================================================
// 3. PERIPHERY LAYERS · Intricate Sanctum Mandalas for ANY of the 80 worlds!
// =========================================================================
export function bouwAvudaiyarPerif3D(t, buf, cam, opts = {}) {
  if (!buf) return;
  const weight = opts.weight ?? 1.0;
  const project = makeProjector(cam, opts);
  // 7 concentric stacked copper Kundalini coils with 7-chakra lotus petals
  for (let k = 0; k < 7; k++) {
    const f = k / 6;
    const rad = 0.74 + f * 0.28;
    const y = -0.06 + (f - 0.5) * 0.14;
    const pulse = 0.85 + 0.15 * Math.sin(t * 0.9 - k * 0.65);
    pushRingXZ(buf, project, y, rad, rad, 48, weight * 0.48 * pulse, t * 0.02 * (k % 2 ? 1 : -1), 0.010, 7);
  }
  pushLotusRingXZ(buf, project, -0.06, 0.78, 1.02, 14, weight * 0.42, t * 0.015, 0.04, 3);
  // Outer octagonal Jalaseema water mirror frame
  pushPolyXZ(buf, project, -0.14, 1.08, 8, weight * 0.44, PI / 8 + t * 0.01);
  pushPolyXZ(buf, project, -0.14, 1.14, 8, weight * 0.28, PI / 8 + t * 0.01);
}

export function bouwBhairaviYantraPerif3D(t, buf, cam, opts = {}) {
  if (!buf) return;
  const weight = opts.weight ?? 1.0;
  const project = makeProjector(cam, opts);
  const rot = t * 0.026;

  // 5 Nested interlocking Bhairavi Trikona star triangles in the XY sanctum plane
  const radii = [0.72, 0.78, 0.84, 0.90, 0.95];
  for (let ti = 0; ti < radii.length; ti++) {
    const r = radii[ti];
    const dir = ti % 2 === 0 ? -1 : 1;
    const z = -0.08 - ti * 0.03;
    const w = weight * (0.52 - ti * 0.06);
    pushPolyXY(buf, project, 0, z, r, 3, w, (dir < 0 ? -PI / 2 : PI / 2) + rot * dir);
  }

  // 16 sculpted crimson lotus petals around the ring
  pushLotusRingXY(buf, project, 0, -0.12, 0.84, 1.04, 16, weight * 0.46, -rot * 0.5, 0.02);

  // Outer four-gated double Bhupura sanctum frame with corner flame deepams
  const s = 1.06;
  const g = 0.24;
  const wB = weight * 0.38;
  const zB = -0.15;
  for (let sy = -1; sy <= 1; sy += 2) {
    const y = sy * s;
    pushSeg3D(buf, project, -s, y, zB, -g, y, zB, wB);
    pushSeg3D(buf, project, g, y, zB, s, y, zB, wB);
    pushSeg3D(buf, project, -g, y, zB, -g, y + sy * 0.09, zB, wB);
    pushSeg3D(buf, project, g, y, zB, g, y + sy * 0.09, zB, wB);
    pushSeg3D(buf, project, -g, y + sy * 0.09, zB, g, y + sy * 0.09, zB, wB);
  }
  for (let sx = -1; sx <= 1; sx += 2) {
    const x = sx * s;
    pushSeg3D(buf, project, x, -s, zB, x, -g, zB, wB);
    pushSeg3D(buf, project, x, g, zB, x, s, zB, wB);
    pushSeg3D(buf, project, x, -g, zB, x + sx * 0.09, -g, zB, wB);
    pushSeg3D(buf, project, x, g, zB, x + sx * 0.09, g, zB, wB);
    pushSeg3D(buf, project, x + sx * 0.09, -g, zB, x + sx * 0.09, g, zB, wB);
    for (let sy = -1; sy <= 1; sy += 2) {
      pushCir3D(buf, project, x * 0.96, sy * s * 0.96, zB, 0.022, wB * 1.2);
    }
  }
}
