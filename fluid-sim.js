// WebGL2 stable fluids. Pointer coordinates and deltas use texture UVs (+y up).
export const FLUID_PRESETS = {
  uit:              { enabled: false, strength: 0,    vorticity: 0,  dissipation: 0.96,  velDissipation: 0.97,  buoyancy: 0.0,   refract: 0.0,  injectVel: 0.0,  dyeMode: 0 },
  wierook:          { enabled: true,  strength: 0.78, vorticity: 26, dissipation: 0.985, velDissipation: 0.985, buoyancy: 0.65,  refract: 0.14, injectVel: 0.42, dyeMode: 1 },
  'inkt-water':     { enabled: true,  strength: 0.88, vorticity: 18, dissipation: 0.992, velDissipation: 0.988, buoyancy: -0.08, refract: 0.22, injectVel: 0.35, dyeMode: 2 },
  plasma:           { enabled: true,  strength: 0.92, vorticity: 42, dissipation: 0.968, velDissipation: 0.972, buoyancy: 0.15,  refract: 0.32, injectVel: 0.85, dyeMode: 3 },
  nevel:            { enabled: true,  strength: 0.72, vorticity: 14, dissipation: 0.994, velDissipation: 0.990, buoyancy: 0.05,  refract: 0.12, injectVel: 0.28, dyeMode: 4 },
  'vloeibaar-goud': { enabled: true,  strength: 0.85, vorticity: 28, dissipation: 0.982, velDissipation: 0.980, buoyancy: -0.15, refract: 0.52, injectVel: 0.58, dyeMode: 5 },
};

const FULL_VS = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

const COMMON = `
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 uv;
out vec4 result;
uniform sampler2D uField, uOther;
uniform vec2 uCell;
uniform float uDt;
uniform int uFrame;

// Velocity is in grid cells per 1/60 s. Byte fields keep the biased high
// bytes in RG and residuals in BA. The affine decode commutes with filtering.
vec4 packSigned(vec2 v, float span) {
  v = clamp(v, -span, span);
#ifdef BYTE_FIELDS
  vec2 n = floor(v * (32512.0 / span) + 32768.5);
  vec2 hi = floor(n / 256.0);
  return vec4(hi, n - hi * 256.0) / 255.0;
#else
  return vec4(v, 0.0, 0.0);
#endif
}
vec2 unpackSigned(vec4 s, float span) {
#ifdef BYTE_FIELDS
  return ((s.rg * 256.0 + s.ba) * 255.0 - 32768.0) * (span / 32512.0);
#else
  return s.rg;
#endif
}
const float VEL = 8.0, CURL = 32.0, DIV = 32.0, PRESSURE = 256.0;
#ifdef BYTE_FIELDS
const float DYE_RANGE = 4.0;
#else
const float DYE_RANGE = 1.0;
#endif
vec4 dyeOut(vec4 dye, int offset) {
  vec4 value = clamp(dye, 0.0, 4.0) / DYE_RANGE;
#ifdef BYTE_FIELDS
  // Time-distributed rounding preserves faint sources and sub-LSB decay.
  ivec2 p = ivec2(gl_FragCoord.xy);
  int phase = (p.x * 17 + p.y * 37 + uFrame * 73 + offset) & 255;
  return floor(value * 255.0 + (float(phase) + 0.5) / 256.0) / 255.0;
#else
  return value;
#endif
}
ivec2 cell() { return ivec2(gl_FragCoord.xy); }
vec4 fetchCell(sampler2D t, ivec2 p) {
  return texelFetch(t, clamp(p, ivec2(0), textureSize(t, 0) - 1), 0);
}
vec4 filtered(sampler2D t, vec2 pos) {
#ifdef MANUAL_LINEAR
  vec2 q = pos * vec2(textureSize(t, 0)) - 0.5;
  ivec2 p = ivec2(floor(q));
  vec2 f = fract(q);
  return mix(mix(fetchCell(t, p), fetchCell(t, p + ivec2(1,0)), f.x),
             mix(fetchCell(t, p + ivec2(0,1)), fetchCell(t, p + ivec2(1,1)), f.x), f.y);
#else
  return texture(t, pos);
#endif
}
vec2 vel(ivec2 p) { return unpackSigned(fetchCell(uField, p), VEL); }
float scalar(sampler2D t, ivec2 p, float span) {
  return unpackSigned(fetchCell(t, p), span).x;
}
// One texel stores its right and top face flux. The other two exterior
// faces are implicit zeros in the divergence stencil.
vec4 velocityOut(vec2 v) {
  ivec2 last = textureSize(uField, 0) - 1;
  if (cell().x == last.x) v.x = 0.0;
  if (cell().y == last.y) v.y = 0.0;
  return packSigned(v, VEL);
}
`;

const SOURCES = `
uniform sampler2D uAccum;
uniform bool uHasAccum;
uniform int uMode;
uniform vec4 uPointer;
uniform float uActive, uStrength, uTime;
vec4 geometry(vec2 pos) {
  // The host can supply an unclipped HDR accumulator or a dim UNORM one.
  vec4 g = texture(uAccum, clamp(pos, 0.0, 1.0));
  return mix(vec4(0), min(g, vec4(16)), greaterThan(g, vec4(0)));
}
float energy(vec4 g) {
  float sum = dot(g, vec4(1));
  return sum / (0.25 + sum);
}
void source(out vec4 g, out vec2 gradient, out float halo) {
  g = vec4(0); gradient = vec2(0); halo = 0.0;
  if (!uHasAccum) return;
  vec2 radius = uCell * (uMode == 4 ? 2.5 : 1.0);
  vec4 l = geometry(uv - vec2(radius.x, 0)), r = geometry(uv + vec2(radius.x, 0));
  vec4 b = geometry(uv - vec2(0, radius.y)), t = geometry(uv + vec2(0, radius.y));
  gradient = 0.5 * vec2(energy(r) - energy(l), energy(t) - energy(b));
  vec4 surround = (l + r + b + t) * 0.25;
  halo = energy(surround);
  g = mix(geometry(uv), surround, uMode == 4 ? 0.64 : 0.18);
}
float pointerWeight() {
  vec2 d = (uv - uPointer.xy) * max(uCell.x, uCell.y) / uCell;
  float radius = uMode == 4 ? 0.052 : 0.027;
  return uActive * exp(-0.5 * dot(d,d) / (radius * radius));
}
`;

const INJECT_VEL_FS = SOURCES + `
uniform float uBuoyancy, uInjectVel;
void main() {
  vec4 g; vec2 grad; float halo;
  source(g, grad, halo);
  vec2 tangent = vec2(-grad.y, grad.x);
  vec2 gridPos = uv / uCell;
  float turn = sin(dot(gridPos, vec2(0.054, 0.039)) + uTime * 0.8);
  float spin = uMode == 3 ? 2.6 : 1.0;
  vec2 impulse = tangent * (2.4 + spin * 1.8 * turn);
  // The rotating couple varies along a lit stroke, seeding closed eddies.
  impulse += spin * halo * 0.14 * vec2(cos(gridPos.y * 0.09 + uTime), turn);
  impulse += pointerWeight() * clamp(uPointer.zw / uCell, -8.0, 8.0);
  float density = filtered(uOther, uv).a * DYE_RANGE;
  vec2 force = impulse * uInjectVel * uStrength;
  force.y += uBuoyancy * density * 0.30;
  result = velocityOut(vel(cell()) + uDt * 60.0 * force);
}`;

const INJECT_DYE_FS = SOURCES + `
uniform vec3 uA, uB, uS, uP;
void main() {
  vec4 g; vec2 grad; float halo;
  source(g, grad, halo);
  float w = pointerWeight();
  vec3 pigment = (g.r*uA + g.g*uB + g.b*uS + g.a*uP + w*uP)
               / max(dot(g, vec4(1)) + w, 0.0001);
  float line = energy(g), edge = min(1.0, 2.5 * length(grad));
  float deposit = line + w;
  if (uMode == 1) {
    pigment = mix(pigment, mix(vec3(0.57,0.48,0.37), vec3(1.0,0.93,0.78), line), 0.68);
    deposit *= 0.70;
  } else if (uMode == 2) {
    pigment = pigment * (0.42 + 0.68 * edge) + edge * 0.17;
  } else if (uMode == 3) {
    pigment = mix(pigment, vec3(1.55,0.31,0.055), 0.44) + line*line * vec3(0.8,0.55,0.2);
  } else if (uMode == 4) {
    pigment = 0.66 * pigment + 0.34 * sqrt(pigment);
    deposit = 0.48 * deposit + 0.26 * halo;
  } else if (uMode == 5) {
    pigment = mix(pigment, vec3(1.0,0.64,0.18), 0.60) * (0.65 + 1.4 * edge);
    deposit = line * (line + 0.8 * edge) + w;
  }
  vec4 dye = fetchCell(uField, cell()) * DYE_RANGE;
  dye += uDt * 6.0 * uStrength * deposit * vec4(pigment, 1.0);
  result = dyeOut(dye, 127);
}`;

const DIRECTIONS = 'const ivec2 X = ivec2(1,0), Y = ivec2(0,1);\n';
const CURL_FS = DIRECTIONS + `
void main() {
  ivec2 p = cell();
  vec2 c = vel(p);
  float omega = (vel(p+X).y - c.y) - (vel(p+Y).x - c.x);
  result = packSigned(vec2(omega, 0), CURL);
}`;
const VORTICITY_FS = DIRECTIONS + `
uniform float uVorticity;
void main() {
  ivec2 p = cell();
  vec2 n = vec2(abs(scalar(uOther,p+X,CURL)) - abs(scalar(uOther,p-X,CURL)),
                abs(scalar(uOther,p+Y,CURL)) - abs(scalar(uOther,p-Y,CURL)));
  n /= max(length(n), 0.0001);
  vec2 force = vec2(n.y, -n.x) * scalar(uOther,p,CURL);
  result = velocityOut(vel(p) + uDt * uVorticity * force);
}`;
const DIV_FS = DIRECTIONS + `
void main() {
  ivec2 p = cell();
  vec2 c = vel(p);
  float div = c.x - (p.x > 0 ? vel(p-X).x : 0.0)
            + c.y - (p.y > 0 ? vel(p-Y).y : 0.0);
  result = packSigned(vec2(div, 0), DIV);
}`;
const CLEAR_FS = `
void main() {
  result = packSigned(vec2(0.8 * scalar(uField,cell(),PRESSURE), 0), PRESSURE);
}`;
const PRESSURE_FS = DIRECTIONS + `
void main() {
  // NEAREST and CLAMP_TO_EDGE impose zero normal pressure gradient at walls.
  float sum = unpackSigned(textureOffset(uField,uv,-X),PRESSURE).x
            + unpackSigned(textureOffset(uField,uv, X),PRESSURE).x
            + unpackSigned(textureOffset(uField,uv,-Y),PRESSURE).x
            + unpackSigned(textureOffset(uField,uv, Y),PRESSURE).x;
  float divergence = unpackSigned(texelFetch(uOther,cell(),0),DIV).x;
  result = packSigned(vec2(0.25 * (sum - divergence), 0), PRESSURE);
}`;
const GRAD_SUB_FS = DIRECTIONS + `
void main() {
  ivec2 p = cell();
  float c = scalar(uOther,p,PRESSURE);
  vec2 grad = vec2(scalar(uOther,p+X,PRESSURE), scalar(uOther,p+Y,PRESSURE)) - c;
  result = velocityOut(vel(p) - grad);
}`;
const ADVECT_FS = `
uniform float uRetention;
uniform bool uVelocity;
vec2 flow(vec2 pos) { return unpackSigned(filtered(uOther, pos), VEL); }
void main() {
  vec2 back = uDt * 60.0 * uCell;
  vec2 hx = vec2(0.5*uCell.x, 0), hy = vec2(0, 0.5*uCell.y);
  if (uVelocity) {
    vec2 v = vel(cell());
    // Trace each component from its own face with collocated cross velocity.
    vec2 vx = vec2(v.x, flow(uv + hx - hy).y);
    vec2 vy = vec2(flow(uv + hy - hx).x, v.y);
    vec2 adv = vec2(flow(uv - back*vx).x, flow(uv - back*vy).y);
    result = velocityOut(adv * uRetention);
  } else {
    vec2 v = vec2(flow(uv-hx).x, flow(uv-hy).y);
    vec4 dye = filtered(uField, uv - back*v) * DYE_RANGE;
    vec2 wall = min(uv, 1.0 - uv) / uCell;
    float edgeLoss = exp(-uDt * 4.0 * (1.0 - smoothstep(0.0, 4.0, min(wall.x,wall.y))));
    result = dyeOut(dye * (edgeLoss * uRetention), 0);
  }
}`;

const bounded = (x, fallback, low, high) =>
  Math.min(high, Math.max(low, Number.isFinite(x) ? x : fallback));

function shader(gl, type, source, name) {
  const obj = gl.createShader(type);
  if (!obj) throw new Error('Fluid shader allocation failed: ' + name);
  gl.shaderSource(obj, source);
  gl.compileShader(obj);
  if (!gl.getShaderParameter(obj, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(obj);
    gl.deleteShader(obj);
    throw new Error(name + ': ' + log);
  }
  return obj;
}

function program(gl, vertex, source, name) {
  const frag = shader(gl, gl.FRAGMENT_SHADER, source, name);
  const obj = gl.createProgram();
  try {
    if (!obj) throw new Error('Fluid program allocation failed');
    gl.attachShader(obj, vertex);
    gl.attachShader(obj, frag);
    gl.linkProgram(obj);
    if (!gl.getProgramParameter(obj, gl.LINK_STATUS)) {
      throw new Error(name + ': ' + gl.getProgramInfoLog(obj));
    }
    gl.useProgram(obj);
    const uniforms = Object.create(null);
    const count = gl.getProgramParameter(obj, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const { name: key } = gl.getActiveUniform(obj, i);
      uniforms[key] = gl.getUniformLocation(obj, key);
    }
    for (const [key, unit] of [['uField', 0], ['uOther', 1], ['uAccum', 2]]) {
      if (uniforms[key]) gl.uniform1i(uniforms[key], unit);
    }
    return { obj, uniforms };
  } catch (error) {
    gl.deleteProgram(obj);
    throw error;
  } finally {
    gl.deleteShader(frag);
  }
}

// RGB is dye radiance, A is density. With RGBA8, multiply the sample by 4.
// In RGBA16F velocity.rg is signed. For RGBA8 the exact velocity decoder
// is unpackSigned(sample, 8.0) above. Both getters return borrowed textures.
export function maakFluidSim(gl, { useFloat = true } = {}) {
  const extFloat = gl.getExtension('EXT_color_buffer_float');
  const extLinear = gl.getExtension('OES_texture_float_linear');
  let floatFields = Boolean(useFloat && extFloat);
  const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const vao = gl.createVertexArray();
  if (!vao) throw new Error('Fluid VAO allocation failed');
  const passes = {};
  const retired = new WeakSet();
  const black = new Float32Array(4);
  const biasedZero = new Float32Array([128/255, 128/255, 0, 0]);
  const caps = [gl.BLEND, gl.DEPTH_TEST, gl.STENCIL_TEST, gl.SCISSOR_TEST,
    gl.CULL_FACE, gl.RASTERIZER_DISCARD, gl.DITHER, gl.SAMPLE_COVERAGE,
    gl.SAMPLE_ALPHA_TO_COVERAGE];
  let width = gl.drawingBufferWidth || 1, height = gl.drawingBufferHeight || 1;
  let scale = 1, fields = null, frame = 0, live = false, destroyed = false;

  // Only draw FBO bindings change. Read FBO bindings stay with the caller.
  function isolated(action, endOnCanvas = false) {
    const fbo = endOnCanvas ? null : gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM);
    const previousVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const viewport = gl.getParameter(gl.VIEWPORT);
    const mask = gl.getParameter(gl.COLOR_WRITEMASK);
    const active = gl.getParameter(gl.ACTIVE_TEXTURE);
    const enabled = caps.filter(cap => gl.isEnabled(cap));
    const textures = [], samplers = [];
    for (let i = 0; i < 3; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      textures.push(gl.getParameter(gl.TEXTURE_BINDING_2D));
      samplers.push(gl.getParameter(gl.SAMPLER_BINDING));
      gl.bindSampler(i, null);
    }
    try {
      for (const cap of enabled) gl.disable(cap);
      gl.colorMask(true, true, true, true);
      gl.bindVertexArray(vao);
      return action();
    } finally {
      for (let i = 0; i < 3; i++) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, retired.has(textures[i]) ? null : textures[i]);
        gl.bindSampler(i, samplers[i]);
      }
      gl.activeTexture(active);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo);
      gl.viewport(...viewport);
      gl.colorMask(...mask);
      for (const cap of enabled) gl.enable(cap);
      gl.bindVertexArray(previousVao);
      gl.useProgram(previousProgram);
    }
  }

  function target(w, h, canFilter) {
    const tex = gl.createTexture(), fbo = gl.createFramebuffer();
    try {
      if (!tex || !fbo) throw new Error('Fluid field allocation failed');
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, floatFields ? gl.RGBA16F : gl.RGBA8, w, h);
      const filter = canFilter && (!floatFields || extLinear) ? gl.LINEAR : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('Incomplete fluid framebuffer (' + w + ' x ' + h + ')');
      }
      return { w, h, tex, fbo };
    } catch (error) {
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fbo);
      throw error;
    }
  }

  function dispose(list) {
    for (const t of list) {
      retired.add(t.tex);
      gl.deleteFramebuffer(t.fbo);
      gl.deleteTexture(t.tex);
    }
  }

  function clearFields(f) {
    for (const t of f.all) {
      const signed = t !== f.dye.read && t !== f.dye.write;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fbo);
      gl.clearBufferfv(gl.COLOR, 0, signed && !floatFields ? biasedZero : black);
    }
    frame = 0;
    live = false;
  }

  function rebuild(w, h, s) {
    // Fit both grids to the display aspect and bound total work on ultrawide screens.
    const short = Math.min(w, h), long = Math.max(w, h);
    const simRatio = Math.min(bounded(256*s, 256, 192, 384)/short, Math.min(576,limit)/long, 0.5);
    const dyeRatio = Math.min(2*simRatio, Math.min(768,limit)/long);
    const size = (n, ratio) => Math.max(1, Math.round(n*ratio));
    const sw = size(w,simRatio), sh = size(h,simRatio);
    const dw = size(w,dyeRatio), dh = size(h,dyeRatio);
    if (fields && fields.velocity.read.w === sw && fields.velocity.read.h === sh &&
        fields.dye.read.w === dw && fields.dye.read.h === dh) return;
    const all = [];
    function make(tw, th, filter) {
      const t = target(tw, th, filter);
      all.push(t);
      return t;
    }
    function pair(tw, th, filter) {
      return { read: make(tw, th, filter), write: make(tw, th, filter) };
    }
    try {
      const next = {
        velocity: pair(sw,sh,true), dye: pair(dw,dh,true), pressure: pair(sw,sh,false),
        curl: make(sw,sh,false), div: make(sw,sh,false), all,
      };
      clearFields(next);
      if (fields) dispose(fields.all);
      fields = next;
    } catch (error) {
      dispose(all);
      throw error;
    }
  }

  function destroy() {
    if (destroyed) return;
    if (fields) dispose(fields.all);
    fields = null;
    for (const pass of Object.values(passes)) gl.deleteProgram(pass.obj);
    gl.deleteVertexArray(vao);
    destroyed = true;
  }

  try {
    isolated(() => {
      try {
        rebuild(width, height, scale);
      } catch (error) {
        if (!floatFields || gl.isContextLost()) throw error;
        floatFields = false;
        rebuild(width, height, scale);
      }
      let header = '#version 300 es\n';
      if (!floatFields) header += '#define BYTE_FIELDS\n';
      if (floatFields && !extLinear) header += '#define MANUAL_LINEAR\n';
      const vertex = shader(gl, gl.VERTEX_SHADER, FULL_VS, 'Fluid triangle');
      try {
        const fragments = {
          injectVelocity: INJECT_VEL_FS, injectDye: INJECT_DYE_FS, curl: CURL_FS,
          confine: VORTICITY_FS, div: DIV_FS, damp: CLEAR_FS, pressure: PRESSURE_FS,
          project: GRAD_SUB_FS, advect: ADVECT_FS,
        };
        for (const [name, fragment] of Object.entries(fragments)) {
          passes[name] = program(gl, vertex, header + COMMON + fragment, name);
        }
      } finally {
        gl.deleteShader(vertex);
      }
    });
  } catch (error) {
    destroy();
    throw error;
  }

  function resize(canvasW, canvasH) {
    if (destroyed || gl.isContextLost()) return;
    const w = bounded(canvasW, width, 1, 1e7), h = bounded(canvasH, height, 1, 1e7);
    if (w === width && h === height) return;
    isolated(() => rebuild(w, h, scale));
    width = w;
    height = h;
  }

  function reset() {
    if (!destroyed && !gl.isContextLost()) isolated(() => clearFields(fields));
  }

  function select(pass) {
    gl.useProgram(pass.obj);
    return pass.uniforms;
  }
  function bind(unit, texture) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }
  function draw(dst) {
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst.fbo);
    gl.viewport(0, 0, dst.w, dst.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function update(pair) {
    bind(0, pair.read.tex);
    draw(pair.write);
    const old = pair.read;
    pair.read = pair.write;
    pair.write = old;
  }
  function color(loc, value, fallback) {
    gl.uniform3f(loc, bounded(value?.[0], fallback[0], 0, 4),
      bounded(value?.[1], fallback[1], 0, 4), bounded(value?.[2], fallback[2], 0, 4));
  }

  function step(options = {}) {
    if (destroyed || gl.isContextLost()) return;
    const preset = Object.hasOwn(FLUID_PRESETS, options.presetId)
      ? FLUID_PRESETS[options.presetId] : FLUID_PRESETS.uit;
    if (!preset.enabled) {
      if (live) isolated(() => clearFields(fields), true);
      else gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      return;
    }
    isolated(() => {
      const nextScale = bounded(options.simScale, scale, 0.75, 1.5);
      if (nextScale !== scale) {
        rebuild(width, height, nextScale);
        scale = nextScale;
      }
      const { velocity, dye, curl, div, pressure } = fields;
      const cx = 1/velocity.read.w, cy = 1/velocity.read.h;
      const dt = bounded(options.dt, 1/60, 0.001, 0.033);
      const strength = bounded(options.strength, preset.strength, 0, 4);
      const pointer = options.pointer;
      const active = pointer?.active && Number.isFinite(pointer.x) && Number.isFinite(pointer.y);
      const accum = options.accumTex;
      // Keep every active sampler complete even in the pointer-only path.
      bind(2, accum || div.tex);
      function inject(pass) {
        const u = select(pass);
        gl.uniform1i(u.uHasAccum, accum ? 1 : 0);
        gl.uniform2f(u.uCell, cx, cy);
        gl.uniform1i(u.uMode, preset.dyeMode);
        gl.uniform1f(u.uDt, dt);
        gl.uniform1f(u.uStrength, strength);
        gl.uniform1f(u.uActive, active ? 1 : 0);
        gl.uniform4f(u.uPointer, bounded(pointer?.x, 0, 0, 1), bounded(pointer?.y, 0, 0, 1),
          bounded(pointer?.dx, 0, -1, 1), bounded(pointer?.dy, 0, -1, 1));
        return u;
      }
      let u = inject(passes.injectVelocity);
      gl.uniform1f(u.uTime, bounded(options.time, 0, -1e8, 1e8) % (2*Math.PI*5));
      gl.uniform1f(u.uBuoyancy, bounded(options.buoyancy, preset.buoyancy, -4, 4));
      gl.uniform1f(u.uInjectVel, bounded(options.injectVel, preset.injectVel, 0, 4));
      bind(1, dye.read.tex);
      update(velocity);
      u = inject(passes.injectDye);
      gl.uniform1i(u.uFrame ?? null, frame);
      color(u.uA, options.colA, [0.60, 0.28, 0.08]);
      color(u.uB, options.colB, [0.16, 0.44, 0.62]);
      color(u.uS, options.colS, [0.55, 0.46, 0.28]);
      color(u.uP, options.colP ?? options.colB, [0.16, 0.44, 0.62]);
      update(dye);

      select(passes.curl);
      bind(0, velocity.read.tex);
      draw(curl);
      u = select(passes.confine);
      gl.uniform1f(u.uDt, dt);
      gl.uniform1f(u.uVorticity, bounded(options.vorticity, preset.vorticity, 0, 100));
      bind(1, curl.tex);
      update(velocity);
      select(passes.div);
      bind(0, velocity.read.tex);
      draw(div);

      select(passes.damp);
      update(pressure);
      select(passes.pressure);
      bind(1, div.tex);
      for (let i = 0; i < 16; i++) update(pressure);
      select(passes.project);
      bind(1, pressure.read.tex);
      update(velocity);

      u = select(passes.advect);
      gl.uniform1f(u.uDt, dt);
      gl.uniform2f(u.uCell, cx, cy);
      gl.uniform1i(u.uFrame ?? null, frame);
      gl.uniform1i(u.uVelocity, 1);
      gl.uniform1f(u.uRetention, Math.pow(bounded(options.velDissipation, preset.velDissipation, 0, 1), dt*60));
      bind(1, velocity.read.tex);
      update(velocity);
      gl.uniform1i(u.uVelocity, 0);
      gl.uniform1f(u.uRetention, Math.pow(bounded(options.dissipation, preset.dissipation, 0, 1), dt*60));
      bind(1, velocity.read.tex);
      update(dye);
      frame = (frame + 1) & 255;
      live = true;
    }, true);
  }

  return {
    step,
    getDyeTexture: () => fields?.dye.read.tex ?? null,
    getVelocityTexture: () => fields?.velocity.read.tex ?? null,
    reset, resize, destroy,
  };
}
