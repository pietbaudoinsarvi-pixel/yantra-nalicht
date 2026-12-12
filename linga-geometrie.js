// True 3D volumetric wireframe geometry for Dhyanalinga and Linga Bhairavi,
// built directly from architectural and photographic proportions so both Lingas
// can stand alone as full sacred worlds or blend progressively (0..100%) into
// any of the 74 forms in Yantra Nalicht Studio.

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export function maakLingaBuf(maxSegs = 6000, maxCirs = 1200) {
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

    // Optional subtle curvature and torsion from Studio Math sliders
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

    // Yaw around vertical Y axis
    const x1 = x * cy + z * sy;
    const z1 = -x * sy + z * cy;
    // Pitch around X axis
    const y2 = y * cp - z1 * sp;
    const z2 = y * sp + z1 * cp;
    // Roll around Z axis
    const x3 = x1 * cr - y2 * sr;
    const y3 = x1 * sr + y2 * cr;

    const denom = Math.max(0.55, camDist - z2 * (0.45 + persp * 0.55));
    const pScale = (camDist / denom) * scale;

    out.x = x3 * pScale;
    // WebGL NDC in neural-renderer has +Y upward: keep +Y pointing up so Lingas stand upright.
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
  if (!buf || buf.cirCount >= buf.maxCirs || r <= 0.001 || w <= 0.004) return;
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

function pushRingXZ(buf, project, y, rx, rz, segs, w, phase = 0, wobble = 0) {
  let px = 0, pz = 0;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * TAU + phase;
    const radMul = wobble ? (1 + wobble * Math.sin(a * 7)) : 1;
    const x = Math.cos(a) * rx * radMul;
    const z = Math.sin(a) * rz * radMul;
    if (i > 0) pushSeg3D(buf, project, px, y, pz, x, y, z, w);
    px = x;
    pz = z;
  }
}

// =========================================================================
// 1. DHYANALINGA · 13 ft 9 in Black Granite Ellipsoid, 7 Copper Rings,
//    7-Coiled Kundalini Avudaiyar, Jalaseema Pool & 76-ft Brick Dome
// =========================================================================
export function bouwDhyanalinga3D(t, bufA, bufB, cam, opts = {}) {
  const amt = clamp(opts.pronunciation ?? 1.0, 0, 1);
  if (amt <= 0.01) return;
  const weight = (opts.weight ?? 1.0) * (0.28 + 0.72 * Math.pow(amt, 0.78));
  const activeChakra = Math.max(1, Math.min(7, Math.round(opts.stutiChakra || 4)));
  const project = makeProjector(cam, opts);

  // Subtle vertical breath matching stillness
  const breath = 1 + 0.008 * Math.sin(t * 0.48);

  // Radius profile of Dhyanalinga shaft: sleek upright column rounding into a smooth prolate dome
  // u in [0, 1] maps y from -0.22 (emerging from Avudaiyar) to +0.58 (crown apex)
  const yBase = -0.22;
  const yTop = 0.58;
  const shaftR = (u) => {
    if (u >= 0.72) {
      const k = (u - 0.72) / 0.28;
      return 0.172 * Math.sqrt(Math.max(0.0001, 1 - k * k)) * breath;
    }
    // Gentle organic prolate taper toward crown
    return (0.184 - 0.012 * u) * breath;
  };

  // --- A1. Prolate Black-Granite Ellipsoid Meridian Ribs (always present, scales with amt) ---
  const meridians = amt > 0.55 ? 14 : (amt > 0.25 ? 10 : 6);
  const vSteps = 18;
  const merW = weight * (0.36 + 0.34 * amt);
  for (let m = 0; m < meridians; m++) {
    const theta = (m / meridians) * TAU + t * 0.025;
    const ct = Math.cos(theta), st = Math.sin(theta);
    let px = 0, py = 0, pz = 0;
    for (let s = 0; s <= vSteps; s++) {
      const u = s / vSteps;
      const y = yBase + u * (yTop - yBase);
      const r = shaftR(u);
      const x = ct * r;
      const z = st * r;
      if (s > 0) {
        const crownBoost = u > 0.72 ? 1.18 : 1.0;
        pushSeg3D(bufA, project, px, py, pz, x, y, z, merW * crownBoost);
      }
      px = x; py = y; pz = z;
    }
  }

  // --- A2. Seven Gleaming Concentric Copper Chakra Rings around the shaft ---
  for (let c = 0; c < 7; c++) {
    const u = 0.08 + (c / 6) * 0.64;
    const y = yBase + u * (yTop - yBase);
    const r = shaftR(u) * 1.035;
    const isStuti = (c + 1) === activeChakra;
    const pulse = isStuti ? (1.28 + 0.22 * Math.sin(t * 2.2)) : 0.92;
    const ringW = weight * (0.58 + 0.36 * amt) * pulse;
    pushRingXZ(bufA, project, y, r, r, 32, ringW, t * 0.015 * (c % 2 ? 1 : -1));
    // Double bevel on copper bands at higher pronunciation
    if (amt > 0.40) {
      pushRingXZ(bufA, project, y + 0.011, r * 1.01, r * 1.01, 24, ringW * 0.45);
    }
  }

  // Subtle vertical Sushumna core spine + Bindu apex
  pushSeg3D(bufA, project, 0, yBase - 0.22, 0, 0, yTop + 0.03, 0, weight * 0.32 * amt);
  pushCir3D(bufA, project, 0, yTop + 0.015, 0, 0.018, weight * 0.78);

  // --- A3. Seven-Coiled Kundalini Serpent Pedestal (Avudaiyar) ---
  if (amt > 0.22) {
    const coilAmt = clamp((amt - 0.22) / 0.45);
    const coilCount = amt > 0.50 ? 7 : 4;
    for (let k = 0; k < coilCount; k++) {
      const f = k / Math.max(1, coilCount - 1);
      const cy = -0.22 - f * 0.24;
      // Gently tiered seven-coiled silhouette matching dl_2.jpg
      const rx = (0.31 + f * 0.095 + Math.sin(f * Math.PI) * 0.025) * breath;
      const rz = rx * 0.96;
      const wCoil = weight * coilAmt * (0.52 + 0.24 * (1 - f * 0.3));
      pushRingXZ(bufA, project, cy, rx, rz, 36, wCoil, 0, 0.012);
      // Coiled vertical contour ridge giving volumetric serpent thickness
      if (amt > 0.48) {
        pushRingXZ(bufA, project, cy - 0.014, rx * 1.025, rz * 1.025, 28, wCoil * 0.46);
      }
    }
    // Sculpted Serpent Head resting at the front center of the upper Avudaiyar coil
    const hx = 0, hy = -0.205, hz = 0.325;
    const hw = weight * coilAmt * 0.68;
    pushSeg3D(bufA, project, -0.055, hy - 0.015, hz - 0.02, 0, hy + 0.048, hz + 0.035, hw);
    pushSeg3D(bufA, project, 0.055, hy - 0.015, hz - 0.02, 0, hy + 0.048, hz + 0.035, hw);
    pushSeg3D(bufA, project, -0.055, hy - 0.015, hz - 0.02, 0.055, hy - 0.015, hz - 0.02, hw * 0.85);
    pushCir3D(bufA, project, -0.018, hy + 0.012, hz + 0.015, 0.008, hw);
    pushCir3D(bufA, project, 0.018, hy + 0.012, hz + 0.015, 0.008, hw);
  }

  // --- B1. Jalaseema Mirror Water Pool & Floating Ripple Rings ---
  if (bufB && amt > 0.30) {
    const poolAmt = clamp((amt - 0.30) / 0.45);
    const yPool = -0.49;
    const sq = 0.62;
    const wPool = weight * poolAmt * 0.46;
    // Square pale granite basin rim
    pushSeg3D(bufB, project, -sq, yPool, -sq, sq, yPool, -sq, wPool);
    pushSeg3D(bufB, project, sq, yPool, -sq, sq, yPool, sq, wPool);
    pushSeg3D(bufB, project, sq, yPool, sq, -sq, yPool, sq, wPool);
    pushSeg3D(bufB, project, -sq, yPool, sq, -sq, yPool, -sq, wPool);
    // Concentric still water ripples radiating from the Avudaiyar
    for (let r = 0; r < 3; r++) {
      const phase = ((t * 0.14 + r / 3) % 1);
      const rad = 0.42 + phase * 0.34;
      const fade = Math.sin(phase * Math.PI);
      pushRingXZ(bufB, project, yPool - 0.008, rad, rad, 32, wPool * 0.55 * fade);
    }
  }

  // --- B2. 76-ft Columnless Elliptical Terracotta Brick Dome & 28 Triangular Vents ---
  if (bufB && amt > 0.52) {
    const domeAmt = clamp((amt - 0.52) / 0.42);
    const wDome = weight * domeAmt * 0.34;
    const domeRx = 1.02;
    const domeY0 = -0.34;
    const domeH = 1.12;
    // 8 parabolic-elliptical dome meridian arches
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * TAU + t * 0.012;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      let px = 0, py = 0, pz = 0;
      for (let s = 0; s <= 12; s++) {
        const phi = (s / 12) * (Math.PI * 0.48);
        const r = Math.cos(phi) * domeRx;
        const y = domeY0 + Math.sin(phi) * domeH;
        const x = ca * r, z = sa * r;
        if (s > 0) pushSeg3D(bufB, project, px, py, pz, x, y, z, wDome);
        px = x; py = y; pz = z;
      }
    }
    // 3 horizontal brick-course latitude rings inside the dome
    for (let k = 1; k <= 3; k++) {
      const phi = (k / 4.2) * (Math.PI * 0.48);
      const r = Math.cos(phi) * domeRx;
      const y = domeY0 + Math.sin(phi) * domeH;
      pushRingXZ(bufB, project, y, r, r, 40, wDome * 0.78);
    }
    // 14 luminous triangular stone ventilators around the dome ring wall
    const ventCount = 14;
    for (let v = 0; v < ventCount; v++) {
      const ang = (v / ventCount) * TAU + t * 0.012;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const tx = -sa, tz = ca;
      const vx = ca * domeRx, vz = sa * domeRx;
      const vy = domeY0 + 0.02;
      const vw = 0.042, vh = 0.075;
      pushSeg3D(bufB, project, vx - tx * vw, vy, vz - tz * vw, vx, vy + vh, vz, wDome * 1.15);
      pushSeg3D(bufB, project, vx + tx * vw, vy, vz + tz * vw, vx, vy + vh, vz, wDome * 1.15);
      pushSeg3D(bufB, project, vx - tx * vw, vy, vz - tz * vw, vx + tx * vw, vy, vz + tz * vw, wDome * 0.9);
    }
    // Gold-plated linga-shaped apex ventilator cap at zenith
    const capY = domeY0 + domeH;
    pushRingXZ(bufB, project, capY - 0.01, 0.085, 0.085, 16, wDome * 1.25);
    pushCir3D(bufB, project, 0, capY + 0.04, 0, 0.042, wDome * 1.35);
  }
}

// =========================================================================
// 2. LINGA BHAIRAVI · Flame-Tip Obsidian Devi Ellipsoid, Iconic Three Eyes,
//    Golden Nose Ring, Prabhavali Flame Ribs, Trikona Yantra & Trishula
// =========================================================================
export function bouwLingaBhairavi3D(t, bufA, bufB, cam, opts = {}) {
  const amt = clamp(opts.pronunciation ?? 1.0, 0, 1);
  if (amt <= 0.01) return;
  const weight = (opts.weight ?? 1.0) * (0.30 + 0.70 * Math.pow(amt, 0.76));
  const project = makeProjector(cam, opts);
  const pulse = 1 + 0.016 * Math.sin(t * 1.85);

  // Tapered flame-tip ellipsoid silhouette (distinctly slender & upward-pointed like lb_1.jpg)
  const yBot = -0.54;
  const yPeak = 0.62;
  const deviR = (u) => {
    // u in [0, 1]: widest around lower-mid (u ~ 0.36), tapering cleanly into a flame-tip crown
    const sinShape = Math.sin(Math.pow(clamp(u, 0.001, 0.999), 0.78) * Math.PI);
    const taper = 1.0 - 0.28 * u;
    return 0.255 * Math.pow(Math.max(0.0001, sinShape), 0.72) * taper * pulse;
  };

  // --- A1. Flame-Tip Devi Ellipsoid Contours ---
  const meridians = amt > 0.50 ? 12 : 8;
  const vSteps = 18;
  const bodyW = weight * (0.38 + 0.34 * amt);
  for (let m = 0; m < meridians; m++) {
    const theta = (m / meridians) * TAU + Math.sin(t * 0.25) * 0.06;
    const ct = Math.cos(theta), st = Math.sin(theta);
    let px = 0, py = 0, pz = 0;
    for (let s = 0; s <= vSteps; s++) {
      const u = s / vSteps;
      const y = yBot + u * (yPeak - yBot);
      const r = deviR(u);
      const x = ct * r;
      const z = st * r * 0.86;
      if (s > 0) pushSeg3D(bufA, project, px, py, pz, x, y, z, bodyW);
      px = x; py = y; pz = z;
    }
  }
  // Subtle fiery waist & shoulder bands
  for (let b = 0; b < 3; b++) {
    const u = 0.20 + b * 0.24;
    const y = yBot + u * (yPeak - yBot);
    const r = deviR(u);
    pushRingXZ(bufA, project, y, r, r * 0.86, 26, bodyW * 0.56);
  }

  // --- A2. Iconic Three Eyes (Trinetrini) + Crimson Kumkum Bindu + Golden Nose Ring (Nath) ---
  // Positioned directly on the front face (+Z) of the obsidian ellipsoid (matching lb_1.jpg!)
  const faceZ = 0.205 * pulse;
  const eyeW = weight * (0.72 + 0.45 * amt);
  // Third Eye (vertical golden almond flame at forehead) + Kumkum Bindu below
  const teY = 0.31;
  const teH = 0.085;
  const teW = 0.028;
  const teZ = deviR(0.73) * 0.88 + 0.012;
  pushSeg3D(bufA, project, 0, teY + teH, teZ, teW, teY, teZ + 0.01, eyeW * 1.15);
  pushSeg3D(bufA, project, teW, teY, teZ + 0.01, 0, teY - teH, teZ, eyeW * 1.15);
  pushSeg3D(bufA, project, 0, teY - teH, teZ, -teW, teY, teZ + 0.01, eyeW * 1.15);
  pushSeg3D(bufA, project, -teW, teY, teZ + 0.01, 0, teY + teH, teZ, eyeW * 1.15);
  pushCir3D(bufA, project, 0, teY, teZ + 0.014, 0.013, eyeW * 1.25);
  // Crimson Kumkum Bindu teardrop directly between brows
  pushCir3D(bufA, project, 0, 0.195, faceZ + 0.012, 0.017, eyeW * 1.35);

  if (amt > 0.24) {
    const faceAmt = clamp((amt - 0.24) / 0.35);
    const fw = eyeW * faceAmt;
    const eyeY = 0.135;
    // Left and right piercing golden-rimmed almond eyes
    for (let side = -1; side <= 1; side += 2) {
      const cx = side * 0.088;
      const inX = side * 0.022;
      const outX = side * 0.158;
      const eZ = faceZ + 0.008;
      // Upper eyelid curve (3 segments)
      pushSeg3D(bufA, project, inX, eyeY - 0.006, eZ + 0.01, cx - side * 0.02, eyeY + 0.036, eZ + 0.005, fw);
      pushSeg3D(bufA, project, cx - side * 0.02, eyeY + 0.036, eZ + 0.005, cx + side * 0.028, eyeY + 0.032, eZ - 0.005, fw);
      pushSeg3D(bufA, project, cx + side * 0.028, eyeY + 0.032, eZ - 0.005, outX, eyeY + 0.004, eZ - 0.022, fw);
      // Lower eyelid curve
      pushSeg3D(bufA, project, inX, eyeY - 0.006, eZ + 0.01, cx, eyeY - 0.030, eZ + 0.004, fw * 0.92);
      pushSeg3D(bufA, project, cx, eyeY - 0.030, eZ + 0.004, outX, eyeY + 0.004, eZ - 0.022, fw * 0.92);
      // Fierce luminous iris & pupil
      pushCir3D(bufA, project, cx, eyeY + 0.002, eZ + 0.008, 0.022, fw * 1.1);
      pushCir3D(bufA, project, cx, eyeY + 0.002, eZ + 0.012, 0.008, fw * 1.35);
      // Sweeping golden brow arch above each eye
      pushSeg3D(bufA, project, side * 0.018, eyeY + 0.052, eZ + 0.012, cx, eyeY + 0.082, eZ, fw * 0.72);
      pushSeg3D(bufA, project, cx, eyeY + 0.082, eZ, outX * 1.04, eyeY + 0.048, eZ - 0.025, fw * 0.72);
    }
    // Iconic circular golden nose ring (nath) on right cheek (viewer right = +X)
    const nx = 0.052, ny = -0.045, nz = faceZ + 0.014;
    pushCir3D(bufA, project, nx, ny, nz, 0.036, fw * 1.25);
    pushCir3D(bufA, project, nx, ny, nz, 0.024, fw * 0.65);

    // Cascading crimson & jasmine garland curving down both flanks in a graceful U-arc
    let gx0 = 0, gy0 = 0, gz0 = 0;
    for (let s = 0; s <= 18; s++) {
      const f = (s / 18) * 2 - 1; // -1..+1
      const gx = f * 0.255;
      const gy = -0.37 + f * f * 0.86;
      const gz = (1 - f * f) * 0.24 - 0.02;
      if (s > 0) pushSeg3D(bufA, project, gx0, gy0, gz0, gx, gy, gz, fw * 0.62);
      gx0 = gx; gy0 = gy; gz0 = gz;
    }

    // Serrated golden Prabhavali side flame-ribs flanking the carved frame (matching lb_1.jpg!)
    if (amt > 0.45) {
      const ribAmt = clamp((amt - 0.45) / 0.35);
      const rw = weight * ribAmt * 0.56;
      for (let side = -1; side <= 1; side += 2) {
        for (let r = 0; r < 5; r++) {
          const ry = -0.18 + r * 0.115;
          const baseX = side * 0.24;
          const tipX = side * (0.35 + 0.035 * Math.sin(r * 1.1 + t * 1.6));
          pushSeg3D(bufA, project, baseX, ry - 0.03, -0.04, tipX, ry + 0.015, -0.06, rw);
          pushSeg3D(bufA, project, tipX, ry + 0.015, -0.06, baseX, ry + 0.045, -0.04, rw * 0.85);
        }
      }
    }
  }

  // --- B1. Sacred Downward Shakti Trikona & Interlocking Devi Yantra ---
  if (bufB) {
    const triW = weight * (0.48 + 0.42 * amt);
    // Downward-pointing Shakti Trikona (the primordial Devi triangle)
    const rT = 0.72 * pulse;
    const zTri = -0.14;
    const pA = [-rT * 0.866, 0.46, zTri];
    const pB = [rT * 0.866, 0.46, zTri];
    const pC = [0, -0.76, zTri];
    pushSeg3D(bufB, project, pA[0], pA[1], pA[2], pB[0], pB[1], pB[2], triW);
    pushSeg3D(bufB, project, pB[0], pB[1], pB[2], pC[0], pC[1], pC[2], triW);
    pushSeg3D(bufB, project, pC[0], pC[1], pC[2], pA[0], pA[1], pA[2], triW);

    // Secondary interlocking upward Shiva triangle + inner Shakti triangle
    if (amt > 0.32) {
      const t2Amt = clamp((amt - 0.32) / 0.38);
      const w2 = triW * t2Amt * 0.72;
      const rU = 0.62 * pulse;
      pushSeg3D(bufB, project, 0, 0.74, -0.18, rU * 0.866, -0.44, -0.18, w2);
      pushSeg3D(bufB, project, rU * 0.866, -0.44, -0.18, -rU * 0.866, -0.44, -0.18, w2);
      pushSeg3D(bufB, project, -rU * 0.866, -0.44, -0.18, 0, 0.74, -0.18, w2);
    }

    // Trishula (Trident) crest rising cleanly above Devi's crown (Trishoola Dharini)
    if (amt > 0.48) {
      const trAmt = clamp((amt - 0.48) / 0.38);
      const tw = weight * trAmt * 0.64;
      const zTr = -0.10;
      // Central spear shaft
      pushSeg3D(bufB, project, 0, 0.56, zTr, 0, 0.96, zTr, tw);
      pushSeg3D(bufB, project, -0.028, 0.86, zTr, 0, 0.98, zTr, tw * 1.1);
      pushSeg3D(bufB, project, 0.028, 0.86, zTr, 0, 0.98, zTr, tw * 1.1);
      // Curved left and right trident prongs
      for (let side = -1; side <= 1; side += 2) {
        pushSeg3D(bufB, project, 0, 0.68, zTr, side * 0.14, 0.74, zTr, tw);
        pushSeg3D(bufB, project, side * 0.14, 0.74, zTr, side * 0.17, 0.88, zTr, tw);
        pushSeg3D(bufB, project, side * 0.17, 0.88, zTr, side * 0.11, 0.93, zTr, tw * 0.95);
      }
    }

    // Constellation of floating wall-mounted brass ghee lamps (deepams) framing the sanctum
    if (amt > 0.58) {
      const lampAmt = clamp((amt - 0.58) / 0.38);
      const lw = weight * lampAmt * 0.55;
      const lamps = 12;
      for (let i = 0; i < lamps; i++) {
        const ang = (i / lamps) * TAU + t * 0.04;
        const rad = 0.88 + 0.07 * Math.sin(i * 2.1 + t * 0.8);
        const lx = Math.cos(ang) * rad;
        const ly = Math.sin(ang) * rad * 0.86;
        const lz = -0.22;
        const flicker = 0.78 + 0.28 * Math.sin(t * 5.2 + i * 1.9);
        pushCir3D(bufB, project, lx, ly, lz, 0.015 * flicker, lw * flicker);
        // Tiny flame tip above each brass lamp
        pushSeg3D(bufB, project, lx, ly + 0.012, lz, lx, ly + 0.048 * flicker, lz, lw * 0.85 * flicker);
      }
    }
  }
}

// =========================================================================
// 3. PERIPHERY LAYERS · Available on ANY of the 74 worlds in Layer 2!
// =========================================================================
export function bouwAvudaiyarPerif3D(t, buf, cam, opts = {}) {
  if (!buf) return;
  const weight = opts.weight ?? 1.0;
  const project = makeProjector(cam, opts);
  // 7 concentric stacked copper Kundalini coils forming a grand sanctuary ring
  for (let k = 0; k < 7; k++) {
    const f = k / 6;
    const rad = 0.74 + f * 0.28;
    const y = -0.06 + (f - 0.5) * 0.14;
    const pulse = 0.85 + 0.15 * Math.sin(t * 0.9 - k * 0.65);
    pushRingXZ(buf, project, y, rad, rad, 44, weight * 0.44 * pulse, t * 0.02 * (k % 2 ? 1 : -1), 0.008);
  }
  // Outer octagonal Jalaseema water boundary
  const octR = 1.08;
  let ox = 0, oz = 0;
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8 + t * 0.01;
    const x = Math.cos(a) * octR, z = Math.sin(a) * octR;
    if (i > 0) pushSeg3D(buf, project, ox, -0.14, oz, x, -0.14, z, weight * 0.36);
    ox = x; oz = z;
  }
}

export function bouwBhairaviYantraPerif3D(t, buf, cam, opts = {}) {
  if (!buf) return;
  const weight = opts.weight ?? 1.0;
  const project = makeProjector(cam, opts);
  const rot = t * 0.03;

  // 3 nested Bhairavi Trikona triangles in the XY sanctum plane
  const radii = [0.76, 0.84, 0.92];
  for (let ti = 0; ti < radii.length; ti++) {
    const r = radii[ti];
    const dir = ti % 2 === 0 ? -1 : 1; // downward Shakti, upward Shiva, downward outer Shakti
    const z = -0.08 - ti * 0.04;
    const w = weight * (0.48 - ti * 0.06);
    let px = 0, py = 0;
    for (let k = 0; k <= 3; k++) {
      const a = (k / 3) * TAU + (dir < 0 ? -Math.PI / 2 : Math.PI / 2) + rot * dir;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (k > 0) pushSeg3D(buf, project, px, py, z, x, y, z, w);
      px = x; py = y;
    }
  }

  // 12 crimson lotus petals around the ring
  const petals = 12;
  for (let i = 0; i < petals; i++) {
    const a0 = (i / petals) * TAU - rot * 0.5;
    const a1 = ((i + 0.5) / petals) * TAU - rot * 0.5;
    const a2 = ((i + 1) / petals) * TAU - rot * 0.5;
    const rIn = 0.84, rOut = 1.03;
    pushSeg3D(buf, project, Math.cos(a0) * rIn, Math.sin(a0) * rIn, -0.12, Math.cos(a1) * rOut, Math.sin(a1) * rOut, -0.10, weight * 0.42);
    pushSeg3D(buf, project, Math.cos(a1) * rOut, Math.sin(a1) * rOut, -0.10, Math.cos(a2) * rIn, Math.sin(a2) * rIn, -0.12, weight * 0.42);
  }

  // Outer four-gated square Bhupura frame with corner brass lamps
  const s = 1.05;
  const g = 0.24;
  const wB = weight * 0.34;
  const zB = -0.15;
  // Top & bottom walls with central temple gates
  for (let sy = -1; sy <= 1; sy += 2) {
    const y = sy * s;
    pushSeg3D(buf, project, -s, y, zB, -g, y, zB, wB);
    pushSeg3D(buf, project, g, y, zB, s, y, zB, wB);
    pushSeg3D(buf, project, -g, y, zB, -g, y + sy * 0.08, zB, wB);
    pushSeg3D(buf, project, g, y, zB, g, y + sy * 0.08, zB, wB);
    pushSeg3D(buf, project, -g, y + sy * 0.08, zB, g, y + sy * 0.08, zB, wB);
  }
  for (let sx = -1; sx <= 1; sx += 2) {
    const x = sx * s;
    pushSeg3D(buf, project, x, -s, zB, x, -g, zB, wB);
    pushSeg3D(buf, project, x, g, zB, x, s, zB, wB);
    pushSeg3D(buf, project, x, -g, zB, x + sx * 0.08, -g, zB, wB);
    pushSeg3D(buf, project, x, g, zB, x + sx * 0.08, g, zB, wB);
    pushSeg3D(buf, project, x + sx * 0.08, -g, zB, x + sx * 0.08, g, zB, wB);
  }
}
