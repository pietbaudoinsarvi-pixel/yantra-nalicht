// Local capability probe. No fingerprint or renderer information leaves the browser.
export const TIERS = {
  ultra: { maxChorusSlots:6, maxRenderDim:2560, shadowMapSize:2048, particleScale:1 },
  high:  { maxChorusSlots:4, maxRenderDim:1920, shadowMapSize:1024, particleScale:.85 },
  lite:  { maxChorusSlots:3, maxRenderDim:1080, shadowMapSize:512, particleScale:.55 },
};

function canRender(gl, format) {
  const draw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
  const binding = gl.getParameter(gl.TEXTURE_BINDING_2D);
  const tex = gl.createTexture(), fb = gl.createFramebuffer();
  try {
    if (!tex || !fb) return false;
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texStorage2D(gl.TEXTURE_2D,1,format,4,4);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) return false;
    gl.clearBufferfv(gl.COLOR,0,new Float32Array(4));
    return gl.getError()===gl.NO_ERROR;
  } finally {
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw);
    gl.bindTexture(gl.TEXTURE_2D,binding);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(tex);
  }
}

export function detectGpuTier(gl, options = {}) {
  // A stale error would make the format probe fail and collapse Chorus to one slot.
  while (gl.getError() !== gl.NO_ERROR) {}
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
  const size = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const nav = options.navigator ?? globalThis.navigator ?? {};
  const ua = nav.userAgent || '';
  const coarse = options.coarse ?? (globalThis.matchMedia?.('(pointer: coarse)').matches &&
    !globalThis.matchMedia?.('(any-pointer: fine)').matches);
  const isMobile = !!(coarse || (options.width ?? globalThis.innerWidth) <= 600 ||
    /Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1) ||
    /Adreno|Mali|PowerVR|Xclipse|Immortalis/i.test(gpu));
  const small = nav.deviceMemory <= 2 || nav.hardwareConcurrency <= 2 || size < 4096;
  const lite = isMobile || small || nav.deviceMemory <= 4 || nav.hardwareConcurrency <= 4 ||
    size < 8192 || /SwiftShader|llvmpipe|Basic Render/i.test(gpu);
  const dedicated = (/NVIDIA|GeForce|Quadro|RTX/i.test(gpu) && !/\bMX\s?\d{3}|\bGT\s?\d{3}\b/i.test(gpu)) ||
    /Radeon.*\bRX\s?\d{3,4}|Radeon Pro|Arc.*\b[AB]\d{3}|Apple M\d+ (Pro|Max|Ultra)/i.test(gpu);
  const forced = options.tier ?? new URLSearchParams(options.search ?? globalThis.location?.search).get('tier');
  const tier = Object.hasOwn(TIERS,forced) ? forced : lite ? 'lite' : dedicated ? 'ultra' : 'high';
  const config = TIERS[tier];
  const float = gl.getExtension('EXT_color_buffer_float');
  const hdr = !!(float || gl.getExtension('EXT_color_buffer_half_float')) && canRender(gl,gl.RGBA16F);
  const maxChorusSlots = !hdr ? 1 : tier==='lite' && small ? 2 : config.maxChorusSlots;
  const label = maxChorusSlots+'-Slot'+(isMobile ? ' Mobile' : tier==='ultra' ? ' GPU' : '');
  return Object.freeze({ ...config, tier, gpu, isMobile, hdr, float32:!!float && canRender(gl,gl.RGBA32F),
    maxRenderDim:Math.min(size,config.maxRenderDim), maxChorusSlots, label });
}
