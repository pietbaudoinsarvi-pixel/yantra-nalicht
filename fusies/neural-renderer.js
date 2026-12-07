// WebGL2 3-kanaals HDR Nalicht + SIREN Neurale Interferentie + Licht-wordt-Verf Engine
// Draait op 60fps met dubbele Gauss-kernel (R = Yantra A, G = Yantra B, B = 4D Duoprisma / Synapsen)
// en een echt 3-laags SIREN neuraal netwerk (8 -> 8 -> 2) per pixel in GLSL.

import { MAX_SEGS, MAX_CIRS } from './yantras-kern.js';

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

export function maakNeuralRenderer(canvas) {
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
  let useFloat = Boolean(extFloat || extHalf);
  let fboInternal = useFloat ? gl.RGBA16F : gl.RGBA8;
  let fboType = useFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  let hdrScale = useFloat ? 1.0 : 0.06;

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
    if (useFloat && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      useFloat = false;
      fboInternal = gl.RGBA8;
      fboType = gl.UNSIGNED_BYTE;
      hdrScale = 0.06;
      gl.bindTexture(gl.TEXTURE_2D, accumTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, fboInternal, w, h, 0, gl.RGBA, fboType, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, accumTex, 0);
    }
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
    const cssW = canvas.clientWidth || window.innerWidth;
    const cssH = canvas.clientHeight || window.innerHeight;
    const maxDpr = cssW <= 780 ? 1.25 : 1.5;
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    w = Math.max(1, Math.floor(cssW * dpr));
    h = Math.max(1, Math.floor(cssH * dpr));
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

  return {
    gl,
    get useFloat() { return useFloat; },
    resize,
    beginAccum,
    drawLayer,
    composite,
    uploadPainting,
    uploadThangka,
    destroy,
  };
}
