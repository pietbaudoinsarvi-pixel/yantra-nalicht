import { threeFrame } from './three-host.js';

// Edition palettes are linear RGB. Only the renderer's canvas transfer is sRGB.
function edition(index, name, subtitle, params, background, primary, secondary, accent) {
  return { index, id: name.toLowerCase().replaceAll(' ', '-'), name, subtitle,
    params, colors: { void: background, primary, secondary, accent } };
}

export const WORLDS = [
  {
    id: 'toric-plasma',
    name: 'Toric Plasma',
    short: 'Plasma',
    renderer: 'three',
    defaultWarp: 0,
    macroBias: [0.72, 0.58, 0.74, 0.71],
    source: { handle: '@degribeauval', url: 'https://x.com/degribeauval/status/2133314074297380872' },
    variations: [
      edition(0, 'Magnetic Genesis', 'Amber currents encircle an electric blue singularity',
        [0,1.72,.46,1.65,2.0,6,9,1.65], [.002,.005,.009],[1,.49,.11],[.09,.61,1],[1,.91,.72]),
      edition(1, 'Hopf Communion', 'Two linked magnetic rings exchange their luminous tides',
        [1,1.32,.29,1.42,3.0,4,7,1.32], [.004,.003,.012],[.94,.27,.54],[.12,.78,.91],[1,.84,.48]),
      edition(2, 'Eventide Accretion', 'A flattened solar disc circles a lightless center',
        [2,1.91,.24,1.16,5.0,4,14,.82], [.001,.001,.003],[1,.32,.045],[.57,.105,.035],[1,.86,.54]),
      edition(3, 'Emerald Magnetosphere', 'Polar auroras climb above a tilted planetary ring',
        [3,1.66,.42,2.12,2.5,6,11,1.26], [.001,.009,.009],[.045,.92,.44],[.48,.10,.95],[.65,1,.86]),
      edition(4, 'Prominence', 'Eight crimson eruptions break the containment field',
        [4,1.58,.51,1.83,4.0,8,16,1.88], [.012,.001,.002],[1,.045,.012],[.91,.28,.025],[1,.79,.38]),
      edition(5, 'Trefoil Dynamo', 'A knotted plasma tube braids opposing currents',
        [5,1.48,.22,1.34,3.0,6,8,1.34], [.003,.002,.013],[.12,.56,1],[.96,.14,.67],[1,.82,.39]),
      edition(6, 'Cryogenic Silence', 'Sparse ice filaments arc across an elliptical reactor',
        [6,1.85,.34,1.49,1.0,4,5,1.04], [.002,.007,.015],[.28,.73,1],[.52,.88,.95],[.91,.98,1]),
      edition(7, 'Binary Reconnection', 'Two inclined reactors meet in a white magnetic bridge',
        [7,1.18,.32,1.57,2.0,8,10,1.92], [.006,.002,.006],[1,.19,.075],[.08,.46,1],[1,.96,.85]),
      edition(8, 'Corona Aurea', 'Upright golden arches rise into a ceremonial crown',
        [8,1.59,.31,2.24,6.0,8,12,1.51], [.008,.005,.001],[1,.65,.14],[.83,.47,.12],[1,.98,.79]),
      edition(9, 'Hurricane Engine', 'Dense spiral storms consume the central vortex',
        [9,1.74,.57,1.92,7.0,8,23,2.05], [.002,.004,.008],[.94,.37,.075],[.09,.42,.76],[.84,.96,1]),
    ],
    createWorld: plasma,
  },
  {
    id: 'signal-spires',
    name: 'Signal Spires',
    short: 'Spires',
    renderer: 'three',
    defaultWarp: 1,
    macroBias: [0.61, 0.29, 0.47, 0.62],
    source: { handle: '@drugondragon', url: 'https://x.com/drugondragon/status/2133174050344296503' },
    variations: [
      edition(0, 'Vermilion Frequency', 'Slender aerials carry a vermilion message across a parchment dawn',
        [0,7,1,1,.64,28,.058,0], [.92,.78,.52],[.004,.003,.005],[.024,.095,.16],[1,.105,.012]),
      edition(1, 'Tokyo After Rain', 'Eleven illuminated towers converge above a rain canyon',
        [1,11,1.18,.76,.49,20,.089,-.32], [.009,.013,.043],[.004,.006,.014],[.04,.46,.91],[1,.055,.32]),
      edition(2, 'Kyoto Carrier', 'Staggered rooftop terraces receive the setting sun',
        [2,8,.84,1.12,.78,18,.096,.27], [.98,.49,.18],[.035,.014,.009],[.24,.058,.021],[1,.78,.22]),
      edition(3, 'Concrete Weather', 'Broad monoliths dissolve into layers of white fog',
        [3,6,1.07,1.72,.92,12,.185,.05], [.61,.65,.63],[.045,.049,.048],[.19,.25,.24],[.92,.38,.12]),
      edition(4, 'Twin Transmitters', 'Two immense broadcasting towers frame a luminous passage',
        [4,5,1.36,1.27,.52,36,.054,-.51], [.57,.66,.82],[.006,.012,.026],[.08,.18,.31],[1,.40,.08]),
      edition(5, 'Floating Exchange', 'Suspended radio citadels exchange signals over cloud',
        [5,9,.88,.91,.39,24,.124,1.36], [.51,.79,.74],[.008,.075,.069],[.12,.36,.33],[1,.68,.21]),
      edition(6, 'Eclipse Relay', 'A crimson solar disc passes behind skeletal aerials',
        [6,7,1.22,.72,.68,32,.078,.18], [.39,.018,.009],[.004,.001,.002],[.17,.012,.009],[1,.24,.055]),
      edition(7, 'Transmission Draft', 'Exposed lattice towers trace a cyan engineering drawing',
        [7,10,1.06,.65,.83,26,.046,.64], [.006,.034,.095],[.09,.49,.83],[.27,.71,.88],[.87,.98,1]),
      edition(8, 'Amber Inversion', 'A descending ridge of masts disappears into industrial haze',
        [8,9,.94,1.18,.57,16,.146,.41], [.79,.32,.075],[.022,.009,.004],[.24,.085,.014],[1,.72,.29]),
      edition(9, 'Polar Listening', 'Five observatories turn their radial receivers toward the stars',
        [9,5,1.09,.83,.72,36,.073,.96], [.012,.026,.067],[.023,.072,.126],[.25,.55,.72],[.73,1,.96]),
    ],
    createWorld: spires,
  },
  {
    id: 'murmuration',
    name: 'Murmuration',
    short: 'Flock',
    renderer: 'three',
    defaultWarp: 1,
    macroBias: [0.79, 0.46, 0.59, 0.58],
    source: { handle: '@0xbcd_', url: 'https://x.com/0xbcd_/status/2133060550330568736' },
    variations: [
      edition(0, 'The Witness', 'A solitary figure watches fourteen thousand circling wings',
        [0,14000,11,4.8,.23,5.6,0,1], [.001,.002,.004],[.12,.31,.83],[1,.62,.19],[.77,.89,1]),
      edition(1, 'Phoenix Passage', 'Four rising flame-shaped currents surround an ascending bird',
        [1,16000,4,6.2,.19,6.4,1,1.32], [.008,.001,.002],[.84,.033,.016],[1,.37,.035],[1,.83,.38]),
      edition(2, 'Pelagic Choir', 'Bioluminescent wings dive around a floating ray',
        [2,15000,7,3.7,.26,7.8,2,.81], [.001,.008,.018],[.018,.34,.78],[.025,.91,.76],[.56,1,.97]),
      edition(3, 'The Double Helix', 'Two opposing migrations wind toward a distant gate',
        [3,18000,2,8.4,.21,8.1,3,1.08], [.003,.002,.011],[.34,.14,.93],[1,.41,.13],[.93,.89,1]),
      edition(4, 'Winter Parliament', 'Silver starlings circle a pine on a frozen ridge',
        [4,14000,13,3.1,.29,4.3,4,.72], [.009,.017,.031],[.44,.65,.84],[.81,.88,.93],[1,1,1]),
      edition(5, 'Aurora Ferryman', 'Luminous curtains sweep above a crescent boat',
        [5,15500,6,5.2,.25,6.7,5,.95], [.002,.008,.012],[.024,.69,.36],[.48,.18,.94],[.62,1,.83]),
      edition(6, 'Fibonacci Pilgrimage', 'Golden-angle phyllotaxis gathers around a single seed',
        [6,17800,21,2.399963,.18,3.2,6,.86], [.007,.004,.001],[1,.49,.075],[.59,.31,.045],[1,.94,.63]),
      edition(7, 'The Square Beyond', 'Angular currents frame a silent architectural monolith',
        [7,14500,8,4.0,.24,5.1,7,.91], [.002,.002,.005],[.33,.46,.69],[.93,.33,.13],[.94,.98,1]),
      edition(8, 'Cyclone Cathedral', 'Turbulent outer flocks orbit the still eye of a storm',
        [8,18000,17,7.3,.16,9.2,8,1.51], [.001,.004,.008],[.061,.23,.47],[.95,.51,.15],[.66,.88,1]),
      edition(9, 'Last Migration', 'Two travelers remain beneath a slow twilight procession',
        [9,14000,5,2.6,.32,4.7,9,.48], [.013,.008,.028],[.29,.19,.55],[.96,.46,.25],[1,.82,.65]),
    ],
    createWorld: flock,
  },
];

const zero = [0, 0, 0, 0];
const neutralB = [0, 0, 0.45, 0];
const defaultRift = [0.5, 0.5, 9, 0];
const defaultRiftMeta = [1, 0, 0, 0];
const clamp01 = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const ease3 = t => t * t * (3 - 2 * t);
// A pulse may arrive as high as 1.5. Straight up to .7, then a soft shoulder toward
// 1, so loud hits still differ from each other and no amplitude leaves its bounds.
const tame = x => x > .7 ? 1 - .3 * Math.exp((.7 - x) / .3) : Math.max(0, x || 0);
const defaultCam = [0, .14, 4.2, 0];
const common = `
uniform vec4 a, b, cam, sound, brain;
uniform vec4 uPulse; // kick, snare, air, drop: for light and color
uniform vec4 uInstA; // kick, bassline, snare, melody
uniform vec4 uInstB; // hihat, chords, melodyPitch, polyphony
uniform vec4 uInstPhase; // bassPhase, melPhase, chordPhase, hatPhase
uniform vec4 uRift; // riftX, riftY, riftAge, riftPower
uniform vec4 uRiftMeta; // riftSeed, riftCharge, riftShockR, riftTear
uniform vec4 uRiftWorld; // projected 3D world click point xyz + focal halfH w
uniform vec3 uRiftRight, uRiftUp, uRiftFwd;
uniform vec3 ink, hot, cold, glow;
uniform vec2 viewport;
uniform float phase, density, resonance, light;
uniform float uSwell; // the kick eased over a few frames: for anything that moves
const float tau = 6.28318530718;
const float golden = 2.39996323;
int mode() { return int(a.x + .5); }
float melPitch() { return (uInstB.z - .45) * clamp(uInstA.w * 2.0 + uInstB.w, 0.0, 1.0); }
float hash(float n) {
  vec3 q = fract(vec3(n) * vec3(.1031,.11369,.13787));
  q += dot(q, q.yzx + 19.19);
  return fract((q.x + q.y) * q.z);
}
mat2 turn(float t) {
  float c = cos(t), s = sin(t);
  return mat2(c,s,-s,c);
}
// One smooth crest per turn, always positive. A higher focus makes it narrower.
float ripple(float angle, float focus) { return exp(focus*(cos(angle)-1.0)); }
// Exact (group, member) indices, also when a GPU divides by reciprocal.
vec2 split(float i, float n) {
  float k = floor((i+.5)/n);
  return vec2(k,i-k*n);
}
// Bright skies are scaled, not clipped: the hue survives and every channel
// stays under the downstream bloom knee at .85. Edition 0 warms to parchment.
vec3 air() {
  vec3 tone = ink*min(1.0,.78/max(.001,max(ink.r,max(ink.g,ink.b))));
  return mode()==0 ? tone*vec3(1.0,.855,.77) : tone;
}
float day() { return smoothstep(.12,.4,dot(ink,vec3(.2126,.7152,.0722))); }
// Three families of lamps: 0 answers the kick, 1 the snare, 2 the air.
float ignition(float family) {
  return family<.5 ? uPulse.x : family<1.5 ? uPulse.y : uPulse.z;
}
// Aerial perspective: ink first turns to the secondary wash, then to sky.
vec3 veil(vec3 c, float clear) {
  return mix(air(),mix(c,cold,.8*day()*(1.0-sqrt(clear))),clear);
}
`;
const output = `
out vec4 fragColor;
void paint(vec3 linear, float opacity) {
  fragColor = linearToOutputTexel(vec4(max(linear, vec3(0.0)), clamp(opacity,0.0,1.0)));
}
`;

// All instance seeds, buffers and uniforms live for the lifetime of the scene.
function studio(T, index, fov) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(fov, 1, .05, 100);
  const background = scene.background = new T.Color();
  const u = {};
  for (const key of ['a','b','cam','sound','brain','uPulse','uInstA','uInstB','uInstPhase','uRift','uRiftMeta','uRiftWorld']) {
    u[key] = { value: new T.Vector4() };
  }
  u.uInstB.value.set(0, 0, 0.45, 0);
  u.uRift.value.set(0.5, 0.5, 9, 0);
  u.uRiftMeta.value.set(1, 0, 0, 0);
  u.uRiftWorld.value.set(0, 0, 0, 1);
  for (const key of ['ink','hot','cold','glow','uRiftRight','uRiftUp','uRiftFwd']) u[key] = { value: new T.Vector3() };
  u.uRiftRight.value.set(1, 0, 0);
  u.uRiftUp.value.set(0, 1, 0);
  u.uRiftFwd.value.set(0, 0, 1);
  for (const key of ['phase','density','resonance','light','uSwell']) u[key] = { value: 0 };
  u.viewport = { value: new T.Vector2() };
  const resources = new Set();
  const palette = new T.Vector3();
  let started = false, pace = 0;

  function draw(geometry, vs, fs, options = {}, Type = T.Mesh) {
    const material = new T.ShaderMaterial({
      uniforms: u, glslVersion: T.GLSL3, toneMapped: false,
      vertexShader: common + vs, fragmentShader: common + output + fs,
      side: T.DoubleSide, forceSinglePass: true, ...options,
    });
    resources.add(geometry);
    resources.add(material);
    const object = new Type(geometry, material);
    object.frustumCulled = false; // vertices are positioned by the GPU
    scene.add(object);
    return object;
  }

  function color(channel, variation, global, mix) {
    channel.value.fromArray(variation);
    if (global && mix) channel.value.lerp(palette.fromArray(global), mix);
  }

  function update(state, w, h, dt) {
    const edition = WORLDS[index].variations[state.varIndex ?? state.var0?.[0]] ??
      WORLDS[index].variations[0];
    const c = edition.colors, mix = state.paletteMix ?? 0;
    color(u.ink, state.varVoid ?? c.void, state.colVoid, mix);
    color(u.hot, state.varPrimary ?? c.primary, state.colPrimary, mix);
    color(u.cold, state.varSecondary ?? c.secondary, state.colSecondary, mix);
    color(u.glow, state.varAccent ?? c.accent, state.colAccent, mix);
    background.setRGB(u.ink.value.x, u.ink.value.y, u.ink.value.z);
    u.a.value.fromArray(state.var0 ?? edition.params);
    u.b.value.fromArray(state.var1 ?? edition.params, state.var1 ? 0 : 4);
    u.cam.value.fromArray(state.cam ?? defaultCam);
    u.cam.value.z = threeFrame(state);
    // The brain already shapes the sound. Only take off the zipper here (16 ms).
    const heard = state.audio ?? zero, hit = state.pulse ?? zero;
    const iA = state.instA ?? zero, iB = state.instB ?? neutralB, iP = state.instPhase ?? zero;
    const gap = Math.min(.1, Math.max(0, Number.isFinite(dt) ? dt : 0));
    const quick = started ? 1 - Math.exp(-gap / .016) : 1;
    for (let i = 0; i < 4; ++i) {
      const now = u.sound.value.getComponent(i), aim = Math.min(1.5, Math.max(0, heard[i] || 0));
      u.sound.value.setComponent(i, now + (aim - now) * quick);
      u.uPulse.value.setComponent(i, tame(hit[i]));
      const curA = u.uInstA.value.getComponent(i), aimA = Math.min(1.2, Math.max(0, iA[i] || 0));
      u.uInstA.value.setComponent(i, curA + (aimA - curA) * quick);
      const curB = u.uInstB.value.getComponent(i);
      const rawB = i === 2 ? (Number.isFinite(iB[2]) ? iB[2] : 0.45) : (iB[i] || 0);
      const aimB = i === 2 ? Math.min(1, Math.max(0, rawB)) : Math.min(1.2, Math.max(0, rawB));
      u.uInstB.value.setComponent(i, curB + (aimB - curB) * quick);
      u.uInstPhase.value.setComponent(i, iP[i] || 0);
    }
    // A kick rises within one frame. Light may do that, matter needs a few.
    u.uSwell.value += (u.uPulse.value.x - u.uSwell.value) * (1 - Math.exp(-gap / .032));
    // The clock follows the energy slowly, so its speed never jerks on a beat.
    pace += (u.sound.value.y - pace) * (started ? 1 - Math.exp(-gap / .35) : 1);
    u.brain.value.fromArray(state.neural ?? zero);
    const rf = state.rift ?? defaultRift, rm = state.riftMeta ?? defaultRiftMeta;
    const rx = Number.isFinite(rf[0]) ? clamp01(rf[0], 0, 1) : 0.5;
    const ry = Number.isFinite(rf[1]) ? clamp01(rf[1], 0, 1) : 0.5;
    const rAge = Number.isFinite(rf[2]) ? clamp01(rf[2], 0, 12) : 9;
    const rPow = Number.isFinite(rf[3]) ? clamp01(rf[3], 0, 1.5) : 0;
    u.uRift.value.set(rx, ry, rAge, rPow);
    const rSeed = Number.isFinite(rm[0]) ? clamp01(rm[0], 0, 100) : 1;
    const rCharge = Number.isFinite(rm[1]) ? clamp01(rm[1], 0, 1.2) : 0;
    const rShock = Number.isFinite(rm[2]) ? clamp01(rm[2], 0, 3) : 0;
    const rTear = Number.isFinite(rm[3]) ? clamp01(rm[3], 0, 1.3) : 0;
    u.uRiftMeta.value.set(rSeed, rCharge, rShock, rTear);
    u.viewport.value.set(w, h);
    u.density.value = Math.max(0, Math.min(1, state.density ?? .5));
    u.resonance.value = state.resonance ?? .5;
    u.light.value = .52 + .85 * (state.light ?? .6) + .21 * u.sound.value.w + .30 * u.uPulse.value.w;
    const rate = .18 + .82 * (state.flow ?? .5) + .12 * pace;
    if (!started) u.phase.value = (state.time ?? 0) * rate;
    else u.phase.value += gap * rate;
    started = true;
    camera.aspect = w / h;
    camera.zoom = Math.min(1, camera.aspect) / u.cam.value.z;
    camera.updateProjectionMatrix();
    return u.phase.value;
  }

  function projectRift(tx = 0, ty = 0, tz = 0) {
    if (u.uRift.value.w <= 0.001) {
      u.uRiftWorld.value.set(tx, ty, tz, 1);
      return;
    }
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    u.uRiftRight.value.set(e[0], e[1], e[2]).normalize();
    u.uRiftUp.value.set(e[4], e[5], e[6]).normalize();
    u.uRiftFwd.value.set(e[8], e[9], e[10]).normalize();
    const dx = camera.position.x - tx, dy = camera.position.y - ty, dz = camera.position.z - tz;
    const dist = Math.max(0.5, Math.hypot(dx, dy, dz));
    const m = camera.projectionMatrix.elements;
    const halfW = dist / Math.max(0.05, m[0]);
    const halfH = dist / Math.max(0.05, m[5]);
    const ndcX = u.uRift.value.x * 2 - 1, ndcY = u.uRift.value.y * 2 - 1;
    const r = u.uRiftRight.value, up = u.uRiftUp.value;
    u.uRiftWorld.value.set(
      tx + r.x * ndcX * halfW + up.x * ndcY * halfH,
      ty + r.y * ndcX * halfW + up.y * ndcY * halfH,
      tz + r.z * ndcX * halfW + up.z * ndcY * halfH,
      halfH
    );
  }

  function dispose() {
    scene.clear();
    for (const item of resources) item.dispose();
    resources.clear();
  }

  return { scene, camera, update, projectRift, dispose, draw, u,
    additive: { transparent: true, depthWrite: false, blending: T.AdditiveBlending } };
}

// Unit grids double as ribbons. A real instanced attribute establishes the
// instance capacity, even for shaders needing just a stable numerical seed.
function geometry(T, positions, indices, count = 0) {
  const g = count ? new T.InstancedBufferGeometry() : new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  if (indices) g.setIndex(indices);
  if (count) {
    const seed = new Float32Array(count);
    for (let i = 0; i < count; ++i) seed[i] = i;
    g.setAttribute('serial', new T.InstancedBufferAttribute(seed, 1));
    g.instanceCount = count;
  }
  return g;
}

function grid(T, nx, ny, count = 0) {
  const vertices = [], indices = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      vertices.push(i / nx, j / ny, 0);
      const k = i + j * (nx + 1);
      if (i && j) indices.push(k-nx-2,k-nx-1,k, k-nx-2,k,k-1);
    }
  }
  return geometry(T, vertices, indices, count);
}

function seeds(T, n) {
  const points = new Float32Array(n * 3);
  let seed = 894723;
  for (let i = 0; i < points.length; ++i) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    points[i] = seed / 4294967296;
  }
  return geometry(T, points);
}

const quad = `
out vec2 v;
void main() {
  v = position.xy * 2.0 - 1.0;
  gl_Position = vec4(v, .99999, 1.0);
}
`;
const colorFragment = `
in vec4 tint;
void main() { paint(tint.rgb, tint.a); }
`;
const spark = `
in vec4 tint;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = max(0.0, 1.0-dot(p,p));
  paint(tint.rgb, tint.a*r*r);
}
`;

// Toric Plasma. Shared moving frames keep the eddies, dipoles and jets
// attached to the same tube, including both halves of the linked editions.
const magnet = `
const float lanes = 12.0; // nested field lines per magnetic arcade
void frame(float t, float side, out vec3 center, out vec3 radial, out vec3 up) {
  int m = mode();
  float c = cos(t), s = sin(t);
  radial = vec3(c,0.0,s);
  up = vec3(0,1,0);
  center = a.y * radial;
  if (m == 5) {
    vec2 h = vec2(sin(2.0*t),cos(2.0*t));
    center = .51*a.y*vec3(s+2.0*h.x,-sin(3.0*t),c-2.0*h.y);
    vec3 tangent = normalize(vec3(c+4.0*h.y,-3.0*cos(3.0*t),-s+4.0*h.x));
    radial = normalize(cross(up,tangent));
    up = cross(tangent,radial);
  } else if (m == 6) {
    center.z *= .61;
    radial = normalize(vec3(c,0.0,s/.61));
  } else if (m == 9) {
    center.y = .22*sin(3.0*t+phase*.6);
  }
  float tilt = .10*sin(phase*.31)+.17*cam.w;
  if (m == 1) tilt += side * .76;
  if (m == 3) tilt += .64;
  if (m == 7) tilt += side * .48;
  if (m == 8) tilt += .38;
  mat2 rot = turn(tilt);
  center.yz = rot * center.yz;
  radial.yz = rot * radial.yz;
  up.yz = rot * up.yz;
  if (m == 1 || m == 7) center.x += side * (m == 1 ? .63 : 1.03);
  mat2 spin = turn(.092*phase+.18*brain.x);
  center.xz = spin*center.xz;
  radial.xz = spin*radial.xz;
  up.xz = spin*up.xz;
}
float polarity(float i) { return mod(i,2.0)*2.0-1.0; }
// Temperature order of the reactor: ignition at the feet and in the central
// eye, silk along the arches, a whisper in the outermost loops.
vec3 pearl() { return mix(hot,glow,.70); }
float ignite(float s) {
  float foot = min(s,1.0-s);
  return exp(-13.0*max(0.0,foot-.13))*smoothstep(0.0,.05,foot);
}
float hush(float i, float s) {
  vec2 k = split(i,lanes);
  float si = sin(.16+2.821593*s);
  return 1.0-.78*smoothstep(.42,.90,(.28+.40*hash(k.x)+.025*k.y)*si*si);
}
vec3 field(float i, float s) {
  vec2 k = split(i,lanes);
  float id = k.x, lane = k.y;
  float t = id*golden + .019*(lane-5.5) + .12*phase;
  vec3 C, R, U;
  frame(t,polarity(id),C,R,U);
  float theta = .16 + 2.821593*s;
  float si = sin(theta);
  float mp = melPitch();
  float shell = a.w*(.28+.40*hash(id)+.025*lane)
    *(1.0+.07*sound.y+.20*uSwell+.18*uInstB.y+.15*uInstA.w*(1.0+.80*mp));
  float r = shell * si * si;
  float phi = t*b.x+.41*phase+.035*lane+.33*brain.y+(.18+.55*hash(i+91.0))*(s-.5);
  phi += .30*uInstA.y*sin(2.0*t+uInstPhase.x+.18*lane)
       + .24*uInstA.w*sin(3.0*s+uInstPhase.y+id*.7);
  if (mode()==8) phi = 1.32+.25*sin(phi);
  vec3 direction = R*cos(phi) + U*sin(phi);
  vec3 axis = cross(R,U);
  vec3 p = C + (a.z*(.73+.06*uInstB.y)+r*si)*direction + axis*r*cos(theta)*(1.55+.18*brain.x);
  p += U * (.22*uInstA.w*(.45+mp)*si);
  if (mode()==2) p.y *= .29;
  return p;
}
vec3 current(float i) {
  return mix(mix(hot,cold,step(.57,hash(split(i,lanes).x+7.0))),glow,.18+.30*uPulse.z+.22*uInstA.w*(.5+melPitch()));
}
// Depth cue for the arcades: 0 in front of the ring, 1 well behind it.
float beyond(vec4 v) {
  return smoothstep(-.10,1.05,(viewMatrix[3].z-v.z)/a.y);
}
// Lines behind the reactor turn toward the cold ink and sink into the dark.
vec3 recede(vec3 c, float back) {
  return mix(c,mix(c,cold,.5)*vec3(.58,.78,1.0),back)*mix(1.10,.36,back);
}
// Click-rift 3D plasma singularity: violent outward spiral + equatorial shock-ring rearrangement.
void riftPlasma(inout vec3 p, float seed, float weight, out float rGlow) {
  rGlow = 0.0;
  if (uRift.w <= 0.001) return;
  float rPow = uRift.w, rAge = uRift.z, rSeed = uRiftMeta.x, rShock = uRiftMeta.z, rTear = uRiftMeta.w;
  vec3 rc = uRiftWorld.xyz;
  float sScale = max(1.0, uRiftWorld.w * 0.92);
  float rDir = mod(floor(rSeed), 2.0) < 0.5 ? 1.0 : -1.0;
  // Tilted equatorial plane anchored to the click singularity.
  float tilt = 0.42 * sin(rSeed * 1.37), roll = 0.50 * cos(rSeed * 2.13);
  vec3 ex = uRiftRight * cos(roll) + uRiftUp * sin(roll);
  vec3 ey0 = -uRiftRight * sin(roll) + uRiftUp * cos(roll);
  vec3 ey = ey0 * cos(tilt) + uRiftFwd * sin(tilt);
  vec3 ez = -ey0 * sin(tilt) + uRiftFwd * cos(tilt);
  vec3 d = p - rc;
  float dist = length(d);
  vec3 radDir = dist > 1e-4 ? d / dist : ex;
  vec3 loc = vec3(dot(d, ex), dot(d, ey), dot(d, ez));
  float shockR = rShock * sScale * 1.12;
  float sd = (dist - shockR) / (0.38 * sScale);
  float shell = exp(-(sd * sd)) * rPow * exp(-0.40 * rAge);
  float blast = rPow * smoothstep(0.0, 0.07, rAge) * exp(-1.02 * max(0.0, rAge - 0.14));
  float ringMix = smoothstep(0.18, 0.62, rAge) * (1.0 - smoothstep(2.00, 3.55, rAge))
    * clamp(rPow / 0.95, 0.0, 1.15) * (0.48 + 0.52 * clamp(rTear, 0.0, 1.2));
  ringMix = clamp(ringMix, 0.0, 0.94);
  float snap = smoothstep(1.90, 2.35, rAge) * exp(-1.35 * max(0.0, rAge - 2.20)) * sin(8.5 * (rAge - 2.10)) * rPow;
  float nearWell = exp(-dist / (1.35 * sScale));
  // 1) Violent outward spiral blast around the projected 3D click singularity.
  float swirlA = rDir * (2.6 * blast + 1.7 * shell) * (0.42 + 0.58 * nearWell) * weight;
  vec2 spun = turn(swirlA) * loc.xy;
  vec3 blasted = rc + ex * spun.x + ey * spun.y + ez * loc.z
    + radDir * ((1.05 * blast * (0.35 + 0.65 * nearWell) + 0.72 * shell) * sScale * weight);
  // 2) Shimmering equatorial shock-ring rearrangement before elastic snap-back.
  float ang = atan(loc.y, abs(loc.x) < 1e-5 ? 1e-5 : loc.x) + rDir * (2.1 * rAge + 1.5 * seed);
  float ringR = (0.66 + 0.40 * rTear + 0.18 * sin(3.0 * ang + rSeed + 2.5 * rAge) + 0.22 * (seed - 0.5)) * sScale * 0.74;
  float ringZ = 0.15 * sScale * sin(5.0 * ang - 3.2 * rAge + seed * tau) + 0.14 * loc.z;
  vec3 ringPos = rc + ex * (ringR * cos(ang)) + ey * (ringR * sin(ang)) + ez * ringZ;
  p = mix(blasted, ringPos, clamp(ringMix * weight, 0.0, 0.90)) - radDir * (0.16 * snap * nearWell * weight);
  rGlow = clamp(1.35 * shell + 1.15 * blast * nearWell + 0.95 * ringMix * (0.45 + 0.55 * nearWell), 0.0, 2.2);
}
`;

function plasma(T, { particleScale = 1 } = {}) {
  const s = studio(T, 0, 37);
  const { scene, camera, draw, dispose, u, additive } = s;
  // Vertex budget: the ripples close 13 times around the ring, so 160 segments
  // still give each one twelve. The marbling itself lives in the fragment.
  const skin = grid(T, 160, 40, 2);
  draw(skin, magnet + `
    in float serial;
    out vec2 coords;
    out vec3 N, V;
    out float vRiftGlow;
    void main() {
      float t = position.x*tau, v = position.y*tau;
      vec3 C,R,U;
      frame(t,polarity(serial),C,R,U);
      // A kick lifts the veins; chords widen torus fullness; bass/melody twist surface currents.
      float bassWave = .028*uInstA.y*sin(5.0*t+2.0*v+uInstPhase.x);
      float melWave = .022*uInstA.w*cos(9.0*t-3.0*v-uInstPhase.y);
      float r = a.z * (1.0+.03*uSwell+.065*uInstB.y+(1.0+1.3*uSwell)
        *(.035*sin(7.0*t+3.0*v+phase)+.018*cos(13.0*t-5.0*v-1.3*phase))+bassWave+melWave);
      N = cos(v)*R+sin(v)*U;
      vec3 p = C + N*r;
      if (mode()==2) p.y *= .29;
      float rGlow = 0.0;
      riftPlasma(p, fract(t * 0.15915 + v * 0.37), 0.30, rGlow);
      vRiftGlow = rGlow;
      V = cameraPosition - p;
      coords = vec2(t,v);
      gl_Position = projectionMatrix * viewMatrix * vec4(p,1.0);
    }
  `, `
    in vec2 coords;
    in vec3 N,V;
    in float vRiftGlow;
    void main() {
      float x = coords.x, y = coords.y;
      float z = phase*(.6+.1*brain.z);
      vec3 n = normalize(N), view = normalize(V);
      float facing = abs(dot(n,view)), rim = 1.0-facing;

      // Staggered cells hold one storm each. Its reach ends inside the cell,
      // so the rotated coordinates stay continuous over every boundary.
      vec2 count = vec2(b.z,3.0), radius = a.yz;
      vec2 extent = tau*radius/count;
      float unit = min(extent.x,extent.y);
      vec2 uv = vec2(x,y+.22*sin(5.0*x+.6*z))*count/tau;
      float row = mod(floor(uv.y),3.0);
      uv.x += .37*row;
      float seed = mod(floor(uv.x),b.z)+31.0*row+b.z;
      float power = smoothstep(.28,.5,hash(seed+5.0));
      vec2 center = .39+.22*vec2(hash(seed+11.0),hash(seed+17.0));
      vec2 q = (fract(uv)-center)*extent/unit;
      float d = length(q)/(.27+.11*hash(seed+23.0));
      float pull = max(0.0,1.0-d);
      float spin = hash(seed+2.0)<.5 ? -1.0 : 1.0;
      vec2 bent = turn(spin*power*pull*pull*(8.5+1.2*sin(z+seed)))*q;
      vec2 s = vec2(x,y)+(bent-q)*unit/radius;

      // Marbled streamlines. Integer harmonics close both torus seams.
      float warp = sin(3.0*s.x+2.0*s.y+.5*z)
        +.60*sin(7.0*s.x-3.0*s.y-.7*z+1.4*sin(2.0*s.y+.3*z))
        +.35*sin(13.0*s.x+5.0*s.y+z);
      float wide = 19.0*s.y+4.6*warp, narrow = 53.0*s.y+11.0*warp;
      float broad = .5+.5*sin(4.0*s.y+1.7*warp-.25*z);
      float silk = pow(.5+.5*cos(wide),5.0)*(1.0-smoothstep(1.2,3.0,fwidth(wide)));
      float thread = pow(.5+.5*cos(narrow),3.0)*(1.0-smoothstep(1.2,3.0,fwidth(narrow)));
      vec3 vein = mix(cold,hot,.55*smoothstep(.45,.9,.5+.5*sin(2.0*s.x-s.y+.9*warp)));

      // Dark marble: the grooves stay deep, a slow breath circles the ring.
      vec3 skin = ink*.36+cold*(.004+.024*broad*broad);
      skin += vein*(.16*silk+.09*thread)*(.10+.90*broad*broad)*(.55+.45*light)
        *(1.0+.09*sin(x-.55*phase)+1.15*uPulse.x+.60*uPulse.w+.45*uInstB.y+.35*uInstA.y+.75*vRiftGlow);
      skin *= .36+.64*smoothstep(0.0,1.0,facing);
      float sheen = pow(max(0.0,dot(n,normalize(view+vec3(-.35,.9,.25)))),38.0);
      skin += cold*sheen*(.035+.10*silk);
      // The singularity lights the inner wall. Grazing edges catch the arches.
      float inner = max(0.0,-cos(y));
      skin += glow*inner*inner*(.018+.10*silk)*light*(1.0+.45*uInstB.y);
      float snareArc = uInstA.z*pow(.5+.5*cos(6.0*x-2.0*y+uInstPhase.w),8.0);
      skin += mix(cold,hot,.5+.5*sin(x))*rim*rim*rim*rim*(.22+.55*uPulse.y+.75*uInstA.z+.95*vRiftGlow)
        + glow*snareArc*(.28+.65*silk)*light + mix(cold,glow,.65)*vRiftGlow*(.14+.45*silk+.35*rim*rim)*light;

      float angle = atan(q.y,q.x+.00001);
      float arms = pow(.5+.5*cos(2.0*angle+spin*(7.0*log(d+.07)-1.4*z)),3.0);
      float eye = 1.5*exp(-42.0*d*d)+.62*arms*exp(-3.4*d)+.20*exp(-26.0*abs(d-.40));
      eye *= power*(1.0-smoothstep(.6,1.0,d));
      // Surface storms simmer in color; pearl heat belongs to the central eye.
      vec3 iris = mix(hash(seed+41.0)<.55 ? cold : hot,glow,.50*exp(-6.0*d));
      paint(skin+iris*eye*(.32+.46*resonance)*light*(1.0+.90*uPulse.z+.70*uPulse.w+.65*vRiftGlow),1.0);
    }
  `);

  const strands = grid(T, 44, 1, 384);
  draw(strands, magnet + `
    in float serial;
    out vec4 tint;
    void main() {
      float q = position.x;
      vec3 p = field(serial,q);
      vec3 pNext = field(serial,q+.001);
      float rGlow = 0.0, rGlowN = 0.0;
      float rSeedS = hash(serial + 13.0);
      riftPlasma(p, rSeedS, 0.78, rGlow);
      riftPlasma(pNext, rSeedS, 0.78, rGlowN);
      vec4 v = viewMatrix*vec4(p,1.0);
      vec2 t = (mat3(viewMatrix)*(pNext-p)).xy;
      gl_Position = projectionMatrix*v;
      float weight = hash(serial+5.0), side = polarity(split(serial,lanes).x);
      gl_Position.xy += vec2(-t.y,t.x)/max(.000001,length(t)) *
        (position.y-.5)*(1.55+1.25*step(.82,weight)+.95*rGlow)*gl_Position.w/viewport;
      // Incandescent where a line leaves the skin, with a slow travelling pulse.
      float ember = ignite(q);
      float pulse = pow(.5+.5*sin(tau*(1.5*q-.16*phase*side)+serial*golden),6.0);
      // A finer packet runs the other way, so neighboring lines interfere.
      float counter = ripple(tau*(2.5*q+.27*phase*side)+serial*1.7,9.0);
      float coilArc = uInstA.z*ripple(tau*(2.0*q-.34*uInstPhase.y*side)+serial*1.3,14.0);
      float melGlow = uInstA.w*sin(3.141593*q)*(.65+.60*melPitch());
      float arch = (.07+.17*weight*weight+.10*pulse+.11*counter+.16*melGlow+.24*coilArc+.22*rGlow)*hush(serial,q)
        *smoothstep(0.0,.05,min(q,1.0-q));
      tint = vec4(recede(mix(current(serial),pearl(),clamp(.85*ember+.70*coilArc+.55*rGlow,0.0,1.0)),beyond(v)),
        1.2*(arch*(1.0+1.10*uPulse.x+.50*uPulse.w+.38*uInstB.y+.75*rGlow)+ember*(.20+.10*pulse+.30*uPulse.y+.35*uInstA.z))*light);
    }
  `, colorFragment, additive);

  const particles = seeds(T,20480);
  draw(particles, magnet + `
    out vec4 tint;
    void main() {
      // A few arcades carry most of the matter: filled loops, not even noise.
      // The strands draw 144 to 240 lines, so no grain may ride a line beyond 239.
      float i = floor(pow(position.x,1.6)*239.99);
      float q = fract(position.y + phase*(.084+.093*position.z)*polarity(split(i,lanes).x));
      vec3 p = field(i,q);
      float rare = position.z*position.z*position.z;
      float outerIon = sin(3.141593*q);
      float hatSpark = uInstB.x*pow(.5+.5*sin(29.0*position.x+17.0*position.y+2.2*uInstPhase.w),6.0);
      p += (.005+.055*rare)*(1.0+1.3*uSwell+.35*uInstB.y)*sin(vec3(13,71,35)*position.y+phase+vec3(i));
      float rGlow = 0.0;
      riftPlasma(p, fract(position.x * 7.13 + position.z * 3.71), 0.96, rGlow);
      vec4 v = viewMatrix*vec4(p,1.0);
      gl_Position = projectionMatrix*v;
      gl_PointSize = clamp((.009+.021*rare)*(1.0+.35*uPulse.z+.55*hatSpark*outerIon+.65*rGlow)
        *min(viewport.x,viewport.y)/max(1.0,-v.z),1.25,9.5);
      float ember = ignite(q);
      tint = vec4(recede(mix(mix(current(i),glow,clamp(.20*rare+.60*hatSpark+.55*rGlow,0.0,1.0)),pearl(),clamp(.8*ember+.35*rGlow,0.0,1.0)),beyond(v)),
        1.3*light*(1.0+.90*uPulse.z+.60*uPulse.w+1.35*hatSpark+1.15*rGlow)
          *((.15+.44*rare)*max(outerIon, .55*min(1.0, rGlow))*hush(i,q)+.12*ember));
    }
  `, spark, additive, T.Points);

  // Twelve intersecting, advected sheets integrate each flare's glowing
  // cross-section without a fullscreen volume march. A needle spends them all
  // on one axis. A prominence spends them on four nested loops of three.
  const jets = grid(T, 48, 1, 96);
  draw(jets, magnet + `
    in float serial;
    out vec4 jet;
    flat out vec3 surge; // light envelope, drainage, nesting level
    void main() {
      vec2 k = split(serial,12.0);
      float i = k.x, layer = k.y;
      float q = position.x, x = position.y*2.0-1.0;
      // Two opposing prominences dominate. The others remain slender needles.
      vec2 rank = split(i,max(1.0,floor(b.y*.5)));
      bool major = rank.y<.5, upright = mode()==8;
      float t = tau*i/b.y+.19*phase, side = polarity(i);
      float roll = i*golden+.25*phase+.24*uInstA.y*sin(uInstPhase.x+i);
      float breath = 1.0+.07*sin(phase*2.1+i)+.09*sound.y+.22*uSwell+.15*uInstB.y+.16*uInstA.w*(1.0+.70*melPitch());
      vec3 C,R,U;
      if (major) {
        vec2 nest = split(layer,3.0);
        float level = nest.x/3.0;
        // Rise, hang, drain. Light is exactly zero at the wrap, where the next
        // eruption may choose another spot on the ring.
        float cycle = .062*phase+.5*rank.x+.17, life = fract(cycle);
        float rise = smoothstep(0.0,.34,life), drain = smoothstep(.64,1.0,life);
        surge = vec3(smoothstep(0.0,.15,life)*(1.0-smoothstep(.80,1.0,life)),drain,level);
        side = rank.x<.5 ? -1.0 : 1.0;
        t += 1.4*hash(floor(cycle)+17.0*rank.x);
        // Both feet stand on the tube: the frame travels along it with q.
        float run = 1.5*mix(.46,1.0,level);
        float span = run/(a.y*(mode()==5 ? 2.0 : 1.0));
        frame(t+span*(q-.5),side,C,R,U);
        float angle = upright ? 1.5 : .62+.30*sin(roll)+.18*(level-.5);
        vec3 D = cos(angle)*R+sin(angle)*U, axis = cross(R,U), normal = cross(axis,D);
        float size = (.92+.12*sin(phase*.73+i*2.1))*breath*(mode()==2 ? .50 : .64)
          *mix(.42,1.0,level)*mix(.30,1.0,rise)*(1.0-.16*drain);
        float arc = max(.0001,sin(3.141593*q)), high = a.w*size;
        float reach = high*pow(arc,.8);
        float slope = high*2.513274*cos(3.141593*q)*pow(max(arc,.03),-.2);
        float along = run*(1.0+reach/a.y);
        // The ribbon stays square to its own path, from the feet to the apex.
        vec3 across = normalize(D*along-axis*slope);
        vec3 p = C+D*(a.z*.91+reach);
        p += normal*high*(upright ? .07 : .20)*sin(tau*q);
        p += axis*high*.15*arc*arc*sin(.43*phase+2.0*i);
        p += normal*.030*arc*sin(9.0*q-1.8*phase+2.1*level+i);
        float twist = nest.y*1.047198+2.5*q-.6*phase+level;
        float body = .100*(.26+.74*arc)*mix(.75,1.0,level)+.006;
        p += body*x*(across*cos(twist)+normal*sin(twist));
        if (mode()==2) p.y *= .29;
        float rGlow = 0.0;
        riftPlasma(p, fract(i * 0.37 + level), 0.45, rGlow);
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
      } else {
        surge = vec3(1.0,0.0,0.0);
        frame(t,side,C,R,U);
        // The root stays put. The tip bends away with the square of the length.
        float angle = upright ? 1.5 : .92+.63*sin(roll)+.50*side*q*q;
        vec3 D = cos(angle)*R+sin(angle)*U, axis = cross(R,U), normal = cross(axis,D);
        float reach = a.w*q*(.38+.36*hash(i+3.0))*breath*(mode()==2 ? .5 : .89);
        vec3 p = C+D*(a.z*.91+reach)+axis*q*q*(.21+resonance);
        float twist = layer*golden+4.0*q-phase*2.4;
        float body = .055*(.35+1.9*q)*(1.0-q)+.010;
        p += body*x*(axis*cos(twist)+normal*sin(twist));
        p += .045*q*sin(17.0*q-phase*4.0+i+layer*.35)*normal;
        if (mode()==2) p.y *= .29;
        float rGlow = 0.0;
        riftPlasma(p, fract(i * 0.53 + q), 0.45, rGlow);
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
      }
      jet = vec4(x,q,i,major ? 1.0 : 0.0);
    }
  `, `
    in vec4 jet;
    flat in vec3 surge;
    void main() {
      float w = 1.0-abs(jet.x), q = jet.y, ww = w*w;
      float id = floor(jet.z+.5);
      bool cool = id<.5 || (jet.w<.5 && split(id,2.0).y<.5);
      vec3 tone = cool ? cold : hot;
      float flare = 1.0+.40*uPulse.x+.45*uPulse.y+.30*uPulse.w+.65*uInstA.z+.35*uInstA.w+.30*uInstB.y+.75*uRift.w;
      if (jet.w>.5) {
        // Matter siphons from foot to foot. When the loop dies it runs off the
        // apex first, and the last light goes out in the footpoints.
        float arc = max(0.0,sin(3.141593*q));
        float strand = .64+.36*sin(9.0*jet.x+19.0*q-3.4*phase+2.0*id+4.1*surge.z);
        float level = 1.3*(1.0-surge.y);
        float full = 1.0-smoothstep(level-.30,level,arc);
        float ember = exp(-14.0*min(q,1.0-q));
        float beam = (.050*ww*strand+.130*ww*ww)*(.30+.70*arc)*full+.150*ember*ww;
        vec3 flame = mix(mix(tone,glow,.55*ww*ww),mix(hot,glow,.70),.85*ember);
        paint(flame,beam*surge.x*mix(1.15,.85,surge.z)*light*flare);
      } else {
        // Twelve sheets overlap on the axis, so each one stays faint.
        float left = 1.0-q;
        float strand = .62+.38*sin(11.0*jet.x+9.0*q-6.0*phase+2.0*id);
        float core = ww*ww*left;
        paint(mix(tone,glow,.70*core),(.028*ww*strand+.062*core)*left*left*.7*light*flare);
      }
    }
  `, additive);

  // Instance 0: reactor central galaxy. Instance 1: Click-Rift luminous 3D plasma singularity.
  draw(grid(T,1,1,2), `
    in float serial;
    out vec2 v;
    flat out float isRift;
    void main() {
      v = position.xy*2.0-1.0;
      isRift = serial > .5 ? 1.0 : 0.0;
      if (isRift > .5) {
        if (uRift.w <= 0.001) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        float rSize = max(1.1, uRiftWorld.w * 0.92) * (0.45 + 0.85 * uRiftMeta.w + 0.30 * uRiftMeta.y);
        vec3 worldP = uRiftWorld.xyz + uRiftRight * (v.x * rSize) + uRiftUp * (v.y * rSize);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldP, 1.0);
        return;
      }
      int m = mode();
      float size = m==5 ? .52 : min(1.3,.95*(a.y-a.z));
      size *= 1.0+.09*uSwell+.05*uPulse.z+.06*uPulse.w;
      vec4 p = viewMatrix*vec4(0,0,0,1);
      if (m==1 || m==5 || m==7) p.xy += v*size;
      else {
        // The galaxy lies in the plane of its reactor and shares its tilt.
        vec3 plane = vec3(v.x,0.0,v.y)*size;
        float tilt = .10*sin(phase*.31)+.17*cam.w;
        if (m==3) tilt += .64;
        if (m==8) tilt += .38;
        plane.yz = turn(tilt)*plane.yz;
        p = viewMatrix*vec4(plane,1.0);
      }
      gl_Position = projectionMatrix*p;
    }
  `, `
    in vec2 v;
    flat in float isRift;
    void main() {
      float d = length(v);
      float theta = atan(v.y,v.x+.00001), wind = log(d+.03);
      if (isRift > .5) {
        if (uRift.w <= 0.001) discard;
        float rDir = mod(floor(uRiftMeta.x), 2.0) < 0.5 ? 1.0 : -1.0;
        float swirl = pow(max(0.0, .5 + .5 * cos(3.0 * theta + rDir * (9.5 * wind - 4.8 * uRift.z))), 3.0);
        float dr = d - (0.38 + 0.24 * uRiftMeta.w);
        float ds = d - min(0.95, 0.28 + 0.34 * uRiftMeta.z);
        float ring = exp(-34.0 * dr * dr);
        float shock = exp(-42.0 * ds * ds) * exp(-0.55 * uRift.z);
        float core = exp(-16.0 * d * d) * (0.45 + 0.75 * uRiftMeta.w);
        float body = (core + 0.85 * ring * (0.45 + 0.55 * swirl) + 0.90 * shock + 0.42 * exp(-3.8 * d) * swirl)
          * uRift.w * (1.0 - smoothstep(0.74, 1.0, d));
        vec3 col = mix(mix(cold, hot, 0.35 + 0.55 * swirl), mix(glow, vec3(1.0), 0.45), clamp(core + 0.65 * ring + 0.5 * shock, 0.0, 1.0));
        paint(col, 0.95 * body * light);
        return;
      }
      float arms = pow(.5+.5*cos(2.0*theta+8.5*wind-1.6*phase+.4*brain.w),3.0);
      float threads = pow(.5+.5*cos(9.0*theta+21.0*wind-2.2*phase+1.5*sin(2.0*theta+5.0*wind)),6.0);
      float disc = exp(-4.2*d)*(.03+.60*arms+.46*threads*(.35+arms));
      if (mode()==2) disc = (disc*1.5+.95*exp(-abs(d-.20)*70.0))*smoothstep(.16,.19,d);
      else disc += 1.9*exp(-24.0*d);
      // White heat in the pupil, pearl amber around it, then the cooler arms.
      vec3 heart = mix(hot,glow,.55+.45*exp(-9.0*d));
      vec3 matter = mix(mix(cold,hot,.25+.6*arms),heart,exp(-4.6*d));
      paint(matter,.8*disc*b.w*light*(1.0+.80*uPulse.z+1.0*uPulse.w)*(1.0-smoothstep(.7,1.0,d)));
    }
  `, additive);

  draw(seeds(T,4096), magnet + `
    out vec4 tint;
    void main() {
      float t = position.x*tau/.48+phase*(.25+position.z);
      float r = (.17+position.y*position.y*1.06)*(1.0+.12*uInstB.y);
      float hatTw = uInstB.x*pow(.5+.5*sin(19.0*position.x+31.0*position.y+2.5*uInstPhase.w),5.0);
      vec3 p = vec3(r*cos(t),.05*sin(3.0*t)+.14*(position.z-.5)+.08*uInstA.w*melPitch(),r*sin(t));
      if (position.x>.48) p = (position-.5)*vec3(19,13,9)-vec3(4.5,0,4);
      float rGlow = 0.0;
      riftPlasma(p, position.z, position.x > .48 ? 0.52 : 0.90, rGlow);
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
      gl_PointSize = (1.0+2.8*position.z)*(1.0+.50*hatTw+.55*rGlow);
      // Distant dust stays a whisper behind the orbiting sparks.
      tint = vec4(mix(cold,glow,clamp(position.z+.45*hatTw+.55*rGlow,0.0,1.0)),
        (.28+.26*sin(t*4.0))*light*(1.0+.90*uPulse.z+.50*uPulse.w+1.40*hatTw+1.10*rGlow)*(position.x>.48 ? .5 : 1.0));
    }
  `, spark, additive, T.Points);

  function update(state, w, h, dt) {
    const t = s.update(state,w,h,dt);
    const m = u.a.value.x, cam = u.cam.value;
    skin.instanceCount = m === 1 || m === 7 ? 2 : 1;
    jets.instanceCount = u.b.value.y * 12;
    // Fewer, slightly brighter grains and lines carry the same light. Arcades
    // hold twelve lanes, so they come and go whole.
    particles.setDrawRange(0, Math.min(20480, Math.floor((12288 + 8192*u.density.value)*particleScale)));
    strands.instanceCount = 12 * (12 + Math.floor(8*u.density.value));
    const yaw = cam.x*.65 + .19*Math.sin(.071*t);
    const pitch = (m === 8 ? .94 : .57) + cam.y*.44 + .025*u.brain.value.y;
    const d = m === 7 ? 9.1 : 8.35;
    camera.position.set(d*Math.sin(yaw)*Math.cos(pitch), d*Math.sin(pitch), d*Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(0,0,0);
    s.projectRift(0,0,0);
  }
  return { scene, camera, update, dispose };
}

// Signal Spires. Each tower is (x, crown height, z, width). The same
// coordinates drive masonry, trusses, molecular receivers and cable anchors.
const city = `
uniform vec4 towers[11];
in float serial;
vec3 rod(vec3 from, vec3 to, float width) {
  // Steel never gets thinner than one pixel, so distant filigree does not flicker.
  float pixel = 2.0*max(1.0,cameraPosition.z-from.z)/(projectionMatrix[1][1]*viewport.y);
  width = max(width,pixel);
  vec3 delta = to-from;
  vec3 axis = delta * inversesqrt(max(dot(delta,delta), 1e-10));
  vec3 side = abs(axis.z)>.94 ? vec3(1,0,0) : vec3(0,0,1);
  vec3 x = cross(axis, side);
  x *= inversesqrt(max(dot(x,x), 1e-10));
  vec3 z = cross(x,axis);
  return mix(from,to,position.y+.5)+width*(position.x*x+position.z*z);
}
// Every tower owns a heading and a point where stone hands over to open steel,
// so a skyline shows two faces of each shaft and never repeats one outline.
// Both come from the CPU: stone and steel are separate programs, and a hash
// evaluated twice may not land on the same roof.
uniform vec2 seats[11];
float heading(float id) { return seats[int(id+.5)].x; }
float roofline(float id) { return seats[int(id+.5)].y; }
// The legs lean in along a curve, wide at the shoulders and almost closed on top.
float girth(vec4 tower, float level) {
  return tower.w*(.045+.245*pow(1.0-clamp(level,0.0,1.0),1.7));
}
float storey(vec4 tower, float id, float level) {
  return tower.y*mix(roofline(id)-.02,.955,level);
}
// The open steel winds and unwinds around its mast, most at the top.
float wind(float id, float level) {
  return .75*level*level*sin(.52*phase-.7*id);
}
// Height-register voice per tower (i % 5): 0 bass, 1 chords, 2 melody, 3 snare, 4 hihat.
float towerReg(float id) { return mod(floor(id+.5),5.0); }
float towerVoice(float id) {
  float r = towerReg(id);
  return r<.5 ? uInstA.y : r<1.5 ? uInstB.y : r<2.5 ? uInstA.w : r<3.5 ? uInstA.z : uInstB.x;
}
// The whole skyline breathes in one wave that passes from tower to tower. The
// foundations stand still, everything from the crown up moves as one piece, and
// masonry, steel, receivers and cable anchors all go through this function.
vec3 sway(vec3 p, float id) {
  vec4 t = towers[int(id+.5)];
  float h = clamp((p.y+2.0)/(t.y+2.0),0.0,1.0), hh = h*h;
  float lead = .92*phase-.62*id;
  vec2 drift = vec2(sin(lead)+.34*sin(2.3*phase+1.1*id),.55*cos(.8*lead+.5*id));
  drift += vec2(.18*uInstA.y*sin(uInstPhase.x-.6*id)+.16*uInstB.y*cos(uInstPhase.z+.8*id),
                .14*uInstA.w*sin(uInstPhase.y+.9*id));
  p.xz = t.xz+turn(.13*hh*sin(.74*phase-.5*id)+.08*hh*uInstB.y*sin(uInstPhase.z-.4*id))*(p.xz-t.xz);
  p.xz += drift*hh*(.17+.08*uSwell);
  p.y += .045*hh*sin(1.3*phase-.62*id)+.08*hh*uInstA.w*(.5+melPitch())*sin(uInstPhase.y+.7*id);
  if (mode()==5) p.y += .13*sin(.9*phase+1.7*id); // citadels ride the cloud
  // Click-rift radial gravity-wave lift, tilt, and torsional ripple across every tower.
  if (uRift.w > 0.001) {
    vec2 d2 = t.xz - uRiftWorld.xz;
    float dist = length(d2);
    float sScale = max(2.5, uRiftWorld.w * 1.15);
    float sR = uRiftMeta.z * sScale * 1.25;
    float cs = (dist - sR) / (2.2 + 0.35 * sScale);
    float crest = exp(-(cs * cs)) * uRift.w * exp(-0.36 * uRift.z);
    float reorg = smoothstep(0.14, 0.56, uRift.z) * (1.0 - smoothstep(2.05, 3.60, uRift.z)) * min(1.25, uRift.w);
    vec2 dir = dist > 0.01 ? d2 / dist : vec2(cos(id * 2.39996 + uRiftMeta.x), sin(id * 2.39996 + uRiftMeta.x));
    float twist = hh * (0.52 * crest + 0.30 * reorg * sin(uRift.z * 2.1 + id + uRiftMeta.x)) * (mod(id, 2.0) < 0.5 ? 1.0 : -1.0);
    p.xz = t.xz + turn(twist) * (p.xz - t.xz);
    p.xz += dir * (hh * (1.15 * crest + 0.48 * reorg * sin(uRift.z * 2.3 - dist * 0.42 + uRiftMeta.x)));
    p.y += (0.68 * crest + 0.42 * reorg * (0.5 + 0.5 * cos(dist * 0.55 - uRift.z * 2.6 + id))) * (0.20 + 0.80 * h);
  }
  return p;
}
float riftBeacon(vec3 p, float id) {
  if (uRift.w <= 0.001) return 0.0;
  float dist = length(p - uRiftWorld.xyz);
  float sScale = max(2.5, uRiftWorld.w * 1.15);
  float sR = uRiftMeta.z * sScale * 1.25;
  float cs = (dist - sR) / (2.0 + 0.30 * sScale);
  float crest = exp(-(cs * cs)) * uRift.w * exp(-0.34 * uRift.z);
  float cascade = ripple(tau * (0.38 * p.y - 1.55 * uRift.z + 0.23 * id + 0.11 * uRiftMeta.x), 7.5)
    * uRift.w * (1.0 - smoothstep(2.4, 4.4, uRift.z)) * exp(-0.10 * dist);
  return clamp(1.35 * crest + 0.95 * cascade, 0.0, 2.0);
}
vec3 spoke(vec4 tower, float id) {
  float y = (id+.5)/b.y*2.0-1.0;
  float r = sqrt(max(0.0,1.0-y*y));
  // Even and odd needles belong to two crowns that turn against each other.
  float ang = golden*id+phase*.36*(split(id,2.0).y*2.0-1.0);
  vec3 axis = vec3(cos(ang)*r,y,sin(ang)*r);
  if (mode()==9) axis.y = .8*(1.0-y*y)-.42;
  axis.y += .22*uInstA.w*melPitch();
  float scale = (.29+.44*hash(id+2.0))*(.91+.2*resonance+.1*brain.y+.18*uInstA.w+.12*uInstB.y);
  return tower.xyz+axis*scale*sqrt(tower.w);
}
// Haze gathers with distance and pools around the foundations. Foreground ink
// stays dense while the far towers lift off the ground as ghosts.
float haze(vec3 p) {
  float away = max(0.0,.38-p.z);
  float low = exp(-.34*max(0.0,p.y+1.0));
  return exp(-b.z*away*(.78+.03*away)*1.44*(.88+.60*low)*(1.0+.19*brain.z));
}
// One slow breath (about five seconds) travels from beacon to beacon.
float breath(float id) { return .5+.5*sin(phase*2.9-id*.9); }
// The parchment edition prints one indigo tower and one ochre ghost.
vec3 pigment(float id) {
  if (mode()==0 && id<.5) return cold;
  if (mode()==0 && id>4.5 && id<5.5) return air()*vec3(.7,.33,.1);
  return hot;
}
// By day ink and vermilion receivers alternate. At night all are lit.
vec3 receiver(float id) {
  return mix(pigment(id),glow*light*.92,max(1.0-day(),split(id,2.0).y));
}
// Small molecules orbiting the mast below each crown. Bonds only join atoms of
// equal parity, which share one speed, so no bond ever stretches.
vec3 atom(vec4 t, float k) {
  float side = split(k,2.0).y*2.0-1.0;
  float r = (.20+.42*hash(k+t.w*91.0))*sqrt(t.w);
  float ang = 1.5708*(1.0-side)+.24*k+side*.40*phase;
  return vec3(t.x+cos(ang)*r,t.y*(.72+.027*k)+.14*sin(k*2.4),t.z+sin(ang)*r);
}
`;
// Haze between the viewer and a tower is lit by the low sun. It only shows where
// there is haze to light, and by day it stays under the bloom knee like the sky.
const sunlit = `
vec3 sunlit(vec3 c, float clear) {
  vec2 p = (2.0*gl_FragCoord.xy-viewport)/min(viewport.x,viewport.y);
  float sun = length(p-vec2(-.49+.09*sin(.12*phase),.28));
  vec3 warm = .88*mix(air(),glow,mix(.30,.34,day()))*(1.0+.45*uPulse.w*(1.0-day()));
  return mix(c,warm,(1.0-clear)*(.46*exp(-1.5*sun)+.10*exp(-3.0*max(0.0,p.y+.9))));
}
`;
const sheetFn = `
// Light paper ends at .79 linear (~.90 sRGB), leaving headroom for additive motes below .92 sRGB.
// Night ink is left alone.
vec3 sheet(vec3 c) {
  float paper = day();
  float peak = max(c.r, max(c.g, c.b));
  return c * mix(1.0, min(1.0, .79 / max(peak, 1e-4)), paper);
}
`;
const cityFragment = `
in float fog;
in vec3 color;
${sunlit}
${sheetFn}
void main() { paint(sheet(sunlit(veil(color,fog),fog)),1.0); }
`;

function instancedShape(T, shape, count) {
  const geo = new T.InstancedBufferGeometry().copy(shape);
  shape.dispose();
  const ids = new Float32Array(count);
  for (let i=0; i<count; ++i) ids[i]=i;
  geo.setAttribute('serial', new T.InstancedBufferAttribute(ids,1));
  geo.instanceCount = count;
  return geo;
}

function spires(T) {
  const s = studio(T,1,44);
  const { scene, camera, draw, dispose, u, additive } = s;
  const towers = Array.from({ length: 11 }, () => new T.Vector4());
  u.towers = { value: towers };
  // Heading and roof height per tower, shared by the masonry and the steel on top.
  const seats = Array.from({ length: 11 }, () => new T.Vector2());
  u.seats = { value: seats };
  const fract = x => x-Math.floor(x);
  const grit = n => {
    const x = fract(n*.1031), y = fract(n*.11369), z = fract(n*.13787);
    const d = x*(y+19.19)+y*(z+19.19)+z*(x+19.19);
    return fract((x+y+2*d)*(z+d));
  };
  const roofs = { 2:.64, 3:.82, 5:.68, 6:.40, 7:.36 };
  const box = count => instancedShape(T,new T.BoxGeometry(),count);

  draw(grid(T,1,1),quad,`
    in vec2 v;
    void main() {
      vec2 p = v*viewport/min(viewport.x,viewport.y);
      float y = clamp(.5+.5*v.y,0.0,1.0);
      float grain = hash(dot(floor(gl_FragCoord.xy),vec2(.031,19.37)))-.5;
      float sun = length(p-vec2(-.49+.09*sin(.12*phase),.28));
      float bright = day();
      // Night skies fall away to a deep zenith, paper skies only cool a little.
      vec3 sky = air()*(1.0-mix(.52,.11,bright)*y*y);
      sky += mix(ink,glow,.32)*mix(1.0,.4,bright)
           * (.19*exp(-2.2*sun)+mix(.32,.12,bright)*exp(-6.0*abs(y-.27)))
           * (1.0+(.30*uPulse.x+.95*uPulse.w)*(1.0-.75*bright));
      // Warm air: the horizon takes the color of the lamp, more so on the sun side.
      vec3 warm = .9*mix(air(),glow,.36);
      sky = mix(sky,warm,mix(.20,.34,bright)*exp(-3.4*abs(y-.24))*(.45+.55*exp(-.9*sun)));
      // Slow shafts fan out from the sun. Seamless: both waves close on a full turn.
      vec2 away = p-vec2(-.49+.09*sin(.12*phase),.28);
      float ray = atan(away.y,abs(away.x)<1e-6?1e-6:away.x);
      float shafts = (.5+.5*sin(9.0*ray+.11*phase))*(.5+.5*sin(16.0*ray-.07*phase));
      sky += warm*shafts*mix(.085*(1.0+1.2*uPulse.z+1.2*uPulse.w),.045,bright)*smoothstep(.05,.45,sun)*exp(-1.15*sun);
      // Broad washes and a soft deckle keep the parchment from reading flat.
      if (mode()==0) sky *= 1.0-.045*smoothstep(.7,1.9,length(p))
        +.012*sin(2.3*p.x+1.7*sin(1.9*p.y))*sin(3.1*p.y+p.x);
      if (mode()==2 || mode()==6) {
        float disk = 1.0-smoothstep(.34,.343,sun);
        sky += glow*.39*exp(-abs(sun-.34)*18.0);
        sky = mix(sky,mode()==6 ? hot : glow,disk);
      }
      if (mode()==7) {
        vec2 line = abs(fract(p*12.0)-.5);
        sky += cold*.045*(1.0-smoothstep(.0,.028,min(line.x,line.y)));
      }
      if (mode()==9) sky += cold*.27*exp(-8.0*abs(p.y-.38-.19*sin(3.0*p.x+.16*phase)));
      if (uRift.w > 0.001) {
        vec2 rp = (uRift.xy * 2.0 - 1.0) * viewport / min(viewport.x, viewport.y);
        float rd = length(p - rp);
        float dr = rd - 0.85 * uRiftMeta.z;
        float rRing = exp(-16.0 * dr * dr) * uRift.w * exp(-0.45 * uRift.z);
        float rCore = exp(-4.5 * rd * rd) * uRift.w * uRiftMeta.w;
        sky += mix(cold, glow, 0.55) * (0.28 * rRing + 0.16 * rCore) * mix(1.0, 0.25, bright);
      }
      // Leave headroom for the fine dust layer and 8-bit rounding.
      sky = max(sky+grain*.009,vec3(0.0));
      paint(sky*min(1.0,.78/max(.001,max(sky.r,max(sky.g,sky.b)))),1.0);
    }
  `,{ depthWrite:false }).renderOrder = -10;

  // Eight setbacks, projecting cornices, vertical illuminated sign panels, and one
  // solid slab across the roof that carries all four legs of the steel.
  const buildings = box(11*20);
  draw(buildings,city+`
    out vec3 facade; // place on the wall, and resting height in the world
    flat out vec2 ribs; // fins on this wall, tower
    out vec4 details;
    out vec3 body;
    out float vRiftCascade;
    void main() {
      vec2 part = split(serial,20.0);
      float n = part.y, floorId = mod(n,8.0);
      vec4 t = towers[int(part.x)];
      body = pigment(part.x);
      float roof = t.y*roofline(part.x);
      float bottom = mode()==5 ? roof-t.y*.16 : -2.0;
      float stepH = (roof-bottom)/8.0;
      // Tapered shaft with a gentle swell. The last tier is as wide as the steel above it.
      float w = t.w*(mode()==3 ? 1.12-.035*floorId
        : .60+.56*pow(1.0-floorId/7.0,1.35)+.07*(hash(floorId*7.1+part.x*3.3)-.5));
      vec3 size = vec3(w,stepH,w*.86);
      vec3 origin = vec3(t.x,bottom+stepH*(floorId+.5),t.z);
      float kind = 0.0;
      // Extend the foundation past the lower edge even in portrait.
      if (n==0.0 && mode()!=5) {
        size.y += 40.0;
        origin.y -= 20.0;
      }
      if (n==7.0) {
        // The penthouse overlaps the tier below and reaches into the steel footing.
        size = vec3(t.w*.64,stepH*1.10+t.y*.013,t.w*.60);
        origin.y = roof-.55*stepH;
      }
      if (n>=8.0 && n<16.0) {
        kind = 1.0;
        size *= mode()==2 ? vec3(1.62,.095,1.58) : vec3(1.10,.040,1.10);
        origin.y += .46*stepH;
      } else if (n>18.5) {
        // The legs stand .29 of the width from the axis, wider than the last tier is
        // deep. The slab reaches past them and swallows their feet.
        kind = 1.0;
        size = vec3(t.w*.68,t.y*.052,t.w*.68);
        origin = vec3(t.x,roof-t.y*.014,t.z);
      } else if (n>=16.0) {
        kind = 2.0;
        float j = n-16.0;
        size = vec3(t.w*.115,stepH*1.5,.06);
        origin = vec3(t.x+t.w*(j==1.0 ? -.36 : .33),roof-stepH*(1.21+j*1.87),t.z+t.w*(.35+.075*j));
      }
      vec3 p = origin+size*position;
      vec3 side = normal;
      mat2 facing = turn(heading(part.x));
      p.xz = t.xz+facing*(p.xz-t.xz);
      side.xz = facing*side.xz;
      facade = vec3(uv,p.y);
      ribs = vec2(max(5.0,floor(w*17.0+.5)),part.x);
      p = sway(p,part.x);
      vRiftCascade = riftBeacon(p, part.x);
      details = vec4(part.x*19.0+n,kind,haze(p),dot(side,vec3(-.42,.70,.30)));
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
    }
  `,sunlit+sheetFn+`
    in vec3 facade;
    flat in vec2 ribs;
    in vec4 details;
    in vec3 body;
    in float vRiftCascade;
    void main() {
      // The interpolated block id is rounded before it seeds any hash.
      float block = floor(details.x+.5);
      // Louvres run around the shaft, fins run up it. Both fade to an even tone
      // before they go subpixel, so a distant wall never crawls.
      float rise = facade.z, louvre = rise*11.0, bay = facade.x*ribs.x;
      float louvrePx = max(.002,fwidth(louvre)), bayPx = max(.002,fwidth(bay));
      vec2 wallPx = max(fwidth(facade.xy),vec2(.001));
      float row = floor(louvre), fin = floor(bay+.5);
      // The sun side takes a warm wash, the far side keeps its ink.
      float lit = max(0.0,details.w);
      vec3 col = body*(1.0+.8*details.w)+cold*(.025+.05*details.w)
        + mix(cold,glow,.45)*lit*lit*mix(.17,.10,day());
      // Paper-colored lamps by day, mixed neon and warm interiors by night.
      vec3 cream = mix(ink,vec3(1.0,.88,.62),.65);
      vec3 lamp = mix(mix(cold,glow,.30+.5*hash(row*.37+block*7.3)),cream,day());
      if (details.y<.5 && details.w<.6) {
        // Broad bands of light climb the tower, finer ones sink through them, and
        // each tower follows its neighbor, so the wave crosses the whole skyline.
        float surge = ripple(tau*(.36*rise-.62*phase+.17*ribs.y),3.6);
        float counter = ripple(tau*(.95*rise+.40*phase-.31*ribs.y),11.0);
        // Rows take turns: one answers the kick, one the snare, one the air.
        float hit = ignition(split(row+50.0,3.0).y);
        float reg = mod(floor(ribs.y+.5),5.0);
        float voice = reg<.5 ? uInstA.y : reg<1.5 ? uInstB.y : reg<2.5 ? uInstA.w : reg<3.5 ? uInstA.z : uInstB.x;
        // Every slat is lit over a length that breathes. Adjacent rows follow the
        // same two waves, which draws travelling hourglass figures on the wall.
        float reach = .34+.34*sin(.47*row-1.5*phase+ribs.y)+.24*sin(.19*row+.9*phase+2.1*ribs.y);
        reach = reach*(.62+.85*density)+.22*hit+.20*voice+.05*sound.z+.04*brain.x+.35*vRiftCascade;
        float away = 2.0*abs(facade.x-.5-.15*sin(.31*row+.7*phase+ribs.y));
        float awake = 1.0-smoothstep(reach-.12,reach+.06,away);
        float slat = 1.0-smoothstep(.17-louvrePx,.17+louvrePx,abs(fract(louvre)-.5));
        slat = mix(slat,.34,smoothstep(.45,1.0,louvrePx));
        col = mix(col,lamp*light*(.42+.80*surge+.45*counter
          +(.75*hit+.55*voice+.35*uInstB.y+.80*uPulse.w+.95*vRiftCascade)*(1.0-.6*day())),awake*slat*(.30+.62*surge+.20*counter+.45*min(1.0,vRiftCascade)));
        // Filigree: hairline fins, each with its own light packet on the way up.
        float seed = hash(fin*3.1+block*1.7);
        float hair = (1.0-smoothstep(.040,.040+1.3*bayPx,abs(fract(bay+.5)-.5)))
          *(1.0-smoothstep(.35,.85,bayPx));
        float packet = ripple(tau*(.55*rise-(.38+.34*seed)*phase+seed),mix(20.0,9.0,min(1.0,max(uPulse.z,uInstB.x))));
        col = mix(col,mix(lamp*.55,glow*(1.0+.70*uPulse.z+.65*uInstB.x+.85*vRiftCascade),packet)*light,hair*(.16+.80*packet));
        // Dimensional beacon cascade band across every facade slat (capped via sheet()).
        float riftBand = vRiftCascade * (.35 + .65 * slat);
        col = mix(col, mix(glow, lamp, .35 * day()) * light * (1.05 + .65 * vRiftCascade), clamp(.62 * riftBand, 0.0, .86));
      } else if (details.y>1.5) {
        // Two opposing strands and their rungs scroll up every board.
        float swing = .31*sin(tau*(1.5*facade.y-.46*phase)+block);
        float strand = min(abs(facade.x-.5-swing),abs(facade.x-.5+swing));
        float marks = 1.0-smoothstep(.035,.035+1.5*wallPx.x+4.0*wallPx.y,strand);
        float rung = abs(fract(facade.y*16.0-1.1*phase)-.5);
        marks = max(marks,(1.0-smoothstep(.10,.10+24.0*wallPx.y,rung))*step(abs(facade.x-.5),abs(swing))*.65);
        vec2 edge = min(facade.xy,1.0-facade.xy);
        marks *= step(.12,edge.x)*step(.03,edge.y);
        float frame = max(1.0-step(.07,edge.x),1.0-step(.016,edge.y));
        // Ink boards with burning strands alternate with burning boards.
        float solid = step(.5,hash(block+3.0));
        vec3 fire = glow*light*(1.0+.80*uPulse.y+.70*uInstA.z+.40*uInstA.w+.50*uPulse.w+.90*vRiftCascade);
        col =mix(mix(body*.6,fire*.9,solid),mix(fire,cream*light,solid),max(marks,frame));
      } else if (vRiftCascade > 0.001) {
        col = mix(col, glow * light * (1.0 + .5 * vRiftCascade), clamp(.48 * vRiftCascade, 0.0, .75));
      }
      paint(sheet(sunlit(veil(col,details.z),details.z)),1.0);
    }
  `);

  // Fourteen tiers of four legs, four diagonals and four rings, then mast and yards.
  const lattice = box(11*174);
  draw(lattice,city+`
    out vec3 color;
    out float fog;
    vec3 corner(vec4 t,float id,float j,float level) {
      float r = girth(t,level);
      vec2 offset = turn(j*1.57079633+heading(id)+wind(id,level))*vec2(r,r);
      return vec3(t.x+offset.x,storey(t,id,level),t.z+offset.y);
    }
    void main() {
      vec2 part = split(serial,174.0);
      vec4 t = towers[int(part.x)];
      float n = part.y, j = split(n,4.0).y;
      vec2 brace = split(n,12.0);
      float band = brace.x, kind = split(brace.y,4.0).x;
      // Alternate tiers brace the other way, which draws a zigzag up each face.
      float flip = split(band,2.0).y*step(.5,kind)*(1.0-step(1.5,kind));
      vec3 start = corner(t,part.x,j+flip,band/14.0);
      vec3 end = corner(t,part.x,j+step(.5,kind)-flip,(band+1.0-step(1.5,kind))/14.0);
      float w = (kind==0.0 ? .019 : .0085)*mix(1.25,.70,band/14.0)*sqrt(max(t.w,.5));
      // Heavier feet where the steel enters the roof slab.
      if (band<.5 && kind<.5) w *= 1.55;
      if (n>=168.0) {
        start = t.xyz;
        end = start-vec3(0,t.y*.30,0);
        w = .030;
        if (n>168.0) {
          start.y *= .80+.036*(n-169.0);
          // Yards shorten toward the crown. Each turns against the one below it.
          float tier = n-169.0, reach = t.w*(.40-.055*tier);
          float way = split(tier,2.0).y*2.0-1.0;
          vec2 yard = turn(heading(part.x)+way*phase*(.34+.06*tier))*vec2(reach,0.0);
          end = start + vec3(yard.x,0,yard.y);
          start.xz -= yard;
          w = .015;
        }
      }
      vec3 p = rod(start,end,w);
      // The waves of the wall below run on into the steel: one broad crest going
      // up, one narrow crest coming down, spread over the four sides of the mast.
      float tv = towerVoice(part.x);
      float shimmer = ripple(tau*(.36*p.y-.62*phase+.17*part.x),5.0)
        +.7*ripple(tau*(.80*p.y+.47*phase+.25*j),14.0)
        +.55*uInstB.x*ripple(tau*(1.4*p.y-.60*uInstPhase.w+.25*j),10.0);
      p = sway(p,part.x);
      float rb = riftBeacon(p, part.x);
      fog = haze(p);
      // Night masts need a trace of reflected light to separate from the sky.
      // On a drop the whole skeleton glows, by night only.
      color = pigment(part.x) + cold*mix(.17,.036,day())
        + mix(cold,glow,.5)*(1.0-day())*(.12*uPulse.x+.24*uInstB.y+.22*tv+.42*uPulse.w+.55*rb);
      color = mix(color,glow*light*(.72+.50*uPulse.y+.55*tv+.80*rb),min(.90,(shimmer+rb*.85)*mix(.46,.34,day())*(1.0+.8*uPulse.y+.65*uInstA.z)));
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
    }
  `,cityFragment);

  // Vertical aerials stand in rings of eight on three platforms. Ink at the foot,
  // light at the tip, and the light climbs from ring to ring.
  const aerials = box(11*24);
  draw(aerials,city+`
    out vec3 color;
    out float fog;
    void main() {
      vec2 part = split(serial,24.0), ring = split(part.y,8.0);
      vec4 t = towers[int(part.x)];
      float level = ring.x<.5 ? .015 : ring.x<1.5 ? .43 : .74;
      float ang = heading(part.x)+ring.y*.78539816;
      // The lowest ring stands on the roof slab, the upper two on their platforms.
      bool rooftop = ring.x<.5;
      // The two upper platforms revolve in opposite directions.
      if (!rooftop) ang += wind(part.x,level)+phase*(ring.x<1.5 ? .30 : -.44);
      float r = rooftop ? t.w*.30 : girth(t,level)*1.42+.045*sqrt(t.w);
      float foot = rooftop ? t.y*(roofline(part.x)+.006) : storey(t,part.x,level);
      vec3 start = vec3(t.x+cos(ang)*r,foot,t.z+sin(ang)*r);
      float tall = (.17+.38*hash(serial+5.0))*sqrt(t.w)*(1.25-.45*level);
      // Each ring has its own voice. A hit thickens the rod and runs light down to
      // its foot, which also reads by day, where brightness itself is capped.
      float hit = max(ignition(ring.x), rooftop ? uInstA.z : ring.x<1.5 ? uInstA.w : uInstB.x);
      tall *= 1.0 + (rooftop ? .18*uInstA.z : .22*uInstA.w*(.6+melPitch()));
      vec3 bend = tall*.16*vec3(sin(2.1*phase+ang),0.0,cos(1.7*phase+ang));
      vec3 p = sway(rod(start,start+vec3(0,tall,0)+bend,.0095*(1.0+.9*hit)),part.x);
      float tip = max(smoothstep(-.35,.5,position.y),.80*hit);
      color = mix(pigment(part.x)+cold*.05,
        glow*light*(.80+.34*breath(ring.x*1.6+part.x)+.90*hit+.65*uInstA.z*(rooftop ? 1.0 : .35)+.60*uPulse.w),tip*mix(1.0,.82,day()));
      fog = pow(haze(p),mix(1.0,.55,tip));
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
    }
  `,cityFragment);

  const antennae = box(11*36);
  draw(antennae,city+`
    out vec3 color;
    out float fog;
    void main() {
      vec2 part = split(serial,b.y);
      vec4 t = towers[int(part.x)];
      vec3 p = sway(rod(t.xyz,spoke(t,part.y),.0075),part.x);
      // Light sweeps around the crown like the beam of a lighthouse.
      float hatBeam = uInstB.x*ripple(golden*part.y-2.2*uInstPhase.w+part.x*1.3,6.0)*(position.y+.5);
      float beam = ripple(golden*part.y-1.6*phase+part.x,4.0)*(position.y+.5);
      color = mix(receiver(part.x),glow*light*(1.0+.60*uPulse.z+.85*uInstB.x+.45*uInstA.w),min(1.0,.75*beam+.85*hatBeam));
      fog = haze(t.xyz);
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
    }
  `,cityFragment);

  // Nine floating rings per spire. Four are yantra figures in tiers (triangle,
  // square, hexagon, dodecagon), five are orbits. Neighbors always counter-rotate.
  const halos = grid(T,48,1,11*9);
  draw(halos,city+`
    out vec3 color;
    out float fog;
    vec3 orbit(vec4 t,float id,float k,float way,float q) {
      float ang = tau*q, size = sqrt(t.w);
      vec3 p;
      if (k<3.5) {
        float sides = k<.5 ? 3.0 : k<1.5 ? 4.0 : k<2.5 ? 6.0 : 12.0;
        float wedge = tau/sides;
        float open = 1.0+.10*sin(1.1*phase+1.3*k+id)+.14*uSwell+.14*uInstB.y+.10*uInstA.y;
        float r = (.80-.16*k)*size*open*cos(.5*wedge)/cos(mod(ang,wedge)-.5*wedge);
        ang += way*phase*(.42+.11*k);
        p = vec3(cos(ang)*r,(-.42+.36*k)*size*open,sin(ang)*r);
      } else {
        float r = (.52+.095*(k-4.0))*size*(1.0+.06*sin(.9*phase+k)+.10*uSwell+.12*uInstA.w);
        p = vec3(cos(ang),0.0,sin(ang))*r;
        p.xy = turn(.62*k+way*phase*(.24+.045*k))*p.xy;
        p.xz = turn(id-way*phase*.27)*p.xz;
      }
      return t.xyz+p;
    }
    void main() {
      vec2 part = split(serial,9.0);
      vec4 t = towers[int(part.x)];
      float k = part.y, way = split(k,2.0).y*2.0-1.0, q = position.x;
      float hit = ignition(split(k,3.0).y);
      vec3 p = sway(orbit(t,part.x,k,way,q),part.x);
      vec3 ahead = orbit(t,part.x,k,way,q+.004)-orbit(t,part.x,k,way,q-.004);
      vec2 tangent = (mat3(viewMatrix)*ahead).xy;
      float packet = ripple(tau*(2.0*q-way*.45*phase)+part.x+k,mix(8.0,4.0,hit));
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
      gl_Position.xy += (position.y-.5)*vec2(-tangent.y,tangent.x)/max(.00001,length(tangent))
        *gl_Position.w*(k<3.5 ? 2.5 : 1.7)*(1.0+.9*packet)/viewport;
      vec3 rest = mix(pigment(part.x)+cold*.30*(1.0-day()),receiver(part.x),.42);
      color = mix(rest,glow*light*(1.0+.70*hit+.40*uPulse.w),.90*packet);
      fog = mix(haze(t.xyz),sqrt(haze(t.xyz)),packet);
    }
  `,cityFragment);

  // Eight bonds reach out from the mast, four more close the molecules.
  const bonds = box(11*12);
  draw(bonds,city+`
    out vec3 color;
    out float fog;
    void main() {
      vec2 part = split(serial,12.0);
      vec4 t = towers[int(part.x)];
      float k = part.y;
      vec3 start = k<7.5 ? vec3(t.x,t.y*(.70+.027*k),t.z) : atom(t,k-8.0);
      vec3 p = sway(rod(start,atom(t,k<7.5 ? k : k-6.0),.008),part.x);
      color = receiver(part.x);
      fog = haze(t.xyz);
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
    }
  `,cityFragment);
  const atoms = instancedShape(T,new T.SphereGeometry(1,10,8),11*8);
  draw(atoms,city+`
    out vec3 color;
    out float fog;
    void main() {
      vec2 part = split(serial,8.0);
      vec4 t = towers[int(part.x)];
      float size = hash(serial+3.0);
      float swell = breath(part.x+.35*part.y);
      float family = split(part.y,3.0).y, hit = ignition(family);
      vec3 p = sway(atom(t,part.y),part.x)+position*(.022+.062*size*size*size)*(.94+.12*swell+.35*hit);
      color = family<.5 ? glow*light*(.84+.28*swell) : receiver(part.x);
      color = mix(color,glow*light*(1.0+.60*hit),.85*hit);
      fog = sqrt(haze(t.xyz));
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
    }
  `,cityFragment);

  const nodes = instancedShape(T,new T.SphereGeometry(1,12,8),11*37);
  draw(nodes,city+`
    out vec3 color;
    out float fog;
    void main() {
      vec2 part = split(serial,b.y+1.0);
      vec4 t = towers[int(part.x)];
      float i = part.y;
      bool hub = i>b.y-.5;
      vec3 p = hub ? t.xyz : spoke(t,i);
      float beat = .5+.5*sin(length(t.xyz-p)*12.0-phase*3.0);
      float swell = breath(part.x);
      float beacon = hub ? uInstA.z*(towerReg(part.x)>2.5 && towerReg(part.x)<3.5 ? 1.2 : .65) : uInstB.x;
      p = sway(p,part.x);
      float rb = riftBeacon(p, part.x);
      p += position*(hub ? .070+.010*swell+.030*uSwell+.028*beacon+.045*rb : (.012+.024*hash(i+1.0))*(1.0+.45*uPulse.z+.50*uInstB.x+.55*rb));
      fog = sqrt(haze(t.xyz));
      // A pulse leaves the hub and reaches every fifth tip as an ember.
      color = receiver(part.x);
      if (!hub && split(i,5.0).y<.5) color = mix(color,glow*light*(1.15+.70*uPulse.y+.85*uInstA.z+.90*rb),min(1.0,.35+.65*beat+.25*sound.w+.50*uPulse.y+.60*uInstA.z+.70*rb));
      else color = mix(color,glow*light,min(1.0,hub ? .60*uPulse.x+.75*beacon+.85*rb : .55*uPulse.z+.65*uInstB.x+.65*rb));
      color *= (.90+.12*normal.y)*(hub ? .88+.24*swell+.50*uPulse.x+.65*beacon+.50*uPulse.w+.65*rb : 1.0);
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
    }
  `,cityFragment);

  // Eight cables per gap. The anchors sway with their towers, the span between
  // them carries two standing waves that vanish at both ends.
  const spans = grid(T, 64, 1, 80);
  draw(spans,city+`
    out vec4 wire; // place, haze, two seeds
    flat out float hit;
    vec3 spanA, spanB;
    float spanD, spanS, spanX;
    vec3 cable(float q) {
      vec3 p = mix(spanA,spanB,q);
      p.y = spanA.y+spanS*(cosh((q*spanD-spanX)/spanS)-cosh(spanX/spanS));
      vec2 axis = (spanB.xz-spanA.xz)/spanD;
      float give = (.5+resonance)*(1.0+.9*uSwell)*min(1.0,.4*spanD);
      p.y += give*(.105*sin(tau*q)*cos(1.9*phase+serial)
        +.055*sin(9.42477796*q)*cos(3.1*phase+1.7*serial));
      p.xz += vec2(-axis.y,axis.x)*sin(3.14159265*q)*(.050+.04*resonance)
        *(1.0+1.2*uSwell)*sin(1.7*phase+3.0*q+serial);
      return p;
    }
    void main() {
      vec2 part = split(serial,8.0);
      int i = int(part.x);
      float lane = part.y, q = position.x;
      spanA = towers[i].xyz;
      spanB = towers[i+1].xyz;
      spanA.y *= .91-.034*lane;
      spanB.y *= .91-.034*lane;
      spanA = sway(spanA,part.x);
      spanB = sway(spanB,part.x+1.0);
      spanD = max(.01,length(spanB.xz-spanA.xz));
      spanS = spanD*b.x*(.81+.055*lane-.022*sound.y);
      spanX = .5*spanD-spanS*asinh((spanB.y-spanA.y)/(2.0*spanS*sinh(.5*spanD/spanS)));
      vec3 p = cable(q);
      vec2 tangent = (mat3(viewMatrix)*(cable(q+.004)-cable(q-.004))).xy;
      wire = vec4(q,haze(p),hash(serial),hash(serial+4.0));
      hit = ignition(split(lane,3.0).y);
      // A hit thickens the cable where the message is, it never moves the message.
      float bulge = ripple(tau*(2.0*q-phase*(.30+.14*wire.w)-wire.z),7.0);
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
      gl_Position.xy += (position.y-.5)*vec2(-tangent.y,tangent.x)/max(.00001,length(tangent))
        *gl_Position.w*(lane<.5 ? 2.9 : 1.65)*(1.0+(.35+1.1*hit)*bulge)/viewport;
    }
  `,sunlit+sheetFn+`
    in vec4 wire;
    flat in float hit;
    void main() {
      float q = wire.x, blur = fwidth(q)*24.0;
      // Fine packets race both ways. Where they meet, both light up.
      float go = ripple(tau*(2.0*q-phase*(.30+.14*wire.w)-wire.z),mix(70.0,22.0,hit));
      float back = ripple(tau*(3.0*q+phase*(.25+.12*wire.z)+wire.w),mix(110.0,34.0,hit));
      float hatSig = uInstB.x*ripple(tau*(4.0*q-.55*uInstPhase.w+wire.z),18.0);
      float beads = (.5+.5*cos(tau*24.0*q)*cos(2.4*phase+tau*wire.z))*(1.0-smoothstep(.25,.6,blur));
      float pulse = min(1.0,go+.85*back+.75*hatSig+.5*beads*(go+back));
      vec3 color = mix(mix(hot,mix(cold,glow,.3),.38),hot,day());
      color = mix(color,mix(cold,glow,.45)*light,.30*beads*(1.0-.7*day()));
      color = mix(color,glow*light*(1.05+.80*hit+.65*uInstB.x+.50*uPulse.w),pulse*mix(.95,.85,day()));
      float fog = mix(wire.y,sqrt(wire.y),pulse);
      paint(sheet(sunlit(veil(color,fog),fog)),1.0);
    }
  `);

  const signals = instancedShape(T,new T.SphereGeometry(1,20,14),11*12);
  draw(signals,city+`
    out vec3 color;
    out float fog;
    void main() {
      vec4 t = towers[int(split(serial,12.0).x)];
      float q = fract(hash(serial)+phase*(.060+.034*hash(serial+31.0)));
      float ang = serial*golden+q*5.0*(split(serial,2.0).y*2.0-1.0);
      vec3 center = t.xyz + vec3(cos(ang)*(.41+q),t.y*(q-.43),sin(ang));
      // Many embers, few lanterns. Nearly flat, like discs of printed ink.
      float size = hash(serial+11.0);
      float swell = breath(serial*1.7);
      float radius = (.022+.125*size*size*size)*sin(q*3.141593)*(.94+.12*swell+.30*uPulse.z);
      vec3 p = center+position*radius;
      color = mix(glow,vec3(1.0,.62,.30),.16*max(0.0,normal.y))*light
        *(.90+.26*swell+.60*uPulse.z+.60*uPulse.w);
      fog = pow(haze(p),.36);
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
    }
  `,cityFragment);

  // Filaments of warm air climb between the towers. Plain blending instead of
  // additive light, so on paper they are thin ink and never lift the sheet.
  draw(grid(T,56,1,44),city+`
    out vec4 thread; // across, height, haze, seed
    vec3 plume(float q,float seed) {
      vec3 p = vec3((hash(serial+41.0)-.5)*17.0,-1.4+q*(5.5+5.5*seed),-1.2-9.0*hash(serial+67.0));
      p.x += q*(.62*sin(3.1*q-.9*phase+tau*seed)+.17*sin(11.0*q-2.3*phase+9.0*seed))
        *(1.0+.35*uSwell);
      p.z += .30*q*cos(4.0*q-.7*phase+tau*seed);
      return p;
    }
    void main() {
      float q = position.x, seed = hash(serial+53.0);
      vec3 p = plume(q,seed);
      vec2 tangent = (mat3(viewMatrix)*(plume(q+.004,seed)-plume(q-.004,seed))).xy;
      thread = vec4(2.0*position.y-1.0,q,sqrt(haze(p)),seed);
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
      gl_Position.xy += (position.y-.5)*vec2(-tangent.y,tangent.x)/max(.00001,length(tangent))
        *gl_Position.w*(4.2+3.0*uPulse.z)/viewport;
    }
  `,sheetFn+`
    in vec4 thread;
    void main() {
      float q = thread.y, core = 1.0-abs(thread.x);
      float climb = ripple(tau*(1.5*q-.44*phase-thread.w),7.0)
        +.6*ripple(tau*(4.0*q-.71*phase+3.0*thread.w),16.0);
      vec3 c = mix(mix(cold,glow,.35+.55*thread.w),mix(hot,glow,step(.5,thread.w)),day());
      float alpha = core*core*sin(3.14159265*clamp(q,0.0,1.0))*thread.z
        *(.07+.42*climb*(1.0+.90*uPulse.z)+.18*uPulse.w);
      paint(sheet(c*light),min(.80,alpha));
    }
  `,{ transparent:true, depthWrite:false });

  draw(seeds(T,4096),`
    out vec4 tint;
    void main() {
      float q = fract(position.y+phase*(mode()==1 ? -.58 : .034));
      vec3 p = vec3((position.x-.5)*21.0,q*14.0-1.0,position.z*15.0-12.0);
      // Motes wander on the warm air. They fade in and out at the ends of their climb.
      float idle = mode()==1 ? 0.0 : 1.0;
      p.x += idle*.42*sin(phase*.13+position.z*17.0+q*5.0);
      float rBoost = 0.0;
      if (uRift.w > 0.001) {
        vec3 d = p - uRiftWorld.xyz;
        float dist = length(d);
        float sR = uRiftMeta.z * max(2.5, uRiftWorld.w * 1.15) * 1.25;
        float cs = (dist - sR) / 3.2;
        float crest = exp(-(cs * cs)) * uRift.w * exp(-0.40 * uRift.z);
        p.y += 1.6 * crest;
        p.xz = uRiftWorld.xz + turn(0.75 * crest * (mod(floor(uRiftMeta.x), 2.0) < 0.5 ? 1.0 : -1.0)) * (p.xz - uRiftWorld.xz);
        rBoost = crest;
      }
      gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
      gl_PointSize = mode()==1 ? 9.0 : (1.2+position.z*2.2+.9*rBoost)*max(1.0,viewport.y/1080.0);
      float mote = mix(.20,.004,day())*smoothstep(0.0,.12,q)*(1.0-smoothstep(.75,1.0,q))
        *(.55+.45*sin(phase*.7+position.x*61.0));
      tint = vec4(mix(cold,glow,.35+.65*position.z),
        (mode()==9 ? .48 : mode()==1 ? .17 : mote)*(1.0+(.90*uPulse.z+1.20*rBoost)*(1.0-day())));
    }
  `,`
    in vec4 tint;
    void main() {
      vec2 p = gl_PointCoord-.5;
      if (mode()==1) p.x = (p.x+.18*p.y)*8.0;
      paint(tint.rgb,tint.a*max(0.0,1.0-4.0*dot(p,p)));
    }
  `,additive,T.Points);

  function update(state,w,h,dt) {
    const time = s.update(state,w,h,dt);
    const a = u.a.value, b = u.b.value, cam = u.cam.value;
    const iA = u.uInstA.value, iB = u.uInstB.value, iP = u.uInstPhase.value;
    const bass = iA.y, snare = iA.z, mel = iA.w, hat = iB.x, chord = iB.y;
    const pitchD = (iB.z - .45) * Math.min(1, mel * 2 + iB.w);
    const m = a.x, n = a.y;
    // Set camera first so projectRift resolves the exact 3D click point before tower rearrangement.
    camera.position.set(.45*Math.sin(time*.084)+.66*Math.sin(cam.x)+.21*cam.w,
      2.15+b.w+.49*cam.y,10.8);
    camera.lookAt(.15,4.7+.26*cam.y,-2.8);
    s.projectRift(.15,4.7+.26*cam.y,-2.8);
    const rAge = u.uRift.value.z, rPow = u.uRift.value.w;
    const rSeed = u.uRiftMeta.value.x, rShock = u.uRiftMeta.value.z;
    const rw = u.uRiftWorld.value;
    const rScale = Math.max(2.5, rw.w * 1.15);
    const rShockWorld = rShock * rScale * 1.25;
    const rWaveDecay = rPow > 0.001 ? rPow * Math.exp(-0.36 * rAge) : 0;
    const rReorg = rPow > 0.001
      ? ease3(clamp01((rAge - 0.14) / 0.42, 0, 1)) * (1 - ease3(clamp01((rAge - 2.05) / 1.55, 0, 1))) * Math.min(1.25, rPow)
      : 0;
    for (let i=0; i<n; i++) {
      const q = i/(n-1), edge = Math.abs(q*2-1);
      const noise = .5+.5*Math.sin(i*21.23+1.3);
      let x = -6.7+13.4*q, y = 2.97+noise*2.32+2.11*q*q*q*q;
      let z = -2.5-3.1*(1+Math.cos(i*17.6)), width = .66+noise*.58;
      if (m===0) {
        // One slender transmitter left of center, an ochre answer on the right,
        // and a receding chorus between them.
        x = -6.9+13.8*q; y = 3.5+1.9*noise; z = -4.2-6.4*noise; width = .62+.34*noise;
        if (i===2) { x=-2.25; y=6.5; z=-.2; width=1.42; }
        if (i===5) { x=4.35; y=6.05; z=-2.7; width=1.12; }
      }
      if (m===1) { z=-12+edge*12; y+=edge*2.41; x*=.75; }
      if (m===2) { z=-6+5*q; y+=1.3+1.48*(i%2); }
      if (m===3) { x*=.84; z=-.34-1.1*(i%3)*3; y+=1.76; }
      if (m===4 && (i===1 || i===3)) { z=.1; x*=.78; y=5.94; width=1.31; }
      if (m===5) { y+=1.4+1.82*Math.sin(i*3.68); z=-.3-i%3*3.1; }
      if (m===6) { y+=.63; z=-1.52*noise; }
      if (m===7) { z=-3*noise; width*=1.33; y+=1.33; }
      if (m===8) { y=8.4-4.47*q+noise; z=-11*q; x*=.74; }
      if (m===9) { y=5.87+1.76*noise; z=-2.4-3.1*(i%2); width*=1.59; }
      // Register-separated architectural response (i % 5):
      // 0 bass foundation, 1 chords mid, 2 melody+pitch central spire, 3 snare beacon, 4 hihat signal.
      const reg = i % 5;
      if (reg === 0) {
        y *= 1 + .085 * bass * (.65 + .35 * Math.sin(iP.x + i));
        width *= 1 + .055 * bass;
      } else if (reg === 1) {
        y *= 1 + .09 * chord * (.65 + .35 * Math.sin(iP.z + i * 1.1));
        width *= 1 + .04 * chord;
      } else if (reg === 2) {
        y *= 1 + .13 * mel * (.72 + .65 * pitchD) * (.70 + .30 * Math.sin(iP.y + i));
      } else if (reg === 3) {
        y *= 1 + .065 * snare;
      } else {
        y *= 1 + .07 * hat * (.60 + .40 * Math.sin(iP.w + i * 1.7));
      }
      let head = (grit(i*5.3+m*1.7+2)-.5)*1.15;
      if (rPow > 0.001) {
        const dx = x - rw.x, dz = z - rw.z;
        const dist = Math.hypot(dx, 0.55 * dz);
        const wave = Math.exp(-Math.pow((dist - rShockWorld) / (2.2 + 0.35 * rScale), 2)) * rWaveDecay;
        const dirX = dist > 0.01 ? dx / dist : Math.cos(i * 2.39996 + rSeed);
        const dirZ = dist > 0.01 ? dz / dist : Math.sin(i * 2.39996 + rSeed);
        const near = Math.exp(-dist * 0.16);
        y *= 1 + 0.34 * wave + 0.22 * rReorg * Math.sin(rSeed + i * 1.37 + rAge * 1.8);
        x += dirX * (1.35 * wave + 0.95 * rReorg * near) + Math.sin(rSeed * 0.7 + i * 1.9 + rAge * 1.4) * 0.55 * rReorg;
        z += dirZ * (0.90 * wave + 0.65 * rReorg * near);
        head += (0.95 * wave + 0.72 * rReorg * Math.sin(rSeed + i * 2.1 + rAge * 1.5)) * (i % 2 ? 1 : -1);
      }
      towers[i].set(x,y*a.z,z,width*a.w);
      seats[i].set(head, roofs[m] ?? .44+.17*grit(i*3.7+m));
    }
    buildings.instanceCount = 20*n;
    lattice.instanceCount = 174*n;
    aerials.instanceCount = 24*n;
    antennae.instanceCount = b.y*n;
    bonds.instanceCount = 12*n;
    atoms.instanceCount = 8*n;
    nodes.instanceCount = (b.y+1)*n;
    signals.instanceCount = 12*n;
    halos.instanceCount = 9*n;
    spans.instanceCount = (n-1)*8;
  }
  return { scene, camera, update, dispose };
}

// Murmuration. The projected portal stays centered while the perspective
// camera travels through the flock. The terrain has its own shallow depth.
const portal = `
float shape(vec2 p) { return mode()==7 ? max(abs(p.x),abs(p.y)) : length(p); }
vec2 aperture() {
  return b.x*min(viewport.x,viewport.y)/viewport / cam.z;
}
float ridge(float x, float depth) {
  float slope = .2+.032*sin(phase*.12)+.05*brain.z;
  return -.14 + slope*x - .17*x*x + .046*sin(5.0*x+depth*4.0)
       + .015*sin(12.0*x-depth*6.0)-depth*.89 + depth*.11*cos(4.0*x+depth*7.0);
}
`;
const clipPortal = `
in vec2 v;
in vec4 tint;
void main() {
  float r = shape(v);
  if (r>.982) discard;
  paint(tint.rgb,tint.a*(1.0-smoothstep(.90,.982,r)));
}
`;

function flock(T) {
  const s = studio(T,2,39);
  const { scene, camera, draw, dispose, u } = s;
  // Three triangles per articulated wing, two for the tapered body.
  const wings = [
    -.085,-.39,0, .085,-.39,0, .085,.32,0, -.085,.32,0,
    -.47,.03,0, -1,.37,0, -.55,-.28,0,
     .47,.03,0,  1,.37,0,  .55,-.28,0,
  ], faces = [0,1,2, 0,2,3, 0,3,4, 0,4,6, 6,4,5, 1,7,2, 1,9,7, 7,9,8];
  const birds = geometry(T, wings, faces, 18000);

  draw(birds,`
    in float serial;
    out vec4 tint;
    void main() {
      float id = serial+1.0;
      float seed = hash(id), speed = hash(id+120.0);
      // Birds fly in single file. The pitch of the spiral decides how many
      // files share one arm, so gaps along and across the flow stay alike.
      float files = max(2.0,floor(230.0/(a.z*sqrt(1.0+a.w*a.w))+.5));
      vec2 rank = split(serial,a.z*files), wing = split(rank.y,files);
      float arm = wing.x;
      float direction = mode()==3 && arm<.5 ? -1.0 : 1.0;
      // Speed belongs to the file: neighbors never collide or drift apart.
      float s = fract((rank.x+hash(rank.y+29.0)+.24*(seed-.5))*a.z*files/a.y
                      -direction*phase*(.010+.003*hash(rank.y+120.0)));
      // Five density waves per arm, slanted over its files. The warp has slope
      // 1+.62*cos, so it stays monotone: crests hold about four times the birds
      // of the troughs, yet nobody overtakes. It fixes both ends of the arm, and
      // the waves drift with the birds, slowly enough that none ever backs up.
      float beat = tau*5.0*s+direction*.10*phase-2.1*arm-2.6*wing.y/files;
      float rest = direction*.10*phase-2.1*arm-2.6*wing.y/files;
      // A kick packs the crests tighter. At .88 the warp is still monotone.
      s = clamp(s+(.62+.26*uSwell)/(tau*5.0)*(sin(beat)-sin(rest)),0.0,1.0);
      float crest = .5-.5*cos(beat), surge = sin(beat+.9);
      // Log radius in the image plane, scaled back to physical tunnel depth.
      float q = pow(s,.82);
      float z = -b.y*pow(max(0.0,1.0-q),1.45);
      float logR = q*log(2.42/b.x);
      float radius = b.x*exp(logR)*(6.4-z)*.35412;
      // Each crest swells into a slim lens, each trough draws the stream in.
      // Color reads the resting spread, so no bird changes plumage on a beat.
      float streamGrp = mod(arm,3.0);
      float mp = melPitch();
      float spread = ((wing.y+.5)/files-.5)*(.70+.24*density)*mix(.92,1.07,crest);
      // Chords tighten flock cohesion into sweeping harmonic ribbons.
      float scatter = spread*(1.0+uSwell*mix(-.16,.15,crest)-.20*uInstB.y*(1.0-crest));
      float theta = tau*(arm+scatter)/a.z + a.w*logR
                  + direction*phase*.12 + .003*sin(id*golden) + .08*brain.x;
      theta += (.028+.038*resonance)*sin(logR*6.0+arm+phase*.51);
      // Harmonic sub-streams: bassline low thermal flow, chords wide sweep, melody soaring turns.
      float bassThermal = (streamGrp<.5 ? 1.0 : .45)*uInstA.y*sin(2.0*theta+uInstPhase.x);
      theta += .14*bassThermal + .15*uInstB.y*sin(uInstPhase.z+.55*arm)
             + .16*uInstA.w*sin(logR*3.0+uInstPhase.y+1.3*arm);
      float wave = sin(2.0*theta+3.0*q+phase*.37);
      if (mode()==1) theta += .33*sin(4.0*logR+arm*2.0+phase*.6);
      if (mode()==2) z += 1.1*wave;
      if (mode()==3) { theta += direction*.27*brain.y; z += direction*.72; }
      if (mode()==4) radius *= 1.0+.08*sin(theta*5.0);
      if (mode()==5) theta += .23*wave;
      if (mode()==6) {
        q = sqrt(id/a.y);
        z = -b.y*(1.0-q);
        theta = id*golden+phase*.105+a.w*q;
        radius = (.14+q*1.72)*(6.4-z)*.35412;
        // The golden angle stays pure. Only light and scale travel through it.
        wave = sin(13.0*q-.50*phase);
        surge = sin(13.0*q-.50*phase+.9);
      }
      if (mode()==7) radius /= max(abs(cos(theta)),abs(sin(theta)));
      if (mode()==8) theta += q*q*.41*sin(id*24.0+phase*.6);
      vec3 radial = vec3(cos(theta),sin(theta),0);
      float drift = .17*wave+.10*(speed-.5)+.12*bassThermal;
      vec3 center = radius*radial*(1.0-drift/(6.4-z));
      center.z = z+drift;
      // Melody + melodyPitch lift sub-streams in graceful vertical altitude swoops.
      float melLift = (streamGrp>1.5 ? 1.0 : .55)*uInstA.w;
      center.y += (.24*melLift*(.35+1.15*mp)+.13*melLift*sin(3.0*q-uInstPhase.y+arm))*(1.0-.35*q);
      if (mode()==5) center.y += .14*sin(center.x*3.1+phase);
      if (mode()==9) center.y *= .73;
      vec3 forward = direction*normalize(vec3(radial.x-a.w*radial.y,radial.y+a.w*radial.x,.38));
      float rGlow = 0.0, rBank = 0.0, rFlap = 0.0;
      if (uRift.w > 0.001) {
        float rPow = uRift.w, rAge = uRift.z, rSeed = uRiftMeta.x, rShock = uRiftMeta.z, rTear = uRiftMeta.w;
        float rDir = mod(floor(rSeed), 2.0) < 0.5 ? 1.0 : -1.0;
        vec2 ndc = uRift.xy * 2.0 - 1.0;
        float depth = max(1.0, 6.4 - center.z);
        float scaleY = depth / max(0.1, projectionMatrix[1][1]);
        float scaleX = depth / max(0.1, projectionMatrix[0][0]);
        vec3 riftAtZ = cameraPosition - uRiftFwd * depth + uRiftRight * (ndc.x * scaleX) + uRiftUp * (ndc.y * scaleY);
        vec3 diff = center - riftAtZ;
        vec2 d2 = vec2(dot(diff, uRiftRight), dot(diff, uRiftUp));
        float rn = length(d2) / max(0.2, scaleY);
        vec2 dir2 = length(d2) > 1e-4 ? d2 / length(d2) : vec2(cos(id * golden), sin(id * golden));
        float blast = rPow * smoothstep(0.0, 0.07, rAge) * exp(-1.15 * max(0.0, rAge - 0.14));
        float sd = (rn - rShock * 0.85) / 0.28;
        float shock = exp(-(sd * sd)) * rPow * exp(-0.42 * rAge);
        float vortexMix = smoothstep(0.18, 0.66, rAge) * (1.0 - smoothstep(1.95, 3.55, rAge))
          * clamp(rPow / 0.95, 0.0, 1.15) * (0.46 + 0.54 * clamp(rTear, 0.0, 1.2));
        vortexMix = clamp(vortexMix, 0.0, 0.92);
        // 1) Explosive radial parting around the click portal ray.
        float cavity = exp(-rn * rn * 2.1);
        vec3 parted = center + (uRiftRight * dir2.x + uRiftUp * dir2.y) * ((0.85 * blast * (0.35 + 0.65 * cavity) + 0.42 * shock) * scaleY)
          + uRiftFwd * (0.55 * shock * sin(theta + rSeed));
        // 2) Massive swirling 3D orbital vortex ring around the portal.
        float zRing = -1.7 + 1.85 * sin(2.0 * theta + rSeed + 1.3 * rAge) * (0.35 + 0.65 * seed);
        float depthMid = max(1.0, 6.4 - zRing);
        float sMidY = depthMid / max(0.1, projectionMatrix[1][1]);
        float sMidX = depthMid / max(0.1, projectionMatrix[0][0]);
        vec3 riftMid = cameraPosition - uRiftFwd * depthMid + uRiftRight * (ndc.x * sMidX) + uRiftUp * (ndc.y * sMidY);
        float oAng = atan(d2.y, abs(d2.x) < 1e-5 ? 1e-5 : d2.x) + rDir * (2.5 * rAge + 1.5 * seed + 0.6 * q);
        float ringR = (0.44 + 0.28 * rTear + 0.56 * fract(seed * 7.3) + 0.08 * sin(5.0 * oAng - 3.0 * rAge)) * sMidY;
        vec3 ringPos = riftMid + uRiftRight * (ringR * cos(oAng)) + uRiftUp * (ringR * sin(oAng));
        center = mix(parted, ringPos, vortexMix);
        // 3) Freshly angled flock trajectory during graceful re-formation.
        float reform = smoothstep(1.35, 2.25, rAge) * rPow;
        center.xy = turn(reform * 0.42 * sin(rSeed * 2.1)) * center.xy;
        vec3 orbFwd = rDir * (-sin(oAng) * uRiftRight + cos(oAng) * uRiftUp) + 0.22 * uRiftFwd * cos(2.0 * oAng);
        vec3 blendedFwd = mix(forward, orbFwd, vortexMix);
        forward = blendedFwd * inversesqrt(max(dot(blendedFwd, blendedFwd), 1e-8));
        rBank = rDir * (1.25 * vortexMix + 1.35 * shock);
        rFlap = 0.55 * (blast + vortexMix);
        rGlow = clamp(1.15 * shock + 0.72 * vortexMix * exp(-abs(rn - 0.52) * 2.4) + 0.75 * blast * cavity, 0.0, 2.0);
      }
      vec3 span = cross(forward,vec3(0,0,1));
      span = span * inversesqrt(max(dot(span,span), 1e-8));
      vec3 normal = cross(span,forward);
      // Whole bands roll together; snare snaps synchronized banking maneuvers.
      float bank = .52*wave+.66*surge+.22*sin(id*golden+phase)+.13*cam.w
                 + .72*uInstA.z*cos(3.0*q-.5*uInstPhase.w+1.7*arm) + rBank;
      span = cos(bank)*span+sin(bank)*normal;
      float flap = sin(id*golden+phase*(4.1+2.3*speed)*b.w+.30*sound.y*sin(13.0*q-phase))*(1.0+.26*uInstA.z+rFlap);
      float tip = abs(position.x);
      vec3 local = span*position.x + forward*(position.y+.22*flap*tip)
                 + normal*(.43*flap*tip);
      // Sized in the image plane, so deep birds remain legible silhouettes.
      float size = (.0095+.0165*q)*(1.0-z/6.4)*(.82+.36*hash(id+37.0))*(.81+.38*density);
      size *= smoothstep(0.0,.03,q)*(1.0-smoothstep(.97,1.0,q));
      size *= 1.0+uSwell*(.04+.16*crest)+.08*uInstB.y+.22*rGlow;
      if (mode()==6) size *= 1.0+.20*surge;
      gl_Position = projectionMatrix*viewMatrix*vec4(center+size*local,1.0);
      // Whole currents turn color. Only their borders dissolve bird by bird.
      // The warm share swells toward the collar and thins along the outer arms.
      float collar = exp(-34.0*q*q), outer = smoothstep(.22,.62,q);
      float amber = step(.42,sin(arm*2.51+.65*wave+.25)+.55*spread+.40*(seed-.5)
                            +1.1*collar-.34*outer);
      if (mode()==3) amber = arm;
      amber = max(amber,step(q+.05*(seed-.5),.075)); // halo around the aperture
      vec3 feather = mix(hot,cold,amber);
      // Twilight follows the screen itself, so every aspect ratio gets corners.
      float dusk = smoothstep(.80,1.42,length(gl_Position.xy/gl_Position.w));
      feather = mix(feather,hot,.40*dusk);
      // Backs catch the light on one side of the roll, bellies go dark on the other.
      float turned = smoothstep(-.80,.85,sin(1.35*bank));
      float lit = (.70+.34*seed)*mix(.34,1.22,turned)*(.92+.10*cos(bank+flap*.33));
      lit *= (1.0+.40*collar+.16*outer*(1.0-amber))*mix(1.0,.24,dusk);
      // Waves of shimmer run outward over the wings; hihat sparkles wingtips.
      float shimmer = pow(.5+.5*sin(11.0*q-1.7*phase+2.1*arm),4.0);
      float tipGlint = uInstB.x*tip*pow(.5+.5*sin(17.0*q-2.4*uInstPhase.w+3.1*arm+id*.13),5.0);
      lit *= 1.0+.95*uPulse.z*shimmer+.45*uPulse.x*crest+.30*uPulse.w+.32*uInstB.y+1.45*tipGlint+.45*uInstA.z*turned+.36*rGlow;
      tint = vec4(mix(feather,glow,clamp(.07*speed*speed+.18*exp(-20.0*q)+.50*uPulse.z*shimmer+.75*tipGlint+.24*rGlow,0.0,1.0))*lit*light,1.0);
    }
  `,colorFragment);

  // All overlays are transparent, so renderOrder alone decides.
  const overlay = { depthTest:false, depthWrite:false, transparent:true };
  draw(grid(T,1,1),portal+`
    out vec2 v;
    void main() {
      v = (position.xy*2.0-1.0)*1.30; // room for the halo outside the rim
      gl_Position = vec4(v*aperture(),0,1);
    }
  `,portal+`
    in vec2 v;
    void main() {
      float r = shape(v), feather = max(.045,2.0*fwidth(r));
      float n = a.x, h = v.y-ridge(v.x,0.0); // height above the front crest
      int m = mode();

      // The vision: a sky that glows at the horizon and goes dark overhead.
      float low = exp(-3.0*max(h,0.0));
      vec3 dawn = mix(mix(hot,cold,.55),glow,.22);
      vec3 sky = ink*.35+mix(hot,dawn,low)*(.008+.105*low);

      // One low sun or crescent moon, always beside the figure.
      bool sun = m==1 || m==3 || m==6 || m==8 || m==9;
      float flank = hash(n+3.0)<.5 ? -1.0 : 1.0;
      float size = .095+.045*hash(n+19.0);
      vec2 seat = vec2(flank*(.44+.14*hash(n+7.0)),0.0);
      seat.y = ridge(seat.x,0.0)+.25+.08*hash(n+13.0);
      vec2 o = v-seat;
      float d = length(o)-size, soft = max(.005,fwidth(d));
      float phaseOfMoon = smoothstep(-.03,.05,length(o+size*vec2(.55*flank,-.35))-size*.95);
      float shade = sun ? mix(.62,1.0,smoothstep(-size,size,o.y)) : mix(.14,1.0,phaseOfMoon);
      vec3 orb = sun ? mix(cold,glow,.35) : mix(glow,vec3(1.0),.25);
      sky += orb*(.055+.11*uPulse.y+.13*uPulse.w)*exp(-(7.5-2.5*uPulse.w)*max(d,0.0));
      sky = mix(sky,orb*shade*(sun ? .46 : .38)*(1.0+.55*uPulse.y+.50*uPulse.w),1.0-smoothstep(-soft,soft,d));

      // Three ranges of hills, far to near, each standing in its own mist.
      for (int j=0; j<3; j++) {
        float f = float(2-j);
        float top = .055+.075*f+.032*sin(3.1*v.x+2.3*f+1.7*n)+.013*sin(7.3*v.x-1.9*f+.10*phase);
        float edge = .008+.010*f;
        vec3 mist = mix(ink*.30+hot*.006,dawn*(.030+.020*f),.35+.65*smoothstep(0.0,.11,top-h));
        sky = mix(sky,mist,(1.0-smoothstep(-edge,edge,h-top))*(.93-.16*f));
      }
      vec3 ground = ink*.35+hot*.010*exp(-7.0*dot(v-vec2(0,.12),v-vec2(0,.12)));
      vec3 view = mix(ground,sky*light,smoothstep(-.010,.015,h));
      view *= 1.0-.55*smoothstep(.55,1.0,r);

      // The rim streams with the vortex: bright on one flank, almost out on the
      // other. Whole harmonics of the angle keep the ring free of a seam.
      float angle = atan(v.y,v.x+.00001), e = r-1.0;
      float whirl = .5+.5*sin(angle+.23*phase+.7);
      float comb = .5+.5*sin(3.0*angle+.41*phase+1.3*sin(angle+.17*phase));
      float flow = .10+.66*whirl*whirl+.24*comb*comb*comb;
      vec3 gleam = mix(cold,glow,.35+.40*comb)*flow*light*(1.0+1.30*uPulse.y+.70*uInstA.z+.45*uInstA.w+.35*uInstB.y+.80*uPulse.w+.85*uRift.w);
      float crease = (e+.030)/.020;
      view += gleam*(.50*exp(-crease*crease)+.07*exp(9.0*min(e,0.0)));

      float body = 1.0-smoothstep(1.0-feather,1.0+.3*feather,r);
      float halo = (1.0-body)*.42*(1.0+.70*uPulse.y+.60*uPulse.w+.75*uRift.w)*flow*exp(-13.0*max(e,0.0))*(1.0-smoothstep(1.14,1.28,r));
      float cover = body+halo;
      paint((view*body+gleam*.55*halo)/max(cover,.0001),cover);
    }
  `,overlay).renderOrder = 1;

  // Separate projected strips at increasing depths with a common circular clip.
  draw(grid(T,160,1,26),portal+`
    in float serial;
    out vec2 v;
    out vec4 tint;
    void main() {
      float z = serial/25.0;
      float x = 2.64*position.x-1.32;
      vec3 p = vec3(x,ridge(x,z),-.37*z+.086*x*sin(cam.w));
      float w = 1.0-.54*p.z;
      v = p.xy/w;
      vec2 extent = aperture();
      v.y += (position.y-.5)*(serial<.5 ? 3.4 : 2.1)/(viewport.y*extent.y);
      gl_Position = vec4(v*extent*w,0,w);
      // The crest carries the light. Lower contours sink into the void.
      // Every fifth line is an index contour, brightest below the figure.
      vec3 contour = mix(glow,hot,smoothstep(0.0,.16,z));
      float index = split(serial,5.0).y<.5 ? 1.0 : 0.0;
      float focus = exp(-3.2*x*x);
      tint = vec4(mix(contour,glow,.14*index)*light*(1.05-.58*z)*(.74+.36*focus+.12*index)*(1.0+.55*uPulse.x+.35*uInstA.y+.25*uInstB.y),
        serial<.5 ? 1.0 : .88-.42*z);
    }
  `,portal+clipPortal,overlay).renderOrder = 2;

  // Signed distances in ridge coordinates keep the tiny figures sharp at
  // changing viewport sizes. The observer's feet are fixed on ridge(0,0).
  draw(grid(T,1,1),portal+`
    out vec2 p;
    void main() {
      p = (position.xy-.5)*vec2(.88,.77)+vec2(0,.27);
      gl_Position = vec4((p+vec2(0,ridge(0.0,0.0)))*aperture(),0,1);
    }
  `,`
    in vec2 p;
    float segment(vec2 q,vec2 x,vec2 y) {
      vec2 d = y-x;
      return length(q-x-d*clamp(dot(q-x,d)/max(dot(d,d),.00001),0.0,1.0));
    }
    float walker(vec2 q) {
      q.x = abs(q.x);
      float head = length(q-vec2(0,.275))-.031;
      float coat = segment(q,vec2(0,.117),vec2(0,.214))-.028;
      float arm = segment(q,vec2(.019,.22),vec2(.047,.132))-.011;
      float leg = segment(q,vec2(.012,.116),vec2(.028,.003))-.011;
      return min(min(head,coat),min(arm,leg));
    }
    void main() {
      int icon = int(b.z+.5);
      vec2 q = vec2(abs(p.x),p.y);
      float d = walker(q);
      if (icon==1 || icon==2) {
        float wing = icon==1 ? .28+q.x*.65 : .41-q.x*.42;
        d = max(abs(q.y-wing)-.066+.2*q.x,q.x-.32);
        d = min(d,segment(q,vec2(0,.14),vec2(.0,.385))-.019);
      }
      if (icon==3) {
        d = min(segment(q,vec2(.15,0),vec2(.15,.43))-.022,
            min(max(abs(q.y-.41-.39*q.x*q.x)-.026,q.x-.26),max(abs(q.y-.32)-.013,q.x-.21)));
      }
      if (icon==4) {
        d = min(max(q.x-.013,abs(q.y-.23)-.23),
                max(q.x-.17+.29*q.y+.031*fract(q.y*9.0),.09-q.y));
      }
      if (icon==5) {
        d = max(length(q-vec2(0,.27))-.264,.32-length(q-vec2(0,.39)));
        d = min(d,max(q.x-.012,abs(q.y-.19)-.145));
      }
      if (icon==6) d = length(q-vec2(0,.22))-.07;
      if (icon==7) d = max(q.x-.093,abs(q.y-.24)-.24);
      if (icon==8) {
        q.y = abs(q.y-.25);
        d = min(length(q)-.057,abs(length(q+vec2(0,.31))-.45)-.011);
      }
      if (icon==9) {
        float x = p.x<0.0 ? -.103 : .103;
        d = walker((p-vec2(x,.43*x))*(p.x<0.0 ? 1.15 : 1.39));
      }
      float aa = max(.001,fwidth(p.y)*.62);
      float mask = 1.0-smoothstep(-aa,aa,d);
      // Crisp figure, thin aura: the eye lands here before anything else.
      // Light settles from the crown toward the feet.
      float crown = mix(1.10,1.38,smoothstep(0.0,.30,p.y));
      paint(mix(mix(hot,glow,.45),glow,mask)*light*crown,max(mask,(.18+.24*uPulse.y)*exp(-30.0*max(0.0,d))));
    }
  `,overlay).renderOrder = 3;

  // A few birds leave the vortex and cross in front of the portal, so the disc
  // hangs inside the flock instead of on top of it. They fly well before the
  // stream, in three loose groups, along a shallow arc above the figure.
  draw(geometry(T, wings, faces, 240),`
    in float serial;
    out vec4 tint;
    void main() {
      float id = serial+1.0;
      float seed = hash(id+301.0), speed = hash(id+421.0), lane = hash(id+541.0);
      float direction = mode()==3 && lane<.5 ? -1.0 : 1.0;
      float group = floor(3.0*hash(id+661.0));
      float s = fract((group+.62*seed)/3.0+.031*phase);
      float x = 3.4*s-1.7;
      float sway = 2.2*x-.50*phase+4.0*lane;
      float y = b.x*(.35+.95*lane+.16*sin(sway)+.18*uInstA.w*(.4+melPitch()))-.16*x*x;
      float slope = b.x*.35*cos(sway)-.32*x;
      // The crossing leans slowly, always in the sense of the vortex.
      float lean = .34*sin(.07*phase)+.08*brain.x+.12*uInstB.y*sin(uInstPhase.z);
      vec2 along = vec2(cos(lean),sin(lean)), up = vec2(-along.y,along.x);
      vec2 place = along*direction*x+up*y, course = along*direction+up*slope;
      float z = .8+1.4*speed+.22*sin(1.7*x+.30*phase);
      vec3 center = vec3(place*(6.4-z)*.35412,z);
      // The wings are swept, so the model flies toward its own negative y.
      vec3 forward = -normalize(vec3(course,.22));
      float rGlow = 0.0, rBank = 0.0;
      if (uRift.w > 0.001) {
        float rPow = uRift.w, rAge = uRift.z, rSeed = uRiftMeta.x, rShock = uRiftMeta.z, rTear = uRiftMeta.w;
        float rDir = mod(floor(rSeed), 2.0) < 0.5 ? 1.0 : -1.0;
        vec2 ndc = uRift.xy * 2.0 - 1.0;
        float depth = max(1.0, 6.4 - center.z);
        float sY = depth / max(0.1, projectionMatrix[1][1]);
        float sX = depth / max(0.1, projectionMatrix[0][0]);
        vec3 riftAtZ = cameraPosition - uRiftFwd * depth + uRiftRight * (ndc.x * sX) + uRiftUp * (ndc.y * sY);
        vec3 diff = center - riftAtZ;
        vec2 d2 = vec2(dot(diff, uRiftRight), dot(diff, uRiftUp));
        float rn = length(d2) / max(0.2, sY);
        vec2 dir2 = length(d2) > 1e-4 ? d2 / length(d2) : vec2(cos(id * golden), sin(id * golden));
        float blast = rPow * smoothstep(0.0, 0.07, rAge) * exp(-1.15 * max(0.0, rAge - 0.14));
        float sd = (rn - rShock * 0.85) / 0.30;
        float shock = exp(-(sd * sd)) * rPow * exp(-0.42 * rAge);
        float vortexMix = clamp(smoothstep(0.18, 0.66, rAge) * (1.0 - smoothstep(1.95, 3.55, rAge)) * min(1.1, rPow) * (0.45 + 0.55 * rTear), 0.0, 0.88);
        float oAng = atan(d2.y, abs(d2.x) < 1e-5 ? 1e-5 : d2.x) + rDir * (2.6 * rAge + 1.4 * seed);
        float ringR = (0.44 + 0.28 * rTear + 0.42 * lane) * sY;
        vec3 parted = center + (uRiftRight * dir2.x + uRiftUp * dir2.y) * ((0.75 * blast + 0.36 * shock) * sY);
        vec3 ringPos = riftAtZ + uRiftRight * (ringR * cos(oAng)) + uRiftUp * (ringR * sin(oAng));
        center = mix(parted, ringPos, vortexMix);
        vec3 orbFwd = rDir * (-sin(oAng) * uRiftRight + cos(oAng) * uRiftUp);
        vec3 bFwd = mix(forward, orbFwd, vortexMix);
        forward = bFwd * inversesqrt(max(dot(bFwd, bFwd), 1e-8));
        rBank = rDir * (1.15 * vortexMix + 1.2 * shock);
        rGlow = clamp(shock + 0.65 * vortexMix + 0.65 * blast, 0.0, 1.8);
      }
      vec3 span = cross(forward,vec3(0,0,1));
      span = span * inversesqrt(max(dot(span,span), 1e-8));
      vec3 normal = cross(span,forward);
      float bank = .70*sin(1.9*x-.35*phase+2.0*group)+.20*sin(id*golden+phase)+.13*cam.w
                 + .65*uInstA.z*cos(2.5*x-uInstPhase.w*.4+group) + rBank;
      span = cos(bank)*span+sin(bank)*normal;
      float flap = sin(id*golden+phase*(3.6+1.7*speed)*b.w)*(1.0+.25*uInstA.z+.45*rGlow);
      float tip = abs(position.x);
      vec3 local = span*position.x+forward*(position.y+.22*flap*tip)+normal*(.43*flap*tip);
      float size = (.022+.013*speed)*(.81+.38*density);
      size *= smoothstep(0.0,.08,s)*(1.0-smoothstep(.92,1.0,s));
      gl_Position = projectionMatrix*viewMatrix*vec4(center+size*local,1.0);
      float turned = smoothstep(-.80,.85,sin(1.35*bank));
      float tipGlint = uInstB.x*tip*pow(.5+.5*sin(12.0*s-2.2*uInstPhase.w+id*.2),4.0);
      vec3 feather = mix(group<.5 ? cold : hot,glow,clamp(.22+.65*tipGlint+.26*rGlow,0.0,1.0));
      tint = vec4(feather*(.70+.34*seed)*mix(.30,1.15,turned)*light*(1.0+.20*uPulse.x+.50*uPulse.z+1.25*tipGlint+.40*rGlow),1.0);
    }
  `,colorFragment,{ transparent:true }).renderOrder = 4;

  function update(state,w,h,dt) {
    const time = s.update(state,w,h,dt);
    const cam = u.cam.value;
    birds.instanceCount = u.a.value.y;
    camera.position.set(.12*Math.sin(time*.13)+.26*Math.sin(cam.x),
      .19*Math.sin(cam.y)+.08*u.brain.value.y,6.4);
    camera.lookAt(0,0,0);
    camera.rotateZ(.069*Math.sin(time*.081)+.076*cam.w);
    s.projectRift(0,0,0);
  }
  return { scene, camera, update, dispose };
}
