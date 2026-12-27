/** Shared types for the inspectable BB84 teaching engine. */
export type Bit = 0 | 1;
export type Basis = 'Z' | 'X';
export type Rng = () => number;
export interface PhotonConfig { id?: number; aliceBit: number; aliceBasis: number; bobBasis: number; loss?: number; noise?: number; }
export interface PhotonEvent {
  id: number; aliceBit: number; aliceAngle: number; aliceBasis: Basis; bobBasis: Basis;
  aliceBasisIndex: number; bobBasisIndex: number; bobAngle: number; bobBit: number | null;
  bobOutcome: number | null; idealOutcome: number | null; detected: boolean;
  role: 'lost' | 'key' | 'discard' | 'test'; testKind: string | null;
  keep: boolean; matched: boolean; noiseApplied: boolean;
  discardReason?: 'surplus' | 'incompatible-bases' | null;
  probabilities: { outcome0: number; outcome1: number };
  observedProbabilities: { outcome0: number; outcome1: number };
}
export interface Interval { lower: number; upper: number; estimate: number | null; n: number; errors: number; confidence: number; }
export interface FiniteConfig { n?: number; k?: number; pulses?: number; loss?: number; noise?: number; qTol?: number; epsSec?: number; epsCor?: number; }
export interface FinitePlan {
  signalCap: number; loss: number; noise: number; qTol: number; epsSec: number; epsCor: number;
  keyTarget: number; testTarget: number; keyBasis: 'Z'; testBasis: 'X'; basisProbability: number;
  leakCap: number; confirmationBits: number;
}
export type ParameterStatus = 'passed' | 'insufficient-statistics' | 'excessive-errors';
export type BudgetStatus = 'positive-budget' | 'budget-empty' | 'insufficient-statistics' | 'excessive-errors';
export interface BudgetInput { n: number; k: number; qTol: number; leakBits: number; epsSec?: number; epsCor?: number; observedQber?: number | null; targetReached?: boolean; }
export interface FiniteBudget {
  n: number; k: number; qTol: number; leakBits: number; epsSec: number; epsCor: number;
  mu: number | null; phaseError: number | null; entropyCost: number; securityCost: number;
  rawLength: number | null; outputLength: number; agreementTagBits: number; status: BudgetStatus;
}
export interface PublicTranscript {
  protocol: string; detectedPositions: number[];
  bases: { id: number; aliceBasis: Basis; bobBasis: Basis }[];
  siftedPositions: number[]; sample: { id: number; aliceBit: number; bobBit: number | null }[];
  keyPositions: number[]; surplusPositions: number[]; keyBasis: 'Z'; testBasis: 'X';
}
export interface FiniteRun {
  protocol: 'bb84'; events: PhotonEvent[]; alice: number[]; bob: number[];
  sampledIndices: number[]; remainingIndices: number[]; sampleErrors: number; qber: number | null;
  interval: Interval; chsh: null; publicTranscript: PublicTranscript;
  counts: { pulses: number; signalCap: number; detected: number; lost: number; sifted: number; sampled: number; tested: number; chshTests: number; remaining: number; discarded: number; surplus: number; };
  plan: FinitePlan; status: ParameterStatus; quotasReached: boolean; budget: FiniteBudget;
}
export interface ParityTrace {
  kind: 'block-parity' | 'search-parity' | 'correction'; pass: number; block: number;
  indices?: number[]; indicesCount?: number; indicesTruncated?: boolean;
  aliceParity?: number; bobParity?: number; disclosedBits?: number; index?: number;
}
export interface CascadePass { pass: number; blockSize: number; blocks: number; corrections: number; leakBits: number; }
export interface CascadeOptions { passes?: number; blockSize?: number; qber?: number; leakCap?: number; traceLimit?: number; }
export interface FiniteReconciliation {
  correctedBob: number[]; correctionCount: number; residualErrors: number; leakBits: number; disclosureBits: number;
  aliceParityBits: number; bobParityBits: number; publicParityPayload: number[]; trace: ParityTrace[]; traceRows: number; traceTruncated: boolean;
  passes: CascadePass[]; firstBlockSize: number; leakCap: number; paddingBits: number; chargedLeakBits: number;
  shannonLimit: number; efficiency: number | null;
  status: 'ready' | 'leakage-cap-exceeded' | 'insufficient-statistics' | 'excessive-errors';
}
export interface FiniteExtraction {
  keyBits: number[]; bobKeyBits: number[]; outputLength: number; agreement: boolean | null;
  agreementLeak: number; leakBits: number; actualParityBits: number; paddingBits: number;
  totalLeakBits: number; budget: FiniteBudget; seedBits: number[]; agreementSeedBits: number[];
  agreementTag: number[]; bobAgreementTag: number[]; tagCollisionProbability: number;
  status: 'ready' | 'agreement-failed' | 'budget-empty' | 'insufficient-statistics' | 'excessive-errors' | 'leakage-cap-exceeded';
  message: string; entropyIsAssumed: false;
}
export interface OtpState { keyBits: number[]; cursor: number; }
export interface OtpDelivery { cipherBytes: Uint8Array; keyBitsUsed: number[]; startOffset: number; bitLength: number; remainingBits: number; }
export interface Projection { n: number; k: number; signalCap: number; plan: FinitePlan; budget: FiniteBudget; expectedDetected: number; nominalDetectedSignals: number; approximateSignalsForQuotas: number | null; kind: 'forecast'; }
export interface Recommendation { n: number | null; k: number | null; signalCap: number | null; messageBits: number; outputLength: number; forecast: Projection | null; reason: string; }
