// Subtle bodies in two channels. Solar gold A, lunar sapphire B.
// Single strokes for mandalas (.78-1.08), channels (.48-.68), anatomical
// meridians (.30-.46) and field lines (.14-.25), before the global mix.
// Bhairavi retains the three full centres and the downward half of the heart.

const TAU = Math.PI * 2;
const PI = Math.PI;
const PHI = (1 + Math.sqrt(5)) / 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Half-spread of a bundled chord in model units. Strands are offset in screen space, so a bundle
// reads as one thick line from every camera angle.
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

// Dhyanalinga. Model radii set the horizontal spans. Vertical envelopes leave
// room for the three granthis between the seven centres in the frontal view.
// The polytopes and colour assignments are visual interpretations.
// https://isha.sadhguru.org/en/wisdom/article/7-chakras-mystical-dimensions-body-seven-chakras
// https://images-s3.yogainternational.com/assets/content/ecourses/yi_5_prana_vayus.pdf
const CHAKRA_Y = [-0.68, -0.45, -0.21, 0.05, 0.29, 0.52, 0.76];
const CROWN = makeShell(0.115, 0.066, 0.069, 0.749, 0, 0, 1);
const GOLDEN_ANGLE = TAU / (PHI * PHI);
const { sin, cos, sqrt } = Math;

// Each row starts at a meridian junction. Triples after the first point
// describe successive cubic arcs, reflected about the sagittal plane.
const HEAD = [
  [0,.74,-.018, .112,.74,-.036, .168,.668,-.02, .161,.538,.006,
   .155,.441,.04, .075,.36,.103, 0,.36,.116],
  [.157,.526,.01, .209,.565,.016, .179,.435,.032, .139,.441,.042],
  [.145,.492,.028, .162,.423,.01, .104,.401,.061, .082,.38,.081],
  [.161,.538,.006, .146,.615,.108, .081,.665,.149, 0,.672,.146],
  [.161,.538,.006, .15,.569,-.127, .073,.602,-.162, 0,.593,-.176],
  [.131,.482,.084, .093,.452,.143, .075,.455,.154, .036,.475,.159],
  [.121,.426,-.008, .112,.358,-.035, .102,.302,-.052, .179,.267,-.043],
  [.161,.538,.006, .155,.614,.084, .12,.717,.061, 0,.74,-.018],
  [.161,.538,.006, .136,.457,-.09, .088,.39,-.126, 0,.39,-.136],
  [.139,.441,.042, .102,.407,.106, .076,.371,.143, 0,.36,.116],
  [.131,.482,.084, .094,.482,.145, .063,.47,.155, .036,.475,.159],
  [.121,.426,-.008, .091,.343,.066, .111,.268,.093, .219,.23,.073],
  [.157,.526,.01, .185,.511,.047, .165,.467,.04, .139,.441,.042],
];
const TORSO = [
  [.179,.267,-.043, .283,.217,-.055, .414,.247,-.033, .44,.129,.001],
  [.179,.267,-.043, .204,.204,.073, .269,.197,.09, .327,.174,.075],
  [.329,.133,.012, .346,.01,.024, .226,-.108,.04, .254,-.26,.012,
   .265,-.329,.008, .328,-.39,-.029, .344,-.455,-.046],
  [.105,.29,-.091, .218,.13,-.205, .268,.051,-.183, .221,-.067,-.134,
   .18,-.204,-.108, .195,-.336,-.146, .316,-.44,-.086],
  [.327,.174,.075, .231,.079,.173, .299,-.031,.076, .217,-.166,.094,
   .191,-.235,.118, .195,-.311,.092, .285,-.39,.057],
  [.179,.267,-.043, .235,.215,-.104, .401,.192,-.12, .44,.129,.001],
  [.219,.23,.073, .288,.196,.137, .407,.232,.087, .44,.129,.001],
  [.329,.133,.012, .289,.183,.076, .249,.116,.176, .167,.144,.172],
  [.254,-.26,.012, .222,-.31,-.148, .191,-.41,-.162, .165,-.47,-.15],
];
const ARMS = [
  [.44,.129,.001, .47,.044,.015, .485,-.101,.025, .48,-.17,.06,
   .472,-.298,.121, .274,-.354,.132, .146,-.366,.104],
  [.329,.133,.012, .312,.066,.048, .36,-.066,.084, .382,-.167,.098,
   .343,-.257,.137, .229,-.298,.122, .146,-.312,.104],
  [.327,.174,.075, .399,.164,.121, .411,-.018,.14, .442,-.171,.149,
   .443,-.253,.187, .26,-.317,.168, .146,-.34,.144],
  [.44,.129,.001, .391,.119,-.111, .445,-.022,-.079, .421,-.182,-.006,
   .402,-.281,.031, .261,-.311,.095, .146,-.34,.115],
  [.329,.133,.012, .366,.058,.107, .424,.075,.092, .449,.068,.011],
  [.382,-.167,.098, .416,-.146,.152, .466,-.134,.115, .48,-.17,.06],
  [.146,-.366,.104, .155,-.353,.153, .155,-.329,.153, .146,-.312,.104],
  // Upturned palms, nested fingertips and the two touching thumbs.
  [.146,-.312,.104, .089,-.313,.115, .053,-.274,.128, 0,-.306,.121],
  [.146,-.366,.104, .086,-.362,.112, .025,-.356,.126, -.057,-.341,.126],
  [.146,-.34,.144, .095,-.327,.128, .057,-.34,.129, 0,-.331,.134],
  [.44,.129,.001, .401,.098,.101, .341,.159,.119, .329,.133,.012],
  [.382,-.167,.098, .394,-.21,.163, .449,-.23,.143, .48,-.17,.06],
  [.382,-.167,.098, .395,-.208,.182, .295,-.298,.183, .146,-.34,.144],
  [.44,.129,.001, .462,.05,.106, .392,-.085,.129, .382,-.167,.098],
];
const LOTUS_SEAT = [
  // Hips to knees, shins crossing in front, insteps returning over opposite thighs.
  [.254,-.26,.012, .34,-.415,.028, .621,-.34,.042, .66,-.533,.09,
   .677,-.685,.14, .346,-.716,.135, .165,-.709,.085],
  [.344,-.455,-.046, .411,-.45,-.099, .563,-.365,-.021, .66,-.533,.09],
  [.165,-.709,.085, .124,-.715,.057, .065,-.721,.018, 0,-.724,-.012],
  [.66,-.533,.09, .596,-.691,.184, .202,-.695,.207, -.195,-.491,.209,
   -.218,-.451,.208, -.277,-.413,.199, -.37,-.435,.157],
  [.636,-.469,.073, .532,-.533,.175, .222,-.587,.246, -.176,-.439,.194,
   -.229,-.398,.187, -.335,-.399,.177, -.37,-.435,.157],
  [.66,-.533,.09, .521,-.598,.218, .137,-.651,.27, -.187,-.466,.225,
   -.239,-.425,.224, -.286,-.443,.203, -.37,-.435,.157],
  [.636,-.469,.073, .518,-.388,.177, .393,-.436,.132, .239,-.517,.132],
  [.165,-.709,.085, .373,-.68,-.215, .586,-.633,-.151, .66,-.533,.09],
  [.66,-.533,.09, .59,-.555,.194, .581,-.462,.151, .636,-.469,.073],
  [.176,-.439,.194, .159,-.459,.211, .173,-.484,.229, .195,-.491,.209],
  [.636,-.469,.073, .527,-.418,.227, .424,-.469,.218, .37,-.435,.157],
  [.66,-.533,.09, .638,-.62,-.016, .511,-.63,-.04, .455,-.632,.022],
  [.66,-.533,.09, .603,-.579,.173, .544,-.617,.202, .446,-.64,.186],
  [.344,-.455,-.046, .411,-.502,.187, .523,-.533,.208, .66,-.533,.09],
];

export function bouwDhyanalinga3D(t, bufA, bufB, cam, opts = {}) {
  const amt = clamp(opts.pronunciation ?? 1);
  const W = (opts.weight ?? 1) * (0.34 + 0.66 * Math.pow(amt, 0.72));
  if (!bufA || !(amt > 0.01 && W > 0.004)) return;
  const A = bufA, B = bufB || A;
  // Reserve headroom for the upper halo as the starting camera tilts forward.
  const tilt = Math.max(0, sin((cam?.pitch || 0) + (opts.extraPitch || 0)));
  const fit = 1 - .055 * Math.min(1, tilt * 4);
  const project = makeProjector(cam, { ...opts, scale: (opts.scale ?? 1) * fit });
  const pen = makePen(project);
  const active = clamp(Math.round(opts.stutiChakra || 4), 1, 7);
  const pulse = c => (c + 1 === active ? .06 : .025) * (.5 + .5 * sin(t * 1.8 - c));
  const fine = clamp((amt - .12) / .32);
  const sides = [-1, 1];
  const sideBuf = s => s > 0 ? A : B;
  const pearl = (buf, p, r = .006) => pushCir3D(buf, project, ...p, r, .25 * W);
  const join = (buf, w, p, q) => edge(pen, buf, ...p, ...q, W * w);
  function curve(buf, n, w, point) {
    pen.move(...point(0));
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      pen.line(buf, ...point(u), W * (typeof w === 'function' ? w(u) : w));
    }
  }
  function meridians(paths, n, prominent) {
    for (const s of sides) {
      for (let j = 0; j < paths.length; j++) {
        const p = paths[j];
        const w = j < prominent ? .46 : .34;
        const buf = sideBuf(j < prominent || j % 2 ? s : -s);
        pen.move(s * p[0], p[1], p[2]);
        for (let k = 0; k + 9 < p.length; k += 9) {
          for (let i = 1; i <= n; i++) {
            const u = i / n, v = 1 - u;
            const a = v*v*v, b = 3*v*v*u, c = 3*v*u*u, d = u*u*u;
            const coord = h => a*p[h] + b*p[h+3] + c*p[h+6] + d*p[h+9];
            pen.line(buf, s * coord(k), coord(k+1), coord(k+2), W * w);
          }
        }
      }
    }
  }

  // Padmasana. Keep the centre of the rib cage open around the heart.
  meridians(HEAD, 12, 3);
  meridians(TORSO, 12, 3);
  for (const s of sides) {
    for (let i = 0; i < 6; i++) {
      const y = .149 - i * .066, rx = .328 - .016 * i;
      const rise = .038 + .012 * cos(t * .53 + i * .4);
      curve(sideBuf(i % 2 ? s : -s), 18, .31, u => {
        const a = (u - .5) * 2.08;
        return [s * rx * cos(a), y - rise * cos(2*a), .164 * sin(a)];
      });
    }
  }
  meridians(ARMS, 10, 2);
  meridians(LOTUS_SEAT, 12, 5);
  // Seven pairs of meridian junctions, 98 petal tips and two transcendent points.
  for (const s of sides) {
    for (const path of [HEAD[3], TORSO[1], ARMS[0], ARMS[5], ARMS[6], LOTUS_SEAT[3], LOTUS_SEAT[9]]) {
      pearl(sideBuf(s), [s * path[0], path[1], path[2]], .0075);
    }
  }

  // The phi-squared seed stays inside the torso. Offset longitudes keep the
  // front and back meridians from tracing the same line in the frontal view.
  const h = .327, rSeed = h / (PHI * PHI);
  for (let j = 0; j < 6; j++) {
    const a = TAU * (j + .23) / 6;
    curve(A, 28, .26, u => {
      const r = rSeed * sin(PI*u);
      return [r*cos(a), -.042 + h*cos(PI*u), r*sin(a)];
    });
  }
  for (const v of [-.65, -.31, .12, .53]) {
    ringXZ(pen, A, -.042 + h*v, rSeed * sqrt(1-v*v), 28, .24*W, .23);
  }

  // Sushumna is drawn exactly once. Alternate its two halves at the heart.
  // Keep the Chitrini pair transverse to the view, including in profile.
  const yaw = (cam?.yaw || 0) + (opts.extraYaw || 0);
  for (const s of sides) {
    const buf = sideBuf(s);
    join(buf, .62, [0,.05,0], [0,s > 0 ? .76 : -.68,0]);
    curve(buf, 24, .20, u => {
      const d = s*(.016+.004*sin(PI*u));
      return [d*cos(yaw), -.68+1.44*u, d*sin(yaw)];
    });
  }
  // Opposite half-turns in each interval. Both radii vanish at the hubs.
  for (let i = 0; i < 6; i++) {
    const y = CHAKRA_Y[i], dy = CHAKRA_Y[i+1] - y;
    for (const s of sides) {
      curve(sideBuf(s), 24, u => .58 + .075*sin((i+u)*PI - s*t*1.6), u => {
        const a = PI*(i+u);
        return [s*.14*sin(a), y + dy*u, s*.061*sin(2*a)];
      });
    }
  }

  // Three (2,3) trefoils, with alternating colours at successive lobes.
  for (const y of [-.56, -.08, .41]) {
    for (let j = 0; j < 6; j++) {
      curve(j % 2 ? A : B, 12, .56, u => {
        const a = TAU*(j+u)/6, r = 2 + cos(3*a);
        return [.028*r*cos(2*a), y+.009*r*sin(2*a), .028*sin(3*a + 0.12*sin(t*.4))];
      });
    }
  }

  // Water to sight, fire to voice. Half-ellipses share the heart as a node.
  for (const s of sides) {
    for (const [buf, lo, hi, width] of [[B,1,5,.296], [A,2,4,.214]]) {
      for (const c of [lo, hi]) {
        curve(buf, 28, .49, u => {
          const a = PI*u;
          return [s*width*sin(a), .05 + (CHAKRA_Y[c]-.05)*(.5-.5*cos(a)), -.105*sin(a)];
        });
      }
    }
  }

  // Muladhara. Perspective from W=3 after rotations in XW, YW and XZ.
  {
    const y = CHAKRA_Y[0], a = .39*sin(t*.097), b = .27*cos(t*.073), c = .36+.12*sin(t*.11);
    const vertices = [];
    for (let i = 0; i < 16; i++) {
      const x = i&1 ? 1 : -1, v = i&2 ? 1 : -1, z = i&4 ? 1 : -1, w = i&8 ? -1 : 1;
      const X = x*cos(a)-w*sin(a), w1 = x*sin(a)+w*cos(a);
      const Y = v*cos(b)-w1*sin(b), D = 1/(3-v*sin(b)-w1*cos(b));
      vertices.push([.078*D*(X*cos(c)-z*sin(c)), y+.069*D*Y, .08*D*(X*sin(c)+z*cos(c))]);
      for (const bit of [1,2,4,8]) {
        if (i & bit) join(bit === 8 ? (i%2 ? A : B) : i<8 ? A : B,
          bit === 8 ? .78 : .91+pulse(0), vertices[i], vertices[i-bit]);
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = i*PI/2, buf = i%2 ? B : A;
      const leaf = u => {
        const d = a + (u-.5)*PI/2, r = .49 + .51*sin(PI*u);
        return [.155*r*cos(d), y+.084*r*sin(d), -.018*cos(TAU*u)];
      };
      curve(buf, 16, .82, leaf);
      pearl(buf, leaf(.5));
    }
    triXY(pen, A, y, .043, .066, -PI/2, .88*W);
    curve(B, 84, .78, u => {
      const a = 3.5*TAU*u - t*.11, r = .012*Math.exp(1.84*u);
      return [r*cos(a), y-.105+.052*u, r*sin(a)];
    });
  }

  // Svadhishthana. Two sixfold waves on the stereographic image of a
  // spherical cap. The moon's cusps meet above the nephroid caustic.
  {
    const y = CHAKRA_Y[1];
    for (let j = 0; j < 2; j++) {
      const wave = u => {
        const a = TAU*u + (j ? 0 : t*.58/6), ph = 6*a - t*.58;
        const waveHeight = j ? .5*(sin(ph)+sin(6*a+t*.58)) : cos(ph);
        const lat = (j ? .91 : 1.15) + .13*waveHeight;
        const r = Math.tan(lat/2) / Math.tan(.64);
        return [.165*r*cos(a), y+.075*r*sin(a), -.054*cos(lat)+.009*sin(ph)];
      };
      curve(B, 96, j ? .78 : .88+pulse(1), wave);
      if (!j) for (let i = 0; i < 6; i++) pearl(B, wave(i/6));
    }
    for (const sag of [.083, .046]) {
      curve(B, 24, 1.01, u => {
        const a = PI*u;
        return [.108*cos(a), y+.031-sag*sin(a), .032+.023*sin(a)];
      });
    }
    curve(A, 64, .79, u => {
      const a = TAU*u;
      return [.021*(3*cos(a)-cos(3*a)), y+.016+.009*(3*sin(a)-sin(3*a)), .027+.013*sin(2*a+t)];
    });
  }

  // Manipura. Ten golden-ratio kites, each with a logarithmic flare
  // and a lunar ember. A single inverted fire tetrahedron turns within.
  {
    const y = CHAKRA_Y[2], phase = .07*sin(.35*t);
    const polar = (a,r,z) => [.175*r*cos(a), y+.093*r*sin(a), z];
    for (let j = 0; j < 10; j++) {
      const a = phase + TAU*j/10;
      const tip = polar(a,1,0), heel = polar(a,1/(PHI*PHI),.018);
      for (const s of sides) {
        const p = polar(a+s*PI/10,1/PHI,-.026);
        join(A, .94+pulse(2), tip, p);
        join(A, .79, p, heel);
      }
      curve(A, 9, .78, u => polar(a-.44*(1-u), Math.exp((u-1)*.92), .036*sin(PI*u)));
      pearl(B, tip, .007);
    }
    pyramid3(pen, A, y+.029,.067,y-.071, .35+t*.29, W*1.01);
  }

  // Anahata. Antipodal regular tetrahedra form the stella octangula.
  // Lift |cos(6a)| off the axis onto a torus, leaving the hexagram open.
  {
    const y = CHAKRA_Y[3], r = .092, phase = .34*sin(t*.24)+.19;
    for (const s of sides) {
      pyramid3(pen, sideBuf(s), y-s*r/3, r*sqrt(8)/3, y+s*r,
        phase + s*PI/2, W*(1.02+pulse(3)));
    }
    for (let j = 0; j < 12; j++) {
      const buf = j%2 ? A : B;
      const rose = u => {
        const a = TAU*(j+u-.5)/12, k = Math.abs(cos(6*a));
        const r = .124+.106*k;
        return [r*cos(a), y+(.058+.044*k)*sin(a), .017*sin(6*a)];
      };
      curve(buf, 12, .88+pulse(3), rose);
      pearl(buf, rose(.5), .0075);
    }
    for (const s of sides) {
      curve(sideBuf(s), 80, .78, u => {
        const a = TAU*u, lat = s*(.29+.14*cos(6*a)*sin(t*1.25));
        const x = .133*cos(lat)*cos(a);
        return [x, y+.108*sin(lat)+s*.24*x, .103*cos(lat)*sin(a)];
      });
    }
  }

  // Vishuddhi. The real sectoral harmonic Y(16,16) modulates a resonator
  // with a 1:8 Lissajous depth oscillation. Two staggered pentagons and
  // two poles give the 30 edges of an icosahedron.
  {
    const y = CHAKRA_Y[4], phase = .23*sin(.43*t);
    const sound = u => {
      const a = TAU*u, lat = .16*sin(8*a);
      const harmonic = Math.pow(cos(lat),16)*cos(16*a);
      const r = .82+.18*harmonic;
      return [.155*r*cos(a), y+.084*r*sin(a), .218*sin(lat)];
    };
    curve(B, 160, .86+pulse(4), sound);
    for (let j = 0; j < 16; j++) pearl(A, sound(j/16), .005);
    const vertex = (i,s) => {
      const a = TAU*(i+(s<0 ? .5 : 0))/5+phase;
      return [.054*cos(a), y+.054*sin(a), s*.027];
    };
    for (let i = 0; i < 5; i++) {
      for (const s of sides) {
        const p = vertex(i,s);
        join(B, .82, p, vertex(i+1,s));
        join(B, .78, p, vertex(i+(s<0 ? 1 : 0),-s));
        join(A, .78, p, [0,y,s*.027*sqrt(5)]);
      }
    }
    triXY(pen,B,y,.068,.071,-PI/2, W*1.01);
  }

  // Ajna. Rational lemniscate wings, swept upwards at the temples.
  // A three-dimensional octahedron seals the inner vesica.
  {
    const y = CHAKRA_Y[5];
    for (const s of sides) {
      const buf = sideBuf(s);
      const wing = u => {
        const a = PI*(u-.5), f = cos(a)/(1+sin(a)**2);
        return [s*.31*f, y+.151*f*sin(a)+.056*f*f, .038*sin(2*a)];
      };
      curve(buf, 44, .98+pulse(5), wing);
      pearl(buf, wing(.5), .0075);
      for (const k of sides) {
        curve(buf, 22, .79, u => {
          const x = Math.sinh(1.4*u)/Math.sinh(1.4);
          return [s*(.047+.263*x), y+.056*x*x+k*.028*sin(PI*x), .03*sin(PI*x)];
        });
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = TAU*i/4+.35, p = [.056*cos(a),y,.055*sin(a)];
      join(i%2 ? B : A,.87,p,[-.056*sin(a),y,.055*cos(a)]);
      for (const s of sides) join(sideBuf(s), 1.02, p, [0,y+s*.074,0]);
    }
  }

  // Sahasrara. Linked S3 fibres inside a phyllotactic dome. Each petal
  // has its own foot, lift and opening angle, avoiding a common bright pole.
  {
    const y = CHAKRA_Y[6], bloom = .5+.5*sin(.42*t);
    for (let j = 0; j < 6; j++) {
      hopfFiber(pen, j%2 ? B : A, CROWN, j*TAU/6+t*.087, 1, 44, W*(.82+pulse(6)), 1, 0, 0, 0);
    }
    for (let j = 0; j < 48; j++) {
      const a = j*GOLDEN_ANGLE+t*.027, f = sqrt((j+1)/48);
      const buf = j%2 ? A : B;
      const petal = u => {
        const v = sin(PI*u), ang = a + .15*sin(TAU*u);
        const r = .063+.049*f + (.248*f-.016*(1-bloom)*(1-f))*v;
        return [r*cos(ang), y-.05+.046*(1-f) + (.105+.013*bloom-.027*f)*v*v, .53*r*sin(ang)];
      };
      curve(buf, 12, .30+.14*f, petal);
      pearl(buf, petal(.5), .0045);
    }
    for (const [buf,cy,r] of [[B,.90,.079],[A,.97,.046]]) {
      curve(buf, 32, .78, u => [r*cos(TAU*u), cy-.23*r*sin(TAU*u), .72*r*sin(TAU*u)]);
      pearl(buf,[0,cy,0],.0075);
    }
  }

  if (fine <= .02) return;
  // Eighteen dipole loops. They share the single axial return above.
  // The sin(2a) term curls both ends past the poles and back into the field.
  for (let j = 0; j < 18; j++) {
    const angle = TAU*(j+.22)/18 + .036*sin(t*.13);
    curve(j%2 ? A : B, 72, u => fine*(.14+.047*sin(PI*u)**2), u => {
      const a = PI*u, r = .90*sin(a), az = angle+.12*sin(2*a);
      return [r*cos(az), .04+.72*cos(a)+(.205+.04*cos(angle*4))*sin(2*a), .69*r*sin(az)];
    });
  }

  // Pancha-vayu. Phase advances in increasing u along each oriented path.
  function wind(buf, n, speed, point) {
    curve(buf, n, u => fine*(.14+.11*(.5+.5*cos(TAU*(u-speed*t)))**4), point);
  }
  for (const s of sides) {
    wind(B, 24, .24, u => [s*.414*(1-u), .05+.11*sin(PI*u), .13*sin(PI*u)]); // Prana
    wind(B, 28, .18, u => [s*(.08+.137*sin(PI*u)), -.39-.40*u, -.094*sin(TAU*u)]); // Apana
    wind(A, 44, .31, u => { // Samana
      const a = 1.33*TAU*u, r = .199-.155*u;
      return [s*r*cos(a), -.21+s*.54*r*sin(a), .056*cos(a)];
    });
    wind(A, 32, .21, u => [s*(.052+.135*sin(PI*u)), .29+.47*u, -.107*sin(TAU*u)]); // Udana
    wind(sideBuf(s), 64, .13, u => [s*.868*sin(PI*u), .04-.88*cos(PI*u), .16*sin(TAU*u)]); // Vyana
  }
}

// Bhairavi. The three-and-a-half-chakra Shakti energy body.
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
  // TIER 1a · THE SHAKTI AXIS: single line up to the half heart, a single flame beyond it
  // ---------------------------------------------------------------------
  pen.move(0, DEVI_BOT - 0.04, 0);
  for (let i = 1; i <= 20; i++) {
    pen.line(bufA, 0, DEVI_BOT - 0.04 + (DEVI_Y[3] - DEVI_BOT + 0.04) * (i / 20), 0, W * 0.62);
  }
  for (let i = 1; i <= 14; i++) {
    const f = i / 14;
    const y = DEVI_Y[3] + (DEVI_TIP - DEVI_Y[3]) * f;
    pen.line(bufA, 0.006 * Math.sin(f * 9 + t * 2.4) * f, y, 0, W * (0.78 - 0.42 * f));
  }

  // ---------------------------------------------------------------------
  // TIER 1b · THE TRIKONA FLAME BODY: three single edges whose triangle circumscribes the seed.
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
      else pen.line(bufA, Math.cos(a) * r, y, Math.sin(a) * r, W * (1.04 - 0.3 * u));
    }
  }

  // ---------------------------------------------------------------------
  // TIER 1c · HER THREE AND A HALF CHAKRAS
  // ---------------------------------------------------------------------
  // Each full chakra is sealed by a bold Shakti triangle: the cross-section of the flame body.
  for (let c = 0; c < 3; c++) {
    const y = DEVI_Y[c];
    ringXZ(pen, bufA, y, 2 * deviR(y) * pulse, 3, W * 0.99 * fierce(c), triA);
  }

  // MULADHARA · earth
  {
    const y = DEVI_Y[0], cw = W * fierce(0);
    ringXZ(pen, bufA, y, 0.105, 4, cw * 0.99, PI * 0.25 + sway);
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
    pushCir3D(bufA, project, 0, y, 0, 0.013, cw * .84);
  }

  // SWADHISTHANA · water
  {
    const y = DEVI_Y[1], cw = W * fierce(1), rp = t * 1.1;
    crescentBowl(pen, B, y + 0.03, 0.095, 0.055, sway, cw * 0.99, cw * 0.83);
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
    pushCir3D(B, project, 0, y, 0, 0.012, cw * .84);
  }

  // MANIPURAKA · fire, her fiercest centre
  {
    const y = DEVI_Y[2], cw = W * fierce(2), spin = 0.09 * t;
    const ph = -PI * 0.5 + spin;
    pyramid3(pen, bufA, y + 0.06, 0.125, y - 0.118, ph, cw * 1.0);
    pyramid3(pen, bufA, y + 0.044, 0.080, y - 0.072, ph, cw * 0.88);
    lotusXZ(pen, bufA, y, 0.175, DEVI_SPUR[2], 10, cw * 1.0 * petalW,
      { phase: spin, lift: 0.036, sub: 5, pa: 0.6, sharp: 0.8, veinW: 0.5 });
    pushCir3D(bufA, project, 0, y, 0, 0.015, cw * .91);
  }

  // HALF OF ANAHATA · only the downward Shakti tetrahedron, only half of the twelve petals
  {
    const y = DEVI_Y[3], cw = W * fierce(3);
    const R = 0.125, rb = R * Math.sqrt(8) / 3;
    pyramid3(pen, bufA, y + R / 3, rb, y - R, triA, cw * 0.98);
    // half a horizon ring, open at the back
    const rr = 2 * deviR(y) * pulse * 0.72;
    for (let i = 0; i <= 20; i++) {
      const a = sway + (i / 20) * PI;
      if (i === 0) pen.move(Math.cos(a) * rr, y, Math.sin(a) * rr);
      else pen.line(B, Math.cos(a) * rr, y, Math.sin(a) * rr, cw * 0.82);
    }
    lotusXZ(pen, B, y, rr * 1.04, DEVI_SPUR[3], 6, cw * 0.95 * petalW,
      { arcStart: sway, arcSpan: PI, lift: 0.034, sub: 5, veins: 2, veinBuf: bufA, veinW: 0.58 });
    pushCir3D(bufA, project, 0, y, 0, 0.014, cw * .84);
  }

  // ---------------------------------------------------------------------
  // TIER 2a · THE FLAME-TIPPED SEED: nine meridians, three and a half latitude rings
  // ---------------------------------------------------------------------
  {
    const wE = W * (0.24 + 0.08 * amt);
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
        else pen.line(buf, Math.cos(a) * r, y, Math.sin(a) * r, wV * (k % 2 ? 0.29 : 0.46) * (1 - 0.5 * f));
      }
    }
  }

  // ---------------------------------------------------------------------
  // TIER 3a · TRINETRINI: three eyes as pure vesica yantras on the front face, with crown rays
  // ---------------------------------------------------------------------
  {
    const wEye = W * (0.65 + 0.15 * amt);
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
          else pen.line(bufA, E[0], E[1], E[2], we);
        }
      }
      eyePt(ex, ey, n + 0.004, E);
      pushCir3D(bufA, project, E[0], E[1], E[2], vertical ? 0.013 : 0.012, we * .9);
      pushCir3D(B, project, E[0], E[1], E[2], 0.0055, we * .74);
    }
    // Kumkum bindu between the brows
    eyePt(0, 0.325, deviR(0.325) * pulse + 0.014, E);
    pushCir3D(bufA, project, E[0], E[1], E[2], 0.010, wEye);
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
      const w = wF * (i === 0 ? .98 : .64 - i * .093);
      triXY(pen, bufA, yH + 0.020 - i * 0.012, 0.030 - i * 0.015, RH * down[i],
        -PI * 0.5 + rotSlow * (i % 2 ? 1 : -1), w);
    }
    const up = [0.90, 0.70, 0.50, 0.32];
    for (let i = 0; i < 4; i++) {
      triXY(pen, B, yH - 0.030 + i * 0.014, -0.022 + i * 0.015, RH * up[i], PI * 0.5 - rotSlow, wF * (.56 - i * .096));
    }
    pushCir3D(bufA, project, 0, yH, 0, 0.008, wF * .66);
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
          pushCir3D(fam === 0 ? bufA : B, project, jx, yc, jz, 0.0066, wF * .32 * pk);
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
// Avudaiyar as a serene 7-coiled sacred energy pedestal resting cleanly beneath the Padmasana lotus seat
// (y0 = -0.78, never cutting across the chest or arms of the meditative Energybody!).
const AVU_TORUS = makeShell(0.76, 0.082, 0.052, -0.78, 0, 0, 1);

export function bouwAvudaiyarPerif3D(t, buf, cam, opts = {}) {
  if (!buf) return;
  const weight = opts.weight ?? 1.0;
  if (!(weight > 0.004)) return;
  const project = makeProjector(cam, opts);
  const pen = makePen(project);
  const drift = t * 0.02;

  for (let j = 0; j < 14; j++) {
    const a0 = (j / 14) * TAU;
    hopfFiber(pen, buf, AVU_TORUS, a0 + drift, 1, 36, weight * 0.30, 1, 0.18, 2, t * 0.9 + j);
    hopfFiber(pen, buf, AVU_TORUS, a0 - drift, -1, 36, weight * 0.20, 1, 0.14, 2, -t * 0.7 + j);
  }
  // Seven coil rings cradling the lotus seat
  for (let k = 0; k < 7; k++) {
    const psi = (k / 7) * TAU + t * 0.05;
    const r = AVU_TORUS.c + AVU_TORUS.a * Math.cos(psi);
    const y = AVU_TORUS.y0 + AVU_TORUS.h * Math.sin(psi);
    const pulse = 0.85 + 0.15 * Math.sin(t * 0.9 - k * 0.65);
    ringXZ(pen, buf, y, r, 64, weight * 0.44 * pulse, 0, 1, 0);
  }
  // Delicate double lotus pedestal rim beneath the seated body
  lotusXZ(pen, buf, AVU_TORUS.y0, 0.66, 0.56, 14, weight * 0.36,
    { phase: t * 0.015, lift: 0.025, sub: 4, veinW: 0.5 });
  lotusXZ(pen, buf, AVU_TORUS.y0, 0.86, 0.98, 28, weight * 0.22,
    { phase: -t * 0.012, lift: 0.02, sub: 3, veinW: 0.6 });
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
