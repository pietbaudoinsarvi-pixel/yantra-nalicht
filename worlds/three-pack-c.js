import { threeFrame } from './three-host.js';

// Yantra Nalicht | Three.js Pack C. All authored colors are linear.
const PI = Math.PI, TAU = 2 * PI, DEG = PI / 180, GOLDEN = 2.399963229728653;
const { sin, cos, min, max, sqrt, abs, floor, round } = Math;
const clamp = (x, a, b) => min(b, max(a, x));
const ease = x => x * x * (3 - 2 * x);

// [name, subtitle, params, [void, primary, secondary, accent]]
function catalog(rows) {
  return rows.map(([name, subtitle, params, [background, primary, secondary, accent]], index) => ({
    index, id: name.toLowerCase().replaceAll(' ', '-'), name, subtitle, params,
    colors: { void: background, primary, secondary, accent },
  }));
}

// p0 choreography (0 pendulums, 1 wave, 2 stairs, 3 saddle, 4 planet, 5 drum, 6 braid, 7 funnel)
// p1 rows, p2 columns, p3 swing, p4 whole ratio, p5 size, p6 shape (0 ball, 1 drop, 2 disc, 3 prism)
// p7 hanging (0 grid, 1 rings, 2 line)
const rains = catalog([
  ['Morning Rehearsal', 'Copper drops on fine cables breathe together like a quiet sea',
    [1,24,36,.55,1,.047,1,0], [[.003,.003,.005],[.86,.36,.15],[.55,.27,.22],[1,.80,.55]]],
  ['Sixty Four Pendulums', 'Whole number rhythms drift apart, braid, and return to unison',
    [0,1,64,.85,1,.044,0,2], [[.002,.003,.006],[.80,.82,.86],[.84,.52,.17],[1,.93,.78]]],
  ['Twin Stair', 'Two golden staircases climb around one shared emptiness',
    [2,2,180,1.1,3,.058,0,1], [[.005,.003,.002],[.93,.62,.20],[.42,.56,.74],[1,.90,.68]]],
  ['Saddle', 'Hanging discs stretch a hyperbolic surface that slowly turns',
    [3,28,28,.70,1,.052,2,0], [[.002,.006,.008],[.12,.55,.55],[.80,.40,.16],[.72,1,.93]]],
  ['A Planet Assembles', 'A flat sheet of spheres rises and sinks into a whole world',
    [4,30,40,.90,1,.045,0,1], [[.001,.002,.007],[.10,.34,.86],[.16,.62,.42],[1,.86,.58]]],
  ['Slow Drum', 'One silent stroke sends vermilion rings toward the edge',
    [5,20,48,.45,2,.056,2,1], [[.008,.002,.002],[.86,.13,.06],[.46,.05,.06],[1,.66,.34]]],
  ['Three Voices Braided', 'Three strands cross in turn along a braid without a beginning',
    [6,3,120,.60,5,.060,0,1], [[.004,.003,.009],[.92,.42,.18],[.20,.50,.82],[.93,.86,1]]],
  ['Falling Upward', 'Drops tethered to the floor climb through a widening funnel',
    [7,16,60,1.3,5,.040,1,1], [[.002,.004,.010],[.34,.62,.96],[.42,.22,.78],[.92,.97,1]]],
  ['Glass Weather', 'Large prisms ride a short swell and split the gallery light',
    [1,18,30,.30,2.5,.078,3,0], [[.003,.007,.010],[.42,.68,.80],[.22,.40,.62],[.90,.98,1]]],
  ['White Gallery Score', 'Eight rows of dark discs write their music on a pale wall',
    [0,8,48,.35,1,.038,2,0], [[.74,.72,.68],[.030,.030,.036],[.62,.10,.045],[.10,.12,.16]]],
]);

// p0 pattern (0 Miura, 1 vault, 2 Yoshimura, 3 Kresling, 4 saddle), p1 and p2 cells,
// p3 sector angle, p4 fold angle, p5 breath, p6 curvature, p7 traveling fold
const foldings = catalog([
  ['White Nave', 'A church of folded paper, raised from a single sheet',
    [1,14,22,1.05,.85,.18,.80,0], [[.60,.565,.51],[.86,.83,.77],[.80,.62,.46],[1,.72,.42]]],
  ['Single Sheet', 'The pure Miura fold opens and closes under raking light',
    [0,18,26,1.10,.70,.30,0,0], [[.66,.68,.69],[.84,.85,.85],[.50,.58,.66],[.98,.80,.58]]],
  ['Gold Leaf Breath', 'Deep pleats of gold leaf inhale the light and let it go',
    [0,28,40,1.25,1.05,.22,.25,.4], [[.006,.003,.002],[1,.60,.16],[.44,.14,.04],[1,.86,.50]]],
  ['Diamond Column', 'A terracotta column buckles into perfect diamonds',
    [2,7,16,.90,.95,.12,1,0], [[.012,.004,.003],[.66,.20,.09],[.30,.05,.04],[1,.62,.30]]],
  ['Turning Tower', 'A tower of smoked glass sinks as it turns, then rises again',
    [3,8,12,.80,.60,.35,1,.2], [[.002,.005,.008],[.16,.46,.56],[.42,.22,.60],[.78,.96,1]]],
  ['Saddle of Paper', 'Nested square pleats bend themselves into a saddle',
    [4,16,6,1,.90,.25,.50,0], [[.70,.60,.44],[.86,.80,.68],[.74,.20,.10],[1,.60,.28]]],
  ['Folded Tide', 'The fold itself travels through the sheet like a wave',
    [0,12,32,.95,.80,.28,.15,1], [[.002,.004,.012],[.07,.20,.62],[.05,.55,.62],[.80,.92,1]]],
  ['Black Paper Chapel', 'A black vault, drawn only by the light along its edges',
    [1,10,30,1.20,1.10,.10,1,0], [[.001,.001,.002],[.035,.035,.045],[.16,.10,.05],[1,.72,.38]]],
  ['Almost Flat', 'The first hesitant fold in a sheet that remembers being flat',
    [0,8,10,1,.22,.06,0,0], [[.72,.71,.69],[.84,.83,.81],[.78,.74,.68],[.96,.78,.62]]],
  ['Six Towers', 'Six paper lanterns breathe one after another',
    [3,6,9,.95,.75,.30,1,.6], [[.005,.002,.008],[.62,.30,.72],[.86,.36,.30],[1,.84,.66]]],
]);

// p0 species (0 moon jelly, 1 comb jelly, 2 siphonophore, 3 radiolarian, 4 Venus girdle, 5 crown jelly)
// p1 animals or shells, p2 symmetry, p3 tentacles, p4 length, p5 pulse, p6 iridescence, p7 fringe
const medusae = catalog([
  ['Moon Glass', 'A clear bell carries four rings of light through the dark',
    [0,1,4,96,.9,.35,.15,.30], [[.001,.004,.010],[.22,.62,1],[.30,.30,.95],[.86,.95,1]]],
  ['Comb of Light', 'Eight rows of beating cilia scatter traveling rainbows',
    [1,1,8,2,1.4,.08,1,0], [[.001,.003,.008],[.30,.66,.78],[.20,.36,.72],[.94,1,.98]]],
  ['Long Colony', 'A hundred small bodies drift as one long animal',
    [2,1,2,160,1.8,.20,.30,.6], [[.002,.003,.012],[.96,.36,.20],[.28,.48,.96],[1,.82,.52]]],
  ['Radiolarian', 'A lattice of glass holds its spines against the deep',
    [3,1,20,24,.5,.03,.10,1], [[.002,.003,.005],[.62,.80,.90],[.82,.64,.38],[1,.97,.88]]],
  ['Venus Girdle', 'One iridescent ribbon swims by folding through itself',
    [4,1,2,0,0,.15,.90,.2], [[.001,.003,.009],[.16,.50,.92],[.52,.24,.92],[.72,1,.94]]],
  ['Crown of Threads', 'A fluted crown trails a dense veil of filaments',
    [5,1,12,144,1.6,.42,.20,.7], [[.006,.001,.005],[.86,.10,.24],[.42,.08,.62],[1,.66,.50]]],
  ['Nursery', 'Nine young bells pulse, each in a time of its own',
    [0,9,4,24,.5,.45,.25,.1], [[.002,.006,.008],[.20,.84,.66],[.16,.50,.90],[.92,1,.80]]],
  ['Two Drift Together', 'Two crowned travelers pass and their threads nearly touch',
    [5,2,8,72,2.0,.30,.35,.9], [[.002,.002,.010],[.24,.44,1],[.96,.28,.52],[.96,.90,1]]],
  ['Cathedral Shell', 'Three golden lattices turn inside one another',
    [3,3,12,12,.9,.02,.40,.5], [[.005,.003,.002],[.96,.66,.28],[.36,.56,.80],[1,.93,.76]]],
  ['The Quiet Bell', 'Almost nothing: a pale bell and sixteen very long threads',
    [0,1,16,16,2.4,.18,.05,0], [[.001,.002,.005],[.50,.64,.78],[.26,.36,.56],[.96,.98,1]]],
]);

export const WORLDS = [
  {
    id: 'suspended-rain', name: 'Suspended Rain', short: 'Rain', renderer: 'three',
    defaultWarp: 9, macroBias: [0.58, 0.40, 0.64, 0.62],
    paletteAffinity: { 'obsidian-gold': 0.9, 'abyssal-cyan': 0.6, 'rothko-ochre': 0.5 },
    variations: rains, createWorld: suspendedRain,
  },
  {
    id: 'origami-vault', name: 'Origami Vault', short: 'Origami', renderer: 'three',
    defaultWarp: 11, macroBias: [0.54, 0.26, 0.48, 0.64],
    paletteAffinity: { 'rothko-ochre': 0.9, 'obsidian-gold': 0.8, jalaseema: 0.4 },
    variations: foldings, createWorld: origamiVault,
  },
  {
    id: 'glass-medusa', name: 'Glass Medusa', short: 'Medusa', renderer: 'three',
    defaultWarp: 0, macroBias: [0.60, 0.44, 0.62, 0.68],
    paletteAffinity: { 'abyssal-cyan': 1.0, 'nocturnal-flora': 0.9, 'dichroic-prism': 0.6 },
    variations: medusae, createWorld: glassMedusa,
  },
];

const silence = [0, 0, 0, 0];
const neutralB = [0, 0, 0.45, 0];
const defaultRift = [0.5, 0.5, 9, 0];
const defaultRiftMeta = [1, 0, 0, 0];
// A pulse may arrive as high as 1.5. Straight up to .7, then a soft shoulder toward
// 1, so loud hits still differ from each other and no amplitude leaves its bounds.
const tame = x => x > .7 ? 1 - .3 * Math.exp((.7 - x) / .3) : max(0, x || 0);

function blend(color, a, b, t) {
  if (!b || !t) return color.setRGB(a[0], a[1], a[2]);
  return color.setRGB(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t);
}

function stage(T, editions, fov, distance) {
  const scene = new T.Scene();
  const background = scene.background = new T.Color();
  const camera = new T.PerspectiveCamera(fov, 1, .05, 80);
  const reach = distance * Math.tan(fov * DEG / 2); // half the view height at the center
  const primary = new T.Color(), secondary = new T.Color(), accent = new T.Color();
  const uniforms = {
    uVoid: { value: background }, uPri: { value: primary },
    uSec: { value: secondary }, uAcc: { value: accent },
    uP: { value: new T.Vector4() }, uQ: { value: new T.Vector4() },
    uSize: { value: new T.Vector2(1, 1) }, uPhase: { value: 0 }, uPaper: { value: 0 },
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
  // pulse holds kick, snare, air and drop, for light and color. swell is the kick
  // eased over a few frames, for anything that moves. Neither ever steps a clock.
  const felt = new Float32Array(4), pulse = new Float32Array(4);
  const instA = new Float32Array(4), instB = new Float32Array([0, 0, 0.45, 0]), instPhase = new Float32Array(4);
  const pointer = new Float32Array([.5, .5, 0, 0]), pointerVel = new Float32Array([0, 0, 4, 0]);
  const rift = new Float32Array(defaultRift), riftMeta = new Float32Array(defaultRiftMeta);
  const p = new Float32Array(8);
  const now = { t: 0, idx: 0, paper: 0, light: .6, resonance: .5, swell: 0 };
  let pace = 0, primed = false;

  function step(s, w, h, dt) {
    const gap = clamp(dt || 0, 0, .1), heard = s.audio || silence, hit = s.pulse || silence;
    const iA = s.instA || silence, iB = s.instB || neutralB, iP = s.instPhase || silence;
    const quick = primed ? 1 - Math.exp(-gap / .016) : 1;
    for (let i = 0; i < 4; ++i) {
      felt[i] += (clamp(heard[i] || 0, 0, 1.5) - felt[i]) * quick;
      pulse[i] = tame(hit[i]);
      instA[i] += (clamp(iA[i] || 0, 0, 1.2) - instA[i]) * quick;
      const aimB = i === 2 ? clamp(Number.isFinite(iB[2]) ? iB[2] : 0.45, 0, 1) : clamp(iB[i] || 0, 0, 1.2);
      instB[i] += (aimB - instB[i]) * quick;
      instPhase[i] = iP[i] || 0;
    }
    now.swell += (pulse[0] - now.swell) * (1 - Math.exp(-gap / .032));
    // The clock follows the energy slowly, so its speed never jerks on a beat.
    pace += (felt[1] - pace) * (primed ? 1 - Math.exp(-gap / .35) : 1);
    primed = true;
    const idx = now.idx = clamp(s.varIndex | 0, 0, editions.length - 1);
    const v = editions[idx], c = v.colors, mix = s.paletteMix || 0;
    blend(background, s.varVoid || c.void, s.colVoid, mix);
    blend(primary, s.varPrimary || c.primary, s.colPrimary, mix);
    blend(secondary, s.varSecondary || c.secondary, s.colSecondary, mix);
    blend(accent, s.varAccent || c.accent, s.colAccent, mix);
    // Paper stays below .92 sRGB, so the host never lifts it into bloom.
    const peak = max(background.r, background.g, background.b);
    if (peak > .8) background.multiplyScalar(.8 / peak);
    const day = clamp((.2126 * background.r + .7152 * background.g + .0722 * background.b - .12) / .28, 0, 1);
    now.paper = uniforms.uPaper.value = ease(day);
    // Whole numbers come from the edition; only the continuous axes may drift.
    for (let i = 0; i < 4; ++i) {
      p[i] = i < 3 || !s.var0 ? v.params[i] : s.var0[i];
      p[i + 4] = s.var1 ? s.var1[i] : v.params[i + 4];
    }
    const flow = s.flow ?? .4;
    now.light = s.light ?? .6;
    now.resonance = s.resonance ?? .5;
    now.t += gap * (.18 + .82 * flow + .12 * pace);
    uniforms.uPhase.value = now.t;
    uniforms.uAudio.value.fromArray(felt);
    uniforms.uPulse.value.fromArray(pulse);
    uniforms.uInstA.value.fromArray(instA);
    uniforms.uInstB.value.fromArray(instB);
    uniforms.uInstPhase.value.fromArray(instPhase);
    uniforms.uSwell.value = now.swell;
    const ptr = s.pointer, ptrV = s.pointerVel;
    if (ptr) {
      for (let i = 0; i < 4; ++i) pointer[i] = ptr[i] || 0;
      if (pointer[2] < 0) pointer[2] = 0;
    } else {
      pointer[2] = pointer[3] = 0;
    }
    if (ptrV) {
      for (let i = 0; i < 4; ++i) pointerVel[i] = ptrV[i] || 0;
    } else {
      pointerVel[0] = pointerVel[1] = pointerVel[3] = 0; pointerVel[2] = 4;
    }
    uniforms.uPointer.value.fromArray(pointer);
    uniforms.uPointerVel.value.fromArray(pointerVel);
    const rf = s.rift || defaultRift, rm = s.riftMeta || defaultRiftMeta;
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
    uniforms.uNeural.value.fromArray(s.neural || silence);
    uniforms.uControl.value.set(s.density ?? .5, now.resonance, now.light, s.cam[3] || 0);
    uniforms.uP.value.fromArray(p, 0);
    uniforms.uQ.value.fromArray(p, 4);
    uniforms.uSize.value.set(max(1, w), max(1, h));
    return now.t;
  }

  // X and Y are the half extents that must stay visible at neutral zoom.
  function orbit(s, yaw, pitch, X, Y, height) {
    const aspect = uniforms.uSize.value.x / uniforms.uSize.value.y;
    const tilt = clamp(pitch, -1.35, 1.35);
    camera.aspect = aspect;
    camera.zoom = reach / (max(Y, X / aspect) * threeFrame(s) / .68);
    camera.updateProjectionMatrix();
    camera.position.set(distance * sin(yaw) * cos(tilt), height + distance * sin(tilt),
      distance * cos(yaw) * cos(tilt));
    camera.lookAt(0, height, 0);
    if (rift[3] > 0.001) {
      camera.updateMatrixWorld();
      const e = camera.matrixWorld.elements;
      uniforms.uRiftRight.value.set(e[0], e[1], e[2]).normalize();
      uniforms.uRiftUp.value.set(e[4], e[5], e[6]).normalize();
      uniforms.uRiftFwd.value.set(e[8], e[9], e[10]).normalize();
      const m = camera.projectionMatrix.elements;
      const halfW = distance / max(0.05, m[0]), halfH = distance / max(0.05, m[5]);
      const ndcX = rift[0] * 2 - 1, ndcY = rift[1] * 2 - 1;
      const r = uniforms.uRiftRight.value, up = uniforms.uRiftUp.value;
      uniforms.uRiftWorld.value.set(
        r.x * ndcX * halfW + up.x * ndcY * halfH,
        height + r.y * ndcX * halfW + up.y * ndcY * halfH,
        r.z * ndcX * halfW + up.z * ndcY * halfH,
        halfH
      );
    } else {
      uniforms.uRiftWorld.value.set(0, height, 0, 1);
    }
  }
  // Works with a front keep it: the endless yaw becomes a sway, a drag its own turn.
  function facing(s, sway) {
    const user = s.yawUser || 0;
    return sway * sin(s.cam[0] - user) + .42 * sin(user);
  }
  return { scene, camera, background, primary, secondary, accent, uniforms, felt, pulse, instA, instB, instPhase, pointer, pointerVel, rift, riftMeta, p, now,
    step, orbit, facing };
}

// One shadow-casting key, one kicker, a trace of sky and a ground that is the void
// itself, so floor and wall never show a horizon.
function gallery(T, set, shadowMapSize) {
  const { scene, uniforms, primary, accent, pulse, now } = set;
  const key = new T.DirectionalLight(0xfffaf3, 3);
  const rim = new T.DirectionalLight(0xffffff, .6);
  const sky = new T.HemisphereLight(0xffffff, 0x8a8f9c, .1);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  key.shadow.bias = -.0008;
  key.shadow.normalBias = .010;
  Object.assign(key.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: .5, far: 22 });
  key.shadow.camera.updateProjectionMatrix();

  const look = { value: new T.Vector4(0, .05, 3, .6) }, pool = { value: new T.Color() };
  const material = new T.ShadowMaterial({ transparent: false, toneMapped: false });
  material.onBeforeCompile = shader => {
    shader.uniforms.uVoid = uniforms.uVoid;
    shader.uniforms.uPaper = uniforms.uPaper;
    shader.uniforms.uPulse = uniforms.uPulse;
    shader.uniforms.uRift = uniforms.uRift;
    shader.uniforms.uRiftMeta = uniforms.uRiftMeta;
    shader.uniforms.uRiftWorld = uniforms.uRiftWorld;
    shader.uniforms.uGround = look;
    shader.uniforms.uPool = pool;
    shader.vertexShader = 'varying vec2 vGround;\nvarying vec3 vWorldG;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vGround = position.xy;\n vWorldG = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = `
      varying vec2 vGround;
      varying vec3 vWorldG;
      uniform vec3 uVoid, uPool;
      uniform vec4 uGround, uPulse, uRift, uRiftMeta, uRiftWorld;
      uniform float uPaper;
    ` + shader.fragmentShader.replace(/gl_FragColor = vec4\([^;]*;/, `
      float lit = getShadowMask();
      float near = exp(-dot(vGround, vGround) / (uGround.z * uGround.z));
      // On paper a drop deepens the shadows and never lifts the white. At night
      // the spotlight itself swells, and its shadows sink further away.
      vec3 dayShade = mix(vec3(.52,.54,.60), vec3(.32,.34,.41), uPulse.w);
      vec3 dayFloor = uVoid * mix(vec3(1.0), mix(dayShade, vec3(1.0), lit), min(1.0, 1.6 * near));
      vec3 nightFloor = uVoid + uPool * near * uGround.y * (.16 * (1.0 - .6 * uPulse.w) + .84 * lit)
        * (1.0 + .45 * uPulse.x + 1.20 * uPulse.w);
      if (uRift.w > 0.001) {
        float gd = length(vWorldG.xz - uRiftWorld.xz);
        float sScale = max(1.2, uRiftWorld.w * 0.95);
        float r0 = (gd - uRiftMeta.z * sScale * 1.15) / (0.36 * sScale);
        float splash1 = exp(-(r0 * r0)) * uRift.w * exp(-0.42 * uRift.z);
        float casc = smoothstep(1.55, 2.05, uRift.z) * (1.0 - smoothstep(3.1, 4.4, uRift.z)) * uRift.w;
        float r1 = (gd - max(0.0, uRift.z - 1.55) * 2.1 * sScale) / (0.38 * sScale);
        float splash2 = exp(-(r1 * r1)) * casc;
        float ringSum = clamp(splash1 + 0.9 * splash2, 0.0, 1.4);
        nightFloor += uPool * ringSum * 0.24 * (0.5 + 0.5 * near);
        dayFloor *= 1.0 - 0.14 * min(1.0, ringSum) * near;
      }
      // Break the eight bit steps of a very dark gradient.
      float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))) - .5;
      nightFloor = max(vec3(0.0), nightFloor + grain * .0006);
      gl_FragColor = vec4(mix(nightFloor, dayFloor, uPaper), 1.0);
    `);
  };
  const sheet = new T.PlaneGeometry(60, 60);
  const ground = new T.Mesh(sheet, material);
  ground.receiveShadow = true;
  ground.frustumCulled = false;
  scene.add(key, rim, sky, ground);

  // The host already configures this. Also support a standalone renderer.
  let wasEnabled, oldType;
  scene.onBeforeRender = renderer => {
    wasEnabled = renderer.shadowMap.enabled;
    oldType = renderer.shadowMap.type;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
  };
  scene.onAfterRender = renderer => {
    renderer.shadowMap.enabled = wasEnabled;
    renderer.shadowMap.type = oldType;
  };

  function floorAt(y, radius, strength) {
    ground.rotation.x = -PI / 2;
    ground.position.set(0, y, 0);
    look.value.y = strength;
    look.value.z = radius;
    pool.value.copy(primary).lerp(accent, .45);
  }
  function wallAt(z, radius) {
    ground.rotation.x = 0;
    ground.position.set(0, 0, z);
    look.value.y = .03;
    look.value.z = radius;
    pool.value.copy(primary).lerp(accent, .45);
  }
  function illuminate(x, y, z, strength, kick) {
    key.position.set(x, y, z);
    key.intensity = strength * (.72 + .46 * now.light)
      * (1 + .20 * pulse[0] + (.48 - .26 * now.paper) * pulse[3]);
    rim.color.copy(accent);
    rim.intensity = kick * (.6 + .6 * now.light) * (1 + 1.40 * pulse[1] + .90 * pulse[3]);
    sky.intensity = (.10 + .95 * now.paper) * (1 - .30 * pulse[3]);
  }
  function dispose() {
    sheet.dispose();
    material.dispose();
    key.dispose();
    rim.dispose();
    sky.dispose();
  }
  return { key, rim, sky, ground, floorAt, wallAt, illuminate, dispose };
}

// Two softboxes and an overhead panel, evaluated in the reflected view ray.
// The snare fires the softboxes, a drop lights the whole room. Needs uPulse.
const softboxes = `
  float viewFace = clamp(dot(geometryViewDir, normal), 0.0, 1.0);
  float graze = pow(1.0 - viewFace, 5.0);
  vec3 bounce = reflect(-geometryViewDir, normal);
  float strip = 1.0 - smoothstep(.04, .10 + .42 * roughnessFactor,
    abs(abs(bounce.x + .22 * bounce.y) - .58));
  float panel = smoothstep(.12, .95, bounce.y);
  float room = (.045 + .33 * panel + .74 * strip * (1.0 + .70 * uPulse.y))
    * (1.0 + .35 * uPulse.y + .60 * uPulse.w);
`;
// Paper ends at .81 linear (.91 sRGB), always. Night metal ends at .88, a hint of
// bloom without haze, and only a hit or a drop may carry it up to .98.
const shoulder = `
  float topLight = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
  float knee = mix(.70, .60, uPaper);
  float span = mix(.18 + .03 * uPulse.y + .07 * uPulse.w, .21, uPaper);
  if (topLight > knee) {
    outgoingLight *= (knee + span * (1.0 - exp(-(topLight - knee) / span))) / topLight;
  }
`;

// ---------------------------------------------------------------- Suspended Rain

// Half width, half height, yaw, pitch, look height, floor height, pool radius
const rainViews = [
  [2.75,1.60, .42,.36,-.12,-1.35,3.0],
  [2.60,1.40, .56,.34,-.18,-1.30,3.0],
  [1.60,1.82, .30,.15, .00,-1.80,2.2],
  [2.40,1.75, .60,.42, .00,-1.45,2.6],
  [1.90,1.55, .30,.22, .00,-1.60,2.6],
  [2.45,1.40, .30,.55,-.10,-1.15,2.9],
  [2.15,1.30, .30,.52, .00,-1.10,2.7],
  [1.80,1.82, .30,.20, .00,-1.75,2.3],
  [2.60,1.55, .50,.31,-.05,-1.25,3.0],
  [2.62,1.55, .00,.02, .00, -.42,6.0],
];
const CEILING = 3.6, PENDULUM_REST = -.55, PENDULUM_LONGEST = 3.6, FIRST_HARMONIC = 48;

// Rest positions, four numbers per drop. Their meaning belongs to the choreography.
function hang(v, scale) {
  const [mode, rows, columns, , ratio] = v.params, out = [];
  const side = sqrt(scale);
  if (mode === 0 && rows === 1) {
    // The promise is sixty four, on every machine. Length follows the harmonic squared.
    for (let i = 0; i < columns; ++i) {
      const harmonic = FIRST_HARMONIC + i * ratio;
      out.push((i / (columns - 1) - .5) * 4.9, 0, harmonic,
        PENDULUM_LONGEST * (FIRST_HARMONIC / harmonic) ** 2);
    }
  } else if (mode === 0) {
    const C = max(12, round(columns * scale));
    for (let r = 0; r < rows; ++r) for (let c = 0; c < C; ++c) {
      out.push((c / (C - 1) - .5) * 4.5 + (r - 3.5) * .004, r, 16 + c * ratio + 3 * r, 1.12 - r * .32);
    }
  } else if (mode === 1 || mode === 3) {
    const R = max(6, round(rows * side)), C = max(8, round(columns * side));
    const W = mode === 1 ? 4.7 : 3.1, D = mode === 1 ? 3.0 : 3.1;
    for (let r = 0; r < R; ++r) for (let c = 0; c < C; ++c) {
      const stagger = mode === 1 ? (r % 2 - .5) * .5 : 0;
      out.push(((c + .5 + stagger) / C - .5) * W, ((r + .5) / R - .5) * D, c / (C - 1), r / (R - 1));
    }
  } else if (mode === 2) {
    const steps = max(18, round(columns * scale / 3));
    for (let strand = 0; strand < rows; ++strand) for (let i = 0; i < steps; ++i) {
      for (let lane = 0; lane < 3; ++lane) out.push(.70 + .15 * lane, lane, strand, (i + .5) / steps);
    }
  } else if (mode === 4) {
    // Equal slices of a sphere: each cable keeps its place, only its length changes.
    const n = max(200, round(rows * columns * scale));
    for (let i = 0; i < n; ++i) {
      const u = 1 - 2 * (i + .5) / n, r = sqrt(1 - u * u), a = i * GOLDEN;
      out.push(r * cos(a), r * sin(a), u, r);
    }
  } else if (mode === 5) {
    const n = rows * columns * scale;
    for (let r = 0; r < rows; ++r) {
      const count = max(1, round(n * (2 * r + 1) / (rows * rows))), radius = 2.05 * r / (rows - 1);
      for (let i = 0; i < count; ++i) {
        const a = TAU * i / count + r * GOLDEN;
        out.push(radius * cos(a), radius * sin(a), r / (rows - 1), a);
      }
    }
  } else if (mode === 6) {
    const C = max(40, round(columns * scale));
    for (let strand = 0; strand < rows; ++strand) for (let i = 0; i < C; ++i) out.push(0, 0, strand, i / C);
  } else {
    const each = max(40, round(rows * columns * scale / ratio));
    for (let arm = 0; arm < ratio; ++arm) for (let i = 0; i < each; ++i) {
      out.push(0, 0, arm, (i + arm / ratio) / each);
    }
  }
  return new Float32Array(out);
}

function rainMaterial(T, uniforms, look) {
  const material = new T.MeshStandardMaterial({ toneMapped: false });
  material.onBeforeCompile = shader => {
    shader.uniforms.uRain = look;
    shader.uniforms.uAcc = uniforms.uAcc;
    shader.uniforms.uPaper = uniforms.uPaper;
    shader.uniforms.uPulse = uniforms.uPulse;
    shader.uniforms.uInstA = uniforms.uInstA;
    shader.uniforms.uInstB = uniforms.uInstB;
    shader.uniforms.uInstPhase = uniforms.uInstPhase;
    shader.uniforms.uRift = uniforms.uRift;
    shader.uniforms.uRiftMeta = uniforms.uRiftMeta;
    shader.uniforms.uRiftWorld = uniforms.uRiftWorld;
    shader.vertexShader = 'varying vec3 vRainWorld;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec4 rainLocalPos = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        rainLocalPos = instanceMatrix * rainLocalPos;
      #endif
      vRainWorld = (modelMatrix * rainLocalPos).xyz;
    `);
    shader.fragmentShader = `
      varying vec3 vRainWorld;
      uniform vec4 uRain, uPulse, uInstA, uInstB, uInstPhase, uRift, uRiftMeta, uRiftWorld;
      uniform vec3 uAcc;
      uniform float uPaper;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      ${softboxes}
      float chordSheen = 1.0 + .32 * uInstB.y;
      float riftGlow = 0.0;
      if (uRift.w > 0.001) {
        float rd = length(vRainWorld - uRiftWorld.xyz);
        float rScale = max(1.2, uRiftWorld.w * 0.95);
        float sd = (rd - uRiftMeta.z * rScale * 1.15) / (0.45 * rScale);
        float wave = exp(-(sd * sd)) * uRift.w * exp(-0.40 * uRift.z);
        float core = exp(-0.65 * rd * rd) * uRift.w * uRiftMeta.w;
        riftGlow = clamp(1.35 * wave + 0.85 * core, 0.0, 2.0);
      }
      if (uRain.x < .5) {
        // Polished metal lives off the room it hangs in; chords add atmospheric sheen.
        outgoingLight += room * chordSheen * diffuseColor.rgb * uRain.y
          + graze * (.10 + .5 * strip) * uAcc * (1.0 + 1.6 * uPulse.y + 1.1 * uInstA.z + 1.2 * uPulse.z + .9 * uInstB.x + 1.4 * riftGlow);
      } else if (uRain.x < 1.5) {
        // Solid glass: a dark heart, bent light from the far side, fire at the edges.
        vec3 bent = refract(-geometryViewDir, normal, .67);
        float through = smoothstep(-.35, .85, bent.y + .5 * bent.x);
        vec3 fire = .5 + .5 * cos(6.2831853 * (vec3(0.0,.33,.67) + 1.1 * bent.x + .6 * normal.y
          + .22 * uPulse.z + .24 * uInstB.x + .25 * riftGlow));
        outgoingLight = .35 * outgoingLight + diffuseColor.rgb * (.05 + .40 * through * through) * chordSheen
          + fire * mix(diffuseColor.rgb, uAcc, .5) * (.05 + .26 * (1.0 - viewFace))
            * (1.0 + 1.1 * uPulse.y + 1.0 * uInstA.z + 1.6 * uPulse.z + 1.1 * uInstB.x + 1.5 * riftGlow)
          + uAcc * room * chordSheen * (.13 + .75 * graze);
      } else {
        // Black lacquer on a white wall: the hit is a glint, the disc stays dark.
        outgoingLight += vec3(.045) * panel + .06 * strip * (1.0 + 2.2 * uPulse.y + 1.3 * uInstA.z + 1.2 * uPulse.z + .9 * uInstB.x + 1.1 * riftGlow);
      }
      ${shoulder}
      #include <opaque_fragment>
    `);
  };
  return material;
}

const cableVertex = `
  in float aEnd;
  out float vEnd;
  out float vHeight;
  void main() {
    vEnd = aEnd;
    vHeight = position.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const cableFragment = `
  uniform vec3 uPri, uSec, uAcc;
  uniform vec4 uCable, uPulse, uInstA, uInstB, uInstPhase, uRift, uRiftMeta;
  uniform float uPhase, uPaper;
  in float vEnd;
  in float vHeight;
  out vec4 fragColor;
  void main() {
    // Light gathers near the drop, and melodic crystal gleams travel along every thread.
    float gather = vEnd * vEnd * vEnd;
    float crest = .5 + .5 * cos(2.1 * vHeight - .8 * uPhase);
    float melCrest = uInstA.w * pow(.5 + .5 * cos(2.6 * vHeight - 1.1 * uInstPhase.y), 8.0);
    float riftSurge = uRift.w > 0.001
      ? uRift.w * pow(max(0.0, .5 + .5 * cos(3.2 * vHeight - 6.5 * uRift.z + uRiftMeta.x)), 5.0)
      : 0.0;
    float gleam = mix(pow(crest, 14.0), pow(crest, 6.0), min(1.0, .8 * uPulse.z + .6 * uInstB.x + .5 * min(1.0, uRift.w)));
    vec3 night = mix(mix(uSec, uPri, .5), uAcc, clamp(.35 + .5 * gleam + .45 * melCrest + .3 * uPulse.y + .3 * uInstA.z + .55 * riftSurge, 0.0, 1.0));
    float alpha = uCable.x * (.13 + .55 * gather * (1.0 + 1.1 * uPulse.y + .75 * uInstA.z + .65 * riftSurge)
      + .30 * gleam * (1.0 + 2.2 * uPulse.z + 1.3 * uInstB.x + 1.2 * riftSurge) + .45 * melCrest + .42 * riftSurge + .12 * uInstB.y + .10 * uPulse.w);
    vec3 tint = mix(night, uPri, uPaper);
    float ink = .34 + .22 * uPulse.y + .16 * uPulse.z * gleam + .14 * melCrest + .18 * min(1.0, riftSurge);
    fragColor = linearToOutputTexel(vec4(tint, clamp(mix(alpha, ink, uPaper), 0.0, 1.0)));
  }
`;

function suspendedRain(T, options) {
  const shadowMapSize = options?.shadowMapSize ?? 2048;
  const particleScale = clamp(options?.particleScale ?? 1, .25, 1.5);
  const set = stage(T, rains, 30, 9);
  const { scene, camera, primary, secondary, accent, uniforms, felt, pulse, instA, instB, instPhase, pointer, pointerVel, rift, riftMeta, p, now, step, orbit, facing } = set;
  const room = gallery(T, set, shadowMapSize);
  const look = { value: new T.Vector4() };
  const solid = rainMaterial(T, uniforms, look);

  const homes = rains.map(v => hang(v, particleScale));
  const capacity = [1, 1, 1, 1];
  let most = 1;
  for (let i = 0; i < rains.length; ++i) {
    const n = homes[i].length / 4, shape = rains[i].params[6];
    capacity[shape] = max(capacity[shape], n);
    most = max(most, n);
  }
  const drop = [];
  for (let i = 0; i <= 14; ++i) {
    // From the round belly up to the point where the cable enters.
    const a = PI * (1 - i / 14);
    drop.push(new T.Vector2(max(0, 1.28 * sin(a) * sin(a / 2) ** 1.7), 1.5 * cos(a)));
  }
  const cylinder = new T.CylinderGeometry(.50, .66, 2.7, 3);
  const prism = cylinder.toNonIndexed();
  prism.computeVertexNormals();
  cylinder.dispose();
  const shapes = [new T.SphereGeometry(1, 18, 12), new T.LatheGeometry(drop, 14),
    new T.CylinderGeometry(1, 1, .16, 28), prism];
  const collars = [1, 1.5, .08, 1.35]; // where the cable meets each shape
  const meshes = shapes.map((shape, i) => {
    const mesh = new T.InstancedMesh(shape, solid, capacity[i]);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(3 * capacity[i]), 3);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });

  const linePoints = new Float32Array(6 * most), lineEnds = new Float32Array(2 * most);
  for (let i = 1; i < lineEnds.length; i += 2) lineEnds[i] = 1;
  const threads = new T.BufferGeometry();
  const threadPosition = new T.BufferAttribute(linePoints, 3);
  threadPosition.setUsage(T.DynamicDrawUsage);
  threads.setAttribute('position', threadPosition);
  threads.setAttribute('aEnd', new T.BufferAttribute(lineEnds, 1));
  const cableLook = { value: new T.Vector4(1, 0, 0, 0) };
  const cable = new T.ShaderMaterial({
    glslVersion: T.GLSL3, uniforms: { ...uniforms, uCable: cableLook },
    vertexShader: cableVertex, fragmentShader: cableFragment,
    transparent: true, depthWrite: false, toneMapped: false,
  });
  const cables = new T.LineSegments(threads, cable);
  cables.frustumCulled = false;
  scene.add(cables);

  // The pendulums hang from one curved bar: length sets the pitch of each.
  const bar = homes[1], barPoints = [], barEnds = [];
  for (let i = 0; i + 7 < bar.length; i += 4) {
    barPoints.push(bar[i], PENDULUM_REST + bar[i + 3], 0, bar[i + 4], PENDULUM_REST + bar[i + 7], 0);
    barEnds.push(.9, .9);
  }
  const barGeometry = new T.BufferGeometry();
  barGeometry.setAttribute('position', new T.Float32BufferAttribute(barPoints, 3));
  barGeometry.setAttribute('aEnd', new T.Float32BufferAttribute(barEnds, 1));
  const rail = new T.LineSegments(barGeometry, cable);
  rail.frustumCulled = false;
  scene.add(rail);

  function choreograph(t, idx) {
    const params = rains[idx].params, mode = params[0], ratio = params[4], shape = params[6];
    const home = homes[idx], n = home.length / 4, mesh = meshes[shape], collar = collars[shape];
    const matrix = mesh.instanceMatrix.array, tint = mesh.instanceColor.array;
    const line = mode === 0 && params[1] === 1, score = mode === 0 && !line;
    // The kick lifts every wave. Where it would push whole cables sideways it stays small.
    const kick = mode === 2 || mode === 4 || mode === 7 ? .10 : line || mode === 6 ? .22 : score ? .30 : .38;
    const swell = p[3] * (1 + .08 * felt[1] + kick * now.swell), base = p[5];
    const spark = .60 * pulse[1], shine = 1 + .90 * pulse[2];
    // One shared cycle and whole harmonics: at its end every pendulum is home again.
    const cycle = (t / (line ? 80 : 240) + (line ? .012 : .03)) % 1;
    const turnA = mode === 3 ? .22 * t : .15 * t, ca = cos(turnA), sa = sin(turnA);
    const breath = .5 - .5 * cos(.21 * t + 1.35);
    const floorY = rainViews[idx][5];
    const pr = primary.r, pg = primary.g, pb = primary.b;
    const sr = secondary.r, sg = secondary.g, sb = secondary.b;
    const ar = accent.r, ag = accent.g, ab = accent.b;
    const pActive = pointer[2], pEnergy = pointer[3];
    const pWx = (pointer[0] - .5) * 4.6, pWz = (.5 - pointer[1]) * 3.4, pWy = (pointer[1] - .5) * 2.8;
    const pVx = pointerVel[0], pVy = pointerVel[1], pRip = pointerVel[2];
    const bass = instA[1], snare = instA[2], mel = instA[3], hat = instB[0], chord = instB[1];
    const pitchD = (instB[2] - .45) * min(1, mel * 2 + instB[3]);
    const bPh = instPhase[0], mPh = instPhase[1], cPh = instPhase[2], hPh = instPhase[3];
    const hasMusic = bass + snare + mel + hat + chord > 1e-4;
    const rAge = rift[2], rPow = rift[3], rSeed = riftMeta[0], rShock = riftMeta[2], rTear = riftMeta[3];
    const rw = uniforms.uRiftWorld.value;
    const rcx = rw.x, rcy = rw.y, rcz = rw.z, rScale = max(1.2, rw.w * 0.95);
    const rDir = (floor(rSeed) & 1) ? -1 : 1;
    const rBlast = rPow > 0.001 ? rPow * ease(min(1, rAge / 0.11)) * Math.exp(-1.05 * max(0, rAge - 0.16)) : 0;
    const rLev = rPow > 0.001
      ? ease(clamp((rAge - 0.12) / 0.45, 0, 1)) * (1 - ease(clamp((rAge - 1.95) / 1.25, 0, 1)))
        * clamp(rPow / 0.95, 0, 1.2) * (0.46 + 0.54 * clamp(rTear, 0, 1.2))
      : 0;
    const rCasc = rPow > 0.001
      ? ease(clamp((rAge - 1.65) / 0.42, 0, 1)) * (1 - ease(clamp((rAge - 3.30) / 1.18, 0, 1))) * rPow
      : 0;
    const rShockR = rShock * rScale * 1.15;
    const rShockFade = rPow > 0.001 ? rPow * Math.exp(-0.40 * rAge) : 0;
    const rSplashR = max(0, rAge - 1.60) * 2.15 * rScale;

    for (let i = 0, h = 0, m = 0, c = 0, l = 0; i < n; ++i, h += 4, m += 16, c += 3, l += 6) {
      const h0 = home[h], h1 = home[h + 1], h2 = home[h + 2], h3 = home[h + 3];
      let x = h0, y = 0, z = h1, nx = 0, ny = 1, nz = 0, size = base, spin = 0, hue = 0, glow = 0;
      let topX, topZ, topY = CEILING, hung = false;
      topX = topZ = 0;
      if (line) {
        const wave = cos(TAU * ((h2 * cycle) % 1));
        const swing = min(.8 * h3, swell * (.55 + .45 * h3 / PENDULUM_LONGEST)) * wave;
        const drop = sqrt(h3 * h3 - swing * swing);
        y = PENDULUM_REST + h3 - drop;
        z = swing;
        ny = drop / h3;
        nz = -swing / h3;
        topX = x; topY = PENDULUM_REST + h3; hung = true;
        hue = i / (n - 1);
        glow = .5 * (1 - wave * wave);
      } else if (score) {
        const wave = cos(TAU * ((h2 * cycle) % 1));
        z = -.012 * h1;
        y = h3 + .46 * swell * wave;
        nx = .16 * sin(.31 * t + 1.3 * x);
        ny = .10;
        nz = 1;
        hue = h1 === 2 || h1 === 5 ? 1 : 0;
      } else if (mode === 1) {
        const q = .6 + .4 * ratio;
        const a = 1.35 * q * x + .55 * z - .95 * t, b = -.7 * x + 1.6 * z - .68 * t;
        const d = 2.1 * q * x - 1.2 * z - 1.25 * t;
        const micro = 3.8 * x - 3.1 * z + 2.45 * t;
        const height = .48 * sin(a) + .28 * sin(b) + .16 * sin(d) + .09 * (1 + .6 * now.swell) * sin(micro);
        const cA = cos(a), cB = cos(b), cD = cos(d), cM = cos(micro);
        y = swell * height;
        nx = -.30 * swell * (.65 * q * cA - .20 * cB + .34 * q * cD + .34 * cM);
        nz = -.30 * swell * (.26 * cA + .45 * cB - .19 * cD - .28 * cM);
        spin = shape === 3 ? .42 * t + 2.1 * h2 + 1.3 * h3 : .35 * sin(micro);
        hue = .5 - .5 * height;
        glow = .75 * max(0, height) ** 2 + .22 * max(0, sin(micro)) ** 3;
      } else if (mode === 2) {
        const a = h2 * PI + TAU * ratio * h3 + .16 * t;
        const radius = swell * h0;
        x = radius * cos(a);
        z = radius * sin(a);
        y = -1.55 + 3.1 * h3 + .05 * (1 + 2 * now.swell) * sin(2 * TAU * h3 - 1.1 * t + h2 * PI);
        size = base * (.84 + .16 * h1);
        hue = h2;
        glow = .8 * (.5 + .5 * cos(TAU * (1.5 * h3 - .07 * t) + h2 * PI)) ** 8;
      } else if (mode === 3) {
        // The surface keeps its shape and only its axes turn, so no cable moves sideways.
        const k = .24 * swell;
        y = k * ((x * x - z * z) * ca + 2 * x * z * sa) + .035 * sin(2.6 * sqrt(x * x + z * z) - .9 * t);
        nx = -2 * k * (x * ca + z * sa);
        nz = -2 * k * (x * sa - z * ca);
        hue = clamp(.5 + .75 * y, 0, 1);
        glow = .55 * max(0, y) ** 2;
      } else if (mode === 4) {
        const R = 1.39 * swell;
        const assembled = ease(ease(clamp(1.5 * breath - .5 * h3, 0, 1)));
        x = R * h0;
        z = R * h1;
        y = R * h2 * assembled + (1 - assembled) * .05 * sin(5 * h3 - 1.3 * t);
        // Continents are light, carried around the still cables.
        const lx = h0 * ca - h1 * sa, lz = h0 * sa + h1 * ca;
        const land = sin(3.1 * lx + 1.4 * sin(2.7 * h2 + .6)) + .6 * sin(4.2 * h2 + 2.3 * lz);
        hue = ease(clamp(.5 + 1.3 * land, 0, 1));
        glow = .55 * ease(clamp(8 * abs(h2) - 6.9, 0, 1)) + .10 * (1 - assembled);
      } else if (mode === 5) {
        const k = TAU * ratio, a = k * h2 - 1.05 * t, fade = 1 / (1 + 1.1 * h2);
        const slope = -swell * fade * k / 2.05 * sin(a);
        const r = sqrt(x * x + z * z) || 1;
        y = swell * fade * cos(a);
        nx = -slope * x / r;
        nz = -slope * z / r;
        hue = h2;
        glow = .8 * (.5 + .5 * cos(a)) ** 4;
      } else if (mode === 6) {
        const a = TAU * (ratio * h3 + h2 / 3) - .42 * t, around = TAU * h3 + .05 * t;
        const radius = 1.52 + .56 * swell * sin(a);
        x = radius * cos(around);
        z = radius * sin(around);
        y = .40 * swell * sin(2 * a);
        hue = h2 === 1 ? 1 : 0;
        glow = h2 === 2 ? .85 : .18 * (.5 + .5 * sin(a));
      } else {
        const u = (h3 + .016 * t) % 1;
        const radius = .20 + 1.02 * swell * u ** 1.7;
        const a = h2 * TAU / ratio + 5.4 * u ** .7 + .22 * t;
        x = radius * cos(a);
        z = radius * sin(a);
        y = -1.55 + 3.15 * u;
        ny = -1;
        size = max(1e-4, base * (.75 + .5 * u) * ease(min(1, 9 * u)) * ease(min(1, 7 * (1 - u))));
        topY = floorY;
        hue = u;
        glow = .8 * (1 - u) ** 2;
      }

      // Polyphonic strata & depth sheets: bass heavy drops, melody rising threads, hihat mist, chords sheen, snare splash rings.
      if (hasMusic) {
        const stratum = i & 3;
        if (stratum === 0 && bass > 1e-4) {
          y -= .18 * bass * (.5 + .5 * sin(bPh + h0 * .9));
          size *= 1 + .14 * bass;
        } else if (stratum === 1 && mel > 1e-4) {
          y += .26 * mel * (.42 + 1.15 * pitchD + .35 * sin(1.1 * mPh + 1.4 * h0));
          glow += .45 * mel;
        } else if (stratum === 2 && hat > 1e-4) {
          const mist = .5 + .5 * sin(2.1 * hPh + 2.3 * i);
          const m4 = mist * mist * mist * mist;
          y += .10 * hat * sin(2.4 * hPh + 1.7 * i);
          spin += 1.6 * hat * sin(hPh + i);
          glow += .75 * hat * m4;
        } else if (stratum === 3 && chord > 1e-4) {
          y += .16 * chord * sin(cPh + .8 * x - .7 * z);
          glow += .30 * chord;
        }
        if (snare > 1e-4) {
          const rad = sqrt(x * x + z * z);
          const ringC = .5 + .5 * cos(4.2 * rad - 2.2 * hPh);
          const splashRing = snare * ringC * ringC * ringC * ringC * Math.exp(-.25 * rad);
          y += .22 * splashRing;
          nx += x * .18 * splashRing;
          nz += z * .18 * splashRing;
          glow += .85 * splashRing;
        }
      }

      // Tactile mouse-hover hydrodynamic wake: droplets lift, part, and shimmer in concentric ripples!
      if (pActive > .001) {
        const dx = x - pWx, dz = z - pWz, dy = y - pWy;
        const d2 = dx * dx + dz * dz + .35 * dy * dy;
        const d = sqrt(d2) + 1e-4;
        const env = Math.exp(-1.15 * d2) * pActive;
        const ringR = .25 + 1.85 * pRip;
        const ringFade = min(1, pRip / .14) * Math.exp(-1.15 * pRip);
        const ring = Math.exp(-3.2 * (d - ringR) * (d - ringR)) * ringFade * pActive;
        const lift = (.38 + .55 * pEnergy) * (env * sin(4.5 * d - 4.2 * t) + .85 * ring * cos(7.5 * (d - ringR)));
        y += lift;
        const push = env * (.14 + .24 * pEnergy);
        x += (dx / d) * push + .09 * env * pVx;
        z += (dz / d) * push - .09 * env * pVy;
        nx += (dx / d) * .45 * (env + ring) * (.5 + pEnergy);
        nz += (dz / d) * .45 * (env + ring) * (.5 + pEnergy);
        spin += 1.4 * env * (.4 + pEnergy);
        glow = min(1.5, glow + (.65 * env + .85 * ring) * (.45 + pEnergy));
      }

      // Click-rift anti-gravity dimensional shockwave: drops levitate upward, orbit in concentric vertical spirals, and cascade down with splash-ring ripples.
      if (rPow > 0.001) {
        const dx = x - rcx, dy = y - rcy, dz = z - rcz;
        const horiz = sqrt(dx * dx + dz * dz) + 1e-4;
        const dist = sqrt(dx * dx + dy * dy + dz * dz) + 1e-4;
        const sd = (dist - rShockR) / (0.62 * rScale);
        const shock = Math.exp(-(sd * sd)) * rShockFade;
        const near = Math.exp(-(dist * dist) / (2.1 * rScale * rScale));
        const band = (i % 5) * 0.25;
        let splash = 0;
        if (score) {
          // Wall-mounted score edition (paper): spiral cleanly in XY in front of the wall.
          const dxy = sqrt(dx * dx + dy * dy) + 1e-4;
          const ang = Math.atan2(dy, dx) + rDir * (2.6 * rAge + 1.4 * band);
          const spR = (0.36 + 0.92 * band + 0.24 * rTear) * rScale * 0.62;
          const txS = rcx + spR * cos(ang), tyS = rcy + spR * sin(ang) + 0.45 * rLev;
          const spMix = min(0.84, rLev * (0.25 + 0.75 * near));
          x += (txS - x) * spMix + (dx / dxy) * (0.48 * rBlast * near + 0.30 * shock);
          y += (tyS - y) * spMix + (0.62 * rBlast * near + 0.40 * shock);
          if (rCasc > 0.001) {
            const sr = (dxy - rSplashR) / 0.55;
            splash = rCasc * Math.exp(-(sr * sr)) * cos(6.2 * (dxy - rSplashR));
            y += 0.28 * splash;
          }
          z = max(floorY + 0.14, z + 0.22 * shock + 0.18 * rLev * near);
        } else {
          // Vertical anti-gravity levitation + concentric vertical spiral orbits around the rift column.
          const ang = Math.atan2(dz, dx) + rDir * (2.7 * rAge + 1.5 * band + 0.75 * (y - rcy));
          const spR = (0.36 + 0.95 * band + 0.26 * rTear) * rScale * 0.64;
          const txS = rcx + spR * cos(ang), tzS = rcz + spR * sin(ang);
          const tyS = clamp(rcy + (y - rcy) * 0.52 + 0.90 * sin(ang * 0.5 + band * PI) + 0.85 * rLev,
            floorY + 0.16, CEILING - 0.32);
          const spMix = min(0.86, rLev * (0.24 + 0.76 * near));
          const antiGrav = 0.68 * rBlast * near + 0.62 * shock;
          x += (txS - x) * spMix + (dx / horiz) * (0.38 * rBlast * near + 0.26 * shock);
          z += (tzS - z) * spMix + (dz / horiz) * (0.38 * rBlast * near + 0.26 * shock);
          y = clamp(y + (tyS - y) * spMix + antiGrav, floorY + 0.14, CEILING - 0.28);
          if (rCasc > 0.001) {
            const sr = (horiz - rSplashR) / 0.58;
            splash = rCasc * Math.exp(-(sr * sr)) * cos(6.4 * (horiz - rSplashR));
            y = clamp(y + 0.34 * splash, floorY + 0.14, CEILING - 0.28);
          }
          nx += (dx / horiz) * 0.55 * (shock + abs(splash) + 0.4 * rLev * near);
          nz += (dz / horiz) * 0.55 * (shock + abs(splash) + 0.4 * rLev * near);
        }
        spin += rDir * (2.6 * rLev * near + 3.2 * shock + 1.8 * rBlast);
        glow = min(1.0, glow + 0.85 * shock + 0.65 * rLev * near + 0.78 * abs(splash));
      }

      // A right-handed frame around the hanging axis.
      const inverse = 1 / sqrt(nx * nx + ny * ny + nz * nz);
      nx *= inverse; ny *= inverse; nz *= inverse;
      let tx, ty, tz;
      if (abs(nz) < .9) { tx = ny; ty = -nx; tz = 0; } else { tx = nz; ty = 0; tz = -nx; }
      const unit = 1 / sqrt(tx * tx + ty * ty + tz * tz);
      tx *= unit; ty *= unit; tz *= unit;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      const cs = size * cos(spin), ss = size * sin(spin);
      matrix[m] = tx * cs + bx * ss;
      matrix[m + 1] = ty * cs + by * ss;
      matrix[m + 2] = tz * cs + bz * ss;
      matrix[m + 3] = 0;
      matrix[m + 4] = nx * size;
      matrix[m + 5] = ny * size;
      matrix[m + 6] = nz * size;
      matrix[m + 7] = 0;
      matrix[m + 8] = bx * cs - tx * ss;
      matrix[m + 9] = by * cs - ty * ss;
      matrix[m + 10] = bz * cs - tz * ss;
      matrix[m + 11] = 0;
      matrix[m + 12] = x;
      matrix[m + 13] = y;
      matrix[m + 14] = z;
      matrix[m + 15] = 1;

      // The air brightens what already glows. The snare lights a scattered few drops.
      const lot = (i * .618034) % 1;
      glow = min(1, glow * shine + spark * lot * lot * lot);
      const r = pr + (sr - pr) * hue, g = pg + (sg - pg) * hue, b = pb + (sb - pb) * hue;
      tint[c] = r + (ar - r) * glow;
      tint[c + 1] = g + (ag - g) * glow;
      tint[c + 2] = b + (ab - b) * glow;

      // Discs on the wall hang from their rim, everything else from its collar.
      const endX = score ? x : x + nx * collar * size;
      const endY = score ? y + size : y + ny * collar * size;
      const endZ = score ? z : z + nz * collar * size;
      linePoints[l] = hung ? topX : endX;
      linePoints[l + 1] = topY;
      linePoints[l + 2] = hung ? topZ : endZ;
      linePoints[l + 3] = endX;
      linePoints[l + 4] = endY;
      linePoints[l + 5] = endZ;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    threadPosition.needsUpdate = true;
    threads.setDrawRange(0, 2 * n);
    cableLook.value.x = (.85 + .25 * felt[3]) / (1 + n / 520);
    for (let i = 0; i < meshes.length; ++i) meshes[i].visible = i === shape;
    rail.visible = line;
    return score;
  }

  function update(s, width, height, dt) {
    const t = step(s, width, height, dt), idx = now.idx, view = rainViews[idx];
    const params = rains[idx].params, score = params[0] === 0 && params[1] !== 1, glass = params[6] === 3;
    const drift = .22 * sin(.07 * t);
    if (score) {
      orbit(s, facing(s, .26), view[3] + .45 * s.cam[1], view[0], view[1], view[4]);
      room.wallAt(view[5], view[6]);
      room.illuminate(-3.4 + drift, 5.4, 8.2, 2.7, .3);
      room.rim.position.set(5, 2, 5);
    } else {
      orbit(s, s.cam[0] + view[2], view[3] + .62 * s.cam[1], view[0], view[1], view[4]);
      room.floorAt(view[5], view[6], .075 + .05 * now.light);
      room.illuminate(-4.2 + drift, 8.4, 4.4, glass ? 3.4 : 4.2, 1.5);
      const back = s.cam[0] + view[2] + 2.6;
      room.rim.position.set(6 * sin(back), 2.2, 6 * cos(back));
    }
    choreograph(t, idx);
    look.value.set(score ? 2 : glass ? 1 : 0, .80 + .45 * now.light + .16 * felt[3], 0, 0);
    solid.metalness = score ? .05 : glass ? 0 : .90;
    solid.roughness = score ? .46 : glass ? .10 : .30 - .12 * now.resonance;
  }
  function dispose() {
    for (const mesh of meshes) mesh.dispose();
    for (const shape of shapes) shape.dispose();
    threads.dispose();
    barGeometry.dispose();
    cable.dispose();
    solid.dispose();
    room.dispose();
    scene.clear();
  }
  return { scene, camera, update, dispose };
}

// ---------------------------------------------------------------- Origami Vault

// Half width, half height, yaw, pitch, look height, floor height, pool radius, finish.
// Finishes: 0 paper, 1 gold leaf, 2 smoked glass foil, 3 obsidian foil.
const foldViews = [
  [1.95,1.72, .00,.03, .02,-1.30,4.5,0],
  [2.65,1.85, .45,.66,-.02, -.40,3.6,0],
  [2.65,1.85, .45,.60, .00, -.55,3.0,1],
  [1.50,1.80, .30,.16, .05,-1.60,2.4,0],
  [1.50,1.80, .30,.20, .00,-1.50,2.4,2],
  [2.55,1.80, .35,.52, .00, -.95,3.4,0],
  [2.65,1.85, .40,.58, .00, -.60,3.0,2],
  [1.95,1.72, .00,.03, .02,-1.30,3.2,3],
  [2.45,1.75, .40,.70,-.05, -.22,3.6,0],
  [2.25,1.72, .30,.30,-.15,-1.45,2.8,0],
];
const NAVE = { width: 1.25, center: .55, spring: -.35, floor: -1.30, front: 2.0, length: 5.2 };

function origamiMaterial(T, uniforms, look) {
  const material = new T.MeshStandardMaterial({ side: T.DoubleSide, toneMapped: false });
  material.onBeforeCompile = shader => {
    shader.uniforms.uFold = look;
    shader.uniforms.uSec = uniforms.uSec;
    shader.uniforms.uAcc = uniforms.uAcc;
    shader.uniforms.uPaper = uniforms.uPaper;
    shader.uniforms.uPulse = uniforms.uPulse;
    shader.uniforms.uInstA = uniforms.uInstA;
    shader.uniforms.uInstB = uniforms.uInstB;
    shader.uniforms.uInstPhase = uniforms.uInstPhase;
    shader.uniforms.uPhase = uniforms.uPhase;
    shader.uniforms.uPointer = uniforms.uPointer;
    shader.uniforms.uRift = uniforms.uRift;
    shader.uniforms.uRiftMeta = uniforms.uRiftMeta;
    shader.uniforms.uRiftWorld = uniforms.uRiftWorld;
    shader.vertexShader = `
      attribute vec3 aEdge;
      attribute vec2 aSheet;
      varying vec3 vEdge;
      varying vec2 vSheet;
      varying vec3 vFoldWorld;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vEdge = aEdge;
      vSheet = aSheet;
      vFoldWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
    `);
    shader.fragmentShader = `
      varying vec3 vEdge;
      varying vec2 vSheet;
      varying vec3 vFoldWorld;
      uniform vec4 uFold, uPulse, uInstA, uInstB, uInstPhase, uPointer, uRift, uRiftMeta, uRiftWorld;
      uniform vec3 uSec, uAcc;
      uniform float uPaper, uPhase;
      float speck(vec2 q) {
        vec3 k = fract(vec3(q.xyx) * vec3(.1031,.1030,.0973));
        k += dot(k, k.yzx + 33.33);
        return fract((k.x + k.y) * k.z);
      }
      float weave(vec2 q) {
        vec2 i = floor(q), f = fract(q);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(speck(i), speck(i + vec2(1,0)), f.x),
                   mix(speck(i + vec2(0,1)), speck(i + vec2(1,1)), f.x), f.y);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      // All derivatives are taken here, outside any branch.
      vec2 sheetPx = fwidth(vSheet);
      vec3 edgePx = vEdge / max(fwidth(vEdge), vec3(1e-5));
      float crease = 1.0 - smoothstep(.35, 1.6, min(edgePx.x, min(edgePx.y, edgePx.z)));
      // Fibers fade to their mean before they go subpixel.
      float tooth = 1.0 - smoothstep(.25, .8, 90.0 * max(sheetPx.x, sheetPx.y));
      float fiber = (weave(vSheet * vec2(24.0, 88.0)) + weave(vSheet * vec2(80.0, 21.0) + 7.0) - 1.0) * tooth;
      float cloud = weave(vSheet * 5.0 + 3.0) - .5;
      if (uFold.x < .5) {
        // Colored on one side only, like real origami paper.
        if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, uSec, .78);
        diffuseColor.rgb *= 1.0 + .09 * fiber + .05 * cloud;
      } else if (uFold.x < 1.5) {
        // Overlapping squares of leaf, each beaten to a slightly different tone.
        vec2 leaf = vSheet * vec2(11.0, 7.0) + .18 * cloud;
        vec2 inside = abs(fract(leaf) - .5);
        float seam = smoothstep(.470, .496, max(inside.x, inside.y));
        diffuseColor.rgb *= .86 + .26 * speck(floor(leaf)) + .10 * fiber;
        diffuseColor.rgb = mix(diffuseColor.rgb, uSec, .45 * seam + (gl_FrontFacing ? 0.0 : .55));
      } else {
        if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, uSec, .60);
        diffuseColor.rgb *= 1.0 + .06 * cloud;
      }
    `).replace('#include <opaque_fragment>', `
      ${softboxes}
      float foldWave = .5 + .5 * sin(20.0 * vSheet.x - 14.0 * vSheet.y + 1.9 * uPhase);
      float melPleat = uInstA.w * (.5 + .5 * sin(22.0 * vSheet.x - 16.0 * vSheet.y + 1.6 * uInstPhase.y));
      float microPleat = .5 + .5 * cos(38.0 * vSheet.x + 28.0 * vSheet.y - 2.6 * uPhase);
      float hatFacet = uInstB.x * pow(.5 + .5 * cos(42.0 * vSheet.x - 31.0 * vSheet.y + 2.4 * uInstPhase.w), 4.0);
      float filigree = foldWave * microPleat;
      float ptrGlow = uPointer.z * exp(-9.0 * dot(vSheet - uPointer.xy, vSheet - uPointer.xy)) * (.35 + .85 * uPointer.w);
      outgoingLight += uAcc * crease * ptrGlow * .42;
      if (uRift.w > 0.001) {
        float rd = length(vFoldWorld - uRiftWorld.xyz);
        float rScale = max(1.3, uRiftWorld.w * 0.95);
        float sd = (rd - uRiftMeta.z * rScale * 1.12) / (0.45 * rScale);
        float crestGlow = exp(-(sd * sd)) * uRift.w * exp(-0.38 * uRift.z);
        float coreGlow = exp(-0.75 * rd * rd) * uRift.w * uRiftMeta.w;
        float rLight = clamp(1.30 * crestGlow + 0.70 * coreGlow, 0.0, 1.8);
        outgoingLight += uAcc * (0.22 + 0.78 * crease) * rLight * mix(0.55, 0.16, uPaper);
      }
      if (uFold.x < .5) {
        #if NUM_DIR_LIGHTS > 0
          // Light soaks through the sheet and warms its shaded side; chords open warm translucency.
          float soak = max(0.0, -dot(normal, directionalLights[0].direction));
          outgoingLight += diffuseColor.rgb * uAcc * soak * uFold.y * (.85 + .40 * foldWave + .35 * uInstB.y + .30 * melPleat);
        #endif
        outgoingLight += diffuseColor.rgb * uAcc * uFold.w * (.35 + .65 * vSheet.y) * (.85 + .35 * microPleat);
        // Sculpted dark-ink crease line + snare crisp crease-edge highlight snap + delicate hihat facet shimmer!
        outgoingLight *= 1.0 - .22 * crease * (1.0 - .4 * uFold.z) + (.14 * foldWave + .22 * uInstA.z) * crease * uFold.z;
        outgoingLight += uAcc * (.06 * hatFacet + .10 * crease * uInstA.z) * (1.0 - .45 * uPaper);
      } else if (uFold.x < 1.5) {
        outgoingLight += diffuseColor.rgb * room * (1.05 + .25 * foldWave + .25 * uInstB.y)
          + uAcc * graze * .24 * (1.0 + 1.6 * uPulse.y + 1.1 * uInstA.z + 1.0 * uPulse.w) * (.85 + .35 * filigree + .45 * hatFacet);
        outgoingLight += uAcc * crease * uFold.z * (.08 + .28 * strip + .18 * filigree + .45 * uInstA.z + .30 * melPleat);
      } else if (uFold.x < 2.5) {
        vec3 film = .5 + .5 * cos(6.2831853 * (vec3(0.0,.33,.67) + .95 * viewFace + .25 * vSheet.y
          + .18 * foldWave + .20 * uPulse.z + .24 * uInstB.x));
        vec3 smoke = mix(diffuseColor.rgb, uSec, smoothstep(.15, .85, 1.0 - viewFace));
        outgoingLight += smoke * room * (.95 + .24 * uInstB.y) + film * smoke * (.09 + .26 * (1.0 - viewFace))
            * (1.0 + 1.2 * uPulse.z + 1.0 * uInstB.x + .5 * hatFacet)
          + uAcc * graze * .36 * (1.0 + 1.4 * uPulse.y + 1.0 * uInstA.z + .8 * uPulse.w)
          + uAcc * crease * uFold.z * (.08 + .24 * strip + .16 * filigree + .42 * uInstA.z);
      } else {
        // Obsidian foil is drawn by its reflections, or it would vanish.
        outgoingLight += (.012 + room * (.08 + .74 * graze)) * vec3(.94,.96,1.0) * (1.0 + .22 * uInstB.y + .35 * hatFacet);
        outgoingLight += uAcc * crease * uFold.z * (.07 + .34 * strip + .38 * graze + .22 * filigree + .48 * uInstA.z)
          * (1.0 + .8 * uPulse.y + .7 * uInstA.z + .8 * uPulse.w);
      }
      ${shoulder}
      #include <opaque_fragment>
    `);
  };
  return material;
}

// The static half of a pattern: which nodes share a facet, where its real creases
// run and how the flat sheet lies underneath. Only node positions move later.
function creasePattern(v) {
  const [kind, p1, p2, sector, fold] = v.params;
  const index = [], edge = [], sheet = [], uv = [];
  // hide marks the corner opposite a diagonal that is not a fold.
  function facet(a, b, c, hide) {
    index.push(a, b, c);
    for (let k = 0; k < 3; ++k) {
      for (let j = 0; j < 3; ++j) edge.push((k === j ? 1 : 0) + (j === hide ? 1 : 0));
      const node = k === 0 ? a : k === 1 ? b : c;
      sheet.push(uv[2 * node], uv[2 * node + 1]);
    }
  }
  // The normal points along i cross j, or the other way when flipped.
  function quads(m, n, flip) {
    for (let j = 0; j <= n; ++j) for (let i = 0; i <= m; ++i) uv.push(i / m, j / n);
    for (let j = 0; j < n; ++j) for (let i = 0; i < m; ++i) {
      const a = j * (m + 1) + i, b = a + 1, d = a + m + 1, c = d + 1;
      if (flip) { facet(a, c, b, 2); facet(a, d, c, 1); }
      else { facet(a, b, c, 1); facet(a, c, d, 2); }
    }
  }
  const pattern = { kind, m: 0, n: 0, towers: null };
  if (kind === 0) {
    // Fit the resting sheet, then keep both edge lengths fixed forever.
    const m = p2, n = p1, W = m > 12 ? 4.3 : 3.7, D = m > 12 ? 2.8 : 2.7;
    const st = sin(fold), ct = cos(fold), sg = sin(sector), tg = Math.tan(sector);
    pattern.b = W / (m * ct * tg / sqrt(1 + ct * ct * tg * tg));
    pattern.a = D / (n * sqrt(1 - st * st * sg * sg));
    pattern.m = m; pattern.n = n;
    quads(m, n, true);
  } else if (kind === 1) {
    // Richer architectural tessellation for intricate kinetic origami vaults
    const m = max(20, p1 + 8), n = max(30, p2 + 8), st = sin(fold), sg = sin(sector);
    const rho = NAVE.width + NAVE.center, crown = Math.acos(NAVE.center / rho);
    const arc = rho * crown, half = arc + NAVE.spring - NAVE.floor;
    // Pointed cross-section: x, y and outward normal of every longitudinal line.
    pattern.section = new Float32Array(4 * (m + 1));
    for (let i = 0; i <= m; ++i) {
      const q = 2 * i / m - 1, side = q < 0 ? -1 : 1, d = abs(q) * half, k = 4 * i;
      const angle = crown - d / rho;
      pattern.section.set(q === 0 ? [0, NAVE.spring + rho * sin(crown), 0, 1] : d < arc
        ? [side * (rho * cos(angle) - NAVE.center), NAVE.spring + rho * sin(angle), side * cos(angle), sin(angle)]
        : [side * NAVE.width, NAVE.spring - d + arc, side, 0], k);
    }
    pattern.a = NAVE.length / (n * sqrt(1 - st * st * sg * sg));
    pattern.b = 2 * half / m;
    pattern.m = m; pattern.n = n;
    quads(m, n, false); // the inside is the front
  } else if (kind === 2) {
    const m = p1, n = p2;
    pattern.m = m; pattern.n = n;
    for (let j = 0; j <= n; ++j) for (let i = 0; i <= m; ++i) uv.push((i + .5 * (j % 2)) / m, j / n);
    for (let j = 0; j < n; ++j) for (let i = 0; i < m; ++i) {
      const a = j * (m + 1) + i, b = a + 1, d = a + m + 1, c = d + 1;
      if (j % 2) { facet(a, b, c, -1); facet(a, c, d, -1); }
      else { facet(a, b, d, -1); facet(b, c, d, -1); }
    }
  } else if (kind === 3) {
    const m = p1, n = p2, single = v.params[7] < .5;
    pattern.m = m; pattern.n = n;
    // x, z, radius, resting storey height, breathing offset
    pattern.towers = single ? [[0, 0, .80, .235, 0]]
      : [1, .70, .88, .58, .95, .78].map((tall, i) => {
        const a = i * TAU / 6 + .35, r = i % 2 ? .78 : 1.38;
        return [r * cos(a), r * sin(a), .37 + .05 * (i % 3), .275 * tall, i * 1.05];
      });
    for (let tower = 0; tower < pattern.towers.length; ++tower) {
      const first = tower * (m + 1) * (n + 1);
      for (let j = 0; j <= n; ++j) for (let i = 0; i <= m; ++i) uv.push(i / m, j / n);
      for (let j = 0; j < n; ++j) for (let i = 0; i < m; ++i) {
        const a = first + j * (m + 1) + i, b = a + 1, d = a + m + 1, c = d + 1;
        facet(a, b, c, -1);
        facet(a, c, d, -1);
      }
    }
  } else {
    // Nested squares, p1 pleats deep, every side divided into p2 parts.
    const m = 4 * p2, n = p1;
    pattern.m = m; pattern.n = n;
    pattern.square = new Float32Array(2 * (m + 1));
    const corner = [[1,1],[-1,1],[-1,-1],[1,-1],[1,1]];
    for (let i = 0; i <= m; ++i) {
      const s = min(3, floor(i / p2)), f = i / p2 - s;
      pattern.square[2 * i] = corner[s][0] + (corner[s + 1][0] - corner[s][0]) * f;
      pattern.square[2 * i + 1] = corner[s][1] + (corner[s + 1][1] - corner[s][1]) * f;
    }
    quads(m, n, false);
  }
  pattern.nodes = new Float32Array(3 * uv.length / 2);
  pattern.index = new Uint16Array(index);
  pattern.edge = new Float32Array(edge);
  pattern.sheet = new Float32Array(sheet);
  return pattern;
}

function origamiVault(T, options) {
  const shadowMapSize = options?.shadowMapSize ?? 2048;
  const set = stage(T, foldings, 30, 9);
  const { scene, camera, primary, uniforms, felt, pulse, instA, instB, instPhase, pointer, pointerVel, rift, riftMeta, p, now, step, orbit, facing } = set;
  const room = gallery(T, set, shadowMapSize);
  const look = { value: new T.Vector4() };
  const paper = origamiMaterial(T, uniforms, look);
  const patterns = foldings.map(creasePattern);
  let corners = 0;
  for (const pattern of patterns) corners = max(corners, pattern.index.length);

  // Facets own their corners, so each normal is the exact normal of its plane.
  const points = new Float32Array(3 * corners), normals = new Float32Array(3 * corners);
  const edges = new Float32Array(3 * corners), sheets = new Float32Array(2 * corners);
  const geometry = new T.BufferGeometry();
  const aPoint = new T.BufferAttribute(points, 3), aNormal = new T.BufferAttribute(normals, 3);
  const aEdge = new T.BufferAttribute(edges, 3), aSheet = new T.BufferAttribute(sheets, 2);
  aPoint.setUsage(T.DynamicDrawUsage);
  aNormal.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', aPoint);
  geometry.setAttribute('normal', aNormal);
  geometry.setAttribute('aEdge', aEdge);
  geometry.setAttribute('aSheet', aSheet);
  geometry.setDrawRange(0, 0);
  const sculpture = new T.Mesh(geometry, paper);
  sculpture.castShadow = sculpture.receiveShadow = true;
  sculpture.frustumCulled = false;
  scene.add(sculpture);

  // The breath of a fold. A kick deepens the breath already under way and leans the
  // fold one way at once, so it also answers at the turning point. Always bounded.
  function inhale(wave, deep, lean) {
    return p[5] * (1 + .10 * felt[1] + deep * now.swell) * wave + lean * max(p[5], .12) * now.swell;
  }
  // Localized hover-valve helper: sweeps open origami pleats & flaps ("klepjes opengaan!") right under the cursor.
  function pointerFlap(u, v) {
    const act = pointer[2];
    if (act <= .001) return 0;
    const dx = u - pointer[0], dy = v - pointer[1];
    const d2 = dx * dx + dy * dy, d = sqrt(d2);
    const local = Math.exp(-10.5 * d2);
    const ringR = .05 + .52 * pointerVel[2];
    const ringFade = min(1, pointerVel[2] / .14) * Math.exp(-1.2 * pointerVel[2]);
    const ring = Math.exp(-26 * (d - ringR) * (d - ringR)) * ringFade;
    return act * (.55 + .85 * pointer[3]) * (local + .75 * ring * cos(18 * (d - ringR)));
  }
  // Miura-ori with BOTH sweeping macro wave-folding AND intricate cross-sheet micro-pleat ripples.
  function foldSheet(f, t, sector) {
    const { m, n, a, b, nodes } = f;
    const sg = sin(sector), tg = Math.tan(sector);
    const bass = instA[1], mel = instA[3], hat = instB[0], chord = instB[1];
    const pitchD = (instB[2] - .45) * min(1, mel * 2 + instB[3]);
    const bPh = instPhase[0], mPh = instPhase[1], cPh = instPhase[2], hPh = instPhase[3];
    // Bass deepens structural base folds; chords open vaulted canopy curve.
    const rest = p[4] + inhale(sin(.72 * t), .38, .38) + .14 * bass * sin(bPh);
    const tide = (.16 + .32 * p[7]) * (1 + .45 * now.swell + .22 * bass);
    let x = 0, previous = 0;
    for (let pass = 0; pass < 2; ++pass) {
      const middle = .5 * x;
      x = 0;
      for (let i = 0; i <= m; ++i) {
        const ui = i / m;
        const macro = sin(1.5 * TAU * ui - 1.15 * t);
        const micro = .28 * sin(4.0 * TAU * ui + 2.35 * t);
        const colFlap = pointerFlap(ui, pointer[1]);
        const theta = clamp(rest + tide * (macro + micro) - .45 * colFlap, .08, 1.38);
        const st = sin(theta), ct = cos(theta), den = sqrt(1 + ct * ct * tg * tg);
        const S = b * ct * tg / den;
        if (i) x += .5 * (S + previous);
        previous = S;
        if (!pass) continue;
        const H = a * st * sg, L = a * sqrt(1 - st * st * sg * sg), V = b / den;
        const px = x - middle;
        const archBend = p[6] * (.42 - .20 * px * px)
          + .16 * chord * (.55 + .45 * sin(cPh)) * (.5 - .15 * px * px)
          + (.12 + .14 * p[7]) * (1 + .45 * now.swell) * sin(1.35 * TAU * ui - 1.05 * t);
        for (let j = 0; j <= n; ++j) {
          const uj = j / n;
          const flap = pointerFlap(ui, uj);
          const melRipple = .095 * mel * (.70 + .80 * pitchD) * sin(3.0 * TAU * ui - 1.6 * mPh + 2.0 * TAU * uj);
          const hatFlutter = .018 * hat * (((i + j) & 1) ? 1 : -1) * sin(2.5 * hPh + 1.3 * i + j);
          const crossWave = .075 * (1 + .65 * now.swell) * sin(2.5 * TAU * uj + 1.65 * t - 2.0 * ui) + melRipple + hatFlutter;
          const k = 3 * (j * (m + 1) + i);
          nodes[k] = px + .06 * flap * pointerVel[0];
          nodes[k + 1] = ((j & 1) - .5) * H * (1 + .22 * sin(3.0 * TAU * uj - 2.1 * t + TAU * ui) + .95 * flap) + archBend + crossWave + .22 * flap;
          nodes[k + 2] = (j - .5 * n) * L + ((i & 1) - .5) * V * (1 + .55 * flap);
        }
      }
    }
  }
  function foldVault(f, t, sector) {
    const { m, n, a, b, nodes, section } = f;
    const bass = instA[1], mel = instA[3], hat = instB[0], chord = instB[1];
    const pitchD = (instB[2] - .45) * min(1, mel * 2 + instB[3]);
    const bPh = instPhase[0], mPh = instPhase[1], cPh = instPhase[2], hPh = instPhase[3];
    const baseTheta = p[4] + inhale(sin(.65 * t), .40, .38) + .12 * bass * sin(bPh);
    const sg = sin(sector), tg = Math.tan(sector);
    let zCur = NAVE.front;
    for (let j = 0, k = 0; j <= n; ++j) {
      const uj = j / n;
      // Macro architectural breath rolling down the nave + vaulted chord canopy opening
      const waveZ = sin(1.4 * TAU * uj - 1.35 * t);
      const thetaJ = clamp(baseTheta + (.22 + .14 * now.swell) * waveZ + .10 * bass * sin(3.0 * uj + bPh), .15, 1.35);
      const stJ = sin(thetaJ), ctJ = cos(thetaJ);
      const LJ = a * sqrt(1 - stJ * stJ * sg * sg);
      const VJ = .58 * b / sqrt(1 + ctJ * ctJ * tg * tg);
      if (j > 0) zCur -= LJ;
      const macroScale = 1 + (.08 + .07 * now.swell) * waveZ + .085 * chord * (.60 + .40 * sin(cPh));
      for (let i = 0; i <= m; ++i, k += 3) {
        const ui = i / m;
        const q = 4 * i;
        const micro = sin(3.5 * TAU * ui + 2.4 * t) * cos(2.0 * TAU * uj - 1.1 * t);
        const melWave = .08 * mel * (.70 + .80 * pitchD) * sin(2.5 * TAU * uj - 1.5 * mPh + TAU * ui);
        const hatShim = .016 * hat * (((i + j) & 1) ? 1 : -1) * sin(2.2 * hPh + i);
        const flap = pointerFlap(ui, 1 - uj);
        const HJ = a * sin(clamp(thetaJ + .16 * micro + .42 * flap, .12, 1.38)) * sg;
        const off = ((j & 1) - .5) * HJ * (1 + .28 * micro + .95 * flap) + .055 * (1 + .5 * now.swell) * micro + melWave + hatShim + .16 * flap;
        nodes[k] = section[q] * (macroScale + .10 * flap) + section[q + 2] * off;
        nodes[k + 1] = section[q + 1] * (.96 + .04 * macroScale + .05 * flap) + section[q + 3] * off;
        nodes[k + 2] = zCur + ((i & 1) - .5) * VJ * (1 + .65 * flap);
      }
    }
  }
  function foldColumn(f, t, floorY) {
    const { m, n, nodes } = f, rest = .86;
    const bass = instA[1], mel = instA[3], hat = instB[0], chord = instB[1];
    const pitchD = (instB[2] - .45) * min(1, mel * 2 + instB[3]);
    const bPh = instPhase[0], mPh = instPhase[1], cPh = instPhase[2], hPh = instPhase[3];
    const lean = 2 * sin(PI / (2 * m)), crease = .0324 + (rest * lean) ** 2;
    let yCur = floorY;
    for (let j = 0, k = 0; j <= n; ++j) {
      const uj = j / n;
      // Travelling Yoshimura harmonic wave climbing continuously up the faceted column
      const wave = sin(1.5 * TAU * uj - 1.45 * t);
      const h = .18 * (1 + .48 * inhale(wave, .45, -.55) + .12 * bass * sin(bPh - 2.0 * uj));
      const R = sqrt(max(1e-4, crease - h * h)) / lean * (1 + .075 * chord * (.60 + .40 * sin(cPh)));
      const turn = .22 * t + .28 * sin(TAU * uj - .95 * t) + .18 * mel * (.70 + .75 * pitchD) * sin(2.0 * TAU * uj - 1.4 * mPh);
      for (let i = 0; i <= m; ++i, k += 3) {
        const ui = i / m;
        const angle = (i + .5 * (j & 1)) * TAU / m + turn;
        const flap = pointerFlap(ui, uj);
        const ripple = 1 + .055 * (1 + .5 * now.swell) * sin(3 * TAU * ui + 2.1 * t - 4 * uj)
          + .065 * mel * sin(2.5 * TAU * uj - 1.5 * mPh + TAU * ui)
          + .020 * hat * (((i + j) & 1) ? 1 : -1) * sin(2.4 * hPh + i) + .24 * flap;
        nodes[k] = R * ripple * sin(angle);
        nodes[k + 1] = yCur + .06 * flap * ((j & 1) ? 1 : -1);
        nodes[k + 2] = R * ripple * cos(angle);
      }
      yCur += h;
    }
  }
  function foldTowers(f, t, floorY) {
    const { m, n, nodes, towers } = f;
    const bass = instA[1], mel = instA[3], hat = instB[0], chord = instB[1];
    const pitchD = (instB[2] - .45) * min(1, mel * 2 + instB[3]);
    const bPh = instPhase[0], mPh = instPhase[1], cPh = instPhase[2], hPh = instPhase[3];
    for (let tower = 0, k = 0; tower < towers.length; ++tower) {
      const at = towers[tower], R = at[2], h0 = at[3];
      const crease = h0 * h0 + 2 * R * R * (1 - cos(p[4]));
      let twist = .18 * t * (tower % 2 ? -1 : 1), y = floorY;
      for (let j = 0; j <= n; ++j) {
        const uj = j / n;
        const swayX = .045 * uj * sin(.95 * t + at[4]) + .04 * mel * uj * sin(mPh + at[4]);
        const swayZ = .045 * uj * cos(.82 * t + at[4]) + .04 * chord * uj * cos(cPh + at[4]);
        const flap = pointerFlap(.5 + at[0] * .25, uj);
        for (let i = 0; i <= m; ++i, k += 3) {
          const angle = i * TAU / m + twist + .32 * flap;
          const rad = R * (1 + .075 * chord * (.55 + .45 * sin(cPh + tower))
            + .025 * hat * (((i + j) & 1) ? 1 : -1) * sin(2.3 * hPh + i) + .22 * flap);
          nodes[k] = at[0] + swayX + rad * sin(angle);
          nodes[k + 1] = y;
          nodes[k + 2] = at[1] + swayZ + rad * cos(angle);
        }
        const h = h0 * (1 + .52 * inhale(sin(.95 * t - at[4] - (.55 + .9 * p[7]) * j), .22, -.22)
          + .10 * bass * sin(bPh - .8 * j + at[4]) + .09 * mel * (.7 + .7 * pitchD) * sin(mPh - 1.1 * j));
        twist += Math.acos(clamp(1 - (crease - h * h) / (2 * R * R), -1, 1));
        y += h;
      }
    }
  }
  function foldSaddle(f, t) {
    const { m, n, nodes, square } = f;
    const bass = instA[1], mel = instA[3], hat = instB[0], chord = instB[1];
    const pitchD = (instB[2] - .45) * min(1, mel * 2 + instB[3]);
    const bPh = instPhase[0], mPh = instPhase[1], cPh = instPhase[2], hPh = instPhase[3];
    const baseTheta = p[4] + inhale(sin(.72 * t), .38, .28) + .12 * bass * sin(bPh);
    const width = 1.95 / n;
    const spinA = .26 * t, cs = cos(spinA), sn = sin(spinA);
    for (let j = 0, k = 0; j <= n; ++j) {
      const uj = j / n;
      const wave = sin(1.8 * TAU * uj - 1.4 * t);
      const theta = clamp(baseTheta + (.18 + .12 * now.swell) * wave, .15, 1.30);
      const stepR = width * cos(.72 * theta), H = width * sin(.72 * theta);
      const lift = 1.15 * p[6] * sin(theta) * (1 + .25 * now.swell + .20 * chord * (.55 + .45 * sin(cPh))) / 1.7;
      for (let i = 0; i <= m; ++i, k += 3) {
        const ui = i / m;
        const micro = .055 * (1 + .5 * now.swell) * sin(4.0 * TAU * ui + 2.2 * t - 3.0 * uj)
          + .08 * mel * (.70 + .80 * pitchD) * sin(3.0 * TAU * uj - 1.5 * mPh + TAU * ui)
          + .018 * hat * (((i + j) & 1) ? 1 : -1) * sin(2.5 * hPh + i);
        const rx = square[2 * i] * j * stepR, rz = square[2 * i + 1] * j * stepR;
        const x = rx * cs - rz * sn, z = rx * sn + rz * cs;
        const flap = pointerFlap(.5 + x * .24, .5 - z * .24);
        nodes[k] = x;
        nodes[k + 1] = lift * rx * rz + ((j & 1) - .5) * H * (1 + 1.1 * flap) + micro + .22 * flap;
        nodes[k + 2] = z;
      }
    }
  }
  function writeFacets(f) {
    const { nodes, index } = f;
    const rAge = rift[2], rPow = rift[3], rSeed = riftMeta[0], rShock = riftMeta[2], rTear = riftMeta[3];
    const rw = uniforms.uRiftWorld.value;
    const rcx = rw.x, rcy = rw.y, rcz = rw.z, rScale = max(1.35, rw.w * 0.95);
    const rShockR = rShock * rScale * 1.12;
    const rShockFade = rPow > 0.001 ? rPow * Math.exp(-0.38 * rAge) : 0;
    const rUnfoldEnv = rPow > 0.001
      ? ease(clamp((rAge - 0.04) / 0.22, 0, 1)) * (1 - ease(clamp((rAge - 1.78) / 1.32, 0, 1)))
        * clamp(rPow / 0.95, 0, 1.25) * (0.48 + 0.52 * clamp(rTear, 0, 1.2))
      : 0;
    const rRefoldEnv = rPow > 0.001
      ? ease(clamp((rAge - 1.25) / 0.45, 0, 1)) * (1 - ease(clamp((rAge - 2.85) / 1.45, 0, 1))) * rPow
      : 0;
    // Taut geometric refolding wave across shared nodes before per-facet explosive unfolding & flutter.
    if (rPow > 0.001 && rRefoldEnv > 0.001) {
      for (let i = 0; i < nodes.length; i += 3) {
        const dx = nodes[i] - rcx, dy = nodes[i + 1] - rcy, dz = nodes[i + 2] - rcz;
        const dist = sqrt(dx * dx + dy * dy + dz * dz) + 1e-4;
        const wave = rRefoldEnv * 0.16 * sin(5.2 * dist - 6.4 * rAge) * Math.exp(-0.26 * dist);
        nodes[i + 1] += wave;
        nodes[i] += (dx / dist) * 0.35 * wave;
        nodes[i + 2] += (dz / dist) * 0.35 * wave;
      }
    }
    for (let k = 0, o = 0, tri = 0; k < index.length; k += 3, o += 9, ++tri) {
      const a = 3 * index[k], b = 3 * index[k + 1], c = 3 * index[k + 2];
      let ax = nodes[a], ay = nodes[a + 1], az = nodes[a + 2];
      let bx = nodes[b], by = nodes[b + 1], bz = nodes[b + 2];
      let cx = nodes[c], cy = nodes[c + 1], cz = nodes[c + 2];
      let ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      let size = sqrt(nx * nx + ny * ny + nz * nz);
      if (size > 1e-12) { nx /= size; ny /= size; nz /= size; } else { nx = nz = 0; ny = 1; }
      if (rPow > 0.001) {
        const mx = (ax + bx + cx) * 0.33333333, my = (ay + by + cy) * 0.33333333, mz = (az + bz + cz) * 0.33333333;
        const dx = mx - rcx, dy = my - rcy, dz = mz - rcz;
        const dist = sqrt(dx * dx + dy * dy + dz * dz) + 1e-4;
        const sd = (dist - rShockR) / (0.58 * rScale);
        const crest = Math.exp(-(sd * sd)) * rShockFade;
        const unfold = rUnfoldEnv * Math.exp(-0.52 * dist);
        const flutterAmt = min(1.35, 1.15 * crest + 0.88 * unfold);
        if (flutterAmt > 0.002) {
          const signT = (tri & 1) ? 1 : -1;
          const phaseT = tri * 1.618034 + rSeed;
          const lift = (0.48 * crest + 0.36 * unfold) * (0.68 + 0.52 * sin(phaseT + 5.6 * rAge));
          const push = 0.28 * crest + 0.18 * unfold;
          const ox = nx * lift + (dx / dist) * push;
          const oy = ny * lift + (dy / dist) * push;
          const oz = nz * lift + (dz / dist) * push;
          // Rodrigues rotation of the origami facet around its own crease hinge edge u = normalize(b - a).
          const uLen = sqrt(ux * ux + uy * uy + uz * uz);
          const hx = uLen > 1e-6 ? ux / uLen : 1, hy = uLen > 1e-6 ? uy / uLen : 0, hz = uLen > 1e-6 ? uz / uLen : 0;
          const ang = flutterAmt * (0.88 * sin(6.4 * rAge + phaseT) + 0.68 * crest * signT);
          const ca = cos(ang), sa = sin(ang), omc = 1 - ca;
          // Rotate (a - m), (b - m), (c - m) and translate by (ox, oy, oz).
          let rx = ax - mx, ry = ay - my, rz = az - mz;
          let dot = hx * rx + hy * ry + hz * rz;
          ax = mx + ox + rx * ca + (hy * rz - hz * ry) * sa + hx * dot * omc;
          ay = my + oy + ry * ca + (hz * rx - hx * rz) * sa + hy * dot * omc;
          az = mz + oz + rz * ca + (hx * ry - hy * rx) * sa + hz * dot * omc;
          rx = bx - mx; ry = by - my; rz = bz - mz;
          dot = hx * rx + hy * ry + hz * rz;
          bx = mx + ox + rx * ca + (hy * rz - hz * ry) * sa + hx * dot * omc;
          by = my + oy + ry * ca + (hz * rx - hx * rz) * sa + hy * dot * omc;
          bz = mz + oz + rz * ca + (hx * ry - hy * rx) * sa + hz * dot * omc;
          rx = cx - mx; ry = cy - my; rz = cz - mz;
          dot = hx * rx + hy * ry + hz * rz;
          cx = mx + ox + rx * ca + (hy * rz - hz * ry) * sa + hx * dot * omc;
          cy = my + oy + ry * ca + (hz * rx - hx * rz) * sa + hy * dot * omc;
          cz = mz + oz + rz * ca + (hx * ry - hy * rx) * sa + hz * dot * omc;
          ux = bx - ax; uy = by - ay; uz = bz - az; vx = cx - ax; vy = cy - ay; vz = cz - az;
          nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx;
          size = sqrt(nx * nx + ny * ny + nz * nz);
          if (size > 1e-12) { nx /= size; ny /= size; nz /= size; } else { nx = nz = 0; ny = 1; }
        }
      }
      points[o] = ax; points[o + 1] = ay; points[o + 2] = az;
      points[o + 3] = bx; points[o + 4] = by; points[o + 5] = bz;
      points[o + 6] = cx; points[o + 7] = cy; points[o + 8] = cz;
      normals[o] = normals[o + 3] = normals[o + 6] = nx;
      normals[o + 1] = normals[o + 4] = normals[o + 7] = ny;
      normals[o + 2] = normals[o + 5] = normals[o + 8] = nz;
    }
    aPoint.needsUpdate = true;
    aNormal.needsUpdate = true;
  }

  let current = -1;
  function update(s, width, height, dt) {
    const t = step(s, width, height, dt), idx = now.idx, view = foldViews[idx], f = patterns[idx];
    if (current !== idx) {
      current = idx;
      edges.set(f.edge);
      sheets.set(f.sheet);
      aEdge.needsUpdate = aSheet.needsUpdate = true;
      geometry.setDrawRange(0, f.index.length);
    }
    // Update camera orbit first so uRiftWorld holds the exact projected 3D click point for facet unfolding.
    if (f.kind === 1) {
      orbit(s, facing(s, .24), clamp(view[3] + .30 * s.cam[1], -.1, .5), view[0], view[1], view[4]);
    } else {
      orbit(s, s.cam[0] + view[2], view[3] + .58 * s.cam[1], view[0], view[1], view[4]);
    }
    const sector = foldings[idx].params[3];
    if (f.kind === 0) foldSheet(f, t, sector);
    else if (f.kind === 1) foldVault(f, t, sector);
    else if (f.kind === 2) foldColumn(f, t, view[5]);
    else if (f.kind === 3) foldTowers(f, t, view[5]);
    else foldSaddle(f, t);
    writeFacets(f);

    const finish = view[7], drift = .5 * sin(.06 * t) + .15 * uniforms.uNeural.value.x;
    paper.color.copy(primary);
    paper.metalness = finish === 0 ? 0 : finish === 1 ? .88 : finish === 2 ? .55 : .35;
    paper.roughness = finish === 0 ? .92 : finish === 1 ? .34 : finish === 2 ? .22 : .28;
    // Finish, soaked light, crease light (snare crease-edge highlight snaps), lantern light.
    look.value.set(finish, .22 + .16 * now.light + .14 * instB[1] + .25 * pulse[3],
      .6 + .5 * now.resonance + .25 * felt[3] + 1.10 * pulse[1] + .95 * instA[2] + .60 * pulse[3],
      idx === 9 ? .20 + .10 * now.light + .05 * felt[1] + .12 * instA[1] + .20 * pulse[0] + .16 * pulse[3]
        : idx === 0 ? .06 + .05 * pulse[0] + .06 * instB[1] + .06 * pulse[3] : 0);
    room.floorAt(view[5], view[6], .06 + .05 * now.light);
    if (f.kind === 1) {
      // Enter through the open front, low enough to rake rib after rib.
      const chapel = finish === 3;
      room.illuminate(-3.9 + drift, 3.3, 8.6, chapel ? 2.2 : 3.1, chapel ? 3.2 : .5);
      room.rim.position.set(2.2 - drift, 1.3, -9);
    } else {
      // Low for a sheet, so a shallow fold still throws a shadow. Higher for a tower.
      const low = f.kind === 0;
      room.illuminate(-7.4 + drift, low ? 3.4 : 5.8, 3.2 + drift, finish === 0 ? 3.1 : 3.6, finish === 0 ? .5 : 1.4);
      const back = s.cam[0] + view[2] + 2.5;
      room.rim.position.set(6 * sin(back), 2.4, 6 * cos(back));
    }
  }
  function dispose() {
    geometry.dispose();
    paper.dispose();
    room.dispose();
    scene.clear();
  }
  return { scene, camera, update, dispose };
}

// ---------------------------------------------------------------- Glass Medusa

// Half width, half height, pitch, look height, mouth arms
const seaViews = [
  [1.85,1.58,.18,-.02,4], [1.60,1.72,.10,-.20,0], [2.15,1.95,.14,-.10,0], [1.80,1.80,.16,.00,0],
  [2.70,1.25,.14, .00,0], [1.90,1.92,.14,-.45,8], [2.30,1.80,.12,-.10,4], [2.20,1.95,.12,-.40,6],
  [1.80,1.80,.16, .00,0], [1.80,2.35,.10,-.90,4],
];
const ZOOIDS = 112;

const seaCommon = `
  uniform vec3 uPri, uSec, uAcc;
  uniform vec4 uP, uQ, uAudio, uNeural, uControl, uCount, uShells;
  uniform vec2 uSize;
  uniform vec4 uPulse, uPointer, uPointerVel; // kick, snare, air, drop + cursor hover wake
  uniform vec4 uInstA, uInstB, uInstPhase; // 6-instrument polyphony
  uniform vec4 uRift, uRiftMeta, uRiftWorld;
  uniform vec3 uRiftRight, uRiftUp, uRiftFwd;
  uniform float uPhase, uSwell;
  const float TAU = 6.28318530718;
  const float GOLD = 2.39996323;
  mat2 spin(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  float melPitch() { return (uInstB.z - .45) * clamp(uInstA.w * 2.0 + uInstB.w, 0.0, 1.0); }
  float hash(float n) {
    vec3 q = fract(vec3(n) * vec3(.1031,.11369,.13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z);
  }
  vec3 rainbow(float x) { return .5 + .5 * cos(TAU * (vec3(0.0,.33,.67) + x)); }
  float exposure() {
    return (.62 + .72 * uControl.z) * (1.0 + .20 * uAudio.w + .15 * uPulse.x + .45 * uPulse.w);
  }
`;
const seaVertex = seaCommon + `
  // The clock of a bell: phi + .45 sin(phi) hurries through the stroke and lingers after.
  float beat(float id, float lag) {
    float f = mod(uPhase * (1.28 + .22 * hash(id + 3.0)) + id * GOLD, TAU) - lag;
    return f + .45 * sin(f);
  }
  // Center and size of each animal: bell glides smoothly on bassline + chords.
  vec4 animal(float id) {
    float rise = .07 * sin(beat(id, 1.2))
      + .11 * uInstA.y * sin(uInstPhase.x + 1.7 * id)
      + .09 * uInstB.y * cos(.8 * uInstPhase.z + id);
    if (uP.y < 1.5 || uP.x == 3.0) return vec4(0.0, (uP.x == 1.0 ? .22 : .42) + rise, 0.0, 1.0);
    if (uP.y < 2.5) {
      float a = .10 * uPhase + id * 3.14159265 + .5;
      return vec4(.98 * cos(a), .42 + .16 * sin(.23 * uPhase + 2.4 * id) + .7 * rise, .62 * sin(a), .72);
    }
    float a = id * GOLD + .035 * uPhase, r = .42 + .42 * sqrt(id);
    float y = 1.12 - .265 * mod(id * 4.0, 9.0);
    return vec4(1.18 * r * cos(a), y + .5 * rise, .85 * r * sin(a), .30 + .15 * hash(id + 9.0));
  }
  vec3 place(float id, vec3 q) {
    vec4 body = animal(id);
    q.xy = spin(.15 * sin(.31 * uPhase + 2.0 * id) + .05 * uNeural.x) * q.xy;
    q.yz = spin(.11 * sin(.23 * uPhase + 1.0 + 3.0 * id)) * q.yz;
    vec3 bodyPos = body.xyz + body.w * q;
    if (uPointer.z > .001) {
      vec3 ptrW = vec3((uPointer.x - .5) * 3.8, (uPointer.y - .5) * 3.0, 0.0);
      vec3 dp = bodyPos - ptrW;
      float d2 = dot(dp.xy, dp.xy) + .25 * dp.z * dp.z;
      float env = exp(-1.1 * d2) * uPointer.z * (.45 + .85 * uPointer.w);
      float wv = sin(6.5 * sqrt(d2) - 4.0 * uPhase);
      bodyPos += vec3(uPointerVel.xy * .14 * env, .10 * wv * env) + dp * inversesqrt(max(dot(dp, dp), 1e-8)) * .12 * env;
    }
    return bodyPos;
  }
  // One sculpted surface of revolution. The threads call it too, so they stay attached.
  vec3 bell(float id, float th, float v, float inner, float lag) {
    float stroke = uQ.y * (1.0 + .10 * uAudio.y) * (.5 + .5 * sin(beat(id, lag)));
    // Kick squeezes the bell; bassline pulses muscular propulsion; chords broaden translucency.
    stroke += (.40 * uQ.y + .10) * uSwell * exp(-1.1 * lag)
      + .22 * uInstA.y * (.5 + .5 * sin(uInstPhase.x - lag)) * exp(-.6 * lag)
      - .14 * uInstB.y * (.5 + .5 * cos(uInstPhase.z - .5 * lag)) * exp(-.5 * lag);
    stroke = clamp(stroke, -.25, 1.25);
    if (uPointer.z > .001) {
      float pAng = atan(uPointer.y - .5, uPointer.x - .5 + 1e-4);
      float nearHem = smoothstep(.18, .95, v) * uPointer.z * (.40 + .85 * uPointer.w);
      stroke += .24 * nearHem * cos(2.0 * (th - pAng) - 4.5 * uPhase) * exp(-.7 * lag);
    }
    float r, y;
    if (uP.x == 1.0) {
      float psi = v * 3.14159265;
      r = .56 * sin(psi) * (1.0 + .05 * cos(8.0 * th)) * (1.0 - .5 * stroke);
      y = .92 * cos(psi) - .10 * sin(psi) * sin(psi);
    } else if (uP.x == 5.0) {
      float psi = v * 1.50;
      r = .76 * sin(psi) + .17 * smoothstep(.55, .85, v);
      y = .96 * cos(psi) - .05;
      r *= 1.0 + .060 * cos(uP.z * th) * smoothstep(.42, .78, v);
      r *= 1.0 - .44 * stroke * v * v;
      y += .26 * stroke * (1.0 - v * v)
        - .085 * (.5 + .5 * cos(uP.z * th)) * smoothstep(.84, 1.0, v);
    } else {
      float psi = v * 1.44;
      r = 1.02 * sin(psi);
      y = .66 * cos(psi) - .06;
      r *= 1.0 - .44 * stroke * v * v;
      y += .32 * stroke * (1.0 - v * v);
      float hem = v * v * v * v;
      r *= 1.0 + .024 * cos(16.0 * th) * hem * hem;
    }
    // The inner wall meets the outer one at the margin.
    float wall = inner * (1.0 - pow(v, 6.0));
    r *= 1.0 - .15 * wall;
    y -= .11 * wall;
    if (uRift.w > 0.001) {
      float billow = uRift.w * (0.45 + 0.55 * uRiftMeta.w) * sin(3.0 * v - 4.2 * uRift.z + uRiftMeta.x + id);
      r *= 1.0 + 0.30 * v * v * (0.45 * uRift.w + 0.35 * billow);
      y += 0.14 * uRift.w * (1.0 - v * v) * cos(2.2 * uRift.z + th + uRiftMeta.x);
    }
    return vec3(r * cos(th), y, r * sin(th));
  }
  // The girdle swims by sending one wave through its whole length.
  vec3 girdle(float u, float v) {
    float x = (u - .5) * 4.7;
    float travel = 1.75 * x - mod(.82 * uPhase, TAU);
    float swim = 1.0 + uQ.y * (.6 + .10 * uAudio.y) + .18 * uSwell + .16 * uInstA.y + .14 * uInstB.y;
    float lean = 1.05 * sin(.85 * x - mod(.47 * uPhase, TAU)) + .3;
    float width = .29 * pow(max(0.0, sin(3.14159265 * clamp(u, 0.0, 1.0))), .40);
    vec3 c = vec3(x, .40 * swim * sin(travel) + .16 * uInstA.w * sin(1.6 * x - uInstPhase.y) * (1.0 + .6 * melPitch()),
      .46 * swim * sin(.9 * x - mod(.33 * uPhase, TAU)));
    if (uPointer.z > .001) {
      float pu = (uPointer.x - .5) * 4.7;
      float env = exp(-1.4 * (x - pu) * (x - pu)) * uPointer.z * (.45 + .9 * uPointer.w);
      c.y += .28 * env * sin(5.5 * (x - pu) - 4.0 * uPhase) + .12 * env * uPointerVel.y;
      c.z += .20 * env * cos(5.0 * (x - pu) - 3.5 * uPhase);
    }
    return c + width * (2.0 * v - 1.0) * vec3(-.35 * cos(travel), cos(lean), sin(lean));
  }
  vec3 stem(float s) {
    float a = 4.6 * s + mod(.13 * uPhase, TAU), wave = .10 * s * sin(9.0 * s - mod(1.1 * uPhase, TAU));
    return vec3((1.50 - .45 * s) * cos(a) + wave, 1.42 - 2.35 * s + .5 * wave, .95 * sin(a));
  }
  // Expand a line in screen space. Returns the coverage lost below one pixel.
  float widen(vec3 a, vec3 b, float halfWidth, float side, out vec4 clip) {
    clip = projectionMatrix * viewMatrix * vec4(a, 1.0);
    vec4 next = projectionMatrix * viewMatrix * vec4(b, 1.0);
    vec2 delta = (next.xy / max(next.w, .001) - clip.xy / max(clip.w, .001)) * uSize;
    vec2 across = vec2(-delta.y, delta.x) * inversesqrt(max(dot(delta, delta), 1e-10));
    float px = halfWidth * projectionMatrix[1][1] * .5 * uSize.y / max(clip.w, .001);
    float drawn = max(px, .85);
    clip.xy += across * side * drawn * 2.0 / uSize * clip.w;
    return clamp(px / drawn, .30, 1.0);
  }
  // Click-rift swirling abyssal vortex & outward bioluminescent billow.
  void riftMedusa(inout vec3 p, float seed, float swirlW, float billowW, out float rGlow) {
    rGlow = 0.0;
    if (uRift.w <= 0.001) return;
    float rPow = uRift.w, rAge = uRift.z, rSeed = uRiftMeta.x, rShock = uRiftMeta.z, rTear = uRiftMeta.w;
    vec3 rc = uRiftWorld.xyz;
    float sScale = max(1.1, uRiftWorld.w * 0.90);
    float rDir = mod(floor(rSeed), 2.0) < 0.5 ? 1.0 : -1.0;
    vec3 d = p - rc;
    float dist = length(d);
    float blast = rPow * smoothstep(0.0, 0.08, rAge) * exp(-1.05 * max(0.0, rAge - 0.14));
    float sd = (dist - rShock * sScale * 1.10) / (0.42 * sScale);
    float shock = exp(-(sd * sd)) * rPow * exp(-0.40 * rAge);
    float vortex = smoothstep(0.14, 0.58, rAge) * (1.0 - smoothstep(1.95, 3.55, rAge))
      * clamp(rPow / 0.95, 0.0, 1.2) * (0.46 + 0.54 * clamp(rTear, 0.0, 1.2));
    vec3 loc = vec3(dot(d, uRiftRight), dot(d, uRiftUp), dot(d, uRiftFwd));
    float r2 = length(loc.xy) + 1e-4;
    float ang = rDir * (1.75 * vortex + 1.20 * blast) * exp(-r2 / (1.85 * sScale)) * swirlW;
    loc.xy = spin(ang) * loc.xy;
    vec2 dir2 = loc.xy / r2;
    float near = exp(-dist / (1.65 * sScale));
    float radPush = (0.56 * blast * near + 0.44 * shock + 0.30 * vortex * sin(3.8 * dist - 3.6 * rAge + seed)) * billowW * sScale;
    loc.xy += dir2 * radPush;
    loc.z += (0.28 * shock + 0.24 * vortex * cos(3.2 * dist - 2.8 * rAge + seed)) * billowW * sScale;
    p = rc + uRiftRight * loc.x + uRiftUp * loc.y + uRiftFwd * loc.z;
    rGlow = clamp(1.30 * shock + 0.85 * vortex * near + 0.90 * blast * near, 0.0, 2.0);
  }
`;
const seaFragment = seaCommon + `
  out vec4 fragColor;
  // The canvas adds light after encoding, so encode the hue and scale the amount.
  vec3 encoded(vec3 c) { return linearToOutputTexel(vec4(max(c, vec3(0.0)), 1.0)).rgb; }
  float soft(float amount) { return 1.0 - exp(-max(0.0, amount)); }
`;

const bellVertex = seaVertex + `
  in float serial;
  out vec3 vNormal;
  out vec3 vView;
  out vec2 vPolar;
  out vec2 vGrid;
  out float vRiftGlow;
  flat out vec2 vWho;
  vec3 surface(float id, float u, float v, float inner, out float rGlow) {
    vec3 world = uP.x == 4.0 ? girdle(u, v) : place(id, bell(id, u * TAU, v, inner, 0.0));
    riftMedusa(world, id * 2.1 + v * 3.0, 0.65, 0.58, rGlow);
    return world;
  }
  void main() {
    float id = floor((serial + .5) / 2.0), inner = serial - 2.0 * id;
    float u = position.x, v = position.y;
    float rGlow = 0.0, g0 = 0.0, g1 = 0.0, g2 = 0.0;
    vec3 world = surface(id, u, v, inner, rGlow);
    // Finite differences keep the shading honest on flutes and scallops.
    float e = .004, vv = clamp(v, .02, .975), uu = uP.x == 4.0 ? clamp(u, .01, .985) : u;
    vec3 o = surface(id, uu, vv, inner, g0);
    vec3 n = cross((surface(id, uu + e, vv, inner, g1) - o) / e, (surface(id, uu, vv + e, inner, g2) - o) / e);
    vNormal = mat3(viewMatrix) * (n / max(length(n), 1e-5));
    vec4 mv = viewMatrix * vec4(world, 1.0);
    vView = mv.xyz;
    vPolar = v * vec2(cos(u * TAU), sin(u * TAU));
    vGrid = vec2(u, v);
    vRiftGlow = rGlow;
    vWho = vec2(id, inner);
    gl_Position = projectionMatrix * mv;
  }
`;
const bellFragment = seaFragment + `
  in vec3 vNormal;
  in vec3 vView;
  in vec2 vPolar;
  in vec2 vGrid;
  in float vRiftGlow;
  flat in vec2 vWho;
  void main() {
    vec2 slopeP = fwidth(vPolar), slopeG = fwidth(vGrid);
    float px = max(max(slopeP.x, slopeP.y), 1e-4);
    float face = abs(dot(vNormal / max(length(vNormal), 1e-5), normalize(-vView)));
    float rim = pow(1.0 - min(face, 1.0), 2.3);
    float u = vGrid.x, v = vGrid.y, radius = length(vPolar);
    float angle = atan(vPolar.y, vPolar.x + (radius < 1e-4 ? 1e-4 : 0.0));
    float pair = uP.y > 1.5 && uP.y < 2.5 ? vWho.x : fract(vWho.x * .37);
    vec3 film = rainbow(1.15 * face + .35 * v + .04 * uPhase + .22 * uPulse.z + .22 * melPitch() + .35 * vRiftGlow);
    vec3 glass = mix(mix(uPri, uSec, clamp(pair + .25 * v, 0.0, 1.0)), uAcc, clamp(.45 * rim + .35 * vRiftGlow, 0.0, 1.0));
    glass = mix(glass, film, min(.92, .55 * uQ.z * (.35 + .65 * rim) + (.50 * uPulse.z + .45 * uInstB.x + .42 * vRiftGlow) * rim));
    float body = (.022 + .50 * rim) * (1.0 + .30 * uInstB.y + (.70 * uPulse.y + .65 * uInstA.z + .50 * uPulse.z + .55 * uInstB.x + .85 * vRiftGlow) * rim) + .18 * vRiftGlow, detail = 0.0;
    vec3 detailTint = uAcc;
    vec3 extra = vec3(0.0);
    float ciliaSpark = uInstB.x * pow(.5 + .5 * sin(24.0 * angle + 2.4 * uInstPhase.w), 5.0) + .85 * uInstA.z;

    if (uP.x == 0.0) {
      // Fine radial canals, denser toward the margin.
      float canals = min(64.0, uP.z * 8.0);
      float d = abs(sin(.5 * canals * angle)) * 2.0 / canals * radius;
      detail = .20 * (1.0 - smoothstep(.5 * px, 1.6 * px + .002, d)) * smoothstep(.40, .95, radius);
      if (uP.z < 8.0) {
        // Four gonads: horseshoes, open toward the margin.
        float sector = mod(angle, TAU / 4.0) - TAU / 8.0;
        vec2 q = radius * vec2(cos(sector), sin(sector)) - vec2(.34, 0.0);
        float shoe = 1.0 - smoothstep(.020, .055 + px, abs(length(q) - .125));
        detail += .62 * shoe * (1.0 - smoothstep(.055, .115, q.x)) * (1.0 - .5 * vWho.y);
      }
      detail += .42 * smoothstep(.945, .985, v) * (.65 + .35 * cos(16.0 * angle)) * (1.0 + 1.20 * ciliaSpark);
    } else if (uP.x == 1.0) {
      // Eight rows of comb plates. A wave of color runs along each of them.
      float lane = u * 8.0, row = abs(fract(lane) - .5);
      float along = smoothstep(.10, .17, v) * (1.0 - smoothstep(.80, .90, v)) * (1.0 - vWho.y);
      float comb = (1.0 - smoothstep(.095, .150 + 8.0 * slopeG.x, row)) * along;
      float plate = mix(.55 + .45 * sin(260.0 * v), .55, smoothstep(.006, .018, slopeG.y));
      float stroke = pow(.5 + .5 * cos(TAU * (2.4 * v - .34 * uPhase) + .4 * floor(lane)), 2.0);
      extra = encoded(mix(uAcc, rainbow(2.2 * v - .30 * uPhase + .06 * floor(lane)
        + .35 * uPulse.z + .30 * uInstB.x), .35 + .65 * uQ.z))
        * comb * plate * (.24 + .76 * stroke) * (1.0 + .80 * uPulse.y + .90 * uPulse.z + 1.15 * ciliaSpark);
      detail = .16 * (1.0 - smoothstep(.05, .22, abs(row - .5))) * along
        + .30 * smoothstep(.93, .99, 1.0 - v);
      body *= .85;
    } else if (uP.x == 4.0) {
      // Comb rows along both edges, a canal through the middle, fine cross threads.
      float side = abs(2.0 * v - 1.0), ends = smoothstep(0.0, .06, u) * smoothstep(0.0, .06, 1.0 - u);
      float hem = smoothstep(.86, .95, side) * ends;
      float plate = mix(.6 + .4 * sin(900.0 * u), .6, smoothstep(.0016, .005, slopeG.x));
      float stroke = pow(.5 + .5 * cos(TAU * (5.0 * u - .30 * uPhase)), 2.0);
      extra = encoded(rainbow(3.0 * u - .22 * uPhase + .2 * v + .35 * uPulse.z + .30 * uInstB.x)) * hem * plate
        * (.25 + .75 * stroke) * (1.0 + .80 * uPulse.y + .90 * uPulse.z + 1.15 * ciliaSpark);
      detail = .26 * (1.0 - smoothstep(.02, .06, side)) * ends;
      body = (.075 + .42 * rim * (1.0 + .70 * uPulse.y + .50 * uPulse.z + .65 * ciliaSpark)) * ends * (.65 + .35 * film.g);
    } else {
      // Crown: ribs in the flutes, a groove below the dome, a glowing stomach.
      float d = abs(sin(.5 * uP.z * angle)) * 2.0 / uP.z * radius;
      detail = .34 * (1.0 - smoothstep(.5 * px, 1.8 * px + .006, d)) * smoothstep(.35, .70, radius);
      detail += .30 * (1.0 - smoothstep(.010, .030 + px, abs(v - .57)));
      detail += .34 * smoothstep(.95, .99, v) * (1.0 + 1.15 * ciliaSpark);
      float heart = exp(-9.0 * radius * radius) * vWho.y;
      extra = encoded(mix(uSec, uAcc, .35)) * .42 * heart * (1.0 + .50 * uPulse.x + .80 * uPulse.w);
      body *= 1.10;
    }
    float light = exposure() * (vWho.y > .5 && uP.x != 4.0 ? .58 : 1.0);
    detail *= 1.0 + .60 * uPulse.x + .50 * uPulse.y;
    vec3 sum = encoded(glass) * soft(body * light) + encoded(detailTint) * soft(detail * light)
      + extra * min(1.25, light);
    // One wall of glass keeps its hue: scale it back as a whole, never clip a channel.
    float peak = max(sum.r, max(sum.g, sum.b));
    sum *= min(1.0, .90 / max(peak, 1e-4));
    fragColor = vec4(sum, 1.0);
  }
`;

const threadVertex = seaVertex + `
  in float serial;
  out vec2 vRibbon;
  out vec3 vTint;
  flat out vec3 vThread;
  // The two fishing lines of a comb jelly leave from pockets in its sides.
  vec3 fishing(float side, float s) {
    float w = beat(0.0, 0.0), len = 1.15 * uQ.x;
    vec3 root = vec3(side * .40, .12, 0.0);
    root += vec3(side * (.62 * s * (1.0 - .45 * s)), -len * s * (.35 + .65 * s), .30 * side * s);
    root += .20 * s * vec3(sin(w - 3.0 * s + side), 0.0, cos(.8 * w - 3.0 * s));
    return place(0.0, root);
  }
  vec3 path(float id, float j, float s) {
    float seed = hash(j + 17.0 * id + 1.0), w = beat(id, 0.0);
    vec3 current = s * s * vec3(.20 * sin(.23 * uPhase + id), 0.0, .16 * cos(.19 * uPhase + id));
    vec3 outP = vec3(0.0);
    if (uP.x == 2.0) {
      if (j < .5) {
        outP = stem(s);
      } else {
        float at = .20 + .80 * j / max(1.0, uCount.x - 1.0);
        float len = uQ.x * (.16 + .34 * seed) * (.6 + .4 * sin(3.14159265 * at));
        vec3 root = stem(at);
        float roll = .8 * uPhase - 3.0 * s + 9.0 * at + 2.0 * seed;
        outP = root + vec3(0.0, -len * s, 0.0) + s * vec3(.13 * sin(roll), 0.0, .13 * cos(roll)) + .5 * current;
      }
    } else if (uP.x == 1.0) {
      if (j < 1.5) {
        outP = fishing(2.0 * j - 1.0, s);
      } else {
        // Short side threads hang from the fishing lines like laundry.
        float k = j - 2.0, side = 2.0 * mod(k, 2.0) - 1.0;
        float at = .12 + .86 * (floor(k * .5) + .5) / max(1.0, floor(.5 * (uCount.x - 2.0)));
        vec3 root = fishing(side, at);
        outP = root + s * vec3(.05 * sin(w - 3.0 * s + k), -(.13 + .15 * seed), .05 * cos(w - 3.0 * s + k));
      }
    } else {
      float arms = uCount.y;
      if (j < arms - .5) {
        // Frilled mouth arms below the stomach.
        float th = (j + .5) * TAU / arms;
        float len = (uP.x == 5.0 ? .52 : .46) * uQ.x + .22;
        vec3 q = vec3(cos(th), 0.0, sin(th)) * (.15 + .10 * sin(2.4 * s));
        q.y = (uP.x == 5.0 ? .30 : .20) - len * s;
        float frill = 21.0 * s - 1.1 * uPhase + 2.0 * j;
        q += s * vec3(.10 * sin(w - 2.4 * s + j) + .030 * sin(frill), 0.0,
                      .10 * cos(w - 2.4 * s + j) + .030 * cos(frill));
        outP = place(id, q + .6 * current);
      } else {
        float th = (j - arms + .5) * TAU / max(1.0, uCount.x - arms);
        // At s = 0 this is the margin itself. Further down it follows an earlier stroke.
        vec3 root = bell(id, th, 1.0, 0.0, 0.0), earlier = bell(id, th, 1.0, 0.0, 1.5 * s);
        float ring = length(earlier.xz) * (1.0 - .32 * s);
        float len = 1.30 * uQ.x * (.55 + .55 * seed);
        vec3 q = vec3(cos(th) * ring, root.y - len * s, sin(th) * ring);
        q += s * vec3(.14 * sin(w - 3.0 * s + 3.0 * th), 0.0, .14 * cos(w - 3.0 * s + 2.0 * th));
        outP = place(id, q + current);
      }
    }
    // Bioluminescent tentacles undulate expressively on melody + melodyPitch + melPhase.
    float mp = melPitch();
    float melAmp = .22 * uInstA.w * s * (1.0 + .55 * mp);
    float melPh = 1.35 * uInstPhase.y - (4.2 + 2.0 * mp) * s + 2.3 * j;
    outP += vec3(melAmp * sin(melPh), .10 * uInstA.w * mp * s, melAmp * cos(.85 * melPh));
    float rG = 0.0;
    riftMedusa(outP, j * 1.7 + 4.0 * s, 0.55 + 0.95 * s, 0.45 + 0.92 * s, rG);
    return outP;
  }
  void main() {
    float id = floor((serial + .5) / uCount.x), j = serial - id * uCount.x;
    float s = position.x, arms = uCount.y;
    bool arm = (uP.x == 0.0 || uP.x == 5.0) && j < arms - .5;
    bool trunk = (uP.x == 2.0 && j < .5) || (uP.x == 1.0 && j < 1.5);
    float size = uP.y > 1.5 ? animal(id).w : 1.0;
    float halfWidth = arm ? .050 * pow(1.0 - .92 * s, .8) * (1.0 + .30 * sin(23.0 * s - 1.1 * uPhase + 2.0 * j))
      : trunk ? .013 : .0062 * (1.0 - .65 * s);
    vec4 clip;
    float cover = widen(path(id, j, s), path(id, j, s + .012), halfWidth * size * (1.0 + .35 * uRift.w), position.y, clip);
    gl_Position = clip;
    vRibbon = vec2(s, position.y);
    float seed = hash(serial + 31.0);
    float pair = uP.y > 1.5 && uP.y < 2.5 ? id : .55 * seed;
    vTint = mix(mix(uPri, uSec, pair), uAcc, clamp((arm ? .30 : trunk ? .45 : .22 * (1.0 - s)) + .32 * uRift.w, 0.0, 1.0));
    vTint = mix(vTint, rainbow(.9 * s + .5 * seed + .03 * uPhase + .25 * uRift.w), min(.85, .30 * uQ.z + .35 * uRift.w));
    float crowd = 1.0 / sqrt(1.0 + (uCount.x - arms) / 60.0);
    vThread = vec3(arm ? 1.0 : trunk ? 2.0 : 0.0, seed, cover * (arm ? .34 : trunk ? .75 : .62 * crowd) * (1.0 + .55 * uRift.w));
  }
`;
const threadFragment = seaFragment + `
  in vec2 vRibbon;
  in vec3 vTint;
  flat in vec3 vThread;
  void main() {
    float s = clamp(vRibbon.x, 0.0, 1.0), y = min(1.0, abs(vRibbon.y));
    float amount;
    if (vThread.x > .5 && vThread.x < 1.5) {
      // A thin veil with bright frilled borders.
      float melWave = uInstA.w * pow(.5 + .5 * cos(TAU * (1.5 * s - .28 * uInstPhase.y + vThread.y)), 5.0);
      amount = (.30 + .85 * smoothstep(.45, .90, y)) * (1.0 - smoothstep(.92, 1.0, y)) * (1.0 - .75 * s)
        * (1.0 + .35 * uPulse.x + .85 * melWave + .45 * uInstB.y + 1.10 * uPulse.w);
    } else {
      float beads = pow(.5 + .5 * cos(TAU * (26.0 * s + vThread.y) - .7 * uPhase), 6.0);
      float gleam = pow(.5 + .5 * cos(TAU * (s - .06 * uPhase + vThread.y)), 10.0);
      float melPulse = uInstA.w * pow(.5 + .5 * cos(TAU * (2.0 * s - .32 * uInstPhase.y + vThread.y)), 6.0);
      float cilia = (uInstB.x * pow(.5 + .5 * sin(30.0 * s + 2.2 * uInstPhase.w + 9.0 * vThread.y), 6.0) + .75 * uInstA.z) * beads;
      amount = (1.0 - y * y) * (.55 + (.50 * beads * (.4 + uQ.w) + .70 * gleam)
        * (1.0 + .60 * uPulse.z + 1.50 * uPulse.w) + 1.10 * melPulse + 1.35 * cilia);
      if (vThread.x < .5) amount *= pow(1.0 - s, .75);
    }
    fragColor = vec4(encoded(vTint) * soft(amount * vThread.z * exposure()), 1.0);
  }
`;

// The small bodies of a siphonophore: a float, paired swimming bells, then the crew.
const zooidVertex = seaVertex + `
  in float serial;
  out vec3 vNormal;
  out vec3 vView;
  out vec3 vTint;
  out float vRise;
  void main() {
    float s = serial / uCount.z, seed = hash(serial + 5.0);
    bool lead = serial < .5, swimmer = s < .20;
    vec3 at = stem(s);
    float turn = swimmer ? serial * 3.14159265 + .5 * s : serial * GOLD;
    vec3 axis = lead ? vec3(0.0, 1.0, 0.0) : normalize(vec3(cos(turn), swimmer ? .35 : -.25, sin(turn)));
    float w = .5 + .5 * sin(beat(0.0, 11.0 * s));
    float size = lead ? .125 : swimmer ? .115 : .036 + .040 * seed;
    float squeeze = swimmer && !lead ? clamp(1.0 - .9 * uQ.y * (w + .6 * uSwell + .45 * uInstA.y), .25, 1.3) : 1.0;
    vec3 side = normalize(cross(axis, vec3(.13, .21, .97))), front = cross(side, axis);
    float th = position.x * TAU, psi = position.y * (lead ? 2.9 : 1.75);
    vec3 ring = side * cos(th) + front * sin(th);
    vec3 q = ring * sin(psi) * squeeze + axis * cos(psi) * (swimmer ? 1.25 : 1.6);
    vec3 world = at + size * (q + axis * (lead ? .9 : .55));
    float rG = 0.0;
    riftMedusa(world, serial * 0.7, 0.75, 0.70, rG);
    vec4 mv = viewMatrix * vec4(world, 1.0);
    vNormal = mat3(viewMatrix) * (ring * sin(psi) + axis * cos(psi));
    vView = mv.xyz;
    vTint = mix(lead ? uAcc : swimmer ? mix(uSec, uAcc, .30) : mix(uPri, uAcc, .55 * seed), uAcc, clamp(0.45 * rG, 0.0, 0.65));
    vRise = position.y;
    gl_Position = projectionMatrix * mv;
  }
`;
const zooidFragment = seaFragment + `
  in vec3 vNormal;
  in vec3 vView;
  in vec3 vTint;
  in float vRise;
  void main() {
    float face = abs(dot(vNormal / max(length(vNormal), 1e-5), normalize(-vView)));
    float rim = pow(1.0 - min(face, 1.0), 2.0);
    vec3 tint = mix(vTint, rainbow(1.2 * face + .3 * vRise + .22 * uPulse.z),
      min(.85, .40 * uQ.z + .40 * uPulse.z * rim));
    float amount = .07 + .56 * rim * (1.0 + .80 * uPulse.y + .75 * uInstA.z + .40 * uPulse.z + .70 * uInstB.x) + .20 * smoothstep(.90, 1.0, vRise);
    fragColor = vec4(encoded(tint) * soft(amount * exposure()), 1.0);
  }
`;

const strutVertex = seaVertex + `
  in vec3 aFrom;
  in vec3 aTo;
  in vec3 aStrut; // shell, half width, seed
  out vec2 vRibbon;
  out vec3 vTint;
  flat out float vPower;
  void main() {
    float shell = aStrut.x;
    float show = shell < .5 ? uShells.x : shell < 1.5 ? uShells.y : shell < 2.5 ? uShells.z
      : shell < 3.5 ? uShells.w : 1.0;
    bool nested = uP.y > 1.5;
    // Shells that share spines turn as one; the nested ones pass each other.
    float way = nested ? (shell < .5 ? -1.6 : shell < 1.5 ? 1.0 : -.55) : .7;
    if (shell > 3.5) way = nested ? -.55 : .7;
    float breath = 1.0 + uQ.y * (1.0 + .10 * uAudio.y) * sin(.9 * uPhase - .8 * min(shell, 3.0))
      + .045 * uInstA.y * sin(uInstPhase.x - shell) + .045 * uInstB.y * cos(uInstPhase.z + shell);
    breath += uSwell * (shell > 3.5 ? .02 : .065); // The spines nearly fill the frame.
    vec3 a = mix(aFrom, aTo, position.x) * breath, b = mix(aFrom, aTo, position.x + .2) * breath;
    mat2 yaw = spin(.10 * way * uPhase), nod = spin(.35 + .12 * sin(.17 * uPhase) + .05 * uNeural.y);
    a.xz = yaw * a.xz; b.xz = yaw * b.xz;
    a.yz = nod * a.yz; b.yz = nod * b.yz;
    float rGa = 0.0, rGb = 0.0;
    riftMedusa(a, aStrut.z * 6.0, 0.65, 0.62, rGa);
    riftMedusa(b, aStrut.z * 6.0, 0.65, 0.62, rGb);
    float taper = shell > 3.5 ? 1.0 - .90 * position.x : 1.0;
    vec4 clip;
    float cover = widen(a, b, aStrut.y * taper, position.y, clip);
    float depth = smoothstep(-1.3, 1.3, dot(a, normalize(cameraPosition)));
    vec3 tint = shell > 3.5 ? mix(uPri, uAcc, .35 + .5 * position.x)
      : mix(uPri, uSec, shell < .5 ? .85 : shell < 1.5 ? .60 : .22 + .20 * a.y);
    vTint = mix(mix(tint, uAcc, .35 * depth), rainbow(.5 * a.y + .3 * aStrut.z + .05 * uPhase
      + .20 * uPulse.z + .22 * melPitch() + .25 * rGa), min(.85, .45 * uQ.z + .35 * uPulse.z + .35 * uInstB.x + .35 * rGa));
    float shimmer = .82 + .30 * sin(.8 * uPhase + 5.0 * a.y + 6.0 * aStrut.z) + .25 * uInstA.w * sin(uInstPhase.y + 4.0 * a.y);
    vPower = show * cover * mix(.20, .92, depth) * shimmer * (shell < 1.5 ? .85 : 1.0)
      * (1.0 + .70 * uPulse.y + .65 * uInstA.z + .60 * uPulse.z + .65 * uInstB.x + .75 * rGa);
    vRibbon = position.xy;
    gl_Position = show < .5 ? vec4(2.0, 2.0, 2.0, 1.0) : clip;
  }
`;
const strutFragment = seaFragment + `
  in vec2 vRibbon;
  in vec3 vTint;
  flat in float vPower;
  void main() {
    // A glass rod: bright walls, a clear core and one offset highlight.
    float y = clamp(vRibbon.y, -1.0, 1.0), k = abs(y);
    float rod = (.30 + .70 * k * k) * (1.0 - smoothstep(.80, 1.0, k)) + .75 * exp(-16.0 * (y - .28) * (y - .28));
    fragColor = vec4(encoded(vTint) * soft(.78 * rod * vPower * exposure()), 1.0);
  }
`;

const snowVertex = seaVertex + `
  in float serial;
  out vec4 vFlake;
  void main() {
    float seed = hash(serial + 71.0), fallen = fract(position.y - uPhase * (.006 + .010 * seed));
    vec3 q = vec3(position.x - .5, fallen - .5, position.z - .5) * vec3(8.0, 5.6, 7.0);
    q.x += .16 * sin(.21 * uPhase + 40.0 * seed) + .14 * uInstB.x * cos(uInstPhase.w + 25.0 * seed);
    q.z += .16 * cos(.17 * uPhase + 23.0 * seed) + .14 * uInstB.x * sin(.9 * uInstPhase.w + 19.0 * seed);
    float rHalo = 0.0;
    if (uRift.w > 0.001) {
      float rPow = uRift.w, rAge = uRift.z, rSeed = uRiftMeta.x, rShock = uRiftMeta.z, rTear = uRiftMeta.w;
      vec3 rc = uRiftWorld.xyz;
      float sScale = max(1.1, uRiftWorld.w * 0.90);
      float rDir = mod(floor(rSeed), 2.0) < 0.5 ? 1.0 : -1.0;
      vec3 d = q - rc;
      float dist = length(d);
      vec3 dir = dist > 1e-4 ? d / dist : uRiftRight;
      float blast = rPow * smoothstep(0.0, 0.08, rAge) * exp(-1.05 * max(0.0, rAge - 0.14));
      float sd = (dist - rShock * sScale * 1.15) / (0.45 * sScale);
      float shock = exp(-(sd * sd)) * rPow * exp(-0.40 * rAge);
      float haloMix = clamp(smoothstep(0.18, 0.68, rAge) * (1.0 - smoothstep(1.95, 3.55, rAge))
        * clamp(rPow / 0.95, 0.0, 1.15) * (0.46 + 0.54 * clamp(rTear, 0.0, 1.2)), 0.0, 0.92);
      vec3 scattered = q + dir * ((0.85 * blast + 0.55 * shock) * sScale);
      float hAng = seed * TAU * 7.0 + rDir * (2.4 * rAge + 1.4 * position.x);
      float hR = (0.48 + 0.36 * rTear + 0.45 * seed + 0.10 * sin(4.0 * hAng - 2.6 * rAge)) * sScale * 0.72;
      float hZ = 0.28 * sScale * sin(3.0 * hAng + seed * TAU + rSeed);
      vec3 haloPos = rc + uRiftRight * (hR * cos(hAng)) + uRiftUp * (hR * sin(hAng)) + uRiftFwd * hZ;
      q = mix(scattered, haloPos, haloMix);
      rHalo = clamp(1.30 * shock + 1.10 * haloMix + 0.85 * blast, 0.0, 2.2);
    }
    vec4 mv = viewMatrix * vec4(q, 1.0);
    gl_Position = projectionMatrix * mv;
    float px = min(uSize.x, uSize.y) / 1080.0;
    float planktonSpark = uInstB.x * pow(.5 + .5 * sin(2.6 * uInstPhase.w + 45.0 * seed), 5.0)
      + .85 * uInstA.z * pow(.5 + .5 * cos(1.7 * uInstPhase.w + 31.0 * seed), 4.0);
    gl_PointSize = clamp((1.3 + 4.2 * seed * seed * seed) * (1.0 + .55 * planktonSpark + .65 * rHalo) * px * 9.0 / max(.5, -mv.z), 1.2, 9.5);
    // Fade in and out at both ends of the fall, so nothing pops.
    float fade = max(smoothstep(0.0, .12, fallen) * (1.0 - smoothstep(.88, 1.0, fallen)), 0.65 * min(1.0, rHalo));
    float twinkle = .7 + .3 * sin(.6 * uPhase + 60.0 * seed);
    vFlake = vec4(mix(uPri, uAcc, clamp(seed + .5 * planktonSpark + .45 * rHalo, 0.0, 1.0)), .30 * fade * twinkle * (.35 + .65 * uControl.x)
      * (1.0 + 1.20 * uPulse.z + 1.65 * planktonSpark + 1.45 * rHalo));
  }
`;
const snowFragment = seaFragment + `
  in vec4 vFlake;
  void main() {
    vec2 q = 2.0 * gl_PointCoord - 1.0;
    float rr = dot(q, q);
    float glow = exp(-3.0 * rr) * (1.0 - smoothstep(.7, 1.0, rr));
    fragColor = vec4(encoded(vFlake.rgb) * vFlake.a * glow, 1.0);
  }
`;
const waterVertex = seaCommon + `
  void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const waterFragment = seaFragment + `
  void main() {
    // The last daylight from above, and a faint bloom behind the animal.
    vec2 q = (2.0 * gl_FragCoord.xy - uSize) / min(uSize.x, uSize.y);
    float veil = exp(-.55 * q.x * q.x - 1.1 * max(0.0, 1.25 - q.y));
    float halo = exp(-1.7 * dot(q - vec2(0.0,.18), q - vec2(0.0,.18)));
    float light = .050 * veil + .042 * halo * (1.0 + .20 * uAudio.y + .30 * uPulse.x + .60 * uPulse.w);
    if (uRift.w > 0.001) {
      vec2 rq = (uRift.xy * 2.0 - 1.0) * uSize / min(uSize.x, uSize.y);
      float rd = length(q - rq);
      float dr = rd - 0.72 * uRiftMeta.z;
      float rRing = exp(-12.0 * dr * dr) * uRift.w * exp(-0.45 * uRift.z);
      float rCore = exp(-3.5 * rd * rd) * uRift.w * uRiftMeta.w;
      light += 0.14 * rRing + 0.09 * rCore;
    }
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))) - .5;
    vec3 c = encoded(mix(uSec, uPri, .5)) * light * (.6 + .5 * uControl.z);
    fragColor = vec4(max(vec3(0.0), c + grain / 255.0 * smoothstep(0.0, .012, light)), 1.0);
  }
`;

// Hexagonal pores: join the centers of neighboring faces of a geodesic sphere.
function porousShell(T, detail) {
  const source = new T.IcosahedronGeometry(1, detail), p = source.getAttribute('position').array;
  const corners = [], ids = [], centers = [], struts = [], neighbor = new Map();
  for (let i = 0; i < p.length; i += 3) {
    let id = -1;
    for (let j = 0; j < corners.length && id < 0; j += 3) {
      const dx = corners[j] - p[i], dy = corners[j + 1] - p[i + 1], dz = corners[j + 2] - p[i + 2];
      if (dx * dx + dy * dy + dz * dz < 1e-6) id = j / 3;
    }
    if (id < 0) {
      id = corners.length / 3;
      corners.push(p[i], p[i + 1], p[i + 2]);
    }
    ids.push(id);
  }
  source.dispose();
  for (let f = 0; f < ids.length / 3; ++f) {
    const c = [0, 0, 0];
    for (let k = 0; k < 9; ++k) c[k % 3] += p[9 * f + k];
    const size = Math.hypot(c[0], c[1], c[2]);
    centers.push([c[0] / size, c[1] / size, c[2] / size]);
    for (let k = 0; k < 3; ++k) {
      const a = ids[3 * f + k], b = ids[3 * f + (k + 1) % 3];
      const key = min(a, b) * 65536 + max(a, b), other = neighbor.get(key);
      if (other === undefined) neighbor.set(key, f);
      else struts.push([centers[other], centers[f]]);
    }
  }
  return { struts, centers };
}

function glassMedusa(T, options) {
  const particleScale = clamp(options?.particleScale ?? 1, .25, 1.5);
  const { scene, camera, uniforms, p, now, step, orbit, facing } = stage(T, medusae, 30, 9);
  uniforms.uCount = { value: new T.Vector4(1, 0, ZOOIDS, 0) };
  uniforms.uShells = { value: new T.Vector4() };
  const resources = [];

  function draw(geometry, vertexShader, fragmentShader, Type = T.Mesh) {
    const material = new T.ShaderMaterial({
      glslVersion: T.GLSL3, uniforms, vertexShader, fragmentShader,
      blending: T.AdditiveBlending, premultipliedAlpha: true, transparent: true,
      depthWrite: false, depthTest: false, side: T.DoubleSide, forceSinglePass: true, toneMapped: false,
    });
    const object = new Type(geometry, material);
    object.frustumCulled = false; // vertices are positioned by the GPU
    resources.push(geometry, material);
    scene.add(object);
    return object;
  }
  // A unit grid, x along 0 to 1 and y from low to high, repeated per instance.
  function grid(m, n, low, high, count) {
    const position = [], index = [], geometry = new T.InstancedBufferGeometry();
    for (let j = 0; j <= n; ++j) for (let i = 0; i <= m; ++i) position.push(i / m, low + (high - low) * j / n, 0);
    for (let j = 0; j < n; ++j) for (let i = 0; i < m; ++i) {
      const a = j * (m + 1) + i, b = a + m + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
    geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    geometry.setIndex(index);
    if (count) {
      const serial = new Float32Array(count);
      for (let i = 0; i < count; ++i) serial[i] = i;
      geometry.setAttribute('serial', new T.InstancedBufferAttribute(serial, 1));
      geometry.instanceCount = count;
    }
    return geometry;
  }

  const water = draw(new T.PlaneGeometry(2, 2), waterVertex, waterFragment);
  water.renderOrder = -10;
  const bells = draw(grid(128, 40, 0, 1, 18), bellVertex, bellFragment);

  // Threads per animal: mouth arms first, then the margin.
  const threadsPer = medusae.map((v, i) => {
    const [kind, , , count] = v.params;
    if (kind === 3 || kind === 4) return 0;
    if (kind === 1) return count + 2 * round(20 * particleScale);
    return seaViews[i][4] + max(12, round(count * particleScale)) + (kind === 2 ? 1 : 0);
  });
  let mostThreads = 1;
  for (let i = 0; i < medusae.length; ++i) {
    mostThreads = max(mostThreads, threadsPer[i] * medusae[i].params[1]);
  }
  const ribbons = draw(grid(44, 1, -1, 1, mostThreads), threadVertex, threadFragment);
  const zooids = draw(grid(16, 7, 0, 1, ZOOIDS), zooidVertex, zooidFragment);

  const from = [], to = [], strut = [];
  function rod(a, ra, b, rb, shell, width) {
    from.push(a[0] * ra, a[1] * ra, a[2] * ra);
    to.push(b[0] * rb, b[1] * rb, b[2] * rb);
    strut.push(shell, width, (strut.length * .1271) % 1);
  }
  [[1,.40,.0085], [2,.74,.0085], [5,1.06,.0080], [3,1.12,.0125]].forEach(([detail, r, width], shell) => {
    for (const [a, b] of porousShell(T, detail).struts) rod(a, r, b, r, shell, width);
  });
  // Twenty long spines and sixty short ones, straight through every shell.
  porousShell(T, 1).centers.forEach((c, i) => rod(c, .40, c, i % 4 === 0 ? 1.72 : 1.30, 4, i % 4 === 0 ? .017 : .009));
  const rods = grid(1, 1, -1, 1, 0);
  rods.setAttribute('aFrom', new T.InstancedBufferAttribute(new Float32Array(from), 3));
  rods.setAttribute('aTo', new T.InstancedBufferAttribute(new Float32Array(to), 3));
  rods.setAttribute('aStrut', new T.InstancedBufferAttribute(new Float32Array(strut), 3));
  rods.instanceCount = strut.length / 3;
  const skeleton = draw(rods, strutVertex, strutFragment);

  const flakes = round(1500 * particleScale), drift = new Float32Array(3 * flakes);
  const flakeId = new Float32Array(flakes);
  let seed = 0x5eab1e;
  for (let i = 0; i < drift.length; ++i) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    drift[i] = (seed + .5) / 4294967296;
  }
  for (let i = 0; i < flakes; ++i) flakeId[i] = i;
  const snow = new T.BufferGeometry();
  snow.setAttribute('position', new T.BufferAttribute(drift, 3));
  snow.setAttribute('serial', new T.BufferAttribute(flakeId, 1));
  draw(snow, snowVertex, snowFragment, T.Points);

  function update(s, width, height, dt) {
    step(s, width, height, dt);
    const idx = now.idx, view = seaViews[idx], kind = p[0], animals = p[1];
    bells.visible = kind !== 2 && kind !== 3;
    bells.geometry.instanceCount = kind === 4 ? 1 : 2 * animals;
    ribbons.visible = threadsPer[idx] > 0;
    ribbons.geometry.instanceCount = max(1, threadsPer[idx] * animals);
    zooids.visible = kind === 2;
    skeleton.visible = kind === 3;
    uniforms.uCount.value.set(max(1, threadsPer[idx]), view[4], ZOOIDS, 0);
    if (animals > 1) uniforms.uShells.value.set(1, 1, 0, 1);
    else uniforms.uShells.value.set(1, 0, 1, 0);
    // The girdle is a long front view; every other animal may be circled.
    const yaw = kind === 4 ? facing(s, .38) : s.cam[0];
    orbit(s, yaw, view[2] + .62 * s.cam[1], view[0], view[1], view[3]);
  }
  function dispose() {
    for (const item of resources) item.dispose();
    resources.length = 0;
    scene.clear();
  }
  return { scene, camera, update, dispose };
}
