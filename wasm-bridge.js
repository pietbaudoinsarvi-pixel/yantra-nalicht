// Zero-copy WebAssembly bridge for the pure Rust Yantra Nalicht 3D/4D/∞D engine (`nalicht_engine.wasm`).
// Reads `Float32Array` views straight from WASM linear memory, with no per-frame copies to WebGL2.

export const PHI_CONST = (1 + Math.sqrt(5)) * 0.5;
export const GOLDEN_ANGLE_DEG = 137.50776405003785;

export const MATH_DEFAULTS = {
  symOverride: 0,
  phi: PHI_CONST,
  curvature: 0.0,
  dimAlpha: 1.0,
  harmonicP: 3,
  harmonicQ: 5,
  recursion: 3,
  goldenAngle: GOLDEN_ANGLE_DEG,
  primeClock: 1.0,
};

export const CAM_DEFAULTS = {
  yaw: 0, pitch: 0, roll: 0, zoom: 1.0, persp: 0.78, relief: 1.0,
  dof: 0.28, focusZ: 0.36, orbitSpeed: 0.0, hyperW: 0.0, hyperPlane: 'xw', dimFlow: false,
};

export const CAM_PRESETS = {
  mandala:    { yaw: 0.0,  pitch: 0.0,   roll: 0, zoom: 1.0,  persp: 0.12 },
  tempel:     { yaw: 0.0,  pitch: 1.42,  roll: 0, zoom: 1.04, persp: 0.68 },
  iso:        { yaw: 0.68, pitch: 0.92,  roll: 0, zoom: 1.02, persp: 0.62 },
  kathedraal: { yaw: 0.35, pitch: -0.98, roll: 0, zoom: 1.15, persp: 0.82 },
  schuin:     { yaw: 0.52, pitch: 0.52,  roll: 0, zoom: 1.0,  persp: 0.55 },
  reset:      { yaw: 0.0,  pitch: 0.0,   roll: 0, zoom: 1.0,  persp: 0.55, orbitSpeed: 0.0 },
};

export const BEWEGINGSWETTEN = [
  { id: 'wereld',         naam: 'Follow world',             kort: 'The active world\'s own tempo and breath' },
  { id: 'shiva-tandava',  naam: 'Shiva: Tandava',           kort: 'A fivefold cosmic dance pulse with whirling acceleration' },
  { id: 'kali-kerr',      naam: 'Kali: Kerr Vortex',        kort: 'An accelerating gravitational time spiral toward the center' },
  { id: 'hilbert-priem',  naam: 'Hilbert: Prime Clock',     kort: 'Incommensurable √p waves that never quite repeat' },
  { id: 'brahma-4d',      naam: 'Brahma: 4D Unfolding',     kort: 'Gentle, continuous 4D hyperrotation through the XW plane' },
  { id: 'saraswati-golf', naam: 'Saraswati: Resonance',     kort: 'Harmonic string breathing on standing overtones' },
  { id: 'stilte-mauna',   naam: 'Dakshinamurti: Stillness', kort: 'Contemplative breathing slowed almost to a halt (0.18×)' },
  { id: 'surya-baan',     naam: 'Surya: Solar Orbit',       kort: 'A stately 3D camera orbit around the sanctuary' },
];

// Runs every frame, so it refills one shared result object instead of allocating. Read the
// fields before the next call; do not keep the object.
const bewegingResultaat = { tMod: 0, extraYaw: 0, extraPitch: 0, extraHyperW: 0, extraTorsion: 0, fieldWarp: 0 };

export function pasBewegingswetToe(wetId, t) {
  const out = bewegingResultaat;
  out.tMod = t;
  out.extraYaw = 0;
  out.extraPitch = 0;
  out.extraHyperW = 0;
  out.extraTorsion = 0;
  out.fieldWarp = 0;
  if (!wetId || wetId === 'wereld') return out;
  if (wetId === 'shiva-tandava') {
    out.tMod = t * 1.28 + 0.22 * Math.sin(t * 1.4);
    out.extraYaw = 0.25 * Math.sin(t * 0.55);
    out.extraTorsion = 0.45 * Math.sin(t * 0.85);
    out.fieldWarp = Math.sin(t * 1.1) * 0.8;
  } else if (wetId === 'kali-kerr') {
    out.tMod = t * 1.45;
    out.extraTorsion = 0.85 + 0.55 * Math.sin(t * 0.7);
    out.extraHyperW = t * 0.28;
    out.fieldWarp = t * 0.45;
  } else if (wetId === 'hilbert-priem') {
    out.tMod = t + 0.16 * Math.sin(t * Math.SQRT2) + 0.11 * Math.cos(t * Math.sqrt(3));
    out.extraYaw = 0.18 * Math.sin(t * 0.31 * Math.SQRT2);
    out.extraPitch = 0.14 * Math.cos(t * 0.27 * Math.sqrt(5));
    out.extraHyperW = 0.45 * Math.sin(t * 0.23 * Math.sqrt(7));
  } else if (wetId === 'brahma-4d') {
    out.extraHyperW = t * 0.36;
    out.extraYaw = t * 0.14;
  } else if (wetId === 'saraswati-golf') {
    out.tMod = t * 0.92 + 0.12 * Math.sin(t * 2.2);
    out.extraPitch = 0.16 * Math.sin(t * 0.72);
    out.fieldWarp = Math.cos(t * 1.6) * 0.6;
  } else if (wetId === 'stilte-mauna') {
    out.tMod = t * 0.18;
  } else if (wetId === 'surya-baan') {
    out.extraYaw = t * 0.34;
    out.extraPitch = 0.12 * Math.sin(t * 0.4);
  }
  return out;
}

export const SLOT_A = 0;
export const SLOT_B = 1;
export const SLOT_DUO = 2;
export const SLOT_TREE = 3;
export const SLOT_PERIF = 4;
export const SLOT_MIX_B = 5;
export const SLOT_MIX_OUT = 6;
export const SLOT_IN_2D = 7;

export const TEMPEL_IDS = {
  vastu: 0, kandariya: 1, brihadeeswarar: 2, hoysala: 3, chandbaori: 4, mahameru: 5, angkor: 6,
};
export const TEMPEL_PERIF_IDS = {
  'vastu-ring': 0, 'hoysala-ster': 1, 'angkor-ring': 2,
};
export const DIMENSIE_IDS = {
  hilbert: 0, aleph: 1, hopf: 2,
};
export const GOD_IDS = {
  brahman: 0, shiva: 1, shakti: 2, vishnu: 3, brahma: 4, kali: 5, ganesha: 6,
  saraswati: 7, lakshmi: 8, surya: 9, krishna: 10, durga: 11, hanuman: 12, indra: 13,
};
export const BLOEM_IDS = {
  lotus4d: 0, orchidee: 1, 'roos-cy': 2, zonnebloem: 3, passie: 4, 'dahlia-inf': 5,
};
export const IJZER_IDS = {
  cel: 0, kubus: 1, duaal: 2, torus: 3, poly: 4, hyper: 5,
};
export const BRON_3D_IDS = {
  itjing: 0, sriyantra: 1, girih: 2, indrasnet: 3,
};
export const SEFIRA_IDS = {
  keter: 0, chokmah: 1, binah: 2, daat: 3, chesed: 4, gevurah: 5,
  tiferet: 6, netzach: 7, hod: 8, yesod: 9, malkuth: 10,
};
export const TIBET_IDS = {
  'dorje-drolo': 0,
  'mahakala': 1,
  'vajrayogini': 2,
  'citipati': 3,
  'garuda': 4,
  'vajrabhairava': 5,
  'manjushri': 6,
  'chenrezig': 7,
  'groene-tara': 8,
  'kalachakra': 9,
  'milarepa': 10,
  'yama-bhavachakra': 11,
};
export const META_FLOW_IDS = {
  uit: 0, wierook: 1, 'inkt-water': 2, plasma: 3, nevel: 4, 'vloeibaar-goud': 5,
};

export async function laadRustWasmEngine(wasmUrl = 'nalicht_engine.wasm?v=tibet1') {
  let instance;
  try {
    const resp = await fetch(wasmUrl);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${wasmUrl}`);
    if (WebAssembly.instantiateStreaming) {
      try {
        const res = await WebAssembly.instantiateStreaming(resp.clone(), {});
        instance = res.instance;
      } catch {
        const bytes = await resp.arrayBuffer();
        const res = await WebAssembly.instantiate(bytes, {});
        instance = res.instance;
      }
    } else {
      const bytes = await resp.arrayBuffer();
      const res = await WebAssembly.instantiate(bytes, {});
      instance = res.instance;
    }
  } catch (err) {
    console.error('Could not load the Rust WebAssembly engine:', err);
    throw err;
  }

  const ex = instance.exports;
  const maxSegs = ex.wasm_max_segs();
  const maxCirs = ex.wasm_max_cirs();

  // Initialize the Rust engine slots before building views on memory.buffer, so any memory.grow() happens first.
  ex.wasm_clear_slot(0);
  const slotPtrs = Array.from({ length: 8 }, (_, s) => ({
    seg: ex.wasm_seg_ptr(s),
    segDepth: ex.wasm_seg_depth_ptr(s),
    cir: ex.wasm_cir_ptr(s),
    cirDepth: ex.wasm_cir_depth_ptr(s),
  }));

  // Keep a cached memory-buffer reference so the Float32Array views refresh automatically after any later memory.grow().
  let cachedBuffer = null;
  const slotViews = Array.from({ length: 8 }, () => ({
    segBuf: null,
    segDepth: null,
    cirBuf: null,
    cirDepth: null,
    segCount: 0,
    cirCount: 0,
    hasDepth: true,
  }));

  function ensureViews() {
    const buf = ex.memory.buffer;
    if (cachedBuffer === buf) return;
    cachedBuffer = buf;
    for (let s = 0; s < 8; s++) {
      const v = slotViews[s];
      const p = slotPtrs[s];
      v.segBuf = new Float32Array(cachedBuffer, p.seg, maxSegs * 5);
      v.segDepth = new Float32Array(cachedBuffer, p.segDepth, maxSegs * 2);
      v.cirBuf = new Float32Array(cachedBuffer, p.cir, maxCirs * 4);
      v.cirDepth = new Float32Array(cachedBuffer, p.cirDepth, maxCirs);
    }
  }
  ensureViews();

  // Return a WebGL2-compatible buffer object with live counts, directly on WASM memory.
  function view(slot) {
    ensureViews();
    const v = slotViews[slot];
    v.segCount = ex.wasm_seg_count(slot);
    v.cirCount = ex.wasm_cir_count(slot);
    v.hasDepth = ex.wasm_has_depth(slot) !== 0;
    return v;
  }

  // Upload a JS 2D buffer (e.g. the 24 yantras) into SLOT_IN_2D and let Rust sculpt it into true 3D.
  // mode: 0 = Meru crystal, 1 = Riemann sphere, 2 = 3D Clifford torus, 3 = 3D crown, 4 = cathedral vault
  function lift2DToSlot(jsBuf, dstSlot, { mode = 0, reliefAmp = 0, zPlane = 0, radialInnerMask = 0, torsionRad = 0, hyperAngle = 0 } = {}) {
    ensureViews();
    const sc = Math.min(jsBuf.segCount || 0, maxSegs);
    const cc = Math.min(jsBuf.cirCount || 0, maxCirs);
    const stage = slotViews[SLOT_IN_2D];
    if (sc > 0) stage.segBuf.set(jsBuf.segBuf.subarray(0, sc * 5));
    if (cc > 0) stage.cirBuf.set(jsBuf.cirBuf.subarray(0, cc * 4));
    ex.wasm_set_slot_counts(SLOT_IN_2D, sc, cc, 0);
    ex.wasm_lift_2d_volumetric(SLOT_IN_2D, dstSlot, mode, reliefAmp, zPlane, radialInnerMask, torsionRad, hyperAngle);
    return view(dstSlot);
  }

  const planeIdx = p => (p === 'yw' ? 1 : p === 'zw' ? 2 : 0);
  const tibetPaar = [null, null];

  return {
    ex,
    view,
    setCamera(cam) {
      ex.wasm_set_camera(
        cam.yaw || 0,
        cam.pitch || 0,
        cam.roll || 0,
        cam.zoom || 1,
        cam.persp ?? 0.55,
        cam.relief ?? 1.0,
        cam.turntable === 'z' ? 1 : 0,
        planeIdx(cam.hyperPlane),
      );
    },
    setMath(m) {
      ex.wasm_set_math(
        m.symOverride || 0,
        m.phi ?? 1.6180339887,
        m.curvature || 0,
        m.dimAlpha ?? 1.0,
        m.harmonicP || 3,
        m.harmonicQ || 5,
        m.recursion || 3,
        m.goldenAngle ?? 137.507764,
        m.primeClock ?? 1.0,
      );
    },
    setMetaFlow(modeId, amt, time) {
      ex.wasm_set_meta_flow(META_FLOW_IDS[modeId] ?? 0, amt || 0, time || 0);
    },
    clearSlot(slot) { ex.wasm_clear_slot(slot); },
    copySlot(src, dst) { ex.wasm_copy_slot(src, dst); },
    scaleSlotWeight(slot, factor) { ex.wasm_scale_slot_weight(slot, factor); },
    bouwTempel(slot, geoId, t, { scale = 1, weight = 1, zOffset = 0, torsionRad = 0, hyperAngle = 0 } = {}) {
      ex.wasm_bouw_tempel(slot, TEMPEL_IDS[geoId] ?? 0, t, scale, weight, zOffset, torsionRad, hyperAngle);
      return view(slot);
    },
    bouwTempelPeriferie(slot, soort, t, { scale = 1, weight = 1, zOffset = 0, torsionRad = 0 } = {}) {
      ex.wasm_bouw_tempel_periferie(slot, TEMPEL_PERIF_IDS[soort] ?? 0, t, scale, weight, zOffset, torsionRad);
      return view(slot);
    },
    bouwDimensie(slot, geoId, t, { scale = 1, weight = 1, zOffset = 0, torsionRad = 0, hyperAngle = 0 } = {}) {
      ex.wasm_bouw_dimensie(slot, DIMENSIE_IDS[geoId] ?? 0, t, scale, weight, zOffset, torsionRad, hyperAngle);
      return view(slot);
    },
    bouwGod(slot, geoId, t, { scale = 1, weight = 1, zOffset = 0, torsionRad = 0, hyperAngle = 0 } = {}) {
      ex.wasm_bouw_god(slot, GOD_IDS[geoId] ?? 0, t, scale, weight, zOffset, torsionRad, hyperAngle);
      return view(slot);
    },
    bouwBloem(slot, geoId, t, { scale = 1, weight = 1, zOffset = 0, torsionRad = 0, hyperAngle = 0 } = {}) {
      ex.wasm_bouw_bloem(slot, BLOEM_IDS[geoId] ?? 0, t, scale, weight, zOffset, torsionRad, hyperAngle);
      return view(slot);
    },
    bouwIJzerwerk(slot, geoId, t, { scale = 1, weight = 1, zOffset = 0, torsionRad = 0, hyperAngle = 0 } = {}) {
      ex.wasm_bouw_ijzerwerk(slot, IJZER_IDS[geoId] ?? 0, t, scale, weight, zOffset, torsionRad, hyperAngle);
      return view(slot);
    },
    // Living Tibetan pantheon: Rust fills two slots (slotA, slotB) in a single call.
    heeftTibet: typeof ex.wasm_bouw_tibet === 'function',
    // Returns one reused pair [viewA, viewB]; read it before the next bouwTibet call.
    bouwTibet(slotA, slotB, geoId, t, { scale = 1, weight = 1, zOffset = 0, torsionRad = 0, hyperAngle = 0 } = {}) {
      if (typeof ex.wasm_bouw_tibet === 'function') {
        ex.wasm_bouw_tibet(slotA, slotB, TIBET_IDS[geoId] ?? 0, t, scale, weight, zOffset, torsionRad, hyperAngle);
      }
      tibetPaar[0] = view(slotA);
      tibetPaar[1] = view(slotB);
      return tibetPaar;
    },
    bouwBindu(slot, t,{ weight = 1, torsionRad = 0, hyperAngle = 0 } = {}) {
      ex.wasm_bouw_bindu(slot, t, weight, torsionRad, hyperAngle);
      return view(slot);
    },
    bouwSefirot3D(slot, sefiraId, bliksem, t, { scale = 1, weight = 1, zOffset = 0, torsionRad = 0, hyperAngle = 0 } = {}) {
      ex.wasm_bouw_sefirot_3d(slot, SEFIRA_IDS[sefiraId] ?? 6, bliksem, t, scale, weight, zOffset, torsionRad, hyperAngle);
      return view(slot);
    },
    bouwBron3D(slot, kindId, t, { peripheryMode = false, append = false, scale = 1, weight = 1, zOffset = 0, torsionRad = 0, hyperAngle = 0 } = {}) {
      ex.wasm_bouw_bron_3d(slot, BRON_3D_IDS[kindId] ?? 0, t, peripheryMode ? 1 : 0, append ? 1 : 0, scale, weight, zOffset, torsionRad, hyperAngle);
      return view(slot);
    },
    lift2DToSlot,
    fractaleEchos(slot, { count = 0, scaleStep = 0.618, twistRad = 0.24, fade = 0.68 } = {}) {
      if (count > 0) ex.wasm_fractale_echos(slot, count, scaleStep, twistRad, fade);
      return view(slot);
    },
    chladni(slot, amt, mode, t) {
      if (amt > 0.002) ex.wasm_chladni(slot, amt, mode, t);
      return view(slot);
    },
    morph3D(slotA, slotB, outSlot, u, swirlAmp = 0.28) {
      ex.wasm_morph_3d(slotA, slotB, outSlot, u, swirlAmp);
      return view(outSlot);
    },
    harmonieMod(slotA, slotB, outSlot, mixAmt, t) {
      ex.wasm_harmonie_mod(slotA, slotB, outSlot, mixAmt, t);
      return view(outSlot);
    },
    duoprisma4D(slotA, slotB, outSlot, { tau = 0.45, nA = 16, nB = 12, weight = 0.08, scale = 0.92 } = {}) {
      ex.wasm_duoprisma_4d(slotA, slotB, outSlot, tau, nA, nB, weight, scale);
      return view(outSlot);
    },
  };
}
