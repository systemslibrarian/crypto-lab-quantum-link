import test from 'node:test';
import assert from 'node:assert/strict';
import {
  seededRng, measurePolarization, measurePhoton, simulate, wilsonInterval,
  cascade, toeplitz, extractTeachingKey, createOtpState, encryptOtp, decryptOtp,
} from './engine.mjs';

function close(actual, expected, tolerance, label = '') {
  assert.ok(Math.abs(actual-expected) <= tolerance, label + ': ' + actual + ' versus ' + expected);
}
function randomBits(n, seed) {
  const rng = seededRng(seed);
  return Array.from({length:n}, () => rng() < 0.5 ? 0 : 1);
}

test('seeded batches reproduce exactly, while a changed seed changes the run', () => {
  const config = {pulses:2048,loss:0.1,noise:0.02,sampleFraction:0.25};
  const first = simulate(config,seededRng(42));
  assert.deepEqual(first,simulate(config,seededRng(42)));
  assert.notDeepEqual(first,simulate(config,seededRng(43)));
});

test('manual matched bases preserve both bits, including endpoint RNG values', () => {
  for (const aliceBasis of [0,1]) for (const aliceBit of [0,1]) {
    for (const x of [0,0.5,0.999999999]) {
      const event = measurePhoton({aliceBit,aliceBasis,bobBasis:aliceBasis},() => x);
      assert.equal(event.bobBit,aliceBit);
      assert.equal(event.keep,true);
      assert.equal(event.probabilities.outcome0,1-aliceBit);
    }
  }
  assert.equal(measurePolarization(90,0,() => 0),1);
  assert.equal(measurePolarization(0,0,() => 0.999999999),0);
});

test('manual mismatched bases produce unbiased measurement distributions', () => {
  const rng = seededRng(91);
  let ones = 0;
  for (let i = 0; i < 20000; i++) {
    const event = measurePhoton({aliceBit:1,aliceBasis:0,bobBasis:1},rng);
    ones += event.bobBit;
    assert.equal(event.keep,false);
    assert.deepEqual(event.probabilities,{outcome0:0.5,outcome1:0.5});
  }
  close(ones/20000,0.5,0.015);
});

test('loss and readout flips are distinct, and endpoint probabilities are explicit', () => {
  const lost = measurePhoton({aliceBit:1,aliceBasis:0,bobBasis:0,loss:1},seededRng(3));
  assert.equal(lost.detected,false);
  assert.equal(lost.bobBit,null);
  assert.equal(lost.role,'lost');
  const flipped = measurePhoton({aliceBit:1,aliceBasis:1,bobBasis:1,noise:1},seededRng(4));
  assert.equal(flipped.bobBit,0);
  assert.equal(flipped.noiseApplied,true);
  assert.deepEqual(flipped.observedProbabilities,{outcome0:1,outcome1:0});
});

test('ideal BB84 sifts approximately half the detections and has zero disagreements', () => {
  const run = simulate({pulses:20000,loss:0,noise:0,sampleFraction:0.2},seededRng(12));
  close(run.counts.sifted/run.counts.detected,0.5,0.015);
  assert.equal(run.sampleErrors,0);
  assert.equal(run.qber,0);
  assert.deepEqual(run.alice,run.bob);
  assert.equal(run.counts.remaining + run.counts.sampled,run.counts.sifted);
});

test('sampling removes every publicly disclosed sample from key candidates', () => {
  const run = simulate({pulses:1024,loss:0.1,noise:0.1,sampleFraction:0.3},seededRng(20));
  const remaining = new Set(run.remainingIndices);
  for (const id of run.sampledIndices) {
    assert.equal(remaining.has(id),false);
    assert.equal(run.events[id].keep,false);
    assert.equal(run.events[id].role,'test');
  }
  assert.deepEqual(run.alice,run.remainingIndices.map(id => run.events[id].aliceBit));
  assert.deepEqual(run.bob,run.remainingIndices.map(id => run.events[id].bobBit));
  assert.equal(run.publicTranscript.sample.length,run.counts.sampled);
  const full = simulate({pulses:100,loss:0,noise:0,sampleFraction:1},seededRng(20));
  assert.equal(full.alice.length,0);
});

test('the public transcript discloses bases and sampled values, not unsampled key bits', () => {
  const run = simulate({pulses:200,loss:0,noise:0,sampleFraction:0.2},seededRng(30));
  for (const row of run.publicTranscript.bases) {
    assert.equal('aliceBit' in row,false);
    assert.equal('bobBit' in row,false);
  }
  assert.equal('alice' in run.publicTranscript,false);
  assert.equal('bob' in run.publicTranscript,false);
  assert.ok(run.publicTranscript.sample.every(row => run.sampledIndices.includes(row.id)));
});

test('independent loss and noise recover expected frequencies with a sampled interval', () => {
  const run = simulate({pulses:50000,loss:0.2,noise:0.04,sampleFraction:0.5},seededRng(322));
  close(run.counts.detected/run.counts.pulses,0.8,0.01);
  close(run.qber,0.04,0.008);
  assert.ok(run.interval.lower <= 0.04 && run.interval.upper >= 0.04);
});

test('zero samples give an unknown QBER, and zero observed errors keep a positive upper interval', () => {
  const run = simulate({pulses:100,loss:0,noise:0,sampleFraction:0},seededRng(44));
  assert.equal(run.qber,null);
  assert.equal(run.interval.estimate,null);
  assert.deepEqual(wilsonInterval(0,0),{lower:0,upper:1,estimate:null,n:0,errors:0,confidence:0.95});
  assert.ok(wilsonInterval(0,100).upper > 0);
  close(wilsonInterval(5,100).lower,0.02154367915436796,1e-12);
  close(wilsonInterval(5,100).upper,0.11175046923191913,1e-12);
  assert.ok(wilsonInterval(5,100).upper-wilsonInterval(5,100).lower >
    wilsonInterval(50,1000).upper-wilsonInterval(50,1000).lower);
});

test('all-loss runs produce no candidates and no invented measurements', () => {
  const run = simulate({pulses:256,loss:1,noise:1,sampleFraction:0.5},seededRng(9));
  assert.equal(run.counts.lost,256);
  assert.equal(run.alice.length,0);
  assert.equal(run.qber,null);
  assert.ok(run.events.every(e => e.bobBit === null));
});

test('Cascade corrects a noisy block and exercises prior-pass lookback', () => {
  const alice = randomBits(2048,913), bob = alice.slice();
  for (let i = 7; i < bob.length; i += 47) bob[i] ^= 1;
  const originalBob = bob.slice();
  const result = cascade(alice,bob,{passes:4,blockSize:16},seededRng(341));
  assert.equal(result.residualErrors,0);
  assert.equal(result.correctionCount,44);
  assert.deepEqual(result.correctedBob,alice);
  assert.deepEqual(bob,originalBob);
  const corrections = result.trace.filter(row => row.kind === 'correction');
  assert.ok(corrections.some((row,i) => i > 0 && row.pass < corrections[i-1].pass));
});

test('every Cascade parity announcement and its disclosure count can be replayed', () => {
  const alice = randomBits(256,89), bob = alice.slice();
  for (const i of [3,4,18,30,61,99]) bob[i] ^= 1;
  const result = cascade(alice,bob,{passes:4,blockSize:8},seededRng(11));
  const replay = bob.slice();
  let announced = 0;
  for (const row of result.trace) {
    if (row.kind === 'correction') {
      assert.notEqual(alice[row.index],replay[row.index]);
      replay[row.index] ^= 1;
    } else {
      assert.equal(row.aliceParity,row.indices.reduce((p,i) => p ^ alice[i],0));
      assert.equal(row.bobParity,row.indices.reduce((p,i) => p ^ replay[i],0));
      announced += row.disclosedBits;
    }
  }
  assert.deepEqual(replay,result.correctedBob);
  assert.equal(result.leakBits,announced);
  assert.equal(result.aliceParityBits+result.bobParityBits,announced);
});

test('finite Cascade passes can leave even errors; agreement then refuses output', () => {
  const alice = Array(128).fill(0), bob = alice.slice();
  bob[0] = 1; bob[1] = 1;
  const result = cascade(alice,bob,{passes:1,blockSize:128},seededRng(1));
  assert.equal(result.correctionCount,0);
  assert.equal(result.residualErrors,2);
  const extracted = extractTeachingKey({alice,bob:result.correctedBob,
    leakBits:result.leakBits,assumedEntropy:128,marginBits:32},seededRng(5));
  assert.equal(extracted.agreement,false);
  assert.equal(extracted.status,'agreement-failed');
  assert.equal(extracted.outputLength,0);
  assert.deepEqual(extracted.keyBits,[]);
  assert.deepEqual(extracted.bobKeyBits,[]);
});

test('Toeplitz orientation matches small known GF(2) examples and validates the seed', () => {
  assert.deepEqual(toeplitz([1,0,1],2,[1,1,0,1]),[1,0]);
  assert.deepEqual(toeplitz([1,1],3,[1,0,1,1]),[1,1,0]);
  assert.deepEqual(toeplitz([0,0,0],2,[1,0,1,0]),[0,0]);
  assert.deepEqual(toeplitz([1,0],0,[]),[]);
  assert.deepEqual(toeplitz([],3,[]),[0,0,0]);
  assert.throws(() => toeplitz([1,0],2,[1,0]),RangeError);
});

test('extraction subtracts disclosure, agreement and margin; endpoints compute independently', () => {
  const alice = randomBits(256,18), bob = alice.slice();
  const extracted = extractTeachingKey({alice,bob,leakBits:20,assumedEntropy:255.9,marginBits:32},seededRng(55));
  assert.equal(extracted.outputLength,171);
  assert.equal(extracted.agreementLeak,32);
  assert.equal(extracted.totalLeakBits,52);
  assert.equal(extracted.entropyIsAssumed,true);
  assert.deepEqual(extracted.keyBits,extracted.bobKeyBits);
  assert.notDeepEqual(extracted.agreementSeedBits.slice(0,128),extracted.seedBits.slice(0,128));
  assert.deepEqual(extracted.keyBits,toeplitz(alice,171,extracted.seedBits));
});

test('zero entropy or exhausted allowance produces exactly zero bits, with no raw-bit fallback', () => {
  const alice = randomBits(128,18);
  for (const config of [
    {assumedEntropy:0,leakBits:0,marginBits:0},
    {assumedEntropy:64,leakBits:0,marginBits:32},
    {assumedEntropy:128,leakBits:100,marginBits:32},
  ]) {
    const extracted = extractTeachingKey({alice,bob:alice.slice(),...config},seededRng(55));
    assert.equal(extracted.agreement,true);
    assert.equal(extracted.status,'budget-empty');
    assert.equal(extracted.outputLength,0);
    assert.deepEqual(extracted.keyBits,[]);
    assert.deepEqual(extracted.bobKeyBits,[]);
  }
});

test('OTP consumes actual UTF-8 byte length, supports independent receiver keys, and never reuses a segment', () => {
  // UTF-8 for A followed by the smiling face U+1F642: five bytes, forty bits.
  const utf8 = Uint8Array.from([0x41,0xf0,0x9f,0x99,0x82]);
  const aliceKey = randomBits(48,31), bobKey = aliceKey.slice();
  const state = createOtpState(aliceKey);
  const result = encryptOtp(state,utf8);
  assert.equal(result.bitLength,40);
  assert.equal(state.cursor,40);
  assert.deepEqual(decryptOtp(result.cipherBytes,bobKey.slice(result.startOffset,result.startOffset+result.bitLength)),utf8);
  const next = encryptOtp(state,Uint8Array.from([0x21]));
  assert.equal(next.startOffset,40);
  assert.equal(state.cursor,48);
  assert.equal(next.remainingBits,0);
  assert.throws(() => encryptOtp(state,Uint8Array.from([0x21])),RangeError);
  assert.equal(state.cursor,48);
});

test('OTP refuses insufficient or malformed input atomically', () => {
  const state = createOtpState(Array(15).fill(1));
  assert.throws(() => encryptOtp(state,[0,1]),RangeError);
  assert.equal(state.cursor,0);
  assert.throws(() => encryptOtp(state,[256]),RangeError);
  assert.equal(state.cursor,0);
  const result = encryptOtp(state,[0x00]);
  assert.deepEqual(Array.from(result.cipherBytes),[0xff]);
  assert.equal(state.cursor,8);
  assert.throws(() => decryptOtp(result.cipherBytes,Array(7).fill(1)),RangeError);
  const input = Array(8).fill(0), copy = createOtpState(input);
  input[0] = 1;
  assert.equal(copy.keyBits[0],0);
});


test('repeated seeded normal-noise batches show lower sample variance with larger batches', () => {
  const observed = pulses => Array.from({length:80}, (_,i) =>
    simulate({pulses,loss:0.1,noise:0.05,sampleFraction:0.25},seededRng(8129*(i+1))).qber);
  const variance = values => {
    assert.ok(values.every(Number.isFinite));
    const mean = values.reduce((sum,x) => sum+x,0)/values.length;
    return values.reduce((sum,x) => sum+(x-mean)**2,0)/(values.length-1);
  };
  const small = observed(128), large = observed(2048);
  // Both use the same configured independent readout-error probability.
  // This is an empirical regression for fixed seeds, not a security test.
  assert.ok(variance(small) > 4*variance(large));
  close(large.reduce((sum,x) => sum+x,0)/large.length,0.05,0.01);
});

test('invalid parameters fail explicitly', () => {
  assert.throws(() => simulate({protocol:'b92'},seededRng(1)),RangeError);
  assert.throws(() => simulate({loss:-1},seededRng(1)),RangeError);
  assert.throws(() => simulate({pulses:1.5},seededRng(1)),RangeError);
  assert.throws(() => measurePhoton({aliceBit:2,aliceBasis:0,bobBasis:0},seededRng(1)),RangeError);
  assert.throws(() => measurePolarization(0,0,() => 1),RangeError);
  assert.throws(() => cascade([0],[0,1],{},seededRng(1)),RangeError);
  assert.throws(() => extractTeachingKey({alice:[0],bob:[0],assumedEntropy:2},seededRng(1)),RangeError);
  assert.throws(() => wilsonInterval(2,1),RangeError);
});
