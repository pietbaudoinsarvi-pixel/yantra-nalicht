// form-thumbs.js
// Ultra-lightweight, zero-dependency STILL 3D sculptural wireframe preview generator
// for every Core 3D Form card in the Main Menu (Step 1).
// Draws clean neutral champagne-gold & ice-blue depth wireframes on obsidian night so users
// inspect the pure 3D geometry independently from their Color Palette choice.
// Renders progressively via IntersectionObserver in tiny <=5ms slices (zero startup stall).

const TAU = Math.PI * 2;
const thumbCache = new Map();
let observer = null;
const paintQueue = [];
let queueScheduled = false;

function proj3(x, y, z, cx, cy, sc, yaw = 0.48, pitch = 0.44) {
  const cyw = Math.cos(yaw), syw = Math.sin(yaw);
  const x1 = x * cyw - z * syw;
  const z1 = x * syw + z * cyw;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const y2 = y * cp - z1 * sp;
  const z2 = y * sp + z1 * cp;
  const persp = 2.8 / (2.8 - z2 * 0.62);
  return [cx + x1 * sc * persp, cy - y2 * sc * persp, z2];
}

function line3(ctx, a, b, cx, cy, sc, yaw, pitch) {
  const p = proj3(a[0], a[1], a[2], cx, cy, sc, yaw, pitch);
  const q = proj3(b[0], b[1], b[2], cx, cy, sc, yaw, pitch);
  ctx.beginPath();
  ctx.moveTo(p[0], p[1]);
  ctx.lineTo(q[0], q[1]);
  ctx.stroke();
}

function drawRing3(ctx, r, y, segs, cx, cy, sc, yaw, pitch, tiltX = 0) {
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * TAU;
    const x0 = Math.cos(a) * r;
    const z0 = Math.sin(a) * r;
    const y0 = y + Math.sin(a) * tiltX * r;
    const p = proj3(x0, y0, z0, cx, cy, sc, yaw, pitch);
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.stroke();
}

function drawPoly2(ctx, cx, cy, r, n, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = rot + (i / n) * TAU;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawSriYantra(ctx, cx, cy, r) {
  // Bhupura outer square + lotus rings + 9 interlocking sacred triangles
  ctx.strokeStyle = 'rgba(138, 206, 255, 0.34)';
  ctx.lineWidth = 0.85;
  ctx.strokeRect(cx - r * 0.96, cy - r * 0.96, r * 1.92, r * 1.92);
  drawPoly2(ctx, cx, cy, r * 0.86, 32);
  drawPoly2(ctx, cx, cy, r * 0.72, 24);

  const upScales = [0.70, 0.54, 0.38, 0.22];
  const dnScales = [0.68, 0.56, 0.42, 0.28, 0.15];
  ctx.strokeStyle = 'rgba(245, 214, 143, 0.86)';
  ctx.lineWidth = 1.0;
  for (const s of upScales) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * s);
    ctx.lineTo(cx + r * s * 0.88, cy + r * s * 0.62);
    ctx.lineTo(cx - r * s * 0.88, cy + r * s * 0.62);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(142, 212, 255, 0.72)';
  for (const s of dnScales) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * s);
    ctx.lineTo(cx + r * s * 0.88, cy - r * s * 0.62);
    ctx.lineTo(cx - r * s * 0.88, cy - r * s * 0.62);
    ctx.closePath();
    ctx.stroke();
  }
}

// Still preview of the two energy bodies. Same anatomy and the same three line weights as the live
// geometry in linga-geometrie.js: hairline kosha tori, a medium seed, bold primary channels.
const THUMB_GOLD = (a) => `rgba(248, 216, 148, ${a})`;
const THUMB_ICE = (a) => `rgba(138, 206, 255, ${a})`;

// One fibre of a Hopf torus stretched to the body: ellipse cross-section (c, a, h) around y0,
// tapered toward crown and root. chi = 1 or -1 picks the fibration or its mirror.
function thumbFiber(ctx, P, c, a, h, y0, tapUp, tapDn, alpha0, chi) {
  const sinEta = a / c, cosEta = Math.sqrt(1 - sinEta * sinEta);
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const psi = (i / 40) * TAU;
    const cp = Math.cos(psi), sp = Math.sin(psi);
    const u = Math.min(1, Math.abs(h * sp) / 0.72);
    const rho = (c + a * cp) * (1 - (sp >= 0 ? tapUp : tapDn) * u * u);
    const al = alpha0 + chi * Math.atan2(sinEta + cp, cosEta * sp);
    const p = P(Math.cos(al) * rho, y0 + h * sp, Math.sin(al) * rho);
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.stroke();
}

function thumbCurve(ctx, P, n, fn) {
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const q = fn(i / n);
    const p = P(q[0], q[1], q[2]);
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.stroke();
}

function thumbRing(ctx, P, r, y, sides = 28, phase = 0, span = TAU) {
  thumbCurve(ctx, P, sides, (f) => {
    const a = phase + f * span;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
}

function thumbDot(ctx, p, r) {
  ctx.beginPath();
  ctx.arc(p[0], p[1], r, 0, TAU);
  ctx.fill();
}

function drawDhyanaEnergyBody(ctx, P, s) {
  const CH = [-0.56, -0.38, -0.18, 0.04, 0.26, 0.44, 0.62];
  const RIM = [0.17, 0.20, 0.26, 0.30, 0.25, 0.27, 0.22];
  const EA = 0.48, EB = 0.48 / 2.618, ECY = 0.04;

  // Tier 3 · the koshas as nested Hopf tori: this is the silhouette of the energy body
  ctx.lineWidth = 0.45;
  ctx.strokeStyle = THUMB_ICE(0.42);
  for (let j = 0; j < 10; j++) thumbFiber(ctx, P, 0.29, 0.225, 0.70, 0.03, 0.42, 0.36, (j / 10) * TAU, 1);
  ctx.strokeStyle = THUMB_GOLD(0.26);
  for (let j = 0; j < 6; j++) thumbFiber(ctx, P, 0.29, 0.16, 0.64, 0.03, 0.42, 0.36, (j / 6) * TAU + 0.3, -1);

  // Tier 2 · the ellipsoid seed inside it, and the seven chakra horizons
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = THUMB_GOLD(0.82);
  for (let m = 0; m < 6; m++) {
    const th = (m / 6) * TAU;
    thumbCurve(ctx, P, 20, (f) => {
      const lat = -Math.PI / 2 + f * Math.PI;
      const r = EB * Math.cos(lat);
      return [Math.cos(th) * r, ECY + EA * Math.sin(lat), Math.sin(th) * r];
    });
  }
  ctx.lineWidth = 0.7;
  for (let c = 0; c < 7; c++) {
    ctx.strokeStyle = c % 2 === 0 ? THUMB_GOLD(0.78) : THUMB_ICE(0.72);
    thumbRing(ctx, P, RIM[c], CH[c]);
  }
  // Sahasrara opens upward
  ctx.strokeStyle = THUMB_GOLD(0.7);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const p0 = P(Math.cos(a) * 0.05, 0.62, Math.sin(a) * 0.05);
    const p1 = P(Math.cos(a) * 0.21, 0.70, Math.sin(a) * 0.21);
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.stroke();
  }

  // Tier 1 · Anahata shatkona, Ida and Pingala, Sushumna
  const heart = P(0, CH[3], 0);
  ctx.lineWidth = 1.0;
  ctx.strokeStyle = THUMB_GOLD(0.95);
  drawPoly2(ctx, heart[0], heart[1], s * 0.12, 3, -Math.PI / 2);
  ctx.strokeStyle = THUMB_ICE(0.95);
  drawPoly2(ctx, heart[0], heart[1], s * 0.12, 3, Math.PI / 2);

  ctx.lineWidth = 1.15;
  for (let side = 0; side < 2; side++) {
    const sx = side === 0 ? 1 : -1;
    ctx.strokeStyle = side === 0 ? THUMB_GOLD(0.98) : THUMB_ICE(0.98);
    thumbCurve(ctx, P, 60, (f) => {
      const F = Math.min(4.9999, f * 5);
      const n = Math.floor(F), g = F - n;
      const len = CH[n + 1] - CH[n], rad = 0.25 * len, a = g * TAU;
      return [sx * rad * (1 - Math.cos(a)), CH[n] + len * g, rad * Math.sin(a)];
    });
  }
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = '#fff3d6';
  const root = P(0, -0.62, 0), top = P(0, 0.82, 0);
  ctx.beginPath();
  ctx.moveTo(root[0], root[1]);
  ctx.lineTo(top[0], top[1]);
  ctx.stroke();

  // The seven chakras on the axis, and chakras 113 and 114 above the crown
  ctx.fillStyle = '#fff5dc';
  for (let c = 0; c < 7; c++) thumbDot(ctx, P(0, CH[c], 0), 1.25);
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = THUMB_GOLD(0.95);
  thumbRing(ctx, P, 0.055, 0.72, 14);
  ctx.strokeStyle = THUMB_ICE(0.95);
  thumbRing(ctx, P, 0.034, 0.82, 12);
}

function drawBhairaviEnergyBody(ctx, P, s) {
  const CH = [-0.46, -0.25, -0.03, 0.19];
  const BOT = -0.52, TIP = 0.66;
  const deviR = (y) => {
    const u = Math.max(0.001, Math.min(0.999, (y - BOT) / (TIP - BOT)));
    return 0.168 * Math.pow(Math.max(0.0001, Math.sin(Math.pow(u, 0.76) * Math.PI)), 0.70) * (1 - 0.30 * u);
  };

  // Tier 3 · her toroidal body: wide and grounded below, drawn into a flame above
  ctx.lineWidth = 0.45;
  ctx.strokeStyle = THUMB_ICE(0.40);
  for (let j = 0; j < 9; j++) thumbFiber(ctx, P, 0.27, 0.17, 0.58, -0.06, 0.62, 0.18, (j / 9) * TAU, 1);
  ctx.strokeStyle = THUMB_GOLD(0.26);
  for (let j = 0; j < 6; j++) thumbFiber(ctx, P, 0.27, 0.235, 0.64, -0.06, 0.62, 0.18, (j / 6) * TAU + 0.3, -1);

  // Tier 2 · the flame-tipped seed
  ctx.lineWidth = 0.75;
  ctx.strokeStyle = THUMB_GOLD(0.72);
  for (let m = 0; m < 5; m++) {
    const th0 = (m / 5) * TAU + 0.4;
    thumbCurve(ctx, P, 22, (f) => {
      const y = BOT + (TIP - BOT) * f;
      const r = deviR(y), th = th0 + 1.5 * f * f * f * f;
      return [Math.cos(th) * r, y, Math.sin(th) * r];
    });
  }

  // Tier 1 · the trikona flame body: three bold edges and a bold triangle on each full chakra
  const triA = -Math.PI / 2;
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = THUMB_GOLD(0.96);
  for (let e = 0; e < 3; e++) {
    thumbCurve(ctx, P, 24, (f) => {
      const y = BOT + (TIP - BOT) * f;
      const r = 2 * deviR(y), a = triA + (e / 3) * TAU + 1.2 * Math.pow(f, 6);
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    });
  }
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#ffe0a0';
  for (let c = 0; c < 3; c++) thumbRing(ctx, P, 2 * deviR(CH[c]), CH[c], 3, triA);

  // The half heart: one downward Shakti triangle and only the front half of its ring
  const half = P(0, CH[3], 0);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = THUMB_ICE(0.98);
  drawPoly2(ctx, half[0], half[1], s * 0.12, 3, Math.PI / 2);
  ctx.lineWidth = 0.7;
  thumbRing(ctx, P, 0.20, CH[3], 14, 0, Math.PI);

  // The Shakti axis: bold up to the half heart, a single flame beyond it
  const root = P(0, BOT - 0.04, 0), tip = P(0, TIP, 0);
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(root[0], root[1]);
  ctx.lineTo(half[0], half[1]);
  ctx.stroke();
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(half[0], half[1]);
  ctx.lineTo(tip[0], tip[1]);
  ctx.stroke();

  // Trinetrini: the vertical third eye and the two eyes below it, on the front face
  const eye = P(0, 0.415, deviR(0.415) + 0.012);
  const eh = s * 0.072, ew = s * 0.03;
  ctx.lineWidth = 1.0;
  ctx.strokeStyle = THUMB_GOLD(1);
  ctx.beginPath();
  ctx.moveTo(eye[0], eye[1] - eh);
  ctx.quadraticCurveTo(eye[0] + ew * 2, eye[1], eye[0], eye[1] + eh);
  ctx.quadraticCurveTo(eye[0] - ew * 2, eye[1], eye[0], eye[1] - eh);
  ctx.stroke();
  ctx.fillStyle = '#fff5dc';
  thumbDot(ctx, eye, 0.9);
  const nE = deviR(0.285) + 0.012;
  thumbDot(ctx, P(-0.078, 0.285, nE), 1.0);
  thumbDot(ctx, P(0.078, 0.285, nE), 1.0);
  for (let c = 0; c < 3; c++) thumbDot(ctx, P(0, CH[c], 0), 1.25);
}

function drawLinga3D(ctx, cx, cy, sc, variant) {
  const isDevi = variant === 'linga-bhairavi';
  const s = sc * 1.12;
  // Centre each body in the frame: the seven-chakra body reaches higher above its heart than below it.
  const yOff = isDevi ? 0.02 : -0.075;
  const P = (x, y, z) => proj3(x, y + yOff, z, cx, cy, s, 0.35, 0.30);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (isDevi) drawBhairaviEnergyBody(ctx, P, s);
  else drawDhyanaEnergyBody(ctx, P, s);
}

function drawTemple3D(ctx, cx, cy, sc, geoId) {
  const tiers = geoId === 'hoysala' ? 6 : geoId === 'angkor' ? 5 : 7;
  const sides = geoId === 'hoysala' ? 16 : geoId === 'mahameru' ? 8 : 4;
  ctx.lineWidth = 0.9;
  for (let i = 0; i < tiers; i++) {
    const f = i / Math.max(1, tiers - 1);
    const y = -0.64 + f * 1.32;
    const r = (1.0 - f * 0.78) * (geoId === 'chandbaori' ? (0.35 + f * 0.65) : 0.96);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(245, 214, 143, 0.85)' : 'rgba(138, 206, 255, 0.52)';
    drawRing3(ctx, r, y, sides, cx, cy, sc, 0.62, 0.48);
  }
  // Corner ribs ascending to Kalasha peak
  ctx.strokeStyle = 'rgba(245, 214, 143, 0.65)';
  const ribs = Math.min(sides, 8);
  for (let k = 0; k < ribs; k++) {
    const a = (k / ribs) * TAU;
    line3(ctx, [Math.cos(a) * 0.96, -0.64, Math.sin(a) * 0.96], [0, 0.74, 0], cx, cy, sc, 0.62, 0.48);
  }
  if (geoId === 'angkor') {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.PI / 4;
      line3(ctx, [Math.cos(a) * 0.62, -0.64, Math.sin(a) * 0.62], [Math.cos(a) * 0.54, 0.32, Math.sin(a) * 0.54], cx, cy, sc, 0.62, 0.48);
    }
  }
}

function drawSefirot3D(ctx, cx, cy, r) {
  const nodes = [
    [0, -0.82], [-0.46, -0.54], [0.46, -0.54],
    [-0.46, -0.10], [0.46, -0.10], [0, 0.04],
    [-0.46, 0.36], [0.46, 0.36], [0, 0.54], [0, 0.84],
  ];
  const edges = [
    [0,1],[0,2],[1,2],[1,3],[2,4],[1,5],[2,5],[3,4],[3,5],[4,5],
    [3,6],[4,7],[5,6],[5,7],[5,8],[6,7],[6,8],[7,8],[8,9],[6,9],[7,9],
  ];
  ctx.strokeStyle = 'rgba(142, 212, 255, 0.55)';
  ctx.lineWidth = 0.85;
  for (const [a, b] of edges) {
    ctx.beginPath();
    ctx.moveTo(cx + nodes[a][0] * r, cy + nodes[a][1] * r);
    ctx.lineTo(cx + nodes[b][0] * r, cy + nodes[b][1] * r);
    ctx.stroke();
  }
  ctx.fillStyle = '#f5d68f';
  for (const [nx, ny] of nodes) {
    ctx.beginPath();
    ctx.arc(cx + nx * r, cy + ny * r, 2.7, 0, TAU);
    ctx.fill();
  }
}

function drawHyperCube3D(ctx, cx, cy, sc, nested = true) {
  const drawBox = (s, col, lw) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    const pts = [];
    for (let x = -1; x <= 1; x += 2)
      for (let y = -1; y <= 1; y += 2)
        for (let z = -1; z <= 1; z += 2) pts.push([x * s, y * s, z * s]);
    for (let i = 0; i < 8; i++) {
      for (let j = i + 1; j < 8; j++) {
        const diff = (pts[i][0] !== pts[j][0]) + (pts[i][1] !== pts[j][1]) + (pts[i][2] !== pts[j][2]);
        if (diff === 1) line3(ctx, pts[i], pts[j], cx, cy, sc, 0.58, 0.44);
      }
    }
    return pts;
  };
  const outer = drawBox(0.68, 'rgba(245, 214, 143, 0.88)', 1.0);
  if (nested) {
    const inner = drawBox(0.36, 'rgba(138, 212, 255, 0.72)', 0.85);
    ctx.strokeStyle = 'rgba(245, 214, 143, 0.38)';
    ctx.lineWidth = 0.7;
    for (let i = 0; i < 8; i++) line3(ctx, outer[i], inner[i], cx, cy, sc, 0.58, 0.44);
  }
}

function drawHopfOrInfinite(ctx, cx, cy, sc, sym = 10) {
  const rings = Math.max(6, Math.min(14, sym));
  for (let i = 0; i < rings; i++) {
    const a = (i / rings) * TAU;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(245, 214, 143, 0.78)' : 'rgba(138, 212, 255, 0.55)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (let j = 0; j <= 36; j++) {
      const t = (j / 36) * TAU;
      const R = 0.58, r = 0.32;
      const x = (R + r * Math.cos(t)) * Math.cos(a + t * 0.5);
      const z = (R + r * Math.cos(t)) * Math.sin(a + t * 0.5);
      const y = r * Math.sin(t) * 1.15;
      const p = proj3(x, y, z, cx, cy, sc, 0.42, 0.52);
      if (j === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    }
    ctx.stroke();
  }
}

function drawFlower4D(ctx, cx, cy, r, sym = 12) {
  const petals = Math.max(5, Math.min(16, sym));
  for (let layer = 0; layer < 3; layer++) {
    const sc = 0.94 - layer * 0.24;
    ctx.strokeStyle = layer === 0 ? 'rgba(245, 214, 143, 0.85)' : layer === 1 ? 'rgba(148, 216, 255, 0.68)' : 'rgba(255, 240, 200, 0.6)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const t = (i / 140) * TAU;
      const rad = r * sc * (0.42 + 0.58 * Math.pow(Math.abs(Math.cos(t * petals * 0.5 + layer * 0.4)), 0.72));
      const x = cx + Math.cos(t) * rad;
      const y = cy + Math.sin(t) * rad * 0.84;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawTunnel(ctx, cx, cy, r, sides = 6) {
  for (let i = 0; i < 8; i++) {
    const f = i / 7;
    const rad = r * (0.14 + f * 0.92);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(245, 214, 143, 0.84)' : 'rgba(138, 214, 255, 0.58)';
    ctx.lineWidth = 0.6 + f * 0.65;
    drawPoly2(ctx, cx, cy, rad, sides, -Math.PI / 2 + i * 0.14);
  }
}

function drawSacredMandala(ctx, cx, cy, r, sym = 8, seed = 1) {
  const n = Math.max(4, Math.min(16, sym));
  ctx.strokeStyle = 'rgba(138, 212, 255, 0.45)';
  ctx.lineWidth = 0.85;
  drawPoly2(ctx, cx, cy, r * 0.92, n * 2);
  ctx.strokeStyle = 'rgba(245, 214, 143, 0.86)';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  const k = Math.max(2, (seed % 5) + 2);
  for (let i = 0; i <= 160; i++) {
    const t = (i / 160) * TAU;
    const rad = r * (0.56 + 0.34 * Math.cos(t * n) + 0.12 * Math.sin(t * (n + k)));
    const x = cx + Math.cos(t) * rad;
    const y = cy + Math.sin(t) * rad * 0.90;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  drawPoly2(ctx, cx, cy, r * 0.48, n, Math.PI / n);
}

function renderFormCanvas(canvas, v) {
  const w = canvas.width || 160;
  const h = canvas.height || 92;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep obsidian architectural backdrop + subtle Bindu radial glow
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 2, w * 0.5, h * 0.5, w * 0.62);
  bg.addColorStop(0, '#141724');
  bg.addColorStop(1, '#06070c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.52;
  const r = Math.min(w, h) * 0.42;
  const sc = Math.min(w, h) * 0.44;
  const id = v.id || '';
  const kind = v.kind || '';
  const sym = v.symOrder || 8;

  ctx.save();
  if (id === 'sriyantra') {
    drawSriYantra(ctx, cx, cy, r);
  } else if (id === 'dhyanalinga' || id === 'linga-bhairavi') {
    drawLinga3D(ctx, cx, cy + 4, sc, id);
  } else if (id === 'dhyana-bhairavi-sangam') {
    drawLinga3D(ctx, cx - 22, cy + 4, sc * 0.78, 'dhyanalinga');
    drawLinga3D(ctx, cx + 22, cy + 4, sc * 0.78, 'linga-bhairavi');
  } else if (id === 'hologram') {
    ctx.strokeStyle = 'rgba(138, 212, 255, 0.30)';
    ctx.lineWidth = 0.8;
    drawPoly2(ctx, cx, cy, r * 1.02, 24);
    drawPoly2(ctx, cx, cy, r * 0.78, 9);
    drawSefirot3D(ctx, cx, cy, r * 0.82);
  } else if (id === 'sefirot') {
    drawSefirot3D(ctx, cx, cy, r * 1.05);
  } else if (kind === 'tempel') {
    drawTemple3D(ctx, cx, cy + 4, sc, v.geoId);
  } else if (id === 'itjing' || kind === 'ijzerwerk' || id.startsWith('dichroic-')) {
    drawHyperCube3D(ctx, cx, cy, sc, id !== 'ijzer-cel');
  } else if (kind === 'dimensie' || id === 'hypertorus' || id === 'indrasnet') {
    drawHopfOrInfinite(ctx, cx, cy, sc, sym);
  } else if (kind === 'bloem') {
    drawFlower4D(ctx, cx, cy, r, sym);
  } else if (id.startsWith('hex-') || id === 'stained-tunnel' || id === 'kaleido-wormhole') {
    const sides = id === 'kaleido-wormhole' ? 12 : id === 'stained-tunnel' ? 7 : id.includes('tri') ? 3 : id.includes('quad') || id.includes('diamond') ? 4 : 6;
    drawTunnel(ctx, cx, cy, r, sides);
  } else if (id.startsWith('color-braid')) {
    ctx.strokeStyle = 'rgba(255, 248, 232, 0.88)';
    ctx.lineWidth = 1.25;
    drawPoly2(ctx, cx, cy, r * 0.76, 48);
    drawHopfOrInfinite(ctx, cx, cy, sc * 0.84, 7);
  } else if (kind === 'tibet') {
    ctx.strokeStyle = 'rgba(138, 212, 255, 0.42)';
    ctx.lineWidth = 0.85;
    ctx.strokeRect(cx - r * 0.90, cy - r * 0.90, r * 1.80, r * 1.80);
    drawSacredMandala(ctx, cx, cy, r * 0.84, sym, (v.yantraA || 3) + 2);
  } else {
    drawSacredMandala(ctx, cx, cy, r, sym, v.yantraA || 3);
  }

  // Subtle central Bindu point
  ctx.fillStyle = '#fff5dc';
  ctx.beginPath();
  ctx.arc(cx, cy, 1.8, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function paintItem(canvas, v) {
  if (!canvas || canvas.dataset.painted === v.id) return;
  const key = v.id;
  if (thumbCache.has(key)) {
    const src = thumbCache.get(key);
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    canvas.dataset.painted = key;
    return;
  }
  const off = document.createElement('canvas');
  off.width = 160;
  off.height = 92;
  renderFormCanvas(off, v);
  thumbCache.set(key, off);
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
  canvas.dataset.painted = key;
}

function flushQueue() {
  queueScheduled = false;
  const start = performance.now();
  while (paintQueue.length && performance.now() - start < 5.0) {
    const job = paintQueue.shift();
    if (job && job.canvas.isConnected) paintItem(job.canvas, job.v);
  }
  if (paintQueue.length) {
    queueScheduled = true;
    requestAnimationFrame(flushQueue);
  }
}

export function clearFormThumbObserver() {
  if (observer) observer.disconnect();
  paintQueue.length = 0;
}

export function observeFormThumb(canvas, versie) {
  if (!canvas || !versie) return;
  if (thumbCache.has(versie.id)) {
    paintItem(canvas, versie);
    return;
  }
  if (typeof IntersectionObserver === 'undefined') {
    paintQueue.push({ canvas, v: versie });
    if (!queueScheduled) { queueScheduled = true; requestAnimationFrame(flushQueue); }
    return;
  }
  if (!observer) {
    observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const c = e.target;
        const v = c.__formVersie;
        observer.unobserve(c);
        if (v) {
          paintQueue.push({ canvas: c, v });
          if (!queueScheduled) { queueScheduled = true; requestAnimationFrame(flushQueue); }
        }
      }
    }, { rootMargin: '140px' });
  }
  canvas.__formVersie = versie;
  observer.observe(canvas);
}
