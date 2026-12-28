import test from 'node:test';
import assert from 'node:assert/strict';
import { createMusicReactor } from '../music-reactor.js';
import { createEkatvaBrain } from '../ekatva-brain.js';
import { spectralGains } from '../worlds/neural-chorus.js';

test('Demo Pulse clamps tempo and preserves the beat and phrase on retiming', () => {
  const reactor = createMusicReactor({ bpm: 105 });
  reactor.startDemoPulse();
  for (let i = 0; i < 73; i++) reactor.sample(.05);
  const before = { ...reactor.getFrame() };
  assert.equal(before.bpm, 105);
  assert.equal(reactor.setBpm(200), 168);
  const after = reactor.sample(0);
  for (const key of ['beatCount', 'beatPhase', 'barPhase', 'phrasePhase', 'kickPulse']) {
    assert.equal(after[key], before[key]);
  }
  assert.equal(after.bpm, 168);
  assert.equal(reactor.setBpm(40), 72);
  reactor.startDemoPulse();
  assert.equal(reactor.sample(0).bpm, 72);
  reactor.startDemoPulse(132);
  assert.equal(reactor.sample(0).bpm, 132);
  reactor.startDemoPulse({ bpm: 142 });
  assert.equal(reactor.sample(0).bpm, 142);
  assert.equal(reactor.setBpm(NaN), 124);
  reactor.destroy();
});

test('a beat crossing stays smooth in the demo and in the idle camera', () => {
  const reactor = createMusicReactor();
  reactor.startDemoPulse();
  const brain = createEkatvaBrain({ family: 9, seed: 108 });
  brain.setLocked(true);
  let beat = 0, fov = 0, pulse = 0, onsets = 0;
  for (let i = 0; i < 360; i++) {
    const state = brain.step(1 / 60);
    const demo = reactor.sample(1 / 60);
    if (demo.kickOnset) onsets++;
    if (i) {
      assert.ok(Math.abs(state.audio[3] - beat) < .008);
      assert.ok(Math.abs(state.cam4DExtra[2] - fov) < .00002);
      assert.ok(Math.abs(demo.beatPulse - pulse) < .18);
    }
    beat = state.audio[3];
    fov = state.cam4DExtra[2];
    pulse = demo.beatPulse;
  }
  assert.equal(reactor.getFrame().bpm, 124);
  // The thirteenth grid beat falls in the first breakdown.
  assert.equal(reactor.getFrame().beatCount, 12);
  assert.equal(onsets, 12);
  reactor.destroy();
});

test('live step response uses the same attack and release at 30, 60 and 120 Hz', () => {
  for (const fps of [30, 60, 120]) {
    const brain = createEkatvaBrain({ family: 9, seed: 108 });
    brain.setLocked(true);
    const reactor = createMusicReactor();
    reactor.startDemoPulse();
    const frame = reactor.sample(0);
    const run = (level, seconds) => {
      for (const key of ['sub', 'bass', 'energy', 'centroid', 'kickPulse', 'beatPulse']) frame[key] = level;
      for (let i = 0; i < seconds * fps; i++) brain.step(1 / fps, frame);
      return [...brain.getState().audio];
    };
    run(0, 7);
    const attack = run(1, .1);
    const decay = run(0, .3);
    for (let i = 0; i < 4; i++) {
      assert.ok(Math.abs(attack[i] - (1 - Math.exp(-1))) < 1e-5);
      assert.ok(Math.abs(decay[i] - attack[i] * Math.exp(-.3 / .32)) < 1e-5);
    }
    reactor.destroy();
  }
});

test('musical pulse envelope stays smooth and frame-rate independent at 30, 60 and 120 Hz', () => {
  const results = [];
  for (const fps of [30, 60, 120]) {
    const brain = createEkatvaBrain({ family: 9, seed: 108 });
    brain.setLocked(true);
    const reactor = createMusicReactor();
    reactor.startDemoPulse();
    const frame = reactor.sample(0);
    for (const key of ['sub', 'bass', 'energy', 'flux', 'presence', 'air', 'kickPulse', 'snarePulse', 'melodicPulse', 'dropPulse']) frame[key] = 0;
    for (let i = 0; i < 4 * fps; i++) brain.step(1 / fps, frame);
    for (const key of ['sub', 'bass', 'energy', 'flux', 'presence', 'air', 'kickPulse', 'snarePulse', 'melodicPulse', 'dropPulse']) frame[key] = 1;
    for (let i = 0; i < Math.round(0.1 * fps); i++) brain.step(1 / fps, frame);
    results.push([...brain.getState().pulse]);
    reactor.destroy();
  }
  for (let i = 0; i < 4; i++) {
    assert.ok(results[1][i] > 0.95 && results[1][i] <= 1.5, `pulse[${i}] should rise briskly: ${results[1][i]}`);
    assert.ok(Math.abs(results[0][i] - results[1][i]) < 0.01 && Math.abs(results[1][i] - results[2][i]) < 0.01);
  }
});

test('Spectral DNA follows the assigned role and conserves squared gain', () => {
  const gains = (...weights) => [...spectralGains(weights.map(p => ({ p })), [4, 1, 2])];
  assert.deepEqual(gains(1, 1, 1), [1, 1, 1]);
  assert.deepEqual(gains(0, 0, 0), [1, 1, 1]);
  assert.deepEqual(gains(.2, .8), [1, 1, 1]);
  assert.deepEqual(gains(.1, .2, .3, .4), [1, 1, 1]);
  for (const w of [0, .01, .1, .5, 1]) {
    const [low, mid, high] = gains(w, .25, .75);
    assert.ok(Math.abs(low ** 2 + mid ** 2 + high ** 2 - 3) < 1e-6);
    assert.ok(Math.abs(high ** 2 - 3 * w / (1 + w)) < 1e-6);
    assert.ok(mid > low);
  }
});
