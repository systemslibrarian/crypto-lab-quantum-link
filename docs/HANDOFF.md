# Quantum Link handoff

Prepared December 26, 2026 (America/New_York).

## Revision described

**Implementation commit:** [4935fa03972beca9db4b974b076f339d2c96b89d](https://github.com/systemslibrarian/crypto-lab-quantum-link/commit/4935fa03972beca9db4b974b076f339d2c96b89d).

This document is added in a documentation-only child of that implementation commit. The published document’s commit is the revision tested and deployed by GitHub Actions; its application source is the implementation revision above. Use the live page’s build-commit metadata and deployment.json to identify the served release.

Repository: [systemslibrarian/crypto-lab-quantum-link](https://github.com/systemslibrarian/crypto-lab-quantum-link). All work was integrated on **main**, without branches. The previous application at a35cbe4a9d9967bc9fe9aa317dc36e70094695b2 remains in Git history. The original engine and its 20 tests are preserved.

## Agreed scope and what shipped

The delivered scope is review sections **0, 2, 4, and question (c) of section 5**.

| Area | Delivered behavior |
|---|---|
| Template | Vite and strict TypeScript; app mount; pinned dark theme; fleet top bar, hero and Why it matters; numbered exhibit strip; generated reading and related data; exact scripture footer |
| Guided flow | Six stages, one visible by default; full notebook optional; settings before batch results; visible starting actions |
| Manual photon | Bench and inspector use the same active record; manual examples leave batch evidence unchanged; both parties fit at narrow widths |
| State messages | Completion announces reconciliation readiness; confirmation is explicitly part of distillation; actual aborts show zero usable output |
| Finite budget | Separate Z-key and X-test populations; precommitted quotas, tolerance and disclosure allowance; calculated finite-sample and security costs; zero-output refusal |
| Reconciliation | Four passes, adaptive blocks, lookback, actual two-sided parity accounting, fixed-cap padding and overrun refusal |
| Message | Actual UTF-8 XOR encryption and independent Bob decryption; fresh-segment consumption; atomic insufficient-pad refusal |
| Prediction | Signal-doubling question with specific feedback, a forecast curve, and exact table. Basic measurement/sifting checks support the requested understanding milestones |
| Verification | 20 preserved engine tests, 22 model tests, 26 browser/claims/accessibility cases, and five source mutation probes |
| Publishing | Full gate on push, pull request and manual dispatch; grouped dependency updates; gated auto-merge; explicit post-merge deploy dispatch; served-asset verification |

The original assumed-entropy slider is removed. There are no raw-key fallbacks, synthetic observations, or unconditional “secure” verdicts.

## Omitted

Sections **1, 3, and 6**, and section 5 questions **(a) and (b)** were not implemented or validated. This revision has no interception exhibit, photon-splitting/decoy exhibit, attack-scoring challenge, or associated tests and mutation probes. There are no placeholder panels, disabled future-feature controls, or “coming soon” text for those omissions.

Their attack-related numerical claims are outside this verification record. No instructions for implementing those omitted mechanisms are included here.

## Ordinary channel boundary

The channel is isolated in **src/channel.ts**.

- **PreparedPhoton** represents Alice’s prepared state.
- **PhotonChannel** is the typed callable interface, accepting the prepared photon, loss parameter and RNG and returning **ChannelArrival**.
- **transmitPhoton** implements independent loss and returns either the unchanged arriving photon or no detection.
- **measureAtBob** performs Bob’s measurement and the separate local classical readout flip.
- The source contains the exact marker **// [extension] channel**.

These are ordinary protocol boundaries. The module contains no attack-specific state or behavior.

## How the paper maps to the code

Primary source: Marco Tomamichel, Charles Ci Wen Lim, Nicolas Gisin, Renato Renner, “Tight finite-key analysis for quantum cryptography,” Nature Communications 3, 634 (2012), [doi:10.1038/ncomms1631](https://doi.org/10.1038/ncomms1631), [author manuscript](https://arxiv.org/pdf/1103.4130).

| Paper requirement | Implementation |
|---|---|
| Fixed key and minimum test sizes | makePlan fixes n and k before acquisition; simulateFinite stops when both are reached or the signal cap is exhausted |
| Distinct complementary bases | Z supplies a random selection of n key candidates; all observed matching X results supply tests. This relabels the paper’s basis names |
| Preselected abort tolerance | qTol is fixed before transmission. Observed X-test QBER is compared with it; it never replaces it in the bound |
| Preparation quality | Ideal complementary preparation uses the q = 1 specialization |
| Finite-sample cost | finiteKeyBudget calculates the cited deviation term using the fixed minimum k |
| Error-correction disclosure | The full precommitted cap is charged; actual two-sided parity use is shown separately. Overrun aborts |
| Confirmation | Independent Toeplitz tags use ceil(log2(1/epsilonCor)) bits. Their allowance is already covered by the equation’s security term |
| Output | Nonpositive bounds yield zero; positive output still requires successful reconciliation and agreement confirmation |

**Scope:** this is a numerical finite-key bound exercise under an explicit ideal model, not an established security proof for this software. The public replay seed makes its output reproducible. Classical-channel authentication and physical device behavior are assumptions, and authentication-key consumption is not deducted from the gross model output.

The paper permits a bounded classical reconciliation transcript rather than specifying a one-way-only error-correcting implementation. An independent functional test replays this simulator’s adaptive public schedule using public parameters, permutation randomness and parity payload only. It checks queries, corrections, consumption and stopping without either private string. That tests transcript representation, not physical security.

Detailed source sections, dispositions, and citation checks are recorded in [accuracy-findings.md](accuracy-findings.md). Reading data preserves the four original references and adds the finite-key and Cascade papers; Crossref metadata was actually retrieved for the three DOI records. Master Catalog IDs remain explicitly unmatched rather than invented.

## Numerical findings and corrected interpretations

For **10% loss, 1% configured readout noise, 2% preselected tolerance, and each epsilon = 10⁻⁶**, the current planning convention forecasts:

| Maximum signals | n = k | Charged disclosure cap | Forecast output |
|---:|---:|---:|---:|
| 1,024 | 207 | 75 | 0 bits |
| 2,048 | 414 | 134 | 0 bits |
| 8,192 | 1,658 | 486 | 77 bits |
| 16,384 | 3,317 | 955 | 586 bits |

These are conditional forecasts, not outcomes manufactured from observed data. Acquisition, estimation, reconciliation, and confirmation may still refuse a run.

The preserved default seed actually obtains **200 Z key candidates against a target of 207**, with **245 X test bits**. Its result is therefore insufficient acquisition statistics as well as a zero forecast. No seed was substituted to manufacture success.

The ideal-channel browser fixture at **32,768 signals**, tolerance **2%**, and both epsilons **10⁻⁶** has n = k = **7,372**, disclosure cap **2,102**, and output **2,135 bits**. The **11-byte** message uses **88** and leaves **2,047**.

The reviewer’s **“about 3,800 signals”** estimate is reasonable for a different mean-count forecast using tolerance 1% and idealized leakage of 1.2 n h(1%). With integer leakage, that forecast first permits 88 bits at **3,707 signals** when each epsilon is 10⁻⁶, or **3,832** when a combined epsilon of 10⁻⁶ is split equally. It is not a guaranteed run size. This lab’s reserve, preselected 2% tolerance and conservative two-sided transcript allowance explain its larger recommendation.

Additional corrections:

- Ordinary binary entropy must not decrease again above one half in the phase-error bound: the theorem’s entropy function is clipped there.
- Observed QBER and the preselected tolerance are different quantities.
- Both epsilons equal to 10⁻⁶ correspond to a combined correctness-plus-secrecy budget of at most 2 × 10⁻⁶ under the theorem’s assumptions.
- The security cost is **60.794705707972525 bits** for those settings; the confirmation tag has **20 bits**, already accounted for.
- Cascade’s initial block uses **ceil(0.73 / observed X-test QBER)**, with a full block at zero observed error. Its fixed disclosure cap uses the preselected tolerance.
- Counting both parity values is intentionally conservative. The UI reports actual parity bits, the charged cap, and n h(observed QBER) separately.

## Verification and deployment record

The single publishing workflow is the authority: [Publish Quantum Link to Pages](https://github.com/systemslibrarian/crypto-lab-quantum-link/actions/workflows/deploy.yml).

It requires the original 20-test guard, all new unit tests, numerical mutations, strict build, 26 browser cases including the complete accessibility drive, and browser source mutations. Empty or skipped ordinary suites are rejected. Mutations must build, change the compiled output, fail their owning test, restore the source, and reproduce the original build. The five probes alter the sampling penalty, disclosure subtraction, text contrast, visible public-seed limitation, and unchanged-input guard.

After publication, the verifier checks the served HTML commit and deployment manifest, then the MIME type, length and SHA-256 of every built JavaScript and CSS asset. Each job has a 15-minute deadline. The local executor was unavailable during construction, so actual Node, TypeScript, Vitest, Chromium and accessibility execution is performed in GitHub Actions; isolate smoke checks are not represented as browser evidence.

## Separate catalog registration

The lab’s own application and deployment are the scope of this handoff. The catalog’s docs/ADDING-A-LAB.md assigns fleet registration to a separate hub session after served-byte verification.

At the read performed for this change, Quantum Link was absent from the catalog card, port registry and dispatch census. Port **4800** was unused in the authoritative registry, and this lab uses strict binding plus a browser identity assertion. The registry files are generated; they were not hand-patched. Complete catalog registration also requires the related review, level, coverage, generation and corpus steps described in that hub procedure.

No catalog repository files were changed. This is the remaining external integration item, not a claim that the lab’s CI or live deployment is incomplete.
