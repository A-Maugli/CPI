# CPI — Concordium CIS-8004 registration preparation

## Current state

CPI's local MCP tool `verify_recovery_evidence` runs over **stdio** and uses read-only Concordium Testnet lookup. The MCP Inspector has successfully invoked it against real TX1/TX2 evidence. The service is **not publicly hosted**, has **no A2A server**, and has **no CIS-8004 registry token/badge yet**.

`CPI_AGENT_PROFILE.json` is a **planning/input document**, not a standards-compliant Agent Card. Do not upload it as the final registry card.

## Proposed agent identity

- Name: **CPI Recovery Verification Agent**
- Network: Concordium **Testnet**
- Candidate registering account: `4HHsFVpw74SUfzrZSZB4gJEbA6TK53c5oYmUVD4s6ZURFj1Ea3` (confirm in wallet)
- Source: https://github.com/A-Maugli/CPI
- Skill: `verify_recovery_evidence`
- Scope: on-chain evidence of Concordium account-control continuity, **not** natural-person identity or verified Proton notification.
- Signing: the user retains control of the wallet; neither the MCP service nor the registry builder holds signing keys.

## Registration sequence

1. Confirm the official **Testnet** CIS-8004 contract using the hosted Concordium Agent Registry MCP service's `contract_info` and/or `network_status` tools. **Do not assume the documented Mainnet address `<10082,0>` applies to Testnet.**
2. Choose a stable public HTTPS Agent Card URL. One candidate is a GitHub Pages site for this repository, **only after enabling Pages and verifying the URL works**. A GitHub `blob` page is not raw JSON, and a GitHub raw URL may not be sufficiently stable for production.
3. Connect an MCP Inspector (or other MCP client) to Concordium's hosted registry MCP endpoint `https://agent-registry-mcp.concordium.com/mcp` and configure/select **Testnet** for tool calls.
4. Use Concordium's **`build_agent_card`** with the name, description, owner, skills and actual public card URL. This tool generates a canonical combined ERC-8004/A2A Agent Card and SHA-256 hash. Prior to minting, the badge token ID is null.
5. Publish the exact card bytes produced by the builder at the chosen HTTPS URL. Confirm that fetching the URL gives raw `application/json` and byte-for-byte identical content. **Do not prettify or reserialize after hashing.**
6. Call **`build_register`** with the published `agent_uri`, returned `metadata_hash_hex`, and registering sender. It generates an unsigned contract-call payload; examine the returned contract address and parameters, then sign and submit it in your own Concordium wallet on **Testnet**. Never share seed/private keys.
7. Obtain the actual minted `token_id` from the finalized register transaction. Do not guess it.
8. Call **`build_agent_badge`** (or `build_agent_card` with minted token ID) to incorporate the real badge and `registrations`. Republish the exact final bytes, then call **`build_set_agent_uri`** and sign the transaction updating the on-chain hash. Changing the hosted card without updating the on-chain hash breaks verification.
9. Run **`verify_agent_card`** and **`check_badge`** against the new token and require an Active registry record and card hash match. Keep the final Testnet transaction IDs and token address for hackathon evidence.

## Important constraints

- Do **not** advertise `https://.../mcp` as a working remote service until CPI supports a remotely reachable MCP transport and the endpoint has been tested. The existing MCP implementation is stdio only.
- Do **not** advertise an A2A `supportedInterfaces` URL until an A2A endpoint exists and is tested. Using the official `build_agent_card` utility helps avoid malformed placeholder entries.
- The agent badge concerns the agent's registry identity; it **does not** prove Alice's personal identity or that the Proton recovery notification is authentic.
- Bob's challenge must be unpredictable and handled by Bob; the stateless verifier does not enforce global one-time use.
- Do not use Mainnet contract addresses or Mainnet CCD with a Testnet wallet.

## Official sources

- https://docs.concordium.com/en/mainnet/how-to/integrations/agent-registry.html
- https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/agent-card.html
- https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/concordium-badge.html
- https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/mcp-service.html
- https://proposals.concordium.com/CIS/cis-8004.html
