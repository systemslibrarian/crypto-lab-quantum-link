import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  seededRng, binaryEntropy, phaseEntropy, makePlan, finiteKeyBudget, simulateFinite,
  adaptiveCascade, reconcileFinite, toeplitzPacked, extractFiniteKey, projectKey, recommendBlock,
  createOtpState, encryptOtp, decryptOtp,
} from './engine';
import { preparePhoton, transmitPhoton, measureAtBob, measurePhoton } from './channel';
import { toeplitz as scalarToeplitz } from '../engine.mjs';
function close(actual: number|null, expected: number, tolerance = 1e-10) {
  assert.ok(actual !== null && Math.abs(actual-expected) <= tolerance, String(actual) + ' versus ' + expected);
}
function randomValues(n: number, seed: number) {
  const rng = seededRng(seed);
  return Array.from({length:n},() => rng() < .5 ? 0 : 1);
}
test('published-bound numerical fixtures', () => {
  // Independent worksheet evaluation of Eq.(2), not results copied from this
  // implementation. These constants exercise mu, disclosure and security cost.
  const a = finiteKeyBudget({n:1000,k:1000,qTol:.02,leakBits:200});
  close(a.mu,.17445347072502312);
  close(a.entropyCost,710.6953630072176);
  close(a.securityCost,60.794705707972525);
  close(a.rawLength,28.50993128480991);
  assert.equal(a.outputLength,28);
  assert.equal(a.agreementTagBits,20);
  const b = finiteKeyBudget({n:10000,k:10000,qTol:.02,leakBits:2000});
  close(b.mu,.0551422253805123);
  close(b.rawLength,4090.937009155794,1e-9);
  assert.equal(b.outputLength,4090);
  // Additional independently supplied worksheet vectors. Epsilon_sec is
  // squared in the cost; no 32-bit tag or separate security margin is added.
  for (const [n,qTol,leakBits,expected,rounded] of [
    [460,.02,45,-37.64121174735287,0],
    [900,.02,90,92.51087864389038,92],
    [4500,.02,440,1857.428855284122,1857],
    [4500,.07,1550,120.20278314853454,120],
    [22500,.07,7750,3662.7082890828187,3662],
  ]) {
    const value = finiteKeyBudget({n,k:n,qTol,leakBits,epsSec:1e-6,epsCor:1e-6});
    close(value.rawLength,expected,1e-8);
    assert.equal(value.outputLength,rounded);
    assert.equal(value.agreementTagBits,20);
  }
});
test('binary entropy is clipped above one half for the phase bound', () => {
  close(binaryEntropy(.01),.08079313589591118);
  assert.equal(binaryEntropy(0),0);
  assert.equal(binaryEntropy(1),0);
  for (const x of [.5,.6,1,2]) assert.equal(phaseEntropy(x),1);
  assert.equal(finiteKeyBudget({n:10000,k:10000,qTol:.95,leakBits:0}).outputLength,0);
});
test('finite output never increases with tolerance when all other inputs are fixed', () => {
  let previous = Infinity;
  for (let i = 0; i <= 100; i++) {
    const result = finiteKeyBudget({n:10000,k:10000,qTol:i/100,leakBits:2000});
    assert.ok(result.outputLength <= previous);
    previous = result.outputLength;
  }
});
test('observations decide pass or abort without replacing the committed tolerance', () => {
  const input = {n:10000,k:10000,qTol:.02,leakBits:2000};
  assert.equal(finiteKeyBudget({...input,observedQber:0}).outputLength,4090);
  assert.equal(finiteKeyBudget({...input,observedQber:.02}).outputLength,4090);
  assert.equal(finiteKeyBudget({...input,observedQber:.0201}).status,'excessive-errors');
  assert.equal(finiteKeyBudget({...input,observedQber:.0201}).outputLength,0);
});
test('explicit quotas are fixed before acquisition and independent of the signal cap', () => {
  const plan = makePlan();
  assert.ok(Object.isFrozen(plan));
  assert.equal(plan.keyTarget,900);
  assert.equal(plan.testTarget,900);
  assert.equal(plan.signalCap,100000);
  assert.equal(plan.leakCap,271);
  assert.equal(plan.confirmationBits,20);
  assert.equal(plan.basisProbability,.5);
  const short = projectKey({n:4500,k:4500,pulses:1024,loss:.1,noise:.01});
  const long = projectKey({n:4500,k:4500,pulses:100000,loss:.1,noise:.01});
  assert.deepEqual(short.budget,long.budget);
  assert.equal(short.budget.outputLength,1008);
  assert.equal(short.plan.keyTarget,4500);
  assert.equal(short.plan.testTarget,4500);
  assert.equal(short.plan.leakCap,1289);
  close(short.approximateSignalsForQuotas,20000,1e-8);
});
test('larger precommitted blocks expose finite costs instead of promising linear growth', () => {
  const a = projectKey({n:3317,k:3317,loss:.1,noise:.01});
  const b = projectKey({n:6635,k:6635,loss:.1,noise:.01});
  assert.equal(a.budget.outputLength,586);
  assert.equal(b.budget.outputLength,1836);
  assert.notEqual(b.budget.outputLength,2*a.budget.outputLength);
  const suggestion = recommendBlock({n:900,k:900,pulses:100000,loss:.1,noise:.01},88);
  assert.equal(suggestion.n,3000);
  assert.equal(suggestion.k,3000);
  assert.equal(suggestion.signalCap,16384);
  assert.ok(suggestion.outputLength >= 88);
  assert.equal(recommendBlock({n:900,k:900,noise:.05,qTol:.02},88).n,null);
  assert.equal(recommendBlock({n:0,k:900},88).n,null);
});
test('skewed block recommendations stay within the supported target limits', () => {
  // Increasing a 900:25000 block would push k beyond the input's 25000 limit,
  // even though its nominal acquisition cost can fit the 100000-signal cap.
  const unavailable = recommendBlock({n:900,k:25000,loss:.1,noise:.01},88);
  assert.equal(unavailable.n,null);
  assert.equal(unavailable.k,null);
  assert.equal(unavailable.signalCap,null);
  // Legal skewed blocks remain available, including a target at the limit.
  for (const k of [4500,15000]) {
    const suggestion = recommendBlock({n:900,k,loss:.1,noise:.01},88);
    assert.ok(suggestion.n !== null && suggestion.k !== null);
    assert.ok(suggestion.n >= 1 && suggestion.n <= 25000);
    assert.ok(suggestion.k >= 1 && suggestion.k <= 25000);
    assert.ok(suggestion.outputLength >= 88);
  }
  assert.equal(recommendBlock({n:900,k:15000,loss:.1,noise:.01},88).k,25000);
});
test('acquisition uses only Z matches as key and only X matches as tests', () => {
  const run = simulateFinite({pulses:8192,loss:.1,noise:0},seededRng(42));
  assert.equal(run.status,'passed');
  assert.ok(run.counts.pulses <= run.plan.signalCap);
  assert.equal(run.alice.length,run.plan.keyTarget);
  assert.ok(run.counts.tested >= run.plan.testTarget);
  assert.equal(run.counts.remaining + run.counts.sampled + run.counts.surplus,run.counts.sifted);
  const keys = new Set(run.remainingIndices);
  for (const id of run.remainingIndices) {
    assert.equal(run.events[id].aliceBasis,'Z');
    assert.equal(run.events[id].bobBasis,'Z');
    assert.equal(run.events[id].role,'key');
  }
  for (const id of run.sampledIndices) {
    assert.equal(keys.has(id),false);
    assert.equal(run.events[id].aliceBasis,'X');
    assert.equal(run.events[id].bobBasis,'X');
    assert.equal(run.events[id].role,'test');
    assert.equal(run.events[id].keep,false);
  }
  assert.ok(run.publicTranscript.bases.every(row => !('aliceBit' in row) && !('bobBit' in row)));
  assert.equal(run.budget.k,run.plan.testTarget);
});
test('seeded quota acquisition is reproducible', () => {
  const config = {n:230,k:230,pulses:2048,loss:.1,noise:.01};
  assert.deepEqual(simulateFinite(config,seededRng(42)),simulateFinite(config,seededRng(42)));
  assert.notDeepEqual(simulateFinite(config,seededRng(42)),simulateFinite(config,seededRng(43)));
});
test('ordinary channel preserves a surviving prepared photon and separates loss', () => {
  for (const aliceBasis of [0,1]) for (const aliceBit of [0,1]) {
    const photon = preparePhoton({aliceBit,aliceBasis,bobBasis:aliceBasis});
    const snapshot = {...photon};
    const arrived = transmitPhoton(photon,0,() => 0);
    assert.equal(arrived.detected,true);
    assert.deepEqual(arrived.photon,photon);
    assert.notEqual(arrived.photon,photon);
    assert.deepEqual(transmitPhoton(photon,1,() => .999),{detected:false,photon:null});
    assert.deepEqual(photon,snapshot);
  }
});
test('measurement and ordinary readout noise occur on Bob side', () => {
  const photon = preparePhoton({aliceBit:1,aliceBasis:0,bobBasis:0});
  const arrived = transmitPhoton(photon,0,() => .5);
  assert.deepEqual(measureAtBob(arrived,0,0,() => .5),{idealOutcome:1,outcome:1,noiseApplied:false});
  assert.deepEqual(measureAtBob(arrived,0,1,() => .5),{idealOutcome:1,outcome:0,noiseApplied:true});
  assert.equal(arrived.photon?.bit,1);
  assert.equal(measurePhoton({aliceBit:0,aliceBasis:0,bobBasis:1},() => 0).bobBit,0);
  assert.equal(measurePhoton({aliceBit:0,aliceBasis:0,bobBasis:1},() => .999).bobBit,1);
});
test('no test bits and an acquisition shortfall refuse release explicitly', () => {
  const run = simulateFinite({n:57,k:57,pulses:256,loss:0,noise:0},() => 0);
  assert.equal(run.counts.sampled,0);
  assert.equal(run.qber,null);
  assert.equal(run.status,'insufficient-statistics');
  assert.equal(run.counts.pulses,256);
  const correction = reconcileFinite(run,seededRng(5));
  const result = extractFiniteKey(run,correction,seededRng(6));
  assert.equal(result.status,'insufficient-statistics');
  assert.equal(result.outputLength,0);
  assert.deepEqual(result.keyBits,[]);
});
test('all-loss acquisition invents neither detections nor key material', () => {
  const run = simulateFinite({pulses:256,loss:1,noise:0},seededRng(4));
  assert.equal(run.counts.pulses,256);
  assert.equal(run.counts.detected,0);
  assert.equal(run.counts.lost,256);
  assert.equal(run.status,'insufficient-statistics');
  assert.equal(run.budget.outputLength,0);
  assert.ok(run.events.every(event => event.bobBit === null));
});
test('adaptive Cascade uses approximately 0.73/Q and counts both parity messages', () => {
  const alice = Array.from({length:2048},(_,i) => i%2), bob = alice.slice();
  for (let i = 7; i < bob.length; i += 101) bob[i] ^= 1;
  const result = adaptiveCascade(alice,bob,{qber:.01,leakCap:1000},seededRng(341));
  assert.equal(result.firstBlockSize,73);
  assert.equal(result.correctionCount,21);
  assert.equal(result.residualErrors,0);
  assert.deepEqual(result.correctedBob,alice);
  assert.equal(result.leakBits,380);
  assert.equal(result.aliceParityBits,result.bobParityBits);
  assert.equal(result.publicParityPayload.length,1000);
  assert.equal(result.paddingBits,620);
  assert.equal(result.chargedLeakBits,1000);
  assert.ok(result.publicParityPayload.slice(result.leakBits).every(value => value === 0));
  close(result.shannonLimit,2048*.08079313589591118);
});
test('trace truncation never truncates disclosure accounting', () => {
  const alice = randomValues(1024,5), bob = alice.slice();
  for (let i = 1; i < bob.length; i += 64) bob[i] ^= 1;
  const result = adaptiveCascade(alice,bob,{qber:.02,leakCap:500,traceLimit:3},seededRng(19));
  assert.equal(result.trace.length,3);
  assert.equal(result.traceTruncated,true);
  assert.ok(result.traceRows > 3);
  assert.ok(result.leakBits > 6);
  assert.equal(result.publicParityPayload.length,500);
  assert.equal(result.leakBits + result.paddingBits,500);
});
test('reconciliation stops before exceeding its precommitted disclosure cap', () => {
  const base = simulateFinite({n:460,k:460,pulses:2048,loss:0,noise:0},seededRng(1));
  const run = {...base,plan:{...base.plan,leakCap:1}};
  const result = reconcileFinite(run,seededRng(2));
  assert.equal(result.status,'leakage-cap-exceeded');
  assert.equal(result.leakBits,0);
  assert.equal(result.publicParityPayload.length,0);
  const extracted = extractFiniteKey(run,result,seededRng(3));
  assert.equal(extracted.status,'leakage-cap-exceeded');
  assert.equal(extracted.outputLength,0);
});
test('confirmation is independently calculated and a tag mismatch releases nothing', () => {
  const run = simulateFinite({n:7372,k:7372,pulses:32768,loss:0,noise:0},seededRng(42));
  const correction = reconcileFinite(run,seededRng(128));
  correction.correctedBob[0] ^= 1;
  const result = extractFiniteKey(run,correction,seededRng(5));
  assert.equal(result.agreement,false);
  assert.equal(result.status,'agreement-failed');
  assert.equal(result.outputLength,0);
  assert.deepEqual(result.keyBits,[]);
  assert.deepEqual(result.bobKeyBits,[]);
});
test('zero finite budget never falls back to reconciled bits', () => {
  const run = simulateFinite({n:207,k:207,pulses:1024,loss:.1,noise:0},seededRng(42));
  assert.equal(run.status,'passed');
  const result = extractFiniteKey(run,reconcileFinite(run,seededRng(128)),seededRng(5));
  assert.equal(result.status,'budget-empty');
  assert.equal(result.agreement,true);
  assert.equal(result.outputLength,0);
  assert.deepEqual(result.keyBits,[]);
  assert.deepEqual(result.bobKeyBits,[]);
});
test('packed Toeplitz matches fixed examples and the independent scalar implementation', () => {
  assert.deepEqual(toeplitzPacked([1,0,1],2,[1,1,0,1]),[1,0]);
  assert.deepEqual(toeplitzPacked([1,1],3,[1,0,1,1]),[1,1,0]);
  for (const n of [0,1,2,31,32,33,65,127,128,129,513]) {
    for (const m of [0,1,20,31,33,128]) {
      const input = randomValues(n,n+3), seed = randomValues(n && m ? n+m-1 : 0,n+m+7);
      assert.deepEqual(toeplitzPacked(input,m,seed),scalarToeplitz(input,m,seed));
    }
  }
  assert.throws(() => toeplitzPacked([1,0],2,[1,0]),RangeError);
});
test('large packed multiplication follows exact sparse matrix rows', () => {
  const n = 20250, m = 12000, input = Array(n).fill(0);
  input[17] = 1; input[n-1] = 1;
  const seed = randomValues(n+m-1,789);
  const output = toeplitzPacked(input,m,seed);
  assert.deepEqual(output,Array.from({length:m},(_,r) => seed[n-1-17+r] ^ seed[r]));
});
test('finite extraction and OTP delivery use independently derived endpoint strings', () => {
  const run = simulateFinite({n:7372,k:7372,pulses:32768,loss:0,noise:0},seededRng(42));
  const correction = reconcileFinite(run,seededRng(128));
  const result = extractFiniteKey(run,correction,seededRng(2048));
  assert.equal(result.status,'ready');
  assert.equal(result.outputLength,2135);
  assert.equal(result.agreementLeak,20);
  assert.equal(result.budget.securityCost,60.794705707972525);
  assert.deepEqual(result.keyBits,result.bobKeyBits);
  assert.notDeepEqual(result.seedBits.slice(0,128),result.agreementSeedBits.slice(0,128));
  const state = createOtpState(result.keyBits);
  // Independently supplied UTF-8 bytes of GOD IS LOVE (11 bytes).
  const message = [71,79,68,32,73,83,32,76,79,86,69];
  const delivery = encryptOtp(state,message);
  assert.equal(state.cursor,88);
  assert.equal(delivery.remainingBits,2047);
  assert.deepEqual(Array.from(decryptOtp(delivery.cipherBytes,result.bobKeyBits.slice(0,88))),message);
  const before = state.cursor;
  assert.throws(() => encryptOtp(state,Array(1000).fill(0)),RangeError);
  assert.equal(state.cursor,before);
});
test('missing observations and invalid parameters cannot create a finite budget', () => {
  const common = {n:1000,k:1000,qTol:.02,leakBits:200};
  for (const input of [{...common,n:0},{...common,k:0},{...common,observedQber:null},{...common,targetReached:false}]) {
    assert.equal(finiteKeyBudget(input).outputLength,0);
    assert.equal(finiteKeyBudget(input).status,'insufficient-statistics');
  }
  for (const epsSec of [0,1,NaN,-1]) assert.throws(() => finiteKeyBudget({...common,epsSec}),RangeError);
  assert.throws(() => makePlan({pulses:100001}),RangeError);
  assert.throws(() => makePlan({pulses:0}),RangeError);
  for (const config of [{n:0},{k:0},{n:-1},{k:NaN},{n:1.5}]) assert.throws(() => makePlan(config),RangeError);
  assert.throws(() => finiteKeyBudget({...common,leakBits:-1}),RangeError);
  assert.throws(() => preparePhoton({aliceBit:2,aliceBasis:0,bobBasis:0}),RangeError);
  assert.throws(() => transmitPhoton(preparePhoton({aliceBit:0,aliceBasis:0,bobBasis:0}),-.1,seededRng(1)),RangeError);
});

test('the complete public parity payload determines the adaptive query schedule and stopping', () => {
  // A separate transcript interpreter receives only public inputs. In particular
  // it never receives Alice's or Bob's private bit arrays and never computes a
  // parity from them. This checks the communication model, not QKD security.
  const replayPublic = (n: number, firstSize: number, cap: number, payload: number[], seed: number) => {
    const publicRng = seededRng(seed);
    const history: {id:number;pass:number;positions:number[]}[] = [];
    const stack: {id:number;pass:number;positions:number[]}[] = [];
    const queued = new Set();
    const schedule: string[] = [];
    let cursor = 0, nextId = 0, corrections = 0, stopped = false;
    const enqueue = (block: {id:number;pass:number;positions:number[]}) => {
      if (!queued.has(block.id)) { stack.push(block); queued.add(block.id); }
    };
    const query = (block: {id:number;pass:number;positions:number[]}, positions: number[], kind: string): number|null => {
      if (cursor + 2 > cap) { stopped = true; return null; }
      const a = payload[cursor++], b = payload[cursor++];
      assert.ok((a === 0 || a === 1) && (b === 0 || b === 1));
      schedule.push([kind,block.pass,block.id,positions.length,positions.slice(0,128).join(','),a,b].join('|'));
      return a ^ b;
    };
    protocol: for (let pass = 1; pass <= 4; pass++) {
      const positions = Array.from({length:n},(_,i) => i);
      for (let end = n-1; end > 0; end--) {
        const other = Math.floor(publicRng()*(end+1));
        const saved = positions[end]; positions[end] = positions[other]; positions[other] = saved;
      }
      const size = Math.min(n,firstSize*2**(pass-1));
      for (let start = 0; start < n; start += size) {
        const block = {id:nextId++,pass,positions:positions.slice(start,start+size)};
        history.push(block); enqueue(block);
        while (stack.length) {
          const active = stack.pop();
          assert.ok(active);
          if (!active) throw new Error('Empty public schedule');
          queued.delete(active.id);
          const mismatch = query(active,active.positions,'block-parity');
          if (mismatch === null) break protocol;
          if (!mismatch) continue;
          let candidates = active.positions.slice();
          while (candidates.length > 1) {
            const split = Math.ceil(candidates.length/2);
            const left = candidates.slice(0,split);
            const inLeft = query(active,left,'search-parity');
            if (inLeft === null) break protocol;
            candidates = inLeft ? left : candidates.slice(split);
          }
          const correctedPosition = candidates[0];
          schedule.push(['correction',active.pass,active.id,correctedPosition].join('|'));
          corrections++;
          // Query locations follow public corrections and public permutations.
          // Search prior public blocks, rather than the engine's membership map.
          for (const previous of history) {
            if (previous.id !== active.id && previous.positions.includes(correctedPosition)) enqueue(previous);
          }
        }
      }
    }
    if (!stopped) assert.ok(payload.slice(cursor).every(bit => bit === 0));
    return {schedule,consumed:cursor,corrections,stopped};
  };
  for (const [n,qber,cap,seed] of [[512,.04,512,19],[1024,.01,350,37],[512,.04,40,51]]) {
    const alice = randomValues(n,seed+100), bob = alice.slice();
    for (let i = 5; i < n; i += Math.round(1/qber)) bob[i] ^= 1;
    const result = adaptiveCascade(alice,bob,{qber,leakCap:cap,traceLimit:10000},seededRng(seed));
    const publicOnly = replayPublic(n,result.firstBlockSize,cap,result.publicParityPayload,seed);
    const recorded = result.trace.map(row => row.kind === 'correction'
      ? [row.kind,row.pass,row.block,row.index].join('|')
      : [row.kind,row.pass,row.block,row.indicesCount,row.indices?.join(','),row.aliceParity,row.bobParity].join('|'));
    assert.deepEqual(publicOnly.schedule,recorded);
    assert.equal(publicOnly.consumed,result.leakBits);
    assert.equal(publicOnly.corrections,result.correctionCount);
    assert.equal(publicOnly.stopped,result.status === 'leakage-cap-exceeded');
  }
});

test('a browser acquisition cap cannot shrink or replace either explicit quota', () => {
  const run = simulateFinite({n:900,k:900,pulses:1024,loss:0,noise:0},seededRng(42));
  assert.equal(run.plan.keyTarget,900);
  assert.equal(run.plan.testTarget,900);
  assert.equal(run.plan.signalCap,1024);
  assert.equal(run.counts.pulses,1024);
  assert.equal(run.status,'insufficient-statistics');
  assert.ok(run.alice.length < 900 || run.sampledIndices.length < 900);
  const result = extractFiniteKey(run,reconcileFinite(run,seededRng(3)),seededRng(4));
  assert.equal(result.status,'insufficient-statistics');
  assert.equal(result.outputLength,0);
  assert.deepEqual(result.keyBits,[]);
});
test('unequal fixed quotas set the Table I basis probabilities before transmission', () => {
  const config = {n:3600,k:900,pulses:15000,loss:.1,noise:0};
  const plan = makePlan(config);
  close(plan.basisProbability,2/3);
  const forecast = projectKey(config);
  close(forecast.nominalDetectedSignals,8100,1e-8);
  close(forecast.approximateSignalsForQuotas,9000,1e-8);
  const run = simulateFinite(config,seededRng(42));
  assert.equal(run.status,'passed');
  assert.equal(run.alice.length,3600);
  assert.ok(run.sampledIndices.length >= 900);
  assert.equal(run.plan.keyTarget,3600);
  assert.equal(run.plan.testTarget,900);
  assert.ok(run.remainingIndices.every(id => run.events[id].aliceBasis === 'Z'));
  assert.ok(run.sampledIndices.every(id => run.events[id].aliceBasis === 'X'));
});
test('the 5% tolerance figures printed on the page follow from the budget', () => {
  // The page says: at n = k, Q = 5% and epsilon 1e-6, no key below about 23,000
  // bits, and about 125 bits at the lab's largest block.
  const at = (n: number) => projectKey({n,k:n,qTol:.05}).budget.outputLength;
  for (const n of [900,7372,15000,23000,23136]) assert.equal(at(n),0);
  assert.ok(at(23137) > 0);
  assert.equal(at(25000),125);
});
