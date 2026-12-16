// Sukshma-sharira geometry: the Dhyanalinga and Linga Bhairavi as ENERGY BODIES, not as stone.
//
// "Subtle" (sukshma) here means razor-sharp, intricate and highest-dimensional, never faint.
// Every line carries a weight and a meaning. Three tiers of line weight:
//
//   TIER 1  sovereign channels   bundled 2-3 screen-parallel strands, w 1.0 - 1.65
//   TIER 2  functional currents  single crisp curves,                 w 0.55 - 0.88
//   TIER 3  higher-dim filigree  dense hairlines,                     w 0.20 - 0.42
//
// 1. DHYANALINGA (all seven chakras at their peak, 114 chakras in total)
//    Tier 1  Sushumna with its three sheaths (Brahma-nadi axis, twin Chitrini filaments, counter-wound
//            Vajra braid), continued above the crown into chakras 113 and 114.
//            Pingala (solar, right, buffer A) and Ida (lunar, left, buffer B): mirror-image circular
//            helices whose cylinders are tangent to the Sushumna. One full turn per chakra interval,
//            so each helix touches the axis exactly at every chakra.
//            Three Granthi knot rings (Brahma, Vishnu, Rudra): two-colour trefoil knots that bind
//            Ida, Pingala and Sushumna where the helices are widest.
//            Seven chakra yantras, each a true 3D solid with its own element and its own motion law.
//    Tier 2  The consecrated prolate ellipsoid (height : width = phi^2, centred on Anahata) with twelve
//            meridians and seven latitude rings, plus the five Pancha-Vayu currents.
//    Tier 3  Three nested Hopf tori (stereographic S^3 -> S^2 fibration, stretched to the body's
//            proportions) as the subtle koshas. Their limit fibres are the Sushumna itself and the
//            ellipsoid's equator. 16 fibres cross each of the 7 chakra horizons: 7 x 16 = 112 junctions
//            in the body, plus 2 above the crown = 114.
//
// 2. LINGA BHAIRAVI (three and a half chakras)
//    Muladhara, Swadhisthana, Manipuraka and only the downward Shakti half of Anahata, inside a
//    triangular flame body that circumscribes her flame-tipped ellipsoid seed. 3.5 x 16 = 56 junctions.
//    Nine-triangle yantra heart, and the three eyes as pure vesica yantras with radiant crown rays.
//
// Buffer A renders in the solar channel (gold, copper), buffer B in the lunar channel (sapphire, ether).

const TAU = Math.PI * 2;
const PI = Math.PI;
const PHI = (1 + Math.sqrt(5)) / 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Half-spread of a bundled chord in model units. Strands are offset in screen space, so a bundle
// reads as one thick line from every camera angle.
const BOLD3 = 0.0036;
const BOLD2 = 0.0021;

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

function writeSeg(buf, ax, ay, az, bx, by, bz, w) {
  const i = buf.segCount;
  if (i >= buf.maxSegs) return;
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

function pushSeg3D(buf, project, x1, y1, z1, x2, y2, z2, w) {
  if (!buf || buf.segCount >= buf.maxSegs || !(w > 0.004)) return;
  const p1 = project(x1, y1, z1);
  const ax = p1.x, ay = p1.y, az = p1.z;
  const p2 = project(x2, y2, z2);
  const bx = p2.x, by = p2.y, bz = p2.z;
  if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(az)
    || !Number.isFinite(bx) || !Number.isFinite(by) || !Number.isFinite(bz)) return;
  writeSeg(buf, ax, ay, az, bx, by, bz, w);
}

function pushCir3D(buf, project, cx, cy, cz, r, w) {
  if (!buf || buf.cirCount >= buf.maxCirs || !(r > 0.0008) || !(w > 0.004)) return;
  const p = project(cx, cy, cz);
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z) || !Number.isFinite(p.s)) return;
  const i = buf.cirCount;
  const o = i * 4;
  buf.cirBuf[o] = p.x;
  buf.cirBuf[o + 1] = p.y;
  buf.cirBuf[o + 2] = r * p.s;
  buf.cirBuf[o + 3] = w;
  buf.cirDepth[i] = p.z;
  buf.cirCount = i + 1;
}

// A pen draws polylines and projects every vertex once. `strands` > 1 lays that many parallel
// strands, offset perpendicular to the line on screen: that is what makes a channel thick.
function makePen(project) {
  let lx = 0, ly = 0, lz = 0, ls = 1, ok = false;

  function move(x, y, z) {
    const p = project(x, y, z);
    lx = p.x; ly = p.y; lz = p.z; ls = p.s;
    ok = Number.isFinite(lx) && Number.isFinite(ly) && Number.isFinite(lz) && Number.isFinite(ls);
  }

  function line(buf, x, y, z, w, strands = 1, spread = 0) {
    const p = project(x, y, z);
    const nx = p.x, ny = p.y, nz = p.z, ns = p.s;
    const fin = Number.isFinite(nx) && Number.isFinite(ny) && Number.isFinite(nz) && Number.isFinite(ns);
    if (ok && fin && buf && w > 0.004) {
      const dx = nx - lx, dy = ny - ly;
      const len = Math.sqrt(dx * dx + dy * dy);
      if (strands <= 1 || len < 1e-7) {
        writeSeg(buf, lx, ly, lz, nx, ny, nz, w);
      } else {
        const ox = -dy / len, oy = dx / len;
        for (let i = 0; i < strands; i++) {
          const o = (i / (strands - 1) - 0.5) * 2 * spread;
          const o1 = o * ls, o2 = o * ns;
          writeSeg(buf, lx + ox * o1, ly + oy * o1, lz, nx + ox * o2, ny + oy * o2, nz, w);
        }
      }
    }
    lx = nx; ly = ny; lz = nz; ls = ns; ok = fin;
  }

  return { move, line };
}

function edge(pen, buf, ax, ay, az, bx, by, bz, w, strands = 1, spread = 0) {
  pen.move(ax, ay, az);
  pen.line(buf, bx, by, bz, w, strands, spread);
}

function ringXZ(pen, buf, y, r, segs, w, phase = 0, strands = 1, spread = 0) {
  pen.move(Math.cos(phase) * r, y, Math.sin(phase) * r);
  for (let i = 1; i <= segs; i++) {
    const a = phase + (i / segs) * TAU;
    pen.line(buf, Math.cos(a) * r, y, Math.sin(a) * r, w, strands, spread);
  }
}

// Three-sided pyramid: horizontal base triangle plus three edges to an apex on the axis.
// Apex below the base gives the downward trikona, apex above gives the upward one.
function pyramid3(pen, buf, yBase, rBase, yApex, phase, w, strands = 1, spread = 0) {
  for (let i = 0; i < 3; i++) {
    const a0 = phase + (i / 3) * TAU, a1 = phase + ((i + 1) / 3) * TAU;
    const x0 = Math.cos(a0) * rBase, z0 = Math.sin(a0) * rBase;
    edge(pen, buf, x0, yBase, z0, Math.cos(a1) * rBase, yBase, Math.sin(a1) * rBase, w, strands, spread);
    edge(pen, buf, x0, yBase, z0, 0, yApex, 0, w, strands, spread);
  }
}

// Sculpted lotus ring in the horizontal plane. Options:
//   phase, lift (petal tips rise), sub (segments per petal side), strands/spread (bold outline),
//   pa (angular ease, below 1 pinches the tip), sharp (0 round lotus .. 1 flame spike),
//   veins (0, 1 or 2 per petal), veinBuf, veinW, arcStart/arcSpan (partial lotus),
//   ripAmp/ripFreq/ripPhase/ripY (a wave travelling through the petals).
const NO_OPTS = {};
function lotusXZ(pen, buf, y, rIn, rOut, petals, w, o = NO_OPTS) {
  const phase = o.phase || 0, lift = o.lift ?? 0.025, sub = o.sub || 4;
  const strands = o.strands || 1, spread = o.spread || 0;
  const pa = o.pa || 0.85, sharp = o.sharp || 0;
  const span = o.arcSpan || TAU, a00 = (o.arcStart || 0) + phase;
  const ripAmp = o.ripAmp || 0, ripFreq = o.ripFreq || 6, ripPhase = o.ripPhase || 0, ripY = o.ripY || 0;
  const veins = o.veins ?? 1, veinBuf = o.veinBuf || buf, veinW = (o.veinW ?? 0.55) * w;
  for (let p = 0; p < petals; p++) {
    const a0 = a00 + (p / petals) * span;
    const aMid = a00 + ((p + 0.5) / petals) * span;
    const a1 = a00 + ((p + 1) / petals) * span;
    for (let side = 0; side < 2; side++) {
      const aS = side ? a1 : a0;
      pen.move(Math.cos(aS) * rIn, y, Math.sin(aS) * rIn);
      for (let s = 1; s <= sub; s++) {
        const f = s / sub;
        const ang = aS + (aMid - aS) * Math.pow(f, pa);
        const round = Math.sin(f * PI * 0.5);
        const rr = round + (Math.pow(f, 1.45) - round) * sharp;
        const rip = ripAmp || ripY ? Math.sin(ang * ripFreq + ripPhase) * f : 0;
        const rad = (rIn + (rOut - rIn) * rr) * (1 + ripAmp * rip);
        const py = y + lift * Math.pow(f, 1.35) + ripY * rip;
        pen.line(buf, Math.cos(ang) * rad, py, Math.sin(ang) * rad, w, strands, spread);
      }
    }
    if (veins === 1) {
      const r0 = rIn + (rOut - rIn) * 0.10, r1 = rIn + (rOut - rIn) * 0.96;
      edge(pen, veinBuf, Math.cos(aMid) * r0, y, Math.sin(aMid) * r0,
        Math.cos(aMid) * r1, y + lift * 0.9, Math.sin(aMid) * r1, veinW);
    } else if (veins === 2) {
      const dA = (a1 - a0) * 0.19;
      const r0 = rIn * 1.015, r1 = rIn + (rOut - rIn) * 0.74;
      for (let v = -1; v <= 1; v += 2) {
        const av = aMid + v * dA, at = aMid + v * dA * 0.35;
        edge(pen, veinBuf, Math.cos(av) * r0, y, Math.sin(av) * r0,
          Math.cos(at) * r1, y + lift * 0.52, Math.sin(at) * r1, veinW);
      }
    }
  }
}

// Sculpted 3D Lotus Petal Ring in vertical XY sanctum plane (facing viewer at depth z!)
function pushLotusRingXY(buf, project, cy, z, rIn, rOut, petals, w, phase = 0, zCup = 0.025, arcStart = 0, arcSpan = TAU) {
  for (let p = 0; p < petals; p++) {
    const a0 = arcStart + (p / petals) * arcSpan + phase;
    const aMid = arcStart + ((p + 0.5) / petals) * arcSpan + phase;
    const a1 = arcStart + ((p + 1) / petals) * arcSpan + phase;
    const steps = 4;
    for (let k = 0; k < 2; k++) {
      const side = k ? a1 : a0;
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

function pushPolyXY(buf, project, cy, z, r, sides, w, phase = 0) {
  let px = 0, py = 0;
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * TAU + phase;
    const x = Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i > 0) pushSeg3D(buf, project, px, py, z, x, y, z, w);
    px = x; py = y;
  }
}

// Triangle in the frontal plane, as a bundled chord.
function triXY(pen, buf, cy, z, r, phase, w, strands = 1, spread = 0) {
  pen.move(Math.cos(phase) * r, cy + Math.sin(phase) * r, z);
  for (let i = 1; i <= 3; i++) {
    const a = phase + (i / 3) * TAU;
    pen.line(buf, Math.cos(a) * r, cy + Math.sin(a) * r, z, w, strands, spread);
  }
}

// Upturned lunar crescent as a 3D bowl: the same crescent in two crossed vertical planes,
// so it reads as a crescent from every side.
function crescentBowl(pen, buf, yHorn, R, d, rot, wOuter, wInner, strands, spread) {
  const r2 = Math.sqrt(R * R + d * d);
  const del = Math.atan2(d, R);
  for (let k = 0; k < 2; k++) {
    const a = rot + k * PI * 0.5;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let i = 0; i <= 16; i++) {
      const th = PI + (i / 16) * PI;
      const q = Math.cos(th) * R, yy = yHorn + Math.sin(th) * R;
      if (i === 0) pen.move(q * ca, yy, q * sa);
      else pen.line(buf, q * ca, yy, q * sa, wOuter, strands, spread);
    }
    for (let i = 0; i <= 16; i++) {
      const th = PI + del + (i / 16) * (PI - 2 * del);
      const q = Math.cos(th) * r2, yy = yHorn + d + Math.sin(th) * r2;
      if (i === 0) pen.move(q * ca, yy, q * sa);
      else pen.line(buf, q * ca, yy, q * sa, wInner);
    }
  }
}

// -------------------------------------------------------------------------
// Hopf tori. On S^3 = {(cos e * e^(i a), sin e * e^(i b))} the Hopf fibres are the circles a - b = const.
// Stereographic projection sends the torus e = const to a torus of revolution whose (1,1) curves are
// those fibres (Villarceau circles). The fibre over one pole of S^2 becomes the vertical axis, the
// fibre over the other pole becomes the unit circle around it. We stretch that torus to an ellipse
// cross-section (centre radius c, half-width a, half-height h) and taper it toward crown and root.
// Every map is axis-symmetric and smooth, so the fibres stay closed and pairwise linked.
// -------------------------------------------------------------------------
function makeShell(c, a, h, y0, tapUp, tapDn, tapH, tapPow = 2) {
  const sinEta = a / c;
  return { c, a, h, y0, sinEta, cosEta: Math.sqrt(1 - sinEta * sinEta), tapUp, tapDn, tapH, tapPow };
}

function shellTaper(sh, y) {
  const s = y - sh.y0;
  if (s >= 0) return 1 - sh.tapUp * Math.pow(Math.min(1, s / sh.tapH), sh.tapPow);
  const u = Math.min(1, -s / sh.tapH);
  return 1 - sh.tapDn * u * u;
}

const _P = new Float64Array(3);

// Point on a fibre: psi runs once around the cross-section (0 = outer equator, PI/2 = crown side).
// chi = +1 gives the Hopf fibration, chi = -1 its mirror image.
function shellPoint(sh, psi, alpha0, chi) {
  const cp = Math.cos(psi), sp = Math.sin(psi);
  const beta = Math.atan2(sh.sinEta + cp, sh.cosEta * sp);
  const y = sh.y0 + sh.h * sp;
  const rho = (sh.c + sh.a * cp) * shellTaper(sh, y);
  const al = alpha0 + chi * beta;
  _P[0] = Math.cos(al) * rho; _P[1] = y; _P[2] = Math.sin(al) * rho;
}

// Torus knot in the same Hopf coordinates: `ratio` = toroidal turns per poloidal turn.
function shellKnotPoint(sh, psiTotal, alpha0, chi, ratio) {
  const turns = Math.floor(psiTotal / TAU);
  const psi = psiTotal - turns * TAU;
  const cp = Math.cos(psi), sp = Math.sin(psi);
  let beta = Math.atan2(sh.sinEta + cp, sh.cosEta * sp);
  if (psi > PI && beta > 0) beta -= TAU;
  beta -= TAU * turns;
  const y = sh.y0 + sh.h * sp;
  const rho = (sh.c + sh.a * cp) * shellTaper(sh, y);
  const al = alpha0 + chi * ratio * beta;
  _P[0] = Math.cos(al) * rho; _P[1] = y; _P[2] = Math.sin(al) * rho;
}

// One closed fibre. The weight fades on the inner wall (the current turns subtle as it passes
// through the core) and carries a travelling pulse that shows the direction of flow.
function hopfFiber(pen, buf, sh, alpha0, chi, segs, w, fadeMin, flowAmp, flowK, flowPh) {
  for (let i = 0; i <= segs; i++) {
    const psi = (i / segs) * TAU;
    shellPoint(sh, psi, alpha0, chi);
    if (i === 0) pen.move(_P[0], _P[1], _P[2]);
    else {
      const outer = 0.5 + 0.5 * Math.cos(psi);
      const ww = w * (fadeMin + (1 - fadeMin) * outer) * (1 + flowAmp * Math.sin(psi * flowK + flowPh));
      pen.line(buf, _P[0], _P[1], _P[2], ww);
    }
  }
}

function hopfKnot(pen, buf, sh, alpha0, chi, p, q, segsPerLoop, w, fadeMin) {
  const n = q * segsPerLoop;
  const ratio = p / q;
  for (let i = 0; i <= n; i++) {
    const psiT = (i / n) * TAU * q;
    shellKnotPoint(sh, psiT, alpha0, chi, ratio);
    if (i === 0) pen.move(_P[0], _P[1], _P[2]);
    else pen.line(buf, _P[0], _P[1], _P[2], w * (fadeMin + (1 - fadeMin) * (0.5 + 0.5 * Math.cos(psiT))));
  }
}

// Solve a * (cosh(X / a) - 1) = H for the catenary parameter a.
function solveCatenary(X, H) {
  let lo = X / 18, hi = X * 60;
  for (let i = 0; i < 60; i++) {
    const m = Math.sqrt(lo * hi);
    if (m * (Math.cosh(X / m) - 1) > H) lo = m; else hi = m;
  }
  return Math.sqrt(lo * hi);
}

// =========================================================================
// 1. DHYANALINGA · the complete seven-chakra energy body
// =========================================================================
const CHAKRA_Y = [-0.56, -0.38, -0.18, 0.04, 0.26, 0.44, 0.62];
const SUSH_Y0 = -0.62;
const Y_113 = 0.72;
const Y_114 = 0.82;

// Consecrated ellipsoid: centred on Anahata, height : width = phi^2 (the proportion of the Dhyanalinga).
const ELL_CY = 0.04;
const ELL_A = 0.48;
const ELL_B = ELL_A / (PHI * PHI);
const ellR = (y) => {
  const k = (y - ELL_CY) / ELL_A;
  return ELL_B * Math.sqrt(Math.max(0, 1 - k * k));
};

// Three subtle koshas as nested Hopf tori around one centre circle. The subtler the sheath, the wider
// it reaches outside and the closer its inner wall runs to the Sushumna.
const KOSHA_Y0 = 0.03;
const KOSHA_PRANA = makeShell(0.29, 0.095, 0.56, KOSHA_Y0, 0.42, 0.36, 0.72);
const KOSHA_VIJNANA = makeShell(0.29, 0.160, 0.64, KOSHA_Y0, 0.42, 0.36, 0.72);
const KOSHA_ANANDA = makeShell(0.29, 0.225, 0.70, KOSHA_Y0, 0.42, 0.36, 0.72);

// Apana chains hang from the navel ring of the ellipsoid and pass under the root.
const APANA_X1 = ellR(CHAKRA_Y[2]);
const APANA_LOW1 = -0.64;
const APANA_A1 = solveCatenary(APANA_X1, CHAKRA_Y[2] - APANA_LOW1);
const APANA_X2 = 0.26;
const APANA_TOP2 = -0.22;
const APANA_LOW2 = -0.69;
const APANA_A2 = solveCatenary(APANA_X2, APANA_TOP2 - APANA_LOW2);

// Radius where the nadi spurs of each chakra start (the rim of its lotus).
const SPUR_R = [0.205, 0.225, 0.275, 0.305, 0.258, 0.30, 0.20];

export function bouwDhyanalinga3D(t, bufA, bufB, cam, opts = {}) {
  const amt = clamp(opts.pronunciation ?? 1.0, 0, 1);
  if (!(amt > 0.01) || !bufA) return;
  const B = bufB || bufA;
  const W = (opts.weight ?? 1.0) * (0.34 + 0.66 * Math.pow(amt, 0.72));
  if (!(W > 0.004)) return;
  // Level of detail follows the pronunciation: channels first, then currents, then filigree.
  const mid = clamp((amt - 0.12) / 0.26);
  const fine = clamp((amt - 0.28) / 0.30);
  const activeChakra = Math.max(1, Math.min(7, Math.round(opts.stutiChakra || 4)));
  const project = makeProjector(cam, opts);
  const pen = makePen(project);
  const breath = 1 + 0.007 * Math.sin(t * 0.46);

  const pulseOf = (c) => ((c + 1) === activeChakra
    ? 1.20 + 0.20 * Math.sin(t * 2.2)
    : 0.95 + 0.07 * Math.sin(t * 0.9 - c * 0.7));

  // ---------------------------------------------------------------------
  // TIER 1a · SUSHUMNA with its three sheaths, root to chakra 114 (solar buffer)
  // ---------------------------------------------------------------------
  // Brahma-nadi: the innermost, perfectly straight axis. It alone continues to chakra 114.
  pen.move(0, SUSH_Y0, 0);
  for (let i = 1; i <= 30; i++) {
    const y = SUSH_Y0 + (Y_114 - SUSH_Y0) * (i / 30);
    const above = clamp((y - CHAKRA_Y[6]) / (Y_114 - CHAKRA_Y[6]));
    pen.line(bufA, 0, y, 0, W * (0.94 - 0.42 * above));
  }
  // Chitrini: twin filaments flanking the axis, ending in chakra 113.
  pen.move(0, SUSH_Y0, 0);
  for (let i = 1; i <= 28; i++) {
    const y = SUSH_Y0 + (Y_113 - SUSH_Y0) * (i / 28);
    const above = clamp((y - CHAKRA_Y[6]) / (Y_113 - CHAKRA_Y[6]));
    pen.line(bufA, 0, y, 0, W * (0.62 - 0.30 * above), 2, 0.0034 * (1 - 0.55 * above));
  }
  // Vajra: the outer sheath, two counter-wound helices that braid a diamond lattice up to the crown.
  for (let dir = -1; dir <= 1; dir += 2) {
    for (let i = 0; i <= 72; i++) {
      const f = i / 72;
      const y = SUSH_Y0 + (CHAKRA_Y[6] - SUSH_Y0) * f;
      const a = dir * (f * 9 * TAU + t * 0.21);
      const r = 0.0135 * (1 - 0.35 * f * f * f);
      if (i === 0) pen.move(Math.cos(a) * r, y, Math.sin(a) * r);
      else pen.line(bufA, Math.cos(a) * r, y, Math.sin(a) * r, W * 0.50);
    }
  }

  // ---------------------------------------------------------------------
  // TIER 1b · PINGALA (solar, right, A) and IDA (lunar, left, B)
  // Mirror-image helices tangent to the Sushumna: they kiss the axis at every chakra.
  // Bold from Muladhara to Ajna, where the three rivers meet; a last thinning turn dissolves in the crown.
  // ---------------------------------------------------------------------
  for (let n = 0; n < 6; n++) {
    const ya = CHAKRA_Y[n], len = CHAKRA_Y[n + 1] - ya;
    const rad = 0.25 * len;
    const last = n === 5;
    for (let side = 0; side < 2; side++) {
      const sx = side === 0 ? 1 : -1;
      const buf = side === 0 ? bufA : B;
      pen.move(0, ya, 0);
      for (let s = 1; s <= 20; s++) {
        const f = s / 20;
        const a = f * TAU;
        // Pingala's pulse rises, Ida's pulse descends.
        const flow = 1 + 0.14 * Math.sin((n + f) * 5.0 - sx * t * 1.3);
        const wN = last ? (0.56 - 0.34 * f) : 0.78;
        pen.line(buf, sx * rad * (1 - Math.cos(a)), ya + len * f, rad * Math.sin(a),
          W * wN * flow, last ? 1 : 2, last ? 0 : BOLD2);
      }
    }
  }

  // ---------------------------------------------------------------------
  // TIER 1c · THE THREE GRANTHIS: trefoil knot rings through the widest point of both helices
  // Brahma-granthi between root and sacral, Vishnu-granthi under the heart, Rudra-granthi under the brow.
  // ---------------------------------------------------------------------
  {
    const lobes = [0, 2, 4];
    const rots = [0.012 * t, 0.05 * t, -0.05 * t];
    for (let g = 0; g < 3; g++) {
      const n = lobes[g];
      const yg = (CHAKRA_Y[n] + CHAKRA_Y[n + 1]) * 0.5;
      const R = 0.5 * (CHAKRA_Y[n + 1] - CHAKRA_Y[n]);
      const r = 0.0135;
      const wG = W * (1.02 + 0.10 * Math.sin(t * 0.7 + g * 2.1));
      for (let m = 0; m < 2; m++) {
        const buf = m === 0 ? bufA : B;
        const hand = m === 0 ? 1 : -1;
        for (let i = 0; i <= 48; i++) {
          const u = (i / 48) * TAU;
          const th = 2 * u + rots[g];
          const ph = hand * 3 * u + (m ? PI : 0);
          const rho = R + r * Math.cos(ph);
          const y = yg + r * 1.25 * Math.sin(ph);
          if (i === 0) pen.move(Math.cos(th) * rho, y, Math.sin(th) * rho);
          else pen.line(buf, Math.cos(th) * rho, y, Math.sin(th) * rho, wG, 2, BOLD2);
        }
      }
    }
  }

  // ---------------------------------------------------------------------
  // TIER 1d · THE SEVEN CHAKRA YANTRAS, each with its element and its own motion law
  // ---------------------------------------------------------------------
  const petalW = 0.45 + 0.55 * mid;

  // 1 · MULADHARA · earth · immovable stillness
  {
    const y = CHAKRA_Y[0], cw = W * pulseOf(0), spin = 0.012 * t;
    // Prithvi cube
    const s = 0.072;
    const c0 = Math.cos(spin + PI * 0.25) * s * Math.SQRT2, s0 = Math.sin(spin + PI * 0.25) * s * Math.SQRT2;
    for (let i = 0; i < 4; i++) {
      // corner i and the next corner, by quarter turns of (c0, s0)
      const ax = i === 0 ? c0 : i === 1 ? -s0 : i === 2 ? -c0 : s0;
      const az = i === 0 ? s0 : i === 1 ? c0 : i === 2 ? -s0 : -c0;
      const bx = -az, bz = ax;
      edge(pen, bufA, ax, y - s, az, bx, y - s, bz, cw * 1.25, 2, BOLD2);
      edge(pen, bufA, ax, y + s, az, bx, y + s, bz, cw * 1.25, 2, BOLD2);
      edge(pen, bufA, ax, y - s, az, ax, y + s, az, cw * 1.25, 2, BOLD2);
    }
    // Bhupura: the earth square on the ground plane
    ringXZ(pen, bufA, y, 0.135 * Math.SQRT2, 4, cw * 1.0, spin + PI * 0.25, 2, BOLD2);
    // Downward root trikona, seat of the sleeping force
    pyramid3(pen, B, y + 0.045, 0.060, y - 0.066, -PI * 0.5 + spin, cw * 1.12, 2, BOLD2);
    // Kundalini: three and a half coils around the seed
    for (let i = 0; i <= 42; i++) {
      const f = i / 42;
      const a = f * 3.5 * TAU + spin;
      const r = 0.034 * (1 - 0.78 * f);
      const yy = y - 0.05 + 0.085 * f;
      if (i === 0) pen.move(Math.cos(a) * r, yy, Math.sin(a) * r);
      else pen.line(B, Math.cos(a) * r, yy, Math.sin(a) * r, cw * 0.62);
    }
    // Four sculpted petals
    lotusXZ(pen, bufA, y, 0.10, SPUR_R[0], 4, cw * 1.0 * petalW,
      { phase: spin, lift: 0.02, sub: 6, strands: 2, spread: BOLD2, veinBuf: B, veinW: 0.6 });
    pushCir3D(bufA, project, 0, y, 0, 0.013, cw * 1.1);
  }

  // 2 · SWADHISTHANA · water · a ripple travels through everything
  {
    const y = CHAKRA_Y[1], cw = W * pulseOf(1), rp = t * 0.8;
    for (let ring = 0; ring < 2; ring++) {
      const r0 = ring === 0 ? 0.118 : 0.142;
      const ph = ring === 0 ? rp : -rp;
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * TAU;
        const wave = Math.sin(a * 6 + ph);
        const r = r0 * (1 + 0.04 * wave);
        const yy = y + 0.006 * wave;
        if (i === 0) pen.move(Math.cos(a) * r, yy, Math.sin(a) * r);
        else if (ring === 0) pen.line(B, Math.cos(a) * r, yy, Math.sin(a) * r, cw * 1.12, 2, BOLD2);
        else pen.line(B, Math.cos(a) * r, yy, Math.sin(a) * r, cw * 0.72);
      }
    }
    crescentBowl(pen, B, y + 0.022 + 0.004 * Math.sin(rp), 0.085, 0.05, 0.05 * Math.sin(t * 0.31),
      cw * 1.2, cw * 0.9, 2, BOLD2);
    lotusXZ(pen, B, y, 0.150, SPUR_R[1], 6, cw * 0.95 * petalW,
      { phase: 0.02 * Math.sin(t * 0.4), lift: 0.022, sub: 6, veinBuf: bufA, veinW: 0.55,
        ripAmp: 0.06, ripFreq: 6, ripPhase: rp, ripY: 0.010 });
    pushCir3D(B, project, 0, y, 0, 0.012, cw * 1.05);
  }

  // 3 · MANIPURAKA · fire · brisk solar rotation
  {
    const y = CHAKRA_Y[2], cw = W * pulseOf(2), spin = 0.08 * t;
    const ph = -PI * 0.5 + spin;
    // Double-bevelled downward fire trikona
    pyramid3(pen, bufA, y + 0.055, 0.118, y - 0.110, ph, cw * 1.36, 3, BOLD3);
    pyramid3(pen, bufA, y + 0.040, 0.076, y - 0.068, ph, cw * 0.85);
    // The three T-gates of the fire yantra
    for (let i = 0; i < 3; i++) {
      const am = ph + ((i + 0.5) / 3) * TAU;
      const cm = Math.cos(am), sm = Math.sin(am);
      const r0 = 0.059, r1 = 0.088;
      edge(pen, bufA, cm * r0, y + 0.055, sm * r0, cm * r1, y + 0.055, sm * r1, cw * 0.82);
      edge(pen, bufA, cm * r1 + sm * 0.02, y + 0.055, sm * r1 - cm * 0.02,
        cm * r1 - sm * 0.02, y + 0.055, sm * r1 + cm * 0.02, cw * 0.82);
    }
    ringXZ(pen, bufA, y, 0.150, 40, cw * 0.70, spin);
    lotusXZ(pen, bufA, y, ellR(y) * 1.03, SPUR_R[2], 10, cw * 1.05 * petalW,
      { phase: spin, lift: 0.03, sub: 5, pa: 0.62, sharp: 0.7, veinW: 0.5 });
    pushCir3D(bufA, project, 0, y, 0, 0.014, cw * 1.2);
  }

  // 4 · ANAHATA · air · Shiva and Shakti counter-rotate in exact symmetry
  {
    const y = CHAKRA_Y[3], cw = W * pulseOf(3), rot = 0.05 * t;
    const R = 0.118, rb = R * Math.sqrt(8) / 3;
    // Merkaba: upward tetrahedron (Shiva, solar) and downward tetrahedron (Shakti, lunar)
    pyramid3(pen, bufA, y - R / 3, rb, y + R, PI * 0.5 + rot, cw * 1.32, 3, BOLD3);
    pyramid3(pen, B, y + R / 3, rb, y - R, -PI * 0.5 - rot, cw * 1.32, 3, BOLD3);
    // Shatkona on the equator of the ellipsoid
    const re = ellR(y) * breath;
    ringXZ(pen, bufA, y, re, 3, cw * 0.82, PI * 0.5 + rot);
    ringXZ(pen, B, y, re, 3, cw * 0.82, -PI * 0.5 - rot);
    // Twelve double-veined petals
    lotusXZ(pen, B, y, re * 1.04, SPUR_R[3], 12, cw * 0.95 * petalW,
      { phase: 0.006 * t, lift: 0.03, sub: 5, veins: 2, veinBuf: bufA, veinW: 0.58 });
    pushCir3D(bufA, project, 0, y, 0, 0.015, cw * 1.25);
  }

  // 5 · VISHUDDHI · ether · resonance, standing waves
  {
    const y = CHAKRA_Y[4], cw = W * pulseOf(4);
    // Akasha sphere: three great circles
    const rs = 0.058;
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i <= 28; i++) {
        const a = (i / 28) * TAU;
        const c = Math.cos(a) * rs, s = Math.sin(a) * rs;
        const x = k === 2 ? 0 : c, yy = k === 0 ? y : y + s, z = k === 0 ? s : k === 1 ? 0 : c;
        if (i === 0) pen.move(x, yy, z);
        else pen.line(B, x, yy, z, cw * 1.08);
      }
    }
    // Inverted ether triangle that holds the sphere
    pyramid3(pen, bufA, y + 0.052, 0.126, y - 0.108, -PI * 0.5 - 0.02 * t, cw * 0.90);
    // Sixteen fine acoustic petals
    lotusXZ(pen, B, y, ellR(y) * 1.03, SPUR_R[4], 16, cw * 0.58 * petalW,
      { phase: -0.008 * t, lift: 0.018, sub: 4, veinW: 0.5 });
    // Expanding rings that carry a standing wave: sixteen fixed nodes, breathing antinodes
    if (mid > 0.02) {
      const sw = Math.cos(t * 1.7);
      for (let k = 0; k < 4; k++) {
        const ph = (t * 0.07 + k / 4) % 1;
        const r0 = 0.07 + ph * 0.21;
        const wr = cw * 0.62 * Math.sin(ph * PI) * mid;
        if (!(wr > 0.004)) continue;
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * TAU;
          const r = r0 * (1 + 0.035 * Math.sin(a * 16) * sw);
          if (i === 0) pen.move(Math.cos(a) * r, y, Math.sin(a) * r);
          else pen.line(B, Math.cos(a) * r, y, Math.sin(a) * r, wr);
        }
      }
    }
    pushCir3D(B, project, 0, y, 0, 0.013, cw * 1.15);
  }

  // 6 · AJNA · light · two wings of one infinity, right wing solar, left wing lunar
  {
    const y = CHAKRA_Y[5], cw = W * pulseOf(5);
    const see = 1 + 0.05 * Math.sin(t * 0.52);
    for (let pass = 0; pass < 3; pass++) {
      // pass 0: bold frontal lemniscate, pass 1: horizontal lemniscate, pass 2: inner vein
      const a = (pass === 2 ? 0.19 : 0.30) * see;
      const wv = pass === 0 ? 1.25 : pass === 1 ? 0.80 : 0.36;
      for (let wing = 0; wing < 2; wing++) {
        const sx = wing === 0 ? 1 : -1;
        const buf = wing === 0 ? bufA : B;
        for (let i = 0; i <= 28; i++) {
          const ph = -PI * 0.5 + (i / 28) * PI;
          const sp = Math.sin(ph), cp = Math.cos(ph);
          const den = 1 + sp * sp;
          const x = a * cp / den, q = a * sp * cp / den;
          const lift = 0.05 * (x / a) * (x / a);
          const px = sx * x;
          const py = pass === 1 ? y + lift : y + q + lift;
          const pz = pass === 1 ? q : 0;
          if (i === 0) pen.move(px, py, pz);
          else if (pass === 0) pen.line(buf, px, py, pz, cw * wv, 3, BOLD3);
          else pen.line(buf, px, py, pz, cw * wv);
        }
      }
    }
    // Bindu diamond: a piercing vertical octahedron
    const hw = 0.026, hh = 0.052;
    for (let i = 0; i < 4; i++) {
      const a0 = (i / 4) * TAU + 0.11 * t, a1 = ((i + 1) / 4) * TAU + 0.11 * t;
      const x0 = Math.cos(a0) * hw, z0 = Math.sin(a0) * hw;
      edge(pen, bufA, x0, y, z0, Math.cos(a1) * hw, y, Math.sin(a1) * hw, cw * 1.4, 2, BOLD2);
      edge(pen, bufA, x0, y, z0, 0, y + hh, 0, cw * 1.4, 2, BOLD2);
      edge(pen, bufA, x0, y, z0, 0, y - hh, 0, cw * 1.4, 2, BOLD2);
    }
    // Rudra seal: the circle with the downward triangle
    ringXZ(pen, B, y, 0.078, 32, cw * 0.82);
    pyramid3(pen, B, y + 0.03, 0.074, y - 0.062, -PI * 0.5, cw * 0.88);
    pushCir3D(bufA, project, 0, y, 0, 0.011, cw * 1.5);
  }

  // 7 · SAHASRARA · beyond dimension · a crown that doubles at every tier: 12, 24, 48
  {
    const y = CHAKRA_Y[6], cw = W * pulseOf(6);
    const bloom = 1 + 0.08 * Math.sin(t * 0.31);
    lotusXZ(pen, bufA, y, 0.030, 0.150, 12, cw * 1.22,
      { phase: 0.02 * t, lift: 0.11 * bloom, sub: 5, strands: 2, spread: BOLD2, veinBuf: B, veinW: 0.6 });
    lotusXZ(pen, B, y, 0.090, 0.240, 24, cw * 0.74 * petalW,
      { phase: -0.014 * t, lift: 0.07 * bloom, sub: 4, veinW: 0.5 });
    if (mid > 0.02) {
      lotusXZ(pen, bufA, y, 0.160, 0.335, 48, cw * 0.36 * mid,
        { phase: 0.009 * t, lift: 0.035 * bloom, sub: 3, veinBuf: B, veinW: 0.8 });
    }
    pushCir3D(bufA, project, 0, y, 0, 0.016, cw * 1.3);
    // Chakras 113 and 114: two bindu rings floating above the body
    const hover = 0.004 * Math.sin(t * 0.37);
    ringXZ(pen, bufA, Y_113 + hover, 0.055, 28, W * 1.10, 0.03 * t, 2, BOLD2);
    ringXZ(pen, B, Y_113 + hover, 0.076, 28, W * 0.34 * (0.4 + 0.6 * fine), -0.02 * t);
    pushCir3D(bufA, project, 0, Y_113 + hover, 0, 0.012, W * 1.35);
    ringXZ(pen, B, Y_114 - hover, 0.034, 24, W * 1.0, -0.03 * t, 2, BOLD2);
    ringXZ(pen, bufA, Y_114 - hover, 0.050, 24, W * 0.32 * (0.4 + 0.6 * fine), 0.02 * t);
    pushCir3D(B, project, 0, Y_114 - hover, 0, 0.010, W * 1.35);
  }

  // ---------------------------------------------------------------------
  // TIER 2a · THE CONSECRATED ELLIPSOID, the vessel inside the energy body (solar buffer)
  // ---------------------------------------------------------------------
  {
    const wE = W * (0.50 + 0.22 * amt);
    for (let m = 0; m < 12; m++) {
      const th = (m / 12) * TAU + t * 0.018;
      const ct = Math.cos(th), st = Math.sin(th);
      const wm = wE * (m % 2 === 0 ? 1.12 : 0.80);
      for (let s = 0; s <= 24; s++) {
        const lat = -PI * 0.5 + (s / 24) * PI;
        const r = ELL_B * Math.cos(lat) * breath;
        const y = ELL_CY + ELL_A * Math.sin(lat);
        if (s === 0) pen.move(ct * r, y, st * r);
        else pen.line(bufA, ct * r, y, st * r, wm);
      }
    }
    // Seven latitude rings: the five inner chakra horizons cut the vessel at their own height,
    // root and crown seat it at the two poles.
    for (let c = 0; c < 7; c++) {
      const yr = c === 0 ? ELL_CY - ELL_A * 0.955 : c === 6 ? ELL_CY + ELL_A * 0.955 : CHAKRA_Y[c];
      const r = ellR(yr) * breath * 1.004;
      ringXZ(pen, bufA, yr, r, c === 0 || c === 6 ? 24 : 40, wE * 1.22 * pulseOf(c), t * 0.018);
    }
  }

  // ---------------------------------------------------------------------
  // TIER 2b · PANCHA-VAYU, the five functional currents
  // ---------------------------------------------------------------------
  if (mid > 0.02) {
    const wV = W * mid;

    // PRANA · from the heart ring inward and upward into the throat (solar)
    for (let k = 0; k < 3; k++) {
      const a0 = (k / 3) * TAU + t * 0.22;
      for (let i = 0; i <= 36; i++) {
        const f = i / 36;
        const r = ellR(CHAKRA_Y[3]) * Math.pow(1 - f, 1.15);
        const a = a0 + f * 2.2 * PI;
        const y = CHAKRA_Y[3] + (CHAKRA_Y[4] - CHAKRA_Y[3]) * Math.pow(f, 0.9);
        if (i === 0) pen.move(Math.cos(a) * r, y, Math.sin(a) * r);
        else pen.line(bufA, Math.cos(a) * r, y, Math.sin(a) * r, wV * 0.78 * (1 + 0.2 * Math.sin(f * 9 - t * 1.6)));
      }
    }

    // APANA · catenary chains hanging from the navel, grounding under the root (lunar)
    for (let fam = 0; fam < 2; fam++) {
      const X = fam === 0 ? APANA_X1 : APANA_X2;
      const a = fam === 0 ? APANA_A1 : APANA_A2;
      const low = fam === 0 ? APANA_LOW1 : APANA_LOW2;
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * PI + (fam ? PI / 8 : 0) - t * 0.01;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        for (let i = 0; i <= 32; i++) {
          const x = X * Math.sin((i / 32 * 2 - 1) * PI * 0.5);
          const y = low + a * (Math.cosh(x / a) - 1);
          if (i === 0) pen.move(x * ca, y, x * sa);
          else pen.line(B, x * ca, y, x * sa, wV * (fam ? 0.56 : 0.70) * (1 + 0.2 * Math.sin(y * 26 + t * 1.5)));
        }
      }
    }

    // SAMANA · lateral spirals converging on the navel (solar)
    for (let k = 0; k < 5; k++) {
      const a0 = (k / 5) * TAU - t * 0.26;
      for (let i = 0; i <= 24; i++) {
        const f = i / 24;
        const r = 0.268 * Math.pow(0.11, f);
        const a = a0 - f * 1.7 * PI;
        if (i === 0) pen.move(Math.cos(a) * r, CHAKRA_Y[2], Math.sin(a) * r);
        else pen.line(bufA, Math.cos(a) * r, CHAKRA_Y[2], Math.sin(a) * r, wV * 0.72 * (1 + 0.2 * Math.sin(f * 8 + t * 1.8)));
      }
    }

    // UDANA · two families of hyperboloid rulings rising from the throat through the crown
    for (let fam = 0; fam < 2; fam++) {
      const buf = fam === 0 ? bufA : B;
      const kap = fam === 0 ? 0.443 : -0.443;
      for (let k = 0; k < 10; k++) {
        const ph = (k / 10) * TAU + (fam === 0 ? 1 : -1) * t * 0.04;
        const cph = Math.cos(ph), sph = Math.sin(ph);
        for (let i = 0; i <= 6; i++) {
          const s = -0.04 + (i / 6) * 0.48;
          const x = 0.045 * cph - kap * s * sph;
          const z = 0.045 * sph + kap * s * cph;
          const y = 0.30 + s;
          if (i === 0) pen.move(x, y, z);
          else pen.line(buf, x, y, z, wV * 0.60 * (1 + 0.22 * Math.sin(s * 15 - t * 1.9)) * (1 - 0.45 * (i / 6)));
        }
      }
    }

    // VYANA · the all-pervading Hopf circulation: out of the crown, around the whole body,
    // into the root and up through the core (solar)
    for (let j = 0; j < 8; j++) {
      hopfFiber(pen, bufA, KOSHA_ANANDA, (j / 8) * TAU + t * 0.016, 1, 60,
        wV * 0.66, 0.24, 0.22, 3, t * 0.9 + j * 0.8);
    }
  }

  // ---------------------------------------------------------------------
  // TIER 3 · KOSHA FILIGREE, 72,000 NADIS AND THE 114 JUNCTIONS
  // ---------------------------------------------------------------------
  if (fine > 0.02) {
    const wF = W * fine;

    // Anandamaya: the mirror fibration, counter-rotating against Vyana into a diamond lattice (lunar)
    for (let j = 0; j < 8; j++) {
      hopfFiber(pen, B, KOSHA_ANANDA, (j / 8) * TAU - t * 0.016, -1, 60, wF * 0.34, 0.30, 0.15, 3, -t * 0.7 + j);
    }

    // Vijnanamaya: sixteen Hopf fibres, the carriers of the junctions
    const drift = t * 0.021;
    for (let j = 0; j < 16; j++) {
      hopfFiber(pen, j % 2 ? bufA : B, KOSHA_VIJNANA, (j / 16) * TAU + drift, 1, 52, wF * 0.32, 0.30, 0.12, 2, t * 0.6 + j);
    }

    // Pranamaya: one unbroken golden nadi and its mirror, winding 8 : 13 (a Fibonacci torus knot)
    hopfKnot(pen, bufA, KOSHA_PRANA, t * 0.012, 1, 8, 13, 30, wF * 0.30, 0.45);
    hopfKnot(pen, B, KOSHA_PRANA, -t * 0.012, -1, 8, 13, 30, wF * 0.30, 0.45);

    // The seven chakra horizons, their sixteen junctions each, and the nadi spurs that tie
    // every junction back to the rim of its lotus.
    for (let c = 0; c < 7; c++) {
      const yc = CHAKRA_Y[c];
      const psi = Math.asin(clamp((yc - KOSHA_VIJNANA.y0) / KOSHA_VIJNANA.h, -1, 1));
      const rho = (KOSHA_VIJNANA.c + KOSHA_VIJNANA.a * Math.cos(psi)) * shellTaper(KOSHA_VIJNANA, yc);
      const pk = pulseOf(c);
      ringXZ(pen, B, yc, rho, 40, wF * 0.25 * pk);
      const k = SPUR_R[c] / rho;
      for (let j = 0; j < 16; j++) {
        shellPoint(KOSHA_VIJNANA, psi, (j / 16) * TAU + drift, 1);
        const jx = _P[0], jz = _P[2];
        pushCir3D(j % 2 ? bufA : B, project, jx, yc, jz, 0.0066, wF * 0.95 * pk);
        const m = (1 + k) * 0.5;
        pen.move(jx * k, yc, jz * k);
        pen.line(bufA, jx * m, yc + 0.009, jz * m, wF * 0.24);
        pen.line(bufA, jx, yc, jz, wF * 0.24);
      }
    }
  }
}

// =========================================================================
// 2. LINGA BHAIRAVI · the three-and-a-half-chakra Shakti energy body
// =========================================================================
const DEVI_Y = [-0.46, -0.25, -0.03, 0.19];
const DEVI_BOT = -0.52;
const DEVI_TIP = 0.66;
// Flame-tipped seed: full at the navel, drawn out into a point.
const deviR = (y) => {
  const u = clamp((y - DEVI_BOT) / (DEVI_TIP - DEVI_BOT), 0.001, 0.999);
  const lobe = Math.sin(Math.pow(u, 0.76) * PI);
  return 0.168 * Math.pow(Math.max(0.0001, lobe), 0.70) * (1.0 - 0.30 * u);
};
// Her toroidal body: wide and grounded below, drawn into a flame above.
const DEVI_Y0 = -0.06;
const DEVI_INNER = makeShell(0.27, 0.085, 0.50, DEVI_Y0, 0.66, 0.18, 0.62, 1.5);
const DEVI_BODY = makeShell(0.27, 0.170, 0.58, DEVI_Y0, 0.66, 0.18, 0.62, 1.5);
const DEVI_AURA = makeShell(0.27, 0.235, 0.64, DEVI_Y0, 0.66, 0.18, 0.62, 1.5);
const DEVI_SPUR = [0.21, 0.24, 0.30, 0.26];

export function bouwLingaBhairavi3D(t, bufA, bufB, cam, opts = {}) {
  const amt = clamp(opts.pronunciation ?? 1.0, 0, 1);
  if (!(amt > 0.01) || !bufA) return;
  const B = bufB || bufA;
  const W = (opts.weight ?? 1.0) * (0.34 + 0.66 * Math.pow(amt, 0.72));
  if (!(W > 0.004)) return;
  const mid = clamp((amt - 0.12) / 0.26);
  const fine = clamp((amt - 0.28) / 0.30);
  const project = makeProjector(cam, opts);
  const pen = makePen(project);
  const pulse = 1 + 0.014 * Math.sin(t * 1.85);
  const sway = 0.05 * Math.sin(t * 0.24);
  const petalW = 0.45 + 0.55 * mid;
  const fierce = (c) => 0.94 + 0.14 * Math.sin(t * 2.1 - c * 1.1);

  // ---------------------------------------------------------------------
  // TIER 1a · THE SHAKTI AXIS: bold up to the half heart, a single flame beyond it
  // ---------------------------------------------------------------------
  pen.move(0, DEVI_BOT - 0.04, 0);
  for (let i = 1; i <= 20; i++) {
    pen.line(bufA, 0, DEVI_BOT - 0.04 + (DEVI_Y[3] - DEVI_BOT + 0.04) * (i / 20), 0, W * 0.86, 2, BOLD2);
  }
  for (let i = 1; i <= 14; i++) {
    const f = i / 14;
    const y = DEVI_Y[3] + (DEVI_TIP - DEVI_Y[3]) * f;
    pen.line(bufA, 0.006 * Math.sin(f * 9 + t * 2.4) * f, y, 0, W * (0.78 - 0.42 * f));
  }

  // ---------------------------------------------------------------------
  // TIER 1b · THE TRIKONA FLAME BODY: three bold edges whose triangle circumscribes the seed.
  // The flat face looks forward and carries the three eyes.
  // ---------------------------------------------------------------------
  const triA = -PI * 0.5 + sway;
  for (let e = 0; e < 3; e++) {
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      const y = DEVI_BOT + (DEVI_TIP - DEVI_BOT) * u;
      const r = 2 * deviR(y) * pulse;
      // the edges curl into the flame tip
      const u3 = u * u * u;
      const a = triA + (e / 3) * TAU + 1.2 * u3 * u3 + 0.05 * Math.sin(t * 1.3 + u * 5) * u3;
      if (i === 0) pen.move(Math.cos(a) * r, y, Math.sin(a) * r);
      else pen.line(bufA, Math.cos(a) * r, y, Math.sin(a) * r, W * (1.14 - 0.3 * u), 2, BOLD2);
    }
  }

  // ---------------------------------------------------------------------
  // TIER 1c · HER THREE AND A HALF CHAKRAS
  // ---------------------------------------------------------------------
  // Each full chakra is sealed by a bold Shakti triangle: the cross-section of the flame body.
  for (let c = 0; c < 3; c++) {
    const y = DEVI_Y[c];
    ringXZ(pen, bufA, y, 2 * deviR(y) * pulse, 3, W * 1.26 * fierce(c), triA, 3, BOLD3);
  }

  // MULADHARA · earth
  {
    const y = DEVI_Y[0], cw = W * fierce(0);
    ringXZ(pen, bufA, y, 0.105, 4, cw * 1.05, PI * 0.25 + sway, 2, BOLD2);
    // Kundalini: three and a half coils
    for (let i = 0; i <= 42; i++) {
      const f = i / 42;
      const a = f * 3.5 * TAU - t * 0.05;
      const r = 0.040 * (1 - 0.78 * f);
      const yy = y - 0.045 + 0.09 * f;
      if (i === 0) pen.move(Math.cos(a) * r, yy, Math.sin(a) * r);
      else pen.line(B, Math.cos(a) * r, yy, Math.sin(a) * r, cw * 0.66);
    }
    lotusXZ(pen, B, y, 0.11, DEVI_SPUR[0], 4, cw * 0.95 * petalW,
      { phase: sway, lift: 0.02, sub: 6, veinBuf: bufA, veinW: 0.6 });
    pushCir3D(bufA, project, 0, y, 0, 0.013, cw * 1.15);
  }

  // SWADHISTHANA · water
  {
    const y = DEVI_Y[1], cw = W * fierce(1), rp = t * 1.1;
    crescentBowl(pen, B, y + 0.03, 0.095, 0.055, sway, cw * 1.2, cw * 0.9, 2, BOLD2);
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * TAU;
      const wave = Math.sin(a * 6 + rp);
      const r = 0.135 * (1 + 0.045 * wave);
      if (i === 0) pen.move(Math.cos(a) * r, y + 0.007 * wave, Math.sin(a) * r);
      else pen.line(B, Math.cos(a) * r, y + 0.007 * wave, Math.sin(a) * r, cw * 0.80);
    }
    lotusXZ(pen, B, y, 0.150, DEVI_SPUR[1], 6, cw * 0.90 * petalW,
      { phase: sway, lift: 0.024, sub: 6, veinBuf: bufA, veinW: 0.55,
        ripAmp: 0.06, ripFreq: 6, ripPhase: rp, ripY: 0.010 });
    pushCir3D(B, project, 0, y, 0, 0.012, cw * 1.1);
  }

  // MANIPURAKA · fire, her fiercest centre
  {
    const y = DEVI_Y[2], cw = W * fierce(2), spin = 0.09 * t;
    const ph = -PI * 0.5 + spin;
    pyramid3(pen, bufA, y + 0.06, 0.125, y - 0.118, ph, cw * 1.42, 3, BOLD3);
    pyramid3(pen, bufA, y + 0.044, 0.080, y - 0.072, ph, cw * 0.88);
    lotusXZ(pen, bufA, y, 0.175, DEVI_SPUR[2], 10, cw * 1.08 * petalW,
      { phase: spin, lift: 0.036, sub: 5, pa: 0.6, sharp: 0.8, veinW: 0.5 });
    pushCir3D(bufA, project, 0, y, 0, 0.015, cw * 1.3);
  }

  // HALF OF ANAHATA · only the downward Shakti tetrahedron, only half of the twelve petals
  {
    const y = DEVI_Y[3], cw = W * fierce(3);
    const R = 0.125, rb = R * Math.sqrt(8) / 3;
    pyramid3(pen, bufA, y + R / 3, rb, y - R, triA, cw * 1.38, 3, BOLD3);
    // half a horizon ring, open at the back
    const rr = 2 * deviR(y) * pulse * 0.72;
    for (let i = 0; i <= 20; i++) {
      const a = sway + (i / 20) * PI;
      if (i === 0) pen.move(Math.cos(a) * rr, y, Math.sin(a) * rr);
      else pen.line(B, Math.cos(a) * rr, y, Math.sin(a) * rr, cw * 0.82);
    }
    lotusXZ(pen, B, y, rr * 1.04, DEVI_SPUR[3], 6, cw * 0.95 * petalW,
      { arcStart: sway, arcSpan: PI, lift: 0.034, sub: 5, veins: 2, veinBuf: bufA, veinW: 0.58 });
    pushCir3D(bufA, project, 0, y, 0, 0.014, cw * 1.25);
  }

  // ---------------------------------------------------------------------
  // TIER 2a · THE FLAME-TIPPED SEED: nine meridians, three and a half latitude rings
  // ---------------------------------------------------------------------
  {
    const wE = W * (0.46 + 0.20 * amt);
    for (let m = 0; m < 9; m++) {
      const th0 = (m / 9) * TAU + sway;
      for (let s = 0; s <= 24; s++) {
        const u = s / 24;
        const y = DEVI_BOT + (DEVI_TIP - DEVI_BOT) * u;
        const r = deviR(y) * pulse;
        const th = th0 + 1.5 * u * u * u * u;
        if (s === 0) pen.move(Math.cos(th) * r, y, Math.sin(th) * r);
        else pen.line(bufA, Math.cos(th) * r, y, Math.sin(th) * r, wE * (m % 3 === 0 ? 1.15 : 0.82));
      }
    }
    for (let c = 0; c < 3; c++) {
      ringXZ(pen, bufA, DEVI_Y[c], deviR(DEVI_Y[c]) * pulse * 1.004, 40, wE * 1.2 * fierce(c), sway);
    }
  }

  // ---------------------------------------------------------------------
  // TIER 2b · ASCENDING SHAKTI MERIDIANS on her Hopf torus, and the flame above the half heart
  // ---------------------------------------------------------------------
  const drift = t * 0.03;
  if (mid > 0.02) {
    const wV = W * mid;
    for (let j = 0; j < 8; j++) {
      // fire climbs the outside of the body
      hopfFiber(pen, bufA, DEVI_BODY, (j / 8) * TAU + drift, 1, 56, wV * 0.66, 0.26, 0.28, 4, -t * 2.2 + j * 0.8);
      hopfFiber(pen, B, DEVI_BODY, (j / 8) * TAU - drift, -1, 56, wV * 0.50, 0.26, 0.24, 4, -t * 1.9 + j * 0.5);
    }
    // Six flame tongues spiral from the half heart into the tip: beyond 3.5 chakras she is pure fire.
    for (let k = 0; k < 6; k++) {
      const hand = k % 2 ? -1 : 1;
      const buf = k % 2 ? B : bufA;
      for (let i = 0; i <= 26; i++) {
        const f = i / 26;
        const y = DEVI_Y[3] + (DEVI_TIP + 0.04 - DEVI_Y[3]) * f;
        const r = (2 * deviR(DEVI_Y[3]) * 0.72) * Math.pow(1 - f, 1.3) * (1 + 0.10 * Math.sin(f * 11 - t * 3.1 + k));
        const a = (k / 6) * TAU + hand * (f * 1.6 * PI + t * 0.12);
        if (i === 0) pen.move(Math.cos(a) * r, y, Math.sin(a) * r);
        else pen.line(buf, Math.cos(a) * r, y, Math.sin(a) * r, wV * (k % 2 ? 0.42 : 0.70) * (1 - 0.5 * f));
      }
    }
  }

  // ---------------------------------------------------------------------
  // TIER 3a · TRINETRINI: three eyes as pure vesica yantras on the front face, with crown rays
  // ---------------------------------------------------------------------
  {
    const wEye = W * (0.9 + 0.3 * amt);
    const cs = Math.cos(sway), sn = Math.sin(sway);
    // local frame of the front face: u along the face, n out of it
    const eyePt = (u, y, n, out) => { out[0] = u * cs - n * sn; out[1] = y; out[2] = u * sn + n * cs; };
    const E = _P;
    const eyes = [
      [0, 0.415, 0.026, 0.072, 1.34],   // third eye: vertical
      [-0.078, 0.285, 0.050, 0.021, 1.12],
      [0.078, 0.285, 0.050, 0.021, 1.12],
    ];
    for (let e = 0; e < 3; e++) {
      const ex = eyes[e][0], ey = eyes[e][1], hw = eyes[e][2], hh = eyes[e][3], we = wEye * eyes[e][4];
      const n = deviR(ey) * pulse + 0.012;
      const vertical = e === 0;
      for (let lid = -1; lid <= 1; lid += 2) {
        for (let i = 0; i <= 10; i++) {
          const s = (i / 10) * 2 - 1;
          const bulge = Math.cos(s * PI * 0.5) * lid;
          const u = vertical ? ex + hw * bulge : ex + hw * s;
          const y = vertical ? ey + hh * s : ey + hh * bulge;
          eyePt(u, y, n, E);
          if (i === 0) pen.move(E[0], E[1], E[2]);
          else pen.line(bufA, E[0], E[1], E[2], we, 2, BOLD2);
        }
      }
      eyePt(ex, ey, n + 0.004, E);
      pushCir3D(bufA, project, E[0], E[1], E[2], vertical ? 0.013 : 0.012, we * 1.15);
      pushCir3D(B, project, E[0], E[1], E[2], 0.0055, we * 1.3);
    }
    // Kumkum bindu between the brows
    eyePt(0, 0.325, deviR(0.325) * pulse + 0.014, E);
    pushCir3D(bufA, project, E[0], E[1], E[2], 0.010, wEye * 1.4);
    // Nine rays fan out of the third eye
    if (mid > 0.02) {
      const n = deviR(0.415) * pulse + 0.012;
      for (let k = 0; k < 9; k++) {
        const a = PI * 0.5 + ((k - 4) / 4) * 1.15;
        const ca = Math.cos(a), sa = Math.sin(a);
        const r0 = 0.092, r1 = 0.150 + 0.03 * (k % 2 === 0 ? 1 : 0) + 0.012 * Math.sin(t * 2.6 + k);
        eyePt(ca * r0, 0.415 + sa * r0, n, E);
        pen.move(E[0], E[1], E[2]);
        eyePt(ca * r1, 0.415 + sa * r1, n - 0.02, E);
        pen.line(k % 2 ? B : bufA, E[0], E[1], E[2], wEye * 0.46 * mid);
      }
    }
  }

  // ---------------------------------------------------------------------
  // TIER 3b · FILIGREE: nine-triangle yantra heart, golden nadi, aura fibres, 56 junctions
  // ---------------------------------------------------------------------
  if (fine > 0.02) {
    const wF = W * fine;
    const rotSlow = Math.sin(t * 0.18) * 0.04;

    // Nine interlocking triangles: five downward (Shakti, solar buffer), four upward (Shiva, lunar).
    // They are staggered in depth, so the heart has real relief.
    const yH = 0.06, RH = 0.235 * pulse;
    const down = [1.00, 0.80, 0.60, 0.42, 0.24];
    for (let i = 0; i < 5; i++) {
      const w = wF * (1.05 - i * 0.17);
      triXY(pen, bufA, yH + 0.020 - i * 0.012, 0.030 - i * 0.015, RH * down[i],
        -PI * 0.5 + rotSlow * (i % 2 ? 1 : -1), w, i === 0 ? 2 : 1, BOLD2);
    }
    const up = [0.90, 0.70, 0.50, 0.32];
    for (let i = 0; i < 4; i++) {
      triXY(pen, B, yH - 0.030 + i * 0.014, -0.022 + i * 0.015, RH * up[i], PI * 0.5 - rotSlow, wF * (0.82 - i * 0.14));
    }
    pushCir3D(bufA, project, 0, yH, 0, 0.008, wF * 1.2);
    pushLotusRingXY(B, project, yH, -0.045, RH * 1.05, RH * 1.22, 8, wF * 0.34, t * 0.022, 0.02);
    pushLotusRingXY(B, project, yH, -0.060, RH * 1.22, RH * 1.40, 16, wF * 0.26, -t * 0.016, 0.02);

    // One unbroken golden nadi and its mirror: a 3 : 5 Fibonacci torus knot on her inner sheath
    hopfKnot(pen, bufA, DEVI_INNER, drift, 1, 3, 5, 30, wF * 0.34, 0.45);
    hopfKnot(pen, B, DEVI_INNER, -drift, -1, 3, 5, 30, wF * 0.34, 0.45);

    // Twelve hairline fibres of her outer aura
    for (let j = 0; j < 12; j++) {
      hopfFiber(pen, B, DEVI_AURA, (j / 12) * TAU + drift * 0.6, j % 2 ? -1 : 1, 56, wF * 0.26, 0.30, 0.2, 3, -t * 1.4 + j);
    }

    // Junctions: sixteen on each full chakra horizon (eight per fibration), eight on the half heart.
    for (let c = 0; c < 4; c++) {
      const yc = DEVI_Y[c];
      const psi = Math.asin(clamp((yc - DEVI_BODY.y0) / DEVI_BODY.h, -1, 1));
      const rho = (DEVI_BODY.c + DEVI_BODY.a * Math.cos(psi)) * shellTaper(DEVI_BODY, yc);
      const half = c === 3;
      const pk = fierce(c);
      if (half) {
        for (let i = 0; i <= 20; i++) {
          const a = sway + (i / 20) * PI;
          if (i === 0) pen.move(Math.cos(a) * rho, yc, Math.sin(a) * rho);
          else pen.line(B, Math.cos(a) * rho, yc, Math.sin(a) * rho, wF * 0.25 * pk);
        }
      } else {
        ringXZ(pen, B, yc, rho, 40, wF * 0.25 * pk);
      }
      const k = DEVI_SPUR[c] / rho;
      for (let fam = 0; fam < (half ? 1 : 2); fam++) {
        const chi = fam === 0 ? 1 : -1;
        for (let j = 0; j < 8; j++) {
          shellPoint(DEVI_BODY, psi, (j / 8) * TAU + chi * drift, chi);
          const jx = _P[0], jz = _P[2];
          pushCir3D(fam === 0 ? bufA : B, project, jx, yc, jz, 0.0066, wF * 0.95 * pk);
          const m = (1 + k) * 0.5;
          pen.move(jx * k, yc, jz * k);
          pen.line(bufA, jx * m, yc + 0.009, jz * m, wF * 0.24);
          pen.line(bufA, jx, yc, jz, wF * 0.24);
        }
      }
    }
  }
}

// =========================================================================
// 3. PERIPHERY LAYERS · sanctum fields for any world
// =========================================================================
// Avudaiyar as a field instead of a pedestal: a horizontal Hopf torus around the body. Fourteen
// Villarceau circles and their fourteen mirrors weave the lattice, seven coil rings ride on it
// (the seven coils of the Avudaiyar), and a double lotus opens on its inner and outer rim.
const AVU_TORUS = makeShell(0.88, 0.150, 0.150, -0.06, 0, 0, 1);

export function bouwAvudaiyarPerif3D(t, buf, cam, opts = {}) {
  if (!buf) return;
  const weight = opts.weight ?? 1.0;
  if (!(weight > 0.004)) return;
  const project = makeProjector(cam, opts);
  const pen = makePen(project);
  const drift = t * 0.02;

  for (let j = 0; j < 14; j++) {
    const a0 = (j / 14) * TAU;
    hopfFiber(pen, buf, AVU_TORUS, a0 + drift, 1, 40, weight * 0.40, 1, 0.22, 2, t * 0.9 + j);
    hopfFiber(pen, buf, AVU_TORUS, a0 - drift, -1, 40, weight * 0.26, 1, 0.18, 2, -t * 0.7 + j);
  }
  // Seven coil rings around the tube
  for (let k = 0; k < 7; k++) {
    const psi = (k / 7) * TAU + t * 0.05;
    const r = AVU_TORUS.c + AVU_TORUS.a * Math.cos(psi);
    const y = AVU_TORUS.y0 + AVU_TORUS.h * Math.sin(psi);
    const pulse = 0.85 + 0.15 * Math.sin(t * 0.9 - k * 0.65);
    ringXZ(pen, buf, y, r, 64, weight * 0.52 * pulse, 0, k === 0 ? 2 : 1, BOLD2);
  }
  // Double lotus: fourteen petals opening inward toward the body, twenty-eight hairlines outward
  lotusXZ(pen, buf, AVU_TORUS.y0, 0.73, 0.60, 14, weight * 0.46,
    { phase: t * 0.015, lift: 0.045, sub: 4, veinW: 0.5 });
  lotusXZ(pen, buf, AVU_TORUS.y0, 1.03, 1.15, 28, weight * 0.26,
    { phase: -t * 0.012, lift: 0.03, sub: 3, veinW: 0.6 });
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
