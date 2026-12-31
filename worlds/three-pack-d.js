// worlds/three-pack-d.js
// Yantra Nalicht, Three.js Pack D: Polyhedral Swarm (after @luisbizarro).
// Silk ribbons woven from thousands of micro-shards, with a few chamfered studio solids
// riding each spine. Every frame first weaves a small table of ribbon rails, then hangs
// all solids on it, so ten very different sculptures share one cheap instance loop.

import { threeFrame } from './three-host.js';

const PI = Math.PI, TAU = 2 * PI, DEG = PI / 180;
const { abs, sin, cos, sqrt, min, max, floor, round } = Math;
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const ease = t => t * t * (3 - 2 * t);
const silence = [0, 0, 0, 0];
const neutralB = [0, 0, 0.45, 0];
const defaultRift = [0.5, 0.5, 9, 0];
const defaultRiftMeta = [1, 0, 0, 0];
const tame = x => (x > 0.7 ? 1 - 0.3 * Math.exp((0.7 - x) / 0.3) : max(0, x || 0));

const V = (index, id, name, subtitle, params, colors) => ({
  index, id, name, subtitle, params,
  colors: { void: colors[0], primary: colors[1], secondary: colors[2], accent: colors[3] },
});

// p0 formation (0 curl braid, 1 monsoon funnel, 2 braided torus reef, 3 Mobius figure-eight,
//               4 centrifugal burst, 5 cathedral column, 6 twin galaxy arms, 7 terraced waterfall,
//               8 double helix with rungs, 9 ringed planet and core)
// p1 strand count   p2 swirl curl   p3 hero scale   p4 micro dust ratio
// p5 shape mix (0 balanced, 1 cubic heavy, 2 crystal prism heavy, 3 sphere pearl heavy)
// p6 finish (0 matte ceramic, 1 satin lacquer, 2 brushed metal, 3 iridescent crystal)
// p7 drift spread
const swarmEditions = [
  V(0, 'cerulean-braid', 'Cerulean Braid', 'Cobalt, teal and porcelain ribbons plaited along one long S-curve of studio air',
    [0, 3, 0.78, 1.00, 0.66, 0, 0, 0.72],
    [[0.72, 0.77, 0.80], [0.03, 0.17, 0.56], [0.03, 0.42, 0.42], [0.74, 0.77, 0.78]]),
  V(1, 'obsidian-monsoon', 'Obsidian Monsoon', 'Volcanic glass and charcoal basalt pulled down a funnel lit by one molten gold stream',
    [1, 4, 0.92, 1.04, 0.64, 1, 1, 0.58],
    [[0.004, 0.005, 0.008], [0.030, 0.035, 0.050], [0.105, 0.110, 0.130], [0.86, 0.50, 0.12]]),
  V(2, 'terracotta-vortex', 'Terracotta Vortex', 'Fired clay, ochre and verdigris wound into two galaxies that share a tide',
    [6, 4, 0.90, 0.95, 0.68, 0, 0, 0.72],
    [[0.76, 0.70, 0.62], [0.58, 0.17, 0.07], [0.16, 0.34, 0.35], [0.80, 0.56, 0.27]]),
  V(3, 'prism-cyclone', 'Prism Cyclone', 'Dichroic crystals racing the single endless edge of a Mobius figure-eight',
    [3, 3, 0.80, 1.02, 0.64, 2, 3, 0.62],
    [[0.005, 0.004, 0.014], [0.07, 0.46, 0.66], [0.42, 0.08, 0.58], [0.85, 0.80, 0.55]]),
  V(4, 'porcelain-cascade', 'Porcelain Cascade', 'Chalk-white ceramic and ink-black shards spilling over four quiet terraces',
    [7, 5, 0.62, 1.08, 0.70, 1, 0, 0.74],
    [[0.74, 0.75, 0.76], [0.035, 0.040, 0.055], [0.26, 0.35, 0.46], [0.76, 0.75, 0.72]]),
  V(5, 'emerald-helix', 'Emerald Helix', 'Jade and deep-sea strands paired rung by rung into a living double helix',
    [8, 2, 0.95, 0.98, 0.62, 3, 1, 0.62],
    [[0.003, 0.012, 0.012], [0.03, 0.40, 0.28], [0.04, 0.17, 0.30], [0.52, 0.86, 0.70]]),
  V(6, 'crimson-nebula', 'Crimson Nebula', 'Ruby, amber and charcoal filaments flung outward from a dark central spark',
    [4, 7, 0.95, 1.00, 0.70, 2, 1, 0.78],
    [[0.010, 0.003, 0.005], [0.62, 0.035, 0.075], [0.80, 0.34, 0.04], [0.92, 0.74, 0.50]]),
  V(7, 'brushed-brass', 'Brushed Brass', 'Machined bronze ribs crossing up a cathedral column and fanning into its vault',
    [5, 6, 0.66, 1.02, 0.60, 1, 2, 0.62],
    [[0.008, 0.007, 0.006], [0.50, 0.30, 0.11], [0.17, 0.20, 0.25], [0.90, 0.70, 0.36]]),
  V(8, 'arctic-drift', 'Arctic Drift', 'Glacial shards and silver pearls circling a pale core in wide tilted rings',
    [9, 5, 0.58, 0.96, 0.70, 2, 1, 0.70],
    [[0.70, 0.75, 0.79], [0.15, 0.38, 0.58], [0.46, 0.57, 0.64], [0.04, 0.09, 0.17]]),
  V(9, 'solar-corona', 'Solar Corona', 'Gilded pearls and ember shards braided around a slow torus reef',
    [2, 4, 0.84, 1.02, 0.64, 3, 2, 0.66],
    [[0.007, 0.004, 0.003], [0.80, 0.40, 0.06], [0.42, 0.07, 0.08], [0.95, 0.80, 0.48]]),
];

// Casting per edition: share of near-black anchors, share of accents, the strand that is
// woven almost entirely in accent (-1 for none), metal of primary, secondary and accent,
// and the depth of the studio haze.
const CAST = [
  [0.07, 0.08, 2, 0, 0, 0, 0.50],
  [0.26, 0.12, 3, 0, 0, 1, 0.50],
  [0.10, 0.16, -1, 0, 0, 0, 0.50],
  [0.10, 0.14, -1, 0, 0, 0, 0.55],
  [0.10, 0.30, 2, 0, 0, 0, 0.50],
  [0.12, 0.14, -1, 0, 0, 0, 0.60],
  [0.22, 0.10, -1, 0, 0, 0, 0.50],
  [0.14, 0.12, -1, 1, 1, 1, 0.55],
  [0.06, 0.16, -1, 0, 0.45, 0, 0.50],
  [0.24, 0.12, -1, 1, 0, 1, 0.50],
];

// Relative stream speed per formation, compensating for very different strand lengths.
const PACE = [1, 1.25, 0.8, 0.62, 1.15, 0.9, 0.85, 1.1, 0.9, 0.8];
// Cube, crystal and pearl size per shape mix.
const KIND_SCALE = [[1, 1, 1], [1.16, 0.80, 0.78], [0.80, 1.20, 0.82], [0.78, 0.84, 1.16]];
const ROUGHNESS = [0.60, 0.26, 0.30, 0.17];

function blend(color, a, b, t) {
  if (!b || !t) return color.setRGB(a[0], a[1], a[2]);
  return color.setRGB(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t
  );
}

// Deterministic hash for particle distribution (zero Math.random drift across seeds).
function h1(n) {
  const s = sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - floor(s);
}

const CUBE_CORNERS = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [(i & 1) - 0.5, ((i >> 1) & 1) - 0.5, ((i >> 2) & 1) - 0.5]);
const CUBE_FACES = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]];
const TETRA_CORNERS = [[0.44, 0.44, 0.44], [-0.44, -0.44, 0.44], [-0.44, 0.44, -0.44], [0.44, -0.44, -0.44]];
const TETRA_FACES = [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]];

// Chamfers a convex solid whose corners each join three faces. Bevels reuse the flat face
// normals, so light rolls over every edge while the faces themselves stay perfectly flat.
function chamferSolid(T, corners, faces, inset) {
  const pos = [], nor = [], index = [], edges = new Map(), fans = corners.map(() => []);
  const tri = (a, b, c) => {
    const ax = pos[3 * a], ay = pos[3 * a + 1], az = pos[3 * a + 2];
    const ux = pos[3 * b] - ax, uy = pos[3 * b + 1] - ay, uz = pos[3 * b + 2] - az;
    const vx = pos[3 * c] - ax, vy = pos[3 * c + 1] - ay, vz = pos[3 * c + 2] - az;
    const outward = (uy * vz - uz * vy) * ax + (uz * vx - ux * vz) * ay + (ux * vy - uy * vx) * az;
    if (outward >= 0) index.push(a, b, c);
    else index.push(a, c, b);
  };
  for (const face of faces) {
    const first = pos.length / 3, mid = [0, 0, 0];
    for (const c of face) for (let k = 0; k < 3; ++k) mid[k] += corners[c][k] / face.length;
    // For these regular solids the face centre already points along the face normal.
    const len = sqrt(mid[0] * mid[0] + mid[1] * mid[1] + mid[2] * mid[2]);
    for (let j = 0; j < face.length; ++j) {
      const corner = corners[face[j]];
      for (let k = 0; k < 3; ++k) {
        pos.push(corner[k] + (mid[k] - corner[k]) * inset);
        nor.push(mid[k] / len);
      }
      fans[face[j]].push(first + j);
    }
    for (let j = 1; j < face.length - 1; ++j) tri(first, first + j, first + j + 1);
    for (let j = 0; j < face.length; ++j) {
      const n = (j + 1) % face.length, c = face[j], d = face[n];
      const lo = c < d ? first + j : first + n, hi = c < d ? first + n : first + j;
      const id = min(c, d) * 16 + max(c, d), other = edges.get(id);
      if (other) {
        tri(lo, hi, other[1]);
        tri(lo, other[1], other[0]);
      } else edges.set(id, [lo, hi]);
    }
  }
  for (const fan of fans) tri(fan[0], fan[1], fan[2]);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  geometry.setIndex(index);
  return geometry;
}

// The studio backdrop: a soft pool of light behind the sculpture. Shared with the haze in
// the solids, so distant shards dissolve into exactly the air that is behind them.
const STUDIO_GLSL = `
  vec3 studioAir(vec2 frag) {
    vec2 q = (frag - 0.5 * uSize) / max(uSize.y, 1.0) - vec2(0.06, 0.04);
    float pool = exp(-2.1 * dot(q, q));
    vec3 night = uVoid * (0.50 + 0.95 * pool)
      + (0.022 * uSec + 0.010 * uAcc) * pool * (1.0 + 0.35 * uPulse.x + 0.28 * uInstB.y + 0.20 * uInstA.y);
    vec3 dayAir = uVoid * (0.86 + 0.14 * pool);
    if (uRift.w > 0.001) {
      vec2 rq = (frag - uRift.xy * uSize) / max(uSize.y, 1.0);
      float rd = length(rq);
      float dr = rd - 0.48 * uRiftMeta.z;
      float ring = exp(-18.0 * dr * dr) * uRift.w * exp(-0.45 * uRift.z);
      float core = exp(-7.5 * rd * rd) * uRift.w * uRiftMeta.w;
      night += (0.055 * uSec + 0.075 * uAcc) * (ring + 0.65 * core);
      dayAir *= 1.0 - 0.075 * min(1.0, ring + 0.55 * core);
    }
    return mix(night, dayAir, uPaper);
  }
`;

function studioBackdrop(T, uniforms) {
  return new T.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `
      uniform vec3 uVoid, uSec, uAcc;
      uniform vec4 uPulse, uInstA, uInstB, uRift, uRiftMeta;
      uniform vec2 uSize;
      uniform float uPaper;
      ${STUDIO_GLSL}
      void main() {
        gl_FragColor = vec4(studioAir(gl_FragCoord.xy), 1.0);
        #include <colorspace_fragment>
        // Half a code value of grain keeps the wide gradient free of banding.
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
      }
    `,
  });
}

// aFx per solid: x crevice light, y highlight flare, z metal, w film offset.
function swarmMaterial(T, uniforms) {
  const material = new T.MeshStandardMaterial({ toneMapped: false, roughness: 0.4, metalness: 0 });
  material.onBeforeCompile = shader => {
    for (const name of ['uLook', 'uVoid', 'uAcc', 'uSec', 'uPaper', 'uPulse', 'uInstA', 'uInstB', 'uRift', 'uRiftMeta', 'uSize', 'uFilm']) {
      shader.uniforms[name] = uniforms[name];
    }
    shader.vertexShader = `
      attribute vec4 aFx;
      varying vec4 vFx;
      varying float vSwarmDepth;
    ` + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vFx = aFx;
      vSwarmDepth = -mvPosition.z;
    `);
    shader.fragmentShader = `
      uniform vec4 uLook, uPulse, uInstA, uInstB, uRift, uRiftMeta;
      uniform vec3 uVoid, uAcc, uSec;
      uniform vec2 uSize;
      uniform float uPaper, uFilm;
      varying vec4 vFx;
      varying float vSwarmDepth;
      ${STUDIO_GLSL}
      float softbox(vec2 q, vec2 halfSize, float soft) {
        vec2 e = 1.0 - smoothstep(halfSize - soft, halfSize + soft, abs(q));
        return e.x * e.y;
      }
    ` + shader.fragmentShader.replace('#include <metalnessmap_fragment>', `
      #include <metalnessmap_fragment>
      metalnessFactor = 0.92 * vFx.z;
      roughnessFactor = mix(roughnessFactor, 0.30, vFx.z);
    `).replace('#include <opaque_fragment>', `
      vec3 albedo = diffuseColor.rgb;
      float crevice = vFx.x;
      float facing = clamp(dot(geometryViewDir, normal), 0.0, 1.0);
      float graze = pow(1.0 - facing, 5.0);
      vec3 bounce = reflect(-geometryViewDir, normal);
      vec2 mirrorAt = bounce.xy / (1.3 + bounce.z);
      float soft = 0.05 + 0.42 * roughnessFactor;
      float keyBox = softbox(mirrorAt - vec2(0.40, 0.44), vec2(0.24, 0.17), soft);
      float strip = softbox(mirrorAt - vec2(-0.66, 0.08), vec2(0.06, 0.50), soft);
      float dome = smoothstep(-0.55, 0.95, bounce.y);
      float under = clamp(-normal.y, 0.0, 1.0);

      // A reflected room: warm key softbox, cool strip on the far side, faint overhead dome.
      vec3 room = vec3(1.0, 0.97, 0.92) * 2.2 * keyBox * (1.0 + 0.16 * uInstB.y)
        + mix(vec3(0.76, 0.89, 1.0), uAcc, 0.35) * (1.15 + 0.45 * uPulse.y + 0.55 * uInstA.z) * strip
        + mix(vec3(0.15, 0.17, 0.20), vec3(0.60), uPaper) * dome;
      float ceramic = uLook.x < 0.5 ? 0.030 : (uLook.x < 1.5 ? 0.075 : 0.10);
      vec3 f0 = mix(vec3(ceramic), albedo, vFx.z);
      vec3 sheen = f0 + max(vec3(0.60 * (1.0 - roughnessFactor)) - f0, vec3(0.0)) * graze;
      outgoingLight = (outgoingLight + sheen * room) * crevice;
      // Colour bounced up from the neighbouring ribbon into every underside.
      outgoingLight += albedo * uSec * (0.32 * under * crevice);

      if (uLook.x > 2.5) {
        // Dichroic coating: colour lives in the reflections and at the edges only.
        vec3 film = 0.5 + 0.5 * cos(6.2831853 * (vec3(0.0, 0.33, 0.67) + 0.95 * facing + uFilm + vFx.w));
        outgoingLight += film * mix(albedo, vec3(0.5), 0.25) * crevice
          * (0.10 + 0.75 * graze + 0.55 * keyBox + 0.30 * strip) * (1.0 + 0.50 * uPulse.z + 0.55 * uInstB.x);
      }

      // Treble glints and the hover wake light up what already faces a softbox.
      outgoingLight += mix(albedo, uAcc, 0.55) * vFx.y * (0.16 + 0.80 * max(keyBox, strip) + 0.50 * graze)
        * (1.0 - 0.75 * uPaper);

      // Hue-preserving shoulder: paper never exceeds 0.78 linear, night never exceeds 0.86.
      float topLight = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
      float knee = mix(0.56, 0.58, uPaper);
      float span = mix(0.30, 0.20, uPaper);
      if (topLight > knee) {
        outgoingLight *= (knee + span * (1.0 - exp((knee - topLight) / span))) / topLight;
      }
      outgoingLight = mix(outgoingLight, studioAir(gl_FragCoord.xy), uLook.y * smoothstep(8.7, 13.0, vSwarmDepth));
      #include <opaque_fragment>
    `);
  };
  return material;
}

const SEG = 160, STRIDE = 12, MAX_STRANDS = 8;
const HEROES = 16; // per kind, so 48 sculptural solids in every edition

function polyhedralSwarm(T, options) {
  const particleScale = clamp(options?.particleScale ?? 1, 0.35, 1.4);
  const shadowSize = options?.shadowMapSize ?? 1024;
  const scene = new T.Scene();
  const background = scene.background = new T.Color();
  const camera = new T.PerspectiveCamera(32, 1, 0.08, 60);
  const distance = 9.2;
  const reach = distance * Math.tan(32 * DEG / 2);

  const primary = new T.Color(), secondary = new T.Color(), accent = new T.Color();
  const uniforms = {
    uVoid: { value: background }, uSec: { value: secondary }, uAcc: { value: accent },
    uSize: { value: new T.Vector2(1, 1) }, uFilm: { value: 0 }, uPaper: { value: 0 },
    uPulse: { value: new T.Vector4() }, uLook: { value: new T.Vector4() },
    uInstA: { value: new T.Vector4() }, uInstB: { value: new T.Vector4(0, 0, 0.45, 0) },
    uRift: { value: new T.Vector4(0.5, 0.5, 9, 0) },
    uRiftMeta: { value: new T.Vector4(1, 0, 0, 0) },
  };
  const mat = swarmMaterial(T, uniforms);
  const backMat = studioBackdrop(T, uniforms);
  const backGeo = new T.PlaneGeometry(2, 2);
  const backdrop = new T.Mesh(backGeo, backMat);
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -10;
  scene.add(backdrop);

  // Studio rig: one directional key with real shadows, a rim from behind, a cool fill.
  const key = new T.DirectionalLight(0xfffaf4, 2.8);
  const rim = new T.DirectionalLight(0xffffff, 0.95);
  const fill = new T.DirectionalLight(0xdbe8ff, 0.40);
  const sky = new T.HemisphereLight(0xf6faff, 0x3b4858, 0.55);
  key.position.set(5.5, 7.2, 6.4);
  rim.position.set(-6.5, -1.5, -5.2);
  fill.position.set(-4.2, 3.8, 5.0);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.012;
  Object.assign(key.shadow.camera, { left: -4.9, right: 4.9, top: 4.9, bottom: -4.9, near: 2, far: 22 });
  key.shadow.camera.updateProjectionMatrix();
  scene.add(key, rim, fill, sky);

  // Two bodies per shape: chamfered solids (heroes first, then middle-sized grains) and a
  // much larger constellation of light, unchamfered micro-shards.
  const midCount = round(105 * particleScale), dustCount = round(1520 * particleScale);
  const dustBoost = particleScale < 0.7 ? 1.18 : 1;
  const geos = [
    chamferSolid(T, CUBE_CORNERS, CUBE_FACES, 0.13),
    chamferSolid(T, TETRA_CORNERS, TETRA_FACES, 0.12),
    new T.SphereGeometry(0.56, 28, 18),
    new T.BoxGeometry(1, 1, 1),
    new T.OctahedronGeometry(0.64, 0),
    new T.IcosahedronGeometry(0.56, 1),
  ];

  // Seeds per solid: [stream position, strand pick, radius, thread, size, spin, colour roll, phase].
  const bodies = geos.map((geo, b) => {
    const kind = b % 3, dust = b > 2, cap = dust ? dustCount : HEROES + midCount;
    const fx = new T.InstancedBufferAttribute(new Float32Array(4 * cap), 4);
    fx.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('aFx', fx);
    const mesh = new T.InstancedMesh(geo, mat, cap);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(3 * cap), 3);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = !dust || shadowSize >= 1024;
    scene.add(mesh);

    const seeds = new Float32Array(cap * 8);
    for (let i = 0, o = 0; i < cap; ++i, o += 8) {
      const n = i + b * 1973;
      const grade = h1(n * 7.19 + 19.7);
      seeds[o] = h1(n * 1.13 + 0.7);
      seeds[o + 1] = h1(n * 2.37 + 3.1);
      seeds[o + 2] = h1(n * 3.71 + 7.9);
      seeds[o + 3] = h1(n * 5.03 + 11.3);
      // Three clearly separated ranks. Squared grades keep the largest solids rare.
      seeds[o + 4] = dust ? (0.015 + 0.024 * grade * grade) * dustBoost
        : i < HEROES ? 0.150 + 0.125 * grade * grade : 0.050 + 0.055 * grade;
      seeds[o + 5] = (h1(n * 9.41 + 29.3) - 0.5) * (dust ? 3.2 : 1.3);
      seeds[o + 6] = h1(n * 17.23 + 1.9);
      seeds[o + 7] = h1(n * 23.11 + 4.3) * TAU;
    }
    return { mesh, kind, dust, cap, seeds, fx };
  });

  const felt = new Float32Array(4), pulse = new Float32Array(4);
  const instA = new Float32Array(4), instB = new Float32Array([0, 0, 0.45, 0]), instPhase = new Float32Array(4);
  const pointer = new Float32Array([0.5, 0.5, 0, 0]), pointerVel = new Float32Array([0, 0, 4, 0]);
  const rift = new Float32Array(defaultRift), riftMeta = new Float32Array(defaultRiftMeta);
  const p = new Float32Array(8);
  let tPhase = 0, tumble = 0, melTumble = 0, stir = 0, pace = 0, breath = 0, sway = 0, air = 0, wake = 0, primed = false;

  // Rail table, STRIDE floats per node: centre xyz, width axis xyz, thickness axis xyz,
  // half width, thickness ratio, local solid size.
  const rails = new Float32Array(MAX_STRANDS * (SEG + 1) * STRIDE);
  const node = new Float32Array(9);

  // Which strands loop back on themselves. All others fade out at their two loose ends.
  const isLoop = (form, s, strands) => form === 2 || form === 3 || (form === 9 && s < strands - 1);

  // Spine of one strand at u in [0, 1], plus the direction in which its ribbon is wide.
  // Loops only use whole multiples of w, so their seam is invisible.
  function spine(form, s, strands, u, t) {
    const w = TAU * u, sAng = TAU * s / strands;
    let x = 0, y = 0, z = 0, rx = 0, ry = 1, rz = 0, wide = 0.3, thick = 0.36, size = 1;

    if (form === 0) {
      // A flat plait: across at one rate, over and under at twice that rate, on an S-curve.
      x = (u - 0.5) * 9.4;
      const a = 1.55 * x - 0.50 * t + sAng, roll = 0.55 * x - 0.30 * t + 0.5 * sAng;
      y = 0.95 * sin(0.80 * x - 0.22 * t) + 0.52 * sin(a);
      z = 0.46 * sin(2 * a) + 0.40 * sin(0.60 * x + 0.20 * t);
      ry = cos(roll); rz = sin(roll);
      wide = 0.31 + 0.13 * sin(0.90 * x + sAng + 0.30 * t);
    } else if (form === 1) {
      // A monsoon funnel: a broad storm deck tightening into a throat.
      const open = 1 - u, cone = 0.15 + 2.35 * Math.pow(open, 1.9);
      const a = sAng + 9.0 * u + 3.5 * u * u - 0.55 * t, ca = cos(a), sa = sin(a);
      x = cone * ca + 0.42 * u * sin(2.4 * u - 0.40 * t);
      y = 2.0 - 4.7 * u + 0.17 * cone * sa;
      z = 0.80 * cone * sa;
      rx = 0.5 * ca; rz = 0.5 * sa;
      wide = 0.13 + 0.25 * open;
      size = 0.42 + 0.68 * open;
    } else if (form === 2) {
      // A braided torus, tilted so its open heart stays visible.
      const a = w + 0.12 * t, b = 4 * w - 0.50 * t + sAng;
      const ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), rr = 1.72 + 0.46 * cb;
      const py = 0.46 * sb + 0.16 * sin(3 * a), pz = rr * sa;
      x = 1.40 * rr * ca;
      y = 0.697 * py - 0.717 * pz;
      z = 0.717 * py + 0.697 * pz;
      rx = -sb * ca;
      ry = 0.697 * cb + 0.717 * sb * sa;
      rz = 0.717 * cb - 0.697 * sb * sa;
      wide = 0.23;
    } else if (form === 3) {
      // A Mobius figure-eight. One strand needs two laps, because every lap adds a half twist.
      const a = 2 * w + 0.16 * t, ca = cos(a), sa = sin(a), c2 = 2 * ca * ca - 1;
      const inv = 1 / sqrt(ca * ca + c2 * c2), twist = 1.5 * a, ct = cos(twist);
      const lane = 0.13 + 0.24 * s;
      rx = -c2 * inv * ct; ry = ca * inv * ct; rz = sin(twist);
      x = 3.05 * sa + rx * lane;
      y = 3.05 * sa * ca + ry * lane;
      z = 0.95 * ca + rz * lane;
      wide = 0.125; thick = 0.45; size = 0.88;
    } else if (form === 4) {
      // A centrifugal burst: arms spread evenly over a sphere, curling as they are flung out.
      const sy = 1 - 2 * (s + 0.5) / strands, sr = sqrt(max(0, 1 - sy * sy));
      const rr = 0.16 + 3.25 * u, az = 2.39996 * s + 1.7 * u + 0.10 * t, ca = cos(az), sa = sin(az);
      x = 1.15 * rr * sr * ca;
      y = 0.72 * rr * sy + 0.16 * u * sin(3.5 * u - 0.60 * t + sAng);
      z = 0.70 * rr * sr * sa;
      rx = -sa; ry = 0.6; rz = ca;
      wide = 0.06 + 0.40 * u;
      size = 0.45 + 0.68 * u;
    } else if (form === 5) {
      // A cathedral column: ribs wind both ways and open into a fan vault overhead.
      const dir = s & 1 ? -1 : 1, pair = TAU * (s >> 1) / max(1, strands >> 1);
      const up = 2 * u - 1, flare = up > 0 ? 1.75 * Math.pow(up, 3.2) : 0.80 * Math.pow(-up, 3);
      const rr = 0.68 + flare, a = pair + dir * 7.2 * u + 0.20 * t + (dir < 0 ? 0.52 : 0);
      const ca = cos(a), sa = sin(a);
      x = rr * ca; y = 2.7 * up; z = rr * sa;
      rx = -sa * dir; ry = 0; rz = ca * dir;
      wide = 0.14 + 0.10 * flare; thick = 0.42; size = 0.86;
    } else if (form === 6) {
      // Twin galaxies: two tilted discs rocking around their shared centre of gravity.
      const side = s & 1 ? 1 : -1, orbit = 0.45 * sin(0.21 * t);
      const rr = 0.12 + 1.72 * u, a = side * (5.0 * Math.pow(u, 0.7) - 0.45 * t) + PI * (s >> 1);
      const ca = cos(a), sa = sin(a);
      x = side * 1.78 * cos(orbit) + rr * ca;
      y = side * 0.42 + 0.62 * rr * sa;
      z = side * (1.78 * sin(orbit) + 0.70 * rr * sa);
      rx = ca; ry = 0.62 * sa - 0.28 * side; rz = 0.70 * side * sa + 0.25;
      wide = 0.09 + 0.22 * u; thick = 0.28;
      size = 0.48 + 0.55 * u;
    } else if (form === 7) {
      // A terraced waterfall: long level runs, then a short steep fall, four times over.
      const lane = s - 0.5 * (strands - 1), v = 4 * u + 0.10 * lane;
      const step = floor(v), drop = clamp((v - step - 0.55) / 0.45, 0, 1);
      x = 9.4 * (u - 0.5 + 0.0279 * sin(TAU * (v - 0.275))) + 0.24 * lane;
      y = 1.90 - 0.98 * (step + ease(drop)) + 0.17 * lane + 0.08 * sin(2.2 * x - 0.90 * t + lane);
      z = 0.56 * lane + 0.10 * sin(1.3 * x + 0.40 * t);
      rx = 0.45; ry = 0.45; rz = 0.77;
      wide = 0.23; thick = 0.30; size = 0.92;
    } else if (form === 8) {
      // A double helix on a rising diagonal, with the unequal grooves of real DNA.
      const l = (u - 0.5) * 9.6, a = 1.85 * l - 0.45 * t + 2.55 * s;
      const e = 0.86 * cos(a) + 0.18 * sin(0.50 * l + 0.20 * t);
      x = 0.96 * l - 0.28 * e;
      y = 0.28 * l + 0.96 * e;
      z = 0.86 * sin(a);
      rx = 0.96; ry = 0.28;
      wide = 0.18; thick = 0.45;
    } else {
      // A ringed planet: flat bands with one dark gap, around a wound spherical core.
      let px, py, pz, qx, qy, qz;
      if (s === strands - 1) {
        const polar = PI * u, ring = 0.72 * sin(polar), a = 10 * polar + 0.30 * t;
        px = ring * cos(a); py = 0.72 * cos(polar); pz = ring * sin(a);
        qx = 0; qy = 1; qz = 0;
        wide = 0.12; size = 0.62;
      } else {
        const rr = 1.30 + 0.38 * s + (s > 1 ? 0.22 : 0), a = w + (0.16 - 0.02 * s) * t;
        const ca = cos(a), sa = sin(a);
        px = rr * ca; py = 0.04 * sin(3 * a); pz = rr * sa;
        qx = ca; qy = 0; qz = sa;
        wide = 0.145; thick = 0.13; size = 0.80;
      }
      // Tilt towards the viewer, then roll in the picture plane.
      const ty = 0.913 * py - 0.408 * pz, tz = 0.408 * py + 0.913 * pz;
      const vy = 0.913 * qy - 0.408 * qz, vz = 0.408 * qy + 0.913 * qz;
      x = 0.955 * px - 0.296 * ty; y = 0.296 * px + 0.955 * ty; z = tz;
      rx = 0.955 * qx - 0.296 * vy; ry = 0.296 * qx + 0.955 * vy; rz = vz;
    }

    node[0] = x; node[1] = y; node[2] = z;
    node[3] = rx; node[4] = ry; node[5] = rz;
    node[6] = wide; node[7] = thick; node[8] = size;
  }

  function weaveRails(form, strands, t, curl, mids, bassEnv, chordEnv, melEnv, bPh, cPh, mPh) {
    const wave = curl * (0.045 + 0.075 * mids);
    const bassWave = curl * 0.14 * bassEnv;
    const chordWave = curl * 0.12 * chordEnv;
    const melWave = curl * 0.08 * melEnv;
    for (let s = 0; s < strands; ++s) {
      const base = s * (SEG + 1) * STRIDE, phase = 2.1 * s;
      for (let j = 0, o = base; j <= SEG; ++j, o += STRIDE) {
        const u = j / SEG, w = TAU * u;
        spine(form, s, strands, u, t);
        rails[o] = node[0] + 0.6 * wave * sin(3 * w + 1.3 * t + phase)
          + bassWave * sin(2 * w - bPh + phase) + chordWave * cos(w + cPh - 0.6 * phase);
        rails[o + 1] = node[1] + wave * sin(4 * w - 1.7 * t + phase)
          + chordWave * sin(2 * w + cPh + phase) + melWave * sin(3 * w - mPh + phase);
        rails[o + 2] = node[2] + wave * cos(3 * w + 1.1 * t - phase)
          + bassWave * cos(2 * w - bPh - phase) + melWave * cos(3 * w + mPh - phase);
        rails[o + 3] = node[3]; rails[o + 4] = node[4]; rails[o + 5] = node[5];
        rails[o + 9] = node[6]; rails[o + 10] = node[7]; rails[o + 11] = node[8];
      }
      // Square the width axis against the tangent and derive the thickness axis from both.
      const loop = isLoop(form, s, strands);
      for (let j = 0, o = base; j <= SEG; ++j, o += STRIDE) {
        const a = base + STRIDE * (j > 0 ? j - 1 : loop ? SEG - 1 : 0);
        const b = base + STRIDE * (j < SEG ? j + 1 : loop ? 1 : SEG);
        let tx = rails[b] - rails[a], ty = rails[b + 1] - rails[a + 1], tz = rails[b + 2] - rails[a + 2];
        const tl = 1 / max(1e-6, sqrt(tx * tx + ty * ty + tz * tz));
        tx *= tl; ty *= tl; tz *= tl;
        let wx = rails[o + 3], wy = rails[o + 4], wz = rails[o + 5];
        const along = wx * tx + wy * ty + wz * tz;
        wx -= along * tx; wy -= along * ty; wz -= along * tz;
        const wl = 1 / max(1e-4, sqrt(wx * wx + wy * wy + wz * wz));
        wx *= wl; wy *= wl; wz *= wl;
        rails[o + 3] = wx; rails[o + 4] = wy; rails[o + 5] = wz;
        rails[o + 6] = ty * wz - tz * wy;
        rails[o + 7] = tz * wx - tx * wz;
        rails[o + 8] = tx * wy - ty * wx;
      }
    }
  }

  function update(s, width, height, dt) {
    const gap = clamp(dt || 0, 0, 0.1);
    const heard = s.audio || silence, hit = s.pulse || silence;
    const iA = s.instA || silence, iB = s.instB || neutralB, iP = s.instPhase || silence;
    const quick = primed ? 1 - Math.exp(-gap / 0.016) : 1;
    for (let i = 0; i < 4; ++i) {
      felt[i] += (clamp(heard[i] || 0, 0, 1.5) - felt[i]) * quick;
      pulse[i] = tame(hit[i]);
      instA[i] += (clamp(iA[i] || 0, 0, 1.2) - instA[i]) * quick;
      const aimB = i === 2 ? clamp(Number.isFinite(iB[2]) ? iB[2] : 0.45, 0, 1) : clamp(iB[i] || 0, 0, 1.2);
      instB[i] += (aimB - instB[i]) * quick;
      instPhase[i] = iP[i] || 0;
    }
    const bassEnv = instA[1], snareEnv = instA[2], melEnv = instA[3];
    const hatEnv = instB[0], chordEnv = instB[1];
    const pitchD = (instB[2] - 0.45) * min(1, melEnv * 2 + instB[3]);
    const bPh = instPhase[0], mPh = instPhase[1], cPh = instPhase[2], hPh = instPhase[3];
    // Music only reaches geometry through slow envelopes and through phases that never run back.
    const bass = min(1, 0.55 * felt[0] + 0.60 * pulse[0]);
    breath += (bass - breath) * (1 - Math.exp(-gap / 0.13));
    sway += (min(1, felt[1]) - sway) * (1 - Math.exp(-gap / 0.20));
    air += (min(1, 0.45 * felt[2] + 0.75 * pulse[2]) - air) * (1 - Math.exp(-gap / 0.05));
    pace += (felt[1] - pace) * (primed ? 1 - Math.exp(-gap / 0.35) : 1);
    primed = true;

    const idx = clamp(s.varIndex | 0, 0, swarmEditions.length - 1);
    const v = swarmEditions[idx], cast = CAST[idx], c = v.colors, mixP = s.paletteMix || 0;
    blend(background, s.varVoid || c.void, s.colVoid, mixP);
    blend(primary, s.varPrimary || c.primary, s.colPrimary, mixP);
    blend(secondary, s.varSecondary || c.secondary, s.colSecondary, mixP);
    blend(accent, s.varAccent || c.accent, s.colAccent, mixP);

    const peakBg = max(background.r, background.g, background.b);
    if (peakBg > 0.80) background.multiplyScalar(0.80 / peakBg);
    const day = clamp((0.2126 * background.r + 0.7152 * background.g + 0.0722 * background.b - 0.12) / 0.28, 0, 1);
    const paper = ease(day);
    uniforms.uPaper.value = paper;

    for (let i = 0; i < 4; ++i) {
      p[i] = i < 2 || !s.var0 ? v.params[i] : s.var0[i];
      p[i + 4] = s.var1 ? s.var1[i] : v.params[i + 4];
    }

    const flow = s.flow ?? 0.48, light = s.light ?? 0.62, dens = s.density ?? 0.55;
    tPhase += gap * (0.24 + 0.88 * flow + 0.16 * pace);
    tumble += gap * (0.30 + 0.45 * flow + 0.95 * sway);
    // Monotone snare + melody burst tumble for tetrahedra & medium grains (0 when music is off).
    melTumble += gap * (2.40 * snareEnv + 1.45 * melEnv);
    uniforms.uFilm.value = (0.07 * tPhase) % 1;
    uniforms.uPulse.value.fromArray(pulse);
    uniforms.uInstA.value.fromArray(instA);
    uniforms.uInstB.value.fromArray(instB);
    uniforms.uSize.value.set(max(1, width), max(1, height));

    const ptr = s.pointer, ptrV = s.pointerVel;
    if (ptr) { for (let i = 0; i < 4; ++i) pointer[i] = ptr[i] || 0; }
    else { pointer[2] = pointer[3] = 0; }
    if (ptrV) { for (let i = 0; i < 4; ++i) pointerVel[i] = ptrV[i] || 0; }
    else { pointerVel[0] = pointerVel[1] = pointerVel[3] = 0; pointerVel[2] = 4; }
    const rf = s.rift || defaultRift, rm = s.riftMeta || defaultRiftMeta;
    rift[0] = Number.isFinite(rf[0]) ? clamp(rf[0], 0, 1) : 0.5;
    rift[1] = Number.isFinite(rf[1]) ? clamp(rf[1], 0, 1) : 0.5;
    rift[2] = Number.isFinite(rf[2]) ? clamp(rf[2], 0, 12) : 9;
    rift[3] = Number.isFinite(rf[3]) ? clamp(rf[3], 0, 1.5) : 0;
    riftMeta[0] = Number.isFinite(rm[0]) ? clamp(rm[0], 0, 100) : 1;
    riftMeta[1] = Number.isFinite(rm[1]) ? clamp(rm[1], 0, 1.2) : 0;
    riftMeta[2] = Number.isFinite(rm[2]) ? clamp(rm[2], 0, 3) : 0;
    riftMeta[3] = Number.isFinite(rm[3]) ? clamp(rm[3], 0, 1.3) : 0;
    uniforms.uRift.value.fromArray(rift);
    uniforms.uRiftMeta.value.fromArray(riftMeta);

    const form = clamp(round(v.params[0]), 0, 9);
    const strands = clamp(round(v.params[1]), 2, MAX_STRANDS);
    const curl = p[2] * (0.85 + 0.35 * (s.resonance ?? 0.5));
    const heroScale = p[3] * (0.90 + 0.20 * dens) * (1 + 0.10 * breath);
    const midScale = 0.6 + 0.4 * heroScale;
    const kindScale = KIND_SCALE[clamp(round(v.params[5]), 0, 3)];
    const finish = clamp(round(v.params[6]), 0, 3);
    // Bass and chords open the aperture of every sweeping S-braid ribbon.
    const aperture = (0.45 + 0.85 * p[7]) * (1 + 0.30 * breath + 0.12 * bassEnv + 0.18 * chordEnv);

    uniforms.uLook.value.set(finish, cast[6], 0, 0);
    mat.roughness = ROUGHNESS[finish];
    key.intensity = (2.3 + 1.1 * light) * (1 - 0.22 * paper) * (1 + (0.12 - 0.06 * paper) * (breath + 0.5 * chordEnv));
    key.shadow.intensity = 0.88 - 0.30 * paper;
    rim.color.setRGB(0.42 + 0.50 * accent.r, 0.46 + 0.50 * accent.g, 0.50 + 0.50 * accent.b);
    rim.intensity = (0.9 + 0.9 * light) * (1 - 0.45 * paper) * (1 + 0.55 * pulse[1] + 0.55 * snareEnv + 0.35 * hatEnv + 0.35 * pulse[3]);
    sky.intensity = 0.30 + 0.70 * paper;
    sky.groundColor.setRGB(0.05 + 0.40 * paper, 0.06 + 0.39 * paper, 0.09 + 0.37 * paper);

    // The camera comes first: hovering is solved in the picture plane, so the vortex stays
    // under the cursor however far the viewer has orbited.
    const aspect = uniforms.uSize.value.x / uniforms.uSize.value.y;
    const user = s.yawUser || 0;
    const yaw = 0.24 * sin(0.11 * tPhase) + user * 0.75 + 0.18 * sin(s.cam[0] - user)
      + 0.035 * breath * sin(0.31 * tPhase);
    const pitch = clamp(0.14 + 0.55 * s.cam[1] + 0.04 * (s.neural?.[1] || 0), -1.25, 1.25);
    const sinY = sin(yaw), cosY = cos(yaw), sinP = sin(pitch), cosP = cos(pitch);
    camera.aspect = aspect;
    camera.zoom = reach / (max(2.35, 3.65 / aspect) * threeFrame(s) / 0.68);
    camera.updateProjectionMatrix();
    camera.position.set(distance * sinY * cosP, distance * sinP, distance * cosY * cosP);
    camera.lookAt(0, 0, 0);

    const dirX = sinY * cosP, dirY = sinP, dirZ = cosY * cosP; // towards the camera
    const upX = -sinY * sinP, upY = cosP, upZ = -cosY * sinP;  // screen up
    const halfH = reach / camera.zoom;
    const pAct = pointer[2] > 0 ? min(1, pointer[2]) : 0;
    const pWx = (pointer[0] - 0.5) * 2 * halfH * aspect, pWy = (pointer[1] - 0.5) * 2 * halfH;
    const pVx = clamp(pointerVel[0], -2, 2), pVy = clamp(pointerVel[1], -2, 2), pRip = max(0, pointerVel[2]);
    const speed = pAct > 0 ? min(1, 0.45 * sqrt(pVx * pVx + pVy * pVy)) : 0;
    wake += (speed - wake) * (1 - Math.exp(-gap / 0.12));
    stir += gap * (0.8 + 2.4 * wake);
    const force = 0.75 + 0.40 * clamp(pointer[3], 0, 1) + 0.60 * wake;
    const ringFade = min(1, pRip / 0.14) * Math.exp(-1.15 * pRip);
    const ringR = 0.25 + 2.4 * pRip;

    // Click-rift world-space projection & tilted 3D dimensional torus basis (zero allocations).
    const rAge = rift[2], rPow = rift[3], rSeed = riftMeta[0], rShock = riftMeta[2], rTear = riftMeta[3];
    const rActive = rPow > 0.001;
    const rDir = (floor(rSeed) & 1) ? -1 : 1;
    const rPlaneX = (rift[0] * 2 - 1) * halfH * aspect, rPlaneY = (rift[1] * 2 - 1) * halfH;
    const rcX = cosY * rPlaneX + upX * rPlaneY;
    const rcY = upY * rPlaneY;
    const rcZ = -sinY * rPlaneX + upZ * rPlaneY;
    const tRoll = 0.52 * cos(rSeed * 2.13), ctR = cos(tRoll), stR = sin(tRoll);
    const tTilt = 0.44 + 0.24 * sin(rSeed * 1.37), ctT = cos(tTilt), stT = sin(tTilt);
    const ax1X = cosY * ctR + upX * stR, ax1Y = upY * stR, ax1Z = -sinY * ctR + upZ * stR;
    const ay0X = -cosY * stR + upX * ctR, ay0Y = upY * ctR, ay0Z = sinY * stR + upZ * ctR;
    const ay1X = ay0X * ctT + dirX * stT, ay1Y = ay0Y * ctT + dirY * stT, ay1Z = ay0Z * ctT + dirZ * stT;
    const az1X = -ay0X * stT + dirX * ctT, az1Y = -ay0Y * stT + dirY * ctT, az1Z = -ay0Z * stT + dirZ * ctT;
    const rBlastEnv = rActive ? rPow * ease(min(1, rAge / 0.09)) * Math.exp(-1.55 * max(0, rAge - 0.14)) : 0;
    const rShockWorld = rShock * max(1.6, halfH * 0.92) * 1.15;
    const rShockFade = rActive ? rPow * Math.exp(-0.44 * rAge) : 0;
    const rTorusIn = rActive ? ease(clamp((rAge - 0.24) / 0.30, 0, 1)) : 0;
    const rTorusOut = rActive ? 1 - ease(clamp((rAge - 2.18) / 0.95, 0, 1)) : 0;
    const rTorusMix = rActive ? clamp(rTorusIn * rTorusOut * clamp(rPow / 0.95, 0, 1) * (0.52 + 0.48 * clamp(rTear, 0, 1.25)), 0, 0.96) : 0;
    const rMaj = (1.12 + 0.44 * rTear) * min(1.38, halfH * 0.56);
    const rMinScale = min(1.32, halfH * 0.52);

    weaveRails(form, strands, tPhase, curl, sway, bassEnv, chordEnv, melEnv, bPh, cPh, mPh);

    const pr = primary.r, pg = primary.g, pb = primary.b;
    const sr = secondary.r, sg = secondary.g, sb = secondary.b;
    const ar = accent.r, ag = accent.g, ab = accent.b;
    const ink = 0.012 + 0.022 * paper;
    const anchorShare = cast[0], accentFrom = 1 - cast[1], accentStrand = cast[2];
    const metalP = cast[3], metalS = cast[4], metalA = cast[5];
    const stream = PACE[form] * tPhase;
    const helix = form === 8, rail = (SEG + 1) * STRIDE;

    for (let b = 0; b < bodies.length; ++b) {
      const body = bodies[b], mesh = body.mesh, kind = body.kind, dust = body.dust, cap = body.cap, seeds = body.seeds;
      const matArr = mesh.instanceMatrix.array, colArr = mesh.instanceColor.array, fxArr = body.fx.array;
      const kMul = dust ? 1 : kindScale[kind];
      const stretch = kind === 1 ? 1.34 : 1, lean = kind === 1 ? 0.88 : 1;
      // A fractional count lets the last shard grow in, so density never pops.
      const active = dust
        ? cap * clamp((0.35 + 0.90 * p[4]) * (0.62 + 0.38 * dens), 0.15, 1)
        : HEROES + (cap - HEROES) * (0.62 + 0.38 * clamp(dens, 0, 1));
      const count = mesh.count = min(cap, Math.ceil(active));

      for (let i = 0, so = 0, m = 0, ci = 0, fi = 0; i < count; ++i, so += 8, m += 16, ci += 3, fi += 4) {
        const hero = !dust && i < HEROES;
        const pick = seeds[so + 2], roll = seeds[so + 6], phase = seeds[so + 7];
        const thread = seeds[so + 3];

        // Heroes are spaced by the golden ratio and share one speed, so those on one strand
        // never close in on each other. Hero cubes/spheres glide along bass + chords S-braids.
        let strand, u;
        if (hero) {
          strand = (i + kind) % strands;
          const heroGlide = (kind !== 1)
            ? 0.025 * bassEnv * sin(bPh + strand) + 0.025 * chordEnv * cos(cPh + i)
            : 0;
          u = (((3 * floor(i / strands) + kind) * 0.6180339887 + 0.37 * strand + 0.040 * stream + heroGlide) % 1 + 1) % 1;
        } else {
          strand = min(strands - 1, floor(seeds[so + 1] * strands));
          u = (seeds[so] + (dust ? 0.056 + 0.045 * pick : 0.047 + 0.012 * pick) * stream) % 1;
        }

        // Role in the weave: thread (streamline), body (loose fill) or stray (far dust).
        const roleRoll = (roll * 7.31 + thread * 3.17) % 1;
        const stray = !hero && roleRoll > 0.89;
        const threaded = !hero && !stray && roleRoll < (dust ? 0.73 : 0.36);
        const rung = helix && !hero && !stray && !threaded;
        if (rung) u = (floor(seeds[so] * 26) / 26 + 0.040 * stream) % 1;

        const at = u * SEG, j = min(SEG - 1, floor(at)), g = at - j;
        const o = strand * rail + j * STRIDE, n = o + STRIDE;
        let x = rails[o] + (rails[n] - rails[o]) * g;
        let y = rails[o + 1] + (rails[n + 1] - rails[o + 1]) * g;
        let z = rails[o + 2] + (rails[n + 2] - rails[o + 2]) * g;
        const wide = (rails[o + 9] + (rails[n + 9] - rails[o + 9]) * g) * aperture;
        const thick = rails[o + 10] + (rails[n + 10] - rails[o + 10]) * g;
        const local = rails[o + 11] + (rails[n + 11] - rails[o + 11]) * g;
        const hx = rails[o + 6] + (rails[n + 6] - rails[o + 6]) * g;
        const hy = rails[o + 7] + (rails[n + 7] - rails[o + 7]) * g;
        const hz = rails[o + 8] + (rails[n + 8] - rails[o + 8]) * g;

        let across, over, crevice;
        if (rung) {
          // Base pairs: solids bridging both backbones at evenly spaced heights.
          const q = 0.06 + 0.88 * pick, other = (strand ? 0 : rail) + j * STRIDE, on = other + STRIDE;
          x += (rails[other] + (rails[on] - rails[other]) * g - x) * q;
          y += (rails[other + 1] + (rails[on + 1] - rails[other + 1]) * g - y) * q;
          z += (rails[other + 2] + (rails[on + 2] - rails[other + 2]) * g - z) * q;
          across = 0.05 * (thread - 0.5);
          over = 0.05 * sin(phase);
          crevice = 0.62 + 0.76 * abs(q - 0.5);
        } else if (threaded) {
          // Nine threads run round a flattened tube. They bunch at both edges, like silk.
          const a = TAU * (floor(thread * 9) / 9 + 3 * u) + 0.35 * tPhase, r = 0.88 + 0.14 * pick;
          const sa = sin(a);
          across = wide * r * cos(a);
          over = wide * thick * r * sa;
          // Threads on the far side of the tube sink into shade.
          crevice = clamp(0.70 + 0.36 * sa * (hx * dirX + hy * dirY + hz * dirZ), 0.34, 1);
        } else if (stray) {
          const r = wide * (1.7 + 3.4 * pick), a = TAU * thread + 0.16 * tPhase;
          across = r * cos(a);
          over = r * 0.8 * sin(a);
          crevice = 1;
        } else {
          const r = hero ? 0.34 * pick : sqrt(pick), a = TAU * thread;
          across = wide * r * cos(a);
          over = wide * thick * r * sin(a);
          crevice = hero ? 0.97 : 0.52 + 0.46 * r;
        }
        // Polyphonic class choreography: micro-shards swirl on hihat+pitch; medium/tetra lift on melody+pitch.
        if (dust && (hatEnv > 1e-4 || melEnv > 1e-4)) {
          const swirlA = 1.6 * hPh + 3.0 * phase;
          across += wide * 0.24 * hatEnv * cos(swirlA);
          over += wide * (0.22 * hatEnv * sin(swirlA) + 0.18 * melEnv * pitchD);
        } else if (!dust && (!hero || kind === 1) && melEnv > 1e-4) {
          over += wide * 0.20 * melEnv * (0.45 + 1.10 * pitchD) * sin(mPh + phase);
        }
        x += (rails[o + 3] + (rails[n + 3] - rails[o + 3]) * g) * across + hx * over;
        y += (rails[o + 4] + (rails[n + 4] - rails[o + 4]) * g) * across + hy * over;
        z += (rails[o + 5] + (rails[n + 5] - rails[o + 5]) * g) * across + hz * over;

        // Magnetic slipstream. Idle (pAct 0) skips this entirely, so the framing is untouched.
        let hover = 0, spin = 0;
        if (pAct > 0) {
          const persp = distance / max(2, distance - (x * dirX + y * dirY + z * dirZ));
          const dx = (x * cosY - z * sinY) * persp - pWx;
          const dy = (x * upX + y * upY + z * upZ) * persp - pWy;
          const d2 = dx * dx + dy * dy, d = sqrt(d2) + 1e-4;
          const env = Math.exp(-0.95 * d2) * pAct;
          const off = d - ringR, ring = Math.exp(-3.2 * off * off) * ringFade * pAct;
          const turn = env * (0.55 * force + 0.20 * sin(stir + phase));
          const ct = cos(turn) - 1, st = sin(turn);
          const push = (0.34 * env + 0.20 * ring) * force / d;
          const mx = (dx * ct - dy * st + dx * push + 0.16 * env * pVx) / persp;
          const my = (dx * st + dy * ct + dy * push + 0.16 * env * pVy) / persp;
          const lift = 0.26 * env * force * sin(3.2 * d - stir);
          x += cosY * mx + upX * my + dirX * lift;
          y += upY * my + dirY * lift;
          z += -sinY * mx + upZ * my + dirZ * lift;
          hover = min(1, env * force + 0.7 * ring);
          spin = hover * (1.5 + 0.9 * sin(0.7 * stir + phase));
        }

        // Click-rift worldshattering blast, high-velocity spin, and temporary 3D dimensional torus/ring rearrangement (riftAge 0.5..2.2s).
        let riftGlint = 0;
        if (rActive) {
          const rdx = x - rcX, rdy = y - rcY, rdz = z - rcZ;
          const rd2 = rdx * rdx + rdy * rdy + rdz * rdz;
          const rd = sqrt(rd2) + 1e-4;
          const roff = rd - rShockWorld;
          const shock = Math.exp(-(roff * roff) / (0.65 * halfH)) * rShockFade;
          const near = Math.exp(-rd2 / (3.2 * halfH));
          const bPush = ((1.70 * near + 0.55) * rBlastEnv + 0.88 * shock) * (dust ? 1.15 : hero ? 0.85 : 1.0);
          const bx = x + (rdx / rd) * bPush + ax1X * (0.42 * rBlastEnv * sin(phase + rSeed));
          const by = y + (rdy / rd) * bPush + ay1Y * (0.42 * rBlastEnv * cos(phase + rSeed));
          const bz = z + (rdz / rd) * bPush + az1Z * (0.36 * rBlastEnv * sin(2 * phase));
          if (rTorusMix > 0.001) {
            const uT = TAU * u + rDir * (1.90 * rAge + 0.45 * strand) + 0.25 * rSeed;
            const vT = TAU * thread + 3.0 * uT - rDir * 2.45 * rAge + phase;
            const cuT = cos(uT), suT = sin(uT), cvT = cos(vT), svT = sin(vT);
            const rMin = (hero ? 0.20 + 0.14 * pick : dust ? 0.36 + 0.32 * pick : 0.28 + 0.22 * pick) * rMinScale;
            const rrT = rMaj + rMin * cvT;
            const lxT = rrT * cuT, lyT = rrT * suT, lzT = rMin * svT * 1.15;
            const tx = rcX + ax1X * lxT + ay1X * lyT + az1X * lzT;
            const ty = rcY + ax1Y * lxT + ay1Y * lyT + az1Y * lzT;
            const tz = rcZ + ax1Z * lxT + ay1Z * lyT + az1Z * lzT;
            x = bx + (tx - bx) * rTorusMix;
            y = by + (ty - by) * rTorusMix;
            z = bz + (tz - bz) * rTorusMix;
          } else {
            x = bx; y = by; z = bz;
          }
          const spinRate = 0.75 + 0.85 * abs(seeds[so + 5]);
          spin += rDir * spinRate * (4.8 * rBlastEnv * (0.6 + 0.8 * near) + rTorusMix * (4.6 + 2.4 * rAge) + 3.2 * shock);
          riftGlint = min(1.4, 0.95 * shock + 0.65 * rTorusMix + 0.85 * rBlastEnv * near);
        }

        const loose = isLoop(form, strand, strands) ? 1 : ease(min(1, 14 * u)) * ease(min(1, 14 * (1 - u)));
        const grow = min(1, active - i);
        const classPulse = hero
          ? (kind !== 1 ? 1 + 0.10 * bassEnv + 0.08 * chordEnv : 1 + 0.14 * snareEnv + 0.08 * melEnv)
          : (dust ? 1 + 0.12 * hatEnv : 1 + 0.12 * snareEnv + 0.08 * melEnv);
        const size = max(1e-4, seeds[so + 4] * kMul * loose * grow * classPulse * (1 + 0.20 * hover + 0.16 * riftGlint)
          * (hero ? heroScale * local : dust ? 1 : midScale * (0.35 + 0.65 * local)));
        // Tetrahedra and medium grains tumble crisply on snare + melody via monotone melTumble.
        const extraSpin = (!dust && (!hero || kind === 1)) ? melTumble * seeds[so + 5] : 0;
        const rx = tumble * seeds[so + 5] + extraSpin + phase + spin;
        const ry = tumble * seeds[so + 5] * 0.77 + 0.85 * extraSpin + TAU * thread + 0.6 * spin;
        const cx = cos(rx), sx = sin(rx), cy = cos(ry), sy = sin(ry);
        const side = size * lean, tall = size * stretch;

        // Rotation times scale, written straight into the instance buffer.
        matArr[m] = cy * side;
        matArr[m + 1] = sx * sy * side;
        matArr[m + 2] = -cx * sy * side;
        matArr[m + 3] = 0;
        matArr[m + 4] = 0;
        matArr[m + 5] = cx * tall;
        matArr[m + 6] = sx * tall;
        matArr[m + 7] = 0;
        matArr[m + 8] = sy * side;
        matArr[m + 9] = -sx * cy * side;
        matArr[m + 10] = cx * cy * side;
        matArr[m + 11] = 0;
        matArr[m + 12] = x;
        matArr[m + 13] = y;
        matArr[m + 14] = z;
        matArr[m + 15] = 1;

        // Colour follows the ribbon first and chance second, so each strand reads as one cloth.
        let cr, cg, cb, metal;
        if (roll < anchorShare) {
          cr = ink + 0.06 * pr; cg = ink + 0.06 * pg; cb = ink + 0.07 * pb;
          metal = 0;
        } else if (roll > accentFrom || (strand === accentStrand && roll > 0.24)) {
          cr = ar; cg = ag; cb = ab;
          metal = metalA;
        } else {
          const tone = clamp((strand & 1 ? 0.80 : 0.16) + 0.24 * sin(TAU * u + 0.35 * phase), 0, 1);
          cr = pr + (sr - pr) * tone;
          cg = pg + (sg - pg) * tone;
          cb = pb + (sb - pb) * tone;
          metal = metalP + (metalS - metalP) * tone;
        }
        const shade = (0.82 + 0.26 * pick) * (dust ? 1.22 - 0.22 * paper : 1);
        colArr[ci] = cr * shade;
        colArr[ci + 1] = cg * shade;
        colArr[ci + 2] = cb * shade;

        // Treble, hihat + melodyPitch pick out micro-shards; snare + melody glint tetrahedra & heroes.
        let glint = 0, hatGlint = 0;
        if (dust || hero) {
          glint = max(0, sin(1.9 * tumble + 5 * phase));
          glint *= glint; glint *= glint; glint *= glint;
        }
        if (dust && (hatEnv > 1e-4 || snareEnv > 1e-4)) {
          hatGlint = max(0, sin(2.6 * hPh + 7 * phase));
          hatGlint *= hatGlint; hatGlint *= hatGlint;
        }
        const classGlint = dust
          ? hatGlint * (1.45 * hatEnv + 0.65 * snareEnv) + 0.28 * melEnv * max(0, 0.5 + pitchD)
          : ((!hero || kind === 1) ? 0.55 * snareEnv + 0.35 * melEnv : 0.25 * chordEnv);
        fxArr[fi] = crevice;
        fxArr[fi + 1] = glint * (0.12 + (dust ? 1.25 : 0.45) * air) + classGlint + 0.75 * hover + 0.85 * riftGlint;
        fxArr[fi + 2] = metal;
        fxArr[fi + 3] = 0.18 * thread + 0.32 * pitchD + 0.25 * riftGlint;
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      body.fx.needsUpdate = true;
    }
  }

  function dispose() {
    for (const body of bodies) body.mesh.dispose();
    for (const g of geos) g.dispose();
    backGeo.dispose();
    mat.dispose();
    backMat.dispose();
    key.dispose();
    rim.dispose();
    fill.dispose();
    sky.dispose();
    scene.clear();
  }

  return { scene, camera, update, dispose };
}

export const WORLDS = [
  {
    id: 'polyhedral-swarm',
    name: 'Polyhedral Swarm',
    short: 'Swarm',
    renderer: 'three',
    source: { handle: '@luisbizarro', url: 'https://x.com/luisbizarro/status/2135213011300159933' },
    defaultWarp: 1,
    macroBias: [0.62, 0.54, 0.56, 0.66],
    paletteAffinity: { 'abyssal-cyan': 0.9, 'obsidian-gold': 0.8, 'dichroic-prism': 0.7 },
    variations: swarmEditions,
    createWorld: polyhedralSwarm,
  },
];
