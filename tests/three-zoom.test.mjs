import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import { createEkatvaBrain, EKATVA_DEFAULT_ZOOM, EKATVA_ZOOM_MIN } from '../ekatva-brain.js';
import { EKATVA_WORLDS } from '../worlds/registry.js';
import { threeFrame } from '../worlds/three-host.js';

for (const world of EKATVA_WORLDS.filter(w => w.renderer === 'three')) {
  test(world.id + ' keeps its neutral framing and responds to the first inward gesture', () => {
    const brain = createEkatvaBrain({ family: world.index, seed: 108, varIndex: 0 });
    const scene = world.createWorld(THREE);
    function magnification(zoom, w = 1280, h = 720) {
      const state = brain.step(1/60, null, { zoom });
      if (zoom === EKATVA_DEFAULT_ZOOM) assert.equal(threeFrame(state), .68);
      scene.update({ ...state, varIndex: 0 }, w, h, 0);
      return scene.camera.projectionMatrix.elements[5];
    }
    try {
      const normal = magnification(EKATVA_DEFAULT_ZOOM);
      const closer = magnification(EKATVA_DEFAULT_ZOOM - .05);
      assert.ok(magnification(EKATVA_ZOOM_MIN) > closer && closer > normal);
      assert.ok(magnification(4.2) < normal);
      magnification(EKATVA_DEFAULT_ZOOM, 390, 844);
      assert.equal(magnification(EKATVA_DEFAULT_ZOOM), normal);
    } finally {
      scene.dispose();
    }
  });
}
