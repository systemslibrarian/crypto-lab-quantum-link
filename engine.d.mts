import type { Rng, PhotonConfig, PhotonEvent, Interval, OtpState, OtpDelivery } from './src/types';
export function seededRng(seed?: number): Rng;
export function measurePolarization(stateAngle: number, measurementAngle: number, rng: Rng): number;
export function measurePhoton(config: PhotonConfig, rng: Rng): PhotonEvent;
export function wilsonInterval(errors: number, total: number): Interval;
export function toeplitz(input: Iterable<number>, outputLength: number, seedInput: Iterable<number>): number[];
export function createOtpState(keyBits: Iterable<number>): OtpState;
export function encryptOtp(state: OtpState, plainBytes: Iterable<number>): OtpDelivery;
export function decryptOtp(cipherBytes: Iterable<number>, keyBitsUsed: Iterable<number>): Uint8Array;
