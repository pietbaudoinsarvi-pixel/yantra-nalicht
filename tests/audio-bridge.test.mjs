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
