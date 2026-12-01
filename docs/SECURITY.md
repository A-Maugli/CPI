# Security and privacy notes — CPI v1

## Threat model

**Assets:** Alice's account credentials and Proton encrypted content; Bob's decision to approve/deny Proton contact-assisted data recovery; accuracy of CPI verification.

**Trust anchors:** final Concordium transactions; Alice's retained private signing authority; Bob's saved enrollment email; independently verified Proton-origin recovery notice; trusted CPI verifier implementation and (optionally) independently validated agent badge.

## Mandatory safeguards

1. **Do not request or store** Concordium seed phrases, private keys, Proton passwords, 2FA recovery codes, or Proton recovery links/tokens.
2. Put only a CPI marker + high-entropy nonce / nonsecret request reference on-chain. No email addresses or personal details.
3. Specify `network=testnet` or `network=mainnet` in every query. A Testnet demonstration is not a Mainnet proof.
4. Check *finalization* and *successful effect* of the transactions, not just that a transaction hash exists.
5. For v1, require exact sender-address equality; reject different addresses, including valid aliases (fail closed). Proper alias equivalence is deferred.
6. Check a fresh request challenge and trusted initiation time. Timestamp-only checks are insufficient to establish request intent.
7. Use Bob’s retained enrollment email and authentic Proton recovery notice. A `From:` header, or the same sender address repeated inside an attachment, is not proof of mailbox control.
8. Do not automatically approve a Proton recovery request. Give Bob evidence, limitations and a manual decision point.
9. Keep proof generation and validation deterministic. Never let LLM text override or invent cryptographic results.
10. Do not confuse **agent badge verification** (the agent’s accountable owner) with **Alice’s account-control evidence** (TX1/TX2).

## Known limitations

- Stolen/shared/compromised signing keys defeat the claimed human continuity.
- If Alice alone retains uncompromised signing authority, matching account transactions give strong continuity evidence. A stolen, shared or reassigned signing authority invalidates that inference.
- Bob's archived TX1/email may be lost, altered or maliciously substituted without independent authentication.
- The verifier is stateless: replaying the same verification inputs can yield the same result. Bob must use a fresh, locally tracked challenge for each Proton request and decide only once.
- A predictable challenge or client-provided timestamp does not authenticate Proton’s recovery event.
- Public transactions reveal account activity and relationships through timing even if no email is stored.
- Proton password reset and contact-assisted data recovery are distinct processes; the latter cannot reset passwords.

## Protocol references

- https://docs.concordium.com/en/mainnet/learn/transactions/index.html
- https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/mcp-service.html
- https://proton.me/support/contact-data-recovery
