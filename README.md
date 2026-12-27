# Quantum Link

## BB84: from photons to a message

An original, browser-based teaching lab for [Crypto Lab](https://crypto-lab.systemslibrarian.dev/).

The visitor starts with a mission: generate enough shared teaching key material to deliver a message. The first release concentrates on **BB84**, measurement probabilities, normal channel noise, sampling uncertainty, explicit public discussion, and key consumption.

## What you can do

- Choose Alice's bit and basis and Bob's basis in a five-step single-photon walkthrough.
- Replay a batch using the same seed and settings.
- Adjust 256–2,048 pulses, independent signal loss, ordinary readout noise, and the fraction disclosed for comparison.
- Follow the selected event in an optical schematic and a filterable instructor ledger.
- Inspect the public transcript separately from the simulated private records.
- Compare expected readout noise with observed sample QBER and approximate 95% Wilson intervals.
- Run 20 reproducible batches, save two runs for comparison, and download a local JSON report with your conclusion.
- Reconcile the retained strings with a four-pass Cascade teaching variant and inspect actual public parity queries.
- Apply a separately seeded Toeplitz exercise within an explicitly assumed entropy allowance.
- Encrypt a UTF-8 message with unused pad bits and independently decrypt its ciphertext using Bob's extracted bits.
- Observe atomic refusal when the available pad cannot cover a message. A source block can credit the inventory only once per run.

The application opens with an unrun experiment. There are no successful measurements, key outputs, or security verdicts manufactured on page load.

## Run locally

A current Node.js release is sufficient for the application and engine tests. CI uses Node 24.

~~~sh
git clone https://github.com/systemslibrarian/crypto-lab-quantum-link.git
cd crypto-lab-quantum-link
npm run dev
~~~

Open **http://127.0.0.1:4173**. The local server binds to the loopback interface and serves only the five application assets.

The browser application has no runtime dependencies, accounts, server-side storage, external scripts, or external fonts. Its HTML, CSS and ES modules can be served by any ordinary static host. A server is needed for reliable ES-module loading; double-clicking the HTML file is not the supported launch method.

## Tests

The engine suite needs no installed packages:

~~~sh
npm test
~~~

For Chromium interaction tests and screenshots:

~~~sh
npm install
npx playwright install chromium
npm run test:browser
~~~

The browser test dependency is pinned in package.json. GitHub Actions runs both suites on pushes and pull requests, installs Chromium, and retains the browser report and screenshots. Tests have no retries that would hide a first-run failure.

Coverage includes ideal basis behavior, sampling removal, deterministic replay, noise statistics, missing observations, parity accounting, finite-pass reconciliation failures, zero entropy output, independent endpoint decryption, Unicode byte accounting, key exhaustion, replay/reset behavior, mobile layout, accessible control names, repeated experiments, and report contents.

## The model

### Classical simulation and replay

This is classical software. It sends no quantum signals, establishes no remote identities, and certifies no practical QKD link.

The replay seed is public. It determines the simulation's random choices, including its teaching keys. Those keys are therefore **not secret** and must not protect real data. Starting the same experiment with the same seed intentionally recreates the same teaching run; the one-time inventory rule applies within that run.

The manual experiment uses ideal preparation and measurement. Batch noise is explicitly an independent flip of Bob's classical readout bit, not a calibrated phase-drift or device model. Signal loss is independent of the selected bit and bases.

For matching bases without noise, Bob obtains Alice's bit. For incompatible bases, either result has probability one half. With equally likely basis choices, approximately half of detected signals are eligible for sifting.

### Sampling and uncertainty

A uniformly selected subset of compatible detections is disclosed and removed from both candidate strings. Observed QBER is the number of mismatches divided by the number of disclosed comparisons. With no comparisons it is null, not zero.

The configured noise probability is shown as an expectation separately from measured results. Repeated batches use distinct, reproducible seed streams.

Wilson intervals illustrate approximate sampling uncertainty for an independent-error model. They are **not** finite-key secrecy bounds, a diagnosis of an error's cause, or a security certificate. No universal 11% security switch is used.

### Public discussion

Classical-channel authentication is an explicit assumption, not an implemented service. Bases, detection positions, disclosed comparison bits, parity discussion, confirmation data, extraction seeds, and ciphertext have public roles in the illustration.

The instructor ledger can display private simulated data for teaching. It is not presented as information that the real protocol would publish. The separate public transcript describes the distinction.

### Reconciliation

The Cascade teaching variant uses four shuffled passes, growing blocks, parity comparisons, binary searches, and lookback to earlier blocks. It conservatively counts both publicly announced parity values: two bits per query. Its algorithm locates discrepancies using parity, not a hidden comparison oracle.

The simulator computes the residual discrepancy count afterward for explanatory feedback. Four passes can leave unresolved patterns. A separate 32-bit universal-hash agreement tag is checked before an output is allowed. The familiar collision bound assumes independent uniform seed bits; a publicly seeded browser replay is an illustration, not a security claim.

Changing the assumed entropy allowance before a successful extraction reuses the same confirmation seed and tag. It does not silently disclose fresh tags while accounting for only one.

### Assumed extraction budget

The visitor supplies an **assumed pre-disclosure entropy allowance**. The application does not estimate that allowance from QBER.

The maximum teaching output is:

~~~text
max(0, floor(assumed allowance)
       - public parity bits
       - 32 confirmation-tag bits
       - 32 teaching-margin bits)
~~~

An agreement-tag mismatch releases no output. A nonpositive allowance releases no output. There is no fallback to copying raw or reconciled bits.

Alice and Bob apply the same separately chosen Toeplitz seed to their own reconciled strings. Confirmation and extraction use separate portions of the deterministic teaching random stream. The page states the assumptions and never presents this budget as a complete finite-key proof.

### Message delivery

TextEncoder determines the actual UTF-8 byte count. GOD IS LOVE is 11 bytes, requiring 88 pad bits for the message payload. The one-time pad is applied to bytes; ciphertext is displayed in hexadecimal.

Bob's text is calculated by decrypting the ciphertext with Bob's independently extracted corresponding segment and decoding the resulting bytes. It is not copied from Alice's input.

An insufficient-key request changes neither the pad cursor nor the existing delivery. Successful extraction is locked for that source block, so repeated clicks cannot replenish a consumed inventory. Starting a new run clears previous delivery and inventory state.

OTP encryption alone does not authenticate the message. This lab implements no authenticated network messenger.

## Experiment reports

Download lab report produces quantum-link-experiment.json locally. It records:

- model/version, replay seed, settings and counts;
- the disclosed sample, observations and interval;
- reconciliation disclosures and assumed extraction allowance;
- key consumption totals;
- repeated-run summaries, saved comparisons, and the visitor's conclusion;
- the model's limitations.

Reports exclude raw key arrays, ciphertext, and message text. No report or message is uploaded by the application. Because a replay seed recreates the simulation, the report is reproducibility material, not secret-key storage.

## Files

| File | Purpose |
| --- | --- |
| index.html | Accessible teaching interface, references and glossary |
| style.css | Responsive Crypto Lab presentation |
| app.mjs | Walkthrough, statistics, report and message interaction |
| engine.mjs | BB84, sampling, reconciliation, extraction and OTP functions |
| engine.test.mjs | Independent functional/statistical checks |
| tests/browser.spec.mjs | Chromium workflows and screenshots |
| dev-server.mjs | Local static preview server |
| .github/workflows/check.yml | Engine and browser CI |
| .github/workflows/deploy.yml | Manual GitHub Pages deployment |

## Hosting

The repository includes a manual **Publish Quantum Link to Pages** workflow. To use GitHub Pages, select GitHub Actions as the repository's Pages source, then run that workflow. The deployment packages only the static application assets.

Saving source and passing checks do not themselves publish a live site. The workflow is manual so that deployment is a distinct action.

## Sources and inspiration

Primary references:

- [IBM Quantum Learning — Quantum key distribution](https://quantum.cloud.ibm.com/learning/en/modules/computer-science/quantum-key-distribution): state preparation and measurement.
- [ETSI GS QKD 005 — Security Proofs](https://www.etsi.org/deliver/etsi_gs/QKD/001_099/005/01.01.01_60/gs_QKD005v010101p.pdf): sifting, reconciliation, confirmation, privacy amplification and assumptions.
- [ETSI GS QKD 016 — Pair of Prepare and Measure Quantum Key Distribution Modules](https://www.etsi.org/deliver/etsi_gs/QKD/001_099/016/02.01.01_60/gs_QKD016v020101p.pdf): authenticated classical discussion and key-establishment requirements.
- [NIST — High Speed Quantum Key Distribution System Supports One-Time Pad Encryption of Real-Time Video](https://www.nist.gov/publications/high-speed-quantum-key-distribution-system-supports-one-time-pad-encryption-real-time): one pad bit per data bit.

Concept inspiration: [valleyofblackpanther/QKDSimulator](https://github.com/valleyofblackpanther/QKDSimulator) and [Sheng254/QKDSimulator](https://github.com/Sheng254/QKDSimulator). Quantum Link uses an original interface and implementation.

Related Crypto Lab lessons: [BB84](https://systemslibrarian.github.io/crypto-lab-bb84/), [E91](https://systemslibrarian.github.io/crypto-lab-e91/), and [Quantum Entropy](https://systemslibrarian.github.io/crypto-lab-quantum-entropy/).

## Author and license

Paul “The Cipher Librarian” Clark · [Crypto Lab](https://crypto-lab.systemslibrarian.dev/)

To God be the Glory.

MIT License. See LICENSE.
