import { threeFrame } from './three-host.js';

// Yantra Nalicht | Three.js Pack B. All authored colors are linear.
const PI = Math.PI, TAU = 2 * PI, DEG = PI / 180;
const { sin, cos, min, max } = Math;

function edition(name, subtitle, params, [background, primary, secondary, accent]) {
  return {
    index: params[0], id: name.toLowerCase().replaceAll(' ', '-'), name, subtitle,
    params, colors: { void: background, primary, secondary, accent },
  };
}

const sculptures = [
  edition('Alabaster Paradox', 'Nine white frames pass through a single impossible center',
    [0,9,.24,.22,.11,4,.79,42],[[.001,.001,.001],[.92,.91,.89],[.51,.55,.59],[1,.99,.95]]),
  edition('The Returning Stair', 'Six ascending landings fold into an apparent endless staircase',
    [1,6,.21,.24,.15,6,.73,64], [[.003,.003,.004],[.79,.76,.69],[.42,.43,.45],[.96,.91,.76]]),
  edition('Gimbal Sanctuary', 'Three nested cages turn, each obeying its own axis',
    [2,9,.13,.14,.035,17,.64,31], [[.002,.003,.005],[.72,.78,.84],[.38,.49,.61],[.94,.98,1]]),
  edition('Obsidian Measure', 'Gold seams divide a procession of dark upright frames',
    [3,5,.29,.26,.18,5,.31,71], [[.001,.001,.001],[.024,.021,.017],[.61,.32,.057],[1,.72,.26]]),
  edition('Frosted Interval', 'Translucent rectangular prisms slide across refracted light',
    [4,4,.26,.34,.13,7,.24,38], [[.004,.008,.011],[.59,.79,.86],[.27,.51,.64],[.91,.98,1]]),
  edition('Terracotta Cloister', 'Five earthen arches rotate around an empty courtyard',
    [5,5,.25,.32,.09,8,.92,56], [[.008,.003,.002],[.61,.18,.072],[.32,.068,.025],[.97,.59,.31]]),
  edition('Cantilever', 'Eight balanced frames lean into the dark and never touch',
    [6,8,.18,.22,.37,2,.68,27], [[.002,.002,.003],[.67,.66,.62],[.28,.30,.32],[.98,.74,.36]]),
  edition('Half Turn', 'Twelve folds come full circle, facing the other way',
    [7,12,.15,.17,.035,5,.55,48], [[.003,.002,.005],[.77,.74,.82],[.41,.34,.55],[.95,.86,1]]),
  edition('Mirror Hall', 'Chrome portals multiply the reflections of a dark studio',
    [8,7,.21,.28,.16,9,.075,24], [[.002,.003,.004],[.68,.74,.79],[.23,.29,.36],[.94,.99,1]]),
  edition('Concrete Cathedral', 'Two naves cross in stone while bronze ribs turn through their arches',
    [9,18,.15,.16,.055,3,.90,64],[[.001,.001,.001],[.66,.63,.57],[.43,.30,.17],[.95,.87,.70]]),
];

const flowers = [
  edition('Walking the Flower', 'A comet walks three, five, seven, then twenty-four petals',
    [0,3,47,.12,3,3,18,.92], [[0,0,0],[.17,.49,1],[.94,.16,.63],[.78,1,.38]]),
  edition('Emerald Pentacle', 'Five illuminated petals rise around a golden central thread',
    [1,5,83,.21,5,4,4,.86], [[.001,.004,.002],[.021,.89,.37],[.94,.64,.071],[.77,1,.81]]),
  edition('Twenty Four Windows', 'Twenty-four crystalline petals surround an open circular chamber',
    [2,12,73,.17,12,3,3,.78], [[.001,.001,.004],[.19,.37,1],[.98,.21,.48],[1,.82,.35]]),
  edition('Trefoil Loom', 'Three lifted lobes weave through a violet axial braid',
    [3,3,137,.42,3,5,8,1.04], [[.003,.001,.008],[.58,.11,.93],[.11,.66,.90],[1,.55,.78]]),
  edition('Counterflower', 'Two seven-petal roses cross in opposing orbital planes',
    [4,7,53,.28,7,2,11,.96], [[.002,.003,.006],[.035,.74,.87],[1,.24,.084],[1,.93,.68]]),
  edition('Celestial Armillary', 'Curved filaments close into a weightless globe of light',
    [5,8,41,.63,4,4,6,.83], [[.001,.004,.009],[.13,.53,.98],[.39,.88,.94],[.97,.97,1]]),
  edition('Golden Recurrence', 'Thirteen golden petals, walked in steps of eighty-nine',
    [6,13,89,.19,8,5,5,.74], [[.005,.003,.001],[1,.54,.055],[.71,.31,.036],[1,.94,.61]]),
  edition('Laser Orrery', 'Crimson epicycles travel along an amber rose mechanism',
    [7,4,101,.26,9,3,14,1.13], [[.006,.001,.001],[1,.025,.009],[1,.33,.018],[1,.81,.13]]),
  edition('Harmonic Ice', 'Six rising axes carve a twelve-petal crystalline sculpture',
    [8,6,59,.38,6,4,2,.88], [[.001,.006,.012],[.19,.63,1],[.43,.93,1],[.94,1,1]]),
  edition('Interference Garden', 'Seven neighboring webs produce a slow aurora of intersections',
    [9,11,107,.24,13,7,9,.68], [[.003,.002,.009],[.24,.076,.89],[.018,.87,.57],[1,.24,.74]]),
];

const mandalas = [
  edition('Sapphire Benediction', 'Eight cobalt petals open through nested roses of pearl and amethyst',
    [0,8,13,.69,1.72,.21,.039,1], [[.001,.001,.005],[.065,.19,1],[.61,.22,.84],[.93,.83,1]]),
  edition('Twelvefold Offering', 'Golden triangular constellations intersect a twelve-petal cyan lotus',
    [1,12,9,.77,1.83,.27,.025,.82], [[.004,.004,.002],[.045,.71,.89],[1,.59,.075],[1,.97,.68]]),
  edition('Rose Supernova', 'Successive crimson shells erupt from a white stellar seed',
    [2,10,17,.61,1.97,.46,.067,1.54], [[.008,.001,.004],[.89,.026,.15],[1,.21,.35],[1,.87,.72]]),
  edition('Emerald Veils', 'Five overlapping orbital blossoms descend through green light',
    [3,5,15,.74,1.69,.32,.048,.91], [[.001,.007,.006],[.013,.76,.43],[.028,.45,.65],[.63,1,.78]]),
  edition('Two Galaxies Dreaming', 'Inclined stellar roses counter-rotate through a common center',
    [4,7,11,.84,1.72,.58,.051,1.13], [[.003,.002,.009],[.17,.29,.99],[.98,.16,.56],[.95,.86,1]]),
  edition('Diamond Snow', 'Sixteen faceted stellar petals form a luminous ice cathedral',
    [5,16,8,.81,1.86,.34,.019,.68], [[.002,.005,.009],[.51,.74,.95],[.79,.86,.96],[1,1,1]]),
  edition('Cosmic Dandelion', 'One breath from scattering, every seed keeps its golden angle',
    [6,13,21,.58,1.57,1.18,.036,.74], [[.003,.003,.006],[.39,.64,.93],[.93,.56,.27],[.98,.95,.79]]),
  edition('Spiral Sutra', 'Seven logarithmic arms carry rose dust toward infinity',
    [7,7,7,.48,2.04,.39,.057,1.73], [[.002,.001,.008],[.36,.096,.91],[.91,.19,.46],[1,.72,.33]]),
  edition('Midnight Hydrangea', 'Twenty-one miniature florets gather around an indigo heart',
    [8,8,21,.63,1.81,.43,.045,.57], [[.002,.003,.016],[.11,.16,.66],[.47,.31,.83],[.77,.84,1]]),
  edition('Opaline Metamorphosis', 'Nine translucent shells reveal shifting prismatic petals',
    [9,9,18,.76,1.92,.64,.032,1.21], [[.004,.004,.009],[.22,.74,.89],[.86,.32,.68],[1,.91,.56]]),
];

export const WORLDS = [
  {
    id: 'catoptric', name: 'Catoptric', short: 'Frames', renderer: 'three',
    source: { handle: '@joe_ryba', url: 'https://x.com/joe_ryba/status/2133212794388430971' },
    defaultWarp: 3, macroBias: [.43, .31, .51, .66],
    variations: sculptures, createWorld: catoptric,
  },
  {
    id: 'maurer-rose', name: 'Maurer Rose', short: 'Maurer', renderer: 'three',
    source: { handle: '@theinfinitysi', url: 'https://x.com/theinfinitysi/status/2134748172912124048' },
    defaultWarp: 5, macroBias: [.65, .43, .81, .61],
    variations: flowers, createWorld: maurerRose,
  },
  {
    id: 'stardust-lotus', name: 'Stardust Lotus', short: 'Stardust', renderer: 'three',
    source: { handle: '@ravenofthelake', url: 'https://x.com/ravenofthelake/status/2134691458926211123' },
    defaultWarp: 5, macroBias: [.84, .32, .73, .76],
    variations: mandalas, createWorld: stardustLotus,
  },
];

const silence = [0, 0, 0, 0];
const neutralB = [0, 0, 0.45, 0];
const defaultRift = [0.5, 0.5, 9, 0];
const defaultRiftMeta = [1, 0, 0, 0];
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const ease = t => t * t * (3 - 2 * t);
// A pulse may arrive as high as 1.5. Straight up to .7, then a soft shoulder toward
// 1, so loud hits still differ from each other and no amplitude leaves its bounds.
const tame = x => x > .7 ? 1 - .3 * Math.exp((.7 - x) / .3) : max(0, x || 0);

function blend(color, a, b, t) {
  if (!b) return color.fromArray(a);
  return color.setRGB(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t);
}

function stage(T, editions, fov, distance) {
  const scene = new T.Scene();
  scene.background = new T.Color();
  const camera = fov ? new T.PerspectiveCamera(fov, 1, .05, 40)
    : new T.OrthographicCamera(-1, 1, 1, -1, .1, 40);
  const primary = new T.Color(), secondary = new T.Color(), accent = new T.Color();
  const uniforms = {
    uPri: { value: primary }, uSec: { value: secondary }, uAcc: { value: accent },
    uP: { value: new T.Vector4() }, uQ: { value: new T.Vector4() },
    uSize: { value: new T.Vector2() }, uPhase: { value: 0 },
    uAudio: { value: new T.Vector4() }, uNeural: { value: new T.Vector4() },
    uControl: { value: new T.Vector4() },
    uPulse: { value: new T.Vector4() }, uSwell: { value: 0 },
    uInstA: { value: new T.Vector4() },
    uInstB: { value: new T.Vector4(0, 0, 0.45, 0) },
    uInstPhase: { value: new T.Vector4() },
    uPointer: { value: new T.Vector4(.5, .5, 0, 0) },
    uPointerVel: { value: new T.Vector4(0, 0, 4, 0) },
    uRift: { value: new T.Vector4(.5, .5, 9, 0) },
    uRiftMeta: { value: new T.Vector4(1, 0, 0, 0) },
    uRiftWorld: { value: new T.Vector4(0, 0, 0, 1) },
    uRiftRight: { value: new T.Vector3(1, 0, 0) },
    uRiftUp: { value: new T.Vector3(0, 1, 0) },
    uRiftFwd: { value: new T.Vector3(0, 0, 1) },
  };
  // The brain already shapes the sound, so only take off the zipper here (16 ms).
  // pulse holds kick, snare, air and drop, for light and color. uSwell is the kick
  // eased over a few frames, for anything that moves: matter never jumps.
  const felt = new Float32Array(4), pulse = new Float32Array(4);
  const instA = new Float32Array(4), instB = new Float32Array([0, 0, 0.45, 0]), instPhase = new Float32Array(4);
  const rift = new Float32Array(defaultRift), riftMeta = new Float32Array(defaultRiftMeta);
  let phase = 0, pace = 0, primed = false;
  function step(s, w, h, dt) {
    const gap = max(0, dt || 0), quick = primed ? 1 - Math.exp(-gap / .016) : 1;
    const heard = s.audio ?? silence, hit = s.pulse ?? silence;
    const iA = s.instA ?? silence, iB = s.instB ?? neutralB, iP = s.instPhase ?? silence;
    for (let i = 0; i < 4; ++i) {
      felt[i] += (min(1.5, max(0, heard[i] || 0)) - felt[i]) * quick;
      pulse[i] = tame(hit[i]);
      instA[i] += (min(1.2, max(0, iA[i] || 0)) - instA[i]) * quick;
      const aimB = i === 2 ? min(1, max(0, Number.isFinite(iB[2]) ? iB[2] : 0.45)) : min(1.2, max(0, iB[i] || 0));
      instB[i] += (aimB - instB[i]) * quick;
      instPhase[i] = iP[i] || 0;
    }
    const rf = s.rift ?? defaultRift, rm = s.riftMeta ?? defaultRiftMeta;
    rift[0] = Number.isFinite(rf[0]) ? clamp(rf[0], 0, 1) : .5;
    rift[1] = Number.isFinite(rf[1]) ? clamp(rf[1], 0, 1) : .5;
    rift[2] = Number.isFinite(rf[2]) ? clamp(rf[2], 0, 12) : 9;
    rift[3] = Number.isFinite(rf[3]) ? clamp(rf[3], 0, 1.5) : 0;
    riftMeta[0] = Number.isFinite(rm[0]) ? clamp(rm[0], 0, 100) : 1;
    riftMeta[1] = Number.isFinite(rm[1]) ? clamp(rm[1], 0, 1.2) : 0;
    riftMeta[2] = Number.isFinite(rm[2]) ? clamp(rm[2], 0, 3) : 0;
    riftMeta[3] = Number.isFinite(rm[3]) ? clamp(rm[3], 0, 1.3) : 0;
    uniforms.uRift.value.fromArray(rift);
    uniforms.uRiftMeta.value.fromArray(riftMeta);
    uniforms.uSwell.value += (pulse[0] - uniforms.uSwell.value) * (1 - Math.exp(-gap / .032));
    // The clock follows the energy slowly, so its speed never jerks on a beat.
    pace += (felt[1] - pace) * (primed ? 1 - Math.exp(-gap / .35) : 1);
    primed = true;
    const v = editions[s.varIndex | 0];
    const c = v.colors, t = s.paletteMix || 0;
    blend(scene.background, s.varVoid || c.void, s.colVoid, t);
    blend(primary, s.varPrimary || c.primary, s.colPrimary, t);
    blend(secondary, s.varSecondary || c.secondary, s.colSecondary, t);
    blend(accent, s.varAccent || c.accent, s.colAccent, t);
    phase += gap * (.18 + .82 * s.flow + .12 * pace);
    uniforms.uPhase.value = phase;
    uniforms.uAudio.value.fromArray(felt);
    uniforms.uPulse.value.fromArray(pulse);
    uniforms.uInstA.value.fromArray(instA);
    uniforms.uInstB.value.fromArray(instB);
    uniforms.uInstPhase.value.fromArray(instPhase);
    if (s.pointer) uniforms.uPointer.value.fromArray(s.pointer);
    else uniforms.uPointer.value.set(.5, .5, 0, 0);
    if (s.pointerVel) uniforms.uPointerVel.value.fromArray(s.pointerVel);
    else uniforms.uPointerVel.value.set(0, 0, 4, 0);
    uniforms.uNeural.value.fromArray(s.neural);
    uniforms.uControl.value.set(s.density, s.resonance, s.light, s.cam[3]);
    uniforms.uP.value.fromArray(s.var0 || v.params);
    uniforms.uQ.value.fromArray(s.var1 || v.params, s.var1 ? 0 : 4);
    uniforms.uSize.value.set(max(1, w), max(1, h));
    return phase;
  }
  function orbit(s, yaw, pitch, scale) {
    const aspect = uniforms.uSize.value.x / uniforms.uSize.value.y;
    const frame = scale * threeFrame(s);
    if (fov) {
      camera.aspect = aspect;
      camera.zoom = min(1, aspect) / frame;
    } else {
      camera.right = frame * max(1, aspect);
      camera.top = frame * max(1, 1 / aspect);
      camera.left = -camera.right;
      camera.bottom = -camera.top;
    }
    camera.updateProjectionMatrix();
    camera.position.set(distance * sin(yaw) * cos(pitch), distance * sin(pitch),
      distance * cos(yaw) * cos(pitch));
    camera.lookAt(0, 0, 0);
    if (rift[3] > 0.001) {
      camera.updateMatrixWorld();
      const e = camera.matrixWorld.elements;
      uniforms.uRiftRight.value.set(e[0], e[1], e[2]).normalize();
      uniforms.uRiftUp.value.set(e[4], e[5], e[6]).normalize();
      uniforms.uRiftFwd.value.set(e[8], e[9], e[10]).normalize();
      const m = camera.projectionMatrix.elements;
      const ndcX = rift[0] * 2 - 1, ndcY = rift[1] * 2 - 1;
      const halfW = fov ? distance / max(0.05, m[0]) : camera.right;
      const halfH = fov ? distance / max(0.05, m[5]) : camera.top;
      const offX = fov ? m[8] : 0, offY = fov ? m[9] : 0;
      const px = (ndcX + offX) * halfW, py = (ndcY + offY) * halfH;
      const r = uniforms.uRiftRight.value, up = uniforms.uRiftUp.value;
      uniforms.uRiftWorld.value.set(r.x * px + up.x * py, r.y * px + up.y * py, r.z * px + up.z * py, halfH);
    } else {
      uniforms.uRiftWorld.value.set(0, 0, 0, 1);
    }
  }
  // Planar flowers always bloom toward the viewer. The endless autonomous yaw
  // becomes a sway of .42, a drag adds its own bounded turn in its own
  // direction, and both narrow as the pitch rises: at most .82 rad together.
  function facing(s, pitch) {
    const user = s.yawUser || 0;
    return (.42 * sin(s.cam[0] - user) + .4 * sin(user)) * cos(pitch);
  }
  return { scene, camera, primary, secondary, accent, uniforms, felt, pulse, instA, instB, instPhase, rift, riftMeta, step, orbit, facing };
}

// Sweep a closed, two-segment bevel profile around the aperture. Each ring
// shares its miter coordinates with adjacent walls, but retains face normals.
// aRail measures the way around the loop: distance so far, full length, distance
// from the last corner and to the next. It is linear on every wall, so light can
// travel around the whole frame without a seam.
function frameGeometry(T, x, y, beam, depth, arch) {
  const positions = [], normals = [], uv = [], rail = [], indices = [];
  const bevel = min(.011, .06 * beam), half = depth / 2;
  const profile = [];
  for (let corner = 0; corner < 4; ++corner) {
    const inset = corner === 0 || corner === 3 ? bevel : beam - bevel;
    const z = corner < 2 ? half - bevel : bevel - half;
    for (let j = 0; j <= 2; ++j) {
      const a = (corner + j / 2) * PI / 2;
      profile.push([inset - bevel * cos(a), z + bevel * sin(a), cos(a), sin(a)]);
    }
  }
  function contour(b) {
    const X = x - b, Y = y - b;
    const path = [[-X, -Y], [X, -Y]];
    if (arch) {
      for (let i = 0; i <= 32; ++i) path.push([X * cos(i * PI / 32), y - x + X * sin(i * PI / 32)]);
    } else path.push([X, Y], [-X, Y]);
    return path;
  }
  const boundary = contour(0), middle = contour(beam / 2);
  const lengths = middle.map((p, i) => {
    const q = middle[(i + 1) % middle.length];
    return Math.hypot(q[0] - p[0], q[1] - p[1]);
  });
  const total = lengths.reduce((a, b) => a + b, 0);
  let walked = 0;
  for (let i = 0; i < boundary.length; ++i) {
    const next = (i + 1) % boundary.length;
    const dx = boundary[next][0] - boundary[i][0], dy = boundary[next][1] - boundary[i][1];
    const len = Math.hypot(dx, dy), base = positions.length / 3;
    const curved = arch && i > 1 && i < 34; // the vault has no corners
    for (const [b, z, side, front] of profile) {
      const path = contour(b);
      for (const k of [i, next]) {
        const along = ((path[k][0] - middle[i][0]) * dx + (path[k][1] - middle[i][1]) * dy) / len;
        positions.push(path[k][0], path[k][1], z);
        normals.push(side * dy / len, -side * dx / len, front);
        uv.push(b / beam, z / depth + .5);
        rail.push(walked + along, total, curved ? 9 : along, curved ? 9 : lengths[i] - along);
      }
    }
    walked += lengths[i];
    for (let j = 0; j < profile.length; ++j) {
      const a = base + j * 2, b = base + ((j + 1) % profile.length) * 2;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('aRail', new T.Float32BufferAttribute(rail, 4));
  geometry.setIndex(indices);
  return geometry;
}

// Dark polished stone and brushed metal, engraved with a lattice of light. The
// three Standard materials share one program: only their uniforms differ.
// skin is the undimmed palette color that tints the reflections. dress holds the
// share of thin film color, the depth of the engraving and the light in it.
function galleryMaterial(T, uniforms, dress, skin, glass) {
  const material = glass
    ? new T.MeshPhysicalMaterial({ transmission: .72, thickness: .34, ior: 1.46, clearcoat: .48 })
    : new T.MeshStandardMaterial();
  material.toneMapped = false;
  material.onBeforeCompile = shader => {
    shader.uniforms.uGallery = uniforms.uControl;
    shader.uniforms.uClock = uniforms.uPhase;
    shader.uniforms.uBrass = uniforms.uSec;
    shader.uniforms.uLantern = uniforms.uAcc;
    shader.uniforms.uPulse = uniforms.uPulse;
    shader.uniforms.uInstA = uniforms.uInstA;
    shader.uniforms.uInstB = uniforms.uInstB;
    shader.uniforms.uInstPhase = uniforms.uInstPhase;
    shader.uniforms.uRift = uniforms.uRift;
    shader.uniforms.uRiftMeta = uniforms.uRiftMeta;
    shader.uniforms.uRiftWorld = uniforms.uRiftWorld;
    shader.uniforms.uDress = dress;
    shader.uniforms.uSkin = { value: skin };
    shader.vertexShader = `
      attribute vec4 aRail;
      attribute vec2 aVoice;
      varying vec3 vStone;
      varying vec3 vWorldPos;
      varying vec2 vBand;
      varying float vFacet;
      varying vec4 vRail;
      varying vec2 vVoice;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vStone = position;
      vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vBand = uv;
      vFacet = normal.z;
      vRail = aRail;
      vVoice = aVoice;
    `);
    shader.fragmentShader = `
      varying vec3 vStone;
      varying vec3 vWorldPos;
      varying vec2 vBand;
      varying float vFacet;
      varying vec4 vRail;
      varying vec2 vVoice;
      uniform vec4 uGallery, uPulse, uDress, uInstA, uInstB, uInstPhase, uRift, uRiftMeta, uRiftWorld;
      uniform vec3 uBrass, uLantern, uSkin;
      uniform float uClock;
      const float TURN = 6.28318530718;
      float melPitch() { return (uInstB.z - .45) * clamp(uInstA.w * 2.0 + uInstB.w, 0.0, 1.0); }
      // One smooth crest per turn, always positive.
      float ripple(float angle, float focus) { return exp(focus * (cos(angle) - 1.0)); }
      // A line of half width w that never gets thinner than its pixel.
      float hairline(float d, float w, float px) { return 1.0 - smoothstep(w, w + 1.4 * px, abs(d)); }
    ` + shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      // Stone tooth fades out before it goes subpixel, so it never fizzes.
      vec3 cell = fract(floor(vStone * 110.0) * vec3(.1031,.11369,.13787));
      cell += dot(cell, cell.yzx + 19.19);
      vec3 toothPx = fwidth(vStone) * 110.0;
      float tooth = 1.0 - smoothstep(.6, 1.5, max(toothPx.x, max(toothPx.y, toothPx.z)));
      float grain = (fract((cell.x + cell.y) * cell.z) - .5) * tooth;
      diffuseColor.rgb *= 1.0 + .08 * grain;
      roughnessFactor = clamp(roughnessFactor + .035 * grain, .04, 1.0);

      // band is the distance from the middle of the beam, lap the way around it.
      float voice = vVoice.x, nested = step(.5, vVoice.y);
      float lap = vRail.x / vRail.y;
      float band = abs(vBand.x - .5), bandPx = max(.0015, fwidth(vBand.x));
      float front = smoothstep(.80, .98, abs(vFacet));
      float reveal = 1.0 - smoothstep(.02, .20, abs(vFacet));

      // Two trains of light chase each other around every frame. Whole numbers of
      // crests per lap close the loop.
      float outbound = ripple(TURN * (2.0 * lap - .34 * uClock + voice), mix(13.0, 5.0, uPulse.x));
      float inbound = ripple(TURN * (3.0 * lap + .26 * uClock - 1.7 * voice), mix(20.0, 8.0, uPulse.y));
      float standing = .5 + .5 * cos(TURN * 8.0 * lap) * cos(1.7 * uClock + TURN * voice);

      // Engraving on the two broad faces: a groove, two rails, and between rail and
      // edge two mirrored zigzags with a breathing diamond in every mesh.
      float groove = hairline(band, .012, bandPx);
      float rails = hairline(band - .085, .005, bandPx);
      float mesh = lap * max(4.0, floor(vRail.y * 7.0 + .5));
      float climb = (band - .12) / .29, climbPx = bandPx / .29;
      float weavePx = 2.0 * fwidth(mesh) + climbPx;
      float zig = abs(2.0 * fract(mesh) - 1.0);
      float lace = max(hairline(zig - climb, .05, weavePx), hairline(1.0 - zig - climb, .05, weavePx));
      float gem = zig + abs(2.0 * climb - 1.0);
      float bloom = .46 + .24 * sin(1.3 * uClock + TURN * (3.0 * lap + voice));
      lace = max(lace, .8 * hairline(gem - bloom, .04, 1.5 * weavePx));
      lace *= smoothstep(0.0, climbPx, climb) * (1.0 - smoothstep(1.0 - climbPx, 1.0, climb));
      lace *= 1.0 - smoothstep(.45, 1.1, weavePx);

      // The walls of the opening face each other like two mirrors. Their echoes
      // crowd toward the middle of the depth and keep travelling inward.
      float well = abs(2.0 * vBand.y - 1.0);
      float fold = -2.1 * log(well + .07);
      float echo = ripple(TURN * (fold - .42 * uClock + voice), 16.0) * exp(-.28 * max(0.0, fold));
      echo *= reveal * (1.0 - smoothstep(.25, .60, fwidth(fold)));

      // A prism in every corner catches the light crisply on snare + hihat.
      float miter = min(abs(vRail.z), abs(vRail.w));
      float cornerSpark = 1.35 * uInstA.z + 1.15 * uInstB.x * (.5 + .5 * cos(2.0 * uInstPhase.w + TURN * (voice + 4.0 * lap)));
      float prism = front * exp(-700.0 * miter * miter - 24.0 * band * band)
        * (.18 + ripple(1.9 * uClock + TURN * (voice + 3.0 * lap), 5.0) + 1.2 * uPulse.z + cornerSpark);
      float melShimmer = uInstA.w * ripple(TURN * (2.0 * lap - .30 * uInstPhase.y + voice), 9.0)
        * (1.0 + .65 * nested);

      float etched = front * (groove * (.20 + 1.25 * outbound + .95 * inbound + 1.10 * melShimmer)
        + rails * (.10 + .55 * inbound + .25 * standing + .55 * uInstB.y)
        + uDress.y * lace * (.060 + .30 * standing * standing + .70 * outbound + .90 * (uPulse.z + .7 * uInstB.x) * standing)
        + .16 * exp(-60.0 * band * band) * (outbound + inbound + melShimmer));
      float inscribed = (etched + echo * (.17 + .75 * outbound + .45 * uPulse.x + .50 * uInstA.y + .45 * uInstB.y) + prism)
        * uDress.z * (.55 + .70 * uGallery.z) * (1.0 + .25 * nested + .35 * uInstA.w * nested + .80 * uPulse.w);
      float riftBevel = 0.0;
      if (uRift.w > 0.001) {
        float rDist = length(vWorldPos - uRiftWorld.xyz);
        float rScale = max(1.2, uRiftWorld.w * 0.92);
        float rsd = (rDist - uRiftMeta.z * rScale * 1.15) / (0.48 * rScale);
        float rWave = exp(-(rsd * rsd)) * uRift.w * exp(-0.36 * uRift.z);
        float rCore = exp(-0.45 * rDist * rDist) * uRift.w * uRiftMeta.w;
        riftBevel = clamp(1.55 * rWave + 0.95 * rCore, 0.0, 2.4);
        inscribed += (0.55 * groove + 0.70 * prism + 0.40 * echo + 0.25 * rails) * riftBevel;
      }
    `).replace('#include <opaque_fragment>', `
      // A studio at a finite distance: the reflected ray leans with the place on
      // the sculpture, so no flat face ever carries one flat tone. The camera sits
      // ten units from the origin and always looks at it.
      vec3 place = vec3(-vViewPosition.xy, 10.0 - vViewPosition.z);
      float facing = clamp(abs(dot(geometryViewDir, normal)), 0.0, 1.0), graze = 1.0 - facing;
      vec3 ray = reflect(-geometryViewDir, normal) + .24 * place;
      // Brushed metal: fine strokes along the beam bend the reflection sideways.
      float brush = sin(vBand.x * 95.0 + 3.0 * sin(vBand.x * 37.0)) * (1.0 - smoothstep(.012, .030, bandPx));
      ray.x += .045 * brush * front;
      ray = normalize(ray);
      float lean = abs(ray.x + .21 * ray.y + .40 * sin(.41 * uClock + 2.0 * voice)) - .56;
      float strip = exp(-lean * lean / (.004 + .060 * roughnessFactor));
      float panel = smoothstep(.10, .95, ray.y);
      float blinds = ripple(17.0 * ray.y + 6.0 * ray.x - 1.1 * uClock, 5.0);
      float chamber = .040 + .34 * panel * (1.0 + .70 * uPulse.x)
        + .85 * strip * (1.0 + .90 * uPulse.y + .50 * uPulse.w)
        + .20 * blinds * (1.0 + 1.10 * uPulse.z);
      // Thin film: the hue follows the angle and shifts subtly with melodyPitch.
      vec3 film = .5 + .5 * cos(TURN * (vec3(0.0,.33,.67) + .55 * ray.x + .38 * ray.y
        + .75 * facing + .07 * uClock + .21 * voice + .24 * melPitch()));
      vec3 tint = mix(vec3(1.0), uSkin / max(.02, max(uSkin.r, max(uSkin.g, uSkin.b))), .62);
      tint = mix(tint, tint * .35 + film * 1.05, uDress.x * (.40 + .60 * graze));
      float fresnel = graze * graze * graze * graze * graze;
      float mirror = mix(.17, .40, metalnessFactor) + .08 * nested;
      mirror += (1.0 - mirror) * fresnel;
      outgoingLight += chamber * mirror * tint;
      outgoingLight += film * uDress.x * fresnel * .30;
      float albedo = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
      #if NUM_DIR_LIGHTS > 0
        // Object normals mix side and front only on a bevel: 0 on every flat
        // face, 1 at 45 degrees. The key is the sole shadow caster, so index 0.
        float bevelEdge = 4.0 * vFacet * vFacet * max(0.0, 1.0 - vFacet * vFacet);
        vec3 keyRay = directionalLights[0].direction;
        vec3 hKey = keyRay + geometryViewDir;
        hKey *= inversesqrt(max(dot(hKey, hKey), 1e-10));
        float rake = pow(clamp(dot(normal, hKey), 0.0, 1.0), 14.0);
        float skim = pow(1.0 - clamp(dot(geometryViewDir, normal), 0.0, 1.0), 3.0)
          * max(0.0, dot(normal, keyRay));
        // Received light includes the shadow map, so edges deep in a well stay
        // dim. A quarter always remains: the bevels draw the sculpture.
        vec3 received = reflectedLight.directDiffuse;
        float exposed = .25 + .75 * smoothstep(.12, .55,
          max(received.r, max(received.g, received.b)) / max(albedo * (1.0 - metalnessFactor), 1e-4));
        outgoingLight += bevelEdge * exposed * (.12 + .75 * rake + .45 * skim)
          * (1.0 + 1.60 * uPulse.y + 1.15 * uInstA.z + .75 * uInstB.x + 1.85 * riftBevel)
          * mix(vec3(1.0,.98,.95), mix(tint, film * 1.25, min(1.0, .65 * riftBevel)), .55);
      #endif
      // The light in the engraving, a little dispersed where the film is strong.
      vec3 flame = mix(uLantern, uBrass / max(.02, max(uBrass.r, max(uBrass.g, uBrass.b))),
        .18 + .34 * standing);
      flame = mix(flame, film * 1.15, clamp(.45 * uDress.x + .40 * riftBevel, 0.0, 1.0));
      outgoingLight += inscribed * flame;
      if (riftBevel > 0.001) {
        outgoingLight += film * uLantern * (0.20 + 0.80 * graze) * riftBevel * 0.48;
      }
      // A lantern in the crossing. In view space the center sits at (0, 0, -10). It
      // glows faintly in silence, so the depth between the frames has volume,
      // breathes on the kick and floods the portals on a drop.
      vec3 toCenter = vViewPosition - vec3(0.0, 0.0, 10.0);
      float gapToCenter = max(length(toCenter), 1e-4);
      float inward = max(0.0, dot(normal, toCenter / gapToCenter));
      outgoingLight += (diffuseColor.rgb + .10) * uLantern * (.12 + .88 * inward)
        * exp(-.42 * gapToCenter * gapToCenter)
        * (.42 + .14 * sin(1.1 * uClock) + .55 * uPulse.x + 1.10 * uPulse.w);
      // Shadow toe, relative to albedo: unlit stone falls to black, not to gray.
      float peak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
      float toeK = .042 * (1.0 + .80 * uPulse.w);
      float toe = peak / max(peak + toeK * albedo, 1e-5);
      outgoingLight *= toe;
      peak *= toe;
      // Stone stays under the host's bloom knee. Only the light veins may cross it.
      float knee = .68;
      float room = .147 + .04 * uPulse.y + .06 * uPulse.w + .09 * min(1.0, inscribed);
      if (peak > knee) outgoingLight *= (knee + room * (1.0 - exp(-6.8 * (peak - knee)))) / peak;
      #include <opaque_fragment>
    `);
  };
  return material;
}

// How dark the body is, then its dress: film color, engraving, light in the veins.
const garments = [
  [.060,.34,1,1], [.085,.20,.85,.8], [.075,.55,1,.9], [.90,.22,.9,1], [.30,.80,.7,.85],
  [.34,.16,.8,.8], [.10,.26,.8,.8], [.085,.75,1,.9], [.16,.62,.9,.9], [.17,.16,.8,.8],
];

function catoptric(T, { shadowMapSize = 2048 } = {}) {
  const { scene, camera, primary, secondary, accent, uniforms, felt, pulse, instA, instB, instPhase, rift, riftMeta, step, orbit } = stage(T, sculptures, 0, 10);
  const key = new T.DirectionalLight(0xfffcf8, 3.15);
  const fill = new T.DirectionalLight(0xb9d7ff, .34);
  const rim = new T.DirectionalLight(0xffffff, .78);
  const sky = new T.HemisphereLight(0xffffff, 0x4c5064, .035);
  const root = new T.Group();
  scene.add(root, key, fill, rim, sky);
  fill.position.set(-5, 1, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  key.shadow.bias = -.00045;
  key.shadow.normalBias = .008;
  Object.assign(key.shadow.camera, { left: -4.1, right: 4.1, top: 4.1, bottom: -4.1, near: .4, far: 18 });
  key.shadow.camera.updateProjectionMatrix();

  // The host configures PCFSoftShadowMap. Also support a standalone renderer.
  let wasEnabled, oldType, oldTransmissionScale;
  scene.onBeforeRender = renderer => {
    wasEnabled = renderer.shadowMap.enabled;
    oldType = renderer.shadowMap.type;
    oldTransmissionScale = renderer.transmissionResolutionScale;
    // The frosted surface already blurs detail in the refraction buffer.
    renderer.transmissionResolutionScale = min(.5, oldTransmissionScale);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
  };
  scene.onAfterRender = renderer => {
    renderer.shadowMap.enabled = wasEnabled;
    renderer.shadowMap.type = oldType;
    renderer.transmissionResolutionScale = oldTransmissionScale;
  };

  const dress = { value: new T.Vector4() };
  const stone = galleryMaterial(T, uniforms, dress, primary, false);
  const detail = galleryMaterial(T, uniforms, dress, secondary, false);
  const prism = galleryMaterial(T, uniforms, dress, accent, false);
  const glass = galleryMaterial(T, uniforms, dress, primary, true);
  // Light tunnels hang in the openings. Solid frames in front of them hide them.
  const tunnels = lightMaterial(T, uniforms, hallVertex, hallFragment);
  tunnels.depthTest = true;
  const ribbon = new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3);
  const geometries = [];
  const cycleAxis = new T.Vector3(1, 1, 1).normalize();
  const xAxis = new T.Vector3(1, 0, 0), yAxis = new T.Vector3(0, 1, 0), zAxis = new T.Vector3(0, 0, 1);
  const tumbles = [new T.Vector3(1, .35, .2).normalize(), new T.Vector3(-.25, 1, .3).normalize(),
    new T.Vector3(.6, -.3, 1).normalize()];
  const lean = new T.Quaternion(), turn = new T.Quaternion(), flipQ = new T.Quaternion(), invRootQ = new T.Quaternion();
  const riftDir = new T.Vector3(), flipAxis = new T.Vector3(), riftLocal = new T.Vector3();
  const groups = [], motions = [];
  // At neutral zoom the sheet shows .68 of an extent above and below the center.
  // Allow for the swept radius of the moving vertices on the shorter axis.
  // A phone can otherwise crop a corner that clears the horizontal sheet.
  const extents = [4.35, 4.10, 4.22, 4.78, 4.15, 4.08, 4.74, 4.53, 4.73, 3.24];

  // Separate by construction. Stacked portals move in their own slabs,
  // radial modules stay in disjoint sectors, nested cages in spherical shells.
  for (const v of sculptures) {
    const [layout, count, b, d] = v.params;
    const group = new T.Group(), tracks = [];
    groups.push(group);
    motions.push(tracks);
    root.add(group);
    group.visible = layout === 0;
    function frame(x, y, beam = b, depth = d, arch = layout === 5) {
      return frameGeometry(T, x, y, beam, depth, arch);
    }
    // Frames of one shape share their buffers. Only the voice is their own: the
    // moment their light enters, and how deep they are nested.
    function place(parent, geo, mat, voice = 0, level = 0) {
      const own = new T.BufferGeometry(), size = geo.getAttribute('position').count;
      for (const name in geo.attributes) own.setAttribute(name, geo.attributes[name]);
      own.setIndex(geo.index);
      const voices = new Float32Array(size * 2);
      for (let i = 0; i < size; ++i) {
        voices[2 * i] = voice - Math.floor(voice);
        voices[2 * i + 1] = level;
      }
      own.setAttribute('aVoice', new T.BufferAttribute(voices, 2));
      geometries.push(own);
      const mesh = new T.Mesh(own, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    // slide: telescoping along a local axis. hinge: a small swing, tilt times the
    // authored angle. axis: the endless spin and the wider sway, before the hinge
    // when first is set. fan: a breath in the space of the parent.
    function track(node, { slide = xAxis, hinge = yAxis, offset = 0, gain = 1, tilt = 1,
      axis = zAxis, spin = 0, sway = 0, lag = 0, way = 1, fan = null, first = false }) {
      tracks.push({ node, origin: node.position.clone(), base: node.quaternion.clone(),
        slide: slide.clone().applyQuaternion(node.quaternion), hinge, offset, gain, tilt,
        axis, spin, sway, lag, way, fan: fan || new T.Vector3(), first });
    }
    // Frames within frames, each hung in the one before and turning against it.
    // room is the radius of the open sphere and free the open distance on both
    // sides of the plane: what fits inside free tumbles, the rest turns flat.
    const nested = new Map();
    function nest(parent, room, levels, free, voice) {
      let host = parent;
      for (let k = 0; k < levels; ++k) {
        const a = room / 1.425, tumbling = room <= free;
        const name = room.toFixed(4);
        if (!nested.has(name)) nested.set(name, frame(a, a, .14 * a, .15 * a, false));
        const m = place(host, nested.get(name), k % 2 ? detail : prism, voice + .21 * (k + 1), k + 1);
        m.castShadow = a > .12;
        const way = k % 2 ? -1 : 1;
        track(m, { gain: 0, tilt: 0, axis: tumbling ? tumbles[k % 3] : zAxis,
          spin: way * (.66 + .28 * k), sway: .30, lag: TAU * voice + .9 * k, way });
        host = m;
        room = .86 * a - .012;
      }
    }
    // Rings of light that sink from the opening into its depth, over and over.
    function hall(parent, x, y, reach, smallest, rings, voice) {
      const geo = new T.InstancedBufferGeometry(), edge = [], shape = [];
      for (let ring = 0; ring < rings; ++ring) {
        for (let side = 0; side < 4; ++side) {
          edge.push(ring, side, voice - Math.floor(voice), rings);
          shape.push(x, y, reach, smallest);
        }
      }
      geo.setAttribute('position', ribbon);
      geo.setIndex([0,1,2, 0,2,3]);
      geo.setAttribute('aEdge', new T.InstancedBufferAttribute(new Float32Array(edge), 4));
      geo.setAttribute('aHall', new T.InstancedBufferAttribute(new Float32Array(shape), 4));
      geo.instanceCount = 4 * rings;
      geometries.push(geo);
      const mesh = new T.Mesh(geo, tunnels);
      mesh.frustumCulled = false; // The ribbons get their place in the shader.
      parent.add(mesh);
    }

    if (layout === 9) {
      // A cruciform nave. Two rows of vaulted portals cross at right angles and
      // leave the crossing open. Three long frames, one per axis, interlock at
      // the crossing as Borromean rings do. The two level ones run on through
      // every arch and every turning rib.
      const portal = frame(.74, 1.05, b, d, true);
      const rib = frame(.64, .64, .10, .12, false);
      const outer = frame(.56, .56, .055, .06, false);
      const beam = frame(.28, 1.95, .10, .12, false);
      for (let arm = 0; arm < 4; ++arm) {
        // Arms point to +Z, +X, -Z, -X. Each owns its sector: portals start at
        // .80 along the arm and stay within .74 across it, swing included.
        const heading = arm * PI / 2, dx = sin(heading), dz = cos(heading), way = arm % 2 ? -1 : 1;
        for (let bay = 0; bay < 2; ++bay) {
          const r = .92 + .60 * bay, voice = .25 * arm + .5 * bay, m = place(group, portal, stone, voice);
          m.position.set(r * dx, 0, r * dz);
          m.rotation.y = heading;
          track(m, { slide: yAxis, offset: heading + bay * PI / 2 });
          hall(m, .54, .55, .16, .6, 8, voice);
        }
        // Two square ribs turn against each other, one in the slab between the
        // portals and a slim one outside. Their open half widths of .54 and .50
        // clear the beam, whose far corner sits at .29.
        for (const [r, geo, mat, rate] of [[1.22, rib, detail, .55], [1.80, outer, prism, -.82]]) {
          const m = place(group, geo, mat, .25 * arm + r, 1);
          m.position.set(r * dx, 0, r * dz);
          m.rotation.y = heading;
          track(m, { gain: 0, tilt: 0, spin: rate * way, sway: .16, lag: heading + r, way });
        }
      }
      // Three equal frames share one center: long in X, Y and Z, narrow in Y, Z
      // and X. Each passes through the opening of the next and around the third.
      // Their rails keep .18 from the center, their neighbors are .06 thick,
      // so a slide along the long axis and a 3 degree twist never touch.
      for (let i = 0; i < 3; ++i) {
        const m = place(group, beam, i === 1 ? detail : stone, i / 3);
        if (i === 0) m.rotation.z = PI / 2;
        else if (i === 1) m.rotation.y = PI / 2;
        else m.rotation.x = PI / 2;
        track(m, { slide: yAxis, offset: i * TAU / 3, gain: 1.4 });
      }
      // Lantern above and plinth below the crossing, each in its own layer. The
      // slim rings inside them turn the other way, and their openings of .30 and
      // .345 still let the upright beam frame through.
      for (const [y, size, bar, mat, rate] of [[1.29, .62, .11, detail, .46], [1.53, .46, .11, detail, -.65],
        [-1.29, .74, .11, stone, -.31], [1.29, .355, .055, prism, -.74], [-1.29, .435, .09, prism, .58]]) {
        const m = place(group, frame(size, size, bar, bar, false), mat, y + size, 1);
        m.position.y = y;
        m.rotation.x = PI / 2;
        track(m, { gain: 0, tilt: 0, spin: rate, lag: y, way: Math.sign(rate) });
      }
      continue;
    }

    if (layout === 2) {
      // Inner radii 1.41 and .60 clear the next cage's circumradius
      // (1.298 and .554) even with both centers displaced by .014.
      const shells = [frame(2.24, 1.54), frame(1.07, .73), frame(.46, .30)];
      for (let j = 0; j < count / 3; ++j) {
        const cage = new T.Group();
        group.add(cage);
        cage.rotation.set(.38 * j, -.47 * j, .31 * j);
        for (let i = 0; i < 3; ++i) {
          const m = place(cage, shells[j], j === 1 ? detail : stone, j / 3 + i / 9, j);
          m.quaternion.setFromAxisAngle(cycleAxis, i * TAU / 3);
          if (j === 0) hall(m, 2.1, 1.4, .10, .72, 6, i / 3);
          if (j === 1) hall(m, .92, .58, .06, .70, 5, i / 3 + .5);
        }
        // Each shell is a sphere to its neighbors, so it may tumble endlessly.
        track(cage, { slide: zAxis, hinge: [xAxis, yAxis, zAxis][j], offset: j * TAU / 3, gain: .4,
          axis: tumbles[j], spin: [.16, -.30, .55][j], way: j % 2 ? -1 : 1 });
        if (j === 2) nest(cage, .16, 3, .16, .4);
      }
      continue;
    }
    const dims = [[2.2,1.2],[1.21,.69],null,[.93,1.91],[2.2,1.2],
      [.81,1.42],[1.73,.91],[.84,.46],[1.43,1.73]][layout];
    const geo = frame(dims[0], dims[1]);
    for (let i = 0; i < count; ++i) {
      const q = TAU * i / count, k = i - (count - 1) / 2, sign = i % 2 ? -1 : 1;
      const mat = layout === 4 ? (i < 2 ? glass : detail)
        : ((layout === 1 || layout === 5 || layout === 6) && i % 3 === 1 ? detail : stone);
      const voice = i / count, m = place(group, geo, mat, voice);
      switch (layout) {
        case 0: {
          // Three parallel sheets per axis, breathing apart and together. A sheet
          // reaches at most .52 + 1.35 * .10 + .11 + 2.2 * sin(4 deg) = .92 along
          // its normal, inside the crossing aperture (.96). End beams telescope
          // but stay beyond 1.67, clear of 1.2. The heart fits in all openings.
          const axis = TAU * (i % 3) / 3, slab = Math.floor(i / 3) - 1;
          m.quaternion.setFromAxisAngle(cycleAxis, axis);
          m.translateZ(slab * .52);
          track(m, { offset: axis + .5 * slab, gain: 2.6, lag: axis,
            fan: new T.Vector3(0, 0, .10 * slab).applyQuaternion(m.quaternion) });
          if (slab === 0) hall(m, 1.9, .9, .18, .62, 9, voice);
          if (i === 0) nest(group, .88, 5, .88, 0);
          break;
        }
        case 1:
          m.position.set(1.01 * sin(q), k * .56, 1.01 * cos(q));
          m.rotation.set(-PI / 2, q, 0, 'YXZ');
          track(m, { hinge: xAxis, offset: q, sway: .34, lag: q, way: sign, fan: new T.Vector3(0, k * .056, 0) });
          nest(m, .47, 3, 0, voice);
          hall(m, .96, .44, .10, .42, 8, voice);
          break;
        case 3:
          m.position.set(.56 * sin(q), .2 * cos(q), k * .78);
          track(m, { slide: yAxis, hinge: zAxis, offset: q, sway: .42, lag: .62 * k, way: sign,
            fan: new T.Vector3(0, 0, k * .094) });
          nest(m, .62, 4, .5, voice);
          hall(m, .6, 1.58, .26, .2, 11, voice);
          break;
        case 4:
          // Two parallel pairs. Inner edge .94 clears opposing slabs
          // (.4 + .095 + .17 + 1.2 * sin(7 deg)); slide only along the long axis.
          if (i >= 2) m.quaternion.setFromAxisAngle(cycleAxis, TAU / 3);
          m.translateZ(sign * .4);
          track(m, { hinge: xAxis, offset: q, gain: 1.8, lag: i < 2 ? 0 : PI / 2,
            fan: new T.Vector3(0, 0, .07 * sign).applyQuaternion(m.quaternion) });
          hall(m, 1.9, .9, .16, .7, 7, voice);
          if (i === 0) nest(group, .80, 5, .80, 0);
          break;
        case 5:
          // Every arch turns on its own footing. Neighbors stand 2.09 apart and
          // an arch sweeps a circle of .83.
          m.position.set(1.78 * sin(q), 0, 1.78 * cos(q));
          m.rotation.y = q;
          track(m, { slide: yAxis, hinge: zAxis, offset: q, axis: yAxis, spin: .40, sway: .22, lag: q, first: true });
          nest(m, .53, 4, .53, voice);
          hall(m, .5, .82, .34, .15, 10, voice);
          break;
        case 6:
          m.position.set(.21 * sign, k * .48, 0);
          m.rotation.set(-PI / 2, sign * .38, 0, 'YXZ');
          track(m, { offset: i * PI + .23 * i, sway: .62, lag: .46 * i, way: sign, fan: new T.Vector3(0, k * .043, 0) });
          nest(m, .70, 4, .25, voice);
          hall(m, 1.5, .69, .14, .3, 9, voice);
          break;
        case 7:
          // One common roll, so the half turn itself travels around the ring.
          m.position.set(1.94 * cos(q), 1.94 * sin(q), 0);
          m.rotation.set(PI / 2, 0, q, 'ZXY');
          m.rotateZ(q / 2);
          track(m, { hinge: xAxis, offset: q, spin: .36 });
          nest(m, .30, 3, .30, voice);
          hall(m, .65, .28, .16, .3, 7, voice);
          break;
        case 8:
          m.position.z = k * .61;
          track(m, { hinge: zAxis, offset: q, sway: .50, lag: .5 * k, way: sign, fan: new T.Vector3(0, 0, k * .061) });
          nest(m, 1.20, 4, .25, voice);
          hall(m, 1.18, 1.48, .20, .12, 12, voice);
          break;
      }
    }
  }

  // Polished stone keeps the hue of the palette but never its brightness, also
  // when a listener picks a light palette. ceiling is the lightest it may get.
  function darken(color, source, amount, ceiling) {
    color.copy(source).multiplyScalar(amount);
    const peak = max(color.r, color.g, color.b);
    if (peak > ceiling) color.multiplyScalar(ceiling / peak);
  }

  function update(s, width, height, dt) {
    const t = step(s, width, height, dt), idx = s.varIndex | 0;
    const p = uniforms.uQ.value, a = felt, n = s.neural;
    for (let j = 0; j < groups.length; ++j) groups[j].visible = j === idx;
    // Update camera orbit first so uRiftWorld has the exact 3D click projection for frame rearrangement.
    orbit(s, (idx === 8 ? .26 : .636) + s.cam[0] + .11 * sin(.11 * t),
      (idx === 8 ? .09 : .35) + .67 * s.cam[1] + .025 * n[1], extents[idx]);
    // Every position follows the integrated phase. The kick only adds its eased
    // swell; sweeping the mouse opens nearby mirror frames like kinetic valves ("klepjes opengaan").
    const tracks = motions[idx], swell = uniforms.uSwell.value;
    const bass = instA[1], snare = instA[2], mel = instA[3], hat = instB[0], chord = instB[1];
    const pitchD = (instB[2] - .45) * min(1, mel * 2 + instB[3]);
    const bPh = instPhase[0], mPh = instPhase[1], cPh = instPhase[2];
    const ptr = s.pointer, ptrV = s.pointerVel;
    const pAct = ptr && ptr[2] > 0 ? ptr[2] : 0, pEng = ptr && ptr[3] > 0 ? ptr[3] : 0;
    const pX = ptr ? (ptr[0] - .5) * 4.2 : 0, pY = ptr ? (ptr[1] - .5) * 3.4 : 0;
    const pRip = ptrV ? (ptrV[2] ?? 4) : 4;
    const rAge = rift[2], rPow = rift[3], rSeed = riftMeta[0], rShock = riftMeta[2], rTear = riftMeta[3];
    const rw = uniforms.uRiftWorld.value;
    const rScale = max(1.4, rw.w * 0.92);
    const rSnap = rPow > 0.001
      ? ease(clamp((rAge - 1.90) / 0.45, 0, 1)) * Math.exp(-1.45 * max(0, rAge - 2.05)) * sin(9.0 * (rAge - 2.0)) * rPow
      : 0;
    const rAlign = rPow > 0.001
      ? ease(clamp((rAge - 0.14) / 0.52, 0, 1)) * (1 - ease(clamp((rAge - 2.10) / 1.45, 0, 1))) * min(1.2, rPow)
      : 0;
    root.rotation.set(.12 * sin(.27 * t) + .05 * n[2] - .14 * pAct * (ptr ? ptr[1] - .5 : 0) + .22 * rAlign * sin(rSeed * 1.3),
      .24 * t + .20 * pAct * (ptr ? ptr[0] - .5 : 0) + .36 * rAlign * cos(rSeed * 0.9),
      .16 * s.cam[3] + .12 * sin(.37 * t) + .04 * n[3] + .18 * rAlign * sin(rSeed * 2.1));
    invRootQ.setFromEuler(root.rotation).invert();
    riftLocal.set(rw.x, rw.y, rw.z).applyQuaternion(invRootQ);
    for (let j = 0; j < tracks.length; ++j) {
      const m = tracks[j], angle = t * .95 + m.offset, node = m.node;
      const isInterior = m.gain === 0 && m.tilt === 0;
      let pOpen = 0;
      if (pAct > .001) {
        const dx = m.origin.x - pX, dy = m.origin.y - pY;
        const d2 = dx * dx + dy * dy;
        const ringFade = min(1, pRip / .14) * Math.exp(-1.15 * pRip);
        pOpen = pAct * (.55 + .85 * pEng) * (Math.exp(-.55 * d2) + .55 * Math.exp(-1.8 * (Math.sqrt(d2) - .35 - 1.4 * pRip) ** 2) * ringFade);
      }
      // Receding architectural frames glide on bassPhase + chordPhase; interior frames hinge on melody + pitch.
      const bassGlide = .14 * bass * sin(bPh + m.offset);
      const chordFan = .26 * chord * sin(.7 * cPh + m.lag);
      const melHinge = .16 * mel * (.55 + .95 * pitchD) * sin(mPh + m.lag);
      let slideRift = 0, fanRift = 0, spinRift = 0, hasFlip = false;
      if (rPow > 0.001) {
        const dx = m.origin.x - riftLocal.x, dy = m.origin.y - riftLocal.y, dz = m.origin.z - riftLocal.z;
        const dist = Math.hypot(dx, dy, dz);
        const sd = (dist - rShock * rScale * 1.15) / (0.65 * rScale);
        const shock = Math.exp(-(sd * sd)) * rPow * Math.exp(-0.38 * rAge);
        const localAge = max(0, rAge - 0.055 * dist);
        const localBurst = rPow * ease(min(1, localAge / 0.11)) * Math.exp(-0.78 * max(0, localAge - 0.16));
        const localFlip = ease(clamp((localAge - 0.06) / 0.80, 0, 1))
          * (1 - ease(clamp((localAge - 2.00) / 1.45, 0, 1))) * min(1.15, rPow) * (0.55 + 0.45 * min(1.2, rTear));
        slideRift = (0.95 * localBurst + 0.62 * shock + 0.34 * localFlip * sin(rSeed + j * 1.7)) * m.way;
        fanRift = 1.65 * localBurst + 1.05 * localFlip + 0.58 * shock - 0.25 * rSnap;
        if (isInterior) {
          spinRift = (TAU * localFlip + 1.8 * localBurst + 1.2 * shock) * m.way;
        } else {
          spinRift = (0.45 * shock - 0.12 * rSnap) * m.way;
          if (dist > 1e-4) riftDir.set(dx / dist, dy / dist, dz / dist);
          else riftDir.set(sin(j * 2.4 + rSeed), cos(j * 1.7 + rSeed), 0.3).normalize();
          flipAxis.set(cos(rSeed * 0.7 + j * 0.618), sin(rSeed * 0.7 + j * 0.618), 0.42 * m.way).normalize();
          flipQ.setFromAxisAngle(flipAxis, PI * localFlip * m.way + 0.38 * shock * m.way - 0.14 * rSnap * m.way);
          hasFlip = true;
        }
        node.position.copy(m.origin)
          .addScaledVector(m.slide, (p.x * sin(angle) + bassGlide + .26 * pOpen + slideRift) * (m.gain > 0 ? m.gain : 0.45))
          .addScaledVector(m.fan, sin(.72 * t + m.lag) + chordFan + .35 * swell + .75 * pOpen + fanRift);
        if (!isInterior) {
          node.position.addScaledVector(riftDir, (0.62 * localBurst + 0.40 * shock + 0.24 * localFlip - 0.10 * rSnap));
        }
      } else {
        node.position.copy(m.origin).addScaledVector(m.slide, (p.x * sin(angle) + bassGlide + .26 * pOpen) * m.gain)
          .addScaledVector(m.fan, sin(.72 * t + m.lag) + chordFan + .35 * swell + .75 * pOpen);
      }
      const hingeAngle = isInterior
        ? (.14 * mel * (.5 + pitchD) * sin(mPh + m.lag) * m.way)
        : ((p.y * DEG * cos(angle) + melHinge + .42 * pOpen * m.way) * m.tilt);
      lean.setFromAxisAngle(m.hinge, hingeAngle);
      const innerMelTurn = isInterior ? .18 * mel * sin(.8 * mPh + m.lag) * m.way : 0;
      turn.setFromAxisAngle(m.axis, m.spin * t + m.sway * sin(.62 * t + m.lag)
        + .10 * m.way * swell + .05 * snare * m.way + innerMelTurn + .32 * pOpen * m.way + spinRift);
      node.quaternion.copy(m.base).multiply(m.first ? turn : lean).multiply(m.first ? lean : turn);
      if (hasFlip) node.quaternion.premultiply(flipQ);
    }
    const cloth = garments[idx];
    dress.value.set(cloth[1], cloth[2], cloth[3], 0);
    darken(stone.color, primary, cloth[0], .24);
    darken(detail.color, secondary, 1.8 * cloth[0], .24);
    if (idx === 6) detail.color.multiply(accent).lerp(accent, .10);
    darken(prism.color, accent, .22 + .5 * cloth[0], .34);
    glass.color.copy(primary).multiplyScalar(.62);
    // The authored roughness still ranks the editions, but all of them are polished.
    stone.roughness = glass.roughness = .16 + .38 * p.z;
    detail.roughness = .14 + .30 * p.z - (idx === 9 ? .06 * min(1, a[3]) : 0);
    prism.roughness = .12 + .16 * p.z;
    stone.metalness = idx === 8 ? .90 : idx === 3 ? .32 : .10;
    detail.metalness = idx === 5 ? .45 : .78;
    prism.metalness = .92;
    // Rake the key across the view, never along it: one white plane, one
    // half tone from the kicker, one plane left to the dark.
    const az = (p.w + 40) * DEG + .19 * n[0], back = .33 * n[1] - 1.45;
    // In the cathedral the sun stands lower, so arch falls across arch.
    key.position.set(8.8 * sin(az), idx === 9 ? 6.1 : 8.2, 8.8 * cos(az));
    key.intensity = (2.15 + 2.65 * s.light) * (.85 + .3 * s.resonance + .07 * a[1])
      * (idx === 0 || idx === 9 ? 1.18 : 1)
      * (1 + .34 * pulse[0] + .18 * bass + .16 * chord + .30 * pulse[3] + .35 * rPow);
    fill.intensity = (.17 - .1 * s.resonance) * (1 - .5 * pulse[3]);
    rim.position.set(6 * sin(back), 2, -6 * cos(back));
    rim.color.copy(accent);
    rim.intensity = .22 + .42 * s.light + .2 * a[2] + .26 * min(1, a[3])
      + .70 * pulse[1] + .75 * snare + .45 * hat + .30 * mel + .35 * pulse[2] + .60 * pulse[3] + .85 * rPow;
  }
  function dispose() {
    for (const geo of geometries) geo.dispose();
    stone.dispose();
    detail.dispose();
    prism.dispose();
    glass.dispose();
    tunnels.dispose();
    key.dispose();
    fill.dispose();
    rim.dispose();
    sky.dispose();
    scene.clear();
  }
  return { scene, camera, update, dispose };
}

// One color transform per draw. Apply coverage after encoding because the
// host accumulates additive fragments in an ordinary sRGB canvas.
const luminous = `
  uniform vec3 uPri, uSec, uAcc;
  uniform vec4 uP, uQ, uAudio, uNeural, uControl;
  uniform vec4 uPulse, uPointer, uPointerVel; // kick, snare, air, drop + mouse hover
  uniform vec4 uInstA; // kick, bassline, snare, melody
  uniform vec4 uInstB; // hihat, chords, melodyPitch, polyphony
  uniform vec4 uInstPhase; // bassPhase, melPhase, chordPhase, hatPhase
  uniform vec4 uRift, uRiftMeta, uRiftWorld;
  uniform vec3 uRiftRight, uRiftUp, uRiftFwd;
  uniform float uPhase, uSwell;
  uniform vec2 uSize;
  const float TAU = 6.28318530718;
  mat2 spin(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
  float melPitch() { return (uInstB.z - .45) * clamp(uInstA.w * 2.0 + uInstB.w, 0.0, 1.0); }
`;
function lightMaterial(T, uniforms, vertexShader, fragmentShader) {
  return new T.ShaderMaterial({
    glslVersion: T.GLSL3, uniforms, vertexShader, fragmentShader,
    blending: T.AdditiveBlending, premultipliedAlpha: true, transparent: true,
    depthWrite: false, depthTest: false, toneMapped: false,
  });
}

// Catoptric's light tunnels: rings that leave the frame, shrink, turn and sink
// into the opening, as the echoes between two facing mirrors do.
const hallVertex = luminous + `
  #include <colorspace_pars_fragment>
  in vec4 aEdge; // ring, side, voice, number of rings
  in vec4 aHall; // half width, half height, depth, smallest scale
  out vec3 vTint;
  out vec2 vLocal;
  flat out float vWidth;

  vec2 nook(float i) { return vec2(i < .5 || i > 2.5 ? -1.0 : 1.0, i < 1.5 ? -1.0 : 1.0); }

  void main() {
    float age = fract((aEdge.x + .8 * uPhase) / aEdge.w + aEdge.z);
    float way = mod(aEdge.x, 2.0) < .5 ? 1.0 : -1.0;
    // Wide openings close into squares on the way down.
    vec2 room = mix(aHall.xy, vec2(min(aHall.x, aHall.y)), age * age) * exp(log(aHall.w) * age);
    float angle = way * (1.1 - aHall.w) * age * (.9 + .35 * sin(.5 * uPhase + TAU * aEdge.z) + .25 * uSwell
      + .22 * uInstA.y * sin(uInstPhase.x + TAU * aEdge.z) + .20 * uInstB.y * cos(uInstPhase.z + TAU * aEdge.z));
    mat2 twist = spin(angle);
    float z = way * aHall.z * age;
    vec4 A = projectionMatrix * modelViewMatrix * vec4(twist * (nook(aEdge.y) * room), z, 1.0);
    vec4 B = projectionMatrix * modelViewMatrix * vec4(twist * (nook(mod(aEdge.y + 1.0, 4.0)) * room), z, 1.0);
    vec2 delta = (B.xy / B.w - A.xy / A.w) * uSize;
    vec2 normal = vec2(-delta.y, delta.x) * inversesqrt(max(dot(delta, delta), 1e-10));
    vec4 clip = position.x < 0.0 ? A : B;

    float pixels = clamp(min(uSize.x, uSize.y) / 940.0, .74, 1.65);
    vWidth = mix(.62, .34, age) * pixels;
    vLocal = vec2(position.x, position.y * (vWidth + 2.2));
    clip.xy += normal * vLocal.y * 2.0 / uSize * clip.w;
    gl_Position = clip;

    // A wave of light runs down the hall. Bass/chords glide, melody shimmers, snare/hihat flash corners.
    float crest = exp(5.0 * (cos(TAU * (1.5 * age - .37 * uPhase + aEdge.z)) - 1.0));
    float melWave = uInstA.w * exp(6.0 * (cos(TAU * (1.5 * age - .30 * uInstPhase.y + aEdge.z)) - 1.0));
    float power = smoothstep(0.0, .14, age) * (1.0 - smoothstep(.72, 1.0, age));
    power *= .10 + .30 * crest * (1.0 + 1.10 * uPulse.x + .45 * uInstB.y + .90 * uRift.w) + .36 * melWave
      + (.30 * uPulse.y + .42 * uInstA.z + .55 * uRift.w) * exp(-5.0 * age)
      + (.16 * uPulse.z + .30 * uInstB.x) * step(0.0, way) + .30 * uPulse.w;
    power *= .55 + .60 * uControl.z;
    vec3 prism = .5 + .5 * cos(TAU * (.8 * age - .05 * uPhase + aEdge.z + .22 * melPitch() + .25 * uRift.w + vec3(0.0,.33,.67)));
    vec3 tint = mix(uAcc, uSec, .20 + .45 * age);
    tint = mix(tint, prism * max(uAcc.r, max(uAcc.g, uAcc.b)), .26);
    vTint = sRGBTransferOETF(vec4(tint, 1.0)).rgb * power;
  }
`;

const hallFragment = `
  in vec3 vTint;
  in vec2 vLocal;
  flat in float vWidth;
  out vec4 fragColor;
  void main() {
    float d = abs(vLocal.y);
    float amount = clamp(vWidth + .5 - d, 0.0, min(1.0, 2.0 * vWidth)) + .16 * exp(-d * d);
    // The middle of a side is dimmer, so every corner reads as a spark.
    amount *= .62 + .38 * vLocal.x * vLocal.x;
    fragColor = vec4(vTint * amount, 1.0);
  }
`;

const roseVertex = luminous + `
  #include <colorspace_pars_fragment>
  uniform vec4 uPair;
  uniform float uMorph;
  out vec3 vTint;
  out vec2 vLocal;
  out vec2 vPlane;
  out vec2 vSpan; // Position along a chord, -1 to 1, and whether this is a chord.
  flat out float vWidth;
  flat out float vPower;
  flat out float vHead;
  flat out float vSpark;
  flat out float vWalk; // Place of a chord in the walk, 0 to 1.
  flat out float vRiftFlare;
  float petalReach; // |r| of the last flower() call: 0 at the bindu, 1 at a tip.

  // Click-rift 3D rose bloom, higher-order dimensional torus-knot swirl, and vertex re-crystallization.
  void riftRose(inout vec3 w, float k, float layer, out float rFlare) {
    rFlare = 0.0;
    if (uRift.w <= 0.001) return;
    float rPow = uRift.w, rAge = uRift.z, rSeed = uRiftMeta.x, rShock = uRiftMeta.z, rTear = uRiftMeta.w;
    vec3 rc = uRiftWorld.xyz;
    float sScale = max(0.85, uRiftWorld.w * 0.90);
    vec3 d = w - rc;
    float dist = length(d);
    vec3 dir = dist > 1e-4 ? d / dist : uRiftRight;
    float rDir = mod(floor(rSeed), 2.0) < 0.5 ? 1.0 : -1.0;
    float blast = rPow * smoothstep(0.0, 0.07, rAge) * exp(-1.05 * max(0.0, rAge - 0.14));
    float sd = (dist - rShock * sScale * 1.05) / (0.36 * sScale);
    float shock = exp(-(sd * sd)) * rPow * exp(-0.42 * rAge);
    float knotMix = smoothstep(0.18, 0.66, rAge) * (1.0 - smoothstep(1.95, 3.45, rAge))
      * clamp(rPow / 0.95, 0.0, 1.15) * (0.46 + 0.54 * clamp(rTear, 0.0, 1.2));
    knotMix = clamp(knotMix, 0.0, 0.88);
    float recrys = smoothstep(1.80, 2.45, rAge) * (1.0 - smoothstep(3.20, 4.45, rAge)) * rPow;
    float near = exp(-dist / (1.35 * sScale));
    // 1) Radial petal bloom outward from the projected click point.
    vec3 bloomed = w + dir * ((0.62 * blast * near + 0.36 * shock) * sScale)
      + uRiftFwd * (0.42 * shock * sin(k * 0.12 + rSeed));
    // 2) Temporary higher-order 3D dimensional torus-knot (pK, qK) around the rift.
    float pK = 3.0 + mod(floor(rSeed), 4.0);
    float qK = 5.0 + 2.0 * mod(floor(rSeed * 0.37), 3.0);
    float tK = (k / 360.0) * TAU + rDir * 0.48 * rAge + layer * 0.24;
    float rk = (0.72 + 0.30 * cos(qK * tK + 1.45 * rAge)) * (0.84 + 0.14 * rTear) * sScale * 0.72;
    vec3 kLocal = vec3(rk * cos(pK * tK), rk * sin(pK * tK), 0.44 * sScale * sin(qK * tK + 1.45 * rAge));
    vec3 knotCenter = mix(vec3(0.0), rc, 0.52);
    vec3 knotPos = knotCenter + uRiftRight * kLocal.x + uRiftUp * kLocal.y + uRiftFwd * kLocal.z;
    w = mix(bloomed, knotPos, knotMix * (0.72 + 0.20 * exp(-0.4 * layer)));
    rFlare = clamp(1.35 * shock + 0.95 * blast * near + 0.85 * knotMix + 1.10 * recrys, 0.0, 2.2);
  }

  // Integer products are reduced in degrees before converting to radians.
  // This keeps the return to k=0 exact even at large prime strides.
  vec3 flower(float k, float layer, bool envelope) {
    float kind = uP.x;
    float start = envelope ? k * (360.0 / 4096.0) : mod(k * uPair.y, 360.0);
    float finish = envelope ? start : mod(k * uPair.w, 360.0);
    float theta = radians(start + uMorph * (mod(finish - start + 180.0, 360.0) - 180.0));
    float echo = layer * (.035 + .043 * (1.0 - uControl.y));
    float shift = echo * sin(.31 * uPhase + layer);
    float r = mix(sin(uPair.x * theta + shift), sin(uPair.z * theta + shift), uMorph);
    // Outer petal symmetry breathes gently on bassline.
    r *= 1.0 + .065 * uInstA.y * (.6 + .4 * cos(uPair.x * theta - uInstPhase.x));
    petalReach = abs(r);
    float mp = melPitch();
    // Parametric 3D rose petals unfurl and breathe on chords + melody + pitch.
    float lift = uP.w * (1.0 + .07 * uAudio.y + .32 * uSwell + .26 * uInstB.y + .22 * uInstA.w * (1.0 + .70 * mp));
    float wave = uQ.x * theta + .27 * uPhase + uControl.w + layer * .68;
    float z = lift * cos(wave)
      + lift * (.16 * uInstB.y * sin(uPair.x * theta + uInstPhase.z)
      + .14 * uInstA.w * cos(uQ.x * theta - uInstPhase.y + layer));
    vec2 p = vec2(cos(theta), sin(theta)) * r;
    if (kind == 1.0) {
      z = lift * (1.8 * abs(r) - .8 + .33 * cos(wave));
    } else if (kind == 2.0) {
      z = lift * (2.0 * abs(cos(wave)) - 1.0);
      p *= .84;
      p += .14 * vec2(cos(2.0 * theta), sin(2.0 * theta));
    } else if (kind == 3.0) {
      z = lift * sin(2.0 * wave + .4 * cos(3.0 * theta));
      p = spin(.48 * z + echo) * p;
    } else if (kind == 4.0) {
      vec2 yz = spin(layer < .5 ? -.52 : .52) * vec2(p.y, z);
      p.y = yz.x;
      z = yz.y;
      p = spin(layer * .45) * p;
    } else if (kind == 5.0) {
      z = lift * 1.45 * sqrt(max(0.0, 1.0 - r*r)) * cos(wave);
      p = spin(layer * .32) * p;
    } else if (kind == 6.0) {
      p = spin(2.39996323 * layer + .32 * r) * p;
      z += .06 * layer;
    } else if (kind == 7.0) {
      p = .79 * p + .2 * vec2(cos(wave), sin(wave));
      z *= sin(4.0 * theta);
    } else if (kind == 8.0) {
      z = lift * (1.0 - 2.0 * abs(sin(wave)));
      p = spin(.23 * z) * p;
    } else if (kind == 9.0) {
      z += .084 * (layer - 3.0);
      p = spin(.17 * sin(.29 * uPhase + layer)) * p;
    }
    // The ghosts turn slowly through each other, odd layers against even ones.
    // Counterflower's second rose is no ghost and keeps its own plane.
    float ghost = layer < .5 || kind == 4.0 ? 0.0 : (mod(layer, 2.0) < .5 ? .042 : -.055) * uPhase;
    return vec3(spin(shift + echo + ghost) * p * (1.0 - .033 * layer), z);
  }

  vec3 tracer(float k) {
    float i = floor(k), f = k - i;
    vec3 a = flower(i, 0.0, false), b = flower(i + 1.0, 0.0, false);
    vec3 p = mix(a, b, f);
    if (uP.x == 5.0) {
      // On the globe the comet follows the near surface, not the chord through the
      // middle. The bulge vanishes for close points and carries opposite ones over
      // the pole, so m never comes near zero.
      vec3 u = vec3(a.xy, sqrt(max(0.0, 1.0 - dot(a.xy, a.xy))));
      vec3 v = vec3(b.xy, sqrt(max(0.0, 1.0 - dot(b.xy, b.xy))));
      vec3 m = mix(u, v, f);
      m.z += (1.0 - dot(u, v)) * f * (1.0 - f);
      m /= max(length(m), .001);
      p = vec3(m.xy, p.z + 1.45 * uP.w * (m.z - mix(u.z, v.z, f)));
    }
    return p;
  }

  void main() {
    // Instance order: head, 96 tail segments, envelope, webs from near to far.
    float id = float(gl_InstanceID);
    bool head = id == 0.0;
    bool tail = id > 0.0 && id < 97.0;
    bool curve = id >= 97.0 && id < 4193.0;
    float layer = max(0.0, floor((id - 4193.0) / 360.0));
    float k = curve ? id - 97.0 : mod(id - 4193.0, 360.0);
    // Slow enough to follow by eye: about one and a half chords per second. The 96
    // tail pieces cover 1.2 chords and fade by true distance, not piece by piece.
    float cursor = 360.0 * fract(.008 * uPhase), notch = floor(cursor * 80.0);
    float fade = clamp(1.0 - (id - 1.0 + cursor * 80.0 - notch) / 97.0, 0.0, 1.0);
    float pixels = clamp(min(uSize.x, uSize.y) / 940.0, .74, 1.65);
    float width = uQ.w * pixels;
    float activeEchoes = (uQ.y - 1.0) * (.18 + .82 * uControl.x);
    float exposure = (.54 + .74 * uControl.z + .38 * uAudio.y + .42 * uPulse.x + .65 * uPulse.w) / sqrt(1.0 + .22 * activeEchoes);
    vSpark = 0.0;
    vWalk = 0.0;
    vWidth = 0.0;
    vRiftFlare = 0.0;
    vHead = head ? 1.0 : 0.0;
    vec2 corner = position.xy;
    vPlane = vec2(1.0); // Only the head is exempt from the core attenuation.
    vSpan = vec2(0.0);
    if (head) {
      vec3 wh = (modelMatrix * vec4(tracer(cursor), 1.0)).xyz;
      float rFh = 0.0;
      riftRose(wh, cursor, 0.0, rFh);
      vec4 clip = projectionMatrix * viewMatrix * vec4(wh, 1.0);
      clip.xy += corner * (17.0 * pixels) * (1.0 + .70 * uPulse.y + .55 * uInstA.z + .35 * uInstB.x + .40 * uPulse.w + .65 * rFh) * 2.0 / uSize * clip.w;
      gl_Position = clip;
      vTint = sRGBTransferOETF(vec4(mix(uAcc, vec3(1.0), .62), 1.0)).rgb;
      vPower = 1.0 + .90 * uPulse.y + .75 * uInstA.z + .45 * uInstB.x + .40 * uPulse.w + .85 * rFh;
      vRiftFlare = rFh;
      vLocal = corner;
      return;
    }
    vec3 a, b;
    if (tail) {
      // Snap subdivisions to chord boundaries so the tail never cuts corners.
      float edge = (notch - id + 1.0) / 80.0;
      a = tracer(edge);
      b = tracer(id == 1.0 ? cursor : edge + 1.0 / 80.0);
      vPlane = corner.x < 0.0 ? a.xy : b.xy;
      vWidth = (.28 + 1.20 * fade * fade) * pixels;
      vPower = fade * fade * (.82 + .60 * uPulse.y);
      vTint = mix(uSec, uAcc, .75 * fade);
    } else {
      a = flower(k, layer, curve);
      float tipA = petalReach;
      b = flower(k + 1.0, layer, curve);
      float tipB = petalReach;
      vPlane = corner.x < 0.0 ? a.xy : b.xy;
      // Odd petal counts trace every line twice. Share the light between twins.
      float twins = mix(1.0, .74, mix(mod(uPair.x, 2.0), mod(uPair.z, 2.0), uMorph));
      if (curve) {
        // Silhouette: a silver cyan to pearl hairline, always below the star.
        float glide = .5 + .5 * cos(TAU * (k / 1024.0 - .03 * uPhase));
        // The classic wears the full spectrum here, three whole turns per rose.
        bool classic = uP.x == 0.0;
        vec3 band = .5 + .5 * cos(TAU * (3.0 * k / 4096.0 - .02 * uPhase + vec3(0.0,.33,.67)));
        vTint = mix(mix(vec3(.50,.80,.96), vec3(.93,.95,1.0), glide), uAcc, .18);
        vTint = mix(vTint, band * band, classic ? .74 : .16);
        vWidth = max(.26, .64 * width);
        vPower = (classic ? .38 : .46) * twins * exposure;
      } else {
        vSpan = vec2(corner.x, 1.0);
        vWalk = k / 360.0;
        // The chord's own geometry sets its role: how closely it passes the
        // bindu, how far it reaches into a petal tip, and whether it lies
        // square across a symmetry axis (both ends equally far out).
        vec2 span = b.xy - a.xy;
        float along = clamp(-dot(a.xy, span) / max(dot(span, span), 1e-6), 0.0, 1.0);
        float closest = length(a.xy + along * span);
        float reach = max(tipA, tipB);
        float mirrored = 1.0 - smoothstep(0.0, .16, abs(tipA - tipB));
        float spark = smoothstep(.10, .30, closest) * max(smoothstep(.84, .995, reach),
          .85 * mirrored * smoothstep(.50, .85, reach));
        float core = 1.0 - smoothstep(.05, .25, closest);

        // Full spectrum for the classic, the 24 windows and the aurora. The other
        // editions keep their own metal, ice or ember with a trace of dispersion.
        bool spectral = uP.x == 0.0 || uP.x == 2.0 || uP.x == 9.0;
        // Hue follows the same measures, so equal chords form one color band. The
        // walk itself then turns that band once around the wheel, closing at 360.
        float hue = .62 * closest + .30 * length(span)
          + (spectral ? k / 360.0 : .16 * sin(TAU * k / 360.0))
          + .06 * uPhase + .08 * uAudio.z + .07 * uNeural.w + .18 * uPulse.z + .24 * melPitch();
        float sway = .5 + .5 * cos(TAU * hue);
        vec3 body = mix(uPri, uSec, sway);
        vec3 prism = .5 + .5 * cos(TAU * (hue + vec3(0.0,.33,.67)));
        body = mix(body, 1.15 * prism * prism, spectral ? .58 : 0.0);
        body += (spectral ? .06 : .17) * uAcc * prism * (1.0 + 1.5 * uPulse.z + .85 * uInstB.x);

        if (layer > .5 && uP.x != 4.0) {
          // Ghosts sink from indigo into violet. In the aurora the webs are
          // the subject, so there they keep more of their own palette.
          float depth = layer - 1.0;
          bool aurora = uP.x == 9.0;
          vec3 dusk = mix(vec3(.085,.075,.52), vec3(.30,.07,.55), min(1.0, .25 * depth));
          vTint = mix(dusk, aurora ? body : uPri, aurora ? .62 : .22);
          vWidth = max(.26, .40 * width);
          vPower = .62 * (aurora ? .30 : .32 / (1.0 + .3 * depth)) * exposure
            * clamp(1.0 + activeEchoes - layer, 0.0, 1.0);
        } else {
          // Counterflower's second rose is a peer, and gets the same hierarchy.
          vec3 crystal = mix(uAcc, vec3(1.0,.74,.30), .25) * (.62 + .62 * prism);
          vec3 copper = mix(vec3(.86,.25,.17), vec3(.95,.46,.13), sway);
          copper = mix(copper, .5 * (uPri + uSec), .28);
          vTint = mix(mix(body, crystal, .60 * spark), copper, .82 * core);
          vSpark = spark * (1.0 - core);
          vWidth = max(.26, .5 * width * mix(1.0, 1.18, spark) * mix(1.0, .86, core));
          vPower = .62 * twins * exposure * mix(.80, 1.28 + 1.20 * uPulse.y + .75 * uInstA.z + .45 * uInstA.w, spark) * mix(1.0, .62, core);
          if (layer > .5) vPower *= .9;
        }
      }
    }
    vec3 wa = (modelMatrix * vec4(a, 1.0)).xyz;
    vec3 wb = (modelMatrix * vec4(b, 1.0)).xyz;
    if (uRift.w > 0.001) {
      float kR = curve ? k * (360.0 / 4096.0) : tail ? cursor - id / 80.0 : k;
      float kRN = curve ? (k + 1.0) * (360.0 / 4096.0) : tail ? cursor - (id - 1.0) / 80.0 : k + 1.0;
      float rfA = 0.0, rfB = 0.0;
      riftRose(wa, kR, layer, rfA);
      riftRose(wb, kRN, layer, rfB);
      vRiftFlare = 0.5 * (rfA + rfB);
      vWidth *= 1.0 + 0.30 * min(1.5, vRiftFlare);
      vPower *= 1.0 + 0.45 * min(1.5, vRiftFlare);
    }
    vec4 A = projectionMatrix * viewMatrix * vec4(wa, 1.0);
    vec4 B = projectionMatrix * viewMatrix * vec4(wb, 1.0);
    vec2 delta = (B.xy / max(B.w, .001) - A.xy / max(A.w, .001)) * uSize;
    vec2 normal = vec2(-delta.y, delta.x) * inversesqrt(max(dot(delta,delta), 1e-10));
    vec4 clip = corner.x < 0.0 ? A : B;
    vTint = sRGBTransferOETF(vec4(vTint, 1.0)).rgb;
    vLocal = vec2(0.0, corner.y * (vWidth + .96));
    clip.xy += normal * vLocal.y * 2.0 / uSize * clip.w;
    gl_Position = clip;
  }
`;

const roseFragment = `
  in vec3 vTint;
  in vec2 vLocal;
  in vec2 vPlane;
  in vec2 vSpan;
  flat in float vWidth;
  flat in float vPower;
  flat in float vHead;
  flat in float vSpark;
  flat in float vWalk;
  flat in float vRiftFlare;
  uniform vec4 uPulse, uInstA, uInstB, uInstPhase, uRift, uRiftMeta;
  uniform float uPhase;
  out vec4 fragColor;
  void main() {
    float d = abs(vLocal.y), radius = length(vPlane);
    // One packet of light runs along every chord; melody ripples star-chords continuously on melPhase.
    float packet = exp(7.0 * (cos(6.28318530718 * (.5 * vSpan.x - .21 * uPhase + 5.0 * vWalk)) - 1.0));
    float melRipple = uInstA.w * exp(8.0 * (cos(6.28318530718 * (.5 * vSpan.x - .28 * uInstPhase.y + 4.0 * vWalk)) - 1.0));
    // Nodal jewel vertices near chord endpoints glitter crisply on hihat + snare + click-rift re-crystallization.
    float nodeMask = vSpan.y * smoothstep(.72, .98, abs(vSpan.x));
    float hatGlitter = uInstB.x * pow(.5 + .5 * sin(24.0 * vWalk + 2.6 * uInstPhase.w), 6.0);
    float snareJewel = uInstA.z * (nodeMask + .65 * vSpark);
    float riftSpark = vRiftFlare * (nodeMask * (1.25 + 1.45 * pow(max(0.0, .5 + .5 * sin(36.0 * vWalk + 5.5 * uRift.z + uRiftMeta.x)), 5.0)) + .55 * vSpark);
    // Star chords fluoresce: a wider halo, and extra light toward the tips.
    float amount = clamp(vWidth + .5 - d, 0.0, min(1.0, 2.0 * vWidth))
      + (.10 + .07 * vSpark + .06 * min(1.5, vRiftFlare)) * (1.0 + .70 * uPulse.y + .65 * uInstA.z + .35 * uInstB.y + 1.10 * uPulse.w + .75 * vRiftFlare) * exp(-d*d);
    amount *= 1.0 + (.26 + .90 * uPulse.y + .75 * uInstA.z + .65 * vRiftFlare) * vSpark * smoothstep(.62, 1.0, radius);
    // Chords crowd toward the axis as 1/r. Thin them there, so the core
    // stays a readable star instead of an additive white hole.
    amount *= mix(.36, 1.0, smoothstep(0.0, .48, radius));
    // All 360 chords also end on the outline. Dim their last three percent, and
    // the rim of the disc, so the silhouette keeps its color.
    amount *= 1.0 - vSpan.y * (.50 * smoothstep(.94, 1.0, abs(vSpan.x))
      + .28 * smoothstep(.96, 1.0, radius));
    amount *= 1.0 + vSpan.y * (.62 * packet * (1.0 + .80 * uPulse.z) + .85 * melRipple + 1.35 * hatGlitter * nodeMask + 1.05 * snareJewel + 1.15 * riftSpark - .10);
    if (vHead > .5) {
      float rr = dot(vLocal, vLocal);
      amount = (.70 * exp(-30.0 * rr) + .28 * exp(-6.0 * rr)) * (1.0 - smoothstep(.7, 1.0, rr));
    }
    vec3 outTint = vTint;
    if (vRiftFlare > 0.001) {
      vec3 prismFlare = .5 + .5 * cos(6.28318530718 * (vec3(0.0, .33, .67) + 1.4 * vWalk + .35 * uRift.z + .1 * uRiftMeta.x));
      outTint = mix(outTint, mix(vec3(1.0), prismFlare, 0.55), clamp(0.35 * riftSpark, 0.0, 0.72));
    }
    fragColor = vec4(outTint * amount * vPower, 1.0);
  }
`;

function maurerRose(T) {
  // Portrait already has ample room below the circle.
  const { scene, camera, uniforms, step, orbit, facing } = stage(T, flowers, 32, 5.60);
  uniforms.uPair = { value: new T.Vector4() };
  uniforms.uMorph = { value: 0 };
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
  geometry.setIndex([0,1,2, 0,2,3]);
  geometry.instanceCount = 4193 + 360;
  const material = lightMaterial(T, uniforms, roseVertex, roseFragment);
  // Screen blending, for this world only: light approaches white but never clips,
  // so crowded filaments keep their hue. The canvas stays opaque.
  material.blending = T.CustomBlending;
  material.blendEquation = T.AddEquation;
  material.blendSrc = T.OneMinusDstColorFactor;
  material.blendDst = T.OneFactor;
  material.blendSrcAlpha = T.ZeroFactor;
  material.blendDstAlpha = T.OneFactor;
  material.premultipliedAlpha = false;
  const web = new T.Mesh(geometry, material);
  web.frustumCulled = false;
  scene.add(web);

  // Each walk departs from its authored integer pair. Strides coprime to
  // 360 avoid short repeated circuits and the resulting saturated strands.
  const neighbors = [[5,7,12],[7,3,9],[8,6,10],[9,5,7],[5,11,3],
    [6,12,4],[8,5,3],[6,9,5],[12,4,8],[13,7,5]];
  const routes = flowers.map(v => {
    const [i, n, d, , , , excursion] = v.params;
    // The classic walks authored cathedrals: 3, 5, 7 and 24 petals.
    // The chaotic star webs live in the passages between them.
    if (i === 0) return [n, d, 5, 83, 7, 19, 12, 73];
    const ns = neighbors[i], path = [n, d];
    for (let j = 0; j < 3; ++j) {
      const direction = j === 1 ? -1 : 1;
      let stride = d + direction * (j === 2 ? Math.ceil(excursion / 2) : excursion);
      while (stride % 2 === 0 || stride % 3 === 0 || stride % 5 === 0 || path.includes(stride)) stride += direction;
      path.push(ns[j], stride);
    }
    return path;
  });
  let current = -1, began = 0, direction = 1;
  function update(s, width, height, dt) {
    const t = step(s, width, height, dt), idx = s.varIndex | 0;
    if (current !== idx) {
      began = t;
      current = idx;
      direction = idx !== 0 && s.neural[0] < 0 ? -1 : 1; // The classic always counts upward.
    }
    const route = routes[idx], progress = (t - began) / 12;
    const segment = Math.floor(progress);
    const i = (segment * direction & 3) * 2, j = ((segment + 1) * direction & 3) * 2;
    const x = max(0, (progress - segment - .42) / .58);
    uniforms.uMorph.value = x * x * x * (10 + x * (6 * x - 15));
    uniforms.uPair.value.set(route[i], route[i + 1], route[j], route[j + 1]);
    const echoes = (uniforms.uQ.value.y - 1) * (.18 + .82 * s.density);
    geometry.instanceCount = 4193 + 360 * (1 + Math.ceil(echoes));
    web.rotation.z = .087 * t + .08 * s.neural[2];
    const pitch = .12 + .72 * s.cam[1] + .025 * s.neural[1];
    // At 720p keep even the downward tip clear of the 66px toolbar area.
    const baseFrame = idx === 0 ? max(1, min(1, width / height) * 6.4 / 5.6) : 1;
    const short = idx === 0 && width > height ? max(0, 1 - (s.viewportHeight ?? height) / 570) : 0;
    const frame = baseFrame * (1 + .50 * short);
    // Lift the circle slightly to clear the caption above the pill.
    const lift = ((baseFrame - 1) * .26 + short * .18) * height;
    const view = camera.view;
    if (lift && (!view?.enabled || view.offsetY !== lift || view.width !== width || view.height !== height)) {
      camera.setViewOffset(width, height, 0, lift, width, height);
    } else if (!lift && view?.enabled) camera.clearViewOffset();
    orbit(s, facing(s, pitch), pitch, frame);
  }
  return { scene, camera, update, dispose() {
    geometry.dispose();
    material.dispose();
    scene.clear();
  } };
}

const dustVertex = luminous + `
  // position holds a seeded 3D Gaussian. No particle buffer changes after creation.
  in vec4 aOrbit; // angle, layer, radial seed, phase
  in vec2 aStar;  // diameter, luminosity
  out vec4 vLight;
  out float vDefocus;
  out float vJewel;

  vec2 polar(float a) { return vec2(cos(a), sin(a)); }
  // Deepen a color around its own luminance, like light through cut stone.
  vec3 jewel(vec3 c) {
    return max(vec3(0.0), mix(vec3(dot(c, vec3(.2126,.7152,.0722))), c, 1.3));
  }
  float petal(float a, float petals) {
    if (mod(petals, 2.0) == 1.0) return sin(petals * a);
    if (mod(petals, 4.0) == 0.0) return sin(.5 * petals * a);
    return abs(sin(.5 * petals * a));
  }
  void main() {
    float kind = uP.x, petals = uP.y, harmonic = uP.z, radius = uQ.x;
    float layer = aOrbit.y, seed = aOrbit.z, phase = aOrbit.w;
    float t = uPhase * uQ.w;
    // Filaments (8) and petal halo (9) hang on the inner petals and turn with them.
    bool attached = layer > 7.5;
    float dir = attached || mod(layer, 2.0) > .5 ? -1.0 : 1.0;
    float precession = dir * (t * (.046 + .012 * (attached ? 1.0 : layer)) + .09 * uNeural.z);
    float theta = aOrbit.x + dir * .012 * t;
    float lane = floor(seed * 7.0) - 3.0;
    float breathe = sin(.45 * t + (attached ? 1.0 : layer) + .32 * uNeural.x);
    float dome = uQ.y * (1.0 + .18 * sin(uControl.w) + .15 * uNeural.y);
    float sigma = uQ.z * (1.55 - 1.06 * uControl.y);
    float brightness = 1.0;
    vec3 tint = uPri;
    vec3 incandescent = mix(uAcc, vec3(.78,.89,1.0), .42);
    vec3 pearl = mix(uAcc, vec3(1.0,.96,.91), .38);
    // The new lace is written for the open roses. Sphere, spiral and crystal
    // editions keep their own silhouette and only borrow a trace of it.
    float lace = kind == 0.0 ? 1.0 : kind == 6.0 || kind == 7.0 ? .24
      : kind == 1.0 || kind == 5.0 ? .42 : .58;
    lace *= .35 + .80 * uControl.x;
    vec2 p;
    float z = 0.0;
    if (layer == 0.0) {
      float r = (.024 + .22 * seed * seed) * (1.0 + .11 * uAudio.y);
      p = polar(theta) * r * (.22 + .78 * abs(cos(theta * 4.0)));
      z = .08 * cos(4.0 * theta);
      tint = mix(incandescent, uPri, smoothstep(.12, .80, seed));
      sigma *= .33;
      brightness = .39 * (1.0 + .35 * uPulse.x + 1.30 * uPulse.w); // The core blazes on a drop.
    } else if (layer <= 2.0) {
      bool inner = layer == 1.0;
      float r = uP.w * petal(theta, petals) * (inner ? 1.0 : 1.36);
      r *= 1.0 + (inner ? .017 : .036) * lane + .035 * breathe;
      p = polar(theta) * r;
      z = .29 * dome * cos(petals * theta + t * .22);
      sigma *= inner ? .27 : .58;
      tint = inner ? uPri : mix(uPri, uSec, .48 + .27 * sin(theta * petals + t * .19));
      tint = jewel(tint);
      brightness = inner ? 1.53 : 1.04;
      if (kind == 0.0 && !inner) {
        // A ring of linked cobalt circles, as many as there are petals.
        p = uP.w * (1.0 + .018 * lane + .035 * breathe)
          * (.98 * polar(theta) - .40 * polar((petals + 1.0) * theta));
        // Around the ring the circles alternate from cobalt into violet.
        tint = jewel(mix(uPri, uSec, .24 + .20 * sin(theta * petals + t * .19)));
        sigma *= .7;
      }
      if (inner) {
        // White-hot heart and midrib, saturated petal flanks. The light moves
        // from flank to midrib, with fewer photons where all petals meet.
        float reach = abs(r) / max(uP.w, .001);
        float spine = 1.0 - smoothstep(0.0, 2.0, abs(lane));
        tint = mix(tint, incandescent, clamp(.60 * exp(-8.0 * reach * reach)
          + .34 * spine * (1.0 - .55 * reach), 0.0, .85));
        brightness *= mix(.55, 1.0, smoothstep(0.0, .35, reach)) * mix(.80, 1.42, spine);
      }
      if (!inner) precession += 3.14159265 / petals;
    } else if (layer == 6.0) {
      p = (.45 + 3.1 * sqrt(seed)) * polar(theta);
      z = 3.2 * (phase / TAU - .5);
      tint = mix(uPri, uAcc, seed);
      brightness = .28;
    } else if (layer == 7.0) {
      // Six nested roses. Each starts a golden angle further than the last and
      // neighbors drift against each other, so the lace never locks into a ring.
      float shell = floor(6.0 * fract(phase * 3.7));
      float depth = shell / 5.0;
      float lobes = petals * (shell > 2.5 ? 2.0 : 1.0);
      float lobe = abs(cos(.5 * lobes * theta));
      float r = mix(.72 * uP.w, .91 * radius, depth);
      r *= .85 + .15 * pow(lobe, .72) + .008 * lane + .014 * breathe;
      p = polar(theta) * r;
      z = dome * (.34 - .40 * depth + .13 * lobe);
      float counter = mod(shell, 2.0) < 1.0 ? 1.0 : -1.0;
      // Fine scallops run along every edge, against the turn of their own rose.
      float scallop = cos(3.0 * lobes * theta + counter * 1.1 * t + shell);
      p *= 1.0 + .011 * scallop;
      z += .018 * dome * scallop;
      precession = 2.39996323 * shell
        + counter * (t * (.100 - .050 * depth) + .07 * uNeural.z);
      // Jewel in the flanks, pearl on every petal tip and toward the rim.
      tint = jewel(mix(uPri, uSec, .85 * depth));
      tint = mix(tint, pearl, clamp(.50 * pow(lobe, 5.0) + .38 * depth, 0.0, .85));
      sigma *= .11 + .12 * depth;
      brightness = lace * mix(1.60, 2.48, depth) * (.74 + .51 * lobe);
    } else if (layer == 8.0) {
      // Six silk threads leave each petal tip and fan out until they meet the
      // threads of the next petal inside the outer lace.
      float thread = floor(seed * petals * 6.0);
      float side = mod(thread, 6.0) - 2.5;
      float q = aOrbit.x / TAU;
      float tip = (mod(petals, 2.0) > .5 ? .5 : 1.0) * 3.14159265 / petals;
      float a = tip + floor(thread / 6.0) * TAU / petals;
      a += side * TAU / (6.0 * petals) * smoothstep(0.0, 1.0, q)
        + .055 * sign(side) * sin(3.14159265 * q) + .012 * breathe * q;
      p = polar(a) * mix(.98 * uP.w * (1.0 + .035 * breathe), .90 * radius, q);
      z = dome * (.10 * sin(3.14159265 * q) - .06);
      tint = mix(jewel(mix(uPri, uSec, .3 * q)), pearl, .22 + .55 * q);
      sigma *= .10;
      // Dew travels outward along the thread.
      float dew = pow(.5 + .5 * cos(TAU * (q - .16 * t) + thread * 2.4), 10.0);
      brightness = lace * 1.5 * (.46 + 1.05 * dew) * (1.0 - .40 * q);
    } else if (layer == 9.0) {
      // A silky halo that hugs the petal outline and thins with distance.
      float r = uP.w * petal(theta, petals) * (1.02 + .20 * seed * seed + .035 * breathe);
      p = polar(theta) * r;
      z = .29 * dome * cos(petals * theta + t * .22);
      float reach = abs(r) / max(uP.w, .001);
      tint = mix(jewel(mix(uPri, uSec, .55 * seed)), pearl, .42 * reach * reach);
      sigma *= 1.05 + 1.35 * seed;
      brightness = lace * .58 * smoothstep(.10, .62, reach);
    } else {
      bool jewels = layer == 5.0;
      bool veil = layer == 4.0;
      float strand = lane * .017 + .013 * breathe;
      float a = theta + strand;
      if (jewels) {
        a = floor(aOrbit.x * harmonic / TAU) * TAU / harmonic;
        strand = 0.0;
      }
      float h = harmonic * a + .17 * sin(.31 * t) + uNeural.x * .15;
      float R = radius * (veil ? 1.0 : .92);
      float drift = .16 * sin(.21 * t + lane);
      if (kind == 0.0) {
        // Four nested epitrochoids, each turned half a loop against the last.
        // Their overlaps leave the dark almond windows of the lace.
        float veilRing = floor(4.0 * fract(phase * 3.7));
        p = (.51 + .112 * veilRing + .4 * strand) * polar(a)
          - (.118 + .011 * veilRing + .012 * breathe) * polar(h + a + .5 * drift);
        p = spin(veilRing * 3.14159265 / harmonic) * p;
        z = .36 * dome * sin(h);
      } else if (kind == 1.0) {
        float rot = floor(seed * 6.0) * TAU / 18.0 + .12 * breathe;
        float sector = mod(a + TAU / 6.0, TAU / 3.0) - TAU / 6.0;
        p = .5 * polar(a + rot) / max(.5, cos(sector));
        z = dome * sin(3.0 * a + rot);
      } else if (kind == 2.0) {
        float age = fract((lane + 3.0) / 7.0 + .067 * t);
        p = polar(a) * (.17 + .78 * age + .05 * sin(h + .8 * t));
        z = dome * (cos(h) * .32 + age - .5);
        brightness *= sin(3.14159265 * age);
      } else if (kind == 3.0) {
        p = (.69 + strand) * polar(a) + .24 * polar(a - h + drift);
        p = spin(.08 * sin(a * 5.0 + t * .13)) * p;
        z = dome * cos(5.0 * a + drift);
      } else if (kind == 4.0) {
        p = polar(a) * (.68 + strand + .21 * cos(petals * a + t * .21));
        z = .22 * dome * cos(h);
      } else if (kind == 5.0) {
        float segment = a * petals / TAU;
        float edge = floor(segment), f = fract(segment);
        vec2 tip = polar(TAU * (edge + .5) / petals);
        vec2 base = .52 * polar(TAU * (edge + step(.5, f)) / petals);
        p = mix(tip, base, abs(2.0 * f - 1.0)) * (.94 + strand);
        z = dome * (abs(2.0 * f - 1.0) - .5);
      } else if (kind == 6.0) {
        float count = harmonic * 18.0;
        float index = floor(seed * count);
        float lat = 2.0 * (index + .5) / count - 1.0;
        float stalk = jewels ? 1.0 : .34 + .66 * sqrt(aOrbit.x / TAU);
        p = polar(2.39996323 * index) * sqrt(max(0.0, 1.0 - lat * lat)) * stalk;
        z = dome * lat * stalk;
        sigma *= .37;
      } else if (kind == 7.0) {
        float arm = floor(seed * harmonic) * TAU / harmonic;
        p = polar(arm + a + drift) * (.985 * exp(.28 * (a - TAU)));
        z = dome * sin(a + arm);
      } else if (kind == 8.0) {
        float node = floor(seed * harmonic);
        float axis = TAU * node / harmonic;
        vec2 center = (.68 + .11 * cos(3.0 * axis)) * polar(axis);
        p = center + .195 * polar(a + axis + drift) * sin(5.0 * a);
        z = dome * (.48 * sin(3.0 * axis) + .16 * cos(5.0 * a));
        sigma *= .58;
      } else {
        float shell = floor(seed * 9.0);
        float arc = TAU * shell / 9.0 + .18 * breathe;
        vec3 ring = vec3((.83 + .08 * sin(h)) * polar(a), 0.0);
        ring.yz = spin(.53 + .34 * sin(arc + t * .24)) * ring.yz;
        p = spin(arc) * ring.xy;
        z = ring.z * dome * 2.0;
      }
      p *= R;
      tint = mix(uSec, uAcc, .13 + .34 * (.5 + .5 * cos(h + drift)));
      // Rose quartz and amethyst are separate grains, not one averaged mauve.
      if (kind == 0.0) tint *= mix(vec3(.74,.64,1.16), vec3(1.50,.90,.80), fract(phase * 5.3));
      if (jewels) tint = uAcc;
      sigma *= jewels ? .52 : (veil ? 2.2 : .44);
      brightness *= (jewels ? .63 : (veil ? .86 : 1.66)) * (.19 + .97 * uControl.x);
    }
    float radial = length(p) / radius;
    float mp = melPitch();
    if (layer == 3.0 || layer == 4.0) {
      // The nebula thins and pales outward, so the lotus holds the light. The fine
      // lace in front of it keeps its glow up to the rim.
      float outer = smoothstep(.42, .98, radial);
      tint = mix(tint, uAcc, .20 * outer);
      brightness *= mix(1.0, kind == 0.0 ? .44 : .76, outer);
    }
    if (layer == 6.0) {
      // Thousands of stardust motes drift independently on hihat + hatPhase.
      p += .12 * uInstB.x * vec2(cos(uInstPhase.w + 3.0 * phase), sin(1.1 * uInstPhase.w + 2.0 * phase));
    } else {
      z += dome * (1.0 - radial * radial);
      // Twelvefold petals separate by inner (melody+pitch), mid (chords), and outer (bassline) rings.
      if (layer < 1.5 || layer > 8.5) {
        p *= 1.0 + .085 * uInstA.w * (.70 + .80 * mp);
        z += .16 * uInstA.w * (.50 + .90 * mp) * (.60 + .40 * cos(petals * theta - uInstPhase.y));
        brightness *= 1.0 + .42 * uInstA.w;
      } else if (layer < 2.5 || layer > 6.5) {
        p *= 1.0 + .075 * uInstB.y * (.65 + .35 * sin(uInstPhase.z + layer));
        z += .14 * uInstB.y * sin(petals * theta + uInstPhase.z);
        brightness *= 1.0 + .38 * uInstB.y;
      } else {
        p *= 1.0 + .065 * uInstA.y * (.50 + .50 * sin(uInstPhase.x + 3.0 * radial));
        z += .12 * uInstA.y * cos(harmonic * theta - uInstPhase.x);
        brightness *= 1.0 + .32 * uInstA.y;
      }
      // Snare ripples golden pollen waves radially outward through the lotus.
      float pollen = uInstA.z * pow(.5 + .5 * cos(TAU * (1.6 * radial - .45 * uInstPhase.w)), 6.0);
      tint = mix(tint, mix(uAcc, vec3(1.0, .86, .45), .45), .65 * pollen);
      z += .08 * pollen;
      float wave = sin(17.0 * radial - 3.7 * t);
      // The ripple swells with the energy of the music. A kick opens the petals by a
      // tenth and the outer lace hardly at all, so the flower stays inside its frame.
      p *= 1.0 + (.022 * uAudio.y + .022 * uSwell) * wave
        + uSwell * (.02 + .09 * (1.0 - smoothstep(.45, 1.0, radial)));
      z += (.030 * uAudio.y + .050 * uSwell) * wave;
      brightness *= 1.0 + .16 * uAudio.w + .32 * uPulse.x + .40 * uPulse.w + 1.15 * pollen;
    }
    if (kind == 4.0 && layer > 0.0 && layer != 6.0) {
      p = spin(precession) * p;
      vec2 yz = spin(dir * .94) * vec2(p.y, z);
      p.y = yz.x;
      z = yz.y;
      precession = dir * .56;
    }
    vec3 point = vec3(spin(precession) * p, z) + position * sigma * (1.0 + .23 * sin(phase + .34 * t));
    // Tactile hover bloom ("blaadjes bewegen"): stardust lotus petals part, bloom & swirl around your cursor!
    if (uPointer.z > .001 && layer != 6.0) {
      vec2 pCursor = (uPointer.xy - .5) * 3.8;
      vec2 dp = point.xy - pCursor;
      float d2 = dot(dp, dp);
      float pEnv = exp(-1.1 * d2) * uPointer.z * (.45 + .85 * uPointer.w);
      float pWave = sin(6.0 * sqrt(d2) - 4.2 * t);
      point.xy += dp * inversesqrt(max(d2, 1e-8)) * (.22 * pEnv) + uPointerVel.xy * (.16 * pEnv);
      point.z += (.24 * pEnv * (.5 + .5 * pWave));
      brightness *= 1.0 + .75 * pEnv;
    }
    // Click-rift supernova: lotus tiers & stardust motes explode into a glowing spherical galaxy ring around the rift, orbit cleanly, and condense back.
    float riftStarBoost = 0.0;
    if (uRift.w > 0.001) {
      float rPow = uRift.w, rAge = uRift.z, rSeed = uRiftMeta.x, rShock = uRiftMeta.z, rTear = uRiftMeta.w;
      vec3 rc = uRiftWorld.xyz;
      float sScale = max(1.0, uRiftWorld.w * 0.90);
      vec3 d = point - rc;
      float dist = length(d);
      vec3 dirR = dist > 1e-4 ? d / dist : uRiftRight;
      float gDir = mod(floor(rSeed), 2.0) < 0.5 ? 1.0 : -1.0;
      float blast = rPow * smoothstep(0.0, 0.08, rAge) * exp(-1.05 * max(0.0, rAge - 0.14));
      float sd = (dist - rShock * sScale * 1.15) / (0.35 * sScale);
      float shock = exp(-(sd * sd)) * rPow * exp(-0.40 * rAge);
      float galMix = smoothstep(0.20, 0.70, rAge) * (1.0 - smoothstep(1.90, 3.55, rAge))
        * clamp(rPow / 0.95, 0.0, 1.15) * (0.46 + 0.54 * clamp(rTear, 0.0, 1.2));
      galMix = clamp(galMix, 0.0, 0.94);
      float condense = smoothstep(1.90, 2.55, rAge) * (1.0 - smoothstep(3.40, 4.50, rAge)) * rPow;
      // 1) Supernova outward burst from the click singularity.
      vec3 exploded = point + dirR * ((0.95 * blast + 0.58 * shock) * (0.45 + 0.85 * seed) * sScale)
        + position * (0.26 * blast * sScale);
      // 2) Glowing tilted spherical galaxy ring orbiting cleanly around rc.
      float gTilt = 0.52 * sin(rSeed * 1.37), gRoll = 0.45 * cos(rSeed * 2.11);
      vec3 gx = uRiftRight * cos(gRoll) + uRiftUp * sin(gRoll);
      vec3 gy0 = -uRiftRight * sin(gRoll) + uRiftUp * cos(gRoll);
      vec3 gy = gy0 * cos(gTilt) + uRiftFwd * sin(gTilt);
      vec3 gz = -gy0 * sin(gTilt) + uRiftFwd * cos(gTilt);
      float arms = 3.0 + mod(floor(rSeed), 4.0);
      float gAng = aOrbit.x + gDir * rAge * (2.5 - 1.05 * seed) + 0.62 * layer;
      vec3 gLocal;
      if (layer < 0.5) {
        float cR = (0.24 + 0.34 * seed) * sScale * 0.72;
        gLocal = vec3(cR * cos(gAng * 1.4), cR * sin(gAng * 1.4), 0.16 * sScale * sin(phase + 2.0 * rAge));
      } else if (layer < 2.5 || layer > 6.5) {
        float gR = (0.58 + 0.48 * rTear + 0.64 * seed + 0.16 * sin(arms * gAng - 1.8 * rAge)) * sScale * 0.80;
        float gZ = (0.16 * sin(arms * gAng + phase) + 0.12 * (seed - 0.5)) * sScale;
        gLocal = vec3(gR * cos(gAng), gR * sin(gAng), gZ);
      } else {
        float lat = (seed * 2.0 - 1.0) * 0.90;
        float eqR = sqrt(max(0.0, 1.0 - lat * lat));
        float sphR = (0.86 + 0.42 * rTear + 0.30 * fract(phase * 3.1)) * sScale * 0.86;
        gLocal = vec3(sphR * eqR * cos(gAng), sphR * eqR * sin(gAng), sphR * lat);
      }
      vec3 galPos = rc + gx * gLocal.x + gy * gLocal.y + gz * gLocal.z;
      point = mix(exploded, galPos, galMix);
      if (condense > 0.001) {
        vec2 cRel = point.xy - rc.xy;
        point.xy = rc.xy + spin(gDir * 0.55 * condense * (1.0 - galMix)) * cRel;
      }
      riftStarBoost = clamp(0.85 * shock + 0.45 * galMix * (0.45 + 0.55 * seed) + 0.45 * condense, 0.0, 1.25);
      tint = mix(tint, mix(pearl, incandescent, 0.45), clamp(0.26 * shock + 0.14 * galMix, 0.0, 0.42));
      brightness *= 1.0 + 0.28 * riftStarBoost;
    }
    vec4 mv = modelViewMatrix * vec4(point, 1.0);
    gl_Position = projectionMatrix * mv;

    float twinkle = .63 + .22 * sin(phase + uPhase * (.72 + 1.64 * seed))
                       + .15 * sin(2.3 * phase + .73 * uPhase);
    // A rare, brief glint travels from grain to grain.
    float glint = .5 + .5 * sin(3.1 * phase + uPhase * (.5 + seed));
    twinkle += .9 * pow(glint, 24.0);
    // The snare, air, and hihat set grains sparkling independently on hatPhase.
    float hatTwinkle = uInstB.x * pow(.5 + .5 * sin(4.7 * phase + 2.4 * uInstPhase.w + 9.0 * seed), 8.0);
    twinkle += (1.20 * uPulse.y + 1.60 * uPulse.z) * pow(glint, 8.0) + 1.85 * hatTwinkle;
    vJewel = layer == 5.0 && seed > .94 ? 1.0 : 0.0;
    vDefocus = smoothstep(.19, 1.35, abs(-mv.z - (6.5 - dome * .87)));
    float px = min(uSize.x, uSize.y) / 1080.0;
    float grain = layer == 7.0 ? 1.22 : 1.0;
    float size = grain * aStar.x * (1.02 + .22 * uAudio.y + .22 * uSwell + .16 * uPulse.z + .32 * hatTwinkle + .42 * riftStarBoost)
      * px * 6.5 / max(.12, -mv.z);
    float star = vJewel * (1.0 + .90 * uPulse.y + .50 * uPulse.z + .65 * uInstA.z + .55 * uInstB.x);
    gl_PointSize = clamp(size * (1.0 + .5 * vDefocus + 2.2 * star), 1.4, 4.6 + 6.0 * star);
    float exposure = 1.25 * (.49 + .65 * uControl.z) * (.58 + .56 * min(px, 1.0));
    exposure *= 1.0 + vJewel * (.7 + uAudio.z + 2.4 * uPulse.y + 1.4 * uPulse.z) + .08 * uNeural.w;
    vLight = vec4(tint, twinkle * brightness * aStar.y * exposure);
  }
`;
const dustFragment = `
  in vec4 vLight;
  in float vDefocus;
  in float vJewel;
  out vec4 fragColor;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float rr = dot(q, q);
    float disc = 1.0 - smoothstep(.48, 1.0, rr);
    float energy = mix(exp(-7.0 * rr) + .23 * exp(-2.2 * rr), .27, vDefocus);
    float spikes = exp(-24.0 * min(abs(q.x), abs(q.y))) * exp(-2.0 * rr);
    vec3 encoded = linearToOutputTexel(vec4(vLight.rgb, 1.0)).rgb;
    // Shoulder per grain: a bright grain saturates in its own hue, not to white.
    float glow = vLight.a * (energy + vJewel * spikes) * disc;
    fragColor = vec4(encoded * (1.0 - exp(-1.2 * glow)), 1.0);
  }
`;

function stardustLotus(T) {
  const { scene, camera, uniforms, step, orbit, facing } = stage(T, mandalas, 34, 6.5);
  // Heart, two petal rings, lace, veil, jewels, far dust, then the nested roses,
  // the silk threads between petals and lace, and the halo around the petals.
  const counts = [4000, 14000, 10000, 9500, 5000, 2000, 3000, 20500, 8000, 11000];
  const count = counts.reduce((a, b) => a + b, 0);
  const scatter = new Float32Array(count * 3);
  const orbits = new Float32Array(count * 4);
  const stars = new Float32Array(count * 2);
  let seed = 0x85ebca6b;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed + .5) / 4294967296;
  }
  for (let i = 0; i < scatter.length; i += 2) {
    const r = Math.sqrt(-2 * Math.log(random())), a = random() * TAU;
    scatter[i] = r * cos(a);
    scatter[i + 1] = r * sin(a);
  }
  let index = 0;
  for (let layer = 0; layer < counts.length; ++layer) {
    for (let j = 0; j < counts[layer]; ++j, ++index) {
      orbits[4 * index] = TAU * ((j + random()) / counts[layer]);
      orbits[4 * index + 1] = layer;
      orbits[4 * index + 2] = random();
      orbits[4 * index + 3] = random() * TAU;
      stars[2 * index] = 1.65 + 2.6 * random() ** 3;
      stars[2 * index + 1] = .42 + 1.65 * random() ** 4;
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(scatter, 3));
  geometry.setAttribute('aOrbit', new T.BufferAttribute(orbits, 4));
  geometry.setAttribute('aStar', new T.BufferAttribute(stars, 2));
  const material = lightMaterial(T, uniforms, dustVertex, dustFragment);
  const starscape = new T.Points(geometry, material);
  starscape.frustumCulled = false;
  scene.add(starscape);

  function update(s, width, height, dt) {
    step(s, width, height, dt);
    const pitch = .05 + .69 * s.cam[1] + .025 * s.neural[1];
    const laceRoom = uniforms.uP.value.x === 0 ? 1.20 : 1;
    orbit(s, facing(s, pitch), pitch, laceRoom * max(1, uniforms.uQ.value.x / 1.78));
  }
  return { scene, camera, update, dispose() {
    geometry.dispose();
    material.dispose();
    scene.clear();
  } };
}
