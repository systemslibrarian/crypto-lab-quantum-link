import { addNativeKitNotice } from './native-kit-notice';
import 'crypto-lab-hidden-bit/experiments/style.css';
import {
  mountStudentWorkspace,
  type StudentExercise,
  type StudentWorkspace,
} from 'crypto-lab-hidden-bit/experiments';

import starter from '../python/starters/recover.py?raw';
import solution from '../python/solutions/eve_recovery.py?raw';
import {
  CHALLENGE_MEASUREMENT_LIMIT,
  CHALLENGE_PHOTONS,
  CHALLENGE_RESEND_LIMIT,
  CHALLENGE_WIN_CORRECT,
  createEveRecoveryChallenge,
} from './challenge/eve-recovery';

export const PYTHON_STARTER = starter;
export const PYTHON_EVE_RECOVERY = solution;

const exercise: StudentExercise<number[]> = {
  id: 'bb84-eve-recovery',
  label: 'Recover Alice’s bits with intercept-resend',
  description:
    'Choose one measurement angle and one resend angle for every matching-basis photon. The oracle returns only Eve’s measurement result.',
  inputHint:
    `Return exactly ${CHALLENGE_PHOTONS} bytes: byte i is your binary guess for Alice’s bit on photon i, for example bytes([0, 1, 1, 0, …]).`,
  apiHint:
    `Call results = oracle.measure(angles), then oracle.resend(resend_angles), with one finite angle in degrees per photon. Aligned batches may contain 1 to 1,000 angles. measure returns only a list of 0/1 results; resend returns None. For example, Z uses 0° and 90°, while X uses 45° and 135°. Resend exactly one angle per result before another measurement batch.`,
  metric: {
    kind: 'recovery',
    explanation:
      `Success rate: the share of fresh games with exactly ${CHALLENGE_PHOTONS} binary guesses, ${CHALLENGE_PHOTONS} completed measurement/resend pairs, and at least ${CHALLENGE_WIN_CORRECT} correct guesses. Random Z/X measurement recovers 75% on average and wins with exact probability 0.00010898019880888, about 1 in 9,176. Resending the measured outcome state causes disturbance, reported as QBER, but that disturbance does not decide the win.`,
  },
  card: {
    construction:
      `Every game freshly samples ${CHALLENGE_PHOTONS} BB84 photons conditioned on Alice and Bob using matching bases. Alice’s bit and basis and Bob’s basis remain in the private game. The shipped measurePolarization function supplies every measurement outcome.`,
    game:
      `Write Eve’s intercept-resend program. Supply a list of measurement angles, observe the aligned list of Eve’s results, and supply one resend angle per result for the states Bob receives. Return ${CHALLENGE_PHOTONS} guesses in order. You win with at least ${CHALLENGE_WIN_CORRECT} correct guesses after completing every pair. The result also reports the QBER your resends caused; QBER never decides the win.`,
    budget:
      `${CHALLENGE_MEASUREMENT_LIMIT} measurements and ${CHALLENGE_RESEND_LIMIT} resends, using aligned angle lists and alternating measure then resend batches. Batching stays within the shared runtime’s 1,024-message limit. A second measurement batch before resend, an extra photon, a mismatched list, an invalid angle, a wrong result type or length, an exception, or more than 4 seconds ends the game as an error, never as a win.`,
    predict:
      'What is your accuracy if you choose Z or X at random? Can any fixed measurement angle beat that strategy? What QBER does resending the measured outcome state cause?',
    notes: [
      'The polarization angle is half the Bloch-sphere angle. For a neutral example, measuring at 0° reproduces a Z preparation exactly and gives either result with equal probability for an X preparation.',
      'This is the standard intercept-resend teaching model, not a claim about every physical QKD system or every possible attack.',
    ],
  },
  starter: 'async function attack(_oracle) { return new Uint8Array(1000); }',
  python: {
    starter,
    apiHint:
      `def recover(oracle) -> bytes: results = oracle.measure([0] * ${CHALLENGE_PHOTONS}); oracle.resend([90 * result for result in results]). Return exactly ${CHALLENGE_PHOTONS} bytes, each 0 or 1. This neutral Z-basis example is a starting point, not the worked solution.`,
  },
  worked: {
    source: 'async function attack(_oracle) { return new Uint8Array(1000); }',
    pythonSource: solution,
    title: 'Measure halfway between Z and X',
    prediction: 'Expected accuracy 85.355%; the browser test wins 10 of 10 fresh games.',
    explanation:
      'A measurement at 22.5° has the same overlap with every Z and X state: Eve’s outcome equals Alice’s bit with probability cos²(22.5°) ≈ 0.853553. She returns that outcome and resends 22.5° for result 0 or 112.5° for result 1. Averaged over her right and wrong results, Bob’s matching-basis measurement disagrees with Alice with probability 2·cos²(22.5°)·sin²(22.5°) = 25%. Randomly choosing Z or X instead gives only 75% accuracy: P(Binomial(1000, 0.75) ≥ 800) = 0.0001089801988088795…, approximately one win in 9,176 games. The win depends on correct recovery, not on the caused QBER.',
  },
  createGame: () => createEveRecoveryChallenge(),
};

export function mountQuantumLinkChallenge(panel: HTMLElement): StudentWorkspace {
  panel.classList.add('student-workspace');
  return mountStudentWorkspace(panel, {
    exercises: [exercise],
    kind: 'Recover',
    level: 'Intermediate',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Recover at least 800 of Alice’s 1,000 bits by writing Eve’s intercept-resend attack in Python.',
    intro:
      'Eve can choose a measurement angle instead of merely choosing Z or X. Your program measures and resends every photon, returns its recovery guesses, and is measured on fresh games. The page separately shows the disturbance your attack causes.',
    rules:
      `Each game makes ${CHALLENGE_PHOTONS} fresh photons whose Alice/Bob bases match. Call measure(angles) with one angle per photon, then resend(angles) with one angle per returned result; a single aligned batch of ${CHALLENGE_PHOTONS} is the worked pattern. Return exactly ${CHALLENGE_PHOTONS} bytes, each 0 or 1. You win when every pair is complete and at least ${CHALLENGE_WIN_CORRECT} guesses are correct. Caused QBER is reported separately and does not decide the win. Oracle misuse, a wrong type or length, an exception or more than 4 seconds ends the game as an error, never as a win.`,
    runtimeHint:
      'Each game runs your program from a fresh start with fresh system randomness. Python runs in an isolated worker; Alice’s and Bob’s private arrays stay outside it. After 4 seconds the game is stopped, and the next run starts Python again. The Pyodide runtime is downloaded only when you first run a program.',
    traceHint:
      'The record shows shortened forms of your measurement and resend angle lists, Eve’s returned result list and the post-game judgement. It never shows Alice’s bit or basis as an oracle return.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Derive the accuracy when Eve chooses Z or X at random, then investigate whether another fixed angle can improve it.',
        'Predict how often each strategy wins at least 800 of 1,000 bits.',
        'Resend the state corresponding to Eve’s actual result and derive the caused QBER.',
        'Run 10 games and compare the measured accuracy and QBER with your derivation.',
        'Explain why a high recovery score does not make the disturbance disappear.',
      ],
      handIn: 'Hand in your program, wins out of 10, and one sentence each for expected accuracy and caused QBER.',
    },
    defaultTrials: 10,
    maxTrials: 20,
    pythonKit: {
      href: 'quantum-link-python-kit.zip',
      label: 'Download the Python kit',
    },
    exportFilename: 'quantum-link-eve-recovery.json',
    onMount: addNativeKitNotice,
  });
}
