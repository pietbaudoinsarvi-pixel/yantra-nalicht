import {
  vertexShader, buildFamilyShader, buildPairShader, buildBloomShader, compositeShader,
} from './ekatva-shaders.js';
import { EKATVA_WORLDS, getWorld } from './worlds/registry.js';
import { createNeuralMorphEngine, WARP_MODES } from './worlds/neural-morph.js';
import { createThreeHost, THREE_BLIT_FRAGMENT } from './worlds/three-host.js';

import { detectGpuTier } from './worlds/gpu-tier.js';
import { DNA } from './worlds/chorus-dna.js';
import { createNeuralChorusEngine } from './worlds/neural-chorus.js';
import { createPolyphonicEnsemble } from './worlds/polyphonic-ensemble.js';

export const EKATVA_FAMILIES = EKATVA_WORLDS;
export { WARP_MODES };

const PASSTHRU_VERTEX = `#version 300 es
precision highp float;
out vec2 uv;
void main() {
  vec2 v = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  uv = 0.5 * v + 0.5;
  gl_Position = vec4(v, 0.0, 1.0);
}
`;

const zero = new Float32Array(4);
const defaultVar0 = new Float32Array([0, 0, 0, 0]);
const defaultVar1 = new Float32Array([0, 0, 0, 0]);
const PAIR_CACHE_LIMIT = 8;
const defaults = {
  cam: new Float32Array([0, 0.14, 2.65, 0]),
  cam4DExtra: new Float32Array([0, 0, 1, 0.5]),
  panini: new Float32Array([9, 0.45, 0, 0.15]),
  colVoid: new Float32Array([0.006, 0.009, 0.018]),
  colPrimary: new Float32Array([0.07, 0.27, 0.96]),
  colSecondary: new Float32Array([0.94, 0.08, 0.27]),
  colAccent: new Float32Array([1.0, 0.52, 0.12]),
};

function sdfKey(a, b) {
  if (b < 0 || a === b) return 'sdf:' + a;
  return a < b ? `sdf:${a}:${b}` : `sdf:${b}:${a}`;
}

function glslKey(id) {
  return 'glsl:' + id;
}

export function createEkatvaEngine(canvas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false, depth: false, stencil: false, alpha: false,
    powerPreference: 'high-performance', preserveDrawingBuffer: false,
  });
  if (!gl) throw new Error('Ekatva requires WebGL 2');
  const tier = detectGpuTier(gl);
  const gpu = tier.gpu;
  let maxDim = tier.maxRenderDim, viewport;
  let chorusEngine = null, chorusFrame = 0;
  const chorusTargets = [];
  const relightSpares = [];
  const chorusSlots = [];
  const chorusReady = [];
  const chorusLive = [];
  const chorusThree = [];
  const chorusRest = [];
  const chorusShown = [];

  let parallel = null, vao = null, sdfVertex = null, passVertex = null;
  let lost = false, initialized = false, destroyed = false;
  const programs = new Map();
  const pairPrograms = new Map();
  let pendingWorld = -1, pendingTimer = null;
  const post = [];
  let threeBlit = null;
  let neuralMorph = null;
  let creativeTransitions = null;
  let polyphonicEnsemble = null;
  let threeHost = null;

  // FBO targets: [sceneA, sceneB, compositeHDR, bloomH, bloomV]
  let targets = [];
  let cells = null;
  const warmingThree = new Set();
  const threeRetryAt = new Map();
  let threeUploads = [];
  let lastActiveKey = null;
  let lastLight = null;
  let lastTime = 0;
  const lastAudio = new Float32Array(4);
  const lastPulse = new Float32Array(4);
  const lastPointer = new Float32Array([0.5, 0.5, 0, 0]);
  const lastPointerVel = new Float32Array([0, 0, 4, 0]);
  const lastRift = new Float32Array([0.5, 0.5, 9, 0]);
  const lastRiftMeta = new Float32Array([1, 0, 0, 0]);
  // Bumping frameGen invalidates a held picture. presentedGen is the picture still on the GPU.
  let frameGen = 0, presentedGen = -1;
  let previous = 0, frameMs = 0, renderW = 0, renderH = 0;
  let dynamicScale = 1.0;
  // One journey keeps one path. Without this, a pair shader that finishes linking halfway
  // would jump from the neural fallback to the native 4D morph in full view.
  let nativeKey = '', nativeUsed = false;

  // Pre-allocated state wrapper for Three.js worlds (zero per-frame GC)
  const threeState = {
    time: 0, density: 0.5, flow: 0.25, resonance: 0.5, light: 0.5, paletteMix: 0,
    viewportHeight: null,
    cam: defaults.cam, yawUser: 0, cam4DExtra: defaults.cam4DExtra,
    k0: zero, k1: zero, audio: zero, pulse: zero, instA: zero, instB: zero, instPhase: zero,
    pointer: lastPointer, pointerVel: lastPointerVel, rift: lastRift, riftMeta: lastRiftMeta, neural: zero, neuralExtra: zero, panini: defaults.panini,
    varIndex: 0, var0: defaultVar0, var1: defaultVar1,
    colVoid: defaults.colVoid, colPrimary: defaults.colPrimary,
    colSecondary: defaults.colSecondary, colAccent: defaults.colAccent,
    varVoid: defaults.colVoid, varPrimary: defaults.colPrimary,
    varSecondary: defaults.colSecondary, varAccent: defaults.colAccent,
  };

  // Pre-allocated morph state wrapper
  const morphState = {
    time: 0, density: 0.5, flow: 0.25, resonance: 0.5, light: 0.5,
    neural: zero, neuralExtra: zero, audio: zero, pulse: zero,
    colPrimary: defaults.colPrimary, colSecondary: defaults.colSecondary, colAccent: defaults.colAccent,
    snapshot: false, transitionKey: '',
  };

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  function submit(key, vertShader, fragSource) {
    const program = gl.createProgram();
    const fragment = compile(gl.FRAGMENT_SHADER, fragSource);
    gl.attachShader(program, vertShader);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    return { key, vertShader, program, fragment, uniforms: null, failed: false };
  }

  function finish(entry, wait = false) {
    if (!entry || entry.failed || destroyed || lost || gl.isContextLost()) return false;
    if (entry.uniforms) return true;
    const { program, fragment, vertShader, key } = entry;
    if (parallel && !wait && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
      return false;
    }
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(fragment),
        gl.getShaderInfoLog(vertShader)].filter(Boolean).join('\n');
      entry.failed = true;
      gl.deleteProgram(program);
      gl.deleteShader(fragment);
      entry.program = entry.fragment = null;
      console.error('Ekatva shader ' + key + ' failed to link\n' + log);
      return false;
    }
    gl.detachShader(program, vertShader);
    gl.detachShader(program, fragment);
    gl.deleteShader(fragment);
    entry.fragment = null;
    const u = Object.create(null);
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; ++i) {
      const info = gl.getActiveUniform(program, i);
      if (!info) return false;
      u[info.name] = gl.getUniformLocation(program, info.name);
    }
    entry.uniforms = u;
    return true;
  }

  function ensureThreeHost() {
    if (!threeHost && !destroyed) {
      threeHost = createThreeHost(gl, (id) => getWorld(id), tier);
      if (renderW > 0 && renderH > 0) threeHost.resize(renderW, renderH);
    }
    return threeHost;
  }

  function isCrystal(world, variation) {
    const params = world.variations?.[variation]?.params;
    return !!world.crystalSource && params?.[0] === 0 && params[4] === 0;
  }

  function prewarmSingle(worldIdx, crystal = false, side = 0) {
    const w = EKATVA_WORLDS[worldIdx];
    if (!w || !initialized || lost || destroyed || gl.isContextLost()) return;
    if (w.renderer === 'sdf4d') {
      const key = sdfKey(worldIdx, -1);
      if (!programs.has(key)) {
        const entry = submit(key, sdfVertex, buildFamilyShader(worldIdx));
        programs.set(key, entry);
        if (!parallel) finish(entry); else gl.flush();
      }
    } else if (w.renderer === 'glsl') {
      const base = glslKey(worldIdx);
      if (crystal && programs.get(base + ':crystal')?.failed) crystal = false;
      const key = base + (crystal ? ':crystal' : '');
      if (!programs.has(key)) {
        if (w.cellSource && tier.float32) {
          const cellKey = key + ':cells';
          programs.set(cellKey, submit(cellKey, passVertex, w.cellSource));
        }
        const entry = submit(key, passVertex, crystal ? w.crystalSource : (tier.float32 && w.displaySource) || w.fragmentSource);
        programs.set(key, entry);
        if (!parallel) finish(entry); else gl.flush();
      }
    } else if (w.renderer === 'three') {
      const host = ensureThreeHost();
      const key = worldIdx * 8 + side;
      const upload = threeUploads[side] ?? ensureThreeUpload(side);
      if (!upload) return;
      if (warmingThree.has(key) || host.hasScene(w.id, upload) || (threeRetryAt.get(key) ?? 0) > performance.now()) return;
      warmingThree.add(key);
      // The visible render loop polls readiness. The host need only submit the link.
      host.prewarm(w.id, upload, false).then((submitted) => {
        if (submitted) threeRetryAt.delete(key);
      }).catch((err) => {
        if (!threeRetryAt.has(key)) console.error('[ekatva] Three prewarm failed:', w.id, err);
        threeRetryAt.set(key, performance.now() + 2000);
      })
        .finally(() => warmingThree.delete(key));
    }
  }

  function singleSettled(worldIdx) {
    const entry = programs.get(sdfKey(worldIdx, -1));
    return !!entry && (finish(entry) || entry.failed);
  }

  function prewarmPair(a, b) {
    const key = sdfKey(a, b);
    const cached = pairPrograms.get(key);
    if (cached) {
      pairPrograms.delete(key);
      pairPrograms.set(key, cached);
      return;
    }

    // Let the driver complete one native pair before queuing the next.
    // Only completed links can be evicted, and the presented pair stays warm.
    for (const entry of pairPrograms.values()) {
      if (!entry.uniforms && !entry.failed && !finish(entry)) return;
    }
    if (pairPrograms.size >= PAIR_CACHE_LIMIT) {
      for (const [oldKey, old] of pairPrograms) {
        if (oldKey === lastActiveKey) continue;
        if (old.program) gl.deleteProgram(old.program);
        pairPrograms.delete(oldKey);
        break;
      }
    }
    const entry = submit(key, sdfVertex, buildPairShader(Math.min(a, b), Math.max(a, b)));
    pairPrograms.set(key, entry);
    if (!parallel) finish(entry); else gl.flush();
  }

  function cancelPendingWorld() {
    clearTimeout(pendingTimer);
    pendingTimer = null;
    pendingWorld = -1;
  }

  // Cancel before submission. ANGLE D3D11 can keep polling a deleted link
  // (INVALID_VALUE). Submitted programs stay alive until their links complete.
  function warmDestination(id, world, variation) {
    if ((world.id === 'opart-strata' || world.id === 'spectral-salvo' ||
         world.id === 'ferrofluid-crown' || world.id === 'caustic-cathedral') &&
        !programs.has(glslKey(id))) {
      if (pendingWorld === id) return;
      pendingWorld = id;
      pendingTimer = setTimeout(() => {
        cancelPendingWorld();
        if (initialized && !lost && !destroyed && !gl.isContextLost()) prewarmSingle(id);
      }, 160);
    } else prewarmSingle(id, isCrystal(world, variation), 1);
  }

  // Keep the native pair out of the compiler queue until both endpoints are available.
  // Callers repeat this call while they wait, which is what moves it to the next stage.
  function prewarm(familyA, familyB = -1, warpMode = -1, variationA = -1, variationB = -1) {
    if (!initialized || lost || destroyed || gl.isContextLost()) return;
    const a = EKATVA_WORLDS[familyA];
    const b = EKATVA_WORLDS[familyB];
    if (pendingTimer !== null && pendingWorld !== familyB) cancelPendingWorld();
    if (a) prewarmSingle(familyA, isCrystal(a, variationA));
    if (warpMode >= 6) creativeTransitions?.isReady(warpMode - 6);
    else if (warpMode >= 0) neuralMorph?.isReady(warpMode);
    if (b) {
      warmDestination(familyB, b, variationB);
      if (familyA !== familyB && familyA < 7 && familyB < 7 && warpMode < 0 &&
          singleSettled(familyA) && singleSettled(familyB)) {
        prewarmPair(familyA, familyB);
      }
    }
  }

  function isWorldReady(worldIdx, variation = -1, side = 0) {
    const w = EKATVA_WORLDS[worldIdx];
    if (!w || !initialized || lost || destroyed || gl.isContextLost()) return false;
    if (w.renderer === 'sdf4d') {
      const entry = programs.get(sdfKey(worldIdx, -1));
      return finish(entry);
    }
    if (w.renderer === 'glsl') {
      const key = glslKey(worldIdx);
      const crystal = programs.get(key + ':crystal');
      if (isCrystal(w, variation) && !crystal?.failed) {
        return finish(crystal) && (!w.cellSource || !tier.float32 || finish(programs.get(crystal.key + ':cells')));
      }
      const entry = programs.get(key) ?? (variation < 0 ? crystal : null);
      return finish(entry) && (!w.cellSource || !tier.float32 || finish(programs.get(entry.key + ':cells')));
    }
    if (w.renderer === 'three') {
      return !!threeHost?.isReady(w.id, threeUploads[side]);
    }
    return false;
  }

  function isReady(familyA, familyB = -1, warpMode = 0, variationA = -1, variationB = -1) {
    if (!initialized || lost || destroyed || gl.isContextLost()) return false;
    // Two variations of one world still need their warp linked before departure.
    if (familyB < 0) return isWorldReady(familyA, variationA);
    if (warpMode === null) return isWorldReady(familyA, variationA) && isWorldReady(familyB, variationB, 1);
    if (familyA !== familyB && familyA < 7 && familyB < 7 && warpMode < 0) {
      const entry = pairPrograms.get(sdfKey(familyA, familyB));
      return finish(entry);
    }
    const readyA = isWorldReady(familyA, variationA);
    const readyB = isWorldReady(familyB, variationB, 1);
    const morphOk = warpMode >= 6 && creativeTransitions
      ? creativeTransitions.isReady(warpMode - 6)
      : (neuralMorph ? neuralMorph.isReady(Math.max(0, warpMode)) : true);
    return readyA && readyB && morphOk;
  }

  function createHdrTarget(width, height, exact = false, mips = false) {
    const texture = gl.createTexture();
    const fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const format = exact && tier.float32 ? gl.RGBA32F : tier.hdr ? gl.RGBA16F : gl.RGBA8;
    gl.texStorage2D(gl.TEXTURE_2D, mips ? 1 + Math.floor(Math.log2(Math.max(width,height))) : 1, format, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : exact ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, exact ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(fbo);
      throw new Error('Incomplete Ekatva HDR target ' + width + 'x' + height);
    }
    return { width, height, texture, fbo, mips };
  }

  function createUploadTexture(width, height) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  function releaseTargets() {
    frameGen++;
    releaseChorusTargets();
    if (cells) {
      gl.deleteTexture(cells.texture);
      gl.deleteFramebuffer(cells.fbo);
      cells = null;
    }
    for (const target of targets) {
      if (!target) continue;
      gl.deleteTexture(target.texture);
      gl.deleteFramebuffer(target.fbo);
    }
    for (const tex of threeUploads) if (tex) gl.deleteTexture(tex);
    targets = [];
    threeUploads = [];
    renderW = renderH = 0;
    lastLight = null;
  }

  function allocate() {
    const baseScale = Math.min(1, maxDim / Math.max(1, canvas.width, canvas.height)) * dynamicScale;
    const w = Math.max(1, Math.round(canvas.width * baseScale));
    const h = Math.max(1, Math.round(canvas.height * baseScale));
    if (w === renderW && h === renderH) return;
    releaseTargets();
    gl.activeTexture(gl.TEXTURE0);
    try {
      // [0]=sceneA, [1]=sceneB, [2]=compositeHDR, [3]=bloomH, [4]=bloomV
      targets.push(null, null);
      targets.push(createHdrTarget(w, h));
      targets.push(createHdrTarget(Math.ceil(w / 2), Math.ceil(h / 2)));
      targets.push(createHdrTarget(Math.ceil(w / 2), Math.ceil(h / 2)));
      renderW = w;
      renderH = h;
      if (neuralMorph) neuralMorph.resize(w, h);
      if (creativeTransitions) creativeTransitions.resize(w, h);
      chorusEngine?.resize(w,h);
      if (threeHost) threeHost.resize(w, h);
    } catch (error) {
      releaseTargets();
      throw error;
    } finally {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
  }

  function ensureThreeUpload(side) {
    allocate();
    gl.activeTexture(gl.TEXTURE0);
    threeUploads[side] ??= createUploadTexture(renderW, renderH);
    return threeUploads[side];
  }

  function resize(width, height, dpr = 1) {
    if (destroyed) return;
    viewport = [width,height,dpr];
    const scale = Math.min(dpr, maxDim / Math.max(1, width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    if (initialized && !lost && !gl.isContextLost()) allocate();
  }

  function setRenderScale(scale) {
    const clamped = Math.max(0.5, Math.min(1.0, Number(scale) || 1.0));
    if (Math.abs(clamped - dynamicScale) < 0.02) return;
    dynamicScale = clamped;
    if (initialized && !lost && !gl.isContextLost()) allocate();
  }

  function begin(entry, output) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, output?.fbo ?? null);
    gl.viewport(0, 0, output?.width ?? canvas.width, output?.height ?? canvas.height);
    gl.useProgram(entry.program);
    return entry.uniforms;
  }

  function bindCommonSdfUniforms(u, state, morphVal, dst = targets[2]) {
    if (u.uSize) gl.uniform2f(u.uSize, dst.width, dst.height);
    if (u.uTime) gl.uniform1f(u.uTime, state.time ?? 0);
    if (u.uMorph) gl.uniform1f(u.uMorph, morphVal);
    if (u.uDensity) gl.uniform1f(u.uDensity, state.density ?? 0.5);
    if (u.uFlow) gl.uniform1f(u.uFlow, state.flow ?? 0.25);
    if (u.uResonance) gl.uniform1f(u.uResonance, state.resonance ?? 0.5);
    if (u.uLight) gl.uniform1f(u.uLight, state.light ?? 0.5);
    if (u.uCam) gl.uniform4fv(u.uCam, state.cam ?? defaults.cam);
    if (u.uCam4DExtra) gl.uniform4fv(u.uCam4DExtra, state.cam4DExtra ?? defaults.cam4DExtra);
    if (u.uK0) gl.uniform4fv(u.uK0, state.k0 ?? zero);
    if (u.uK1) gl.uniform4fv(u.uK1, state.k1 ?? zero);
    if (u.uAudio) gl.uniform4fv(u.uAudio, state.audio ?? zero);
    if (u.uPulse) gl.uniform4fv(u.uPulse, state.pulse ?? zero);
    if (u.uInstA) gl.uniform4fv(u.uInstA, state.instA ?? zero);
    if (u.uInstB) gl.uniform4fv(u.uInstB, state.instB ?? zero);
    if (u.uInstPhase) gl.uniform4fv(u.uInstPhase, state.instPhase ?? zero);
    if (u.uPointer) gl.uniform4fv(u.uPointer, state.pointer ?? lastPointer);
    if (u.uPointerVel) gl.uniform4fv(u.uPointerVel, state.pointerVel ?? lastPointerVel);
    if (u.uRift) gl.uniform4fv(u.uRift, state.rift ?? lastRift);
    if (u.uRiftMeta) gl.uniform4fv(u.uRiftMeta, state.riftMeta ?? lastRiftMeta);
    if (u.uNeural) gl.uniform4fv(u.uNeural, state.neural ?? zero);
    if (u.uPanini) gl.uniform4fv(u.uPanini, state.panini ?? defaults.panini);
    if (u.uColVoid) gl.uniform3fv(u.uColVoid, state.colVoid ?? defaults.colVoid);
    if (u.uColPrimary) gl.uniform3fv(u.uColPrimary, state.colPrimary ?? defaults.colPrimary);
    if (u.uColSecondary) gl.uniform3fv(u.uColSecondary, state.colSecondary ?? defaults.colSecondary);
    if (u.uColAccent) gl.uniform3fv(u.uColAccent, state.colAccent ?? defaults.colAccent);
  }

  function renderWorldToTarget(worldIdx, side, state, dstTarget, dt, snapshot) {
    const w = EKATVA_WORLDS[worldIdx];
    if (!w) return false;
    // Physical texture slots are independent of the A/B layout in a journey.
    const useA = side === 0 || state.delta != null;
    const v0 = useA ? (state.var0A ?? defaultVar0) : (state.var0B ?? defaultVar0);
    const v1 = useA ? (state.var1A ?? defaultVar1) : (state.var1B ?? defaultVar1);
    const crystal = w.crystalSource && v0[0] === 0 && v1[0] === 0;
    prewarmSingle(worldIdx, crystal, side);

    if (w.renderer === 'sdf4d') {
      const entry = programs.get(sdfKey(worldIdx, -1));
      if (!finish(entry, snapshot)) return false;
      gl.bindVertexArray(vao);
      const u = begin(entry, dstTarget);
      bindCommonSdfUniforms(u, state, 0, dstTarget);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    }

    const vCols = useA ? state.varColorsA : state.varColorsB;
    const vVoid = vCols?.void ?? defaults.colVoid;
    const vPri = vCols?.primary ?? defaults.colPrimary;
    const vSec = vCols?.secondary ?? defaults.colSecondary;
    const vAcc = vCols?.accent ?? defaults.colAccent;

    function bindWorld(u) {
      bindCommonSdfUniforms(u, state, 0, dstTarget);
      if (u.uPaletteMix) gl.uniform1f(u.uPaletteMix, state.paletteMix ?? 0);
      if (u.uNeuralExtra) gl.uniform4fv(u.uNeuralExtra, state.neuralExtra ?? zero);
      if (u.uVar0) gl.uniform4fv(u.uVar0, v0);
      if (u.uVar1) gl.uniform4fv(u.uVar1, v1);
      if (u.uVarVoid) gl.uniform3fv(u.uVarVoid, vVoid);
      if (u.uVarPrimary) gl.uniform3fv(u.uVarPrimary, vPri);
      if (u.uVarSecondary) gl.uniform3fv(u.uVarSecondary, vSec);
      if (u.uVarAccent) gl.uniform3fv(u.uVarAccent, vAcc);
    }

    if (w.renderer === 'glsl') {
      const key = glslKey(worldIdx);
      const fast = crystal && programs.get(key + ':crystal');
      if (fast?.failed) prewarmSingle(worldIdx);
      const entry = fast && finish(fast, snapshot) ? fast : programs.get(key);
      if (!finish(entry, snapshot)) return false;
      gl.bindVertexArray(vao);
      if (w.cellSource && tier.float32) {
        const grid = programs.get(entry.key + ':cells');
        if (!finish(grid, snapshot)) return false;
        // Project geometry once per 6x9 character, then draw the font at full resolution.
        gl.activeTexture(gl.TEXTURE0);
        cells ??= createHdrTarget(Math.floor(renderW / 6) + 2, Math.floor(renderH / 9) + 2, true);
        bindWorld(begin(grid, cells));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindTexture(gl.TEXTURE_2D, cells.texture);
      }
      const u = begin(entry, dstTarget);
      if (w.initUniforms && !entry.constantsReady) {
        w.initUniforms(gl, u);
        entry.constantsReady = true;
      }
      bindWorld(u);
      if (u.uCells) gl.uniform1i(u.uCells, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    }

    if (w.renderer === 'three') {
      const host = ensureThreeHost();
      // Drawing before the programs are linked would block the main thread on the driver.
      const uploadTex = threeUploads[side];
      if (!snapshot && !host.isReady(w.id, uploadTex)) return false;
      threeState.time = state.time ?? 0;
      threeState.viewportHeight = viewport?.[1] ?? null;
      threeState.density = state.density ?? 0.5;
      threeState.flow = state.flow ?? 0.25;
      threeState.resonance = state.resonance ?? 0.5;
      threeState.light = state.light ?? 0.5;
      threeState.paletteMix = state.paletteMix ?? 0;
      threeState.cam = state.cam ?? defaults.cam;
      threeState.yawUser = state.yawUser ?? 0;
      threeState.zoomUser = state.zoomUser;
      threeState.cam4DExtra = state.cam4DExtra ?? defaults.cam4DExtra;
      threeState.k0 = state.k0 ?? zero;
      threeState.k1 = state.k1 ?? zero;
      threeState.audio = state.audio ?? zero;
      threeState.pulse = state.pulse ?? zero;
      threeState.instA = state.instA ?? zero;
      threeState.instB = state.instB ?? zero;
      threeState.instPhase = state.instPhase ?? zero;
      threeState.pointer = state.pointer ?? lastPointer;
      threeState.pointerVel = state.pointerVel ?? lastPointerVel;
      threeState.rift = state.rift ?? lastRift;
      threeState.riftMeta = state.riftMeta ?? lastRiftMeta;
      threeState.neural = state.neural ?? zero;
      threeState.neuralExtra = state.neuralExtra ?? zero;
      threeState.panini = state.panini ?? defaults.panini;
      threeState.varIndex = useA ? (state.variationA ?? 0) : (state.variationB ?? 0);
      threeState.var0 = v0;
      threeState.var1 = v1;
      threeState.colVoid = state.colVoid ?? defaults.colVoid;
      threeState.colPrimary = state.colPrimary ?? defaults.colPrimary;
      threeState.colSecondary = state.colSecondary ?? defaults.colSecondary;
      threeState.colAccent = state.colAccent ?? defaults.colAccent;
      threeState.varVoid = vVoid;
      threeState.varPrimary = vPri;
      threeState.varSecondary = vSec;
      threeState.varAccent = vAcc;

      const ok = host.renderToGlTexture(w.id, threeState, uploadTex, renderW, renderH, dt, snapshot);
      if (!ok) return false;
      gl.bindVertexArray(vao);
      const u = begin(threeBlit, dstTarget);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, uploadTex);
      gl.uniform1i(u.uThree, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    }

    return false;
  }

  function deleteChorusTarget(t) {
    gl.deleteTexture(t.texture);
    gl.deleteFramebuffer(t.fbo);
  }

  function clearRelightSpares() {
    for (const t of relightSpares) deleteChorusTarget(t);
    relightSpares.length = 0;
  }

  function releaseChorusTargets(keep = []) {
    if (!keep.length) clearRelightSpares();
    for (let side=0;side<chorusTargets.length;side++) {
      const t=chorusTargets[side];
      if (!t || keep.some(s=>s.side===side)) continue;
      deleteChorusTarget(t);
      chorusTargets[side]=null;
    }
    while (chorusTargets.length && !chorusTargets.at(-1)) chorusTargets.pop();
  }

  // Keep fine print at native resolution. On high, budget the raymarch
  // separately from the full-size synthesis, bloom and display passes.
  function chorusScale(slot, base, voices) {
    if (tier.tier === 'ultra' || DNA[slot.id][2] >= .7) return 1;
    if (tier.tier === 'lite') return slot === base || slot.rank === 0 ? 1 : .7;
    if (voices < 3) return 1;
    if (slot !== base) return .72;
    return EKATVA_WORLDS[slot.id].renderer === 'sdf4d' ? .82 : 1;
  }

  function chorusTarget(slot, spectral, scale) {
    const w = Math.max(1, Math.round(renderW * scale)), h = Math.max(1, Math.round(renderH * scale));
    let t = chorusTargets[slot.side];
    if (t && (t.width !== w || t.height !== h || spectral !== t.mips)) {
      deleteChorusTarget(t);
      t = null;
    }
    if (!t) {
      gl.activeTexture(gl.TEXTURE0);
      const spare = spectral ? -1 : relightSpares.findIndex(t => t.width === w && t.height === h);
      t = spare >= 0 ? relightSpares.splice(spare, 1)[0] : createHdrTarget(w,h,false,spectral);
      chorusTargets[slot.side] = t;
    }
    t.scale = scale;
    return t;
  }

  function prepareRelightTargets(live, base) {
    // Collect mismatched targets before drawing either voice. The old base
    // can supply the new companion, and a spare covers different base sizes.
    for (const s of live) {
      const t = chorusTargets[s.side];
      if (!t || t.mips || t.scale === chorusScale(s, base, live.length)) continue;
      chorusTargets[s.side] = null;
      t.owner = null;
      relightSpares.push(t);
    }
  }

  function renderChorus(state, dt, snapshot) {
    const c = state.chorus;
    const reuseRelightTargets = c.mode === 1 && tier.tier !== 'ultra';
    if (!reuseRelightTargets) clearRelightSpares();
    chorusSlots.length = 0;
    const cap = Math.min(c.slots.length, tier.maxChorusSlots);
    for (let i=0;i<cap;i++) chorusSlots.push(c.slots[i]);
    const slots = chorusSlots;
    releaseChorusTargets(slots);
    chorusReady.length = 0;
    for (let i=0;i<slots.length;i++) {
      const s = slots[i], v = c.slotViews[i], w = EKATVA_WORLDS[s.id];
      s.live = false;
      prewarmSingle(s.id, isCrystal(w,v.variationA),s.side);
      s.ready = isWorldReady(s.id,v.variationA,s.side);
      if (!s.ready) { s.alpha=0; continue; }
      s.view = v;
      s.weight = c.smooth[s.id]*s.alpha;
      chorusReady.push(s);
    }
    const available = chorusReady;
    if (!available.length) return false;
    let leader = available[0];
    for (let i=1;i<available.length;i++) if (available[i].weight > leader.weight) leader = available[i];
    if (!leader.weight) leader.weight = c.smooth[leader.id];
    let total = 0;
    for (let i=0;i<available.length;i++) total += available[i].weight;
    for (let i=0;i<available.length;i++) available[i].p = total ? available[i].weight/total : 0;
    chorusLive.length = 0;
    for (let i=0;i<available.length;i++) if (available[i].p>0) chorusLive.push(available[i]);
    const live = chorusLive;
    let linked = false;
    if (slots.length>1) {
      chorusEngine ??= createNeuralChorusEngine(gl, PASSTHRU_VERTEX, tier);
      linked = chorusEngine.isReady(c.mode);
    }
    if (!linked || live.length<2 || leader.p>.998) {
      const ok = renderWorldToTarget(leader.id,leader.side,leader.view,targets[2],dt,snapshot);
      leader.live = ok;
      if (ok) lastActiveKey = slots.length===1 ? 'chorus:solo:'+leader.id : 'fallbackChorus:'+leader.id;
      return ok;
    }

    // Refresh the strongest scene and rotate the remaining work on small GPUs.
    chorusThree.length = 0;
    chorusRest.length = 0;
    for (let i=0;i<live.length;i++) {
      const s = live[i];
      if (EKATVA_WORLDS[s.id].renderer==='three') chorusThree.push(s);
      if (s!==leader) chorusRest.push(s);
    }
    const three = chorusThree;
    const rest = chorusRest;
    const chosen = rest[chorusFrame%rest.length];
    const chosenThree = three.length ? three[chorusFrame%three.length] : null;
    chorusFrame++;
    const base = c.mode===1 ? chorusEngine.baseSlot(live,c.genes) : leader;
    if (reuseRelightTargets) prepareRelightTargets(live, base);
    else {
      const scale = chorusScale(base, base, live.length);
      const old = chorusTargets[base.side];
      if (old && old.scale !== scale) {
        const peer = live.find(s => chorusTargets[s.side]?.scale === scale &&
          chorusScale(s, base, live.length) === old.scale);
        if (peer) {
          chorusTargets[base.side] = chorusTargets[peer.side];
          chorusTargets[peer.side] = old;
        }
      }
    }
    chorusShown.length = 0;
    const shown = chorusShown;
    for (const s of live) {
      const t = chorusTarget(s,c.mode===2,chorusScale(s,base,live.length));
      s.token ??= Symbol();
      const isThree = EKATVA_WORLDS[s.id].renderer==='three';
      const refresh = snapshot || tier.tier==='ultra' || t.owner!==s.token || t.edition!==s.view.variationA ||
        (isThree ? s===chosenThree : tier.tier==='high' || s===leader || s===chosen);
      s.elapsed = (s.elapsed ?? 0)+dt;
      if (refresh) {
        // One cold voice must not throw away the voices that already drew.
        if (renderWorldToTarget(s.id,s.side,s.view,t,s.elapsed,snapshot)) {
          s.elapsed=0;
          t.owner=s.token;
          t.edition=s.view.variationA;
          t.version=(t.version||0)+1;
          if (t.mips) {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D,t.texture);
            gl.generateMipmap(gl.TEXTURE_2D);
          }
        }
      }
      if (!t.version || t.owner!==s.token) { s.live=false; continue; }
      s.target=t;
      s.live=true;
      shown.push(s);
    }
    while (relightSpares.length > 2) deleteChorusTarget(relightSpares.shift());
    if (shown.length<2) {
      const solo=shown[0];
      if (!solo) return false;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,solo.target.fbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,targets[2].fbo);
      gl.blitFramebuffer(0,0,solo.target.width,solo.target.height,0,0,renderW,renderH,gl.COLOR_BUFFER_BIT,gl.LINEAR);
      lastActiveKey='fallbackChorus:'+solo.id;
      return true;
    }
    const ok = chorusEngine.render({
      slots:shown, genes:c.genes, mode:c.mode, tension:c.tension, time:state.time,
      neural:state.neural, neuralExtra:state.neuralExtra, audio:state.audio, dt,
    },targets[2]);
    if (ok) lastActiveKey = 'chorus:'+c.mode+':'+shown.length;
    else if (shown[0]) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,shown[0].target.fbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,targets[2].fbo);
      gl.blitFramebuffer(0,0,shown[0].target.width,shown[0].target.height,0,0,renderW,renderH,gl.COLOR_BUFFER_BIT,gl.LINEAR);
      lastActiveKey='fallbackChorus:'+shown[0].id;
      return true;
    }
    return ok;
  }

  function runPostAndPresent(light, audio = zero, pulse = zero, pointer = lastPointer, pointerVel = lastPointerVel, rift = lastRift, riftMeta = lastRiftMeta, time = 0) {
    gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE0);
    // Horizontal bloom: targets[2] (compositeHDR) -> targets[3] (bloomH)
    let b = begin(post[0], targets[3]);
    gl.bindTexture(gl.TEXTURE_2D, targets[2].texture);
    gl.uniform1i(b.uSource, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Vertical bloom: targets[3] -> targets[4] (bloomV)
    b = begin(post[1], targets[4]);
    gl.bindTexture(gl.TEXTURE_2D, targets[3].texture);
    gl.uniform1i(b.uSource, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    present(light, audio, pulse, pointer, pointerVel, rift, riftMeta, time);
  }

  function present(light, audio = lastAudio, pulse = lastPulse, pointer = lastPointer, pointerVel = lastPointerVel, rift = lastRift, riftMeta = lastRiftMeta, time = lastTime) {
    gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE0);
    // ACES Filmic composite: targets[2] + targets[4] -> screen
    const c = begin(post[2], null);
    gl.bindTexture(gl.TEXTURE_2D, targets[2].texture);
    gl.uniform1i(c.uSource, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, targets[4].texture);
    gl.uniform1i(c.uBloom, 1);
    gl.uniform1f(c.uLight, light);
    if (c.uTime) gl.uniform1f(c.uTime, time);
    if (c.uAudio) gl.uniform4fv(c.uAudio, audio ?? zero);
    if (c.uPulse) gl.uniform4fv(c.uPulse, pulse ?? zero);
    if (c.uPointer) gl.uniform4fv(c.uPointer, pointer ?? lastPointer);
    if (c.uPointerVel) gl.uniform4fv(c.uPointerVel, pointerVel ?? lastPointerVel);
    if (c.uRift) gl.uniform4fv(c.uRift, rift ?? lastRift);
    if (c.uRiftMeta) gl.uniform4fv(c.uRiftMeta, riftMeta ?? lastRiftMeta);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null);
  }

  function draw(state, snapshot, dt = 0.016) {
    if (!state || destroyed || lost || !initialized || gl.isContextLost() ||
        !gl.drawingBufferWidth || !gl.drawingBufferHeight) return false;
    allocate();

    const a = state.familyA ?? 0;
    const b = state.familyB ?? a;
    const varA = state.variationA ?? 0;
    const varB = state.variationB ?? varA;
    const morph = state.morph ?? 0;
    const warpMode = state.warpMode ?? 0;
    // Two editions of the same Sacred 4D world share one shader and glide purely via uniforms.
    const sameSacredEdition = a === b && a < 7;
    const isDifferent = !sameSacredEdition && ((a !== b) || (varA !== varB));
    const mixing = isDifferent && morph > 0.0005 && morph < 0.9995;
    const light = state.light ?? 0.5;

    let rendered = false;

    const chorus = state.chorus;
    // Release surplus immutable uploads on a smaller budget, even if a link
    // was cancelled before the first HDR draw. Slots 0 and 1 are shared with Fuse.
    for (let side=2;side<threeUploads.length;side++) {
      if (!threeUploads[side] || (chorus?.active && chorus.slots.some(s=>s.side===side &&
          EKATVA_WORLDS[s.id].renderer==='three'))) continue;
      gl.deleteTexture(threeUploads[side]);
      threeUploads[side]=null;
    }
    if (!chorus?.active || chorus.slots.length < 2) {
      if (chorusTargets.length || relightSpares.length) {
        releaseChorusTargets();
        chorusEngine?.reset();
      }
    }
    if (chorus?.active && chorus.slots.length) {
      rendered = renderChorus(state,dt,snapshot);
      // Voices still linking: keep the chapter on screen instead of a cleared canvas.
      if (!rendered) {
        rendered = renderWorldToTarget(a, 0, state, targets[2], dt, snapshot);
        if (rendered) lastActiveKey = `fallbackA:${a}`;
      }
    } else if (mixing && tier.hdr) {
      // Path 1: Native 4D pairs. Lock can keep an already-running native journey in Fuse.
      const useNativeSdf = a < 7 && b < 7 && a !== b && !state.warpPinned && warpMode < 0;
      if (useNativeSdf) {
        const journey = state.transitionKey || sdfKey(a, b);
        const pair = pairPrograms.get(sdfKey(a, b));
        if (nativeKey !== journey && !snapshot) {
          nativeKey = journey;
          nativeUsed = finish(pair);
        }
        if ((nativeKey === journey ? nativeUsed : true) && finish(pair, snapshot)) {
          gl.bindVertexArray(vao);
          const u = begin(pair, targets[2]);
          bindCommonSdfUniforms(u, state, a < b ? morph : 1 - morph);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          lastActiveKey = pair.key;
          rendered = true;
        }
      }

      // Path 2: Universal Deep Neural Morph / Creative Transition Engine (ALL 24 worlds x ALL variations!)
      if (!rendered) {
        prewarmSingle(a, isCrystal(EKATVA_WORLDS[a], varA), 0);
        prewarmSingle(b, isCrystal(EKATVA_WORLDS[b], varB), 1);
        // While one side is still compiling, draw the other once, straight into the composite.
        const canA = snapshot || isWorldReady(a, varA, 0);
        const transitionReady = snapshot || (warpMode >= 6 && creativeTransitions
          ? creativeTransitions.isReady(warpMode - 6)
          : neuralMorph.isReady(Math.max(0, warpMode)));
        const canB = (!canA || transitionReady) && (snapshot || isWorldReady(b, varB, 1));
        const both = canA && canB;
        if (both) {
          gl.activeTexture(gl.TEXTURE0);
          // Render dual morph inputs at 0.78x while warp frontier + composite run at full native 1080p:
          // ~40% less dual-raymarch cost during transitions -> silky 60 FPS morphs with crisp edges!
          const mw = Math.max(1, Math.round(renderW * 0.78));
          const mh = Math.max(1, Math.round(renderH * 0.78));
          targets[0] ??= createHdrTarget(mw, mh);
          targets[1] ??= createHdrTarget(mw, mh);
        }
        const okA = canA && renderWorldToTarget(a, 0, state, targets[both ? 0 : 2], dt, snapshot);
        const okB = canB && renderWorldToTarget(b, 1, state, targets[both ? 1 : 2], dt, snapshot);
        if (!both) {
          rendered = okA || okB;
          if (rendered) lastActiveKey = okA ? `fallbackA:${a}` : `fallbackB:${b}`;
        } else if (okA && okB) {
          morphState.time = state.time ?? 0;
          morphState.density = state.density ?? 0.5;
          morphState.flow = state.flow ?? 0.25;
          morphState.resonance = state.resonance ?? 0.5;
          morphState.light = light;
          morphState.neural = state.neural ?? zero;
          morphState.neuralExtra = state.neuralExtra ?? zero;
          morphState.audio = state.audio ?? zero;
          morphState.pulse = state.pulse ?? zero;
          morphState.colPrimary = state.colPrimary ?? defaults.colPrimary;
          morphState.colSecondary = state.colSecondary ?? defaults.colSecondary;
          morphState.colAccent = state.colAccent ?? defaults.colAccent;
          morphState.snapshot = !!snapshot;
          morphState.transitionKey = state.transitionKey || `${a}:${varA}>${b}:${varB}:${warpMode}`;

          if (warpMode >= 6 && creativeTransitions) {
            rendered = creativeTransitions.renderTransition(
              targets[2].fbo, renderW, renderH, vao,
              targets[0].texture, targets[1].texture,
              morph, warpMode - 6, morphState, morphState.transitionKey
            );
            lastActiveKey = `creative:${warpMode - 6}(${a}>${b})`;
          } else if (neuralMorph) {
            const mMode = Math.max(0, Math.min(5, warpMode | 0));
            if (!snapshot) {
              neuralMorph.stepSimulation(targets[0].texture, targets[1].texture, morph, mMode, morphState, dt, morphState.transitionKey);
            }
            rendered = neuralMorph.renderMorph(
              targets[2].fbo, renderW, renderH, vao,
              targets[0].texture, targets[1].texture,
              morph, mMode, morphState, morphState.transitionKey
            ) !== false;
            lastActiveKey = `morph:${mMode}(${a}>${b})`;
          }
        }
        if (!rendered && (okA || okB) && !gl.isContextLost()) {
          // A context can go away after readiness was checked. Reuse the surviving draw.
          const srcT = targets[okA ? 0 : 1];
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, srcT.fbo);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, targets[2].fbo);
          gl.blitFramebuffer(0, 0, srcT.width, srcT.height, 0, 0, renderW, renderH, gl.COLOR_BUFFER_BIT, gl.LINEAR);
          rendered = true;
          lastActiveKey = okA ? `fallbackA:${a}` : `fallbackB:${b}`;
        }
      }
    } else {
      if (!snapshot) nativeKey = '';
      // Settled single world: render straight into compositeHDR (zero morph overhead!)
      const side = (isDifferent && morph >= (tier.hdr ? 0.9995 : .5)) ? 1 : 0;
      const wIdx = side === 1 ? b : a;
      rendered = renderWorldToTarget(wIdx, side, state, targets[2], dt, snapshot);
      if (rendered) lastActiveKey = `world:${wIdx}:v${side === 1 ? varB : varA}`;
      else if (a !== wIdx) {
        rendered = renderWorldToTarget(a, 0, state, targets[2], dt, snapshot);
        if (rendered) lastActiveKey = `fallbackA:${a}`;
      }
    }

    if (!rendered || gl.isContextLost()) return false;
    // Render the 6-instrument HDR polyphonic calligraphy & travelling figure-sets directly
    // into targets[2] BEFORE bloom, hover liquid-glass refraction and ACES filmic tone mapping.
    // Called every frame so Lines: Off / Music Stop smoothly fades out & resets trails cleanly!
    if (polyphonicEnsemble) {
      polyphonicEnsemble.render(state, targets[2], snapshot ? 0 : dt);
    }
    const audioNow = state.audio ?? zero;
    const pulseNow = state.pulse ?? zero;
    const pointerNow = state.pointer ?? lastPointer;
    const pointerVelNow = state.pointerVel ?? lastPointerVel;
    const riftNow = state.rift ?? lastRift;
    const riftMetaNow = state.riftMeta ?? lastRiftMeta;
    lastAudio.set(audioNow);
    lastPulse.set(pulseNow);
    lastPointer.set(pointerNow);
    lastPointerVel.set(pointerVelNow);
    lastRift.set(riftNow);
    lastRiftMeta.set(riftMetaNow);
    lastTime = state.time ?? 0;
    runPostAndPresent(light, audioNow, pulseNow, pointerNow, pointerVelNow, riftNow, riftMetaNow, lastTime);
    presentedGen = frameGen;
    lastLight = light;
    return !gl.isContextLost();
  }

  // The drawing buffer is cleared after every composite. A skipped or failed
  // world draw has to put the last picture back, or the canvas goes black.
  function holdFrame() {
    if (destroyed || lost || gl.isContextLost() || lastLight == null || presentedGen !== frameGen) return false;
    if (!targets[2] || !targets[4]) return false;
    present(lastLight);
    return true;
  }

  function fenceFrame() {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) return null;
    gl.flush();
    return {
      ready: () => gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED,
      dispose: () => { if (!gl.isContextLost()) gl.deleteSync(sync); },
    };
  }

  function render(state, dt) {
    const now = performance.now();
    const gap = previous ? now - previous : 0;
    const elapsed = gap > 0 && gap <= 250 ? gap : 0;
    const presented = draw(state, false, dt ?? Math.min(0.1, elapsed / 1000));
    if (!presented) holdFrame();
    if (presented && elapsed) frameMs = frameMs ? frameMs * 0.9 + elapsed * 0.1 : elapsed;
    previous = now;
    return presented;
  }

  function resetTiming() {
    previous = frameMs = 0;
  }

  function getMetrics() {
    let readyCount = 0;
    for (const entry of programs.values()) if (finish(entry)) readyCount++;
    for (const entry of pairPrograms.values()) if (finish(entry)) readyCount++;
    return {
      gpu, tier: tier.tier,
      chorusTargets: chorusTargets.filter(Boolean).length,
      fps: frameMs ? 1000 / frameMs : 0,
      frameMs,
      renderW,
      renderH,
      dynamicScale,
      activeProgram: lastActiveKey,
      readyCount,
      pairCacheSize: pairPrograms.size,
      worldCount: EKATVA_WORLDS.length,
    };
  }

  function captureSnapshot(lastState) {
    if (lastState) {
      if (!draw(lastState, true, 0)) return null;
    } else {
      if (lastLight == null || gl.isContextLost()) return null;
      present(lastLight);
    }
    const png = canvas.toDataURL('image/png');
    return gl.isContextLost() || png === 'data:,' ? null : png;
  }

  function attachCreativeTransitions(factory) {
    if (creativeTransitions) {
      creativeTransitions.destroy();
      creativeTransitions = null;
    }
    if (tier.hdr && typeof factory === 'function' && initialized && !lost && !destroyed) {
      creativeTransitions = factory(gl, PASSTHRU_VERTEX);
      if (renderW > 0 && renderH > 0) creativeTransitions.resize(renderW, renderH);
    }
  }

  function destroy() {
    cancelPendingWorld();
    if (destroyed) return;
    destroyed = true;
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    gl.useProgram(null);
    chorusEngine?.destroy();
    if (neuralMorph) { neuralMorph.destroy(); neuralMorph = null; }
    if (creativeTransitions) { creativeTransitions.destroy(); creativeTransitions = null; }
    if (polyphonicEnsemble) { polyphonicEnsemble.destroy(); polyphonicEnsemble = null; }
    if (threeHost) { threeHost.destroy(); threeHost = null; }
    releaseTargets();
    const allEntries = [...programs.values(), ...pairPrograms.values(), ...post];
    if (threeBlit) allEntries.push(threeBlit);
    for (const entry of allEntries) {
      if (parallel && entry.program && !gl.getProgramParameter(entry.program, parallel.COMPLETION_STATUS_KHR)) continue;
      if (entry.fragment) gl.deleteShader(entry.fragment);
      if (entry.program) gl.deleteProgram(entry.program);
    }
    programs.clear();
    pairPrograms.clear();
    post.length = 0;
    threeBlit = null;
    if (sdfVertex) gl.deleteShader(sdfVertex);
    if (passVertex) gl.deleteShader(passVertex);
    if (vao) gl.deleteVertexArray(vao);
    sdfVertex = passVertex = vao = null;
  }

  function initialize() {
    parallel = gl.getExtension('KHR_parallel_shader_compile');
    gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('EXT_float_blend');
    vao = gl.createVertexArray();
    sdfVertex = compile(gl.VERTEX_SHADER, vertexShader);
    passVertex = compile(gl.VERTEX_SHADER, PASSTHRU_VERTEX);
    post.push(submit('horizontal', sdfVertex, buildBloomShader(true)));
    post.push(submit('vertical', sdfVertex, buildBloomShader(false)));
    post.push(submit('composite', sdfVertex, compositeShader));
    for (const entry of post) {
      if (!finish(entry, true)) throw new Error('Ekatva post shader unavailable: ' + entry.key);
    }
    threeBlit = submit('threeBlit', passVertex, THREE_BLIT_FRAGMENT);
    if (!finish(threeBlit, true)) throw new Error('Ekatva Three blit shader failed');
    // Both transition engines own their context restoration listeners.
    if (tier.hdr) neuralMorph ??= createNeuralMorphEngine(gl, PASSTHRU_VERTEX);
    polyphonicEnsemble = createPolyphonicEnsemble(gl);
    initialized = true;
  }

  function onLost(ev) {
    cancelPendingWorld();
    ev.preventDefault();
    lost = true;
    initialized = false;
    frameGen++;
    presentedGen = -1;
    programs.clear();
    pairPrograms.clear();
    post.length = 0;
    targets.length = chorusTargets.length = 0;
    relightSpares.length = 0;
    warmingThree.clear();
    threeRetryAt.clear();
    cells = null;
    threeUploads.length = 0;
    threeBlit = sdfVertex = passVertex = vao = parallel = null;
    polyphonicEnsemble = null;
    renderW = renderH = 0;
    resetTiming();
    lastActiveKey = null;
    lastLight = null;
    nativeKey = '';
  }

  function onRestored() {
    lost = false;
    initialize();
  }

  try {
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    initialize();
  } catch (error) {
    destroy();
    throw error;
  }

  return {
    families: EKATVA_FAMILIES,
    warpModes: WARP_MODES,
    prewarm,
    isReady,
    render,
    holdFrame,
    fenceFrame,
    resetTiming,
    isFullFrame: () => !!lastActiveKey && !lastActiveKey.startsWith('fallback'),
    resize,
    setRenderScale,
    attachCreativeTransitions,
    getTier: () => tier,
    getMetrics,
    captureSnapshot,
    destroy,
  };
}
