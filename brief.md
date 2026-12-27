# Quantum Link demo brief

## Identity

- Repository: crypto-lab-quantum-link
- Name: Quantum Link
- Subtitle: BB84 · Measurements · Finite keys
- Accent: #65e6c6
- Audience: a college newcomer, with the mathematical model and transcript available on demand
- Core lesson: QBER alone cannot distinguish ordinary noise from Eve, so every observed error is charged to Eve before finite-key shortening.

## Scope

Implement classical BB84 preparation and measurement statistics, ordinary independent loss, Bob-side readout noise, explicit precommitted key/test targets, a fixed tolerance, the cited finite-key calculation, four-pass Cascade, confirmation, Toeplitz compression, ideal intercept-resend comparisons, one-time-pad byte accounting, and a student-written Python Recover Challenge using the pinned shared Challenge component.

The model sends no real photons and implements no channel authentication or production key source. Public replay seeds make all main-lab results reproducible. The source is ideal single photons and trusted complementary bases; no weak coherent-source claim is made. Eve has an independent random stream and resends only a state prepared from her own basis and measurement result. The Challenge instead uses fresh cryptographic randomness for every game and keeps Alice’s and Bob’s private arrays outside the Python worker.

## Correctness invariants

1. Key and test populations use distinct bases; public test values never become retained key material.
2. The learner chooses n, k, and tolerance before acquisition. The browser signal cap is independent of those choices.
3. Missing quotas, excess test errors, excess public reconciliation data, failed confirmation, or an empty bound release no key.
4. The secrecy parameter is squared in the combined security term; confirmation is not charged twice.
5. Every actual parity message is counted. The precommitted maximum is charged in the bound.
6. Bob derives and uses his own output segment to decrypt the actual ciphertext.
7. A successful delivery consumes one fresh pad bit per message bit. A refused delivery consumes none.
8. Changing settings retires earlier keys and results; unchanged events preserve them.
9. The bench and event inspector describe one active example. Manual examples never change batch evidence.
10. Every data point is labeled as an observation or a forecast.
11. Eve’s answer, identity and notebook remain absent from the DOM and reports until predictions are checked and a guess is committed.
12. For the three matched model pairs, QBER = f/4 and Eve’s basis match rate = f/2 are expectations; exact enumeration covers the complete joint observation distribution.
13. Eve’s notebook records her actual result and resend state, including cases where her result differs from Alice’s bit.
14. Flipping ciphertext changes the delivered plaintext while the existing agreement, length and decryption checks still pass; no integrity warning is attributed to the one-time pad.
15. Every Challenge game freshly samples 1,000 matching-basis photons. The Python oracle exposes only Eve’s binary measurement results, never Alice’s bit or basis or Bob’s basis.
16. Challenge acceptance requires exactly 1,000 binary guesses, all 1,000 measurement/resend pairs complete, and at least 800 correct guesses. Caused QBER is reported but never decides the win.
17. Aligned measure/resend batches contain 1–1,000 finite angles and alternate strictly. This preserves one measurement and one resend per photon while remaining below the shared runtime’s 1,024-message request-history limit.
18. Challenge misuse, malformed output, exceptions and the four-second timeout fail closed. Pyodide is self-hosted and loaded only after Run; the native kit visibly warns that local Python is not sandboxed.

## Architecture

The typed channel boundary is in src/channel.ts. Finite protocol planning, acquisition, reconciliation, and output are separately testable in src/engine.ts; both measurement and acquisition accept an optional channel that defaults to ordinary transmission. Eve’s independent-stream channel and notebook are in src/eve.ts, with matched scenarios in src/eve-comparison.ts and reveal-gated UI in src/eve-ui.ts. Shared interfaces are in src/types.ts. The original engine and its 20 regression tests remain as a stable reference.

The controller in src/main.ts owns UI state, asynchronous cancellation, stages, charts and reports. It imports production model functions instead of reimplementing their calculations. Reading and related data are generated through the standard repository script.

The Challenge adapter in src/challenge/eve-recovery.ts uses the original measurePolarization physics and the shared component’s budgeted-game boundary. src/student-challenge.ts mounts crypto-lab-hidden-bit’s Recover workspace, pinned to b70969fc88ded0ca8c983a9d1874f720072fbbd8 (runner release 2026.12.10.1), with self-hosted Pyodide 314.0.8. The Python kit uses a parent-owned private game and a separate child process. Browser Python runs in an isolated worker; native Python is explicitly not described as sandboxed.

## Interface and teaching

One visible stage leads from a manual photon through a batch, evidence, reconciliation, key budget, anonymous Eve comparison, message, and the final Python Recover Challenge. All eight tabs have direct hash links that survive reload and browser Back; the Challenge also retains two legacy aliases. Show all stages opens the full notebook. Visible initial actions avoid an empty bench with hidden controls. Settings precede batch results. Prediction feedback addresses the specific mistaken explanation and awards understanding milestones.

The information funnel displays actual matching events, discarded surplus, disclosed tests, and the permitted key budget. Descriptive Wilson intervals remain distinct from the finite-key deviation.

## Visual semantics

Use text and numbers as the primary state indicators. A stopped protocol is a valid outcome with a reason and a next action, not a technical error banner. Forecasts and observations have explicit labels. No decorative idle animation is used.

Every control and scroll region has a name, keyboard access and a visible boundary. Dark is pinned before paint. The layout stacks on phones and keeps Alice and Bob in view.

## Boundaries and malformed inputs

Zero n or k, missing observations, invalid epsilon values, a phase-error allowance at or above one half, a negative bound, cap exhaustion, tag disagreement, and oversized messages are covered by refusal tests. No refusal falls back to raw bits or a previous pad.

The source mutation gates exercise the numerical sampling/leakage terms, text contrast, the visible public-seed limitation, unchanged-input retirement guard, altered-message warning, all four required intercept-resend defects, and six Challenge win-condition/resend-state defects. Tier A includes 13 TypeScript Challenge tests, 16 native Python tests, five Challenge browser/accessibility cases, and those six mutations. Build failures do not count as a successful mutation check.

## Extension boundaries

The ordinary transmission function has the exact channel extension marker and a typed prepared-state/arrival interface. Measurement and classical readout noise remain on Bob’s side; intercepted measurement probabilities use the arriving photon. Exported reports contain settings and summaries, never private bit arrays or message text. Eve’s identity is withheld until reveal. No unimplemented interface or placeholder is shipped.
