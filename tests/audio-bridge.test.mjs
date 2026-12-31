import test from 'node:test';
import assert from 'node:assert/strict';
import { createMusicReactor } from '../music-reactor.js';

test('Bridge WebSocket ingests YNA1 binary FFT frames and status updates cleanly', async () => {
  const prevWS = globalThis.WebSocket;
  let lastSocket = null;
  class MockWebSocket {
    constructor(url) {
      this.url = url;
      this.binaryType = 'blob';
      lastSocket = this;
      queueMicrotask(() => this.onopen?.());
    }
    close() { this.closed = true; }
  }
  globalThis.WebSocket = MockWebSocket;
  try {
    const reactor = createMusicReactor();
    const res = await reactor.startBridgeAudio('ws://127.0.0.1:4791');
    assert.equal(res.ok, true);
    assert.equal(res.source, 'bridge');
    assert.equal(lastSocket.binaryType, 'arraybuffer');

    // Deliver a status message identifying ZOOM L-12 Audio
    lastSocket.onmessage({
      data: JSON.stringify({
        type: 'status',
        device: 'Line (2- ZOOM L-12 Audio)',
        sampleRate: 44100,
        exclusive: false,
      }),
    });
    assert.equal(reactor.getState().deviceName, 'Line (2- ZOOM L-12 Audio)');

    // Build a valid 1040-byte YNA1 frame with strong sub/bass + mid energy
    const buf = new ArrayBuffer(1040);
    const dv = new DataView(buf);
    dv.setUint32(0, 0x31414E59, true); // 'YNA1'
    dv.setUint32(4, 44100, true);
    dv.setFloat32(8, 0.35, true);
    dv.setUint32(12, 3, true); // signal + tidal
    const bins = new Uint8Array(buf, 16, 1024);
    for (let i = 2; i < 60; i++) bins[i] = 210;
    for (let i = 60; i < 160; i++) bins[i] = 160;
    lastSocket.onmessage({ data: buf });

    let frame = null;
    for (let i = 0; i < 15; i++) frame = reactor.sample(0.016);
    assert.equal(frame.active, true);
    assert.equal(frame.sourceKind, 'bridge');
    assert.ok(frame.rms > 0.2, `expected live rms > 0.2, got ${frame.rms}`);
    assert.ok(frame.sub > 0.2 && frame.bass > 0.2 && frame.mid > 0.1);
    assert.equal(frame.silenceWarning, false);

    // Deliver exclusive-mode flag
    lastSocket.onmessage({
      data: JSON.stringify({
        type: 'status',
        device: 'Line (2- ZOOM L-12 Audio)',
        sampleRate: 44100,
        exclusive: true,
        note: 'Exclusive Mode active',
      }),
    });
    assert.equal(reactor.getState().exclusiveWarning, true);
    reactor.destroy();
  } finally {
    globalThis.WebSocket = prevWS;
  }
});

test('HPSS 6-instrument stem separator isolates melody, bassline, hi-hat & polyphony cleanly', async () => {
  const prevWS = globalThis.WebSocket;
  let lastSocket = null;
  class MockWebSocket {
    constructor(url) {
      this.url = url;
      this.binaryType = 'blob';
      lastSocket = this;
      queueMicrotask(() => this.onopen?.());
    }
    close() { this.closed = true; }
  }
  globalThis.WebSocket = MockWebSocket;
  try {
    const reactor = createMusicReactor();
    await reactor.startBridgeAudio('ws://127.0.0.1:4791');

    const sendSpectrum = (fillBins) => {
      const buf = new ArrayBuffer(1040);
      const dv = new DataView(buf);
      dv.setUint32(0, 0x31414E59, true);
      dv.setUint32(4, 44100, true);
      dv.setFloat32(8, 0.30, true);
      dv.setUint32(12, 3, true);
      const bins = new Uint8Array(buf, 16, 1024);
      fillBins(bins);
      lastSocket.onmessage({ data: buf });
    };

    // 1. Pure sustained melody peak around 880 Hz (bin ~41) + harmonic at 1760 Hz (bin ~82), ZERO kick/sub!
    sendSpectrum((bins) => {
      bins[40] = 140; bins[41] = 240; bins[42] = 150;
      bins[81] = 110; bins[82] = 190; bins[83] = 110;
    });
    let frame = null;
    for (let i = 0; i < 20; i++) frame = reactor.sample(0.016);
    assert.ok(frame.inst, 'frame.inst must exist');
    assert.ok(frame.inst.melody > 0.35, `expected melody > 0.35, got ${frame.inst.melody}`);
    assert.ok(frame.inst.kick < 0.15, `expected quiet kick on pure 880Hz tone, got ${frame.inst.kick}`);
    assert.ok(frame.inst.melodyPitch > 0.40 && frame.inst.melodyPitch < 0.85, `expected mid-high melodyPitch, got ${frame.inst.melodyPitch}`);

    // 2. Pure broadband snare noise (200-3500 Hz flat) must decay melody down near zero (no false melody!)
    sendSpectrum((bins) => {
      for (let b = 10; b <= 165; b++) bins[b] = 170;
    });
    for (let i = 0; i < 24; i++) frame = reactor.sample(0.016);
    assert.ok(frame.inst.melody < 0.15, `flat broadband noise must not fake melody, got ${frame.inst.melody}`);

    // 3. Add shimmering hi-hat energy around 8-12 kHz (bins 370..560) and sustained 110 Hz bassline (bin 5)
    sendSpectrum((bins) => {
      bins[5] = 215; bins[6] = 160;
      bins[41] = 220; bins[82] = 175;
      for (let b = 370; b <= 540; b++) bins[b] = 175;
    });
    for (let i = 0; i < 20; i++) frame = reactor.sample(0.016);
    assert.ok(frame.inst.hihat > 0.35, `expected hihat > 0.35, got ${frame.inst.hihat}`);
    assert.ok(frame.inst.bassline > 0.30, `expected bassline > 0.30, got ${frame.inst.bassline}`);
    assert.ok(frame.inst.polyphony > 0.35, `expected polyphony > 0.35, got ${frame.inst.polyphony}`);

    // 4. Demo mode produces finite independent 6-instrument stems
    reactor.startDemoPulse(124);
    for (let i = 0; i < 40; i++) frame = reactor.sample(0.016);
    for (const k of ['kick', 'bassline', 'snare', 'melody', 'chords', 'hihat', 'melodyPitch', 'polyphony']) {
      assert.ok(Number.isFinite(frame.inst[k]), `demo inst.${k} must be finite`);
    }
    reactor.destroy();
  } finally {
    globalThis.WebSocket = prevWS;
  }
});
