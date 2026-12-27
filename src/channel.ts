import { measurePolarization } from '../engine.mjs';
import type { Rng, PhotonConfig, PhotonEvent, Basis, Bit } from './types';
export interface PreparedPhoton { id: number; bit: Bit; basisIndex: Bit; basis: Basis; angle: number; }
export type ChannelArrival = { detected: false; photon: null } | { detected: true; photon: PreparedPhoton };
export interface PhotonChannel { (photon: PreparedPhoton, loss: number, rng: Rng): ChannelArrival; }
export interface BobObservation { idealOutcome: number | null; outcome: number | null; noiseApplied: boolean; }
/** Ideal preparation is separate from propagation and Bob's readout. */
export function preparePhoton(config: PhotonConfig): PreparedPhoton {
  const readBit = (value: number, name: string): Bit => {
    if (value !== 0 && value !== 1) throw new RangeError(name + ' must be 0 or 1');
    return value === 0 ? 0 : 1;
  };
  const bit = readBit(config.aliceBit, 'aliceBit');
  const basisIndex = readBit(config.aliceBasis, 'aliceBasis');
  if (!Number.isInteger(config.id ?? 0) || (config.id ?? 0) < 0) throw new RangeError('id must be a nonnegative integer');
  return { id: config.id ?? 0, bit, basisIndex, basis: basisIndex === 0 ? 'Z' : 'X', angle: basisIndex * 45 + bit * 90 };
}
function checkedRandom(rng: Rng): number {
  const value = rng();
  if (!Number.isFinite(value) || value < 0 || value >= 1) throw new RangeError('RNG must return a number in [0,1)');
  return value;
}
function checkProbability(value: number, name: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError(name + ' must be between 0 and 1');
  return value;
}
// [extension] channel
/** Ordinary transmission and independent loss only. */
export const transmitPhoton: PhotonChannel = (photon, loss, rng) => {
  checkProbability(loss, 'loss');
  if (checkedRandom(rng) < loss) return { detected: false, photon: null };
  return { detected: true, photon: { ...photon } };
};
/** The channel never applies the separate Bob-side classical readout flip. */
export function measureAtBob(arrival: ChannelArrival, bobBasis: number, noise: number, rng: Rng): BobObservation {
  if (bobBasis !== 0 && bobBasis !== 1) throw new RangeError('bobBasis must be 0 or 1');
  checkProbability(noise, 'noise');
  if (!arrival.detected) return { idealOutcome: null, outcome: null, noiseApplied: false };
  const idealOutcome = measurePolarization(arrival.photon.angle, bobBasis * 45, rng);
  const noiseApplied = checkedRandom(rng) < noise;
  return { idealOutcome, outcome: idealOutcome ^ Number(noiseApplied), noiseApplied };
}
/** Compatible with the original event record; all private fields are instructor data. */
export function measurePhoton(config: PhotonConfig, rng: Rng, channel: PhotonChannel = transmitPhoton): PhotonEvent {
  const prepared = preparePhoton(config);
  const noise = checkProbability(config.noise ?? 0, 'noise');
  if (config.bobBasis !== 0 && config.bobBasis !== 1) throw new RangeError('bobBasis must be 0 or 1');
  const arrival = channel(prepared, config.loss ?? 0, rng);
  const observed = measureAtBob(arrival, config.bobBasis, noise, rng);
  const matched = prepared.basisIndex === config.bobBasis;
  // Conditional measurement probabilities belong to the state that actually
  // reaches Bob, not necessarily Alice's original state after interception.
  // For a lost event they remain a hypothetical Alice-state measurement note.
  const measuredP0 = arrival.detected ? Math.cos((arrival.photon.angle-config.bobBasis*45)*Math.PI/180)**2 : matched ? 1-prepared.bit : 0.5;
  const p0 = measuredP0 < 1e-15 ? 0 : measuredP0 > 1-1e-15 ? 1 : measuredP0;
  const observedP0 = p0 * (1 - noise) + (1 - p0) * noise;
  const role = !arrival.detected ? 'lost' : matched ? 'key' : 'discard';
  return {
    id: prepared.id, aliceBit: prepared.bit, aliceAngle: prepared.angle, aliceBasis: prepared.basis,
    aliceBasisIndex: prepared.basisIndex, bobBasis: config.bobBasis === 0 ? 'Z' : 'X',
    bobBasisIndex: config.bobBasis, bobAngle: config.bobBasis * 45,
    bobBit: observed.outcome, bobOutcome: observed.outcome, idealOutcome: observed.idealOutcome,
    detected: arrival.detected, matched, role, testKind: null, keep: role === 'key',
    noiseApplied: observed.noiseApplied, discardReason: matched ? null : 'incompatible-bases',
    probabilities: { outcome0: p0, outcome1: 1 - p0 },
    observedProbabilities: { outcome0: observedP0, outcome1: 1 - observedP0 },
  };
}
