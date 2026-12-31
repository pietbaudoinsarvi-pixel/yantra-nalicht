// Symmetry, curl, quantize, warmth, dispersion, chaos, polarity, gravity.
export const DNA = [
/* 0 cathedral      */ [ .8,-.2, .1, .3, .2,-.5,-1 , .9],
/* 1 energybody     */ [ .9, .2,-.5, .5, .3,-.7,-1 ,-.4],
/* 2 glass          */ [ .4, .1, .3,-.4, .9,-.3,-1 , .1],
/* 3 lotus          */ [ .9, .3,-.4, .2, .5,-.5,-1 ,-.3],
/* 4 expressionism  */ [-.7, .6,-.6, .4,-.1, .9,-.2, .2],
/* 5 flora          */ [ .3, .7,-.6,-.2, .3, .1,-1 ,-.5],
/* 6 synthesis      */ [ .5, .5, 0 , 0 , .6, .2,-1 , 0 ],
/* 7 glass-ribbons  */ [ .3, .4, .2,-.2, 1 ,-.4,-1 ,-.1],
/* 8 chromatic-orb  */ [ .6, .2, .3, .3, .4,-.1,-1 , .2],
/* 9 orbital        */ [ .1, .5,-.2, .3,-.4,-.3, 1 , .5],
/*10 ascii          */ [ .4,-.5, 1 ,-.5,-.6, .1,-1 ,-.2],
/*11 conduit        */ [ .1,-.3, .8, .2,-.4, .2,-1 , 0 ],
/*12 tapestry       */ [ .2,-.6, .8, .5,-.5,-.1,-.4, .6],
/*13 water-glint    */ [-.3, .5, .1, .4, .4, .4,-1 , .4],
/*14 starburst      */ [ .8, .1, .5, 0 , .5, .5,-1 ,-.9],
/*15 opart          */ [ .1,-.1, .7, .5,-.6, .3,-.3, .1],
/*16 salvo          */ [ .5, .7, .2,-.1, .8, .3,-1 ,-.5],
/*17 halftone-iris  */ [ .5, .1, .7, .2,-.3, 0 , 1 , .1],
/*18 toric-plasma   */ [ .4, 1 ,-.7, .6, .3, .6,-1 ,-.2],
/*19 signal-spires  */ [-.3,-.7, .4, .5,-.7,-.2, .6, 1 ],
/*20 murmuration    */ [ 0 , .9,-.3,-.1,-.1, 1 ,-1 ,-.7],
/*21 catoptric      */ [ .6,-.4, .4, 0 ,-.2,-.8,-1 , .8],
/*22 maurer-rose    */ [ 1 , .3, 0 ,-.1, .5,-.4,-1 ,-.6],
/*23 stardust-lotus */ [ .8, .4,-.6,-.2, .3, .3,-1 ,-.8],
/*24 ferrofluid     */ [ .7,-.1, .2,-.3, .4, .2,-1 , .8],
/*25 caustic        */ [-.1, .5,-.2, .1, .8, .4,-1 , .7],
/*26 kintsugi       */ [ .1,-.6, .5, .6,-.5, .5,-1 , .5],
/*27 polariscope    */ [ .2,-.3, .4, .1, 1 ,-.1,-1 , 0 ],
/*28 suminagashi    */ [ 0 , .9,-.1,-.1,-.8, .3, 1 ,-.2],
/*29 chladni        */ [ .9,-.5, .8, .5,-.7, .1,-1 , .6],
/*30 poincare       */ [ 1 , .2, .7,-.1, .2,-.9,-1 ,-.6],
/*31 rain           */ [ .3, .3, .5, .3,-.3,-.6,-1 , .9],
/*32 origami        */ [ .5,-.8, .6, .4,-.9,-.7, 1 , .3],
/*33 medusa         */ [ .6, .6,-.6,-.5, .7, .1,-1 ,-.7],
/*34 swarm          */ [-.1, .9,-.4, .2, .4, .7, .2,-.3],
/*35 citadel        */ [ .9,-.4, .8, .2, .3,-.4, .1, .8],
/*36 draft          */ [ .9,-.7, .7, .3,-.8,-.6, .8, .2],
/*37 glyph-melt     */ [ .6, .3, .6, .3, .5, .4, .4, .5],
/*38 neon-unfold    */ [ .3, .2, .5,-.2, .6, .3,-1 ,-.2],
/*39 veined-canopy  */ [-.2, .7,-.5, .4, .3, .5, .1,-.4],
];

export const PROJECT = {
  density:   {2:.10, 7:.12, 5:.08},
  flow:      {1:.16, 5:.10, 2:-.12, 7:-.08},
  resonance: {4:.14, 0:.08, 3:.06},
  light:     {4:.08, 6:.06, 7:-.10},
  k00:{2:.22,7:.18}, k01:{4:.35},       k02:{1:.30,0:.15}, k03:{3:.15,7:-.25},
  k10:{4:.30,1:.10}, k11:{1:.25,5:.15}, k12:{7:.30},       k13:{0:.25},
  paniniX:{0:3,2:1}, paniniY:{1:.20}, paniniW:{5:.15},     // paniniZ bestaat hier niet
  camYW:{1:.22}, camZW:{5:.16}, fov:{7:-.05}, prana:{7:-.15},
};

export const VAR = {
 'glass-ribbons':  [[2,1,.16,0,.62],[3,5,.14,.10,.60],[5,4,.045,.012,.12],[6,2,-.25,0,.9],[7,1,.30,0,1]],
 'chromatic-orb':  [[4,7,.04,.08,.36],[5,1,.25,0,.95],[6,7,.05,0,.14]],
 'orbital-singularity': [[1,7,.12,.45,1.2],[2,1,.18,-1,2.6],[5,7,.2,0,1],[6,2,.3,0,1],[7,4,.3,0,1]],
 'ascii-hypercube':[[2,7,.25,0,.9],[3,5,.12,.1,.9],[4,7,.08,0,1],[6,4,.35,0,1]],
 'conduit-weave':  [[2,7,.12,.34,.88],[6,2,.25,0,1],[7,1,.45,0,1]],
 'kinetic-tapestry':[[2,1,.06,0,.95],[4,7,.06,0,.32],[6,5,.2,.1,1],[7,1,.3,.1,1]],
 'water-glint':    [[2,0,.25,0,1],[3,5,.3,.1,.95],[4,4,.3,0,1],[6,5,.25,0,1],[7,7,.3,0,1]],
 'starburst-tunnel':[[1,1,.3,0,1.2],[3,1,.2,.2,1],[4,0,.3,0,1],[6,1,.3,-.6,1]],
 'opart-strata':   [[2,7,.025,.06,.18],[4,0,.25,0,1],[5,5,.25,0,.7],[6,1,.3,0,1]],
 'spectral-salvo': [[4,7,.006,.010,.032],[5,4,.022,0,.08],[6,5,.2,.15,.8]],
 'halftone-iris':  [[3,7,.2,.1,1],[4,1,.3,0,.95],[5,4,.25,.2,1],[7,6,-.3,0,1]],
 'toric-plasma':   [[2,7,.05,.2,.6],[3,1,.35,1,2.4],[7,4,.30,.7,2.2]],
 'signal-spires':  [[6,1,.03,.04,.2]],
 'murmuration':    [[4,7,-.03,.15,.34],[5,7,.8,4,9.5]],
 'catoptric':      [[4,2,.6,'calm'],[5,2,.6,'calm'],[6,2,-.30,.06,.95],[7,5,22,20,80]],
 'maurer-rose':    [[3,1,.12,.08,.65],[7,4,.15,.7,1.2]],
 'stardust-lotus': [[3,7,-.05,.45,.88],[5,1,.15,.18,1.2],[6,2,-.012,.018,.07]],
 'ferrofluid-crown':  [[2,5,.06,.02,.65],[6,4,.3,0,1]],
 'caustic-cathedral': [[2,7,.10,.1,1],[4,4,.3,0,1]],
 'kintsugi-plate':    [[4,0,.15,0,1],[6,5,.15,0,1]],
 'polariscope':       [[2,4,.4,.8,11],[5,1,.15,0,1]],
 'suminagashi':       [[5,1,.5,-2.6,2.6],[6,5,.15,0,.8]],
 'chladni-sand':      [[5,2,.5,1.6,6.5],[6,7,.12,.15,.9]],
 'poincare-garden':   [[5,5,.08,.1,.55],[6,1,.15,-.5,.5]],
 'suspended-rain':    [[3,7,-.12,.2,1.4]],
 'origami-vault':     [[5,1,.06,0,.35]],
 'glass-medusa':      [[4,7,-.3,0,2.8],[6,4,.3,0,1]],
 'polyhedral-swarm':  [[2,1,.22,.45,1.25],[3,7,.16,.75,1.30],[7,5,.18,.35,.95]],
 'archaic-citadel':   [[2,2,.10,.76,1.18],[3,1,.25,.35,1.10],[4,4,.22,.45,1.0]],
 'celestial-draft':   [[1,0,3.0,6,18],[2,2,2.5,5,14],[3,4,.20,.30,1.0]],
 'glyph-melt':        [[2,5,.24,.20,.95],[3,4,.28,.12,1.0],[4,1,.25,.25,1.35]],
 'neon-unfold':       [[2,2,2.4,5.0,15.0],[4,1,.20,.40,1.0],[7,4,.28,0,1.0]],
 'veined-canopy':     [[2,2,.20,.45,1.0],[3,5,.25,.35,1.0],[4,1,.24,.40,1.15]],
};

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const rankIds = [];
const outsideIds = [];
const weakBuf = [];
let rankW = null;
function rankByWeight(a, b) { return rankW[b] - rankW[a]; }
function weakByWeight(a, b) { return rankW[a.id] - rankW[b.id]; }
export const luma = c => .2126*c[0] + .7152*c[1] + .0722*c[2];
export const distance = (a,b) => Math.sqrt(a.reduce((sum,v,i) => sum + (v-b[i])**2, 0));

export function createChorusState(limit = 4) {
  const n = DNA.length;
  return {
    active: false, mode: 0, limit, weights: new Float32Array(n), smooth: new Float64Array(n),
    variations: new Int8Array(n).fill(-1), // edition per voice, -1 follows the global pin
    genes: DNA.map(d => d.slice()), G: new Float64Array(8), total: 0, tension: 0,
    slots: [], slotViews: [], solo: -1,
  };
}

// The requested endpoints are exact even on the first frame after a preset change.
export function updateDNA(c, dt, palettes) {
  const n = c.weights.length;
  let solo = -1, activeCount = 0;
  for (let i=0; i<n; i++) {
    if (c.weights[i] > 0) { activeCount++; solo = i; }
    const ground = palettes?.[i]?.void;
    if (ground) {
      const t = clamp((luma(ground)-.04)/.31);
      c.genes[i][6] = 2*t*t*(3-2*t)-1;
    }
  }
  c.solo = activeCount === 1 ? solo : -1;
  const k = activeCount < 2 || !c.total ? 1 : -Math.expm1(-dt/.18);
  c.G.fill(0);
  c.total = c.tension = 0;
  for (let i=0; i<n; i++) {
    const w = clamp(c.weights[i] || 0);
    c.smooth[i] += (w-c.smooth[i])*k;
    if (!w && c.smooth[i] < .0001) c.smooth[i] = 0;
    c.total += c.smooth[i];
    for (let g=0; g<8; g++) c.G[g] += c.smooth[i]*c.genes[i][g];
  }
  if (c.solo >= 0) c.G.set(c.genes[c.solo]);
  else if (c.total) {
    for (let g=0; g<8; g++) c.G[g] = clamp(c.G[g]/c.total,-1,1);
    for (let i=0; i<n; i++) {
      for (let g=0; g<8; g++) c.tension += c.smooth[i]*(c.genes[i][g]-c.G[g])**2;
    }
    c.tension = clamp(c.tension/(8*c.total));
  }
  selectSlots(c, dt);
  return c;
}

export function foreignDNA(c, id) {
  return c.genes[id].map((x,g) => c.total ? Math.tanh(1.25*(c.G[g]-x)) : 0);
}

// A physical slot keeps its upload texture through rank changes. Only the renderer
// can mark it ready. A replacement has to win for the duration of the fade.
function selectSlots(c, dt) {
  const n = c.weights.length;
  const w = c.smooth;
  rankW = w;
  rankIds.length = 0;
  for (let i=0;i<n;i++) if (w[i]>0) rankIds.push(i);
  rankIds.sort(rankByWeight);
  const slots = c.slots;
  if (rankIds.length <= 1 || c.limit === 1) {
    if (slots.length !== 1 || slots[0].id !== rankIds[0] || slots[0].side !== 0) slots.length = 0;
    if (c.limit === 1) rankIds.length = Math.min(1, rankIds.length);
  }
  while (slots.length > c.limit) {
    let weakAt = 0;
    for (let i=1;i<slots.length;i++) if (w[slots[i].id] <= w[slots[weakAt].id]) weakAt = i;
    slots.splice(weakAt, 1);
  }
  for (let i=0;i<slots.length;i++) slots[i].age += dt;
  outsideIds.length = 0;
  for (let i=0;i<rankIds.length;i++) {
    const id = rankIds[i];
    let present = false;
    for (let j=0;j<slots.length;j++) if (slots[j].id === id) { present = true; break; }
    if (!present) outsideIds.push(id);
  }
  weakBuf.length = 0;
  for (let i=0;i<slots.length;i++) weakBuf.push(slots[i]);
  weakBuf.sort(weakByWeight);
  let challengers = Math.max(0, c.limit-slots.length);
  for (let i=0;i<weakBuf.length;i++) {
    const s = weakBuf[i];
    const candidate = outsideIds[challengers];
    const replace = !w[s.id] || (s.age >= 1.2 && w[candidate] > 1.15*w[s.id]+.02);
    if (replace) challengers++;
    if (s.ready) s.alpha = clamp(s.alpha + (replace ? -1 : 1)*dt/.35);
    if (replace && (!w[s.id] || s.alpha < .002)) slots.splice(slots.indexOf(s),1);
  }
  for (let i=0;i<outsideIds.length;i++) {
    if (slots.length >= c.limit) break;
    const id = outsideIds[i];
    let side = 0;
    for (;;) {
      let taken = false;
      for (let j=0;j<slots.length;j++) if (slots[j].side===side) { taken = true; break; }
      if (!taken) break;
      side++;
    }
    slots.push({id, side, age:0, alpha:0, ready:false, live:false});
  }
  for (let n=0;n<slots.length;n++) {
    const s = slots[n];
    let rank = -1;
    for (let i=0;i<rankIds.length;i++) if (rankIds[i] === s.id) { rank = i; break; }
    s.rank = rank;
  }
}

export function tradeChroma(c, f, m) {
  const y = luma(c), fy = luma(f);
  const out = Array.from(c, x=>y+(1-m)*(x-y));
  let scale = 1;
  for (let i=0;i<3;i++) if (f[i]<fy && m>0) scale = Math.min(scale,out[i]/(m*(fy-f[i])));
  return out.map((v,i)=>Math.max(0,v+scale*m*(f[i]-fy)));
}

const protectedKeys = new Set(['paniniX','paniniW','camYW','camZW','k11']);
const macroNames = ['density','flow','resonance','light'];
export function projectView(c, s, base, world, variation, palettes, macro) {
  const n = c.weights.length;
  const id = s.id, d = foreignDNA(c,id);
  const view = { ...base, familyA:id, variationA:variation, delta:d };
  delete view.chorus;
  const ed = world.variations?.[variation] ?? null;
  if (id !== base.familyA || variation !== base.variationA) {
    view.var0A = new Float32Array(ed?.params.slice(0,4) ?? 4);
    view.var1A = new Float32Array(ed?.params.slice(4,8) ?? 4);
    view.varColorsA = palettes[id];
    // Sacred 4D editions steer via standard macros, 4D slice, couplings and col* when not the active base
    if (id < 7 && ed) {
      view.density = ed.params[0];
      view.flow = ed.params[1];
      view.resonance = ed.params[2];
      view.light = ed.params[3];
      view.cam = base.cam.slice();
      view.cam[3] = ed.params[4] + .35 * Math.sin(base.cam[3]);
      view.cam4DExtra = base.cam4DExtra.slice();
      view.cam4DExtra[0] = ed.params[5] + .35 * Math.sin(base.cam4DExtra[0]);
      view.cam4DExtra[1] = ed.params[6] + .35 * Math.sin(base.cam4DExtra[1]);
      if (ed.colors) {
        view.colVoid = new Float32Array(ed.colors.void);
        view.colPrimary = new Float32Array(ed.colors.primary);
        view.colSecondary = new Float32Array(ed.colors.secondary);
        view.colAccent = new Float32Array(ed.colors.accent);
      }
      if (ed.symOrder != null || ed.lopaCut != null) {
        view.panini = base.panini.slice();
        if (ed.symOrder != null) view.panini[0] = ed.symOrder;
        if (ed.lopaCut != null) view.panini[3] = ed.lopaCut;
      }
    }
  }
  if (c.solo >= 0) return view;
  function project(name) {
    if (id===1 && protectedKeys.has(name)) return 0;
    let v = 0;
    for (const g in PROJECT[name]) v += d[g]*PROJECT[name][g];
    return v;
  }
  s.macros ??= {};
  for (const name of macroNames) {
    const offset = project(name);
    if (id < 7 && ed && (id !== base.familyA || variation !== base.variationA)) {
      view[name] = clamp(view[name] + offset);
    } else {
      view[name] = macro ? macro(name,offset,s.macros) : clamp(base[name]+offset);
    }
  }
  for (const name of ['k0','k1','panini','cam4DExtra','neural','neuralExtra']) {
    view[name] = (view[name] === base[name]) ? base[name].slice() : view[name];
  }
  for (let i=0;i<4;i++) {
    for (const name of ['k0','k1']) {
      view[name][i] = clamp(base[name][i]+(1+1.5*c.tension)*project(name+i),-1,1);
    }
    view.neural[i] = clamp(base.neural[i]+.35*d[i],-1,1);
    view.neuralExtra[i] = clamp(base.neuralExtra[i]+.35*d[i+4],-1,1);
  }
  view.panini[0] = clamp(view.panini[0]+project('paniniX'),3,16);
  view.panini[1] = clamp(view.panini[1]+project('paniniY'));
  view.panini[3] = clamp(view.panini[3]+project('paniniW'));
  view.cam4DExtra[0] += project('camYW');
  view.cam4DExtra[1] += project('camZW');
  view.cam4DExtra[2] += project('fov');
  view.cam4DExtra[3] = clamp(view.cam4DExtra[3]+project('prana'));
  view.var0A = view.var0A.slice();
  view.var1A = view.var1A.slice();
  for (const [i,g,gain,min,max] of VAR[world.id] ?? []) {
    const v = i<4 ? view.var0A : view.var1A, j=i%4;
    v[j] = min==='calm' ? v[j]*(1-gain*Math.max(0,d[g])) : clamp(v[j]+gain*d[g],min,max);
  }
  let donor = -1;
  for (let i=0;i<n;i++) if (i!==id && (donor<0 || c.smooth[i]>c.smooth[donor])) donor=i;
  const amount = .35*(1-c.smooth[id]/c.total);
  view.varColorsA = {};
  for (const key of ['Void','Primary','Secondary','Accent']) {
    const field = key.toLowerCase(), f = palettes[donor][field];
    const m = key==='Void' ? amount*.5 : amount;
    const baseCol = (id < 7 && ed?.colors?.[field]) ? ed.colors[field] : base['col'+key];
    view['col'+key] = tradeChroma(baseCol,f,m);
    view['var'+key] = view.varColorsA[field] = tradeChroma(palettes[id][field],f,m);
  }
  return view;
}

