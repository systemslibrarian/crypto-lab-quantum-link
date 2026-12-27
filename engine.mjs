/**
 * Quantum Link educational engine. Classical probabilities, never quantum hardware.
 * No entropy estimate or QKD security proof is inferred from these simulations.
 * Angles are polarization angles in degrees. Noise is an independent Bob logical
 * bit/readout flip, NOT a calibrated physical device/channel model.
 * The ideal model requires independent uniform choices and seeds. A publicly
 * replayable seeded RNG is a teaching device and supplies no secrecy.
 */
const MAX_BITS = 200000;
const DEG = Math.PI / 180;
function integer(value, name, min = 0, max = MAX_BITS) {
  if (!Number.isInteger(value) || value < min || value > max) throw new RangeError(name + ' is out of range');
  return value;
}
function probability(value, name) {
  if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError(name + ' must be between 0 and 1');
  return value;
}
function bits(value, name = 'bits') {
  if (!value || typeof value[Symbol.iterator] !== 'function') throw new TypeError(name + ' must be an iterable of bits');
  const out = Array.from(value);
  if (out.length > MAX_BITS || out.some(b => b !== 0 && b !== 1)) throw new RangeError(name + ' must contain only 0 and 1');
  return out;
}
function random(rng) {
  if (typeof rng !== 'function') throw new TypeError('Supply an RNG function; replay seeds are teaching only');
  const x = rng();
  if (!Number.isFinite(x) || x < 0 || x >= 1) throw new RangeError('RNG must return a number in [0,1)');
  return x;
}
function bit(rng) { return random(rng) < 0.5 ? 0 : 1; }
function shuffled(values, rng) {
  const out = values.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random(rng) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function randomBits(n, rng) { return Array.from({length:n}, () => bit(rng)); }
function agree(a, b) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a[i] ^ b[i];
  return mismatch === 0;
}
/** Reproducible TEST RNG only. Never secret randomness. */
export function seededRng(seed = 1) {
  let s = Number(seed) >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Ideal polarization measurement: probability of outcome zero is cos²(a-b). */
export function measurePolarization(stateAngle, measurementAngle, rng) {
  if (!Number.isFinite(stateAngle) || !Number.isFinite(measurementAngle)) throw new RangeError('Angles must be finite');
  let p0 = Math.cos((stateAngle - measurementAngle) * DEG) ** 2;
  if (p0 < 1e-15) p0 = 0;
  if (p0 > 1 - 1e-15) p0 = 1;
  return random(rng) < p0 ? 0 : 1;
}
/**
 * One BB84 pulse. Numeric bases: 0=Z (0°), 1=X (45°).
 * probabilities describe the ideal outcome GIVEN detection. The separate
 * observedProbabilities add the independent readout-flip model. Loss produces
 * no bit. A mismatched basis is unbiased; matched bases reproduce Alice's bit
 * in the ideal model. All event data is an omniscient teaching view.
 */
export function measurePhoton(config, rng) {
  const aliceBit = integer(config.aliceBit, 'aliceBit', 0, 1);
  const ai = integer(config.aliceBasis, 'aliceBasis', 0, 1);
  const bi = integer(config.bobBasis, 'bobBasis', 0, 1);
  const loss = probability(config.loss ?? 0, 'loss');
  const noise = probability(config.noise ?? 0, 'noise');
  const aliceAngle = ai * 45 + aliceBit * 90, bobAngle = bi * 45;
  const matched = ai === bi, p0 = matched ? 1 - aliceBit : 0.5;
  const observedP0 = p0 * (1-noise) + (1-p0) * noise;
  const detected = random(rng) >= loss;
  const idealOutcome = detected ? measurePolarization(aliceAngle,bobAngle,rng) : null;
  const noiseApplied = detected && random(rng) < noise;
  const bobBit = detected ? idealOutcome ^ Number(noiseApplied) : null;
  const role = !detected ? 'lost' : matched ? 'key' : 'discard';
  return {id:config.id ?? 0, aliceBit, aliceAngle, aliceBasis:ai ? 'X' : 'Z',
    bobBasis:bi ? 'X' : 'Z', aliceBasisIndex:ai, bobBasisIndex:bi, bobAngle,
    bobBit, bobOutcome:bobBit, idealOutcome, detected, role, testKind:null,
    keep:role === 'key', matched, noiseApplied,
    probabilities:{outcome0:p0,outcome1:1-p0},
    observedProbabilities:{outcome0:observedP0,outcome1:1-observedP0}};
}
/**
 * BB84 only in v1. alice/bob contain POST-SAMPLE retained key candidates.
 * sampledIndices and remainingIndices index events (zero based). All revealed
 * sample bits are removed from both retained strings. keep iff role is key.
 */
export function simulate(config = {}, rng) {
  const protocol = config.protocol ?? 'bb84';
  if (protocol !== 'bb84') throw new RangeError('This version implements BB84 only');
  const pulses = integer(config.pulses ?? 1024, 'pulses', 1, 100000);
  const loss = probability(config.loss ?? 0.1, 'loss');
  const noise = probability(config.noise ?? 0.01, 'noise');
  const fraction = probability(config.sampleFraction ?? 0.2, 'sampleFraction');
  const events = [], candidates = [];
  for (let id = 0; id < pulses; id++) {
    const event = measurePhoton({id,aliceBit:bit(rng),aliceBasis:bit(rng),bobBasis:bit(rng),loss,noise},rng);
    events.push(event);
    if (event.keep) candidates.push(id);
  }
  const sampleCount = Math.floor(candidates.length * fraction);
  const sampledIndices = shuffled(candidates,rng).slice(0,sampleCount).sort((a,b) => a-b);
  const sampledSet = new Set(sampledIndices);
  const remainingIndices = candidates.filter(id => !sampledSet.has(id));
  let sampleErrors = 0;
  for (const id of sampledIndices) {
    const e = events[id]; e.role = 'test'; e.testKind = 'sampled-key'; e.keep = false;
    sampleErrors += Number(e.aliceBit !== e.bobBit);
  }
  const alice = remainingIndices.map(id => events[id].aliceBit);
  const bob = remainingIndices.map(id => events[id].bobBit);
  const publicTranscript = {protocol,
    detectedPositions:events.filter(e => e.detected).map(e => e.id),
    bases:events.filter(e => e.detected).map(e => ({id:e.id,aliceBasis:e.aliceBasis,bobBasis:e.bobBasis})),
    siftedPositions:candidates.slice(),
    sample:sampledIndices.map(id => ({id,aliceBit:events[id].aliceBit,bobBit:events[id].bobBit}))};
  const detected = events.reduce((s,e) => s + Number(e.detected),0);
  return {protocol,events,alice,bob,sampledIndices,remainingIndices,sampleErrors,
    qber:sampleCount ? sampleErrors/sampleCount : null,
    interval:wilsonInterval(sampleErrors,sampleCount),chsh:null,publicTranscript,
    counts:{pulses,detected,lost:pulses-detected,sifted:candidates.length,
      sampled:sampleCount,tested:sampleCount,chshTests:0,remaining:alice.length,
      discarded:events.filter(e => e.role === 'discard').length}};
}
/** Wilson 95% interval for independent Bernoulli errors, not a secrecy bound. */
export function wilsonInterval(errors, total) {
  integer(total,'total',0,Number.MAX_SAFE_INTEGER);
  integer(errors,'errors',0,total);
  if (!total) return {lower:0,upper:1,estimate:null,n:0,errors,confidence:0.95};
  const z = 1.959963984540054, p = errors/total, z2 = z*z;
  const denominator = 1 + z2/total;
  const center = (p + z2/(2*total))/denominator;
  const radius = z * Math.sqrt(p*(1-p)/total + z2/(4*total*total))/denominator;
  return {lower:Math.max(0,center-radius),upper:Math.min(1,center+radius),
    estimate:p,n:total,errors,confidence:0.95};
}
/**
 * Educational Cascade: shuffled, growing parity blocks, binary searches, and
 * lookback over previously processed blocks. Alice is consulted ONLY for parity.
 * Count both publicly announced parities conservatively (two bits per query).
 * residualErrors is simulator truth computed AFTER correction, never an oracle
 * used by the protocol. Finite passes can leave even-error patterns unresolved.
 */
export function cascade(aliceInput, bobInput, options = {}, rng) {
  const alice = bits(aliceInput, 'alice'), correctedBob = bits(bobInput, 'bob');
  if (alice.length !== correctedBob.length) throw new RangeError('Bit strings must have equal lengths');
  const passCount = integer(options.passes ?? 4, 'passes', 1, 12);
  const firstSize = integer(options.blockSize ?? 16, 'blockSize', 1);
  const n = alice.length, trace = [], passes = [], membership = Array.from({length:n}, () => []);
  const pending = [], queued = new Set();
  let correctionCount = 0, leakBits = 0, nextBlock = 0;
  const parity = (values, indices) => indices.reduce((p,i) => p ^ values[i], 0);
  const compare = (indices, block, kind) => {
    const aliceParity = parity(alice, indices), bobParity = parity(correctedBob, indices);
    leakBits += 2;
    trace.push({kind, pass:block.pass, block:block.id, indices:indices.slice(), aliceParity, bobParity, disclosedBits:2});
    return aliceParity ^ bobParity;
  };
  const enqueue = block => {
    if (!queued.has(block.id)) { queued.add(block.id); pending.push(block); }
  };
  const drain = () => {
    while (pending.length) {
      const block = pending.pop(); queued.delete(block.id);
      if (!compare(block.indices, block, 'block-parity')) continue;
      let search = block.indices.slice();
      while (search.length > 1) {
        const middle = Math.ceil(search.length / 2), left = search.slice(0, middle);
        search = compare(left, block, 'search-parity') ? left : search.slice(middle);
      }
      const index = search[0];
      correctedBob[index] ^= 1;
      correctionCount++;
      trace.push({kind:'correction', pass:block.pass, block:block.id, index});
      for (const affected of membership[index]) if (affected.id !== block.id) enqueue(affected);
    }
  };
  for (let p = 0; p < passCount; p++) {
    const size = Math.min(Math.max(1,n), firstSize * 2 ** p);
    const permutation = shuffled(Array.from({length:n}, (_,i) => i), rng);
    const beforeCorrections = correctionCount, beforeLeak = leakBits;
    let blockCount = 0;
    for (let start = 0; start < n; start += size) {
      const block = {id:nextBlock++, pass:p+1, indices:permutation.slice(start,start+size)};
      blockCount++;
      for (const i of block.indices) membership[i].push(block);
      enqueue(block); drain();
    }
    passes.push({pass:p+1, blockSize:size, blocks:blockCount,
      corrections:correctionCount-beforeCorrections, leakBits:leakBits-beforeLeak});
  }
  const residualErrors = alice.reduce((s,b,i) => s + Number(b !== correctedBob[i]), 0);
  return {correctedBob, correctionCount, residualErrors, leakBits, disclosureBits:leakBits,
    aliceParityBits:leakBits/2, bobParityBits:leakBits/2, trace, passes};
}
/**
 * GF(2) Toeplitz universal-hash illustration: T[r,c] = seed[n-1-c+r].
 * Exactly n+m-1 independent seed bits are required when n,m are nonzero.
 * Output width does not imply entropy; this routine is also used for a tag.
 */
export function toeplitz(input, outputLength, seedInput) {
  const value = bits(input), m = integer(outputLength, 'outputLength');
  const seed = bits(seedInput, 'seedBits'), n = value.length;
  const needed = n && m ? n + m - 1 : 0;
  if (seed.length !== needed) throw new RangeError('Toeplitz seed length must be ' + needed);
  const out = Array(m).fill(0);
  for (let r = 0; r < m; r++) for (let c = 0; c < n; c++) out[r] ^= value[c] & seed[n - 1 - c + r];
  return out;
}
/**
 * An ASSUMED pre-disclosure entropy allowance, not an entropy estimate/proof.
 * Alice publishes a 32-bit universal-hash agreement tag; Bob compares locally.
 * A mismatched pair can still share a tag (probability <= 2^-32 with a truly
 * independent uniform seed). Extraction uses a SEPARATE seed draw. The supplied
 * RNG must satisfy those independence/uniformity assumptions for that bound;
 * public deterministic replay does not establish them or supply secrecy.
 */
export function extractTeachingKey(config, rng) {
  const alice = bits(config.alice, 'alice'), bob = bits(config.bob, 'bob');
  if (alice.length !== bob.length) throw new RangeError('Bit strings must have equal lengths');
  const leakBits = integer(config.leakBits ?? 0, 'leakBits', 0, Number.MAX_SAFE_INTEGER);
  const marginBits = integer(config.marginBits ?? 32, 'marginBits', 0, Number.MAX_SAFE_INTEGER);
  const assumedEntropy = config.assumedEntropy ?? 0;
  if (!Number.isFinite(assumedEntropy) || assumedEntropy < 0 || assumedEntropy > alice.length)
    throw new RangeError('Assumed entropy must be between zero and the retained bit count');
  const agreementLeak = 32;
  const agreementSeedBits = randomBits(alice.length ? alice.length + agreementLeak - 1 : 0, rng);
  const agreementTag = toeplitz(alice, agreementLeak, agreementSeedBits);
  const bobAgreementTag = toeplitz(bob, agreementLeak, agreementSeedBits);
  const agreement = agree(agreementTag, bobAgreementTag);
  const budget = Math.max(0, Math.floor(assumedEntropy) - leakBits - agreementLeak - marginBits);
  const outputLength = agreement ? budget : 0;
  const seedBits = randomBits(alice.length && outputLength ? alice.length + outputLength - 1 : 0, rng);
  const keyBits = toeplitz(alice, outputLength, seedBits);
  const bobKeyBits = toeplitz(bob, outputLength, seedBits);
  const status = !agreement ? 'agreement-failed' : outputLength ? 'ready' : 'budget-empty';
  const message = status === 'ready' ? 'Teaching key under the stated entropy assumption.'
    : status === 'agreement-failed' ? 'Agreement tag mismatch; no key released.'
    : 'No key fits the assumed entropy allowance after public disclosure and margin.';
  return {keyBits, bobKeyBits, outputLength, agreement, agreementLeak, leakBits,
    totalLeakBits:leakBits+agreementLeak, assumedEntropy, marginBits, budget,
    seedBits, agreementSeedBits, agreementTag, bobAgreementTag, status, message,
    tagCollisionProbability:2 ** -32, entropyIsAssumed:true};
}
function bytes(input) {
  if (!input || typeof input[Symbol.iterator] !== 'function') throw new TypeError('Supply byte values');
  const out = Array.from(input);
  if (out.some(b => !Number.isInteger(b) || b < 0 || b > 255)) throw new RangeError('Bytes must be integers in [0,255]');
  return out;
}
function xorBytes(value, pad) {
  return Uint8Array.from(value, (b,i) => {
    let k = 0;
    for (let j = 0; j < 8; j++) k = (k << 1) | pad[i*8+j];
    return b ^ k;
  });
}
/** Sender inventory; cursor is a BIT offset. Key bits are copied. */
export function createOtpState(keyBits) { return {keyBits:bits(keyBits, 'keyBits'), cursor:0}; }
/** Byte-only API: use TextEncoder for UTF-8 before calling. No authentication is added. */
export function encryptOtp(state, plainBytes) {
  const value = bytes(plainBytes), key = bits(state.keyBits, 'keyBits');
  const startOffset = integer(state.cursor, 'cursor', 0, key.length), bitLength = value.length * 8;
  if (bitLength > key.length - startOffset) throw new RangeError('Insufficient unused key bits: need ' + bitLength + ', have ' + (key.length-startOffset));
  const keyBitsUsed = key.slice(startOffset,startOffset+bitLength);
  const cipherBytes = xorBytes(value, keyBitsUsed);
  state.cursor = startOffset + bitLength;
  return {cipherBytes, keyBitsUsed, startOffset, bitLength, remainingBits:key.length-state.cursor};
}
/** Pass Bob's matching key slice, not Alice's, to demonstrate independent endpoints. */
export function decryptOtp(cipherBytes, keyBitsUsed) {
  const value = bytes(cipherBytes), key = bits(keyBitsUsed, 'keyBitsUsed');
  if (key.length !== value.length * 8) throw new RangeError('Decryption needs exactly one pad bit per ciphertext bit');
  return xorBytes(value, key);
}
