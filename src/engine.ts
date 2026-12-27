/**
 * Finite-block BB84 teaching model.
 * Theorem: Tomamichel et al., Nature Communications 3, 634 (2012), Eq.(2),
 * Table I and Supplementary Note 1. https://doi.org/10.1038/ncomms1631
 * Basis names are relabeled: Z supplies key bits, X supplies tests.
 * This seeded classical model supplies no real secrecy or physical validation.
 */
import { seededRng, measurePolarization, wilsonInterval, createOtpState, encryptOtp, decryptOtp } from '../engine.mjs';
import { measurePhoton, transmitPhoton } from './channel';
import type { PhotonChannel } from './channel';
import type { Rng, PhotonEvent, FiniteConfig, FinitePlan, BudgetInput, FiniteBudget, FiniteRun,
  ParityTrace, CascadePass, CascadeOptions, FiniteReconciliation, FiniteExtraction, Projection, Recommendation } from './types';
export { seededRng, measurePolarization, measurePhoton, wilsonInterval, createOtpState, encryptOtp, decryptOtp };
export * from './types';
const MAX_SIGNALS = 100000;
const MAX_PLANNED_TARGET = 25000;
const TRACE_LIMIT = 400;
function checkedInteger(value: number, name: string, max = MAX_SIGNALS): number {
  if (!Number.isInteger(value) || value < 0 || value > max) throw new RangeError(name + ' is out of range');
  return value;
}
function checkedProbability(value: number, name: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError(name + ' must be between 0 and 1');
  return value;
}
function checkedEpsilon(value: number, name: string): number {
  if (!Number.isFinite(value) || value <= 0 || value >= 1) throw new RangeError(name + ' must be strictly between 0 and 1');
  return value;
}
function randomUnit(rng: Rng): number {
  const x = rng();
  if (!Number.isFinite(x) || x < 0 || x >= 1) throw new RangeError('RNG must return a number in [0,1)');
  return x;
}
function nextBit(rng: Rng): number { return randomUnit(rng) < 0.5 ? 0 : 1; }
function randomBits(length: number, rng: Rng): number[] { return Array.from({length}, () => nextBit(rng)); }
function shuffled(values: number[], rng: Rng): number[] {
  const result = values.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(randomUnit(rng) * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function checkedBits(input: Iterable<number>): number[] {
  const values = Array.from(input);
  if (values.length > 200000 || values.some(value => value !== 0 && value !== 1)) throw new RangeError('Expected at most 200000 binary values');
  return values;
}
function equalBits(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}
function observedBit(event: PhotonEvent): number {
  if (event.bobBit === null) throw new Error('A lost photon has no observed bit');
  return event.bobBit;
}
export function binaryEntropy(p: number): number {
  checkedProbability(p, 'entropy argument');
  return p === 0 || p === 1 ? 0 : -p * Math.log2(p) - (1-p) * Math.log2(1-p);
}
/** Supplementary Note 1, footnote 1: the theorem uses h(x)=1 above one half. */
export function phaseEntropy(p: number): number {
  if (!Number.isFinite(p) || p < 0) throw new RangeError('phase error must be finite and nonnegative');
  return p >= 0.5 ? 1 : binaryEntropy(p);
}
/** Quotas, tolerance and disclosure cap are fixed BEFORE any measurements. */
export function makePlan(config: FiniteConfig = {}): FinitePlan {
  const signalCap = checkedInteger(config.pulses ?? 100000, 'signal cap');
  if (signalCap < 1) throw new RangeError('signal cap must be positive');
  const keyTarget = checkedInteger(config.n ?? 900, 'key target n');
  const testTarget = checkedInteger(config.k ?? 900, 'test target k');
  if (keyTarget < 1 || testTarget < 1) throw new RangeError('Choose positive key and test targets before running');
  const loss = checkedProbability(config.loss ?? 0.1, 'loss');
  const noise = checkedProbability(config.noise ?? 0.01, 'noise');
  const qTol = checkedProbability(config.qTol ?? 0.02, 'tolerance');
  const epsSec = checkedEpsilon(config.epsSec ?? 1e-6, 'epsSec');
  const epsCor = checkedEpsilon(config.epsCor ?? 1e-6, 'epsCor');
  // Table I, with basis names relabeled: optimize nominal acquisition for the
  // learner's FIXED quotas. The browser signal cap never determines n or k.
  const basisProbability = 1 / (1 + Math.sqrt(testTarget/keyTarget));
  // Fixed maximum PARITY payload. The additional 16 bits are reconciliation
  // allowance, not a security margin or confirmation-tag cost. Successful
  // transcripts are padded to this cap; an overrun aborts before another pair.
  const leakCap = Math.min(keyTarget, Math.ceil(2 * keyTarget * binaryEntropy(qTol) + 16));
  return Object.freeze({ signalCap, loss, noise, qTol, epsSec, epsCor, keyTarget, testTarget,
    keyBasis:'Z', testBasis:'X', basisProbability, leakCap,
    confirmationBits:Math.ceil(-Math.log2(epsCor)) });
}
/**
 * Eq.(2), with q=1. Qtol is the committed tolerance, never replaced by the
 * observed sample fraction. The combined logarithmic term ALREADY covers
 * confirmation, so the tag length must not also be subtracted.
 */
export function finiteKeyBudget(input: BudgetInput): FiniteBudget {
  const n = checkedInteger(input.n, 'n'), k = checkedInteger(input.k, 'k');
  const qTol = checkedProbability(input.qTol, 'tolerance');
  const leakBits = checkedInteger(input.leakBits, 'disclosure cap', Number.MAX_SAFE_INTEGER);
  const epsSec = checkedEpsilon(input.epsSec ?? 1e-6, 'epsSec');
  const epsCor = checkedEpsilon(input.epsCor ?? 1e-6, 'epsCor');
  if (input.observedQber !== undefined && input.observedQber !== null) checkedProbability(input.observedQber, 'observed QBER');
  const securityCost = 1 - 2 * Math.log2(epsSec) - Math.log2(epsCor);
  const agreementTagBits = Math.ceil(-Math.log2(epsCor));
  if (!n || !k || input.targetReached === false || input.observedQber === null) {
    return { n,k,qTol,leakBits,epsSec,epsCor,mu:null,phaseError:null,entropyCost:n,
      securityCost,rawLength:null,outputLength:0,agreementTagBits,status:'insufficient-statistics' };
  }
  const mu = Math.sqrt(((n+k)/(n*k)) * ((k+1)/k) * Math.log(4/epsSec));
  const phaseError = qTol + mu;
  const entropyCost = n * phaseEntropy(phaseError);
  const rawLength = n - entropyCost - leakBits - securityCost;
  const passed = input.observedQber === undefined || input.observedQber <= qTol;
  const outputLength = passed ? Math.max(0, Math.floor(rawLength)) : 0;
  return { n,k,qTol,leakBits,epsSec,epsCor,mu,phaseError,entropyCost,securityCost,rawLength,
    outputLength,agreementTagBits,status:!passed ? 'excessive-errors' : outputLength ? 'positive-budget' : 'budget-empty' };
}
/** Acquire until the two fixed quotas are reached, with an explicit signal cap. */
export function simulateFinite(config: FiniteConfig = {}, rng: Rng, channel: PhotonChannel = transmitPhoton): FiniteRun {
  const plan = makePlan(config);
  const events: PhotonEvent[] = [], zPositions: number[] = [], xPositions: number[] = [];
  for (let id = 0; id < plan.signalCap; id++) {
    if (plan.keyTarget > 0 && zPositions.length >= plan.keyTarget && xPositions.length >= plan.testTarget) break;
    const event = measurePhoton({id, aliceBit:nextBit(rng), aliceBasis:randomUnit(rng) < plan.basisProbability ? 0 : 1,
      bobBasis:randomUnit(rng) < plan.basisProbability ? 0 : 1,
      loss:plan.loss, noise:plan.noise}, rng, channel);
    events.push(event);
    if (event.detected && event.matched) (event.aliceBasis === 'Z' ? zPositions : xPositions).push(id);
  }
  const quotasReached = plan.keyTarget > 0 && zPositions.length >= plan.keyTarget && xPositions.length >= plan.testTarget;
  const remainingIndices = shuffled(zPositions, rng).slice(0, plan.keyTarget).sort((a,b) => a-b);
  const remainingSet = new Set(remainingIndices);
  const surplusPositions = zPositions.filter(id => !remainingSet.has(id));
  for (const id of surplusPositions) { events[id].keep = false; events[id].role = 'discard'; events[id].discardReason = 'surplus'; }
  let sampleErrors = 0;
  for (const id of xPositions) {
    const event = events[id]; event.keep = false; event.role = 'test'; event.testKind = 'complementary-basis';
    sampleErrors += Number(event.aliceBit !== observedBit(event));
  }
  const alice = remainingIndices.map(id => events[id].aliceBit);
  const bob = remainingIndices.map(id => observedBit(events[id]));
  const qber = xPositions.length ? sampleErrors/xPositions.length : null;
  const status = !quotasReached || qber === null ? 'insufficient-statistics' : qber > plan.qTol ? 'excessive-errors' : 'passed';
  const detectedEvents = events.filter(event => event.detected);
  const siftedPositions = [...zPositions,...xPositions].sort((a,b) => a-b);
  const budget = finiteKeyBudget({n:plan.keyTarget,k:plan.testTarget,qTol:plan.qTol,leakBits:plan.leakCap,
    epsSec:plan.epsSec,epsCor:plan.epsCor,observedQber:qber,targetReached:quotasReached});
  return { protocol:'bb84',events,alice,bob,sampledIndices:xPositions,remainingIndices,sampleErrors,qber,
    interval:wilsonInterval(sampleErrors,xPositions.length),chsh:null,plan,status,quotasReached,budget,
    publicTranscript:{protocol:'bb84',detectedPositions:detectedEvents.map(event => event.id),
      bases:detectedEvents.map(event => ({id:event.id,aliceBasis:event.aliceBasis,bobBasis:event.bobBasis})),
      siftedPositions,sample:xPositions.map(id => ({id,aliceBit:events[id].aliceBit,bobBit:events[id].bobBit})),
      keyPositions:remainingIndices.slice(),surplusPositions,keyBasis:'Z',testBasis:'X'},
    counts:{pulses:events.length,signalCap:plan.signalCap,detected:detectedEvents.length,
      lost:events.length-detectedEvents.length,sifted:siftedPositions.length,sampled:xPositions.length,
      tested:xPositions.length,chshTests:0,remaining:alice.length,
      discarded:events.filter(event => event.role === 'discard').length,surplus:surplusPositions.length} };
}
class DisclosureLimit extends Error {}
/**
 * Cascade with q-based blocks and bounded trace storage; every parity is counted.
 * Initial ceil(0.73/Q), doubling and four passes: Martinez-Mateo et al.,
 * arXiv:1407.3257, Section 3.1. The model conservatively charges BOTH parties'
 * announced parities, including redundant queries. This wire-bit count is not
 * an estimate that every announced bit adds one independent bit of knowledge.
 */
export function adaptiveCascade(aliceInput: Iterable<number>, bobInput: Iterable<number>,
  options: CascadeOptions = {}, rng: Rng): FiniteReconciliation {
  const alice = checkedBits(aliceInput), correctedBob = checkedBits(bobInput);
  if (alice.length !== correctedBob.length) throw new RangeError('Bit strings must have equal lengths');
  const n = alice.length, qber = checkedProbability(options.qber ?? 0, 'reconciliation QBER');
  const passCount = checkedInteger(options.passes ?? 4, 'passes',12);
  if (passCount < 1) throw new RangeError('passes must be positive');
  const selectedSize = options.blockSize ?? (qber ? Math.ceil(0.73/qber) : Math.max(1,n));
  const firstBlockSize = Math.min(Math.max(1,n), Math.max(1, checkedInteger(selectedSize,'block size',200000)));
  const leakCap = checkedInteger(options.leakCap ?? Number.MAX_SAFE_INTEGER, 'disclosure cap',Number.MAX_SAFE_INTEGER);
  const traceLimit = checkedInteger(options.traceLimit ?? TRACE_LIMIT, 'trace limit',10000);
  const trace: ParityTrace[] = [], passes: CascadePass[] = [];
  const membership: {id:number;pass:number;indices:number[]}[][] = Array.from({length:n}, () => []);
  const pending: {id:number;pass:number;indices:number[]}[] = [], queued = new Set();
  const publicParityPayload: number[] = [];
  let correctionCount = 0, leakBits = 0, nextBlock = 0, traceRows = 0, exceeded = false;
  const record = (row: ParityTrace) => { traceRows++; if (trace.length < traceLimit) trace.push(row); };
  const parity = (values: number[], indices: number[]) => indices.reduce((p,i) => p ^ values[i],0);
  const compare = (indices: number[], block: {id:number;pass:number;indices:number[]}, kind: 'block-parity'|'search-parity') => {
    if (leakBits + 2 > leakCap) throw new DisclosureLimit();
    const aliceParity = parity(alice,indices), bobParity = parity(correctedBob,indices);
    leakBits += 2;
    publicParityPayload.push(aliceParity,bobParity);
    record({kind,pass:block.pass,block:block.id,indices:indices.slice(0,128),indicesCount:indices.length,
      indicesTruncated:indices.length > 128,aliceParity,bobParity,disclosedBits:2});
    return aliceParity ^ bobParity;
  };
  const enqueue = (block: {id:number;pass:number;indices:number[]}) => {
    if (!queued.has(block.id)) { queued.add(block.id); pending.push(block); }
  };
  const drain = () => {
    while (pending.length) {
      const block = pending.pop();
      if (!block) break;
      queued.delete(block.id);
      if (!compare(block.indices,block,'block-parity')) continue;
      let search = block.indices.slice();
      while (search.length > 1) {
        const middle = Math.ceil(search.length/2), left = search.slice(0,middle);
        search = compare(left,block,'search-parity') ? left : search.slice(middle);
      }
      const index = search[0];
      correctedBob[index] ^= 1; correctionCount++;
      record({kind:'correction',pass:block.pass,block:block.id,index});
      for (const affected of membership[index]) if (affected.id !== block.id) enqueue(affected);
    }
  };
  try {
    for (let p = 0; p < passCount; p++) {
      const size = Math.min(Math.max(1,n), firstBlockSize * 2 ** p);
      const permutation = shuffled(Array.from({length:n},(_,i) => i),rng);
      const beforeCorrections = correctionCount, beforeLeak = leakBits;
      let blockCount = 0;
      for (let start = 0; start < n; start += size) {
        const block = {id:nextBlock++,pass:p+1,indices:permutation.slice(start,start+size)};
        blockCount++;
        for (const index of block.indices) membership[index].push(block);
        enqueue(block); drain();
      }
      passes.push({pass:p+1,blockSize:size,blocks:blockCount,corrections:correctionCount-beforeCorrections,leakBits:leakBits-beforeLeak});
    }
  } catch (error) { if (error instanceof DisclosureLimit) exceeded = true; else throw error; }
  const residualErrors = alice.reduce((sum,value,i) => sum + Number(value !== correctedBob[i]),0);
  const shannonLimit = n * binaryEntropy(qber);
  const bounded = leakCap !== Number.MAX_SAFE_INTEGER;
  if (bounded && !exceeded) while (publicParityPayload.length < leakCap) publicParityPayload.push(0);
  return {correctedBob,correctionCount,residualErrors,leakBits,disclosureBits:leakBits,
    aliceParityBits:leakBits/2,bobParityBits:leakBits/2,publicParityPayload,trace,traceRows,traceTruncated:traceRows > trace.length,
    passes,firstBlockSize,leakCap,paddingBits:bounded && !exceeded ? leakCap-leakBits : 0,
    chargedLeakBits:bounded ? leakCap : leakBits,shannonLimit,efficiency:shannonLimit ? leakBits/shannonLimit : null,
    status:exceeded ? 'leakage-cap-exceeded' : 'ready'};
}
export function reconcileFinite(run: FiniteRun, rng: Rng): FiniteReconciliation {
  if (run.status !== 'passed') return {correctedBob:run.bob.slice(),correctionCount:0,
    residualErrors:run.alice.reduce((sum,value,i) => sum + Number(value !== run.bob[i]),0),
    leakBits:0,disclosureBits:0,aliceParityBits:0,bobParityBits:0,publicParityPayload:[],trace:[],traceRows:0,traceTruncated:false,
    passes:[],firstBlockSize:0,leakCap:run.plan.leakCap,paddingBits:0,chargedLeakBits:run.plan.leakCap,
    shannonLimit:0,efficiency:null,status:run.status};
  return adaptiveCascade(run.alice,run.bob,{passes:4,qber:run.qber ?? 0,leakCap:run.plan.leakCap},rng);
}
/**
 * Exact GF(2) Toeplitz multiply, packed into 32-bit words.
 * Same convention as the scalar reference: T[r,c]=seed[n-1-c+r].
 */
export function toeplitzPacked(input: Iterable<number>, outputLength: number, seedInput: Iterable<number>): number[] {
  const value = checkedBits(input), seed = checkedBits(seedInput);
  const m = checkedInteger(outputLength,'output length',200000), n = value.length;
  const needed = n && m ? n+m-1 : 0;
  if (seed.length !== needed) throw new RangeError('Toeplitz seed length must be ' + needed);
  if (!n || !m) return Array(m).fill(0);
  const words = Math.ceil(n/32), packedInput = new Uint32Array(words);
  const packedSeed = new Uint32Array(Math.ceil(seed.length/32)+1);
  for (let j = 0; j < n; j++) packedInput[j>>>5] |= value[n-1-j] << (j & 31);
  for (let j = 0; j < seed.length; j++) packedSeed[j>>>5] |= seed[j] << (j & 31);
  const out = Array(m).fill(0);
  for (let r = 0; r < m; r++) {
    const offset = r>>>5, shift = r&31;
    let wordParity = 0;
    for (let j = 0; j < words; j++) {
      const window = shift ? (packedSeed[offset+j]>>>shift) | (packedSeed[offset+j+1]<<(32-shift)) : packedSeed[offset+j];
      wordParity ^= packedInput[j] & window;
    }
    wordParity ^= wordParity>>>16; wordParity ^= wordParity>>>8; wordParity ^= wordParity>>>4;
    out[r] = (0x6996 >>> (wordParity & 15)) & 1;
  }
  return out;
}
export function extractFiniteKey(run: FiniteRun, reconciliation: FiniteReconciliation, rng: Rng): FiniteExtraction {
  const budget = finiteKeyBudget({n:run.plan.keyTarget,k:run.plan.testTarget,qTol:run.plan.qTol,
    leakBits:run.plan.leakCap,epsSec:run.plan.epsSec,epsCor:run.plan.epsCor,
    observedQber:run.qber,targetReached:run.quotasReached});
  const empty: FiniteExtraction = {keyBits:[],bobKeyBits:[],outputLength:0,agreement:null,
    agreementLeak:budget.agreementTagBits,leakBits:run.plan.leakCap,actualParityBits:reconciliation.leakBits,
    paddingBits:reconciliation.paddingBits,totalLeakBits:run.plan.leakCap+budget.agreementTagBits,
    budget,seedBits:[],agreementSeedBits:[],agreementTag:[],bobAgreementTag:[],
    tagCollisionProbability:2**(-budget.agreementTagBits),status:'budget-empty',message:'No key fits the finite-block bound.',
    entropyIsAssumed:false};
  if (run.status !== 'passed') return {...empty,status:run.status,message:run.status === 'excessive-errors'
    ? 'Observed X-basis error exceeds the committed tolerance; no key released.'
    : 'Both precommitted basis quotas must be reached; no key released.'};
  if (reconciliation.status !== 'ready') return {...empty,status:reconciliation.status,
    message:'Reconciliation did not finish within its committed public-disclosure cap; no key released.'};
  if (reconciliation.leakCap !== run.plan.leakCap || reconciliation.chargedLeakBits !== run.plan.leakCap || reconciliation.leakBits > run.plan.leakCap)
    throw new RangeError('Reconciliation must use the precommitted disclosure cap');
  if (run.alice.length !== run.plan.keyTarget || reconciliation.correctedBob.length !== run.plan.keyTarget)
    throw new RangeError('Reconciled strings must match the committed key target');
  const agreementSeedBits = randomBits(run.alice.length + budget.agreementTagBits - 1,rng);
  const agreementTag = toeplitzPacked(run.alice,budget.agreementTagBits,agreementSeedBits);
  const bobAgreementTag = toeplitzPacked(reconciliation.correctedBob,budget.agreementTagBits,agreementSeedBits);
  const agreement = equalBits(agreementTag,bobAgreementTag);
  if (!agreement) return {...empty,agreement,agreementSeedBits,agreementTag,bobAgreementTag,status:'agreement-failed',
    message:'Independent confirmation tags disagree; no key released.'};
  if (!budget.outputLength) return {...empty,agreement,agreementSeedBits,agreementTag,bobAgreementTag};
  const seedBits = randomBits(run.alice.length + budget.outputLength - 1,rng);
  const keyBits = toeplitzPacked(run.alice,budget.outputLength,seedBits);
  const bobKeyBits = toeplitzPacked(reconciliation.correctedBob,budget.outputLength,seedBits);
  return {...empty,agreement,agreementSeedBits,agreementTag,bobAgreementTag,seedBits,keyBits,bobKeyBits,
    outputLength:budget.outputLength,status:'ready',message:'Simulated key within the stated finite-block model; the public replay seed supplies no real secrecy.'};
}
/**
 * Mean-count planning only. The nominal number of transmissions is
 * (sqrt(n)+sqrt(k))^2/(1-loss); this is not the expected random stopping time
 * and does not guarantee reaching both quotas before the separate signal cap.
 */
export function projectKey(config: FiniteConfig = {}, optionalN?: number, optionalK?: number): Projection {
  const plan = makePlan({...config,n:optionalN ?? config.n,k:optionalK ?? config.k});
  const budget = finiteKeyBudget({n:plan.keyTarget,k:plan.testTarget,qTol:plan.qTol,leakBits:plan.leakCap,
    epsSec:plan.epsSec,epsCor:plan.epsCor});
  const nominalDetectedSignals = (Math.sqrt(plan.keyTarget)+Math.sqrt(plan.testTarget)) ** 2;
  return {n:plan.keyTarget,k:plan.testTarget,signalCap:plan.signalCap,plan,budget,
    expectedDetected:nominalDetectedSignals,nominalDetectedSignals,
    approximateSignalsForQuotas:plan.loss < 1 ? nominalDetectedSignals/(1-plan.loss) : null,kind:'forecast'};
}
/** Recommend new precommitted quotas, preserving the selected k/n ratio. */
export function recommendBlock(config: FiniteConfig, messageBits: number): Recommendation {
  checkedInteger(messageBits,'message bits',Number.MAX_SAFE_INTEGER);
  const currentN = config.n ?? 900, currentK = config.k ?? 900;
  const empty = {n:null,k:null,signalCap:null,messageBits,outputLength:0,forecast:null};
  if (!Number.isInteger(currentN) || !Number.isInteger(currentK) || currentN <= 0 || currentK <= 0)
    return {...empty,reason:'Choose positive integer key and test targets before planning a larger block.'};
  if ((config.noise ?? .01) > (config.qTol ?? .02)) return {...empty,
    reason:'The configured mean noise exceeds the committed tolerance. Review the channel settings; a larger block does not fix that mismatch.'};
  for (const n of [900,1500,3000,4500,9000,15000,22500]) {
    if (n <= currentN) continue;
    const k = Math.max(1,Math.round(n*currentK/currentN));
    if (n > MAX_PLANNED_TARGET || k > MAX_PLANNED_TARGET) continue;
    const forecast = projectKey(config,n,k);
    const nominal = forecast.approximateSignalsForQuotas;
    if (nominal === null || nominal*1.2 > MAX_SIGNALS) continue;
    const signalCap = [1024,2048,4096,8192,16384,32768,65536,100000].find(value => value >= Math.ceil(nominal*1.2));
    if (signalCap === undefined) continue;
    if (forecast.budget.outputLength >= messageBits) {
      const chosen = projectKey({...config,pulses:signalCap},n,k);
      return {n,k,signalCap,messageBits,outputLength:chosen.budget.outputLength,forecast:chosen,
        reason:'New targets and a separate acquisition cap, chosen before the next run. This mean-count forecast is not a quota, estimation or reconciliation guarantee.'};
    }
  }
  return {...empty,reason:'No supported larger block forecasts enough bits within the 25000-bit target and 100000-signal browser limits. Reduce the message or review the model settings.'};
}
