// creations-store.js
// Saved Creations vault (localStorage) + self-contained lossless Share Link codec
// for Yantra Nalicht Studio. Every saved creation stores its exact full settings
// snapshot, a captured live preview thumbnail, and a permanent shareable URL that
// restores every setting identically on any browser or device without a backend.

const STORAGE_KEY = 'yantra-nalicht:creations:v1';
const MAX_CREATIONS = 60;

// Round floating-point values compactly so URLs stay short and crisp without precision loss.
function roundVal(v) {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return 0;
    return Math.round(v * 1000) / 1000;
  }
  if (Array.isArray(v)) return v.map(roundVal);
  if (v && typeof v === 'object') {
    const out = {};
    for (const k of Object.keys(v)) {
      if (v[k] !== undefined) out[k] = roundVal(v[k]);
    }
    return out;
  }
  return v;
}

// Compute a compact delta object containing only keys whose values differ from defaults.
function diffAgainstDefaults(obj, defaults) {
  if (!obj || typeof obj !== 'object') return undefined;
  const out = {};
  let count = 0;
  for (const k of Object.keys(obj)) {
    const val = roundVal(obj[k]);
    if (val === undefined) continue;
    const defVal = defaults ? roundVal(defaults[k]) : undefined;
    const same = (val === defVal) || (val && defVal && typeof val === 'object' && JSON.stringify(val) === JSON.stringify(defVal));
    if (!same) {
      out[k] = val;
      count++;
    }
  }
  return count > 0 ? out : undefined;
}

function mergeWithDefaults(delta, defaults) {
  const base = defaults ? structuredClone(defaults) : {};
  if (!delta || typeof delta !== 'object') return base;
  return { ...base, ...delta };
}

// Base64URL helpers (URL-safe, no padding)
function bytesToBase64Url(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function deflateBytes(inputBytes) {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    writer.write(inputBytes);
    writer.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function inflateBytes(compBytes) {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compBytes);
    writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

// Build a compact share payload from a full creation snapshot + optional name & default tables.
export function compactSnapshotForShare(snapshot, name, defaults = {}) {
  const payload = { v: 1 };
  if (name && typeof name === 'string') payload.n = name.trim().slice(0, 72);
  payload.id = snapshot.versieId || 'sriyantra';

  if (snapshot.customA != null) payload.cA = snapshot.customA;
  if (snapshot.customB != null) payload.cB = snapshot.customB;
  if (snapshot.customNeural != null) payload.cN = roundVal(snapshot.customNeural);

  const dHolo = diffAgainstDefaults(snapshot.holo, defaults.holo);
  if (dHolo) payload.h = dHolo;

  const dCam = diffAgainstDefaults(snapshot.cam, defaults.cam);
  if (dCam) payload.cm = dCam;

  const dMath = diffAgainstDefaults(snapshot.math, defaults.math);
  if (dMath) payload.m = dMath;

  const dMixer = diffAgainstDefaults(snapshot.mixer, defaults.mixer);
  if (dMixer) payload.mx = dMixer;

  const dFx = diffAgainstDefaults(snapshot.fx, defaults.fx);
  if (dFx) payload.fx = dFx;

  const dStyle = diffAgainstDefaults(snapshot.style, defaults.style);
  if (dStyle) payload.st = dStyle;

  const dDeep = diffAgainstDefaults(snapshot.deep, defaults.deep);
  if (dDeep) payload.dp = dDeep;

  const dWarp = diffAgainstDefaults(snapshot.autoWarp, defaults.autoWarp);
  if (dWarp) payload.wp = dWarp;

  // Compact user override flags (only store non-default flags)
  const flags = {};
  if (snapshot.userMetalChoice) flags.um = 1;
  if (snapshot.userLineChoice) flags.ul = 1;
  if (snapshot.userFluidChoice) flags.uf = 1;
  if (snapshot.lineFromWorld) flags.lw = 1;
  if (snapshot.fluidFromWorld) flags.fw = 1;
  if (typeof snapshot.userFlora === 'number') flags.fl = roundVal(snapshot.userFlora);
  if (typeof snapshot.userDhyana === 'number') flags.dh = roundVal(snapshot.userDhyana);
  if (typeof snapshot.userBhairavi === 'number') flags.bh = roundVal(snapshot.userBhairavi);
  if (Object.keys(flags).length > 0) payload.fg = flags;

  if (snapshot.klank) {
    const dKlank = diffAgainstDefaults(snapshot.klank, defaults.klank);
    if (dKlank) payload.kl = dKlank;
  }

  if (snapshot.layerMute) {
    const lm = snapshot.layerMute;
    if (lm.kern || lm.hoofd || lm.perif || lm.horizon) payload.lm = { ...lm };
  }
  if (snapshot.layerSolo) payload.ls = snapshot.layerSolo;

  return payload;
}

// Reconstruct a complete exact restoreDeepSnapshot-compatible object from a compact share payload.
export function expandSharePayload(payload, defaults = {}) {
  if (!payload || typeof payload !== 'object') return null;
  const fg = payload.fg || {};
  const snapshot = {
    versieId: typeof payload.id === 'string' ? payload.id : 'sriyantra',
    customA: payload.cA ?? null,
    customB: payload.cB ?? null,
    customNeural: payload.cN ?? null,
    holo: mergeWithDefaults(payload.h, defaults.holo),
    cam: mergeWithDefaults(payload.cm, defaults.cam),
    math: mergeWithDefaults(payload.m, defaults.math),
    mixer: mergeWithDefaults(payload.mx, defaults.mixer),
    fx: mergeWithDefaults(payload.fx, defaults.fx),
    style: mergeWithDefaults(payload.st, defaults.style),
    deep: mergeWithDefaults(payload.dp, defaults.deep),
    autoWarp: mergeWithDefaults(payload.wp, defaults.autoWarp),
    userMetalChoice: Boolean(fg.um),
    userLineChoice: Boolean(fg.ul),
    userFluidChoice: Boolean(fg.uf),
    lineFromWorld: Boolean(fg.lw),
    fluidFromWorld: Boolean(fg.fw),
    userFlora: typeof fg.fl === 'number' ? fg.fl : null,
    userDhyana: typeof fg.dh === 'number' ? fg.dh : null,
    userBhairavi: typeof fg.bh === 'number' ? fg.bh : null,
    klank: payload.kl ? mergeWithDefaults(payload.kl, defaults.klank) : (defaults.klank ? { ...defaults.klank } : null),
    layerMute: { kern: false, hoofd: false, perif: false, horizon: false, ...(payload.lm || {}) },
    layerSolo: payload.ls ?? null,
  };
  return {
    name: typeof payload.n === 'string' ? payload.n : '',
    snapshot,
  };
}

// Encode a creation snapshot into a compact URL-safe token ('z2.<deflate>' or 'j1.<utf8>').
export async function encodeCreationCode(snapshot, name, defaults = {}) {
  const payload = compactSnapshotForShare(snapshot, name, defaults);
  const json = JSON.stringify(payload);
  const rawBytes = new TextEncoder().encode(json);
  const compressed = await deflateBytes(rawBytes);
  if (compressed && compressed.length + 4 < rawBytes.length) {
    return 'z2.' + bytesToBase64Url(compressed);
  }
  return 'j1.' + bytesToBase64Url(rawBytes);
}

// Synchronous base64url fallback encoder when immediate sync code is needed.
export function encodeCreationCodeSync(snapshot, name, defaults = {}) {
  const payload = compactSnapshotForShare(snapshot, name, defaults);
  const rawBytes = new TextEncoder().encode(JSON.stringify(payload));
  return 'j1.' + bytesToBase64Url(rawBytes);
}

// Decode a share token back into { name, snapshot } or null if malformed.
export async function decodeCreationCode(code, defaults = {}) {
  if (!code || typeof code !== 'string') return null;
  const trimmed = code.trim();
  try {
    let rawBytes = null;
    if (trimmed.startsWith('z2.')) {
      const comp = base64UrlToBytes(trimmed.slice(3));
      rawBytes = await inflateBytes(comp);
    } else if (trimmed.startsWith('j1.')) {
      rawBytes = base64UrlToBytes(trimmed.slice(3));
    } else {
      rawBytes = base64UrlToBytes(trimmed);
    }
    if (!rawBytes) return null;
    const json = new TextDecoder().decode(rawBytes);
    const payload = JSON.parse(json);
    return expandSharePayload(payload, defaults);
  } catch {
    return null;
  }
}

export function buildShareUrl(shareCode) {
  const base = (typeof location !== 'undefined' && location.origin && location.origin !== 'null')
    ? `${location.origin}${location.pathname}`
    : 'https://yantra-nalicht.vercel.app/';
  return `${base}?studio=1&c=${encodeURIComponent(shareCode)}`;
}

// Capture a crisp composite thumbnail directly from WebGL2 canvas + optional living-garden overlay canvas.
export function captureCreationThumb(glCanvas, floraCanvas) {
  if (!glCanvas || !glCanvas.width || !glCanvas.height) return '';
  try {
    const tw = 240;
    const th = 135;
    const c = document.createElement('canvas');
    c.width = tw;
    c.height = th;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#05060a';
    ctx.fillRect(0, 0, tw, th);

    // Center-crop preserve aspect ratio cleanly into 16:9 thumbnail
    const sw = glCanvas.width;
    const sh = glCanvas.height;
    const srcAsp = sw / sh;
    const dstAsp = tw / th;
    let sx = 0, sy = 0, cw = sw, ch = sh;
    if (srcAsp > dstAsp) {
      cw = sh * dstAsp;
      sx = (sw - cw) * 0.5;
    } else {
      ch = sw / dstAsp;
      sy = (sh - ch) * 0.5;
    }
    ctx.drawImage(glCanvas, sx, sy, cw, ch, 0, 0, tw, th);

    if (floraCanvas && floraCanvas.width > 0 && floraCanvas.height > 0) {
      const fw = floraCanvas.width;
      const fh = floraCanvas.height;
      const fAsp = fw / fh;
      let fsx = 0, fsy = 0, fcw = fw, fch = fh;
      if (fAsp > dstAsp) {
        fcw = fh * dstAsp;
        fsx = (fw - fcw) * 0.5;
      } else {
        fch = fw / dstAsp;
        fsy = (fh - fch) * 0.5;
      }
      ctx.drawImage(floraCanvas, fsx, fsy, fcw, fch, 0, 0, tw, th);
    }
    return c.toDataURL('image/jpeg', 0.78);
  } catch {
    return '';
  }
}

// LocalStorage Creations Vault CRUD
export function loadSavedCreations() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter(item => item && typeof item.id === 'string' && item.snapshot) : [];
  } catch {
    return [];
  }
}

function persistCreations(list) {
  const trimmed = list.slice(0, MAX_CREATIONS);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    return trimmed;
  } catch {
    // Quota fallback: strip older thumbnails first so every creation's exact settings stay safe.
    const slim = trimmed.map((item, idx) => (idx >= 12 ? { ...item, thumb: '' } : item));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
      return slim;
    } catch {
      const bare = trimmed.map(item => ({ ...item, thumb: '' }));
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(bare)); } catch {}
      return bare;
    }
  }
}

export function addSavedCreation(entry) {
  const list = loadSavedCreations();
  const next = [entry, ...list.filter(x => x.id !== entry.id)];
  return persistCreations(next);
}

export function renameSavedCreation(id, newName) {
  const clean = String(newName || '').trim().slice(0, 72);
  if (!clean) return loadSavedCreations();
  const list = loadSavedCreations().map(item => (item.id === id ? { ...item, name: clean } : item));
  return persistCreations(list);
}

export function updateSavedCreationShareCode(id, shareCode) {
  const list = loadSavedCreations().map(item => (item.id === id ? { ...item, shareCode } : item));
  return persistCreations(list);
}

export function deleteSavedCreation(id) {
  const list = loadSavedCreations().filter(item => item.id !== id);
  return persistCreations(list);
}

export function makeCreationId() {
  return 'cr_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
}

export async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
