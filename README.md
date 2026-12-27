# Quantum Link

## What It Is

An inspectable BB84 teaching lab: prepare and measure a photon, collect separate key and test bases, reconcile actual strings, calculate a finite-block key budget, compare ordinary noise with intercept-resend eavesdropping, consume the resulting teaching pad to deliver a UTF-8 message, and write a Python intercept-resend attack in the Recover Challenge.

This is **not production cryptography**. Quantum measurements and channel behavior are classical simulations. Main-protocol public replay seeds make those bits reproducible; Challenge games instead use fresh cryptographic randomness for measurement practice. No output from either mode is secret. The XOR operations, independent decryption, parity queries, confirmation hashes, Toeplitz multiplication, and numerical budget are actually calculated.

The protocol specializes Tomamichel, Lim, Gisin, and Renner’s finite-key result to ideal single photons, trusted complementary bases, and an assumed authenticated classical channel. It precommits quotas, an abort tolerance, and a disclosure cap. A Wilson interval is displayed separately as descriptive sampling information. The model does not implement physical devices, classical-channel authentication, or a weak coherent source.

## Exhibits

1. **One photon.** Choose Alice’s bit and basis and Bob’s basis. Step through preparation, probabilities, measurement, and basis comparison. The bench and inspector always refer to the same active example.
2. **Run a batch.** Choose key target n, minimum test target k, a reproducible seed, a separate acquisition cap up to 100,000 signals, ordinary channel loss, local readout noise, fixed tolerance, and model security parameters. Settings appear before results. Z matches supply key candidates; X matches supply public tests.
3. **Inspect the data.** Separate the public transcript from the private instructor ledger, inspect test QBER and descriptive uncertainty, repeat 20 batches, and compare saved runs.
4. **Reconcile.** Run the four-pass Cascade teaching implementation with adaptive blocks and lookback. Inspect actual corrections, both parties’ disclosed parity bits, the fixed disclosure cap, and the Shannon reference.
5. **Size the key.** Inspect the shrinking finite-key budget. Confirm agreement and extract only the permitted length. Predict what happens when the signal cap doubles, then compare a forecast curve and exact table. A zero or insufficient result offers a concrete larger-block plan when one is available. Increasing the cap alone leaves a completed fixed block’s bound unchanged.
6. **Which one is Eve?** Compare two anonymous links with identical expected observations: ordinary readout noise or Eve’s ideal intercept-resend channel. Commit predictions and a guess before the reveal, then inspect Eve’s actual notebook and play four single-photon cases. The exported report withholds the answer until the reveal.
7. **Send a message.** Encrypt actual UTF-8 bytes, decrypt at Bob with his separately calculated segment, and consume the pad exactly once. Flip one ciphertext bit in transit to see altered plaintext delivered while all existing checks still pass; this one-time pad has no integrity check. Export a JSON experiment report without private bit arrays, message text, or ciphertext.
8. **Challenge.** Write Eve’s intercept-resend attack in Python with the shared **Recover** component. Measure and resend 1,000 fresh matching-basis photons, return 1,000 binary guesses, and win with at least 800 correct. The result separately reports caused QBER. Run the worked 22.5° strategy, inspect per-game records, or download the equivalent native Python kit.

The default interface shows one stage at a time. **Show all stages** opens the full notebook. Understanding milestones require correct predictions or explanations; playing an animation does not award them.

## When to Use It

Use it in an introductory quantum communication or cryptography lesson to connect measurements, public discussion, sampling uncertainty, a stated key-length theorem, and message-byte accounting.

Do **not** use its output for real secrets, device qualification, hardware security certification, or a real QKD link. A successful simulated run does not satisfy the physical and secrecy assumptions needed in deployment.

## Live Demo

[Open Quantum Link](https://systemslibrarian.github.io/crypto-lab-quantum-link/)

The default plan selects **n = k = 900**, with a separate **100,000-signal cap**, 10% loss, 1% readout noise, 2% tolerance and both epsilon parameters equal to 10⁻⁶. The preserved seed reaches its quotas after **4,272 signals**, but the finite bound correctly permits **zero key**. The default 88-bit message recommendation selects **n = k = 3,000** and a **16,384-signal cap**, forecasting **480 bits**. The same seed completes that plan after **13,356 signals** and yields 480 teaching bits; other runs can still stop without output.

For a repeatable successful path, choose **n = k = 7,372**, set the independent cap to **32,768**, channel loss and readout noise to **0%**, tolerance to **2%**, and both epsilon parameters to **10⁻⁶**. Start and complete a batch, reconcile, distill, and deliver the default message. That fixed plan permits **2,135** teaching bits; the 11-byte message consumes **88**, leaving **2,047**.

## What Can Go Wrong

- **Missing basis observations:** output is refused if either precommitted quota is not reached. Zero test bits never become a zero-error estimate.
- **Excessive observed errors:** the X-test error fraction must pass the tolerance chosen before transmission. The tolerance is not replaced by the measured rate.
- **Reconciliation exceeds its cap:** no further parity is announced and no key is released.
- **Confirmation disagreement:** independent universal-hash tags must agree before extraction.
- **Zero numerical budget:** negative bounds are clipped to zero. There is no raw-key fallback.
- **Insufficient unused pad:** the message is refused atomically and consumes no bits.
- **Changed settings:** prior runs, output keys, and message results are retired. An unchanged input event preserves a current result.
- **Public seed:** even a successful run produces reproducible teaching material, not confidential key bits.
- **Unimplemented authentication:** the XOR exercise itself provides no message authentication; the protocol assumes authenticated public discussion. Flipping one ciphertext bit changes Bob’s plaintext without failing key-agreement, pad-length or decryption checks.

See [accuracy findings](docs/accuracy-findings.md) for the paper-to-code mapping and numerical corrections, and [the handoff](docs/HANDOFF.md) for the delivered scope and verification record.

## Real-World Usage

QKD establishes shared key material under physical and protocol assumptions. Message encryption is a separate operation. This lab makes that sequence visible while keeping the limitations of a seeded classical simulation explicit.

The finite bound is a **gross model output**. Authentication-key consumption is not modeled and must not be inferred to be free. The reconciliation cap is deliberately conservative: this teaching variant publishes both parities, pads successful parity payloads to a fixed maximum, and charges that maximum in the bound.

## How to Run Locally

Node 24 or newer is required.

~~~sh
npm ci
npm run dev
~~~

Vite serves the project under `/crypto-lab-quantum-link/`. The configured development and preview port is **4800**, with strict port binding. Browser tests verify the identity of the served lab.

To preview the production build:

~~~sh
npm run build
npm run preview -- --port 4800 --strictPort
~~~

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Single-photon preparation and measurement.** IBM Quantum. Quantum key distribution. Qiskit in Classrooms, IBM Quantum Learning. Accessed December 26, 2026. No DOI is listed in the cited module. [IBM Quantum Learning module](https://quantum.cloud.ibm.com/learning/en/modules/computer-science/quantum-key-distribution). Photon, experiment, and Challenge exhibits: follow preparation in Z and X bases, measurement probabilities for matching and incompatible bases, public comparison of bases, and the student-written intercept-resend recovery game.
- **Classical post-processing and proof assumptions.** European Telecommunications Standards Institute. Quantum Key Distribution (QKD); Security Proofs. ETSI GS QKD 005 V1.1.1, December 2010. No DOI is listed in the cited edition. [ETSI GS QKD 005 V1.1.1](https://www.etsi.org/deliver/etsi_gs/QKD/001_099/005/01.01.01_60/gs_QKD005v010101p.pdf). Evidence, reconciliation, and key exhibits: section 4.7 separates estimation, reconciliation, confirmation, privacy amplification, and authentication, and requires finite-block parameters to be stated.
- **Authenticated communication and module boundaries.** European Telecommunications Standards Institute. Quantum Key Distribution (QKD); Common Criteria Protection Profile - Pair of Prepare and Measure Quantum Key Distribution Modules. ETSI GS QKD 016 V2.1.1, January 2024. No DOI is listed in the cited edition. [ETSI GS QKD 016 V2.1.1](https://www.etsi.org/deliver/etsi_gs/QKD/001_099/016/02.01.01_60/gs_QKD016v020101p.pdf). Evidence and key exhibits: sections 5.3.2 and 8.1.5 distinguish the quantum channel from authenticated classical communication. The lab states authentication and trusted-device requirements as assumptions.
- **Cascade reconciliation.** Jesus Martinez-Mateo, Christoph Pacher, Momtchil Peev, Alex Ciurana, Vicente Martin. Demystifying the information reconciliation protocol cascade. Quantum Information and Computation 15(5&6), 453–477 (2015). [doi:10.26421/qic15.5-6-6](https://doi.org/10.26421/qic15.5-6-6). Reconciliation exhibit: Table 1 and section 3.1 describe the initial block-size heuristic, successive passes, and interactive parity comparisons. The lab exposes its conservative count of both public parity values.
- **Two-way Cascade accounting.** Devashish Tupkary, Norbert Lütkenhaus. Using Cascade in quantum key distribution. Physical Review Applied 20(6), article 064040 (2023). [doi:10.1103/PhysRevApplied.20.064040](https://doi.org/10.1103/PhysRevApplied.20.064040). Reconciliation and key exhibits: all two-way Cascade communication must be accounted for. Simply charging both directions is valid but pessimistic; the paper’s tighter alternative reveals error locations and Alice-to-Bob communication. This lab retains the simpler two-sided charge.
- **Finite-key bound.** Marco Tomamichel, Charles Ci Wen Lim, Nicolas Gisin, Renato Renner. Tight finite-key analysis for quantum cryptography. Nature Communications 3(1), article 634 (2012). [doi:10.1038/ncomms1631](https://doi.org/10.1038/ncomms1631). Experiment, evidence, and key exhibits: read the separate key and test bases, the tolerance fixed before sampling, the finite-sample correction, and the subtraction of reconciliation and security costs.
- **One-time-pad key consumption.** Alan Mink, Xiao Tang, LiJun Ma, Tassos Nakassis, Barry Hershman, Joshua C. Bienfang, David Su, Ron Boisvert, Charles W. Clark, Carl J. Williams. High speed quantum key distribution system supports one-time pad encryption of real-time video. Quantum Information and Computation IV, Proceedings of SPIE 6244, 62440M (2006). [doi:10.1117/12.664114](https://doi.org/10.1117/12.664114). Message exhibit: the NIST demonstration explains the key-rate requirement for one-time-pad use—each transmitted data bit consumes one fresh pad bit.

<!-- END GENERATED FURTHER READING -->

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [BB84](https://systemslibrarian.github.io/crypto-lab-bb84/)
- [E91](https://systemslibrarian.github.io/crypto-lab-e91/)
- [Quantum Entropy](https://systemslibrarian.github.io/crypto-lab-quantum-entropy/)
- [Key Lifecycle](https://systemslibrarian.github.io/crypto-lab-key-lifecycle/)

<!-- END GENERATED RELATED DEMOS -->

## Build & Verify

~~~sh
npm test
npm run test:mutations
npm run build
npx playwright install chromium
npm run test:a11y
npm run test:browser-mutations
~~~

- The **20 original engine tests** remain unchanged and are executed with an exact-count guard.
- **52 unit tests** comprise 25 finite-key/channel tests, 12 Eve tests, 2 bibliography tests, and 13 Challenge tests. They cover the supplied numerical fixtures, quotas and refusal conditions, exact full-joint Eve enumeration, fresh independent comparison runs, statistical QBER checks, both early-stop statuses, the 800-correct boundary, strict parsing, fresh matching-basis games, statistical strategy checks, and an independent binomial-tail calculation.
- **16 native Python kit tests** cover the same game contract, process isolation, runner behavior, strict parsing and probability calculations. They run as part of ordinary `npm test` and need Python 3.10 or newer.
- **44 Chromium cases** cover the actual workflow, independent public-seed replay, Unicode delivery, ciphertext alteration, exhaustion, cap stops, invalid targets, resets, no-op inputs, manual/batch separation, prediction milestones, report export, fresh Eve runs and reveal-gated replay seeds, all eight tabs’ hash/reload/Back behavior, and the shared Challenge’s solution disclosure, aliases, lazy runtime, 10/10 worked-solution wins, result retirement, fail-closed errors, and narrow-screen layout.
- The production-build accessibility gate drives real tabs and disclosures, including the Challenge. It checks axe findings plus composed text contrast, control boundaries, names, reduced motion, and server identity.
- Seventeen source mutations cover the finite-sample penalty, disclosure charge, contrast, public-seed limitation, unchanged-input guard, altered-message warning, Alice-state resend (including the Play Eve narration), notebook bit copying, Alice-basis selection, replacement of Eve by plain readout flips, and six Challenge acceptance/resend defects. Every mutant must build, change production output, and fail its named owning assertion; source and dist restoration are verified.
- Test runners reject empty or skipped suites.

The deployment gate runs the full suite on pushes, pull requests, and manual dispatch. Pull requests are tested but never deployed. Dependabot groups npm minor/patch updates and Actions updates; its auto-merge waits for the same full gate and explicitly dispatches deployment after a successful merge.

Vite emits `deployment.json` with the source commit and SHA-256/length of each built JavaScript and CSS asset. After publishing, the live verifier checks the public page’s commit, the manifest, each asset’s MIME type, byte length, and hash.

## Performance

The signal cap is 100,000. The ledger renders 24 rows per page. Reconciliation stores at most 400 trace rows and 128 indices per trace record while counting every actual parity disclosure. The interface shows at most 80 trace entries and 250 revealed Eve notebook rows.

Toeplitz multiplication packs exact GF(2) operations into 32-bit words. The scalar implementation remains available as a regression reference. Long operations yield before calculation so the busy state paints; repeated batches yield between runs and discard cancelled results.

The measured production bundle contains **179,806 initial JavaScript/CSS bytes**. Deferred Challenge assets total **13,487,396 bytes**: the 26,265-byte runtime loader, 13,411,533 bytes of self-hosted Pyodide 314.0.8 files, and the 49,598-byte native Python kit. The Python runtime is deferred until Run; no CDN request is made.

## Source layout

| File | Responsibility |
|---|---|
| `src/channel.ts` | Typed photon preparation, transmission/loss, and Bob-side measurement/readout noise |
| `src/engine.ts` | Fixed plan, basis-separated acquisition, finite budget, bounded Cascade, confirmation, extraction, forecasts |
| `src/types.ts` | Shared model interfaces |
| `src/eve.ts` | Independent-stream ideal intercept-resend channel and instructor notebook |
| `src/eve-comparison.ts`, `src/eve-ui.ts` | Matched noise/Eve pipeline scenarios, committed guesses, reveal gating and notebook presentation |
| `src/challenge/eve-recovery.ts` | Fresh Recover games, aligned oracle batches, strict result parsing, winning judgement and caused QBER |
| `src/student-challenge.ts`, `src/native-kit-notice.ts` | Shared Recover workspace, Python starter/solution, kit download and native-permission warning |
| `python/` | Equivalent native kit, parent-owned oracle, child runner, starter, worked solution, helpers and tests |
| `src/main.ts` | Guided state, hash routing, coherent inspectors, user actions, charts, reports, and teaching-key lifecycle |
| `src/styles.css`, `src/chrome.css`, `src/challenge-theme.css` | Lab presentation, fleet chrome and Challenge layout |
| `engine.mjs`, `engine.test.mjs` | Preserved original engine and its 20 regression tests |
| `src/engine.test.ts`, `src/eve.test.ts`, `src/reading.test.ts`, `src/challenge/eve-recovery.test.ts` | Protocol/numerical fixtures, intercept-resend behavior, bibliography wiring and Challenge contracts |
| `e2e/` | Functional, claims, Eve interaction, Challenge, hash-routing and accessibility checks |
| `src/reading.json`, `src/related.json` | Authoritative bibliography and related-demo data |

Concept inspiration: [valleyofblackpanther/QKDSimulator](https://github.com/valleyofblackpanther/QKDSimulator) and [Sheng254/QKDSimulator](https://github.com/Sheng254/QKDSimulator). This repository has its own interface and teaching model.

MIT License. Copyright (c) 2026 Paul Clark.

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
