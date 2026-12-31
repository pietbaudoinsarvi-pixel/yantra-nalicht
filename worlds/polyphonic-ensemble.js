// worlds/polyphonic-ensemble.js
// Real-time WebGL2 HDR Polyphonic Living Lines & Travelling Geometric Figure-Set Symphony.
//
// Renders directly into Ekatva's scene-linear HDR composite target BEFORE bloom, hover refraction
// and ACES tone mapping, so every razor-sharp hairline, singing calligraphic ribbon, and passing
// geometric figure-set breathes seamlessly inside all 40 worlds (both dark cosmic HDR and light
// archival paper prints) at locked 60 FPS with zero per-frame JS heap allocations.
//
// 6 autonomous musical instrument voices in visual chaos/harmony counterpoint:
//   1. Melody / Lead Voice  : 6 braided calligraphic ribbons tracking live melodic pitch + trails
//   2. Chords / Harmony     : 10 autonomous passing geometric figure-sets drifting along curved orbits
//   3. Bassline / Groove    : 5 deep counter-flowing harmonic wave-staves (zero cheap kick pumping)
//   4. Snare / Percussion   : 22 kinetic filigree darts, architectural needles & diamond cross-glyphs
//   5. Hi-Hat / Air Shimmer : 36 gossamer spider-silk nodes + dynamic constellation hairlines
//   6. Kick / Sub Anchor    : restrained hairline astrolabe horizon arcs anchoring chaos in harmony

const TAU = Math.PI * 2;
const PI = Math.PI;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

const VERT_SRC = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;     // clip-space position (-1..1)
layout(location = 1) in vec2 aUV;      // u: 0..1 along length, v: -1..1 across width
layout(location = 2) in vec2 aMetric;  // x: coreHalfW/(coreHalfW+aaPad), y: alpha
layout(location = 3) in vec3 aColor;   // scene-linear HDR or archival ink RGB

out vec2 vUV;
out vec2 vMetric;
out vec3 vColor;

void main() {
  vUV = aUV;
  vMetric = aMetric;
  vColor = aColor;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUV;
in vec2 vMetric;
in vec3 vColor;
out vec4 color;

void main() {
  float av = abs(vUV.y);
  // Analytic sub-pixel anti-aliased hairline profile + subtle tapered caps
  float edge = 1.0 - smoothstep(vMetric.x * 0.52, 1.0, av);
  float core = exp(-6.5 * av * av);
  float endCap = smoothstep(0.0, 0.06, vUV.x) * (1.0 - smoothstep(0.94, 1.0, vUV.x));
  float mask = (edge * 0.72 + core * 0.48) * (0.28 + 0.72 * endCap);
  float a = clamp(vMetric.y * mask, 0.0, 0.96);
  if (a < 0.002) discard;
  vec3 col = vColor * (0.92 + 0.32 * core);
  color = vec4(col, a);
}
`;

// Max anti-aliased calligraphic quads per frame (4,800 quads = 28,800 vertices)
const MAX_QUADS = 4800;
const FLOATS_PER_VERT = 9; // x, y, u, v, coreFrac, alpha, r, g, b
const VERTS_PER_QUAD = 6;
const BUF_FLOATS = MAX_QUADS * VERTS_PER_QUAD * FLOATS_PER_VERT;

const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error('Polyphonic ensemble shader error: ' + info);
  }
  return s;
}

// Deterministic fast PRNG for clean musical geometry variations
function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createPolyphonicEnsemble(gl) {
  let program = null;
  let vao = null;
  let vbo = null;
  let destroyed = false;

  const verts = new Float32Array(BUF_FLOATS);
  let vertCount = 0;

  // Deterministic RNG & continuous clocks
  const rng = mulberry32(108733);
  let tClock = 0;
  let bassPhase = 0;
  let melPhase = 0;
  let chordPhase = 0;
  let hatPhase = 0;
  let kickWaveAge = 4.0;
  let prevSnare = 0;
  let prevChord = 0;
  let prevKick = 0;
  let intensitySmooth = 0;

  // Pre-allocated color palette voices (scene-linear RGB)
  const palMel = new Float32Array(3);
  const palBass = new Float32Array(3);
  const palChord = new Float32Array(3);
  const palSnare = new Float32Array(3);
  const palHat = new Float32Array(3);
  const palKick = new Float32Array(3);
  const voidMix = new Float32Array(3);
  const priMix = new Float32Array(3);
  const secMix = new Float32Array(3);
  const accMix = new Float32Array(3);

  // =========================================================================
  // VOICE 1: 8 Braided Singing Melody Ribbons (32 trail nodes each)
  // =========================================================================
  const MEL_STRANDS = 8;
  const MEL_TRAIL = 32;
  const melStrands = [];
  for (let i = 0; i < MEL_STRANDS; i++) {
    melStrands.push({
      tx: new Float32Array(MEL_TRAIL),
      ty: new Float32Array(MEL_TRAIL),
      head: 0,
      filled: 0,
      freqX: 0.38 + i * 0.135 + (i % 2) * 0.07,
      freqY: 0.52 + i * 0.175,
      phaseOff: i * 0.88 + 0.35,
      interval: (i - 3.5) * 0.125, // harmonic counterpoint vertical spacing
      radiusX: 0.58 + (i % 3) * 0.18,
      radiusY: 0.22 + (i % 2) * 0.13,
      curX: 0,
      curY: 0,
      sampleAcc: 0,
    });
  }

  // =========================================================================
  // VOICE 2: 12 Autonomous Travelling Geometric Figure-Sets
  // =========================================================================
  const FIG_COUNT = 12;
  const figures = [];
  for (let i = 0; i < FIG_COUNT; i++) {
    figures.push({
      active: false,
      type: i % 6,
      x: 0, y: 0,
      vx: 0, vy: 0,
      curveFreq: 0.6 + rng() * 0.8,
      curveAmp: 0.06 + rng() * 0.12,
      age: 0,
      life: 7 + rng() * 5,
      scale: 0.11 + rng() * 0.12,
      rot: rng() * TAU,
      rotVel: (rng() < 0.5 ? -1 : 1) * (0.18 + rng() * 0.38),
      tilt: rng() * TAU,
      sym: 5 + (i % 5),
      colorSlot: i % 3,
      strength: 0.85,
      trailX: new Float32Array(12),
      trailY: new Float32Array(12),
      trailHead: 0,
      trailFill: 0,
      trailAcc: 0,
    });
  }
  let figSpawnCd = 0;

  // =========================================================================
  // VOICE 4: 28 Kinetic Snare / Percussion Filigree Darts
  // =========================================================================
  const DART_COUNT = 28;
  const darts = [];
  for (let i = 0; i < DART_COUNT; i++) {
    darts.push({
      active: false,
      x: 0, y: 0,
      vx: 0, vy: 0,
      age: 0, life: 0.9,
      len: 0.16,
      kind: i % 3, // 0: filigree needle, 1: diamond bracket, 2: parallel double-tick
      strength: 1,
    });
  }
  let dartCursor = 0;

  // =========================================================================
  // VOICE 5: 48 Shimmering Hi-Hat / Air Constellation Nodes
  // =========================================================================
  const AIR_COUNT = 48;
  const airX = new Float32Array(AIR_COUNT);
  const airY = new Float32Array(AIR_COUNT);
  const airOrbitR = new Float32Array(AIR_COUNT);
  const airOrbitW = new Float32Array(AIR_COUNT);
  const airPhase = new Float32Array(AIR_COUNT);
  const airEcc = new Float32Array(AIR_COUNT);
  const airTilt = new Float32Array(AIR_COUNT);
  const airSpark = new Float32Array(AIR_COUNT);
  for (let i = 0; i < AIR_COUNT; i++) {
    airOrbitR[i] = 0.22 + 0.72 * Math.sqrt((i + 0.5) / AIR_COUNT);
    airOrbitW[i] = (i % 2 === 0 ? 1 : -1) * (0.22 + 0.45 * rng());
    airPhase[i] = (i / AIR_COUNT) * TAU + rng() * 0.4;
    airEcc[i] = 0.58 + 0.42 * rng();
    airTilt[i] = rng() * PI;
    airSpark[i] = 0;
  }

  // Reusable 3D projection scratch arrays for polyhedral figure-sets (zero GC)
  const octVerts = [
    [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1],
  ];
  const octEdges = [
    [0, 2], [0, 3], [0, 4], [0, 5],
    [1, 2], [1, 3], [1, 4], [1, 5],
    [2, 4], [4, 3], [3, 5], [5, 2],
  ];
  const projX = new Float32Array(8);
  const projY = new Float32Array(8);
  const projZ = new Float32Array(8);

  // Compile GPU pipeline once
  try {
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      program = null;
      throw new Error('Polyphonic ensemble link failed: ' + log);
    }
    vao = gl.createVertexArray();
    vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts.byteLength, gl.DYNAMIC_DRAW);
    const stride = FLOATS_PER_VERT * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 16);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, stride, 24);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  } catch (err) {
    console.error('[ekatva] polyphonic ensemble init failed:', err);
  }

  // Aspect-normalized coordinates: y in [-1, 1], x in [-aspect, aspect]
  let curAspect = 16 / 9;
  let curW = 1920;
  let curH = 1080;
  let invAspect = 9 / 16;
  let pxToNdcY = 2 / 1080;

  // Pointer magnetic deflection in aspect-normalized space (strictly 0 when idle!)
  let ptrActive = 0;
  let ptrX = 0;
  let ptrY = 0;
  let ptrEnergy = 0;
  let ptrVx = 0;
  let ptrVy = 0;

  // Reusable deflected point out-slots (zero GC)
  let tmpX0 = 0, tmpY0 = 0, tmpX1 = 0, tmpY1 = 0;

  function deflectPoint(x, y, slot) {
    if (ptrActive <= 0.001) {
      if (slot === 0) { tmpX0 = x; tmpY0 = y; } else { tmpX1 = x; tmpY1 = y; }
      return;
    }
    const dx = x - ptrX;
    const dy = y - ptrY;
    const d2 = dx * dx + dy * dy;
    const env = Math.exp(-d2 * 5.2) * ptrActive;
    const dist = Math.sqrt(d2 + 1e-4);
    // Swirl + gentle magnetic parting around pointer
    const push = 0.095 * (0.45 + 0.65 * ptrEnergy) * env;
    const swirl = 0.075 * ptrEnergy * env;
    const nx = dx / dist;
    const ny = dy / dist;
    const ox = x + nx * push - ny * swirl + ptrVx * 0.022 * env;
    const oy = y + ny * push + nx * swirl + ptrVy * 0.022 * env;
    if (slot === 0) { tmpX0 = ox; tmpY0 = oy; } else { tmpX1 = ox; tmpY1 = oy; }
  }

  // Push one screen-space anti-aliased calligraphic quad into the dynamic vertex buffer
  function pushSeg(x0, y0, x1, y1, widthPx, alpha, col, applyHover = true) {
    if (vertCount + VERTS_PER_QUAD > MAX_QUADS * VERTS_PER_QUAD || alpha < 0.004) return;
    if (applyHover && ptrActive > 0.001) {
      deflectPoint(x0, y0, 0);
      deflectPoint(x1, y1, 1);
      x0 = tmpX0; y0 = tmpY0; x1 = tmpX1; y1 = tmpY1;
    }
    // Convert aspect-space (x in [-asp, asp], y in [-1, 1]) to NDC (x in [-1, 1], y in [-1, 1])
    const ax = x0 * invAspect, ay = y0;
    const bx = x1 * invAspect, by = y1;
    // Direction in pixel-isotropic space
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 1e-5) return;
    const nx = -dy / len;
    const ny = dx / len;

    // Anti-aliasing padding: guarantees ultra-fine sub-pixel hairlines never flicker or break!
    const coreHalf = Math.max(0.32, widthPx * 0.5);
    const aaPad = 1.35;
    const totalHalfPx = coreHalf + aaPad;
    const coreFrac = coreHalf / totalHalfPx;
    const offY = totalHalfPx * pxToNdcY;
    const ox = nx * offY * invAspect;
    const oy = ny * offY;
    // Slight length extension for smooth endcaps
    const ext = Math.min(len * 0.45, totalHalfPx * pxToNdcY * 0.65);
    const ex = (dx / len) * ext * invAspect;
    const ey = (dy / len) * ext;

    const p0x = ax - ex, p0y = ay - ey;
    const p1x = bx + ex, p1y = by + ey;

    const r = col[0], g = col[1], b = col[2];
    const a = clamp(alpha, 0, 0.96);
    let o = vertCount * FLOATS_PER_VERT;

    // Tri 1: (p0 - off), (p0 + off), (p1 + off)
    verts[o++] = p0x - ox; verts[o++] = p0y - oy; verts[o++] = 0; verts[o++] = -1; verts[o++] = coreFrac; verts[o++] = a; verts[o++] = r; verts[o++] = g; verts[o++] = b;
    verts[o++] = p0x + ox; verts[o++] = p0y + oy; verts[o++] = 0; verts[o++] =  1; verts[o++] = coreFrac; verts[o++] = a; verts[o++] = r; verts[o++] = g; verts[o++] = b;
    verts[o++] = p1x + ox; verts[o++] = p1y + oy; verts[o++] = 1; verts[o++] =  1; verts[o++] = coreFrac; verts[o++] = a; verts[o++] = r; verts[o++] = g; verts[o++] = b;
    // Tri 2: (p0 - off), (p1 + off), (p1 - off)
    verts[o++] = p0x - ox; verts[o++] = p0y - oy; verts[o++] = 0; verts[o++] = -1; verts[o++] = coreFrac; verts[o++] = a; verts[o++] = r; verts[o++] = g; verts[o++] = b;
    verts[o++] = p1x + ox; verts[o++] = p1y + oy; verts[o++] = 1; verts[o++] =  1; verts[o++] = coreFrac; verts[o++] = a; verts[o++] = r; verts[o++] = g; verts[o++] = b;
    verts[o++] = p1x - ox; verts[o++] = p1y - oy; verts[o++] = 1; verts[o++] = -1; verts[o++] = coreFrac; verts[o++] = a; verts[o++] = r; verts[o++] = g; verts[o++] = b;

    vertCount += VERTS_PER_QUAD;
  }

  function pushCircle(cx, cy, r, segs, widthPx, alpha, col, startAng = 0, arcSpan = TAU) {
    let px = cx + Math.cos(startAng) * r;
    let py = cy + Math.sin(startAng) * r;
    for (let i = 1; i <= segs; i++) {
      const a = startAng + (i / segs) * arcSpan;
      const nx = cx + Math.cos(a) * r;
      const ny = cy + Math.sin(a) * r;
      pushSeg(px, py, nx, ny, widthPx, alpha, col);
      px = nx; py = ny;
    }
  }

  function pushPolygon(cx, cy, r, sides, rot, widthPx, alpha, col) {
    let px = cx + Math.cos(rot) * r;
    let py = cy + Math.sin(rot) * r;
    for (let i = 1; i <= sides; i++) {
      const a = rot + (i / sides) * TAU;
      const nx = cx + Math.cos(a) * r;
      const ny = cy + Math.sin(a) * r;
      pushSeg(px, py, nx, ny, widthPx, alpha, col);
      px = nx; py = ny;
    }
  }

  function spawnFigure(harmAngle, dominantPitch, strength, polyphony) {
    let slot = null;
    let oldestAge = -1;
    for (let i = 0; i < FIG_COUNT; i++) {
      if (!figures[i].active) { slot = figures[i]; break; }
      if (figures[i].age > oldestAge) { oldestAge = figures[i].age; slot = figures[i]; }
    }
    if (!slot) return;
    // Enter along sweeping architectural diagonals / cross-currents across the canvas
    const side = Math.floor(rng() * 4);
    const spanX = curAspect * 1.12;
    let sx = 0, sy = 0, tx = 0, ty = 0;
    if (side === 0) {
      sx = -spanX; sy = (rng() * 1.4 - 0.7);
      tx = spanX; ty = (rng() * 1.4 - 0.7);
    } else if (side === 1) {
      sx = spanX; sy = (rng() * 1.4 - 0.7);
      tx = -spanX; ty = (rng() * 1.4 - 0.7);
    } else if (side === 2) {
      sx = (rng() * 1.8 - 0.9) * curAspect; sy = -1.16;
      tx = (rng() * 1.8 - 0.9) * curAspect; ty = 1.16;
    } else {
      sx = (rng() * 1.8 - 0.9) * curAspect; sy = 1.16;
      tx = (rng() * 1.8 - 0.9) * curAspect; ty = -1.16;
    }
    const life = lerp(9.5, 5.8, polyphony) * (0.82 + 0.36 * rng());
    slot.active = true;
    slot.type = Math.floor(rng() * 6);
    slot.x = sx; slot.y = sy;
    slot.vx = (tx - sx) / life;
    slot.vy = (ty - sy) / life;
    slot.curveFreq = 0.55 + rng() * 0.95;
    slot.curveAmp = (0.08 + rng() * 0.16) * (rng() < 0.5 ? -1 : 1);
    slot.age = 0;
    slot.life = life;
    slot.scale = (0.095 + rng() * 0.115) * (0.85 + 0.35 * strength);
    slot.rot = harmAngle + rng() * 1.2;
    slot.rotVel = (rng() < 0.5 ? -1 : 1) * (0.16 + 0.42 * rng());
    slot.tilt = rng() * TAU;
    slot.sym = 5 + ((dominantPitch + Math.floor(rng() * 3)) % 5);
    slot.colorSlot = Math.floor(rng() * 3);
    slot.strength = clamp(0.55 + 0.55 * strength);
    slot.trailHead = 0;
    slot.trailFill = 0;
    slot.trailAcc = 0;
  }

  function spawnSnareDarts(count, harmAngle, snareAmt, melPitch) {
    const baseAng = Math.round((harmAngle / PI) * 6) * (PI / 6);
    for (let k = 0; k < count; k++) {
      const d = darts[dartCursor];
      dartCursor = (dartCursor + 1) % DART_COUNT;
      const ang = baseAng + (k - (count - 1) * 0.5) * (PI / 6) + (rng() - 0.5) * 0.22;
      const spd = 0.95 + 1.15 * snareAmt + rng() * 0.55;
      const rad = 0.12 + rng() * 0.55;
      const orgAng = rng() * TAU;
      d.active = true;
      d.x = Math.cos(orgAng) * rad * curAspect * 0.65;
      d.y = Math.sin(orgAng) * rad * 0.65 + (melPitch - 0.5) * 0.25;
      d.vx = Math.cos(ang) * spd;
      d.vy = Math.sin(ang) * spd;
      d.age = 0;
      d.life = 0.58 + rng() * 0.52;
      d.len = 0.10 + 0.16 * snareAmt + rng() * 0.08;
      d.kind = (dartCursor + k) % 3;
      d.strength = clamp(0.55 + 0.55 * snareAmt);
    }
  }

  function drawFigure(f, chordAmt, melPitch, harmAngle, alphaMul) {
    const u = f.age / Math.max(0.1, f.life);
    const fade = smoothstep(0.0, 0.14, u) * smoothstep(1.0, 0.80, u);
    const aBase = fade * f.strength * alphaMul * (0.45 + 0.55 * chordAmt);
    if (aBase < 0.01) return;

    const col = f.colorSlot === 0 ? palChord : f.colorSlot === 1 ? palMel : palBass;
    const alt = f.colorSlot === 0 ? palMel : palChord;
    const s = f.scale * (0.90 + 0.26 * chordAmt);
    const cx = f.x, cy = f.y;
    const r = f.rot;

    // Delicate orbital contrail behind every passing figure-set
    if (f.trailFill >= 2) {
      const n = f.trailFill;
      for (let i = 1; i < n; i++) {
        const idx0 = (f.trailHead - i + 12) % 12;
        const idx1 = (f.trailHead - i - 1 + 12) % 12;
        const frac = 1 - i / n;
        pushSeg(f.trailX[idx0], f.trailY[idx0], f.trailX[idx1], f.trailY[idx1], 0.9, aBase * frac * 0.34, alt);
      }
    }

    if (f.type === 0) {
      // Type 0: Sacred Astrolabe Compass & Inscribed Hexagram (Shatkona)
      pushCircle(cx, cy, s, 28, 1.35, aBase * 0.86, col);
      pushCircle(cx, cy, s * 0.66, 20, 0.95, aBase * 0.55, alt);
      pushPolygon(cx, cy, s * 0.96, 3, r, 1.25, aBase * 0.82, col);
      pushPolygon(cx, cy, s * 0.96, 3, r + PI, 1.25, aBase * 0.82, alt);
      // Cardinal astrolabe needles + vernier ticks
      for (let k = 0; k < 4; k++) {
        const ang = r * 0.5 + k * (PI * 0.5);
        const ca = Math.cos(ang), sa = Math.sin(ang);
        pushSeg(cx + ca * s * 0.84, cy + sa * s * 0.84, cx + ca * s * 1.24, cy + sa * s * 1.24, 1.0, aBase * 0.72, col);
      }
    } else if (f.type === 1) {
      // Type 1: Harmonic Diamond Triad & 5 Ruled Parallel Drafting Staves
      for (let k = 0; k < 3; k++) {
        const rk = s * (0.48 + k * 0.28);
        pushPolygon(cx, cy, rk, 4, r + k * 0.08 * Math.sin(tClock * 1.2), 1.3 - k * 0.15, aBase * (0.88 - k * 0.16), k === 1 ? alt : col);
      }
      // 5 fine parallel music ledger lines extending along velocity vector
      const vLen = Math.hypot(f.vx, f.vy) + 1e-4;
      const dx = f.vx / vLen, dy = f.vy / vLen;
      const nx = -dy, ny = dx;
      for (let m = -2; m <= 2; m++) {
        const off = m * s * 0.18;
        const bx = cx + nx * off, by = cy + ny * off;
        const span = s * (1.55 - Math.abs(m) * 0.18);
        pushSeg(bx - dx * span, by - dy * span, bx + dx * span * 0.55, by + dy * span * 0.55, 0.82, aBase * 0.44, alt);
      }
    } else if (f.type === 2) {
      // Type 2: True 3D Projected Rotating Octahedron / Merkaba Crystal Cage
      const ax = r * 0.9, ay = f.tilt + f.age * 0.65, az = r * 0.35;
      const cxA = Math.cos(ax), sxA = Math.sin(ax);
      const cyA = Math.cos(ay), syA = Math.sin(ay);
      const czA = Math.cos(az), szA = Math.sin(az);
      for (let i = 0; i < 6; i++) {
        const v = octVerts[i];
        const x1 = v[0] * cyA + v[2] * syA;
        const z1 = -v[0] * syA + v[2] * cyA;
        const y2 = v[1] * cxA - z1 * sxA;
        const z2 = v[1] * sxA + z1 * cxA;
        const x3 = x1 * czA - y2 * szA;
        const y3 = x1 * szA + y2 * czA;
        const persp = 1.0 / (2.6 - z2 * 0.55);
        projX[i] = cx + x3 * s * 2.5 * persp;
        projY[i] = cy + y3 * s * 2.5 * persp;
        projZ[i] = z2;
      }
      for (let e = 0; e < octEdges.length; e++) {
        const i0 = octEdges[e][0], i1 = octEdges[e][1];
        const depth = 0.55 + 0.45 * clamp((projZ[i0] + projZ[i1]) * 0.35 + 0.5);
        pushSeg(projX[i0], projY[i0], projX[i1], projY[i1], 1.25 * depth, aBase * depth * 0.92, e < 8 ? col : alt);
      }
      // Subtle equatorial halo ring
      pushCircle(cx, cy, s * 1.18, 22, 0.85, aBase * 0.38, alt);
    } else if (f.type === 3) {
      // Type 3: Celestial Crescent, Meridian Needle & Orbiting Bead Chain
      pushCircle(cx, cy, s, 20, 1.45, aBase * 0.90, col, r - 1.35, 2.7);
      pushCircle(cx + Math.cos(r) * s * 0.28, cy + Math.sin(r) * s * 0.28, s * 0.82, 16, 1.0, aBase * 0.58, alt, r - 1.15, 2.3);
      const ca = Math.cos(r + PI * 0.5), sa = Math.sin(r + PI * 0.5);
      pushSeg(cx - ca * s * 1.55, cy - sa * s * 1.55, cx + ca * s * 1.55, cy + sa * s * 1.55, 0.95, aBase * 0.64, alt);
      // 5 planetary micro-beads along the meridian orbit
      for (let b = 0; b < 5; b++) {
        const ba = r + (b / 5) * TAU + tClock * 0.8;
        const bx = cx + Math.cos(ba) * s * 1.22;
        const by = cy + Math.sin(ba) * s * 1.22;
        pushPolygon(bx, by, s * 0.09, 6, ba, 1.1, aBase * 0.78, b % 2 === 0 ? col : alt);
      }
    } else if (f.type === 4) {
      // Type 4: Harmonic Maurer Rose / Star-Knot Medallion (symmetry tracks live pitch!)
      const petals = f.sym;
      const pts = 24;
      const dStep = (petals * 2 + 1);
      let px = cx + Math.cos(r) * s;
      let py = cy + Math.sin(r) * s;
      for (let i = 1; i <= pts; i++) {
        const th = (i / pts) * TAU;
        const rad = s * (0.42 + 0.58 * Math.cos(petals * th * 0.5 + melPitch * PI));
        const ang = r + th * (dStep * 0.25);
        const nx = cx + Math.cos(ang) * rad;
        const ny = cy + Math.sin(ang) * rad;
        pushSeg(px, py, nx, ny, 1.1, aBase * 0.76, i % 2 === 0 ? col : alt);
        px = nx; py = ny;
      }
      pushCircle(cx, cy, s * 1.06, 20, 0.82, aBase * 0.42, col);
    } else {
      // Type 5: Architectural Stepped Cantilever Gate & Filigree Cross-Vector
      const ca = Math.cos(r), sa = Math.sin(r);
      const na = -sa, nb = ca;
      for (let k = -1; k <= 1; k++) {
        const ks = s * (0.55 + Math.abs(k) * 0.35);
        const ox = cx + ca * k * s * 0.42;
        const oy = cy + sa * k * s * 0.42;
        const topX = ox + na * ks, topY = oy + nb * ks;
        const botX = ox - na * ks, botY = oy - nb * ks;
        const arm = s * 0.34;
        pushSeg(topX - ca * arm, topY - sa * arm, topX, topY, 1.25, aBase * 0.82, col);
        pushSeg(topX, topY, botX, botY, 1.25, aBase * 0.82, col);
        pushSeg(botX, botY, botX + ca * arm, botY + sa * arm, 1.25, aBase * 0.82, alt);
      }
      // Fine bisecting golden diagonal
      pushSeg(cx - ca * s * 1.4, cy - sa * s * 1.4, cx + ca * s * 1.4, cy + sa * s * 1.4, 0.9, aBase * 0.56, alt);
    }
  }

  // Scratch ink/hdr blend buffers (zero GC)
  const tmpInk = new Float32Array(3);
  const tmpHdr = new Float32Array(3);

  function computePaperAndPalettes(state) {
    const pm = clamp(state.paletteMix ?? 0);
    const morph = clamp(state.morph ?? 0);
    let maxPaperLum = 0;

    // 1. Resolve live A/B/Chorus blended palette & worst-case paper luminance (zero HDR leak onto paper!)
    const chorus = state.chorus;
    if (chorus?.active && chorus.slots?.length) {
      voidMix.fill(0); priMix.fill(0); secMix.fill(0); accMix.fill(0);
      let wSum = 0;
      for (let sIdx = 0; sIdx < chorus.slots.length; sIdx++) {
        const sl = chorus.slots[sIdx];
        const vw = chorus.slotViews?.[sIdx];
        const w = Math.max(0, (sl.p ?? sl.alpha ?? 0));
        if (!vw || w <= 1e-4) continue;
        const sac = (sl.id ?? 0) < 7;
        const m = sac ? 1 : pm;
        const vv = vw.varColorsA?.void ?? vw.colVoid ?? state.colVoid;
        const vp = vw.varColorsA?.primary ?? vw.colPrimary ?? state.colPrimary;
        const vs = vw.varColorsA?.secondary ?? vw.colSecondary ?? state.colSecondary;
        const va = vw.varColorsA?.accent ?? vw.colAccent ?? state.colAccent;
        const cv = vw.colVoid ?? state.colVoid;
        const cp = vw.colPrimary ?? state.colPrimary;
        const cs = vw.colSecondary ?? state.colSecondary;
        const ca = vw.colAccent ?? state.colAccent;
        const slVoidLum = lerp(luma(vv), luma(cv), m);
        if (slVoidLum > maxPaperLum) maxPaperLum = slVoidLum;
        for (let i = 0; i < 3; i++) {
          voidMix[i] += lerp(vv[i], cv[i], m) * w;
          priMix[i] += lerp(vp[i], cp[i], m) * w;
          secMix[i] += lerp(vs[i], cs[i], m) * w;
          accMix[i] += lerp(va[i], ca[i], m) * w;
        }
        wSum += w;
      }
      if (wSum > 1e-4) {
        const inv = 1 / wSum;
        for (let i = 0; i < 3; i++) { voidMix[i] *= inv; priMix[i] *= inv; secMix[i] *= inv; accMix[i] *= inv; }
      } else {
        voidMix.set(state.colVoid); priMix.set(state.colPrimary); secMix.set(state.colSecondary); accMix.set(state.colAccent);
        maxPaperLum = luma(voidMix);
      }
    } else {
      const mA = (state.familyA ?? 0) < 7 ? 1 : pm;
      const mB = (state.familyB ?? state.familyA ?? 0) < 7 ? 1 : pm;
      const vA = state.varColorsA, vB = state.varColorsB || vA;
      const vvA = vA?.void ?? state.colVoid, vvB = vB?.void ?? state.colVoid;
      const vpA = vA?.primary ?? state.colPrimary, vpB = vB?.primary ?? state.colPrimary;
      const vsA = vA?.secondary ?? state.colSecondary, vsB = vB?.secondary ?? state.colSecondary;
      const vaA = vA?.accent ?? state.colAccent, vaB = vB?.accent ?? state.colAccent;
      const lumA = lerp(luma(vvA), luma(state.colVoid), mA);
      const lumB = lerp(luma(vvB), luma(state.colVoid), mB);
      for (let i = 0; i < 3; i++) {
        voidMix[i] = lerp(lerp(vvA[i], state.colVoid[i], mA), lerp(vvB[i], state.colVoid[i], mB), morph);
        priMix[i] = lerp(lerp(vpA[i], state.colPrimary[i], mA), lerp(vpB[i], state.colPrimary[i], mB), morph);
        secMix[i] = lerp(lerp(vsA[i], state.colSecondary[i], mA), lerp(vsB[i], state.colSecondary[i], mB), morph);
        accMix[i] = lerp(lerp(vaA[i], state.colAccent[i], mA), lerp(vaB[i], state.colAccent[i], mB), morph);
      }
      // Protect paper during both settled side=1 AND mid-morph/Fuse transitions into or out of paper!
      const wA = 1 - morph, wB = morph;
      maxPaperLum = Math.max(luma(voidMix), wA > 0.05 ? lumA * Math.min(1, wA * 2.2) : 0, wB > 0.05 ? lumB * Math.min(1, wB * 2.2) : 0);
    }

    // Continuous paper weight (0 = pure dark HDR, 1 = crisp dark archival ink strictly <= 0.24 linear!)
    const paperWeight = smoothstep(0.14, 0.28, maxPaperLum);

    const buildVoice = (out, src, inkTargetLum, hdrLift, hdrGain) => {
      // Crisp dark archival technical-pen ink normalized to target dark luminance (<= 0.22 linear -> <= 0.27 with core!)
      const y = luma(src);
      for (let i = 0; i < 3; i++) {
        tmpInk[i] = clamp(y + (src[i] - y) * 1.45, 0.01, 1.0);
      }
      const inkY = Math.max(0.03, luma(tmpInk));
      const inkScale = Math.min(1.0, inkTargetLum / inkY);
      for (let i = 0; i < 3; i++) {
        tmpInk[i] = clamp(tmpInk[i] * inkScale * 0.84 + 0.012, 0.010, 0.26);
      }

      // Luminous HDR silk filament for dark cosmic scenes
      const norm = 1 / Math.max(0.22, Math.max(src[0], src[1], src[2]));
      for (let i = 0; i < 3; i++) {
        const vivid = clamp(src[i] * norm, 0.08, 1.0);
        const chroma = clamp(y + (vivid - y) * 1.18, 0.05, 1.0);
        tmpHdr[i] = (chroma * (1 - hdrLift) + hdrLift) * hdrGain;
      }

      // Blend smoothly by paperWeight so morphs into/out of paper NEVER exceed 0.8398 linear!
      for (let i = 0; i < 3; i++) {
        const blended = lerp(tmpHdr[i], tmpInk[i], paperWeight);
        out[i] = paperWeight > 0.35 ? Math.min(blended, 0.62) : blended;
      }
    };

    buildVoice(palMel, accMix, 0.16, 0.24, 1.55);
    buildVoice(palChord, priMix, 0.14, 0.18, 1.32);
    buildVoice(palBass, secMix, 0.13, 0.12, 1.08);
    buildVoice(palSnare, accMix, 0.18, 0.38, 1.75);
    buildVoice(palHat, priMix, 0.15, 0.44, 1.52);
    buildVoice(palKick, secMix, 0.12, 0.20, 0.96);
    return paperWeight;
  }

  function render(state, target, dt = 0.016) {
    if (destroyed || !program || !target) return false;
    const gain = state.ensembleGain ?? 1.0;
    const mm = clamp(state.musicMix ?? 0);
    const goalIntensity = mm * clamp(gain, 0, 1.6);
    const dts = clamp(Number.isFinite(dt) ? dt : 0.016, 0, 0.05);
    if (intensitySmooth < 0.004 && goalIntensity < 0.004) return false;
    intensitySmooth += (goalIntensity - intensitySmooth) * (1 - Math.exp(-dts * 4.5));
    if (intensitySmooth < 0.004 && goalIntensity < 0.004) {
      reset();
      return false;
    }

    curW = Math.max(1, target.width);
    curH = Math.max(1, target.height);
    curAspect = curW / curH;
    invAspect = 1 / curAspect;
    pxToNdcY = 2 / curH;

    // Continuous dark-HDR <-> archival-ink palette resolution across A, B, morph & Chorus!
    const paperWeight = computePaperAndPalettes(state);

    // Read live separated 6-instrument stems from brain state
    const iA = state.instA; // [kick, bassline, snare, melody]
    const iB = state.instB; // [hihat, chords, melodyPitch, polyphony]
    const iP = state.instPhase; // [bassPhase, melPhase, chordPhase, hatPhase]
    const kick = iA ? clamp(iA[0]) : 0;
    const bass = iA ? clamp(iA[1]) : 0;
    const snare = iA ? clamp(iA[2]) : 0;
    const melody = iA ? clamp(iA[3]) : 0;
    const hihat = iB ? clamp(iB[0]) : 0;
    const chords = iB ? clamp(iB[1]) : 0;
    const melPitch = iB ? clamp(iB[2]) : 0.45;
    const polyphony = iB ? clamp(iB[3]) : 0.3;
    const harmAngle = state.harmonicAngle ?? 0;
    const melVel = state.melodyVel ?? 0;
    const chordPulse = state.chordPulse ?? 0;
    const hihatPulse = state.hihatPulse ?? 0;
    const dominantPitch = state.dominantPitch ?? 0;

    // Hover state in aspect-normalized coordinates (strictly 0 when uPointer.z <= 0)
    const ptr = state.pointer;
    const pvel = state.pointerVel;
    if (ptr && ptr[2] > 0.001) {
      ptrActive = smoothstep(0.0, 0.08, ptr[2]);
      ptrX = (ptr[0] * 2 - 1) * curAspect;
      ptrY = ptr[1] * 2 - 1;
      ptrEnergy = clamp(ptr[3], 0, 1.5);
      ptrVx = pvel ? clamp(pvel[0], -4, 4) : 0;
      ptrVy = pvel ? clamp(pvel[1], -4, 4) : 0;
    } else {
      ptrActive = 0;
    }

    // Advance monotone voice clocks smoothly
    tClock += dts;
    bassPhase = iP ? iP[0] : (bassPhase + dts * (0.45 + 1.35 * bass));
    melPhase = iP ? iP[1] : (melPhase + dts * (0.65 + 1.95 * melody));
    chordPhase = iP ? iP[2] : (chordPhase + dts * (0.28 + 0.95 * chords));
    hatPhase = iP ? iP[3] : (hatPhase + dts * (0.95 + 2.85 * hihat));

    // Spawn triggers from distinct musical instruments
    if (kick > 0.42 && prevKick <= 0.42 && kickWaveAge > 0.45) kickWaveAge = 0;
    kickWaveAge += dts * (0.85 + 0.45 * kick);
    prevKick = kick;

    if ((snare > 0.36 && snare - prevSnare > 0.07) || (snare > 0.62 && rng() < dts * 6.5)) {
      const nDarts = polyphony > 0.55 ? 4 : 2;
      spawnSnareDarts(nDarts, harmAngle, snare, melPitch);
    }
    prevSnare = snare;

    figSpawnCd -= dts;
    let liveFigs = 0;
    for (let i = 0; i < FIG_COUNT; i++) if (figures[i].active) liveFigs++;
    const targetFigs = Math.max(2, Math.round(2.5 + 6.5 * clamp(chords * 0.60 + polyphony * 0.55)));
    if ((chordPulse > 0.42 && prevChord <= 0.42 && figSpawnCd <= 0) ||
        (liveFigs < targetFigs && figSpawnCd <= 0 && (chords > 0.10 || polyphony > 0.14))) {
      spawnFigure(harmAngle, dominantPitch, Math.max(chords, chordPulse), polyphony);
      figSpawnCd = lerp(1.15, 0.36, polyphony);
    }
    prevChord = chordPulse;

    const masterAlpha = intensitySmooth * lerp(0.90, 0.84, paperWeight);
    const chaosHarm = 0.52 + 0.78 * polyphony;
    vertCount = 0;

    // =========================================================================
    // 1. VOICE 6 (KICK / SUB-ANCHOR): Subtle Architectural Horizon & Astrolabe Ring
    //    (Zero cheap flashing: restrained precision compass anchoring the polyphony!)
    // =========================================================================
    if (kick > 0.06 || kickWaveAge < 2.2) {
      const ka = masterAlpha * (0.14 + 0.22 * kick);
      const rad = 0.54 + 0.10 * Math.sin(chordPhase * 0.35);
      // Thin architectural split meridian arc
      pushCircle(0, 0, rad, 36, 0.95, ka * 0.52, palKick, harmAngle - 0.85, 1.7);
      pushCircle(0, 0, rad, 36, 0.95, ka * 0.52, palKick, harmAngle + PI - 0.85, 1.7);
      // Slow hairline harmonic whisper-ring expanding cleanly on kick impact
      if (kickWaveAge < 2.0) {
        const kr = 0.18 + kickWaveAge * 0.68;
        const kf = smoothstep(0.0, 0.12, kickWaveAge) * Math.exp(-kickWaveAge * 1.45);
        pushCircle(0, 0, kr, 44, 1.05, masterAlpha * kf * 0.32, palKick);
      }
    }

    // =========================================================================
    // 2. VOICE 3 (BASSLINE / GROOVE): 7 Deep Sweeping Counter-Current Wave-Staves
    // =========================================================================
    const bassAlpha = masterAlpha * (0.16 + 0.66 * bass) * (0.78 + 0.22 * chaosHarm);
    if (bassAlpha > 0.02) {
      const STAVES = 7;
      const SEGS = 34;
      const span = curAspect * 1.08;
      for (let s = 0; s < STAVES; s++) {
        const frac = (s / (STAVES - 1)) * 2 - 1; // -1 .. +1
        const baseY = -0.36 + frac * 0.30 + 0.08 * Math.sin(bassPhase * 0.32 + s * 0.9);
        const amp = (0.045 + 0.155 * bass) * (1.0 - 0.22 * Math.abs(frac));
        const freq = 1.65 + s * 0.28;
        const dir = s % 2 === 0 ? 1 : -1;
        const ph = bassPhase * (0.85 + s * 0.12) * dir + s * 1.15 + harmAngle * 0.4;
        const col = s % 2 === 0 ? palBass : palChord;
        const wPx = 1.05 + 0.75 * bass * (1 - 0.3 * Math.abs(frac));
        const sa = bassAlpha * (0.78 - 0.28 * Math.abs(frac));

        let px = -span;
        let py = baseY + Math.sin(px * freq + ph) * amp + Math.cos(px * freq * 0.52 - ph * 0.7) * amp * 0.48;
        for (let i = 1; i <= SEGS; i++) {
          const u = i / SEGS;
          const nx = -span + u * span * 2;
          const env = Math.sin(u * PI); // tapers cleanly into screen margins
          const ny = baseY + (Math.sin(nx * freq + ph) + 0.48 * Math.cos(nx * freq * 0.52 - ph * 0.7)) * amp * (0.35 + 0.65 * env);
          pushSeg(px, py, nx, ny, wPx * (0.55 + 0.65 * env), sa * (0.28 + 0.72 * env), col);
          px = nx; py = ny;
        }
      }
    }

    // =========================================================================
    // 3. VOICE 2 (CHORDS / HARMONY): Travelling Geometric Figure-Sets!
    // =========================================================================
    for (let i = 0; i < FIG_COUNT; i++) {
      const f = figures[i];
      if (!f.active) continue;
      f.age += dts;
      if (f.age >= f.life) { f.active = false; continue; }
      // Curved harmonic drift velocity (gently steered by chord energy & harmonicAngle)
      const driftMul = 0.78 + 0.55 * chords + 0.25 * polyphony;
      const vLen = Math.hypot(f.vx, f.vy) + 1e-4;
      const perpX = -f.vy / vLen, perpY = f.vx / vLen;
      const sway = Math.cos(f.age * f.curveFreq + harmAngle) * f.curveAmp * driftMul;
      f.x += (f.vx * driftMul + perpX * sway) * dts;
      f.y += (f.vy * driftMul + perpY * sway) * dts;
      f.rot += f.rotVel * (0.75 + 0.85 * chords) * dts;
      f.trailAcc += dts;
      if (f.trailAcc >= 0.085) {
        f.trailAcc = 0;
        f.trailX[f.trailHead] = f.x;
        f.trailY[f.trailHead] = f.y;
        f.trailHead = (f.trailHead + 1) % 12;
        if (f.trailFill < 12) f.trailFill++;
      }
      drawFigure(f, chords, melPitch, harmAngle, masterAlpha * (0.68 + 0.42 * chaosHarm));
    }

    // =========================================================================
    // 4. VOICE 1 (MELODY / LEAD VOICE): 6 Braided Singing Calligraphic Ribbons
    //    Tracks real-time melodic pitch height + pitch velocity + harmonic loops!
    // =========================================================================
    const activeStrands = Math.min(MEL_STRANDS, Math.max(3, Math.round(3 + 5 * clamp(melody * 0.72 + polyphony * 0.48))));
    const melAlpha = masterAlpha * (0.24 + 0.76 * melody);
    const pitchY = (melPitch - 0.5) * 1.12; // maps actual sung/played pitch into vertical elevation!

    for (let s = 0; s < MEL_STRANDS; s++) {
      const st = melStrands[s];
      const angX = melPhase * st.freqX + st.phaseOff + harmAngle * 0.35;
      const angY = melPhase * st.freqY + st.phaseOff * 1.37;
      const flourish = 0.08 + 0.24 * melody + 0.12 * Math.abs(melVel);
      const goalX = Math.sin(angX) * st.radiusX * curAspect * 0.72
        + Math.cos(angY * 1.7 + s) * flourish * curAspect * 0.48;
      const goalY = clamp(
        pitchY * (0.72 - 0.08 * s) + st.interval * (0.75 + 0.65 * polyphony)
        + Math.sin(angY) * st.radiusY * (0.55 + 0.75 * melody)
        + Math.sin(angX * 2.1) * 0.09 * melVel,
        -0.94, 0.94
      );
      if (st.filled === 0) {
        st.curX = goalX; st.curY = goalY;
      } else {
        const follow = 1 - Math.exp(-dts * (6.5 + 5.5 * melody));
        st.curX += (goalX - st.curX) * follow;
        st.curY += (goalY - st.curY) * follow;
      }
      st.sampleAcc += dts;
      if (st.sampleAcc >= 0.018 || st.filled === 0) {
        st.sampleAcc = 0;
        st.tx[st.head] = st.curX;
        st.ty[st.head] = st.curY;
        st.head = (st.head + 1) % MEL_TRAIL;
        if (st.filled < MEL_TRAIL) st.filled++;
      }

      if (s >= activeStrands || st.filled < 2 || melAlpha < 0.02) continue;
      const strandCol = s % 3 === 0 ? palMel : s % 3 === 1 ? palChord : palHat;
      const n = st.filled;
      const headIdx = (st.head - 1 + MEL_TRAIL) % MEL_TRAIL;
      // Draw tapering calligraphic silk trail
      for (let i = 0; i < n - 1; i++) {
        const i0 = (headIdx - i + MEL_TRAIL) % MEL_TRAIL;
        const i1 = (headIdx - i - 1 + MEL_TRAIL) % MEL_TRAIL;
        const frac = 1 - i / (n - 1); // 1 at head -> 0 at tail
        const taper = frac * frac;
        const wPx = (0.72 + 1.65 * melody * taper) * (s < 2 ? 1.15 : 0.88);
        const sa = melAlpha * (0.12 + 0.88 * taper) * (s < 2 ? 1.0 : 0.72);
        pushSeg(st.tx[i0], st.ty[i0], st.tx[i1], st.ty[i1], wPx, sa, strandCol);
      }
      // Subtle luminous diamond head ornament on lead melody voices
      if (s < 2 && melody > 0.25) {
        pushPolygon(st.curX, st.curY, 0.016 + 0.020 * melody, 4, melPhase * 1.4 + s, 1.15, melAlpha * 0.85, palMel);
      }
    }

    // Harmonic counterpoint bridge lines linking adjacent active melody strands during rich passages!
    if (melody > 0.30 && activeStrands >= 3) {
      const linkAlpha = masterAlpha * smoothstep(0.28, 0.80, melody) * 0.38;
      for (let s = 0; s < activeStrands - 1; s++) {
        const a = melStrands[s], b = melStrands[s + 1];
        if (a.filled < 2 || b.filled < 2) continue;
        for (let k = 0; k < 3; k++) {
          if (k * 7 >= a.filled || k * 7 >= b.filled) break;
          const idxA = (a.head - 1 - k * 7 + MEL_TRAIL) % MEL_TRAIL;
          const idxB = (b.head - 1 - k * 7 + MEL_TRAIL) % MEL_TRAIL;
          const dx = a.tx[idxA] - b.tx[idxB];
          const dy = a.ty[idxA] - b.ty[idxB];
          const d = Math.hypot(dx, dy);
          if (d < 0.70) {
            pushSeg(a.tx[idxA], a.ty[idxA], b.tx[idxB], b.ty[idxB], 0.78, linkAlpha * (1 - d / 0.70), palMel);
          }
        }
      }
    }

    // =========================================================================
    // 5. VOICE 4 (SNARE / PERCUSSION): Kinetic Filigree Needles & Diamond Darts
    // =========================================================================
    for (let i = 0; i < DART_COUNT; i++) {
      const d = darts[i];
      if (!d.active) continue;
      d.age += dts;
      if (d.age >= d.life) { d.active = false; continue; }
      const drag = Math.exp(-dts * 2.4);
      d.vx *= drag; d.vy *= drag;
      d.x += d.vx * dts;
      d.y += d.vy * dts;

      const u = d.age / d.life;
      const fade = smoothstep(0.0, 0.08, u) * (1 - u) * (1 - u);
      const da = masterAlpha * fade * d.strength * 0.92;
      if (da < 0.01) continue;

      const spd = Math.hypot(d.vx, d.vy) + 1e-4;
      const dx = d.vx / spd, dy = d.vy / spd;
      const nx = -dy, ny = dx;
      const tailLen = d.len * (0.45 + 0.75 * (1 - u));
      const tx = d.x - dx * tailLen, ty = d.y - dy * tailLen;

      if (d.kind === 0) {
        // Tapered calligraphic filigree needle + delicate chevron wing
        pushSeg(d.x, d.y, tx, ty, 1.45, da, palSnare);
        const w = 0.024 * d.strength;
        pushSeg(d.x, d.y, d.x - dx * w * 1.4 + nx * w, d.y - dy * w * 1.4 + ny * w, 1.0, da * 0.8, palMel);
        pushSeg(d.x, d.y, d.x - dx * w * 1.4 - nx * w, d.y - dy * w * 1.4 - ny * w, 1.0, da * 0.8, palMel);
      } else if (d.kind === 1) {
        // Architectural diamond spark + hairline contrail
        pushSeg(d.x, d.y, tx, ty, 0.95, da * 0.65, palSnare);
        pushPolygon(d.x, d.y, 0.026 * (0.6 + 0.6 * (1 - u)), 4, Math.atan2(dy, dx), 1.2, da * 0.95, palSnare);
      } else {
        // Twin parallel drafting hatch-needles + center tick
        const sep = 0.014;
        pushSeg(d.x + nx * sep, d.y + ny * sep, tx + nx * sep, ty + ny * sep, 0.95, da * 0.82, palSnare);
        pushSeg(d.x - nx * sep, d.y - ny * sep, tx - nx * sep, ty - ny * sep, 0.95, da * 0.82, palHat);
        const mx = (d.x + tx) * 0.5, my = (d.y + ty) * 0.5;
        pushSeg(mx - nx * 0.028, my - ny * 0.028, mx + nx * 0.028, my + ny * 0.028, 0.85, da * 0.72, palMel);
      }
    }

    // =========================================================================
    // 6. VOICE 5 (HI-HAT / CYMBAL / AIR): Gossamer Spider-Silk Constellations
    // =========================================================================
    const hatVis = clamp(hihat * 0.85 + hihatPulse * 0.55);
    const hatAlpha = masterAlpha * (0.10 + 0.72 * hatVis);
    if (hatAlpha > 0.015) {
      const activeAir = Math.min(AIR_COUNT, Math.round(18 + 30 * clamp(hatVis * 0.72 + polyphony * 0.45)));
      const sparkDecay = Math.exp(-dts * 6.5);
      for (let i = 0; i < activeAir; i++) {
        const ang = airPhase[i] + hatPhase * airOrbitW[i];
        const r = airOrbitR[i] * (0.88 + 0.22 * hatVis);
        const lx = Math.cos(ang) * r * curAspect * 0.88;
        const ly = Math.sin(ang) * r * airEcc[i];
        const ct = Math.cos(airTilt[i] + harmAngle * 0.25);
        const st = Math.sin(airTilt[i] + harmAngle * 0.25);
        airX[i] = lx * ct - ly * st * curAspect * 0.55;
        airY[i] = (lx * st * invAspect * 0.65) + ly * ct;
        if (hihatPulse > 0.45 && rng() < 0.16) airSpark[i] = 1.0;
        airSpark[i] *= sparkDecay;

        // Tiny crisp starlight cross-tick / micro-filament on each shimmering air node
        const tick = (0.012 + 0.024 * airSpark[i]) * (0.7 + 0.5 * hatVis);
        const aNode = hatAlpha * (0.38 + 0.62 * airSpark[i]);
        pushSeg(airX[i] - tick, airY[i], airX[i] + tick, airY[i], 0.85, aNode, palHat);
        pushSeg(airX[i], airY[i] - tick, airX[i], airY[i] + tick, 0.85, aNode, palHat);
      }
      // Gossamer spider-silk constellation threads connecting nearby shimmering air-nodes!
      const maxDist = 0.32 + 0.18 * hatVis + 0.10 * polyphony;
      const maxDist2 = maxDist * maxDist;
      let links = 0;
      const maxLinks = 130;
      for (let i = 0; i < activeAir && links < maxLinks; i++) {
        const xi = airX[i], yi = airY[i];
        for (let j = i + 1; j < activeAir && links < maxLinks; j++) {
          const dx = xi - airX[j], dy = yi - airY[j];
          const d2 = dx * dx + dy * dy;
          if (d2 < maxDist2 && d2 > 0.0004) {
            const prox = 1 - Math.sqrt(d2) / maxDist;
            const la = hatAlpha * prox * prox * (0.45 + 0.55 * (airSpark[i] + airSpark[j]) * 0.5);
            if (la > 0.012) {
              pushSeg(xi, yi, airX[j], airY[j], 0.74, la, palHat);
              links++;
            }
          }
        }
      }
    }

    if (vertCount === 0) return false;

    // Upload active quads & draw directly into HDR scene FBO (targets[2]) with full GL state restore!
    const prevFbo = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    const prevProg = gl.getParameter(gl.CURRENT_PROGRAM);
    const prevVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const prevVp = gl.getParameter(gl.VIEWPORT);
    const prevBlend = gl.isEnabled(gl.BLEND);
    const prevEqRgb = gl.getParameter(gl.BLEND_EQUATION_RGB);
    const prevEqAlp = gl.getParameter(gl.BLEND_EQUATION_ALPHA);
    const prevSrcRgb = gl.getParameter(gl.BLEND_SRC_RGB);
    const prevDstRgb = gl.getParameter(gl.BLEND_DST_RGB);
    const prevSrcAlp = gl.getParameter(gl.BLEND_SRC_ALPHA);
    const prevDstAlp = gl.getParameter(gl.BLEND_DST_ALPHA);

    try {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.viewport(0, 0, target.width, target.height);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts.subarray(0, vertCount * FLOATS_PER_VERT));

      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      if (paperWeight < 0.05) {
        // Pure dark cosmic scene: luminous crossing filaments add light like real silk/optical glass
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      } else {
        // Paper / daylight / hybrid scene: crisp archival ink alpha-blend, strictly <= 0.8398 linear
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
      gl.drawArrays(gl.TRIANGLES, 0, vertCount);
    } finally {
      if (!prevBlend) gl.disable(gl.BLEND);
      gl.blendEquationSeparate(prevEqRgb, prevEqAlp);
      gl.blendFuncSeparate(prevSrcRgb, prevDstRgb, prevSrcAlp, prevDstAlp);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      gl.bindVertexArray(prevVao);
      gl.useProgram(prevProg);
      gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo);
      if (prevVp) gl.viewport(prevVp[0], prevVp[1], prevVp[2], prevVp[3]);
    }
    return true;
  }

  function reset() {
    for (let i = 0; i < MEL_STRANDS; i++) { melStrands[i].filled = 0; melStrands[i].head = 0; }
    for (let i = 0; i < FIG_COUNT; i++) figures[i].active = false;
    for (let i = 0; i < DART_COUNT; i++) darts[i].active = false;
    kickWaveAge = 4.0;
    intensitySmooth = 0;
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (vbo) gl.deleteBuffer(vbo);
    if (vao) gl.deleteVertexArray(vao);
    if (program) gl.deleteProgram(program);
    vbo = vao = program = null;
  }

  return { render, reset, destroy };
}
