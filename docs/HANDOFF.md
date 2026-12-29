# Quantum Link handoff

Prepared December 27, 2026 (America/New_York).

## Revision described

**Current implementation:** Parts 1–4 of the Eve extension, including the shared-component Python Recover Challenge, plus the five correctness revisions: fresh independent Eve runs, a closed-solution Challenge, event-driven Play Eve narration, actual extraction stop statuses, and immediate link-result placement. Work is integrated directly on main. GitHub Actions tests each pushed revision; the served page’s build-commit metadata and `deployment.json` identify the exact live release. The historical implementation commits below remain as earlier verification evidence.

Repository: [systemslibrarian/crypto-lab-quantum-link](https://github.com/systemslibrarian/crypto-lab-quantum-link). Work is integrated on **main**, without branches. The original engine and all 20 original compatibility tests remain unchanged. The interface uses the finite-key path in `src/engine.ts`; it shares measurement, sampling and OTP utilities with `engine.mjs`, whose older post-processing entry points are retained for compatibility rather than used for the displayed budget.

## Implemented scope

The accepted work is review sections **0, 2, 4, and question (c) of section 5**, including the subsequent explicit-quota and template requirements.

| Area | Implemented behavior and evidence |
|---|---|
| Template | Vite, strict TypeScript, #app, dark theme pin, standard top bar/hero/Why it matters, numbered exhibit strip, reading/related data, and exact scripture footer; `index.html`, `src/chrome.css`, `src/styles.css` |
| Guided flow | Eight real stages, one visible initially; direct hash links with reload and Back support; optional full notebook; settings before batch results; immediate photon/run actions |
| Manual photon | One selected event drives the bench and inspector. Manual examples preserve batch evidence. Both parties fit at narrow widths |
| Explicit protocol | Learner chooses n and minimum k before acquisition. The independent cap can stop acquisition but cannot change these quotas or a completed block's bound |
| Finite budget | Precommitted tolerance and disclosure allowance; separate key/test bases; calculated deviation and security costs; no output for every refusal condition |
| Reconciliation | Four passes, adaptive blocks, lookback, actual two-sided parity accounting, fixed-cap padding and cap-overrun refusal |
| Eve comparison | Fresh `crypto.getRandomValues` seeds and anonymous position on every click; independent per-link acquisition, Eve, reconciliation and extraction streams; three matched pipeline scenarios; prediction and committed-guess gate; reveal-gated replay seeds and instructor notebook; event-driven single-photon narration; actual extraction stop statuses |
| Messages | Real UTF-8 XOR, independently calculated Bob decryption, fresh segment consumption, atomic oversized-message refusal, old-pad retirement on setting changes, and a ciphertext-bit flip that proves the existing checks do not provide integrity |
| Challenge | Shared-component Python Recover game; 1,000 fresh matching-basis photons; batched measure/resend oracle; exact binary result contract; 800-correct threshold; separately reported QBER; neutral pre-solution examples and starter; worked angle and accuracy only inside Show solution; fresh-game trials and downloadable native kit |
| Prediction | Full-interception QBER and 5%-QBER cause questions with specific feedback; cap-doubling question; larger-block forecast curve and exact table; correct explanations earn learning milestones |
| Verification | 20 preserved tests, 53 unit tests (26 model + 12 Eve + 2 bibliography + 13 Challenge), 16 native Python tests, 45 browser cases, and 17 source mutation probes |
| Publishing | Full gate on push/PR/dispatch, grouped dependency updates, gated auto-merge, explicit post-merge deploy dispatch, served-asset verification |

The assumed-entropy slider, separate 32-bit tag and 32-bit margin are removed. Zero key is a correct protocol outcome with an explanation and a concrete next action. There is no raw-key fallback.

## Omitted by agreement

The earlier review’s Sections **1, 3, and 6**, plus section 5 questions **(a) and (b)**, remain omitted. Photon-splitting and decoy exhibits are explicitly out of scope. The Part 4 attack-scoring Challenge and its Tier A tests/mutations are implemented. There are no placeholder panels, future-feature buttons, or unsupported hero claims.

## Ordinary channel boundary

`src/channel.ts` defines **PreparedPhoton**, a callable **PhotonChannel** interface, and **ChannelArrival**. The channel takes the prepared state, loss parameter and RNG; it returns the arriving state or loss. Bob's measurement and local classical readout flip remain in `measureAtBob`. The exact marker is `// [extension] channel`. `measurePhoton` and `simulateFinite` accept an optional channel and default to `transmitPhoton`, preserving the original no-Eve stream. Conditional probabilities now describe the arriving photon after interception.

`src/eve.ts` contains the independent-stream ideal intercept-resend implementation and instructor notebook. Eve measures with the original `measurePolarization` and prepares the resend state from her own basis and result. `src/eve-comparison.ts` runs both anonymous links through the real finite-key pipeline. Every click draws a new anonymous position and new per-link replay seeds from `crypto.getRandomValues`; the public experiment seed is not an input. `src/eve-ui.ts` withholds model identities, replay seeds and notebook rows from the DOM and exported report until predictions have been checked and a guess committed. Link cards report the actual extraction status, distinguishing cap exhaustion and confirmation-tag disagreement from an ordinary zero budget. Exact full-joint enumeration covers all three requested pairings; the page limits the equivalence claim to those two models.

## Shared Python Recover Challenge

The final `#challenge` tab uses `crypto-lab-hidden-bit` pinned to **b70969fc88ded0ca8c983a9d1874f720072fbbd8**, runner release **2026.12.10.1** and Pyodide **314.0.8**. Vite self-hosts Pyodide and the generated native kit. No runtime request occurs before Run and no CDN is used. Legacy `#student-adversary` and `#attack-challenge` links resolve to `#challenge`.

The student implements `recover(oracle) -> bytes`. Each game uses fresh system randomness to create 1,000 matching-basis photons. `measure(angles)` returns only Eve’s aligned 0/1 results; `resend(angles)` prepares Bob’s incoming states from those results and the student’s angles. Every batch has 1–1,000 finite angles, measure/resend calls alternate, and resend length must equal the pending result length. Exactly 1,000 binary answer bytes and 1,000 completed measurement/resend pairs are required; at least 800 correct guesses wins. QBER is displayed but never decides the outcome. Invalid calls, malformed results, exceptions and four-second timeouts end in an error rather than a win.

The shared runtime refuses request number 1,025 (`seen.size >= 1_024`), so two per-photon messages cannot represent a complete game. Aligned batches solve that transport limit without changing the one-measurement/one-resend physics; the worked solution sends one 1,000-angle list and one aligned resend list. The native kit documents and tests the same contract. Its download is accompanied by an accessible warning that selected native Python files execute with the local account’s file and network permissions, not in a sandbox.

The 22.5° worked strategy has expected accuracy **cos²(22.5°) = 0.8535533905932737** and expected caused QBER **25%**. Random Z/X has expected accuracy 75%; its independently calculated probability of reaching 800 correct is **0.000108980198808879528799729936119466177470…**, approximately **1 in 9,176**. This verifies, and makes more precise, the supplied “about 1 in 9,000”; no supplied numerical claim was found wrong. The worked angle and accuracy are confined to the page’s Show solution disclosure; pre-solution copy uses a 0° example.

Fresh randomness means the formerly fixed default loud result is no longer guaranteed to exhaust the cap on every click. A deterministic unit fixture exercises the actual cap-exhaustion path, a second fixture forces a real confirmation-tag disagreement, and the browser checks that the revealed loud link’s displayed explanation matches its exported extraction status.

## Paper-to-code mapping

Primary source: Tomamichel, Lim, Gisin and Renner, *Tight finite-key analysis for quantum cryptography*, Nature Communications 3, 634 (2012), [doi:10.1038/ncomms1631](https://doi.org/10.1038/ncomms1631), [author manuscript](https://arxiv.org/pdf/1103.4130). Checked Table I, Equation (2), device assumptions and Supplementary Note 1.

| Theorem or protocol element | Code and convention |
|---|---|
| n key bits and at least k test bits fixed before transmission | `makePlan` reads explicit positive-integer n/k. `simulateFinite` sends until both quotas are met; the independent browser cap yields no output if it stops first |
| Basis probabilities in Table I | Each party independently chooses key basis Z with probability 1 / (1 + sqrt(k/n)). These labels exchange the paper's basis names; n = k gives 50/50 |
| Sifting | Randomly select exactly n Z matches; disclose all X matches, whose count is at least k; discard surplus Z matches |
| Preselected tolerance | Observed X-test QBER only decides whether Q_tol was exceeded. It never replaces Q_tol in the formula |
| Ideal preparation q = 1 | Trusted complementary single-photon preparation and basis-independent detection are stated assumptions |
| Deviation | mu = sqrt(((n+k)/(n*k)) * ((k+1)/k) * ln(4/eps_sec)); the bound uses the precommitted minimum k |
| Entropy | h is clipped to 1 for arguments at or above one half, as in Supplementary Note 1 |
| Reconciliation | `reconcileFinite` counts both public parity values. A precommitted maximum payload is charged; successful transcripts are padded to it and overrun aborts before more parity |
| Confirmation | `ceil(log2(1/eps_cor))` independent universal-hash tag bits: 20 at 1e-6 |
| Security cost | `log2(2/(eps_sec^2 * eps_cor))`; the secrecy parameter is squared. This already covers confirmation, which is not subtracted again |
| Output | Floor the positive bound; nonpositive bounds and failed acquisition/test/reconciliation/tag checks release no key. Invalid parameters are refused by validation before calculation. Only successful extraction initializes a pad |

The key equation is **n(1 - h(Q_tol + mu)) - leak_EC - log2(2/(eps_sec² eps_cor))**. The general theorem's parameter substitution eps = eps_sec/4 and eps-bar = eps_sec/2 gives the squared secrecy term.

The automatic parity cap is **min(n, ceil(2 n h(Q_tol) + 16))**. The extra 16 belongs to the precommitted *parity-communication allowance*, not a separate security margin or confirmation charge. Actual parity use and the charged maximum are displayed separately. This conservatively counts both parties' parity values even when dependent. An independent public-only transcript interpreter tests that the query schedule, correction positions and stopping can be reconstructed without private strings.

**This is a numerical bound exercise, not a security proof for the software implementation.** Ideal devices, appropriate randomness and an authenticated classical channel are assumed. The public replay seed prevents actual secrecy. The output is a gross model budget; authentication-key consumption is outside this simulation. Wilson intervals are descriptive and never replace the theorem's deviation.

## Numerical verification and corrections

All five supplied fixtures match to the proposed rounding; no code was adjusted to force them.

| n | k | Q_tol | leak_EC | Bound before rounding | Output |
|---:|---:|---:|---:|---:|---:|
| 460 | 460 | 0.02 | 45 | -37.641211747 | 0 |
| 900 | 900 | 0.02 | 90 | 92.510878644 | 92 |
| 4500 | 4500 | 0.02 | 440 | 1857.428855284 | 1857 |
| 4500 | 4500 | 0.07 | 1550 | 120.202783149 | 120 |
| 22500 | 22500 | 0.07 | 7750 | 3662.708289083 | 3662 |

Each row uses eps_sec = eps_cor = 1e-6. The security cost is **60.794705707972525 bits**, confirmation is **20 bits**, and the theorem's combined correctness/secrecy parameter is at most **2e-6**.

For exactly 900 independent test bits with 1% ordinary error probability, the chance of exceeding 1% tolerance is **41.2590646621%**; exceeding 2% is **0.2298010904%**. These verify “about 41%” and “about 0.2%.” They describe robustness, not secrecy. An actual run may have more than 900 X matches.

The new default is **n = k = 900**, separate cap **100,000**, 10% loss, 1% noise, 2% tolerance and both epsilons 1e-6. The preserved seed reaches the quotas after **4,272 signals**, with **1,018 X tests** and five mismatches. Reconciliation uses **104 actual parity bits** against a **271-bit cap**. Output is correctly **zero**.

The default 88-bit message recommendation chooses **n = k = 3,000**, cap **16,384**, forecast **480 bits**. The preserved seed completes after **13,356 signals** and yields 480 teaching bits. A larger signal cap alone never changes a completed fixed block's bound.

The successful browser fixture explicitly chooses **n = k = 7,372**, cap **32,768**, 0% loss/noise, tolerance 2%, and both epsilons 1e-6. It permits **2,135 bits**; the 11-byte default message consumes **88**, leaving **2,047**.

The reviewer's “about 3,800 signals” is reasonable for a different nominal-count forecast: tolerance 1%, idealized leakage ceil(1.2 n h(0.01)), and n = k = 834 require nominally **3,706.67 signals** at 10% loss for 88 output bits. Splitting a combined epsilon of 1e-6 requires n = k = 862, nominally **3,831.11 signals**. Neither is a guaranteed stopping time. This lab uses a different fixed tolerance and conservative two-sided parity cap.

Block recommendations also respect both 25,000-bit target limits. The regression rejects the formerly invalid skewed recommendation from n = 900, k = 25,000 while retaining legal boundary recommendations.

The graph's horizontal coordinate **(sqrt(n) + sqrt(k))² / transmission** is explicitly a nominal count estimate, not the expectation or guarantee of the random stopping time. The actual run has its own marker.

Further derivations, limitations and reproducible settings: [accuracy-findings.md](accuracy-findings.md).

## Verification and deployment

The authority is [Publish Quantum Link to Pages](https://github.com/systemslibrarian/crypto-lab-quantum-link/actions/workflows/deploy.yml). It requires all ordinary tests and all seventeen current mutation probes before publication. Parts 1–3 shipped at [2da31b6](https://github.com/systemslibrarian/crypto-lab-quantum-link/commit/2da31b6e82ab95192911723fe54637ce1ad0f3f2) and passed [run 52046495245](https://github.com/systemslibrarian/crypto-lab-quantum-link/actions/runs/52046495245), including 20 legacy tests, 34 unit tests, 36 browser cases, no skips, ten mutations, and exact live commit/asset verification. The explicit-quota candidate [d75db15](https://github.com/systemslibrarian/crypto-lab-quantum-link/commit/d75db15ecc65443b7301fb8ddea5a640eacd527e) passed the entire application gate and served-byte verification in [run 52036085242](https://github.com/systemslibrarian/crypto-lab-quantum-link/actions/runs/52036085242): 20 original tests, 26 then-current unit tests, 28 browser cases and all five mutations. The same application source at [48aef4a](https://github.com/systemslibrarian/crypto-lab-quantum-link/commit/48aef4a00bca73c9e83a07009af20ad6893f087b) then passed [run 52037272251](https://github.com/systemslibrarian/crypto-lab-quantum-link/actions/runs/52037272251): **20 legacy + 25 model + 2 reading + 28 browser = 75 tests**, no skips, all five mutations caught, and exact live commit/asset verification. It includes the target-range regression and explicit non-DOI citation wording.

A later documentation/tooling-only run [52039740822](https://github.com/systemslibrarian/crypto-lab-quantum-link/actions/runs/52039740822) exposed a browser-test synchronization race: separate reads captured batch counters on opposite sides of acquisition. `e2e/claims.spec.ts` now waits for the acquired state and reads all three counters in one DOM snapshot. The strict requirement that a manual photon leave batch evidence unchanged is retained; no retries or product assertions were removed. This final documentation/test cleanup is subject to the same full publication gate.

The negative-claim tests independently repeat successful extraction and delivery in two browser contexts from the public settings and replay seed, require the visible no-secrecy statement, and flip one ciphertext bit after a successful delivery. The altered message is exactly “FOD IS LOVE,” all three displayed checks remain PASS, and the verdict is **DELIVERED, AND ALTERED**. Removing either limitation must fail its owning test.

The current local verification comprises **20 legacy + 53 unit + 16 native Python + 45 Chromium = 134 tests**, with no skips. Unit tests divide into 26 model, 12 Eve, 2 reading and 13 Challenge tests. The browser total includes fresh-run and result-placement checks, reveal-gated replay seeds, actual loud-pair extraction status, the four event-driven Play Eve cases, and a closed-Challenge assertion that neither visible copy nor the starter contains the worked angle or accuracy. The full eight-tab accessibility drive remains enabled.

Seventeen mutations remove the sampling penalty, remove the parity subtraction, reduce text contrast, remove the public-seed limitation, remove the unchanged-input guard, remove the altered-message warning, resend Alice’s state in the model, resend Alice’s state in the Play Eve browser path, copy Alice’s bit into Eve’s result, force Eve into Alice’s basis, replace the Eve channel with f/4 readout flips, accept nonbinary guesses, force Challenge completeness, remove the 800 threshold, wrongly include QBER in acceptance, accept a short result, and decouple resend from Eve’s actual result. Each must build, change emitted JavaScript/CSS, fail a named assertion, restore source, and reproduce the original build. Empty/skipped ordinary suites are rejected. The tests also cover invalid targets, cap stops, wrong confirmation, exhausted pads, and stale-key retirement.

The measured production build contains **179,806 initial JavaScript/CSS bytes**: 140,439 bytes of JavaScript and 39,367 bytes of CSS. Deferred Challenge assets total **13,487,396 bytes**: a 26,265-byte runtime loader, **13,411,533 bytes** across five self-hosted Pyodide files, and the 49,598-byte native Python kit. The loader, Pyodide and kit are not requested before Run. The build hashes the final on-disk assets in `writeBundle` and immediately checks every manifest length and SHA-256 against those files.

After publication, `scripts/live-check.mjs` checks the served commit and deployment manifest, then MIME, length and SHA-256 for every emitted JavaScript/CSS asset. Node 26.9.0, TypeScript, Vitest and Playwright Chromium run locally as well as in GitHub Actions; no local-only result is presented as deployment evidence.

## Bibliography and catalog evidence

Seven reference records are now generated into the page and README. Crossref verified the four DOI records, including Tupkary and Lütkenhaus’s 2023 Cascade paper. Three sources match actual Master Catalog identifiers: **ARX-1407.3257v2**, **TP421**, and **CL30894**; the other records retain null IDs with precise search notes rather than invented matches. Catalog matching for the newly added paper was not attempted because catalog work is explicitly out of scope. Source metadata contains no private Drive links. The complete review-sheet searches found no Quantum Link entries.

The catalog preparation ran against **crypto-lab c5406b540a0c7e1d2d9c784601bef3cdc8e020d6**, **crypto-counsel 27e5a0c23a288bfa2c489acc575b3ff2a066b163**, and the inspected lab snapshot **8802f068c12e13b9d57ee1e2be5a1e5202e2fe35**. It generated the lab's source, date, level, port and dispatch records correctly. All 270 old port rows remained unchanged; the canonical generator also found an existing unregistered Structure Lens port.

**No catalog or Counsel ref was updated.** The required full-scope metadata report checked 64 claimed-complete live sites and found 10 unrelated deployment/reading failures. The canonical teaching generator then refused to continue. The 15 exported catalog files are partial candidates, not an accepted registration. Remaining generation and checker steps were not run.

Exact results, failed subjects, candidate hashes, source snapshots and artifact links are recorded in [catalog-registration-status.md](catalog-registration-status.md) and [catalog-registration-evidence.json](catalog-registration-evidence.json). The original failure remains recorded even though the separate artifact-reader jobs succeeded.

The temporary preparation script/workflow were removed from this repository after preserving the evidence. Their exact source remains in Git history. No shared checker was weakened, no unrelated lab was repaired, and no partial catalog publication was made.


## Current master-template compliance

The current main-branch [master template](https://github.com/systemslibrarian/crypto-lab/blob/c5406b540a0c7e1d2d9c784601bef3cdc8e020d6/audits/_MASTER-TEMPLATE.md) was reread and rechecked: blob **8ee23f251d807613aa8b31627ddf071ab3cad2ce**. This table has one row for each of its 33 section headings outside code fences, excluding the document title.

The standalone application is implemented and verified. The three **not done** rows distinguish unresolved external bibliography IDs and the blocked catalog pipeline from passed application checks. The three **not applicable** rows record actual conditions; the Challenge is implemented at Tier A rather than excepted.

| Current template section | Status | File proof / scope |
|---|---|---|
| How to use this template with a coding AI | done | [HANDOFF.md](HANDOFF.md): current main-branch template read and rechecked by immutable blob SHA; accepted scope recorded. |
| Step 1 — Fill in the demo brief | done | [brief.md](../brief.md): identity, purpose, constraints, architecture, visual semantics and edge cases. |
| Step 2 — Give the AI this kickoff prompt | not applicable | [HANDOFF.md](HANDOFF.md): Existing lab upgrade under the owner's explicit accepted brief; no new-repository kickoff is needed. |
| Standardizing an existing demo instead | done | [README.md](../README.md), [brief.md](../brief.md): authorized presentation, model, workflow and verification changes; original engine/tests preserved. |
| 0. Principles (non-negotiable) | done | [index.html](../index.html), [src/main.ts](../src/main.ts), [src/engine.ts](../src/engine.ts): actual browser calculations, explicit assumptions, no invented observations or secrecy verdict. |
| 1. Build a new demo | done | [package.json](../package.json), [tsconfig.json](../tsconfig.json), [vite.config.ts](../vite.config.ts), [src/types.ts](../src/types.ts), [src/channel.ts](../src/channel.ts): Vite, strict types, #app, accent, isolated channel and guarded engine. |
| 2. Teach — the pedagogy standard | done | [index.html](../index.html), [src/main.ts](../src/main.ts), [src/eve-ui.ts](../src/eve-ui.ts), [src/student-challenge.ts](../src/student-challenge.ts): eight stages, predictions, real evidence, finite-budget and two-way-accounting explanations, matched Eve comparisons, message purpose, refusal/alteration feedback and student-written Python. Bibliography registry completion is separately qualified below. |
| 2.1 Challenge panel | done — Tier A | [src/student-challenge.ts](../src/student-challenge.ts), [src/challenge/eve-recovery.ts](../src/challenge/eve-recovery.ts), [python/](../python/), [e2e/challenge.spec.ts](../e2e/challenge.spec.ts), [tools/check-challenge-mutations.mjs](../tools/check-challenge-mutations.mjs): shared Recover component, native kit, 13 unit + 16 Python + five browser/accessibility tests, and six win-condition/resend mutations. |
| 2.2 Further reading | not done | Page and README are complete and generated from [src/reading.json](../src/reading.json); [src/reading.test.ts](../src/reading.test.ts) and [e2e/claims.spec.ts](../e2e/claims.spec.ts) pin seven sources, DOI order and placement. Three sources have verified Master Catalog IDs; the others retain null IDs. The external completion checker requires every ID, so its reading status remains in-progress. |
| 2.3 Rollout batch cadence | not applicable | [HANDOFF.md](HANDOFF.md): This is one explicitly scoped existing-lab upgrade, not a ten-lab rollout. Bibliography and accuracy are tracked independently. |
| 3. Look — the visual standard | done | [index.html](../index.html), [src/chrome.css](../src/chrome.css), [src/styles.css](../src/styles.css): fleet layout and verified desktop/320px flow. |
| 3.0 Top bar (apply FIRST) | done | [index.html](../index.html), [src/chrome.css](../src/chrome.css): adapted standard header, skip link to #app, one banner, catalog and repository links. |
| 3.1 The hero | done | [index.html](../index.html), [src/styles.css](../src/styles.css): short H1, separate subtitle and Why it matters; capped title size and mobile layout. |
| 3.2 Theme contract (anti-flash) | done | [index.html](../index.html): literal dark theme and inline pre-style pin. [src/styles.css](../src/styles.css): fixed dark palette. No theme switch. |
| 3.1a The page order and the exhibit strip | done | [index.html](../index.html), [src/main.ts](../src/main.ts): top bar, hero and Challenge callout, eight numbered keyboard-operable hash-linked tabs, exhibits, reading, related demos, scripture. Two columns on narrow screens. |
| 3.3 Further reading, Related demos, scripture footer | done | [scripts/reading-sync.mjs](../scripts/reading-sync.mjs), [src/reading.json](../src/reading.json), [src/related.json](../src/related.json): canonical generated blocks; exact final verse. Reading remains visible outside main. |
| 3.4 Page `<head>` and favicon | done | [index.html](../index.html): lang, charset, viewport, one description, fleet title, inline SVG favicon and Vite entry. |
| 4. Accessibility (WCAG 2.1 AA — gated in CI) | done | [e2e/a11y.spec.ts](../e2e/a11y.spec.ts), [e2e/challenge.spec.ts](../e2e/challenge.spec.ts), [e2e/gate.ts](../e2e/gate.ts): complete eight-tab desktop and 320px state drives, plus dedicated Challenge scans, passed with unchanged axe, contrast, naming, focus and reflow oracles. |
| 4.1 Wiring the gate | done | [playwright.config.ts](../playwright.config.ts), [package.json](../package.json), [.github/workflows/deploy.yml](../.github/workflows/deploy.yml): real production rebuild, strict port4800, no server reuse, all browser suites. Registry integration is recorded below. |
| 4.1a Setup asserts structure, never product copy | done | [e2e/gate.ts](../e2e/gate.ts): structural boot/controls/visibility/theme checks; scientific statements stay in the claims suite. |
| 4.1b Claims suite | done | [e2e/claims.spec.ts](../e2e/claims.spec.ts), [e2e/eve.spec.ts](../e2e/eve.spec.ts), [e2e/challenge.spec.ts](../e2e/challenge.spec.ts): independent constants, cross-surface consistency, refusals, replay, ciphertext alteration, state retirement, unchanged-input preservation, Eve reveal gating, notebook correctness and fail-closed Challenge behavior. Counter snapshots wait for acquisition and read atomically; the before/after invariant remains strict. |
| 4.1c Prove the tests bite — mutation discipline | done | [tools/check-model-mutations.mjs](../tools/check-model-mutations.mjs), [tools/check-eve-mutations.mjs](../tools/check-eve-mutations.mjs), [tools/check-browser-mutations.mjs](../tools/check-browser-mutations.mjs), [tools/check-challenge-mutations.mjs](../tools/check-challenge-mutations.mjs): seventeen probes caught by named assertions, with successful builds and source/bundle restoration. |
| A lab that renders VERDICT MARKERS runs its mutations from a script | not applicable | [HANDOFF.md](HANDOFF.md): This lab does not use the data-verdict/data-claim marker framework. Its numerical, Eve, Challenge and browser mutations nevertheless run from the four real scripts above. |
| 4.1d Negative claims | done | [e2e/claims.spec.ts](../e2e/claims.spec.ts): two independent browser contexts reproduce public-seed output; flipping one ciphertext bit delivers altered plaintext while every existing check still passes. Removing the visible no-secrecy or no-integrity explanation fails its owning test. |
| 4.1e Two hazards that make a green run meaningless | done | [scripts/run-legacy-tests.mjs](../scripts/run-legacy-tests.mjs), [scripts/assert-test-count.mjs](../scripts/assert-test-count.mjs), [scripts/assert-browser-count.mjs](../scripts/assert-browser-count.mjs): exact original20 guard; empty, failed or skipped ordinary suites refused. No screenshot-baseline suppression. |
| 4.1f Where the browsers come from | done | [.github/workflows/deploy.yml](../.github/workflows/deploy.yml), [package-lock.json](../package-lock.json): Route A, installed Playwright downloads matching Chromium, no --with-deps; actual browser launch and scans passed. |
| 4.2 Author to these rules from the start | done | [index.html](../index.html), [src/styles.css](../src/styles.css), [e2e/gate.ts](../e2e/gate.ts): labels, focus, live statuses, contrast, accessible scrolling, invalid-input state and real-control scans. |
| 5. README standard | done | [README.md](../README.md): ordered required sections, actual model limits, numbered exhibits, local commands, generated reading/related blocks, counts and source map, performance, license and closing verse. |
| 6. Deploy — GitHub Pages via Actions | done | [.github/workflows/deploy.yml](../.github/workflows/deploy.yml), [scripts/live-check.mjs](../scripts/live-check.mjs): push/PR/dispatch full gate, publication after success, exact served commit and asset MIME/length/SHA-256 checks. Verified run linked above. |
| 6.1 Dependabot — grouped, gated, self-merging | done | [.github/dependabot.yml](../.github/dependabot.yml), [.github/workflows/deploy.yml](../.github/workflows/deploy.yml): grouped npm/Actions updates; auto-merge depends on the same complete build/browser/mutation gate. |
| 6.2 Deploy after an auto-merge | done | [.github/workflows/deploy.yml](../.github/workflows/deploy.yml): merge exit status controls dispatch; actions:write, workflow_dispatch and canonical explanatory comment present. |
| Pipeline for a new demo | not done | [catalog-registration-status.md](catalog-registration-status.md), [catalog-registration-evidence.json](catalog-registration-evidence.json): source/date/level/port/census preparation passed. The required full-scope report failed on 10 other existing labs, so teach-build refused and 15 partial candidates remain unpublished. Catalog and Counsel main refs were preserved. |
| What will judge this lab | not done | [catalog-registration-status.md](catalog-registration-status.md): own application gates passed, but full catalog acceptance is incomplete. The required metadata report failed (64 sites, 10 unrelated failures); downstream generation/checks did not run. No fleet-wide green claim is made. |
