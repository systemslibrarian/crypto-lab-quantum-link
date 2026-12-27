import { measurePolarization } from '../../engine.mjs';
import {
  createBudgetedGame,
  readBytes,
  type KitJudgement,
  type StudentGame,
  type WireValue,
} from 'crypto-lab-hidden-bit/experiments';
import type { Bit, Rng } from '../types';

export const CHALLENGE_PHOTONS = 1000;
export const CHALLENGE_WIN_CORRECT = 800;
export const CHALLENGE_MEASUREMENT_LIMIT = CHALLENGE_PHOTONS;
export const CHALLENGE_RESEND_LIMIT = CHALLENGE_PHOTONS;
export const CHALLENGE_RESULT_ENCODING =
  `return exactly ${CHALLENGE_PHOTONS} bytes, one binary guess for each photon in order`;

export interface ChallengeInstance {
  readonly aliceBits: readonly Bit[];
  readonly aliceAngles: readonly number[];
  readonly bobAngles: readonly number[];
}

export interface ChallengeObservation {
  readonly eveResult: Bit;
  readonly bobBit: Bit;
}

export interface RecoveryEvaluation {
  readonly inAlphabet: boolean;
  readonly complete: boolean;
  readonly correct: number;
  readonly causedQber: number | null;
  readonly won: boolean;
}

let randomPool = new Uint32Array(0);
let randomOffset = 0;
function webRng(): number {
  if (randomOffset >= randomPool.length) {
    randomPool = crypto.getRandomValues(new Uint32Array(1024));
    randomOffset = 0;
  }
  return randomPool[randomOffset++]! / 0x1_0000_0000;
}
function randomUnit(rng: Rng): number {
  const value = rng();
  if (!Number.isFinite(value) || value < 0 || value >= 1) throw new RangeError('RNG must return a number in [0,1)');
  return value;
}

/** Fresh BB84 states conditioned on matching Alice/Bob bases. Bases stay private. */
export function buildChallengeInstance(rng: Rng = webRng): ChallengeInstance {
  const aliceBits: Bit[] = [], aliceAngles: number[] = [], bobAngles: number[] = [];
  for (let index = 0; index < CHALLENGE_PHOTONS; index++) {
    const bit = (randomUnit(rng) < 0.5 ? 0 : 1) as Bit;
    const basis = (randomUnit(rng) < 0.5 ? 0 : 1) as Bit;
    aliceBits.push(bit);
    aliceAngles.push(basis * 45 + bit * 90);
    bobAngles.push(basis * 45);
  }
  return { aliceBits, aliceAngles, bobAngles };
}

function readAngles(argument: unknown, method: string): number[] {
  if (!Array.isArray(argument) || argument.length < 1 || argument.length > CHALLENGE_PHOTONS) {
    throw new TypeError(`Call oracle.${method}(angles) with a nonempty list of at most ${CHALLENGE_PHOTONS} finite angles in degrees.`);
  }
  for (const angle of argument) {
    if (typeof angle !== 'number' || !Number.isFinite(angle)) {
      throw new TypeError(`Call oracle.${method}(angles) with finite angles in degrees.`);
    }
  }
  return argument;
}

export function evaluateRecovery(
  answer: readonly number[],
  instance: ChallengeInstance,
  observations: readonly ChallengeObservation[],
): RecoveryEvaluation {
  const inAlphabet = answer.length === CHALLENGE_PHOTONS
    && answer.every(guess => guess === 0 || guess === 1);
  const complete = observations.length === CHALLENGE_PHOTONS;
  const correct = answer.reduce((total, guess, index) =>
    total + Number(index < instance.aliceBits.length && guess === instance.aliceBits[index]), 0);
  const errors = observations.reduce((total, observation, index) =>
    total + Number(observation.bobBit !== instance.aliceBits[index]), 0);
  const causedQber = observations.length ? errors / observations.length : null;
  // Only correct recovery decides the win. Caused QBER is reported separately.
  const won = inAlphabet && complete && correct >= CHALLENGE_WIN_CORRECT;
  return { inAlphabet, complete, correct, causedQber, won };
}

export function explainRecovery(result: RecoveryEvaluation): string {
  if (!result.inAlphabet) {
    return `Return exactly ${CHALLENGE_PHOTONS} binary guesses; every byte must be 0 or 1.`;
  }
  if (!result.complete) {
    return `Measure and resend every photon: exactly ${CHALLENGE_PHOTONS} measurement/resend pairs are required before recovery can win.`;
  }
  const qber = `${(100 * result.causedQber!).toFixed(2)}%`;
  return `${result.correct}/${CHALLENGE_PHOTONS} guesses were correct; the win threshold is ${CHALLENGE_WIN_CORRECT}. `
    + `Your resends caused ${qber} QBER. That disturbance is reported separately and does not decide the win.`;
}

/** Fixture entry point used by independent tests; production uses buildChallengeInstance. */
export function createEveRecoveryChallengeFromInstance(
  instance: ChallengeInstance,
  rng: Rng,
): StudentGame<number[]> {
  for (const [name, values] of Object.entries(instance)) {
    if (values.length !== CHALLENGE_PHOTONS) throw new RangeError(`${name} must contain ${CHALLENGE_PHOTONS} values`);
  }
  let index = 0;
  let pendingEveResults: Bit[] = [];
  let expecting: 'measure' | 'resend' = 'measure';
  const observations: ChallengeObservation[] = [];
  return createBudgetedGame<number[]>({
    budget: CHALLENGE_MEASUREMENT_LIMIT,
    publicLimit: CHALLENGE_RESEND_LIMIT,
    methods: {
      measure: {
        counted: true,
        cost: argument => Array.isArray(argument) ? argument.length : 1,
        run(argument: unknown): WireValue {
          if (expecting !== 'measure') throw new Error('Resend the current photon batch before measuring more.');
          const angles = readAngles(argument, 'measure');
          if (index + angles.length > CHALLENGE_PHOTONS) throw new Error('All photons have already been measured.');
          pendingEveResults = angles.map(angle =>
            measurePolarization(instance.aliceAngles[index++], angle, rng) as Bit);
          expecting = 'resend';
          return pendingEveResults;
        },
      },
      resend: {
        counted: false,
        run(argument: unknown): WireValue {
          if (expecting !== 'resend' || pendingEveResults.length === 0) {
            throw new Error('Measure a photon batch before choosing its resend angles.');
          }
          const angles = readAngles(argument, 'resend');
          if (angles.length !== pendingEveResults.length) {
            throw new Error('Resend exactly one angle for every result in the current measurement batch.');
          }
          const start = index - angles.length;
          angles.forEach((angle, offset) => {
            const bobBit = measurePolarization(angle, instance.bobAngles[start + offset], rng) as Bit;
            observations.push({ eveResult: pendingEveResults[offset]!, bobBit });
          });
          pendingEveResults = [];
          expecting = 'measure';
          return null;
        },
      },
    },
    parseResult(raw: unknown): number[] {
      return Array.from(readBytes(raw, 'recover(oracle) result', { exact: CHALLENGE_PHOTONS }));
    },
    judge(answer): KitJudgement {
      const result = evaluateRecovery(answer, instance, observations);
      return {
        won: result.won,
        title: result.won ? 'Enough bits recovered' : 'Recovery threshold not met',
        detail: explainRecovery(result),
        record: {
          correct_guesses: result.correct,
          total_photons: CHALLENGE_PHOTONS,
          resends_completed: observations.length,
          guesses_in_alphabet: result.inAlphabet,
          all_photons_completed: result.complete,
          caused_qber: result.causedQber,
          win_threshold: CHALLENGE_WIN_CORRECT,
          qber_decides_win: false,
        },
      };
    },
  });
}

export function createEveRecoveryChallenge(rng: Rng = webRng): StudentGame<number[]> {
  return createEveRecoveryChallengeFromInstance(buildChallengeInstance(rng), rng);
}
