(() => {
// === yantras-kern.js ===
const { MAX_SEGS, MAX_CIRS, YANTRAS, maakBuffer, bouwYantra, bouwSynapsen, bouwDuoprisma, morphYantras } = (() => {
// Alle 24 levende hoogdimensionale 2D-yantras (geextraheerd uit yantras_24_live.html)
// Met ondersteuning voor dual-channel superpositie, rotatie, schaal, synaptische koppeling en latent morphing.
  const PI = Math.PI;
  const TAU = 2 * PI;
  const PHI = (1 + Math.sqrt(5)) * 0.5;
  const SQRT2 = Math.sqrt(2);
  const SQRT3 = Math.sqrt(3);
  const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37];

  function uClock(idx1, t) {
    return 0.20 * Math.sqrt(PRIMES[idx1 - 1]) * t;
  }
  function sm(a, b, x) {
    const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  }
  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { const r = a % b; a = b; b = r; }
    return a;
  }

  // Reusable primitive buffers (zero per-frame GC churn!)
const MAX_SEGS = 12000;
const MAX_CIRS = 8000;
let _targetSeg = new Float32Array(MAX_SEGS * 5);
let _targetCir = new Float32Array(MAX_CIRS * 4);
let segCount = 0;
let cirCount = 0;
let _rotC = 1, _rotS = 0, _scale = 1, _wMul = 1;
function maakBuffer() {
  return { segBuf: new Float32Array(MAX_SEGS * 5), cirBuf: new Float32Array(MAX_CIRS * 4), segCount: 0, cirCount: 0 };
}
function resetPrims() { segCount = 0; cirCount = 0; }
function addSeg(x1, y1, x2, y2, w) {
  if (segCount >= MAX_SEGS) return;
  if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) return;
  const rx1 = (x1 * _rotC - y1 * _rotS) * _scale;
  const ry1 = (x1 * _rotS + y1 * _rotC) * _scale;
  const rx2 = (x2 * _rotC - y2 * _rotS) * _scale;
  const ry2 = (x2 * _rotS + y2 * _rotC) * _scale;
  const i = segCount * 5;
  _targetSeg[i] = rx1; _targetSeg[i + 1] = ry1; _targetSeg[i + 2] = rx2; _targetSeg[i + 3] = ry2; _targetSeg[i + 4] = w * _wMul;
  segCount++;
}
function addCir(cx, cy, r, w) {
  if (cirCount >= MAX_CIRS || r <= 0 || !Number.isFinite(r) || !Number.isFinite(cx) || !Number.isFinite(cy)) return;
  if (r > 5.5) {
    const dist = Math.hypot(cx, cy);
    if (Math.abs(dist - r) > 1.8) return;
    const nx = cx / dist, ny = cy / dist;
    const d = dist - r;
    const px = d * nx, py = d * ny;
    const tx = -ny, ty = nx;
    addSeg(px - 2.2 * tx, py - 2.2 * ty, px + 2.2 * tx, py + 2.2 * ty, w);
    return;
  }
  const rcx = (cx * _rotC - cy * _rotS) * _scale;
  const rcy = (cx * _rotS + cy * _rotC) * _scale;
  const i = cirCount * 4;
  _targetCir[i] = rcx; _targetCir[i + 1] = rcy; _targetCir[i + 2] = r * _scale; _targetCir[i + 3] = w * _wMul;
  cirCount++;
}

  function clipLineBox(a, b, c, lim) {
    const pts = [];
    if (Math.abs(b) > 1e-12) {
      for (const x of [-lim, lim]) {
        const y = -(a * x + c) / b;
        if (y >= -lim - 1e-7 && y <= lim + 1e-7) pts.push([x, Math.max(-lim, Math.min(lim, y))]);
      }
    }
    if (Math.abs(a) > 1e-12) {
      for (const y of [-lim, lim]) {
        const x = -(b * y + c) / a;
        if (x >= -lim - 1e-7 && x <= lim + 1e-7) pts.push([Math.max(-lim, Math.min(lim, x)), y]);
      }
    }
    const uniq = [];
    for (const p of pts) {
      if (!uniq.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-5)) uniq.push(p);
    }
    return uniq.length >= 2 ? [uniq[0][0], uniq[0][1], uniq[1][0], uniq[1][1]] : null;
  }

  // Quaternion helpers
  function qMul(a, b) {
    return [
      a[0]*b[0] - a[1]*b[1] - a[2]*b[2] - a[3]*b[3],
      a[0]*b[1] + a[1]*b[0] + a[2]*b[3] - a[3]*b[2],
      a[0]*b[2] - a[1]*b[3] + a[2]*b[0] + a[3]*b[1],
      a[0]*b[3] + a[1]*b[2] - a[2]*b[1] + a[3]*b[0]
    ];
  }
  function qExp(ax, ay, az, ang) {
    const s = Math.sin(ang), c = Math.cos(ang);
    return [c, ax * s, ay * s, az * s];
  }
  const INV_SQRT18 = 1 / Math.sqrt(18);
  function projD(q) {
    return [
      0.96 * (q[0] + 2 * q[1] + 2 * q[2]) / 3,
      0.96 * (2 * q[0] - 2 * q[1] + q[2] + 3 * q[3]) * INV_SQRT18
    ];
  }

  // =========================================================================
  // PRECOMPUTATIONS (lazy-cached on first use for instant page load!)
  // =========================================================================

  // #2 Nadering analytic P(x)
  const KEPLER_K = 0.1149420448532962;
  const NADERING_COS3 = new Float64Array(64);
  for (let k = 0; k < 64; k++) NADERING_COS3[k] = Math.cos(PI / (3 + k));
  const NADERING_PSI = new Float64Array(66);
  NADERING_PSI[2] = PI / 2 + PI / 3; // clockwise variant aligned with upright triangle P3 at pi/2
  NADERING_PSI[3] = PI / 2;
  for (let n = 4; n < 66; n++) NADERING_PSI[n] = NADERING_PSI[n - 1] - PI / (n - 1);

  function naderingP(x) {
    let prod = 1.0;
    for (let k = 0; k < 64; k++) {
      prod *= NADERING_COS3[k] / Math.cos(PI / (x + k));
    }
    return prod * Math.exp((PI * PI * 0.5) * (1 / (x + 63.5) - 1 / 66.5));
  }

  // #4 Alspiegel generators (8 kissing rings at 2a*(u,v))
  const ALS_A = 0.255;
  const ALS_GENS = [];
  for (let u = -1; u <= 1; u++) {
    for (let v = -1; v <= 1; v++) {
      if (u === 0 && v === 0) continue;
      ALS_GENS.push({ cx: 2 * u, cy: 2 * v, c2: 4 * (u * u + v * v), q: 4 * (u * u + v * v) - 1 });
    }
  }
  function invertIntCircle(c, g) {
    const b2 = c.q - 2 * (g.cx * c.vx + g.cy * c.vy) + g.c2 * c.b;
    const vx2 = c.vx + g.cx * (b2 - c.b);
    const vy2 = c.vy + g.cy * (b2 - c.b);
    const q2 = g.c2 * b2 + 2 * (g.cx * (c.vx - c.b * g.cx) + g.cy * (c.vy - c.b * g.cy)) + c.b;
    return { b: b2, vx: vx2, vy: vy2, q: q2 };
  }

  // #8 Parelsnede lazy 3D Soddy sphere cache
  let soddyCache = null;
  function getSoddySpheres() {
    if (soddyCache) return soddyCache;
    const start = [
      [-1, 0, 0, 0, 1],
      [2, 0, 0, 1, 0],
      [2, 0, 0, -1, 0],
      [3, 2, 0, 0, 1],
      [3, 1, 1, 0, 1]
    ];
    const cmp = (a, b) => a[0]-b[0] || a[1]-b[1] || a[2]-b[2] || a[3]-b[3] || a[4]-b[4];
    const qKey = q => q.map(s => s.join(',')).join('|');
    const sKey = s => s.join(',');
    const visitedQ = new Set();
    const visitedS = new Set();
    const spheres = [];
    const queue = [];

    start.sort(cmp);
    visitedQ.add(qKey(start));
    for (const s of start) { visitedS.add(sKey(s)); spheres.push(s); }
    queue.push(start);

    const MAX_B = 115;
    let head = 0;
    while (head < queue.length) {
      const quint = queue[head++];
      const sum = [0, 0, 0, 0, 0];
      for (let j = 0; j < 5; j++) for (let k = 0; k < 5; k++) sum[k] += quint[j][k];
      for (let i = 0; i < 5; i++) {
        const ns = [
          sum[0] - 2 * quint[i][0],
          sum[1] - 2 * quint[i][1],
          sum[2] - 2 * quint[i][2],
          sum[3] - 2 * quint[i][3],
          sum[4] - 2 * quint[i][4]
        ];
        if (ns[0] >= quint[i][0] && ns[0] <= MAX_B) {
          const nq = quint.slice();
          nq[i] = ns;
          nq.sort(cmp);
          const kq = qKey(nq);
          if (!visitedQ.has(kq)) {
            visitedQ.add(kq);
            const ks = sKey(ns);
            if (!visitedS.has(ks)) { visitedS.add(ks); spheres.push(ns); }
            queue.push(nq);
          }
        }
      }
    }
    const packed = new Float32Array(spheres.length * 5);
    for (let i = 0; i < spheres.length; i++) {
      const s = spheres[i];
      packed[i*5] = s[0];
      packed[i*5+1] = s[1];
      packed[i*5+2] = SQRT3 * s[2];
      packed[i*5+3] = s[3];
      packed[i*5+4] = s[4];
    }
    soddyCache = packed;
    return soddyCache;
  }

  // #13 Guldendrift lazy {5,4} geodesic cache
  let guldenCache = null;
  function getGuldenGeodesics() {
    if (guldenCache) return guldenCache;
    const sphi = Math.sqrt(PHI);
    const rDiag2 = Math.sqrt(5) - 2;
    const cDiag = Math.sqrt(2 / PHI) * Math.cos(PI / 4);
    function refl(m, zx, zy) {
      if (m === 0) return [zx, -zy];
      if (m === 1) return [-zx, zy];
      if (m === 2) {
        const dx = zx - sphi, dy = zy, s = (1 / PHI) / (dx*dx + dy*dy);
        return [sphi + dx * s, dy * s];
      }
      if (m === 3) {
        const dx = zx, dy = zy - sphi, s = (1 / PHI) / (dx*dx + dy*dy);
        return [dx * s, sphi + dy * s];
      }
      const dx = zx - cDiag, dy = zy - cDiag, s = rDiag2 / (dx*dx + dy*dy);
      return [cDiag + dx * s, cDiag + dy * s];
    }
    const normPair = (a, b) => {
      a = ((a % TAU) + TAU) % TAU;
      b = ((b % TAU) + TAU) % TAU;
      return a <= b ? [a, b] : [b, a];
    };
    const geodRad = (a, b) => {
      let diff = Math.abs(b - a);
      if (diff > PI) diff = TAU - diff;
      const d = 0.5 * diff;
      return Math.abs(PI * 0.5 - d) < 1e-6 ? 1e9 : Math.tan(d);
    };
    const kOf = (a, b) => Math.round(a * 1e5) + '_' + Math.round(b * 1e5);
    const thAx = Math.acos(1 / sphi);
    const thD = Math.acos(Math.sqrt(PHI * 0.5));
    const seeds = [
      normPair(0, PI),
      normPair(PI * 0.5, 1.5 * PI),
      normPair(-thAx, thAx),
      normPair(PI * 0.5 - thAx, PI * 0.5 + thAx),
      normPair(PI * 0.25 - thD, PI * 0.25 + thD)
    ];
    const seen = new Set();
    const out = [];
    const queue = [];
    for (const s of seeds) {
      const k = kOf(s[0], s[1]);
      if (!seen.has(k)) { seen.add(k); out.push(s); queue.push(s); }
    }
    let head = 0;
    while (head < queue.length) {
      const [a, b] = queue[head++];
      const zax = Math.cos(a), zay = Math.sin(a), zbx = Math.cos(b), zby = Math.sin(b);
      for (let m = 0; m < 5; m++) {
        const [a2x, a2y] = refl(m, zax, zay);
        const [b2x, b2y] = refl(m, zbx, zby);
        const p = normPair(Math.atan2(a2y, a2x), Math.atan2(b2y, b2x));
        if (geodRad(p[0], p[1]) >= 0.005) {
          const k = kOf(p[0], p[1]);
          if (!seen.has(k)) { seen.add(k); out.push(p); queue.push(p); }
        }
      }
    }
    guldenCache = out;
    return guldenCache;
  }

  // #15 E8 Dertigkroon lazy cache
  let e8Cache = null;
  function getE8() {
    if (e8Cache) return e8Cache;
    const roots = [];
    for (let i = 0; i < 8; i++) {
      for (let j = i + 1; j < 8; j++) {
        for (const si of [-1, 1]) for (const sj of [-1, 1]) {
          const v = [0,0,0,0,0,0,0,0]; v[i] = si; v[j] = sj; roots.push(v);
        }
      }
    }
    for (let mask = 0; mask < 256; mask++) {
      let bits = 0; for (let i = 0; i < 8; i++) if ((mask >> i) & 1) bits++;
      if (bits % 2 === 0) {
        const v = new Array(8);
        for (let i = 0; i < 8; i++) v[i] = ((mask >> i) & 1) ? -0.5 : 0.5;
        roots.push(v);
      }
    }
    const b = [
      [0.5,-0.5,-0.5,-0.5,-0.5,-0.5,-0.5,0.5],
      [1,1,0,0,0,0,0,0],
      [-1,1,0,0,0,0,0,0],
      [0,-1,1,0,0,0,0,0],
      [0,0,-1,1,0,0,0,0],
      [0,0,0,-1,1,0,0,0],
      [0,0,0,0,-1,1,0,0],
      [0,0,0,0,0,-1,1,0]
    ];
    const dot8 = (x, y) => x[0]*y[0]+x[1]*y[1]+x[2]*y[2]+x[3]*y[3]+x[4]*y[4]+x[5]*y[5]+x[6]*y[6]+x[7]*y[7];
    const applyC = x => {
      const y = x.slice();
      for (let r = 7; r >= 0; r--) {
        const d = dot8(y, b[r]);
        for (let i = 0; i < 8; i++) y[i] -= d * b[r][i];
      }
      return y;
    };
    const dirs = [];
    let cur = b[0].slice();
    for (let k = 0; k < 30; k++) { dirs.push(cur); cur = applyC(cur); }
    const edges = [];
    for (let i = 0; i < 240; i++) {
      for (let j = i + 1; j < 240; j++) {
        let n2 = 0;
        const diff = new Array(8);
        for (let k = 0; k < 8; k++) { diff[k] = roots[i][k] - roots[j][k]; n2 += diff[k]*diff[k]; }
        if (Math.abs(n2 - 2) < 1e-6) {
          for (let d = 0; d < 30; d++) {
            let ok = true;
            for (let k = 0; k < 8; k++) if (Math.abs(diff[k] - dirs[d][k]) > 1e-6) { ok = false; break; }
            if (ok) { edges.push(i, j); break; }
          }
        }
      }
    }
    const ms = [1, 7, 11, 13];
    const planes = [];
    for (const m of ms) {
      const alpha = TAU * m / 30;
      let am = null;
      for (let ei = 0; ei < 8; ei++) {
        const v = [0,0,0,0,0,0,0,0]; v[ei] = 1;
        const sum = [0,0,0,0,0,0,0,0];
        let ck = v;
        for (let k = 0; k < 30; k++) {
          const w = Math.cos(k * alpha) / 15;
          for (let c = 0; c < 8; c++) sum[c] += w * ck[c];
          ck = applyC(ck);
        }
        const norm = Math.sqrt(dot8(sum, sum));
        if (norm > 1e-9) { am = sum.map(z => z / norm); break; }
      }
      const cam = applyC(am);
      const s = Math.sin(alpha), c = Math.cos(alpha);
      const bm = cam.map((val, i) => (val - c * am[i]) / s);
      planes.push([am, bm]);
    }
    // Precompute z_m for all 240 roots -> 4*2 floats per root
    const zTable = new Float32Array(240 * 8);
    for (let i = 0; i < 240; i++) {
      for (let j = 0; j < 4; j++) {
        zTable[i*8 + j*2] = dot8(roots[i], planes[j][0]);
        zTable[i*8 + j*2 + 1] = dot8(roots[i], planes[j][1]);
      }
    }
    e8Cache = { zTable, edges: new Uint16Array(edges) };
    return e8Cache;
  }

  // #16 H4 600-cell lazy cache
  let h4Cache = null;
  function getH4() {
    if (h4Cache) return h4Cache;
    const invPhi = 1 / PHI;
    const verts = [];
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const q = [0,0,0,0]; q[i] = s; verts.push(q); }
    for (let m = 0; m < 16; m++) verts.push([ (m&1)?-0.5:0.5, (m&2)?-0.5:0.5, (m&4)?-0.5:0.5, (m&8)?-0.5:0.5 ]);
    const evenPerms = [
      [0,1,2,3],[0,2,3,1],[0,3,1,2],[1,0,3,2],[1,2,0,3],[1,3,2,0],
      [2,0,1,3],[2,1,3,0],[2,3,0,1],[3,0,2,1],[3,1,0,2],[3,2,1,0]
    ];
    const vals = [PHI*0.5, 0.5, invPhi*0.5, 0];
    for (const p of evenPerms) {
      for (let m = 0; m < 8; m++) {
        const q = [0,0,0,0]; let bit = 0;
        for (let pos = 0; pos < 4; pos++) {
          const v = vals[p[pos]];
          if (v !== 0) { q[pos] = ((m >> bit) & 1) ? -v : v; bit++; }
        }
        verts.push(q);
      }
    }
    const edges = [];
    const target = PHI * 0.5;
    for (let i = 0; i < 120; i++) for (let j = i + 1; j < 120; j++) {
      const dot = verts[i][0]*verts[j][0]+verts[i][1]*verts[j][1]+verts[i][2]*verts[j][2]+verts[i][3]*verts[j][3];
      if (Math.abs(dot - target) < 1e-9) edges.push(i, j);
    }
    h4Cache = { verts, edges: new Uint16Array(edges) };
    return h4Cache;
  }

  // #17 F4 24-cell + dual lazy cache
  let f4Cache = null;
  function getF4() {
    if (f4Cache) return f4Cache;
    const A = [], B = [];
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const q = [0,0,0,0]; q[i] = s; A.push(q); }
    for (let m = 0; m < 16; m++) A.push([(m&1)?-0.5:0.5, (m&2)?-0.5:0.5, (m&4)?-0.5:0.5, (m&8)?-0.5:0.5]);
    const s2 = 1 / SQRT2;
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      for (const si of [-s2, s2]) for (const sj of [-s2, s2]) {
        const q = [0,0,0,0]; q[i] = si; q[j] = sj; B.push(q);
      }
    }
    const dot4 = (x, y) => x[0]*y[0]+x[1]*y[1]+x[2]*y[2]+x[3]*y[3];
    const edgesA = [], edgesB = [], rays = [];
    for (let i = 0; i < 24; i++) for (let j = i + 1; j < 24; j++) {
      if (Math.abs(dot4(A[i], A[j]) - 0.5) < 1e-9) edgesA.push(i, j);
      if (Math.abs(dot4(B[i], B[j]) - 0.5) < 1e-9) edgesB.push(i, j);
    }
    for (let i = 0; i < 24; i++) for (let j = i + 1; j < 24; j++) {
      if (Math.abs(dot4(A[i], A[j]) - 0.5) < 1e-9) {
        for (let k = j + 1; k < 24; k++) {
          if (Math.abs(dot4(A[i], A[k]) - 0.5) < 1e-9 && Math.abs(dot4(A[j], A[k]) - 0.5) < 1e-9) {
            rays.push([(A[i][0]+A[j][0]+A[k][0])/3, (A[i][1]+A[j][1]+A[k][1])/3, (A[i][2]+A[j][2]+A[k][2])/3, (A[i][3]+A[j][3]+A[k][3])/3]);
          }
        }
      }
    }
    f4Cache = { A, B, edgesA, edgesB, rays };
    return f4Cache;
  }

  // #10 Einderkeer normals
  const EINDER_NORMALS = (() => {
    const ip = 1 / PHI, list = [];
    list.push([[1,0,0], 1.0], [[0,1,0], 1.0], [[0,0,1], 1.0]);
    for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
      list.push([[1, s1*ip, s2*PHI], 1.0], [[s2*PHI, 1, s1*ip], 1.0], [[s1*ip, s2*PHI, 1], 1.0]);
    }
    list.push([[1,1,1], 0.6], [[1,1,-1], 0.6], [[1,-1,1], 0.6], [[-1,1,1], 0.6]);
    for (const s of [-1, 1]) {
      list.push([[s*ip, 0, PHI], 0.6], [[PHI, s*ip, 0], 0.6], [[0, PHI, s*ip], 0.6]);
      list.push([[0, s, PHI], 0.8], [[PHI, 0, s], 0.8], [[s, PHI, 0], 0.8]);
    }
    const d = Math.hypot(1, PHI);
    const B = [[1,0,0], [0, PHI/d, -1/d], [0, 1/d, PHI/d]];
    return list.map(([n, w]) => {
      const nl = Math.hypot(n[0], n[1], n[2]);
      const u = [n[0]/nl, n[1]/nl, n[2]/nl];
      return [
        B[0][0]*u[0]+B[0][1]*u[1]+B[0][2]*u[2],
        B[1][0]*u[0]+B[1][1]*u[1]+B[1][2]*u[2],
        B[2][0]*u[0]+B[2][1]*u[1]+B[2][2]*u[2],
        w
      ];
    });
  })();

  // #24 Jacobi 4x4 symmetric eigenvalues
  const H4_MAT = new Float64Array(16);
  const H4_VALS = new Float64Array(4);
  function eigvals4x4() {
    for (let iter = 0; iter < 18; iter++) {
      let p = 0, q = 1, maxV = 0;
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
        const av = Math.abs(H4_MAT[i*4+j]);
        if (av > maxV) { maxV = av; p = i; q = j; }
      }
      if (maxV < 1e-11) break;
      const app = H4_MAT[p*4+p], aqq = H4_MAT[q*4+q], apq = H4_MAT[p*4+q];
      const tau = (aqq - app) / (2 * apq);
      const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau*tau)) : -1 / (-tau + Math.sqrt(1 + tau*tau));
      const c = 1 / Math.sqrt(1 + t*t), s = t * c;
      for (let r = 0; r < 4; r++) {
        if (r !== p && r !== q) {
          const arp = H4_MAT[r*4+p], arq = H4_MAT[r*4+q];
          H4_MAT[r*4+p] = H4_MAT[p*4+r] = c * arp - s * arq;
          H4_MAT[r*4+q] = H4_MAT[q*4+r] = s * arp + c * arq;
        }
      }
      H4_MAT[p*4+p] = app - t * apq;
      H4_MAT[q*4+q] = aqq + t * apq;
      H4_MAT[p*4+q] = H4_MAT[q*4+p] = 0;
    }
    H4_VALS[0] = H4_MAT[0]; H4_VALS[1] = H4_MAT[5]; H4_VALS[2] = H4_MAT[10]; H4_VALS[3] = H4_MAT[15];
    // Insertion sort 4 items
    for (let i = 1; i < 4; i++) {
      const v = H4_VALS[i]; let j = i - 1;
      while (j >= 0 && H4_VALS[j] > v) { H4_VALS[j+1] = H4_VALS[j]; j--; }
      H4_VALS[j+1] = v;
    }
  }

  // Interactive λ drag state for #14 Drakenroos
  let drakenManual = false;
  let drakenLambda = { x: Math.cos(PI / 9), y: Math.sin(PI / 9) };

  // =========================================================================
  // ALL 24 YANTRAS
  // =========================================================================
  const YANTRAS = [
    {
      id: 1, name: 'Keerwater', dim: 'T⁴ ⊂ ℝ⁸', author: 'Astra & Fable', group: 'Oer-vier',
      desc: '180 kaarsrechte, starre draden van exact gelijke lengte. Vier irrationele fasen op een 4-torus in ℝ⁸ laten de gebogen negenpuntige lichtster splitsen en vloeien terwijl geen enkele draad ooit buigt.',
      build(t) {
        const b = Math.pow(Math.sin(PI * t / 20), 2);
        const u3 = 0.20 * Math.sqrt(2) * t;
        const u5 = 0.20 * Math.sqrt(3) * t;
        const u7 = 0.20 * Math.sqrt(5) * t;
        const u9 = 0.20 * Math.sqrt(7) * t;
        const a3 = 0.27 * Math.sin(u3), a5 = 0.15 * Math.sin(u5), a7 = 0.11 * Math.sin(u7), a9 = 0.42 * Math.cos(u9);
        const ms = [3, 5, 7, 9], as = [a3, a5, a7, a9], us = [u3, u5, u7, u9];
        function evalG(th) {
          // Original plate h0(th) = 1 + cos^3(3*(th - pi/2))/39
          const t0 = th - PI * 0.5;
          const u0 = Math.cos(3 * t0);
          const g0 = (u0 * u0 * u0) / 39;
          const dg0 = -9 * u0 * u0 * Math.sin(3 * t0) / 39;
          let g1 = 0, dg1 = 0;
          for (let k = 0; k < 4; k++) {
            const m = ms[k], c = as[k] / (1 - m * m), ph = m * th + us[k];
            g1 += c * Math.cos(ph);
            dg1 -= c * m * Math.sin(ph);
          }
          return [(1 - b) * g0 + b * g1, (1 - b) * dg0 + b * dg1];
        }
        const dx = evalG(0)[0], dy = evalG(PI * 0.5)[0];
        const sc = 0.94;
        for (let j = 0; j < 180; j++) {
          const th = PI * j / 180 + PI * 0.5;
          const [g, dg] = evalG(th);
          const nx = Math.cos(th), ny = Math.sin(th), vx = -ny, vy = nx;
          const ax = ((g + 1) * nx + dg * vx - dx) * sc;
          const ay = ((g + 1) * ny + dg * vy - dy) * sc;
          const bx = ((g - 1) * nx + dg * vx - dx) * sc;
          const by = ((g - 1) * ny + dg * vy - dy) * sc;
          addSeg(ax, ay, bx, by, 0.72);
        }
      }
    },
    {
      id: 2, name: 'Nadering', dim: 'Continuüm ∞D', author: 'Fable & Astra', group: 'Oer-vier',
      desc: 'Het aantal zijden wordt een reëel getal via de analytische Gamma-wet P(x+1) = cos(π/x)·P(x). Niets draait: elke veelhoek groeit een nieuwe hoek op de gouden draad en zakt naar binnen rond de onaangeraakte Kepler-Bouwkamp-pupil.',
      build(t) {
        const sc = 0.94;
        const tau = ((t / 8) % 1 + 1) % 1;
        // Fixed inner golden iris glow + Kepler-Bouwkamp boundary K
        addCir(0, 0, KEPLER_K * sc, 1.35);
        addCir(0, 0, (KEPLER_K + 0.004) * sc, 0.75);
        addCir(0, 0, (KEPLER_K + 0.009) * sc, 0.45);
        for (let j = 2; j <= 58; j++) {
          const x = j + tau;
          const rIn = naderingP(x + 1);
          const rOut = rIn / Math.cos(PI / x);
          const w = sm(2, 3, x) * (1 - sm(56, 58, x));
          if (w < 1e-4) continue;
          const psi = NADERING_PSI[j];
          const verts = new Array(j + 1);
          for (let i = 0; i < j; i++) {
            const thI = psi - PI * tau / x - TAU * i / x;
            const ang = thI - PI / x;
            verts[i] = [rOut * Math.cos(ang) * sc, rOut * Math.sin(ang) * sc];
          }
          const rNew = rIn / Math.cos(PI * tau / x);
          verts[j] = [rNew * Math.cos(psi) * sc, rNew * Math.sin(psi) * sc];
          const wEdge = w * Math.min(1.0, (rOut - rIn) * 60.0);
          for (let i = 0; i <= j; i++) {
            const a = verts[i], b = verts[(i + 1) % (j + 1)];
            // Clip giant outer j=2 polygon to viewport [-1.4, 1.4]
            if (Math.max(Math.abs(a[0]), Math.abs(a[1]), Math.abs(b[0]), Math.abs(b[1])) > 1.8) {
              const seg = clipLineBox(a[1] - b[1], b[0] - a[0], a[0]*b[1] - a[1]*b[0], 1.25);
              if (seg) addSeg(seg[0], seg[1], seg[2], seg[3], wEdge);
            } else {
              addSeg(a[0], a[1], b[0], b[1], wEdge);
            }
          }
          // Accent thread segment from V_j to first tangency point
          if (j >= 3) {
            const th0 = psi - PI * tau / x;
            const tx = rIn * Math.cos(th0) * sc, ty = rIn * Math.sin(th0) * sc;
            addSeg(verts[j][0], verts[j][1], tx, ty, wEdge * 0.9);
          }
        }
      }
    },
    {
      id: 3, name: 'Zeventij', dim: '5D in ℤ⁷', author: 'Fable & Astra', group: 'Oer-vier',
      desc: '2D-snede door het 7D-rooster ℤ⁷ met een 5-dimensionale fasongolf door de interne ruimte. Het enige 7-voudige midden opent tot een zevenhoek terwijl lijnen elkaar inhalen en elke 16 seconden exact in één punt terugkeren.',
      build(t) {
        const d = 0.92 / 12;
        const bound = 0.92;
        const sigma = t / 16;
        const s2 = Math.pow(Math.sin(PI * sigma), 2);
        const e = [], u = [], gam = [];
        for (let k = 0; k < 7; k++) {
          const th = k * PI / 7;
          e.push([Math.cos(th), Math.sin(th)]);
          u.push([-Math.sin(th), Math.cos(th)]);
          const th2 = 2 * PI * k / 7;
          gam.push(sigma + 0.35 * s2 * (Math.cos(2 * th2 + TAU * t / 21) + Math.cos(3 * th2 - TAU * t / 34)));
        }
        for (let k = 0; k < 7; k++) {
          const [ex, ey] = e[k], [ux, uy] = u[k];
          const shift = gam[k];
          const mCenter = Math.round(-shift);
          for (let dm = -13; dm <= 13; dm++) {
            const m = mCenter + dm;
            const off = (m + shift) * d;
            if (Math.abs(off) > bound + 1e-6) continue;
            const p0x = off * ex, p0y = off * ey;
            let tMin = -1e6, tMax = 1e6;
            for (let j = 0; j < 7; j++) {
              if (j === k) continue;
              const a = ux * e[j][0] + uy * e[j][1];
              const b = p0x * e[j][0] + p0y * e[j][1];
              if (Math.abs(a) > 1e-12) {
                const t1 = (-bound - b) / a, t2 = (bound - b) / a;
                tMin = Math.max(tMin, Math.min(t1, t2));
                tMax = Math.min(tMax, Math.max(t1, t2));
              }
            }
            if (tMax > tMin + 1e-6) {
              const dist0 = Math.abs(m + shift);
              const w = 0.72 + 0.65 * Math.exp(-dist0 * dist0 * 12.0);
              addSeg(p0x + tMin * ux, p0y + tMin * uy, p0x + tMax * ux, p0y + tMax * uy, w);
            }
          }
        }
      }
    },
    {
      id: 4, name: 'Alspiegel', dim: 'ℍ³ Loxodroom', author: 'Fable & Astra', group: 'Oer-vier',
      desc: 'Acht kussende cirkelspiegels onder een hyperbolische schroefstroom I_c∘I_a in ℍ³. Een spiegel zwelt tot rechte lijn terwijl de hele buitenwereld met nul kruisingen door een horizonpunt naar de overzijde stroomt.',
      build(t) {
        // Two opposite non-kissing mirrors: (-2, 0) and (+2, 0) in unit a=1 coords
        // D = 4, r_a = r_c = 1 => xi- = -sqrt(3), xi+ = +sqrt(3), kappa = 2*acosh(7)
        const xi = SQRT3;
        const kappa = 2 * Math.acosh(7);
        const tau = ((t / 20) % 1 + 1) % 1;
        const mag = Math.exp(-tau * kappa);
        const ang = -tau * TAU;
        const muR = mag * Math.cos(ang), muI = mag * Math.sin(ang);
        // M(z) = (A*z + B) / (C*z + D)
        // A = xi*(1 + mu), B = 3*(1 - mu), C = 1 - mu, D = xi*(1 + mu)  (since xi+ = xi, xi- = -xi)
        const Ar = xi * (1 + muR), Ai = xi * muI;
        const Br = 3 * (1 - muR), Bi = -3 * muI;
        const Cr = 1 - muR, Ci = -muI;
        const Dr = Ar, Di = Ai;
        // Pole zInf = -D/C
        const c2 = Cr * Cr + Ci * Ci;
        const hasPole = c2 > 1e-12;
        const zInfX = hasPole ? -(Dr * Cr + Di * Ci) / c2 : 1e9;
        const zInfY = hasPole ? -(Di * Cr - Dr * Ci) / c2 : 0;

        function mobiusZ(zx, zy) {
          if (!hasPole) return [zx, zy];
          const nr = Ar * zx - Ai * zy + Br;
          const ni = Ar * zy + Ai * zx + Bi;
          const dr = Cr * zx - Ci * zy + Dr;
          const di = Cr * zy + Ci * zx + Di;
          const dn = dr * dr + di * di;
          return [(nr * dr + ni * di) / dn, (ni * dr - nr * di) / dn];
        }
        function mapCircle(px, py, r) {
          if (!hasPole) return [px * ALS_A, py * ALS_A, r * ALS_A];
          const dx = zInfX - px, dy = zInfY - py;
          const d2 = dx * dx + dy * dy;
          if (Math.abs(d2 - r * r) < 1e-6) {
            const [q1x, q1y] = mobiusZ(px + r, py);
            return [q1x * ALS_A, q1y * ALS_A, 999];
          }
          const k = (r * r) / d2;
          const [cx, cy] = mobiusZ(px + dx * k, py + dy * k);
          const [bx, by] = mobiusZ(px + r, py);
          const nr = Math.hypot(bx - cx, by - cy);
          return [cx * ALS_A, cy * ALS_A, nr * ALS_A];
        }
        function containsPole(px, py, r) {
          return hasPole && Math.hypot(zInfX - px, zInfY - py) < r * 1.02;
        }

        // BFS in rest coordinates, pruning on mapped image radius r'
        const rMin = 0.0055;
        const queue = [];
        for (let k = 0; k < 8; k++) {
          const g = ALS_GENS[k];
          const c0 = { b: 1, vx: g.cx, vy: g.cy, q: g.q };
          const [mx, my, mr] = mapCircle(g.cx, g.cy, 1.0);
          addCir(mx, my, mr, 0.92);
          for (let j = 0; j < 8; j++) {
            if (j === k) continue;
            const c1 = invertIntCircle(c0, ALS_GENS[j]);
            const sup1 = { b: 1, vx: ALS_GENS[j].cx, vy: ALS_GENS[j].cy, q: ALS_GENS[j].q };
            const px = c1.vx / c1.b, py = c1.vy / c1.b, rr = 1 / c1.b;
            const [cx, cy, cr] = mapCircle(px, py, rr);
            const [, , sr] = mapCircle(ALS_GENS[j].cx, ALS_GENS[j].cy, 1.0);
            const ratio = sr > 1e-6 && sr < 50 ? Math.min(0.99, cr / sr) : (1 / c1.b);
            const w = Math.pow(Math.min(1, cr / ALS_A), 0.25) * (1 - ratio);
            if (cr >= rMin || containsPole(px, py, rr)) {
              if (cr >= rMin && Math.hypot(cx, cy) - cr < 1.6) addCir(cx, cy, cr, w * 0.92);
              queue.push({ c: c1, sup: sup1, first: j, depth: 1 });
            }
          }
        }
        let head = 0;
        while (head < queue.length && cirCount < 2400) {
          const item = queue[head++];
          if (item.depth > 14) continue;
          for (let j0 = 0; j0 < 8; j0++) {
            if (j0 === item.first) continue;
            const nc = invertIntCircle(item.c, ALS_GENS[j0]);
            if (nc.b <= 0 || nc.b > 4000) continue;
            const px = nc.vx / nc.b, py = nc.vy / nc.b, rr = 1 / nc.b;
            const inPole = containsPole(px, py, rr);
            const [cx, cy, cr] = mapCircle(px, py, rr);
            if (cr < rMin && !inPole) continue;
            const nsup = invertIntCircle(item.sup, ALS_GENS[j0]);
            if (cr >= rMin && Math.hypot(cx, cy) - cr < 1.55) {
              const ratio = Math.min(0.99, nsup.b / nc.b);
              const w = Math.pow(Math.min(1, cr / ALS_A), 0.25) * (1 - ratio);
              addCir(cx, cy, cr, w * 0.92);
            }
            if (cr >= rMin * 1.4 || inPole) {
              queue.push({ c: nc, sup: nsup, first: j0, depth: item.depth + 1 });
            }
          }
        }
      }
    },
    {
      id: 5, name: 'Vezelkrans', dim: '4D Hopf S³', author: 'Claude Fable', group: 'Fables 10',
      desc: '192 exacte Hopf-vezels op S³ ⊂ ℂ² als zuivere cirkels onder complexe perspectief. Een isokliene 4D-rotatie zonder as keert alle zes kransen vloeiend binnenstebuiten.',
      build(t) {
        const beta = TAU * t / 24;
        const chi = TAU * t / (24 * PHI * PHI);
        const cb = Math.cos(beta * 0.5), sb = Math.sin(beta * 0.5);
        const cm = Math.cos(-chi), smc = Math.sin(-chi);
        const cp = Math.cos(chi), spc = Math.sin(chi);
        // i * e^{-i*chi} * sb = (-smc + i*cm) * sb
        const m1r = -smc * sb, m1i = cm * sb;
        // i * e^{+i*chi} * sb = (-spc + i*cp) * sb
        const m2r = -spc * sb, m2i = cp * sb;
        for (let j = 1; j <= 6; j++) {
          const eta = (PI * 0.5) * j / 7;
          const ce = Math.cos(eta), se = Math.sin(eta);
          const dir = (j % 2 === 0) ? 1 : -1;
          for (let n = 0; n < 32; n++) {
            const a = TAU * n / 32 + dir * TAU * t / 40;
            const u2r = se * Math.cos(a), u2i = se * Math.sin(a);
            const u1pr = cb * ce + (m1r * u2r - m1i * u2i);
            const u1pi = (m1r * u2i + m1i * u2r);
            const u2pr = m2r * ce + cb * u2r;
            const u2pi = m2i * ce + cb * u2i;
            const den = 2 - (u2pr * u2pr + u2pi * u2pi);
            const cx = (u1pr * u2pr + u1pi * u2pi) / den;
            const cy = (u1pi * u2pr - u1pr * u2pi) / den;
            const r = SQRT2 * Math.hypot(u1pr, u1pi) / den;
            addCir(cx * 0.94, cy * 0.94, r * 0.94, 0.34);
          }
        }
      }
    },
    {
      id: 6, name: 'Elfvoud', dim: '11D Fason', author: 'Claude Fable', group: 'Fables 10',
      desc: 'Duale ruitbetegeling van een 2D-snede door ℤ¹¹, bewegend door vier 8D-fasonvlakken tegelijk. Niets draait: overal klappen zeshoeken van drie ruiten lokaal en polyritmisch om.',
      build(t) {
        const rho = 3.0;
        const om = [0.20, 0.23, 0.17, 0.26], ph = [0.3, 1.1, 2.0, 4.0];
        const amp = Math.pow(Math.sin(PI * t / 60), 2) * 0.25;
        const th = new Float64Array(11), ex = new Float64Array(11), ey = new Float64Array(11), gam = new Float64Array(11);
        for (let i = 0; i < 11; i++) {
          th[i] = TAU * i / 11;
          ex[i] = Math.cos(th[i]); ey[i] = Math.sin(th[i]);
          let s = 0;
          for (let q = 0; q < 4; q++) s += Math.cos((q + 2) * th[i] + om[q] * t + ph[q]);
          gam[i] = 0.5 + amp * s;
        }
        const us = [];
        for (let i = 0; i < 11; i++) {
          const mMin = Math.floor(-rho - gam[i]), mMax = Math.ceil(rho - gam[i]);
          for (let m = mMin; m <= mMax; m++) {
            const d = m + gam[i];
            if (Math.abs(d) >= rho) continue;
            const uLim = Math.sqrt(rho * rho - d * d);
            us.length = 0;
            for (let j = 0; j < 11; j++) {
              if (j === i) continue;
              const sji = Math.sin(th[j] - th[i]), cji = Math.cos(th[j] - th[i]);
              const mpMin = Math.floor(-rho - gam[j]), mpMax = Math.ceil(rho - gam[j]);
              for (let mp = mpMin; mp <= mpMax; mp++) {
                const dj = mp + gam[j];
                if (Math.abs(dj) >= rho + 0.01) continue;
                const u = (dj - d * cji) / sji;
                if (Math.abs(u) <= uLim) us.push(u);
              }
            }
            us.sort((a, b) => a - b);
            for (let k = 0; k < us.length - 1; k++) {
              const l = us[k + 1] - us[k];
              if (l < 1e-5) continue;
              const um = 0.5 * (us[k] + us[k + 1]);
              const x = d * ex[i] - um * ey[i];
              const y = d * ey[i] + um * ex[i];
              const w = sm(0, 0.012, l) * (1 - sm(0.8 * rho, rho, Math.hypot(x, y)));
              if (w < 1e-3) continue;
              let vx = 0, vy = 0;
              for (let j = 0; j < 11; j++) {
                const kj = (j === i) ? m : Math.ceil(ex[j] * x + ey[j] * y - gam[j]);
                vx += kj * ex[j]; vy += kj * ey[j];
              }
              addSeg(vx / 19.5, vy / 19.5, (vx + ex[i]) / 19.5, (vy + ey[i]) / 19.5, w * 0.78);
            }
          }
        }
      }
    },
    {
      id: 7, name: 'Breukenbron', dim: 'PSL(2,ℤ)', author: 'Claude Fable', group: 'Fables 10',
      desc: 'Alle Ford-cirkels van breuken p/q op de Poincaré-schijf onder een continue modulaire scheefstroom. Uit één punt onderaan wellen kussende cirkels op en elke breuk wordt vloeiend zijn buur.',
      build(t) {
        const tau = ((t / 12) % 1 + 1) % 1;
        const lim = 1100;
        const qMax = Math.floor(Math.sqrt(lim));
        const sc = 0.94;
        // q = 0, p = 1
        addCir(0, -0.5 * sc, 0.5 * sc, 0.92);
        for (let q = 1; q <= qMax; q++) {
          const rem = Math.sqrt(lim - q * q);
          const pMin = Math.ceil(-rem - tau * q);
          const pMax = Math.floor(rem - tau * q);
          for (let p = pMin; p <= pMax; p++) {
            if (gcd(p, q) !== 1) continue;
            const P = p + tau * q;
            const r2 = P * P + q * q;
            if (r2 > lim) continue;
            const rho = 1 / (1 + r2);
            const th = -PI * 0.5 - 2 * Math.atan2(q, P);
            const w = sm(1 / 1101, 1 / 550, rho) * 0.88;
            addCir((1 - rho) * Math.cos(th) * sc, (1 - rho) * Math.sin(th) * sc, rho * sc, w);
          }
        }
      }
    },
    {
      id: 8, name: 'Parelsnede', dim: 'ℝ⁴˒¹ / ℍ³', author: 'Claude Fable', group: 'Fables 10',
      desc: 'Een 2D-snede door de gehele 3D-bolpakking van Soddy die door de hyperbolische ruimte ℍ³ glijdt. Parels ontstaan uit het niets als lichtpunt, groeien, kussen hun buren en verdwijnen weer zonder overlap.',
      build(t) {
        const sp = getSoddySpheres();
        const ax = 0.11 * t, ay = 0.11 * PHI * t;
        const sax = Math.sin(ax), cax = Math.cos(ax);
        const say = Math.sin(ay), cay = Math.cos(ay);
        const shyp = 0.4 * Math.sin(TAU * t / 37);
        const sh = Math.sinh(shyp), ch = Math.cosh(shyp);
        const sc = 0.94;
        for (let i = 0; i < sp.length; i += 5) {
          const b = sp[i], x0 = sp[i+1], y0 = sp[i+2], z0 = sp[i+3], bh = sp[i+4];
          const x1 = cay * x0 + say * z0;
          const z1 = -say * x0 + cay * z0;
          const vy = cax * y0 - sax * z1;
          const vz = sax * y0 + cax * z1;
          const T = 0.5 * (b + bh), W = 0.5 * (bh - b);
          const zp = ch * vz + sh * T;
          if (Math.abs(zp) >= 1) continue;
          const bp = sh * vz + ch * T - W;
          const abp = Math.abs(bp);
          if (abp < 1e-6) continue;
          const r = Math.sqrt(1 - zp * zp) / abp;
          if (r < 0.009) continue;
          const w = sm(0.009, 0.018, r) * 0.88;
          addCir((x1 / bp) * sc, (vy / bp) * sc, r * sc, w);
        }
      }
    },
    {
      id: 9, name: 'Vijfwortel', dim: 'ℂ² Calabi-Yau', author: 'Claude Fable', group: 'Fables 10',
      desc: 'De complexe Fermat-kwintiek z₁⁵ + z₂⁵ = 1 in 25 holomorfe bladen in ℝ⁴. Onder U(2)-fasedraaiing schuiven alle 25 haakse glasbladen door elkaar zonder te scheuren en wisselen elke 14 seconden exact van plaats.',
      build(t) {
        const delta = (TAU / 5) * t / 14;
        const chi = PI * 0.25 + 0.3 * Math.sin(TAU * t / 45);
        const cChi = Math.cos(chi), sChi = Math.sin(chi);
        const edr = sChi * Math.cos(delta), edi = sChi * Math.sin(delta);
        const omR = [], omI = [];
        for (let k = 0; k < 5; k++) { omR.push(Math.cos(TAU * k / 5)); omI.push(Math.sin(TAU * k / 5)); }
        function evalPt(k1, k2, xi, th) {
          const sh = Math.sinh(xi), ch = Math.cosh(xi), st = Math.sin(th), ct = Math.cos(th);
          const cr = ch * ct, ci = sh * st;
          const sr = sh * ct, si = ch * st;
          // (-i * sinh) = (si, -sr)
          const r1 = Math.pow(Math.hypot(cr, ci), 0.4), a1 = Math.atan2(ci, cr) * 0.4;
          const r2 = Math.pow(Math.hypot(si, -sr), 0.4), a2 = Math.atan2(-sr, si) * 0.4;
          const p1r = r1 * Math.cos(a1), p1i = r1 * Math.sin(a1);
          const p2r = r2 * Math.cos(a2), p2i = r2 * Math.sin(a2);
          const z1r = omR[k1]*p1r - omI[k1]*p1i, z1i = omR[k1]*p1i + omI[k1]*p1r;
          const z2r = omR[k2]*p2r - omI[k2]*p2i, z2i = omR[k2]*p2i + omI[k2]*p2r;
          return [
            0.64 * (cChi * z1r + edr * z2r - edi * z2i),
            0.64 * (cChi * z1i + edr * z2i + edi * z2r)
          ];
        }
        const xis = [-1, -0.5, 0, 0.5, 1];
        for (let k1 = 0; k1 < 5; k1++) {
          for (let k2 = 0; k2 < 5; k2++) {
            for (let j = 0; j < 4; j++) {
              const th = (PI * 0.5) * (j + 0.5) / 4;
              let prev = evalPt(k1, k2, -1, th);
              for (let m = 1; m <= 10; m++) {
                const cur = evalPt(k1, k2, -1 + 2 * m / 10, th);
                addSeg(prev[0], prev[1], cur[0], cur[1], 0.34);
                prev = cur;
              }
            }
            for (const xi of xis) {
              let prev = evalPt(k1, k2, xi, 0);
              for (let m = 1; m <= 7; m++) {
                const th = (PI * 0.25) * (1 - Math.cos(PI * m / 7));
                const cur = evalPt(k1, k2, xi, th);
                addSeg(prev[0], prev[1], cur[0], cur[1], 0.34);
                prev = cur;
              }
            }
          }
        }
      }
    },
    {
      id: 10, name: 'Einderkeer', dim: 'ℝP² Projectief', author: 'Claude Fable', group: 'Fables 10',
      desc: 'De 31 grootcirkels van de icosaëder als rechte lijnen in het projectieve vlak ℝP². Lijnen zwaaien over de oneindige horizon weg en keren aan de tegenoverliggende zijde omgekeerd terug terwijl alle 5- en 3-sterren exact sluiten.',
      build(t) {
        const beta = PI * t / 30;
        const sb = Math.sin(beta), cb = Math.cos(beta);
        for (let i = 0; i < EINDER_NORMALS.length; i++) {
          const [vx, vy, vz, w] = EINDER_NORMALS[i];
          const mx = vx;
          const my = cb * vy - sb * vz;
          const mz = sb * vy + cb * vz;
          const seg = clipLineBox(mx, my, 0.55 * mz, 0.96);
          if (seg) addSeg(seg[0], seg[1], seg[2], seg[3], w * 1.05);
        }
      }
    },
    {
      id: 11, name: 'Krulval', dim: '∞D Torus', author: 'Claude Fable', group: 'Fables 10',
      desc: 'Een kwadratische Gauss-som als keten van 2.048 segmenten: elk segment draait met snelheid (k+½)², een rechte lijn op een oneindig-dimensionale torus. Eén rechte straal rolt op tot een waterval van Euler-tempels.',
      build(t) {
        const N = 1024;
        const tOff = t + 14.0;
        const u = 9.44 * 0.5 * (1 - Math.cos(TAU * tOff / 120));
        const alpha = (Math.exp(u) - 1) / (N * N);
        const xs = new Float64Array(N + 1), ys = new Float64Array(N + 1);
        let rMax = 1e-9;
        for (let k = 0; k < N; k++) {
          const kf = k + 0.5;
          const ang = PI * alpha * kf * kf;
          xs[k + 1] = xs[k] + Math.cos(ang);
          ys[k + 1] = ys[k] + Math.sin(ang);
          const r = Math.hypot(xs[k + 1], ys[k + 1]);
          if (r > rMax) rMax = r;
        }
        const s = 0.94 / rMax;
        for (let k = 0; k < N; k++) {
          const w = (1 - 0.5 * (k / N) * (k / N)) * 0.85;
          const ax = xs[k] * s, ay = ys[k] * s, bx = xs[k+1] * s, by = ys[k+1] * s;
          addSeg(ax, ay, bx, by, w);
          addSeg(-ax, -ay, -bx, -by, w);
        }
      }
    },
    {
      id: 12, name: 'Twaalfadem', dim: '8D ℂ⁴', author: 'Claude Fable', group: 'Fables 10',
      desc: 'De 8-dimensionale veralgemeende kruispolytoop β₄¹²: vier twaalfhoeken in vier loodrechte vlakken met 864 snaren. De ringen ademen irrationeel door elkaar met exact behoud van Σ|A_j|² = 1.',
      build(t) {
        const s25 = Math.sqrt(0.4);
        const a0 = [0.8, 0.5, 0.3, Math.sqrt(0.02)];
        const om = [0.1 * SQRT2, -0.1 * SQRT3, 0.1 * Math.sqrt(5), -0.1 * Math.sqrt(7)];
        const tmpR = [0,0,0,0], tmpI = [0,0,0,0];
        for (let l = 0; l < 4; l++) {
          let s = 0;
          for (let j = 0; j < 4; j++) s += s25 * Math.sin(PI * (j + 1) * (l + 1) / 5) * a0[j];
          tmpR[l] = s * Math.cos(om[l] * t);
          tmpI[l] = s * Math.sin(om[l] * t);
        }
        const rx = [], ry = [];
        const sc = 1.15;
        for (let j = 0; j < 4; j++) {
          let ar = 0, ai = 0;
          for (let l = 0; l < 4; l++) {
            const q = s25 * Math.sin(PI * (j + 1) * (l + 1) / 5);
            ar += q * tmpR[l]; ai += q * tmpI[l];
          }
          const rjX = new Float64Array(12), rjY = new Float64Array(12);
          for (let k = 0; k < 12; k++) {
            const c = Math.cos(TAU * k / 12), s = Math.sin(TAU * k / 12);
            rjX[k] = (ar * c - ai * s) * sc;
            rjY[k] = (ar * s + ai * c) * sc;
          }
          rx.push(rjX); ry.push(rjY);
        }
        for (let j = 0; j < 4; j++) {
          for (let jp = j + 1; jp < 4; jp++) {
            for (let k = 0; k < 12; k++) {
              for (let kp = 0; kp < 12; kp++) {
                addSeg(rx[j][k], ry[j][k], rx[jp][kp], ry[jp][kp], 0.28);
              }
            }
          }
        }
      }
    },
    {
      id: 13, name: 'Guldendrift', dim: 'ℍ² {5,4}', author: 'Claude Fable', group: 'Fables 10',
      desc: 'Hyperbolische betegeling van rechthoekige vijfhoeken met exacte gulden-snede-ribbe cosh ℓ = φ. Vijfhoeken zwellen eindeloos uit het linker randpunt, passeren het midden en lossen rechts op in oneindige fijnte.',
      build(t) {
        const geods = getGuldenGeodesics();
        const ell = Math.acosh(PHI);
        let sv = ((ell * t / 9) % ell + ell) % ell;
        if (sv >= 0.5 * ell) sv -= ell;
        const u = Math.tanh(sv * 0.5);
        const sc = 0.94;
        function drift(ang) {
          const zx = Math.cos(ang), zy = Math.sin(ang);
          const nr = zx + u, ni = zy;
          const dr = 1 + u * zx, di = u * zy;
          return Math.atan2(ni * dr - nr * di, nr * dr + ni * di);
        }
        for (let i = 0; i < geods.length; i++) {
          const a2 = drift(geods[i][0]), b2 = drift(geods[i][1]);
          let diff = ((b2 - a2) % TAU + TAU) % TAU;
          let delta, mu;
          if (diff <= PI) { delta = 0.5 * diff; mu = a2 + delta; }
          else { diff = TAU - diff; delta = 0.5 * diff; mu = b2 + delta; }
          if (Math.abs(PI * 0.5 - delta) < 1e-4) {
            addSeg(Math.cos(a2) * sc, Math.sin(a2) * sc, Math.cos(b2) * sc, Math.sin(b2) * sc, 0.85);
            continue;
          }
          const r = Math.tan(delta);
          const w = sm(0.008, 0.016, r) * 0.85;
          if (w < 1e-3) continue;
          const cd = 1 / Math.cos(delta);
          const cx = Math.cos(mu) * cd, cy = Math.sin(mu) * cd;
          const span = PI - 2 * delta;
          const nSeg = Math.max(3, Math.min(24, Math.ceil(r * span / 0.04)));
          const psi0 = mu + PI - (PI * 0.5 - delta);
          const psi1 = mu + PI + (PI * 0.5 - delta);
          let px = (cx + r * Math.cos(psi0)) * sc, py = (cy + r * Math.sin(psi0)) * sc;
          for (let k = 1; k <= nSeg; k++) {
            const psi = psi0 + (psi1 - psi0) * k / nSeg;
            const nx = (cx + r * Math.cos(psi)) * sc, ny = (cy + r * Math.sin(psi)) * sc;
            addSeg(px, py, nx, ny, w);
            px = nx; py = ny;
          }
        }
      }
    },
    {
      id: 14, name: 'Drakenroos', dim: '9D → ∞D', author: 'Claude Fable', group: 'Fables 10',
      desc: 'Schaduw van de 9-dimensionale hyperkubus onder e_k ↦ λ^k (2.304 ribben). Eén complex getal λ vouwt dezelfde 18-voudige roos zonder scheur om tot een tweelingdraak of een rechthoekig raster. Sleep zelf over het doek!',
      interactive: true,
      build(t) {
        let lr, li, rho;
        if (drakenManual) {
          lr = drakenLambda.x; li = drakenLambda.y;
          rho = Math.min(0.99, Math.hypot(lr, li));
        } else {
          rho = 0.8536 + 0.1464 * Math.cos(TAU * t / 34);
          const th = PI / 9 + (7 * PI / 36) * (1 - Math.cos(TAU * t / 55));
          lr = rho * Math.cos(th); li = rho * Math.sin(th);
        }
        const pr = new Float64Array(9), pi = new Float64Array(9);
        pr[0] = 1; pi[0] = 0;
        for (let k = 1; k < 9; k++) {
          pr[k] = pr[k - 1] * lr - pi[k - 1] * li;
          pi[k] = pr[k - 1] * li + pi[k - 1] * lr;
        }
        const vx = new Float64Array(512), vy = new Float64Array(512);
        let rMax = 1e-9;
        for (let m = 0; m < 512; m++) {
          let x = 0, y = 0;
          for (let k = 0; k < 9; k++) {
            const s = ((m >> k) & 1) ? 1 : -1;
            x += s * pr[k]; y += s * pi[k];
          }
          vx[m] = x; vy[m] = y;
          const r = Math.hypot(x, y);
          if (r > rMax) rMax = r;
        }
        const sc = 0.94 / rMax;
        for (let k = 0; k < 9; k++) {
          const wk = 0.38 * Math.pow(Math.max(0.05, rho), 0.5 * k);
          const bit = 1 << k;
          for (let m = 0; m < 512; m++) {
            if ((m & bit) === 0) {
              const m2 = m | bit;
              addSeg(vx[m] * sc, vy[m] * sc, vx[m2] * sc, vy[m2] * sc, wk);
            }
          }
        }
      }
    },
    {
      id: 15, name: 'Dertigkroon', dim: '8D E₈', author: 'Codex Astra', group: 'Astra\'s 10',
      desc: 'Het 8-dimensionale E₈ Gosset-wortelsysteem (240 wortels, 840 kanten). Op t = 0 exact het 30-voudige Coxetervlak; daarna kantelt het orthogonale kijkvlak door alle vier eigen-vlakken van ℝ⁸ tegelijk.',
      build(t) {
        const { zTable, edges } = getE8();
        const u = [uClock(1, t), uClock(2, t), uClock(3, t), uClock(4, t)];
        const d = [1, 0.38 * Math.sin(u[1]), 0.32 * Math.sin(u[2]), 0.26 * Math.sin(u[3])];
        const dNorm = Math.hypot(d[0], d[1], d[2], d[3]);
        const sc = 0.96 / (SQRT2 * dNorm);
        const cu = u.map(Math.cos), su = u.map(Math.sin);
        const px = new Float32Array(240), py = new Float32Array(240);
        for (let i = 0; i < 240; i++) {
          let rx = 0, ry = 0;
          const base = i * 8;
          for (let j = 0; j < 4; j++) {
            const zr = zTable[base + j * 2], zi = zTable[base + j * 2 + 1];
            rx += d[j] * (cu[j] * zr - su[j] * zi);
            ry += d[j] * (su[j] * zr + cu[j] * zi);
          }
          px[i] = rx * sc; py[i] = ry * sc;
        }
        for (let e = 0; e < edges.length; e += 2) {
          const i = edges[e], j = edges[e + 1];
          addSeg(px[i], py[i], px[j], py[j], 0.32);
        }
      }
    },
    {
      id: 16, name: 'Binnengewelf', dim: '4D H₄', author: 'Codex Astra', group: 'Astra\'s 10',
      desc: 'De 4-dimensionale 600-cel (120 eenheidsquaternionen, 720 kanten) onder dubbele linker- en rechter-isokliene SO(4)-rotatie. De hele kathedraal vouwt zich continu binnenstebuiten zonder ooit te vervormen in 4D.',
      build(t) {
        const { verts, edges } = getH4();
        const s2 = 1 / SQRT2;
        const ql = qExp(s2, 0, s2, uClock(1, t));
        const qr = qExp(0, 1, 0, uClock(2, t));
        const px = new Float32Array(120), py = new Float32Array(120);
        for (let i = 0; i < 120; i++) {
          const p = projD(qMul(qMul(ql, verts[i]), qr));
          px[i] = p[0]; py[i] = p[1];
        }
        for (let e = 0; e < edges.length; e += 2) {
          const i = edges[e], j = edges[e + 1];
          addSeg(px[i], py[i], px[j], py[j], 0.36);
        }
      }
    },
    {
      id: 17, name: 'Wisselhart', dim: '4D F₄', author: 'Codex Astra', group: 'Astra\'s 10',
      desc: 'De zelf-duale 4D 24-cel (helder) met zijn exacte duaal (zacht) en 96 driehoeksstralen. Elke 10 seconden voert linksvermenigvuldiging met (1+i)/√2 een exacte plaatswisseling uit tussen beide.',
      build(t) {
        const { A, B, edgesA, edgesB, rays } = getF4();
        const ql = qExp(1, 0, 0, PI * t / 40);
        const qr = qExp(0, 1, 0, 0.38 * Math.sin(PI * t / 10));
        const pa = A.map(q => projD(qMul(qMul(ql, q), qr)));
        const pb = B.map(q => projD(qMul(qMul(ql, q), qr)));
        for (let e = 0; e < edgesA.length; e += 2) {
          const a = pa[edgesA[e]], b = pa[edgesA[e + 1]];
          addSeg(a[0], a[1], b[0], b[1], 0.70);
        }
        for (let e = 0; e < edgesB.length; e += 2) {
          const a = pb[edgesB[e]], b = pb[edgesB[e + 1]];
          addSeg(a[0], a[1], b[0], b[1], 0.30);
        }
        for (let r = 0; r < rays.length; r++) {
          const p = projD(qMul(qMul(ql, rays[r]), qr));
          addSeg(0, 0, p[0], p[1], 0.16);
        }
      }
    },
    {
      id: 18, name: 'Vouwvleugel', dim: '6D D₆', author: 'Codex Astra', group: 'Astra\'s 10',
      desc: 'Vijftien open gouden vierkanten in de 15 coördinaatvlakken van ℝ⁶ onder drie gelijktijdige onafhankelijke vlakrotaties. Een ruit vouwt bijna tot één streep dicht terwijl zijn vier hoeken in 6D op vaste afstand blijven.',
      build(t) {
        const ang = [uClock(1, t) + 0.2, uClock(2, t) + 0.7, uClock(3, t) + 1.1];
        const ca = ang.map(Math.cos), sa = ang.map(Math.sin);
        const s3 = 1 / SQRT3, s14 = 1 / Math.sqrt(14), s2 = 1 / SQRT2;
        const signs = [[1,1],[-1,1],[-1,-1],[1,-1]];
        function rp(v) {
          const y0 = ca[0]*v[0] - sa[0]*v[1], y1 = sa[0]*v[0] + ca[0]*v[1];
          const y2 = ca[1]*v[2] - sa[1]*v[3], y3 = sa[1]*v[2] + ca[1]*v[3];
          const y4 = ca[2]*v[4] - sa[2]*v[5], y5 = sa[2]*v[4] + ca[2]*v[5];
          return [0.96 * (y0 + y2 + y4) * s3, 0.96 * (y1 + 2 * y3 - 3 * y5) * s14];
        }
        for (let i = 0; i < 6; i++) {
          for (let j = i + 1; j < 6; j++) {
            const pts = signs.map(([si, sj]) => {
              const v = [0,0,0,0,0,0]; v[i] = si * s2; v[j] = sj * s2;
              return rp(v);
            });
            for (let k = 0; k < 4; k++) {
              const a = pts[k], b = pts[(k + 1) & 3];
              addSeg(a[0], a[1], b[0], b[1], 0.78);
            }
          }
        }
      }
    },
    {
      id: 19, name: 'Twaalfslag', dim: '24D SO(24)', author: 'Codex Astra', group: 'Astra\'s 10',
      desc: 'De 48 hoekpunten van de 24-dimensionale orthoplex in twaalf onderling loodrechte roterende vlakken. Twaalf irrationele priemklokken laten heldere lichtknopen elkaar langs een ongetekende cirkel inhalen.',
      build(t) {
        const vx = new Float64Array(48), vy = new Float64Array(48);
        for (let j = 0; j < 12; j++) {
          const u = uClock(j + 1, t);
          for (let a = 0; a < 4; a++) {
            const ang = PI * j / 24 + PI * a * 0.5 + u;
            vx[j * 4 + a] = 0.94 * Math.cos(ang);
            vy[j * 4 + a] = 0.94 * Math.sin(ang);
          }
        }
        const specs = [[1, 0, 0.36], [3, 1, 0.52], [5, 2, 0.76]];
        for (let j = 0; j < 12; j++) {
          for (let a = 0; a < 4; a++) {
            const i0 = j * 4 + a;
            for (const [dj, da, w] of specs) {
              const i1 = ((j + dj) % 12) * 4 + ((a + da) & 3);
              addSeg(vx[i0], vy[i0], vx[i1], vy[i1], w);
            }
          }
        }
      }
    },
    {
      id: 20, name: 'Scheefslot', dim: 'Poncelet T⁴', author: 'Codex Astra', group: 'Astra\'s 10',
      desc: '24 zevenpuntige Poncelet-lichtketens tussen een ongetekende cirkel en een excentrische binnen-ellips. Een 4-fasige golf laat alle stralen rond het ooglid glijden terwijl elke keten na exact zeven sprongen sluit.',
      build(t) {
        const a = 0.53, s1a2 = Math.sqrt(1 - a * a);
        const u1 = uClock(1, t), u2 = uClock(2, t), u3 = uClock(3, t), u4 = uClock(4, t);
        function mapF(ang) {
          const x = Math.cos(ang), y = Math.sin(ang), den = 1 + a * x;
          return [0.95 * (x + a) / den, 0.95 * s1a2 * y / den];
        }
        for (let r = 0; r < 24; r++) {
          const sr = TAU * r / 24;
          const beta = 0.23 * t + (sr + 0.48 * Math.sin(sr + u1) + 0.22 * Math.sin(2 * sr + u2) + 0.10 * Math.sin(3 * sr + u3) + 0.04 * Math.sin(4 * sr + u4)) / 7;
          const pts = [];
          for (let k = 0; k < 7; k++) pts.push(mapF(beta + 4 * PI * k / 7));
          for (let k = 0; k < 7; k++) {
            const p0 = pts[k], p1 = pts[(k + 1) % 7];
            addSeg(p0[0], p0[1], p1[0], p1[1], 0.52);
          }
        }
      }
    },
    {
      id: 21, name: 'Splijtoog', dim: 'Topologie T⁴', author: 'Codex Astra', group: 'Astra\'s 10',
      desc: '360 rechte koorden P(θ) → P(k(t)·θ) waarvan de orde continu door 2, 3, 4, 5, 6, 7 en terug glijdt. Zonder dat één draad breekt splijten nieuwe gouden lichtbladen vloeiend uit het midden.',
      build(t) {
        const k = 4.5 - 2.5 * Math.cos(0.30 * (t + 5.0));
        const cu = [Math.cos(uClock(1, t)), Math.cos(uClock(2, t)), Math.cos(uClock(3, t)), Math.cos(uClock(4, t))];
        for (let j = 0; j < 360; j++) {
          const s = -PI + TAU * (j + 0.5) / 360;
          const th = s
            + 0.13 * Math.sin(s) * cu[0]
            + 0.065 * Math.sin(2 * s) * cu[1]
            + (0.13 / 3) * Math.sin(3 * s) * cu[2]
            + 0.0325 * Math.sin(4 * s) * cu[3];
          addSeg(0.94 * Math.cos(th), 0.94 * Math.sin(th), 0.94 * Math.cos(k * th), 0.94 * Math.sin(k * th), 0.56);
        }
      }
    },
    {
      id: 22, name: 'Zesadem', dim: 'T⁶ in 12D', author: 'Codex Astra', group: 'Astra\'s 10',
      desc: 'Een gesloten Fibonacci-geodeet (1,2,3,5,8,13) op de vlakke 6-torus in ℝ¹² met zes onvergelijkbare tijdklokken en een fijn koordenweefsel. De lijn blijft altijd gesloten terwijl de lussen eeuwig van plaats wisselen.',
      build(t) {
        const m = [1, 2, 3, 5, 8, 13];
        const a = [9/30, 7/30, 5/30, 4/30, 3/30, 2/30];
        const u = [uClock(1, t), uClock(2, t), uClock(3, t), uClock(4, t), uClock(5, t), uClock(6, t)];
        const xs = new Float64Array(384), ys = new Float64Array(384);
        let rMax = 0.01;
        for (let j = 0; j < 384; j++) {
          const s = TAU * j / 384;
          let x = 0, y = 0;
          for (let l = 0; l < 6; l++) {
            const ph = m[l] * s + u[l] + 0.41 * (l + 1);
            x += a[l] * Math.cos(ph);
            y += a[l] * Math.sin(ph);
          }
          xs[j] = x; ys[j] = y;
          const r = Math.hypot(x, y);
          if (r > rMax) rMax = r;
        }
        const sc = Math.min(1.22, 0.94 / rMax);
        for (let j = 0; j < 384; j++) {
          const j1 = (j + 1) % 384, j2 = (j + 29) % 384;
          addSeg(xs[j]*sc, ys[j]*sc, xs[j1]*sc, ys[j1]*sc, 0.90);
          addSeg(xs[j]*sc, ys[j]*sc, xs[j2]*sc, ys[j2]*sc, 0.28);
        }
      }
    },
    {
      id: 23, name: 'Spookweef', dim: '4D S³ Tori', author: 'Codex Astra', group: 'Astra\'s 10',
      desc: 'Twee families gouden hoepels op twee gescheiden Clifford-tori in S³ (η = π/7 en η = π/3). In 4D raken ze elkaar nooit aan; in 2D glijden de bundels als twee spookgolven dwars door elkaar.',
      build(t) {
        const s2 = 1 / SQRT2;
        const ql = qExp(s2, 0, s2, uClock(2, t));
        const qr = qExp(0, 1, 0, uClock(3, t));
        const ceA = Math.cos(PI / 7), seA = Math.sin(PI / 7);
        const ceB = Math.cos(PI / 3), seB = Math.sin(PI / 3);
        const N = 64;
        const ptsA = new Array(N), ptsB = new Array(N);
        for (let r = 0; r < 12; r++) {
          const betaA = TAU * r / 12, cbA = Math.cos(betaA), sbA = Math.sin(betaA);
          const alphaB = TAU * (r + 0.5) / 12, caB = Math.cos(alphaB), saB = Math.sin(alphaB);
          for (let k = 0; k < N; k++) {
            const s = TAU * k / N, cs = Math.cos(s), ss = Math.sin(s);
            ptsA[k] = projD(qMul(qMul(ql, [ceA*cs, ceA*ss, seA*cbA, seA*sbA]), qr));
            ptsB[k] = projD(qMul(qMul(ql, [ceB*caB, ceB*saB, seB*cs, seB*ss]), qr));
          }
          for (let k = 0; k < N; k++) {
            const kn = (k + 1) % N;
            addSeg(ptsA[k][0], ptsA[k][1], ptsA[kn][0], ptsA[kn][1], 0.55);
            addSeg(ptsB[k][0], ptsB[k][1], ptsB[kn][0], ptsB[kn][1], 0.40);
          }
        }
      }
    },
    {
      id: 24, name: 'Kloofzang', dim: '10D Spectraal', author: 'Codex Astra', group: 'Astra\'s 10',
      desc: 'Vier gekoppelde eigenwaarden van een 10-dimensionale reële symmetrische 4×4-matrix over vijf koppelsterkten. Waar twee tonen elkaar bijna kruisen, wijken de gouden nerven uit elkaar met een fijne waaier.',
      build(t) {
        const m = [2, 3, 5, 7];
        const gs = [0, 0.25, 0.5, 0.75, 1.0];
        const pairs = [[0,1,5],[0,2,6],[0,3,7],[1,2,8],[1,3,9],[2,3,10]];
        const u = new Float64Array(11);
        for (let i = 1; i <= 10; i++) u[i] = uClock(i, t);
        const N = 96;
        const rx = [new Float64Array(N), new Float64Array(N), new Float64Array(N), new Float64Array(N)];
        const ry = [new Float64Array(N), new Float64Array(N), new Float64Array(N), new Float64Array(N)];
        for (const g of gs) {
          const w = 0.24 + 0.48 * g;
          for (let k = 0; k < N; k++) {
            const s = TAU * k / N, cs = Math.cos(s), ss = Math.sin(s);
            for (let j = 0; j < 4; j++) H4_MAT[j*4+j] = 0.55 * Math.cos(m[j] * s + u[j + 1]);
            for (const [a, b, l] of pairs) {
              const v = g * (0.07 + 0.04 * Math.cos((a + b + 3) * s + u[l]));
              H4_MAT[a*4+b] = H4_MAT[b*4+a] = v;
            }
            eigvals4x4();
            for (let h = 0; h < 4; h++) {
              const rad = 0.57 + 0.40 * H4_VALS[h];
              rx[h][k] = rad * cs; ry[h][k] = rad * ss;
            }
          }
          for (let h = 0; h < 4; h++) {
            for (let k = 0; k < N; k++) {
              const kn = (k + 1) % N;
              addSeg(rx[h][k], ry[h][k], rx[h][kn], ry[h][kn], w);
            }
          }
        }
      }
    }
  ];
function bouwYantra(id, t, buf, { rot = 0, scale = 1, weight = 1, append = false } = {}) {
  const y = YANTRAS[Math.max(0, Math.min(YANTRAS.length - 1, id - 1))];
  _targetSeg = buf.segBuf;
  _targetCir = buf.cirBuf;
  segCount = append ? buf.segCount : 0;
  cirCount = append ? buf.cirCount : 0;
  _rotC = Math.cos(rot);
  _rotS = Math.sin(rot);
  _scale = scale;
  _wMul = weight;
  y.build(t);
  buf.segCount = segCount;
  buf.cirCount = cirCount;
  return y;
}

// Koppelt dominante knooppunten van Yantra A en Yantra B in een 3e synaptisch/tensor kanaal:
// vormt hogerdimensionale kruisbruggen tussen nabije punten uit beide dimensies + complexe fase-projectie.
function bouwSynapsen(bufA, bufB, outBuf, { maxBruggen = 260, minDist = 0.04, maxDist = 0.28, weight = 0.24, twist = 0 } = {}) {
  outBuf.segCount = 0;
  outBuf.cirCount = 0;
  const ptsA = [];
  const ptsB = [];
  const stepA = Math.max(1, Math.floor(bufA.segCount / 90));
  for (let i = 0; i < bufA.segCount && ptsA.length < 110; i += stepA) {
    const o = i * 5;
    ptsA.push(bufA.segBuf[o], bufA.segBuf[o + 1], bufA.segBuf[o + 4]);
  }
  const stepCA = Math.max(1, Math.floor(bufA.cirCount / 40));
  for (let i = 0; i < bufA.cirCount && ptsA.length < 150; i += stepCA) {
    const o = i * 4;
    ptsA.push(bufA.cirBuf[o], bufA.cirBuf[o + 1], bufA.cirBuf[o + 3]);
  }
  const stepB = Math.max(1, Math.floor(bufB.segCount / 90));
  for (let i = 0; i < bufB.segCount && ptsB.length < 110; i += stepB) {
    const o = i * 5;
    ptsB.push(bufB.segBuf[o], bufB.segBuf[o + 1], bufB.segBuf[o + 4]);
  }
  const stepCB = Math.max(1, Math.floor(bufB.cirCount / 40));
  for (let i = 0; i < bufB.cirCount && ptsB.length < 150; i += stepCB) {
    const o = i * 4;
    ptsB.push(bufB.cirBuf[o], bufB.cirBuf[o + 1], bufB.cirBuf[o + 3]);
  }
  const minD2 = minDist * minDist;
  const maxD2 = maxDist * maxDist;
  const seg = outBuf.segBuf;
  const cir = outBuf.cirBuf;
  let sc = 0, cc = 0;
  const cT = Math.cos(twist), sT = Math.sin(twist);
  for (let i = 0; i < ptsA.length && sc < maxBruggen; i += 3) {
    const ax = ptsA[i], ay = ptsA[i + 1];
    let bestJ = -1, bestD2 = maxD2;
    for (let j = 0; j < ptsB.length; j += 3) {
      const dx = ptsB[j] - ax, dy = ptsB[j + 1] - ay;
      const d2 = dx * dx + dy * dy;
      if (d2 > minD2 && d2 < bestD2) { bestD2 = d2; bestJ = j; }
    }
    if (bestJ >= 0) {
      const bx = ptsB[bestJ], by = ptsB[bestJ + 1];
      const prox = 1 - Math.sqrt(bestD2) / maxDist;
      const w = weight * (0.35 + 0.65 * prox);
      const o = sc * 5;
      seg[o] = ax * cT - ay * sT;
      seg[o + 1] = ax * sT + ay * cT;
      seg[o + 2] = bx * cT - by * sT;
      seg[o + 3] = bx * sT + by * cT;
      seg[o + 4] = w;
      sc++;
      if (cc < 64 && prox > 0.58) {
        const mx = 0.5 * (seg[o] + seg[o + 2]);
        const my = 0.5 * (seg[o + 1] + seg[o + 3]);
        const co = cc * 4;
        cir[co] = mx; cir[co + 1] = my; cir[co + 2] = 0.008 + 0.016 * prox; cir[co + 3] = w * 1.4;
        cc++;
      }
    }
  }
  outBuf.segCount = sc;
  outBuf.cirCount = cc;
}

// 4D Duoprisma / Clifford-product projectie van twee yantra-contouren in C^2 = R^4:
// P_jk = (p_j, q_k) geroteerd met isokliene Clifford-rotatie naar een nieuw 4D/8D weefsel.
// Runs every frame, so the contour samples live in two reusable scratch arrays (zero GC):
// one (x, y, polar angle) triple per point.
let _duoA = new Float64Array(3 * 32);
let _duoB = new Float64Array(3 * 32);

function duoScratch(scratch, buf, targetN) {
  const need = 3 * Math.max(0, Math.min(Math.ceil(targetN) || 0, buf.segCount + buf.cirCount));
  return scratch.length >= need ? scratch : new Float64Array(need);
}

// Samples up to targetN contour points of buf into out, sorted by polar angle. Returns the count.
function duoSample(buf, targetN, out) {
  const segBuf = buf.segBuf, cirBuf = buf.cirBuf;
  let n = 0;
  if (buf.segCount > 0) {
    const step = Math.max(1, Math.floor(buf.segCount / targetN));
    for (let i = 0; i < buf.segCount && n < targetN; i += step) {
      const o = i * 5, m = n * 3;
      out[m] = 0.5 * (segBuf[o] + segBuf[o + 2]);
      out[m + 1] = 0.5 * (segBuf[o + 1] + segBuf[o + 3]);
      n++;
    }
  }
  if (n < targetN && buf.cirCount > 0) {
    const step = Math.max(1, Math.floor(buf.cirCount / Math.max(1, targetN - n)));
    for (let i = 0; i < buf.cirCount && n < targetN; i += step) {
      const o = i * 4, m = n * 3;
      const ang = (i * 2.399963) % (Math.PI * 2);
      out[m] = cirBuf[o] + Math.cos(ang) * cirBuf[o + 2];
      out[m + 1] = cirBuf[o + 1] + Math.sin(ang) * cirBuf[o + 2];
      n++;
    }
  }
  for (let i = 0; i < n; i++) out[i * 3 + 2] = Math.atan2(out[i * 3 + 1], out[i * 3]);
  // Stable insertion sort: the same order as a stable Array.prototype.sort on the angle.
  for (let i = 1; i < n; i++) {
    const x = out[i * 3], y = out[i * 3 + 1], a = out[i * 3 + 2];
    let j = i - 1;
    while (j >= 0 && out[j * 3 + 2] > a) {
      out[j * 3 + 3] = out[j * 3];
      out[j * 3 + 4] = out[j * 3 + 1];
      out[j * 3 + 5] = out[j * 3 + 2];
      j--;
    }
    out[j * 3 + 3] = x;
    out[j * 3 + 4] = y;
    out[j * 3 + 5] = a;
  }
  return n;
}

function bouwDuoprisma(bufA, bufB, outBuf, { tau = 0.78, nA = 20, nB = 16, weight = 0.16, scale = 0.92 } = {}) {
  outBuf.segCount = 0;
  outBuf.cirCount = 0;
  const A = _duoA = duoScratch(_duoA, bufA, nA);
  const B = _duoB = duoScratch(_duoB, bufB, nB);
  const countA = duoSample(bufA, nA, A);
  const countB = duoSample(bufB, nB, B);
  if (countA < 3 || countB < 3) return;
  const ct = Math.cos(tau), st = Math.sin(tau);
  const seg = outBuf.segBuf;
  const cir = outBuf.cirBuf;
  let sc = 0, cc = 0;
  // Each 4D point (p, q) projects to x, y after the Clifford rotation; its depth is the length
  // of the part that rotates out of view.
  // Ribben langs contour A voor elke 2e laag van B, en langs B voor elke 2e laag van A
  const strideB = Math.max(1, Math.floor(countB / 8));
  for (let k = 0; k < countB; k += strideB) {
    const qx = B[k * 3], qy = B[k * 3 + 1];
    for (let j = 0; j < countA && sc < MAX_SEGS; j++) {
      const j2 = (j + 1) % countA;
      const px = A[j * 3], py = A[j * 3 + 1];
      const rx = A[j2 * 3], ry = A[j2 * 3 + 1];
      const d = 0.5 * (Math.hypot(ct * qx - st * px, ct * qy - st * py)
                     + Math.hypot(ct * qx - st * rx, ct * qy - st * ry));
      const w = weight * (0.45 + 0.55 / (1 + d * 1.4));
      const o = sc * 5;
      seg[o] = (ct * px + st * qx) * scale;
      seg[o + 1] = (ct * py + st * qy) * scale;
      seg[o + 2] = (ct * rx + st * qx) * scale;
      seg[o + 3] = (ct * ry + st * qy) * scale;
      seg[o + 4] = w;
      sc++;
    }
  }
  const strideA = Math.max(1, Math.floor(countA / 8));
  for (let j = 0; j < countA; j += strideA) {
    const px = A[j * 3], py = A[j * 3 + 1];
    for (let k = 0; k < countB && sc < MAX_SEGS; k++) {
      const k2 = (k + 1) % countB;
      const qx = B[k * 3], qy = B[k * 3 + 1];
      const rx = B[k2 * 3], ry = B[k2 * 3 + 1];
      const x1 = (ct * px + st * qx) * scale;
      const y1 = (ct * py + st * qy) * scale;
      const d = 0.5 * (Math.hypot(ct * qx - st * px, ct * qy - st * py)
                     + Math.hypot(ct * rx - st * px, ct * ry - st * py));
      const w = weight * (0.45 + 0.55 / (1 + d * 1.4));
      const o = sc * 5;
      seg[o] = x1;
      seg[o + 1] = y1;
      seg[o + 2] = (ct * px + st * rx) * scale;
      seg[o + 3] = (ct * py + st * ry) * scale;
      seg[o + 4] = w;
      sc++;
      if (cc < 72 && d < 0.42 && k % 2 === 0) {
        const co = cc * 4;
        cir[co] = x1; cir[co + 1] = y1; cir[co + 2] = 0.007 + 0.011 * (1 - d); cir[co + 3] = w * 1.9;
        cc++;
      }
    }
  }
  outBuf.segCount = sc;
  outBuf.cirCount = cc;
}

// Vloeiende geodetische latent-morph tussen twee yantra-buffers (seg & cirkel).
function morphYantras(bufA, bufB, u, outBuf) {
  const s = u * u * (3 - 2 * u);
  const inv = 1 - s;
  const swirl = Math.sin(s * Math.PI) * 0.35;
  const cSw = Math.cos(swirl), sSw = Math.sin(swirl);
  const nSeg = Math.min(MAX_SEGS, Math.max(bufA.segCount, bufB.segCount));
  const oS = outBuf.segBuf, aS = bufA.segBuf, bS = bufB.segBuf;
  let sc = 0;
  for (let i = 0; i < nSeg; i++) {
    const ia = bufA.segCount > 0 ? (i % bufA.segCount) * 5 : -1;
    const ib = bufB.segCount > 0 ? (i % bufB.segCount) * 5 : -1;
    const ax1 = ia >= 0 ? aS[ia] : 0, ay1 = ia >= 0 ? aS[ia + 1] : 0;
    const ax2 = ia >= 0 ? aS[ia + 2] : 0, ay2 = ia >= 0 ? aS[ia + 3] : 0;
    const aw = ia >= 0 ? aS[ia + 4] : 0;
    const bx1 = ib >= 0 ? bS[ib] : 0, by1 = ib >= 0 ? bS[ib + 1] : 0;
    const bx2 = ib >= 0 ? bS[ib + 2] : 0, by2 = ib >= 0 ? bS[ib + 3] : 0;
    const bw = ib >= 0 ? bS[ib + 4] : 0;
    const x1 = ax1 * inv + bx1 * s, y1 = ay1 * inv + by1 * s;
    const x2 = ax2 * inv + bx2 * s, y2 = ay2 * inv + by2 * s;
    const o = sc * 5;
    oS[o] = x1 * cSw - y1 * sSw; oS[o + 1] = x1 * sSw + y1 * cSw;
    oS[o + 2] = x2 * cSw - y2 * sSw; oS[o + 3] = x2 * sSw + y2 * cSw;
    oS[o + 4] = aw * inv + bw * s;
    sc++;
  }
  outBuf.segCount = sc;
  const nCir = Math.min(MAX_CIRS, Math.max(bufA.cirCount, bufB.cirCount));
  const oC = outBuf.cirBuf, aC = bufA.cirBuf, bC = bufB.cirBuf;
  let cc = 0;
  for (let i = 0; i < nCir; i++) {
    const ia = bufA.cirCount > 0 ? (i % bufA.cirCount) * 4 : -1;
    const ib = bufB.cirCount > 0 ? (i % bufB.cirCount) * 4 : -1;
    const ax = ia >= 0 ? aC[ia] : 0, ay = ia >= 0 ? aC[ia + 1] : 0, ar = ia >= 0 ? aC[ia + 2] : 0.002, aw = ia >= 0 ? aC[ia + 3] : 0;
    const bx = ib >= 0 ? bC[ib] : 0, by = ib >= 0 ? bC[ib + 1] : 0, br = ib >= 0 ? bC[ib + 2] : 0.002, bw = ib >= 0 ? bC[ib + 3] : 0;
    const cx = ax * inv + bx * s, cy = ay * inv + by * s;
    const o = cc * 4;
    oC[o] = cx * cSw - cy * sSw; oC[o + 1] = cx * sSw + cy * cSw;
    oC[o + 2] = Math.max(0.002, ar * inv + br * s);
    oC[o + 3] = aw * inv + bw * s;
    cc++;
  }
  outBuf.cirCount = cc;
}

return { MAX_SEGS, MAX_CIRS, YANTRAS, maakBuffer, bouwYantra, bouwSynapsen, bouwDuoprisma, morphYantras };
})();

// === sefirot-data.js ===
const { SEFIROT_POS, PADEN_22, BLIKSEM_VOLGORDE, SEFIROT, vindSefira, bouwSefiraBoom } = (() => {
// Etz Chaim: De 10 Sefirot + de verborgen poort Da'at,
// elk diep metafysisch en wiskundig verweven met de 24 hoogdimensionale yantras,
// de 3 Zuilen, de 4 Werelden (Atzilut, Beriah, Yetzirah, Assiah) en de 22 Paden.
const SEFIROT_POS = {
  keter:    [ 0.00,  0.86],
  chokmah:  [ 0.48,  0.62],
  binah:    [-0.48,  0.62],
  daat:     [ 0.00,  0.42],
  chesed:   [ 0.48,  0.18],
  gevurah:  [-0.48,  0.18],
  tiferet:  [ 0.00, -0.04],
  netzach:  [ 0.48, -0.34],
  hod:      [-0.48, -0.34],
  yesod:    [ 0.00, -0.58],
  malkuth:  [ 0.00, -0.88],
};

// De 22 klassieke paden van de Levensboom (Sefer Yetzirah)
const PADEN_22 = [
  ['keter', 'chokmah', 'א Alef'],
  ['keter', 'binah', 'ב Bet'],
  ['keter', 'tiferet', 'ג Gimel'],
  ['chokmah', 'binah', 'ד Dalet'],
  ['chokmah', 'tiferet', 'ה He'],
  ['chokmah', 'chesed', 'ו Vav'],
  ['binah', 'tiferet', 'ז Zayin'],
  ['binah', 'gevurah', 'ח Chet'],
  ['chesed', 'gevurah', 'ט Tet'],
  ['chesed', 'tiferet', 'י Yod'],
  ['chesed', 'netzach', 'כ Kaf'],
  ['gevurah', 'tiferet', 'ל Lamed'],
  ['gevurah', 'hod', 'מ Mem'],
  ['tiferet', 'netzach', 'נ Nun'],
  ['tiferet', 'yesod', 'ס Samech'],
  ['tiferet', 'hod', 'ע Ayin'],
  ['netzach', 'hod', 'פ Pe'],
  ['netzach', 'yesod', 'צ Tzadi'],
  ['netzach', 'malkuth', 'ק Qof'],
  ['hod', 'yesod', 'ר Resh'],
  ['hod', 'malkuth', 'ש Shin'],
  ['yesod', 'malkuth', 'ת Tav'],
];

// De Bliksemschicht van Creatie (van Keter naar Malkuth)
const BLIKSEM_VOLGORDE = [
  'keter', 'chokmah', 'binah', 'daat', 'chesed', 'gevurah', 'tiferet', 'netzach', 'hod', 'yesod', 'malkuth',
];
const SEFIROT = [
  {
    id: 'keter',
    nummer: 'I',
    naam: 'Keter',
    hebreeuws: 'כתר',
    betekenis: 'The Crown',
    zuil: 'Middle Pillar · Balance',
    wereld: 'Atzilut · Emanation',
    ziel: 'Yechidah · Oneness',
    yantraA: 15, // Thirty Crown (8D E8)
    yantraB: 2,  // Nearing (∞D becoming a circle)
    symOrder: 15,
    neuralSeed: 0.11,
    neuralAmt: 0.88,
    sharpMix: 0.16,
    palet: {
      baseCol: [0.0016, 0.0018, 0.0024],
      colA: [0.76, 0.78, 0.86],
      colB: [0.82, 0.66, 0.36],
      colS: [0.92, 0.90, 0.82],
      colCross: [1.0, 0.98, 0.92],
      accent: '#f7f1de',
    },
    kernzin: 'The still zero point where the Infinite (Ein Sof) first touches the will to be.',
    metafysica: 'Keter stands above thought and form: she is the threshold between Ayin (the unnameable Nothing) and Yesh (that which exists). That is why she is called the Crown and not the head, for a crown rests above thinking. In the 8D E8 Thirty Crown and the endless polygon growth of Nearing you see exactly this secret: the highest order arising without force, purely by drawing ever nearer to the perfect circle.',
    designVerweving: 'The 30-fold E8 crown forms the diamond crown field while Nearing keeps unfolding new sides from the center. The SIREN field mirrors 15-fold symmetry without ever filling the empty core.',
  },
  {
    id: 'chokmah',
    nummer: 'II',
    naam: 'Chokmah',
    hebreeuws: 'חכמה',
    betekenis: 'Wisdom',
    zuil: 'Right Pillar · Mercy',
    wereld: 'Atzilut · Emanation',
    ziel: 'Chayah · Living Light',
    yantraA: 11, // Curlfall (∞D Gauss-sum lightning)
    yantraB: 5,  // Fiber Wreath (4D Hopf S3)
    symOrder: 8,
    neuralSeed: 0.23,
    neuralAmt: 0.92,
    sharpMix: 0.08,
    palet: {
      baseCol: [0.0014, 0.0020, 0.0038],
      colA: [0.34, 0.62, 0.92],
      colB: [0.68, 0.76, 0.88],
      colS: [0.56, 0.78, 0.96],
      colCross: [0.92, 0.98, 1.0],
      accent: '#9bd8ff',
    },
    kernzin: 'The indivisible lightning flash of original insight, before language or analysis begins.',
    metafysica: 'Chokmah is the first point (the letter Yod) in which the whole future edifice is already present as a seed. She is not stored knowledge but the sudden clarity that strikes through the dark. The infinite-dimensional Gauss spiral of Curlfall and the endlessly interflowing 4D Hopf circles of Fiber Wreath picture that single, indivisible insight unfolding itself without a break.',
    designVerweving: 'Curlfall draws the quadratic lightning line straight through the 4D Hopf fibers. At every crossing the neural field ignites starlight that links the whole constellation in a fraction of a second.',
  },
  {
    id: 'binah',
    nummer: 'III',
    naam: 'Binah',
    hebreeuws: 'בינה',
    betekenis: 'Understanding',
    zuil: 'Left Pillar · Severity',
    wereld: 'Beriah · Creation',
    ziel: 'Neshamah · Deep Breath',
    yantraA: 16, // Inner Vault (4D 600-cell cathedral)
    yantraB: 9,  // Fiveroot (C2 Calabi-Yau, 25 glass leaves)
    symOrder: 10,
    neuralSeed: 0.37,
    neuralAmt: 0.90,
    sharpMix: 0.14,
    palet: {
      baseCol: [0.0024, 0.0013, 0.0026],
      colA: [0.58, 0.20, 0.34],
      colB: [0.32, 0.30, 0.66],
      colS: [0.74, 0.42, 0.32],
      colCross: [0.98, 0.80, 0.72],
      accent: '#e8a4b4',
    },
    kernzin: 'The great receiving vault that slows the lightning of wisdom and brings it to birth.',
    metafysica: 'Without Binah the insight of Chokmah would vanish at once. Binah is the Great Mother (Ima) who enfolds the point, creates time and measure, and builds a habitable world from it. That is why we pair the 4D 600-cell cathedral of Inner Vault with the 25 holomorphic Calabi-Yau leaves of Fiveroot: deep, enfolding architecture in which light is given space and permanence.',
    designVerweving: 'The 600-cell vault carries the sliding Calabi-Yau glass leaves in deep Saturn indigo and carmine. The 4D duoprism weaves ribs around the center like a Gothic dome.',
  },
  {
    id: 'daat',
    nummer: 'Ø',
    naam: "Da'at",
    hebreeuws: 'דעת',
    betekenis: 'Knowledge, the Hidden Gate',
    zuil: 'Middle Pillar · The Abyss',
    wereld: 'Bridge between Atzilut & Beriah',
    ziel: 'Direct Presence',
    yantraA: 4,  // Allmirror (H3 circle mirrors)
    yantraB: 8,  // Pearlslice (Soddy 3D sphere packing)
    symOrder: 6,
    neuralSeed: 0.51,
    neuralAmt: 0.96,
    sharpMix: 0.08,
    palet: {
      baseCol: [0.0015, 0.0016, 0.0034],
      colA: [0.46, 0.28, 0.78],
      colB: [0.16, 0.56, 0.76],
      colS: [0.72, 0.62, 0.94],
      colCross: [0.92, 0.96, 1.0],
      accent: '#b8a6ff',
    },
    kernzin: 'Not an eleventh possession, but the transparent abyss in which knower and known become one.',
    metafysica: "Da'at appears on the Tree of Life as a dotted circle above the Abyss: she becomes visible once the ego stops trying to grasp. Where Chokmah (flash) and Binah (form) recognize each other in silence, direct knowing opens. Allmirror turns inner and outer world inside out without a single crossing; Pearlslice lets new worlds rise out of nothing as points of light.",
    designVerweving: 'The hyperbolic mirrors of Allmirror and the Soddy spheres of Pearlslice meet only at pure points of tangency, where the neural network ignites strings of pearls made of light.',
  },
  {
    id: 'chesed',
    nummer: 'IV',
    naam: 'Chesed',
    hebreeuws: 'חסד',
    betekenis: 'Loving-kindness & Expansion',
    zuil: 'Right Pillar · Mercy',
    wereld: 'Yetzirah · Formation',
    ziel: 'Ruach · Outward Breath',
    yantraA: 13, // Golden Drift (H2 golden-ratio expansion)
    yantraB: 7,  // Fraction Spring (Ford circles)
    symOrder: 5,
    neuralSeed: 0.64,
    neuralAmt: 0.88,
    sharpMix: 0.06,
    palet: {
      baseCol: [0.0012, 0.0020, 0.0040],
      colA: [0.16, 0.46, 0.86],
      colB: [0.46, 0.68, 0.92],
      colS: [0.68, 0.82, 0.96],
      colCross: [0.94, 0.98, 1.0],
      accent: '#78bfff',
    },
    kernzin: 'The unconditional current that always grants more space, light and possibility.',
    metafysica: 'Chesed is the first force in the emotional and creative world: pure generosity, expansion and trust. In the hyperbolic space of Golden Drift, pentagons swell endlessly outward at exact golden-ratio measure, while from a single source point in Fraction Spring ever finer kissing circles well up. Without measure she would flood everything; that is exactly why she breathes together with Gevurah.',
    designVerweving: 'Both yantras live in the same hyperbolic disk and condense toward the horizon in deep lapis blue and liquid silver, without ever crowding each other out.',
  },
  {
    id: 'gevurah',
    nummer: 'V',
    naam: 'Gevurah',
    hebreeuws: 'גבורה',
    betekenis: 'Severity & Discernment',
    zuil: 'Left Pillar · Severity',
    wereld: 'Yetzirah · Formation',
    ziel: 'Ruach · Holy Fire',
    yantraA: 20, // Skewlock (Poncelet light chains)
    yantraB: 18, // Foldwing (6D D6 golden planes)
    symOrder: 7,
    neuralSeed: 0.77,
    neuralAmt: 0.90,
    sharpMix: 0.24,
    palet: {
      baseCol: [0.0028, 0.0012, 0.0014],
      colA: [0.84, 0.22, 0.09],
      colB: [0.76, 0.44, 0.12],
      colS: [0.92, 0.38, 0.14],
      colCross: [1.0, 0.88, 0.58],
      accent: '#ff7e56',
    },
    kernzin: 'The courageous boundary that burns away the superfluous so that the essential remains standing.',
    metafysica: 'Gevurah is the holy no that gives every yes its meaning. She is tzimtzum (contraction), justice, firmness of form and the fire of the smith. The razor-sharp Poncelet light chains of Skewlock and the 15 rotating golden planes of Foldwing in 6D cut through the darkness with surgical clarity: nothing survives that does not bear weight.',
    designVerweving: 'Taut carmine and vermilion rays cut through forged gold with heightened line contrast (sharpMix), so that every intersection leaps like a spark from the fire.',
  },
  {
    id: 'tiferet',
    nummer: 'VI',
    naam: 'Tiferet',
    hebreeuws: 'תפארת',
    betekenis: 'Beauty & Heart',
    zuil: 'Middle Pillar · Balance',
    wereld: 'Yetzirah · The Solar Heart',
    ziel: 'Ruach · Truth (Emet)',
    yantraA: 1,  // Turnwater (T4 nine-pointed sun star)
    yantraB: 12, // Twelvebreath (8D C4 dodecagons)
    symOrder: 9,
    neuralSeed: 0.44,
    neuralAmt: 0.92,
    sharpMix: 0.08,
    palet: {
      baseCol: [0.0022, 0.0018, 0.0012],
      colA: [0.78, 0.44, 0.10],
      colB: [0.68, 0.56, 0.20],
      colS: [0.88, 0.66, 0.26],
      colCross: [1.0, 0.95, 0.76],
      accent: '#f7d57e',
    },
    kernzin: 'The radiant heart of the Tree of Life, where mercy and severity meet in truth.',
    metafysica: 'Tiferet is connected to eight other Sefirot: she is the sun at the center of the whole system. In Kabbalah, beauty never means outward adornment, but the pure harmony in which opposing forces resolve into clarity. The 180 rigid golden threads of Turnwater, weaving a living nine-pointed star of light and fused with the 8D strings of Twelvebreath, reveal that breathing balance.',
    designVerweving: 'Warm Nalicht solar gold radiates from the exact heart of the Tree of Life; all paths to Chesed, Gevurah, Keter, Netzach, Hod and Yesod converge here as one living center.',
  },
  {
    id: 'netzach',
    nummer: 'VII',
    naam: 'Netzach',
    hebreeuws: 'נצח',
    betekenis: 'Victory & Eternal Cadence',
    zuil: 'Right Pillar · Mercy',
    wereld: 'Yetzirah · Rhythm of Life',
    ziel: 'Ruach · Inspired Longing',
    yantraA: 22, // Sixbreath (T6 Fibonacci geodesic)
    yantraB: 14, // Dragon Rose (9D -> ∞D spiral rose)
    symOrder: 6,
    neuralSeed: 0.59,
    neuralAmt: 0.92,
    sharpMix: 0.07,
    palet: {
      baseCol: [0.0012, 0.0024, 0.0018],
      colA: [0.16, 0.64, 0.42],
      colB: [0.68, 0.50, 0.16],
      colS: [0.42, 0.76, 0.54],
      colCross: [0.90, 1.0, 0.84],
      accent: '#7ce8b0',
    },
    kernzin: 'The tireless current of life that overcomes time through rhythm, repetition and devotion.',
    metafysica: 'Netzach stands for music, natural law, instinctive resilience and the long breath of creation. Where a single moment fades, rhythm makes something last. The closed 12D Fibonacci geodesic (1, 2, 3, 5, 8, 13) of Sixbreath and the organically unfolding 9D Dragon Rose carry exactly that endless, never-resting growth of all that lives.',
    designVerweving: 'Emerald Fibonacci geodesics braid through honey-gold 9D rose lobes; the neural field follows sixfold harmonics like a visible pulse.',
  },
  {
    id: 'hod',
    nummer: 'VIII',
    naam: 'Hod',
    hebreeuws: 'הוד',
    betekenis: 'Splendor & Resonance',
    zuil: 'Left Pillar · Severity',
    wereld: 'Yetzirah · Language & Measure',
    ziel: 'Ruach · Clarity',
    yantraA: 10, // Horizon Turn (RP2, 31 great circles)
    yantraB: 24, // Chasmsong (10D spectral eigenvalues)
    symOrder: 10,
    neuralSeed: 0.83,
    neuralAmt: 0.86,
    sharpMix: 0.22,
    palet: {
      baseCol: [0.0022, 0.0016, 0.0013],
      colA: [0.80, 0.46, 0.14],
      colB: [0.58, 0.62, 0.70],
      colS: [0.88, 0.64, 0.34],
      colCross: [1.0, 0.92, 0.76],
      accent: '#f5b878',
    },
    kernzin: 'The reflection of light in sign, language, mathematics and humble precision.',
    metafysica: 'Hod is the twin of Netzach: where Netzach is the upwelling and the music, Hod is the score, the language and the echo that gives the light back. In Hebrew, Hod means both splendor and grateful acknowledgment. The projective great circles of Horizon Turn and the mutually avoiding 10D spectral tones of Chasmsong show how pure structure makes resonance possible.',
    designVerweving: 'Great circles cut like clear measure lines through the 10D spectral waves of Chasmsong, in warm quicksilver and amber orange.',
  },
  {
    id: 'yesod',
    nummer: 'IX',
    naam: 'Yesod',
    hebreeuws: 'יסוד',
    betekenis: 'The Foundation',
    zuil: 'Middle Pillar · Balance',
    wereld: 'Yetzirah · The Mirror',
    ziel: 'Nefesh · Dream & Connection',
    yantraA: 21, // Cleft Eye (chord caustic)
    yantraB: 23, // Ghostweave (4D S3 Clifford tori)
    symOrder: 7,
    neuralSeed: 0.31,
    neuralAmt: 0.94,
    sharpMix: 0.08,
    palet: {
      baseCol: [0.0018, 0.0014, 0.0034],
      colA: [0.48, 0.32, 0.82],
      colB: [0.24, 0.56, 0.82],
      colS: [0.68, 0.52, 0.92],
      colCross: [0.94, 0.90, 1.0],
      accent: '#c5b0ff',
    },
    kernzin: 'The hidden burning mirror that focuses all nine higher forces toward the world.',
    metafysica: 'Yesod is the channel just above visible reality: imagination, subconscious patterns, memory and connectedness. Everything that appears in Malkuth is first gathered and mirrored in Yesod. Cleft Eye focuses hundreds of straight chords into one flowing caustic of light; Ghostweave lets two 4D Clifford tori glide through each other without ever touching in four dimensions.',
    designVerweving: 'Moonlight violet and deep indigo gather into a bright focal point on the lower axis of the Tree, like the invisible foundation beneath the visible work.',
  },
  {
    id: 'malkuth',
    nummer: 'X',
    naam: 'Malkuth',
    hebreeuws: 'מלכות',
    betekenis: 'Kingdom · Earth',
    zuil: 'Middle Pillar · Embodiment',
    wereld: 'Assiah · Action & Matter',
    ziel: 'Nefesh · Embodied Soul',
    yantraA: 3,  // Seventide (5D in Z7 crystal lattice)
    yantraB: 6,  // Elevenfold (11D phason rhombus tiling)
    yantraC: 17, // Changeheart (4D self-dual 24-cell)
    symOrder: 7,
    neuralSeed: 0.91,
    neuralAmt: 0.86,
    sharpMix: 0.14,
    palet: {
      baseCol: [0.0020, 0.0016, 0.0014],
      colA: [0.68, 0.44, 0.16],
      colB: [0.44, 0.52, 0.24],
      colS: [0.76, 0.28, 0.20],
      colCross: [0.98, 0.88, 0.64],
      accent: '#e2be78',
    },
    kernzin: 'Completion in stone, body and deed: Keter is in Malkuth, and Malkuth is in Keter.',
    metafysica: 'Malkuth is the great secret of the whole Tree of Life. She has no light of her own, but receives and embodies all nine above her in the tangible world. Precisely in concrete work, in the body and in this present hour, the Crown returns to itself. The 7D and 11D crystal lattices of Seventide and Elevenfold provide that earthly tiling in which every phason shift mirrors the entire cosmos.',
    designVerweving: 'Earth ochre, olive gold and deep ruby form a 77-fold moiré crystal floor with the self-dual 24-cell as its cornerstone: the highest light, landed in tangible form.',
  },
];
function vindSefira(id) {
  return SEFIROT.find(s => s.id === id) || SEFIROT[6]; // Tiferet als gouden midden
}

// Bouwt de geometrische Levensboom (Etz Chaim) rechtstreeks als HDR-laag in wereldcoordinaten [-1, 1],
// met de actieve Sefira als stralende kern, haar 22 paden en synaptische stralenkrans!
function bouwSefiraBoom(actieveId, t, outBuf, { bliksemVoortgang = 1.0, scale = 0.88, weight = 1.0 } = {}) {
  outBuf.segCount = 0;
  outBuf.cirCount = 0;
  const seg = outBuf.segBuf;
  const cir = outBuf.cirBuf;
  let sc = 0, cc = 0;

  const pushSeg = (x1, y1, x2, y2, w) => {
    if (sc >= 12000) return;
    const o = sc * 5;
    seg[o] = x1; seg[o + 1] = y1; seg[o + 2] = x2; seg[o + 3] = y2; seg[o + 4] = w * weight;
    sc++;
  };
  const pushCir = (cx, cy, r, w) => {
    if (cc >= 8000) return;
    const o = cc * 4;
    cir[o] = cx; cir[o + 1] = cy; cir[o + 2] = r; cir[o + 3] = w * weight;
    cc++;
  };

  const ademen = 1 + 0.015 * Math.sin(t * 0.9);
  const pos = id => {
    const p = SEFIROT_POS[id];
    return [p[0] * scale * ademen, p[1] * scale * ademen];
  };

  // 1. De 22 paden van de Levensboom: verbonden paden met de actieve Sefira gloeien helder op!
  for (const [aId, bId] of PADEN_22) {
    const [x1, y1] = pos(aId);
    const [x2, y2] = pos(bId);
    const raaktActief = aId === actieveId || bId === actieveId;
    const w = raaktActief ? 0.62 + 0.16 * Math.sin(t * 2.4) : 0.15;
    pushSeg(x1, y1, x2, y2, w);
  }

  // 2. De drie verticale Zuilen als subtiele kosmische richtlijnen
  const zW = 0.08;
  pushSeg(-0.48 * scale * ademen, -0.50 * scale, -0.48 * scale * ademen, 0.72 * scale, zW);
  pushSeg( 0.48 * scale * ademen, -0.50 * scale,  0.48 * scale * ademen, 0.72 * scale, zW);
  pushSeg( 0.00, -0.96 * scale, 0.00, 0.96 * scale, 0.12);

  // 3. De Bliksemschicht van Creatie (subtiele lichtader langs de emanatie-volgorde)
  const maxStep = Math.floor(bliksemVoortgang * (BLIKSEM_VOLGORDE.length - 1));
  for (let i = 0; i < maxStep; i++) {
    const [x1, y1] = pos(BLIKSEM_VOLGORDE[i]);
    const [x2, y2] = pos(BLIKSEM_VOLGORDE[i + 1]);
    pushSeg(x1, y1, x2, y2, 0.25);
  }

  // 4. Alle 10 Sefirot + Da'at als sacrale lichtringen
  for (const s of SEFIROT) {
    const [cx, cy] = pos(s.id);
    const isActief = s.id === actieveId;
    const baseR = (isActief ? 0.105 : (s.id === 'daat' ? 0.056 : 0.062)) * (scale / 0.88);
    pushCir(cx, cy, baseR, isActief ? 1.05 : (s.id === 'daat' ? 0.24 : 0.40));
    if (isActief) {
      // Dubbele kroonring + ademende aura + 12 fijne lichtstralen rond de actieve Sefira
      pushCir(cx, cy, baseR * 0.62, 0.74);
      pushCir(cx, cy, baseR * (1.38 + 0.08 * Math.sin(t * 2.2)), 0.44);
      for (let k = 0; k < 12; k++) {
        const ang = (k / 12) * Math.PI * 2 + t * 0.18;
        const r1 = baseR * 1.05;
        const r2 = baseR * (k % 3 === 0 ? 1.85 : 1.45);
        pushSeg(
          cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1,
          cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2,
          0.38
        );
      }
    } else {
      pushCir(cx, cy, baseR * 0.24, 0.30);
    }
  }

  outBuf.segCount = sc;
  outBuf.cirCount = cc;
}

return { SEFIROT_POS, PADEN_22, BLIKSEM_VOLGORDE, SEFIROT, vindSefira, bouwSefiraBoom };
})();

// === legendarisch.js ===
const { bouwITjingQ6, bouwSriYantra, bouwGirihKoepel, bouwIndrasNet, LEGENDARISCH_LIJST } = (() => {
// Vier legendarische instanties van mystieke geometrie op 60fps (WebGL2 HDR segBuf/cirBuf):
// 1. De 64 Hexagrammen van de I Tjing als 6D Binaire Hyperkubus (Q6, Shao Yong 1060)
// 2. De Exacte Sri Yantra / Meru Chakra (9 driehoeken -> 43 driehoeken + lotussen + Bhupura)
// 3. Perzische Shamsa & Girih Quasi-Kristalkoepel (Isfahan, 15e eeuw)
// 4. Indra's Net (Avatamsaka Sutra, 3e eeuw: hyperbolisch juwelen-hologram)

const TAU = Math.PI * 2;
const PHI = (1 + Math.sqrt(5)) * 0.5;

function makePusher(buf, { rot = 0, scale = 1, weight = 1, append = false } = {}) {
  let sc = append ? buf.segCount : 0;
  let cc = append ? buf.cirCount : 0;
  const seg = buf.segBuf;
  const cir = buf.cirBuf;
  const cr = Math.cos(rot), sr = Math.sin(rot);
  const pushSeg = (x1, y1, x2, y2, w) => {
    if (sc >= 12000) return;
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) return;
    const o = sc * 5;
    seg[o]     = (x1 * cr - y1 * sr) * scale;
    seg[o + 1] = (x1 * sr + y1 * cr) * scale;
    seg[o + 2] = (x2 * cr - y2 * sr) * scale;
    seg[o + 3] = (x2 * sr + y2 * cr) * scale;
    seg[o + 4] = w * weight;
    sc++;
  };
  const pushCir = (cx, cy, r, w) => {
    if (cc >= 8000 || r <= 0 || !Number.isFinite(r) || !Number.isFinite(cx) || !Number.isFinite(cy)) return;
    const o = cc * 4;
    cir[o]     = (cx * cr - cy * sr) * scale;
    cir[o + 1] = (cx * sr + cy * cr) * scale;
    cir[o + 2] = r * scale;
    cir[o + 3] = w * weight;
    cc++;
  };
  const commit = () => { buf.segCount = sc; buf.cirCount = cc; };
  return { pushSeg, pushCir, commit };
}

// =========================================================================
// 1. I TJING · 64 HEXAGRAMMEN & 6D BINAIRE HYPERKUBUS Q6 (Shao Yong, 1060)
// =========================================================================
function bouwITjingQ6(t, buf, opts = {}) {
  const { includeCube = true, ringOnly = false } = opts;
  const { pushSeg, pushCir, commit } = makePusher(buf, opts);

  // 1a. Buitenste en binnenste hemelringen rond de 64 hexagrammen
  const rIn = ringOnly ? 0.74 : 0.70;
  const rOut = ringOnly ? 0.96 : 0.94;
  pushCir(0, 0, rIn - 0.025, 0.34);
  pushCir(0, 0, rOut + 0.025, 0.42);
  pushCir(0, 0, rIn - 0.055, 0.16);

  // Welk hexagram pulseert als het actieve orakel-punt
  const activeHex = Math.floor((t * 1.4) % 64);

  // Alle 64 binaire hexagrammen in Shao Yong's cirkelvolgorde (0..63, Gray-achtig binair)
  const slowRot = t * 0.035;
  for (let h = 0; h < 64; h++) {
    // Shao Yong schikking: linkerhelft 0..31 stijgend, rechterhelft 63..32 spiegelend
    const bin = h < 32 ? h : (95 - h);
    const theta = (h / 64) * TAU + slowRot;
    const ct = Math.cos(theta), st = Math.sin(theta);
    const tx = -st, ty = ct; // tangent
    const isActief = h === activeHex || ((h + 32) % 64) === activeHex;
    const wave = 0.5 + 0.5 * Math.sin(theta * 4 - t * 1.6);
    const baseW = isActief ? 0.88 : (0.28 + 0.18 * wave);
    const halfSpan = 0.024;
    const gap = 0.0055;

    for (let bit = 0; bit < 6; bit++) {
      const r = rIn + (bit / 5) * (rOut - rIn);
      const cx = ct * r, cy = st * r;
      const isYang = ((bin >> bit) & 1) === 1;
      if (isYang) {
        pushSeg(cx - tx * halfSpan, cy - ty * halfSpan, cx + tx * halfSpan, cy + ty * halfSpan, baseW);
      } else {
        pushSeg(cx - tx * halfSpan, cy - ty * halfSpan, cx - tx * gap, cy - ty * gap, baseW * 0.92);
        pushSeg(cx + tx * gap, cy + ty * gap, cx + tx * halfSpan, cy + ty * halfSpan, baseW * 0.92);
      }
    }
    // Elke 8e positie (de 8 Trigrammen / Bagua): fijne radiale merklijn
    if (h % 8 === 0) {
      pushSeg(ct * (rIn - 0.055), st * (rIn - 0.055), ct * (rIn - 0.02), st * (rIn - 0.02), 0.52);
    }
  }

  // 1b. De echte 6D binaire hyperkubus Q6 (64 hoekpunten, 192 kanten van Hamming-afstand 1)
  if (includeCube && !ringOnly) {
    const a1 = t * 0.17, a2 = t * 0.11, a3 = t * 0.07;
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const c2 = Math.cos(a2), s2 = Math.sin(a2);
    const c3 = Math.cos(a3), s3 = Math.sin(a3);

    // 6 basisvectoren op de 12-voudige Petrie-projectie met drie gekoppelde 6D-vlakrotaties
    const bx = new Float64Array(6);
    const by = new Float64Array(6);
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI + (k % 2 === 0 ? a1 * 0.45 : -a2 * 0.35);
      bx[k] = Math.cos(ang);
      by[k] = Math.sin(ang);
    }
    // Roteer paren (0,3), (1,4), (2,5) in 6D
    const px = new Float64Array(64);
    const py = new Float64Array(64);
    const depth = new Float64Array(64);
    const cubeScale = 0.21;
    for (let v = 0; v < 64; v++) {
      const d = [
        ((v >> 0) & 1) ? 1 : -1,
        ((v >> 1) & 1) ? 1 : -1,
        ((v >> 2) & 1) ? 1 : -1,
        ((v >> 3) & 1) ? 1 : -1,
        ((v >> 4) & 1) ? 1 : -1,
        ((v >> 5) & 1) ? 1 : -1,
      ];
      // 3 onafhankelijke 2D-rotaties in R^6
      const r0 = d[0] * c1 - d[3] * s1, r3 = d[0] * s1 + d[3] * c1;
      const r1 = d[1] * c2 - d[4] * s2, r4 = d[1] * s2 + d[4] * c2;
      const r2 = d[2] * c3 - d[5] * s3, r5 = d[2] * s3 + d[5] * c3;
      const rotV = [r0, r1, r2, r3, r4, r5];
      let x = 0, y = 0;
      for (let k = 0; k < 6; k++) { x += rotV[k] * bx[k]; y += rotV[k] * by[k]; }
      px[v] = x * cubeScale;
      py[v] = y * cubeScale;
      depth[v] = (r3 + r4 + r5) / 3;
    }
    // 192 kanten (elke v verbindt met v ^ (1<<bit) voor bit=0..5)
    for (let v = 0; v < 64; v++) {
      for (let bit = 0; bit < 6; bit++) {
        if ((v & (1 << bit)) !== 0) continue;
        const u = v | (1 << bit);
        const lum = 0.55 + 0.45 * (1 / (1 + Math.abs(depth[v] + depth[u])));
        pushSeg(px[v], py[v], px[u], py[u], 0.28 * lum);
      }
      if (v === activeHex || v === (63 - activeHex)) {
        pushCir(px[v], py[v], 0.022, 0.92);
      }
    }
  }

  commit();
}

// =========================================================================
// 2. EXACTE SRI YANTRA / MERU CHAKRA (9 in elkaar grijpende driehoeken -> 43!)
//    Gebaseerd op de klassieke numeriek gesloten Huet/Kulaichev coördinaten
// =========================================================================
// 9 driehoeken: [apexY, baseY, halfBaseX], op de eenheidscirkel r = 0.62
const SRI_TRIANGLES = [
  // 5 Shakti-driehoeken (punt omlaag)
  [-0.985,  0.540, 0.841],
  [-0.785,  0.755, 0.655],
  [-0.515,  0.355, 0.635],
  [-0.295,  0.195, 0.415],
  [-0.145,  0.075, 0.215],
  // 4 Shiva-driehoeken (punt omhoog)
  [ 0.985, -0.535, 0.845],
  [ 0.720, -0.765, 0.644],
  [ 0.440, -0.355, 0.560],
  [ 0.225, -0.185, 0.340],
];
function bouwSriYantra(t, buf, opts = {}) {
  const { includeBhupura = true, peripheryMode = false } = opts;
  const { pushSeg, pushCir, commit } = makePusher(buf, opts);

  // Ademende 3D Meru-piramide lift (elke schaal schuift zacht in Z-diepte)
  const breath = 0.025 * Math.sin(t * 0.95);
  const innerScale = peripheryMode ? 0.74 : 0.56;

  // 2a. De 9 in elkaar grijpende Shiva/Shakti driehoeken (kern van de Sri Chakra)
  SRI_TRIANGLES.forEach(([ay, by, bx], idx) => {
    const isShiva = idx >= 5;
    // Subtiele Meru-etage verschuiving per laag (geeft levend 3D/4D piramide-gevoel)
    const layer = idx % 5;
    const zScale = innerScale * (1 + breath * (1 - layer * 0.16));
    const microRot = 0.012 * Math.sin(t * 0.6 + idx * 0.7) * (isShiva ? 1 : -1);
    const cm = Math.cos(microRot), sm = Math.sin(microRot);
    const xform = (x, y) => [
      (x * cm - y * sm) * zScale,
      (x * sm + y * cm) * zScale,
    ];
    const pA = xform(0, ay);
    const pL = xform(-bx, by);
    const pR = xform(bx, by);
    const w = peripheryMode ? 0.20 : (0.58 + 0.14 * Math.sin(t * 1.4 + idx));
    pushSeg(pA[0], pA[1], pL[0], pL[1], w);
    pushSeg(pL[0], pL[1], pR[0], pR[1], w);
    pushSeg(pR[0], pR[1], pA[0], pA[1], w);
  });

  // Centrale Bindu (alleen vol in losse modus; in periferie subtiel)
  if (!peripheryMode) {
    pushCir(0, 0, 0.018 + 0.004 * Math.sin(t * 2.5), 1.0);
    pushCir(0, 0, 0.042, 0.45);
  }

  // 2b. Drie Mekhala-ringen rond de 9 driehoeken
  const rC0 = innerScale * 1.02;
  const rL8 = innerScale * 1.22;
  const rL16 = innerScale * 1.44;
  pushCir(0, 0, rC0, 0.52);
  pushCir(0, 0, rL8, 0.46);
  pushCir(0, 0, rL16, 0.52);

  // 2c. 8-bladige (Ashtadala) en 16-bladige (Shodashadala) Lotus-bogen
  const drawLotus = (count, rBase, rTip, w, phase) => {
    for (let i = 0; i < count; i++) {
      const a0 = (i / count) * TAU + phase;
      const a1 = ((i + 0.5) / count) * TAU + phase;
      const a2 = ((i + 1) / count) * TAU + phase;
      const midR = (rBase + rTip) * 0.52;
      const p0x = Math.cos(a0) * rBase, p0y = Math.sin(a0) * rBase;
      const m1x = Math.cos(a0 + (a1 - a0) * 0.45) * midR, m1y = Math.sin(a0 + (a1 - a0) * 0.45) * midR;
      const tipX = Math.cos(a1) * rTip, tipY = Math.sin(a1) * rTip;
      const m2x = Math.cos(a2 - (a2 - a1) * 0.45) * midR, m2y = Math.sin(a2 - (a2 - a1) * 0.45) * midR;
      const p2x = Math.cos(a2) * rBase, p2y = Math.sin(a2) * rBase;
      pushSeg(p0x, p0y, m1x, m1y, w);
      pushSeg(m1x, m1y, tipX, tipY, w * 1.15);
      pushSeg(tipX, tipY, m2x, m2y, w * 1.15);
      pushSeg(m2x, m2y, p2x, p2y, w);
    }
  };
  drawLotus(8, rC0, rL8, 0.42, t * 0.04);
  drawLotus(16, rL8, rL16, 0.38, -t * 0.03);

  // 2d. De Bhupura (4-poorts heilige aarde-omwalling met 3 concentrische muren)
  if (includeBhupura) {
    const drawGateSquare = (s, gW, gOut, w) => {
      // 4 zijden met een uitstekende T-poort in het midden van elke zijde
      const dirs = [
        [0, 1, 1, 0],   // boven
        [1, 0, 0, -1],  // rechts
        [0, -1, -1, 0], // onder
        [-1, 0, 0, 1],  // links
      ];
      const neck = gW * 0.52;
      for (const [nx, ny, tx, ty] of dirs) {
        const pt = (along, out) => [tx * along + nx * out, ty * along + ny * out];
        const pts = [
          pt(-s, s),
          pt(-neck, s),
          pt(-neck, s + gOut * 0.45),
          pt(-gW, s + gOut * 0.45),
          pt(-gW, s + gOut),
          pt(gW, s + gOut),
          pt(gW, s + gOut * 0.45),
          pt(neck, s + gOut * 0.45),
          pt(neck, s),
          pt(s, s),
        ];
        for (let i = 0; i < pts.length - 1; i++) {
          pushSeg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w);
        }
      }
    };
    const sOuter = peripheryMode ? 0.90 : 0.85;
    drawGateSquare(sOuter, 0.14, 0.095, 0.50);
    drawGateSquare(sOuter - 0.042, 0.125, 0.082, 0.36);
    drawGateSquare(sOuter - 0.082, 0.11, 0.070, 0.28);
  }

  commit();
}

// =========================================================================
// 3. PERZISCHE SHAMSA & GIRIH QUASI-KRISTALKOEPEL (Isfahan, 15e eeuw)
//    10-voudige en 20-voudige quasi-kristallijne koepel-projectie (Lotfollah / Shah)
// =========================================================================
function bouwGirihKoepel(t, buf, opts = {}) {
  const { peripheryMode = false } = opts;
  const { pushSeg, pushCir, commit } = makePusher(buf, opts);

  const folds = 10;
  const domeSpin = t * 0.032;
  const breath = 1 + 0.03 * Math.sin(t * 0.8);

  // Koepel-projectie (geeft de karakteristieke Perzische koepel-kromming naar de rand!)
  const domePt = (r, ang) => {
    const rk = (2 / Math.PI) * Math.atan(r * 1.48) * 1.08 * breath;
    return [Math.cos(ang) * rk, Math.sin(ang) * rk];
  };

  // Concentrische Girih-sterlagen (op gulden-snede verhoudingen phi^k)
  const rings = [0.16, 0.28, 0.45, 0.72, 1.15, 1.85];
  rings.forEach((rVal, ri) => {
    if (peripheryMode && ri < 2) return;
    const n = ri >= 2 ? 20 : 10;
    const phase = domeSpin * (ri % 2 === 0 ? 1 : -0.65) + (ri * Math.PI) / n;
    const rNext = rings[ri + 1] || rVal * 1.45;
    const rMid = (rVal + rNext) * 0.5;
    const shimmer = 0.5 + 0.5 * Math.sin(t * 1.2 - ri * 0.8);
    const w = (0.34 + 0.22 * shimmer) * (1 - ri * 0.07) * (peripheryMode ? 0.82 : 1.0);

    // Ster-polygonen en strik-patronen (Girih decagon + bowtie + kite)
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU + phase;
      const a1 = ((i + 1) / n) * TAU + phase;
      const a2 = ((i + 2) / n) * TAU + phase;
      const aHalf = ((i + 0.5) / n) * TAU + phase;
      const aStep3 = ((i + 3) / n) * TAU + phase;

      const pIn = domePt(rVal, a0);
      const pInNext = domePt(rVal, a1);
      const pMid = domePt(rMid, aHalf);
      const pOut = domePt(rNext, a0);
      const pOutNext = domePt(rNext, a1);
      const pStar = domePt(rVal * PHI * 0.78, a2);

      // Ruit- en ster-ribben van de Girih-tegel
      pushSeg(pIn[0], pIn[1], pMid[0], pMid[1], w * 1.15);
      pushSeg(pMid[0], pMid[1], pInNext[0], pInNext[1], w * 1.15);
      pushSeg(pMid[0], pMid[1], pOut[0], pOut[1], w);
      pushSeg(pMid[0], pMid[1], pOutNext[0], pOutNext[1], w);
      pushSeg(pIn[0], pIn[1], pStar[0], pStar[1], w * 0.65);

      // Verweven secundaire quasi-kristal koorden (5-voudige Penrose-hoeken 72° / 36°)
      if (ri >= 1 && ri <= 4) {
        const pCross = domePt(rMid * 1.06, aStep3);
        pushSeg(pIn[0], pIn[1], pCross[0], pCross[1], w * 0.42);
      }
    }

    // Fijne koepel-ring rond elke Shamsa-etage
    const [rx, ry] = domePt(rVal, 0);
    pushCir(0, 0, Math.hypot(rx, ry), 0.22 * (1 - ri * 0.08));
  });

  // Centrale 10-puntige Gouden Shamsa (zonnerozet in de top van de koepel)
  if (!peripheryMode) {
    for (let i = 0; i < folds; i++) {
      const a0 = (i / folds) * TAU + domeSpin * 1.5;
      const a3 = ((i + 3) / folds) * TAU + domeSpin * 1.5;
      const p0 = domePt(0.16, a0);
      const p3 = domePt(0.16, a3);
      pushSeg(p0[0], p0[1], p3[0], p3[1], 0.62);
    }
  }

  commit();
}

// =========================================================================
// 4. INDRA'S NET (Avatamsaka Sutra, 3e eeuw: Het Oer-Hologram)
//    Hyperbolisch spiegelnet van geslepen juwelen die elkaar in resonantie weerspiegelen
// =========================================================================
function bouwIndrasNet(t, buf, opts = {}) {
  const { peripheryMode = false } = opts;
  const { pushSeg, pushCir, commit } = makePusher(buf, opts);

  // Bouw een hyperbolische ringstructuur van knooppunten (juwelen) op de Poincaré-schijf
  const rings = [
    { r: 0.00, n: 1,  speed: 0.0 },
    { r: 0.26, n: 7,  speed: 0.07 },
    { r: 0.52, n: 14, speed: -0.05 },
    { r: 0.76, n: 21, speed: 0.035 },
    { r: 0.94, n: 28, speed: -0.022 },
  ];

  const layers = rings.map((ring, li) => {
    const pts = [];
    for (let i = 0; i < ring.n; i++) {
      const ang = (i / ring.n) * TAU + t * ring.speed + li * 0.22;
      // Subtiele hyperbolische ademhaling per juweel
      const r = ring.r * (1 + 0.025 * Math.sin(t * 1.1 - li * 0.9 + i * 0.4));
      pts.push([Math.cos(ang) * r, Math.sin(ang) * r, ang, r]);
    }
    return pts;
  });

  // Teken hyperbolische draden tussen elk juweel en zijn buren (zelfde ring + aangrenzende ringen)
  const waveRadius = (t * 0.42) % 1.35;
  const drawJewel = (x, y, rNode, pulse) => {
    // Geslepen juweel: buitenste spiegelcirkel + binnenste ster-reflectie
    pushCir(x, y, rNode, 0.42 + 0.52 * pulse);
    pushCir(x, y, rNode * 0.45, 0.35 + 0.45 * pulse);
    const s = rNode * (1.25 + 0.55 * pulse);
    pushSeg(x - s, y, x + s, y, 0.24 + 0.38 * pulse);
    pushSeg(x, y - s, x, y + s, 0.24 + 0.38 * pulse);
  };

  for (let li = peripheryMode ? 2 : 0; li < layers.length; li++) {
    const layer = layers[li];
    const rFactor = 1 - li * 0.16;
    for (let i = 0; i < layer.length; i++) {
      const [x, y, , r] = layer[i];
      // Weerspiegelingsgolf die van het centrale juweel naar alle andere juwelen straalt
      const distWave = Math.abs(r - waveRadius);
      const pulse = Math.exp(-distWave * distWave * 28.0);
      const jewelR = (li === 0 ? 0.036 : 0.026 * rFactor) * (1 + 0.18 * pulse);
      drawJewel(x, y, jewelR, pulse);

      // Verbindingen langs de eigen ring
      if (layer.length > 1) {
        const [nx, ny] = layer[(i + 1) % layer.length];
        pushSeg(x, y, nx, ny, 0.22 + 0.26 * pulse);
      }

      // Verbindingen naar de volgende ring (elke knoop straalt naar 2-3 juwelen)
      if (li + 1 < layers.length) {
        const next = layers[li + 1];
        const ratio = next.length / layer.length;
        const baseJ = Math.round(i * ratio);
        for (const off of [-1, 0, 1]) {
          const j = ((baseJ + off) % next.length + next.length) % next.length;
          const [tx, ty] = next[j];
          const w = (off === 0 ? 0.30 : 0.16) * (0.65 + 0.75 * pulse);
          pushSeg(x, y, tx, ty, w);
        }
      }
    }
  }

  // Horizonring van het oneindige net
  pushCir(0, 0, 0.97, 0.28);
  commit();
}
const LEGENDARISCH_LIJST = [
  { id: 'itjing', naam: 'I Ching · 64 Hexagrams (Q6)', kort: '6D binary hypercube & Shao Yong circle', build: bouwITjingQ6 },
  { id: 'sriyantra', naam: 'Sri Yantra · Meru Chakra', kort: '9 triangles (43-fold) + lotuses + Bhupura', build: bouwSriYantra },
  { id: 'girih', naam: 'Isfahan · Girih Dome', kort: '10/20-fold Persian quasi-crystal dome', build: bouwGirihKoepel },
  { id: 'indrasnet', naam: "Indra's Net · Jewel Hologram", kort: 'Hyperbolic mirror net of infinite reflections', build: bouwIndrasNet },
];

return { bouwITjingQ6, bouwSriYantra, bouwGirihKoepel, bouwIndrasNet, LEGENDARISCH_LIJST };
})();

// === neural-renderer.js ===
const { maakNeuralRenderer } = (() => {
// WebGL2 3-kanaals HDR Nalicht + SIREN Neurale Interferentie + Licht-wordt-Verf Engine
// Draait op 60fps met dubbele Gauss-kernel (R = Yantra A, G = Yantra B, B = 4D Duoprisma / Synapsen)
// en een echt 3-laags SIREN neuraal netwerk (8 -> 8 -> 2) per pixel in GLSL.

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || 'Shader compile error');
  }
  return s;
}

function makeProg(gl, vs, fs) {
  const p = gl.createProgram();
  const s1 = compile(gl, gl.VERTEX_SHADER, vs);
  const s2 = compile(gl, gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, s1);
  gl.attachShader(p, s2);
  gl.linkProgram(p);
  gl.deleteShader(s1);
  gl.deleteShader(s2);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || 'Program link error');
  }
  return p;
}

const SEG_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aQuad;
layout(location = 1) in vec4 aSeg;
layout(location = 2) in float aW;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uScale;
uniform float uPad;
out vec2 vP;
out vec2 vA;
out vec2 vB;
out float vW;
out vec2 vWorld;
void main() {
  vec2 A = vec2(uCenter.x + aSeg.x * uScale, uCenter.y + aSeg.y * uScale);
  vec2 B = vec2(uCenter.x + aSeg.z * uScale, uCenter.y + aSeg.w * uScale);
  vec2 d = B - A;
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(1.0, 0.0);
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 pos = mix(A, B, aQuad.x) + dir * ((aQuad.x * 2.0 - 1.0) * uPad) + perp * (aQuad.y * uPad);
  vP = pos; vA = A; vB = B; vW = aW;
  vWorld = (pos - uCenter) / max(uScale, 1.0);
  vec2 ndc = (pos / uRes) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;

const SEG_FS = `#version 300 es
precision highp float;
in vec2 vP;
in vec2 vA;
in vec2 vB;
in float vW;
in vec2 vWorld;
uniform float uInv2S1;
uniform float uInv2S2;
uniform float uPad2;
uniform float uHdrScale;
uniform vec3 uChannel;
uniform float uRevealR;
uniform float uSharpMix;
out vec4 fragColor;
void main() {
  vec2 ab = vB - vA;
  float l2 = dot(ab, ab);
  float t = l2 > 1e-6 ? clamp(dot(vP - vA, ab) / l2, 0.0, 1.0) : 0.0;
  vec2 e = (vP - vA) - t * ab;
  float d2 = dot(e, e);
  if (d2 > uPad2) discard;
  float r = length(vWorld);
  float mask = 1.0 - smoothstep(uRevealR - 0.14, uRevealR + 0.02, r);
  if (mask <= 0.001) discard;
  float k = mix(0.94, 0.99, uSharpMix) * exp(-d2 * uInv2S1) + mix(0.06, 0.01, uSharpMix) * exp(-d2 * uInv2S2);
  float val = vW * k * uHdrScale * mask;
  fragColor = vec4(uChannel * val, 1.0);
}`;

const CIR_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aQuad;
layout(location = 1) in vec4 aCir;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uScale;
uniform float uPad;
out vec2 vP;
out vec2 vC;
out float vR;
out float vW;
out vec2 vWorld;
void main() {
  vec2 C = vec2(uCenter.x + aCir.x * uScale, uCenter.y + aCir.y * uScale);
  float R = aCir.z * uScale;
  vec2 pos = C + aQuad * (R + uPad);
  vP = pos; vC = C; vR = R; vW = aCir.w;
  vWorld = (pos - uCenter) / max(uScale, 1.0);
  vec2 ndc = (pos / uRes) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;

const CIR_FS = `#version 300 es
precision highp float;
in vec2 vP;
in vec2 vC;
in float vR;
in float vW;
in vec2 vWorld;
uniform float uInv2S1;
uniform float uInv2S2;
uniform float uPad2;
uniform float uHdrScale;
uniform vec3 uChannel;
uniform float uRevealR;
uniform float uSharpMix;
out vec4 fragColor;
void main() {
  float d = abs(length(vP - vC) - vR);
  float d2 = d * d;
  if (d2 > uPad2) discard;
  float r = length(vWorld);
  float mask = 1.0 - smoothstep(uRevealR - 0.14, uRevealR + 0.02, r);
  if (mask <= 0.001) discard;
  float k = mix(0.94, 0.99, uSharpMix) * exp(-d2 * uInv2S1) + mix(0.06, 0.01, uSharpMix) * exp(-d2 * uInv2S2);
  float val = vW * k * uHdrScale * mask;
  fragColor = vec4(uChannel * val, 1.0);
}`;

const COMP_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const COMP_FS = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
uniform sampler2D uAccum;
uniform sampler2D uPaint;
uniform highp usampler2D uMap;
uniform sampler2D uThangka;
uniform vec2 uRes;
uniform vec2 uPaintCover;
uniform vec2 uThangkaCover;
uniform float uExposure;
uniform float uInvHdr;
uniform float uTime;
uniform float uSymOrder;
uniform float uNeuralAmt;
uniform float uNeuralSeed;
uniform float uPaintReveal;
uniform float uPaintStrength;
uniform float uThangkaReveal;
uniform float uThangkaStrength;
uniform float uThangkaEdgeFire;
uniform float uThangkaPeriphery;
uniform vec2 uParallax;
uniform float uRestDisk;
uniform float uRestRadius;
uniform float uBinduGlow;
uniform float uMasterFade;
uniform vec3 uBaseCol;
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uColS;
uniform vec3 uColCross;
out vec4 fragColor;

float sigmoid(float x) { return 1.0 / (1.0 + exp(-clamp(x, -12.0, 12.0))); }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

// Live GPU 3x3 Sobel-gradient op het Tibetaanse Thangka voor bladgoud-lichtaders
float thangkaEdge(vec2 uv, vec2 px) {
  float tl = luma(texture(uThangka, uv + vec2(-px.x, -px.y)).rgb);
  float tc = luma(texture(uThangka, uv + vec2(  0.0, -px.y)).rgb);
  float tr = luma(texture(uThangka, uv + vec2( px.x, -px.y)).rgb);
  float ml = luma(texture(uThangka, uv + vec2(-px.x,   0.0)).rgb);
  float mr = luma(texture(uThangka, uv + vec2( px.x,   0.0)).rgb);
  float bl = luma(texture(uThangka, uv + vec2(-px.x,  px.y)).rgb);
  float bc = luma(texture(uThangka, uv + vec2(  0.0,  px.y)).rgb);
  float br = luma(texture(uThangka, uv + vec2( px.x,  px.y)).rgb);
  float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
  float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
  return clamp(length(vec2(gx, gy)) * 1.35, 0.0, 1.0);
}

// Echt 3-laags SIREN / Fourier-Feature Neuraal Netwerk (8 -> 8 -> 2)
// Behoudt exact de rotatiesymmetrie uSymOrder van de gecombineerde yantras.
vec2 evalSiren(vec4 x0, vec4 x1, float seed, float t) {
  float s = seed * 6.2831853;
  // Laag 1 (8 -> 8) met gebalanceerde SIREN gewichten en w0 = 3.1
  mat4 W1a = mat4(
     0.82, -0.45,  0.64,  0.28,
    -0.38,  0.79,  0.52, -0.41,
     0.61,  0.57, -0.74,  0.33,
     0.29, -0.63,  0.48,  0.71
  );
  mat4 W1b = mat4(
     0.54,  0.37, -0.62,  0.44,
    -0.49,  0.68,  0.31, -0.55,
     0.41, -0.52,  0.73,  0.26,
    -0.66,  0.24,  0.47,  0.58
  );
  mat4 W1c = mat4(
    -0.57,  0.64,  0.39, -0.48,
     0.72, -0.31,  0.56,  0.29,
     0.35,  0.59, -0.61,  0.47,
    -0.44, -0.53,  0.68,  0.36
  );
  mat4 W1d = mat4(
     0.63, -0.41,  0.49, -0.35,
     0.34,  0.67, -0.52,  0.42,
    -0.58,  0.46,  0.38,  0.61,
     0.47,  0.33, -0.64,  0.51
  );
  vec4 ph1 = vec4(0.3, 1.1, 2.2, 3.4) + s + vec4(0.18, -0.14, 0.22, -0.19) * t;
  vec4 ph2 = vec4(0.8, 1.9, 2.9, 4.1) - s * 0.7 + vec4(-0.15, 0.21, -0.17, 0.13) * t;
  vec4 h1a = sin(3.1 * (W1a * x0 + W1b * x1) + ph1);
  vec4 h1b = sin(3.1 * (W1c * x0 + W1d * x1) + ph2);

  // Laag 2 (8 -> 8) met w1 = 1.45
  mat4 W2a = mat4(
     0.62, -0.48,  0.37,  0.51,
     0.44,  0.59, -0.53, -0.32,
    -0.55,  0.36,  0.64,  0.29,
     0.31, -0.61,  0.42,  0.57
  );
  mat4 W2b = mat4(
    -0.41,  0.56,  0.49, -0.38,
     0.58, -0.34,  0.46,  0.52,
     0.47,  0.51, -0.59,  0.33,
    -0.52, -0.44,  0.39,  0.61
  );
  vec4 h2a = sin(1.45 * (W2a * h1a + W2b * h1b) + vec4(0.2, -0.4, 0.6, -0.2));
  vec4 h2b = sin(1.45 * (W2b * h1a - W2a * h1b) + vec4(-0.3, 0.5, -0.5, 0.4));

  // Uitvoerlaag (8 -> 2): m (harmonie-modulator) en phi (isolijn-faseveld)
  float m = dot(h2a, vec4(0.45, -0.35, 0.52, 0.28)) + dot(h2b, vec4(0.31, 0.44, -0.29, 0.37));
  float phi = dot(h2a, vec4(-0.38, 0.54, 0.27, -0.49)) + dot(h2b, vec4(0.51, -0.33, 0.46, 0.29));
  return vec2(m, phi);
}

void main() {
  vec3 acc = texture(uAccum, vUv).rgb * uInvHdr * uExposure;
  float EA = max(acc.r, 0.0);
  float EB = max(acc.g, 0.0);
  float ES = max(acc.b, 0.0);

  // Poolcoordinaten t.o.v. beeldmidden in beeldstralen
  vec2 p = (vUv - 0.5) * vec2(uRes.x / max(uRes.y, 1.0), 1.0) * 2.0;
  float r = length(p);
  float theta = atan(p.y, p.x);

  // Coincidentie-energie tussen Yantra A en Yantra B
  float crossE = sqrt(EA * EB);
  float sumE = EA + EB;
  float aLog = log(1.0 + EA * 1.6);
  float bLog = log(1.0 + EB * 1.6);
  float bal = (EA - EB) / (sumE + 0.06);

  vec4 x0 = vec4(aLog, bLog, sqrt(aLog * bLog), bal);
  vec4 x1 = vec4(cos(uSymOrder * theta), sin(uSymOrder * theta), log(0.16 + r), cos(uTime * 0.45));
  vec2 nn = evalSiren(x0, x1, uNeuralSeed, uTime);

  // Neuraal gemoduleerde energie (nooit ruis in lege ruimte!)
  float modGain = mix(1.0, 0.62 + 0.55 * sigmoid(nn.x), uNeuralAmt);
  float crossFire = crossE * (1.35 + 1.95 * sigmoid(nn.x + 0.35)) * (0.4 + 0.6 * uNeuralAmt);

  // Haarscherpe fwidth-geantialiasde SIREN isolijnen, strikt gemaskeerd door geometrische nabijheid
  float isoField = 8.5 * r + 0.48 * nn.y;
  float isoWave = abs(sin(isoField));
  float fw = max(fwidth(isoField), 0.002);
  float isoLine = (1.0 - smoothstep(0.0, fw * 1.55, isoWave));
  float isoMask = smoothstep(0.04, 0.34, crossE * 1.6 + ES * 0.85 + sumE * 0.16) * uNeuralAmt;
  float isoEnergy = isoLine * isoMask * 0.95;

  // Nalicht-fysica per kanaal (1 - exp(-C * S)) + diep nachtblauw-zwart fundament
  vec3 cA = 1.0 - exp(-uColA * (EA * modGain));
  vec3 cB = 1.0 - exp(-uColB * (EB * modGain));
  vec3 cS = 1.0 - exp(-uColS * (ES * 1.15));
  vec3 cX = 1.0 - exp(-uColCross * (crossFire + isoEnergy));

  // Subtiele Bindu-kern lichtpuls in het exacte centrum (tijdens ontluiken)
  float bindu = exp(-r * r * 180.0) * uBinduGlow * 1.15 + exp(-r * r * 24.0) * uBinduGlow * 0.22;
  vec3 cBindu = uColCross * bindu;

  vec3 lin = uBaseCol + (1.0 - uBaseCol) * (1.0 - (1.0 - cA) * (1.0 - cB) * (1.0 - cS) * (1.0 - cX)) + cBindu;

  // Optioneel: Licht-wordt-Verf met Piet's eigen schilderij en 16-bit groeikaart.r16!
  if (uPaintReveal > 0.001 && uPaintStrength > 0.001) {
    vec2 pq = (vec2(vUv.x, 1.0 - vUv.y) - 0.5 + uParallax * vec2(1.0, -1.0)) * uPaintCover + 0.5;
    pq = clamp(pq, vec2(0.001), vec2(0.999));
    float arrival = float(texture(uMap, pq).r) / 65535.0;
    float grain = fract(sin(dot(floor(pq * vec2(textureSize(uMap, 0))), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    // Het live Nalicht-veld versnelt en stuurt het opbloeien van de verfstreken!
    float lightBias = clamp((sumE + crossFire + ES) * 0.16, 0.0, 0.24);
    float edge = arrival - lightBias + grain * 0.003;
    float reveal = smoothstep(edge - 0.018, edge + 0.018, uPaintReveal);
    if (uPaintReveal >= 0.995) reveal = 1.0;
    float wet = 4.0 * reveal * (1.0 - reveal);
    vec3 paintCol = texture(uPaint, pq).rgb;
    // Convert sRGB paint to linear for physically clean blending
    vec3 paintLin = pow(max(paintCol, 0.0), vec3(2.2)) * (1.0 - 0.22 * wet);
    // Warm licht-gouden randje precies op de groeiende verfrand
    vec3 rimGlow = uColCross * wet * 0.42;
    // Meng het schilderij met de levende yantra-onderlaag (licht blijft subtiel ademen door het doek!)
    float pPeriph = mix(1.0, smoothstep(0.24, 0.96, r), uThangkaPeriphery);
    float pMix = reveal * uPaintStrength * pPeriph;
    lin = mix(lin, paintLin * 0.88 + lin * 0.38, pMix) + rimGlow * uPaintStrength * pPeriph;
  }

  // Intricate Tibetaans-Boeddhistische Thangka-fusie:
  // 1) Sobel bladgoud-lichtaders ontvlammen waar de 4D/8D yantras en het SIREN-veld de tijger/helrealms/mandala raken
  // 2) Diepe minerale pigmenten groeien organisch langs de lichtaders en radiale golven naar buiten
  if (uThangkaReveal > 0.001 && uThangkaStrength > 0.001) {
    vec2 tq = (vec2(vUv.x, 1.0 - vUv.y) - 0.5 + uParallax * vec2(1.0, -1.0)) * uThangkaCover + 0.5;
    tq = clamp(tq, vec2(0.001), vec2(0.999));
    vec3 tSrgb = texture(uThangka, tq).rgb;
    vec3 tLin = pow(max(tSrgb, 0.0), vec3(2.2));
    float edge = thangkaEdge(tq, vec2(1.0 / 1600.0, 1.0 / 900.0));
    float yEnergy = clamp(sumE * 0.65 + crossFire * 1.1 + ES * 0.75 + isoEnergy * 0.9, 0.0, 2.2);
    // Organische onthulling vanuit het midden + versneld waar de yantra-energie en bladgoud-randen hoog zijn
    float wave = r * 0.58 - edge * 0.22 - yEnergy * 0.16 - nn.y * 0.04;
    float pigmentReveal = smoothstep(wave - 0.24, wave + 0.22, uThangkaReveal * 1.38 - 0.16);
    float goldLineReveal = smoothstep(wave - 0.35, wave + 0.18, uThangkaReveal * 1.55);
    // In hiërarchische hologram-modus vervaagt de horizon zacht naar het midden zodat de Sefirot-kern stralend vrij blijft
    float periphMask = mix(1.0, smoothstep(0.24, 0.96, r), uThangkaPeriphery);
    // Nag-thang bladgoud & vermiljoen vuur op de Sobel-contouren van de tijger, vlammen en mandala
    vec3 fireTint = mix(vec3(0.96, 0.34, 0.06), vec3(1.0, 0.84, 0.42), clamp(yEnergy * 0.7 + 0.25 * sin(nn.y * 2.0), 0.0, 1.0));
    float edgeGlow = edge * goldLineReveal * (0.22 + 0.92 * yEnergy) * uThangkaEdgeFire * periphMask;
    // Samensmelting: het Thangka ademt als diep minerale laag, verweven met de levende yantras en gloeiende bladgoud-lijnen
    vec3 fusedThangka = tLin * (0.72 + 0.38 * clamp(yEnergy, 0.0, 1.0)) + fireTint * edgeGlow;
    float tMix = pigmentReveal * uThangkaStrength * periphMask;
    lin = mix(lin, fusedThangka * 0.78 + lin * 0.56, tMix) + fireTint * edgeGlow * (1.0 - tMix * 0.45) * 0.55;
  }

  // Zacht radiaal vignet voor museumdiepte
  float vig = 1.0 - smoothstep(0.68, 1.58, r) * 0.46;
  lin *= vig;

  // Fluwelen donkere rustschijf achter het logo (nooit harde rand, draagt het Vesica I-oog + IDENTITY)
  if (uRestDisk > 0.001) {
    // Elliptische rustzone die zowel het oog als het woordmerk eronder omvat
    vec2 dp = (vUv - vec2(0.5, 0.48)) * vec2(uRes.x, uRes.y);
    float rx = uRestRadius * 1.15;
    float ry = uRestRadius * 0.92;
    float dr = length(vec2(dp.x / max(rx, 1.0), dp.y / max(ry, 1.0)));
    float rest = (1.0 - smoothstep(0.42, 1.0, dr)) * uRestDisk;
    lin = mix(lin, uBaseCol * 0.85, rest);
  }

  // Zachte highlight roll-off (voorkomt uitgebeten goud)
  lin = lin / (1.0 + lin * 0.14);
  lin *= uMasterFade;

  // sRGB + subtiele IGN dithering tegen 8-bit kleurbanding
  vec3 srgb = mix(12.92 * lin, 1.055 * pow(max(lin, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, lin));
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  srgb += (ign - 0.5) / 255.0;
  fragColor = vec4(clamp(srgb, 0.0, 1.0), 1.0);
}`;
function maakNeuralRenderer(canvas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  const extFloat = gl.getExtension('EXT_color_buffer_float');
  const extHalf = gl.getExtension('EXT_color_buffer_half_float');
  const useFloat = Boolean(extFloat || extHalf);
  const fboInternal = useFloat ? gl.RGBA16F : gl.RGBA8;
  const fboType = useFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  const hdrScale = useFloat ? 1.0 : 0.06;

  const segProg = makeProg(gl, SEG_VS, SEG_FS);
  const cirProg = makeProg(gl, CIR_VS, CIR_FS);
  const compProg = makeProg(gl, COMP_VS, COMP_FS);

  const segQuadVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, segQuadVBO);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);

  const cirQuadVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, cirQuadVBO);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const segInstVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, segInstVBO);
  gl.bufferData(gl.ARRAY_BUFFER, MAX_SEGS * 5 * 4, gl.DYNAMIC_DRAW);

  const cirInstVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, cirInstVBO);
  gl.bufferData(gl.ARRAY_BUFFER, MAX_CIRS * 4 * 4, gl.DYNAMIC_DRAW);

  const segVAO = gl.createVertexArray();
  gl.bindVertexArray(segVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, segQuadVBO);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, segInstVBO);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 20, 0);
  gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);
  gl.vertexAttribDivisor(2, 1);

  const cirVAO = gl.createVertexArray();
  gl.bindVertexArray(cirVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, cirQuadVBO);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, cirInstVBO);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, 0);
  gl.vertexAttribDivisor(1, 1);

  const emptyVAO = gl.createVertexArray();

  // Standaard 1x1 dummy textures zodat paint/map altijd geldig gebonden zijn
  const paintTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, paintTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

  const mapTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, mapTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16UI, 1, 1, 0, gl.RED_INTEGER, gl.UNSIGNED_SHORT, new Uint16Array([65535]));

  const thangkaTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, thangkaTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

  let paintAspect = 16 / 9;
  let paintReady = false;
  let thangkaAspect = 16 / 9;
  let thangkaReady = false;
  let thangkaKey = '';

  function uploadPainting(img, mapData, mapW, mapH) {
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, paintTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, mapTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16UI, mapW, mapH, 0, gl.RED_INTEGER, gl.UNSIGNED_SHORT, mapData);
    paintAspect = (img.naturalWidth || 1280) / (img.naturalHeight || 720);
    paintReady = true;
  }

  function uploadThangka(key, img) {
    if (thangkaKey === key && thangkaReady) return;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, thangkaTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    thangkaAspect = (img.naturalWidth || 1600) / (img.naturalHeight || 900);
    thangkaKey = key;
    thangkaReady = true;
  }

  let fbo = null, accumTex = null, fboW = 0, fboH = 0;
  function ensureFBO(w, h) {
    if (fbo && fboW === w && fboH === h) return;
    if (accumTex) gl.deleteTexture(accumTex);
    if (fbo) gl.deleteFramebuffer(fbo);
    fboW = w; fboH = h;
    accumTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, accumTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, fboInternal, w, h, 0, gl.RGBA, fboType, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, accumTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  const getU = (prog, names) => Object.fromEntries(names.map(n => [n, gl.getUniformLocation(prog, n)]));
  const uSeg = getU(segProg, ['uRes', 'uCenter', 'uScale', 'uPad', 'uInv2S1', 'uInv2S2', 'uPad2', 'uHdrScale', 'uChannel', 'uRevealR', 'uSharpMix']);
  const uCir = getU(cirProg, ['uRes', 'uCenter', 'uScale', 'uPad', 'uInv2S1', 'uInv2S2', 'uPad2', 'uHdrScale', 'uChannel', 'uRevealR', 'uSharpMix']);
  const uComp = getU(compProg, [
    'uAccum', 'uPaint', 'uMap', 'uThangka', 'uRes', 'uPaintCover', 'uThangkaCover', 'uExposure', 'uInvHdr', 'uTime',
    'uSymOrder', 'uNeuralAmt', 'uNeuralSeed', 'uPaintReveal', 'uPaintStrength',
    'uThangkaReveal', 'uThangkaStrength', 'uThangkaEdgeFire', 'uThangkaPeriphery', 'uParallax',
    'uRestDisk', 'uRestRadius', 'uBinduGlow', 'uMasterFade',
    'uBaseCol', 'uColA', 'uColB', 'uColS', 'uColCross',
  ]);

  let dpr = 1, w = 1, h = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = Math.max(1, Math.floor(window.innerWidth * dpr));
    h = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ensureFBO(w, h);
  }

  function beginAccum() {
    resize();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
  }

  function drawLayer(buf, channel, { scaleMul = 0.48, revealR = 2.5, sharpMix = 0.0, centerXShift = 0, centerYShift = 0 } = {}) {
    if (!buf || (buf.segCount === 0 && buf.cirCount === 0)) return;
    const cx = w * (0.5 + centerXShift);
    const cy = h * (0.5 + centerYShift);
    const scale = Math.min(w, h) * scaleMul;
    const s1 = (0.68 - 0.14 * sharpMix) * dpr;
    const s2 = (2.35 - 0.75 * sharpMix) * dpr;
    const pad = (8.2 - 2.6 * sharpMix) * dpr;
    const inv2S1 = 1 / (2 * s1 * s1);
    const inv2S2 = 1 / (2 * s2 * s2);

    if (buf.segCount > 0) {
      gl.useProgram(segProg);
      gl.bindVertexArray(segVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, segInstVBO);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.segBuf.subarray(0, buf.segCount * 5));
      gl.uniform2f(uSeg.uRes, w, h);
      gl.uniform2f(uSeg.uCenter, cx, cy);
      gl.uniform1f(uSeg.uScale, scale);
      gl.uniform1f(uSeg.uPad, pad);
      gl.uniform1f(uSeg.uInv2S1, inv2S1);
      gl.uniform1f(uSeg.uInv2S2, inv2S2);
      gl.uniform1f(uSeg.uPad2, pad * pad);
      gl.uniform1f(uSeg.uHdrScale, hdrScale);
      gl.uniform3f(uSeg.uChannel, channel[0], channel[1], channel[2]);
      gl.uniform1f(uSeg.uRevealR, revealR);
      gl.uniform1f(uSeg.uSharpMix, sharpMix);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, buf.segCount);
    }

    if (buf.cirCount > 0) {
      gl.useProgram(cirProg);
      gl.bindVertexArray(cirVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, cirInstVBO);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.cirBuf.subarray(0, buf.cirCount * 4));
      gl.uniform2f(uCir.uRes, w, h);
      gl.uniform2f(uCir.uCenter, cx, cy);
      gl.uniform1f(uCir.uScale, scale);
      gl.uniform1f(uCir.uPad, pad);
      gl.uniform1f(uCir.uInv2S1, inv2S1);
      gl.uniform1f(uCir.uInv2S2, inv2S2);
      gl.uniform1f(uCir.uPad2, pad * pad);
      gl.uniform1f(uCir.uHdrScale, hdrScale);
      gl.uniform3f(uCir.uChannel, channel[0], channel[1], channel[2]);
      gl.uniform1f(uCir.uRevealR, revealR);
      gl.uniform1f(uCir.uSharpMix, sharpMix);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, buf.cirCount);
    }
  }

  function composite(opts) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.useProgram(compProg);
    gl.bindVertexArray(emptyVAO);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, accumTex);
    gl.uniform1i(uComp.uAccum, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, paintTex);
    gl.uniform1i(uComp.uPaint, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, mapTex);
    gl.uniform1i(uComp.uMap, 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, thangkaTex);
    gl.uniform1i(uComp.uThangka, 3);

    const ratio = w / Math.max(h, 1);
    gl.uniform2f(uComp.uRes, w, h);
    gl.uniform2f(uComp.uPaintCover, Math.min(1, ratio / paintAspect), Math.min(1, paintAspect / ratio));
    gl.uniform2f(uComp.uThangkaCover, Math.min(1, ratio / thangkaAspect), Math.min(1, thangkaAspect / ratio));
    gl.uniform1f(uComp.uExposure, opts.exposure ?? 1.0);
    gl.uniform1f(uComp.uInvHdr, 1.0 / hdrScale);
    gl.uniform1f(uComp.uTime, opts.time ?? 0);
    gl.uniform1f(uComp.uSymOrder, opts.symOrder ?? 7);
    gl.uniform1f(uComp.uNeuralAmt, opts.neuralAmt ?? 0.85);
    gl.uniform1f(uComp.uNeuralSeed, opts.neuralSeed ?? 0.37);
    gl.uniform1f(uComp.uPaintReveal, paintReady ? (opts.paintReveal ?? 0) : 0);
    gl.uniform1f(uComp.uPaintStrength, paintReady ? (opts.paintStrength ?? 0) : 0);
    gl.uniform1f(uComp.uThangkaReveal, thangkaReady ? (opts.thangkaReveal ?? 0) : 0);
    gl.uniform1f(uComp.uThangkaStrength, thangkaReady ? (opts.thangkaStrength ?? 0) : 0);
    gl.uniform1f(uComp.uThangkaEdgeFire, thangkaReady ? (opts.thangkaEdgeFire ?? 0) : 0);
    gl.uniform1f(uComp.uThangkaPeriphery, opts.thangkaPeriphery ?? 0);
    const plx = opts.parallax || [0, 0];
    gl.uniform2f(uComp.uParallax, plx[0], plx[1]);
    gl.uniform1f(uComp.uRestDisk, opts.restDisk ?? 0);
    gl.uniform1f(uComp.uRestRadius, (opts.restRadiusCss ?? 200) * dpr);
    gl.uniform1f(uComp.uBinduGlow, opts.binduGlow ?? 0);
    gl.uniform1f(uComp.uMasterFade, opts.masterFade ?? 1);

    const bc = opts.baseCol || [0.00182, 0.00212, 0.00304];
    const ca = opts.colA || [0.60, 0.28, 0.08];
    const cb = opts.colB || [0.16, 0.44, 0.62];
    const cs = opts.colS || [0.55, 0.46, 0.28];
    const cx = opts.colCross || [0.95, 0.86, 0.62];
    gl.uniform3f(uComp.uBaseCol, bc[0], bc[1], bc[2]);
    gl.uniform3f(uComp.uColA, ca[0], ca[1], ca[2]);
    gl.uniform3f(uComp.uColB, cb[0], cb[1], cb[2]);
    gl.uniform3f(uComp.uColS, cs[0], cs[1], cs[2]);
    gl.uniform3f(uComp.uColCross, cx[0], cx[1], cx[2]);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function destroy() {
    if (accumTex) gl.deleteTexture(accumTex);
    if (fbo) gl.deleteFramebuffer(fbo);
    gl.deleteTexture(paintTex);
    gl.deleteTexture(mapTex);
    gl.deleteTexture(thangkaTex);
    gl.deleteBuffer(segQuadVBO);
    gl.deleteBuffer(cirQuadVBO);
    gl.deleteBuffer(segInstVBO);
    gl.deleteBuffer(cirInstVBO);
    gl.deleteVertexArray(segVAO);
    gl.deleteVertexArray(cirVAO);
    gl.deleteVertexArray(emptyVAO);
    gl.deleteProgram(segProg);
    gl.deleteProgram(cirProg);
    gl.deleteProgram(compProg);
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
  }

  return { gl, useFloat, resize, beginAccum, drawLayer, composite, uploadPainting, uploadThangka, destroy };
}

return { maakNeuralRenderer };
})();

// === wallpaper.js ===
(() => {
// Etz Chaim · Afwisselend Sefirot & Legendarisch Live Bureaublad (60fps WebGL2 + Lively Wallpaper)




const SEFIRA_IDS = ['bliksem', ...BLIKSEM_VOLGORDE];
const PERIF_IDS = ['afwisselend', 'itjing', 'sriyantra', 'girih', 'indrasnet', 'alle4', 'uit'];
const PERIF_ROTATIE = ['itjing', 'sriyantra', 'girih', 'indrasnet', 'alle4'];
const PERIF_NAMEN = {
  itjing: 'I Ching · Q6',
  sriyantra: 'Sri Yantra',
  girih: 'Isfahan Girih',
  indrasnet: "Indra's Net",
  alle4: 'All 4 Legendary',
  uit: 'Pure Sefirot',
};
const HORIZON_IDS = ['afwisselend', 'uit', 'naraka', 'vajra'];
const HORIZON_ROTATIE = ['uit', 'naraka', 'uit', 'vajra'];

const cfg = {
  sefira: 'bliksem',
  periferie: 'afwisselend',
  horizon: 'afwisselend',
  wisselSec: 16,
  helderheid: 0.85,
  snelheid: 0.65,
  parallax: 0.60,
  toonNaam: true,
};

const canvas = document.getElementById('glcanvas');
const whisper = document.getElementById('whisper');
const wHeb = document.getElementById('w-heb');
const wNaam = document.getElementById('w-naam');
const wSub = document.getElementById('w-sub');

const renderer = maakNeuralRenderer(canvas);
const bufA = maakBuffer();
const bufB = maakBuffer();
const bufDuo = maakBuffer();
const bufTree = maakBuffer();
const bufPerif = maakBuffer();

const thangkaCache = new Map();
let geladenThangkaKey = '';
async function laadThangka(bestand) {
  if (!renderer || !bestand) return;
  if (thangkaCache.has(bestand)) {
    if (geladenThangkaKey !== bestand) {
      renderer.uploadThangka(bestand, thangkaCache.get(bestand));
      geladenThangkaKey = bestand;
    }
    return;
  }
  try {
    const img = new Image();
    img.src = (window.__THANGKAS && window.__THANGKAS[bestand]) || bestand;
    await img.decode();
    thangkaCache.set(bestand, img);
    renderer.uploadThangka(bestand, img);
    geladenThangkaKey = bestand;
  } catch {}
}

// Preload beide Tibetaanse thangkas op de achtergrond voor naadloze wissels
laadThangka('tibet_naraka_tijger.webp');
setTimeout(() => {
  const img2 = new Image();
  img2.src = (window.__THANGKAS && window.__THANGKAS['tibet_mandala_vuur.webp']) || 'tibet_mandala_vuur.webp';
  img2.decode().then(() => thangkaCache.set('tibet_mandala_vuur.webp', img2)).catch(() => {});
}, 1500);

// Muis-parallax (werkt live op het bureaublad via Lively!)
let targetPx = 0, targetPy = 0, px = 0, py = 0;
window.addEventListener('pointermove', ev => {
  targetPx = Math.max(-1, Math.min(1, (ev.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2));
  targetPy = Math.max(-1, Math.min(1, (ev.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2));
}, { passive: true });

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
const lerp = (a, b, f) => a + (b - a) * f;
const lerpVec3 = (cur, dst, f) => {
  cur[0] = lerp(cur[0], dst[0], f);
  cur[1] = lerp(cur[1], dst[1], f);
  cur[2] = lerp(cur[2], dst[2], f);
};
const curPal = {
  baseCol: [0.0016, 0.0018, 0.0024],
  colA: [0.76, 0.78, 0.86],
  colB: [0.82, 0.66, 0.36],
  colS: [0.98, 0.88, 0.58],
  colCross: [1.0, 0.96, 0.84],
};

// Lively Wallpaper live property hook
window.livelyPropertyListener = function (name, val) {
  if (name === 'sefira') {
    cfg.sefira = SEFIRA_IDS[Number(val)] || 'bliksem';
  } else if (name === 'periferie') {
    cfg.periferie = PERIF_IDS[Number(val)] || 'afwisselend';
  } else if (name === 'horizon') {
    cfg.horizon = HORIZON_IDS[Number(val)] || 'afwisselend';
  } else if (name === 'wisselSec') {
    cfg.wisselSec = Math.max(6, Math.min(120, Number(val)));
  } else if (name === 'helderheid') {
    cfg.helderheid = Math.max(0.3, Math.min(1.4, Number(val) / 100));
  } else if (name === 'snelheid') {
    cfg.snelheid = Math.max(0.15, Math.min(2.0, Number(val) / 100));
  } else if (name === 'parallax') {
    cfg.parallax = Math.max(0, Math.min(1, Number(val) / 100));
  } else if (name === 'toonNaam') {
    cfg.toonNaam = Boolean(val);
    whisper.classList.toggle('uit', !cfg.toonNaam);
  }
};

const params = new URLSearchParams(location.search);
if (params.get('sefira')) cfg.sefira = params.get('sefira');
if (params.get('periferie')) cfg.periferie = params.get('periferie');
if (params.get('horizon')) cfg.horizon = params.get('horizon');

function bouwPerif(soort, simT, fadeMul) {
  bufPerif.segCount = 0;
  bufPerif.cirCount = 0;
  if (soort === 'uit' || fadeMul <= 0.01) return;
  if (soort === 'itjing') {
    bouwITjingQ6(simT * 0.85, bufPerif, { scale: 1.03, weight: 0.58 * fadeMul, ringOnly: true, includeCube: false });
  } else if (soort === 'sriyantra') {
    bouwSriYantra(simT * 0.82, bufPerif, { scale: 1.00, weight: 0.58 * fadeMul, peripheryMode: true, includeBhupura: true });
  } else if (soort === 'girih') {
    bouwGirihKoepel(simT * 0.78, bufPerif, { scale: 1.02, weight: 0.56 * fadeMul, peripheryMode: true });
  } else if (soort === 'indrasnet') {
    bouwIndrasNet(simT * 0.82, bufPerif, { scale: 1.02, weight: 0.60 * fadeMul, peripheryMode: true });
  } else if (soort === 'alle4') {
    bouwITjingQ6(simT * 0.82, bufPerif, { scale: 1.05, weight: 0.36 * fadeMul, ringOnly: true, includeCube: false, append: false });
    bouwSriYantra(simT * 0.78, bufPerif, { scale: 0.94, weight: 0.30 * fadeMul, peripheryMode: true, includeBhupura: true, append: true });
    bouwGirihKoepel(simT * 0.72, bufPerif, { scale: 1.00, weight: 0.28 * fadeMul, peripheryMode: true, append: true });
    bouwIndrasNet(simT * 0.76, bufPerif, { scale: 0.98, weight: 0.30 * fadeMul, peripheryMode: true, append: true });
  }
}

let simT = 0;
let wallT = 0;
let lastNow = 0;
let lastWhisperKey = '';
let thangkaBlend = 0;

function frame(now) {
  if (!lastNow) lastNow = now;
  const dt = Math.min(0.1, Math.max(0, (now - lastNow) * 0.001));
  lastNow = now;
  wallT += dt;
  simT += dt * cfg.snelheid;

  // 1. Actieve Sefira (afwisselend elke wisselSec seconden langs de hele Bliksemreis!)
  const stepSec = cfg.wisselSec;
  const bliksemMode = cfg.sefira === 'bliksem';
  const stepPos = wallT / stepSec;
  const stepIdx = Math.floor(stepPos);
  const stepFrac = stepPos - stepIdx;
  const bliksemIdx = stepIdx % BLIKSEM_VOLGORDE.length;
  const s = bliksemMode ? vindSefira(BLIKSEM_VOLGORDE[bliksemIdx]) : vindSefira(cfg.sefira);

  // Vloeiende in/uit-ademing rondom elke overgang (geen harde sprong!)
  const edgeFade = bliksemMode
    ? smooth(stepFrac / 0.10) * (1 - smooth((stepFrac - 0.90) / 0.10))
    : 1.0;

  // 2. Actieve Legendarische Periferie (wisselt elke 2 Sefirot zodat elk paar een unieke combinatie vormt!)
  const perifPos = wallT / (stepSec * 2.0);
  const perifIdx = Math.floor(perifPos);
  const perifFrac = perifPos - perifIdx;
  const actPerif = cfg.periferie === 'afwisselend'
    ? PERIF_ROTATIE[perifIdx % PERIF_ROTATIE.length]
    : cfg.periferie;
  const perifFade = cfg.periferie === 'afwisselend'
    ? smooth(perifFrac / 0.12) * (1 - smooth((perifFrac - 0.88) / 0.12))
    : 1.0;

  // 3. Actieve Horizon (wisselt rustig elke 3 Sefirot: Kosmos -> Naraka & Tijger -> Kosmos -> Vajra Mandala)
  const horPos = wallT / (stepSec * 3.0);
  const horIdx = Math.floor(horPos);
  const actHorizon = cfg.horizon === 'afwisselend'
    ? HORIZON_ROTATIE[horIdx % HORIZON_ROTATIE.length]
    : cfg.horizon;

  const targetThangka = actHorizon === 'naraka'
    ? 'tibet_naraka_tijger.webp'
    : (actHorizon === 'vajra' ? 'tibet_mandala_vuur.webp' : '');
  const wantThangka = Boolean(targetThangka);
  if (targetThangka && thangkaBlend < 0.05) {
    laadThangka(targetThangka);
  } else if (targetThangka && geladenThangkaKey !== targetThangka && thangkaCache.has(targetThangka) && thangkaBlend < 0.08) {
    laadThangka(targetThangka);
  }
  // Eerst zacht uitfaden als we van thangka willen wisselen, anders in- of uitfaden
  const needSwap = wantThangka && geladenThangkaKey && geladenThangkaKey !== targetThangka;
  const targetBlend = (wantThangka && !needSwap) ? 1.0 : 0.0;
  thangkaBlend += (targetBlend - thangkaBlend) * Math.min(1, dt * 0.9);
  if (needSwap && thangkaBlend < 0.04) laadThangka(targetThangka);

  const wKey = `${s.id}|${actPerif}`;
  if (wKey !== lastWhisperKey) {
    lastWhisperKey = wKey;
    wHeb.textContent = s.hebreeuws;
    wNaam.textContent = `${s.nummer} · ${s.naam} · ${s.betekenis}`;
    wSub.textContent = `${s.wereld} · ${PERIF_NAMEN[actPerif] || ''}`;
  }

  // Zachte kleur-interpolatie tussen Sefirot
  const fCol = Math.min(1, dt * 1.1);
  lerpVec3(curPal.baseCol, s.palet.baseCol, fCol);
  lerpVec3(curPal.colA, s.palet.colA, fCol);
  lerpVec3(curPal.colB, s.palet.colB, fCol);
  lerpVec3(curPal.colS, [0.98, 0.89, 0.62], fCol);
  lerpVec3(curPal.colCross, s.palet.colCross, fCol);

  // Vloeiende ademhaling + muis-parallax
  const bx = Math.sin(simT * 0.28) * 0.22;
  const by = Math.cos(simT * 0.21) * 0.18;
  px += ((targetPx + bx) - px) * 0.06;
  py += ((targetPy + by) - py) * 0.06;
  const pAmp = cfg.parallax;

  // Laag 0: Etz Chaim Sefirot Levensboom (kern blijft altijd zichtbaar, licht op rond de actieve Sefira!)
  const bliksemVoortgang = bliksemMode ? (bliksemIdx + 1) / BLIKSEM_VOLGORDE.length : 1.0;
  bouwSefiraBoom(s.id, simT * 0.78, bufTree, { bliksemVoortgang, scale: 0.90, weight: 1.02 });

  // Laag 1: Gekoppelde 24-Yantra's van de actieve Sefira + 4D Clifford Duoprisma
  const yMul = 0.25 + 0.75 * edgeFade;
  bouwYantra(s.yantraA, simT * 0.65, bufA, { rot: simT * 0.025, scale: 0.92, weight: 0.56 * yMul });
  bouwYantra(s.yantraB, simT * 0.60, bufB, { rot: -simT * 0.022, scale: 0.88, weight: 0.48 * yMul });
  bouwDuoprisma(bufA, bufB, bufDuo, { tau: 0.38 + simT * 0.11, nA: 14, nB: 10, weight: 0.06 * yMul });

  // Laag 2: Legendarische Periferie
  bouwPerif(actPerif, simT * 0.72, perifFade);

  if (renderer) {
    renderer.beginAccum();
    if (bufPerif.segCount > 0 || bufPerif.cirCount > 0) {
      renderer.drawLayer(bufPerif, [0, 1, 0], {
        scaleMul: 0.47,
        revealR: 2.5,
        sharpMix: 0.10,
        centerXShift: px * 0.024 * pAmp,
        centerYShift: -py * 0.020 * pAmp,
      });
    } else {
      renderer.drawLayer(bufB, [0, 1, 0], {
        scaleMul: 0.44,
        revealR: 2.5,
        sharpMix: s.sharpMix,
        centerXShift: px * 0.016 * pAmp,
        centerYShift: -py * 0.014 * pAmp,
      });
    }
    renderer.drawLayer(bufA, [1, 0, 0], {
      scaleMul: 0.43,
      revealR: 2.5,
      sharpMix: s.sharpMix,
      centerXShift: px * 0.011 * pAmp,
      centerYShift: -py * 0.009 * pAmp,
    });
    renderer.drawLayer(bufDuo, [0.65, 0.35, 0], {
      scaleMul: 0.42,
      revealR: 2.5,
      sharpMix: s.sharpMix + 0.12,
      centerXShift: px * 0.011 * pAmp,
      centerYShift: -py * 0.009 * pAmp,
    });
    renderer.drawLayer(bufTree, [0, 0, 1], {
      scaleMul: 0.40,
      revealR: 2.5,
      sharpMix: 0.28,
      centerXShift: -px * 0.014 * pAmp,
      centerYShift: py * 0.012 * pAmp,
    });

    renderer.composite({
      exposure: (0.88 - 0.10 * thangkaBlend) * cfg.helderheid,
      time: simT,
      symOrder: s.symOrder,
      neuralAmt: s.neuralAmt,
      neuralSeed: s.neuralSeed,
      paintReveal: 0,
      paintStrength: 0,
      thangkaReveal: thangkaBlend > 0.01 ? 1.0 : 0,
      thangkaStrength: thangkaBlend * 0.68,
      thangkaEdgeFire: thangkaBlend * 1.05,
      thangkaPeriphery: 1.0,
      parallax: [px * 0.020 * pAmp, py * 0.015 * pAmp],
      restDisk: 0,
      restRadiusCss: 180,
      binduGlow: 0.12,
      masterFade: 1.0,
      baseCol: curPal.baseCol,
      colA: curPal.colA,
      colB: curPal.colB,
      colS: curPal.colS,
      colCross: curPal.colCross,
    });
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

})();
})();
