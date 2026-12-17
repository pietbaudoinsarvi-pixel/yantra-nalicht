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
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (variant === 'linga-bhairavi') {
    const s = sc * 1.12;
    drawBhairaviEnergyBody(ctx, (x, y, z) => proj3(x, y + .02, z, cx, cy, s, .35, .30), s);
    return;
  }

  // Frontal miniature. Reserve the negative space between elbows and waist,
  // even when the entire figure is only 70 pixels tall in the paired card.
  ctx.save();
  const s = sc * 1.13;
  ctx.translate(cx, cy - 4);
  ctx.scale(s, -s);
  const stroke = (color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width / s;
    ctx.stroke();
  };
  const gold = THUMB_GOLD, blue = THUMB_ICE;
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.scale(sign, 1);
    const ink = sign > 0 ? gold : blue;
    for (let j = 0; j < 5; j++) {
      const r = .47 + .106*j;
      ctx.beginPath();
      ctx.moveTo(0,.76);
      ctx.bezierCurveTo(.47,1.18,r,.49,r,0);
      ctx.bezierCurveTo(r,-.59,.41,-1.09,0,-.68);
      stroke(j%2 ? gold(.32) : blue(.43), .62);
    }
    ctx.beginPath();
    ctx.moveTo(0,.736);
    ctx.bezierCurveTo(.214,.75,.19,.433,.11,.395);
    ctx.bezierCurveTo(.066,.211,.395,.292,.44,.126);
    ctx.bezierCurveTo(.495,-.191,.534,-.244,.356,-.32);
    ctx.bezierCurveTo(.285,-.354,.151,-.363,0,-.361);
    ctx.bezierCurveTo(.19,-.31,.353,-.259,.37,-.168);
    ctx.lineTo(.324,.06);
    ctx.bezierCurveTo(.212,-.142,.214,-.262,.316,-.37);
    ctx.bezierCurveTo(.704,-.322,.795,-.616,.548,-.674);
    ctx.quadraticCurveTo(.339,-.742,0,-.718);
    ctx.fillStyle = ink(.105);
    ctx.fill();
    stroke(ink(.96),1.2);
    ctx.beginPath();
    ctx.moveTo(.653,-.497);
    ctx.bezierCurveTo(.54,-.605,-.032,-.694,-.328,-.414);
    ctx.bezierCurveTo(-.136,-.41,.2,-.661,.56,-.671);
    ctx.moveTo(.115,.391);
    ctx.quadraticCurveTo(.075,.337,0,.341);
    ctx.moveTo(.095,.28);
    ctx.quadraticCurveTo(.246,.161,.324,.06);
    stroke(ink(.82),.84);
    ctx.beginPath();
    ctx.moveTo(0,-.45);
    ctx.bezierCurveTo(.53,-.115,.137,-.08,0,.05);
    ctx.bezierCurveTo(.455,.17,.265,.359,0,.52);
    stroke(blue(.59),.68);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(0,-.042,.125,.327,0,0,TAU);
  ctx.moveTo(0,-.68);
  ctx.lineTo(0,.76);
  stroke(gold(.58),.67);

  const levels = [-.68,-.45,-.21,.05,.29,.52,.76];
  const petals = [4,6,10,12,16,2,9];
  const radii = [.136,.157,.171,.218,.153,.279,.319];
  for (let j = 0; j < levels.length; j++) {
    const y = levels[j], r = radii[j], n = petals[j];
    const ink = j%2 || j === 4 ? blue : gold;
    const glow = ctx.createRadialGradient(0,y,0,0,y,.145);
    glow.addColorStop(0,ink(.75));
    glow.addColorStop(1,ink(0));
    ctx.fillStyle = glow;
    ctx.fillRect(-.15,y-.15,.30,.30);
    ctx.beginPath();
    if (j === 6) {
      for (let k = -4; k <= 4; k++) {
        const x = r*k/4, tip = y+.113-.21*Math.abs(x);
        ctx.moveTo(-.04,y-.074);
        ctx.quadraticCurveTo(x*.83,y-.052,x,tip);
        ctx.quadraticCurveTo(.57*x,y,.04,y-.074);
      }
    } else {
      for (let k = 0; k <= n*8; k++) {
        const a = TAU*k/(n*8), f = .68+.32*Math.cos(n*a);
        const x = r*f*Math.cos(a), v = y+(j === 5 ? .138 : .096)*f*Math.sin(a);
        if (k) ctx.lineTo(x,v); else ctx.moveTo(x,v);
      }
    }
    stroke(ink(.98),.88);
    if (j === 3 || j === 2) {
      ctx.strokeStyle = gold(1);
      drawPoly2(ctx,0,y,.091,3);
      if (j === 3) drawPoly2(ctx,0,y,.091,3,Math.PI/2);
    }
    ctx.fillStyle = '#fff3ce';
    thumbDot(ctx,[0,y],1.2/s);
  }
  for (const y of [.90,.97]) {
    ctx.beginPath();
    ctx.ellipse(0,y,y === .90 ? .077 : .041,.014,0,0,TAU);
    stroke(gold(.92),.78);
  }
  ctx.restore();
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

function drawMaster3D(ctx, cx, cy, sc, geoId) {
  const { sin, cos, PI, abs } = Math;
  const gold = THUMB_GOLD(0.94), ice = THUMB_ICE(0.78), faint = THUMB_ICE(0.38);
  const polar = (a, r, y) => [r * cos(a), y, r * sin(a)];
  let yaw = 0.36, pitch = 0.32;
  const P = (x, y, z) => proj3(x, y, z, cx, cy, sc, yaw, pitch);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  function curve(color, n, fn, width = 0.85) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    thumbCurve(ctx, P, n, fn);
  }
  function edge(a, b, color = ice, width = 0.8) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    line3(ctx, a, b, cx, cy, sc, yaw, pitch);
  }
  function node(q, size = 1.4, color = gold) {
    const p = P(...q);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.18;
    thumbDot(ctx, p, size * 2.2);
    ctx.globalAlpha = 1;
    thumbDot(ctx, p, size);
  }
  function orb(q, radius, warm) {
    const p = P(...q), r = radius * sc / (1 - p[2] * 0.62 / 2.8);
    const g = ctx.createRadialGradient(p[0] - r * 0.35, p[1] - r * 0.42, 0, p[0], p[1], r);
    g.addColorStop(0, '#fff5dc');
    g.addColorStop(0.38, warm ? '#e0b56c' : '#71b6ef');
    g.addColorStop(0.88, '#10192e');
    g.addColorStop(1, warm ? gold : ice);
    ctx.fillStyle = g;
    thumbDot(ctx, p, r);
  }
  function box(x, y, z, r, color, height = 2 * r) {
    const corner = (i, h) => [x + (i & 2 ? r : -r), y + h, z + ((i + 1) & 2 ? r : -r)];
    for (let i = 0; i < 4; i++) {
      edge(corner(i, 0), corner(i + 1, 0), faint);
      edge(corner(i, 0), corner(i, height), color);
      edge(corner(i, height), corner(i + 1, height), color);
    }
  }

  switch (geoId) {
    case 'anadol': {
      pitch = 0.44;
      for (let k = 0; k < 3; k++) {
        const stream = (t, d) => {
          const a = k * TAU / 3 + t * 4.2 + d;
          return polar(a, 0.32 + t * t * 1.05, 0.35 * sin(2 * a) + d + 0.1);
        };
        for (let j = -3; j <= 3; j++)
          curve(j === 3 ? gold : ice, 54, t => stream(t, j * 0.043));
        for (const t of [0.48, 0.81, 1]) node(stream(t, 0.13));
      }
      node([0, 0, 0], 5);
      orb([0, 0, 0], 0.16, true);
      break;
    }
    case 'horsthuis': {
      yaw = 0.21;
      pitch = 0.12;
      for (let i = 5; i >= 0; i--) {
        const s = 0.79 ** i, z = 0.36 - i * 0.34;
        for (const side of [-1, 1]) {
          const x = side * s * 0.68;
          for (const offset of [0, 0.09]) {
            curve(offset ? ice : gold, 20, t => [
              x * (1 + offset) * (1 - t * t), s * (0.08 + (0.82 + offset) * t), z
            ], i ? 0.85 : 1.3);
          }
          box(x, -0.78 * s, z, s * 0.073, ice, 0.86 * s);
          for (const h of [-0.8, -0.45, -0.06])
            box(x, h * s, z, 0.13 * s, i ? faint : gold, 0.13 * s);
        }
      }
      break;
    }
    case 'entangled': {
      pitch = 0.18;
      const bell = (a, t) => polar(a, (0.76 + 0.055 * cos(12 * a)) * sin(t * 1.6),
        0.13 + 0.7 * cos(t * 1.6) + 0.07 * t * sin(12 * a));
      for (let i = 0; i < 24; i++) {
        const a = TAU * i / 24;
        curve(i % 2 ? faint : ice, 20, t => bell(a, t));
        if (i % 2) continue;
        const tail = t => {
          const [x, y, z] = bell(a, 1);
          return [x * (1 - 0.55 * t) + 0.11 * sin(10 * t + a) * t,
            y - t * (0.86 + 0.17 * cos(3 * a)), z * (1 - t)];
        };
        curve(i % 6 ? ice : gold, 28, tail);
        node(tail(0.66 + 0.3 * sin(a)), 1.25);
      }
      for (const t of [0.6, 0.88, 1]) curve(t === 1 ? gold : ice, 96, u => bell(u * TAU, t));
      break;
    }
    case 'lomas': {
      pitch = 0.52;
      const shell = (a, t) => {
        const fold = sin(7 * a + 3 * t) + 0.55 * sin(17 * a - 2 * t);
        return polar(a, 0.19 + t * (0.87 + 0.14 * fold),
          -0.73 + 1.13 * t + t * t * (0.21 * fold + 0.09 * sin(29 * a)));
      };
      for (let i = 0; i < 42; i++) curve(faint, 14, t => shell(i * TAU / 42, t));
      for (let i = 1; i <= 12; i++)
        curve(i % 3 ? ice : gold, 144, t => shell(t * TAU, i / 12), i === 12 ? 1.5 : 0.75);
      break;
    }
    case 'buyukberber': {
      yaw = 0;
      pitch = 0.21;
      for (const s of [0.72, 1]) {
        const vertex = (i, high) => polar(TAU * (i + (high ? 0.5 : 0)) / 5,
          1.14 * s, -0.45 + (high ? 0.87 * s : 0));
        for (let i = 0; i < 5; i++) {
          const top = vertex(i, true), base = vertex(i, false);
          edge(top, [0, 1.39 * s - 0.45, 0], ice);
          edge(top, vertex(i + 1, true), ice);
          edge(top, base, ice);
          edge(top, vertex(i + 1, false), ice);
          edge(base, vertex(i + 1, false), faint);
          node(top, 1.2);
        }
      }
      for (const r of [0.25, 0.35, 0.45])
        curve(gold, 48, t => [r * cos(TAU * t), 0.02 + r * sin(TAU * t), 0.86], 1.1);
      break;
    }
    case 'ikeda': {
      for (let k = -1; k <= 1; k++) {
        for (let i = 0; i < 16; i++) {
          const x = k * 0.81 + (i - 8) * 0.037, z = -0.32 * k;
          const h = 0.84 - 0.2 * abs(k);
          edge([x, -h, z], [x, h, z], i % 3 ? faint : gold, i % 5 ? 0.75 : 2);
          if ([2, 3, 5, 7, 11, 13].includes(i)) edge([x, h + 0.04, z], [x, h + 0.12, z], ice);
        }
      }
      box(-0.49, -0.42, 0.65, 0.24, ice);
      box(0.64, 0.02, 0.54, 0.29, ice);
      break;
    }
    case 'kurokawa': {
      yaw = 0.12;
      for (let k = -3; k <= 3; k++) {
        for (const side of [-1, 1]) {
          const layer = (t, z) => [side * (0.1 + t * 1.26),
            k * 0.17 + side * (0.1 + 0.33 * cos(t * 22 + k * 0.5 + z) * Math.exp(-4 * t)), z];
          for (const z of [-0.44, 0, 0.44])
            curve(z < 0 ? faint : ice, 48, t => layer(t, z));
          edge(layer(1, -0.44), layer(1, 0.44), ice);
        }
      }
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.084, h = 0.99 - abs(i) * 0.12;
        edge([x, -h, 0], [x, h, 0], gold, i ? 0.85 : 2);
      }
      break;
    }
    case 'quayola': {
      pitch = 0.18;
      for (let k = -3; k <= 3; k++) {
        const a = k * 0.41, length = 1.65 - abs(k) * 0.12;
        const tip = [length * sin(a), length * cos(a) - 0.72, 0.38 * sin(5 * k)];
        const base = [0, -0.78, 0];
        const facet = i => {
          const d = 0.23 * cos(i * TAU / 5);
          return [tip[0] * 0.63 + d * cos(a), tip[1] * 0.63 - 0.26 - d * sin(a),
            tip[2] * 0.63 + 0.22 * sin(i * TAU / 5)];
        };
        for (let i = 0; i < 5; i++) {
          const q = facet(i);
          edge(base, q, faint);
          edge(q, facet(i + 1), ice);
          edge(q, tip, i % 2 ? ice : gold);
          if (i === 1) node(q);
        }
        node(tip, 1.8);
      }
      break;
    }
    case 'akten': {
      yaw = 0.16;
      pitch = 0.23;
      const wave = t => [2.4 * t - 1.2 + 0.35 * sin(4 * PI * t),
        -0.21 + 0.46 * sin(TAU * t), 0.6 * cos(4 * PI * t)];
      edge([-1.2, 0.73, 0], [1.2, 0.73, 0], ice);
      for (let i = 0; i < 14; i++) {
        const t = i / 13, x = 2.4 * t - 1.2, bob = wave(t);
        const swing = Math.hypot(bob[0] - x, bob[2]);
        const length = Math.hypot(swing, bob[1] - 0.73);
        const angle = Math.atan2(swing, 0.73 - bob[1]);
        curve(faint, 24, u => {
          const a = (2 * u - 1) * angle, d = length * sin(a) / swing;
          return [x + d * (bob[0] - x), 0.73 - length * cos(a), d * bob[2]];
        });
        edge([x, 0.73, 0], bob, ice);
        node(bob, 2);
      }
      curve(gold, 96, wave, 1.5);
      break;
    }
    case 'zhestkov': {
      pitch = 0.46;
      const balls = [];
      for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) {
        const h = cos(0.9 * i + 0.68 * j);
        const q = [i * 0.3, h * 0.43, j * 0.35];
        balls.push({ q, h, depth: P(...q)[2] });
      }
      balls.sort((a, b) => a.depth - b.depth);
      for (const { q, h } of balls) orb(q, 0.13 + 0.056 * h, h > 0.6);
      break;
    }
    case 'simonaa': {
      pitch = 0.66;
      const tube = (a, b) => polar(a, 0.88 + 0.27 * cos(b), 0.27 * sin(b));
      for (let i = 0; i < 4; i++) curve(faint, 64, t => tube(TAU * t, i * PI / 2));
      for (let i = 0; i < 15; i++) {
        const a = i * TAU / 15;
        const stem = t => tube(a + 0.4 * t + 0.07 * sin(10 * t + i), TAU * t);
        curve(ice, 28, stem);
        for (const t of [0.18, 0.49, 0.78]) {
          const end = tube(a + 0.4 * t + 0.26, TAU * t + 0.7);
          edge(stem(t), end, gold);
          edge(end, stem(t + 0.22), ice);
          node(end, 0.95 + 0.6 * sin(i + t));
        }
      }
      break;
    }
    case 'nervous': {
      pitch = 0.27;
      const dome = (a, t) => polar(a, 1.17 * sin(1.45 * t), 0.82 - 1.39 * (1 - cos(1.45 * t)));
      function rib(a, t, spread, length, depth) {
        const branch = u => dome(a + spread * u, t + length * u);
        curve(depth === 2 ? gold : ice, 12, branch, 0.6 + depth * 0.3);
        if (!depth) return;
        for (const u of [0.4, 0.68]) for (const side of [-1, 1])
          rib(a + spread * u, t + length * u, side * depth * 0.16, length * (1 - u), depth - 1);
      }
      for (let i = 0; i < 9; i++) rib(i * TAU / 9, 0, 0, 1, 2);
      curve(gold, 144, t => dome(TAU * t, 0.98 + 0.035 * cos(36 * TAU * t)));
      node(dome(0, 0), 2);
      break;
    }
    case 'barri': {
      yaw = 0.24;
      pitch = 0.1;
      const corner = (i, t) => [(i & 2 ? 1 : -1) * (0.12 + t),
        ((i + 1) & 2 ? 1 : -1) * (0.08 + 0.62 * t), -1.6 + 2.05 * t];
      for (let i = 0; i < 4; i++) {
        edge(corner(i, 0), corner(i, 1), faint);
        for (let j = 0; j <= 8; j++)
          edge(corner(i, j / 8), corner(i + 1, j / 8), j % 4 ? ice : gold);
      }
      for (let j = 1; j <= 5; j++)
        orb([0.16 * j * cos(3 * j), 0.07 * j * sin(2 * j), -1.4 + j * 0.41], j * 0.045, j % 2);
      break;
    }
    case 'kwok': {
      cx -= sc * 0.21;
      cy -= sc * 0.1;
      function cell(x, y, r, depth) {
        const z = 0.2 * depth;
        if (depth && (depth === 2 || x * y > 0)) {
          for (const dx of [-1, 1]) for (const dy of [-1, 1])
            cell(x + dx * r / 2, y + dy * r / 2, r / 2, depth - 1);
        } else if (x < 0) {
          const q = i => [x + r * cos(i * PI / 2), y, z + r * sin(i * PI / 2)];
          for (let i = 0; i < 4; i++) {
            edge(q(i), q(i + 1), gold);
            for (const d of [-1, 1]) edge(q(i), [x, y + d * r, z], ice);
          }
        } else box(x, y - 0.83 * r, z, 0.83 * r, ice);
      }
      cell(0, 0, 0.82, 2);
      for (const y of [-0.46, 0, 0.46]) {
        const tip = [1.24, y + 0.22, 0.18];
        edge([0.74, y, 0.18], tip, gold, 1.4);
        edge([1.03, y + 0.22, 0.18], tip, gold);
        edge([1.1, y + 0.06, 0.18], tip, gold);
      }
      break;
    }
    case 'xordev': {
      cy -= sc * 0.14;
      pitch = 0.57;
      for (let i = 0; i < 22; i++) {
        curve(i % 5 ? THUMB_ICE(0.5) : gold, 128, t => {
          const a = TAU * t, b = 4 * a + i * TAU / 22 + 0.54 * sin(7 * a);
          return polar(a, 0.89 + 0.31 * cos(b) + 0.09 * cos(3 * b),
            0.35 * sin(b) + 0.24 * sin(3 * a));
        });
      }
      break;
    }
    case 'quilez': {
      sc *= 0.93;
      cy -= sc * 0.07;
      yaw = 0.1;
      pitch = 0.14;
      const knot = a => [0.33 * (sin(a) + 2 * sin(2 * a)),
        0.32 * (cos(a) - 2 * cos(2 * a)) + 0.13, -0.5 * sin(3 * a)];
      // Paint short tube sections back to front to preserve the three crossings.
      const sections = Array.from({ length: 96 }, (_, i) => {
        const a = i * TAU / 96, q = knot(a);
        return { a, q, depth: P(...q)[2] };
      });
      sections.sort((a, b) => a.depth - b.depth);
      for (const { a, q, depth } of sections) {
        const next = knot(a + TAU / 96);
        const width = sc * (0.32 + depth * 0.08);
        edge(q, next, '#080d19', width + 2);
        edge(q, next, '#295577', width);
        edge(q, next, '#649ac1', width * 0.56);
      }
      for (let i = 0; i < 36; i++) {
        const a = TAU * i / 36, q = knot(a);
        const angle = Math.atan2(-sin(a) + 4 * sin(2 * a), cos(a) + 4 * cos(2 * a));
        if (q[2] < -0.35) continue;
        curve(gold, 18, t => {
          const d = 0.16 * cos(PI * t);
          return [q[0] - d * sin(angle), q[1] + d * cos(angle), q[2] + 0.16 * sin(PI * t)];
        });
      }
      break;
    }
    case 'maotik': {
      pitch = 0.42;
      const terrain = (x, z) => {
        const peak = (u, v) => Math.exp(-5 * ((x - u) ** 2 + (z - v) ** 2));
        return [x, 0.97 * peak(-0.49, -0.28) + 0.69 * peak(0.65, 0.14)
          + 0.13 * sin(5 * x + 3 * z) - 0.35, z];
      };
      for (let j = -9; j <= 9; j++) {
        curve(j % 3 ? faint : gold, 38, t => terrain(2.4 * t - 1.2, j * 0.1));
        curve(ice, 30, t => terrain(j * 1.2 / 9, 1.8 * t - 0.9));
      }
      node(terrain(-0.49, -0.28), 2.4);
      node(terrain(0.65, 0.14), 2);
      break;
    }
    case 'griggs': {
      sc *= 0.87;
      yaw = 0.72;
      pitch = 0.39;
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
        const d = Math.hypot(i, j);
        const h = 0.16 + 1.04 * Math.exp(-0.17 * d * d) + 0.23 * (1 + cos(2.9 * d));
        const x = i * 0.18, z = j * 0.18;
        box(x, -0.61, z, 0.069, THUMB_ICE(0.41), h);
        node([x, h - 0.61, z], 1.1);
      }
      break;
    }
    case 'kirklewski': {
      yaw = 0.54;
      pitch = 0.36;
      box(0, -0.58, 0, 0.58, faint);
      for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) {
        const phase = sin(j * 2.4 + k * 0.57);
        const shift = Math.round(phase * 2) * 0.15;
        for (let i = -3; i <= 3; i++) {
          const p = P(i * 0.19 + shift, j * 0.19, k * 0.19);
          const on = abs(i - 2 * phase) < 0.85;
          const size = on ? 2.7 : 1.55;
          ctx.fillStyle = on ? gold : ice;
          ctx.fillRect(p[0] - size / 2, p[1] - size / 2, size, size);
        }
      }
      break;
    }
    case 'elekktronaut': {
      yaw = 0;
      pitch = 0;
      const vortex = (a, t) => {
        const r = 1.13 * 0.84 ** t, b = 0.46 * t - 0.26;
        const x = r * cos(a), y = 0.63 * r * sin(a);
        return [x * cos(b) - y * sin(b), x * sin(b) + y * cos(b),
          0.72 * r * sin(a) - 0.08 * t];
      };
      for (let i = 0; i < 13; i++) {
        for (const d of [0, 0.18])
          curve(d ? faint : i % 2 ? ice : gold, 52, t => vortex(TAU * t, i + d), d ? 0.7 : 1.25);
      }
      for (let i = 0; i < 6; i++) curve(ice, 64, t => vortex(i * TAU / 6, 12 * t));
      break;
    }
    case 'jaenam': {
      yaw = 0.42;
      pitch = 0.28;
      // Thick helical glass ribbons wrapping a sphere, with one elastic flaring outer ribbon
      for (let r = 0; r < 5; r++) {
        const yOff = (r - 2) * 0.28;
        const flare = r === 3 ? 0.24 : (r === 2 ? 0.08 : 0.0);
        for (const edgeOff of [-0.075, 0.0, 0.075]) {
          curve(edgeOff === 0 ? faint : (r === 3 ? gold : ice), 56, t => {
            const a = t * TAU * 1.15 + r * 0.65;
            const lat = Math.max(-1.25, Math.min(1.25, yOff + edgeOff + 0.18 * sin(a * 0.5)));
            const rad = 0.84 * cos(lat) + flare * Math.pow(0.5 + 0.5 * sin(a - 0.8), 2.0);
            return [rad * cos(a), 0.84 * sin(lat), rad * sin(a)];
          }, edgeOff === 0 ? 0.65 : 1.15);
        }
      }
      // Crisp glowing internal X, Triangle, Circle glyphs floating inside the glass orb
      const glyphs = [
        [-0.28, 0.22, 0.14, 0], [0.24, 0.20, 0.18, 1], [0.02, -0.02, 0.28, 2],
        [-0.24, -0.22, 0.16, 1], [0.28, -0.20, 0.12, 0], [0.0, 0.34, -0.08, 2],
      ];
      for (const [gx, gy, gz, kindG] of glyphs) {
        const s = 0.11;
        if (kindG === 0) {
          edge([gx - s, gy - s, gz], [gx + s, gy + s, gz], gold, 1.2);
          edge([gx - s, gy + s, gz], [gx + s, gy - s, gz], gold, 1.2);
        } else if (kindG === 1) {
          edge([gx, gy + s, gz], [gx - s, gy - s * 0.85, gz], gold, 1.15);
          edge([gx - s, gy - s * 0.85, gz], [gx + s, gy - s * 0.85, gz], gold, 1.15);
          edge([gx + s, gy - s * 0.85, gz], [gx, gy + s, gz], gold, 1.15);
        } else {
          curve(gold, 16, t => [gx + cos(t * TAU) * s, gy + sin(t * TAU) * s, gz], 1.15);
        }
      }
      break;
    }
    case 'degribeauval': {
      yaw = 0.28; pitch = 0.48;
      // Magnetohydrodynamic torus + symmetric dipole loops + central spiral core
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        curve(i % 2 ? ice : gold, 44, t => {
          const u = t * TAU;
          const R = 0.62 + 0.24 * cos(u);
          return [R * cos(a + u * 0.25), 0.24 * sin(u), R * sin(a + u * 0.25)];
        }, 0.9);
      }
      for (const side of [-1, 1]) {
        for (let k = 1; k <= 3; k++) {
          curve(k === 2 ? gold : ice, 32, t => {
            const a = (t - 0.5) * PI * 1.6;
            const r = 0.42 + k * 0.22;
            return [side * (0.36 + cos(a) * r), sin(a) * r * 0.72, sin(a * 2) * 0.14];
          }, 0.85);
        }
        node([side * 0.58, 0, 0], 2.2, gold);
      }
      curve(gold, 40, t => [cos(t * TAU * 2) * t * 0.26, 0.04 * sin(t * TAU), sin(t * TAU * 2) * t * 0.26], 1.1);
      break;
    }
    case 'esipunk': {
      yaw = 0.2; pitch = 0.2;
      // Sphere tiled in concentric eye-cell rings
      curve(ice, 48, t => [cos(t * TAU) * 0.84, sin(t * TAU) * 0.84, 0], 1.15);
      for (let row = -2; row <= 2; row++) {
        const y = row * 0.30;
        const maxR = Math.sqrt(Math.max(0.05, 0.72 * 0.72 - y * y));
        const cols = Math.max(2, Math.round(maxR * 5.2));
        for (let c = 0; c < cols; c++) {
          const x = ((c + 0.5) / cols - 0.5) * 2 * maxR * 0.92;
          const z = Math.sqrt(Math.max(0.01, 0.74 * 0.74 - x * x - y * y));
          for (const rad of [0.11, 0.055]) {
            curve(rad > 0.08 ? ice : gold, 18, t => [x + cos(t * TAU) * rad * 1.25, y + sin(t * TAU) * rad * 0.85, z], rad > 0.08 ? 0.8 : 1.0);
          }
        }
      }
      break;
    }
    case 'aganvogh': {
      yaw = 0.24; pitch = 0.18;
      // Logarithmic sweeping arc + nested discs + vertical plumb-lines
      for (let k = 0; k < 5; k++) {
        curve(k % 2 ? ice : gold, 44, t => {
          const a = -0.7 + t * 2.5;
          const r = 0.18 + t * (0.68 + k * 0.08);
          return [cos(a) * r - 0.18, sin(a) * r - 0.08, (k - 2) * 0.07];
        }, k === 0 ? 1.2 : 0.75);
      }
      const discs = [[0.32, -0.42, 0.22], [0.14, -0.20, 0.13], [-0.18, 0.22, 0.14], [-0.42, 0.44, 0.09], [0.02, 0.0, 0.08]];
      for (const [dx, dy, dr] of discs) {
        curve(gold, 24, t => [dx + cos(t * TAU) * dr, dy + sin(t * TAU) * dr, 0.08], 1.15);
      }
      for (let i = -3; i <= 3; i++) {
        edge([i * 0.11, -0.68, -0.05], [i * 0.11, 0.68, -0.05], faint, 0.55);
      }
      break;
    }
    case 'drugondragon': {
      yaw = 0.22; pitch = 0.10;
      // Rising monolith spires + catenary cables + starburst antennas
      const towers = [[-0.64, 0.44, 0.09], [-0.30, 0.34, 0.08], [0.02, 0.52, 0.10], [0.38, 0.68, 0.11], [0.72, 0.86, 0.13]];
      for (let idx = 0; idx < towers.length; idx++) {
        const [tx, th, tw] = towers[idx];
        box(tx, -0.78, (idx - 2) * 0.06, tw, idx >= 3 ? gold : ice, th * 1.15);
        const topY = -0.78 + th * 1.15;
        edge([tx, topY, 0], [tx, topY + 0.36, 0], gold, 0.9);
        for (let r = 0; r < 6; r++) {
          const a = (r / 6) * TAU;
          edge([tx, topY + 0.34, 0], [tx + cos(a) * 0.14, topY + 0.34 + sin(a) * 0.14, 0], gold, 0.75);
        }
        node([tx, topY + 0.34, 0], 1.5, gold);
      }
      curve(faint, 20, t => [-0.64 + t * 1.36, -0.25 - 0.16 * sin(t * PI), 0.1], 0.75);
      break;
    }
    case 'opia': {
      yaw = 0.45; pitch = 0.32;
      // Faceted hexagonal crystal filled with monospace numeric ticks
      const hex = [];
      for (let i = 0; i < 6; i++) hex.push([cos(i * TAU / 6 + PI / 6) * 0.76, sin(i * TAU / 6 + PI / 6) * 0.76, 0]);
      for (let i = 0; i < 6; i++) {
        edge(hex[i], hex[(i + 1) % 6], gold, 1.25);
        edge([0, 0, 0.56], hex[i], ice, 0.85);
      }
      for (let y = -4; y <= 4; y++) {
        for (let x = -3; x <= 3; x++) {
          if (Math.hypot(x * 0.18, y * 0.14) < 0.62) {
            const px = x * 0.18, py = y * 0.14;
            edge([px - 0.03, py, 0.25], [px + 0.03, py, 0.25], (x + y) % 2 ? ice : gold, 0.8);
          }
        }
      }
      break;
    }
    case 'zerobcd': {
      yaw = 0; pitch = 0;
      // Fibonacci murmuration spiral around dark circular eclipse portal
      curve(gold, 36, t => [cos(t * TAU) * 0.26, sin(t * TAU) * 0.26, 0], 1.2);
      for (let s = 0; s < 10; s++) {
        const baseA = (s / 10) * TAU;
        curve(s % 2 ? ice : gold, 32, t => {
          const r = 0.28 + t * 0.66;
          const a = baseA + t * 2.4;
          return [cos(a) * r, sin(a) * r, 0];
        }, 0.85);
      }
      for (let h = -2; h <= 2; h++) {
        curve(faint, 14, t => [(t - 0.5) * 0.42, -0.06 + h * 0.04 + 0.05 * cos((t - 0.5) * PI), 0], 0.65);
      }
      break;
    }
    case 'joeryba': {
      yaw = 0.55; pitch = 0.36;
      // Interlocking brutalist hollow rectangular frames
      const drawFrame = (rotY, rotZ, col) => {
        const pts = [[-0.58, -0.26], [0.58, -0.26], [0.58, 0.26], [-0.58, 0.26]];
        const inner = [[-0.40, -0.11], [0.40, -0.11], [0.40, 0.11], [-0.40, 0.11]];
        const xf = ([x, y, z]) => {
          const x1 = x * cos(rotZ) - y * sin(rotZ), y1 = x * sin(rotZ) + y * cos(rotZ);
          return [x1 * cos(rotY) - z * sin(rotY), y1, x1 * sin(rotY) + z * cos(rotY)];
        };
        for (let i = 0; i < 4; i++) {
          const a = pts[i], b = pts[(i + 1) % 4], ia = inner[i], ib = inner[(i + 1) % 4];
          edge(xf([a[0], a[1], 0.08]), xf([b[0], b[1], 0.08]), col, 1.25);
          edge(xf([a[0], a[1], -0.08]), xf([b[0], b[1], -0.08]), faint, 0.8);
          edge(xf([ia[0], ia[1], 0.08]), xf([ib[0], ib[1], 0.08]), col, 0.9);
        }
      };
      drawFrame(0.0, 0.32, gold);
      drawFrame(1.15, -0.45, ice);
      drawFrame(-0.95, 1.10, gold);
      break;
    }
    case 'mcwhae': {
      yaw = 0.18; pitch = 0.16;
      // Multi-lane woven Truchet tracks + dot clusters
      for (let lane = -1; lane <= 1; lane++) {
        const d = lane * 0.055;
        const col = lane === 0 ? gold : ice;
        curve(col, 32, t => [-0.72 + t * 1.44, 0.38 * sin(t * TAU * 1.5) + d, 0.04], 0.95);
        curve(lane === 0 ? ice : gold, 32, t => [0.38 * cos(t * TAU * 1.5) + d, -0.68 + t * 1.36, -0.04], 0.95);
      }
      for (const [cx0, cy0] of [[-0.54, -0.42], [0.54, 0.42], [-0.54, 0.42], [0.54, -0.42]]) {
        for (let i = 0; i < 4; i++) node([cx0 + (i % 2) * 0.09, cy0 + Math.floor(i / 2) * 0.09, 0.06], 1.1, gold);
      }
      break;
    }
    case 'ralenarc': {
      yaw = 0.20; pitch = 0.14;
      // Vertical architectural columns sliced by diagonal diamond-chevron ribbon
      for (let c = -3; c <= 3; c++) {
        edge([c * 0.24, -0.76, 0], [c * 0.24, 0.76, 0], c % 2 ? faint : ice, 0.9);
      }
      for (const off of [-0.16, 0.0, 0.16]) {
        edge([-0.82, 0.36 + off, 0.06], [0.82, -0.36 + off, 0.06], off === 0 ? gold : ice, 1.2);
      }
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.22, y = -x * 0.44;
        edge([x, y + 0.12, 0.08], [x + 0.10, y, 0.08], gold, 1.0);
        edge([x + 0.10, y, 0.08], [x, y - 0.12, 0.08], gold, 1.0);
        edge([x, y - 0.12, 0.08], [x - 0.10, y, 0.08], gold, 1.0);
        edge([x - 0.10, y, 0.08], [x, y + 0.12, 0.08], gold, 1.0);
      }
      break;
    }
    case 'kandinsky': {
      yaw = 0.16; pitch = 0.14;
      // Concentric target discs + intersecting musical chords + acute triangle + sweeping arc
      for (const [x0, y0, r0, col] of [[-0.42, 0.28, 0.24, gold], [0.40, -0.24, 0.20, ice], [0.06, 0.04, 0.32, gold]]) {
        curve(col, 28, t => [x0 + cos(t * TAU) * r0, y0 + sin(t * TAU) * r0, 0.05], 1.15);
        curve(faint, 20, t => [x0 + cos(t * TAU) * r0 * 0.55, y0 + sin(t * TAU) * r0 * 0.55, 0.08], 0.85);
      }
      edge([-0.78, -0.52, 0.1], [0.76, 0.56, 0.1], gold, 1.3);
      edge([-0.52, 0.64, 0.08], [0.64, -0.58, 0.08], ice, 1.05);
      edge([-0.24, -0.44, 0.12], [0.28, -0.44, 0.12], gold, 1.1);
      edge([0.28, -0.44, 0.12], [0.02, 0.34, 0.12], gold, 1.1);
      edge([0.02, 0.34, 0.12], [-0.24, -0.44, 0.12], gold, 1.1);
      break;
    }
    case 'dekooning': {
      yaw = 0.30; pitch = 0.22;
      // Fierce gestural impasto strokes curving dynamically around core
      for (let s = 0; s < 7; s++) {
        const ph = s * 0.92;
        for (const wOff of [-0.045, 0, 0.045]) {
          curve(s % 2 ? gold : ice, 32, t => {
            const a = ph + (t - 0.5) * 3.4;
            const r = 0.28 + 0.52 * sin(t * PI) + wOff;
            return [cos(a) * r + 0.16 * sin(t * 7 + s), sin(a) * r * 0.82, 0.28 * cos(t * 5 + ph)];
          }, wOff === 0 ? 1.35 : 0.75);
        }
      }
      break;
    }
    case 'pollock': {
      yaw = 0.18; pitch = 0.18;
      // Ballistic chaotic fractal drip trajectories + splatter nodes
      for (let k = 0; k < 6; k++) {
        curve(k % 2 ? gold : ice, 48, t => [
          0.74 * sin(t * TAU * (2 + k * 0.5) + k),
          0.66 * cos(t * TAU * (3 - k * 0.3) + k * 1.4),
          0.25 * sin(t * TAU * 4 + k),
        ], k < 2 ? 1.15 : 0.7);
      }
      for (let i = 0; i < 12; i++) {
        const a = i * 2.39996;
        node([cos(a) * 0.65 * ((i % 4 + 1) / 4), sin(a) * 0.55 * ((i % 3 + 1) / 3), 0.1], 1.25, i % 2 ? gold : ice);
      }
      break;
    }
    case 'rothko': {
      yaw = 0.10; pitch = 0.08;
      // Floating monumental feathered color-field horizon rectangles
      const zones = [[0.42, 0.22, gold], [0.02, 0.24, ice], [-0.42, 0.24, gold]];
      for (const [cy0, hh, col] of zones) {
        for (let r = -2; r <= 2; r++) {
          const y = cy0 + r * (hh * 0.36);
          curve(Math.abs(r) === 2 ? faint : col, 24, t => [-0.72 + t * 1.44, y + 0.018 * sin(t * 9 + cy0 * 4), 0], Math.abs(r) === 2 ? 0.65 : 1.15);
        }
      }
      break;
    }
    case 'richter': {
      yaw = 0.16; pitch = 0.14;
      // Horizontal scraped squeegee strata + Hilma af Klint mystical central spiral
      for (let r = -5; r <= 5; r++) {
        const y = r * 0.13;
        curve(r % 3 === 0 ? gold : (r % 2 === 0 ? ice : faint), 26, t => [-0.82 + t * 1.64, y + 0.02 * sin(t * 5 + r), -0.06], r % 3 === 0 ? 1.2 : 0.75);
      }
      curve(gold, 44, t => [cos(t * TAU * 2.2) * (0.08 + t * 0.42), sin(t * TAU * 2.2) * (0.08 + t * 0.42), 0.12], 1.25);
      curve(ice, 32, t => [cos(t * TAU) * 0.46, sin(t * TAU) * 0.46, 0.08], 0.95);
      break;
    }
    case 'ekatva-neural-dna': {
      yaw = 0.48; pitch = 0.30;
      // Interlocked 8-operator Algorithmic Style DNA manifold thumbnail
      box(0, -0.46, 0, 0.46, ice, 0.92);
      for (let k = 0; k < 6; k++) {
        const ph = (k / 6) * TAU;
        curve(k % 2 ? gold : ice, 38, t => {
          const a = t * TAU;
          const R = 0.54 + 0.22 * cos(a * 2 + ph);
          return [R * cos(a), 0.32 * sin(a * 3 + ph), R * sin(a)];
        }, k % 2 ? 1.15 : 0.8);
      }
      orb([0, 0, 0], 0.19, true);
      break;
    }
    case 'ekatva-polychoron': {
      yaw = 0.52; pitch = 0.34;
      // Nested 4D bevelled polychoron slabs modulating each other
      for (let k = 0; k < 4; k++) {
        const s = 0.78 - k * 0.15;
        box(0, -s * 0.6, 0, s, k % 2 ? ice : gold, s * 1.2);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        curve(gold, 28, t => [cos(a) * (0.28 + t * 0.56), (t - 0.5) * 1.15, sin(a) * (0.28 + t * 0.56)], 1.0);
      }
      break;
    }
    case 'ekatva-gyroid-yantra': {
      yaw = 0.40; pitch = 0.28;
      // Minimal-surface gyroid folds fused with triangular Yantra crystal prisms
      for (let k = -3; k <= 3; k++) {
        curve(k % 2 ? ice : gold, 44, t => {
          const u = (t - 0.5) * TAU;
          return [u * 0.26, 0.26 * sin(u + k * 0.8) + k * 0.15, 0.34 * cos(u - k * 0.6)];
        }, 1.0);
      }
      for (const dir of [-1, 1]) {
        const pts = [0, 1, 2].map(i => [cos(i * TAU / 3 + dir * PI / 2) * 0.56, sin(i * TAU / 3 + dir * PI / 2) * 0.56, dir * 0.16]);
        for (let i = 0; i < 3; i++) edge(pts[i], pts[(i + 1) % 3], gold, 1.3);
      }
      break;
    }
    case 'ekatva-hopf-crystal': {
      yaw = 0.46; pitch = 0.32;
      // Interlocking 4D Hopf crystal torus lenses & obsidian slabs
      for (let k = 0; k < 8; k++) {
        const ph = (k / 8) * TAU;
        curve(k % 2 ? gold : ice, 42, t => {
          const a = t * TAU;
          const R = 0.52 + 0.26 * cos(a + ph);
          return [R * cos(a), 0.34 * sin(a + ph), R * sin(a)];
        }, k % 2 ? 1.15 : 0.85);
      }
      orb([0, 0, 0], 0.24, true);
      break;
    }
    case 'ekatva-kleinian-lotus': {
      yaw = 0.32; pitch = 0.24;
      // Recursive folded temple arches blossoming into pleated lotus shells
      for (let r = 0; r < 6; r++) {
        const rad = 0.24 + r * 0.11;
        curve(r % 2 ? gold : ice, 48, t => {
          const a = t * TAU;
          const pleat = 1 + 0.16 * sin(a * 8 + r * 0.6);
          return [cos(a) * rad * pleat, -0.35 + r * 0.14 + 0.08 * cos(a * 8), sin(a) * rad * pleat];
        }, 0.95);
      }
      break;
    }
    case 'ekatva-abex-monolith': {
      yaw = 0.54; pitch = 0.30;
      // Sculpted Brutalist slabs + Kandinsky carved discs + De Kooning relief waves
      box(-0.22, -0.58, 0, 0.38, ice, 1.16);
      box(0.24, -0.44, 0.12, 0.34, gold, 0.88);
      curve(gold, 32, t => [0.16 + cos(t * TAU) * 0.32, 0.12 + sin(t * TAU) * 0.32, 0.32], 1.25);
      curve(ice, 32, t => [-0.62 + t * 1.24, -0.18 + 0.22 * sin(t * TAU * 2), 0.28], 1.1);
      break;
    }
    case 'ekatva-energy-singularity': {
      yaw = 0.34; pitch = 0.22;
      // Carved 7-chakra toroidal copper-sapphire singularity
      for (let j = 0; j < 8; j++) {
        const ang = (j / 8) * TAU;
        curve(j % 2 ? gold : ice, 36, t => {
          const a = t * PI;
          const r = 0.72 * sin(a);
          return [r * cos(ang), 0.72 * cos(a), r * sin(ang)];
        }, 0.85);
      }
      for (let c = -3; c <= 3; c++) {
        const y = c * 0.18;
        curve(c === 0 ? gold : ice, 22, t => [cos(t * TAU) * (0.20 - Math.abs(c) * 0.02), y, sin(t * TAU) * (0.20 - Math.abs(c) * 0.02)], 1.1);
      }
      break;
    }
    default:
      drawSacredMandala(ctx, cx, cy, sc * 0.95);
  }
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
  } else if (kind === 'master' || kind === 'ekatva') {
    drawMaster3D(ctx, cx, cy, sc, v.geoId);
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
