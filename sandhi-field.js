// sandhi-field.js
// The Sovereign Para -> Pasyanti -> Madhyama -> Vaikhari Consciousness Field for Yantra Nalicht.
// Unifies:
//   - Coupled Kuramoto breath oscillators (so silence is a slow, living mode of creation, never frozen!)
//   - Continuous manifestation axis `vak in [0, 1]` (Para stillness -> Pasyanti seed -> Madhyama form -> Vaikhari radiance)
//   - Living `prana` breath cycle (0.11 Hz resting cycle, phase-locked to musical bars when audio plays)
//   - Akasha wave-equation impulse dispatch (Bindu heartbeat, musical transients, clicks, Sutra invocations)
//   - Bindu Para-Return gesture (dissolve gently back toward unmanifest stillness, then blossom anew)

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

export function vakStageName(vak) {
  if (vak < 0.24) return 'Para';
  if (vak < 0.50) return 'Pasyanti';
  if (vak < 0.78) return 'Madhyama';
  return 'Vaikhari';
}

export function createSandhiField() {
  // 6 coupled Kuramoto oscillators governing organic silent breath & multi-timescale drift
  const phases = new Float32Array([0.0, 1.05, 2.1, 3.14, 4.2, 5.25]);
  const omegas = new Float32Array([0.69, 0.43, 0.27, 0.19, 0.11, 0.068]); // ~0.11 Hz primary Prana breath
  const nextPhases = new Float32Array(6);

  let vak = 0.68;          // Current cosmological manifestation level (0=Para .. 1=Vaikhari)
  let vakTarget = 0.72;
  let prana = 0.5;         // Smooth 0..1 breath envelope
  let paraReturnTimer = 0; // >0 when user invokes Bindu Para-Return dissolution
  let simClock = 0;

  // Pending Akasha wave impulse (consumed once per frame by WebGL2 Akasha wave pass)
  let impX = 0.5, impY = 0.5, impAmp = 0.0;

  function triggerImpulse(nx = 0.5, ny = 0.5, amp = 0.85) {
    impX = clamp(nx, 0.05, 0.95);
    impY = clamp(ny, 0.05, 0.95);
    impAmp = Math.max(impAmp, clamp(amp, 0, 1.5));
  }

  function triggerParaReturn() {
    // Gently dissolve down toward Para stillness for 3.2s, then blossom naturally back up!
    paraReturnTimer = 4.6;
    triggerImpulse(0.5, 0.5, 1.25);
  }

  function step(dt, { music = null, autoActive = false, paused = false } = {}) {
    if (paused) return getState();
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    simClock += safeDt;

    // 1. Coupled Kuramoto breath oscillators (dPhase[i] = omega[i] + K * sum(sin(phase[j] - phase[i])))
    const K = 0.18;
    for (let i = 0; i < 6; i++) {
      let coup = 0;
      for (let j = 0; j < 6; j++) coup += Math.sin(phases[j] - phases[i]);
      nextPhases[i] = (phases[i] + (omegas[i] + (K / 6) * coup) * safeDt) % TAU;
    }
    phases.set(nextPhases);

    const hasMusic = !!(music && music.active);
    const silentMusic = hasMusic && music.section === 'still';

    // 2. Prana breath (phase-locked to musical bars when music plays; serene 0.11 Hz breath in silence)
    const targetPrana = (hasMusic && !silentMusic)
      ? (0.5 + 0.5 * Math.sin(music.barPhase * TAU))
      : (0.5 + 0.5 * Math.sin(phases[0]));
    prana = lerp(prana, targetPrana, clamp(safeDt * 4.5, 0.02, 0.35));

    // 3. Continuous Cosmological Descent Axis `vak in [0, 1]` (Para -> Pasyanti -> Madhyama -> Vaikhari)
    if (paraReturnTimer > 0) {
      paraReturnTimer = Math.max(0, paraReturnTimer - safeDt);
      if (paraReturnTimer > 2.0) {
        vakTarget = 0.12 + 0.06 * prana; // Deep Para velvet stillness + breathing Bindu
      } else {
        // Blossoming back through Pasyanti -> Madhyama -> Vaikhari
        const rise = 1.0 - (paraReturnTimer / 2.0);
        vakTarget = lerp(0.16, 0.82, rise * rise * (3 - 2 * rise));
      }
    } else if (hasMusic) {
      if (silentMusic) {
        vakTarget = 0.16 + 0.08 * prana; // True Para stillness in musical silence!
      } else if (music.section === 'breakdown') {
        vakTarget = 0.28 + 0.14 * prana; // Pasyanti meditative hush
      } else if (music.section === 'drop') {
        vakTarget = 0.92 + 0.08 * music.dropPulse; // Full Vaikhari radiance
      } else if (music.section === 'buildup') {
        vakTarget = 0.62 + 0.24 * music.energy;
      } else {
        vakTarget = clamp(0.42 + music.energy * 0.52 + music.kickPulse * 0.14, 0.25, 0.96);
      }
    } else if (autoActive) {
      // Autonomous slow sacred breathing arc across Pasyanti -> Madhyama -> Vaikhari -> Pasyanti
      const arc = 0.5 + 0.5 * Math.sin(phases[4] * 1.1 + Math.sin(phases[5]) * 0.8);
      vakTarget = lerp(0.26, 0.90, arc);
    } else {
      // Standard viewer: poised, calm Madhyama-Vaikhari clarity with subtle breath
      vakTarget = 0.74 + 0.10 * prana;
    }

    const vakRate = vakTarget > vak ? safeDt * 2.4 : safeDt * 0.95; // rises briskly on drops, settles serenely into stillness
    vak = lerp(vak, vakTarget, clamp(vakRate, 0.01, 0.22));

    // 4. Automatic subtle Akasha wave impulses on musical kicks/drops
    let beatAmp = 0;
    if (hasMusic && !silentMusic) {
      beatAmp = clamp(music.kickPulse * 0.55 + music.dropPulse * 0.85, 0, 1.2);
      if (music.snareOnset) {
        const a = music.barPhase * TAU;
        triggerImpulse(0.5 + Math.cos(a) * 0.24, 0.5 + Math.sin(a) * 0.20, 0.65);
      }
    }

    // Consume pending impulse cleanly for this frame
    const outImp = { x: impX, y: impY, amp: impAmp };
    impAmp *= Math.exp(-safeDt * 18.0);
    if (impAmp < 0.01) impAmp = 0;

    return {
      vak,
      stage: vakStageName(vak),
      prana,
      beatAmp,
      impulse: outImp,
      phases,
      simClock,
      inParaReturn: paraReturnTimer > 0,
    };
  }

  function getState() {
    return {
      vak,
      stage: vakStageName(vak),
      prana,
      beatAmp: 0,
      impulse: { x: impX, y: impY, amp: impAmp },
      phases,
      simClock,
      inParaReturn: paraReturnTimer > 0,
    };
  }

  return {
    step,
    triggerImpulse,
    triggerParaReturn,
    getState,
  };
}
