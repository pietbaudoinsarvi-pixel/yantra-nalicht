// ekatva-app.js
// Ekatva 2.0 · the disappearing interface around the living 4D field of Yantra Nalicht.
//
// Wires together:
//   ekatva-brain.js   the autonomous neural-algorithmic director (chapters, K-matrix, camera)
//   ekatva-engine.js  the WebGL 2 engine (loaded dynamically so a failure never blanks the page)
//   music-reactor.js  live system audio, microphone and demo pulse analysis
//   nada-audio.js     the Nada temple drone (loaded on first use)
//   linga-articles.js the Dhyanalinga and Linga Bhairavi articles (loaded on first use)

import {
  createEkatvaBrain, EKATVA_PALETTES, EKATVA_ANATOMIES, SACRED_WORLDS, X_WORLDS, ORIGINAL_WORLDS,
  EKATVA_DEFAULT_ZOOM, resolveFamily, resolvePalette, resolveWarp, getWarpModes,
  registerExtraWarpModes,
} from './ekatva-brain.js';
import { CHORUS_MODES } from './worlds/neural-chorus.js';
import { createMusicReactor } from './music-reactor.js';
import { CREATIVE_MODES, createCreativeTransitions } from './worlds/creative-transitions.js';

registerExtraWarpModes(CREATIVE_MODES);

const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

// These three mirror the camera contract in ekatva-brain.js. They are literals on purpose: a
// new named import would stop the whole page if the browser paired this file with an older
// cached copy of the brain.
const ZOOM_MIN = 1.05;
const ZOOM_MAX = 4.8;
const PITCH_LIMIT = 1.42;      // radians: a drag over the pole stops here and never flips
const IDLE_MS = 3200;
const NADA_GRACE = 0.9;        // seconds of silent drone telemetry before the music state lets go

function onMediaChange(query, handler) {
  if (typeof query.addEventListener === 'function') query.addEventListener('change', handler);
  else if (typeof query.addListener === 'function') query.addListener(handler);
}

// ---------------------------------------------------------------------------
// Elements
// ---------------------------------------------------------------------------
const canvas = $('stage');
const veil = $('veil');
const veilNote = $('veilNote');
const hud = $('hud');
const pill = $('pill');
const caption = $('caption');
const capAnatomy = $('capAnatomy');
const capWhisper = $('capWhisper');
const btnPrev = $('btnPrev');
const btnShift = $('btnShift');
const btnAuto = $('btnAuto');
const autoLabel = $('autoLabel');
const btnMusic = $('btnMusic');
const btnAlchemy = $('btnAlchemy');
const btnShrines = $('btnShrines');
const btnSnap = $('btnSnap');
const btnFull = $('btnFull');
const btnHide = $('btnHide');
const musicPop = $('musicPop');
const musicState = $('musicState');
const musicStatus = $('musicStatus');
const eqBars = Array.from($('eq').children);
const alchemy = $('alchemy');
const universeTabs = $('universeTabs');
const universeNote = $('universeNote');
const worldRail = $('worldRail');
const btnWorldPrev = $('btnWorldPrev');
const btnWorldNext = $('btnWorldNext');
const railWorldName = $('railWorldName');
const worldDots = $('worldDots');
const variationField = $('variationField');
const variationName = $('variationName');
const variationRow = $('variationRow');
const warpNote = $('warpNote');
const warpChips = $('warpChips');
const btnFuse = $('btnFuse');
const paletteSwatches = $('paletteSwatches');
const paletteName = $('paletteName');
const btnReset = $('btnReset');
const btnCopyLink = $('btnCopyLink');
const sanctuaryEl = $('sanctuary');
const wingLeft = $('wingLeft');
const wingRight = $('wingRight');
const sanctSound = $('sanctSound');
const sanctClose = $('sanctClose');
const toastEl = $('toast');

// ---------------------------------------------------------------------------
// URL parameters: ?world=slug or ?family=0..23, ?var=1..10, ?warp=id,
// ?fuse=1 with ?partner=slug and ?pvar=1..10, ?lock=1,
// ?chorus=world:weight,world:weight:var,world.var:weight with ?cmode=id,
// ?palette=id, ?seed=n, ?music=demo with ?bpm=72..168, ?motion=full|reduced
// ---------------------------------------------------------------------------
const params = new URLSearchParams(window.location.search);
const urlWorld = resolveFamily(params.get('world') ?? params.get('family'));
const chorusParam = params.get('chorus');
const voices = new Map();
for (const part of (chorusParam || '').split(',')) {
  const [key,raw,tail] = part.split(':');
  const dot = key.lastIndexOf('.');
  const id = resolveFamily(dot > 0 ? key.slice(0,dot) : key), w = Number(raw);
  const edition = Number(tail ?? (dot > 0 ? key.slice(dot+1) : NaN));
  const v = Number.isInteger(edition) && edition >= 1 && edition <= 10 ? edition - 1 : -1;
  if (typeof id==='number' && Number.isFinite(w) && w>0) voices.set(id,{w:clamp(w),v});
}
const urlChorus = voices.size > 0 || chorusParam === '';
const urlVarRaw = Number(params.get('var'));
const urlVar = Number.isInteger(urlVarRaw) && urlVarRaw >= 1 && urlVarRaw <= 10 ? urlVarRaw - 1 : null;
const urlWarp = resolveWarp(params.get('warp'));
const urlFuse = params.get('fuse') === '1' || params.get('fuse') === 'true';
const urlPartner = resolveFamily(params.get('partner'));
const urlPartnerPalette = resolvePalette(params.get('ppalette'));
const urlPartnerVarRaw = Number(params.get('pvar'));
const urlPartnerVar = Number.isInteger(urlPartnerVarRaw) && urlPartnerVarRaw >= 1 && urlPartnerVarRaw <= 10 ? urlPartnerVarRaw - 1 : null;
const urlPalette = resolvePalette(params.get('palette'));
const urlSeed = Number(params.get('seed'));
const sceneSeed = Number.isFinite(urlSeed) && urlSeed > 0
  ? urlSeed >>> 0 || 108432
  : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 108432;
const urlLock = ['1', 'true'].includes((params.get('lock') || '').toLowerCase());
const urlMusic = (params.get('music') || '').toLowerCase();
// The tempo of the built-in beat. The Music panel and ?bpm share it, also across Stop and start.
const BPM_MIN = 72, BPM_MAX = 168, BPM_DEFAULT = 124;
const urlBpm = Number((params.get('bpm') || '').trim() || NaN);
let demoBpm = Number.isFinite(urlBpm) ? clamp(Math.round(urlBpm), BPM_MIN, BPM_MAX) : BPM_DEFAULT;
const urlEnsembleRaw = params.get('ensemble');
let ensembleGain = 1.0;
try {
  const rawEns = window.localStorage.getItem('yantra-ensemble-gain');
  if (rawEns != null && rawEns !== '') {
    const savedEns = Number(rawEns);
    if (Number.isFinite(savedEns) && savedEns >= 0 && savedEns <= 1.6) ensembleGain = savedEns;
  }
} catch {}
if (urlEnsembleRaw != null && urlEnsembleRaw.trim() !== '') {
  const low = urlEnsembleRaw.trim().toLowerCase();
  const parsed = low === 'off' ? 0 : low === 'subtle' ? 0.5 : low === 'vivid' ? 1 : low === 'wild' ? 1.45 : Number(low);
  if (Number.isFinite(parsed)) ensembleGain = clamp(parsed, 0, 1.6);
}
const urlMotion = (params.get('motion') || '').toLowerCase();

// ---------------------------------------------------------------------------
// Brain, engine, music
// ---------------------------------------------------------------------------
let engine = null;
let firstFrameShown = false;
let renderErrors = 0;
let captionDirty = true;

// Persistent seen-edition play counts (ignored when explicit ?seed= is passed so URLs stay exact)
const PLAYS_KEY = 'yantra-nalicht-plays-v2';
function loadSavedPlays() {
  if (Number.isFinite(urlSeed) && urlSeed > 0) return null;
  try {
    const raw = window.localStorage.getItem(PLAYS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.v === 2 && Array.isArray(parsed.counts)) return parsed.counts;
  } catch { /* private mode / file:// */ }
  return null;
}
function savePlays(counts) {
  if (Number.isFinite(urlSeed) && urlSeed > 0) return;
  try {
    window.localStorage.setItem(PLAYS_KEY, JSON.stringify({ v: 2, counts: Array.from(counts) }));
  } catch { /* quota / private mode */ }
}

const cleanAutoStart = !(Number.isFinite(urlSeed) && urlSeed > 0)
  && urlWorld == null && urlVar == null && !urlChorus && !urlFuse;

const brain = createEkatvaBrain({
  seed: sceneSeed,
  family: urlWorld ?? voices.keys().next().value ?? null,
  varIndex: urlVar,
  warpMode: urlWarp,
  fuseMode: urlFuse && !urlChorus && typeof urlPartner !== 'number',
  paletteId: urlPalette && urlPalette !== 'auto' ? urlPalette : resolvePalette(params.get('apalette')),
  plays: loadSavedPlays(),
  freshStart: cleanAutoStart,
  isReady: (...args) => engine?.isReady(...args) ?? false,
  onPrewarm: (...args) => engine?.prewarm(...args),
  onChapter: () => { captionDirty = true; },
  onPlayed: (_w, _v, counts) => savePlays(counts),
});
if (urlWorld != null && urlWorld !== 'auto') brain.setUniverse(urlWorld);
if (urlPalette && urlPalette !== 'auto') brain.setPalette(urlPalette);
if (urlFuse && !urlChorus && typeof urlPartner === 'number') {
  brain.setFusePartner(urlPartner, urlPartnerVar, urlPartnerPalette);
}

if (urlChorus) {
  if (!voices.size) brain.applyChorusPreset('clear');
  for (const [id,{w,v}] of voices) {
    brain.setChorusWeight(id,w);
    if (v >= 0) brain.setChorusVariation(id,v);
  }
  const mode = (params.get('cmode') ?? params.get('cm') ?? '').toLowerCase();
  brain.setChorusMode(CHORUS_MODES.findIndex((m,i)=>[m.id,m.short.toLowerCase(),String(i)].includes(mode)));
  brain.setChorusActive(true);
}
for (const name of Object.keys(brain.getMacros())) {
  const value = params.get(name);
  if (value != null && value.trim() !== '' && Number.isFinite(Number(value))) brain.setMacro(name, Number(value));
}
if (urlLock) brain.setLocked(true);
if (typeof brain.setEnsembleGain === 'function') brain.setEnsembleGain(ensembleGain);

// Reduced motion reaches the canvas too: the brain slows its own orbit to about 15 percent and
// holds each chapter much longer. Dragging, pinching and scrolling stay exactly as responsive.
const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
function syncReducedMotion() {
  const reduced = urlMotion === 'reduced' || (urlMotion !== 'full' && !!motionQuery && motionQuery.matches);
  if (typeof brain.setReducedMotion === 'function') brain.setReducedMotion(reduced);
}
syncReducedMotion();
if (motionQuery) onMediaChange(motionQuery, syncReducedMotion);

const reactor = createMusicReactor();
let nada = null;
let nadaLoading = null;
let source = 'off';            // what drives the field: 'off' | 'bridge' | 'system' | 'mic' | 'demo' | 'nada'
let sourceBusy = '';           // '' | 'pc' | 'bridge' | 'system' | 'mic' | 'nada' | 'shrine': a request is in flight
let audioReqId = 0;            // monotonic: every request and every Stop takes a new id, older ones go stale
let capturePending = 0;        // capture prompts that are still open inside the browser
let selectedMicId = '';
let bridgePreferred = false;   // set true once the viewer has connected through This PC / Bridge
let bridgeRetryTimer = 0;
let bridgeRetryStep = 0;
let lastBridgeStatus = '';
const BRIDGE_BACKOFF_MS = [1000, 2000, 5000, 15000, 30000];
try { bridgePreferred = window.localStorage.getItem('yantra-bridge-pref') === '1'; } catch {}
let nadaOn = false;            // the drone is audible, as the Music source or as temple sound
let nadaSilent = 0;
let nadaInterrupted = false;
let nadaClock = 0;
const nadaFrame = {
  active: false, sourceKind: 'nada', section: 'groove',
  sub: 0, bass: 0, lowMid: 0, mid: 0, presence: 0, air: 0,
  energy: 0, flux: 0, centroid: 0.4, harmonicChange: 0.08, harmonicPulse: 0,
  kickPulse: 0, beatPulse: 0, dropPulse: 0, beatPhase: 0, barPhase: 0,
  snareOnset: false, dominantPitch: 0, bpm: 0, bars: [0, 0, 0, 0, 0, 0],
  stemBars: [0, 0, 0, 0, 0, 0],
  inst: {
    kick: 0, bassline: 0, snare: 0, melody: 0, chords: 0, hihat: 0,
    melodyPitch: 0.48, melodyVel: 0, polyphony: 0.45, tonality: 0.92,
    harmonicAngle: 0, chordPulse: 0, hihatPulse: 0,
    melodyOnset: false, hihatOnset: false, chordOnset: false, chordNotes: [0, 4, 7],
  },
};

function resize() {
  if (!engine) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  engine.resize(window.innerWidth, window.innerHeight, dpr);
  pace.world = null;
  resetPaceWindow();
}

function showVeilNote(text) {
  veilNote.textContent = '';
  veilNote.append(`${text} `);
  const link = document.createElement('a');
  link.href = 'classic.html';
  link.textContent = 'Open the Classic Studio';
  veilNote.append(link, '.');
  veilNote.hidden = false;
}

async function bootEngine() {
  try {
    const mod = await import('./ekatva-engine.js');
    engine = mod.createEkatvaEngine(canvas);
    brain.getState().chorus.limit = engine.getTier().maxChorusSlots;
    engine.attachCreativeTransitions(createCreativeTransitions);
    resize();
    // The first render requests the exact variation, including the lighter
    // Crystal Triad shader. Avoid queuing its generic counterpart at boot.
  } catch (err) {
    engine = null;
    console.error('[ekatva] the 4D engine could not start', err);
    showVeilNote('This device could not start the 4D engine. It needs WebGL 2 with float render targets.');
  }
}

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------
let toastTimer = 0;
function toast(message, ms = 2600) {
  toastEl.textContent = message;
  toastEl.dataset.open = 'true';
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastEl.dataset.open = 'false'; }, ms);
}

// ---------------------------------------------------------------------------
// Disappearing HUD
// ---------------------------------------------------------------------------
let openPanel = null;          // null | 'music' | 'alchemy'
let shrineOpen = false;
let hudHidden = false;
let hudHover = false;
let idleTimer = 0;

function goIdle() {
  const focusInside = hud.contains(document.activeElement)
    || musicPop.contains(document.activeElement)
    || alchemy.contains(document.activeElement);
  if (hudHover || openPanel || shrineOpen || focusInside) {
    idleTimer = window.setTimeout(goIdle, IDLE_MS);
    return;
  }
  document.body.classList.add('hud-idle');
}

function wake() {
  document.body.classList.remove('hud-idle');
  window.clearTimeout(idleTimer);
  idleTimer = window.setTimeout(goIdle, IDLE_MS);
}

function setHudHidden(value) {
  hudHidden = !!value;
  document.body.classList.toggle('hud-hidden', hudHidden);
  if (hudHidden) setPanel(null);
  hud.inert = hudHidden;         // Tab never lands on a control nobody can see
  if (hudHidden) toast('Interface hidden. Press H or double tap to return.');
  else wake();
}

// ---------------------------------------------------------------------------
// Focus: a dialog takes it when it opens and hands it back when it closes
// ---------------------------------------------------------------------------
// keyNav is true while the viewer travels by Tab. Then an opening dialog focuses its first
// control and a closing one returns focus to the button that opened it. After a mouse click, a
// touch or a single-letter shortcut the dialog itself takes focus instead: Tab continues inside
// it, but Space keeps meaning Shift rather than pressing whichever control happens to be first.
let keyNav = false;
window.addEventListener('keydown', (ev) => { if (ev.key === 'Tab') keyNav = true; }, true);
window.addEventListener('pointerdown', () => { keyNav = false; }, true);

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusInto(node) {
  let goal = null;
  if (keyNav) {
    for (const candidate of node.querySelectorAll(FOCUSABLE)) {
      if (candidate.getClientRects().length) { goal = candidate; break; }
    }
  }
  if (!goal) {
    if (!node.hasAttribute('tabindex')) node.setAttribute('tabindex', '-1');
    goal = node;
  }
  try { goal.focus({ preventScroll: true }); } catch { /* focus is a courtesy, never a failure */ }
}

// Call this BEFORE the dialog turns inert, while it can still tell where the focus is.
function focusBack(node, opener) {
  if (!keyNav || !node.contains(document.activeElement)) return;
  try { opener.focus({ preventScroll: true }); } catch { /* focus is a courtesy, never a failure */ }
}

for (const node of [pill, musicPop, alchemy]) {
  node.addEventListener('pointerenter', () => { hudHover = true; wake(); });
  node.addEventListener('pointerleave', () => { hudHover = false; });
}
window.addEventListener('pointermove', wake, { passive: true });
window.addEventListener('pointerdown', wake, { passive: true });
window.addEventListener('touchstart', wake, { passive: true });
window.addEventListener('wheel', wake, { passive: true });
window.addEventListener('keydown', wake);

// ---------------------------------------------------------------------------
// Panels (Music popover, Alchemy drawer)
// ---------------------------------------------------------------------------
function setOpen(node, open) {
  node.dataset.open = open ? 'true' : 'false';
  if (open) node.removeAttribute('inert');
  else node.setAttribute('inert', '');
}

const PANELS = {
  music: { node: musicPop, opener: btnMusic },
  alchemy: { node: alchemy, opener: btnAlchemy },
};

function setPanel(name) {
  const previous = openPanel;
  if (previous && !name) focusBack(PANELS[previous].node, PANELS[previous].opener);
  openPanel = name;
  setOpen(musicPop, name === 'music');
  setOpen(alchemy, name === 'alchemy');
  btnMusic.setAttribute('aria-expanded', String(name === 'music'));
  btnAlchemy.setAttribute('aria-expanded', String(name === 'alchemy'));
  if (name === 'music') {
    loadNada().catch(() => {});
    const isLocalHost = location.protocol === 'file:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (bridgePreferred || isLocalHost) probeBridgeStatus();
    refreshMicDevices();
    syncMusic();
  }
  if (name === 'alchemy') syncAlchemy();
  if (name && name !== previous) focusInto(PANELS[name].node);
  if (name) wake();
}

function togglePanel(name) {
  if (hudHidden) setHudHidden(false);
  setPanel(openPanel === name ? null : name);
}

// A mouse click should not leave keyboard focus on a pill button, otherwise Space would
// press that button again instead of triggering Shift. Keyboard users keep their focus.
function releaseFocus(ev) {
  if (ev.detail > 0 && ev.currentTarget && typeof ev.currentTarget.blur === 'function') ev.currentTarget.blur();
}

// ---------------------------------------------------------------------------
// Scene actions
// ---------------------------------------------------------------------------
function doShift() {
  // Inside the sanctuary Shift walks from one shrine to the other.
  if (shrineOpen) switchShrine(shrineId === 'dhyanalinga' ? 'linga-bhairavi' : 'dhyanalinga');
  else brain.shiftScene();
  captionDirty = true;
  btnShift.classList.remove('pulse');
  void btnShift.offsetWidth;   // restart the spark animation
  btnShift.classList.add('pulse');
}

function doPrevious() {
  if (shrineOpen) return;
  if (!brain.previousScene()) toast('This is the first scene of this journey.');
  captionDirty = true;
}

function doNext() {
  if (shrineOpen) return;
  brain.nextScene();
  captionDirty = true;
}

function syncLock() {
  const locked = brain.getInfo().locked;
  btnAuto.setAttribute('aria-pressed', String(locked));
  autoLabel.textContent = locked ? 'Locked' : 'Auto';
}

function toggleLock() {
  const before = brain.getInfo();
  const locked = brain.toggleLocked();
  btnAuto.setAttribute('aria-pressed', String(locked));
  autoLabel.textContent = locked ? 'Locked' : 'Auto';
  if (!locked && !shrineOpen) {
    const wasSinglePin = typeof before.universe === 'number' || before.variationPin !== 'auto';
    if (wasSinglePin) {
      brain.setUniverse('auto');
      brain.setVariation('auto');
    }
    const after = brain.getInfo();
    if (!after.fuseMode && !after.sanctuaryId && !brain.getState().chorus?.active) {
      brain.nextScene();
    }
    captionDirty = true;
    syncAlchemy();
  }
  toast(locked ? 'Locked. This scene stays and keeps breathing.' : 'Auto. The field composes itself.');
}

function setUniverse(value) {
  if (shrineOpen) return;
  const before = brain.getInfo();
  const wasLocked = before.locked;
  const wasSingleWorld = typeof before.universe === 'number';
  if (value === 'auto' || value === 'sacred' || value === 'x' || value === 'original') {
    if (wasLocked) {
      brain.setLocked(false);
      syncLock();
    }
  }
  if (value === 'auto' && before.variationPin !== 'auto') {
    brain.setVariation('auto');
  }
  brain.setUniverse(value);
  if (value === 'auto' && (wasLocked || wasSingleWorld)) {
    const after = brain.getInfo();
    if (!after.fuseMode && !after.sanctuaryId && !brain.getState().chorus?.active) {
      brain.nextScene();
    }
  }
  captionDirty = true;
  syncAlchemy();
}

let contextLost = false;
function raiseVeil() {
  // The hide transition delays visibility. A context loss has to cover the canvas now.
  veil.style.transition = 'none';
  veil.classList.remove('gone');
  void veil.offsetWidth;
  veil.style.transition = '';
  veilNote.hidden = true;
  firstFrameShown = false;
  engineStartedAt = 0;
}
canvas.addEventListener('webglcontextlost', () => {
  contextLost = true;
  resetFrameClock();
  raiseVeil();
});
canvas.addEventListener('webglcontextrestored', () => { contextLost = false; });

function saveSnapshot() {
  try {
    const url = engine && !contextLost ? engine.captureSnapshot() : null;
    if (typeof url !== 'string' || !url.startsWith('data:image/')) {
      // No engine, a lost WebGL context or an empty canvas: say so instead of saving nothing.
      toast('Snapshot unavailable. The renderer is not drawing right now.');
      return;
    }
    const info = brain.getInfo();
    const stamp = new Date().toISOString().replace(/[:.]/g, '').slice(0, 15);
    const link = document.createElement('a');
    link.href = url;
    link.download = `yantra-nalicht-${info.familyId}-${stamp}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    toast('Snapshot saved as PNG.');
  } catch (err) {
    console.error('[ekatva] snapshot failed', err);
    toast('The snapshot could not be saved.');
  } finally {
    resetFrameClock();
  }
}

function toggleFullscreen() {
  const doc = document;
  if (doc.fullscreenElement || doc.webkitFullscreenElement) {
    (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc);
    return;
  }
  const root = doc.documentElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  if (!request) { toast('Fullscreen is not available in this browser.'); return; }
  const result = request.call(root);
  if (result && typeof result.catch === 'function') result.catch(() => toast('Fullscreen was blocked by the browser.'));
}

function syncFullscreen() {
  btnFull.setAttribute('aria-pressed', String(!!(document.fullscreenElement || document.webkitFullscreenElement)));
}
document.addEventListener('fullscreenchange', syncFullscreen);
document.addEventListener('webkitfullscreenchange', syncFullscreen);

// ---------------------------------------------------------------------------
// Alchemy: Universe (24 worlds), Variation (1..10), Transition + Fuse, Palette, 4 Macros
// ---------------------------------------------------------------------------
const rgbCss = (c) => `rgb(${Math.round(clamp(c[0]) * 255)} ${Math.round(clamp(c[1]) * 255)} ${Math.round(clamp(c[2]) * 255)})`;
const ranges = Array.from(alchemy.querySelectorAll('input[data-macro]'));
let activeRailGroup = null;

function rebuildWorldDots(group) {
  if (activeRailGroup === group) return;
  activeRailGroup = group;
  worldDots.textContent = '';
  const list = group === 'sacred' ? SACRED_WORLDS : (group === 'original' ? ORIGINAL_WORLDS : X_WORLDS);
  for (const w of list) {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'world-dot';
    dot.setAttribute('role', 'radio');
    dot.dataset.worldIndex = String(w.index);
    dot.setAttribute('aria-label', w.name);
    dot.title = w.name;
    dot.addEventListener('click', () => {
      const info = brain.getInfo();
      if (info.universe === w.index) setUniverse(group);
      else setUniverse(w.index);
    });
    worldDots.appendChild(dot);
  }
}

function stepWorldInRail(delta) {
  if (shrineOpen) return;
  const info = brain.getInfo();
  const group = activeRailGroup === 'sacred' ? 'sacred' : (activeRailGroup === 'original' ? 'original' : 'x');
  const list = group === 'sacred' ? SACRED_WORLDS : (group === 'original' ? ORIGINAL_WORLDS : X_WORLDS);
  if (!list.length) return;
  const curPos = list.findIndex((w) => w.index === info.familyIndex);
  const nextPos = curPos < 0 ? 0 : (((curPos + delta) % list.length) + list.length) % list.length;
  setUniverse(list[nextPos].index);
}

function rebuildWarpChips() {
  warpChips.textContent = '';
  const makeWarpChip = (label, value, title) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'warp-chip';
    chip.setAttribute('role', 'radio');
    chip.dataset.warp = String(value);
    chip.textContent = label;
    chip.title = title;
    chip.addEventListener('click', () => {
      const curPin = brain.getInfo().warpPin;
      if (value !== 'auto' && curPin === value) brain.setWarp('auto');
      else brain.setWarp(value);
      captionDirty = true;
      syncAlchemy();
    });
    warpChips.appendChild(chip);
  };
  makeWarpChip('Auto', 'auto', 'Automatic transition chosen per world');
  for (const m of getWarpModes()) {
    makeWarpChip(m.short, m.index, `${m.name}: ${m.desc}`);
  }
}

const chorusRows = [];
const chorusHeads = [];
let chorusActiveOnly = urlChorus && params.get('active') === '1';

// Let vertical swipes reach the panel. Wait for a horizontal gesture before changing the range.
// Fine pointers and keyboard users keep the native input.
function bindTouchRange(input, onDrag = null) {
  const track = input.parentElement;
  const min = Number(input.min), span = Number(input.max) - min, step = Number(input.step);
  let drag;
  const adjust = ev => {
    const rect = track.getBoundingClientRect();
    const ratio = clamp((ev.clientX - rect.left - 5.5) / Math.max(1, rect.width - 11));
    const value = min + Math.round(ratio * span / step) * step;
    const previous = input.value;
    input.valueAsNumber = value;
    if (input.value !== previous) input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  track.addEventListener('pointerdown', ev => {
    if (ev.target === input || !ev.isPrimary || ev.button !== 0) return;
    drag = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
    onDrag?.(true);
    track.setPointerCapture(ev.pointerId);
  });
  track.addEventListener('pointermove', ev => {
    if (drag?.id !== ev.pointerId) return;
    const x = Math.abs(ev.clientX - drag.x), y = Math.abs(ev.clientY - drag.y);
    if (!drag.axis && Math.max(x, y) >= 6) drag.axis = x > y ? 'x' : 'y';
    if (drag.axis === 'x') adjust(ev);
  });
  track.addEventListener('pointerup', ev => {
    if (drag?.id === ev.pointerId && drag.axis !== 'y') adjust(ev);
  });
  track.addEventListener('lostpointercapture', ev => {
    if (drag?.id !== ev.pointerId) return;
    drag = null;
    onDrag?.(false);
  });
}

// Steps one voice through its curated editions. The other voices stay as they are.
function stepVoiceEdition(i, delta) {
  if (shrineOpen) return;
  const w = EKATVA_ANATOMIES[i], n = w.variations.length;
  const v = (((brain.getChorusVariation(i) + delta) % n) + n) % n;
  if (!brain.setChorusVariation(i, v)) return;
  syncChorus();
  toast(`${w.short} v${v + 1} · ${w.variations[v].name}`);
}

function toggleChorus() {
  if (shrineOpen) return;
  const active = brain.toggleChorus();
  captionDirty = true;
  if (active && hudHidden) setHudHidden(false);
  if (active && openPanel !== 'alchemy') setPanel('alchemy');
  syncAlchemy();
  alchemy.scrollTop = 0;
}

function buildChorus() {
  $('btnChorus').addEventListener('click',toggleChorus);
  CHORUS_MODES.forEach((mode,i)=>{
    const button = el('button','uni-tab',mode.short);
    button.title = mode.name;
    button.setAttribute('aria-label',mode.name);
    button.addEventListener('click',()=>{
      brain.setChorusMode(i);
      syncChorus();
    });
    $('chorusModes').append(button);
  });
  for (const button of $('chorusField').querySelectorAll('[data-preset]')) {
    button.addEventListener('click',()=>{
      brain.applyChorusPreset(button.dataset.preset);
      syncChorus();
    });
  }
  $('btnChorusActive').addEventListener('click',()=>{
    chorusActiveOnly = !chorusActiveOnly;
    syncChorus();
  });
  const CHORUS_GROUPS = [
    ['sacred', 'Sacred 4D'],
    ['x', 'X-Visions'],
    ['original', 'Originals'],
  ];
  chorusRows.length = EKATVA_ANATOMIES.length;
  for (const [g, labelText] of CHORUS_GROUPS) {
    const head = el('h3', '', labelText);
    head.dataset.group = g;
    chorusHeads.push(head);
    $('chorusRows').append(head);
    for (const w of EKATVA_ANATOMIES) {
      const i = w.index;
      const wg = w.group || (i < 7 ? 'sacred' : 'x');
      if (wg !== g) continue;
      const row = el('div','chorus-row');
      const track = el('div','chorus-track range-track');
      const input = el('input','range');
      Object.assign(input,{type:'range',min:0,max:1,step:.01,value:0,id:'voice'+i});
      input.setAttribute('aria-label',w.name);
      const label = el('label','',w.short);
      label.htmlFor = input.id;
      const output = el('output','');
      output.htmlFor.add(input.id);
      row.append(el('i',''),label,track);
      let chip = null;
      if (w.variations?.length) {
        chip = el('button','voice-var');
        chip.type = 'button';
        chip.hidden = true;
        chip.addEventListener('click',ev=>stepVoiceEdition(i,ev.shiftKey?-1:1));
        row.append(chip);
      }
      row.append(output);
      track.append(input);
      const voice = {row,input,output,chip,dragging:false};
      chorusRows[i] = voice;
      $('chorusRows').append(row);
      input.addEventListener('input', () => {
        brain.setChorusWeight(i, input.valueAsNumber);
        syncChorus();
      });
      bindTouchRange(input, dragging => {
        voice.dragging = dragging;
        if (!dragging) syncChorus();
      });
    }
  }
}

function syncChorus() {
  const c = brain.getState().chorus;
  if (alchemy.dataset.chorus!==String(c.active)) alchemy.scrollTop=0;
  alchemy.dataset.chorus=String(c.active);
  $('btnChorus').setAttribute('aria-pressed',String(c.active));
  const lblTitle = $('lblWarpTitle');
  if (lblTitle) lblTitle.textContent = c.active ? 'Synthesis' : 'Transition';
  $('chorusField').hidden=!c.active;
  if (!c.active) return;
  const tier=engine?.getTier();
  $('chorusTier').textContent=tier?.label.replace(/^\d+/,String(c.limit)) ?? '';
  Array.from($('chorusModes').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===c.mode)));
  $('btnChorusActive').setAttribute('aria-pressed',String(chorusActiveOnly));
  const activeVoices = [];
  const shownByGroup = { sacred: 0, x: 0, original: 0 };
  chorusRows.forEach(({row,input,output,chip,dragging},i)=>{
    const w=c.weights[i], value=Math.round(w*100);
    const status=!w?'Silent':c.slots.some(s=>s.id===i && s.live)?'Live':'Influence';
    if (w > 0) activeVoices.push([value, EKATVA_ANATOMIES[i].short, status]);
    // A slider that is pulled to zero stays under the hand until it is let go.
    row.hidden = chorusActiveOnly && !w && !dragging && document.activeElement !== input;
    const grp = EKATVA_ANATOMIES[i].group || (i < 7 ? 'sacred' : 'x');
    if (!row.hidden) shownByGroup[grp] = (shownByGroup[grp] || 0) + 1;
    if (chip) {
      const v = brain.getChorusVariation(i), own = c.variations[i] >= 0;
      if (chip.hidden !== !w) chip.hidden = !w;
      const key = `${v}:${own}`;
      if (chip.dataset.key !== key) {
        const world = EKATVA_ANATOMIES[i], name = world.variations[v].name;
        chip.dataset.key = key;
        chip.dataset.own = String(own);
        chip.textContent = `v${v + 1}`;
        chip.title = `${v + 1}. ${name} (click for the next variation, Shift and click for the previous)`;
        chip.setAttribute('aria-label',`${world.name}, variation ${v + 1} of ${world.variations.length}, ${name}`);
      }
    }
    if (row.dataset.state===status && output.value===String(value)) return;
    row.dataset.state=status;
    input.value=String(w);
    input.style.setProperty('--v',w);
    input.setAttribute('aria-valuetext',value+'%, '+status);
    output.value=String(value);
  });
  chorusHeads.forEach((head)=>{ head.hidden = !(shownByGroup[head.dataset.group] > 0); });
  const note = $('chorusActiveNote');
  if (note) {
    activeVoices.sort((a,b)=>b[0]-a[0]);
    const text = activeVoices.length
      ? activeVoices.slice(0,3).map(([v,n])=>`${n} ${v}`).join(' · ')
        + (activeVoices.length > 3 ? ` +${activeVoices.length - 3}` : '')
      : chorusActiveOnly ? 'No voice sounds yet. Turn Active off to choose.' : '';
    note.hidden = !text;
    if (note.textContent !== text) note.textContent = text;
  }
}

// ---- Fuse partner: World B changes, World A stays exactly where it is ----
const partnerEditions = new Int8Array(EKATVA_ANATOMIES.length); // last edition heard per partner

function fusePartner() {
  const info = brain.getInfo();
  return info.fuseMode && !brain.getState().chorus.active ? info.partnerChapter : null;
}

function setPartner(index, varIndex) {
  const hasVars = EKATVA_ANATOMIES[index].variations?.length > 0;
  if (!brain.setFusePartner(index, hasVars ? varIndex : null)) return;
  if (hasVars) partnerEditions[index] = varIndex;
  syncPartner();
  captionDirty = true;
}

function stepPartnerWorld(delta) {
  const partner = fusePartner();
  if (shrineOpen || !partner) return;
  const n = EKATVA_ANATOMIES.length, home = brain.getInfo().familyIndex;
  let index = partner.family;
  do { index = (index + delta + n) % n; } while (index === home);
  partnerEditions[partner.family] = partner.varIndex || 0;
  setPartner(index, partnerEditions[index]);
}

function stepPartnerVariation(delta) {
  const partner = fusePartner();
  const n = partner ? EKATVA_ANATOMIES[partner.family].variations?.length || 0 : 0;
  if (shrineOpen || !n) return;
  setPartner(partner.family, ((partner.varIndex || 0) + delta + n) % n);
}

function syncPartner() {
  const partner = fusePartner();
  $('fusePartnerField').hidden = !partner;
  if (!partner) return;
  const w = EKATVA_ANATOMIES[partner.family];
  const v = w.variations?.[partner.varIndex || 0];
  if ($('partnerName').textContent !== w.name) $('partnerName').textContent = w.name;
  $('partnerVarRow').hidden = !v;
  if (v) {
    const edition = `v${partner.varIndex + 1} · ${v.name}`;
    if ($('partnerVarName').textContent !== edition) $('partnerVarName').textContent = edition;
    $('partnerVarName').title = v.subtitle || '';
  }
}

function buildAlchemy() {
  buildChorus();
  $('btnPartnerPrev').addEventListener('click', () => stepPartnerWorld(-1));
  $('btnPartnerNext').addEventListener('click', () => stepPartnerWorld(1));
  $('btnPartnerVarPrev').addEventListener('click', () => stepPartnerVariation(-1));
  $('btnPartnerVarNext').addEventListener('click', () => stepPartnerVariation(1));
  alchemy.addEventListener('keydown', (ev) => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    const item = ev.target.closest('[role="radio"], [role="tab"]');
    const group = item?.closest('[role="radiogroup"], [role="tablist"]');
    if (!group || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(ev.key)) return;
    const choices = [...group.querySelectorAll('button:not(:disabled)')];
    const index = choices.indexOf(item);
    if (index < 0) return;
    const delta = ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 1;
    const target = ev.key === 'Home' ? choices[0] : ev.key === 'End' ? choices.at(-1)
      : choices[(index + delta + choices.length) % choices.length];
    ev.preventDefault();
    target.focus();
    if (target !== item && target.getAttribute('aria-checked') !== 'true' &&
        target.getAttribute('aria-selected') !== 'true') target.click();
  });
  for (const tab of universeTabs.querySelectorAll('.uni-tab')) {
    tab.addEventListener('click', () => {
      if (shrineOpen) return;
      const t = tab.dataset.tab;
      setUniverse(t);
    });
  }
  btnWorldPrev.addEventListener('click', () => stepWorldInRail(-1));
  btnWorldNext.addEventListener('click', () => stepWorldInRail(1));

  // Variation 1..10 row
  for (let i = 0; i < 10; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'var-btn';
    btn.setAttribute('role', 'radio');
    btn.dataset.varIndex = String(i);
    btn.textContent = String(i + 1);
    btn.addEventListener('click', () => {
      if (shrineOpen) return;
      const info = brain.getInfo();
      if (info.variationPin === i) brain.setVariation('auto');
      else brain.setVariation(i);
      captionDirty = true;
      syncAlchemy();
    });
    variationRow.appendChild(btn);
  }

  rebuildWarpChips();

  btnFuse.addEventListener('click', () => {
    if (shrineOpen) return;
    const on = brain.toggleFuseMode();
    captionDirty = true;
    syncAlchemy();
    toast(on ? 'Fuse on. Two worlds weave together continuously.' : 'Fuse off. Returning to single world.');
  });

  const makeSwatch = (id, name, palette) => {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = palette ? 'swatch' : 'swatch swatch-auto';
    sw.setAttribute('role', 'radio');
    sw.setAttribute('aria-label', name);
    sw.title = name;
    sw.dataset.palette = id;
    if (palette) {
      sw.style.background = `radial-gradient(circle, ${rgbCss(palette.void)} 0 30%, transparent 33%), `
        + `conic-gradient(from 210deg, ${rgbCss(palette.primary)} 0 34%, ${rgbCss(palette.secondary)} 34% 67%, ${rgbCss(palette.accent)} 67% 100%)`;
    } else {
      const mark = document.createElement('span');
      mark.textContent = 'A';
      sw.appendChild(mark);
    }
    sw.addEventListener('click', () => { brain.setPalette(id); syncAlchemy(); });
    paletteSwatches.appendChild(sw);
  };
  makeSwatch('auto', 'Auto palette', null);
  for (const p of EKATVA_PALETTES) makeSwatch(p.id, p.name, p);

  for (const input of ranges) {
    bindTouchRange(input);
    const apply = () => {
      const v = clamp(Number(input.value));
      input.style.setProperty('--v', String(v));
      brain.setMacro(input.dataset.macro, v);
    };
    input.addEventListener('input', apply);
    input.addEventListener('dblclick', () => { input.value = '0.5'; apply(); });
  }

  btnReset.addEventListener('click', () => {
    brain.resetAuto();
    syncAlchemy();
    syncLock();
    captionDirty = true;
    toast('Back to Auto. All controls are neutral again.');
  });

  if (btnCopyLink) {
    btnCopyLink.addEventListener('click', () => {
      const info = brain.getInfo();
      const st = brain.getState();
      const c = st.chorus;
      const q = new URLSearchParams();
      const w = EKATVA_ANATOMIES[info.familyIndex];
      if (w) q.set('world', w.id);
      q.set('seed', String(sceneSeed));
      if (info.palette === 'auto' && info.chapter?.paletteId) q.set('apalette', info.chapter.paletteId);
      if (c && c.active) {
        const list = [];
        const pinned = info.variationPin === 'auto' ? 0 : info.variationPin;
        for (let i = 0; i < c.weights.length; i++) {
          if (c.weights[i] <= 0) continue;
          const world = EKATVA_ANATOMIES[i], v = brain.getChorusVariation(i);
          // The edition travels along when it was chosen, or when the pin alone would not restore it.
          const edition = world.variations?.length && (c.variations[i] >= 0 || v !== pinned) ? `:${v + 1}` : '';
          const rounded = Math.round(c.weights[i] * 100) / 100;
          const weight = Math.fround(rounded) === c.weights[i] ? rounded : Number(c.weights[i].toPrecision(9));
          list.push(`${world.id}:${weight}${edition}`);
        }
        q.set('chorus', list.join(','));
        if (chorusActiveOnly) q.set('active', '1');
        const modeObj = CHORUS_MODES[c.mode];
        if (modeObj) q.set('cmode', modeObj.id);
        if (info.variationPin !== 'auto') q.set('var', String(info.variationPin + 1));
      } else {
        if (info.variationCount > 0) q.set('var', String((info.variationIndex || 0) + 1));
        const wm = getWarpModes()[info.warpPin !== 'auto' ? info.warpPin : info.warpMode];
        if (wm && (info.warpPin !== 'auto' || info.fuseMode)) q.set('warp', wm.id);
        if (info.fuseMode) {
          q.set('fuse', '1');
          const partner = info.partnerChapter;
          if (partner) {
            q.set('partner', partner.familyId);
            if (partner.variation) q.set('pvar', String(partner.varIndex + 1));
            if (info.palette === 'auto') q.set('ppalette', partner.paletteId);
          }
        }
      }
      if (info.palette && info.palette !== 'auto') q.set('palette', info.palette);
      for (const [name, value] of Object.entries(brain.getMacros())) {
        if (value !== 0.5) q.set(name, String(value));
      }
      if (info.locked) q.set('lock', '1');
      if (source === 'demo') {
        q.set('music', 'demo');
        if (demoBpm !== BPM_DEFAULT) q.set('bpm', String(demoBpm));
      }
      const url = `${location.origin}${location.pathname}?${q.toString()}`;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(url).then(() => toast('Scene link copied.')).catch(() => toast('Scene link ready in address bar.'));
      } else {
        toast('Scene link ready in address bar.');
      }
      try { history.replaceState(null, '', `?${q.toString()}`); } catch { /* file:// */ }
    });
  }
}

function paletteLabel(info) {
  const id = info.palette !== 'auto' ? info.palette : info.paletteId;
  const p = EKATVA_PALETTES.find((x) => x.id === id);
  if (!p) return '';
  return info.palette === 'auto' ? (info.variationCount > 0 ? 'Curated' : `Auto · ${p.name}`) : p.name;
}

function syncAlchemy() {
  syncChorus();
  const info = brain.getInfo();
  const u = info.universe;
  const wGroup = typeof u === 'number' ? (EKATVA_ANATOMIES[u]?.group || (u < 7 ? 'sacred' : 'x')) : u;
  const tabKey = u === 'auto' ? 'auto' : (wGroup === 'sacred' ? 'sacred' : (wGroup === 'original' ? 'original' : 'x'));

  for (const tab of universeTabs.querySelectorAll('.uni-tab')) {
    if (tab.dataset.tab === 'original') tab.hidden = !ORIGINAL_WORLDS.length;
    tab.setAttribute('aria-selected', String(tab.dataset.tab === tabKey));
  }
  universeNote.textContent = tabKey === 'auto'
    ? (info.totalEditions > 0 ? `${info.seenEditions} of ${info.totalEditions} seen` : info.familyName)
    : (typeof u === 'number' ? 'Pinned' : 'Cycling');

  if (tabKey === 'auto') {
    worldRail.hidden = true;
  } else {
    worldRail.hidden = false;
    rebuildWorldDots(tabKey);
    railWorldName.textContent = info.familyName;
    for (const dot of worldDots.children) {
      const idx = Number(dot.dataset.worldIndex);
      dot.setAttribute('aria-checked', String(u === idx));
      dot.dataset.live = String(info.familyIndex === idx);
    }
  }

  // Variation 1..10 strip
  const hasVars = info.variationCount > 0;
  variationField.hidden = !hasVars;
  if (hasVars) {
    const w = EKATVA_ANATOMIES[info.familyIndex];
    variationName.textContent = info.variationName || '';
    for (const btn of variationRow.children) {
      const i = Number(btn.dataset.varIndex);
      const vObj = w && w.variations ? w.variations[i] : null;
      btn.setAttribute('aria-checked', String(info.variationPin === i));
      btn.dataset.live = String(info.variationIndex === i);
      if (vObj) {
        btn.title = `${i + 1}. ${vObj.name}: ${vObj.subtitle}`;
        btn.setAttribute('aria-label', `Variation ${i + 1}, ${vObj.name}`);
      }
    }
  }

  // Transition / Warp + Fuse
  btnFuse.setAttribute('aria-pressed', String(!!info.fuseMode));
  warpNote.textContent = info.warpPin === 'auto' ? `Auto · ${info.warpShort}` : info.warpShort;
  for (const chip of warpChips.children) {
    const val = chip.dataset.warp;
    const isPinned = val === 'auto' ? info.warpPin === 'auto' : info.warpPin === Number(val);
    const isLive = val !== 'auto' && info.warpMode === Number(val);
    chip.setAttribute('aria-checked', String(isPinned));
    chip.dataset.live = String(isLive);
  }
  syncPartner();

  for (const sw of paletteSwatches.children) {
    sw.setAttribute('aria-checked', String(sw.dataset.palette === info.palette));
  }
  paletteName.textContent = paletteLabel(info);
  const macros = brain.getMacros();
  for (const input of ranges) {
    const v = macros[input.dataset.macro];
    if (document.activeElement !== input) input.value = String(v);
    input.style.setProperty('--v', String(v));
  }
}

// ---------------------------------------------------------------------------
// Music
// ---------------------------------------------------------------------------
function loadNada() {
  if (nada) return Promise.resolve(nada);
  if (!nadaLoading) {
    nadaLoading = import('./nada-audio.js')
      .then((mod) => { nada = mod.createNadaAudio(); return nada; })
      .catch((err) => { nadaLoading = null; throw err; });
  }
  return nadaLoading;
}

const isCapture = (kind) => kind === 'system' || kind === 'mic';
const isReactorSource = (kind) => kind === 'bridge' || kind === 'system' || kind === 'mic' || kind === 'demo';
// What drives the field when no live music does: the drone if it sounds, otherwise nothing.
const restingSource = () => (nadaOn ? 'nada' : 'off');

function clearBridgeRetry() {
  window.clearTimeout(bridgeRetryTimer);
  bridgeRetryTimer = 0;
}

function scheduleBridgeRetry() {
  clearBridgeRetry();
  if (!bridgePreferred || source !== 'off' || sourceBusy || document.hidden) return;
  const delay = BRIDGE_BACKOFF_MS[Math.min(bridgeRetryStep, BRIDGE_BACKOFF_MS.length - 1)];
  bridgeRetryStep = Math.min(bridgeRetryStep + 1, BRIDGE_BACKOFF_MS.length - 1);
  bridgeRetryTimer = window.setTimeout(async () => {
    bridgeRetryTimer = 0;
    if (!bridgePreferred || source !== 'off' || sourceBusy || document.hidden) return;
    const req = ++audioReqId;
    const probe = await reactor.probeBridge();
    if (req !== audioReqId || !bridgePreferred || source !== 'off' || sourceBusy || document.hidden) return;
    if (!probe.ok) { scheduleBridgeRetry(); return; }
    const res = await reactor.startBridgeAudio();
    if (req !== audioReqId || !bridgePreferred || source !== 'off' || sourceBusy) {
      if (res && res.ok) reactor.stop();
      return;
    }
    if (res && res.ok) {
      bridgeRetryStep = 0;
      source = 'bridge';
      setStatus(res.message);
      syncMusic();
      captionDirty = true;
    } else {
      scheduleBridgeRetry();
    }
  }, delay);
}

async function probeBridgeStatus() {
  const sub = $('pcAudioSub');
  const probe = await reactor.probeBridge();
  if (!sub) return;
  if (probe.ok) {
    sub.textContent = probe.device ? `Bridge ready · ${probe.device}` : 'Bridge ready · Direct Windows audio';
  } else {
    sub.textContent = 'Tidal / Spotify · Auto Bridge or System Audio';
  }
}

async function refreshMicDevices() {
  const row = $('micDeviceRow');
  const sel = $('micDevice');
  if (!row || !sel) return;
  const list = await reactor.listAudioInputs();
  if (!list.length) {
    row.hidden = true;
    return;
  }
  const hasRealLabels = list.some((d) => d.deviceId && d.label && !/^Audio Input \d+$/.test(d.label));
  row.hidden = !(source === 'mic' || hasRealLabels);
  const prev = selectedMicId || sel.value;
  sel.textContent = '';
  for (const d of list) {
    const opt = document.createElement('option');
    opt.value = d.deviceId;
    opt.textContent = d.label;
    sel.appendChild(opt);
  }
  if (prev && list.some((d) => d.deviceId === prev)) sel.value = prev;
  selectedMicId = sel.value || '';
}

function stopNada() {
  nadaOn = false;
  nadaSilent = 0;
  nadaInterrupted = false;
  if (!nada) return;
  try { const p = nada.stop(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch { /* already silent */ }
}

function setStatus(text) { musicStatus.textContent = text || ''; }

function syncMusic() {
  const labels = { off: 'Off', bridge: 'This PC · Bridge', system: 'System Audio', mic: 'Mic / Line-In', demo: 'Demo Pulse', nada: 'Nada Drone' };
  musicState.textContent = labels[source] || 'Off';
  musicState.classList.toggle('live', source !== 'off');
  for (const btn of musicPop.querySelectorAll('.src')) {
    const kind = btn.dataset.source;
    if (kind === 'stop') continue;
    const pressed = kind === 'pc' ? (source === 'bridge' || source === 'system') : kind === source;
    const busy = kind === 'pc' ? (sourceBusy === 'pc' || sourceBusy === 'bridge') : kind === sourceBusy;
    btn.setAttribute('aria-pressed', String(pressed));
    btn.setAttribute('aria-busy', String(busy));
  }
  const micRow = $('micDeviceRow');
  if (micRow && source === 'mic') micRow.hidden = false;
  syncTempo();
}

function syncTempo() {
  $('tempoRow').hidden = source !== 'demo';
  const range = $('tempoRange');
  range.value = String(demoBpm);
  range.style.setProperty('--v', String((demoBpm - BPM_MIN) / (BPM_MAX - BPM_MIN)));
  range.setAttribute('aria-valuetext', `${demoBpm} beats per minute`);
  $('tempoValue').value = String(demoBpm);
  for (const mark of $('tempoRow').querySelectorAll('[data-bpm]')) {
    mark.setAttribute('aria-pressed', String(Number(mark.dataset.bpm) === demoBpm));
  }
}

// The reactor keeps the phase of the beat, so a new tempo glides in without a restart.
function setTempo(bpm) {
  demoBpm = clamp(Math.round(bpm), BPM_MIN, BPM_MAX);
  reactor.setBpm(demoBpm);
  if (source === 'demo') setStatus(reactor.getState().status);
  syncTempo();
  captionDirty = true;
}

function startDemo() {
  const res = reactor.startDemoPulse(demoBpm);
  source = res.ok ? 'demo' : restingSource();
  setStatus(res.message);
}

// Starts or retunes the drone for request `req`. It never decides what the drone means: the
// caller sets `source` (the Music source, or temple sound that sounds over live music). It
// never rejects, and a request that a newer one or Stop overtook answers { stale: true }.
async function startNada(preset, req) {
  try {
    const n = await loadNada();
    if (req !== audioReqId) return { ok: false, stale: true };
    const res = await n.setPreset(preset);
    if (req !== audioReqId) {
      // Nobody is waiting for this drone any more and nothing newer claimed it: keep it silent.
      if (res && res.ok && !nadaOn && !sourceBusy) stopNada();
      return { ok: false, stale: true };
    }
    if (res && res.ok) {
      nadaOn = true;
      nadaSilent = 0;
      return { ok: true };
    }
    nadaOn = false;
    return { ok: false, message: (res && res.error) || 'The drone could not start. Try again.' };
  } catch (err) {
    if (req !== audioReqId) return { ok: false, stale: true };
    console.error('[ekatva] the Nada drone could not start', err);
    stopNada();
    return { ok: false, message: 'The Nada drone could not be loaded.' };
  }
}

// Stop always works, also while a share dialog or a permission prompt is still open: the new
// request id turns whatever is pending into a stale request that cleans up after itself.
function stopAllAudio(message) {
  audioReqId++;
  sourceBusy = '';
  clearBridgeRetry();
  reactor.stop();
  stopNada();
  source = 'off';
  shrineSound = false;
  setStatus(message);
  syncShrineSound();
  syncMusic();
  captionDirty = true;
}

async function chooseSource(kind) {
  if (kind !== 'pc' && kind !== 'bridge' && kind !== 'system' && kind !== 'mic' && kind !== 'nada' && kind !== 'demo') {
    bridgePreferred = false;
    try { window.localStorage.removeItem('yantra-bridge-pref'); } catch {}
    stopAllAudio('Music off. The sculpture breathes on its own.');
    return;
  }
  const cancelNada = kind === 'demo' && sourceBusy === 'nada';
  if (!cancelNada && (sourceBusy || (kind === 'demo' && source === 'demo'))) return;
  if ((kind === 'pc' || isCapture(kind) || kind === 'demo') && capturePending > 0) {
    // The reactor holds one capture at a time. A second prompt on top of an open one would
    // leave a stream running that nothing listens to, and a late answer would end the demo.
    setStatus('An earlier permission prompt is still open. Answer or dismiss it, then choose again.');
    return;
  }
  clearBridgeRetry();
  const req = ++audioReqId;
  if (kind === 'demo') {
    // No prompt and nothing to load. Temple sound from a shrine may keep sounding over it.
    sourceBusy = '';
    if (!shrineSound) stopNada();
    if (source === 'demo') setStatus(reactor.getState().status);
    else startDemo();
    syncShrineSound();
    syncMusic();
    captionDirty = true;
    return;
  }
  sourceBusy = kind;
  syncMusic();
  try {
    if (kind === 'pc' || kind === 'bridge') {
      if (!shrineSound) {
        stopNada();
        if (source === 'nada') source = 'off';
      }
      setStatus('Looking for the audio bridge.');
      const bRes = await reactor.startBridgeAudio();
      if (req !== audioReqId) {
        if (bRes && bRes.ok) reactor.stop();
        return;
      }
      if (bRes && bRes.ok) {
        bridgePreferred = true;
        bridgeRetryStep = 0;
        try { window.localStorage.setItem('yantra-bridge-pref', '1'); } catch {}
        source = 'bridge';
        setStatus(bRes.message);
        probeBridgeStatus();
      } else if (kind === 'pc') {
        // Bridge is not running: fall back seamlessly to browser System Audio share!
        setStatus('Audio bridge not running. Opening browser System Audio share.');
        capturePending++;
        let res = null;
        try {
          res = await reactor.startSystemAudio();
        } finally {
          capturePending--;
        }
        if (req !== audioReqId) {
          if (res && res.ok) reactor.stop();
          return;
        }
        source = res && res.ok ? 'system' : restingSource();
        setStatus((res && res.message) || 'Start the audio bridge, or share system audio.');
      } else {
        source = restingSource();
        setStatus((bRes && bRes.message) || 'Start the audio bridge, or share system audio.');
      }
    } else if (isCapture(kind)) {
      // Temple sound that a shrine started may keep sounding over live music. A drone that was
      // itself the Music source is replaced by the new choice.
      if (!shrineSound) {
        stopNada();
        if (source === 'nada') source = 'off';
      }
      setStatus(kind === 'system' ? 'Waiting for the share dialog.' : 'Waiting for audio input permission.');
      capturePending++;
      let res = null;
      try {
        res = await (kind === 'system' ? reactor.startSystemAudio() : reactor.startMicAudio(selectedMicId || null));
      } finally {
        capturePending--;
      }
      if (req !== audioReqId) {
        // Stop was pressed while the browser was still asking: release what was just granted.
        if (res && res.ok) reactor.stop();
        return;
      }
      source = res && res.ok ? kind : restingSource();
      setStatus((res && res.message) || '');
      if (kind === 'mic' && res && res.ok) refreshMicDevices();
    } else {
      setStatus('Tuning the tanpura.');
      const res = await startNada('tanpura', req);
      if (req !== audioReqId) return;
      if (res.ok) {
        reactor.stop();
        source = 'nada';
        shrineSound = false;       // the Music panel owns the drone now, so it outlives the shrine
        setStatus('Nada Temple Drone is sounding. The field breathes with it.');
      } else {
        if (source === 'nada') source = 'off';
        setStatus(res.message);
      }
    }
  } catch (err) {
    if (req !== audioReqId) return;
    console.error('[ekatva] the audio source could not start', err);
    if (kind === 'pc' || kind === 'bridge' || isCapture(kind)) reactor.stop();
    source = restingSource();
    setStatus('That audio source could not start. Try again.');
  } finally {
    if (req === audioReqId) {
      sourceBusy = '';
      syncShrineSound();
      syncMusic();
      captionDirty = true;
    }
  }
}

// The drone stopped by itself (its audio context was suspended or closed). The interface says
// so, instead of leaving Music lit for a sound that is no longer there.
function nadaWentSilent() {
  const wasSource = source === 'nada';
  stopNada();
  shrineSound = false;
  if (wasSource) {
    source = 'off';
    setStatus('The Nada drone went silent. Choose it again to resume.');
  }
  syncShrineSound();
  syncMusic();
  captionDirty = true;
}

// Reads the drone while it sounds, also when it is only temple sound over live music.
function nadaTelemetry(dt) {
  if (!nadaOn || !nada) return null;
  let t = null;
  try { t = nada.getTelemetry(); } catch { t = null; }
  nadaInterrupted = t?.playbackState === 'suspended' || t?.playbackState === 'interrupted';
  if (t && t.active) { nadaSilent = 0; return t; }
  if (nadaInterrupted) {
    return null;  // Preserve the drone through browser and OS audio interruptions.
  }
  if (sourceBusy) { nadaSilent = 0; return null; }     // a retune is in flight
  nadaSilent += dt;
  if (nadaSilent > NADA_GRACE) nadaWentSilent();
  return null;
}

function sampleMusic(dt) {
  const t = nadaTelemetry(dt);
  if (isReactorSource(source)) {
    const frame = reactor.sample(dt);
    if (!frame.active) {
      // The shared stream or bridge ended, or a new capture request just replaced it.
      const wasBridge = source === 'bridge';
      source = restingSource();
      if (!sourceBusy) setStatus(reactor.getState().status);
      syncMusic();
      captionDirty = true;
      if (wasBridge) scheduleBridgeRetry();
      return null;
    }
    if (frame.status && frame.status !== lastBridgeStatus && !sourceBusy) {
      lastBridgeStatus = frame.status;
      setStatus(frame.status);
    }
    return frame;
  }
  if (source === 'nada') {
    if (!t) return null;
    nadaClock += dt;
    const f = nadaFrame;
    f.active = true;
    f.sub = clamp(t.bass * 1.2);
    f.bass = clamp(t.bass * 1.5);
    f.lowMid = clamp(t.mid * 1.6);
    f.mid = clamp(t.mid * 1.4);
    f.presence = clamp(t.high * 2.0);
    f.air = clamp(t.high * 1.6);
    f.energy = clamp(t.rms * 3.0 + t.bass * 0.4);
    f.flux = clamp(t.pulse);
    f.centroid = clamp(0.3 + t.high * 1.2 - t.bass * 0.2);
    f.kickPulse = clamp(t.pulse * 0.6);
    f.beatPulse = clamp(t.pulse);
    f.beatPhase = (nadaClock * 0.5) % 1;
    f.barPhase = (nadaClock * 0.11) % 1;
    f.bars[0] = f.sub; f.bars[1] = f.bass; f.bars[2] = f.lowMid;
    f.bars[3] = f.mid; f.bars[4] = f.presence; f.bars[5] = f.air;
    const ni = f.inst;
    ni.kick = clamp(t.pulse * 0.28);
    ni.bassline = clamp(t.bass * 1.45);
    ni.snare = clamp(t.pulse * 0.22);
    ni.melody = clamp(t.mid * 1.35 + 0.12 * Math.sin(nadaClock * 0.9));
    ni.chords = clamp(0.35 + t.mid * 1.15);
    ni.hihat = clamp(t.high * 1.65);
    ni.melodyPitch = clamp(0.45 + 0.25 * Math.sin(nadaClock * 0.35) + 0.2 * t.high);
    ni.polyphony = clamp((ni.bassline + ni.melody + ni.chords + ni.hihat) / 2.6);
    ni.harmonicAngle = (nadaClock * 0.14) % (Math.PI * 2);
    ni.chordPulse = clamp(t.pulse * 0.55);
    ni.hihatPulse = clamp(t.high * 1.4);
    f.stemBars[0] = ni.kick; f.stemBars[1] = ni.bassline; f.stemBars[2] = ni.snare;
    f.stemBars[3] = ni.melody; f.stemBars[4] = ni.chords; f.stemBars[5] = ni.hihat;
    return f;
  }
  return null;
}

function drawEq(frame) {
  const src = (frame && frame.stemBars) || (frame && frame.bars) || null;
  for (let i = 0; i < eqBars.length; i++) {
    const v = src ? clamp(src[i]) : 0;
    eqBars[i].style.transform = `scaleY(${(0.04 + 0.96 * v).toFixed(3)})`;
  }
}

// ---------------------------------------------------------------------------
// Sanctuary triptych (Dhyanalinga and Linga Bhairavi)
// ---------------------------------------------------------------------------
let articles = null;
let shrineId = 'dhyanalinga';
let shrineLang = (navigator.language || 'en').toLowerCase().startsWith('nl') ? 'nl' : 'en';
let shrineBaseLang = shrineLang;   // the last choice that is not Sanskrit
let shrineSound = false;           // a shrine started the temple sound that is audible now
let shrinePrior = 'off';           // what `source` was at that moment
let fontsRequested = false;

// The Sanskrit language button exists only on narrow screens, where one wing shows at a time.
// On a wide screen the Sanskrit wing is always in view, so a Sanskrit choice falls back to the
// last NL or EN choice and a visible language button is active again.
const narrowQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 900px)') : null;
function settleShrineLang() {
  if (shrineLang !== 'sa' || (narrowQuery && narrowQuery.matches)) return false;
  shrineLang = shrineBaseLang;
  return true;
}
if (narrowQuery) onMediaChange(narrowQuery, () => { if (settleShrineLang()) renderShrine(); });

function ensureSanskritFonts() {
  if (fontsRequested) return;
  fontsRequested = true;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif+Devanagari:wght@400;600&family=Tiro+Devanagari+Sanskrit:ital@0;1&display=swap';
  document.head.appendChild(link);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function figureFor(photo, lang) {
  if (!photo || !photo.src) return null;
  const fig = el('figure');
  const img = el('img');
  img.loading = 'lazy';
  img.decoding = 'async';
  img.alt = (photo.alt && (photo.alt[lang] || photo.alt.en)) || '';
  img.addEventListener('error', () => fig.remove());
  img.src = photo.src;
  fig.appendChild(img);
  const cap = el('figcaption', '', (photo.caption && (photo.caption[lang] || photo.caption.en)) || '');
  const credit = photo.credit && (photo.credit[lang] || photo.credit.en);
  if (credit) cap.appendChild(el('span', 'credit', credit));
  fig.appendChild(cap);
  return fig;
}

function sadhanaCards(parent, article, lang) {
  for (const s of article.sadhanas || []) {
    const card = el('div', 'sadhana');
    card.appendChild(el('h4', '', s.title[lang] || s.title.en));
    if (s.tag) card.appendChild(el('span', 'tag', s.tag[lang] || s.tag.en));
    card.appendChild(el('p', '', s.desc[lang] || s.desc.en));
    if (s.url) {
      const a = el('a', '', (s.linkLabel && (s.linkLabel[lang] || s.linkLabel.en)) || s.url);
      a.href = s.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      card.appendChild(a);
    }
    parent.appendChild(card);
  }
}

function renderArticleWing(article, lang) {
  const meta = article.meta[lang] || article.meta.en;
  wingLeft.textContent = '';
  wingLeft.lang = lang;
  wingLeft.appendChild(el('p', 'eyebrow', meta.eyebrow));
  wingLeft.appendChild(el('h2', '', meta.title));
  wingLeft.appendChild(el('p', 'subtitle', meta.subtitle));
  wingLeft.appendChild(el('p', 'dedication', meta.dedication));
  const hero = figureFor(article.hero, lang);
  if (hero) wingLeft.appendChild(hero);
  for (const section of article.sections || []) {
    wingLeft.appendChild(el('h3', '', section.heading[lang] || section.heading.en));
    for (const text of section.paragraphs[lang] || section.paragraphs.en || []) wingLeft.appendChild(el('p', 'body', text));
    const fig = figureFor(section.photo, lang);
    if (fig) wingLeft.appendChild(fig);
  }
  wingLeft.appendChild(el('div', 'rule'));
  wingLeft.appendChild(el('h3', '', meta.sadhanaHeading));
  wingLeft.appendChild(el('p', 'body', meta.sadhanaIntro));
  sadhanaCards(wingLeft, article, lang);
  wingLeft.appendChild(el('blockquote', '', meta.closingQuote));
  wingLeft.scrollTop = 0;
}

function renderSanskritWing(article) {
  const meta = article.meta.sa;
  wingRight.textContent = '';
  wingRight.appendChild(el('div', 'seal', article.sanskritSeal));
  wingRight.appendChild(el('p', 'invocation', article.sanskritInvocation));
  wingRight.appendChild(el('h2', '', meta.title));
  wingRight.appendChild(el('p', 'subtitle', meta.subtitle));
  wingRight.appendChild(el('p', 'dedication', meta.dedication));
  for (const section of article.sections || []) {
    if (section.watermark) wingRight.appendChild(el('div', 'watermark', section.watermark));
    wingRight.appendChild(el('h3', '', section.heading.sa));
    for (const text of section.paragraphs.sa || []) wingRight.appendChild(el('p', 'body', text));
  }
  wingRight.appendChild(el('div', 'rule'));
  wingRight.appendChild(el('h3', '', meta.sadhanaHeading));
  wingRight.appendChild(el('p', 'body', meta.sadhanaIntro));
  sadhanaCards(wingRight, article, 'sa');
  wingRight.appendChild(el('blockquote', '', meta.closingQuote));
  wingRight.scrollTop = 0;
}

function currentArticle() {
  return articles ? articles[shrineId] : null;
}

function syncShrineSound() {
  const article = currentArticle();
  const lang = shrineLang === 'sa' ? 'en' : shrineLang;
  const label = article ? (article.meta[lang] || article.meta.en).soundBtn : 'Temple sound';
  sanctSound.textContent = shrineSound ? 'Silence' : label;
  sanctSound.setAttribute('aria-pressed', String(shrineSound));
  sanctSound.setAttribute('aria-busy', String(sourceBusy === 'shrine'));
}

function syncShiftButton() {
  btnShift.title = shrineOpen ? 'Other shrine (Space)' : 'New metamorphosis (Space)';
  if (shrineOpen) btnShift.setAttribute('aria-label', 'Switch to the other shrine');
  else btnShift.removeAttribute('aria-label');
}

function renderShrine() {
  const article = currentArticle();
  sanctuaryEl.dataset.theme = shrineId === 'linga-bhairavi' ? 'bhairavi' : 'dhyana';
  sanctuaryEl.dataset.lang = shrineLang;
  for (const btn of sanctuaryEl.querySelectorAll('[data-shrine]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.shrine === shrineId));
  }
  for (const btn of sanctuaryEl.querySelectorAll('[data-lang]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === shrineLang));
  }
  if (!article) {
    wingLeft.textContent = '';
    wingRight.textContent = '';
    wingLeft.appendChild(el('p', 'loading', 'Opening the sanctuary.'));
    return;
  }
  renderArticleWing(article, shrineLang === 'sa' ? 'en' : shrineLang);
  renderSanskritWing(article);
  syncShrineSound();
}

async function openShrine(id) {
  if (id) shrineId = id;
  if (hudHidden) setHudHidden(false);
  setPanel(null);
  shrineOpen = true;
  document.body.classList.add('sanctuary-open');
  btnShrines.setAttribute('aria-expanded', 'true');
  setOpen(sanctuaryEl, true);
  brain.enterSanctuary(shrineId);
  captionDirty = true;
  ensureSanskritFonts();
  settleShrineLang();
  renderShrine();
  syncShiftButton();
  focusInto(sanctuaryEl);
  wake();
  if (!articles) {
    try {
      const mod = await import('./linga-articles.js');
      articles = mod.LINGA_ARTICLES;
    } catch (err) {
      console.error('[ekatva] the articles could not be loaded', err);
      wingLeft.textContent = '';
      wingLeft.appendChild(el('p', 'loading', 'The article could not be loaded. The sanctuary itself stays open.'));
      return;
    }
    if (shrineOpen) renderShrine();
  }
}

// Ends temple sound that a shrine started, or cancels its start while that is still pending.
// Only what the shrine began is stopped: live music keeps playing, and a drone that was the
// Music source before the shrine borrowed it goes back to its tanpura.
function stopShrineSound() {
  if (!shrineSound && sourceBusy !== 'shrine') return;
  shrineSound = false;
  if (sourceBusy === 'shrine') {
    audioReqId++;
    sourceBusy = '';
  }
  if (sourceBusy === 'nada') {
    // The Music panel is already taking ownership of the drone.
    syncShrineSound();
    return;
  }
  if (shrinePrior === 'nada' && source === 'nada' && nadaOn) {
    startNada('tanpura', audioReqId).then((res) => {
      if (res.stale || res.ok) return;
      if (source === 'nada') source = 'off';
      syncMusic();
      captionDirty = true;
    });
  } else {
    stopNada();
    if (source === 'nada') source = 'off';
  }
  syncMusic();
  syncShrineSound();
  captionDirty = true;
}

function closeShrine() {
  if (!shrineOpen) return;
  shrineOpen = false;
  focusBack(sanctuaryEl, btnShrines);
  document.body.classList.remove('sanctuary-open');
  btnShrines.setAttribute('aria-expanded', 'false');
  setOpen(sanctuaryEl, false);
  stopShrineSound();
  brain.exitSanctuary();
  syncShiftButton();
  captionDirty = true;
  wake();
}

function switchShrine(id) {
  if (!shrineOpen || !id || id === shrineId) return;
  stopShrineSound();
  shrineId = id;
  brain.enterSanctuary(shrineId);
  captionDirty = true;
  renderShrine();
}

async function toggleShrineSound() {
  const article = currentArticle();
  if (!article || sourceBusy) return;
  if (shrineSound) { stopShrineSound(); return; }
  const req = ++audioReqId;
  shrinePrior = source;
  sourceBusy = 'shrine';
  syncShrineSound();
  const res = await startNada(article.nadaPreset || 'sacred-bowls', req);
  if (res.stale || req !== audioReqId) return;
  sourceBusy = '';
  shrineSound = !!res.ok;
  if (res.ok) {
    // Live music keeps driving the field. The drone only takes over when nothing else plays.
    if (!isReactorSource(source)) source = 'nada';
  } else {
    if (source === 'nada') source = 'off';
    toast(res.message);
  }
  syncMusic();
  syncShrineSound();
  captionDirty = true;
}

sanctuaryEl.addEventListener('click', (ev) => {
  const btn = ev.target instanceof Element ? ev.target.closest('button') : null;
  if (!btn) return;
  if (btn.dataset.shrine) {
    switchShrine(btn.dataset.shrine);
  } else if (btn.dataset.lang && btn.dataset.lang !== shrineLang) {
    shrineLang = btn.dataset.lang;
    if (shrineLang !== 'sa') shrineBaseLang = shrineLang;
    renderShrine();
  }
});
sanctSound.addEventListener('click', toggleShrineSound);
sanctClose.addEventListener('click', closeShrine);

// ---------------------------------------------------------------------------
// Direct 4D gestures on the canvas
// ---------------------------------------------------------------------------
const gesture = {
  yaw: 0, pitch: 0, zoom: EKATVA_DEFAULT_ZOOM, xw: 0, yw: 0, engaged: 0,
  px: 0.5, py: 0.5, pActive: 0, pEnergy: 0, pvx: 0, pvy: 0, pRipple: 0, pPress: 0,
  rx: 0.5, ry: 0.5, rAge: 9, rPower: 0, rSeed: 1, rCharge: 0, rShockR: 0, rTear: 0,
};
const riftState = {
  active: false, holding: false, downX: 0, downY: 0,
  x: 0.5, y: 0.5, age: 9, seed: 1.37, powerPeak: 1.05, charge: 0,
};
function triggerRift(nx, ny, boost = 1.0) {
  const escalating = riftState.active && riftState.age < 1.8;
  riftState.x = clamp(nx, 0.02, 0.98);
  riftState.y = clamp(ny, 0.02, 0.98);
  riftState.age = 0;
  riftState.active = true;
  riftState.seed = ((riftState.seed + 13.719 + (Date.now() % 97) * 0.073) % 97) + 1;
  riftState.powerPeak = escalating
    ? Math.min(1.5, riftState.powerPeak + 0.24)
    : clamp(1.08 * boost, 0.6, 1.5);
  gesture.rx = riftState.x;
  gesture.ry = riftState.y;
  gesture.rSeed = riftState.seed;
  if (typeof brain.impulseRift === 'function') brain.impulseRift(riftState.x, riftState.y, riftState.seed, riftState.powerPeak);
}
const hoverState = {
  tx: 0.5, ty: 0.5, inside: false, lastMoveMs: -1e9,
  lastX: 0.5, lastY: 0.5, speedGoal: 0, vxGoal: 0, vyGoal: 0, pressGoal: 0, rippleAge: 4,
};
let canvasRectCache = null;
function refreshCanvasRect() { canvasRectCache = canvas.getBoundingClientRect(); }
window.addEventListener('resize', () => { canvasRectCache = null; }, { passive: true });
function getCanvasRect() {
  if (!canvasRectCache || canvasRectCache.width <= 1) refreshCanvasRect();
  return canvasRectCache;
}
const motion = { zoomTarget: EKATVA_DEFAULT_ZOOM, vYaw: 0, vPitch: 0, vXw: 0, vYw: 0 };
const pointers = new Map();
let drag = null;     // one pointer: orbit, or the fourth dimension with right button or Shift
let pinch = null;    // two fingers: zoom and the fourth dimension
let lastTap = 0;

const radPerPixel = () => 3.6 / Math.max(240, Math.min(window.innerWidth, window.innerHeight));

// The brain adds its own slow pitch on top of the gesture. Keeping the gesture inside the
// window that is left makes the pole limit exact: the camera never flips upside down, and a
// drag that reached the limit turns back at once instead of first crossing a dead stretch.
let pitchLo = -PITCH_LIMIT;
let pitchHi = PITCH_LIMIT;
function readPitchWindow() {
  const base = Number(brain.getInfo().camPitchBase) || 0;
  pitchLo = -PITCH_LIMIT - base;
  pitchHi = PITCH_LIMIT - base;
}

function beginDrag(ev, hyper) {
  drag = {
    id: ev.pointerId, hyper,
    x0: ev.clientX, y0: ev.clientY,
    yaw0: gesture.yaw, pitch0: gesture.pitch, xw0: gesture.xw, yw0: gesture.yw,
    lastA: hyper ? gesture.xw : gesture.yaw,
    lastB: hyper ? gesture.yw : gesture.pitch,
    lastT: performance.now(),
  };
  motion.vYaw = motion.vPitch = motion.vXw = motion.vYw = 0;
}

function beginPinch() {
  const [first, second] = pointers.keys();
  const a = pointers.get(first), b = pointers.get(second);
  pinch = {
    ids: [first, second],
    d0: Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)),
    cx0: (a.x + b.x) / 2, cy0: (a.y + b.y) / 2,
    zoom0: motion.zoomTarget, xw0: gesture.xw, yw0: gesture.yw,
  };
  drag = null;
  riftState.holding = false;
  motion.vYaw = motion.vPitch = motion.vXw = motion.vYw = 0;
}

canvas.addEventListener('pointerdown', (ev) => {
  if (ev.pointerType === 'mouse' && ev.button !== 0 && ev.button !== 2) return;
  const wasMusicOpen = openPanel === 'music';
  if (wasMusicOpen) setPanel(null);
  if (ev.pointerType !== 'mouse') {
    const now = performance.now();
    if (hudHidden && now - lastTap < 340) setHudHidden(false);
    lastTap = now;
  }
  try { canvas.setPointerCapture(ev.pointerId); } catch { /* the pointer may already be gone */ }
  pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (pointers.size === 1) beginDrag(ev, ev.button === 2 || ev.shiftKey);
  else if (pointers.size === 2) beginPinch();
  const r = getCanvasRect();
  if (r.width > 1 && r.height > 1) {
    hoverState.tx = clamp((ev.clientX - r.left) / r.width, 0, 1);
    hoverState.ty = clamp(1 - (ev.clientY - r.top) / r.height, 0, 1);
    hoverState.inside = true;
    hoverState.lastMoveMs = performance.now();
    hoverState.speedGoal = Math.min(1.5, hoverState.speedGoal + 0.95);
    hoverState.pressGoal = 1;
    if (hoverState.rippleAge > 1.8) hoverState.rippleAge = 0;
    if (!wasMusicOpen && pointers.size === 1 && (ev.pointerType !== 'mouse' || ev.button === 0)) {
      riftState.holding = true;
      riftState.downX = ev.clientX;
      riftState.downY = ev.clientY;
      triggerRift(hoverState.tx, hoverState.ty, 1.0);
    }
  }
  canvas.classList.add('dragging');
});

canvas.addEventListener('pointerleave', () => {
  hoverState.inside = false;
  hoverState.pressGoal = 0;
});

canvas.addEventListener('pointermove', (ev) => {
  const rect = getCanvasRect();
  if (rect.width > 1 && rect.height > 1) {
    const nx = clamp((ev.clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp(1 - (ev.clientY - rect.top) / rect.height, 0, 1);
    const nowMs = performance.now();
    const dts = clamp((nowMs - hoverState.lastMoveMs) / 1000, 0.008, 0.12);
    const dxu = nx - hoverState.lastX;
    const dyu = ny - hoverState.lastY;
    const dist = Math.hypot(dxu, dyu);
    if (!hoverState.inside) {
      if (gesture.pActive < 0.02) {
        gesture.px = nx;
        gesture.py = ny;
      }
      hoverState.lastX = nx;
      hoverState.lastY = ny;
    } else if (dist > 1e-4) {
      const ivx = clamp(dxu / dts, -4.5, 4.5);
      const ivy = clamp(dyu / dts, -4.5, 4.5);
      hoverState.vxGoal += (ivx - hoverState.vxGoal) * 0.45;
      hoverState.vyGoal += (ivy - hoverState.vyGoal) * 0.45;
      const spd = Math.hypot(ivx, ivy);
      hoverState.speedGoal = Math.min(1.5, Math.max(hoverState.speedGoal, 0.25 + spd * 0.65));
      // Only spawn a fresh expanding ring once the prior ring has fully decayed (~<5%), preventing mid-flight pops.
      if (spd > 0.65 && hoverState.rippleAge > 2.4) hoverState.rippleAge = 0;
      hoverState.lastX = nx;
      hoverState.lastY = ny;
    }
    hoverState.tx = nx;
    hoverState.ty = ny;
    hoverState.inside = true;
    hoverState.lastMoveMs = nowMs;
  }
  const p = pointers.get(ev.pointerId);
  if (!p) return;
  p.x = ev.clientX;
  p.y = ev.clientY;
  const k = radPerPixel();
  if (riftState.holding && Math.hypot(ev.clientX - riftState.downX, ev.clientY - riftState.downY) > 22) {
    riftState.holding = false;
  }
  if (pinch && pointers.size >= 2) {
    if (!pinch.ids.includes(ev.pointerId)) return;
    const [first, second] = pinch.ids;
    const a = pointers.get(first), b = pointers.get(second);
    const d = Math.max(24, Math.hypot(a.x - b.x, a.y - b.y));
    const wanted = pinch.zoom0 * (pinch.d0 / d);
    motion.zoomTarget = clamp(wanted, ZOOM_MIN, ZOOM_MAX);
    // At a zoom limit the pinch origin follows the fingers, so the way back responds at once.
    if (motion.zoomTarget !== wanted) { pinch.zoom0 = motion.zoomTarget; pinch.d0 = d; }
    gesture.xw = pinch.xw0 + ((a.x + b.x) / 2 - pinch.cx0) * k * 0.8;
    gesture.yw = pinch.yw0 + ((a.y + b.y) / 2 - pinch.cy0) * k * 0.8;
    return;
  }
  if (!drag || drag.id !== ev.pointerId) return;
  // Values come from the press origin, never from accumulated deltas, so a drag is exact.
  const dx = ev.clientX - drag.x0;
  const dy = ev.clientY - drag.y0;
  const now = performance.now();
  const dtMs = Math.max(4, now - drag.lastT);
  let a;
  let b;
  if (drag.hyper) {
    a = gesture.xw = drag.xw0 + dx * k * 0.8;
    b = gesture.yw = drag.yw0 + dy * k * 0.8;
  } else {
    a = gesture.yaw = drag.yaw0 + dx * k;
    const wanted = drag.pitch0 + dy * k;
    b = gesture.pitch = clamp(wanted, pitchLo, pitchHi);
    // Past the pole limit the press origin slides along with the pointer.
    if (b !== wanted) drag.y0 += (wanted - b) / k;
  }
  const va = clamp(((a - drag.lastA) / dtMs) * 1000, -6, 6);
  const vb = clamp(((b - drag.lastB) / dtMs) * 1000, -6, 6);
  if (drag.hyper) {
    motion.vXw += (va - motion.vXw) * 0.35;
    motion.vYw += (vb - motion.vYw) * 0.35;
  } else {
    motion.vYaw += (va - motion.vYaw) * 0.35;
    motion.vPitch += (vb - motion.vPitch) * 0.35;
  }
  drag.lastA = a;
  drag.lastB = b;
  drag.lastT = now;
});

function endPointer(ev, cancelled = false) {
  if (!pointers.has(ev.pointerId)) return;
  pointers.delete(ev.pointerId);
  try { canvas.releasePointerCapture(ev.pointerId); } catch { /* already released */ }
  if (pinch) {
    if (pointers.size < 2) pinch = null;
    else if (!pinch.ids.every(id => pointers.has(id))) beginPinch();
  }
  if (drag && drag.id === ev.pointerId) {
    // A hand that rested before letting go leaves the form still: no surprise spin.
    if (performance.now() - drag.lastT > 90) motion.vYaw = motion.vPitch = motion.vXw = motion.vYw = 0;
    drag = null;
  }
  if (pointers.size === 1) {
    const [id, p] = Array.from(pointers.entries())[0];
    beginDrag({ pointerId: id, clientX: p.x, clientY: p.y }, false);
  }
  if (pointers.size === 0) {
    canvas.classList.remove('dragging');
    hoverState.pressGoal = 0;
    if (riftState.holding) {
      const heldCharge = riftState.charge;
      riftState.holding = false;
      // Surge energy smoothly in-place after a deliberate hold without snapping age or reseeding the active constellation.
      if (!cancelled && heldCharge > 0.35 && riftState.active) {
        riftState.powerPeak = Math.min(1.5, Math.max(riftState.powerPeak, 1.15 + 0.35 * heldCharge));
        if (heldCharge > 0.55 && typeof brain.impulseRift === 'function') {
          brain.impulseRift(riftState.x, riftState.y, riftState.seed, riftState.powerPeak);
        }
      }
    }
  }
}
canvas.addEventListener('pointerup', (ev) => endPointer(ev, false));
canvas.addEventListener('pointercancel', (ev) => endPointer(ev, true));
canvas.addEventListener('lostpointercapture', (ev) => endPointer(ev, true));
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
canvas.addEventListener('dblclick', () => { if (hudHidden) setHudHidden(false); });
canvas.addEventListener('wheel', (ev) => {
  ev.preventDefault();
  const unit = ev.deltaMode === 1 ? 32 : ev.deltaMode === 2 ? 600 : 1;
  const gain = ev.ctrlKey ? 0.0075 : 0.0011;     // ctrlKey marks a trackpad pinch
  motion.zoomTarget = clamp(motion.zoomTarget * Math.exp(ev.deltaY * unit * gain), ZOOM_MIN, ZOOM_MAX);
}, { passive: false });

function updateGesture(dt) {
  const held = !!(drag || pinch);
  if (!held) {
    gesture.yaw += motion.vYaw * dt;
    gesture.pitch += motion.vPitch * dt;
    gesture.xw += motion.vXw * dt;
    gesture.yw += motion.vYw * dt;
    const decay = Math.exp(-dt * 2.4);     // velvety inertia
    motion.vYaw *= decay;
    motion.vPitch *= decay;
    motion.vXw *= decay;
    motion.vYw *= decay;
  }
  readPitchWindow();
  if (gesture.pitch < pitchLo || gesture.pitch > pitchHi) {
    gesture.pitch = clamp(gesture.pitch, pitchLo, pitchHi);
    motion.vPitch = 0;                     // inertia rests against the pole, it does not push through
  }
  gesture.zoom += (motion.zoomTarget - gesture.zoom) * (1 - Math.exp(-dt * 7));
  const spinning = Math.abs(motion.vYaw) + Math.abs(motion.vPitch) + Math.abs(motion.vXw) + Math.abs(motion.vYw) > 0.05;
  const goal = held || spinning ? 1 : 0;
  gesture.engaged += (goal - gesture.engaged) * (1 - Math.exp(-dt * (goal ? 10 : 0.45)));

  // Smooth spring-physics cursor field for tactile hover interaction (zero when idle).
  const idleS = (performance.now() - hoverState.lastMoveMs) / 1000;
  const activeGoal = hoverState.inside && idleS < 2.6 ? 1 : 0;
  const posK = 1 - Math.exp(-dt * 18);
  gesture.px += (hoverState.tx - gesture.px) * posK;
  gesture.py += (hoverState.ty - gesture.py) * posK;
  gesture.pActive += (activeGoal - gesture.pActive) * (1 - Math.exp(-dt * (activeGoal ? 11 : 1.1)));
  if (gesture.pActive < 0.0008 && !activeGoal) gesture.pActive = 0;
  const velDecay = Math.exp(-dt * 6.5);
  hoverState.vxGoal *= velDecay;
  hoverState.vyGoal *= velDecay;
  hoverState.speedGoal *= Math.exp(-dt * 2.6);
  const vK = 1 - Math.exp(-dt * 14);
  gesture.pvx += (hoverState.vxGoal - gesture.pvx) * vK;
  gesture.pvy += (hoverState.vyGoal - gesture.pvy) * vK;
  const targetEnergy = clamp(hoverState.speedGoal + 0.35 * hoverState.pressGoal, 0, 1.5);
  gesture.pEnergy += (targetEnergy - gesture.pEnergy) * (1 - Math.exp(-dt * (targetEnergy > gesture.pEnergy ? 16 : 2.8)));
  if (gesture.pEnergy < 0.0008 && targetEnergy < 0.0008) gesture.pEnergy = 0;
  hoverState.rippleAge = Math.min(8, hoverState.rippleAge + dt);
  gesture.pRipple = hoverState.rippleAge;
  gesture.pPress += (hoverState.pressGoal - gesture.pPress) * (1 - Math.exp(-dt * 10));

  // Worldshattering Dimensional Rift envelope (strictly 0 when idle, holds open while pressed)
  const chargeGoal = riftState.holding ? 1 : 0;
  riftState.charge += (chargeGoal - riftState.charge) * (1 - Math.exp(-dt * (chargeGoal ? 2.4 : 4.2)));
  if (riftState.charge < 0.0005 && !chargeGoal) riftState.charge = 0;
  if (riftState.active) {
    // While holding down near the click origin, slow & suspend time inside the open portal so it stays blazing wide open until release
    const ageRate = riftState.holding && riftState.age > 0.35 ? 0.25 : 1.0;
    riftState.age = riftState.holding
      ? Math.min(1.70, riftState.age + dt * ageRate)
      : riftState.age + dt;
    const a = riftState.age;
    const life = 4.65;
    if (a >= life && !riftState.holding) {
      riftState.active = false;
      riftState.age = 9;
      gesture.rAge = 9;
      gesture.rPower = 0;
      gesture.rTear = 0;
      gesture.rShockR = 0;
      gesture.rCharge = 0;
    } else {
      const open = Math.min(1, a / 0.09);
      const openEase = open * open * (3 - 2 * open);
      const heal = 1 - clamp((a - 2.15) / (life - 2.15), 0, 1);
      const healEase = heal * heal * (3 - 2 * heal);
      const tearHold = 1 - clamp((a - 1.75) / 2.25, 0, 1);
      const tearEase = openEase * tearHold * tearHold * (3 - 2 * tearHold);
      gesture.rx = riftState.x;
      gesture.ry = riftState.y;
      gesture.rAge = a;
      gesture.rPower = clamp(riftState.powerPeak * openEase * healEase + 0.32 * riftState.charge, 0, 1.5);
      gesture.rSeed = riftState.seed;
      gesture.rCharge = riftState.charge;
      gesture.rShockR = clamp(a * 1.38 + 0.24 * riftState.charge, 0, 2.8);
      gesture.rTear = clamp(tearEase * (0.85 + 0.35 * riftState.charge), 0, 1.25);
    }
  } else {
    gesture.rAge = 9;
    gesture.rPower = 0;
    gesture.rTear = 0;
    gesture.rShockR = 0;
    gesture.rCharge = 0;
  }
}

// ---------------------------------------------------------------------------
// Keyboard
// ---------------------------------------------------------------------------
window.addEventListener('keydown', (ev) => {
  if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const t = ev.target instanceof Element ? ev.target : null;
  const tag = t ? t.tagName : '';
  const typing = !!t && (t.isContentEditable || tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && t.type !== 'range'));
  if (typing) return;
  const onControl = tag === 'BUTTON' || tag === 'A' || tag === 'INPUT';
  const inWing = !!t && !!t.closest('.wing');
  const key = ev.key;

  if (key === 'Escape') {
    if (openPanel) setPanel(null);
    else if (shrineOpen) closeShrine();
    else if (hudHidden) setHudHidden(false);
    return;
  }
  if (key === ' ' || key === 'Spacebar') {
    if (onControl || inWing) return;    // let buttons press and a focused article scroll
    ev.preventDefault();
    if (!ev.repeat) doShift();
    return;
  }
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    if (tag === 'INPUT' || inWing || shrineOpen || t?.closest('#alchemy, #musicPop')) return;
    ev.preventDefault();
    if (ev.repeat) return;
    if (key === 'ArrowLeft') doPrevious();
    else doNext();
    return;
  }
  if (ev.repeat) return;
  if (key.length === 1 && key >= '0' && key <= '7') {
    if (key === '0') { setUniverse('auto'); if (!shrineOpen) toast('Universe: Auto'); }
    else {
      const f = EKATVA_ANATOMIES[Number(key) - 1];
      setUniverse(f.index);
      if (!shrineOpen) toast(`Universe: ${f.name}`);
    }
    return;
  }
  if (key === '[' || key === ']') {
    if (shrineOpen) return;
    const v = brain.stepVariation(key === ']' ? 1 : -1);
    if (v) {
      captionDirty = true;
      syncAlchemy();
      toast(`Variation: ${v.name}`);
    }
    return;
  }
  switch (key.toLowerCase()) {
    case 'l': toggleLock(); break;
    case 'c': toggleChorus(); break;
    case 'a': togglePanel('alchemy'); break;
    case 'm': togglePanel('music'); break;
    case 'w': {
      if (shrineOpen) break;
      const m = brain.cycleWarp();
      captionDirty = true;
      syncAlchemy();
      toast(m ? `Transition: ${m.name}` : 'Transition: Auto');
      break;
    }
    case 'b': {
      if (shrineOpen) break;
      const on = brain.toggleFuseMode();
      captionDirty = true;
      syncAlchemy();
      toast(on ? 'Fuse on. Two worlds weave together.' : 'Fuse off.');
      break;
    }
    case 'f': toggleFullscreen(); break;
    case 'h': setHudHidden(!hudHidden); break;
    case 's': saveSnapshot(); break;
    default: break;
  }
});

// ---------------------------------------------------------------------------
// Pill wiring
// ---------------------------------------------------------------------------
function onPill(button, handler) {
  button.addEventListener('click', (ev) => { handler(ev); releaseFocus(ev); });
}
onPill(btnPrev, doPrevious);
onPill(btnShift, doShift);
onPill(btnAuto, toggleLock);
onPill(btnMusic, () => togglePanel('music'));
onPill(btnAlchemy, () => togglePanel('alchemy'));
onPill(btnShrines, () => { if (shrineOpen) closeShrine(); else openShrine(); });
onPill(btnSnap, saveSnapshot);
onPill(btnFull, toggleFullscreen);
onPill(btnHide, () => setHudHidden(true));
for (const btn of musicPop.querySelectorAll('.src')) {
  btn.addEventListener('click', () => chooseSource(btn.dataset.source));
}
if ($('micDevice')) {
  $('micDevice').addEventListener('change', () => {
    selectedMicId = $('micDevice').value || '';
    if (source === 'mic') chooseSource('mic');
  });
}
$('tempoRange').addEventListener('input', (ev) => setTempo(ev.target.valueAsNumber));
bindTouchRange($('tempoRange'));
for (const mark of $('tempoRow').querySelectorAll('[data-bpm]')) {
  mark.addEventListener('click', () => setTempo(Number(mark.dataset.bpm)));
}
const ensembleButtons = Array.from(document.querySelectorAll('#ensembleRow [data-ensemble]'));
function syncEnsembleUI() {
  for (const btn of ensembleButtons) {
    const v = Number(btn.dataset.ensemble);
    btn.setAttribute('aria-pressed', String(Math.abs(v - ensembleGain) < 0.12));
  }
}
for (const btn of ensembleButtons) {
  btn.addEventListener('click', () => {
    ensembleGain = clamp(Number(btn.dataset.ensemble), 0, 1.6);
    if (typeof brain.setEnsembleGain === 'function') brain.setEnsembleGain(ensembleGain);
    try { window.localStorage.setItem('yantra-ensemble-gain', String(ensembleGain)); } catch {}
    syncEnsembleUI();
  });
}
syncEnsembleUI();
for (const btn of document.querySelectorAll('[data-close]')) {
  btn.addEventListener('click', () => setPanel(null));
}

// ---------------------------------------------------------------------------
// Caption and live accent colours
// ---------------------------------------------------------------------------
let hudClock = 0;
let lastAnatomy = '';
let lastWhisper = '';
let lastAccent = '';
let lastPrimary = '';
let whisperTimer = 0;

function setWhisper(text) {
  if (text === lastWhisper) return;
  lastWhisper = text;
  caption.classList.toggle('no-whisper', !text);
  capWhisper.classList.add('fading');
  window.clearTimeout(whisperTimer);
  whisperTimer = window.setTimeout(() => {
    capWhisper.textContent = text;
    capWhisper.classList.remove('fading');
  }, 260);
}

// The caption describes a brief wait. Rendering can still recover on a later frame.
const WARMING_DELAY_MS = 600, WARMING_LIMIT_MS = 12000;
let warmingKey = '';
let warmingSince = 0;
const warmingVoices = [];
function chorusWarming(c) {
  let wanted = 0, ready = 0;
  for (let i = 0; i < c.weights.length; i++) if (c.weights[i] > 0) wanted++;
  wanted = Math.min(wanted, c.limit);
  for (const s of c.slots) if (s.live && c.weights[s.id] > 0) ready++;
  if (!engine || ready >= wanted) { warmingKey = ''; return ''; }
  warmingVoices.length = 0;
  for (let i = 0; i < c.weights.length; i++) {
    if (c.weights[i] > 0) warmingVoices.push(i + ':' + brain.getChorusVariation(i));
  }
  const now = performance.now();
  const key = c.mode + '/' + warmingVoices.join(',');
  if (key !== warmingKey) {
    warmingKey = key;
    warmingSince = now;
  }
  const elapsed = now - warmingSince;
  return elapsed >= WARMING_DELAY_MS && elapsed < WARMING_LIMIT_MS ? 'warming ' + ready + '/' + wanted : '';
}

function updateHud(dt, frame) {
  if (openPanel === 'music') drawEq(frame);
  hudClock += dt;
  if (hudClock < 0.2 && !captionDirty) return;
  hudClock = 0;
  captionDirty = false;

  const info = brain.getInfo();
  const state = brain.getState();
  const heading = state.chorus.active && state.chorus.total ? CHORUS_MODES[state.chorus.mode].name : info.fuseMode && info.partnerName
    ? `${info.familyName} × ${info.partnerName}`
    : info.title;
  if (heading !== lastAnatomy) {
    lastAnatomy = heading;
    capAnatomy.textContent = heading;
  }
  let whisper = info.sutraLine;
  if (info.sanctuaryId) {
    whisper = info.sutraLine;
  } else if (info.preparing) {
    whisper = `Preparing ${info.preparing}`;
  } else if (info.fuseMode && info.partnerName) {
    whisper = `${info.warpShort} Fuse`;
  } else if (frame && frame.active && (source === 'bridge' || source === 'system' || source === 'mic' || source === 'demo') && info.chapterAge >= 5.0) {
    const bpm = Math.round(frame.bpm || 0);
    if (frame.exclusiveWarning) whisper = 'Turn off Tidal Exclusive Mode';
    else whisper = bpm > 0 ? `${bpm} BPM · ${frame.section || 'listening'}` : 'Listening';
  } else if (info.phase === 'morph' && info.morph > 0.35 && info.chapter && info.chapter.family !== state.familyA) {
    whisper = info.variationName ? `${info.familyName} · ${info.variationName}` : `into ${info.familyName}`;
  } else if (info.variationName) {
    whisper = info.warpPin !== 'auto' ? `${info.variationName} · ${info.warpShort}` : info.variationName;
  } else if (info.warpPin !== 'auto') {
    whisper = whisper ? `${whisper} · ${info.warpShort}` : info.warpShort;
  }
  if (state.chorus.active && state.chorus.total) {
    const names = [];
    for (let i = 0; i < EKATVA_ANATOMIES.length; i++) {
      const w = state.chorus.weights[i];
      if (w > 0) names.push([w, EKATVA_ANATOMIES[i].short]);
    }
    names.sort((a, b) => b[0] - a[0]);
    whisper = names.length
      ? names.slice(0, 2).map((x) => x[1]).join(' · ') + (names.length > 2 ? ` +${names.length - 2}` : '')
      : 'Neural Chorus';
    const warming = chorusWarming(state.chorus);
    if (warming) whisper += ` · ${warming}`;
  } else {
    warmingKey = '';
  }
  setWhisper(whisper || '');

  const accent = rgbCss(state.colAccent);
  const primary = rgbCss(state.colPrimary);
  if (accent !== lastAccent) { lastAccent = accent; document.documentElement.style.setProperty('--accent', accent); }
  if (primary !== lastPrimary) { lastPrimary = primary; document.documentElement.style.setProperty('--primary', primary); }

  btnPrev.disabled = !info.canGoBack;
  if (openPanel === 'alchemy') syncAlchemy();
}

// ---------------------------------------------------------------------------
// Frame loop
// ---------------------------------------------------------------------------
let lastTime = null;
let engineStartedAt = 0;
let rafId = 0;
function recoverNadaOnGesture() {
  if (nadaOn && nadaInterrupted) nada?.resumePlayback();
}
window.addEventListener('pointerup', recoverNadaOnGesture);
window.addEventListener('keydown', recoverNadaOnGesture);

function resetFrameClock() {
  lastTime = null;
  resetPaceWindow();
  engine?.resetTiming();
}

function startLoop() {
  if (rafId || document.hidden) return;
  resetFrameClock();
  rafId = window.requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    window.cancelAnimationFrame(rafId);
    rafId = 0;
    resetFrameClock();
  } else {
    reactor.resumeAnalysis();
    if (nadaOn) nada?.resumePlayback();
    nadaSilent = 0;
    pace.floor = 0;
    pace.descent = null;
    scheduleBridgeRetry();
    startLoop();
  }
});

// Adaptive resolution. A world that keeps missing its frames gives up some pixels, in at most
// two steps, and gets them back once it runs smoothly. A sustained Fuse counts as
// one scene. Ordinary journeys keep their scale. ?drs=off holds full resolution.
const SCALE_STEPS = [1, 0.9, 0.8];
const adaptiveScale = (params.get('drs') || '').toLowerCase() !== 'off';
const pace = {
  step: 0, world: null, rest: 0, clock: 0, frames: 0, slow: 0, smooth: 0,
  descent: null, climb: null, probe: null, floor: 0,
  failedClimbs: [], failedSlots: [], nextProbe: 0, monitorMs: 0,
};

function stopPaceProbe() {
  pace.probe?.fence?.dispose();
  pace.probe = null;
}

function resetPaceWindow() {
  pace.rest = pace.clock = pace.frames = pace.slow = pace.smooth = 0;
  stopPaceProbe();
}

function setPaceStep(step) {
  engine.setRenderScale(SCALE_STEPS[step]);
  pace.step = step;
  resetPaceWindow();
}

function paceWorld(state) {
  const c = state.chorus;
  if (c.active && c.slots.length > 1) {
    let voices = '';
    for (let i = 0; i < c.weights.length; i++) if (c.weights[i] > 0) voices += (voices ? ',' : '') + i;
    return 'chorus:' + c.mode + ':' + voices;
  }
  if (c.active && c.slots.length === 1) return c.slots[0].id + ':' + c.slotViews[0].variationA;
  const moving = (state.familyA !== state.familyB || state.variationA !== state.variationB)
    && state.morph > 0.0005 && state.morph < 0.9995;
  if (moving) return state.fuseMode ? state.transitionKey : null;
  return state.morph >= 0.9995
    ? `${state.familyB}:${state.variationB}`
    : `${state.familyA}:${state.variationA}`;
}

// Never freeze frames to probe GPU cadence; use smooth non-blocking EMA pacing instead
// so playback never stutters when adjusting resolution on heavy scenes.
function startPaceProbe(ms, limit = null, monitor = false) {
  if (monitor) {
    pace.nextProbe = performance.now() + 30000;
    pace.monitorMs = ms;
    pace.slow = 0;
    return;
  }
  pace.descent = { step: pace.step, limit, ms };
  if (limit != null) {
    brain.getState().chorus.limit--;
    resetPaceWindow();
  } else {
    setPaceStep(pace.step + 1);
  }
}

function rememberFailedClimb(failures, index, ms) {
  const delay = Math.min(60000 * 10, (failures[index]?.delay ?? 45000) * 2);
  failures[index] = { ms, delay, retryAt: performance.now() + delay };
}

function canRetryClimb(failure, ms) {
  return !failure || ms < failure.ms * 0.9 || performance.now() >= failure.retryAt;
}

function skipPaceProbeFrame(world, dt) {
  const probe = pace.probe;
  if (!probe) return false;
  if (!dt || world !== pace.world) {
    resetPaceWindow();
    return false;
  }
  // Sample only intervals after the last scene draw retired. Bound the number
  // of held callbacks even when compilation or a busy GPU delays that draw.
  probe.callbacks++;
  if (probe.drained) {
    probe.frames++;
    probe.clock += dt;
    probe.longest = Math.max(probe.longest, dt);
  } else {
    probe.drained = !probe.fence || probe.fence.ready();
  }
  if (probe.frames < 3 && probe.callbacks < 5) {
    if (engine.holdFrame()) return true;
    resetPaceWindow();
    return false;
  }
  stopPaceProbe();
  const idleMs = 1000 * probe.clock / 3;
  const jitteredCap = idleMs >= probe.ms * 0.78 && probe.longest * 1000 >= probe.ms * 1.15;
  if (probe.frames === 3 && (idleMs >= probe.ms * 0.92 || jitteredCap)) {
    pace.floor = probe.ms;
    pace.slow = 0;
  } else if (probe.monitor) {
    pace.nextProbe = performance.now() + 30000;
    pace.monitorMs = probe.ms;
    pace.slow = 0;
  } else {
    pace.descent = { step: pace.step, limit: probe.limit, ms: probe.ms };
    if (probe.limit != null) {
      brain.getState().chorus.limit--;
      resetPaceWindow();
    } else setPaceStep(pace.step + 1);
  }
  return false;
}

function steerScale(world, dt) {
  if (world == null || dt <= 0 || !engine.isFullFrame()) {
    resetPaceWindow();
    return;
  }
  if (world !== pace.world) {
    pace.world = world;
    pace.descent = pace.climb = null;
    pace.floor = 0;
    pace.nextProbe = 0;
    pace.failedClimbs.length = 0;
    pace.failedSlots.length = 0;
    resetPaceWindow();
  }
  pace.rest += dt;
  if (pace.rest < 1.5) return;
  // Measure whole windows, including missed refreshes. Sampling the last
  // few frames can miss a recurring 16/33 ms cadence in a two-world Fuse.
  pace.clock += dt;
  pace.frames++;
  if (pace.clock < 0.5) return;
  const ms = 1000 * pace.clock / pace.frames;
  const chorus = world.startsWith('chorus:') ? brain.getState().chorus : null;
  const recovery = chorus ? 20 : 12;
  pace.clock = pace.frames = 0;
  const atFloor = pace.floor > 0 && Math.abs(ms - pace.floor) < pace.floor * 0.08;
  if (!atFloor) pace.floor = 0;
  if (ms > 23 && !atFloor) {
    pace.smooth = 0;
    if (++pace.slow < 6) return;
    if (pace.climb) {
      const { step, limit, ms: before } = pace.climb;
      pace.climb = null;
      if (limit != null) {
        rememberFailedClimb(pace.failedSlots, limit, before);
        chorus.limit = limit;
        resetPaceWindow();
      } else {
        rememberFailedClimb(pace.failedClimbs, step, before);
        setPaceStep(step);
      }
    } else if (pace.step < SCALE_STEPS.length - 1) {
      if (pace.descent) {
        if (ms < pace.descent.ms * 0.93) pace.descent = { step: pace.step, ms };
        setPaceStep(pace.step + 1);
      } else {
        startPaceProbe(ms);
      }
    } else if (pace.descent) {
      const { step, limit, ms: before } = pace.descent;
      if (ms > before * 0.93) {
        pace.floor = before;
        if (limit != null) chorus.limit = limit;
        if (step !== pace.step) setPaceStep(step);
      }
      pace.descent = null;
      resetPaceWindow();
    } else if (chorus && chorus.limit > 2 && chorus.slots.length > 2) {
      startPaceProbe(ms, chorus.limit);
    } else if (performance.now() >= pace.nextProbe ||
        Math.abs(ms - pace.monitorMs) > pace.monitorMs * 0.12) {
      // Even at the minimum scale a newly throttled display can give us
      // enough headroom to restore quality at its lower cadence.
      startPaceProbe(ms, null, true);
    }
  } else if (ms < 18 || atFloor) {
    pace.slow = 0;
    if (!atFloor) pace.floor = 0;
    pace.descent = null;
    pace.smooth += 0.5;
    if (pace.smooth >= recovery) {
      pace.climb = null;
      const failedAt = chorus && pace.failedSlots[chorus.limit];
      if (chorus && chorus.limit < engine.getTier().maxChorusSlots &&
          chorus.slots.length === chorus.limit &&
          chorus.weights.some((w, id) => w > 0 && !chorus.slots.some(s => s.id === id)) &&
          canRetryClimb(failedAt, ms)) {
        pace.climb = { limit: chorus.limit, ms };
        chorus.limit++;
        resetPaceWindow();
        return;
      }
    }
    const failedAt = pace.failedClimbs[pace.step];
    if (pace.step > 0 && pace.smooth >= recovery && canRetryClimb(failedAt, ms)) {
      pace.climb = { step: pace.step, ms };
      setPaceStep(pace.step - 1);
    }
  } else {
    pace.slow = pace.smooth = 0;
  }
}

function frame(now) {
  rafId = 0;
  if (document.hidden) return;
  rafId = window.requestAnimationFrame(frame);
  const elapsed = lastTime == null ? 0 : (now - lastTime) / 1000;
  const dt = clamp(elapsed, 0, 0.1);
  lastTime = now;

  updateGesture(dt);
  const music = sampleMusic(dt);
  const state = brain.step(dt, music, gesture);

  if (engine && !contextLost) {
    try {
      const world = adaptiveScale ? paceWorld(state) : null;
      const interval = elapsed > 1 ? 0 : Math.min(elapsed, .25);
      const probing = adaptiveScale && pace.probe !== null;
      const skipDraw = probing && skipPaceProbeFrame(world, interval);
      const presented = !skipDraw && engine.render(state, dt);
      // The skipped callbacks are not presented-frame intervals.
      if (adaptiveScale && !probing) steerScale(presented ? world : null, interval);
      renderErrors = 0;
      if (!firstFrameShown) {
        if (!engineStartedAt) engineStartedAt = now;
        if (presented) {
          firstFrameShown = true;
          veilNote.hidden = true;
          veil.classList.add('gone');
        } else if (now - engineStartedAt > 10000 && veilNote.hidden) {
          showVeilNote('The first scene is taking longer to prepare.');
        }
      }
    } catch (err) {
      renderErrors++;
      if (renderErrors === 1) console.error('[ekatva] render error', err);
      if (renderErrors === 240) toast('The renderer reported an error. Press Space for another scene, or open the Classic Studio from Alchemy.', 6000);
    }
  }
  updateHud(dt, music);
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
buildAlchemy();
syncAlchemy();
syncLock();
syncMusic();
syncFullscreen();
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
wake();

if (urlMusic === 'demo') {
  startDemo();
  syncMusic();
} else if (bridgePreferred) {
  scheduleBridgeRetry();
}

// A small handle for automated tests and for curious hands in the console.
window.__ekatva = {
  brain, reactor, gesture, triggerRift,
  get engine() { return engine; },
  get source() { return source; },
  worlds: EKATVA_ANATOMIES,
  rebuildWarpChips,
  syncAlchemy,
  setPanel,
  openShrine,
  closeShrine,
};

// Exact engine metrics (GPU name, frame time, render size, active program) for automated checks.
window.__ekatvaMetrics = () => {
  if (!engine) return null;
  try { return engine.getMetrics(); } catch (err) { return { error: String((err && err.message) || err) }; }
};

bootEngine();
startLoop();
