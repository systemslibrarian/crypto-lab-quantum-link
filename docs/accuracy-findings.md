# Accuracy findings and model decisions

This records the scientific source map, the implemented conventions and independent numerical checks. The application is a reproducible classical teaching model. Its public replay seed prevents real secrecy.

## Verified source map

**Marco Tomamichel, Charles Ci Wen Lim, Nicolas Gisin and Renato Renner, “Tight finite-key analysis for quantum cryptography,” Nature Communications 3(1), article 634 (17 January 2012), doi:[10.1038/ncomms1631](https://doi.org/10.1038/ncomms1631).** Read [the author manuscript](https://arxiv.org/pdf/1103.4130), Table I, Equation (2), the device model and Supplementary Note 1.

The paper fixes key and test quotas, an error tolerance and a maximum reconciliation disclosure before acquisition. It uses one basis for key material and the other for testing, continuing until both quotas are met. Parameter estimation tests all available test-basis matches, whose count is at least the declared minimum. The observed error fraction decides whether the committed tolerance was exceeded; it does not replace that tolerance in the bound.

The entropy function in Supplementary Note 1, footnote 1, is clipped to one above one half. Confirmation uses a universal hash with ceiling(log2(1/epsilon_cor)) output bits. Equation (2)'s logarithmic cost already covers confirmation. Its assumptions include appropriate source preparation, basis-independent detection and memoryless measurement behavior.

**Cascade source:** Jesus Martinez-Mateo, Christoph Pacher, Momtchil Peev, Alex Ciurana and Vicente Martin, “Demystifying the information reconciliation protocol cascade,” Quantum Information and Computation 15(5&6), 453–477 (April 2015), doi:[10.26421/qic15.5-6-6](https://doi.org/10.26421/qic15.5-6-6). Read [the author manuscript](https://arxiv.org/pdf/1407.3257), Table 1 and Section 3.1. These specify an initial block approximately 0.73/Q, rounded upward, followed by doubling across four passes, parity comparisons and lookback. Section 2 supplies the conditional-entropy reference for reconciliation efficiency.

Citation names, publication dates and DOI records were verified against Crossref. The Cascade volume and issue are supplied by its arXiv journal reference because the Crossref record omits them.

## Applicability and public-transcript check

This is a numerical bound exercise, not a security proof for the software implementation. [ETSI GS QKD 005, Section 4.7.7](https://www.etsi.org/deliver/etsi_gs/QKD/001_099/005/01.01.01_60/gs_QKD005v010101p.pdf) cautions against substituting two-way reconciliation into a one-way-only proof or omitting public feedback and location information. The cited finite-key result instead uses a maximum classical disclosure and a chain rule for the full classical information register; it does not state a one-way restriction in Table I.

For this specific simulation, an independent test interprets the query schedule from public n, initial block size, pass count, permutation seed and the ordered parity payload. It reproduces block and sub-block indices, correction locations, parity consumption, and normal or cap-limited stopping without receiving either private bit string. Successful payloads include fixed padding. This verifies the functional transcript representation used by the calculator; it establishes no physical security, randomness independence, channel authentication or timing guarantee.

## Implementation choices

These choices belong to this application; they are not additional claims made by the finite-key paper.

- A selected **signal cap** limits acquisition. Before drawing any events, the model sets equal Z-key and X-test targets to floor(0.9 × cap × (1 − configured loss) / 4). The 90% allocation is a planning reserve. It does not guarantee quota completion.
- Acquisition stops when both targets are reached. If the cap is reached first, the run refuses key release. All test-basis matches are disclosed; a random subset of the key-basis matches supplies exactly the committed key quota. Surplus key-basis matches are discarded.
- The fixed public-disclosure cap is min(n, ceiling(2 × n × h(Qtol) + 16)). This is a deliberately conservative planning convention, not an optimized Cascade leakage formula.
- Reconciliation uses the **observed X-test QBER** to select its first block: ceiling(0.73/Q), clipped to the string length. Zero observed errors uses one full-length initial block.
- Both parties' public parity bits are counted. Repeated or dependent parities are counted again. This measures transmitted bits conservatively; it does not assert that each bit conveys independent information.
- Successful public parity payloads are actually padded with zeros to the committed cap. The finite bound charges that cap. An overrun aborts before another parity is announced. The page separately shows actual parity bits, padding and charged disclosure.
- The Wilson interval describes the independent-error exercise. It is not substituted for the finite-block statistical penalty.
- The default correctness and secrecy parameters are each 1e-6. Their sum is 2e-6. The confirmation tag is 20 bits; the total logarithmic cost is approximately 60.794705708 bits, with no second tag subtraction.
- Trace display is limited to 400 rows and 128 indices per row. Counts and public parity payloads remain complete. Packed GF(2) Toeplitz multiplication implements the same matrix as the scalar reference.

## Independently evaluated numerical fixtures

The first two rows directly evaluate the stated bound with q = 1, Qtol = 0.02 and epsilon_sec = epsilon_cor = 1e-6.

| n | k | Charged disclosure | Statistical penalty mu | Unrounded bound | Output bits |
|---:|---:|---:|---:|---:|---:|
| 1,000 | 1,000 | 200 | 0.17445347072502312 | 28.50993128480991 | 28 |
| 10,000 | 10,000 | 2,000 | 0.0551422253805123 | 4,090.937009155794 | 4,090 |

The following are **planning forecasts**, conditional on acquisition, estimation, reconciliation and confirmation succeeding. Noise is 1%, tolerance is 2%, loss is 10%, and both epsilon parameters are 1e-6.

| Signal cap | Fixed n = k | Disclosure cap | Forecast output |
|---:|---:|---:|---:|
| 1,024 | 207 | 75 | 0 |
| 2,048 | 414 | 134 | 0 |
| 3,800 | 769 | 234 | 0 |
| 8,192 | 1,658 | 486 | 77 |
| 16,384 | 3,317 | 955 | 586 |
| 32,768 | 6,635 | 1,893 | 1,836 |

An ideal-channel browser fixture with a 32,768 cap has n = k = 7,372, a disclosure cap of 2,102 and a 2,135-bit output. Delivering the 11 UTF-8 bytes of “GOD IS LOVE” consumes 88 bits and leaves 2,047 bits.

### The reviewer's “about 3,800 signals”

That estimate is reasonable under a different forecast convention. With 10% loss, 50/50 bases, mean counts n = k = floor(0.9 × signals / 4), tolerance 1%, and idealized leakage ceiling(1.2 × n × h(0.01)), the first integer forecast yielding 88 bits is 3,707 signals when each epsilon is 1e-6. At 3,800 signals, that forecast gives 96 bits.

If 1e-6 instead means the combined security parameter, divided equally between secrecy and correctness, the first such forecast is 3,832 signals. Neither figure guarantees sufficient observations or successful reconciliation in a particular run. Setting the abort tolerance equal to the configured mean noise also allows many runs to abort. This lab uses an acquisition reserve, a 2% preselected tolerance and a conservative two-sided disclosure cap, so its first supported larger recommendation for the default message is 16,384.

## Reproducible default acquisition

With the preserved seed convention FNV-1a("quantum-link-1:batch"), the default 1,024-cap run obtains 200 Z-key candidates against a target of 207, and 245 X tests. It therefore reports insufficient acquisition statistics. The planned finite output was already zero. This outcome is kept rather than tuning the seed until the first screen succeeds.

## Code and verification map

| File | Responsibility |
|---|---|
| `src/channel.ts` | Ideal preparation; ordinary transmission and loss; Bob measurement and separate readout error |
| `src/engine.ts` | Precommitment, acquisition, estimation, bounded reconciliation, finite bound, confirmation, packed extraction and forecasts |
| `src/types.ts` | Public typed interfaces for the ordinary protocol model |
| `engine.mjs`, `engine.test.mjs` | Unchanged original engine and its 20 compatibility tests |
| `src/engine.test.ts` | 22 finite-model, channel, refusal, independent numerical and scalar-equivalence tests |
| `tools/check-model-mutations.mjs` | Two source mutations: remove mu; remove public-disclosure subtraction |

A model mutation counts as detected only if the named independent numerical fixture executes and fails. A syntax error, build failure or missing test report does not count. The mutation runner restores the original source in a finally block.
