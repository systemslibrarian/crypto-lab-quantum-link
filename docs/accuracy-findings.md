# Accuracy findings and model decisions

This records the scientific source map, the implemented conventions and independent numerical checks. The application is a reproducible classical teaching model. Its public replay seed prevents real secrecy.

## Verified source map

**Marco Tomamichel, Charles Ci Wen Lim, Nicolas Gisin and Renato Renner, “Tight finite-key analysis for quantum cryptography,” Nature Communications 3(1), article 634 (17 January 2012), doi:[10.1038/ncomms1631](https://doi.org/10.1038/ncomms1631).** Read [the author manuscript](https://arxiv.org/pdf/1103.4130), Table I, Equation (2), the device model and Supplementary Note 1.

The paper fixes key and test quotas, an error tolerance and a maximum reconciliation disclosure before acquisition. It uses one basis for key material and the other for testing, continuing until both quotas are met. Parameter estimation tests all available test-basis matches, whose count is at least the declared minimum. The observed error fraction decides whether the committed tolerance was exceeded; it does not replace that tolerance in the bound.

The entropy function in Supplementary Note 1, footnote 1, is clipped to one above one half. Confirmation uses a universal hash with ceiling(log2(1/epsilon_cor)) output bits. Equation (2)'s logarithmic cost already covers confirmation. Its assumptions include appropriate source preparation, basis-independent detection and memoryless measurement behavior.

**Cascade source:** Jesus Martinez-Mateo, Christoph Pacher, Momtchil Peev, Alex Ciurana and Vicente Martin, “Demystifying the information reconciliation protocol cascade,” Quantum Information and Computation 15(5&6), 453–477 (April 2015), doi:[10.26421/qic15.5-6-6](https://doi.org/10.26421/qic15.5-6-6). Read [the author manuscript](https://arxiv.org/pdf/1407.3257), Table 1 and Section 3.1. These specify an initial block approximately 0.73/Q, rounded upward, followed by doubling across four passes, parity comparisons and lookback. Section 2 supplies the conditional-entropy reference for reconciliation efficiency.

**Two-way Cascade accounting:** Devashish Tupkary and Norbert Lütkenhaus, “Using Cascade in quantum key distribution,” Physical Review Applied 20(6), article 064040 (2023), doi:[10.1103/PhysRevApplied.20.064040](https://doi.org/10.1103/PhysRevApplied.20.064040). Read [arXiv:2307.00576](https://arxiv.org/abs/2307.00576), Section II.2 and Sections III.1–III.3. The paper confirms that summing both directions is a valid but pessimistic naive bound; its tighter procedure announces error locations plus Alice-to-Bob communication. This lab deliberately retains the simpler two-sided charge.

Citation names, publication dates and DOI records were verified against Crossref. The 2015 Cascade volume and issue are supplied by its arXiv journal reference because the Crossref record omits them.

## Applicability and public-transcript check

This is a numerical bound exercise, not a security proof for the software implementation. [ETSI GS QKD 005, Section 4.7.7](https://www.etsi.org/deliver/etsi_gs/QKD/001_099/005/01.01.01_60/gs_QKD005v010101p.pdf) cautions against substituting two-way reconciliation into a one-way-only proof or omitting public feedback and location information. The cited finite-key result instead uses a maximum classical disclosure and a chain rule for the full classical information register; it does not state a one-way restriction in Table I.

For this specific simulation, an independent test interprets the query schedule from public n, initial block size, pass count, permutation seed and the ordered parity payload. It reproduces block and sub-block indices, correction locations, parity consumption, and normal or cap-limited stopping without receiving either private bit string. Successful payloads include fixed padding. This verifies the functional transcript representation used by the calculator; it establishes no physical security, randomness independence, channel authentication or timing guarantee.

## Implementation choices

These choices belong to this application; they are not additional claims made by the finite-key paper.

- The learner explicitly selects positive integer **n** and **k** before the run. Defaults are 900 key bits and a minimum of 900 test bits. Neither target is derived from the signal cap, configured loss or observed data.
- The browser's acquisition cap is a separate limit, defaulting to 100,000 transmissions. Acquisition stops when both quotas are reached, or aborts when the cap is exhausted. Raising only this cap does not change a completed fixed block's key bound.
- Alice and Bob independently choose key basis Z with probability 1 / (1 + sqrt(k/n)), and test basis X otherwise. Equal targets give equal basis probabilities. All X matches are tested; exactly n Z matches are selected randomly, and surplus Z matches are discarded.
- The fixed reconciliation parity cap is min(n, ceiling(2 × n × h(Qtol) + 16)). The additional 16 bits are **parity-communication allowance**. They are not a security margin or a confirmation-tag charge.
- Reconciliation uses the observed X-test QBER to select its first block: ceiling(0.73/Q), clipped to the string length. Zero observed errors uses one full-length initial block.
- Both parties' announced parity bits are counted, including repeated or dependent parities. This is conservative wire-bit accounting, not a claim that every announcement contributes independent information.
- Successful parity payloads are actually padded with zeros to the precommitted cap. An overrun aborts before another pair is announced. The bound charges the fixed cap; actual parity usage and padding are reported separately.
- Observations at or below the fixed tolerance do not replace Qtol in the formula. Above-tolerance observations refuse output.
- The default secrecy and correctness parameters are each 1e-6, with combined parameter 2e-6. The security term uses epsilon_sec **squared**, and equals approximately 60.794705708 bits. The confirmation tag is 20 bits and is not subtracted again. There is no inherited 32-bit tag or separate 32-bit margin.
- The Wilson interval describes the independent-noise exercise. It is not used in place of the theorem's deviation term.
- Trace display is bounded; complete parity accounting is retained. Packed GF(2) Toeplitz multiplication matches the scalar reference.

The two-sided Cascade cap makes the asymptotic positive-key ceiling approximately **6%**, rather than approximately **11%** for one-way correction at the Shannon limit. With n = k and the default 10⁻⁶ security setting, a **5%** tolerance gives zero key below about 23,000 bits and only about 125 bits at the lab’s 25,000-bit limit. These are consequences of this conservative accounting, not physical claims that BB84 or Cascade cannot work above those rates. At the lab’s default block size, the Noisy link preset’s 4% noise therefore reaches zero key without changing the accounting to a one-sided count.

## Intercept-resend and indistinguishability

`src/eve.ts` implements an ideal four-state intercept-resend `PhotonChannel` with an independent random stream. On an intercepted photon Eve chooses Z or X with probability 1/2, measures through the original `measurePolarization`, and calls `preparePhoton` with her own basis and actual result. Alice’s bit and basis are not forwarded as the resend state. Non-intercepted photons use ordinary transmission unchanged.

For sifted detections, the expected QBER is **f/4** and Eve’s basis matches Alice’s on **f/2** of intercepted positions. Exact enumeration through the shipped functions checks the complete joint distribution of Alice’s bit and basis, Bob’s basis, and Bob’s bit or non-detection—not merely the QBER. The ordinary-noise and intercept-resend distributions are identical for **4%/1%**, **20%/5%**, and **100%/25%** pairings. This equivalence is limited to these two ideal models; it makes no claim about timing, hardware, other noise, photon splitting, decoy pulses or other attacks.

Both sides of each comparison traverse acquisition, reconciliation, confirmation and extraction. The quiet pair normally yields 480 bits on both links; the loud pair yields zero on both; full interception normally exceeds tolerance and stops. The answer and notebook are withheld until the learner checks both predictions and commits a guess. The finite-key bound limits what Eve can know; it does not assert that she knows nothing about a final key.

`measurePhoton` now computes conditional measurement probabilities from the photon that actually arrives at Bob. For a lost event it retains the explicitly hypothetical Alice-state note. The optional channel defaults to `transmitPhoton`, and regression fixtures verify byte-for-byte preservation of the original no-Eve streams and outputs.

## Independently evaluated formula fixtures

Each row uses q = 1 and epsilon_sec = epsilon_cor = 1e-6. The supplied disclosure values are inputs to the mathematical calculator, not claims about the application's conservative Cascade cap.

| n | k | Qtol | Charged leakEC | Unrounded bound | Output bits |
|---:|---:|---:|---:|---:|---:|
| 460 | 460 | 2% | 45 | -37.64121174735287 | 0 |
| 900 | 900 | 2% | 90 | 92.51087864389038 | 92 |
| 4,500 | 4,500 | 2% | 440 | 1,857.428855284122 | 1,857 |
| 4,500 | 4,500 | 7% | 1,550 | 120.20278314853454 | 120 |
| 22,500 | 22,500 | 7% | 7,750 | 3,662.7082890828187 | 3,662 |

Earlier independent vectors remain in the regression suite: n = k = 1,000 with leakEC = 200 gives 28.50993128480991 before rounding; n = k = 10,000 with leakEC = 2,000 gives 4,090.937009155794. Both use 2% tolerance and the same epsilon values.

## Planning explicit blocks

The nominal mean-count transmission cost is

`(sqrt(n) + sqrt(k))² / (1 − loss)`.

This balances the two expected basis counts. It is not the expectation of the random stopping time and does not guarantee either quota before the separate browser cap. Actual sent counts are observations and must remain distinguishable from this planning curve.

For balanced targets, 10% configured loss, 2% tolerance and both epsilon values at 1e-6:

| Selected n = k | Fixed parity cap | Conditional output | Nominal transmissions |
|---:|---:|---:|---:|
| 900 | 271 | 0 | 4,000 |
| 1,500 | 441 | 38 | 6,666.67 |
| 3,000 | 865 | 480 | 13,333.33 |
| 4,500 | 1,289 | 1,008 | 20,000 |
| 9,000 | 2,562 | 2,817 | 40,000 |
| 22,500 | 6,381 | 8,983 | 100,000 |

Output still requires completed acquisition, an acceptable test rate, reconciliation within the fixed cap and matching independent confirmation tags.

The default 88-bit message's next supported recommendation is **n = k = 3,000**, with an acquisition cap of **16,384** and a conditional 480-bit output. Recommendations preserve the learner's k/n ratio, round the proposed test quota to an integer, and require a supported cap at least 20% above the nominal cost. That reserve is a convenience for acquisition, not a security term or a success guarantee.

### The reviewer's “about 3,800 signals”

That estimate is reasonable as a different mean-count forecast. At 10% loss and equal bases, n = k = 834 has nominal cost 3,706.67 transmissions. Using tolerance 1% and idealized leakage ceiling(1.2 × n × h(0.01)) gives 88 output bits when each epsilon is 1e-6. Splitting a combined epsilon of 1e-6 equally instead requires n = k = 862, nominally 3,831.11 transmissions.

These examples do not justify choosing n/k after observing a fixed-size run. The targets must be committed first. They also use a different leakage convention from the application's two-sided parity cap.

### Ordinary-noise abort illustration

For exactly 900 independent test bits, each having error probability 1%, a direct binomial recurrence gives:

| Fixed threshold | Probability of exceeding it |
|---|---:|
| More than 9 errors (1% tolerance) | 0.41259064662088607 = 41.2591% |
| More than 18 errors (2% tolerance) | 0.002298010904440928 = 0.229801% |

These verify the reviewer's “about 41%” and “about 0.2%” examples. They concern robustness under the specified ordinary-noise model, not the secrecy epsilon. A particular acquisition can disclose more than 900 X tests, so these fixed-sample probabilities are not exact predictions for every run.

## Reproducible default and message fixtures

Using FNV-1a("quantum-link-1:batch"), explicit n = k = 900, 10% loss, 1% noise and the 100,000 cap, acquisition completes after **4,272** transmissions with **1,018** X tests and five sample errors. The observed rate is approximately 0.4912%, below the fixed 2% tolerance. Reconciliation discloses 104 parity bits against its fixed 271-bit cap; the finite output is still zero.

With the same public seed and the recommended n = k = 3,000 block, acquisition completes after 13,356 transmissions, reconciliation discloses 504 parity bits against its 865-bit cap, and extraction yields 480 teaching bits. This is a deterministic example, not a guarantee for other seeds.

The ideal-channel browser fixture n = k = 7,372, cap 32,768 yields 2,135 bits. Delivering “GOD IS LOVE” consumes its 11 UTF-8 bytes × 8 = 88 bits, leaving 2,047. Flipping the first ciphertext bit changes the first plaintext byte from G (0x47) to F (0x46), so Bob reads “FOD IS LOVE.” Agreement, exact-pad-length and decryption checks all remain PASS and the verdict is **DELIVERED, AND ALTERED**. This demonstrates that one-time-pad encryption alone does not detect changes; it is not an authentication mechanism.

## Student-written Python Recover Challenge

The last tab mounts the shared `crypto-lab-hidden-bit` Recover component at commit **b70969fc88ded0ca8c983a9d1874f720072fbbd8**, runner release **2026.12.10.1**, with self-hosted Pyodide **314.0.8**. The runtime is requested only after the learner presses Run; the application makes no CDN request for it. The downloadable native kit runs the same game in a child Python process. Its visible warning explains that native code has the learner’s local account permissions and is not sandboxed.

Each fresh game samples 1,000 matching-basis BB84 photons with cryptographic randomness. Student Python receives only `measure` and `resend`: aligned, alternating batches contain 1–1,000 finite angles, each resend list matches the pending result list, and exactly 1,000 measurement/resend pairs must complete. The answer is exactly 1,000 bytes, all binary. At least 800 correct guesses wins; caused QBER is reported separately and never enters acceptance. Strict result parsing, oracle misuse, exceptions and the four-second limit fail closed.

The shared Pyodide transport rejects request 1,025 because its request-history set is capped at 1,024. Two individual requests for each of 1,000 photons would therefore exceed the transport limit. The shipped adapter consequently uses aligned batches, normally one 1,000-angle measurement followed by one aligned resend. This preserves exactly one physical measurement and one resend per photon without exposing Alice’s or Bob’s private state.

For a random Z/X measurement, Eve matches Alice’s basis with probability 1/2 and otherwise guesses correctly with probability 1/2, so expected recovery is **75%**. An independent normalized binomial-weight calculation gives **P(Binomial(1000, 0.75) ≥ 800) = 0.000108980198808879528799729936119466177470…**, whose reciprocal is **9,175.9788560646453…**. The supplied “about 1 in 9,000” is therefore correct as a rough statement; the more precise wording is **about 1 in 9,176**.

At 22.5°, Eve’s result agrees with either a Z or X preparation with probability **cos²(22.5°) = 0.8535533905932737**, or **85.355%**. Returning that result is the worked strategy. Resending 22.5° for result 0 or 112.5° for result 1 gives Bob a matching-basis error with probability **2·cos²(22.5°)·sin²(22.5°) = 25%**, averaged over her right and wrong results. The same 25% expected disturbance applies to random Z/X with matching-outcome resends. Neither expectation is substituted for an observed game result.

## Code and verification map

| File | Responsibility |
|---|---|
| `src/channel.ts` | Ideal preparation; ordinary transmission and loss; Bob measurement and separate readout error |
| `src/engine.ts` | Explicit precommitment, acquisition, estimation, bounded reconciliation, finite bound, confirmation, packed extraction and block planning |
| `src/types.ts` | Typed ordinary-protocol interfaces |
| `src/eve.ts` | Independent-stream intercept-resend channel and instructor notebook |
| `src/eve-comparison.ts`, `src/eve-ui.ts` | Matched pipeline comparisons, committed guesses and reveal-gated results |
| `src/challenge/eve-recovery.ts` | Fresh-game sampling, aligned oracle batches, strict result parsing, independent acceptance and caused-QBER accounting |
| `src/student-challenge.ts`, `src/native-kit-notice.ts` | Shared Recover workspace, worked Python solution, lazy runtime metadata, native kit and permission warning |
| `python/` | Native parent/child runner, matching oracle, starter, worked solution, helpers and 16 contract tests |
| `engine.mjs`, `engine.test.mjs` | Unchanged original engine and its 20 compatibility tests |
| `src/engine.test.ts` | 25 model, channel, refusal, numerical, transcript-replay and scalar-equivalence tests |
| `src/eve.test.ts` | 7 per-photon, exact-enumeration, statistical, pipeline and no-Eve preservation tests |
| `src/challenge/eve-recovery.test.ts` | 13 contract, physics, threshold, parsing, freshness, probability and statistical Challenge tests |
| `e2e/eve.spec.ts` | Hash/reload/Back, prediction, no-leak, notebook, single-photon and desktop/320px accessibility checks |
| `e2e/challenge.spec.ts` | Five shared-panel, lazy-loading, alias, fresh-game, fail-closed, retirement and desktop/320px accessibility checks |
| `tools/check-model-mutations.mjs` | Source mutations removing the statistical penalty or public-disclosure subtraction |
| `tools/check-eve-mutations.mjs` | Four required intercept-resend mechanism mutations with named owning tests |
| `tools/check-challenge-mutations.mjs` | Six acceptance and resend-state mutations with named owning tests |

A model mutation counts as detected only when the independent numerical fixture executes and fails. Syntax failures and missing reports do not count. The build-integrated mutation runner also checks changed emitted JavaScript and restores the original source and bundle.
