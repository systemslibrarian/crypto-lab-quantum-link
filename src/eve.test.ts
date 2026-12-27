import { test } from 'vitest';
import assert from 'node:assert/strict';
import { measurePhoton, transmitPhoton } from './channel';
import { createEveChannel, readEveNotebook } from './eve';
import { runEvePair } from './eve-comparison';
import type { EveRandomSource } from './eve-comparison';
import { eveLinkStatus } from './eve-ui';
import { extractFiniteKey, reconcileFinite, seededRng, simulateFinite } from './engine';
import type { Bit, PhotonEvent, Rng } from './types';

function sequence(values: number[]): Rng {
  let index=0;
  return () => values[index++] ?? 0;
}
function hash(value: string): number {
  let h=2166136261;
  for (const ch of value) { h ^= ch.codePointAt(0) ?? 0; h=Math.imul(h,16777619); }
  return h>>>0;
}
function cryptoStream(seed: number): EveRandomSource {
  const rng=seededRng(seed);
  return {getRandomValues(array: Uint32Array<ArrayBuffer>): Uint32Array<ArrayBuffer> {
    for(let index=0;index<array.length;index++)array[index]=Math.floor(rng()*4294967296);
    return array;
  }};
}
function choices(pair: ReturnType<typeof runEvePair>): number[][][] {
  return pair.links.map(link=>link.run.events.map(event=>[
    event.aliceBit,event.aliceBasisIndex,event.bobBasisIndex,Number(event.detected),event.bobBit ?? -1,
  ]));
}
function intercepted(aliceBit: Bit, eveResult: Bit, bobRandom: number): {event:PhotonEvent; channel:ReturnType<typeof createEveChannel>} {
  // Alice Z, Eve X. The first Eve draw intercepts, the second chooses X,
  // and the third produces the requested actual Eve result.
  const channel=createEveChannel(1,sequence([0,0.999,eveResult ? 0.999 : 0]));
  const event=measurePhoton({id:7,aliceBit,aliceBasis:0,bobBasis:0,loss:0,noise:0},sequence([0,bobRandom,0.999]),channel);
  return {event,channel};
}

test('Eve right-basis measurement preserves Alice’s bit and arriving state', () => {
  for (const aliceBit of [0,1] as Bit[]) {
    const eve=createEveChannel(1,sequence([0,0,0.25]));
    const event=measurePhoton({aliceBit,aliceBasis:0,bobBasis:0,loss:0,noise:0},sequence([0,0.25,0.999]),eve);
    assert.equal(event.bobBit,aliceBit);
    assert.equal(event.probabilities.outcome0,1-aliceBit);
    assert.equal(eve.measurements[0].basis,'Z');
    assert.equal(eve.measurements[0].result,aliceBit);
    assert.equal(eve.measurements[0].resentBit,aliceBit);
    assert.equal(eve.measurements[0].resentAngle,aliceBit*90);
  }
});

test('Eve wrong-basis resends her actual result and Bob can obtain either bit', () => {
  for (const aliceBit of [0,1] as Bit[]) {
    const eveResult=(1-aliceBit) as Bit;
    const first=intercepted(aliceBit,eveResult,0);
    const second=intercepted(aliceBit,eveResult,0.999);
    assert.equal(first.channel.measurements[0].basis,'X');
    assert.equal(first.channel.measurements[0].result,eveResult);
    assert.equal(first.channel.measurements[0].resentBasis,'X');
    assert.equal(first.channel.measurements[0].resentBit,eveResult);
    assert.equal(first.channel.measurements[0].resentAngle,45+eveResult*90);
    assert.ok(Math.abs(first.event.probabilities.outcome0-0.5)<1e-12);
    assert.ok(Math.abs(first.event.probabilities.outcome1-0.5)<1e-12);
    assert.deepEqual([first.event.bobBit,second.event.bobBit],[0,1]);
    const rows=readEveNotebook(first.channel,[first.event]);
    assert.equal(rows[0].result,eveResult);
    assert.notEqual(rows[0].result,rows[0].aliceBit);
    assert.equal(rows[0].resentBit,eveResult);
    assert.equal(rows[0].bobChanged,first.event.bobBit !== aliceBit);
    assert.equal(second.event.bobBit===aliceBit,first.event.bobBit!==aliceBit);
  }
});

test('not intercepted forwards the prepared state without a notebook measurement', () => {
  const eve=createEveChannel(0,sequence([0.999]));
  const event=measurePhoton({aliceBit:1,aliceBasis:1,bobBasis:1,loss:0,noise:0},sequence([0,0.25,0.999]),eve);
  assert.equal(event.bobBit,1);
  assert.equal(event.probabilities.outcome0,0);
  assert.equal(eve.measurements.length,0);
  const ordinary=measurePhoton({aliceBit:1,aliceBasis:1,bobBasis:1,loss:0,noise:0},sequence([0,0.25,0.999]));
  assert.deepEqual(event,ordinary);
});

type OutcomeKey = string;
function p0(angle: number, basis: number): number {
  const value=Math.cos((angle-basis*45)*Math.PI/180)**2;
  return value<1e-15 ? 0 : value>1-1e-15 ? 1 : value;
}
function addOutcome(target: Map<OutcomeKey,number>, event: PhotonEvent, weight: number): void {
  if (weight===0) return;
  const key=[event.aliceBit,event.aliceBasisIndex,event.bobBasisIndex,event.detected ? event.bobBit : 'loss'].join('|');
  target.set(key,(target.get(key) ?? 0)+weight);
}
function enumeratePair(f: number, noise: number): [Map<OutcomeKey,number>,Map<OutcomeKey,number>] {
  const ordinary=new Map<OutcomeKey,number>(), attacked=new Map<OutcomeKey,number>();
  const loss=0.1;
  for (const aliceBit of [0,1] as Bit[]) for (const aliceBasis of [0,1] as Bit[]) for (const bobBasis of [0,1] as Bit[]) {
    const prior=1/8, aliceAngle=aliceBasis*45+aliceBit*90;
    for (const lost of [0,1]) {
      const lossWeight=lost ? loss : 1-loss;
      if (lost) {
        const config={id:0,aliceBit,aliceBasis,bobBasis,loss:0,noise:0};
        const ordinaryEvent=measurePhoton({...config,loss:1},sequence([0]));
        const eve=createEveChannel(f,sequence([0,0,0]));
        const eveEvent=measurePhoton({...config,loss:1},sequence([0]),eve);
        addOutcome(ordinary,ordinaryEvent,prior*lossWeight);
        addOutcome(attacked,eveEvent,prior*lossWeight*f);
        const untouched=createEveChannel(f,sequence([0.999]));
        addOutcome(attacked,measurePhoton({...config,loss:1},sequence([0]),untouched),prior*lossWeight*(1-f));
        continue;
      }
      for (const bobDraw of [0,1]) {
        const ordinaryBobWeight=bobDraw ? 1-p0(aliceAngle,bobBasis) : p0(aliceAngle,bobBasis);
        for (const noiseDraw of [0,1]) {
          const noiseWeight=noiseDraw ? noise : 1-noise;
          const event=measurePhoton({id:0,aliceBit,aliceBasis,bobBasis,loss:0,noise},sequence([0.999,bobDraw ? 0.999 : 0,noiseDraw ? 0 : 0.999]));
          addOutcome(ordinary,event,prior*lossWeight*ordinaryBobWeight*noiseWeight);
        }
        // Eve leaves Bob-side readout noise at zero, but its RNG draw remains.
        const untouched=createEveChannel(f,sequence([0.999]));
        const untouchedEvent=measurePhoton({id:0,aliceBit,aliceBasis,bobBasis,loss:0,noise:0},sequence([0.999,bobDraw ? 0.999 : 0,0.999]),untouched);
        addOutcome(attacked,untouchedEvent,prior*lossWeight*ordinaryBobWeight*(1-f));
        for (const eveBasis of [0,1] as Bit[]) for (const eveDraw of [0,1]) {
          const eveWeight=eveDraw ? 1-p0(aliceAngle,eveBasis) : p0(aliceAngle,eveBasis);
          const eve=createEveChannel(f,sequence([0,eveBasis ? 0.999 : 0,eveDraw ? 0.999 : 0]));
          const event=measurePhoton({id:0,aliceBit,aliceBasis,bobBasis,loss:0,noise:0},sequence([0.999,bobDraw ? 0.999 : 0,0.999]),eve);
          const resentAngle=45*eveBasis+eveDraw*90;
          const attackedBobWeight=bobDraw ? 1-p0(resentAngle,bobBasis) : p0(resentAngle,bobBasis);
          addOutcome(attacked,event,prior*lossWeight*f*0.5*eveWeight*attackedBobWeight);
        }
      }
    }
  }
  return [ordinary,attacked];
}

test('exact shipped-function enumeration gives identical full joint distributions for all three pairings', () => {
  for (const [f,noise] of [[0.04,0.01],[0.20,0.05],[1,0.25]]) {
    const [ordinary,attacked]=enumeratePair(f,noise);
    assert.deepEqual([...ordinary.keys()].sort(),[...attacked.keys()].sort());
    let total=0;
    for (const [key,value] of ordinary) {
      total+=value;
      const other=attacked.get(key);
      assert.ok(other!==undefined,key);
      assert.ok(Math.abs(value-other)<1e-12,`${key}: ${value} versus ${other}`);
    }
    assert.ok(Math.abs(total-1)<1e-12);
  }
});

test('simulated matched-basis QBER and Eve basis matches follow protocol predictions within ±2.5 percentage points', () => {
  const count=12000;
  for (const f of [0,0.04,0.20,1]) {
    const choices=seededRng(100),base=seededRng(200),eve=createEveChannel(f,seededRng(300));
    let errors=0;
    for (let id=0;id<count;id++) {
      const basis=id%2;
      const event=measurePhoton({id,aliceBit:choices()<0.5 ? 0 : 1,aliceBasis:basis,bobBasis:basis,loss:0,noise:0},base,eve);
      errors+=Number(event.bobBit!==event.aliceBit);
    }
    const matches=eve.measurements.filter(row => row.basisIndex===(row.id%2)).length;
    assert.ok(Math.abs(errors/count-f/4)<=0.025,`f=${f}: QBER ${errors/count}`);
    assert.ok(Math.abs(matches/count-f/2)<=0.025,`f=${f}: basis matches ${matches/count}`);
  }
});

test('both comparison links traverse acquisition, Cascade, confirmation and extraction', () => {
  const quiet=runEvePair('quiet',cryptoStream(41));
  assert.equal(quiet.links[0].extraction.outputLength,480);
  assert.equal(quiet.links[1].extraction.outputLength,480);
  assert.ok(quiet.links[quiet.evePosition].notebook.length>0);
  assert.equal(quiet.links[1-quiet.evePosition].notebook.length,0);
  assert.ok(quiet.links[quiet.evePosition].notebook.some(row => row.basis!==row.aliceBasis && row.result!==row.aliceBit));
  const loud=runEvePair('loud',cryptoStream(42));
  assert.equal(loud.links[0].extraction.outputLength,0);
  assert.equal(loud.links[1].extraction.outputLength,0);
  const full=runEvePair('full',cryptoStream(43));
  assert.equal(full.links[0].run.status,'excessive-errors');
  assert.equal(full.links[0].extraction.outputLength,0);
});

test('unchanged settings produce fresh runs and independent Alice, Bob and loss choices on the two links', () => {
  const first=runEvePair('loud');
  const second=runEvePair('loud');
  assert.notDeepEqual(first.seeds,second.seeds);
  assert.notDeepEqual(choices(first),choices(second));
  assert.notDeepEqual(choices(first)[0],choices(first)[1]);
});

test('anonymous position is drawn from crypto.getRandomValues with no public-seed input', () => {
  function source(positionWord: number): EveRandomSource {
    let first=true;
    const fallback=cryptoStream(51);
    return {getRandomValues(array: Uint32Array<ArrayBuffer>): Uint32Array<ArrayBuffer> {
      if(first){first=false;array.fill(positionWord);return array;}
      return fallback.getRandomValues(array);
    }};
  }
  const first=runEvePair('loud',source(0));
  const second=runEvePair('loud',source(0xffffffff));
  assert.equal(first.evePosition,0);
  assert.equal(second.evePosition,1);
  assert.equal(runEvePair.length,1,'the comparison accepts a scenario and randomness, never a visible seed');
});

test('averaged over 16 fresh pairs, each link QBER agrees with f/4 within ±0.007', () => {
  const random=cryptoStream(52),scenarioFraction=0.20,tolerance=0.007;
  const totals=[{errors:0,samples:0},{errors:0,samples:0}];
  for(let run=0;run<16;run++) {
    const pair=runEvePair('loud',random);
    pair.links.forEach((link,index)=>{
      assert.notEqual(link.run.qber,null);
      totals[index]!.errors+=link.run.sampleErrors;
      totals[index]!.samples+=link.run.counts.sampled;
    });
  }
  for(const [index,total] of totals.entries()) {
    const observed=total.errors/total.samples;
    assert.ok(Math.abs(observed-scenarioFraction/4)<=tolerance,
      `Link ${index+1}: pooled QBER ${observed}, expected ${scenarioFraction/4} ± ${tolerance}`);
  }
});

test('a reconciliation disclosure-cap stop is reported as an early stop', () => {
  const loud=runEvePair('loud',cryptoStream(53));
  const stopped=loud.links.find(link=>link.extraction.status==='leakage-cap-exceeded');
  assert.ok(stopped,'the fixed loud fixture exercises the actual cap-exhaustion path');
  assert.match(eveLinkStatus(stopped),/Stopped early: reconciliation exceeded its precommitted disclosure cap/);
  assert.doesNotMatch(eveLinkStatus(stopped),/protocol completed with zero key/i);
});

test('disagreeing confirmation tags are reported as an early stop', () => {
  const pair=runEvePair('quiet',cryptoStream(54));
  const link=pair.links[0];
  const correctedBob=link.reconciliation.correctedBob.slice();
  correctedBob[0]=correctedBob[0]!^1;
  const extraction=extractFiniteKey(link.run,{...link.reconciliation,correctedBob},seededRng(55));
  assert.equal(extraction.status,'agreement-failed');
  assert.equal(extraction.agreement,false);
  assert.match(eveLinkStatus({...link,extraction}),/Stopped early: independent confirmation tags disagree/);
  assert.doesNotMatch(eveLinkStatus({...link,extraction}),/protocol completed with zero key/i);
});

test('optional channels leave both preserved no-Eve fixtures byte-for-byte unchanged', () => {
  const ordinary=simulateFinite({},seededRng(hash('quantum-link-1:batch')));
  const explicit=simulateFinite({},seededRng(hash('quantum-link-1:batch')),transmitPhoton);
  assert.deepEqual(ordinary,explicit);
  assert.equal(ordinary.counts.pulses,4272);
  assert.equal(ordinary.counts.sampled,1018);
  assert.equal(ordinary.sampleErrors,5);
  assert.equal(ordinary.budget.outputLength,0);
  assert.equal(reconcileFinite(ordinary,seededRng(hash('quantum-link-1:cascade'))).leakBits,104);
  const large=simulateFinite({n:3000,k:3000,pulses:16384,loss:0.1,noise:0.01,qTol:0.02},seededRng(hash('quantum-link-1:batch')));
  assert.equal(large.counts.pulses,13356);
  assert.equal(large.budget.outputLength,480);
});
