# CPI v1 — Functional specification

**Version:** 0.1 (draft)  
**Date:** 2026-12-01  
**Target:** Concordium Trusted Agents Hackathon, Testnet demo

## 1. Purpose

CPI (Concordium–Proton Integration) is a **trusted recovery verification** service. It allows a Proton contact-assisted data recovery contact, Bob, to compare an early enrollment blockchain transaction with a fresh recovery blockchain transaction. The core claim is **continuity of control of a Concordium account**, not an irrefutable claim of personal identity.

The original CPI research goal was stronger: recovery even when both the Proton password and the Concordium 24-word wallet seed were lost. **CPI v1 does not meet that original goal**. It assumes Alice retains control of her Concordium account.

## 2. Actors and systems

- **Alice**: owner of `user_proton_email`, a Proton account, and a Concordium account. She can submit account transactions throughout the process.
- **Bob**: recovery contact at `recovery_user_proton_email`, preconfigured as a contact in Proton; receives and retains Alice's enrollment email.
- **Proton**: manages password reset, contact-assisted data recovery initiation, and final approval. CPI does not call Proton private APIs.
- **CPI Verifier Agent**: reads Concordium transactions, checks defined conditions, generates a report. Its own Agent Card and badge can be verified in the Concordium Agent Registry.
- **Concordium Testnet**: immutable account transaction record.

## 3. Preconditions

1. Alice has a usable Concordium account originating from the Concordium identity/account creation process.
2. Alice has a functioning Proton mailbox at enrollment and can send Bob an email from it.
3. Bob is **already configured in Proton** as an authorized contact for contact-assisted data recovery; CPI cannot configure this on her behalf.
4. Alice retains usable Concordium signing keys (or access to equivalent authorized signing) during recovery.
5. A password-reset route exists. Proton contact-assisted data recovery alone does not reset the password.

## 4. Protocol: enrollment

Conceptual interface:

```text
register_recovery_user(user_proton_email, recovery_user_proton_email)
```

This is a user-facing **workflow**, not a promise of an existing Concordium or Proton API.

1. Alice requests enrollment from CPI (or follows a standalone CLI/UI workflow).
2. A Concordium **Register Data** payload is prepared with an unambiguous CPI enrollment label and version.
3. Alice signs and submits account transaction **TX1**, from account **A**. Private keys never leave the wallet/signer.
4. CPI obtains transaction ID and verifies it finalized successfully.
5. Alice sends Bob an email **from `user_proton_email` to `recovery_user_proton_email`**, including TX1, network (`testnet`), a short explanation, and instructions to retain the message.
6. Bob retains TX1 and the original email. CPI need not store email addresses in any public index.

**MVP TX1 payload, version 1 (illustrative ASCII):** `CPI:V1:REGISTER:<random_id>`.

**No Proton email address, ID document number, identity object, or raw personal data is placed on-chain.**

## 5. Protocol: recovery

1. Alice resets her Proton password via a **separate Proton-supported method** and regains access to her mailbox, although older encrypted data may remain inaccessible.
2. Alice initiates Proton contact-assisted data recovery. Bob receives the genuine Proton request/notification.
3. Alice obtains a fresh, **Bob-verifiable** CPI challenge `request_id`, linked to this specific recovery attempt. Its generation, delivery, and binding are to be decided in the MVP design (see section 9).
4. Alice prepares **TX2**, another Register Data transaction, from the **same Concordium account A** as TX1. Its payload contains the CPI version, recovery operation and the challenge (or hash of challenge).
5. Alice signs/submits TX2 and waits for finalization.
6. Alice sends Bob a new email from her Proton address with TX2 and verification instructions.
7. Bob uses CPI Verifier (or a trusted third-party verifier) to validate TX1, TX2 and the recovery challenge, then decides whether to approve the request in Proton's own interface.

**MVP TX2 payload, version 1 (illustrative ASCII):** `CPI:V1:RECOVER:<request_id>`.

**Do not place Proton recovery secrets, recovery links, reusable access tokens or account reset tokens on-chain.** A self-generated request ID is not equivalent to a Proton-issued challenge; the contact must independently know and confirm the intended challenge.

## 6. Transaction verification

Proposed function:

```text
verify_recovery(registration_tx_id, recovery_tx_id, request_id, request_time)
```

Verification rules:

1. Both transaction IDs resolve **on the explicitly selected network**.
2. TX1 and TX2 are **finalized, successful account transactions** of type `RegisterData`.
3. Their payloads are correctly parsed and tagged `CPI:V1:REGISTER` and `CPI:V1:RECOVER` respectively.
4. Both transactions originate from the **same underlying account**, accounting for Concordium account aliases; avoid comparing display strings alone.
5. The finalized block timestamp of TX2 is later than that of TX1 and later than the **trusted** recovery-request timestamp. A timestamp typed by an unauthenticated requester is not trusted evidence.
6. The TX2 challenge matches the challenge **independently obtained/confirmed by Bob** for this specific request.
7. A challenge is used only once; repeated TX2 submissions do not create an additional approval.
8. The verifier returns evidence and detailed failure reasons; it **does not automatically instruct Proton to unlock data**.

Sample output (illustrative, not a real chain result):

```json
{
  "verified": true,
  "network": "testnet",
  "registration_tx_id": "<TX1>",
  "recovery_tx_id": "<TX2>",
  "same_account": true,
  "registered_account": "<CANONICAL_ACCOUNT>",
  "recovery_after_request": true,
  "challenge_matched": true,
  "badge_verified": null,
  "explanation": "The two finalized transactions were authorized by the same Concordium account."
}
```

The badge field is separate: agent verification must **not** be presented as user verification.

## 7. Additional operations

### `get_signer(registration_tx_id)`

Read TX1's sender from the chain and return the canonical Concordium account and relevant transaction metadata. The earlier conceptual signature `get_signer(user_proton_email, recovery_user_proton_email)` would require a private, access-controlled email-to-transaction lookup; this is deliberately **not** part of the stateless hackathon MVP.

### `unregister_recovery_email(...)` — deferred

An optional future on-chain revocation operation authored by account A must reference TX1, and its status must be checked during subsequent recovery verification. If not implemented in the MVP, explicitly say that v1 enrollment is **not revocable within CPI**; Bob can still act through Proton's own contact-management controls.

## 8. Agent identity and accountability

- Register **CPI Verifier Agent** in Concordium's Agent Registry on **Testnet**.
- Publish an Agent Card describing its verification service and interfaces.
- Verify Agent Card integrity and badge with Agent Registry MCP (`network=testnet` explicitly).
- Return registry/badge results separately from user/account-continuity results.
- Maintain a minimal, privacy-aware operational log for demo reproducibility. No wallet seed, mailbox password, or Proton recovery secret in logs.

## 9. Decisions still open

- **Recovery challenge:** who creates it and how Bob independently authenticates it without relying on Alice's claim? The initial minimal flow may use Bob generating a random challenge **after receiving the Proton notification**, giving it to Alice over the known contact channel. The Proton recovery email itself does not necessarily expose a public request ID.
- **Email sender assurance:** a `From:` field alone is not cryptographic proof of mailbox control. Enrollment should be independently accepted by Bob, and email authentication (SPF/DKIM/DMARC) does not by itself prove a particular person sent it.
- **Transaction schema:** precise binary payload encoding and network parsing; max 256 registered data bytes.
- **Account aliases:** SDK canonical identity comparison implementation.
- **Verifier availability:** CLI only vs HTTP API vs MCP; small CLI + MCP exposed tool is preferred.
- **Revocation:** optional separate on-chain operation, not silently assumed.

## 10. Explicit non-goals and trust limits

- **Lost 24-word Concordium seed** is NOT recoverable with v1.
- Control of account A is not equivalent to guaranteed natural-person identity if signing keys are stolen, shared or compromised.
- Concordium KYC does not prove that the *current* signer is the original ID holder at the moment of signing.
- CPI verifies evidence for Bob; **Bob decides**, and Proton performs the actual recovery.
- CPI does not decrypt old Proton mail or restore an encryption key.
- Neither Proton account ownership nor acceptance as Proton recovery contact is established solely by a Concordium transaction.
