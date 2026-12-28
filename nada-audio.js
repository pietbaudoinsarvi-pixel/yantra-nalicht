/**
 * Nada Shesha for Yantra Nalicht. Standalone Web Audio synthesis and cymatics.
 * The SOUND preset "full-nada" pairs a figure-seeded sitar and pungi phrase
 * with a breathing tanpura, sub-bass, Chimera pad and sympathetic strings.
 * Studio layers wSefirot, wYantra, wPerif and wHorizon control bass, lead,
 * resonances and pad respectively. floraAmt also controls the flower layer.
 * Use NADA_PRESETS and NADA_RAGAS for menus. From a user gesture, await
 * createNadaAudio().setPreset(id) on a retained engine. Only "mic" asks for input.
 * setRaga accepts "auto" or a raga ID. Volume, jawari, reverb and coupling are
 * normalized. updateContext accepts partial, flat Studio snapshots. Omitted
 * fields persist. Send null to clear a custom slot or restore a layer default.
 * dhyanaAmt and bhairaviAmt blend stillness and voice from zero to one.
 * advanceStuti skips to the next name. Automatic playback includes all four anchors.
 * Use strike(x, y, intensity) on touch and nudge(control, delta) for accents.
 * getTelemetry returns a borrowed meter with the resolved raga and a separate
 * coupling multiplier for visuals. getState returns a settings snapshot.
 * stop releases audio for later reuse. destroy permanently closes the engine.
 */

import { STUTI_NAMES, STUTI_CYCLE_LENGTH, getStutiCycleEntry, resolveStutiForContext } from './bhairavi-stuti.js';

// Build the formatted lines once. The meter borrows these strings even when silent.
const STUTI = Array.from({ length: STUTI_CYCLE_LENGTH }, (_, i) => getStutiCycleEntry(i));

export const SHRUTIS_22 = Object.freeze([
  1/1, 256/243, 16/15, 10/9, 9/8, 32/27, 6/5, 5/4, 81/64, 4/3, 27/20,
  45/32, 729/512, 3/2, 128/81, 8/5, 5/3, 27/16, 16/9, 9/5, 15/8, 243/128
]);

export const NADA_PRESETS = Object.freeze([
  { id: 'uit', name: 'Off', short: 'Off', desc: 'Silence and release audio input.' },
  { id: 'tanpura', name: 'Tanpura Drone', short: 'Tanpura', desc: '22-Shruti Adhara Shadja' },
  { id: 'sacred-bowls', name: 'Sacred Bowls', short: 'Bowls', desc: 'Kala Modal Bells' },
  { id: 'chimera', name: 'Chimera', short: 'Chimera', desc: '4-Corner Harmonic Orbit' },
  { id: 'full-nada', name: 'Yantra Sitar & Drone', short: 'Yantra Sitar', desc: 'Sitar, Pungi, Bass & Pad' },
  { id: 'dhyanalinga', name: 'Dhyanalinga Silence', short: 'Dhyanalinga', desc: 'Seven-Chakra Granite & Copper Resonance' },
  { id: 'bhairavi-stuti', name: 'Linga Bhairavi Stuti', short: 'Bhairavi Stuti', desc: '33-Name Devi Vocal Formants, Fire & Bells' },
  { id: 'mic', name: 'Mic Cymatics', short: 'Mic', desc: 'Voice & Room Audio' }
].map(Object.freeze));

function raga(id, name, mood, tuning, defaultHz, indices) {
  const ratios = Object.freeze(indices.map(i => SHRUTIS_22[i]));
  return Object.freeze({ id, name, mood, tuning, defaultHz, ratios });
}

// Zero-based lattice positions. The keyboard includes descending degrees too.
export const NADA_RAGAS = Object.freeze([
  raga('bhairav', 'Bhairav', 'Dawn, Wrathful & Majestic', 'sa_pa', 136.1, [0, 2, 7, 9, 13, 15, 20]),
  raga('malkauns', 'Malkauns', 'Deep Night, Cosmic 4D/∞D', 'sa_ma', 110, [0, 6, 9, 15, 18]),
  raga('bhimpalasi', 'Bhimpalasi', 'Afternoon, Sacred Geometry', 'sa_pa', 130.81, [0, 4, 6, 9, 13, 17, 19]),
  raga('desh', 'Desh', 'Monsoon, Flowing Fluid', 'sa_pa', 146.83, [0, 4, 7, 9, 13, 17, 19, 20]),
  raga('yaman', 'Yaman', 'Evening, Wisdom & Sefirot', 'sa_ni', 146.83, [0, 4, 7, 11, 13, 16, 20]),
  raga('marwa', 'Marwa', 'Twilight, Bardo & Threshold', 'sa_ni', 123.47, [0, 2, 7, 11, 16, 20]),
  raga('bhoopali', 'Bhoopali', 'Serene Pentatonic, Temples & Flowers', 'sa_pa', 136.1, [0, 4, 7, 13, 17])
]);

const [BHAIRAV, MALKAUNS, BHIMPALASI, DESH, YAMAN, MARWA, BHOOPALI] = NADA_RAGAS;
const TUNINGS = {
  sa_pa: [0.75, 1, 1, 0.5],
  sa_ma: [2/3, 1, 1, 0.5],
  sa_ni: [15/16, 1, 1, 0.5]
};
const FADE = 0.18;
const FFT = 2048;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const unit = (v, fallback) => Number.isFinite(v) ? clamp(v, 0, 1) : fallback;

const bounded = (v, previous, lo, hi) => Number.isFinite(v) ? clamp(v, lo, hi) : previous;

// Named fields let the JIT read and store doubles directly. Iterating over
// string keys boxes camera values on every frame in V8.
function readMath(s, c) {
  s.mixWeight = unit(c.mixWeight, s.mixWeight);
  s.symOrder = bounded(c.symOrder, s.symOrder, 3, 32);
  s.phi = bounded(c.phi, s.phi, 1.05, 2.75);
  s.curvature = bounded(c.curvature, s.curvature, -1.5, 1.5);
  s.dimAlpha = bounded(c.dimAlpha, s.dimAlpha, 0.35, 2.4);
  s.harmonicP = bounded(c.harmonicP, s.harmonicP, 1, 17);
  s.harmonicQ = bounded(c.harmonicQ, s.harmonicQ, 1, 17);
  s.recursion = bounded(c.recursion, s.recursion, 1, 5);
  s.goldenAngle = bounded(c.goldenAngle, s.goldenAngle, 110, 160);
  s.primeClock = bounded(c.primeClock, s.primeClock, 0.2, 2.4);
  s.tempo = bounded(c.tempo, s.tempo, 0.1, 2.5);
}

function readCamera(s, c) {
  s.yaw = bounded(c.yaw, s.yaw, -1e6, 1e6);
  s.pitch = bounded(c.pitch, s.pitch, -1.571, 1.571);
  s.zoom = bounded(c.zoom, s.zoom, 0.45, 2.6);
  s.relief = bounded(c.relief, s.relief, 0, 2);
  s.dof = unit(c.dof, s.dof);
  s.hyperW = unit(c.hyperW, s.hyperW);
}

function readSurface(s, c) {
  s.lineWidth = bounded(c.lineWidth, s.lineWidth, 0.15, 4.5);
  s.lineFlex = unit(c.lineFlex, s.lineFlex);
  s.lineGrain = unit(c.lineGrain, s.lineGrain);
  s.lineFlow = unit(c.lineFlow, s.lineFlow);
  s.fluidStrength = unit(c.fluidStrength, s.fluidStrength);
  s.fluidVorticity = bounded(c.fluidVorticity, s.fluidVorticity, 0, 50);
  s.fluidRefract = unit(c.fluidRefract, s.fluidRefract);
  s.metalAmt = unit(c.metalAmt, s.metalAmt);
  s.metalRough = unit(c.metalRough, s.metalRough);
}

function readOptics(s, c) {
  s.nalicht = unit(c.nalicht, s.nalicht);
  s.echos = bounded(c.echos, s.echos, 0, 6);
  s.gloed = bounded(c.gloed, s.gloed, 0, 1.5);
  s.zwaarte = unit(c.zwaarte, s.zwaarte);
  s.vortex = unit(c.vortex, s.vortex);
  s.dispersie = unit(c.dispersie, s.dispersie);
  s.iridescentie = unit(c.iridescentie, s.iridescentie);
  s.caustics = unit(c.caustics, s.caustics);
  s.klank = unit(c.klank, s.klank);
  s.caleidoscoop = bounded(c.caleidoscoop, s.caleidoscoop, 0, 24);
  s.inversie = unit(c.inversie, s.inversie);
  s.torsie = bounded(c.torsie, s.torsie, 0, 720);
  s.sterrenbloem = unit(Number.isFinite(c.sterrenbloem) ? c.sterrenbloem : c.floraAmt, s.sterrenbloem);
}

function readLayers(s, c) {
  const bass = c.wSefirot === undefined ? c.wKern : c.wSefirot;
  const lead = c.wYantra === undefined ? c.wHoofd : c.wYantra;
  s.neuralAmt = unit(c.neuralAmt, s.neuralAmt);
  s.dhyanaAmt = unit(c.dhyanaAmt, s.dhyanaAmt);
  s.bhairaviAmt = unit(c.bhairaviAmt, s.bhairaviAmt);
  s.wSefirot = bounded(bass === null ? 1 : bass, s.wSefirot, 0, 1.6);
  s.wYantra = bounded(lead === null ? 1 : lead, s.wYantra, 0, 1.6);
  s.wPerif = bounded(c.wPerif === null ? 1 : c.wPerif, s.wPerif, 0, 1.6);
  s.wHorizon = bounded(c.wHorizon === null ? 1 : c.wHorizon, s.wHorizon, 0, 1.2);
}
const SELECTORS = ['worldId', 'cat', 'secondForm', 'mixMode', 'lineStyle', 'fluidMode', 'metalMode'];
const SLOTS = ['customA', 'customB'];
const ROOTS = [110, 123.47, 130.81, 136.1, 146.83, 155.56, 164.8];

function hash(value, seed = 2166136261) {
  let h = seed;
  if (typeof value === 'string') {
    for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  } else h = Math.imul(h ^ value, 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

function fingerprint(s) {
  let h = hash(s.worldId);
  if (s.customA) h = hash(s.customA, h ^ 0x49ab);
  if (s.customB) h = hash(s.customB, h ^ 0xa264);
  return h;
}

// Timbre ratios relative to the plain lacquered string.
function timbre(bass, string, reed, air, light, beat, dew, pulse, glide) {
  return { bass, string, reed, air, light, beat, dew, pulse, glide };
}
const STYLES = {
  dhyanalinga: timbre(1.22, 0.54, 0.58, 0.12, 0.57, 0.36, 0.08, 0, 1.38),
  'linga-bhairavi': timbre(1.08, 0.96, 1.22, 0.27, 1.2, 1.32, 0.24, 0.36, 1.14),
  'dhyana-bhairavi-sangam': timbre(1.16, 0.78, 1.04, 0.2, 0.91, 0.78, 0.19, 0.15, 1.28),
  nalicht:       timbre(1,    1,    1,    0.12, 1,    1,   0,    0,    1),
  'sumi-inkt':   timbre(0.52, 0.48, 0.86, 1,    0.54, 0.6, 0,    0,    1.2),
  blauwdruk:     timbre(0.78, 0.81, 0.61, 0.18, 1.17, 0.4, 0.14, 0.24, 0.6),
  goudgravure:   timbre(1.05, 1.15, 0.79, 0.1,  1.21, 1.3, 0.23, 0.12, 0.8),
  'neon-laser':  timbre(0.86, 1.2,  0.9,  0.03, 1.65, 2.6, 0.12, 0.35, 0.55),
  sterrenstof:   timbre(0.64, 0.7,  0.62, 0.43, 1.3,  2,   0.6,  0,    1.2),
  kalligrafie:   timbre(1.1,  1.32, 1.24, 0.26, 1.27, 1.2, 0,    0.13, 1.56),
  sterrentuin:   timbre(1.13, 1.18, 0.77, 0.21, 0.89, 1.6, 0.82, 0.09, 1.12),
  hexapool:      timbre(0.77, 0.93, 0.54, 0.08, 1.45, 1.9, 0.74, 0.78, 0.48),
  'chroma-sfeer': timbre(1.35, 0.58, 0.72, 0.14, 0.62, 8,   0.11, 0.16, 1.35)
};

// Avoid resubmitting unchanged ramps while the camera is moving.
const targets = new WeakMap();
function smooth(param, value, now) {
  if (!Number.isFinite(value) || targets.get(param) === value) return;
  if (!targets.has(param)) param.value = value;
  else param.setTargetAtTime(value, now, 0.12);
  targets.set(param, value);
}

// Match stable world and category ID prefixes as well as English labels.
// Keep the expressions outside the frame loop and prefer specific worlds.
const WISDOM = /sefirot|wisdom|manjushri|saraswati|hologram/i;
const THRESHOLD = /bardo|threshold|citipati|twilight/i;
const FIERCE = /wrath|mahakala|naraka|drolo|shiva|kali|durga|vajra/i;
const WATER = /fluid|water|flow|monsoon|^cat5-v/i;
const SERENE = /^temp|^blo|flower|lotus|angkor/i;
const SPACE = /^inf|^onei|cosm|^kos|hypertorus|4d|∞/i;
const DEITIES = /^god|^deit|devata/i;
const TIBET = /^tibet/i;

function lingaId(id) {
  return id === 'dhyanalinga' || id === 'linga-bhairavi' || id === 'dhyana-bhairavi-sangam' ? id : '';
}

function worldRaga(world, cat, flowing) {
  if (world === 'dhyanalinga') return MALKAUNS;
  if (world === 'linga-bhairavi') return BHAIRAV;
  if (world === 'dhyana-bhairavi-sangam') return BHOOPALI;
  if (WISDOM.test(world) || WISDOM.test(cat)) return YAMAN;
  if (THRESHOLD.test(world) || THRESHOLD.test(cat)) return MARWA;
  if (FIERCE.test(world) || FIERCE.test(cat)) return BHAIRAV;
  if (WATER.test(world) || WATER.test(cat)) return DESH;
  if (SERENE.test(world) || SERENE.test(cat)) return BHOOPALI;
  if (SPACE.test(world) || SPACE.test(cat)) return MALKAUNS;
  if (DEITIES.test(world) || DEITIES.test(cat)) return BHAIRAV;
  if (TIBET.test(world) || TIBET.test(cat)) return MARWA;
  return flowing ? DESH : BHIMPALASI;
}

function gain(ctx, value, out) {
  const node = ctx.createGain();
  node.gain.value = value;
  if (out) node.connect(out);
  return node;
}

function filter(ctx, type, hz, q, db = 0) {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = Math.min(hz, ctx.sampleRate * 0.46);
  node.Q.value = q;
  node.gain.value = db;
  return node;
}

function pan(ctx, position, out) {
  const node = ctx.createStereoPanner();
  node.pan.value = position;
  node.connect(out);
  return node;
}

// A ramp starts at the preceding automation event. Anchor it explicitly,
// preserving the elapsed part of any fade interrupted by another switch.
const fades = new WeakMap();
function fade(param, to, start, duration) {
  const last = fades.get(param);
  let from = last ? last.to : param.value;
  param.cancelScheduledValues(start);
  if (last && start <= last.start + last.duration) {
    const fraction = clamp((start - last.start) / last.duration, 0, 1);
    from = last.from + fraction * (last.to - last.from);
    if (fraction > 0) param.linearRampToValueAtTime(from, start);
  }
  param.setValueAtTime(from, start);
  param.linearRampToValueAtTime(to, start + duration);
  fades.set(param, { from, to, start, duration });
}

// Independent sparse, signed reflections in stratified time cells. A short
// pre-delay leaves the attack clear. Air absorption darkens the late field.
function velvetHall(ctx) {
  const rate = ctx.sampleRate;
  const ir = ctx.createBuffer(2, Math.ceil(3.8 * rate), rate);
  for (let channel = 0; channel < 2; channel++) {
    const data = ir.getChannelData(channel);
    const step = Math.max(2, Math.round(rate / 2200));
    for (let i = Math.floor(rate * 0.024); i < data.length - step; i += step) {
      const t = i / rate;
      data[i + Math.floor(Math.random() * step)] =
        (Math.random() < 0.5 ? -1 : 1) * Math.exp(-1.95 * t) * Math.min(1, t * 14);
    }
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      low += (data[i] - low) * (1 - Math.exp(-31000 / (rate + i * 1.6)));
      data[i] = low;
    }
  }
  return ir;
}

// Stereo-linked true-peak detector. Reconstruct three intermediate phases with
// a 16-tap windowed sinc. Delay the signal by the FIR latency and a 4 ms
// moving average of the gain envelope. Release is much slower than attack.
const LIMITER = `
class NadaLimiter extends AudioWorkletProcessor {
  constructor() {
    super();
    this.attack = Math.ceil(0.004 * sampleRate);
    this.release = Math.exp(-1 / (0.16 * sampleRate));
    this.history = new Float32Array(this.attack).fill(1);
    this.sum = this.attack;
    this.level = 1;
    // Monotone queue of gain ceilings for the whole attack window.
    // A second, slightly quieter peak must also hold back the release.
    this.ceilings = new Float64Array(this.attack + 10);
    this.expires = new Float64Array(this.ceilings.length);
    this.head = this.tail = this.clock = 0;
    this.cursor = this.slot = 0;
    this.size = this.attack + 16;
    this.ring = [new Float32Array(this.size), new Float32Array(this.size)];
    this.kernel = new Float32Array(48);
    for (let p = 0; p < 3; p++) {
      let sum = 0;
      for (let k = 0; k < 16; k++) {
        const x = Math.PI * (k - 7 - (p + 1) / 4);
        const h = Math.sin(x) / x * (0.5 + 0.5 * Math.cos(x / 8));
        this.kernel[p * 16 + k] = h;
        sum += h;
      }
      for (let k = 0; k < 16; k++) this.kernel[p * 16 + k] /= sum;
    }
  }
  process(inputs, outputs) {
    const src = inputs[0], dst = outputs[0], h = this.kernel, size = this.size;
    for (let i = 0; i < dst[0].length; i++) {
      let peak = 0;
      for (let c = 0; c < 2; c++) {
        const buf = this.ring[c];
        const sample = src.length ? src[c % src.length][i] : 0;
        buf[this.cursor] = Number.isFinite(sample) ? sample : 0;
        let j = (this.cursor + size - 15) % size;
        let a = 0, b = 0, d = 0;
        for (let k = 0; k < 16; k++) {
          const s = buf[j];
          a += s * h[k];
          b += s * h[16 + k];
          d += s * h[32 + k];
          if (++j === size) j = 0;
        }
        peak = Math.max(peak, Math.abs(buf[(this.cursor + size - 8) % size]),
                        Math.abs(a), Math.abs(b), Math.abs(d));
      }
      const count = this.ceilings.length;
      if (this.head !== this.tail && this.expires[this.head] <= this.clock) {
        this.head = (this.head + 1) % count;
      }
      // Margin for the difference between 4x detection and reconstruction.
      if (peak > 0.82) {
        const target = 0.82 / peak;
        while (this.tail !== this.head) {
          const last = (this.tail + count - 1) % count;
          if (this.ceilings[last] < target) break;
          this.tail = last;
        }
        this.ceilings[this.tail] = target;
        this.expires[this.tail] = this.clock + this.attack + 8;
        this.tail = (this.tail + 1) % count;
      }
      this.clock++;
      const ceiling = this.head === this.tail ? 1 : this.ceilings[this.head];
      this.level = Math.min(ceiling, 1 - (1 - this.level) * this.release);
      const old = this.history[this.slot];
      this.history[this.slot] = this.level;
      this.sum += this.history[this.slot] - old;
      const read = (this.cursor + size - 8 - (this.attack - 1)) % size;
      for (let c = 0; c < 2; c++) dst[c][i] = this.ring[c][read] * this.sum / this.attack;
      if (++this.cursor === size) this.cursor = 0;
      if (++this.slot === this.attack) this.slot = 0;
    }
    // Keep processing through silent starts and the spaces between strikes.
    return true;
  }
}
registerProcessor('nada-true-peak', NadaLimiter);`;

async function makeLimiter(ctx) {
  if (ctx.audioWorklet && typeof AudioWorkletNode === 'function') {
    let url;
    try {
      url = URL.createObjectURL(new Blob([LIMITER], { type: 'text/javascript' }));
      await ctx.audioWorklet.addModule(url);
      return new AudioWorkletNode(ctx, 'nada-true-peak', {
        channelCount: 2, channelCountMode: 'explicit', outputChannelCount: [2]
      });
    } catch {
      // Some content security policies prohibit inline worklet modules.
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }
  const guard = ctx.createWaveShaper();
  const curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 2048 - 1;
    // Reserve extra intersample headroom when a worklet is unavailable.
    const knee = Math.max(0, Math.abs(x) - 0.24);
    curve[i] = Math.sign(x) * (Math.min(0.24, Math.abs(x)) + 0.12 * Math.tanh(knee / 0.12));
  }
  guard.curve = curve;
  return guard;
}

// Two mono delay lines alternate sides. Only the damped signal recirculates.
function reflections(ctx, input, out) {
  const send = gain(ctx, 0);
  const feedback = gain(ctx, 0);
  const left = ctx.createDelay(1), right = ctx.createDelay(1);
  left.delayTime.value = 0.343;
  right.delayTime.value = 0.467;
  send.channelCount = 1;
  send.channelCountMode = 'explicit';
  const low = filter(ctx, 'lowpass', 2400, -4);
  const cut = filter(ctx, 'highpass', 170, -4);
  input.connect(cut).connect(send).connect(left);
  left.connect(low).connect(right).connect(feedback).connect(left);
  const a = pan(ctx, -0.65, out), b = pan(ctx, 0.65, out);
  left.connect(a);
  right.connect(b);
  return { send: send.gain, feedback: feedback.gain, tone: low.frequency, a: a.pan, b: b.pan };
}

// Narrow only the side channel, including reflections and camera motion.
// A Blackman-windowed sinc gives a stop band through 250 Hz. Delay the
// untouched mid by the same number of samples to preserve upper stereo phase.
function groundStereo(ctx, input, out) {
  const half = Math.ceil(0.012 * ctx.sampleRate);
  const ir = ctx.createBuffer(1, 2 * half + 1, ctx.sampleRate);
  const h = ir.getChannelData(0);
  const cutoff = 2 * Math.PI * 500 / ctx.sampleRate;
  let sum = 0;
  for (let i = -half; i <= half; i++) {
    const phase = Math.PI * i / half;
    const w = 0.42 + 0.5 * Math.cos(phase) + 0.08 * Math.cos(2 * phase);
    sum += h[i + half] = w * (i ? Math.sin(cutoff * i) / i : cutoff);
  }
  for (let i = 0; i < h.length; i++) h[i] /= -sum;
  h[half] += 1;
  const split = ctx.createChannelSplitter(2);
  const merge = ctx.createChannelMerger(2);
  const mid = ctx.createDelay(0.05);
  mid.delayTime.value = half / ctx.sampleRate;
  const side = ctx.createConvolver();
  side.normalize = false;
  side.buffer = ir;
  input.connect(split);
  for (let c = 0; c < 2; c++) {
    split.connect(gain(ctx, 0.5, mid), c);
    split.connect(gain(ctx, c ? -0.5 : 0.5, side), c);
    mid.connect(merge, 0, c);
    side.connect(gain(ctx, c ? -1 : 1)).connect(merge, 0, c);
  }
  merge.connect(out);
}

function outputGraph(ctx, limiter, meter, settings) {
  const input = gain(ctx, 1);
  const sum = gain(ctx, settings.volume);
  const dry = gain(ctx, 1 - settings.reverb * 0.42, sum);
  const wet = gain(ctx, settings.reverb * 0.8, sum);
  const hall = ctx.createConvolver();
  hall.buffer = velvetHall(ctx);
  // Keep the dry Om stable as the hall builds. The wet low shelf reduces
  // phase cancellation and the high shelf softens the late brick reflections.
  const stone = filter(ctx, 'lowshelf', 220, 1);
  const dome = filter(ctx, 'highshelf', 1250, 1);
  input.connect(dry);
  input.connect(hall);
  hall.connect(stone).connect(dome).connect(wet);

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 9;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.006;
  compressor.release.value = 0.28;
  const master = gain(ctx, 0, meter);
  const dc = filter(ctx, 'highpass', 22, -3);
  sum.connect(dc);
  dc.connect(compressor);
  if (limiter.curve) {
    // The fallback waveshaper can generate low difference tones separately
    // in each channel. Recenter those too, with room for filter overshoot.
    compressor.connect(limiter);
    groundStereo(ctx, limiter, gain(ctx, 0.8, master));
  } else {
    groundStereo(ctx, compressor, limiter);
    limiter.connect(master);
  }
  meter.connect(ctx.destination);
  fade(master.gain, 1, ctx.currentTime, FADE);
  const echo = reflections(ctx, input, sum);
  return { input, dry, wet, echo, stone: stone.gain, dome: dome.gain, volume: sum.gain, master: master.gain };
}

function space(output, s, reverb, liquid, now, still) {
  const near = (s.zoom - 0.45) / 2.15;
  const bloom = reverb * (1.06 - 0.79 * near + 0.28 * s.gloed + 0.21 * s.nalicht + 0.16 * s.dof + 0.18 * still);
  smooth(output.wet.gain, 0.92 * bloom, now);
  smooth(output.dry.gain, 1 - 0.36 * bloom, now);
  smooth(output.stone, -10 * still, now);
  smooth(output.dome, -6 * still, now);
  const e = output.echo;
  const width = 0.36 + s.caleidoscoop / 48 + 0.12 * s.inversie;
  smooth(e.a, -width, now);
  smooth(e.b, width, now);
  smooth(e.tone, (1450 + 2400 * s.fluidRefract + 1100 * liquid + 900 * s.iridescentie) * (1 - 0.48 * still), now);
  smooth(e.send, 0.032 + 0.019 * s.echos + 0.07 * liquid + 0.08 * s.nalicht +
    0.004 * s.caleidoscoop + 0.021 * (s.recursion - 1), now);
  smooth(e.feedback, 0.1 + 0.18 * s.nalicht + 0.04 * s.echos + 0.08 * liquid +
    0.04 * (s.recursion - 1) + 0.05 * s.gloed, now);
}

// Chimera uses A-weighted power with a separate cap on unweighted power.
function ear(hz) {
  const f = hz * hz;
  const a = 1.2589 * 12194 ** 2 * f * f / ((f + 20.6 ** 2) *
    Math.sqrt((f + 107.7 ** 2) * (f + 737.9 ** 2)) * (f + 12194 ** 2));
  return a * a;
}

function earGain(partials, hz, target = 0.6) {
  let power = 0, loud = 0;
  for (let i = 0; i < partials.length; i++) {
    const p = partials[i] ** 2;
    power += p;
    loud += p * ear((i + 1) * hz);
  }
  return 1 / Math.sqrt(Math.max(1e-12, power, loud / (target * target)));
}

function wave(ctx, partials, calibrated = false) {
  const imaginary = new Float32Array(partials.length + 1);
  imaginary.set(partials, 1);
  return ctx.createPeriodicWave(new Float32Array(imaginary.length), imaginary,
    { disableNormalization: calibrated });
}

// A scene owns every source it starts, including modulation oscillators.
// Finite voices remove themselves. Retuning retires the whole old scene.
function tone(scene, hz, start, out, duration = Infinity, spectrum = null) {
  const osc = scene.ctx.createOscillator();
  osc.frequency.value = hz;
  if (spectrum) osc.setPeriodicWave(spectrum);
  return play(scene, osc, start, out, duration);
}

function play(scene, osc, start, out, duration = Infinity) {
  if (out) osc.connect(out);
  const sources = scene.sources;
  sources.add(osc);
  osc.onended = () => {
    sources.delete(osc);
    osc.disconnect();
  };
  osc.start(start);
  if (Number.isFinite(duration)) osc.stop(start + duration);
  return osc;
}

function envelope(ctx, out, t, peak, attack, length) {
  const voice = gain(ctx, 0, out);
  const a = voice.gain;
  a.setValueAtTime(0, t);
  a.linearRampToValueAtTime(peak, t + attack);
  a.exponentialRampToValueAtTime(peak * 0.002, t + length - 0.06);
  a.linearRampToValueAtTime(0, t + length);
  return voice;
}

const PLUCKS = [0, 0.22, 0.44, 0.68];
const STRING_PAN = [-0.27, 0.21, -0.15, 0.05];

// Sample the grazing bridge at decreasing contact penetrations. Each table
// starts in the same phase. Only adjacent tables sound during the decay.
const CONTACT = [1, 0.84, 0.67, 0.5, 0.34, 0.2, 0.11, 0.05, 0.016, 0];
const GAP = 0.16 * 0.45;

function bridgeTables(scene, instrument, openness, order) {
  const count = order ? 6 + order : 40;
  const cached = instrument.tables;
  if (cached && cached.order === order && cached.openness === openness) return cached.frames;
  const frames = CONTACT.map(pen => {
    const min = 0.03 + 0.03 * (1 - openness);
    const duty = min + (0.22 + 0.16 * (1 - openness) - min) * Math.sqrt(pen);
    const center = 2.4 + (1 - pen) * (7.5 + 14.5 * openness);
    const width = (3 + 4.2 * openness) * (0.6 + 0.4 * pen);
    const partials = new Float32Array(count);
    for (let k = 1; k <= count; k++) {
      const x = Math.PI * duty * k;
      const bell = Math.exp(-0.5 * ((k - center) / width) ** 2);
      const contact = Math.abs(Math.sin(x) / x) * (0.36 + 1.28 * openness * bell) *
        k ** (0.28 * openness - 0.86);
      const pick = order ? Math.sin(k * 0.74) * (1 + 0.37 * Math.sin(k * 2.1)) : 1;
      const string = order ? 0.36 * k ** -0.83 : 0.09 * k ** -1.3;
      partials[k - 1] = pick * (string + (pen ? contact : k ** -2.35));
    }
    return { partials, spectrum: wave(scene.ctx, partials, true), center,
      amp: GAP + (1 - GAP) * pen };
  });
  instrument.tables = { order, openness, frames };
  return frames;
}

function jawariString(scene, instrument, out, t, hz, peak, length, order = 0, span = length) {
  const { ctx } = scene;
  const frames = bridgeTables(scene, instrument, instrument.jawari, order);
  const attack = order ? 0.012 : 0.034;
  const decay = length / (order ? 5.4 : 4.3);
  const times = frames.map(f => t + attack - decay * Math.log(f.amp));
  // One trim for the entire pluck preserves the bridge's internal dynamics.
  let trim = Infinity;
  for (const f of frames) trim = Math.min(trim, earGain(f.partials, hz) / f.amp);
  const body = gain(ctx, peak * trim, out);
  const bloom = filter(ctx, 'bandpass', hz * 2.4, 1.2);
  body.connect(bloom);
  bloom.connect(gain(ctx, 0.18 + 1.25 * instrument.jawari, out));
  // Kirchhoff-Carrier excess tension is proportional to squared displacement.
  const tension = ctx.createConstantSource();
  const drop = new Float32Array(181);
  const settle = Math.min(0.94 * span, 1.8);
  for (let i = 0; i < drop.length - 1; i++) {
    const age = settle * i / (drop.length - 1);
    const a = Math.min(1, age / attack) * Math.exp(-Math.max(0, age - attack) / decay);
    const release = smooth5((1 - age / settle) / 0.25);
    drop[i] = 1200 * Math.log2(1 + 0.002 * a * a * Math.exp(-age / 0.35)) * release;
  }
  tension.offset.setValueCurveAtTime(drop, t, settle);
  play(scene, tension, t, null, length);
  const bend = order ? ctx.createConstantSource() : null;
  if (bend) {
    bend.offset.value = 0;
    play(scene, bend, t, null, length);
  }
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i], last = i === frames.length - 1;
    const end = last ? t + length : times[i + 1];
    const amp = gain(ctx, 0, body);
    amp.gain.setValueAtTime(0, i ? times[i - 1] : t);
    amp.gain.linearRampToValueAtTime(f.amp, times[i]);
    if (last) amp.gain.exponentialRampToValueAtTime(0.002, end - 0.06);
    amp.gain.linearRampToValueAtTime(0, end);
    const osc = tone(scene, hz, t, amp, end - t + 0.01, f.spectrum);
    tension.connect(osc.detune);
    if (bend) bend.connect(osc.detune);
    bloom.frequency.linearRampToValueAtTime(Math.min(hz * f.center, 0.42 * ctx.sampleRate), times[i]);
    bloom.Q.linearRampToValueAtTime(1.2 + 4.8 * (1 - f.amp), times[i]);
  }
  return bend;
}

function tanpura(scene) {
  const { ctx, bus, start, root } = scene;
  const ground = gain(ctx, 0, bus);
  const chest = filter(ctx, 'peaking', 115, 1.35, 2.4);
  const wood = filter(ctx, 'peaking', 340, 1.15, 1.4);
  const throat = filter(ctx, 'peaking', 1350, 1.05, 1.8);
  const silk = filter(ctx, 'lowpass', 2400, -3);
  const breathing = gain(ctx, 0.92, ground);
  chest.connect(wood).connect(throat).connect(silk).connect(breathing);
  const floor = gain(ctx, 0, ground);
  const sub = tone(scene, root / 2, start, floor);
  // Lock the wood's fundamental to the sub, even under gravity modulation.
  sub.setPeriodicWave(wave(ctx, [1, 0, -0.04, 0, 0.014, 0, -0.007]));
  tone(scene, root, start, gain(ctx, 0.073, ground));
  return { chest, silk, breathing, ground, floor, sub, jawari: 0, next: start, string: 0 };
}

function tuneDrone(scene, s, jawari, now) {
  const d = scene.drone;
  const gravity = 0.56 * s.zwaarte + 0.44 * s.vortex;
  const weight = Math.sqrt((s.lineWidth - 0.15) / 4.35);
  d.jawari = 0.72 * jawari + 0.28 * s.lineGrain;
  smooth(d.ground.gain, s.wSefirot * (0.53 + 0.52 * weight) * scene.style.bass, now);
  d.floorLevel = 0.025 + 0.27 * weight + 0.14 * gravity - 0.012 * s.pitch;
  d.gravity = gravity;
  d.cutoff = 1750 + 3100 * d.jawari + 310 * s.pitch - 670 * weight;
  smooth(d.chest.gain, 1 + 4.5 * weight, now);
}

function pluck(scene, drone) {
  const { ctx, scale } = scene;
  const { string, next: t } = drone;
  const hz = scene.root * TUNINGS[scale.tuning][string];
  const body = pan(ctx, STRING_PAN[string], drone.chest);
  jawariString(scene, drone, body, t, hz, (string === 3 ? 0.17 : 0.225) *
    (1 + 0.1 * scene.breath.x), 8.6);
  drone.string = (string + 1) % 4;
  drone.next += ((PLUCKS[drone.string] || 1) - PLUCKS[string]) * 5.2 / Math.sqrt(scene.rate) +
    0.014 * scene.breath.y;
}

const PARTIALS = [1, 2.756, 5.404, 8.93];
const BOWL = { weight: [1, 0.32, 0.13, 0.055], decay: 9.2, attack: 0.058, beat: 0.46 };
const BRONZE = { weight: [0.8, 0.55, 0.29, 0.16], decay: 7.6, attack: 0.019, beat: 0.85 };
const GONG = { weight: [1, 0.49, 0.16, 0.08], decay: 10.6, attack: 0.11, beat: 1.14 };
const CRYSTAL = { weight: [1, 0.19, 0.22, 0.11], decay: 5.7, attack: 0.024, beat: 0.31 };
const METALS = [BOWL, BRONZE, GONG, CRYSTAL];

function ring(scene, t, hz, metal, brightness, position, strength, out = scene.perif) {
  const { ctx } = scene;
  if (strength <= 0) return;
  // Bound polyphony during pointer drags. Retire the oldest strike smoothly.
  const slot = scene.voices[scene.cursor];
  if (slot && slot.end > t) {
    fade(slot.gate.gain, 0, t, 0.055);
    for (const osc of slot.sources) osc.stop(t + 0.06);
  }
  const gate = gain(ctx, 1, out);
  const sources = [];
  scene.voices[scene.cursor] = { gate, sources, end: t + metal.decay };
  scene.cursor = (scene.cursor + 1) % scene.voices.length;
  for (let side = -1; side <= 1; side += 2) {
    const stereo = pan(ctx, position * 0.6 + side * 0.29, gate);
    for (let m = 0; m < PARTIALS.length; m++) {
      const center = hz * PARTIALS[m];
      if (center > Math.min(11500, ctx.sampleRate * 0.44)) continue;
      const split = metal.beat * (1 + 0.51 * m);
      const length = metal.decay / (1 + 0.48 * m);
      const color = m === 0 ? 1 : (0.25 + 0.75 * brightness) / (1 + center / 4900);
      const level = 0.138 * strength * metal.weight[m] * color;
      const env = envelope(ctx, stereo, t, level, metal.attack / (1 + 0.3 * m), length);
      sources.push(tone(scene, center + side * split * 0.5, t, env, length + 0.01));
    }
  }
}

// Up and down scale degrees, with the summit played in the next octave.
const BHIMPALASI_PATH = [0, 2, 3, 4, 6, 7, 6, 5, 4, 3, 2, 1];
const DESH_PATH = [0, 1, 3, 4, 7, 8, 6, 5, 4, 3, 2, 1];

function kala(scene, shape) {
  const { scale, step, nextBell: t } = scene;
  const n = scale.ratios.length;
  const path = scale === BHIMPALASI ? BHIMPALASI_PATH : scale === DESH ? DESH_PATH : null;
  const size = path ? path.length : n * 2;
  const drop = (shape.fluidMode !== 'uit' && shape.fluidStrength > 0.58) || scale === DESH;
  const swarm = !drop && (shape.symOrder >= 10 || scale === MALKAUNS);
  const i = (step + (drop ? size / 2 : 0)) % size;
  const degree = path ? path[i] : n - Math.abs(n - i);
  const ratio = degree === n ? 2 : scale.ratios[degree];
  const metal = scene.metal || (drop ? CRYSTAL : METALS[(step + Math.floor(step / size)) % 4]);
  const register = metal === GONG ? 1 : 2;
  const x = Math.sin(step * 2.4);
  ring(scene, t, scene.root * ratio * register, metal, 0.55 + x * 0.24, x,
       (drop ? 0.54 - (step % 4) * 0.08 : 0.62) * scene.bellLevel);
  // Cycle leaves room for decay. Swarm lets two near periods slip and
  // weakly entrain. Drop groups four progressively quieter notes.
  let spacing = 4.8 + 0.55 * Math.cos(step * Math.PI / 3);
  if (drop) spacing = step % 4 === 3 ? 5.9 : 0.62 + 0.14 * (step % 4);
  else if (swarm) {
    scene.phase += 0.31 - 0.12 * Math.sin(scene.phase);
    spacing = 2.18 + (step % 2 ? 1 : -1) * 0.9 * Math.sin(scene.phase);
  }
  scene.nextBell += spacing / scene.rate;
  scene.step++;
}

// Shared harmonic phases make the four corner weights interpolate spectra.
// Two slightly drifting copies of that spectrum give width without a chorus.
const CORNERS = [
  [1, 0.08, 0.26, 0.04, 0.12, 0, 0.1, 0.04, 0.03], // Glass shimmer
  [1, 0.52, 0.37, 0.24, 0.2, 0.18, 0.11, 0.09, 0.06, 0.04], // Bowed bronze
  [0.48, 0.24, 0.32, 0.82, 0.66, 0.23, 0.1, 0.19, 0.38, 0.27, 0.08], // Velvet vowel
  [0.68, 0.38, 0.05, 0.13, 0, 0.12, 0.07, 0, 0.04, 0, 0.07, 0.05, 0.03] // Crystal wind
];

function chimera(scene) {
  const { ctx, start, bus, root } = scene;
  const mix = [], voices = [], sides = [];
  const level = gain(ctx, 0, bus);
  const swirl = tone(scene, 0.1, start);
  // Keep the fundamentals out of both detuned copies and the chorus delay.
  const spectra = CORNERS.map(partials => {
    const trim = earGain(partials, root, 0.32);
    return partials.map(a => a * trim);
  });
  const lows = spectra.map(partials => {
    const weight = gain(ctx, 0, level);
    const bass = partials.map((a, i) => (i + 1) * root < 250 ? a : 0);
    tone(scene, root, start, weight, Infinity, wave(ctx, bass, true));
    return weight.gain;
  });
  const waves = spectra.map(p => wave(ctx, p.map((a, i) => (i + 1) * root < 250 ? 0 : a), true));
  for (let side = -1; side <= 1; side += 2) {
    const stereo = pan(ctx, side * 0.48, level);
    const delay = ctx.createDelay(0.05);
    delay.delayTime.value = 0.014 + side * 0.002;
    const depth = gain(ctx, 0, delay.delayTime);
    swirl.connect(depth);
    const chorus = gain(ctx, 0, stereo);
    delay.connect(chorus);
    const blend = gain(ctx, 1, stereo);
    blend.connect(delay);
    sides.push({ stereo, depth, chorus });
    const drift = gain(ctx, 2.3);
    tone(scene, 0.057 + side * 0.009, start, drift);
    for (let i = 0; i < 4; i++) {
      const weight = gain(ctx, 0, blend);
      const osc = tone(scene, root, start, weight, Infinity, waves[i]);
      drift.connect(osc.detune);
      voices.push(osc);
      mix.push(weight.gain);
    }
  }
  return { mix, voices, sides, level, swirl, lows, spectra, blend: new Float32Array(13),
    phase: 0, last: start };
}

function tunePad(scene, s, liquid, now) {
  const p = scene.pad;
  const motion = 0.23 * s.relief + 0.25 * s.dof + 0.54 * s.hyperW + 0.4 * liquid;
  smooth(p.level.gain, s.wHorizon * (0.46 + 0.72 * s.neuralAmt) *
    (s.lineStyle === 'chroma-sfeer' ? 1.34 : 1), now);
  smooth(p.swirl.frequency, 0.045 + 0.13 * s.hyperW + 0.19 * s.fluidVorticity / 50 +
    0.09 * s.torsie / 720 + 0.04 * s.relief, now);
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1;
    const channel = p.sides[i];
    smooth(channel.stereo.pan, side * (0.22 + 0.36 * (s.phi - 1.05) + 0.13 * s.dof), now);
    smooth(channel.depth.gain, side * (0.0004 + 0.0023 * motion), now);
    smooth(channel.chorus.gain, 0.06 + 0.24 * motion, now);
    for (let j = 0; j < 4; j++) {
      smooth(p.voices[i * 4 + j].detune, side * (1.35 * scene.style.beat +
        3 * s.dispersie + 0.2 * j * s.iridescentie), now);
    }
  }
}

function orbit(scene, shape, now) {
  const pad = scene.pad;
  pad.phase += Math.max(0, now - pad.last) * scene.rate;
  pad.last = now;
  const t = pad.phase;
  const x = 0.5 + 0.49 * Math.sin(0.143 * t + shape.phi + 0.09 * shape.symOrder);
  const y = 0.5 + 0.49 * Math.sin(0.219 * t + shape.curvature * 1.7 - 0.4 * shape.phi);
  // Measure the coherent sum too, so different spectra do not dip at center.
  pad.blend.fill(0);
  for (let i = 0; i < 4; i++) {
    const weight = (i & 1 ? x : 1 - x) * (i & 2 ? y : 1 - y);
    const spectrum = pad.spectra[i];
    for (let k = 0; k < spectrum.length; k++) pad.blend[k] += weight * spectrum[k];
  }
  const trim = 0.14 * earGain(pad.blend, scene.root, 0.32);
  for (let i = 0; i < 4; i++) {
    const amp = trim * (i & 1 ? x : 1 - x) * (i & 2 ? y : 1 - y);
    pad.mix[i].setTargetAtTime(amp, now, 0.27);
    pad.mix[i + 4].setTargetAtTime(amp, now, 0.27);
    pad.lows[i].setTargetAtTime(amp * 1.32, now, 0.27);
  }
}

function breathNoise(scene) {
  const { ctx } = scene;
  const hiss = ctx.createBufferSource();
  if (!scene.airBuffer) {
    scene.airBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = scene.airBuffer.getChannelData(0);
    let noise = scene.seed || 1;
    for (let i = 0; i < data.length; i++) {
      noise = Math.imul(1664525, noise) + 1013904223 | 0;
      data[i] = noise / 2147483648;
    }
  }
  hiss.buffer = scene.airBuffer;
  hiss.loop = true;
  return hiss;
}

// The reed holds its breath across plucks. All pitch modulation is in cents,
// so the same gesture works at every tonic and lands on the exact ratio.
function been(scene) {
  const { ctx, start, root, bus, perif } = scene;
  const lead = gain(ctx, 0, bus);
  const gourd = filter(ctx, 'peaking', 240, 2, 4);
  const bridge = filter(ctx, 'peaking', 1850, 3, 5);
  const silk = filter(ctx, 'lowpass', 3800, -4);
  const string = gain(ctx, 0, gourd);
  gourd.connect(bridge).connect(silk).connect(lead);

  const throat = filter(ctx, 'peaking', 530, 2, 3);
  const nose = filter(ctx, 'peaking', 1400, 3, 3);
  const edge = filter(ctx, 'peaking', 2600, 4, 1);
  const breath = filter(ctx, 'lowpass', 1600, -4);
  const reed = gain(ctx, 0, throat);
  const lungs = gain(ctx, 0.75, lead);
  const articulation = gain(ctx, 1, lungs);
  throat.connect(nose).connect(edge).connect(breath).connect(articulation);
  const pitch = ctx.createConstantSource();
  pitch.offset.value = 0;
  play(scene, pitch, start);
  const jet = gain(ctx, 0);
  const turbulence = gain(ctx, 0);
  jet.connect(turbulence);
  const blow = gain(ctx, 0, reed);
  // Different bores share one pitch trajectory. The hollower second pipe
  // favors odd harmonics without beating against the first at the landing.
  const spectrum = wave(ctx, [1, 0.53, 0.43, 0.14, 0.26, 0.09, 0.15, 0.036, 0.09, 0.026, 0.05]);
  const hollow = wave(ctx, [1, 0.24, 0.61, 0.08, 0.31, 0.04, 0.19, 0.028, 0.12, 0.02, 0.06]);
  for (let side = -1; side <= 1; side += 2) {
    const pipe = tone(scene, 2 * root, start, pan(ctx, side * 0.17, reed), Infinity,
      side < 0 ? spectrum : hollow);
    pitch.connect(pipe.detune);
    turbulence.connect(pipe.detune);
  }
  const overtone = tone(scene, 4 * root, start, blow, Infinity, wave(ctx, [1, 0.36, 0.14]));
  pitch.connect(overtone.detune);
  turbulence.connect(overtone.detune);
  const air = gain(ctx, 0, throat);
  const hiss = breathNoise(scene);
  hiss.connect(filter(ctx, 'bandpass', 1450, 0.85)).connect(air);
  hiss.connect(filter(ctx, 'bandpass', 340, 0.8)).connect(jet);
  play(scene, hiss, start);

  // Tuned strings pick up energy directly from the gourd. Independent high
  // partials keep a soft halo even between attacks.
  const halo = gain(ctx, 0, perif);
  const glass = gain(ctx, 0, perif);
  const strings = [];
  const ratios = scene.scale.ratios;
  for (let i = 0; i < ratios.length; i++) {
    const resonator = filter(ctx, 'bandpass', 4 * root * ratios[i], 32);
    gourd.connect(resonator).connect(pan(ctx, Math.sin(i * 2.4) * 0.78, halo));
    strings.push(resonator);
  }
  const prism = tone(scene, 6 * root, start, pan(ctx, -0.46, glass));
  const metal = tone(scene, 6 * root, start, pan(ctx, 0.46, glass));
  const shimmer = gain(ctx, 0, metal.detune);
  tone(scene, 0.17, start, shimmer);
  const counter = gain(ctx, 0, lead);
  const vowel = filter(ctx, 'peaking', 1050, 2, 0);
  vowel.connect(counter);
  const first = tone(scene, 2 * root, start, pan(ctx, -0.37, vowel), Infinity, spectrum);
  const second = tone(scene, 3 * root, start, pan(ctx, 0.37, vowel), Infinity, wave(ctx, CORNERS[0]));
  return {
    gourd, bridge, silk, string, lead, breath, reed, air, throat, nose, edge, lungs, blow, jet,
    pitch: pitch.offset, articulation: articulation.gain, turbulence: turbulence.gain,
    halo, glass, prism, metal, shimmer, strings, counter, vowel, first, second,
    next: start + 0.075, dew: Infinity, note: 0, previous: 0, drop: 0
  };
}

function tuneBlend(scene, s, now) {
  const v = scene.lead;
  const weight = s.secondForm && s.secondForm !== 'geen' ? s.mixWeight : 0;
  smooth(v.counter.gain, 0.059 * weight, now);
  if (!weight) return;
  const seed = hash(s.secondForm);
  const ratios = scene.scale.ratios;
  const step = ratios[1 + seed % (ratios.length - 1)];
  let a = 2 * step, b = 4;
  if (s.mixMode === 'duoprisma') {
    a = 3;
    b = 4;
  } else if (s.mixMode === 'harmonie') {
    a = 2 * step;
    b = a * 1.004;
  } else if (s.mixMode === 'morph') {
    a = 2 * Math.pow(ROOTS[seed % ROOTS.length] / scene.root, weight);
    b = a * 1.5;
  }
  smooth(v.first.frequency, scene.root * a, now);
  smooth(v.second.frequency, scene.root * b, now);
  smooth(v.second.detune, ((seed >>> 9) % 17 - 8) * 0.72, now);
  smooth(v.vowel.frequency, 580 + (seed >>> 16) % 1380, now);
  smooth(v.vowel.gain, s.mixMode === 'harmonie' ? 8 : 2.5, now);
}

const ALLOYS = {
  dhyanalinga: 4.008, 'linga-bhairavi': 5.512, 'dhyana-bhairavi-sangam': 6.012,
  smederij: 5.512, bronze: 5.512, bismut: 6.04, bismuth: 6.04, chroom: 8.01,
  chrome: 8.01, damast: 4.98, titanium: 7.03, 'chroma-sfeer': 4.02
};

function tuneLead(scene, s, jawari, liquid, now) {
  const { lead: v, style, root, seed } = scene;
  const grain = s.lineGrain;
  const thin = (4.5 - s.lineWidth) / 4.35;
  const buzz = 0.62 * jawari + 0.38 * grain;
  const color = (0.77 + 0.4 * thin) * style.light;
  v.pulse = Math.min(1, style.pulse + 0.78 * s.lineFlow);
  const alloy = Object.hasOwn(ALLOYS, s.metalMode) ? ALLOYS[s.metalMode] : 6;
  const sparkle = s.dispersie + s.iridescentie + s.caustics;
  const accent = (seed >>> 12 & 255) / 255;
  const breath = (seed >>> 20 & 255) / 255;
  smooth(v.lead.gain, s.wYantra, now);
  smooth(v.string.gain, (0.77 + 0.52 * accent) * style.string, now);
  smooth(v.gourd.gain, 2 + 4 * (1 - thin) + 1.8 * s.klank, now);
  smooth(v.gourd.Q, 1 + 0.15 * s.harmonicQ, now);
  smooth(v.bridge.frequency, 1400 + 1400 * buzz, now);
  smooth(v.bridge.Q, 1.2 + 0.2 * s.harmonicP + 1.8 * s.klank, now);
  smooth(v.bridge.gain, 1 + 5.5 * buzz + 2.4 * (style.light - 0.5), now);
  const falloff = 1 / (0.63 + 0.37 * s.dimAlpha);
  smooth(v.silk.frequency, (2000 + 2350 * buzz + 540 * s.curvature + 360 * s.pitch) * color * falloff, now);
  smooth(v.reed.gain, (0.052 + 0.04 * breath) * style.reed, now);
  v.jawari = buzz;
  v.cutoff = (1220 + 510 * grain + 270 * s.curvature + 330 * liquid) * color;
  v.airLevel = 0.038 * style.air + 0.029 * grain;
  smooth(v.halo.gain, 0.27 + 0.11 * s.recursion + 0.32 * s.klank, now);
  for (let i = 0; i < v.strings.length; i++) {
    smooth(v.strings[i].Q, 23 + 5 * s.recursion + 15 * s.klank - 9 * s.metalRough, now);
  }
  smooth(v.glass.gain, (0.002 + 0.004 * thin + 0.017 * s.metalAmt + 0.005 * sparkle) *
    (1 - 0.48 * s.metalRough), now);
  smooth(v.prism.frequency, root * (4 + 0.48 * (s.phi - 1.618) + 0.18 * s.dispersie), now);
  smooth(v.metal.frequency, root * alloy * Math.pow(2, -s.inversie), now);
  smooth(v.shimmer.gain, 3 + 15 * s.metalRough + 23 * s.iridescentie, now);
  const glint = Math.max(style.dew, s.sterrenbloem > 0.05 ? s.sterrenbloem : 0, s.caustics * 0.42);
  if (!glint) v.dew = Infinity;
  else if (!v.glint) v.dew = now + 0.22;
  v.glint = glint;
  tuneBlend(scene, s, now);
}

// Each raga has two resting degrees. Contours use relative scale positions,
// never equal-tempered semitone offsets. A motif returns with a new answer.
const RESTS = {
  bhairav: [5, 1], malkauns: [2, 0], bhimpalasi: [3, 0], desh: [1, 4],
  yaman: [2, 6], marwa: [1, 4], bhoopali: [2, 4]
};

function contour(s) {
  if (s.linga === 'dhyanalinga') return 'temple';
  if (s.linga === 'linga-bhairavi') return 'horn';
  if (s.linga === 'dhyana-bhairavi-sangam') return 'spiral';
  if (s.cat === 'bloemen' || /^bloem|sterrentuin/.test(s.worldId)) return 'flower';
  if (s.cat === 'tempels' || /^temp/.test(s.worldId)) return 'temple';
  if (s.cat === 'tibet' || TIBET.test(s.worldId) || FIERCE.test(s.worldId)) return 'horn';
  if (s.cat === 'oneindig' || SPACE.test(s.worldId)) return 'spiral';
  return 'snake';
}

function degreeAt(scene, s, note) {
  const { scale, seed, path } = scene;
  const n = scale.ratios.length;
  const length = Math.round(s.symOrder);
  const step = note % length;
  const cycle = Math.floor(note / length);
  const rests = RESTS[scale.id];
  const home = rests[cycle & 1];
  const bits = hash(step, seed);
  const leap = 1 + (Math.round(s.harmonicP) + (bits & 3)) % 4;
  const turn = 1 + (Math.round(s.harmonicQ) + (bits >>> 4 & 3)) % 3;
  const fifth = scale.tuning === 'sa_ma' ? 2 : scale === BHOOPALI ? 3 : scale === MARWA ? 3 : 4;
  if (!step) return cycle % 3 === 1 ? home : 0;
  if (step === length - 1) return cycle % 3 === 2 ? 0 : home;
  let d;
  switch (path) {
    case 'flower': d = n - turn + (step & 1 ? leap : -1); break;
    case 'temple': d = step & 1 ? fifth : (bits & 4 ? n : turn); break;
    case 'horn': d = step & 1 ? fifth - n : leap; break;
    case 'spiral': d = 1 + ((step + leap - 2) % n); break;
    default: d = step % 4 === 1 ? 1 : step % 4 === 3 ? home : leap + 1 - turn;
  }
  // Keep the first statement intact, then vary inner notes on each return.
  if (cycle) {
    const answer = hash(cycle, bits);
    if (step % 4 === 2 && cycle % 3 === 1) d += turn;
    if ((answer & 3) !== 0) d += ((answer >>> 2) % 3) - 1;
  }
  if ((bits >>> 8 & 3) === 0) d += cycle & 1 ? -1 : 1;
  if (s.inversie > (bits >>> 16) / 65535) d = n - d;
  return clamp(d, -n + 1, n + 2);
}

function smooth5(x) {
  x = clamp(x, 0, 1);
  return x ** 3 * (10 + x * (-15 + 6 * x));
}

// Vak's Sivasutra controls: opening, glide, nasality, edge and friction.
const SUTRA = [
  [0.72, 0.68, 0.12, 0.28, 0.10], [0.38, 0.82, 0.26, 0.36, 0.22],
  [0.61, 0.74, 0.22, 0.22, 0.08], [0.88, 0.94, 0.10, 0.31, 0.14],
  [0.58, 0.98, 0.19, 0.18, 0.44], [0.46, 0.91, 0.32, 0.20, 0.12],
  [0.29, 0.68, 0.98, 0.24, 0.18], [0.69, 0.36, 0.28, 0.76, 0.68],
  [0.54, 0.28, 0.19, 0.86, 0.73], [0.57, 0.32, 0.15, 0.82, 0.36],
  [0.47, 0.14, 0.08, 0.98, 0.88], [0.36, 0.18, 0.06, 0.96, 0.25],
  [0.34, 0.45, 0.08, 0.52, 0.98], [0.79, 0.62, 0.11, 0.14, 0.89]
];

function shapeReed(scene, s, t, pressure) {
  const { lead: v, breath: b } = scene;
  const register = clamp(v.previous / 1200, -1, 1.5);
  const pos = (14 + (scene.seed % 14) + 2.5 * b.x + 1.6 * b.y +
    register + 2 * s.lineGrain + 1.3 * s.curvature) % 14;
  const i = Math.floor(pos), mix = smooth5(pos - i);
  const a = SUTRA[i], z = SUTRA[(i + 1) % 14];
  const value = k => a[k] + (z[k] - a[k]) * mix;
  const open = value(0), glide = value(1), nasal = value(2);
  const edge = value(3), friction = value(4);
  const tract = 1 + 0.09 * register + 0.04 * s.curvature;
  smooth(v.throat.frequency, (310 + 460 * open + 65 * pressure) * tract, t);
  smooth(v.throat.Q, 1.6 + 2.4 * (1 - open), t);
  smooth(v.throat.gain, 1.6 + 2.2 * open, t);
  smooth(v.nose.frequency, (1050 + 720 * glide + 320 * s.lineGrain - 190 * nasal) * tract, t);
  smooth(v.nose.Q, 2.4 + 3.6 * nasal, t);
  smooth(v.nose.gain, 1.2 + 3.8 * nasal, t);
  smooth(v.edge.frequency, (2320 + 560 * edge + 340 * friction) * tract, t);
  smooth(v.edge.Q, 3 + 3.2 * edge, t);
  smooth(v.edge.gain, 0.6 + 2.5 * edge * pressure, t);
  smooth(v.breath.frequency, v.cutoff * (0.87 + 0.46 * pressure + 0.25 * open), t);
  smooth(v.air.gain, v.airLevel * (0.55 + friction) * pressure, t);
  smooth(v.lungs.gain, 0.5 + 0.43 * pressure, t);
  smooth(v.jet.gain, 5 + 21 * pressure + 6 * friction, t);
  smooth(v.blow.gain, 0.035 + 0.31 * pressure ** 2 * (0.5 + edge), t);
}

// Bansuri's two bounded recurrent cells at a slower respiratory time scale.
// Seeded Weyl steps vary the driving air and cycle length independently.
function neuralBreath(scene, s, t) {
  const { breath: b, drone: d } = scene;
  const still = scene.still;
  const speed = (0.08 + 0.04 * s.vortex + 0.03 * s.primeClock / 2.4) * (1 - 0.48 * still);
  b.phase += 0.05 * speed * (0.88 + 0.24 * b.pace + 0.13 * b.y);
  if (b.phase >= 1) {
    b.phase -= 1;
    b.pace = (b.pace + 0.61803398875) % 1;
  }
  b.jet = (b.jet + b.step) % 1;
  const air = smooth5(b.phase / 0.38) * smooth5((1 - b.phase) / 0.62);
  const x = Math.tanh(0.86 * b.x - 0.34 * b.y + 0.18 * (2 * air - 1) + 0.12 * b.accent);
  const y = Math.tanh(0.36 * b.x + 0.84 * b.y + 0.15 * (2 * b.jet - 1));
  b.x += 0.23 * (x - b.x);
  b.y += 0.23 * (y - b.y);
  b.accent *= 0.85;
  const swell = clamp(1.5 * b.x + 0.8 * b.y, -1, 1) * (1 - 0.59 * still);
  if (scene.copper) {
    const focus = scene.stuti ? scene.chant.entry.chakra : s.entry.chakra;
    for (let i = 0; i < 7; i++) {
      const shimmer = 1 + 0.29 * (i % 2 ? b.y : b.x) + 0.16 * swell;
      smooth(scene.copper.rings[i], (i + 1 === focus ? 1.65 : 1) * shimmer / (1 + 0.46 * i), t);
    }
  }
  if (d) {
    smooth(d.breathing.gain, 0.92 + 0.08 * swell, t);
    smooth(d.silk.frequency, d.cutoff + 380 * swell, t);
    smooth(d.sub.detune, (-8 * d.gravity + (1 + 10 * s.vortex) * swell) * (1 - still), t);
    smooth(d.floor.gain, d.floorLevel + 0.105 * still + (0.005 + 0.09 * d.gravity) * swell, t);
  }
  if (scene.lead) shapeReed(scene, s, t, clamp(0.52 + 0.38 * swell + 0.16 * b.accent, 0, 1));
  b.next = t + 0.05;
}

function degreeCents(scale, degree) {
  const n = scale.ratios.length;
  return 1200 * (Math.log2(scale.ratios[(degree % n + n) % n]) + Math.floor(degree / n));
}

// Prefer a drag on descents, a swing on climbs and a bow at a cadence.
function ornament(scene, s, note, step, degree, delta) {
  let bits = hash(note, hash(step, scene.seed));
  for (const x of [s.lineFlex, s.curvature, s.harmonicP, s.harmonicQ]) {
    bits = hash(Math.round(x * 256), bits);
  }
  if (step === Math.round(s.symOrder) - 1) return bits & 1 ? 'Vinata' : 'Karsana';
  if (!step || !delta) return bits & 1 ? 'Kampa' : 'Vinata';
  if (bits % 5 === 0) return 'kan-swar';
  if (delta < 0 && (bits & 1)) return 'Karsana';
  if (degree > 0 && delta > 0 && (bits & 2)) return 'Prenkha';
  return bits & 4 ? 'Kampa' : 'Vinata';
}

// An accelerated tempo can interrupt a gesture already in the Web Audio
// queue. Interpolate the old ramp at the new onset before replacing its tail.
function continueRamp(param, old, points, t, initial) {
  if (!old || old.end <= t) return old ? points[points.length - 1] : initial;
  const u = clamp((t - old.t) / (old.end - old.t), 0, 1) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(u));
  const held = points[i] + (points[i + 1] - points[i]) * (u - i);
  param.cancelScheduledValues(t);
  param.linearRampToValueAtTime(held, t);
  return held;
}

function phrase(scene, s) {
  const { lead: v, scale, style, breath: b } = scene;
  const note = v.note++, t = v.next;
  const degree = degreeAt(scene, s, note);
  const cents = degreeCents(scale, degree);
  const upper = degreeCents(scale, degree + 1) - cents;
  const lower = degreeCents(scale, degree - 1) - cents;
  const order = Math.round(s.symOrder), step = note % order;
  const bits = hash(step, scene.seed);
  const kind = ornament(scene, s, note, step, degree, cents - v.previous);
  const flex = s.lineFlex;
  const beat = (0.78 + (scene.seed & 255) * 0.0015) / scene.rate;
  const duration = beat * (!step ? 1.28 : (bits & 7) < 2 ? 0.58 : 1) *
    (1 - 0.24 * style.pulse - 0.14 * s.lineFlow);
  // Return timing to the downbeat instead of accumulating random offsets.
  const shift = step === order - 1 ? 0 : (0.019 * b.y + 0.008 * (2 * b.jet - 1));
  const span = duration + shift - (v.shift || 0);
  v.shift = shift;
  const glide = Math.min(0.32, style.glide *
    (0.058 + 0.122 * flex + 0.023 * Math.abs(s.curvature)) / span);
  const old = v.gesture;
  const from = continueRamp(v.pitch, old, old?.pitch, t, 0) - cents;
  const level = continueRamp(v.articulation, old, old?.level, t, 1);
  const jet = continueRamp(v.turbulence, old, old?.jet, t, 0);
  const n = Math.ceil(span * 105);
  const pitch = new Float32Array(n + 1), string = new Float32Array(n + 1);
  const gain = new Float32Array(n + 1), fm = new Float32Array(n + 1);
  const rate = 4.1 + 1.65 * flex + 0.4 * s.curvature + 1.25 * b.y;
  const depth = (kind === 'Kampa' ? 23 + 36 * flex : 5 + 13 * flex) *
    (1 + 0.4 * b.x + 0.19 * Math.abs(s.curvature));
  const attack = clamp(from, -380, 380) * (0.24 + 0.65 * flex) + 26 * s.curvature - 16;
  const grace = from > 0 ? upper : lower;
  const touch = Math.min(0.2, 0.08 / span);
  const drag = kind === 'Karsana';
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const g = drag ? smooth5((u - 0.06) / (0.2 + glide)) : smooth5(u / glide);
    const window = smooth5((u - glide) / 0.18) * smooth5((0.94 - u) / 0.19);
    const phase = 2 * Math.PI * rate * span * (u + 0.24 * b.x * u * (1 - u));
    const tremor = window * (Math.sin(phase) + 0.32 * Math.sin(2 * phase)) * 0.86845094;
    let bend = depth * tremor;
    let bow = 0;
    if (drag && g < 1) {
      bend -= 14 * Math.sin(Math.PI * g) ** 2;
    } else if (kind === 'Prenkha') {
      const swing = smooth5(1 - Math.abs(u - 0.49) / 0.20);
      const bounce = smooth5(1 - Math.abs(u - 0.76) / 0.14);
      bend += upper * ((0.48 + 0.38 * flex) * swing - 0.09 * bounce);
    } else if (kind === 'Vinata') {
      bow = smooth5((u - 0.48) / 0.24) * smooth5((0.94 - u) / 0.22);
      bend += Math.max(lower, -70) * bow;
    } else if (kind === 'kan-swar') {
      bend += grace * g * smooth5((glide + touch - u) / touch);
    }
    const onset = smooth5(u / 0.1);
    const arc = 1 + 0.095 * tremor - 0.09 * bow - (0.08 + 0.34 * v.pulse) * smooth5((u - 0.73) / 0.27);
    pitch[i] = cents + from * (1 - g) + bend;
    string[i] = attack * (1 - g) + bend;
    gain[i] = level + onset * (arc - level);
    fm[i] = jet * (1 - onset) + onset * smooth5((0.94 - u) / 0.16);
    const time = t + span * u;
    v.pitch.linearRampToValueAtTime(pitch[i], time);
    v.articulation.linearRampToValueAtTime(gain[i], time);
    v.turbulence.linearRampToValueAtTime(fm[i], time);
  }
  v.gesture = { t, end: t + span, pitch, level: gain, jet: fm };
  const crest = Math.sin(Math.PI * step / (order - 1)) ** 2;
  b.accent = step ? 0.46 + 0.42 * crest : 1;
  const length = Math.max(span + 0.07, 1.55 + 0.16 * s.recursion + 0.33 * span);
  const energy = (0.155 + 0.06 * b.accent) * (0.89 + (bits >>> 24) / 1200) * (1 + 0.08 * b.x);
  const stereo = pan(scene.ctx, 0.25 * (bits / 2147483648 - 1), v.string);
  const hz = 2 * scene.root * 2 ** (cents / 1200);
  const bend = jawariString(scene, v, stereo, t, hz, energy, length, order, span);
  bend.offset.setValueCurveAtTime(string, t, span);
  v.previous = cents;
  v.next = t + span;
}

function dew(scene, s) {
  const { ctx, lead: v, root, scale, seed } = scene;
  const t = v.dew;
  const bits = hash(v.drop++, seed);
  const hz = root * scale.ratios[bits % scale.ratios.length] * (bits & 64 ? 8 : 4);
  const stereo = pan(ctx, (bits >>> 16) / 36000 - 0.91, scene.perif);
  const strength = (0.013 + 0.029 * v.glint + 0.012 * s.sterrenbloem) *
    (0.7 + (seed >>> 8 & 255) / 450);
  const env = envelope(ctx, stereo, t, strength, 0.017, 2.9);
  const carrier = tone(scene, hz, t, env, 2.92);
  const index = s.lineStyle === 'hexapool' ? 0.64 : 0.085 + 0.13 * s.caustics;
  const fm = envelope(ctx, carrier.frequency, t, hz * index, 0.006, 0.58);
  tone(scene, hz * 1.4142, t, fm, 0.6);
  tone(scene, hz * 2.007, t, envelope(ctx, stereo, t, strength * 0.18, 0.008, 1.32), 1.34);
  v.dew += (1.16 + (bits & 255) / 180) / ((0.4 + v.glint) * scene.rate);
}

// One phase-locked stone core, with seven lightly stretched copper modes.
// Tanpura already owns Sa and its sub-octave. Reinforce its floor in neuralBreath.
function copperHalo(scene) {
  const { ctx, root, start, bus, perif } = scene;
  const halo = gain(ctx, 0, perif);
  const core = scene.drone ? null : gain(ctx, 0, bus);
  if (core) {
    const stone = wave(ctx, [0.86, 1, 0.065, 0.13, 0.02, 0.04], true);
    tone(scene, root / 2, start, core, Infinity, stone);
  }
  const rings = [];
  for (let i = 0; i < 7; i++) {
    const level = gain(ctx, 0, pan(ctx, 0.38 * Math.sin(i * 2.4), halo));
    tone(scene, root * (i + 2) + 0.014 * i * i, start, level);
    rings.push(level.gain);
  }
  return { core: core?.gain, halo: halo.gain, rings, drop: start + 3.8, count: 0 };
}

// First three resonances from Vak's PLACES, in Hz. Interpolate in log
// frequency as the tongue moves. Keep a little direct glottal energy.
const VOWELS = {
  a: [720, 1050, 2320], i: [310, 2290, 3010], o: [480, 1240, 2050],
  e: [390, 1850, 2790], u: [290, 780, 2210]
};
const GLOTTIS = [1, 0.68, 0.39, 0.29, 0.20, 0.14, 0.10, 0.08];
for (let k = 9; k <= 24; k++) GLOTTIS.push(0.10 * (9 / k) ** 1.8);

function vak(scene, entry, t, span, out) {
  const { ctx, root, breath } = scene;
  const { vowels, shruti, dhyana, bhairavi } = entry;
  const syllable = span * 0.91 / vowels.length;
  const length = syllable * vowels.length;
  const voice = gain(ctx, 0, out);
  const tract = gain(ctx, 1);
  tract.connect(gain(ctx, 0.13, voice));
  const first = VOWELS[vowels[0]];
  const sutra = SUTRA[entry.chakra - 1];
  for (let k = 0; k < 3; k++) {
    const bandwidth = 105 + 48 * k + 32 * sutra[2];
    const band = filter(ctx, 'bandpass', first[k], first[k] / bandwidth);
    tract.connect(band).connect(gain(ctx, [1.32, 1.06, 0.76 + 0.35 * sutra[3]][k], voice));
    for (let j = 0; j < vowels.length; j++) {
      const f = VOWELS[vowels[j]][k];
      const onset = t + j * syllable;
      const q = f / bandwidth;
      if (j) {
        const end = onset + Math.min(0.135, syllable * (0.18 + 0.16 * sutra[1]));
        band.frequency.exponentialRampToValueAtTime(f, end);
        band.Q.linearRampToValueAtTime(q, end);
      }
      band.frequency.setValueAtTime(f, onset + syllable);
      band.Q.setValueAtTime(q, onset + syllable);
    }
  }
  const air = breathNoise(scene);
  air.connect(filter(ctx, 'bandpass', 1610, 0.85)).connect(gain(ctx, 0.042 + 0.052 * sutra[4], tract));
  play(scene, air, t, null, length + 0.02);
  const hz = root * SHRUTIS_22[shruti];
  const reed = tone(scene, hz, t, tract, length + 0.02, scene.glottis);
  scene.chant.sources.push(air, reed);
  // Karsana draws into pitch, Kampa trembles inside each syllable and
  // Prenkha swings toward the following shruti before settling on Sa or its degree.
  const upper = 1200 * Math.log2((SHRUTIS_22[shruti + 1] || 2) / SHRUTIS_22[shruti]);
  const points = Math.ceil(100 * length);
  const pitch = new Float32Array(points + 1);
  const level = new Float32Array(points + 1);
  for (let i = 0; i <= points; i++) {
    const age = length * i / points;
    const u = age / length;
    const phase = age / syllable;
    const v = phase - Math.floor(phase);
    const draw = 1 - smooth5(age / (0.16 + 0.11 * dhyana));
    const tremor = Math.sin(2 * Math.PI * age * (4.65 + 0.48 * breath.y));
    const swing = smooth5(1 - Math.abs(u - 0.62) / 0.15);
    pitch[i] = -(42 + 32 * sutra[0]) * draw + 0.64 * upper * swing +
      (8 + 10 * bhairavi) * tremor * smooth5(v / 0.35) * smooth5((1 - v) / 0.29);
    const arc = smooth5(age / 0.14) * smooth5((length - age) / 0.24);
    level[i] = arc * (0.67 + 0.33 * Math.sin(Math.PI * v) ** 2) * (0.8 + 0.2 * bhairavi);
  }
  reed.detune.setValueCurveAtTime(pitch, t, length);
  voice.gain.setValueCurveAtTime(level, t, length);
}

function membrane(scene, t, out, weight) {
  const { ctx, root } = scene;
  const body = filter(ctx, 'lowpass', 460, -4);
  body.connect(out);
  for (let i = 0; i < 2; i++) {
    const hz = root * (i ? 1.5 : 0.75);
    const length = i ? 0.36 : 0.74;
    const env = envelope(ctx, body, t, weight * (i ? 0.021 : 0.084), i ? 0.013 : 0.022, length);
    const skin = tone(scene, hz, t, env, length + 0.01);
    scene.chant.sources.push(skin);
    if (i) skin.type = 'triangle';
    skin.frequency.setValueAtTime(hz * (i ? 1.17 : 1.36), t);
    skin.frequency.exponentialRampToValueAtTime(hz, t + 0.105);
  }
}

function invocation(scene, entry, t, manual = false) {
  const { ctx, root, chant: c } = scene;
  if (c.gate) {
    fade(c.gate.gain, 0, t, 0.085);
    // Cancel the second pulse and long vowel tails on rapid manual skips.
    for (const source of c.sources) if (scene.sources.has(source)) source.stop(t + 0.1);
    c.sources.length = 0;
  }
  const gate = c.gate = gain(ctx, 1);
  const span = (entry.isAnchor ? 5.7 : 4.65) * (1 + 0.12 * entry.dhyana) / Math.sqrt(scene.rate);
  gate.connect(c.voice);
  vak(scene, entry, t + 0.065, span, gate);
  membrane(scene, t, gate, 1);
  membrane(scene, t + span * 0.53, gate, 0.56);
  const bell = gain(ctx, 1, c.bells);
  if (c.bell) fade(c.bell.gain, 0, t, manual ? 0.12 : 0.48);
  c.bell = bell;
  ring(scene, t, root * (entry.isAnchor ? 2 : 3), BRONZE, 0.56, -0.18, manual ? 0.19 : 0.27, bell);
  ring(scene, t + 0.19, root * SHRUTIS_22[20] * 4, BRONZE, 0.38, 0.34,
    entry.step === 23 ? 0.115 : 0.046 * entry.bhairavi, bell);
  c.previous = c.entry;
  c.entry = entry;
  c.onset = manual ? ctx.currentTime : t;
  c.next = t + span;
  scene.breath.accent = entry.bhairavi;
}

function tuneLinga(scene, s, now) {
  const { ctx, still, fire } = scene;
  if (still && !scene.copper) scene.copper = copperHalo(scene);
  if (scene.copper) {
    if (scene.copper.core) smooth(scene.copper.core, 0.172 * still * s.wSefirot, now);
    smooth(scene.copper.halo, 0.031 * still, now);
  }
  if (fire && !scene.chant) {
    scene.glottis = wave(ctx, GLOTTIS);
    scene.chant = { voice: gain(ctx, 0, scene.bus), bells: gain(ctx, 0, scene.perif), sources: [],
      entry: scene.stuti ? scene.initialEntry : s.entry, next: Math.max(scene.start, now + 0.015) };
  }
  const c = scene.chant;
  if (c) {
    if (!scene.stuti && (c.entry !== s.entry || !c.enabled)) c.next = Math.max(scene.start, now + 0.03);
    c.enabled = fire > 0;
    smooth(c.voice.gain, fire * s.wYantra * (scene.stuti ? 0.86 : 0.49), now);
    smooth(c.bells.gain, fire * (scene.stuti ? 1 : 0.6), now);
  }
}

function scheduleLinga(scene, s, now, horizon) {
  const c = scene.chant;
  if (c?.enabled && c.next < horizon) {
    const entry = scene.stuti ? (c.gate ? STUTI[(c.entry.step + 1) % STUTI_CYCLE_LENGTH] : c.entry) : s.entry;
    invocation(scene, entry, Math.max(c.next, now + 0.008));
  }
  const copper = scene.copper;
  if (scene.silence && copper.drop < horizon) {
    const bits = hash(copper.count++, scene.seed);
    const ratios = scene.scale.ratios;
    ring(scene, Math.max(copper.drop, now + 0.01), scene.root * 4 * ratios[bits % ratios.length],
      CRYSTAL, 0.38, (bits & 255) / 160 - 0.8, 0.115);
    copper.drop = now + 12 + (bits >>> 16) / 5500;
  }
}

function startScene(session, preset, scale, shape, duration) {
  const { ctx, output } = session;
  const now = ctx.currentTime;
  const start = now + 0.015;
  const full = preset === 'full-nada';
  const stuti = preset === 'bhairavi-stuti';
  const silence = preset === 'dhyanalinga';
  const bus = gain(ctx, 0, output.input);
  const field = pan(ctx, 0, bus);
  const tilt = filter(ctx, 'lowpass', 4800, -4);
  const color = filter(ctx, 'highshelf', 1610, 1);
  tilt.connect(color).connect(field);
  const scene = {
    ctx, start, scale, output, sources: new Set(), bus: tilt, field, gate: bus, color,
    silence, stuti, linga: shape.linga,
    initialEntry: stuti && session.scene?.stuti ? session.scene.chant.entry : STUTI[0],
    seed: shape.seed, path: contour(shape), perif: gain(ctx, 0, tilt),
    breath: { x: 0.12, y: -0.18, next: start, accent: 0, phase: shape.seed / 4294967296,
      pace: (shape.seed & 255) / 256, jet: 0, step: 0.25 + 0.5 * (((shape.seed + 1) * 0.61803398875) % 1) },
    root: silence || stuti || shape.linga ? 136.1 :
      shape.worldId || shape.customA || shape.customB ? ROOTS[shape.key % ROOTS.length] : scale.defaultHz,
    full, rate: 1, revision: -1, lastNudge: -Infinity,
    nextBell: full || preset === 'sacred-bowls' ? start + (full ? 1.7 : 0.08) : Infinity,
    voices: new Array(12), cursor: 0, step: 0, phase: 0, lastTouch: -Infinity
  };
  const motion = gain(ctx, 0, field.pan);
  const sweep = gain(ctx, 0, tilt.frequency);
  const tide = tone(scene, 0.1, start, motion);
  tide.connect(sweep);
  scene.tide = tide;
  scene.motion = motion;
  scene.sweep = sweep;
  if (preset === 'tanpura' || full || stuti) scene.drone = tanpura(scene);
  if (preset === 'chimera' || full) scene.pad = chimera(scene);
  if (full) scene.lead = been(scene);
  if (session.scene) {
    const old = session.scene;
    fade(old.gate.gain, 0, now, duration);
    for (const source of old.sources) source.stop(now + duration + 0.02);
  }
  fade(bus.gain, full ? 0.73 : 1, now, duration);
  session.scene = scene;
}

function sculpt(scene, settings, s, now) {
  const fluid = s.fluidMode && s.fluidMode !== 'uit' ? hash(s.fluidMode) / 4294967296 : 0;
  const liquid = s.fluidMode === 'uit' ? 0 : (0.82 * s.fluidStrength + 0.18 * fluid);
  const styleId = s.lineStyle === 'nalicht' && s.linga ? s.linga : s.lineStyle;
  const style = scene.style = Object.hasOwn(STYLES, styleId) ? STYLES[styleId] : STYLES.nalicht;
  const still = scene.still = scene.silence ? 0.82 + 0.18 * s.still : s.still;
  const fire = scene.fire = scene.stuti ? 0.78 + 0.22 * s.fire : s.fire;
  const angle = (s.goldenAngle - 110) / 50;
  const speed = Math.sqrt(s.tempo) * (0.78 + 0.22 * s.primeClock) * (0.88 + 0.22 * angle);
  const rate = clamp(speed * (1 - 0.29 * still), 0.28, 2.15);
  // Preserve the fraction of a beat still to play on tempo changes.
  const stretch = scene.rate / rate;
  if (scene.revision >= 0 && stretch !== 1) {
    if (scene.drone) scene.drone.next = now + (scene.drone.next - now) * stretch;
    if (scene.lead) scene.lead.next = now + (scene.lead.next - now) * stretch;
    scene.nextBell = now + (scene.nextBell - now) * stretch;
  }
  scene.rate = rate;
  scene.revision = s.revision;
  const metal = s.metalMode === 'uit' ? s.linga : s.metalMode;
  scene.metal = metal === 'dhyanalinga' ? BOWL :
    metal === 'smederij' || metal === 'bronze' || lingaId(metal) ? BRONZE :
    metal === 'damast' || metal === 'bismut' ? GONG :
    Object.hasOwn(ALLOYS, metal) ? CRYSTAL : null;
  scene.bellLevel = scene.full ? 0.34 + 0.32 * s.metalAmt + (scene.seed & 127) / 490 : 1;
  smooth(scene.perif.gain, s.wPerif, now);
  smooth(scene.field.pan, 0.58 * Math.sin(s.yaw + s.torsie * Math.PI / 720), now);
  smooth(scene.tide.frequency, 0.053 + 0.05 * angle + 0.13 * fluid +
    0.14 * s.fluidVorticity / 50 + 0.11 * s.hyperW, now);
  smooth(scene.motion.gain, 0.025 + 0.21 * liquid + 0.09 * s.hyperW + 0.08 * s.vortex, now);
  smooth(scene.sweep.gain, 90 + 650 * liquid + 540 * s.fluidRefract, now);
  const cutoff = 3450 + 970 * s.pitch + 490 * s.curvature + 1400 * style.light +
    610 * s.dispersie + 310 * Math.cos(s.yaw) + 540 * (1 - s.dimAlpha);
  smooth(scene.bus.frequency, still ? Math.max(1500, cutoff * (1 - 0.45 * still) + 570 * fire) : cutoff + 570 * fire, now);
  smooth(scene.color.gain, 2.6 * fire - 5.2 * still, now);
  space(scene.output, s, settings.reverb, liquid, now, still);
  tuneLinga(scene, s, now);
  if (scene.drone) tuneDrone(scene, s, settings.jawari, now);
  if (scene.pad) tunePad(scene, s, liquid, now);
  if (scene.lead) tuneLead(scene, s, settings.jawari, liquid, now);
}

function schedule(scene, settings, shape) {
  const now = scene.ctx.currentTime;
  const horizon = now + 0.16;
  if (scene.revision !== shape.revision) sculpt(scene, settings, shape, now);
  scheduleLinga(scene, shape, now, horizon);
  const d = scene.drone;
  // A throttled tab must never replay a backlog of missed attacks.
  if (d && d.next < now) {
    d.next = now + 0.015;
    d.string = 0;
  }
  const v = scene.lead;
  if (v) {
    if (v.next < now) v.next = now + 0.015;
    if (v.dew < now) v.dew = now + 0.015;
    if (v.dew < horizon) dew(scene, shape);
  }
  if (d || scene.copper || scene.chant) {
    const b = scene.breath;
    if (b.next < now) b.next = now;
    // Interleave control frames and attacks on the audio clock, independent
    // of display frame rate and timer jitter.
    while (true) {
      const t = Math.min(b.next, d ? d.next : Infinity, v ? v.next : Infinity);
      if (t >= horizon) break;
      if (d && t === d.next) pluck(scene, d);
      if (v && t === v.next) phrase(scene, shape);
      if (t === b.next) neuralBreath(scene, shape, t);
    }
  }
  if (scene.nextBell < now) scene.nextBell = now + 0.015;
  if (scene.nextBell < horizon) kala(scene, shape);
  if (scene.pad) orbit(scene, shape, now);
}

function releaseStream(stream) {
  if (stream) for (const track of stream.getTracks()) track.stop();
}

async function closeSession(session) {
  if (!session) return;
  const { ctx, stream, mic, output } = session;
  clearInterval(session.timer);
  if (mic) mic.disconnect();
  releaseStream(stream);
  if (output && ctx.state === 'running') {
    const end = ctx.currentTime + FADE;
    fade(output.master, 0, ctx.currentTime, FADE);
    // Let the audio clock finish the ramp, including a final render quantum.
    await new Promise(resolve => {
      const deadline = Date.now() + 750;
      function check() {
        if (ctx.state !== 'running' || ctx.currentTime >= end + 0.01 || Date.now() >= deadline) resolve();
        else setTimeout(check, 16);
      }
      setTimeout(check, FADE * 1000);
    });
  }
  if (session.scene) for (const source of session.scene.sources) source.stop();
  if (ctx.state !== 'closed') await ctx.close().catch(() => {});
}

async function resume(ctx) {
  if (ctx.state === 'running') return;
  // Autoplay restrictions can leave resume() pending indefinitely.
  let timer;
  try {
    await Promise.race([ctx.resume(), new Promise(resolve => { timer = setTimeout(resolve, 1800); })]);
  } finally {
    clearTimeout(timer);
  }
  if (ctx.state !== 'running') throw new Error('Start audio from a user gesture.');
}

function band(bytes, lo, hi) {
  let power = 0;
  for (let i = lo; i < hi; i++) power += bytes[i] * bytes[i];
  return Math.sqrt(power / Math.max(1, hi - lo)) / 255;
}

export function createNadaAudio() {
  const settings = { preset: 'uit', volume: 0.55, raga: 'auto', jawari: 0.58, reverb: 0.52, coupling: 0.65 };
  const shape = {
    worldId: '', cat: '', customA: null, customB: null, secondForm: 'geen',
    mixMode: 'superpositie', lineStyle: 'nalicht', fluidMode: '', metalMode: 'uit',
    revision: 0, key: hash(''), seed: hash(''),
    mixWeight: 0.5, symOrder: 6, phi: 1.618,
    curvature: 0, dimAlpha: 1, harmonicP: 3,
    harmonicQ: 2, recursion: 1, goldenAngle: 137.508,
    primeClock: 1, tempo: 1, yaw: 0, pitch: 0,
    zoom: 1, relief: 1, dof: 0.28,
    hyperW: 0, lineWidth: 1, lineFlex: 0,
    lineGrain: 0, lineFlow: 0, fluidStrength: 0,
    fluidVorticity: 0, fluidRefract: 0, metalAmt: 0,
    metalRough: 0.28, nalicht: 0, echos: 0,
    gloed: 0.58, zwaarte: 0, vortex: 0,
    dispersie: 0, iridescentie: 0, caustics: 0,
    klank: 0, caleidoscoop: 0, inversie: 0,
    torsie: 0, sterrenbloem: 0, neuralAmt: 0.65,
    wSefirot: 1, wYantra: 1, wPerif: 1,
    wHorizon: 1, dhyanaAmt: 0, bhairaviAmt: 0, still: 0, fire: 0, linga: '',
  };
  let resolved = resolveStutiForContext(shape);
  shape.entry = STUTI[resolved.index - 1];
  let scale = BHIMPALASI;
  let flowing = false;
  let session = null, pending = null, destroyed = false;
  let closing = Promise.resolve();
  let baseline = 0, lastTime = -1;
  let primeMeter = false, recovering = null;
  const bins = new Uint8Array(FFT / 2);
  const samples = new Float32Array(FFT);
  const meter = {
    active: false, preset: 'uit', raga: scale.id, ragaName: scale.name,
    rms: 0, bass: 0, mid: 0, high: 0, pulse: 0, coupling: settings.coupling, micError: null,
    stutiStep: 0, stutiLine: '', stutiShort: '', stutiMeaning: '', stutiChakra: 1
  };

  function resetMeter() {
    meter.active = false;
    meter.rms = meter.bass = meter.mid = meter.high = meter.pulse = baseline = 0;
    lastTime = -1;
  }

  function liveEntry() {
    const scene = session?.scene;
    if (!scene?.stuti) return shape.entry;
    const c = scene.chant;
    return scene.ctx.currentTime < c.onset ? c.previous : c.entry;
  }

  function getTelemetry() {
    const entry = liveEntry();
    meter.stutiStep = entry.step;
    meter.stutiLine = entry.line;
    meter.stutiShort = entry.short;
    meter.stutiMeaning = entry.meaning;
    meter.stutiChakra = entry.chakra;
    meter.preset = settings.preset;
    meter.raga = scale.id;
    meter.ragaName = scale.name;
    meter.coupling = settings.coupling;
    meter.playbackState = session?.ctx.state ?? 'closed';
    if (!session || settings.preset === 'uit' || meter.playbackState !== 'running') {
      if (meter.playbackState === 'suspended' || meter.playbackState === 'interrupted') {
        meter.active = false;
        return meter;
      }
      resetMeter();
      return meter;
    }
    const now = session.ctx.currentTime;
    if (now === lastTime) return meter;
    const dt = lastTime < 0 ? 1 / 60 : Math.min(0.2, now - lastTime);
    lastTime = now;
    meter.active = true;
    const analyser = session.analyser;
    analyser.getByteFrequencyData(bins);
    analyser.getFloatTimeDomainData(samples);
    let sum = 0, energy = 0;
    for (let i = 0; i < FFT; i++) {
      const s = Number.isFinite(samples[i]) ? samples[i] : 0;
      sum += s;
      energy += s * s;
    }
    meter.rms = Math.min(1, Math.sqrt(Math.max(0, energy / FFT - (sum / FFT) ** 2)));
    const step = FFT / session.ctx.sampleRate;
    const low = Math.ceil(250 * step), high = Math.ceil(2000 * step);
    meter.bass = band(bins, 1, low);
    meter.mid = band(bins, low, high);
    meter.high = band(bins, high, Math.min(bins.length, Math.ceil(12000 * step)));
    const power = meter.rms * 3 + meter.bass * 0.55 + meter.mid * 0.3;
    if (primeMeter) {
      baseline = power;
      meter.pulse = 0;
      primeMeter = false;
    }
    baseline += (power - baseline) * (1 - Math.exp(-dt / 0.65));
    meter.pulse = Math.min(1, Math.max((power - baseline) * 2.8, meter.pulse * Math.exp(-dt / 0.24)));
    return meter;
  }

  async function resumePlayback() {
    const current = session;
    if (!current || settings.preset === 'uit') return;
    primeMeter = true;
    lastTime = -1;
    if (current.ctx.state === 'running' || current.ctx.state === 'closed' || recovering === current) return;
    recovering = current;
    try { await resume(current.ctx); } catch { /* a later user gesture can resume playback */ }
    finally { if (recovering === current) recovering = null; }
  }

  function autoScale(preset = settings.preset) {
    if (preset === 'bhairavi-stuti') return BHAIRAV;
    if (shape.bhairaviAmt > 0.65) return shape.linga !== 'linga-bhairavi' &&
      (THRESHOLD.test(shape.worldId) || THRESHOLD.test(shape.cat)) ? MARWA : BHAIRAV;
    if (preset === 'dhyanalinga') return MALKAUNS;
    if (shape.linga) return worldRaga(shape.linga, shape.cat, flowing);
    if (shape.customA || shape.customB || shape.worldId.startsWith('yantra-')) {
      return NADA_RAGAS[(shape.seed >>> 8) % NADA_RAGAS.length];
    }
    return worldRaga(shape.worldId, shape.cat, flowing);
  }

  function colorMic() {
    // Color the analysis bands only. Never route a live microphone to speakers.
    const now = session.ctx.currentTime;
    smooth(session.low.gain, 5 * shape.still, now);
    smooth(session.high.gain, 3 * shape.fire - 5 * shape.still, now);
    smooth(session.presence.gain, 4 * shape.fire, now);
  }

  function updateContext(context) {
    if (!context || destroyed) return;
    const wasFiery = shape.bhairaviAmt > 0.65;
    const oldLinga = shape.linga;
    readMath(shape, context);
    readCamera(shape, context);
    readSurface(shape, context);
    readOptics(shape, context);
    readLayers(shape, context);
    let identity = false;
    for (let i = 0; i < SELECTORS.length; i++) {
      const key = SELECTORS[i];
      const value = key === 'secondForm' && context[key] === null ? 'geen' : context[key];
      if (typeof value !== 'string' || value === shape[key]) continue;
      shape[key] = value;
      if (key === 'worldId' || key === 'cat') identity = true;
    }
    for (let i = 0; i < SLOTS.length; i++) {
      const key = SLOTS[i], value = context[key];
      if (value === shape[key] || (value !== null && typeof value !== 'string' && !Number.isFinite(value))) continue;
      shape[key] = value;
      identity = true;
    }
    shape.linga = lingaId(shape.worldId) || lingaId(shape.lineStyle) || lingaId(shape.metalMode) ||
      lingaId(shape.fluidMode) || lingaId(shape.cat);
    const union = shape.linga === 'dhyana-bhairavi-sangam';
    const stone = union ? 0.52 : shape.linga === 'dhyanalinga' ? 0.68 : 0;
    const flame = union ? 0.48 : shape.linga === 'linga-bhairavi' ? 0.72 : 0;
    shape.still = stone + (1 - stone) * shape.dhyanaAmt;
    shape.fire = flame + (1 - flame) * shape.bhairaviAmt;
    const entry = resolveStutiForContext(shape);
    // A manual whisper lasts until the semantic context chooses another name.
    if (resolved !== entry) {
      resolved = entry;
      shape.entry = STUTI[entry.index - 1];
    }
    if (session?.mic) colorMic();
    shape.revision++;
    const wet = shape.fluidMode !== 'uit' && shape.fluidStrength > (flowing ? 0.55 : 0.78);
    if (!identity && flowing === wet && oldLinga === shape.linga && wasFiery === (shape.bhairaviAmt > 0.65)) return;
    if (identity) {
      shape.key = fingerprint(shape);
      shape.seed = shape.cat ? hash(shape.cat, shape.key) : shape.key;
    }
    flowing = wet;
    if (settings.raga === 'auto') scale = autoScale();
  }

  function setRaga(id) {
    const next = id === 'auto' ? autoScale() : NADA_RAGAS.find(r => r.id === id);
    if (next) {
      settings.raga = id;
      scale = next;
    }
  }

  function setVolume(value) {
    settings.volume = unit(value, settings.volume);
    if (session?.output) session.output.volume.setTargetAtTime(settings.volume, session.ctx.currentTime, 0.12);
  }

  function setReverb(value) {
    settings.reverb = unit(value, settings.reverb);
    shape.revision++;
  }

  function strike(normX, normY, intensity = 0.6) {
    const scene = session?.scene;
    if (!scene || session.ctx.state !== 'running') return;
    const now = session.ctx.currentTime;
    const strength = unit(intensity, 0.6);
    if (!strength || now - scene.lastTouch < 0.055) return;
    scene.lastTouch = now;
    const x = unit(normX, 0.5), y = unit(normY, 0.5);
    const ratios = scene.scale.ratios;
    const degree = Math.min(ratios.length - 1, Math.floor(x * ratios.length));
    const register = y < 0.27 ? 4 : y < 0.72 ? 2 : 1;
    ring(scene, now + 0.008, scene.root * ratios[degree] * register,
         y < 0.32 ? CRYSTAL : BOWL, 1 - y, 2 * x - 1, strength);
  }

  function nudge(paramHint, delta = 0.5) {
    const scene = session?.scene;
    if (!scene || session.ctx.state !== 'running' || !Number.isFinite(delta) || !delta) return;
    const now = scene.ctx.currentTime;
    if (now - scene.lastNudge < 0.14) return;
    scene.lastNudge = now;
    const bits = hash(typeof paramHint === 'string' ? paramHint : '', scene.seed);
    const ratios = scene.scale.ratios;
    const hz = scene.root * ratios[bits % ratios.length] * (delta > 0 ? 4 : 2);
    ring(scene, now + 0.008, hz, CRYSTAL, 0.44, delta > 0 ? 0.45 : -0.45,
      0.055 + 0.15 * Math.min(1, Math.abs(delta)));
  }

  function advanceStuti() {
    if (destroyed) return;
    const current = liveEntry();
    const next = STUTI[current.isAnchor ? 0 : (current.step + 1) % STUTI_NAMES.length];
    const scene = session?.scene;
    if (!scene?.stuti) {
      shape.entry = next;
      shape.revision++;
    }
    if (scene && scene.ctx.state === 'running') {
      const t = scene.ctx.currentTime + 0.012;
      if (scene.chant?.enabled) invocation(scene, next, t, true);
      else ring(scene, t, scene.root * SHRUTIS_22[next.shruti] * 2, BRONZE, 0.42, 0, 0.19);
    }
  }

  function tick() {
    if (!session?.scene || session.ctx.state !== 'running') return;
    if (session.scene.scale !== scale || session.scene.seed !== shape.seed || session.scene.linga !== shape.linga) {
      startScene(session, settings.preset, scale, shape, 0.38);
    }
    schedule(session.scene, settings, shape);
  }

  function detach() {
    const previous = session;
    session = null;
    settings.preset = 'uit';
    if (settings.raga === 'auto') scale = autoScale();
    resetMeter();
    if (previous) closing = Promise.all([closing, closeSession(previous)]).then(() => {});
    return closing;
  }

  async function activate(id, request) {
    const microphone = id === 'mic';
    let stream;
    try {
      if (!session) {
        const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Context) throw new Error('Web Audio is unavailable.');
        const ctx = new Context();
        session = { ctx };
        session.analyser = ctx.createAnalyser();
        session.analyser.fftSize = FFT;
        session.analyser.smoothingTimeConstant = 0.64;
        session.analyser.maxDecibels = -18;
      }
      const current = session;
      const { ctx, analyser } = current;
      await resume(ctx);
      if (request !== pending) return;
      if (microphone && !current.mic) {
        const devices = globalThis.navigator?.mediaDevices;
        if (!devices?.getUserMedia) throw new Error('Microphone input requires a secure browser context.');
        stream = await devices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
        });
        if (request !== pending) {
          releaseStream(stream);
          return;
        }
        current.stream = stream;
        current.mic = ctx.createMediaStreamSource(stream);
        // This analyser is a terminal node. No speaker path exists in mic mode.
        current.low = filter(ctx, 'lowshelf', 220, 1);
        current.high = filter(ctx, 'highshelf', 1900, 1);
        current.presence = filter(ctx, 'peaking', 1250, 1.2);
        current.mic.connect(current.low).connect(current.presence).connect(current.high).connect(analyser);
        colorMic();
        for (const track of stream.getAudioTracks()) {
          track.onended = () => {
            if (session === current) {
              stop();
              meter.micError = 'Microphone input ended.';
            }
          };
        }
      } else if (!microphone) {
        if (!current.output) {
          const limiter = await makeLimiter(ctx);
          if (request !== pending) return;
          current.output = outputGraph(ctx, limiter, analyser, settings);
        }
        if (settings.raga === 'auto') scale = autoScale(id);
        if (settings.preset !== id || !current.scene) startScene(current, id, scale, shape, FADE);
        if (!current.timer) current.timer = setInterval(tick, 50);
      }
      settings.preset = id;
      tick();
      return { ok: true, preset: id };
    } catch (reason) {
      if (request !== pending) return;
      const error = microphone && reason?.name === 'NotAllowedError'
        ? 'Microphone permission denied.'
        : microphone ? 'Microphone input is unavailable.' : 'Audio unavailable. Try again from a user gesture.';
      if (microphone) meter.micError = error;
      detach();
      return { ok: false, preset: 'uit', error };
    }
  }

  function cancelRequest() {
    if (pending) {
      pending.cancel({ ok: false, preset: settings.preset, error: 'Superseded by a newer request.' });
      pending = null;
    }
  }

  function stop() {
    cancelRequest();
    meter.micError = null;
    return detach();
  }

  async function setPreset(id) {
    if (id === 'uit') {
      await stop();
      return { ok: true, preset: 'uit' };
    }
    if (destroyed || !NADA_PRESETS.some(p => p.id === id)) {
      return { ok: false, preset: settings.preset, error: destroyed ? 'Audio engine destroyed.' : 'Unknown preset.' };
    }
    cancelRequest();
    meter.micError = null;
    if (session && (settings.preset === 'uit' || (id === 'mic') !== (settings.preset === 'mic'))) detach();
    const request = {};
    pending = request;
    const cancelled = new Promise(resolve => { request.cancel = resolve; });
    const result = await Promise.race([cancelled, activate(id, request)]);
    if (pending === request) pending = null;
    return result;
  }

  function destroy() {
    destroyed = true;
    return stop();
  }

  return {
    setPreset, setVolume, setRaga, setReverb,
    setJawari(v) { settings.jawari = unit(v, settings.jawari); shape.revision++; },
    setCoupling(v) { settings.coupling = unit(v, settings.coupling); },
    updateContext, strike, nudge, advanceStuti, getTelemetry, resumePlayback,
    getState() { return { ...settings }; },
    stop, destroy
  };
}
