import { describe, expect, it, vi } from 'vitest';
import { seededRng } from '../engine';
import type { Bit } from '../types';
import {
  CHALLENGE_MEASUREMENT_LIMIT,
  CHALLENGE_PHOTONS,
  CHALLENGE_RESEND_LIMIT,
  CHALLENGE_RESULT_ENCODING,
  CHALLENGE_WIN_CORRECT,
  buildChallengeInstance,
  createEveRecoveryChallenge,
  createEveRecoveryChallengeFromInstance,
  evaluateRecovery,
  explainRecovery,
  type ChallengeInstance,
  type ChallengeObservation,
} from './eve-recovery';

function allZeroInstance(): ChallengeInstance {
  return {
    aliceBits: Array(CHALLENGE_PHOTONS).fill(0),
    aliceAngles: Array(CHALLENGE_PHOTONS).fill(0),
    bobAngles: Array(CHALLENGE_PHOTONS).fill(0),
  };
}

function undisturbed(instance: ChallengeInstance): ChallengeObservation[] {
  return instance.aliceBits.map(bit => ({ eveResult: bit, bobBit: bit }));
}

async function play(
  instance: ChallengeInstance,
  seed: number,
  strategy: (photon: number, measure: (angles: number[]) => Promise<Bit[]>, resend: (angles: number[]) => Promise<null>) => Promise<Bit[]>,
) {
  const game = createEveRecoveryChallengeFromInstance(instance, seededRng(seed));
  const measure = async (angles: number[]) => await game.oracles.measure!(angles) as Bit[];
  const resend = async (angles: number[]) => await game.oracles.resend!(angles) as null;
  const answer = await strategy(CHALLENGE_PHOTONS, measure, resend);
  const outcome = await game.finish(game.parseResult(answer));
  return { game, outcome };
}

async function matchingOutcome(instance: ChallengeInstance, seed: number, angle: number) {
  return play(instance, seed, async (count, measure, resend) => {
    const guesses = await measure(Array(count).fill(angle));
    await resend(guesses.map(result => angle + 90 * result));
    return guesses;
  });
}

describe('Eve Python recovery Challenge', () => {
  it('pins the 1,000-photon contract and independent call budgets', () => {
    expect(CHALLENGE_PHOTONS).toBe(1000);
    expect(CHALLENGE_WIN_CORRECT).toBe(800);
    expect(CHALLENGE_MEASUREMENT_LIMIT).toBe(1000);
    expect(CHALLENGE_RESEND_LIMIT).toBe(1000);
    expect(CHALLENGE_RESULT_ENCODING)
      .toBe('return exactly 1000 bytes, one binary guess for each photon in order');
    const game = createEveRecoveryChallenge(seededRng(1));
    expect(Object.keys(game.oracles).sort()).toEqual(['measure', 'resend']);
  });

  it('right basis gives Alice’s bit and an undisturbed resend; wrong basis gives both Bob outcomes', async () => {
    const instance = allZeroInstance();
    const right = await play(instance, 1, async (count, measure, resend) => {
      expect(await measure(Array(count).fill(0))).toEqual(Array(count).fill(0));
      await resend(Array(count).fill(0));
      return Array(CHALLENGE_PHOTONS).fill(0);
    });
    expect(right.outcome).toMatchObject({
      won: true,
      record: { correct_guesses: 1000, resends_completed: 1000, caused_qber: 0 },
    });

    for (const bobRandom of [0, 0.999999]) {
      let calls = 0;
      const rng = () => calls++ === 0 ? 0 : bobRandom;
      const game = createEveRecoveryChallengeFromInstance(instance, rng);
      expect(await game.oracles.measure!([45])).toEqual([0]);
      await game.oracles.resend!([45]);
      const answer = game.parseResult(Array(CHALLENGE_PHOTONS).fill(0));
      const outcome = await game.finish(answer);
      expect(outcome.record).toMatchObject({ caused_qber: bobRandom === 0 ? 0 : 1 });
    }
  });

  it('the resent state follows Eve’s actual result even when it differs from Alice’s bit', async () => {
    const random = [0.999999, 0.999999];
    const game = createEveRecoveryChallengeFromInstance(allZeroInstance(), () => random.shift() ?? 0);
    expect(await game.oracles.measure!([45])).toEqual([1]);
    await game.oracles.resend!([135]);
    const outcome = await game.finish(game.parseResult(Array(CHALLENGE_PHOTONS).fill(0)));
    expect(outcome.record).toMatchObject({
      correct_guesses: 1000,
      resends_completed: 1,
      all_photons_completed: false,
      caused_qber: 1,
    });
    expect(outcome.won).toBe(false);
    expect(outcome.queries.map(query => [query.method, query.input, query.output])).toEqual([
      ['measure', '45', '1'],
      ['resend (public)', '135', 'null'],
    ]);
  });

  it('nonbinary guesses cannot win even with 999 correct', () => {
    const instance = buildChallengeInstance(seededRng(100));
    const observations = undisturbed(instance);
    const answer = [...instance.aliceBits];
    expect(evaluateRecovery(answer, instance, observations)).toMatchObject({
      inAlphabet: true, complete: true, correct: 1000, causedQber: 0, won: true,
    });
    const nonbinary: number[] = [...answer];
    nonbinary[0] = 2;
    expect(evaluateRecovery(nonbinary, instance, observations)).toMatchObject({
      inAlphabet: false, complete: true, correct: 999, won: false,
    });
    expect(explainRecovery(evaluateRecovery(nonbinary, instance, observations))).toContain('every byte must be 0 or 1');
  });

  it('incomplete measurement/resend history cannot win even with all guesses correct', () => {
    const instance = buildChallengeInstance(seededRng(100));
    const observations = undisturbed(instance);
    const answer = [...instance.aliceBits];
    expect(evaluateRecovery(answer, instance, observations.slice(0, 999))).toMatchObject({
      inAlphabet: true, complete: false, correct: 1000, won: false,
    });
    expect(explainRecovery(evaluateRecovery(answer, instance, observations.slice(0, 999))))
      .toContain('exactly 1000 measurement/resend pairs');
  });

  it('799 correct guesses lose and exactly 800 correct guesses win', () => {
    const instance = buildChallengeInstance(seededRng(100));
    const observations = undisturbed(instance);
    const answer = [...instance.aliceBits];
    const at799 = [...answer];
    for (let index = 0; index < 201; index++) at799[index] = (1 - at799[index]!) as Bit;
    expect(evaluateRecovery(at799, instance, observations)).toMatchObject({ correct: 799, won: false });
    const at800 = [...answer];
    for (let index = 0; index < 200; index++) at800[index] = (1 - at800[index]!) as Bit;
    expect(evaluateRecovery(at800, instance, observations)).toMatchObject({ correct: 800, won: true });
  });

  it('QBER is reported but never decides the win, even at 100 percent disturbance', () => {
    const instance = buildChallengeInstance(seededRng(101));
    const disturbed = instance.aliceBits.map(bit => ({ eveResult: bit, bobBit: (1 - bit) as Bit }));
    const result = evaluateRecovery([...instance.aliceBits], instance, disturbed);
    expect(result).toEqual({ inAlphabet: true, complete: true, correct: 1000, causedQber: 1, won: true });
    expect(explainRecovery(result)).toContain('100.00% QBER');
    expect(explainRecovery(result)).toContain('does not decide the win');
  });

  it('enforces measure then resend, one measurement per photon, angle lists and both budgets', async () => {
    const early = createEveRecoveryChallengeFromInstance(allZeroInstance(), seededRng(2));
    await expect(early.oracles.resend!([0])).rejects.toThrow('Measure a photon batch before choosing its resend angles.');

    const repeated = createEveRecoveryChallengeFromInstance(allZeroInstance(), seededRng(3));
    await repeated.oracles.measure!([0]);
    await expect(repeated.oracles.measure!([0])).rejects.toThrow('Resend the current photon batch before measuring more.');
    await expect(repeated.oracles.resend!([0])).rejects.toThrow('This game has ended');

    for (const [method, angle] of [['measure', Number.NaN], ['resend', Number.POSITIVE_INFINITY]] as const) {
      const game = createEveRecoveryChallengeFromInstance(allZeroInstance(), seededRng(4));
      if (method === 'resend') await game.oracles.measure!([0]);
      await expect(game.oracles[method]!([angle])).rejects.toThrow(`Call oracle.${method}(angles) with finite angles in degrees.`);
    }
    const mismatched = createEveRecoveryChallengeFromInstance(allZeroInstance(), seededRng(4));
    await mismatched.oracles.measure!([0, 0]);
    await expect(mismatched.oracles.resend!([0])).rejects.toThrow('exactly one angle for every result');

    const budget = createEveRecoveryChallengeFromInstance(allZeroInstance(), seededRng(5));
    for (let index = 0; index < CHALLENGE_PHOTONS; index++) {
      await budget.oracles.measure!([0]);
      await budget.oracles.resend!([0]);
    }
    await expect(budget.oracles.measure!([0])).rejects.toThrow('allows 1000 queries in total');
  });

  it('strictly parses exactly 1,000 bytes and leaves nonbinary values for the losing judge', () => {
    const game = createEveRecoveryChallenge(seededRng(6));
    expect(game.parseResult(new Uint8Array(1000))).toHaveLength(1000);
    expect(game.parseResult(Array(1000).fill(1))).toEqual(Array(1000).fill(1));
    expect(game.parseResult([2, ...Array(999).fill(0)])[0]).toBe(2);
    for (const length of [0, 999, 1001]) {
      expect(() => game.parseResult(new Uint8Array(length))).toThrow(`must be exactly 1000 bytes, but you sent ${length}`);
    }
    expect(() => game.parseResult('0'.repeat(1000))).toThrow('must be a byte array');
    expect(() => game.parseResult([true, ...Array(999).fill(0)])).toThrow('byte 0 is not a whole number from 0 to 255');
  });

  it('builds fresh matching-basis games without returning Alice’s private arrays', async () => {
    const first = buildChallengeInstance(seededRng(7));
    const again = buildChallengeInstance(seededRng(7));
    const second = buildChallengeInstance(seededRng(8));
    expect(first).toEqual(again);
    expect(first).not.toEqual(second);
    for (const instance of [first, second]) {
      expect(instance.aliceBits).toHaveLength(1000);
      expect(instance.aliceAngles).toHaveLength(1000);
      expect(instance.bobAngles).toHaveLength(1000);
      for (let index = 0; index < 1000; index++) {
        expect(instance.aliceBits[index] === 0 || instance.aliceBits[index] === 1).toBe(true);
        expect(instance.aliceAngles[index]! % 45).toBe(0);
        expect(instance.bobAngles[index]).toBe(instance.aliceAngles[index]! - instance.aliceBits[index]! * 90);
      }
    }

    const game = createEveRecoveryChallengeFromInstance(first, seededRng(9));
    const visible = await game.oracles.measure!([22.5]);
    expect(Array.isArray(visible) && (visible[0] === 0 || visible[0] === 1)).toBe(true);
    if (!Array.isArray(visible) || (visible[0] !== 0 && visible[0] !== 1)) throw new Error('measure returned a nonbinary value');
    expect(await game.oracles.resend!([22.5 + 90 * visible[0]])).toBeNull();
    expect(JSON.stringify(game.oracles)).toBe('{}');

    const spy = vi.spyOn(globalThis.crypto, 'getRandomValues');
    createEveRecoveryChallenge();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('the worked 22.5-degree strategy wins 10 of 10 fresh fixed-seed games and reports about 25 percent QBER', async () => {
    let correct = 0;
    let errors = 0;
    for (let seed = 20; seed < 30; seed++) {
      const { outcome } = await matchingOutcome(buildChallengeInstance(seededRng(seed)), seed + 1000, 22.5);
      expect(outcome.won).toBe(true);
      expect(outcome.detail).toContain('does not decide the win');
      const record = outcome.record as { correct_guesses: number; caused_qber: number; qber_decides_win: boolean };
      correct += record.correct_guesses;
      errors += record.caused_qber * 1000;
      expect(record.qber_decides_win).toBe(false);
    }
    // Fixed samples: ±0.015 for accuracy and ±0.02 for QBER, both wider than sampling noise.
    expect(correct / 10000).toBeCloseTo(Math.cos(Math.PI / 8) ** 2, 1);
    expect(Math.abs(correct / 10000 - Math.cos(Math.PI / 8) ** 2)).toBeLessThan(0.015);
    expect(Math.abs(errors / 10000 - 0.25)).toBeLessThan(0.02);
  });

  it('random Z/X measurements average 75 percent and matching-outcome resends cause 25 percent QBER', async () => {
    let correct = 0;
    let errors = 0;
    for (let seed = 40; seed < 50; seed++) {
      const { outcome } = await play(buildChallengeInstance(seededRng(seed)), seed + 1000,
        async (count, measure, resend) => {
          const rng = seededRng(seed + 2000);
          const angles = Array.from({ length: count }, () => rng() < 0.5 ? 0 : 45);
          const guesses = await measure(angles);
          await resend(guesses.map((result, index) => angles[index]! + 90 * result));
          return guesses;
        });
      const record = outcome.record as { correct_guesses: number; caused_qber: number };
      correct += record.correct_guesses;
      errors += record.caused_qber * 1000;
    }
    // Ten fixed games give 10,000 photons; tolerances are 0.02 absolute.
    expect(Math.abs(correct / 10000 - 0.75)).toBeLessThan(0.02);
    expect(Math.abs(errors / 10000 - 0.25)).toBeLessThan(0.02);
  });

  it('independently computes the exact random-basis binomial tail as about one in 9,176', () => {
    // Construct all 1,001 relative Binomial(1000, .75) weights around k=500,
    // normalize them, then sum k=800..1000. This does not call the game code.
    const weights = Array(1001).fill(0);
    weights[500] = 1;
    for (let k = 500; k < 1000; k++) weights[k + 1] = weights[k] * (1000 - k) / (k + 1) * 3;
    for (let k = 500; k > 0; k--) weights[k - 1] = weights[k] * k / (1001 - k) / 3;
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const tail = weights.slice(800).reduce((sum, weight) => sum + weight, 0) / total;
    const expected = 0.00010898019880887952879972993611946617747004891468756599070677276414373469880540665;
    expect(Math.abs(tail - expected) / expected).toBeLessThan(1e-12);
    expect(1 / tail).toBeCloseTo(9175.9788560646453, 6);
    expect(tail).toBeLessThan(1 / 8000);
    expect(tail).toBeGreaterThan(1 / 10000);
  });
});
