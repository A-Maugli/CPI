# CPI — Concordium–Proton Integration

**Trusted Recovery Verification Agent**

Concordium Trusted Agents Hackathon 2026

**Verified by Concordium — Testnet Agent #1699**

[Verify Concordium badge](https://agent-registry-mcp.concordium.com/v1/check-badge/JyP9WxqBAcnCGY2zmTP5y) · [Agent Card](https://cpi-recovery-verifier.web.app/.well-known/agent-card.json) · [Agent Registry](https://testnet-agent-registry.concordium.com/dashboard)

**Release: v1.1.0** · [Public Web Demo](https://cpi-recovery-verifier.web.app/demo/) · [Changelog](CHANGELOG.md)

## Overview of the idea in one minute

Losing a cryptocurrency wallet's recovery credentials can mean permanently losing access to its assets. CPI investigates how Proton Mail and Proton Pass, Proton's recovery mechanisms and Concordium's identity ecosystem could help address this problem.

Our original research vision is wallet recovery even after losing the seed phrase, wallet password, identity object and Proton account password. CPI v1 does not yet implement that entire vision.

The implemented prototype addresses one specific step: helping Bob, Alice's designated Proton recovery contact, evaluate a recovery request. Before losing access, Alice registers her Concordium account with a blockchain transaction (TX1) and sends its identifier to Bob. During recovery, Bob generates a fresh random challenge, and Alice responds with a second transaction (TX2) from the same account. CPI independently checks the transactions, their exact payloads, account-control continuity and timing.

The verification engine is publicly accessible through MCP and has its own independently verified Concordium Testnet identity. Bob retains the final decision in Proton. The prototype assumes Alice still has access to her Concordium signing account and a separate means of resetting her Proton password; complete recovery after loss of those signing keys remains future research.

## Project status

CPI is an operational, publicly accessible proof-of-concept recovery evidence verification service, registered in the Concordium Agent Registry.

Recorded implementation and deployment milestones (December 3–5, 2026):

- CPI v1 recovery protocol implemented.
- Browser-based enrollment and recovery demonstration operational.
- Deterministic blockchain verification engine implemented.
- Local MCP server supporting STDIO operational.
- Public MCP server supporting Streamable HTTP deployed.
- Agent Card publicly hosted.
- Native Concordium agent identity registered.
- Independent Concordium badge verification successful.
- Reusable MCP Transaction Signer implemented and tested.
- The P7 release passed 48 automated tests and public MCP acceptance. The subsequent hosted-demo candidate passed 51 automated tests on the developer’s Node.js 24 installation, plus Firebase Hosting/Functions emulator and local regression checks.
- The P7 public MCP service and badge were verified. The hosted demo was subsequently deployed and passed 20/20 revised production acceptance criteria on December 5, 2026; see [test report](docs/INTEGRATION_TEST_REPORT.md). Post-hosted-deployment Agent Card byte comparison and badge recheck are not recorded.
- Historical December 3 npm audits reported zero known dependency vulnerabilities in both packages; this is not a current audit result.

All blockchain operations currently use Concordium Testnet.

## 1. The problem

Modern encrypted services present a fundamental account recovery challenge.

After resetting a forgotten Proton Account password, a user may regain access to the account but still be unable to decrypt previously encrypted data.

Proton provides a contact-assisted data recovery mechanism, allowing a previously designated trusted contact to assist with encrypted data recovery.

However, the trusted contact must decide whether to approve the request.

How can that contact obtain additional, independently verifiable evidence that the recovery requester controls the same blockchain account previously registered by the original account owner?

CPI addresses this problem using the Concordium blockchain.

## 2. The CPI concept

CPI introduces blockchain-based evidence of account-control continuity into a human-assisted recovery process.

The participants are:

- **Alice** — the Proton account owner requesting recovery.
- **Bob** — Alice's previously designated trusted recovery contact.
- **Proton** — responsible for password reset and encrypted data recovery.
- **Concordium** — provides independently verifiable account transaction evidence.
- **CPI Recovery Verifier** — evaluates the blockchain evidence and produces a structured verification report.

CPI does not replace Proton's existing recovery mechanism.

Instead, it provides additional evidence that Bob can consider when making his recovery decision.

## 3. CPI recovery protocol

### Phase 1 — Enrollment

Before losing access to her encrypted data:

1. Alice connects her Concordium account.
2. Alice creates a Register Data transaction, TX1.
3. Alice sends the TX1 transaction identifier to Bob from her functioning Proton mailbox.
4. Bob retains the original enrollment message and transaction identifier.

The exact TX1 payload is:

```text
CPI:V1:REGISTER
```

### Phase 2 — Recovery challenge

After resetting her Proton password through a supported recovery method, Alice initiates Proton's contact-assisted data recovery.

Bob independently examines the Proton recovery notification.

Bob then generates a fresh, unpredictable 32-byte cryptographic challenge, represented as 64 lowercase hexadecimal characters.

Bob sends the challenge to Alice and retains it together with the recovery notification timestamp.

### Phase 3 — Recovery response

Alice uses the same Concordium account to create a second Register Data transaction, TX2.

Its payload is:

```text
CPI:V1:RECOVER:<challenge>
```

Alice sends the resulting TX2 transaction identifier to Bob.

### Phase 4 — Independent verification

Bob provides CPI with four values:

- The original registration transaction ID.
- The recovery transaction ID.
- The challenge generated by Bob.
- The trusted recovery notification timestamp.

CPI retrieves both transactions directly from Concordium and verifies the evidence.

Bob uses the resulting report when making the final recovery decision in Proton.

CPI does not approve the recovery automatically.

## 4. Protocol overview

```mermaid
sequenceDiagram
    participant A as Alice
    participant B as Bob
    participant P as Proton
    participant C as Concordium
    participant V as CPI Verifier

    Note over A,B: Enrollment
    A->>C: TX1 - Register Data
    A->>B: Retain enrollment email and TX1 ID

    Note over A,B: Later - encrypted data recovery
    A->>P: Initiate contact-assisted recovery
    P->>B: Recovery notification
    B->>A: Fresh random challenge
    A->>C: TX2 - Challenge response
    A->>B: TX2 ID

    B->>V: TX1, TX2, challenge, notification time
    V->>C: Retrieve blockchain evidence
    C-->>V: Transaction evidence
    V-->>B: Structured verification report
    B->>P: Human recovery decision
```

## 5. Deterministic verification engine

The core verification engine is implemented in:

`src/verify_recovery.mjs`

It performs twelve independent checks:

| Check | Purpose |
|---|---|
| `registration_finalized` | TX1 is finalized |
| `recovery_finalized` | TX2 is finalized |
| `registration_success` | TX1 executed successfully |
| `recovery_success` | TX2 executed successfully |
| `registration_type` | TX1 is a Register Data transaction |
| `recovery_type` | TX2 is a Register Data transaction |
| `registration_payload` | TX1 contains the exact CPI enrollment marker |
| `recovery_payload` | TX2 contains the expected challenge response |
| `same_sender` | Both transactions originate from the same exact account address |
| `registration_before_notification` | Enrollment predates the recovery notification |
| `registration_before_recovery` | TX1 predates TX2 |
| `recovery_after_notification` | TX2 postdates the recovery notification |

All checks must succeed for the evidence to be reported as verified.

The verification algorithm is deterministic. It does not depend on an LLM's interpretation or judgment.

An external AI agent may invoke the verifier and explain its results, but it cannot override the verification rules.

## 6. System architecture

CPI provides several interfaces to a single reusable verification implementation.

```mermaid
flowchart TD
    UI[CPI Web Application]
    API[Local Verification API]
    LOCAL[Local MCP Server - STDIO]
    REMOTE[Public MCP Server - Streamable HTTP]
    FB[Firebase Functions]
    CORE[CPI Verification Engine]
    CHAIN[Concordium Testnet]
    CLIENT[External MCP Client or AI Agent]
    CARD[Public Agent Card - Firebase Hosting]
    REGISTRY[Concordium Agent Registry]

    UI --> API
    API --> CORE
    CLIENT --> LOCAL
    LOCAL --> CORE
    CLIENT --> REMOTE
    REMOTE --> FB
    FB --> CORE
    CORE --> CHAIN
    CLIENT --> CARD
    REGISTRY --> CARD
    REGISTRY --> CHAIN
```

### Browser-based demonstration

The local web application provides:

- Concordium Browser Wallet integration.
- TX1 registration transaction creation.
- Cryptographic challenge generation.
- TX2 recovery transaction creation.
- Independent verification of recovery evidence.

Wallet signing is required for Alice's registration and recovery transactions.

Bob's verification operation does not require a wallet or private keys.

### Local verification API

The web application accesses the verification engine through:

`POST /api/recovery/verify`

### Local MCP server

The local MCP server exposes the verification engine using STDIO transport.

### Public MCP server

The publicly accessible MCP server exposes the same verification engine using Streamable HTTP transport.

It is deployed as a Firebase Functions second-generation cloud function.

Both MCP transports share the same verification implementation.

## 7. Getting started

### Requirements

- Node.js 24.
- npm.
- Concordium Browser Wallet for creating transactions.
- A Concordium Testnet account with sufficient CCD for transaction fees.

Clone the repository:

```bash
git clone https://github.com/A-Maugli/CPI.git
cd CPI
npm ci
```

The P7 release was merged into `main`. The hosted-demo candidate was initially tested outside Git and subsequently integrated into the `feature/hosted-demo` branch. All 51 automated tests and the Firebase Emulator regression checks passed after integration. The feature was merged into main and publicly deployed; see the P8 acceptance report.

### Run the web application

The hosted build uses MCP for Bob and read-only HTTP endpoints for transaction lookup. For emulator and public deployment instructions, see [Deployment](docs/DEPLOYMENT.md). The public demo is available at [Firebase Hosting](https://cpi-recovery-verifier.web.app/demo/).

Start the local verification API:

```bash
npm run api
```

In a separate terminal, start Vite:

```bash
npm run dev
```

Open the URL reported by Vite.

The web application allows developers to demonstrate the complete CPI enrollment, challenge-response and verification process using real Concordium Testnet transactions.

The local and hosted demos have five independent sections: Utility (connect, disconnect locally, inspect a transaction), Alice's registration TX1, Bob's challenge, Alice's recovery TX2, and Bob's evidence verification. Copy values manually between sections, as Alice and Bob would exchange them in separate environments. Only creating TX1/TX2 costs Testnet CCD. Public transaction lookup, challenge generation and Bob’s verification require no wallet. The Utility section also retains the optional check of an existing TX1 against the connected account.

Connect once for both Alice transactions. Check the displayed account before signing. The demo checks the Testnet genesis hash and the connected account before each signing request; wallet account/network events invalidate the local connection. Disconnect locally does not revoke the extension's site permissions. The connected account may differ from the account selected in the wallet UI, as observed in P4. Manage site permissions in the wallet if reconnecting selects an unintended account; do not sign until the displayed address is correct. A signing request already handed to the wallet cannot be cancelled by clearing local state.

### Run the local MCP server

```bash
npm run mcp
```

Manual Testnet diagnostics (independent of Vite and MCP):

```bash
npm run test:grpc
npm run test:transaction -- <transaction_id>
npm run test:register-data
```

These commands read Testnet data. The last command builds an unsigned transaction; it does not sign or submit it. `npm start` remains an alias for the gRPC connectivity diagnostic. The manual diagnostics are not included in `npm test`.


The server communicates over STDIO.

For interactive testing, use MCP Inspector:

```bash
npx @modelcontextprotocol/inspector
```

See [MCP documentation](docs/MCP.md) for additional information.

## 8. Public MCP service

The deployed CPI Recovery Verifier is publicly accessible.

| Property | Value |
|---|---|
| Service name | `cpi-recovery-verifier` |
| Service version | `1.0.0` |
| MCP transport | Streamable HTTP |
| MCP protocol | `2025-11-25` |
| Tool | `verify_recovery_evidence` |
| Blockchain network | Concordium Testnet |
| Operation | Read-only |
| Authentication | Public, anonymous access |

### Public endpoint

```text
https://europe-west1-cpi-recovery-verifier.cloudfunctions.net/mcp
```

To test the deployed service:

1. Start MCP Inspector.
2. Select Streamable HTTP transport.
3. Enter the public endpoint.
4. Connect to the server.
5. List available tools.
6. Select `verify_recovery_evidence`.
7. Enter the verification arguments.
8. Execute the tool.

The service does not require Concordium private keys, Proton credentials or a connected wallet.

### Tool arguments

```json
{
  "registration_tx_id": "<TX1 transaction ID>",
  "recovery_tx_id": "<TX2 transaction ID>",
  "challenge": "<64 lowercase hexadecimal characters>",
  "recovery_notification_time": "<ISO 8601 timestamp with timezone>"
}
```

The notification timestamp and expected challenge must originate from Bob's trusted recovery context.

### Real Testnet example

The following example uses transactions created during CPI development.

```json
{
  "registration_tx_id": "7439a3b23f57a26cdce323c7eb2a5faa1a31eac2ccce0cf65785d824697cccf0",
  "recovery_tx_id": "02e1babb8d58d62030facf40bec33de23693b2f93a4c137e0ce2fad893fbc57d",
  "challenge": "5252f02fc5dd938efcc86a67980b98165bf687eaf900d7ed0f512f601c3c026a",
  "recovery_notification_time": "2026-12-02T15:50:04.605Z"
}
```

Expected verification result, abbreviated:

```json
{
  "verified": true,
  "network": "testnet",
  "failed_checks": []
}
```

The complete result includes individual verification checks, account addresses, transaction timestamps and an explanation of the evidence.

Changing the challenge to a different valid hexadecimal value causes verification to fail.

### Independent blockchain evidence

- [TX1 enrollment transaction](https://ccdexplorer.io/testnet/transaction/7439a3b23f57a26cdce323c7eb2a5faa1a31eac2ccce0cf65785d824697cccf0)
- [TX2 recovery transaction](https://ccdexplorer.io/testnet/transaction/02e1babb8d58d62030facf40bec33de23693b2f93a4c137e0ce2fad893fbc57d)

These are demonstration transactions. They do not establish that an actual Proton recovery request occurred.

## 9. Firebase deployment

The public MCP service is implemented using Firebase Functions and Firebase Hosting.

| Configuration | Value |
|---|---|
| Firebase project | `cpi-recovery-verifier` |
| Runtime | Node.js 24 |
| Function generation | Second generation |
| Region | `europe-west1` |
| Memory | 256 MiB |
| CPU | 1 |
| Maximum instances | 2 |
| Concurrency | 10 |
| Timeout | 60 seconds |
| Maximum accepted request body | 16 KiB |

The authoritative application source remains in `src/`.

The Firebase deployment source is generated automatically by:

` scripts/prepare-firebase.mjs `

Only explicitly selected application modules are copied into the Firebase Functions deployment directory.

The generated `functions/src/` directory must not be edited directly.

### Local emulator testing

With Firebase CLI configured (install the Functions dependencies first):

```bash
(cd functions && npm ci)
node scripts/prepare-firebase.mjs
firebase emulators:start --only functions --project cpi-recovery-verifier
```

The local MCP endpoint is:

```text
http://127.0.0.1:5001/cpi-recovery-verifier/europe-west1/mcp
```

### Deployment

For authorized project maintainers:

```bash
firebase deploy --only functions --project cpi-recovery-verifier
```

Agent Card hosting is deployed separately:

```bash
firebase deploy --only hosting --project cpi-recovery-verifier
```

The Firebase project uses the Blaze plan. Configured resource limits and budget notifications reduce operational risk but do not constitute a guaranteed spending cap.

## 10. Verified by Concordium

Concordium serves two independent purposes in CPI:

1. It provides the blockchain evidence used to verify account-control continuity.
2. It provides a registered identity for the verification agent itself.

The CPI Recovery Verifier is registered as a native agent in the Concordium Agent Registry.

### Agent identity

| Property | Value |
|---|---|
| Agent name | CPI Recovery Verifier |
| Network | Testnet |
| Token ID | `1699` |
| Token address | `JyP9WxqBAcnCGY2zmTP5y` |
| Status | Active |
| CIS-8004 contract | `12802.0` |
| CIS-8 contract | `12801.0` |
| Registration date | December 3, 2026 |

Canonical agent identifier:

```text
ccd:4221332d34e1694168c2a0c0b3fd0f27/cis-2:JyP9WxqBAcnCGY2zmTP5y
```

Agent owner:

```text
45JCz4iE6SbBvXkpm8cZvCDcedeN3tg4o9LbqFrCu7MeVBRsyM
```

The owner account is separate from Alice's demonstration account.

### Agent Card

The Agent Card is a public JSON document describing CPI's capabilities, MCP service endpoint and registered identity.

Public Agent Card:

https://cpi-recovery-verifier.web.app/.well-known/agent-card.json

The exact bytes of this document are cryptographically bound to the registered agent through the on-chain metadata hash.

SHA-256:

```text
91fabde791095610e7d45fabe4824693c63aeecc3a2e65c947724123380d4f82
```

### Independent badge verification

[Check the CPI Concordium badge](https://agent-registry-mcp.concordium.com/v1/check-badge/JyP9WxqBAcnCGY2zmTP5y)

The successful independent verification returned:

```json
{
  "badge_valid": true,
  "issues": []
}
```

All fourteen boolean verification checks passed, including:

- Registered agent existence.
- Active status.
- Ownership consistency.
- Agent Card availability.
- On-chain and off-chain SHA-256 equality.
- Badge extension conformity.
- Token address consistency.
- Verification URL consistency.

The result was obtained through Concordium's independent badge verification service, not merely by observing the visual verification mark in the Agent Registry dashboard.

### Registration evidence

- [Original agent registration transaction](https://ccdexplorer.io/testnet/transaction/2dae88702d7058b468d34ca88ce5ccde30eb223ac5a9a0ed88542fc13568653d)
- [Successful metadata hash update](https://ccdexplorer.io/testnet/transaction/f0cca66bfeae1607f323207bdd4f7fa4ec622a6feece97638c1f2a394e66081d)

### Maintaining Agent Card integrity

Updating the Agent Card requires updating its on-chain metadata hash.

The general procedure is:

1. Generate or refresh the Agent Card.
2. Publish the exact generated bytes.
3. Independently calculate and verify the SHA-256 hash.
4. Prepare the metadata update using `build_set_agent_uri`.
5. Sign and submit the update using the agent owner's wallet.
6. Confirm transaction finalization.
7. Independently verify the badge.

Do not reformat, normalize or otherwise modify the published Agent Card without considering its registered metadata hash.

## 11. Concordium MCP Transaction Signer

During agent registration, CPI development identified a practical requirement: submitting smart-contract transactions generated by Concordium MCP transaction builders using the Browser Wallet.

To address this, the project includes a reusable local transaction signer.

It accepts compatible MCP transaction builder JSON and uses a dynamically generated ByteArray schema to preserve the exact serialized contract parameters.

The signer supports:

- Testnet network validation.
- Sender account validation.
- Byte-for-byte serialization verification.
- Explicit Browser Wallet approval.
- Zero-CCD smart-contract updates.
- CCDExplorer transaction links.
- Automatic badge verification links for supported Agent Registry metadata updates.

Private keys remain inside the Browser Wallet.

The signer was successfully used to complete CPI's on-chain Agent Card metadata hash update and was subsequently regression-tested.

To launch the signer:

```bash
npx vite --host 127.0.0.1 --port 5174 --strictPort
```

Open:

http://127.0.0.1:5174/tools/concordium-mcp-signer/

See the dedicated [Concordium MCP Transaction Signer documentation](tools/concordium-mcp-signer/README.md).

The signer is an independent developer utility, not part of the public CPI recovery verification endpoint.

## 12. Security and privacy

CPI is designed around deterministic verification, limited privileges and explicit human decision-making.

### Implemented protections

- Read-only public verification service.
- No access to private keys or Proton credentials.
- No personal information required in blockchain payloads.
- Strict CPI protocol payload validation.
- Fail-closed evidence verification.
- HTTP Origin restrictions.
- HTTP request size restrictions.
- Sanitized internal exception reporting.
- Explicit cloud deployment source allowlist.
- Separate account for agent administration.
- Exact-byte Agent Card integrity verification.
- Explicit wallet approval for administrative transactions.

### Current limitations

CPI v1 does not:

- Authenticate Proton recovery notifications.
- Access Proton's internal recovery APIs.
- Prove the natural-person identity of the recovery requester.
- Perform fresh KYC verification.
- Establish that the original Concordium keys have not been compromised.
- Recover a lost Concordium seed phrase.
- Enforce global one-time challenge consumption.
- Authorize or execute Proton recovery.
- Automatically determine whether Bob remains an authorized Proton recovery contact.

Alice must retain access to her original Concordium signing account.

Bob must independently verify the Proton recovery context and generate a fresh challenge for each recovery request.

The public verification service is stateless and currently has no dedicated application-level rate limiter.

The public cloud deployment is a hackathon proof of concept, not a fully audited production recovery service.

See [Security and privacy](docs/SECURITY.md) for further discussion.

## 13. Testing

Run the deterministic offline regression tests:

```bash
npm test
```

The test suite includes:

- CPI protocol and recovery evidence verification.
- Positive and negative blockchain evidence scenarios.
- MCP adapter validation.
- Sanitized exception handling.
- Dynamic ByteArray serialization verification.
- Local HTTP API regression tests using injected blockchain operations.
- Fixed-byte protocol fixtures independent of the payload encoder.
- Shared wallet-session guards using a simulated provider.

Baseline recorded results (before consolidation), December 3, 2026:

| Test category | Result |
|---|---|
| Recovery protocol and verification | 9/9 passed |
| MCP adapter | 5/5 passed |
| ByteArray serialization | 1/1 passed |
| Total | 15/15 passed |

The automated tests do not require blockchain transactions or incur transaction fees.

P1 added 12 tests (two fixed-byte protocol checks and ten local HTTP API checks); all 27 tests passed on the development machine on December 4, 2026. P2 added nine regression tests, bringing the total to 36; P3 retained that total. P4 added twelve wallet-session tests, bringing the total to 48. The developer reported 48/48 passing after the final Utility text change, plus all nine manual acceptance checks. The Proton notification timestamps in the Testnet demonstrations are simulated, not evidence of a real Proton recovery. See [Consolidation](docs/CONSOLIDATION.md) for recorded results and outstanding checks.

Historical manual integration testing (across earlier revisions and P4) has covered the following. P7 public cloud and badge checks passed. P8 hosted-demo acceptance is recorded separately:

- Concordium Browser Wallet.
- Local STDIO MCP transport.
- Local Streamable HTTP MCP transport.
- Firebase Emulator.
- Public Firebase MCP endpoint.
- Real Testnet evidence verification.
- On-chain Agent Card metadata updates.
- Independent Concordium badge verification.

### Dependency security

Application dependencies:

```bash
npm audit
```

Cloud deployment dependencies:

```bash
cd functions
npm audit
cd ..
```

Both audits reported zero known vulnerabilities on December 3, 2026.

This does not constitute a comprehensive application security audit.

## 14. Technology stack

| Technology | Purpose |
|---|---|
| JavaScript ES modules | Application implementation |
| Node.js 24 | Runtime |
| Concordium Web SDK 12.1.0 | Blockchain interaction and serialization |
| Browser Wallet API Helpers 3.3.0 | Wallet integration |
| Vite 8.4.0 | Local web development |
| Model Context Protocol | Agent-facing verification interface |
| Firebase Functions | Public MCP deployment |
| Firebase Hosting | Public Agent Card |
| Concordium CIS-8004 | Registered agent identity |
| SHA-256 | Agent Card integrity |
| CCDExplorer | Independent transaction inspection |

## 15. Documentation

- [Original research vision and IDP limitations](docs/RESEARCH_VISION.md)
- [Consolidation and recorded tests](docs/CONSOLIDATION.md)
- [CPI functional specification](docs/SPECIFICATION.md)
- [Architecture and flow](docs/ARCHITECTURE.md)
- [Security and privacy](docs/SECURITY.md)
- [MCP integration](docs/MCP.md)
- [Firebase deployment](docs/DEPLOYMENT.md)
- [Concordium agent registration and badge verification](agent-registry/AGENT_REGISTRATION.md)
- [Hackathon plan and acceptance criteria](docs/HACKATHON.md)
- [Concordium MCP Transaction Signer](tools/concordium-mcp-signer/README.md)
- [Credits and acknowledgments](CREDITS.md)
- [MIT License](LICENSE)

## 16. Roadmap

The current CPI v1 prototype demonstrates the core recovery evidence verification concept.

Future development may include:

- Improved enrollment and recovery user experience.
- Explicit recovery request lifecycle management.
- Challenge expiration and one-time consumption mechanisms.
- Enrollment revocation.
- Support for Concordium account address aliases.
- Stronger identity-related evidence where appropriate.
- Integration with supported external recovery workflows.
- Additional operational monitoring and abuse protection.
- Independent application security assessment.
- Concordium Mainnet deployment.

The broader CPI research objective also includes investigating recovery scenarios where access to the Concordium account itself has been lost.

That objective is not implemented by CPI v1. See [research vision and IDP limitations](docs/RESEARCH_VISION.md) for the December 3 technical feedback and unresolved recovery design questions.

## 17. Hackathon project

CPI was developed for the Concordium Trusted Agents Hackathon 2026.

The project demonstrates how blockchain evidence and registered agent identities can contribute to a more trustworthy human-assisted recovery workflow.

The current implementation uses real Concordium Testnet transactions, an operational public MCP service and a successfully verified Concordium agent identity.

Demo video and final submission materials will be added upon completion.

## 18. References

- [Concordium documentation](https://docs.concordium.com/)
- [Concordium Agent Registry](https://docs.concordium.com/en/mainnet/how-to/integrations/agent-registry.html)
- [Concordium Agent Registry MCP service](https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/mcp-service.html)
- [Verified by Concordium badge specification](https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/concordium-badge.html)
- [Proton Support](https://proton.me/support/)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [Firebase documentation](https://firebase.google.com/docs)

### Hackathon submission materials

- [Demo video (2:40)](https://youtu.be/9PWhlwN7KKM)
- [Technical presentation (PDF, V0.3)](https://cpi-recovery-verifier.web.app/slides/CPI_slides_v0.3.pdf)
- [Hackathon submission details](docs/HACKATHON_SUBMISSION.md)

## 19. License and acknowledgments

CPI is distributed under the MIT License.

The project was conceived and developed through human-led, AI-assisted software development. See [CREDITS.md](CREDITS.md).

CPI is an independent proof-of-concept project. It is not an official Proton product and does not imply endorsement by Proton.

---

**CPI — Bringing independently verifiable evidence to account recovery.**