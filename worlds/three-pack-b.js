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
  };
  // The brain already shapes the sound, so only take off the zipper here (16 ms).
  // pulse holds kick, snare, air and drop, for light and color. uSwell is the kick
  // eased over a few frames, for anything that moves: matter never jumps.
  const felt = new Float32Array(4), pulse = new Float32Array(4);
  let phase = 0, pace = 0, primed = false;
  function step(s, w, h, dt) {
    const gap = max(0, dt || 0), quick = primed ? 1 - Math.exp(-gap / .016) : 1;
    const heard = s.audio ?? silence, hit = s.pulse ?? silence;
    for (let i = 0; i < 4; ++i) {
      felt[i] += (min(1.5, max(0, heard[i] || 0)) - felt[i]) * quick;
      pulse[i] = tame(hit[i]);
    }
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
  }
  // Planar flowers always bloom toward the viewer. The endless autonomous yaw
  // becomes a sway of .42, a drag adds its own bounded turn in its own
  // direction, and both narrow as the pitch rises: at most .82 rad together.
  function facing(s, pitch) {
    const user = s.yawUser || 0;
    return (.42 * sin(s.cam[0] - user) + .4 * sin(user)) * cos(pitch);
  }
  return { scene, camera, primary, secondary, accent, uniforms, felt, pulse, step, orbit, facing };
}

// Sweep a closed, two-segment bevel profile around the aperture. Each ring
// shares its miter coordinates with adjacent walls, but retains face normals.
function frameGeometry(T, x, y, beam, depth, arch) {
  const positions = [], normals = [], uv = [], indices = [];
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
  const boundary = contour(0);
  for (let i = 0; i < boundary.length; ++i) {
    const next = (i + 1) % boundary.length;
    const dx = boundary[next][0] - boundary[i][0], dy = boundary[next][1] - boundary[i][1];
    const len = Math.hypot(dx, dy), base = positions.length / 3;
    for (const [b, z, side, front] of profile) {
      const path = contour(b);
      for (const k of [i, next]) {
        positions.push(path[k][0], path[k][1], z);
        normals.push(side * dy / len, -side * dx / len, front);
        uv.push(b / beam, z / depth + .5);
      }
    }
    for (let j = 0; j < profile.length; ++j) {
      const a = base + j * 2, b = base + ((j + 1) % profile.length) * 2;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  return geometry;
}

function galleryMaterial(T, uniforms, glass) {
  const material = glass
    ? new T.MeshPhysicalMaterial({ transmission: .72, thickness: .34, ior: 1.46, clearcoat: .48 })
    : new T.MeshStandardMaterial();
  material.toneMapped = false;
  material.onBeforeCompile = shader => {
    shader.uniforms.uGallery = uniforms.uControl;
    shader.uniforms.uFinish = uniforms.uP;
    shader.uniforms.uBrass = uniforms.uSec;
    shader.uniforms.uLantern = uniforms.uAcc;
    shader.uniforms.uPulse = uniforms.uPulse;
    shader.vertexShader = `
      varying vec3 vStone;
      varying vec2 vBand;
      varying float vFacet;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vStone = position;
      vBand = uv;
      vFacet = normal.z;
    `);
    shader.fragmentShader = `
      varying vec3 vStone;
      varying vec2 vBand;
      varying float vFacet;
      uniform vec4 uGallery, uFinish, uPulse;
      uniform vec3 uBrass, uLantern;
    ` + shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      // Plaster tooth fades out before it goes subpixel, so it never fizzes.
      vec3 cell = fract(floor(vStone * 110.0) * vec3(.1031,.11369,.13787));
      cell += dot(cell, cell.yzx + 19.19);
      vec3 toothPx = fwidth(vStone) * 110.0;
      float tooth = 1.0 - smoothstep(.6, 1.5, max(toothPx.x, max(toothPx.y, toothPx.z)));
      float grain = (fract((cell.x + cell.y) * cell.z) - .5) * tooth;
      float stone = smoothstep(.25, .75, roughness);
      float vein = abs(sin(dot(vStone, vec3(2.9,1.7,2.3))
        + 1.6 * sin(dot(vStone, vec3(-1.9,3.1,1.3)))));
      vein = 1.0 - smoothstep(0.0, .22, vein);
      diffuseColor.rgb *= 1.0 + grain * (.02 + .07 * stone) - .055 * vein * stone;
      roughnessFactor = clamp(roughnessFactor + .035 * grain, .04, 1.0);
      float band = abs(vBand.x - .5);
      float aa = max(.001, fwidth(band));
      float seam = 1.0 - smoothstep(.026 - aa, .026 + aa, band);
      float inlay = uFinish.x == 3.0 ? 1.0 :
        (uFinish.x == 1.0 || uFinish.x == 6.0 ? smoothstep(.38, .9, uGallery.x) : 0.0);
      seam *= inlay * step(.97, abs(2.0 * vBand.y - 1.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, uBrass, seam);
      roughnessFactor = mix(roughnessFactor, .23, seam);
    `).replace('#include <metalnessmap_fragment>', `
      #include <metalnessmap_fragment>
      metalnessFactor = mix(metalnessFactor, .83, seam);
    `).replace('#include <opaque_fragment>', `
      // Analytic softboxes in the reflected view, including the bevels.
      vec3 ray = reflect(-geometryViewDir, normal);
      float strip = 1.0 - smoothstep(.025, .06 + .35 * roughnessFactor,
        abs(abs(ray.x + .21 * ray.y) - .62));
      float panel = smoothstep(.23, .93, ray.y);
      float studio = .05 + .32 * panel * (1.0 + .70 * uPulse.x)
        + .79 * strip * (1.0 + .90 * uPulse.y + .50 * uPulse.w);
      if (uFinish.x == 8.0) studio += .11 * smoothstep(-.8, .45, ray.x);
      outgoingLight += studio * (metalnessFactor * diffuseColor.rgb +
        (uFinish.x == 4.0 ? vec3(.14,.20,.24) : vec3(0.0)));
      // Obsidian is drawn by its reflections, or it would vanish in the void.
      if (uFinish.x == 3.0) {
        float graze = pow(1.0 - clamp(dot(geometryViewDir, normal), 0.0, 1.0), 5.0);
        outgoingLight += (.012 + studio * (.14 + .48 * graze)) * vec3(.93,.96,1.0) * (1.0 - seam);
      }
      float albedo = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
      #if NUM_DIR_LIGHTS > 0
        // Object normals mix side and front only on a bevel: 0 on every flat
        // face, 1 at 45 degrees. The key is the sole shadow caster, so index 0.
        float bevelEdge = 4.0 * vFacet * vFacet * max(0.0, 1.0 - vFacet * vFacet);
        vec3 keyRay = directionalLights[0].direction;
        float rake = pow(clamp(dot(normal, normalize(keyRay + geometryViewDir)), 0.0, 1.0), 14.0);
        float skim = pow(1.0 - clamp(dot(geometryViewDir, normal), 0.0, 1.0), 3.0)
          * max(0.0, dot(normal, keyRay));
        // Received light includes the shadow map, so stone and obsidian edges
        // in a well stay dark. Bronze and chrome live off the room instead.
        vec3 received = reflectedLight.directDiffuse;
        float exposed = max(smoothstep(.60, .90, metalnessFactor), smoothstep(.12, .55,
          max(received.r, max(received.g, received.b)) / max(albedo, 1e-4)));
        outgoingLight += bevelEdge * exposed * (1.0 - seam) * (.08 + .75 * rake + .45 * skim)
          * (1.0 + 1.60 * uPulse.y)
          * mix(vec3(1.0,.98,.95), diffuseColor.rgb, .75 * metalnessFactor);
      #endif
      outgoingLight += seam * uBrass * (uFinish.x == 3.0 ? .55 : .29)
        * (1.0 + 1.20 * uPulse.y + .90 * uPulse.w);
      // A lantern in the crossing. The camera always looks at the origin from ten
      // units away, so in view space the center sits at (0, 0, -10). It is dark in
      // silence, breathes on the kick and floods the depth of the portals on a drop.
      vec3 toCenter = vViewPosition - vec3(0.0, 0.0, 10.0);
      float gapToCenter = max(length(toCenter), 1e-4);
      float inward = max(0.0, dot(normal, toCenter / gapToCenter));
      outgoingLight += (diffuseColor.rgb + .05) * uLantern * (.12 + .88 * inward)
        * exp(-.42 * gapToCenter * gapToCenter) * (.45 * uPulse.x + 1.10 * uPulse.w);
      // Shadow toe, relative to albedo: unlit plaster falls to black instead
      // of gray, while naturally dark stone keeps its modelling.
      float peak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
      float toeK = (uFinish.x == 0.0 ? .026 : .042) * (1.0 + .80 * uPulse.w);
      float toe = peak / max(peak + toeK * albedo, 1e-5);
      outgoingLight *= toe;
      peak *= toe;
      // Preserve the host's highlight knee for luminous worlds; let Alabaster
      // Paradox reach crisp museum white on obsidian without triggering bloom haze.
      float knee = uFinish.x == 0.0 ? .78 : .68;
      float room = (uFinish.x == 0.0 ? .115 : .147) + .04 * uPulse.y + .06 * uPulse.w;
      if (peak > knee) outgoingLight *= (knee + room * (1.0 - exp(-6.8 * (peak - knee)))) / peak;
      #include <opaque_fragment>
    `);
  };
  return material;
}

function catoptric(T, { shadowMapSize = 2048 } = {}) {
  const { scene, camera, primary, secondary, accent, uniforms, felt, pulse, step, orbit } = stage(T, sculptures, 0, 10);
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

  const stone = galleryMaterial(T, uniforms, false);
  const detail = galleryMaterial(T, uniforms, false);
  const glass = galleryMaterial(T, uniforms, true);
  const geometries = [];
  const cycleAxis = new T.Vector3(1, 1, 1).normalize();
  const xAxis = new T.Vector3(1, 0, 0), yAxis = new T.Vector3(0, 1, 0), zAxis = new T.Vector3(0, 0, 1);
  const turn = new T.Quaternion();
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
      const geo = frameGeometry(T, x, y, beam, depth, arch);
      geometries.push(geo);
      return geo;
    }
    function place(parent, geo, mat) {
      const mesh = new T.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    // spin is a constant turning rate around the hinge, on top of its small swing.
    function track(node, axis, hinge, offset, gain = 1, spin = 0) {
      tracks.push({ node, origin: node.position.clone(), base: node.quaternion.clone(),
        slide: axis.clone().applyQuaternion(node.quaternion), hinge, offset, gain, spin });
    }

    if (layout === 9) {
      // A cruciform nave. Two rows of vaulted portals cross at right angles and
      // leave the crossing open. Three long frames, one per axis, interlock at
      // the crossing as Borromean rings do. The two level ones run on through
      // every arch and every turning rib.
      const portal = frame(.74, 1.05, b, d, true);
      const rib = frame(.64, .64, .10, .12, false);
      const beam = frame(.28, 1.95, .10, .12, false);
      for (let arm = 0; arm < 4; ++arm) {
        // Arms point to +Z, +X, -Z, -X. Each owns its sector: portals start at
        // .80 along the arm and stay within .74 across it, swing included.
        const heading = arm * PI / 2, dx = sin(heading), dz = cos(heading), way = arm % 2 ? -1 : 1;
        for (let bay = 0; bay < 2; ++bay) {
          const r = .92 + .60 * bay, m = place(group, portal, stone);
          m.position.set(r * dx, 0, r * dz);
          m.rotation.y = heading;
          track(m, yAxis, yAxis, heading + bay * PI / 2);
        }
        // A square rib turns in its own slab between two portals. Its open
        // half width of .54 clears the beam, whose far corner sits at .29.
        const m = place(group, rib, detail);
        m.position.set(1.22 * dx, 0, 1.22 * dz);
        m.rotation.y = heading;
        track(m, zAxis, zAxis, heading, 0, .34 * way);
      }
      // Three equal frames share one center: long in X, Y and Z, narrow in Y, Z
      // and X. Each passes through the opening of the next and around the third.
      // Their rails keep .18 from the center, their neighbors are .06 thick,
      // so a slide along the long axis and a 3 degree twist never touch.
      for (let i = 0; i < 3; ++i) {
        const m = place(group, beam, i === 1 ? detail : stone);
        if (i === 0) m.rotation.z = PI / 2;
        else if (i === 1) m.rotation.y = PI / 2;
        else m.rotation.x = PI / 2;
        track(m, yAxis, yAxis, i * TAU / 3, 1.4);
      }
      for (const [y, size, rate] of [[1.29, .62, .27], [1.53, .46, -.38], [-1.29, .74, -.18]]) {
        // Lantern above and plinth below the crossing, each in its own layer.
        const m = place(group, frame(size, size, .11, .11, false), y > 0 ? detail : stone);
        m.position.y = y;
        m.rotation.x = PI / 2;
        track(m, zAxis, zAxis, y, 0, rate);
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
          place(cage, shells[j], j === 1 ? detail : stone).quaternion.setFromAxisAngle(cycleAxis, i * TAU / 3);
        }
        track(cage, zAxis, [xAxis, yAxis, zAxis][j], j * TAU / 3, .4);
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
      const m = place(group, geo, mat);
      switch (layout) {
        case 0: {
          // Three parallel sheets per axis. A sheet reaches at most
          // .52 + .11 + 2.2 * sin(4 deg) = .79 along its normal, inside the
          // crossing aperture (.96). End beams stay beyond 1.84, clear of 1.2.
          // Sheets of one axis share a phase, so their .30 gap is constant.
          const axis = TAU * (i % 3) / 3;
          m.quaternion.setFromAxisAngle(cycleAxis, axis);
          m.translateZ((Math.floor(i / 3) - 1) * .52);
          track(m, xAxis, yAxis, axis);
          break;
        }
        case 1:
          m.position.set(1.01 * sin(q), k * .56, 1.01 * cos(q));
          m.rotation.set(-PI / 2, q, 0, 'YXZ');
          track(m, xAxis, xAxis, q);
          break;
        case 3:
          m.position.set(.56 * sin(q), .2 * cos(q), k * .78);
          track(m, yAxis, zAxis, q);
          break;
        case 4:
          // Two parallel pairs. Inner edge .94 clears opposing slabs
          // (.4 + .17 + 1.2 * sin(7 deg)); slide only along the long axis.
          if (i >= 2) m.quaternion.setFromAxisAngle(cycleAxis, TAU / 3);
          m.translateZ(sign * .4);
          track(m, xAxis, xAxis, q);
          break;
        case 5:
          m.position.set(1.85 * sin(q), 0, 1.85 * cos(q));
          m.rotation.y = q;
          track(m, yAxis, zAxis, q);
          break;
        case 6:
          m.position.set(.21 * sign, k * .48, 0);
          m.rotation.set(-PI / 2, sign * .38, 0, 'YXZ');
          track(m, xAxis, yAxis, i * PI + .23 * i);
          break;
        case 7:
          m.position.set(1.94 * cos(q), 1.94 * sin(q), 0);
          m.rotation.set(PI / 2, 0, q, 'ZXY');
          m.rotateZ(q / 2);
          track(m, xAxis, xAxis, q);
          break;
        case 8:
          m.position.z = k * .61;
          track(m, xAxis, zAxis, q);
          break;
      }
    }
  }

  function update(s, width, height, dt) {
    const t = step(s, width, height, dt), idx = s.varIndex | 0;
    const p = uniforms.uQ.value, a = felt, n = s.neural;
    for (let j = 0; j < groups.length; ++j) groups[j].visible = j === idx;
    // Every position is a function of the integrated phase alone. A beat may
    // touch the light on the stone, never the place where the stone stands.
    const tracks = motions[idx];
    for (let j = 0; j < tracks.length; ++j) {
      const m = tracks[j], angle = t * .63 + m.offset;
      m.node.position.copy(m.origin).addScaledVector(m.slide, p.x * sin(angle) * m.gain);
      m.node.quaternion.copy(m.base).multiply(
        turn.setFromAxisAngle(m.hinge, p.y * DEG * cos(angle) + m.spin * t));
    }
    root.rotation.set(.09 * sin(.21 * t) + .05 * n[2], .16 * t,
      .16 * s.cam[3] + .1 * sin(.31 * t) + .04 * n[3]);
    stone.color.copy(primary);
    detail.color.copy(secondary);
    if (idx === 6) detail.color.multiply(accent).lerp(accent, .33);
    glass.color.copy(primary);
    stone.roughness = detail.roughness = glass.roughness = p.z;
    stone.metalness = idx === 8 ? .94 : idx === 3 ? .32 : .015;
    detail.metalness = idx === 4 ? .35 : idx === 6 ? .76 : idx === 9 ? .58 : .09;
    if (idx === 9) detail.roughness = .46 - .06 * min(1, a[3]);
    // Rake the key across the view, never along it: one white plane, one
    // half tone from the kicker, one plane left to the dark.
    const az = (p.w + 40) * DEG + .19 * n[0], back = .33 * n[1] - 1.45;
    // In the cathedral the sun stands lower, so arch falls across arch.
    key.position.set(8.8 * sin(az), idx === 9 ? 6.1 : 8.2, 8.8 * cos(az));
    key.intensity = (2.15 + 2.65 * s.light) * (.85 + .3 * s.resonance + .07 * a[1])
      * (idx === 0 || idx === 9 ? 1.18 : 1) // Alabaster reads as lit white, not mid gray.
      * (1 + .34 * pulse[0] + .30 * pulse[3]);
    fill.intensity = (.17 - .1 * s.resonance) * (1 - .5 * pulse[3]);
    rim.position.set(6 * sin(back), 2, -6 * cos(back));
    rim.color.copy(accent);
    rim.intensity = .22 + .42 * s.light + .2 * a[2] + .26 * min(1, a[3])
      + .70 * pulse[1] + .35 * pulse[2] + .60 * pulse[3];
    orbit(s, (idx === 8 ? .26 : .636) + s.cam[0] + .11 * sin(.11 * t),
      (idx === 8 ? .09 : .35) + .67 * s.cam[1] + .025 * n[1], extents[idx]);
  }
  function dispose() {
    for (const geo of geometries) geo.dispose();
    stone.dispose();
    detail.dispose();
    glass.dispose();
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
  uniform vec4 uPulse; // kick, snare, air, drop
  uniform float uPhase, uSwell;
  uniform vec2 uSize;
  const float TAU = 6.28318530718;
  mat2 spin(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
`;
function lightMaterial(T, uniforms, vertexShader, fragmentShader) {
  return new T.ShaderMaterial({
    glslVersion: T.GLSL3, uniforms, vertexShader, fragmentShader,
    blending: T.AdditiveBlending, premultipliedAlpha: true, transparent: true,
    depthWrite: false, depthTest: false, toneMapped: false,
  });
}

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
  float petalReach; // |r| of the last flower() call: 0 at the bindu, 1 at a tip.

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
    petalReach = abs(r);
    float lift = uP.w * (1.0 + .07 * uAudio.y + .32 * uSwell); // The kick raises the petals.
    float wave = uQ.x * theta + .27 * uPhase + uControl.w + layer * .68;
    float z = lift * cos(wave);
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
    return vec3(spin(shift + echo) * p * (1.0 - .033 * layer), z);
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
    vHead = head ? 1.0 : 0.0;
    vec2 corner = position.xy;
    vPlane = vec2(1.0); // Only the head is exempt from the core attenuation.
    vSpan = vec2(0.0);
    if (head) {
      vec4 clip = projectionMatrix * modelViewMatrix * vec4(tracer(cursor), 1.0);
      clip.xy += corner * (17.0 * pixels) * (1.0 + .70 * uPulse.y + .40 * uPulse.w) * 2.0 / uSize * clip.w;
      gl_Position = clip;
      vTint = sRGBTransferOETF(vec4(mix(uAcc, vec3(1.0), .62), 1.0)).rgb;
      vPower = 1.0 + .90 * uPulse.y + .40 * uPulse.w;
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
          + .06 * uPhase + .08 * uAudio.z + .07 * uNeural.w + .18 * uPulse.z;
        float sway = .5 + .5 * cos(TAU * hue);
        vec3 body = mix(uPri, uSec, sway);
        vec3 prism = .5 + .5 * cos(TAU * (hue + vec3(0.0,.33,.67)));
        body = mix(body, 1.15 * prism * prism, spectral ? .58 : 0.0);
        body += (spectral ? .06 : .17) * uAcc * prism * (1.0 + 1.5 * uPulse.z);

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
          vPower = .62 * twins * exposure * mix(.80, 1.28 + 1.20 * uPulse.y, spark) * mix(1.0, .62, core);
          if (layer > .5) vPower *= .9;
        }
      }
    }
    vec4 A = projectionMatrix * modelViewMatrix * vec4(a, 1.0);
    vec4 B = projectionMatrix * modelViewMatrix * vec4(b, 1.0);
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
  uniform vec4 uPulse;
  out vec4 fragColor;
  void main() {
    float d = abs(vLocal.y), radius = length(vPlane);
    // Star chords fluoresce: a wider halo, and extra light toward the tips.
    float amount = clamp(vWidth + .5 - d, 0.0, min(1.0, 2.0 * vWidth))
      + (.10 + .07 * vSpark) * (1.0 + .70 * uPulse.y + 1.10 * uPulse.w) * exp(-d*d);
    amount *= 1.0 + (.26 + .90 * uPulse.y) * vSpark * smoothstep(.62, 1.0, radius);
    // Chords crowd toward the axis as 1/r. Thin them there, so the core
    // stays a readable star instead of an additive white hole.
    amount *= mix(.36, 1.0, smoothstep(0.0, .48, radius));
    // All 360 chords also end on the outline. Dim their last three percent, and
    // the rim of the disc, so the silhouette keeps its color.
    amount *= 1.0 - vSpan.y * (.50 * smoothstep(.94, 1.0, abs(vSpan.x))
      + .28 * smoothstep(.96, 1.0, radius));
    if (vHead > .5) {
      float rr = dot(vLocal, vLocal);
      amount = (.70 * exp(-30.0 * rr) + .28 * exp(-6.0 * rr)) * (1.0 - smoothstep(.7, 1.0, rr));
    }
    fragColor = vec4(vTint * amount * vPower, 1.0);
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
    float precession = dir * (t * (.023 + .009 * (attached ? 1.0 : layer)) + .09 * uNeural.z);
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
      precession = 2.39996323 * shell
        + counter * (t * (.041 - .021 * depth) + .07 * uNeural.z);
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
      float dew = pow(.5 + .5 * cos(TAU * (q - .045 * t) + thread * 2.4), 10.0);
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
    if (layer == 3.0 || layer == 4.0) {
      // The nebula thins and pales outward, so the lotus holds the light. The fine
      // lace in front of it keeps its glow up to the rim.
      float outer = smoothstep(.42, .98, radial);
      tint = mix(tint, uAcc, .20 * outer);
      brightness *= mix(1.0, kind == 0.0 ? .44 : .76, outer);
    }
    if (layer != 6.0) {
      z += dome * (1.0 - radial * radial);
      float wave = sin(17.0 * radial - 3.7 * t);
      // The ripple swells with the energy of the music. A kick opens the petals by a
      // tenth and the outer lace hardly at all, so the flower stays inside its frame.
      p *= 1.0 + (.022 * uAudio.y + .022 * uSwell) * wave
        + uSwell * (.02 + .09 * (1.0 - smoothstep(.45, 1.0, radial)));
      z += (.030 * uAudio.y + .050 * uSwell) * wave;
      brightness *= 1.0 + .16 * uAudio.w + .32 * uPulse.x + .40 * uPulse.w;
    }
    if (kind == 4.0 && layer > 0.0 && layer != 6.0) {
      p = spin(precession) * p;
      vec2 yz = spin(dir * .94) * vec2(p.y, z);
      p.y = yz.x;
      z = yz.y;
      precession = dir * .56;
    }
    vec3 point = vec3(spin(precession) * p, z) + position * sigma * (1.0 + .23 * sin(phase + .34 * t));
    vec4 mv = modelViewMatrix * vec4(point, 1.0);
    gl_Position = projectionMatrix * mv;

    float twinkle = .63 + .22 * sin(phase + uPhase * (.72 + 1.64 * seed))
                       + .15 * sin(2.3 * phase + .73 * uPhase);
    // A rare, brief glint travels from grain to grain.
    float glint = .5 + .5 * sin(3.1 * phase + uPhase * (.5 + seed));
    twinkle += .9 * pow(glint, 24.0);
    // The snare and the air set many more grains sparkling at once.
    twinkle += (1.20 * uPulse.y + 1.60 * uPulse.z) * pow(glint, 8.0);
    vJewel = layer == 5.0 && seed > .94 ? 1.0 : 0.0;
    vDefocus = smoothstep(.19, 1.35, abs(-mv.z - (6.5 - dome * .87)));
    float px = min(uSize.x, uSize.y) / 1080.0;
    float grain = layer == 7.0 ? 1.22 : 1.0;
    float size = grain * aStar.x * (1.02 + .22 * uAudio.y + .22 * uSwell + .16 * uPulse.z)
      * px * 6.5 / max(.12, -mv.z);
    float star = vJewel * (1.0 + .90 * uPulse.y + .50 * uPulse.z);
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
