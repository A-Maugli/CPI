# CPI — Concordium–Proton Integration

**Trusted Recovery Verification Agent** · Concordium Trusted Agents Hackathon 2026

> Status: specification / early prototype. No working recovery service or Proton integration is claimed.

## Problem

After resetting a forgotten Proton Account password, a user may regain access to the mailbox but still be unable to decrypt previously encrypted data. Proton's **contact-assisted data recovery** allows a previously designated trusted contact to help recover that data. The contact must decide whether to approve the request.

**CPI v1** helps the contact verify that the requester controls the **same Concordium account** used during an earlier enrollment. CPI is **not** a password reset service, a substitute for Proton's recovery flow, or proof that the same human is physically present.

## Idea in one minute

1. **Enrollment:** Alice creates a small, purpose-labeled transaction (`TX1`) from her Concordium account on Testnet. From her functioning Proton mailbox, Alice sends Bob the transaction ID, explaining that Bob is her Proton recovery contact. Bob saves the email and transaction ID.
2. **Recovery:** After a Proton password reset and starting Proton's contact-assisted recovery, Alice creates a second transaction (`TX2`) from **the same Concordium account**. Its payload commits to a fresh challenge provided by Bob after he receives the Proton recovery notice.
3. **Verification:** Alice sends Bob `TX2` from her re-accessible Proton mailbox. CPI checks both transactions: valid and finalized, expected payloads, same originating account, and `TX2` later than the recovery request. Bob uses this additional evidence when deciding whether to approve the request **inside Proton**.

Concordium's `Register Data` transaction can store a small byte payload (maximum 256 bytes). We will not put Proton email addresses or identity attributes on-chain.

## Why an AI agent?

A small CPI verifier agent will provide a structured verification tool and a human-readable report. The agent itself will be registered in the Concordium **Agent Registry** and expose a verifiable **Agent Card / badge**. A separate client/agent can check its badge using the hosted **Agent Registry MCP** service before accepting its verification results.

The CPI verifier agent uses deterministic cryptographic and blockchain checks. An optional LLM-based agent may invoke these checks and explain their results, but cannot override them.

## Core documentation

- [Specification (v0.1)](docs/SPECIFICATION.md)
- [Security and privacy](docs/SECURITY.md)
- [Hackathon plan and acceptance criteria](docs/HACKATHON.md)
- [Architecture and flow](docs/ARCHITECTURE.md)

## Boundaries

**In scope for the hackathon:** Testnet Register Data transactions, lookup of `TX1`/`TX2`, account continuity verification, deterministic report, agent registration and badge check, simple demo.

**Out of scope:** Recovering a lost Concordium seed, matching two identities issued after separate KYC processes, automating Proton's internal recovery approvals, sending emails on Alice's behalf, account ownership after key compromise, x402 payments unless time permits.

## Technology (proposed)

- Node.js (ES modules), `@concordium/web-sdk`
- Concordium Testnet and CCDExplorer
- Hosted Concordium Agent Registry MCP
- Minimal verifier API/CLI, optional MCP wrapper

## Hackathon submission

**Deadline:** Wednesday **2026-12-09 23:59 UTC** (Thursday **2026-12-10 00:59 Europe/Budapest**).

Submission: public repository, project description, demo video (max 3 min), CCDExplorer link(s), and path to Mainnet production. All development and demo transactions run on Testnet.

## References

- [Concordium transactions / Register Data](https://docs.concordium.com/en/mainnet/learn/transactions/index.html)
- [Concordium Agent Registry](https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/index.html)
- [Concordium Agent Registry MCP](https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/mcp-service.html)
- [Proton contact-assisted data recovery](https://proton.me/support/contact-data-recovery)

## License

MIT License — see [LICENSE](LICENSE). You may use, modify, distribute, and commercialize this project, provided the copyright and license notices are preserved.
