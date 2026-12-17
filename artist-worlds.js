// Artist Worlds: thirty-five 3D master sculptures, each one a line-and-circle world that keeps
// morphing through variations on its own theme.
//
// Same projection, camera and buffer contract as linga-geometrie.js. Geometry is appended to the
// buffers (never cleared here), at most 3600 segments and 500 circles per buffer per call; worlds
// 22-35 hold themselves to 3200 segments and 420 circles.
//
// Three tiers of line weight, held strictly apart:
//   TIER 1  primary architecture  1.15 - 1.55  (often two screen-parallel strands)
//   TIER 2  energy streams        0.62 - 0.90
//   TIER 3  filigree              0.26 - 0.44
// Elements that come and go grow or shrink in size; they never fade through the weight bands.
//
// Variation: v = variantPhase + t * 0.09 + hyperAngle * 0.35 drives three incommensurable slow
// harmonics (h1..h3 in -1..1, u1..u3 in 0..1). Fold symmetries cross-fade between neighbouring
// integer orders (see fold), so a form can glide from 8-fold to 9-fold without a jump.
//
// Buffer A renders in the solar channel, buffer B in the lunar channel.

const TAU = Math.PI * 2;
const PI = Math.PI;
const PHI = (1 + Math.sqrt(5)) / 2;
const MAX_SEGS = 3600;
const MAX_CIRS = 500;
const LEAN_SEGS = 3200;
const LEAN_CIRS = 420;
const SPREAD = 0.0027;
const CORNER_X = [-1, 1, 1, -1];
const CORNER_Z = [-1, -1, 1, 1];

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sm = (x) => x * x * (3 - 2 * x);
const num = (x, d) => (Number.isFinite(x) ? x : d);
const hsh = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// Cosine wave of a fractional fold order: cross-fade between floor(f) and floor(f)+1 lobes.
function fold(theta, f) {
  const n = Math.floor(f), k = sm(f - n);
  return Math.cos(n * theta) * (1 - k) + Math.cos((n + 1) * theta) * k;
}

// ---------------------------------------------------------------------------------------------
// Per-call state (single-threaded, no allocations in the hot path)
// ---------------------------------------------------------------------------------------------
// lite: both channels share one buffer (trio wings), so worlds 22-35 thin out their filigree.
const V = { t: 0, v: 0, h1: 0, h2: 0, h3: 0, u1: 0, u2: 0, u3: 0, sym: 8, tor: 0, e: 0, kick: 0, lite: false };
let W = 1;
let X = 0, Y = 0, Z = 0;
let cY = 1, sY = 0, cP = 1, sP = 0, cR = 1, sR = 0, cH = 1, sH = 0;
let camDist = 2.5, perspK = 0.75, relK = 1, scl = 1, tors = 0, hyp = 0, curv = 0;
let qx = 0, qy = 0, qz = 0, qs = 1;
let lx = 0, ly = 0, lz = 0, ls = 1, lok = false;
let bufA_ = null, capSA = 0, capSB = 0, capCA = 0, capCB = 0;

const wB = (k = 0.5) => (1.15 + 0.40 * clamp(k)) * W;
const wM = (k = 0.5) => (0.62 + 0.28 * clamp(k)) * W;
const wH = (k = 0.5) => (0.26 + 0.18 * clamp(k)) * W;

function setCam(cam, opts) {
  const yaw = num(cam?.yaw, 0), pitch = num(cam?.pitch, 0), roll = num(cam?.roll, 0);
  const zoom = num(cam?.zoom, 1) || 1;
  const persp = num(cam?.persp, 0.55), relief = num(cam?.relief, 1);
  scl = num(opts.scale, 0.98) * zoom;
  tors = num(opts.torsionRad, 0);
  hyp = num(opts.hyperAngle, 0);
  curv = num(opts.curvature, 0);
  cY = Math.cos(yaw); sY = Math.sin(yaw);
  cP = Math.cos(pitch); sP = Math.sin(pitch);
  cR = Math.cos(roll); sR = Math.sin(roll);
  cH = Math.cos(hyp); sH = Math.sin(hyp);
  camDist = 3.2 - persp * 1.15;
  perspK = 0.45 + persp * 0.55;
  relK = 0.45 + 0.55 * relief;
}

// Identical to makeProjector in linga-geometrie.js.
function proj(x, y, z) {
  z *= relK;
  if (curv > 0.002 || curv < -0.002) {
    const warp = 1 + curv * 0.16 * (x * x + z * z);
    x *= warp; z *= warp;
  }
  if (tors > 0.002 || tors < -0.002) {
    const a = tors * y * 0.55, ca = Math.cos(a), sa = Math.sin(a);
    const tx = x * ca - z * sa;
    z = x * sa + z * ca; x = tx;
  }
  if (hyp > 0.002 || hyp < -0.002) {
    const w = Math.sin(y * 2.2) * 0.18;
    const nx = x * cH - w * sH;
    z += (x * sH + w * cH) * 0.25; x = nx;
  }
  const x1 = x * cY + z * sY, z1 = -x * sY + z * cY;
  const y2 = y * cP - z1 * sP, z2 = y * sP + z1 * cP;
  qs = (camDist / Math.max(0.55, camDist - z2 * perspK)) * scl;
  qx = (x1 * cR - y2 * sR) * qs;
  qy = (x1 * sR + y2 * cR) * qs;
  qz = clamp(z2 * 0.5 + 0.5, -1.5, 2.0);
}

function put(buf, ax, ay, az, bx, by, bz, w) {
  const i = buf.segCount;
  if (i >= (buf === bufA_ ? capSA : capSB)) return;
  const o = i * 5, d = i * 2;
  buf.segBuf[o] = ax; buf.segBuf[o + 1] = ay; buf.segBuf[o + 2] = bx; buf.segBuf[o + 3] = by;
  buf.segBuf[o + 4] = w;
  buf.segDepth[d] = az; buf.segDepth[d + 1] = bz;
  buf.segCount = i + 1;
}

function mv(x, y, z) {
  proj(x, y, z);
  lx = qx; ly = qy; lz = qz; ls = qs;
  lok = Number.isFinite(qx + qy + qz + qs);
}

// Draw to (x,y,z). strands 2 or 3 lays parallel strands offset on screen: a line that reads bold.
function ln(buf, x, y, z, w, strands = 1) {
  proj(x, y, z);
  const fin = Number.isFinite(qx + qy + qz + qs);
  if (lok && fin && w > 0.004) {
    if (strands <= 1) put(buf, lx, ly, lz, qx, qy, qz, w);
    else {
      const dx = qx - lx, dy = qy - ly, len = Math.sqrt(dx * dx + dy * dy);
      if (len < 1e-7) put(buf, lx, ly, lz, qx, qy, qz, w);
      else {
        const ox = -dy / len, oy = dx / len;
        for (let i = 0; i < strands; i++) {
          const o = (i / (strands - 1) - 0.5) * 2 * SPREAD, o1 = o * ls, o2 = o * qs;
          put(buf, lx + ox * o1, ly + oy * o1, lz, qx + ox * o2, qy + oy * o2, qz, w);
        }
      }
    }
  }
  lx = qx; ly = qy; lz = qz; ls = qs; lok = fin;
}

function seg(buf, x1, y1, z1, x2, y2, z2, w, strands = 1) {
  mv(x1, y1, z1);
  ln(buf, x2, y2, z2, w, strands);
}

function dot(buf, x, y, z, r, w) {
  const i = buf.cirCount;
  if (i >= (buf === bufA_ ? capCA : capCB) || !(r > 0.0008) || !(w > 0.004)) return;
  proj(x, y, z);
  if (!Number.isFinite(qx + qy + qz + qs)) return;
  const o = i * 4;
  buf.cirBuf[o] = qx; buf.cirBuf[o + 1] = qy; buf.cirBuf[o + 2] = r * qs; buf.cirBuf[o + 3] = w;
  buf.cirDepth[i] = qz;
  buf.cirCount = i + 1;
}

// fn(u, i) writes the point into X, Y, Z.
function curve(buf, n, w, fn, strands = 1) {
  for (let i = 0; i <= n; i++) {
    fn(i / n, i);
    if (i) ln(buf, X, Y, Z, w, strands); else mv(X, Y, Z);
  }
}

// Two edges fn(u, +1) and fn(u, -1) plus hairline rungs between them.
function ribbon(buf, n, fn, w1, s1, w2, wr, every) {
  for (let i = 0; i <= n; i++) { fn(i / n, 1); if (i) ln(buf, X, Y, Z, w1, s1); else mv(X, Y, Z); }
  for (let i = 0; i <= n; i++) { fn(i / n, -1); if (i) ln(buf, X, Y, Z, w2); else mv(X, Y, Z); }
  for (let i = 0; i <= n; i += every) {
    fn(i / n, 1); mv(X, Y, Z);
    fn(i / n, -1); ln(buf, X, Y, Z, wr);
  }
}

// Circle of radius r around (cx,cy,cz). axis 0: XZ plane, 1: XY plane, 2: YZ plane.
function ring(buf, cx, cy, cz, r, n, w, axis = 0, ph = 0, strands = 1) {
  for (let i = 0; i <= n; i++) {
    const a = ph + (i / n) * TAU, c = Math.cos(a) * r, s = Math.sin(a) * r;
    const x = axis === 2 ? cx : cx + c;
    const y = axis === 0 ? cy : axis === 1 ? cy + s : cy + c;
    const z = axis === 1 ? cz : cz + s;
    if (i) ln(buf, x, y, z, w, strands); else mv(x, y, z);
  }
}

// Wire box, rotated ry about its own vertical axis.
function box(buf, cx, cy, cz, hx, hy, hz, w, ry = 0, strands = 1) {
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i < 4; i++) {
    const sx0 = i === 0 || i === 3 ? -1 : 1, sz0 = i < 2 ? -1 : 1;
    const j = (i + 1) & 3;
    const sx1 = j === 0 || j === 3 ? -1 : 1, sz1 = j < 2 ? -1 : 1;
    const x0 = cx + sx0 * hx * c - sz0 * hz * s, z0 = cz + sx0 * hx * s + sz0 * hz * c;
    const x1 = cx + sx1 * hx * c - sz1 * hz * s, z1 = cz + sx1 * hx * s + sz1 * hz * c;
    seg(buf, x0, cy - hy, z0, x1, cy - hy, z1, w, strands);
    seg(buf, x0, cy + hy, z0, x1, cy + hy, z1, w, strands);
    seg(buf, x0, cy - hy, z0, x0, cy + hy, z0, w, strands);
  }
}

// Rotation helper: about Y by ay, then about X by ax, then scale. Result in X, Y, Z.
let rcy = 1, rsy = 0, rcx = 1, rsx = 0;
function setRot(ay, ax) { rcy = Math.cos(ay); rsy = Math.sin(ay); rcx = Math.cos(ax); rsx = Math.sin(ax); }
function rot(x, y, z, r = 1) {
  const x1 = x * rcy + z * rsy, z1 = -x * rsy + z * rcy;
  X = x1 * r; Y = (y * rcx - z1 * rsx) * r; Z = (y * rsx + z1 * rcx) * r;
}

// ---------------------------------------------------------------------------------------------
// 1. ANADOL: curl-advected pigment ribbons around a latent core
// ---------------------------------------------------------------------------------------------
function anadol(A, B) {
  const { t, h1, h2, h3, u2, sym, e, kick } = V;
  const NR = 14, N = 54;
  const lobes = sym * 0.5 + 1.5 * u2;
  const turns = 1.15 + 0.5 * h1 + 0.2 * Math.sin(V.tor);
  const breathe = 1 + 0.07 * kick;
  for (let i = 0; i < NR; i++) {
    const buf = i & 1 ? B : A, f0 = (i / NR) * TAU, hi = hsh(i + 3), lead = i % 3 === 0;
    const fn = (u, side) => {
      const th = f0 + u * TAU * turns + 0.35 * Math.sin(u * 5 + t * 0.22 + i);
      const env = Math.pow(Math.sin(PI * u), 0.7);
      const r = (0.15 + 0.62 * env * (1 + 0.22 * fold(th + h3, lobes) * (0.6 + 0.4 * e))) * breathe;
      const y = (u - 0.5) * 1.5 * (0.78 + 0.22 * hi) + 0.13 * Math.sin(th * 2 + t * 0.31 + i * 1.7) * env;
      // divergence-free swirl: radial and vertical offsets are each other's derivative partner
      const cu = 0.07 * Math.sin(y * 5.2 + t * 0.4 + i), cw = 0.07 * Math.cos(r * 6.1 - t * 0.33 + i * 2.1);
      const wd = side * (0.022 + 0.034 * env) * (1 + 0.5 * e);
      const tw = th * 0.5 + u * TAU * (1 + h2) + t * 0.2;
      const rr = r + cu + wd * Math.cos(tw);
      X = Math.cos(th) * rr; Y = y + cw + wd * Math.sin(tw); Z = Math.sin(th) * rr;
    };
    ribbon(buf, N, fn, lead ? wB(0.3 + 0.5 * hi) : wM(hi), lead ? 2 : 1, lead ? wM(0.4) : wH(0.7), wH(0.2), 2);
    for (let k = 1; k <= 7; k++) {
      fn((k + 0.5 * Math.sin(t * 0.13 + i)) / 8.5, 0);
      dot(buf, X, Y, Z, 0.007 + 0.011 * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 2.3 + k * 1.9)) * (1 + e), lead ? wM(0.8) : wH(0.9));
    }
  }
  const rc = 0.12 * breathe * (1 + 0.2 * h3);
  for (let k = 0; k < 3; k++) ring(k & 1 ? B : A, 0, 0, 0, rc * (1 + 0.28 * k), 28, wM(0.3 + 0.3 * k), k, t * 0.3 + k);
  dot(A, 0, 0, 0, rc * 0.55, wB(0.6));
  dot(B, 0, 0, 0, rc * 1.9, wH(0.5));
}

// ---------------------------------------------------------------------------------------------
// 2. HORSTHUIS: nested fractal cathedral, self-similar vaulted arms receding to the centre
// ---------------------------------------------------------------------------------------------
function archApex(hw, ys, pt) {
  const R = hw * pt;
  return ys + R * Math.sin(Math.acos(clamp((hw - R) / R, -1, 1)));
}
// Pointed arch standing in the vertical plane at distance d from the axis, facing (ca, sa).
function arch(buf, ca, sa, d, cx, y0, hw, ys, pt, n, w, st) {
  const R = hw * pt, cl = cx - hw + R, a1 = Math.acos(clamp((hw - R) / R, -1, 1));
  mv(ca * d - sa * (cx - hw), y0, sa * d + ca * (cx - hw));
  for (let i = 0; i <= n; i++) {
    const a = PI + (a1 - PI) * (i / n), x = cl + R * Math.cos(a);
    ln(buf, ca * d - sa * x, ys + R * Math.sin(a), sa * d + ca * x, w, st);
  }
  for (let i = n - 1; i >= 0; i--) {
    const a = PI + (a1 - PI) * (i / n), x = 2 * cx - (cl + R * Math.cos(a));
    ln(buf, ca * d - sa * x, ys + R * Math.sin(a), sa * d + ca * x, w, st);
  }
  ln(buf, ca * d - sa * (cx + hw), y0, sa * d + ca * (cx + hw), w, st);
}

function horsthuis(A, B) {
  const { t, h1, h2, h3, u1, u2, u3, sym, e, kick } = V;
  const D = clamp(Math.round(sym / 2), 3, 6);
  const Lf = 5 + 2.6 * u1, L = Math.ceil(Lf);
  const q = 0.66 + 0.07 * h2;
  const pt = 1.08 + 0.55 * u2;                    // round arch -> lancet
  const twist = 0.14 * h3 + 0.12 * Math.sin(V.tor);
  const tanD = Math.tan(PI / D), d0 = 0.92 * Math.cos(PI / D) * (1 + 0.04 * kick);
  const rise = 0.68 + 0.14 * h1, sub = 0.6 + 0.22 * u3;
  let pa = 0, ps = 0;
  for (let k = 0; k < L; k++) {
    const grow = k === L - 1 ? sm(Lf - (L - 1)) : 1;
    const s = Math.pow(q, k) * grow;
    if (s < 0.002) continue;
    const d = d0 * s, hw = d * tanD * 0.96;
    const y0 = -0.75 * s, ys = y0 + s * rise, ang0 = t * 0.03 + k * twist;
    const top = archApex(hw, ys, pt);
    for (let j = 0; j < D; j++) {
      const buf = (j + k) & 1 ? B : A, a = ang0 + (j / D) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      arch(buf, ca, sa, d, 0, y0, hw, ys, pt, 10, wB(1 - k / L), 2);
      const ys2 = y0 + (ys - y0) * sub, ys3 = y0 + (ys - y0) * sub * sub;
      for (let m = -1; m <= 1; m += 2) arch(buf, ca, sa, d, m * hw * 0.5, y0, hw * 0.5, ys2, pt, 7, wM(0.7 - 0.4 * k / L), 1);
      for (let m = -3; m <= 3; m += 2) arch(buf, ca, sa, d, m * hw * 0.25, y0, hw * 0.25, ys3, pt, 4, wH(0.7), 1);
      // rose window between the twin lancets
      const yr = (archApex(hw * 0.5, ys2, pt) + top) * 0.5;
      dot(buf, ca * d, yr, sa * d, hw * (0.14 + 0.05 * e), wM(0.5));
      dot(buf, ca * d, yr, sa * d, hw * 0.07, wH(0.8));
      if (k > 0) {
        // vault ribs back to the previous, larger tier
        const pd = d0 * ps, phw = pd * tanD * 0.96, py0 = -0.75 * ps, pys = py0 + ps * rise;
        const a0 = pa + (j / D) * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0);
        for (let m = -1; m <= 1; m += 2) {
          seg(buf, c0 * pd - s0 * m * phw, py0, s0 * pd + c0 * m * phw, ca * d - sa * m * hw, y0, sa * d + ca * m * hw, wH(0.3));
          seg(buf, c0 * pd - s0 * m * phw, pys, s0 * pd + c0 * m * phw, ca * d - sa * m * hw, ys, sa * d + ca * m * hw, wH(0.9));
        }
        seg(buf, c0 * pd, archApex(phw, pys, pt), s0 * pd, ca * d, top, sa * d, wM(0.2));
      }
    }
    pa = ang0; ps = s;
  }
}

// ---------------------------------------------------------------------------------------------
// 3. ENTANGLED: bioluminescent medusa, fluted bell and trailing filaments
// ---------------------------------------------------------------------------------------------
function entangled(A, B) {
  const { t, h1, h2, h3, u1, u3, sym, e, kick } = V;
  const flutes = sym + 4 * u1, depth = 0.5 + 0.12 * h2, lip = 1.06 + 0.16 * u3;
  const bell = (u, th) => {
    const ph = u * PI * 0.5 * lip;
    const pulse = 1 + (0.09 * Math.sin(t * 1.1 - u * 2.6) + 0.06 * kick) * u;
    const r = 0.66 * Math.sin(ph) * pulse * (1 + 0.09 * u * u * fold(th, flutes));
    X = Math.cos(th) * r; Y = 0.3 + depth * Math.cos(ph) - 0.04 * u * Math.sin(t * 1.1 - 2.2); Z = Math.sin(th) * r;
  };
  const M = 24;
  for (let j = 0; j < M; j++) {
    const th = (j / M) * TAU + 0.05 * h3, lead = j % 4 === 0;
    curve(j & 1 ? B : A, 14, lead ? wB(0.4) : j & 1 ? wH(0.6) : wM(0.3), (u) => bell(u, th), lead ? 2 : 1);
  }
  for (let k = 1; k <= 6; k++) {
    const u = k / 6;
    curve(k & 1 ? A : B, 96, k === 6 ? wB(0.8) : wH(0.3 + 0.1 * k), (s) => bell(u, s * TAU), k === 6 ? 2 : 1);
  }
  // trailing quantum filaments, travelling waves that grow toward the tip
  const NT = 20, spread = 0.3 + 0.25 * h1;
  for (let j = 0; j < NT; j++) {
    const buf = j & 1 ? A : B, th0 = ((j + 0.5) / NT) * TAU, len = 0.85 + 0.35 * hsh(j + 11);
    bell(1, th0);
    const rx = X, ry = Y, rz = Z, r0 = Math.sqrt(rx * rx + rz * rz);
    const fil = (s) => {
      const th = th0 + 0.5 * s * Math.sin(s * 4.2 - t * 1.0 + j * 2.1);
      const r = r0 * (1 - spread * s) + 0.08 * s * Math.sin(s * 7 - t * 1.4 + j) * (1 + e);
      X = Math.cos(th) * r; Y = ry - s * len * (1.05 + 0.1 * Math.sin(t * 1.1 + j)); Z = Math.sin(th) * r;
    };
    curve(buf, 34, j % 2 ? wM(0.4) : wH(0.8), fil);
    for (let k = 1; k <= 5; k++) {
      fil(k / 5);
      dot(buf, X, Y, Z, 0.006 + 0.012 * (0.5 + 0.5 * Math.sin(t * 2.1 - k * 1.3 + j * 0.9)), k === 5 ? wM(0.9) : wH(0.8));
    }
    dot(buf, rx, ry, rz, 0.014, wM(0.6));
  }
  // ruffled oral arms
  const NA = clamp(Math.round(sym / 2), 3, 6);
  for (let a = 0; a < NA; a++) {
    const fn = (u, side) => {
      const th = (a / NA) * TAU + 0.6 * Math.sin(u * 3 - t * 0.8 + a);
      const r = 0.04 + 0.15 * u * (1 + 0.3 * Math.sin(u * 6 - t));
      const wd = side * (0.025 + 0.05 * Math.sin(PI * u)), ruf = th + PI * 0.5 + 1.2 * Math.sin(u * 18 - t * 2);
      X = Math.cos(th) * r + wd * Math.cos(ruf); Y = 0.5 - u * 1.2 + wd * 0.4 * Math.sin(ruf); Z = Math.sin(th) * r + wd * Math.sin(ruf);
    };
    ribbon(a & 1 ? B : A, 40, fn, wB(0.2), 2, wM(0.5), wH(0.4), 2);
  }
}

// ---------------------------------------------------------------------------------------------
// 4. LOMAS: differential-growth blossom whose rim folds into ever higher harmonics
// ---------------------------------------------------------------------------------------------
function lomas(A, B) {
  const { t, h1, h2, h3, u1, u2, u3, sym, e, kick } = V;
  const f = sym * 0.5 + 2 + 2 * u1, cup = 0.55 + 0.3 * h3;
  const a2 = 0.5 + 0.5 * h2, a3 = u3 * (0.6 + 0.6 * e);
  const shell = (u, th, sc, yo, ph) => {
    const u2_ = u * u, u4 = u2_ * u2_;
    const ruf = 0.20 * u2_ * fold(th + ph, f) + 0.11 * u4 * a2 * fold(2 * th - ph * 1.7 + t * 0.08, f)
      + 0.055 * u4 * u4 * a3 * fold(3 * th + ph * 2.3 - t * 0.11, f);
    const r = 0.88 * u * (1 + 0.10 * u2_ * fold(th + ph + 0.9, f) + 0.04 * u4 * a2 * fold(2 * th + 1.3, f)) * sc * (1 + 0.04 * kick * u);
    X = Math.cos(th) * r; Y = yo + sc * (-0.42 + cup * Math.pow(u, 1.6) + ruf); Z = Math.sin(th) * r;
  };
  const p0 = t * 0.05 + h1;
  for (let k = 1; k <= 10; k++) {
    const u = Math.pow(k / 10, 0.8), rim = k === 10, n = rim ? 192 : 96;
    curve(k & 1 ? A : B, n, rim ? wB(0.7) : k % 3 === 0 ? wM(0.3) : wH(0.2 + 0.06 * k), (s) => shell(u, s * TAU, 1, 0, p0), rim ? 2 : 1);
  }
  for (let j = 0; j < 40; j++) {
    const th = (j / 40) * TAU;
    curve(j & 1 ? B : A, 12, j % 5 === 0 ? wM(0.7) : wH(0.5), (u) => shell(0.06 + 0.94 * u, th, 1, 0, p0));
  }
  // cellular ridges: a zigzag of cell walls in the outer growth band
  const NC = 64, ub = Math.pow(0.8, 0.8);
  for (let j = 0; j < NC; j++) {
    const b = j & 1 ? A : B;
    shell(ub, (j / NC) * TAU, 1, 0, p0); mv(X, Y, Z);
    shell(1, ((j + 0.5) / NC) * TAU, 1, 0, p0); ln(b, X, Y, Z, wH(0.9));
    if (j % 2 === 0) dot(b, X, Y, Z, 0.008 + 0.006 * e, wM(0.6));
    shell(ub, ((j + 1) / NC) * TAU, 1, 0, p0); ln(b, X, Y, Z, wH(0.9));
  }
  // inner bud, counter-phased
  const bs = 0.42 + 0.08 * h2, by = 0.1 + 0.05 * h1;
  for (let k = 1; k <= 5; k++) {
    curve(k & 1 ? B : A, 72, k === 5 ? wM(0.9) : wH(0.5), (s) => shell(k / 5, s * TAU, bs, by, -p0 * 1.6 + 1));
  }
  for (let j = 0; j < 20; j++) {
    curve(j & 1 ? A : B, 6, wH(0.4), (u) => shell(0.1 + 0.9 * u, (j / 20) * TAU, bs, by, -p0 * 1.6 + 1));
  }
  dot(A, 0, by - 0.42 * bs, 0, 0.03, wB(0.4));
}

// ---------------------------------------------------------------------------------------------
// 5. BUYUKBERBER: nested counter-rotating geodesic domes inside gateway rings
// ---------------------------------------------------------------------------------------------
const ICO_V = [], ICO_E = [], ICO_F = [];
(() => {
  const n = Math.sqrt(1 + PHI * PHI);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    ICO_V.push([0, a / n, (b * PHI) / n], [a / n, (b * PHI) / n, 0], [(a * PHI) / n, 0, b / n]);
  }
  const adj = (i, j) => {
    const p = ICO_V[i], q = ICO_V[j];
    return (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 < 1.25;
  };
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) {
    if (!adj(i, j)) continue;
    ICO_E.push([i, j]);
    for (let k = j + 1; k < 12; k++) if (adj(i, k) && adj(j, k)) ICO_F.push([i, j, k]);
  }
})();

// Barycentric point of a face, blended from flat facet to sphere, optionally stellated.
function geoPoint(a, b, c, wa, wb, wc, r, m, st) {
  const x = a[0] * wa + b[0] * wb + c[0] * wc, y = a[1] * wa + b[1] * wb + c[1] * wc, z = a[2] * wa + b[2] * wb + c[2] * wc;
  const len = Math.sqrt(x * x + y * y + z * z) || 1;
  rot(x, y, z, r * (1 - m + m / len) * (1 + st * 27 * wa * wb * wc));
}

function geodesic(bE, bF, r, f, m, st, wE, sE, wF) {
  for (let e = 0; e < 30; e++) {
    const a = ICO_V[ICO_E[e][0]], b = ICO_V[ICO_E[e][1]];
    for (let i = 0; i <= f; i++) {
      geoPoint(a, b, a, 1 - i / f, i / f, 0, r, m, 0);
      if (i) ln(bE, X, Y, Z, wE, sE); else mv(X, Y, Z);
    }
  }
  for (let q = 0; q < 20; q++) {
    const F = ICO_F[q];
    for (let d = 0; d < 3; d++) {
      const a = ICO_V[F[d]], b = ICO_V[F[(d + 1) % 3]], c = ICO_V[F[(d + 2) % 3]];
      for (let i = 1; i < f; i++) {
        const wa = i / f, n = f - i;
        for (let s = 0; s <= n; s++) {
          const wc = (1 - wa) * (s / n);
          geoPoint(a, b, c, wa, 1 - wa - wc, wc, r, m, st);
          if (s) ln(bF, X, Y, Z, wF); else mv(X, Y, Z);
        }
      }
    }
  }
}

function buyukberber(A, B) {
  const { t, h1, h2, h3, u1, u2, sym, e, kick } = V;
  const m = sm(u1), st = 0.22 * h2 + 0.1 * e, pulse = 1 + 0.05 * kick;
  const r1 = 0.86 * pulse, r2 = r1 * (0.6 + 0.08 * h3), r3 = r2 * (0.52 + 0.1 * h1);
  setRot(t * 0.05 + V.v * 0.3, 0.3 * h3);
  geodesic(A, B, r1, 4, m, st, wB(0.6), 2, wH(0.5));
  for (let i = 0; i < 12; i++) { rot(ICO_V[i][0], ICO_V[i][1], ICO_V[i][2], r1); dot(A, X, Y, Z, 0.022, wB(0.2)); }
  setRot(-t * 0.08 - V.v * 0.5, 0.6 + 0.4 * h1);
  geodesic(B, A, r2, 3, 1 - m, -st, wM(0.7), 1, wH(0.8));
  for (let i = 0; i < 12; i++) { rot(ICO_V[i][0], ICO_V[i][1], ICO_V[i][2], r2); dot(B, X, Y, Z, 0.015, wM(0.6)); }
  setRot(t * 0.13 + V.v, -0.9 + 0.5 * h2);
  geodesic(A, B, r3, 2, m, st * 2, wM(0.2), 1, wH(0.2));
  dot(A, 0, 0, 0, r3 * 0.3, wB(0.9));
  // gateway: a tunnel of portal rings and polygonal frames along Z
  const G = 5, gap = 0.2 + 0.08 * h2, gon = clamp(sym, 3, 12);
  for (let k = 0; k < G; k++) {
    const z = (k - (G - 1) / 2) * gap, mid = k === 2;
    const rr = 0.98 - 0.05 * Math.abs(k - 2) * (1 + h1);
    ring(k & 1 ? B : A, 0, 0, z, rr, 80, mid ? wB(0.9) : wM(0.5), 1, 0, mid ? 2 : 1);
    const ph = t * 0.04 * (k & 1 ? -1 : 1) + k * 0.3 * h3;
    ring(k & 1 ? A : B, 0, 0, z, rr * (0.94 - 0.05 * u2), gon, wH(0.9), 1, ph);
    if (k < G - 1) for (let j = 0; j < gon; j++) {
      const a = ph + (j / gon) * TAU, a2 = t * 0.04 * (k & 1 ? 1 : -1) + (k + 1) * 0.3 * h3 + (j / gon) * TAU;
      const r0 = rr * (0.94 - 0.05 * u2), rn = (0.98 - 0.05 * Math.abs(k - 1) * (1 + h1)) * (0.94 - 0.05 * u2);
      seg(B, Math.cos(a) * r0, Math.sin(a) * r0, z, Math.cos(a2) * rn, Math.sin(a2) * rn, z + gap, wH(0.3));
    }
  }
}

// ---------------------------------------------------------------------------------------------
// 6. IKEDA: datamatics monolith, barcode planes, prime ticks and binary cubes
// ---------------------------------------------------------------------------------------------
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];
// A bit that stays near 0 or 1 and flips quickly but continuously.
const bit = (x) => sm(clamp(0.5 + 2.4 * Math.sin(x)));

function ikeda(A, B) {
  const { t, v, h1, h2, u3, sym, e, kick } = V;
  const hx = 0.27 + 0.07 * h1, hy = 0.86, hz = hx / PHI * (1 + 0.2 * h2);
  box(A, 0, 0, 0, hx, hy, hz, wB(0.8), 0, 2);
  // front plane: horizontal barcode
  const NB = 130, rate = 5 + 3 * e;
  for (let i = 0; i < NB; i++) {
    const y = -hy + ((i + 0.5) / NB) * 2 * hy;
    const on = bit(i * i * 0.37 + v * rate * (1 + (i % 7) * 0.23));
    const len = (0.08 + 0.92 * on) * (0.35 + 0.65 * hsh(i + Math.floor(sym)));
    seg(i & 1 ? A : B, -hx, y, hz, -hx + 2 * hx * len, y, hz, i % 11 === 0 ? wM(0.8) : wH(hsh(i * 3)));
  }
  // back plane: vertical barcode, orthogonal to the front
  for (let i = 0; i < 64; i++) {
    const x = -hx + ((i + 0.5) / 64) * 2 * hx;
    const len = 0.1 + 0.9 * bit(i * 1.93 - v * rate * (0.6 + (i % 5) * 0.31));
    seg(B, x, hy, -hz, x, hy - 2 * hy * len, -hz, i % 8 === 0 ? wM(0.3) : wH(0.3));
  }
  // two detached side planes with depth-wise bars
  for (let s = -1; s <= 1; s += 2) {
    const px = s * (hx + 0.2 + 0.06 * h2);
    for (let i = 0; i < 56; i++) {
      const y = -hy + ((i + 0.5) / 56) * 2 * hy, on = bit(i * 2.71 + s + v * rate * 0.7 * (1 + (i % 3) * 0.4));
      seg(s < 0 ? A : B, px, y, -hz * on, px, y, hz * on, i % 9 === 0 ? wM(0.5) : wH(0.6));
    }
  }
  // prime-spaced coordinate ticks on three axes
  const ax = -hx - 0.1, ay = -hy - 0.07;
  seg(A, ax, -hy, hz, ax, hy, hz, wM(0.4));
  seg(A, -0.8, ay, hz, 0.8, ay, hz, wM(0.4));
  seg(B, hx, ay, -0.6, hx, ay, 0.6, wM(0.4));
  for (let i = 0; i < 25; i++) {
    const p = PRIMES[i] / 97, tick = PRIMES[i] % 4 === 1 ? 0.045 : 0.022;
    seg(A, ax, -hy + p * 2 * hy, hz, ax - tick, -hy + p * 2 * hy, hz, wH(0.9));
    seg(A, -0.8 + p * 1.6, ay, hz, -0.8 + p * 1.6, ay - tick, hz, wH(0.9));
    seg(B, hx, ay, -0.6 + p * 1.2, hx, ay - tick, -0.6 + p * 1.2, wH(0.9));
  }
  // binary data cubes: a register beside the monolith
  const cols = 2 + (sym % 3), rows = 12, cs = 0.034;
  for (let ix = 0; ix < cols; ix++) for (let iy = 0; iy < rows; iy++) for (let iz = 0; iz < 2; iz++) {
    const id = ix * 29 + iy * 7 + iz * 13;
    const on = bit(id * 1.37 + v * rate * (0.5 + hsh(id) * 0.9) + iy * 0.4);
    if (on < 0.06) continue;
    const cx = hx + 0.36 + ix * 0.1, cy = -0.6 + iy * 0.105, cz = (iz - 0.5) * 0.11;
    box((ix + iy) & 1 ? A : B, cx, cy, cz, cs * on, cs * on, cs * on, id % 5 === 0 ? wM(0.6) : wH(0.8));
  }
  // scan frames sweeping the monolith
  for (let k = 0; k < 3; k++) {
    const y = hy * Math.sin(t * (0.21 + 0.07 * k) + k * 2.1 + v), g = 1.12 + 0.1 * k + 0.1 * kick;
    box(B, 0, y, 0, hx * g, 0, hz * g, k === 0 ? wB(0.1) : wM(0.6), 0, k === 0 ? 2 : 1);
  }
  for (let i = 0; i < 48; i++) {
    const on = bit(i * 0.91 + v * rate * 0.8 + u3 * 3);
    dot(i & 1 ? A : B, -hx + ((i % 6) + 0.5) / 6 * 2 * hx, -hy + (Math.floor(i / 6) + 0.5) / 8 * 2 * hy, hz, 0.004 + 0.007 * on, wH(0.9));
  }
}

// ---------------------------------------------------------------------------------------------
// 7. KUROKAWA: cosmic shockwave strata cleaved by vertical data beams
// ---------------------------------------------------------------------------------------------
function kurokawa(A, B) {
  const { t, h1, h2, h3, u1, u2, sym, e, kick } = V;
  const Nf = 7 + 4 * u1, N = Math.ceil(Nf), f = sym * 0.5 + 3 * u2;
  const lens = 0.35 + 0.35 * (0.5 + 0.5 * h2), tw = 0.25 * h3 + 0.3 * Math.sin(V.tor);
  const stratum = (k) => clamp(((k + 0.5) / Nf - 0.5) * 1.7, -0.9, 0.9);
  for (let k = 0; k < N; k++) {
    const grow = k === N - 1 ? sm(Nf - (N - 1)) : 1;
    const y = stratum(k), mid = Math.abs(y) < 0.1;
    const Rk = 0.93 * (1 - lens * Math.pow(Math.abs(y), 1.5)) * grow;
    const front = t * 0.5 + k * 1.9;                // a shock front travelling round the stratum
    for (let m = 0; m < 3; m++) {
      const buf = (k + m) & 1 ? B : A;
      const rb = Rk * (0.42 + 0.29 * m) + 0.04 * Math.sin(t * 0.6 + k + m * 2.1) * grow;
      const amp = (0.03 + 0.03 * m) * (1 + 1.5 * e) + 0.03 * kick;
      const w = m === 2 ? (mid ? wB(0.8) : wM(0.6)) : m === 1 ? wH(0.9) : wH(0.3);
      curve(buf, 72, w, (s) => {
        const th = s * TAU;
        let dth = (th - front) % TAU; if (dth < -PI) dth += TAU; else if (dth > PI) dth -= TAU;
        const r = rb * (1 + amp * fold(th + k * tw, f) + 0.1 * Math.exp(-dth * dth * 14) * (m + 1) / 3);
        X = Math.cos(th) * r; Y = y + 0.02 * Math.sin(th * 3 + t * 0.7 + k) * grow; Z = Math.sin(th) * r;
      }, m === 2 && mid ? 2 : 1);
    }
    // data ticks standing on the outer front
    for (let j = 0; j < 44; j++) {
      const th = (j / 44) * TAU + k * tw, r = Rk * 1.02;
      const hgt = 0.012 + 0.05 * bit(j * 1.7 + k * 3.1 + V.v * 6) * hsh(j + k * 17);
      seg(k & 1 ? A : B, Math.cos(th) * r, y, Math.sin(th) * r, Math.cos(th) * r, y + hgt * grow, Math.sin(th) * r, wH(0.6));
    }
  }
  // vertical beams
  const NBm = clamp(sym, 3, 12), rb = 0.4 + 0.12 * h1;
  for (let j = 0; j < NBm; j++) {
    const th = (j / NBm) * TAU + t * 0.02, x = Math.cos(th) * rb, z = Math.sin(th) * rb;
    curve(j & 1 ? B : A, 8, wB(0.4), (u) => { X = x; Y = -0.96 + 1.92 * u; Z = z; }, 2);
    for (let k = 0; k < N; k++) dot(j & 1 ? B : A, x, stratum(k), z, 0.012 + 0.008 * e, wM(0.9));
    for (let s = 0; s < 2; s++) {
      const t2 = th + (s + 0.5) * (TAU / NBm / 2), ro = 0.72 + 0.1 * s;
      seg(s ? A : B, Math.cos(t2) * ro, -0.8, Math.sin(t2) * ro, Math.cos(t2) * ro, 0.8, Math.sin(t2) * ro, wH(0.4));
    }
  }
  seg(A, 0, -1, 0, 0, 1, 0, wM(0.9));
}

// ---------------------------------------------------------------------------------------------
// 8. QUAYOLA: faceted polyhedral canopy swaying in an algorithmic wind
// ---------------------------------------------------------------------------------------------
const Q_R = 11, Q_C = 24;
const QP = new Float32Array(Q_R * Q_C * 3);

function quayola(A, B) {
  const { t, h1, h2, h3, u1, u2, sym, e, kick } = V;
  const facet = 0.1 + 0.16 * u1, span = 0.5 + 0.1 * h2, lob = sym * 0.5 + u2, tall = 0.72 + 0.14 * h3;
  for (let i = 0; i < Q_R; i++) for (let j = 0; j < Q_C; j++) {
    const id = i * Q_C + j, u = i / (Q_R - 1);
    const ph = (0.06 + span * u) * PI + (hsh(id) - 0.5) * 0.09;
    const th = ((j + 0.5 * (i & 1)) / Q_C) * TAU + (hsh(id + 500) - 0.5) * 0.16;
    const r = 0.84 * (1 + (hsh(id + 900) - 0.5) * 2 * facet + 0.1 * u * fold(th + h1, lob)) * (1 + 0.04 * kick);
    const sway = u * (0.05 + 0.05 * e);
    const x = Math.sin(ph) * Math.cos(th) * r, y = 0.12 + tall * Math.cos(ph) * r, z = Math.sin(ph) * Math.sin(th) * r;
    QP[id * 3] = x + sway * Math.sin(t * 0.5 + y * 3 + z * 2);
    QP[id * 3 + 1] = y + sway * 0.6 * Math.sin(t * 0.37 + x * 4 + j);
    QP[id * 3 + 2] = z + sway * Math.cos(t * 0.43 + y * 2.5 + x * 2);
  }
  const P = (id) => { X = QP[id * 3]; Y = QP[id * 3 + 1]; Z = QP[id * 3 + 2]; };
  const link = (buf, a, b, w, st) => { P(a); mv(X, Y, Z); P(b); ln(buf, X, Y, Z, w, st); };
  for (let i = 0; i < Q_R; i++) for (let j = 0; j < Q_C; j++) {
    const id = i * Q_C + j, right = i * Q_C + ((j + 1) % Q_C), rim = i === Q_R - 1;
    link(i & 1 ? B : A, id, right, rim ? wB(0.6) : i % 3 === 0 ? wM(0.7) : wM(0.1), rim ? 2 : 1);
    if (!rim) {
      // triangulate each quad; row offset alternates so the diagonal flips per row
      const dn = id + Q_C, dj = (i + 1) * Q_C + ((j + (i & 1 ? 1 : Q_C - 1)) % Q_C);
      link(j & 1 ? A : B, id, dn, j % 4 === 0 ? wM(0.4) : wH(0.9), 1);
      link(j & 1 ? B : A, id, dj, wH(0.5), 1);
      // Voronoi dual: centroid of this facet to the centroid of the next
      const n2 = i * Q_C + ((j + 1) % Q_C), d2 = (i + 1) * Q_C + ((j + 1) % Q_C);
      const cx = (QP[id * 3] + QP[dn * 3] + QP[right * 3]) / 3, cy = (QP[id * 3 + 1] + QP[dn * 3 + 1] + QP[right * 3 + 1]) / 3, cz = (QP[id * 3 + 2] + QP[dn * 3 + 2] + QP[right * 3 + 2]) / 3;
      const ex = (QP[n2 * 3] + QP[d2 * 3] + QP[dn * 3]) / 3, ey = (QP[n2 * 3 + 1] + QP[d2 * 3 + 1] + QP[dn * 3 + 1]) / 3, ez = (QP[n2 * 3 + 2] + QP[d2 * 3 + 2] + QP[dn * 3 + 2]) / 3;
      seg(B, cx * 0.93, cy * 0.93, cz * 0.93, ex * 0.93, ey * 0.93, ez * 0.93, wH(0.1));
    }
    P(id);
    dot((i + j) & 1 ? A : B, X, Y, Z, 0.006 + 0.008 * (0.5 + 0.5 * Math.sin(t * 1.3 + id * 0.7)) + 0.006 * e, rim ? wM(0.8) : wH(0.9));
  }
  // faceted trunk: every third rim vertex converges on the stem
  const base = (Q_R - 1) * Q_C, waist = 0.1 + 0.06 * h1;
  for (let j = 0; j < Q_C; j += 3) {
    const a = (j / Q_C) * TAU + 0.3 * h3, wx = Math.cos(a) * waist, wz = Math.sin(a) * waist;
    P(base + j); mv(X, Y, Z);
    ln(A, wx * 1.8, -0.45, wz * 1.8, wM(0.5));
    ln(A, wx, -0.72, wz, wM(0.5));
    ln(A, wx * 1.5, -0.95, wz * 1.5, wB(0.2), 2);
    const a2 = ((j + 3) / Q_C) * TAU + 0.3 * h3;
    seg(B, wx * 1.8, -0.45, wz * 1.8, Math.cos(a2) * waist, -0.72, Math.sin(a2) * waist, wH(0.8));
    seg(B, wx, -0.72, wz, Math.cos(a2) * waist * 1.5, -0.95, Math.sin(a2) * waist * 1.5, wH(0.8));
  }
}

// ---------------------------------------------------------------------------------------------
// 9. AKTEN: eighteen phase-offset pendulums, coupled wave ribbons and Lissajous trails
// ---------------------------------------------------------------------------------------------
function akten(A, B) {
  const { t, h1, h2, h3, u3, sym, e, kick } = V;
  const NP = 18, tau = t * 0.5;
  const n0 = 24 + 8 * h1;                         // cycles before the whole bank realigns
  const ratio = 1.5 + 0.5 * h2;                   // Lissajous ratio of the second swing axis
  const amp = 0.5 + 0.1 * e + 0.05 * kick, amp2 = 0.2 + 0.25 * u3, del = (PI / clamp(sym, 3, 16)) * (1 + h3);
  const taper = 0.026 + 0.012 * h3;
  const bob = (i, ta) => {
    const om = 2.2 * (n0 + i) / n0, L = 1.6 / ((1 + taper * i) * (1 + taper * i));
    const al = amp * Math.sin(om * ta), be = amp2 * Math.sin(om * ta * ratio + del);
    X = L * Math.sin(al); Y = 0.9 - L * Math.cos(al) * Math.cos(be); Z = (i / (NP - 1) - 0.5) * 1.7 + L * Math.sin(be) * 0.4;
  };
  curve(A, 6, wB(0.9), (u) => { X = 0; Y = 0.9; Z = -0.92 + 1.84 * u; }, 2);
  for (let i = 0; i < NP; i++) {
    const buf = i & 1 ? B : A, z0 = (i / (NP - 1) - 0.5) * 1.7;
    bob(i, tau);
    const bx = X, by = Y, bz = Z;
    seg(buf, 0, 0.9, z0, bx, by, bz, wH(0.5));
    dot(buf, bx, by, bz, 0.026, wB(0.3));
    dot(buf, bx, by, bz, 0.012, wM(0.9));
    curve(buf, 44, i % 3 === 0 ? wM(0.6) : wH(0.8), (u) => bob(i, tau - u * 1.3));
  }
  // wave ribbons: the bank sampled as a continuous string, now and at earlier moments
  for (let k = 0; k < 10; k++) {
    const ta = tau - k * 0.13;
    curve(k & 1 ? A : B, 68, k === 0 ? wB(0.5) : k % 3 === 0 ? wM(0.2) : wH(0.9 - 0.08 * k), (u) => bob(u * (NP - 1), ta), k === 0 ? 2 : 1);
  }
}

// ---------------------------------------------------------------------------------------------
// 10. ZHESTKOV: sphere-mass lattice swelling under gravitational waves
// ---------------------------------------------------------------------------------------------
const Z_N = 48;
const ZP = new Float32Array(Z_N * 3);

function zhestkov(A, B) {
  const { t, h1, h2, h3, u2, sym, e, kick } = V;
  const ga = PI * (3 - Math.sqrt(5)) * (1 + 0.012 * h1);
  const kw = 3 + 2 * h2, lobes = Math.round(sym / 4);
  for (let i = 0; i < Z_N; i++) {
    const yy = 1 - (2 * (i + 0.5)) / Z_N, rr = Math.sqrt(1 - yy * yy), th = i * ga + t * 0.05;
    const g = Math.sin(kw * yy + lobes * th - t * 0.8);
    const R = 0.64 * (1 + 0.15 * g * (0.6 + e)) * (1 + 0.05 * kick);
    const x = Math.cos(th) * rr * R, y = yy * R, z = Math.sin(th) * rr * R;
    ZP[i * 3] = x; ZP[i * 3 + 1] = y; ZP[i * 3 + 2] = z;
    const rho = 0.05 * (1.3 + 0.7 * Math.sin(t * 0.7 + i * 0.9 + 3 * yy)) * (1 + 0.3 * u2);
    const buf = i & 1 ? B : A;
    dot(buf, x, y, z, rho, i % 6 === 0 ? wB(0.2) : wM(0.5));
    ring(buf, x, y, z, rho, 12, wH(0.7), 0, t * 0.4 + i);
    ring(buf, x, y, z, rho, 12, wH(0.3), 2, -t * 0.3 + i);
  }
  // lattice: Fibonacci neighbours
  for (let i = 0; i < Z_N; i++) for (let s = 0; s < 2; s++) {
    const j = i + (s ? 13 : 8);
    if (j < Z_N) seg(s ? B : A, ZP[i * 3], ZP[i * 3 + 1], ZP[i * 3 + 2], ZP[j * 3], ZP[j * 3 + 1], ZP[j * 3 + 2], s ? wH(0.4) : wH(0.9));
  }
  // central mass
  const rc = 0.24 * (1 + 0.12 * Math.sin(t * 0.8) + 0.1 * kick);
  dot(A, 0, 0, 0, rc, wB(0.9));
  for (let a = 0; a < 3; a++) ring(a & 1 ? B : A, 0, 0, 0, rc, 48, wB(0.3), a, t * 0.1, 2);
  // orbital rings rippled by the same wave
  const K = clamp(Math.round(sym / 2) + 1, 3, 8);
  for (let k = 0; k < K; k++) {
    const buf = k & 1 ? A : B, ro = 0.9 + 0.05 * Math.sin(k * 2.1 + V.v);
    setRot(k * 1.3 + t * 0.03, (k / K) * PI + 0.3 * h3);
    curve(buf, 96, k % 3 === 0 ? wM(0.9) : wM(0.2), (s) => {
      const a = s * TAU, r = ro * (1 + 0.035 * (1 + e) * Math.sin(a * (3 + k) - t * 0.9));
      rot(Math.cos(a) * r, 0, Math.sin(a) * r);
    });
    const am = t * (0.2 + 0.05 * k) + k * 2.4;
    rot(Math.cos(am) * ro, 0, Math.sin(am) * ro);
    dot(buf, X, Y, Z, 0.026, wB(0.5));
    dot(buf, X, Y, Z, 0.045, wH(0.6));
  }
}

// ---------------------------------------------------------------------------------------------
// 11. SIMONAA: Physarum transport hyphae and reaction-diffusion bands wrapping a torus
// ---------------------------------------------------------------------------------------------
function simonaa(A, B) {
  const { t, h1, h2, h3, u1, u3, sym, e, kick } = V;
  const R = 0.62, r0 = 0.24 * (1 + 0.12 * h3) * (1 + 0.06 * kick);
  setRot(0, 0.5 + 0.15 * h2);
  const TP = (th, ph, lift) => {
    const rr = r0 + lift;
    rot((R + rr * Math.cos(ph)) * Math.cos(th), rr * Math.sin(ph), (R + rr * Math.cos(ph)) * Math.sin(th));
  };
  const K = clamp(Math.round(sym * 0.75), 4, 8);
  const wind = 1 + 2 * u1, mean = 0.35 + 0.3 * u3, reach = 0.75 + 0.45 * h1;
  for (let m = 0; m < K; m++) {
    const buf = m & 1 ? B : A, t0 = (m / K) * TAU, p0 = m * 2.4;
    const mainTh = (u) => t0 + u * TAU * 0.92;
    const mainPh = (u) => p0 + wind * u * TAU * 0.92 + mean * Math.sin(u * 9 + m * 1.7 + t * 0.15) + 0.2 * Math.sin(u * 23 - t * 0.2 + m);
    curve(buf, 72, wB(0.3 + 0.1 * (m % 3)), (u) => TP(mainTh(u), mainPh(u), 0.012), 2);
    for (let b = 0; b < 9; b++) {
      const ub = (b + 0.5) / 9, side = b & 1 ? 1 : -1, hb = hsh(m * 31 + b);
      const tb = mainTh(ub), pb = mainPh(ub), len = reach * (0.6 + 0.6 * hb) * (0.8 + 0.2 * Math.sin(t * 0.3 + b + m));
      const bth = (s) => tb + s * 0.22 * (hb - 0.3) + 0.05 * Math.sin(s * 5 + b);
      const bph = (s) => pb + side * s * len + 0.12 * Math.sin(s * 6 + m + t * 0.2);
      curve(buf, 8, wM(0.3 + 0.5 * hb), (s) => TP(bth(s), bph(s), 0.008));
      for (let w = 0; w < 2; w++) {
        const s0 = w ? 1 : 0.55, dir = w ? side : -side;
        curve(b & 1 ? A : B, 4, wH(0.7), (s) => TP(bth(s0) + dir * s * 0.13, bph(s0) + side * s * len * 0.35, 0.004));
        TP(bth(s0) + dir * 0.13, bph(s0) + side * len * 0.35, 0.004);
        dot(b & 1 ? A : B, X, Y, Z, 0.006 + 0.007 * (0.5 + 0.5 * Math.sin(t * 1.5 + b * 2 + m + w)), wH(0.9));
      }
      TP(tb, pb, 0.012);
      dot(buf, X, Y, Z, 0.011, wM(0.7));
    }
    // nutrient packets pumped along the main vein
    for (let p = 0; p < 4; p++) {
      const s = t * 0.05 + p / 4 + m * 0.13, u = s - Math.floor(s);
      TP(mainTh(u), mainPh(u), 0.012);
      dot(buf, X, Y, Z, (0.012 + 0.018 * (1 + e)) * Math.sin(PI * u), wB(0.6));
    }
  }
  // reaction-diffusion labyrinth bands
  for (let k = 0; k < 10; k++) {
    const pk = (k / 10) * TAU;
    curve(k & 1 ? A : B, 72, wH(0.15 + 0.03 * k), (s) => {
      const th = s * TAU;
      TP(th, pk + 0.22 * Math.sin(th * 5 + k * 1.3 + t * 0.1) * Math.sin(th * 3 - k + V.v), 0);
    });
  }
}

// ---------------------------------------------------------------------------------------------
// 12. NERVOUS: leaf-venation dome, recursive veins and lace ribs from a central stem
// ---------------------------------------------------------------------------------------------
function nervous(A, B) {
  const { t, h1, h2, h3, u1, u2, sym, e, kick } = V;
  const P = clamp(sym, 5, 9), PM = 0.62 * PI, Rd = 0.85 * (1 + 0.04 * kick);
  const drop = 0.8 + 0.12 * h3, top = 0.72;
  const DP = (th, ph, lift) => {
    const r = Rd * (1 + lift + 0.03 * Math.sin(ph * 4 - t * 0.4) * (ph / PM));
    X = Math.sin(ph) * Math.cos(th) * r; Y = top - r * (1 - Math.cos(ph)) * drop; Z = Math.sin(ph) * Math.sin(th) * r;
  };
  const Df = 4 + u1, last = sm(Df - 4);             // the fifth order of veins grows in and out
  const rho = 0.72 + 0.1 * h2;
  const len0 = (PM - 0.04) * (1 - rho) / (1 - Math.pow(rho, 4) + Math.pow(rho, 4) * (1 - rho) * last);
  const asym = 0.35 + 0.3 * u2, spr0 = (TAU / P) * (0.3 + 0.08 * h1), sway = 0.04 * Math.sin(t * 0.3);
  const vein = (buf, ta, tb, p0, len, spr, d, id) => {
    const p1 = Math.min(p0 + len, PM);
    const w = d === 0 ? wB(0.8) : d === 1 ? wM(0.9) : d === 2 ? wM(0.2) : wH(1.2 - 0.25 * d);
    for (let i = 0; i <= 5; i++) {
      const u = i / 5;
      DP(ta + (tb - ta) * sm(u) + sway * u * d, p0 + (p1 - p0) * u, 0);
      if (i) ln(buf, X, Y, Z, w, d === 0 ? 2 : 1); else mv(X, Y, Z);
    }
    if (d >= 4) {
      dot(buf, X, Y, Z, 0.007 + 0.006 * (0.5 + 0.5 * Math.sin(t * 1.4 + id)) + 0.005 * e, wM(0.5));
      return;
    }
    const nl = len * rho * (d === 3 ? last : 1), flip = (id + d) & 1 ? 1 : -1;
    vein(buf, tb, tb + flip * spr * asym, p1, nl, spr * 0.56, d + 1, id * 2);
    vein(buf, tb, tb - flip * spr, p1, nl, spr * 0.56, d + 1, id * 2 + 1);
  };
  for (let j = 0; j < P; j++) {
    const th = (j / P) * TAU + t * 0.015;
    vein(j & 1 ? B : A, th, th, 0.04, len0, spr0, 0, j + 1);
  }
  // lace: scalloped latitude ribs at each branching order, more scallops further out
  let ph = 0.04;
  for (let k = 0; k < 4; k++) {
    ph += len0 * Math.pow(rho, k);
    const php = Math.min(ph, PM), sc = P * (k + 1);
    curve(k & 1 ? A : B, 96 + 48 * k, wH(0.3 + 0.15 * k), (s) => {
      const th = s * TAU + t * 0.015;
      DP(th, php - 0.035 * (0.5 + 0.5 * Math.cos(sc * th)), 0.004);
    });
  }
  curve(A, 120, wB(0.2), (s) => {
    const th = s * TAU + t * 0.015;
    DP(th, PM + 0.03 * Math.abs(Math.sin(P * th)), 0);
  }, 2);
  for (let j = 0; j < P * 8; j++) {
    const th = ((j + 0.5) / (P * 8)) * TAU + t * 0.015;
    DP(th, PM - 0.07, 0);
    dot(j & 1 ? A : B, X, Y, Z, 0.012 + 0.004 * Math.sin(j * 1.7 + V.v * 3), wH(0.8));
  }
  // stem and buttress ribs
  curve(A, 8, wB(1), (u) => { X = 0.02 * Math.sin(u * 5 + t * 0.4) * (1 - u); Y = -0.95 + (top + 0.95) * u; Z = 0.02 * Math.cos(u * 4 + t * 0.3) * (1 - u); }, 3);
  for (let j = 0; j < P; j++) {
    const th = ((j + 0.5) / P) * TAU + t * 0.015;
    DP(th, PM, 0);
    const rx = X, ry = Y, rz = Z;
    curve(B, 10, wM(0.4), (u) => { const k = (1 - u) * (1 - u); X = rx * k; Y = ry + (-0.95 - ry) * u * u; Z = rz * k; });
  }
}

// ---------------------------------------------------------------------------------------------
// 13. BARRI: perspective frames, harmonic rings and suspended sonic spheres receding along Z
// ---------------------------------------------------------------------------------------------
function barri(A, B) {
  const { t, h1, h2, h3, u2, sym, e, kick } = V;
  const N = 10, rho = 0.8 + 0.09 * h1, aspect = 1 + 0.45 * h2;
  const twist = 0.11 * h3 + 0.15 * Math.sin(V.tor) + 0.02 * Math.sin(t * 0.1), gon = clamp(sym, 3, 12);
  const norm = 1 - Math.pow(rho, N - 1);
  const level = (k) => {
    const zz = 0.92 - 1.84 * (1 - Math.pow(rho, k)) / norm;
    const s = 0.95 * (0.3 + 0.7 * Math.pow(rho, k)) * (1 + 0.04 * kick * (k & 1 ? 1 : -1));
    return [zz, s, k * twist];
  };
  const corner = (k, c) => {
    const [zz, s, a] = level(k);
    const hw = s * (aspect > 1 ? 1 : aspect) * 0.72, hh = s * (aspect > 1 ? 1 / aspect : 1) * 0.72;
    const x = (c === 0 || c === 3 ? -1 : 1) * hw, y = (c < 2 ? -1 : 1) * hh;
    X = x * Math.cos(a) - y * Math.sin(a); Y = x * Math.sin(a) + y * Math.cos(a); Z = zz;
  };
  for (let k = 0; k < N; k++) {
    const [zz, s, a] = level(k), buf = k & 1 ? B : A, lead = (k & 1) === 0;
    for (let c = 0; c < 4; c++) {
      corner(k, c);
      const x0 = X, y0 = Y;
      corner(k, (c + 1) & 3);
      const x1 = X, y1 = Y;
      curve(buf, 6, lead ? wB(0.9 - 0.08 * k) : wM(0.3), (u) => { X = x0 + (x1 - x0) * u; Y = y0 + (y1 - y0) * u; Z = zz; }, lead ? 2 : 1);
      if (k < N - 1) {
        corner(k + 1, c);
        seg(k & 1 ? A : B, x0, y0, zz, X, Y, Z, wH(0.5));
      }
    }
    // harmonic ring: the k-th partial as a standing wave
    const rr = s * 0.72 * Math.min(aspect, 1 / aspect), har = k + 2;
    const sw = (0.03 + 0.05 * e) * Math.sin(t * (0.5 + 0.11 * k) + k);
    curve(k & 1 ? A : B, 72, wM(0.8 - 0.05 * k), (u) => {
      const th = u * TAU, r = rr * (1 + sw * Math.sin(har * th));
      X = Math.cos(th + a) * r; Y = Math.sin(th + a) * r; Z = zz + 0.5 * sw * rr * Math.cos(har * th);
    });
    ring(buf, 0, 0, zz, rr * (0.5 + 0.2 * u2), gon, wH(0.8), 1, -a * 2 + t * 0.03);
    // suspended spheres riding the ring
    for (let j = 0; j < 3; j++) {
      const th = a + (j / 3) * TAU + t * 0.07 * (k & 1 ? 1 : -1) + k;
      const sx = Math.cos(th) * rr, sy = Math.sin(th) * rr, sr = (0.022 + 0.03 * s) * (1 + 0.3 * e);
      dot(buf, sx, sy, zz, sr, j === 0 ? wB(0.2) : wM(0.6));
      ring(buf, sx, sy, zz, sr, 12, wH(0.6), 0);
      seg(buf, sx, sy + sr, zz, sx, sy + sr + 0.1 * s, zz, wH(0.3));
    }
  }
  dot(A, 0, 0, level(N - 1)[0], 0.02, wB(0.9));
}

// ---------------------------------------------------------------------------------------------
// 14. KWOK: golden-ratio subdivision swarm inside an octahedron that turns into a cube
// ---------------------------------------------------------------------------------------------
function kwok(A, B) {
  const { t, v, h1, h2, h3, u2, sym, e, kick } = V;
  const g = 0.5 + 0.118 * h1;                     // 0.382 .. 0.618: both golden cuts
  const gap = 0.12 + 0.14 * u2, ex = 0.06 + 0.2 * e + 0.08 * kick, DM = 7;
  const spin = t * 0.04;
  const split = (cx, cy, cz, hx, hy, hz, d, id) => {
    if (d === 0 || d === 2 || d === 4) {
      box(d === 4 ? B : A, cx, cy, cz, hx, hy, hz, d === 0 ? wB(0.3) : d === 2 ? wM(0.4) : wH(0.3), 0, d === 0 ? 2 : 1);
    }
    if (d === DM) {
      const buf = id & 1 ? B : A, k = 1 + ex, s = 1 - gap;
      const px = cx * k, py = cy * k, pz = cz * k;
      box(buf, px, py, pz, hx * s, hy * s, hz * s, id % 5 === 0 ? wM(0.7) : wH(0.7));
      // agent heading: swirl round the axis with a personal vertical drift
      let dx = -pz, dy = 0.3 * Math.sin(v * 2 + id), dz = px;
      const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6, al = (0.07 + 0.05 * e) / dl;
      dx *= al; dy *= al; dz *= al;
      const lead = id % 8 === 0, w = lead ? wB(0.1) : wM(0.5), tx = px + dx, ty = py + dy, tz = pz + dz;
      seg(buf, px, py, pz, tx, ty, tz, w, lead ? 2 : 1);
      seg(buf, tx, ty, tz, tx - dx * 0.35 - dz * 0.22, ty - dy * 0.35 + 0.012, tz - dz * 0.35 + dx * 0.22, w);
      seg(buf, tx, ty, tz, tx - dx * 0.35 + dz * 0.22, ty - dy * 0.35 - 0.012, tz - dz * 0.35 - dx * 0.22, w);
      dot(buf, px, py, pz, 0.006, wH(0.9));
      return;
    }
    const ax = d % 3, gg = id & 1 ? g : 1 - g;
    const h = ax === 0 ? hx : ax === 1 ? hy : hz, c = ax === 0 ? cx : ax === 1 ? cy : cz;
    const h1_ = h * gg, c1 = c - h + h1_, h2_ = h - h1_, c2 = c + h - h2_;
    split(ax === 0 ? c1 : cx, ax === 1 ? c1 : cy, ax === 2 ? c1 : cz, ax === 0 ? h1_ : hx, ax === 1 ? h1_ : hy, ax === 2 ? h1_ : hz, d + 1, id * 2);
    split(ax === 0 ? c2 : cx, ax === 1 ? c2 : cy, ax === 2 ? c2 : cz, ax === 0 ? h2_ : hx, ax === 1 ? h2_ : hy, ax === 2 ? h2_ : hz, d + 1, id * 2 + 1);
  };
  const c0 = 0.5 + 0.04 * h3;
  split(0, 0, 0, c0, c0, c0, 0, 1);
  // twelve edges, each turning about its own midpoint: octahedron (al = 0) -> cube (al = 90 deg)
  const mk = sm(0.5 + 0.5 * h2), al = mk * PI * 0.5, ca = Math.cos(al), sa = Math.sin(al);
  const oh = 0.98 / Math.SQRT2, cube = c0 + 0.12;  // octahedron half-edge, cube half-edge
  const hl = oh + (cube - oh) * mk, md = oh + (cube * Math.SQRT2 - oh) * mk;
  setRot(spin * (1 + Math.round(sym / 4) * 0.25), 0);
  for (let p = 0; p < 3; p++) for (let s1 = -1; s1 <= 1; s1 += 2) for (let s2 = -1; s2 <= 1; s2 += 2) {
    // midpoint direction lies in the plane of axes (p, p+1); the cube edge runs along axis p+2
    const m = [0, 0, 0], eo = [0, 0, 0], ec = [0, 0, 0];
    m[p] = s1 * Math.SQRT1_2; m[(p + 1) % 3] = s2 * Math.SQRT1_2;
    eo[p] = -s2 * Math.SQRT1_2; eo[(p + 1) % 3] = s1 * Math.SQRT1_2;
    ec[(p + 2) % 3] = 1;
    const ex_ = (eo[0] * ca + ec[0] * sa) * hl, ey_ = (eo[1] * ca + ec[1] * sa) * hl, ez_ = (eo[2] * ca + ec[2] * sa) * hl;
    rot(m[0] * md - ex_, m[1] * md - ey_, m[2] * md - ez_); mv(X, Y, Z);
    rot(m[0] * md + ex_, m[1] * md + ey_, m[2] * md + ez_); ln((p + s1) & 1 ? B : A, X, Y, Z, wB(0.9), 2);
    rot(m[0] * md, m[1] * md, m[2] * md); dot(B, X, Y, Z, 0.014, wM(0.8));
  }
}

// ---------------------------------------------------------------------------------------------
// 15. XORDEV: interference wave-torus with sharp caustic ridges
// ---------------------------------------------------------------------------------------------
function xordev(A, B) {
  const { t, h1, h2, h3, u1, u3, sym, e, kick } = V;
  const R = 0.6, r0 = 0.23 * (1 + 0.12 * h3), n1 = clamp(Math.round(sym / 2), 2, 8), m1 = 3, n2 = n1 + 1, m2 = 2;
  const a1 = (0.1 + 0.1 * u1) * (1 + 0.6 * e), a2 = (0.1 + 0.1 * (1 - u1)) * (1 + 0.6 * e);
  const t1 = t * 0.35 + V.v * 2, t2 = t * 0.27 - V.v * 3, ell = 0.18 * h2;
  setRot(0, 0.45 + 0.2 * h1);
  const TP = (th, ph, lift) => {
    const wv = a1 * Math.cos(n1 * th + m1 * ph + t1) + a2 * Math.cos(n2 * th - m2 * ph - t2);
    const rr = r0 * (1 + wv + 0.05 * kick) + lift, c = Math.cos(ph), s = Math.sin(ph);
    rot((R + rr * c * (1 + ell)) * Math.cos(th), rr * s * (1 - ell), (R + rr * c * (1 + ell)) * Math.sin(th));
  };
  // helical surface lines, one full twist round the tube per revolution
  for (let j = 0; j < 24; j++) {
    const p0 = (j / 24) * TAU;
    curve(j & 1 ? B : A, 96, j % 6 === 0 ? wM(0.6) : wH(0.2 + 0.6 * hsh(j)), (s) => TP(s * TAU, p0 + s * TAU, 0));
  }
  // caustic ridges: the crest lines of each wave train, lifted off the surface
  const sharp = 0.02 + 0.03 * u3;
  for (let j = 0; j < m1; j++) {
    curve(j & 1 ? B : A, 120, wB(0.8), (s) => { const th = s * TAU; TP(th, (TAU * j - t1 - n1 * th) / m1, sharp); }, 2);
  }
  for (let j = 0; j < m2; j++) {
    curve(j & 1 ? A : B, 120, wM(0.9), (s) => { const th = s * TAU; TP(th, (n2 * th - t2 - TAU * j) / m2, sharp * 0.6); });
  }
  // glints where two crests cross
  for (let j = 0; j < 36; j++) {
    const th = (j / 36) * TAU + t * 0.02, ph = (-t1 - n1 * th) / m1 + (j % m1) * TAU / m1;
    const k = Math.cos(n2 * th - m2 * ph - t2);
    TP(th, ph, sharp);
    dot(j & 1 ? A : B, X, Y, Z, 0.005 + 0.016 * clamp(k) * (1 + e), k > 0.5 ? wM(0.9) : wH(0.9));
  }
}

// ---------------------------------------------------------------------------------------------
// 16. QUILEZ: smooth-min trefoil, fused metaball swellings and contour iso-rings
// ---------------------------------------------------------------------------------------------
const K_N = 200;
const KC = new Float32Array((K_N + 1) * 10);

function quilez(A, B) {
  const { t, h1, h2, h3, u1, u2, sym, e, kick } = V;
  const R = 0.56, r = 0.22 + 0.07 * h1, squash = 0.85 + 0.3 * u2;
  const blobs = clamp(Math.round(sym / 3), 2, 5), ecc = 0.3 * h2, swell = 0.06 + 0.04 * u1 + 0.04 * e;
  for (let i = 0; i <= K_N; i++) {
    const s = (i / K_N) * TAU, th = 2 * s, ph = 3 * s, o = i * 10;
    const ct = Math.cos(th), st = Math.sin(th), cp = Math.cos(ph), sp = Math.sin(ph), rr = R + r * cp;
    let tx = -3 * r * sp * ct - 2 * rr * st, ty = 3 * r * cp, tz = -3 * r * sp * st + 2 * rr * ct;
    const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    const nx = cp * ct, ny = sp, nz = cp * st;      // exactly perpendicular to the tangent
    KC[o] = rr * ct; KC[o + 1] = r * sp * squash; KC[o + 2] = rr * st;
    KC[o + 3] = nx; KC[o + 4] = ny; KC[o + 5] = nz;
    KC[o + 6] = ty * nz - tz * ny; KC[o + 7] = tz * nx - tx * nz; KC[o + 8] = tx * ny - ty * nx;
    // metaballs sliding along the knot, summed like a smooth union
    let rho = 0.075;
    for (let b = 0; b < blobs; b++) {
      const d = Math.sin((s - (b / blobs) * TAU - t * 0.11 - V.v) * 0.5);
      rho += swell * Math.exp(-d * d * (18 + 8 * h3));
    }
    KC[o + 9] = rho * (1 + 0.08 * kick);
  }
  // cross-section: an ellipse that makes a half turn along the knot (the Klein-like twist)
  const KP = (i, a) => {
    const o = i * 10, tw = (i / K_N) * PI + t * 0.1, c = Math.cos(a), s = Math.sin(a);
    const ea = KC[o + 9] * (1 + ecc) * c, eb = KC[o + 9] * (1 - ecc) * s;
    const u = ea * Math.cos(tw) - eb * Math.sin(tw), w = ea * Math.sin(tw) + eb * Math.cos(tw);
    X = KC[o] + KC[o + 3] * u + KC[o + 6] * w; Y = KC[o + 1] + KC[o + 4] * u + KC[o + 7] * w; Z = KC[o + 2] + KC[o + 5] * u + KC[o + 8] * w;
  };
  for (let i = 0; i < K_N; i += 2) {
    const big = KC[i * 10 + 9] > 0.075 + swell * 0.7;
    for (let k = 0; k <= 12; k++) {
      KP(i, (k / 12) * TAU);
      if (k) ln(A, X, Y, Z, i % 20 === 0 ? wM(0.7) : big ? wH(0.9) : wH(0.3)); else mv(X, Y, Z);
    }
  }
  for (let j = 0; j < 6; j++) {
    const a = (j / 6) * TAU, lead = j % 3 === 0;
    for (let i = 0; i <= K_N; i++) {
      KP(i, a);
      if (i) ln(B, X, Y, Z, lead ? wB(0.5) : wM(0.4), lead ? 2 : 1); else mv(X, Y, Z);
    }
  }
  // the fused core the three lobes melt into
  const rc = 0.13 + 0.03 * h3;
  dot(A, 0, 0, 0, rc, wB(0.2));
  for (let k = 0; k < 3; k++) ring(B, 0, (k - 1) * rc * 0.6, 0, rc * Math.sqrt(1 - 0.36 * (k - 1) * (k - 1)), 32, wH(0.6), 0);
  for (let b = 0; b < blobs; b++) {
    const s = (b / blobs) * TAU + t * 0.11 + V.v, f = s / TAU - Math.floor(s / TAU), o = Math.round(f * K_N) * 10;
    dot(b & 1 ? B : A, KC[o], KC[o + 1], KC[o + 2], KC[o + 9] * 1.25, wM(0.8));
  }
}

// ---------------------------------------------------------------------------------------------
// 17. MAOTIK: wireframe ocean of interfering wave crests with floating summit nodes
// ---------------------------------------------------------------------------------------------
function maotik(A, B) {
  const { t, v, h1, h2, h3, u1, sym, e, kick } = V;
  const k0 = 4 + sym * 0.5, ampl = (0.16 + 0.08 * e) * (1 + 0.15 * kick), swell = 0.5 + 0.5 * u1;
  const s1x = 0.7 * Math.cos(v * 1.3), s1z = 0.7 * Math.sin(v * 1.3);
  const s2x = 0.8 * Math.cos(v * 0.8 + 2.4), s2z = 0.8 * Math.sin(v * 0.8 + 2.4);
  const s3x = 0.5 * h2, s3z = -0.9;
  const dirx = Math.cos(v * 0.6 + h3), dirz = Math.sin(v * 0.6 + h3);
  const H = (x, z) => {
    const d1 = Math.sqrt((x - s1x) * (x - s1x) + (z - s1z) * (z - s1z));
    const d2 = Math.sqrt((x - s2x) * (x - s2x) + (z - s2z) * (z - s2z));
    const d3 = Math.sqrt((x - s3x) * (x - s3x) + (z - s3z) * (z - s3z));
    return (Math.sin(k0 * d1 - t * 1.1) / (1 + d1) + Math.sin(k0 * (1.3 + 0.3 * h1) * d2 - t * 0.9) / (1 + d2)
      + 0.7 * Math.sin(k0 * 0.62 * d3 - t * 0.7) / (1 + 0.5 * d3)
      + swell * Math.sin((x * dirx + z * dirz) * 3.1 - t * 0.6)) * 0.42;
  };
  const NZ = 30, NXs = 44;
  for (let iz = 0; iz < NZ; iz++) {
    const z = -1 + (2 * iz) / (NZ - 1);
    let hp = 0;
    for (let i = 0; i <= NXs; i++) {
      const x = -1 + (2 * i) / NXs, h = H(x, z), hm = (h + hp) * 0.5;
      // crest highlight: weight tier follows the height of the water
      if (i) ln(A, x, -0.2 + h * ampl, z, hm > 0.5 ? wB(hm - 0.5) : hm > 0 ? wM(hm * 2) : wH(1 + hm), hm > 0.5 ? 2 : 1);
      else mv(x, -0.2 + h * ampl, z);
      hp = h;
    }
  }
  const NX = 24, NZs = 30;
  for (let ix = 0; ix < NX; ix++) {
    const x = -1 + (2 * ix) / (NX - 1);
    for (let i = 0; i <= NZs; i++) {
      const z = -1 + (2 * i) / NZs, y = -0.2 + H(x, z) * ampl;
      if (i) ln(B, x, y, z, ix % 6 === 0 ? wM(0.2) : wH(0.4)); else mv(x, y, z);
    }
  }
  // summit nodes rise out of the highest water and float above it
  for (let ix = 0; ix < 12; ix++) for (let iz = 0; iz < 12; iz++) {
    const x = -0.92 + ix * (1.84 / 11), z = -0.92 + iz * (1.84 / 11), h = H(x, z);
    const k = sm(clamp((h - 0.35) / 0.45));
    if (k < 0.02) continue;
    const buf = (ix + iz) & 1 ? B : A, y = -0.2 + h * ampl;
    dot(buf, x, y + 0.1 * k, z, 0.02 * k, k > 0.6 ? wB(0.2) : wM(0.6));
    seg(buf, x, y, z, x, y + 0.1 * k, z, wH(0.7));
  }
  box(B, 0, -0.2, 0, 1, 0, 1, wM(0.1));
}

// ---------------------------------------------------------------------------------------------
// 18. GRIGGS: displaced crystal tower of nested harmonic cubes over rippling columns
// ---------------------------------------------------------------------------------------------
function griggs(A, B) {
  const { t, h1, h2, h3, u1, u2, sym, e, kick } = V;
  const Nf = 6 + 3 * u1, N = Math.ceil(Nf), rho = 0.84 + 0.05 * h2, hr = 0.45 + 0.13 * h3;
  const twist = (PI / clamp(sym, 3, 16)) * (1 + 0.5 * h1) + 0.1 * Math.sin(V.tor);
  let total = 0;
  for (let k = 0; k < N; k++) total += Math.pow(rho, k) * (k === N - 1 ? sm(Nf - (N - 1)) : 1);
  const unit = 1.35 / (2 * total);
  let y = -0.72, px = 0, pz = 0, ps = 0, pr = 0;
  let capX = 0, capZ = 0, capS = 0, capR = 0;
  for (let k = 0; k < N; k++) {
    const grow = k === N - 1 ? sm(Nf - (N - 1)) : 1;
    const s = 0.3 * Math.pow(rho, k) * grow * (1 + 0.05 * kick * (k & 1 ? 1 : -1));
    const hy = unit * Math.pow(rho, k) * grow, cy = y + hy, ry = k * twist + t * 0.03 * (k & 1 ? 1 : -1);
    const cx = 0.03 * Math.sin(t * 0.6 + k * 0.9) * (1 + e), cz = 0.03 * Math.cos(t * 0.5 + k * 1.1) * (1 + e);
    const buf = k & 1 ? B : A, alt = k & 1 ? A : B;
    box(buf, cx, cy, cz, s, hy, s, wB(0.9 - 0.07 * k), ry, 2);
    box(alt, cx, cy, cz, s * Math.SQRT1_2, hy, s * Math.SQRT1_2, wM(0.6), ry + PI / 4);
    box(alt, cx, cy, cz, s * 0.5, hy * (0.5 + 0.4 * u2), s * 0.5, wH(0.8), ry);
    for (let c = 0; c < 4; c++) {
      const a = ry + PI / 4 + c * PI / 2, r = s * Math.SQRT2;
      const mx = cx + Math.cos(a) * r * 1.18, mz = cz + Math.sin(a) * r * 1.18, ms = s * (0.1 + 0.06 * Math.sin(t * 0.9 + k + c));
      box(alt, mx, cy, mz, ms, ms, ms, wH(0.5), -ry * 2);
      if (k > 0) {
        const a0 = pr + PI / 4 + c * PI / 2, r0 = ps * Math.SQRT2;
        seg(buf, px + Math.cos(a0) * r0, y, pz + Math.sin(a0) * r0, cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, wM(0.1));
      }
    }
    dot(buf, cx, cy, cz, s * 0.2, wM(0.8));
    // the capstone rides from the previous tier onto the growing one, so nothing jumps
    const g = k > 0 ? grow : 1;
    capX = px + (cx - px) * g; capZ = pz + (cz - pz) * g; capS = ps + (s - ps) * g; capR = pr + (ry - pr) * g;
    y += 2 * hy; px = cx; pz = cz; ps = s; pr = ry;
  }
  // capstone
  const ch = 0.1 + 0.04 * h1;
  for (let c = 0; c < 4; c++) {
    const a = capR + c * PI / 2, a2 = a + PI / 2, r = capS * 0.8;
    seg(A, capX + Math.cos(a) * r, y + ch, capZ + Math.sin(a) * r, capX + Math.cos(a2) * r, y + ch, capZ + Math.sin(a2) * r, wM(0.9));
    seg(A, capX + Math.cos(a) * r, y + ch, capZ + Math.sin(a) * r, capX, y + 2 * ch, capZ, wB(0.3), 2);
    seg(B, capX + Math.cos(a) * r, y + ch, capZ + Math.sin(a) * r, capX, y, capZ, wB(0.3), 2);
  }
  // elevation columns: a field of instanced prisms rippling outward from the tower
  const sp = 0.2, hw = 0.062;
  for (let ix = -4; ix <= 4; ix++) for (let iz = -4; iz <= 4; iz++) {
    if (Math.abs(ix) <= 1 && Math.abs(iz) <= 1) continue;
    const x = ix * sp, z = iz * sp, d = Math.sqrt(x * x + z * z);
    const hgt = (0.04 + 0.3 * (0.5 + 0.5 * Math.sin(d * (6 + 3 * h2) - t * 1.2)) / (1 + d * 1.4)) * (1 + 0.5 * e);
    const buf = (ix + iz) & 1 ? B : A, y0 = -0.95, wTop = hgt > 0.16 ? wM(0.5) : wH(0.9);
    for (let c = 0; c < 4; c++) {
      const x0 = x + CORNER_X[c] * hw, z0 = z + CORNER_Z[c] * hw, n = (c + 1) & 3;
      seg(buf, x0, y0, z0, x0, y0 + hgt, z0, wH(0.3));
      seg(buf, x0, y0 + hgt, z0, x + CORNER_X[n] * hw, y0 + hgt, z + CORNER_Z[n] * hw, wTop);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// 19. KIRKLEWSKI: modular LED cube with phase-shifted glitch slabs and glowing diodes
// ---------------------------------------------------------------------------------------------
function kirklewski(A, B) {
  const { t, v, h1, h2, h3, u1, u2, sym, e, kick } = V;
  const G = 6 + (sym & 1), half = 0.72, sp = (2 * half) / (G - 1);
  const gl = (0.08 + 0.1 * u1) * (1 + 0.8 * e), wave = 0.03 + 0.04 * u2;
  const sq = (x) => x / Math.sqrt(x * x + 0.02);  // soft square wave: hard steps, no discontinuity
  const gate = (x) => sm(clamp(0.5 + 3 * Math.sin(x)));
  const NPt = (i, j, k) => {
    const x = -half + i * sp, y = -half + j * sp, z = -half + k * sp;
    X = x + gl * sq(Math.sin(t * 0.9 + j * 1.7 + v * 3)) * gate(t * 0.37 + j * 2.3 + h1 * 2);
    Y = y + gl * 0.6 * sq(Math.sin(t * 0.7 + k * 2.1 - v * 2)) * gate(t * 0.29 + k * 1.9 + h2 * 2);
    Z = z + wave * Math.sin(x * 4 + y * 3 - t * 2) + gl * 0.5 * sq(Math.sin(t * 1.1 + i * 1.3)) * gate(t * 0.23 + i * 2.9 + h3 * 2);
  };
  const edgeIdx = (a) => a === 0 || a === G - 1 || a === (G - 1) >> 1;
  for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) {
    const major = edgeIdx(a) && edgeIdx(b), w = major ? wM(0.5) : wH(0.3);
    for (let c = 0; c < G; c++) { NPt(c, a, b); if (c) ln(A, X, Y, Z, w); else mv(X, Y, Z); }
    for (let c = 0; c < G; c++) { NPt(a, c, b); if (c) ln(B, X, Y, Z, w); else mv(X, Y, Z); }
    for (let c = 0; c < G; c++) { NPt(a, b, c); if (c) ln((a + b) & 1 ? A : B, X, Y, Z, w); else mv(X, Y, Z); }
  }
  // diodes: a brightness wave sweeps the matrix, lit ones flare into a cross
  const sweep = 3 + 2 * h2;
  for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) for (let k = 0; k < G; k++) {
    const lit = Math.pow(0.5 + 0.5 * Math.sin((i + j * 0.7 + k * 1.3) * sweep * 0.4 - t * 1.6 + v * 4), 3) * (1 + 0.5 * kick);
    const buf = (i + j + k) & 1 ? B : A;
    NPt(i, j, k);
    const x = X, y = Y, z = Z, c = sp * 0.3 * lit;
    dot(buf, x, y, z, 0.007 + 0.02 * lit, lit > 0.55 ? wB(0.2) : lit > 0.15 ? wM(0.6) : wH(0.7));
    if (c > 0.012) {
      seg(buf, x - c, y, z, x + c, y, z, wH(0.9));
      seg(buf, x, y - c, z, x, y + c, z, wH(0.9));
      seg(buf, x, y, z - c, x, y, z + c, wH(0.9));
    }
  }
  // housing and the eight modules
  const o = half + 0.1;
  box(A, 0, 0, 0, o, o, o, wB(0.6), 0, 2);
  for (let m = 0; m < 8; m++) {
    const sx = m & 1 ? 1 : -1, sy = m & 2 ? 1 : -1, sz = m & 4 ? 1 : -1, hm = o * 0.5 - 0.015;
    const jit = gl * 0.4 * sq(Math.sin(t * 0.8 + m * 1.9 + v * 2)) * gate(t * 0.31 + m * 2.7);
    box(m & 1 ? B : A, sx * o * 0.5 + jit, sy * o * 0.5, sz * o * 0.5, hm, hm, hm, wM(0.2));
  }
}

// ---------------------------------------------------------------------------------------------
// 20. ELEKKTRONAUT: recursive zoom-spiral rings twisting down a 4D feedback vortex
// ---------------------------------------------------------------------------------------------
function elekktronaut(A, B) {
  const { t, v, h1, h2, h3, u2, u3, sym, e, kick } = V;
  const NR = 36, q = 0.895 + 0.02 * h1, gon = clamp(sym, 3, 12) * 0.5 + 2 * u2;
  const twist = 0.16 + 0.1 * h2 + 0.12 * Math.sin(V.tor), pb = 0.05 + 0.09 * u3 + 0.05 * e;
  const flow = t * 0.35, fl = Math.floor(flow), fr = flow - fl;
  // Everything is a function of the continuous depth x, so rings slide along one fixed vortex.
  const EP = (x, a) => {
    const s = Math.pow(q, x), aa = a + x * twist + t * 0.05;
    const rad = 0.85 * s * (1 + pb * fold(a, gon)) * (1 + 0.04 * kick);
    const x0 = Math.cos(aa) * rad + 0.2 * (1 - s) * Math.cos(x * 0.45 + t * 0.25);
    const y0 = Math.sin(aa) * rad + 0.2 * (1 - s) * Math.sin(x * 0.45 + t * 0.25);
    const w = 0.35 * s * Math.sin(2 * a + x * 0.35 + v) * (0.4 + 0.6 * u3);
    const h4 = 0.35 * Math.sin(v * 0.8 + x * 0.12 + h3), c4 = Math.cos(h4), s4 = Math.sin(h4);
    const xw = x0 * c4 - w * s4, k = 1 / (1 - 0.35 * (x0 * s4 + w * c4));
    X = xw * k; Y = y0 * k; Z = 0.85 - 1.7 * (1 - s);
  };
  for (let k = 0; k < NR; k++) {
    const x = k + fr, id = k - fl, m6 = ((id % 6) + 6) % 6, buf = id & 1 ? B : A;
    const lead = m6 === 0, w = lead ? wB(0.7) : m6 === 3 ? wM(0.6) : m6 & 1 ? wH(0.4) : wH(0.9);
    const arc = x < 1 ? sm(x) : 1;                 // the newest ring draws itself in
    const n = Math.round(72 * arc);
    for (let i = 0; i <= n && n > 0; i++) {
      EP(x, (i / 72) * TAU);
      if (i) ln(buf, X, Y, Z, w, lead ? 2 : 1); else mv(X, Y, Z);
    }
  }
  const arms = clamp(sym, 3, 12);
  for (let j = 0; j < arms; j++) {
    const a = (j / arms) * TAU;
    curve(j & 1 ? A : B, 36, wM(0.3), (u) => EP(1 + u * (NR - 1), a));
    for (let p = 0; p < 4; p++) {
      const s = t * 0.06 + p / 4 + j * 0.17, u = s - Math.floor(s);
      EP(1 + u * (NR - 1), a);
      dot(j & 1 ? A : B, X, Y, Z, 0.02 * Math.pow(q, u * (NR - 1)) * Math.sin(PI * u) * 4 * (0.5 + 0.5 * e + 0.5), wM(0.9));
    }
  }
  EP(NR, 0);
  dot(A, X, Y, Z, 0.03, wB(0.9));
}

// ---------------------------------------------------------------------------------------------
// 21. JAENAM: a sphere wound from one bevelled glass ribbon whose coils peel outward on an elastic
//     spring wave and recoil, around an inner constellation of cross, triangle and circle glyphs
// ---------------------------------------------------------------------------------------------
const J_NG = 21, J_GA = TAU / (PHI * PHI);
const JG = new Float32Array(J_NG * 3);

function jaenam(A, B) {
  const { t, v, h1, h2, h3, u2, u3, e, kick } = V;
  const N = 240, R = 0.72 * (1 + 0.015 * Math.sin(t * 0.7) + 0.03 * kick);
  const T = 5.5 + 1.5 * h1;                              // 4..7 coils, pole to pole
  const span = PI * 0.88, hw = 0.5 * (span / T) * (0.74 + 0.06 * u3);
  const wd = 0.07 + 0.03 * u2, amp = 0.2 * (0.75 + 0.6 * e);
  // Three spring packets. Each opens with an elastic overshoot, recoils past rest and settles;
  // its place on the ribbon only changes while its amplitude is zero.
  let c0 = 0, c1 = 0, c2 = 0, a0 = 0, a1 = 0, a2 = 0;
  for (let j = 0; j < 3; j++) {
    const s = v * 0.7 + j / 3 + V.tor * 0.08, fl = Math.floor(s), p = s - fl;
    const q = p / 0.45, q2 = (p - 0.45) / 0.55;
    const el = (p < 0.45 ? 1 - Math.exp(-6 * q) * Math.cos(13 * q) : Math.exp(-5 * q2) * Math.cos(10 * q2))
      * sm(clamp((1 - p) * 10));
    const c = 0.14 + 0.72 * hsh(j * 7.3 + fl * 1.37), a = amp * el * (0.8 + 0.4 * hsh(j * 3.1 + fl));
    if (j === 0) { c0 = c; a0 = a; } else if (j === 1) { c1 = c; a1 = a; } else { c2 = c; a2 = a; }
  }
  const pk = (u, c, a) => {
    const x = (u - c) / wd;
    if (x <= -1 || x >= 1) return 0;
    const b = 1 - x * x;
    return a * b * b * (1 + 0.18 * Math.cos(x * 9 - t * 1.5));
  };
  // u along the ribbon, d across it (-1..1), lay = radial layer (bevel top, rail, inner face).
  const RP = (u, d, lay) => {
    const tp = sm(clamp(Math.sin(PI * u) * 2.6));
    const ph = (u - 0.5) * span + d * hw * tp, th = T * TAU * (u - 0.5);
    const f = pk(u, c0, a0) + pk(u, c1, a1) + pk(u, c2, a2);
    const cp = Math.cos(ph);
    rot(cp * Math.cos(th), Math.sin(ph), cp * Math.sin(th), R * (1 + lay) + f * (1 + 0.4 * d));
  };
  const tilt = 0.3 + 0.12 * h3;
  setRot(t * 0.11 + V.tor * 0.3, tilt);
  const TOP = 0.04, INN = -0.075;
  // outer bevel rails (bold, doubled), bevel shoulders and inner glass face (medium)
  curve(A, N, wB(0.75), (u) => RP(u, 1, 0), 2);
  curve(A, N, wB(0.35), (u) => RP(u, -1, 0), 2);
  curve(A, N, wM(0.85), (u) => RP(u, 0.62, TOP));
  curve(A, N, wM(0.55), (u) => RP(u, -0.62, TOP));
  curve(A, N, wM(0.25), (u) => RP(u, 0.86, INN));
  curve(A, N, wM(0.25), (u) => RP(u, -0.86, INN));
  // hairline refraction lines meandering through the glass
  curve(A, N, wH(0.8), (u) => RP(u, 0.42 * Math.sin(u * TAU * 3.5 + t * 0.4), TOP));
  curve(A, N, wH(0.3), (u) => RP(u, 0.5 * Math.sin(u * TAU * 2.5 - t * 0.3 + 1.7), INN));
  // cross-ribs: the full bevelled section of the ribbon
  for (let i = 4; i < N; i += 4) {
    const u = i / N, w = i % 12 === 0 ? wM(0.4) : wH(0.5);
    RP(u, -1, 0); mv(X, Y, Z);
    RP(u, -0.62, TOP); ln(A, X, Y, Z, w);
    RP(u, 0.62, TOP); ln(A, X, Y, Z, w);
    RP(u, 1, 0); ln(A, X, Y, Z, w);
    RP(u, 0.86, INN); ln(A, X, Y, Z, w);
    RP(u, -0.86, INN); ln(A, X, Y, Z, w);
    RP(u, -1, 0); ln(A, X, Y, Z, w);
    if (i % 8 === 0) {                                   // specular nodes riding the rails
      const gl = 0.5 + 0.5 * Math.sin(i * 0.9 - t * 1.3);
      RP(u, 1, 0); dot(A, X, Y, Z, 0.005 + 0.009 * gl, wM(0.7));
      RP(u, -0.62, TOP); dot(A, X, Y, Z, 0.004 + 0.006 * (1 - gl), wH(0.8));
    }
  }
  // pole collars where the ribbon tapers out
  for (let s = -1; s <= 1; s += 2) {
    const ph = s * span * 0.5, cr = Math.cos(ph) * R * 1.02, cy = Math.sin(ph) * R * 1.02;
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * TAU;
      rot(Math.cos(a) * cr, cy, Math.sin(a) * cr);
      if (i) ln(A, X, Y, Z, wB(0.3), 2); else mv(X, Y, Z);
    }
    rot(0, s * R * 1.02, 0); dot(A, X, Y, Z, 0.014, wM(0.8));
  }

  // --- inner glyph constellation, counter-rotating ---
  setRot(-t * 0.17 - V.tor * 0.2, -0.25 + 0.15 * h2);
  const ri = 0.43 * (1 + 0.05 * h3);
  for (let i = 0; i < J_NG; i++) {
    const y = 1 - (2 * (i + 0.5)) / J_NG, rr = Math.sqrt(1 - y * y), a = i * J_GA;
    const ca = Math.cos(a), sa = Math.sin(a), nx = rr * ca, nz = rr * sa;
    const rg = ri * (1 + 0.06 * Math.sin(t * 0.6 + i * 1.7));
    const beat = 0.5 + 0.5 * Math.sin(t * 3 + i * 2.1);
    const s = (0.05 + 0.02 * hsh(i + 0.5)) * (1 + 0.45 * e * beat + 0.25 * kick);
    const g = t * 0.3 * (i & 1 ? 1 : -1) + i, cg = Math.cos(g), sg = Math.sin(g);
    // tangent frame: e1 = (sa, 0, -ca), e2 = (-y ca, rr, -y sa)
    const GP = (pa, pb) => {
      const ga = pa * cg - pb * sg, gb = pa * sg + pb * cg;
      rot(nx * rg + sa * ga - y * ca * gb, y * rg + rr * gb, nz * rg - ca * ga - y * sa * gb);
    };
    const kind = i % 3;
    if (kind === 0) {                                    // cross
      GP(-s, 0); mv(X, Y, Z); GP(s, 0); ln(B, X, Y, Z, wB(0.45), 2);
      GP(0, -s); mv(X, Y, Z); GP(0, s); ln(B, X, Y, Z, wB(0.45), 2);
    } else if (kind === 1) {                             // triangle, with its inverted hairline twin
      for (let k = 0; k <= 3; k++) {
        const b = (k / 3) * TAU + PI / 2;
        GP(Math.cos(b) * s * 1.15, Math.sin(b) * s * 1.15);
        if (k) ln(B, X, Y, Z, wB(0.35), 2); else mv(X, Y, Z);
      }
      for (let k = 0; k <= 3; k++) {
        const b = (k / 3) * TAU - PI / 2;
        GP(Math.cos(b) * s * 0.5, Math.sin(b) * s * 0.5);
        if (k) ln(B, X, Y, Z, wH(0.7)); else mv(X, Y, Z);
      }
    } else {                                             // circle
      for (let k = 0; k <= 20; k++) {
        const b = (k / 20) * TAU;
        GP(Math.cos(b) * s, Math.sin(b) * s);
        if (k) ln(B, X, Y, Z, wB(0.3)); else mv(X, Y, Z);
      }
      GP(0, 0); dot(B, X, Y, Z, s * 0.45, wH(0.6));
    }
    GP(0, 0);
    JG[i * 3] = X; JG[i * 3 + 1] = Y; JG[i * 3 + 2] = Z;
    dot(B, X, Y, Z, 0.006 + 0.006 * beat * (0.4 + 0.6 * e), wM(0.8));
    // caustic focal node thrown from the glyph onto the inside of the glass
    const fr = (0.6 + 0.03 * Math.sin(t * 0.9 + i)) / rg;
    dot(B, X * fr, Y * fr, Z * fr, 0.004 + 0.012 * beat * (0.3 + 0.7 * e), wM(0.3));
  }
  for (let i = 0; i < J_NG; i++) {                       // constellation threads
    const j = (i + 1) % J_NG, k = (i + 8) % J_NG;
    seg(B, JG[i * 3], JG[i * 3 + 1], JG[i * 3 + 2], JG[j * 3], JG[j * 3 + 1], JG[j * 3 + 2], wH(0.4));
    if (i % 3 === 0) seg(B, JG[i * 3], JG[i * 3 + 1], JG[i * 3 + 2], JG[k * 3], JG[k * 3 + 1], JG[k * 3 + 2], wH(0.15));
  }
  // central yantra bindu: three gimbal rings, a shatkona and concentric bindu circles
  const br = 0.13 * (1 + 0.2 * e + 0.1 * kick);
  for (let ax = 0; ax < 3; ax++) {
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * TAU + t * 0.2 * (ax + 1), c = Math.cos(a) * br, s = Math.sin(a) * br;
      rot(ax === 2 ? 0 : c, ax === 0 ? 0 : ax === 1 ? s : c, ax === 1 ? 0 : s);
      if (i) ln(B, X, Y, Z, ax === 0 ? wM(0.8) : wM(0.35)); else mv(X, Y, Z);
    }
  }
  for (let m = 0; m < 2; m++) {
    for (let k = 0; k <= 3; k++) {
      const b = (k / 3) * TAU + (m ? -PI / 2 : PI / 2) + t * 0.25;
      rot(Math.cos(b) * br * 0.82, Math.sin(b) * br * 0.82, 0);
      if (k) ln(B, X, Y, Z, wB(0.4), 2); else mv(X, Y, Z);
    }
  }
  dot(B, 0, 0, 0, 0.012 * (1 + 0.6 * e), wB(0.8));
  dot(B, 0, 0, 0, 0.034, wM(0.6));
  dot(B, 0, 0, 0, 0.06 * (1 + 0.25 * e), wH(0.6));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + t * 0.4, b = Math.sin(t * 0.5 + i * 1.3) * 0.6;
    rot(Math.cos(a) * Math.cos(b) * 0.22, Math.sin(b) * 0.22, Math.sin(a) * Math.cos(b) * 0.22);
    dot(B, X, Y, Z, 0.005 + 0.007 * e, wM(0.5));
  }
}

// =============================================================================================
// Worlds 22-35 share the helpers below. They draw through the rotated frame (setRot first) and
// stay within LEAN_SEGS segments and LEAN_CIRS circles per buffer.
// =============================================================================================
const frac = (x) => x - Math.floor(x);
function rmv(x, y, z) { rot(x, y, z); mv(X, Y, Z); }
function rln(buf, x, y, z, w, st = 1) { rot(x, y, z); ln(buf, X, Y, Z, w, st); }
function rseg(buf, x1, y1, z1, x2, y2, z2, w, st = 1) { rmv(x1, y1, z1); rln(buf, x2, y2, z2, w, st); }
function rdot(buf, x, y, z, r, w) { rot(x, y, z); dot(buf, X, Y, Z, r, w); }
// Arc a0..a1 of radius r around c in the plane spanned by the unit vectors u and v.
function arc3(buf, cx, cy, cz, ux, uy, uz, vx, vy, vz, r, n, w, st = 1, a0 = 0, a1 = TAU) {
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n), c = Math.cos(a) * r, s = Math.sin(a) * r;
    rot(cx + ux * c + vx * s, cy + uy * c + vy * s, cz + uz * c + vz * s);
    if (i) ln(buf, X, Y, Z, w, st); else mv(X, Y, Z);
  }
}

// ---------------------------------------------------------------------------------------------
// 22. DEGRIBEAUVAL: composition torique. A pinched magnetohydrodynamic torus, dipole field loops
//     arcing between its two pinch foci, a spiral galaxy in the hole and a polar grid around it
// ---------------------------------------------------------------------------------------------
function degribeauval(A, B) {
  const { t, h1, h2, h3, u1, u2, u3, sym, e, kick } = V;
  setRot(t * 0.06 + V.tor * 0.3, 0.42 + 0.16 * h3);
  const R = 0.56, r0 = 0.2 * (1 + 0.12 * h2 + 0.06 * kick), pin = 0.5 + 0.35 * u1, pw = 6 - 3 * u3;
  const q = 2 + Math.round(sym / 4), lob = sym * 0.5 + 2 * u2;
  // the tube thins towards the foci on the X axis and carries a breathing fold of lobes
  const TP = (ph, th) => {
    const m = r0 * (1 - pin * Math.pow(Math.abs(Math.cos(ph)), pw)) * (1 + 0.1 * fold(ph, lob) * (0.4 + 0.6 * e));
    const rr = R + m * Math.cos(th);
    rot(Math.cos(ph) * rr, m * Math.sin(th), Math.sin(ph) * rr);
  };
  for (let k = 0; k < 10; k++) {                          // helical field lines, q windings
    const th0 = (k / 10) * TAU + t * 0.12, lead = k % 5 === 0;
    curve(A, 84, lead ? wB(0.5) : wM(0.25 + 0.5 * hsh(k)), (u) => {
      const ph = u * TAU;
      TP(ph, th0 + q * ph + 0.7 * h1 * Math.sin(2 * ph));
    }, lead ? 2 : 1);
  }
  for (let i = 0; i < 24; i++) curve(A, 14, wH(i % 3 ? 0.3 : 0.9), (u) => TP(((i + 0.5) / 24) * TAU, u * TAU));
  // dipole loop: the circle through both foci with apex height b, in the plane at angle psi
  const dip = (buf, b, psi, n, w, st) => {
    const y0 = (b * b - R * R) / (2 * b), rho = (b * b + R * R) / (2 * b), a0 = Math.atan2(-y0, R);
    const cp = Math.cos(psi), sp = Math.sin(psi);
    curve(buf, n, w, (u) => {
      const a = a0 + (PI - 2 * a0) * u, hg = y0 + rho * Math.sin(a);
      rot(rho * Math.cos(a), hg * cp, hg * sp);
    }, st);
  };
  const J = 8, spin = t * 0.05 + 0.4 * h2;
  for (let j = 0; j < J; j++) {
    const psi = spin + (j / J) * TAU, sw = 1 + 0.22 * fold(psi, lob) + 0.1 * kick;
    dip(A, R * (1.1 + 0.15 * u2) * sw, psi, 30, wB(0.2 + 0.5 * (j & 1)), 2);
    dip(B, R * (0.86 + 0.14 * h1) * sw, psi + PI / J, 26, wM(0.6));
    dip(B, R * (0.42 + 0.12 * h3) * sw, psi, 20, wH(0.8));
    // a travelling flux shell sweeps through the others, so the loop count seems to change
    dip(A, R * (0.12 + 1.2 * u3) * sw, psi + PI / J, 24, wM(0.3));
  }
  for (let s = -1; s <= 1; s += 2) {                      // glowing pinch foci
    rdot(A, s * R, 0, 0, 0.018 * (1 + 0.8 * e), wB(0.8));
    rdot(A, s * R, 0, 0, 0.042 * (1 + 0.3 * kick), wM(0.5));
    rdot(B, s * R, 0, 0, 0.075 * (1 + 0.3 * e), wH(0.6));
  }
  // spiral galaxy core
  const arms = clamp(Math.round(sym / 2), 2, 8), rg = R - r0 * 1.2, wind = 1.2 + 0.5 * h1, lg = Math.log(1 / 0.07);
  for (let a = 0; a < arms; a++) {
    const GA = (u, s) => {
      const r = rg * 0.07 * Math.exp(lg * u), th = (a / arms) * TAU - t * 0.15 + s * 0.22 + wind * TAU * u;
      rot(Math.cos(th) * r, 0.05 * Math.exp(-r * r * 60) + 0.015 * Math.sin(th * 2 + t * 0.4), Math.sin(th) * r);
    };
    curve(B, 34, wM(0.75), (u) => GA(u, 0));
    curve(B, 34, wH(0.6), (u) => GA(u, 1));
    for (let k = 1; k <= 6; k++) {
      GA(k / 6.5, 0.5);
      dot(B, X, Y, Z, 0.004 + 0.007 * (0.5 + 0.5 * Math.sin(t * 1.9 + a * 2.3 + k * 1.7)) * (1 + e), wH(0.9));
    }
  }
  rdot(B, 0, 0, 0, 0.02 * (1 + 0.5 * e + 0.3 * kick), wB(0.6));
  rdot(B, 0, 0, 0, 0.05, wM(0.3));
  // polar coordinate grid
  for (let k = 0; k < 3; k++) arc3(B, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0.86 + 0.08 * k, 72, wH(0.2 + 0.3 * k));
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU, c = Math.cos(a), s = Math.sin(a), ri = i % 3 ? 0.94 : 0.86;
    rseg(B, c * ri, 0, s * ri, c * 1.02, 0, s * 1.02, wH(i % 9 ? 0.4 : 0.95));
  }
}

// ---------------------------------------------------------------------------------------------
// 23. ESIPUNK: hypnotic eye-cell sphere. A phyllotaxis of blinking oval eyes on a sphere that a
//     wandering ripple runs across, under two sets of moire contours
// ---------------------------------------------------------------------------------------------
function esipunk(A, B) {
  const { t, v, h1, h2, h3, u1, u2, sym, e, kick } = V;
  setRot(t * 0.07 + V.tor * 0.3, 0.22 * h3);
  const NE = 30, R = 0.8 * (1 + 0.04 * kick), ga = J_GA * (1 + 0.012 * h1);
  const kr = 3 + sym * 0.5 + 2 * u2, amp = 0.03 + 0.05 * e, pt = 0.2 + 0.25 * u1;
  const pa = v * 0.8, pb = 0.9 * h2;                      // ripple pole
  const px = Math.cos(pb) * Math.cos(pa), py = Math.sin(pb), pz = Math.cos(pb) * Math.sin(pa);
  let nx = 0, ny = 1, nz = 0, ax = 1, az = 0, bx = 0, by = 0, bz = 1;
  // tangent-plane offset (oa, ob) of the current eye, pushed back onto the rippling sphere
  const SP = (oa, ob) => {
    const x = nx + ax * oa + bx * ob, y = ny + by * ob, z = nz + az * oa + bz * ob;
    const l = Math.sqrt(x * x + y * y + z * z) || 1;
    const d = Math.acos(clamp((x * px + y * py + z * pz) / l, -1, 1));
    rot(x / l, y / l, z / l, R * (1 + amp * Math.sin(kr * d - t * 1.3)));
  };
  const oval = (buf, a, b, cg, sg, ox, oy, k, n, w, st) => {
    for (let i = 0; i <= n; i++) {
      const an = (i / n) * TAU, c = Math.cos(an), qa = a * c, qb = b * Math.sin(an) * (1 - k * c * c);
      SP(ox + qa * cg - qb * sg, oy + qa * sg + qb * cg);
      if (i) ln(buf, X, Y, Z, w, st); else mv(X, Y, Z);
    }
  };
  for (let i = 0; i < NE; i++) {
    const y = 1 - (2 * (i + 0.5)) / NE, rr = Math.sqrt(1 - y * y), a = i * ga, ca = Math.cos(a), sa = Math.sin(a);
    nx = rr * ca; ny = y; nz = rr * sa; ax = sa; az = -ca; bx = -y * ca; by = rr; bz = -y * sa;
    const s = (0.26 + 0.05 * hsh(i + 9)) * (1 + 0.1 * Math.sin(t * 0.6 + i * 1.9));
    const blink = 1 - 0.88 * Math.pow(Math.max(0, Math.sin(t * 0.37 + i * 2.4 + v)), 26);
    const b = s * (0.52 + 0.2 * h2) * blink, g = 0.6 * h1 + i * 0.8 + 0.3 * Math.sin(t * 0.2 + i);
    const cg = Math.cos(g), sg = Math.sin(g), lk = t * 0.45 + i * 1.3;
    const ox = 0.2 * s * Math.cos(lk), oy = 0.3 * b * Math.sin(lk * 0.7);   // the gaze wanders
    const ir = Math.min(s * 0.42, b * 0.8), pu = ir * (0.42 + 0.3 * e * (0.5 + 0.5 * Math.sin(t * 3 + i)) + 0.15 * kick);
    oval(A, s, b, cg, sg, 0, 0, pt, 18, wB(0.3 + 0.5 * hsh(i)), 2);
    oval(A, s * 0.84, b * 0.78, cg, sg, 0, 0, pt, 18, wM(0.5));
    if (!V.lite) {
      oval(B, s * 1.14, b * 1.2 + s * 0.06, cg, sg, 0, 0, pt * 0.5, 16, wH(0.7));
      oval(B, s * 0.66, b * 0.62, cg, sg, 0, 0, pt * 1.3, 16, wH(0.3));
    }
    oval(B, ir, ir, 1, 0, ox, oy, 0, 14, wM(0.7));
    oval(B, pu, pu, 1, 0, ox, oy, 0, 12, wB(0.4));
    SP(ox, oy); dot(B, X, Y, Z, pu * R * 0.45, wM(0.3));
    SP(ox + ir * 0.5, oy + ir * 0.5); dot(A, X, Y, Z, 0.004 + ir * R * 0.12, wM(0.9));
  }
  // two contour families about slightly different poles: their beat is the moire
  for (let f = 0; f < 2; f++) {
    const tl = (f ? -1 : 1) * (0.1 + 0.12 * u1), ct = Math.cos(tl), st = Math.sin(tl);
    for (let k = 1; k <= 9; k += V.lite ? 2 : 1) {
      const la = -PI / 2 + (k / 10) * PI + 0.04 * Math.sin(t * 0.3 + k + f), cl = Math.cos(la), sl = Math.sin(la);
      curve(B, 44, wH(0.1 + 0.08 * k), (u) => {
        const x = cl * Math.cos(u * TAU);
        rot(x * ct - sl * st, x * st + sl * ct, cl * Math.sin(u * TAU), R * 0.985);
      });
    }
  }
}

// ---------------------------------------------------------------------------------------------
// 24. AGANVOGH: orbital disc sweep. Logarithmic arc-wings and tilted orbits, nested disc rings
//     riding them, halftone dot trails and plumb-lines dropped to a ground of arcs
// ---------------------------------------------------------------------------------------------
function aganvogh(A, B) {
  const { t, v, h1, h2, h3, u1, u2, sym, e, kick } = V;
  setRot(t * 0.05 + V.tor * 0.3, 0.5 + 0.15 * h3);
  const NW = clamp(Math.round(sym / 2), 3, 7), sweep = PI * (0.85 + 0.5 * u1), g = Math.log(9.5), lift = 0.3 * h2;
  const FL = -0.92;
  const plumb = (x, y, z, k) => {                         // a true vertical, whatever the frame does
    mv(x, y, z);
    for (let j = 1; j <= 3; j++) ln(B, x, y + ((FL - y) * j) / 3, z, wH(k));
    dot(B, x, FL, z, 0.006, wH(0.9));
  };
  const WP = (i, u, side) => {
    const r = 0.1 * Math.exp(g * u);
    const th = (i / NW) * TAU + sweep * u + side * (0.1 + 0.07 * u2) * u * (1 + 0.3 * e) + 0.12 * Math.sin(u * 4 + t * 0.3 + i);
    rot(Math.cos(th) * r, lift * u * u + side * 0.07 * u * (1 + 0.5 * Math.sin(t * 0.5 + i)), Math.sin(th) * r);
  };
  for (let i = 0; i < NW; i++) {
    ribbon(A, 40, (u, s) => WP(i, u, s), wB(0.4 + 0.4 * hsh(i)), 2, wM(0.5), wH(0.3), 2);
    curve(A, 40, wH(0.8), (u) => WP(i, u, 0.4));
    curve(A, 40, wH(0.5), (u) => WP(i, u, -0.4));
    curve(B, 36, wM(0.3), (u) => {                        // counter-wound echo of the wing
      const r = 0.1 * Math.exp(g * u * 0.92), th = ((i + 0.5) / NW) * TAU - sweep * u * 0.8;
      rot(Math.cos(th) * r, -lift * u * u - 0.05, Math.sin(th) * r);
    });
    for (let k = 0; k < 22; k++) {                        // halftone trail, graded small to large
      const u = (k + 0.5) / 22;
      WP(i, u, 0);
      const x = X, y = Y, z = Z, beat = 0.5 + 0.5 * Math.sin(t * 2.3 + i * 1.7 - k * 0.6);
      dot(B, x, y, z, 0.003 + 0.016 * u * u * (1 + 0.5 * e * beat), k > 16 ? wM(0.4) : wH(0.3 + 0.6 * u));
      if (k % 4 === 1) plumb(x, y, z, 0.2 + 0.5 * u);
    }
  }
  for (let k = 0; k < 4; k++) {                           // tilted orbits with nested graduated discs
    const r = 0.42 + 0.17 * k + 0.04 * h1 * (k & 1 ? 1 : -1), sg = k & 1 ? -1 : 1;
    const tl = 0.35 * Math.sin(v * 0.7 + k * 1.9) + 0.15 * (k - 1.5), pr = t * 0.04 * sg + k * 0.8;
    const ux = Math.cos(pr), uz = Math.sin(pr), ct = Math.cos(tl), st = Math.sin(tl);
    arc3(A, 0, 0, 0, ux, 0, uz, -uz * ct, st, ux * ct, r, 72, k === 3 ? wB(0.7) : wM(0.3 + 0.2 * k), k === 3 ? 2 : 1);
    arc3(B, 0, 0, 0, ux, 0, uz, -uz * ct, st, ux * ct, r - 0.02, 56, wH(0.6));
    arc3(B, 0, 0, 0, ux, 0, uz, -uz * ct, st, ux * ct, r + 0.02, 56, wH(0.25));
    for (let j = 0; j < 5; j++) {
      const a = (j / 5) * TAU - t * 0.12 * sg * (1.3 - 0.2 * k) + k, c = Math.cos(a) * r, s = Math.sin(a) * r;
      rot(ux * c - uz * ct * s, st * s, uz * c + ux * ct * s);
      const x = X, y = Y, z = Z, beat = 0.5 + 0.5 * Math.sin(t * 2.1 + k * 2 + j * 1.3);
      const rad = (0.022 + 0.012 * hsh(k * 5 + j)) * (1 + 0.35 * e * beat + 0.2 * kick);
      dot(B, x, y, z, rad, wB(0.3));
      dot(B, x, y, z, rad * 0.62, wM(0.5));
      dot(B, x, y, z, rad * 0.3, wH(0.9));
      dot(B, x, y, z, rad * 1.5, wH(0.2));
      plumb(x, y, z, 0.85);
    }
  }
  for (let k = 0; k < 3; k++) ring(B, 0, FL, 0, 0.35 + 0.28 * k, 56, wH(0.15 + 0.2 * k));
  dot(A, 0, 0, 0, 0.03 * (1 + 0.3 * kick), wB(0.5));
}

// ---------------------------------------------------------------------------------------------
// 25. DRUGONDRAGON: cyber-spire constellation. Five to seven stepped monoliths, catenary cables
//     slung between their crowns, window dots and a spirograph starburst on every antenna
// ---------------------------------------------------------------------------------------------
const DT = new Float32Array(7 * 4);
function rect(buf, cx, y, cz, hx, hz, c, s, w) {
  for (let q = 0; q <= 4; q++) {
    const sx = CORNER_X[q & 3], sz = CORNER_Z[q & 3];
    const x = cx + sx * hx * c - sz * hz * s, z = cz + sx * hx * s + sz * hz * c;
    if (q) ln(buf, x, y, z, w); else mv(x, y, z);
  }
}

function drugondragon(A, B) {
  const { t, v, h1, h2, h3, u1, u2, sym, e, kick } = V;
  const BASE = -0.86, spin = t * 0.04 + V.tor * 0.25, kk = Math.max(2, sym - 1), mix = 0.32 + 0.16 * h3;
  for (let r = 0; r < 3; r++) ring(A, 0, BASE, 0, 0.3 + 0.3 * r, 48, wH(0.3 + 0.3 * r));
  for (let i = 0; i < 7; i++) {
    // spires 5 and 6 rise out of the ground and sink back: the cluster counts five to seven
    const grow = i < 5 ? 1 : sm(clamp(0.5 + 0.9 * (i === 5 ? h1 : h2)));
    DT[i * 4 + 3] = grow;
    if (grow < 0.03) continue;
    const a = spin + (i / 6) * TAU, rad = i ? 0.5 + 0.16 * hsh(i + 2) : 0;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad, ry = a * 0.5 + 0.4 * h2 + i, c = Math.cos(ry), s = Math.sin(ry);
    const H = (i ? 0.7 + 0.45 * hsh(i * 3 + 1) : 1.3) * grow * (1 + 0.05 * e * Math.sin(t * 2 + i * 2));
    const w0 = (i ? 0.08 + 0.03 * hsh(i + 5) : 0.105) * (0.4 + 0.6 * grow), asp = 0.7 + 0.3 * hsh(i + 9);
    const tier = (j) => 1.5 - 0.28 * j + 0.45 * Math.sin(v * 1.7 + i * 1.3 + j * 2.1);   // rhythmic step heights
    const ws = tier(0) + tier(1) + tier(2) + tier(3);
    let yb = BASE;
    seg(A, 0, BASE, 0, x, BASE, z, wH(0.5));
    for (let j = 0; j < 4; j++) {
      const th = (H * tier(j)) / ws, hw = w0 * (1 - (0.17 + 0.06 * u1) * j), hd = hw * asp;
      box(A, x, yb + th / 2, z, hw, th / 2, hd, j < 2 ? wB(0.75 - 0.4 * j) : wM(0.85 - 0.4 * (j - 2)), ry, j < 2 ? 2 : 1);
      for (let f = 1; f <= 3; f++) rect(A, x, yb + (th * f) / 4, z, hw, hd, c, s, wH(0.25 + 0.2 * f));
      for (let f = 0; f < 4; f++) for (let m = 0; m < 3; m++) {      // window micro-dots
        const id = i * 97 + j * 13 + f * 5 + m, o = (m - 1) * 0.5, on = bit(id * 1.7 + v * 4 * (0.5 + hsh(id)));
        const fx = f === 0 ? hw : f === 2 ? -hw : (f === 1 ? o : -o) * hw;
        const fz = f === 1 ? hd : f === 3 ? -hd : (f === 0 ? o : -o) * hd;
        dot(B, x + fx * c - fz * s, yb + th * (0.25 + 0.5 * hsh(id + 1)), z + fx * s + fz * c,
          (0.003 + 0.005 * on) * (1 + 0.5 * e), id % 3 ? wH(0.7) : wM(0.6));
      }
      yb += th;
    }
    DT[i * 4] = x; DT[i * 4 + 1] = yb; DT[i * 4 + 2] = z;
    const ah = 0.16 * grow * (1 + 0.2 * e), ty = yb + ah, sr = 0.075 * grow * (1 + 0.15 * e), sp = t * 0.5 * (i & 1 ? 1 : -1) + i;
    seg(A, x, yb, z, x, ty, z, wM(0.5));
    dot(A, x, ty, z, 0.007 * (1 + e), wB(0.3));
    curve(B, 48, wM(0.6), (u) => {                         // hypotrochoid crown, kk lobes
      const th = u * TAU, hx = sr * ((1 - mix) * Math.cos(th) + mix * Math.cos(kk * th + sp));
      X = x + c * hx; Y = ty + sr * ((1 - mix) * Math.sin(th) - mix * Math.sin(kk * th + sp)); Z = z + s * hx;
    });
    for (let k = 0; k < 8; k++) {
      const b = (k / 8) * TAU + sp * 0.3, cb = Math.cos(b), sb = Math.sin(b), rl = sr * (k & 1 ? 1.25 : 1.7) * (1 + 0.3 * kick);
      seg(B, x + c * cb * sr * 0.2, ty + sb * sr * 0.2, z + s * cb * sr * 0.2, x + c * cb * rl, ty + sb * rl, z + s * cb * rl, wH(0.4 + 0.5 * (k & 1)));
    }
  }
  // catenary suspension cables between the crowns
  const cc = 1.5, ch = Math.cosh(cc) - 1, sag = 0.11 + 0.08 * u2 + 0.02 * e * Math.sin(t * 1.3);
  const CP = (i, j, u, sg) => {
    const k = (Math.cosh(cc * (2 * u - 1)) - 1 - ch) / ch;
    X = DT[i * 4] + (DT[j * 4] - DT[i * 4]) * u;
    Y = DT[i * 4 + 1] + (DT[j * 4 + 1] - DT[i * 4 + 1]) * u + sg * k;
    Z = DT[i * 4 + 2] + (DT[j * 4 + 2] - DT[i * 4 + 2]) * u;
  };
  for (let i = 1; i <= 6; i++) {
    const j = (i % 6) + 1, gi = DT[i * 4 + 3];
    if (gi < 0.03) continue;
    curve(B, 20, wM(0.85), (u) => CP(0, i, u, sag * 0.7 * gi));
    if (DT[j * 4 + 3] < 0.03) continue;
    curve(B, 20, wM(0.35), (u) => CP(i, j, u, sag));
    curve(B, 20, wH(0.6), (u) => CP(i, j, u, sag * 2.1));
    for (let k = 1; k <= 5; k++) {                         // hangers
      CP(i, j, k / 6, sag); mv(X, Y, Z);
      CP(i, j, k / 6, sag * 2.1); ln(B, X, Y, Z, wH(0.25));
    }
  }
}

// ---------------------------------------------------------------------------------------------
// 26. OPIA: ASCII crystal matrix. An icosahedron interlocked with its dodecahedral dual, every
//     face a matrix of seven-segment numerals between scan brackets, inside a coordinate frame
// ---------------------------------------------------------------------------------------------
const OP_F = ICO_F.map(([i, j, k]) => {
  const a = ICO_V[i], b = ICO_V[j], c = ICO_V[k], D = [0, 1, 2];
  const nrm = (p) => { const l = Math.hypot(p[0], p[1], p[2]) || 1; return p.map((q) => q / l); };
  return [...D.map((d) => (a[d] + b[d] + c[d]) / 3), ...nrm(D.map((d) => b[d] - a[d])), ...nrm(D.map((d) => c[d] - (a[d] + b[d]) / 2))];
});
const OP_D = [];
for (let i = 0; i < 20; i++) for (let j = i + 1; j < 20; j++) {
  if (ICO_F[i].filter((q) => ICO_F[j].includes(q)).length === 2) OP_D.push([i, j]);
}
const SEG7 = [[-1, 1, 1, 1], [1, 1, 1, 0], [1, 0, 1, -1], [-1, -1, 1, -1], [-1, 0, -1, -1], [-1, 1, -1, 0], [-1, 0, 1, 0]];
const DIGITS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
const TRI = [[-0.5257, -0.3035], [0.5257, -0.3035], [0, 0.607]];    // face corners in face coordinates
// Point (px, py) in the plane of face f, at radius scale r.
function facePt(f, px, py, r) {
  const F = OP_F[f];
  rot(F[0] + F[3] * px + F[6] * py, F[1] + F[4] * px + F[7] * py, F[2] + F[5] * px + F[8] * py, r);
}
function axPt(ax, s, o) {
  if (ax === 0) { X = s; Y = o; Z = 0; } else if (ax === 1) { X = 0; Y = s; Z = o; } else { X = o; Y = 0; Z = s; }
}

function opia(A, B) {
  const { t, v, h1, h3, u1, u2, sym, e, kick } = V;
  setRot(t * 0.06 + V.tor * 0.3 + 0.5 * h1, 0.35 + 0.25 * h3);
  const R = 0.74 * (1 + 0.03 * kick), rate = 1.2 + 2 * e, rd = R * (1 + 0.42 * u1);
  for (let q = 0; q < 30; q++) {
    const a = ICO_V[ICO_E[q][0]], b = ICO_V[ICO_E[q][1]];
    for (let i = 0; i <= 3; i++) {
      const k = i / 3;
      rot(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, R);
      if (i) ln(A, X, Y, Z, wB(0.7), 2); else mv(X, Y, Z);
    }
    // the dual swells from inscribed dodecahedron to a compound piercing the faces
    const F = OP_F[OP_D[q][0]], G = OP_F[OP_D[q][1]];
    for (let i = 0; i <= 3; i++) {
      const k = i / 3;
      rot(F[0] + (G[0] - F[0]) * k, F[1] + (G[1] - F[1]) * k, F[2] + (G[2] - F[2]) * k, rd);
      if (i) ln(A, X, Y, Z, wM(0.6)); else mv(X, Y, Z);
    }
  }
  for (let i = 0; i < 12; i++) { rot(ICO_V[i][0], ICO_V[i][1], ICO_V[i][2], R); dot(A, X, Y, Z, 0.016, wB(0.2)); }
  const rows = 5, gs = 0.14 + 0.012 * u2;
  for (let f = 0; f < 20; f++) {
    for (let r = 0, id = f * 17; r < rows; r++) for (let c = 0; c < rows - r; c++, id++) {
      // a numeral shrinks to nothing, flips, and grows back
      const s = hsh(id) * 10 + v * rate * (0.3 + hsh(id + 50)), fl = Math.floor(s), k = sm(clamp(Math.sin(PI * (s - fl)) * 4));
      if (k < 0.05) continue;
      const d = DIGITS[((fl % 10) + 10) % 10], gx = (c - (rows - 1 - r) / 2) * gs * 1.07, gy = -0.235 + r * gs;
      const sw = 0.042 * k, sh = 0.052 * k, w = id % 7 === 0 ? wM(0.6) : wH(0.3 + 0.6 * hsh(id + 3));
      for (let q = 0; q < 7; q++) {
        if (!((d >> q) & 1)) continue;
        const S = SEG7[q];
        facePt(f, gx + S[0] * sw, gy + S[1] * sh, R); mv(X, Y, Z);
        facePt(f, gx + S[2] * sw, gy + S[3] * sh, R); ln(B, X, Y, Z, w);
      }
    }
    for (let c = 0; c < 3; c++) {                         // terminal scan brackets in the corners
      const p = TRI[c], n = TRI[(c + 1) % 3], m = TRI[(c + 2) % 3], px = p[0] * 0.9, py = p[1] * 0.9;
      facePt(f, px + (n[0] - p[0]) * 0.13, py + (n[1] - p[1]) * 0.13, R); mv(X, Y, Z);
      facePt(f, px, py, R); ln(B, X, Y, Z, wM(0.8));
      facePt(f, px + (m[0] - p[0]) * 0.13, py + (m[1] - p[1]) * 0.13, R); ln(B, X, Y, Z, wM(0.8));
    }
    const sy = -0.26 + 0.78 * (0.5 + 0.5 * Math.sin(t * 0.5 + f * 0.7 + v)), sx = ((0.5257 * (0.607 - sy)) / 0.9105) * 0.92;
    facePt(f, -sx, sy, R); mv(X, Y, Z); dot(B, X, Y, Z, 0.005, wH(0.9));
    facePt(f, sx, sy, R); ln(B, X, Y, Z, wM(0.2)); dot(B, X, Y, Z, 0.005 * (1 + e), wH(0.9));
  }
  // a small counter-rotating seed crystal
  setRot(-t * 0.11 - v, -0.4 + 0.3 * h1);
  for (let q = 0; q < 30; q++) {
    facePt(OP_D[q][0], 0, 0, R * 0.36); mv(X, Y, Z);
    facePt(OP_D[q][1], 0, 0, R * 0.36); ln(B, X, Y, Z, wH(0.5));
  }
  dot(B, 0, 0, 0, 0.02 * (1 + 0.6 * e), wB(0.5));
  // coordinate frame: axes with ticks, and the corner brackets of a bounding cube
  const tk = 0.13 + 0.004 * sym;
  for (let ax = 0; ax < 3; ax++) {
    for (let i = 0; i <= 4; i++) { axPt(ax, -1.02 + 0.51 * i, 0); if (i) ln(A, X, Y, Z, wM(0.25)); else mv(X, Y, Z); }
    axPt(ax, 1.02, 0); dot(A, X, Y, Z, 0.012, wM(0.6));
    for (let k = -7; k <= 7; k++) {
      if (!k || Math.abs(k * tk) > 1) continue;
      axPt(ax, k * tk, 0); mv(X, Y, Z);
      axPt(ax, k * tk, k % 3 ? 0.02 : 0.04); ln(A, X, Y, Z, wH(k % 3 ? 0.4 : 0.9));
    }
  }
  const C = 0.86, L = 0.72;
  for (let q = 0; q < 8; q++) {
    const sx = q & 1 ? 1 : -1, sy = q & 2 ? 1 : -1, sz = q & 4 ? 1 : -1;
    seg(A, sx * C, sy * C, sz * C, sx * L, sy * C, sz * C, wH(0.8));
    seg(A, sx * C, sy * C, sz * C, sx * C, sy * L, sz * C, wH(0.8));
    seg(A, sx * C, sy * C, sz * C, sx * C, sy * C, sz * L, wH(0.8));
  }
}

// ---------------------------------------------------------------------------------------------
// 27. ZEROBCD: murmuration eclipse vortex. Flocks of winged chevrons stream along golden spiral
//     arms and cobalt counter-arms into a still eclipse portal with contoured horizon arcs
// ---------------------------------------------------------------------------------------------
function zerobcd(A, B) {
  const { t, h1, h2, h3, u1, u2, sym, e, kick } = V;
  setRot(0.22 * Math.sin(t * 0.05) + V.tor * 0.2, 0.18 * h3 - 0.08);
  const RP = 0.2 * (1 + 0.05 * kick + 0.04 * h2), RI = RP * 1.25, gl = Math.log(0.96 / RI);
  const dep = 0.35 + 0.25 * h1, lob = sym * 0.5 + 2 * u2;
  const flock = (buf, arms, per, dir, seed) => {
    // golden pitch: the radius grows by PHI every quarter turn, loosened or tightened by v
    const turn = ((dir * gl) / 0.3063) * (0.85 + 0.4 * (dir > 0 ? u1 : u2));
    for (let a = 0; a < arms; a++) for (let j = 0; j < per; j++) {
      const id = seed + a * 131 + j, u = frac((j + 0.6 * hsh(id)) / per + t * 0.015 * dir);
      const th = (a / arms) * TAU + turn * u + 0.08 * Math.sin(u * 7 + t * 0.3 + a) * (0.5 + e);
      const r = RI * Math.exp(gl * u) * (1 + 0.06 * fold(th, lob) * (0.5 + 0.5 * e)) + (hsh(id + 7) - 0.5) * 0.07 * (0.3 + u);
      const z = -dep * (1 - u) * (1 - u) + 0.06 * Math.sin(th * 3 - t * 0.6 + u * 5) * (0.4 + 0.6 * e);
      const ct = Math.cos(th), st = Math.sin(th);
      let tx = gl * ct - turn * st, ty = gl * st + turn * ct;
      const tl = dir / (Math.sqrt(tx * tx + ty * ty) || 1);
      tx *= tl; ty *= tl;
      const lead = id % 29 === 0, flap = 0.5 + 0.5 * Math.sin(t * 4 + id);
      const s = (0.011 + 0.012 * hsh(id + 3)) * Math.sqrt(Math.max(0, Math.sin(PI * u))) * (1 + 0.3 * kick) * (lead ? 1.8 : 1);
      const sp = s * (0.5 + 0.4 * flap), zf = s * 0.6 * (1 - flap), x = ct * r, y = st * r;
      const w = lead ? wB(0.4) : id % 4 === 0 ? wM(hsh(id + 5)) : wH(hsh(id + 5));
      rmv(x - tx * s - ty * sp, y - ty * s + tx * sp, z + zf);
      rln(buf, x, y, z, w);
      rln(buf, x - tx * s + ty * sp, y - ty * s - tx * sp, z + zf, w);
    }
  };
  // the eclipse portal at the throat of the funnel
  const zp = -dep;
  arc3(A, 0, 0, zp, 1, 0, 0, 0, 1, 0, RP, 64, wB(0.8), 2);
  rdot(A, 0, RP * 0.2, zp, RP * 0.2, wM(0.5));
  curve(B, 64, wM(0.5), (u) => {
    const a = u * TAU, r = RP * (1.12 + 0.03 * fold(a + t * 0.1, lob));
    rot(Math.cos(a) * r, Math.sin(a) * r, zp);
  });
  arc3(B, 0, 0, zp, 1, 0, 0, 0, 1, 0, RP * 1.32, 48, wH(0.4));
  for (let k = 1; k <= 7; k++) {
    const y = RP * (-0.86 + (1.72 * k) / 8), hw = Math.sqrt(Math.max(0, RP * RP - y * y)) * 0.96;
    curve(B, 14, k === 4 ? wM(0.4) : wH(0.25 + 0.08 * k), (u) => {
      const q = 2 * u - 1;
      rot(q * hw, y + RP * 0.07 * Math.sin(q * 2.2 + t * 0.25 + k * 0.9) * (1 - q * q), zp);
    });
  }
  flock(A, 13, V.lite ? 56 : 96, 1, 0);
  flock(B, 8, V.lite ? 84 : 150, -1, 5000);
}

// ---------------------------------------------------------------------------------------------
// 28. JOERYBA: catoptric shadow frames. Three interlocking hollow Brutalist frames, cantilevered
//     box beams through their openings and two portal frames, each casting a hairline shadow
// ---------------------------------------------------------------------------------------------
function joeryba(A, B) {
  const { t, v, h1, h2, h3, u1, u2, u3, e, kick } = V;
  setRot(t * 0.05 + V.tor * 0.3, 0.3 + 0.12 * h3);
  const FL = -0.95, Lx = 0.14 * Math.cos(v * 0.6), Lz = 0.08 + 0.14 * Math.sin(v * 0.6);
  let fx = 0, fy = 0, fz = 0, c1 = 1, s1 = 0, c2 = 1, s2 = 0, c3 = 1, s3 = 0, hw = 1, hh = 1, dp = 0.1, th = 0.1, ch = 0, shadow = false;
  // Corner k of the 8-cornered section (a rectangle while the chamfer is zero), at the outer
  // (inner 0) or inner (inner 1) wall, on the front or back (side +-1).
  const PT = (k, inner, side) => {
    const w = hw - inner * th, h = hh - inner * th, c = Math.max(0, ch - inner * th * 0.42);
    const cutx = (k & 3) === 0 || (k & 3) === 3;
    const x = (k < 4 ? 1 : -1) * (w - (cutx ? c : 0)), y = (k < 2 || k > 5 ? 1 : -1) * (h - (cutx ? 0 : c)), z = side * dp;
    const x1 = x * c1 - y * s1, y1 = x * s1 + y * c1, y2 = y1 * c2 - z * s2, z2 = y1 * s2 + z * c2;
    rot(fx + x1 * c3 + z2 * s3, fy + y2, fz - x1 * s3 + z2 * c3);
    if (shadow) { const d = Y - FL; X += Lx * d; Z += Lz * d; Y = FL; }
  };
  const edge = (buf, k1, i1, d1, k2, i2, d2, w, st) => { PT(k1, i1, d1); mv(X, Y, Z); PT(k2, i2, d2); ln(buf, X, Y, Z, w, st); };
  const place = (x, y, z, roll, pitch, yaw, w_, h_, d_, t_, cf) => {
    fx = x; fy = y; fz = z; hw = w_; hh = h_; dp = d_; th = Math.min(t_, 0.8 * Math.min(w_, h_)); ch = cf * Math.min(w_, h_);
    c1 = Math.cos(roll); s1 = Math.sin(roll); c2 = Math.cos(pitch); s2 = Math.sin(pitch); c3 = Math.cos(yaw); s3 = Math.sin(yaw);
  };
  const frame = (k) => {
    shadow = false;
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) & 7;
      for (let s = -1; s <= 1; s += 2) {
        edge(A, i, 0, s, j, 0, s, wB(k), 2);              // primary bevel
        edge(A, i, 0.5, s, j, 0.5, s, wH(0.6));           // face mid-line
        edge(B, i, 1, s, j, 1, s, wM(0.8));               // inner shadow edge
        edge(B, i, 0, s, i, 1, s, wH(0.7));               // bevel brace
      }
      edge(A, i, 0, -1, i, 0, 1, wB(k * 0.5));
      edge(B, i, 1, -1, i, 1, 1, wM(0.4));
      edge(B, i, 0, -1, j, 0, 1, wH(0.3));                // depth cross-braces
      edge(B, i, 1, -1, j, 1, 1, wH(0.5));
    }
    shadow = true;
    for (let i = 0; i < 8; i++) {
      edge(B, i, 0, -1, (i + 1) & 7, 0, -1, wH(0.9));
      edge(B, i, 0, 1, (i + 1) & 7, 0, 1, wH(0.9));
    }
    shadow = false;
  };
  const S = 0.62 * (1 + 0.03 * kick), pr = 1.32 + 0.3 * u1, T = 0.1 + 0.015 * e, D = 0.065 + 0.02 * u3, cf = 0.42 * u2;
  const wob = 0.07 * h2, Q = PI / 2;
  // Borromean interlock: long in x, long in y, long in z, each threading the next one's opening
  place(0, 0, 0, 0, wob, Q, S / pr, S, D, T, cf); frame(0.7);
  place(0, 0, 0, Q, Q + wob, 0, S, S / pr, D, T, cf); frame(0.5);
  place(0, 0, 0, wob, 0, 0, S, S / pr, D, T, cf); frame(0.9);
  for (let k = 0; k < 8; k++) { PT(k, 0.5, 1); dot(A, X, Y, Z, 0.008 * (1 + 0.6 * e), wM(0.7)); }   // bolts
  // cantilevered hollow beams sliding through the openings
  const bw = 0.05 + 0.012 * h1, sl = 0.16 * (1 + 0.4 * e);
  place(0.24, 0.17 * h3, sl * h2, 0, 0, 0, bw, bw, 0.74, 0.016, 0); frame(0.3);
  place(sl * h1, -0.2, 0.2 * h3, 0, 0, Q, bw, bw * 1.5, 0.72, 0.016, 0); frame(0.3);
  place(-0.22, sl * h3, -0.24, 0, Q, 0, bw * 1.3, bw, 0.7, 0.016, 0); frame(0.3);
  place(0.1 * h2, 0.3, -sl * h1, 0.5 * h3, 0, Q * 0.5, bw, bw, 0.6, 0.016, 0); frame(0.15);
  // portal frames poised at the beam ends
  const pc = 0.28 + 0.26 * u3;
  place(sl * h1 + 0.72, -0.2, 0.2 * h3, v * 0.3, 0, Q + 0.3 * h2, 0.2, 0.2, 0.035, 0.05, pc); frame(0.6);
  place(sl * h1 - 0.72, -0.2, 0.2 * h3, -v * 0.3, 0, Q - 0.3 * h2, 0.17, 0.24, 0.035, 0.045, pc); frame(0.6);
}

// ---------------------------------------------------------------------------------------------
// 29. MCWHAE: woven Truchet loom. Three-strand ribbon lanes on a curved sheet: quarter turns that
//     pivot tile by tile, straight lanes crossing over and under, hairpins closing the selvedge
// ---------------------------------------------------------------------------------------------
function mcwhae(A, B) {
  const { t, v, h1, h2, h3, u3, sym, e, kick } = V;
  setRot(0.3 * Math.sin(t * 0.06) + V.tor * 0.3 + 0.25 * h3, 0.3 + 0.2 * h2);
  const G = 6, c = 1.6 / G, hf = c / 2, E = hf * G, d = c * (0.13 + 0.03 * h1), lift = c * (0.16 + 0.12 * e + 0.06 * kick);
  const bend = 0.28 * h1, sad = 0.3 * h2, kw = 2 + sym * 0.15;
  const SH = (x, y, l) => rot(x, y, bend * x * x - sad * y * y + 0.04 * Math.sin(x * kw + y * 2 + t * 0.4) + l);
  // fn(s, o) writes the sheet position of lane parameter s at lateral offset o into X, Y
  const lane = (buf, n, fn, lf) => {
    for (let st = -1; st <= 1; st++) {
      const w = st ? wM(0.5) : buf === A ? wB(0.6) : wB(0.15);
      for (let i = 0; i <= n; i++) {
        fn(i / n, st * d);
        SH(X, Y, lf * Math.sin((PI * i) / n));
        if (i) ln(buf, X, Y, Z, w, st || buf !== A ? 1 : 2); else mv(X, Y, Z);
      }
    }
  };
  for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) {
    const id = i * G + j, cx = (i - (G - 1) / 2) * c, cy = (j - (G - 1) / 2) * c;
    if ((i + 2 * j) % 3 === 0) {                           // crossing: the weave swaps over and under
      const k = lift * Math.sin(v * 1.1 + id * 1.9);
      lane(A, 10, (s, o) => { X = cx - hf + c * s; Y = cy + o; }, k);
      lane(B, 10, (s, o) => { X = cx + o; Y = cy - hf + c * s; }, -k);
    } else {                                               // Truchet pair, pivoting a quarter turn
      const st = hsh(id + 2) * 4 + v * (0.25 + 0.3 * hsh(id + 11)), fl = Math.floor(st);
      const ph = (fl + sm(clamp((st - fl - 0.72) / 0.28))) * PI * 0.5, cq = Math.cos(ph), sq = Math.sin(ph);
      for (let m = 0; m < 2; m++) {
        const sg = m ? -1 : 1;
        lane(m ? B : A, 10, (s, o) => {
          const a = s * PI * 0.5, x = sg * (-hf + (hf + o) * Math.cos(a)), y = sg * (-hf + (hf + o) * Math.sin(a));
          X = cx + x * cq - y * sq; Y = cy + x * sq + y * cq;
        }, sg * lift * 0.5);
      }
    }
  }
  const deep = 0.75 + 0.35 * u3;                           // hairpins: 180 degree turns outside the sheet
  for (let sd = 0; sd < 4; sd++) for (let p = 0; p < G / 2; p++) {
    const m = (2 * p + 1 - G / 2) * c, sg = sd & 1 ? 1 : -1;
    lane((sd + p) & 1 ? A : B, 12, (s, o) => {
      const a = s * PI, q = m + (hf + o) * Math.cos(a), r = sg * (E + (hf + o) * deep * Math.sin(a));
      if (sd < 2) { X = q; Y = r; } else { X = r; Y = q; }
    }, 0);
  }
  for (let i = 0; i <= G; i++) for (let j = 0; j <= G; j++) {    // square micro-dot clusters
    const buf = (i + j) & 1 ? B : A, x = i * c - E, y = j * c - E;
    const sp = c * 0.075 * (1 + 0.25 * Math.sin(t * 0.7 + i * 1.3 + j * 2.1)), r = 0.0035 * (1 + 0.8 * e * (0.5 + 0.5 * Math.sin(t * 3 + i + j * 3)));
    for (let k = 0; k < 9; k += V.lite ? 2 : 1) {
      SH(x + ((k % 3) - 1) * sp, y + (Math.floor(k / 3) - 1) * sp, 0);
      dot(buf, X, Y, Z, k === 4 ? r * 1.5 : r, k === 4 ? wM(0.6) : wH(0.8));
    }
  }
  for (let i = 0; i <= G; i++) for (let k = 0; k < 2; k++) {     // hairline warp and weft
    for (let n = 0; n <= 12; n++) {
      const a = i * c - E, b = (n / 12) * 2 * E - E;
      SH(k ? b : a, k ? a : b, 0);
      if (n) ln(B, X, Y, Z, wH(0.3)); else mv(X, Y, Z);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// 30. RALENARC: geometric chevron tapestry. A folded ribbon-wall of segmented columns, cut by
//     striped chevron bands that meet in diamonds on the folds, starburst wedges in the corners
// ---------------------------------------------------------------------------------------------
function ralenarc(A, B) {
  const { t, v, h1, h2, h3, u1, u2, sym, e, kick } = V;
  const NP = 8, pw = 1.84 / NP, dz = pw * Math.tan(0.45 + 0.3 * h1 + 0.1 * kick), bow = 0.22 * h3, HY = 0.84;
  const yw = 0.25 * Math.sin(t * 0.05) + V.tor * 0.2, cs = Math.cos(yw), sn = Math.sin(yw);
  // wall coordinates: s runs across the panels (0..NP), y up
  const WP = (s, y) => {
    const sc = clamp(s, 0, NP), p = Math.min(NP - 1, Math.floor(sc)), f = sc - p, x = (sc - NP / 2) * pw;
    const z = ((p & 1 ? 1 - f : f) - 0.5) * dz + bow * (x * x - 0.3) + 0.03 * e * Math.sin(y * 3 + t * 0.5);
    X = x * cs + z * sn; Y = y; Z = -x * sn + z * cs;
  };
  const wl = (buf, s1, y1, s2, y2, w, st = 1, n = 2) => {
    for (let i = 0; i <= n; i++) {
      WP(s1 + ((s2 - s1) * i) / n, y1 + ((y2 - y1) * i) / n);
      if (i) ln(buf, X, Y, Z, w, st); else mv(X, Y, Z);
    }
  };
  for (let p = 0; p <= NP; p++) {
    wl(A, p, -HY, p, HY, wB(0.5 + 0.3 * (p & 1)), 2, 6);
    WP(p, HY); dot(A, X, Y, Z, 0.012, wM(0.7));
    WP(p, -HY); dot(A, X, Y, Z, 0.012, wM(0.7));
  }
  for (let p = 0; p < NP; p++) {
    wl(A, p, HY, p + 1, HY, wB(0.3), 2);
    wl(A, p, -HY, p + 1, -HY, wB(0.3), 2);
    for (let c = 1; c <= 3; c++) {                         // columns of blocks in rhythmic proportion
      const s = p + c / 4, hs = c === 2 ? 0.085 : 0.06, blk = (m) => 1 + 0.6 * Math.sin(m * 1.7 + v * 2 + (p * 3 + c) * 0.9);
      let sum = 0, y = -HY + 0.03;
      for (let m = 0; m < 7; m++) sum += blk(m);
      for (let m = 0; m < 7; m++) {
        const bh = ((2 * HY - 0.06) * blk(m)) / sum, y1 = y + bh - 0.014;
        const w = c === 2 ? wM(0.3 + 0.5 * hsh(p * 7 + m)) : wH(0.3 + 0.6 * hsh(p * 11 + m + c));
        wl(A, s - hs, y, s + hs, y, w, 1, 1); wl(A, s + hs, y, s + hs, y1, w, 1, 1);
        wl(A, s + hs, y1, s - hs, y1, w, 1, 1); wl(A, s - hs, y1, s - hs, y, w, 1, 1);
        y += bh;
      }
    }
  }
  // chevron bands: stripes that peak on the folds, neighbouring bands mirrored
  const slope = 0.15 + 0.09 * h2, gapS = 0.028 + 0.012 * u2;
  const bandY = (b) => (b - 1) * (0.5 + 0.06 * h3) + 0.05 * Math.sin(v * 1.3 + b * 2);
  for (let b = 0; b < 3; b++) {
    const dir = b & 1 ? -1 : 1, yb = bandY(b);
    for (let k = 0; k < 9; k++) {
      const off = (k - 4) * gapS, w = k === 4 ? wB(0.4) : k & 1 ? wM(0.5) : wH(0.6);
      for (let p = 0; p < NP; p++) {
        const ep = dir * slope * (p & 1 ? 1 : -1);
        wl(B, p, yb + off + ep, p + 1, yb + off - ep, w, k === 4 ? 2 : 1);
      }
    }
  }
  for (let p = 0; p <= NP; p++) for (let b = 0; b < 2; b++) {    // diamonds folded over the creases
    const ym = (bandY(b) + bandY(b + 1)) / 2, sd = 0.045 * (1 + 0.4 * e * (0.5 + 0.5 * Math.sin(t * 2.5 + p + b * 2))), ds = (sd * 0.8) / pw;
    wl(B, p - ds, ym, p, ym + sd, wM(0.7), 1, 1); wl(B, p, ym + sd, p + ds, ym, wM(0.7), 1, 1);
    wl(B, p + ds, ym, p, ym - sd, wM(0.7), 1, 1); wl(B, p, ym - sd, p - ds, ym, wM(0.7), 1, 1);
    WP(p, ym); dot(B, X, Y, Z, sd * 0.3, wH(0.8));
  }
  const nr = sym + 2;                                      // corner starburst wedges
  for (let q = 0; q < 4; q++) {
    const s0 = q & 1 ? NP : 0, y0 = q & 2 ? HY : -HY, ds = q & 1 ? -1 : 1, dy = q & 2 ? -1 : 1;
    for (let i = 0; i < nr; i++) {
      const a = ((i + 0.5) / nr) * PI * 0.5, L = (0.28 + 0.12 * u1) * (i & 1 ? 1 : 0.62 + 0.25 * h2) * (1 + 0.2 * kick);
      wl(B, s0, y0, s0 + (ds * L * Math.cos(a)) / pw, y0 + dy * L * Math.sin(a), i & 1 ? wM(0.4) : wH(0.7), 1, 4);
    }
    for (let k = 0; k < 2; k++) {
      const L = 0.14 + 0.1 * k + 0.05 * u1;
      for (let i = 0; i <= 10; i++) {
        const a = (i / 10) * PI * 0.5;
        WP(s0 + (ds * L * Math.cos(a)) / pw, y0 + dy * L * Math.sin(a));
        if (i) ln(B, X, Y, Z, wH(0.4 + 0.4 * k)); else mv(X, Y, Z);
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// 31. KANDINSKY: point, line, plane. Concentric target discs and dry-brush arcs float among
//     diagonal chords, piercing acute triangles, a staff, a small grid and vibrating nodes
// ---------------------------------------------------------------------------------------------
function kandinsky(A, B) {
  const { t, v, h1, h2, h3, u2, sym, e, kick } = V;
  setRot(0.3 * Math.sin(t * 0.05) + V.tor * 0.3, 0.12 * h3);
  for (let i = 0; i < 6; i++) {                           // luminous target discs with moons
    const a = i * 2.4 + v * 0.35 * (i & 1 ? 1 : -1), rad = 0.2 + 0.52 * hsh(i + 4);
    const cx = Math.cos(a) * rad * 1.1, cy = Math.sin(a * 1.3 + i) * 0.55, cz = (hsh(i + 8) - 0.5) * 0.7 + 0.1 * h2;
    const r = (i ? 0.1 + 0.16 * hsh(i + 1) : 0.33) * (1 + 0.1 * kick), tl = 0.5 * Math.sin(v * 0.8 + i * 1.7);
    const ux = Math.cos(tl), uz = Math.sin(tl);
    for (let k = 0; k < 5; k++) {
      const rk = r * ((k + 1) / 5) * (1 + 0.1 * Math.sin(t * 0.9 - k * 1.1 + i) * (0.4 + 0.6 * e));
      const w = k === 4 ? wB(0.3 + 0.5 * hsh(i)) : k >= 2 ? wM(0.3 * k - 0.3) : wH(0.5);
      arc3(B, cx, cy, cz, ux, 0, uz, 0, 1, 0, rk, 16 + 5 * k, w, k === 4 && i < 3 ? 2 : 1);
    }
    rdot(B, cx, cy, cz, r * 0.09, wM(0.8));
    if (i < 3) arc3(B, cx, cy, cz, ux, 0, uz, 0, 1, 0, r * 1.35, 28, wH(0.3));
    for (let m = 0; m < 3; m++) {
      const b = t * 0.3 * (m & 1 ? -1 : 1) + m * 2.1 + i, o = r * 1.35;
      rdot(B, cx + ux * Math.cos(b) * o, cy + Math.sin(b) * o, cz + uz * Math.cos(b) * o,
        0.006 + 0.012 * e * (0.5 + 0.5 * Math.sin(t * 3.1 + i + m * 2)) + 0.004 * kick, wM(0.5));
    }
  }
  for (let i = 0; i < 4; i++) {                           // dry-brush arcs: six ragged bristles each
    const R = 0.45 + 0.4 * hsh(i + 20), p = i * 1.3 + 0.4 * h1, q = 0.5 * Math.sin(v * 0.5 + i * 2.2);
    const cp = Math.cos(p), sp = Math.sin(p), cq = Math.cos(q), sq = Math.sin(q);
    const a0 = v * 0.4 * (i & 1 ? -1 : 1) + i * 1.6, span = 1.2 + 1.2 * (0.5 + 0.5 * Math.sin(v * 0.9 + i));
    for (let b = 0; b < 6; b++) {
      const hb = hsh(i * 6 + b);
      arc3(B, 0.15 * Math.sin(i * 3.1), 0.1 * Math.cos(i * 2.3), 0, cp, 0, sp, -sp * sq, cq, cp * sq,
        R + (b - 2.5) * 0.012 * (1 + e), 30, b === 2 ? wM(0.7) : wH(hb), 1, a0 + 0.1 * hb * span, a0 + span * (1 - 0.25 * hsh(i * 6 + b + 40)));
    }
  }
  for (let i = 0; i < 10; i++) {                          // diagonal musical chords
    const an = i * 0.73 + 0.5 * Math.sin(v * 0.6 + i * 1.3), off = (hsh(i + 30) - 0.5) * 0.9, len = 0.55 + 0.4 * hsh(i + 31);
    const z = (hsh(i + 32) - 0.5) * 0.8, dx = Math.cos(an), dy = Math.sin(an), px = -dy * off, py = dx * off, dzz = 0.2 * (hsh(i + 33) - 0.5);
    for (let k = 0; k <= 4; k++) {
      const s = (k / 2 - 1) * len;
      rot(px + dx * s, py + dy * s, z + dzz * s);
      if (k) ln(A, X, Y, Z, i < 3 ? wB(0.3 + 0.3 * i) : wM(hsh(i + 34)), i < 3 ? 2 : 1); else mv(X, Y, Z);
    }
    for (let s = -1; s <= 1; s += 2) {
      rdot(A, px + dx * s * len, py + dy * s * len, z + dzz * s * len, 0.008 + 0.012 * e * (0.5 + 0.5 * Math.sin(t * 2.7 + i * 2 + s)), wM(0.6));
    }
    if (i >= 3) {                                          // half-ring resting on the chord
      const s = (hsh(i + 35) - 0.5) * len, r = (0.045 + 0.05 * hsh(i + 36)) * (1 + 0.3 * kick);
      arc3(A, px + dx * s, py + dy * s, z + dzz * s, dx, dy, 0, -dy, dx, 0, r, 12, wM(0.4), 1, 0, PI);
    }
  }
  for (let g = 0; g < 2; g++) {                           // staff: five parallel hairlines
    const an = 0.3 - g * 1.1 + 0.3 * Math.sin(v * 0.4 + g * 2), dx = Math.cos(an), dy = Math.sin(an);
    for (let k = 0; k < 5; k++) {
      const o = (k - 2) * (0.022 + 0.008 * u2) + (g ? -0.42 : 0.38);
      for (let n = 0; n <= 4; n++) {
        const s = (n / 2 - 1) * 0.55;
        rot(-dy * o + dx * s, dx * o + dy * s, g ? -0.25 : 0.3);
        if (n) ln(A, X, Y, Z, wH(0.5)); else mv(X, Y, Z);
      }
    }
  }
  for (let i = 0; i < 5; i++) {                           // acute piercing triangles, cross-finned
    const an = i * 1.31 + v * 0.3 * (i & 1 ? 1 : -1), dx = Math.cos(an), dy = Math.sin(an);
    const cx = 0.55 * Math.sin(i * 2.7 + 0.5 * h2), cy = 0.45 * Math.cos(i * 1.9 + 0.5 * h1), cz = (hsh(i + 50) - 0.5) * 0.6;
    const L = 0.32 + 0.3 * hsh(i + 51), hb = L * (0.07 + 0.14 * (0.5 + 0.5 * Math.sin(v * 1.1 + i * 1.7))) * (1 + 0.3 * kick);
    const ax = cx + dx * L, ay = cy + dy * L, bx = cx - dx * L * 0.35, by = cy - dy * L * 0.35;
    for (let f = 0; f < 2; f++) {
      const nx = f ? 0 : -dy * hb, ny = f ? 0 : dx * hb, nz = f ? hb : 0, w = f ? wM(0.6) : wB(0.3 + 0.4 * hsh(i + 52)), st = f ? 1 : 2;
      rmv(ax, ay, cz); rln(A, bx + nx, by + ny, cz + nz, w, st);
      rln(A, bx - nx, by - ny, cz - nz, w, st); rln(A, ax, ay, cz, w, st);
      if (f) continue;
      for (let k = 1; k <= 6; k++) {                      // hatching parallel to one flank
        const q = k / 7, mx = bx + nx, my = by + ny;
        rseg(A, mx + (ax - mx) * q, my + (ay - my) * q, cz, mx - 2 * nx * q, my - 2 * ny * q, cz, wH(0.3 + 0.08 * k));
      }
    }
  }
  const gc = 0.055, ga = 0.3 * h3, cg = Math.cos(ga), sg = Math.sin(ga);    // tilted grid with crossed cells
  const GP = (i, j) => { const x = (i - 2) * gc, y = (j - 2) * gc; rot(-0.6 + x * cg - y * sg, -0.5 + x * sg + y * cg, 0.35 + x * 0.5); };
  for (let i = 0; i <= 4; i++) {
    GP(i, 0); mv(X, Y, Z); GP(i, 4); ln(A, X, Y, Z, wH(0.7));
    GP(0, i); mv(X, Y, Z); GP(4, i); ln(A, X, Y, Z, wH(0.7));
  }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    if ((i + j) & 1) continue;
    GP(i, j); mv(X, Y, Z); GP(i + 1, j + 1); ln(A, X, Y, Z, wM(0.2));
  }
  const wf = 3 + sym * 0.5;                               // a wave that swells as it travels
  curve(A, 48, wM(0.7), (u) => rot(-0.2 + u * 1.05, 0.72 + 0.09 * u * Math.sin(u * wf * PI + t * 0.6) * (0.6 + 0.8 * e), -0.3 + 0.3 * u));
}

// ---------------------------------------------------------------------------------------------
// 32. DEKOONING: gestural impasto action. Loaded-brush ribbons of seven bristles slash through
//     space; scraped knife facets and counter-strokes wrap the core
// ---------------------------------------------------------------------------------------------
function dekooning(A, B) {
  const { t, v, h1, h2, h3, u1, u2, sym, e, kick } = V;
  setRot(t * 0.04 + V.tor * 0.3, 0.2 * h3);
  const turb = 0.05 + 0.09 * e + 0.05 * u2, fq = 0.8 + 0.04 * sym;
  const GP = (i, u, off) => {
    const s = u * (1.5 + 0.9 * hsh(i + 1)) * (1 + 0.15 * h1) * fq, p = i * 2.39 + v * (0.5 + 0.4 * hsh(i + 7));
    const g = s * 1.6 + i;
    rot(0.72 * Math.sin(1.3 * s + p) + turb * Math.sin(4.1 * s + p * 1.7 + t * 0.21) + off * Math.cos(g),
      0.6 * Math.sin(1.9 * s + p * 1.3 + 1) + turb * Math.cos(3.7 * s - p + t * 0.17) + off * 0.8 * Math.sin(g + 1),
      0.5 * Math.cos(1.1 * s + p * 0.7 + 2) + turb * Math.sin(4.6 * s + p * 2.1 - t * 0.19) + off * Math.sin(g));
  };
  for (let i = 0; i < 8; i++) {
    const wd = (0.05 + 0.05 * hsh(i + 3)) * (1 + 0.5 * e + 0.3 * kick);
    for (let b = 0; b < 7; b++) {
      const d = Math.abs(b - 3), dry = d === 3;            // the outer bristles run dry and break off
      const ua = dry ? 0.08 + 0.25 * (0.5 + 0.5 * Math.sin(v * 1.3 + i * 2 + b)) : 0;
      const ub = dry ? 0.92 - 0.3 * (0.5 + 0.5 * Math.sin(v * 0.9 + i + b * 3)) : 1;
      curve(A, dry ? 26 : 36, d === 0 ? wB(0.8) : d === 1 ? wB(0.2) : d === 2 ? wM(0.5) : wH(0.6), (q) => {
        const u = ua + (ub - ua) * q;
        const env = Math.pow(Math.max(0, Math.sin(PI * u)), 0.4) * (1 + 0.35 * Math.sin(u * 9 + i * 2));
        GP(i, u, (b / 3 - 1) * wd * env);
      }, d === 0 ? 2 : 1);
    }
    for (let k = 0; k < 3; k++) {                         // flung paint at the end of the gesture
      GP(i, 1 + 0.03 * (k + 1), (hsh(i * 3 + k) - 0.5) * 0.08);
      dot(A, X, Y, Z, (0.012 - 0.003 * k) * (1 + 0.8 * e), k ? wH(0.8) : wM(0.6));
    }
  }
  for (let i = 0; i < 6; i++) {                           // counter-strokes coiling round the core
    const tl = 0.8 * Math.sin(i * 1.7 + v * 0.3), ct = Math.cos(tl), st = Math.sin(tl), dir = i & 1 ? 1 : -1;
    for (let b = 0; b < 3; b++) curve(B, 40, b === 1 ? wM(0.8) : wH(0.4 + 0.3 * b), (u) => {
      const a = i * 1.05 - v * 0.6 + u * (2.2 + 1.2 * hsh(i + 40)), sn = Math.sin(PI * u);
      const r = 0.3 + 0.22 * sn * (1 + 0.3 * h2) + 0.05 * Math.sin(u * 7 + t * 0.3 + i) * (1 + e);
      const y = (u - 0.5) * (0.9 + 0.4 * hsh(i + 41)) * dir + (b - 1) * 0.024 * Math.sqrt(Math.max(0, sn)), z = Math.sin(a) * r;
      rot(Math.cos(a) * r, y * ct - z * st, y * st + z * ct);
    });
  }
  for (let i = 0; i < 5; i++) {                           // palette-knife ridges: faceted scraped strips
    const a0 = i * 1.26 + v * 0.4, tl = 0.6 * Math.sin(i * 1.9 + v * 0.5), ct = Math.cos(tl), st = Math.sin(tl);
    const r = 0.5 + 0.2 * hsh(i + 60), span = 0.7 + 0.5 * u1, hw = 0.05 + 0.05 * hsh(i + 61) + 0.03 * e;
    const KP = (u, side) => {
      const a = a0 + span * u, rr = r * (1 + 0.07 * hsh(i * 31 + Math.round(u * 12))), y = side * hw, z = Math.sin(a) * rr;
      rot(Math.cos(a) * rr, y * ct - z * st, y * st + z * ct);
    };
    ribbon(B, 12, KP, wM(0.9), 1, wM(0.4), wH(0.5), 1);
    curve(B, 12, wB(0.3), (u) => KP(u, 0.3 * h2));
    for (let k = 0; k < 12; k++) {
      KP(k / 12, 1); mv(X, Y, Z);
      KP((k + 1) / 12, -1); ln(B, X, Y, Z, wH(0.25));
    }
    KP(0.5, 0); dot(B, X, Y, Z, 0.009 * (1 + e), wM(0.5));
  }
}

// ---------------------------------------------------------------------------------------------
// 33. POLLOCK: fractal drip-web lattice. Looping enamel pours, ballistic flicks, and a multi-scale
//     web of fine curl-bent drips strung with droplets
// ---------------------------------------------------------------------------------------------
function pollock(A, B) {
  const { t, v, h3, u2, sym, e, kick } = V;
  setRot(0.25 * Math.sin(t * 0.04) + V.tor * 0.3, 0.15 * h3);
  const curl = 0.05 + 0.05 * u2 + 0.04 * e, kf = 5 + sym * 0.4;
  // Lissajous loop i at phase U, bent by a small curl field
  const DP = (i, U, sx, sy, sz, cx, cy, cz, fa, fb, fc) => {
    const p = i * 1.93 + v * (0.3 + 0.25 * hsh(i + 2));
    const x = cx + sx * Math.sin(fa * U + p), y = cy + sy * Math.sin(fb * U + p * 1.4 + 1), z = cz + sz * Math.sin(fc * U + p * 0.8 + 2);
    rot(x + curl * Math.sin(kf * y + t * 0.23 + i), y + curl * Math.sin(kf * z - t * 0.19 + i * 2), z + curl * 0.6 * Math.sin(kf * x + t * 0.17));
  };
  for (let i = 0; i < 8; i++) {                           // primary pours
    const fa = 1 + ((i * 7) % 4), fb = 2 + ((i * 3) % 3), fc = 1 + ((i * 5) % 3), lead = i < 3;
    curve(A, 130, lead ? wB(0.3 + 0.25 * i) : wM(hsh(i)), (u) => DP(i, u * TAU, 0.88, 0.7, 0.33, 0, 0, 0, fa, fb, fc), lead ? 2 : 1);
    for (let k = 0; k < 8; k++) {                         // pooled blobs
      DP(i, ((k + 0.3 * Math.sin(v + i + k)) / 8) * TAU, 0.88, 0.7, 0.33, 0, 0, 0, fa, fb, fc);
      const ox = X, oy = Y, oz = Z;
      dot(A, ox, oy, oz, 0.005 + 0.012 * hsh(i * 8 + k) * (1 + 0.6 * e * (0.5 + 0.5 * Math.sin(t * 2.2 + i + k))), lead ? wM(0.5) : wH(0.8));
      if (k % 3) continue;
      // ballistic flick: a parabola thrown off the pour, ending in a droplet
      const id = i * 8 + k, fl = (0.16 + 0.2 * hsh(id + 90)) * (0.6 + 0.7 * e + 0.4 * kick);
      const vx = Math.cos(id * 2.4 + v) * fl, vz = Math.sin(id * 2.4 + v) * fl * 0.5, vy = fl * (0.5 + hsh(id + 91));
      mv(ox, oy, oz);
      for (let n = 1; n <= 9; n++) {
        const s = n / 9;
        ln(A, ox + vx * s, oy + vy * s - fl * 1.6 * s * s, oz + vz * s, id % 2 ? wM(0.2) : wH(0.7));
      }
      dot(A, ox + vx, oy + vy - fl * 1.6, oz + vz, 0.004 + 0.006 * hsh(id + 92), wH(0.9));
    }
  }
  for (let j = 0, nw = V.lite ? 14 : 20; j < nw; j++) {   // secondary splatter webs
    const hj = hsh(j + 70), sc = 0.14 + 0.22 * hj, fa = 3 + (j % 4), fb = 2 + (j % 5), fc = 2 + (j % 3);
    const cx = 0.5 * Math.sin(j * 2.1 + v * 0.3), cy = 0.5 * Math.sin(j * 1.3 + 1 - v * 0.2), cz = 0.2 * Math.sin(j * 3.7);
    curve(B, 108, j % 5 === 0 ? wM(0.5) : wH(hj), (u) => DP(j + 20, u * TAU, sc * 1.3, sc, sc * 0.6, cx, cy, cz, fa, fb, fc));
    for (let k = 0; k < 16; k++) {                        // droplet nodes pulsing with the music
      DP(j + 20, ((k + hsh(j * 16 + k)) / 16) * TAU, sc * 1.3, sc, sc * 0.6, cx, cy, cz, fa, fb, fc);
      const beat = 0.5 + 0.5 * Math.sin(t * 3.3 + j * 1.7 + k * 2.3);
      dot(B, X, Y, Z, 0.003 + 0.009 * hsh(j * 16 + k + 5) * (0.4 + 1.2 * e * beat + 0.4 * kick), k % 4 ? wH(0.7) : wM(0.4));
    }
  }
}

// ---------------------------------------------------------------------------------------------
// 34. ROTHKO: luminous colour-field veil. Three floating rectangles woven from trembling,
//     feather-ended horizontal strands in two depths, and a glowing seam that breathes
// ---------------------------------------------------------------------------------------------
function rothko(A, B) {
  const { t, v, h1, h2, h3, u3, sym, e, kick } = V;
  setRot(0.22 * Math.sin(t * 0.03 + v * 0.3) + V.tor * 0.25, 0.06 * h3);
  const br = 1 + 0.025 * Math.sin(t * 0.25) + 0.02 * kick, fq = 2 + sym * 0.25;
  const TOP = 0.88, gap = 0.05 + 0.02 * u3, tot = 2 * TOP - 2 * gap;
  const H1 = tot * (0.36 + 0.09 * h1), H2 = tot * (0.3 + 0.07 * h2), H3 = tot - H1 - H2;   // proportions drift
  const veil = (buf, yc, hh, hw, z0, n, seed, glow) => {
    for (let k = 0; k < n; k++) {
      const fy = ((k + 0.5) / n) * 2 - 1, ed = 1 - fy * fy * fy * fy, hk = hsh(seed + k);
      const y0 = yc + fy * hh * br, xs = (hk - 0.5) * 0.05;
      // feathered edge: strands shorten and scatter towards the top and bottom of the field
      const len = hw * br * (0.8 + 0.2 * ed) * (0.9 + 0.1 * hk + 0.03 * Math.sin(t * 0.3 + k * 1.7 + seed));
      const w = k % 7 === 3 ? wB(0.2 + 0.5 * ed * glow) : k & 1 ? wM(0.2 + 0.6 * hk) : wH(0.3 + 0.6 * hk);
      curve(buf, V.lite ? 14 : 20, w, (u) => {
        const x = xs + (2 * u - 1) * len;
        rot(x, y0 + (0.008 + 0.01 * e) * Math.sin(x * fq * 3 + t * 0.5 + k * 1.3) + 0.004 * Math.sin(x * 23 - t * 0.8 + k * 2.9),
          z0 + 0.06 * Math.sin(x * fq + t * 0.2 + k * 0.35 + seed) - 0.12 * x * x * h2);
      });
    }
  };
  const y1 = TOP - H1 / 2, y2 = TOP - H1 - gap - H2 / 2, y3 = -TOP + H3 / 2, ys = y3 + H3 / 2 + gap / 2;
  veil(A, y1, H1 / 2, 0.8, 0.1, 30, 0, 1);
  veil(A, y1, H1 * 0.46, 0.76, -0.12, 30, 100, 0.5);
  veil(A, y2, H2 / 2, 0.82, 0.16, 32, 200, 0.8);
  veil(A, y2, H2 * 0.46, 0.78, -0.06, 32, 300, 0.4);
  veil(B, y3, H3 / 2, 0.8, 0.06, 38, 400, 0.6);
  veil(B, y3, H3 * 0.46, 0.84, -0.16, 38, 500, 0.3);
  for (let k = 0; k < 5; k++) {                           // the horizon seam
    const o = (k - 2) * gap * 0.16, mid = k === 2;
    curve(B, 40, mid ? wB(0.5 + 0.4 * e) : k & 1 ? wM(0.7) : wH(0.8), (u) => {
      const x = (2 * u - 1) * 0.78 * br;
      rot(x, ys + o + 0.006 * Math.sin(x * 9 + t * 0.4 + k), 0.2 + 0.04 * Math.sin(x * 3 + t * 0.15) - 0.12 * x * x * h2);
    }, mid ? 2 : 1);
  }
  for (let i = 0; i < 36; i++) {
    const x = (((i + 0.5) / 36) * 2 - 1) * 0.76 * br, gl = 0.5 + 0.5 * Math.sin(t * 0.35 + i * 0.6);
    rdot(i % 3 ? B : A, x, ys, 0.2 - 0.12 * x * x * h2, 0.004 + 0.009 * gl * (0.6 + 0.8 * e), i % 3 ? wH(0.8) : wM(0.4));
  }
  for (let q = 0; q < 4; q++) {                           // hairline stretcher behind the fields
    const x0 = CORNER_X[q] * 0.9, y0 = CORNER_Z[q] * 0.93, x1 = CORNER_X[(q + 1) & 3] * 0.9, yn = CORNER_Z[(q + 1) & 3] * 0.93;
    for (let i = 0; i <= 4; i++) {
      rot(x0 + ((x1 - x0) * i) / 4, y0 + ((yn - y0) * i) / 4, -0.3);
      if (i) ln(B, X, Y, Z, wH(0.4)); else mv(X, Y, Z);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// 35. RICHTER (with Hilma af Klint): squeegee strata and spiral. Scraped bands of skipping drag
//     lines over vertical under-streaks, behind a duality disc, a rosette and twin golden spirals
// ---------------------------------------------------------------------------------------------
function richter(A, B) {
  const { t, v, h1, h2, h3, u2, sym, e, kick } = V;
  setRot(0.25 * Math.sin(t * 0.04) + V.tor * 0.3, 0.1 * h3);
  const NBD = 5, NL = 12, NC = 14, HW = 0.92, cw = (2 * HW) / NC;
  const bw = (b) => 1 + 0.5 * Math.sin(b * 2.2 + v * 1.1);
  let sum = 0, yb = -0.82;
  for (let b = 0; b < NBD; b++) sum += bw(b);
  for (let b = 0; b < NBD; b++) {                         // squeegee bands
    const bh = (1.64 * bw(b)) / sum, hh = bh / 2 - 0.02, yc = yb + bh / 2, drag = v * 2 * (b & 1 ? 1 : -1);
    yb += bh;
    for (let l = 0; l < NL; l++) {
      const y = yc + (((l + 0.5) / NL) * 2 - 1) * hh, bold = l % 4 === 1;
      const w = bold ? wB(hsh(b * 13 + l)) : l & 1 ? wM(hsh(b * 17 + l)) : wH(hsh(b * 19 + l));
      for (let c = 0; c < NC; c++) {
        // the paint skips: each dash stretches and shrinks, it never blinks
        const sk = sm(0.5 + 0.5 * Math.sin(c * 1.9 + l * 0.7 * (b + 1) + drag + 2.3 * hsh(b * 50 + l)));
        if (sk < 0.06) continue;
        const xm = -HW + (c + 0.5) * cw, x0 = xm - 0.48 * sk * cw, x1 = xm + 0.48 * sk * cw;
        rseg(A, x0, y + 0.01 * Math.sin(x0 * 6 + l * 1.3 + t * 0.3) * (1 + e), 0.08 + 0.03 * Math.sin(x0 * 2 + b),
          x1, y + 0.01 * Math.sin(x1 * 6 + l * 1.3 + t * 0.3) * (1 + e), 0.08 + 0.03 * Math.sin(x1 * 2 + b), w, bold ? 2 : 1);
      }
    }
    const bx = HW * Math.sin(t * 0.13 + b * 1.7 + v);     // the blade itself
    rseg(A, bx, yc - hh, 0.12, bx, yc + hh, 0.12, wB(0.9), 2);
  }
  const ks = 2 + sym * 0.5;                               // vertical under-streaks in a rhythm
  for (let i = 0; i < 64; i++) {
    const x = -HW + (2 * HW * (i + 0.5 + 0.35 * Math.sin(i * 2.4 + v))) / 64;
    const len = 1.7 * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin((i / 64) * TAU * ks + v * 2 + 1.5 * hsh(i + 80))));
    rmv(x, 0.85, -0.1);
    for (let n = 1; n <= 3; n++) rln(A, x + 0.004 * Math.sin(n + i), 0.85 - (len * n) / 3, -0.1, i % 8 === 0 ? wM(0.3) : wH(0.2 + 0.6 * hsh(i + 81)));
  }
  // Hilma af Klint: the duality disc
  const zc = 0.24, rd = 0.36 * (1 + 0.04 * kick + 0.05 * h2), sq = 0.5 * h1;
  arc3(B, 0, 0, zc, 1, 0, 0, 0, 1, 0, rd, 64, wB(0.7), 2);
  curve(B, 32, wM(0.8), (u) => rot(sq * rd * Math.sin(TAU * u), rd * (1 - 2 * u), zc));   // S-divider, flexing
  for (let k = 1; k <= 5; k++) arc3(B, 0, 0, zc, 1, 0, 0, 0, 1, 0, (rd * k) / 6, 16, k & 1 ? wH(0.6) : wM(0.2), 1, PI / 2, PI * 1.5);
  for (let k = 1; k <= 9; k++) {
    const y = rd * (-1 + k / 5);
    rseg(B, 0, y, zc, Math.sqrt(Math.max(0, rd * rd - y * y)), y, zc, k % 3 ? wH(0.4) : wM(0.3));
  }
  for (let s = -1; s <= 1; s += 2) {                      // twin seeds, one per channel
    const buf = s > 0 ? A : B;
    rdot(buf, 0, s * rd * 0.5, zc, rd * 0.12 * (1 + 0.3 * e), wM(0.7));
    rdot(buf, 0, s * rd * 0.5, zc, rd * 0.045, wB(0.4));
  }
  for (let k = 0; k < 2; k++) arc3(B, 0, 0, zc, 1, 0, 0, 0, 1, 0, rd * (1.56 + 0.07 * k), 64, wH(0.3 + 0.4 * k));
  const np = sym, pl = 0.42 + 0.1 * u2 + 0.08 * e;        // rosette of vesica petals, alternating channels
  for (let i = 0; i < np; i++) {
    const a = (i / np) * TAU + t * 0.03, ca = Math.cos(a), sa = Math.sin(a), pwd = ((rd * 2.2) / np) * (0.7 + 0.3 * h3);
    for (let s = -1; s <= 1; s += 2) curve(i & 1 ? A : B, 8, wM(0.3 + 0.4 * (i & 1)), (u) => {
      const r = rd * (1.05 + pl * u), o = s * pwd * Math.sin(PI * u);
      rot(ca * r - sa * o, sa * r + ca * o, zc);
    });
  }
  // twin golden spirals receding from the disc into depth
  const turns = 2.1 + 0.35 * h3, am = turns * TAU, gk = Math.log(PHI) / (PI / 2), a0 = t * 0.05 + v * 0.4;
  for (let s = 0; s < 2; s++) {
    const GS = (u) => {
      const th = am * u, r = 0.96 * Math.exp(gk * (th - am));
      rot(Math.cos(th + a0 + s * PI) * r, Math.sin(th + a0 + s * PI) * r, zc + 0.04 - 0.34 * r);
    };
    if (s) curve(A, 110, wM(0.6), GS); else curve(B, 110, wB(0.4), GS, 2);
    for (let k = 1; k <= 9; k++) {                        // quarter-turn markers
      const u = 1 - ((k - 1) * PI * 0.5) / am;
      if (u <= 0) break;
      GS(u);
      const x = X, y = Y, z = Z;
      dot(s ? A : B, x, y, z, 0.006 + 0.005 * e, wM(0.5));
      if (!s) { rmv(0, 0, zc + 0.04); ln(B, x, y, z, wH(0.3)); }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------------------------
const WORLDS = {
  anadol, horsthuis, entangled, lomas, buyukberber, ikeda, kurokawa, quayola, akten, zhestkov,
  simonaa, nervous, barri, kwok, xordev, quilez, maotik, griggs, kirklewski, elekktronaut,
  jaenam,
  degribeauval, esipunk, aganvogh, drugondragon, opia, zerobcd, joeryba, mcwhae, ralenarc,
  kandinsky, dekooning, pollock, rothko, richter,
};
const FIRST_LEAN = Object.keys(WORLDS).indexOf('degribeauval');

export const MASTER_WORLD_IDS = Object.keys(WORLDS);

// Appends the sculpture `geoId` to bufA (solar) and bufB (lunar). Returns false for an unknown id.
export function bouwMasterWorld3D(geoId, t, bufA, bufB, cam, opts = {}) {
  const build = Object.prototype.hasOwnProperty.call(WORLDS, geoId) ? WORLDS[geoId] : null;
  if (!build || !bufA) return false;
  const o = opts || {};
  W = num(o.weight, 1);
  if (!(W > 0.004)) return true;
  const B = bufB || bufA;
  const time = num(t, 0);
  setCam(cam, o);

  const lean = MASTER_WORLD_IDS.indexOf(geoId) >= FIRST_LEAN;
  const maxS = lean ? LEAN_SEGS : MAX_SEGS, maxC = lean ? LEAN_CIRS : MAX_CIRS;
  bufA_ = bufA;
  capSA = Math.min(bufA.maxSegs, bufA.segCount + maxS);
  capCA = Math.min(bufA.maxCirs, bufA.cirCount + maxC);
  capSB = B === bufA ? capSA : Math.min(B.maxSegs, B.segCount + maxS);
  capCB = B === bufA ? capCA : Math.min(B.maxCirs, B.cirCount + maxC);

  const v = num(o.variantPhase, 0) + time * 0.09 + num(o.hyperAngle, 0) * 0.35;
  V.t = time; V.v = v;
  V.h1 = Math.sin(v);
  V.h2 = Math.sin(v * PHI + 1.3);
  V.h3 = Math.sin(v / PHI + 2.1);
  V.u1 = 0.5 + 0.5 * V.h1; V.u2 = 0.5 + 0.5 * V.h2; V.u3 = 0.5 + 0.5 * V.h3;
  V.sym = clamp(Math.round(num(o.symOrder, 8)), 3, 16);
  V.tor = num(o.torsionRad, 0);
  V.e = clamp(num(o.musicEnergy, 0));
  V.kick = clamp(num(o.musicKick, 0));
  V.lite = B === bufA;

  build(bufA, B);
  return true;
}
