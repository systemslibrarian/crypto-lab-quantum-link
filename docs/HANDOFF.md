# Quantum Link handoff

Prepared December 26, 2026 (America/New_York).

## Revision described

**Implementation commit:** [8984d9d3ca8fd6900a5dbb7c396b27ed01fdb2db](https://github.com/systemslibrarian/crypto-lab-quantum-link/commit/8984d9d3ca8fd6900a5dbb7c396b27ed01fdb2db).

The application source is the implementation revision above. Subsequent commits update the handoff and temporary catalog-verification tooling. GitHub Actions tests each pushed main revision; the served page's build-commit metadata and `deployment.json` identify the actual live release.

Repository: [systemslibrarian/crypto-lab-quantum-link](https://github.com/systemslibrarian/crypto-lab-quantum-link). Work is integrated on **main**, without branches. The original engine and all 20 original compatibility tests remain unchanged.

## Implemented scope

The accepted work is review sections **0, 2, 4, and question (c) of section 5**, including the subsequent explicit-quota and template requirements.

| Area | Implemented behavior and evidence |
|---|---|
| Template | Vite, strict TypeScript, #app, dark theme pin, standard top bar/hero/Why it matters, numbered exhibit strip, reading/related data, and exact scripture footer; `index.html`, `src/chrome.css`, `src/styles.css` |
| Guided flow | Six real stages, one visible initially; optional full notebook; settings before batch results; immediate photon/run actions |
| Manual photon | One selected event drives the bench and inspector. Manual examples preserve batch evidence. Both parties fit at narrow widths |
| Explicit protocol | Learner chooses n and minimum k before acquisition. The independent cap can stop acquisition but cannot change these quotas or a completed block's bound |
| Finite budget | Precommitted tolerance and disclosure allowance; separate key/test bases; calculated deviation and security costs; no output for every refusal condition |
| Reconciliation | Four passes, adaptive blocks, lookback, actual two-sided parity accounting, fixed-cap padding and cap-overrun refusal |
| Messages | Real UTF-8 XOR, independently calculated Bob decryption, fresh segment consumption, atomic oversized-message refusal, old-pad retirement on setting changes |
| Prediction | Cap-doubling question and specific feedback; larger-block forecast curve and exact table; correct explanations earn learning milestones |
| Verification | 20 preserved tests, 25 model tests, 2 bibliography tests, 28 browser cases, and 5 source mutation probes |
| Publishing | Full gate on push/PR/dispatch, grouped dependency updates, gated auto-merge, explicit post-merge deploy dispatch, served-asset verification |

The assumed-entropy slider, separate 32-bit tag and 32-bit margin are removed. Zero key is a correct protocol outcome with an explanation and a concrete next action. There is no raw-key fallback.

## Omitted by agreement

Sections **1, 3, and 6**, plus section 5 questions **(a) and (b)**, are omitted. There is no interception exhibit, photon-splitting/decoy exhibit, attack-scoring Challenge, or associated tests/mutations. There are no placeholder panels, future-feature buttons, or unsupported hero claims. Those omitted numerical claims were not verified.

## Ordinary channel boundary

`src/channel.ts` defines **PreparedPhoton**, a callable **PhotonChannel** interface, and **ChannelArrival**. The channel takes the prepared state, loss parameter and RNG; it returns the arriving state or loss. Bob's measurement and local classical readout flip remain in `measureAtBob`. The exact marker is `// [extension] channel`. This module contains ordinary transmission behavior only.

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

The authority is [Publish Quantum Link to Pages](https://github.com/systemslibrarian/crypto-lab-quantum-link/actions/workflows/deploy.yml). It requires all ordinary tests and all five mutation probes before publication. The explicit-quota candidate [d75db15](https://github.com/systemslibrarian/crypto-lab-quantum-link/commit/d75db15ecc65443b7301fb8ddea5a640eacd527e) passed the entire application gate and served-byte verification in [run 52036085242](https://github.com/systemslibrarian/crypto-lab-quantum-link/actions/runs/52036085242): 20 original tests, 26 then-current unit tests, 28 browser cases and all five mutations. The current application revision [48aef4a](https://github.com/systemslibrarian/crypto-lab-quantum-link/commit/48aef4a00bca73c9e83a07009af20ad6893f087b) then passed [run 52037272251](https://github.com/systemslibrarian/crypto-lab-quantum-link/actions/runs/52037272251): **20 legacy + 25 model + 2 reading + 28 browser = 75 tests**, no skips, all five mutations caught, and exact live commit/asset verification. It includes the target-range regression and explicit non-DOI citation wording.

The negative-claim test independently repeats successful extraction and delivery in two browser contexts from the public settings and replay seed, then requires the visible statement that these reproducible bits have no real secrecy. Removing that statement must fail the owning test.

Mutations remove the sampling penalty, remove the parity subtraction, reduce text contrast, remove the public-seed limitation, and remove the unchanged-input guard. Each must build, change emitted JavaScript/CSS, fail a named assertion, restore source, and reproduce the original build. Empty/skipped ordinary suites are rejected. The tests also cover invalid targets, cap stops, wrong confirmation, exhausted pads, and stale-key retirement.

After publication, `scripts/live-check.mjs` checks the served commit and deployment manifest, then MIME, length and SHA-256 for every emitted JavaScript/CSS asset. Local execution was unavailable; real Node, TypeScript, Vitest and Chromium evidence comes from GitHub Actions.

## Bibliography and catalog evidence

All six reference records remain. Crossref verified the three DOI records. Three sources match actual Master Catalog identifiers: **ARX-1407.3257v2**, **TP421**, and **CL30894**; the other records retain null IDs with precise search notes rather than invented matches. Source metadata contains no private Drive links. The complete review-sheet searches found no Quantum Link entries.

Catalog registration is being prepared using the hub's canonical generators in a read-only, isolated full-fleet Actions job. The temporary preparation workflow makes no commits, pushes or ref changes. Root reviews its candidate files before any compare-and-swap update. Generated port/dispatch registries must not be hand-edited. The current application uses port **4800**, strict binding and a served-lab identity assertion. External registry and fleet completion are reported explicitly in the template table until their actual evidence exists.

## Current master-template compliance

The current main-branch `audits/_MASTER-TEMPLATE.md` was reread for this addition: blob **8ee23f251d807613aa8b31627ddf071ab3cad2ce**. The table includes every section heading outside code fences, except the document's H1 title. “Done” identifies implementation/evidence; acceptance and external integration rows remain “not done” until their real checks pass. The omitted Challenge is the owner's explicit exception.

| Current template heading | Status | File proof and exact remaining work |
|---|---|---|
| How to use this template with a coding AI | done | Current template read and matched by immutable blob SHA below; accepted scope is recorded in this handoff. |
| Step 1 — Fill in the demo brief | done | [brief.md](../brief.md) records the lab identity, purpose, invariants, architecture, visual semantics, scope and edge cases. |
| Step 2 — Give the AI this kickoff prompt | not applicable | An instruction for starting a new lab. This existing-repository upgrade follows the current requirements directly. |
| Standardizing an existing demo instead | done | Owner explicitly authorized the finite-key correction as well as presentation and CI. [README.md](../README.md) and this handoff record that expanded scope. |
| 0. Principles (non-negotiable) | not done | Browser-only implementation and explicit model limitations are present in [index.html](../index.html), [src/main.ts](../src/main.ts) and [README.md](../README.md). Aggregate completion still depends on a clean complete browser gate. |
| 1. Build a new demo | done | [package.json](../package.json), [tsconfig.json](../tsconfig.json), [vite.config.ts](../vite.config.ts), [src/channel.ts](../src/channel.ts), [src/engine.ts](../src/engine.ts), [src/types.ts](../src/types.ts). The earlier candidate passed the strict build, 20 preserved tests, 22 then-current model tests, and two numerical probes. This revision adds explicit quotas and two bibliography tests; the complete rerun is required. #app and :root --accent are present. The ordinary channel extension seam is explicitly marked. |
| 2. Teach — the pedagogy standard | done | [index.html](../index.html) and [src/main.ts](../src/main.ts) provide the manual measurement sequence, six-stage guided path, public/private evidence distinction, adjustable normal noise/loss, finite-budget visualization, signal-doubling prediction, genuine message round trip and refusal paths. The owner-authorized omission of attack exercises is recorded separately. |
| 2.1 Challenge panel | not applicable | The owner authorized omitting the attack-scoring Challenge. No empty Challenge, disabled teaser, or future-feature placeholder is present. Catalog registration must record the lab's actual no-Challenge/Tier C status. |
| 2.2 Further reading | done | [src/reading.json](../src/reading.json), [src/related.json](../src/related.json), [scripts/reading-sync.mjs](../scripts/reading-sync.mjs), [docs/accuracy-findings.md](../docs/accuracy-findings.md); six preserved/verified references, Crossref dates, supported exhibit IDs, generated README/page, and browser DOI-order checks exist. Three records match verified Master Catalog IDs; other lookups and review-sheet checks are recorded with their actual search scope. [src/reading.test.ts](../src/reading.test.ts) pins bibliography and exhibit wiring. |
| 2.3 Rollout batch cadence | not applicable | The owner requested staged pushes for one existing lab, rather than a ten-lab rollout. Bibliography, accuracy, and catalog completion remain separate obligations; this exemption does not waive them. |
| 3. Look — the visual standard | done | [index.html](../index.html), [src/chrome.css](../src/chrome.css), [src/styles.css](../src/styles.css) implement the fleet structure. Current first-screen and 320px layout cases passed; final complete-state accessibility evidence is still required under §4. |
| 3.0 Top bar (apply FIRST) | done | [index.html](../index.html) and [src/chrome.css](../src/chrome.css): header copied from Clock Arithmetic and adapted, skip link to #app, one banner, repository link, dark theme and accent. |
| 3.1 The hero (standardized — the recognizable name, one size fleet-wide) | done | [index.html](../index.html) and [src/styles.css](../src/styles.css): one short-name H1, separate subtitle/description/Why it matters, capped 2.7rem title and mobile flex-basis reset. |
| 3.2 Theme contract (anti-flash) | done | [index.html](../index.html): literal data-theme=dark and pre-style inline pin; only the theme storage key is written. [src/styles.css](../src/styles.css) supplies the dark palette. There is no theme toggle or CSP requiring an inline-script hash. |
| 3.1a The page order and the exhibit strip | done | [index.html](../index.html): top bar → hero → six numbered tabs → exhibits → reading → related → verse. [src/styles.css](../src/styles.css) uses six desktop cells and two phone columns; [src/main.ts](../src/main.ts) implements keyboard tab navigation and current-stage state. |
| 3.3 The end of the page: Further reading, Related demos, scripture footer | done | [src/reading.json](../src/reading.json), [src/related.json](../src/related.json) and the byte-identical [scripts/reading-sync.mjs](../scripts/reading-sync.mjs) generate page and README blocks. Actual reading:check passed. The exact verse appears once as the page's last visible element. |
| 3.4 Page <head> & favicon | done | [index.html](../index.html): expected document title, single description, lang/charset/viewport, inline data-URI favicon and project-base module entry. |
| 4. Accessibility (WCAG 2.1 AA — gated in CI) | not done | [e2e/a11y.spec.ts](../e2e/a11y.spec.ts) and [.github/workflows/deploy.yml](../.github/workflows/deploy.yml) enforce complete production-browser testing before deployment. At this snapshot the browser drive fails at disclosure opening, so a zero-violation claim is not yet established. |
| 4.1 Wiring the gate | not done | [e2e/gate.ts](../e2e/gate.ts), [e2e/identity.ts](../e2e/identity.ts), [e2e/contrast.ts](../e2e/contrast.ts), [e2e/nontext.ts](../e2e/nontext.ts), [e2e/nontext-baseline.ts](../e2e/nontext-baseline.ts), [playwright.config.ts](../playwright.config.ts) and [package.json](../package.json) are wired. Production rebuild, strict port 4800, no server reuse, all-suite invocation, LICENSE and ignores are present. The full browser drive must pass and port 4800 must be generated into the catalog registry. |
| 4.1a The gate's SETUP asserts structure, never product copy | done | [e2e/gate.ts](../e2e/gate.ts) boot checks identity, tab/control structure, visibility and theme. Product sentences and numerical expectations are owned by [e2e/claims.spec.ts](../e2e/claims.spec.ts), not shared setup. |
| 4.1b e2e/claims.spec.ts — the claims suite | not done | [e2e/claims.spec.ts](../e2e/claims.spec.ts) checks independent numerical fixtures, cross-surface consistency, refusals, stale-state retirement, unchanged-input preservation and hidden panels. Several cases are blocked by the shared disclosure helper at this snapshot; a completed run remains required. |
| 4.1c Prove the tests bite — mutation discipline | not done | [tools/check-model-mutations.mjs](../tools/check-model-mutations.mjs) passed both numerical probes in actual Actions. [tools/check-browser-mutations.mjs](../tools/check-browser-mutations.mjs) specifies three concrete browser probes, successful builds, source/bundle changes, owning-test failures and restoration. Browser probes were not reached because the ordinary browser gate failed. |
| A lab that renders VERDICT MARKERS runs its mutations from a script | not applicable | This revision renders no data-verdict/data-claim marker framework. Nevertheless both source-mutation runners are real scripts and emit observed reports; their successful execution is tracked in §4.1c. |
| 4.1d Negative claims — test what the cryptography does NOT buy | not done | [e2e/claims.spec.ts](../e2e/claims.spec.ts) drives two successful extraction/message fixtures in independent browser contexts, verifies identical public-seed replay, and requires the visible public-seed limitation. [tools/check-browser-mutations.mjs](../tools/check-browser-mutations.mjs) removes that specific limitation and requires its owning assertion to fail. The disclosure helper must be fixed and the browser probe executed. |
| 4.1e Two hazards that make a green run meaningless | done | [scripts/run-legacy-tests.mjs](../scripts/run-legacy-tests.mjs) requires exactly 20 legacy tests; [scripts/assert-test-count.mjs](../scripts/assert-test-count.mjs) and [scripts/assert-browser-count.mjs](../scripts/assert-browser-count.mjs) reject empty, failed or skipped ordinary suites. There are no platform-specific screenshot baselines to update. |
| 4.1f Where the browsers come from | done | [.github/workflows/deploy.yml](../.github/workflows/deploy.yml) uses Route A: the installed Playwright downloads its own Chromium, without --with-deps. [package.json](../package.json) and genuine npm-generated [package-lock.json](../package-lock.json) pin the matching dependency. Actual browser launch succeeded. |
| 4.2 Author to these rules from the start | not done | [src/styles.css](../src/styles.css), [index.html](../index.html) and [e2e/gate.ts](../e2e/gate.ts) implement focus, labels, longhand page background, dedicated accent ink, scroll-region naming/focus, live statuses and real-control scanning. Complete desktop/mobile scans remain blocked at the current disclosure helper failure. |
| 5. README standard | done | [README.md](../README.md) includes the required ordered sections, explicit limits, numbered exhibits, local commands, generated sources/related demos, test-file/count explanation, performance, license and exact closing verse. |
| 6. Deploy — GitHub Pages via Actions (a11y-gated) | not done | [.github/workflows/deploy.yml](../.github/workflows/deploy.yml) has push/PR/dispatch triggers, a shared complete gate, non-PR publication and ref-scoped concurrency. [scripts/live-check.mjs](../scripts/live-check.mjs) validates commit, MIME, length and SHA-256 of served assets. Deployment was correctly skipped after the current browser failure; the final revision has not yet been verified live. |
| 6.1 Dependabot — grouped, gated, self-merging | done | [.github/dependabot.yml](../.github/dependabot.yml) groups npm and Actions updates. [.github/workflows/deploy.yml](../.github/workflows/deploy.yml) makes dependency auto-merge depend on the same full build/browser/mutation job as publication, with no bypass. |
| 6.2 Deploy after an auto-merge | done | [.github/workflows/deploy.yml](../.github/workflows/deploy.yml) reads the merge command's exit status, requires actions:write, dispatches deploy.yml on main, and accepts workflow_dispatch. It preserves the fleet's explanatory comment and does not re-query PR merge state. |
| Pipeline for a new demo | not done | The application-side implementation is present. Remaining work at this snapshot: final green browser/mutation/live verification; catalog card and source/level/date pins; generated port and dispatch registries; teaching/coverage views and crypto-counsel corpus. No catalog files have yet been changed. |
| What will judge this lab | not done | Lab CI is implemented, but catalog fleet/theme/gate/dispatch/deploy/port/source-evidence/test-invocation/corpus checks have not been executed against a complete current clone denominator. A correct isolated lab gate does not substitute for those external checks. |

