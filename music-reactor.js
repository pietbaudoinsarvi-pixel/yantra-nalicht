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

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function createMusicReactor() {
  let ctx = null;
  let analyser = null;
  let sourceNode = null;
  let stream = null;
  let active = false;
  let sourceKind = 'off'; // 'off' | 'system' | 'mic' | 'demo'
  let sensitivity = 0.82;
  let statusText = 'Idle. Route Spotify, YouTube, or system audio to drive every shader and 3D form.';

  let freqData = null;
  let timeData = null;
  let prevMag = null;
  let sampleRate = 48000;
  let binHz = 48000 / 2048;

  // Rolling flux history for adaptive kick & snare onset thresholds
  const FLUX_HIST = 44;
  const lowFluxBuf = new Float32Array(FLUX_HIST);
  const midFluxBuf = new Float32Array(FLUX_HIST);
  let fluxCursor = 0;

  // Rolling onset timestamps for IOI BPM estimation
  const onsetTimes = [];
  let lastKickMs = -1000;
  let lastSnareMs = -1000;
  let lastDropMs = -5000;
  let bpm = 118;
  let bpmConfidence = 0;
  let beatPhase = 0;
  let barPhase = 0;
  let phrasePhase = 0;
  let beatCount = 0;
  let barCount = 0;
  let prevBeatFloor = 0;

  // Adaptive per-band AGC peaks
  const bandPeaks = { sub: 0.25, bass: 0.25, lowMid: 0.25, mid: 0.25, presence: 0.22, air: 0.18 };
  const bandsSmooth = { sub: 0, bass: 0, lowMid: 0, mid: 0, presence: 0, air: 0 };

  // 12-bin chromagram & slow harmonic context for chord/harmonic change detection
  const chroma = new Float32Array(12);
  const chromaSlow = new Float32Array(12);
  let dominantPitch = 0;
  let harmonicChange = 0;

  // Energy state machine (short vs long horizon for drops & breakdowns)
  let energyFast = 0;
  let energyMed = 0;
  let energySlow = 0.08;
  let centroidSmooth = 0.4;
  let flatnessSmooth = 0.2;
  let kickPulse = 0;
  let snarePulse = 0;
  let melodicPulse = 0;
  let dropPulse = 0;
  let harmonicPulse = 0;
  let sectionState = 'still';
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
    status: statusText,
  };

  function cleanupAudio() {
    active = false;
    sourceKind = 'off';
    if (sourceNode) {
      try { sourceNode.disconnect(); } catch {}
      sourceNode = null;
    }
    if (stream) {
      try { stream.getTracks().forEach((tr) => tr.stop()); } catch {}
      stream = null;
    }
    analyser = null;
    if (ctx) {
      try { ctx.close(); } catch {}
      ctx = null;
    }
    frame.active = false;
    frame.sourceKind = 'off';
    frame.section = 'still';
  }

  function attachStream(mediaStream, kindLabel) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('Web Audio API is unavailable in this browser.');
    ctx = new AC({ latencyHint: 'interactive' });
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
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
    // Connect ONLY to analyser (never to ctx.destination, avoiding double playback / feedback!)
    sourceNode.connect(analyser);

    stream = mediaStream;
    active = true;
    sourceKind = kindLabel;
    frame.active = true;
    frame.sourceKind = kindLabel;

    const audioTrack = mediaStream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.addEventListener('ended', () => {
        stop('Audio stream ended.');
      });
    }
  }

  async function startSystemAudio() {
    stop();
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      statusText = 'System audio capture is not supported in this browser. Try Mic / Line-In instead.';
      frame.status = statusText;
      return { ok: false, message: statusText };
    }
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
            suppressLocalAudioPlayback: false,
          },
          video: { displaySurface: 'monitor' },
          systemAudio: 'include',
          windowAudio: 'system',
          selfBrowserSurface: 'exclude',
          surfaceSwitching: 'include',
        });
      } catch (firstErr) {
        if (firstErr?.name === 'NotAllowedError') throw firstErr;
        // Fallback for older Chromium/Brave builds that reject newer getDisplayMedia options
        mediaStream = await navigator.mediaDevices.getDisplayMedia({
          audio: true,
          video: true,
        });
      }

      const audioTracks = mediaStream.getAudioTracks();
      if (!audioTracks.length) {
        mediaStream.getTracks().forEach((tr) => { try { tr.stop(); } catch {} });
        statusText = 'No audio shared. Pick "Entire Screen" ("Gehele scherm") + turn ON "Share system audio" ("Ook systeemaudio delen"), and turn Tidal Exclusive Mode OFF.';
        frame.status = statusText;
        return { ok: false, message: statusText };
      }

      // IMPORTANT for Brave / Chromium on Windows: do NOT call videoTrack.stop() right away,
      // because stopping the video track can terminate the linked WASAPI system-audio session!
      // Instead keep it disabled & unattached to any <video> element (zero rendering cost).
      mediaStream.getVideoTracks().forEach((tr) => {
        try { tr.enabled = false; } catch {}
      });

      attachStream(mediaStream, 'system');
      const label = audioTracks[0].label || 'System / Tab Audio';
      statusText = `Listening live: ${label}`;
      frame.status = statusText;
      return { ok: true, source: 'system', label, message: statusText };
    } catch (err) {
      cleanupAudio();
      statusText = err?.name === 'NotAllowedError'
        ? 'Audio share cancelled. Click System Audio again to route your music.'
        : `Could not capture system audio: ${err?.message || err}`;
      frame.status = statusText;
      return { ok: false, message: statusText };
    }
  }

  async function startMicAudio() {
    stop();
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      statusText = 'Microphone / Line-In capture is unavailable in this browser.';
      frame.status = statusText;
      return { ok: false, message: statusText };
    }
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      attachStream(mediaStream, 'mic');
      const label = mediaStream.getAudioTracks()[0]?.label || 'Microphone / Line-In';
      statusText = `Listening live (Mic/Line-In): ${label}`;
      frame.status = statusText;
      return { ok: true, source: 'mic', label, message: statusText };
    } catch (err) {
      cleanupAudio();
      statusText = `Could not open Mic / Line-In: ${err?.message || err}`;
      frame.status = statusText;
      return { ok: false, message: statusText };
    }
  }

  // Optional synthetic music signal generator (for instant preview without external audio & automated tests)
  function startDemoPulse(targetBpm = 124) {
    stop();
    active = true;
    sourceKind = 'demo';
    bpm = clamp(targetBpm, 72, 168);
    bpmConfidence = 0.92;
    demoClock = 0;
    frame.active = true;
    frame.sourceKind = 'demo';
    statusText = `Algorithmic Demo Pulse (${Math.round(bpm)} BPM) active`;
    frame.status = statusText;
    return { ok: true, source: 'demo', message: statusText };
  }

  function stop(msg = 'Music Sync off.') {
    cleanupAudio();
    statusText = msg;
    frame.status = statusText;
    kickPulse = snarePulse = melodicPulse = dropPulse = harmonicPulse = 0;
    frame.bars = [0, 0, 0, 0, 0, 0];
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
    const bps = bpm / 60;
    const totalBeats = demoClock * bps;
    const bp = totalBeats % 1;
    const barP = (totalBeats / 4) % 1;
    const phraseP = (totalBeats / 16) % 1;
    const bFloor = Math.floor(totalBeats);
    const newBeat = bFloor !== prevBeatFloor;
    prevBeatFloor = bFloor;

    const isKick = newBeat;
    const isSnare = newBeat && (bFloor % 2 === 1);
    const isDrop = newBeat && (bFloor > 0) && (bFloor % 16 === 0);
    const inBreakdown = phraseP > 0.72 && phraseP < 0.96;

    const kickEnv = Math.exp(-bp * 6.5) * (inBreakdown ? 0.25 : 1.0);
    const snareEnv = (bFloor % 2 === 1 ? Math.exp(-bp * 8.0) : 0.08) * (inBreakdown ? 0.2 : 0.92);
    const mel = 0.42 + 0.35 * Math.sin(demoClock * 1.45) + 0.18 * Math.cos(demoClock * 3.1);
    const hihat = Math.pow(0.5 + 0.5 * Math.sin(totalBeats * TAU * 2), 4) * 0.78;

    if (isKick && !inBreakdown) kickPulse = 1.0;
    if (isSnare && !inBreakdown) snarePulse = 0.92;
    if (isDrop) dropPulse = 1.0;

    kickPulse = Math.max(0, kickPulse - dt * 3.4);
    snarePulse = Math.max(0, snarePulse - dt * 4.2);
    dropPulse = Math.max(0, dropPulse - dt * 0.75);

    const pitchIdx = (Math.floor(totalBeats / 4) * 5) % 12;
    const chordSwitch = newBeat && (bFloor % 4 === 0);
    if (chordSwitch) harmonicPulse = 0.9;
    harmonicPulse = Math.max(0, harmonicPulse - dt * 1.8);

    frame.sub = clamp(kickEnv * 0.95 * sensitivity);
    frame.bass = clamp((kickEnv * 0.85 + 0.18) * sensitivity);
    frame.lowMid = clamp((0.28 + 0.36 * Math.sin(demoClock * 0.7) * 0.5 + 0.25) * sensitivity);
    frame.mid = clamp(mel * sensitivity);
    frame.presence = clamp((snareEnv * 0.78 + mel * 0.28) * sensitivity);
    frame.air = clamp((hihat * 0.82 + (inBreakdown ? 0.32 : 0.18)) * sensitivity);
    frame.energy = clamp((frame.sub * 0.28 + frame.bass * 0.22 + frame.mid * 0.26 + frame.air * 0.24));
    frame.rms = frame.energy;
    frame.flux = clamp(kickPulse * 0.65 + snarePulse * 0.45);
    frame.centroid = clamp(inBreakdown ? 0.68 : 0.44 + 0.22 * Math.sin(demoClock * 0.4));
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
    frame.beatPulse = Math.exp(-bp * 5.0);
    frame.dropPulse = dropPulse;
    frame.bpm = bpm;
    frame.bpmConfidence = 0.92;
    frame.beatPhase = bp;
    frame.barPhase = barP;
    frame.phrasePhase = phraseP;
    frame.beatCount = bFloor;
    frame.barCount = Math.floor(bFloor / 4);
    frame.section = isDrop || dropPulse > 0.35 ? 'drop' : inBreakdown ? 'breakdown' : 'groove';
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
    if (sourceKind === 'demo') return sampleDemo(dt);
    if (!analyser || !freqData || !timeData) return frame;

    analyser.getByteFrequencyData(freqData);
    analyser.getFloatTimeDomainData(timeData);

    // 1. RMS waveform level
    let sumSq = 0;
    for (let i = 0; i < timeData.length; i += 2) {
      const s = timeData[i];
      sumSq += s * s;
    }
    const rms = clamp(Math.sqrt(sumSq / (timeData.length * 0.5)) * 2.8 * sensitivity);

    // 2. 6 calibrated logarithmic psychoacoustic bands with adaptive AGC
    const rawSub = bandAvg(24, 65);
    const rawBass = bandAvg(65, 200);
    const rawLowMid = bandAvg(200, 560);
    const rawMid = bandAvg(560, 2000);
    const rawPres = bandAvg(2000, 6000);
    const rawAir = bandAvg(6000, 15500);

    const decay = Math.pow(0.86, dt);
    const normBand = (key, raw, floor) => {
      bandPeaks[key] = Math.max(floor, bandPeaks[key] * decay, raw);
      const norm = clamp((raw / bandPeaks[key]) * (0.72 + 0.45 * sensitivity));
      bandsSmooth[key] = lerp(bandsSmooth[key], norm, norm > bandsSmooth[key] ? 0.52 : 0.18);
      return bandsSmooth[key];
    };

    const sub = normBand('sub', rawSub, 0.24);
    const bass = normBand('bass', rawBass, 0.24);
    const lowMid = normBand('lowMid', rawLowMid, 0.22);
    const mid = normBand('mid', rawMid, 0.20);
    const presence = normBand('presence', rawPres, 0.17);
    const air = normBand('air', rawAir, 0.14);

    // 3. Multi-band Positive Half-Wave Spectral Flux + Centroid + Flatness + 12-Bin Chromagram
    let lowFlux = 0, midFlux = 0, highFlux = 0;
    let magSum = 1e-6, weightedFreq = 0, logMagSum = 0, flatCount = 0;
    chroma.fill(0);

    const maxBin = Math.min(freqData.length - 1, Math.ceil(16000 / binHz));
    const lowEndBin = Math.ceil(220 / binHz);
    const midEndBin = Math.ceil(2800 / binHz);

    for (let i = 1; i <= maxBin; i++) {
      const m = freqData[i] / 255;
      const diff = m - prevMag[i];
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
        flatCount++;
      }
      // Chromagram mapping across musical range (65Hz .. 2200Hz)
      if (hz >= 65 && hz <= 2200 && m > 0.06) {
        const midi = 69 + 12 * Math.log2(hz / 440);
        const pc = ((Math.round(midi) % 12) + 12) % 12;
        chroma[pc] += m * m;
      }
    }

    lowFlux /= Math.max(1, lowEndBin);
    midFlux /= Math.max(1, midEndBin - lowEndBin);
    highFlux /= Math.max(1, maxBin - midEndBin);

    // Adaptive onset threshold via rolling mean + stdDev
    lowFluxBuf[fluxCursor] = lowFlux;
    midFluxBuf[fluxCursor] = midFlux;
    fluxCursor = (fluxCursor + 1) % FLUX_HIST;

    let lowMean = 0, midMean = 0;
    for (let i = 0; i < FLUX_HIST; i++) {
      lowMean += lowFluxBuf[i];
      midMean += midFluxBuf[i];
    }
    lowMean /= FLUX_HIST;
    midMean /= FLUX_HIST;
    let lowVar = 0, midVar = 0;
    for (let i = 0; i < FLUX_HIST; i++) {
      const dl = lowFluxBuf[i] - lowMean;
      const dm = midFluxBuf[i] - midMean;
      lowVar += dl * dl;
      midVar += dm * dm;
    }
    const lowStd = Math.sqrt(lowVar / FLUX_HIST);
    const midStd = Math.sqrt(midVar / FLUX_HIST);

    const nowMs = performance.now();
    const kickOnset = (lowFlux > lowMean + Math.max(0.028, lowStd * 1.48)) && (rawSub + rawBass > 0.24) && (nowMs - lastKickMs > 210);
    const snareOnset = (midFlux > midMean + Math.max(0.022, midStd * 1.55)) && (rawMid + rawPres > 0.20) && (nowMs - lastSnareMs > 160);
    const melodicOnset = highFlux > 0.045 && (presence + air > 0.45);

    if (kickOnset) {
      lastKickMs = nowMs;
      kickPulse = 1.0;
      recordKickOnset(nowMs);
      // Gently nudge beatPhase toward 0 on strong kick onset for musical phase-lock
      if (beatPhase > 0.65) beatPhase = lerp(beatPhase, 1.0, 0.35) % 1.0;
      else if (beatPhase < 0.35) beatPhase = lerp(beatPhase, 0.0, 0.35);
    }
    if (snareOnset) {
      lastSnareMs = nowMs;
      snarePulse = 1.0;
    }
    if (melodicOnset) {
      melodicPulse = Math.max(melodicPulse, 0.82);
    }

    kickPulse = Math.max(0, kickPulse - dt * 3.8);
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
    const centroidRaw = clamp((Math.log2(Math.max(80, centroidHz)) - Math.log2(140)) / (Math.log2(6400) - Math.log2(140)));
    centroidSmooth = lerp(centroidSmooth, centroidRaw, 0.16);

    const geomMean = Math.exp(logMagSum / Math.max(1, flatCount));
    const arithMean = Math.max(0.002, magSum / Math.max(1, maxBin));
    const flatRaw = clamp(geomMean / arithMean, 0, 1);
    flatnessSmooth = lerp(flatnessSmooth, flatRaw, 0.18);

    // 6. Chromagram Normalization + Dominant Pitch + Harmonic Change Detection (HCDF)
    let chromaNorm = 1e-6;
    let maxPc = 0, maxPcVal = 0;
    for (let p = 0; p < 12; p++) {
      chromaNorm += chroma[p] * chroma[p];
      if (chroma[p] > maxPcVal) { maxPcVal = chroma[p]; maxPc = p; }
    }
    chromaNorm = Math.sqrt(chromaNorm);
    let dot = 0, slowNorm = 1e-6;
    for (let p = 0; p < 12; p++) {
      const cn = chroma[p] / chromaNorm;
      chroma[p] = cn;
      dot += cn * chromaSlow[p];
      slowNorm += chromaSlow[p] * chromaSlow[p];
      chromaSlow[p] = lerp(chromaSlow[p], cn, 0.045);
    }
    const cosSim = clamp(dot / Math.sqrt(slowNorm), 0, 1);
    const hcdf = maxPcVal > 0.04 ? clamp((1.0 - cosSim) * 2.2) : 0;
    harmonicChange = lerp(harmonicChange, hcdf, 0.22);
    if (hcdf > 0.42) harmonicPulse = Math.max(harmonicPulse, hcdf);
    harmonicPulse = Math.max(0, harmonicPulse - dt * 1.4);
    if (maxPcVal > 0.04) dominantPitch = maxPc;

    // 7. Energy & Section State Machine (Still / Breakdown / Buildup / Groove / Drop)
    const energyNow = clamp(sub * 0.24 + bass * 0.22 + lowMid * 0.14 + mid * 0.18 + presence * 0.13 + air * 0.09);
    energyFast = lerp(energyFast, energyNow, 0.35);
    energyMed = lerp(energyMed, energyNow, 0.06);
    energySlow = lerp(energySlow, Math.max(0.05, energyNow), 0.012);

    const isDropTrigger = kickOnset
      && energyFast > energySlow * 1.42
      && energyFast > 0.48
      && (nowMs - lastDropMs > 4200);
    if (isDropTrigger) {
      lastDropMs = nowMs;
      dropPulse = 1.0;
    }
    dropPulse = Math.max(0, dropPulse - dt * 0.65);

    if (rms < 0.03 && energyFast < 0.08) {
      sectionState = 'still';
    } else if (dropPulse > 0.25) {
      sectionState = 'drop';
    } else if (energyFast < energySlow * 0.66 && energySlow > 0.22) {
      sectionState = 'breakdown';
    } else if (energyFast > energyMed * 1.14 && centroidSmooth > 0.50) {
      sectionState = 'buildup';
    } else {
      sectionState = 'groove';
    }

    // Populate zero-GC telemetry frame
    frame.sub = sub;
    frame.bass = bass;
    frame.lowMid = lowMid;
    frame.mid = mid;
    frame.presence = presence;
    frame.air = air;
    frame.energy = energyFast;
    frame.rms = rms;
    frame.flux = clamp((lowFlux * 3.5 + midFlux * 3.0 + highFlux * 2.5) * sensitivity);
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
    frame.beatPulse = Math.max(kickPulse * 0.85, Math.exp(-beatPhase * 5.2) * (energyFast > 0.14 ? 0.75 : 0.15));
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
    startSystemAudio,
    startMicAudio,
    startDemoPulse,
    stop,
    setSensitivity,
    sample,
    getState: () => ({
      active,
      sourceKind,
      sensitivity,
      bpm: Math.round(bpm),
      section: sectionState,
      dominantNote: frame.dominantNote,
      status: statusText,
    }),
    getFrame: () => frame,
    destroy: () => stop('Destroyed'),
  };
}
