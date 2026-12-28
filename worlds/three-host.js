// Anchor the gesture's neutral distance to the authored Three framing.
// The Sacred dolly in cam[2] also breathes and varies by chapter.
export function threeFrame(state) {
  const zoom = state.zoomUser ?? state.cam?.[2] ?? 2.65;
  return Math.max(.26, Math.min(1.65, .68 * (zoom / 2.65)));
}

// The destination is an Ekatva-owned, single-level RGBA8 upload texture.
// Sample it once in the fullscreen pass into RGBA16F (no SRGB8 automatic
// decoding). The canvas clips HDR, so reconstruct *only* the highlight knee.
// Paper at <= .92 sRGB stays <= .83 linear. Bloom and ACES belong downstream.
export const THREE_BLIT_GLSL = `
vec3 srgbToLinear(vec3 rgb) {
  return mix(rgb / 12.92, pow((rgb + 0.055) / 1.055, vec3(2.4)),
             step(vec3(0.04045), rgb));
}
vec3 threeToHDR(vec3 srgb) {
  float peak = max(srgb.r, max(srgb.g, srgb.b));
  return srgbToLinear(srgb) * (1.0 + 1.2 * smoothstep(0.925, 1.0, peak));
}
`;

// Pairs with Ekatva's fullscreen vertexShader. Bind uThree to the raw
// renderToGlTexture destination, then draw into the linear world A/B FBO.
export const THREE_BLIT_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uThree;
in vec2 uv;
out vec4 color;
${THREE_BLIT_GLSL}
void main() {
  color = vec4(threeToHDR(texture(uThree, uv).rgb), 1.0);
}
`;

// registry can be the world's lookup function, a Map, an id table or WORLDS.
export function createThreeHost(gl, registry, tier = {}) {
  const local = new Map();
  const slots = [];
  const uploads = new WeakMap();
  let renderer, canvas, THREE, loading;
  let width = 1, height = 1, tick = 0;
  let destroyed = false, mainLost = gl.isContextLost(), sourceLost = false;

  function register(world) {
    if (world.renderer !== 'three' || typeof world.createWorld !== 'function') {
      throw new TypeError('Expected a Three.js world');
    }
    local.set(world.id, world);
  }

  function lookup(id) {
    return local.get(id) ?? (typeof registry === 'function' ? registry(id)
      : Array.isArray(registry) ? registry.find(w => w.id === id)
      : typeof registry?.get === 'function' ? registry.get(id) : registry?.[id]);
  }

  function configure() {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height, false);
  }

  function ensureLoaded() {
    if (destroyed) return Promise.resolve(false);
    if (!loading) {
      loading = import('../vendor/three.module.min.js').then(module => {
        if (destroyed) return false;
        THREE = module;
        canvas = typeof document === 'undefined'
          ? new OffscreenCanvas(width, height) : document.createElement('canvas');
        const options = { antialias: true, alpha: false, depth: true, stencil: false,
          powerPreference: 'high-performance', preserveDrawingBuffer: false };
        const context = canvas.getContext('webgl2', options);
        if (!context) throw new Error('Three host requires WebGL2');
        renderer = new THREE.WebGLRenderer({ canvas, context, ...options });
        configure();
        // Install after Three so its internal resources are restored first.
        canvas.addEventListener('webglcontextlost', loseSource);
        canvas.addEventListener('webglcontextrestored', restoreSource);
        return true;
      }).catch(error => {
        loading = null;
        throw error;
      });
    }
    return loading;
  }

  function resize(w, h) {
    const scale = Math.min(1, (tier.maxRenderDim ?? 1920) / Math.max(1, w, h));
    const x = Math.max(1, Math.round(w * scale));
    const y = Math.max(1, Math.round(h * scale));
    if (x === width && y === height) return;
    width = x;
    height = y;
    // On a size change Ekatva replaces its immutable upload textures.
    // Leave the scenes warm and claim their new destinations on demand.
    for (let i = 0; i < slots.length; ++i) {
      if (slots[i].target && !gl.isTexture(slots[i].target)) slots[i].target = null;
    }
    if (renderer && !sourceLost) renderer.setSize(x, y, false);
  }

  function loseMain(event) {
    event.preventDefault();
    mainLost = true;
    for (const slot of slots) slot.target = null;
  }

  function restoreMain() {
    mainLost = false; // Ekatva supplies fresh destination textures.
  }

  function loseSource(event) {
    event.preventDefault();
    sourceLost = true;
    for (const slot of slots) {
      slot.world?.dispose();
      slot.world = null;
      slot.programs = null;
    }
  }

  function restoreSource() {
    configure();
    sourceLost = false;
    for (const slot of slots) instantiate(slot);
  }

  function instantiate(slot) {
    const world = lookup(slot.id).createWorld(THREE, tier);
    try {
      const materials = renderer.compile(world.scene, world.camera);
      slot.programs = [];
      for (const material of materials) {
        const program = renderer.properties.get(material).currentProgram;
        if (program?.isReady) slot.programs.push(program);
      }
      slot.world = world;
    } catch (error) {
      world.dispose();
      throw error;
    }
  }

  // Allow both endpoints to run the same world independently, plus a spare
  // pair for prewarming the next transition. Unclaimed scenes bind on first use.
  function acquire(id, target) {
    let candidate = null;
    for (let i = 0; i < slots.length; ++i) {
      const slot = slots[i];
      if (slot.id !== id) continue;
      if (!target || slot.target === target) {
        candidate = slot;
        break;
      }
      if (slot.target && !gl.isTexture(slot.target)) slot.target = null;
      if (!slot.target && !candidate) candidate = slot;
    }
    if (!candidate) {
      const definition = lookup(id);
      if (definition?.renderer !== 'three') return null;
      const full = slots.length >= Math.max(4, (tier.maxChorusSlots ?? 3) + 1);
      let oldest = -1;
      if (full) {
        for (let i = 0; i < slots.length; ++i) {
          if ((oldest < 0 || slots[i].used < slots[oldest].used) && slotReady(slots[i])) oldest = i;
        }
        // ANGLE may still be polling links for the other scenes.
        if (oldest < 0) return null;
      }
      candidate = { id, target, used: 0, world: null };
      instantiate(candidate);
      if (!full) slots.push(candidate);
      else {
        slots[oldest].world?.dispose();
        slots[oldest] = candidate;
        renderer.renderLists.dispose();
      }
    }
    if (target) candidate.target = target;
    candidate.used = ++tick;
    return candidate;
  }

  function slotReady(slot) {
    if (!slot?.world) return false;
    if (!slot.programs) return true;
    for (const program of slot.programs) if (!program.isReady()) return false;
    slot.programs = null;
    return true;
  }

  async function prewarm(worldId, target = null, wait = true) {
    if (!await ensureLoaded() || destroyed || mainLost || sourceLost) return false;
    if (target && !gl.isTexture(target)) return false;
    const slot = acquire(worldId, target);
    if (!slot) return false;
    if (!wait) return true;
    // r172 compile submits links. Poll only while the scene is still owned,
    // unlike compileAsync's uncancellable timer on an evicted material.
    while (!destroyed && !mainLost && !sourceLost && slots.includes(slot)) {
      if (slotReady(slot)) return true;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    return false;
  }

  function findSlot(worldId, target) {
    let spare = null;
    for (const slot of slots) {
      if (slot.id !== worldId) continue;
      if (!target || slot.target === target) return slot;
      if (!slot.target) spare ??= slot;
    }
    return spare;
  }

  function isReady(worldId, target = null) {
    return !!renderer && !destroyed && !mainLost && !sourceLost && slotReady(findSlot(worldId, target));
  }

  function upload(target) {
    const binding = gl.getParameter(gl.TEXTURE_BINDING_2D);
    const flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
    const conversion = gl.getParameter(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL);
    gl.bindTexture(gl.TEXTURE_2D, target);
    if (!flip) gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    if (conversion !== gl.NONE) gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    try {
      const size = width * 8192 + height;
      if (uploads.get(target) !== size) {
        // Also accept a freshly created mutable texture.
        if (!gl.getTexParameter(gl.TEXTURE_2D, gl.TEXTURE_IMMUTABLE_FORMAT)) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        uploads.set(target, size);
      }
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    } finally {
      if (!flip) gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      if (conversion !== gl.NONE) gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, conversion);
      gl.bindTexture(gl.TEXTURE_2D, binding);
    }
  }

  function renderToGlTexture(worldId, state, targetGlTex, w = width, h = height, dt = 0, snapshot = false) {
    if (!targetGlTex || destroyed || mainLost || sourceLost || gl.isContextLost()) return false;
    if (!renderer) {
      if (!loading) prewarm(worldId).catch(console.error);
      return false;
    }
    if (renderer.getContext().isContextLost()) return false;
    resize(w, h);
    const slot = acquire(worldId, targetGlTex);
    if (!slot || (!snapshot && !slotReady(slot))) return false;
    const { world } = slot;
    world.update(state, width, height, dt);
    renderer.render(world.scene, world.camera);
    upload(targetGlTex);
    return true;
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    gl.canvas.removeEventListener('webglcontextlost', loseMain);
    gl.canvas.removeEventListener('webglcontextrestored', restoreMain);
    if (canvas) {
      canvas.removeEventListener('webglcontextlost', loseSource);
      canvas.removeEventListener('webglcontextrestored', restoreSource);
    }
    for (const slot of slots) slot.world?.dispose();
    slots.length = 0;
    local.clear();
    renderer?.dispose();
    renderer = canvas = loading = null;
  }

  gl.canvas.addEventListener('webglcontextlost', loseMain);
  gl.canvas.addEventListener('webglcontextrestored', restoreMain);
  return { outputEncoding: 'srgb', blitGLSL: THREE_BLIT_GLSL,
    blitFragmentSource: THREE_BLIT_FRAGMENT, register,
    ensureLoaded, prewarm, hasScene: (id, target) => !!findSlot(id, target),
    isReady, renderToGlTexture, resize, destroy };
}
