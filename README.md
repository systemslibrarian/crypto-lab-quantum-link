# Quantum Link

**From photons to a message.** A browser teaching lab for Crypto Lab.

This repository is being built around three normal-operation quantum key distribution models: BB84 preparation and measurement, B92 conclusive measurements, and E91 entangled-pair correlations. The experience follows a batch through sifting, a disclosed error sample, a Cascade reconciliation exercise, an explicitly assumed extraction budget, and consumption of a simulated one-time pad.

## Teaching model

Everything runs locally in the browser. There are no real quantum signals or remote correspondents. Channel loss and ordinary measurement noise are model inputs. Public-channel authentication is an explicit assumption, not an implemented network service. The model does not certify a real QKD link or derive a finite-key security guarantee.

The privacy-amplification exercise will label its entropy allowance as an assumption. Message encryption will consume fresh simulated pad bits and refuse messages that exceed the remaining balance. One-time-pad confidentiality and message authentication are separate topics.

## References

- [IBM Quantum Learning: Quantum key distribution](https://quantum.cloud.ibm.com/learning/en/modules/computer-science/quantum-key-distribution)
- [ETSI GS QKD 005: Security Proofs](https://www.etsi.org/deliver/etsi_gs/QKD/001_099/005/01.01.01_60/gs_QKD005v010101p.pdf)
- [ETSI GS QKD 016: Prepare and Measure QKD Modules](https://www.etsi.org/deliver/etsi_gs/QKD/001_099/016/02.01.01_60/gs_QKD016v020101p.pdf)
- [NIST: QKD and one-time-pad video encryption](https://www.nist.gov/publications/high-speed-quantum-key-distribution-system-supports-one-time-pad-encryption-real-time)

Part of [Crypto Lab](https://crypto-lab.systemslibrarian.dev/).
