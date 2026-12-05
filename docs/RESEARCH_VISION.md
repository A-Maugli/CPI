# CPI — Original research vision and current boundaries

## Original proposal (November 22, 2026)

CPI proposed secure storage of Concordium wallet recovery data using Proton Mail and Proton Pass, and use of Proton recovery mechanisms and Concordium verified identity to restore access after loss of the wallet seed, wallet password, identity object and Proton account password. This is a research objective, not implemented functionality. CPI v1 neither stores wallet recovery secrets nor reconstructs a seed from KYC data.

## Cross-seed identity research

The proposed recovery scenario enrolls an identity issued for one seed and later asks whether an independently issued identity for a new seed belongs to the same natural person, without disclosing personal attributes to the recovery service. A challenge-bound attestation or zero-knowledge proof was envisaged to avoid replay and public linkability.

Technical feedback received from Concordium on December 3, 2026 (project correspondence, not an independently verified public specification) identified these limitations:

- Independently issued identities have distinct cryptographic identifiers; even a new identity under the same seed differs from recovery of an existing identity.
- An IDP may match its own off-chain KYC records, subject to policy and changing documents; this is not protocol-level identity equivalence.
- No existing identity-equivalence attestation or zero-knowledge proof across independently issued identities was identified. Cross-wallet/IDP uniqueness proofs were described as work in progress, not an available feature or delivery commitment.
- No hidden universal person identifier is provided. Selective disclosure of an attribute such as passport number could enable private service-side matching but introduces personal-data handling and fails when the attribute changes.
- Different IDPs maintain separate KYC records; no existing privacy-preserving cross-IDP equivalence mechanism was identified.

The project reported mock Testnet identity experiments, which cannot establish real IDP matching behavior. No real Mainnet repeated-KYC experiment or cross-seed recovery is established here.

## Implemented CPI v1

CPI v1 instead checks continuity of control of the same Concordium account through TX1 and challenge-bound TX2. Alice must retain signing authority and a separate Proton password-reset method. Bob authenticates the recovery context and makes the decision in Proton. The verifier does not authenticate a natural person, recover credentials, or implement an IDP equivalence mechanism. See [specification](SPECIFICATION.md) and [security](SECURITY.md).

## Open research questions

A future recovery design needs a trustworthy identity-equivalence mechanism, explicit consent and privacy policy, secure recovery-secret storage and release, protection against compromised contacts and credentials, challenge binding and replay protection, and a recovery path that does not assume access to the lost signing keys. These are research requirements, not promises of functionality. Any Mainnet design requires independent security assessment and validation with real providers before handling recovery secrets.
