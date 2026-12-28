// music-reactor.js
// Deep Algorithmic System-Audio & Music Information Retrieval (MIR) Reactor for Yantra Nalicht.
// Captures uncompressed desktop / browser-tab audio via getDisplayMedia (dropping the dummy video
// track immediately) or microphone / line-in via getUserMedia, and extracts real-time 60fps:
//   - 6 calibrated logarithmic psychoacoustic frequency bands (sub, bass, lowMid, mid, presence, air)
//   - Adaptive AGC dynamic-range normalization (quiet ambient & loud club tracks both stay vivid)
//   - Multi-band positive half-wave spectral flux & adaptive kick / snare / melodic onset detection
//   - Real-time Inter-Onset-Interval (IOI) BPM tracker + phase-locked beat / bar / phrase oscillator
//   - 12-bin musical Chromagram (C..B) + dominant pitch + Harmonic Change Detection Function (HCDF)
//   - Spectral Centroid (brightness), Spectral Flatness (tonal vs percussive)
//   - Section state machine (still / breakdown / buildup / groove / drop) with dropPulse triggers

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// Frame-rate independent one-pole coefficient for a time constant in seconds
const ease = (dt, tau) => 1 - Math.exp(-dt / tau);
// Linear up to 0.7, then a tanh shoulder: loud material keeps moving instead of sticking at 1.0
const softKnee = (v) => (!(v > 0) ? 0 : v < 0.7 ? v : 0.7 + 0.3 * Math.tanh((v - 0.7) / 0.3));
// Movement-aware follower: small wander glides (no shimmer), a real step snaps through (crisp transient)
const glide = (prev, goal, dt, upSlow, upFast, downSlow, downFast) => {
  const d = goal - prev;
  const s = smoothstep(0.06, 0.34, Math.abs(d));
  return prev + d * ease(dt, d > 0 ? lerp(upSlow, upFast, s) : lerp(downSlow, downFast, s));
};

// Analysis runs at most ~90 times a second, so 120/144/240 Hz displays see the same flux as 60 Hz
const MIN_HOP = 0.0105;
const BAND_FLOORS = { sub: 0.24, bass: 0.24, lowMid: 0.22, mid: 0.20, presence: 0.17, air: 0.14 };
// How long a new section must persist before it is announced (a drop is always immediate)
const SECTION_DWELL = { still: 0.8, breakdown: 0.55, buildup: 0.5, groove: 0.35 };

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function demoTempo(value) {
  const n = Number(value);
  return value == null || value === '' || !Number.isFinite(n) ? 124 : clamp(n, 72, 168);
}

// Flat slopes on both sides of the beat seam. The onset itself stays punctual.
function beatWave(phase) {
  const crest = .5 + .5 * Math.cos(TAU * phase);
  return crest * crest * crest;
}

export function createMusicReactor({ bpm: initialBpm } = {}) {
  let demoBpm = demoTempo(initialBpm), demoBeats = 0;
  let ctx = null;
  let analyser = null;
  let sourceNode = null;
  let silentGain = null;
  let sinkAudio = null;
  let stream = null;
  let bridgeWs = null;
  let bridgeRmsRaw = 0;
  let bridgeFlags = 0;
  let bridgeDevice = '';
  let bridgeNote = '';
  let bridgeExclusive = false;
  let bridgeLastFrameMs = -1;
  let silentSec = 0;
  let everHeardSignal = false;
  let liveLabel = '';
  let active = false;
  let sourceKind = 'off'; // 'off' | 'bridge' | 'system' | 'mic' | 'demo'
  let sensitivity = 0.82;
  let statusText = 'Idle. Connect Tidal Bridge, System Audio, or Line-In to drive every world.';

  let freqData = null;
  let timeData = null;
  let prevMag = null;
  let sampleRate = 48000;
  let binHz = 48000 / 2048;

  // Rolling flux history for adaptive kick & snare onset thresholds
  const FLUX_HIST = 44;
  const lowFluxBuf = new Float32Array(FLUX_HIST);
  const midFluxBuf = new Float32Array(FLUX_HIST);
  const highFluxBuf = new Float32Array(FLUX_HIST);
  let fluxCursor = 0;
  let fluxSmooth = 0;
  let rmsSmooth = 0;

  // Capture bookkeeping: a newer start() or stop() makes any pending permission prompt stale
  let startReq = 0;
  let hopAcc = 0;
  let primeHops = 0;
  let liveSec = 0;
  let lastHopMs = -1;
  let lastResumeMs = -5000;
  let resumingContext = null;

  // Rolling onset timestamps for IOI BPM estimation
  const onsetTimes = [];
  let lastKickMs = -1000;
  let lastSnareMs = -1000;
  let lastMelodicMs = -1000;
  let lastDropMs = -5000;
  let lastKickGap = 0;
  let lastKickStrength = 0;
  let rhythm = 0;      // 0 = free-flowing (alap, ambient), 1 = a steady pulse has been confirmed
  let lowTrail = 0;    // low end about 120 ms ago, the backdrop a kick must rise above
  let lowBody = 0;     // low end over about a third of a second
  let lowRef = 0;      // the fullest low end heard recently
  let lull = 0;        // tension that builds while the low end is withheld, released by a drop
  let bpm = 118;
  let bpmConfidence = 0;
  let beatPhase = 0;
  let barPhase = 0;
  let phrasePhase = 0;
  let beatCount = 0;
  let barCount = 0;
  let prevBeatFloor = -1;

  // Adaptive per-band AGC: recent peak and recent valley
  const bandPeaks = { ...BAND_FLOORS };
  const bandValleys = { sub: 0, bass: 0, lowMid: 0, mid: 0, presence: 0, air: 0 };
  const bandsSmooth = { sub: 0, bass: 0, lowMid: 0, mid: 0, presence: 0, air: 0 };

  // 12-bin chromagram & slow harmonic context for chord/harmonic change detection
  const chroma = new Float32Array(12);
  const chromaRaw = new Float32Array(12);
  const chromaSlow = new Float32Array(12);
  let dominantPitch = 0;
  let pitchCandidate = 0;
  let pitchHold = 0;
  let harmonicChange = 0;

  // Energy state machine (short vs long horizon for drops & breakdowns)
  let energyFast = 0;
  let energyMed = 0;
  let energySlow = 0.08;
  let centroidSmooth = 0.4;
  let flatnessSmooth = 0.2;
  let kickPulse = 0, kickTarget = 0;
  let snarePulse = 0;
  let melodicPulse = 0;
  let dropPulse = 0;
  let harmonicPulse = 0;
  let sectionState = 'still';
  let sectionCandidate = 'still';
  let sectionHold = 0;
  let demoClock = 0;

  // Reusable zero-GC telemetry frame returned every render tick
  const frame = {
    active: false,
    sourceKind: 'off',
    sensitivity: 0.82,
    // 6 calibrated bands (0..1)
    sub: 0,
    bass: 0,
    lowMid: 0,
    mid: 0,
    presence: 0,
    air: 0,
    // Aggregate energy & dynamics
    energy: 0,
    rms: 0,
    flux: 0,
    // Spectral shape
    centroid: 0.4,       // 0 = dark sub/bass, 1 = bright shimmering highs
    flatness: 0.2,       // 0 = pure harmonic tone, 1 = percussive/noise
    // Musical harmony
    dominantPitch: 0,    // 0..11
    dominantNote: 'A',
    chladniPitch: 0.45,  // 0..1 mapped from dominant musical note
    harmonicChange: 0,
    harmonicPulse: 0,
    chroma,
    // Rhythm & Onsets
    kickOnset: false,
    snareOnset: false,
    melodicOnset: false,
    kickPulse: 0,
    snarePulse: 0,
    melodicPulse: 0,
    beatPulse: 0,
    dropPulse: 0,
    bpm: 118,
    bpmConfidence: 0,
    beatPhase: 0,
    barPhase: 0,
    phrasePhase: 0,
    beatCount: 0,
    barCount: 0,
    section: 'still',
    // Compact 6-bar array for HUD spectrum meter
    bars: [0, 0, 0, 0, 0, 0],
    silenceWarning: false,
    exclusiveWarning: false,
    deviceName: '',
    status: statusText,
  };

  function cleanupAudio() {
    active = false;
    sourceKind = 'off';
    if (bridgeWs) {
      const ws = bridgeWs;
      bridgeWs = null;
      try { ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null; ws.close(); } catch {}
    }
    bridgeRmsRaw = 0;
    bridgeFlags = 0;
    bridgeDevice = '';
    bridgeNote = '';
    bridgeExclusive = false;
    bridgeLastFrameMs = -1;
    if (sinkAudio) {
      try { sinkAudio.pause(); sinkAudio.srcObject = null; } catch {}
      sinkAudio = null;
    }
    if (silentGain) {
      try { silentGain.disconnect(); } catch {}
      silentGain = null;
    }
    if (sourceNode) {
      try { sourceNode.disconnect(); } catch {}
      sourceNode = null;
    }
    if (stream) {
      releaseTracks(stream);
      stream = null;
    }
    analyser = null;
    freqData = timeData = prevMag = null;
    resumingContext = null;
    silentSec = 0;
    everHeardSignal = false;
    liveLabel = '';
    if (ctx) {
      // close() reports failure through its promise, which try/catch alone would not see
      try { ctx.close()?.catch?.(() => {}); } catch {}
      ctx = null;
    }
    resetAnalysis();
    frame.active = false;
    frame.sourceKind = 'off';
    frame.silenceWarning = false;
    frame.exclusiveWarning = false;
    frame.deviceName = '';
  }

  function releaseTracks(mediaStream) {
    mediaStream.getTracks().forEach((tr) => { try { tr.stop(); } catch {} });
  }

  // Every source starts from a clean slate: no tempo, AGC or pulse left over from the previous one
  function resetAnalysis() {
    lowFluxBuf.fill(0); midFluxBuf.fill(0); highFluxBuf.fill(0);
    chroma.fill(0); chromaRaw.fill(0); chromaSlow.fill(0);
    for (const key in BAND_FLOORS) {
      bandPeaks[key] = BAND_FLOORS[key];
      bandValleys[key] = 0;
      bandsSmooth[key] = 0;
      frame[key] = 0;
    }
    fluxCursor = 0; fluxSmooth = rmsSmooth = 0;
    hopAcc = 0; primeHops = 6; liveSec = 0; lastHopMs = -1;
    lastResumeMs = -5000;
    onsetTimes.length = 0;
    lastKickMs = lastSnareMs = lastMelodicMs = lastDropMs = -Infinity;
    bpm = 118; bpmConfidence = 0;
    beatPhase = barPhase = phrasePhase = 0;
    beatCount = barCount = 0; prevBeatFloor = -1;
    lastKickGap = lastKickStrength = rhythm = 0;
    lowTrail = lowBody = lowRef = lull = 0;
    energyFast = energyMed = 0; energySlow = 0.08;
    centroidSmooth = 0.4; flatnessSmooth = 0.2;
    harmonicChange = 0; pitchHold = 0;
    kickTarget = kickPulse = snarePulse = melodicPulse = dropPulse = harmonicPulse = 0;
    sectionState = sectionCandidate = 'still'; sectionHold = 0;
    frame.energy = frame.rms = frame.flux = 0;
    frame.harmonicChange = frame.harmonicPulse = 0;
    frame.kickPulse = frame.snarePulse = frame.melodicPulse = frame.beatPulse = frame.dropPulse = 0;
    frame.kickOnset = frame.snareOnset = frame.melodicOnset = false;
    frame.bpmConfidence = 0;
    frame.section = 'still';
    frame.bars.fill(0);
  }

  function unlockAudioContext() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      const pre = new AC({ latencyHint: 'interactive' });
      if (pre.state !== 'running') pre.resume().catch(() => {});
      return pre;
    } catch {
      return null;
    }
  }

  function attachStream(mediaStream, kindLabel, existingCtx = null) {
    // Own the stream first, so a failure further down still releases its tracks
    stream = mediaStream;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('Web Audio API is unavailable in this browser.');
    ctx = existingCtx && existingCtx.state !== 'closed' ? existingCtx : new AC({ latencyHint: 'interactive' });
    resumeContext();
    sampleRate = ctx.sampleRate || 48000;

    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.44;
    analyser.minDecibels = -92;
    analyser.maxDecibels = -12;
    binHz = sampleRate / analyser.fftSize;

    const nBins = analyser.frequencyBinCount;
    freqData = new Uint8Array(nBins);
    timeData = new Float32Array(analyser.fftSize);
    prevMag = new Float32Array(nBins);

    sourceNode = ctx.createMediaStreamSource(mediaStream);
    // Keep Chromium's audio render thread actively pulling samples without outputting sound
    silentGain = ctx.createGain();
    silentGain.gain.value = 0;
    sourceNode.connect(analyser);
    analyser.connect(silentGain);
    silentGain.connect(ctx.destination);

    // Workaround for Chromium/Brave silent MediaStream bug when video tracks are disabled
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      try {
        sinkAudio = document.createElement('audio');
        sinkAudio.muted = true;
        sinkAudio.volume = 0;
        sinkAudio.playsInline = true;
        sinkAudio.srcObject = mediaStream;
        const p = sinkAudio.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {}
    }

    active = true;
    sourceKind = kindLabel;
    silentSec = 0;
    everHeardSignal = false;
    frame.active = true;
    frame.sourceKind = kindLabel;
    frame.silenceWarning = false;
    frame.exclusiveWarning = false;

    for (const track of mediaStream.getTracks()) {
      track.addEventListener('ended', () => {
        if (stream === mediaStream) stop('Audio stream ended.');
      }, { once: true });
    }
  }

  async function probeBridge(url = 'http://127.0.0.1:4791/status', timeoutMs = 450) {
    if (typeof fetch !== 'function') return { ok: false };
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, { cache: 'no-store', signal: ctrl?.signal });
      if (!res.ok) return { ok: false };
      const data = await res.json();
      return { ok: !!(data && data.ok), ...data };
    } catch {
      return { ok: false };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function startBridgeAudio(wsUrl = 'ws://127.0.0.1:4791') {
    stop();
    const req = startReq;
    if (typeof WebSocket !== 'function') {
      statusText = 'WebSocket is unavailable in this browser.';
      frame.status = statusText;
      return { ok: false, message: statusText };
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = (result) => {
        if (settled) return;
        settled = true;
        resolve(result);
      };
      let ws;
      try {
        ws = new WebSocket(wsUrl);
        ws.binaryType = 'arraybuffer';
      } catch (err) {
        statusText = 'Tidal Audio Bridge is not running on 127.0.0.1:4791.';
        frame.status = statusText;
        done({ ok: false, message: statusText });
        return;
      }

      const connectTimer = setTimeout(() => {
        if (settled) return;
        try { ws.close(); } catch {}
        statusText = 'Tidal Audio Bridge not found. Start Start-Tidal-Audio-Bridge.cmd in audio-bridge.';
        frame.status = statusText;
        done({ ok: false, message: statusText });
      }, 1400);

      ws.onopen = () => {
        clearTimeout(connectTimer);
        if (req !== startReq) {
          try { ws.close(); } catch {}
          done({ ok: false, stale: true, message: statusText });
          return;
        }
        bridgeWs = ws;
        sampleRate = 44100;
        binHz = sampleRate / 2048;
        freqData = new Uint8Array(1024);
        timeData = new Float32Array(2048);
        prevMag = new Float32Array(1024);
        bridgeRmsRaw = 0;
        bridgeFlags = 0;
        bridgeDevice = 'Windows Audio Bridge';
        bridgeLastFrameMs = performance.now();
        silentSec = 0;
        everHeardSignal = false;
        active = true;
        sourceKind = 'bridge';
        frame.active = true;
        frame.sourceKind = 'bridge';
        frame.deviceName = bridgeDevice;
        statusText = 'Connected to Tidal Audio Bridge. Listening to Windows output.';
        frame.status = statusText;
        done({ ok: true, source: 'bridge', label: bridgeDevice, message: statusText });
      };

      ws.onmessage = (ev) => {
        if (bridgeWs !== ws || !active) return;
        if (typeof ev.data === 'string') {
          try {
            const msg = JSON.parse(ev.data);
            if (msg && msg.type === 'status') {
              if (msg.device) {
                bridgeDevice = String(msg.device);
                frame.deviceName = bridgeDevice;
              }
              if (Number.isFinite(msg.sampleRate) && msg.sampleRate >= 8000) {
                sampleRate = msg.sampleRate;
                binHz = sampleRate / 2048;
              }
              bridgeExclusive = !!msg.exclusive;
              bridgeNote = msg.note ? String(msg.note) : '';
              frame.exclusiveWarning = bridgeExclusive;
              if (bridgeExclusive) {
                statusText = bridgeNote || `Exclusive Mode is blocking Tidal on ${bridgeDevice}. Turn Exclusive Mode off in Tidal Sound Output.`;
              } else {
                statusText = `Listening live (Bridge): ${bridgeDevice}`;
              }
              frame.status = statusText;
            }
          } catch {}
          return;
        }
        if (ev.data instanceof ArrayBuffer && ev.data.byteLength >= 1040) {
          const view = new DataView(ev.data);
          // Magic 'YNA1' = 0x31414E59 little-endian
          if (view.getUint32(0, true) !== 0x31414E59) return;
          const sr = view.getUint32(4, true);
          if (sr >= 8000 && sr <= 384000) {
            sampleRate = sr;
            binHz = sr / 2048;
          }
          bridgeRmsRaw = view.getFloat32(8, true);
          bridgeFlags = view.getUint32(12, true);
          bridgeExclusive = !!(bridgeFlags & 4);
          frame.exclusiveWarning = bridgeExclusive;
          freqData.set(new Uint8Array(ev.data, 16, 1024));
          bridgeLastFrameMs = performance.now();
        }
      };

      ws.onerror = () => {
        clearTimeout(connectTimer);
        if (!settled) {
          statusText = 'Tidal Audio Bridge not found. Start Start-Tidal-Audio-Bridge.cmd in audio-bridge.';
          frame.status = statusText;
          done({ ok: false, message: statusText });
        }
      };

      ws.onclose = () => {
        clearTimeout(connectTimer);
        if (!settled) {
          statusText = 'Tidal Audio Bridge closed before connecting.';
          frame.status = statusText;
          done({ ok: false, message: statusText });
          return;
        }
        if (bridgeWs === ws) {
          stop('Tidal Audio Bridge disconnected. Restart it or choose System Audio.');
        }
      };
    });
  }

  async function listAudioInputs() {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') return [];
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Audio Input ${idx + 1}`,
        }));
      const score = (lbl) => {
        const s = lbl.toLowerCase();
        if (/loopback|stereo mix|what u hear|cable output|voicemeeter|zoom|line/.test(s)) return 0;
        if (/default/.test(s)) return 1;
        return 2;
      };
      inputs.sort((a, b) => score(a.label) - score(b.label));
      return inputs;
    } catch {
      return [];
    }
  }

  function resumeContext() {
    const audio = ctx;
    if (!audio || audio.state === 'running' || audio.state === 'closed' || resumingContext === audio) return;
    resumingContext = audio;
    lastResumeMs = performance.now();
    audio.resume().catch(() => {}).finally(() => {
      if (resumingContext === audio) resumingContext = null;
    });
  }

  function primeLiveSpectrum() {
    hopAcc = 0;
    primeHops = Math.max(primeHops, 2);
    onsetTimes.length = 0;
    lastKickMs = lastSnareMs = lastMelodicMs = -Infinity;
    lastKickGap = lastKickStrength = lull = 0;
    kickTarget = kickPulse = snarePulse = melodicPulse = dropPulse = harmonicPulse = 0;
    frame.kickPulse = frame.snarePulse = frame.melodicPulse = frame.dropPulse = frame.harmonicPulse = frame.beatPulse = 0;
    frame.kickOnset = frame.snareOnset = frame.melodicOnset = false;
  }

  function resumeAnalysis() {
    if (!active || sourceKind === 'demo') return;
    lastHopMs = -1;
    primeLiveSpectrum();
    resumeContext();
  }

  async function startSystemAudio() {
    stop();
    const req = startReq;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      statusText = 'System audio capture is not supported in this browser. Try Tidal Bridge or Line-In instead.';
      frame.status = statusText;
      return { ok: false, message: statusText };
    }
    // Create and unlock AudioContext synchronously inside the user gesture before awaiting the dialog
    const preCtx = unlockAudioContext();
    try {
      // Request raw uncompressed audio (Chrome/Brave/Edge let the user share "Entire screen + System audio",
      // a single browser tab like listen.tidal.com / Spotify / YouTube, or a window with system audio).
      let mediaStream;
      try {
        // Default the Chromium/Brave picker straight to "Entire Screen" (displaySurface: 'monitor'),
        // because Windows WASAPI system audio is captured via Entire Screen + "Share system audio"
        // (minimized / tray apps like Tidal Desktop do not appear under the Window tab).
        mediaStream = await navigator.mediaDevices.getDisplayMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
          video: { displaySurface: 'monitor' },
          systemAudio: 'include',
          windowAudio: 'system',
          selfBrowserSurface: 'exclude',
          surfaceSwitching: 'include',
        });
      } catch (firstErr) {
        if (firstErr?.name === 'NotAllowedError' || req !== startReq) throw firstErr;
        // Fallback for older Chromium/Brave builds that reject newer getDisplayMedia options
        mediaStream = await navigator.mediaDevices.getDisplayMedia({
          audio: true,
          video: true,
        });
      }

      if (req !== startReq) {
        releaseTracks(mediaStream);
        try { preCtx?.close?.()?.catch?.(() => {}); } catch {}
        return { ok: false, stale: true, message: statusText };
      }

      const audioTracks = mediaStream.getAudioTracks();
      if (!audioTracks.length) {
        releaseTracks(mediaStream);
        try { preCtx?.close?.()?.catch?.(() => {}); } catch {}
        statusText = 'No audio shared. Pick Entire Screen, turn Share system audio ON, and turn Tidal Exclusive Mode OFF (or use Tidal Bridge).';
        frame.status = statusText;
        return { ok: false, message: statusText };
      }

      // IMPORTANT for Brave / Chromium on Windows: do NOT call videoTrack.stop() right away,
      // because stopping the video track can terminate the linked WASAPI system-audio session!
      // Instead keep it disabled & unattached to any <video> element (zero rendering cost).
      mediaStream.getVideoTracks().forEach((tr) => {
        try { tr.enabled = false; } catch {}
      });

      attachStream(mediaStream, 'system', preCtx);
      const label = audioTracks[0].label || 'System / Tab Audio';
      liveLabel = label;
      frame.deviceName = label;
      statusText = `Listening live: ${label}`;
      frame.status = statusText;
      return { ok: true, source: 'system', label, message: statusText };
    } catch (err) {
      if (req !== startReq) {
        try { preCtx?.close?.()?.catch?.(() => {}); } catch {}
        return { ok: false, stale: true, message: statusText };
      }
      try { preCtx?.close?.()?.catch?.(() => {}); } catch {}
      cleanupAudio();
      statusText = err?.name === 'NotAllowedError'
        ? 'Audio share cancelled. Click System Audio again or use Tidal Bridge.'
        : `Could not capture system audio: ${err?.message || err}`;
      frame.status = statusText;
      return { ok: false, message: statusText };
    }
  }

  async function startMicAudio(deviceId = null) {
    stop();
    const req = startReq;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      statusText = 'Microphone / Line-In capture is unavailable in this browser.';
      frame.status = statusText;
      return { ok: false, message: statusText };
    }
    const preCtx = unlockAudioContext();
    try {
      const audioOpts = {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      };
      if (deviceId) audioOpts.deviceId = { ideal: deviceId };
      const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: audioOpts });
      if (req !== startReq) {
        releaseTracks(mediaStream);
        try { preCtx?.close?.()?.catch?.(() => {}); } catch {}
        return { ok: false, stale: true, message: statusText };
      }
      attachStream(mediaStream, 'mic', preCtx);
      const label = mediaStream.getAudioTracks()[0]?.label || 'Microphone / Line-In';
      liveLabel = label;
      frame.deviceName = label;
      statusText = `Listening live (Input): ${label}`;
      frame.status = statusText;
      return { ok: true, source: 'mic', label, message: statusText };
    } catch (err) {
      if (req !== startReq) {
        try { preCtx?.close?.()?.catch?.(() => {}); } catch {}
        return { ok: false, stale: true, message: statusText };
      }
      try { preCtx?.close?.()?.catch?.(() => {}); } catch {}
      cleanupAudio();
      statusText = `Could not open Mic / Line-In: ${err?.message || err}`;
      frame.status = statusText;
      return { ok: false, message: statusText };
    }
  }

  // Optional synthetic music signal generator (for instant preview without external audio & automated tests)
  function setBpm(value) {
    demoBpm = demoTempo(value);
    if (sourceKind === 'demo' && active) {
      frame.bpm = bpm = demoBpm;
      frame.status = statusText = `Algorithmic Demo Pulse (${Math.round(bpm)} BPM) active`;
    }
    return demoBpm;
  }

  function startDemoPulse(targetBpm = demoBpm) {
    stop();
    active = true;
    sourceKind = 'demo';
    setBpm(targetBpm?.bpm ?? targetBpm);
    bpmConfidence = 0.92;
    demoClock = demoBeats = 0;
    frame.active = true;
    frame.sourceKind = 'demo';
    frame.bpmConfidence = bpmConfidence;
    return { ok: true, source: 'demo', message: statusText };
  }

  function stop(msg = 'Music Sync off.') {
    startReq++;
    cleanupAudio();
    statusText = msg;
    frame.status = statusText;
  }

  function setSensitivity(v) {
    sensitivity = clamp(Number(v) || 0.82, 0.2, 1.8);
    frame.sensitivity = sensitivity;
  }

  function bandAvg(hzLo, hzHi) {
    const i0 = Math.max(1, Math.floor(hzLo / binHz));
    const i1 = Math.min(freqData.length - 1, Math.ceil(hzHi / binHz));
    if (i1 < i0) return 0;
    let sum = 0;
    for (let i = i0; i <= i1; i++) sum += freqData[i] / 255;
    return sum / (i1 - i0 + 1);
  }

  function recordKickOnset(nowMs) {
    onsetTimes.push(nowMs);
    if (onsetTimes.length > 26) onsetTimes.shift();
    if (onsetTimes.length < 5) return;

    // Vote on tempo candidates across adjacent & skip-1 inter-onset intervals (72..168 BPM)
    const scores = new Map();
    for (let i = onsetTimes.length - 1; i >= Math.max(1, onsetTimes.length - 18); i--) {
      for (let step = 1; step <= 2 && i - step >= 0; step++) {
        const dtMs = onsetTimes[i] - onsetTimes[i - step];
        if (dtMs < 240 || dtMs > 1800) continue;
        let candBpm = 60000 / dtMs;
        while (candBpm < 74) candBpm *= 2;
        while (candBpm > 166) candBpm *= 0.5;
        const bin = Math.round(candBpm);
        const w = step === 1 ? 1.0 : 0.45;
        scores.set(bin, (scores.get(bin) || 0) + w);
        scores.set(bin - 1, (scores.get(bin - 1) || 0) + w * 0.45);
        scores.set(bin + 1, (scores.get(bin + 1) || 0) + w * 0.45);
      }
    }
    let bestBpm = bpm;
    let bestScore = 0;
    for (const [b, sc] of scores.entries()) {
      if (sc > bestScore) { bestScore = sc; bestBpm = b; }
    }
    if (bestScore >= 2.2) {
      bpm = lerp(bpm, bestBpm, 0.14);
      bpmConfidence = clamp(bestScore / 10, 0.15, 1.0);
    }
  }

  function sampleDemo(dt) {
    demoClock += dt;
    // Tempo changes adjust velocity without moving the playhead.
    demoBeats += dt * bpm / 60;
    const totalBeats = demoBeats;
    const bp = totalBeats % 1;
    const barP = (totalBeats / 4) % 1;
    const phraseP = (totalBeats / 16) % 1;
    const bFloor = Math.floor(totalBeats);
    const newBeat = bFloor !== prevBeatFloor;
    prevBeatFloor = bFloor;

    const isKick = newBeat;
    const isSnare = newBeat && (bFloor % 2 === 1);
    const isDrop = newBeat && (bFloor > 0) && (bFloor % 16 === 0);
    // The breakdown fades in and out like a phrase, so colour and air never jump between two frames
    const hush = smoothstep(0.70, 0.76, phraseP) * (1 - smoothstep(0.94, 0.985, phraseP));
    const inBreakdown = hush > 0.5;

    const pulse = beatWave(bp) * smoothstep(0, .14, demoClock);
    const kickEnv = pulse * pulse * lerp(1.0, 0.25, hush);
    const backbeat = beatWave((totalBeats + 1) * .5);
    const snareEnv = (.08 + .92 * backbeat ** 6) * lerp(.92, .2, hush);
    const mel = 0.42 + 0.35 * Math.sin(demoClock * 1.45) + 0.18 * Math.cos(demoClock * 3.1);
    const hihat = Math.pow(0.5 + 0.5 * Math.sin(totalBeats * TAU * 2), 4) * 0.78;

    kickPulse = pulse * (1 - hush);
    snarePulse = .92 * backbeat ** 3 * (1 - hush);
    if (isDrop) dropPulse = 1.0;

    dropPulse = Math.max(0, dropPulse - dt * 0.75);

    const pitchIdx = (Math.floor(totalBeats / 4) * 5) % 12;
    const chordSwitch = newBeat && (bFloor % 4 === 0);
    if (chordSwitch) harmonicPulse = 0.9;
    harmonicPulse = Math.max(0, harmonicPulse - dt * 1.8);

    frame.sub = softKnee(kickEnv * 0.95 * sensitivity);
    frame.bass = softKnee((kickEnv * 0.85 + 0.18) * sensitivity);
    frame.lowMid = softKnee((0.28 + 0.36 * Math.sin(demoClock * 0.7) * 0.5 + 0.25) * sensitivity);
    frame.mid = softKnee(mel * sensitivity);
    frame.presence = softKnee((snareEnv * 0.78 + mel * 0.28) * sensitivity);
    frame.air = softKnee((hihat * 0.82 + lerp(0.18, 0.32, hush)) * sensitivity);
    frame.energy = clamp((frame.sub * 0.28 + frame.bass * 0.22 + frame.mid * 0.26 + frame.air * 0.24));
    frame.rms = frame.energy;
    frame.flux = clamp(kickPulse * 0.65 + snarePulse * 0.45);
    frame.centroid = clamp(lerp(0.44 + 0.22 * Math.sin(demoClock * 0.4), 0.68, hush));
    frame.flatness = clamp(0.18 + snarePulse * 0.35);
    frame.dominantPitch = pitchIdx;
    frame.dominantNote = NOTE_NAMES[pitchIdx];
    frame.chladniPitch = pitchIdx / 11;
    frame.harmonicChange = harmonicPulse;
    frame.harmonicPulse = harmonicPulse;
    frame.kickOnset = isKick && !inBreakdown;
    frame.snareOnset = isSnare && !inBreakdown;
    frame.melodicOnset = chordSwitch;
    frame.kickPulse = kickPulse;
    frame.snarePulse = snarePulse;
    frame.melodicPulse = harmonicPulse;
    frame.beatPulse = pulse;
    frame.dropPulse = dropPulse;
    frame.bpm = bpm;
    frame.bpmConfidence = 0.92;
    frame.beatPhase = bp;
    frame.barPhase = barP;
    frame.phrasePhase = phraseP;
    frame.beatCount = bFloor;
    frame.barCount = Math.floor(bFloor / 4);
    sectionState = isDrop || dropPulse > 0.35 ? 'drop' : inBreakdown ? 'breakdown' : 'groove';
    frame.section = sectionState;
    frame.bars[0] = frame.sub;
    frame.bars[1] = frame.bass;
    frame.bars[2] = frame.lowMid;
    frame.bars[3] = frame.mid;
    frame.bars[4] = frame.presence;
    frame.bars[5] = frame.air;
    return frame;
  }

  function sample(dt = 0.016) {
    if (!active) return frame;
    dt = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0.016;
    if (sourceKind === 'demo') return sampleDemo(dt);
    const isBridge = sourceKind === 'bridge';
    if (!freqData || (!isBridge && (!analyser || !timeData))) return frame;

    const nowMs = performance.now();
    if (!isBridge) {
      if (ctx.state === 'closed') {
        stop('The audio stream closed. Choose a source to resume.');
        return frame;
      }
      if (ctx.state !== 'running') {
        if (lastHopMs >= 0) resumeAnalysis();
        if (nowMs - lastResumeMs > 1000) resumeContext();
        return frame;
      }
    } else if (bridgeLastFrameMs >= 0 && nowMs - bridgeLastFrameMs > 4000) {
      // Stale bridge without packets: gently settle to silence until packets resume
      bridgeRmsRaw *= 0.85;
      for (let i = 0; i < freqData.length; i++) freqData[i] = (freqData[i] * 0.85) | 0;
    }
    // The spectrum has moved on during a pause, which is not a musical onset.
    if (lastHopMs >= 0 && nowMs - lastHopMs > 250) primeLiveSpectrum();
    hopAcc += dt;
    if (hopAcc < MIN_HOP) {
      // Between two analysis hops (or paused): hold the picture, but never repeat an onset
      frame.kickOnset = frame.snareOnset = frame.melodicOnset = false;
      return frame;
    }
    dt = Math.min(hopAcc, 0.1);
    hopAcc = 0;
    liveSec += dt;

    lastHopMs = nowMs;

    let rawRms = 0;
    if (isBridge) {
      rawRms = Number.isFinite(bridgeRmsRaw) ? bridgeRmsRaw : 0;
    } else {
      analyser.getByteFrequencyData(freqData);
      analyser.getFloatTimeDomainData(timeData);
      let sumSq = 0;
      for (let i = 0; i < timeData.length; i += 2) {
        const s = timeData[i];
        sumSq += s * s;
      }
      rawRms = Number.isFinite(sumSq) ? Math.sqrt(sumSq / (timeData.length * 0.5)) : 0;
    }

    // Silence & Tidal Exclusive Mode live diagnostics
    if (rawRms > 0.00035) {
      everHeardSignal = true;
      silentSec = 0;
      if (frame.silenceWarning) {
        frame.silenceWarning = false;
        if (!bridgeExclusive) {
          statusText = isBridge
            ? `Listening live (Bridge): ${bridgeDevice || 'Windows Audio'}`
            : `Listening live: ${liveLabel || 'Audio'}`;
          frame.status = statusText;
        }
      }
    } else {
      silentSec += dt;
      if (silentSec > 3.2 && !everHeardSignal && !frame.silenceWarning) {
        frame.silenceWarning = true;
        if (sourceKind === 'system') {
          statusText = 'Connected, but hearing silence (0 dB). Turn Exclusive Mode off in Tidal Sound Output, check your Windows default speaker, or use Tidal Bridge.';
          frame.status = statusText;
        } else if (sourceKind === 'bridge' && !bridgeExclusive) {
          statusText = `Bridge ready on ${bridgeDevice || 'Windows Audio'}, waiting for playback. If Tidal is playing, turn Exclusive Mode off in Tidal Sound Output.`;
          frame.status = statusText;
        }
      }
    }

    // 1. RMS waveform level
    const rmsNow = softKnee(rawRms * 2.8 * sensitivity);
    rmsSmooth = glide(rmsSmooth, rmsNow, dt, 0.12, 0.012, 0.28, 0.09);
    const rms = rmsSmooth;

    // 2. 6 calibrated logarithmic psychoacoustic bands with adaptive AGC
    const rawSub = bandAvg(24, 65);
    const rawBass = bandAvg(65, 200);
    const rawLowMid = bandAvg(200, 560);
    const rawMid = bandAvg(560, 2000);
    const rawPres = bandAvg(2000, 6000);
    const rawAir = bandAvg(6000, 15500);

    // AGC on two questions at once: how full is this band (body), and how far does it stand out of
    // its own recent valley (motion). A wall of sound has body but little motion, so it rests around
    // the middle and leaves headroom for the kick. A quiet passage still gets its full breath.
    const priming = primeHops > 0;
    if (priming) primeHops--;
    const decay = Math.pow(0.86, dt);
    const loudRef = Math.max(rawSub, rawBass, rawLowMid, rawMid, rawPres, rawAir,
      bandPeaks.sub, bandPeaks.bass, bandPeaks.lowMid, bandPeaks.mid, bandPeaks.presence, bandPeaks.air);
    const gain = 0.72 + 0.45 * sensitivity;
    const normBand = (key, raw) => {
      const peak = Math.max(BAND_FLOORS[key], bandPeaks[key] * decay, raw);
      bandPeaks[key] = peak;
      if (priming && liveSec < 0.5) bandValleys[key] = raw * 0.6;
      const valley = bandValleys[key] += (raw - bandValleys[key]) * ease(dt, raw < bandValleys[key] ? 0.5 : 3.5);
      // A band that holds only hiss is measured against the loud bands, not blown up to full scale
      const level = raw / Math.max(peak, loudRef * 0.42);
      const motion = clamp((raw - valley) / Math.max(0.16, peak - valley)) * smoothstep(0.04, 0.16, raw);
      const norm = softKnee((0.46 * level * level + 0.54 * motion) * gain);
      bandsSmooth[key] = glide(bandsSmooth[key], norm, dt, 0.16, 0.012, 0.30, 0.09);
      return bandsSmooth[key];
    };

    const sub = normBand('sub', rawSub);
    const bass = normBand('bass', rawBass);
    const lowMid = normBand('lowMid', rawLowMid);
    const mid = normBand('mid', rawMid);
    const presence = normBand('presence', rawPres);
    const air = normBand('air', rawAir);

    // 3. Multi-band Positive Half-Wave Spectral Flux + Centroid + Flatness + 12-Bin Chromagram
    let lowFlux = 0, midFlux = 0, highFlux = 0;
    let magSum = 1e-6, weightedFreq = 0, logMagSum = 0, flatSum = 0, flatCount = 0;
    chromaRaw.fill(0);
    // Bins near the noise floor flicker by many dB; weigh their flux by how audible they are
    const audible = 1 / (0.45 * loudRef);

    const maxBin = Math.min(freqData.length - 1, Math.ceil(16000 / binHz));
    const lowEndBin = Math.ceil(220 / binHz);
    const midEndBin = Math.ceil(2800 / binHz);

    for (let i = 1; i <= maxBin; i++) {
      const m = freqData[i] / 255;
      const diff = priming ? 0 : (m - prevMag[i]) * Math.min(1, m * audible);
      prevMag[i] = m;
      if (diff > 0) {
        if (i <= lowEndBin) lowFlux += diff;
        else if (i <= midEndBin) midFlux += diff;
        else highFlux += diff;
      }
      const hz = i * binHz;
      magSum += m;
      weightedFreq += m * hz;
      if (i <= midEndBin) {
        logMagSum += Math.log(m + 0.002);
        flatSum += m + 0.002;
        flatCount++;
      }
      // Chromagram mapping across musical range (65Hz .. 2200Hz)
      if (hz >= 65 && hz <= 2200 && m > 0.06) {
        const midi = 69 + 12 * Math.log2(hz / 440);
        const pc = ((Math.round(midi) % 12) + 12) % 12;
        chromaRaw[pc] += m * m;
      }
    }

    lowFlux /= Math.max(1, lowEndBin);
    midFlux /= Math.max(1, midEndBin - lowEndBin);
    highFlux /= Math.max(1, maxBin - midEndBin);

    // Adaptive onset threshold via rolling mean + stdDev
    lowFluxBuf[fluxCursor] = lowFlux;
    midFluxBuf[fluxCursor] = midFlux;
    highFluxBuf[fluxCursor] = highFlux;
    fluxCursor = (fluxCursor + 1) % FLUX_HIST;

    let lowMean = 0, midMean = 0, highMean = 0;
    for (let i = 0; i < FLUX_HIST; i++) {
      lowMean += lowFluxBuf[i];
      midMean += midFluxBuf[i];
      highMean += highFluxBuf[i];
    }
    lowMean /= FLUX_HIST;
    midMean /= FLUX_HIST;
    highMean /= FLUX_HIST;
    let lowVar = 0, midVar = 0, highVar = 0;
    for (let i = 0; i < FLUX_HIST; i++) {
      const dl = lowFluxBuf[i] - lowMean;
      const dm = midFluxBuf[i] - midMean;
      const dh = highFluxBuf[i] - highMean;
      lowVar += dl * dl;
      midVar += dm * dm;
      highVar += dh * dh;
    }
    const lowStd = Math.sqrt(lowVar / FLUX_HIST);
    const midStd = Math.sqrt(midVar / FLUX_HIST);
    const highStd = Math.sqrt(highVar / FLUX_HIST);

    // A kick must also lift the low end as a whole, not only flicker in a few bins. Once a steady
    // pulse is confirmed the ear expects the next beat, so both demands relax.
    const rawLow = rawSub * 0.4 + rawBass * 0.6;
    const lowRise = rawLow - lowTrail;
    lowTrail += (rawLow - lowTrail) * (priming ? 1 : ease(dt, 0.12));
    const lowMargin = Math.max(lerp(0.042, 0.028, rhythm), lowStd * 1.48);
    const midMargin = Math.max(0.022, midStd * 1.55);
    const kickOnset = !priming && lowFlux > lowMean + lowMargin && lowRise > lerp(0.055, 0.030, rhythm)
      && (rawSub + rawBass > 0.24) && (nowMs - lastKickMs > 210);
    const snareOnset = !priming && midFlux > midMean + midMargin
      && (rawMid + rawPres > 0.20) && (nowMs - lastSnareMs > 160);
    const melodicOnset = !priming && highFlux > highMean + Math.max(0.020, highStd * 1.4)
      && (presence + air > 0.30) && (nowMs - lastMelodicMs > 120);

    rhythm *= Math.exp(-dt / 6);
    if (nowMs - lastKickMs > 2500) bpmConfidence *= Math.exp(-dt / 9);

    if (kickOnset) {
      // Rhythm grows when successive gaps relate as 1:1, 2:3 or 1:2, and fades when they do not
      const gap = nowMs - lastKickMs;
      if (gap < 1800) {
        const ratio = lastKickGap > 0 ? Math.max(gap, lastKickGap) / Math.min(gap, lastKickGap) : 0;
        const steady = Math.abs(ratio - 1) < 0.09 || Math.abs(ratio - 1.5) < 0.1 || Math.abs(ratio - 2) < 0.14;
        if (steady) rhythm += (1 - rhythm) * 0.34;
        else if (ratio > 0) rhythm *= 0.8;
        lastKickGap = gap;
      } else {
        lastKickGap = 0;
      }
      lastKickMs = nowMs;
      // Velocity: a lone soft thud touches, a confirmed beat hits at full weight
      lastKickStrength = clamp(0.55 + 0.45 * clamp((lowFlux - lowMean) / lowMargin - 1) + 0.45 * rhythm);
      kickTarget = Math.max(kickTarget, lastKickStrength);
      recordKickOnset(nowMs);
      // Gently nudge beatPhase toward 0 on strong kick onset for musical phase-lock
      if (beatPhase > 0.65) beatPhase = lerp(beatPhase, 1.0, 0.35) % 1.0;
      else if (beatPhase < 0.35) beatPhase = lerp(beatPhase, 0.0, 0.35);
    }
    if (snareOnset) {
      lastSnareMs = nowMs;
      snarePulse = Math.max(snarePulse, clamp(0.5 + 0.5 * clamp((midFlux - midMean) / midMargin - 1) + 0.45 * rhythm));
    }
    if (melodicOnset) {
      lastMelodicMs = nowMs;
      melodicPulse = Math.max(melodicPulse, 0.82);
    }

    kickPulse += (kickTarget - kickPulse) * ease(dt, kickTarget > kickPulse ? .048 : .11);
    kickTarget *= Math.exp(-dt / .145);
    snarePulse = Math.max(0, snarePulse - dt * 4.4);
    melodicPulse = Math.max(0, melodicPulse - dt * 3.0);

    // 4. Phase-locked Beat / Bar / Phrase Oscillator
    const prevP = beatPhase;
    beatPhase = (beatPhase + (bpm / 60) * dt) % 1.0;
    if (beatPhase < prevP) {
      beatCount++;
      barCount = Math.floor(beatCount / 4);
    }
    barPhase = ((beatCount % 4) + beatPhase) / 4;
    phrasePhase = ((beatCount % 16) + beatPhase) / 16;

    // 5. Spectral Centroid & Spectral Flatness
    const centroidHz = weightedFreq / magSum;
    // Silence has no colour of its own: both measures drift back to neutral instead of to an extreme
    const audibleNow = magSum > 1;
    const centroidRaw = audibleNow
      ? clamp((Math.log2(Math.max(80, centroidHz)) - Math.log2(140)) / (Math.log2(6400) - Math.log2(140)))
      : 0.4;
    centroidSmooth = lerp(centroidSmooth, centroidRaw, ease(dt, audibleNow ? 0.16 : 0.9));

    const geomMean = Math.exp(logMagSum / Math.max(1, flatCount));
    const arithMean = Math.max(0.002, flatSum / Math.max(1, flatCount));
    const flatRaw = audibleNow ? clamp(geomMean / arithMean) : 0.2;
    flatnessSmooth = lerp(flatnessSmooth, flatRaw, ease(dt, 0.14));

    // 6. Chromagram Normalization + Dominant Pitch + Harmonic Change Detection (HCDF)
    let rawNorm = 1e-6;
    let maxPcVal = 0;
    for (let p = 0; p < 12; p++) {
      rawNorm += chromaRaw[p] * chromaRaw[p];
      if (chromaRaw[p] > maxPcVal) maxPcVal = chromaRaw[p];
    }
    rawNorm = Math.sqrt(rawNorm);
    const chromaK = priming ? 1 : ease(dt, 0.07);
    const slowK = priming ? 1 : ease(dt, 0.36);
    let dot = 0, fastNorm = 1e-6, slowNorm = 1e-6, maxPc = 0;
    for (let p = 0; p < 12; p++) {
      const cn = lerp(chroma[p], chromaRaw[p] / rawNorm, chromaK);
      chroma[p] = cn;
      if (cn > chroma[maxPc]) maxPc = p;
      dot += cn * chromaSlow[p];
      fastNorm += cn * cn;
      slowNorm += chromaSlow[p] * chromaSlow[p];
      chromaSlow[p] = lerp(chromaSlow[p], cn, slowK);
    }
    const tonal = maxPcVal > 0.04 && slowNorm > 0.05 && !priming;
    const cosSim = clamp(dot / Math.sqrt(fastNorm * slowNorm), 0, 1);
    const hcdf = tonal ? clamp((1.0 - cosSim) * 2.2) : 0;
    harmonicChange = lerp(harmonicChange, hcdf, ease(dt, 0.09));
    if (hcdf > 0.42) harmonicPulse = Math.max(harmonicPulse, hcdf);
    harmonicPulse = Math.max(0, harmonicPulse - dt * 1.4);
    // Consumers switch whole figures on this note, so a new one must win clearly and briefly hold
    if (tonal && maxPc !== dominantPitch && chroma[maxPc] > chroma[dominantPitch] * 1.08) {
      pitchHold = maxPc === pitchCandidate ? pitchHold + dt : 0;
      pitchCandidate = maxPc;
      if (pitchHold >= 0.09) { dominantPitch = maxPc; pitchHold = 0; }
    } else {
      pitchHold = 0;
    }

    // 7. Energy & Section State Machine (Still / Breakdown / Buildup / Groove / Drop)
    const energyNow = clamp(sub * 0.24 + bass * 0.22 + lowMid * 0.14 + mid * 0.18 + presence * 0.13 + air * 0.09);
    energyFast = lerp(energyFast, energyNow, ease(dt, energyNow > energyFast ? 0.03 : 0.08));
    energyMed = lerp(energyMed, energyNow, ease(dt, 0.27));
    energySlow = lerp(energySlow, Math.max(0.05, energyNow), ease(dt, liveSec < 3 ? 0.6 : 3.2));

    // Tension and release: while the low end is withheld the lull grows, its return is the drop.
    // The bands need a few hops to rise after the kick, hence the short window behind it.
    lowBody += (rawLow - lowBody) * ease(dt, 0.35);
    lowRef = Math.max(lowRef * Math.exp(-dt / 25), lowBody);
    const withheld = lowRef > 0.25 && lowBody < lowRef * 0.74;
    lull = withheld ? Math.min(1, lull + dt / 2.5) : lull * Math.exp(-dt / 1.2);

    const isDropTrigger = nowMs - lastKickMs < 140
      && lastKickStrength > 0.62
      && liveSec > 3
      && (nowMs - lastDropMs > 4200)
      && ((lull > 0.45 && energyFast > Math.max(0.36, energySlow * 1.12))
        || (energyFast > 0.50 && energyFast > energySlow * 1.6));
    if (isDropTrigger) {
      lastDropMs = nowMs;
      dropPulse = 1.0;
      lull = 0;
    }
    dropPulse = Math.max(0, dropPulse - dt * 0.65);

    let heard = 'groove';
    if (rms < 0.03 && energyFast < 0.10) heard = 'still';
    else if (dropPulse > 0.25) heard = 'drop';
    else if (energyMed < energySlow * 0.70 && energySlow > 0.22) heard = 'breakdown';
    else if (energyMed > energySlow * 1.10 && centroidSmooth > 0.50) heard = 'buildup';
    if (heard === sectionState) {
      sectionHold = 0;
    } else {
      sectionHold = heard === sectionCandidate ? sectionHold + dt : 0;
      if (heard === 'drop' || sectionHold >= SECTION_DWELL[heard]) {
        sectionState = heard;
        sectionHold = 0;
      }
    }
    sectionCandidate = heard;

    // Flux as novelty above its own recent average, so steady hiss reads as calm
    const novelty = Math.max(0, lowFlux - lowMean * 0.8) * 3.5
      + Math.max(0, midFlux - midMean * 0.8) * 3.0
      + Math.max(0, highFlux - highMean * 0.8) * 2.5;
    fluxSmooth = glide(fluxSmooth, softKnee(novelty * sensitivity), dt, 0.09, 0.012, 0.20, 0.08);

    // The beat grid only shows once a pulse is confirmed. Free-flowing music gets one slow swell
    // per phrase instead of a metronome it never asked for.
    const alive = smoothstep(0.08, 0.22, energyFast);
    const gridPulse = beatWave(beatPhase) * 0.75 * rhythm;
    const swell = (0.5 - 0.5 * Math.cos(phrasePhase * TAU)) * 0.18 * (1 - rhythm);

    // Populate zero-GC telemetry frame
    frame.sub = sub;
    frame.bass = bass;
    frame.lowMid = lowMid;
    frame.mid = mid;
    frame.presence = presence;
    frame.air = air;
    frame.energy = energyFast;
    frame.rms = rms;
    frame.flux = fluxSmooth;
    frame.centroid = centroidSmooth;
    frame.flatness = flatnessSmooth;
    frame.dominantPitch = dominantPitch;
    frame.dominantNote = NOTE_NAMES[dominantPitch];
    frame.chladniPitch = dominantPitch / 11;
    frame.harmonicChange = harmonicChange;
    frame.harmonicPulse = harmonicPulse;
    frame.kickOnset = kickOnset;
    frame.snareOnset = snareOnset;
    frame.melodicOnset = melodicOnset;
    frame.kickPulse = kickPulse;
    frame.snarePulse = snarePulse;
    frame.melodicPulse = melodicPulse;
    const beatTarget = Math.max(kickPulse * .85, gridPulse * alive, swell * alive);
    frame.beatPulse += (beatTarget - frame.beatPulse) * ease(dt, .045);
    frame.dropPulse = dropPulse;
    frame.bpm = Math.round(bpm);
    frame.bpmConfidence = bpmConfidence;
    frame.beatPhase = beatPhase;
    frame.barPhase = barPhase;
    frame.phrasePhase = phrasePhase;
    frame.beatCount = beatCount;
    frame.barCount = barCount;
    frame.section = sectionState;
    frame.bars[0] = sub;
    frame.bars[1] = bass;
    frame.bars[2] = lowMid;
    frame.bars[3] = mid;
    frame.bars[4] = presence;
    frame.bars[5] = air;
    return frame;
  }

  return {
    probeBridge,
    startBridgeAudio,
    listAudioInputs,
    startSystemAudio,
    startMicAudio,
    startDemoPulse,
    stop,
    setSensitivity,
    setBpm,
    resumeAnalysis,
    sample,
    getState: () => ({
      active,
      sourceKind,
      sensitivity,
      bpm: Math.round(bpm),
      section: sectionState,
      dominantNote: frame.dominantNote,
      deviceName: frame.deviceName,
      silenceWarning: frame.silenceWarning,
      exclusiveWarning: frame.exclusiveWarning,
      status: statusText,
    }),
    getFrame: () => frame,
    destroy: () => stop('Destroyed'),
  };
}
