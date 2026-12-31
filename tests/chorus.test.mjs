import test from 'node:test';
import assert from 'node:assert/strict';
import { DNA, createChorusState, updateDNA, foreignDNA, luma, tradeChroma } from '../worlds/chorus-dna.js';
import { createEkatvaBrain } from '../ekatva-brain.js';
import { EKATVA_WORLDS, ORIGINAL_WORLDS, WORLD_COUNT, getVariation } from '../worlds/registry.js';

test('all 40 solos preserve their ordinary uniforms and have zero tension',()=>{
  assert.equal(WORLD_COUNT, 40);
  assert.equal(DNA.length, WORLD_COUNT);
  for (let i=0;i<WORLD_COUNT;i++) {
    const b=createEkatvaBrain({family:i,seed:108});
    b.toggleChorus();
    b.setChorusWeight(i,.3);
    const state=b.step(.016), c=state.chorus;
    assert.equal(c.solo,i);
    assert.deepEqual([...c.G],c.genes[i]);
    assert.deepEqual(foreignDNA(c,i),Array(8).fill(0));
    assert.equal(c.tension,0);
    for(const key of ['k0','k1','cam4DExtra','panini','neural','neuralExtra','var0A','var1A',
      'varColorsA','density','flow','resonance','light','colPrimary']) {
      assert.deepEqual(c.slotViews[0][key],state[key]);
    }
  }
});

test('all 40 weights contribute even with only three slots',()=>{
  const c=createChorusState(3);
  c.weights.fill(1);
  updateDNA(c,.016);
  assert.equal(c.slots.length,3);
  assert.ok(c.tension>0 && c.tension<=1);
  for(let g=0;g<8;g++) {
    assert.ok(Math.abs(c.G[g]-DNA.reduce((v,row)=>v+row[g]/WORLD_COUNT,0))<1e-12);
    for(let i=0;i<WORLD_COUNT;i++) assert.ok(Math.abs(foreignDNA(c,i)[g])<=1);
  }
  const last = WORLD_COUNT - 1;
  const old=c.G[0];
  c.weights[last]=0;
  updateDNA(c,.18);
  assert.ok(Math.abs(c.smooth[last]-Math.exp(-1))<1e-12);
  assert.notEqual(c.G[0],old);
  assert.deepEqual(c.slots.map(s=>s.id),[0,1,2]);
});

test('Energybody posture, clock and Catoptric travel in every edition',()=>{
  for(let v=0;v<10;v++) {
    const b=createEkatvaBrain({family:1,varIndex:v});
    b.toggleChorus();
    b.setChorusWeight(21,.9);
    b.setChorusWeight(10,.9);
    b.setMacro('flow',.95);
    const state=b.step(.1), body=state.chorus.slotViews.find(v=>v.familyA===1);
    const stone=state.chorus.slotViews.find(v=>v.familyA===21);
    for(const [key,i] of [['panini',0],['panini',3],['cam4DExtra',0],['cam4DExtra',1],['k1',1]]) {
      assert.equal(body[key][i],state[key][i]);
    }
    for(const view of state.chorus.slotViews) assert.equal(view.panini[2],state.panini[2]);
    for(let j=0;j<2;j++) assert.ok(stone.var1A[j]<=Math.fround(getVariation(21,v).params[4+j]));
  }
});

test('blueprint examples, live edition polarity and chroma conservation',()=>{
  const b=createEkatvaBrain({family:7});
  b.setChorusWeight(7,.8);
  b.setChorusWeight(18,.6);
  b.toggleChorus();
  const c=b.step(.1).chorus;
  assert.ok(Math.abs(c.slotViews[0].var0A[2]-.39)<.002);
  assert.equal(c.genes[17][6],1);
  assert.equal(c.genes[12][6],-1);
  for(const a of [[.00001,.03,0],[1,.2,.3],[0,0,0]]) {
    const out=tradeChroma(a,[.1,.9,.4],.35);
    assert.ok(out.every(v=>v>=0));
    assert.ok(Math.abs(luma(a)-luma(out))<1e-12);
  }
});

test('residence, margin and fade precede a slot handoff',()=>{
  const c=createChorusState(2);
  c.weights.set([1,.5,.49]);
  updateDNA(c,.1);
  for(const s of c.slots) s.ready=true;
  c.weights[2]=.58;
  for(let i=0;i<25;i++) updateDNA(c,.1);
  assert.equal(c.slots[1].id,1);
  c.weights[2]=.95;
  updateDNA(c,.1);
  assert.ok(c.slots[1].alpha>0 && c.slots[1].alpha<1);
  for(let i=0;i<4;i++) updateDNA(c,.1);
  assert.equal(c.slots[1].id,2);
  assert.equal(c.slots[1].alpha,0);
});

test('Fuse exclusion, presets and both Sanctuary returns',()=>{
  const b=createEkatvaBrain({family:19,isReady:()=>true});
  b.setFuseMode(true);
  b.toggleChorus();
  assert.equal(b.step(.1).fuseMode,false);
  const c=b.getState().chorus;
  b.applyChorusPreset('kindred');
  assert.equal(c.weights.filter(Boolean).length,3);
  b.applyChorusPreset('chord');
  const first=c.weights.slice();
  b.applyChorusPreset('chord');
  assert.notDeepEqual(first,c.weights);
  const chord=c.weights.slice();
  for(const id of ['dhyanalinga','linga-bhairavi']) {
    b.enterSanctuary(id);
    assert.equal(c.active,false);
    for(let i=0;i<80;i++) b.step(.1);
    b.exitSanctuary();
    for(let i=0;i<80;i++) b.step(.1);
    assert.ok(c.active);
    assert.deepEqual(c.weights,chord);
  }
  b.applyChorusPreset('clear');
  assert.equal(b.step(.1).chorus.slots.length,0);
  b.setFuseMode(true);
  assert.equal(c.active,false);
});

test('ASCII reduces both Catoptric travel and hinge angle under positive quantization',()=>{
  const b=createEkatvaBrain({family:21,varIndex:0});
  b.setChorusWeight(21,.9);
  b.setChorusWeight(10,.5);
  b.toggleChorus();
  const state=b.step(.016);
  const stone=state.chorus.slotViews[0];
  assert.ok(Math.abs(stone.var1A[0]-.093)<.001);
  assert.ok(Math.abs(stone.var1A[1]-3.4)<.05);
  assert.ok(stone.var1A[0]<state.var1A[0] && stone.var1A[1]<state.var1A[1]);
});

test('each receiver stays finite at full 34-world input, including all editions',()=>{
  const windows = [0, 6, 12, 18, 24, WORLD_COUNT - 6];
  for(let v=0;v<10;v++) {
    const b=createEkatvaBrain({family:7,varIndex:v,maxChorusSlots:6});
    b.toggleChorus();
    const c=b.getState().chorus;
    for(let i=0;i<WORLD_COUNT;i++) b.setChorusWeight(i,1);
    for(const start of windows) {
      // Supply each group as incumbents so equal weights preserve those slots.
      c.slots=Array.from({length:6},(_,side)=>({side,id:start+side,age:2,alpha:1,ready:true}));
      const state=b.step(.1);
      for(const view of c.slotViews) {
        for(const key of ['density','flow','resonance','light']) assert.ok(view[key]>=0 && view[key]<=1);
        for(const key of ['k0','k1','neural','neuralExtra','delta']) assert.ok(view[key].every(x=>Math.abs(x)<=1));
        for(const key of ['var0A','var1A','panini','cam4DExtra']) assert.ok(view[key].every(Number.isFinite));
        assert.equal(view.panini[2],state.panini[2]);
      }
    }
  }
});

test('each voice keeps its own edition until Clear hands it back',()=>{
  const b=createEkatvaBrain({family:7,seed:108});
  b.setChorusWeight(21,.9);
  b.setChorusWeight(10,.8);
  b.setChorusWeight(0,.7);
  b.toggleChorus();
  const c=b.getState().chorus;
  const edition=id=>b.step(.016).chorus.slotViews.find(v=>v.familyA===id).variationA;
  assert.equal(edition(21),0);
  assert.equal(b.setChorusVariation(21,9),true);
  assert.equal(edition(21),9);
  assert.equal(edition(10),0);
  assert.equal(b.setChorusVariation(21,42),true);
  assert.equal(b.getChorusVariation(21),9);
  assert.equal(b.setChorusVariation(0,3),true);
  assert.equal(edition(0),3);
  for(const bad of [[WORLD_COUNT,1],[-1,1],[21,NaN]]) assert.equal(b.setChorusVariation(...bad),false);
  b.setChorusVariation(21,'auto');
  assert.equal(c.variations[21],-1);
  assert.equal(edition(21),0);
  b.setChorusVariation(21,4);
  b.applyChorusPreset('clear');
  assert.ok(c.variations.every(v=>v===-1));
  b.setChorusVariation(21,4);
  b.resetAuto();
  assert.ok(c.variations.every(v=>v===-1));
});

test('40 worlds x 10 curated editions = 400 unique visuals with fair-play Auto',()=>{
  assert.equal(ORIGINAL_WORLDS.length, 10);
  const worldIds = new Set();
  let total = 0;
  for (const w of EKATVA_WORLDS) {
    assert.ok(!worldIds.has(w.id), `duplicate world id ${w.id}`);
    worldIds.add(w.id);
    assert.equal(w.variations.length, 10, `${w.id} must have 10 editions`);
    const edIds = new Set();
    const edNames = new Set();
    for (let i = 0; i < 10; i++) {
      const v = w.variations[i];
      assert.equal(v.index, i, `${w.id} edition ${i} index`);
      assert.ok(v.id && !edIds.has(v.id), `${w.id} duplicate edition id ${v.id}`);
      assert.ok(v.name && !edNames.has(v.name), `${w.id} duplicate edition name ${v.name}`);
      edIds.add(v.id);
      edNames.add(v.name);
      assert.equal(v.params.length, 8, `${w.id} v${i} must have 8 params`);
      assert.ok(v.params.every(Number.isFinite), `${w.id} v${i} params must be finite`);
      total++;
    }
  }
  assert.equal(total, 400);

  // Explicit family starts on edition 0; fresh Auto rotates without bias
  const b = createEkatvaBrain({ family: 24, seed: 108 });
  assert.equal(b.getInfo().chapter.varIndex, 0);
  assert.equal(b.getInfo().totalEditions, 400);

  // Sanctuaries never carry Sacred 4D edition overlays
  b.enterSanctuary('dhyanalinga');
  for (let i = 0; i < 40; i++) b.step(.1);
  assert.equal(b.getInfo().chapter.variation, null);

  // Fair-play least-played visits all 10 Original worlds before repeating in Originals Auto
  const b2 = createEkatvaBrain({ family: 'original', seed: 108, isReady: () => true });
  const seenWorlds = new Set([b2.getInfo().familyIndex]);
  for (let i = 0; i < 9; i++) {
    b2.shiftScene();
    for (let t = 0; t < 40; t++) b2.step(.25);
    seenWorlds.add(b2.getInfo().familyIndex);
  }
  assert.equal(seenWorlds.size, 10);
  for (const idx of seenWorlds) assert.ok(idx >= 24 && idx < 34);

  // Explicit single-world stepVariation visits all 10 curated editions
  b2.setUniverse(24);
  for (let t = 0; t < 40; t++) b2.step(.25);
  const seenVars = new Set();
  for (let i = 0; i < 10; i++) {
    seenVars.add(b2.getInfo().variationIndex);
    b2.stepVariation(1);
    for (let t = 0; t < 40; t++) b2.step(.25);
  }
  assert.equal(seenVars.size, 10);
});

test('stepping the Fuse partner leaves World A and the partner palette alone',()=>{
  const b=createEkatvaBrain({family:7,varIndex:2,seed:108});
  b.setFusePartner(21,0);
  const first=b.step(.016), palette=b.getInfo().partnerChapter.paletteId;
  assert.deepEqual([first.familyA,first.variationA,first.familyB,first.variationB],[7,2,21,0]);
  for(let v=1;v<10;v++) {
    b.setFusePartner(21,v);
    const s=b.step(.016);
    assert.deepEqual([s.familyA,s.variationA,s.familyB,s.variationB],[7,2,21,v]);
    assert.equal(b.getInfo().partnerChapter.paletteId,palette);
  }
});

test('a voice budget drop keeps each survivor on its side and the niche is reusable', () => {
  const c = createChorusState(4);
  c.weights[0]=1; c.weights[1]=.8; c.weights[2]=.6; c.weights[3]=.4;
  updateDNA(c, 1);
  for (const s of c.slots) { s.ready = true; s.alpha = 1; }
  assert.deepEqual(c.slots.map(s => [s.id, s.side]), [[0,0],[1,1],[2,2],[3,3]]);
  c.limit = 3;
  updateDNA(c, 0.05);
  assert.deepEqual(c.slots.map(s => [s.id, s.side]), [[0,0],[1,1],[2,2]]);
  c.limit = 4;
  updateDNA(c, 0.05);
  assert.deepEqual(c.slots.map(s => [s.id, s.side]), [[0,0],[1,1],[2,2],[3,3]]);
});

