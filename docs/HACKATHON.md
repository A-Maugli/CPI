# Hackathon delivery plan

**Submission deadline:** 2026-12-09 23:59 UTC (2026-12-10 00:59 CET / Europe/Budapest).

## MVP acceptance criteria

Recorded status as of December 5, 2026; unchecked items require evidence or remain open. The deadline above is from the existing project brief, not independently reverified in this review.

- [x] Public repository with specification, setup, license, security notes
- [x] Two real Concordium Testnet `RegisterData` transactions from the same account
- [ ] Third comparison transaction from a different account as a negative test
- [x] CLI/API verifier reads TX IDs and returns sender, block time, type, status, payload
- [ ] Verification rejects mismatched exact sender address (alias handling deferred), network, payload, non-finalized transaction, wrong Bob-generated challenge, and TX2 not later than the authentic Proton notification time
- [x] Registration of CPI Verifier Agent in Concordium Testnet Agent Registry
- [x] Published Agent Card, valid badge, verified via MCP
- [x] Deterministic evidence report plus clear warning about key compromise and lack of identity guarantee
- [x] Local demonstration of matching and nonmatching recovery evidence using simulated notification times (P4); not a real Proton recovery or proof of fraud detection in general.
- [x] Public CCDExplorer links for Testnet TXs and agent registration
- [ ] Demo video <= 3 minutes
- [ ] Mainnet production path with privacy and operational safeguards

## Suggested sequence

1. **Freeze transaction data format and Bob-generated challenge process** — critical design dependency.
2. **Implement read-only verifier and automated negative tests.**
3. **Perform Testnet TX1/TX2 and validate observed SDK data.**
4. **Register CPI verifier as an agent; publish and verify badge.**
5. **Add simple MCP wrapper / demo UI if time permits.**
6. **Record short demo, finalize README and submit.**

## Optional stretch goals

- On-chain revocation linked to TX1 (post-v1)
- Signed, portable JSON evidence certificate
- Verification report exchange between two A2A agents
- x402 payment for an optional verification service, only if time permits

## Production path

- Mainnet transaction fees and persistent indexing
- Authentication, rate limits, privacy and retention policy
- Explicit consent by both Alice and Bob
- Contact challenge binding and replay prevention
- Account key rotation, credential changes and alias semantics
- Monitoring, secure deployments, verifiable agent ownership
- Independent security assessment before handling real recovery decisions

## What the hackathon requires (from organizers' supplied brief)

- A working **Testnet** project that meaningfully uses at least one Concordium component.
- Public repository, project description, video up to 3 minutes, CCDExplorer link and Mainnet roadmap.
- The judging brief emphasizes depth of Concordium integration and credible production potential.

P7 public acceptance passed. The hosted demo passed 51/51 developer automated tests, emulator acceptance and 20/20 revised public acceptance criteria. [Try the public demo](https://cpi-recovery-verifier.web.app/demo/). See [Integration test report](INTEGRATION_TEST_REPORT.md). The original cross-seed identity research is described in [RESEARCH_VISION.md](RESEARCH_VISION.md).
