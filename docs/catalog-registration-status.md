# Catalog registration status

**Blocked; no external repository branch or ref was updated by this work.** Quantum Link's standalone application acceptance is documented in [HANDOFF.md](HANDOFF.md). The catalog preparation below is an unaccepted partial candidate, not a completed registration.

Review date: **December 26, 2026 (America/New_York)**. Machine timestamps and artifact retention use UTC. The permanent machine-readable evidence is [catalog-registration-evidence.json](catalog-registration-evidence.json).

## Reviewed source and frozen bases

| Repository | Commit used |
|---|---|
| `systemslibrarian/crypto-lab-quantum-link` | `8802f068c12e13b9d57ee1e2be5a1e5202e2fe35` |
| `systemslibrarian/crypto-lab` | `c5406b540a0c7e1d2d9c784601bef3cdc8e020d6` |
| `systemslibrarian/crypto-counsel` | `27e5a0c23a288bfa2c489acc575b3ff2a066b163` |

The isolated runner checked out **277 repositories** and retained their exact commits in the original artifact's `fleet-snapshot.json`. It made local candidate changes only. Its workflow had read permissions and did not commit, push, update refs, or modify repository protection. The lab source pin above describes the candidate snapshot; it is not a claim that catalog metadata tracks the lab's subsequent documentation cleanup.

## What actually ran

| Operation | Result |
|---|---|
| Full declared repository checkout and real Node parsing of the helper | Passed |
| Canonical metadata dependency installation and Chromium installation | Passed |
| `catalog-evidence.js write --lab crypto-lab-quantum-link` | Passed |
| Canonical lab-date, difficulty-level, and port-registry writers | Passed |
| Port assertions: preserve all 270 original rows; add only the two reviewed missing rows | Passed |
| `dispatch-census.js write --lab crypto-lab-quantum-link` | Passed |
| `challenge-check.js --json docs/challenge-verification.json` | **Failed: 64 claimed-complete live sites checked; 10 required failures** |
| `catalog-sync.js` and `readme-sync.js` generation | Passed |
| `teach-build.js` generation | **Failed: requires a successful full-scope Challenge verification report** |

The live-site check inspected navigation, metadata, declared reading labels, and served asset identity. It did not run student programs or add Challenge mechanisms. A successful writer is not evidence that a later verification command passed.

The decisive generator refusal was:

> A successful full-scope docs/challenge-verification.json is required before publishing a completed owner.

### Ten required failures in existing fleet entries

These are the actual failed-run findings, preserved without repinning assets or editing those unrelated labs.

| Existing lab | Finding code | Observed failure |
|---|---|---|
| `rsa-educational` | `LIVE-BUILD` | Served asset differs from the reviewed build at cb0019cef29dc4015545100fb3491b83bbc1d536: https://systemslibrarian.github.io/crypto-lab-rsa-educational/rsa-educational-python-kit.zip |
| `oram-vault` | `LIVE-BUILD` | Served asset differs from the reviewed build at 12fcc4f7b9cbc1b83389d4102de939ec41b8298e: https://systemslibrarian.github.io/crypto-lab-oram-vault/oram-vault-python-kit.zip |
| `ot-gate` | `LIVE-BUILD` | Served asset differs from the reviewed build at be3cc31f67a6d89218b5566f951f6d7e48dfa6ec: https://systemslibrarian.github.io/crypto-lab-ot-gate/ot-gate-python-kit.zip |
| `pseudorandom-code` | `READING-PAPERS` | Visible entry labels/order differ from the pinned list. |
| `attribute-gate` | `LIVE-ASSET` | https://systemslibrarian.github.io/crypto-lab-attribute-gate/assets/index-2TakOeTc.js returned 404. |
| `dedup-vault` | `LIVE-ASSET` | https://systemslibrarian.github.io/crypto-lab-dedup-vault/assets/index-BMV73FNK.js returned 404. |
| `feistel-forge` | `READING-PAPERS` | Visible entry labels/order differ from the pinned list. |
| `format-ward` | `LIVE-ASSET` | https://systemslibrarian.github.io/crypto-lab-format-ward/assets/index-CuNSYSYM.js returned 404. |
| `ggh-trapdoor` | `LIVE-BUILD` | Served asset differs from the reviewed build at c324e70adb1a1817bbcd27bdd5b80e167a6adeec: https://systemslibrarian.github.io/crypto-lab-ggh-trapdoor/ggh-trapdoor-python-kit.zip |
| `hqc-timing` | `LIVE-BUILD` | Served asset differs from the reviewed build at f7aef3eb0819f70c0af22e08ccf19e102af1e25d: https://systemslibrarian.github.io/crypto-lab-hqc-timing/hqc-timing-python-kit.zip |

The canonical gate was kept intact. No partial catalog or counsel candidate was published.

## Work that did not run

Execution stopped at the required `teach-build.js` gate. Consequently:

- The later news, findability, LLM index, and knowledge-map generators did not run.
- Counsel registration preparation, overview/count generation, and validation did not run. There are **zero counsel candidate files**.
- The final check loop did not run: `fleet-sync`, `dispatch-comment-sync`, `dispatch-census check`, `readme-sync check`, `catalog-sync check`, `concept-sync`, `llms-sync`, `news-build check`, `findability check`, `knowledge-map-sync`, `teach-build check`, `level-sync check`, `lab-dates check`, `port-sync check`, `dispatch-sync`, `theme-sync`, `gate-sync`, `deploy-sync`, and `corpus-sync`.
- Targeted `catalog-evidence verify`, read-only protection census, canonical depth-audit export/test-invocation checks, and the final base-hash guard did not run.

These are **not-run** results, not passing or failing results. Earlier isolated parser checks of the lab's CI do not substitute for this unexecuted fleet verification.

## Reviewed candidate decisions

The historical, unpublished Quantum Link candidate predated Part 4 and recorded the then-absent Challenge. The current application now implements the Challenge at **Tier A**; no registry candidate or catalog ref was changed. The candidate retained intermediate difficulty and **reading in progress**. Three sources have verified Master Catalog matches: ETSI QKD 016 `CL30894`, the Cascade preprint `ARX-1407.3257v2`, and the NIST paper `TP421`. The IBM module, ETSI QKD 005, and the Tomamichel finite-key paper retain null catalog IDs because exact matches were not established. No catalog IDs or Master Catalog entries were invented.

The candidate card credits only BB84, One-time pad, and Toeplitz extractor, with E91 as a related reference. Cascade has a reviewed implementation anchor and visible explanatory chip; the current algorithm vocabulary has no Cascade term. The canonical reviewed dispositions exclude SHA-256/SHA-1 credits and SHA-256/SHA-1/SNOW 2.0 references discovered solely in build verification, Git-object handling, or temporary registration tooling.

The port writer discovered an existing unregistered Structure Lens port as well as Quantum Link. The reviewed candidate preserves all **270** original registry rows exactly and adds only:

| Repository | Port | Evidence |
|---|---|---|
| `crypto-lab-quantum-link` | 4800 | Lab's strict production-preview Playwright configuration |
| `crypto-lab-structure-lens` | 4692 | Its existing Playwright source blob `280703a195b3c4f5e626599311f4df82bf2e3bc2` |

The resulting 272-row candidate has no duplicate ports. Structure Lens received no card, Challenge, census, or application changes. The incidental port observation remains part of the unpublished candidate.

## Fifteen-file partial candidate manifest

All files below belong to `systemslibrarian/crypto-lab`; none were committed there by this work. These Git blob IDs identify the saved bytes, not accepted commits. Full SHA-256 values and original change statuses are in the evidence JSON.

| Candidate path | Bytes | Git blob ID |
|---|---:|---|
| `CATALOG.md` | 2,372,048 | `9ff4434646df0fe1e5b2e9a12365f34a8e9d8eed` |
| `LEVELS-REVIEW.md` | 49,294 | `727c683ef0c58c80f2dd419e9ba806ae4cab4f62` |
| `README.md` | 156,001 | `3bb5e4a51f2729502094fe07d13991a98744015f` |
| `concept-coverage.md` | 163,272 | `f73378e90fa57d94e57fa3d623b78e154e7205cb` |
| `docs/accuracy-findings.md` | 167,080 | `a6ca1a5ad948c3515deb49cd987b9927cba7699d` |
| `docs/challenge-coverage.md` | 132,672 | `ede59d7695f72d41486efeb7207308afa6928ad6` |
| `docs/challenge-verification.json` | 548,421 | `e70257bbcb58eab48362e63997f4604b530e97ec` |
| `index.html` | 1,321,398 | `55b6273be952b65101c18d72ec180cfa278df507` |
| `tools/catalog-reviewed.json` | 569,890 | `333ed1de4d1b3c819a914098e75feef991f56c3a` |
| `tools/challenge-check.js` | 51,724 | `a126b3cb1296e8f3acd421077b1f3e39dc232c45` |
| `tools/challenge-manifest.json` | 534,658 | `04a0b78f5bbbedb3afb8b6479904de950ec1f9a4` |
| `tools/dispatch-census.json` | 8,874 | `6c859faebe08f22054af541325997dd281d08029` |
| `tools/lab-dates.json` | 70,641 | `b1094726a7b325a01737cc7af457f722660b9a01` |
| `tools/lab-levels.json` | 61,818 | `25f1ba4a348c8f88e78ea43ed0e7d692940e4d2c` |
| `tools/playwright-ports.json` | 15,671 | `146daf80c0dbbd683eb4faacc330fac786a4619c` |

The complete artifact includes the true `crypto-lab.diff` produced against the frozen base. Its `crypto-counsel.diff` is empty. No apply-ready patch is asserted: remaining generators and verification did not finish, and external repository heads may have changed.

## Retained evidence and limits

- [Original failed preparation run 52038198711](https://github.com/systemslibrarian/crypto-lab-quantum-link/actions/runs/52038198711), job `160900545060`.
- [Complete original artifact 17947526820](https://github.com/systemslibrarian/crypto-lab-quantum-link/actions/runs/52038198711/artifacts/17947526820): candidate files, actual diff, manifest, fleet snapshot, source review, incidental-port evidence, and check logs.
- [Read-only artifact retrieval run 52039740796](https://github.com/systemslibrarian/crypto-lab-quantum-link/actions/runs/52039740796): recovered all 352 chunks for 15 files; each reader verified original byte counts and SHA-256. A successful retrieval does not make the original failed preparation pass.

The artifact ZIP is **1,663,759 bytes**, SHA-256 `920fb7d4c53361ffc8bc1b12f6936bae3882ffae3907be5b014afe8fd43b5bf5`. Its recorded expiry is **2027-01-10 01:40:48 UTC** (**January 9, 2027, 8:40:48 p.m. America/New_York**). This status and compact manifest remain in the repository after artifact expiry; the helper and preparation source remain in Git history. Full artifact bytes are subject to GitHub retention.

The earlier artifact `17947415144` from run `52037272318` is superseded and must not be used as this candidate. It stopped on an overly narrow one-port-addition assertion before the reviewed two-row discovery was accepted.

## Conditions for a future registration attempt

Resume from fresh catalog/counsel heads and the final application source, review the actual changes, and regenerate through the canonical writers. The ten existing fleet findings require their owners' verified resolution before a successful full-scope report can satisfy the catalog publication gate. Do not copy these partial generated files into main, reduce the checker denominator, or blindly change asset pins to obtain a green result. Complete the remaining checks and only then review a new integration candidate.
